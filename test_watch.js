#!/usr/bin/env node
// 自选/分组纯函数自检：.venv 不必需。node test_watch.js
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'static/app.js'), 'utf8');
const m = src.match(/\/\/ === watch-model begin ===\n([\s\S]*?)\n\/\/ === watch-model end ===/);
if (!m) { console.error('missing watch-model markers'); process.exit(1); }
const SYM = /^\^?[A-Z0-9][A-Z0-9.\-=]{0,11}$/;
const api = new Function('SYM', m[1] + '\nreturn {DEFAULT_GROUPS,DEF_GROUP,MAX_GROUPS,normGroup,cleanGroups,cleanMe,applyDelStock,applyUndoStock,applyMove,applyAddGroup,applyRenameGroup,applyDelGroup};')(SYM);
const { cleanMe, cleanGroups, applyDelStock, applyUndoStock, applyMove, applyAddGroup, applyRenameGroup, applyDelGroup, DEF_GROUP, DEFAULT_GROUPS } = api;

function eq(a, b, msg) {
  const ja = JSON.stringify(a), jb = JSON.stringify(b);
  if (ja !== jb) { console.error('FAIL', msg, '\n ', ja, '\n ', jb); process.exit(1); }
}
function ok(c, msg) { if (!c) { console.error('FAIL', msg); process.exit(1); } }

// 旧版没有 groups：恢复默认三组，非法代码丢掉
const old = cleanMe({ watchlist: [{ sym: 'aapl', group: '长线' }, { sym: 'BAD!', group: '短线' }, { sym: 'TSLA' }], color: 'cn' });
eq(old.groups, DEFAULT_GROUPS, 'default groups from legacy');
eq(old.watchlist.map(w => w.sym), ['AAPL', 'TSLA'], 'syms normalized, invalid dropped');
eq(old.watchlist[0].group, '长线', 'keep known group');
eq(old.watchlist[1].group, DEF_GROUP, 'missing group -> 观察');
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

console.log('test_watch OK');
