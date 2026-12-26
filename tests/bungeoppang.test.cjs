const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync, statSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// 14번 서광 붕어빵 타이쿤 (2026-12-20 1차 네온 제작 → 2026-12-21 피클 2차: 자체 일러스트 20종 + GPT-6.3 Astra 전면 리뉴얼)
// 정적 회귀 검사. 실제 플레이는 브라우저 검증 스크립트로 확인한다.
const dir = join(__dirname, '../bungeoppang');
const html = readFileSync(join(dir, 'index.html'), 'utf8');
const css = readFileSync(join(dir, 'style.css'), 'utf8');
const showcaseCss = (() => { try { return readFileSync(join(dir, 'showcase.css'), 'utf8'); } catch { return ''; } })();
const audioJs = readFileSync(join(dir, 'js/audio.js'), 'utf8');
const rankJs = readFileSync(join(dir, 'js/rank.js'), 'utf8');
const gameJs = readFileSync(join(dir, 'js/game.js'), 'utf8');
const readme = readFileSync(join(dir, 'README.md'), 'utf8');
const audioCredits = readFileSync(join(dir, 'assets/audio/CREDITS.md'), 'utf8');
const migrationSql = readFileSync(join(__dirname, '../supabase/migrations/20261221124500_bungeoppang_leaderboard.sql'), 'utf8');

const ASSETS = [
  'bg-alley.png', 'grill-base.png', 'tray-warmer.png', 'trash-bin.png', 'bungeo-icon.png', 'tool-batter.png',
  'mold-empty.png', 'mold-batter.png', 'mold-filling.png', 'mold-filling-custard.png', 'mold-filling-sweetpotato.png', 'mold-filling-pizza.png', 'mold-golden.png', 'mold-burnt.png',
  'mold-flour.png', 'mold-cooked.png', 'mold-overcooked.png',
  'ing-redbean.png', 'ing-custard.png', 'ing-sweetpotato.png', 'ing-pizza.png',
  'customer-1.png', 'customer-2.png', 'customer-3.png', 'customer-4.png', 'customer-5.png',
  'customer-6.png', 'customer-7.png', 'customer-8.png', 'customer-9.png', 'customer-10.png', 'customer-11.png', 'customer-12.png', 'customer-13.png',
  'customer-vip-influencer.png', 'customer-vip-chef.png', 'customer-vip-pastor.png', 'customer-vip-pe.png', 'customer-vip-young-pastor.png',
  'bg-alley-portrait.png', 'sign-stall.png'
];

// 2026-12-22: 용량을 줄이려 투명 PNG를 256색 팔레트(+tRNS 투명도)로 바꿀 수 있다. 색 형식 6(RGBA) 또는 3(팔레트)+tRNS면 투명 PNG로 본다.
function transparentPng(buf) {
  if (buf[25] === 6) return true;
  return buf[25] === 3 && buf.includes(Buffer.from('tRNS'));
}

test('14번 파일 구조: 4파일+README+자체 에셋 20종이 있고 index.html이 순서대로 불러온다', () => {
  for (const f of ['index.html', 'style.css', 'js/audio.js', 'js/game.js', 'README.md']) {
    assert.ok(existsSync(join(dir, f)), f + ' 없음');
  }
  assert.match(html, /<link rel="stylesheet" href="style\.css(\?v=[a-z0-9]+)?">/);
  // 2026-12-22: 캐시 마커(?v=)가 붙어도 순서를 본다
  const at = f => html.search(new RegExp('<script src="js/' + f + '\\.js(\\?v=[a-z0-9]+)?"></script>'));
  const ai = at('audio');
  const ri = at('rank');
  const gi = at('game');
  assert.ok(ai > 0 && gi > ai, 'audio.js → game.js 순서로 로드');
  assert.ok(ri > 0 && gi > ri, 'rank.js → game.js 순서로 로드');
  for (const name of ASSETS) {
    const p = join(dir, 'assets', name);
    assert.ok(existsSync(p), 'assets/' + name + ' 없음');
    assert.ok(statSync(p).size > 8 * 1024, 'assets/' + name + ' 용량 비정상'); // 2026-12-22 팔레트 압축 뒤 작은 아이콘은 14KB 안팎
    const sig = readFileSync(p).subarray(0, 4);
    assert.deepEqual([...sig], [0x89, 0x50, 0x4e, 0x47], 'assets/' + name + ' PNG 시그니처 아님');
  }
  // 코드가 참조하는 assets/*.png 는 모두 실존해야 한다 (손님 이미지는 템플릿으로 생성)
  const refs = new Set([...(html + css + gameJs).matchAll(/assets\/([a-zA-Z0-9_-]+\.png)/g)].map(m => m[1]));
  for (const r of refs) assert.ok(ASSETS.includes(r), '등록되지 않은 에셋 참조: ' + r);
  assert.match(gameJs, /assets\/customer-\$\{c\.person\+1\}\.png/, '손님 5종(customer-1~5) 템플릿 참조');
});

test('14번 정식 오픈 규칙: 비공개 테스트용 noindex 제거, 오락실 공통 모듈, ../arcade/ 복귀 링크 3곳 이상, 외부 CDN 없음, 원작 문구 없음', () => {
  assert.doesNotMatch(html, /<meta name="robots"[^>]*noindex/i, '정식 오픈: 비공개 테스트용 noindex 제거');
  assert.match(html, /<html lang="ko">/);
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/arcade\/arcade-touch\.css">/);
  assert.match(html, /<script src="\.\.\/arcade\/arcade-touch\.js"><\/script>/);
  assert.ok((html.match(/href="\.\.\/arcade\/#seogwang-bungeoppang-tycoon"/g) || []).length >= 3, '타이틀·최종·기록 화면에 오락실 복귀 링크');
  for (const src of [html, css, audioJs, gameJs]) {
    assert.doesNotMatch(src, /@import|cdn\./i, '외부 CDN·폰트 금지');
    assert.doesNotMatch(src, /onionmania/i, '원작(라이선스 없는) 코드·에셋 참조 금지');
  }
  // 2026-12-22: 공유 미리보기(og:url·og:image)는 이 게임 자신의 주소만 절대 경로로 허용
  for (const src of [html, css, audioJs]) assert.doesNotMatch(src, /https?:\/\/(?!www\.w3\.org|rollers765-eng\.github\.io\/seoul-tourism-student-apps\/bungeoppang\/)/i, '오디오 외부 스트리밍·이미지 링크 금지');
  assert.doesNotMatch(gameJs, /https?:\/\/(?!www\.w3\.org|incompetech\.com\/music\/royalty-free\/index\.html\?isrc=USUAN(?:2300002|2300003|2300012|2500003)|creativecommons\.org\/licenses\/by\/4\.0\/)/i, '곡 출처·라이선스 링크 외 외부 URL 금지');
  assert.doesNotThrow(() => new vm.Script(rankJs, { filename: 'bungeoppang/js/rank.js' }));
  assert.doesNotMatch(rankJs, /onionmania|@import|cdn\.|fonts\.googleapis|unpkg|jsdelivr/i, '순위 모듈 외부 CDN 금지');
  assert.match(rankJs, /'https:\/\/tstjreubarmklckjhelv\.supabase\.co'/);
  assert.match(rankJs, /'\/rest\/v1\/rpc\/'/);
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
  assert.match(html, /<button data-action="trash" aria-label="품질이 가장 낮은 빵 버리기">/); // 2026-12-22 품질 개편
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

test('14번 밸런스: 2026-12-24 하루 2배 — 1일차 6,000원·하루 +5,000원(10일 57,000원), 하루 120초부터 최대 180초, 상점 가격 유지', () => {
  const goalSrc = gameJs.match(/function getDayGoal\(day\)\s*\{[^\n]*\}/);
  assert.ok(goalSrc, 'getDayGoal 없음');
  const daySrc = gameJs.match(/function daySeconds\(day\)\s*\{[^\n]*\}/);
  assert.ok(daySrc, 'daySeconds 없음');
  const ctx = vm.createContext({});
  vm.runInContext(goalSrc[0] + ';' + daySrc[0] + '; globalThis.__goal = getDayGoal; globalThis.__sec = daySeconds;', ctx);
  assert.equal(ctx.__goal(1), 6000, '1일차는 익숙해지는 날(하루가 2배라 목표도 2배)');
  assert.equal(ctx.__goal(2), 17000);
  assert.equal(ctx.__goal(10), 57000);
  for (let d = 2; d <= 10; d++) assert.ok(ctx.__goal(d) > ctx.__goal(d - 1));
  assert.equal(ctx.__sec(1), 120, '2026-12-24 선생님 지시: 하루 2배');
  assert.equal(ctx.__sec(10), 174);
  assert.equal(ctx.__sec(20), 180, '최대 180초 상한');

  assert.match(gameJs, /const prices=\[0,500,600,800,1000\];/, '6차 재료별 판매가(팥 500 < 슈크림 600 < 고구마 800 < 피자 1,000)');
  assert.match(gameJs, /\['불판 추가\(4→6→9칸\)',\[8000,14000\]\],\s*\['고구마 소',\[6000\]\],\s*\['피자 소',\[10000\]\]/);
  assert.match(gameJs, /\['굽는 속도 향상',\[4000,7500,12000\]\],\s*\['보온 트레이 넓히기\(\+6개\)',\[3500,7000\]\]/);
  assert.match(gameJs, /const MOLD_COUNTS=\[4,6,9\];/);
  assert.match(gameJs, /combo\)\*\.05|combo\*\.05|\*\.05/, '콤보 5% 배율 유지');
  assert.match(gameJs, /run\.fever=8|fever=8/, '피버 8초 유지');
  // 2026-12-25 굽기 여유: 완성 50~95%, 완벽 70~90%(예전 74~86의 1.7배), 익을 때가 되면 0.55배로 천천히
  assert.match(gameJs, /const COOK=\{max:112,frontFlip:40,doneMin:50,doneMax:95,perfectMin:70,perfectMax:90,scaleMax:100,slow:\.55\};/);
});

test('14번 저장 호환: 1차 버전 records({nickname,sales,...})와 savedTenDay 진행을 이어받는다', () => {
  // 기록 표시 호환: 1차 버전 기록 객체의 sales 필드를 읽는다
  assert.match(gameJs, /r\?\.sales\?\?r\?\.score\?\?r\?\.total/);
  // 새 기록은 1차 버전과 같은 필드 모양({nickname,sales,days,served,maxCombo,date})으로 저장
  assert.match(gameJs, /const rec=\{nickname:clean,sales:run\.total,days:run\.day,served:servedAll\(run\),maxCombo:bestAll\(run\),date:new Date\(\)\.toLocaleDateString\('ko-KR'\)\};/);
  assert.match(gameJs, /store\.records\[key\]\.unshift\(rec\);/);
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
  assert.equal(w.run.goal, 22000);
  assert.equal(w.run.time, 132);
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

test('14번 속재료별 틀 이미지: filling 상태는 고른 속재료 4종 이미지를 쓰고 팥·fallback은 mold-filling.png', () => {
  // 속재료 번호(1~4) → CSS data-flavor 키
  assert.match(gameJs, /const flavorKeys=\['','redbean','custard','sweetpotato','pizza'\];/);
  assert.match(gameJs, /el\.dataset\.flavor=phase==='filling'&&m\.flavor\?flavorKeys\[m\.flavor\]:'';/);
  // 팥·fallback은 기존 mold-filling.png, 나머지 3종은 속재료별 이미지
  assert.match(css, /\.filling\{background-image:url\(assets\/mold-filling\.png\)/);
  for (const key of ['custard', 'sweetpotato', 'pizza']) {
    assert.match(css, new RegExp('\\.filling\\[data-flavor=' + key + '\\]\\{background-image:url\\(assets\\/mold-filling-' + key + '\\.png\\)\\}'), key);
    const img = readFileSync(join(dir, 'assets', 'mold-filling-' + key + '.png'));
    assert.equal(img.readUInt32BE(16), 384, key + ' 너비 384');
    assert.equal(img.readUInt32BE(20), 384, key + ' 높이 384');
    assert.ok(transparentPng(img), key + ' 투명 PNG(RGBA 또는 팔레트+tRNS)');
  }
  // 다른 상태(golden·burnt 등)는 data-flavor와 무관하게 기존 이미지를 쓴다
  for (const key of ['custard', 'sweetpotato', 'pizza']) {
    assert.doesNotMatch(css, new RegExp('\\.golden\\[data-flavor=' + key + '\\]'), key + ' golden 덮어쓰기 금지');
  }
});

test('14번 4차 후문 앞 배경 교체: 서울관광고 후문 배경 2종·간판 에셋, 세로 배경 전환과 정산 패널 대비가 반영됐다', () => {
  // 새/교체 배경 PNG 규격(서울광관고 오타 금지)
  for (const [name, w, h] of [['bg-alley.png', 1152, 648], ['bg-alley-portrait.png', 720, 1280], ['sign-stall.png', 680, 416]]) {
    const buf = readFileSync(join(dir, 'assets', name));
    assert.deepEqual([...buf.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], name + ' PNG');
    assert.equal(buf.readUInt32BE(16), w, name + ' 너비');
    assert.equal(buf.readUInt32BE(20), h, name + ' 높이');
  }
  // index.html: 후문 앞 브랜드·세로 배경/간판 데이터 속성
  assert.match(html, /<main data-portrait="bg-alley-portrait\.png">/);
  assert.match(html, /data-art="sign-stall\.png"/);
  assert.match(html, /서울관광고 후문 앞/);
  assert.match(html, /meta name="description"[^>]*후문 앞/);
  // 교명 철자(서울관광고)와 후문 컨셉 — 정문 아님
  assert.doesNotMatch(html + css + gameJs + readme, /서울광관고|정문 앞/);
  // game.js: 세로 배경·간판 경로 연결과 영업 시작 문구
  assert.match(gameJs, /sign\.src=artwork\(sign\.dataset\.art\)/);
  assert.match(gameJs, /stage\.style\.setProperty\('--portrait'/);
  assert.match(gameJs, /서울관광고 후문 앞 · 영업 시작!/);
  // style.css: 세로 배경이 화면 전체를 덮도록(하단 빈 띠 방지) 134% 확대, 정산 패널 가독성 규칙
  assert.match(css, /@media \(orientation:portrait\)\{\s*main\{[^}]*var\(--portrait\)[^}]*background-size:cover,auto 134%/);
  assert.match(css, /#panel\[data-screen=summary\] #content p,#panel\[data-screen=final\] #content p\{background:#fff0cf;color:#633421/);
  // README: 새 에셋·후문 앞 기록
  assert.match(readme, /bg-alley-portrait\.png/);
  assert.match(readme, /sign-stall\.png/);
  assert.match(readme, /후문 앞/);
});

test('14번 README: 플레이 방법·상점·저장·에셋·정식 오픈·공동 순위표 안내가 있다', () => {
  assert.match(readme, /bungeoppang\//);
  assert.match(readme, /assets/);
  assert.match(readme, /storage|저장|localStorage/i);
  assert.match(readme, /정식 오픈|오락실/);
  assert.match(readme, /전교생 공동 순위표|bungeoppang_private/);
  assert.match(readme, /Astra|아스트라|6\.3/);
});

// 오디오 구현의 내부 변수 대신 공개 호출, 생성된 노드, 모의 시간만 관찰한다.
function audioHarness({ resumeReject = false, resumePending = false, resumePendingCount = 0, ctorThrow = false, withAudio = false, withMediaSource = false } = {}) {
  const listeners = {};
  const intervals = new Map();
  const timeouts = new Map();
  let nextTimer = 1;
  let now = 0;
  const calls = { contexts: 0, resumes: 0, suspends: 0, oscillators: [], gains: [], mediaSources: [], audioPlays: [], context: null };
  const audioElements = [];
  const document = {
    hidden: false,
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) { listeners[type] = (listeners[type] || []).filter(item => item !== fn); },
    dispatch(type) { for (const fn of listeners[type] || []) fn(); }
  };
  function clockSetInterval(fn, ms) { const id = nextTimer++; intervals.set(id, { fn, ms }); return id; }
  function clockClearInterval(id) { intervals.delete(id); }
  function clockSetTimeout(fn, ms) { const id = nextTimer++; timeouts.set(id, { fn, ms }); return id; }
  function clockClearTimeout(id) { timeouts.delete(id); }
  function advanceTimers() {
    for (const item of [...intervals.values()]) item.fn();
    for (const [id, item] of [...timeouts]) { timeouts.delete(id); item.fn(); }
  }
  function makeContext() {
    if (ctorThrow) throw new Error('AudioContext unavailable');
    const context = {
      state: 'suspended', currentTime: now, destination: {},
      resume() { calls.resumes++; if (resumeReject) return Promise.reject(new Error('blocked')); if ((resumePending && calls.resumes === 1) || calls.resumes <= resumePendingCount) return new Promise(() => {}); context.state = 'running'; return Promise.resolve(); },
      suspend() { calls.suspends++; context.state = 'suspended'; return Promise.resolve(); },
      createOscillator() {
        const osc = { type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect(node) { this.connected = node; return node; }, disconnect() { this.disconnected = true; }, start(t) { this.started = t; }, stop(t) { this.stopped = t; } };
        calls.oscillators.push(osc); return osc;
      },
      createGain() {
        const gain = { values: [], gain: { value: 1, cancelScheduledValues() {}, setValueAtTime(v, t) { gain.values.push(v); }, exponentialRampToValueAtTime(v, t) { gain.values.push(v); }, linearRampToValueAtTime(v, t) { gain.values.push(v); } }, connect(node) { this.connected = node; return node; }, disconnect() {} };
        calls.gains.push(gain); return gain;
      },
      createMediaElementSource(element) {
        if (!withMediaSource) throw new Error('createMediaElementSource unavailable');
        const source = { element, connect(node) { this.connected = node; return node; }, disconnect() { this.disconnected = true; } };
        calls.mediaSources.push(source); return source;
      }
    };
    calls.contexts++; calls.context = context;
    return context;
  }
  const window = {
    Audio: withAudio ? function(src) {
      const element = {
        src, preload: '', loop: false, playsInline: false, volume: 1, currentTime: 0, paused: true, allowPlay: false,
        play() { calls.audioPlays.push(src); if (!this.allowPlay) return Promise.reject(new Error('blocked')); this.paused = false; return Promise.resolve(); },
        pause() { this.paused = true; }
      };
      audioElements.push(element);
      return element;
    } : undefined,
    AudioContext: makeContext,
    webkitAudioContext: makeContext,
    document,
    setInterval: clockSetInterval,
    clearInterval: clockClearInterval,
    setTimeout: clockSetTimeout,
    clearTimeout: clockClearTimeout,
    Promise
  };
  window.window = window;
  const context = vm.createContext(window);
  vm.runInContext(audioJs, context, { filename: 'bungeoppang/js/audio.js' });
  return { audio: context.BungeoAudio, document, calls, context, audioElements, advanceTimers, activeIntervals: () => intervals.size, intervalIds: () => [...intervals.keys()] };
}

test('14번 오디오 unlock: 사용자 제스처마다 AudioContext를 하나만 만들고 resume하며 생성자·resume 거부를 방어한다', async () => {
  const h = audioHarness();
  h.audio.unlock(); h.audio.unlock();
  assert.equal(h.calls.contexts, 1, 'unlock 반복 시 context 하나');
  assert.ok(h.calls.resumes >= 1, 'suspended context resume');
  assert.doesNotThrow(() => audioHarness({ ctorThrow: true }).audio.unlock());
  const rejected = audioHarness({ resumeReject: true });
  assert.doesNotThrow(() => rejected.audio.unlock());
  await new Promise(resolve => setImmediate(resolve));
});

test('14번 오디오 unlock 회귀: 첫 resume이 pending이어도 다음 제스처에서 실제 resume을 재시도한다', () => {
  const h = audioHarness({ resumePending: true, withAudio: true });
  h.audio.configure({ music: true, sound: true });
  h.audio.startTitle();
  h.audioElements[0].allowPlay = true;
  h.audio.unlock();
  assert.equal(h.calls.resumes, 1, '첫 resume은 pending 상태');
  assert.equal(h.calls.context.state, 'suspended', 'pending 중에는 suspended 유지');

  h.document.dispatch('pointerdown');
  assert.ok(h.calls.resumes >= 2, '다음 사용자 제스처에서 resume 재시도');
  assert.equal(h.calls.context.state, 'running', '재시도 성공 후 running 전환');
  assert.equal(h.audioElements[0].paused, false, '같은 제스처에서 타이틀 곡 재생');
  assert.ok(h.audioElements[0].volume > 0, '재생 중 타이틀 곡 gain(volume)이 0이 아님');
});

test('14번 오디오 unlock 회귀: 첫 제스처도 pending이면 다음 제스처를 계속 받아 재개한다', () => {
  const h = audioHarness({ resumePendingCount: 2, withAudio: true });
  h.audio.startTitle();
  h.audioElements[0].allowPlay = true;
  h.document.dispatch('keydown');
  assert.equal(h.calls.context.state, 'suspended', '첫 입력의 resume도 pending');
  h.document.dispatch('pointerdown');
  assert.equal(h.calls.resumes, 3, '다음 입력에서 다시 resume');
  assert.equal(h.calls.context.state, 'running', '후속 입력으로 오디오 재개');
});

test('14번 타이틀 BGM: 브라우저 자동재생이 막혀도 첫 제스처에서 타이틀 곡을 재시도한다', () => {
  const h = audioHarness({ withAudio: true });
  h.audio.configure({ music: true, sound: true });
  h.audio.startTitle();
  const blockedAttempts = h.calls.audioPlays.length;
  assert.ok(blockedAttempts >= 1, '타이틀 진입 시 재생 시도');
  assert.equal(h.audioElements[0].paused, true, '자동재생 차단 상태');
  h.audioElements[0].allowPlay = true;
  h.document.dispatch('pointerdown');
  assert.equal(h.calls.audioPlays.length, blockedAttempts + 1, '사용자 제스처에서 재시도');
  assert.equal(h.audioElements[0].paused, false, '타이틀 트랙 재생 시작');
  assert.ok(h.audioElements[0].volume > 0, '재생 중 타이틀 곡 gain(volume)이 0이 아님');
});

test('14번 파일 BGM 회귀: 초기 fallback mute 뒤 미디어 그래프 연결 시 element volume을 1로 복원한다', () => {
  const h = audioHarness({ withAudio: true, withMediaSource: true });
  h.audio.stop();
  assert.equal(h.audioElements[0].volume, 0, '그래프 연결 전 fallback mute');

  h.audio.unlock();
  assert.equal(h.audioElements[0].volume, 1, '미디어 그래프 연결 직후 volume 복원');
  const musicSource = h.calls.mediaSources.find(source => source.element === h.audioElements[0]);
  assert.ok(musicSource, 'BGM createMediaElementSource 호출');
  assert.equal(musicSource.connected, h.calls.gains[2], '미디어 소스가 gain 노드에 연결');
  assert.ok(musicSource.connected.connected, 'gain 노드가 BGM bus에 연결');
});

test('14번 오디오 설정: 음악과 효과음은 독립적으로 즉시 mute/unmute 된다', () => {
  const h = audioHarness();
  h.audio.unlock();
  h.audio.configure({ music: true, sound: true });
  h.audio.start(); h.advanceTimers();
  const musicNotes = h.calls.oscillators.length;
  h.audio.configure({ music: false, sound: true });
  assert.equal(h.activeIntervals(), 0, 'music off 즉시 타이머 해제');
  h.audio.click();
  assert.ok(h.calls.oscillators.length > musicNotes, 'SFX는 music off에도 동작');
  h.audio.configure({ music: false, sound: false });
  const before = h.calls.oscillators.length;
  h.audio.click();
  assert.equal(h.calls.oscillators.length, before, 'sound off 즉시 효과음 차단');
});

test('14번 오디오 start/stop: 중복 호출에도 음악 타이머가 하나이고 stop 후 누수가 없다', () => {
  const h = audioHarness();
  h.audio.unlock();
  h.audio.start(); h.audio.start(); h.audio.start();
  assert.equal(h.activeIntervals(), 1);
  const beforeStop = h.calls.oscillators.length;
  h.audio.stop(); h.audio.stop();
  assert.equal(h.activeIntervals(), 0);
  h.advanceTimers();
  assert.equal(h.calls.oscillators.length, beforeStop, 'stop 뒤 신규 음악 없음');
});

test('14번 오디오 visibility: 숨김 중 무음, 복귀 시 일시정지 유지 후 사용자 재개', () => {
  const h = audioHarness();
  h.audio.unlock(); h.audio.start();
  h.document.hidden = true; h.document.dispatch('visibilitychange');
  const hiddenCount = h.calls.oscillators.length;
  h.advanceTimers();
  assert.equal(h.calls.oscillators.length, hiddenCount, 'hidden 중 note 생성 금지');
  assert.equal(h.calls.suspends, 1);
  h.document.hidden = false; h.document.dispatch('visibilitychange');
  assert.ok(h.calls.resumes >= 2, 'unlock 및 visibility 복귀 resume');
  assert.equal(h.activeIntervals(), 0, '복귀 시 게임은 일시정지 상태');
  h.audio.start();
  assert.equal(h.activeIntervals(), 1, '사용자 재개 후 음악 시작');
});

test('14번 효과음 반복 입력은 진행 중인 배경음악을 재시작하지 않는다', () => {
  const h = audioHarness();
  h.audio.unlock(); h.audio.start();
  const timers = h.intervalIds();
  h.audio.click(); h.audio.flip(); h.audio.pour();
  assert.deepEqual(h.intervalIds(), timers, '게임 조작에도 기존 음악 타이머 유지');
});

test('14번 효과음 off는 이미 예약된 효과음 노드를 즉시 분리한다', () => {
  const h = audioHarness();
  h.audio.unlock(); h.audio.configure({music: false, sound: true});
  h.audio.serve();
  const notes = [...h.calls.oscillators];
  assert.ok(notes.length > 0);
  h.audio.configure({music: false, sound: false});
  assert.ok(notes.every(n => n.disconnected), '꺼진 효과음은 다시 켜도 과거 음이 재생되지 않음');
});

test('14번 오디오 조리 지글: count·heat에 따라 강도가 변하고 0/정지/숨김/SFX off에서 멈춘다', () => {
  const h = audioHarness();
  h.audio.unlock();
  h.audio.start();
  h.audio.configure({ music: false, sound: true });
  assert.equal(typeof h.audio.setCooking, 'function');
  h.audio.setCooking(1, 0); h.advanceTimers();
  const low = h.calls.gains.flatMap(g => g.values);
  h.audio.setCooking(3, 3); h.advanceTimers();
  const high = h.calls.gains.flatMap(g => g.values);
  assert.ok(high.length > low.length || Math.max(...high, 0) > Math.max(...low, 0), 'count/heat 증가 시 지글 강도 증가');
  h.audio.setCooking(0, 3);
  const stopped = h.calls.oscillators.length;
  h.advanceTimers();
  assert.equal(h.calls.oscillators.length, stopped, '조리 수 0에서 지글 중단');
  h.audio.start(); h.audio.setCooking(2, 2); h.document.hidden = true; h.document.dispatch('visibilitychange');
  const before = h.calls.oscillators.length; h.advanceTimers(); assert.equal(h.calls.oscillators.length, before);
  h.audio.configure({ music: false, sound: false }); h.document.hidden = false; h.document.dispatch('visibilitychange');
  h.audio.setCooking(2, 2); h.advanceTimers(); assert.equal(h.calls.oscillators.length, before, 'SFX off에서 지글 중단');
  h.audio.stop(); assert.equal(h.activeIntervals(), 0);
});

test('14번 오디오 공개 API: perfect 효과와 게임 조리 상태 연결(setCooking)을 제공한다', () => {
  const h = audioHarness();
  assert.equal(typeof h.audio.perfect, 'function');
  assert.equal(typeof h.audio.setCooking, 'function');
  assert.match(gameJs, /audio\.setCooking\s*\(/, '게임이 조리 상태를 오디오에 전달');
  assert.match(gameJs, /audio\.perfect\s*\(/, '게임이 완벽 판정을 오디오에 전달');
});

// 5·6차 검증용: 게임의 상수·조리·손님·기록 로직을 Node VM에서 그대로 실행한다.
function bungeoCoreHarness(extra = {}) {
  const sandbox = { ...extra };
  const consts = gameJs.slice(gameJs.indexOf('const COOK='), gameJs.indexOf('function getDayGoal'));
  const helpers = gameJs.slice(gameJs.indexOf('const empty='), gameJs.indexOf('function spawn()'));
  const cooking = gameJs.slice(gameJs.indexOf('function tapMold'), gameJs.indexOf('function markup('));
  vm.runInNewContext(`
    ${consts}
    const prices=[0,500,600,800,1000], levels=[0,0,0,0,0], names=['반죽','팥','슈크림','고구마','피자'], flavorKeys=['','redbean','custard','sweetpotato','pizza'], icons=[], goods=[], MOLD_COUNTS=[4,6,9];
    const VIP={count:5,chance:0.18,bonus:1000,wait:'줄 때까지 기다림'}, VIP_NAMES=['인플루언서','이준엽 조리과 선생님','조원철 목사님','이충언 체육 선생님','정의주 목사님'], VIP_KEYS=['influencer','chef','pastor','pe','young-pastor'];
    const audioCalls=[];
    const audio=new Proxy({},{get:(_,name)=>()=>audioCalls.push(name)});
    const data={visits:[0,0,0,0,0],cash:0};
    const store={records:{tenDay:[],endless:[]},winter:data};
    const toasts=[];
    const run={mode:'tenDay',day:1,total:0,goal:6000,sales:0,time:999,hearts:3,combo:0,best:0,fever:0,served:0,missed:0,perfect:0,tool:1,customers:[],tray:[],molds:[{state:'empty',progress:0,flavor:0}],first:false,next:999};
    let screen='play',elapsed=0,serial=0;
    const money=n=>n,toast=m=>toasts.push(m),render=()=>{},save=()=>{},spawn=()=>{},openScreen=n=>screen=n,$=()=>null;
    ${helpers}
    ${cooking}
    globalThis.api={run,tapMold,tick,serveCustomer,finishDayNow,commitRecord,addVip,openScreen,toasts,audioCalls,data,store,screen:()=>screen,COOK,MOOD,patienceFor,moodOf,moldInfo,bakeStage,timePhase,empty,levels,capacity,moldCount,unlocked,VIP,VIP_NAMES,VIP_KEYS,MOLD_COUNTS,prices,
      QUALITY:typeof QUALITY!=='undefined'?QUALITY:undefined,bakeQuality:typeof bakeQuality!=='undefined'?bakeQuality:undefined,lowestQualityIndex:typeof lowestQualityIndex!=='undefined'?lowestQualityIndex:undefined,
      BUZZ:typeof BUZZ!=='undefined'?BUZZ:undefined,buzzLevel:typeof buzzLevel!=='undefined'?buzzLevel:undefined,spawnGap:typeof spawnGap!=='undefined'?spawnGap:undefined,servePull:typeof servePull!=='undefined'?servePull:undefined,maxGuests:typeof maxGuests!=='undefined'?maxGuests:undefined,orderMax:typeof orderMax!=='undefined'?orderMax:undefined,
      freeSlot:typeof freeSlot!=='undefined'?freeSlot:undefined,showcaseView:typeof showcaseView!=='undefined'?showcaseView:undefined,trayLayout:typeof trayLayout!=='undefined'?trayLayout:undefined,BIN:typeof BIN!=='undefined'?BIN:undefined,chalkLines:typeof chalkLines!=='undefined'?chalkLines:undefined,celebrateTier:typeof celebrateTier!=='undefined'?celebrateTier:undefined,vipDue:typeof vipDue!=='undefined'?vipDue:undefined,VIP_PLAN:typeof VIP_PLAN!=='undefined'?VIP_PLAN:undefined,
      STAGES:typeof STAGES!=='undefined'?STAGES:undefined,stageEnd:typeof stageEnd!=='undefined'?stageEnd:undefined,rankModeOf:typeof rankModeOf!=='undefined'?rankModeOf:undefined,continuable:typeof continuable!=='undefined'?continuable:undefined};
  `, sandbox);
  return sandbox.api;
}

test('14번 완성 붕어빵 수거: 일반 및 완벽 판정에서 모두 트레이 효과음을 재생한다', () => {
  for (const [progress, perfect] of [[60, false], [80, true]]) {
    const api = bungeoCoreHarness();
    api.run.molds[0] = { state: 'flipped', progress, flavor: 1 };
    api.tapMold(0);
    assert.equal(api.run.tray.length, 1);
    assert.ok(api.audioCalls.includes('collect'), progress + '% 트레이 효과음');
    assert.equal(api.audioCalls.includes('perfect'), perfect, progress + '% 완벽 효과음');
  }
});

test('14번 양면 게이지: 앞면 40% 뒤집기 → 뒷면 0%부터, 완성 50~95%·완벽 70~90%, 익을 때가 되면 천천히(타기까지 여유)', () => {
  const api = bungeoCoreHarness();
  const { run, tapMold, tick, toasts, COOK } = api;
  assert.equal(COOK.doneMax - COOK.doneMin, 45, '완성 구간 폭 45');
  assert.equal(COOK.perfectMax - COOK.perfectMin, 20, '완벽 구간 폭 20(예전 12)');
  assert.equal(COOK.max, 112, '탐 기준 유지');

  // 앞면 게이지: 반죽 → 속 → 0%부터 앞면 굽기, 40% 전에는 뒤집기 불가
  tapMold(0); tapMold(0);
  assert.equal(run.molds[0].state, 'filling');
  assert.equal(run.molds[0].progress, 0, '앞면 게이지 0% 시작');
  run.time = 999; tick(2); // 24%
  tapMold(0);
  assert.equal(run.molds[0].state, 'filling', '40% 전 뒤집기 거부');
  run.time = 999; tick(1.5); // 42%
  const frontPct = run.molds[0].progress;
  assert.ok(frontPct >= 40);
  tapMold(0);
  assert.equal(run.molds[0].state, 'flipped', '40% 이후 뒤집기');
  assert.equal(run.molds[0].progress, 0, '뒤집으면 뒷면 게이지는 0%부터');
  assert.equal(run.molds[0].front, Math.round(frontPct), '앞면 결과 유지');

  // 뒷면 게이지: 50% 전에는 꺼내기 불가
  tapMold(0); assert.equal(run.tray.length, 0, '뒷면 50% 전 꺼내기 거부');
  run.time = 999; tick(4); // 48%
  tapMold(0); assert.equal(run.tray.length, 0);
  run.time = 999; tick(0.25); // 51%
  tapMold(0);
  assert.equal(run.tray.length, 1, '50%부터 꺼내기');
  assert.match(toasts.at(-1), /황금빛!/, '50~95%는 황금빛');

  // 뒷면 구간별 판정 (heat 12/s)
  const cookBack = pct => {
    run.molds[0] = api.empty();
    run.time = 999;
    tapMold(0); tapMold(0);
    tick(4); tapMold(0); // 앞면 48%에서 뒤집기 → 뒷면 0%
    assert.equal(run.molds[0].state, 'flipped');
    tick(pct <= 70 ? pct / 12 : 70 / 12 + (pct - 70) / (12 * .55));
    return run.molds[0].progress;
  };
  const judge = pct => {
    const p = cookBack(pct);
    assert.ok(Math.abs(p - pct) < 1e-6, '게이지 ' + pct + '%');
    run.tray.length = 0; run.time = 999;
    const perfectBefore = run.perfect;
    tapMold(0);
    assert.equal(run.tray.length, 1, pct + '% 꺼내기');
    return { perfect: run.perfect > perfectBefore, toast: toasts.at(-1) };
  };
  const j60 = judge(60);
  assert.deepEqual([j60.perfect, /황금빛!/.test(j60.toast)], [false, true], '60% 황금빛');
  assert.equal(judge(69.5).perfect, false, '69.5%는 완벽 아님');
  assert.equal(judge(70.5).perfect, true, '70%부터 완벽');
  assert.equal(judge(80).perfect, true, '80% 완벽');
  assert.equal(judge(89.9).perfect, true, '90%까지 완벽');
  assert.equal(judge(90.5).perfect, false, '90% 초과는 완벽 아님');
  assert.match(judge(94.5).toast, /황금빛!/, '95%까지 황금빛');
  assert.match(judge(95.5).toast, /완성$/, '95% 초과는 완성');
  // 탐
  run.molds[0] = api.empty(); run.time = 999;
  tapMold(0); tapMold(0); tick(4); tapMold(0); tick(70 / 12 + 42 / (12 * .55) - 0.05);
  assert.equal(run.molds[0].state, 'flipped', '완벽 구간부터 천천히 익어 예전보다 늦게 탐');
  tick(0.1);
  assert.equal(run.molds[0].state, 'burnt', '112%에서 탐');
  const beforeTray = run.tray.length;
  tapMold(0); assert.equal(run.tray.length, beforeTray, '탄 빵은 트레이로 가지 않음');

  // 게이지 UI(moldInfo)가 같은 상수로 앞/뒷면과 구간을 그린다
  const front = api.moldInfo({ state: 'filling', progress: 45, flavor: 1 });
  assert.equal(front.side, 'front'); assert.equal(front.label, '뒤집기!'); assert.equal(front.ready, true);
  assert.match(front.gradient, /40%/); assert.match(front.gradient, /95%/);
  assert.match(front.zones, /앞면/); assert.match(front.zones, /뒤집기/);
  const rear = api.moldInfo({ state: 'flipped', progress: 80, flavor: 1, front: 48 });
  assert.equal(rear.side, 'rear'); assert.equal(rear.label, '완벽!'); assert.equal(rear.perfect, true);
  assert.match(rear.gradient, /50%/); assert.match(rear.gradient, /70%/); assert.match(rear.gradient, /90%/); assert.match(rear.gradient, /95%/);
  assert.match(rear.zones, /뒷면/); assert.match(rear.zones, /완성/); assert.match(rear.zones, /완벽/);
  assert.match(api.moldInfo({ state: 'flipped', progress: 95 }).gradient, /linear-gradient/);
  const gold = api.moldInfo({ state: 'flipped', progress: 60 });
  assert.equal(gold.perfect, false); assert.equal(gold.label, '꺼내기');
  const hurry = api.moldInfo({ state: 'flipped', progress: 97 });
  assert.equal(hurry.danger, true); assert.equal(hurry.label, '빨리 꺼내기');
});

test('14번 손님 대기: 인내심 2배 이상 확장 + 웃음→무표정→시계/화남→그냥 갈게요 4단계', () => {
  const api = bungeoCoreHarness();
  const { run, tick, serveCustomer, patienceFor, moodOf, MOOD, toasts } = api;
  const oldDay1 = Math.max(6.5, 10.5 - 1 * .35) + 1 * 1.8;
  assert.ok(patienceFor(1, 1) >= oldDay1 * 2, '1일차 1개 인내심 기존 대비 2배 이상');
  // 2026-12-22 선생님 지시: 손님 대기 시간을 다시 두 배로 (1일차 1개 25.7초 → 51.4초)
  assert.ok(Math.abs(patienceFor(1, 1) - 51.4) < 1e-9);
  assert.ok(Math.abs(patienceFor(10, 1) - 42.4) < 1e-9);
  assert.ok(Math.abs(patienceFor(20, 3) - (32 + 3 * 4.4)) < 1e-9, '최소 32초 + 주문 수 보정(개당 4.4초)');
  for (const [d, c] of [[1, 1], [5, 2], [10, 3], [30, 1]]) {
    assert.ok(Math.abs(patienceFor(d, c) - 2 * (Math.max(16, 24 - d * .5) + c * 2.2)) < 1e-9, d + '일차 ' + c + '개는 이전의 정확히 2배');
  }
  assert.ok(patienceFor(1, 3) >= (Math.max(6.5, 10.5 - 1 * .35) + 3 * 1.8) * 1.8);

  const max = patienceFor(1, 1);
  run.customers.push({ id: 7, person: 0, flavor: 1, count: 1, regular: false, patience: max, max, mood: 'happy' });
  run.next = 999; run.time = 999;
  assert.equal(moodOf(run.customers[0]), 'happy');
  tick(max * 0.2); // 남은 80%
  assert.equal(run.customers[0].mood, 'happy', '1단계 웃으며 대기');
  tick(max * 0.15); // 남은 65%
  assert.equal(moodOf(run.customers[0]), 'neutral', '2단계 웃음이 사라짐');
  tick(max * 0.4); // 남은 25%
  assert.equal(moodOf(run.customers[0]), 'angry', '3단계 시계 보며 화남');
  assert.equal(run.missed, 0, '대기 중에는 놓침 아님');
  tick(max * 0.3); // 시간 초과
  const leaving = run.customers[0];
  assert.ok(leaving && leaving.leaving, '4단계 그냥 갈게요 퇴장 상태');
  assert.equal(moodOf(leaving), 'leave');
  assert.equal(run.missed, 1, '놓친 손님 1');
  assert.equal(run.combo, 0, '콤보 초기화');
  assert.equal(MOOD.leaveTime, 1, '퇴장 연출 1초');
  // 떠나는 중에는 서빙되지 않는다
  run.tray.push({ flavor: 1, quality: 1 });
  serveCustomer(7);
  assert.equal(run.tray.length, 1, '떠나는 손님은 서빙 불가');
  // 퇴장 연출이 끝나면 대기열에서 제거
  run.time = 999; tick(0.5);
  assert.equal(run.customers.length, 1, '퇴장 연출 유지');
  run.time = 999; tick(0.6);
  assert.equal(run.customers.length, 0, '연출 뒤 제거');

  // 화면 문구·클래스가 game.js와 CSS에 연결
  assert.match(gameJs, /'그냥 갈게요'/);
  assert.match(gameJs, /el\.classList\.toggle\('mood-happy',mood==='happy'\)/);
  assert.match(gameJs, /el\.classList\.toggle\('mood-neutral',mood==='neutral'\)/);
  assert.match(gameJs, /el\.classList\.toggle\('mood-angry',mood==='angry'\)/);
  assert.match(gameJs, /el\.classList\.toggle\('mood-leave',mood==='leave'\)/);
  assert.match(gameJs, /class="clockprop" data-kind="\$\{prop\}"/);
  assert.match(gameJs, /const CUSTOMER_CLOCK=\['phone','phone','phone','watch','watch','phone','watch','phone','watch','phone','watch','watch','phone'\];/);
  // 6차: 표정 아이콘(.mood 배지)은 제거하고 말풍선·시계 소품·인내심 막대로만 4단계를 표현한다
  assert.doesNotMatch(gameJs, /class="mood"/);
  assert.doesNotMatch(css, /#queue \.mood\{/);
  assert.match(css, /#queue \.mood-bubble\{/);
  assert.match(css, /#queue \.clockprop\[data-kind=watch\]/);
  assert.match(css, /#queue \.clockprop\[data-kind=phone\]/);
  assert.match(css, /#queue button\.leaving\{animation:leaveOut/);
});

test('14번 신규 손님 캐릭터 8종 추가: 학생·아이·아주머니·회사원·대학생·할아버지·할머니·아저씨(총 13종)', () => {
  assert.match(gameJs, /const CUSTOMER_NAMES=\['여학생','목도리 여성','남학생','직장인','어르신','고등학생','아이','아주머니','회사원','대학생','할아버지','할머니','아저씨'\];/);
  const namesLine = gameJs.match(/const CUSTOMER_NAMES=\[([^\]]+)\]/)[1];
  for (const word of ['학생', '아이', '아주머니', '회사원', '대학생', '할아버지', '할머니', '아저씨']) {
    assert.ok(namesLine.includes(word), '손님 유형 누락: ' + word);
  }
  for (let i = 6; i <= 13; i++) {
    const p = join(dir, 'assets', 'customer-' + i + '.png');
    assert.ok(existsSync(p), 'assets/customer-' + i + '.png 없음');
    const buf = readFileSync(p);
    assert.deepEqual([...buf.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], 'PNG 시그니처');
    assert.ok(transparentPng(buf), '투명 PNG(RGBA 또는 팔레트+tRNS)');
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    assert.ok(w >= 250 && w <= 384, 'customer-' + i + ' 너비 ' + w);
    assert.ok(h >= 500 && h <= 512, 'customer-' + i + ' 높이 ' + h);
    const size = statSync(p).size;
    assert.ok(size > 20 * 1024 && size < 400 * 1024, 'customer-' + i + ' 용량 ' + size);
  }
  // 기존 5종 인덱스(0~4) 유지, 저장된 visits 배열은 13명으로 확장
  assert.match(gameJs, /while\(data\.visits\.length<CUSTOMER_NAMES\.length\)data\.visits\.push\(0\);/);
  assert.match(gameJs, /Math\.floor\(Math\.random\(\)\*CUSTOMER_NAMES\.length\)/);
  // 손님 이미지 템플릿은 13종 모두 customer-1~13.png를 가리킨다
  assert.match(gameJs, /src="assets\/customer-\$\{c\.person\+1\}\.png" alt="\$\{CUSTOMER_NAMES\[c\.person\]\}"/);
});

test('14번 양면 게이지 UI: moldInfo 구간·방향 배지·설정 문구가 판정 상수와 연결된다', () => {
  assert.match(gameJs, /el\.dataset\.side=info\.side;/);
  assert.match(gameJs, /el\.dataset\.front=m\.state==='flipped'/);
  assert.match(gameJs, /el\.querySelector\('u'\)\.style\.background=info\.gradient;/);
  assert.match(gameJs, /el\.querySelector\('small'\)\.textContent=p&&phase!=='burnt'\?Math\.floor\(p\)\+'%':'';/);
  assert.match(css, /#molds \.zones \.side,#molds \.zones \.zone\{/);
  assert.match(css, /#molds \[data-side=rear\] \.zones \.side\{/);
  assert.match(css, /#molds \.zones \.zone-perfect\{/);
  // 칩 클래스가 틀의 .perfect(✦ 반짝임) 규칙과 겹치지 않는다
  assert.doesNotMatch(gameJs, /class="zone perfect"/);
  assert.match(gameJs, /class="zone zone-perfect"/);
  assert.match(gameJs, /앞면 \$\{COOK\.frontFlip\}%부터 뒤집고, 뒷면 \$\{COOK\.doneMin\}~\$\{COOK\.doneMax\}%에 꺼내세요/);
  assert.match(gameJs, /\$\{COOK\.perfectMin\}~\$\{COOK\.perfectMax\}%는 완벽!/);
});

// ===== 6차 대개선(2026-12-21): 타이머·시간대·5색 굽기·겹침·순위·특별손님 =====

test('14번 6차 표정 아이콘 제거: .mood 배지 없이 말풍선·시계 소품·인내심 막대로 반응을 유지한다', () => {
  assert.doesNotMatch(gameJs, /class="mood"/);
  assert.doesNotMatch(gameJs, /class="eyes"|class="mouth"/);
  assert.doesNotMatch(css, /#queue \.mood\{|\.mood \.eyes|\.mood \.mouth|--mood-size/);
  assert.match(gameJs, /'그냥 갈게요'/);
  assert.match(gameJs, /el\.classList\.toggle\('mood-angry',mood==='angry'\)/);
  assert.match(gameJs, /el\.classList\.toggle\('mood-leave',mood==='leave'\)/);
  assert.match(css, /#queue \.mood-bubble\{/);
  assert.match(css, /#queue \.mood-angry \.clockprop\{display:block/);
  assert.match(css, /#queue \.patience\{/);
  assert.match(css, /#queue \[data-mood=angry\] \.mood-bubble\{background:#ffe1d6/);
});

test('14번 6차 상점·단가: 불판 4→6→9칸, 굽는 속도, 고구마·피자 소 해금, 판매 단가 차등, 상점 진입 경로', () => {
  const api = bungeoCoreHarness();
  assert.deepEqual([...api.prices], [0, 500, 600, 800, 1000], '팥 < 슈크림 < 고구마 < 피자');
  for (let i = 2; i < 5; i++) assert.ok(api.prices[i] > api.prices[i - 1], '단가 오름차순');
  assert.deepEqual([...api.MOLD_COUNTS], [4, 6, 9]);
  api.levels[0] = 0; assert.equal(api.moldCount(), 4);
  api.levels[0] = 1; assert.equal(api.moldCount(), 6);
  api.levels[0] = 2; assert.equal(api.moldCount(), 9);
  api.levels[1] = 0; api.levels[2] = 0;
  assert.equal(api.unlocked(3), false); assert.equal(api.unlocked(4), false);
  api.levels[1] = 1; api.levels[2] = 1;
  assert.equal(api.unlocked(3), true); assert.equal(api.unlocked(4), true);
  assert.match(gameJs, /const goods=\[[\s\S]*?\['불판 추가\(4→6→9칸\)',\[8000,14000\]\][\s\S]*?\['고구마 소',\[6000\]\],\s*\['피자 소',\[10000\]\][\s\S]*?\['굽는 속도 향상',\[4000,7500,12000\]\][\s\S]*?\['보온 트레이 넓히기\(\+6개\)',\[3500,7000\]\]/);
  assert.match(gameJs, /if\(\+buy===0\)\{[\s\S]*?const want=moldCount\(\);while\(r\.molds\.length<want\)r\.molds\.push\(empty\(\)\);/);
  assert.match(gameJs, /const gridClass='mold-grid--'\+\(run\.molds\.length===4\?'2x2':run\.molds\.length===6\?'3x2':'3x3'\);/);
  assert.match(css, /#molds\.mold-grid--3x3\{[^}]*repeat\(3,1fr\)/);
  // 판매 단가·현재 업그레이드 안내와 상점 진입(타이틀·일시정지·정산)
  assert.match(gameJs, /판매단가 · 팥 500 · 슈크림 600 · 고구마 800 · 피자 1,000원/);
  assert.match(gameJs, /불판 \$\{moldCount\(\)\}칸 · 굽는 속도/);
  assert.match(html, /data-action="shop"/);
  assert.match(gameJs, /name==='pause'\?btn\('play','계속하기'\)\+btn\('shop','상점'\)/);
  assert.match(gameJs, /btn\('next',run\.won\?'다음 날':'같은 날 재도전'\)\+btn\('shop','상점'\)/);
});

test('14번 6차 아날로그 타이머·시간대 5단계 배경: 아침→낮→노을→저녁→밤', () => {
  assert.match(html, /<div id="dayClock" role="img" aria-label="하루 장사 시간 아날로그 시계"><svg viewBox="0 0 100 100"/);
  for (const id of ['clockArc', 'clockHour', 'clockMinute', 'clockPhase']) assert.match(html, new RegExp('id="' + id + '"'));
  assert.match(html, /id="queueBg" aria-hidden="true"><\/div><div id="queueFx"[\s\S]*w-morning[\s\S]*w-day[\s\S]*w-sunset[\s\S]*w-evening[\s\S]*w-night/);
  assert.match(html, /id="timeFx"[\s\S]*amb-morning[\s\S]*amb-day[\s\S]*amb-sunset[\s\S]*amb-evening[\s\S]*amb-night/);
  const api = bungeoCoreHarness();
  const maps = [[0, 'morning', '아침'], [.19, 'morning', '아침'], [.2, 'day', '낮'], [.39, 'day', '낮'], [.4, 'sunset', '노을'], [.59, 'sunset', '노을'], [.6, 'evening', '저녁'], [.79, 'evening', '저녁'], [.8, 'night', '밤'], [1, 'night', '밤']];
  for (const [f, key, label] of maps) { const p = api.timePhase(f); assert.equal(p.key, key, 'f=' + f); assert.equal(p.label, label); }
  assert.deepEqual([0, .25, .5, .7, .9].map(f => api.timePhase(f).key), ['morning', 'day', 'sunset', 'evening', 'night']);
  assert.match(gameJs, /const total=Number\(run\.dayLen\)\|\|daySeconds\(run\.day\);\s*return Math\.min\(1,Math\.max\(0,1-run\.time\/total\)\);/);
  assert.match(gameJs, /play\.dataset\.timeofday=ph\.key;/);
  assert.match(gameJs, /arc\.style\.strokeDashoffset=String\(100-f\*100\)/);
  assert.match(gameJs, /hour\.style\.transform='rotate\('\+\((180\+f\*540)\)\+'deg\)'/);
  assert.match(gameJs, /minute\.style\.transform='rotate\('\+\((f\*360)\)\+'deg\)'/);
  for (const k of ['morning', 'day', 'sunset', 'evening', 'night']) {
    assert.match(css, new RegExp('#play\\[data-timeofday=' + k + '\\] \\.q-wash\\.w-' + k + '\\{opacity:1\\}'));
    assert.match(css, new RegExp('#play\\[data-timeofday=' + k + '\\] \\.fx-amb\\.amb-' + k + '\\{opacity:1\\}'));
  }
  assert.match(css, /\.q-sun\{/); assert.match(css, /\.q-moon\{/); assert.match(css, /\.q-stars\{/); assert.match(css, /\.q-lamp\{/);
  assert.match(css, /#dayClock \.clock-hand\{/);
  assert.match(css, /#dayClock \.clock-arc\{/);
});

test('14번 6차 굽기 5단계 색 변화: 밀가루색→구워진색→황금빛→짙은 갈색→까맣게 탐', () => {
  const api = bungeoCoreHarness();
  assert.equal(api.bakeStage('flipped', 0), 'raw');
  assert.equal(api.bakeStage('flipped', 49.9), 'raw');
  assert.equal(api.bakeStage('flipped', 50), 'cooked');
  assert.equal(api.bakeStage('flipped', 69.9), 'cooked');
  assert.equal(api.bakeStage('flipped', 70), 'golden');
  assert.equal(api.bakeStage('flipped', 80), 'golden');
  assert.equal(api.bakeStage('flipped', 90), 'golden');
  assert.equal(api.bakeStage('flipped', 90.1), 'cooked');
  assert.equal(api.bakeStage('flipped', 95), 'cooked');
  assert.equal(api.bakeStage('flipped', 95.1), 'overcooked');
  assert.equal(api.bakeStage('burnt', 112), 'burnt');
  assert.equal(api.bakeStage('filling', 10), 'raw');
  assert.equal(api.bakeStage('filling', 45), 'cooked');
  assert.equal(api.moldInfo({ state: 'flipped', progress: 80 }).stage, 'golden');
  assert.equal(api.moldInfo({ state: 'flipped', progress: 97 }).stage, 'overcooked');
  assert.equal(api.moldInfo({ state: 'burnt', progress: 0 }).stage, 'burnt');
  // 실제 조리 진행(70%부터 0.55배): 뒤집은 뒤 60% cooked → 73.1% golden → 96.2% overcooked → 112% 탐
  api.run.molds = [api.empty()]; api.run.time = 999;
  api.tapMold(0); api.tapMold(0); api.tick(4); api.tapMold(0);
  api.tick(5);
  assert.equal(api.run.molds[0].state, 'flipped');
  assert.equal(api.bakeStage(api.run.molds[0].state, api.run.molds[0].progress), 'cooked');
  api.tick(1.3);
  assert.equal(api.bakeStage(api.run.molds[0].state, api.run.molds[0].progress), 'golden');
  api.tick(3.5);
  assert.equal(api.bakeStage(api.run.molds[0].state, api.run.molds[0].progress), 'overcooked');
  api.tick(2.4);
  assert.equal(api.run.molds[0].state, 'burnt', '112% 이상 탐');
  // 자산·CSS 연결
  for (const [name, expr] of [['mold-flour.png', 'raw'], ['mold-cooked.png', 'cooked'], ['mold-overcooked.png', 'overcooked']]) {
    const p = join(dir, 'assets', name);
    assert.ok(existsSync(p), name + ' 없음');
    const b = readFileSync(p);
    assert.equal(b.readUInt32BE(16), 384); assert.equal(b.readUInt32BE(20), 384); assert.ok(transparentPng(b));
    assert.match(css, new RegExp('#molds \\.golden\\[data-bake=' + expr + '\\]\\{background-image:url\\(assets/' + name.replace('.', '\\.') + '\\)'));
  }
  assert.match(css, /#molds \.golden\[data-bake=golden\]\{background-image:url\(assets\/mold-golden\.png\);filter:brightness\(1\.16\) saturate\(1\.35\) drop-shadow/);
  assert.match(css, /#molds \.golden\[data-bake=golden\]:before\{content:"✦ ✧"/);
  assert.match(gameJs, /el\.dataset\.bake=info\.stage;/);
  assert.match(css, /\.burnt\{background-image:url\(assets\/mold-burnt\.png\)\}/);
});

test('14번 보온 유리 진열장: 아래 트레이 10개, 위층 트레이 절반씩 6개 더(16·22개), 맛별로 모아 세우고 글자·스티커 없음', () => {
  const api = bungeoCoreHarness();
  api.levels[4] = 0; assert.equal(api.capacity(), 10);
  api.levels[4] = 1; assert.equal(api.capacity(), 16);
  api.levels[4] = 2; assert.equal(api.capacity(), 22);
  api.levels[4] = 9; assert.equal(api.capacity(), 22, '옛 저장의 큰 단계 값도 최대 22개');
  assert.match(gameJs, /const SHOWCASE_CAPS=\[10,16,22\];/, '보관 수는 한 줄에서 바꿈');
  const tray = [{ flavor: 2, quality: 1 }, { flavor: 1, quality: .8 }, { flavor: 1, quality: 1.2 }, { flavor: 4, quality: 1 }, { flavor: 1, quality: 1 }, { flavor: 2, quality: 1.2 }];
  const v = api.showcaseView(tray, 10);
  assert.deepEqual([...v.buns.map(b => b.flavor)], [1, 1, 1, 2, 2, 4], '팥 → 슈크림 → 고구마 → 피자 순으로 모아 세움');
  assert.deepEqual([...v.buns.slice(0, 3).map(b => b.q)], ['perfect', 'golden', 'plain'], '같은 맛 안에서는 잘 구운 빵부터');
  assert.deepEqual([...v.buns.map(b => b.slot)], [0, 1, 2, 3, 4, 5], '아래 트레이 앞줄부터 채움');
  // 옛 저장에서 22개보다 많이 담긴 판: 빵은 지우지 않고(팔 수 있음) 자리만큼 보여 줌
  const many = Array.from({ length: 28 }, (_, k) => ({ flavor: 1 + (k % 4), quality: 1 }));
  const v3 = api.showcaseView(many, 22);
  assert.equal(v3.buns.length, 22); assert.equal(v3.hidden, 6);
  assert.ok(v3.buns.every(b => b.slot < 22));
  assert.match(gameJs, /const SC_SLOTS=\[(\[[0-9.\-]+,[0-9.\-]+,[0-9.]+,[0-9.]+,[01],[012]\],?){22}\]/, '자리 22개(아래 10, 위 왼쪽 6, 위 오른쪽 6)');
  assert.doesNotMatch(gameJs, /data-short=/);
  assert.doesNotMatch(gameJs, /tray-labels/);
  assert.doesNotMatch(gameJs, /class="sc-tag"/, '맛 가격표 글자도 없음');
  assert.match(gameJs, /tray\.setAttribute\('aria-label','보온함 '/, '화면 읽기용 맛 이름은 남김');
  assert.match(gameJs, /class="showcase-case"/);
  assert.match(gameJs, /class="showcase-glass"/);
  assert.match(gameJs, /class="showcase-lamp"/);
  assert.match(showcaseCss, /\.sc-bun\[data-q=perfect\]/);
  assert.match(showcaseCss, /\.sc-bun\[data-q=golden\]/);
  assert.doesNotMatch(showcaseCss, /\.sc-bun\[data-q=plain\][^}]*drop-shadow\(0 0/, '진한 갈색 빵은 빛나지 않음');
  for (const f of ['redbean', 'custard', 'sweetpotato', 'pizza']) for (const k of ['golden', 'plain']) {
    const file = 'showcase/bun-' + f + '-' + k + '.png';
    assert.ok(existsSync(join(dir, 'assets', file)), file + ' 있음');
    assert.ok(showcaseCss.includes('assets/' + file), file + ' 진열장에서 씀');
  }
});

test('14번 6차 특별 손님 4명: 랜덤 방문·대량주문 5개·줄 때까지 기다림·VIP 배지/이름표', () => {
  const api = bungeoCoreHarness();
  assert.equal(api.VIP.count, 5);
  assert.ok(api.VIP.chance > 0 && api.VIP.chance < 1);
  // 2026-12-22 선생님 지시: 정의주 목사님 추가(특별 손님 5명), 기존 4명 그림 교체
  assert.deepEqual([...api.VIP_NAMES], ['인플루언서', '이준엽 조리과 선생님', '조원철 목사님', '이충언 체육 선생님', '정의주 목사님']);
  assert.deepEqual([...api.VIP_KEYS], ['influencer', 'chef', 'pastor', 'pe', 'young-pastor']);
  assert.match(gameJs, /const VIP_KEYS=\['influencer','chef','pastor','pe','young-pastor'\];/);
  assert.match(gameJs, /const VIP_NAMES=\['인플루언서','이준엽 조리과 선생님','조원철 목사님','이충언 체육 선생님','정의주 목사님'\];/);
  for (const key of api.VIP_KEYS) {
    const p = join(dir, 'assets', 'customer-vip-' + key + '.png');
    assert.ok(existsSync(p), key + ' 에셋 없음');
    const b = readFileSync(p);
    assert.deepEqual([...b.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
    assert.ok(transparentPng(b), '투명 PNG');
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
    assert.ok(w >= 250 && w <= 384 && h >= 500 && h <= 512, key + ' 크기 ' + w + 'x' + h);
    assert.ok(statSync(p).size > 20 * 1024);
  }
  assert.match(gameJs, /!run\.customers\.some\(c=>c\.vip!=null\)&&Math\.random\(\)<VIP\.chance/);
  assert.match(gameJs, /toast\('★ 특별 손님 방문! '\+VIP_NAMES\[vi\]\+' · '\+names\[f\]\+' ×'\+VIP\.count\)/);
  assert.match(gameJs, /<em class="vip-badge">VIP<\/em>/);
  assert.match(gameJs, /<span class="vip-name">\$\{VIP_NAMES\[c\.vip\]\}<\/span>/);
  assert.match(gameJs, /<span class="vip-wait">∞ 줄 때까지 기다림<\/span>/);
  assert.match(gameJs, /src="assets\/customer-vip-\$\{VIP_KEYS\[c\.vip\]\}\.png"/);
  assert.match(css, /#queue \.vip-badge\{/); assert.match(css, /#queue \.vip-wait\{/); assert.match(css, /#queue \.vip-name\{/);
  // 5개 주문·인내심이 닳지 않고 120초 동안 그대로 대기
  const vip = api.addVip(1, 1);
  assert.equal(vip.count, 5); assert.equal(vip.remaining, 5); assert.equal(vip.vip, 1);
  assert.match(api.toasts.at(-1), /이준엽 조리과 선생님 · 팥 ×5/);
  api.run.time = 9999; api.run.next = 9999; api.run.combo = 3; api.run.missed = 0;
  api.tick(120);
  assert.ok(api.run.customers.includes(vip), '120초 뒤에도 그대로 대기');
  assert.equal(vip.remaining, 5); assert.equal(vip.leaving, undefined);
  assert.equal(api.run.missed, 0); assert.equal(api.run.combo, 3);
  assert.equal(api.moodOf(vip), 'vip');
  // 부분 서빙 2개 → 3개 남음(다른 맛은 트레이에 유지)
  api.run.tray.push({ flavor: 1, quality: 1 }, { flavor: 1, quality: 1 }, { flavor: 2, quality: 1 });
  api.serveCustomer(vip.id);
  assert.equal(vip.remaining, 3); assert.equal(api.run.tray.length, 1, '맛 다른 빵은 남음');
  assert.equal(api.run.sales, 1150, '2026-12-22 개편: 부분 서빙 2개 값은 바로 받음 500×2×1.15');
  assert.match(api.toasts.at(-1), /2개 서빙 · 3개 남았어요/);
  // 나머지 3개 서빙 → 완료, 보너스 포함 정산: (500×5 + 1000) × (1+4×0.05) = 4200
  api.run.tray.push({ flavor: 1, quality: 1 }, { flavor: 1, quality: 1 }, { flavor: 1, quality: 1 });
  api.serveCustomer(vip.id);
  assert.ok(!api.run.customers.includes(vip), '완료 후 퇴장');
  assert.equal(api.run.served, 1); assert.equal(api.run.combo, 4);
  assert.equal(api.run.sales, 1150 + 3000, '나머지 3개+보너스 (1500+1000)×1.2');
  assert.match(api.toasts.at(-1), /특별 손님 이준엽 조리과 선생님 만족! \+3000 · 보너스 1000 포함/);
});

test('14번 공동 순위표 마이그레이션: 기기 토큰(해시)별 최고 매출 · 10일/무한 모드 · RPC 3종 · anon 실행 권한', () => {
  assert.match(migrationSql, /create schema if not exists bungeoppang_private/);
  assert.match(migrationSql, /create table if not exists bungeoppang_private\.scores/);
  assert.match(migrationSql, /check \(mode in \('tenDay','endless'\)\)/);
  assert.match(migrationSql, /primary key \(owner_hash, mode\)/);
  assert.match(migrationSql, /extensions\.digest\(p_token, 'sha256'\)/);
  assert.match(migrationSql, /create or replace function public\.bungeoppang_submit_score\(/);
  assert.match(migrationSql, /create or replace function public\.bungeoppang_leaderboard\(/);
  assert.match(migrationSql, /create or replace function public\.bungeoppang_my_rank\(/);
  assert.match(migrationSql, /grant execute on function public\.bungeoppang_submit_score[^;]+ to anon, authenticated;/);
  assert.match(migrationSql, /grant execute on function public\.bungeoppang_leaderboard[^;]+ to anon, authenticated;/);
  assert.match(migrationSql, /grant execute on function public\.bungeoppang_my_rank[^;]+ to anon, authenticated;/);
  assert.match(migrationSql, /revoke all on all tables in schema bungeoppang_private from public, anon, authenticated;/);
});

function rankHarness({ hostname = 'rollers765-eng.github.io', search = '', fetchImpl = null } = {}) {
  const store = new Map();
  const calls = [];
  const localStorage = {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(k, String(v)); },
    removeItem(k) { store.delete(k); }
  };
  const location = { hostname, search };
  const fetch = async (url, opts = {}) => {
    const body = opts.body ? JSON.parse(opts.body) : null;
    calls.push({ url, body });
    if (fetchImpl) return fetchImpl(url, opts, calls);
    const fn = String(url).split('/rpc/')[1] || '';
    if (fn === 'bungeoppang_submit_score') {
      return { ok: true, status: 200, json: async () => ({ ok: true, mode: body.p_mode, nickname: body.p_nickname, sales: body.p_sales, days: body.p_days, served: body.p_served, max_combo: body.p_max_combo, place: 1 }) };
    }
    if (fn === 'bungeoppang_leaderboard') {
      return { ok: true, status: 200, json: async () => [{ place: 1, nickname: '붕어왕', sales: 150000, days: 10, served: 40, max_combo: 12 }] };
    }
    if (fn === 'bungeoppang_my_rank') {
      return { ok: true, status: 200, json: async () => [{ mode: 'tenDay', nickname: '붕어왕', sales: 150000, days: 10, served: 40, max_combo: 12, place: 1 }] };
    }
    return { ok: false, status: 404, json: async () => ({ message: 'not found', code: 'PGRST202' }) };
  };
  const crypto = { getRandomValues(arr) { for (let i = 0; i < arr.length; i++) arr[i] = (i * 7 + 13) % 256; return arr; } };
  const sandbox = { localStorage, location, fetch, crypto, console };
  sandbox.window = sandbox;
  vm.runInNewContext(rankJs, sandbox, { filename: 'bungeoppang/js/rank.js' });
  return { rank: sandbox.BungeoRank, calls, store, sandbox };
}

test('14번 공동 순위표: BungeoRank가 기기 토큰·제출·조회·내 순위 RPC 계약을 지킨다', async () => {
  const h = rankHarness();
  assert.equal(h.rank.allowed(), true);
  const token = h.rank.deviceToken();
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.equal(h.rank.deviceToken(), token, '같은 기기 토큰 재사용');
  const out = await h.rank.submitRecord({ mode: 'tenDay', nickname: '  붕어왕  ', sales: 150000, days: 10, served: 40, maxCombo: 12 });
  assert.equal(out.ok, true);
  assert.equal(out.state, 'sent');
  assert.equal(out.place, 1);
  assert.equal(h.calls[0].url, 'https://tstjreubarmklckjhelv.supabase.co/rest/v1/rpc/bungeoppang_submit_score');
  assert.deepEqual(h.calls[0].body, { p_token: token, p_mode: 'tenDay', p_nickname: '붕어왕', p_sales: 150000, p_days: 10, p_served: 40, p_max_combo: 12 });
  assert.equal(h.rank.pending().length, 0, '성공한 기록은 대기열에서 제거');
  const board = await h.rank.loadBoard('endless');
  assert.equal(board.ok, true);
  assert.equal(board.rows[0].nickname, '붕어왕');
  assert.deepEqual(h.calls.at(-1).body, { p_mode: 'endless', p_limit: 20 });
  const mine = await h.rank.myRank();
  assert.equal(mine.ok, true);
  assert.equal(mine.ranks.tenDay.place, 1);
  assert.equal(h.calls.at(-1).url.endsWith('/bungeoppang_my_rank'), true);
  assert.deepEqual(h.calls.at(-1).body, { p_token: token });
});

test('14번 공동 순위표 오프라인 대기열: 실패해도 대기열에 남고 다음 연결에 다시 올린다 (+ 로컬 미리보기 보호)', async () => {
  let fail = true;
  const h = rankHarness({ fetchImpl: async (url, opts) => {
    if (fail) throw new Error('network');
    const body = JSON.parse(opts.body);
    return { ok: true, status: 200, json: async () => ({ ok: true, mode: body.p_mode, nickname: body.p_nickname, sales: body.p_sales, days: body.p_days, served: body.p_served, max_combo: body.p_max_combo, place: 2 }) };
  } });
  const first = await h.rank.submitRecord({ mode: 'endless', nickname: '야간붕어', sales: 50000, days: 3, served: 20, maxCombo: 5 });
  assert.equal(first.ok, false);
  assert.equal(first.state, 'offline');
  assert.equal(h.rank.pending().length, 1, '오프라인이면 대기열에 보관');
  assert.equal(JSON.parse(h.store.get('seogwang.bungeoppang.rank.queue.v1')).length, 1, '대기열 localStorage 저장');
  fail = false;
  const second = await h.rank.flush();
  assert.equal(second.ok, true);
  assert.equal(second.state, 'sent');
  assert.equal(second.place, 2);
  assert.equal(h.rank.pending().length, 0, '다음 연결에 올라가면 대기열 비움');
  assert.equal(h.calls.filter(c => c.url.endsWith('/bungeoppang_submit_score')).length, 2);

  const local = rankHarness({ hostname: 'localhost' });
  assert.equal(local.rank.allowed(), false);
  const localOut = await local.rank.submitRecord({ mode: 'tenDay', nickname: '붕어왕', sales: 1000, days: 10, served: 1, maxCombo: 1 });
  assert.equal(localOut.state, 'local');
  assert.equal(local.rank.pending().length, 0, '로컬 미리보기 기록은 서버 대기열에 넣지 않음');
  assert.equal(local.calls.length, 0, '로컬 미리보기에서는 서버 호출 없음');
  const remote = rankHarness({ hostname: 'localhost', search: '?rank=remote' });
  assert.equal(remote.rank.allowed(), true, '?rank=remote 검수 스위치');
});

test('14번 게임 연동: 기록 화면 전교생/내 기기 탭 · 개인 기록 먼저 저장 후 공동 순위표 업로드', () => {
  assert.match(html, /<script src="js\/rank\.js(\?v=[a-z0-9]+)?"><\/script>/);
  assert.match(gameJs, /globalThis\.BungeoRank/);
  assert.match(gameJs, /data-ranksource="remote"/);
  assert.match(gameJs, /data-ranksource="local"/);
  assert.match(gameJs, /data-rankrefresh="1"/);
  assert.match(gameJs, /전교생 순위/);
  assert.match(gameJs, /내 기기 기록/);
  assert.match(gameJs, /class="rank-board"/);
  assert.match(gameJs, /async function submitRunToRank\(r\)/);
  const commit = gameJs.slice(gameJs.indexOf('function commitRecord'), gameJs.indexOf('function finishDayNow'));
  const saveAt = commit.indexOf('save();');
  const openAt = commit.indexOf("openScreen('records');");
  const submitAt = commit.indexOf('submitRunToRank(run);');
  assert.ok(saveAt > 0 && openAt > saveAt && submitAt > openAt, '개인 기록 저장 → 기록 화면 → 공동 순위표 업로드 순서');
  assert.match(css, /#content \.rank-sources\{/);
  assert.match(css, /#content \.rank-board li\.is-mine\{/);
});

test('14번 6차 순위표: 10일 장사·무한 장사 분리 탭 + 두 모드 모두 별명 입력 저장(빈칸 기본값)', () => {
  assert.match(gameJs, /\['tenDay','day15','day30','endless'\]\.map\(k=>`<button data-ranktab="\$\{k\}" role="tab" aria-selected="\$\{rankTab===k\}" aria-pressed="\$\{rankTab===k\}">\$\{STAGE_NAMES\[k\]\}<\/button>`\)/);
  assert.match(gameJs, /const STAGE_NAMES=\{tenDay:'10일 장사',day15:'15일 장사',day30:'30일 장사',endless:'무한 장사'\};/);
  assert.match(gameJs, /if\(ranktab\)\{rankTab=ranktab;openScreen\('records'\);return\}/);
  assert.match(gameJs, /<input id="nickInput" name="nickname" type="text" maxlength="12" value="\$\{esc\(def\)\}"/);
  assert.match(gameJs, /btn\('saveRecord','별명 저장하고 순위표 보기'\)/);
  assert.match(gameJs, /if\(action==='saveRecord'\)\{commitRecord\(\$\('nickInput'\)\?\.value\);return\}/);
  assert.match(gameJs, /const clean=\(String\(nickname\|\|''\)\.trim\(\)\|\|'서광사장님'\)\.slice\(0,12\);/);
  assert.match(gameJs, /rankTab=rankModeOf\(run\);/);
  assert.match(css, /#content \.rank-tabs\{display:grid;grid-template-columns:1fr 1fr/);
  const api = bungeoCoreHarness();
  // 10일 완주 → 최종 화면 별명 입력 → 10일 장사 순위표
  api.run.mode = 'tenDay'; api.run.day = 10; api.run.goal = 28500; api.run.sales = 30000; api.run.total = 100000; api.run.served = 40; api.run.best = 12;
  api.finishDayNow();
  assert.equal(api.screen(), 'final');
  assert.equal(api.store.records.tenDay.length, 1, '10일 장사 기록');
  assert.equal(api.store.records.endless.length, 0, '무한 장사 목록 분리');
  assert.equal(api.store.records.tenDay[0].nickname, '서광사장님', '기본 별명');
  assert.equal(api.store.records.tenDay[0].sales, 130000);
  api.commitRecord('  붕어왕  ');
  assert.equal(api.store.records.tenDay[0].nickname, '붕어왕', '입력 별명으로 저장');
  assert.equal(api.store.nickname, '붕어왕');
  assert.equal(api.screen(), 'records');
  // 무한 장사 종료 → 별명 입력(빈칸은 기본값) → 무한 장사 별도 목록
  api.openScreen('play'); api.run.mode = 'endless'; api.run.day = 3; api.run.total = 0; api.run.sales = 1200;
  api.finishDayNow();
  assert.equal(api.screen(), 'final');
  assert.equal(api.store.records.endless.length, 1, '무한 장사 기록');
  assert.equal(api.store.records.tenDay.length, 1, '10일 기록은 그대로');
  api.commitRecord('   ');
  assert.equal(api.store.records.endless[0].nickname, '서광사장님', '빈칸은 기본값');
  assert.equal(api.store.records.endless[0].sales, 1200);
  assert.equal(api.screen(), 'records');
  // 매출 내림차순 정렬
  api.openScreen('play'); api.run.mode = 'tenDay'; api.run.day = 10; api.run.goal = 28500; api.run.sales = 40000; api.run.total = 170000;
  api.finishDayNow(); api.commitRecord('최고사장');
  assert.equal(api.store.records.tenDay[0].nickname, '최고사장');
  assert.equal(api.store.records.tenDay[0].sales, 210000);
  assert.ok(api.store.records.tenDay[0].sales >= api.store.records.tenDay[1].sales);
  // 한 번에 한 탭만 표시, 기존 1차 기록 필드(sales/score/total) 읽기 호환
  assert.match(gameJs, /const val=r\?\.sales\?\?r\?\.score\?\?r\?\.total\?\?r;/);
  assert.doesNotMatch(gameJs, /for\(const key of \['tenDay','endless'\]\)/);
});

test('14번 오디오: 타이틀·진행 BGM, 조리 효과음·만족도 음성, 라이선스 출처가 연결된다', () => {
  const audioDir = join(dir, 'assets/audio');
  const files = [
    'Dentaneosuchus-Hunt.mp3', 'Morning.mp3', 'Sergios-Magic-Dustbin.mp3', 'Evening.mp3',
    'sfx-batter-pour.mp3', 'sfx-grill-sizzle.mp3', 'sfx-filling.mp3', 'sfx-flip.mp3',
    'sfx-place-tray.mp3', 'sfx-sale.mp3', 'voice-happy.mp3', 'voice-thanks.mp3'
  ];
  for (const file of files) {
    const p = join(audioDir, file);
    assert.ok(existsSync(p), '오디오 파일 없음: ' + file);
    assert.ok(statSync(p).size > 1_000, '오디오 파일 크기 이상: ' + file);
  }
  assert.match(audioJs, /assets\/audio\/Dentaneosuchus-Hunt\.mp3/);
  assert.match(audioJs, /assets\/audio\/Morning\.mp3/);
  assert.match(audioJs, /assets\/audio\/Sergios-Magic-Dustbin\.mp3/);
  assert.match(audioJs, /assets\/audio\/Evening\.mp3/);
  assert.match(audioJs, /sizzle: 'assets\/audio\/sfx-grill-sizzle\.mp3'/);
  assert.match(audioJs, /love: 'assets\/audio\/voice-happy\.mp3'/);
  assert.match(audioJs, /thanks: 'assets\/audio\/voice-thanks\.mp3'/);
  assert.equal((audioJs.match(/function musicAllowed\(/g) || []).length, 1, '음악 허용 함수 중복 없음');
  assert.match(gameJs, /function musicTrackForRun\(\)\{ if\(!run\)return 1; return run\.day<=3\?1:run\.day<=7\?2:3; \}/);
  assert.match(gameJs, /if\(name==='title'\)\{audio\.startTitle\(\);return\}/);
  assert.match(gameJs, /satisfaction==='happy'\)audio\.love\(\);else if\(satisfaction==='neutral'\)audio\.thanks\(\)/);
  assert.match(gameJs, /audio-credits[^]*USUAN2500003[^]*USUAN2300003[^]*USUAN2300012[^]*USUAN2300002/);
  assert.match(css, /\.audio-credits summary\{/);
  assert.match(readme, /배경음악·효과음/);
  assert.match(readme, /assets\/audio\/CREDITS\.md/);
  for (const isrc of ['USUAN2500003', 'USUAN2300003', 'USUAN2300012', 'USUAN2300002']) {
    assert.ok(audioCredits.includes(isrc), '곡 출처 ISRC 누락: ' + isrc);
  }
  assert.match(audioCredits, /Creative Commons Attribution 4\.0/);
  assert.match(audioCredits, /불만족해 떠날 때에는 대사 음성을 재생하지 않습니다/);
});

// 2026-12-22 클로드 듀엣 개편: 굽기 실력이 매출로 이어지게(품질 3단계), 특별 손님 부분 서빙 즉시 지급, 캐시 마커
test('14번 개편 품질: 뒷면 완벽 1.2배·황금빛 1배·진한 갈색 0.8배, 앞면 95% 넘겨 뒤집으면 한 단계 낮춤', () => {
  const api = bungeoCoreHarness();
  assert.deepEqual({ ...api.QUALITY }, { perfect: 1.2, golden: 1, plain: 0.8 });
  const take = (front, back) => {
    api.run.tray.length = 0;
    api.run.molds[0] = { state: 'flipped', progress: back, front, flavor: 1 };
    api.tapMold(0);
    return { q: api.run.tray[0].quality, toast: api.toasts.at(-1) };
  };
  assert.deepEqual(take(48, 80), { q: 1.2, toast: '팥 · 완벽!' });
  assert.deepEqual(take(48, 60), { q: 1, toast: '팥 · 황금빛!' });
  assert.deepEqual(take(48, 97), { q: 0.8, toast: '팥 · 완성' });
  assert.deepEqual(take(97, 80), { q: 1, toast: '팥 · 황금빛!' }, '앞면이 진하면 완벽 → 황금빛');
  assert.deepEqual(take(97, 60), { q: 0.8, toast: '팥 · 완성' }, '앞면이 진하면 황금빛 → 완성');
  assert.equal(api.run.perfect, 1, '진짜 완벽만 완벽 개수에 셈');
  assert.equal(api.run.overcooked, 2, '0.8배 빵 개수');
  assert.equal(api.moldInfo({ state: 'flipped', progress: 80, front: 97 }).perfect, false, '앞면이 진하면 게이지도 완벽 표시 안 함');
  assert.equal(api.moldInfo({ state: 'flipped', progress: 80, front: 48 }).perfect, true);
});

test('14번 개편 서빙: 손님에게 품질 높은 빵부터 주고 값에 품질 배율을 곱한다', () => {
  const api = bungeoCoreHarness();
  api.run.tray.push({ flavor: 1, quality: 0.8 }, { flavor: 1, quality: 1.2 });
  api.run.customers.push({ id: 7, person: 0, flavor: 1, count: 1, regular: false, patience: 20, max: 20 });
  api.serveCustomer(7);
  assert.equal(api.run.sales, Math.round(500 * 1.2 * 1.05), '완벽 빵 500×1.2×콤보1');
  assert.deepEqual([...api.run.tray.map(x => x.quality)], [0.8], '낮은 품질 빵이 남음');
  const legacy = bungeoCoreHarness();
  legacy.run.tray.push({ flavor: 1 });
  legacy.run.customers.push({ id: 8, person: 0, flavor: 1, count: 1, regular: false, patience: 20, max: 20 });
  legacy.serveCustomer(8);
  assert.equal(legacy.run.sales, 525, '품질 값이 없는 옛 저장 빵은 1배');
});

test('14번 개편 버리기: 품질이 가장 낮은 빵부터 버린다', () => {
  const api = bungeoCoreHarness();
  assert.equal(api.lowestQualityIndex([{ quality: 1.2 }, { quality: 0.8 }, { quality: 1 }, { quality: 0.8 }]), 1);
  assert.equal(api.lowestQualityIndex([{}, { quality: 1.2 }]), 0);
  assert.equal(api.lowestQualityIndex([]), -1);
  assert.match(gameJs, /case 'trash':if\(run\.tray\.length\)\{run\.tray\.splice\(lowestQualityIndex\(run\.tray\),1\)/);
  assert.match(html, /<button data-action="trash" aria-label="품질이 가장 낮은 빵 버리기">/);
});

test('14번 개편 특별 손님: 부분 서빙한 빵 값은 바로 받고, 다 채우면 남은 몫과 보너스를 받는다', () => {
  const api = bungeoCoreHarness();
  const vip = api.addVip(1, 1);
  api.run.combo = 3;
  api.run.tray.push({ flavor: 1, quality: 1 }, { flavor: 1, quality: 1 });
  api.serveCustomer(vip.id);
  assert.equal(api.run.sales, 1150, '2개 × 500 × (1+3×0.05)');
  assert.equal(api.data.cash, 1150);
  assert.match(api.toasts.at(-1), /2개 서빙 · 3개 남았어요 · \+1150/);
  api.run.tray.push({ flavor: 1, quality: 1 }, { flavor: 1, quality: 1 }, { flavor: 1, quality: 1 });
  api.serveCustomer(vip.id);
  assert.equal(api.run.combo, 4);
  assert.equal(api.run.sales, 1150 + 3000, '(3×500 + 보너스 1000) × (1+4×0.05)');
  // 이전 버전 저장에서 넘어온 미지급분(sold는 있는데 paidCount 없음)도 완료 때 함께 받는다
  const old = bungeoCoreHarness();
  const v2 = old.addVip(1, 1);
  v2.sold = 2; v2.remaining = 3;
  old.run.tray.push({ flavor: 1, quality: 1 }, { flavor: 1, quality: 1 }, { flavor: 1, quality: 1 });
  old.serveCustomer(v2.id);
  assert.equal(old.run.sales, Math.round((5 * 500 + 1000) * 1.05));
});

test('14번 개편 화면: 트레이 빵 품질 표시·정산 문구·캐시 마커', () => {
  assert.match(gameJs, /class="sc-bun" data-q="\$\{b\.q\}"/);
  assert.match(showcaseCss, /\.sc-bun\[data-q=perfect\]/);
  assert.match(showcaseCss, /\.sc-bun\[data-q=plain\]/);
  assert.match(gameJs, /진한 갈색 \$\{run\.overcooked\|\|0\}개/);
  for (const f of ['style.css', 'showcase.css', 'js/rank.js', 'js/audio.js', 'js/voice.js', 'js/game.js']) {
    assert.match(html, new RegExp('(href|src)="' + f.replace(/[.]/g, '\\.') + '\\?v=[a-z0-9]+"'), f + ' 캐시 마커');
  }
});

test('14번 입소문(2026-12-25 선생님 말씀: 처음엔 적게, 입소문이 나야 많이): 만족한 손님이 소문을 내고, 단계마다 손님이 늘어난다', () => {
  const api = bungeoCoreHarness();
  const { BUZZ, buzzLevel, spawnGap, maxGuests, orderMax, servePull } = api;
  assert.deepEqual(JSON.parse(JSON.stringify(BUZZ)), { happy: 2, neutral: 1, vip: 4, miss: 3, steps: [0, 15, 40, 80, 130, 200], maxLevel: 5 });
  assert.equal(buzzLevel(0), 0); assert.equal(buzzLevel(14), 0); assert.equal(buzzLevel(15), 1); assert.equal(buzzLevel(39), 1);
  assert.equal(buzzLevel(40), 2); assert.equal(buzzLevel(200), 5); assert.equal(buzzLevel(9999), 5);
  // 1일차: 소문과 상관없이 느긋하게(최대 2명, 한 개씩, 9초 간격)
  assert.equal(maxGuests(1, 999), 2); assert.equal(orderMax(1, 999), 1); assert.equal(spawnGap(1, 999), 9);
  // 소문이 없으면 2일차부터도 손님은 적게
  assert.equal(maxGuests(2, 0), 2); assert.equal(maxGuests(2, 40), 3, '소문 2단계부터 세 명까지');
  assert.ok(Math.abs(spawnGap(2, 0) - 8.9) < 1e-9);
  assert.ok(Math.abs(spawnGap(2, 200) - 3.7) < 1e-9);
  assert.ok(spawnGap(30, 200) >= 3, '아무리 몰려도 3초 간격 이상');
  for (let lv = 1; lv <= 5; lv++) assert.ok(spawnGap(5, BUZZ.steps[lv]) < spawnGap(5, BUZZ.steps[lv - 1]), '단계마다 더 자주');
  assert.equal(orderMax(3, 0), 2); assert.equal(orderMax(3, 40), 3); assert.equal(orderMax(3, 130), 3); assert.equal(orderMax(6, 130), 4);
  // 서빙 뒤 다음 손님이 오기까지: 1일차는 9초 그대로, 2일차부터 소문이 없으면 8초, 5단계면 2.7초
  api.run.day = 1; assert.equal(servePull(999), 9);
  api.run.day = 2;
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(l => servePull(BUZZ.steps[l])), [8, 6, 4.8, 3.8, 3.2, 2.7]);
  assert.equal((gameJs.match(/run\.next=Math\.min\(run\.next,servePull\(run\.buzz\)\)/g) || []).length, 2);
  // 빵을 굽기만 해서는 소문이 나지 않음
  const take = (front, back) => { api.run.tray.length = 0; api.run.molds[0] = { state: 'flipped', progress: back, front, flavor: 1 }; api.tapMold(0); };
  api.run.day = 2; api.run.buzz = 13; take(48, 80); assert.equal(api.run.buzz, 13);
  // 만족한 손님 +2, 보통 +1, 그냥 간 손님 -3(0 아래로는 안 내려감)
  const serve = (patience, max) => { api.run.tray.push({ flavor: 1, quality: 1 }); api.run.customers.push({ id: 900 + api.run.served, person: 0, flavor: 1, count: 1, patience, max, mood: 'happy', slot: 0 }); api.serveCustomer(900 + api.run.served); };
  serve(40, 40); assert.equal(api.run.buzz, 15);
  assert.match(api.toasts.join('|'), /입소문 1단계/, '단계가 오르면 알림');
  serve(15, 40); assert.equal(api.run.buzz, 16);
  api.run.customers.push({ id: 990, person: 0, flavor: 1, count: 1, patience: 0.01, max: 40, mood: 'angry', slot: 1 });
  api.tick(0.05); assert.equal(api.run.buzz, 13);
  api.run.buzz = 1; api.run.customers.push({ id: 991, person: 0, flavor: 1, count: 1, patience: 0.01, max: 40, mood: 'angry', slot: 2 });
  api.tick(0.05); assert.equal(api.run.buzz, 0);
  assert.match(gameJs, /run\.buzz=\(Number\(run\.buzz\)\|\|0\)\+BUZZ\.vip/, '특별 손님이 만족하면 +4');
  // 1일차 소문은 쌓이지만 알림은 2일차부터
  const d1 = bungeoCoreHarness(); d1.run.day = 1; d1.run.buzz = 14;
  d1.run.tray.push({ flavor: 1, quality: 1 }); d1.run.customers.push({ id: 5, person: 0, flavor: 1, count: 1, patience: 40, max: 40, mood: 'happy', slot: 0 }); d1.serveCustomer(5);
  assert.equal(d1.run.buzz, 16); assert.doesNotMatch(d1.toasts.join('|'), /입소문/);
  // 예전 방식(빵 굽기로 쌓인) 소문을 가진 진행 중인 판은 2단계까지로 맞춰 이어 감
  assert.match(gameJs, /if\(run&&run\.buzzV!==2\)\{run\.buzz=Math\.min\(Number\(run\.buzz\)\|\|0,BUZZ\.steps\[2\]\);run\.buzzV=2;\}/);
  assert.match(gameJs, /buzzV:2/);
  // tick은 maxGuests 만큼만 손님을 부른다
  assert.match(gameJs, /run\.customers\.length<maxGuests\(run\.day,run\.buzz\)&&freeSlot\(\)>=0\)\{spawn\(\);run\.next=spawnGap\(run\.day,run\.buzz\)\}/);
  assert.match(gameJs, /case 'next':return start\('tenDay',run\.day\+Number\(run\.won\),run\.total-\(run\.won\?0:run\.sales\),run\.buzz\|\|0,run\.runId,run\.won\?servedAll\(run\):run\.prevServed\|\|0,run\.won\?bestAll\(run\):run\.prevBest\|\|0\);/);
  assert.match(gameJs, /입소문 \$\{buzzLevel\(run\.buzz\|\|0\)\}단계/, '정산 화면에 입소문 단계');
  // 화면: 차양에 입소문 간판(별 다섯 개)
  assert.match(html, /<div id="buzzSign" aria-live="polite"><\/div>/);
  assert.match(gameJs, /\$\('buzzSign'\)/);
});

test('14번 로딩 개선: 그림 용량 줄이기(전체 5MB 이하)·투명도 유지·게임 그림 미리 불러오기·손님 그림 바로 표시', () => {
  const { readdirSync } = require('node:fs');
  let total = 0;
  for (const f of readdirSync(join(dir, 'assets')).filter(f => f.endsWith('.png'))) {
    const b = readFileSync(join(dir, 'assets', f));
    total += b.length;
    assert.deepEqual([...b.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], f + ' PNG');
    if (/^(customer|mold|ing|tool|trash|tray|sign|bungeo)/.test(f)) assert.ok(transparentPng(b), f + ' 투명도 유지');
  }
  assert.ok(total < 5 * 1024 * 1024, '그림 전체 ' + Math.round(total / 1024) + 'KB');
  assert.match(gameJs, /function preloadArt\(\)/);
  for (const n of ['grill-base', 'mold-empty', 'mold-golden', 'mold-burnt', 'tool-batter']) assert.ok(gameJs.includes("'" + n + "'"), n + ' 미리 불러오기');
  assert.match(gameJs, /openScreen\('title'\);\s*preloadArt\(\);/);
  assert.doesNotMatch(gameJs, /<img loading="lazy" src="assets\/customer/, '손님은 화면에 들어올 때 바로 보여야 함');
  assert.match(html, /<img class="hero" data-art="sign-stall\.png" src="assets\/sign-stall\.png"/, '간판은 HTML에서 바로 불러옴');
  // 배경음악 4곡(약 16MB)을 처음부터 다 받지 않는다: 메타데이터만 먼저
  assert.match(audioJs, /TRACK_PATHS\.map\(function\(src\)\{ return createAudio\(src, true, 'metadata'\); \}\)/);
});

test('14번 구형 안드로이드: 컨테이너 단위(cqh/cqw)를 모르는 브라우저에서도 불판·붕어빵이 보인다', () => {
  assert.match(css, /@supports not \(height:1cqh\)\{[^@]*#molds\{[^}]*height:94%/);
  assert.match(css, /@supports not \(aspect-ratio:1\)\{[^@]*#molds[^{]*\{[^}]*width:94%/);
  // 기존 cq 선언 앞에 안전한 기본값이 먼저 온다
  assert.match(css, /#molds\{display:grid;grid-template-rows:repeat\(2,1fr\);gap:4px;height:94%;height:min\(94cqh,94cqw\);aspect-ratio:1\}/);
});

test('14번 주전자 붓기: 빈 틀을 누르면 주전자가 기울어 반죽을 붓는다(움직임 줄이기면 생략)', () => {
  const api = bungeoCoreHarness();
  api.tapMold(0);
  assert.equal(api.run.molds[0].state, 'batter', 'DOM 없는 환경에서도 상태는 그대로 바뀐다');
  assert.match(gameJs, /case 'empty':m\.state='batter';audio\.pour\(\);pourFx\(i\);break;/);
  assert.match(gameJs, /function pourFx\(i\)\{/);
  // 2026-12-22 오후: 전역 i{height:6px} 규칙 때문에 주전자가 검은 막대로 보였다 → i 대신 div, 아래 반죽 도구에서 주전자를 들어 올려 붓는다
  const pour = gameJs.slice(gameJs.indexOf('function pourFx(i){'), gameJs.indexOf('\n}', gameJs.indexOf('function pourFx(i){')));
  assert.doesNotMatch(pour, /<i[ >]/, '주전자에 i 요소를 쓰지 않음');
  assert.match(pour, /\[data-tool="0"\]/, '반죽 도구(주전자) 위치에서 출발');
  assert.match(pour, /\.animate\(/, '주전자 이동·기울이기 애니메이션');
  assert.match(css, /\.pour-kettle\{[^}]*background:url\(assets\/tool-batter\.png\)/);
  assert.match(css, /\.pour-stream\{/);
  assert.match(css, /@media \(prefers-reduced-motion: ?reduce\)\{[^@]*\.pour-kettle,\.pour-stream\{display:none/);
});

test('14번 공유 미리보기: og·twitter 메타 태그와 1200×630 JPG 썸네일(절대 주소)', () => {
  const base = 'https://rollers765-eng.github.io/seoul-tourism-student-apps/bungeoppang/';
  assert.match(html, /<meta property="og:type" content="website">/);
  assert.match(html, /<meta property="og:title" content="서광 붕어빵 타이쿤">/);
  assert.match(html, /<meta property="og:description" content="[^"]{10,}">/);
  assert.match(html, new RegExp('<meta property="og:url" content="' + base.replace(/[.]/g, '\\.') + '">'));
  assert.match(html, new RegExp('<meta property="og:image" content="' + base.replace(/[.]/g, '\\.') + 'og-cover\\.jpg\\?v=[a-z0-9]+">'));
  assert.match(html, /<meta property="og:image:width" content="1200">/);
  assert.match(html, /<meta property="og:image:height" content="630">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  const jpg = readFileSync(join(dir, 'og-cover.jpg'));
  assert.deepEqual([...jpg.subarray(0, 3)], [0xff, 0xd8, 0xff], 'JPG');
  assert.ok(jpg.length < 300 * 1024, '썸네일 300KB 이하');
});

test('14번 손님 자리 고정: 손님이 빠져도 나머지는 제자리, 새 손님은 빈 칸에 선다', () => {
  const api = bungeoCoreHarness();
  const mk = (id, slot) => ({ id, person: 0, flavor: 1, count: 1, regular: false, patience: 30, max: 30, slot });
  assert.equal(api.freeSlot(), 0);
  api.run.customers.push(mk(1, 0), mk(2, 1), mk(3, 2));
  assert.equal(api.freeSlot(), -1, '세 칸이 다 차면 빈 칸 없음');
  api.run.customers.splice(1, 1);
  assert.equal(api.freeSlot(), 1, '가운데 손님이 떠나면 가운데 칸이 빈다');
  assert.deepEqual([...api.run.customers.map(c => c.slot)], [0, 2], '나머지 손님 자리는 그대로');
  assert.match(gameJs, /el\.style\.gridColumn=String\(c\.slot\+1\)/);
  assert.match(css, /#queue\{display:grid;grid-template-columns:repeat\(3,1fr\)/);
  assert.match(gameJs, /function spawn\(\)\{[\s\S]*?slot:freeSlot\(\)/);
});

test('14번 보온함 업그레이드: 1단계 아래 트레이, 2단계 위층 왼쪽 절반, 3단계 오른쪽 절반(유리장 크기는 그대로)', () => {
  assert.match(gameJs, /stage>=1\?'<div class="sc-layer sc-upper-left"><\/div>'/);
  assert.match(gameJs, /stage>=2\?'<div class="sc-layer sc-upper-right"><\/div>'/);
  assert.match(gameJs, /보온함 \$\{tn\}\/\$\{tcap\}/);
  for (const f of ['rack-lower', 'rack-upper-left', 'rack-upper-right']) {
    assert.ok(existsSync(join(dir, 'assets/showcase', f + '.png')), f);
    assert.ok(showcaseCss.includes('assets/showcase/' + f + '.png'));
  }
  assert.doesNotMatch(showcaseCss, /margin-top:-\d+vh/, '유리장이 손님 쪽으로 늘어나지 않음');
});

test('14번 손님 속도: 2일차부터는 첫 손님 전에 미리 구울 시간 5초, 서빙 뒤 다음 손님은 입소문 단계에 따라', () => {
  assert.match(gameJs, /if\(day<=1\|\|mode==='endless'\)spawn\(\);/);
  assert.match(gameJs, /first:day===1,buzzV:2,next:day<=1\|\|mode==='endless'\?3:5\}/);
  assert.doesNotMatch(gameJs, /run\.next=Math\.min\(run\.next,1\.3\)/);
});

test('14번 특별 손님: 하루 22%·58% 지점에 반드시 와서 하루 2회 이상, 같은 날 같은 분은 겹치지 않게', () => {
  const api = bungeoCoreHarness();
  assert.deepEqual([...api.VIP_PLAN], [0.22, 0.58]);
  api.run.mode = 'tenDay'; api.run.day = 2; api.run.dayLen = 100; api.run.time = 100; api.run.next = 999;
  assert.equal(api.vipDue(), false, '하루 시작');
  api.run.time = 77; assert.equal(api.vipDue(), true, '23% 지점');
  api.tick(0.001);
  const vips1 = api.run.customers.filter(c => c.vip != null);
  assert.equal(vips1.length, 1); assert.equal(api.run.vipSeen, 1);
  api.run.time = 41; api.tick(0.001);
  const vips2 = api.run.customers.filter(c => c.vip != null);
  assert.equal(vips2.length, 2, '첫 분이 기다리는 중이어도 두 번째 분이 온다');
  assert.notEqual(vips2[0].vip, vips2[1].vip, '같은 날 다른 분');
  assert.equal(api.run.vipSeen, 2);
  api.run.time = 10; api.tick(0.001);
  assert.equal(api.run.customers.filter(c => c.vip != null).length, 2, '계획된 2회 뒤로는 억지로 더 부르지 않음');
  // 10일 장사의 1일차는 연습 날이라 오지 않는다(2026-12-24 선생님 결정). 무한 장사는 첫날에도 온다.
  const practice = bungeoCoreHarness(); practice.run.mode = 'tenDay'; practice.run.day = 1; practice.run.dayLen = 60; practice.run.next = 999;
  for (const t of [40, 20, 1]) { practice.run.time = t; practice.tick(0.001); }
  assert.equal(practice.run.customers.length, 0); assert.ok(!practice.run.vipSeen);
  const d1 = bungeoCoreHarness(); d1.run.mode = 'endless'; d1.run.day = 1; d1.run.time = 105; d1.run.next = 999;
  d1.tick(0.001); assert.equal(d1.run.vipSeen, 1);
});

test('14번 양동이: 탄 붕어빵을 버리면 양동이에 쌓이고, 5개로 가득 차면 처리비 -5,000원 뒤 비운다', () => {
  const api = bungeoCoreHarness();
  assert.deepEqual({ ...api.BIN }, { cap: 5, fee: 5000 });
  api.run.sales = 9000; api.data.cash = 20000;
  for (let n = 1; n <= 4; n++) { api.run.molds[0] = { state: 'burnt', progress: 120, flavor: 1 }; api.tapMold(0); assert.equal(api.run.bin, n); }
  assert.equal(api.run.sales, 9000);
  api.run.molds[0] = { state: 'burnt', progress: 120, flavor: 1 }; api.tapMold(0);
  assert.equal(api.run.bin, 0, '가득 차면 비움');
  assert.equal(api.run.sales, 4000, '매출에서 5,000원');
  assert.equal(api.data.cash, 15000, '지갑에서도 5,000원');
  assert.equal(api.run.binFees, 1);
  assert.match(api.toasts.at(-1), /양동이가 가득 찼어요! 처리비 -5000/);
  // 지갑은 0 아래로 내려가지 않음
  const poor = bungeoCoreHarness(); poor.data.cash = 1000; poor.run.bin = 4;
  poor.run.molds[0] = { state: 'burnt', progress: 120, flavor: 1 }; poor.tapMold(0);
  assert.equal(poor.data.cash, 0);
  assert.match(gameJs, /class="bin-stack"/);
  assert.match(css, /\.bin-stack/);
});

test('14번 장사 마감 축하: 1~3일 꽃가루, 4~6일 더 많은 꽃가루+팡파르, 7~9일 불꽃놀이, 10일 파이널+현수막+무한장사 권유, 무한장사는 1~9 반복', () => {
  const { celebrateTier } = bungeoCoreHarness();
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(d => celebrateTier(d, 'tenDay')), [1, 1, 1, 2, 2, 2, 3, 3, 3, 4]);
  assert.deepEqual([11, 14, 15, 16, 29, 30].map(d => celebrateTier(d, 'tenDay')), [3, 3, 4, 3, 3, 4], '이어 가는 장사는 15일·30일을 채운 날만 완주 축하');
  assert.deepEqual([1, 9, 10, 13, 18, 19].map(d => celebrateTier(d, 'endless')), [1, 3, 1, 2, 3, 1]);
  assert.match(gameJs, /장사 마감!/);
  assert.match(gameJs, /수고했어 오늘도/);
  assert.match(gameJs, /무한장사로 기록을 이어가시겠습니까\?/);
  assert.match(gameJs, /class="celebrate-banner"/);
  assert.match(gameJs, /if\(run\.won&&run\.mode==='tenDay'\)celebrate\(celebrateTier\(run\.day,'tenDay'\)\);/);
  assert.match(css, /#celebrate \.confetti/);
  assert.match(css, /#celebrate \.firework/);
  assert.match(css, /@keyframes confettiFall\{/);
  assert.match(css, /@media \(prefers-reduced-motion: ?reduce\)\{[^@]*#celebrate \.confetti,#celebrate \.firework\{display:none/);
});

test('14번 설정 게임 초기화: 확인 창을 거쳐 이 기기 진행(일차·지갑·업그레이드·이어하기·단골)만 처음으로, 기록·순위·소리 설정은 그대로', () => {
  assert.match(gameJs, /name==='settings'\?btn\('resetConfirm','게임 초기화'\):''/);
  assert.match(gameJs, /case 'resetConfirm':heading='게임을 처음부터 다시 시작할까요\?'/);
  assert.match(gameJs, /btn\('resetGame','초기화하기'\)\+btn\('settings','취소'\)/);
  assert.match(gameJs, /case 'resetGame':resetProgress\(\);return openScreen\('title'\);/);
  const src = gameJs.match(/function resetProgress\(\)\{[\s\S]*?\n\}/)[0];
  const ls = new Map();
  const ctx = { localStorage: { setItem: (k, v) => ls.set(k, v) }, STORAGE_KEY: 'seogwang_bungeoppang_v1', saved: 0, toasts: [] };
  ctx.data = { cash: 54321, levels: [2, 1, 1, 3, 2], visits: [3, 1, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], run: { day: 7 }, music: false, sound: true };
  ctx.store = { records: { tenDay: [{ nickname: 'a', sales: 100 }], endless: [] }, nickname: 'a', winter: ctx.data };
  vm.createContext(ctx);
  vm.runInContext('let run={day:7};const levels=data.levels;function save(){saved++}function toast(m){toasts.push(m)}' + src + ';resetProgress();globalThis.__run=run;', ctx);
  assert.equal(ctx.data.cash, 0);
  assert.deepEqual([...ctx.data.levels], [0, 0, 0, 0, 0]);
  assert.equal(ctx.data.levels, ctx.data.levels, '같은 배열을 비움');
  assert.equal(ctx.data.run, null); assert.equal(ctx.__run, null);
  assert.ok(ctx.data.visits.every(v => v === 0) && ctx.data.visits.length === 13);
  assert.equal(ctx.data.music, false, '소리 설정 유지'); assert.equal(ctx.data.sound, true);
  assert.equal(ctx.store.records.tenDay.length, 1, '기기 기록은 지우지 않음');
  assert.equal(ctx.store.nickname, 'a');
  assert.ok(ls.has('seogwang_bungeoppang_v1.reset-backup'), '초기화 전 진행을 따로 보관');
  assert.equal(ctx.saved, 1);
  assert.doesNotMatch(src, /BungeoRank|rpc|records/, '서버 순위와 기록은 건드리지 않음');
});

const dayLogSql = readFileSync(join(__dirname, '../supabase/migrations/20261222170000_bungeoppang_day_log.sql'), 'utf8');

test('14번 하루 누가기록 마이그레이션: 새 표는 쌓기만 하고, 기존 순위표 행과 함수는 그대로 둔다', () => {
  assert.match(dayLogSql, /create table if not exists bungeoppang_private\.day_log/);
  assert.match(dayLogSql, /unique \(owner_hash, event_id\)/);
  assert.match(dayLogSql, /on conflict \(owner_hash, event_id\) do nothing/);
  assert.match(dayLogSql, /create or replace function public\.bungeoppang_log_day\(/);
  assert.match(dayLogSql, /p_won or p_mode = 'endless'/, '10일은 목표 달성한 날만, 무한은 매일 순위표 반영');
  assert.match(dayLogSql, /sales = case when excluded\.sales > s\.sales then excluded\.sales else s\.sales end/, '더 높을 때만 갱신');
  assert.match(dayLogSql, /grant execute on function public\.bungeoppang_log_day[^;]+ to anon, authenticated;/);
  assert.match(dayLogSql, /revoke all on bungeoppang_private\.day_log from public, anon, authenticated;/);
  assert.doesNotMatch(dayLogSql, /\b(delete from|truncate|drop table|update bungeoppang_private\.scores)\b/i, '기존 기록을 지우거나 다시 계산하지 않음');
  assert.doesNotMatch(dayLogSql, /function public\.bungeoppang_(submit_score|leaderboard|my_rank)\(/, '기존 함수는 건드리지 않음');
});

test('14번 하루 기록 전송: logDay가 bungeoppang_log_day로 올리고, 재전송은 같은 기록 번호로, 서버 준비 전에는 대기열에 남긴다', async () => {
  let ready = false;
  const h = rankHarness({ fetchImpl: async (url, opts) => {
    const body = JSON.parse(opts.body);
    if (!ready) return { ok: false, status: 404, json: async () => ({ message: 'not found', code: 'PGRST202' }) };
    return { ok: true, status: 200, json: async () => ({ ok: true, logged: true, mode: body.p_mode, nickname: body.p_nickname, sales: body.p_total, days: body.p_day, place: 3 }) };
  } });
  const token = h.rank.deviceToken();
  const first = await h.rank.logDay({ mode: 'tenDay', runId: '00000000000000aa', nickname: ' 붕어왕 ', day: 2, daySales: 9000, total: 12500, served: 12, maxCombo: 6, won: true });
  assert.equal(first.ok, false);
  assert.equal(first.state, 'not_ready');
  assert.equal(h.rank.pendingDays().length, 1, '서버 함수가 아직 없으면 대기열에 보관');
  const sent = h.calls[0].body;
  assert.match(sent.p_event, /^[a-f0-9]{16}$/);
  assert.deepEqual({ ...sent, p_event: 'x' }, { p_token: token, p_event: 'x', p_run: '00000000000000aa', p_mode: 'tenDay', p_nickname: '붕어왕', p_day: 2, p_day_sales: 9000, p_total: 12500, p_served: 12, p_max_combo: 6, p_won: true });
  assert.equal(h.calls[0].url.endsWith('/rpc/bungeoppang_log_day'), true);
  ready = true;
  const again = await h.rank.flushDays();
  assert.equal(again.ok, true);
  assert.equal(again.place, 3);
  assert.equal(h.calls[1].body.p_event, sent.p_event, '재전송도 같은 기록 번호라 서버에 한 번만 쌓임');
  assert.equal(h.rank.pendingDays().length, 0);
  const bad = await h.rank.logDay({ mode: 'tenDay', runId: 'nope', nickname: 'a', day: 1, daySales: 1, total: 1, served: 0, maxCombo: 0, won: true });
  assert.equal(bad.state, 'rejected', '장사 기록 번호가 이상하면 올리지 않음');
  const local = rankHarness({ hostname: 'localhost' });
  const lo = await local.rank.logDay({ mode: 'endless', runId: '00000000000000bb', nickname: 'a', day: 1, daySales: 1, total: 1, served: 0, maxCombo: 0, won: true });
  assert.equal(lo.state, 'local');
  assert.equal(local.calls.length, 0, '로컬 미리보기에서는 서버 호출 없음');
});

test('14번 하루마다 순위표: 하루 마감·무한 하루 넘김에 기록을 보내고, 같은 장사는 같은 번호를 이어 쓴다', () => {
  assert.match(gameJs, /function newRunId\(\)/);
  assert.match(gameJs, /function start\(mode,day=1,total=0,buzz=0,runId='',prevServed=0,prevBest=0\)/);
  assert.match(gameJs, /runId:runId\|\|newRunId\(\)/);
  assert.match(gameJs, /case 'next':return start\('tenDay',run\.day\+Number\(run\.won\),run\.total-\(run\.won\?0:run\.sales\),run\.buzz\|\|0,run\.runId,/);
  const fin = gameJs.match(/function finishDayNow\(\)\{[\s\S]*?\n\}/)[0];
  assert.match(fin, /typeof logDayToRank==='function'/);
  assert.match(gameJs, /async function logDayToRank\(/);
  assert.match(gameJs, /rank\.logDay\(/);
  const tick = gameJs.match(/function tick\(dt\)\{[\s\S]*?\n\}/)[0];
  assert.match(tick, /logDayToRank\(/, '무한 장사는 하루가 넘어갈 때마다 기록');
});

test('14번 하루 마감 기록 값: 10일은 그날 매출·누적·달성 여부, 무한은 하루치만 끊어서 보낸다', () => {
  const sent = [];
  const api = bungeoCoreHarness({ logDayToRank: (r, e) => sent.push(JSON.parse(JSON.stringify(e))) });
  Object.assign(api.run, { mode: 'tenDay', day: 3, goal: 1000, sales: 4000, total: 9000 });
  api.finishDayNow();
  assert.deepEqual(sent[0], { day: 3, daySales: 4000, total: 13000, won: true });
  const lost = bungeoCoreHarness({ logDayToRank: (r, e) => sent.push(JSON.parse(JSON.stringify(e))) });
  Object.assign(lost.run, { mode: 'tenDay', day: 4, goal: 20000, sales: 3000, total: 13000 });
  lost.finishDayNow();
  assert.deepEqual(sent[1], { day: 4, daySales: 3000, total: 16000, won: false }, '목표 미달 날도 누가기록에는 남김');
  const e = bungeoCoreHarness({ logDayToRank: (r, x) => sent.push(JSON.parse(JSON.stringify(x))) });
  Object.assign(e.run, { mode: 'endless', day: 1, time: 149.9, sales: 5000, total: 0, customers: [], molds: [] });
  e.tick(0.2);
  assert.deepEqual(sent[2], { day: 1, daySales: 5000, total: 5000, won: true }, '무한 1일째 마감');
  e.run.sales = 8000; e.run.time = 209.9; e.tick(0.2);
  assert.deepEqual(sent[3], { day: 2, daySales: 3000, total: 8000, won: true }, '무한 2일째는 그날 번 만큼만');
  e.run.sales = 9500; e.run.hearts = 0; e.finishDayNow();
  assert.deepEqual(sent[4], { day: 3, daySales: 1500, total: 9500, won: true }, '무한 장사가 끝나면 남은 하루치를 보냄');
});

test('14번 첫 장사 전 별명: 별명이 없으면 시작 전에 한 번 묻고, 설정에서 바꿀 수 있다', () => {
  assert.match(gameJs, /case 'new':if\(!store\.nickname\)\{nickNext='tenDay';return openScreen\('nick'\)\}return start\('tenDay'\);/);
  assert.match(gameJs, /case 'endless':if\(!store\.nickname\)\{nickNext='endless';return openScreen\('nick'\)\}return start\('endless'\);/);
  assert.match(gameJs, /case 'nick':heading='순위표에 올릴 별명'/);
  assert.match(gameJs, /id="nickFirst"/);
  assert.match(gameJs, /case 'nickSave':/);
  assert.match(gameJs, /name==='settings'\?btn\('nickEdit','순위표 별명 바꾸기'\)/);
  assert.match(gameJs, /하루 장사가 끝날 때마다 전교생 순위표에 올라가요/);
});

test('14번 전송 중에 새로 쌓인 기록은 대기열에서 사라지지 않는다 (하루 기록·순위 제출 모두)', async () => {
  let release;
  const sent = [];
  const h = rankHarness({ fetchImpl: async (url, opts) => {
    const b = JSON.parse(opts.body); sent.push(b.p_total ?? b.p_sales);
    if (sent.length % 2) await new Promise(r => { release = r; });
    return { ok: true, status: 200, json: async () => ({ ok: true, mode: b.p_mode, nickname: b.p_nickname, sales: 1, place: 1 }) };
  } });
  const wait = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  const day = total => h.rank.logDay({ mode: 'endless', runId: '00000000000000aa', nickname: 'a', day: 1, daySales: 1, total, served: 1, maxCombo: 1, won: true });
  const first = day(50000); await wait();
  const last = day(58000); await wait();
  assert.equal(h.rank.pendingDays().length, 2);
  release(); await first; await last;
  assert.deepEqual(sent, [50000, 58000], '마지막 누적 매출도 서버에 도착');
  assert.equal(h.rank.pendingDays().length, 0);
  sent.length = 0;
  const rec = sales => h.rank.submitRecord({ mode: 'endless', nickname: 'a', sales, days: 1, served: 1, maxCombo: 1 });
  const a = rec(100); await wait(); const b = rec(200); await wait(); release(); await a; await b;
  assert.deepEqual(sent, [100, 200]);
});

test('14번 오래 연결이 끊겨도 하루 기록 60개를 넘겨 보관한다', async () => {
  const h = rankHarness({ fetchImpl: async () => { throw new Error('offline'); } });
  for (let i = 0; i < 70; i++) await h.rank.logDay({ mode: 'endless', runId: '00000000000000aa', nickname: 'a', day: i + 1, daySales: 1, total: i + 1, served: 1, maxCombo: 1, won: true });
  assert.equal(h.rank.pendingDays().length, 70);
});

test('14번 10일 장사 기록은 성공한 날의 서빙을 모두 더하고 가장 큰 콤보를 쓴다', () => {
  const api = bungeoCoreHarness({ logDayToRank() {} });
  Object.assign(api.run, { mode: 'tenDay', day: 10, goal: 1000, sales: 4000, total: 9000, served: 14, best: 6, prevServed: 115, prevBest: 21 });
  api.finishDayNow();
  assert.equal(api.run.record.served, 129);
  assert.equal(api.run.record.maxCombo, 21);
});

test('14번 순위표·안내·연출: 내 줄만 (나), 못 채운 날 안내, 무한 장사는 카드 없이 축하', () => {
  assert.match(gameJs, /mine=!!me&&Number\(me\.place\)===Number\(row\.place\)&&Number\(me\.sales\)===Number\(row\.sales\)/);
  assert.match(gameJs, /오늘 기록을 쌓아 두었어요\. 순위표에는 목표를 채운 날 올라가요\./);
  assert.match(gameJs, /celebrate\(celebrateTier\(was,'endless'\),true\)/);
  assert.match(gameJs, /function rescueEndless\(\)/);
});

// ---------------- 2026-12-24 하루 2배·손님 음성 ----------------
test('14번 하루 2배: 무한 장사 하루도 120초, 옛 저장 판(60초)은 저장된 길이 그대로 이어서', () => {
  assert.match(gameJs, /const ENDLESS_DAY=120;/);
  assert.match(gameJs, /dayLen:mode==='endless'\?ENDLESS_DAY:daySeconds\(day\)/);
  const api = bungeoCoreHarness();
  Object.assign(api.run, { mode: 'endless', day: 1, dayLen: 120, time: 90 + 119.9, customers: [], molds: [], sales: 100 });
  api.tick(0.05); assert.equal(api.run.day, 1, '120초가 안 됐으면 아직 1일째');
  api.tick(0.1); assert.equal(api.run.day, 2, '120초가 지나면 2일째');
  const old = bungeoCoreHarness();
  Object.assign(old.run, { mode: 'endless', day: 1, dayLen: 60, time: 90 + 59.95, customers: [], molds: [] });
  old.tick(0.1); assert.equal(old.run.day, 2, '옛 판은 60초 하루 그대로');
});

const voiceJs = (() => { try { return readFileSync(join(dir, 'js/voice.js'), 'utf8'); } catch { return ''; } })();
function voiceRig({ voices = [{ lang: 'ko-KR', name: 'Google 한국의' }], speaking = false } = {}) {
  const spoken = []; let cancels = 0;
  const synth = { speaking, pending: false, getVoices: () => voices, speak: u => { spoken.push(u); }, cancel: () => { cancels++; spoken.length = 0; }, addEventListener() {} };
  function Utterance(text) { this.text = text; }
  const ctx = { speechSynthesis: synth, SpeechSynthesisUtterance: Utterance, console };
  ctx.window = ctx;
  vm.runInNewContext(voiceJs, ctx, { filename: 'bungeoppang/js/voice.js' });
  let on = true;
  const v = ctx.BungeoVoice.create({ enabled: () => on });
  return { v, spoken, synth, cancels: () => cancels, setOn: x => { on = x; } };
}

test('14번 손님 음성: 손님이 오면 "사랑합니다. 무엇을 드릴까요?" 다음에 손님이 주문을 말한다', () => {
  assert.ok(voiceJs, 'js/voice.js 있음');
  const r = voiceRig();
  assert.equal(r.v.arrive({ person: 6, flavorName: '슈크림', count: 2 }), true);
  assert.equal(r.spoken[0].text, '사랑합니다. 무엇을 드릴까요?');
  assert.match(r.spoken[1].text, /^슈크림/);
  assert.match(r.spoken[1].text, /두 개/);
  assert.equal(r.spoken[0].lang, 'ko-KR');
  assert.ok(r.spoken[0].rate < 1, '편안하게 조금 느리게');
  assert.ok(r.spoken[1].pitch > r.spoken[0].pitch, '아이 손님은 목소리가 높다');
  for (const n of [1, 3, 4, 5]) assert.match(r.v.orderLine('팥', n), new RegExp(['', '한 개', '', '세 개', '네 개', '다섯 개'][n]));
});

test('14번 손님 음성: 특별 손님(실제 선생님)은 본인 목소리를 흉내 내지 않고 기본 목소리, 손님이 몰리면 겹치지 않게 건너뜀', () => {
  const r = voiceRig();
  r.v.arrive({ vip: 1, flavorName: '팥', count: 5 });
  assert.equal(r.spoken[1].pitch, 1); assert.equal(r.spoken[1].rate, r.spoken[0].rate);
  const busy = voiceRig({ speaking: true });
  busy.synth.pending = true;
  assert.equal(busy.v.arrive({ person: 0, flavorName: '팥', count: 1 }), false, '앞 손님 말이 밀려 있으면 이번 손님은 말없이 말풍선만');
  assert.equal(busy.spoken.length, 0);
  const one = voiceRig({ speaking: true });
  one.v.arrive({ person: 0, flavorName: '팥', count: 1 });
  assert.equal(one.spoken.length, 1, '앞 말이 아직 나오는 중이면 인사는 빼고 주문만');
});

test('14번 손님 음성: 효과음을 끄거나 한국어 목소리가 없는 기기·음성 기능이 없는 브라우저에서는 조용히', () => {
  const off = voiceRig(); off.setOn(false);
  assert.equal(off.v.arrive({ person: 0, flavorName: '팥', count: 1 }), false);
  assert.equal(off.spoken.length, 0);
  const noKo = voiceRig({ voices: [{ lang: 'en-US', name: 'Samantha' }] });
  assert.equal(noKo.v.arrive({ person: 0, flavorName: '팥', count: 1 }), false, '영어 목소리로 한국어를 읽게 두지 않음');
  const ctx = { console }; ctx.window = ctx;
  vm.runInNewContext(voiceJs, ctx);
  assert.equal(ctx.BungeoVoice.create({ enabled: () => true }).arrive({ person: 0, flavorName: '팥', count: 1 }), false);
  const r = voiceRig(); r.v.arrive({ person: 0, flavorName: '팥', count: 1 }); r.v.stop();
  assert.equal(r.cancels(), 1, '일시정지·장사 마감 때 말 멈춤');
});

test('14번 손님 음성 연결: 손님·특별 손님이 올 때 말하고, 일시정지·화면 이동 때 멈추며, 출처를 남긴다', () => {
  assert.match(html, /<script src="js\/voice\.js(\?v=[a-z0-9]+)?"><\/script>/);
  assert.ok(html.indexOf('js/voice.js') < html.indexOf('js/game.js'));
  assert.match(gameJs, /function speakArrival\(c\)/);
  const sp = gameJs.slice(gameJs.indexOf('function spawn()'), gameJs.indexOf('function start('));
  assert.match(sp, /speakArrival\(/);
  const av = gameJs.slice(gameJs.indexOf('function addVip('), gameJs.indexOf('function spawn()'));
  assert.match(av, /speakArrival\(c\)/);
  assert.match(gameJs, /if\(name!=='play'\)\s*voice\.stop\(\)/);
  const credits = readFileSync(join(dir, 'assets/audio/CREDITS.md'), 'utf8');
  assert.match(credits, /Web Speech API/);
  assert.match(credits, /흉내/);
});

test('14번 보관함 다듬기: 버리기 글자가 겹치지 않고, 진열 그림을 미리 받는다', () => {
  assert.match(showcaseCss, /\.counter button\[data-action=trash\]\{padding-bottom:/);
  const pre = gameJs.slice(gameJs.indexOf('function preloadArt'), gameJs.indexOf('function pourFx'));
  assert.match(pre, /'showcase\/rack-lower'/);
  assert.match(pre, /'showcase\/bun-'\+f\+'-golden'/);
});

test('14번 보온함 칠판: 트레이 왼쪽 작은 칠판에 맛별 남은 개수를 분필 글씨로, 열린 맛만, 0개는 흐리게', () => {
  const api = bungeoCoreHarness();
  assert.equal(typeof api.chalkLines, 'function');
  api.levels[1] = 0; api.levels[2] = 0;   // 고구마·피자 잠김
  const tray = [{ flavor: 1, quality: 1 }, { flavor: 1, quality: 1.2 }, { flavor: 2, quality: .8 }];
  assert.deepEqual(JSON.parse(JSON.stringify(api.chalkLines(tray))), [{ flavor: 1, label: '팥', n: 2 }, { flavor: 2, label: '슈크림', n: 1 }]);
  api.levels[1] = 1; api.levels[2] = 1;
  assert.deepEqual(JSON.parse(JSON.stringify(api.chalkLines(tray))).map(x => x.label + ' ' + x.n), ['팥 2', '슈크림 1', '고구마 0', '피자 0'], '열린 맛은 0개도 적음');
  api.levels[2] = 0;
  assert.deepEqual(JSON.parse(JSON.stringify(api.chalkLines([{ flavor: 4, quality: 1 }]))).map(x => x.label + ' ' + x.n), ['팥 0', '슈크림 0', '고구마 0', '피자 1'], '잠긴 맛이라도 보관 중이면 적음');
  assert.match(gameJs, /class="sc-board" aria-hidden="true"/);
  assert.match(gameJs, /class="sc-chalk\$\{l\.n\?'':' zero'\}"/);
  assert.match(showcaseCss, /@font-face\{font-family:'SeogwangChalk';src:url\(assets\/fonts\/nanum-pen-chalk\.woff2\) format\('woff2'\);font-display:swap/);
  assert.match(showcaseCss, /\.sc-chalk\.zero\{opacity:/);
  assert.match(showcaseCss, /\.sc-board\{[^}]*pointer-events:none/);
  assert.ok(existsSync(join(dir, 'assets/fonts/nanum-pen-chalk.woff2')));
  assert.ok(statSync(join(dir, 'assets/fonts/nanum-pen-chalk.woff2')).size < 20000, '글꼴은 쓰는 글자만 담아 가볍게');
  assert.match(readFileSync(join(dir, 'assets/fonts/NanumPenScript-OFL.txt'), 'utf8'), /SIL Open Font License/);
  assert.match(gameJs, /boardW=Math\.max\(52,/, '칠판 자리만큼 트레이를 오른쪽으로');
});

test('14번 이어하기(2026-12-25 선생님 말씀): 10일 장사가 끝나면 15일, 15일이 끝나면 30일로 이어 간다', () => {
  // 목표: 10일까지는 그대로, 그 뒤로는 하루 +1,500원씩(15일 64,500원, 30일 87,000원)
  const goalSrc = gameJs.match(/function getDayGoal\(day\)\s*\{[^\n]*\}/);
  const ctx = vm.createContext({});
  vm.runInContext(goalSrc[0] + '; globalThis.__goal = getDayGoal;', ctx);
  assert.deepEqual([1, 2, 10, 11, 15, 30].map(ctx.__goal), [6000, 17000, 57000, 58500, 64500, 87000]);
  for (let d = 2; d <= 30; d++) assert.ok(ctx.__goal(d) > ctx.__goal(d - 1));

  const api = bungeoCoreHarness();
  const { STAGES, stageEnd, rankModeOf } = api;
  assert.deepEqual([...STAGES], [10, 15, 30]);
  assert.deepEqual([1, 10, 11, 15, 16, 30].map(stageEnd), [10, 10, 15, 15, 30, 30]);
  assert.equal(rankModeOf({ mode: 'tenDay', day: 10 }), 'tenDay', '1~10일은 10일 장사 순위');
  assert.equal(rankModeOf({ mode: 'tenDay', day: 11 }), 'day15', '11~15일은 15일 장사 순위');
  assert.equal(rankModeOf({ mode: 'tenDay', day: 30 }), 'day30', '16~30일은 30일 장사 순위');
  assert.equal(rankModeOf({ mode: 'endless', day: 40 }), 'endless');

  // 10일 완주: 10일 기록이 남고, 이어 가는 데 필요한 입소문도 함께 기록한다
  api.run.mode = 'tenDay'; api.run.day = 10; api.run.goal = 57000; api.run.sales = 60000; api.run.total = 400000; api.run.buzz = 150; api.run.runId = 'aaaaaaaaaaaaaaaa';
  api.finishDayNow();
  assert.equal(api.screen(), 'final');
  const rec10 = api.store.records.tenDay[0];
  assert.deepEqual([rec10.days, rec10.sales, rec10.buzz, rec10.runId, !!rec10.cont], [10, 460000, 150, 'aaaaaaaaaaaaaaaa', false]);

  // 같은 별명의 끝난 기록만 이어 갈 수 있고, 한 기록은 한 번만 이어 간다
  api.store.nickname = '붕어왕'; rec10.nickname = '붕어왕';
  api.store.records.tenDay.push({ nickname: '다른사람', sales: 999999, days: 10 }, { nickname: '붕어왕', sales: 50000, days: 7 });
  assert.equal(api.continuable(), rec10, '같은 별명, 10일을 다 채운 기록');
  rec10.cont = true;
  assert.equal(api.continuable(), null, '이미 이어 간 기록은 다시 이어 가지 않음');
  rec10.cont = false;

  // 15일 장사 중(11일차) 하루를 마치면 15일 순위로 기록되고, 15일차를 채우면 15일 완주 기록이 남는다
  api.openScreen('play'); api.run.day = 15; api.run.goal = 64500; api.run.sales = 80000; api.run.total = 800000; api.run.buzz = 300;
  api.finishDayNow();
  assert.equal(api.screen(), 'final');
  assert.equal(api.store.records.day15.length, 1, '15일 장사 기록');
  assert.equal(api.store.records.day15[0].days, 15);
  assert.equal(api.store.records.tenDay.length, 3, '10일 기록은 그대로');
  api.commitRecord('붕어왕');
  assert.equal(api.store.records.day15[0].nickname, '붕어왕');
  assert.equal(api.continuable(), api.store.records.day15[0], '15일을 마친 기록이 먼저 30일로 이어진다');

  // 30일을 마치면 더 이어 갈 장사는 없다
  api.openScreen('play'); api.run.day = 30; api.run.goal = 87000; api.run.sales = 120000; api.run.total = 2000000;
  api.finishDayNow();
  assert.equal(api.store.records.day30.length, 1);
  api.store.records.day15[0].cont = true; rec10.cont = true;
  assert.equal(api.continuable(), null, '30일 기록은 이어 가지 않음');

  // 하루를 실패하면 다음 단계로 넘어가지 않는다
  api.openScreen('play'); api.run.day = 10; api.run.goal = 57000; api.run.sales = 1000; api.run.total = 0;
  api.finishDayNow();
  assert.equal(api.screen(), 'summary', '목표를 못 채운 10일차는 같은 날 재도전');

  // 화면: 완주 화면의 이어 가기 버튼, 타이틀의 이어 가기 버튼, 순위표 탭
  assert.match(gameJs, /btn\('cont',nextStage\(run\.day\)\+'일 장사로 이어가기'\)/);
  assert.match(gameJs, /case 'cont':return continueRecord\(/);
  assert.match(gameJs, /\['tenDay','day15','day30','endless'\]\.map/);
  assert.match(html, /<button id="contStage" data-action="cont" hidden>/);
});

test('14번 이어하기 순위 서버: 15일·30일 장사는 따로 쌓여 10일 순위와 섞이지 않는다', () => {
  const rankJs = readFileSync(join(dir, 'js/rank.js'), 'utf8');
  assert.match(rankJs, /const MODES = \{ tenDay: 10, day15: 15, day30: 30, endless: 10000 \};/);
  const sql = readFileSync(join(__dirname, '..', 'supabase/migrations/20261226000500_bungeoppang_day15_day30.sql'), 'utf8');
  assert.match(sql, /p_mode not in \('tenDay', 'day15', 'day30', 'endless'\)/);
  assert.match(sql, /p_mode = 'day15' and p_day > 15/);
  assert.match(sql, /p_mode = 'day30' and p_day > 30/);
  assert.doesNotMatch(sql, /\b(delete|truncate|drop table)\b/i, '기존 기록을 지우지 않음');
});

test('14번 손님 음성(2026-12-25 선생님 말씀): 기기에 한국어 목소리가 여럿이면 손님마다 다른 목소리, 높낮이는 기계음처럼 들리지 않게 좁게', () => {
  const voices = [
    { lang: 'ko-KR', name: 'Korean (basic)' },
    { lang: 'ko-KR', name: 'Microsoft SunHi Online (Natural) - Korean' },
    { lang: 'ko-KR', name: 'Microsoft InJoon Online (Natural) - Korean' },
    { lang: 'ko-KR', name: 'Yuna (Enhanced)' },
    { lang: 'en-US', name: 'Samantha' }
  ];
  const r = voiceRig({ voices });
  const used = new Set();
  for (let p = 0; p < 13; p++) {
    r.spoken.length = 0;
    r.v.arrive({ person: p, flavorName: '팥', count: 1 });
    const greet = r.spoken[0], order = r.spoken[1];
    assert.equal(greet.voice.name, 'Microsoft SunHi Online (Natural) - Korean', '주인 목소리는 늘 같은 자연스러운 목소리');
    assert.match(order.voice.name, /Natural|Enhanced/, '자연스러운 목소리가 있으면 기본 목소리는 쓰지 않음');
    assert.ok(order.pitch >= 0.85 && order.pitch <= 1.25, p + '번 손님 높낮이 ' + order.pitch);
    assert.ok(order.rate >= 0.85 && order.rate <= 1.08, p + '번 손님 빠르기 ' + order.rate);
    used.add(order.voice.name);
  }
  assert.equal(used.size, 3, '자연스러운 목소리 셋을 손님마다 나눠 씀');
  // 특별 손님은 가게 주인 목소리 그대로
  r.spoken.length = 0; r.v.arrive({ vip: 2, flavorName: '팥', count: 3 });
  assert.equal(r.spoken[1].voice.name, r.spoken[0].voice.name);
  // 목소리가 하나뿐인 기기는 그 목소리로 높낮이만 조금씩
  const one = voiceRig();
  one.v.arrive({ person: 6, flavorName: '팥', count: 1 });
  assert.equal(one.spoken[1].voice.name, 'Google 한국의');
});

test('14번 장사 마감 멜로디(2026-12-25 선생님 말씀): 하루 장사가 끝나면 새로 지은 따뜻한 멜로디로 마무리, 배경음을 끄면 조용히', () => {
  const p = join(dir, 'assets/audio/closing-melody.mp3');
  assert.ok(existsSync(p));
  assert.ok(readFileSync(p).length < 250000, '작은 파일');
  const make = readFileSync(join(dir, 'assets/audio/closing-melody.make.py'), 'utf8');
  assert.match(make, /새로 지은 곡/);
  const credits = readFileSync(join(dir, 'assets/audio/CREDITS.md'), 'utf8');
  assert.match(credits, /closing-melody\.mp3/);
  assert.match(credits, /수고했어 오늘도/, '저작권 때문에 본뜨지 않았다고 적어 둠');
  const plays = [];
  class FakeAudio { constructor(src) { this.src = src; this.currentTime = 5; } play() { plays.push(this.src); return Promise.resolve(); } pause() { plays.push('pause'); } }
  const timers = [];
  const api = bungeoCoreHarness({ Audio: FakeAudio, setTimeout: fn => timers.push(fn) });
  api.run.mode = 'tenDay'; api.run.day = 3; api.run.goal = 22000; api.run.sales = 1000;
  api.finishDayNow(); timers.forEach(fn => fn());
  assert.deepEqual(plays, ['assets/audio/closing-melody.mp3'], '목표를 못 채운 날도 위로 멜로디');
  api.data.music = false; plays.length = 0; timers.length = 0;
  api.openScreen('play'); api.finishDayNow(); timers.forEach(fn => fn());
  assert.deepEqual(plays, [], '배경음을 끄면 멜로디도 없음');
  assert.match(gameJs, /if\(name==='play'\|\|name==='title'\)stopClosing\(\);/, '다음 날을 시작하면 멜로디를 멈춤');
});

function clipRig({ fail = [], voices = [{ lang: 'ko-KR', name: 'Google 한국의' }] } = {}) {
  const r = voiceRig({ voices });
  const played = []; const els = [];
  class FakeAudio {
    constructor() { this.src = ''; this.paused = true; this.listeners = {}; els.push(this); }
    addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); }
    emit(t) { (this.listeners[t] || []).slice().forEach(fn => fn()); }
    play() { this.paused = false; played.push(this.src); if (fail.some(f => this.src.includes(f))) { const e = this; return Promise.reject(new Error('x')).catch(err => { e.emit('error'); throw err; }); } return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  const ctx = { speechSynthesis: r.synth, SpeechSynthesisUtterance: function (t) { this.text = t; }, console, Audio: FakeAudio };
  ctx.window = ctx;
  vm.runInNewContext(voiceJs, ctx, { filename: 'bungeoppang/js/voice.js' });
  const spoken = r.synth.speak ? [] : [];
  r.synth.speak = u => spoken.push(u);
  let on = true;
  const v = ctx.BungeoVoice.create({ enabled: () => on, clipBase: 'assets/voice/' });
  return { v, played, els, spoken, setOn: x => { on = x; } };
}

test('14번 새 손님 목소리(2026-12-26 "둘다 올려"): 미리 만든 음성 파일로 사장님 인사 다음 손님 주문, 못 받으면 기기 목소리', async () => {
  const dirV = join(dir, 'assets/voice');
  // 손님 13종 × 맛 4 × 1~4개 + 특별 손님 5명 × 맛 4 + 인사
  for (let p = 0; p < 13; p++) for (let f = 1; f <= 4; f++) for (let n = 1; n <= 4; n++) assert.ok(existsSync(join(dirV, `v${p}-${f}-${n}.mp3`)), `v${p}-${f}-${n}`);
  for (let k = 0; k < 5; k++) for (let f = 1; f <= 4; f++) assert.ok(existsSync(join(dirV, `vip${k}-${f}.mp3`)));
  assert.ok(existsSync(join(dirV, 'greet.mp3')));
  const total = readdirSync(dirV).filter(n => n.endsWith('.mp3')).reduce((s, n) => s + statSync(join(dirV, n)).size, 0);
  assert.ok(total < 3000000, '음성 파일 합계 3MB 아래: ' + total);

  const r = clipRig();
  assert.equal(r.v.arrive({ person: 6, flavor: 2, flavorName: '슈크림', count: 3 }), true);
  assert.deepEqual(r.played, ['assets/voice/greet.mp3']);
  r.els[0].emit('ended');
  assert.deepEqual(r.played, ['assets/voice/greet.mp3', 'assets/voice/v6-2-3.mp3'], '인사가 끝나면 주문');
  assert.equal(r.spoken.length, 0, '파일이 있으면 기기 목소리는 쓰지 않음');
  // 앞 손님 말이 끝나기 전에 온 손님은 말없이(말이 쌓이지 않게)
  assert.equal(r.v.arrive({ person: 1, flavor: 1, flavorName: '팥', count: 1 }), false);
  r.els[0].emit('ended');
  assert.equal(r.v.arrive({ person: 1, flavor: 1, flavorName: '팥', count: 1 }), true, '말이 끝나면 다음 손님은 말함');
  // 특별 손님은 선생님 목소리를 흉내 내지 않은 일반 목소리 파일, 개수가 5가 아니면 기기 목소리
  const vip = clipRig();
  vip.v.arrive({ vip: 3, flavor: 4, flavorName: '피자', count: 5 }); vip.els[0].emit('ended');
  assert.equal(vip.played[1], 'assets/voice/vip3-4.mp3');
  // 손님 목소리·효과음을 끄면 아무 소리도 없음
  const off = clipRig(); off.setOn(false);
  assert.equal(off.v.arrive({ person: 0, flavor: 1, flavorName: '팥', count: 1 }), false);
  assert.equal(off.played.length, 0);
  // 파일을 못 받으면 기기 목소리로 같은 말을 함
  const bad = clipRig({ fail: ['greet.mp3'] });
  bad.v.arrive({ person: 0, flavor: 1, flavorName: '팥', count: 2 });
  await new Promise(res => setTimeout(res, 0));
  assert.equal(bad.spoken.length, 2, '인사와 주문을 기기 목소리로');
  assert.match(bad.spoken[1].text, /두 개/);
  // 멈춤
  const st = clipRig(); st.v.arrive({ person: 0, flavor: 1, flavorName: '팥', count: 1 }); st.v.stop();
  assert.equal(st.els[0].paused, true);
  // 게임에서 맛 번호를 넘기고, 설정에 AI로 만든 목소리라고 알린다(Supertonic 라이선스 조건)
  assert.match(gameJs, /voice\.arrive\(\{person:c\.person,vip:c\.vip,flavor:c\.flavor,flavorName:names\[c\.flavor\],count:c\.count\}\)/);
  assert.match(gameJs, /clipBase:'assets\/voice\/'/);
  assert.match(gameJs, /손님 목소리는 AI\(Supertonic 3\)로 만들었어요/);
  const credits = readFileSync(join(dir, 'assets/audio/CREDITS.md'), 'utf8');
  assert.match(credits, /Supertonic 3/); assert.match(credits, /OpenRAIL-M/); assert.match(credits, /AI로 만들었/);
  assert.ok(existsSync(join(dirV, 'lines.tsv')));
});
