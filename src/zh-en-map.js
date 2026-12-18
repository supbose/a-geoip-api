/**
 * 中文地名/运营商 → 英文映射（仅 lang=en 时用于翻译纯真/ip2region 的中文值）。
 *
 * 只在 GeoLite2 没有英文名、且原值仍含中文时查表；未命中保留中文，不虚构英文名。
 * 译名用汉语拼音；港澳台按中国官方表述写为 "Hong Kong, China" 等。
 * 地区名归一：去掉「省 / 市 / 自治区 / 自治州 / 地区 / 盟」及民族名后缀后再查表。
 */

/** 省级行政区（含直辖市、港澳台） */
export const PROVINCE_EN = {
  北京: 'Beijing', 天津: 'Tianjin', 上海: 'Shanghai', 重庆: 'Chongqing',
  河北: 'Hebei', 山西: 'Shanxi', 辽宁: 'Liaoning', 吉林: 'Jilin', 黑龙江: 'Heilongjiang',
  江苏: 'Jiangsu', 浙江: 'Zhejiang', 安徽: 'Anhui', 福建: 'Fujian', 江西: 'Jiangxi', 山东: 'Shandong',
  河南: 'Henan', 湖北: 'Hubei', 湖南: 'Hunan', 广东: 'Guangdong', 海南: 'Hainan',
  四川: 'Sichuan', 贵州: 'Guizhou', 云南: 'Yunnan', 陕西: 'Shaanxi', 甘肃: 'Gansu', 青海: 'Qinghai',
  内蒙古: 'Inner Mongolia', 广西: 'Guangxi', 西藏: 'Tibet', 宁夏: 'Ningxia', 新疆: 'Xinjiang',
  香港: 'Hong Kong, China', 澳门: 'Macao, China', 台湾: 'Taiwan, China',
};

/** 地级市及常见自治州/地区（380+，按拼音） */
export const CITY_EN = {
  // 河北
  石家庄: 'Shijiazhuang', 唐山: 'Tangshan', 秦皇岛: 'Qinhuangdao', 邯郸: 'Handan',
  邢台: 'Xingtai', 保定: 'Baoding', 张家口: 'Zhangjiakou', 承德: 'Chengde',
  沧州: 'Cangzhou', 廊坊: 'Langfang', 衡水: 'Hengshui', 雄安: "Xiong'an",
  // 山西
  太原: 'Taiyuan', 大同: 'Datong', 阳泉: 'Yangquan', 长治: 'Changzhi', 晋城: 'Jincheng',
  朔州: 'Shuozhou', 晋中: 'Jinzhong', 运城: 'Yuncheng', 忻州: 'Xinzhou', 临汾: 'Linfen', 吕梁: 'Lvliang',
  // 内蒙古
  呼和浩特: 'Hohhot', 包头: 'Baotou', 乌海: 'Wuhai', 赤峰: 'Chifeng', 通辽: 'Tongliao',
  鄂尔多斯: 'Ordos', 呼伦贝尔: 'Hulunbuir', 巴彦淖尔: 'Bayannur', 乌兰察布: 'Ulanqab',
  兴安: "Xing'an", 锡林郭勒: 'Xilingol', 阿拉善: 'Alxa',
  // 辽宁
  沈阳: 'Shenyang', 大连: 'Dalian', 鞍山: 'Anshan', 抚顺: 'Fushun', 本溪: 'Benxi',
  丹东: 'Dandong', 锦州: 'Jinzhou', 营口: 'Yingkou', 阜新: 'Fuxin', 辽阳: 'Liaoyang',
  盘锦: 'Panjin', 铁岭: 'Tieling', 朝阳: 'Chaoyang', 葫芦岛: 'Huludao',
  // 吉林
  长春: 'Changchun', 吉林: 'Jilin', 四平: 'Siping', 辽源: 'Liaoyuan', 通化: 'Tonghua',
  白山: 'Baishan', 松原: 'Songyuan', 白城: 'Baicheng', 延边: 'Yanbian',
  // 黑龙江
  哈尔滨: 'Harbin', 齐齐哈尔: 'Qiqihar', 鸡西: 'Jixi', 鹤岗: 'Hegang', 双鸭山: 'Shuangyashan',
  大庆: 'Daqing', 伊春: 'Yichun', 佳木斯: 'Jiamusi', 七台河: 'Qitaihe', 牡丹江: 'Mudanjiang',
  黑河: 'Heihe', 绥化: 'Suihua', 大兴安岭: "Daxing'anling",
  // 江苏
  南京: 'Nanjing', 无锡: 'Wuxi', 徐州: 'Xuzhou', 常州: 'Changzhou', 苏州: 'Suzhou',
  南通: 'Nantong', 连云港: 'Lianyungang', 淮安: 'Huaian', 盐城: 'Yancheng', 扬州: 'Yangzhou',
  镇江: 'Zhenjiang', 泰州: 'Taizhou', 宿迁: 'Suqian',
  // 浙江
  杭州: 'Hangzhou', 宁波: 'Ningbo', 温州: 'Wenzhou', 嘉兴: 'Jiaxing', 湖州: 'Huzhou',
  绍兴: 'Shaoxing', 金华: 'Jinhua', 衢州: 'Quzhou', 舟山: 'Zhoushan', 台州: 'Taizhou', 丽水: 'Lishui',
  // 安徽
  合肥: 'Hefei', 芜湖: 'Wuhu', 蚌埠: 'Bengbu', 淮南: 'Huainan', 马鞍山: 'Maanshan',
  淮北: 'Huaibei', 铜陵: 'Tongling', 安庆: 'Anqing', 黄山: 'Huangshan', 滁州: 'Chuzhou',
  阜阳: 'Fuyang', 宿州: 'Suzhou', 六安: "Lu'an", 亳州: 'Bozhou', 池州: 'Chizhou', 宣城: 'Xuancheng',
  // 福建
  福州: 'Fuzhou', 厦门: 'Xiamen', 莆田: 'Putian', 三明: 'Sanming', 泉州: 'Quanzhou',
  漳州: 'Zhangzhou', 南平: 'Nanping', 龙岩: 'Longyan', 宁德: 'Ningde',
  // 江西
  南昌: 'Nanchang', 景德镇: 'Jingdezhen', 萍乡: 'Pingxiang', 九江: 'Jiujiang', 新余: 'Xinyu',
  鹰潭: 'Yingtan', 赣州: 'Ganzhou', 吉安: 'Jian', 宜春: 'Yichun', 抚州: 'Fuzhou', 上饶: 'Shangrao',
  // 山东
  济南: 'Jinan', 青岛: 'Qingdao', 淄博: 'Zibo', 枣庄: 'Zaozhuang', 东营: 'Dongying',
  烟台: 'Yantai', 潍坊: 'Weifang', 济宁: 'Jining', 泰安: 'Taian', 威海: 'Weihai',
  日照: 'Rizhao', 临沂: 'Linyi', 德州: 'Dezhou', 聊城: 'Liaocheng', 滨州: 'Binzhou', 菏泽: 'Heze',
  // 河南
  郑州: 'Zhengzhou', 开封: 'Kaifeng', 洛阳: 'Luoyang', 平顶山: 'Pingdingshan', 安阳: 'Anyang',
  鹤壁: 'Hebi', 新乡: 'Xinxiang', 焦作: 'Jiaozuo', 濮阳: 'Puyang', 许昌: 'Xuchang',
  漯河: 'Luohe', 三门峡: 'Sanmenxia', 南阳: 'Nanyang', 商丘: 'Shangqiu', 信阳: 'Xinyang',
  周口: 'Zhoukou', 驻马店: 'Zhumadian', 济源: 'Jiyuan',
  // 湖北
  武汉: 'Wuhan', 黄石: 'Huangshi', 十堰: 'Shiyan', 宜昌: 'Yichang', 襄阳: 'Xiangyang',
  鄂州: 'Ezhou', 荆门: 'Jingmen', 孝感: 'Xiaogan', 荆州: 'Jingzhou', 黄冈: 'Huanggang',
  咸宁: 'Xianning', 随州: 'Suizhou', 恩施: 'Enshi', 仙桃: 'Xiantao', 潜江: 'Qianjiang',
  天门: 'Tianmen', 神农架: 'Shennongjia',
  // 湖南
  长沙: 'Changsha', 株洲: 'Zhuzhou', 湘潭: 'Xiangtan', 衡阳: 'Hengyang', 邵阳: 'Shaoyang',
  岳阳: 'Yueyang', 常德: 'Changde', 张家界: 'Zhangjiajie', 益阳: 'Yiyang', 郴州: 'Chenzhou',
  永州: 'Yongzhou', 怀化: 'Huaihua', 娄底: 'Loudi', 湘西: 'Xiangxi',
  // 广东
  广州: 'Guangzhou', 韶关: 'Shaoguan', 深圳: 'Shenzhen', 珠海: 'Zhuhai', 汕头: 'Shantou',
  佛山: 'Foshan', 江门: 'Jiangmen', 湛江: 'Zhanjiang', 茂名: 'Maoming', 肇庆: 'Zhaoqing',
  惠州: 'Huizhou', 梅州: 'Meizhou', 汕尾: 'Shanwei', 河源: 'Heyuan', 阳江: 'Yangjiang',
  清远: 'Qingyuan', 东莞: 'Dongguan', 中山: 'Zhongshan', 潮州: 'Chaozhou', 揭阳: 'Jieyang', 云浮: 'Yunfu',
  // 广西
  南宁: 'Nanning', 柳州: 'Liuzhou', 桂林: 'Guilin', 梧州: 'Wuzhou', 北海: 'Beihai',
  防城港: 'Fangchenggang', 钦州: 'Qinzhou', 贵港: 'Guigang', 玉林: 'Yulin', 百色: 'Baise',
  贺州: 'Hezhou', 河池: 'Hechi', 来宾: 'Laibin', 崇左: 'Chongzuo',
  // 海南
  海口: 'Haikou', 三亚: 'Sanya', 三沙: 'Sansha', 儋州: 'Danzhou', 五指山: 'Wuzhishan',
  琼海: 'Qionghai', 文昌: 'Wenchang', 万宁: 'Wanning', 东方: 'Dongfang', 定安: "Ding'an",
  屯昌: 'Tunchang', 澄迈: 'Chengmai', 临高: 'Lingao', 白沙: 'Baisha', 昌江: 'Changjiang',
  乐东: 'Ledong', 陵水: 'Lingshui', 保亭: 'Baoting', 琼中: 'Qiongzhong',
  // 四川
  成都: 'Chengdu', 自贡: 'Zigong', 攀枝花: 'Panzhihua', 泸州: 'Luzhou', 德阳: 'Deyang',
  绵阳: 'Mianyang', 广元: 'Guangyuan', 遂宁: 'Suining', 内江: 'Neijiang', 乐山: 'Leshan',
  南充: 'Nanchong', 眉山: 'Meishan', 宜宾: 'Yibin', 广安: "Guang'an", 达州: 'Dazhou',
  雅安: "Ya'an", 巴中: 'Bazhong', 资阳: 'Ziyang', 阿坝: 'Aba', 甘孜: 'Ganzi', 凉山: 'Liangshan',
  // 贵州
  贵阳: 'Guiyang', 六盘水: 'Liupanshui', 遵义: 'Zunyi', 安顺: 'Anshun', 毕节: 'Bijie',
  铜仁: 'Tongren', 黔西南: 'Qianxinan', 黔东南: 'Qiandongnan', 黔南: 'Qiannan',
  // 云南
  昆明: 'Kunming', 曲靖: 'Qujing', 玉溪: 'Yuxi', 保山: 'Baoshan', 昭通: 'Zhaotong',
  丽江: 'Lijiang', 普洱: "Pu'er", 临沧: 'Lincang', 楚雄: 'Chuxiong', 红河: 'Honghe',
  文山: 'Wenshan', 西双版纳: 'Xishuangbanna', 大理: 'Dali', 德宏: 'Dehong', 怒江: 'Nujiang', 迪庆: 'Diqing',
  // 西藏
  拉萨: 'Lhasa', 日喀则: 'Shigatse', 昌都: 'Chamdo', 林芝: 'Nyingchi', 山南: 'Shannan',
  那曲: 'Nagqu', 阿里: 'Ngari',
  // 陕西
  西安: "Xi'an", 铜川: 'Tongchuan', 宝鸡: 'Baoji', 咸阳: 'Xianyang', 渭南: 'Weinan',
  延安: "Yan'an", 汉中: 'Hanzhong', 榆林: 'Yulin', 安康: 'Ankang', 商洛: 'Shangluo',
  // 甘肃
  兰州: 'Lanzhou', 嘉峪关: 'Jiayuguan', 金昌: 'Jinchang', 白银: 'Baiyin', 天水: 'Tianshui',
  武威: 'Wuwei', 张掖: 'Zhangye', 平凉: 'Pingliang', 酒泉: 'Jiuquan', 庆阳: 'Qingyang',
  定西: 'Dingxi', 陇南: 'Longnan', 临夏: 'Linxia', 甘南: 'Gannan',
  // 青海
  西宁: 'Xining', 海东: 'Haidong', 海北: 'Haibei', 黄南: 'Huangnan', 果洛: 'Golog',
  玉树: 'Yushu', 海西: 'Haixi',
  // 宁夏
  银川: 'Yinchuan', 石嘴山: 'Shizuishan', 吴忠: 'Wuzhong', 固原: 'Guyuan', 中卫: 'Zhongwei',
  // 新疆
  乌鲁木齐: 'Urumqi', 克拉玛依: 'Karamay', 吐鲁番: 'Turpan', 哈密: 'Hami', 昌吉: 'Changji',
  博尔塔拉: 'Boertala', 巴音郭楞: 'Bayingolin', 阿克苏: 'Aksu', 克孜勒苏: 'Kizilsu',
  喀什: 'Kashgar', 和田: 'Hotan', 伊犁: 'Ili', 塔城: 'Tacheng', 阿勒泰: 'Altay',
  石河子: 'Shihezi', 阿拉尔: 'Aral', 图木舒克: 'Tumxuk', 五家渠: 'Wujiaqu', 北屯: 'Beitun',
  铁门关: 'Tiemenguan', 双河: 'Shuanghe', 可克达拉: 'Kokdala', 昆玉: 'Kunyu', 胡杨河: 'Huyanghe', 新星: 'Xinxing',
  // 港澳台
  香港: 'Hong Kong, China', 澳门: 'Macao, China', 台北: 'Taipei, China', 新北: 'New Taipei, China',
  桃园: 'Taoyuan, China', 台中: 'Taichung, China', 台南: 'Tainan, China', 高雄: 'Kaohsiung, China',
  基隆: 'Keelung, China', 新竹: 'Hsinchu, China', 嘉义: 'Chiayi, China', 宜兰: 'Yilan, China',
  花莲: 'Hualien, China', 台东: 'Taitung, China', 屏东: 'Pingtung, China', 南投: 'Nantou, China',
  云林: 'Yunlin, China', 彰化: 'Changhua, China', 苗栗: 'Miaoli, China',
};

/** 常见国家名（mmdb 缺失、country 回退到 qqwry 中文时翻译）。 */
export const COUNTRY_EN = {
  中国: 'China', 美国: 'United States', 日本: 'Japan', 韩国: 'South Korea',
  英国: 'United Kingdom', 法国: 'France', 德国: 'Germany', 俄罗斯: 'Russia',
  印度: 'India', 加拿大: 'Canada', 澳大利亚: 'Australia', 新加坡: 'Singapore',
  越南: 'Vietnam', 泰国: 'Thailand', 马来西亚: 'Malaysia', 印度尼西亚: 'Indonesia',
  菲律宾: 'Philippines', 巴西: 'Brazil', 意大利: 'Italy', 西班牙: 'Spain',
  荷兰: 'Netherlands', 瑞士: 'Switzerland', 瑞典: 'Sweden', 挪威: 'Norway',
  新西兰: 'New Zealand', 南非: 'South Africa', 埃及: 'Egypt', 墨西哥: 'Mexico',
  朝鲜: 'North Korea', 蒙古: 'Mongolia', 乌克兰: 'Ukraine', 波兰: 'Poland',
};

/**
 * 国外行政区 / 城市 / 区县（qqwry 对这些非中国地名也给中文，按采样真实写法收录）。
 * 与国内表分开存放；翻译时国内表优先、国外表兜底。未收录的保留中文，不虚构。
 */
export const FOREIGN_REGION_EN = {
  // 美国州与城市
  加利福尼亚州: 'California', 加利福尼亚: 'California', 弗吉尼亚州: 'Virginia', 弗吉尼亚: 'Virginia',
  纽约州: 'New York', 华盛顿州: 'Washington', 得克萨斯州: 'Texas', 德州: 'Texas',
  佛罗里达州: 'Florida', 伊利诺伊州: 'Illinois', 马萨诸塞州: 'Massachusetts', 新泽西州: 'New Jersey',
  圣克拉拉: 'Santa Clara', 山景城: 'Mountain View', 旧金山: 'San Francisco',
  劳登县: 'Loudoun County', 阿什本: 'Ashburn', 西雅图: 'Seattle', 洛杉矶: 'Los Angeles',
  芝加哥: 'Chicago', 波士顿: 'Boston', 纽约: 'New York', 圣何塞: 'San Jose',
  // 其他国家和地区主要城市
  平壤市: 'Pyongyang', 平壤: 'Pyongyang', 东京: 'Tokyo', 大阪: 'Osaka', 首尔: 'Seoul',
  釜山: 'Busan', 伦敦: 'London', 巴黎: 'Paris', 柏林: 'Berlin', 莫斯科: 'Moscow',
  新加坡: 'Singapore', 悉尼: 'Sydney', 墨尔本: 'Melbourne', 多伦多: 'Toronto',
  温哥华: 'Vancouver', 香港: 'Hong Kong, China', 九龙: 'Kowloon, China',
};

/** 运营商：按包含匹配，长名在前（国外长名优先于国内简称，避免被抢先命中）。 */
export const ISP_EN = [
  // 国外 / 公共 DNS 长名
  ['OpenDNS有限公司公众DNS服务器', 'OpenDNS'],
  ['APNIC&CloudFlare公共DNS服务器', 'APNIC / Cloudflare DNS'],
  ['IDC_Frontier东日本软银(SoftBank)数据中心', 'SoftBank IDC'],
  ['谷歌公司DNS服务器', 'Google Public DNS'],
  ['阿里巴巴anycast公共DNS', 'Alibaba Public DNS'],
  ['朝鲜电脑研究中心', 'Korea Computer Research Center'],
  ['Quad9(IBM)公共DNS', 'Quad9'],
  ['SoftLayer数据中心', 'SoftLayer'],
  // 国内全称
  ['中国电信', 'China Telecom'], ['中国联通', 'China Unicom'], ['中国移动', 'China Mobile'],
  ['中国广电', 'China Broadnet'], ['中国铁通', 'China Tietong'],
  // 国内简称
  ['电信', 'China Telecom'], ['联通', 'China Unicom'], ['移动', 'China Mobile'],
  ['广电', 'China Broadnet'], ['铁通', 'China Tietong'],
  // 国内云厂商与其他
  ['阿里云', 'Alibaba Cloud'], ['腾讯云', 'Tencent Cloud'], ['华为云', 'Huawei Cloud'],
  ['百度云', 'Baidu Cloud'],
  // 国外短别名（保底）
  ['谷歌', 'Google'], ['亚马逊', 'Amazon AWS'], ['微软', 'Microsoft'],
  ['公共DNS', 'Public DNS'],
];

const hasChinese = (s) => /[\u3400-\u9fff]/.test(String(s || ''));

/** 行政后缀（长的在前，先匹配长后缀）。 */
const SUFFIXES = [
  '特别行政区', '维吾尔自治区', '壮族自治区', '回族自治区', '自治区', '自治州', '地区', '盟', '省', '市',
];

/** 民族名后缀（长的在前）；自治州名常含多个民族名，需逐个剥离。 */
const ETHNIC = [
  '柯尔克孜族', '乌孜别克族', '鄂伦春族', '塔塔尔族', '达斡尔族', '仫佬族', '朝鲜族', '哈萨克族',
  '土家族', '维吾尔族', '蒙古族', '藏族', '羌族', '彝族', '壮族', '苗族', '回族', '布依族', '侗族',
  '白族', '哈尼族', '傣族', '黎族', '傈僳族', '佤族', '畲族', '拉祜族', '水族', '东乡族',
  '纳西族', '景颇族', '土族', '布朗族', '撒拉族', '毛南族', '仡佬族', '锡伯族', '阿昌族',
  '普米族', '塔吉克族', '怒族', '俄罗斯族', '鄂温克族', '德昂族', '保安族', '裕固族', '京族',
  '独龙族', '赫哲族', '门巴族', '珞巴族', '基诺族', '高山族', '维吾尔',
];

/** 归一地区名：去行政后缀，再逐个剥离尾部民族名（如「阿坝藏族羌族自治州」→「阿坝」）。 */
export function normalizeRegion(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';
  for (const suf of SUFFIXES) {
    if (s.endsWith(suf)) { s = s.slice(0, s.length - suf.length); break; }
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const e of ETHNIC) {
      if (s.endsWith(e)) { s = s.slice(0, s.length - e.length); changed = true; break; }
    }
  }
  return s.trim();
}

/**
 * 翻译单个地区字段：已是英文则原样返回空（调用方跳过），未命中返回空（保留中文）。
 * @param tables 一张或多张映射表，按顺序查找，命中即返回（国内表优先、国外表兜底）。
 */
export function translateRegion(raw, ...tables) {
  const s = String(raw || '').trim();
  if (!s || !hasChinese(s)) return '';
  const key = normalizeRegion(s);
  for (const table of tables) {
    const v = table[s] || table[key];
    if (v) return v;
  }
  return '';
}

/** 翻译运营商：包含匹配，命中返回英文，否则空。 */
export function translateIsp(raw) {
  const s = String(raw || '');
  if (!s || !hasChinese(s)) return '';
  for (const [zh, en] of ISP_EN) if (s.includes(zh)) return en;
  return '';
}
