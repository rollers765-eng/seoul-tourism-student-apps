/* "노을 위 한 층" — original 116 BPM arrangement: bass, keys, arpeggio, lead + percussion. */
(() => {
'use strict';
const beat=60/116, step=beat/2;
const chords=[
 [45,57,60,64,67],[41,53,57,60,64],[48,55,60,64,67],[43,55,59,62,67],
 [45,57,60,64,67],[41,53,57,60,64],[48,55,60,64,67],[43,55,59,62,67],
 [50,57,62,65,69],[41,57,60,65,69],[48,55,60,64,67],[43,55,59,62,67],
 [50,57,62,65,69],[41,53,57,60,64],[48,55,60,64,67],[43,55,59,62,67]
];
const lead=[
 [76,79,81,0,84,81,79,0],[77,0,76,72,69,0,72,74],[76,79,84,0,79,0,76,72],[74,77,79,0,83,79,74,0],
 [76,79,81,0,84,81,79,76],[77,0,76,72,69,0,72,74],[76,79,84,0,86,84,79,76],[74,77,79,0,74,0,71,0],
 [81,0,84,86,89,86,84,0],[81,0,77,81,84,81,77,0],[79,0,76,79,84,79,76,0],[74,77,79,0,83,79,74,0],
 [81,84,86,0,89,86,84,81],[77,0,81,84,81,77,76,72],[76,79,84,86,88,86,84,79],[83,79,77,74,71,74,79,0]
];
let ctx,bus,timer=0,wanted=false,enabled=true,noise,slot=0,next=0;
const pitch=n=>440*2**((n-69)/12);
function note(m,t,len,vol,kind,attack=.012){
 const osc=ctx.createOscillator(), gain=ctx.createGain();
 osc.type=kind;osc.frequency.value=pitch(m);osc.connect(gain);gain.connect(bus);
 gain.gain.setValueAtTime(.0001,t);
 gain.gain.exponentialRampToValueAtTime(vol,t+attack);
 gain.gain.exponentialRampToValueAtTime(.0001,t+len);
 osc.start(t);osc.stop(t+len+.012);
}
function drum(t,kick){
 const gain=ctx.createGain();gain.connect(bus);
 gain.gain.setValueAtTime(kick?.11:.023,t);gain.gain.exponentialRampToValueAtTime(.0001,t+(kick?.155:.063));
 if(kick){
   const o=ctx.createOscillator();o.frequency.setValueAtTime(105,t);o.frequency.exponentialRampToValueAtTime(40,t+.12);
   o.connect(gain);o.start(t);o.stop(t+.17);
 }else{
   const src=ctx.createBufferSource(),hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=3500;
   src.buffer=noise;src.connect(hp);hp.connect(gain);src.start(t);src.stop(t+.067);
 }
}
function tick(){
 const now=ctx.currentTime;if(next<now-.1)next=now+.02;
 while(next<now+.12){
   const bar=Math.floor(slot/8)%chords.length,i=slot%8,t=next,[bass,...harmony]=chords[bar];
   if(i%2===0)note(bass+(i===4?12:i===6?7:0),t,i===6?.31:.46,.083,'triangle');
   if(i===0||i===4)harmony.slice(0,3).forEach((p,j)=>note(p,t+j*.013,i===0?.86:.73,.031,'sine',.028));
   note(harmony[(i+Math.floor(i/4))%4]+12,t,.17,i%2?.025:.012,'sine');
   if(lead[bar][i])note(lead[bar][i],t,(i===0||i===4)&&!lead[bar][i+1]?.41:.22,.037,'triangle');
   if(i===0||i===4)drum(t,true);else if(i%2)drum(t,false);
   slot++;next+=step;
 }
}
function update(){
 if(!ctx)return;
 const run=wanted&&enabled&&!document.hidden&&ctx.state==='running';
 bus.gain.cancelScheduledValues(ctx.currentTime);
 bus.gain.setTargetAtTime(run?.51:0,ctx.currentTime,.055);
 if(run&&!timer){next=ctx.currentTime+.045;timer=setInterval(tick,40);tick();}
 if(!run&&timer){clearInterval(timer);timer=0;}
}
function unlock(){
 try{
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
   if(!ctx){
     ctx=new AC();bus=ctx.createGain();bus.gain.value=0;bus.connect(ctx.destination);
     noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.09),ctx.sampleRate);
     const samples=noise.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
     ctx.addEventListener('statechange',update);
   }
   if(ctx.state!=='running')void ctx.resume().then(update).catch(()=>{});
   else update();
 }catch{}
}
function start(){if(!wanted)slot=0;wanted=true;update();}
function stop(){wanted=false;update();}
function set(on){enabled=!!on;update();}
document.addEventListener('visibilitychange',update);
window.addEventListener('pagehide',stop);
window.BT2Music={unlock,start,stop,set};
})();
