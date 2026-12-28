/* 엔진, 노면, 미끄럼, 충돌, 환호와 짧은 배경 음악. 모두 WebAudio로 만든다. */
(function(root){
'use strict';
function make(){
 let ac,master,fx,mus,N={},on=true,music=true,timer=0,next=0,step=0,playing=false;
 const noiseBuf=()=>{const b=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b;};
 function start(){if(ac){if(ac.state==='suspended')ac.resume();return;}const A=root.AudioContext||root.webkitAudioContext;if(!A)return;ac=new A();master=ac.createDynamicsCompressor();master.connect(ac.destination);fx=ac.createGain();mus=ac.createGain();fx.connect(master);mus.connect(master);fx.gain.value=on?.8:0;mus.gain.value=music?.26:0;
  const nb=noiseBuf();N.nb=nb;const osc=(type,det,g)=>{const o=ac.createOscillator(),v=ac.createGain();o.type=type;o.detune.value=det;v.gain.value=g;o.connect(v).connect(N.lp);o.start();return o;};
  N.lp=ac.createBiquadFilter();N.lp.type='lowpass';N.lp.frequency.value=500;N.eng=ac.createGain();N.eng.gain.value=0;const ws=ac.createWaveShaper(),cv=new Float32Array(257);for(let i=0;i<257;i++)cv[i]=Math.tanh((i/128-1)*2.4);ws.curve=cv;N.lp.connect(ws).connect(N.eng).connect(fx);N.o=[osc('sawtooth',0,.5),osc('sawtooth',9,.35),osc('square',-1200,.4)];
  const loop=(type,f,q)=>{const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=nb;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=0;s.connect(b).connect(g).connect(fx);s.start(0,Math.random());return {b,g};};
  N.road=loop('lowpass',700,.5);N.skid=loop('bandpass',1500,5);N.crowd=loop('bandpass',900,.8);N.boost=loop('highpass',2400,.7);}
 const set=(p,v,t=.06)=>p.setTargetAtTime(v,ac.currentTime,t);
 function drive(c,throttle,crowd,quiet){if(!ac)return;const k=quiet?0:1,f=48+c.rpm*118;N.o[0].frequency.setTargetAtTime(f,ac.currentTime,.035);N.o[1].frequency.setTargetAtTime(f*1.5,ac.currentTime,.035);N.o[2].frequency.setTargetAtTime(f,ac.currentTime,.035);set(N.lp.frequency,350+c.rpm*900+throttle*900);set(N.eng.gain,k*(.06+throttle*.075));
  const v=Math.min(1,Math.abs(c.speed)/45),loose=c.surface==='dirt'||c.surface==='grass',fly=c.air>.09?0:1;set(N.road.g.gain,k*fly*v*(loose?.3:c.surface==='brick'?.2:.1));set(N.road.b.frequency,loose?1500:700);set(N.skid.g.gain,k*fly*(Math.abs(c.slip)>.16&&v>.18?Math.min(.22,Math.abs(c.slip)*.4)*(loose?.35:1):0),.04);set(N.skid.b.frequency,loose?700:1250+Math.abs(c.slip)*500);set(N.crowd.g.gain,k*crowd*.16,.3);set(N.boost.g.gain,k*(c.boosting?.13:0));}
 function tone(f,len,vol=.2,type='triangle',at=0,dst){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+at;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0008,t+len);o.connect(g).connect(dst||fx);o.start(t);o.stop(t+len+.02);}
 function thud(v){if(!ac)return;const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime;s.buffer=N.nb;b.type='lowpass';b.frequency.value=420;g.gain.setValueAtTime(Math.min(.9,v*.07),t);g.gain.exponentialRampToValueAtTime(.001,t+.24);s.connect(b).connect(g).connect(fx);s.start(t,Math.random());s.stop(t+.26);}
 // 음악: 네 마디 되풀이. 밝은 학교 응원가 느낌의 자작 진행
 const CH=[[57,60,64,69],[53,57,60,65],[48,55,60,64],[55,59,62,67]],LEAD=[76,0,74,72,0,69,72,0,72,0,69,67,0,65,69,0,67,0,72,74,0,76,79,0,74,0,71,74,0,79,0,0],hz=n=>440*2**((n-69)/12);
 function hit(at,type,f,vol,len){const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=N.nb;b.type=type;b.frequency.value=f;g.gain.setValueAtTime(vol,at);g.gain.exponentialRampToValueAtTime(.001,at+len);s.connect(b).connect(g).connect(mus);s.start(at,Math.random());s.stop(at+len+.01);}
 function beat(){const S=60/138/4;while(next<ac.currentTime+.25){const at=next-ac.currentTime,i=step%64,bar=i>>4,ch=CH[bar],q=i%16;if(q%4===0){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(150,next);o.frequency.exponentialRampToValueAtTime(44,next+.12);g.gain.setValueAtTime(.8,next);g.gain.exponentialRampToValueAtTime(.001,next+.2);o.connect(g).connect(mus);o.start(next);o.stop(next+.22);}
   if(q===4||q===12)hit(next,'bandpass',1900,.55,.14);if(q%2===0)hit(next,'highpass',7500,q%4===2?.2:.09,.045);if([0,3,6,8,11,14].includes(q))tone(hz(ch[0]-12),.17,.42,'sawtooth',at,N.bass||(N.bass=(()=>{const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=480;f.connect(mus);return f;})()));
   if(q%4===2)for(const n of ch.slice(1))tone(hz(n),.13,.12,'square',at,N.pad||(N.pad=(()=>{const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=1700;f.connect(mus);return f;})()));
   const l=LEAD[(step>>1)%32];if(step%2===0&&l&&(step>>6)%2)tone(hz(l),.24,.2,'triangle',at,mus);next+=S;step++;}}
 function play(v){playing=v;clearInterval(timer);if(v&&ac&&music){next=ac.currentTime+.05;timer=setInterval(beat,70);}}
 return {start,drive,thud,beep:last=>tone(last?1047:523,last?.6:.16,.3,'square'),fanfare(){[60,64,67,72,76,79].forEach((n,i)=>tone(hz(n+12),.5,.22,'triangle',i*.11));},click(){tone(660,.06,.1,'triangle');},play,suspend(){if(ac)ac.suspend();},resume(){if(ac)ac.resume();},
  set sound(v){on=v;if(ac)set(fx.gain,v?.8:0);},set music(v){music=v;if(ac){set(mus.gain,v?.26:0);play(playing);}}};
}
root.RallyAudio={make};
})(globalThis);
