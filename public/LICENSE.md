# `data/` 目录数据库授权说明

本目录的每个数据库文件都保留其上游授权，不因本项目采用 MIT 而改变。用哪个库，就遵守哪个库的条款。

| 文件 | 数据源 | 授权协议 | 关键义务 | 官方出处 |
| --- | --- | --- | --- | --- |
| `GeoLite2-City.mmdb` | MaxMind | **GeoLite End User License Agreement (EULA)**（以 EULA 为主，可版权元素受 CC BY-SA 4.0 管辖） | 署名 + 附官网链接；新版发布 30 天内删除旧版；不得用于识别个人/家庭/街道地址；向第三方披露受 EULA 6.1 约束 | [GeoLite EULA 全文](https://www.maxmind.com/en/geolite2/eula) |
| `GeoLite2-ASN.mmdb` | MaxMind | GeoLite EULA | 同上 | 同上 |
| `Country-without-asn.mmdb` | MaxMind | GeoLite EULA | 同上；仅留档、不上传部署 | 同上 |
| `qqwry.ipdb` | 纯真网络 CZ88 | **CC BY-SA 4.0**（社区版） | 须获纯真授权；网页/APP 展示署名，或中文技术论坛发文；持续更新需提交截图审核；相同方式共享；非商业数据库、不担准确性责任 | [纯真社区版页](https://www.cz88.net/geo-public) |
| `ip2region_v4.xdb` | ip2region 社区 | **数据文件未单独声明开源协议**；项目实现代码为 Apache-2.0 OR MIT | 免费 xdb 由社区不定期维护；高精度/高频更新场景官方建议购买商业数据；代码协议不自动覆盖数据文件 | [官方社区说明](https://ip2region.net/about/intro) · [代码 LICENSE.md](https://github.com/lionsoul2014/ip2region/blob/master/LICENSE.md) |
| `ip2region_v6.xdb` | ip2region 社区 | 同上 | 同上 | 同上 |

## 署名文案

GeoLite2（MaxMind 官方范例）：

> This product includes GeoLite data created by MaxMind, available from [https://www.maxmind.com](https://www.maxmind.com).

纯真 CZ88（官网"方式一"原文）：

```html
<p>IP地址位置数据由<a href="https://www.cz88.net">纯真CZ88</a>提供支持</p>
```

本项目首页页脚实际采用加了"部分"二字的变体——"部分IP地址位置数据由纯真CZ88提供支持"（英文："Partial IP location data provided by CZ88"）：因为本项目为五库合并查询，省/市/运营商主要来自纯真，但坐标来自 GeoLite2，国家/省/市/运营商的缺漏由 ip2region 补齐（区县仍仅纯真命中时提供），英文模式下省/市还取自 GeoLite2；加"部分"可避免把全部位置数据都归给纯真。署名要素（数据来源"纯真CZ88"+ 官网链接）均保留，仅对范围措辞作事实性限定，不改变署名主体。

## 需要注意的几点

- **GeoLite2 的协议是 EULA + CC BY-SA 4.0**：MaxMind 2019 年将 GeoLite2 从纯 CC BY-SA 4.0 改为专属 EULA。但现行 EULA（2026-02-12 版）明确将 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 纳入协议，规定数据中的可版权元素受其管辖，署名要求见 EULA 第 3 条。所以"完全是 CC BY-SA"和"完全与 CC BY-SA 无关"两种说法都不准确，以 EULA 全文为准。
- **GeoLite2 的第三方披露有限制**：EULA 第 6.1 条规定，除 CC BY-SA 4.0 明确允许的情形外，向第三方披露数据库须事先通知 MaxMind 并取得书面同意；因此不能笼统说「所有再分发都必须商业许可」。本项目把库文件随开源仓库公开分发属于披露行为，是否已被 CC BY-SA 例外覆盖，上游未逐案说明；商用或大规模分发前建议书面确认。仅在自己服务器查询并把结果返回给用户，免费 EULA 即可。
- **纯真社区版需授权**：CC BY-SA 4.0 许可协议之外，纯真还要求获得使用授权——在网页/APP 展示官方署名，或在中文专业论坛发文（二选一）；若要持续获得更新下载权限，还需注册账号并提交截图审核。本项目以首页页脚展示官方署名文案的方式满足展示要求。
- **ip2region 的代码协议 ≠ 数据协议**：官方社区页写明「实现代码和算法永远开源免费（Apache-2.0）」，`LICENSE.md` 的 `SPDX-License-Identifier: Apache-2.0 OR MIT` 也限定于 library；自带的免费 xdb 数据由社区不定期维护，上游未对其单独声明开源协议，官方对高精度需求引导购买商业数据。此前把 xdb 标注为 Apache-2.0 OR MIT 属于过度概括，已更正。
- **本文件仅作说明，不替代上游协议全文**：完整条款以"官方出处"列的原文为准。

> 本项目为开源非商用演示。若要商用，请重新核对上述各库条款，特别是纯真社区版的非商用限制、GeoLite2 的第三方披露限制，以及 ip2region 免费数据的授权边界。
