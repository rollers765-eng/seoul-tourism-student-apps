const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');

const html = fs.readFileSync(path.join(__dirname, '../block-tower-2/index.html'), 'utf8');
const start = html.indexOf('const NAMES=');
const end = html.indexOf('\nconst SCALE=', start);
assert(start >= 0 && end > start, 'could not locate browser game engine');
const CORE = vm.runInNewContext(html.slice(start, end) + '\nCORE');
const simulatorUrl = pathToFileURL(path.join(__dirname, '../supabase/functions/block-tower-2-weekly-rank/rank-sim.mjs'));

function position(state, now) {
  const next = CORE.nextBlock(state);
  const span = CORE.W - next.width;
  let x = CORE.movingX(span, state.move, now, CORE.speedFor(state));
  if (state.windUntil > now && state.windDir !== 0) {
    const drift = state.windDir * Math.round(Math.min(0.2 * next.width, 24) * (state.windStrength === 2 ? 1 : 0.6));
    x = Math.max(0, Math.min(CORE.W - next.width, x + drift));
  }
  return x;
}

function perfectTrace(seed) {
  let state = CORE.initial(0, 1, seed);
  const trace = [];
  while (!state.ended && trace.length < 100) {
    let chosen = null;
    const target = state.blocks.at(-1).x;
    for (let t = state.move + 55; t < state.endAt; t++) {
      if (Math.abs(position(state, t) - target) <= 5) {
        chosen = t;
        break;
      }
    }
    if (chosen === null) break;
    trace.push(chosen);
    state = CORE.drop(state, position(state, chosen), chosen);
  }
  return {trace, state};
}

test('server simulator matches the browser engine for clean, special-block and windy rounds', async () => {
  const {simulate} = await import(simulatorUrl.href);
  for (const seed of [1, 2, 17, 2147483647, 4294967295]) {
    const {trace, state} = perfectTrace(seed);
    assert.ok(trace.length >= 20, `seed ${seed} should exercise the 20-floor wind/milestone path`);
    const server = simulate(trace, seed);
    assert.equal(server.valid, true, `seed ${seed} should be accepted`);
    for (const key of ['score', 'floors', 'lives', 'ended', 'endAt', 'maxFloor']) {
      const clientValue = key === 'floors' ? state.blocks.length - 1 : state[key];
      assert.equal(server[key], clientValue, `${key} mismatch for seed ${seed}`);
    }
  }
});

test('server rejects malformed or impossible traces', async () => {
  const {simulate} = await import(simulatorUrl.href);
  assert.equal(simulate([], 1).valid, true);
  assert.equal(simulate([100, 100], 1).valid, false);
  assert.equal(simulate([-1], 1).valid, false);
  assert.equal(simulate([Number.NaN], 1).valid, false);
  assert.equal(simulate([60000], 1).valid, false);
  assert.equal(simulate(Array(2501).fill(55), 1).valid, false);
  assert.equal(simulate([], 0).valid, false);
  assert.equal(simulate([], 0x100000000).valid, false);
});

test('nickname policy accepts aliases but rejects likely names, student IDs and invalid lengths', async () => {
  const {validNickname} = await import(simulatorUrl.href);
  assert.equal(validNickname('블록별17').valid, true);
  assert.equal(validNickname('Tower_9').valid, true);
  assert.equal(validNickname('블록').valid, true);
  assert.equal(validNickname('김민수').reason, 'name');
  assert.equal(validNickname('s20251234').reason, 'student-id');
  assert.equal(validNickname('12-3-456').valid, false);
  assert.equal(validNickname('1').valid, false);
  assert.equal(validNickname('별명abcdefghijk').valid, false);
  assert.equal(validNickname('a b').valid, false);
  assert.equal(validNickname('12345').valid, false);
});

test('browser stores game-2 personal best separately and submits only a solo round trace', () => {
  assert.match(html, /const storeKey='seogwang\.arcade\.blockTower2\.best\.v1'/);
  assert.match(html, /if\(players===1\) round=await window\.BT2WeeklyRank\?\.begin/);
  assert.match(html, /if\(rankedRound&&CORE\.remaining\(s,now\)>0\) rankTrace\.push\(elapsed\)/);
  assert.match(html, /window\.BT2WeeklyRank\?\.finish\(submittedRound,submittedTrace,submittedEnd,type\)/);
  const client = fs.readFileSync(path.join(__dirname, '../block-tower-2/weekly-rank.js'), 'utf8');
  assert.match(client, /const STORE='seogwang\.arcade\.blockTower2\.rank\.v1'/);
  assert.ok(client.includes('/^[가-힣A-Za-z0-9_-]+$/'));
  assert.match(client, /attest\.checked/);
});

test('a missed rewarded gold block consumes the reward in both engines', async () => {
  const {simulate} = await import(simulatorUrl.href);
  const seed=17;
  let state=CORE.initial(0,1,seed);
  const trace=[];
  function choose(miss){
    for(let t=state.move+55;t<state.endAt;t++){
      const x=position(state,t), top=state.blocks.at(-1), n=CORE.nextBlock(state);
      const overlap=Math.min(x+n.width,top.x+top.width)-Math.max(x,top.x);
      if(miss==='trim' ? overlap>=20&&overlap<=35 : miss ? overlap<7 : Math.abs(x-top.x)<=5){
        trace.push(t); state=CORE.drop(state,x,t); return;
      }
    }
    assert.fail('no reachable position');
  }
  choose('trim');
  for(let i=0;i<10;i++) choose(false);
  assert.equal(state.goldLeft,1);
  assert.equal(CORE.nextBlock(state).kind,'gold');
  choose(true);
  assert.equal(state.goldLeft,0);
  assert.notEqual(CORE.nextBlock(state).kind,'gold');
  choose(false);
  for(const k of ['score','lives','endAt','maxFloor']) assert.equal(simulate(trace,seed)[k],state[k],k);
});
