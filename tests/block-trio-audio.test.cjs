// 브라우저 없이 음악과 효과음 코드가 끝까지 도는지 가짜 소리 장치로 확인한다.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {BT, dir} = require('./block-trio-load.cjs');

function fakeAudio() {
  const log = {nodes: [], osc: 0, src: 0, started: 0, targets: [], buffers: 0};
  const param = v => ({value: v, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime(x) { log.targets.push(x); }});
  const node = (kind, extra) => { const n = Object.assign({kind, connect() { return n; }, disconnect() {}}, extra); log.nodes.push(n); return n; };
  const ac = {
    currentTime: 0, sampleRate: 48000, state: 'running', destination: node('dest'),
    resume() { ac.state = 'running'; return Promise.resolve(); },
    createGain: () => node('gain', {gain: param(1)}),
    createOscillator: () => { log.osc++; return node('osc', {type: 'sine', frequency: param(440), detune: param(0), onended: null, start() { log.started++; }, stop() {}}); },
    createBufferSource: () => { log.src++; return node('src', {buffer: null, loop: false, playbackRate: param(1), start() { log.started++; }, stop() {}}); },
    createBiquadFilter: () => node('bq', {type: 'lowpass', frequency: param(350), Q: param(1), gain: param(0)}),
    createStereoPanner: () => node('pan', {pan: param(0)}),
    createConvolver: () => node('conv', {buffer: null, normalize: true}),
    createDynamicsCompressor: () => node('comp', {threshold: param(-24), knee: param(30), ratio: param(12), attack: param(.003), release: param(.25)}),
    createBuffer: (ch, len, rate) => { log.buffers++; const chans = Array.from({length: ch}, () => new Float32Array(len)); return {numberOfChannels: ch, length: len, sampleRate: rate, duration: len / rate, getChannelData: i => chans[i]}; },
  };
  return {ac, log};
}
const code = f => fs.readFileSync(path.join(dir, f), 'utf8');
const loadMusic = win => { win = win || {}; win.BT = BT; new Function('window', code('js/music.js'))(win); return win; };
const loadSound = () => { const {ac, log} = fakeAudio(); const win = {BT, AudioContext: function () { return ac; }}; new Function('window', code('js/sound.js'))(win); const snd = BT.sound(); snd.wake(); return {snd, ac, log}; };

test('세 곡은 빠르기·조성·장단·앞 악기가 서로 다르고 한 바퀴가 길다', () => {
  loadMusic();
  const t = Object.values(BT.TRACKS), sc = Object.keys(BT.TRACKS).map(n => BT.score(n));
  assert.equal(new Set(t.map(x => x.bpm)).size, 3);
  assert.equal(new Set(t.map(x => x.key)).size, 3);
  assert.equal(new Set(t.map(x => x.groove)).size, 3);
  assert.equal(new Set(t.map(x => x.lead)).size, 3);
  assert.deepEqual(Object.fromEntries(Object.entries(BT.TRACKS).map(([n, x]) => [n, x.key])), {luggage: 0, friends: 7, fruit: 5});
  for (const s of sc) { assert.equal(s.bars.length, 64); assert.ok(s.bars.length * 240 / s.bpm > 60); assert.ok(s.bars.some(b => b.part === 'B')); }
  assert.ok(BT.TRACKS.fruit.swing > 0 && BT.TRACKS.luggage.swing === 0);
});

test('배경음악은 세 게임 모두에서 소리를 내고, 빠르게·눌러서·멈춤이 먹는다', () => {
  loadMusic();
  for (const name of Object.keys(BT.TRACKS)) {
    const {ac, log} = fakeAudio(), m = BT.band(ac, ac.destination);
    m.start(name); assert.equal(m.playing, name); assert.ok(log.osc > 0, name);
    const n = log.osc; m.hurry(true); ac.currentTime = 5; m.duck(.5, .2); assert.ok(log.targets.includes(.5)); m.duck(); assert.ok(log.targets.length > 1);
    m.stop(); assert.equal(m.playing, '');
  }
});

test('곡을 바꾸거나 다시 켜도 앞 소리를 끊고 새로 시작한다', () => {
  loadMusic();
  const {ac, log} = fakeAudio(), m = BT.band(ac, ac.destination);
  m.start('luggage'); const n = log.osc; m.start('friends'); assert.equal(m.playing, 'friends'); assert.ok(log.osc > n);
  m.start('friends', true); assert.equal(m.playing, 'friends'); m.on = false; m.start('fruit'); assert.equal(m.playing, 'fruit'); m.stop();
});

test('효과음마다 소리가 나고, 효과음을 끄면 아무 소리도 나지 않는다', () => {
  const {snd, log} = loadSound();
  const calls = [['move', []], ['turn', []], ['hold', []], ['soft', []], ['land', []], ['drop', []], ['slam', []], ['lines', [2, 2, 1]], ['lines', [1, 1, 0]], ['match', [3, 4, true]], ['merge', [3, 2]], ['vanish', []], ['flight', []], ['level', []], ['rise', []], ['shake', []], ['shakeUp', []], ['wakeDoll', []], ['gold', []], ['goldTag', []], ['start', []], ['count', [false]], ['count', [true]], ['end', []], ['clear', []], ['record', []], ['tap', []], ['rankOk', []], ['chime', [3, 2]]];
  for (const [k, a] of calls) { const n = log.started; snd[k](...a); assert.ok(log.started > n, k); }
  snd.on = false; const n = log.started; for (const [k, a] of calls) snd[k](...a); assert.equal(log.started, n);
});

test('앱이 부르는 소리 이름은 모두 sound.js에 있다', () => {
  const {snd} = loadSound(), app = code('js/app.js');
  const names = new Set([...app.matchAll(/snd\.([a-zA-Z]+)/g)].map(m => m[1]));
  assert.ok(names.size > 20);
  for (const n of names) assert.ok(n in snd, `snd.${n}`);
});

// 화면 수정과 소리 수정을 합치다 연결이 빠진 적이 있어(2026-12-26), 동작마다 부르는 소리를 하나씩 맞춰 본다.
test('게임에서 일어나는 일마다 제 소리를 부른다', () => {
  const src = code('js/app.js').match(/\n  function hear\(e\) \{\n[\s\S]*?\n  \}\n/)[0];
  const hear = (name, e) => {
    const calls = [], snd = new Proxy({}, {get: (_, k) => (...a) => calls.push([k, ...a])}), no = () => {};
    new Function('name', 'e', 'snd', 'hand', 'best', 'G', 'store', 'stamp', 'letGo', 'finish', 'setTimeout', 'view', `let state, finger; ${src} hear(e);`)(name, e, snd, {locked: no, cancel: no}, {}, {}, {set: no}, no, no, no, no, null);
    return calls;
  };
  const cases = [
    ['luggage', {type: 'move'}, ['move']], ['luggage', {type: 'turn'}, ['turn']], ['luggage', {type: 'hold'}, ['hold']],
    ['luggage', {type: 'lock'}, ['land']], ['luggage', {type: 'lock', gold: true}, ['land'], ['goldTag']],
    ['luggage', {type: 'drop', n: 5}, ['slam']], ['luggage', {type: 'drop', n: 1}], ['luggage', {type: 'lines', combo: 2, n: 3, gold: 1}, ['lines', 2, 3, 1]],
    ['luggage', {type: 'flight'}, ['flight']], ['luggage', {type: 'clear'}, ['clear']], ['luggage', {type: 'over'}, ['play', ''], ['end']],
    ['friends', {type: 'pop', chain: 2, cells: [1, 2, 3, 4], lucky: true}, ['match', 2, 4, true]], ['friends', {type: 'level'}, ['level']],
    ['friends', {type: 'wake'}, ['wakeDoll']], ['friends', {type: 'gold'}, ['gold']], ['friends', {type: 'rise'}, ['rise']],
    ['fruit', {type: 'drop', level: 2}, ['drop']], ['fruit', {type: 'merge', level: 4, chain: 2}, ['merge', 4, 2]], ['fruit', {type: 'vanish'}, ['vanish']],
    ['fruit', {type: 'shake'}, ['shake']], ['fruit', {type: 'shakeUp'}, ['shakeUp']],
  ];
  for (const [name, e, ...want] of cases) assert.deepEqual(hear(name, e), want, `${name} ${e.type}`);
  const told = new Set(['luggage', 'friends', 'fruit'].flatMap(f => [...code(`js/${f}.js`).matchAll(/say\('(\w+)'/g)].map(m => m[1])));
  for (const type of told) assert.ok(cases.some(c => c[1].type === type), `${type} 소리를 확인하지 않았다`);
});

test('아래로 내리기는 손가락, 화면 버튼, 키보드 모두에서 소리가 난다', () => {
  assert.equal([...code('js/app.js').matchAll(/game\.soft\(\)/g)].length, 3);
  assert.equal([...code('js/app.js').matchAll(/snd\.soft\(\)/g)].length, 3);
});

test('소리는 리미터를 지나고 음악과 효과음이 따로 묶여 있다', () => {
  const {log} = loadSound();
  const comp = log.nodes.find(n => n.kind === 'comp'), gains = log.nodes.filter(n => n.kind === 'gain').map(n => n.gain.value);
  assert.ok(comp && comp.ratio.value >= 8 && comp.threshold.value <= -10);
  assert.ok(gains.includes(.72) && gains.includes(.82));
  assert.ok(log.buffers >= 2 && log.nodes.some(n => n.kind === 'conv'));
});

test('효과음 음은 게임 조성과 맞고, 소리 안내 문서가 있다', () => {
  const src = code('js/sound.js'), doc = code('AUDIO.md');
  const keys = /KEYS = \{luggage: (\d+), friends: (\d+), fruit: (\d+)\}/.exec(src);
  assert.ok(keys); for (const [i, n] of ['luggage', 'friends', 'fruit'].entries()) assert.equal(+keys[i + 1], BT.TRACKS[n].key);
  for (const n of ['해 질 녘 활주로', '인형들의 퍼레이드', '빙수 한 그릇']) assert.ok(doc.includes(n), n);
  assert.ok(/Web Audio/.test(doc) && /저작권/.test(doc));
});
