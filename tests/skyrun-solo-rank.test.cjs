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
  if(calls.length===1 || failAgain){ if(slow)now=2900; throw Error('offline'); }
  return {ticket:'ticket'};
 };
 return {calls,result:()=>requestStartTicket(start,()=>active,()=>now,async ms=>{now+=ms;if(stale)active=false;})};
}
test('quick network failure is retried once before takeoff',async()=>{
 const h=ticketHarness();assert.deepEqual(await h.result(),{ticket:'ticket'});
 assert.deepEqual(h.calls,[undefined,1500]);
});
test('no late retry, aborted round, or retry after an explicit server denial',async()=>{
 for(const opts of [{slow:true},{stale:true},{denied:true},{rejected:true}]){
  const h=ticketHarness(opts);assert.equal((await h.result())?.ticket,undefined);
  assert.equal(h.calls.length,1);
 }
});
test('느린 와이파이에서는 서버가 봐주는 3초 안에서만 몇 번 더 시도한다',async()=>{
 const h=ticketHarness({failAgain:true});assert.equal(await h.result(),null);
 assert.equal(h.calls.length,5);assert.ok(h.calls.slice(1).every(ms=>ms>=250&&ms<=1500));
});
test('1.4초 만에 끊긴 첫 요청 뒤에도 다시 시도해 표를 받는다',async()=>{
 let now=0,n=0;const start=async()=>{if(++n===1){now=1400;throw Error('slow');}return {ticket:'t'};};
 assert.deepEqual(await requestStartTicket(start,()=>true,()=>now,async ms=>{now+=ms;}),{ticket:'t'});
});
test('자동 별명에는 학번처럼 보이는 숫자 네 개가 이어지지 않는다',()=>{
 const {softName}=require('../skyrun/solo-rank.js');
 for(const raw of ['윙12345678','윙a1234bcd','윙0000000f','윙ab12cd34']){const v=softName(raw);assert.doesNotMatch(v,/\d{4,}/);assert.equal(v.length,raw.length);assert.match(v,/^[가-힣a-zA-Z0-9_-]{2,12}$/);}
 assert.equal(softName('윙ab12cd34'),'윙ab12cd34');
});
