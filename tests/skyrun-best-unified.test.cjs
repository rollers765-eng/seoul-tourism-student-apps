const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { join } = require('node:path');

// 10번 스카이런 — 「내 최고」 와 신기록 기준을 3D(sts-best-3d-rings-v1) + 클래식(sts-best-v1) 최댓값 하나로 통일.
const R = require('../skyrun/rules.js');
const flightSource = fs.readFileSync(join(__dirname, '../skyrun/flight.js'), 'utf8');
const flightCode = flightSource.slice(flightSource.indexOf('function begin(which)'), flightSource.indexOf('for(const choice of choices)'));
const gameSource = fs.readFileSync(join(__dirname, '../skyrun/game.js'), 'utf8');

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    map,
  };
}

function flightHarness(initial = {}, { writeFails = false } = {}) {
  const store = initial;
  const nodes = new Map(), sounds = [], writes = [];
  const el = () => ({ focus() {}, replaceChildren() {}, append() {}, hidden: false, textContent: '' });
  const ctx = vm.createContext({
    $: id => { if (!nodes.has(id)) nodes.set(id, el()); return nodes.get(id); },
    mode: 'title', lastChoice: 'solo', landCount: 0, stuntCount: 0, smoke: null, soloRank: null, useTouch: false,
    setMode(mode) { ctx.mode = mode; }, holdResultKeys() {}, clearInput() {}, playEngine() {}, updateHUD() {}, toast() {},
    M: { create: () => ({}) },
    R: { START: {}, create: n => ({ rivals: Array(n).fill(1) }), ranking: () => [{ id: 0, passed: 0, finish: null }] },
    names: ['나', '민트'], document: { activeElement: null, createElement: el }, performance: { now: () => 0 },
    pauseButton: el(), resetButton: el(), bestKey: 'sts-best-3d-rings-v1',
    Sound: { stopAll() {}, clip(name) { sounds.push(name); } },
    localStorage: {
      getItem(k) { const v = store[k]; return v === undefined ? null : v; },
      setItem(k, v) { if (writeFails) throw Error('quota'); writes.push([k, v]); store[k] = String(v); },
    },
  });
  vm.runInContext(flightCode, ctx);
  return {
    ctx, sounds, writes, store,
    result(score, rivals = []) {
      Object.assign(ctx, { race: { rivals, score, passed: 0, centers: 0, best: 0, finish: null } });
      ctx.launchResult();
      return nodes.get('race-summary').textContent;
    },
  };
}

test('rules: 「내 최고」 는 3D 기록과 클래식 기록 중 큰 값이다 (기존 키·저장 방식 보존)', () => {
  const s = memStorage();
  assert.equal(R.overallBestScore(s), 0);
  s.setItem(R.BEST_KEY, JSON.stringify({ score: 3000, passed: 13, centers: 0, bestCombo: 1 }));
  assert.equal(R.overallBestScore(s), 3000);
  s.setItem(R.BEST_KEY_3D, '2500');
  assert.equal(R.read3dBest(s), 2500);
  assert.equal(R.overallBestScore(s), 3000, '클래식 3,000 이 3D 2,500 보다 크면 3,000');
  s.setItem(R.BEST_KEY_3D, '4200');
  assert.equal(R.overallBestScore(s), 4200, '3D 4,200 이 크면 4,200');
  s.setItem(R.BEST_KEY_3D, 'broken');
  assert.equal(R.read3dBest(s), 0);
  s.setItem(R.BEST_KEY, '{broken');
  assert.equal(R.overallBestScore(s), 0, '깨진 기록은 무시');
  // saveBest 는 클래식 키에만 쓰는 기존 동작 그대로
  const t = memStorage({ [R.BEST_KEY_3D]: '9000' });
  const saved = R.saveBest(t, { score: 1200, passed: 5, centers: 1, bestCombo: 2 });
  assert.equal(saved.isNew, true, '클래식 키 저장 동작은 그대로');
  assert.equal(R.readBest(t).score, 1200);
  assert.equal(t.getItem(R.BEST_KEY_3D), '9000', '3D 키는 건드리지 않는다');
  assert.equal(R.overallBestScore(t), 9000);
});

test('3D 결과: 클래식 3,000 이 있으면 3D 2,500 판은 신기록이 아니라 최고까지 500점으로 안내하고 3D 최고만 갱신한다', () => {
  const h = flightHarness({ 'sts-best-v1': JSON.stringify({ score: 3000 }), 'sts-best-3d-rings-v1': '0' });
  const summary = h.result(2500);
  assert.doesNotMatch(summary, /신기록/);
  assert.match(summary, /최고까지 500점/);
  assert.deepEqual(h.writes, [['sts-best-3d-rings-v1', '2500']]);
  assert.deepEqual(h.sounds, ['end']);
});

test('3D 결과: 두 기록 중 큰 값과 같으면 동점, 넘으면 신기록으로 안내한다', () => {
  const tie = flightHarness({ 'sts-best-v1': JSON.stringify({ score: 3000 }), 'sts-best-3d-rings-v1': '2600' });
  assert.match(tie.result(3000), /최고 기록과 같아요/);
  assert.deepEqual(tie.writes, [['sts-best-3d-rings-v1', '3000']]);
  assert.deepEqual(tie.sounds, ['end']);

  const win = flightHarness({ 'sts-best-v1': JSON.stringify({ score: 3000 }), 'sts-best-3d-rings-v1': '0' });
  assert.match(win.result(3500), /신기록이에요/);
  assert.deepEqual(win.writes, [['sts-best-3d-rings-v1', '3500']]);
  assert.deepEqual(win.sounds, ['record']);
});

test('3D 결과: 클래식 기록만 있어도 최고까지 남은 점수를 클래식 기준으로 계산한다', () => {
  const h = flightHarness({ 'sts-best-v1': JSON.stringify({ score: 4200 }) });
  assert.match(h.result(2500), /최고까지 1,700점/);
  assert.doesNotMatch(h.result(2500), /신기록/);
  const bad = flightHarness({ 'sts-best-v1': '{broken', 'sts-best-3d-rings-v1': '100' });
  assert.match(bad.result(150), /신기록이에요/);
});

test('3D 결과: 저장 실패 시 신기록·동점 안내를 하지 않는다', () => {
  const h = flightHarness({ 'sts-best-v1': JSON.stringify({ score: 100 }) }, { writeFails: true });
  const summary = h.result(250);
  assert.doesNotMatch(summary, /신기록|최고 기록과 같아요/);
  assert.deepEqual(h.sounds, ['end']);
});

test('클래식 결과와 타이틀도 같은 통일 기준(overallBestScore)을 쓴다', () => {
  assert.match(gameSource, /const prevOverall=R\.overallBestScore\(storage\);/);
  assert.match(gameSource, /const overall=R\.overallBestScore\(storage\),isNew=res\.score>prevOverall&&res\.score>0;/);
  assert.match(gameSource, /\$\('newBest'\)\.hidden=!isNew;/);
  assert.match(gameSource, /\$\('resultBest'\)\.textContent=String\(overall\);/);
  assert.match(gameSource, /\$\('titleBest'\)\.textContent=String\(overall\);/);
  assert.match(gameSource, /\$\('titleBest'\)\.textContent=String\(R\.overallBestScore\(storage\)\);/);
  assert.doesNotMatch(gameSource, /\$\('titleBest'\)\.textContent=String\(saved\.best\.score\);/);
  assert.doesNotMatch(gameSource, /if\(saved\.isNew\)Sound\.clip/);
});

// ---- solo-rank 브라우저 部分: 0점 판 버튼 숨김 · 티켓 없음 사전 안내 ----
const soloSource = fs.readFileSync(join(__dirname, '../skyrun/solo-rank.js'), 'utf8');
function soloHarness() {
  const nodes = new Map();
  function el() {
    return { hidden: false, textContent: '', value: '', children: [], open: false, disabled: false, _l: {},
      addEventListener(type, fn) { (this._l[type] ??= []).push(fn); },
      fire(type, ev) { for (const fn of this._l[type] || []) fn(ev); },
      setAttribute() {}, removeAttribute() {}, replaceChildren() { this.children = []; },
      append(c) { this.children.push(c); }, showModal() { this.open = true; }, close() { this.open = false; }, focus() {} };
  }
  const ctx = {
    document: { getElementById(id) { if (!nodes.has(id)) nodes.set(id, el()); return nodes.get(id); }, createElement: () => el() },
    localStorage: memStorage(),
    crypto: { getRandomValues: a => a },
    fetch: async () => ({ ok: true, json: async () => [] }),
    AbortController, setTimeout, clearTimeout, console, Uint8Array, Promise,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(soloSource, ctx);
  return { rank: ctx.SkySoloRank, nodes, $: id => { if (!nodes.has(id)) nodes.set(id, el()); return nodes.get(id); } };
}
const flush = () => new Promise(r => setTimeout(r, 0));
function openResult(h) { const btn = h.$('sky-solo-result-button'); btn.fire('click', { currentTarget: btn }); }
const raceOf = score => ({ finish: null, clock: 40, score, passed: score ? 3 : 0, centers: 0, best: 0 });

test('순위: 0점 판에는 「순위 등록」 버튼을 숨기고, 점수가 있으면 보여 준다', () => {
  const h = soloHarness();
  h.rank.end({ events: [], ticket: Promise.resolve({ ticket: 't' }) }, raceOf(0));
  assert.equal(h.$('sky-solo-result-button').hidden, true);
  h.rank.end({ events: [], ticket: Promise.resolve({ ticket: 't' }) }, raceOf(250));
  assert.equal(h.$('sky-solo-result-button').hidden, false);
  h.rank.end({ events: [], ticket: Promise.resolve({ ticket: 't' }) }, raceOf(0));
  assert.equal(h.$('sky-solo-result-button').hidden, true, '다음 0점 판에서 다시 숨김');
});

test('순위: 티켓이 없으면 등록 폼을 숨기고 제출 전부터 등록 불가를 안내한다', async () => {
  const h = soloHarness();
  h.rank.end({ events: [], ticket: Promise.resolve(null) }, raceOf(250));
  await flush();
  openResult(h);
  assert.equal(h.$('sky-solo-form').hidden, true);
  assert.match(h.$('sky-solo-notice').textContent, /온라인 연결을 시작하지 못해 순위에 등록할 수 없어요/);
});

test('순위: 티켓이 도착하면 등록 폼이 뜨고, 확인 중에는 안내 문구만 보여 준다', async () => {
  const h = soloHarness();
  let give; const pending = new Promise(r => { give = r; });
  h.rank.end({ events: [], ticket: pending }, raceOf(250));
  openResult(h);
  assert.equal(h.$('sky-solo-form').hidden, true, '티켓 확인 전에는 폼을 숨긴다');
  assert.match(h.$('sky-solo-notice').textContent, /온라인 연결을 확인하고 있어요/);
  give({ ticket: 't-ok' });
  await flush();
  assert.equal(h.$('sky-solo-form').hidden, false, '티켓이 도착하면 등록 폼 표시');
  assert.equal(h.$('sky-solo-notice').textContent, '');
});

test('순위: 티켓 요청이 거절·시간 초과로 실패해도 폼 없이 안내만 남는다', async () => {
  const h = soloHarness();
  h.rank.end({ events: [], ticket: Promise.reject(new Error('timeout')) }, raceOf(250));
  await flush();
  openResult(h);
  assert.equal(h.$('sky-solo-form').hidden, true);
  assert.match(h.$('sky-solo-notice').textContent, /순위에 등록할 수 없어요/);
  assert.equal(h.$('sky-solo-result-button').hidden, false, '기록 등록 버튼은 남아 안내를 볼 수 있다');
});
