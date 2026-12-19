// A local 4-voice soundtrack, a gently pulsing machine sound, and a Korean shop voice.
const loopURL=new URL('./audio/shop-hook-v1.mp3',import.meta.url);
const voiceURL=new URL('./audio/shop-complete-ko-v1.mp3',import.meta.url);
const preference='watdaga-soft-sound-on-v1';
export function makeShopAudio(button){
 let enabled=true;
 try{enabled=localStorage.getItem(preference)!=='0';}catch{}
 let ctx,master,musicBus,fxBus,voiceBus,music,voice,pump,musicLoad,voiceLoad,noise,revision=0;
 let wantedPour=false,visible=!document.hidden,lastSpill=-Infinity,cues=new Set();
 const allowed=()=>enabled&&visible&&ctx?.state==='running';
 const reflect=()=>{
  button.textContent=enabled?'🔊 소리 켬':'🔇 소리 끔';
  button.setAttribute('aria-pressed',String(enabled));
 };
 const ramp=(node,value,seconds=.065)=>node.gain.setTargetAtTime(value,ctx.currentTime,seconds);
 function boot(){
  if(ctx)return !!master;
  const Engine=window.AudioContext||window.webkitAudioContext;
  if(!Engine)return false;
  try{
   ctx=new Engine();
   master=ctx.createGain();master.gain.value=.86;
   musicBus=ctx.createGain();musicBus.gain.value=.29;
   fxBus=ctx.createGain();fxBus.gain.value=.64;
   voiceBus=ctx.createGain();voiceBus.gain.value=.84;
   musicBus.connect(master);fxBus.connect(master);voiceBus.connect(master);
   const limiter=ctx.createDynamicsCompressor();
   limiter.threshold.value=-9;limiter.knee.value=10;limiter.ratio.value=4;
   master.connect(limiter);limiter.connect(ctx.destination);
   return true;
  }catch{return false;}
 }
 function buffer(url){return fetch(url,{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer();}).then(bytes=>ctx.decodeAudioData(bytes));}
 function getMusic(){return musicLoad??=(buffer(loopURL).catch(e=>{musicLoad=null;throw e;}));}
 function getVoice(){return voiceLoad??=(buffer(voiceURL).catch(e=>{voiceLoad=null;throw e;}));}
 function stopVoice(){
  revision++;
  const old=voice;if(old){voice=null;try{old.stop();}catch{}}
  if(ctx&&musicBus)ramp(musicBus,.29,.16);
 }
 function stopMusic(){
  if(!music)return;
  const old=music;music=null;
  try{old.stop();}catch{}
 }
 function stopCues(){for(const cue of cues){try{cue.stop();}catch{}}cues.clear();}
 function playMusic(){
  if(!allowed()||music)return;
  void getMusic().then(data=>{
   if(!allowed()||music)return;
   const src=ctx.createBufferSource();
   src.buffer=data;src.loop=true;src.connect(musicBus);music=src;
   src.onended=()=>{src.disconnect();if(music===src)music=null;};
   src.start();
  }).catch(()=>{});
  void getVoice().catch(()=>{});
 }
 function makeNoise(){
  if(noise)return noise;
  const n=Math.round(ctx.sampleRate*.81);
  noise=ctx.createBuffer(1,n,ctx.sampleRate);
  const mono=noise.getChannelData(0);
  let brown=0;
  for(let i=0;i<n;i++){brown=.65*brown+(Math.random()*2-1)*.35;mono[i]=brown;}
  for(let i=0;i<128;i++){const q=i/128;mono[i]*=q;mono[n-1-i]*=q;}
  return noise;
 }
 function syncPour(){
  if(!allowed()||!wantedPour){
   if(!pump)return;
   const old=pump;pump=null;
   ramp(old.env,0,.031);old.air.stop(ctx.currentTime+.14);old.motor.stop(ctx.currentTime+.14);
   return;
  }
  if(pump)return;
  const now=ctx.currentTime,air=ctx.createBufferSource(),motor=ctx.createOscillator();
  const band=ctx.createBiquadFilter(),engine=ctx.createBiquadFilter(),env=ctx.createGain();
  band.type='bandpass';band.frequency.value=815;band.Q.value=.62;
  engine.type='lowpass';engine.frequency.value=300;
  air.buffer=makeNoise();air.loop=true;motor.type='triangle';motor.frequency.value=87;
  const hum=ctx.createGain();hum.gain.value=.094;
  air.connect(band).connect(env);motor.connect(engine).connect(hum).connect(env);env.connect(fxBus);
  env.gain.value=0;env.gain.setTargetAtTime(.23,now,.05);
  pump={air,motor,env};
  air.onended=()=>{air.disconnect();band.disconnect();};
  motor.onended=()=>{motor.disconnect();engine.disconnect();hum.disconnect();env.disconnect();};
  air.start();motor.start();
 }
 function unlock(){
  if(!enabled||!visible||!boot())return;
  if(ctx.state==='running'){playMusic();syncPour();return;}
  // This runs from a tap/keypress so mobile browsers can authorize Web Audio.
  void ctx.resume().then(()=>{playMusic();syncPour();}).catch(()=>{});
 }
 function cue(kind){
  if(!allowed())return;
  const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();
  let duration=.23,peak=.058,from=500,to=450,type='sine';
  if(kind==='fall'){type='triangle';from=170;to=80;}
  else if(kind==='done'){from=660;to=920;}
  else if(kind==='spill'){type='triangle';from=115;to=68;duration=.18;peak=.045;}
  else if(kind==='settle'){from=620;to=760;duration=.14;peak=.042;}
  else if(kind==='stack'){type='triangle';from=390;to=610;duration=.18;peak=.052;}
  else if(kind==='stamp'){type='triangle';from=120;to=75;duration=.05;peak=.045;}
  else if(kind==='warning'){type='square';from=180;to=145;duration=.12;peak=.035;}
  else if(kind==='success'){from=740;to=1180;duration=.32;peak=.07;}
  o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+duration*.72);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(g).connect(fxBus);o.onended=()=>{o.disconnect();g.disconnect();cues.delete(o);};cues.add(o);o.start(t);o.stop(t+duration+.01);
 }
 function tone(kind){
  if(kind==='spill'){const now=performance.now();if(now-lastSpill<150)return;lastSpill=now;}
  cue(kind);
 }
 function fanfare(){
  if(!allowed())return;
  const t=ctx.currentTime;
  [[523.25,0,.18],[659.25,.16,.18],[783.99,.32,.28],[1046.5,.54,.52]].forEach(([frequency,offset,length])=>{
   const o=ctx.createOscillator(),g=ctx.createGain(),start=t+offset;
   o.type='sine';o.frequency.setValueAtTime(frequency,start);
   g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(.075,start+.018);g.gain.exponentialRampToValueAtTime(.0001,start+length);
   o.connect(g).connect(fxBus);o.onended=()=>{o.disconnect();g.disconnect();cues.delete(o);};cues.add(o);o.start(start);o.stop(start+length+.01);
  });
 }
 function complete(){
  if(!allowed())return;
  stopVoice();const token=revision;
  void getVoice().then(data=>{
   if(!allowed()||token!==revision)return;
   ramp(musicBus,.10,.059);
   const src=ctx.createBufferSource();src.buffer=data;src.connect(voiceBus);voice=src;
   src.onended=()=>{src.disconnect();if(voice===src){voice=null;ramp(musicBus,.29,.16);}};
   src.start();
  }).catch(()=>{if(allowed()&&token===revision)tone('done');});
 }
 function setPour(flag){if(flag===wantedPour)return;wantedPour=flag;syncPour();}
 function clearRound(){setPour(false);stopVoice();stopCues();lastSpill=-Infinity;}
 function setVisible(flag){
  visible=flag;
  if(!visible){clearRound();stopMusic();if(ctx&&master)ramp(master,0,.026);}
  else if(ctx&&enabled){ramp(master,.86,.05);unlock();}
 }
 button.addEventListener('click',()=>{
  enabled=!enabled;reflect();
  try{localStorage.setItem(preference,enabled?'1':'0');}catch{}
  if(enabled){if(ctx&&master)ramp(master,.86,.05);unlock();}
  else{if(ctx&&master)ramp(master,0,.027);syncPour();stopVoice();stopCues();stopMusic();}
 });
 reflect();
 return {unlock,setPour,clearRound,setVisible,tone,complete,fanfare};
}
