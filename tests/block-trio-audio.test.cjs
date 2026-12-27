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
    createDelay: () => node('delay', {delayTime: param(0)}),
    decodeAudioData: (b, ok) => { if (ok) ok({duration: 1.2, length: 1}); return Promise.resolve({duration: 1.2}); },
    createDynamicsCompressor: () => node('comp', {threshold: param(-24), knee: param(30), ratio: param(12), attack: param(.003), release: param(.25)}),
    createBuffer: (ch, len, rate) => { log.buffers++; const chans = Array.from({length: ch}, () => new Float32Array(len)); return {numberOfChannels: ch, length: len, sampleRate: rate, duration: len / rate, getChannelData: i => chans[i]}; },
  };
  return {ac, log};
}
const code = f => fs.readFileSync(path.join(dir, f), 'utf8');
const loadMusic = win => { win = win || {}; win.BT = BT; new Function('window', code('js/music.js'))(win); return win; };
const loadSound = () => { const {ac, log} = fakeAudio(); const win = {BT, AudioContext: function () { return ac; }}; new Function('window', code('js/sound.js'))(win); const snd = BT.sound(); snd.wake(); return {snd, ac, log}; };
const voiceFetch = (calls) => async u => { calls.push(String(u)); return {ok: true, arrayBuffer: async () => new ArrayBuffer(8)}; };
const loadVoice = (win) => { win = win || {}; win.BT = BT; new Function('window', code('js/voice.js'))(win); return win; };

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
    ['luggage', {type: 'drop', n: 5}, ['slam']], ['luggage', {type: 'drop', n: 1}], ['luggage', {type: 'lines', combo: 2, n: 3, gold: 1}, ['lines', 2, 3, 1], ['speak', 'lines', {combo: 2, n: 3, gold: 1}]],
    ['luggage', {type: 'flight'}, ['flight'], ['speak', 'flight']], ['luggage', {type: 'clear'}, ['clear'], ['speak', 'clear']], ['luggage', {type: 'over'}, ['play', ''], ['end']],
    ['friends', {type: 'pop', chain: 2, cells: [1, 2, 3, 4], lucky: true}, ['match', 2, 4, true], ['speak', 'pop', {chain: 2, count: 4, lucky: true}]], ['friends', {type: 'level'}, ['level'], ['speak', 'level']],
    ['friends', {type: 'wake'}, ['wakeDoll']], ['friends', {type: 'gold'}, ['gold'], ['speak', 'gold']], ['friends', {type: 'rise'}, ['rise']],
    ['fruit', {type: 'drop', level: 2}, ['drop']], ['fruit', {type: 'merge', level: 4, chain: 2}, ['merge', 4, 2], ['speak', 'merge', {level: 4, chain: 2}]], ['fruit', {type: 'vanish'}, ['vanish']],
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

// ── 목소리 ──
test('목소리 규칙: 같은 말은 간격을 두고, 한 판에 정해진 횟수만, 중요한 말은 바로 한다', () => {
  loadVoice();
  let t = 0; const desk = BT.voiceDesk({now: () => t});
  assert.equal(desk.ask('start'), 'start');
  assert.equal(desk.ask('start'), '', 'start는 한 판에 한 번');
  t = 500; assert.equal(desk.ask('lines', {n: 3}), '', '말 사이 간격');
  t = 3000; assert.equal(desk.ask('lines', {n: 3}), 'three');
  desk.played(1.1);
  t = 5000; assert.equal(desk.ask('lines', {n: 2}), '', '말이 끝난 뒤 숨 돌릴 틈');
  t = 5200; assert.equal(desk.ask('lines', {n: 2}), 'two');
  t = 5300; assert.equal(desk.ask('clear', {track: 'fruit'}), 'melon', 'pri 2는 바로');
  t = 8000; assert.equal(desk.ask('lines', {n: 2}), '', '같은 말은 더 길게 쉰다');
  t = 15300; assert.equal(desk.ask('lines', {n: 2}), 'two');
  t = 19000; assert.equal(desk.ask('lines', {n: 2}), '', '두 번뿐');
  desk.reset(); t = 20000; assert.equal(desk.ask('start'), 'start');
  const d2 = BT.voiceDesk({now: () => 0}); assert.equal(d2.ask('lines', {n: 1}), ''); assert.equal(d2.ask('pop', {chain: 1, count: 3}), '');
  assert.equal(d2.ask('merge', {level: 4, chain: 1}), '');
});

test('목소리 규칙: 일어난 일에 맞는 말을 고른다', () => {
  loadVoice();
  const pick = (e, i) => { const d = BT.voiceDesk({now: () => 0}); return d.ask(e, i || {}); };
  const L = (i) => BT.voiceDesk({now: () => 0}).ask('lines', i), P = (i) => BT.voiceDesk({now: () => 0}).ask('pop', i), M = (i) => BT.voiceDesk({now: () => 0}).ask('merge', i);
  assert.equal(L({n: 2}), 'two'); assert.equal(L({n: 1, gold: 2}), 'gold'); assert.equal(L({n: 1, combo: 3}), 'combo');
  assert.equal(L({n: 1, combo: 2}), 'nice'); assert.equal(L({n: 1, combo: 6}), 'combo'); assert.equal(L({n: 1, combo: 10}), 'great'); assert.equal(L({n: 1, combo: 1}), '');
  assert.equal(P({lucky: true, chain: 1, count: 3}), 'lucky'); assert.equal(P({chain: 3, count: 3}), 'chain');
  assert.equal(P({chain: 1, count: 5}), 'great'); assert.equal(P({chain: 2, count: 3}), 'nice'); assert.equal(P({chain: 1, count: 3}), '');
  assert.equal(M({level: 9, chain: 1}), 'big'); assert.equal(M({level: 4, chain: 3}), 'chain'); assert.equal(M({level: 7, chain: 1}), 'great'); assert.equal(M({level: 5, chain: 1}), '');
  assert.equal(pick('level'), 'level'); assert.equal(pick('flight'), 'great'); assert.equal(pick('gold'), 'gold'); assert.equal(pick('careful'), 'careful');
  assert.equal(pick('clear', {track: 'fruit'}), 'melon'); assert.equal(pick('clear', {track: 'luggage'}), 'clear'); assert.equal(pick('record'), 'record');
  assert.equal(pick('over', {quick: true}), 'over2'); assert.equal(pick('over', {quick: false}), 'over');
});

test('목소리 파일: 말마다 mp3가 있고, 대본과 맞으며, 용량이 작다', () => {
  loadVoice();
  const dirV = path.join(dir, 'audio/voice'), tsv = fs.readFileSync(path.join(dirV, 'lines.tsv'), 'utf8').trim().split('\n').map(l => l.split('\t'));
  let bytes = 0;
  for (const id of BT.VOICE_IDS) {
    const p = path.join(dirV, id + '.mp3'), st = fs.statSync(p);
    assert.ok(st.size > 800, id + '.mp3 ' + st.size); bytes += st.size;
    const row = tsv.find(r => r[0] === id + '.mp3'); assert.ok(row && row[1] && row[1].trim(), id + ' 대본');
    const b = fs.readFileSync(p).subarray(0, 3);
    assert.ok((b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0), id + ' mp3');
  }
  assert.equal(tsv.length, BT.VOICE_IDS.length);
  assert.ok(bytes < 250 * 1024, '목소리 전체 용량 ' + bytes);
  const doc = code('AUDIO.md');
  for (const w of ['Supertonic', 'OpenRAIL-M', '목소리', 'audio/voice']) assert.ok(doc.includes(w), w);
  assert.ok(/목소리/.test(code('index.html')) && /id="voice"/.test(code('index.html')));
  assert.ok(/'voice'/.test(code('js/app.js')) && /setVoice/.test(code('js/app.js')));
});

test('목소리 연주기: 받아서 한 번에 하나만 틀고, 끄면 조용하다', async () => {
  const calls = [], win = loadVoice({fetch: voiceFetch(calls)});
  const {ac, log} = fakeAudio(), out = ac.destination;
  const v = BT.voice(ac, out, 'https://x.test/block-trio/');
  assert.equal(v.say('nice'), 0, '아직 안 받음');
  await new Promise(r => setTimeout(r, 5));
  assert.ok(calls.length === 1 && calls[0] === 'https://x.test/block-trio/audio/voice/nice.mp3', calls[0]);
  const n = log.src; assert.equal(v.say('nice'), 1.2); assert.equal(log.src, n + 1);
  assert.equal(v.say('start'), 0, 'start는 받는 중'); assert.equal(v.pending, 'start');
  await new Promise(r => setTimeout(r, 5));
  assert.ok(calls.some(u => u.endsWith('/audio/voice/start.mp3')));
  v.on = false; const m = log.src; assert.equal(v.say('nice'), 0); assert.equal(log.src, m); v.on = true;
  v.warm(['over']); await new Promise(r => setTimeout(r, 5)); assert.ok(calls.some(u => u.endsWith('/audio/voice/over.mp3')));
  v.stop();
});

test('효과음이 목소리를 틀 때는 음악을 살짝 누르고, 목소리를 끄면 말하지 않는다', async () => {
  loadMusic();
  const calls = [], win = {BT, fetch: voiceFetch(calls), AudioContext: null};
  new Function('window', code('js/voice.js'))(win);
  const {ac, log} = fakeAudio(); win.AudioContext = function () { return ac; };
  new Function('window', code('js/sound.js'))(win);
  const snd = BT.sound(); snd.wake(); snd.play('luggage');
  try {
    await new Promise(r => setTimeout(r, 10));
    const n = log.src, t = log.targets.length; snd.speak('start');
    assert.equal(log.src, n + 1, '말이 났다'); assert.ok(log.targets.slice(t).includes(.62), '음악을 눌렀다');
    snd.setVoice(false); const m = log.src; snd.speak('clear'); assert.equal(log.src, m, '끄면 안 난다');
    assert.equal(snd.voice, false); snd.setVoice(true); assert.equal(snd.voice, true);
    assert.ok(/'voice', 'buzz'/.test(code('js/app.js')) && /snd\.setVoice\(set\.voice\)/.test(code('js/app.js')));
  } finally { snd.play(''); snd.hush(); }
});
