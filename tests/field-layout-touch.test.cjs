const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// 9번 땅따먹기 — 2026-12-20 감수 보완: 가로 레이아웃(화면 밖으로 밀림) · 결과 버튼 sticky · 터치 타깃 44/40px · 방향 전환 dock.
const css = readFileSync(join(__dirname, '../field/style.css'), 'utf8');
const game = readFileSync(join(__dirname, '../field/game.js'), 'utf8');
const html = readFileSync(join(__dirname, '../field/index.html'), 'utf8');

test('9번 가로(짧은 가로): flex 세로 배치로 남는 높이를 경기장에 주고 stick dock 은 가로에서 숨긴다', () => {
  assert.match(css, /@media \(orientation:landscape\)\{\s*\.stick-layout\{display:none\}\s*\}/);
  const block = css.slice(css.indexOf('/* ---- 2026-12-20 클로드 듀엣 감수 보완'));
  assert.match(block, /@media \(orientation:landscape\) and \(max-height:540px\)\{[\s\S]*?\.shell\{display:flex;flex-direction:column;height:100dvh;width:100%;max-width:none;position:relative\}/);
  assert.match(block, /\.arena\{flex:1 1 auto;height:auto;min-height:150px;width:100%\}/);
  assert.match(block, /\.field-story-board\{position:absolute;top:100%/);
  // 예전 고정 높이(calc(100dvh - 78px))가 마지막 규칙으로 남아 있으면 안 된다.
  const lastArena = block.match(/\.arena\{[^}]*\}/g).pop();
  assert.doesNotMatch(lastArena, /calc\(100dvh - 78px\)/);
});

test('9번 결과 패널: 패널이 레이어 안에서 스크롤되고 버튼 줄은 sticky 로 고정된다', () => {
  const block = css.slice(css.indexOf('/* ---- 2026-12-20 클로드 듀엣 감수 보완'));
  assert.match(block, /#result\{grid-template-rows:minmax\(0,1fr\)\}/);
  assert.match(block, /#result \.panel\.results\{max-height:100%;overflow:auto;overscroll-behavior:contain\}/);
  assert.match(block, /\.results \.actions\{position:sticky;bottom:0;z-index:2;margin-top:2px;padding:6px 0 3px;background:#132221\}/);
});

test('9번 터치 타깃: 결과 닫기 44 · 결과 다시 보기 44 · 연습 끝내기 44 · 날씨 44 · 상단 버튼 44 (짧은 가로 40)', () => {
  const block = css.slice(css.indexOf('/* ---- 2026-12-20 클로드 듀엣 감수 보완'));
  assert.match(block, /\.results #dismissResult\{[^}]*width:44px;height:44px/);
  assert.match(block, /\.top-actions button\{min-height:44px/);
  assert.match(block, /\.weather-select select\{min-height:44px/);
  assert.match(block, /#showResult\{min-height:44px/);
  assert.match(block, /#skip\{min-height:44px/);
  const short = block.slice(block.indexOf('@media (orientation:landscape) and (max-height:540px){\n .top-actions button{min-height:40px}'));
  assert.match(short, /\.top-actions button\{min-height:40px\}/);
  assert.match(short, /\.results #dismissResult\{width:40px;height:40px\}/);
  assert.match(short, /#showResult,#skip\{min-height:40px/);
  assert.match(short, /#entry \.weather-select select\{min-height:40px/);
});

test('9번 캐시 버전: style.css 와 game.js 의 ?v= 를 갱신했다', () => {
  assert.match(html, /href="style\.css\?v=field17"/);
  assert.match(html, /src="game\.js\?v=20261220-trail-feedback-layout1"/);
});

function dockHarness(landscape) {
  function el(tag) {
    return { tag, parentElement: null, hidden: false, text: '', attrs: {},
      setAttribute(k, v) { this.attrs[k] = v; }, textContent: '' };
  }
  const arena = el('arena'), dock = el('dock'), joystick = el('joystick'), countdown = el('countdown'), toggle = el('toggle');
  joystick.parentElement = arena;
  arena.insertBefore = (node) => { node.parentElement = arena; };
  dock.append = (node) => { node.parentElement = dock; };
  const $ = id => ({ countdown, joystickDock: dock, stickDockToggle: toggle }[id]);
  const ctx = vm.createContext({
    window: { matchMedia: () => ({ matches: landscape }) },
    dockWanted: true, dock, arena, joystick, dockToggle: toggle, $,
    resetMovement() {}, showHeading() {},
  });
  const src = game.slice(game.indexOf(' function stickDockAllowed()'), game.indexOf(" dockToggle.addEventListener('click'"));
  vm.runInContext(src, ctx);
  return { ctx, arena, dock, joystick, toggle };
}

test('9번 syncStickDock: 세로+dock 켬은 dock 으로, 가로에서는 dock 을 숨기고 경기장 안으로 되돌린다', () => {
  const portrait = dockHarness(false);
  portrait.ctx.syncStickDock();
  assert.equal(portrait.joystick.parentElement, portrait.dock);
  assert.equal(portrait.dock.hidden, false);
  assert.equal(portrait.toggle.attrs['aria-pressed'], 'true');

  // 세로에서 dock 을 켠 채 가로로 돌리면 방향키가 경기장 안으로 돌아오고 dock 은 숨는다.
  const rotated = dockHarness(true);
  rotated.joystick.parentElement = rotated.dock;
  rotated.ctx.syncStickDock();
  assert.equal(rotated.joystick.parentElement, rotated.arena);
  assert.equal(rotated.dock.hidden, true);
  assert.equal(rotated.toggle.attrs['aria-pressed'], 'true', 'dock 설정은 유지한다');
});

test('9번 방향 전환·리사이즈 때 syncStickDock 을 다시 부른다', () => {
  assert.match(game, /const resyncStickDock=\(\)=>\{resetMovement\(\);syncStickDock\(\);\};/);
  assert.match(game, /window\.addEventListener\('orientationchange',resyncStickDock\)/);
  assert.match(game, /window\.addEventListener\('resize',syncStickDock\)/);
  assert.doesNotMatch(game, /window\.addEventListener\('orientationchange',resetMovement\)/);
});
