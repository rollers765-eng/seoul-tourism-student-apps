const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeAudioHarness() {
  const bgmBuffer = { duration: 86 };
  const sources = [];
  const oscillatorStarts = [];
  const requestedUrls = [];
  const timers = [];
  const stored = new Map();
  const setParam = () => {};
  const makeParam = () => ({
    setValueAtTime: setParam,
    setTargetAtTime: setParam,
    cancelScheduledValues: setParam,
    linearRampToValueAtTime: setParam,
    exponentialRampToValueAtTime: setParam,
  });

  class FakeAudioContext {
    constructor() {
      this.currentTime = 10;
      this.sampleRate = 44100;
      this.state = 'running';
      this.destination = {};
    }
    createDynamicsCompressor() {
      return {
        threshold: makeParam(), knee: makeParam(), ratio: makeParam(),
        attack: makeParam(), release: makeParam(), connect() {},
      };
    }
    createGain() {
      return { gain: makeParam(), connect(target) { this.target = target; }, disconnect() {} };
    }
    createBuffer(_channels, length) {
      return { duration: length / this.sampleRate, getChannelData: () => new Float32Array(length) };
    }
    createBufferSource() {
      const source = {
        buffer: null,
        loop: false,
        startArgs: null,
        stopped: false,
        onended: null,
        connect(target) { this.target = target; },
        start(...args) {
          this.startArgs = args;
          if (this.buffer === bgmBuffer) sources.push(this);
        },
        stop() { this.stopped = true; },
        disconnect() {},
      };
      return source;
    }
    createOscillator() {
      return {
        frequency: makeParam(),
        connect() {},
        start() { oscillatorStarts.push(true); },
        stop() {},
      };
    }
    createBiquadFilter() {
      return { frequency: makeParam(), connect() {}, type: '' };
    }
    decodeAudioData() { return Promise.resolve(bgmBuffer); }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
  }

  const soundButton = { textContent: '', setAttribute() {} };
  const window = { AudioContext: FakeAudioContext };
  const document = {
    currentScript: { src: 'https://preview.example/asset-moa-blast-2/audio.js' },
    hidden: false,
    readyState: 'complete',
    getElementById(id) { return id === 'btn-sound' ? soundButton : null; },
    addEventListener() {},
  };
  const fetch = (url) => {
    requestedUrls.push(url);
    return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) });
  };
  const sandbox = {
    window,
    document,
    localStorage: {
      getItem: (key) => stored.get(key) || null,
      setItem: (key, value) => stored.set(key, value),
    },
    fetch,
    URL,
    Promise,
    Math,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout() {},
  };

  vm.runInNewContext(fs.readFileSync(require.resolve('../asset-moa-blast-2/audio.js'), 'utf8'), sandbox);
  return {
    api: window.BlastAudio,
    bgmBuffer,
    sources,
    oscillatorStarts,
    requestedUrls,
    timers,
    get muteStorage() { return stored.get('blast2.audio.muted.v1'); },
  };
}

const flushAsync = () => new Promise((resolve) => setImmediate(resolve));

test('Blast 2 cycles through three BGM tracks while mute, visibility and game sound effects keep working', async () => {
  const harness = makeAudioHarness();
  const audio = harness.api;
  for (const method of ['playPick', 'playPlace', 'playClear', 'playRoundClear', 'playAllClear', 'playGameOver']) {
    assert.equal(typeof audio[method], 'function', `${method} should remain available`);
  }

  audio.unlock();
  await flushAsync();
  assert.equal(harness.sources.length, 1, 'BGM should start after the first user gesture');
  assert.equal(harness.sources[0].loop, false, 'each playlist track should finish before the next starts');
  const names = () => harness.requestedUrls.map((url) => url.split('/').pop());
  assert.deepEqual(names(), ['blast2-bgm.mp3'], '첫 곡만 먼저 받는다');
  assert.equal(harness.timers[0].ms, 66000, '다음 곡은 끝나기 20초 전에 받는다');
  harness.timers[0].fn();
  await flushAsync();
  assert.deepEqual(names(), ['blast2-bgm.mp3', 'blast2-bgm-2.mp3']);

  harness.sources[0].onended();
  assert.equal(harness.sources.length, 2, 'the second track starts when the first ends');
  harness.sources[1].onended();
  await flushAsync();
  assert.equal(harness.sources.length, 3, 'the third track starts when the second ends');
  harness.sources[2].onended();
  await flushAsync();
  assert.equal(harness.sources.length, 4, 'the playlist wraps to the first track');

  const beforeSfx = harness.oscillatorStarts.length;
  audio.playPlace();
  assert.equal(harness.oscillatorStarts.length, beforeSfx + 2, 'placement sound still plays its two original tones');

  audio.toggleMute();
  assert.equal(audio.isMuted(), true);
  assert.equal(harness.muteStorage, '1');
  assert.equal(harness.sources[3].stopped, true, 'muting stops the current BGM source');

  audio.toggleMute();
  await flushAsync();
  assert.equal(audio.isMuted(), false);
  assert.equal(harness.sources.length, 5, 'unmuting restarts the current playlist track');

  audio.pauseBgm();
  audio.resumeBgm();
  await flushAsync();
  assert.equal(harness.sources.length, 6, 'returning to the visible page resumes the current playlist track');
});
