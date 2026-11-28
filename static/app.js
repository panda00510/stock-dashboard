// 美股看盘 v2 前端：原生 JS + TradingView Lightweight Charts 5（static/lwc.js）
const LC = LightweightCharts;
const RANGES = { '5天': 5, '1月': 21, '3月': 63, '6月': 126, '1年': 252 }; // 交易日数
const MARKET = ['QQQ', 'VOO', '^VIX'];
const GROUPS = ['长线', '短线', '观察'];
const MA = { ma5: ['MA5', '#f5a524'], ma20: ['MA20', '#3b82f6'], ma50: ['MA50', '#c084fc'] };
const CMPC = ['#2962ff', '#f5a524', '#e879f9'];
const SYM = /^\^?[A-Z0-9][A-Z0-9.\-=]{0,11}$/;
// 界面偏好、自选、分组、颜色都只存在访客自己的浏览器（localStorage），服务端不存任何用户数据
const ui = Object.assign({ rng: '1月', srng: '1月', mas: ['ma5', 'ma20', 'ma50'], view: 'card', group: '全部', sort: ['pct', -1], ssort: 'mc' },
  JSON.parse(localStorage.ui || '{}'));
const saveUi = () => (localStorage.ui = JSON.stringify(ui));
const DEFAULT_WATCH = ['NVDA', 'QQQ', 'TSLA', 'VOO', 'AMD', 'MU', 'GOOGL', 'AVGO', 'MRVL', 'SPCX'];
function cleanMe(m) { // 白名单校验：localStorage 可能被手改或来自旧版
  const seen = new Set(), wl = [];
  for (const x of Array.isArray(m?.watchlist) ? m.watchlist.slice(0, 200) : []) {
    const s = String(x?.sym ?? '').toUpperCase();
    if (SYM.test(s) && !seen.has(s)) { seen.add(s); wl.push({ sym: s, group: GROUPS.includes(x.group) ? x.group : '观察' }); }
  }
  return { watchlist: wl, color: m?.color === 'cn' ? 'cn' : 'us' };
}
let ME = (() => {
  try { if (localStorage.me) return cleanMe(JSON.parse(localStorage.me)); } catch {}
  return cleanMe({ watchlist: DEFAULT_WATCH.map(sym => ({ sym, group: '观察' })) });
})();
let Q = {}, H = {}, CUR = null, charts = [];
const app = document.getElementById('app');
const $ = s => document.querySelector(s);

// ---------- 格式化 ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const enc = encodeURIComponent;
const nf = (x, d = 2) => x == null || isNaN(x) ? '—' : Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const f2 = x => nf(x, 2);
const sg = (x, d = 2) => x == null || isNaN(x) ? '—' : (x > 0 ? '+' : '') + nf(x, d);
const sp = x => x == null || isNaN(x) ? '—' : sg(x) + '%';
const cls = x => x == null || isNaN(x) || x === 0 ? '' : x > 0 ? 'up' : 'dn';
const vol = x => x == null ? '—' : x >= 1e8 ? nf(x / 1e8) + '亿' : x >= 1e4 ? nf(x / 1e4) + '万' : nf(x, 0);
const sgt = ts => new Date(ts * 1000).toLocaleString('zh-CN', { timeZone: 'Asia/Singapore', hour12: false, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const colors = () => ME?.color === 'cn' ? ['#f6465d', '#2ebd85'] : ['#2ebd85', '#f6465d']; // [涨, 跌]

function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: msg });
  document.body.append(t);
  setTimeout(() => t.remove(), 2400);
}

// ---------- 数据 ----------
async function api(path) {
  const r = await fetch(path);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || '请求失败 ' + r.status);
  return j;
}
const fresh = x => x && Date.now() - x._t < 300e3; // 前端也缓存 5 分钟
async function loadQuotes(syms, force) {
  const need = syms.filter(s => force || !fresh(Q[s]));
  if (!need.length) return;
  for (const q of await api('/api/quotes?s=' + enc(need.join(',')))) Q[q.sym] = { ...q, _t: Date.now() };
}
async function loadHist(s) {
  if (!fresh(H[s])) H[s] = { ...await api('/api/history?s=' + enc(s)), _t: Date.now() };
  return H[s];
}
function saveMe() {
  ME = cleanMe(ME);
  try { localStorage.me = JSON.stringify(ME); } catch (e) { toast('保存失败：' + e.message); }
}
// ---------- 路由 ----------
async function route() {
  charts.forEach(c => c.remove()); charts = []; CUR = null;
  document.querySelector('.sheet-bg')?.remove();
  const [u, d] = colors();
  document.documentElement.style.setProperty('--up', u);
  document.documentElement.style.setProperty('--dn', d);
  const [, page, sym, tab] = location.hash.split('/');
  window.scrollTo(0, 0);
  if (page === 's' && sym) return detail(decodeURIComponent(sym).toUpperCase(), TABS.some(([k]) => k === tab) ? tab : 'daily');
  if (page === 'sectors') return sectors(decodeURIComponent(sym || ''));
  return home();
}
window.addEventListener('hashchange', route);
setInterval(() => { // 每 5 分钟刷新首页报价
  if (location.hash.startsWith('#/s/') || location.hash.startsWith('#/sectors')) return;
  loadQuotes(allSyms(), true).then(drawHome).catch(() => {});
}, 300e3);

// 简洁熊猫头 logo（内联 SVG，无外部素材）
const PANDA = `<svg class="panda" viewBox="0 0 40 40" width="30" height="30" aria-hidden="true">
  <circle cx="9" cy="9" r="6.5" fill="#12151c"/><circle cx="31" cy="9" r="6.5" fill="#12151c"/>
  <circle cx="20" cy="21" r="15.5" fill="#f4f6fa"/>
  <ellipse cx="13.2" cy="19.5" rx="4.2" ry="5.4" transform="rotate(20 13.2 19.5)" fill="#12151c"/>
  <ellipse cx="26.8" cy="19.5" rx="4.2" ry="5.4" transform="rotate(-20 26.8 19.5)" fill="#12151c"/>
  <circle cx="13.6" cy="19.6" r="1.5" fill="#fff"/><circle cx="26.4" cy="19.6" r="1.5" fill="#fff"/>
  <ellipse cx="20" cy="25.5" rx="2.6" ry="1.9" fill="#12151c"/>
  <path d="M16.6 29.2q3.4 2.8 6.8 0" fill="none" stroke="#12151c" stroke-width="1.5" stroke-linecap="round"/></svg>`;

function shell(active, inner) {
  app.innerHTML = `<header class="top"><a class="logo" href="#/" aria-label="Panda 看盘 首页">${PANDA}<span>Panda <i>看盘</i></span></a>
    <nav><a href="#/" class="${active === 'home' ? 'on' : ''}">自选</a><a href="#/sectors" class="${active === 'sectors' ? 'on' : ''}">板块</a></nav>
    <button class="icon" data-act="settings" aria-label="设置">⚙︎</button></header><main>${inner}</main>`;
}

// ---------- 首页 ----------
const allSyms = () => [...MARKET, ...ME.watchlist.map(w => w.sym)];

async function home() {
  const counts = g => g === '全部' ? ME.watchlist.length : ME.watchlist.filter(w => w.group === g).length;
  shell('home', `
    <form class="search" data-form="add"><input name="q" placeholder="输入代码加入自选，如 TSLA" autocomplete="off" autocapitalize="characters" enterkeyhint="go" aria-label="股票代码">
      <button class="primary">加入</button></form>
    <div class="strip" id="strip">${MARKET.map(s => `<div class="mk"><div class="s">${s.replace('^', '')}</div><div class="p mono mute">…</div></div>`).join('')}</div>
    <div class="bar"><div class="scroll">${['全部', ...GROUPS].map(g =>
      `<button class="chip ${ui.group === g ? 'on' : ''}" data-act="group" data-v="${g}">${g}<span>${counts(g)}</span></button>`).join('')}</div>
      <div class="seg2"><button data-act="view" data-v="card" class="${ui.view === 'card' ? 'on' : ''}">卡片</button><button data-act="view" data-v="table" class="${ui.view === 'table' ? 'on' : ''}">表格</button></div></div>
    <div id="list"><div class="empty">加载行情中…</div></div>`);
  try { await loadQuotes(allSyms()); } catch (e) { if ($('#list')) $('#list').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  drawHome();
}

function drawHome() {
  if (!$('#list')) return;
  $('#strip').innerHTML = MARKET.map(s => {
    const q = Q[s];
    return `<div class="mk" data-go="#/s/${enc(s)}"><div class="s">${s === '^VIX' ? 'VIX 恐慌' : s}</div>
      <div class="p mono">${q ? f2(q.price) : '—'}</div><div class="c mono ${cls(q?.pct)}">${q ? sp(q.pct) : ''}</div></div>`;
  }).join('');
  const list = ME.watchlist.filter(w => ui.group === '全部' || w.group === ui.group);
  if (!list.length) { $('#list').innerHTML = `<div class="empty">这个分组还没有股票，在上方输入代码加入。</div>`; return; }
  $('#list').innerHTML = ui.view === 'table' ? table(list) : `<div class="cards">${list.map(card).join('')}</div>`;
}

function spark(arr) {
  const a = (arr || []).filter(x => x != null);
  if (a.length < 2) return '<svg class="spark"></svg>';
  const lo = Math.min(...a), hi = Math.max(...a), k = hi - lo || 1;
  const pts = a.map((y, i) => `${(i / (a.length - 1) * 100).toFixed(2)},${(28 - (y - lo) / k * 26).toFixed(2)}`).join(' ');
  const c = a.at(-1) >= a[0] ? 'var(--up)' : 'var(--dn)', id = 'g' + Math.random().toString(36).slice(2, 8);
  return `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".25"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
    <polygon points="0,30 ${pts} 100,30" fill="url(#${id})"/>
    <polyline points="${pts}" fill="none" stroke="${c}" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}

function card(w) {
  const q = Q[w.sym], s = esc(w.sym);
  const more = `<button class="icon more" data-act="more" data-sym="${s}" aria-label="分组或删除">⋯</button>`;
  if (!q) return `<article class="card"><div class="c-top"><div class="c-id"><b class="sym">${s}</b><div class="nm">暂无数据</div></div>${more}</div></article>`;
  const rs = q.rsi;
  return `<article class="card" data-go="#/s/${enc(w.sym)}" role="link" tabindex="0">
    <div class="c-top"><div class="c-id"><div><b class="sym">${s}</b><span class="pill">${w.group}</span></div><div class="nm">${esc(q.name)}</div></div>
      <div class="c-px"><div class="px mono">${f2(q.price)}</div><div class="badge ${cls(q.pct)}">${sp(q.pct)}</div></div>${more}</div>
    ${spark(q.spark)}
    <div class="c-meta"><span>1月 <b class="mono ${cls(q.m1)}">${sp(q.m1)}</b></span>
      <span>RSI <b class="mono ${rs > 70 ? 'up' : rs < 30 ? 'dn' : ''}">${nf(rs, 1)}</b></span>
      <span title="52 周区间位置">52周<i class="bar52"><em style="left:${q.pos52}%"></em></i><b class="mono">${nf(q.pos52, 0)}%</b></span></div>
  </article>`;
}

const TCOLS = [['sym', '代码'], ['price', '现价'], ['pct', '涨跌幅'], ['m1', '1月'], ['rsi', 'RSI'], ['pos52', '52周位置'], ['group', '分组']];
function table(list) {
  const [k, dir] = ui.sort;
  const val = w => k === 'sym' ? w.sym : k === 'group' ? w.group : Q[w.sym]?.[k];
  const rows = [...list].sort((a, b) => {
    const x = val(a), y = val(b);
    if (x == null) return 1; if (y == null) return -1;
    return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir;
  });
  return `<div class="tw"><table><thead><tr>${TCOLS.map(([c, t]) =>
    `<th data-act="sort" data-v="${c}" class="${c === k ? 'on' : ''}">${t}${c === k ? (dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(w => {
      const q = Q[w.sym] || {};
      return `<tr data-go="#/s/${enc(w.sym)}"><td><b>${esc(w.sym)}</b><div class="nm" style="max-width:130px">${esc(q.name || '')}</div></td>
        <td class="mono">${f2(q.price)}</td><td class="mono ${cls(q.pct)}">${sp(q.pct)}</td><td class="mono ${cls(q.m1)}">${sp(q.m1)}</td>
        <td class="mono">${nf(q.rsi, 1)}</td><td class="mono">${nf(q.pos52, 0)}%</td><td>${w.group}</td></tr>`;
    }).join('')}</tbody></table></div><div class="note">点列头排序；左右滑动看更多列。</div>`;
}

// ---------- 个股详情（给非专业用户看的版本）----------
const TABS = [['daily', '日线'], ['ind', '技术指标'], ['cmp', '对比']];
const stat = ([k, v, s]) => `<div class="st"><div class="k">${k}</div><div class="v mono">${v}</div><div class="s">${s || '&nbsp;'}</div></div>`;
const SRNG = ['1天', '1月', '3月', '1年', '5年'];
const SDAYS = { '1月': 21, '3月': 63, '1年': 252 };
const SER = {}, INFO = {};
const MKT = [['QQQ', '纳指(QQQ)'], ['VOO', '标普500(VOO)']];

async function loadSeries(sym, r) {
  const k = sym + '|' + r;
  if (!fresh(SER[k])) SER[k] = { ...await api(`/api/series?s=${enc(sym)}&r=${r}`), _t: Date.now() };
  return SER[k];
}
async function loadInfo(sym) {
  if (!INFO[sym]) INFO[sym] = await api('/api/info?s=' + enc(sym));
  return INFO[sym];
}

// 从日线算出详情页要用的各项数字
function calcFacts(d, sym) {
  const n = d.c.length, last = n - 1, px = d.c[last];
  const cut = new Date(d.d[last]); cut.setFullYear(cut.getFullYear() - 1);
  const cs = cut.toISOString().slice(0, 10);
  const yi = d.d.map((t, i) => i).filter(i => d.d[i] > cs);
  const hi = Math.max(...yi.map(i => d.h[i])), lo = Math.min(...yi.map(i => d.l[i]));
  const rets = yi.map(i => d.pct[i]).filter(x => x != null);
  const mean = rets.reduce((s, x) => s + x, 0) / (rets.length || 1);
  const sd = Math.sqrt(rets.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, rets.length - 1));
  const v20 = d.v.slice(-21, -1).filter(x => x != null);
  const vavg = v20.reduce((s, x) => s + x, 0) / (v20.length || 1);
  return {
    px, hi, lo, short: d.short,
    m1: n > 22 ? (px / d.c[last - 21] - 1) * 100 : null,
    toHi: (px / hi - 1) * 100, fromLo: (px / lo - 1) * 100, pos: hi === lo ? 50 : (px - lo) / (hi - lo) * 100,
    vol: rets.length > 20 ? sd * Math.sqrt(252) : null,
    rsi: d.rsi[last], vr: vavg > 0 && d.v[last] != null ? d.v[last] / vavg : null,
  };
}
const arrow = x => x > 0 ? '▲' : x < 0 ? '▼' : '–';
const money = x => x == null ? '—' : x >= 1e12 ? nf(x / 1e12, 2) + ' 万亿美元' : x >= 1e8 ? nf(x / 1e8, 0) + ' 亿美元' : nf(x / 1e6, 0) + ' 百万美元';

function heroHtml(d) {
  const i = d.c.length - 1, p = d.pct[i], c = cls(p);
  return `<div class="price mono">${f2(d.c[i])}<small>USD</small></div>
    <div class="chgrow ${c}"><span class="arr">${arrow(p)}</span><span class="mono">${sg(d.chg[i])}</span><span class="chip2 mono">${sp(p)}</span><span class="when">较上一交易日</span></div>
    <div class="sub">最新交易日 ${d.d[i]}（美股日期）· 更新于 ${sgt(d.ts)} 新加坡时间 · 免费延迟数据${d.stale ? ' · <span class="dn">拉取失败，显示旧缓存</span>' : ''}</div>`;
}

async function detail(sym, tab) {
  const inW = ME.watchlist.some(w => w.sym === sym);
  shell('', `<div class="back"><a class="icon" href="#/" aria-label="返回">‹</a>
      <div class="t"><b class="sym">${esc(sym.replace('^', ''))}</b> <div class="nm" id="dname"></div></div>
      <button class="star ${inW ? 'on' : ''}" data-act="star" data-sym="${esc(sym)}">${inW ? '★ 已自选' : '☆ 加自选'}</button></div>
    <div id="hero" class="hero"><div class="empty">加载中…</div></div>`);
  let d;
  try { d = await loadHist(sym); } catch (e) { $('#hero') && ($('#hero').innerHTML = `<div class="empty">${esc(e.message)}：${esc(sym)}</div>`); return; }
  if (!$('#hero')) return;
  const me = CUR = { sym, d, tab, cmp: CUR?.sym === sym ? CUR.cmp : defaultCmp(sym), F: calcFacts(d, sym), srng: ui.srng };
  $('#dname').textContent = d.name;
  $('#hero').innerHTML = heroHtml(d);
  $('main').insertAdjacentHTML('beforeend', `
    <section class="sumcard" id="sum"></section>
    <section class="panel simple">
      <div class="srange">${SRNG.map(r => `<button data-act="srng" data-v="${r}" class="${ui.srng === r ? 'on' : ''}">${r}</button>`).join('')}</div>
      <div class="rhead" id="rhead">&nbsp;</div>
      <div class="chart simple" id="schart"></div>
      <div class="note" id="snote"></div>
    </section>
    <section id="metrics"></section>
    <button class="protog" data-act="pro" aria-expanded="false"><span>专业图表（K 线、均线、成交量、技术指标）</span><i>▾</i></button>
    <div id="pro" hidden>
      <div class="seg scroll">${Object.keys(RANGES).map(r => `<button data-act="rng" data-v="${r}" class="${ui.rng === r ? 'on' : ''}">${r}</button>`).join('')}</div>
      <div class="dgrid"><div class="panel"><div class="legend mono" id="lg"></div><div class="chart" id="chart"></div>
        <div class="matog">${Object.entries(MA).map(([k, [t, c]]) => `<button data-act="ma" data-v="${k}" style="--c:${c}" class="${ui.mas.includes(k) ? 'on' : ''}">${t}</button>`).join('')}</div></div>
        <div class="stats" id="stats"></div></div>
      <div class="tabs scroll">${TABS.map(([k, t]) =>
        `<button data-act="tab" data-v="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div id="tab"></div>
    </div>`);
  drawSummary(); drawMetrics(); drawSimple();
  if (tab !== 'daily' || location.hash.split('/')[3]) ACT.pro(); // 链接里指定了专业页签就直接展开
  Promise.allSettled([loadInfo(sym), loadQuotes(MKT.map(m => m[0]).filter(s => s !== sym))]).then(() => {
    if (CUR !== me) return;
    drawSummary(); drawMetrics();
  });
}

// 估值/风险标签：[文字, 样式]
const TG = { low: ['偏低', 'low'], ok: ['正常', 'good'], hi: ['偏高', 'warn'], good: ['好', 'good'], mid: ['一般', 'ok'], bad: ['差', 'bad'] };
const band = (x, a, b) => x < a ? TG.low : x > b ? TG.hi : TG.ok;

function marketCompare(F, sym) {
  const out = MKT.filter(([s]) => s !== sym && Q[s]?.m1 != null).map(([s, nm]) => ({ s, nm, m1: Q[s].m1, diff: F.m1 - Q[s].m1 }));
  return out;
}

function drawSummary() {
  const el = $('#sum'); if (!el) return;
  const { d, sym, F } = CUR, i = d.c.length - 1, p = d.pct[i], I = INFO[sym] || {};
  const name = esc(sym.replace('^', ''));
  const go = x => x >= 0 ? '涨' : '跌';
  const lines = [];
  lines.push(`<li><b>今天</b>${go(p)}了 <b class="${cls(p)}">${nf(Math.abs(p))}%</b>。</li>`);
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
  lines.push(`<li><b>52 周位置</b>${F.toHi > -1 ? '现价就在 52 周最高点附近' : `离 52 周最高点还差 <b>${nf(Math.abs(F.toHi), 1)}%</b>`}，比 52 周最低点高 ${nf(F.fromLo, 0)}%。${F.short ? '（上市不足一年，按已有数据算）' : ''}</li>`);
  if (F.vol != null) {
    const w = F.vol < 25 ? '起伏比较小，走势相对平稳' : F.vol < 45 ? '起伏中等' : '起伏很大，涨跌都比较剧烈';
    lines.push(`<li><b>波动</b>过去一年价格大约上下波动 ${nf(F.vol, 0)}%，${w}。</li>`);
  }
  if (I.trailingPE > 0) {
    const t = band(I.trailingPE, 15, 30)[0];
    lines.push(`<li><b>估值</b>市盈率 ${nf(I.trailingPE, 1)} 倍，在常见范围里算${t}。</li>`);
  } else if (I.trailingPE === undefined && I.quoteType === 'EQUITY') {
    /* 还没加载到 */
  } else if (I.quoteType === 'EQUITY' && I.trailingPE == null) {
    lines.push(`<li><b>估值</b>目前没有市盈率（通常是公司还没盈利）。</li>`);
  }
  el.innerHTML = `<h3>一句话看懂 ${name}</h3><ul>${lines.join('')}</ul><div class="fine">根据公开行情自动整理，只是帮你读数据，不构成投资建议。</div>`;
}

function metricCard({ k, v, tag, why, wide, extra }) {
  return `<div class="mc ${wide ? 'wide' : ''}"><div class="mh"><span class="mk2">${k}</span>${tag ? `<span class="tg ${tag[1]}">${tag[0]}</span>` : ''}</div>
    <div class="mv mono">${v}</div>${extra || ''}<div class="mw">${why}</div></div>`;
}

function drawMetrics() {
  const el = $('#metrics'); if (!el) return;
  const { sym, F, d } = CUR, I = INFO[sym] || {}, ms = [];
  const bar = `<div class="rbar"><div class="rb-track"><em style="left:${Math.min(100, Math.max(0, F.pos))}%"></em></div>
    <div class="rb-l mono"><span>最低 ${f2(F.lo)}</span><span>现价 ${f2(F.px)}</span><span>最高 ${f2(F.hi)}</span></div></div>`;
  ms.push({ k: '52 周价格区间', v: `在区间的 ${nf(F.pos, 0)}% 位置`, tag: F.pos < 25 ? TG.low : F.pos > 75 ? TG.hi : TG.ok, wide: true, extra: bar,
    why: `过去一年的最低到最高价。越靠右说明越接近一年里的高点${F.short ? '（上市不满一年）' : ''}。` });
  if (I.marketCap) ms.push({ k: '市值', v: money(I.marketCap), tag: I.marketCap >= 2e11 ? ['超大公司', 'ok'] : I.marketCap >= 1e10 ? ['大公司', 'ok'] : ['中小公司', 'ok'],
    why: '公司整体值多少钱（股价 × 总股数）。越大通常越稳，但成长空间也小些。' });
  if (I.trailingPE != null) ms.push({ k: '市盈率 PE', v: I.trailingPE > 0 ? nf(I.trailingPE, 1) + ' 倍' : '亏损', tag: I.trailingPE > 0 ? band(I.trailingPE, 15, 30) : TG.bad,
    why: '花多少年的利润能“买下”这家公司。越高说明越贵、市场预期越高；一般 15–30 算正常。' });
  if (I.forwardPE > 0) ms.push({ k: '预期市盈率', v: nf(I.forwardPE, 1) + ' 倍', tag: band(I.forwardPE, 15, 30),
    why: '按分析师预测的明年利润算的市盈率，比上面那个更看未来。' });
  if (F.vol != null) ms.push({ k: '波动率（年化）', v: nf(F.vol, 0) + '%', tag: F.vol < 25 ? TG.low : F.vol > 45 ? TG.hi : TG.ok,
    why: '价格一年里上下晃动的幅度。越高越刺激也越吓人，持有时心理压力更大。' });
  if (I.beta != null) ms.push({ k: '贝塔 Beta', v: nf(I.beta, 2), tag: band(I.beta, 0.8, 1.3),
    why: `和大盘比的敏感度：大盘涨跌 1%，它大约涨跌 ${nf(I.beta, 1)}%。大于 1 比大盘更激烈。` });
  if (F.rsi != null) ms.push({ k: '冷热度 RSI', v: nf(F.rsi, 0), tag: band(F.rsi, 30, 70),
    why: '0–100 的“冷热温度计”：高于 70 说明短期涨得猛、可能过热；低于 30 说明跌得猛、可能过冷。' });
  if (I.profitMargins != null) ms.push({ k: '利润率', v: nf(I.profitMargins * 100, 1) + '%', tag: I.profitMargins > 0.2 ? TG.good : I.profitMargins >= 0.05 ? TG.mid : TG.bad,
    why: '每卖 100 元东西，最后能赚多少。越高说明公司越赚钱。' });
  if (I.revenueGrowth != null) ms.push({ k: '收入增长', v: sp(I.revenueGrowth * 100), tag: I.revenueGrowth > 0.15 ? TG.good : I.revenueGrowth >= 0 ? TG.mid : TG.bad,
    why: '最近一年收入比上年多了（或少了）多少，反映公司在不在长大。' });
  if (I.dividendYield != null && I.dividendYield > 0) ms.push({ k: '股息率', v: nf(I.dividendYield, 2) + '%', tag: I.dividendYield >= 3 ? TG.hi : I.dividendYield >= 1 ? TG.ok : TG.low,
    why: '每年公司分红相当于股价的百分之几，类似“持股的利息”。' });
  if (F.vr != null) ms.push({ k: '今日成交量', v: nf(F.vr, 1) + ' 倍', tag: F.vr > 1.5 ? TG.hi : F.vr < 0.6 ? TG.low : TG.ok,
    why: '相比最近 20 天的平均成交量。明显放大说明今天关注的人多。（盘中数据可能偏低）' });
  const mk = F.m1 != null ? marketCompare(F, sym) : [];
  if (mk.length) {
    const avg = mk.reduce((s, m) => s + m.diff, 0) / mk.length;
    ms.push({ k: '近 1 个月 vs 大盘', v: `<span class="${cls(F.m1)}">${sp(F.m1)}</span>`, tag: avg > 1 ? TG.good : avg < -1 ? TG.bad : TG.mid,
      why: `${mk.map(m => `${m.nm} ${sp(m.m1)}`).join('，')}。跑赢大盘说明最近比整体市场更强。` });
  }
  el.innerHTML = `<h3 class="sec">关键指标，一看就懂</h3><div class="mgrid">${ms.map(metricCard).join('')}</div>
    <div class="note">标签只是对照常见范围的参考（偏低 / 正常 / 偏高，或 好 / 一般 / 差），不是买卖建议；不同行业的“正常”范围不一样。</div>`;
}

// ---------- 简易走势图（面积图）----------
async function drawSimple() {
  const me = CUR; if (!me || !$('#schart')) return;
  drop('schart');
  const r = ui.srng, { d, F } = me;
  let pts, base, intraday = r === '1天';
  try {
    if (intraday || r === '5年') {
      $('#rhead').innerHTML = '<span class="mute">加载走势…</span>';
      const s = await loadSeries(me.sym, intraday ? '1d' : '5y');
      if (CUR !== me || ui.srng !== r) return;
      pts = s.t.map((t, i) => ({ time: t, value: s.c[i] }));
      if (intraday) {
        const n = d.c.length, same = d.d[n - 1] === new Date(s.t.at(-1) * 1000).toISOString().slice(0, 10);
        base = same && n > 1 ? d.c[n - 2] : s.c[0];
      } else base = s.c[0];
    } else {
      const n = d.c.length, a = Math.max(0, n - SDAYS[r]);
      pts = d.d.slice(a).map((t, i) => ({ time: t, value: d.c[a + i] }));
      base = d.c[a];
    }
  } catch (e) { if (CUR === me && $('#rhead')) $('#rhead').innerHTML = `<span class="dn">${esc(e.message)}</span>`; return; }
  const [U, D] = colors();
  const last = pts.at(-1).value, up = last >= base, col = up ? U : D;
  const c = me.schart = mkChart($('#schart'), {
    layout: { background: { color: 'transparent' }, textColor: '#aab2c3', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 13, attributionLogo: false },
    grid: { vertLines: { visible: false }, horzLines: { color: '#1a2030' } },
    rightPriceScale: { borderVisible: false, minimumWidth: 56 },
    timeScale: { borderVisible: false, fixLeftEdge: true, fixRightEdge: true, timeVisible: intraday, secondsVisible: false },
    localization: { locale: 'zh-CN', dateFormat: 'yyyy-MM-dd' },
  });
  const s = c.addSeries(LC.AreaSeries, { lineColor: col, topColor: col + '55', bottomColor: col + '00', lineWidth: 3, priceLineVisible: false,
    crosshairMarkerRadius: 5, priceFormat: { type: 'price', precision: 2, minMove: 0.01 } });
  s.setData(pts);
  s.createPriceLine({ price: base, color: '#4b5466', lineStyle: LC.LineStyle.Dashed, lineWidth: 1, axisLabelVisible: false });
  c.timeScale().fitContent();
  const chg = (last / base - 1) * 100;
  const label = { '1天': '今天', '1月': '近 1 个月', '3月': '近 3 个月', '1年': '近 1 年', '5年': '近 5 年' }[r];
  const head = () => $('#rhead').innerHTML = `<span>${label}</span><b class="${cls(chg)}">${arrow(chg)} ${sp(chg)}</b><span class="mute">${f2(base)} → ${f2(last)}</span>`;
  head();
  const fmt = t => typeof t === 'number' ? new Date(t * 1000).toISOString().slice(5, 16).replace('T', ' ') : typeof t === 'string' ? t : `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`;
  c.subscribeCrosshairMove(p => {
    const v = p.seriesData?.get(s)?.value;
    if (p.time == null || v == null) return head();
    const x = (v / base - 1) * 100;
    $('#rhead').innerHTML = `<span>${fmt(p.time)}</span><b>${f2(v)}</b><b class="${cls(x)}">${sp(x)}</b>`;
  });
  $('#snote').textContent = intraday ? '时间为美东时间；虚线是上一交易日收盘价。' : '虚线是区间起点价格；手指按住图可以看每一天的价格。';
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
    autoSize: true,
    layout: { background: { color: 'transparent' }, textColor: '#7d8494', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: mobile ? 10 : 11,
      attributionLogo: false, panes: { separatorColor: '#232a38' } },
    grid: { vertLines: { color: '#1a2030' }, horzLines: { color: '#1a2030' } },
    rightPriceScale: { borderVisible: false, minimumWidth: mobile ? 48 : 64 },
    timeScale: { borderVisible: false, fixLeftEdge: true, fixRightEdge: true },
    crosshair: { mode: LC.CrosshairMode.Normal, vertLine: { labelBackgroundColor: '#2a3142' }, horzLine: { labelBackgroundColor: '#2a3142' } },
    handleScroll: { vertTouchDrag: false }, // 竖向滑动交给页面滚动，手指在图上也能翻页
    localization: { locale: 'zh-CN', dateFormat: 'yyyy-MM-dd' },
    ...extra,
  });
  charts.push(c);
  return c;
}
const drop = key => { if (CUR[key]) { CUR[key].remove(); charts = charts.filter(c => c !== CUR[key]); CUR[key] = null; } };

function drawMain() {
  drop('chart');
  const { d } = CUR, [a, b] = span(), [U, D] = colors();
  const c = CUR.chart = mkChart($('#chart'));
  const T = i => d.d[i], idx = [...Array(b - a).keys()].map(k => k + a);
  const candles = c.addSeries(LC.CandlestickSeries, {
    upColor: U, downColor: D, wickUpColor: U, wickDownColor: D, borderVisible: false, priceLineColor: '#7d8494',
  });
  candles.setData(idx.map(i => ({ time: T(i), open: d.o[i], high: d.h[i], low: d.l[i], close: d.c[i] })));
  for (const k of ui.mas) {
    const s = c.addSeries(LC.LineSeries, { color: MA[k][1], lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    s.setData(idx.map(i => d[k][i] == null ? { time: T(i) } : { time: T(i), value: d[k][i] }));
  }
  const v = c.addSeries(LC.HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: 'vol', priceLineVisible: false, lastValueVisible: false }, 1);
  v.setData(idx.map(i => ({ time: T(i), value: d.v[i] ?? 0, color: ((d.chg[i] ?? 0) >= 0 ? U : D) + '99' })));
  v.priceScale().applyOptions({ scaleMargins: { top: 0.15, bottom: 0 } }); // 叠加刻度不画轴：量的刻度会和价格刻度挤在一起，数值看图例
  c.panes()[1]?.setStretchFactor(0.28);
  c.timeScale().fitContent();
  const pos = Object.fromEntries(idx.map(i => [T(i), i]));
  const legend = i => {
    $('#lg').innerHTML = `<span>${d.d[i]}</span><span>开 <b>${f2(d.o[i])}</b></span><span>高 <b>${f2(d.h[i])}</b></span><span>低 <b>${f2(d.l[i])}</b></span>
      <span>收 <b class="${cls(d.chg[i])}">${f2(d.c[i])}</b></span><span class="${cls(d.pct[i])}">${sp(d.pct[i])}</span><span>量 <b>${vol(d.v[i])}</b></span>
      ${ui.mas.map(k => `<span style="color:${MA[k][1]}">${MA[k][0]} ${f2(d[k][i])}</span>`).join('')}`;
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
  const amps = r.map(i => d.amp[i]).filter(x => x != null), amp = amps.reduce((s, x) => s + x, 0) / (amps.length || 1);
  const cut = new Date(d.d[last]); cut.setFullYear(cut.getFullYear() - 1);
  const y = d.d.map((t, i) => i).filter(i => d.d[i] > cut.toISOString().slice(0, 10));
  const yh = Math.max(...y.map(i => d.h[i])), yl = Math.min(...y.map(i => d.l[i])), star = d.short ? '*' : '';
  const rs = d.rsi[last];
  $('#stats').innerHTML = [
    [`${ui.rng}涨跌幅`, `<span class="${cls(ret)}">${sp(ret)}</span>`, `${b - a} 个交易日`],
    ['区间最高', f2(d.h[hi]), d.d[hi]],
    ['区间最低', f2(d.l[lo]), d.d[lo]],
    ['平均日振幅', nf(amp) + '%', '(高−低)/前收'],
    ['最大单日涨', `<span class="up">${sp(d.pct[mx])}</span>`, d.d[mx]],
    ['最大单日跌', `<span class="dn">${sp(d.pct[mn])}</span>`, d.d[mn]],
    ['52周最高' + star, f2(yh), `现价距离 ${sp((d.c[last] / yh - 1) * 100)}`],
    ['52周最低' + star, f2(yl), `现价距离 ${sp((d.c[last] / yl - 1) * 100)}`],
    ['RSI(14)', `<span class="${rs > 70 ? 'up' : rs < 30 ? 'dn' : ''}">${nf(rs)}</span>`, rs > 70 ? '超买' : rs < 30 ? '超卖' : '中性'],
  ].map(([k, v, s]) => stat([k, v, s])).join('') +
    (d.short ? `<div class="note" style="grid-column:1/-1">* 上市不足 52 周（共 ${d.c.length} 个交易日），按可用数据计算；MA50 不足 50 日的部分为空。</div>` : '');
}

function drawTab() {
  drop('sub');
  const el = $('#tab'), { d, sym } = CUR, [a, b] = span();
  const r = [...Array(b - a).keys()].map(k => k + a);
  if (CUR.tab === 'daily') {
    el.innerHTML = `<div class="tbar"><span>${ui.rng} · ${r.length} 个交易日（新→旧）</span><button class="small" data-act="csv">导出 CSV</button></div>
      <div class="tw"><table><thead><tr><th>日期</th><th>开盘</th><th>最高</th><th>最低</th><th>收盘</th><th>涨跌额</th><th>涨跌幅</th><th>振幅</th><th>成交量</th><th>成交额</th></tr></thead>
      <tbody>${[...r].reverse().map(i => `<tr><td class="mono">${d.d[i]}</td><td class="mono">${f2(d.o[i])}</td><td class="mono">${f2(d.h[i])}</td>
        <td class="mono">${f2(d.l[i])}</td><td class="mono">${f2(d.c[i])}</td><td class="mono ${cls(d.chg[i])}">${sg(d.chg[i])}</td>
        <td class="mono ${cls(d.pct[i])}">${sp(d.pct[i])}</td><td class="mono">${nf(d.amp[i])}%</td><td class="mono">${vol(d.v[i])}</td><td class="mono">${vol(d.amt[i])}</td></tr>`).join('')}</tbody></table></div>`;
  } else if (CUR.tab === 'ind') {
    const l = b - 1, dif = d.dif[l], dea = d.dea[l], rs = d.rsi[l];
    el.innerHTML = `<div class="stats" style="margin-bottom:10px">${[
      ['RSI(14)', nf(rs), rs > 70 ? '超买区（>70）' : rs < 30 ? '超卖区（<30）' : '中性区（30–70）'],
      ['MACD DIF', nf(dif), 'EMA12 − EMA26'], ['DEA', nf(dea), 'DIF 的 9 日 EMA'],
      ['柱', `<span class="${cls(d.macd[l])}">${sg(d.macd[l])}</span>`, dif > dea ? 'DIF 在 DEA 上方（偏多）' : 'DIF 在 DEA 下方（偏空）'],
    ].map(stat).join('')}</div><div class="panel"><div class="legend mono" id="lg2">上：RSI(14)，虚线 70 / 30 · 下：MACD(12,26,9)</div><div class="chart sm" id="sub"></div></div>`;
    const c = CUR.sub = mkChart($('#sub')), [U, D] = colors(), T = i => d.d[i];
    const line = (k, color, pane) => {
      const s = c.addSeries(LC.LineSeries, { color, lineWidth: 1.5, priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false }, pane);
      s.setData(r.map(i => d[k][i] == null ? { time: T(i) } : { time: T(i), value: d[k][i] }));
      return s;
    };
    const rl = line('rsi', '#c084fc', 0);
    for (const p of [70, 30]) rl.createPriceLine({ price: p, color: '#4b5466', lineStyle: LC.LineStyle.Dashed, lineWidth: 1, axisLabelVisible: false });
    const hist = c.addSeries(LC.HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, 1);
    hist.setData(r.map(i => ({ time: T(i), value: d.macd[i] ?? 0, color: (d.macd[i] >= 0 ? U : D) + 'aa' })));
    line('dif', '#f5a524', 1); line('dea', '#3b82f6', 1);
    c.panes()[1]?.setStretchFactor(0.8);
    c.timeScale().fitContent();
  } else if (CUR.tab === 'cmp') {
    const pool = [...new Set([...ME.watchlist.map(w => w.sym), ...MARKET, ...CUR.cmp])].filter(s => s !== sym);
    el.innerHTML = `<div class="scroll" style="margin-bottom:10px">${pool.map(s =>
      `<button class="chip ${CUR.cmp.includes(s) ? 'on' : ''}" data-act="cmp" data-v="${esc(s)}">${esc(s.replace('^', ''))}</button>`).join('')}</div>
      <div class="panel"><div class="legend mono" id="lg3">加载中…</div><div class="chart sm" id="sub"></div></div>
      <div class="note">最多再选 2 只。以区间前一交易日收盘为 0%；各股按自己的交易日对齐。</div>`;
    drawCmp();
  }
}

async function drawCmp() {
  const tab = CUR;
  let all;
  try { all = await Promise.all([tab.sym, ...tab.cmp].map(loadHist)); } catch (e) { toast(e.message); return; }
  if (CUR !== tab || tab.tab !== 'cmp' || !$('#sub')) return;
  drop('sub');
  const c = CUR.sub = mkChart($('#sub'));
  const n = RANGES[ui.rng], last = [];
  all.forEach((d, k) => {
    const len = d.c.length, a = Math.max(0, len - n), base = d.c[a > 0 ? a - 1 : a];
    const s = c.addSeries(LC.LineSeries, { color: CMPC[k], lineWidth: 2, priceLineVisible: false,
      priceFormat: { type: 'custom', formatter: x => x.toFixed(2) + '%' } });
    const pts = d.d.slice(a).map((t, i) => ({ time: t, value: (d.c[a + i] / base - 1) * 100 }));
    s.setData(pts);
    last.push([d.sym, pts.at(-1)?.value, CMPC[k]]);
  });
  c.timeScale().fitContent();
  $('#lg3').innerHTML = last.map(([s, v, col]) => `<span><i class="dot" style="background:${col}"></i>${esc(s.replace('^', ''))} <b class="${cls(v)}">${sp(v)}</b></span>`).join('');
}

// ---------- 板块排行 ----------
let SECT = null;
async function sectors(key) {
  shell('sectors', `<h2 class="pg">板块排行 <span>各板块市值前 20 的美股</span></h2><div class="scroll secbar" id="secbar"></div><div id="seclist"><div class="empty">加载中…</div></div>`);
  try { SECT ??= await api('/sectors.json'); } catch (e) { $('#seclist').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const list = SECT.sectors;
  const cur = list.find(x => x.k === key) || list[0];
  if (!$('#secbar')) return;
  CUR = { sector: cur.k };
  $('#secbar').innerHTML = list.map(x => `<button class="chip ${x.k === cur.k ? 'on' : ''}" data-act="sec" data-v="${x.k}">${x.cn}</button>`).join('');
  $('#secbar .on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  try { await loadQuotes(cur.list.map(x => x.s)); } catch (e) { if (CUR?.sector === cur.k) $('#seclist').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (CUR?.sector === cur.k) drawSectors();
}

function drawSectors() {
  const el = $('#seclist'); if (!el || !SECT || !CUR?.sector) return;
  const sec = SECT.sectors.find(x => x.k === CUR.sector);
  const rows = sec.list.map((x, i) => ({ ...x, rank: i + 1, q: Q[x.s] }));
  if (ui.ssort === 'pct') rows.sort((a, b) => (b.q?.pct ?? -1e9) - (a.q?.pct ?? -1e9));
  const ps = rows.map(r => r.q?.pct).filter(x => x != null), avg = ps.reduce((s, x) => s + x, 0) / (ps.length || 1);
  const up = ps.filter(x => x > 0).length;
  el.innerHTML = `<div class="secsum"><div><span class="mute">${esc(sec.cn)}板块今天</span> <b class="mono ${cls(avg)}">${arrow(avg)} ${sp(avg)}</b></div>
      <div class="mute">${up} 涨 / ${ps.length - up} 跌（前 20 平均）</div></div>
    <div class="bar" style="margin-top:10px"><div class="mute" style="flex:1;font-size:13px">点任意一行看详情</div>
      <div class="seg2"><button data-act="ssort" data-v="mc" class="${ui.ssort !== 'pct' ? 'on' : ''}">按市值</button><button data-act="ssort" data-v="pct" class="${ui.ssort === 'pct' ? 'on' : ''}">按涨跌</button></div></div>
    <div class="rows">${rows.map(r => `<div class="row" data-go="#/s/${enc(r.s)}" role="link" tabindex="0">
      <span class="rk mono">${r.rank}</span>
      <div class="ri"><b class="sym">${esc(r.s)}</b><div class="nm">${esc(r.n)}</div><div class="mcap">市值 ${r.mc >= 1000 ? nf(r.mc / 1000, 1) + ' 万亿' : nf(r.mc * 10, 0) + ' 亿'}美元</div></div>
      <div class="rp"><div class="px mono">${r.q ? f2(r.q.price) : '—'}</div><div class="badge ${cls(r.q?.pct)}">${r.q ? sp(r.q.pct) : '—'}</div></div></div>`).join('')}</div>
    <div class="note">名单按市值挑选，更新于 ${esc(SECT.updated)}（市值是当时的快照）。行情约 5 分钟更新一次，免费延迟数据。</div>`;
}

// ---------- 交互 ----------
function sheet(html) {
  document.querySelector('.sheet-bg')?.remove();
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog">${html}</div>`;
  bg.addEventListener('click', e => e.target === bg && bg.remove());
  document.body.append(bg);
}
const closeSheet = () => document.querySelector('.sheet-bg')?.remove();

const ACT = {
  settings() {
    sheet(`<h3>设置</h3><div class="mute" style="font-size:13px">自选和设置只保存在本浏览器</div>
      <div class="k mute" style="font-size:13px;margin-top:6px">涨跌颜色</div>
      <div class="opts" style="grid-template-columns:1fr 1fr">
        <button class="o ${ME.color !== 'cn' ? 'on' : ''}" data-act="color" data-v="us">绿涨红跌</button>
        <button class="o ${ME.color === 'cn' ? 'on' : ''}" data-act="color" data-v="cn">红涨绿跌</button></div>
      <button class="o" data-act="close">关闭</button>`);
  },
  async color({ v }) { ME.color = v; closeSheet(); await saveMe(); route(); },
  close: closeSheet,
  group({ v }) { ui.group = v; saveUi(); home(); },
  view({ v }) { ui.view = v; saveUi(); home(); },
  sort({ v }) { ui.sort = ui.sort[0] === v ? [v, -ui.sort[1]] : [v, v === 'sym' || v === 'group' ? 1 : -1]; saveUi(); drawHome(); },
  more({ sym }) {
    const w = ME.watchlist.find(x => x.sym === sym);
    sheet(`<h3>${esc(sym)}</h3><div class="mute" style="font-size:13px">移到分组</div>
      <div class="opts">${GROUPS.map(g => `<button class="o ${w?.group === g ? 'on' : ''}" data-act="setgroup" data-sym="${esc(sym)}" data-v="${g}">${g}</button>`).join('')}</div>
      <button class="o del" data-act="del" data-sym="${esc(sym)}">从自选删除</button><button class="o" data-act="close">取消</button>`);
  },
  async setgroup({ sym, v }) { ME.watchlist.find(x => x.sym === sym).group = v; closeSheet(); await saveMe(); home(); },
  async del({ sym }) { ME.watchlist = ME.watchlist.filter(x => x.sym !== sym); closeSheet(); await saveMe(); toast(`已删除 ${sym}`); home(); },
  async star({ sym }, btn) {
    const inW = ME.watchlist.some(w => w.sym === sym);
    ME.watchlist = inW ? ME.watchlist.filter(w => w.sym !== sym) : [{ sym, group: '观察' }, ...ME.watchlist];
    await saveMe();
    btn.classList.toggle('on', !inW);
    btn.textContent = inW ? '☆ 加自选' : '★ 已自选';
  },
  srng({ v }, btn) {
    ui.srng = v; saveUi();
    btn.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
    drawSimple();
  },
  pro() {
    const el = $('#pro'), btn = $('.protog'); if (!el) return;
    const open = el.hidden;
    el.hidden = !open;
    btn.setAttribute('aria-expanded', open);
    btn.classList.toggle('open', open);
    if (open) drawAll(); else { drop('chart'); drop('sub'); }
  },
  sec({ v }) { location.hash = '#/sectors/' + v; },
  ssort({ v }) { ui.ssort = v; saveUi(); drawSectors(); },
  rng({ v }, btn) {
    ui.rng = v; saveUi();
    btn.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
    drawAll();
  },
  ma({ v }, btn) {
    ui.mas = ui.mas.includes(v) ? ui.mas.filter(x => x !== v) : [...ui.mas, v]; saveUi();
    btn.classList.toggle('on'); drawMain();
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
    const url = URL.createObjectURL(new Blob(['﻿' + head + '\n' + rows.join('\n')], { type: 'text/csv' })); // BOM：Excel 打开中文不乱码
    Object.assign(document.createElement('a'), { href: url, download: `${sym.replace('^', '')}_${ui.rng}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};

const FORMS = {
  async add(f) {
    const s = f.q.value.trim().toUpperCase();
    if (!s) return;
    if (!SYM.test(s)) return toast('代码格式不对');
    if (ME.watchlist.some(w => w.sym === s)) return toast(`${s} 已在自选中`);
    const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = '查询…';
    try { await loadQuotes([s]); } catch (e) { toast(e.message); }
    btn.disabled = false; btn.textContent = '加入';
    if (!Q[s]) return toast(`找不到 ${s} 的行情`);
    ME.watchlist.unshift({ sym: s, group: ui.group === '全部' ? '观察' : ui.group });
    await saveMe();
    toast(`已加入 ${s}`);
    home();
  },
};

document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (a) { e.preventDefault(); e.stopPropagation(); return ACT[a.dataset.act]?.(a.dataset, a); }
  const g = e.target.closest('[data-go]');
  if (g) location.hash = g.dataset.go;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches?.('[data-go]')) location.hash = e.target.dataset.go;
  if (e.key === 'Escape') closeSheet();
});
document.addEventListener('submit', e => { e.preventDefault(); FORMS[e.target.dataset.form]?.(e.target); });
route();
