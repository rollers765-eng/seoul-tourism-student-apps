// 8번 인형뽑기 — 뽑은 한 마리는 정확히 한 마리로 센다 (같은 종류가 여러 마리 있어도)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { join } = require('node:path');
const src = fs.readFileSync(join(__dirname, '../claw3d/game.js'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };

function harness() {
  const toasts = [], caught = [];
  let given = null;
  const c = vm.createContext({
    Set, Math, performance: { now: () => 1e6 },
    CFG: { chute: { x: -0.74, z: 0.44 }, floorY: 0.9, dollScale: 1 }, THREE: null,
    DOLL_BY_ID: { chef: { id: 'chef', name: '요리사' }, baker: { id: 'baker', name: '제빵사' } },
    state: { phase: 'release', pendingWins: [], lastResult: null, carried: new Set() },
    Sound: { success() {}, fanfare() {}, slip() {} }, toast: (t) => toasts.push(t),
    phys: { resetDolls: (ids) => { given = [...ids]; }, readState: () => null },
    buildDoll: () => ({ scale: { setScalar() {} }, position: { set() {} } }), dollRoot: { add() {} },
    placeShadow() {}, syncDollsState() {}, clearDolls() { vm.runInContext('dolls = []', c); },
    pickDollIds: () => ['chef', 'baker', 'chef', 'chef'],
    registerCatch(d) { caught.push(d.uid); c.state.lastResult = { ok: true, id: d.def.id, isNew: false }; },
  });
  vm.runInContext('let dolls = [];\n' + cut('  function layoutDolls() {', '  const _shadowSize') + cut('  let lastSlipToast = 0;', '  // 인형에서 집게가 노려야') + '\nthis.dollsNow = () => dolls;', c);
  c.layoutDolls();
  const ev = (o = {}) => ({ touched: [], lifted: [], slipped: [], caught: [], ...o });
  return { c, toasts, caught, uids: () => given, poll: (e, dolls = []) => c.pollEvents({ events: ev(e), dolls }) };
}

test('같은 종류라도 인형마다 다른 번호를 물리에 넘긴다', () => {
  const h = harness();
  assert.equal(new Set(h.uids()).size, 4);
  assert.deepEqual(h.uids(), Array.from(h.c.dollsNow(), (d) => d.uid));
});

test('요리사 한 마리를 뽑으면 여러 프레임이 지나도 한 마리로 센다', () => {
  const h = harness(), uid = h.uids()[2];
  for (let i = 0; i < 30; i++) h.poll({ caught: [uid] });
  assert.deepEqual(h.caught, [uid]);
  assert.equal(h.c.state.pendingWins.length, 1);
  assert.equal(h.c.dollsNow().filter((d) => d.caught).length, 1, '나머지 요리사는 기계 안에 그대로 보인다');
});

test('같은 종류 두 마리를 함께 뽑으면 두 마리다', () => {
  const h = harness(), [a, , b] = h.uids();
  for (let i = 0; i < 5; i++) h.poll({ caught: [a, b] });
  assert.deepEqual(h.caught, [a, b]);
});

test('「아깝다」는 집게가 배출구까지 물고 온 인형에만 뜬다', () => {
  const h = harness(), uid = h.uids()[1];
  const near = [{ id: uid, x: -0.4, y: 1.0, z: 0.44, caught: false }];
  h.poll({}, near);
  assert.deepEqual(h.toasts, [], '원래 구멍 옆에 있던 인형');
  h.c.state.carried.add(uid);
  h.poll({}, near);
  assert.match(h.toasts[0], /아깝다/);
});

test('「다시 도전」마다 인형 종류와 황금 교표를 새로 추첨한다', () => {
  assert.match(cut('  function retryRound() {', '\n  }'), /roundSeed = newSeed\(\);\s*startRound\(\);/);
  assert.match(cut('  function pickDollIds() {', '\n  }'), /mulberry32\(\(roundSeed \^/);
});
