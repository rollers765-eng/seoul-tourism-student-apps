/* 차고 음악 세 곡. 녹음도 남의 곡도 쓰지 않고, 여기 적힌 악보를 기기가 직접 연주해 만든다 (클로드 듀엣, 2027-01-02).
   화면 밖의 악기(OfflineAudioContext)로 한 번만 구워 두고 되풀이해 틀기 때문에, 차고를 그리는 일을 방해하지 않는다.
   1 정비소의 아침: 재즈 느낌의 산뜻한 하우스 · 2 밤의 계기판: 밤길을 달리는 신스웨이브 · 3 출발 오 분 전: 기타가 몰아치는 록 */
(function(root){
'use strict';
const SR=32000,hz=n=>440*2**((n-69)/12);
const SONGS=[{name:'정비소의 아침',bpm:118,bars:16},{name:'밤의 계기판',bpm:102,bars:16},{name:'출발 오 분 전',bpm:140,bars:16}];
// 악기와 악보. oc: 굽는 악기, S: 16분음표 길이
function score(id,S){
 const jobs=[];let oc,drum,band,I;const gain=(v,to)=>{const g=oc.createGain();g.gain.value=v;g.connect(to);return g;},filt=(type,f,q,to)=>{const b=oc.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;b.connect(to);return b;};
 const CURVE=new Float32Array(513);for(let i=0;i<513;i++)CURVE[i]=Math.tanh((i/256-1)*5.5);
 const setup=(c,bar)=>{oc=c;const lift=bar<8?.86:1;
  drum=gain(lift,oc.destination);band=gain(lift,oc.destination);const noise=oc.createBuffer(1,SR,SR);{const d=noise.getChannelData(0);let s=7;for(let i=0;i<SR;i++){s=(s*16807)%2147483647;d[i]=s/1073741823.5-1;}}
 // 점8분 메아리와 짧은 방 울림
 const dl=oc.createDelay(1.5),fb=oc.createGain(),dt=filt('lowpass',2600,.5,band);dl.delayTime.value=S*3;fb.gain.value=.34;dl.connect(fb).connect(dl);dl.connect(dt);const echo=gain(.3,dl);
 const room=oc.createConvolver();{const b=oc.createBuffer(2,SR*1.1,SR);for(let c=0;c<2;c++){const d=b.getChannelData(c);let s=11+c*97,y=0;for(let i=0;i<d.length;i++){s=(s*16807)%2147483647;y+=(s/1073741823.5-1-y)*.45;d[i]=y*Math.exp(-i/SR*5)*.5;}}room.buffer=b;}room.connect(band);const wet=gain(.75,room);
 const env=(g,t,a,v,d,sus,len)=>{g.setValueAtTime(0,t);g.linearRampToValueAtTime(v,t+a);g.exponentialRampToValueAtTime(Math.max(.0008,v*sus),t+a+d);g.setValueAtTime(Math.max(.0008,v*sus),Math.max(t+a+d,t+len));g.exponentialRampToValueAtTime(.0006,Math.max(t+a+d,t+len)+.06);};
 const osc=(type,f,t,len,to,det=0)=>{const o=oc.createOscillator();o.type=type;o.frequency.value=f;o.detune.value=det;o.connect(to);o.start(t);o.stop(t+len);return o;};
 const nz=(t,len,to)=>{const s=oc.createBufferSource();s.buffer=noise;s.loop=true;s.connect(to);s.start(t,(t*7.31)%1);s.stop(t+len);return s;};
 I={
  kick(t,v=1){const g=gain(0,drum),o=osc('sine',150,t,.34,g);o.frequency.setValueAtTime(168,t);o.frequency.exponentialRampToValueAtTime(49,t+.085);env(g.gain,t,.002,.78*v,.24,.02,.25);const c=gain(0,filt('bandpass',3200,.8,drum));env(c.gain,t,.001,.62*v,.016,.02,.015);nz(t,.03,c);
   // 쿵 할 때 다른 악기가 살짝 눌린다
   band.gain.setValueAtTime(1,t);band.gain.linearRampToValueAtTime(.58,t+.012);band.gain.linearRampToValueAtTime(1,t+S*1.9);},
  snare(t,v=1){const g=gain(0,filt('highpass',1100,.6,drum));env(g.gain,t,.001,.62*v,.15,.02,.16);nz(t,.2,g);g.connect(gain(.35,wet));const b=gain(0,drum),o=osc('triangle',240,t,.14,b);o.frequency.exponentialRampToValueAtTime(170,t+.07);env(b.gain,t,.001,.5*v,.09,.02,.1);},
  clap(t,v=1){for(const d of [0,.011,.023]){const g=gain(0,filt('bandpass',1500,1.1,drum));env(g.gain,t+d,.001,.62*v,d>.02?.14:.012,.02,d>.02?.15:.012);nz(t+d,.18,g);if(d>.02)g.connect(wet);}},
  hat(t,v=1,open=0){const g=gain(0,filt('highpass',7600,.7,drum));env(g.gain,t,.001,.24*v,open?.2:.035,.02,open?.2:.035);nz(t,open?.26:.06,g);},
  shake(t,v=1){const g=gain(0,filt('bandpass',5600,1.2,drum));env(g.gain,t,.014,.15*v,.04,.02,.05);nz(t,.1,g);},
  rim(t,v=1){const g=gain(0,drum);env(g.gain,t,.001,.22*v,.03,.02,.03);osc('triangle',820,t,.06,g);osc('sine',1730,t,.06,g);},
  tom(t,n,v=1){const g=gain(0,drum),o=osc('sine',hz(n)*1.5,t,.34,g);o.frequency.exponentialRampToValueAtTime(hz(n),t+.08);env(g.gain,t,.002,.6*v,.24,.02,.25);},
  bass(t,n,len,v=1,bite=1){const g=gain(0,band),f=filt('lowpass',300,5,g);f.frequency.setValueAtTime(420+2000*bite*v,t);f.frequency.exponentialRampToValueAtTime(420+260*bite,t+.15);env(g.gain,t,.005,.34*v,.12,.7,len);osc('sawtooth',hz(n),t,len+.1,f,-4);osc('square',hz(n),t,len+.1,f,5);const s=gain(0,band);env(s.gain,t,.004,.17*v,.1,.8,len);osc('sine',hz(n),t,len+.1,s);},
  // 전기 피아노: 맑은 종소리 머리에 둥근 몸
  ep(t,ns,len,v=1){for(const [i,n] of ns.entries()){const p=oc.createStereoPanner();p.pan.value=(i/(ns.length-1||1)-.5)*1.5;p.connect(band);p.connect(gain(.35,wet));const g=gain(0,p);env(g.gain,t,.004,.22*v,.35,.45,len);const c=osc('sine',hz(n),t,len+.1,g),m=oc.createGain();m.gain.setValueAtTime(hz(n)*1.7*v,t);m.gain.exponentialRampToValueAtTime(hz(n)*.12,t+.3);m.connect(c.frequency);osc('sine',hz(n),t,len+.1,m);const b=gain(0,p);env(b.gain,t,.001,.05*v,.09,.02,.1);osc('sine',hz(n)*7,t,.16,b);}},
  pad(t,ns,len,v=1,cut=1100){const L=oc.createStereoPanner(),g0=oc.createStereoPanner();L.pan.value=-.8;g0.pan.value=.8;L.connect(band);g0.connect(band);for(const [side,det] of [[L,-9],[g0,8]]){const f=filt('lowpass',cut,.8,side),g=gain(0,f);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.085*v,t+.25);g.gain.setValueAtTime(.085*v,t+len-.1);g.gain.linearRampToValueAtTime(0,t+len+.25);f.connect(gain(.5,wet));for(const [i,n] of ns.entries()){osc('sawtooth',hz(n),t+.004*i*(det>0?1:0),len+.3,g,det);osc('sawtooth',hz(n),t+.007*(i+1),len+.3,g,-det*.4);}}},
  pluck(t,n,len,v=1,cut=2600,pan=0){const p=oc.createStereoPanner();p.pan.value=pan;p.connect(band);p.connect(echo);const g=gain(0,p),f=filt('lowpass',cut,3,g);f.frequency.setValueAtTime(cut,t);f.frequency.exponentialRampToValueAtTime(cut*.22,t+.16);env(g.gain,t,.003,.25*v,.14,.25,len);osc('sawtooth',hz(n),t,len+.1,f,-6);osc('sawtooth',hz(n),t,len+.1,f,7);},
  // 노래하는 소리. 음마다 살짝 미끄러져 올라가고 길게 끌면 떤다
  lead(t,n,len,v=1,type='sawtooth',cut=2400){const g=gain(0,band);g.connect(echo);g.connect(gain(.4,wet));const f=filt('lowpass',cut,1.4,g);env(g.gain,t,.012,.23*v,.12,.75,len);const lfo=oc.createOscillator(),lg=oc.createGain();lfo.frequency.value=5.4;lg.gain.setValueAtTime(0,t);lg.gain.linearRampToValueAtTime(len>S*3?11:0,t+Math.max(.2,len*.6));lfo.connect(lg);lfo.start(t);lfo.stop(t+len+.1);for(const d of [-7,6]){const o=osc(type,hz(n),t,len+.1,f,d);o.frequency.setValueAtTime(hz(n-.6),t);o.frequency.exponentialRampToValueAtTime(hz(n),t+.045);lg.connect(o.detune);}},
  // 일그러진 기타: 으뜸음과 다섯째 음을 함께 긁는다. mute는 손바닥으로 눌러 짧게 끊는 주법
  gtr(t,n,len,v=1,mute=0){for(const side of [-1,1]){const p=oc.createStereoPanner();p.pan.value=side*.9;p.connect(band);const cab=filt('lowpass',mute?2300:3700,.8,p),hp=filt('highpass',120,.7,cab),g=gain(0,hp),sh=oc.createWaveShaper();sh.curve=CURVE;sh.connect(g);env(g.gain,t,.003,(mute?.50:.42)*v,mute?.05:.3,mute?.12:.7,mute?Math.min(len,.07):len);const pre=gain(.5,sh);for(const [k,a] of [[0,1],[7,.8],[12,.5]])osc('sawtooth',hz(n+k),t+(side>0?.011:0),len+.1,pre,side*9+k*.3);}}};
 };
 const at=(bar,step,fn)=>{(jobs[bar]||(jobs[bar]=[])).push([step,fn]);},put=(bar,txt,fn)=>[...txt.replace(/ /g,'')].forEach((c,i)=>{if(c!=='.')at(bar,i,t=>fn(t,c==='x'?1:c==='o'?.55:c==='*'?1.25:+c/10,i));});
 // 가락: [음, 시작(16분), 길이(16분)]
 const line=(bar,notes,fn)=>{for(const [n,a,l,v=1] of notes)at(bar+Math.floor(a/16),a%16,t=>fn(t,n,l*S*.94,v));};
 if(id===0){ // 다단조. 아홉째 음을 얹은 화음이 반 박씩 밀려 들어온다
  const CH=[[48,[58,62,63,67]],[48,[58,62,63,67]],[44,[55,58,60,63]],[46,[56,60,63,67]],[48,[58,62,63,67]],[51,[55,58,62,65]],[41,[56,60,63,67]],[43,[53,59,63,70]]];
  for(let b=0;b<16;b++){const [root,ch]=CH[b%8],B=b>=8,turn=b%8===7;
   put(b,'x...x...x...x...',t=>I.kick(t,.95));put(b,'....x.......x...',t=>I.clap(t,.8));put(b,'..x...x...x...x.',(t,v)=>I.hat(t,.9,1));put(b,'x.oxx.oxx.oxx.ox',(t,v)=>I.shake(t,v));if(b%4===3)put(b,'...........o.o.o',(t,v)=>I.rim(t,v*1.6));if(turn)put(b,'............x.xx',(t,v,i)=>I.snare(t,.55+i*.02));
   const BL=[[0,0,2],[0,3,1,.8],[12,4,1,.7],[0,6,2],[7,9,1,.8],[10,10,2],[12,12,1,.9],[10,14,1,.8],[7,15,1,.6]];line(b,(turn?[[0,0,3],[0,4,2],[4,8,2],[7,10,2],[10,12,2],[11,14,2]]:BL).map(([n,a,l,v])=>[root-12+n,a,l,v]),(t,n,l,v)=>I.bass(t,n,l,v,.9));
   put(b,b%2?'...x..x....x..o.':'x..x......x..x..',(t,v)=>I.ep(t,ch,S*(v<1?1:2.1),v));if(B)at(b,0,t=>I.pad(t,ch.slice(1),S*15.5,.55,900));}
  // 둘째 마당의 노래
  line(8,[[75,0,3],[74,3,1],[72,4,4],[70,10,2],[72,12,4],[67,18,2],[70,20,3],[72,23,1],[74,24,6],[75,32,3],[79,35,3],[77,38,2],[75,40,4],[72,46,2],[74,48,3],[75,51,1],[77,52,8],
   [79,64,3],[77,67,1],[75,68,4],[72,74,2],[75,76,3],[77,79,1],[79,80,6],[82,86,2],[79,88,6],[77,96,3],[75,99,3],[72,102,2],[75,104,5],[74,112,3],[72,115,1],[71,116,4],[74,122,2],[79,124,4]],(t,n,l,v)=>I.lead(t,n,l,.44,'square',2100));
 }else if(id===1){ // 나단조. 쉬지 않고 도는 잔가락 위로 긴 노래가 지나간다
  const CH=[[35,[59,62,66,69]],[43,[59,62,66,67]],[40,[59,64,66,67]],[42,[58,61,64,66]]],AR=[0,2,1,3,2,1,3,2,0,2,3,1,2,3,1,2];
  for(let b=0;b<16;b++){const [root,ch]=CH[(b>>1)%4],last=b%8===7,B=b>=8;
   put(b,b%2?'x.....x.x.......':'x.......x..x....',t=>I.kick(t,1));put(b,'....x.......x...',t=>{I.snare(t,1);I.clap(t,.35);});put(b,'x.x.x.x.x.x.x.x.',(t,v,i)=>I.hat(t,i%4?1.5:.9));if(last)put(b,'........x.x.xx.x',(t,v,i)=>I.tom(t,52-i,.9));
   for(let i=0;i<16;i+=2)at(b,i,t=>I.bass(t,root+(i===14&&b%2?12:0),S*1.5,i%4?.78:1,.7));for(let i=0;i<16;i++)at(b,i,t=>I.pluck(t,ch[AR[i]]+(i%8>5?12:0),S*.9,i%4===0?.85:.55,1500+900*Math.sin((b*16+i)/256*Math.PI*2-1.5)+700,i%2?.45:-.45));
   if(b%2===0)at(b,0,t=>I.pad(t,ch,S*31.5,B?1.15:.95,B?1500:1000));}
  line(4,[[74,8,2,.7],[76,10,2,.7],[78,12,4,.8],[76,16,6,.8],[74,24,2,.7],[73,28,4,.8],[71,40,2,.7],[73,44,4,.8],[70,48,6,.8],[73,56,6,.8]],(t,n,l,v)=>I.lead(t,n,l,v*.8,'triangle',3000));
  line(8,[[78,0,6],[76,6,2],[74,8,6],[71,14,2],[74,16,8],[73,26,2],[74,28,4],[79,32,6],[78,38,2],[76,40,6],[74,46,2],[71,48,8],[74,58,2],[76,60,4],[78,64,6],[81,70,2],[79,72,6],[76,78,2],[78,80,8],[74,90,2],[76,92,4],[78,96,4],[76,100,4],[73,104,6],[70,110,2],[73,112,12]],(t,n,l,v)=>I.lead(t,n,l,.58,'sawtooth',2500));
 }else{ // 마단조. 눌러 긁는 기타와 잘게 쪼갠 북
  const R1='x.oo x.oo x.oo x.x.',P=[[40,40,40,40,40,40,40,40,40,40,40,40,43,43,45,45],[40,40,40,40,40,40,40,40,46,46,45,45,43,43,38,38]];
  for(let b=0;b<16;b++){const brk=b>=8&&b<12,rise=b>=12&&b<14,p=P[b%2],fill=b%8===7;
   put(b,brk?'x.........x.....':b%2?'x..x......x.x...':'x.....x...x.....',t=>I.kick(t,1.05));put(b,brk?'....x.......x...':rise?'x.x.x.x.x.x.xxxx':'....x..o.o..x..o',(t,v,i)=>I.snare(t,(rise?.35+(b-12)*.3+i*.012:1)*v));put(b,'x.x.x.x.x.x.x.x.',(t,v,i)=>I.hat(t,i%4?.7:1,!brk&&i%4===2?1:0));if(fill)put(b,'........x.x.x.xx',(t,v,i)=>I.tom(t,57-i,1));
   if(b===0||b===8||b===14)at(b,0,t=>I.hat(t,2.2,1));
   if(!brk)put(b,rise?'x.x.x.x.x.x.x.x.':R1,(t,v,i)=>{const open=i===12||i===14||i===0;I.gtr(t,p[i]+(rise?(b-12)*2:0),S*(open?1.8:.9),v<1?.75:1,open?0:1);});
   for(let i=0;i<16;i+=brk?1:2)at(b,i,t=>I.bass(t,(brk?[28,28,40,28,28,31,28,40,33,33,45,33,31,31,43,31][i]:p[i]-12),S*(brk?.8:1.5),(i%4?.8:1)*(brk?.85:.7),brk?1.3:.6));
   if(brk)for(let i=0;i<16;i+=3)at(b,i,t=>I.pluck(t,[64,67,71,74,76,79][(i/3+b)%6],S,.8,2600,i%2?.5:-.5));}
  line(4,[[76,0,6],[79,6,2],[81,8,6],[79,14,2],[76,16,4],[74,20,4],[71,24,8],[76,32,6],[79,38,2],[83,40,6],[81,46,2],[79,48,4],[81,52,4],[76,56,8]],(t,n,l)=>I.lead(t,n,l,1.1,'sawtooth',3100));
  line(14,[[76,0,3],[76,3,3],[79,6,2],[81,8,3],[82,11,1],[83,12,4],[86,16,3],[83,19,3],[81,22,2],[79,24,3],[81,27,1],[76,28,4]],(t,n,l)=>I.lead(t,n,l,1.15,'sawtooth',3300));
 }
 return (c,bar)=>{setup(c,bar);for(const [i,fn] of jobs[bar]||[])fn(i*S+.002);};
}
const done={};
// 한 마디씩 따로 구워 포갠다. 한꺼번에 구우면 악기가 수천 개 줄을 서서 열 배 느리다. 끝에 남는 울림은 처음에 겹쳐, 되풀이할 때 이음매가 들리지 않는다
const TAIL=1.7;
function bake(id){return done[id]||(done[id]=(async()=>{const O=root.OfflineAudioContext||root.webkitOfflineAudioContext;if(!O)return null;const q=SONGS[id],S=60/q.bpm/4,bar=S*16,n=Math.round(bar*q.bars*SR),play=score(id,S),out=[new Float32Array(n),new Float32Array(n)];
 for(let b=0;b<q.bars;b++){const oc=new O(2,Math.ceil((bar+TAIL)*SR),SR);play(oc,b);const w=await oc.startRendering(),at=Math.round(b*bar*SR);out.forEach((o,c)=>{const d=w.getChannelData(c);for(let i=0;i<d.length;i++)o[(at+i)%n]+=d[i];});}
 // 큰 곳을 부드럽게 눌러 고르게 한다
 let e=0;const up=Math.exp(-1/(SR*.006)),dn=Math.exp(-1/(SR*.18));let m=0;for(const turn of [0,1])for(let i=0;i<n;i++){const a=Math.max(Math.abs(out[0][i]),Math.abs(out[1][i]));e=a+(e-a)*(a>e?up:dn);if(turn){const g=e>.42?(.42/e)**.4:1;for(const o of out)m=Math.max(m,Math.abs(o[i]*=g));}}
 for(const o of out)for(let i=0;i<n;i++)o[i]*=.82/m;return out;})());}
let pick=0;
/* 튼다. 다 구워지기 전에 멈추면 소리 없이 끝난다 */
function play(ac,dst,id=pick){let src=null,off=false;const g=ac.createGain();g.gain.value=0;g.connect(dst);
 bake(id).then(c=>{if(off||!c)return;const b=ac.createBuffer(2,c[0].length,SR);c.forEach((d,i)=>b.getChannelData(i).set(d));src=ac.createBufferSource();src.buffer=b;src.loop=true;src.connect(g);src.start();g.gain.setTargetAtTime(LEVEL,ac.currentTime,.5);}).catch(()=>{});
 return {stop(){off=true;const t=ac.currentTime;g.gain.setTargetAtTime(0,t,.18);if(src)src.stop(t+1);}};}
const LEVEL=.62;
/* 선생님이 고르신 곡들. 차고와 코스마다 하나씩이고 출처는 audio/CREDITS.md에 있다. 숫자는 차례로 소리 크기, 시작하는 초, 되돌아가는 초다.
   조용한 앞부분은 건너뛰어, 곡이 터지는 곳이 출발 신호(3.4초 뒤)에 오게 했다.
   틀 때 비로소 받으면서 들려준다. 달릴 때는 처음부터, 차고에서는 멈춘 곳부터 나온다. 파일을 못 받으면 instead()가 대신 튼다 */
const FILES={garage:['hot-pursuit',.74,0,165.9],school:['upbeat-forever',.65,0,192.2],alley:['midnight-cruiser',.83,0,144.3],grand:['outfoxing-the-fox',.57,0,172.4],meadow:['flying-kerfuffle',.62,0,245.2],
 skyport:['pixel-sprinter',1.1,3.1,42.6],store:['vivacity',.79,3.6,229.8],jeju:['call-to-adventure',.9,30.1,242]},tapes={};
function song(ac,dst,name='garage',instead=()=>play(ac,dst)){const F=FILES[name];if(!F||!root.Audio||!ac.createMediaElementSource)return instead();
 let q=tapes[name];if(!q){const el=new root.Audio(),g=ac.createGain();el.preload='none';el.loop=true;el.src='audio/'+F[0]+'.mp3';g.gain.value=0;ac.createMediaElementSource(el).connect(g).connect(dst);q=tapes[name]={el,g,n:0,go:null};el.addEventListener('timeupdate',()=>{if(el.currentTime>=F[3])el.currentTime=F[2];});
  // 일시정지하거나 탭을 가리면 소리 장치가 쉬므로 곡도 함께 쉰다
  ac.addEventListener?.('statechange',()=>{if(ac.state==='running')q.go?.();else el.pause();});}
 const {el,g}=q,me=++q.n;let off=false,alt=null;if(name!=='garage')el.currentTime=F[2];
 const go=()=>{if(off||alt||ac.state!=='running')return;el.play().catch(e=>{if(off||alt||e?.name==='AbortError')return;if(e?.name==='NotAllowedError')root.addEventListener('pointerup',go,{once:true});else alt=instead();});};
 q.go=go;go();g.gain.cancelScheduledValues?.(ac.currentTime);g.gain.setTargetAtTime(F[1],ac.currentTime,name==='garage'?.4:.05);
 return {stop(){if(off)return;off=true;root.removeEventListener('pointerup',go);alt?.stop();if(q.go===go)q.go=null;g.gain.setTargetAtTime(0,ac.currentTime,.18);setTimeout(()=>{if(q.n===me)el.pause();},900);}};}
root.RallyTunes={SONGS,bake,play,song,FILES,set pick(v){pick=v%SONGS.length;},get pick(){return pick;}};
})(globalThis);
