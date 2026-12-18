/**
 * Netlify Function：从 Blobs 整份加载库到实例内存，然后提供查询接口。
 *
 * 路由（netlify.toml / 函数 config）：
 *   GET /api/geoip/{ip}      指定 IP
 *   GET /api/geoip?ip={ip}   同上，query 形式
 *   GET /api/geoip           用访问者自己的 IP（Netlify 提供 context.geo / x-nf-client-connection-ip）
 *   GET /api/geoip/{ip}?lang=en  英文名（国家/省/市/大洲），缺英文回退中文；默认 zh
 *     lang=en 且未显式指定 db 时默认走 all（信息最全：国家/坐标取 mmdb、中文省市/运营商由 qqwry+映射表补齐）；
 *     显式 db（qqwry / ip2region / mmdb / all）一律尊重。
 *   GET /api/geoip/healthz   健康检查：已加载哪些库、各自节点/段数
 *
 * 库由仓库根目录 data/ 提供，构建期由 scripts/stage-blobs.mjs 写入 deploy-specific
 * Blobs（.netlify/blobs/deploy/geoip/），函数用 getDeployStore 读取。
 *
 * 冷启动按需加载：每个实例只在首次需要某个库时才从 Blobs 下载到内存。
 * 默认 zh 查询只载 qqwry（40MB），db/lang 需要更多库时才增量补齐；
 * 此后该实例内的查询都是纯内存，微秒级。loadStats.bytes 反映已实际加载的量。
 */

import { Mmdb } from '../../src/mmdb.js';
import { IpdbReader } from '../../src/ipdb.js';
import { XdbReader } from '../../src/ip2region.js';
import { MemorySource } from '../../src/memory-source.js';
import { GeoLookup, LookupError, normalizeDb, normalizeLang } from '../../src/lookup.js';
import { parseIp } from '../../src/ipaddr.js';
import { openStore } from '../../src/store.mjs';

const FILES = {
  city: 'GeoLite2-City.mmdb',
  asn: 'GeoLite2-ASN.mmdb',
  qqwry: 'qqwry.ipdb',
  ip2regionV4: 'ip2region_v4.xdb',
  ip2regionV6: 'ip2region_v6.xdb',
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
};

// 按需加载：每个库只在首次被需要时从 Blobs 下载并解析一次，之后常驻实例内存。
// 默认 zh 查询只需 qqwry（40MB），不再为所有请求预载 143MB（冷启动下载量 ↓ 约 72%）。
// readers 原地填充；getLookup() 每次把最新 readers 同步进复用的 GeoLookup 实例。
const readers = { city: null, asn: null, qqwry: null, ip2regionV4: null, ip2regionV6: null };
const ALL_KEYS = Object.keys(FILES);
const loading = new Map(); // key -> Promise，保证并发请求对同一库只加载一次
let ready = null; // GeoLookup 实例（复用，内部 readers 引用会更新）
let loadStats = null;
let storePromise = null;

async function loadOne(store, prefix, key) {
  const name = prefix ? `${prefix}/${key}` : key;
  const meta = await store.getMetadata(name);
  if (!meta) return null;
  const buf = Buffer.from(await store.get(name, { type: 'arrayBuffer' }));
  return { bytes: buf, etag: meta.etag };
}

function getStore() {
  if (!storePromise) storePromise = openStore(process.env.BLOB_STORE || 'geoip');
  return storePromise;
}

/** 加载单个库；同一 key 并发只跑一次，失败后清掉 Promise 以便下次重试。 */
function ensure(key) {
  if (readers[key]) return Promise.resolve(readers[key]);
  if (loading.has(key)) return loading.get(key);
  const prefix = process.env.DB_PREFIX || '';
  const task = (async () => {
    const started = Date.now();
    const store = await getStore();
    const raw = await loadOne(store, prefix, FILES[key]);
    if (!raw) return null; // 该库不存在：留 null，查询侧按缺库处理
    let reader;
    switch (key) {
      case 'city': reader = await Mmdb.open(new MemorySource(FILES.city, raw.bytes)); break;
      case 'asn': reader = await Mmdb.open(new MemorySource(FILES.asn, raw.bytes)); break;
      case 'qqwry': reader = await IpdbReader.open(new MemorySource(FILES.qqwry, raw.bytes)); break;
      case 'ip2regionV4': reader = XdbReader.open(raw.bytes, FILES.ip2regionV4); break;
      case 'ip2regionV6': reader = XdbReader.open(raw.bytes, FILES.ip2regionV6); break;
      default: throw new Error(`未知库 ${key}`);
    }
    readers[key] = reader;
    if (!loadStats) loadStats = { ms: 0, bytes: 0, versions: {} };
    loadStats.ms += Date.now() - started;
    loadStats.bytes += raw.bytes.length;
    loadStats.versions[key] = raw.etag;
    return reader;
  })().catch((err) => {
    throw err;
  }).finally(() => {
    loading.delete(key);
  });
  loading.set(key, task);
  return task;
}

/**
 * 本次请求真正需要的库：
 * - db=qqwry → 仅 qqwry；db=ip2region → 仅 v4/v6；db=mmdb → city+asn；db=all → 全部。
 * - lang=en 且 db 不含 mmdb 时补查 City 取英文名，与 lookup.js 的 enCity 分支保持一致。
 */
function keysFor(db, lang) {
  const need = new Set();
  if (db === 'qqwry' || db === 'all') need.add('qqwry');
  if (db === 'ip2region' || db === 'all') { need.add('ip2regionV4'); need.add('ip2regionV6'); }
  if (db === 'mmdb' || db === 'all') { need.add('city'); need.add('asn'); }
  if (lang === 'en' && db !== 'mmdb' && db !== 'all') need.add('city');
  return [...need];
}

/** 确保所需库加载完毕，返回复用查询器。keys 省略表示全量（供 healthz 使用）。 */
async function getLookup(keys = ALL_KEYS) {
  await Promise.all(keys.map(ensure));
  // GeoLookup 构造函数是解构赋值（值拷贝），需把最新 readers 同步进复用实例，
  // 否则后加载的库对已创建的实例不可见。
  if (!ready) ready = new GeoLookup(readers);
  else Object.assign(ready, readers);
  return ready;
}

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS,
      ...extra,
    },
  });
}

function clientIp(req, context) {
  // 域名挂在 Cloudflare 代理后面时，Netlify 看到的连接 IP 是 CF 边缘节点地址
  // （如 104.23.x，会被判成美国）。CF 会用 cf-connecting-ip 写入真实访客 IP：
  // 仅当请求确实经过 CF（带 cf-ray）且不是直连 *.netlify.app 时才采用。
  const host = req.headers.get('host') || '';
  if (req.headers.get('cf-ray') && host && !host.endsWith('.netlify.app')) {
    const cf = (req.headers.get('cf-connecting-ip') || '').trim();
    if (cf) return cf;
  }
  return (
    req.headers.get('x-nf-client-connection-ip') ||
    (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    (context && context.geo && context.geo.ip) ||
    null
  );
}

export default async (req, context) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return json({ code: 405, error: 'method not allowed' }, 405);
  }

  const url = new URL(req.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const tail = segments[segments.length - 1] || '';
  const maybeIp = segments[0] === 'api' && segments[1] === 'geoip' ? segments[2] || '' : '';

  if (tail === 'healthz') {
    try {
      // healthz 是诊断端点：保持"探测全库"语义，触发所有库加载（不改变既有断言与状态栏）
      const lookup = await getLookup(ALL_KEYS);
      return json(
        {
          ok: true,
          load: loadStats,
          dbs: {
            city: lookup.city ? lookup.city.nodeCount : null,
            asn: lookup.asn ? lookup.asn.nodeCount : null,
            qqwry: lookup.qqwry ? lookup.qqwry.nodeCount : null,
            ip2region: {
              v4: lookup.ip2regionV4 ? lookup.ip2regionV4.segmentCount : null,
              v6: lookup.ip2regionV6 ? lookup.ip2regionV6.segmentCount : null,
            },
          },
        },
        200,
        { 'Cache-Control': 'no-store' },
      );
    } catch (err) {
      return json({ ok: false, error: err.message }, 503, { 'Cache-Control': 'no-store' });
    }
  }

  const explicit = (url.searchParams.get('ip') || maybeIp || '').trim();
  const input = (explicit || clientIp(req, context) || '').trim();
  if (!input) {
    return json({ code: 400, error: '请提供 IP：GET /api/geoip/1.2.3.4 或 GET /api/geoip?ip=1.2.3.4' }, 400);
  }

  // 语言：lang=zh（默认，中文）| lang=en（英文名，缺英文回退中文）；非法值报 400
  // 先于 db 解析，因为英文模式下 db 的默认值取决于 lang。
  const langRaw = (url.searchParams.get('lang') || '').trim().toLowerCase();
  const lang = normalizeLang(langRaw);
  if (!lang) {
    return json(
      { code: 400, errorCode: 'INVALID_LANG', error: `不支持的 lang：${langRaw}（可选 zh / en）` },
      400,
    );
  }

  // 数据源：db（别名 source）。默认纯真 qqwry；但 lang=en 且未显式指定 db 时
  // 默认 all（信息最全：mmdb 出国家/坐标，qqwry+映射表补中文省市/运营商的英文译名）。
  // 显式指定的 db 一律尊重，不被 lang 覆盖。
  const dbRaw = url.searchParams.get('db') ?? url.searchParams.get('source') ?? '';
  const dbExplicit = dbRaw.trim() !== '';
  const db = dbExplicit ? normalizeDb(dbRaw) : lang === 'en' ? 'all' : 'qqwry';
  if (!db) {
    return json(
      {
        code: 400,
        errorCode: 'INVALID_DB',
        error: `不支持的 db：${dbRaw}（可选 qqwry / ip2region / mmdb / all）`,
      },
      400,
    );
  }

  // 地址族：type=ip4|ip6（可省略）；显式 IP 族不符报 400，访问者连接族不符报 404
  const typeRaw = (url.searchParams.get('type') || '').trim().toLowerCase();
  let wantVersion = 0;
  if (typeRaw === 'ip4' || typeRaw === 'ipv4') wantVersion = 4;
  else if (typeRaw === 'ip6' || typeRaw === 'ipv6') wantVersion = 6;
  else if (typeRaw !== '') {
    return json(
      { code: 400, errorCode: 'INVALID_TYPE', error: `不支持的 type：${typeRaw}（可选 ip4 / ip6）` },
      400,
    );
  }

  const parsed = parseIp(input);
  if (parsed && wantVersion && parsed.version !== wantVersion) {
    if (explicit) {
      return json(
        {
          code: 400,
          errorCode: 'IP_VERSION_MISMATCH',
          error: `${input} 不是 ${wantVersion === 4 ? 'IPv4' : 'IPv6'} 地址`,
        },
        400,
      );
    }
    return json(
      {
        code: 404,
        errorCode: 'IP_VERSION_NOT_FOUND',
        error: `当前连接没有 ${wantVersion === 4 ? 'IPv4' : 'IPv6'} 地址`,
      },
      404,
    );
  }

  try {
    const lookup = await getLookup(keysFor(db, lang));
    const result = await lookup.lookup(input, { db, lang });
    // 明确指定了 IP 才允许 CDN 缓存；查访问者自己时绝不能缓存，
    // 否则不同访客会拿到同一条（代理/边缘缓存的）结果。
    const cacheHeaders = explicit
      ? { 'netlify-cdn-cache-control': 'public, max-age=86400', 'Cache-Control': 'public, max-age=3600' }
      : { 'Cache-Control': 'private, no-store' };
    // 响应结构与 cz88 对齐：{ code: 200, data: {...} }
    return json({ code: 200, data: result }, 200, cacheHeaders);
  } catch (err) {
    if (err instanceof LookupError) {
      const status = err.code === 'INVALID_IP' ? 400 : 404;
      return json({ code: status, errorCode: err.code, error: err.message, ip: err.ip }, status);
    }
    return json({ code: 500, error: err.message }, 500);
  }
};

export const config = {
  path: ['/api/geoip', '/api/geoip/*'],
};