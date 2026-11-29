// Panda 看盘前端：原生 JS + TradingView Lightweight Charts 5（static/lwc.js）
const LC = LightweightCharts;
const RANGES = { '5天': 5, '1月': 21, '3月': 63, '6月': 126, '1年': 252 }; // 交易日数
const MARKET = ['QQQ', 'VOO', '^VIX'];
const GROUPS = ['长线', '短线', '观察'];
const MA = { ma5: ['MA5', '#f5a524'], ma20: ['MA20', '#3b82f6'], ma50: ['MA50', '#c084fc'] };
const CMPC = ['#2962ff', '#f5a524', '#e879f9'];
const SYM = /^\^?[A-Z0-9][A-Z0-9.\-=]{0,11}$/;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 本地存储：自选/分组/颜色/界面偏好 + 行情缓存，都只在访客自己的浏览器，服务端不存任何用户数据
const LS = {
  get(k, d) { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage[k] = JSON.stringify(v); return true; } catch { return false; } },
};
const ui = Object.assign({ rng: '1月', srng: '1月', mas: ['ma5', 'ma20', 'ma50'], view: 'card', group: '全部', sort: ['pct', -1], ssort: 'mc' }, LS.get('ui', {}));
const saveUi = () => LS.set('ui', ui);
const DEFAULT_WATCH = ['NVDA', 'QQQ', 'TSLA', 'VOO', 'AMD', 'MU', 'GOOGL', 'AVGO', 'MRVL', 'SPCX'];
function cleanMe(m) { // 白名单校验：localStorage 可能被手改或来自旧版
  const seen = new Set(), wl = [];
  for (const x of Array.isArray(m?.watchlist) ? m.watchlist.slice(0, 200) : []) {
    const s = String(x?.sym ?? '').toUpperCase();
    if (SYM.test(s) && !seen.has(s)) { seen.add(s); wl.push({ sym: s, group: GROUPS.includes(x.group) ? x.group : '观察' }); }
  }
  return { watchlist: wl, color: m?.color === 'cn' ? 'cn' : 'us' };
}
let ME = localStorage.me ? cleanMe(LS.get('me', {})) : cleanMe({ watchlist: DEFAULT_WATCH.map(sym => ({ sym, group: '观察' })) });
// 上次拿到的报价（stale-while-revalidate：先用它画，再后台刷新）
let Q = Object.fromEntries(Object.entries(LS.get('qc', {})).filter(([k, q]) => SYM.test(k) && typeof q?.price === 'number'));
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
const hm = ts => new Date(ts * 1000).toLocaleTimeString('zh-CN', { timeZone: 'Asia/Singapore', hour12: false, hour: '2-digit', minute: '2-digit' });
const clamp = x => Math.min(100, Math.max(0, Number(x) || 0));
const colors = () => ME?.color === 'cn' ? ['#f6465d', '#2ebd85'] : ['#2ebd85', '#f6465d']; // [涨, 跌]
const heat = x => x > 70 ? 'hot' : x < 30 ? 'cold' : '';

function toast(msg) {
  $('.toast')?.remove();
  const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: msg });
  t.setAttribute('role', 'status');
  document.body.append(t);
  setTimeout(() => t.remove(), 2400);
}

// ---------- 图标 / 骨架 / 出错 ----------
const ICON = {
  back: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  more: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  star: (on, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>`,
  cloud: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 11 3.5 3.5 0 0 0 7 18z"/><path d="M12 11v3M12 16.5v.01"/></svg>',
  chart: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 4v16M17 4v16"/><rect x="5" y="8" width="4" height="7" rx="1"/><rect x="15" y="6" width="4" height="9" rx="1"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
};
const sk = (w, h, r = 8) => `<i class="sk" style="width:${w};height:${h}px;border-radius:${r}px"></i>`;
const WAKE = '<p class="wake">服务器刚醒来，正在取数据，请稍等…</p>';
const skCards = n => `<div class="cards">${Array(n).fill(`<div class="box card"><div class="skl">${sk('40%', 18)}${sk('60%', 13)}${sk('100%', 44)}${sk('70%', 13)}</div></div>`).join('')}</div>${WAKE}`;
const errBox = e => `<div class="err" role="alert">${ICON.cloud}<p>${esc(e?.message || e)}</p><button class="primary" data-act="retry">重试</button></div>`;

// ---------- 数据 ----------
// 冷启动的免费实例可能要几十秒：每个请求 25 秒超时，网络错误/超时/5xx 自动重试一次
async function api(path, tries = 2) {
  for (let k = 1; ; k++) {
    let r;
    try { r = await fetch(path, { signal: AbortSignal.timeout?.(25e3) }); }
    catch (e) {
      if (k < tries) continue;
      throw new Error(e?.name === 'TimeoutError' ? '服务器可能刚醒来，等了很久还没取到数据，请稍后再试。' : '网络连接失败，请检查网络后重试。');
    }
    const j = await r.json().catch(() => ({}));
    if (r.ok) return j;
    if (r.status >= 500 && k < tries) continue;
    throw new Error(j.error || (r.status >= 500 ? '服务器暂时出错，请稍后重试。' : `请求失败（${r.status}）`));
  }
}
const fresh = x => x && Date.now() - x._t < 300e3; // 前端也缓存 5 分钟
async function loadQuotes(syms, force) {
  const need = syms.filter(s => force || !fresh(Q[s]));
  if (!need.length) return;
  const parts = [];
  for (let i = 0; i < need.length; i += 60) parts.push(api('/api/quotes?s=' + enc(need.slice(i, i + 60).join(',')))); // 服务端一次最多 60 只
  for (const list of await Promise.all(parts)) for (const q of list) Q[q.sym] = { ...q, _t: Date.now() };
  LS.set('qc', Q);
}
// 详情页历史：只把最近 260 个交易日存进 localStorage（够一句话看懂、1 年内的图和专业图表），最多 6 只
const HK = ['d', 'o', 'h', 'l', 'c', 'v', 'chg', 'pct', 'amp', 'amt', 'ma5', 'ma20', 'ma50', 'rsi', 'dif', 'dea', 'macd'];
function saveHC(d) {
  const t = { ...d }, n = Math.max(0, d.d.length - 260);
  for (const k of HK) t[k] = d[k]?.slice(n) ?? [];
  const hc = LS.get('hc', {}); delete hc[d.sym]; hc[d.sym] = t;
  const ks = Object.keys(hc); ks.slice(0, Math.max(0, ks.length - 6)).forEach(k => delete hc[k]);
  if (!LS.set('hc', hc)) LS.set('hc', { [d.sym]: t });
}
const cachedHist = s => { const d = H[s] || LS.get('hc', {})[s]; return Array.isArray(d?.c) && d.c.length && HK.every(k => Array.isArray(d[k])) ? d : null; };
async function loadHist(s, force) {
  if (force || !fresh(H[s])) { H[s] = { ...await api('/api/history?s=' + enc(s)), _t: Date.now() }; saveHC(H[s]); }
  return H[s];
}
function saveMe() {
  ME = cleanMe(ME);
  if (!LS.set('me', ME)) toast('保存失败：浏览器存储已满或被禁用');
}

// 顶栏角落的更新状态
function upd(kind, ts) {
  const el = $('#upd'); if (!el) return;
  el.hidden = !kind;
  el.className = 'upd ' + (kind || '');
  el.textContent = kind === 'ok' ? (ts ? `已更新 ${hm(ts)}` : '') : kind === 'stale' ? '显示上次数据，更新中…' : kind === 'fail' ? '更新失败，点此重试' : '';
  el.disabled = kind !== 'fail';
  if (kind === 'fail') el.dataset.act = 'retry'; else delete el.dataset.act;
  if (kind === 'ok' && !ts) el.hidden = true;
}
const newest = syms => Math.max(0, ...syms.map(s => Q[s]?.ts || 0)) || null;
// 报价 SWR：有缓存先显示 + 角落提示，缺的/过期的再拉；返回 Error 或 undefined
async function refresh(syms, nav) {
  const need = syms.filter(s => !fresh(Q[s])), have = syms.some(s => Q[s]);
  if (!need.length) return upd('ok', newest(syms));
  upd(have ? 'stale' : '');
  try { await loadQuotes(need, true); } catch (e) { if (nav === NAV) upd(have ? 'fail' : ''); return e; }
  if (nav === NAV) upd('ok', newest(syms));
}

// ---------- 路由 ----------
async function route() {
  NAV++;
  charts.forEach(c => c.remove()); charts = []; CUR = null;
  closeSheet(); upd('');
  const [u, d] = colors();
  document.documentElement.style.setProperty('--up', u);
  document.documentElement.style.setProperty('--dn', d);
  PREV = LAST; LAST = location.hash;
  const [, page, sym, tab] = location.hash.split('/');
  if (page !== 'sectors' || !$('#secbar')) window.scrollTo(0, 0);
  if (page === 's' && sym) return detail(decodeURIComponent(sym).toUpperCase(), TABS.some(([k]) => k === tab) ? tab : 'daily');
  if (page === 'sectors') return sectors(decodeURIComponent(sym || ''));
  return home();
}
window.addEventListener('hashchange', route);
function tick() { // 每 5 分钟、或切回本页时刷新首页/板块报价
  if (document.hidden) return;
  const nav = NAV;
  if (CUR?.sector) { const sec = SECT?.sectors.find(x => x.k === CUR.sector); sec && refresh(sec.list.map(x => x.s), nav).then(e => nav === NAV && !e && drawSectors()); }
  else if (!location.hash.startsWith('#/s/') && $('#list')) refresh(allSyms(), nav).then(e => nav === NAV && !e && drawHome());
}
setInterval(tick, 300e3);
document.addEventListener('visibilitychange', tick);

// 外壳（顶栏、底栏）是 index.html 里的静态结构，这里只换内容区、点亮当前导航
function shell(active, inner) {
  $('main').innerHTML = inner;
  document.querySelectorAll('[data-nav]').forEach(a => {
    a.classList.toggle('on', a.dataset.nav === active);
    a.dataset.nav === active ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  });
}

// ---------- 首页 ----------
const allSyms = () => [...MARKET, ...ME.watchlist.map(w => w.sym)];

async function home() {
  const counts = g => g === '全部' ? ME.watchlist.length : ME.watchlist.filter(w => w.group === g).length;
  shell('home', `
    <form class="search" data-form="add"><input name="q" placeholder="输入代码加入自选，如 TSLA" autocomplete="off" autocapitalize="characters" enterkeyhint="go" aria-label="股票代码">
      <button class="primary">加入</button></form>
    <div class="strip" id="strip"></div>
    <div class="bar"><div class="scroll" role="group" aria-label="分组筛选">${['全部', ...GROUPS].map(g => { const n = counts(g);
      return `<button class="chip ${ui.group === g ? 'on' : ''} ${n ? '' : 'zero'}" data-act="group" data-v="${g}" aria-pressed="${ui.group === g}">${g}${n ? `<span>${n}</span>` : ''}</button>`; }).join('')}</div>
      <div class="seg2" role="group" aria-label="显示方式"><button data-act="view" data-v="card" class="${ui.view === 'card' ? 'on' : ''}" aria-pressed="${ui.view === 'card'}">卡片</button><button data-act="view" data-v="table" class="${ui.view === 'table' ? 'on' : ''}" aria-pressed="${ui.view === 'table'}">表格</button></div></div>
    <div id="list"></div>`);
  const nav = NAV;
  drawHome('loading');
  const e = await refresh(allSyms(), nav);
  if (nav === NAV) drawHome(e);
}

// st: 'loading' = 正在拉；Error = 拉失败；undefined = 已拉完
function drawHome(st) {
  if (!$('#list')) return;
  $('#strip').innerHTML = MARKET.map(s => {
    const q = Q[s];
    if (!q) return st === 'loading' ? sk('100%', 72, 16) : `<div class="box mk"><div class="s">${s === '^VIX' ? 'VIX 恐慌' : s}</div><div class="na">暂无</div></div>`;
    return `<div class="box mk" data-go="#/s/${enc(s)}" role="link" tabindex="0"><div class="s">${s === '^VIX' ? 'VIX 恐慌指数' : s}</div>
      <div class="p mono">${f2(q.price)}</div>${ok(q.pct) ? `<div class="c mono ${cls(q.pct)}">${sp(q.pct)}</div>` : ''}</div>`;
  }).join('');
  if (!ME.watchlist.length) {
    $('#list').innerHTML = `<div class="empty-st">${ICON.star(false, 44)}<p class="t">自选还是空的</p><p>在上面输入股票代码，或者先加几只示例股票，就能在这里一眼看到它们今天的涨跌。</p>
      <div class="acts"><button class="primary" data-act="sample">添加示例股票</button><a class="ghost" href="#/sectors">去板块看看</a></div></div>`;
    return;
  }
  const list = ME.watchlist.filter(w => ui.group === '全部' || w.group === ui.group);
  if (!list.length) { $('#list').innerHTML = `<div class="empty-st"><p class="t">“${ui.group}”分组还没有股票</p><p>在卡片右上角的 ⋯ 里可以把股票移到这个分组。</p></div>`; return; }
  if (st instanceof Error && !list.some(w => Q[w.sym])) { $('#list').innerHTML = errBox(st); return; }
  if (st === 'loading' && !list.some(w => Q[w.sym])) { $('#list').innerHTML = skCards(Math.min(list.length, 4)); return; }
  $('#list').innerHTML = ui.view === 'table' ? table(list) : `<div class="cards">${list.map(w => card(w, st === 'loading')).join('')}</div>`;
}

function spark(arr) {
  const a = (arr || []).filter(ok);
  if (a.length < 2) return '';
  const lo = Math.min(...a), hi = Math.max(...a), k = hi - lo || 1;
  const pts = a.map((y, i) => `${(i / (a.length - 1) * 100).toFixed(2)},${(28 - (y - lo) / k * 26).toFixed(2)}`).join(' ');
  const c = a.at(-1) >= a[0] ? 'var(--up)' : 'var(--dn)', id = 'g' + Math.random().toString(36).slice(2, 8);
  return `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".25"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
    <polygon points="0,30 ${pts} 100,30" fill="url(#${id})"/>
    <polyline points="${pts}" fill="none" stroke="${c}" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}

function card(w, loading) {
  const q = Q[w.sym], s = esc(w.sym);
  const more = `<button class="icon more" data-act="more" data-sym="${s}" aria-label="${s}：移动分组或删除">${ICON.more}</button>`;
  const pill = ui.group === '全部' ? `<span class="pill">${w.group}</span>` : '';
  if (!q) return `<article class="box card"><div class="c-top"><div class="c-id"><b class="sym">${s}</b>${pill}
    ${loading ? `<div class="skl" style="margin-top:8px">${sk('60%', 13)}${sk('100%', 44)}</div>` : '<div class="na">暂时取不到行情</div>'}</div>${more}</div></article>`;
  const meta = [
    ok(q.m1) && `<span>近1月 <b class="mono ${cls(q.m1)}">${sp(q.m1)}</b></span>`,
    ok(q.rsi) && `<span>冷热度 <b class="mono ${heat(q.rsi)}">${nf(q.rsi, 0)}</b></span>`,
    ok(q.pos52) && `<span title="在 52 周最低到最高之间的 ${nf(q.pos52, 0)}% 位置">52周位置<i class="bar52"><em style="left:${clamp(q.pos52)}%"></em></i></span>`,
  ].filter(Boolean).join('');
  return `<article class="box card" data-go="#/s/${enc(w.sym)}" role="link" tabindex="0" aria-label="${s} 详情">
    <div class="c-top"><div class="c-id"><div><b class="sym">${s}</b>${pill}</div>${q.name && q.name !== w.sym ? `<div class="nm">${esc(q.name)}</div>` : ''}</div>
      <div class="c-px"><div class="px mono">${f2(q.price)}</div>${ok(q.pct) ? `<div class="badge ${cls(q.pct)}">${sp(q.pct)}</div>` : ''}</div>${more}</div>
    ${spark(q.spark)}${meta ? `<div class="c-meta">${meta}</div>` : ''}
  </article>`;
}

const TCOLS = [['sym', '代码'], ['price', '现价'], ['pct', '今天'], ['m1', '近1月'], ['rsi', '冷热度'], ['pos52', '52周位置'], ['group', '分组']];
function table(list) {
  const [k, dir] = ui.sort;
  const val = w => k === 'sym' ? w.sym : k === 'group' ? w.group : Q[w.sym]?.[k];
  const rows = [...list].sort((a, b) => {
    const x = val(a), y = val(b);
    if (x == null) return 1; if (y == null) return -1;
    return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir;
  });
  const o = (x, f) => ok(x) ? f(x) : '';
  return `<div class="box tw"><table><thead><tr>${TCOLS.map(([c, t]) =>
    `<th data-act="sort" data-v="${c}" class="${c === k ? 'on' : ''}" aria-sort="${c === k ? (dir > 0 ? 'ascending' : 'descending') : 'none'}">${t}${c === k ? (dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(w => {
      const q = Q[w.sym] || {};
      return `<tr data-go="#/s/${enc(w.sym)}" tabindex="0"><td><b>${esc(w.sym)}</b>${q.name ? `<div class="nm" style="max-width:130px">${esc(q.name)}</div>` : ''}</td>
        <td class="mono">${o(q.price, f2)}</td><td class="mono ${cls(q.pct)}">${o(q.pct, sp)}</td><td class="mono ${cls(q.m1)}">${o(q.m1, sp)}</td>
        <td class="mono ${heat(q.rsi)}">${o(q.rsi, x => nf(x, 0))}</td><td class="mono">${o(q.pos52, x => nf(x, 0) + '%')}</td><td>${w.group}</td></tr>`;
    }).join('')}</tbody></table></div><div class="note">点列头排序；左右滑动看更多列。冷热度 70 以上偏热、30 以下偏冷。</div>`;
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
async function loadInfo(sym) { // 失败或只拿到部分（云端被 Yahoo 拦）时，1 分钟后再试
  const I = INFO[sym];
  if (!I || (I.partial && Date.now() - I._t > 60e3)) {
    try { INFO[sym] = { ...await api('/api/info?s=' + enc(sym)), _t: Date.now() }; }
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

function heroHtml(d, F) {
  const i = d.c.length - 1, p = d.pct[i], c = cls(p);
  const v = [F.m1 != null && `近 1 个月${F.m1 >= 0 ? '涨' : '跌'}了 ${nf(Math.abs(F.m1), 1)}%`, F.pos != null && posWord(F.pos)].filter(Boolean);
  return `<div class="price mono">${f2(d.c[i])}<small>美元</small></div>
    ${ok(p) ? `<div class="chgrow ${c}"><span aria-hidden="true">${arrow(p)}</span><span class="mono">${sg(d.chg[i])}</span><span class="chip2 mono">${sp(p)}</span><span class="when">较上一交易日</span></div>` : ''}
    ${v.length ? `<div class="verdict">${v.join('，')}。</div>` : ''}
    <div class="sub">最新交易日 ${esc(d.d[i])}（美股日期）· 更新于 ${sgt(d.ts)} 新加坡时间 · 免费延迟数据${d.stale ? ' · <span class="dn">拉取失败，显示旧缓存</span>' : ''}</div>`;
}

const skHero = `<div class="skl">${sk('170px', 48)}${sk('150px', 24)}${sk('85%', 16)}${sk('60%', 12)}</div>`;
const skSum = `<div class="skl">${sk('45%', 18)}${sk('100%', 15)}${sk('92%', 15)}${sk('96%', 15)}${sk('70%', 15)}</div>`;
const skMetrics = `<h3 class="sec">关键指标</h3><div class="mgrid">${sk('100%', 110, 16).replace('class="sk"', 'class="sk mc wide"')}${Array(4).fill(sk('100%', 104, 16)).join('')}</div>`;

async function detail(sym, tab) {
  const inW = ME.watchlist.some(w => w.sym === sym), s = esc(sym.replace('^', ''));
  shell('', `<div class="dbar"><button class="icon" data-act="back" aria-label="返回">${ICON.back}</button>
      <div class="t"><b class="sym">${s}</b><div class="nm" id="dname"></div></div>
      <button class="star ${inW ? 'on' : ''}" data-act="star" data-sym="${esc(sym)}" aria-pressed="${inW}">${starLabel(inW)}</button></div>
    <div class="dtop"><div>
      <div id="hero" class="hero">${skHero}</div>
      <section class="box panel" aria-label="价格走势">
        <div class="srange" role="group" aria-label="时间范围">${SRNG.map(r => `<button data-act="srng" data-v="${r}" class="${ui.srng === r ? 'on' : ''}" aria-pressed="${ui.srng === r}">${r}</button>`).join('')}</div>
        <div class="rhead" id="rhead">手指按住图表，可以看每个时间点的价格</div>
        <div class="cwrap" id="cwrap"><div class="chart simple" id="schart"></div><i class="sk cover" id="csk"></i></div>
        <div class="rsum" id="rsum">${sk('55%', 20)}</div>
        <div class="note" id="snote"></div>
      </section></div>
      <section class="sumcard" id="sum">${skSum}</section></div>
    <section id="metrics">${skMetrics}</section>
    <button class="protog" data-act="pro" aria-expanded="false" aria-controls="pro">${ICON.chart}<span class="tx"><b>专业图表</b><span>K 线、均线、成交量、日线表、技术指标、对比</span></span>${ICON.chev}</button>
    <div id="pro" hidden>
      <div class="seg scroll" role="group" aria-label="专业图表时间范围">${Object.keys(RANGES).map(r => `<button data-act="rng" data-v="${r}" class="${ui.rng === r ? 'on' : ''}">${r}</button>`).join('')}</div>
      <div class="dgrid"><div class="box panel"><div class="legend mono" id="lg"></div><div class="chart" id="chart"></div>
        <div class="matog">${Object.entries(MA).map(([k, [t, c]]) => `<button data-act="ma" data-v="${k}" style="--c:${c}" class="${ui.mas.includes(k) ? 'on' : ''}" aria-pressed="${ui.mas.includes(k)}">${t}</button>`).join('')}</div></div>
        <div class="stats" id="stats"></div></div>
      <div class="tabs scroll">${TABS.map(([k, t]) =>
        `<button data-act="tab" data-v="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div id="tab"></div>
    </div>`);
  const me = CUR = { sym, tab, cmp: defaultCmp(sym), autoPro: tab !== 'daily' || !!location.hash.split('/')[3] };
  const cached = cachedHist(sym);
  if (cached) paint(me, cached);
  if (!fresh(cached)) {
    if (cached) upd('stale');
    try {
      const d = await loadHist(sym, true);
      if (CUR !== me) return;
      const same = cached && cached.d.at(-1) === d.d.at(-1) && cached.c.at(-1) === d.c.at(-1);
      paint(me, d, !same); // 数据没变就不重画图，静默换成新数据
      upd('ok', d.ts);
    } catch (e) {
      if (CUR !== me) return;
      if (!cached) { $('#hero').innerHTML = errBox(e); $('#rsum').innerHTML = ''; $('#sum').hidden = true; $('#metrics').innerHTML = ''; return; }
      upd('fail');
    }
  } else upd('ok', cached.ts);
  Promise.allSettled([loadInfo(sym), loadQuotes(MKT.map(m => m[0]).filter(s => s !== sym))]).then(() => {
    if (CUR !== me || !me.d) return;
    drawSummary(); drawMetrics();
  });
}
const starLabel = on => `${ICON.star(on)}${on ? '已自选' : '加自选'}`;

function paint(me, d, chart = true) {
  if (CUR !== me) return;
  me.d = d; me.F = calcFacts(d);
  $('#dname').textContent = d.name && d.name !== me.sym ? d.name : '';
  $('#hero').innerHTML = heroHtml(d, me.F);
  drawSummary(); drawMetrics();
  if (!chart) return;
  drawSimple();
  if (me.autoPro) { me.autoPro = false; if ($('#pro').hidden) ACT.pro(); } // 链接里指定了专业页签就直接展开
  else if (!$('#pro').hidden) drawAll();
}

// 估值/风险标签：[文字, 样式]
const TG = { low: ['偏低', 'low'], ok: ['正常', 'good'], hi: ['偏高', 'warn'], good: ['好', 'good'], mid: ['一般', 'ok'], bad: ['差', 'bad'] };
const band = (x, a, b) => x < a ? TG.low : x > b ? TG.hi : TG.ok;

const marketCompare = (F, sym) => MKT.filter(([s]) => s !== sym && ok(Q[s]?.m1)).map(([s, nm]) => ({ s, nm, m1: Q[s].m1, diff: F.m1 - Q[s].m1 }));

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
  el.hidden = false;
  el.innerHTML = `<h3>一句话看懂 ${esc(sym.replace('^', ''))}</h3><ul>${lines.slice(0, 5).join('')}</ul><div class="fine">根据公开行情自动整理，只是帮你读数据，不构成投资建议。</div>`;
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
  el.innerHTML = ms.length ? `<h3 class="sec">关键指标</h3><div class="mgrid">${ms.map(metricCard).join('')}</div>
    <div class="note">点卡片看完整解释。标签只是对照常见范围的参考（偏低 / 正常 / 偏高，或 好 / 一般 / 差），不是买卖建议。
    ${loaded && !fundOk && I.quoteType !== 'ETF' && I.quoteType !== 'INDEX' ? '部分财务数据暂时取不到，上面先显示根据价格算出来的指标。' : ''}</div>` : '';
}

// ---------- 简易走势图（面积图）：一页只建一次图，切范围只换数据，不闪白 ----------
const toTs = t => typeof t === 'number' ? t : Date.parse(t + 'T00:00:00Z') / 1000;
const RLABEL = { '1天': '今天', '1月': '近 1 个月', '3月': '近 3 个月', '1年': '近 1 年', '5年': '近 5 年' };
async function drawSimple() {
  const me = CUR; if (!me?.d || !$('#schart')) return;
  const r = ui.srng, d = me.d, intraday = r === '1天', wrap = $('#cwrap');
  let pts, base;
  wrap.classList.add('loading');
  try {
    if (intraday || r === '5年') {
      const s = await loadSeries(me.sym, intraday ? '1d' : '5y');
      if (CUR !== me || ui.srng !== r) return;
      pts = s.t.map((t, i) => ({ time: toTs(t), value: s.c[i] })).filter(p => ok(p.value));
      const n = d.c.length, same = intraday && pts.length && d.d[n - 1] === new Date(pts.at(-1).time * 1000).toISOString().slice(0, 10);
      base = same && n > 1 ? d.c[n - 2] : pts[0]?.value;
    } else {
      const n = d.c.length, a = Math.max(0, n - SDAYS[r]);
      pts = d.d.slice(a).map((t, i) => ({ time: toTs(t), value: d.c[a + i] })).filter(p => ok(p.value));
      base = pts[0]?.value;
    }
  } catch (e) {
    if (CUR === me && ui.srng === r) { wrap.classList.remove('loading'); $('#rsum').innerHTML = `<span class="dn">${esc(e.message)}</span><button class="small" data-act="sretry">重试</button>`; }
    return;
  }
  wrap.classList.remove('loading');
  if (!pts.length) { $('#rsum').innerHTML = '<span class="mute">这个时间段暂时没有数据</span>'; return; }
  $('#csk')?.remove();
  const [U, D] = colors(), last = pts.at(-1).value, col = last >= base ? U : D;
  if (!me.schart) {
    const c = me.schart = mkChart($('#schart'), {
      layout: { background: { color: 'transparent' }, textColor: '#aab2c3', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 12, attributionLogo: false },
      grid: { vertLines: { visible: false }, horzLines: { color: '#1a2030' } },
      rightPriceScale: { borderVisible: false, minimumWidth: 56 },
      handleScale: false, // 简易图固定显示整个区间，不缩放（竖向滑动仍交给页面，见 mkChart）
    });
    me.sser = c.addSeries(LC.AreaSeries, { lineWidth: 3, priceLineVisible: false, crosshairMarkerRadius: 5, priceFormat: { type: 'price', precision: 2, minMove: 0.01 } });
    me.sline = me.sser.createPriceLine({ price: base, color: '#4b5466', lineStyle: LC.LineStyle.Dashed, lineWidth: 1, axisLabelVisible: false });
    const hint = $('#rhead').innerHTML;
    c.subscribeCrosshairMove(p => {
      const v = p.seriesData?.get(me.sser)?.value, el = $('#rhead');
      if (!el) return;
      if (p.time == null || v == null) return void (el.innerHTML = hint);
      const x = (v / me.sv.base - 1) * 100, t = new Date(p.time * 1000).toISOString();
      el.innerHTML = `<span>${me.sv.intraday ? t.slice(5, 16).replace('T', ' ') + '（美东）' : t.slice(0, 10)}</span><b>${f2(v)}</b><b class="${cls(x)}">${sp(x)}</b>`;
    });
  }
  me.sv = { base, intraday };
  me.sser.applyOptions({ lineColor: col, topColor: col + '55', bottomColor: col + '00' });
  me.sser.setData(pts);
  me.sline.applyOptions({ price: base });
  me.schart.applyOptions({ timeScale: { timeVisible: intraday, secondsVisible: false } });
  me.schart.timeScale().fitContent();
  const chg = (last / base - 1) * 100;
  $('#rsum').innerHTML = `<span>${RLABEL[r]}</span><b class="${cls(chg)}">${arrow(chg)} ${sp(chg)}</b><span class="mute mono">${f2(base)} → ${f2(last)}</span>`;
  $('#snote').textContent = intraday ? '时间为美东时间；虚线是上一交易日收盘价。' : '虚线是区间起点的价格。';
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
    layout: { background: { color: 'transparent' }, textColor: '#98a0b2', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: mobile ? 10 : 11,
      attributionLogo: false, panes: { separatorColor: '#252c3b' } },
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
const drop = key => { if (CUR?.[key]) { CUR[key].remove(); charts = charts.filter(c => c !== CUR[key]); CUR[key] = null; } };

function drawMain() {
  drop('chart');
  const { d } = CUR, [a, b] = span(), [U, D] = colors();
  const c = CUR.chart = mkChart($('#chart'));
  const T = i => d.d[i], idx = [...Array(b - a).keys()].map(k => k + a);
  const candles = c.addSeries(LC.CandlestickSeries, {
    upColor: U, downColor: D, wickUpColor: U, wickDownColor: D, borderVisible: false, priceLineColor: '#98a0b2',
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
    const el = $('#lg'); if (!el) return;
    el.innerHTML = `<span>${d.d[i]}</span><span>开 <b>${f2(d.o[i])}</b></span><span>高 <b>${f2(d.h[i])}</b></span><span>低 <b>${f2(d.l[i])}</b></span>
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
    const rl = line('rsi', '#c084fc', 0);
    for (const p of [70, 30]) rl.createPriceLine({ price: p, color: '#4b5466', lineStyle: LC.LineStyle.Dashed, lineWidth: 1, axisLabelVisible: false });
    const hist = c.addSeries(LC.HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, 1);
    hist.setData(r.map(i => ({ time: T(i), value: d.macd[i] ?? 0, color: ((d.macd[i] ?? 0) >= 0 ? U : D) + 'aa' })));
    line('dif', '#f5a524', 1); line('dea', '#3b82f6', 1);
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
  try { all = await Promise.all([tab.sym, ...tab.cmp].map(s => loadHist(s))); } catch (e) { if (CUR === tab) $('#lg3') && ($('#lg3').innerHTML = `<span class="dn">${esc(e.message)}</span>`); return; }
  if (CUR !== tab || tab.tab !== 'cmp' || !$('#sub')) return;
  drop('sub');
  $('#sub').parentNode.classList.remove('loading');
  const c = CUR.sub = mkChart($('#sub'));
  const n = RANGES[ui.rng], last = [];
  all.forEach((d, k) => {
    const len = d.c.length, a = Math.max(0, len - n), base = d.c[a > 0 ? a - 1 : a];
    const s = c.addSeries(LC.LineSeries, { color: CMPC[k], lineWidth: 2, priceLineVisible: false,
      priceFormat: { type: 'custom', formatter: x => x.toFixed(2) + '%' } });
    const pts = d.d.slice(a).map((t, i) => ({ time: t, value: (d.c[a + i] / base - 1) * 100 })).filter(p => ok(p.value));
    s.setData(pts);
    last.push([d.sym, pts.at(-1)?.value, CMPC[k]]);
  });
  c.timeScale().fitContent();
  $('#lg3').innerHTML = last.map(([s, v, col]) => `<span><i class="dot" style="background:${col}"></i>${esc(s.replace('^', ''))} <b class="${cls(v)}">${sp(v)}</b></span>`).join('');
}

// ---------- 板块排行 ----------
let SECT = null;
const skSecSum = `<div class="secsum box"><div class="skl">${sk('110px', 13)}${sk('130px', 30)}</div><div class="skl">${sk('70px', 16)}</div><span class="ud"></span></div>`;
const mcap = mc => mc >= 1000 ? nf(mc / 1000, 1) + ' 万亿' : nf(mc * 10, 0) + ' 亿';

async function sectors(key) {
  const nav = NAV;
  if (!$('#secbar')) shell('sectors', `<h2 class="pg">板块排行<span>各板块市值前 20 的美股</span></h2>
    <div class="scroll fade secbar" id="secbar" role="group" aria-label="选择板块"></div><div id="seclist">${skSecSum}<div class="rows">${Array(8).fill(sk('100%', 68, 16)).join('')}</div>${WAKE}</div>`);
  try { SECT ??= await api('/sectors.json'); } catch (e) { if (nav === NAV) $('#seclist').innerHTML = errBox(e); return; }
  if (nav !== NAV) return;
  const list = SECT.sectors, cur = list.find(x => x.k === key) || list[0];
  CUR = { sector: cur.k };
  const bar = $('#secbar');
  if (!bar.children.length) bar.innerHTML = list.map(x => `<button class="chip" data-act="sec" data-v="${esc(x.k)}">${esc(x.cn)}</button>`).join('');
  let on;
  for (const b of bar.children) { const y = b.dataset.v === cur.k; b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); if (y) on = b; }
  bar.scrollTo({ left: on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2, behavior: REDUCED ? 'auto' : 'smooth' }); // 选中的板块居中
  bar.classList.toggle('end', bar.scrollWidth <= bar.clientWidth + 4); // 放得下就不需要右侧渐隐
  drawSectors('loading');
  const e = await refresh(cur.list.map(x => x.s), nav);
  if (nav !== NAV) return;
  drawSectors(e);
  if (!e) { // 顺手预取下一个板块，切过去时直接有数据
    const nx = list[(list.indexOf(cur) + 1) % list.length];
    setTimeout(() => nav === NAV && loadQuotes(nx.list.map(x => x.s)).catch(() => {}), 1500);
  }
}

function drawSectors(st) {
  const el = $('#seclist'); if (!el || !SECT || !CUR?.sector) return;
  const sec = SECT.sectors.find(x => x.k === CUR.sector);
  const rows = sec.list.map((x, i) => ({ ...x, rank: i + 1, q: Q[x.s] }));
  if (ui.ssort === 'pct') rows.sort((a, b) => (b.q?.pct ?? -1e9) - (a.q?.pct ?? -1e9));
  const ps = rows.map(r => r.q?.pct).filter(ok), avg = ps.reduce((s, x) => s + x, 0) / (ps.length || 1);
  const up = ps.filter(x => x > 0).length, dn = ps.filter(x => x < 0).length;
  const sum = ps.length ? `<div class="secsum box"><div><div class="l">${esc(sec.cn)}板块今天（前 20 平均）</div><div class="big mono ${cls(avg)}">${arrow(avg)} ${sp(avg)}</div></div>
      <div class="cnt"><b class="up mono">${up}</b> 涨 · <b class="dn mono">${dn}</b> 跌</div>
      <span class="ud" aria-hidden="true"><i style="width:${up / ps.length * 100}%"></i><em style="width:${dn / ps.length * 100}%"></em></span></div>`
    : st === 'loading' ? skSecSum : st instanceof Error ? errBox(st) : '';
  const right = r => r.q ? `<span class="rpx mono">${f2(r.q.price)}</span>${ok(r.q.pct) ? `<span class="badge ${cls(r.q.pct)}">${sp(r.q.pct)}</span>` : '<span></span>'}`
    : st === 'loading' ? `${sk('56px', 16)}${sk('80px', 26)}` : '<span></span><span></span>';
  el.innerHTML = `${sum}
    <div class="bar"><div class="mute" style="flex:1;font-size:13px">点任意一行看详情</div>
      <div class="seg2" role="group" aria-label="排序"><button data-act="ssort" data-v="mc" class="${ui.ssort !== 'pct' ? 'on' : ''}" aria-pressed="${ui.ssort !== 'pct'}">按市值</button><button data-act="ssort" data-v="pct" class="${ui.ssort === 'pct' ? 'on' : ''}" aria-pressed="${ui.ssort === 'pct'}">按涨跌</button></div></div>
    <div class="rows">${rows.map(r => `<div class="box row" data-go="#/s/${enc(r.s)}" role="link" tabindex="0" aria-label="${esc(r.s)} 详情">
      <span class="rk mono">${r.rank}</span>
      <div class="ri"><b class="sym">${esc(r.s)}</b><div class="nm">${esc(r.n)}</div>${ok(r.mc) && r.mc > 0 ? `<div class="mcap">市值 ${mcap(r.mc)}美元</div>` : ''}</div>
      ${right(r)}</div>`).join('')}</div>
    <div class="note">名单按市值挑选，更新于 ${esc(SECT.updated)}（市值是当时的快照）。行情约 5 分钟更新一次，免费延迟数据。</div>`;
}

// ---------- 交互 ----------
function sheet(html, label) {
  closeSheet();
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
      <button class="o" data-act="close">关闭</button>`, '设置');
  },
  color({ v }) { ME.color = v; closeSheet(); saveMe(); route(); },
  close: closeSheet,
  retry: () => route(),
  sretry: () => drawSimple(),
  back() { PREV != null ? history.back() : (location.hash = '#/'); },
  sample() { ME.watchlist = DEFAULT_WATCH.map(sym => ({ sym, group: '观察' })); saveMe(); home(); },
  group({ v }) { ui.group = v; saveUi(); home(); },
  view({ v }) { ui.view = v; saveUi(); home(); },
  sort({ v }) { ui.sort = ui.sort[0] === v ? [v, -ui.sort[1]] : [v, v === 'sym' || v === 'group' ? 1 : -1]; saveUi(); drawHome(); },
  more({ sym }) {
    const w = ME.watchlist.find(x => x.sym === sym);
    sheet(`<h3>${esc(sym)}</h3><div class="mute" style="font-size:13px">移到分组</div>
      <div class="opts">${GROUPS.map(g => `<button class="o ${w?.group === g ? 'on' : ''}" data-act="setgroup" data-sym="${esc(sym)}" data-v="${g}">${g}</button>`).join('')}</div>
      <button class="o del" data-act="del" data-sym="${esc(sym)}">从自选删除</button><button class="o" data-act="close">取消</button>`, sym + ' 操作');
  },
  setgroup({ sym, v }) { const w = ME.watchlist.find(x => x.sym === sym); if (w) w.group = v; closeSheet(); saveMe(); home(); },
  del({ sym }) { ME.watchlist = ME.watchlist.filter(x => x.sym !== sym); closeSheet(); saveMe(); toast(`已删除 ${sym}`); home(); },
  star({ sym }, btn) {
    const inW = ME.watchlist.some(w => w.sym === sym);
    ME.watchlist = inW ? ME.watchlist.filter(w => w.sym !== sym) : [{ sym, group: '观察' }, ...ME.watchlist];
    saveMe();
    btn.classList.toggle('on', !inW);
    btn.setAttribute('aria-pressed', !inW);
    btn.innerHTML = starLabel(!inW);
    toast(inW ? `已从自选移除 ${sym.replace('^', '')}` : `已加入自选 ${sym.replace('^', '')}`);
  },
  srng({ v }, btn) {
    ui.srng = v; saveUi();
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
  sec({ v }) { location.hash = '#/sectors/' + v; },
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
    saveMe();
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
// 横向滚动条滑到最右时去掉渐隐提示（scroll 不冒泡，用捕获）
document.addEventListener('scroll', e => {
  const t = e.target;
  if (t.classList?.contains('fade')) t.classList.toggle('end', t.scrollLeft + t.clientWidth >= t.scrollWidth - 4);
}, true);
route();
