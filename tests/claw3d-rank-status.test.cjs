const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const src = readFileSync(path.join(__dirname, '..', 'claw3d', 'rank.js'), 'utf8');

// rank.js를 브라우저 없이 실행하는 하네스 — 서버 응답·시간·대기열을 마음대로 바꾼다.
function makeHarness(opts = {}) {
  let now = 100000, tid = 0, timers = new Map(), saved = new Map();
  if (opts.storage) {
    for (const [k, v] of Object.entries(opts.storage)) saved.set(k, typeof v === 'string' ? v : JSON.stringify(v));
  }
  const calls = [];
  const profiles = [];
  let mode = opts.mode || 'ok';          // ok | offline | nickname_in_use | invalid_round
  const server = { dollTotal: 0, rounds: 0, attempts: 0, best: 0, seen: new Set(), toFastFirst: !!opts.toFastFirst };
  const storage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: (k) => saved.delete(k) };
  const window = {};
  const document = { readyState: 'loading', getElementById: () => null, addEventListener: () => {} };
  const url = { hostname: 'rollers765-eng.github.io', search: '' };
  let key = 0;
  const fakeCrypto = { randomUUID: () => '10000000-0000-0000-0000-' + String(++key).padStart(12, '0'), getRandomValues: (x) => x.fill(1) };
  let lastAcceptedAt = -Infinity;

  const playerJson = (nick) => ({
    nickname: nick, dollsTotal: server.dollTotal, rounds: server.rounds, attempts: server.attempts,
    bestRound: server.best, rank: server.dollTotal > 0 ? 1 : null,
  });

  const fetch = async (u, o) => {
    if (mode === 'offline') throw new TypeError('Failed to fetch');
    const fn = u.split('/').pop();
    const p = JSON.parse(o.body);
    let res = { ok: true };
    if (fn === 'claw3d_leaderboard') res = [];
    if (fn === 'claw3d_my_record') res = { ok: true, player: playerJson(p.p_nickname || '') };
    if (fn === 'claw3d_profile') {
      profiles.push([now, p.p_nickname]);
      if (mode === 'nickname_in_use') res = { ok: false, reason: 'nickname_in_use' };
      else res = { ok: true, player: playerJson(p.p_nickname) };
    }
    if (fn === 'claw3d_submit_round') {
      calls.push({ at: now, id: p.p_round_id, nickname: p.p_nickname, caught: p.p_caught });
      if (mode === 'invalid_round') res = { ok: false, reason: 'invalid_round' };
      else if (server.toFastFirst) { server.toFastFirst = false; res = { ok: false, reason: 'too_fast' }; }
      else if (now - lastAcceptedAt < 12000) res = { ok: false, reason: 'too_fast' };
      else if (server.seen.has(p.p_round_id)) res = { ok: true, reason: 'duplicate', player: playerJson(p.p_nickname) };
      else {
        server.seen.add(p.p_round_id);
        lastAcceptedAt = now;
        server.dollTotal += p.p_caught;
        server.rounds += 1;
        server.attempts += p.p_attempts;
        server.best = Math.max(server.best, p.p_caught);
        res = { ok: true, reason: 'created', player: playerJson(p.p_nickname) };
      }
    }
    return { ok: true, json: async () => res };
  };

  const tick = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
  const advance = async (ms) => {
    const end = now + ms;
    while (true) {
      const a = [...timers].filter((x) => x[1].at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!a) break;
      now = a[1].at; timers.delete(a[0]); a[1].f(); await tick();
    }
    now = end; await tick();
  };

  new Function(
    'window', 'document', 'location', 'localStorage', 'crypto', 'fetch', 'setTimeout', 'clearTimeout', 'Date', 'AbortController', src,
  )(
    window, document, url, storage, fakeCrypto, fetch,
    (f, ms) => { timers.set(++tid, { at: now + ms, f }); return tid; }, (id) => timers.delete(id),
    class extends Date { static now() { return now; } }, undefined,
  );

  const r = window.ClawRank;
  return {
    r, calls, profiles, server, saved, tick, advance,
    setMode: (m) => { mode = m; },
    pending: () => JSON.parse(saved.get('sgclaw3d.v1.pending') || '[]'),
    timers: () => timers.size,
  };
}

test('별명 없이 한 판은 대기열에 쌓지 않고, 결과 화면에서 별명을 정하면 그 한 판만 올라간다', async () => {
  const h = makeHarness();
  h.r.recordRound({ caught: 1, attempts: 5, kinds: 1 });
  h.r.recordRound({ caught: 2, attempts: 5, kinds: 2 });
  h.r.recordRound({ caught: 3, attempts: 5, kinds: 3 });
  await h.tick();
  assert.equal(h.pending().length, 0, '별명이 없으면 대기열에 올리지 않는다');
  assert.equal(h.calls.length, 0, '별명이 없으면 서버에 올리지 않는다');
  assert.equal(h.r.roundState(), 'no-nickname');
  assert.match(h.r.resultNote(), /별명을 정하고/);
  assert.equal(h.r.totals().dolls, 6, '이 기기 누적 기록은 그대로 쌓인다');

  // 결과 화면의 「기록 올리기」는 saveNickname(value) 그대로 부른다 — 방금 그 한 판(3마리)만 올라간다
  const ok = await h.r.saveNickname('첫학생');
  await h.tick();
  assert.equal(ok, true);
  assert.equal(h.calls.length, 1, '앞선 익명 판 2개는 올리지 않고 마지막 한 판만 올린다');
  assert.equal(h.calls[0].caught, 3);
  assert.equal(h.calls[0].nickname, '첫학생');
  assert.equal(h.pending().length, 0);
  assert.equal(h.r.roundState(), 'sent');
  assert.match(h.r.resultNote(), /등록했어요/);
  assert.match(h.r.resultNote(), /누적 3마리/);
});

test('순위 화면에서 별명을 저장하면(includeHeld:false) 앞선 익명 판은 올리지 않는다', async () => {
  const h = makeHarness();
  h.r.recordRound({ caught: 4, attempts: 5, kinds: 2 });
  const ok = await h.r.saveNickname('둘째학생', { includeHeld: false });
  await h.tick();
  assert.equal(ok, true);
  assert.equal(h.calls.length, 0);
  assert.equal(h.pending().length, 0);
  assert.match(h.r.resultNote(), /기기에 남아 있어요/);

  // 다음 판부터는 별명으로 올라간다
  h.r.recordRound({ caught: 2, attempts: 5, kinds: 1 });
  await h.tick();
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].caught, 2);
  assert.equal(h.r.roundState(), 'sent');
});

test('업데이트 전 별명 없이 쌓인 옛 대기열은 버린다', async () => {
  const legacy = [{ id: '20000000-0000-0000-0000-000000000001', caught: 5, attempts: 5, kinds: 3, at: 1 },
    { id: '20000000-0000-0000-0000-000000000002', caught: 4, attempts: 5, kinds: 2, at: 2 }];
  const h = makeHarness({ storage: { 'sgclaw3d.v1.pending': legacy } });
  assert.equal(h.pending().length, 0, '별명 없는 기기의 옛 대기열은 비운다');
  await h.r.saveNickname('셋째학생');
  await h.tick();
  assert.equal(h.calls.length, 0, '옛 익명 판이 새 별명으로 올라가지 않는다');
});

test('업데이트 전 별명이 있는 기기의 대기열은 그대로 이어서 올린다', async () => {
  const legacy = [{ id: '30000000-0000-0000-0000-000000000001', caught: 3, attempts: 5, kinds: 2, at: 1 }];
  const h = makeHarness({
    storage: {
      'sgclaw3d.v1.player': { nickname: '기존학생', totals: { dolls: 3, rounds: 1, attempts: 5, best: 3 }, updatedAt: 1 },
      'sgclaw3d.v1.pending': legacy,
    },
  });
  assert.equal(h.pending().length, 1);
  h.r.refresh();
  await h.tick();
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].id, legacy[0].id);
  assert.equal(h.calls[0].nickname, '기존학생');
  assert.equal(h.pending().length, 0);
});

test('결과 화면 상태: 전송 중 → 등록 완료, onChange로 알린다', async () => {
  const h = makeHarness();
  await h.r.saveNickname('상태학생', { includeHeld: false });
  await h.tick();
  let changes = 0;
  h.r.onChange(() => { changes += 1; });
  h.r.recordRound({ caught: 2, attempts: 5, kinds: 1 });
  assert.equal(h.r.roundState(), 'sending');
  assert.match(h.r.resultNote(), /올리는 중이에요/);
  await h.tick();
  assert.equal(h.r.roundState(), 'sent');
  assert.match(h.r.resultNote(), /누적 2마리로 누적 순위에 등록했어요/);
  assert.ok(changes >= 2, '상태가 바뀔 때마다 결과 화면에 알린다');
});

test('too_fast면 재시도 대기(retry)로 표시하고 타이머 뒤 등록 완료', async () => {
  const h = makeHarness();
  await h.r.saveNickname('재시도학생', { includeHeld: false });
  await h.tick();
  h.r.recordRound({ caught: 1, attempts: 5, kinds: 1 });
  await h.tick();
  assert.equal(h.r.roundState(), 'sent');
  h.r.recordRound({ caught: 2, attempts: 5, kinds: 1 });
  await h.tick();
  assert.equal(h.r.roundState(), 'retry');
  assert.match(h.r.resultNote(), /차례대로 올리고 있어요/);
  await h.advance(12500);
  assert.equal(h.r.roundState(), 'sent');
  assert.equal(h.pending().length, 0);
  assert.equal(h.calls.filter((c) => c.caught === 2).length, 2, 'too_fast 뒤 한 번만 다시 올린다');
});

test('서버 연결 실패는 offline 문구로 보여 준다', async () => {
  const h = makeHarness();
  await h.r.saveNickname('오프학생', { includeHeld: false });
  await h.tick();
  h.setMode('offline');
  h.r.recordRound({ caught: 3, attempts: 5, kinds: 2 });
  await h.tick();
  assert.equal(h.r.roundState(), 'offline');
  assert.match(h.r.resultNote(), /연결하지 못해 이 기기에 남아 있어요/);
  assert.equal(h.pending().length, 1, '다음에 올리도록 대기열에 남는다');

  h.setMode('ok');
  await h.advance(13000);
  h.r.refresh();
  await h.tick();
  assert.equal(h.r.roundState(), 'sent');
  assert.equal(h.pending().length, 0);
});

test('별명이 서버에서 거절되면 그 자리 별명 없는 판은 남겨 두고 다시 정할 수 있다', async () => {
  const h = makeHarness();
  h.r.recordRound({ caught: 5, attempts: 5, kinds: 3 });
  h.setMode('nickname_in_use');
  assert.equal(await h.r.saveNickname('겹치는별명'), false);
  assert.equal(h.r.nickname(), '');
  assert.equal(h.r.roundState(), 'no-nickname');
  assert.equal(h.calls.length, 0);

  h.setMode('ok');
  assert.equal(await h.r.saveNickname('새별명'), true);
  await h.tick();
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].caught, 5);
  assert.equal(h.calls[0].nickname, '새별명');
  assert.equal(h.r.roundState(), 'sent');
});

test('기록 형식이 맞지 않아 거절된 판은 failed 문구로 보여 준다', async () => {
  const h = makeHarness();
  await h.r.saveNickname('형식학생', { includeHeld: false });
  await h.tick();
  h.setMode('invalid_round');
  h.r.recordRound({ caught: 1, attempts: 5, kinds: 1 });
  await h.tick();
  assert.equal(h.r.roundState(), 'failed');
  assert.match(h.r.resultNote(), /올리지 못했어요/);
  assert.equal(h.pending().length, 0);
});

test('0마리로 끝난 별명 없는 판은 결과 안내를 띄우지 않는다', async () => {
  const h = makeHarness();
  h.r.recordRound({ caught: 0, attempts: 5, kinds: 0 });
  assert.equal(h.r.resultNote(), '');
  assert.equal(h.pending().length, 0);
});
