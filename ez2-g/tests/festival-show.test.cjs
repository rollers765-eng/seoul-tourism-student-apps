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
