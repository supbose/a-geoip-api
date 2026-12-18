/**
 * 内存字节源：Netlify Blobs 只能整份读取，取回后由它提供随机访问。
 *
 * 提供 size / read / readRange 三个方法，
 * 因此 MMDB / IPDB 解析器通过统一的异步接口访问字节。
 */

export class MemorySource {
  constructor(id, buffer) {
    this.id = id;
    this.buffer = buffer;
    this.size = buffer.length;
    this.fetches = 1;
  }

  async read(offset, length) {
    if (offset < 0 || length < 0 || offset + length > this.size) {
      throw new Error(`越界读取 ${this.id}: ${offset}+${length} > ${this.size}`);
    }
    return this.buffer.subarray(offset, offset + length);
  }

  async readRange(offset, length) {
    return this.read(offset, length);
  }

  close() {}
}