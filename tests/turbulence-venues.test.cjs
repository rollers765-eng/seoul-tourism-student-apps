const test = require('node:test'), assert = require('node:assert/strict');
const Rules = require('../turbulence/js/rules.js'), Venues = require('../turbulence/js/venues.js'), {play, average} = require('./turbulence-bot.cjs');
const rest = {x: 0, z: 0, active: false};
function watch(venue, seed, see) { const r = Rules.createRound({venue, seed}); while (!r.done) see(r, Rules.step(r, rest)); return r; }

test('무대와 학과 연결', () => {
  assert.deepEqual(Venues.list.map(v => [v.id, v.dept]), [['cabin', '관광서비스과'], ['cafe', '카페경영과'], ['banquet', '외식조리과']]);
  for (const v of Venues.list) assert.equal(Venues[v.id], v);
});
test('무대마다 메뉴 3종, 손님 8명, 드문 손님 2명, 전체 손님 id 24개가 서로 다름', () => {
  for (const v of Venues.list) {
    assert.equal(Object.keys(v.items).length, 3); assert.equal(v.guests.length, 8); assert.equal(v.guests.filter(g => g.rare).length, 2);
    for (const g of v.guests) assert.ok(g.name && g.line && g.look, g.id);
  }
  const all = Venues.list.flatMap(v => v.guests);
  for (const key of ['id', 'name', 'line']) assert.equal(new Set(all.map(g => g[key])).size, 24, key);
  assert.equal(new Set(all.map(g => JSON.stringify(g.look))).size, 24);
});
test('흔들림 지속 시간이 표의 범위 안', () => {
  const span = {cabin: [1.6, 2.4], cafe: [.5, .8], banquet: [.25, .25]};
  for (const v of Venues.list) {
    let seen = null, n = 0;
    watch(v, 5, (r, ev) => { if (r.sway && r.sway !== seen) { seen = r.sway; if (seen.special) return; n++; assert.ok(seen.last >= span[v.id][0] && seen.last <= span[v.id][1], v.id + seen.last); } });
    assert.ok(n > 8, v.id + n);
  }
});
test('카페는 예고한 쪽으로 흔들린 뒤 곧바로 반대로 흔들린다', () => {
  let cue = null, first = null, turned = 0, wrong = 0;
  watch(Venues.cafe, 9, (r, ev) => {
    for (const e of ev) if (e.type === 'cue') cue = e.dir;
    if (r.sway && r.sway !== first) { if (first && first.at + first.last >= r.sway.at - .02) { turned++; if (Math.sign(first.x) === Math.sign(r.sway.x)) wrong++; } else if (Math.sign(r.sway.x) !== (cue === 'left' ? -1 : 1)) wrong++; first = r.sway; }
  });
  assert.ok(turned > 8, String(turned)); assert.equal(wrong, 0);
});
test('연회장의 덜컹임은 쟁반이 기울어 있을수록 멀리 밀어낸다', () => {
  const move = tilt => { const t = Rules.createTray(['steak']); t.tz = tilt; const input = {x: 0, z: tilt / Rules.MAX_TILT, active: true};
    for (let n = 0; n < 15; n++) Rules.stepTray(t, input, {x: 0, z: 0, jolt: .7}, Venues.banquet); return t.items[0].z; };
  assert.equal(move(0), 0); assert.ok(move(8) > move(4) * 2.2);
});
test('연회장의 흔들림에는 덜컹임이 있고 다른 무대에는 없다', () => {
  for (const v of Venues.list) { let most = 0; watch(v, 3, r => { most = Math.max(most, r.force.jolt); }); assert.equal(most > 0, v.id === 'banquet', v.id); }
});
test('카페 특별 상황은 급한 손님 셋이 연달아 오고 걷는 2초는 유지', () => {
  let seen = false, line = [], last = null, walked = 0, spans = [];
  watch(Venues.cafe, 11, (r, ev) => {
    if (ev.some(e => e.type === 'special')) { seen = true; last = r.walker; return; }
    if (seen && r.walker !== last && line.length < 3) { last = r.walker; line.push(r.walker.guest.urgent); spans.push(r.walker.left); }
  });
  assert.deepEqual(line, [true, true, true]); assert.ok(spans.every(s => s > 1.9 && s <= 2), String(spans));
});
test('연회장 특별 상황은 4초간 어두워진다', () => {
  let dark = 0; watch(Venues.banquet, 11, r => { if (r.dark > 0) dark++; });
  assert.ok(Math.abs(dark / 60 - 4) < .05, String(dark));
});
test('특별 상황은 무대마다 한 판에 한 번', () => {
  for (const v of Venues.list) { let n = 0; watch(v, 21, (r, ev) => { n += ev.filter(e => e.type === 'special').length; }); assert.equal(n, 1, v.id); }
});
test('세 무대 모두 25건, 22500점 이하', () => {
  for (const v of Venues.list) for (let s = 1; s <= 15; s++) { const r = play(v, s, 'good'); assert.ok(r.delivered <= 25 && r.score <= 22500); }
});
test('자동 연습 상대의 평균 점수 차이가 20% 안', () => {
  const scores = Venues.list.map(v => average(v, 'regular', 100).score);
  assert.ok((Math.max(...scores) - Math.min(...scores)) / Math.max(...scores) <= .2, scores.join(' '));
});
test('수평으로 든 쟁반에서는 덜컹임만으로 넘어지지 않고, 크게 기울였으면 넘어진다', () => {
  const run = tilt => { const t = Rules.createTray(['dessert']); t.tz = tilt; let fell = false;
    for (let n = 0; n < 15; n++) fell ||= Rules.stepTray(t, {x: 0, z: tilt / Rules.MAX_TILT, active: true}, {x: 3, z: 0, jolt: .7}, Venues.banquet).some(e => e.type === 'spill'); return fell; };
  assert.equal(run(0), false); assert.equal(run(15), true);
});
test('카페와 연회장은 같은 쪽 흔들림이 몇 번 이어진 뒤 바뀐다', () => {
  for (const v of [Venues.cafe, Venues.banquet]) {
    const dirs = []; watch(v, 7, (r, ev) => { for (const e of ev) if (e.type === 'cue') dirs.push(e.dir); });
    for (let i = 0; i + v.sway.streak <= dirs.length; i += v.sway.streak) assert.equal(new Set(dirs.slice(i, i + v.sway.streak)).size, 1, dirs.join());
    assert.ok(new Set(dirs).size > 1);
  }
});
test('카페와 연회장에서는 밀린 뒤에도 잠깐 더 미끄러지고, 기내에서는 그렇지 않다', () => {
  for (const v of Venues.list) {
    let ended = -1, tail = 0, prev = null;
    watch(v, 3, r => { if (prev && !r.sway) ended = r.t; if (!r.sway && r.force.glide > 0) tail = Math.max(tail, r.t - ended); prev = r.sway; });
    if (v.id === 'cabin') assert.equal(tail, 0); else assert.ok(Math.abs(tail - v.sway.tail) < .05, v.id + tail);
  }
});
test('미끄러지는 동안에는 가만히 두면 더 멀리 간다', () => {
  const move = glide => { const t = Rules.createTray(['latte']); t.items[0].vx = .6; for (let n = 0; n < 40; n++) Rules.stepTray(t, rest, {x: 0, z: 0, jolt: 0, glide}, Venues.cafe); return t.items[0].x; };
  assert.ok(move(.8) > move(0) * 1.3);
});
test('우연히 급한 손님도 단체 주문 셋에 포함한다', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const r = Rules.createRound({venue: Venues.cafe, seed});
    r.phase = 1; r.rush = 3; r.nextCue = r.specialAt = Infinity;
    for (let n = 0; n < 540; n++) Rules.step(r, rest);
    assert.equal(r.walker.no, 4); assert.equal(r.rush, 0);
  }
});
