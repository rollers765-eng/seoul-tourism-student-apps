(function(root){'use strict';
const TRACKS=['sky-flight-1.mp3','sky-flight-2.mp3','sky-flight-3.mp3'];
function create(ctx,destination,{gain=.03,crossfadeSeconds=1.25,leadSeconds=1.4}={}){
 let buffers=[],active=false,ready=false,index=0,current=null,paused=null,timer=null,loadPromise=null,level=gain;
 const voices=new Set();
 function later(fn,ms){const id=setTimeout(fn,ms);id?.unref?.();return id;}
 function load(){
  if(loadPromise)return loadPromise;
  loadPromise=Promise.all(TRACKS.map(name=>fetch(`audio/${name}?v=cinema1`).then(r=>r.ok?r.arrayBuffer():Promise.reject(new Error(`audio/${name}`))).then(data=>ctx.decodeAudioData(data)).catch(()=>null)))
   .then(decoded=>{buffers=decoded.filter(Boolean);ready=true;if(active&&!current)play();return buffers;});
  return loadPromise;
 }
 function play(){
  if(!active)return;
  if(!ready){load();return;}
  if(!buffers.length)return;
  if(timer){clearTimeout(timer);timer=null;}
  const previous=current,resume=paused;paused=null;
  const trackIndex=resume?resume.trackIndex:index%buffers.length,buffer=buffers[trackIndex];
  const offset=resume?Math.min(resume.offset,Math.max(0,buffer.duration-.02)):0;
  if(!resume)index=(index+1)%buffers.length;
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
 }
 function start(){
  if(active)return loadPromise||Promise.resolve(buffers);
  active=true;
  if(ready){play();return Promise.resolve(buffers);}
  return load();
 }
 function stop(){
  active=false;if(timer){clearTimeout(timer);timer=null;}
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
 return {start,stop,setGain,setEngineFrequency,get isPlaying(){return active;},get trackCount(){return buffers.length;},get currentIndex(){return (index+TRACKS.length-1)%TRACKS.length;}};
}
const api={TRACKS,create};root.SkyBgm=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
