/**
 * 冷启动基准：测量「从存储加载五库 + 首次查询」的耗时与内存增量。
 *
 * 运行：
 *   GEOIP_LOCAL_DIR=<库目录> node bench/load.js
 *
 * 在 Netlify 上，这段耗时就是每次新建实例的冷启动成本（存储换成 Blobs，
 * 下载时间取决于 Blobs 到函数的带宽，本地跑只能作为解析与内存占用的下限参考）。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// 与 netlify/functions/geoip.mjs 的 FILES 保持一致；两处列表同源避免不同步
const FILES = [
  'GeoLite2-City.mmdb',
  'GeoLite2-ASN.mmdb',
  'qqwry.ipdb',
  'ip2region_v4.xdb',
  'ip2region_v6.xdb',
];

const sourceDir = process.env.GEOIP_LOCAL_DIR;
if (!sourceDir) {
  console.error('请设置 GEOIP_LOCAL_DIR 指向存放库文件的目录');
  process.exit(2);
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'geoip-bench-'));
// symlink 目标必须是绝对路径：临时目录在 /tmp，相对路径会从那里解析而失效
const absSource = path.resolve(sourceDir);
for (const name of FILES) {
  const p = path.join(absSource, name);
  if (fs.existsSync(p)) fs.symlinkSync(p, path.join(dir, name));
}

process.env.GEOIP_LOCAL_DIR = dir;

const before = process.memoryUsage();
const t0 = process.hrtime.bigint();
const { default: handler } = await import('../netlify/functions/geoip.mjs');
const ctx = { geo: { ip: '1.1.1.1' } };

const warm = await handler(new Request('https://site.test/api/geoip/223.5.5.5'), ctx);
const firstBody = await warm.json();
const t1 = process.hrtime.bigint();
const after = process.memoryUsage();

const t2 = process.hrtime.bigint();
for (let i = 0; i < 500; i += 1) {
  await handler(new Request('https://site.test/api/geoip/223.5.5.5'), ctx);
}
const t3 = process.hrtime.bigint();

const sizes = {};
let total = 0;
for (const name of FILES) {
  const p = path.join(dir, name);
  if (!fs.existsSync(p)) continue;
  sizes[name] = fs.statSync(p).size;
  total += sizes[name];
}

const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;
const ms = (a, b) => Number(b - a) / 1e6;

console.log('库文件：');
for (const [name, size] of Object.entries(sizes)) console.log(`  ${name}: ${mb(size)}`);
console.log(`  合计: ${mb(total)}`);

console.log(`\n首次请求（加载 + 查询）：${ms(t0, t1).toFixed(0)} ms`);
console.log(`  首条结果: ${JSON.stringify(firstBody)}`);
console.log(`RSS 增量：${mb(after.rss - before.rss)}（rss ${mb(before.rss)} → ${mb(after.rss)}）`);
console.log(`堆增量：${mb(after.heapUsed - before.heapUsed)}`);
console.log(`\n热查询 500 次：${ms(t2, t3).toFixed(0)} ms，平均 ${(ms(t2, t3) / 500).toFixed(2)} ms/次`);

fs.rmSync(dir, { recursive: true, force: true });