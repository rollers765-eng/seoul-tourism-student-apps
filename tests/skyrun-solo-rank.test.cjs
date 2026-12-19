const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../skyrun/flight-race.js');
const F=require('../skyrun/solo-rank.js');
test('records only gates and compresses repeated misses at the final ring',()=>{
  const t=[];
  F.capture(t,{type:'gate',index:0,center:true},1);
  F.capture(t,{type:'miss'},1);
  F.capture(t,{type:'miss'},12);
  F.capture(t,{type:'miss'},12);
  F.capture(t,{type:'gate',index:12,center:false},13);
  F.capture(t,{type:'end'},13);
  assert.equal(t.join(''),'CMSP');
});
test('report preserves the original race stats and finish-time bonus input',()=>{
  const race=R.create(0),r=R.RINGS[0],x=Math.sin(r.heading),z=-Math.cos(r.heading);
  let events=R.tick(race,{x:r.x-x,y:r.y,z:r.z-z},{x:r.x+x,y:r.y,z:r.z+z},1/90);
  const t=[];events.forEach(e=>F.capture(t,e,race.next));
  assert.deepEqual(F.report(t,race),{p_events:'C',p_remaining:0,p_completed:false,p_score:250,p_passed:1,p_centers:1,p_combo:1});
  race.finish=31.009;race.clock=28.991;
  assert.equal(F.report(t,race).p_remaining,28.991);
});

const {requestStartTicket}=require('../skyrun/solo-rank.js');
function ticketHarness({stale=false, slow=false, denied=false, rejected=false, failAgain=false}={}){
 let now=0;
 const calls=[];
 let active=true;
 const start=async timeout=>{
  calls.push(timeout);
  if(denied)return {ok:false,reason:'busy'};
  if(rejected)throw Object.assign(Error('rejected'),{noRetry:true});
  if(calls.length===1 || failAgain){ if(slow)now=900; throw Error('offline'); }
  return {ticket:'ticket'};
 };
 return {calls,result:()=>requestStartTicket(start,()=>active,()=>now,async ms=>{now+=ms;if(stale)active=false;})};
}
test('quick network failure is retried once before takeoff',async()=>{
 const h=ticketHarness();assert.deepEqual(await h.result(),{ticket:'ticket'});
 assert.deepEqual(h.calls,[undefined,500]);
});
test('no late retry, aborted round, or retry after an explicit server denial',async()=>{
 for(const opts of [{slow:true},{stale:true},{denied:true},{rejected:true}]){
  const h=ticketHarness(opts);assert.equal((await h.result())?.ticket,undefined);
  assert.equal(h.calls.length,1);
 }
});
test('second connection failure ends the reconnect attempt',async()=>{
 const h=ticketHarness({failAgain:true});assert.equal(await h.result(),null);
 assert.equal(h.calls.length,2);
});
