const test = require('node:test'), assert = require('node:assert/strict');
const {BT} = require('./block-trio-load.cjs');
function hand() {
  const n = {left: 0, right: 0, tap: 0, soft: 0, drop: 0};
  const g = BT.gesture({cell: 30, onMove: d => n[d > 0 ? 'right' : 'left']++, onTap: () => n.tap++, onSoft: () => n.soft++, onDrop: () => n.drop++});
  return {g, n};
}
const slide = (g, from, to, ms, steps = 12, t0 = 0) => { for (let i = 1; i <= steps; i++) g.move(from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps, t0 + ms * i / steps); };
test('세 칸 너비를 끌면 세 칸 움직인다', () => { const {g, n} = hand(); g.down(100, 100, 0); slide(g, [100, 100], [190, 100], 400); g.up(190, 100, 410); assert.deepEqual(n, {left: 0, right: 3, tap: 0, soft: 0, drop: 0}); });
test('끌었다가 되돌아오면 제자리다', () => { const {g, n} = hand(); g.down(100, 100, 0); slide(g, [100, 100], [190, 100], 300); slide(g, [190, 100], [100, 100], 300, 12, 300); assert.equal(n.left, n.right); });
test('옆으로 끌던 손가락이 아래로 가도 떨어지지 않는다', () => { const {g, n} = hand(); g.down(100, 100, 0); slide(g, [100, 100], [160, 100], 200); slide(g, [160, 100], [160, 260], 80, 8, 200); g.up(160, 260, 285); assert.equal(n.soft + n.drop, 0); });
test('짧은 접촉만 탭이다', () => { const {g, n} = hand(); g.down(5, 5, 0); g.move(9, 8, 50); g.up(9, 8, 200); assert.equal(n.tap, 1); g.down(5, 5, 1000); g.up(5, 5, 1400); assert.equal(n.tap, 1); });
test('빠르게 쓸면 바로 놓기, 천천히 끌면 내리기만', () => {
  let h = hand(); h.g.down(50, 50, 0); slide(h.g, [50, 50], [52, 140], 80, 6); h.g.up(52, 140, 84); assert.equal(h.n.drop, 1);
  h = hand(); h.g.down(50, 50, 0); slide(h.g, [50, 50], [52, 141], 700); h.g.up(52, 141, 710); assert.equal(h.n.soft, 3); assert.equal(h.n.drop, 0);
});
test('블록이 굳으면 아래로 끌던 손가락은 떼기 전까지 쉬고, 옆 끌기는 이어진다', () => {
  let h = hand(); h.g.down(50, 50, 0); slide(h.g, [50, 50], [50, 115], 60, 5); const before = h.n.soft; h.g.locked(); slide(h.g, [50, 115], [50, 300], 60, 5, 60); h.g.up(50, 300, 125); assert.equal(h.n.soft, before); assert.equal(h.n.drop, 0);
  h.g.down(50, 50, 500); h.g.up(50, 50, 550); assert.equal(h.n.tap, 1);
  h = hand(); h.g.down(50, 50, 0); slide(h.g, [50, 50], [80, 50], 60); h.g.locked(); slide(h.g, [80, 50], [110, 50], 60, 5, 60); assert.equal(h.n.right, 2);
});
test('밀린 시간은 100ms까지만 흐른다', () => { let n = 0; const c = BT.clock(() => n++); c.tick(60000); assert.equal(n, 6); c.reset(); for (let i = 0; i < 60; i++) c.tick(1000 / 60); assert.ok(Math.abs(n - 66) <= 1); });
test('같은 씨앗은 같은 순서', () => { const a = BT.rng(7), b = BT.rng(7); for (let i = 0; i < 20; i++) { const v = a(); assert.equal(v, b()); assert.ok(v >= 0 && v < 1); } });
test('중간 이동 이벤트가 빠진 쓸기와 마지막 한 칸도 반영한다', () => {
  const {g, n} = hand();
  g.down(10, 10, 0); g.up(10, 80, 50);
  assert.equal(n.drop, 1);
  g.down(10, 10, 100); g.move(35, 10, 130); g.up(41, 10, 140);
  assert.equal(n.right, 1); assert.equal(n.tap, 0);
});
test('휴식 안내는 멈춘 시간을 빼고 30분을 세며 5분 초과 휴식 뒤 다시 센다', () => {
  const timer = BT.breakTimer();
  for (let i = 1; i < 18000; i++) timer.tick(i * 100, 100);
  assert.equal(timer.due(), false);
  timer.tick(1900000, 100); assert.equal(timer.due(), true);
  timer.tick(2200001, 100); assert.equal(timer.due(), false);
});
