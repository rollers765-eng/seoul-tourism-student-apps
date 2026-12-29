const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const ui=fs.readFileSync(path.join(root,'soft-cone/ui.mjs'),'utf8');
const html=fs.readFileSync(path.join(root,'soft-cone/layout.html'),'utf8');
const audio=fs.readFileSync(path.join(root,'soft-cone/shop-audio.mjs'),'utf8');

function stampHarness(){
 const handlers={},timers=new Map(),played=[];
 let clock=0,next=1;
 const sale={addEventListener:(name,fn)=>{handlers[name]=fn;}};
 const result={hidden:false},s={state:'done'};
 const sandbox={
  $:()=>sale,result,s,shopAudio:{tone:kind=>played.push({kind,at:clock})},
  setTimeout:(fn,delay)=>{const id=next++;timers.set(id,{fn,at:clock+delay});return id;},
  clearTimeout:id=>timers.delete(id),
 };
 vm.createContext(sandbox);
 const code=ui.slice(ui.indexOf('// sale-stamp reaches'),ui.indexOf('const deviceStorage='));
 assert.ok(code.includes("$('sale').addEventListener('animationstart'"));
 vm.runInContext(code,sandbox);
 return {
  sale,result,s,played,timers,
  arm:()=>vm.runInContext('stampPending=true',sandbox),
  clear:()=>sandbox.clearStampCue(),
  play:()=>sandbox.playStampCue(),
  event:(name,overrides={})=>handlers[name]({target:sale,animationName:'sale-stamp',elapsedTime:0,...overrides}),
  advance(ms){
   const until=clock+ms;
   for(;;){
    const due=[...timers.entries()].filter(([,t])=>t.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];
    if(!due)break;
    timers.delete(due[0]);clock=due[1].at;due[1].fn();
   }
   clock=until;
  },
 };
}

function audioHarness({muted=false,hidden=false,supported=true}={}){
 const oscillators=[],clickHandlers={},store=new Map(muted?[['watdaga-soft-sound-on-v1','0']]:[]);
 const param=()=>({events:[],setValueAtTime(v,t){this.events.push(['set',v,t]);},setTargetAtTime(v,t,c){this.events.push(['target',v,t,c]);},exponentialRampToValueAtTime(v,t){this.events.push(['ramp',v,t]);}});
 const node=()=>({connect(){return this;},disconnect(){}});
 class AudioContext{
  constructor(){this.currentTime=10;this.state='running';this.destination={};this.sampleRate=44100;}
  createGain(){return {...node(),gain:param()};}
  createDynamicsCompressor(){return {...node(),threshold:param(),knee:param(),ratio:param()};}
  createOscillator(){
   const o={...node(),frequency:param(),start(t){this.startTime=t;},stop(t){this.stopTime=t;}};
   oscillators.push(o);return o;
  }
  createBufferSource(){return {...node(),start(){},stop(){}};}
  decodeAudioData(){return Promise.resolve({});}
  resume(){this.state='running';return Promise.resolve();}
 }
 const button={setAttribute(){},addEventListener(name,fn){clickHandlers[name]=fn;}};
 const sandbox={
  window:supported?{AudioContext}:{},document:{hidden},performance:{now:()=>0},URL,Promise,Math,
  localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
  fetch:()=>Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve(new ArrayBuffer(8))}),
 };
 let code=audio.replace(/const loopURL=.*?;/,'const loopURL="music";').replace(/const voiceURL=.*?;/,'const voiceURL="voice";').replace('export function makeShopAudio','function makeShopAudio');
 code+='\nthis.makeShopAudio=makeShopAudio;';
 vm.runInNewContext(code,sandbox);
 const api=sandbox.makeShopAudio(button);
 return {api,oscillators,click:()=>clickHandlers.click(),store};
}

test('stamp impact stays aligned with the 60% keyframe at 192ms',()=>{
 assert.match(html,/\.result:not\(\.is-failed\) #sale\{animation:sale-stamp \.32s ease-out\}/);
 assert.match(html,/@keyframes sale-stamp\{[^}]*\}60%\{/);
 const h=stampHarness();h.arm();h.event('animationstart');
 h.advance(191);assert.equal(h.played.length,0);
 h.advance(1);assert.deepEqual(h.played,[{kind:'stamp',at:192}]);
});

test('duplicate and unrelated animations cannot cause repeated stamp cues',()=>{
 const h=stampHarness();h.arm();
 h.event('animationstart',{animationName:'other'});
 h.event('animationstart',{target:{}});
 assert.equal(h.timers.size,0);
 h.event('animationstart');h.event('animationstart');
 assert.equal(h.timers.size,1);
 h.advance(192);h.event('animationstart');h.advance(500);
 assert.equal(h.played.length,1);
});

test('cancellation, reset, hiding the result, and failed outcomes suppress a pending cue',()=>{
 for(const mode of ['cancel','reset','hidden','failed']){
  const h=stampHarness();h.arm();h.event('animationstart');
  if(mode==='cancel')h.event('animationcancel');
  if(mode==='reset')h.clear();
  if(mode==='hidden')h.result.hidden=true;
  if(mode==='failed')h.s.state='failed';
  h.advance(500);assert.equal(h.played.length,0,mode);
 }
 assert.match(ui,/function reset\(focus=false\)\{[\s\S]*?clearStampCue\(\)/);
 assert.match(ui,/function start\(x,y,fromKey=false\)\{[\s\S]*?clearStampCue\(\)/);
 assert.match(ui,/if\(document\.hidden\)\{clearStampCue\(\);cancel\(\);\}/);
});

test('reduced motion plays once immediately when the result is already visible',()=>{
	assert.match(html,/prefers-reduced-motion:reduce\)\{\.result:not\(\.is-failed\) #sale\{animation:none\}/);
	assert.match(ui,/if\(window\.matchMedia\?\.\('\(prefers-reduced-motion: reduce\)'\)\.matches\)playStampCue\(\)/);
 const h=stampHarness();h.arm();h.play();h.event('animationstart');h.advance(500);
 assert.deepEqual(h.played,[{kind:'stamp',at:0}]);
});

test('stamp is one low oscillator with a 50ms audible envelope and honors mute',()=>{
 const h=audioHarness();h.api.unlock();h.api.tone('stamp');
 assert.equal(h.oscillators.length,1);
 const o=h.oscillators[0];
 assert.equal(o.type,'triangle');
 assert.deepEqual(o.frequency.events[0],['set',120,10]);
 assert.ok(Math.abs(o.stopTime-o.startTime-.06)<1e-9);
 assert.deepEqual(o.frequency.events[1],['ramp',75,10.036]);
 h.click();h.api.tone('stamp');assert.equal(h.oscillators.length,1);
});

test('stamp stays silent with sound disabled, hidden tab, or no Web Audio support',()=>{
 for(const options of [{muted:true},{hidden:true},{supported:false}]){
  const h=audioHarness(options);h.api.unlock();h.api.tone('stamp');
  assert.equal(h.oscillators.length,0,JSON.stringify(options));
 }
});

test('updated cache keys point from layout to UI and from UI to audio',()=>{
 assert.match(html,/ui\.mjs\?v=20261230-alltime/);
 assert.match(ui,/shop-audio\.mjs\?v=20261220-stamp1/);
});
