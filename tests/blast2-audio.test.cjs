const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeAudioHarness() {
  const bgmBuffer = { duration: 86 };
  const sources = [];
  const oscillatorStarts = [];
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
      return { gain: makeParam(), connect(target) { this.target = target; } };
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
  let requestedUrl = '';
  const fetch = (url) => {
    requestedUrl = url;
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
  };

  vm.runInNewContext(fs.readFileSync(require.resolve('../asset-moa-blast-2/audio.js'), 'utf8'), sandbox);
  return {
    api: window.BlastAudio,
    bgmBuffer,
    sources,
    oscillatorStarts,
    context: window.BlastAudio,
    get requestedUrl() { return requestedUrl; },
    get muteStorage() { return stored.get('blast2.audio.muted.v1'); },
  };
}

const flushAsync = () => new Promise((resolve) => setImmediate(resolve));

test('Blast 2 BGM loops, mute/visibility controls work, and game sound effects remain available', async () => {
  const harness = makeAudioHarness();
  const audio = harness.api;
  for (const method of ['playPick', 'playPlace', 'playClear', 'playRoundClear', 'playAllClear', 'playGameOver']) {
    assert.equal(typeof audio[method], 'function', `${method} should remain available`);
  }

  audio.unlock();
  await flushAsync();
  assert.equal(harness.sources.length, 1, 'BGM should start after the first user gesture');
  assert.equal(harness.sources[0].loop, true, 'generated music should loop');
  assert.match(harness.requestedUrl, /blast2-bgm\.mp3$/);

  const beforeSfx = harness.oscillatorStarts.length;
  audio.playPlace();
  assert.equal(harness.oscillatorStarts.length, beforeSfx + 2, 'placement sound still plays its two original tones');

  audio.toggleMute();
  assert.equal(audio.isMuted(), true);
  assert.equal(harness.muteStorage, '1');
  assert.equal(harness.sources[0].stopped, true, 'muting stops the BGM source');

  audio.toggleMute();
  await flushAsync();
  assert.equal(audio.isMuted(), false);
  assert.equal(harness.sources.length, 2, 'unmuting restarts the background track');

  audio.pauseBgm();
  audio.resumeBgm();
  await flushAsync();
  assert.equal(harness.sources.length, 3, 'returning to the visible page resumes the background track');
});
