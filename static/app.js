// Panda 看盘前端：原生 JS + TradingView Lightweight Charts 5（static/lwc.js）
const LC = LightweightCharts;
const RANGES = { '5天': 5, '1月': 21, '3月': 63, '6月': 126, '1年': 252 }; // 交易日数
const MARKET = ['QQQ', 'VOO', '^VIX'];
// === watch-model begin ===
const DEFAULT_GROUPS = []; // 没有分组信息时不预设分组：分组取自股票身上的分组名，外加默认分组
const DEF_GROUP = '其他';
const MAX_GROUPS = 16;
const JANET = 'janet'; // 站长自己的分组，按行业重新整理时保持原样
// 站长自选的行业分组顺序，以及常见股票的 [行业分组, 一句话简介]。简介只描述公司做什么，不涉及价格和预测。
const GROUP_ORDER = ['指数ETF', 'AI芯片', '半导体', '存储', '光通信', '设备材料', '代工', '数据中心', '科技巨头', '软件云', '航天', '电动车', '医疗', '金融科技'];
const STOCK = {
  VOO: ['指数ETF', '追踪标普500指数的 ETF，买一只就等于持有美国 500 家大公司。'],
  QQQ: ['指数ETF', '追踪纳斯达克100指数的 ETF，成分股以大型科技和成长公司为主。'],
  SPY: ['指数ETF', '最老牌、成交最活跃的标普500 ETF，机构和短线交易者常用。'],
  VTI: ['指数ETF', '追踪美国整个股票市场的 ETF，大中小盘公司一次打包。'],
  SCHD: ['指数ETF', '追踪美国高股息、分红持续增长公司的 ETF，偏稳健收息。'],
  SMH: ['指数ETF', '追踪全球大型半导体公司的 ETF，英伟达、台积电等是重仓。'],
  NVDA: ['AI芯片', '英伟达：AI 训练和推理用的 GPU 龙头，数据中心加速卡几乎是行业标配。'],
  AMD: ['AI芯片', '超威半导体：做电脑和服务器 CPU 以及数据中心 GPU，与英特尔、英伟达竞争。'],
  AVGO: ['AI芯片', '博通：做数据中心网络芯片和 AI 定制芯片，同时有大型企业软件业务。'],
  MRVL: ['AI芯片', '迈威尔：做数据中心定制芯片、网络芯片，以及光模块里的信号处理芯片。'],
  ARM: ['AI芯片', '安谋：只做芯片架构授权，手机处理器大多基于它的设计。'],
  ALAB: ['AI芯片', 'Astera Labs：做 AI 服务器内部的高速连接芯片。'],
  QCOM: ['半导体', '高通：手机处理器和无线通信芯片龙头。'],
  TXN: ['半导体', '德州仪器：主做工业和汽车用的模拟芯片，品类多、客户分散。'],
  INTC: ['半导体', '英特尔：做电脑和服务器 CPU，同时在发展自家的晶圆代工业务。'],
  ADI: ['半导体', '亚德诺：做高性能模拟和信号处理芯片，工业、通信、汽车都用。'],
  ON: ['半导体', '安森美：做汽车和工业用的功率芯片、传感器，电动车是重要市场。'],
  NXPI: ['半导体', '恩智浦：做汽车电子、物联网和安全芯片，汽车是最大市场。'],
  MCHP: ['半导体', '微芯科技：以单片机（微控制器）为主，广泛用在工业和汽车设备里。'],
  MPWR: ['半导体', '芯源系统：做电源管理芯片，数据中心和汽车是增长较快的市场。'],
  MU: ['存储', '美光：全球主要的内存（DRAM）和闪存（NAND）厂商，AI 服务器用的高带宽内存是重点产品。'],
  SNDK: ['存储', '闪迪：做 NAND 闪存和固态硬盘，从西部数据拆分出来独立上市。'],
  WDC: ['存储', '西部数据：以机械硬盘为主，闪存业务已拆分出去。'],
  STX: ['存储', '希捷：机械硬盘龙头，数据中心的海量存储是主要市场。'],
  P: ['存储', 'Everpure（原 Pure Storage，代码已改为 P）：做企业用的全闪存存储系统，以订阅方式销售。'],
  NTAP: ['存储', 'NetApp：做企业数据存储和混合云数据管理软件。'],
  RMBS: ['存储', 'Rambus：做内存接口芯片和相关专利授权，服务内存与服务器厂商。'],
  SIMO: ['存储', '慧荣科技：做闪存主控芯片，固态硬盘和存储卡里常见。'],
  COHR: ['光通信', '相干公司：做光通信激光器和光模块，数据中心高速互联的核心供应商之一。'],
  LITE: ['光通信', '朗美通：做光通信器件和激光器，客户包括云厂商和电信运营商。'],
  AAOI: ['光通信', '应用光电：做数据中心用的光模块，客户集中在大型云厂商。'],
  CIEN: ['光通信', 'Ciena：做光传输网络设备，电信运营商和云厂商是主要客户。'],
  CRDO: ['光通信', 'Credo：做数据中心高速连接芯片和线缆，服务 AI 服务器内部互联。'],
  FN: ['光通信', 'Fabrinet：为光模块等光通信产品做代工制造，客户包括大型网络和芯片公司。'],
  GLW: ['光通信', '康宁：做光纤和特种玻璃，数据中心和通信网络都要用它的光纤。'],
  VIAV: ['光通信', 'Viavi：做通信网络的测试设备，也做光学元件。'],
  POET: ['光通信', 'POET：开发把光和电集成在一起的芯片平台，用于高速光模块，体量小、波动大。'],
  LWLG: ['光通信', 'Lightwave Logic：研发用于高速光调制器的电光聚合物材料，仍处早期。'],
  AXTI: ['光通信', 'AXT：做磷化铟等化合物半导体衬底，是光通信芯片的上游材料。'],
  MTSI: ['光通信', 'MACOM：做光通信和射频用的模拟芯片。'],
  ASML: ['设备材料', 'ASML：荷兰光刻机龙头，先进制程芯片离不开它的 EUV 设备。'],
  AMAT: ['设备材料', '应用材料：全球最大的半导体制造设备商之一，设备覆盖多个生产环节。'],
  LRCX: ['设备材料', '泛林集团：做芯片刻蚀和沉积设备，存储芯片厂是重要客户。'],
  KLAC: ['设备材料', '科磊：做芯片制造过程中的检测和量测设备。'],
  TER: ['设备材料', '泰瑞达：做芯片自动测试设备，出厂前的检测离不开它。'],
  ENTG: ['设备材料', 'Entegris：做芯片制造用的高纯材料、过滤和运输容器。'],
  ONTO: ['设备材料', 'Onto Innovation：做芯片制造和先进封装的检测量测设备。'],
  FORM: ['设备材料', 'FormFactor：做测试芯片用的探针卡，客户包括存储和逻辑芯片厂。'],
  MKSI: ['设备材料', 'MKS：做半导体设备里的关键子系统，如真空、气体和电源。'],
  AEIS: ['设备材料', 'Advanced Energy：做半导体设备等用的精密电源。'],
  TSM: ['代工', '台积电：全球最大的晶圆代工厂，先进制程芯片大多由它生产。'],
  GFS: ['代工', '格芯：做成熟制程的晶圆代工，面向汽车、工业和通信芯片。'],
  UMC: ['代工', '联电：做成熟制程的晶圆代工，总部在台湾。'],
  TSEM: ['代工', '高塔半导体：做模拟等特色工艺的晶圆代工，总部在以色列。'],
  ASX: ['代工', '日月光：全球最大的芯片封装测试厂，总部在台湾。'],
  AMKR: ['代工', '安靠：做芯片封装和测试，客户遍布各大芯片公司。'],
  ANET: ['数据中心', 'Arista：做数据中心用的高速交换机，大型云厂商是主要客户。'],
  SMCI: ['数据中心', '超微电脑：做 AI 服务器整机，是英伟达芯片的重要装机商。'],
  DELL: ['数据中心', '戴尔：卖电脑和服务器，近年 AI 服务器订单增长明显。'],
  VRT: ['数据中心', 'Vertiv：做数据中心的供电和散热设备。'],
  HPE: ['数据中心', '慧与：卖企业服务器、存储和网络设备。'],
  EQIX: ['数据中心', 'Equinix：全球最大的数据中心运营商之一，以出租机房空间为主，是一家房地产信托（REIT）。'],
  DLR: ['数据中心', 'Digital Realty：持有并出租数据中心的房地产信托（REIT）。'],
  CRWV: ['数据中心', 'CoreWeave：专做 AI 算力出租的云公司，英伟达芯片是核心资源。'],
  NBIS: ['数据中心', 'Nebius：欧洲背景的 AI 云公司，出租 GPU 算力。'],
  GOOGL: ['科技巨头', '谷歌母公司：搜索、YouTube、安卓和谷歌云，同时自研 AI 芯片和大模型。'],
  MSFT: ['科技巨头', '微软：Windows、Office 和 Azure 云，是 OpenAI 的主要合作方。'],
  AAPL: ['科技巨头', '苹果：iPhone、Mac 等硬件，加上 App Store 等服务业务。'],
  AMZN: ['科技巨头', '亚马逊：电商和全球最大的云平台 AWS。'],
  META: ['科技巨头', 'Facebook、Instagram、WhatsApp 的母公司，主要靠广告赚钱，也大力投入 AI。'],
  NFLX: ['科技巨头', '奈飞：全球流媒体订阅龙头，自制剧和电影是核心。'],
  PLTR: ['软件云', '帕兰提尔：做政府和企业用的数据分析与 AI 平台。'],
  ORCL: ['软件云', '甲骨文：老牌数据库和企业软件公司，近年靠云基础设施承接 AI 算力订单。'],
  CRM: ['软件云', '赛富时：做企业客户管理（CRM）等云软件，按订阅收费。'],
  NOW: ['软件云', 'ServiceNow：做企业工作流程自动化的云平台。'],
  SNOW: ['软件云', 'Snowflake：做云上的数据仓库和数据分析平台。'],
  DDOG: ['软件云', 'Datadog：做云应用的监控和运维分析软件。'],
  MDB: ['软件云', 'MongoDB：做面向开发者的文档型数据库，主打云服务。'],
  CRWD: ['软件云', 'CrowdStrike：做云端的终端安全防护，靠订阅收费。'],
  PANW: ['软件云', '派拓网络：做企业网络安全，防火墙和云安全产品为主。'],
  NET: ['软件云', 'Cloudflare：做网站加速、防护和边缘网络服务。'],
  ADBE: ['软件云', 'Adobe：Photoshop、Acrobat 等创作和文档软件，按订阅收费。'],
  SPCX: ['航天', 'SpaceX：做可回收火箭发射和星链卫星互联网。'],
  RKLB: ['航天', '火箭实验室：做小型火箭发射和卫星制造，也在研发中型火箭。'],
  ASTS: ['航天', 'AST SpaceMobile：用卫星直接给普通手机提供宽带信号，仍在建设阶段。'],
  LUNR: ['航天', 'Intuitive Machines：做登月着陆器，承接美国航天局的月球任务。'],
  PL: ['航天', 'Planet Labs：运营大量对地成像卫星，卖卫星图像和数据。'],
  RDW: ['航天', 'Redwire：做航天器零部件、太阳能板和太空基础设施。'],
  FLY: ['航天', 'Firefly Aerospace：做火箭发射和月球着陆器。'],
  IRDM: ['航天', '铱星：运营全球低轨卫星通信网络，做卫星电话和物联网。'],
  SATS: ['航天', 'EchoStar：做卫星电视和卫星宽带等通信业务。'],
  SPCE: ['航天', '维珍银河：做亚轨道太空旅游飞行，仍在亏损。'],
  TSLA: ['电动车', '特斯拉：电动车和储能公司，同时在自动驾驶和机器人上投入。'],
  RIVN: ['电动车', 'Rivian：美国电动皮卡和 SUV 厂商，也给亚马逊做电动货车。'],
  LCID: ['电动车', 'Lucid：做高端电动轿车，总部在美国，大股东是沙特基金。'],
  NIO: ['电动车', '蔚来：中国高端电动车品牌，主打换电。'],
  XPEV: ['电动车', '小鹏汽车：中国电动车厂商，主打智能驾驶。'],
  LI: ['电动车', '理想汽车：中国电动车厂商，以增程式 SUV 起家。'],
  QS: ['电动车', 'QuantumScape：研发固态电池，目前还没有大规模量产。'],
  HIMS: ['医疗', 'Hims & Hers：美国远程医疗平台，线上提供减重、脱发等药物和问诊服务。'],
  LLY: ['医疗', '礼来：制药巨头，减重和糖尿病药物（替尔泊肽）是增长主力。'],
  NVO: ['医疗', '诺和诺德：丹麦制药公司，司美格鲁肽（减重和糖尿病药）的生产商。'],
  ISRG: ['医疗', '直觉外科：做达芬奇手术机器人，靠设备和耗材持续赚钱。'],
  UNH: ['医疗', '联合健康：美国最大的医疗保险公司之一，同时有医疗服务业务。'],
  TDOC: ['医疗', 'Teladoc：做远程问诊的平台，与 Hims 同属线上医疗概念。'],
  SOFI: ['金融科技', 'SoFi：美国数字银行和金融科技平台，做贷款、存款、投资和信用卡。'],
  HOOD: ['金融科技', 'Robinhood：免佣金股票和加密货币交易平台，用户以年轻人为主。'],
  COIN: ['金融科技', 'Coinbase：美国最大的加密货币交易所之一。'],
  PYPL: ['金融科技', 'PayPal：全球在线支付平台，旗下有 Venmo。'],
  XYZ: ['金融科技', 'Block：旗下有 Square 商户收款和 Cash App 个人转账。'],
  AFRM: ['金融科技', 'Affirm：做先买后付（分期付款）服务。'],
  NU: ['金融科技', 'Nu Holdings：拉美最大的数字银行之一，总部在巴西。'],
  UPST: ['金融科技', 'Upstart：用 AI 模型评估信用并撮合贷款。'],
};
const DEFAULT_WATCH = Object.keys(STOCK).map(sym => ({ sym, group: ['HIMS', 'ORCL', 'SOFI'].includes(sym) ? JANET : STOCK[sym][0] }));
const MAX_GNAME = 8;

function normGroup(s) {
  return String(s ?? '').trim().replace(/\s+/g, ' ').slice(0, MAX_GNAME);
}
function cleanGroups(arr, extra = []) {
  const seen = new Set(), out = [];
  const list = (Array.isArray(arr) && arr.length) ? [...arr, ...extra] : [...DEFAULT_GROUPS, ...extra];
  for (const raw of list) {
    const g = normGroup(raw);
    if (g && g !== '全部' && !seen.has(g)) { seen.add(g); out.push(g); }
  }
  if (!out.includes(DEF_GROUP)) out.push(DEF_GROUP);
  return out.slice(0, MAX_GROUPS);
}
function cleanMe(m) { // 白名单校验：localStorage 可能被手改或来自旧版；旧数据没有 groups 时，从默认分组 + 已有股票的分组名恢复
  const extra = (Array.isArray(m?.watchlist) ? m.watchlist : []).map(x => x?.group);
  // 旧数据没有 groups：从股票上的分组名恢复；已有 groups 则以它为准，未知分组的股票退回「观察」
  const groups = cleanGroups(m?.groups, Array.isArray(m?.groups) ? [] : extra);
  const allowed = new Set(groups);
  const seen = new Set(), wl = [];
  for (const x of Array.isArray(m?.watchlist) ? m.watchlist.slice(0, 200) : []) {
    const s = String(x?.sym ?? '').toUpperCase();
    if (SYM.test(s) && !seen.has(s)) {
      seen.add(s);
      const g = normGroup(x.group);
      wl.push({ sym: s, group: allowed.has(g) ? g : DEF_GROUP });
    }
  }
  return { watchlist: wl, color: m?.color === 'cn' ? 'cn' : 'us', groups };
}
function applyDelStock(me, sym) {
  const i = me.watchlist.findIndex(w => w.sym === sym);
  if (i < 0) return { me, undone: null };
  const row = me.watchlist[i];
  return { me: { ...me, watchlist: me.watchlist.filter((_, j) => j !== i) }, undone: { i, row } };
}
function applyUndoStock(me, undone) {
  if (!undone?.row) return me;
  const wl = me.watchlist.slice();
  if (wl.some(w => w.sym === undone.row.sym)) return me;
  wl.splice(Math.min(undone.i, wl.length), 0, undone.row);
  return { ...me, watchlist: wl };
}
function applyMove(me, sym, group) {
  const g = me.groups.includes(group) ? group : DEF_GROUP;
  return { ...me, watchlist: me.watchlist.map(w => w.sym === sym ? { ...w, group: g } : w) };
}
function applyAddGroup(me, name) {
  const g = normGroup(name);
  if (!g || g === '全部') return { me, err: '给分组起个 1 到 8 个字的名字' };
  if (me.groups.includes(g)) return { me, err: '已经有这个分组了' };
  if (me.groups.length >= MAX_GROUPS) return { me, err: `分组最多 ${MAX_GROUPS} 个` };
  return { me: { ...me, groups: [...me.groups, g] }, group: g };
}
function applyRenameGroup(me, from, name) {
  if (from === DEF_GROUP) return { me, err: `「${DEF_GROUP}」是默认分组，不能改名` };
  const g = normGroup(name);
  if (!g || g === '全部') return { me, err: '给分组起个 1 到 8 个字的名字' };
  if (g !== from && me.groups.includes(g)) return { me, err: '已经有这个分组了' };
  if (!me.groups.includes(from)) return { me, err: '找不到这个分组' };
  return {
    me: {
      ...me,
      groups: me.groups.map(x => x === from ? g : x),
      watchlist: me.watchlist.map(w => w.group === from ? { ...w, group: g } : w),
    },
    group: g,
  };
}
function applyDelGroup(me, name, withStocks) {
  if (name === DEF_GROUP) return { me, err: `「${DEF_GROUP}」是默认分组，不能删除。里面的股票可以移走或删掉。` };
  if (!me.groups.includes(name)) return { me, err: '找不到这个分组' };
  const hit = me.watchlist.filter(w => w.group === name);
  const groups = me.groups.filter(g => g !== name);
  const watchlist = withStocks
    ? me.watchlist.filter(w => w.group !== name)
    : me.watchlist.map(w => w.group === name ? { ...w, group: DEF_GROUP } : w);
  return { me: { ...me, groups, watchlist }, moved: hit, withStocks };
}
// 按行业重新整理：janet 分组原样保留，其余股票按 STOCK 里的行业归类，不认识的进「其他」。只留有股票的分组。
function regroup(me) {
  const jn = me.groups.find(g => g.toLowerCase() === JANET);
  const watchlist = me.watchlist.map(w => jn && w.group === jn ? w : { ...w, group: STOCK[w.sym]?.[0] || DEF_GROUP });
  const used = new Set(watchlist.map(w => w.group));
  return cleanMe({ ...me, watchlist, groups: [...GROUP_ORDER.filter(g => used.has(g)), ...(jn ? [jn] : []), DEF_GROUP] });
}
// === watch-model end ===
const MA = { ma5: ['MA5', '--ma5'], ma20: ['MA20', '--ma20'], ma50: ['MA50', '--ma50'] }; // 颜色是 CSS 变量，随主题变
const CMPC = ['--accent2', '--ma5', '--ma50']; // 多股对比线（CSS 变量，随主题）
const SYM = /^\^?[A-Z0-9][A-Z0-9.\-=]{0,11}$/;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 本地存储：自选/分组/颜色/界面偏好 + 行情缓存，都只在访客自己的浏览器，服务端不存任何用户数据
const LS = {
  get(k, d) { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage[k] = JSON.stringify(v); return true; } catch { return false; } },
};
const ui = Object.assign({ rng: '1月', srng: '1月', mas: ['ma5', 'ma20', 'ma50'], view: 'card', group: '全部', sort: ['pct', -1], ssort: 'mc', lastTab: 'home' }, LS.get('ui', {}));
if (!['home', 'watch', 'sectors'].includes(ui.lastTab)) ui.lastTab = 'home';
const saveUi = () => LS.set('ui', ui);
const rememberTab = t => { if (['home', 'watch', 'sectors'].includes(t) && ui.lastTab !== t) { ui.lastTab = t; saveUi(); } };
// 默认自选 = 站长本人的自选（DEFAULT_WATCH）：浏览器存储被清掉、换浏览器或新设备时直接显示（只有站长一个人用，不做同步）。
// 已存自选的浏览器：第一次打开这一版时按行业重新分组一次（ui.reg 记住），janet 分组不动。
let ME = cleanMe(LS.get('me', null) || { watchlist: DEFAULT_WATCH }), REGROUPED = false;
const REG_VER = 2; // 1 = 按行业分组；2 = 再把各分组的常见股票补进自选。以后再加默认股票就把它加 1
if (ui.reg !== REG_VER) {
  if (localStorage.me) {
    const have = new Set(ME.watchlist.map(w => w.sym));
    ME = regroup({ ...ME, watchlist: [...ME.watchlist, ...DEFAULT_WATCH.filter(w => !have.has(w.sym))] });
    REGROUPED = LS.set('me', ME);
  }
  ui.reg = REG_VER; ui.group = '全部'; saveUi(); // 旧的分组筛选已经不存在，回到「全部」
}
const groups = () => ME.groups;
let EDIT = false; // 自选页编辑模式，只在这次打开里有效，不写入 localStorage
let H = {}, CUR = null, charts = [], NAV = 0, LAST = null, PREV = null;
const $ = s => document.querySelector(s);

// ---------- 格式化 ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const enc = encodeURIComponent;
const ok = x => typeof x === 'number' && isFinite(x);
const nf = (x, d = 2) => x == null || isNaN(x) ? '—' : Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const f2 = x => nf(x, 2);
const sg = (x, d = 2) => x == null || isNaN(x) ? '—' : (x > 0 ? '+' : '') + nf(x, d);
const sp = x => x == null || isNaN(x) ? '—' : sg(x) + '%';
const cls = x => x == null || isNaN(x) || x === 0 ? '' : x > 0 ? 'up' : 'dn';
const vol = x => x == null ? '—' : x >= 1e8 ? nf(x / 1e8) + '亿' : x >= 1e4 ? nf(x / 1e4) + '万' : nf(x, 0);
const sgt = ts => new Date(ts * 1000).toLocaleString('zh-CN', { timeZone: 'Asia/Singapore', hour12: false, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const clamp = x => Math.min(100, Math.max(0, Number(x) || 0));
// 主题：localStorage.theme = auto | light | dark（index.html <head> 里同样规则先设好 data-theme，防闪烁）
const MQL = matchMedia('(prefers-color-scheme: light)');
const themePref = () => { try { const t = localStorage.theme; return t === 'light' || t === 'dark' ? t : 'auto'; } catch { return 'auto'; } };
const isLight = () => document.documentElement.dataset.theme === 'light';
const cv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(); // 读 CSS 变量（图表颜色）
const PAL = { dark: ['#2ebd85', '#f25569'], light: ['#0c7a52', '#c6283d'] }; // 浅色下同样的绿/红，只是更深（米白底对比度 ≥4.5）
const colors = (t = isLight() ? 'light' : 'dark') => ME?.color === 'cn' ? [PAL[t][1], PAL[t][0]] : PAL[t]; // [涨, 跌]
function applyColors() { const [u, d] = colors(), st = document.documentElement.style; st.setProperty('--up', u); st.setProperty('--dn', d); }
function applyTheme() {
  const p = themePref(), t = p === 'auto' ? (MQL.matches ? 'light' : 'dark') : p, root = document.documentElement;
  const was = root.dataset.theme; root.dataset.theme = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', cv('--bg'));
  const tb = $('#thm'); if (tb) tb.setAttribute('aria-label', t === 'light' ? '切换到深色' : '切换到浅色');
  if (was !== t) retheme();
}
MQL.addEventListener?.('change', applyTheme);
const heat = x => x > 70 ? 'hot' : x < 30 ? 'cold' : '';

let UNDO = null;
function toast(msg, undo) {
  $('.toast')?.remove();
  if (UNDO?.timer) clearTimeout(UNDO.timer);
  UNDO = undo ? { ...undo } : null;
  const t = Object.assign(document.createElement('div'), { className: 'toast' + (undo ? ' undo' : '') });
  t.setAttribute('role', 'status');
  const lab = document.createElement('span');
  lab.textContent = msg;
  t.append(lab);
  if (undo) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: '撤销' });
    b.setAttribute('data-act', 'undo');
    t.append(b);
    UNDO.timer = setTimeout(() => { UNDO = null; t.remove(); }, 5000);
  } else {
    setTimeout(() => t.remove(), 2400);
  }
  document.body.append(t);
}
function commitMe(next) { ME = cleanMe(next); saveMe(); }

// ---------- 图标 / 骨架 / 出错 ----------
const ICON = {
  back: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  more: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  star: (on, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>`,
  cloud: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 11 3.5 3.5 0 0 0 7 18z"/><path d="M12 11v3M12 16.5v.01"/></svg>',
  chart: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M7 4v16M17 4v16"/><rect x="5" y="8" width="4" height="7" rx="1"/><rect x="15" y="6" width="4" height="9" rx="1"/></svg>',
  share: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7a1 1 0 0 0-1-1h-1"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  grid: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/></svg>',
  list: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
};
const sk = (w, h, r = 8) => `<i class="sk" style="width:${w};height:${h}px;border-radius:${r}px"></i>`;
const WAKE = '<p class="wake">服务器刚醒来，正在取数据，请稍等…</p>';
const skCards = n => `<div class="cards">${Array(n).fill(`<div class="box card"><div class="skl">${sk('40%', 18)}${sk('60%', 13)}${sk('100%', 44)}${sk('70%', 13)}</div></div>`).join('')}</div>${WAKE}`;
const errBox = e => `<div class="err" role="alert">${ICON.cloud}<p>${esc(e?.message || e)}</p><button class="primary" data-act="retry">重试</button></div>`;

// ---------- 数据 ----------
// 冷启动的免费实例可能要几十秒：每个请求 25 秒超时，网络错误/超时/5xx 自动重试一次。
// priority 'low' = 后台预取：不重试、不算用户请求（预取队列等用户请求都结束才发）
let USER = 0;
async function api(path, tries = 2, priority) {
  const user = priority !== 'low';
  if (user) USER++;
  try {
    for (let k = 1; ; k++) {
      let r;
      try { r = await fetch(path, { signal: AbortSignal.timeout?.(25e3), priority }); }
      catch (e) {
        if (k < tries) continue;
        throw new Error(e?.name === 'TimeoutError' ? '服务器可能刚醒来，等了很久还没取到数据，请稍后再试。' : '网络连接失败，请检查网络后重试。');
      }
      const j = await r.json().catch(() => ({}));
      if (r.ok) return j;
      if (r.status === 429) { PQ.q.length = 0; PQ.next = Date.now() + 60e3; } // 被限流：本轮预取作废，60 秒内不再预取
      if (r.status >= 500 && k < tries) continue;
      throw Object.assign(new Error(j.error || (r.status >= 500 ? '服务器暂时出错，请稍后重试。' : `请求失败（${r.status}）`)), { status: r.status });
    }
  } finally { if (user) USER--; }
}

// ---------- 持久缓存：IndexedDB → localStorage → 内存 ----------
// 每条：键 → { s: JSON 字符串, t: 拿到数据的时间, a: 最近使用, v: 解析后的值（用到才解析）}
// 启动时整库读进内存 MEM（只读字符串不解析），渲染时同步读 MEM；写入先改 MEM，再异步落盘。总字符数超上限按 a 淘汰到 80%。
// ponytail: a 只在写入时落盘，重启后按“最近写入”近似 LRU；要精确 LRU 再在读时批量回写
const MAXAGE = 3 * 864e5, QFRESH = 300e3, DFRESH = 90e3;
const MEM = new Map(), INF = {};
let KV = null, CAP = 24e6;
function cget(k, maxAge = MAXAGE) {
  const e = MEM.get(k);
  if (!e || Date.now() - e.t > maxAge) return null;
  if (e.v === undefined) try { e.v = JSON.parse(e.s); } catch { MEM.delete(k); KV?.del(k); return null; }
  e.a = Date.now();
  return e;
}
function cput(k, v, t = Date.now()) {
  let s; try { s = JSON.stringify(v); } catch { return; }
  if (!s || s.length > 1e6) return;
  const e = { s, v, t, a: Date.now() };
  MEM.set(k, e);
  let n = 0; for (const x of MEM.values()) n += x.s.length;
  if (n > CAP) {
    const old = [...MEM].filter(([x]) => x !== k).sort((a, b) => a[1].a - b[1].a);
    while (n > CAP * 0.8 && old.length) { const [x, y] = old.shift(); n -= y.s.length; MEM.delete(x); KV?.del(x); }
  }
  KV?.put(k, e);
}
function attach(kv, cap, rows) {
  const had = [...MEM.keys()]; // 启动等太久时先写进内存的，补落盘
  for (const r of rows) if (r?.k && typeof r.s === 'string' && !MEM.has(r.k)) MEM.set(r.k, { s: r.s, t: +r.t || 0, a: +r.a || 0 });
  KV = kv; CAP = cap;
  had.forEach(k => kv.put(k, MEM.get(k)));
}
const LSKV = {
  put(k, e) {
    for (let n = 0; n < 50; n++) {
      try { localStorage.setItem('c:' + k, `${e.t},${e.a},${e.s}`); return; }
      catch { // 配额满：淘汰最久没用的一条再试
        let o = null; for (const [x, y] of MEM) if (x !== k && (!o || y.a < o[1].a)) o = [x, y];
        if (!o) return;
        MEM.delete(o[0]); LSKV.del(o[0]);
      }
    }
  },
  del(k) { try { localStorage.removeItem('c:' + k); } catch {} },
};
function lsBoot() {
  try {
    localStorage.setItem('c:', ''); localStorage.removeItem('c:');
    const rows = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); if (!k?.startsWith('c:')) continue;
      const x = localStorage.getItem(k), a = x.indexOf(','), b = x.indexOf(',', a + 1);
      if (a > 0 && b > a) rows.push({ k: k.slice(2), t: x.slice(0, a), a: x.slice(a + 1, b), s: x.slice(b + 1) });
    }
    attach(LSKV, 15e5, rows);
  } catch {} // 存储被禁用：只用内存
}
function cacheBoot() {
  return new Promise(done => {
    const fail = e => { e?.preventDefault?.(); lsBoot(); done(); };
    let r; try { r = indexedDB.open('panda', 1); } catch { return fail(); }
    r.onupgradeneeded = () => r.result.createObjectStore('kv', { keyPath: 'k' });
    r.onerror = fail;
    r.onsuccess = () => {
      const db = r.result, st = m => db.transaction('kv', m).objectStore('kv');
      const quiet = f => { try { f().onerror = e => e.preventDefault(); } catch {} }; // 写失败（配额满等）静默放弃，内存里仍有
      try {
        const g = st('readonly').getAll();
        g.onsuccess = () => {
          attach({ put: (k, e) => quiet(() => st('readwrite').put({ k, s: e.s, t: e.t, a: e.a })), del: k => quiet(() => st('readwrite').delete(k)) }, 24e6, g.result);
          done();
        };
        g.onerror = fail;
      } catch { fail(); }
    };
  });
}
function migrate() { // 旧版 localStorage 缓存（qc 报价、hc 历史、d:代码 详情、dk 顺序）搬进新缓存后删掉
  try {
    const old = Object.keys(localStorage).filter(k => k === 'qc' || k === 'hc' || k === 'dk' || k.startsWith('d:'));
    if (!old.length) return;
    const qc = LS.get('qc', {}), ds = old.filter(k => k.startsWith('d:')).map(k => LS.get(k, null));
    old.forEach(k => localStorage.removeItem(k));
    for (const [k, q] of Object.entries(qc || {})) if (SYM.test(k) && ok(q?.price) && !MEM.has('q:' + k)) cput('q:' + k, q, q._t || 0);
    for (const x of ds) if (SYM.test(x?.sym || '') && !MEM.has('det:' + x.sym)) cput('det:' + x.sym, x, x._t || 0);
  } catch {}
}

// 通用 stale-while-revalidate：有缓存先同步回调 onData(缓存, {stale:true, ts})；缓存超过 fresh 毫秒才请求，
// 成功写缓存再回调 onData(新数据, {stale:false})。同一键请求中共享（INF）；live() 为假（已离开页面）时丢弃回调。
// track：由它驱动顶栏状态标签。失败时 reject（e.cached = 缓存），页面上已画的不动。
function swr(key, fetcher, { fresh = 0, maxAge = MAXAGE, onData, live = () => true, track = false } = {}) {
  const c = cget(key, maxAge);
  if (c) onData?.(c.v, { stale: true, ts: c.t });
  if (c && Date.now() - c.t < fresh) { if (track) upd('ok', c.t); return Promise.resolve(c.v); }
  const p = INF[key] ??= fetcher().then(v => (cput(key, v), v)).finally(() => delete INF[key]);
  if (track) watch(p, c?.t, live);
  return p.then(v => { if (live()) onData?.(v, { stale: false, ts: Date.now() }); return v; }, e => { throw Object.assign(e, { cached: c }); });
}
function watch(p, ts, live) { // 更新中… → 3 秒还没回来提示冷启动 → 刚刚更新 / 更新失败
  upd('busy', ts);
  const w = setTimeout(() => live() && upd('wake', ts), 3000);
  p.then(() => live() && upd('ok', Date.now()), () => live() && upd(ts ? 'fail' : '', ts)).finally(() => clearTimeout(w));
}
const RM = matchMedia('(prefers-reduced-motion: reduce)');
// 内容没变就不动 DOM（不闪、不丢展开状态）；带 data-pk 的价格数字：值变了就从旧值滚动到新值（0.45 秒），并短暂染上涨跌色
const setHtml = (el, h) => {
  if (!el || el._h === h) return;
  el._h = h;
  const old = {}; if (!RM.matches) el.querySelectorAll('[data-pk]').forEach(n => { old[n.dataset.pk] = n.textContent; });
  el.innerHTML = h;
  if (!RM.matches) el.querySelectorAll('[data-pk]').forEach(n => { const o = old[n.dataset.pk]; if (o && o !== n.textContent) roll(n, o); });
};
function roll(n, from) {
  const to = n.textContent, num = t => parseFloat(t.replace(/[^0-9.\-]/g, '')), a = num(from), b = num(to);
  if (!isFinite(a) || !isFinite(b) || a === b) return;
  const dec = (to.split('.')[1] || '').length, t0 = performance.now(), D = 450;
  n.classList.add(b > a ? 'tk-up' : 'tk-dn'); setTimeout(() => n.classList.remove('tk-up', 'tk-dn'), 950);
  const step = t => {
    if (!n.isConnected) return;
    const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
    n.textContent = k < 1 ? nf(a + (b - a) * e, dec) : to;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// 报价：内存 Q（代码 → 报价 + _t），由缓存里的 home / sec:板块 / q:代码 / det:代码 和每次请求合并，只收比自己新的
let Q = {};
const isFresh = x => x && Date.now() - x._t < QFRESH;
function absorbQ(list, t) { for (const q of Array.isArray(list) ? list : []) if (SYM.test(q?.sym || '') && ok(q.price) && !(Q[q.sym]?._t > t)) Q[q.sym] = { ...q, _t: t }; }
function loadQ() { for (const k of MEM.keys()) if (k === 'home' || k.startsWith('sec:') || k.startsWith('q:')) { const c = cget(k); if (c) absorbQ(k.startsWith('q:') ? [c.v] : c.v, c.t); } }
async function fetchQ(syms, low) {
  const parts = [];
  for (let i = 0; i < syms.length; i += 60) parts.push(api('/api/quotes?s=' + enc(syms.slice(i, i + 60).join(',')), low ? 1 : 2, low ? 'low' : undefined)); // 服务端一次最多 60 只
  const list = (await Promise.all(parts)).flat();
  absorbQ(list, Date.now());
  return list;
}
async function loadQuotes(syms) { for (const q of await fetchQ(syms)) cput('q:' + q.sym, q); }
// 一页的报价（首页 key=home、板块 key=sec:板块）：Q 里都在 5 分钟内就不请求；否则整页一次请求，回来再 draw()（没变化 setHtml 会跳过）
function quotesSWR(key, syms, nav, draw) {
  const live = () => nav === NAV;
  const after = () => { if (live()) idle(() => warmDetails(syms)); }; // 报价先回来再预取详情，避免和首屏抢带宽
  if (syms.every(s => isFresh(Q[s]))) { upd('ok', Math.min(...syms.map(s => Q[s]._t))); draw(); after(); return; }
  swr(key, () => fetchQ(syms), { live, track: true, onData: (v, m) => m.stale && absorbQ(v, m.ts) })
    .then(() => { live() && draw(); after(); }, e => live() && draw(e));
}
// 当前页的名单排到预取队列最前（保持页面里的顺序）；队列限速（间隔 ≥1.5 秒、同时 1 个），不会撞 60 次/分钟的限制
function warmDetails(syms) { [...new Set(syms)].filter(s => SYM.test(s)).reverse().forEach(s => pq(detTask(s), true)); }
// 详情页历史：只留最近 260 个交易日（够一句话看懂、1 年内的图和专业图表）
const HK = ['d', 'o', 'h', 'l', 'c', 'v', 'chg', 'pct', 'amp', 'amt', 'ma5', 'ma20', 'ma50', 'rsi', 'dif', 'dea', 'macd'];
const trimH = d => { const t = { ...d }, n = Math.max(0, d.d.length - 260); for (const k of HK) t[k] = d[k]?.slice(n) ?? []; return t; };
const validH = d => Array.isArray(d?.c) && d.c.length && HK.every(k => Array.isArray(d[k])) ? d : null;
function cachedHist(s) { // 同时把缓存里的详情拆进 Q/H/INFO
  detCache(s);
  const c = cget('hist:' + s); if (c && !(H[s]?._t > c.t)) H[s] = { ...c.v, _t: c.t };
  return validH(H[s]);
}
async function loadHist(s, force) {
  const h = cachedHist(s);
  if (h && !force && isFresh(h)) return h;
  try { await swr('hist:' + s, () => api('/api/history?s=' + enc(s)).then(j => { const v = trimH(j); H[s] = { ...v, _t: Date.now() }; return v; })); }
  catch (e) { if (!h || force) throw e; }
  return H[s];
}
// /api/detail：一次拿齐 quote/info/hist/大盘，拆进 Q/H/INFO；缓存键 det:代码（hist 只留 260 天），90 秒内不再请求
function absorb(e) { // 只覆盖比自己旧的
  const t = e._t, put = (o, k, v) => { if (v && !(o[k]?._t > t)) o[k] = { ...v, _t: t }; };
  put(Q, e.sym, e.quote); (e.mkt || []).forEach(q => q?.sym && put(Q, q.sym, q));
  put(H, e.sym, e.hist);
  if (e.info) put(INFO, e.sym, e.info); else INFO[e.sym] ??= { sym: e.sym, partial: true, _t: t };
}
function detCache(sym) { const c = cget('det:' + sym); if (c) absorb({ ...c.v, sym, _t: c.t }); return c; }
function getDetail(sym, o = {}) {
  return swr('det:' + sym, () => api('/api/detail?s=' + enc(sym), o.low ? 1 : 2, o.low ? 'low' : undefined).then(j => {
    const v = { ...j, sym, hist: j.hist && trimH(j.hist) };
    absorb({ ...v, _t: Date.now() });
    return v;
  }), { fresh: DFRESH, ...o });
}
// 悬停预取：手指按住不动 80ms / 鼠标停留 80ms 就先拉 /api/detail；同一只 30 秒内不重复，最多同时 2 只
const PF = {}; let pfN = 0, pfT = 0, pfAt = null;
function prefetch(sym) {
  if (!SYM.test(sym) || INF['det:' + sym] || pfN >= 2 || Date.now() - (PF[sym] || 0) < 30e3) return;
  const c = cget('det:' + sym); if (c && Date.now() - c.t < DFRESH) return;
  PF[sym] = Date.now(); pfN++;
  getDetail(sym).catch(() => {}).finally(() => pfN--);
}
const GOS = '[data-go^="#/s/"]';
const goSym = el => { const m = el?.dataset.go.match(/^#\/s\/([^/]+)/); return m ? decodeURIComponent(m[1]).toUpperCase() : null; };
function pfStart(el, x, y) {
  const s = goSym(el); if (!s || pfAt?.s === s) return;
  clearTimeout(pfT); pfAt = { s, x, y }; pfT = setTimeout(() => prefetch(s), 80);
}
const pfStop = () => { clearTimeout(pfT); pfAt = null; };
document.addEventListener('touchstart', e => { pfStop(); const t = e.touches[0]; if (e.touches.length === 1) pfStart(e.target.closest?.(GOS), t.clientX, t.clientY); }, { passive: true });
document.addEventListener('touchmove', e => { const t = e.touches[0]; if (pfAt && t && Math.hypot(t.clientX - pfAt.x, t.clientY - pfAt.y) > 10) pfStop(); }, { passive: true }); // 在滑列表
document.addEventListener('touchend', () => { if (pfAt) { const s = pfAt.s; pfStop(); prefetch(s); } }, { passive: true });
document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') pfStart(e.target.closest?.(GOS)); });
document.addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && pfAt && goSym(e.relatedTarget?.closest?.(GOS)) !== pfAt.s) pfStop(); });
const idle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 300);

// ---------- 后台预取：全局队列，同时最多 1 个、间隔 ≥1.5 秒（板块 4.5 秒）；有用户请求在途就让路；页面隐藏 / 省流量时暂停 ----------
const PQ = { q: [], run: false, next: 0, tm: 0 };
function pq(t, front) {
  if (PQ.q.some(x => x.key === t.key)) { if (!front) return; PQ.q = PQ.q.filter(x => x.key !== t.key); }
  front ? PQ.q.unshift(t) : PQ.q.push(t);
  pump();
}
function pump() {
  clearTimeout(PQ.tm);
  if (PQ.run || !PQ.q.length || document.hidden || navigator.connection?.saveData) return;
  const wait = Math.max(PQ.next - Date.now(), USER ? 1000 : 0);
  if (wait > 0) { PQ.tm = setTimeout(pump, wait); return; }
  PQ.run = true;
  idle(async () => {
    const t = PQ.q.shift(); let net = false;
    try { if (t && !t.skip?.()) { net = true; await t.run(); } } catch {}
    PQ.run = false;
    if (net) PQ.next = Math.max(PQ.next, Date.now() + (t.gap ?? 1500));
    pump();
  });
}
document.addEventListener('visibilitychange', pump);
const younger = (k, ms) => { const c = cget(k); return !!c && Date.now() - c.t < ms; };
const detTask = sym => ({ key: 'det:' + sym, skip: () => younger('det:' + sym, 30 * 60e3), run: () => getDetail(sym, { low: true }).then(() => { const e = MEM.get('det:' + sym); if (e && CUR?.sym !== sym) e.v = undefined; }) }); // 后台预取的不在内存里留解析后的对象，只留字符串（用到再解析），省手机内存
const secTask = (sec, age = 30 * 60e3) => ({ key: 'sec:' + sec.k, gap: 4500, skip: () => younger('sec:' + sec.k, age),
  run: () => swr('sec:' + sec.k, () => fetchQ(sec.list.map(x => x.s), true)).then(() => $('#heat') && drawMkt()) }); // 补齐后顺手重画首页热力图 // 每个板块 20 只，后端首次要拉 yfinance：板块之间多等 3 秒
const serTask = (sym, r) => ({ key: serKey(sym, r), skip: () => younger(serKey(sym, r), r === '1d' ? 60e3 : 3600e3), run: () => loadSeries(sym, r, 'low') });
// 一轮：自选前 12 只的详情 → 11 个板块（最近看过的在前）；同一设备 30 分钟内只做一轮（被 429 打断的不算）
async function prefetchRound() {
  if (navigator.connection?.saveData || Date.now() - LS.get('pfr', 0) < 30 * 60e3) return;
  ME.watchlist.forEach(w => pq(detTask(w.sym)));
  if (!SECT) await loadSect().catch(() => null);
  const rec = ui.secr || [], at = s => rec.indexOf(s.k) + 1 || 99, secs = [...(SECT?.sectors || [])].sort((a, b) => at(a) - at(b));
  secs.forEach(s => pq(secTask(s)));
  secs.forEach(s => s.list.forEach(x => pq(detTask(x.s)))); // 11 个板块 × 20 只的详情，慢慢补齐（每只约 1.5 秒，一轮约 6 分钟，缓存 30 分钟内不重复）
  pq({ key: 'done', gap: 0, run: async () => LS.set('pfr', Date.now()) });
}

function saveMe() {
  ME = cleanMe(ME);
  if (!LS.set('me', ME)) toast('保存失败：浏览器存储已满或被禁用');
}

// 顶栏角落的更新状态：更新中… / 服务器刚醒来… / 刚刚更新、3 分钟前更新（旧于 30 分钟变琥珀色）/ 显示的是 x 前的数据，更新失败
let UPD = null;
const ago = ts => { const m = (Date.now() - ts) / 60e3; return m < 1 ? '' : m < 60 ? `${m | 0} 分钟前` : m < 1440 ? `${m / 60 | 0} 小时前` : `${m / 1440 | 0} 天前`; };
function upd(kind, ts) { UPD = kind ? { kind, ts } : null; drawUpd(); }
function drawUpd() {
  const el = $('#upd'); if (!el) return;
  const { kind, ts } = UPD || {}, a = ts ? ago(ts) : '';
  const long = kind === 'busy' ? (ts ? '已显示缓存 · 更新中…' : '更新中…') : kind === 'wake' ? (ts ? '已显示缓存 · 服务器刚醒来，更新稍慢…' : '服务器刚醒来，正在取数据…')
    : kind === 'ok' && ts ? (a ? `${a}更新` : '刚刚更新') : kind === 'fail' ? `显示的是 ${a || '1 分钟内'}的数据，更新失败` : '';
  const txt = kind === 'wake' && !ts ? '服务器刚醒来…' : kind === 'wake' && ts ? '缓存·醒来更新中' : kind === 'fail' ? (a ? `${a}的数据，更新失败` : '更新失败') : long;
  el.hidden = !txt;
  if (el.textContent !== txt) { el.textContent = txt; el.title = long || txt; }
  el.className = 'upd ' + (kind || '') + (ts && Date.now() - ts > 30 * 60e3 ? ' old' : '');
  el.disabled = kind !== 'fail';
  if (kind === 'fail') el.dataset.act = 'retry'; else delete el.dataset.act;
}
setInterval(drawUpd, 30e3);

// ---------- 路由 ----------
async function route() {
  NAV++;
  { const m = $('main'); if (m && !RM.matches) { m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); } }
  charts.forEach(c => c.remove()); charts = []; CUR = null;
  closeSheet(); upd('');
  applyColors();
  PREV = LAST; LAST = location.hash;
  const hash = location.hash;
  const [, page, sym, tab] = hash.split('/');
  if (page !== 'sectors' || !$('#secbar')) window.scrollTo(0, 0);
  if (page === 's' && sym) return detail(decodeURIComponent(sym).toUpperCase(), TABS.some(([k]) => k === tab) ? tab : 'daily');
  if (page === 'sectors') { rememberTab('sectors'); return sectors(decodeURIComponent(sym || '')); }
  if (page === 'watch') { rememberTab('watch'); return watchPage(); }
  if (page === 'restore') { // 备份链接：#/restore/<URL 编码的 JSON>
    let m = null; try { m = cleanMe(JSON.parse(decodeURIComponent(hash.slice('#/restore/'.length)))); } catch {}
    if (m?.watchlist.length && confirm(`用备份恢复自选（${m.watchlist.length} 只、${m.groups.length} 个分组）？当前自选会被替换。`)) { commitMe(m); toast('自选已恢复'); }
    else if (!m?.watchlist.length) toast('备份链接无效');
    history.replaceState(null, '', '#/watch'); return route();
  }
  if (EDIT) EDIT = false;
  if (!hash || hash === '#') { // 无明确路径时，回到上次的 tab（显式 #/ 仍是首页）
    const t = ui.lastTab;
    if (t === 'watch' || t === 'sectors') {
      const next = t === 'watch' ? '#/watch' : '#/sectors';
      history.replaceState(null, '', next);
      LAST = location.hash;
      rememberTab(t);
      return t === 'watch' ? watchPage() : sectors('');
    }
  }
  rememberTab('home');
  return home();
}
window.addEventListener('hashchange', route);
function tick() { // 每 5 分钟、或切回本页时刷新首页/自选/板块报价
  if (document.hidden) return;
  const nav = NAV;
  if (CUR?.sector) { const sec = THEMES.find(x => x.k === CUR.sector) || SECT?.sectors?.find(x => x.k === CUR.sector); sec && secData(sec, nav); }
  else if (!location.hash.startsWith('#/s/') && ($('#mkt') || $('#list') || $('#heat'))) {
    if ($('#heat') || $('#mkt')) fillSec();
    quotesSWR('home', allSyms(), nav, drawQuotes);
  }
}
setInterval(tick, 300e3);
document.addEventListener('visibilitychange', tick);

// 外壳（顶栏、底栏）是 index.html 里的静态结构，这里只换内容区、点亮当前导航
function shell(active, inner) {
  $('main').innerHTML = inner + '<p class="disc">仅供参考，不构成投资建议</p>';
  document.querySelectorAll('[data-nav]').forEach(a => {
    a.classList.toggle('on', a.dataset.nav === active);
    a.dataset.nav === active ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  });
}

// ---------- 首页 ----------
const IDX = [['QQQ', '纳指'], ['VOO', '标普'], ['DIA', '道指']]; // 市场一句话用；DIA 只在这里用，和首页报价合并成同一次请求
const allSyms = () => [...new Set([...MARKET, 'DIA', ...ME.watchlist.map(w => w.sym)])];

function home() {
  const nav = NAV;
  loadSect().then(() => { if (nav === NAV) { drawMkt(); fillSec(); } }, () => nav === NAV && drawMkt()); // 有缓存时 SECT 同步就有了
  shell('home', `
    <div class="hgrid" id="hmore">
      <div class="hleft">
        <section class="box mkt" id="mkt" aria-label="今日市场"></section>
        <div class="strip" id="strip"></div>
      </div>
      <section class="box heatcard" aria-label="行业热力图">
        <div class="hh"><b>行业热力图</b><span>点色块看板块明细</span></div>
        <nav class="heat" id="heat" aria-label="板块热力图：各板块今天平均涨跌"></nav>
        <p class="hnote">颜色越深涨跌越多 · 各板块取市值前 20 平均</p>
      </section>
      <section class="box sess" id="sess" aria-label="美股交易时间"></section>
      <section class="box tip" id="tip" aria-label="小知识"></section>
      <section class="box movers" id="movers" hidden></section>
      <section class="box mag7" id="mag7" hidden></section>
      <section class="box news" id="hnews" hidden></section>
    </div>`);
  drawSess();
  drawTip();
  armSess();
  drawMarket('loading');
  if (SECT) fillSec();
  quotesSWR('home', allSyms(), NAV, drawQuotes); // 仍拉自选报价：和自选页共用 home 缓存，预取逻辑不变
  lazyHome(); // 涨跌榜 / 七巨头 / 新闻：先画首屏，再读缓存并后台更新
}

function watchPage() {
  const counts = g => g === '全部' ? ME.watchlist.length : ME.watchlist.filter(w => w.group === g).length;
  shell('watch', `
    <div class="shd"><h2>我的自选</h2><button class="small ${EDIT ? 'on' : ''}" data-act="edit" aria-pressed="${EDIT}">${EDIT ? '完成' : '编辑'}</button></div>
    <p class="whint">${EDIT ? '点「删除」或向左滑可以去掉股票。要改组名或删组，先点上面的分组，再点「管理」。不想改了就点「完成」。' : '点股票看走势。想删除或改分组，点右上角「编辑」；卡片向左滑也能删除。自选只保存在这台手机上。'}</p>
    <form class="search" data-form="add"><label class="sbox">${ICON.search}<input name="q" placeholder="输代码或中文名，如 苹果 / 英伟达 / TSLA" autocomplete="off" enterkeyhint="go" aria-label="搜索股票代码或中文名"></label>
      <button class="primary">加入</button><div class="ac-list" id="ac" hidden role="listbox" aria-label="搜索联想"></div></form>
    <div class="wstrip" aria-label="大盘"><div id="strip" class="strip"></div></div>
    <div class="bar"><div class="scroll gchips" role="group" aria-label="分组筛选">${['全部', ...groups()].map(g => { const n = counts(g);
      return `<button class="chip ${ui.group === g ? 'on' : ''} ${n ? '' : 'zero'}" data-act="group" data-v="${esc(g)}" aria-pressed="${ui.group === g}">${esc(g)}${n ? `<span>${n}</span>` : ''}</button>`; }).join('')}
      <button class="chip addg" data-act="addgroup" aria-label="新建分组">${ICON.plus}新建</button></div>
      <div class="btools">${ui.group !== '全部' ? `<button class="small" data-act="gedit" data-v="${esc(ui.group)}">管理「${esc(ui.group)}」</button>` : '<span></span>'}
      <div class="seg2" role="group" aria-label="显示方式"><button data-act="view" data-v="card" class="${ui.view === 'card' ? 'on' : ''}" aria-pressed="${ui.view === 'card'}">${ICON.grid}卡片</button><button data-act="view" data-v="table" class="${ui.view === 'table' ? 'on' : ''}" aria-pressed="${ui.view === 'table'}">${ICON.list}表格</button></div></div></div>
    <div id="list"></div>
    <div id="wmore"></div>`);
  drawWatch('loading');
  drawWatchMore();
  quotesSWR('home', allSyms(), NAV, drawQuotes);
  loadSect().then(() => $('#wmore') && drawWatchMore(), () => {});
  loadAbout().catch(() => {});
}
function drawWatchMore() {
  const el = $('#wmore'); if (!el) return;
  if (ME.watchlist.length >= 4) { setHtml(el, ''); return; }
  const secs = SECT?.sectors || [];
  if (!secs.length) { setHtml(el, ''); return; }
  setHtml(el, `<section class="box wquick"><div class="hh"><b>去板块看看</b><span>各行业市值前 20，点进去看涨跌</span></div>
    <div class="wchips">${secs.map(s => `<a class="chip" href="#/sectors/${enc(s.k)}">${esc(s.cn)}</a>`).join('')}</div></section>`);
}

function drawQuotes(st) { // 首页或自选在场时各画各的，一次报价刷新两边都能用
  if ($('#mkt') || $('#strip') || $('#heat')) drawMarket(st);
  if ($('#list')) drawWatch(st);
  if ($('#movers') || $('#mag7')) drawHomeFromQ();
}

function drawMarket(st) {
  drawMkt(MKST = st);
  const strip = $('#strip'); if (!strip) return;
  setHtml(strip, MARKET.map(s => {
    const q = Q[s];
    if (!q) return st === 'loading' ? sk('100%', 72, 16) : `<div class="box mk"><div class="s">${s === '^VIX' ? 'VIX 恐慌' : s}</div><div class="na">暂无</div></div>`;
    return `<div class="box mk ${cls(q.pct)}" data-go="#/s/${enc(s)}" role="link" tabindex="0"><div class="s">${s === '^VIX' ? 'VIX 恐慌指数' : s}</div>
      <div class="p mono">${f2(q.price)}</div>${ok(q.pct) ? `<div class="c mono ${cls(q.pct)}"><i aria-hidden="true">${arrow(q.pct)}</i>${sp(q.pct)}</div>` : ''}</div>`;
  }).join(''));
}

// st: 'loading' = 正在拉；Error = 拉失败；undefined = 已拉完
function drawWatch(st) {
  const listEl = $('#list'); if (!listEl) return;
  const L = h => setHtml(listEl, h);
  if (!ME.watchlist.length) {
    L(`<div class="empty-st">${ICON.star(false, 44)}<p class="t">自选还是空的</p><p>在上面输入股票代码，或者先加几只示例股票，就能在这里一眼看到它们今天的涨跌。</p>
      <div class="acts"><button class="primary" data-act="sample">添加示例股票</button><a class="ghost" href="#/sectors">去板块看看</a></div></div>`);
    drawWatchMore();
    return;
  }
  const list = ME.watchlist.filter(w => ui.group === '全部' || w.group === ui.group);
  if (!list.length) return L(`<div class="empty-st"><p class="t">“${ui.group}”分组还没有股票</p><p>在卡片右上角的 ⋯ 里可以把股票移到这个分组。</p></div>`);
  if (st instanceof Error && !list.some(w => Q[w.sym])) return L(errBox(st));
  if (st === 'loading' && !list.some(w => Q[w.sym])) return L(skCards(Math.min(list.length, 4)));
  L(ui.view === 'table' ? table(list) : `<div class="cards">${list.map(w => card(w, st === 'loading')).join('')}</div>`);
  drawWatchMore();
}

// ---------- 今日市场一句话 + 板块热力图 ----------
let MKST; // 首页报价请求状态（'loading' / Error / undefined），板块补齐后重画时沿用
let SAV = null; // /api/secavg：服务端一次算好的 11 个板块平均（Q 里还没有某板块的报价时用它，热力图立刻有颜色）
function secAvgs() { // 板块平均当日涨跌：只算和 QQQ 同一交易日的报价，过半成员有数才算，否则退回 SAV，再没有就 null（灰色）
  const day = Q.QQQ?.date;
  return (SECT?.sectors || []).map(s => {
    const ps = day ? s.list.map(x => Q[x.s]).filter(q => q?.date === day && ok(q.pct)).map(q => q.pct) : [];
    let avg = ps.length * 2 >= s.list.length ? ps.reduce((a, b) => a + b, 0) / ps.length : null;
    if (avg == null && day && SAV?.date === day && ok(SAV.avgs?.[s.k]?.avg)) avg = SAV.avgs[s.k].avg;
    return { ...s, avg };
  });
}
function secAvgFetch() { return swr('secavg', () => api('/api/secavg'), { fresh: 300e3, maxAge: 864e5, onData: v => { if (v?.avgs) { SAV = v; drawMkt(); } } }).catch(() => {}); }
function fillSec() { secAvgFetch().finally(() => secAvgs().forEach(s => s.avg == null && pq(secTask(s), true))); } // 缺的板块交给预取队列（30 分钟内拿过的会跳过）
const mv = x => Math.abs(x) < 0.05 ? '基本持平' : (x > 0 ? '涨 ' : '跌 ') + nf(Math.abs(x)) + '%';
function mktLine(av) {
  const [n, s5] = [Q.QQQ?.pct, Q.VOO?.pct];
  let t = `纳指${mv(n)}` + (ok(s5) ? `，标普${mv(s5)}` : '');
  const got = av.filter(s => ok(s.avg)).sort((a, b) => b.avg - a.avg), hi = got[0], lo = got.at(-1);
  if (got.length >= 2) t += `，${hi.cn}板块${hi.avg > 0 ? '领涨' : '跌得最少'}，${lo.cn}${lo.avg < 0 ? '走弱' : '涨得最少'}`;
  return t;
}
const lvl = x => x === 0 ? 'f0' : (x > 0 ? 'u' : 'd') + (Math.abs(x) >= 1.5 ? 3 : Math.abs(x) >= 0.5 ? 2 : 1); // 涨/跌各 3 档：<0.5%、0.5–1.5%、≥1.5%
function treemap(items, W, H) { // squarified treemap：items 已按权重降序 → [{...item, x, y, w, h}]
  const tot = items.reduce((a, i) => a + i.w, 0), out = []; let x = 0, y = 0, w = W, h = H, rest = items.map(i => ({ ...i, a: i.w / tot * W * H }));
  const worst = (row, side) => { const s = row.reduce((a, r) => a + r.a, 0), mx = Math.max(...row.map(r => r.a)), mn = Math.min(...row.map(r => r.a)); return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); };
  while (rest.length && w > 1e-6 && h > 1e-6) {
    const side = Math.min(w, h); let row = [rest[0]], i = 1;
    while (i < rest.length && worst([...row, rest[i]], side) <= worst(row, side)) row.push(rest[i++]);
    rest = rest.slice(i);
    const s = row.reduce((a, r) => a + r.a, 0);
    if (w >= h) { const rw = Math.min(w, s / h); let yy = y; for (const r of row) { const rh = r.a / rw; out.push({ ...r, x, y: yy, w: rw, h: rh }); yy += rh; } x += rw; w -= rw; }
    else { const rh = Math.min(h, s / w); let xx = x; for (const r of row) { const rw = r.a / rh; out.push({ ...r, x: xx, y, w: rw, h: rh }); xx += rw; } y += rh; h -= rh; }
  }
  return out;
}
function drawMkt(st = MKST) {
  const box = $('#mkt'), hm = $('#heat'); if (!box) return;
  const av = secAvgs(), q = Q.QQQ;
  box.hidden = !ok(q?.pct) && st !== 'loading'; // 取不到大盘就不显示这张卡
  if (ok(q?.pct)) {
    const top = av.filter(s => ok(s.avg)).sort((a, b) => b.avg - a.avg)[0];
    const tags = IDX.filter(([s]) => ok(Q[s]?.pct)).map(([s, nm]) => `<span class="badge ${cls(Q[s].pct)}">${nm} ${s} <b class="mono">${sp(Q[s].pct)}</b></span>`);
    if (top) tags.push(`<span class="badge lead">${top.avg > 0 ? '领涨板块' : '最抗跌'} ${esc(top.cn)} <b class="mono ${cls(top.avg)}">${sp(top.avg)}</b></span>`);
    setHtml(box, `<div class="h"><b>今日市场</b><span>${q.date === etToday() ? '美东今天' : '最近交易日 ' + esc(q.date?.slice(5))}</span></div>
      <p class="line">${esc(mktLine(av))}</p><div class="mtags">${tags.join('')}</div>`);
  } else if (st === 'loading') setHtml(box, `<div class="skl">${sk('30%', 13)}${sk('92%', 20)}<div class="mtags">${sk('96px', 24)}${sk('96px', 24)}${sk('96px', 24)}</div></div>`);
  if (!SECT) return setHtml(hm, '<i class="sk" style="position:absolute;inset:0;border-radius:inherit"></i>');
  // treemap：面积 ≈ 板块市值的 0.36 次方（缓和科技一家独大，小板块也能放下文字），颜色按今天的平均涨跌
  const W = 1, Hh = 0.92, tiles = treemap(av.map(s => ({ s, w: Math.pow(s.list.reduce((a, x) => a + (ok(x.mc) ? x.mc : 0), 0), 0.36) || 1 })).sort((a, b) => b.w - a.w), W, Hh);
  setHtml(hm, tiles.map(t => { const s = t.s, share = t.w * t.h / (W * Hh), sz = share > 0.13 ? 'l' : share > 0.07 ? 'm' : 's';
    const L = Math.max(0, Math.min(100, t.x / W * 100)), T = Math.max(0, Math.min(100, t.y / Hh * 100));
    const WW = Math.max(0, Math.min(100 - L, t.w / W * 100)), HH = Math.max(0, Math.min(100 - T, t.h / Hh * 100));
    return `<a href="#/sectors/${enc(s.k)}" data-s="${sz}" class="${ok(s.avg) ? lvl(s.avg) : 'na'}" style="left:${L.toFixed(2)}%;top:${T.toFixed(2)}%;width:${WW.toFixed(2)}%;height:${HH.toFixed(2)}%" aria-label="${esc(s.cn)}板块，${ok(s.avg) ? '今天平均' + mv(s.avg) : '暂无今天的数据'}">
    <b>${esc(s.cn)}</b>${ok(s.avg) ? `<span class="mono">${sp(s.avg)}</span>` : ''}</a>`; }).join(''));
}

// ---------- 首页下方：交易时段、小知识、涨跌榜、七巨头、新闻（后三块懒加载） ----------
const MAG7 = [['AAPL', '苹果'], ['MSFT', '微软'], ['NVDA', '英伟达'], ['AMZN', '亚马逊'], ['GOOGL', '谷歌'], ['META', 'Meta'], ['TSLA', '特斯拉']];
const TIPS = [
  '这里的报价是免费延迟数据，一般比交易所慢大约 15 分钟，不是即时成交价。',
  '「较上一交易日」是和上一个美股交易日的收盘价相比，不是和今天早盘相比。',
  '热力图的颜色，是各行业市值最大的 20 只股票今天平均涨跌，不是这个行业的全部股票。',
  'QQQ、VOO、DIA 是指数基金，用来看纳指、标普、道指这三大指数的整体涨跌。',
  'VIX 常被叫做「恐慌指数」：数字升高，通常表示市场波动在变大，不是某只股票的涨跌。',
  '美股的开盘和收盘按美国东部时间计算；新加坡看到的钟点会随美国夏令时变化。',
  '板块排行只覆盖各行业市值前 20 只，方便快速浏览，并不代表这个行业的每一家公司。'
];
let sessT = 0, HOMEB = null; // HOMEB：/api/board 最近一次结果，和本地 Q 互补

function tzParts(tz, d = new Date()) {
  const p = {};
  for (const { type, value } of new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  }).formatToParts(d)) p[type] = value;
  return p;
}
function nyWall(y, m, d, hh, mm) { // 美东墙上时间 → 时间戳（处理夏令时）
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const p = tzParts('America/New_York', new Date(guess));
  const asIf = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return guess + (Date.UTC(y, m - 1, d, hh, mm) - asIf);
}
function nextOpen(now) {
  const p = tzParts('America/New_York', now);
  let y = +p.year, m = +p.month, d = +p.day;
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  const open = nyWall(y, m, d, 9, 30), close = nyWall(y, m, d, 16, 0);
  if (wd >= 1 && wd <= 5 && now < close) return { open, close, today: now < open };
  // 下一交易日 9:30（按星期，未计入美国节假日）
  let add = wd === 5 ? 3 : wd === 6 ? 2 : 1;
  const n = new Date(Date.UTC(y, m - 1, d + add, 15)); // 只用来进位日历日
  const q = tzParts('America/New_York', new Date(nyWall(y, m, d, 12, 0) + add * 864e5));
  const o = nyWall(+q.year, +q.month, +q.day, 9, 30);
  return { open: o, close: nyWall(+q.year, +q.month, +q.day, 16, 0), today: false };
}
function sgWhen(ts) {
  return new Date(ts).toLocaleString('zh-CN', { timeZone: 'Asia/Singapore', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}
function waitStr(ms) {
  const m = Math.max(0, Math.round(ms / 60e3));
  if (m < 60) return m + ' 分钟';
  const h = (m / 60) | 0, mm = m % 60;
  return mm ? `${h} 小时 ${mm} 分钟` : `${h} 小时`;
}
function sessHtml() {
  const now = new Date(), nx = nextOpen(now);
  const p = tzParts('America/New_York', now);
  const weekend = p.weekday === 'Sat' || p.weekday === 'Sun';
  const openNow = !weekend && now >= nx.open && now < nx.close && nx.today !== false && now < nx.close;
  // nextOpen 在开盘时段返回 today: now < open（false 当已开盘）；用更直白的判断
  const todaysOpen = nyWall(+p.year, +p.month, +p.day, 9, 30);
  const todaysClose = nyWall(+p.year, +p.month, +p.day, 16, 0);
  const isWeekday = !weekend;
  let kind = 'off', title, sub;
  if (isWeekday && now >= todaysOpen && now < todaysClose) {
    kind = 'on'; title = '美股开盘中';
    sub = `常规交易将于新加坡时间 ${sgWhen(todaysClose)} 收盘。未计入美国节假日休市。`;
  } else if (isWeekday && now < todaysOpen) {
    kind = 'wait'; title = '美股今日尚未开盘';
    sub = `常规交易新加坡时间 ${sgWhen(todaysOpen)} 开盘，${sgWhen(todaysClose)} 收盘。距开盘还有 ${waitStr(todaysOpen - now)}。未计入美国节假日休市。`;
  } else {
    kind = 'off'; title = weekend ? '周末休市' : '美股已收盘';
    sub = `下一场常规交易：新加坡时间 ${sgWhen(nx.open)} 开盘，${sgWhen(nx.close)} 收盘。未计入美国节假日休市。`;
  }
  return `<div class="sess-row"><i class="sess-dot ${kind}" aria-hidden="true"></i><div><b>${title}</b><p>${esc(sub)}</p></div></div>`;
}
function drawSess() { const el = $('#sess'); if (el) setHtml(el, sessHtml()); }
function armSess() {
  clearInterval(sessT);
  sessT = setInterval(() => { if ($('#sess')) drawSess(); else clearInterval(sessT); }, 30e3);
}
function drawTip() {
  const el = $('#tip'); if (!el) return;
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Singapore' });
  const n = day.split('-').reduce((a, s) => a + Number(s), 0);
  setHtml(el, `<div class="hh"><b>小知识</b><span>帮你看懂页面上的数字</span></div><p>${esc(TIPS[n % TIPS.length])}</p>`);
}

function lazyHome() {
  const cached = cget('homeboard', 864e5);
  if (cached?.v) { HOMEB = cached.v; drawHomeBoard(HOMEB); }
  else drawHomeFromQ();
  idle(() => {
    if (!$('#hmore')) return;
    swr('homeboard', () => api('/api/board', 1, 'low'), {
      fresh: 180e3, maxAge: 864e5, live: () => !!$('#hmore'),
      onData: v => { if (v && typeof v === 'object') { HOMEB = v; drawHomeBoard(v); } }
    }).catch(() => { if ($('#hmore') && !HOMEB) drawHomeFromQ(); });
  });
}
function sectorQuotes() { // 本地已有、且与 QQQ 同一交易日的板块股票报价
  const day = Q.QQQ?.date, out = [];
  if (!day || !SECT) return out;
  for (const sec of SECT.sectors || []) for (const x of sec.list) {
    const q = Q[x.s];
    if (q?.date === day && ok(q.pct)) out.push({ s: x.s, n: q.name || x.n || x.s, price: q.price, pct: q.pct, chg: q.chg, spark: q.spark || [] });
  }
  return out;
}
function drawHomeFromQ() {
  const rows = sectorQuotes();
  if (HOMEB && (HOMEB.n || 0) >= rows.length) return drawHomeBoard(HOMEB); // 服务端榜更齐（或一样齐）时以它为准
  if (!rows.length) return HOMEB && drawHomeBoard(HOMEB);
  rows.sort((a, b) => b.pct - a.pct);
  drawHomeBoard({
    date: Q.QQQ?.date, n: rows.length,
    up: rows.filter(x => x.pct > 0).slice(0, 5),
    down: rows.filter(x => x.pct < 0).slice(-5).reverse(),
    mag7: MAG7.map(([s, zh]) => {
      const q = Q[s]; if (!q || !ok(q.price)) return null;
      return { s, zh, n: q.name || s, price: q.price, pct: q.pct, spark: q.spark || [] };
    }).filter(Boolean),
    news: HOMEB?.news || []
  });
}
function mvRow(x, i) {
  return `<button type="button" class="mv" data-go="#/s/${enc(x.s)}" aria-label="${esc(x.s)} ${esc(x.n || '')}，${ok(x.pct) ? '今天' + sp(x.pct) : ''}">
    <span class="rk">${i + 1}</span><span class="nm"><b>${esc(x.s)}</b><span>${esc(x.n || '')}</span></span>
    <span class="pc mono ${cls(x.pct)}">${sp(x.pct)}</span></button>`;
}
function drawHomeBoard(v) {
  const mv = $('#movers'), mg = $('#mag7'), nw = $('#hnews');
  if (!v || (!mv && !mg && !nw)) return;
  if (mv) {
    const up = Array.isArray(v.up) ? v.up.filter(x => x?.s && ok(x.pct)) : [];
    const down = Array.isArray(v.down) ? v.down.filter(x => x?.s && ok(x.pct)) : [];
    if (!up.length && !down.length) mv.hidden = true;
    else {
      mv.hidden = false;
      const n = ok(v.n) ? v.n : (up.length + down.length);
      const note = n < 40 ? '板块报价还在到齐，这份名单可能不完整。' : `按各行业市值前 20、共 ${n} 只股票今天的涨跌排序。`;
      setHtml(mv, `<div class="hh"><b>今日涨跌前 5</b><span>${v.date === etToday() ? '美东今天' : (v.date ? '交易日 ' + esc(String(v.date).slice(5)) : '')}</span></div>
        <div class="cols">
          <div>${up.length ? `<h3 class="up">涨幅靠前</h3>${up.map(mvRow).join('')}` : ''}</div>
          <div>${down.length ? `<h3 class="dn">跌幅靠前</h3>${down.map(mvRow).join('')}` : ''}</div>
        </div><p class="fine">${note} 仅供参考，不构成投资建议。</p>`);
    }
  }
  if (mg) {
    const L = Array.isArray(v.mag7) ? v.mag7.filter(x => x?.s && ok(x.price)) : [];
    if (!L.length) mg.hidden = true;
    else {
      mg.hidden = false;
      setHtml(mg, `<div class="hh"><b>热门大公司</b><span>七巨头 · 近一个月走势</span></div>
        <div class="list">${L.map(x => {
          const zh = x.zh || MAG7.find(([s]) => s === x.s)?.[1] || '';
          return `<button type="button" class="mg" data-go="#/s/${enc(x.s)}" aria-label="${esc(zh || x.n || x.s)}，${ok(x.pct) ? '今天' + sp(x.pct) : ''}">
            <span class="nm"><b>${esc(zh || x.s)}</b><span>${esc(x.s)}</span></span>
            ${spark(x.spark, 'm7' + x.s)}
            <span class="px"><b class="mono">${f2(x.price)}</b>${ok(x.pct) ? `<span class="mono ${cls(x.pct)}">${sp(x.pct)}</span>` : ''}</span>
          </button>`;
        }).join('')}</div>
        <p class="fine">价格为最近一个交易日收盘（延迟数据）。小线是最近约 22 个交易日的收盘价，不是买卖建议。</p>`);
    }
  }
  if (nw) {
    const L = (Array.isArray(v.news) ? v.news : []).filter(n => typeof n?.t === 'string' && n.t && /^https:\/\//.test(n.u || '')).slice(0, 5);
    if (!L.length) nw.hidden = true;
    else {
      nw.hidden = false;
      setHtml(nw, `<h3>市场新闻</h3><ul>${L.map(n => {
        const ts = Date.parse(n.ts), meta = [typeof n.p === 'string' && n.p ? esc(n.p) : '', ok(ts) ? ago(ts) || '刚刚' : ''].filter(Boolean).join(' · ');
        return `<li><a href="${esc(n.u)}" target="_blank" rel="noopener noreferrer" lang="en">${esc(n.t)}</a>${meta ? `<span>${meta}</span>` : ''}</li>`;
      }).join('')}</ul><p class="fine">新闻来自 Yahoo Finance，与 QQQ、VOO 相关，仅供了解背景，不一定是涨跌的原因</p>`);
    }
  }
}

function spark(arr, id) { // id 固定（按代码）：同样的数据生成同样的 HTML，刷新时 setHtml 能跳过
  const a = (arr || []).filter(ok);
  if (a.length < 2) return '';
  const lo = Math.min(...a), hi = Math.max(...a), k = hi - lo || 1;
  const pts = a.map((y, i) => `${(i / (a.length - 1) * 100).toFixed(2)},${(28 - (y - lo) / k * 26).toFixed(2)}`).join(' ');
  const c = a.at(-1) >= a[0] ? 'var(--up)' : 'var(--dn)';
  return `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".25"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
    <polygon points="0,30 ${pts} 100,30" fill="url(#${id})"/>
    <polyline points="${pts}" fill="none" stroke="${c}" stroke-width="1.75" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}

// ---------- 建议买入价：服务端用真实日线算好 q.buy = {lo,hi,stop,ma50,low20,stop_pct}；这里只按现价判断位置 ----------
// 规则：买入区间 = min(50日均线, 20日最低价) ~ max(两者)；止损 = 买入区下沿再低 6%。现价在区间内或以下为「已在买入区」，高于上沿为「高于买入区 x%」（1 位小数）。
const BUY_RULE = '买入区间取 50 日均线与近 20 日最低价两者中较低的到较高的；止损价为买入区下限再低 6%。只根据历史日线价格算出，不是预测。仅供参考，不构成投资建议。';
const BUY_LACK = '历史日线不足 60 个交易日，暂时算不出。仅供参考，不构成投资建议。';
function buyInfo(q) {
  const b = q?.buy;
  if (!b || ![b.lo, b.hi, b.stop, q.price].every(ok)) return null;
  const px = q.price;
  if (px <= b.hi) return { b, txt: '已在买入区', tone: px < b.lo ? 'ok' : 'good', d: 0 };
  const d = (px / b.hi - 1) * 100;
  // 高出不到 0.05% 时，保留 1 位小数是 0.0%，按已在买入区显示，避免“高于 0.0%”的歧义
  if (d < 0.05) return { b, txt: '已在买入区', tone: 'good', d: 0 };
  return { b, txt: `高于买入区 ${nf(d, 1)}%`, tone: d <= 3 ? 'ok' : 'warn', d };
}
const buyRange = b => `${f2(b.lo)} – ${f2(b.hi)}`;
const stopPct = b => (ok(b.stop_pct) ? b.stop_pct : 6);
function cardBuy(q) {
  if (!q || !('buy' in q)) return ''; // 旧缓存里的报价还没有这项，等刷新
  const v = buyInfo(q);
  if (!v) return `<div class="c-buy"><span>建议买入价 <b>数据不足</b></span></div>`;
  return `<div class="c-buy" title="${esc(BUY_RULE)}"><span>建议买入价 <b class="mono">${buyRange(v.b)}</b></span><span class="tg ${v.tone}">${v.txt}</span><span>止损 <b class="mono">${f2(v.b.stop)}</b></span></div>`;
}
function drawBuy() {
  const el = $('#buy'); if (!el || !CUR?.sym) return;
  const q = Q[CUR.sym];
  if (!q || !('buy' in q)) { el.hidden = true; return; }
  el.hidden = false;
  const v = buyInfo(q);
  if (!v) { setHtml(el, `<h3>建议买入价</h3><div class="by-r">数据不足</div><p class="fine">${BUY_LACK}</p>`); return; }
  const { b } = v, px = q.price;
  const mn = Math.min(b.stop, b.lo, px), mx = Math.max(b.hi, px), pad = Math.max((mx - mn) * 0.14, px * 0.02);
  const loP = mn - pad, hiP = mx + pad, at = x => clamp((x - loP) / (hiP - loP || 1) * 100);
  const zL = at(b.lo), zW = Math.max(3, at(b.hi) - zL), stX = at(b.stop), pxX = at(px);
  const buf = (px / b.stop - 1) * 100;
  const msg = px < b.stop ? `现价低于止损参考 ${nf((1 - px / b.stop) * 100, 1)}%，走势偏弱，请多看几眼风险。`
    : px < b.lo ? `现价略低于区间下沿，距止损参考还有 ${nf(buf, 1)}% 空间。`
    : v.d === 0 ? `现价正好落在参考区间内，距止损参考还有 ${nf(buf, 1)}% 缓冲空间。`
    : `现价高于参考区间上沿 ${nf(v.d, 1)}%，可结合下方走势图观察回调节奏。`;
  setHtml(el, `<h3>建议买入价<span class="tg ${v.tone}">${v.txt}</span></h3>
    <div class="by-r mono">${buyRange(b)}<small>美元</small></div>
    <div class="by-scale" aria-label="现价与参考区间相对位置">
      <div class="by-track"><span class="by-zone" style="left:${zL.toFixed(1)}%;width:${zW.toFixed(1)}%"></span><i class="by-stop" style="left:${stX.toFixed(1)}%" title="止损参考 ${f2(b.stop)}"></i><em class="by-now" style="left:${pxX.toFixed(1)}%" title="现价 ${f2(px)}"></em></div>
      <div class="by-cap mono"><span>止损 ${f2(b.stop)}</span><span>参考区 ${buyRange(b)}</span><span>现价 <b>${f2(px)}</b></span></div>
      <p class="by-msg">${msg}</p>
    </div>
    <div class="by-g"><div><span>止损价</span><b class="mono">${f2(b.stop)}</b><i>比买入区下沿低 ${stopPct(b)}%</i></div><div><span>50 日均线</span><b class="mono">${f2(b.ma50)}</b></div><div><span>20 日最低</span><b class="mono">${f2(b.low20)}</b></div></div>
    <p class="fine">${BUY_RULE}</p>`);
}

function cardActs(w) {
  const s = esc(w.sym);
  return EDIT ? `<div class="cedit"><button type="button" class="ghost" data-act="more" data-sym="${s}">改分组</button><button type="button" class="ghost danger" data-act="del" data-sym="${s}">删除</button></div>` : '';
}
function card(w, loading) {
  const q = Q[w.sym], s = esc(w.sym);
  const more = `<button class="icon more" data-act="more" data-sym="${s}" aria-label="${s}：移动分组或删除">${ICON.more}</button>`;
  const pill = ui.group === '全部' ? `<span class="pill">${esc(w.group)}</span>` : '';
  const go = EDIT ? '' : ` data-go="#/s/${enc(w.sym)}" role="link" tabindex="0" aria-label="${s} 详情"`;
  const inner = !q
    ? `<div class="c-top"><div class="c-id"><b class="sym">${s}</b>${pill}
    ${loading ? `<div class="skl" style="margin-top:8px">${sk('60%', 13)}${sk('100%', 44)}</div>` : '<div class="na">暂时取不到行情</div>'}</div>${more}</div>${cardActs(w)}`
    : `<div class="c-top"><div class="c-id"><div><b class="sym">${s}</b>${pill}</div>${q.name && q.name !== w.sym ? `<div class="nm">${esc(q.name)}</div>` : ''}</div>
      <div class="c-px"><div class="px mono" data-pk="c:${esc(q.sym)}">${f2(q.price)}</div>${ok(q.pct) ? `<div class="badge ${cls(q.pct)}">${sp(q.pct)}</div>` : ''}</div>${more}</div>
    ${STOCK[w.sym] ? `<p class="intro">${esc(STOCK[w.sym][1])}</p>` : ''}${spark(q.spark, 'g' + w.sym.replace(/[^A-Z0-9]/g, '_'))}${ok(q.m1) || ok(q.rsi) || ok(q.pos52) ? `<div class="c-meta">${[
      ok(q.m1) && `<span>近1月 <b class="mono ${cls(q.m1)}">${sp(q.m1)}</b></span>`,
      ok(q.rsi) && `<span>冷热度 <b class="mono ${heat(q.rsi)}">${nf(q.rsi, 0)}</b></span>`,
      ok(q.pos52) && `<span title="在 52 周最低到最高之间的 ${nf(q.pos52, 0)}% 位置">52周位置<i class="bar52"><em style="left:${clamp(q.pos52)}%"></em></i></span>`,
    ].filter(Boolean).join('')}</div>` : ''}${cardBuy(q)}${cardActs(w)}`;
  return `<div class="swrow" data-sym="${s}"><button type="button" class="swdel" data-act="del" data-sym="${s}" tabindex="-1" aria-hidden="true">删除</button><article class="box card"${go}>${inner}</article></div>`;
}

const TCOLS = [['sym', '代码'], ['price', '现价'], ['pct', '今天'], ['m1', '近1月'], ['rsi', '冷热度'], ['pos52', '52周位置'], ['buy', '建议买入价'], ['group', '分组'], ['act', '']];
function tblBuy(q) {
  if (q && 'buy' in q && !buyInfo(q)) return `<td class="bcell">数据不足</td>`;
  const v = buyInfo(q);
  return `<td class="mono bcell">${v ? `${buyRange(v.b)}<div class="tg ${v.tone}">${v.txt}</div><div class="bs">止损 ${f2(v.b.stop)}</div>` : ''}</td>`;
}
function table(list) {
  const [k, dir] = ui.sort;
  const val = w => k === 'sym' ? w.sym : k === 'group' ? w.group : k === 'buy' ? buyInfo(Q[w.sym])?.d : Q[w.sym]?.[k];
  const rows = [...list].sort((a, b) => {
    const x = val(a), y = val(b);
    if (x == null) return 1; if (y == null) return -1;
    return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir;
  });
  const o = (x, f) => ok(x) ? f(x) : '';
  return `<div class="box tw"><table><thead><tr>${TCOLS.map(([c, t]) =>
    c === 'act' ? '<th></th>' : `<th data-act="sort" data-v="${c}" class="${c === k ? 'on' : ''}" aria-sort="${c === k ? (dir > 0 ? 'ascending' : 'descending') : 'none'}">${t}${c === k ? (dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(w => {
      const q = Q[w.sym] || {};
      return `<tr ${EDIT ? '' : `data-go="#/s/${enc(w.sym)}" tabindex="0"`}><td><b>${esc(w.sym)}</b>${q.name ? `<div class="nm" style="max-width:130px">${esc(q.name)}</div>` : ''}</td>
        <td class="mono">${o(q.price, f2)}</td><td class="mono ${cls(q.pct)}">${o(q.pct, sp)}</td><td class="mono ${cls(q.m1)}">${o(q.m1, sp)}</td>
        <td class="mono ${heat(q.rsi)}">${o(q.rsi, x => nf(x, 0))}</td><td class="mono">${o(q.pos52, x => nf(x, 0) + '%')}</td>${tblBuy(q)}<td><span class="pill" style="margin:0">${esc(w.group)}</span></td>
        <td class="tact"><button type="button" class="icon more" data-act="more" data-sym="${esc(w.sym)}" aria-label="${esc(w.sym)}：移动分组或删除">${ICON.more}</button>${EDIT ? `<button type="button" class="small danger" data-act="del" data-sym="${esc(w.sym)}">删除</button>` : ''}</td></tr>`;
    }).join('')}</tbody></table></div><div class="note">点列头排序；左右滑动看更多列。冷热度 70 以上偏热、30 以下偏冷。建议买入价按 50 日均线和近 20 日低点算，仅供参考，不构成投资建议。</div>`;
}

// ---------- 个股详情（给非专业用户看的版本）----------
const TABS = [['daily', '日线'], ['ind', '技术指标'], ['cmp', '对比']];
const stat = ([k, v, s]) => `<div class="st"><div class="k">${k}</div><div class="v mono">${v}</div><div class="s">${s || '&nbsp;'}</div></div>`;
const SRNG = ['1天', '1月', '3月', '1年', '5年'];
const SDAYS = { '1月': 21, '3月': 63, '1年': 252 };
const INFO = {};
const MKT = [['QQQ', '纳指(QQQ)'], ['VOO', '标普500(VOO)']];

// 简易图序列：缓存键 ser:代码|1d / ser:代码|5y；1天 60 秒内、5年 1 小时内不再请求，最多用 5 天前的缓存先画
const SR = { '1天': '1d', '5年': '5y' }, serKey = (s, r) => `ser:${s}|${r}`;
function loadSeries(sym, r, priority, onData) {
  return swr(serKey(sym, r), () => api(`/api/series?s=${enc(sym)}&r=${r}`, priority === 'low' ? 1 : 2, priority),
    { fresh: r === '1d' ? 60e3 : 3600e3, maxAge: 5 * 864e5, onData });
}
async function loadInfo(sym) { // 失败或只拿到部分（云端被 Yahoo 拦）时，1 分钟后再试
  const c = cget('info:' + sym); if (c && !(INFO[sym]?._t > c.t)) INFO[sym] = { ...c.v, _t: c.t };
  const I = INFO[sym];
  if (!I || (I.partial && Date.now() - I._t > 60e3)) {
    try { INFO[sym] = { ...await swr('info:' + sym, () => api('/api/info?s=' + enc(sym))), _t: Date.now() }; }
    catch { INFO[sym] = { sym, partial: true, _t: Date.now() }; }
  }
  return INFO[sym];
}

// 从日线算出详情页要用的各项数字
function calcFacts(d) {
  const n = d.c.length, last = n - 1, px = d.c[last];
  const cut = new Date(d.d[last]); cut.setFullYear(cut.getFullYear() - 1);
  const cs = cut.toISOString().slice(0, 10);
  const yi = d.d.map((t, i) => i).filter(i => d.d[i] > cs);
  const hs = yi.map(i => d.h[i]).filter(ok), ls = yi.map(i => d.l[i]).filter(ok);
  const hi = hs.length ? Math.max(...hs) : null, lo = ls.length ? Math.min(...ls) : null;
  const rets = yi.map(i => d.pct[i]).filter(ok);
  const mean = rets.reduce((s, x) => s + x, 0) / (rets.length || 1);
  const sd = Math.sqrt(rets.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, rets.length - 1));
  const v20 = d.v.slice(-21, -1).filter(ok);
  const vavg = v20.reduce((s, x) => s + x, 0) / (v20.length || 1);
  const has52 = ok(hi) && ok(lo) && lo > 0 && ok(px);
  return {
    px, hi, lo, short: d.short, has52,
    m1: n > 22 && ok(d.c[last - 21]) ? (px / d.c[last - 21] - 1) * 100 : null,
    toHi: has52 ? (px / hi - 1) * 100 : null, fromLo: has52 ? (px / lo - 1) * 100 : null,
    pos: has52 ? (hi === lo ? 50 : clamp((px - lo) / (hi - lo) * 100)) : null,
    vol: rets.length > 20 ? sd * Math.sqrt(252) : null,
    rsi: ok(d.rsi[last]) ? d.rsi[last] : null, vr: vavg > 0 && ok(d.v[last]) ? d.v[last] / vavg : null,
  };
}
const arrow = x => x > 0 ? '▲' : x < 0 ? '▼' : '–';
const money = x => x >= 1e12 ? nf(x / 1e12, 2) + ' 万亿美元' : x >= 1e8 ? nf(x / 1e8, 0) + ' 亿美元' : nf(x / 1e6, 0) + ' 百万美元';
const posWord = p => p >= 85 ? '价格接近一年里的最高点' : p <= 15 ? '价格接近一年里的最低点' : p >= 60 ? '价格在一年区间的中上部' : p <= 40 ? '价格在一年区间的中下部' : '价格在一年区间的中间';

const heroTop = (px, chg, p) => `<div class="price mono"><span data-pk="hero">${f2(px)}</span><small>美元</small></div>
    <div class="chgrow ${cls(p)}"${ok(p) ? '' : ' hidden'}><span aria-hidden="true">${arrow(p)}</span><span class="mono">${sg(chg)}</span><span class="chip2 mono">${sp(p)}</span><span class="when">较上一交易日</span></div>`;
function heroHtml(d, F) {
  const i = d.c.length - 1;
  const v = [F.m1 != null && `近 1 个月${F.m1 >= 0 ? '涨' : '跌'}了 ${nf(Math.abs(F.m1), 1)}%`, F.pos != null && posWord(F.pos)].filter(Boolean);
  return `${heroTop(d.c[i], d.chg[i], d.pct[i])}
    <div class="hero-range" id="heroRange" hidden></div>
    ${v.length ? `<div class="verdict">${v.join('，')}。</div>` : ''}
    <div class="sub">最新交易日 ${esc(d.d[i])}（美股日期）· 更新于 ${sgt(d.ts)} 新加坡时间 · 免费延迟数据${d.stale ? ' · <span class="err-tx">拉取失败，显示旧缓存</span>' : ''}</div>`;
}

const skHero = `<div class="skl">${sk('170px', 48)}${sk('150px', 24)}${sk('85%', 16)}${sk('60%', 12)}</div>`;
const skSum = `<div class="skl">${sk('45%', 18)}${sk('100%', 15)}${sk('92%', 15)}${sk('96%', 15)}${sk('70%', 15)}</div>`;
const skMetrics = `<h3 class="sec">关键指标</h3><div class="mgrid">${sk('100%', 110, 16).replace('class="sk"', 'class="sk mc wide"')}${Array(4).fill(sk('100%', 104, 16)).join('')}</div>`;

async function detail(sym, tab) {
  const inW = ME.watchlist.some(w => w.sym === sym), s = esc(sym.replace('^', '')), mkts = MKT.filter(([m]) => m !== sym);
  shell('', `<div class="dbar"><button class="icon" data-act="back" aria-label="返回">${ICON.back}</button>
      <div class="t"><b class="sym">${s}</b><div class="nm" id="dname"></div></div>
      <button class="star shr" data-act="share" aria-label="分享 ${s} 的行情图片">${ICON.share}分享</button>
      <button class="star ${inW ? 'on' : ''}" data-act="star" data-sym="${esc(sym)}" aria-pressed="${inW}">${starLabel(inW)}</button></div>
    <div class="dtop"><div>
      <div id="hero" class="hero">${skHero}</div>
      <section class="box buybox" id="buy" hidden aria-label="建议买入价"></section>
      <section class="box panel" aria-label="价格走势">
        <div class="srange" role="group" aria-label="时间范围">${SRNG.map(r => `<button data-act="srng" data-v="${r}" class="${ui.srng === r ? 'on' : ''}" aria-pressed="${ui.srng === r}">${r}</button>`).join('')}</div>
        <div class="rhead" id="rhead">${HINT}</div>
        <div class="cwrap" id="cwrap"><div class="chart simple" id="schart"></div><i class="sk cover" id="csk"><svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 72 C30 62 50 82 80 56 S130 42 160 52 S210 22 240 36 S280 16 300 26 V100 H0Z"/></svg><span>正在加载走势…</span></i>
          <span class="hld" id="hiD" hidden></span><span class="hl" id="hiL" hidden></span><span class="hld" id="loD" hidden></span><span class="hl" id="loL" hidden></span>
          <div class="ctip" id="ctip" hidden aria-hidden="true"></div>
          <button class="sreset" id="sreset" data-act="sreset" hidden aria-label="重置缩放，显示整个区间">重置</button></div>
        <div class="rsum" id="rsum">${sk('55%', 20)}</div>
        ${mkts.length ? `<div class="scmp"><button class="chip cmpb" id="scmpb" data-act="scmp" aria-pressed="false" aria-label="对比大盘"><i class="sw" aria-hidden="true"></i>对比大盘</button>
          <div class="seg2" id="smkt" role="group" aria-label="选择大盘" hidden>${mkts.map(([m, nm], k) => `<button data-act="smkt" data-v="${m}" class="${k ? '' : 'on'}" aria-pressed="${!k}">${nm}</button>`).join('')}</div></div>` : ''}
        <div class="note" id="snote"></div>
      </section></div>
      <div class="dside">
        <section class="box co" id="co" hidden aria-label="公司简介"></section>
        <section class="box news ld" id="news" aria-label="最近相关新闻" aria-busy="true"><div class="skl">${sk('40%', 18)}${sk('100%', 15)}${sk('70%', 12)}${sk('92%', 15)}${sk('60%', 12)}</div></section>
        <section class="sumcard" id="sum">${skSum}</section></div></div>
    <section id="metrics">${skMetrics}</section>
    <button class="protog" data-act="pro" aria-expanded="false" aria-controls="pro">${ICON.chart}<span class="tx"><b>专业图表</b><span>K 线、均线、成交量、日线表、技术指标、对比</span></span>${ICON.chev}</button>
    <div id="pro" hidden>
      <div class="seg scroll" role="group" aria-label="专业图表时间范围">${Object.keys(RANGES).map(r => `<button data-act="rng" data-v="${r}" class="${ui.rng === r ? 'on' : ''}">${r}</button>`).join('')}</div>
      <div class="dgrid"><div class="box panel"><div class="legend mono" id="lg"></div><div class="chart" id="chart"></div>
        <div class="matog">${Object.entries(MA).map(([k, [t, c]]) => `<button data-act="ma" data-v="${k}" style="--c:var(${c})" class="${ui.mas.includes(k) ? 'on' : ''}" aria-pressed="${ui.mas.includes(k)}">${t}</button>`).join('')}</div></div>
        <div class="stats" id="stats"></div></div>
      <div class="tabs scroll">${TABS.map(([k, t]) =>
        `<button data-act="tab" data-v="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div id="tab"></div>
    </div>`);
  const me = CUR = { sym, tab, cmp: defaultCmp(sym), autoPro: tab !== 'daily' || !!location.hash.split('/')[3], cmpOn: false, mkt: mkts[0]?.[0] };
  const live = () => CUR === me;
  loadAbout().then(() => live() && drawCo(), () => {}); // 中文简介 + 官网域名：有缓存同步就有，24 小时才重新拿一次
  loadNews(me, live);
  const cached = cachedHist(sym); // 同时把缓存里的详情拆进 Q/H/INFO：命中就同步画出整页
  me.skel = !cached; // 没缓存：数据到了用淡入，不闪
  if (cached) paint(me, cached);
  else {
    const nm = (SECT || cget('sectors', Infinity)?.v)?.sectors?.flatMap(x => x.list).find(x => x.s === sym)?.n; // 名称：名单里自带，立刻显示
    if (nm) $('#dname').textContent = nm;
    if (Q[sym]) quickHero(me, Q[sym]); // 列表里已有报价：先出名称/大价格/涨跌，其余骨架
    else setTimeout(() => live() && !me.d && fetchQ([sym]).then(l => live() && !me.d && l[0] && quickHero(me, l[0])).catch(() => {}), 700); // 详情 0.7 秒还没回来，才补要一条轻量报价（同时发会和详情抢服务器 CPU）
    // 超过 3 秒：温和提示服务器在醒，带已等秒数
    me.wk = setTimeout(() => {
      if (!live() || me.d) return;
      const t0 = Date.now() - 3000, tick = () => { const el = $('#rsum'); if (!live() || me.d || !el) return clearInterval(me.wi); el.innerHTML = `<span class="wakeline">服务器刚醒来，正在取数据…已等 ${Math.round((Date.now() - t0) / 1000)} 秒，马上好</span>`; };
      tick(); me.wi = setInterval(tick, 1000);
    }, 3000);
  }
  const fail = err => {
    if (!live() || me.d) return; // 已经画了缓存：只在顶栏提示，不清页面
    clearTimeout(me.wk); clearInterval(me.wi);
    setHtml($('#hero'), errBox(err)); $('#rsum').innerHTML = ''; $('#sum').hidden = true; $('#metrics').innerHTML = '';
  };
  getDetail(sym, { live, track: true, onData: (e, m) => {
    if (m.stale) return; // 缓存上面已经画过
    const d = e.hist && validH(H[sym]);
    if (!d) return fail(new Error('找不到该代码的日线数据'));
    const o = me.d, same = o && o.d.at(-1) === d.d.at(-1) && o.c.at(-1) === d.c.at(-1) && o.c.length === d.c.length;
    later(me, () => live() && paint(me, d, !same, !!o)); // 数据没变就不重画图；变了也保留用户的缩放
  } }).catch(async err => {
    if (!live()) return;
    if (!err.status || err.status === 429) return fail(err);
    // /api/detail 不可用（旧后端等）：退回分步请求，三项并行
    const side = Promise.allSettled([loadInfo(sym), loadQuotes(MKT.map(m => m[0]).filter(s => s !== sym))]);
    try { const d = await loadHist(sym, true); if (live()) { upd('ok', Date.now()); later(me, () => live() && paint(me, d, true, !!me.d)); } }
    catch (e2) { fail(e2); }
    side.then(() => live() && me.d && (drawSummary(), drawMetrics(), drawCo(), drawBuy()));
  });
}
// 用户正在看十字线时，后台刷新回来的数据先存着，松手再画（不打断手势、不跳）
const later = (me, f) => { if (me.hv) me.pend = f; else f(); };
function quickHero(me, q) {
  $('#dname').textContent = q.name && q.name !== me.sym ? q.name : '';
  setHtml($('#hero'), `${heroTop(q.price, q.chg, q.pct)}<div class="skl" style="margin-top:8px">${sk('85%', 16)}${sk('60%', 12)}</div>`);
}
const starLabel = on => `${ICON.star(on)}${on ? '已自选' : '加自选'}`;

function paint(me, d, chart = true, keep = false) {
  if (CUR !== me) return;
  if (me.skel) { me.skel = false; clearTimeout(me.wk); clearInterval(me.wi); for (const e of ['#hero', '#sum', '#metrics', '#rsum']) { const el = $(e); if (el) { el.classList.remove('rise'); void el.offsetWidth; el.classList.add('rise'); } } }
  me.d = d; me.F = calcFacts(d);
  $('#dname').textContent = d.name && d.name !== me.sym ? d.name : '';
  setHtml($('#hero'), heroHtml(d, me.F));
  drawSummary(); drawMetrics(); drawCo(); drawBuy();
  if (!chart) return;
  drawSimple(keep).then(() => { // 首图画完后排进预取队列最前：低优先预取 1天分时，点“1天”更快
    if (me.pre1d || CUR !== me) return;
    me.pre1d = true;
    pq(serTask(me.sym, '1d'), true);
  });
  if (me.autoPro) { me.autoPro = false; if ($('#pro').hidden) ACT.pro(); } // 链接里指定了专业页签就直接展开
  else if (!$('#pro').hidden) drawAll();
}

// ---------- 公司卡片：logo（Google favicon 服务，交给浏览器缓存）+ 名称 + 中文简介；没有简介（ETF/指数）整张不显示 ----------
let ABOUT = null; // static/about.json：{代码: {d: 官网域名, z: 中文简介}}
const loadAbout = () => swr('about', () => api('/about.json'), { fresh: 864e5, maxAge: Infinity, onData: v => { if (v && typeof v === 'object') ABOUT = v; } });
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const hue = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 360; }; // 按代码稳定取色
const avatar = s => `<span class="co-av" style="background:hsl(${hue(s)} 50% 30%)" aria-hidden="true">${esc(s.replace('^', '')[0] || '?')}</span>`; // 白字对比度 ≥4.5
function drawCo() {
  const el = $('#co'); if (!el || !CUR?.sym) return;
  const { sym } = CUR, A = ABOUT?.[sym], I = INFO[sym] || {}, str = x => typeof x === 'string' && x.trim() ? x.trim() : '';
  const z = str(A?.z) ? esc(A.z) : str(I.summary) ? `<i>英文简介：</i><span lang="en">${esc(I.summary)}</span>` : '';
  el.hidden = !z;
  if (!z) return;
  const dm = [str(A?.d), host(I.website)].find(x => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(x));
  setHtml(el, `${dm ? `<img class="co-logo" src="https://www.google.com/s2/favicons?domain=${enc(dm)}&amp;sz=128" width="48" height="48" loading="lazy" referrerpolicy="no-referrer" alt="" data-av="${esc(sym)}">` : avatar(sym)}
    <div class="co-t"><b>${esc(CUR.d?.name || Q[sym]?.name || sym.replace('^', ''))}</b><p>${z}</p></div>`);
}
// logo 加载失败，或只拿到默认的 16px 地球图标 → 换首字母头像（load/error 不冒泡，用捕获）
const noLogo = e => { const t = e.target; if (t?.classList?.contains('co-logo') && (e.type === 'error' || t.naturalWidth < 32)) t.outerHTML = avatar(t.dataset.av || '?'); };
document.addEventListener('error', noLogo, true);
document.addEventListener('load', noLogo, true);

// ---------- 最近相关新闻：只在打开详情页时请求 1 次（不进后台预取），缓存 15 分钟；失败或为空整节隐藏 ----------
function loadNews(me, live) {
  const go = () => swr('news:' + me.sym, () => api('/api/news?s=' + enc(me.sym), 1), { fresh: 15 * 60e3, maxAge: 6 * 3600e3, live, onData: v => drawNews(me, v) })
    .catch(() => { const el = $('#news'); if (live() && el?.classList.contains('ld')) el.hidden = true; }); // 已显示缓存就留着
  if (cget('news:' + me.sym, 6 * 3600e3)) return go(); // 有缓存：立刻显示（并按需后台更新）
  let n = 0; const w = () => { if (!live()) return; if (me.d || ++n > 20) return go(); setTimeout(w, 200); }; w(); // 没缓存：等主内容画完再要新闻，不和详情抢服务器
}
function drawNews(me, v) {
  const el = $('#news'); if (!el || CUR !== me) return;
  const L = (Array.isArray(v) ? v : []).filter(n => typeof n?.t === 'string' && n.t && /^https:\/\//.test(n.u || '')).slice(0, 2);
  el.classList.remove('ld'); el.removeAttribute('aria-busy');
  el.hidden = !L.length;
  setHtml(el, L.length ? `<h3>最近相关新闻</h3><ul>${L.map(n => {
    const t = Date.parse(n.ts), meta = [typeof n.p === 'string' && n.p ? esc(n.p) : '', ok(t) ? ago(t) || '刚刚' : ''].filter(Boolean).join(' · ');
    return `<li><a href="${esc(n.u)}" target="_blank" rel="noopener noreferrer" lang="en">${esc(n.t)}</a>${meta ? `<span>${meta}</span>` : ''}</li>`;
  }).join('')}</ul><p class="fine">新闻来自 Yahoo Finance，仅供了解背景，不一定是涨跌的原因</p>` : '');
}

// ---------- 分享卡片：canvas 画 1080×1350 PNG（固定深色版），能分享文件就调系统分享，否则下载 ----------
const SANS = '-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC","Microsoft YaHei",system-ui,sans-serif';
const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';
function shareCard(me) {
  const W = 1080, HT = 1350, X0 = 72, X1 = W - 72, el = document.createElement('canvas');
  el.width = W; el.height = HT;
  const g = el.getContext('2d'), d = me.d, i = d.c.length - 1, [U, D] = colors('dark');
  const txt = (s, x, y, font, color, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); return g.measureText(s).width; };
  const fit = (s, font, w) => { g.font = font; if (g.measureText(s).width <= w) return s; while (s.length > 1 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };
  // 背景：品牌墨绿 → 近黑，左上角一团竹绿微光
  const bg = g.createLinearGradient(0, 0, W * 0.4, HT);
  bg.addColorStop(0, '#17271f'); bg.addColorStop(0.5, '#0e1612'); bg.addColorStop(1, '#0a0f0d');
  g.fillStyle = bg; g.fillRect(0, 0, W, HT);
  const glow = g.createRadialGradient(W * 0.1, 0, 0, W * 0.1, 0, 760); glow.addColorStop(0, 'rgba(127,208,166,.22)'); glow.addColorStop(1, 'rgba(127,208,166,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, HT);
  // 顶部：smartpanda 品牌熊猫（与顶栏、favicon 同一个 SVG 路径）放在浅色圆角底上 + Panda 看盘 + 新加坡时间
  const T = 76, TX = X0, TY = 52, pd = document.querySelector('#pandamark path')?.getAttribute('d');
  g.beginPath(); g.roundRect ? g.roundRect(TX, TY, T, T, 22) : g.rect(TX, TY, T, T); g.fillStyle = '#fbfbf9'; g.fill();
  if (pd) { g.save(); g.translate(TX + T / 2, TY + T / 2); const k = 0.95 * T / 512; g.scale(k, k); g.translate(-237, -235); /* 与 smartpanda.sg favicon 同一套中心/缩放 */ g.fillStyle = '#0c0f13'; g.fill(new Path2D(pd), 'evenodd'); g.restore(); }
  const C = (x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); };
  const lx = X0 + T + 20, lw = txt('Panda ', lx, 106, `700 44px ${SANS}`, '#f5f8f6'); // 基线 = 图标中心 y(90) + 字高一半
  txt('看盘', lx + lw, 106, `600 44px ${SANS}`, '#7fd0a6');
  const now = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Singapore', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  txt(`${now} 新加坡时间`, X1, 100, `400 26px ${SANS}`, '#9aa9a1', 'right');
  // 代码 + 公司名
  const sym = me.sym.replace('^', ''), name = d.name && d.name !== me.sym ? d.name : '';
  txt(fit(sym, `800 104px ${SANS}`, X1 - X0), X0, 300, `800 104px ${SANS}`, '#f5f8f6');
  if (name) txt(fit(name, `400 38px ${SANS}`, X1 - X0), X0, 362, `400 38px ${SANS}`, '#a9b8b0');
  // 大号现价 + 当日涨跌
  const pw = txt(f2(d.c[i]), X0, 540, `700 176px ${SANS}`, '#f5f8f6');
  txt('美元', X0 + pw + 16, 540, `500 36px ${SANS}`, '#9aa9a1');
  const p = d.pct[i];
  if (ok(p)) {
    const w1 = txt(`${arrow(p)} ${sg(d.chg[i])}  ${sp(p)}`, X0, 628, `700 52px ${SANS}`, p >= 0 ? U : D);
    txt('较上一交易日', X0 + w1 + 20, 626, `400 30px ${SANS}`, '#9aa9a1');
  }
  // 当前所选区间的迷你面积走势（简易图已有的数据；还没画出来就用近 1 个月日线）
  let S = me.sv?.t?.length > 1 ? me.sv : null, lbl;
  if (S) lbl = S.intraday ? (S.day === etToday() ? '今天' : `最近交易日 ${S.day.slice(5)}`) : RLABEL[me.sr] || '';
  else { const a = Math.max(0, d.c.length - 22), q = pack(d.d.slice(a).map(toTs), d.c.slice(a)); S = { ...q, base: q.p[0] }; lbl = RLABEL['1月']; }
  const P = S.p, base = S.base, n = P.length;
  if (n > 1 && ok(base) && base > 0) {
    const rc = (P.at(-1) / base - 1) * 100, col = rc >= 0 ? U : D;
    const w2 = txt(lbl, X0, 736, `500 34px ${SANS}`, '#c6d2cb');
    txt(`${arrow(rc)} ${sp(rc)}`, X0 + w2 + 20, 738, `700 42px ${SANS}`, col);
    const top = 790, bot = 1130, lo = Math.min(base, ...P), hi = Math.max(base, ...P), k = hi - lo || 1;
    const d0 = S.intraday ? S.t[0] - S.t[0] % 86400 + 34200 : 0; // 1天按 9:30–16:00 铺横轴
    const xs = P.map((_, j) => X0 + (S.intraday ? Math.min(1, Math.max(0, (S.t[j] - d0) / 23400)) : j / (n - 1)) * (X1 - X0));
    const ys = P.map(v => bot - (v - lo) / k * (bot - top));
    const fill = g.createLinearGradient(0, top, 0, bot); fill.addColorStop(0, col + '59'); fill.addColorStop(1, col + '00');
    g.beginPath(); g.moveTo(xs[0], bot); xs.forEach((x, j) => g.lineTo(x, ys[j])); g.lineTo(xs.at(-1), bot); g.closePath(); g.fillStyle = fill; g.fill();
    const by = bot - (base - lo) / k * (bot - top);
    g.setLineDash([10, 10]); g.beginPath(); g.moveTo(X0, by); g.lineTo(X1, by); g.strokeStyle = '#6a7871'; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
    g.beginPath(); xs.forEach((x, j) => j ? g.lineTo(x, ys[j]) : g.moveTo(x, ys[j])); g.strokeStyle = col; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke();
    C(xs.at(-1), ys.at(-1), 12, '#0a0f0d'); C(xs.at(-1), ys.at(-1), 8, col);
  }
  // 底部
  g.fillStyle = 'rgba(205,230,217,.14)'; g.fillRect(X0, 1196, X1 - X0, 2);
  txt('stock.smartpanda.sg', X0, 1258, `700 36px ${SANS}`, '#c6d2cb');
  txt('仅供参考，不构成投资建议', X1, 1256, `400 26px ${SANS}`, '#9aa9a1', 'right');
  txt(`免费延迟数据 · 最新交易日 ${d.d[i]}（美股日期）`, X0, 1306, `400 24px ${SANS}`, '#9aa9a1');
  return new Promise((res, rej) => el.toBlob(b => b ? res(b) : rej(new Error('toBlob')), 'image/png'));
}
const save = (blob, name) => { // 触发下载
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// 估值/风险标签：[文字, 样式]
const TG = { low: ['偏低', 'low'], ok: ['正常', 'good'], hi: ['偏高', 'warn'], good: ['好', 'good'], mid: ['一般', 'ok'], bad: ['差', 'bad'] };
const band = (x, a, b) => x < a ? TG.low : x > b ? TG.hi : TG.ok;

const marketCompare = (F, sym) => MKT.filter(([s]) => s !== sym && ok(Q[s]?.m1)).map(([s, nm]) => ({ s, nm, m1: Q[s].m1, diff: F.m1 - Q[s].m1 }));

function stockTraits(F, I) {
  const ts = [];
  if (I.quoteType === 'ETF') ts.push(['指数基金 ETF', 'ok']);
  else if (ok(I.marketCap) && I.marketCap > 0) ts.push(I.marketCap >= 2e11 ? ['超大盘龙头', 'ok'] : I.marketCap >= 1e10 ? ['大公司', 'ok'] : ['中小盘', 'ok']);
  if (F.vol != null) ts.push(F.vol < 25 ? ['走势较平稳', 'good'] : F.vol < 45 ? ['起伏中等', 'ok'] : ['起伏剧烈', 'warn']);
  if (F.pos != null && F.pos <= 25) ts.push(['接近一年低位', 'low']);
  else if (F.pos != null && F.pos >= 80) ts.push(['接近一年高位', 'warn']);
  else if (F.rsi != null && F.rsi > 70) ts.push(['短期偏热', 'warn']);
  else if (F.rsi != null && F.rsi < 30) ts.push(['短期偏冷', 'low']);
  if (ok(I.dividendYield) && I.dividendYield >= 1.5) ts.push(['有稳定分红', 'good']);
  else if (ok(I.trailingPE) && I.trailingPE > 0) ts.push(I.trailingPE < 15 ? ['估值偏低', 'low'] : I.trailingPE > 35 ? ['估值偏高', 'warn'] : ['估值适中', 'good']);
  return ts.slice(0, 4);
}

function drawSummary() {
  const el = $('#sum'); if (!el || !CUR?.d) return;
  const { d, sym, F } = CUR, i = d.c.length - 1, p = d.pct[i], I = INFO[sym] || {};
  const go = x => x >= 0 ? '涨' : '跌';
  const lines = [];
  if (ok(p)) lines.push(`<li><b>今天</b>${go(p)}了 <b class="${cls(p)}">${nf(Math.abs(p))}%</b>。</li>`);
  if (F.m1 != null) {
    const mk = marketCompare(F, sym);
    let cmp = '';
    if (mk.length) {
      const beat = mk.filter(m => m.diff > 1), lose = mk.filter(m => m.diff < -1);
      const names = mk.map(m => `${m.nm} ${go(m.m1)}${nf(Math.abs(m.m1), 1)}%`).join('、');
      cmp = beat.length === mk.length ? `，比大盘强（${names}）` : lose.length === mk.length ? `，比大盘弱（${names}）`
        : beat.length || lose.length ? `，和大盘各有胜负（${names}）` : `，和大盘差不多（${names}）`;
    }
    lines.push(`<li><b>近 1 个月</b>${go(F.m1)}了 <b class="${cls(F.m1)}">${nf(Math.abs(F.m1), 1)}%</b>${cmp}。</li>`);
  }
  if (F.has52) lines.push(`<li><b>一年高低</b>${F.toHi > -1 ? '现价就在一年里的最高点附近' : `离一年里的最高点还差 <b>${nf(Math.abs(F.toHi), 1)}%</b>`}，比最低点高 ${nf(F.fromLo, 0)}%。${F.short ? '（上市不足一年，按已有数据算）' : ''}</li>`);
  if (F.vol != null) {
    const w = F.vol < 25 ? '起伏比较小，走势相对平稳' : F.vol < 45 ? '起伏中等' : '起伏很大，涨跌都比较剧烈';
    lines.push(`<li><b>起伏</b>过去一年价格大约上下波动 ${nf(F.vol, 0)}%，${w}。</li>`);
  }
  if (ok(I.trailingPE) && I.trailingPE > 0) {
    lines.push(`<li><b>贵不贵</b>按利润算，股价是每股年利润的 ${nf(I.trailingPE, 1)} 倍（市盈率），在常见范围里算${band(I.trailingPE, 15, 30)[0]}。</li>`);
  } else if (I.quoteType === 'EQUITY' && I.trailingPE === null && !I.partial) {
    lines.push(`<li><b>贵不贵</b>目前算不出市盈率（通常是公司还没盈利）。</li>`);
  }
  const traits = stockTraits(F, I);
  el.hidden = false;
  setHtml(el, `<h3>一句话看懂 ${esc(sym.replace('^', ''))}</h3>${traits.length ? `<div class="traits" aria-label="股票性格画像">${traits.map(([t, c]) => `<span class="tg ${c}">${t}</span>`).join('')}</div>` : ''}<ul>${lines.slice(0, 5).join('')}</ul><div class="fine">根据公开行情自动整理，只是帮你读数据。</div>`);
}

function metricCard({ k, v, tag, why, wide, extra }) {
  return `<button type="button" class="box mc ${wide ? 'wide' : ''}" data-act="mx" aria-expanded="false"><span class="mh"><span class="mk2">${k}</span>${tag ? `<span class="tg ${tag[1]}">${tag[0]}</span>` : ''}</span>
    <span class="mv mono">${v}</span>${extra || ''}<span class="mw">${why}</span></button>`;
}

// 只渲染有值的指标；云端拿不到基本面时只剩从行情算出来的几项
function drawMetrics() {
  const el = $('#metrics'); if (!el || !CUR?.d) return;
  const { sym, F } = CUR, I = INFO[sym] || {}, ms = [];
  if (F.has52) ms.push({ k: '一年价格区间（52 周）', v: `在区间的 ${nf(F.pos, 0)}% 位置`, tag: F.pos < 25 ? TG.low : F.pos > 75 ? TG.hi : TG.ok, wide: true,
    extra: `<span class="rbar"><span class="rb-track"><em style="left:${F.pos}%"></em></span>
      <span class="rb-l mono"><span>最低 ${f2(F.lo)}</span><span>现价 ${f2(F.px)}</span><span>最高 ${f2(F.hi)}</span></span></span>`,
    why: `过去一年的最低价到最高价。圆点越靠右，说明现在越接近一年里的高点${F.short ? '（上市不满一年，按已有数据算）' : ''}。` });
  if (ok(I.marketCap) && I.marketCap > 0) ms.push({ k: '公司规模（市值）', v: money(I.marketCap), tag: I.marketCap >= 2e11 ? ['超大公司', 'ok'] : I.marketCap >= 1e10 ? ['大公司', 'ok'] : ['中小公司', 'ok'],
    why: '公司整体值多少钱（股价 × 总股数）。越大通常越稳，但成长空间也小些。' });
  if (ok(I.trailingPE)) ms.push({ k: '贵不贵（市盈率）', v: I.trailingPE > 0 ? nf(I.trailingPE, 1) + ' 倍' : '亏损中', tag: I.trailingPE > 0 ? band(I.trailingPE, 15, 30) : TG.bad,
    why: '股价是每股一年利润的多少倍，可以理解成“按现在的利润，多少年能回本”。一般 15–30 倍算正常，越高越贵。' });
  if (ok(I.forwardPE) && I.forwardPE > 0) ms.push({ k: '按明年利润算（预期市盈率）', v: nf(I.forwardPE, 1) + ' 倍', tag: band(I.forwardPE, 15, 30),
    why: '用分析师预测的明年利润来算的“贵不贵”，更看重未来。' });
  if (F.vol != null) ms.push({ k: '价格起伏（波动率）', v: nf(F.vol, 0) + '%', tag: F.vol < 25 ? TG.low : F.vol > 45 ? TG.hi : TG.ok,
    why: '价格一年里上下晃动的幅度。越高越刺激也越吓人，拿着时心理压力更大。' });
  if (ok(I.beta)) ms.push({ k: '跟大盘的联动（Beta）', v: nf(I.beta, 2), tag: band(I.beta, 0.8, 1.3),
    why: `大盘涨跌 1%，它大约涨跌 ${nf(I.beta, 1)}%。大于 1 说明比大盘更激烈，小于 1 更温和。` });
  if (F.rsi != null) ms.push({ k: '冷热度（RSI）', v: nf(F.rsi, 0), tag: band(F.rsi, 30, 70),
    why: '0–100 的“温度计”：70 以上说明短期涨得猛、可能过热；30 以下说明跌得猛、可能过冷。' });
  if (ok(I.profitMargins)) ms.push({ k: '赚钱能力（利润率）', v: nf(I.profitMargins * 100, 1) + '%', tag: I.profitMargins > 0.2 ? TG.good : I.profitMargins >= 0.05 ? TG.mid : TG.bad,
    why: '每卖 100 元东西，最后能净赚多少。越高说明公司越会赚钱。' });
  if (ok(I.revenueGrowth)) ms.push({ k: '收入增长', v: sp(I.revenueGrowth * 100), tag: I.revenueGrowth > 0.15 ? TG.good : I.revenueGrowth >= 0 ? TG.mid : TG.bad,
    why: '最近一年收入比上年多了（或少了）多少，看公司是不是在长大。' });
  if (ok(I.dividendYield) && I.dividendYield > 0) ms.push({ k: '分红（股息率）', v: nf(I.dividendYield, 2) + '%', tag: I.dividendYield >= 3 ? TG.hi : I.dividendYield >= 1 ? TG.ok : TG.low,
    why: '每年分红相当于股价的百分之几，类似“拿着股票收的利息”。' });
  if (F.vr != null) ms.push({ k: '今天交易热度（成交量）', v: nf(F.vr, 1) + ' 倍', tag: F.vr > 1.5 ? TG.hi : F.vr < 0.6 ? TG.low : TG.ok,
    why: '今天成交量是最近 20 天平均的几倍。明显放大说明今天关注的人多。（盘中数据可能偏低）' });
  const mk = F.m1 != null ? marketCompare(F, sym) : [];
  if (mk.length) {
    const avg = mk.reduce((s, m) => s + m.diff, 0) / mk.length;
    ms.push({ k: '近 1 个月 vs 大盘', v: `<span class="${cls(F.m1)}">${sp(F.m1)}</span>`, tag: avg > 1 ? TG.good : avg < -1 ? TG.bad : TG.mid,
      why: `${mk.map(m => `${m.nm} ${sp(m.m1)}`).join('，')}。跑赢大盘说明最近比整体市场更强。` });
  }
  const loaded = !!INFO[sym], fundOk = loaded && !I.partial;
  setHtml(el, ms.length ? `<h3 class="sec">关键指标</h3><div class="mgrid">${ms.map(metricCard).join('')}</div>
    <div class="note">点卡片看完整解释。标签只是对照常见范围的参考（偏低 / 正常 / 偏高，或 好 / 一般 / 差），不是买卖建议。
    ${loaded && !fundOk && I.quoteType !== 'ETF' && I.quoteType !== 'INDEX' ? '部分财务数据暂时取不到，上面先显示根据价格算出来的指标。' : ''}</div>` : '');
}

// ---------- 简易走势图（面积图）：一页只建一次图和线，切范围/对比只 setData，不闪白 ----------
// 交互：鼠标悬停 = 图表库自带十字线；触摸由 bindTouch 自己处理（单指按住或横划出十字线、竖划照常翻页、双指缩放平移、双击复原）
const toTs = t => typeof t === 'number' ? t : Date.parse(t + 'T00:00:00Z') / 1000;
const RLABEL = { '1天': '今天', '1月': '近 1 个月', '3月': '近 3 个月', '1年': '近 1 年', '5年': '近 5 年' };
const LT = LC.LineType || { Simple: 0, Curved: 2 };
const MKC = () => cv('--mkc'); // 大盘对比线：灰蓝，和涨跌色区分开（随主题变深浅）
const PRICE = { type: 'price', precision: 2, minMove: 0.01 };
const PCT = { type: 'custom', minMove: 0.01, formatter: x => (x > 0 ? '+' : '') + x.toFixed(2) + '%' };
const etHM = t => new Date(t * 1000).toISOString().slice(11, 16); // 1天的时间戳本身就是美东墙钟时间（服务端按 UTC 存）
const isoD = t => new Date(t * 1000).toISOString().slice(0, 10);
const etToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const HOVER = matchMedia('(hover: hover) and (pointer: fine)').matches;
const HINT = HOVER ? '鼠标移到图上看每个时间点的价格 · 按住 Ctrl/⌘ 滚轮缩放 · 双击复原' : '手指按住图表左右拖动看价格 · 双指缩放 · 双击复原';

// 只保留有效点；Map(time→下标) 让十字线回调 O(1) 找点
function pack(ts, cs) {
  const t = [], p = [];
  ts.forEach((x, i) => { if (ok(x) && ok(cs[i]) && (!t.length || x > t.at(-1))) { t.push(x); p.push(cs[i]); } });
  return { t, p, idx: new Map(t.map((x, i) => [x, i])) };
}
function near(S, t) { // 查不到（空白占位、对比线独有的时间）就二分找最近的点
  const i = S.idx.get(t); if (i != null) return i;
  const a = S.t; let lo = 0, hi = a.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < t) lo = m + 1; else hi = m; }
  return lo > 0 && t - a[lo - 1] < a[lo] - t ? lo - 1 : lo;
}

function mainSeries(me, r, s) { // s：1天/5年的序列（缓存或新拿到的）；其余区间从日线截
  const d = me.d;
  if (r === '1天') {
    const S = pack((s.t || []).map(toTs), s.c || []);
    const day = s.day || (S.t.length ? isoD(S.t.at(-1)) : '');
    let base = s.prev;
    if (!ok(base)) { let i = d.d.length - 1; while (i >= 0 && !(d.d[i] < day && ok(d.c[i]))) i--; base = i >= 0 ? d.c[i] : S.p[0]; }
    return { ...S, base, intraday: true, day };
  }
  if (r === '5年') {
    const S = pack((s.t || []).map(toTs), s.c || []);
    return { ...S, base: S.p[0], short: S.t.length > 0 && S.t[0] > S.t.at(-1) - 4.9 * 365 * 86400 };
  }
  const a = Math.max(0, d.c.length - SDAYS[r]), S = pack(d.d.slice(a).map(toTs), d.c.slice(a));
  return { ...S, base: S.p[0], short: d.c.length < SDAYS[r] };
}
// 大盘：按本股区间的起止时间截取，起点同一天（1天用大盘自己的昨收）。有缓存先用缓存，后台顺手刷新
async function mktSeries(m, r, S) {
  let s;
  if (SR[r]) { const c = cget(serKey(m, SR[r])), p = loadSeries(m, SR[r]); s = c ? (p.catch(() => {}), c.v) : await p; }
  else { const h = cachedHist(m) || await loadHist(m); loadHist(m).catch(() => {}); s = { t: h.d, c: h.c }; }
  const ts = (s.t || []).map(toTs), t0 = S.t[0], t1 = S.t.at(-1), end = S.intraday ? t0 - t0 % 86400 + 86400 : t1 + 1;
  const keep = ts.map((_, i) => i).filter(i => ts[i] >= t0 && ts[i] < end);
  const M = pack(keep.map(i => ts[i]), keep.map(i => s.c[i]));
  if (!M.t.length) throw new Error('无数据');
  M.base = S.intraday && ok(s.prev) ? s.prev : M.p[0];
  return M;
}

async function drawSimple(keep) {
  const me = CUR; if (!me?.d || !$('#schart')) return;
  const r = ui.srng, tok = me.stok = (me.stok || 0) + 1, wrap = $('#cwrap');
  const live = () => CUR === me && tok === me.stok && ui.srng === r; // 快速连点只认最后一次
  let n = 0;
  const draw = s => drawS(me, r, s, keep || n++ > 0, live); // 第二次（新数据替换缓存）保留缩放
  const k = SR[r];
  if (!k) return draw(null);
  const sig = s => `${s?.t?.length}|${s?.t?.at(-1)}|${s?.c?.at(-1)}`;
  let shown = null;
  const p = loadSeries(me.sym, k, undefined, (s, m) => { // 有缓存同步先画；新数据变了才替换
    if (!live()) return;
    if (m.stale) { shown = sig(s); draw(s); } else if (sig(s) !== shown) later(me, () => live() && draw(s));
  });
  if (shown == null) wrap.classList.add('loading'); // 没缓存：旧图半透明 + 顶部细条，不清空成骨架
  try { await p; } catch (e) {
    if (live() && shown == null) { wrap.classList.remove('loading'); $('#rsum').innerHTML = `<span class="err-tx">${esc(e.message)}</span><button class="small" data-act="sretry">重试</button>`; }
  }
}
async function drawS(me, r, s, keep, live) {
  const my = me.dtok = (me.dtok || 0) + 1, cur = () => live() && my === me.dtok, wrap = $('#cwrap');
  const S = mainSeries(me, r, s); let M = null;
  if (me.cmpOn && S.t.length) {
    try { M = await mktSeries(me.mkt, r, S); } catch {
      if (!cur()) return;
      me.cmpOn = false; cmpBtn(me); toast('大盘数据暂时取不到，已关闭对比');
    }
    if (!cur()) return;
  }
  wrap.classList.remove('loading');
  if (!S.t.length || !ok(S.base) || S.base <= 0) {
    if (me.schart) { me.sser.setData([]); if (me.mser) { me.schart.removeSeries(me.mser); me.mser = null; } }
    me.sv = null; hover(me, null); placeHL(me);
    $('#rsum').innerHTML = `<span class="mute">${r === '1天' ? '暂时没有分时数据，可以先看 1月 的走势' : '这个时间段暂时没有数据'}</span>`;
    $('#snote').textContent = '';
    return;
  }
  const csk = $('#csk'); if (csk) { csk.classList.add('out'); setTimeout(() => csk.remove(), 260); } // 骨架淡出，不跳
  renderSimple(me, S, M, r, keep);
  if (!keep && !me.drew && !RM.matches) { me.drew = true; const c = $('#schart'); if (c) { c.classList.remove('drawin'); void c.offsetWidth; c.classList.add('drawin'); setTimeout(() => c.classList.remove('drawin'), 900); } } // 首次出现：从左到右画出来
}

function sChart(me) {
  if (me.schart) return me.schart;
  const el = $('#schart'), mobile = !matchMedia('(min-width: 768px)').matches;
  const c = me.schart = mkChart(el, {
    layout: { background: { color: 'transparent' }, fontFamily: 'ui-monospace,Menlo,monospace', fontSize: mobile ? 12 : 13, attributionLogo: false },
    grid: { vertLines: { visible: false } },
    rightPriceScale: { borderVisible: false, minimumWidth: mobile ? 56 : 64, scaleMargins: { top: 0.16, bottom: 0.14 } }, // 上下留白给“最高/最低”标签
    timeScale: { borderVisible: false, fixLeftEdge: true, fixRightEdge: true, lockVisibleTimeRangeOnResize: true, minBarSpacing: 0.1, // 5 年 ~1260 点也能整段放下
      tickMarkFormatter: t => me.sv?.intraday ? etHM(t) : null },
    crosshair: { mode: LC.CrosshairMode.Magnet, vertLine: { width: 1, style: LC.LineStyle.Solid, labelVisible: false }, horzLine: { visible: false, labelVisible: false } },
    // 图表库自己的手势只留鼠标拖动平移；滚轮/触摸都在 bindTouch 里处理，不拦页面滚动
    handleScroll: { mouseWheel: false, pressedMouseMove: true, horzTouchDrag: false, vertTouchDrag: false },
    handleScale: { mouseWheel: false, pinch: false, axisPressedMouseMove: false, axisDoubleClickReset: false },
    kineticScroll: { touch: false, mouse: false },
  });
  me.sser = c.addSeries(LC.AreaSeries, { lineWidth: 2.5, priceLineVisible: false, crosshairMarkerRadius: 5, crosshairMarkerBorderWidth: 2, priceFormat: PRICE });
  me.sline = me.sser.createPriceLine({ price: 0, lineStyle: LC.LineStyle.Dashed, lineWidth: 1, axisLabelVisible: true, title: '起点' });
  sTheme(me);
  me.mser = null;
  c.subscribeCrosshairMove(p => { // 鼠标；触摸时由 bindTouch 驱动，这里忽略
    if (me.touch) return;
    if (!p.point || p.time == null || !me.sv) return hover(me, null);
    hover(me, near(me.sv, p.time), p.point.x, p.point.y, false);
  });
  c.timeScale().subscribeVisibleLogicalRangeChange(r => { syncZoom(me, r); placeHL(me); });
  c.timeScale().subscribeSizeChange(() => placeHL(me)); // 旋转/窗口变化
  bindTouch(me, el);
  return c;
}

// 简易图里跟主题走的颜色：建图时和切换主题时都调用（applyOptions 是深合并）
function sTheme(me) {
  me.schart.applyOptions({ layout: { textColor: cv('--ct') }, grid: { horzLines: { color: cv('--cg') } }, crosshair: { vertLine: { color: cv('--cx') } } });
  me.sser.applyOptions({ crosshairMarkerBorderColor: cv('--card') });
  me.sline.applyOptions({ color: cv('--pl'), axisLabelColor: cv('--plb'), axisLabelTextColor: cv('--plt') });
}
// 切换主题（手动或系统跟随）：CSS 部分自动生效；涨跌色写回 html，图表重设颜色 / 重建
function retheme() {
  applyColors();
  const me = CUR; if (!me?.d) return; // 首页/板块页全是 CSS 变量，不用管
  if (me.schart) { sTheme(me); if (me.sv) renderSimple(me, me.sv, me.sv.M, me.sr, true); }
  if ($('#pro') && !$('#pro').hidden) drawAll();
}

function renderSimple(me, S, M, r, keep) {
  const z = keep && me.schart && $('#sreset') && !$('#sreset').hidden ? me.schart.timeScale().getVisibleLogicalRange() : null; // 后台刷新：用户缩放过就保留
  const c = sChart(me), [U, D] = colors(), last = S.p.at(-1), col = last >= S.base ? U : D, mkc = MKC();
  S.v = M ? S.p.map(x => (x / S.base - 1) * 100) : S.p; // 对比时换成相对起点的 %
  const data = S.t.map((t, i) => ({ time: t, value: S.v[i] }));
  if (S.intraday) { // 空白占位把横轴铺满 9:30–16:00（美东）
    const d0 = S.t[0] - S.t[0] % 86400;
    for (let t = d0 + 34200; t <= d0 + 57600; t += 300) if (!S.idx.has(t)) data.push({ time: t });
    data.sort((a, b) => a.time - b.time);
  }
  S.n = data.length;
  let hi = 0, lo = 0;
  S.p.forEach((x, i) => { if (x > S.p[hi]) hi = i; if (x < S.p[lo]) lo = i; });
  S.hiI = hi; S.loI = lo !== hi ? lo : null; S.M = M;
  me.sv = S; me.sr = r; me.hi = -1;
  me.sser.applyOptions({ lineColor: col, topColor: col + '55', bottomColor: col + '00', lineType: S.t.length <= 100 ? LT.Curved : LT.Simple, priceFormat: M ? PCT : PRICE });
  me.sser.setData(data);
  me.sline.applyOptions({ price: M ? 0 : S.base, title: S.intraday ? '昨收' : '起点' });
  if (M) {
    M.v = M.p.map(x => (x / M.base - 1) * 100);
    me.mser ??= c.addSeries(LC.LineSeries, { lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false, crosshairMarkerRadius: 4, priceFormat: PCT });
    me.mser.applyOptions({ color: mkc, crosshairMarkerBorderColor: cv('--card') });
    me.mser.setData(M.t.map((t, i) => ({ time: t, value: M.v[i] })));
  } else if (me.mser) { c.removeSeries(me.mser); me.mser = null; }
  c.applyOptions({ timeScale: { timeVisible: !!S.intraday, secondsVisible: false } });
  if (z) c.timeScale().setVisibleLogicalRange(z); else reset(me);
  placeHL(me);

  const mn = M ? MKT.find(x => x[0] === me.mkt)?.[1] || me.mkt : '', bl = S.intraday ? '昨收' : '起点';
  const tip = $('#ctip'), rows = M ? [['我的股票', col], [mn, mkc]] : [null];
  tip.innerHTML = `<div class="d"></div>${rows.map(x => `<div class="r">${x ? `<i style="background:${x[1]}"></i><span class="n">${esc(x[0])}</span>` : ''}<b class="v"></b><b class="c"></b></div>`).join('')}`;
  me.tipR = { d: tip.firstChild, r: [...tip.querySelectorAll('.r')].map(x => [x.querySelector('.v'), x.querySelector('.c')]) };

  const chg = (last / S.base - 1) * 100, mk = M ? (M.p.at(-1) / M.base - 1) * 100 : null;
  const lbl = S.intraday ? (S.day === etToday() ? '今天' : `最近交易日 ${S.day.slice(5)}`) : RLABEL[r];
  $('#rsum').innerHTML = `<span>${lbl}</span><b class="${cls(chg)}">${arrow(chg)} ${sp(chg)}</b><span class="mute mono">（${bl} ${f2(S.base)} → 现价 ${f2(last)}）</span>`
    + (M ? `<span class="mute">${esc(mn)} <b class="mk ${cls(mk)}">${sp(mk)}</b></span>` : '');
  if (!me.heroOn) showDefaultHeroRange(me);
  $('#rhead').innerHTML = M ? `<span class="slg"><i style="background:${col}"></i>我的股票 ${esc(me.sym.replace('^', ''))}</span><span class="slg"><i style="background:${mkc}"></i>${esc(mn)}</span>` : HINT;
  const notes = [S.intraday ? '时间为美东时间，虚线是昨收（上一交易日收盘价）。' : '虚线是区间起点的价格。'];
  if (S.intraday && S.day !== etToday()) notes.push(`现在不在交易时段，显示的是最近一个交易日（${S.day}）。`);
  if (S.short) notes.push('上市时间较短，按已有数据显示。');
  if (M) notes.push('对比时两条线都换算成“相对起点涨跌了百分之几”，方便看谁涨得多。');
  $('#snote').textContent = notes.join('');
}

function reset(me) { // 复原：整段区间 + 价格轴自动缩放
  if (!me.schart) return;
  me.schart.timeScale().fitContent();
  me.schart.priceScale('right').applyOptions({ autoScale: true });
}
function syncZoom(me, r) {
  const z = !!(r && me.sv && r.to - r.from < (me.sv.n - 1) * 0.95), b = $('#sreset');
  if (b && b.hidden === z) b.hidden = !z;
}
function zoomAt(me, x, f) { // f>1 放大；以 x 处为中心
  const ts = me.schart.timeScale(), r = ts.getVisibleLogicalRange(); if (!r || !me.sv) return;
  const W = ts.width() || 1, w0 = r.to - r.from, n = me.sv.n, w = Math.min(Math.max(w0 / f, Math.min(8, n)), n + 1);
  const from = r.from + x / W * w0 - x / W * w;
  ts.setVisibleLogicalRange({ from, to: from + w });
}

// 最高/最低：HTML 小标签，左右夹在图内，不会被裁掉
function placeHL(me) {
  if (me.hlraf) return;
  me.hlraf = requestAnimationFrame(() => requestAnimationFrame(() => { // ponytail: 等两帧让图表库先算完自动缩放再读坐标；偶发错位就改成在 rAF 里循环直到坐标稳定
    me.hlraf = 0;
    if (CUR !== me || !$('#hiL')) return;
    const S = me.sv, ts = me.schart?.timeScale(), W = ts?.width() || 0, H = me.schart?.paneSize().height || 0;
    for (const [k, i, top] of [['hi', S?.hiI, true], ['lo', S?.loI, false]]) {
      const L = $(`#${k}L`), Dt = $(`#${k}D`);
      const x = i == null || !ts ? null : ts.timeToCoordinate(S.t[i]), y = x == null ? null : me.sser.priceToCoordinate(S.v[i]);
      const show = x != null && y != null && x >= 0 && x <= W;
      L.hidden = Dt.hidden = !show;
      if (!show) continue;
      L.textContent = `${top ? '最高' : '最低'} ${f2(S.p[i])}`;
      const lw = L.offsetWidth, lh = L.offsetHeight, l = Math.max(2, Math.min(x - lw / 2, W - lw - 2));
      const t = Math.max(0, Math.min(top ? y - lh - 6 : y + 6, H - lh));
      L.style.transform = `translate(${l}px,${t}px)`;
      Dt.style.transform = `translate(${x}px,${y}px)`;
    }
  }));
}

// 十字线：回调里只记下标，rAF 合并成每帧一次 DOM 更新（只改文本节点）
function hover(me, i, x, y, touch) {
  me.hv = i == null ? null : { i, x, y, touch };
  if (!me.hraf) me.hraf = requestAnimationFrame(() => { me.hraf = 0; if (CUR === me) drawHover(me); });
}
function drawHover(me) {
  const tip = $('#ctip'), wrap = $('#cwrap'), S = me.sv, h = me.hv; if (!tip) return;
  if (!h || !S || h.i >= S.t.length) {
    if (!tip.hidden) { tip.hidden = true; wrap.classList.remove('hov'); }
    me.hi = -1; heroBack(me);
    if (me.pend) { const f = me.pend; me.pend = null; f(); } // 十字线期间到的新数据，松手再画
    return;
  }
  if (h.i !== me.hi) {
    const i = me.hi = h.i, R = me.tipR, t = S.t[i], px = S.p[i], pct = (px / S.base - 1) * 100;
    R.d.textContent = S.intraday ? `${etHM(t)}（美东）` : isoD(t);
    R.r[0][0].textContent = f2(px); R.r[0][1].textContent = sp(pct); R.r[0][1].className = 'c ' + cls(pct);
    if (S.M && R.r[1]) {
      const M = S.M, j = near(M, t), q = (M.p[j] / M.base - 1) * 100;
      R.r[1][0].textContent = f2(M.p[j]); R.r[1][1].textContent = sp(q); R.r[1][1].className = 'c ' + cls(q);
    }
    heroSet(me, px, px - S.base, pct, S.intraday ? `${etHM(t)} 美东 · 较昨收` : `${isoD(t)} · 较区间起点`);
  }
  if (tip.hidden) { tip.hidden = false; wrap.classList.add('hov'); }
  // 左右翻转、夹在图内；触摸时离手指远一点并放在图顶部，不被手指挡住
  const W = wrap.clientWidth, H = $('#schart').clientHeight, tw = tip.offsetWidth, th = tip.offsetHeight, g = h.touch ? 32 : 16;
  let l = h.x + g; if (l + tw > W - 4) l = h.x - g - tw;
  l = Math.max(4, Math.min(l, W - tw - 4));
  const top = h.touch ? 4 : Math.max(4, Math.min(h.y - th - 12, H - th - 4));
  tip.style.transform = `translate(${l}px,${top}px)`;
}
// 顶部大价格始终是今日涨跌（较上一交易日）。选中图表点或切换区间时，只在小字里标明区间变化。
function setHeroRange(text, pct) {
  const el = $('#heroRange'); if (!el) return;
  if (!text) { el.hidden = true; el.textContent = ''; el.className = 'hero-range'; return; }
  el.hidden = false;
  el.className = 'hero-range' + (ok(pct) && pct !== 0 ? ' ' + cls(pct) : '');
  el.innerHTML = text;
}
function heroSet(me, px, chg, pct, label) {
  me.heroOn = true;
  setHeroRange(`${esc(label)} · <b class="mono">${f2(px)}</b> <b class="mono">${sp(pct)}</b>`, pct);
}
function showDefaultHeroRange(me) {
  const S = me.sv, r = me.sr || ui.srng;
  if (!me.rangeTouched || !S || S.intraday) { setHeroRange(''); return; }
  const last = S.p.at(-1), pct = (last / S.base - 1) * 100, lbl = RLABEL[r] || r;
  setHeroRange(`${esc(lbl)} <b class="mono">${sp(pct)}</b>（较区间起点）`, pct);
}
function heroBack(me) {
  me.heroOn = false;
  showDefaultHeroRange(me);
}

// 触摸手势（touch-action:pan-y，见 CSS）：竖划先动 → 交给页面滚动；横划超过 8px 或按住 150ms → 十字线模式并阻止滚动；
// 双指 → 缩放 + 平移；快速点两下 → 复原。事件在捕获阶段截下，不再交给图表库，避免它和页面滚动抢手势。
function bindTouch(me, el) {
  let T = null, tap = 0;
  const dist = ts => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY) || 1;
  const track = x => {
    const S = me.sv; if (!S?.t.length || !me.schart) return;
    const ts = me.schart.timeScale(), t = ts.coordinateToTime(x);
    let i;
    if (t == null) { const l = ts.coordinateToLogical(x); i = l != null && l < 0 ? 0 : S.t.length - 1; } else i = near(S, t);
    if (i !== me.hv?.i) {
      me.schart.setCrosshairPosition(S.v[i], S.t[i], me.sser); // 竖线 + 圆点吸附到数据点
      const now = performance.now(); // 每换一个点轻震一下（iOS 不支持，自动忽略），最快 60ms 一次
      if (navigator.vibrate && navigator.userActivation?.hasBeenActive !== false && now - T.vib > 60) { T.vib = now; navigator.vibrate(5); }
    }
    hover(me, i, x, 0, true);
  };
  const begin = x => { T.mode = 'track'; me.touch = true; clearTimeout(T.timer); track(x); };
  const finish = () => {
    if (T) clearTimeout(T.timer);
    if (T?.mode === 'track') { me.schart?.clearCrosshairPosition(); hover(me, null); }
    me.touch = false;
  };
  el.addEventListener('touchstart', e => {
    e.stopPropagation();
    if (CUR !== me || !me.schart || !me.sv) return;
    const ts = e.touches, left = el.getBoundingClientRect().left;
    finish();
    if (ts.length === 2) {
      const sc = me.schart.timeScale(), r = sc.getVisibleLogicalRange(); if (!r) return void (T = null);
      const W = sc.width() || 1, m = (ts[0].clientX + ts[1].clientX) / 2 - left;
      T = { mode: 'pinch', left, r, W, d0: dist(ts), L0: r.from + m / W * (r.to - r.from) };
      return;
    }
    if (ts.length > 2) return void (T = { mode: 'none' });
    const cur = T = { mode: 'wait', left, x0: ts[0].clientX, y0: ts[0].clientY, at: e.timeStamp, vib: 0 };
    cur.timer = setTimeout(() => T === cur && cur.mode === 'wait' && begin(cur.x0 - left), 150);
  }, { capture: true, passive: true });
  el.addEventListener('touchmove', e => {
    e.stopPropagation();
    if (!T || CUR !== me || !me.schart) return;
    const ts = e.touches;
    if (T.mode === 'pinch') {
      if (ts.length < 2) return;
      if (e.cancelable) e.preventDefault();
      const w0 = T.r.to - T.r.from, n = me.sv?.n || w0, w = Math.min(Math.max(w0 * T.d0 / dist(ts), Math.min(8, n)), n + 1);
      const from = T.L0 - ((ts[0].clientX + ts[1].clientX) / 2 - T.left) / T.W * w; // 两指中点下的那根 K 线跟着手指走 = 平移
      me.schart.timeScale().setVisibleLogicalRange({ from, to: from + w });
      return;
    }
    const t = ts[0], dx = t.clientX - T.x0, dy = t.clientY - T.y0;
    if (T.mode === 'wait') {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { T.mode = 'scroll'; clearTimeout(T.timer); return; }
      if (Math.abs(dx) > 8) begin(t.clientX - T.left);
    } else if (T.mode === 'track') track(t.clientX - T.left);
    if (T.mode === 'track' && e.cancelable) e.preventDefault();
  }, { capture: true, passive: false });
  const up = e => {
    e.stopPropagation();
    if (!T) return;
    if (e.touches.length) { if (T.mode === 'pinch') T.mode = 'none'; return; } // 双指松开一指：这次手势到此为止
    const isTap = T.mode === 'wait' && e.timeStamp - T.at < 300;
    if (T.mode !== 'scroll' && e.cancelable) e.preventDefault(); // 阻止随后的模拟鼠标事件，否则十字线会留在图上
    finish(); T = null;
    if (isTap && e.type === 'touchend') { if (e.timeStamp - tap < 350) { tap = 0; reset(me); } else tap = e.timeStamp; }
  };
  el.addEventListener('touchend', up, { capture: true, passive: false });
  el.addEventListener('touchcancel', up, { capture: true, passive: false });
  el.addEventListener('wheel', e => { // 普通滚轮留给页面；按住 Ctrl/⌘（或触控板双指捏合）才缩放
    if (!(e.ctrlKey || e.metaKey) || !me.schart || !me.sv) return;
    e.preventDefault();
    zoomAt(me, e.clientX - el.getBoundingClientRect().left, Math.exp(-e.deltaY * 0.01));
  }, { passive: false });
  el.addEventListener('dblclick', () => reset(me));
}
function cmpBtn(me) {
  const b = $('#scmpb'), g = $('#smkt'); if (!b || !g) return;
  b.classList.toggle('on', me.cmpOn); b.setAttribute('aria-pressed', me.cmpOn);
  g.hidden = !me.cmpOn;
  g.querySelectorAll('button').forEach(x => { const y = x.dataset.v === me.mkt; x.classList.toggle('on', y); x.setAttribute('aria-pressed', y); });
}

function defaultCmp(sym) {
  return [...ME.watchlist.map(w => w.sym), ...MARKET].filter(s => s !== sym && s !== '^VIX')
    .filter((s, i, a) => a.indexOf(s) === i).slice(0, 2);
}

const span = () => { const n = CUR.d.c.length; return [Math.max(0, n - RANGES[ui.rng]), n]; };
function drawAll() { drawMain(); drawStats(); drawTab(); }

function mkChart(el, extra = {}) {
  const mobile = matchMedia('(max-width: 767px)').matches;
  const c = LC.createChart(el, {
    autoSize: true, // 内部 ResizeObserver：窗口缩放/旋转自动适配
    layout: { background: { color: 'transparent' }, textColor: cv('--mute'), fontFamily: 'ui-monospace,Menlo,monospace', fontSize: mobile ? 10 : 11,
      attributionLogo: false, panes: { separatorColor: cv('--line') } },
    grid: { vertLines: { color: cv('--cg') }, horzLines: { color: cv('--cg') } },
    rightPriceScale: { borderVisible: false, minimumWidth: mobile ? 48 : 64 },
    timeScale: { borderVisible: false, fixLeftEdge: true, fixRightEdge: true },
    crosshair: { mode: LC.CrosshairMode.Normal, vertLine: { labelBackgroundColor: cv('--cl') }, horzLine: { labelBackgroundColor: cv('--cl') } },
    handleScroll: { vertTouchDrag: false }, // 竖向滑动交给页面滚动，手指在图上也能翻页
    localization: { locale: 'zh-CN', dateFormat: 'yyyy-MM-dd' },
    ...extra,
  });
  charts.push(c);
  return c;
}
const drop = key => { if (CUR?.[key]) { CUR[key].remove(); charts = charts.filter(c => c !== CUR[key]); CUR[key] = null; } };

function drawMain() {
  drop('chart');
  const { d } = CUR, [a, b] = span(), [U, D] = colors();
  const c = CUR.chart = mkChart($('#chart'));
  const T = i => d.d[i], idx = [...Array(b - a).keys()].map(k => k + a);
  const candles = c.addSeries(LC.CandlestickSeries, {
    upColor: U, downColor: D, wickUpColor: U, wickDownColor: D, borderVisible: false, priceLineColor: cv('--mute'),
  });
  candles.setData(idx.map(i => ({ time: T(i), open: d.o[i], high: d.h[i], low: d.l[i], close: d.c[i] })));
  for (const k of ui.mas) {
    const s = c.addSeries(LC.LineSeries, { color: cv(MA[k][1]), lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    s.setData(idx.map(i => d[k][i] == null ? { time: T(i) } : { time: T(i), value: d[k][i] }));
  }
  const v = c.addSeries(LC.HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: 'vol', priceLineVisible: false, lastValueVisible: false }, 1);
  v.setData(idx.map(i => ({ time: T(i), value: d.v[i] ?? 0, color: ((d.chg[i] ?? 0) >= 0 ? U : D) + '99' })));
  v.priceScale().applyOptions({ scaleMargins: { top: 0.15, bottom: 0 } }); // 叠加刻度不画轴：量的刻度会和价格刻度挤在一起，数值看图例
  c.panes()[1]?.setStretchFactor(0.28);
  c.timeScale().fitContent();
  const pos = Object.fromEntries(idx.map(i => [T(i), i]));
  const legend = i => {
    const el = $('#lg'); if (!el) return;
    el.innerHTML = `<span>${d.d[i]}</span><span>开 <b>${f2(d.o[i])}</b></span><span>高 <b>${f2(d.h[i])}</b></span><span>低 <b>${f2(d.l[i])}</b></span>
      <span>收 <b class="${cls(d.chg[i])}">${f2(d.c[i])}</b></span><span class="${cls(d.pct[i])}">${sp(d.pct[i])}</span><span>量 <b>${vol(d.v[i])}</b></span>
      ${ui.mas.map(k => `<span style="color:var(${MA[k][1]})">${MA[k][0]} ${f2(d[k][i])}</span>`).join('')}`;
  };
  legend(b - 1);
  c.subscribeCrosshairMove(p => legend(p.time && pos[p.time] != null ? pos[p.time] : b - 1));
}

function drawStats() {
  const { d } = CUR, [a, b] = span(), last = b - 1, r = [...Array(b - a).keys()].map(k => k + a);
  const arg = (arr, f) => r.reduce((m, i) => (arr[i] != null && (m == null || f(arr[i], arr[m])) ? i : m), null);
  const hi = arg(d.h, (x, y) => x > y), lo = arg(d.l, (x, y) => x < y);
  const mx = arg(d.pct, (x, y) => x > y), mn = arg(d.pct, (x, y) => x < y);
  const base = a > 0 ? d.c[a - 1] : d.c[a], ret = (d.c[last] / base - 1) * 100;
  const amps = r.map(i => d.amp[i]).filter(ok), amp = amps.reduce((s, x) => s + x, 0) / (amps.length || 1);
  const F = CUR.F, star = d.short ? '*' : '';
  const rs = d.rsi[last];
  $('#stats').innerHTML = [
    [`${ui.rng}涨跌幅`, `<span class="${cls(ret)}">${sp(ret)}</span>`, `${b - a} 个交易日`],
    ['区间最高', f2(d.h[hi]), d.d[hi]],
    ['区间最低', f2(d.l[lo]), d.d[lo]],
    ['平均日振幅', nf(amp) + '%', '(高−低)/前收'],
    ['最大单日涨', `<span class="up">${sp(d.pct[mx])}</span>`, d.d[mx]],
    ['最大单日跌', `<span class="dn">${sp(d.pct[mn])}</span>`, d.d[mn]],
    ...(F.has52 ? [['52周最高' + star, f2(F.hi), `现价距离 ${sp(F.toHi)}`], ['52周最低' + star, f2(F.lo), `现价距离 ${sp(F.fromLo)}`]] : []),
    ['RSI(14)', `<span class="${heat(rs)}">${nf(rs)}</span>`, rs > 70 ? '超买（偏热）' : rs < 30 ? '超卖（偏冷）' : '中性'],
  ].map(stat).join('') +
    (d.short ? `<div class="note" style="grid-column:1/-1">* 上市不足 52 周（共 ${d.c.length} 个交易日），按可用数据计算；MA50 不足 50 日的部分为空。</div>` : '');
}

function drawTab() {
  drop('sub');
  const el = $('#tab'), { d, sym } = CUR, [a, b] = span();
  const r = [...Array(b - a).keys()].map(k => k + a);
  if (CUR.tab === 'daily') {
    el.innerHTML = `<div class="tbar"><span>${ui.rng} · ${r.length} 个交易日（新→旧）</span><button class="small" data-act="csv">导出 CSV</button></div>
      <div class="box tw"><table><thead><tr><th>日期</th><th>开盘</th><th>最高</th><th>最低</th><th>收盘</th><th>涨跌额</th><th>涨跌幅</th><th>振幅</th><th>成交量</th><th>成交额</th></tr></thead>
      <tbody>${[...r].reverse().map(i => `<tr><td class="mono">${d.d[i]}</td><td class="mono">${f2(d.o[i])}</td><td class="mono">${f2(d.h[i])}</td>
        <td class="mono">${f2(d.l[i])}</td><td class="mono">${f2(d.c[i])}</td><td class="mono ${cls(d.chg[i])}">${sg(d.chg[i])}</td>
        <td class="mono ${cls(d.pct[i])}">${sp(d.pct[i])}</td><td class="mono">${nf(d.amp[i])}%</td><td class="mono">${vol(d.v[i])}</td><td class="mono">${vol(d.amt[i])}</td></tr>`).join('')}</tbody></table></div>`;
  } else if (CUR.tab === 'ind') {
    const l = b - 1, dif = d.dif[l], dea = d.dea[l], rs = d.rsi[l];
    el.innerHTML = `<div class="stats" style="margin-bottom:12px">${[
      ['RSI(14)', nf(rs), rs > 70 ? '超买区（>70）' : rs < 30 ? '超卖区（<30）' : '中性区（30–70）'],
      ['MACD DIF', nf(dif), 'EMA12 − EMA26'], ['DEA', nf(dea), 'DIF 的 9 日 EMA'],
      ['柱', `<span class="${cls(d.macd[l])}">${sg(d.macd[l])}</span>`, dif > dea ? 'DIF 在 DEA 上方（偏多）' : 'DIF 在 DEA 下方（偏空）'],
    ].map(stat).join('')}</div><div class="box panel"><div class="legend mono" id="lg2">上：RSI(14)，虚线 70 / 30 · 下：MACD(12,26,9)</div><div class="chart sm" id="sub"></div></div>`;
    const c = CUR.sub = mkChart($('#sub')), [U, D] = colors(), T = i => d.d[i];
    const line = (k, color, pane) => {
      const s = c.addSeries(LC.LineSeries, { color, lineWidth: 1.5, priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false }, pane);
      s.setData(r.map(i => d[k][i] == null ? { time: T(i) } : { time: T(i), value: d[k][i] }));
      return s;
    };
    const rl = line('rsi', cv('--ma50'), 0);
    for (const p of [70, 30]) rl.createPriceLine({ price: p, color: cv('--cref'), lineStyle: LC.LineStyle.Dashed, lineWidth: 1, axisLabelVisible: false });
    const hist = c.addSeries(LC.HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, 1);
    hist.setData(r.map(i => ({ time: T(i), value: d.macd[i] ?? 0, color: ((d.macd[i] ?? 0) >= 0 ? U : D) + 'aa' })));
    line('dif', cv('--ma5'), 1); line('dea', cv('--ma20'), 1);
    c.panes()[1]?.setStretchFactor(0.8);
    c.timeScale().fitContent();
  } else if (CUR.tab === 'cmp') {
    const pool = [...new Set([...ME.watchlist.map(w => w.sym), ...MARKET, ...CUR.cmp])].filter(s => s !== sym);
    el.innerHTML = `<div class="scroll" style="margin-bottom:12px">${pool.map(s =>
      `<button class="chip ${CUR.cmp.includes(s) ? 'on' : ''}" data-act="cmp" data-v="${esc(s)}" aria-pressed="${CUR.cmp.includes(s)}">${esc(s.replace('^', ''))}</button>`).join('')}</div>
      <div class="box panel"><div class="legend mono" id="lg3">${sk('50%', 14)}</div><div class="cwrap loading"><div class="chart sm" id="sub"></div></div></div>
      <div class="note">最多再选 2 只。以区间前一交易日收盘为 0%；各股按自己的交易日对齐。</div>`;
    drawCmp();
  }
}

async function drawCmp() {
  const tab = CUR;
  let all;
  try { all = await Promise.all([tab.sym, ...tab.cmp].map(s => loadHist(s))); } catch (e) { if (CUR === tab) $('#lg3') && ($('#lg3').innerHTML = `<span class="err-tx">${esc(e.message)}</span>`); return; }
  if (CUR !== tab || tab.tab !== 'cmp' || !$('#sub')) return;
  drop('sub');
  $('#sub').parentNode.classList.remove('loading');
  const c = CUR.sub = mkChart($('#sub'));
  const n = RANGES[ui.rng], last = [];
  all.forEach((d, k) => {
    const len = d.c.length, a = Math.max(0, len - n), base = d.c[a > 0 ? a - 1 : a];
    const s = c.addSeries(LC.LineSeries, { color: cv(CMPC[k]), lineWidth: 2, priceLineVisible: false,
      priceFormat: { type: 'custom', formatter: x => x.toFixed(2) + '%' } });
    const pts = d.d.slice(a).map((t, i) => ({ time: t, value: (d.c[a + i] / base - 1) * 100 })).filter(p => ok(p.value));
    s.setData(pts);
    last.push([d.sym, pts.at(-1)?.value, cv(CMPC[k])]);
  });
  c.timeScale().fitContent();
  $('#lg3').innerHTML = last.map(([s, v, col]) => `<span><i class="dot" style="background:${col}"></i>${esc(s.replace('^', ''))} <b class="${cls(v)}">${sp(v)}</b></span>`).join('');
}

// ---------- 新手主题清单 + 板块排行 ----------
const THEMES = [
  { k: 't:etf', cn: '大盘定投 ETF', desc: '不想研究单家公司？用一只指数基金一次打包整个美国大盘或高股息，分散风险最省心。',
    list: [['VOO', '标普500 指数 ETF'], ['QQQ', '纳斯达克100 科技 ETF'], ['VTI', '全美股市总指数 ETF'], ['DIA', '道琼斯 30 蓝筹 ETF'], ['SCHD', '美国红利高股息 ETF'], ['IWM', '罗素2000 小盘 ETF'], ['SGOV', '超短美债现金 ETF']] },
  { k: 't:ai', cn: 'AI 算力核心', desc: '人工智能浪潮里卖芯片、做云计算和企业软件的代表公司，成长快但起伏通常也较大。',
    list: [['NVDA', '英伟达 · AI 芯片龙头'], ['MSFT', '微软 · 云与 AI 平台'], ['GOOGL', '谷歌 · 搜索与 AI 大模型'], ['AVGO', '博通 · AI 定制芯片与网络'], ['AMD', '超威 · CPU/GPU 芯片'], ['TSM', '台积电 · 芯片代工龙头'], ['MU', '美光 · AI 高带宽存储'], ['ORCL', '甲骨文 · 云基础设施'], ['PLTR', '帕兰提尔 · 企业 AI 软件']] },
  { k: 't:daily', cn: '身边大品牌', desc: '每天吃喝用买都能见到的大公司，生意模式最容易懂，适合新手从熟悉的企业看起。',
    list: [['AAPL', '苹果 · 手机与生态'], ['AMZN', '亚马逊 · 电商与云'], ['COST', '好市多 · 会员制超市'], ['WMT', '沃尔玛 · 全球零售'], ['KO', '可口可乐 · 饮料巨头'], ['MCD', '麦当劳 · 全球快餐'], ['SBUX', '星巴克 · 连锁咖啡'], ['NKE', '耐克 · 运动服饰'], ['DIS', '迪士尼 · 影视与乐园'], ['NFLX', '奈飞 · 流媒体']] },
  { k: 't:div', cn: '高分红收息', desc: '长期注重现金分红的公司或基金，像拿着资产定期收“租金”，更看重稳健回报。',
    list: [['SCHD', '美国红利高股息 ETF'], ['KO', '可口可乐'], ['PG', '宝洁'], ['JNJ', '强生'], ['PEP', '百事可乐'], ['ABBV', '艾伯维'], ['XOM', '埃克森美孚'], ['CVX', '雪佛龙'], ['VZ', '威瑞森通信'], ['O', 'Realty Income 月月分红']] },
  { k: 't:steady', cn: '大盘稳健蓝筹', desc: '体量庞大、商业护城河深、历史上价格起伏相对温和的行业龙头。',
    list: [['BRK-B', '伯克希尔 · 巴菲特'], ['VOO', '标普500 指数 ETF'], ['JNJ', '强生'], ['PG', '宝洁'], ['WMT', '沃尔玛'], ['COST', '好市多'], ['V', '维萨 Visa'], ['MA', '万事达'], ['MCD', '麦当劳'], ['KO', '可口可乐']] },
].map(t => ({ ...t, isTheme: true, list: t.list.map(([s, n]) => ({ s, n })) }));
const SFILTS = [
  ['all', '全部'],
  ['buy', '参考买入区'],
  ['low', '跌到低位'],
  ['strong', '近期强势'],
];
let SECT = null;
// 板块名单：有缓存同步拿到（6 小时内不再请求）；第一次才走网络
const loadSect = () => swr('sectors', () => api('/sectors.json'), { fresh: 6 * 3600e3, maxAge: Infinity, onData: v => { if (v?.sectors?.length) SECT = v; } });
const skSecSum = `<div class="secsum box"><div class="skl">${sk('110px', 13)}${sk('130px', 30)}</div><div class="skl">${sk('70px', 16)}</div><span class="ud"></span></div>`;
const mcap = mc => mc >= 1000 ? nf(mc / 1000, 1) + ' 万亿' : nf(mc * 10, 0) + ' 亿';

function rowMatchFilt(q, filt) {
  if (filt === 'all') return true;
  if (!q) return false;
  if (filt === 'buy') { const b = buyInfo(q); return !!(b && b.d <= 3); }
  if (filt === 'low') return (ok(q.pos52) && q.pos52 <= 35) || (ok(q.rsi) && q.rsi <= 35);
  if (filt === 'strong') {
    const bm = ok(Q.VOO?.m1) ? Q.VOO.m1 : 0;
    return ok(q.m1) && q.m1 > Math.max(bm, 2) && (!ok(q.rsi) || q.rsi < 72);
  }
  return true;
}
function rowTags(q) {
  if (!q) return '';
  const ts = [];
  const b = buyInfo(q);
  if (b && b.d === 0) ts.push(['已在买入区', 'good']);
  else if (b && b.d <= 3) ts.push(['接近买入区', 'ok']);
  if (ok(q.pos52) && q.pos52 <= 30) ts.push(['接近一年低位', 'low']);
  else if (ok(q.rsi) && q.rsi <= 32) ts.push(['短期偏冷', 'low']);
  else if (ok(q.m1) && ok(Q.VOO?.m1) && q.m1 - Q.VOO.m1 >= 3 && (!ok(q.rsi) || q.rsi < 72)) ts.push(['近1月跑赢大盘', 'good']);
  else if (ok(q.rsi) && q.rsi >= 72) ts.push(['短期偏热', 'warn']);
  return ts.slice(0, 2).map(([t, c]) => `<span class="tg ${c}">${t}</span>`).join('');
}

async function sectors(key) {
  const nav = NAV;
  if (!$('#secbar')) shell('sectors', `<h2 class="pg">选股与板块<span>新手主题清单 · 11 大行业前 20</span></h2>
    <div class="ssec-hd">新手主题清单</div>
    <div class="scroll fade thmbar" id="thmbar" role="group" aria-label="选择新手主题"></div>
    <div class="ssec-hd">按行业看（各市值前 20）</div>
    <div class="scroll fade secbar" id="secbar" role="group" aria-label="选择板块"></div>
    <div id="seclist">${skSecSum}<div class="rows">${Array(8).fill(sk('100%', 68, 16)).join('')}</div>${WAKE}</div>`);
  const thmBar = $('#thmbar');
  if (!thmBar.children.length) thmBar.innerHTML = THEMES.map(x => `<button class="chip thm" data-act="sec" data-v="${esc(x.k)}">${esc(x.cn)}</button>`).join('');
  const sp = loadSect();
  if (SECT) sp.catch(() => {});
  else if (!key.startsWith('t:')) { try { await sp; } catch (e) { if (nav === NAV) $('#seclist').innerHTML = errBox(e); return; } }
  else sp.catch(() => {});
  if (nav !== NAV) return;
  const list = SECT?.sectors || [];
  const cur = THEMES.find(x => x.k === key) || list.find(x => x.k === key) || list[0] || THEMES[0];
  if (!cur) return void ($('#seclist').innerHTML = errBox('板块名单暂时取不到'));
  CUR = { sector: cur.k, isTheme: !!cur.isTheme, filt: 'all' };
  if (!cur.isTheme) { ui.secr = [cur.k, ...(ui.secr || []).filter(k => k !== cur.k)].slice(0, 11); saveUi(); }
  const bar = $('#secbar');
  if (list.length && !bar.children.length) bar.innerHTML = list.map(x => `<button class="chip" data-act="sec" data-v="${esc(x.k)}">${esc(x.cn)}</button>`).join('');
  for (const box of [thmBar, bar]) {
    let on = null;
    for (const b of box.children) { const y = b.dataset.v === cur.k; b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); if (y) on = b; }
    if (on) box.scrollTo({ left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: REDUCED ? 'auto' : 'smooth' });
    box.classList.toggle('end', box.scrollWidth <= box.clientWidth + 4);
  }
  drawSectors('loading'); // 有缓存的直接画（含排序与筛选），缺的才骨架
  secData(cur, nav);
  if (!cur.isTheme && list.length) pq(secTask(list[(list.indexOf(cur) + 1) % list.length], QFRESH), true); // 顺手预取下一个板块
}
const secData = (sec, nav) => quotesSWR('sec:' + sec.k, sec.list.map(x => x.s), nav, drawSectors);

function drawSectors(st) {
  const el = $('#seclist'); if (!el || !CUR?.sector) return;
  const sec = THEMES.find(x => x.k === CUR.sector) || SECT?.sectors?.find(x => x.k === CUR.sector);
  if (!sec) return;
  const allRows = sec.list.map((x, i) => ({ ...x, rank: i + 1, q: Q[x.s] }));
  if (ui.ssort === 'pct') allRows.sort((a, b) => (b.q?.pct ?? -1e9) - (a.q?.pct ?? -1e9));
  const filt = CUR.filt || 'all';
  const rows = allRows.filter(r => rowMatchFilt(r.q, filt));
  const ps = allRows.map(r => r.q?.pct).filter(ok), avg = ps.reduce((s, x) => s + x, 0) / (ps.length || 1);
  const up = ps.filter(x => x > 0).length, dn = ps.filter(x => x < 0).length;
  const sum = ps.length ? `<div class="secsum box"><div><div class="l">${esc(sec.cn)}${sec.isTheme ? '今天（清单平均）' : '板块今天（前 20 平均）'}</div><div class="big mono ${cls(avg)}">${arrow(avg)} ${sp(avg)}</div></div>
      <div class="cnt"><span><b class="up mono">${up}</b> 涨</span><span><b class="dn mono">${dn}</b> 跌</span></div>
      <span class="ud" aria-hidden="true"><i style="width:${up / ps.length * 100}%"></i><em style="width:${dn / ps.length * 100}%"></em></span></div>`
    : st === 'loading' ? skSecSum : st instanceof Error ? errBox(st) : '';
  const fbar = `<div class="sfilt" role="group" aria-label="新手白话筛选">${SFILTS.map(([k, t]) => {
    const cnt = k === 'all' ? allRows.length : allRows.filter(r => rowMatchFilt(r.q, k)).length;
    return `<button class="chip ${filt === k ? 'on' : ''} ${cnt ? '' : 'zero'}" data-act="sfilt" data-v="${k}" aria-pressed="${filt === k}">${t}${ps.length ? `<span>${cnt}</span>` : ''}</button>`;
  }).join('')}</div>`;
  const right = r => r.q ? `<span class="rpx mono" data-pk="r:${esc(r.s)}">${f2(r.q.price)}</span>${ok(r.q.pct) ? `<span class="badge ${cls(r.q.pct)}">${sp(r.q.pct)}</span>` : '<span></span>'}`
    : st === 'loading' ? `${sk('56px', 16)}${sk('80px', 26)}` : '<span></span><span></span>';
  const body = rows.length ? `<div class="rows">${rows.map((r, i) => {
    const inW = ME.watchlist.some(w => w.sym === r.s);
    const tg = rowTags(r.q);
    return `<div class="box row has-star" data-go="#/s/${enc(r.s)}" role="link" tabindex="0" aria-label="${esc(r.s)} 详情">
      <span class="rk mono ${i < 3 ? 't' + (i + 1) : ''}">${ui.ssort === 'pct' || filt !== 'all' ? i + 1 : r.rank}</span>
      <div class="ri"><b class="sym">${esc(r.s)}</b><div class="nm">${esc(r.n)}</div>${ok(r.mc) && r.mc > 0 ? `<div class="mcap">市值 ${mcap(r.mc)}美元</div>` : ''}${tg ? `<div class="rtags">${tg}</div>` : ''}</div>
      ${right(r)}<button type="button" class="rstar ${inW ? 'on' : ''}" data-act="rstar" data-sym="${esc(r.s)}" aria-label="${inW ? '移出自选' : '加入自选'} ${esc(r.s)}" aria-pressed="${inW}">${ICON.star(inW, 18)}</button></div>`;
  }).join('')}</div>` : `<div class="empty-st"><p class="t">这个筛选条件下暂时没有符合的股票</p><p>试试点「全部」或换一个主题/板块看看。</p><div class="acts"><button class="small" data-act="sfilt" data-v="all">看全部</button></div></div>`;
  setHtml(el, `${sec.desc ? `<div class="tdesc">${esc(sec.desc)}</div>` : ''}${sum}${fbar}
    <div class="bar"><div class="mute" style="flex:1;font-size:13px">点一行看详情 · 点右端星标快速加自选</div>
      <div class="seg2" role="group" aria-label="排序"><button data-act="ssort" data-v="mc" class="${ui.ssort !== 'pct' ? 'on' : ''}" aria-pressed="${ui.ssort !== 'pct'}">${sec.isTheme ? '默认序' : '按市值'}</button><button data-act="ssort" data-v="pct" class="${ui.ssort === 'pct' ? 'on' : ''}" aria-pressed="${ui.ssort === 'pct'}">按涨跌</button></div></div>
    ${body}
    <div class="note">${sec.isTheme ? '主题清单为常见代表标的，仅供新手了解行业与风格，不构成投资建议。' : `名单按市值挑选，更新于 ${esc(SECT?.updated || '')}（市值是当时的快照）。`}行情约 5 分钟更新一次，免费延迟数据。</div>`);
}

// ---------- 交互 ----------
function sheet(html, label) {
  closeSheet();
  $('.toast')?.remove(); // 避免提示条盖住弹层上的按钮
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}">${html}</div>`;
  bg.addEventListener('click', e => e.target === bg && bg.remove());
  document.body.append(bg);
  bg.querySelector('button')?.focus();
}
function closeSheet() { $('.sheet-bg')?.remove(); }

const ACT = {
  settings() {
    sheet(`<h3>设置</h3><div class="mute" style="font-size:13px">自选和设置只保存在本浏览器</div>
      <div class="mute" style="font-size:13px;margin-top:8px">涨跌颜色</div>
      <div class="opts" style="grid-template-columns:1fr 1fr">
        <button class="o ${ME.color !== 'cn' ? 'on' : ''}" data-act="color" data-v="us">绿涨红跌</button>
        <button class="o ${ME.color === 'cn' ? 'on' : ''}" data-act="color" data-v="cn">红涨绿跌</button></div>
      <div class="mute" style="font-size:13px;margin-top:8px">外观</div>
      <div class="opts" role="group" aria-label="外观">${[['auto', '跟随系统'], ['light', '浅色'], ['dark', '深色']].map(([k, t]) =>
        `<button class="o ${themePref() === k ? 'on' : ''}" data-act="theme" data-v="${k}" aria-pressed="${themePref() === k}">${t}</button>`).join('')}</div>
      <div class="mute" style="font-size:13px;margin-top:8px">浏览器可能清掉本地数据（如 Safari 一周没打开、清理浏览数据），建议留一份备份链接，打开它即可恢复，也能搬到别的浏览器</div>
      <button class="o" data-act="backup">复制自选备份链接</button>
      <button class="o" data-act="tour">重新查看引导</button>
      <button class="o" data-act="close">关闭</button>`, '设置');
  },
  color({ v }) { ME.color = v; closeSheet(); saveMe(); route(); },
  async backup() { // 自选整份编码进链接：只在访客自己手里，服务端不存
    const url = location.origin + '/#/restore/' + enc(JSON.stringify(ME));
    try { await navigator.clipboard.writeText(url); toast('备份链接已复制，存到备忘录或发给自己'); }
    catch { prompt('复制这个备份链接保存好：', url); }
  },
  toggletheme() { // 顶栏一键切换：在当前显示的主题基础上取反
    try { localStorage.theme = isLight() ? 'dark' : 'light'; } catch {}
    applyTheme();
    toast(isLight() ? '已切换为浅色' : '已切换为深色');
  },
  theme({ v }, btn) { // 立即生效，弹层不关，方便来回对比
    try { localStorage.theme = v; } catch {}
    applyTheme();
    btn.parentNode.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === btn); x.setAttribute('aria-pressed', x === btn); });
  },
  async share() {
    const me = CUR; if (!me?.d) return toast('数据还在加载，请稍等');
    if (me.sharing) return;
    me.sharing = true; toast('生成中…');
    const s = me.sym.replace('^', ''), name = `${s}-panda.png`, i = me.d.c.length - 1, p = me.d.pct[i];
    try {
      const blob = await shareCard(me), file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: `${s} · Panda 看盘`, text: `${s} 现价 ${f2(me.d.c[i])} 美元${ok(p) ? `，今天 ${sp(p)}` : ''}（Panda 看盘）`, url: `${location.origin}/#/s/${enc(me.sym)}` });
          return void $('.toast')?.remove();
        } catch (e) { if (e?.name === 'AbortError') return void $('.toast')?.remove(); } // 用户取消；其他错误（手势超时等）退回下载
      }
      save(blob, name); toast('图片已下载');
    } catch { toast('图片没生成出来，请稍后再试'); }
    finally { me.sharing = false; }
  },
  close: closeSheet,
  tour() { closeSheet(); tour(0); },
  tnext() { tour(TOUR.i + 1); },
  tend: () => tourEnd(),
  retry: () => route(),
  sretry: () => drawSimple(),
  sreset() { if (CUR?.schart) reset(CUR); },
  scmp() { if (!CUR?.d || !CUR.mkt) return; CUR.cmpOn = !CUR.cmpOn; cmpBtn(CUR); drawSimple(); },
  smkt({ v }) { if (!CUR?.d || CUR.mkt === v || !MKT.some(m => m[0] === v)) return; CUR.mkt = v; cmpBtn(CUR); drawSimple(); },
  back() { PREV != null ? history.back() : (location.hash = ui.lastTab === 'watch' ? '#/watch' : ui.lastTab === 'sectors' ? '#/sectors' : '#/'); },
  sample() { commitMe({ ...ME, watchlist: DEFAULT_WATCH }); watchPage(); },
  group({ v }) { ui.group = v; saveUi(); watchPage(); },
  view({ v }) { ui.view = v; saveUi(); watchPage(); },
  sort({ v }) { if (v === 'act') return; ui.sort = ui.sort[0] === v ? [v, -ui.sort[1]] : [v, v === 'sym' || v === 'group' ? 1 : -1]; saveUi(); drawWatch(); },
  edit() { EDIT = !EDIT; closeSwipes(); watchPage(); },
  more({ sym }) {
    const w = ME.watchlist.find(x => x.sym === sym);
    sheet(`<h3>${esc(sym)}</h3><div class="mute" style="font-size:13px">移到分组</div>
      <div class="opts">${groups().map(g => `<button class="o ${w?.group === g ? 'on' : ''}" data-act="setgroup" data-sym="${esc(sym)}" data-v="${esc(g)}">${esc(g)}</button>`).join('')}</div>
      <button class="o" data-act="addgroup">新建分组再移动</button>
      <button class="o del" data-act="del" data-sym="${esc(sym)}">从自选删除</button><button class="o" data-act="close">取消</button>`, sym + ' 操作');
  },
  setgroup({ sym, v }) {
    commitMe(applyMove(ME, sym, v));
    closeSheet();
    watchPage();
    toast(`已把 ${sym} 移到「${v}」`);
  },
  del({ sym }) {
    const { me, undone } = applyDelStock(ME, sym);
    if (!undone) return;
    closeSheet();
    closeSwipes();
    commitMe(me);
    watchPage();
    toast(`已删除 ${sym}`, { fn: () => { commitMe(applyUndoStock(ME, undone)); watchPage(); toast(`已恢复 ${sym}`); } });
  },
  undo() {
    const u = UNDO; UNDO = null;
    if (u?.timer) clearTimeout(u.timer);
    $('.toast')?.remove();
    u?.fn?.();
  },
  addgroup() {
    sheet(`<h3>新建分组</h3><p class="warn">名字 1 到 8 个字，比如「科技」「分红」。分组和股票都只存在这台手机上。</p>
      <form data-form="newgroup"><input name="n" maxlength="8" placeholder="分组名称" autocomplete="off" aria-label="分组名称">
        <div class="sacts"><button type="button" class="ghost" data-act="close">取消</button><button class="primary">创建</button></div></form>`, '新建分组');
    requestAnimationFrame(() => $('.sheet input')?.focus());
  },
  gedit({ v }) {
    const n = ME.watchlist.filter(w => w.group === v).length;
    const locked = v === DEF_GROUP;
    sheet(`<h3>分组「${esc(v)}」</h3><p class="warn">${locked ? '这是默认分组，不能改名或删除。可以把股票移到别的组。' : `里面有 ${n} 只股票。`}</p>
      ${locked ? '' : `<form data-form="renamegroup"><input type="hidden" name="from" value="${esc(v)}"><input name="n" maxlength="8" value="${esc(v)}" autocomplete="off" aria-label="新的分组名">
        <div class="sacts"><button class="primary">保存新名字</button></div></form>
        <button class="o" data-act="gdelask" data-v="${esc(v)}">删除这个分组</button>`}
      <button class="o" data-act="close">取消</button>`, '管理分组');
  },
  gdelask({ v }) {
    const n = ME.watchlist.filter(w => w.group === v).length;
    sheet(`<h3>删除「${esc(v)}」？</h3><p class="warn">${n ? `这个分组里有 ${n} 只股票。默认会把它们移到「${DEF_GROUP}」。也可以连同股票一起删掉（可撤销）。` : '这个分组是空的，删除后列表里就不再显示它。'}</p>
      <button class="o" data-act="gdel" data-v="${esc(v)}" data-with="0">删除分组，股票移到「${DEF_GROUP}」</button>
      ${n ? `<button class="o del" data-act="gdel" data-v="${esc(v)}" data-with="1">删除分组和里面的股票</button>` : ''}
      <button class="o" data-act="close">取消</button>`, '确认删除分组');
  },
  gdel({ v, with: w }) {
    const withStocks = w === '1' || w === 'true';
    const prev = { watchlist: ME.watchlist.map(x => ({ ...x })), groups: ME.groups.slice() };
    const r = applyDelGroup(ME, v, withStocks);
    if (r.err) return toast(r.err);
    if (ui.group === v) ui.group = '全部';
    closeSheet();
    commitMe(r.me);
    saveUi();
    watchPage();
    const msg = withStocks && r.moved.length ? `已删除「${v}」和 ${r.moved.length} 只股票` : `已删除「${v}」${r.moved.length ? `，${r.moved.length} 只股票已移到「${DEF_GROUP}」` : ''}`;
    toast(msg, { fn: () => { commitMe(prev); watchPage(); toast('已撤销'); } });
  },
  star({ sym }, btn) {
    const inW = ME.watchlist.some(w => w.sym === sym);
    const name = sym.replace('^', '');
    if (inW) {
      const { me, undone } = applyDelStock(ME, sym);
      commitMe(me);
      btn.classList.remove('on'); btn.setAttribute('aria-pressed', 'false'); btn.innerHTML = starLabel(false);
      toast(`已从自选移除 ${name}`, { fn: () => { commitMe(applyUndoStock(ME, undone)); btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true'); btn.innerHTML = starLabel(true); toast(`已恢复 ${name}`); } });
    } else {
      commitMe({ ...ME, watchlist: [{ sym, group: DEF_GROUP }, ...ME.watchlist] });
      btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true'); btn.innerHTML = starLabel(true);
      toast(`已加入自选 ${name}`);
    }
  },
  srng({ v }, btn) {
    ui.srng = v; saveUi();
    if (CUR) CUR.rangeTouched = true;
    btn.parentNode.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === btn); x.setAttribute('aria-pressed', x === btn); });
    drawSimple();
  },
  mx(_, btn) { btn.setAttribute('aria-expanded', btn.classList.toggle('open')); },
  pro() {
    const el = $('#pro'), btn = $('.protog'); if (!el) return;
    if (!CUR?.d) return toast('数据还在加载，请稍等');
    const open = el.hidden;
    el.hidden = !open;
    btn.setAttribute('aria-expanded', open);
    btn.classList.toggle('open', open);
    if (open) drawAll(); else { drop('chart'); drop('sub'); }
  },
  sec({ v }) { location.hash = '#/sectors/' + enc(v); },
  sfilt({ v }) { if (!CUR?.sector) return; CUR.filt = v; drawSectors(); },
  rstar({ sym }, btn) {
    const inW = ME.watchlist.some(w => w.sym === sym);
    ME.watchlist = inW ? ME.watchlist.filter(w => w.sym !== sym) : [{ sym, group: DEF_GROUP }, ...ME.watchlist];
    saveMe();
    btn.classList.toggle('on', !inW);
    btn.setAttribute('aria-pressed', !inW);
    btn.innerHTML = ICON.star(!inW, 18);
    toast(inW ? `已从自选移除 ${sym.replace('^', '')}` : `已加入自选 ${sym.replace('^', '')}`);
  },
  async acadd({ sym }, btn) {
    if (ME.watchlist.some(w => w.sym === sym)) { closeAC(); location.hash = '#/s/' + enc(sym); return; }
    btn.disabled = true; btn.textContent = '加入中…';
    try { await loadQuotes([sym]); } catch {}
    ME.watchlist.unshift({ sym, group: ui.group === '全部' || !groups().includes(ui.group) ? DEF_GROUP : ui.group });
    saveMe();
    closeAC();
    toast(`已加入 ${sym}`);
    watchPage();
  },
  ssort({ v }) { ui.ssort = v; saveUi(); drawSectors(); },
  rng({ v }, btn) {
    ui.rng = v; saveUi();
    btn.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
    drawAll();
  },
  ma({ v }, btn) {
    ui.mas = ui.mas.includes(v) ? ui.mas.filter(x => x !== v) : [...ui.mas, v]; saveUi();
    btn.setAttribute('aria-pressed', btn.classList.toggle('on')); drawMain();
  },
  tab({ v }, btn) {
    CUR.tab = v;
    history.replaceState(null, '', `#/s/${enc(CUR.sym)}/${v}`); // 不触发 hashchange，保持滚动位置
    btn.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
    drawTab();
  },
  cmp({ v }) {
    if (CUR.cmp.includes(v)) CUR.cmp = CUR.cmp.filter(x => x !== v);
    else if (CUR.cmp.length >= 2) return toast('最多对比 3 只（当前股票 + 2 只）');
    else CUR.cmp = [...CUR.cmp, v];
    drawTab();
  },
  csv() {
    const { d, sym } = CUR, [a, b] = span();
    const head = '日期,开盘,最高,最低,收盘,涨跌额,涨跌幅%,振幅%,成交量,成交额,MA5,MA20,MA50,RSI14';
    const ks = ['o', 'h', 'l', 'c', 'chg', 'pct', 'amp', 'v', 'amt', 'ma5', 'ma20', 'ma50', 'rsi'];
    const rows = [];
    for (let i = b - 1; i >= a; i--) rows.push([d.d[i], ...ks.map(k => d[k][i] == null ? '' : k === 'v' ? d[k][i] : d[k][i].toFixed(2))].join(','));
    save(new Blob(['﻿' + head + '\n' + rows.join('\n')], { type: 'text/csv' }), `${sym.replace('^', '')}_${ui.rng}.csv`); // BOM：Excel 打开中文不乱码
  },
};

// ---------- 首次访问 3 步引导（看完/跳过后 localStorage.tour 记住；设置里可重新打开）----------
const WIDE = matchMedia('(min-width:768px)');
const TSTEPS = [
  ['怎么添加股票', () => '打开「自选」，输入股票代码（比如 TSLA），点「加入」。想删掉或换分组，点右上角「编辑」，或在卡片上向左滑。也可以自己新建分组。自选只保存在这台手机上。', () => $('.search input'), '#/watch'],
  ['怎么看图表', () => `在「自选」里点开任意一只股票，${HOVER ? '鼠标移到走势图上' : '手指按住走势图左右拖动'}，就能看到每一天的价格；${HOVER ? '按住 Ctrl/⌘ 滚轮' : '双指'}可以放大缩小；打开「对比大盘」能看它和纳指、标普谁涨得多。大数字始终是今天的涨跌。`, () => $('.card[data-go],.srange'), '#/watch'],
  ['怎么看板块', () => `点${WIDE.matches ? '顶栏' : '底部'}的「板块」，看各行业今天谁涨谁跌；也可以回「首页」，点彩色方块直接进入该板块。`, () => [...document.querySelectorAll('[data-nav="sectors"]')].find(e => e.offsetParent)],
];
const TOUR = { i: 0, el: null, hl: null, back: null };
function tourPaint(i) {
  let d = TOUR.el;
  if (!d) {
    TOUR.back = document.activeElement;
    d = TOUR.el = Object.assign(document.createElement('dialog'), { className: 'tour' });
    d.setAttribute('aria-labelledby', 'tour-t');
    document.body.append(d); d.show(); // 非模态：页面照常可点，被指到的地方不被遮住
  }
  TOUR.i = i;
  const [t, txt, target] = TSTEPS[i], last = i === TSTEPS.length - 1;
  d.innerHTML = `<div class="th"><span class="mono">${i + 1} / ${TSTEPS.length}</span><button class="icon" data-act="tend" aria-label="关闭引导">×</button></div>
    <div aria-live="polite"><h3 id="tour-t">${t}</h3><p>${txt()}</p></div>
    <div class="ta">${last ? '' : '<button class="ghost" data-act="tend">跳过</button>'}<button class="primary" data-act="${last ? 'tend' : 'tnext'}">${last ? '完成' : '下一步'}</button></div>`;
  TOUR.hl?.classList.remove('tour-hl');
  const el = TOUR.hl = target();
  if (el) { el.classList.add('tour-hl'); el.scrollIntoView({ block: 'center', behavior: REDUCED ? 'auto' : 'smooth' }); }
  d.querySelector('.primary').focus({ preventScroll: true });
}
function tour(i) {
  if (i >= TSTEPS.length) return tourEnd();
  const hash = TSTEPS[i][3];
  TOUR.i = i;
  if (hash && location.hash !== hash) {
    location.hash = hash; // 先切到对应 tab，等路由画完再标出目标
    setTimeout(() => { if (TOUR.i === i) tourPaint(i); }, 180);
    return;
  }
  tourPaint(i);
}
function tourEnd() {
  if (!TOUR.el) return;
  try { localStorage.tour = '1'; } catch {}
  TOUR.hl?.classList.remove('tour-hl');
  TOUR.el.remove(); TOUR.el = TOUR.hl = null;
  TOUR.back?.focus?.({ preventScroll: true });
}

// ---------- 中文/别名搜索联想（纯本地词库：高频别名 + sectors.json + about.json，零后端请求）----------
const CN_ALIAS = [
  ['AAPL', '苹果', '科技', 'iphone mac ipad 手机'],
  ['MSFT', '微软', '科技', 'windows office ai 云'],
  ['NVDA', '英伟达', '科技', '芯片 显卡 gpu ai 算力'],
  ['GOOGL', '谷歌 Alphabet', '通信服务', 'google 搜索 youtube ai'],
  ['AMZN', '亚马逊', '可选消费', '电商 aws 云计算'],
  ['TSLA', '特斯拉', '可选消费', '电动车 新能源 马斯克 汽车'],
  ['META', 'Meta 脸书', '通信服务', 'facebook instagram whatsapp'],
  ['AVGO', '博通', '科技', '芯片 半导体 ai 网络'],
  ['AMD', '超威 AMD', '科技', '芯片 cpu gpu 苏姿丰'],
  ['TSM', '台积电', '科技', '芯片 代工 半导体'],
  ['MU', '美光科技', '科技', '存储 内存 芯片'],
  ['INTC', '英特尔', '科技', '芯片 cpu'],
  ['QCOM', '高通', '科技', '手机 芯片'],
  ['ORCL', '甲骨文', '科技', '数据库 云计算 ai'],
  ['CRM', '赛富时', '科技', 'saas 软件'],
  ['ADBE', 'Adobe', '科技', 'ps 设计 软件'],
  ['PLTR', '帕兰提尔', '科技', '大数据 ai 软件'],
  ['NFLX', '奈飞 Netflix', '通信服务', '流媒体 视频'],
  ['DIS', '迪士尼', '通信服务', '乐园 电影'],
  ['KO', '可口可乐', '必需消费', '饮料 分红 股息 消费'],
  ['PEP', '百事可乐', '必需消费', '饮料 零食 分红'],
  ['MCD', '麦当劳', '可选消费', '快餐 餐饮 消费'],
  ['SBUX', '星巴克', '可选消费', '咖啡 消费'],
  ['WMT', '沃尔玛', '必需消费', '超市 零售 消费'],
  ['COST', '好市多 Costco', '必需消费', '开市客 超市 会员店'],
  ['PG', '宝洁', '必需消费', '日化 消费 分红'],
  ['NKE', '耐克', '可选消费', '运动鞋 服装'],
  ['BRK-B', '伯克希尔 巴菲特', '金融', '巴菲特 蓝筹 稳健'],
  ['JPM', '摩根大通', '金融', '银行 金融'],
  ['V', '维萨 Visa', '金融', '信用卡 支付'],
  ['MA', '万事达 Mastercard', '金融', '信用卡 支付'],
  ['JNJ', '强生', '医疗保健', '医药 医疗 分红'],
  ['LLY', '礼来', '医疗保健', '减肥药 医药'],
  ['UNH', '联合健康', '医疗保健', '医保 医疗'],
  ['ABBV', '艾伯维', '医疗保健', '医药 分红 股息'],
  ['XOM', '埃克森美孚', '能源', '石油 能源 分红'],
  ['CVX', '雪佛龙', '能源', '石油 能源 分红'],
  ['BA', '波音', '工业', '飞机 航空'],
  ['CAT', '卡特彼勒', '工业', '工程机械 工业'],
  ['UBER', '优步 Uber', '科技', '打车 外卖'],
  ['ABNB', '爱彼迎 Airbnb', '可选消费', '民宿 旅游'],
  ['VOO', '标普500 ETF', '大盘ETF', '标普 sp500 指数 定投 基金 稳健'],
  ['SPY', '标普500 ETF (SPY)', '大盘ETF', '标普 sp500 指数 定投 基金'],
  ['QQQ', '纳斯达克100 ETF', '大盘ETF', '纳指 科技 指数 定投 基金'],
  ['DIA', '道琼斯 ETF', '大盘ETF', '道指 蓝筹 指数 定投'],
  ['SCHD', '美国红利高股息 ETF', '大盘ETF', '高股息 分红 收息 基金 稳健'],
  ['VTI', '全美股市 ETF', '大盘ETF', '美股 大盘 指数 定投'],
  ['IWM', '罗素2000 小盘 ETF', '大盘ETF', '小盘股 指数 基金'],
  ['SGOV', '超短美债 ETF', '大盘ETF', '国债 美债 现金 稳健 利息'],
  ['^VIX', 'VIX 恐慌指数', '大盘指标', '恐慌 波动率 情绪'],
];
function searchCatalog() {
  const map = new Map();
  for (const [s, cn, sec, kw] of CN_ALIAS) map.set(s, { s, cn, n: '', sec, kw: `${s} ${cn} ${sec} ${kw}`.toLowerCase() });
  for (const sec of SECT?.sectors || []) {
    for (const x of sec.list || []) {
      const cur = map.get(x.s);
      const ab = ABOUT?.[x.s]?.z || '';
      if (cur) { cur.n ||= x.n || ''; cur.kw += ` ${(x.n || '').toLowerCase()} ${sec.cn.toLowerCase()} ${ab.toLowerCase()}`; }
      else map.set(x.s, { s: x.s, cn: '', n: x.n || '', sec: sec.cn, kw: `${x.s} ${x.n || ''} ${sec.cn} ${ab}`.toLowerCase() });
    }
  }
  if (ABOUT) for (const [s, a] of Object.entries(ABOUT)) {
    const cur = map.get(s), z = a?.z || '';
    if (cur) { if (z && !cur.kw.includes(z.slice(0, 12).toLowerCase())) cur.kw += ' ' + z.toLowerCase(); }
    else if (z) map.set(s, { s, cn: '', n: z.slice(0, 22), sec: '', kw: `${s} ${z}`.toLowerCase() });
  }
  return [...map.values()];
}
function searchMatch(raw) {
  const q = raw.trim().toLowerCase();
  if (!q) return [];
  const scored = [];
  for (const item of searchCatalog()) {
    const s = item.s.toLowerCase(), cn = item.cn.toLowerCase();
    let sc = 0;
    if (s === q) sc = 100;
    else if (s.startsWith(q)) sc = 85;
    else if (cn && cn.includes(q)) sc = 78;
    else if (item.n.toLowerCase().includes(q)) sc = 60;
    else if (item.kw.includes(q)) sc = 40;
    if (sc) scored.push([sc, item]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, 7).map(x => x[1]);
}
function closeAC() { const el = $('#ac'); if (el) { el.hidden = true; el.innerHTML = ''; } }
function drawAC(raw) {
  const el = $('#ac'); if (!el) return;
  const list = searchMatch(raw);
  if (!list.length) return closeAC();
  el.hidden = false;
  el.innerHTML = list.map(x => {
    const inW = ME.watchlist.some(w => w.sym === x.s);
    const sub = [x.cn, x.n].filter(Boolean).join(' · ') || (ABOUT?.[x.s]?.z?.slice(0, 26) || '');
    return `<div class="ac-item" data-go="#/s/${enc(x.s)}" role="option" tabindex="0">
      <div class="ac-main"><div class="ac-top"><b class="mono">${esc(x.s)}</b>${x.sec ? `<span>${esc(x.sec)}</span>` : ''}</div>${sub ? `<div class="ac-sub">${esc(sub)}</div>` : ''}</div>
      <button type="button" class="ac-add ${inW ? 'on' : ''}" data-act="acadd" data-sym="${esc(x.s)}">${inW ? '已自选' : '+ 自选'}</button></div>`;
  }).join('');
}

const FORMS = {
  newgroup(f) {
    const r = applyAddGroup(ME, f.n.value);
    if (r.err) return toast(r.err);
    commitMe(r.me);
    ui.group = r.group; saveUi();
    closeSheet();
    watchPage();
    toast(`已创建「${r.group}」，新加入的股票会进这一组`);
  },
  renamegroup(f) {
    const r = applyRenameGroup(ME, f.from.value, f.n.value);
    if (r.err) return toast(r.err);
    if (ui.group === f.from.value) ui.group = r.group;
    commitMe(r.me); saveUi();
    closeSheet();
    watchPage();
    toast(`分组已改名为「${r.group}」`);
  },
  async add(f) {
    const raw = f.q.value.trim();
    if (!raw) return;
    closeAC();
    let s = raw.toUpperCase();
    if (!SYM.test(s)) {
      const m = searchMatch(raw)[0];
      if (m) s = m.s;
      else return toast('没找到这只股票，请试试输入代码（如 AAPL）或常见中文名');
    }
    if (ME.watchlist.some(w => w.sym === s)) return toast(`${s} 已在自选中`);
    const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = '查询…';
    try { await loadQuotes([s]); } catch (e) { toast(e.message); }
    btn.disabled = false; btn.textContent = '加入';
    if (!Q[s]) return toast(`找不到 ${s} 的行情`);
    ME.watchlist.unshift({ sym: s, group: ui.group === '全部' || !groups().includes(ui.group) ? DEF_GROUP : ui.group });
    saveMe();
    toast(`已加入 ${s}`);
    watchPage();
  },
};

document.addEventListener('click', e => {
  if (!e.target.closest('.search')) closeAC();
  if (SW.suppress) { SW.suppress = false; if (!e.target.closest('[data-act]')) { e.preventDefault(); e.stopPropagation(); return; } }
  const a = e.target.closest('[data-act]');
  if (a) { e.preventDefault(); e.stopPropagation(); return ACT[a.dataset.act]?.(a.dataset, a); }
  const open = e.target.closest('.swrow.open');
  if (open && !e.target.closest('.swdel')) { closeSwipes(); return; }
  const g = e.target.closest('[data-go]');
  if (g) { closeAC(); location.hash = g.dataset.go; }
});
document.addEventListener('input', e => { if (e.target.matches?.('form[data-form="add"] input[name="q"]')) drawAC(e.target.value); });
document.addEventListener('focusin', e => { if (e.target.matches?.('form[data-form="add"] input[name="q"]') && e.target.value.trim()) drawAC(e.target.value); });
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches?.('[data-go]')) location.hash = e.target.dataset.go;
  if (e.key === 'Escape') { closeAC(); closeSheet(); closeSwipes(); if (EDIT) { EDIT = false; watchPage(); return; } tourEnd(); }
});

function closeSwipes(except) {
  document.querySelectorAll('.swrow.open, .swrow.drag').forEach(el => {
    if (el === except) return;
    el.classList.remove('open', 'drag');
    const c = el.querySelector('.card'); if (c) c.style.transform = '';
  });
}
const SW = { row: null, x: 0, y: 0, dx: 0, axis: '', t: 0, lp: 0, suppress: false };
function swRow(e) { return e.target.closest?.('#list .swrow'); }
function swEnd(open) {
  const row = SW.row; if (!row) return;
  const card = row.querySelector('.card');
  row.classList.remove('drag');
  if (open) { closeSwipes(row); row.classList.add('open'); if (card) card.style.transform = 'translateX(-88px)'; }
  else { row.classList.remove('open'); if (card) card.style.transform = ''; }
  SW.row = null; SW.axis = '';
}
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const row = swRow(e);
  if (!row || e.target.closest('[data-act]')) return;
  SW.row = row; SW.x = e.clientX; SW.y = e.clientY; SW.dx = 0; SW.axis = ''; SW.t = Date.now();
  clearTimeout(SW.lp);
  SW.lp = setTimeout(() => { // 长按进入编辑，避免误点进详情
    if (SW.row !== row || SW.axis === 'x') return;
    SW.row = null;
    SW.suppress = true; if (!EDIT) { EDIT = true; watchPage(); toast('已进入编辑，可以删除或改分组'); }
  }, 520);
}, { passive: true });
document.addEventListener('pointermove', e => {
  if (!SW.row) return;
  const dx = e.clientX - SW.x, dy = e.clientY - SW.y;
  if (!SW.axis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
    SW.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    clearTimeout(SW.lp);
    if (SW.axis === 'y') { SW.row = null; return; }
    closeSwipes(SW.row);
    SW.row.classList.add('drag');
  }
  if (SW.axis !== 'x') return;
  SW.dx = dx;
  const card = SW.row.querySelector('.card');
  if (card) card.style.transform = `translateX(${Math.max(-88, Math.min(0, dx))}px)`;
}, { passive: true });
document.addEventListener('pointerup', e => {
  clearTimeout(SW.lp);
  if (!SW.row || SW.axis !== 'x') { SW.row = null; SW.axis = ''; return; }
  SW.suppress = true; swEnd(SW.dx < -48);
}, { passive: true });
document.addEventListener('pointercancel', () => { clearTimeout(SW.lp); if (SW.row && SW.axis === 'x') swEnd(false); else { SW.row = null; SW.axis = ''; } }, { passive: true });
document.addEventListener('submit', e => { e.preventDefault(); FORMS[e.target.dataset.form]?.(e.target); });
// 横向滚动条滑到最右时去掉渐隐提示（scroll 不冒泡，用捕获）
document.addEventListener('scroll', e => {
  const t = e.target;
  if (t.classList?.contains('fade')) t.classList.toggle('end', t.scrollLeft + t.clientWidth >= t.scrollWidth - 4);
}, true);
// 先把持久缓存读进内存再画首屏（IndexedDB 通常几十毫秒；最多等 0.8 秒，超时就先画骨架，读完的缓存下次请求时再用）
Promise.race([cacheBoot(), new Promise(r => setTimeout(r, 800))]).then(() => {
  applyTheme(); migrate(); loadQ(); route();
  if (REGROUPED) toast(`已补充各行业的常见股票并按行业分组，现在共 ${ME.watchlist.length} 只（janet 分组不变）`);
  navigator.storage?.persist?.().catch(() => {}); // 申请持久存储：Chrome/Firefox 空间紧张时不优先清掉自选

  if (!localStorage.tour) setTimeout(() => tour(0), 1200);
  setTimeout(() => prefetchRound().catch(() => {}), 4000);
});

// 多个标签页同时开着：别的标签页改了自选，这里同步过来；否则这里一保存就会用旧数据把那边的改动盖掉
window.addEventListener('storage', e => {
  if (e.key !== 'me' || !e.newValue) return;
  try { ME = cleanMe(JSON.parse(e.newValue)); } catch { return; }
  if (!$('.sheet-bg') && !EDIT) route();
});

// Service Worker：页面壳子网络优先（3 秒超时用缓存），带版本号的 JS 缓存优先；新版本 skipWaiting + clients.claim 立刻接管
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', e => { // 页面壳子先用缓存秒开；后台发现服务器上是新版本时给个小提示
    if (e.data?.type !== 'shell-updated' || $('.newv')) return;
    try { if (performance.now() < 6000 && !sessionStorage.upr) { sessionStorage.upr = 1; return location.reload(); } } catch {} // 刚打开 6 秒内发现新版：静默刷新一次直接用新版
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'newv', textContent: '有新版本，点这里刷新' });
    b.onclick = () => location.reload(); document.body.append(b);
  });
}

// 顶栏：滚动后出现发丝线和阴影（玻璃层与内容分开）
{ const top = $('.top'), f = () => top?.classList.toggle('scrolled', scrollY > 4); addEventListener('scroll', f, { passive: true }); f(); }
