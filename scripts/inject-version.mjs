/**
 * 构建期把 package.json 的 version 注入 public/index.html 的页脚版本标记。
 *
 * 背景：首页页脚版本号此前硬编码在 HTML 里，容易与 package.json 脱节。
 * 本脚本在 Netlify 构建时读取 package.json.version，替换
 *   <span data-app-version>vX.Y.Z</span>
 * 的文本，确保发布出去的页面版本始终与本次构建的包版本一致。
 *
 * 设计：
 * - 用 data-app-version 属性定位，避免误改页面里其他版本号文本（如依赖版本）。
 * - 幂等：版本相同则不写文件，不产生无谓的 diff / mtime 变化。
 * - 本地 `netlify dev` 不跑构建脚本，HTML 里保留的硬编码值作为兜底显示。
 *
 * netlify.toml 的 build.command 会在 stage-blobs 之前调用本脚本。
 */

import fs from 'node:fs';
import path from 'node:path';

const root = process.env.NETLIFY_BASE_DIR || process.cwd();
const pkgPath = path.join(root, 'package.json');
const htmlPath = path.join(root, 'public', 'index.html');

let version;
try {
  version = JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version;
} catch (err) {
  console.error(`[inject-version] 读取 ${pkgPath} 失败：${err.message}`);
  process.exit(1);
}
if (!version) {
  console.error('[inject-version] package.json 缺少 version 字段');
  process.exit(1);
}

const html = fs.readFileSync(htmlPath, 'utf8');
const TAG_RE = /(<span\b[^>]*\bdata-app-version\b[^>]*>)([^<]*)(<\/span>)/;
if (!TAG_RE.test(html)) {
  console.error('[inject-version] public/index.html 找不到 data-app-version 标记');
  process.exit(1);
}

const next = html.replace(TAG_RE, (_m, open, _old, close) => `${open}v${version}${close}`);
if (next === html) {
  console.log(`[inject-version] 版本已是 v${version}，无需改动`);
} else {
  fs.writeFileSync(htmlPath, next);
  console.log(`[inject-version] 已注入版本 v${version} → ${htmlPath}`);
}
