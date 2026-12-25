const test=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
const Beat=require('../engine.js');
const read=p=>fs.readFileSync(path.join(__dirname,'../..',p),'utf8');
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);

test('11 output timestamps use actual fields, extrapolate and reject invalid samples',()=>{
 const h=read('beat/index.html'), impl=h.slice(h.indexOf('  position(){'),h.indexOf('  async ready(){')).trim().replace(/,$/,'');
 let now=1000, stamp={performanceTime:920,contextTime:8.82};
 const clock=vm.runInNewContext('({'+impl+'})',{performance:{now:()=>now},clamp:(x,a,b)=>Math.max(a,Math.min(x,b))});
 Object.assign(clock,{ctx:{currentTime:9.02,state:'running',outputLatency:.14,getOutputTimestamp:()=>stamp},startAt:2,playing:true,lastHeard:999});
 near(clock.position(),6.9);
 stamp={performanceTime:1000,contextTime:13};
 near(clock.position(),6.88);
 stamp={performanceTime:10,contextTime:8.9};
 near(clock.position(),6.88);
});

test('12 short hold re-contact preserves note without awarding elapsed release time',()=>{
 const r=Beat.create([{time:1,lane:1,type:'hold',duration:1}],()=>{},.25);
 r.press(1,1); r.release(1,1.24); r.tick(1.30);
 assert.equal(r.notes[0].state,'held');assert.equal(r.stats().bonus,0);
 r.press(1,1.32);assert.equal(r.stats().bonus,0);
 r.tick(2.01);assert.equal(r.stats().counts.PERFECT,1);
 assert.equal(r.stats().bonus,30);
 const fail=Beat.create([{time:1,lane:1,type:'hold',duration:1}]);
 fail.press(1,1);fail.release(1,1.20);fail.tick(1.42);
 assert.equal(fail.stats().counts.MISS,1);
});

test('12 wheel tap uses the down timestamp and the last owner releases the lane',()=>{
 const h=read('ez2-g/app.js'), src=h.slice(h.indexOf('function input('),h.indexOf('addEventListener("keydown"'));
 const called=[], pointers=new Map(), pressed=new Map();
 const board={setPointerCapture(){}};
 const ctx={active:true,pads:Array.from({length:7},()=>({classList:{add(){},remove(){}}})),pressed,pointers,holdLights:0,wheelZone:null,clock:t=>t??99,
  padBounds:Array.from({length:7},(_,i)=>[i*50,(i+1)*50]),cachePadBounds(){},$:()=>board,
  scratchWheel(){},spinWheel(){},wheelTick:()=>false,keyTick(){},pedalKick(){},song:{pedal:true},
  run:{press:(...a)=>called.push(['press',...a]),release:(...a)=>called.push(['release',...a])}};
 vm.runInNewContext(src,ctx);
 const ev=(pointerId,clientX,timeStamp)=>({pointerId,clientX,clientY:0,timeStamp,button:0,pointerType:'mouse',preventDefault(){},type:'pointerup'});
 board.onpointerdown(ev(1,8,1));board.onpointerup(ev(1,8,1.1));
 board.onpointerdown(ev(1,58,2));board.onpointerdown(ev(2,58,2.02));board.onpointerup(ev(1,58,2.08));
 assert.deepEqual(called,[['press',0,1],['press',1,2]]);
 board.onpointerup(ev(2,58,2.11)); assert.deepEqual(called.at(-1),['release',1,2.11]);
});

test('11 held ticks award matching score and combo only while held',()=>{
 const h=read('beat/index.html'), start=h.indexOf('const holdGrace='), end=h.indexOf('function updateNotes',start);
 const game={song:{spb:.5},earned:0,combo:0,maxCombo:0,gauge:0,laneFlash:[0]};
 const calls=[];
 const g={game,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),spawnParticles(){},setJudge(...args){calls.push(args)},breakHold:n=>n.state='broken'};
 vm.runInNewContext(h.slice(start,end),g);
 const n={t:1,hold:1,tickIdx:0,tickCount:3,lane:0,releaseAt:null,state:'holding'};
 g.stepHold(n,1.25,true);
 g.stepHold(n,1.49,false);g.stepHold(n,1.5,false);
 g.stepHold(n,1.58,true);g.stepHold(n,1.75,true);
 assert.equal(game.earned,400);assert.equal(game.combo,2);
 assert.equal(calls.length,2);
 const tail={...n,releaseAt:1.9,state:'holding'};g.stepHold(tail,2,false);assert.equal(tail.state,'holding');
 const early={...n,releaseAt:1.79,state:'holding'};g.stepHold(early,2,false);assert.equal(early.state,'broken');
});

test('12 wheel gestures never score ordinary presses inside a spin zone on touch',()=>{
 const h=read('ez2-g/app.js'), src=h.slice(h.indexOf('function input('),h.indexOf('addEventListener("keydown"'));
 const board={setPointerCapture(){}};let presses=0,spin=0;
 const c={active:true,pads:[{classList:{add(){},remove(){}}}],pressed:new Map(),pointers:new Map(),holdLights:0,
  clock:t=>t,padBounds:[[0,50]],$:()=>board,wheelZone:{start:1,end:2},wheelTick:t=>{if(t>=1&&t<2){spin++;return true}return false;},
  Beat,run:{press(){presses++}},scratchWheel(){},spinWheel(){}};
 vm.runInNewContext(src,c);
 const e=(clientY,timeStamp)=>({pointerId:1,clientX:8,clientY,timeStamp,button:0,pointerType:'touch',preventDefault(){}});
 board.onpointerdown(e(0,1.01));board.onpointermove(e(30,1.12));board.onpointerup(e(30,1.18));
 assert.equal(spin,1);assert.equal(presses,0);
});
