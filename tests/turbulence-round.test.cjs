const test = require('node:test'), assert = require('node:assert/strict');
const Rules = require('../turbulence/js/rules.js'), Venues = require('../turbulence/js/venues.js');
const venue = Venues.cabin, rest = {x: 0, z: 0, active: false};
const make = (seed = 1, practice = false) => Rules.createRound({venue, seed, practice});
// 이상적인 서비스: 매 순간 쟁반과 음료를 붙잡아 둔다.
function hold(r) {
  r.tray.tx = r.tray.tz = 0;
  for (const i of r.tray.items) { i.home ??= [i.x, i.z]; [i.x, i.z] = i.home; i.vx = i.vz = i.strain = 0; Object.assign(i.slosh, {x: 0, z: 0, vx: 0, vz: 0}); }
}
function play(r, {sec = 80, ideal = true, each} = {}) {
  const log = [];
  for (let n = 0; n < sec * 60; n++) {
    if (ideal) hold(r);
    const ev = Rules.step(r, rest);
    for (const e of ev) log.push({...e, t: r.t});
    each?.(r, ev);
  }
  return log;
}
const until = (r, ok, each) => { for (let n = 0; n < 5000; n++) { each?.(r); const ev = Rules.step(r, rest); if (ok(r, ev)) return ev; } assert.fail('조건에 이르지 못함'); };
const count = (log, type) => log.filter(e => e.type === type).length;

test('점수 계산', () => {
  assert.equal(Rules.points(1, 0, 0), 150);
  assert.equal(Rules.points(0, 0, 0), 100);
  assert.equal(Rules.points(1, 4, 0), 300);
  assert.equal(Rules.points(1, 99, 2), 900);
});
test('75초에 한 번만 끝나고 그 뒤에는 변하지 않는다', () => {
  const r = make(), log = play(r);
  assert.equal(count(log, 'end'), 1);
  assert.equal(r.t, 75); assert.equal(r.done, true);
  const frozen = JSON.stringify(r);
  assert.deepEqual(Rules.step(r, rest), []);
  assert.equal(JSON.stringify(r), frozen);
});
test('구간은 20초와 50초에 바뀌고 새 쟁반은 2, 3, 4잔', () => {
  const r = make(3); assert.equal(r.tray.items.length, 2);
  const sizes = {0: new Set([2]), 1: new Set(), 2: new Set()};
  const log = play(r, {each: (q, ev) => { if (ev.some(e => e.type === 'refill')) sizes[q.phase].add(q.tray.items.length); }});
  assert.deepEqual(log.filter(e => e.type === 'phase').map(e => e.t), [20, 50]);
  assert.deepEqual(Object.values(sizes).map(s => [...s]), [[2], [3], [4]]);
});
test('구간이 바뀌어도 들고 있던 쟁반은 그대로', () => {
  const r = make(5); let before;
  until(r, (q, ev) => ev.some(e => e.type === 'phase'), q => { hold(q); before = q.tray.items.map(i => i.id); });
  assert.ok(r.tray.items.every(i => before.includes(i.id)));
});
test('주문은 항상 쟁반에 남은 메뉴', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const r = make(seed);
    play(r, {ideal: seed % 2 === 0, each: q => {
      const on = q.tray.items.filter(i => i.state === 'on');
      if (q.walker.mode === 'serve' && on.length && !q.done) assert.ok(on.some(i => i.kind === q.walker.guest.kind), `seed ${seed} t ${q.t}`);
    }});
  }
});
test('주문한 음료를 쏟으면 남은 메뉴로 바뀐다', () => {
  const r = make(2);
  until(r, q => q.walker.mode === 'serve', hold);
  r.tray.items[0].kind = 'water'; r.tray.items[1].kind = 'juice'; r.walker.guest.kind = 'water';
  r.tray.items[0].x = 5;
  assert.ok(Rules.step(r, rest).some(e => e.type === 'spill'));
  assert.equal(r.walker.guest.kind, 'juice'); assert.equal(r.streak, 0);
});
test('쟁반이 비면 1초 안에 채운다', () => {
  const r = make(2);
  r.tray.items.forEach(i => { i.x = 5; }); Rules.step(r, rest);
  assert.equal(r.tray.items.filter(i => i.state === 'on').length, 0);
  const from = r.t; until(r, (q, ev) => ev.some(e => e.type === 'refill'));
  assert.ok(r.t - from <= 1); assert.equal(r.tray.items.length, 2);
});
test('주문한 음료가 1초 거의 멈추면 전달', () => {
  const r = make(4); until(r, q => q.walker.mode === 'serve', hold);
  const from = r.t, ev = until(r, (q, e) => e.some(x => x.type === 'deliver'), hold);
  assert.ok(Math.abs(r.t - from - 1) < .05, String(r.t - from));
  const d = ev.find(e => e.type === 'deliver');
  assert.equal(d.points, 150); assert.equal(r.score, 150); assert.equal(r.delivered, 1); assert.equal(r.streak, 1);
  assert.deepEqual(r.met, [d.guest]);
});
test('음료가 움직이면 1초가 지나도 전달되지 않는다', () => {
  const r = make(4); until(r, q => q.walker.mode === 'serve', hold);
  for (let n = 0; n < 90; n++) {
    r.tray.items.forEach((i, k) => { i.x = k ? .4 : -.4; i.vx = .2; });
    assert.ok(!Rules.step(r, rest).some(e => e.type === 'deliver'));
  }
});
test('흔들리는 동안에도 반대로 기울이면 전달된다', () => {
  const r = make(4); until(r, q => q.walker.mode === 'serve', hold);
  r.sway = {x: 1.6, z: 0, at: r.t, last: 9, shape: 'flat'}; r.cue = null; r.nextCue = 99;
  r.tray.tx = -Math.asin(1.6 / 3 * Math.sin(Math.PI / 10)) * 180 / Math.PI;
  let done = false;
  for (let n = 0; n < 70; n++) done ||= Rules.step(r, {x: -1.6 / 3, z: 0, active: true}).some(e => e.type === 'deliver');
  assert.equal(done, true);
});
for (const [urgent, limit] of [[false, 4], [true, 2.5]]) test(`${limit}초를 넘기면 pass와 연속 0`, () => {
  const r = make(4); until(r, q => q.walker.mode === 'serve', hold);
  r.walker.guest.urgent = urgent; r.walker.left = limit; r.streak = 5;
  const from = r.t;
  until(r, (q, ev) => ev.some(e => e.type === 'pass'), q => { hold(q); q.walker.settled = 0; });
  assert.ok(Math.abs(r.t - from - limit) < .05); assert.equal(r.streak, 0); assert.equal(r.walker.mode, 'walk');
});
test('급한 손님은 2.5초, 보통 손님은 4초로 시작', () => {
  const seen = new Set();
  for (let seed = 1; seed < 40; seed++) { let last; play(make(seed), {each: q => {
    if (q.walker.mode === 'serve' && last === 'walk') { assert.equal(q.walker.left, q.walker.guest.urgent ? 2.5 : 4); seen.add(q.walker.guest.urgent); if (q.phase === 0) assert.equal(q.walker.guest.urgent, false); }
    last = q.walker.mode;
  }}); }
  assert.equal(seen.size, 2);
});
test('넘치는 것은 연속 기록을 끊지 않는다', () => {
  const r = make(1); r.streak = 3; r.tray.items.forEach(i => { i.slosh.x = 1; });
  const ev = Rules.step(r, rest);
  assert.ok(ev.some(e => e.type === 'overflow')); assert.equal(r.streak, 3);
});
test('모든 흔들림은 1.5초 전에 cue가 먼저 나온다', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const cues = []; let was = null, sways = 0;
    play(make(seed), {each: (q, ev) => {
      for (const e of ev) if (e.type === 'cue') cues.push({t: q.t, dir: e.dir});
      if (q.sway && q.sway !== was) {
        sways++;
        const c = cues.find(c => Math.abs(q.t - c.t - 1.5) < .02);
        assert.ok(c, `seed ${seed} t ${q.t}`);
        const s = q.sway, want = {left: s.x < 0, right: s.x > 0, front: s.z < 0, back: s.z > 0}[c.dir];
        assert.ok(want, `방향 ${c.dir}`);
      }
      was = q.sway;
    }});
    assert.ok(sways >= 12, String(sways));
  }
});
test('특별 상황은 35~45초 사이에 정확히 한 번', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const s = play(make(seed)).filter(e => e.type === 'special');
    assert.equal(s.length, 1); assert.ok(s[0].t >= 35 && s[0].t <= 45);
  }
});
test('어떤 판도 25건과 22500점을 넘지 않는다', () => {
  for (let seed = 1; seed <= 200; seed++) { const r = make(seed); play(r); assert.ok(r.delivered <= 25 && r.score <= 22500); assert.ok(r.delivered >= 20); }
});
test('연습은 10초, 점수와 도감에 남지 않는다', () => {
  const r = make(1, true), log = play(r);
  assert.equal(r.t, 10); assert.equal(r.score, 0); assert.deepEqual(r.met, []);
  assert.ok(count(log, 'deliver') >= 1); assert.ok(count(log, 'cue') >= 1);
});
test('같은 씨앗은 같은 판', () => {
  const a = make(9), b = make(9); play(a, {ideal: false}); play(b, {ideal: false}); assert.deepEqual(a, b);
});
test('쏟으면 3초 동안 닦느라 건네지 못하고 손님의 시간은 흐른다', () => {
  const r = make(4); until(r, q => q.walker.mode === 'serve', hold);
  r.walker.left = 4; r.tray.items[1].x = 5; Rules.step(r, rest);
  assert.ok(r.mop > 2.9 && r.mop <= 3);
  const from = r.t;
  until(r, (q, ev) => ev.some(e => e.type === 'deliver' || e.type === 'pass'), hold);
  assert.ok(r.t - from >= 2.9, String(r.t - from));
});
test('잠깐 흔들린 정도로는 멈춤이 처음부터 다시 시작되지 않는다', () => {
  const r = make(4); until(r, q => q.walker.mode === 'serve', hold);
  for (let n = 0; n < 48; n++) { hold(r); Rules.step(r, rest); }
  for (let n = 0; n < 6; n++) { hold(r); r.tray.items.forEach(i => { i.vx = .3; }); Rules.step(r, rest); }
  assert.ok(r.walker.settled > .5 && r.walker.settled < .8, String(r.walker.settled));
});
