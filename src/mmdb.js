/**
 * MaxMind DB（.mmdb）只读解析器（全异步）。
 *
 * 所有读取都经 `await source.read(...)`：源文件由调用方提供，
 * 本项目用 MemorySource 把整份库驻留内存后随机读取。
 */

const DATA_SECTION_SEPARATOR = 16;
const METADATA_MAX_SIZE = 128 * 1024;
// 单例：decode() 默认非流式、每次调用独立，复用避免每条 UTF-8 记录都构造 TextDecoder
const utf8Decoder = new TextDecoder();
const POINTER_VALUE_OFFSET = [0, 2048, 526336, 0];
const MAX_DECODED_VALUES = 200000;
const MARKER = new Uint8Array([
  0xab, 0xcd, 0xef, 0x4d, 0x61, 0x78, 0x4d, 0x69, 0x6e, 0x64, 0x2e, 0x63, 0x6f, 0x6d,
]);

const T_POINTER = 1;
const T_UTF8 = 2;
const T_DOUBLE = 3;
const T_BYTES = 4;
const T_UINT16 = 5;
const T_UINT32 = 6;
const T_MAP = 7;
const T_INT32 = 8;
const T_UINT64 = 9;
const T_UINT128 = 10;
const T_ARRAY = 11;
const T_CONTAINER = 12;
const T_END = 13;
const T_BOOLEAN = 14;
const T_FLOAT = 15;

function findMarker(bytes) {
  outer: for (let i = bytes.length - MARKER.length; i >= 0; i -= 1) {
    for (let j = 0; j < MARKER.length; j += 1) {
      if (bytes[i + j] !== MARKER[j]) continue outer;
    }
    return i;
  }
  return -1;
}

/** 内存中的一段字节窗口，供元数据解析使用（绝对偏移 = base + 相对偏移）。 */
class ByteWindow {
  constructor(bytes, base) {
    this.bytes = bytes;
    this.base = base;
    this.size = base + bytes.length;
  }

  async read(offset, length) {
    const rel = offset - this.base;
    if (rel < 0 || rel + length > this.bytes.length) {
      throw new Error(`元数据窗口越界: ${offset}+${length}`);
    }
    return this.bytes.subarray(rel, rel + length);
  }

  async readRange(offset, length) {
    return this.read(offset, length);
  }
}

class Decoder {
  constructor(source, dataStart) {
    this.src = source;
    this.dataStart = dataStart;
    this.win = null;
    this.winOff = 0;
    this.decoded = 0;
  }

  reset() {
    this.decoded = 0;
  }

  async _read(off, n) {
    if (n === 0) return new Uint8Array(0);
    const w = this.win;
    if (w && off >= this.winOff && off + n <= this.winOff + w.length) {
      const rel = off - this.winOff;
      return w.subarray(rel, rel + n);
    }
    const available = this.src.size - off;
    if (available < n) throw new Error(`数据段越界: ${off}+${n} > ${this.src.size}`);
    const want = Math.max(n, Math.min(4096, available));
    this.win = await this.src.read(off, want);
    this.winOff = off;
    return this.win.subarray(0, n);
  }

  async _u8(off) {
    return (await this._read(off, 1))[0];
  }

  async _uint(off, n) {
    const b = await this._read(off, n);
    let v = 0;
    for (let i = 0; i < n; i += 1) v = v * 256 + b[i];
    return v;
  }

  async _f64(off) {
    const b = await this._read(off, 8);
    return new DataView(b.buffer, b.byteOffset, 8).getFloat64(0);
  }

  async _f32(off) {
    const b = await this._read(off, 4);
    return new DataView(b.buffer, b.byteOffset, 4).getFloat32(0);
  }

  async decode(pos) {
    if ((this.decoded += 1) > MAX_DECODED_VALUES) {
      throw new Error('数据库解码量异常：疑似指针链放大，已中止本次查询');
    }
    const control = await this._u8(pos);
    let type = control >> 5;
    let size = control & 0x1f;
    let p = pos + 1;

    if (type === 0) {
      type = (await this._u8(p)) + 7;
      p += 1;
    }

    if (type === T_POINTER) {
      const psize = (control >> 3) & 3;
      let packed;
      if (psize === 0) packed = ((control & 0x7) << 8) | (await this._u8(p));
      else if (psize === 1) packed = ((control & 0x7) << 16) | (await this._uint(p, 2));
      else if (psize === 2) packed = ((control & 0x7) << 24) | (await this._uint(p, 3));
      else packed = await this._uint(p, 4);
      const [decoded] = await this.decode(this.dataStart + POINTER_VALUE_OFFSET[psize] + packed);
      return [decoded, p + psize + 1];
    }

    if (size === 29) {
      size = 29 + (await this._u8(p));
      p += 1;
    } else if (size === 30) {
      size = 285 + (await this._uint(p, 2));
      p += 2;
    } else if (size === 31) {
      size = 65821 + (await this._uint(p, 3));
      p += 3;
    }

    switch (type) {
      case T_UTF8: {
        const bytes = await this._read(p, size);
        return [utf8Decoder.decode(bytes), p + size];
      }
      case T_DOUBLE:
        return [await this._f64(p), p + 8];
      case T_BYTES: {
        const bytes = await this._read(p, size);
        return [bytes.slice(), p + size];
      }
      case T_UINT16:
      case T_UINT32:
        return [await this._uint(p, size), p + size];
      case T_MAP: {
        const obj = {};
        let q = p;
        for (let i = 0; i < size; i += 1) {
          const [k, q1] = await this.decode(q);
          const [v, q2] = await this.decode(q1);
          obj[String(k)] = v;
          q = q2;
        }
        return [obj, q];
      }
      case T_INT32: {
        const b = await this._read(p, size);
        let v = 0;
        for (let i = 0; i < size; i += 1) v = v * 256 + b[i];
        if (size > 0 && b[0] & 0x80) v -= 2 ** (8 * size);
        return [v, p + size];
      }
      case T_UINT64: {
        const b = await this._read(p, size);
        let v = 0n;
        for (let i = 0; i < size; i += 1) v = (v << 8n) | BigInt(b[i]);
        return [Number(v), p + size];
      }
      case T_UINT128: {
        const b = await this._read(p, size);
        let v = 0n;
        for (let i = 0; i < size; i += 1) v = (v << 8n) | BigInt(b[i]);
        return [`0x${v.toString(16).padStart(32, '0')}`, p + size];
      }
      case T_ARRAY: {
        const arr = [];
        let q = p;
        for (let i = 0; i < size; i += 1) {
          const [v, q2] = await this.decode(q);
          arr.push(v);
          q = q2;
        }
        return [arr, q];
      }
      case T_CONTAINER:
        return this.decode(p);
      case T_END:
        return [null, p];
      case T_BOOLEAN:
        return [size !== 0, p];
      case T_FLOAT:
        return [await this._f32(p), p + 4];
      default:
        throw new Error(`未知数据类型 ${type} @ ${pos}`);
    }
  }
}

export class Mmdb {
  /** @param {{id:string, size:number, read:Function, readRange:Function}} source */
  static async open(source) {
    const db = new Mmdb(source);
    await db._init();
    return db;
  }

  constructor(source) {
    this.src = source;
    this.path = source.id;
  }

  async _init() {
    const tailLen = Math.min(this.src.size, METADATA_MAX_SIZE);
    const tailOff = this.src.size - tailLen;
    // 元数据段一次性取回（1 次请求），不走块缓存
    const tail = await this.src.readRange(tailOff, tailLen);
    const idx = findMarker(tail);
    if (idx < 0) throw new Error(`${this.path}: 不是合法的 MaxMind DB（未找到 metadata 标记）`);

    const metaStart = tailOff + idx + MARKER.length;
    const decoder = new Decoder(new ByteWindow(tail, tailOff), metaStart);
    const [meta] = await decoder.decode(metaStart);
    if (!meta || typeof meta.node_count !== 'number') {
      throw new Error(`${this.path}: metadata 解析失败`);
    }

    this.metadata = meta;
    this.nodeCount = meta.node_count;
    this.recordSize = meta.record_size;
    this.ipVersion = meta.ip_version;
    if (![24, 28, 32].includes(this.recordSize)) {
      throw new Error(`${this.path}: 不支持的 record_size ${this.recordSize}`);
    }
    this.nodeSize = this.recordSize / 4;
    this.treeSize = this.nodeCount * this.nodeSize;
    this.dataStart = this.treeSize + DATA_SECTION_SEPARATOR;
    this.decoder = new Decoder(this.src, this.dataStart);
    this._ipv4Start = null;
  }

  async _record(node, index) {
    const b = await this.src.read(node * this.nodeSize, this.nodeSize);
    switch (this.recordSize) {
      case 32: {
        const o = index * 4;
        return ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
      }
      case 24:
        return index === 0
          ? (b[0] << 16) | (b[1] << 8) | b[2]
          : (b[3] << 16) | (b[4] << 8) | b[5];
      case 28:
        return index === 0
          ? ((b[3] & 0xf0) << 20) | (b[0] << 16) | (b[1] << 8) | b[2]
          : ((b[3] & 0x0f) << 24) | (b[4] << 16) | (b[5] << 8) | b[6];
      default:
        throw new Error(`不支持的 record_size ${this.recordSize}`);
    }
  }

  async _ipv4StartNode() {
    if (this._ipv4Start !== null) return this._ipv4Start;
    let node = 0;
    for (let i = 0; i < 96 && node < this.nodeCount; i += 1) node = await this._record(node, 0);
    this._ipv4Start = node;
    return node;
  }

  /** 查询地址，返回解码后的原始对象；未命中返回 null。 */
  async lookup(bytes) {
    const bits = bytes.length * 8;
    let node = 0;

    if (this.ipVersion === 6) {
      if (bits === 32) node = await this._ipv4StartNode();
    } else if (bits !== 32) {
      return null;
    }

    this.decoder.reset();
    for (let i = 0; i < bits && node < this.nodeCount; i += 1) {
      const bit = (bytes[i >> 3] >> (7 - (i & 7))) & 1;
      node = await this._record(node, bit);
    }

    if (node <= this.nodeCount) return null;
    const pos = this.treeSize + (node - this.nodeCount);
    const [value] = await this.decoder.decode(pos);
    return value;
  }
}