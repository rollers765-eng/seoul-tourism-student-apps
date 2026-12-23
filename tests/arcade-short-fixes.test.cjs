// 2026-12-24 짧은 수정 묶음: 4번 표지 글자, 10번 11번째 링·스페이스, 12번 느린 인터넷·내 기록, 로비 문구.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const cut = (text, from, to) => { const a = text.indexOf(from), b = text.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return text.slice(a, b); };

test('10번: 땅에 닿을 듯 낮게 날아도 11번째 링 통과가 인정된다', () => {
  const M = require('../skyrun/flight-model.js'), R = require('../skyrun/flight-race.js');
  const flight = read('skyrun/flight.js');
  const flag = /R\.tick\(race,old,s,STEP,s\.(\w+)\)/.exec(flight)[1];
  const ring = R.RINGS[10], nx = Math.sin(ring.heading), nz = -Math.cos(ring.heading);
  const floor = () => 20.8; // 링 아래 착륙장 높이. 비행기는 28.8m 아래로 내려갈 수 없다.
  const run = solid => {
    const s = Object.assign(M.create(), { x: ring.x - nx * 12, z: ring.z - nz * 12, y: 28.8, heading: ring.heading, pitch: 0 });
    const race = R.create(0); race.next = 10;
    for (let i = 0; i < 120 && race.next === 10; i++) {
      const old = { x: s.x, y: s.y, z: s.z };
      M.step(s, { y: -1 }, 1 / 90, floor, solid);
      R.tick(race, old, s, 1 / 90, s[flag]);
    }
    return race;
  };
  const race = run();
  assert.equal(race.next, 11);
  assert.equal(race.passed, 1);
  // 건물에 밀려난 동안에는 지금처럼 통과로 세지 않는다.
  assert.equal(run(() => 60).passed, 0);
});

for (const [name, file, finish] of [['3D', 'skyrun/flight.js', 'launchResult'], ['클래식', 'skyrun/game.js', 'finish']]) {
  test(`10번 ${name}: 누르고 있던 부스트 키가 「다시 도전」을 누르지 않는다`, () => {
    const text = read(file), listeners = { keydown: [], keyup: [] };
    const guard = cut(text, 'let resultKeysAt', '\n});') + '\n});';
    const ctx = vm.createContext({ mode: 'play', keys: new Set(['Space']), now: 1000, performance: { now: () => ctx.now }, addEventListener: (type, fn) => listeners[type].push(fn) });
    vm.runInContext(guard, ctx);
    const open = text.indexOf(`function ${finish}(){`);
    assert.match(text.slice(open, open + 120), /holdResultKeys\(\)|resultHeld=new Set\(keys\)/);
    vm.runInContext('resultKeysAt=performance.now();resultHeld=new Set(keys);mode="result";keys.clear();', ctx);
    const fire = (type, code) => { let stopped = false; listeners[type].forEach(fn => fn({ code, preventDefault() { stopped = true; } })); return stopped; };
    ctx.now = 3000; // 오래 누르고 있어도
    assert.equal(fire('keydown', 'Space'), true);
    assert.equal(fire('keyup', 'Space'), true);
    assert.equal(fire('keydown', 'Space'), false, '한 번 뗀 뒤에는 평소처럼 눌린다');
    assert.equal(fire('keyup', 'Space'), false);
    vm.runInContext('resultKeysAt=performance.now();resultHeld=new Set();', ctx);
    ctx.now += 300;
    assert.equal(fire('keydown', 'Enter'), true, '결과가 뜬 직후의 연타는 무시한다');
    ctx.now += 400;
    assert.equal(fire('keydown', 'Enter'), false);
    assert.equal(fire('keydown', 'KeyA'), false);
  });
}

// ---- 12번 ----
const app = read('ez2-g/app.js');
function downloader({ chunks, gap, stallAt = -1, noStream = false }) {
  let clock = 0, serial = 0; const timers = new Map(), hints = [], requests = [];
  const setTimer = (fn, ms) => { timers.set(++serial, { at: clock + ms, fn }); return serial; };
  const song = { file: 'song.mp3' };
  const ctx = vm.createContext({
    AbortController, Uint8Array, Error, page: 'stage', active: false, song, lesson: {}, releaseLessonAudio: {},
    $: () => ({ set textContent(v) { hints.push(v); } }), setTimeout: setTimer, clearTimeout: id => timers.delete(id),
    fetch: async (url, options) => {
      requests.push(options);
      const first = requests.length === 1;
      let i = 0;
      const wait = () => new Promise((resolve, reject) => {
        if (!(first && i === stallAt)) setTimer(resolve, gap);
        options.signal.addEventListener('abort', () => reject(new Error('aborted')));
      });
      const reader = { read: async () => { if (i >= chunks) return { done: true }; await wait(); i++; return { done: false, value: new Uint8Array(1000).fill(i) }; } };
      return { ok: true, status: 200, headers: { get: () => String(chunks * 1000) }, body: noStream ? null : { getReader: () => reader }, arrayBuffer: async () => new Uint8Array(chunks * 1000).buffer };
    },
  });
  vm.runInContext(cut(app, '// A failed first request', '// Chart variants that use'), ctx);
  return { hints, requests, async run() {
    let out; const job = ctx.fetchTrackBytes('song.mp3').then(v => { out = { size: v.byteLength }; }, e => { out = { error: e.message }; });
    for (let n = 0; !out && n < 5000; n++) {
      await new Promise(setImmediate);
      const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (!out && next) { timers.delete(next[0]); clock = next[1].at; next[1].fn(); }
    }
    await job; return { ...out, seconds: clock / 1000 };
  } };
}

test('12번: 느려도 계속 받고 있으면 끊지 않고, 받은 비율을 보여 준다', async () => {
  const d = downloader({ chunks: 40, gap: 1000 }); // 40초 걸리는 느린 와이파이
  const result = await d.run();
  assert.equal(result.size, 40000);
  assert.equal(d.requests.length, 1);
  assert.equal(d.hints.at(-1), '음원 받는 중 100%');
  assert.ok(d.hints.includes('음원 받는 중 50%'));
});
test('12번: 받다가 멈추면 끊고 한 번 더 받는다', async () => {
  const d = downloader({ chunks: 5, gap: 500, stallAt: 3 });
  assert.equal((await d.run()).size, 5000);
  assert.equal(d.requests.length, 2);
});
test('12번: 나눠 받기를 못 하는 브라우저에서도 받는다', async () => {
  assert.equal((await downloader({ chunks: 3, gap: 1, noStream: true }).run()).size, 3000);
});

test('12번: 「내 기록」은 페달 채보와 건반 채보 가운데 높은 점수를 보여 준다', () => {
  const base = { id: 'a', title: '곡', charts: { easy: 1, normal: 1 } }, pedal = { id: 'a-pedal', title: '곡 페달', charts: { easy: 1, normal: 1 } };
  const saved = new Map([[pedal, { easy: 14140, normal: 0 }], [base, { easy: 900, normal: 700 }]]);
  let shown = [];
  const ctx = vm.createContext({
    songs: [base, { id: 'b', pending: true }], bassPedalSongs: new Map([['a', pedal]]), extraLevels: new Map(), levelNames: { easy: '쉬움', normal: '보통' },
    best: (s, d) => saved.get(s)?.[d] || 0, document: { createElement: () => ({}) },
    $: () => ({ setAttribute() {}, replaceChildren() { shown = []; }, append(p) { shown.push(p.textContent); } }),
  });
  vm.runInContext(cut(app, 'function scores(bySong)', '$("history").onclick'), ctx);
  ctx.scores(false);
  assert.match(shown[0], /14,840점/);
  ctx.scores(true);
  assert.equal(shown[0], '곡　쉬움 14140　보통 700');
});

// ---- 4번, 로비 ----
test('4번: 표지의 「공항별 단판 도전」이 밝은 글자와 44px 크기를 가진다', () => {
  const rule = /#coverSolo\{([^}]*)\}/.exec(read('sta/index.html'));
  assert.ok(rule);
  assert.match(rule[1], /color:#effaff/);
  assert.match(rule[1], /min-height:44px/);
});
test('로비: 기록 없음과 순위 확인 실패를 다르게 말한다', async () => {
  const lobby = read('arcade/index.html');
  const slots = [{}, {}, {}], score = {};
  const button = { dataset: { lobbyRank: 'tower2' }, querySelectorAll: q => q === '[data-name]' ? slots : [score] };
  let rows = [];
  const ctx = vm.createContext({ cache: new Map(), scoreFormat: new Intl.NumberFormat('ko-KR'), Date, load: async () => { if (!rows) throw new Error(); return { rows }; } });
  vm.runInContext(cut(lobby, 'function paintSummary(', 'function appendText('), ctx);
  await ctx.refreshSummary(button);
  assert.deepEqual(slots.map(s => s.textContent), ['첫 1위에 도전!', '—', '—']);
  rows = null; await ctx.refreshSummary(button);
  assert.equal(slots[0].textContent, '순위 확인 못 함');
  rows = [{ nickname: '블록별', score: 1200 }]; await ctx.refreshSummary(button);
  assert.equal(slots[0].textContent, '블록별'); assert.equal(score.textContent, '1,200점');
  assert.match(lobby, /<h2>2번 오락기<\/h2>/);
  assert.doesNotMatch(lobby, /새로 들어온 오락기/);
  assert.equal((lobby.match(/오리지널 9곡|9곡 × 3난이도/g) || []).length, 2);
});
