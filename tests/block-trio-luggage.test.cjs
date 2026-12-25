const test = require('node:test'), assert = require('node:assert/strict');
const {BT} = require('./block-trio-load.cjs');
const make = (seed = 1) => BT.Luggage(BT.rng(seed)), bottom = 17;
// 맨 아래 n줄을 col 하나만 비우고 채운다.
const fill = (g, n, col, gold) => { for (let i = 0; i < n; i++) for (let x = 0; x < 9; x++) if (x !== col) g.grid[bottom - i][x] = {k: 0, id: 900 + i, gold: gold && i === 0 && x === (col ? 0 : 1)}; };
// 세로 막대를 col에 떨어뜨린다.
const bar = (g, col) => { g.piece = {k: 'I', n: 4, cells: [[0, 0], [0, 1], [0, 2], [0, 3]], x: col, y: 2, id: 500, gold: false}; g.drop(); };
const gain = (g, f) => { const a = g.score; f(); return a, g.score - a; };
test('일곱 개마다 종류가 모두 다르다', () => { const g = make(3), seen = [g.piece.k]; while (seen.length < 21) { g.grid.forEach(r => r.fill(null)); g.drop(); seen.push(g.piece.k); } for (let i = 0; i < 21; i += 7) assert.equal(new Set(seen.slice(i, i + 7)).size, 7); });
test('지운 줄 수에 따른 점수', () => { for (const [n, want] of [[1, 100], [2, 300], [3, 500], [4, 800]]) { const g = make(); fill(g, n, 4); const drop = 2 * (14 - 2); assert.equal(gain(g, () => bar(g, 4)), want + drop); assert.equal(g.lines, n); } });
test('금색 꼬리표가 든 줄은 두 배', () => { const g = make(); fill(g, 2, 4, true); assert.equal(gain(g, () => bar(g, 4)), 300 + 150 + 24); });
test('연달아 지우면 두 번째에 100점을 더한다', () => { const g = make(); fill(g, 1, 4); bar(g, 4); g.grid.forEach(r => r.fill(null)); fill(g, 1, 4); assert.equal(gain(g, () => bar(g, 4)), 100 + 100 + 24); });
test('열 줄이면 2편, 0.68초', () => { const g = make(); assert.equal(g.fallMs(), 800); for (let i = 0; i < 10; i++) { g.grid.forEach(r => r.fill(null)); fill(g, 1, 4); bar(g, 4); } assert.equal(g.flight, 2); assert.equal(Math.round(g.fallMs()), 680); assert.ok(g.events.some(e => e.type === 'flight')); });
test('쉰 줄에 클리어하고 계속한다', () => { const g = make(); for (let i = 0; i < 13; i++) { g.grid.forEach(r => r.fill(null)); fill(g, 4, 4); bar(g, 4); } assert.equal(g.lines, 52); assert.equal(g.cleared, true); assert.equal(g.over, false); assert.equal(g.events.filter(e => e.type === 'clear').length, 1); });
test('벽에 붙은 세로 막대도 비켜 돈다', () => { for (const x of [0, 8]) { const g = make(); g.piece = {k: 'I', n: 4, cells: [[1, 0], [1, 1], [1, 2], [1, 3]], x: x - 1, y: 6, id: 5}; assert.equal(g.rotate(), true); assert.ok(g.piece.cells.every(c => c[0] + g.piece.x >= 0 && c[0] + g.piece.x < 9)); } });
test('바닥에서 0.5초 뒤 굳고, 계속 움직여도 결국 굳는다', () => {
  const g = make(); g.piece = {k: 'O', n: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]], x: 3, y: 16, id: 77}; for (let i = 0; i < 29; i++) g.step(); assert.equal(g.piece.id, 77); for (let i = 0; i < 3; i++) g.step(); assert.notEqual(g.piece.id, 77);
  const h = make(); h.piece = {k: 'O', n: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]], x: 3, y: 16, id: 77}; let t = 0; while (h.piece.id === 77 && t < 2000) { if (t % 10 === 0) h.move(t % 20 ? 1 : -1); h.step(); t++; } assert.ok(t > 100 && t < 220, String(t));
});
test('보관은 블록마다 한 번', () => { const g = make(), a = g.piece.k; assert.equal(g.hold(), true); assert.equal(g.held, a); assert.equal(g.hold(), false); g.drop(); assert.equal(g.hold(), true); assert.equal(g.piece.k, a); });
test('열두 번째 블록에 금색 꼬리표', () => { const g = make(); const golds = []; for (let i = 1; i <= 24; i++) { if (g.piece.gold) golds.push(i); g.grid.forEach(r => r.fill(null)); g.drop(); } assert.deepEqual(golds, [12, 24]); });
test('나올 자리가 막히면 끝나고 더는 움직이지 않는다', () => { const g = make(); for (let i = 0; i < 40 && !g.over; i++) g.drop(); assert.equal(g.over, true); assert.equal(g.move(1), false); g.step(); });
test('지운 줄 위의 블록이 내려온다', () => { const g = make(); fill(g, 1, 4); g.grid[bottom - 1][0] = {k: 1, id: 333}; bar(g, 4); assert.equal(g.grid[bottom][0].id, 333); });
