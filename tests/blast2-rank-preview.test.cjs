const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

function setup(records = [], response = [], options = {}) {
  let store = JSON.stringify({ records });
  const elements = new Map();
  const calls = [];
  const document = {
    readyState: 'loading',
    addEventListener() {},
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, { textContent: '', innerHTML: '' });
      return elements.get(id);
    },
  };
  const window = { location: { hostname: options.hostname || 'preview.example' }, crypto: webcrypto };
  const localStorage = { getItem: () => store, setItem: (_, value) => { store = value; } };
  const fetch = async (url, init) => {
    const payload = JSON.parse(init.body);
    calls.push({ url, payload });
    return { ok: true, json: async () => typeof response === 'function' ? response(url, payload) : response };
  };
  const code = fs.readFileSync(path.join(__dirname, '..', 'asset-moa-blast-2', 'rank-share.js'), 'utf8');
  vm.runInNewContext(code, { window, document, localStorage, fetch, console, setTimeout, clearTimeout });
  return { api: window.BlastRank, elements, calls, readStore: () => JSON.parse(store) };
}

function records(count) {
  return Array.from({ length: count }, (_, index) => ({
    nickname: `name${index}`, score: 1000 - index, maxCombo: 0,
    date: `2026-01-${String(index % 28 + 1).padStart(2, '0')}`,
  }));
}

test('빈 전체 순위는 내 기기 기록을 사용하고 20위 밖의 순위도 표시한다', async () => {
  const { api, elements } = setup(records(50));
  await api.renderGameOverLeaderboard({ nickname: 'name29', score: 971 }, 'name29', { submitted: true });
  assert.equal(elements.get('over-my-rank').textContent, '30위');
  assert.match(elements.get('over-rank-source').textContent, /내 기기 TOP 10/);
  assert.match(elements.get('over-top10').innerHTML, /name0/);
});

test('미리보기에서 별명 수정은 같은 판의 로컬 기록만 갱신하고 공개 서버에 제출하지 않는다', async () => {
  const { api, calls, readStore } = setup();
  const record = { nickname: '이전별명', score: 1200, maxCombo: 2, lines: 4, date: '2026-01-01T00:00:00Z' };
  const first = await api.submitScore(record);
  const second = await api.submitScore({ ...record, nickname: '새별명' });
  assert.equal(first.localSaved, true);
  assert.equal(second.localSaved, true);
  assert.equal(readStore().records.length, 1);
  assert.equal(readStore().records[0].nickname, '새별명');
  assert.equal(calls.length, 0);
});

test('게임오버에 TOP 10과 현재 기록의 예상 순위를 표시한다', async () => {
  const { api, elements } = setup([], records(12));
  const result = await api.renderGameOverLeaderboard({ nickname: '새플레이어', score: 995, date: '2026-02-01' }, '새플레이어');
  assert.equal(result.myRank, 7);
  assert.equal(elements.get('over-my-name').textContent, '새플레이어');
  assert.equal(elements.get('over-my-rank').textContent, '7위 예상');
  assert.match(elements.get('over-top10').innerHTML, /새플레이어/);
  assert.match(elements.get('over-rank-source').textContent, /전체 TOP 10/);
});

test('공개 모드에서 같은 판의 별명을 바꿔도 동일한 비밀 토큰으로 원래 기록을 수정한다', async () => {
  const owned = new Map();
  const response = (_, payload) => {
    const row = owned.get(payload.p_token);
    if (row) row.nickname = payload.p_nickname;
    else owned.set(payload.p_token, { nickname: payload.p_nickname, score: payload.p_score, lines: payload.p_lines });
    return { ok: true };
  };
  const { api, calls, readStore } = setup([], response, { hostname: 'rollers765-eng.github.io' });
  const record = { nickname: '처음이름', score: 1250, maxCombo: 2, lines: 5, date: '2026-01-01T01:00:00Z' };
  const first = await api.submitScore(record);
  const second = await api.submitScore({ ...record, nickname: '바뀐이름' });
  assert.equal(first.remoteSaved, true);
  assert.equal(second.remoteSaved, true);
  assert.equal(owned.size, 1);
  assert.equal(calls[0].payload.p_token.length, 64);
  assert.equal(calls[0].payload.p_token, calls[1].payload.p_token);
  assert.match(calls[0].url, /blast2_submit_owned$/);
  assert.equal(readStore().records.length, 1);
  assert.deepEqual([...owned.values()][0], { nickname: '바뀐이름', score: 1250, lines: 5 });
});

test('연결 실패 후 재시도 시에도 저장된 같은 토큰을 사용한다', async () => {
  let attempt = 0;
  const { api, calls } = setup([], () => ++attempt === 1 ? null : { ok: true }, { hostname: 'rollers765-eng.github.io' });
  const record = { nickname: '테스트', score: 500, maxCombo: 1, lines: 1, date: '2026-01-02' };
  assert.equal((await api.submitScore(record)).remoteSaved, false);
  assert.equal((await api.submitScore(record)).remoteSaved, true);
  assert.equal(calls[0].payload.p_token, calls[1].payload.p_token);
});

test('끊겨서 못 올린 기록은 다음에 열 때 같은 토큰으로 한 번만 다시 보낸다', async () => {
  let online = false;
  const { api, calls, readStore } = setup([], () => online ? { ok: true } : null, { hostname: 'rollers765-eng.github.io' });
  await api.submitScore({ nickname: '테스트', score: 500, maxCombo: 1, lines: 1, date: '2026-01-02' });
  assert.equal(readStore().records[0].pending, true);
  online = true;
  assert.equal(await api.resendPending(), 1);
  assert.equal(calls[1].payload.p_token, calls[0].payload.p_token);
  assert.equal(readStore().records[0].pending, undefined);
  assert.equal(await api.resendPending(), 0);
  assert.equal(calls.length, 2);
});

test('예전에 기기에만 남긴 기록과 게스트 기록은 다시 보내지 않는다', async () => {
  const { api, calls } = setup(records(5), { ok: true }, { hostname: 'rollers765-eng.github.io' });
  await api.submitScore({ nickname: '게스트', score: 900, date: '2026-01-03' });
  assert.equal(await api.resendPending(), 0);
  assert.equal(calls.length, 0);
});
