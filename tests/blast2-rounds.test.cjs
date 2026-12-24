const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// 実行コードを変更せず、テスト専用コンテキストで内部ロジックを公開する。
function loadEngine(options = {}) {
  const elements = new Map();
  const pending = [];
  const rafQueue = [];
  let timerId = 0;
  const storage = new Map(Object.entries(options.storage || {}));
  const traySlots = [0, 1, 2].map(() => element());
  function element(id = '') {
    const classes = new Set();
    return {
      id, textContent: '', value: '', style: {}, dataset: {}, attributes: {}, innerHTML: '', children: [], title: '',
      classList: {
        add(name) { classes.add(name); },
        remove(name) { classes.delete(name); },
        toggle(name, force) {
          const shouldAdd = force === undefined ? !classes.has(name) : Boolean(force);
          if (shouldAdd) classes.add(name); else classes.delete(name);
          return shouldAdd;
        },
        contains(name) { return classes.has(name); },
      },
      appendChild(child) { this.children.push(child); },
      setAttribute(key, value) { this.attributes[key] = String(value); },
      getAttribute(key) { return Object.prototype.hasOwnProperty.call(this.attributes, key) ? this.attributes[key] : null; },
      addEventListener(event, fn) { this[event] = fn; }, remove() {},
      getBoundingClientRect() { return { left: 0, top: 0, width: 320, height: 320, right: 320, bottom: 320 }; },
      getContext() { return null; },
      focus() {}, hasPointerCapture() { return false; }, releasePointerCapture() {}, setPointerCapture() {},
    };
  }
  const missionMilestones = [5, 10, 20, 30].map((milestone) => {
    const node = element();
    node.dataset.milestone = String(milestone);
    return node;
  });
  const document = {
    readyState: 'loading',
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, element(id));
      return elements.get(id);
    },
    querySelectorAll(selector) { return selector === '.mission-milestone' ? missionMilestones : selector === '.tray-slot' ? traySlots : []; },
    createElement() { return element(); },
    createDocumentFragment() { return element(); },
    listeners: [],
    addEventListener(type, fn) { this.listeners.push([type, fn]); },
    removeEventListener(type, fn) { this.listeners = this.listeners.filter((x) => x[1] !== fn); },
    press() { this.listeners.filter((x) => x[0] === 'pointerdown').forEach((x) => x[1]()); },
  };
  const window = {
    addEventListener() {},
    removeEventListener() {},
    getComputedStyle() { return { columnGap: '4px', gap: '4px', animationDuration: '0s' }; },
  };
  const filename = path.join(__dirname, '..', 'asset-moa-blast-2', 'game.js');
  const source = fs.readFileSync(filename, 'utf8').replace(
    "  if (document.readyState === 'loading') {",
    "  window.__test = { state, advanceRounds, canPlace, createEmptyGrid, buildBoardDOM, executeLineClear, MOA_ROUND_MAP, MOA_MILESTONES, PIECE_POOL, spawnTray, submitGameoverRecord, updateComboUI, addScore, celebrateMoaMilestone, placePiece, triggerGameOver, bindEvents, init, startNewGame, onPointerUp, onPointerCancel, updateBoardDanger, showBanner, startFxLoop, saveGameoverNickname, drag, fx, metrics };\n  if (document.readyState === 'loading') {"
  );
  const context = {
    window, document, navigator: {}, console, getComputedStyle: window.getComputedStyle,
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, String(value)); },
    },
    setTimeout(fn, delay = 0) { pending.push({ fn, delay, id: ++timerId }); return timerId; },
    clearTimeout(id) { const i = pending.findIndex((x) => x.id === id); if (i >= 0) pending.splice(i, 1); },
    Date: class extends Date { static now() { return options.now ? options.now() : Date.now(); } },
    requestAnimationFrame(cb) { rafQueue.push(cb); return rafQueue.length; },
    cancelAnimationFrame() {},
    performance: { now: () => 0 },
  };
  vm.runInNewContext(source, context, { filename });
  assert.ok(window.__test, 'test hooks are available');
  function runTimeouts() {
    while (pending.length) {
      pending.sort((a, b) => a.delay - b.delay);
      pending.shift().fn();
    }
  }
  function stepRaf(now) {
    const cb = rafQueue.shift();
    if (cb) cb(now);
  }
  return { ...window.__test, window, document, elements, storage, pending, rafQueue, runTimeouts, stepRaf, missionMilestones, traySlots };
}

test('2줄을 지우면 다음 라운드로 진행하고 게이지가 초기화된다', () => {
  const { state, advanceRounds, elements } = loadEngine();
  advanceRounds(1);
  assert.equal(state.round, 1);
  assert.equal(state.roundLines, 1);
  assert.equal(elements.get('round-bar').style.width, '50%');
  advanceRounds(1);
  assert.equal(state.round, 2);
  assert.equal(state.roundLines, 0);
  assert.equal(state.moaFragments, 1);
  assert.equal(elements.get('round-value').textContent, '2');
});

test('한 번에 여러 줄을 지우면 초과 줄을 다음 라운드에 넘긴다', () => {
  const { state, advanceRounds } = loadEngine();
  advanceRounds(5);
  assert.equal(state.round, 3);
  assert.equal(state.roundLines, 1);
  assert.equal(state.moaFragments, 2);
  assert.equal(state.isWin, false);
});

test('60번째 줄에서 30라운드 완료로 처리하고 31라운드로 넘어가지 않는다', () => {
  const { state, advanceRounds } = loadEngine();
  advanceRounds(59);
  assert.equal(state.round, 30);
  assert.equal(state.roundLines, 1);
  assert.equal(state.isWin, false);
  advanceRounds(1);
  assert.equal(state.round, 30);
  assert.equal(state.roundLines, 2);
  assert.equal(state.isWin, true);
  assert.equal(state.moaFragments, 30);
  advanceRounds(3);
  assert.equal(state.round, 30);
});

test('모아 조각 보관함은 정확히 30개 라운드 조각으로 구성된다', () => {
  const { MOA_ROUND_MAP } = loadEngine();
  assert.equal(MOA_ROUND_MAP.length, 6);
  assert.ok(MOA_ROUND_MAP.every((row) => row.length === 5));
  assert.equal(Array.from(MOA_ROUND_MAP).flatMap((row) => Array.from(row)).filter((cell) => cell === '1').length, 30);
});

test('조각상 진행바에 5·10·20·30 기념 단계가 반영된다', () => {
  const { state, advanceRounds, elements, missionMilestones, MOA_MILESTONES } = loadEngine();
  assert.deepEqual(Array.from(MOA_MILESTONES), [5, 10, 20, 30]);
  advanceRounds(10);
  assert.equal(state.moaFragments, 5);
  assert.equal(elements.get('mission-count').textContent, '5');
  assert.equal(elements.get('mission-bar').style.width, `${(5 / 30) * 100}%`);
  assert.deepEqual(missionMilestones.map((node) => node.classList.contains('is-reached')), [true, false, false, false]);
});

test('블록은 빈칸에서만 놓을 수 있고 보드 밖으로 나갈 수 없다', () => {
  const { canPlace, createEmptyGrid } = loadEngine();
  const grid = createEmptyGrid();
  const square = { shape: [[1, 1], [1, 1]] };
  assert.equal(canPlace(square, 0, 0, grid), true);
  grid[0][0] = 'c-cyan';
  assert.equal(canPlace(square, 0, 0, grid), false);
  assert.equal(canPlace(square, 7, 7, grid), false);
  assert.equal(canPlace(square, -1, 0, grid), false);
});

test('아래 트레이에 세 블록을 제시하고 표준 기하 도형을 큰 크기 위주로 제공한다', () => {
  const { PIECE_POOL, spawnTray, state } = loadEngine();
  const ids = new Set(PIECE_POOL.map((piece) => piece.id));
  for (const id of ['square-2', 'rectangle-2x3', 'L4a', 'T4a', 'Z4-h', 'plus-5', 'U5', 'line-5-h']) {
    assert.ok(ids.has(id), `${id} 표준 도형이 있어야 한다`);
  }
  assert.ok(PIECE_POOL.every((piece) => !piece.id.startsWith('jamo-')));
  assert.ok(PIECE_POOL.some((piece) => Math.max(piece.shape.length, piece.shape[0].length) >= 5));
  assert.ok(PIECE_POOL.every((piece) => piece.shape.every((row) => row.length === piece.shape[0].length)));
  spawnTray();
  assert.equal(state.tray.length, 3);
  assert.equal(state.tray.filter(Boolean).length, 3);
});

test('실제 줄 삭제가 보드를 비우고 라운드를 진행시킨다', () => {
  const { state, buildBoardDOM, executeLineClear, runTimeouts } = loadEngine();
  buildBoardDOM();
  state.grid[0].fill('c-cyan');
  state.grid[3][3] = 'c-coral';
  state.roundLines = 1;
  state.tray = [{ id: 'test', shape: [[1]], color: 'c-cyan', cellCount: 1 }, null, null];
  executeLineClear([0], []);
  runTimeouts();
  assert.equal(state.round, 2);
  assert.equal(state.roundLines, 0);
  assert.equal(state.linesThisGame, 1);
  assert.ok(state.grid[0].every((v) => v === null));
  assert.equal(state.grid[3][3], 'c-coral');
  assert.equal(state.isAnimating, false);
});

test('30라운드 목표를 달성하면 완료 화면으로 게임이 끝난다', () => {
  const { state, elements, buildBoardDOM, executeLineClear, runTimeouts } = loadEngine();
  buildBoardDOM();
  state.round = 30;
  state.roundLines = 1;
  state.linesThisGame = 59;
  state.grid[0].fill('c-cyan');
  state.grid[3][3] = 'c-coral';
  executeLineClear([0], []);
  runTimeouts();
  assert.equal(state.isWin, true);
  assert.equal(state.isGameOver, true);
  assert.equal(state.round, 30);
  assert.match(elements.get('over-modal-title').textContent, /30라운드 클리어/);
});

test('점수판에 콤보 배수가 보이고 점수를 얻으면 +점수 팝업이 뜬다', () => {
  const { state, elements, updateComboUI, addScore } = loadEngine();
  state.combo = 4;
  updateComboUI();
  assert.equal(elements.get('combo-count').textContent, '×5');
  assert.equal(elements.get('combo-badge').dataset.active, 'true');
  addScore(3200, 5);
  assert.equal(state.score, 3200);
  const popup = elements.get('banner-layer').children.find((node) => node.className.includes('score-pop'));
  assert.ok(popup);
  assert.match(popup.textContent, /\+3,200/);
  assert.match(popup.textContent, /×5 배수/);
});

test('5·10·20·30 조각 milestone마다 모아 축하 배너가 나온다', () => {
  const expected = [
    [5, '모아 5조각 완성!'],
    [10, '모아 10조각! 잘 모았어요!'],
    [20, '모아 20조각! 조각상이 보여요!'],
    [30, '모아 조각상 완성!'],
  ];
  for (const [milestone, message] of expected) {
    const { elements, celebrateMoaMilestone } = loadEngine();
    celebrateMoaMilestone(milestone);
    const banner = elements.get('banner-layer').children.find((node) => node.className.includes('moa-milestone'));
    assert.ok(banner, `${milestone}조각 기념 배너가 표시되어야 한다`);
    assert.equal(banner.textContent, message);
  }
});

test('5라운드 조각을 모으면 게임 진행 중 축하 연출이 실행된다', () => {
  const { state, buildBoardDOM, executeLineClear, runTimeouts, elements } = loadEngine();
  buildBoardDOM();
  state.round = 5;
  state.roundLines = 1;
  state.grid[0].fill('c-cyan');
  state.tray = [{ id: 'test', shape: [[1]], color: 'c-cyan', cellCount: 1 }, null, null];
  executeLineClear([0], []);
  runTimeouts();
  assert.equal(state.moaFragments, 5);
  assert.ok(elements.get('banner-layer').children.some((node) => node.className.includes('moa-milestone')));
});

test('기록 전송 중 별명이 바뀌면 앞선 전송 후 새 별명을 같은 판에 저장한다', async () => {
  const { state, window, submitGameoverRecord } = loadEngine();
  let release;
  const calls = [];
  window.BlastRank = {
    submitScore(record) {
      calls.push({ ...record });
      if (calls.length === 1) return new Promise((resolve) => { release = resolve; });
      return Promise.resolve({ localSaved: true, remoteSaved: true });
    },
  };
  state.lastGame = { nickname: '이전별명', score: 500, date: '2026-01-01' };
  const first = submitGameoverRecord();
  state.lastGame.nickname = '새로운별명';
  const second = submitGameoverRecord();
  release({ localSaved: true, remoteSaved: true });
  await Promise.all([first, second]);
  assert.deepEqual(calls.map((x) => x.nickname), ['이전별명', '새로운별명']);
  assert.equal(calls[0].date, calls[1].date);
});

test('공개 순위 저장이 실패하면 같은 별명으로 다시 시도할 수 있다', async () => {
  const { state, window, submitGameoverRecord } = loadEngine();
  let count = 0;
  window.BlastRank = { submitScore: async () => ({ localSaved: true, remoteSaved: ++count > 1 }) };
  state.lastGame = { nickname: '플레이어', score: 500, date: '2026-01-01' };
  assert.equal((await submitGameoverRecord()).remoteSaved, false);
  assert.equal((await submitGameoverRecord()).remoteSaved, true);
  assert.equal(count, 2);
});

test('named finish submits exactly once without waiting for a button', async () => {
  const { state, window, elements, bindEvents, triggerGameOver, runTimeouts, submitGameoverRecord } = loadEngine();
  const calls = [];
  window.BlastRank = { submitScore: async (record) => {
    calls.push(record.nickname);
    return { localSaved: true, remoteSaved: true };
  } };
  bindEvents();
  elements.get('input-opening-nickname').value = '새이름';
  elements.get('btn-start').click();
  state.score = 800;
  triggerGameOver();
  triggerGameOver();
  runTimeouts();
  assert.deepEqual(calls, ['새이름']);
  await submitGameoverRecord();
  assert.deepEqual(calls, ['새이름']);
});

test('blank opening keeps a prior name off this game result', () => {
  const { state, window, elements, bindEvents, triggerGameOver, runTimeouts } = loadEngine();
  const calls = [];
  window.BlastRank = { submitScore: async ({ nickname }) => {
    calls.push(nickname);
    return { localSaved: true, remoteSaved: null };
  } };
  state.profile.nickname = '앞친구';
  bindEvents();
  elements.get('input-opening-nickname').value = '';
  elements.get('btn-start').click();
  state.score = 810;
  triggerGameOver();
  runTimeouts();
  assert.equal(state.lastGame.nickname, '게스트');
  assert.deepEqual(calls, ['게스트']);
});

test('clear hints are computed against cleared board, not already completed rows', () => {
  const { state, buildBoardDOM, placePiece, runTimeouts, traySlots } = loadEngine();
  buildBoardDOM();
  const piece = { id: 'one', shape: [[1]], color: 'c-cyan', cellCount: 1 };
  state.tray = [piece, piece, null];
  state.grid[0].fill(piece.color, 0, 7);
  placePiece(0, piece, 0, 7);
  assert.equal(traySlots[1].classList.contains('is-clearable'), false);
  assert.equal(traySlots[0].classList.contains('is-empty'), true);
  runTimeouts();
  assert.equal(traySlots[1].classList.contains('is-clearable'), false);
});

test('automatic remote failure leaves a visible local-save and retry message', async () => {
  const { state, window, elements, bindEvents, triggerGameOver, runTimeouts } = loadEngine();
  window.BlastRank = { submitScore: async () => ({ localSaved: true, remoteSaved: false }) };
  bindEvents();
  elements.get('input-opening-nickname').value = '테스트별명';
  elements.get('btn-start').click();
  state.score = 810;
  triggerGameOver();
  runTimeouts();
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(elements.get('over-nickname-feedback').textContent, /이 기기에는 저장했어요.*다시 저장/);
});

test('gem clear and combo milestone continue to stack under the released rules', () => {
  const { state, buildBoardDOM, executeLineClear, runTimeouts } = loadEngine();
  buildBoardDOM();
  state.grid[0].fill('c-cyan');
  state.grid[1][0] = 'c-cyan'; // not an all-clear bonus
  state.gems[0][0] = true;
  state.tray = [{ id: 'one', shape: [[1]], color: 'c-cyan', cellCount: 1 }, null, null];
  state.combo = 2;
  executeLineClear([0], []);
  runTimeouts();
  assert.equal(state.score, 2300); // 100 × 4 × 2 + 1000 gems + 500 milestone
  assert.equal(state.gemsClearedThisGame, 1);
});

test('gem and combo accents do not double the round-clear sound', () => {
  for (const kind of ['gem', 'combo']) {
    const calls = [];
    const { state, window, buildBoardDOM, executeLineClear, pending, runTimeouts } = loadEngine();
    window.BlastAudio = new Proxy({}, {
      get: (_, name) => {
        if (name === 'isMuted' || name === 'playRoundVoice') return () => false;
        return () => { calls.push(String(name)); };
      },
    });
    buildBoardDOM();
    state.grid[0].fill('c-cyan');
    state.grid[1][0] = 'c-cyan';
    state.roundLines = 1;
    state.tray = [{ id: 'one', shape: [[1]], color: 'c-cyan', cellCount: 1 }, null, null];
    if (kind === 'gem') state.gems[0][0] = true;
    else state.combo = 2;
    executeLineClear([0], []);
    assert.equal(calls.filter((name) => name === (kind === 'gem' ? 'playGem' : 'playComboMilestone')).length, 1);
    assert.equal(calls.filter((name) => name === 'playRoundClear').length, 0);
    assert.ok(pending.some(({ delay }) => delay === 850), 'round announcement is separated by 850 ms');
    runTimeouts();
    assert.equal(calls.filter((name) => name === 'playRoundClear').length, 1);
  }
});

/* ================= 2026-12-19 피클·네온 1차 감사 보완 ================= */

test('opening nickname starts blank even with a saved name and blank start resets it to guest', () => {
  const saved = JSON.stringify({ nickname: '앞친구', bestScore: 500 });
  const { state, elements, init, triggerGameOver, runTimeouts, storage, window } = loadEngine({
    storage: { 'blast2.board.v1': saved },
  });
  window.BlastRank = { submitScore: async () => ({ localSaved: true, remoteSaved: null }) };
  init();
  assert.equal(state.profile.nickname, '앞친구');
  assert.equal(elements.get('input-opening-nickname').value, '', '이전 별명이 오프닝 칸에 미리 채워지지 않는다');
  elements.get('btn-start').click();
  assert.equal(state.profile.nickname, '게스트');
  state.score = 700;
  triggerGameOver();
  runTimeouts();
  assert.equal(state.lastGame.nickname, '게스트');
  assert.equal(JSON.parse(storage.get('blast2.board.v1')).nickname, '게스트');
});

test('placement failure and danger warning sound hooks fire only on real transitions', () => {
  const calls = [];
  const { state, window, bindEvents, drag, onPointerUp, onPointerCancel, buildBoardDOM, updateBoardDanger, triggerGameOver } = loadEngine();
  window.BlastAudio = new Proxy({}, {
    get: (_, name) => {
      if (name === 'isMuted') return () => false;
      if (name === 'playRoundVoice') return () => false;
      return () => { calls.push(String(name)); };
    },
  });
  const names = () => calls;

  bindEvents();
  const piece = { id: 'p', shape: [[1]], color: 'c-cyan', cellCount: 1 };
  state.tray = [piece, null, null];
  drag.active = true;
  drag.pointerId = 7;
  drag.slotIndex = 0;
  drag.piece = piece;
  drag.snapRow = -1;
  drag.snapCol = -1;
  drag.el = null;
  onPointerUp({ pointerId: 7, clientX: 5, clientY: 5, preventDefault() {} });
  assert.equal(calls.filter((n) => n === 'playPlaceFailure').length, 1);

  drag.active = true;
  drag.pointerId = 8;
  drag.slotIndex = 0;
  drag.piece = piece;
  onPointerCancel({ pointerId: 8 });
  assert.equal(calls.filter((n) => n === 'playPlaceFailure').length, 1, 'pointercancel에는 실패음이 없다');

  buildBoardDOM();
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) state.grid[r][c] = 'c-cyan';
  state.grid[0][0] = null;
  state.grid[0][1] = null;
  state.isGameOver = false;
  state.tray = [piece, null, null];
  updateBoardDanger();
  assert.equal(calls.filter((n) => n === 'playDangerWarning').length, 1);
  updateBoardDanger();
  assert.equal(calls.filter((n) => n === 'playDangerWarning').length, 1, '위기 상태가 이어지면 반복 재생하지 않는다');
  for (let c = 2; c < 5; c++) state.grid[0][c] = null;
  updateBoardDanger();
  assert.equal(calls.filter((n) => n === 'playDangerWarning').length, 1);
  for (let c = 2; c < 5; c++) state.grid[0][c] = 'c-cyan';
  updateBoardDanger();
  assert.equal(calls.filter((n) => n === 'playDangerWarning').length, 2, '다시 위기로 들어오면 한 번 울린다');
  triggerGameOver();
  state.isGameOver = false;
  state.tray = [piece, null, null];
  updateBoardDanger();
  assert.equal(calls.filter((n) => n === 'playDangerWarning').length, 3, '게임오버에서 상태를 초기화한다');
});

test('moa milestone sound plays once before the round clear sound', () => {
  const calls = [];
  const { state, window, buildBoardDOM, executeLineClear, runTimeouts } = loadEngine();
  window.BlastAudio = new Proxy({}, {
    get: (_, name) => {
      if (name === 'isMuted') return () => false;
      if (name === 'playRoundVoice') return () => false;
      return () => { calls.push(String(name)); };
    },
  });
  buildBoardDOM();
  state.round = 5;
  state.roundLines = 1;
  state.linesThisGame = 8;
  state.grid[0].fill('c-cyan');
  state.grid[1][0] = 'c-cyan';
  state.tray = [{ id: 'one', shape: [[1]], color: 'c-cyan', cellCount: 1 }, null, null];
  executeLineClear([0], []);
  assert.equal(calls.includes('playMoaMilestone'), false);
  runTimeouts();
  const moaIndex = calls.indexOf('playMoaMilestone');
  const roundIndex = calls.indexOf('playRoundClear');
  assert.ok(moaIndex >= 0, '모아 조각상 기념음이 울린다');
  assert.ok(roundIndex > moaIndex, '기념음이 라운드 클리어음보다 먼저 울린다');
  assert.equal(calls.filter((n) => n === 'playMoaMilestone').length, 1);
});

test('new best and submit success sounds fire at most once per game and only for remote success', async () => {
  {
    const calls = [];
    const { state, window, elements, bindEvents, triggerGameOver, runTimeouts, submitGameoverRecord } = loadEngine();
    window.BlastAudio = new Proxy({}, {
      get: (_, name) => {
        if (name === 'isMuted') return () => false;
        if (name === 'playRoundVoice') return () => false;
        return () => { calls.push(String(name)); };
      },
    });
    window.BlastRank = { submitScore: async () => ({ localSaved: true, remoteSaved: true }) };
    bindEvents();
    elements.get('input-opening-nickname').value = '새이름';
    elements.get('btn-start').click();
    state.bestAtStart = 0;
    state.score = 900;
    triggerGameOver();
    triggerGameOver();
    await new Promise((resolve) => setImmediate(resolve));
    await submitGameoverRecord();
    runTimeouts();
    assert.equal(calls.filter((n) => n === 'playNewBest').length, 1);
    assert.equal(calls.filter((n) => n === 'playSubmitSuccess').length, 1);
  }
  {
    const calls = [];
    const { state, window, elements, bindEvents, triggerGameOver, runTimeouts, saveGameoverNickname, submitGameoverRecord } = loadEngine();
    window.BlastAudio = new Proxy({}, {
      get: (_, name) => {
        if (name === 'isMuted') return () => false;
        if (name === 'playRoundVoice') return () => false;
        return () => { calls.push(String(name)); };
      },
    });
    let submitCount = 0;
    window.BlastRank = {
      validateNickname: (name) => ({ ok: true, value: name }),
      submitScore: async ({ nickname }) => {
        submitCount += 1;
        if (nickname === '게스트') return { localSaved: true, remoteSaved: null };
        if (submitCount === 2) return { localSaved: true, remoteSaved: false };
        return { localSaved: true, remoteSaved: true };
      },
    };
    bindEvents();
    elements.get('input-opening-nickname').value = '';
    elements.get('btn-start').click();
    state.bestAtStart = 5000;
    state.score = 100;
    triggerGameOver();
    await new Promise((resolve) => setImmediate(resolve));
    runTimeouts();
    assert.equal(calls.filter((n) => n === 'playNewBest').length, 0, '최고 기록을 못 넘으면 신기록음이 없다');
    assert.equal(calls.filter((n) => n === 'playSubmitSuccess').length, 0, '게스트 기기 저장만으로는 제출 성공음이 없다');

    elements.get('input-over-nickname').value = '학생1';
    await saveGameoverNickname({ preventDefault() {} });
    assert.equal(calls.filter((n) => n === 'playSubmitSuccess').length, 0, '원격 저장 실패에는 성공음이 없다');
    await saveGameoverNickname({ preventDefault() {} });
    assert.equal(calls.filter((n) => n === 'playSubmitSuccess').length, 1, '원격 저장이 처음 성공할 때 한 번 울린다');
    await saveGameoverNickname({ preventDefault() {} });
    await submitGameoverRecord();
    assert.equal(calls.filter((n) => n === 'playSubmitSuccess').length, 1, '같은 판 재시도에는 다시 울리지 않는다');
  }
});

test('gem, combo and ALL CLEAR banners show on round-completing clears and clear after their CSS time', () => {
  {
    const { state, buildBoardDOM, executeLineClear, elements, pending, runTimeouts } = loadEngine();
    buildBoardDOM();
    state.grid[0].fill('c-cyan');
    state.grid[1][0] = 'c-cyan';
    state.gems[0][0] = true;
    state.roundLines = 1;
    state.tray = [{ id: 'one', shape: [[1]], color: 'c-cyan', cellCount: 1 }, null, null];
    executeLineClear([0], []);
    const banner = elements.get('banner-layer').children.find((node) => node.className.includes('gem-burst'));
    assert.ok(banner, '라운드가 끝나는 클리어에서도 보석 배너가 표시된다');
    assert.match(banner.textContent, /보석/);
    assert.ok(pending.some((timer) => timer.delay === 1050), '보석 배너는 980ms보다 긴 1050ms 유지');
    assert.ok(pending.some((timer) => timer.delay === 850), '라운드 카드는 배너 뒤 850ms에 시작');
    runTimeouts();
    assert.equal(state.round, 2);
    assert.ok(elements.get('banner-layer').children.some((node) => node.className.includes('round-celebration')));
  }
  {
    const { state, buildBoardDOM, executeLineClear, elements, pending, runTimeouts } = loadEngine();
    buildBoardDOM();
    state.grid[0].fill('c-cyan');
    state.grid[1][0] = 'c-cyan';
    state.roundLines = 1;
    state.combo = 4;
    state.tray = [{ id: 'one', shape: [[1]], color: 'c-cyan', cellCount: 1 }, null, null];
    executeLineClear([0], []);
    const banner = elements.get('banner-layer').children.find((node) => node.className.includes('combo-milestone'));
    assert.ok(banner, '라운드가 끝나는 클리어에서도 콤보 배너가 표시된다');
    assert.ok(pending.some((timer) => timer.delay === 1150), '콤보 배너는 1150ms 유지');
    runTimeouts();
    assert.equal(state.round, 2);
  }
  {
    const { state, buildBoardDOM, executeLineClear, elements, pending, runTimeouts } = loadEngine();
    buildBoardDOM();
    state.grid[0].fill('c-cyan');
    state.roundLines = 1;
    state.tray = [{ id: 'one', shape: [[1]], color: 'c-cyan', cellCount: 1 }, null, null];
    executeLineClear([0], []);
    assert.ok(pending.some((timer) => timer.delay === 850), 'ALL CLEAR가 있으면 라운드 카드를 늦춘다');
    runTimeouts();
    const allClear = elements.get('banner-layer').children.find((node) => node.className.includes('all-clear'));
    assert.ok(allClear, '라운드 완료와 같은 클리어에서도 ALL CLEAR 배너가 표시된다');
    assert.match(allClear.textContent, /ALL CLEAR/);
  }
});

test('particle motion scales with frame time and clamps long frames', () => {
  const { fx, startFxLoop, stepRaf } = loadEngine();
  fx.ctx = {
    clearRect() {}, save() {}, restore() {}, translate() {}, rotate() {}, beginPath() {},
    ellipse() {}, arc() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {},
    globalAlpha: 1, fillStyle: '',
  };
  fx.dpr = 1;
  fx.particles.push({
    x: 0, y: 0, vx: 10, vy: 0, spin: 0.1, rotation: 0, life: 1, decay: 0.01,
    size: 3, color: '#fff', type: 'pollen',
  });
  startFxLoop();
  stepRaf(1000); // 첫 프레임: step 1
  assert.ok(Math.abs(fx.particles[0].x - 10) < 1e-6);
  assert.ok(Math.abs(fx.particles[0].life - 0.99) < 1e-6);
  stepRaf(1016.667); // 60fps 한 프레임: step ≈ 1
  assert.ok(Math.abs(fx.particles[0].life - 0.98) < 1e-3);
  stepRaf(1050); // dt 33.3ms: step ≈ 2
  assert.ok(Math.abs(fx.particles[0].life - 0.96) < 2e-3);
  stepRaf(1550); // dt 500ms: step은 3으로 제한
  assert.ok(Math.abs(fx.particles[0].life - 0.93) < 2e-3);
});

test('music and sfx buttons use independent toggles when present and fall back to legacy mute safely', () => {
  {
    const calls = [];
    const { elements, window, bindEvents } = loadEngine();
    window.BlastAudio = {
      unlock() {},
      isMuted: () => false,
      toggleSfx() { calls.push('toggleSfx'); return true; },
      toggleMusic() { calls.push('toggleMusic'); return true; },
    };
    bindEvents();
    elements.get('btn-sound').click();
    elements.get('btn-music').click();
    assert.deepEqual(calls, ['toggleSfx', 'toggleMusic']);
    assert.equal(elements.get('btn-sound').getAttribute('aria-pressed'), 'false');
    assert.equal(elements.get('btn-music').getAttribute('aria-pressed'), 'false');
    assert.equal(elements.get('btn-music').textContent, '🎵̸');
  }
  {
    const calls = [];
    const { elements, window, bindEvents } = loadEngine();
    window.BlastAudio = { unlock() {}, isMuted: () => false, toggleMute() { calls.push('toggleMute'); return true; } };
    bindEvents();
    elements.get('btn-music').click();
    elements.get('btn-sound').click();
    assert.deepEqual(calls, ['toggleMute', 'toggleMute']);
    assert.equal(elements.get('btn-music').getAttribute('aria-pressed'), 'false');
    assert.equal(elements.get('btn-sound').getAttribute('aria-pressed'), 'false');
  }
  {
    const { elements, bindEvents } = loadEngine();
    bindEvents();
    assert.doesNotThrow(() => {
      elements.get('btn-music').click();
      elements.get('btn-sound').click();
    });
  }
});

for (const from of ['게임오버 별명 칸', '순위 창의 별명 변경']) {
  test(`${from}에서 저장한 별명은 「다시 도전」 뒤에도 순위에 이어서 등록된다`, async () => {
    const { state, init, triggerGameOver, startNewGame, saveGameoverNickname, elements, window } = loadEngine();
    const calls = [];
    window.BlastRank = {
      validateNickname: (value) => ({ ok: true, value }),
      submitScore: async ({ nickname, score }) => { calls.push(nickname + ':' + score); return { localSaved: true, remoteSaved: nickname !== '게스트' }; },
    };
    init();
    elements.get('input-opening-nickname').value = '';
    elements.get('btn-start').click?.();
    state.score = 1010;
    triggerGameOver();
    if (from === '게임오버 별명 칸') {
      elements.get('input-over-nickname').value = '모아왕';
      await saveGameoverNickname({ preventDefault() {} });
    } else {
      elements.get('input-nickname').value = '모아왕';
      elements.get('nickname-form').submit({ preventDefault() {} });
    }
    await new Promise(setImmediate);
    startNewGame();
    state.score = 9010;
    triggerGameOver();
    await new Promise(setImmediate);
    assert.ok(calls.includes('모아왕:1010'), calls.join());
    assert.equal(calls.at(-1), '모아왕:9010');
    // 앞 학생이 비우고 시작하면 여전히 게스트로 남는다.
    elements.get('input-opening-nickname').value = '';
    elements.get('btn-start').click();
    startNewGame();
    state.score = 500;
    triggerGameOver();
    await new Promise(setImmediate);
    assert.equal(calls.at(-1), '게스트:500');
  });
}

test('축하 카드는 누르면 바로 닫히고 다음 조각을 놓을 수 있다', () => {
  let clock = 1000;
  const { state, document, buildBoardDOM, executeLineClear, pending } = loadEngine({ now: () => clock });
  const runUntil = (ms) => {
    for (;;) {
      pending.sort((a, b) => a.delay - b.delay);
      if (!pending.length || pending[0].delay > ms) return;
      pending.shift().fn();
    }
  };
  buildBoardDOM();
  [0, 1, 2, 3].forEach((r) => state.grid[r].fill('c-cyan'));
  state.grid[7][7] = 'c-coral';
  state.tray = [{ id: 'test', shape: [[1]], color: 'c-cyan', cellCount: 1 }, null, null];
  executeLineClear([0, 1, 2, 3], []);
  runUntil(900);
  assert.equal(state.isAnimating, true, '두 라운드 카드가 떠 있는 동안');
  document.press();
  assert.equal(state.isAnimating, true, '뜨자마자 스친 손가락은 무시한다');
  clock += 600; document.press();
  assert.equal(state.isAnimating, true, '둘째 카드가 이어진다');
  clock += 600; document.press();
  assert.equal(state.isAnimating, false);
  assert.equal(state.round, 3);
  assert.equal(document.listeners.filter((x) => x[0] === 'pointerdown').length, 0);
});

test('줄을 한 번 놓쳐도 콤보가 이어지고, 연달아 두 번 놓치면 끊긴다', () => {
  const game = loadEngine();
  game.buildBoardDOM(); game.startNewGame(); game.runTimeouts();
  const dot = { shape: [[1]], color: 'c1' };
  const clear = () => {
    game.state.grid = game.createEmptyGrid();
    for (let c = 0; c < 7; c++) game.state.grid[0][c] = 'c1';
    game.placePiece(0, dot, 0, 7); game.runTimeouts();
  };
  const miss = () => { game.state.grid = game.createEmptyGrid(); game.placePiece(0, dot, 4, 4); game.runTimeouts(); };
  clear(); assert.equal(game.state.combo, 1);
  miss(); assert.equal(game.state.combo, 1); assert.equal(game.elements.get('combo-badge').dataset.grace, 'true');
  clear(); assert.equal(game.state.combo, 2); assert.equal(game.elements.get('combo-badge').dataset.grace, 'false');
  miss(); clear(); assert.equal(game.state.combo, 3);
  miss(); miss(); assert.equal(game.state.combo, 0); assert.equal(game.state.maxComboThisGame, 3);
});
