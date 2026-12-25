const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const Rank = require('../turbulence/js/rank.js');
const memory = () => { const m = new Map(); return {getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m}; };
// 시계를 직접 돌리는 가짜 서버. 발급 뒤 75초가 안 되면 실제 서버처럼 거절한다.
function world({late = 0, startFails = false} = {}) {
  const w = {time: 1e6, calls: [], online: true, answer: null, storage: memory(), issued: 0, saved: new Set()};
  w.now = () => w.time; w.wait = async ms => { w.time += ms; };
  w.rpc = async (name, body) => {
    w.calls.push([name, body]);
    if (!w.online) throw new Error('offline');
    if (name === 'turbulence_start') { if (startFails) throw new Error('offline'); w.time += late; w.issued = w.time; return {ok: true, ticket: 't' + w.calls.length}; }
    if (name === 'turbulence_submit') { if (w.answer) return w.answer; if (w.time - w.issued < 75000) return {ok: false, reason: 'too_early'}; w.saved.add(body.p_ticket); return {ok: true, nickname: body.p_nickname, dept: body.p_dept, best: body.p_score, place: 1}; }
    return [];
  };
  w.rank = () => Rank.create({rpc: w.rpc, storage: w.storage, now: w.now, wait: w.wait});
  w.sent = () => w.calls.filter(c => c[0] === 'turbulence_submit'); return w;
}
const card = {nickname: '구름토끼', dept: '카페경영과', score: 1200, delivered: 5};

test('ticket이 늦게 와도 받은 때부터 75초를 채운 뒤 보낸다', async () => {
  const w = world({late: 8000}), rank = w.rank(), began = w.time, run = rank.begin('cabin'); await run.ticket;
  w.time = began + 75000; const r = await rank.submit(run, card);
  assert.equal(r.ok, true); assert.equal(w.sent().length, 1); assert.ok(w.time - w.issued >= 75000);
});
test('ticket이 없으면 기기 기록으로만 남고 안내한다', async () => {
  const w = world({startFails: true}), rank = w.rank(), run = rank.begin('cabin'); assert.equal(await run.ticket, null);
  const r = await rank.submit(run, card); assert.deepEqual([r.ok, r.reason], [false, 'no_ticket']); assert.equal(w.sent().length, 0); assert.match(Rank.say(r), /기기 기록/);
});
test('시작 확인은 잠깐 끊겨도 몇 번 더 시도한다', async () => {
  const w = world(); w.online = false; const real = w.wait; let n = 0; w.wait = async ms => { await real(ms); if (++n === 2) w.online = true; };
  const run = w.rank().begin('cafe'); assert.ok(await run.ticket);
});
test('끊기면 보관하고 다시 연결되면 한 번만 보낸다', async () => {
  const w = world(), rank = w.rank(), run = rank.begin('cabin'); await run.ticket; w.time += 75000; w.online = false;
  const r = await rank.submit(run, card); assert.equal(r.reason, 'kept'); assert.equal(w.saved.size, 0);
  w.online = true; w.calls.length = 0; const again = w.rank(); await Promise.all([again.flush(), again.flush()]); await again.flush();
  assert.equal(w.sent().length, 1); assert.equal(w.saved.size, 1);
});
test('30분이 지난 보관 기록은 보내지 않고 지운다', async () => {
  const w = world(), rank = w.rank(), run = rank.begin('cabin'); await run.ticket; w.time += 75000; w.online = false; await rank.submit(run, card);
  w.online = true; w.calls.length = 0; w.time += 30 * 60000; await rank.flush(); assert.equal(w.sent().length, 0); assert.equal(JSON.parse(w.storage.getItem('turbulence.v1.pending')).length, 0);
});
test('nickname_in_use는 기록을 지키고 별명만 다시 받는다', async () => {
  const w = world(), rank = w.rank(), run = rank.begin('cabin'); await run.ticket; w.time += 75000; w.answer = {ok: false, reason: 'nickname_in_use'};
  const r = await rank.submit(run, card); assert.equal(r.reason, 'nickname_in_use'); assert.match(Rank.say(r), /이미 쓰는 별명/);
  w.answer = null; assert.equal((await rank.submit(run, {...card, nickname: '새구름'})).ok, true);
});
test('보관 기록의 별명이 겹치면 지우지 않고 다시 물어본다', async () => {
  const w = world(), rank = w.rank(), run = rank.begin('cabin'); await run.ticket; w.time += 75000; w.online = false; await rank.submit(run, card);
  w.online = true; w.answer = {ok: false, reason: 'nickname_in_use'}; const r = await rank.flush(); assert.equal(r.needName, 1);
  w.answer = null; assert.equal((await rank.flush('새구름')).sent, 1); assert.equal(w.sent().at(-1)[1].p_nickname, '새구름');
});
test('같은 판을 두 번 눌러도 한 번만 등록한다', async () => {
  const w = world(), rank = w.rank(), run = rank.begin('cabin'); await run.ticket; w.time += 75000;
  await Promise.all([rank.submit(run, card), rank.submit(run, card)]); await rank.submit(run, card); assert.equal(w.sent().length, 1);
});
test('숫자 4개 연속과 금칙어 별명은 보내기 전에 막는다', async () => {
  const claw = fs.readFileSync(path.join(__dirname, '../claw3d/rank.js'), 'utf8'), list = [...claw.match(/const BANNED = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  assert.deepEqual(Rank.BANNED, list);
  const w = world(), rank = w.rank(), run = rank.begin('cabin'); await run.ticket; w.time += 75000;
  for (const nickname of ['가', '20240101', '하늘3012', '123', '나쁜시발', 'xFUCKx', '열두글자를넘기는아주긴별명', '별 명', '<b>별</b>', '']) assert.equal((await rank.submit(run, {...card, nickname})).reason, 'nickname_invalid', nickname);
  assert.equal(w.sent().length, 0); for (const good of ['구름토끼', 'sky_7', '윙-12']) assert.equal(Rank.nameProblem(good), '');
});
test('저장이 막혀도 등록할 수 있다', async () => {
  const w = world(); w.storage = {getItem() { throw 1; }, setItem() { throw 1; }}; const rank = w.rank(), run = rank.begin('cabin'); await run.ticket; w.time += 75000; assert.equal((await rank.submit(run, card)).ok, true);
});
test('순위의 별명은 textContent로만 표시', () => {
  for (const f of ['game.js', 'rank.js']) assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '../turbulence/js', f), 'utf8'), /innerHTML|insertAdjacentHTML|document\.write/, f);
});
const held = w => JSON.parse(w.storage.getItem('turbulence.v1.pending') || '[]');
test('기다리거나 보내는 동안 화면을 닫아도 기록이 남는다', async () => {
  const w = world(); let seen = null; w.wait = async ms => { seen = held(w).length; w.time += ms; };
  const rank = w.rank(), run = rank.begin('cabin'); await run.ticket; w.time += 70000;
  assert.equal((await rank.submit(run, card)).ok, true); assert.equal(seen, 1); assert.equal(held(w).length, 0);
});
test('보내는 중인 판은 다시 보내기가 건드리지 않는다', async () => {
  const w = world(); let rank; w.wait = async ms => { await rank.flush(); w.time += ms; };
  rank = w.rank(); const run = rank.begin('cabin'); await run.ticket; w.time += 70000;
  assert.equal((await rank.submit(run, card)).ok, true); assert.equal(w.sent().length, 1);
});
test('별명이 겹친 판은 화면을 떠나도 남고, 새 별명을 받을 때까지 다시 보내지 않는다', async () => {
  const w = world(), rank = w.rank(), run = rank.begin('cabin'); await run.ticket; w.time += 75000; w.answer = {ok: false, reason: 'nickname_in_use'};
  await rank.submit(run, card); assert.equal(held(w).length, 1); assert.equal(rank.needName(), 1); w.calls.length = 0;
  const later = w.rank(); assert.equal((await later.flush()).needName, 1); assert.equal(w.sent().length, 0);
  w.answer = null; const r = await later.flush('새구름'); assert.equal(r.sent, 1); assert.equal(r.done[0].ticket, run.id); assert.equal(r.done[0].result.place, 1); assert.equal(later.needName(), 0);
});
test('서버가 받지 않는 판은 보관하지 않는다', async () => {
  const w = world(), rank = w.rank(), run = rank.begin('cabin'); await run.ticket; w.time += 75000; w.answer = {ok: false, reason: 'invalid_round'};
  await rank.submit(run, card); assert.equal(held(w).length, 0);
});
test('아직 이르다는 답이 거듭되면 버리지 않고 보관한다', async () => {
  const w = world(), rank = w.rank(), run = rank.begin('cabin'); await run.ticket; w.time += 75000; w.answer = {ok: false, reason: 'too_early'};
  assert.equal((await rank.submit(run, card)).reason, 'kept'); assert.equal(held(w).length, 1);
});
test('자동 재전송 중 바꾼 별명은 연결이 끊겨도 다음 전송에 쓴다', async () => {
  const w = world(), rank = w.rank();
  const run = rank.begin('cafe'); await run.ticket; w.time += 80000;
  w.answer = {ok: false, reason: 'nickname_in_use'};
  await rank.submit(run, card);
  w.online = false; w.answer = null;
  await Promise.all([rank.flush(), rank.flush('새구름')]);
  assert.equal(rank.pending(), 1); assert.equal(rank.needName(), 0);
  w.online = true; const result = await w.rank().flush();
  assert.equal(result.done.length, 1); assert.equal(w.sent().at(-1)[1].p_nickname, '새구름');
});
