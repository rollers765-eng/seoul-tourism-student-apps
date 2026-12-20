const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync, statSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// 14번 서광 붕어빵 타이쿤 (2026-12-20 1차 네온 제작 → 2026-12-21 피클 2차: 자체 일러스트 20종 + GPT-6.3 Astra 전면 리뉴얼)
// 정적 회귀 검사. 실제 플레이는 브라우저 검증 스크립트로 확인한다.
const dir = join(__dirname, '../bungeoppang');
const html = readFileSync(join(dir, 'index.html'), 'utf8');
const css = readFileSync(join(dir, 'style.css'), 'utf8');
const audioJs = readFileSync(join(dir, 'js/audio.js'), 'utf8');
const gameJs = readFileSync(join(dir, 'js/game.js'), 'utf8');
const readme = readFileSync(join(dir, 'README.md'), 'utf8');

const ASSETS = [
  'bg-alley.png', 'grill-base.png', 'tray-warmer.png', 'trash-bin.png', 'bungeo-icon.png', 'tool-batter.png',
  'mold-empty.png', 'mold-batter.png', 'mold-filling.png', 'mold-golden.png', 'mold-burnt.png',
  'ing-redbean.png', 'ing-custard.png', 'ing-sweetpotato.png', 'ing-pizza.png',
  'customer-1.png', 'customer-2.png', 'customer-3.png', 'customer-4.png', 'customer-5.png'
];

test('14번 파일 구조: 4파일+README+자체 에셋 20종이 있고 index.html이 순서대로 불러온다', () => {
  for (const f of ['index.html', 'style.css', 'js/audio.js', 'js/game.js', 'README.md']) {
    assert.ok(existsSync(join(dir, f)), f + ' 없음');
  }
  assert.match(html, /<link rel="stylesheet" href="style\.css">/);
  const ai = html.indexOf('<script src="js/audio.js"></script>');
  const gi = html.indexOf('<script src="js/game.js"></script>');
  assert.ok(ai > 0 && gi > ai, 'audio.js → game.js 순서로 로드');
  for (const name of ASSETS) {
    const p = join(dir, 'assets', name);
    assert.ok(existsSync(p), 'assets/' + name + ' 없음');
    assert.ok(statSync(p).size > 20 * 1024, 'assets/' + name + ' 용량 비정상');
    const sig = readFileSync(p).subarray(0, 4);
    assert.deepEqual([...sig], [0x89, 0x50, 0x4e, 0x47], 'assets/' + name + ' PNG 시그니처 아님');
  }
  // 코드가 참조하는 assets/*.png 는 모두 실존해야 한다 (손님 이미지는 템플릿으로 생성)
  const refs = new Set([...(html + css + gameJs).matchAll(/assets\/([a-zA-Z0-9_-]+\.png)/g)].map(m => m[1]));
  for (const r of refs) assert.ok(ASSETS.includes(r), '등록되지 않은 에셋 참조: ' + r);
  assert.match(gameJs, /assets\/customer-\$\{c\.person\+1\}\.png/, '손님 5종(customer-1~5) 템플릿 참조');
});

test('14번 비공개 테스트 규칙: noindex, 오락실 공통 모듈, ../arcade/ 복귀 링크 3곳 이상, 외부 CDN 없음, 원작 문구 없음', () => {
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, /<html lang="ko">/);
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/arcade\/arcade-touch\.css">/);
  assert.match(html, /<script src="\.\.\/arcade\/arcade-touch\.js"><\/script>/);
  assert.ok((html.match(/href="\.\.\/arcade\/"/g) || []).length >= 3, '타이틀·최종·기록 화면에 오락실 복귀 링크');
  for (const src of [html, css, audioJs, gameJs]) {
    assert.doesNotMatch(src, /https?:\/\/(?!www\.w3\.org)|@import|cdn\./i, '외부 CDN·폰트·이미지 금지');
    assert.doesNotMatch(src, /onionmania/i, '원작(라이선스 없는) 코드·에셋 참조 금지');
  }
});

test('14번 CSS: 터치 44px, 세로 1열·가로 2단·2×2/3×2 틀, 동작 줄이기, 작은 화면 미디어쿼리', () => {
  assert.match(css, /--touch-min:\s*44px/);
  assert.match(css, /button,a\{[^}]*min-width:var\(--touch-min\)[^}]*min-height:var\(--touch-min\)/);
  assert.match(css, /\.mold-grid--2x2\s*\{\s*grid-template-columns:\s*repeat\(2,/);
  assert.match(css, /\.mold-grid--3x2\s*\{\s*grid-template-columns:\s*repeat\(3,/);
  assert.match(css, /@media \(orientation:\s*landscape\) and \(min-width:\s*640px\)\s*\{[\s\S]*?\.play-grid\s*\{\s*grid-template-columns:/);
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /@media \(max-height:\s*680px\) and \(orientation:\s*portrait\)/);
  // [hidden] 규칙이 있어야 화면 전환이 확실하다
  assert.match(css, /\[hidden\]\{display:none!important\}/);
  // 1차 버전에서 기기 호환 문제가 있던 폰트 글자(〰) 김 표현을 쓰지 않는다
  assert.ok(!css.includes('\u3030'), '김 표현은 CSS 도형으로');
});

test('14번 index.html: 화면 구성과 주요 조작 요소가 모두 있다', () => {
  for (const id of ['title', 'play', 'panel', 'continue', 'day', 'timer', 'goal', 'combo', 'queue', 'tray', 'molds', 'tools', 'toastLayer', 'content', 'finalLink', 'recordLink']) {
    assert.match(html, new RegExp('id="' + id + '"'), '#' + id);
  }
  assert.match(html, /<section id="play" hidden>/);
  for (const act of ['start', 'continue', 'endless', 'records', 'shop', 'settings', 'pause', 'trash']) {
    assert.match(html, new RegExp('data-action="' + act + '"'), 'data-action=' + act);
  }
  assert.match(html, /<button data-action="pause" aria-label="일시정지 및 설정">/);
  assert.match(html, /<button data-action="trash" aria-label="가장 오래된 빵 버리기">/);
});

test('14번 game.js: 저장 키·테스트 훅·문법·토스트 3개 제한', () => {
  assert.match(gameJs, /const STORAGE_KEY = 'seogwang_bungeoppang_v1';/);
  for (const api of ['getState', 'tick', 'tapMold', 'serveCustomer', 'finishDayNow', 'openScreen']) {
    assert.match(gameJs, new RegExp(api + '[:(]'), 'BUNGEO_APP.' + api);
  }
  assert.match(gameJs, /global\.BUNGEO_APP = \{/);
  assert.match(gameJs, /records:\s*\{\s*tenDay:\s*\[\],\s*endless:\s*\[\]\s*\}/);
  assert.match(gameJs, /while \(dom\.toastLayer\.children\.length >= 3\) \{ dom\.toastLayer\.removeChild\(dom\.toastLayer\.firstChild\); \}/);
  assert.match(gameJs, /localStorage\.getItem\(STORAGE_KEY\)/);
  assert.match(gameJs, /getDayGoal/);
  assert.doesNotThrow(() => new vm.Script(audioJs, { filename: 'bungeoppang/js/audio.js' }));
  assert.doesNotThrow(() => new vm.Script(gameJs, { filename: 'bungeoppang/js/game.js' }));
});

test('14번 밸런스: 1일차 6,000원·하루 +2,500원(10일 28,500원), 하루 길이 60초부터 최대 90초, 기존 상점 가격', () => {
  const goalSrc = gameJs.match(/function getDayGoal\(day\)\s*\{[^\n]*\}/);
  assert.ok(goalSrc, 'getDayGoal 없음');
  const daySrc = gameJs.match(/function daySeconds\(day\)\s*\{[^\n]*\}/);
  assert.ok(daySrc, 'daySeconds 없음');
  const ctx = vm.createContext({});
  vm.runInContext(goalSrc[0] + ';' + daySrc[0] + '; globalThis.__goal = getDayGoal; globalThis.__sec = daySeconds;', ctx);
  assert.equal(ctx.__goal(1), 6000);
  assert.equal(ctx.__goal(2), 8500);
  assert.equal(ctx.__goal(10), 28500);
  for (let d = 2; d <= 10; d++) assert.ok(ctx.__goal(d) > ctx.__goal(d - 1));
  assert.equal(ctx.__sec(1), 60);
  assert.equal(ctx.__sec(10), 87);
  assert.equal(ctx.__sec(20), 90, '최대 90초 상한');

  assert.match(gameJs, /const prices=\[0,500,500,700,800\];/, '재료별 판매가(팥·슈크림 500, 고구마 700, 피자 800)');
  assert.match(gameJs, /\['틀 확장 3×2',\[8000\]\],\['고구마',\[6000\]\],\['피자',\[10000\]\]/);
  assert.match(gameJs, /\['화력 강화',\[4000,7500,12000\]\],\['트레이 \+2',\[3500,7000\]\]/);
  assert.match(gameJs, /combo\)\*\.05|combo\*\.05|\*\.05/, '콤보 5% 배율 유지');
  assert.match(gameJs, /run\.fever=8|fever=8/, '피버 8초 유지');
  assert.match(gameJs, />=82&&m\.progress<=88/, '완벽 구간 82~88%');
  assert.match(gameJs, /p<=90|m\.progress<=90/, '황금빛 구간 ~90%');
});

test('14번 저장 호환: 1차 버전 records({nickname,sales,...})와 savedTenDay 진행을 이어받는다', () => {
  // 기록 표시 호환: 1차 버전 기록 객체의 sales 필드를 읽는다
  assert.match(gameJs, /r\?\.sales\?\?r\?\.score\?\?r\?\.total/);
  // 새 기록은 1차 버전과 같은 필드 모양으로 저장
  assert.match(gameJs, /unshift\(\{nickname:store\.nickname\|\|'서광사장님',sales:run\.total,days:run\.day,served:run\.served,maxCombo:run\.best,date:/);
  // 기존 savedTenDay(일차·지갑·업그레이드) 마이그레이션
  assert.match(gameJs, /function migratedWinter\(old\)/);
  assert.match(gameJs, /old\.savedTenDay/);
  assert.match(gameJs, /w\.levels=\[u\.mold>0\?1:0,u\.sweetpotato>0\?1:0,u\.pizza>0\?1:0,Math\.min\(3,u\.heat\|\|0\),Math\.min\(2,u\.tray\|\|0\)\]/);
  // 마이그레이션은 원본 문자열을 바꾸지 않고, 첫 저장 때 .backup 에 원본을 남긴다
  assert.match(gameJs, /STORAGE_KEY\+'\.backup'/);
  // 마이그레이션 동작 검증 (vm: 함수 원문 실행)
  const fnSrc = gameJs.match(/function getDayGoal\(day\)\s*\{[^\n]*\}/)[0] + '\n' +
    gameJs.match(/function daySeconds\(day\)\s*\{[^\n]*\}/)[0] + '\n' +
    gameJs.match(/function defaultStore\(\)\{[\s\S]*?\n\}/)[0] + '\n' +
    gameJs.match(/function migratedWinter\(old\)\{[\s\S]*?\n\}/)[0];
  const ctx = vm.createContext({});
  vm.runInContext(fnSrc + '; globalThis.__m = migratedWinter;', ctx);
  const w = ctx.__m({
    settings: { sfx: false, bgm: true },
    savedTenDay: { day: 3, wallet: 12000, totalSales: 15000, totalServed: 20, runMaxCombo: 5, upgrades: { mold: 1, sweetpotato: 0, pizza: 0, heat: 2, tray: 1 } }
  });
  assert.equal(w.cash, 12000);
  assert.deepEqual([...w.levels], [1, 0, 0, 2, 1]);
  assert.equal(w.run.day, 3);
  assert.equal(w.run.goal, 11000);
  assert.equal(w.run.time, 66);
  assert.equal(w.run.molds.length, 6, '틀 확장 업그레이드 반영');
  assert.equal(w.sound, false);
});

test('14번 game.js가 호출하는 BungeoAudio API가 모두 audio.js에 공개돼 있다', () => {
  const exportBlock = audioJs.slice(audioJs.indexOf('global.BungeoAudio = {'));
  const used = new Set([...gameJs.matchAll(/audio\.([a-zA-Z0-9_]+)\(/g)].map(m => m[1]));
  assert.ok(used.size >= 15, '효과음 호출 ' + used.size + '종');
  for (const name of used) {
    assert.match(exportBlock, new RegExp('(?:^|[{,\\s])' + name + '\\s*(?::|[,(])'), 'BungeoAudio.' + name + ' 누락');
  }
  assert.match(audioJs, /document\.addEventListener\('visibilitychange'/);
  assert.match(gameJs, /visibilitychange/);
  assert.match(gameJs, /audio\.configure\(data\)/);
});

test('14번 README: 플레이 방법·상점·저장·에셋·비공개 테스트 안내가 있다', () => {
  assert.match(readme, /bungeoppang\//);
  assert.match(readme, /assets/);
  assert.match(readme, /storage|저장|localStorage/i);
  assert.match(readme, /noindex|비공개|오락실/);
  assert.match(readme, /Astra|아스트라|6\.3/);
});
