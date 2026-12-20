const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// 14번 서광 붕어빵 타이쿤 (2026-12-20, 네온 1차 → 피클 보완·비공개 테스트 배포) 정적 회귀 검사.
const dir = join(__dirname, '../bungeoppang');
const html = readFileSync(join(dir, 'index.html'), 'utf8');
const css = readFileSync(join(dir, 'style.css'), 'utf8');
const audioJs = readFileSync(join(dir, 'js/audio.js'), 'utf8');
const gameJs = readFileSync(join(dir, 'js/game.js'), 'utf8');

test('14번 파일 구조: 4파일이 있고 index.html이 순서대로 불러온다', () => {
  for (const f of ['index.html', 'style.css', 'js/audio.js', 'js/game.js', 'README.md']) {
    assert.ok(existsSync(join(dir, f)), f + ' 없음');
  }
  assert.match(html, /<link rel="stylesheet" href="style\.css">/);
  const ai = html.indexOf('<script src="js/audio.js"></script>');
  const gi = html.indexOf('<script src="js/game.js"></script>');
  assert.ok(ai > 0 && gi > ai, 'audio.js → game.js 순서로 로드');
});

test('14번 비공개 테스트 규칙: noindex, 오락실 공통 모듈, ../arcade/ 복귀 링크, 외부 CDN 없음', () => {
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, /<html lang="ko">/);
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/arcade\/arcade-touch\.css">/);
  assert.match(html, /<script src="\.\.\/arcade\/arcade-touch\.js"><\/script>/);
  assert.ok((html.match(/href="\.\.\/arcade\/"/g) || []).length >= 3, '타이틀·최종·기록 화면에 오락실 복귀 링크');
  for (const src of [html, css, audioJs, gameJs]) {
    assert.doesNotMatch(src, /https?:\/\/(?!www\.w3\.org)|@import|cdn\./i, '외부 CDN·폰트·이미지 금지');
  }
});

test('14번 CSS: 터치 44px, 세로 1열·가로 2단·3×2 틀, 동작 줄이기', () => {
  assert.match(css, /--touch-min:\s*44px/);
  assert.match(css, /\.mold-grid--2x2\s*\{\s*grid-template-columns:\s*repeat\(2,/);
  assert.match(css, /\.mold-grid--3x2\s*\{\s*grid-template-columns:\s*repeat\(3,/);
  assert.match(css, /@media \(orientation:\s*landscape\) and \(min-width:\s*640px\)\s*\{[\s\S]*?\.play-grid\s*\{[\s\S]*?grid-template-columns:/);
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /@media \(max-height:\s*680px\) and \(orientation:\s*portrait\)/);
});

test('14번 game.js: 저장 키·테스트 훅·콘솔 오류 없는 문법', () => {
  assert.match(gameJs, /const STORAGE_KEY = 'seogwang_bungeoppang_v1';/);
  for (const api of ['getState', 'tick', 'tapMold', 'serveCustomer', 'finishDayNow', 'openScreen']) {
    assert.match(gameJs, new RegExp(api + ':'), 'BUNGEO_APP.' + api);
  }
  assert.match(gameJs, /global\.BUNGEO_APP = \{/);
  assert.match(gameJs, /defaultStore\(\)[\s\S]*records:\s*\{\s*tenDay:\s*\[\],\s*endless:\s*\[\]\s*\}/);
  assert.doesNotThrow(() => new vm.Script(audioJs, { filename: 'bungeoppang/js/audio.js' }));
  assert.doesNotThrow(() => new vm.Script(gameJs, { filename: 'bungeoppang/js/game.js' }));
});

test('14번 game.js가 호출하는 BungeoAudio API가 모두 audio.js에 공개돼 있다', () => {
  const exportBlock = audioJs.slice(audioJs.indexOf('global.BungeoAudio = {'));
  const exported = new Set([...exportBlock.matchAll(/([a-zA-Z0-9_]+):\s*[a-zA-Z0-9_]+/g)].map(m => m[1]));
  const used = new Set([...gameJs.matchAll(/Audio\.([a-zA-Z0-9_]+)\(/g)].map(m => m[1]));
  assert.ok(used.size >= 15, '효과음 호출 ' + used.size + '종');
  for (const name of used) {
    assert.ok(exported.has(name), 'BungeoAudio.' + name + ' 누락');
  }
  assert.match(audioJs, /document\.addEventListener\('visibilitychange', handleVisibilityChange\)/);
});

test('14번 밸런스: 1일차 목표 매출이 실제 도달 가능한 6,000원이고 하루마다 오른다', () => {
  const src = gameJs.match(/function getDayGoal\(day\)\s*\{[\s\S]*?\n  \}/);
  assert.ok(src, 'getDayGoal 없음');
  const ctx = vm.createContext({});
  vm.runInContext(src[0] + '; globalThis.__goal = getDayGoal;', ctx);
  assert.equal(ctx.__goal(1), 6000);
  assert.equal(ctx.__goal(2), 8500);
  assert.equal(ctx.__goal(10), 28500);
  for (let d = 2; d <= 10; d++) assert.ok(ctx.__goal(d) > ctx.__goal(d - 1));
});

test('14번 토스트는 최대 3개만 유지해 틀을 가리지 않는다', () => {
  assert.match(gameJs, /while \(dom\.toastLayer\.children\.length >= 3\)\s*\{\s*dom\.toastLayer\.removeChild\(dom\.toastLayer\.firstChild\);\s*\}/);
});
