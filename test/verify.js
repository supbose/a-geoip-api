/**
 * Netlify 版自检：用本地目录模拟 Blobs，直接调用函数处理器。
 *
 * 运行：
 *   GEOIP_TESTDATA=<maxmind/MaxMind-DB 的 test-data> \
 *   GEOIP_SOURCE_DIR=<真实库目录，默认 test/data> \
 *   node test/verify.js
 *
 * 响应结构（对齐 cz88）：成功 `{ code: 200, data: { ..., db } }`；
 * 失败 `{ code: <httpStatus>, errorCode: 'INVALID_IP' | 'NOT_FOUND' | 'INVALID_DB' | 'INVALID_LANG' | ... }`。
 *
 * 数据源参数：db=qqwry（默认，纯真）/ ip2region / mmdb / all；
 * 语言参数：lang=zh（默认，中文）/ en（英文名，缺英文回退中文，非法值报 400）；
 * 地址族参数：type=ip4 | ip6（显式 IP 不符报 400，访问者连接不符报 404）。
 *
 * full 模式放五库；qqwry-only 模式只放 qqwry.ipdb；
 * ip2region-only 模式只放两个 xdb（请求需带 db=ip2region）。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TESTDATA = process.env.GEOIP_TESTDATA || path.join(import.meta.dirname, 'data');
const sourceDir = process.env.GEOIP_SOURCE_DIR || TESTDATA;

let pass = 0;
let fail = 0;

const check = async (name, fn) => {
  try {
    await fn();
    pass += 1;
    console.log(`  ok    ${name}`);
  } catch (err) {
    fail += 1;
    console.log(`  FAIL  ${name}\n        ${String(err.message).split('\n')[0]}`);
  }
};

function prepareDir(files, label) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `geoip-${label}-`));
  for (const [target, source] of Object.entries(files)) {
    if (!source || !fs.existsSync(source)) continue;
    fs.symlinkSync(source, path.join(dir, target));
  }
  return dir;
}

const qqwry = process.env.QQWRY_IPDB || path.join(sourceDir, 'qqwry.ipdb');
const cityTest = process.env.GEOIP_CITY || path.join(TESTDATA, 'GeoIP2-City-Test.mmdb');
const asnTest = process.env.GEOIP_ASN || path.join(TESTDATA, 'GeoLite2-ASN-Test.mmdb');
const xdbV4 = process.env.GEOIP_IP2R_V4 || path.join(sourceDir, 'ip2region_v4.xdb');
const xdbV6 = process.env.GEOIP_IP2R_V6 || path.join(sourceDir, 'ip2region_v6.xdb');

if (!fs.existsSync(qqwry)) {
  console.error(`缺少 qqwry.ipdb（${qqwry}）`);
  process.exit(2);
}

const fullDir = prepareDir(
  {
    'qqwry.ipdb': qqwry,
    'GeoLite2-City.mmdb': cityTest,
    'GeoLite2-ASN.mmdb': asnTest,
    'ip2region_v4.xdb': xdbV4,
    'ip2region_v6.xdb': xdbV6,
  },
  'full',
);
const onlyQqwryDir = prepareDir({ 'qqwry.ipdb': qqwry }, 'qqwry');
const onlyIp2Dir = prepareDir({ 'ip2region_v4.xdb': xdbV4, 'ip2region_v6.xdb': xdbV6 }, 'ip2region');

// 载入函数前必须先把 GEOIP_LOCAL_DIR 指好（模块级缓存只加载一次）
process.env.GEOIP_LOCAL_DIR = fullDir;
const { default: handler } = await import('../netlify/functions/geoip.mjs');

const ctx = { geo: { ip: '1.1.1.1' } };
const call = (url, init) => handler(new Request(url, init), { ...ctx });

const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

await check('healthz：报告已加载的库（含 ip2region 段数）', async () => {
  const r = await call('https://site.test/api/geoip/healthz');
  const body = await r.json();
  expect(r.status === 200 && body.ok === true, JSON.stringify(body));
  expect(body.dbs.city > 0 && body.dbs.qqwry > 0, JSON.stringify(body.dbs));
  expect(body.dbs.ip2region && body.dbs.ip2region.v4 > 0 && body.dbs.ip2region.v6 > 0, JSON.stringify(body.dbs));
});

await check('默认数据源是纯真：db=qqwry 且无 geoCenter', async () => {
  const r = await call('https://site.test/api/geoip/2.125.160.216');
  const body = await r.json();
  const d = body.data;
  expect(r.status === 200 && body.code === 200, `${r.status} ${JSON.stringify(body)}`);
  expect(d.db === 'qqwry', JSON.stringify(d));
  expect(d.countryCode === 'GB' && d.continent === 'EU', JSON.stringify(d));
  expect(!d.geoCenter, '纯真库不应出现 geoCenter');
});

await check('db=mmdb：GeoLite2 坐标与英文地名', async () => {
  const r = await call('https://site.test/api/geoip/2.125.160.216?db=mmdb');
  const body = await r.json();
  const d = body.data;
  expect(body.code === 200 && d.db === 'mmdb', JSON.stringify(body));
  expect(d.geoCenter && /^-?\d+\.\d{6}$/.test(d.geoCenter.latitude), JSON.stringify(d.geoCenter));
});

await check('db=ip2region：取 ip2region 的省市写法', async () => {
  const r = await call('https://site.test/api/geoip/223.5.5.5?db=ip2region');
  const body = await r.json();
  const d = body.data;
  expect(body.code === 200 && d.db === 'ip2region', JSON.stringify(body));
  expect(d.province.includes('浙江') && d.city.includes('杭州'), JSON.stringify(d));
  expect(!d.geoCenter, 'ip2region 不提供坐标');
});

await check('db=all：qqwry 优先合并', async () => {
  const r = await call('https://site.test/api/geoip/223.5.5.5?db=all');
  const body = await r.json();
  const d = body.data;
  expect(body.code === 200 && d.db === 'all', JSON.stringify(body));
  expect(d.province === '浙江' && d.city === '杭州', JSON.stringify(d));
});

await check('db 别名 source=ip2region 生效', async () => {
  const r = await call('https://site.test/api/geoip/223.5.5.5?source=ip2region');
  const body = await r.json();
  expect(body.code === 200 && body.data.db === 'ip2region', JSON.stringify(body));
});

await check('db 非法 → 400 INVALID_DB', async () => {
  const r = await call('https://site.test/api/geoip/1.1.1.1?db=foobar');
  const body = await r.json();
  expect(r.status === 400 && body.errorCode === 'INVALID_DB', `${r.status} ${JSON.stringify(body)}`);
});

await check('lang=en：国家/省/市/大洲取英文名（db=mmdb）', async () => {
  const r = await call('https://site.test/api/geoip/2.125.160.216?db=mmdb&lang=en');
  const body = await r.json();
  expect(body.code === 200, JSON.stringify(body));
  expect(body.data.continent === 'Europe', JSON.stringify(body.data));
  expect(!/[一-龥]/.test(body.data.country), `country 应为英文：${body.data.country}`);
  expect(body.data.sources.country === 'mmdb', JSON.stringify(body.data.sources));
});

await check('lang=zh 与不传等价', async () => {
  const a = await (await call('https://site.test/api/geoip/114.114.114.114?lang=zh')).json();
  const b = await (await call('https://site.test/api/geoip/114.114.114.114')).json();
  expect(JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} != ${JSON.stringify(b)}`);
});

await check('lang 大写归一化（EN 等价于 en）', async () => {
  const r = await call('https://site.test/api/geoip/2.125.160.216?db=mmdb&lang=EN');
  const body = await r.json();
  expect(body.code === 200 && body.data.continent === 'Europe', JSON.stringify(body));
});

await check('lang=en 默认 db=qqwry 补查 City 库不破坏查询', async () => {
  const r = await call('https://site.test/api/geoip/223.5.5.5?lang=en');
  const body = await r.json();
  expect(body.code === 200, JSON.stringify(body));
  expect(typeof body.data.country === 'string' && body.data.country !== '', JSON.stringify(body.data));
});

await check('lang=en 缺英文时回退中文（db=all，8.8.8.8 城市无英文名）', async () => {
  const r = await call('https://site.test/api/geoip/8.8.8.8?db=all&lang=en');
  const body = await r.json();
  expect(body.code === 200, JSON.stringify(body));
  expect(/[一-龥]/.test(body.data.city), `city 应回退中文：${body.data.city}`);
  expect(typeof body.data.country === 'string' && body.data.country !== '', JSON.stringify(body.data));
});

await check('lang=en 中文省市翻译为拼音（四川/成都 → Sichuan/Chengdu）', async () => {
  const r = await call('https://site.test/api/geoip/182.139.160.41?lang=en');
  const body = await r.json();
  expect(body.code === 200, JSON.stringify(body));
  const d = body.data;
  expect(d.province === 'Sichuan' && d.city === 'Chengdu', JSON.stringify(d));
  expect(d.isp === 'China Telecom', JSON.stringify(d.isp));
  expect(d.country === 'China' && d.iana === 'China', JSON.stringify(d));
});

await check('lang=en 翻译来源标 +map，未命中字段不变', async () => {
  const r = await call('https://site.test/api/geoip/182.139.160.41?lang=en');
  const d = (await r.json()).data;
  expect(d.sources.province === 'qqwry+map' && d.sources.city === 'qqwry+map', JSON.stringify(d.sources));
  expect(d.sources.isp === 'qqwry+map', JSON.stringify(d.sources));
  // 国家来自 mmdb 原生英文名，不应标 +map
  expect(d.sources.country === 'mmdb', JSON.stringify(d.sources));
});

await check('lang=en 带行政后缀的中文地名也能翻译（自治州归一）', async () => {
  const r = await call('https://site.test/api/geoip/223.5.5.5?lang=en');
  const d = (await r.json()).data;
  expect(d.province === 'Zhejiang' && d.city === 'Hangzhou', JSON.stringify(d));
});

await check('lang=en mmdb 缺国家时中文国家也翻译（1.1.1.1 → Australia）', async () => {
  const r = await call('https://site.test/api/geoip/1.1.1.1?db=qqwry&lang=en');
  const d = (await r.json()).data;
  expect(d.country === 'Australia' && d.iana === 'Australia', JSON.stringify(d));
  expect(d.sources.country === 'qqwry+map', JSON.stringify(d.sources));
});

await check('lang=en 未收录的外国地名保留中文，不虚构', async () => {
  const r = await call('https://site.test/api/geoip/8.8.8.8?lang=en');
  const d = (await r.json()).data;
  expect(d.city && /[一-龥]/.test(d.city), `应保留中文：${d.city}`);
  expect(d.sources.city === 'qqwry', JSON.stringify(d.sources));
});

await check('lang=zh 不受翻译层影响（默认中文原样）', async () => {
  const r = await call('https://site.test/api/geoip/182.139.160.41');
  const d = (await r.json()).data;
  expect(d.province === '四川' && d.city === '成都' && d.isp === '中国电信', JSON.stringify(d));
  expect(!String(d.sources.province || '').includes('+map'), JSON.stringify(d.sources));
});

await check('lang 非法 → 400 INVALID_LANG', async () => {
  const r = await call('https://site.test/api/geoip/1.1.1.1?lang=fr');
  const body = await r.json();
  expect(r.status === 400 && body.errorCode === 'INVALID_LANG', `${r.status} ${JSON.stringify(body)}`);
});

await check('query 查询 + CORS + CDN 缓存头', async () => {
  const r = await call('https://site.test/api/geoip?ip=223.5.5.5');
  const body = await r.json();
  expect(body.code === 200 && body.data.countryCode === 'CN' && body.data.city === '杭州', JSON.stringify(body));
  expect(r.headers.get('access-control-allow-origin') === '*', '缺少 CORS');
  expect((r.headers.get('netlify-cdn-cache-control') || '').includes('max-age'), '缺少 CDN 缓存头');
  expect(r.headers.get('content-type') === 'application/json; charset=utf-8', 'content-type 不含 charset');
});

await check('不传 IP 时使用访问者 IP，且响应不可缓存', async () => {
  const r = await call('https://site.test/api/geoip');
  const body = await r.json();
  expect(body.data && body.data.ip === '1.1.1.1', JSON.stringify(body));
  const cc = r.headers.get('cache-control') || '';
  expect(cc.includes('no-store') && cc.includes('private'), `cache-control=${cc}`);
  expect(!r.headers.get('netlify-cdn-cache-control'), '访问者 IP 不应带 CDN 缓存头');
});

await check('type=ip4 查访问者自己（1.1.1.1）→ 200', async () => {
  const r = await call('https://site.test/api/geoip?type=ip4');
  const body = await r.json();
  expect(body.code === 200 && body.data.ip === '1.1.1.1', JSON.stringify(body));
});

await check('type=ip6 查访问者自己（连接是 IPv4）→ 404 IP_VERSION_NOT_FOUND', async () => {
  const r = await call('https://site.test/api/geoip?type=ip6');
  const body = await r.json();
  expect(r.status === 404 && body.errorCode === 'IP_VERSION_NOT_FOUND', `${r.status} ${JSON.stringify(body)}`);
});

await check('type=ip6 查 IPv4 地址 → 400 IP_VERSION_MISMATCH', async () => {
  const r = await call('https://site.test/api/geoip/223.5.5.5?type=ip6');
  const body = await r.json();
  expect(r.status === 400 && body.errorCode === 'IP_VERSION_MISMATCH', `${r.status} ${JSON.stringify(body)}`);
});

await check('type=ip4 查 IPv6 地址 → 400 IP_VERSION_MISMATCH', async () => {
  const r = await call('https://site.test/api/geoip/2400:3200::1?type=ip4');
  const body = await r.json();
  expect(r.status === 400 && body.errorCode === 'IP_VERSION_MISMATCH', `${r.status} ${JSON.stringify(body)}`);
});

await check('type 非法 → 400 INVALID_TYPE', async () => {
  const r = await call('https://site.test/api/geoip/1.1.1.1?type=ip9');
  const body = await r.json();
  expect(r.status === 400 && body.errorCode === 'INVALID_TYPE', `${r.status} ${JSON.stringify(body)}`);
});

await check('districts 来自 qqwry（8.8.8.8 → 山景城）', async () => {
  const r = await call('https://site.test/api/geoip/8.8.8.8');
  const body = await r.json();
  expect(body.code === 200, JSON.stringify(body));
  expect(body.data.districts === '山景城' && body.data.iana === '美国', JSON.stringify(body.data));
});

await check('无数据 IP → 404 + errorCode NOT_FOUND', async () => {
  const r = await call('https://site.test/api/geoip/203.0.113.9');
  const body = await r.json();
  expect(r.status === 404 && body.code === 404 && body.errorCode === 'NOT_FOUND', `${r.status} ${JSON.stringify(body)}`);
});

await check('非法 IP → 400 + errorCode INVALID_IP', async () => {
  const r = await call('https://site.test/api/geoip/999.0.0.1');
  const body = await r.json();
  expect(r.status === 400 && body.code === 400 && body.errorCode === 'INVALID_IP', `${r.status} ${JSON.stringify(body)}`);
});

await check('OPTIONS 预检 204', async () => {
  const r = await call('https://site.test/api/geoip/1.1.1.1', { method: 'OPTIONS' });
  expect(r.status === 204, `status=${r.status}`);
});

await check('POST 返回 405', async () => {
  const r = await call('https://site.test/api/geoip', { method: 'POST' });
  const body = await r.json();
  expect(r.status === 405 && body.code === 405, `status=${r.status}`);
});

await check('纯真国内：114.114.114.114 → 江苏/南京', async () => {
  const r = await call('https://site.test/api/geoip/114.114.114.114');
  const body = await r.json();
  expect(body.data.countryCode === 'CN' && body.data.province === '江苏' && body.data.city === '南京', JSON.stringify(body.data));
});

await check('IPv6（纯真库含 v6）：2400:3200::1 → CN', async () => {
  const r = await call('https://site.test/api/geoip/2400:3200::1');
  const body = await r.json();
  expect(body.code === 200 && body.data.countryCode === 'CN', `${r.status} ${JSON.stringify(body)}`);
});

await check('IPv6 国外：db=ip2region 2001:4860:4860::8888 → US', async () => {
  const r = await call('https://site.test/api/geoip/2001:4860:4860::8888?db=ip2region');
  const body = await r.json();
  expect(body.code === 200 && body.data.countryCode === 'US', `${r.status} ${JSON.stringify(body)}`);
});

// ── qqwry-only 模式 ──
const fresh = await import(`../netlify/functions/geoip.mjs?qqwry-only=${Date.now()}`);
process.env.GEOIP_LOCAL_DIR = onlyQqwryDir;
const callQqwry = (url, init) => fresh.default(new Request(url, init), { ...ctx });

await check('qqwry-only：国内 IP 返回省市与非空运营商', async () => {
  const r = await callQqwry('https://site.test/api/geoip/114.114.114.114');
  const body = await r.json();
  expect(body.code === 200, `status=${r.status}`);
  expect(body.data.countryCode === 'CN' && body.data.city === '南京', JSON.stringify(body.data));
  expect(body.data.isp.length > 0, '运营商为空');
});

await check('qqwry-only：db=mmdb 无库 → 404 NOT_FOUND', async () => {
  const r = await callQqwry('https://site.test/api/geoip/114.114.114.114?db=mmdb');
  const body = await r.json();
  expect(r.status === 404 && body.errorCode === 'NOT_FOUND', `${r.status} ${JSON.stringify(body)}`);
});

// ── ip2region-only 模式：请求需带 db=ip2region ──
const ip2only = await import(`../netlify/functions/geoip.mjs?ip2region-only=${Date.now()}`);
process.env.GEOIP_LOCAL_DIR = onlyIp2Dir;
const callIp2 = (url, init) => ip2only.default(new Request(url, init), { ...ctx });

await check('ip2region-only：默认 db=qqwry 无库 → 404', async () => {
  const r = await callIp2('https://site.test/api/geoip/223.5.5.5');
  const body = await r.json();
  expect(r.status === 404 && body.errorCode === 'NOT_FOUND', `${r.status} ${JSON.stringify(body)}`);
});

await check('ip2region-only：db=ip2region IPv4 命中（223.5.5.5）', async () => {
  const r = await callIp2('https://site.test/api/geoip/223.5.5.5?db=ip2region');
  const body = await r.json();
  expect(body.code === 200 && body.data.countryCode === 'CN', `${r.status} ${JSON.stringify(body)}`);
});

await check('ip2region-only：db=ip2region IPv6 命中（2400:3200::1）', async () => {
  const r = await callIp2('https://site.test/api/geoip/2400:3200::1?db=ip2region');
  const body = await r.json();
  expect(body.code === 200 && body.data.city.includes('杭州'), `${r.status} ${JSON.stringify(body)}`);
});

await check('ip2region-only：db=ip2region 无数据 IP → 404', async () => {
  const r = await callIp2('https://site.test/api/geoip/203.0.113.9?db=ip2region');
  const body = await r.json();
  expect(r.status === 404 && body.errorCode === 'NOT_FOUND', `status=${r.status}`);
});

console.log(`\n通过 ${pass}，失败 ${fail}`);
if (fail > 0) process.exit(1);