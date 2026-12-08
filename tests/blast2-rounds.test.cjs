const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// 実行コードを変更せず、テスト専用コンテキストで内部ロジックを公開する。
function loadEngine() {
  const elements = new Map();
  const pending = [];
  function element(id = '') {
    return {
      id, textContent: '', style: {}, dataset: {}, innerHTML: '',
      classList: { add() {}, remove() {}, toggle() {} },
      appendChild() {}, setAttribute() {}, addEventListener() {}, remove() {},
    };
  }
  const document = {
    readyState: 'loading',
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, element(id));
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    createElement() { return element(); },
    createDocumentFragment() { return element(); },
    addEventListener() {},
  };
  const window = {};
  const filename = path.join(__dirname, '..', 'asset-moa-blast-2', 'game.js');
  const source = fs.readFileSync(filename, 'utf8').replace(
    "  if (document.readyState === 'loading') {",
    "  window.__test = { state, advanceRounds, canPlace, createEmptyGrid, buildBoardDOM, executeLineClear, MOA_ROUND_MAP, PIECE_POOL, spawnTray, submitGameoverRecord };\n  if (document.readyState === 'loading') {"
  );
  const context = {
    window, document, navigator: {}, console,
    setTimeout(fn, delay = 0) { pending.push({ fn, delay }); },
    clearTimeout() {}, requestAnimationFrame() { return 1; }, cancelAnimationFrame() {},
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
  return { ...window.__test, window, elements, runTimeouts };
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

test('모아 캐릭터 지도는 정확히 30개 라운드 조각으로 구성된다', () => {
  const { MOA_ROUND_MAP } = loadEngine();
  assert.equal(MOA_ROUND_MAP.length, 6);
  assert.ok(MOA_ROUND_MAP.every((row) => row.length === 7));
  assert.equal(Array.from(MOA_ROUND_MAP).flatMap((row) => Array.from(row)).filter((cell) => cell === '1').length, 30);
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
