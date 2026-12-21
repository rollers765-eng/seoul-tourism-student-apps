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
  'mold-empty.png', 'mold-batter.png', 'mold-filling.png', 'mold-filling-custard.png', 'mold-filling-sweetpotato.png', 'mold-filling-pizza.png', 'mold-golden.png', 'mold-burnt.png',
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
  assert.match(gameJs, /m\.progress>=82&&m\.progress<=94/, '황금빛 구간 82~94%');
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
    assert.equal(img[25], 6, key + ' RGBA(PNG color type 6)');
  }
  // 다른 상태(golden·burnt 등)는 data-flavor와 무관하게 기존 이미지를 쓴다
  for (const key of ['custard', 'sweetpotato', 'pizza']) {
    assert.doesNotMatch(css, new RegExp('\\.golden\\[data-flavor=' + key + '\\]'), key + ' golden 덮어쓰기 금지');
  }
});

test('14번 README: 플레이 방법·상점·저장·에셋·비공개 테스트 안내가 있다', () => {
  assert.match(readme, /bungeoppang\//);
  assert.match(readme, /assets/);
  assert.match(readme, /storage|저장|localStorage/i);
  assert.match(readme, /noindex|비공개|오락실/);
  assert.match(readme, /Astra|아스트라|6\.3/);
});

// 오디오 구현의 내부 변수 대신 공개 호출, 생성된 노드, 모의 시간만 관찰한다.
function audioHarness({ resumeReject = false, ctorThrow = false } = {}) {
  const listeners = {};
  const intervals = new Map();
  const timeouts = new Map();
  let nextTimer = 1;
  let now = 0;
  const calls = { contexts: 0, resumes: 0, suspends: 0, oscillators: [], gains: [] };
  const document = {
    hidden: false,
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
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
      resume() { calls.resumes++; if (resumeReject) return Promise.reject(new Error('blocked')); context.state = 'running'; return Promise.resolve(); },
      suspend() { calls.suspends++; context.state = 'suspended'; return Promise.resolve(); },
      createOscillator() {
        const osc = { type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect(node) { this.connected = node; return node; }, disconnect() { this.disconnected = true; }, start(t) { this.started = t; }, stop(t) { this.stopped = t; } };
        calls.oscillators.push(osc); return osc;
      },
      createGain() {
        const gain = { values: [], gain: { value: 1, cancelScheduledValues() {}, setValueAtTime(v, t) { gain.values.push(v); }, exponentialRampToValueAtTime(v, t) { gain.values.push(v); }, linearRampToValueAtTime(v, t) { gain.values.push(v); } }, connect(node) { this.connected = node; return node; }, disconnect() {} };
        calls.gains.push(gain); return gain;
      }
    };
    calls.contexts++;
    return context;
  }
  const window = {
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
  return { audio: context.BungeoAudio, document, calls, context, advanceTimers, activeIntervals: () => intervals.size, intervalIds: () => [...intervals.keys()] };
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

test('independent front/rear clocks and nonstacking gold premium',()=>{
  const vm=require('node:vm');
  const sandbox={};
  const cooking=gameJs.slice(gameJs.indexOf('function tapMold'),gameJs.indexOf('function markup('));
  vm.runInNewContext(`
  const prices=[0,500], levels=[0,0,0,0], names=['','팥'], audio=new Proxy({},{get:()=>()=>{}}), data={visits:[0],cash:0};
  const store={records:{tenDay:[],endless:[]}}, empty=()=>({state:'empty',progress:0,flavor:0}), capacity=()=>8, $=()=>null;
  const run={mode:'tenDay',day:1,time:60,molds:[empty()],customers:[],tray:[],served:0,best:0,combo:0,fever:0,perfect:0,hearts:3,next:100,tool:1,sales:0,total:0,goal:6000};
  let screen='play',elapsed=0;
  const money=n=>n,toast=()=>{},render=()=>{},save=()=>{},spawn=()=>{},openScreen=n=>screen=n;
  ${cooking}
  globalThis.api={run,tapMold,tick,serveCustomer,finishDayNow,data,store,screen:()=>screen};
  `,sandbox);
  const {run,tapMold,tick,serveCustomer,finishDayNow,data,store,screen}=sandbox.api;
  tapMold(0);tapMold(0);tick(2);assert.equal(run.molds[0].state,'topping');assert.equal(run.molds[0].progress,0);
  tapMold(0);tick(6);tapMold(0);assert.equal(run.molds[0].state,'flipped');assert.equal(run.molds[0].progress,0);
  tapMold(0);assert.equal(run.tray.length,0);
  tick(7);tapMold(0);assert.equal(run.tray[0].quality,1.1);
  run.customers.push({id:1,flavor:1,count:1,person:0});serveCustomer(1);
  assert.equal(run.sales,575);
  tapMold(0);tapMold(0);tapMold(0);tick(6);tapMold(0);tick(11);tapMold(0);assert.equal(run.tray.length,0);
  data.run=run;finishDayNow();assert.equal(screen(),'final');assert.equal(data.run,null);assert.equal(store.records.tenDay.length,0);
});
