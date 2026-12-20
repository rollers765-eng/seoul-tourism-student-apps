const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// 11번 서광비트 — 2026-12-20 감수 보완: FEVER 배너 비겹침(좁은 세로·짧은 가로) · 상단 바 버튼 클릭 뒤 blur.
const html = readFileSync(join(__dirname, '../beat/index.html'), 'utf8');

test('11번 FEVER 배너: 좁은 세로는 COMBO·MISS 줄 아래로, 짧은 가로는 MISS 오른쪽 남는 자리에 붙는다', () => {
  const block = html.slice(html.indexOf('2026-12-20 감수 보완: FEVER 배너'));
  assert.match(block, /\.beat-fever-tag\{white-space:nowrap\}/);
  assert.match(block, /@media \(orientation:portrait\) and \(max-width:430px\)\{\s*#beat-app:not\(\.beat-force-landscape\) \.beat-fever-tag\{top:calc\(124px \+ env\(safe-area-inset-top,0px\)\);max-width:calc\(100% - 20px\)\}\s*\}/);
  assert.match(block, /@media \(orientation:landscape\) and \(max-height:520px\)\{\s*#beat-app:not\(\.beat-force-portrait\) \.beat-fever-tag\{left:auto;right:8px;transform:none\}/);
  assert.match(block, /\.beat-fever-tag\.beat-on\{transform:none\}/);
});

test('11번 FEVER 문구: 짧은 가로에서는 짧은 문구(★ FEVER ★)를 쓰고 화면 회전 때도 맞춘다', () => {
  assert.match(html, /function feverLabel\(\)\{\s*try\{return matchMedia\('\(orientation:landscape\) and \(max-height:520px\)'\)\.matches\?'★ FEVER ★':'★ FEVER 열정 폭발 ★';\}catch\{return '★ FEVER 열정 폭발 ★';\}\s*\}/);
  assert.match(html, /if\(game\.fever\)\{feverTag\.textContent=feverLabel\(\);/);
  assert.match(html, /const fLabel=feverLabel\(\);\s*if\(c\.feverLabel!==fLabel\)\{c\.feverLabel=fLabel;\$\('beat-fever-tag'\)\.textContent=fLabel\}/);
  const fnSrc = html.slice(html.indexOf('function feverLabel()'), html.indexOf('function updateHud('));
  for (const [landscape, expected] of [[true, '★ FEVER ★'], [false, '★ FEVER 열정 폭발 ★']]) {
    const ctx = vm.createContext({ matchMedia: () => ({ matches: landscape }) });
    vm.runInContext(fnSrc, ctx);
    assert.equal(ctx.feverLabel(), expected);
  }
});

test('11번 상단 바 버튼 클릭 뒤 포커스를 빼서 게임 키 입력이 막히지 않게 한다', () => {
  const fsHandler = html.slice(html.indexOf("fs.addEventListener('click',async()=>{"), html.indexOf("toggle.addEventListener('click',()=>{"));
  assert.match(fsHandler, /finally\{fsBusy=false;syncFull\(\);fitViewport\(\);fs\.blur\(\);\}/);
  const arcade = html.slice(html.indexOf("if(arcadeLink)arcadeLink.addEventListener('click'"), html.indexOf("document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!rail.contains(e.target))closeTopMenu()})"));
  assert.match(arcade, /openPause\(\);\s*status\('일시정지했어요 · 다시 누르면 오락실로 나가요\.'\);\s*\}\s*arcadeLink\.blur\(\);/);
  assert.match(html, /if\(rail\.contains\(document\.activeElement\)&&document\.activeElement\.blur\)document\.activeElement\.blur\(\);/);
  assert.match(html, /if\(!menu\.hidden\)\{closeTopMenu\(\);toggle\.blur\(\);return;\}/);
  assert.match(html, /if\(ui\.screen==='play'&&game\.active\)toggle\.blur\(\);else toggle\.focus\(\);return;/);
});
