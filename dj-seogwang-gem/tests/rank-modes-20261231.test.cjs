/* 13번 랭킹보드 2026-12-31: 한 곡의 4B·5B·6B 기록이 각각 보이고, 못 보낸 기록은 다시 보낸다.
 * 가짜 서버는 저장소의 SQL처럼 (기기, 곡, 모드, 난이도) 칸마다 최고 기록 하나를 둔다. */
const { test } = require('node:test');
const a = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { webcrypto } = require('node:crypto');
const ROOT = path.join(__dirname, '..');
const JS = path.join(ROOT, 'js');
const read = n => fs.readFileSync(path.join(JS, n + '.js'), 'utf8');
const KEY = 'dj_seogwang_gem_v1';

function makeEl(id) {
  const el = {
    id, hidden: false, textContent: '', value: '', disabled: false, className: '', children: [], listeners: {}, attrs: {}, _cls: new Set(), _html: '',
    classList: {
      add(...c) { c.forEach(x => el._cls.add(x)); }, remove(...c) { c.forEach(x => el._cls.delete(x)); },
      toggle(c, on) { if (on === undefined) on = !el._cls.has(c); on ? el._cls.add(c) : el._cls.delete(c); return on; },
      contains(c) { return el._cls.has(c); }
    },
    setAttribute(k, v) { el.attrs[k] = String(v); }, getAttribute(k) { return el.attrs[k] ?? null; },
    addEventListener(t, f) { (el.listeners[t] = el.listeners[t] || []).push(f); },
    appendChild(c) { el.children.push(c); return c; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    get innerHTML() { return el._html; }, set innerHTML(v) { el._html = String(v); el.children = []; }
  };
  return el;
}
function textOf(el) {
  if (el === null || el === undefined) return '';
  if (typeof el === 'string') return el;
  return (el.textContent || '') + (el.children || []).map(textOf).join(' ');
}
function flush(n = 20) { let p = Promise.resolve(); for (let i = 0; i < n; i++) p = p.then(() => new Promise(r => setImmediate(r))); return p; }

/* 가짜 브라우저 + 가짜 Supabase RPC로 js/rank.js를 불러온다. */
function loadRank(opts = {}) {
  const els = {};
  const storage = new Map(Object.entries(opts.storage || {}));
  const calls = [];
  const document = {
    readyState: 'complete', hidden: false, activeElement: null,
    body: { classList: { add() {}, remove() {} }, dataset: {} },
    getElementById(id) { return els[id] || (els[id] = makeEl(id)); },
    querySelectorAll() { return []; },
    createElement(tag) { return makeEl('new-' + tag); },
    addEventListener() {}
  };
  const localStorage = {
    getItem: k => storage.has(k) ? storage.get(k) : null,
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: k => storage.delete(k)
  };
  const win = { document, localStorage, crypto: webcrypto, addEventListener() {} };
  const rpc = opts.fetch || (async () => ({ ok: true, status: 200, json: async () => ({}) }));
  const fetch = (url, init) => {
    const name = url.split('/').pop();
    const body = JSON.parse(init.body);
    calls.push({ name, body, headers: init.headers });
    return rpc(name, body);
  };
  const ctx = { window: win, document, localStorage, fetch, console, crypto: webcrypto };
  vm.createContext(ctx);
  vm.runInContext(read('rank'), ctx);
  return { api: win.GEM_RANK, els, storage, calls, document };
}
function jsonResponse(obj, status = 200) { return { ok: status >= 200 && status < 300, status, json: async () => obj }; }

const PENDING = 'dj_seogwang_gem_rank_pending_v1';

function server(opts = {}) {
  const cells = new Map(); const s = { cells, down: !!opts.down, nickname: '비트장인' };
  const pick = b => [...cells.values()].filter(r => r.p_song_id === b.p_song_id && (!b.p_mode || r.p_mode === b.p_mode) && (!b.p_difficulty || r.p_difficulty === b.p_difficulty)).sort((x, y) => y.p_score - x.p_score)[0];
  const row = r => ({ place: 1, nickname: s.nickname, score: r.p_score, rate: r.p_rate, rank: r.p_rank, fc: r.p_fc, pp: r.p_pp, mode: r.p_mode, difficulty: r.p_difficulty });
  s.rpc = async (name, b) => {
    if (s.down) throw new Error('offline');
    if (name === 'dj_gem_profile') return jsonResponse({ ok: true, nickname: s.nickname });
    if (name === 'dj_gem_submit') {
      const k = [b.p_song_id, b.p_mode, b.p_difficulty].join('|'), old = cells.get(k), up = !old || b.p_score > old.p_score;
      if (up) cells.set(k, b); return jsonResponse({ ok: true, updated: up });
    }
    if (name === 'dj_gem_board_song') { const r = pick(b); return jsonResponse({ ok: true, players: r ? 1 : 0, rows: r ? [row(r)] : [] }); }
    if (name === 'dj_gem_my_rank') { const r = b.p_song_id && pick(b); return jsonResponse(r ? { ok: true, ranked: true, players: 1, ...row(r) } : { ok: true, ranked: false, nickname: s.nickname, players: 0 }); }
    return jsonResponse({ ok: true, players: 0, rows: [] });
  };
  return s;
}
const run = (mode, score, difficulty = 'NORMAL', songId = 'first-greeting-b') => ({ songId, mode, difficulty, score, rate: score / 10000, rank: 'A', maxCombo: 10, fc: false, pp: false, chartRev: 4 });
async function show(h, songId) { h.api.open('song', { songId, mode: '', diff: '' }); await flush(40); }

test('곡별 「전체」는 4B·5B·6B 최고 기록을 각각 보여 준다', async () => {
  const s = server(), h = loadRank({ fetch: s.rpc });
  for (const p of [run('4B', 929642, 'MAXIMUM'), run('5B', 901000), run('6B', 972777, 'MAXIMUM')]) { h.api.onFinish(p); await flush(20); }
  a.equal(s.cells.size, 3, '서버에도 모드마다 한 칸');
  await show(h, 'first-greeting-b');
  const list = h.els['rank-song-list'].children;
  a.deepEqual(list.map(x => x.children[0].children[0].textContent), ['4B', '5B', '6B']);
  ['929,642', '901,000', '972,777'].forEach((v, i) => a.ok(textOf(list[i]).includes(v), v));
  a.match(textOf(h.els['rank-my-song']), /4B 929,642 .*5B 901,000 .*6B 972,777/);
});

test('없는 모드는 빈 칸으로 두고, 모드를 고르면 그 모드만 묻는다', async () => {
  const s = server(), h = loadRank({ fetch: s.rpc });
  h.api.onFinish(run('6B', 900000)); await flush(20);
  await show(h, 'first-greeting-b');
  a.match(textOf(h.els['rank-my-song']), /4B 기록 없음 5B 기록 없음 6B 900,000/);
  h.calls.length = 0;
  h.api.open('song', { songId: 'first-greeting-b', mode: '6B', diff: '' }); await flush(40);
  a.deepEqual(h.calls.filter(c => c.name === 'dj_gem_board_song').map(c => c.body.p_mode), ['6B']);
});

test('통신이 끊긴 판의 기록은 남아 있다가 다음에 세 모드 모두 올라간다', async () => {
  const s = server({ down: true }), h = loadRank({ fetch: s.rpc });
  for (const m of ['4B', '5B', '6B']) { h.api.onFinish(run(m, 900000)); await flush(20); }
  h.api.onFinish(run('4B', 800000)); await flush(20);
  a.equal(s.cells.size, 0);
  a.equal(Object.keys(JSON.parse(h.storage.get(PENDING))).length, 3);
  s.down = false;
  const again = loadRank({ fetch: s.rpc, storage: Object.fromEntries(h.storage) }); await flush(30); /* 게임을 다시 열면 */
  a.equal(s.cells.size, 3);
  a.equal(s.cells.get('first-greeting-b|4B|NORMAL').p_score, 900000, '더 높은 기록을 보낸다');
  a.deepEqual(JSON.parse(again.storage.get(PENDING)), {});
  a.equal(new Set(again.calls.map(c => c.body.p_token)).size, 1);
  a.equal(again.calls[0].body.p_token, h.storage.get('dj_seogwang_gem_rank_token_v1'), '같은 기기 이름표');
});

test('서버가 받은 기록은 남겨 두지 않는다', async () => {
  const s = server(), h = loadRank({ fetch: s.rpc });
  h.api.onFinish(run('5B', 900000)); await flush(20);
  a.deepEqual(JSON.parse(h.storage.get(PENDING)), {});
  const n = h.calls.filter(c => c.name === 'dj_gem_submit').length;
  await show(h, 'first-greeting-b');
  a.equal(h.calls.filter(c => c.name === 'dj_gem_submit').length, n);
});
