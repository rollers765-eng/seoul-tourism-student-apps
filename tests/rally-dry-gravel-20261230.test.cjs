'use strict';
// Execute via node --test tests/rally-dry-gravel-20261230.test.cjs.
// Web Audio graph is represented by simple nodes to inspect actual PCM and gain
// automation deterministically, without a physical audio output device.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const source = readFileSync(resolve(__dirname,'../seogwang-rally/js/audio.js'),'utf8');

function fakeContext(seed=123456789) {
 const makeParam=v=>({value:v,setTargetAtTime(n){this.value=n},setValueAtTime(n){this.value=n},linearRampToValueAtTime(n){this.value=n},exponentialRampToValueAtTime(n){this.value=n}});
 const node=()=>({connect(other){this.next=other; return other},start(){},stop(){},gain:makeParam(1),frequency:makeParam(0),Q:makeParam(0),threshold:makeParam(0),ratio:makeParam(1),knee:makeParam(30),attack:makeParam(0),release:makeParam(0),detune:makeParam(0),delayTime:makeParam(0),offset:makeParam(0),pan:makeParam(0),playbackRate:makeParam(1)});
 let ctx;
 class AudioContext {
  constructor(){ctx=this;this.sampleRate=48000;this.currentTime=1;this.destination=node();this.sources=[]}
  createDynamicsCompressor(){return node()} createGain(){return node()} createBiquadFilter(){return node()} createWaveShaper(){return node()} createOscillator(){return node()} createStereoPanner(){return node()}
  createBuffer(c,n,sr){const data=new Float32Array(n);return{length:n,duration:n/sr,getChannelData(){return data}}}
  createBufferSource(){const s=node();this.sources.push(s);return s}
 }
 const math=Object.create(Math);math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296};
 const root={AudioContext};new Function('globalThis','Math',source)(root,math);
 const audio=root.RallyAudio.make();audio.start();
 const gravel=ctx.sources.find(s=>Math.abs(s.buffer.duration-2.3)<.001);
 const water=ctx.sources.find(s=>s.next?.type==='highpass'&&s.next.frequency.value===1300);
 return {audio,gravel,water}
}
// Median spectral flatness within energetic gravel windows. A dry, non-resonant
// texture spreads each impact's energy; isolated sine bursts concentrate it.
function flatness(data,sr=48000){
 const N=512, windows=[];
 for(let p=0;p+N<data.length;p+=N){let e=0;for(let i=0;i<N;i++)e+=data[p+i]**2;windows.push({p,rms:Math.sqrt(e/N)})}
 windows.sort((a,b)=>b.rms-a.rms);
 const vals=[];
 for(const {p} of windows.slice(0,70)){const ps=[];for(let k=Math.ceil(700*N/sr);k<=Math.floor(4500*N/sr);k++){let r=0,im=0;for(let i=0;i<N;i++){const v=data[p+i]*(.5-.5*Math.cos(2*Math.PI*i/(N-1))),a=2*Math.PI*k*i/N;r+=v*Math.cos(a);im+=v*Math.sin(a)}ps.push(r*r+im*im+1e-12)}vals.push(Math.exp(ps.reduce((a,b)=>a+Math.log(b),0)/ps.length)/(ps.reduce((a,b)=>a+b,0)/ps.length))}
 vals.sort((a,b)=>a-b);return vals[Math.floor(vals.length/2)]
}

const car={rpm:.6,gear:2,speed:35,slip:.2,air:0,surface:'dirt',spec:{engine:'four'}};
const harness=fakeContext(),data=harness.gravel.buffer.getChannelData(0),values=[];
for (const seed of [123456789,38123,7619]){const {gravel}=fakeContext(seed);values.push(flatness(gravel.buffer.getChannelData(0)))}
const gains=()=>[harness.gravel.next.next.gain.value,harness.water.next.next.gain.value,harness.gravel.playbackRate.value];
harness.audio.drive(car,1,0,false);const dry=gains();
harness.audio.drive(car,1,0,false,{wet:true});const wet=gains();
harness.audio.drive({...car,surface:'road'},1,0,false);const road=gains();
harness.audio.drive({...car,speed:0},0,0,false);const stop=gains();
harness.audio.drive({...car,air:.2},0,0,false);const air=gains();
harness.audio.drive(car,0,0,true);const muted=gains();
const result = {values,dry,wet,road,stop,air,muted};


test('gravel impacts are broadband rather than ringing pitched droplets',()=>{
 for (const v of result.values) assert.ok(v>=.32,`median spectral flatness: ${v.toFixed(3)}`);
});
test('dry dirt is audible, does not add water, and avoids strong pitch sweeps',()=>{
 assert.ok(result.dry[0]>.05,'gravel is still audible');
 assert.equal(result.dry[1],0);
 assert.ok(result.dry[2]>=.9&&result.dry[2]<=1.12);
 assert.ok(result.stop[2]>=.9);
});
test('genuine ford retains water but does not add dry gravel',()=>{
 assert.equal(result.wet[0],0);
 assert.ok(result.wet[1]>0);
});
test('pavement, stillness, airborne and quiet state do not play gravel or water',()=>{
 for (const v of [result.road,result.stop,result.air,result.muted]) assert.deepEqual(v.slice(0,2),[0,0]);
});
