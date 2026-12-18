/**
 * 纯真 qqwry.ipdb 只读解析器（全异步）。
 *
 * 按 `meta.fields` 的字段名取值，不按下标取值，
 * 避免标准版 8 列与 ipip 付费版 13 列的错位问题。
 */

const IPV4_FLAG = 0x01;
const IPV6_FLAG = 0x02;

const FIELDS = [
  'country_name',
  'region_name',
  'city_name',
  'district_name',
  'owner_domain',
  'isp_domain',
  'country_code',
  'continent_code',
];

const decoder = new TextDecoder();

function parseRow(fields, row) {
  const cells = row === '' ? [] : row.split('\t');
  const record = {};
  for (const name of FIELDS) record[name] = '';
  for (let i = 0; i < fields.length; i += 1) {
    const name = fields[i];
    if (Object.prototype.hasOwnProperty.call(record, name)) {
      record[name] = cells[i] === undefined ? '' : cells[i];
    }
  }
  return record;
}

export class IpdbReader {
  /** @param {{id:string, size:number, read:Function, readRange:Function}} source */
  static async open(source) {
    const reader = new IpdbReader(source);
    await reader._init();
    return reader;
  }

  constructor(source) {
    this.src = source;
    this.path = source.id;
  }

  async _init() {
    if (this.src.size < 4) throw new Error(`${this.path}: 文件过小，不是合法 IPDB`);
    const head = await this.src.readRange(0, 4);
    const metaLen = ((head[0] << 24) >>> 0) + (head[1] << 16) + (head[2] << 8) + head[3];
    if (this.src.size < 4 + metaLen) throw new Error(`${this.path}: 元数据长度超出文件大小`);

    const metaBytes = await this.src.readRange(4, metaLen);
    let meta;
    try {
      meta = JSON.parse(decoder.decode(metaBytes));
    } catch (err) {
      throw new Error(`${this.path}: 元数据不是合法 JSON（${err.message}）`);
    }
    if (!Array.isArray(meta.fields) || meta.fields.length === 0) {
      throw new Error(`${this.path}: 元数据缺少字段声明`);
    }
    if (typeof meta.node_count !== 'number' || typeof meta.total_size !== 'number') {
      throw new Error(`${this.path}: 元数据缺少 node_count / total_size`);
    }

    const expected = 4 + metaLen + meta.total_size;
    if (this.src.size !== expected) {
      throw new Error(`${this.path}: 文件长度与元数据不一致，期望 ${expected}，实际 ${this.src.size}`);
    }

    this.meta = meta;
    this.fields = meta.fields;
    this.nodeCount = meta.node_count;
    this.totalSize = meta.total_size;
    this.pointerBase = 4 + metaLen;
    this.ipVersion = meta.ip_version;
    this.ipv4Offset = await this._findIpv4Start();
  }

  async _findIpv4Start() {
    let node = 0;
    for (let i = 0; i < 96 && node < this.nodeCount; i += 1) {
      node = await this._node(node, i >= 80 ? 1 : 0);
      if (node === 0) break;
    }
    return node;
  }

  async _node(node, index) {
    const off = this.pointerBase + node * 8 + index * 4;
    const b = await this.src.read(off, 4);
    return ((b[0] << 24) >>> 0) + (b[1] << 16) + (b[2] << 8) + b[3];
  }

  async _data(node) {
    const start = this.pointerBase + this.nodeCount * 8 + (node - this.nodeCount);
    const lenBytes = await this.src.read(start, 2);
    const size = (lenBytes[0] << 8) | lenBytes[1];
    const bytes = await this.src.readRange(start + 2, size);
    return decoder.decode(bytes);
  }

  /** 查询地址；返回按字段名解析的记录，未命中返回 null。 */
  async lookup(ip) {
    const isV4 = ip.version === 4;
    if (isV4 && (this.ipVersion & IPV4_FLAG) === 0) return null;
    if (!isV4 && (this.ipVersion & IPV6_FLAG) === 0) return null;

    const bytes = ip.bytes;
    let node = isV4 ? this.ipv4Offset : 0;
    if (node >= this.nodeCount) return null;

    const bits = bytes.length * 8;
    for (let i = 0; i < bits; i += 1) {
      if (node > this.nodeCount) break;
      const bit = (bytes[i >> 3] >> (7 - (i & 7))) & 1;
      node = await this._node(node, bit);
      if (node === 0) return null;
    }

    if (node <= this.nodeCount) return null;
    return parseRow(this.fields, await this._data(node));
  }
}