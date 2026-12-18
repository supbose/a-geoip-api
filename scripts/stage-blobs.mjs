/**
 * 构建期 staging：把仓库根目录 data/ 下的 IP 库复制到
 * `.netlify/blobs/deploy/<store>/`，Netlify 会在构建结束后把这里的文件
 * 上传成 deploy-specific Blobs（file-based uploads）。
 *
 * 注意：Netlify 每次构建前都会清空 `.netlify/blobs/deploy`，仓库里已提交的
 * 文件不会被自动上传，所以必须在构建命令里重新生成。
 *
 * netlify.toml 的 build.command 会调用本脚本；本地跑 `netlify dev` 时不执行，
 * 函数直接用 GEOIP_LOCAL_DIR=data 读目录。
 */

import fs from 'node:fs';
import path from 'node:path';

const root = process.env.NETLIFY_BASE_DIR || process.cwd();
const dataDir = process.env.GEOIP_DATA_DIR || path.join(root, 'data');
const storeName = process.env.BLOB_STORE || 'geoip';
const targetDir = path.join(root, '.netlify', 'blobs', 'deploy', storeName);

// 本地 `netlify deploy` 路线：CLI 不能上传 deploy store，上传步骤会报 ExpiredToken，
// 用 GEOIP_SKIP_DEPLOY_STORE=1 跳过 staging（库改由 scripts/upload-site-blobs.mjs
// 写到站点级 store）。同时清掉上次残留，避免 CLI 再去传一遍。
if (process.env.GEOIP_SKIP_DEPLOY_STORE === '1') {
  fs.rmSync(targetDir, { recursive: true, force: true });
  console.log('[stage-blobs] GEOIP_SKIP_DEPLOY_STORE=1，跳过 deploy store staging 并清理残留');
  process.exit(0);
}

// 与 netlify/functions/geoip.mjs 中的 FILES 保持一致；Country-without-asn.mmdb 仅留档，不上传
const FILES = [
  'GeoLite2-City.mmdb',
  'GeoLite2-ASN.mmdb',
  'qqwry.ipdb',
  'ip2region_v4.xdb',
  'ip2region_v6.xdb',
];

if (!fs.existsSync(dataDir)) {
  console.error(`[stage-blobs] 找不到数据目录 ${dataDir}`);
  process.exit(1);
}

const missing = FILES.filter((name) => !fs.existsSync(path.join(dataDir, name)));
if (missing.length === FILES.length) {
  console.error(`[stage-blobs] data/ 里没有任何库文件：${FILES.join(', ')}`);
  process.exit(1);
}
if (missing.length > 0) console.warn(`[stage-blobs] 跳过缺失文件：${missing.join(', ')}`);

fs.rmSync(targetDir, { recursive: true, force: true });
fs.mkdirSync(targetDir, { recursive: true });

const started = Date.now();
let total = 0;
for (const name of FILES) {
  const source = path.join(dataDir, name);
  if (!fs.existsSync(source)) continue;
  fs.copyFileSync(source, path.join(targetDir, name));
  const size = fs.statSync(source).size;
  total += size;
  console.log(`[stage-blobs] ${name}  ${(size / 1048576).toFixed(1)}MB`);
}

console.log(
  `[stage-blobs] 已写入 ${targetDir}：${(total / 1048576).toFixed(1)}MB，用时 ${Date.now() - started}ms`,
);