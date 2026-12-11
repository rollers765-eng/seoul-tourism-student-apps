(function(root){'use strict';
const storage={getItem(k){try{return localStorage.getItem(k)}catch{return null}},setItem(k,v){try{localStorage.setItem(k,v)}catch{}}};
const Sound={
 ctx:null,master:null,engine:null,music:null,bgmBuf:null,musicSrc:null,buffers:{},muted:storage.getItem('sts-muted')==='1',
 init(){
  if(this.ctx)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  try{this.ctx=new AC();}catch{return;}
  this.master=this.ctx.createGain();this.master.gain.value=this.muted?0:.8;this.master.connect(this.ctx.destination);
  for(const name of ['start','perfect','end','record'])
   fetch(`audio/${name}.mp3`).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>this.ctx.decodeAudioData(b)).then(buf=>{this.buffers[name]=buf;}).catch(()=>{});
  fetch('audio/bgm-sky.mp3').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>this.ctx.decodeAudioData(b)).then(buf=>{this.bgmBuf=buf;}).catch(()=>{});
 },
 resume(){if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});},
 setMuted(m){this.muted=m;storage.setItem('sts-muted',m?'1':'0');if(this.master)this.master.gain.setTargetAtTime(m?0:.8,this.ctx.currentTime,.03);},
 clip(name,vol=.5){const b=this.buffers[name];if(!b||!this.ctx)return false;const s=this.ctx.createBufferSource(),g=this.ctx.createGain();g.gain.value=vol;s.buffer=b;s.connect(g).connect(this.master);s.start();return true;},
 tone(freq,dur,{type='sine',vol=.12,to=null,at=0}={}){
  if(!this.ctx)return;const t=this.ctx.currentTime+at,o=this.ctx.createOscillator(),g=this.ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0008,t+dur);
  o.connect(g).connect(this.master);o.start(t);o.stop(t+dur+.05);
 },
 noise(dur,vol=.08){
  if(!this.ctx)return;const n=Math.floor(this.ctx.sampleRate*dur),b=this.ctx.createBuffer(1,n,this.ctx.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
  const s=this.ctx.createBufferSource(),f=this.ctx.createBiquadFilter(),g=this.ctx.createGain();f.type='lowpass';f.frequency.value=900;g.gain.value=vol;
  s.buffer=b;s.connect(f).connect(g).connect(this.master);s.start();
 },
 startEngine(){
  if(!this.ctx||this.engine)return;const c=this.ctx,o1=c.createOscillator(),o2=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain();
  o1.type='sawtooth';o2.type='square';o1.frequency.value=70;o2.frequency.value=141;f.type='lowpass';f.frequency.value=520;g.gain.value=0;
  o1.connect(f);o2.connect(f);f.connect(g).connect(this.master);o1.start();o2.start();g.gain.setTargetAtTime(.022,c.currentTime,.3);
  this.engine={o1,o2,f,g};
 },
 updateEngine(speed){if(!this.engine)return;const t=this.ctx.currentTime,hz=48+speed*1.7;this.engine.o1.frequency.setTargetAtTime(hz,t,.15);this.engine.o2.frequency.setTargetAtTime(hz*2.01,t,.15);this.engine.f.frequency.setTargetAtTime(420+speed*14,t,.2);},
 stopEngine(){if(!this.engine)return;const e=this.engine,t=this.ctx.currentTime;e.g.gain.setTargetAtTime(0,t,.08);setTimeout(()=>{try{e.o1.stop();e.o2.stop();}catch{}},400);this.engine=null;},
 // '서광 스카이' — 오리지널 4성부 BGM(audio/bgm-sky.mp3, C major, 76 BPM, 101초 루프).
 // MP3가 아직 안 왔거나 없으면 기존의 작은 신스 루프로 대신한다.
 startMusic(){
  if(!this.ctx||this.music)return;
  if(this.bgmBuf){
   try{
    const s=this.ctx.createBufferSource();s.buffer=this.bgmBuf;s.loop=true;
    const g=this.ctx.createGain();g.gain.value=0.5;
    s.connect(g).connect(this.master);s.start();
    this.musicSrc=s;this.music='mp3';return;
   }catch{}
  }
  this.startSynthMusic();
 },
 startSynthMusic(){
  if(!this.ctx||this.music)return;
  const notes=[392,440,523,587,659,587,523,440, 392,523,659,784,659,523,587,523],bass=[131,131,175,175,147,147,196,196];
  let i=0,next=this.ctx.currentTime+.05;const beat=60/116/2;
  const tick=()=>{while(next<this.ctx.currentTime+.3){
   const t=next-this.ctx.currentTime;this.tone(notes[i%16],beat*.9,{type:'triangle',vol:.03,at:t});
   if(i%2===0)this.tone(bass[(i>>1)%8],beat*1.8,{type:'sine',vol:.04,at:t});
   i++;next+=beat;}};
  tick();this.music=setInterval(tick,90);
 },
 stopMusic(){
  if(this.musicSrc){try{this.musicSrc.stop();}catch{}this.musicSrc=null;}
  if(this.music&&this.music!=='mp3')clearInterval(this.music);
  this.music=null;
 },
 stopAll(){this.stopEngine();this.stopMusic();}
};

root.SkySound=Sound;
})(globalThis);

