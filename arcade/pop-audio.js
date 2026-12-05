/* 아니팡팡고 — original bubble pops, chain arpeggios, and Korean host cues. */
(()=>{
'use strict';
const clips=Object.freeze({perfect:'pop-perfect',good:'pop-good',nice:'pop-nice'});
const voc=Object.create(null);
const base=document.currentScript?.src || document.baseURI;
let ctx, effects, speech, master, fuzz, speaking, prepared=false, lastPop=-Infinity, lastLine=-Infinity;
const enabled=id=>window.ArcadeAudio?.get?.(id)!==false;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const midi=n=>440*Math.pow(2,(n-69)/12);
function gainAt(p,from,to,t0,t1){p.setValueAtTime(from,t0);p.exponentialRampToValueAtTime(to,t1);}
function voiceCut(){if(speaking){try{speaking.stop()}catch{} speaking=null}}
function bridge(){
 if(!ctx || prepared || typeof fetch!=='function')return;
 prepared=true;
 for(const [name,file] of Object.entries(clips)){
  fetch(new URL('audio/'+file+'.mp3',base),{cache:'force-cache'})
   .then(r=>{if(!r.ok)throw Error('Clip unavailable');return r.arrayBuffer()})
   .then(b=>ctx.decodeAudioData(b)).then(b=>{voc[name]=b}).catch(()=>{});
 }
}
function init(){
 const C=window.AudioContext||window.webkitAudioContext;
 if(!C)return;
 ctx=new C();master=ctx.createGain();master.gain.value=.84;master.connect(ctx.destination);
 effects=ctx.createGain();effects.gain.value=.83;effects.connect(master);
 speech=ctx.createGain();speech.gain.value=.72;speech.connect(master);
 fuzz=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.14),ctx.sampleRate);
 const d=fuzz.getChannelData(0);let seed=7531;
 for(let i=0;i<d.length;i++){seed=(seed*16807)%2147483647;d[i]=seed/1073741823-1}
}
async function unlock(){
 try{if(!ctx)init();if(!ctx)return false;if(ctx.state!=='running')await ctx.resume();bridge();return ctx.state==='running';}catch{return false}
}
function wave(t,f0,f1,d,v,type='sine'){
 const o=ctx.createOscillator(),g=ctx.createGain();
 o.type=type;gainAt(o.frequency,f0,f1,t,t+d*.84);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+d);
 o.connect(g);g.connect(effects);o.start(t);o.stop(t+d+.008);
}
function crackle(t,d,v,hz){
 const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();n.buffer=fuzz;f.type='bandpass';f.frequency.value=hz;f.Q.value=.85;
 gainAt(g.gain,v,.0001,t,t+d);n.connect(f);f.connect(g);g.connect(effects);n.start(t);n.stop(t+d+.004);
}
function pop(t,n){
 wave(t,226+n*10,99,.10,.125,'sine');crackle(t,.058,.084,1190+n*52);
 const base=515+n*23, bubbles=Math.min(n,4);
 for(let i=0;i<bubbles;i++){const d=i*.022;wave(t+d,base+i*105,base*.66+i*69,.082,.066-i*.009,i%2?'sine':'triangle');}
 wave(t+.057,1040+n*18,820,.10,.024,'triangle');
}
function motif(t,notes,spacing,v){
 notes.forEach((n,i)=>{const hz=midi(n);wave(t+i*spacing,hz,hz*.997,.13,v,'triangle')});
}
function say(event,t){
 if(!enabled('voice')||!voc[event]||t-lastLine<.90)return;
 voiceCut();lastLine=t;
 const node=ctx.createBufferSource();node.buffer=voc[event];node.connect(speech);speaking=node;
 node.onended=()=>{if(speaking===node)speaking=null};
 node.start(t+.09);
}
function play(event,detail){
 if(!ctx||ctx.state!=='running'||document.visibilityState==='hidden')return false;
 const t=ctx.currentTime+.012;const depth=clamp(Math.floor(Number(detail)||1),1,10);
 if(enabled('sfx')){
  switch(event){
   case 'pop': if(t-lastPop>.03){lastPop=t;pop(t,depth)}break;
   case 'combo':{const root=63+(depth-1)*2;motif(t,[root,root+4,root+7,root+12,root+16],.05,.085);crackle(t,.078,.037,2390+depth*105);break}
   case 'perfect':motif(t,[79,84,88],.047,.09);break;
   case 'good':motif(t,[72,76],.064,.075);break;
   case 'nice':motif(t,[71,76,83],.055,.074);break;
   case 'end':motif(t,[77,76,72,67],.083,.073);break;
   default:return false;
  }
 }
 if(Object.hasOwn(clips,event))say(event,t);
 return ['pop','combo','perfect','good','nice','end'].includes(event);
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){voiceCut();ctx?.suspend?.().catch(()=>{})}else if(ctx&&ctx.state!=='running')ctx.resume().catch(()=>{})});
document.addEventListener('pagehide',voiceCut);
window.PopAudio=Object.freeze({unlock,play});
})();
