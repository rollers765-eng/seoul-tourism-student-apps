/* 자동 플레이로 난이도를 잰다.
   node tests/block-trio-bot.cjs luggage|friends|fruit [판 수] [new|mid|pro|max] [난이도 값 JSON] [첫 씨앗]
   실력은 생각하는 시간과, 가장 좋은 자리 대신 다음 자리를 고르는 비율로 흉내 낸다. 실제 학생을 잰 값은 아니다.
   한 판은 30분에서 끊는다. 여러 개를 나눠 돌려 합칠 수 있게 OUT=json이면 판별 결과를 그대로 낸다.
   max는 쉬지 않고 가장 좋은 자리에만 놓는다. 순위 서버의 거절 기준을 정할 때 15초마다의 점수(pace)를 쓴다. */
const {BT} = require('./block-trio-load.cjs'), [, , which = 'luggage', count = 20, skill = 'mid', tune = '{}', first = 1000] = process.argv;
const SKILL = {new: {slip: .5, think: 1.1, drop: 1.8}, mid: {slip: .3, think: .8, drop: 1.4}, pro: {slip: .08, think: .4, drop: .9}, max: {slip: 0, think: .08, drop: .5}}, {slip, think, drop} = SKILL[skill];
Object.assign(BT[{luggage: 'LUGGAGE_TUNE', friends: 'FRIENDS_TUNE'}[which]] || {}, JSON.parse(tune));
const CAP = 30 * 3600, rand = BT.rng(2026 + +first), choose = list => { list.sort((a, b) => b.v - a.v); let i = 0; while (rand() < +slip && i < 3 && i < list.length - 1) i++; return list[i]; };
const heights = (grid, W) => Array.from({length: W}, (_, x) => { const y = grid.findIndex(r => r[x]); return y < 0 ? 0 : grid.length - y; });
function luggage(g) {
  const list = [];
  for (let turn = 0; turn < 4; turn++) { let cells = g.piece.cells; for (let i = 0; i < turn; i++) cells = cells.map(([x, y]) => [g.piece.n - 1 - y, x]); if (g.piece.k === 'O' && turn) break;
    for (let x = -2; x < 9; x++) { const ok = y => cells.every(([a, b]) => a + x >= 0 && a + x < 9 && b + y < 18 && (b + y < 0 || !g.grid[b + y][a + x])); let y = 0; if (!ok(y)) continue; while (ok(y + 1)) y++;
      const grid = g.grid.map(r => r.map(Boolean)); let bad = false; for (const [a, b] of cells) { if (b + y < 2) bad = true; grid[b + y][a + x] = true; } const left = grid.filter(r => !r.every(Boolean)), lines = 18 - left.length; while (left.length < 18) left.unshift(Array(9).fill(false));
      const h = heights(left, 9); let holes = 0; for (let c = 0; c < 9; c++) for (let r = 18 - h[c]; r < 18; r++) if (!left[r][c]) holes++; let rough = 0; for (let c = 0; c < 8; c++) rough += Math.abs(h[c] - h[c + 1]);
      list.push({turn, x, v: lines * .76 - h.reduce((a, b) => a + b) * .51 - holes * .9 - rough * .18 - (bad ? 50 : 0)}); } }
  if (!list.length) return null; const pick = choose(list); return {turn: pick.turn, dx: pick.x - g.piece.x};
}
function friends(g) {
  const list = [], W = 7, R = g.grid.length;
  for (let turn = 0; turn < 3; turn++) { const cells = g.trio.cells.map(c => c.k); for (let i = 0; i < turn; i++) cells.unshift(cells.pop());
    for (let x = 0; x < W; x++) { let y = g.trio.y; const free = b => b < R && !g.grid[b][x]; if (!free(y)) continue; while (free(y + 1)) y++; const at = (a, b) => a < 0 || a >= W || b < 0 || b >= R ? -9 : a === x && b <= y && b > y - 3 ? cells[b - y + 2] : g.grid[b][a] ? (g.grid[b][a].type === 'doll' ? g.grid[b][a].k : -9) : -9;
      let v = -(R - y) * .8 - (y - 2 < 3 ? 60 : 0) - (x === 3 ? .8 : 0); const seen = new Set(); for (let i = 0; i < 3; i++) { const k = cells[i], todo = [[x, y - 2 + i]]; let n = 0; if (seen.has(todo[0].join())) continue; seen.add(todo[0].join()); while (todo.length) { const [a, b] = todo.pop(); n++; for (const [p, q] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (at(p, q) === k && !seen.has(p + ',' + q)) { seen.add(p + ',' + q); todo.push([p, q]); } } v += n >= 3 ? n * 4 : n === 2 ? 1.6 : 0; if (i < 3) for (const s of [-1, 1]) if (g.grid[y - 2 + i] && g.grid[y - 2 + i][x + s] && g.grid[y - 2 + i][x + s].type === 'gold') v += 14; }
      list.push({turn, x, v}); } }
  if (!list.length) return null; const pick = choose(list); return {turn: pick.turn, dx: pick.x - g.trio.x};
}
function fruit(g) {
  const r = BT.FRUITS[g.current - 1].r, list = [];
  for (let x = r; x <= 400 - r; x += 12) { let y = 500 - r, on = null; for (const f of g.fruits) { const dx = f.x - x, s = f.r + r; if (Math.abs(dx) < s) { const top = f.y - Math.sqrt(s * s - dx * dx); if (top < y) { y = top; on = f; } } } let v = y / 100; for (const f of g.fruits) { const d = Math.hypot(f.x - x, f.y - y) - f.r - r; if (f.level === g.current && d < 6) v += 4; else if (f.level === g.current + 1 && d < 6) v += .8; } if (on && on.level < g.current) v -= 1; list.push({x, v}); }
  return choose(list);
}
const out = [];
for (let n = 0; n < +count; n++) {
  const g = BT[{luggage: 'Luggage', friends: 'Friends', fruit: 'Fruit'}[which]](BT.rng(+first + n)); let t = 0, clear = 0, id = -1, at = 0, plan = null, moves = 0; const pace = [];
  while (!g.over && t < CAP) {
    if (which === 'fruit') { if (!g.ready && t >= at) { const p = fruit(g); g.aim(p.x + (rand() - .5) * 14); g.release(); at = t + 60 * drop * (.7 + rand() * .6); if (g.danger > .3) g.shake(); } }
    else { const p = g.piece || g.trio, key = p && (p.id || p.cells.reduce((s, c) => s + c.id, 0)); if (p && key !== id) { id = key; at = t + 60 * think * (.7 + rand() * .6); plan = null; } if (p && t >= at) { if (!plan) plan = (which === 'luggage' ? luggage : friends)(g) || {turn: 0, dx: 0}; if (plan.turn > 0) { plan.turn--; g.rotate(); at = t + 9; } else if (plan.dx) { const d = Math.sign(plan.dx); if (!g.move(d)) plan.dx = 0; else plan.dx -= d; at = t + 5; } else { g.drop(); moves++; } } }
    g.step(); t++; if (t % 900 === 0) pace.push(Math.round(g.score)); if (g.cleared && !clear) clear = t; g.events.length = 0;
  }
  out.push({pace, min: t / 3600, score: g.score, clear: clear / 3600, end: g.over, big: which === 'fruit' ? Math.max(0, ...g.fruits.map(f => f.level)) : g.lines || g.popped});
}
const mid = (k, q = .5) => out.map(o => o[k]).sort((a, b) => a - b)[Math.floor((out.length - 1) * q)], f = v => v.toFixed(1);
if (process.env.OUT === 'json') console.log(JSON.stringify(out));
else console.log(`${which} ${skill} ${tune} · ${count}판 · 시간(분) ${f(mid('min', .1))} / ${f(mid('min'))} / ${f(mid('min', .9))} · 점수 ${Math.round(mid('score'))}, 최고 ${Math.round(mid('score', 1))} · 진행 ${[.3, .5, .65, .8].map(q => mid('big', q))} · 클리어 ${Math.round(out.filter(o => o.clear).length / out.length * 100)}% (${f(out.filter(o => o.clear).reduce((s, o) => s + o.clear, 0) / Math.max(1, out.filter(o => o.clear).length))}분에) · 안 끝난 판 ${out.filter(o => !o.end).length}`);
