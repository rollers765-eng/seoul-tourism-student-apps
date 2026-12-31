/* 13번 DJ서광비트Gem 2026-12-29 공유 랭킹보드 테스트
 *  · js/rank.js: 기기 기록 집계(폴백)·닉네임 검증·제출/요약 흐름을 가짜 DOM·fetch로 검사
 *  · js/game.js: finishSong 뒤 기록 제출 훅(디버그 판은 null, 오류가 나도 결과 화면 유지)을 검사 */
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

const LOCAL_BEST = {
  'first-greeting-b|4B|NORMAL|pair1|c4': { score: 981200, rate: 98.12, rank: 'S', maxCombo: 412, fc: true, pp: false, playCount: 3 },
  'first-greeting-b|4B|NORMAL': { score: 850000, rate: 85, rank: 'B', maxCombo: 300, fc: false, pp: false, playCount: 5 },
  'first-greeting-b|4B|NORMAL|c2': { score: 900000, rate: 90, rank: 'A', maxCombo: 350 },
  'first-greeting-b|5B|HARD|c4': { score: 902500, rate: 90.25, rank: 'A', maxCombo: 388, fc: false, pp: false },
  'smokefree-a|6B|MAXIMUM': { score: 1000000, rate: 100, rank: 'S', maxCombo: 777, fc: true, pp: true },
  'suno-custom|4B|NORMAL': { score: 999999, rate: 99.99, rank: 'S' },
  'gem-signal|4B|NORMAL': { score: 999999, rate: 99.99, rank: 'S' },
  'chef-rap|9B|NORMAL': { score: 900000, rate: 90, rank: 'A' },
  'chef-rap|4B|HARD': { score: 900000 }
};

test('기기 기록 집계: 유효한 8곡·모드·난이도만, (곡,모드,난이도)별 최고 1개와 종합 합산', () => {
  const h = loadRank({ storage: { [KEY]: JSON.stringify({ v: 1, best: LOCAL_BEST }) } });
  const I = h.api._internals;
  const recs = I.collectLocalRecords();
  a.equal(recs.length, 3, '유효한 (곡,모드,난이도)는 3개');
  const g = recs.find(r => r.songId === 'first-greeting-b' && r.mode === '4B' && r.difficulty === 'NORMAL');
  a.equal(g.score, 981200, 'pair1|c4와 옛 키(|c2, rev 없음) 중 가장 높은 점수');
  a.equal(g.rate, 98.12); a.equal(g.rank, 'S'); a.equal(g.fc, true); a.equal(g.pp, false); a.equal(g.maxCombo, 412); a.equal(g.chartRev, 4);
  const sum = I.localSummary(recs);
  a.deepEqual({ ...sum }, { score: 981200 + 1000000, songCount: 2, fcCount: 2, ppCount: 1 }, '곡별 최고(모드·난이도 통틀어) 합산');
  a.equal(I.pickLocalSong(recs, 'first-greeting-b', '5B', 'HARD').score, 902500);
  a.equal(I.pickLocalSong(recs, 'first-greeting-b', '', '').score, 981200, '모드·난이도 전체 = 곡 최고 1개');
  a.equal(I.pickLocalSong(recs, 'first-greeting-b', '6B', ''), null);
  a.equal(I.songList().length, 8, '수록곡 8곡');
});

test('닉네임 검증과 제출 값 정리: trim 1~12자, 빈 값·제어문자 거부, 점수·정확도 범위 보정', () => {
  const h = loadRank();
  const I = h.api._internals;
  a.deepEqual({ ...I.checkNickname('  비트장인 ') }, { ok: true, name: '비트장인', message: '' });
  a.equal(I.checkNickname('').ok, false);
  a.equal(I.checkNickname('   ').ok, false);
  a.equal(I.checkNickname('가'.repeat(13)).ok, false);
  a.equal(I.checkNickname('가'.repeat(12)).ok, true);
  a.equal(I.checkNickname('비트\n장인').ok, false);
  const rec = I.normalizePayload({ songId: 'first-greeting-b', mode: '4B', difficulty: 'NORMAL', score: 1200000, rate: 98.126, rank: 'Z', maxCombo: 412.7, fc: 1, pp: 0, chartRev: 4 });
  a.equal(rec.score, 1000000); a.equal(rec.rate, 98.13); a.equal(rec.rank, 'S'); a.equal(rec.maxCombo, 412); a.equal(rec.fc, true); a.equal(rec.pp, false); a.equal(rec.chartRev, 4);
  a.equal(I.normalizePayload({ songId: 'suno-custom', mode: '4B', difficulty: 'NORMAL', rate: 99 }), null, '커스텀 곡은 제출하지 않음');
  a.equal(I.normalizePayload({ songId: 'first-greeting-b', mode: '9B', difficulty: 'NORMAL', rate: 99 }), null);
  a.equal(I.normalizePayload(null), null);
});

test('onFinish: 제출 인자와 결과 화면 공유 순위 요약', async () => {
  let myCalls = 0;
  const h = loadRank({
    storage: { [KEY]: JSON.stringify({ v: 1, best: LOCAL_BEST }) },
    fetch: async (name, body) => {
      if (name === 'dj_gem_submit') return jsonResponse({ ok: true, updated: true, best: {} });
      if (name === 'dj_gem_profile') return jsonResponse({ ok: true, nickname: '비트장인' });
      if (name === 'dj_gem_my_rank') {
        myCalls++;
        if (body.p_song_id === null) return jsonResponse({ ok: true, scope: 'total', nickname: '비트장인', players: 12, ranked: true, place: 3, score: 1500000, song_count: 2, fc_count: 1, pp_count: 0 });
        return jsonResponse({ ok: true, scope: 'song', nickname: '비트장인', players: 5, ranked: true, place: 2, score: 981200, rate: 98.12, rank: 'S', mode: '4B', difficulty: 'NORMAL', max_combo: 412, fc: true, pp: false });
      }
      return jsonResponse({ ok: false, reason: 'unexpected' });
    }
  });
  h.api.onFinish({ songId: 'first-greeting-b', mode: '4B', difficulty: 'NORMAL', score: 981200, rate: 98.12, rank: 'S', maxCombo: 412, fc: true, pp: false, chartRev: 4 });
  await flush();
  const sub = h.calls.find(c => c.name === 'dj_gem_submit');
  a.ok(sub, '기록 제출 호출');
  a.match(sub.body.p_token, /^[a-f0-9]{64}$/);
  a.equal(sub.body.p_song_id, 'first-greeting-b'); a.equal(sub.body.p_mode, '4B'); a.equal(sub.body.p_difficulty, 'NORMAL');
  a.equal(sub.body.p_score, 981200); a.equal(sub.body.p_rate, 98.12); a.equal(sub.body.p_rank, 'S');
  a.equal(sub.body.p_max_combo, 412); a.equal(sub.body.p_fc, true); a.equal(sub.body.p_pp, false); a.equal(sub.body.p_chart_rev, 4);
  a.equal(sub.headers.apikey, 'sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN');
  a.ok(!/service_role/i.test(JSON.stringify(sub.headers)), 'service role key 사용 없음');
  a.equal(myCalls, 2, '종합 + 이 곡 내 순위');
  const summary = h.els['result-share-rank'];
  a.equal(summary.hidden, false);
  a.match(summary.textContent, /공유 랭킹/);
  a.match(summary.textContent, /종합 3위 \/ 12명/);
  a.match(summary.textContent, /이 곡 4B 2위 \/ 5명/);
  // 같은 토큰이 기기에 남는다
  a.match(h.storage.get('dj_seogwang_gem_rank_token_v1'), /^[a-f0-9]{64}$/);
  a.equal(h.storage.get('dj_seogwang_gem_rank_nick_v1'), '비트장인');
  // 게임 기록 저장소는 읽기만 한다
  a.deepEqual(JSON.parse(h.storage.get(KEY)).best, LOCAL_BEST);
});

test('onFinish(null): 디버그 판은 요약을 지우고 아무것도 보내지 않는다', async () => {
  const h = loadRank();
  const box = h.document.getElementById('result-share-rank');
  box.hidden = false; box.textContent = '이전 요약';
  h.api.onFinish(null);
  await flush();
  a.equal(h.els['result-share-rank'].hidden, true);
  a.equal(h.els['result-share-rank'].textContent, '');
  a.equal(h.calls.length, 0);
});

test('SQL 미적용(404)·네트워크 오류: 조용히 숨기고, 기기 기록 폴백을 보여 준다', async () => {
  const h = loadRank({
    storage: { [KEY]: JSON.stringify({ v: 1, best: LOCAL_BEST }) },
    fetch: async () => jsonResponse({ code: 'PGRST202', message: 'Could not find the function' }, 404)
  });
  h.api.onFinish({ songId: 'first-greeting-b', mode: '4B', difficulty: 'NORMAL', score: 981200, rate: 98.12, rank: 'S', maxCombo: 412, fc: true, pp: false, chartRev: 4 });
  await flush();
  a.equal(h.els['result-share-rank'].hidden, true, '결과 화면은 막지 않고 요약만 조용히 숨김');
  a.equal(h.api._internals.state.server, 'down');
  // 랭킹보드 열기 → 폴백
  h.api.open('total');
  await flush(30);
  a.equal(h.els['rank-server-note'].hidden, false, '준비 중 안내 표시');
  a.equal(h.els['rank-modal'].hidden, false);
  const totalText = textOf(h.els['rank-my-total']);
  a.match(totalText, /1,981,200 \/ 8,000,000/);
  a.match(totalText, /2곡 플레이 · FC 2곡 · PP 1곡/);
  a.match(textOf(h.els['rank-total-list']), /내 기기/);
  a.equal(h.els['rank-sync'].hidden, true, '서버가 없으면 동기화 버튼 숨김');
  // 곡별 탭 클릭 → 폴백
  h.els['rank-tab-song'].listeners.click.forEach(f => f());
  await flush(10);
  h.els['rank-song-select'].value = 'first-greeting-b';
  h.els['rank-song-select'].listeners.change.forEach(f => f());
  await flush(10);
  a.match(textOf(h.els['rank-my-song']), /4B 981,200 98\.12% S · NORMAL · FC 5B 902,500 90\.25% A · HARD 6B 기록 없음/);
  a.equal(h.els['rank-panel-song'].hidden, false);
  a.equal(h.els['rank-panel-total'].hidden, true);
});

test('서버 연결 시: 프로필 저장 → 내 기록 올리기 → 랭킹 목록·내 순위 표시', async () => {
  let nickname = null;
  const submitted = [];
  const board = { ok: true, players: 1, rows: [{ place: 1, nickname: '비트장인', score: 1981200, song_count: 2, fc_count: 2, pp_count: 1 }] };
  const h = loadRank({
    storage: { [KEY]: JSON.stringify({ v: 1, best: LOCAL_BEST }) },
    fetch: async (name, body) => {
      if (name === 'dj_gem_profile') {
        if (body.p_nickname === null) return jsonResponse({ ok: true, nickname });
        nickname = body.p_nickname.trim(); return jsonResponse({ ok: true, nickname });
      }
      if (name === 'dj_gem_submit') { submitted.push(body); return jsonResponse({ ok: true, updated: true }); }
      if (name === 'dj_gem_board_total') return jsonResponse(nickname ? board : { ok: true, players: 0, rows: [] });
      if (name === 'dj_gem_board_song') return jsonResponse({ ok: true, players: 1, rows: [{ place: 1, nickname: '비트장인', score: 981200, rate: 98.12, rank: 'S', max_combo: 412, fc: true, pp: false, mode: '4B', difficulty: 'NORMAL', chart_rev: 4 }] });
      if (name === 'dj_gem_my_rank') {
        if (body.p_song_id === null) return jsonResponse({ ok: true, scope: 'total', nickname, players: nickname ? 1 : 0, ranked: !!nickname, place: nickname ? 1 : null, score: nickname ? 1981200 : null, song_count: nickname ? 2 : null, fc_count: nickname ? 2 : null, pp_count: nickname ? 1 : null });
        return jsonResponse({ ok: true, scope: 'song', nickname, players: nickname ? 1 : 0, ranked: !!nickname, place: nickname ? 1 : null, score: nickname ? 981200 : null, rate: nickname ? 98.12 : null, rank: 'S', mode: '4B', difficulty: 'NORMAL', fc: true, pp: false });
      }
      return jsonResponse({ ok: false });
    }
  });
  h.api.open('total');
  await flush(30);
  a.equal(h.els['rank-server-note'].hidden, true);
  a.match(textOf(h.els['rank-my-total']), /닉네임을 저장하면/);
  a.equal(h.els['rank-sync'].hidden, true, '닉네임 전에는 올리기 버튼 숨김');
  // 닉네임 저장
  h.els['rank-nickname'].value = '  비트장인 ';
  h.els['rank-name-form'].listeners.submit.forEach(f => f({ preventDefault() {} }));
  await flush(30);
  a.equal(h.els['rank-name-status'].textContent.includes('닉네임을 저장했어요'), true);
  a.equal(h.els['rank-nickname'].value, '비트장인');
  a.equal(h.els['rank-sync'].hidden, false);
  a.match(h.els['rank-sync'].textContent, /3개/);
  // 내 기록 올리기
  h.els['rank-sync'].listeners.click.forEach(f => f());
  await flush(80);
  a.equal(submitted.length, 3, '유효한 기기 기록 3개를 올림');
  a.equal(submitted.filter(x => x.p_song_id === 'smokefree-a' && x.p_difficulty === 'MAXIMUM')[0].p_pp, true);
  a.equal(h.els['rank-name-status'].textContent.includes('기기 기록 3개를 공유 랭킹에 올렸어요'), true);
  a.match(textOf(h.els['rank-my-total']), /1\s*위 \/ 1명/);
  a.match(textOf(h.els['rank-total-list']), /비트장인/);
  // 곡별 탭
  h.els['rank-tab-song'].listeners.click.forEach(f => f());
  await flush(30);
  a.match(textOf(h.els['rank-my-song']), /4B 981,200 1위/);
  a.match(textOf(h.els['rank-song-list']), /비트장인/);
  a.match(textOf(h.els['rank-song-list']), /4B · NORMAL/);
  // 읽기 전용 저장소 보존
  a.deepEqual(JSON.parse(h.storage.get(KEY)).best, LOCAL_BEST);
});

/* ---------- game.js 훅 (기존 테스트 하네스와 같은 가짜 DOM) ---------- */
function loadGame(rankHook) {
  function mk(id) {
    const el = { id, hidden: false, textContent: '', innerHTML: '', value: '', checked: false, disabled: false, style: { setProperty() {} }, dataset: {}, _cls: new Set(), attrs: {}, children: [], listeners: {},
      classList: { add(...c) { c.forEach(x => el._cls.add(x)); }, remove(...c) { c.forEach(x => el._cls.delete(x)); }, toggle(c, on) { if (on === undefined) on = !el._cls.has(c); on ? el._cls.add(c) : el._cls.delete(c); return on; }, contains(c) { return el._cls.has(c); } },
      get className() { return [...el._cls].join(' '); }, set className(v) { el._cls = new Set(String(v).split(/\s+/).filter(Boolean)); },
      setAttribute(k, v) { el.attrs[k] = String(v); }, getAttribute(k) { return el.attrs[k] ?? null; },
      addEventListener(t, f) { (el.listeners[t] = el.listeners[t] || []).push(f); }, appendChild(c) { el.children.push(c); return c; }, removeChild() {},
      getBoundingClientRect() { return { left: 0, top: 0, width: 360, height: 480 }; },
      getContext() { return new Proxy({}, { get: (t, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (typeof k === 'string' ? (t[k] ?? (() => {})) : undefined), set: (t, k, v) => { t[k] = v; return true; } }); },
      querySelectorAll() { return []; }, querySelector() { return null; }, setPointerCapture() {}, offsetWidth: 1, tagName: 'DIV', click() {} };
    return el;
  }
  const els = {}; const $ = s => els[s] || (els[s] = mk(s));
  const storage = new Map(); let clock = 0; const transports = [], rafs = [];
  const win = {};
  const document = { readyState: 'complete', hidden: false, body: Object.assign(mk('body'), { dataset: {} }), activeElement: null,
    querySelector: s => s === '.kl' ? $('kl') : $(s),
    querySelectorAll: s => { if (s === '.mode-tab') return ['4B', '5B', '6B'].map(m => { const e = $('mode-' + m); e.attrs['data-mode'] = m; return e; }); if (s === '.diff-tab') return ['NORMAL', 'HARD', 'MAXIMUM'].map(d => { const e = $('diff-' + d); e.attrs['data-diff'] = d; return e; }); return []; },
    createElement: t => Object.assign(mk('new-' + t), { tagName: t.toUpperCase() }), addEventListener() {} };
  const localStorage = { getItem: k => storage.has(k) ? storage.get(k) : null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) };
  const ctx = { window: win, document, navigator: {}, localStorage, performance: { now: () => clock * 1000 }, requestAnimationFrame: f => { rafs.push(f); return rafs.length; }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, Promise, JSON, Math, Number, String, Object, Array, Date, isFinite, isNaN, parseInt, console, Blob: function () {}, URL: { createObjectURL: () => '', revokeObjectURL() {} }, FileReader: function () {} };
  Object.assign(win, { document, localStorage, addEventListener() {}, innerWidth: 360, innerHeight: 640, devicePixelRatio: 2, GEM_DEBUG: true });
  if (rankHook) win.GEM_RANK = rankHook;
  vm.createContext(ctx);
  vm.runInContext(read('charts'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'fixtures/demo-songs.js'), 'utf8'), ctx);
  win.GEM_AUDIO = { ensure() { return {}; }, resume: () => Promise.resolve(true), playSfx() {}, setVolumes() {}, setFlags() {}, getContext: () => ({ state: 'running' }),
    createTransport(song, o) { const t = { off: (o.offsetMs || 0) / 1000, t0: 0, play() { t.t0 = clock; return Promise.resolve(true); }, pause: () => Promise.resolve(true), resume: () => Promise.resolve(true), stop() {}, time() { return clock - t.t0 - t.off; }, duration() { return song.durationSec; }, o }; transports.push(t); return t; }, decodeFile() {}, analyzeOnsets() { return []; } };
  vm.runInContext(read('game'), ctx);
  const app = win.GEM_APP; const flushGame = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
  return { app, win, $, storage, flushGame, transports, get play() { return app._internal && app._internal.play; },
    end() { transports[transports.length - 1].o.onended(); } };
}

test('finishSong 훅: 실제 판은 기록을 넘기고, 디버그 판은 null을 넘긴다', async () => {
  const seen = [];
  const h = loadGame({ onFinish: p => seen.push(p) });
  h.app.startPlay('gem-signal', '4B', 'NORMAL'); await h.flushGame();
  const p = h.play; p.sum = 90 * p.totalJudge; p.judged = p.totalJudge; h.end();
  a.equal(seen.length, 1);
  a.equal(seen[0].songId, 'gem-signal'); a.equal(seen[0].mode, '4B'); a.equal(seen[0].difficulty, 'NORMAL');
  a.equal(seen[0].score, 900000); a.equal(seen[0].rate, 90); a.equal(seen[0].rank, 'A'); a.equal(seen[0].fc, true); a.equal(seen[0].pp, false);
  a.equal(seen[0].maxCombo, 0); a.equal(seen[0].chartRev, 1);
  a.equal(h.$('#screen-result').hidden, false);
  // 디버그 판
  h.app.startPlay('gem-signal', '4B', 'NORMAL'); await h.flushGame();
  h.app.debug.finish();
  a.equal(seen.length, 2); a.equal(seen[1], null);
  a.equal(h.$('#screen-result').hidden, false);
});

test('finishSong 훅 오류·rank.js 미로드: 결과 화면과 기기 기록 저장은 그대로', async () => {
  const h = loadGame({ onFinish() { throw new Error('boom'); } });
  h.app.startPlay('gem-signal', '4B', 'NORMAL'); await h.flushGame();
  const p = h.play; p.sum = 95 * p.totalJudge; p.judged = p.totalJudge;
  h.end();
  a.equal(h.$('#screen-result').hidden, false);
  a.equal(h.$('#result-score').textContent, '950,000');
  a.ok(h.storage.get(KEY), '기기 기록 저장');
  const h2 = loadGame(null);
  h2.app.startPlay('gem-signal', '4B', 'NORMAL'); await h2.flushGame();
  const p2 = h2.play; p2.sum = 80 * p2.totalJudge; p2.judged = p2.totalJudge; h2.end();
  a.equal(h2.$('#screen-result').hidden, false);
  a.ok(h2.storage.get(KEY));
});

test('index.html: 랭킹 진입점·모달·결과 요약과 캐시 버전', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  a.match(html, /<link rel="stylesheet" href="rank\.css\?v=[a-z0-9]+">/);
  a.match(html, /<script src="js\/rank\.js\?v=[a-z0-9]+" defer><\/script>/);
  a.match(html, /<script src="js\/game\.js\?v=[a-z0-9]+" defer><\/script>/);
  a.ok(html.indexOf('js/rank.js') < html.indexOf('js/game.js'));
  for (const id of ['btn-rank', 'rank-modal', 'rank-nickname', 'rank-name-save', 'rank-sync', 'rank-tab-total', 'rank-tab-song', 'rank-song-select', 'rank-mode-filter', 'rank-diff-filter', 'rank-my-total', 'rank-total-list', 'rank-my-song', 'rank-song-list', 'rank-server-note', 'rank-retry', 'result-share-rank', 'btn-result-rank']) {
    a.equal((html.match(new RegExp(' id="' + id + '"', 'g')) || []).length, 1, id);
  }
  a.match(html, /<button id="btn-rank"[^>]*>[\s\S]*?랭킹보드[\s\S]*?<\/button>/);
  a.match(html, /data-tab="total">종합 랭킹<\/button>/);
  a.match(html, /data-tab="song">곡별 최고기록<\/button>/);
  // 모달은 게임 오버레이(#app) 밖, toast 앞
  a.ok(html.indexOf('id="rank-modal"') > html.indexOf('id="custom-modal"'));
  a.ok(html.indexOf('id="rank-modal"') < html.indexOf('id="toast"'));
});
