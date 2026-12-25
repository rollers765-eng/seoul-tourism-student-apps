const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// 12번 ez2서광비트 — 2026-12-20 감수 보완: 페달 첫 MISS 안내를 레인 위(스카이 띠)로 이동 · 짧은 가로 「공유 기록 다시 저장」 40px.
const app = readFileSync(join(__dirname, '../ez2-g/app.js'), 'utf8');
const css = readFileSync(join(__dirname, '../ez2-g/style.css'), 'utf8');
const html = readFileSync(join(__dirname, '../ez2-g/index.html'), 'utf8');

const start = app.indexOf('function hideMessage()');
const end = app.indexOf('function read(key)');
assert.ok(start >= 0 && end > start);
const code = app.slice(start, end);

function harness({ stageHidden = false, msgHidden = false, laneTop = 245, board = { left: 4, width: 382 }, innerWidth = 390, innerHeight = 844 } = {}) {
  const msg = { hidden: msgHidden, textContent: '', style: { top: '', bottom: '', left: '', maxWidth: '' } };
  const lane = { getBoundingClientRect: () => ({ top: laneTop }) };
  const boardEl = { getBoundingClientRect: () => ({ left: board.left, width: board.width }) };
  const stage = { hidden: stageHidden };
  const $ = id => ({ message: msg, lane, stage, board: boardEl }[id]);
  const timers = [];
  const ctx = vm.createContext({ $, innerWidth, innerHeight, clearTimeout() {}, setTimeout: (fn, ms) => { timers.push([fn, ms]); return timers.length; }, timeout: 0 });
  vm.runInContext(code, ctx);
  return { ctx, msg, timers };
}

test('12번 페달 안내 토스트: 레인 바로 위(스카이 띠)에 붙여 노트가 들어오는 레인과 판정 시야를 가리지 않는다', () => {
  const h = harness();
  h.ctx.warn('🦶 페달 노트는 맨 오른쪽 페달 패드(키보드 R SHIFT)로 밟아요. 어려우면 곡 선택에서 페달을 끌 수 있어요.');
  assert.equal(h.msg.hidden, false);
  assert.equal(h.msg.style.top, 'auto');
  // bottom = innerHeight - laneTop + 6 = 844 - 245 + 6 = 605 → 토스트 아랫변이 레인 상단(245)보다 6px 위(239).
  assert.equal(h.msg.style.bottom, '605px');
  assert.equal(844 - parseInt(h.msg.style.bottom, 10), 239);
  assert.ok(844 - parseInt(h.msg.style.bottom, 10) < 245);
  assert.equal(h.timers.length, 1);
  assert.equal(h.timers[0][1], 4500);
  // 세로(경기장이 화면 폭 전체)에서는 가로 위치를 바꾸지 않는다.
  assert.equal(h.msg.style.left, '');
  h.timers[0][0]();
  assert.equal(h.msg.hidden, true);
  assert.equal(h.msg.style.bottom, '', '숨길 때 인라인 위치를 되돌린다');
  assert.equal(h.msg.style.top, '');
});

test('12번 페달 안내 토스트: 짧은 가로에서는 레인 보드 폭 안에서 가운데 정렬해 옆 정보 패널·상단 버튼을 덮지 않는다', () => {
  const h = harness({ laneTop: 90, board: { left: 17, width: 467 }, innerWidth: 667, innerHeight: 375 });
  h.ctx.warn('페달 안내');
  assert.equal(h.msg.style.bottom, (375 - 90 + 6) + 'px');
  assert.equal(h.msg.style.left, (17 + 467 / 2) + 'px');
  assert.equal(h.msg.style.maxWidth, '453px');
  assert.equal(h.msg.style.top, 'auto');
});

test('12번 스테이지 밖(홈·선택·결과)에서는 기존 하단 안내 위치를 그대로 쓴다', () => {
  const h = harness({ stageHidden: true });
  h.msg.style.top = 'auto'; h.msg.style.bottom = '100px'; h.msg.style.left = '10px'; h.msg.style.maxWidth = '50px';
  h.ctx.warn('안내');
  assert.equal(h.msg.style.top, '');
  assert.equal(h.msg.style.bottom, '');
  assert.equal(h.msg.style.left, '');
  assert.equal(h.msg.style.maxWidth, '');
});

test('12번 스타일: 플레이 중 안내는 글자·여백을 줄이고, 짧은 가로 결과의 「공유 기록 다시 저장」은 40px', () => {
  assert.match(css, /#stage:not\(\[hidden\]\) ~ #message \{[\s\S]*?font-size: 0\.82rem;[\s\S]*?line-height: 1\.35;[\s\S]*?padding: 0\.6em 0\.8em;[\s\S]*?\}/);
  assert.match(html, /#result #sharedRetry\{min-height:40px !important;margin-bottom:2px\}/);
  assert.doesNotMatch(html, /#result #sharedRetry\{min-height:36px/);
});

test('12번 캐시 버전: style.css, projection.js, app.js의 ?v= 를 갱신했다', () => {
  assert.match(html, /href="style\.css\?v=bt-preset1-toast1"/);
  assert.match(html, /src="projection\.js\?v=astra1225"/);
  assert.match(html, /src="app\.js\?v=astra1225"/);
});
