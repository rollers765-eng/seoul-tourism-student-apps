const test = require('node:test'), assert = require('node:assert/strict');
const Clock = require('../turbulence/js/clock.js');
const setup = () => { let steps = 0, draws = 0; const c = Clock.create({step: () => { steps++; }, render: () => { draws++; }}); return {c, steps: () => steps, draws: () => draws}; };
const count3 = c => { c.start(); for (let i = 0; i < 61; i++) c.tick(50); };
for (const fps of [30, 60, 120]) test(`초당 ${fps}장에서 75초 뒤 4500번`, () => {
  const {c, steps} = setup(); c.start(); while (c.state === 'countdown') c.tick(10);
  const from = steps(); for (let i = 0; i < 75 * fps; i++) c.tick(1000 / fps);
  assert.ok(Math.abs(steps() - from - 4500) <= 1, String(steps() - from));
});
test('시작 전 3초를 세는 동안 진행하지 않는다', () => {
  const {c, steps, draws} = setup(); c.start();
  for (let i = 0; i < 29; i++) c.tick(100);
  assert.equal(c.state, 'countdown'); assert.equal(c.count, 1); assert.equal(steps(), 0); assert.ok(draws() > 0);
  c.tick(100); c.tick(100); assert.equal(c.state, 'running');
});
test('한 번에 2초가 밀려도 0.25초만 따라간다', () => {
  const {c, steps} = setup(); count3(c); const from = steps(); c.tick(2000);
  assert.ok(steps() - from <= 15);
});
test('멈추면 진행하지 않고, 이어 하면 3초를 센다', () => {
  const {c, steps} = setup(); count3(c); c.pause(); assert.equal(c.state, 'paused');
  const from = steps(); for (let i = 0; i < 100; i++) c.tick(16); assert.equal(steps(), from);
  c.resume(); assert.equal(c.state, 'countdown'); assert.equal(c.count, 3);
  for (let i = 0; i < 28; i++) c.tick(100); assert.equal(steps(), from);
  for (let i = 0; i < 5; i++) c.tick(100); assert.ok(steps() > from);
});
test('카운트다운 중에 멈춰도 다시 3초부터', () => {
  const {c} = setup(); c.start(); for (let i = 0; i < 20; i++) c.tick(100);
  c.pause(); assert.equal(c.state, 'paused'); c.resume(); assert.equal(c.count, 3);
});
test('step이 true를 돌려주면 done이고 멈춰도 바뀌지 않는다', () => {
  let n = 0; const c = Clock.create({step: () => ++n === 5, render() {}}); count3(c); c.tick(200);
  assert.equal(c.state, 'done'); assert.equal(n, 5); c.pause(); c.resume(); assert.equal(c.state, 'done');
});
