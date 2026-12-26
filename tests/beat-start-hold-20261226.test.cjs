'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'../beat/index.html'),'utf8');
const extract=(from,to)=>{const i=html.indexOf(from),j=html.indexOf(to,i);a.ok(i>=0&&j>i,from);return html.slice(i,j)};
test('song start never requests or exits fullscreen; actual audio scheduling follows rendered stage readiness',()=>{
  a.match(html,/beat-start-btn'\)\.addEventListener\('click',\(\)=>\{startPlay\(\)\}/);
  const body=extract('async function startPlay(){','// 곡 앞 4');
  a.ok(body.indexOf('await waitForStagePaint()')>body.indexOf("showScreen('play')"));
  a.ok(body.indexOf('await waitForStagePaint()')<body.indexOf('AudioEngine.startSong(song,game.countIn)'));
  a.match(body,/if\(startBlocked\(\)\|\|\(wantedFullscreen&&!isFullscreen\(\)\)\)/);
  a.match(body,/if\(!audioReady\)/);
  a.match(body,/if\(!AudioEngine.startSong\(song,game.countIn\)\)/);
});
test('long heads enter even when tail is outside, no fabricated cap or missed ghost',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(extract('function longNoteVisible(','function renderHighway('),ctx);
  a.equal(ctx.longNoteVisible({hold:2,state:'pending'},.2,-.8),true);
  a.equal(ctx.longNoteVisible({hold:2,state:'holding'},2,.6),true);
  a.equal(ctx.longNoteVisible({hold:2,state:'missed'},1.04,.1),false);
  a.equal(ctx.longNoteVisible({hold:2,state:'pending'},-.05,-1.05),false);
  a.match(html,/if\(tailP>=0\)\{[\s\S]{0,800}■ END/);
  a.doesNotMatch(html,/if\(tailP<0\)continue/);
});
test('hold interior awards each due tick exactly once; release and re-press does not backfill',()=>{
 const n={t:2,hold:1.5,lane:0,state:'holding',tickIdx:0,tickCount:5,holdKind:'perfect',releaseAt:null};
 const ctx=vm.createContext({game:{song:{spb:.5},earned:0,combo:0,maxCombo:0,gauge:0,laneFlash:[0],milestoneCombo:0},clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),spawnParticles(){},setJudge(){},spawnConfetti(){},performance:{now:()=>0},breakHold(){n.state='done'}});
 vm.runInContext(extract('const holdGrace=','function updateNotes('),ctx);
 ctx.stepHold(n,2.25,true);a.equal(ctx.game.earned,200);a.equal(ctx.game.combo,1);
 ctx.stepHold(n,2.25,true);a.equal(ctx.game.earned,200);
 ctx.stepHold(n,2.5,false);a.equal(ctx.game.earned,200);
 ctx.stepHold(n,2.75,true);a.equal(ctx.game.earned,400);a.equal(ctx.game.combo,2);
 ctx.stepHold(n,3.5,true);a.equal(ctx.game.earned,800);a.equal(ctx.game.combo,4);
});
test('loss of fullscreen while playing pauses instead of dropping unseen initial notes',()=>{
  a.match(html,/if\(wasFullscreen&&!nowFullscreen&&!beatFsUserOff&&game.active&&!game.finished&&!game.paused\)openPause\(\)/);
  const loop=extract('function gameLoop(){','/* ---------- 하이웨이');
  a.match(loop,/startupTooLate[\s\S]*?openPause\(\);return/);
  a.ok(loop.indexOf('startupTooLate')<loop.indexOf("n.state='skipped'"));
});

test('stage readiness waits for stable successive animation frames and refuses hidden document',async()=>{
 let queue=[],timer,hidden=false,dimensions={clientWidth:390,clientHeight:600};
 const ctx=vm.createContext({startBlocked:()=>hidden,$:()=>dimensions,window:{visualViewport:{width:390,height:844,offsetTop:0}},requestAnimationFrame:f=>(queue.push(f),queue.length),cancelAnimationFrame(){},setTimeout:f=>(timer=f,1),clearTimeout(){}});
 vm.runInContext(extract('function waitForStagePaint(){','async function startPlay(){'),ctx);
 const p=ctx.waitForStagePaint();
 queue.shift()();dimensions.clientHeight=620;queue.shift()();queue.shift()();queue.shift()();a.equal(await p,true);
 const q=ctx.waitForStagePaint();hidden=true;queue.shift()();a.equal(await q,false);
 hidden=false;const r=ctx.waitForStagePaint();timer();a.equal(await r,false);
});
test('scratch is lower and softer, one sound per hit, repeated spin remains audible',()=>{
 const nodes=[],param=()=>({value:0,events:[],setValueAtTime(v,t){this.events.push([v,t])},linearRampToValueAtTime(v,t){this.events.push([v,t])},exponentialRampToValueAtTime(v,t){this.events.push([v,t])}});
 const node=kind=>{const n={kind,gain:param(),frequency:param(),Q:param(),playbackRate:param(),connect(){},disconnect(){this.disconnected=true},start(){},stop(t){this.end=t}};nodes.push(n);return n};
 const engine={ctx:{currentTime:5,createBufferSource:()=>node('source'),createBiquadFilter:()=>node('filter'),createGain:()=>node('gain')},noiseBuf:{},sfxBus:{},ensure:()=>true};
 const code=extract("    }else if(name==='scratch'){","    }else if(name==='ui'){").replace("    }else if(name==='scratch'){","function scratch(t){")+'}';
 const ctx=vm.createContext({});vm.runInContext(code,ctx);
 ctx.scratch.call(engine,5);a.equal(nodes.length,4);
 a.equal(nodes[1].type,'bandpass');a.equal(nodes[2].type,'lowpass');a.equal(nodes[2].frequency.value,2800);
 a.equal(Math.max(...nodes[3].gain.events.map(x=>x[0])),.125);
 ctx.scratch.call(engine,5);ctx.scratch.call(engine,5.04);a.equal(nodes.length,4);
 ctx.scratch.call(engine,5.16);a.equal(nodes.length,8);
 nodes[0].onended();a.ok(nodes.slice(0,4).every(n=>n.disconnected));
 a.match(html,/#beat-pads \.beat-pad:not\(\.beat-pad-turn\)\.beat-sustain::before/);
});
