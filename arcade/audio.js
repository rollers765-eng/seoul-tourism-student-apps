/* Seogwang Arcade — original "Coin at Dusk" chiptune and game audio */
(()=>{
'use strict';
const cfg={music:true,sfx:true,voice:true}, key='seogwang.arcade.sound.v2';
try{const old=JSON.parse(localStorage.getItem(key)||'{}');for(const id in cfg)if(typeof old[id]==='boolean')cfg[id]=old[id]}catch{}
const phrases={start:'게임 시작!',perfect:'퍼펙트!',fail:'게임 종료!',time:'게임 종료!',record:'신기록 달성!'};
const voiceFile={start:'start',perfect:'perfect',fail:'end',time:'end',record:'record'};
let context,master,music,sfx,voice,noise,voiceNode,loopWanted=false,timer=0,cursor=0,next=0,lastPerfect=-Infinity,loadStarted=false;
const loaded=Object.create(null);
const bars=[
 {bass:45,arp:[57,64,60,69],lead:[69,72,76,74,72,null,69,67]},
 {bass:41,arp:[53,60,57,65],lead:[65,69,72,76,72,69,67,null]},
 {bass:48,arp:[60,67,64,72],lead:[67,72,76,79,76,null,74,72]},
 {bass:43,arp:[55,62,59,67],lead:[71,74,79,76,74,71,69,null]},
 {bass:45,arp:[57,64,60,69],lead:[81,null,79,76,74,null,76,72]},
 {bass:41,arp:[53,60,57,65],lead:[77,76,72,69,72,null,69,65]},
 {bass:50,arp:[62,69,65,74],lead:[74,77,81,79,77,null,76,74]},
 {bass:43,arp:[55,62,59,67],lead:[71,74,79,74,71,67,64,null]},
];
const tones={
 menu:[[76,0,.09,.052]],
 start:[[60,0,.12,.09],[64,.10,.12,.09],[67,.20,.12,.09],[72,.30,.16,.1]],
 place:[[49,0,.075,.085,'triangle'],[67,.025,.055,.057,'square']],
 perfect:[[79,0,.095,.09],[84,.07,.12,.09],[88,.145,.16,.07]],
 fail:[[60,0,.11,.09],[56,.105,.11,.085],[51,.205,.22,.07,'triangle']],
 time:[[65,0,.15,.08],[60,.16,.25,.08,'triangle']],
 record:[[72,0,.09,.1],[76,.085,.09,.1],[79,.17,.09,.1],[84,.255,.28,.105]]
};
// One original music loop per career stage. Tower keeps its original theme.
const tracks=[
 {bpm:126,bars,wave:'square'},
 {bpm:112,wave:'sine',bars:[
  {bass:48,arp:[64,67,72,71],lead:[76,null,79,76,74,72,null,67]},
  {bass:45,arp:[60,64,67,72],lead:[72,76,74,null,72,69,null,67]},
  {bass:41,arp:[57,60,65,69],lead:[69,null,72,76,77,null,76,72]},
  {bass:43,arp:[59,62,65,71],lead:[74,71,67,null,69,71,74,null]}
 ]},
 {bpm:128,wave:'triangle',bars:[
  {bass:50,arp:[62,65,69,74],lead:[74,77,81,null,84,81,77,76]},
  {bass:46,arp:[58,62,65,70],lead:[77,74,70,72,null,74,77,81]},
  {bass:53,arp:[65,69,72,77],lead:[81,null,84,86,84,81,77,null]},
  {bass:48,arp:[60,64,67,72],lead:[79,76,72,76,74,72,67,null]}
 ]},
 {bpm:148,wave:'square',bars:[
  {bass:45,arp:[57,60,64,69],lead:[81,84,88,84,81,79,76,79]},
  {bass:48,arp:[60,64,67,72],lead:[84,88,91,88,86,84,79,76]},
  {bass:41,arp:[57,60,65,69],lead:[81,84,89,88,null,84,81,77]},
  {bass:43,arp:[59,62,67,71],lead:[79,83,86,91,86,83,79,76]}
 ]}
];
let style=0;
const pitch=m=>440*(2**((m-69)/12));
function audible(p,target){p.gain.cancelScheduledValues(context.currentTime);p.gain.setTargetAtTime(target,context.currentTime,.03)}
function note(m,t,d,vol,dest,type='square'){
 const o=context.createOscillator(),g=context.createGain();
 o.type=type;o.frequency.setValueAtTime(pitch(m),t);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);
 o.connect(g);g.connect(dest);o.start(t);o.stop(t+d+.008);
}
function hiss(t,len,vol,dest,cutoff){
 const o=context.createBufferSource(),f=context.createBiquadFilter(),g=context.createGain();
 o.buffer=noise;f.type='highpass';f.frequency.value=cutoff;
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);
 o.connect(f);f.connect(g);g.connect(dest);o.start(t);o.stop(t+len+.01);
}
function musicTick(){
 if(!context||context.state!=='running')return;
 const track=tracks[style], step=60/track.bpm/4;
 const now=context.currentTime;if(next<now-.11) next=now+.018;
 while(next<now+.14){
   const n=cursor%16,b=track.bars[Math.floor(cursor/16)%track.bars.length],t=next;
   if(n%4===0){note(b.bass+((n===8)?12:0),t,n===12?.30:.20,.082,music,'triangle');if(n===0||n===8)note(32,t,.085,.080,music,'sine')}
   if(n%2===1)note(b.arp[Math.floor(n/2)%4],t,.075,.016,music,'square');
   if(n%2===0&&b.lead[n/2]!=null)note(b.lead[n/2],t,.185,style===1?.050:.028,music,track.wave);
   if(n%4===2)hiss(t,.038,.011,music,4700);
   if(n===4||n===12)hiss(t,.085,.029,music,990);
   cursor++;next+=step;
 }
}
function update(){
 if(!context)return;
 const enabled=loopWanted&&cfg.music&&context.state==='running'&&document.visibilityState!=='hidden';
 audible(music,enabled?1:0);
 if(enabled&&!timer){next=context.currentTime+.033;timer=setInterval(musicTick,27);musicTick();}
 if(!enabled&&timer){clearInterval(timer);timer=0;}
}
function preload(){
 if(loadStarted||typeof fetch!=='function')return;
 loadStarted=true;
 for(const k of ['start','perfect','end','record']){
  fetch(new URL('audio/'+k+'.mp3',document.baseURI),{cache:'force-cache'}).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(v=>context.decodeAudioData(v)).then(v=>{loaded[k]=v}).catch(()=>{});
 }
}
async function unlock(){
 try{
  if(!context){
   const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;
   context=new C();master=context.createGain();music=context.createGain();sfx=context.createGain();voice=context.createGain();
   master.gain.value=.68;music.gain.value=0;sfx.gain.value=cfg.sfx?1:0;voice.gain.value=cfg.voice?.66:0;
   music.connect(master);sfx.connect(master);voice.connect(master);master.connect(context.destination);
   noise=context.createBuffer(1,Math.ceil(context.sampleRate*.15),context.sampleRate);
   const d=noise.getChannelData(0);let seed=84371;for(let i=0;i<d.length;i++){seed=(seed*16807)%2147483647;d[i]=seed/1073741823-1}
  }
  if(context.state!=='running')await context.resume();
  preload();update();return context.state==='running';
 }catch{return false}
}
function speak(event){
 if(!cfg.voice||!phrases[event])return;
 if(event==='perfect'){
   const t=context?context.currentTime:Date.now()/1000;
   if(t-lastPerfect<2.5)return;lastPerfect=t;
 }
 const clip=loaded[voiceFile[event]];
 try{
  if(clip&&context&&context.state==='running'){
   if(voiceNode)try{voiceNode.stop()}catch{}
   const n=context.createBufferSource();n.buffer=clip;n.connect(voice);voiceNode=n;
   n.onended=()=>{if(voiceNode===n)voiceNode=null};
   n.start(context.currentTime+(event==='start'?.21:.07));return;
  }
  const sp=window.speechSynthesis,U=window.SpeechSynthesisUtterance;if(!sp||!U)return;
  const ko=sp.getVoices().find(v=>v.lang.toLowerCase().startsWith('ko'));
  if(!ko)return;
  const u=new U(phrases[event]);u.lang='ko-KR';u.voice=ko;u.volume=.64;u.rate=1.07;u.pitch=.83;
  sp.cancel();sp.speak(u);
 }catch{}
}
function play(event){
 if(!Object.hasOwn(tones,event)||document.visibilityState==='hidden')return;
 if(context&&context.state==='running'&&cfg.sfx){
  const t=context.currentTime+.012;
  for(const [m,offset,d,v,w] of tones[event])note(m,t+offset,d,v,sfx,w);
  if(event==='place'||event==='fail')hiss(t,.035,.031,sfx,1700);
 }
 speak(event);
}
function set(channel,v){
 if(!Object.hasOwn(cfg,channel))return false;
 cfg[channel]=!!v;try{localStorage.setItem(key,JSON.stringify(cfg))}catch{}
 if(context&&channel==='sfx')audible(sfx,cfg.sfx?1:0);
 if(context&&channel==='voice')audible(voice,cfg.voice?.66:0);
 if(channel==='voice'&&!cfg.voice){try{window.speechSynthesis?.cancel();voiceNode?.stop()}catch{}}
 update();return cfg[channel];
}
function stopMusic(){loopWanted=false;update();}
function startMusic(mode=0){mode=Number.isInteger(mode)&&tracks[mode]?mode:0;if(!loopWanted||style!==mode){cursor=0;if(context)next=context.currentTime+.035;}style=mode;loopWanted=true;update();}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){try{window.speechSynthesis?.cancel();voiceNode?.stop()}catch{}}update()});
document.addEventListener('pagehide',stopMusic);
window.ArcadeAudio=Object.freeze({unlock,startMusic,stopMusic,play,set,get:channel=>!!cfg[channel]});
})();
