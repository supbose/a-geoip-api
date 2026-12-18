/**
 * 每周拉取开源 IP 库到 data/，仅在内容真正变化时覆盖（原子替换）。
 * 供 .github/workflows/deploy.yml 的定时任务调用，也可本地手动运行。
 *
 * 数据源（均为项目当前使用的上游）：
 *   GeoLite2-City/ASN  → P3TERX/GeoLite.mmdb 的 latest release
 *   qqwry.ipdb         → nmgliangwei/qqwry.ipdb 的 latest release
 *   ip2region v4/v6    → lionsoul2014/ip2region master 分支 data/ 下的 xdb
 *
 * 更新判定：
 *   - release 源先用 API 返回的 digest(sha256) 与本地对比，一致则免下载跳过；
 *   - 其余情况下载到内存后按 sha256 对比，只有不同才写入 data/；
 *   - 下载内容做大小下限校验，避免把错误页/截断文件写进库。
 *
 * 结果通过 stdout 打印，并写入 $GITHUB_OUTPUT（若存在）：
 *   changed=true|false  是否有库被更新，workflow 据此决定是否 commit/push
 *   failed=<n>          拉取失败的源数量
 * 单个源失败仅告警、不中断其余源，也不会把损坏文件写进 data/。
 * 外部源均匿名访问；ACCESS_TOKEN（PAT）仅供 workflow 内 git push 使用，不用于拉取外部数据。
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dataDir = process.env.GEOIP_DATA_DIR || path.join(root, 'data');

// 注意：所有数据源都是外部公开仓库，请求一律匿名。
// ACCESS_TOKEN（PAT）只用于 workflow 里的 git push，不传给本脚本；
// 带上无效 token 访问外部仓库反而会鉴权失败，因此这里一律匿名请求。

// 合理的库文件大小下限（1MB）：低于此值视为下载失败，不覆盖本地文件
const MIN_SIZE = 1024 * 1024;

// release 源：从 latest release 的 assets 里按文件名精确匹配
const RELEASE_SOURCES = [
  { file: 'GeoLite2-City.mmdb', repo: 'P3TERX/GeoLite.mmdb', asset: 'GeoLite2-City.mmdb' },
  { file: 'GeoLite2-ASN.mmdb', repo: 'P3TERX/GeoLite.mmdb', asset: 'GeoLite2-ASN.mmdb' },
  { file: 'qqwry.ipdb', repo: 'nmgliangwei/qqwry.ipdb', asset: 'qqwry.ipdb' },
];

// 原始文件源：固定 raw 地址（上游把 xdb 放在 master/data/，release 不带 assets）
const RAW_SOURCES = [
  {
    file: 'ip2region_v4.xdb',
    url: 'https://raw.githubusercontent.com/lionsoul2014/ip2region/master/data/ip2region_v4.xdb',
  },
  {
    file: 'ip2region_v6.xdb',
    url: 'https://raw.githubusercontent.com/lionsoul2014/ip2region/master/data/ip2region_v6.xdb',
  },
];

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function localSha(file) {
  const p = path.join(dataDir, file);
  if (!fs.existsSync(p)) return '';
  return sha256(fs.readFileSync(p));
}

function githubHeaders(json = false) {
  const h = { 'User-Agent': 'geoip-db-updater/1.0' };
  if (json) h.Accept = 'application/vnd.github+json';
  return h;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: githubHeaders(true),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`API HTTP ${res.status}`);
  return res.json();
}

/** 带重试的二进制下载（外部公开资源，匿名访问）。 */
async function fetchBuffer(url) {
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const headers = { 'User-Agent': 'geoip-db-updater/1.0' };
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(180_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < MIN_SIZE) {
        throw new Error(`下载内容过小 ${buf.length}B（疑似错误页或截断）`);
      }
      return buf;
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
  throw lastErr;
}

/** 同目录临时文件 + rename，保证原子替换且不跨盘（兼容 Windows）。 */
function atomicWrite(file, buf) {
  const dest = path.join(dataDir, file);
  const tmp = `${dest}.tmp-${process.pid}`;
  try {
    fs.writeFileSync(tmp, buf);
    fs.renameSync(tmp, dest);
  } finally {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
  }
}

async function updateFromRelease(src) {
  const rel = await fetchJson(`https://api.github.com/repos/${src.repo}/releases/latest`);
  const asset = (rel.assets || []).find((a) => a.name === src.asset);
  if (!asset) throw new Error(`${src.repo} 最新 release 无 asset ${src.asset}`);

  const remoteSha = String(asset.digest || '').replace(/^sha256:/i, '').toLowerCase();
  const before = localSha(src.file);

  // API 提供了 digest 且本地一致 → 免下载直接跳过
  if (remoteSha && remoteSha === before) {
    return { status: 'skip', version: rel.tag_name };
  }

  const buf = await fetchBuffer(asset.browser_download_url);
  const digest = sha256(buf);
  if (digest === before) return { status: 'skip', version: rel.tag_name };

  atomicWrite(src.file, buf);
  return { status: 'update', version: rel.tag_name, bytes: buf.length };
}

async function updateFromRaw(src) {
  const before = localSha(src.file);
  const buf = await fetchBuffer(src.url);
  const digest = sha256(buf);
  if (digest === before) return { status: 'skip' };

  atomicWrite(src.file, buf);
  return { status: 'update', bytes: buf.length };
}

async function main() {
  if (!fs.existsSync(dataDir)) {
    console.error(`[db-update] 数据目录不存在：${dataDir}`);
    process.exit(1);
  }

  const changed = [];
  const failed = [];
  const tasks = [
    ...RELEASE_SOURCES.map((s) => ({ ...s, kind: 'release' })),
    ...RAW_SOURCES.map((s) => ({ ...s, kind: 'raw' })),
  ];

  for (const src of tasks) {
    try {
      const r = src.kind === 'release'
        ? await updateFromRelease(src)
        : await updateFromRaw(src);
      if (r.status === 'update') {
        const size = r.bytes ? ` ${(r.bytes / 1048576).toFixed(1)}MB` : '';
        const ver = r.version ? ` · ${r.version}` : '';
        changed.push(`${src.file}${size}${ver}`);
        console.log(`[db-update] ${src.file}: 已更新${size}${ver}`);
      } else {
        console.log(`[db-update] ${src.file}: 已是最新${r.version ? ` · ${r.version}` : ''}`);
      }
    } catch (err) {
      failed.push(src.file);
      console.warn(`[db-update] ${src.file}: 拉取失败（本地文件未改动）— ${err.message}`);
    }
  }

  const hasChange = changed.length > 0;
  console.log(
    `\n[db-update] 完成：${changed.length} 个库更新，${failed.length} 个拉取失败` +
      (changed.length ? `\n  更新：${changed.join('; ')}` : '') +
      (failed.length ? `\n  失败：${failed.join('; ')}` : ''),
  );

  const outFile = process.env.GITHUB_OUTPUT;
  if (outFile) {
    fs.appendFileSync(outFile, `changed=${hasChange ? 'true' : 'false'}\n`);
    fs.appendFileSync(outFile, `failed=${failed.length}\n`);
  }
}

main().catch((err) => {
  console.error(`[db-update] 致命错误：${err.stack || err.message}`);
  process.exit(1);
});
