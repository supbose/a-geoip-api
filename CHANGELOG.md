# Changelog

## [1.0.15] - 2026-12-18
### 🚀 新增功能

- [2f9c987](/-/commit/2f9c9877e0ee225ed94f7f49404afd17504f3663) 新增(.workbuddy): 首页 IPv6 过长地址折叠展示 (.workbuddy/memory/2026-12-18.md, public/index.html)

## [1.0.14] - 2026-12-18
### 📝 文档更新

- [1ab77a7](/-/commit/1ab77a7fa199d4f49b70d246ce0b4a0862b7227f) 文档(.workbuddy): 修正 LICENSE 中数据来源说明的事实错误 (.workbuddy/memory/2026-12-18.md, data/LICENSE.md, public/LICENSE.md)

## [1.0.13] - 2026-12-18
### 🚀 新增功能

- [cf5259f](/-/commit/cf5259f473f1990023e456fe1a189c7a77a2706f) 新增(.workbuddy): 页脚追加 Netlify 部署状态徽章 (.workbuddy/memory/2026-12-18.md, public/index.html)

### 🔥 性能优化

- [a2c7109](/-/commit/a2c710994824ab528083957857ae2c66c4007116) 优化(netlify): 冷启动按需加载数据库，默认中文查询只载 qqwry（省 72% 下载） (netlify/functions/geoip.mjs)
- [a14b8d4](/-/commit/a14b8d439a0e66f5e75cebe476beb55912fe7eaa) 优化(core): mmdb 复用 TextDecoder 单例，避免每条 UTF-8 记录重复构造 (src/mmdb.js)

### 📝 文档更新

- [5cc105c](/-/commit/5cc105c1a5c06c0f7a6ae24bc61faeaf8a685241) 文档(README.md): README 说明冷启动按需加载（默认中文只载 qqwry） (README.md)

### 🔧 工具变更

- [27f5c3d](/-/commit/27f5c3de4a91cf9da3d34945cb44a7c26636bc7f) 工具(.workbuddy): 记录性能全面检测与优化实施工作日志 (.workbuddy/memory/2026-12-18.md)

## [1.0.12] - 2026-12-18
### 🚀 新增功能

- [d01286d](/-/commit/d01286d0cdf19f22d0a291ab47aa691d8d910404) 新增(.workbuddy): 增加版本注入脚本并配置 Netlify 构建流程 (.workbuddy/memory/2026-12-18.md, netlify.toml, package.json, public/index.html, scripts/inject-version.mjs)
- [8becb41](/-/commit/8becb413ef4cdf8c3735b94693320e1558585aec) 新增(core): feat+test: lang=en 翻译国外省市/区县/ISP，默认库切换与回退用例 (src/lookup.js, test/verify.js)
- [91fe440](/-/commit/91fe440b41d41fe8d71a6e4717cec4d62cbc201b) 新增(core): 映射表补国外省市/区县(40)与 ISP(26)，translateRegion 支持多表 (src/zh-en-map.js)
- [5f91369](/-/commit/5f9136970ceb2c0a72fbc08f3fc302aa2c29a6b0) 新增(netlify): lang=en 未指定 db 时默认 all，显式 db 优先 (netlify/functions/geoip.mjs)

### 📝 文档更新

- [0b5b107](/-/commit/0b5b107944b2425c34d07d09eea663650f75427f) 文档(public): 纯真署名加部分限定，LICENSE 保留官网原文并说明变体 (data/LICENSE.md, public/LICENSE.md, public/index.html)
- [e59a805](/-/commit/e59a8053f357c0673091ec39575236084a6ffb8b) 文档(README.md): 澄清字段来源由 lang 决定而非 db（省/市与坐标来源） (README.md, public/index.html)
- [97778d7](/-/commit/97778d78394edb400e6d932ffb882f450ed3744f) 文档(README.md): 说明 lang=en 默认 all 库与国外地名/ISP 翻译 (README.md, public/index.html)

## [1.0.11] - 2026-12-18
### 🚀 新增功能

- [61253e3](/-/commit/61253e3c11e3a463e933cd3228692bc594a7cdc9) 新增(core): lang=en 翻译中文省市与国家，sources 标 +map (src/lookup.js)
- [251f722](/-/commit/251f7222787c2c8d4d1203dc2cfcfc96db9ecada) 新增(core): 新增中英地名与运营商映射表（34省/383市/10别名） (src/zh-en-map.js)

### 📝 文档更新

- [c751351](/-/commit/c7513512f7822772232c4a13f19f065927a9def9) 文档(.workbuddy): 更新中英地名映射翻译方案文档及相关测试记录 (.workbuddy/memory/2026-12-18.md)
- [837377b](/-/commit/837377b927f2e69174fe25ca663490e4365aa95e) 文档(README.md): 说明 lang=en 中文地名映射翻译与 +map 来源标注 (README.md, public/index.html)

### ✅ 测试用例

- [b40e1b9](/-/commit/b40e1b95fb2165b4384a87230f879b25084c0626) 测试(tests): 补充中英地名映射翻译与 +map 来源标注用例 (test/verify.js)

## [1.0.10] - 2026-12-18
### 🚀 新增功能

- [fb4c726](/-/commit/fb4c726dc59afd38e152d4a6ddccb545d5578a3a) 新增(public): 页面文案中英双语，按访问地自动切换界面语言 (public/index.html)
- [9200431](/-/commit/9200431baf73938cc2c488011e024ebc48023cec) 新增(public): 首页加中/EN 语言切换控件 (public/index.html)
- [f34804e](/-/commit/f34804e993ebc21c8e73ebbb225f075afa08b85f) 新增(netlify): 接口支持 lang 参数，非法值报 400 INVALID_LANG (netlify/functions/geoip.mjs)
- [fbf02b7](/-/commit/fbf02b75fba94afd959703e2b66080754fcbadac) 新增(core): lookup 支持 lang=en 英文字段，缺英文回退中文 (src/lookup.js)

### 🩹 修复 Bug

- [ec40953](/-/commit/ec40953e258f0032ce04bd7119ae245981bfb33a) 修复(public): 英文提示语中残留的中文 中/EN 改为 ZH/EN (public/index.html)

### 📝 文档更新

- [a41600d](/-/commit/a41600d32fac23d854f49e26d236f77d7694cae4) 文档(.workbuddy): 更新工作记忆文档记录多语言功能开发过程 (.workbuddy/memory/2026-12-18.md)
- [ed82845](/-/commit/ed82845730d243c71105e052852ef374f4f5979a) 文档(README.md): README 补充 lang 参数、英文字段示例与 INVALID_LANG (README.md)

### ✅ 测试用例

- [8c4d42d](/-/commit/8c4d42dc887dfa0cc35c34612fda25df70c8a863) 测试(tests): 补充 lang 参数英文字段、回退与 400 自检 (test/verify.js)

## [1.0.9] - 2026-12-18
### 🚀 新增功能

- [099a038](/-/commit/099a0383fb6fa59d28f33317735e4a5ccf6b40c3) 新增(.workbuddy): 查询按钮显示真实耗时与阶段 (.workbuddy/memory/2026-12-18.md, public/index.html)
- [3b3fffc](/-/commit/3b3fffcd06057d7a796ac18e6f75b5910627bc7c) 新增(.workbuddy): 查询按钮加 loading 状态 (.workbuddy/memory/2026-12-18.md, public/index.html)

### 🩹 修复 Bug

- [e46dbc5](/-/commit/e46dbc5107f00a187bf14a1c0f0ff79067fde566) 修复(.workbuddy): 移除首页无效的 IPv4-only 探测请求 (.workbuddy/memory/2026-12-18.md, public/index.html)

### 📝 文档更新

- [119d56b](/-/commit/119d56bc043ff97deb9aabbff5f23e3134870a61) 文档(.workbuddy): 更新工作日志中的 commit 标识 (.workbuddy/memory/2026-12-18.md)
- [b271353](/-/commit/b2713536acddfd3a494648037efe0a72908424ce) 文档(.workbuddy): 更新工作日志中的 commit 标识 (.workbuddy/memory/2026-12-18.md)
- [bb77378](/-/commit/bb773783c8f3ae646922cd3bef5f9cefa47e3998) 文档(.workbuddy): 更新工作日志中的 commit 标识 (.workbuddy/memory/2026-12-18.md)

## [1.0.8] - 2026-12-18
### 🚀 新增功能

- [6591ecb](/-/commit/6591ecbbe1a65dafbff2b05618d77b5ba32f998f) 新增(.workbuddy): 首页左列补接口说明卡片 (.workbuddy/memory/2026-12-18.md, public/index.html)

### 📝 文档更新

- [84727bb](/-/commit/84727bb90d8fe8a7ee5bb21fba395a0e13a6b8a1) 文档(.workbuddy): 更新工作日志中的commit标识信息 (.workbuddy/memory/2026-12-18.md)
- [df4fa29](/-/commit/df4fa29319cc93b5ef372bd2ffb3a1a77463434b) 文档(.workbuddy): 删除 CHANGELOG 并清理旧提交死链 (.workbuddy/memory/2026-12-18.md, CHANGELOG.md, netlify.toml)

### 🔧 工具变更

- [3a2ea68](/-/commit/3a2ea6820910efc7df5f6a8b52cf46493fb1b465) 工具(data): 初始化项目 (.cnb.yml, .cnb/web_trigger.yml, .github/workflows/deploy.yml, .gitignore, .workbuddy/memory/2026-12-17.md, .workbuddy/memory/2026-12-18.md, CHANGELOG.md, LICENSE, README.md, bench/load.js, data/Country-without-asn.mmdb, data/Country-without-asn.mmdb.sha256sum, data/GeoLite2-ASN.mmdb, data/GeoLite2-City.mmdb, data/LICENSE.md, data/ip2region_v4.xdb, data/ip2region_v6.xdb, data/qqwry.ipdb, design/ui-a.html, design/ui-b.html, design/ui-bc.html, design/ui-c.html, netlify.toml, netlify/functions/geoip.mjs, package-lock.json, package.json, public/LICENSE.md, public/index.html, scripts/deploy-local.mjs, scripts/stage-blobs.mjs, scripts/update-databases.mjs, scripts/upload-site-blobs.mjs, src/ip2region.js, src/ipaddr.js, src/ipdb.js, src/lookup.js, src/memory-source.js, src/mmdb.js, src/store.mjs, test/verify.js)

