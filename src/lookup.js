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
 * 语言参数 lang：
 *   lang=zh（默认）  保持原样，不额外查询；国家/省/市取中文名，大洲取 code
 *   lang=en          国家/省/市/大洲优先取 GeoLite2 City 的 names.en（如 China / Zhejiang /
 *                    Hangzhou / Asia）；缺英文按 zh 的原优先级回退中文。db 不含 mmdb 时
 *                    额外查一次 City 库专取英文（库已在内存，亚毫秒级）。非法值由调用方报 400。
 *
 * 所选数据源都没有该 IP 的信息时返回 NOT_FOUND，避免返回全空记录。
 */

import { parseIp } from './ipaddr.js';
import {
  COUNTRY_EN, PROVINCE_EN, CITY_EN, FOREIGN_REGION_EN, translateRegion, translateIsp,
} from './zh-en-map.js';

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

/** 归一 lang 参数；不认识的返回 null（由调用方报 400）。 */
export function normalizeLang(value) {
  const v = String(value === undefined || value === null ? '' : value).trim().toLowerCase();
  if (v === '' || v === 'zh' || v === 'zh-cn' || v === 'cn') return 'zh';
  if (v === 'en' || v === 'en-us') return 'en';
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
// GeoLite2 名称对象的多语言取值，如 names.en / names['zh-CN']
const nameIn = (obj, lang) => {
  const names = obj && obj.names;
  return names ? str(names[lang]) : '';
};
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
   * @param {{db?: string, lang?: string}} [options] db 数据源（qqwry/ip2region/mmdb/all，默认 qqwry）；
   *   lang=zh（默认，中文）| lang=en（英文名，缺英文回退中文）
   * @returns {Promise<object>}
   */
  async lookup(input, options = {}) {
    const ip = parseIp(input);
    if (!ip) throw new LookupError(`无效的 IP 地址: ${input}`, 'INVALID_IP', String(input));

    const db = normalizeDb(options.db === undefined ? 'qqwry' : options.db) || 'qqwry';
    const lang = normalizeLang(options.lang === undefined ? 'zh' : options.lang) || 'zh';
    const wantEn = lang === 'en';
    const use = (name) => db === 'all' || db === name;

    const cityValue = use('mmdb') && this.city ? await this.city.lookup(ip.bytes) : null;
    // lang=en 且所选 db 不含 mmdb 时补查一次 City 库专取英文名称。库已在实例内存中，
    // 查询为亚毫秒级；NOT_FOUND 判定仍只依据所选 db，不改变原语义。
    const enCity = wantEn && !use('mmdb') && this.city ? await this.city.lookup(ip.bytes) : null;
    const nameCity = cityValue || enCity;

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
      nameCity && Array.isArray(nameCity.subdivisions) ? nameCity.subdivisions[0] : null;

    const [ispName, ispSrc] = first(
      [q('isp_domain'), 'qqwry'],
      [p('isp'), 'ip2region'],
      [asnValue && asnValue.autonomous_system_organization, 'mmdb-asn'],
    );

    // lang=en 时优先取 City 的英文名；该字段缺失则按原优先级回退中文。
    // first() 记录真正命中的来源，sources 不会因补查而虚构。
    const pickName = (nameObj, ...zhCands) =>
      wantEn
        ? first([nameIn(nameObj, 'en'), 'mmdb'], ...zhCands, [nameIn(nameObj, 'zh-CN'), 'mmdb'])
        : first(...zhCands, [nameIn(nameObj, 'zh-CN'), 'mmdb']);

    const [country, countrySrc] = pickName(
      nameCity && nameCity.country,
      [q('country_name'), 'qqwry'],
      [p('country_name'), 'ip2region'],
    );
    // 国家码优先取各库真实值；都没有则留空（由前端显示 "—"），不返回字符串 "null"
    const [countryCode, countryCodeSrc] = first(
      [q('country_code'), 'qqwry'],
      [p('country_code'), 'ip2region'],
      [cityValue && cityValue.country && cityValue.country.iso_code, 'mmdb'],
    );
    const continentName = nameCity && nameCity.continent;
    const [continent, continentSrc] = wantEn
      ? first(
          [nameIn(continentName, 'en'), 'mmdb'],
          [q('continent_code'), 'qqwry'],
          [continentName && continentName.code, 'mmdb'],
        )
      : first(
          [q('continent_code'), 'qqwry'],
          [cityValue && cityValue.continent && cityValue.continent.code, 'mmdb'],
        );
    const [province, provinceSrc] = pickName(
      subdivision,
      [q('region_name'), 'qqwry'],
      [p('province'), 'ip2region'],
    );
    const [city, citySrc] = pickName(
      nameCity && nameCity.city,
      [q('city_name'), 'qqwry'],
      [p('city'), 'ip2region'],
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

    // lang=en 翻译层：GeoLite2 有英文名时上面已取到，这里只翻译仍是中文的值。
    // 命中映射则更新字段并把来源标记为 "<原库>+map"，未命中保留中文、来源不变。
    if (wantEn) {
      const zhFields = [
        ['country', (v) => translateRegion(v, COUNTRY_EN), countrySrc],
        // 省市：国内表优先，国外表兜底（qqwry 对非中国 IP 也给中文省市）
        ['province', (v) => translateRegion(v, PROVINCE_EN, FOREIGN_REGION_EN), provinceSrc],
        ['city', (v) => translateRegion(v, CITY_EN, FOREIGN_REGION_EN), citySrc],
        // 区县同样是 qqwry 中文（如「山景城」「阿什本」），命中则翻译
        ['districts', (v) => translateRegion(v, FOREIGN_REGION_EN, CITY_EN), 'qqwry'],
      ];
      for (const [field, translate, src] of zhFields) {
        const en = translate(data[field]);
        if (en) {
          data[field] = en;
          if (src) sources[field] = `${src}+map`;
        }
      }
      // iana 与国家同义（cz88 风格），同步翻译后的国家名
      data.iana = data.country;
      // 运营商：包含匹配，命中则标记来源
      const ispEn = translateIsp(data.isp);
      if (ispEn) {
        data.isp = ispEn;
        if (ispSrc) sources.isp = `${ispSrc}+map`;
      }
    }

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