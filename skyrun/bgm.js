(function(root){'use strict';
const TRACKS=['sky-flight-1.mp3','sky-flight-2.mp3','sky-flight-3.mp3'];
function create(ctx,destination,{gain=.03,crossfadeSeconds=1.25,leadSeconds=1.4}={}){
 const buffers=[],loads=[],failed=new Set();
 let active=false,index=0,current=null,paused=null,timer=null,preload=null,waiting=null,level=gain;
 const voices=new Set();
 function later(fn,ms){const id=setTimeout(fn,ms);id?.unref?.();return id;}
 // 한 판은 60초라 대개 한 곡이면 된다. 지금 쓸 곡만 받고, 다음 곡은 앞 곡이 끝나기 조금 전에 받는다.
 function load(i){
  if(buffers[i])return Promise.resolve(buffers[i]);
  return loads[i]??=fetch(`audio/${TRACKS[i]}?v=cinema1`).then(r=>r.ok?r.arrayBuffer():Promise.reject(new Error(`audio/${TRACKS[i]}`))).then(data=>ctx.decodeAudioData(data))
   .then(buffer=>buffers[i]=buffer,()=>{failed.add(i);return null;}).then(buffer=>{loads[i]=null;return buffer;});
 }
 function nextIndex(from){
  for(let n=0;n<TRACKS.length;n++){const i=(from+n)%TRACKS.length;if(!failed.has(i))return i;}
  return -1;
 }
 const loaded=()=>buffers.filter(Boolean);
 function play(){
  if(!active)return Promise.resolve(loaded());
  if(waiting)return waiting;
  const trackIndex=paused?paused.trackIndex:nextIndex(index);
  if(trackIndex<0)return Promise.resolve([]);
  if(!buffers[trackIndex]){
   waiting=load(trackIndex).then(()=>{waiting=null;return play();});
   return waiting;
  }
  begin(trackIndex);
  return Promise.resolve(loaded());
 }
 function begin(trackIndex){
  if(timer){clearTimeout(timer);timer=null;}
  const previous=current,resume=paused;paused=null;
  const buffer=buffers[trackIndex];
  const offset=resume?Math.min(resume.offset,Math.max(0,buffer.duration-.02)):0;
  if(!resume)index=(trackIndex+1)%TRACKS.length;
  const source=ctx.createBufferSource(),gainNode=ctx.createGain(),notch1=ctx.createBiquadFilter(),notch2=ctx.createBiquadFilter(),now=ctx.currentTime;
  source.buffer=buffer;source.loop=false;
  notch1.type=notch2.type='notch';notch1.Q.value=notch2.Q.value=4;
  notch1.frequency.setValueAtTime(85,now);notch2.frequency.setValueAtTime(171,now);
  gainNode.gain.setValueAtTime(0,now);gainNode.gain.linearRampToValueAtTime(level,now+Math.min(.9,crossfadeSeconds));
  source.connect(gainNode).connect(notch1).connect(notch2).connect(destination);
  const voice={source,gain:gainNode,notch1,notch2,trackIndex,offset,startTime:now};voices.add(voice);current=voice;
  if(previous){
   previous.gain.gain.cancelScheduledValues(now);previous.gain.gain.setValueAtTime(level,now);previous.gain.gain.linearRampToValueAtTime(0,now+crossfadeSeconds);
   later(()=>{previous.source.onended=null;try{previous.source.stop();}catch{}voices.delete(previous);},crossfadeSeconds*1000+80);
  }
  source.onended=()=>{voices.delete(voice);if(current===voice){current=null;if(active)play();}};
  source.start(now,offset);
  const remaining=buffer.duration-offset;
  const delay=Math.max(500,(remaining-Math.min(leadSeconds,remaining*.15))*1000);
  timer=later(()=>{if(active&&current===voice)play();},delay);
  clearTimeout(preload);
  preload=later(()=>{const i=nextIndex(index);if(active&&current===voice&&i>=0)load(i);},Math.max(0,delay-15000));
 }
 function start(){
  if(active)return waiting||Promise.resolve(loaded());
  active=true;failed.clear();
  return play();
 }
 function stop(){
  active=false;if(timer){clearTimeout(timer);timer=null;}clearTimeout(preload);
  const now=ctx.currentTime;
  if(current)paused={trackIndex:current.trackIndex,offset:current.offset+Math.max(0,now-current.startTime)};
  for(const voice of voices){
   voice.source.onended=null;voice.gain.gain.cancelScheduledValues(now);voice.gain.gain.setValueAtTime(level,now);voice.gain.gain.linearRampToValueAtTime(0,now+.18);
   later(()=>{try{voice.source.stop();}catch{}voices.delete(voice);},240);
  }
  current=null;
 }
 function setGain(value){
  level=Math.max(0,Math.min(1,Number(value)||0));
  if(current)current.gain.gain.setTargetAtTime(level,ctx.currentTime,.18);
 }
 function setEngineFrequency(value){
  const hz=Math.max(35,Math.min(350,Number(value)||85)),t=ctx.currentTime;
  for(const voice of voices){voice.notch1.frequency.setTargetAtTime(hz,t,.12);voice.notch2.frequency.setTargetAtTime(hz*2.01,t,.12);}
 }
 return {start,stop,setGain,setEngineFrequency,get isPlaying(){return active;},get trackCount(){return loaded().length;},get currentIndex(){return (index+TRACKS.length-1)%TRACKS.length;}};
}
const api={TRACKS,create};root.SkyBgm=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
