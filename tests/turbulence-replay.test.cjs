const test = require('node:test'), assert = require('node:assert/strict');
const Replay = require('../turbulence/js/replay.js'), Rules = require('../turbulence/js/rules.js'), Venues = require('../turbulence/js/venues.js');
// 정한 시각에 정한 개수를 쏟는 가짜 한 판
function record(spills, seconds = 75) {
  const r = Rules.createRound({venue: Venues.cabin, seed: 1}), log = Replay.create();
  for (let n = 1; n <= seconds * 60; n++) { r.t = n / 60; const hit = spills.filter(s => Math.abs(s - r.t) < 1e-6); log.push(r, hit.map((_, i) => ({type: 'spill', id: i, kind: 'water'}))); }
  return log;
}
test('가장 많이 쏟은 순간의 앞뒤 2초', () => {
  const frames = record([10, 40, 40.5, 40.8]).best();
  assert.ok(Math.abs(frames[0].t - 38) < .05, String(frames[0].t)); assert.ok(Math.abs(frames.at(-1).t - 42) < .05, String(frames.at(-1).t));
  assert.ok(Math.abs(frames.length - 121) <= 1, String(frames.length));
  assert.equal(frames.flatMap(f => f.events).filter(e => e.type === 'spill').length, 3);
});
test('시작과 끝에서 쏟아도 범위를 벗어나지 않는다', () => {
  assert.ok(record([.5]).best()[0].t > 0); assert.ok(record([74.5]).best().at(-1).t <= 75);
});
test('쏟지 않으면 빈 배열', () => assert.deepEqual(record([]).best(), []));
test('기록은 나중에 바뀐 판의 영향을 받지 않는다', () => {
  const r = Rules.createRound({venue: Venues.cabin, seed: 1}), log = Replay.create(); r.t = 1; r.tray.tx = 5; log.push(r, []); log.push(r, [{type: 'spill', id: 1}]);
  const x = r.tray.items[0].x, no = r.walker.no; r.tray.tx = -9; r.tray.items[0].x = 9; r.walker.no = 99;
  const f = log.best()[0]; assert.equal(f.tray.tx, 5); assert.equal(f.tray.items[0].x, x); assert.equal(f.walker.no, no);
});
test('재생은 0.4배속이고 사건은 한 번씩만 나온다', () => {
  const p = Replay.player(record([40]).best()); let ms = 0, spills = 0, step;
  do { step = p.tick(16); ms += 16; spills += step.events.filter(e => e.type === 'spill').length; } while (!step.done && ms < 60000);
  assert.ok(Math.abs(ms - 10000) < 200, String(ms)); assert.equal(spills, 1);
});
test('재생 화면은 두 장면 사이를 부드럽게 잇는다', () => {
  const log = Replay.create(), r = Rules.createRound({venue: Venues.cabin, seed: 1});
  for (let n = 1; n <= 4; n++) { r.t = n / 60; r.tray.tx = n; log.push(r, n === 4 ? [{type: 'spill', id: 1}] : []); }
  const p = Replay.player(log.best()), a = p.tick(0).round.tray.tx, b = p.tick(40).round.tray.tx; assert.ok(b > a && b < a + 1.9, a + ' ' + b);
});
