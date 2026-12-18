'use strict';

/**
 * IP 字符串解析。支持：
 *   `1.2.3.4`、`1.2.3.4:8080`、`::1`、`[::1]`、`[::1]:8080`、
 *   `::ffff:1.2.3.4`（会归一化为 IPv4）、`2001:db8::1`
 */

function ipv4ToBytes(s) {
  const parts = s.split('.');
  if (parts.length !== 4) return null;
  const out = Buffer.alloc(4);
  for (let i = 0; i < 4; i++) {
    if (!/^\d{1,3}$/.test(parts[i])) return null;
    const n = Number(parts[i]);
    if (n > 255) return null;
    out[i] = n;
  }
  return out;
}

function ipv6ToBytes(input) {
  let s = input.toLowerCase();
  let v4 = null;

  if (s.includes('.')) {
    const cut = s.lastIndexOf(':');
    if (cut < 0) return null;
    v4 = ipv4ToBytes(s.slice(cut + 1));
    if (!v4) return null;
    s = s.slice(0, cut + 1);
  }

  const hasCompression = s.includes('::');
  const halves = s.split('::');
  if (halves.length > 2) return null;

  // 末尾的冒号（如 "::ffff:" 折过 IPv4 后）会产生空段，需剔除
  const split = (part) => (part === '' ? [] : part.split(':').filter((x) => x !== ''));
  const head = split(halves[0]);
  let tail = hasCompression ? split(halves[1]) : [];

  if (v4) {
    // 把点分 IPv4 折成两组 16 位
    tail = tail.concat([((v4[0] << 8) | v4[1]).toString(16), ((v4[2] << 8) | v4[3]).toString(16)]);
  }

  let groups;
  if (hasCompression) {
    const fill = 8 - head.length - tail.length;
    if (fill < 0) return null;
    groups = head.concat(new Array(fill).fill('0'), tail);
  } else {
    groups = head;
  }
  if (groups.length !== 8) return null;

  const out = Buffer.alloc(16);
  for (let i = 0; i < 8; i++) {
    if (!/^[0-9a-f]{1,4}$/.test(groups[i])) return null;
    out.writeUInt16BE(parseInt(groups[i], 16), i * 2);
  }
  return out;
}

/**
 * @param {string} raw
 * @returns {{version: 4|6, bytes: Buffer, text: string} | null}
 */
function parseIp(raw) {
  if (typeof raw !== 'string') return null;
  let s = raw.trim();
  if (s === '') return null;

  // [::1]:8080 / [::1]
  if (s.startsWith('[')) {
    const end = s.indexOf(']');
    if (end < 0) return null;
    s = s.slice(1, end);
  } else if (s.split(':').length === 2 && s.includes('.')) {
    // 1.2.3.4:8080
    s = s.split(':')[0];
  }

  if (s.includes(':')) {
    const bytes = ipv6ToBytes(s);
    if (!bytes) return null;
    // ::ffff:1.2.3.4 → 1.2.3.4
    const mapped =
      bytes.slice(0, 10).every((b) => b === 0) && bytes[10] === 0xff && bytes[11] === 0xff;
    if (mapped) {
      const v4 = bytes.subarray(12, 16);
      return { version: 4, bytes: Buffer.from(v4), text: `${v4[0]}.${v4[1]}.${v4[2]}.${v4[3]}` };
    }
    return { version: 6, bytes, text: s };
  }

  const bytes = ipv4ToBytes(s);
  if (!bytes) return null;
  return { version: 4, bytes, text: s };
}

export { parseIp };