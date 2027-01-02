/* 엔진, 노면, 미끄럼, 충돌, 환호와 달릴 때의 짧은 배경 음악. 녹음 없이 모두 계산해서 만든다.
   차고의 배경 음악만 파일이다(music/cheery-monday.mp3, 출처는 credits.js).
   차마다 다른 엔진 고리와 길바닥 고리는 motor.js가 만들고, 여기서는 밟는 힘과 빠르기에 맞춰 섞는다. */
(function(root){
'use strict';
const MO=root.NamsanMotor,ENGINES=MO.ENGINES;
function make(){
 let ac,master,fx,mus,N={},on=true,music=true,timer=0,next=0,step=0,playing=false,kind='',gear=1,inten=0,dropBars=0,cut=0,revT=0,revWant=false,was=0,pop=0,popAt=0,slid=0,load=0,spool=0,held=0,last=0,rival='',lit=false,litAt=-9,gasAt=0,gasOn=false;const SOUND=root.RallyBoost?root.RallyBoost.ON.sound:0,LOUD=root.RallyBoost?root.RallyBoost.POWER.sound**1.66:1; // 귀로 느끼는 크기를 소리 값으로 바꾼다
 const buf=(sec,f)=>{const n=Math.floor(ac.sampleRate*sec),b=ac.createBuffer(1,n,ac.sampleRate);f(b.getChannelData(0),n,ac.sampleRate);let m=0;const d=b.getChannelData(0);for(let i=0;i<n;i++)m=Math.max(m,Math.abs(d[i]));for(let i=0;i<n;i++)d[i]/=m||1;return b;};
 // 고리는 한 화면에 하나씩만 만들어, 차를 바꿀 때 화면이 멈칫하지 않게 한다
 const wrap=(d,rate=MO.RATE)=>{const b=ac.createBuffer(1,d.length,rate);b.getChannelData(0).set(d);return b;},sets=new Map(),cook=[];
 function need(name,part){const E=ENGINES[name];if(E.ev)return {ok:true,on:[],off:[]};let S=sets.get(name);if(!S)sets.set(name,S={on:[],off:[],ask:new Set(),ok:false});const want=part==='far'?[['on',2]]:[['on',0],['on',2],['off',0],['on',3],['off',1],['on',1]];
  for(const [k,i] of want){const id=k+i;if(S.ask.has(id))continue;S.ask.add(id);const job=()=>{const o=MO.loop(E,(k==='on'?MO.ON:MO.OFF)[i],k==='on'?1:0,1+Object.keys(ENGINES).indexOf(name));S[k][i]={b:wrap(o.data),hz:o.hz};S.ok=S.on.filter(Boolean).length===4&&S.off.filter(Boolean).length===2;};job.name2=name;part==='far'?cook.push(job):cook.unshift(job);}
  return S;}
 const voice=(b,to)=>{const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;s.loop=true;g.gain.value=0;s.connect(g).connect(to);s.start(0,Math.random()*b.duration);return {s,g};};
 let wait='';
 function engine(name){if(!ENGINES[name])name='turbo4';if(kind!==name){kind=name;wait=name;const E=N.E=ENGINES[name],t=ac.currentTime;for(const o of N.src||[]){o.g.gain.setTargetAtTime(0,t,.03);o.s.stop(t+.25);}N.src=[];need(name);spool=load=0;
   set(N.body.frequency,E.ev?200:E.body[0],.02);set(N.body.gain,E.ev?0:E.body[1],.02);(E.ev?E.hum:[[1,0,'sine'],[1,0,'sine'],[1,0,'sine']]).forEach(([,,type],i)=>{N.hum[i].o.type=type;});}
  if(wait){const S=need(wait);if(S.ok){wait='';N.src=[...S.on.map(o=>({...voice(o.b,N.mix),hz:o.hz,on:1})),...S.off.map(o=>({...voice(o.b,N.mix),hz:o.hz,on:0}))];
    if(sets.size>12)for(const [k,v] of sets)if(k!==name&&v.ok){sets.delete(k);break;}}}
  if(revWant&&!wait){revWant=false;revT=ac.currentTime+1.7;}}
 function start(){if(ac){if(ac.state==='suspended')ac.resume();lounge();return;}const A=root.AudioContext||root.webkitAudioContext;if(!A)return;ac=new A();master=ac.createDynamicsCompressor();master.threshold.value=-16;master.ratio.value=5;/* 마지막에 한 번 둥글려, 부딪힘과 이음새가 겹쳐도 찢어지지 않게 한다 */{const e=ac.createWaveShaper(),v=new Float32Array(1025);for(let i=0;i<1025;i++){const x=(i/512-1),a=Math.abs(x);v[i]=Math.sign(x)*(a<.6?a:.6+.34*Math.tanh((a-.6)/.34));}e.curve=v;master.connect(e).connect(ac.destination);}fx=ac.createGain();mus=ac.createGain();fx.connect(master);mus.connect(master);fx.gain.value=on?.8:0;mus.gain.value=music?.34:0;
  const nb=N.nb=buf(2,(d,n)=>{for(let i=0;i<n;i++)d[i]=Math.random()*2-1;});
  // 엔진 줄: 두 고리 → 살짝 찌그러뜨림 → 밸브(가속하면 열림) → 배기관 울림
  const f=(type,hz,q=1,gain=0)=>{const b=ac.createBiquadFilter();b.type=type;b.frequency.value=hz;b.Q.value=q;b.gain.value=gain;return b;},ws=ac.createWaveShaper(),cv=new Float32Array(257);for(let i=0;i<257;i++)cv[i]=Math.tanh((i/128-1)*1.9);ws.curve=cv;
  N.mix=ac.createGain();N.valve=f('lowpass',900,.7);N.eng=ac.createGain();N.eng.gain.value=0;N.body=f('peaking',120,1.1,5);N.mix.connect(ws).connect(f('highpass',34)).connect(N.valve).connect(N.body).connect(N.eng).connect(fx);
  const osc=(type,dst,v=0)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;g.gain.value=v;o.connect(g).connect(dst);o.start();return {o,g};};N.hum=[0,1,2].map(()=>osc('sine',fx));N.whine=osc('sine',fx);
  // 바퀴와 길바닥은 한데 모아, 지하에서는 벽에 울리는 소리를 얹는다
  N.tire=ac.createGain();N.tire.gain.value=.95;N.tire.connect(fx);N.echo=ac.createGain();N.echo.gain.value=0;N.eng.connect(N.echo);N.tire.connect(N.echo);{const v=ac.createConvolver(),[L,Q]=MO.echo(ac.sampleRate),b=ac.createBuffer(2,L.length,ac.sampleRate);b.getChannelData(0).set(L);b.getChannelData(1).set(Q);v.normalize=false;v.buffer=b;N.echo.connect(v).connect(fx);}
  const loop=(b,type,hz,q,to=fx)=>{const s=ac.createBufferSource(),b2=f(type,hz,q),g=ac.createGain();s.buffer=b;s.loop=true;g.gain.value=0;s.connect(b2).connect(g).connect(to);s.start(0,Math.random());return {s,b:b2,g};};
  N.intake=loop(nb,'bandpass',700,.9);N.turbo=loop(nb,'bandpass',2400,5);N.fan=loop(nb,'bandpass',900,2.2);N.road=loop(nb,'lowpass',170,.5,N.tire);N.hiss=loop(nb,'bandpass',2600,.5,N.tire);N.wind=loop(nb,'bandpass',520,.7);N.crowd=loop(nb,'bandpass',900,.8);N.boost=loop(nb,'bandpass',1500,1.2);
  // 길바닥 고리: 아스팔트, 홈 판 콘크리트, 판 이음새, 흙, 마른 잎, 골목 시멘트, 드르륵 홈
  N.tone=f('lowpass',2400,.5);N.tone.connect(N.tire);N.tex={};for(const k of MO.KEYS)cook.push(()=>{const b=wrap(MO.MADE[k]());N.tex[k]=voice(b,k==='slab'||k==='rib'?N.tire:N.tone);});
  // 타이어 비명: 고무가 붙었다 떨어지는 떨림. 음높이가 살짝 흔들리는 톱니 소리 세 줄에 거친 숨을 섞는다
  N.squeal=loop(buf(3,(d,n,sr)=>{const ph=[0,0,0];for(let i=0;i<n;i++){const t=i/n*6.283,w=1+.035*Math.sin(t*7)+.022*Math.sin(t*19+1)+.014*Math.sin(t*41+2);let v=0;[[620,1],[934,.55],[1255,.38]].forEach(([hz,a],k)=>{ph[k]=(ph[k]+hz*w*(1+k*.004*Math.sin(t*(11+k*6)))/sr)%1;v+=a*(ph[k]*2-1);});d[i]=v*(.72+.28*Math.sin(t*23+Math.sin(t*5)*2))+(Math.random()*2-1)*.5;}const m=Math.floor(sr*.06);for(let i=0;i<m;i++)d[i]=d[i]*(i/m)+d[n-m+i]*(1-i/m);}),'bandpass',1050,.75);N.squeal.s.loopEnd=2.94;
  N.scrape=loop(nb,'bandpass',620,.8);
  // 가까운 상대 차: 그 차의 엔진 고리를 쓰고, 다가오면 높게 멀어지면 낮게 들린다
  N.pan=ac.createStereoPanner?ac.createStereoPanner():ac.createGain();N.pan.connect(fx);N.rl=f('lowpass',900,.6);N.rl.connect(N.pan);N.rt=loop(nb,'bandpass',900,.7,N.pan);
  // 부스트: 가스가 새어 들어가는 높은 바람과, 불이 붙어 으르렁거리며 타는 소리. 타는 소리는 낮은 잡음을 불규칙하게 떨리게 하고 작은 튐을 섞어 계산한다(녹음 없음)
  N.gas=loop(nb,'highpass',3200,.9);N.burn=loop(buf(2.7,(d,n,sr)=>{let a=0,b=0,w=0,go=0;for(let i=0;i<n;i++){const r=Math.random()*2-1;a+=(r-a)*.19;b+=(a-b)*.07;if(i%Math.floor(sr/46)===0)go=.45+Math.random()*.75;w+=(go-w)*.004;d[i]=(a*.75+b*2.6)*w;}for(let k=0;k<210;k++){const at=Math.floor(Math.random()*n),v=.1+Math.random()**3*.38,l=Math.floor(sr*(.002+Math.random()*.006));for(let i=0;i<l;i++)d[(at+i)%n]+=v*Math.exp(-i/l*5)*(Math.random()*2-1);}const m=Math.floor(sr*.08);for(let i=0;i<m;i++)d[i]=d[i]*(i/m)+d[n-m+i]*(1-i/m);}),'lowpass',1900,.5);N.burn.s.loopEnd=2.62;
  // 제트 엔진: 낮게 우르릉거리는 바람과 가늘게 떨리는 높은 바람
  N.jet=loop(nb,'lowpass',420,.5);N.jetHi=loop(nb,'bandpass',2300,3.2);N.sea=loop(nb,'lowpass',520,.4);}
 const set=(p,v,t=.06)=>{if(Number.isFinite(v))p.setTargetAtTime(v,ac.currentTime,t);};
 // 짧은 잡음 한 번: 변속, 배기 펑, 바퀴가 미끄러지기 시작하는 순간
 function puff(type,hz,vol,len,q=1){const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime;s.buffer=N.nb;b.type=type;b.frequency.value=hz;b.Q.value=q;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(b).connect(g).connect(fx);s.start(t,Math.random());s.stop(t+len+.02);}
 // 가스에 불이 붙는 순간의 '퍽'. 짧게 여러 번 누르면 점점 작아져 겹쳐 커지지 않는다
 function ignite(v){v*=LOUD;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.frequency.setValueAtTime(128,t);o.frequency.exponentialRampToValueAtTime(44,t+.24);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.38*v,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+.32);o.connect(g).connect(fx);o.start(t);o.stop(t+.34);puff('lowpass',760,.34*v,.26,.6);puff('bandpass',1700,.13*v,.1,.7);}
 function burn(c,quiet,v){const now=ac.currentTime,on=!quiet&&c.boosting,small=c.kick>0?.62:1;if(on&&!gasOn)gasAt=now;gasOn=on;const age=now-gasAt;
  if(on&&!lit&&age>=.1){lit=true;ignite(small*(.3+.7*Math.min(1,(now-litAt)/1.6)));litAt=now;}if(!on&&lit){lit=false;if(!quiet)puff('highpass',3600,.06*LOUD,.2);}
  set(N.gas.g.gain,on?(lit?.05:.2)*small*LOUD:0,on?(lit?.06:.014):.05);set(N.gas.b.frequency,on&&!lit?3000+age*32000:4600,.03);set(N.burn.g.gain,lit?(now-litAt<.28?.62:.44)*small*LOUD:0,lit?.03:.08);set(N.burn.s.playbackRate,.86+v*.24,.1);set(N.burn.b.frequency,1500+v*900,.1);}
 // 다리 이음새를 넘는 '덜컹': 앞바퀴 다음에 뒷바퀴
 function thunk(a,gap){const t=ac.currentTime;[[0,1],[gap,.8]].forEach(([at,k])=>{const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain(),o=ac.createOscillator(),h=ac.createGain(),q=t+at;s.buffer=N.nb;b.type='bandpass';b.frequency.value=680;b.Q.value=.7;g.gain.setValueAtTime(.34*a*k,q);g.gain.exponentialRampToValueAtTime(.001,q+.055);s.connect(b).connect(g).connect(N.tire);s.start(q,Math.random());s.stop(q+.07);
   o.frequency.setValueAtTime(96,q);o.frequency.exponentialRampToValueAtTime(58,q+.1);h.gain.setValueAtTime(0,t);h.gain.setValueAtTime(0,q);h.gain.linearRampToValueAtTime(.42*a*k,q+.006);h.gain.exponentialRampToValueAtTime(.001,q+.13);o.connect(h).connect(N.tire);o.start(q);o.stop(q+.15);});}
 // 옆으로 스쳐 지나는 다른 차의 '휙'
 function swish(side,v){if(!ac)return;const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime,p=ac.createStereoPanner?ac.createStereoPanner():null;s.buffer=N.nb;b.type='bandpass';b.Q.value=.6;b.frequency.setValueAtTime(1100,t);b.frequency.exponentialRampToValueAtTime(380,t+.34);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.min(.3,.006*v),t+.09);g.gain.exponentialRampToValueAtTime(.0008,t+.38);s.connect(b).connect(g);if(p){p.pan.value=side*.7;g.connect(p).connect(fx);}else g.connect(fx);s.start(t,Math.random());s.stop(t+.42);}
 function drive(c,throttle,crowd,quiet,{near=null,nd=99,cam=null,road='city',rib=0,joint=0,gust=0,trench=0}={}){if(!ac)return;const now=ac.currentTime,dt=Math.min(.1,Math.max(.001,now-last));last=now;if(cook.length)cook.shift()();engine(c.spec?.engine);const E=N.E;
  let rpm=c.rpm,gas=throttle,k=quiet?0:1;const show=quiet&&revT>now;if(show){const u=Math.max(0,1-(revT-now)/1.7);rpm=.12+.8*Math.max(0,Math.sin(Math.min(1,u*1.2)*Math.PI))**1.3;gas=u<.42?1:0;k=.85*Math.min(1,(1-u)*5)*Math.min(1,u*12);}
  // 변속: 기어가 오르는 순간 힘이 잠깐 끊기고 회전이 떨어진다. 끊기는 길이는 차마다 다르다
  if(!quiet){if(c.gear>gear&&gear>0&&throttle&&!E.ev){cut=now+E.shift;puff('lowpass',300,.16,.08);if(E.pops>.45)puff('bandpass',760,.2*E.pops,.07);if(E.turbo&&spool>.45&&!E.air)puff('bandpass',2300,.07*E.turbo[1],.2,.8);}gear=c.gear;
   if(was&&!throttle){if(rpm>.5)pop=now+.8;if(E.turbo&&spool>.5)puff('bandpass',E.air?3200:2500,.1*E.turbo[1],.26,.7);}was=throttle;
   if(pop>now&&E.pops&&now>popAt){popAt=now+.05+Math.random()*.16/E.pops;puff('bandpass',260+Math.random()*620,(.1+Math.random()*.2)*E.pops,.045,1.1);}
   // 버스는 브레이크를 놓을 때 바람을 뺀다
   if(E.air){if(c.braking)held+=dt;else{if(held>.35)puff('highpass',2600,.13,.42,.5);held=0;}}}
  const v=Math.min(1,Math.abs(c.speed)/45),fly=c.air>.09?0:1,slide=fly&&v>.16?Math.max(0,Math.min(1,(Math.abs(c.slip)-.12)/.36)):0;inten+=((quiet?0:Math.min(1,.2+v*.55+(c.boosting?.4:0)))-inten)*.03;
  rpm=Math.min(1.08,rpm+slide*.12+(fly?0:.15)+(c.boosting?.05:0));const want=gas*(cut>now?.06:1);load+=(want-load)*(1-Math.exp(-dt/(want>load?.05:.07)));spool+=(load*Math.min(1,rpm*1.25)-spool)*(1-Math.exp(-dt*(load>.5?1.9:4.5)));
  if(E.ev){const u=show?rpm*.8:v,f=E.base+E.span*(u**.9*.86+load*.1+(c.boosting?.08:0)),a=k*E.vol*(.02+load*.05+u*.022);E.hum.forEach(([m,g],i)=>{set(N.hum[i].o.frequency,f*m,.05);set(N.hum[i].g.gain,a*g*(i===2?.3+load:1),.07);});set(N.intake.b.frequency,E.hiss[0]*(.5+u*.6),.1);set(N.intake.g.gain,k*E.hiss[1]*(.25+u*.9+load*.5),.1);set(N.eng.gain,0,.04);set(N.turbo.g.gain,0);set(N.fan.g.gain,0);set(N.whine.g.gain,0);}
  else{const hz=MO.hzOf(E,rpm),lag=cut>now?.025:.04;
   // 회전에 가까운 두 고리를 섞고, 밟은 만큼 뗀 소리와 바꾼다
   for(const on of [1,0]){const G=N.src.filter(o=>o.on===on),x=Math.log(hz);G.forEach((o,i)=>{const at=q=>Math.log(G[q].hz);let w=1;if(i>0&&x<at(i))w=Math.max(0,(x-at(i-1))/(at(i)-at(i-1)));if(i<G.length-1&&x>at(i))w=Math.max(0,1-(x-at(i))/(at(i+1)-at(i)));set(o.g.gain,Math.sin(w*1.5708)*(on?Math.sqrt(load):Math.sqrt(1-load)*.6),.035);set(o.s.playbackRate,hz/o.hz,lag);});}
   set(N.valve.frequency,E.soft*(1.1+rpm*1.2+load*(.9+rpm*1.1)),.05);set(N.eng.gain,k*E.vol*(.06+rpm*.045+load*.08),.04);
   set(N.hum[0].g.gain,0);set(N.hum[1].g.gain,0);set(N.hum[2].g.gain,0);
   set(N.intake.b.frequency,300+hz*3.4);set(N.intake.g.gain,k*load*(.012+rpm*.034));
   const T=E.turbo;set(N.turbo.b.frequency,T?T[0]*(.75+spool*1.15):2000,.08);set(N.turbo.g.gain,T?k*T[1]*spool*spool*.15:0,.08);
   if(E.box){set(N.whine.o.frequency,150+v*520,.08);set(N.whine.g.gain,k*(.012+v*.03)*(c.braking?1.7:.6+load*.4),.1);}else{set(N.whine.o.frequency,T?T[0]*(1.1+spool*1.35):800,.08);set(N.whine.g.gain,T?k*T[1]*spool**2*.0075:0,.1);}
   set(N.fan.b.frequency,520+rpm*900);set(N.fan.g.gain,E.fan?k*E.fan*(.03+rpm*.12):0);}
  // 길바닥: 낮은 웅웅거림 위에 재료마다 다른 고리를 얹는다
  const off=c.surface==='grass',S=MO.ROADS[road]||MO.ROADS.city,loose=road==='dirt',roll=quiet?0:fly*v**.85;set(N.road.g.gain,roll*(.08+(S.hollow?.12:0)+(loose?.05:0)));set(N.road.b.frequency,110+v*150);set(N.hiss.g.gain,roll*v*S.hiss);set(N.hiss.b.frequency,2100+v*900);set(N.tone.frequency,(500+v*2300)*S.bright,.1);
  for(const q in N.tex){const o=N.tex[q];let g=(S.tex.find(e=>e[0]===q)||[0,0])[1]*roll,r=.72+v*.5;if(q==='slab'){r=Math.max(.32,Math.abs(c.speed)/50);g*=Math.min(1,v*2.2);}if(q==='rib'){r=Math.max(.4,Math.abs(c.speed)/27);g=roll*rib*.5;}if(q==='alley'&&off&&!loose)g=Math.max(g,roll*.34);set(o.g.gain,g,q==='rib'?.02:.09);set(o.s.playbackRate,r,.06);}
  if(joint&&!quiet&&fly&&v>.08)thunk(joint*Math.min(1,.45+v*.6),Math.min(.5,(c.spec?.long?5.2:2.7)/Math.max(4,Math.abs(c.speed))));
  set(N.echo.gain,quiet?0:S.echo?.55:trench*.14,S.echo?.05:.16);
  set(N.wind.g.gain,(quiet?0:v*v*.04+Math.min(1.8,Math.abs(gust))*.08),.15);set(N.wind.b.frequency,320+v*520+Math.abs(gust)*170*(1+.4*Math.sin(now*2.3)));
  // 드리프트: 포장길은 고무 비명, 흙길은 긁히는 소리. 깊고 빠를수록 크고 높다
  const low=.7;if(!quiet&&slide>.25&&slid<=.25)loose?puff('bandpass',500,.15,.22):puff('bandpass',1050,.105,.14,1.5);slid=quiet?0:slide;
  set(N.squeal.g.gain,k*(loose?0:slide**1.3*(.14+v*.12))+(quiet||loose||!c.braking||v<.3?0:.035),.05);set(N.squeal.s.playbackRate,(.82+v*.2+slide*.14-(road==='alley'||road==='concrete'?.1:0))*low,.14);set(N.squeal.b.frequency,(900+slide*420+v*200)*.55);set(N.scrape.g.gain,k*slide*(loose?.3:.07));set(N.scrape.b.frequency,(loose?480+v*420:1500)*low);
  set(N.crowd.g.gain,(quiet?0:crowd)*.14,.3);if(SOUND)burn(c,quiet,v);set(N.boost.g.gain,quiet?0:c.boosting?SOUND?.07*LOUD:.2:0,c.boosting?.05:.16);set(N.boost.b.frequency,c.boosting?2500:700,.35);
  const far=near&&!quiet,en=far?(ENGINES[near.spec?.engine]?near.spec.engine:'turbo4'):'';
  if(far&&en!==rival){const E2=ENGINES[en],S=need(en,'far'),o=S.on[2];if(N.rs){N.rs.g.gain.setTargetAtTime(0,now,.04);N.rs.s.stop(now+.3);N.rs=null;}if(E2.ev||o){rival=en;if(o){N.rs=voice(o.b,N.rl);N.rs.hz=o.hz;}}}
  if(far){const e=cam?cam.matrixWorld.elements:null,x=near.x-c.x,z=near.z-c.z,l=Math.max(1,nd),vr=((near.vx||0)-(c.vx||0))*x/l+((near.vz||0)-(c.vz||0))*z/l,dop=1-Math.max(-.16,Math.min(.16,vr/200)),g=Math.max(0,1-nd/28)**1.5;
   if(N.rs){set(N.rs.s.playbackRate,MO.hzOf(ENGINES[rival],near.rpm)/N.rs.hz*dop);set(N.rs.g.gain,.3*g);}set(N.rl.frequency,500+g*1300);set(N.rt.g.gain,.1*g*Math.min(1,Math.abs(near.speed||0)/40));set(N.rt.b.frequency,900*dop);if(N.pan.pan&&e)set(N.pan.pan,Math.max(-.8,Math.min(.8,(x*e[0]+z*e[2])/Math.max(4,nd))));}else{if(N.rs)set(N.rs.g.gain,0);set(N.rt.g.gain,0);}}
 // 가까이 지나가는 비행기. v 크기 0~1, p 높이(다가오면 1보다 크고 멀어지면 작다)
 function jet(v=0,p=1){if(!ac)return;set(N.jet.g.gain,v*.95,.12);set(N.jet.b.frequency,(240+v*620)*p,.12);set(N.jetHi.g.gain,v*v*.2,.12);set(N.jetHi.b.frequency,2300*p,.12);}
 // 자연의 소리: 밀려왔다 물러가는 낮은 파도와, 숲에서 이따금 우는 새. 엔진 소리보다 훨씬 작다
 let bird=0;function air(sea=0,wood=0){if(!ac)return;const t=ac.currentTime;set(N.sea.g.gain,sea*(.075+.055*Math.sin(t*.75))+wood*.03,.3);set(N.sea.b.frequency,420+240*Math.sin(t*.75),.3);if(wood>.6&&t>bird){bird=t+1.8+Math.random()*3;const f=2700+Math.random()*1300;for(let i=0;i<3;i++)tone(f*(1+i*.07),.09,.028,'sine',i*.13);}}
 // 안내방송: 딩동댕동 뒤에 기기에 들어 있는 한국어 목소리로 읽는다. 문장을 밖으로 보내는 목소리는 쓰지 않으며, 없으면 차임과 자막만 나온다
 let talk=0;const hush=()=>{clearTimeout(talk);if(root.speechSynthesis)root.speechSynthesis.cancel();};
 // 매점 소리: 문에 달린 종 '딸랑딸랑', 계산대 '삑'
 function ring(kind){if(!ac)return;if(kind==='beep')tone(1980,.13,.12,'square');else [0,.13,.34,.47].forEach((at,i)=>{for(const [f,v] of [[2093,.13],[3322,.07],[5270,.035]])tone(f*(i%2?1.12:1),.5,v*(i>1?.7:1),'sine',at);});}
 // calm: 차임 없이 말만 한다
 function announce(text,calm){if(!ac||!on)return;hush();if(mus&&music){const t0=ac.currentTime;mus.gain.cancelScheduledValues(t0);mus.gain.setTargetAtTime(.1,t0,.08);mus.gain.setTargetAtTime(.34,t0+2.6,.25);}if(!calm)[76,72,67,60].forEach((n,i)=>{tone(hz(n),1.1,.16,'sine',i*.34);tone(hz(n+12),.7,.04,'sine',i*.34);});const S=root.speechSynthesis;if(!S)return;
  talk=setTimeout(()=>{const v=S.getVoices().find(v=>/^ko/i.test(v.lang)&&v.localService);if(!v||!on)return;const u=new root.SpeechSynthesisUtterance(text);u.voice=v;u.lang=v.lang;u.rate=1.05;u.pitch=1.1;u.volume=.85;S.speak(u);},calm?700:1500);}
 // 차고에서 차를 고르면 그 차의 엔진을 한 번 울린다
 function rev(spec){if(!ac)return;revT=0;revWant=true;engine(spec.engine);}
 // 달리기 전에 상대 차의 고리도 차례로 만들어 둔다
 const meet=specs=>{if(ac)for(const q of specs)need(ENGINES[q.engine]?q.engine:'turbo4','far');};
 function tone(f,len,vol=.2,type='triangle',at=0,dst){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+at;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0008,t+len);o.connect(g).connect(dst||fx);o.start(t);o.stop(t+len+.02);}
 function thud(v){if(!ac)return;const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime;s.buffer=N.nb;b.type='lowpass';b.frequency.value=420;g.gain.setValueAtTime(Math.min(.9,v*.07),t);g.gain.exponentialRampToValueAtTime(.001,t+.24);s.connect(b).connect(g).connect(fx);s.start(t,Math.random());s.stop(t+.26);}
 // 재질대로 부딪히는 소리. 쇠는 여러 높이가 섞인 '챙', 나무는 마른 '딱'과 잔조각, 돌은 둔한 '턱'과 자갈, 눈과 꽃 담장은 '푹'. 한 번에 몰려도 커지지 않게 사이를 둔다
 let crashAt=-9;function crash(name,v,rub){if(!ac)return;const t=ac.currentTime;if(t-crashAt<(rub?.2:.07))return;crashAt=t;const k=rub?.13:Math.min(1,.22+v*.055);
  if(name==='metal'){for(const [f,a,l] of [[523,.10,.2],[1187,.085,.26],[1913,.06,.2],[2870,.04,.14]])tone(f*(.94+Math.random()*.12),l*(.6+k*.7),a*k,'triangle',Math.random()*.012);puff('bandpass',2600,.26*k,.09,.7);if(k>.5)puff('highpass',5200,.05*k,.24);}
  else if(name==='wood'||name==='plastic'){const h=name==='wood'?1:1.9;tone(196*h,.09,.26*k,'sine');tone(431*h,.06,.14*k,'triangle');puff('bandpass',1150*h,.34*k,.06,1.6);[.06,.11,.17].forEach((a,i)=>tone((620+Math.random()*420)*h,.035,.05*k/(i+1),'triangle',a));}
  else if(name==='stone'||name==='brick'||name==='ice'){const h=name==='ice'?2.4:1;puff('lowpass',520*h,.42*k,.13);puff('bandpass',1700*h,.2*k,.07,.8);[.05,.09,.14,.21].forEach((a,i)=>tone((900+Math.random()*900)*h,.022,.045*k/(1+i*.5),'triangle',a));}
  else if(name==='rubber'||name==='jelly'){tone(92,.16,.34*k,'sine');puff('lowpass',380,.3*k,.14);}
  else{puff('lowpass',name==='leaf'?1500:760,.3*k,.2,.5);if(name==='leaf')puff('highpass',3400,.07*k,.16);}}
 // 라바콘·안전판·드럼을 치는 소리: 낮고 무른 '통'
 function knock(kind,v){if(!ac)return;const k=Math.min(1,.3+v*.022);puff('lowpass',kind==='board'?620:kind==='drum'?300:420,.34*k,.12);tone(kind==='board'?165:kind==='drum'?92:128,.16,.3*k,'sine');}
 // 음악: 16마디 구조. 밝은 학교 응원가 느낌의 자작 진행. 속도와 부스트에 따라 레이어가 얹히는 적응형 음악 (Muse, 2027-01-01)
 // 코드 8마디(Am F C G Am F Dm G)를 두 번 돌리고, 멜로디는 A/B 두 프레이즈를 번갈아 쓴다.
 // inten(0~1)은 drive()가 속도와 부스트로 갱신한다. 낮으면 패드와 베이스만, 높으면 하이햇·아르페지오·옥타브 멜로디가 얹힌다.
 // 출발 직후 두 마디는 비워 두었다가 터뜨리는 뮤직 드롭.
 const CH=[[57,60,64,69],[53,57,60,65],[48,55,60,64],[55,59,62,67],[57,60,64,69],[53,57,60,65],[50,57,62,65],[55,59,62,67]],
 LEAD_A=[76,0,74,72,0,69,72,0,72,0,69,67,0,65,69,0,67,0,72,74,0,76,79,0,74,0,71,74,0,79,0,0],
 LEAD_B=[81,0,79,76,0,74,76,0,77,0,74,72,0,74,77,0,76,0,74,72,0,71,74,0,72,0,74,76,79,0,76,0],
 hz=n=>440*2**((n-69)/12);
 function hit(at,type,f,vol,len){const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=N.nb;b.type=type;b.frequency.value=f;g.gain.setValueAtTime(vol,at);g.gain.exponentialRampToValueAtTime(.001,at+len);s.connect(b).connect(g).connect(mus);s.start(at,Math.random());s.stop(at+len+.01);}
 function beat(){const S=60/138/4;while(next<ac.currentTime+.25){const at=next-ac.currentTime,i=step%256,bar=(i>>4)%8,q=i%16,ch=CH[bar],drop=dropBars>0&&step<32,hot=inten>.62,mid=inten>.3;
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
 function play(v){playing=v;clearInterval(timer);if(v&&ac&&music){step=0;dropBars=2;next=ac.currentTime+.05;timer=setInterval(beat,70);}}
 /* 차고의 배경 음악: 차고에 있을 때만 흐르고, 출발하면 잦아든다 */
 let disc=null,room=null,stay=false,asleep=false,stopAt=0;
 function lounge(){if(!ac)return;if(stay&&music&&!asleep){clearTimeout(stopAt);if(!disc){disc=new Audio('music/cheery-monday.mp3');disc.loop=true;room=ac.createGain();room.gain.value=0;ac.createMediaElementSource(disc).connect(room).connect(master);}if(disc.paused)disc.play().catch(()=>{});set(room.gain,.34,.35);}
  else if(disc){set(room.gain,0,.16);clearTimeout(stopAt);if(asleep)disc.pause();else stopAt=setTimeout(()=>disc.pause(),900);}}
 function garage(v){if(v&&!stay&&disc)disc.currentTime=0;stay=v;lounge();}
 return {start,garage,drive,meet,swish,jet,air,announce,ring,hush,rev,thud,knock,crash,beep:last=>tone(last?1047:523,last?.6:.16,.3,'square'),fanfare(short){if(!ac)return;const seq=short?[67,72,76,79]:[60,64,67,72,76,79,84];seq.forEach((n,i)=>tone(hz(n+12),.6,.22,'triangle',i*.11));if(!short){[72,76,79].forEach(n=>tone(hz(n),1.4,.12,'triangle',.77,mus));for(let i=0;i<14;i++)hit(ac.currentTime+.77+Math.random()*.9,'highpass',7000+Math.random()*4000,.08,.18);}},click(){tone(660,.06,.1,'triangle');},play,suspend(){hush();asleep=true;lounge();if(ac)ac.suspend();},resume(){asleep=false;if(ac)ac.resume();lounge();},
  set sound(v){on=v;if(!v)hush();if(ac)set(fx.gain,v?.8:0);},set music(v){music=v;if(ac){set(mus.gain,v?.34:0);play(playing);lounge();}}};
}
root.RallyAudio={make,ENGINES};
})(globalThis);
