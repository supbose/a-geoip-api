/**
 * ip2region xdb 只读解析器（structure 2 = IPv4，structure 3 = IPv4/IPv6）。
 *
 * 文件布局（全部小端）：
 *   0    u16 structure（2/3）
 *   2    u16 index policy（1 = 向量索引）
 *   4    u32 builtAt（秒）
 *   8    u32 段索引起点
 *   12   u32 段索引末段位置
 *   16   u16 address family（structure 3）
 *   256  向量索引：65536 桶 × (u32 start, u32 end)
 *   段：start | end | u16 size | u32 ptr（size 为 0 表示该段无数据）
 *   ptr 指向数据段文本（UTF-8）：`国家|省份|城市|ISP|国家码`
 *
 * IPv4 段在文件里按小端存地址数值；IPv6 段按网络序存 16 字节。
 */

const HEADER = 256;
const VECTOR = HEADER;
const SEGMENT_START = HEADER + 65536 * 8;

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) + b[o + 3] * 0x1000000;
const u32be = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;

const clean = (v) => (v === undefined || v === '0' || v === '' ? '' : v);

export class XdbReader {
  /**
   * @param {Buffer} buffer xdb 文件内容
   * @param {string} id 文件名（用于报错与 healthz）
   */
  static open(buffer, id) {
    return new XdbReader(buffer, id);
  }

  constructor(buffer, id) {
    if (!buffer || buffer.length < SEGMENT_START) {
      throw new Error(`${id}: 文件过小，不是合法 xdb`);
    }
    const structure = u16(buffer, 0);
    if (structure !== 2 && structure !== 3) {
      throw new Error(`${id}: 不支持的 structure ${structure}`);
    }
    if (u16(buffer, 2) !== 1) throw new Error(`${id}: 仅支持向量索引（policy=1）`);

    const family = structure === 2 ? 4 : u16(buffer, 16);
    if (family !== 4 && family !== 6) throw new Error(`${id}: 非法地址族 ${family}`);

    const first = u32(buffer, 8);
    const last = u32(buffer, 12);
    const width = family === 4 ? 4 : 16;
    const stride = width * 2 + 6;
    if (first < SEGMENT_START || last < first || (last - first) % stride !== 0 || last + stride > buffer.length) {
      throw new Error(`${id}: 段索引边界非法`);
    }

    this.id = id;
    this.buf = buffer;
    this.family = family;
    this.width = width;
    this.stride = stride;
    this.segmentCount = (last - first) / stride + 1;
    this.builtAt = u32(buffer, 4);
    if (this.segmentCount < 1) throw new Error(`${id}: 段索引为空`);
  }

  /** 段地址与目标比较：返回 <0 段在前、0 相同、>0 段在后。 */
  _cmp(at, key) {
    const b = this.buf;
    if (this.family === 4) {
      const seg = u32(b, at);
      return seg < key ? -1 : seg > key ? 1 : 0;
    }
    for (let i = 0; i < 16; i += 4) {
      const seg = u32be(b, at + i);
      const val = u32be(key, i);
      if (seg !== val) return seg < val ? -1 : 1;
    }
    return 0;
  }

  /**
   * 查询一条记录；未命中返回 null。
   * @param {{version: number, bytes: Uint8Array}} ip
   */
  lookup(ip) {
    if (ip.version !== this.family) return null;

    const b = this.buf;
    const width = this.width;
    const stride = this.stride;
    const bucket = ip.bytes[0] * 256 + ip.bytes[1];
    const bucketAt = VECTOR + bucket * 8;
    const start = u32(b, bucketAt);
    if (start === 0) return null;

    const key = this.family === 4 ? u32be(ip.bytes, 0) : ip.bytes;
    const lastAt = u32(b, bucketAt + 4);
    let lo = 0;
    let hi = Math.floor((lastAt - start) / stride);
    if (hi < 0) return null;

    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const at = start + mid * stride;
      if (this._cmp(at, key) > 0) {
        // 段起点在目标之后
        hi = mid - 1;
        continue;
      }
      if (this._cmp(at + width, key) < 0) {
        // 段终点在目标之前
        lo = mid + 1;
        continue;
      }

      const size = u16(b, at + width * 2);
      if (size === 0) return null;
      const ptr = u32(b, at + width * 2 + 2);
      if (ptr + size > b.length) throw new Error(`${this.id}: 记录指针越界`);
      const region = b.subarray(ptr, ptr + size).toString('utf8');

      return parseRegion(region);
    }
    return null;
  }
}

/** `国家|省份|城市|ISP|国家码`；兼容 4 列旧格式。 */
export function parseRegion(region) {
  const parts = region.split('|');
  if (parts.length >= 5) {
    return {
      country_name: clean(parts[0]),
      province: clean(parts[1]),
      city: clean(parts[2]),
      isp: clean(parts[3]),
      country_code: clean(parts[4]),
      region,
    };
  }
  if (parts.length === 4) {
    return {
      country_name: clean(parts[0]),
      province: clean(parts[1]),
      city: clean(parts[2]),
      isp: clean(parts[3]),
      country_code: '',
      region,
    };
  }
  return { country_name: '', province: '', city: '', isp: '', country_code: '', region };
}