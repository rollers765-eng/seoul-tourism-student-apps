const test = require('node:test'), assert = require('node:assert/strict');
const TurbAudio = require('../turbulence/js/audio.js');
// 아이폰처럼 음악 요소의 크기 조절을 무시하는(fixed) 기기와 그렇지 않은 기기
function device(fixed) {
  const log = {routes: 0, gains: []};
  globalThis.Audio = class { constructor() { this.v = 1; } get volume() { return this.v; } set volume(x) { if (!fixed) this.v = x; } play() { return Promise.resolve(); } pause() {} };
  const node = () => ({connect: n => n, gain: {value: 1}});
  globalThis.AudioContext = class { constructor() { this.state = 'running'; this.sampleRate = 8; this.destination = {}; } createBuffer() { return {getChannelData: () => new Float32Array(8)}; }
    createGain() { const g = node(); log.gains.push(g); return g; } createMediaElementSource() { log.routes++; return node(); } resume() { return Promise.resolve(); } };
  return log;
}
test('아이폰에서도 음악이 30% 크기로 나온다', () => {
  const log = device(true), a = TurbAudio.create(); a.unlock(); a.venue('cabin'); assert.equal(log.routes, 1); assert.equal(log.gains[0].gain.value, .3);
  a.hold(true); a.hold(false); a.venue('cabin'); assert.equal(log.routes, 1); a.venue('cafe'); assert.equal(log.routes, 2);
});
test('음악이 먼저 시작돼도 첫 터치 뒤에 크기를 맞춘다', () => { const log = device(true), a = TurbAudio.create(); a.venue('cabin'); assert.equal(log.routes, 0); a.unlock(); assert.equal(log.routes, 1); });
test('크기 조절이 되는 기기는 그대로 둔다', () => { const log = device(false), a = TurbAudio.create(); a.unlock(); a.venue('cabin'); assert.equal(log.routes, 0); });
