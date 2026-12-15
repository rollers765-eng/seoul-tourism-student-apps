const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const get=f=>readFileSync(require('node:path').join(__dirname,'..',f),'utf8');
test('same-size sky resize leaves canvas pixels and context state intact',()=>{
 let writes=0,w=0,h=0;
 const rig={clientWidth:390,clientHeight:110,get width(){return w},get height(){return h},
  set width(v){writes++;w=v},set height(v){writes++;h=v},getContext:()=>({})};
 const c={document:{getElementById:()=>rig},devicePixelRatio:3};
 vm.runInNewContext(get('lighting.js')+'\nglobalThis.lightingApi=lighting;',c);
 c.lightingApi.resize();
 assert.equal(writes,2);
 for(let i=0;i<12;i++) c.lightingApi.resize();
 assert.equal(writes,2,'no backing-store reset without real geometry changes');
 rig.clientHeight=115;c.lightingApi.resize();
 assert.equal(writes,3,'real resize updates only its changed axis');
});
test('mobile graphics budget reacts to sustained late frames, not a single resize/background gap',()=>{
 const c={document:{getElementById:()=>({getContext:()=>({})})},devicePixelRatio:2};
 vm.runInNewContext(get('lighting.js')+'\nglobalThis.lightingApi=lighting;',c);
 const renderer=c.lightingApi;
 renderer.resetBudget();
 assert.equal(renderer.observeFrame(0),false);
 assert.equal(renderer.observeFrame(300),false);
 for(let i=1;i<=16;i++) assert.equal(renderer.observeFrame(300+16.7*i),false);
 for(let i=1;i<8;i++) assert.equal(renderer.observeFrame(568+27*i),false);
 assert.equal(renderer.observeFrame(568+27*8),true);
 assert.equal(renderer.observeFrame(800),true,'keep the lighter mode until the next song');
 renderer.resetBudget();
 assert.equal(renderer.observeFrame(1000),false);
});
test('redundant fullscreen event does not pause the running game',async()=>{
 const listeners={},events={};let pauses=0,resets=0,fullscreenCalls=0;
 const root={dataset:{},requestFullscreen(){fullscreenCalls++}};
 const find={
   displayOptions:{open:false,querySelectorAll:()=>[],addEventListener(){},showModal(){this.open=true}},
   displayStatus:{},direction:{},fullHome:{},fullMenu:{}
 };
 const c={albumFlow:{reset:()=>resets++},document:{documentElement:root,addEventListener:(e,f)=>listeners[e]=f},
  screen:{orientation:{addEventListener:(e,f)=>events[e]=f}},$:i=>find[i],page:'stage',
  addEventListener(){},pauseGame:()=>pauses++,clearControls(){},setTimeout};
 vm.runInNewContext(get('deck.js'),c);
 listeners.fullscreenchange();
 assert.equal(pauses,0);
 assert.equal(fullscreenCalls,0);
 c.document.fullscreenElement=root;listeners.fullscreenchange();listeners.webkitfullscreenchange();
 assert.equal(pauses,1);
 assert.equal(resets,1);
});
