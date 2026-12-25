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
  const nodes = { '#gear-combo': el(), '#judge-popup': el(), '#gear-stage': el(), '#gear-sweep': el(), '#side-bolt-L': el(), '#side-bolt-R': el(), '#gem-intro': el(), '#result-rank': el(), '#res-celebrate': el(), '#res-celebrate-text': el(), body: el() };
  const vib = []; let t = 1000; let red = reduced;
  const hf = HF.create({ $: s => nodes[s] || null, body: () => nodes.body, vibrate: p => vib.push(p), reduced: () => red, now: () => t });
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
  assert.match(ps, /HITFEEL\.side\(side\)/);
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

// ---------------- 2차 화려함 ----------------
const vm = require('node:vm');

test('FEVER 단계별 기어 변신: ×2~×5마다 기어 옷이 바뀌고, ×5에서는 배경 색도 진해진다', () => {
  const r = rig(); const g = r.nodes['#gear-stage'];
  r.hf.fever(1); assert.equal(g.classes().some(c => c.startsWith('fever-')), false);
  r.hf.fever(3); assert.ok(g.has('fever-3') && !g.has('fever-2'));
  assert.equal(r.nodes.body.has('gem-fever-5'), false);
  r.hf.fever(5); assert.ok(g.has('fever-5') && !g.has('fever-3'));
  assert.ok(r.nodes.body.has('gem-fever-5'));
  r.hf.fever(1); assert.equal(g.classes().some(c => c.startsWith('fever-')), false);
  assert.equal(r.nodes.body.has('gem-fever-5'), false, 'BREAK로 FEVER가 풀리면 원래대로');
});

test('100콤보마다 빛 띠가 기어를 가로지르고, 1000콤보 단위는 금빛 띠', () => {
  const r = rig(); const sw = r.nodes['#gear-sweep'];
  r.hf.judge(100, 98); assert.equal(sw.has('go'), false);
  r.hf.judge(100, 102); assert.ok(sw.has('go') && !sw.has('gold'), 'FEVER로 콤보가 몇 칸씩 뛰어도 100을 넘으면');
  sw.classList.remove('go');
  r.hf.syncCombo(150); assert.equal(sw.has('go'), false);
  r.hf.syncCombo(200); assert.ok(sw.has('go'), '롱노트 틱으로 넘어도');
  sw.classList.remove('go');
  r.hf.judge(100, 998); r.hf.judge(100, 1003); assert.ok(sw.has('go') && sw.has('gold'));
  sw.classList.remove('go', 'gold');
  r.hf.judge(0, 0); r.hf.judge(100, 5); assert.equal(sw.has('go'), false, 'BREAK 뒤 처음부터 셈');
  const q = rig({ reduced: true });
  q.hf.judge(100, 99); q.hf.judge(100, 101);
  assert.equal(q.nodes['#gear-sweep'].has('go'), false, '움직임 줄이기에서는 빛 띠 없음');
});

test('SIDE 번개: 친 쪽 기둥에만 번개가 치고, 움직임 줄이기에서는 없음', () => {
  const r = rig();
  r.hf.side('L');
  assert.ok(r.nodes['#side-bolt-L'].has('zap'));
  assert.equal(r.nodes['#side-bolt-R'].has('zap'), false);
  r.tick(200); r.hf.side('R');
  assert.ok(r.nodes['#side-bolt-R'].has('zap'));
  const q = rig({ reduced: true }); q.hf.side('L');
  assert.equal(q.nodes['#side-bolt-L'].has('zap'), false);
});

function impactRun(shape) {
  const js = gameJs;
  const sec = (a, b) => { const i = js.indexOf(a), j = js.indexOf(b, i + 1); assert.ok(i >= 0 && j > i, a); return js.slice(i, j); };
  const stars = [], fills = [];
  const grad = () => ({ addColorStop() {} });
  const gctx = { createLinearGradient: grad, createRadialGradient: grad, save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillRect() {}, arc() {},
    set fillStyle(v) { fills.push(v); }, get fillStyle() { return fills.at(-1); } };
  const ctx = { gctx, effects: [], LANE_COLORS: Array(5).fill('#ff4477'), play: { combo: 0, lights: {}, lanes: [[], [], [], [], []], sides: [] }, performance: { now: () => 1000 },
    drawStar: (c, x, y, spikes) => stars.push(spikes), hexToRgba: x => x, settings: shape ? { hitShape: shape } : undefined };
  vm.runInNewContext(sec('  function addHitEffect(', '  /* ---------------- 프레임 업데이트') + sec('  var SPARK_LIMIT', '  function fillHead('), ctx);
  ctx.addHitEffect('tap', 2, 100, 0);
  ctx.drawImpacts(1.05, 360, 460, 5, false);
  return { stars, fills: fills.filter(f => typeof f === 'string') };
}

test('터짐 모양 고르기: 보석(기본)·불꽃·별, 고르지 않으면 지금 모양 그대로', () => {
  const none = impactRun(undefined), gem = impactRun('gem'), star = impactRun('star'), fire = impactRun('fire'), odd = impactRun('rocket');
  assert.deepEqual(none, gem, '설정이 없어도 기본은 보석');
  assert.deepEqual(odd, gem, '모르는 값은 보석으로');
  assert.ok(star.stars.length > gem.stars.length && star.stars.every(n => n === 5), '별: 모든 입자가 다섯 갈래 별');
  assert.equal(fire.stars.length, 0, '불꽃: 별 없이 불똥 줄기');
  assert.ok(fire.fills.includes('#ff6a3d'));
  assert.match(gameJs, /hitShape: 'gem'/);
  assert.match(html, /<select id="set-hitshape"[^>]*>\s*<option value="gem">보석<\/option>\s*<option value="fire">불꽃<\/option>\s*<option value="star">별<\/option>\s*<\/select>/);
  assert.match(gameJs, /\$\('#set-hitshape'\)/);
});

test('2차 연결: FEVER가 바뀔 때 기어 옷을 맞추고, 화면 칸과 배경 대비 규칙이 있다', () => {
  const af = gameJs.slice(gameJs.indexOf('  function applyFeverVisual('), gameJs.indexOf('  function vibrate('));
  assert.match(af, /HITFEEL\.fever\(lv\)/);
  assert.match(html, /<div id="gear-sweep" class="gear-sweep"><\/div>/);
  assert.match(html, /<div id="side-bolt-L" class="side-bolt left"><\/div>\s*<div id="side-bolt-R" class="side-bolt right"><\/div>/);
  for (const n of [2, 3, 4, 5]) assert.match(css, new RegExp('#bga-canvas ~ \\.play-stage #gear-stage\\.fever-' + n));
  assert.doesNotMatch(css, /#bga-canvas\{filter/, '화면만 한 배경에 매번 색 거르개를 걸지 않는다');
  assert.match(css, /#bga-canvas ~ \.play-stage \.judge-popup\.v100\.streak-1/, '배경 영상이 켜져도 연속 판정 빛이 보이게');
  assert.match(css, /body\.reduce-motion \.gear-sweep/);
  assert.match(css, /body\.reduce-motion \.side-bolt/);
});

// ---------------- 3차 마무리 ----------------

test('곡 시작 READY → GO: 음악이 시작된 순간 화면에만 한 번 뜨고, 움직임 줄이기에서는 생략', () => {
  const r = rig(); r.hf.intro();
  assert.ok(r.nodes['#gem-intro'].has('run'));
  const q = rig({ reduced: true }); q.hf.intro();
  assert.equal(q.nodes['#gem-intro'].has('run'), false);
});

test('결과 화면: 등급 도장이 쾅 찍히고, FULL COMBO·ALL MAX면 축하 띠', () => {
  const r = rig(); const rk = r.nodes['#result-rank'], cel = r.nodes['#res-celebrate'], txt = r.nodes['#res-celebrate-text'];
  r.hf.result({ rank: 'A', fc: false, pp: false });
  assert.ok(rk.has('stamp'));
  assert.equal(cel.has('show'), false, '콤보가 끊긴 판은 축하 없음');
  r.hf.result({ rank: 'S', fc: true, pp: false });
  assert.ok(cel.has('show') && cel.has('fc') && !cel.has('pp'));
  assert.equal(txt.textContent, 'FULL COMBO!');
  r.hf.result({ rank: 'S', fc: true, pp: true });
  assert.ok(cel.has('pp') && !cel.has('fc'));
  assert.equal(txt.textContent, 'ALL MAX 100%!');
  r.hf.result({ rank: 'B', fc: false, pp: false });
  assert.equal(cel.has('show'), false, '다음 판 결과에서는 지움');
  const q = rig({ reduced: true }); q.hf.result({ rank: 'S', fc: true, pp: false });
  assert.equal(q.nodes['#result-rank'].has('stamp'), false, '움직임 줄이기: 도장 애니메이션 없음');
  assert.ok(q.nodes['#res-celebrate'].has('show'), '축하 글자는 보임');
});

test('3차 연결: 재생이 실제로 시작된 뒤 READY→GO, 결과 계산·저장 뒤에 도장, 음악 시각·결과 값은 그대로', () => {
  const sp = gameJs.slice(gameJs.indexOf('  function startPlay('), gameJs.indexOf('  function stopTransport('));
  assert.match(sp, /startingPlay\.startWall = performance\.now\(\);\s*if \(typeof HITFEEL !== 'undefined' && HITFEEL\) HITFEEL\.intro\(\);/);
  assert.match(sp, /transport\.play\(0\)/, '음악 시작 시각은 그대로');
  const fs2 = gameJs.slice(gameJs.indexOf('  function finishSong('), gameJs.indexOf('  /* ---------------- 키보드 / 포인터'));
  assert.ok(fs2.indexOf("HITFEEL.result({ rank: rank, fc: fc && !missed, pp: pp })") > fs2.indexOf("showScreen('result')"));
  assert.match(fs2, /var pp = \(play\.breaks === 0 && play\.sum === total \* 100\);/);
  assert.match(fs2, /var fc = \(play\.breaks === 0 && play\.judged === total && total > 0\);/);
  assert.match(html, /<div id="gem-intro" class="gem-intro"><span class="r">READY<\/span><span class="g">GO!<\/span><\/div>/);
  assert.match(html, /<div id="res-celebrate" class="res-celebrate" aria-live="polite"><strong id="res-celebrate-text"><\/strong>/);
  assert.match(css, /\.gem-intro\{[^}]*pointer-events:none/);
  assert.match(css, /\.res-rank\.stamp\{/);
  assert.match(css, /body\.reduce-motion \.res-celebrate i/);
});
