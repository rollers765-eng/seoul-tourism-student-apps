(function(){
 'use strict';
 const {Match,DIR,STEP}=FieldRules;
 const $=id=>document.getElementById(id);
 const canvas=$('field'),ctx=canvas.getContext('2d');
 const tile=24,GW=38,GH=24,bw=tile*GW,bh=tile*GH;
 const campus=FieldCampus.layout(bw,bh), campusBase=document.createElement('canvas');
 campusBase.width=campus.width;campusBase.height=campus.height;
 FieldCampus.paint(campusBase.getContext('2d'),campus);
 let cheerTime=0,resultOpen=false,greeted=false;
 const cols=['#d7ff79','#ff8e7c','#7edbff','#ceafff'];
 const suits=['#805135','#9d443d','#263f70','#594177'];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const atmosphere=FieldWeather.create(bw,bh,reduced);
 const base=document.createElement('canvas');base.width=bw;base.height=bh;
 const b=base.getContext('2d');
 const overlay=document.createElement('canvas');overlay.width=bw;overlay.height=bh;
 const oc=overlay.getContext('2d');
 const px=i=>(i%GW+.5)*tile,py=i=>(Math.floor(i/GW)+.5)*tile;
 const round=(c,x,y,w,h,r)=>{
  c.beginPath();
  if(c.roundRect)c.roundRect(x,y,w,h,r);
  else{c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
 };
 const fillRound=(c,x,y,w,h,r,color)=>{round(c,x,y,w,h,r);c.fillStyle=color;c.fill();};
 const strokeRound=(c,x,y,w,h,r,color,s)=>{round(c,x,y,w,h,r);c.strokeStyle=color;c.lineWidth=s;c.stroke();};
 const seg=(c,points,color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();};
 function paintField(){
  const dirt=b.createLinearGradient(0,0,bw,bh);dirt.addColorStop(0,'#c6a375');dirt.addColorStop(.55,'#bd9063');dirt.addColorStop(1,'#a77d58');b.fillStyle=dirt;b.fillRect(0,0,bw,bh);
  let seed=87;
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let j=0;j<5300;j++){
   const x=rng()*bw,y=rng()*bh;b.fillStyle=j%3===0?'#53392531':'#fff0bb4b';
   b.fillRect(x,y,j%5===0?2:1,j%7===0?2:1);
  }
  for(let j=0;j<9;j++){
   const y=10+j*69,shade=b.createLinearGradient(0,y,0,y+20);shade.addColorStop(0,'#6d50331c');shade.addColorStop(1,'#d8c89b00');
   b.fillStyle=shade;b.fillRect(0,y,bw,20);
  }
  strokeRound(b,12,11,bw-24,bh-22,19,'#f1dcaa95',2.0);
  strokeRound(b,29,28,bw-58,bh-56,13,'#ead3a15f',1.15);
  b.strokeStyle='#f5e2b393';b.lineWidth=2.5;b.strokeRect(76,59,bw-152,bh-118);
  seg(b,[[bw/2,59],[bw/2,bh-59]],'#f5e2b384',2.3);
  b.beginPath();b.ellipse(bw/2,bh/2,51,44,0,0,Math.PI*2);b.stroke();
  for(const side of [-1,1]){
   const x=side<0?76:bw-76-64;
   b.strokeRect(x,bh*.5-73,64,146);
   for(const y of [4,bh-7])for(let i=0;i<13;i++)b.fillStyle='#584c3b7f',b.fillRect((side<0?13:bw-225)+i*16,y,11,3);
  }
  b.strokeStyle='#49331e20';b.lineWidth=1;b.beginPath();
  for(let x=tile;x<bw;x+=tile){b.moveTo(x,0);b.lineTo(x,bh);}
  for(let y=tile;y<bh;y+=tile){b.moveTo(0,y);b.lineTo(bw,y);}b.stroke();
  const edge=b.createLinearGradient(0,0,0,22);edge.addColorStop(0,'#59462b87');edge.addColorStop(1,'#ac814d00');b.fillStyle=edge;b.fillRect(0,0,bw,22);
 }
 paintField();
 let sound=true,audio=null,noise=null,lastStep=-1,lastChalk=-1,bgm=null,greeting=null,rainAmbience=null,bgmKey='',activeWeather='clear';
 const soundCounts={steps:0,chalk:0,claimVoices:0};
 const activeFieldSounds=new Set();
 const trackFieldSound=source=>{activeFieldSounds.add(source);source.onended=()=>activeFieldSounds.delete(source);};
 const stopFieldSounds=()=>{for(const source of activeFieldSounds){try{source.stop();}catch{}}activeFieldSounds.clear();};
 const claimFiles=['claim-student-m.mp3','claim-student-f.mp3'],claimDecoded=[];
 let claimWarm=false,claimVoice=null,claimNext=0,claimFallback=null;
 function prepareClaimVoices(){
  if(claimWarm||!audio)return;claimWarm=true;
  claimFiles.forEach((f,i)=>fetch(f).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer();})
   .then(array=>audio.decodeAudioData(array)).then(buf=>claimDecoded[i]=buf).catch(()=>{}));
 }
 function stopClaimVoice(){
  try{claimVoice?.stop();}catch{}claimVoice=null;
  claimFallback?.pause();claimFallback=null;
 }
 function playClaimVoice(){
  if(!sound||paused||document.hidden||g.practice||claimVoice||claimFallback)return;
  const i=claimNext;
  const buf=claimDecoded[i];
  if(buf&&audio?.state==='running'){
   const src=audio.createBufferSource(),gain=audio.createGain();
   gain.gain.value=.70;src.buffer=buf;src.connect(gain);gain.connect(audio.destination);
   src.onended=()=>{src.disconnect();gain.disconnect();if(claimVoice===src)claimVoice=null;};
   try{src.start();claimVoice=src;claimNext=1-i;soundCounts.claimVoices++;}catch{}return;
  }
  const el=new Audio(claimFiles[i]);el.volume=.58;claimFallback=el;
  const done=()=>{if(claimFallback===el)claimFallback=null;};
  el.addEventListener('ended',done,{once:true});el.addEventListener('error',done,{once:true});
  el.play().then(()=>{if(claimFallback===el){claimNext=1-i;soundCounts.claimVoices++;}}).catch(done);
 }
 function sample(hz,shape,long,amp,when,q=.8){
  if(!sound||!audio||audio.state!=='running')return;
  if(!noise){noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.24),audio.sampleRate);const a=noise.getChannelData(0);let seed=31;for(let i=0;i<a.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;a[i]=(seed/4294967296)*2-1;}}
  const src=audio.createBufferSource(),f=audio.createBiquadFilter(),gain=audio.createGain(),t=audio.currentTime+when;
  src.buffer=noise;f.type=shape;f.frequency.value=hz;f.Q.value=q;
  gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(amp,t+.009);
  gain.gain.exponentialRampToValueAtTime(.0001,t+long);
  trackFieldSound(src);
  src.connect(f);f.connect(gain);gain.connect(audio.destination);src.start(t,((soundCounts.steps+soundCounts.chalk)%5)*.012);src.stop(t+long+.009);
 }
 function footstep(team){
  soundCounts.steps++;
  if(activeWeather==='snow'){sample(720,'lowpass',.12,team===0?.135:.052,0);return;}
  sample(team===0?380:300,'lowpass',.087,team===0?.15:.063,0);
  if(activeWeather==='rain')sample(1540,'bandpass',.11,team===0?.073:.029,.016,.65);
 }
 function chalkSound(team){
  soundCounts.chalk++;
  if(activeWeather==='snow'){
   sample(635,'bandpass',.15,team===0?.165:.067,.009,.75);sample(1270,'lowpass',.105,team===0?.105:.053,.04);return;
  }
  sample(team===0?1830:1530,'bandpass',.133,team===0?.105:.050,.017,1.55);
 }
 const weatherBgm={clear:['bgm-five-armies.mp3',.11],rain:['bgm-rain-yard.mp3',.25],snow:['bgm-snow-quartet.mp3',.26]};
 function ambience(on){
  if(!on||!sound||document.hidden){bgm?.pause();rainAmbience?.pause();greeting?.pause();return;}
  if(activeWeather==='rain'){
   if(!rainAmbience){rainAmbience=new Audio('sfx-drizzle-soft.mp3');rainAmbience.loop=true;rainAmbience.volume=.23;}
   rainAmbience.play().catch(()=>{});
  }else rainAmbience?.pause();
  if(store.bgm===false){bgm?.pause();return;}
  if(!bgm||bgmKey!==activeWeather){
   bgm?.pause();const [file,volume]=weatherBgm[activeWeather];
   bgm=new Audio(file);bgm.loop=true;bgm.volume=volume;bgmKey=activeWeather;
  }
  bgm.play().catch(()=>{});
 }
 const beep=(notes,shape='sine')=>{
  if(!sound||!audio||audio.state!=='running')return;
  notes.forEach(([hz,amp,delay,length])=>{
   const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime+delay;
   o.type=shape;o.frequency.value=hz;g.gain.setValueAtTime(amp,at);g.gain.exponentialRampToValueAtTime(.001,at+length);
   trackFieldSound(o);
   o.connect(g);g.connect(audio.destination);o.start(at);o.stop(at+length+.02);
  });
 };
 const beepAfter=(notes,offset,shape='sine')=>beep(notes.map(([hz,amp,delay,length])=>[hz,amp,delay+offset,length]),shape);
 const countdownCue=(t)=>{
  if(t===10)beep([[660,.045,0,.16],[880,.035,.12,.20]],'sine');
  else if(t===5)beepAfter([[740,.050,0,.14],[988,.040,.11,.18]],.16,'triangle');
  else if(t===3)beepAfter([[784,.052,0,.12],[1047,.045,.10,.16]],.16,'triangle');
  else if(t===1)beepAfter([[988,.060,0,.10],[1319,.050,.09,.18]],.16,'square');
 };
 const heartbeatCue=t=>beepAfter([[92,.045,0,.075],[92,.035,.125,.075]],t===2?.18:.53,'sine');
 const comboCue=(combo,stolen)=>{
  if(combo!==2&&combo!==3)return;
  const root=stolen?360:440,shape=stolen?'sawtooth':'triangle';
  beepAfter(combo===2?[[root,.045,0,.13],[root*1.25,.050,.11,.15]]:[[root,.045,0,.12],[root*1.25,.050,.10,.13],[root*1.5,.060,.21,.19]],stolen?.72:.41,shape);
 };
 const stolenCue=()=>beepAfter([[260,.035,0,.12],[195,.030,.10,.16]],.41,'sawtooth');
 const blockCue=()=>beepAfter([[570,.045,0,.11],[760,.038,.09,.15]],.30,'square');
 const blockedCue=()=>beepAfter([[250,.060,0,.12],[180,.048,.10,.19]],.34,'sawtooth');
 const lifeCue=lives=>beepAfter([[330+lives*35,.052,0,.11],[250+lives*25,.045,.10,.12],[170+lives*15,.038,.21,.19]],.68,'triangle');
 const unlock=()=>{if(!sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});prepareClaimVoices();}catch(_){}};
 const get=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f;}catch(_){return f;}};
 const put=(k,value)=>{try{localStorage.setItem(k,JSON.stringify(value));return true;}catch(_){return false;}};
 const key='seogwang.arcade.field.preview.v1',common=['seogwang.arcade.public-rank.v1','seogwang.arcade.anipangpanggo.public-rank.v1'];
 const validName=s=>typeof s==='string'&&/^[가-힣A-Za-z0-9 _-]{2,12}$/.test(s)&&!/\d{4,}|시발|씨발|병신|개새끼|좆|fuck|shit/i.test(s);
 const store=get(key,{}),seen=store.seen===true;
 const weatherChoice=$('weather');
 weatherChoice.value=FieldWeather.order.includes(store.weather)?store.weather:'clear';
 function refreshWeather(value=weatherChoice.value,randomPending=false){
  activeWeather=value;atmosphere.reset(value);
  $('weatherChip').textContent=randomPending?'날씨 랜덤':FieldWeather.hues[value];
 }
 function syncWeatherPicker(){
  const random=kind!=='single';
  $('weatherPicker').hidden=random;$('randomWeather').hidden=!random;
  refreshWeather(random?'clear':weatherChoice.value,random);
 }
 weatherChoice.addEventListener('change',()=>{refreshWeather();store.weather=weatherChoice.value;put(key,store);});
 refreshWeather();
 sound=store.sound!==false;
 function fixSound(){$('sound').setAttribute('aria-pressed',String(sound));$('sound').textContent=sound?'소리 켜짐':'소리 꺼짐';}
 fixSound();
 const fixMusic=()=>{$('bgm').setAttribute('aria-pressed',String(store.bgm!==false));$('bgm').textContent=store.bgm===false?'BGM 꺼짐':'BGM 켜짐';};
 fixMusic();$('bgm').addEventListener('click',()=>{store.bgm=store.bgm===false;put(key,store);fixMusic();ambience(mode==='play'&&!paused);});
 const recordWins=(area,score,best)=>!Number.isFinite(best?.area)||area>best.area||(area===best.area&&score>best.score);
 function savedBest(){const best=store.best;$('record').textContent=Number.isFinite(best?.area)?'기기 최고 · '+(best.nick?best.nick+' · ':'')+best.area.toFixed(1)+'%':'';}
 savedBest();
 let g=new Match({seed:9}),mode='entry',paused=false,acc=0,then=0,eventUntil=0,pulse=[],lastSecond=null,pointGuide=true,resultSaved=false,autoSavedBest=false;
 let first=!seen, autoPractice=false;
 // The first Start click runs a 12-second practice, so the label says that out loud.
 // 첫 방문에도 스토리는 연습 없이 리그 첫 경기부터 시작한다. 라벨은 실제 동작(모드)에 맞춘다.
 const fixStartLabel=()=>{const button=$('start');if(!button)return;const practiceFirst=first&&kind!=='story';button.textContent=practiceFirst?'12초 연습부터':first?'스토리 시작':'경기 시작';button.title=practiceFirst?'처음엔 12초만 연습하고 바로 본 경기가 이어져요':first?'스토리는 연습 없이 리그 첫 경기부터 바로 시작해요. 연습은 「12초 조작 연습」에서 할 수 있어요.':'90초 경기를 바로 시작해요.';const note=$('firstVisitNote');if(note)note.hidden=!practiceFirst;};
 let kind='single',stage=1,story=null,progress=null,ceremony=null;
 const levels=['기초 연습','영역 경쟁','결승 도전'];
 const nameFor={single:'싱글',team:'팀플',story:'스토리'};
 let views=[];
 let heading=DIR.right, turns=[]; // turns: 아직 쓰지 않은 방향(최대 2개)
 const modeLayer=()=>{$('entry').hidden=mode!=='entry';$('storyIntro').hidden=mode!=='storyIntro';$('storyBoardBox').hidden=!story||!['storyIntro','result'].includes(mode);$('result').hidden=mode!=='result'||!resultOpen;$('showResult').hidden=mode!=='result'||resultOpen;$('cutStats').hidden=mode!=='play';$('pauseLayer').hidden=!paused;$('pause').disabled=!['play','practice'].includes(mode);$('skip').hidden=mode!=='practice';$('joystick').hidden=paused||!['play','practice'].includes(mode);if($('joystick').hidden)resetMovement();syncStickDock();};
 const timer=()=>Math.max(0,Math.min(g.practice?12:g.inOvertime?15:90,Math.ceil((g.limit-g.frame)*STEP/1000)));
 const setText=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t;};
 let rivals=[];
 function rebuildRivals(){
  $('rivals').replaceChildren();
  rivals=g.factions.map(({name,id})=>{
   const chip=document.createElement('span'),dot=document.createElement('i'),val=document.createElement('b');
   dot.style.background=cols[id];chip.append(dot,name+' ',val);$('rivals').append(chip);return val;
  });
 }
 function paintOwners(){
  oc.clearRect(0,0,bw,bh);
  for(let i=0;i<g.size;i++){
   const owner=g.owner[i];if(owner<0)continue;
   const x=Math.floor(i%g.w)*tile,y=Math.floor(i/g.w)*tile,color=cols[owner];
   oc.globalAlpha=g.core[i]===owner?.59:.43;oc.fillStyle=color;oc.fillRect(x,y,tile,tile);
   oc.globalAlpha=.89;
   for(let d=0;d<4;d++){
    if(g.owner[g.next(i,d)]===owner)continue;
    if(d===0)oc.fillRect(x,y,tile,2);if(d===1)oc.fillRect(x+tile-2,y,2,tile);
    if(d===2)oc.fillRect(x,y+tile-2,tile,2);if(d===3)oc.fillRect(x,y,2,tile);
   }
  }
  oc.globalAlpha=1;
 }
 // The grid still decides collisions and ownership. Only the drawing interpolates.
 const viewClock=()=>g.frame*STEP+acc;
 function viewAt(v,clock){
  const f=Math.min(1,Math.max(0,(clock-v.at)/v.duration));
  if(v.via&&f<v.corner){
   const k=f/v.corner;return {x:v.x+(v.via.x-v.x)*k,y:v.y+(v.via.y-v.y)*k,beforeCorner:true,active:true,dir:v.oldDir};
  }
  const a=v.via||v,k=v.via?(f-v.corner)/(1-v.corner):f;
  const eased=v.diagonal?k+(v.duration/STEP*.6-1)*k*(1-k)*(1-2*k):k;
  return {x:a.x+(v.endX-a.x)*eased,y:a.y+(v.endY-a.y)*eased,active:f<1,dir:v.dir};
 }
 function setView(t,old,clock){
  if(t.pos===old.pos)return;
  if(g.next(old.pos,t.dir)!==t.pos){views[t.id]=null;return;}
  const prior=views[t.id],fromX=px(old.pos),fromY=py(old.pos);
  const from=prior?viewAt(prior,clock):{x:fromX,y:fromY,active:false};
  const diagonal=t.dir>=4, ticks=diagonal?Math.max(1,Math.ceil(Math.SQRT2-t.diagonalCredit-1e-9)):1;
  const via=from.active&&Math.hypot(from.x-fromX,from.y-fromY)>.05?{x:fromX,y:fromY}:null;
  views[t.id]={x:from.x,y:from.y,endX:px(t.pos),endY:py(t.pos),at:clock,duration:STEP*ticks,
   diagonal:diagonal&&!via,via,corner:.26,dir:t.dir,oldDir:from.dir,fromTile:old.pos,
   closing:old.trail.length&&!t.trail.length?[old.origin,...old.trail]:null};
 }
 function drawRunner(t,x,y,ended,motion,spectator,visual){
  const c=ctx,d=t.pos-t.prev,dir=visual?.dir??t.dir,side=[DIR.left,DIR.downLeft,DIR.upLeft].includes(dir)||dir==null&&d===-1?-1:1;
  const moving=!ended&&(visual?.active??(d!==0))&&!reduced;
  const stride=moving?Math.sin((g.frame+motion)*Math.PI*.56+t.id)*4.8:0;
  const bob=moving?1.1-Math.abs(stride)*.32:0;
  c.save();c.translate(x,y);
  c.fillStyle='#0c2224a0';c.beginPath();c.ellipse(0,2,10.5,4.4,0,0,Math.PI*2);c.fill();
  if(t.id===0){c.strokeStyle='#efffb9';c.lineWidth=1.7;c.beginPath();c.ellipse(0,2,12,5.5,0,0,Math.PI*2);c.stroke();}
  const cheer=spectator&&spectator.cheer, seated=spectator?.seated;
  c.translate(0,bob-(cheer?.jump||0)+(seated?5:0));c.scale(spectator?.face||side,1);
  const tint=t.faction??t.id;
  const uniform=spectator?(spectator.uniform==='school'?'#86543a':'#263953'):suits[tint];
  const accent=spectator?(spectator.uniform==='school'?'#ecd4a5':'#b5cedc'):cols[tint];
  c.lineCap='round';c.lineJoin='round';
  for(const s of [-1,1]){
   const k=stride*s;
   if(seated){
    const bent=[[s*2,-4],[s*5,-2],[s*7,-4.1]];
    seg(c,bent,'#1a2129',5.5);seg(c,bent,uniform,3.9);
    seg(c,[[s*7,-3.8],[s*8.5,-3.8]],'#fff3db',3);continue;
   }
   seg(c,[[s*2,-4],[s*2+k*.6,-.8],[s*2+k,2.5]],'#1b2027',5.2);
   seg(c,[[s*2,-4],[s*2+k*.6,-.8],[s*2+k,1.8]],uniform,3.5);
   seg(c,[[s*2+k-.5,3],[s*2+k+2,3]],'#fff3db',3.1);
  }
  fillRound(c,-6.5,-14.5,13.2,12.5,4.7,'#1a2129');
  fillRound(c,-5.35,-13.4,11,10.2,3.6,uniform);
  seg(c,[[1.5,-13],[1.5,-4.6]],accent,1.9);
  const shovel=!spectator&&t.trail.length&&activeWeather==='snow';
  const hx=shovel?8:t.trail.length?-10:cheer?7+cheer.swing:7+stride*.5;
  const hy=shovel?-7:t.trail.length?-1:cheer?-8-cheer.raise:-7-stride*.4;
  if(cheer){
   const ox=-6+cheer.swing*.4,oy=-6+cheer.raise*(spectator.id%3===1?-.87:.25);
   seg(c,[[-4,-11],[ox,oy]],'#1a2129',5);
   seg(c,[[-4,-11],[ox,oy]],uniform,3.3);
   seg(c,[[ox,oy],[ox-.4,oy-1]],'#efbf93',3.5);
  }
  if(t.trail.length&&!shovel){c.globalAlpha=.83;seg(c,[[0,0],[hx*.64,2.3],[hx-2,hy+4]],'#fff6d4',1.35);c.globalAlpha=1;}
  seg(c,[[t.trail.length?-4:4,-11],[hx,hy]],'#1a2129',5);
  seg(c,[[t.trail.length?-4:4,-11],[hx,hy]],uniform,3.3);
  seg(c,[[hx,hy],[hx+.5,hy+1]],'#efbf93',3.5);
  if(shovel){
   const push=moving?stride*.38:0;
   seg(c,[[hx-4,hy-4],[hx+8+push,hy+10]],'#51413c',3.4);
   seg(c,[[hx-4,hy-4],[hx+8+push,hy+10]],'#d6aa75',1.8);
   c.save();c.translate(hx+9+push,hy+9);c.rotate(.19);
   fillRound(c,-3,-2,9,5,1.3,'#204f66');fillRound(c,-2,1,8,2,.8,'#9cdef6');
   fillRound(c,3,2,5,2.8,1.3,'#faffff');c.restore();
  }else if(t.trail.length)seg(c,[[hx-1,hy+2],[hx-2,hy+4]],'#fff9e1',2.3);
  if(t.sex==='f'||(t.sex==null&&(t.id===0||t.id===3)))fillRound(c,-9.7,-22,7.5,10.5,3,'#2b2423');
  if(!spectator&&g.paired&&t.faction===0&&t.id!==0)fillRound(c,-2,-30,4,3,1.2,'#efffb9');
  fillRound(c,-5.5,-24,12.8,12,5.6,'#2b2423');
  fillRound(c,-3.2,-21.7,10.1,9.1,4.3,'#f1c39a');
  fillRound(c,-4.8,-23.7,11.2,4.6,2.4,t.id===1?'#58302b':'#362928');
  fillRound(c,3.2,-19.3,1.8,2.2,.8,'#2c2725');
  c.restore();
 }
 function draw(time){
  ctx.drawImage(campusBase,0,0);
  for(const s of campus.spectators){
   const cycle=cheerTime*(.0021+(s.id%4)*.00025)+s.id*1.71;
   const lift=reduced?0:Math.max(0,Math.sin(cycle));
   const cheer={raise:lift*(s.id%4===0?12:8),swing:lift*Math.sin(cycle*2)*2.6,jump:s.id%3===0?lift*lift*4:0};
   drawRunner({id:1+s.id%3,trail:[],pos:0,prev:0,dir:1},s.x,s.y,true,0,{...s,cheer});
  }
  ctx.save();ctx.translate(campus.play.x,campus.play.y);
  ctx.beginPath();ctx.rect(0,0,bw,bh);ctx.clip();
  ctx.drawImage(base,0,0);atmosphere.ground(ctx,mode!=='entry');ctx.drawImage(overlay,0,0);
  if(mode==='practice'&&pointGuide){
   const route=[194,195,196,197,198,236,274,273,272];
   ctx.save();ctx.globalAlpha=.73;ctx.setLineDash([5,8]);seg(ctx,route.map(i=>[px(i),py(i)]),'#fff8dc',3.5);ctx.restore();
  }
  for(const f of pulse){
   const t=(time-f.at)/560;
   if(t>=1)continue;
   ctx.globalAlpha=(1-t)*.66;ctx.fillStyle=cols[f.id];
   for(let k=0;k<f.cells.length;k++){
    const i=f.cells[k];if(!reduced&&k/f.cells.length>t*2.6+.15)continue;
    ctx.fillRect(px(i)-tile/2+1,py(i)-tile/2+1,tile-2,tile-2);
   }
  }
  ctx.globalAlpha=1;pulse=pulse.filter(f=>time-f.at<570);
  const clock=viewClock(),smooth=!reduced&&!paused&&['play','practice'].includes(mode);
  const runners=g.teams.filter(t=>t.lives).map(t=>{
   const v=smooth?views[t.id]:null, point=v?viewAt(v,clock):{x:px(t.pos),y:py(t.pos),active:false,dir:t.dir};
   return {t,v,...point};
  });
  for(const {t,v,x,y,active,beforeCorner} of runners){
   const trace=t.trail.length?[t.trailOrigin,...t.trail.slice(0,-1)]:active?v?.closing:null;
   if(!trace?.length)continue;
   let end=trace.length;
   if(beforeCorner&&trace[end-1]===v.fromTile)end--;
   if(activeWeather==='snow'){
    const path=[];
    for(let k=0;k<end;k++)if(trace[k]!=null)path.push([px(trace[k]),py(trace[k])]);
    if(path.length)atmosphere.trail(ctx,[...path,[x,y]],cols[t.faction]);
    continue;
   }
   ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
   let started=false;
   for(let k=0;k<end;k++){const tile=trace[k];if(tile==null)continue;if(started)ctx.lineTo(px(tile),py(tile));else ctx.moveTo(px(tile),py(tile));started=true;}
   if(started){
    ctx.lineTo(x,y);ctx.strokeStyle='#172524';ctx.lineWidth=5.3;ctx.stroke();
    ctx.strokeStyle=cols[t.faction];ctx.lineWidth=3.6;ctx.stroke();
    ctx.globalAlpha=.93;ctx.setLineDash([5,1.2]);ctx.strokeStyle='#fff8e6';ctx.lineWidth=1.75;ctx.stroke();
   }
   ctx.restore();
  }
  atmosphere.dust(ctx);
  if(mode==='result'&&!resultOpen){
   ctx.save();
   for(const t of g.teams)drawRunner({...t,trail:[]},bw/2+(t.id-(g.teams.length-1)/2)*34,bh-13,true,0,{seated:true,face:t.id<2?1:-1});
   ctx.restore();
  }else{
  runners.sort((a,b)=>a.y-b.y);
  for(const runner of runners){
   const {t,v,x,y,active}=runner;
   if(t.shield>0&&g.owner[t.pos]===t.faction){ctx.strokeStyle='#fcffe9b8';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y+2,15,7,0,0,Math.PI*2);ctx.stroke();}
   drawRunner(!t.trail.length&&active&&v?.closing?{...t,trail:v.closing}:t,x,y,!smooth,acc/STEP,null,runner);
  }
  }
  atmosphere.sky(ctx);ctx.restore();
 }
 function hud(){
  const allies=g.teams.filter(t=>t.faction===0);
  setText('cutFor',String(allies.reduce((n,t)=>n+t.cuts,0)));setText('cutAgainst',String(allies.reduce((n,t)=>n+t.cutTaken,0)));
  const t=timer(),p=g.teams[0],risk=Math.min(100,p.trail.length*5);
  setText('time',Math.floor(t/60)+':'+String(t%60).padStart(2,'0'));
  setText('area',g.percent(0).toFixed(1)+'%');
  setText('lives',g.paired?'나 '+p.lives+' / 짝 '+allies[1].lives:'● '.repeat(p.lives)+'○ '.repeat(3-p.lives));
  $('lives').setAttribute('aria-label',g.paired?'내 목숨 '+p.lives+'개, 팀원 '+allies[1].lives+'개':'목숨 '+p.lives+'개');
  setText('combo',p.combo?'×'+p.combo:'—');
  setText('riskNumber',risk+'%');$('risk').value=risk;
  rivals.forEach((r,i)=>{r.textContent=g.practice&&i?'연습 제외':g.percent(i).toFixed(1)+'%';});
  const urgent=mode==='play'&&t<=15&&t>0;
  $('clockCard').classList.toggle('urgent',urgent);$('countdown').hidden=!urgent;
  if(urgent&&t!==lastSecond){
   $('countdown').textContent=String(t);
   if(t===15)beep([[740,.095,0,.77],[1110,.06,.11,.71],[1480,.031,.21,.63]],'triangle');
   else if(t<=5){beep([[560,.06,0,.13]]);countdownCue(t);if(t<=3)heartbeatCue(t);}
   else countdownCue(t);
  }
  lastSecond=t;
 }
 function message(text,warning=false){
  $('event').classList.toggle('warning',warning);setText('event',text);$('event').hidden=false;eventUntil=performance.now()+1600;
 }
 const baseHint='자동으로 달려요. 방향키를 한 번 눌러 방향만 바꿔요.';
 const stageCaption=()=>nameFor[kind]+' '+stage+'단계 · '+levels[stage-1];
 const leagueLabel=label=>String(label||'').replace(/^리그 (\d+)경기 \/ 5$/,'리그 $1번째 경기 · 다섯 경기 중');
 function selectKind(value){
  kind=value;stage=1;story=null;progress=null;
  for(const button of document.querySelectorAll('.mode-picker [data-kind]'))button.setAttribute('aria-pressed',String(button.dataset.kind===kind));
  $('storyTeamPicker').hidden=kind!=='story';syncWeatherPicker();
  setText('modeDesc',kind==='story'?'9팀이 팀마다 다섯 경기를 치러요. 1위는 결승으로 바로 가고, 2·3위는 준결승에서 겨뤄요.':kind==='team'?'남학생과 여학생이 한 팀이에요. AI 단짝과 땅을 공유하고 1·2단계에서 2위 안에 들면 진출해요.':'작게 점령하는 데서 시작해 3단계까지 도전하세요. 1·2단계는 2위 안에 들면 진출해요.');
  fixStartLabel();
 }
 function refreshBracket(expanded){
  if(!story)return;
  story.render($('storyBoard'));$('storyBoardBox').open=expanded;
 }
 function showStoryIntro(){
  if(!story?.current||!story.opponent)return home();
  stopClaimVoice();ambience(false);syncWeatherPicker();mode='storyIntro';paused=false;resultOpen=false;views=[];
  const lineup=story.lineup,league=story.current.phase==='league';
  g=new Match({kind:'story',seed:9,storyFinal:league,labels:lineup.map(t=>t.label),grades:lineup.map(t=>t.grade)});
  setText('storyRound',leagueLabel(story.current.label)+(league?' · 승점제':' · 단판 승부'));
  setText('storyOurs',story.team.label);
  const opponents=lineup.slice(1).map((t,i)=>{
   const row=document.createElement('span');row.textContent=t.label;row.style.color=cols[i+1];return row;
  });
  $('storyTheirs').replaceChildren(...opponents);
  $('storyIntro').classList.toggle('four-way',league);
  setText('storyLine',league?'네 팀이 함께 뛰어요. 순위랑 점령률로 승점을 받아요.':
   story.current.phase==='semi'?'준결승을 이기면 리그 1위와 결승에서 만나요.':'단판을 이긴 팀이 학교 최종 우승팀이에요.');
  setText('storyFormat',league?'2 대 2 대 2 대 2 · 8명 · 90초':'2 대 2 · 90초 단판');
  $('event').hidden=true;rebuildRivals();modeLayer();paintOwners();hud();refreshBracket(true);$('storyPlay').focus({preventScroll:true});
 }
 function start(practice=false,automatic=false){
  stopClaimVoice();unlock();mode=practice?'practice':'play';
  const opts={kind,level:stage,seed:Date.now(),practice};
  if(!practice&&kind==='story'){
   opts.level=Math.min(3,story.current.stage);
   opts.storyFinal=story.current.phase==='league';
   opts.labels=story.lineup.map(t=>t.label);opts.grades=story.lineup.map(t=>t.grade);
  }
  g=new Match(opts);pointGuide=practice;autoPractice=automatic;
  setText('skip',automatic?'연습 끝내고 경기 시작':'연습 끝내기');
  views=[];heading=DIR.right;turns=[];resetMovement();acc=0;pulse=[];lastSecond=null;paused=false;resultSaved=false;autoSavedBest=false;progress=null;
  resultOpen=false;ambience(false);
  if(bgm)bgm.currentTime=0;if(rainAmbience)rainAmbience.currentTime=0;
  refreshWeather(FieldWeather.pick(kind,weatherChoice.value,practice));lastStep=-1;lastChalk=-1;soundCounts.steps=soundCounts.chalk=0;ambience(!practice);
  $('event').hidden=true;$('instruction').textContent=practice?'오른쪽으로 나가 아래로 한 칸 이상, 왼쪽으로 돌아와 선을 닫아 보세요.':
   (kind==='story'?leagueLabel(story.current.label):stageCaption())+(g.paired?' · AI 단짝과 같은 색 땅을 공유해요.':' · 내 색 밖에서는 꼬리가 노출돼요.');
  rebuildRivals();modeLayer();paintOwners();hud();
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  if(practice)message('연습 · 오른쪽 → 아래 → 왼쪽');
  else if(!greeted){greeted=true;message('사랑합니다! · '+FieldWeather.hues[activeWeather]);if(sound){greeting??=new Audio('greeting.mp3');greeting.volume=.37;greeting.currentTime=0;greeting.play().catch(()=>{});}}
  else if(kind!=='single')message('오늘의 운동장 · '+FieldWeather.hues[activeWeather]);
 }
 function donePractice(){
  store.seen=true;put(key,store);first=false;fixStartLabel();
  if(autoPractice)start(false);
  else{home();$('instruction').textContent='연습 완료. 원하는 경기 모드에서 시작하세요.';}
 }
 function home(){
  ceremony?.stop();ceremony=null;story=null;stage=1;progress=null;
  stopClaimVoice();ambience(false);syncWeatherPicker();g=new Match({seed:9});views=[];mode='entry';resultOpen=false;paused=false;resetMovement();acc=0;lastSecond=null;
  $('event').hidden=true;$('instruction').textContent=baseHint;
  rebuildRivals();modeLayer();paintOwners();hud();fixStartLabel();$('start').focus({preventScroll:true});
 }
 function recordKey(){return kind==='single'?'single':kind==='team'?'team':'story';}
 function finish(){
  if(mode==='practice'){donePractice();return;}
  ambience(false);mode='result';resultOpen=true;paused=false;$('event').hidden=true;
  const rows=g.result.rank,p=rows.find(r=>r.id===0),draw=rows.filter(r=>r.rank===1).length>1,won=p.rank===1;
  const percentage=r=>r.area/g.size*100;
  // 별명을 저장하지 않아도 이 기기 최고 점령률은 자동 저장한다(로비 「내 최고」에 반영, 이 기기 전용).
  // 서버·원격 제출은 없고, 별명은 기존 규칙대로 「저장」을 눌렀을 때만 이름으로 붙는다.
  const rk=recordKey(),myArea=percentage(p);
  store.modeBests??={};
  const prevBest=rk==='single'?store.best:store.modeBests[rk];
  const autoBest=recordWins(myArea,p.score,prevBest);
  let bestKept=true;
  if(autoBest){
   const entry={nick:validName(store.nick)?store.nick:'',area:myArea,score:p.score,cuts:p.cuts,combo:p.combo,rank:p.rank};
   if(rk==='single')store.best=entry;else store.modeBests[rk]=entry;
   bestKept=put(key,store);savedBest();
  }
  autoSavedBest=autoBest;
  let note='',resultCaption=stageCaption();
  if(kind==='story'){
   resultCaption=leagueLabel(story.current.label);
   const outcome=story.recordStandings(rows.map(r=>({id:r.id,area:percentage(r)})));
   progress=outcome?.status;
   if(outcome?.match.phase==='league'){
    const brief=(story.leagueDone?'리그 최종 ':'리그 현재 ')+outcome.rank+'위 · 이번 경기 승점 +'+(outcome.points/10).toFixed(1);
    note=brief+' · '+(story.current?.phase==='final'?'결승 직행!':story.current?.phase==='semi'?'준결승 진출!':story.current?'다음 리그 경기로 이어져요.':'상위 3팀이 플레이오프에 진출했어요.');
    setText('resultTitle','리그 경기 끝 · '+p.rank+'위예요');
   }else{
    note=progress==='advanced'?'다음은 리그 1위와 결승이에요.':progress==='champion'?(story.team.grade?story.team.grade+'학년 '+story.team.department:story.team.label)+', 우승 축하해요! 오늘 운동장은 여러분 거예요.':'최종 우승 · '+(story.champion?.label||'미정');
    setText('resultTitle',progress==='champion'?'우리 팀 우승!':won?'결승 진출!':p.rank+'위로 경기 종료');
   }
   refreshBracket(true);
  }else{
   progress=stage<3&&p.rank<=2?'advanced':null;
   note=progress?'2위 이내 달성! 다음 단계로 진출해요.':
    stage<3?'2위 안에 들면 다음 단계로 넘어가요.':won?'3단계 우승!':'3단계 경기를 마쳤어요.';
   setText('resultTitle',won?(draw?'공동 1위':'운동장 점령 성공!'):p.rank+'위로 경기 종료');
  }
  const finishTags={majority:'50% 이상 점령',time:'90초 종료',overtime:'동률 연장 승부',tiebreak:'연장 종료 · 점수·차단·목숨 순 (완전 동률은 추첨)'};
  setText('resultLabel',resultCaption+' · '+finishTags[g.result.reason]);
  $('roundNote').hidden=false;setText('roundNote',note);
  setText('retry',progress==='advanced'?(kind==='story'?'다음 경기 보기':'다음 단계'):kind==='story'?'새 리그 시작':stage===3?'1단계부터 다시':'이 단계 다시하기');
  setText('resultStats',(g.paired?'팀 ':'')+'점령 '+percentage(p).toFixed(1)+'% · 상대 꼬리 차단 '+p.cuts+'회 · '+(g.paired?'우리 팀 꼬리 끊김 ':'내 꼬리 끊김 ')+p.cutTaken+'회 · 최고 콤보 '+(p.combo?'×'+p.combo:'—')+' · '+p.score.toLocaleString()+'점');
  $('standing').replaceChildren(...rows.map(r=>{
   const li=document.createElement('li'),n=document.createElement('span'),v=document.createElement('b');
   n.textContent=r.rank+'위 '+r.name;v.textContent=percentage(r).toFixed(1)+'%';li.classList.toggle('mine',r.id===0);li.append(n,v);return li;
  }));
  const nick=[store.nick,...common.map(k=>get(k,{}).nick)].find(validName)||'';
  $('nick').value=nick;$('save').disabled=false;
  setText('saveStatus',!bestKept?'이 기기에는 기록을 저장하지 못했어요. 브라우저의 사생활 보호 모드를 꺼 보세요.':autoBest?(validName(store.nick)?'기기 최고 점령률을 '+store.nick+' 이름으로 저장했어요':'기기에 최고 점령률을 저장했어요 · 별명을 저장하면 이름도 남아요'):'별명을 저장하면 이 기기 최고 기록에 이름이 남아요');
  hud();
  if(progress==='champion'&&window.FieldCeremony){
   stopClaimVoice();stopFieldSounds();
   mode='ceremony';resultOpen=false;modeLayer();
   ceremony=FieldCeremony.start({arena,teamLabel:story.team.label,sound:()=>sound&&store.bgm!==false,audioContext:audio,onDone:()=>{
    ceremony=null;mode='result';resultOpen=true;modeLayer();$('retry').focus({preventScroll:true});
   }});
  }else{
   modeLayer();
   beep(won?[[440,.11,0,.26],[554,.10,.15,.29],[660,.11,.3,.43]]:[[330,.07,0,.24],[277,.05,.15,.28]],'triangle');
   $('retry').focus({preventScroll:true});
  }
 }
 function setResult(open){
  if(mode!=='result')return;
  resultOpen=open;modeLayer();(open?$('dismissResult'):$('showResult')).focus({preventScroll:true});
 }
 function advance(now){
  let changed=false;
  if(turns.length){
   const next=turns.shift(),runner=g.teams[0];
   if(!(runner.trail.length&&runner.dir!==null&&(runner.dir+2)%4===next))heading=next;
   showHeading();
  }
  const direction=heading;
  const before=g.teams.map(t=>({pos:t.pos,trail:t.trail,origin:t.trailOrigin,chalk:t.trail.length>0}));
  g.tick(direction);
  const movers=[];
  for(const t of g.teams){
   const old=before[t.id];setView(t,old,g.frame*STEP);if(t.lives&&t.pos!==old.pos&&g.next(old.pos,t.dir)===t.pos){
    const chalk=old.chalk||t.trail.length>0;
    atmosphere.footprint((px(old.pos)+px(t.pos))*.5,(py(old.pos)+py(t.pos))*.5,t.dir,chalk,t.id);movers.push({id:t.id,chalk});
   }
  }
  if(movers.length&&(lastStep<0||now-lastStep>=130)){footstep(movers[0].id);lastStep=now;}
  const chalk=movers.find(t=>t.chalk);
  if(chalk&&(lastChalk<0||now-lastChalk>=154)){chalkSound(chalk.id);lastChalk=now;}

  for(const e of g.events){
   if(e.type==='claim'){
    changed=true;pulse.push({at:now,cells:e.cells,id:e.id});
    if(e.stolen>0)playClaimVoice();
    if(e.id===0){
     pointGuide=false;
     message('점령 +'+e.cells.length+'칸 · ×'+e.combo+(e.risk?' · 배짱 '+e.risk+'%':'')+' · '+(e.risk>=60?'크게 질렀는데 성공했어요!':e.risk>=30?'배짱 있게 넓혔어요':'작게 단단히 챙겼어요'));
     if(e.stolen>0)stolenCue();
     beep([[525,.08,0,.19],[660,.077,.076,.20],[e.combo===3?960:784,.07,.15,.24]],'triangle');
     comboCue(e.combo,e.stolen>0);
     if(mode==='practice')$('instruction').textContent='점령 성공! 더 크게 돌아오면 배짱이 더 차요.';
    }
   } else if(e.type==='overtime'){
    message('동률! 15초 연장 · 먼저 앞서는 팀이 승리해요.');
   } else if(e.type==='cut'){
    views[e.id]=null;
    if(e.id===0){
     const trailLength=before[0].trail.length;
     turns=[];resetMovement();message(!e.lives?'목숨을 다 썼어요 · 남은 경기는 지켜봐요':trailLength>0?(trailLength>=15?'긴 꼬리 '+trailLength+'칸이 끊겼어요 · 다음엔 짧게 돌아와 선을 닫아 봐요':'짧은 꼬리가 끊겼어요 · 내 땅에서 다시 시작해요'):'밖에서 꼬리가 끊겼어요 · 작게 돌아와 선을 닫아 봐요',true);
     beep([[210,.1,0,.18],[142,.07,.085,.24]],'triangle');blockedCue();lifeCue(e.lives);
    }else if(g.teams[e.by]?.faction===0){message('상대 꼬리 차단! · 상대 흐름을 끊었어요');beep([[570,.06,0,.21],[740,.055,.1,.18]]);blockCue();}
   }
  }
  if(changed)paintOwners();
  hud();if(g.result)finish();
 }
 function setPause(v){
  if(!['play','practice'].includes(mode))return;
  paused=v;turns=[];if(v){stopClaimVoice();views=[];}resetMovement();acc=0;then=performance.now();modeLayer();ambience(!v&&mode==='play');
  if(v)$('resume').focus({preventScroll:true});
  else if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
 }
 function frame(now){
  const dt=then?Math.max(0,now-then):0;then=now;
  if(!paused&&!document.hidden&&['play','practice'].includes(mode)){
   cheerTime+=Math.min(dt,60);atmosphere.tick(dt);acc+=Math.min(dt,400);
   while(acc>=STEP&&!paused&&['play','practice'].includes(mode)){acc-=STEP;advance(now);}
  }
  if(eventUntil&&now>eventUntil){$('event').hidden=true;eventUntil=0;}
  draw(now);requestAnimationFrame(frame);
 }
 const map={arrowup:0,w:0,arrowright:1,d:1,arrowdown:2,s:2,arrowleft:3,a:3};
 window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  const k=e.key.toLowerCase();
  if(k==='escape'&&mode==='result'&&resultOpen){e.preventDefault();setResult(false);return;}
  if(e.target.closest?.('input,textarea,select'))return;
  if(map[k]!==undefined&&['play','practice'].includes(mode)&&!paused){e.preventDefault();if(!e.repeat){steer(map[k]);unlock();}}
  if(k==='escape'&&['play','practice'].includes(mode)){e.preventDefault();setPause(!paused);}
 });
 const arena=$('arena'),joystick=$('joystick');
 const dock=$('joystickDock'),dockToggle=$('stickDockToggle');
 const arrows=[...joystick.querySelectorAll('[data-dir]')];
 let dockWanted=false;
 try{dockWanted=localStorage.getItem('seogwang.field.dpad-dock')==='1';}catch{}
 function resetMovement(){for(const b of arrows)b.classList.remove('is-down');}
 function showHeading(){const now=turns.length?turns[turns.length-1]:heading;for(const b of arrows)b.classList.toggle('is-heading',Number(b.dataset.dir)===now);}
 function steer(dir){
  if(paused||!['play','practice'].includes(mode))return;
  const runner=g.teams[0];
  // 한 칸 가는 사이에 두 번 꺾어도 둘 다 기억한다. 되돌아가기 금지는 바로 앞에 정한 방향으로 본다.
  const last=turns.length?turns[turns.length-1]:runner.dir;
  if(runner.trail.length&&last!==null&&(last+2)%4===dir)return;
  if(turns.length&&last===dir)return;
  if(turns.length>1)turns[1]=dir;else turns.push(dir);
  showHeading();
 }
 // The dock is portrait-only: in landscape the direction pad always floats inside the arena,
 // and rotating/resizing re-parents it so the pad is never left outside the visible field.
 function stickDockAllowed(){return !window.matchMedia('(orientation:landscape)').matches;}
 function syncStickDock(){
  const useDock=dockWanted&&stickDockAllowed();
  const destination=useDock?dock:arena;
  if(joystick.parentElement!==destination){
   resetMovement();
   if(useDock)dock.append(joystick);else arena.insertBefore(joystick,$('countdown'));
  }
  dock.hidden=!useDock||joystick.hidden;
  dockToggle.setAttribute('aria-pressed',String(dockWanted));
  dockToggle.textContent=dockWanted?'방향키 위로 ↑':'방향키 아래로 ↓';
  showHeading();
 }
 dockToggle.addEventListener('click',()=>{
  dockWanted=!dockWanted;
  try{localStorage.setItem('seogwang.field.dpad-dock',dockWanted?'1':'0');}catch{}
  syncStickDock();
 });
 for(const button of arrows){
  button.addEventListener('pointerdown',e=>{
   if(e.button!==0||joystick.hidden)return;
   e.preventDefault();
   try{button.setPointerCapture(e.pointerId);}catch{}
   button.classList.add('is-down');unlock();steer(Number(button.dataset.dir));
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>button.classList.remove('is-down'));
  button.addEventListener('click',e=>{if(e.detail===0){unlock();steer(Number(button.dataset.dir));}});
 }
 for(const type of ['selectstart','contextmenu','dragstart'])document.addEventListener(type,e=>{
  if(!(e.target.nodeType===1?e.target:e.target.parentElement)?.closest('input,textarea,select,[contenteditable]')&&e.cancelable)e.preventDefault();
 },true);
 window.addEventListener('blur',resetMovement);
 const resyncStickDock=()=>{resetMovement();syncStickDock();};
 window.addEventListener('orientationchange',resyncStickDock);window.addEventListener('resize',syncStickDock);
 $('sound').addEventListener('click',()=>{sound=!sound;if(!sound){stopClaimVoice();stopFieldSounds();}store.sound=sound;put(key,store);fixSound();unlock();ambience(mode==='play'&&!paused);});
 $('storyTeam').replaceChildren(...FieldStory.TEAMS.map(t=>new Option(t.label,t.key)));
 for(const button of document.querySelectorAll('.mode-picker [data-kind]'))button.addEventListener('click',()=>selectKind(button.dataset.kind));
 function simulateStory(lineup,match){
  const model=new Match({kind:'story',seed:(Math.random()*2**32)>>>0,level:match.stage,storyFinal:lineup.length===4,labels:lineup.map(t=>t.label),grades:lineup.map(t=>t.grade)});
  while(!model.result)model.tick(null,true);
  return model.result.rank.map(r=>({id:r.id,area:r.area/model.size*100}));
 }
 function newStory(){unlock();story=FieldStory.create($('storyTeam').value,Math.random,simulateStory);showStoryIntro();}
 $('start').addEventListener('click',()=>kind==='story'?newStory():start(first,first));
 $('storyPlay').addEventListener('click',()=>start(false));$('storyBack').addEventListener('click',home);
 $('practice').addEventListener('click',()=>start(true,false));
 $('skip').addEventListener('click',donePractice);
 $('dismissResult').addEventListener('click',()=>setResult(false));
 $('showResult').addEventListener('click',()=>setResult(true));
 let backdropDown=false;
 $('result').addEventListener('pointerdown',e=>{backdropDown=e.target===$('result');});
 $('result').addEventListener('click',e=>{if(e.target===$('result')&&backdropDown)setResult(false);backdropDown=false;});
 $('retry').addEventListener('click',()=>{
  if(kind==='story')return progress==='advanced'?showStoryIntro():newStory();
  if(progress==='advanced')stage++;
  else if(stage===3)stage=1;
  start(false);
 });$('menu').addEventListener('click',home);
 $('pause').addEventListener('click',()=>setPause(true));$('resume').addEventListener('click',()=>{unlock();setPause(false);});$('exit').addEventListener('click',home);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)setPause(true);then=performance.now();});
 $('recordForm').addEventListener('submit',e=>{
  e.preventDefault();if(mode!=='result'||resultSaved)return;
  const name=$('nick').value.trim();
  if(!validName(name)){setText('saveStatus','별명은 실명·학번 없이 2~12자, 한글·영문·숫자로 적어 주세요.');return;}
  const p=g.result.rank.find(x=>x.id===0),area=p.area/g.size*100;store.nick=name;
  const rk=recordKey();store.modeBests??={};
  const best=rk==='single'?store.best:store.modeBests[rk];
  // 별명 없이 자동 저장된 이번 판 최고 기록에는 이름만 붙인다. 아니면 기존처럼 새 최고 기록을 저장한다.
  const attach=autoSavedBest&&best&&area===best.area&&p.score===best.score;
  if(attach||recordWins(area,p.score,best)){
   const entry={nick:name,area,score:p.score,cuts:p.cuts,combo:p.combo,rank:p.rank};
   if(rk==='single')store.best=entry;else store.modeBests[rk]=entry;
   setText('saveStatus','이 기기에 새 '+nameFor[rk]+' 최고 기록을 저장했어요.');
  } else setText('saveStatus','이전 최고 기록이 그대로 남아 있어요. 다음 판에서 넘어 봐요.');
  const ok=put(key,store);
  if(!ok)setText('saveStatus','이번 판 기록은 이 화면에 남아 있어요.');
  resultSaved=true;$('save').disabled=true;savedBest();
 });
 Object.defineProperty(window,'__fieldReview',{value:()=>({mode,kind,stage,story:story?{opponent:story.opponent?.label,champion:story.champion?.label,round:story.current?.label,eliminated:story.eliminated}:null,progress,frame:g.frame,limit:g.limit,resultOpen,seated:mode==='result'&&!resultOpen,teams:g.teams.map(t=>({faction:t.faction,sex:t.sex,pos:t.pos,trail:t.trail.length,lives:t.lives,claims:t.claims,cuts:t.cuts,cutTaken:t.cutTaken})),atmosphere:atmosphere.state(),audio:{bgm:bgm?.getAttribute('src')??null,musicPlaying:!!bgm&&!bgm.paused,rainPlaying:!!rainAmbience&&!rainAmbience.paused},sound:{...soundCounts},win:g.result?.reason})});
 fixStartLabel();rebuildRivals();modeLayer();paintOwners();hud();requestAnimationFrame(frame);
})();
