'use strict';
// 13번 1차 손맛: 기어 안 큰 콤보·연속 MAX 100% 판정 글자·BREAK 흔들림·기어 반동·짧은 진동·롱노트 끝 큰 터짐
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const HF = require('../js/hitfeel.js');
const gameJs = fs.readFileSync(path.join(root, 'js/game.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'hitfeel.css'), 'utf8');

function el() {
  const set = new Set();
  return {
    textContent: '', offsetWidth: 1,
    classList: { add: (...c) => c.forEach(x => set.add(x)), remove: (...c) => c.forEach(x => set.delete(x)), contains: c => set.has(c), toggle: (c, on) => { if (on === undefined) on = !set.has(c); on ? set.add(c) : set.delete(c); return on; } },
    has: c => set.has(c), classes: () => [...set]
  };
}
function rig({ reduced = false } = {}) {
  const nodes = { '#gear-combo': el(), '#judge-popup': el(), '#gear-stage': el() };
  const vib = []; let t = 1000; let red = reduced;
  const hf = HF.create({ $: s => nodes[s] || null, vibrate: p => vib.push(p), reduced: () => red, now: () => t });
  return { hf, nodes, vib, tick: ms => { t += ms; }, setReduced: v => { red = v; } };
}

test('콤보 색 단계: 100콤보마다 흰색 → 하늘 → 보라 → 금', () => {
  assert.deepEqual([0, 99, 100, 199, 200, 299, 300, 5000].map(HF.comboTier), [0, 0, 1, 1, 2, 2, 3, 3]);
});

test('기어 안 큰 콤보: 5콤보부터 보이고, 칠 때마다 튀고, 단계 색이 붙는다', () => {
  const r = rig();
  r.hf.judge(100, 3);
  assert.equal(r.nodes['#gear-combo'].has('show'), false, '4콤보까지는 숨김');
  r.hf.judge(100, 120);
  const g = r.nodes['#gear-combo'];
  assert.equal(g.textContent, '120');
  assert.ok(g.has('show') && g.has('punch') && g.has('tier-1'));
  r.hf.judge(100, 320);
  assert.ok(g.has('tier-3') && !g.has('tier-1'), '단계가 바뀌면 이전 색은 뺌');
  r.hf.syncCombo(324);
  assert.equal(g.textContent, '324', '롱노트 틱으로 오른 콤보도 숫자만 맞춤');
});

test('연속 MAX 100%: 10·30·60번째부터 판정 글자 빛이 진해지고, 다른 판정이 나오면 처음부터', () => {
  const r = rig(); const p = r.nodes['#judge-popup'];
  for (let i = 1; i <= 9; i++) r.hf.judge(100, i);
  assert.equal(p.classes().some(c => c.startsWith('streak-')), false);
  r.hf.judge(100, 10); assert.ok(p.has('streak-1'));
  for (let i = 11; i <= 30; i++) r.hf.judge(100, i);
  assert.ok(p.has('streak-2') && !p.has('streak-1'));
  for (let i = 31; i <= 60; i++) r.hf.judge(100, i);
  assert.ok(p.has('streak-3'));
  assert.equal(r.hf.state().streak, 60);
  r.hf.judge(90, 61);
  assert.equal(r.hf.state().streak, 0);
  assert.equal(p.classes().some(c => c.startsWith('streak-')), false);
});

test('BREAK: 판정 글자가 짧게 흔들리고 큰 콤보는 숨는다 (진동은 기존 BREAK 진동 그대로)', () => {
  const r = rig();
  r.hf.judge(100, 40);
  r.hf.judge(0, 0);
  assert.ok(r.nodes['#judge-popup'].has('is-shake'));
  assert.equal(r.nodes['#gear-combo'].has('show'), false);
  assert.deepEqual(r.vib, [8], 'BREAK 진동은 game.js가 이미 60ms로 냄');
});

test('짧은 진동: MAX 100%에만 8ms, 그보다 낮은 판정은 진동 없음', () => {
  const r = rig();
  r.hf.judge(100, 1); r.hf.judge(90, 2); r.hf.judge(60, 3);
  assert.deepEqual(r.vib, [8]);
});

test('롱노트·SIDE를 끝까지 잡으면 기어가 크게 눌렸다 튀고 톡톡 진동, 너무 잦으면 반동은 한 번만', () => {
  const r = rig(); const s = r.nodes['#gear-stage'];
  r.hf.holdEnd();
  assert.ok(s.has('bump-strong'));
  assert.deepEqual(r.vib.at(-1), [12, 40, 12]);
  s.classList.remove('bump-strong');
  r.tick(50); r.hf.holdEnd();
  assert.equal(s.has('bump-strong'), false, '110ms 안의 두 번째 반동은 생략');
  r.tick(80); r.hf.side();
  assert.ok(s.has('bump'), 'SIDE를 치면 작은 반동');
});

test('움직임 줄이기: 반동·흔들림·튀기기는 끄고, 숫자와 진동은 그대로', () => {
  const r = rig({ reduced: true });
  r.hf.judge(100, 50); r.hf.judge(0, 0); r.hf.holdEnd(); r.hf.side();
  assert.equal(r.nodes['#gear-combo'].has('punch'), false);
  assert.equal(r.nodes['#judge-popup'].has('is-shake'), false);
  assert.equal(r.nodes['#gear-stage'].has('bump-strong') || r.nodes['#gear-stage'].has('bump'), false);
  assert.equal(r.vib.length, 2);
});

test('새 판 시작: 연속 기록과 큰 콤보를 지운다', () => {
  const r = rig();
  for (let i = 1; i <= 12; i++) r.hf.judge(100, i);
  r.hf.reset();
  assert.equal(r.hf.state().streak, 0);
  assert.equal(r.nodes['#gear-combo'].has('show'), false);
  assert.equal(r.nodes['#gear-combo'].textContent, '0');
});

test('게임 연결: 판정 뒤·롱노트/SIDE 성공 뗌·새 판 시작에서 부르고, 판정·점수는 그대로', () => {
  assert.match(gameJs, /var HITFEEL = /);
  const aj = gameJs.slice(gameJs.indexOf('  function applyJudge('), gameJs.indexOf('  function showJudgePopup('));
  assert.ok(aj.indexOf('HITFEEL.judge(value, play.combo)') > aj.indexOf('popCombo(isBreak)'), '판정 글자를 그린 다음에 강화');
  const rl = gameJs.slice(gameJs.indexOf('  function releaseLane('), gameJs.indexOf('  function pressSide('));
  assert.match(rl, /applyJudge\(it\.headVal, 0, \{ silent: true \}\);\s*finishHoldFx\('lane', lane, it\.headVal\);/);
  const rs = gameJs.slice(gameJs.indexOf('  function releaseSide('), gameJs.indexOf('  function addHitEffect('));
  assert.match(rs, /applyJudge\(it\.headVal, 0, \{ silent: true \}\);[^\n]*\n?\s*finishHoldFx\('side', side, it\.headVal\);/);
  const ps = gameJs.slice(gameJs.indexOf('  function pressSide('), gameJs.indexOf('  function releaseSide('));
  assert.match(ps, /HITFEEL\.side\(\)/);
  assert.match(gameJs, /function finishHoldFx\(kind, laneOrSide, val\)/);
  assert.match(gameJs, /HITFEEL\.reset\(\)/);
  assert.match(gameJs, /HITFEEL\.syncCombo\(play\.combo\)/);
  assert.match(gameJs, /vibrate: function \(p\) \{ if \(settings\.haptic && navigator\.vibrate\)/);
  // 판정 값 그대로
  assert.match(gameJs, /var JUDGE_VALUES = \[100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 1\];/);
  assert.match(gameJs, /var JUDGE_THRESH = \[0\.0416, 0\.055, 0\.068, 0\.081, 0\.094, 0\.108, 0\.122, 0\.136, 0\.152, 0\.170, 0\.190\];/);
});

test('화면 연결: 기어 안 콤보 칸, hitfeel.js는 game.js보다 먼저, 화면 전체 번쩍임 없음', () => {
  assert.match(html, /<div class="gear-overlay" aria-hidden="true">\s*<div id="gear-combo" class="gear-combo num">0<\/div>/);
  const a = html.indexOf('js/hitfeel.js'), b = html.indexOf('js/game.js');
  assert.ok(a > 0 && b > a);
  assert.match(html, /<link rel="stylesheet" href="hitfeel\.css\?v=[a-z0-9]+">/);
  assert.match(css, /\.gear-combo\{[^}]*pointer-events:none/);
  assert.match(css, /body\.reduce-motion \.gear-stage\.bump/);
  const bumps = css.match(/@keyframes gearBump(Strong)?\{[^\n]*\}/g).join('');
  assert.doesNotMatch(bumps, /scale|translateX/, '반동은 세로로만 움직여 레인 터치 위치가 흔들리지 않음');
  assert.doesNotMatch(css, /position:fixed[^}]*background:#fff/i, '화면 전체를 하얗게 덮는 번쩍임 없음');
});
