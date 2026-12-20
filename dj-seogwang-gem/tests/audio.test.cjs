const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const audioSource = fs.readFileSync(path.join(root, 'js/audio.js'), 'utf8');
const gameSource = fs.readFileSync(path.join(root, 'js/game.js'), 'utf8');

function audioHarness({ supported = true, resumeReject = false } = {}) {
  const contexts = [];
  const intervals = new Map();
  let nextInterval = 1;
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
  const node = () => ({ connect() { return this; }, disconnect() {} });
  class FakeAudioContext {
    constructor() {
      this.currentTime = 10;
      this.state = 'suspended';
      this.sampleRate = 8;
      this.destination = {};
      this.gains = [];
      this.sources = [];
      contexts.push(this);
    }
    createGain() {
      const gain = { ...node(), gain: param() };
      this.gains.push(gain);
      return gain;
    }
    createBuffer(channels, length, sampleRate) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { numberOfChannels: channels, length, sampleRate, getChannelData: (channel) => data[channel] };
    }
    createBufferSource() {
      const source = { ...node(), startArgs: null, start(...args) { this.startArgs = args; }, stop() {} };
      this.sources.push(source);
      return source;
    }
    createOscillator() {
      return { ...node(), frequency: param(), type: '', start() {}, stop() {} };
    }
    createBiquadFilter() { return { ...node(), frequency: param(), Q: param(), type: '' }; }
    resume() {
      if (resumeReject) return Promise.reject(new Error('resume denied'));
      this.state = 'running';
      return Promise.resolve();
    }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
  }
  const sandbox = {
    window: supported ? { AudioContext: FakeAudioContext } : {},
    Promise,
    Math,
    setInterval(fn, ms) { const id = nextInterval++; intervals.set(id, { fn, ms }); return id; },
    clearInterval(id) { intervals.delete(id); }
  };
  vm.createContext(sandbox);
  vm.runInContext(audioSource, sandbox);
  return { api: sandbox.window.GEM_AUDIO, contexts, intervals };
}

function customAudioHarness() {
  const inputs = {
    '#custom-title': { value: '' },
    '#custom-artist': { value: 'Suno AI' },
    '#custom-bpm': { value: '' }
  };
  const statuses = [];
  const deferredByName = new Map();
  const customDraft = { buffer: { id: 'old' }, title: 'old title', artist: 'Old Artist', bpm: 100, durationSec: 30, charts: [{ id: 'old-chart' }], songMeta: { id: 'old-meta' }, jsonCharts: [{ id: 'old-json' }], fileName: 'old.mp3' };
  const sandbox = {
    customDraft,
    customAudioRequest: 0,
    customJsonRequest: 0,
    customChartRequest: 0,
    AUDIO: { decodeFile(file) { return deferredByName.get(file.name).promise; } },
    $: (selector) => inputs[selector] || null,
    setCustomStatus: (message, kind) => statuses.push({ message, kind }),
    fmtTime: (seconds) => String(seconds),
    Promise,
    FileReader: class {
      static instances = [];
      readAsText(file) { this.file = file; this.result = null; this.constructor.instances.push(this); }
      finish(text) { this.result = text; this.onload(); }
      fail() { this.onerror(); }
    },
    CHARTS: {
      validateSunoChart(json) {
        if (json.invalid) return { ok: false, errors: ['invalid chart'] };
        return { ok: true, charts: [{ id: json.id }], song: { title: json.title || 'Chart title', bpm: 120 } };
      }
    }
  };
  vm.createContext(sandbox);
  const audioStart = gameSource.indexOf('  function handleCustomAudio(file)');
  const jsonStart = gameSource.indexOf('  function handleCustomJson(file)', audioStart);
  const nextFunction = gameSource.indexOf('  function autoBuildCharts(', jsonStart);
  assert.ok(audioStart >= 0 && jsonStart > audioStart && nextFunction > jsonStart, 'custom audio functions should be present');
  const extracted = gameSource.slice(audioStart, nextFunction);
  vm.runInContext(extracted + '\nthis.handleCustomAudio = handleCustomAudio; this.handleCustomJson = handleCustomJson;', sandbox);
  function deferred() {
    let resolve;
    let reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
  }
  return { sandbox, inputs, statuses, deferredByName, deferred };
}

function extractFunction(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, `function section should exist: ${startMarker}`);
  return source.slice(start, end);
}

test('initial SFX and key-sound flags are applied when the first AudioContext is created', () => {
  const { api, contexts } = audioHarness();
  api.setFlags({ sfx: false, keySfx: false });
  api.ensure();
  assert.equal(contexts.length, 1);
  assert.equal(contexts[0].gains[1].gain.value, 0);
  assert.equal(contexts[0].gains[2].gain.value, 0);
  api.setFlags({ sfx: true, keySfx: true });
  assert.equal(contexts[0].gains[1].gain.value, 1);
  assert.equal(contexts[0].gains[2].gain.value, 0.7);
});

test('master, judgment-SFX, and key-sound gains remain independently controlled', () => {
  const { api, contexts } = audioHarness();
  api.setVolumes({ master: 0.5, sfx: 0.4, keySfx: 0.3 });
  api.ensure();
  assert.equal(contexts[0].gains[0].gain.value, 0.45);
  assert.equal(contexts[0].gains[1].gain.value, 0.4);
  assert.equal(contexts[0].gains[2].gain.value, 0.3);
  api.setFlags({ sfx: false, keySfx: true });
  assert.equal(contexts[0].gains[1].gain.value, 0);
  assert.equal(contexts[0].gains[2].gain.value, 0.3);
});

test('unsupported Web Audio reports a missing transport instead of creating a stalled transport', () => {
  const { api } = audioHarness({ supported: false });
  assert.equal(api.createTransport({ durationSec: 60 }), null);
});

test('buffer transport seeks to the same content time as its music clock', async () => {
  const { api, contexts, intervals } = audioHarness();
  const transport = api.createTransport({ audioBuffer: { duration: 20 }, durationSec: 20 });
  assert.equal(await transport.play(2.5), true);
  assert.equal(transport.getState(), 'playing');
  assert.deepEqual(contexts[0].sources[0].startArgs, [10.1, 2.5]);
  assert.ok(Math.abs(transport.time() - 2.4) < 1e-9, 'clock includes the 100ms pre-roll before the buffer starts');
  assert.equal(intervals.size, 1);
});

test('transport remains idle when AudioContext resume is rejected', async () => {
  const { api, intervals } = audioHarness({ resumeReject: true });
  const transport = api.createTransport({ music: null, durationSec: 60 });
  assert.equal(await transport.play(0), false);
  assert.equal(transport.getState(), 'idle');
  assert.equal(intervals.size, 0);
});

test('pause and resume await AudioContext state transitions', async () => {
  const { api, contexts } = audioHarness();
  const transport = api.createTransport({ audioBuffer: { duration: 20 }, durationSec: 20 });
  assert.equal(await transport.play(0), true);
  contexts[0].currentTime = 12;
  assert.equal(await transport.pause(), true);
  assert.equal(transport.getState(), 'paused');
  assert.equal(contexts[0].state, 'suspended');
  assert.equal(await transport.resume(), true);
  assert.equal(transport.getState(), 'playing');
  assert.equal(contexts[0].state, 'running');
});

test('SIDE hit effects do not enqueue an invalid lane beam', () => {
  const effects = [];
  const sandbox = { effects, LANE_COLORS: ['#a', '#b'], performance: { now: () => 1000 } };
  vm.createContext(sandbox);
  const helper = extractFunction(gameSource, '  function addHitEffect(kind, laneOrSide, val)', '\n\n  /* ---------------- 프레임 업데이트');
  vm.runInContext(helper + '\nthis.addHitEffect = addHitEffect;', sandbox);
  sandbox.addHitEffect('side', 'L', 100);
  assert.deepEqual(JSON.parse(JSON.stringify(effects)), [{ type: 'side', side: 'L', t0: 1 }]);
  sandbox.addHitEffect('tap', 1, 100);
  assert.deepEqual(effects.slice(1).map((effect) => effect.type), ['flare', 'beam']);
  assert.equal(effects[2].col, '#b');
});

test('selecting a new MP3 clears old chart metadata and decodes only the latest selection', async () => {
  const harness = customAudioHarness();
  const first = harness.deferred();
  const second = harness.deferred();
  harness.deferredByName.set('old-choice.mp3', first);
  harness.deferredByName.set('new-128bpm.mp3', second);
  harness.sandbox.handleCustomAudio({ name: 'old-choice.mp3' });
  harness.sandbox.handleCustomAudio({ name: 'new-128bpm.mp3' });
  assert.equal(harness.sandbox.customDraft.fileName, 'new-128bpm.mp3');
  assert.equal(harness.sandbox.customDraft.buffer, null);
  assert.equal(harness.sandbox.customDraft.charts, null);
  assert.equal(harness.sandbox.customDraft.songMeta, null);
  second.resolve({ duration: 12.34 });
  await second.promise;
  await Promise.resolve();
  await Promise.resolve();
  first.resolve({ duration: 55 });
  await first.promise;
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(harness.sandbox.customDraft.buffer.duration, 12.34);
  assert.equal(harness.sandbox.customDraft.durationSec, 12.34);
  assert.equal(harness.sandbox.customDraft.bpm, 128);
  assert.equal(harness.sandbox.customDraft.fileName, 'new-128bpm.mp3');
});

test('a JSON read started for an older MP3 cannot attach charts to the newly selected MP3', () => {
  const harness = customAudioHarness();
  harness.deferredByName.set('replacement.mp3', harness.deferred());
  harness.sandbox.handleCustomJson({ name: 'old-chart.json' });
  const reader = harness.sandbox.FileReader.instances[0];
  harness.sandbox.handleCustomAudio({ name: 'replacement.mp3' });
  reader.finish(JSON.stringify({ id: 'stale-chart' }));
  assert.equal(harness.sandbox.customDraft.charts, null);
  assert.equal(harness.sandbox.customDraft.jsonCharts, null);
});
