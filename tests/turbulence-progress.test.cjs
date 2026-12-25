const test = require('node:test'), assert = require('node:assert/strict');
const Progress = require('../turbulence/js/progress.js');
const memory = (seed = {}) => { const m = new Map(Object.entries(seed)); return {getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), m}; };
const round = (over = {}) => ({practice: false, score: 1000, delivered: 1, met: ['traveler'], ...over});
test('등급 경계 0, 30, 120, 300', () => {
  for (const [n, name] of [[0, '실습생'], [29, '실습생'], [30, '정식 직원'], [119, '정식 직원'], [120, '매니저'], [299, '매니저'], [300, '전설의 매니저']]) assert.equal(Progress.gradeOf(n).name, name, String(n));
  assert.equal(Progress.gradeOf(29).left, 1); assert.equal(Progress.gradeOf(300).left, 0);
  const p = Progress.create(memory()); assert.equal(p.finish('cabin', round({delivered: 20})).rankUp, null);
  assert.equal(p.finish('cabin', round({delivered: 12})).rankUp, '정식 직원'); assert.equal(p.grade().total, 32);
});
test('전달한 손님만 도감에 한 번 등록', () => {
  const store = memory(), p = Progress.create(store);
  assert.deepEqual(p.finish('cabin', round({met: ['traveler', 'sleeper']})).newGuests, ['traveler', 'sleeper']);
  assert.deepEqual(p.finish('cabin', round({met: ['sleeper', 'worker']})).newGuests, ['worker']);
  const book = Progress.create(store).book(); assert.equal(book.length, 24); assert.deepEqual(book.filter(g => g.met).map(g => g.id), ['traveler', 'sleeper', 'worker']);
});
test('최고 기록은 무대마다 따로, 0점은 최고 기록이 아니다', () => {
  const p = Progress.create(memory()); assert.equal(p.finish('cafe', round({score: 0, met: []})).isBest, false);
  assert.equal(p.finish('cafe', round({score: 500})).isBest, true); assert.equal(p.finish('cafe', round({score: 500})).isBest, false); assert.equal(p.best('cafe'), 500); assert.equal(p.best('cabin'), 0);
});
test('연습은 아무것도 남기지 않는다', () => {
  const p = Progress.create(memory()); assert.deepEqual(p.finish('cabin', round({practice: true})), {newGuests: [], rankUp: null, isBest: false}); assert.equal(p.grade().total, 0);
});
test('storage가 예외를 던지거나 값이 깨져도 게임과 결과가 정상', () => {
  const bad = {getItem() { throw new Error('막힘'); }, setItem() { throw new Error('막힘'); }};
  const p = Progress.create(bad); assert.equal(p.finish('cabin', round()).isBest, true); assert.equal(p.best('cabin'), 1000); p.set('music', false); assert.equal(p.settings.music, false);
  for (const text of ['{', 'null', '[]', '{"met":5,"best":"x","delivered":"많이","settings":null}']) { const q = Progress.create(memory({'turbulence.v1.progress': text})); assert.equal(q.grade().total, 0); assert.equal(q.best('cabin'), 0); assert.equal(q.settings.music, true); assert.equal(q.finish('cabin', round()).isBest, true); }
  assert.equal(Progress.create(undefined).grade().name, '실습생');
});
test('설정은 다시 열어도 남는다', () => {
  const store = memory(); Progress.create(store).set('sfx', false); assert.equal(Progress.create(store).settings.sfx, false);
  assert.ok([...store.m.keys()].every(k => k.startsWith('turbulence.v1.')));
});
test('창을 둘 열어도 서로의 기록을 지우지 않는다', () => {
  const store = memory(), a = Progress.create(store), b = Progress.create(store);
  a.finish('cabin', round({score: 3000, delivered: 10})); b.finish('cabin', round({score: 900, delivered: 5, met: ['sleeper']})); b.set('sfx', false);
  const now = Progress.create(store); assert.equal(now.grade().total, 15); assert.equal(now.best('cabin'), 3000); assert.equal(now.book().filter(g => g.met).length, 2);
});
