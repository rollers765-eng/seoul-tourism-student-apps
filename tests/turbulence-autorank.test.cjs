// 별명과 학과를 한 번 정하면 다음 판부터 기록이 저절로 올라간다.
// 실제 game.js, rank.js, progress.js, rules.js를 가짜 화면과 가짜 서버에 붙여 돌린다.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const dir = path.join(__dirname, '../turbulence'), read = f => fs.readFileSync(path.join(dir, f), 'utf8'), html = read('index.html');
const settle = async () => { for (let i = 0; i < 60; i++) await new Promise(r => setImmediate(r)); };
const memory = () => { const m = new Map(); return {getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v))}; };

function element(id, hidden = false) {
  const on = {}; let kids;
  return {
    id, hidden, type: 'button', textContent: '', value: '', className: '', checked: false, disabled: false, dataset: {}, scrollTop: 0, offsetWidth: 0, offsetHeight: 0,
    style: {setProperty() {}}, classList: {add() {}, remove() {}, toggle() {}},
    get children() { return kids ||= [0, 1, 2].map(() => element('')); },
    addEventListener(type, f) { (on[type] ||= []).push(f); }, fire(type) { for (const f of on[type] || []) f({preventDefault() {}, target: this}); },
    setAttribute() {}, replaceChildren() {}, append() {}, focus() {}, remove() {}, closest() { return this; }, getBoundingClientRect: () => ({bottom: 0}),
  };
}
// 서버는 발급한 판을 한 번만 저장한다. taken에 있는 별명은 다른 학생이 쓰는 별명이다.
function open({storage = memory(), taken = [], online = true} = {}) {
  const w = {storage, taken, online, time: 1e9, submits: [], saved: new Map(), score: 1200, issued: 0}, els = {}, clicks = [], doc = {};
  const $ = id => els[id] ||= element(id, new RegExp(`id="${id}"[^>]*\\shidden[\\s>]`).test(html));
  const body = element('body'); let frame;
  const g = {
    console, Math, JSON, Promise, crypto: webcrypto, localStorage: storage, innerWidth: 390,
    location: {hostname: 'rollers765-eng.github.io', pathname: '/seoul-tourism-student-apps/turbulence/'},
    document: {body, hidden: false, getElementById: $, querySelector: () => null, querySelectorAll: () => [], createElement: () => element(''), addEventListener: (t, f) => t === 'click' ? clicks.push(f) : (doc[t] = f)},
    matchMedia: () => ({matches: false}), addEventListener() {}, setInterval() {}, clearTimeout() {}, performance: {now: () => w.time},
    setTimeout: (f, ms) => { w.time += ms; queueMicrotask(f); }, requestAnimationFrame: f => { frame = f; },
    TurbScene: {create: () => ({supported: true, draw: () => null, restart() {}, setVenue() {}, setCalm() {}, resize() {}})},
    TurbAudio: {create: () => ({hold() {}, play() {}, venue() {}, rush() {}, unlock() {}, setMusic() {}, setSfx() {}})},
    TurbInput: {create: () => ({read: () => ({x: 0, z: 0}), reset() {}})},
    TurbClock: {create: () => ({state: 'done', count: 0, start() {}, tick() {}, pause() {}, resume() {}})},
    Replay: {create: () => ({push() {}, best: () => []}), player() {}},
  };
  vm.createContext(g); vm.runInContext('Date.now = () => clockNow()', Object.assign(g, {clockNow: () => w.time}));
  for (const f of ['venues', 'rules', 'progress', 'rank']) vm.runInContext(read(`js/${f}.js`), g);
  const make = g.Rules.createRound; g.Rules = {...g.Rules, createRound: o => Object.assign(make(o), o.practice ? {} : {score: w.score, delivered: w.score ? 5 : 0})};
  g.Rank.rpc = async (name, b) => {
    if (name === 'turbulence_submit') w.submits.push(b);
    await w.gate; if (!w.online) throw new Error('offline');
    if (name === 'turbulence_start') return {ok: true, ticket: 't' + ++w.issued};
    if (name !== 'turbulence_submit') return [];
    if (w.refuse) return {ok: false, reason: w.refuse};
    if (!w.saved.has(b.p_ticket)) { if (w.taken.includes(b.p_nickname)) return {ok: false, reason: 'nickname_in_use'}; w.saved.set(b.p_ticket, b); w.name = b.p_nickname; }
    return {ok: true, nickname: w.name, dept: b.p_dept, best: b.p_score, place: 1};
  };
  vm.runInContext(read('js/game.js'), g);
  w.$ = $; w.body = body; w.click = b => clicks.forEach(f => f({target: b})); w.press = data => w.click(Object.assign(element(''), {dataset: data}));
  w.dept = name => w.press({dept: name});
  w.frame = () => frame(w.time);
  w.play = async (practice = false) => { w.press({start: practice ? 'practice' : 'round'}); await settle(); w.time += 75000; w.frame(); await settle(); };
  w.sign = async (name, button = 'register') => { $(button === 'register' ? 'nickname' : 'newname').value = name; $(button).fire('submit'); await settle(); };
  w.rename = async name => { w.press({go: 'rename'}); await w.sign(name, 'rename'); };
  w.online$ = async v => { w.online = v; if (v) { doc.visibilitychange(); await settle(); } };
  w.saw = () => $('sent').textContent; return w;
}
const known = async o => { const w = open(o); w.dept('카페경영과'); await w.play(); await w.sign('구름토끼'); return w; };

test('처음에는 양식을 보여 주고, 다음 판부터 저절로 올라간다고 알린다', async () => {
  const w = open(); w.dept('카페경영과'); await w.play();
  assert.equal(w.$('register').hidden, false); assert.equal(w.submits.length, 0);
  assert.match(html.match(/<form id="register">([\s\S]*?)<\/form>/)[1], /다음 판부터.*저절로/);
  await w.sign('구름토끼'); assert.equal(w.saved.size, 1); assert.match(w.saw(), /구름토끼.*전체 1위.*다음 판부터.*저절로/); assert.equal(w.$('register').hidden, true);
});
test('두 번째 판은 누르지 않아도 한 번만 올라가고 순위와 최고점이 보인다', async () => {
  const w = await known(); w.score = 2300; await w.play();
  assert.equal(w.submits.length, 2); assert.equal(w.saved.size, 2); assert.equal(w.submits[1].p_score, 2300); assert.equal(w.submits[1].p_dept, '카페경영과');
  assert.equal(w.$('register').hidden, true); assert.match(w.saw(), /「구름토끼」.*1위.*2,300점/);
});
test('게임을 다시 열어도 저절로 올라간다', async () => {
  const {storage} = await known(), w = open({storage}); await w.play(); assert.equal(w.saved.size, 1); assert.equal(w.submits[0].p_nickname, '구름토끼');
});
test('학과가 없으면 저절로 올리지 않고 양식을 보여 준다', async () => {
  const w = open(); await w.play(); await w.sign('구름토끼'); assert.equal(w.submits.length, 0); assert.match(w.saw(), /학과를 골라/);
  await w.play(); assert.equal(w.submits.length, 0); assert.equal(w.$('register').hidden, false);
});
test('연습과 0점 판은 올리지 않는다', async () => {
  const w = await known(); await w.play(true); assert.equal(w.submits.length, 1);
  w.score = 0; await w.play(); assert.equal(w.submits.length, 1); assert.match(w.saw(), /0점/); assert.equal(w.$('register').hidden, true);
});
test('등록 답을 기다리지 않고 다시 해도 별명을 다시 묻지 않는다', async () => {
  const w = open(); w.dept('외식조리과'); await w.play(); let free; w.gate = new Promise(r => { free = r; });
  await w.sign('구름토끼'); w.press({start: 'round'}); w.gate = null; free(); await settle(); await w.play();
  assert.equal(w.saved.size, 2); assert.equal(w.$('register').hidden, true);
});
test('연결이 끊기면 보관했다가 연결되면 한 번만 올린다', async () => {
  const w = await known(); w.press({start: 'round'}); await settle(); w.online = false; const p = w.submits.length;
  w.time += 75000; w.frame(); await settle();
  assert.match(w.saw(), /보관했어요/); await w.online$(true); assert.equal(w.saved.size, 2); assert.equal(w.submits.length, p + 2); assert.match(w.saw(), /1위/);
  await w.online$(true); assert.equal(w.submits.length, p + 2);
});
test('온라인으로 시작하지 못한 판은 지금처럼 안내한다', async () => {
  const w = await known(); w.online = false; await w.play(); assert.match(w.saw(), /온라인으로 시작하지 못해/); assert.equal(w.submits.length, 1); assert.equal(w.$('register').hidden, true);
});
test('서버가 거절한 판은 지금처럼 안내하고 다시 보내지 않는다', async () => {
  const w = await known(); w.refuse = 'invalid_round'; await w.play(); assert.match(w.saw(), /올리지 못했어요/); await w.online$(true); assert.equal(w.submits.length, 2);
});
test('저절로 올리는 중에 다시 보내기가 겹쳐도 한 번만 보낸다', async () => {
  const w = await known(); w.press({start: 'round'}); await settle(); let free; w.gate = new Promise(r => { free = r; }); w.time += 75000; w.frame(); await settle();
  await w.online$(true); w.$('register').fire('submit'); await settle(); w.gate = null; free(); await settle(); assert.equal(w.submits.length, 2); assert.equal(w.saved.size, 2);
});
test('별명을 바꾸면 다음 판부터 새 별명으로 올라간다', async () => {
  const w = await known(); await w.play(); assert.equal(w.$('rename-done').hidden, false); assert.equal(w.submits.length, 2);
  await w.rename('새구름'); assert.match(w.$('renamed').textContent, /다음 판부터 「새구름」/); assert.equal(w.submits.length, 2);
  await w.play(); assert.equal(w.submits[2].p_nickname, '새구름'); assert.match(w.saw(), /새구름/);
});
test('올리는 중에 별명을 바꿔도 새 별명이 옛 별명으로 되돌아가지 않는다', async () => {
  const w = await known(); w.press({start: 'round'}); await settle(); let free; w.gate = new Promise(r => { free = r; }); w.time += 75000; w.frame(); await settle();
  await w.rename('새구름'); w.gate = null; free(); await settle(); await w.play(); assert.equal(w.submits[2].p_nickname, '새구름');
});
test('바꾼 별명을 이미 쓰고 있으면 양식을 다시 보여 주고 기록을 지킨다', async () => {
  const w = await known({taken: ['인기별명']}); await w.rename('인기별명'); await w.play();
  assert.match(w.saw(), /이미 쓰는 별명/); assert.equal(w.$('register').hidden, false); assert.equal(w.saved.size, 1);
  await w.sign('새구름'); assert.equal(w.saved.size, 2); await w.play(); assert.equal(w.submits[w.submits.length - 1].p_nickname, '새구름'); assert.equal(w.saved.size, 3);
});
test('쓸 수 없는 별명으로는 바꾸지 않는다', async () => {
  const w = await known(); await w.rename('20240101'); await w.play(); assert.equal(w.submits[1].p_nickname, '구름토끼');
});
test('보관한 기록이 있을 때 별명을 바꾸면 그 기록도 새 별명으로 올라간다', async () => {
  const w = await known(); w.press({start: 'round'}); await settle(); w.online = false; w.time += 75000; w.frame(); await settle();
  await w.rename('새구름'); await w.online$(true); assert.equal(w.saved.size, 2); assert.equal(w.submits[w.submits.length - 1].p_nickname, '새구름');
});
test('처음 화면에서도 별명을 확인하고 바꿀 수 있다', async () => {
  const w = open(); assert.equal(w.$('rename-open').hidden, true); w.dept('카페경영과'); await w.play(); await w.sign('구름토끼'); w.press({home: ''});
  assert.equal(w.$('rename-open').hidden, false); assert.match(w.$('rename-open').textContent, /구름토끼/); await w.rename('새구름'); w.press({home: ''}); assert.match(w.$('rename-open').textContent, /새구름/);
});
test('결과 화면에서 연 별명 바꾸기는 결과로 돌아간다', async () => {
  const w = await known(); w.press({go: 'rename'}); w.click(w.$('rename-back')); assert.equal(w.body.dataset.screen, 'done');
  w.press({home: ''}); w.press({go: 'rename'}); w.click(w.$('rename-back')); assert.equal(w.body.dataset.screen, 'title');
});
