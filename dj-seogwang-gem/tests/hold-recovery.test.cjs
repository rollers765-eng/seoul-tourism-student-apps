const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../js/game.js'),'utf8');
const slice=(a,b)=>src.slice(src.indexOf('  function '+a+'('),src.indexOf('  function '+b+'('));
function setup(){
  let now=1;
  const lane={state:'holding',type:'hold',lane:0,t:0.8,end:3,nextTick:1.01,headVal:100,dt:0};
  const side={state:'holding',type:'side',side:'L',t:0.8,end:3,nextTick:1.01,headVal:100,dt:0};
  const play={playing:true,lanes:[[lane]],sides:[side],combo:2,maxCombo:2,feverLevel:2,rate:100,score:0,transport:{time:()=>now,duration:()=>5,pause:async()=>true,resume:async()=>true}};
  const scores=[],el={};
  const ctx={play,paused:false,pressCounts:{},pointerCounts:{L0:1,SL:1},pointerKeys:{},$:s=>s==='#pause-overlay'?el:null,AUDIO:{playSfx(){}},effects:[],performance:{now:()=>0},LANE_COLORS:['red'],applyJudge:v=>scores.push(v),valueForDt:()=>100,fmtScore:String,fmtTime:String,applyFeverVisual(){},updateSideAlarm(){},toast(){}};
  vm.runInNewContext(slice('keyIdForLane','addHitEffect')+slice('updatePlay','updateSideAlarm')+slice('pauseGame','finishSong')+slice('releaseAllKeys','handleKeyDown'),ctx);
  return {ctx,play,lane,side,scores,set:t=>now=t,resume:async()=>{ctx.pauseGame();ctx.resumeGame();await Promise.resolve();}};
}
test('resume does not award hold ticks while neither key is held',async()=>{
  const g=setup();await g.resume();g.set(1.25);g.ctx.updatePlay(0.016);
  assert.equal(g.play.combo,2);assert.deepEqual(g.scores,[]);
});
test('re-grabbing keys restores both holds without rejudging a SIDE head',async()=>{
  const g=setup();await g.resume();g.set(1.08);g.ctx.pressKey('L0');g.ctx.pressKey('SL');
  assert.deepEqual(g.scores,[]);g.set(3);g.ctx.releaseKey('L0');g.ctx.releaseKey('SL');
  assert.deepEqual(g.scores,[100,100]);
});
test('an unclaimed interrupted hold resolves once using ordinary and SIDE rules',async()=>{
  const g=setup();await g.resume();g.set(1.6);g.ctx.updatePlay(0.016);g.ctx.updatePlay(0.016);
  assert.equal(g.lane.state,'done');assert.equal(g.side.state,'done');
  assert.deepEqual(g.scores,[0,1]);
});
test('late release of a stale input does not sever an unreclaimed hold',async()=>{
  const g=setup();await g.resume();g.set(1.05);g.ctx.releaseKey('L0');g.ctx.releaseKey('SL');
  assert.equal(g.lane.state,'holding');assert.equal(g.side.state,'holding');assert.deepEqual(g.scores,[]);
});
