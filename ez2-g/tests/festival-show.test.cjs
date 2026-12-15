const test=require('node:test'),assert=require('node:assert/strict');
const show=require('../festival-show.js');
test('mirror radius is 1.5x and remains entirely above the seam',()=>{
 for(const [w,h,sky] of [[320,450,86],[390,460,115],[720,245,65],[1000,700,160]]){
  const b=show.mirror(w,h,sky,3,false);
  assert.equal(b.target,1.5*Math.min(36,w*.06,h*.073));
  assert.ok(b.y+b.r<=sky-5 && b.y-b.r>=0);
  assert.ok(show.mirror(w,h,sky,0,false).y<0);
 }
});
test('last chorus climax lands on measured beat and fires once per run',()=>{
 const song={seconds:39,bpm:120,offset:0,lyrics:[{t:9,section:'후렴'},{t:12,section:'Verse'},{t:22.3,section:'Chorus'},{t:29,section:'Outro'}],beatMarkers:[[22.2,1],[22.7,0],[23.2,0],[23.7,0],[24.2,1]]};
 const c=show.climax(song);assert.equal(c,24.2);
 const s={}; assert.equal(show.burst(s,c-.01,c,false),0);
 assert.ok(show.burst(s,c+.25,c,false)>.9);
 assert.equal(show.burst(s,c+.4,c,true),0);
 assert.equal(show.burst(s,c+1.2,c,false),0);
 assert.equal(show.burst(s,c+.2,c,false),0);
 assert.ok(show.burst({},c+.2,c,false)>0);
 assert.ok(show.climax({...song,lyrics:[],beatMarkers:[]})<song.seconds-1.2);
});
test('each bank has six lenses clear of the chart with beat-synced intensity',()=>{
 for(const side of [-1,1]){
  const a=show.spots(390,104,side,16,false);
  assert.equal(a.length,6);
  assert.ok(a.every(p=>side<0?p.x+p.r<98:p.x-p.r>292));
  assert.notDeepEqual(a,show.spots(390,104,side,16.5,false));
  assert.deepEqual(show.spots(390,104,side,16,true),show.spots(390,104,side,16.5,true));
 }
});
test('two depth planes stay at the wings, plume rises and embers dissipate by cutoff',()=>{
 for (const [w,h] of [[314,422],[384,459],[592,181],[700,700]]) for(const side of [-1,1]){
  for (let f=0;f<108;f++){
   const age=f/100, strength=show.burst({},age,0,false);
   for(const rear of [true,false]){
    const jet=show.jetPose(w,h,age,strength,side,rear);
    assert.ok(jet.frame>=0 && jet.frame<40);
    assert.ok(jet.y-jet.tall>=0 && jet.y<h);
    assert.ok(jet.x+jet.lean+jet.span*.5<w*.25);
    assert.ok(jet.x+jet.radius<w*.26*(1-jet.y/h));
   }
  }
  const peak=show.jetPose(w,h,.28,1,side,false);
  assert.ok(peak.tall>h*.55);
  assert.ok(peak.tall>show.jetPose(w,h,.05,.4,side,false).tall);
 }
});
test('only a wheel owner inside the spin window gets continuous contact light',()=>{
 const spin={start:10,end:12}, held=new Map([[0,new Set([5])]]);
 assert.equal(show.wheelContact(null,10.2,held),false);
 assert.equal(show.wheelContact(spin,9.999,held),false);
 assert.equal(show.wheelContact(spin,10,held),true);
 assert.equal(show.wheelContact(spin,11.999,held),true);
 assert.equal(show.wheelContact(spin,12,held),false);
 held.delete(0);held.set(1,new Set([2]));
 assert.equal(show.wheelContact(spin,11,held),false);
});
