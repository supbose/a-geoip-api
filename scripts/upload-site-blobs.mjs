/**
 * 把 data/ 里的 IP 库上传到站点级 Blobs store（`geoip`）。
 *
 * 用途：本地 `netlify deploy` 路线。Netlify CLI 只能写站点级 store，不能写
 * deploy store，所以本地部署的库走这里一次性上传；函数会先读 deploy store，
 * 取不到再回退到这个站点级 store。
 *
 * 云端 Git 构建不需要跑本脚本 —— 构建期 `scripts/stage-blobs.mjs` 写 deploy store。
 *
 * 用法：node scripts/upload-site-blobs.mjs [--force]
 *   --force  即使 store 里已有同名键也重新上传（默认全部覆盖）
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dataDir = process.env.GEOIP_DATA_DIR || path.join(root, 'data');
const storeName = process.env.BLOB_STORE || 'geoip';

const FILES = [
  'GeoLite2-City.mmdb',
  'GeoLite2-ASN.mmdb',
  'qqwry.ipdb',
  'ip2region_v4.xdb',
  'ip2region_v6.xdb',
];

const cli = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const cliArgs = ['--yes', 'netlify-cli@27', 'blobs:set', storeName];

for (const name of FILES) {
  const file = path.join(dataDir, name);
  if (!fs.existsSync(file)) {
    console.warn(`[upload-site-blobs] 跳过缺失文件 ${name}`);
    continue;
  }
  const size = (fs.statSync(file).size / 1048576).toFixed(1);
  console.log(`[upload-site-blobs] ${name}  ${size}MB`);
  execFileSync(cli, [...cliArgs, name, '--input', file], { stdio: 'inherit' });
}

console.log(`[upload-site-blobs] 完成：store=${storeName}`);