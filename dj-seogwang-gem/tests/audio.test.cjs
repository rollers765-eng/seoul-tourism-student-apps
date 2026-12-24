const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const audioSource = fs.readFileSync(path.join(root, 'js/audio.js'), 'utf8');
const gameSource = fs.readFileSync(path.join(root, 'js/game.js'), 'utf8');
const chartSource = fs.readFileSync(path.join(root, 'js/charts.js'), 'utf8');
const cupSmileSource = fs.readFileSync(path.join(root, 'songs/today-cup-smile.js'), 'utf8');

function audioHarness({ supported = true, resumeReject = false } = {}) {
  const contexts = [];
  const intervals = new Map();
  let nextInterval = 1;
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
  const node = () => ({ connections: [], connect(dest) { this.connections.push(dest); return dest; }, disconnect() {} });
  class FakeAudioContext {
    constructor() {
      this.currentTime = 10;
      this.state = 'suspended';
      this.sampleRate = 8;
      this.destination = {};
      this.gains = [];
      this.sources = [];
      this.oscillators = [];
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
      const oscillator = { ...node(), frequency: param(), type: '', startArgs: null, stopArgs: null,
        start(...args) { this.startArgs = args; }, stop(...args) { this.stopArgs = args; } };
      this.oscillators.push(oscillator);
      return oscillator;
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

test('SIDE warning and result use distinct SFX while respecting independent mute and volume settings', async () => {
  const { api, contexts } = audioHarness();
  api.setVolumes({ master: 0.5, sfx: 0.4, keySfx: 0.3 });
  assert.equal(await api.resume(), true);
  const context = contexts[0];
  const sfxBus = context.gains[1];
  api.playSfx('sideWarning');
  const warning = context.oscillators.slice();
  api.playSfx('result');
  const result = context.oscillators.slice(warning.length);
  assert.ok(warning.length > 0 && result.length > 0);
  assert.notDeepEqual(warning.map(o => o.frequency.value), result.map(o => o.frequency.value));
  for (const oscillator of [...warning, ...result]) {
    assert.ok(oscillator.connections.some(gain => gain.connections.includes(sfxBus)), 'SFX is routed through its normal gain bus');
    assert.ok(oscillator.stopArgs[0] > oscillator.startArgs[0]);
  }
  assert.equal(context.gains[0].gain.value, 0.45);
  assert.equal(sfxBus.gain.value, 0.4);
  api.setFlags({ sfx: false, keySfx: true });
  const count = context.oscillators.length;
  api.playSfx('sideWarning');
  api.playSfx('result');
  assert.equal(context.oscillators.length, count, 'muted SFX create no oscillators');
  api.playSfx('tick');
  assert.equal(context.oscillators.length, count + 1, 'key tick stays independently enabled');
  api.setFlags({ sfx: true, keySfx: false });
  api.playSfx('tick');
  assert.equal(context.oscillators.length, count + 1, 'key tick can be muted independently');
  api.playSfx('result');
  assert.ok(context.oscillators.length > count + 1, 'result can play while key sounds are muted');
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

test('all three demo arrangements schedule to completion on a virtual clock without modifying their charts', async () => {
  const catalog = { window: {}, Math };
  vm.createContext(catalog);
  vm.runInContext(chartSource, catalog);
  vm.runInContext(fs.readFileSync(path.join(root, 'tests/fixtures/demo-songs.js'), 'utf8'), catalog);
  const songs = catalog.window.GEM_CHARTS.SONGS;
  assert.equal(songs.length, 3);
  for (const song of songs) {
    const before = JSON.stringify(song.charts);
    const { api, contexts, intervals } = audioHarness();
    let ended = 0;
    const transport = api.createTransport(song, { onended() { ended++; } });
    assert.equal(await transport.play(0), true, song.id);
    const context = contexts[0];
    // This advances a fake clock; it is not a real-time or device listening test.
    for (let elapsed = 0; elapsed <= song.durationSec + 0.2 && intervals.size; elapsed += 0.025) {
      context.currentTime = 10 + elapsed;
      for (const { fn } of [...intervals.values()]) fn();
    }
    assert.equal(ended, 1, song.id);
    assert.equal(transport.getState(), 'done', song.id);
    assert.equal(intervals.size, 0, song.id);
    assert.ok(context.oscillators.length > 0, song.id);
    assert.ok(context.oscillators.every(o => o.startArgs && o.stopArgs && o.stopArgs[0] > o.startArgs[0]), song.id);
    assert.equal(JSON.stringify(song.charts), before, song.id);
    transport.stop();
  }
});

test('packaged café song is registered with nine BPM-aligned charts and a sub-5-MB MP3', () => {
  const catalog = { window: {}, Math };
  vm.createContext(catalog);
  vm.runInContext(cupSmileSource, catalog);
  vm.runInContext(chartSource, catalog);
  const api = catalog.window.GEM_CHARTS;
  const song = api.getSong('today-cup-smile');
  assert.ok(song, 'the packaged track is in the playable catalog');
  assert.equal(song.title, '오늘의 한 잔, 오늘의 미소');
  assert.equal(song.bpm, 113.4);
  assert.equal(song.durationSec, 135.552);
  assert.equal(song.audio, 'songs/today-cup-smile.mp3');
  assert.equal(song.offsetMs, 0);
  assert.equal(song.charts.length, 9);
  assert.deepEqual(Array.from(song.charts, c => `${c.mode} ${c.difficulty}`), [
    '4B NORMAL', '4B HARD', '4B MAXIMUM',
    '5B NORMAL', '5B HARD', '5B MAXIMUM',
    '6B NORMAL', '6B HARD', '6B MAXIMUM'
  ]);
  for (const chart of song.charts) {
    assert.ok(chart.notes.length > 0, `${chart.mode} ${chart.difficulty} has notes`);
    for (const note of chart.notes) {
      // The recording gradually accelerates. Its measured beat ramp and onset
      // phase are encoded directly in the note seconds, with local snap <= 41ms.
      const nearest = Math.min(...Array.from({length: 1021}, (_, i) => {
        const beat = i / 4;
        const expected = 0.05224258 + 0.53348046 * beat - 0.0000180387 * beat * beat;
        return Math.abs(note.t - expected);
      }));
      assert.ok(nearest <= 0.042, 'note follows the measured beat ramp and local onset');
      assert.ok(note.t < song.durationSec - 1.8, 'notes finish before the audio tail');
    }
  }
  assert.ok(song.charts.some(c => c.notes.some(n => n.hold > 0)), 'the chart set includes holds');
  const audioPath = path.join(root, song.audio);
  assert.ok(fs.statSync(audioPath).size < 5_000_000, 'MP3 remains below the 5-MB limit');
});

test('SIDE hit effects do not enqueue an invalid lane beam', () => {
  const effects = [];
  const sandbox = { play: {}, effects, LANE_COLORS: ['#a', '#b'], performance: { now: () => 1000 } };
  vm.createContext(sandbox);
  const helper = extractFunction(gameSource, '  function addHitEffect(kind, laneOrSide, val, combo)', '\n\n  /* ---------------- 프레임 업데이트');
  vm.runInContext(helper + '\nthis.addHitEffect = addHitEffect;', sandbox);
  sandbox.addHitEffect('side', 'L', 100, 50);
  assert.deepEqual(JSON.parse(JSON.stringify(effects)), [{ type: 'side', side: 'L', t0: 1, combo: 50, calm: 1 }]);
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

function sideAlarmHarness({ enabled = true, sides = [] } = {}) {
  const classes = new Map();
  const selectors = ['#side-alarm-L', '#side-alarm-R', '#side-L', '#side-R'];
  for (const selector of selectors) {
    const active = new Set();
    classes.set(selector, {
      classList: {
        add(name) { active.add(name); },
        remove(name) { active.delete(name); },
        toggle(name, force) { if (force) active.add(name); else active.delete(name); },
        contains(name) { return active.has(name); }
      }
    });
  }
  const sounds = [];
  const sandbox = {
    settings: { showSideAlarm: enabled },
    play: { sides },
    AUDIO: { playSfx(name) { sounds.push(name); } },
    $: (selector) => classes.get(selector) || null,
    sounds
  };
  vm.createContext(sandbox);
  const helpers = extractFunction(gameSource, '  function updateSideAlarm(now)', '\n\n  /* ======================================================================\n   * 캔버스 렌더');
  vm.runInContext('var sideAlarmL = false, sideAlarmR = false;\n' + helpers + '\nthis.updateSideAlarm = updateSideAlarm; this.resetSideAlarmVisual = resetSideAlarmVisual;', sandbox);
  return { sandbox, classes, sounds };
}

test('SIDE alarm plays once per rising edge, including simultaneous L/R and later independent warnings', () => {
  const harness = sideAlarmHarness({ sides: [
    { state: 'pending', side: 'L', t: 0.5 },
    { state: 'pending', side: 'R', t: 0.7 }
  ] });
  harness.sandbox.updateSideAlarm(0);
  assert.deepEqual(harness.sounds, ['sideWarning'], 'both sides activating together produce one cue');
  assert.equal(harness.classes.get('#side-alarm-L').classList.contains('is-on'), true);
  assert.equal(harness.classes.get('#side-alarm-R').classList.contains('is-on'), true);
  harness.sandbox.updateSideAlarm(0.1);
  assert.equal(harness.sounds.length, 1, 'repeated frames do not replay a held warning');

  harness.sandbox.play.sides = [{ state: 'pending', side: 'R', t: 1.4 }];
  harness.sandbox.updateSideAlarm(0.2);
  assert.equal(harness.sounds.length, 1, 'an already active R warning does not duplicate the cue');
  harness.sandbox.play.sides = [];
  harness.sandbox.updateSideAlarm(1);
  harness.sandbox.play.sides = [{ state: 'pending', side: 'R', t: 1.5 }];
  harness.sandbox.updateSideAlarm(1.1);
  assert.deepEqual(harness.sounds, ['sideWarning', 'sideWarning'], 'a later warning after the off edge gets a cue');
});

test('SIDE alarm setting off clears the edge; re-enable and a visual reset allow a fresh cue', () => {
  const harness = sideAlarmHarness({ sides: [{ state: 'pending', side: 'L', t: 0.5 }] });
  harness.sandbox.updateSideAlarm(0);
  harness.sandbox.settings.showSideAlarm = false;
  harness.sandbox.updateSideAlarm(0.1);
  assert.deepEqual(harness.sounds, ['sideWarning']);
  assert.equal(harness.classes.get('#side-alarm-L').classList.contains('is-on'), false);
  assert.equal(harness.classes.get('#side-L').classList.contains('is-armed'), false);

  harness.sandbox.settings.showSideAlarm = true;
  harness.sandbox.updateSideAlarm(0.2);
  assert.deepEqual(harness.sounds, ['sideWarning', 'sideWarning']);
  harness.sandbox.resetSideAlarmVisual();
  assert.equal(harness.classes.get('#side-alarm-L').classList.contains('is-on'), false);
  assert.equal(harness.classes.get('#side-L').classList.contains('is-armed'), false);
  harness.sandbox.updateSideAlarm(0.3);
  assert.deepEqual(harness.sounds, ['sideWarning', 'sideWarning', 'sideWarning']);
});

test('finishSong plays the dedicated result sound instead of the FEVER sound', () => {
  const start = gameSource.indexOf('  function finishSong()');
  const end = gameSource.indexOf('\n  function ', start + 1);
  assert.ok(start >= 0 && end > start, 'finishSong should exist');
  const finishSong = gameSource.slice(start, end);
  assert.match(finishSong, /AUDIO\.playSfx\('result'\)/);
  assert.doesNotMatch(finishSong, /AUDIO\.playSfx\('fever'\)/);
});
