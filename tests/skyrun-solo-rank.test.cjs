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
