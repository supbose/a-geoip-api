/**
 * 多库合并查询 —— Netlify 版。
 *
 * 默认只用纯真库（qqwry）；可用 db 参数切换数据源：
 *   db=qqwry      仅纯真（默认）
 *   db=ip2region  仅 ip2region（v4/v6 xdb）
 *   db=mmdb       仅 GeoLite2 City/ASN
 *   db=all        三库合并：qqwry → ip2region → GeoLite2（旧行为）
 *
 * 字段优先级（db=all 时）：country_code qqwry → ip2region → GeoLite2 iso_code（都缺则留空）；
 * continent_code qqwry → GeoLite2；country/province/city qqwry → ip2region → GeoLite2 zh-CN；
 * isp qqwry isp_domain → ip2region isp → ASN 组织名，再做中文运营商归一。
 *
 * 所选数据源都没有该 IP 的信息时返回 NOT_FOUND，避免返回全空记录。
 */

import { parseIp } from './ipaddr.js';

export const DB_MODES = ['qqwry', 'ip2region', 'mmdb', 'all'];

/** 归一 db 参数；不认识的返回 null（由调用方报 400）。 */
export function normalizeDb(value) {
  const v = String(value === undefined || value === null ? '' : value).trim().toLowerCase();
  if (v === '' || v === 'default' || v === 'qqwry' || v === 'chunzhen') return 'qqwry';
  if (v === 'ip2region' || v === 'xdb') return 'ip2region';
  if (v === 'mmdb' || v === 'city' || v === 'geolite2') return 'mmdb';
  if (v === 'all' || v === 'auto') return 'all';
  return null;
}

const ISP_MAP = {
  移动: '中国移动',
  联通: '中国联通',
  电信: '中国电信',
  广电: '中国广电',
  铁通: '中国铁通',
};

export class LookupError extends Error {
  constructor(message, code, ip) {
    super(message);
    this.name = 'LookupError';
    this.code = code;
    this.ip = ip;
  }
}

const str = (v) => (typeof v === 'string' ? v : '');
// 按优先级取第一个非空字符串，并一并记住它来自哪个库。
// 候选形式为 [value, source]；取值规则与旧的 pick(primary, fallback) 完全等价。
const first = (...cands) => {
  for (const [raw, src] of cands) {
    const v = str(raw);
    if (v !== '') return [v, src];
  }
  return ['', null];
};

export class GeoLookup {
  /**
   * @param {{city?: object|null, asn?: object|null, qqwry?: object|null,
   *          ip2regionV4?: object|null, ip2regionV6?: object|null}} readers
   */
  constructor({ city = null, asn = null, qqwry = null, ip2regionV4 = null, ip2regionV6 = null }) {
    this.city = city;
    this.asn = asn;
    this.qqwry = qqwry;
    this.ip2regionV4 = ip2regionV4;
    this.ip2regionV6 = ip2regionV6;
  }

  /** 按地址族选 ip2region 库。 */
  _ip2(ip) {
    return (ip.version === 4 ? this.ip2regionV4 : this.ip2regionV6)?.lookup(ip) || null;
  }

  /** 各库的原始记录，便于排查字段来源。db 控制读取哪些库。 */
  async raw(input, options = {}) {
    const ip = parseIp(input);
    if (!ip) throw new LookupError(`无效的 IP 地址: ${input}`, 'INVALID_IP', String(input));
    const db = normalizeDb(options.db === undefined ? 'qqwry' : options.db) || 'qqwry';
    const use = (name) => db === 'all' || db === name;

    const [city, asn, qqwry] = await Promise.all([
      use('mmdb') && this.city ? this.city.lookup(ip.bytes) : null,
      use('mmdb') && this.asn ? this.asn.lookup(ip.bytes) : null,
      use('qqwry') && this.qqwry ? this.qqwry.lookup(ip) : null,
    ]);
    return { ip: ip.text, db, city, asn, qqwry, ip2region: use('ip2region') ? this._ip2(ip) : null };
  }

  /**
   * 查询归属地。
   * @param {string} input IP 地址
   * @param {{db?: string}} [options] 数据源（qqwry/ip2region/mmdb/all，默认 qqwry）
   * @returns {Promise<object>}
   */
  async lookup(input, options = {}) {
    const ip = parseIp(input);
    if (!ip) throw new LookupError(`无效的 IP 地址: ${input}`, 'INVALID_IP', String(input));

    const db = normalizeDb(options.db === undefined ? 'qqwry' : options.db) || 'qqwry';
    const use = (name) => db === 'all' || db === name;

    const cityValue = use('mmdb') && this.city ? await this.city.lookup(ip.bytes) : null;

    const [asnValue, qqwry] = await Promise.all([
      use('mmdb') && this.asn ? this.asn.lookup(ip.bytes) : null,
      use('qqwry') && this.qqwry ? this.qqwry.lookup(ip) : null,
    ]);
    const ip2 = use('ip2region') ? this._ip2(ip) : null;

    const q = (field) => str(qqwry && qqwry[field]);
    const p = (field) => str(ip2 && ip2[field]);

    // 所选数据源都没有国家信息才认为“查不到”。
    if (!cityValue && q('country_code') === '' && p('country_code') === '') {
      throw new LookupError(`未找到该 IP 的归属地数据: ${ip.text}`, 'NOT_FOUND', ip.text);
    }

    const subdivision =
      cityValue && Array.isArray(cityValue.subdivisions) ? cityValue.subdivisions[0] : null;

    const [ispName, ispSrc] = first(
      [q('isp_domain'), 'qqwry'],
      [p('isp'), 'ip2region'],
      [asnValue && asnValue.autonomous_system_organization, 'mmdb-asn'],
    );

    const [country, countrySrc] = first(
      [q('country_name'), 'qqwry'],
      [p('country_name'), 'ip2region'],
      [cityValue && cityValue.country && cityValue.country.names && cityValue.country.names['zh-CN'], 'mmdb'],
    );
    // 国家码优先取各库真实值；都没有则留空（由前端显示 "—"），不返回字符串 "null"
    const [countryCode, countryCodeSrc] = first(
      [q('country_code'), 'qqwry'],
      [p('country_code'), 'ip2region'],
      [cityValue && cityValue.country && cityValue.country.iso_code, 'mmdb'],
    );
    const [continent, continentSrc] = first(
      [q('continent_code'), 'qqwry'],
      [cityValue && cityValue.continent && cityValue.continent.code, 'mmdb'],
    );
    const [province, provinceSrc] = first(
      [q('region_name'), 'qqwry'],
      [p('province'), 'ip2region'],
      [subdivision && subdivision.names && subdivision.names['zh-CN'], 'mmdb'],
    );
    const [city, citySrc] = first(
      [q('city_name'), 'qqwry'],
      [p('city'), 'ip2region'],
      [cityValue && cityValue.city && cityValue.city.names && cityValue.city.names['zh-CN'], 'mmdb'],
    );

    // 字段对齐 cz88 的 code/data 结构（camelCase）。区划编码类（geocode、provinceCode、
    // cityCode、districtCode）没有数据来源，不输出，避免虚构；districts 仅 qqwry 命中时给。
    const data = { ip: ip.text, country, province, city };

    // 各字段的实际来源，供调用方判断可信度。db=all 时不同维度可能来自不同库，
    // 例如行政区取自 qqwry、坐标取自 GeoLite2，用户可据此决定采信哪些字段。
    const sources = {
      country: countrySrc,
      countryCode: countryCodeSrc,
      province: provinceSrc,
      city: citySrc,
      isp: ispSrc,
      continent: continentSrc,
    };

    const districts = q('district_name');
    if (districts) {
      data.districts = districts;
      sources.districts = 'qqwry';
    }

    data.isp = ISP_MAP[ispName] || ispName;
    data.iana = country;
    data.ianaEn = countryCode;
    data.continent = continent;
    data.countryCode = countryCode;
    data.db = db;

    const location = cityValue && cityValue.location;
    if (location && typeof location.latitude === 'number' && typeof location.longitude === 'number') {
      data.geoCenter = {
        latitude: location.latitude.toFixed(6),
        longitude: location.longitude.toFixed(6),
      };
      sources.geoCenter = 'mmdb';
    }

    // 只暴露本次实际产生的来源，未命中的维度不列出
    data.sources = Object.fromEntries(Object.entries(sources).filter(([, v]) => v !== null));

    return data;
  }
}