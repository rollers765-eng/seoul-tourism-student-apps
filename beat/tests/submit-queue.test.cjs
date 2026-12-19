const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const html = readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const code = html.slice(html.indexOf('function submitQueue()'), html.indexOf('async function submitScore('));
assert.ok(code.length > 0);
const entry = (score, overrides = {}) => ({
  p_song_id:'song', p_difficulty:'easy', p_nickname:'player', p_score:score,
  p_grade:'A', p_max_combo:20, ...overrides
});
const setup = (rpc = async () => {}, pending = []) => {
  let raw = JSON.stringify(pending);
  const store = {get: () => JSON.parse(raw), set: (_, value) => { raw = JSON.stringify(value); }};
  const queue = runInNewContext(code + '\n({queueSubmit, flushSubmitQueue})', {store,supabaseRpc:rpc});
  return {...queue, read: () => JSON.parse(raw)};
};
const gate = () => {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve=ok; reject=fail; });
  return {promise,resolve,reject};
};

test('an offline lower or tied score never replaces the queued best', () => {
  const q=setup();
  const best=entry(90000);
  q.queueSubmit(best);
  q.queueSubmit(entry(70000));
  q.queueSubmit(entry(90000,{p_max_combo:10}));
  assert.deepEqual(q.read(),[best]);
});

test('a better score coalesces only within the same song, difficulty and nickname', () => {
  const other=[entry(31,{p_song_id:'other'}),entry(32,{p_difficulty:'hard'}),entry(33,{p_nickname:'other'})];
  const q=setup(undefined,[entry(200),...other,entry(100)]);
  q.queueSubmit(entry(500));
  assert.deepEqual(q.read(),[...other,entry(500)]);
});

test('successful flush cannot delete a newer best or another song queued in flight', async () => {
  const rpc=gate();
  const q=setup(()=>rpc.promise,[entry(250)]);
  const done=q.flushSubmitQueue();
  const newer=entry(500), other=entry(400,{p_song_id:'other'});
  q.queueSubmit(newer); q.queueSubmit(other);
  rpc.resolve();
  assert.equal(await done,false);
  assert.deepEqual(q.read(),[newer,other]);
});

test('failed old submission does not restore an entry replaced by a better score', async () => {
  const rpc=gate();
  const q=setup(()=>rpc.promise,[entry(250)]);
  const done=q.flushSubmitQueue();
  q.queueSubmit(entry(500));
  rpc.reject(new Error('offline'));
  assert.equal(await done,false);
  assert.deepEqual(q.read(),[entry(500)]);
});

test('concurrent flushes share work; only acknowledged entries are removed', async () => {
  const rpc=gate(); let calls=0;
  const failed=entry(200,{p_song_id:'other'});
  const q=setup(async (_,record)=>{
    calls++;
    if (record.p_song_id==='other') throw new Error('offline');
    await rpc.promise;
  },[entry(300),failed]);
  const first=q.flushSubmitQueue(), second=q.flushSubmitQueue();
  rpc.resolve();
  assert.deepEqual(await Promise.all([first,second]),[false,false]);
  assert.equal(calls,2);
  assert.deepEqual(q.read(),[failed]);
});

test('another song never evicts an unrelated unsent result', () => {
  const old=Array.from({length:50}, (_,i)=>entry(i+1,{p_nickname:'test-'+i}));
  const q=setup(undefined,old);
  q.queueSubmit(entry(300));
  assert.deepEqual(q.read(),[...old,entry(300)]);
});
