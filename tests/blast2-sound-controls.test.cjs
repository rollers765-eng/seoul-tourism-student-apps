const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const AUDIO_SCRIPT = require.resolve('../asset-moa-blast-2/audio.js');
const flush = () => new Promise((resolve) => setImmediate(resolve));

function makeHarness(stored = new Map()) {
  const bgmBuffer = { duration: 86 };
  const bgmSources = [];
  const oscillators = [];
  const bufferSources = [];
  const voices = [];
  const param = () => ({
    setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {},
    linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
  });
  class FakeAudioContext {
    constructor() { this.currentTime = 10; this.sampleRate = 44100; this.state = 'running'; this.destination = {}; }
    createDynamicsCompressor() { return { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect() {} }; }
    createGain() { return { gain: param(), connect() {}, disconnect() {} }; }
    createBuffer(_channels, length) { return { duration: length / this.sampleRate, getChannelData: () => new Float32Array(length) }; }
    createBufferSource() {
      const source = {
        stopCalls: [], connect() {}, disconnect() {},
        start() { if (this.buffer === bgmBuffer) bgmSources.push(this); },
        stop(...args) { this.stopCalls.push(args); },
      };
      bufferSources.push(source);
      return source;
    }
    createOscillator() {
      const oscillator = { frequency: param(), stopCalls: [], connect() {}, disconnect() {}, start(time) { this.startedAt = time; }, stop(...args) { this.stopCalls.push(args); } };
      oscillators.push(oscillator);
      return oscillator;
    }
    createBiquadFilter() { return { frequency: param(), connect() {} }; }
    decodeAudioData() { return Promise.resolve(bgmBuffer); }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
  }
  class FakeVoice {
    constructor(url) { this.url = url; this.currentTime = 0; this.pauses = 0; this.plays = 0; voices.push(this); }
    load() {}
    play() { this.plays++; return Promise.resolve(); }
    pause() { this.pauses++; }
  }
  const button = () => ({ textContent: '', attributes: {}, setAttribute(key, value) { this.attributes[key] = value; } });
  const soundButton = button();
  const musicButton = button();
  const window = { AudioContext: FakeAudioContext };
  const document = {
    currentScript: { src: 'https://preview.example/asset-moa-blast-2/audio.js' },
    hidden: false, readyState: 'complete', addEventListener() {},
    getElementById(id) { return id === 'btn-sound' ? soundButton : id === 'btn-music' ? musicButton : null; },
  };
  const sandbox = {
    window, document, Audio: FakeVoice, URL, Promise, Math, setTimeout: () => 0, clearTimeout() {},
    localStorage: { getItem: (key) => stored.has(key) ? stored.get(key) : null, setItem: (key, value) => stored.set(key, value) },
    fetch: () => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }),
  };
  vm.runInNewContext(fs.readFileSync(AUDIO_SCRIPT, 'utf8'), sandbox);
  return { api: window.BlastAudio, stored, bgmSources, oscillators, bufferSources, voices, soundButton, musicButton };
}

test('Blast 2 keeps legacy audio methods and exposes the new independent sound hooks', () => {
  const { api, oscillators } = makeHarness();
  for (const name of [
    'unlock', 'toggleMute', 'isMuted', 'pauseBgm', 'resumeBgm',
    'playPick', 'playPlace', 'playClear', 'playRoundClear', 'playRoundVoice', 'playAllClear', 'playGameOver',
    'toggleMusic', 'toggleSfx', 'playPlaceFailure', 'playDangerWarning', 'playMoaMilestone',
    'playGem', 'playComboMilestone', 'playNewBest', 'playSubmitSuccess',
  ]) assert.equal(typeof api[name], 'function', `${name} must stay available`);
  for (const name of ['playPlaceFailure', 'playDangerWarning', 'playMoaMilestone', 'playGem', 'playComboMilestone', 'playNewBest', 'playSubmitSuccess']) {
    const before = oscillators.length;
    api[name](3);
    assert.ok(oscillators.length > before, `${name} schedules an effect`);
  }
});

test('gem and combo accents start 60 ms after the line-clear sound', () => {
  for (const name of ['playGem', 'playComboMilestone']) {
    const { api, oscillators } = makeHarness();
    api.playClear(1, 1);
    const firstAccent = oscillators.length;
    api[name](3);
    assert.ok(Math.abs(oscillators[0].startedAt - 10) < 1e-9);
    assert.ok(Math.abs(oscillators[firstAccent].startedAt - 10.06) < 1e-9, name);
  }
});

test('muting SFX stops active effects and voice without stopping BGM, and unmutes independently', async () => {
  const h = makeHarness();
  h.api.unlock();
  await flush();
  assert.equal(h.bgmSources.length, 1);
  h.api.playRoundVoice();
  h.api.playPlaceFailure();
  const activeOscillator = h.oscillators.at(-1);
  const activeNoise = h.bufferSources.at(-1);
  const before = h.oscillators.length;
  assert.equal(h.api.toggleSfx(), true);
  assert.equal(h.api.isMuted(), true);
  assert.ok(activeOscillator.stopCalls.some((args) => args.length === 0));
  assert.ok(activeNoise.stopCalls.some((args) => args.length === 0));
  assert.equal(h.voices[0].pauses, 1);
  assert.equal(h.bgmSources[0].stopCalls.length, 0, 'SFX mute must not stop music');
  assert.equal(h.soundButton.attributes['aria-pressed'], 'false');
  assert.equal(h.musicButton.attributes['aria-pressed'], 'true');
  assert.equal(h.stored.get('blast2.audio.sfxMuted.v1'), '1');
  h.api.playGem(1);
  assert.equal(h.oscillators.length, before, 'muted effects do not schedule oscillators');
  assert.equal(h.api.toggleSfx(), false);
  h.api.playGem(1);
  assert.ok(h.oscillators.length > before);
  assert.equal(h.bgmSources.length, 1);
});

test('muting music leaves effects enabled and unmuting restarts BGM', async () => {
  const h = makeHarness();
  h.api.unlock();
  await flush();
  assert.equal(h.api.toggleMusic(), true);
  assert.ok(h.bgmSources[0].stopCalls.some((args) => args.length === 0));
  assert.equal(h.api.isMuted(), false, 'isMuted reports the SFX button state');
  assert.equal(h.musicButton.attributes['aria-pressed'], 'false');
  assert.equal(h.soundButton.attributes['aria-pressed'], 'true');
  assert.equal(h.stored.get('blast2.audio.musicMuted.v1'), '1');
  const before = h.oscillators.length;
  h.api.playNewBest();
  assert.ok(h.oscillators.length > before);
  assert.equal(h.api.toggleMusic(), false);
  await flush();
  assert.equal(h.bgmSources.length, 2);
});

test('legacy all-audio toggle still mutes and unmutes both channels', async () => {
  const h = makeHarness();
  h.api.unlock();
  await flush();
  assert.equal(h.api.toggleMute(), true);
  assert.equal(h.stored.get('blast2.audio.muted.v1'), '1');
  assert.equal(h.soundButton.attributes['aria-pressed'], 'false');
  assert.equal(h.musicButton.attributes['aria-pressed'], 'false');
  assert.ok(h.bgmSources[0].stopCalls.some((args) => args.length === 0));
  assert.equal(h.api.toggleMute(), false);
  await flush();
  assert.equal(h.stored.get('blast2.audio.muted.v1'), '0');
  assert.equal(h.soundButton.attributes['aria-pressed'], 'true');
  assert.equal(h.musicButton.attributes['aria-pressed'], 'true');
  assert.equal(h.bgmSources.length, 2);
});

test('stored independent mute flags survive a reload and legacy all-mute is migrated', () => {
  const stored = new Map([['blast2.audio.muted.v1', '1']]);
  const first = makeHarness(stored);
  assert.equal(first.soundButton.attributes['aria-pressed'], 'false');
  assert.equal(first.musicButton.attributes['aria-pressed'], 'false');
  first.api.toggleMusic();
  const reloaded = makeHarness(stored);
  assert.equal(reloaded.soundButton.attributes['aria-pressed'], 'false');
  assert.equal(reloaded.musicButton.attributes['aria-pressed'], 'true');
  assert.equal(reloaded.api.isMuted(), true);
});

test('turning SFX on preserves legacy music mute after reload', () => {
  const stored = new Map([['blast2.audio.muted.v1', '1']]);
  const first = makeHarness(stored);
  first.api.toggleSfx();
  const reloaded = makeHarness(stored);
  assert.equal(reloaded.soundButton.attributes['aria-pressed'], 'true');
  assert.equal(reloaded.musicButton.attributes['aria-pressed'], 'false');
  assert.equal(reloaded.api.isMuted(), false);
});
