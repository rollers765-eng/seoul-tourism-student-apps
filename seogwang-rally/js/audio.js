/* 엔진, 노면, 미끄럼, 충돌, 환호와 짧은 배경 음악. 녹음 없이 모두 계산해서 만든다.
   엔진: 실린더가 하나씩 터지는 소리를 차례로 이어 고리로 만들고, 낮은·높은 회전용 두 고리를 섞어 빠르기를 바꾼다. */
(function(root){
'use strict';
// 엔진 성격: 실린더 수, 회전 범위(초당 폭발 수), 울림 높이, 거칠기, 고르지 않은 정도, 음량, 고음 휘파람. deep이 있으면 저음을 더하고 고음을 덜며, 타이어 소리도 낮고 부드럽다 (선생님, 2026-12-30)
const ENGINES={four:{deep:1,cyl:4,lo:27,hi:158,body:112,rough:.35,uneven:.12,vol:1.25,whine:.05},mini:{deep:1,cyl:4,lo:33,hi:192,body:150,rough:.3,uneven:.1,vol:1.08,whine:.03},six:{deep:1,cyl:6,lo:33,hi:205,body:102,rough:.22,uneven:.06,vol:1,whine:.1},v8:{deep:1,cyl:8,lo:26,hi:165,body:74,rough:.5,uneven:.42,vol:1.15,whine:.02},diesel:{cyl:4,lo:26,hi:128,body:108,rough:.85,uneven:.16,vol:1.05,whine:.13},ev:{cyl:0,lo:60,hi:560,body:240,rough:.05,uneven:0,vol:.5,whine:.5},evgt:{cyl:0,lo:72,hi:640,body:190,rough:.04,uneven:0,vol:.62,whine:.62}};
/* 차마다 다른 목소리. 위의 갈래에 덧씌운다. turbo: 회전이 차오를 때 커지는 바람 소리와 발을 뗄 때 '치익', pop: 발을 뗄 때 배기관에서 튀는 정도, clat: 디젤 밸브의 달그락, air: 큰 차의 바람 브레이크, sing: 전기 모터의 노래 */
const VOICE={baram:{body:124,rough:.44,hi:170,turbo:.55,pop:1.5},noeul:{body:84,hi:186,uneven:.28,turbo:.95,whine:.03,pop:1.2},bulmat:{body:66,vol:1.42,hi:150,uneven:.55,rough:.62,pop:2},hangang:{body:92,rough:.13,uneven:.03,hi:182,vol:1.14,pop:.3},bam:{body:120,rough:.3,hi:236,pop:1.3},
 ttang:{body:166,rough:.42,hi:214,vol:.86,turbo:.8,pop:1.7},taxi:{body:116,rough:.24,uneven:.07,hi:146,pop:.4},cream:{body:92,rough:1,hi:112,clat:.9,pop:.3},sanmaru:{cyl:6,body:104,rough:.6,uneven:.1,lo:30,hi:152,vol:1.25,turbo:.4,clat:.45,pop:.3},village01:{cyl:6,lo:20,hi:92,body:76,rough:.72,vol:1.5,whine:.07,clat:.6,air:1,pop:0},
 berry:{lo:44,hi:400,vol:.9,whine:.3,sing:.55},maru:{lo:72,hi:600,vol:1,whine:.34,sing:.62}};
/* 코스마다 다른 바람과 둘레 소리. wind: 달릴 때 스치는 바람의 크기와 높이, gust: 혼자 부는 바람의 크기와 높이, murmur: 사람들 웅성거림, bug: 풀벌레, bird: 새, hum: 냉장고, chime: 풍경 */
const PLACE={school:{wind:[1,1],gust:[.02,520],murmur:.5,bird:.5},alley:{wind:[.75,1.15],gust:[.012,700],murmur:.6,bug:.5},grand:{wind:[1,.9],gust:[.03,430],murmur:.35},meadow:{wind:[.95,1.1],gust:[.045,640],bird:1,bug:.35,chime:1,murmur:.1},skyport:{wind:[1.35,.85],gust:[.085,560],murmur:.2},store:{wind:[.6,1.2],hum:1,murmur:.55},jeju:{wind:[1.3,.9],gust:[.10,470],murmur:.15}};
// 구역마다 다른 것: 비, 눈길, 모래, 다리 이음매, 소리가 울리는 곳
const RAIN=/^도심$/,SNOW=/눈길|냉동고/,SAND=/모래/,SOFT=/구름|꽃바다|언덕|버섯|여울/,JOINT=/대교|다리$/,ECHO=/^(서광터널|지하차도|수하물 처리장|영수증 터널)$/;
const MUS=.5; // 배경 음악의 크기. 엔진보다 살짝 아래에 또렷하게 들리도록 재서 정했다
function make(){
 let ac,master,fx,mus,talkG,room=null,echo=false,spool=0,hiss=0,joint=0,placeAt=-9,lowered=0,lounge=null,ride=null,where='',N={},on=true,music=true,timer=0,next=0,step=0,playing=false,kind='',gear=1,inten=0,dropBars=0,cut=0,revT=0,was=0,pop=0,slid=0,lit=false,litAt=-9,gasAt=0,gasOn=false;const SOUND=root.RallyBoost?root.RallyBoost.ON.sound:0,LOUD=root.RallyBoost?root.RallyBoost.POWER.sound**1.66:1; // 귀로 느끼는 크기를 소리 값으로 바꾼다
 const buf=(sec,f)=>{const n=Math.floor(ac.sampleRate*sec),b=ac.createBuffer(1,n,ac.sampleRate);f(b.getChannelData(0),n,ac.sampleRate);let m=0;const d=b.getChannelData(0);for(let i=0;i<n;i++)m=Math.max(m,Math.abs(d[i]));for(let i=0;i<n;i++)d[i]/=m||1;return b;};
 // 고리의 끝과 처음이 이어지도록 터지는 소리를 돌려 담는다
 const engineBuf=(E,rate)=>{const cyl=E.cyl||2,turns=6,every=ac.sampleRate/rate;return buf(cyl*turns/rate,(d,n,sr)=>{const w=[...Array(cyl)].map((_,i)=>({a:1+(((i*7+3)%cyl)/cyl-.5)*E.uneven*2,t:(((i*5+1)%cyl)/cyl-.5)*E.uneven*.5}));
  for(let k=0;k<cyl*turns;k++){const c=w[k%cyl],at=Math.floor((k+c.t)*every),len=Math.min(n,Math.floor(sr*.05)),amp=c.a*(.94+Math.random()*.12);let y=0;for(let i=0;i<len;i++){const t=i/sr,up=Math.min(1,i/(sr*.0007));y+=((Math.random()*2-1)-y)*.32;d[(at+i+n)%n]+=amp*up*(Math.exp(-t*85)*Math.sin(6.283*E.body*t)+.5*Math.exp(-t*150)*Math.sin(6.283*E.body*2.9*t+.6)+.24*Math.exp(-t*260)*Math.sin(6.283*E.body*6.7*t)+E.rough*Math.exp(-t*190)*y);}}});};
 const loops={};
 function engine(spec){const name=spec?.id&&VOICE[spec.id]?spec.id:spec?.engine||'four';if(kind===name)return;kind=name;spool=0;const E=VOICE[name]?{...(ENGINES[spec.engine]||ENGINES.four),...VOICE[name]}:ENGINES[name]||ENGINES.four,t=ac.currentTime;for(const o of N.src||[]){o.g.gain.setTargetAtTime(0,t,.03);o.s.stop(t+.25);}N.src=[];N.E=E;
  if(E.cyl){const L=loops[name]||(loops[name]=[E.lo*1.7,E.hi*.62].map(r=>[engineBuf(E,r),r]));for(const [b,r] of L){const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;s.loop=true;g.gain.value=0;s.connect(g).connect(N.mix);s.start();N.src.push({s,g,r});}}}
 function start(){if(ac){if(ac.state==='suspended')ac.resume();return;}const A=root.AudioContext||root.webkitAudioContext;if(!A)return;ac=new A();master=ac.createDynamicsCompressor();master.threshold.value=-16;master.ratio.value=5;const last=ac.createDynamicsCompressor();last.threshold.value=-4;last.ratio.value=20;last.knee.value=3;last.attack.value=.001;last.release.value=.08;const out=ac.createGain();out.gain.value=.8;master.connect(last).connect(out).connect(ac.destination);fx=ac.createGain();mus=ac.createGain();fx.connect(master);fx.gain.value=on?.8:0;mus.gain.value=music?MUS:0;
  // 안내음이 나올 때 잠깐 비켜 주는 길: 달리는 소리(N.run)와 음악(talkG)
  N.run=ac.createGain();N.run.connect(fx);N.shot=ac.createGain();N.shot.connect(fx);talkG=ac.createGain();{const e=ac.createBiquadFilter();e.type='highshelf';e.frequency.value=1100;e.gain.value=4;mus.connect(e).connect(talkG).connect(master);}
  const nb=N.nb=buf(2,(d,n)=>{for(let i=0;i<n;i++)d[i]=Math.random()*2-1;});
  // 엔진 줄: 두 고리 → 살짝 찌그러뜨림 → 밸브(가속하면 열림) → 배기관 울림
  const f=(type,hz,q=1,gain=0)=>{const b=ac.createBiquadFilter();b.type=type;b.frequency.value=hz;b.Q.value=q;b.gain.value=gain;return b;},ws=ac.createWaveShaper(),cv=new Float32Array(257);for(let i=0;i<257;i++)cv[i]=Math.tanh((i/128-1)*1.9);ws.curve=cv;
  N.mix=ac.createGain();N.valve=f('lowpass',900,.8);N.eng=ac.createGain();N.eng.gain.value=0;N.mix.connect(ws).connect(f('highpass',38)).connect(N.valve);
  const pipe=f('peaking',185,1.1,5),bite=f('peaking',1250,.9,3);N.valve.connect(pipe).connect(bite).connect(f('lowshelf',95,1,-4)).connect(N.eng).connect(N.run);
  const osc=(type,dst,v=0)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;g.gain.value=v;o.connect(g).connect(dst);o.start();return {o,g};};N.sub=osc('sine',N.eng);N.whine=osc('sine',N.run);N.whine2=osc('triangle',N.run);{const b=f('lowpass',1500,.7);b.connect(N.run);N.sing=osc('sawtooth',b);N.sing2=osc('sawtooth',b);}
  const loop=(b,type,hz,q,to=N.run)=>{const s=ac.createBufferSource(),b2=f(type,hz,q),g=ac.createGain();s.buffer=b;s.loop=true;g.gain.value=0;s.connect(b2).connect(g).connect(to);s.start(0,Math.random());return {s,b:b2,g};};
  N.turboS=osc('sine',N.run);N.hum=osc('triangle',N.run);N.hum2=osc('sine',N.run);
  N.intake=loop(nb,'bandpass',700,.9);N.road=loop(nb,'lowpass',420,.6);N.hiss=loop(nb,'bandpass',2600,.5);N.wind=loop(nb,'bandpass',520,.7);N.crowd=loop(nb,'bandpass',900,.8);N.boost=loop(nb,'bandpass',1500,1.2);N.water=loop(nb,'highpass',1300,.5);
  // 자갈: 고음 사인파의 물방울 같은 울림 대신, 크고 작은 돌의 짧은 비주기 잡음 충격을 겹친다.
  // 넓은 대역의 '사각사각'하는 마른 흙·자갈 질감. 벽돌: 줄눈을 넘는 규칙적인 두드림.
  N.gravel=loop(buf(2.3,(d,n,sr)=>{for(let k=0;k<620;k++){const at=Math.floor(Math.random()*n),a=.18+Math.random()**2.4*.82,l=Math.floor(sr*(.004+Math.random()*.012));let fast=0,slow=0;for(let i=0;i<l;i++){const r=Math.random()*2-1;fast+=(r-fast)*.55;slow+=(r-slow)*.13;const env=Math.min(1,i/(sr*.0005))*Math.exp(-i/l*4);d[(at+i)%n]+=a*env*(.74*fast+.26*slow);}}}),'lowpass',2800,.4);
  // 눈: 뽀드득 눌리는 알갱이. 모래: 곱게 쓸리는 소리. 디젤 밸브: 쇠가 잘게 부딪는 소리. 비: 차 지붕과 길을 때리는 빗방울. 풀벌레: 짧게 떠는 높은 소리
  const grains=(sec,count,len,f0,f1,tone)=>buf(sec,(d,n,sr)=>{for(let k=0;k<count;k++){const at=Math.floor(Math.random()*n),l=Math.floor(sr*len*(.5+Math.random())),w=6.283*(f0+Math.random()*(f1-f0))/sr,a=.25+Math.random()**2*.75;let y=0;for(let i=0;i<l;i++){y+=((Math.random()*2-1)-y)*.4;d[(at+i)%n]+=a*Math.sin(Math.PI*i/l)**2*(tone*Math.sin(w*i*(1+.15*i/l))+(1-tone)*y);}}});
  // 이 코스와 이 차에 필요한 소리만 만든다. 안 쓰는 소리는 계산하지 않는다
  N.need={snow:()=>loop(grains(2.1,260,.045,260,760,.45),'lowpass',1900,.5),sand:()=>loop(grains(1.9,900,.02,900,2400,.04),'bandpass',1700,.5),clat:()=>loop(grains(.5,20,.009,1500,3100,.5),'bandpass',2100,.9),rain:()=>loop(grains(2.3,1500,.006,1400,5200,.35),'bandpass',2900,.35),rain2:()=>loop(nb,'bandpass',1500,.5),
  bug:()=>loop(buf(2.4,(d,n,sr)=>{for(const [at,hz] of [[.1,4300],[.9,4550],[1.6,4200]])for(let k=0;k<9;k++){const o=Math.floor((at+k*.055)*sr),l=Math.floor(sr*.032);for(let i=0;i<l;i++)d[(o+i)%n]+=Math.sin(Math.PI*i/l)*Math.sin(6.283*hz*i/sr)*(.4+.6*Math.sin(Math.PI*(k+1)/10));}}),'bandpass',4300,.8),
  turbo:()=>loop(nb,'bandpass',3200,5),gust:()=>loop(nb,'bandpass',520,3.5),murmur:()=>loop(nb,'bandpass',620,1.4),grass:()=>loop(nb,'bandpass',3400,.6)};
  N.brick=loop(buf(1,(d,n,sr)=>{for(let k=0;k<20;k++){const at=Math.floor(k*n/20);for(let i=0;i<sr*.03;i++)d[(at+i)%n]+=(.8+((k*7)%5)*.08)*Math.exp(-i/sr*130)*(Math.sin(6.283*95*i/sr)+(Math.random()-.5)*.5);}}),'lowpass',900,.5);
  // 타이어 비명: 고무가 붙었다 떨어지는 떨림. 음높이가 살짝 흔들리는 톱니 소리 세 줄에 거친 숨을 섞는다
  N.squeal=loop(buf(3,(d,n,sr)=>{const ph=[0,0,0];for(let i=0;i<n;i++){const t=i/n*6.283,w=1+.035*Math.sin(t*7)+.022*Math.sin(t*19+1)+.014*Math.sin(t*41+2);let v=0;[[620,1],[934,.55],[1255,.38]].forEach(([hz,a],k)=>{ph[k]=(ph[k]+hz*w*(1+k*.004*Math.sin(t*(11+k*6)))/sr)%1;v+=a*(ph[k]*2-1);});d[i]=v*(.72+.28*Math.sin(t*23+Math.sin(t*5)*2))+(Math.random()*2-1)*.5;}const m=Math.floor(sr*.06);for(let i=0;i<m;i++)d[i]=d[i]*(i/m)+d[n-m+i]*(1-i/m);}),'bandpass',1050,.75);N.squeal.s.loopEnd=2.94;
  N.scrape=loop(nb,'bandpass',620,.8);
  // 가까운 상대 차
  N.pan=ac.createStereoPanner?ac.createStereoPanner():ac.createGain();N.pan.connect(N.run);const rs=ac.createBufferSource(),rl=f('lowpass',900,.6);N.rg=ac.createGain();N.rg.gain.value=0;rs.buffer=engineBuf(ENGINES.four,95);rs.loop=true;N.rl=rl;rs.connect(rl).connect(N.rg).connect(N.pan);rs.start();N.rs=rs;
  // 부스트: 가스가 새어 들어가는 높은 바람과, 불이 붙어 으르렁거리며 타는 소리. 타는 소리는 낮은 잡음을 불규칙하게 떨리게 하고 작은 튐을 섞어 계산한다(녹음 없음)
  N.gas=loop(nb,'highpass',3200,.9);N.burn=loop(buf(2.7,(d,n,sr)=>{let a=0,b=0,w=0,go=0;for(let i=0;i<n;i++){const r=Math.random()*2-1;a+=(r-a)*.19;b+=(a-b)*.07;if(i%Math.floor(sr/46)===0)go=.45+Math.random()*.75;w+=(go-w)*.004;d[i]=(a*.75+b*2.6)*w;}for(let k=0;k<210;k++){const at=Math.floor(Math.random()*n),v=.1+Math.random()**3*.38,l=Math.floor(sr*(.002+Math.random()*.006));for(let i=0;i<l;i++)d[(at+i)%n]+=v*Math.exp(-i/l*5)*(Math.random()*2-1);}const m=Math.floor(sr*.08);for(let i=0;i<m;i++)d[i]=d[i]*(i/m)+d[n-m+i]*(1-i/m);}),'lowpass',1900,.5);N.burn.s.loopEnd=2.62;
  // 제트 엔진: 낮게 우르릉거리는 바람과 가늘게 떨리는 높은 바람
  N.jet=loop(nb,'lowpass',420,.5);N.jetHi=loop(nb,'bandpass',2300,3.2);N.sea=loop(nb,'lowpass',520,.4);}
 // 바뀐 것이 없으면 다시 맡기지 않는다. 귀로 알 수 없는 0.2% 안쪽은 건너뛰고, 그래도 0.4초에 한 번은 새로 맡긴다
 const last=new WeakMap();
 const set=(p,v,t=.06)=>{if(!Number.isFinite(v))return;const now=ac.currentTime,w=last.get(p);if(w&&now-w[1]<.4&&now>=w[1]&&Math.abs(v-w[0])<=Math.abs(w[0])*.002)return;if(w){w[0]=v;w[1]=now;}else last.set(p,[v,now]);p.setTargetAtTime(v,now,t);};
 const amp=(k,v,t)=>{if(!N[k]){if(!(v>0))return;N[k]=N.need[k]();}set(N[k].g.gain,v,t);};
 const WANT={alley:['bug'],grand:['rain','rain2'],meadow:['bug','grass'],store:['snow','grass'],jeju:['snow','sand']};let placed='';
 const note=n=>440*2**((n-69)/12);let chimeAt=0;
 function hit2(at,hz,vol,len){const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+at;o.type='triangle';o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*.45,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.004);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(N.shot);o.start(t);o.stop(t+len+.02);}
 // 새: 짧게 미끄러지는 두세 마디. 부를 때마다 높이와 가락이 다르다
 function chirp(vol){const f=2400+Math.random()*1500,n=2+Math.floor(Math.random()*3),up=Math.random()<.5;for(let i=0;i<n;i++){const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*(.11+Math.random()*.05);o.frequency.setValueAtTime(f*(up?.86:1.16),t);o.frequency.exponentialRampToValueAtTime(f*(up?1.18:.9),t+.07);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0006,t+.1);o.connect(g).connect(N.shot);o.start(t);o.stop(t+.12);}}
 // 터널과 지하차도에서만 켜는 울림. 밖에서는 선을 빼 두어 계산하지 않는다
 function reverb(want){if(want===echo||!ac.createConvolver)return;echo=want;if(!room){const ir=buf(.85,(d,n,sr)=>{let y=0;for(let i=0;i<n;i++){y+=((Math.random()*2-1)-y)*.34;d[i]=y*Math.exp(-i/sr*5.2)*(i<sr*.012?i/(sr*.012):1);}});room=ac.createConvolver();room.buffer=ir;room.g=ac.createGain();room.g.gain.value=.34;room.connect(room.g).connect(fx);}for(const n of [N.run,N.shot])want?n.connect(room):n.disconnect(room);}
 // 안내음이 나오는 동안 달리는 소리와 음악이 비켜 준다
 function aside(sec,run=.45,tune=.3){const t=ac.currentTime;if(t+sec<lowered)return;lowered=t+sec;for(const [p,v] of [[N.run.gain,run],[talkG.gain,tune]]){p.cancelScheduledValues?.(t);p.setTargetAtTime(v,t,.05);p.setTargetAtTime(1,t+sec,.3);}}
 // 음악만 잠깐 숨을 멈췄다가 터진다: 부스트에 불이 붙을 때와 결승선을 넘을 때
 function breath(sec){const t=ac.currentTime,p=talkG.gain;if(t<lowered)return;p.cancelScheduledValues?.(t);p.setTargetAtTime(.04,t,.012);p.setTargetAtTime(1.12,t+sec,.012);p.setTargetAtTime(1,t+sec+.5,.5);}
 // 차고에서는 차고 음악을, 달리면 달리는 음악을 튼다. 곡은 선생님이 고르신 Hot Pursuit이다(tunes.js의 song)
 function garage(q){const want=q&&music&&!playing;if(want===!!lounge)return;if(!want){lounge.stop();lounge=null;}else if(root.RallyTunes)lounge=root.RallyTunes.song(ac,mus);}
 // 짧은 잡음 한 번: 변속, 배기 펑, 바퀴가 미끄러지기 시작하는 순간
 function puff(type,hz,vol,len,q=1){const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime;s.buffer=N.nb;b.type=type;b.frequency.value=hz;b.Q.value=q;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(b).connect(g).connect(N.shot);s.start(t,Math.random());s.stop(t+len+.02);}
 // 가스에 불이 붙는 순간의 '퍽'. 짧게 여러 번 누르면 점점 작아져 겹쳐 커지지 않는다
 function ignite(v){v*=LOUD;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.frequency.setValueAtTime(128,t);o.frequency.exponentialRampToValueAtTime(44,t+.24);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.38*v,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+.32);o.connect(g).connect(N.shot);o.start(t);o.stop(t+.34);puff('lowpass',760,.34*v,.26,.6);puff('bandpass',1700,.13*v,.1,.7);}
 function burn(c,quiet,v){const now=ac.currentTime,on=!quiet&&c.boosting,small=c.kick>0?.62:1;if(on&&!gasOn)gasAt=now;gasOn=on;const age=now-gasAt;
  if(on&&!lit&&age>=.1){lit=true;if(now-litAt>6)breath(.24);ignite(small*(.3+.7*Math.min(1,(now-litAt)/1.6)));litAt=now;}if(!on&&lit){lit=false;if(!quiet)puff('highpass',3600,.06*LOUD,.2);}
  set(N.gas.g.gain,on?(lit?.05:.2)*small*LOUD:0,on?(lit?.06:.014):.05);set(N.gas.b.frequency,on&&!lit?3000+age*32000:4600,.03);set(N.burn.g.gain,lit?(now-litAt<.28?.62:.44)*small*LOUD:0,lit?.03:.08);set(N.burn.s.playbackRate,.86+v*.24,.1);set(N.burn.b.frequency,1500+v*900,.1);}
 function drive(c,throttle,crowd,quiet,{wet=false,near=null,nd=99,cam=null,course='',zone=''}={}){if(!ac)return;const now=ac.currentTime;engine(c.spec);const E=N.E;
  let rpm=c.rpm,gas=throttle,k=quiet?0:1;const show=quiet&&revT>now;if(show){const u=Math.max(0,1-(revT-now)/1.5);rpm=.12+.75*Math.max(0,Math.sin(Math.min(1,u*1.15)*Math.PI))**1.4;gas=u<.45?1:0;k=.8*Math.min(1,(1-u)*5);}
  // 변속: 기어가 오르는 순간 힘이 잠깐 끊기고 회전이 떨어진다
  if(!quiet){if(c.gear>gear&&gear>0&&throttle&&E.cyl){cut=now+.085;puff('lowpass',300,.2,.09);if(c.boosting||E===ENGINES.v8)puff('bandpass',900,.16,.06);}gear=c.gear;if(was&&!throttle&&rpm>.55)pop=now+.5;was=throttle;if(pop>now&&E.cyl&&Math.random()<.13*(E.pop??1))puff('bandpass',420+Math.random()*900,.12+Math.random()*.15,.05,1.4);}
  // 미끄러지면 바퀴가 헛돌아 회전이 조금 오른다
  const v=Math.min(1,Math.abs(c.speed)/45),fly=c.air>.09?0:1,slide=fly&&v>.16?Math.max(0,Math.min(1,(Math.abs(c.slip)-.12)/.36)):0;inten+=((quiet?0:Math.min(1,.24+v*.6+(c.boosting?.4:0)))-inten)*.03;garage(quiet);if(!E.cyl&&!show)rpm=.12+v*.8;rpm=Math.min(1.08,rpm+slide*.12+(fly?0:.15)+(c.boosting?.05:0));
  /* 터보: 밟고 있으면 바람이 차오르고, 꽉 찼을 때 발을 떼면 한 번 '치익' 빠진다. 버스는 멈춰 설 때 바람 브레이크가 샌다 */
  if(E.turbo){const want=!quiet&&throttle&&cut<=now?Math.max(0,Math.min(1,(rpm-.3)/.5)):show?gas*rpm:0;if(!throttle&&spool>.55&&!quiet&&now>hiss){hiss=now+.7;puff('bandpass',3600,.20*E.turbo*spool,.24,.7);if(E.turbo>.7)for(let i=0;i<4;i++)tone(900-i*110,.03,.035*spool,'triangle',.03+i*.035);}spool+=(want-spool)*(want>spool?.045:.16);N.turbo&&set(N.turbo.b.frequency,1900+spool*2600,.05);set(N.turboS.o.frequency,2300+spool*3100,.05);}
  else spool=0;amp('turbo',k*(E.turbo||0)*spool*spool*.20,.05);set(N.turboS.g.gain,k*(E.turbo||0)*spool**3*.011,.05);
  if(E.air&&!quiet&&c.braking&&Math.abs(c.speed)<16&&now>hiss){hiss=now+3.5;puff('highpass',2400,.16,.5,.6);}
  const hz=E.lo+(E.hi-E.lo)*Math.max(0,(rpm-.12)/.88),load=gas*(cut>now?.15:1),lag=cut>now?.02:.045,hi=Math.max(0,Math.min(1,(rpm-.3)/.4));
  for(const [i,o] of N.src.entries()){set(o.s.playbackRate,hz/o.r,lag);set(o.g.gain,i?Math.sin(hi*1.57):Math.cos(hi*1.57)*.95,.05);}
  set(N.valve.frequency,(380+rpm*1500+load*(1500+rpm*2600))*(E.deep?.62:1),.05);set(N.eng.gain,k*E.vol*(.085+rpm*.03+load*(.1+rpm*.04)),.035);
  set(N.sub.o.frequency,hz/2,lag);set(N.sub.g.gain,E.cyl?(.28+load*.2)*(E.deep?1.5:1):0);
  const w=E.cyl?hz*(E===ENGINES.diesel?9:7.3):hz*2.1;set(N.whine.o.frequency,w,.05);set(N.whine.g.gain,k*E.whine*(E.cyl?.03+load*rpm*.3:(.035+load*.06+v*.03)*(1-.45*v)),.08);set(N.whine2.o.frequency,w*1.502,.05);set(N.whine2.g.gain,E.cyl?0:k*(.01+load*.022)*Math.min(1,v*3+.2),.08);
  // 전기차: 모터가 도는 굵은 결. 밟으면 밝아지고, 떼면 전기를 되담는 낮은 울음으로 바뀐다
  const sing=E.cyl?0:k*E.sing*(.05+load*.10+v*.03)*(throttle||show?1:.62);set(N.sing.o.frequency,hz*.5,.05);set(N.sing2.o.frequency,hz*(throttle?.753:.66),.08);set(N.sing.g.gain,sing,.07);set(N.sing2.g.gain,sing*.7,.09);amp('clat',k*(E.clat||0)*(.05+.05*load)*(1-.45*rpm),.06);N.clat&&set(N.clat.s.playbackRate,Math.max(.3,hz/40),.05);
  set(N.intake.b.frequency,420+hz*4.5);set(N.intake.g.gain,k*load*(E.cyl?.02+rpm*.055:0));
  // 노면: 구르는 소리, 포장길의 쉬익, 바람, 자갈, 벽돌
  if(course&&course!==placed){placed=course;for(const k of ['gust','murmur',...WANT[course]||[]])N[k]=N[k]||N.need[k]();}
  const loose=c.surface==='dirt'||c.surface==='grass'||c.surface==='sand',roll=quiet?0:fly*v,wetK=wet&&fly&&v>.05?1:0,rainy=!quiet&&course==='grand'&&RAIN.test(zone),snow=loose&&SNOW.test(zone),sand=c.surface==='sand'||c.surface==='dirt'&&SAND.test(zone),soil=course==='meadow'||course==='store'||SOFT.test(zone),W=PLACE[course]||{wind:[1,1]},A=quiet?0:1;
  set(N.road.g.gain,roll*(snow?.2:loose?.3:.27));set(N.road.b.frequency,220+v*(snow?260:loose?520:460));set(N.hiss.g.gain,roll*v*(loose?.012:rainy?.12:.062));set(N.hiss.b.frequency,rainy?3600:2600);set(N.wind.g.gain,A*(.01+v*v*.15)*W.wind[0]*(.86+.14*Math.sin(now*2.3)*Math.sin(now*.9+1)),.15);set(N.wind.b.frequency,(300+v*760)*W.wind[1]);
  set(N.gravel.g.gain,wetK||snow||sand?0:(c.surface==='dirt'?roll*(soil?.11:.25)*(1+slide*.8):0));set(N.gravel.s.playbackRate,(.9+v*.22)*(soil?.72:1));amp('grass',roll*(c.surface==='grass'&&!snow?.11:soil&&loose?.045:0)*(.7+.3*Math.sin(now*17)));amp('snow',snow?roll*(.32+slide*.26):0);N.snow&&set(N.snow.s.playbackRate,.75+v*.5);amp('sand',sand&&!wetK?roll*(.26+slide*.24):0);N.sand&&set(N.sand.s.playbackRate,.8+v*.4);
  set(N.brick.g.gain,roll*(c.surface==='brick'?.36:c.surface==='cement'?.13:c.surface==='road'?.05:0));set(N.brick.s.playbackRate,Math.max(.1,Math.abs(c.speed)/(c.surface==='brick'?16:34)));set(N.water.g.gain,A*wetK*(.12+v*.25),.05);
  // 다리 이음매를 넘는 '덜컹'. 앞바퀴와 뒷바퀴가 차례로 넘는다
  if(!quiet&&fly&&JOINT.test(zone)){joint+=Math.abs(c.speed)/60;if(joint>14){joint=0;const gap=Math.min(.16,2.7/Math.max(6,Math.abs(c.speed)));for(const d of [0,gap])hit2(d,210,.20+v*.16,.07);}}
  // 둘레: 코스마다 부는 바람, 사람들, 비, 풀벌레, 냉장고
  const in1=ECHO.test(zone),out=in1?.15:1,g=W.gust||[0,500],blow=.5+.5*Math.sin(now*.43)*Math.sin(now*.19+2);amp('gust',A*out*g[0]*(snow?1.5:1)*(.35+1.3*blow*blow),.3);N.gust&&set(N.gust.b.frequency,g[1]*(.72+.62*blow),.3);amp('murmur',A*(W.murmur||0)*crowd*.10*(.7+.3*Math.sin(now*3.1)*Math.sin(now*1.7)),.2);amp('rain',rainy?.17:0,.3);amp('rain2',rainy?.05:0,.3);amp('bug',A*out*(W.bug||0)*.022*(1-.75*v),.4);
  set(N.hum.o.frequency,240);set(N.hum2.o.frequency,361);set(N.hum.g.gain,A*(W.hum||0)*.012,.4);set(N.hum2.g.gain,A*(W.hum||0)*.006,.4);if(W.chime&&A&&now>chimeAt){chimeAt=now+3+Math.random()*5;const s0=[81,84,86,88,93];for(let i=0;i<3;i++)tone(note(s0[Math.floor(Math.random()*5)]),1.3,.022,'sine',i*.19);}if(W.bird&&A&&!in1&&now>bird){bird=now+(3.5+Math.random()*5)/W.bird;chirp(.026);}
  reverb(in1&&!quiet);
  // 드리프트: 포장길은 고무 비명, 흙길은 긁히는 소리. 깊고 빠를수록 크고 높다
  const hard=slide*(wetK?0:1),low=E.deep?.7:1;if(!quiet&&hard>.25&&slid<=.25)loose?puff('bandpass',700*low,.24*low,.22):puff('bandpass',1500*low,.2*low,.14,E.deep?1.5:3);slid=quiet?0:hard;
  set(N.squeal.g.gain,k*(loose||snow?0:hard**1.3*(.19+v*.15))+(quiet||loose||!c.braking||v<.3?0:.035),.05);set(N.squeal.s.playbackRate,(.82+v*.2+hard*.14-(c.surface==='brick'||c.surface==='cement'?.12:0))*low,E.deep?.14:.08);set(N.squeal.b.frequency,(900+hard*420+v*200)*(E.deep?.55:1));set(N.scrape.g.gain,k*hard*(snow?.16:loose?.34:.08));set(N.scrape.b.frequency,(loose?480+v*420:1500)*low);
  set(N.crowd.g.gain,quiet?0:crowd<.9?crowd*.035:.17*(.75+.25*Math.sin(now*2.7)*Math.sin(now*1.1+1)),.3);if(SOUND)burn(c,quiet,v);set(N.boost.g.gain,quiet?0:c.boosting?SOUND?.07*LOUD:.2:0,c.boosting?.05:.16);set(N.boost.b.frequency,c.boosting?2500:700,.35);
  if(near&&!quiet){const e=cam?cam.matrixWorld.elements:null,x=near.x-c.x,z=near.z-c.z;set(N.rs.playbackRate,.5+near.rpm*1.25);set(N.rg.gain,.2*Math.max(0,1-nd/26)**1.5);set(N.rl.frequency,900+900*Math.max(0,1-nd/14));if(N.pan.pan&&e)set(N.pan.pan,Math.max(-.8,Math.min(.8,(x*e[0]+z*e[2])/Math.max(4,nd))));}else set(N.rg.gain,0);}
 // 가까이 지나가는 비행기. v 크기 0~1, p 높이(다가오면 1보다 크고 멀어지면 작다)
 function jet(v=0,p=1){if(!ac)return;set(N.jet.g.gain,v*.95,.12);set(N.jet.b.frequency,(240+v*620)*p,.12);set(N.jetHi.g.gain,v*v*.2,.12);set(N.jetHi.b.frequency,2300*p,.12);}
 // 자연의 소리: 밀려왔다 물러가는 낮은 파도와, 숲에서 이따금 우는 새. 엔진 소리보다 훨씬 작다
 let bird=0;function air(sea=0,wood=0){if(!ac)return;const t=ac.currentTime;set(N.sea.g.gain,sea*(.075+.055*Math.sin(t*.75))+wood*.03,.3);set(N.sea.b.frequency,420+240*Math.sin(t*.75),.3);if(wood>.6&&t>bird){bird=t+1.8+Math.random()*3;const f=2700+Math.random()*1300;for(let i=0;i<3;i++)tone(f*(1+i*.07),.09,.028,'sine',i*.13);}}
 // 안내방송: 딩동댕동 뒤에 기기에 들어 있는 한국어 목소리로 읽는다. 문장을 밖으로 보내는 목소리는 쓰지 않으며, 없으면 차임과 자막만 나온다
 let talk=0;const hush=()=>{clearTimeout(talk);if(root.speechSynthesis)root.speechSynthesis.cancel();};
 // 매점 소리: 문에 달린 종 '딸랑딸랑', 계산대 '삑'
 function ring(kind){if(!ac)return;if(kind==='beep')tone(1980,.13,.12,'square');else [0,.13,.34,.47].forEach((at,i)=>{for(const [f,v] of [[2093,.13],[3322,.07],[5270,.035]])tone(f*(i%2?1.12:1),.5,v*(i>1?.7:1),'sine',at);});}
 // calm: 차임 없이 말만 한다
 function announce(text,calm){if(!ac||!on)return;hush();aside(calm?2.6:4.2);if(!calm)[76,72,67,60].forEach((n,i)=>{tone(hz(n),1.1,.2,'sine',i*.34);tone(hz(n+12),.7,.07,'sine',i*.34);tone(hz(n+19),.35,.02,'sine',i*.34);});const S=root.speechSynthesis;if(!S)return;
  talk=setTimeout(()=>{const v=S.getVoices().find(v=>/^ko/i.test(v.lang)&&v.localService);if(!v||!on)return;const u=new root.SpeechSynthesisUtterance(text);u.voice=v;u.lang=v.lang;u.rate=1.05;u.pitch=1.1;u.volume=1;S.speak(u);},calm?700:1500);}
 // 차고에서 차를 고르면 그 차의 엔진을 한 번 울린다
 function rev(spec){if(!ac)return;engine(spec);revT=ac.currentTime+1.5;}
 function tone(f,len,vol=.2,type='triangle',at=0,dst){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+at;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0008,t+len);o.connect(g).connect(dst||N.shot);o.start(t);o.stop(t+len+.02);}
 function thud(v){if(!ac)return;const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime;s.buffer=N.nb;b.type='lowpass';b.frequency.value=420;g.gain.setValueAtTime(Math.min(.9,v*.07),t);g.gain.exponentialRampToValueAtTime(.001,t+.24);s.connect(b).connect(g).connect(N.shot);s.start(t,Math.random());s.stop(t+.26);if(v>5)puff('bandpass',880,Math.min(.22,v*.016),.09,.8);}
 // 재질대로 부딪히는 소리. 쇠는 여러 높이가 섞인 '챙', 나무는 마른 '딱'과 잔조각, 돌은 둔한 '턱'과 자갈, 눈과 꽃 담장은 '푹'. 한 번에 몰려도 커지지 않게 사이를 둔다
 let crashAt=-9;function crash(name,v,rub){if(!ac)return;const t=ac.currentTime;if(t-crashAt<(rub?.2:.07))return;crashAt=t;const k=rub?.16:Math.min(1.3,.3+v*.07);
  if(name==='metal'){for(const [f,a,l] of [[523,.10,.2],[1187,.085,.26],[1913,.06,.2],[2870,.04,.14]])tone(f*(.94+Math.random()*.12),l*(.6+k*.7),a*k,'triangle',Math.random()*.012);puff('bandpass',2600,.26*k,.09,.7);if(k>.5)puff('highpass',5200,.05*k,.24);}
  else if(name==='wood'||name==='plastic'){const h=name==='wood'?1:1.9;tone(196*h,.09,.26*k,'sine');tone(431*h,.06,.14*k,'triangle');puff('bandpass',1150*h,.34*k,.06,1.6);[.06,.11,.17].forEach((a,i)=>tone((620+Math.random()*420)*h,.035,.05*k/(i+1),'triangle',a));}
  else if(name==='stone'||name==='brick'||name==='ice'){const h=name==='ice'?2.4:1;puff('lowpass',520*h,.42*k,.13);puff('bandpass',1700*h,.2*k,.07,.8);[.05,.09,.14,.21].forEach((a,i)=>tone((900+Math.random()*900)*h,.022,.045*k/(1+i*.5),'triangle',a));}
  else if(name==='rubber'||name==='jelly'){tone(92,.16,.34*k,'sine');puff('lowpass',380,.3*k,.14);}
  else{puff('lowpass',name==='leaf'?1500:760,.3*k,.2,.5);if(name==='leaf')puff('highpass',3400,.07*k,.16);}}
 // 라바콘·안전판·드럼을 치는 소리: 낮고 무른 '통'
 function knock(kind,v){if(!ac)return;const k=Math.min(1.2,.38+v*.026);puff('lowpass',kind==='board'?620:kind==='drum'?300:420,.34*k,.12);tone(kind==='board'?165:kind==='drum'?92:128,.16,.3*k,'sine');}
 // 음악: 16마디 구조. 밝은 학교 응원가 느낌의 자작 진행. 속도와 부스트에 따라 레이어가 얹히는 적응형 음악 (Muse, 2027-01-01)
 // 코드 8마디(Am F C G Am F Dm G)를 두 번 돌리고, 멜로디는 A/B 두 프레이즈를 번갈아 쓴다.
 // inten(0~1)은 drive()가 속도와 부스트로 갱신한다. 낮으면 패드와 베이스만, 높으면 하이햇·아르페지오·옥타브 멜로디가 얹힌다.
 // 출발 직후 한 마디는 비워 두었다가 터뜨리는 뮤직 드롭. (문턱과 드롭 길이, 크기는 2027-01-02에 클로드가 맞춤. 곡은 그대로)
 const CH=[[57,60,64,69],[53,57,60,65],[48,55,60,64],[55,59,62,67],[57,60,64,69],[53,57,60,65],[50,57,62,65],[55,59,62,67]],
 LEAD_A=[76,0,74,72,0,69,72,0,72,0,69,67,0,65,69,0,67,0,72,74,0,76,79,0,74,0,71,74,0,79,0,0],
 LEAD_B=[81,0,79,76,0,74,76,0,77,0,74,72,0,74,77,0,76,0,74,72,0,71,74,0,72,0,74,76,79,0,76,0],
 hz=n=>440*2**((n-69)/12);
 function hit(at,type,f,vol,len){const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=N.nb;b.type=type;b.frequency.value=f;g.gain.setValueAtTime(vol,at);g.gain.exponentialRampToValueAtTime(.001,at+len);s.connect(b).connect(g).connect(mus);s.start(at,Math.random());s.stop(at+len+.01);}
 function beat(){const S=60/138/4;while(next<ac.currentTime+.25){const at=next-ac.currentTime,i=step%256,bar=(i>>4)%8,q=i%16,ch=CH[bar],drop=step<16*dropBars,hot=inten>.52,mid=inten>.22;
   if(q%4===0&&(!drop||q===0)){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(150,next);o.frequency.exponentialRampToValueAtTime(44,next+.12);g.gain.setValueAtTime(drop?.5:.8,next);g.gain.exponentialRampToValueAtTime(.001,next+.2);o.connect(g).connect(mus);o.start(next);o.stop(next+.22);}
   if(!drop&&(q===4||q===12))hit(next,'bandpass',1900,.55,.14);
   if(!drop&&mid&&q%2===0)hit(next,'highpass',7500,q%4===2?.2:.09,.045);
   if(!drop&&hot&&q%2===1)hit(next,'highpass',9000,.06,.03);
   if([0,3,6,8,11,14].includes(q)&&(!drop||q===0||q===8))tone(hz(ch[0]-12),.17,.42,'sawtooth',at,N.bass||(N.bass=(()=>{const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=480;f.connect(mus);return f;})()));
   if(q%4===2)for(const n of ch.slice(1))tone(hz(n),.13,.12,'square',at,N.pad||(N.pad=(()=>{const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=1700;f.connect(mus);return f;})()));
   if(!drop&&hot){const arp=ch[1+(q%3)]+12;tone(hz(arp),.09,.07,'triangle',at,mus);}
   const lead=(i>>6)%2?LEAD_B:LEAD_A,l=lead[(step>>1)%32];
   if(step%2===0&&l&&(!drop||q%8===0)){tone(hz(l),.24,.2,'triangle',at,mus);if(hot&&!drop)tone(hz(l+12),.18,.06,'sine',at,mus);}
   next+=S;step++;}}
 // 코스마다 정한 곡을 튼다(tunes.js의 FILES). 곡을 못 받으면 여기서 만드는 음악(beat)이 대신한다
 function synth(){step=0;dropBars=1;next=ac.currentTime+.05;clearInterval(timer);timer=setInterval(beat,70);return {stop(){clearInterval(timer);}};}
 function play(v,id=where){playing=v;where=id;if(v&&lounge){lounge.stop();lounge=null;}ride?.stop();ride=null;if(v&&ac&&music)ride=root.RallyTunes?root.RallyTunes.song(ac,mus,id,synth):synth();}
 return {start,drive,jet,air,announce,ring,hush,rev,thud,knock,crash,// 출발 신호: 셋, 둘, 하나는 낮고 짧게, 출발은 화음으로 길게
  beep(last){if(!ac)return;if(last){aside(.5,.6,.6);for(const [n,v] of [[72,.17],[76,.12],[79,.12],[84,.16]]){tone(hz(n),.75,v,'square');tone(hz(n)*1.004,.75,v*.5,'sawtooth');}puff('highpass',4200,.12,.35);}else{aside(.18,.7,.7);tone(523,.2,.2,'square');tone(1046,.16,.13,'triangle');hit2(0,262,.24,.1);puff('bandpass',2600,.10,.03,1.2);}},
  // 순위가 오르면 또랑또랑 두 음, 내리면 낮고 부드러운 두 음
  place(up){if(!ac)return;const t=ac.currentTime;if(t-placeAt<1.4)return;placeAt=t;aside(.35,.72,.8);for(const [i,n] of (up?[79,86]:[69,64]).entries()){tone(hz(n),up?.34:.26,up?.19:.13,'triangle',i*.1);tone(hz(n+12),up?.24:.16,up?.08:.03,'sine',i*.1);}},
  // 마지막 바퀴를 알리는 종
  lap(last){if(!ac)return;aside(.9,.6,.55);(last?[79,79,84]:[76,79]).forEach((n,i)=>{tone(hz(n),.7,.2,'triangle',i*.15);tone(hz(n)*2.76,.4,.05,'sine',i*.15);});},
  fanfare(short){if(ac)breath(.42);const seq=short?[67,72,76,79]:[60,64,67,72,76,79,84];seq.forEach((n,i)=>tone(hz(n+12),.6,.22,'triangle',i*.11));if(!short){[72,76,79].forEach(n=>tone(hz(n),1.4,.12,'triangle',.77,mus));for(let i=0;i<14;i++)hit(ac.currentTime+.77+Math.random()*.9,'highpass',7000+Math.random()*4000,.08,.18);}},click(){tone(660,.06,.1,'triangle');},play,suspend(){hush();if(ac)ac.suspend();},resume(){if(ac)ac.resume();},
  set sound(v){on=v;if(!v)hush();if(ac)set(fx.gain,v?.8:0);},set music(v){music=v;if(ac){set(mus.gain,v?MUS:0);play(playing);}}};
}
root.RallyAudio={make,ENGINES,VOICE,PLACE};
})(globalThis);
