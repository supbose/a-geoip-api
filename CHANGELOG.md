# Changelog

## v1.0.2-beta.1 (2026-12-17)
### 🚀 新增功能

- [4fd1321](/-/commit/4fd132176a332b1f620bef152d84d9e147158b9e) 新增(public): 首页 API 面板改用本次真实检测结果，并内置 IPv4-only 探测 (public/index.html)
- [44ff3b4](/-/commit/44ff3b4211b8b203cfcfe739b35a0384d6aec8c1) 新增(README.md): 默认数据源改为纯真，新增 db/type 查询参数 (README.md, design/ui-bc.html, netlify/functions/geoip.mjs, public/index.html, src/lookup.js, test/verify.js)
- [6b875f0](/-/commit/6b875f0e0bf21d433cbf1428a4d2a9e43d5fbae6) 新增(public): 首页换用 ui-bc 视觉并接真实接口 (public/index.html)
- [05ed597](/-/commit/05ed597a6d06df773ef9a67dbb971e15010393e9) 新增(design): 接口响应改为 cz88 对齐的 code/data 结构；首页与设计稿同步 (.github/workflows/deploy.yml, README.md, design/ui-a.html, design/ui-b.html, design/ui-bc.html, design/ui-c.html, netlify/functions/geoip.mjs, public/index.html, src/lookup.js, test/verify.js)

### 🩹 修复 Bug

- [d848c81](/-/commit/d848c81e05803774ea575153c112cc1e8b70063e) 修复(netlify): 经 Cloudflare 代理时用 cf-connecting-ip 取真实访客 IP (netlify/functions/geoip.mjs)
- [02757ad](/-/commit/02757ad32790787354c7a75d4020a99c6c95773d) 修复(public): 首页在 IPv6 连接下标注「IPv4 未检测到」 (public/index.html)

## v1.0.2 (2026-12-17)
### 👷 CI/CD

- [917ed3f](/-/commit/917ed3f0e5204e49ec364571d445f86e852c46c0) CI(netlify.toml): 更新 Netlify 配置，添加构建忽略规则与函数打包设置 (netlify.toml)

## v1.0.3 (2026-12-17)
### 🩹 修复 Bug

- [e34bc8d](/-/commit/e34bc8d00b956858a9859beb27bf8b1e8f37d3fe) 修复(netlify): data/ 库文件变更时触发构建，修复换库不生效 (netlify.toml)

### 📝 文档更新

- [bccf9b8](/-/commit/bccf9b8c262124ddcc1d88626299600bca1c865d) 文档(.workbuddy): 添加工作日志文档 (.workbuddy/memory/2026-12-17.md)
- [cc6b10f](/-/commit/cc6b10f38d51a2c4d9d59b6c92688e3679ab0407) 文档(core): 同步自检项数与解析器注释至 Netlify 现状 (README.md, src/ipdb.js, src/memory-source.js, src/mmdb.js)

### 📝 其他

- [5be0431](/-/commit/5be04319a1b5d32fd798201a529da220313cfa91) bench(README.md): 基准扩展至五库并修正相对路径 (README.md, bench/load.js)

### 👷 CI/CD

- [4bb01fa](/-/commit/4bb01fa9a151735d72cdf0e207eda49bbb92a94f) CI(.cnb.yml): GitHub 同步仅包含函数实际加载的五库 (.cnb.yml)

## v1.0.4 (2026-12-18)
### 🚀 新增功能

- [cc1e75b](/-/commit/cc1e75b427697bb6829cba33665ac505a19f3df2) 新增(README.md): db=all 返回 sources 标注各字段数据来源 (README.md, public/index.html, src/lookup.js)

### 📝 文档更新

- [e4e7487](/-/commit/e4e7487f6cb47b1f1d03674afb5d677dd2694be2) 文档(.workbuddy): 更新工作日志及数据库授权相关记录 (.workbuddy/memory/2026-12-17.md, .workbuddy/memory/2026-12-18.md)
- [3dd8ef3](/-/commit/3dd8ef36a45a8d25b790fbbb350db33b7e1c6e29) 文档(README.md): 首页页脚逐库标注来源链接与协议 (README.md, data/LICENSE.md, public/index.html)
- [8c0027f](/-/commit/8c0027ff48249de16c57a31709b7b28dfb4e7455) 文档(.cnb.yml): 补齐项目与各数据库的授权协议文件 (.cnb.yml, LICENSE, README.md, data/LICENSE.md, public/index.html)
- [6cc3d1c](/-/commit/6cc3d1c086f9b05631299022c255ff4fdc87bc37) 文档(README.md): 明确开源非商用演示定位，修正商用授权提示 (README.md)
- [10cb255](/-/commit/10cb25590914487c6e697300727d3b24b4252351) 文档(README.md): 补数据来源署名与授权说明 (README.md, public/index.html)

## v1.0.5 (2026-12-18)
### 🩹 修复 Bug

- [5d161ed](/-/commit/5d161edca9f71d0b01c7b4f34a8e818814265eb4) 修复(README.md): 补回被悬空提交带走的协议表述修正 (README.md, data/LICENSE.md, public/LICENSE.md)

### 📝 文档更新

- [31e681f](/-/commit/31e681fb3ac381aaeb93e0ce847a08b53b7e7fe3) 文档(.workbuddy): 更新协议核查记录并补全相关说明 (.workbuddy/memory/2026-12-18.md)
- [35e4fb9](/-/commit/35e4fb9c226fde690fcfd04b9534011af1bffbd8) 文档(public): 协议说明随站点发布，页脚链接指向本站 /LICENSE.md (LICENSE, netlify.toml, public/LICENSE.md, public/index.html)

## v1.0.6 (2026-12-18)
### 🚀 新增功能

- [5070295](/-/commit/507029513324c45222bedf8812cd2660e91b6383) 新增(public): 首页标题栏右侧加 GitHub 图标链接 (public/index.html)

### 🩹 修复 Bug

- [668abcc](/-/commit/668abcc5ce5ea37e4afaebfb0eef305d602bf38e) 修复(public): 修复 db=mmdb 缺国家码时返回字符串 null 的显示缺陷 (public/index.html, src/lookup.js)

### 📝 文档更新

- [f45cf50](/-/commit/f45cf507230d76960f0bf1e93dd40ffc0edc520e) 文档(.workbuddy): 更新工作记录，新增首页图标、API缺陷修复等内容 (.workbuddy/memory/2026-12-18.md)

### 🔧 工具变更

- [052b580](/-/commit/052b5800fcaac4e0c311c61c035f5d8e7ab088f9) 工具(ci): 清理本地缓存与无效空文件 (.github/workflows/deploy.yml)

## v1.0.7 (2026-12-18)
### 🔧 工具变更

- [fb8fbaa](/-/commit/fb8fbaaaca415dea573e1dad74d13abe0b39f78e) 工具(ci): workflow 改用 ACCESS_TOKEN 提交数据库更新 (.github/workflows/deploy.yml, scripts/update-databases.mjs)

### 👷 CI/CD

- [a0a8853](/-/commit/a0a885388fe62a2f5881cfa0d97736da101f617f) CI(.workbuddy): 更新部署 workflow 改用 ACCESS_TOKEN 并添加自动更新数据库逻辑 (.workbuddy/memory/2026-12-18.md)
- [dca9752](/-/commit/dca97527ba2836516f28f60cd74ff0597c2977fd) CI(ci): 每日定时自动更新 IP 数据库并触发部署 (.github/workflows/deploy.yml, scripts/update-databases.mjs)

## [1.0.2-beta.0] - 2026-12-17
### 🚀 新增功能

- [d9bf44e](/-/commit/d9bf44e37e8e7f1dcf01fc9a2ead4f7d64d61d3b) 新增(worker): 库改由仓库 data/ 提供，构建期自动写入 deploy Blobs；接入 ip2region (.gitignore, CHANGELOG.md, README.md, bench/load.js, cli.js, geoip-api-分析.md, geoip-lookup-1.0.0.zip, geoip-netlify-1.0.0.zip, geoip-worker-1.0.0.zip, netlify.toml, netlify/README.md, netlify/functions/geoip.mjs, netlify/package.json, netlify/src/ipaddr.js, netlify/src/ipdb.js, netlify/src/lookup.js, netlify/src/mmdb.js, netlify/test/verify.js, package.json, public/index.html, scripts/stage-blobs.mjs, src/index.js, src/ip2region.js, src/ipaddr.js, src/ipdb.js, src/lookup.js, src/memory-source.js, src/mmdb.js, src/source.js, src/store.mjs, test/verify.js, worker/README.md, worker/bench/reads.js, worker/package.json, worker/src/blocksource.js, worker/src/ipaddr.js, worker/src/ipdb.js, worker/src/lookup.js, worker/src/mmdb.js, worker/src/worker.js, worker/test/verify.js, worker/test/worker-smoke.js, worker/wrangler.toml)

### 🩹 修复 Bug

- [61e2f5b](/-/commit/61e2f5b5d983cf33967889a15acd45ae043bff13) 修复(scripts): 本地部署改走站点级 store，修复函数加载与 Free 计划限制 (.cnb.yml, .cnb/web_trigger.yml, .github/workflows/deploy.yml, README.md, netlify.toml, package-lock.json, package.json, scripts/deploy-local.mjs, scripts/stage-blobs.mjs, scripts/upload-site-blobs.mjs, src/store.mjs)

### 🔧 工具变更

- [0da8b56](/-/commit/0da8b56e3e5847121f7577e24994f1a22ffd839f) 工具(.cnb.yml): cnb 同步 include 修正为 scripts/ 并补 package-lock.json (.cnb.yml)

### 👷 CI/CD

- [6b8bec4](/-/commit/6b8bec4e98d8ac9db72124bbe51ecb888d1db82e) CI(.cnb.yml): 更新CNB配置的包含文件列表 (.cnb.yml)

