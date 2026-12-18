/**
 * 本地 CLI 部署入口：`npm run deploy`。
 *
 * Netlify CLI 不能写 deploy-specific store，构建阶段的 blobs upload 会报
 * ExpiredToken，所以这里设 GEOIP_SKIP_DEPLOY_STORE=1 让 stage-blobs 跳过 staging
 * 并清掉残留目录。库由 `npm run upload:blobs` 写到站点级 store，函数运行时
 * 先读 deploy store、取不到再回退站点级 store。
 *
 * 云端 Git 构建不需要这个脚本：直接跑 netlify.toml 的 build command 即可。
 */

import { execSync } from 'node:child_process';

process.env.GEOIP_SKIP_DEPLOY_STORE = '1';
execSync('npx --yes netlify-cli@27 deploy --prod', { stdio: 'inherit', env: process.env });