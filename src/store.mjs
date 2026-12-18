/**
 * 存储适配：部署时优先读 deploy-specific store，取不到再回退站点级 store；
 * 本地自检时直接用目录里的文件。
 *
 * 两套 store 的分工：
 * - deploy store：云端 Git 构建时由 scripts/stage-blobs.mjs 写入（file-based uploads），
 *   随部署自动更新，是首选来源；
 * - 站点级 store：本地 `netlify deploy` 路径使用（CLI 不能写 deploy store），
 *   由 scripts/upload-site-blobs.mjs 一次性上传，跨部署保留。
 *
 * 函数只需要两个能力：`get(key, {type})` 取整个对象、`getMetadata(key)` 判断存在性。
 * Netlify Blobs 不支持 Range 读取，所以这里不做分块，整份取回后交给内存源。
 */

import fs from 'node:fs';
import path from 'node:path';

// 静态导入：esbuild 才能把 @netlify/blobs 打进函数 bundle（动态 import 会被漏掉）
import { getDeployStore, getStore } from '@netlify/blobs';

export function localFileStore(dir) {
  const full = (key) => path.join(dir, key);

  return {
    async get(key, opts = {}) {
      const p = full(key);
      if (!fs.existsSync(p)) return null;
      const buf = fs.readFileSync(p);
      if (opts.type === 'arrayBuffer') {
        return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      }
      if (opts.type === 'json') return JSON.parse(buf.toString('utf8'));
      if (opts.type === 'text' || !opts.type) return buf.toString('utf8');
      return buf;
    },

    async getMetadata(key) {
      const p = full(key);
      if (!fs.existsSync(p)) return null;
      const st = fs.statSync(p);
      return { etag: `${st.size}-${st.mtimeMs}`, size: st.size, metadata: {} };
    },

    async list(opts = {}) {
      const prefix = opts.prefix || '';
      return {
        blobs: fs
          .readdirSync(dir)
          .filter((name) => name.startsWith(prefix))
          .map((name) => ({ key: name })),
      };
    },
  };
}

/** 先查 primary，键不存在（返回 null）时再查 secondary。 */
export function fallbackStore(primary, secondary) {
  const stores = [primary, secondary].filter(Boolean);

  return {
    async get(key, opts = {}) {
      for (const store of stores) {
        const value = await store.get(key, opts);
        if (value !== null && value !== undefined) return value;
      }
      return null;
    },

    async getMetadata(key, opts = {}) {
      for (const store of stores) {
        const meta = await store.getMetadata(key, opts);
        if (meta) return meta;
      }
      return null;
    },
  };
}

/**
 * 打开一个 store。
 * - 设了 GEOIP_LOCAL_DIR：走本地目录（自检/离线开发）
 * - 否则：deploy store 优先、站点级 store 兜底
 */
export async function openStore(name) {
  const localDir = process.env.GEOIP_LOCAL_DIR;
  if (localDir) return localFileStore(localDir);

  const storeName = name || process.env.BLOB_STORE || 'geoip';

  let deploy = null;
  try {
    deploy = getDeployStore(storeName);
  } catch (err) {
    console.warn(`[geoip] 无 deploy store 上下文（${err.message}）`);
  }

  let site = null;
  try {
    site = getStore(storeName);
  } catch (err) {
    console.warn(`[geoip] 无站点级 store 上下文（${err.message}）`);
  }

  if (deploy && site) return fallbackStore(deploy, site);
  if (deploy || site) return deploy || site;
  throw new Error('无法打开 Netlify Blobs store：既没有 deploy 上下文也没有站点凭证');
}