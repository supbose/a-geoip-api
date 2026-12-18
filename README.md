# geoip-netlify

Netlify Function 版 IP 归属地查询：IP 库放在仓库根目录 **`data/`**，构建时自动写入 **Netlify Blobs**
（deploy-specific store），函数在实例内把库读进内存后直接查询。不需要手工上传库，push 即可部署。

- 库共五份（约 **144MB**）：`GeoLite2-City.mmdb`、`GeoLite2-ASN.mmdb`、`qqwry.ipdb`、`ip2region_v4.xdb`、`ip2region_v6.xdb`
- **按需加载**：冷启动只下载本次查询需要的库——默认中文查询仅载 `qqwry`（约 40MB，下载量省 72%），`db/lang` 需要其他库时才增量补齐；同实例内后续查询纯内存、亚毫秒级。`healthz` 为诊断端点会加载全部五库
- 响应带 `netlify-cdn-cache-control`，同一 IP 命中 CDN 后不再进入函数
- IPv4/IPv6 均可查；qqwry 优先，ip2region 补缺，最后用 GeoLite2

## 目录

```
netlify.toml                    构建命令（stage-blobs）、函数目录与内存配置
package.json                    依赖 @netlify/blobs
.github/workflows/deploy.yml    每周一 0 点自动更新数据库（需 ACCESS_TOKEN）
data/                           IP 库（提交进仓库，构建期复制到 Blobs）
data/LICENSE.md                 各数据库的上游授权明细与官方出处
public/LICENSE.md               随站点发布的授权说明（/LICENSE.md）
scripts/stage-blobs.mjs         构建期：data/ → .netlify/blobs/deploy/geoip/
scripts/update-databases.mjs    每周拉取上游，仅覆盖内容有变化的库
netlify/functions/geoip.mjs     入口：路由、加载、缓存头、错误码
src/store.mjs                   deploy store / 站点 store / 本地目录 三种存储适配
src/memory-source.js            Buffer 随机访问源
src/mmdb.js                     MMDB 异步解析
src/ipdb.js                     qqwry.ipdb 异步解析
src/ip2region.js                ip2region xdb 解析（v4/v6）
src/ipaddr.js                   IP 解析
src/lookup.js                   五库合并（优先级 qqwry → ip2region → GeoLite2）
test/verify.js                  本地自检（模拟 Blobs + 直接调函数）
bench/load.js                   冷启动耗时与内存增量
```

## 库从哪来

`data/` 里的文件直接提交进 Git（约 144MB）。构建时 `npm run build` 对应的
`node scripts/stage-blobs.mjs` 会把它们复制到 `.netlify/blobs/deploy/geoip/`，
Netlify 在构建结束后把该目录上传成 **deploy-specific Blobs**（file-based uploads）。

> 注意：Netlify 每次构建前都会清空 `.netlify/blobs/deploy`，仓库里提交的文件不会被自动上传，
> 所以必须在构建命令里重新生成 —— 这就是 `scripts/stage-blobs.mjs` 存在的原因。

换库：覆盖 `data/` 下的同名文件，重新部署即可；新部署的新实例读新库。

**每周自动更新**：`.github/workflows/deploy.yml` 每周一北京时间 00:00（cron 为 UTC 周日 16:00，
即 `0 16 * * 0`）拉取下列上游，按 sha256 / release digest 比对，**只在内容变化时**覆盖 `data/` 并提交 push；
有更新才跑 `stage-blobs` 校验。push 后若 Netlify 已连接该 GitHub 仓库，云端构建会自动上线新库。
支持在 Actions 页面手动触发；拉取外部源一律匿名，无需 token。

自动更新的前置条件：GitHub 目标仓库（`github.com/supbose/a-geoip-api`）须已建好、公开并启用
Actions，且须在仓库 `Settings → Secrets and variables → Actions` 中配置名为 `ACCESS_TOKEN`
的 secret（classic PAT 勾 `repo` 权限，或 fine-grained PAT 对目标仓库授予 `Contents: write`）。
当前环境 `GITHUB_TOKEN` 不可用，workflow 已改用 `ACCESS_TOKEN`。PAT 的 push 会触发仓库中
其他 `on: push` 的 workflow，但本 workflow 自身没有 push 触发器，不会自我循环。

库来源（与 `scripts/update-databases.mjs` 实际拉取地址一致）：
- `GeoLite2-City.mmdb` / `GeoLite2-ASN.mmdb`：MaxMind（自动更新走 `github.com/P3TERX/GeoLite.mmdb` 的 latest release）
- `qqwry.ipdb`：`github.com/nmgliangwei/qqwry.ipdb` 的 latest release（也可取 npm 包 `qqwry.ipdb`）
- `ip2region_v4.xdb` / `ip2region_v6.xdb`：`github.com/lionsoul2014/ip2region` 的 `master/data/` 下 raw 文件（非 release asset）

## 数据来源与授权

本项目是**开源的非商用演示服务**，对外提供免费查询。项目源码采用 MIT 许可（见根目录 `LICENSE`）；
`data/` 下各数据库保留各自上游授权，**不受 MIT 覆盖**，明细与官方出处见 [`data/LICENSE.md`](data/LICENSE.md)。
署名已加在首页页脚（GeoLite2 + 纯真 CZ88）。若要将本项目或其中数据用于商业用途，请先核实授权：

| 数据源 | 授权协议 | 义务 |
| --- | --- | --- |
| GeoLite2 City / ASN | MaxMind **GeoLite EULA**（可版权元素受 CC BY-SA 4.0 管辖） | 署名并附 MaxMind 链接；新版发布 30 天内删旧库；禁用个人识别；向第三方披露受 EULA 6.1 约束（CC BY-SA 明确允许的情形除外） |
| qqwry.ipdb（社区版） | 纯真网络 **CC BY-SA 4.0** | 须获纯真授权（网页署名或论坛发文二选一）；持续更新需提交截图审核；相同方式共享；**仅限非商用**，不担准确性责任 |
| ip2region xdb | 数据未单独声明开源协议；项目**实现代码**为 Apache-2.0 OR MIT | 免费 xdb 由社区不定期维护，官方建议高精度场景购买商业数据；代码协议不自动覆盖数据文件 |

## 部署

有两条路线，区别在库怎么进 Blobs。

**A. 本地 CLI 部署（当前使用）**

```bash
npm install
npx netlify login
npx netlify link              # 关联已有站点（siteId 在 .netlify/state.json）

npm run upload:blobs          # 五库 → 站点级 store（换库后重跑一次）
npm run deploy                # = netlify deploy --prod
```

本地部署走**站点级 store**：Netlify CLI 不能写 deploy-specific store，构建阶段的 blobs upload
会报 `ExpiredToken`。所以 `npm run deploy` 会设 `GEOIP_SKIP_DEPLOY_STORE=1` 跳过 staging
（`stage-blobs` 同时清掉残留目录）。函数读库顺序：deploy store → 站点级 store。

**B. 云端 Git 构建（push 即带库）**

仓库接到 Netlify 支持的 Git（GitHub/GitLab）后，`netlify.toml` 的 build command 会在云端执行
`stage-blobs`，把 `data/` 复制到 `.netlify/blobs/deploy/geoip/`，Netlify 上传成 deploy-specific
Blobs —— 不需要 `upload:blobs`，push 即部署即带库。cnb.cool 的仓库 Netlify 不能直接连接，
要镜像到 GitHub/GitLab 才能用这条路线。每周自动更新 workflow 的 push 也会触发同一次构建，
但前提是 GitHub 仓库存在、公开并配好 `ACCESS_TOKEN`（见「库从哪来」）。

可用的环境变量：

| 变量 | 作用 |
| --- | --- |
| `BLOB_STORE` | 自定义 store 名，默认 `geoip` |
| `DB_PREFIX` | 库放在 store 子目录时填前缀，默认空 |
| `GEOIP_DATA_DIR` | 构建期数据目录，默认 `data/` |
| `GEOIP_LOCAL_DIR` | 本地自检/开发用：直接读目录里的文件，不访问 Blobs |

## 接口

| 请求 | 说明 |
| --- | --- |
| `GET /api/geoip/1.2.3.4` | 查询指定 IP（IPv4/IPv6 均可） |
| `GET /api/geoip?ip=1.2.3.4` | 同上，query 形式 |
| `GET /api/geoip` | 用访问者自己的 IP |
| `GET /api/geoip/healthz` | 已加载哪些库、各自节点/段数、加载耗时 |

```json
{"code":200,"data":{"ip":"223.5.5.5","country":"中国","province":"浙江","city":"杭州",
"isp":"阿里巴巴anycast公共DNS","iana":"中国","ianaEn":"CN","continent":"AS","countryCode":"CN",
"geoCenter":{"latitude":"30.294300","longitude":"120.166300"}}}
```

同一 IP 加 `lang=en`（字段名不变，仅值切为英文）。未显式指定 `db` 时英文模式默认走 `all`，
因此同时拿到 mmdb 的坐标、原生英文名，以及中文运营商的英文译名：

```json
{"code":200,"data":{"ip":"223.5.5.5","country":"China","province":"Zhejiang","city":"Hangzhou",
"isp":"Alibaba Public DNS","iana":"China","ianaEn":"CN","continent":"Asia","countryCode":"CN",
"db":"all","geoCenter":{"latitude":"30.294300","longitude":"120.166300"},
"sources":{"country":"mmdb","countryCode":"qqwry","province":"mmdb","city":"mmdb","isp":"qqwry+map","continent":"mmdb","geoCenter":"mmdb"}}}
```

City 库缺省市时，由 `qqwry` + 内置映射表补齐拼音英文名（本地库全程离线，无外部翻译 API）：

```json
{"code":200,"data":{"ip":"182.139.160.41","country":"China","province":"Sichuan","city":"Chengdu",
"isp":"China Telecom","iana":"China","ianaEn":"CN","continent":"Asia","countryCode":"CN",
"db":"all","geoCenter":{"latitude":"34.773200","longitude":"113.722000"},
"sources":{"country":"mmdb","countryCode":"qqwry","province":"qqwry+map","city":"qqwry+map","isp":"qqwry+map","continent":"mmdb","geoCenter":"mmdb"}}}
```

响应结构对齐 cz88：成功 `code:200` + `data`（camelCase）；失败 `code:<状态码>` + `errorCode`。

请求参数：

| 参数 | 说明 |
| --- | --- |
| 路径段 / `ip` | 要查询的地址；两者都不给则查访问者自己 |
| `db`（别名 `source`） | 数据源：`qqwry`、`ip2region`、`mmdb`、`all`（三库合并）。默认 `qqwry`；**`lang=en` 且未显式指定时默认 `all`**（信息最全）。显式指定一律尊重，不被 `lang` 覆盖 |
| `lang` | 语言：`zh`（默认，中文）、`en`（国家/省/市/大洲取英文名；City 缺英文时用内置映射表翻中文地名，均未命中保留中文）；其他值报 400 `INVALID_LANG` |
| `type` | `ip4` / `ip6`，校验地址族：显式 IP 不符报 400 `IP_VERSION_MISMATCH`，访问者连接不符报 404 `IP_VERSION_NOT_FOUND` |

`data.db` 返回本次实际使用的数据源；`districts` 仅纯真命中有值，`geoCenter` 仅 `db` 含 `mmdb` 时提供。

字段说明：`districts`（区县）仅在 qqwry 命中时出现；`geoCenter` 来自 GeoLite2 City 的 `location`；
`iana` 是国家中文名、`ianaEn` 是国家码；区划编码（`geocode`、`provinceCode`、`cityCode`、
`districtCode`）暂无数据来源，不输出，避免虚构。

字段优先级（默认 `lang=zh`）：`qqwry` → `ip2region` → `GeoLite2`（City 的 `zh-CN` 名称）；`isp` 再按中文运营商归一
（移动/联通/电信/广电/铁通）。三个来源都没有国家信息才返回 404。

`lang=en` 时国家/省/市/大洲优先取 City 的 `names.en`（如 `China` / `Zhejiang` / `Hangzhou` / `Asia`）；
City 缺英文时按上述优先级回退中文，再用内置映射表（`src/zh-en-map.js`，34 省级 + 383 地级市 + 40 国外地名 + 32 国家 + 26 运营商）
把中文翻成英文名：国内地名用拼音（四川→Sichuan、成都→Chengdu），国外地名用通行英文名
（加利福尼亚州→California、圣克拉拉→Santa Clara、山景城→Mountain View、平壤→Pyongyang），
运营商含 Google/OpenDNS/Cloudflare/阿里云等（中国电信→China Telecom、谷歌公司DNS服务器→Google Public DNS）。
`districts`（区县）同样参与翻译。未收录则保留中文、不虚构。`db` 不含 `mmdb` 时会补查一次 City 库专取英文，不改变 `NOT_FOUND` 判定。
译名口径：国内拼音；港澳台写作 `Hong Kong, China` / `Macao, China` / `Taiwan, China`。
`countryCode` / `ianaEn`（国家码）、`geoCenter` 不受 `lang` 影响；`districts` 值受 `lang` 影响。

`data.sources` 逐字段标注本次取值来自哪个库（值为 `qqwry` / `ip2region` / `mmdb` / `mmdb-asn` / `fallback`；
经映射表翻译的字段标为 `<库>+map`，如 `qqwry+map`；未命中的维度不列出）。

**字段来源由 `lang` 决定，不由 `db` 决定**：默认 `lang=zh` 时国家/省/市优先取纯真（`qqwry`），坐标取自 GeoLite2；
`lang=en` 时则优先取 GeoLite2 City 的英文名——即便 `db=qqwry` 也会补查 City 库取英文名（此时 `sources.city=mmdb`）。
因此 `db=all` + 默认中文时，行政区取自纯真、坐标取自 GeoLite2，两者分别描述 IP 注册地与城市中心点，可能不一致；
`db=all` + 英文时行政区与坐标都来自 GeoLite2，而 `districts` / `isp` 仍来自纯真（经映射表翻译后标 `qqwry+map`）。
对一致性敏感的场景请按维度采信 `sources` 或显式指定 `db`。

错误码：非法 IP `400` + `errorCode:"INVALID_IP"`；非法 `lang` `400` + `errorCode:"INVALID_LANG"`；
查不到 `404` + `errorCode:"NOT_FOUND"`；库未加载 `503`（healthz）或 `500`。所有响应带 `Access-Control-Allow-Origin: *`，显式 IP 查询带 CDN 缓存头，
查访问者自己时 `private, no-store`。

## 自检

```bash
GEOIP_TESTDATA=<MaxMind test-data> GEOIP_SOURCE_DIR=data node test/verify.js
```

没有 MaxMind test-data 时，可直接用仓库里的生产库跑全量（本机即此方式）：

```bash
GEOIP_SOURCE_DIR=data GEOIP_CITY=data/GeoLite2-City.mmdb GEOIP_ASN=data/GeoLite2-ASN.mmdb node test/verify.js
```

覆盖：healthz（含 ip2region 段数）、路径/query/访问者 IP 三种输入、CORS 与 CDN 缓存头、
404/400/405、OPTIONS、IPv4 优先级、IPv6 查询、`lang` 英/中切换与回退、中文地名映射翻译与 `+map` 来源标注、
英文模式默认库切换（`en`→`all`、显式 `db` 优先）、国外省市/区县/ISP 翻译，
以及 **qqwry-only** 与 **ip2region-only** 两种精简模式。本机 44 项全通过。