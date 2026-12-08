/* 아니팡팡고 — original bubble pops, chain arpeggios, Korean host cues, and a three-piece BGM suite. */
(()=>{
'use strict';
const clips=Object.freeze({perfect:'pop-perfect',good:'pop-good',nice:'pop-nice'});
const musicFiles=Object.freeze(['anipangpanggo-stage-1.mp3','anipangpanggo-stage-2.mp3','anipangpanggo-stage-3.mp3']);
const CROSSFADE_SECONDS=2.4;
const voc=Object.create(null);
const base=document.currentScript?.src || document.baseURI;
let ctx,effects,speech,master,fuzz,speaking,prepared=false,lastPop=-Infinity,lastLine=-Infinity;
let musicFilter,musicGain,musicRunning=false,musicStage=1,musicStartIndex=0,musicTimer=0,musicRequest=0,musicStartPromise=null,musicPreparingNext=null,musicCurrent=null,musicNext=null;
const musicBufferCache=new Map(),musicLoadCache=new Map();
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
 ctx=new C();
 master=ctx.createGain();master.gain.value=.84;master.connect(ctx.destination);
 effects=ctx.createGain();effects.gain.value=.83;effects.connect(master);
 speech=ctx.createGain();speech.gain.value=.72;speech.connect(master);
 musicFilter=ctx.createBiquadFilter();musicFilter.type='lowpass';musicFilter.frequency.value=2500;musicFilter.Q.value=.65;
 musicGain=ctx.createGain();musicGain.gain.value=0;musicFilter.connect(musicGain);musicGain.connect(master);
 fuzz=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.14),ctx.sampleRate);
 const d=fuzz.getChannelData(0);let seed=7531;
 for(let i=0;i<d.length;i++){seed=(seed*16807)%2147483647;d[i]=seed/1073741823-1}
}
function loadMusicTrack(index){
 if(musicBufferCache.has(index))return Promise.resolve(musicBufferCache.get(index));
 if(musicLoadCache.has(index))return musicLoadCache.get(index);
 const promise=fetch(new URL('audio/'+musicFiles[index],base),{cache:'force-cache'})
  .then(r=>{if(!r.ok)throw Error('BGM unavailable');return r.arrayBuffer()})
  .then(b=>ctx.decodeAudioData(b)).then(buffer=>{musicBufferCache.set(index,buffer);musicLoadCache.delete(index);return buffer})
  .catch(()=>{musicLoadCache.delete(index);return null});
 musicLoadCache.set(index,promise);return promise;
}
function preloadNext(index){void loadMusicTrack((index+1)%musicFiles.length);}
function tuneMusicStage(){
 if(!ctx||!musicFilter||!musicGain)return;
 const level=clamp(musicStage,1,10),now=ctx.currentTime;
 musicFilter.frequency.setTargetAtTime(2500+(level-1)*520,now,.55);
 musicGain.gain.setTargetAtTime(.245+(level-1)*.0105,now,.45);
}
function releaseTrack(track){
 if(!track)return;
 try{track.source.onended=null;track.source.stop()}catch{}
 try{track.source.disconnect();track.gain.disconnect();track.source.buffer=null}catch{}
 musicBufferCache.delete(track.index);
}
function makeTrack(index,when,startGain,fadeSeconds,buffer){
 const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;source.loop=false;
 gain.gain.setValueAtTime(startGain,when);
 if(fadeSeconds>0){gain.gain.setValueAtTime(.0001,when);gain.gain.linearRampToValueAtTime(1,when+fadeSeconds)}
 source.connect(gain);gain.connect(musicFilter);
 const track={index,source,gain,endAt:when+buffer.duration};
 source.onended=()=>{
  if(!musicRunning||musicCurrent!==track)return;
  const old=musicCurrent;
  if(musicNext){musicCurrent=musicNext;musicNext=null;releaseTrack(old);preloadNext(musicCurrent.index);return}
  const nextIndex=(old.index+1)%musicFiles.length,request=musicRequest;
  void loadMusicTrack(nextIndex).then(nextBuffer=>{
   if(!nextBuffer||!musicRunning||request!==musicRequest||musicCurrent!==old)return;
   musicCurrent=makeTrack(nextIndex,ctx.currentTime+.025,1,0,nextBuffer);old.source.onended=null;releaseTrack(old);preloadNext(nextIndex);
  });
 };
 source.start(when,0);return track;
}
function scheduleNextTrack(){
 if(!musicRunning||!musicCurrent||musicNext||musicPreparingNext!==null||!ctx||ctx.state!=='running'||document.visibilityState==='hidden')return;
 const current=musicCurrent;
 if(current.endAt-ctx.currentTime>CROSSFADE_SECONDS+.1)return;
 const index=(current.index+1)%musicFiles.length,request=musicRequest;musicPreparingNext=index;
 void loadMusicTrack(index).then(buffer=>{
  if(!buffer||!musicRunning||request!==musicRequest||musicCurrent!==current||musicNext)return;
  const when=Math.max(ctx.currentTime+.025,current.endAt-CROSSFADE_SECONDS);
  const next=makeTrack(index,when,0,CROSSFADE_SECONDS,buffer);
  const level=current.gain.gain;level.cancelScheduledValues(when);level.setValueAtTime(1,when);level.linearRampToValueAtTime(.0001,when+CROSSFADE_SECONDS);
  musicNext=next;
 }).finally(()=>{if(musicPreparingNext===index)musicPreparingNext=null});
}
function startMusic(stage=1){
 if(!ctx||!enabled('music'))return Promise.resolve(false);
 musicStage=clamp(Math.round(Number(stage)||1),1,10);tuneMusicStage();
 if(musicCurrent)return Promise.resolve(true);
 if(musicRunning&&musicStartPromise)return musicStartPromise;
 musicRunning=true;const request=++musicRequest;
 musicStartPromise=loadMusicTrack(musicStartIndex).then(buffer=>{
  if(!buffer||request!==musicRequest||!musicRunning||!enabled('music')||ctx.state!=='running'){
   if(request===musicRequest){if(!buffer)musicRunning=false;musicStartPromise=null}return false;
  }
  musicGain.gain.cancelScheduledValues(ctx.currentTime);musicGain.gain.setValueAtTime(.0001,ctx.currentTime);tuneMusicStage();
  musicCurrent=makeTrack(musicStartIndex,ctx.currentTime+.025,1,0,buffer);musicStartPromise=null;preloadNext(musicStartIndex);
  if(!musicTimer)musicTimer=setInterval(scheduleNextTrack,100);
  return true;
 }).catch(()=>{if(request===musicRequest){musicStartPromise=null;musicRunning=false}return false});
 return musicStartPromise;
}
function stopMusic(){
 musicRunning=false;musicRequest++;musicStartIndex=0;musicStartPromise=null;musicPreparingNext=null;
 if(musicTimer){clearInterval(musicTimer);musicTimer=0}
 const current=musicCurrent,next=musicNext;musicCurrent=null;musicNext=null;
 releaseTrack(current);if(next)releaseTrack(next);musicBufferCache.clear();musicLoadCache.clear();
 if(ctx&&musicGain){const now=ctx.currentTime;musicGain.gain.cancelScheduledValues(now);musicGain.gain.setTargetAtTime(0,now,.025)}
}
function startFrom(index,stage=1){const target=clamp(Math.round(Number(index)||0),0,musicFiles.length-1);stopMusic();musicStartIndex=target;return startMusic(stage)}
function musicInfo(){return {playing:musicRunning,stage:musicStage,current:musicCurrent?.index??null,next:musicNext?.index??null,remaining:musicCurrent&&ctx?Math.max(0,musicCurrent.endAt-ctx.currentTime):null};}
async function unlock(){
 try{if(!ctx)init();if(!ctx)return false;if(ctx.state!=='running')await ctx.resume();bridge();return ctx.state==='running'}catch{return false}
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
 const base=515+n*23,bubbles=Math.min(n,4);
 for(let i=0;i<bubbles;i++){const d=i*.022;wave(t+d,base+i*105,base*.66+i*69,.082,.066-i*.009,i%2?'sine':'triangle')}
 wave(t+.057,1040+n*18,820,.10,.024,'triangle');
}
function motif(t,notes,spacing,v){notes.forEach((n,i)=>{const hz=midi(n);wave(t+i*spacing,hz,hz*.997,.13,v,'triangle')})}
function say(event,t){
 if(!enabled('voice')||!voc[event]||t-lastLine<.90)return;
 voiceCut();lastLine=t;
 const node=ctx.createBufferSource();node.buffer=voc[event];node.connect(speech);speaking=node;
 node.onended=()=>{if(speaking===node)speaking=null};node.start(t+.09);
}
function play(event,detail){
 if(!ctx||ctx.state!=='running'||document.visibilityState==='hidden')return false;
 const t=ctx.currentTime+.012,depth=clamp(Math.floor(Number(detail)||1),1,10);
 if(enabled('sfx')){
  switch(event){
   case 'pop':if(t-lastPop>.03){lastPop=t;pop(t,depth)}break;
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
document.addEventListener('pagehide',()=>{voiceCut();stopMusic()});
window.PopAudio=Object.freeze({unlock,play,startMusic,startFrom,stopMusic,musicInfo});
})();
