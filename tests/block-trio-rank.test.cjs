const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {BT, dir, run: file} = require('./block-trio-load.cjs'); file('js/rank.js'); const Rank = BT.Rank;
function world({startFails = false, blocked = false} = {}) {
  const w = {time: 1e6, calls: [], online: true, answer: null, m: {}, saved: new Set()};
  w.rpc = async (name, body) => {
    w.calls.push([name, body]); if (!w.online) throw new Error('offline');
    if (name === 'block_trio_start') { if (startFails) throw new Error('offline'); return {ok: true, ticket: 't' + w.calls.length}; }
    if (name === 'block_trio_submit') { if (w.answer) return w.answer; w.saved.add(body.p_ticket); return {ok: true, nickname: body.p_nickname, best: body.p_score, place: 1}; }
    return [];
  };
  w.rank = () => Rank.create({rpc: w.rpc, load: k => w.m[k] === undefined ? null : JSON.parse(w.m[k]), save: (k, v) => { if (blocked) return false; w.m[k] = JSON.stringify(v); return true; }, now: () => w.time, wait: async ms => { w.time += ms; if (w.waited) w.waited(); }});
  w.sent = () => w.calls.filter(c => c[0] === 'block_trio_submit'); w.held = () => JSON.parse(w.m.pending || '[]'); return w;
}
const start = async (w, rank = w.rank()) => { const run = rank.begin('fruit'); await run.ticket; w.time += 60000; return [rank, run]; };
test('시작할 때 고른 게임으로 확인을 받고 정수 점수를 한 번 보낸다', async () => {
  const w = world(), [rank, run] = await start(w); assert.equal(w.calls[0][1].p_game, 'fruit'); assert.match(w.calls[0][1].p_owner, /^[a-f0-9]{64}$/);
  await Promise.all([rank.submit(run, '구름토끼', 1200.6), rank.submit(run, '구름토끼', 1200.6)]); await rank.submit(run, '구름토끼', 1200.6);
  assert.equal(w.sent().length, 1); assert.equal(w.sent()[0][1].p_score, 1201); assert.equal(w.held().length, 0); assert.match(Rank.say(run.result), /구름토끼.*1위.*1,201점/);
});
test('확인을 못 받은 판은 보내지 않고 안내한다', async () => { const w = world({startFails: true}), [rank, run] = await start(w), r = await rank.submit(run, '구름토끼', 10); assert.equal(r.reason, 'no_ticket'); assert.equal(w.sent().length, 0); assert.match(Rank.say(r), /기기 기록/); });
test('시작 확인은 잠깐 끊겨도 몇 번 더 시도한다', async () => { const w = world(); w.online = false; let n = 0; w.waited = () => { if (++n === 2) w.online = true; }; assert.ok(await w.rank().begin('luggage').ticket); });
test('끊기면 보관하고 다시 연결되면 한 번만 보낸다', async () => {
  const w = world(), [rank, run] = await start(w); w.online = false; assert.equal((await rank.submit(run, '구름토끼', 10)).reason, 'kept'); assert.equal(w.held().length, 1);
  w.online = true; w.calls.length = 0; const again = w.rank(); await Promise.all([again.flush(), again.flush()]); await again.flush(); assert.equal(w.sent().length, 1); assert.equal(w.saved.size, 1);
});
test('2시간이 지난 보관 기록은 보내지 않고 지운다', async () => { const w = world(), [rank, run] = await start(w); w.online = false; await rank.submit(run, '구름토끼', 10); w.online = true; w.calls.length = 0; w.time += 2 * 3600e3; await rank.flush(); assert.equal(w.sent().length, 0); assert.equal(w.held().length, 0); });
test('겹친 별명은 기록을 지키고, 새 별명으로 올린다', async () => {
  const w = world(), [rank, run] = await start(w); w.answer = {ok: false, reason: 'nickname_in_use'}; assert.match(Rank.say(await rank.submit(run, '구름토끼', 10)), /이미 쓰는 별명/); assert.equal(rank.needName(), 1);
  w.calls.length = 0; const later = w.rank(); await later.flush(); assert.equal(w.sent().length, 0);
  w.answer = null; const r = await later.flush('새구름'); assert.equal(r.done[0].ticket, run.id); assert.equal(w.sent()[0][1].p_nickname, '새구름'); assert.equal(later.pending(), 0);
});
test('같은 화면에서 별명만 고쳐 다시 올린다', async () => { const w = world(), [rank, run] = await start(w); w.answer = {ok: false, reason: 'nickname_in_use'}; await rank.submit(run, '구름토끼', 10); w.answer = null; assert.equal((await rank.submit(run, '새구름', 10)).ok, true); assert.equal(rank.pending(), 0); });
test('쓸 수 없는 별명은 보내기 전에 막는다', async () => {
  const w = world(), [rank, run] = await start(w); for (const n of ['가', '20240101', '하늘3012', '123', '나쁜시발', 'xFUCKx', '열두글자를넘기는아주긴별명', '별 명', '<b>별</b>', '']) assert.equal((await rank.submit(run, n, 10)).reason, 'nickname_invalid', n);
  assert.equal(w.sent().length, 0); for (const n of ['구름토끼', 'sky_7', '윙-12']) assert.equal(Rank.nameProblem(n), '');
});
test('서버가 거절한 판은 보관하지 않는다', async () => { const w = world(), [rank, run] = await start(w); w.answer = {ok: false, reason: 'invalid_round'}; await rank.submit(run, '구름토끼', 10); assert.equal(w.held().length, 0); });
test('저장이 막혀도 등록하고, 끊긴 기록도 화면을 닫기 전까지 지킨다', async () => { const w = world({blocked: true}), [rank, run] = await start(w); w.online = false; await rank.submit(run, '구름토끼', 10); assert.equal(rank.pending(), 1); w.online = true; await rank.flush(); assert.equal(rank.pending(), 0); assert.equal(w.saved.size, 1); });
test('공개 주소에서만 서버에 연결한다', () => { const at = (hostname, pathname) => Rank.live({hostname, pathname}); assert.ok(at('rollers765-eng.github.io', '/seoul-tourism-student-apps/block-trio/')); assert.ok(!at('localhost', '/seoul-tourism-student-apps/block-trio/')); assert.ok(!at('rollers765-eng.github.io', '/other/')); });
test('별명은 글자로만 표시한다', () => { const app = fs.readFileSync(path.join(dir, 'js/app.js'), 'utf8'); for (const line of app.split('\n')) if (/nickname/.test(line)) assert.doesNotMatch(line, /insertAdjacentHTML|innerHTML = [^']/); });
test('자동 재전송 중 바꾼 별명은 연결이 끊겨도 다음 전송에 쓴다', async () => {
  const w = world(), rank = w.rank();
  const run = rank.begin('fruit'); await run.ticket; w.time += 80000;
  w.answer = {ok: false, reason: 'nickname_in_use'};
  await rank.submit(run, '구름토끼', 100);
  w.online = false; w.answer = null;
  await Promise.all([rank.flush(), rank.flush('새구름')]);
  assert.equal(rank.pending(), 1); assert.equal(rank.needName(), 0);
  w.online = true; const result = await w.rank().flush();
  assert.equal(result.done.length, 1); assert.equal(w.sent().at(-1)[1].p_nickname, '새구름');
});
