#!/usr/bin/env node
// 自选/分组纯函数自检：.venv 不必需。node test_watch.js
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'static/app.js'), 'utf8');
const m = src.match(/\/\/ === watch-model begin ===\n([\s\S]*?)\n\/\/ === watch-model end ===/);
if (!m) { console.error('missing watch-model markers'); process.exit(1); }
const SYM = /^\^?[A-Z0-9][A-Z0-9.\-=]{0,11}$/;
const api = new Function('SYM', m[1] + '\nreturn {DEFAULT_GROUPS,DEF_GROUP,MAX_GROUPS,normGroup,cleanGroups,cleanMe,applyDelStock,applyUndoStock,applyMove,applyAddGroup,applyRenameGroup,applyDelGroup,regroup,STOCK,DEFAULT_WATCH,GROUP_ORDER,MAX_GROUPS};')(SYM);
const { regroup, STOCK, DEFAULT_WATCH, GROUP_ORDER, cleanMe, cleanGroups, applyDelStock, applyUndoStock, applyMove, applyAddGroup, applyRenameGroup, applyDelGroup, DEF_GROUP, DEFAULT_GROUPS } = api;

function eq(a, b, msg) {
  const ja = JSON.stringify(a), jb = JSON.stringify(b);
  if (ja !== jb) { console.error('FAIL', msg, '\n ', ja, '\n ', jb); process.exit(1); }
}
function ok(c, msg) { if (!c) { console.error('FAIL', msg); process.exit(1); } }

// 旧版没有 groups：恢复默认三组，非法代码丢掉
const old = cleanMe({ watchlist: [{ sym: 'aapl', group: '长线' }, { sym: 'BAD!', group: '短线' }, { sym: 'TSLA' }], color: 'cn' });
eq(old.groups, ['长线', '短线', DEF_GROUP], 'groups recovered from stocks + default group');
eq(old.watchlist.map(w => w.sym), ['AAPL', 'TSLA'], 'syms normalized, invalid dropped');
eq(old.watchlist[0].group, '长线', 'keep known group');
eq(old.watchlist[1].group, DEF_GROUP, 'missing group -> default group');
eq(old.color, 'cn', 'color kept');

// 自建分组能活下来；「全部」不能当组名
const custom = cleanMe({ groups: ['科技', '全部', '观察'], watchlist: [{ sym: 'NVDA', group: '科技' }, { sym: 'QQQ', group: '没有' }] });
ok(custom.groups.includes('科技') && !custom.groups.includes('全部'), 'custom kept, 全部 rejected');
eq(custom.watchlist[0].group, '科技', 'custom group on stock');
eq(custom.watchlist[1].group, DEF_GROUP, 'unknown group falls back');

// 增删改分组
let me = cleanMe({ watchlist: [{ sym: 'AAPL', group: '短线' }, { sym: 'TSLA', group: '短线' }] });
const add = applyAddGroup(me, '  科技  ');
ok(!add.err && add.group === '科技', add.err || 'add group');
me = add.me;
ok(applyAddGroup(me, '科技').err, 'duplicate group');
ok(applyAddGroup(me, '').err, 'empty name');
ok(applyRenameGroup(me, DEF_GROUP, '随便').err, 'cannot rename 观察');
const ren = applyRenameGroup(me, '短线', '成长');
ok(!ren.err && ren.group === '成长', 'rename');
me = ren.me;
eq(me.watchlist.every(w => w.group === '成长'), true, 'stocks follow rename');

const moved = applyDelGroup(me, '成长', false);
ok(!moved.err && moved.moved.length === 2, 'del group keeps stocks');
eq(moved.me.watchlist.every(w => w.group === DEF_GROUP), true, 'moved to 观察');
ok(!moved.me.groups.includes('成长'), 'group removed');
ok(applyDelGroup(me, DEF_GROUP, false).err, 'cannot delete 观察');

const wiped = applyDelGroup(me, '成长', true);
eq(wiped.me.watchlist.length, 0, 'delete group + stocks');
eq(wiped.moved.map(x => x.sym).sort(), ['AAPL', 'TSLA'], 'moved list reports deleted');

// 删除股票可撤销，位置恢复
me = cleanMe({ watchlist: [{ sym: 'A', group: '观察' }, { sym: 'B', group: '观察' }, { sym: 'C', group: '观察' }] });
const d = applyDelStock(me, 'B');
eq(d.me.watchlist.map(w => w.sym), ['A', 'C'], 'deleted mid');
const u = applyUndoStock(d.me, d.undone);
eq(u.watchlist.map(w => w.sym), ['A', 'B', 'C'], 'undo restores index');

const mv = applyMove(cleanMe({ watchlist: [{ sym: 'AAPL', group: '观察' }], groups: ['长线', '短线', '观察'] }), 'AAPL', '长线');
eq(mv.watchlist[0].group, '长线', 'move');

// 按行业重新整理：janet（不分大小写）原样保留，其余按行业，不认识的进默认分组，只留有股票的分组
const mine = cleanMe({ groups: ['长线', '短线', 'Janet', '观察'], watchlist: [
  { sym: 'NVDA', group: '短线' }, { sym: 'MU', group: '长线' }, { sym: 'HIMS', group: 'Janet' }, { sym: 'ORCL', group: 'Janet' },
  { sym: 'SOFI', group: 'Janet' }, { sym: 'COHR', group: '观察' }, { sym: 'ZZZZ', group: '短线' }, { sym: 'VOO', group: '长线' }] });
const rg = regroup(mine);
eq(rg.watchlist.map(w => w.group), ['AI芯片', '存储', 'Janet', 'Janet', 'Janet', '光通信', DEF_GROUP, '指数ETF'], 'regroup by industry, Janet kept');
eq(rg.groups, ['指数ETF', 'AI芯片', '存储', '光通信', 'Janet', DEF_GROUP], 'only used groups, order, janet then default last');
eq(regroup(rg), rg, 'regroup idempotent');
const noj = regroup(cleanMe({ watchlist: [{ sym: 'HIMS', group: '观察' }] }));
eq(noj.watchlist[0].group, '医疗', 'no janet group: HIMS goes by industry');
// 默认自选：janet 三只 + 行业分组；每只都有简介；分组数不超上限
const dw = cleanMe({ watchlist: DEFAULT_WATCH });
eq(dw.watchlist.filter(w => w.group === 'janet').map(w => w.sym).sort(), ['HIMS', 'ORCL', 'SOFI'], 'default janet group');
eq(dw.watchlist.length, Object.keys(STOCK).length, 'default = every STOCK entry');
ok(dw.watchlist.length >= 100, 'each industry group is well filled');
for (const g of GROUP_ORDER) ok(dw.watchlist.filter(w => w.group === g).length >= 5, g + ' has at least 5 stocks');
ok(['SNDK', 'AAPL', 'RKLB'].every(x => dw.watchlist.some(w => w.sym === x)), 'SNDK / AAPL / RKLB included');
ok(new Set(dw.watchlist.map(w => w.sym)).size === dw.watchlist.length, 'no duplicate symbols');
ok(dw.watchlist.every(w => /^\^?[A-Z0-9][A-Z0-9.\-=]{0,11}$/.test(w.sym)), 'all symbols pass the server whitelist');
ok(dw.groups.length <= api.MAX_GROUPS, 'groups within limit');
ok(dw.watchlist.every(w => STOCK[w.sym]?.[1]), 'every default stock has an intro');
ok(!dw.groups.includes('长线') && !dw.groups.includes('短线'), 'no 长线/短线');
ok(Object.values(STOCK).every(([g]) => GROUP_ORDER.includes(g)), 'every STOCK group is in GROUP_ORDER');
ok(GROUP_ORDER.length + 2 <= api.MAX_GROUPS, 'all industry groups + janet + default fit in MAX_GROUPS');

console.log('test_watch OK');
