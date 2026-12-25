const test = require('node:test'), assert = require('node:assert/strict');
const Rules = require('../turbulence/js/rules.js'), Venues = require('../turbulence/js/venues.js');
const V = Venues.cabin, still = {x: 0, z: 0, jolt: 0}, rest = {x: 0, z: 0, active: false};
const tray = kinds => Rules.createTray(kinds, V);
const run = (t, sec, input, force) => {
  const ev = [];
  for (let i = 0; i < Math.round(sec * 60); i++) ev.push(...Rules.stepTray(t, input, force, V));
  return ev;
};
const spills = ev => ev.filter(e => e.type === 'spill').length;

test('평평하고 흔들림이 없으면 5초 뒤에도 제자리', () => {
  const t = tray(['water', 'coffee']), before = t.items.map(i => [i.x, i.z]);
  run(t, 5, rest, still);
  t.items.forEach((i, n) => assert.ok(Math.hypot(i.x - before[n][0], i.z - before[n][1]) < 0.02));
});
test('끝까지 기울이면 3초 안에 쏟고 spill은 잔마다 한 번', () => {
  for (const kind of Object.keys(V.items)) {
    const t = tray([kind]), ev = run(t, 3, {x: 1, z: 0, active: true}, still);
    assert.equal(spills(ev), 1, kind);
    assert.equal(t.items[0].state, 'fallen');
  }
});
test('흔들림의 반대로 기울이면 버틴다', () => {
  const force = {x: 1.6, z: 0, jolt: 0};
  assert.equal(spills(run(tray(['juice']), 2, {x: 0, z: 0, active: true}, force)), 1);
  assert.equal(spills(run(tray(['juice']), 2, {x: -1.6 / 3, z: 0, active: true}, force)), 0);
});
test('기울기는 18도를 넘지 않고 손을 떼면 0.4초에 0.5도 아래', () => {
  const t = tray([]);
  run(t, 1, {x: 9, z: 0, active: true}, still);
  assert.ok(t.tx <= 18 && t.tx > 17, String(t.tx));
  run(t, 0.4, rest, still);
  assert.ok(Math.abs(t.tx) < 0.5, String(t.tx));
});
test('대각선으로도 전체 기울기는 18도 이하', () => {
  const t = tray([]);
  run(t, 1, {x: 1, z: 1, active: true}, still);
  assert.ok(Math.hypot(t.tx, t.tz) <= 18.001);
});
test('같은 입력은 언제나 같은 결과', () => {
  const scripted = () => {
    const t = tray(['water', 'coffee', 'juice']);
    const ev = [];
    for (let i = 0; i < 300; i++) ev.push(...Rules.stepTray(t, {x: Math.sin(i / 20) * .6, z: Math.cos(i / 31) * .4, active: true}, still, V));
    return {t, ev};
  };
  assert.deepEqual(scripted(), scripted());
});
test('음료끼리 겹치지 않는다', () => {
  const t = tray(['water', 'coffee', 'juice', 'water']);
  for (let i = 0; i < 60; i++) {
    Rules.stepTray(t, {x: .45, z: 0, active: true}, still, V);
    const on = t.items.filter(a => a.state === 'on');
    for (let a = 0; a < on.length; a++) for (let b = a + 1; b < on.length; b++)
      assert.ok(Math.hypot(on[a].x - on[b].x, on[a].z - on[b].z) >= .26);
  }
});
test('처음 자리는 서로 0.4 이상 떨어지고 쟁반 안', () => {
  for (const n of [1, 2, 3, 4]) {
    const it = tray(Array(n).fill('water')).items;
    for (let a = 0; a < n; a++) {
      assert.ok(Math.abs(it[a].x) < .85 && Math.abs(it[a].z) < .5);
      for (let b = a + 1; b < n; b++) assert.ok(Math.hypot(it[a].x - it[b].x, it[a].z - it[b].z) >= .4);
    }
  }
});
test('급하게 뒤집으면 물이 넘쳐 남은 양이 준다', () => {
  const t = tray(['water']), ev = [];
  for (let i = 0; i < 90 && t.items[0].state === 'on'; i++)
    ev.push(...Rules.stepTray(t, {x: Math.floor(i / 14) % 2 ? -1 : 1, z: 0, active: true}, still, V));
  assert.ok(ev.some(e => e.type === 'overflow' && e.amount > 0));
  assert.ok(t.items[0].fill < 1 && t.items[0].fill >= 0);
});
test('중심이 정확히 겹쳐도 두 잔을 갈라 놓는다', () => {
  const t = tray(['water', 'coffee']);
  t.items.forEach(i => i.x = 0);
  run(t, 1 / 60, rest, still);
  assert.ok(Math.abs(t.items[0].x - t.items[1].x) >= Rules.RADIUS * 2 - 1e-8);
});
