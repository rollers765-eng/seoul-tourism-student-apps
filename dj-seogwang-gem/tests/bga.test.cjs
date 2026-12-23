'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const scenes = require('../js/bga-scenes.js');
const {cutAt,rawTime,lyricAt,create} = require('../js/bga.js');

for (const [id,times] of Object.entries({
  'first-greeting-b':[0,12.3,49.4,86.4,122.325],
  'first-train-a':[0,7.6,45.6,83.5,125.269]
})) {
  test(id + ' provisional A–D, contiguous, no lyrics', () => {
    const scene = scenes[id];
    assert.equal(scene.timeline,'provisional');
    assert.equal(scene.lyricsVerified,false);
    assert.deepEqual(scene.lyrics,[]);
    for (let i=0;i<4;i++) {
      assert.equal(cutAt(scene,times[i]).id,'ABCD'[i]);
      assert.equal(cutAt(scene,times[i+1]-.001).id,'ABCD'[i]);
      assert.equal(lyricAt(scene,times[i]),'');
    }
    assert.equal(cutAt(scene,times[4]),undefined);
  });
}
test('raw clock restores signed song and output offsets including negative transport time',()=>{
  for (const offset of [-180,0,150]) for (const song of [{},{offsetMs:42},{offsetMs:-37}]) {
    for (const raw of [0,.01,7.6,49.4,83.5]) {
      const adjusted = raw-((song.offsetMs||0)+offset)/1000;
      assert.ok(Math.abs(rawTime(adjusted,song,offset)-raw)<1e-9);
    }
  }
});
test('verified cues only, end exclusive',()=>{
  const scene={lyrics:[{start:2,end:4,text:'✓'}]};
  assert.equal(lyricAt(scene,2),'');
  scene.lyricsVerified=true;
  assert.equal(lyricAt(scene,2),'✓');
  assert.equal(lyricAt(scene,4),'');
});
test('render, crossfade, pause, reduced motion, settings, fallback and cleanup',()=>{
  let draws=0, t=0;
  const ctx=new Proxy({
    createLinearGradient(){return {addColorStop(){}};},
    drawImage(){draws++;}
  },{get:(o,k)=>o[k] || (()=>{})});
  const canvas={style:{},getContext:()=>ctx,getBoundingClientRect:()=>({width:1280,height:800})};
  const caption={};
  global.window={innerWidth:1280,innerHeight:800};
  global.document={createElement:()=>({...canvas})};
  try {
    const engine=create(canvas,caption,scenes);
    const opts={bgaOn:true,lyricsOn:true,bgBrightness:.65};
    engine.configure(opts,false);
    for(const [id,scene] of Object.entries(scenes)) {
      t=0;
      engine.start({id},()=>t);
      assert.equal(canvas.style.opacity,'0.65');
      for(const cut of scene.cuts) {
        t=cut.start+.5;
        const before=draws;
        assert.ok(engine.tick());
        assert.equal(draws-before,cut.start ? 4 : 2);
        assert.equal(engine.state().cut,cut.id);
        assert.ok(caption.hidden);
      }
      engine.pause();
      const paused=engine.state().time;
      t+=2; engine.tick();
      assert.equal(engine.state().time,paused);
      engine.resume(); engine.configure(opts,true); engine.tick();
      const count=draws;
      t+=1; engine.tick();
      assert.equal(draws,count);
      engine.configure({...opts,bgaOn:false},false);
      assert.equal(engine.tick(),false);
      assert.ok(canvas.hidden);
      engine.configure(opts,false);
    }
    engine.start({id:'custom-unknown'},()=>0);
    assert.equal(engine.tick(),false);
    engine.stop();
    assert.ok(canvas.hidden && caption.hidden);
  } finally {delete global.window; delete global.document;}
});

const {motion, layout, transition, shouldDraw}=require('../js/bga.js');
const greeting=scenes['first-greeting-b'], train=scenes['first-train-a'];
test('4/4 hand pulse repeats each beat while feet alternate',()=>{
  const beat=60/greeting.bpm;
  const pose=t=>motion(greeting,greeting.cuts[2],t,false);
  const a=pose(56), b=pose(56+beat);
  assert.ok(Math.abs(a.pulse-b.pulse)<1e-10);
  assert.ok(Math.abs(a.step+b.step)<1e-10);
});
test('3/4 sway repeats once per bar, with increasing rail velocity',()=>{
  const bar=180/train.bpm;
  for(const cut of train.cuts.slice(2)) {
    const pose=t=>motion(train,cut,cut.start+t,false);
    assert.ok(Math.abs(pose(2).sway-pose(2+bar).sway)<1e-10);
    assert.ok(pose(20+bar).travel-pose(20).travel>pose(2+bar).travel-pose(2).travel);
  }
});
test('train bridge ends at 91.1 seconds',()=>{
  const amount=t=>motion(train,cutAt(train,t),t,false).bridge;
  assert.deepEqual([83.49,83.5,88,91.1,100].map(amount),[0,1,1,0,0]);
  assert.ok(amount(90.5)>0 && amount(90.5)<1);
});
test('all static poses are invariant, including the bridge',()=>{
  for(const scene of Object.values(scenes)) for(const cut of scene.cuts) {
    assert.deepEqual(motion(scene,cut,cut.start,true),motion(scene,cut,cut.end-.01,true));
    assert.equal(transition(cut,cut.start,true),1);
  }
});
test('crossfade is continuous, monotonic and complete after 1.15s',()=>{
  for(const scene of Object.values(scenes)) for(const cut of scene.cuts.slice(1)) {
    const f=t=>transition(cut,cut.start+t,false);
    assert.equal(f(0),0);
    assert.ok(f(.2)<f(.575) && f(.575)<f(.95));
    assert.ok(Math.abs(f(.575)-.5)<1e-10);
    assert.equal(f(1.16),1);
  }
});
test('frame cap, static cut switch and forced layout refresh',()=>{
  const [a,b]=train.cuts;
  assert.equal(shouldDraw(false,a,b,false,.015),false);
  assert.equal(shouldDraw(false,a,a,false,1/30),true);
  assert.equal(shouldDraw(false,a,a,true,4),false);
  assert.equal(shouldDraw(false,a,b,true,4),true);
  assert.equal(shouldDraw(true,a,a,true,0),true);
});
test('student anchors clear desktop panels and use full tablet margins',()=>{
  assert.ok(layout(428,800,1280,false,false).x<150);
  assert.ok(layout(428,800,1280,false,true).x>278);
  assert.equal(layout(172,1024,768,false,true).room,172);
  assert.equal(layout(390,93,390,true,false).unit,93);
});

test('sustained slow frames lower the refresh cap to 14fps and a new start resets it',()=>{
  let draws=0, t=0;
  const ctx=new Proxy({
    createLinearGradient(){return {addColorStop(){}};},
    drawImage(){draws++;}
  },{get:(o,k)=>o[k] || (()=>{})});
  const canvas={style:{},getContext:()=>ctx,getBoundingClientRect:()=>({width:1280,height:800})};
  const caption={};
  global.window={innerWidth:1280,innerHeight:800};
  global.document={createElement:()=>({...canvas})};
  try {
    const engine=create(canvas,caption,scenes);
    const opts={bgaOn:true,lyricsOn:true,bgBrightness:.85};
    engine.configure(opts,false);
    engine.start({id:'first-greeting-b'},()=>t);
    assert.equal(engine.state().lowPower,false);
    assert.equal(engine.state().fpsCap,30);
    for(let i=0;i<40;i++){ t+=0.034; engine.tick(); }
    assert.equal(engine.state().lowPower,false,'정상 30fps 간격은 완화하지 않는다');
    for(let i=0;i<40;i++){ t+=0.06; engine.tick(); }
    assert.equal(engine.state().lowPower,true);
    assert.equal(engine.state().fpsCap,14);
    const before=draws;
    t+=0.04; engine.tick();
    assert.equal(draws,before,'14fps 상한 아래 간격은 다시 그리지 않는다');
    t+=0.075; engine.tick();
    assert.equal(draws,before+2,'1/14초를 넘으면 다시 그린다');
    t=0; engine.start({id:'first-train-a'},()=>t);
    assert.equal(engine.state().lowPower,false);
    assert.equal(engine.state().fpsCap,30);
  } finally {delete global.window; delete global.document;}
});
