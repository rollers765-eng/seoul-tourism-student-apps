const test = require('node:test'), assert = require('node:assert/strict');
const {BT} = require('./block-trio-load.cjs');
const make = (seed = 1) => BT.Fruit(BT.rng(seed)), run = (g, n) => { for (let i = 0; i < n && !g.over; i++) g.step(); };
const r = l => BT.FRUITS[l - 1].r, floor = l => 500 - r(l);
test('열 단계의 크기', () => { assert.equal(BT.FRUITS.length, 10); assert.equal(r(1) * 2 / 400, .09); assert.equal(r(10) * 2 / 400, .52); });
test('같은 과일 둘은 다음 단계 하나가 된다', () => { const g = make(); g.add(3, 180, floor(3)); g.add(3, 220, floor(3)); run(g, 60); assert.deepEqual(g.fruits.map(f => f.level), [4]); assert.equal(g.score, 4 * 5 * 5); });
test('셋이 닿으면 하나만 합쳐진다', () => { const g = make(); g.add(5, 112, floor(5)); g.add(5, 200, floor(5)); g.add(5, 288, floor(5)); run(g, 60); assert.deepEqual(g.fruits.map(f => f.level).sort(), [5, 6]); });
test('다른 과일은 합쳐지지 않는다', () => { const g = make(); g.add(3, 180, floor(3)); g.add(4, 215, floor(4)); run(g, 120); assert.equal(g.fruits.length, 2); });
test('이어서 합쳐지면 배율이 오른다', () => { const g = make(); g.add(1, 191, floor(1)); g.add(1, 209, floor(1)); run(g, 20); assert.equal(g.score, 30); const x = g.fruits[0].x; g.add(2, x + 47, floor(2)); run(g, 40); assert.equal(g.score, 30 + 90); });
test('수박 둘은 사라지고 천 점', () => { const g = make(); g.add(10, 104, 396); g.add(10, 270, 270); run(g, 200); assert.equal(g.fruits.length, 0); assert.equal(g.score, 1000); });
test('첫 수박에 클리어', () => { const g = make(); g.add(9, 100, floor(9)); g.add(9, 274, floor(9)); run(g, 60); assert.equal(g.fruits[0].level, 10); assert.equal(g.cleared, true); assert.equal(g.over, false); });
test('벽 옆에서 합쳐져도 그릇 안에 있다', () => { for (const l of [2, 4, 6, 8]) { const g = make(); g.add(l, r(l), floor(l)); g.add(l, r(l), 500 - 3 * r(l) + 1); run(g, 90); for (const f of g.fruits) { const p = f; assert.ok(p.x > f.r - 4 && p.x < 400 - f.r + 4 && p.y < 504 - f.r, `${l}: ${p.x},${p.y}`); } } });
test('놓은 뒤 0.5초가 지나야 다시 놓는다', () => { const g = make(); assert.equal(g.release(), true); assert.equal(g.release(), false); run(g, 28); assert.equal(g.release(), false); run(g, 4); assert.equal(g.release(), true); });
test('조준은 그릇 안에 머문다', () => { const g = make(); g.aim(-99); assert.equal(g.aimX, BT.FRUITS[g.current - 1].r); g.aim(999); assert.equal(g.aimX, 400 - BT.FRUITS[g.current - 1].r); });
test('나오는 과일은 1~4단계', () => { const g = make(5), n = [0, 0, 0, 0]; for (let i = 0; i < 4000; i++) n[g.draw() - 1]++; [35, 30, 20, 15].forEach((p, i) => assert.ok(Math.abs(n[i] / 40 - p) < 3, String(n))); });
test('넘침 2초에 끝난다', () => { const g = make(); const f = g.add(10, 104, 396), h = g.add(9, 290, 412), k = g.add(8, 90, 5); for (const b of [f, h, k]) b.im = 0; run(g, 114); assert.equal(g.over, false); assert.ok(g.danger > .9); run(g, 10); assert.equal(g.over, true); });
test('방금 놓은 과일은 1초 동안 넘침으로 세지 않는다', () => { const g = make(); g.release(); g.fruits[0].im = 0; run(g, 55); assert.equal(g.danger, 0); run(g, 20); assert.ok(g.danger > 0); });
test('멜론마다 흔들기를 얻고 최대 두 번', () => { const g = make(); assert.equal(g.shakes, 1); for (let i = 0; i < 2; i++) { g.clearAll(); g.add(8, 120, floor(8)); g.add(8, 266, floor(8)); run(g, 60); } assert.equal(g.shakes, 2); assert.equal(g.shake(), true); assert.equal(g.shakes, 1); assert.ok(g.shaking > 0); assert.equal(g.shake(), false); run(g, 40); assert.equal(g.shaking, 0); });
test('가득 쌓아도 떨림이 멈추고 서로 파고들지 않는다', () => {
  const g = make(4), rand = BT.rng(11); g.noMerge = true; for (let i = 0; i < 60; i++) { g.add(1 + Math.floor(rand() * 5), 40 + rand() * 320, -60); for (let j = 0; j < 12; j++) g.step(true); }
  for (let i = 0; i < 600; i++) g.step(true);
  const speed = g.fruits.reduce((s, f) => s + Math.hypot(f.vx, f.vy) / 60, 0) / g.fruits.length; let worst = 0;
  for (const a of g.fruits) for (const b of g.fruits) if (a.id < b.id) { const p = a, q = b; worst = Math.max(worst, (a.r + b.r - Math.hypot(p.x - q.x, p.y - q.y)) / Math.min(a.r, b.r)); }
  assert.ok(speed < .05, '평균 속도 ' + speed); assert.ok(worst <= .05, '겹침 ' + worst); assert.equal(g.fruits.length, 60);
});
test('서로 다른 과일이 같은 중심에서 시작해도 분리된다', () => {
  const g = BT.Fruit(BT.rng(1)), a = g.add(1, 200, 200), b = g.add(2, 200, 200);
  for (let i = 0; i < 10; i++) g.step();
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r - .1);
});
