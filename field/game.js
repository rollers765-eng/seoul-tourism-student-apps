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
   o.connect(g);g.connect(audio.destination);o.start(at);o.stop(at+length+.02);
  });
 };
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
 function savedBest(){$('record').textContent=store.best?'기기 최고 · '+store.best.nick+' · '+store.best.area.toFixed(1)+'%':'';}
 savedBest();
 let g=new Match({seed:9}),mode='entry',paused=false,acc=0,then=0,eventUntil=0,pulse=[],lastSecond=null,pointGuide=true,resultSaved=false;
 let first=!seen, autoPractice=false;
 let kind='single',stage=1,story=null,progress=null,ceremony=null;
 const levels=['기초 연습','영역 경쟁','결승 도전'];
 const nameFor={single:'싱글',team:'팀플',story:'스토리'};
 let views=[];
 const heldKeys=new Map();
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
 function settlePlayer(){
  const v=views[0];if(!v||heldKeys.size||stickHeading!==null)return;
  const clock=viewClock();
  if(v.at+v.duration-clock<=65)return;
  const from=viewAt(v,clock);
  Object.assign(v,{x:from.x,y:from.y,at:clock,duration:65,diagonal:false,via:from.beforeCorner?v.via:null});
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
   else if(t<=5)beep([[560,.06,0,.13]]);
  }
  lastSecond=t;
 }
 function message(text,warning=false){
  $('event').classList.toggle('warning',warning);setText('event',text);$('event').hidden=false;eventUntil=performance.now()+1600;
 }
 const baseHint='운동장에서 누르고 밀면 이동해요. 손을 떼면 멈춰요.';
 const stageCaption=()=>nameFor[kind]+' '+stage+'단계 · '+levels[stage-1];
 function selectKind(value){
  kind=value;stage=1;story=null;progress=null;
  for(const button of document.querySelectorAll('.mode-picker [data-kind]'))button.setAttribute('aria-pressed',String(button.dataset.kind===kind));
  $('storyTeamPicker').hidden=kind!=='story';syncWeatherPicker();
  setText('modeDesc',kind==='story'?'학년과 학과를 골라 9개 팀 토너먼트에 출전하세요. 2 대 2 예선을 통과한 네 팀이 결승에서 한꺼번에 겨뤄요.':kind==='team'?'남학생과 여학생이 한 팀이에요. AI 단짝과 땅을 공유하고 1·2단계에서 2위 안에 들면 진출해요.':'작게 점령하는 데서 시작해 3단계까지 도전하세요. 1·2단계는 2위 안에 들면 진출해요.');
 }
 function refreshBracket(expanded){
  if(!story)return;
  story.render($('storyBoard'));$('storyBoardBox').open=expanded;
 }
 function showStoryIntro(){
  if(!story?.current||!story.opponent)return home();
  stopClaimVoice();ambience(false);syncWeatherPicker();mode='storyIntro';paused=false;resultOpen=false;views=[];
  const lineup=story.lineup,final=story.current.id==='final';
  g=new Match({kind:'story',seed:9,storyFinal:final,labels:lineup.map(t=>t.label),grades:lineup.map(t=>t.grade)});
  setText('storyRound',story.current.label+' · 단판 승부');
  setText('storyOurs',story.team.label);
  const opponents=lineup.slice(1).map((t,i)=>{
   const row=document.createElement('span');row.textContent=t.label;row.style.color=cols[i+1];return row;
  });
  $('storyTheirs').replaceChildren(...opponents);
  $('storyIntro').classList.toggle('four-way',final);
  setText('storyLine',final?'네 팀이 한 운동장에서 동시에 뛰어요. 1위 팀이 우승합니다.':
   '단짝과 서로의 선을 지키며 결승 한 자리를 노려 보세요.');
  setText('storyFormat',(final?'2 대 2 대 2 대 2 · 8명':'2 대 2')+' · 90초 단판');
  $('event').hidden=true;rebuildRivals();modeLayer();paintOwners();hud();refreshBracket(true);$('storyPlay').focus({preventScroll:true});
 }
 function start(practice=false,automatic=false){
  stopClaimVoice();unlock();mode=practice?'practice':'play';
  const opts={kind,level:stage,seed:Date.now(),practice};
  if(!practice&&kind==='story'){
   opts.level=Math.min(3,story.current.stage);
   opts.storyFinal=story.current.id==='final';
   opts.labels=story.lineup.map(t=>t.label);opts.grades=story.lineup.map(t=>t.grade);
  }
  g=new Match(opts);pointGuide=practice;autoPractice=automatic;
  views=[];resetMovement();acc=0;pulse=[];lastSecond=null;paused=false;resultSaved=false;progress=null;
  resultOpen=false;ambience(false);
  if(bgm)bgm.currentTime=0;if(rainAmbience)rainAmbience.currentTime=0;
  refreshWeather(FieldWeather.pick(kind,weatherChoice.value,practice));lastStep=-1;lastChalk=-1;soundCounts.steps=soundCounts.chalk=0;ambience(!practice);
  $('event').hidden=true;$('instruction').textContent=practice?'오른쪽으로 나가 아래로 한 칸 이상, 왼쪽으로 돌아와 선을 닫아 보세요.':
   (kind==='story'?story.current.label:stageCaption())+(g.paired?' · AI 단짝과 같은 색 땅을 공유해요.':' · 내 색 밖에서는 꼬리가 노출돼요.');
  rebuildRivals();modeLayer();paintOwners();hud();
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  if(practice)message('연습 · 오른쪽 → 아래 → 왼쪽');
  else if(!greeted){greeted=true;message('사랑합니다! · '+FieldWeather.hues[activeWeather]);if(sound){greeting??=new Audio('greeting.mp3');greeting.volume=.37;greeting.currentTime=0;greeting.play().catch(()=>{});}}
  else if(kind!=='single')message('오늘의 운동장 · '+FieldWeather.hues[activeWeather]);
 }
 function donePractice(){
  store.seen=true;put(key,store);first=false;
  if(autoPractice)start(false);
  else{home();$('instruction').textContent='연습 완료. 원하는 경기 모드에서 시작하세요.';}
 }
 function home(){
  ceremony?.stop();ceremony=null;story=null;stage=1;progress=null;
  stopClaimVoice();ambience(false);syncWeatherPicker();g=new Match({seed:9});views=[];mode='entry';resultOpen=false;paused=false;resetMovement();acc=0;lastSecond=null;
  $('event').hidden=true;$('instruction').textContent=baseHint;
  rebuildRivals();modeLayer();paintOwners();hud();$('start').focus({preventScroll:true});
 }
 function recordKey(){return kind==='single'?'single':kind==='team'?'team':'story';}
 function finish(){
  if(mode==='practice'){donePractice();return;}
  ambience(false);mode='result';resultOpen=true;paused=false;$('event').hidden=true;
  const rows=g.result.rank,p=rows.find(r=>r.id===0),draw=rows.filter(r=>r.rank===1).length>1,won=p.rank===1;
  const percentage=r=>r.area/g.size*100;
  let note='',resultCaption=stageCaption();
  if(kind==='story'){
   resultCaption=story.current.label;
   const outcome=story.recordStandings(rows.map(r=>({id:r.id,area:percentage(r)})));
   progress=outcome?.status;
   note=progress==='advanced'?'다음 경기로! 운동장 아래 대진표에서 결승 진출 팀을 확인하세요.':
    progress==='champion'?story.team.label+' 우승!':'여기까지 잘 싸웠어요. 대진표에서 우승팀을 확인해 보세요.';
   setText('resultTitle',progress==='champion'?'우리 팀 우승!':won?'다음 라운드 진출':story.champion?.label+' 우승!');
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
  setText('retry',progress==='advanced'?(kind==='story'?'다음 대진 보기':'다음 단계'):kind==='story'?'새 토너먼트':stage===3?'1단계부터 다시':'이 단계 다시하기');
  setText('resultStats',(g.paired?'팀 ':'')+'점령 '+percentage(p).toFixed(1)+'% · 상대 꼬리 차단 '+p.cuts+'회 · '+(g.paired?'우리 팀 꼬리 끊김 ':'내 꼬리 끊김 ')+p.cutTaken+'회 · 최고 콤보 '+(p.combo?'×'+p.combo:'—')+' · '+p.score.toLocaleString()+'점');
  $('standing').replaceChildren(...rows.map(r=>{
   const li=document.createElement('li'),n=document.createElement('span'),v=document.createElement('b');
   n.textContent=r.rank+'위 '+r.name;v.textContent=percentage(r).toFixed(1)+'%';li.classList.toggle('mine',r.id===0);li.append(n,v);return li;
  }));
  const nick=[store.nick,...common.map(k=>get(k,{}).nick)].find(validName)||'';
  $('nick').value=nick;$('save').disabled=false;setText('saveStatus','이 기록은 공유 순위에 올라가지 않아요.');
  hud();
  if(progress==='champion'&&window.FieldCeremony){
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
  const direction=stickPointer!==null?stickHeading:Array.from(heldKeys.values()).at(-1)??null;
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
     message('점령 +'+e.cells.length+'칸 · ×'+e.combo+(e.risk?' · 배짱 '+e.risk+'%':''));
     beep([[525,.08,0,.19],[660,.077,.076,.20],[e.combo===3?960:784,.07,.15,.24]],'triangle');
     if(mode==='practice')$('instruction').textContent='점령 성공! 더 크게 돌아와 배짱 게이지를 채워 보세요.';
    }
   } else if(e.type==='overtime'){
    message('동률! 15초 연장 · 먼저 앞서는 팀이 승리해요.');
   } else if(e.type==='cut'){
    views[e.id]=null;
    if(e.id===0){
     resetMovement();message(e.lives?'꼬리가 끊겼어요 · 내 땅에서 다시 시작':'목숨 소진 · 최종 점령률 관전',true);
     beep([[210,.1,0,.18],[142,.07,.085,.24]],'triangle');
    }else if(g.teams[e.by]?.faction===0){message('상대 꼬리 차단!');beep([[570,.06,0,.21],[740,.055,.1,.18]]);}
   }
  }
  if(changed)paintOwners();
  hud();if(g.result)finish();
 }
 function setPause(v){
  if(!['play','practice'].includes(mode))return;
  paused=v;if(v){stopClaimVoice();views=[];}resetMovement();acc=0;then=performance.now();modeLayer();ambience(!v&&mode==='play');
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
  if(map[k]!==undefined&&['play','practice'].includes(mode)&&!paused){e.preventDefault();if(!e.repeat&&!heldKeys.has(k)){heldKeys.set(k,map[k]);unlock();}}
  if(k==='escape'&&['play','practice'].includes(mode)){e.preventDefault();setPause(!paused);}
 });
 window.addEventListener('keyup',e=>{if(heldKeys.delete(e.key.toLowerCase()))settlePlayer();});
 const arena=$('arena'),joystick=$('joystick'),knob=$('joystickKnob');
 const dock=$('joystickDock'),dockToggle=$('stickDockToggle'),portrait=matchMedia('(orientation:portrait)');
 let stickPointer=null,stickHeading=null,stickCapture=null,stickOrigin=null,stickRadius=0;
 let dockWanted=false;
 try{dockWanted=localStorage.getItem('seogwang.field.dock')==='1';}catch{}
 function syncStickDock(){
  const docked=portrait.matches&&dockWanted,destination=docked?dock:arena;
  if(joystick.parentElement!==destination){
   resetStick();
   if(docked)dock.append(joystick);else arena.insertBefore(joystick,$('countdown'));
  }
  dock.hidden=!docked||joystick.hidden;
  dockToggle.setAttribute('aria-pressed',String(docked));
  dockToggle.textContent=docked?'조이스틱을 운동장 위로 올리기':'조이스틱을 화면 아래로 내리기';
 }
 dockToggle.addEventListener('click',()=>{
  dockWanted=!dockWanted;
  try{localStorage.setItem('seogwang.field.dock',dockWanted?'1':'0');}catch{}
  syncStickDock();
 });
 if(portrait.addEventListener)portrait.addEventListener('change',syncStickDock);
 else portrait.addListener(syncStickDock);
 function resetMovement(){heldKeys.clear();resetStick();}
 function resetStick(e){
  if(e&&stickPointer!==e.pointerId)return;
  const id=stickPointer,capture=stickCapture;
  stickPointer=stickHeading=stickCapture=stickOrigin=null;
  joystick.dataset.active='false';delete joystick.dataset.direction;knob.style.transform='';
  delete joystick.dataset.floating;joystick.style.left='';joystick.style.top='';
  settlePlayer();
  try{if(id!==null&&capture?.hasPointerCapture(id))capture.releasePointerCapture(id);}catch{}
 }
 const sectors=[DIR.right,DIR.downRight,DIR.down,DIR.downLeft,DIR.left,DIR.upLeft,DIR.up,DIR.upRight];
 function moveStick(e){
  if(e.pointerId!==stickPointer||!stickOrigin)return;
  if(e.cancelable)e.preventDefault();
  const x=e.clientX-stickOrigin.x,y=e.clientY-stickOrigin.y;
  const radius=stickRadius,length=Math.hypot(x,y),ratio=Math.min(1,radius/Math.max(1,length));
  knob.style.transform='translate(calc(-50% + '+ (x*ratio).toFixed(1)+'px),calc(-50% + '+(y*ratio).toFixed(1)+'px))';
  if(length<radius*.43){stickHeading=null;delete joystick.dataset.direction;settlePlayer();return;}
  const a=Math.atan2(y,x),n=Math.PI/4;
  const previous=sectors.indexOf(stickHeading);
  if(previous>=0&&Math.abs(Math.atan2(Math.sin(a-previous*n),Math.cos(a-previous*n)))<n*.61)return;
  const h=sectors[(Math.round(a/n)+8)%8];
  if(h!==stickHeading){stickHeading=h;joystick.dataset.direction=String(h);}
 }
 function beginStick(e,floating){
  if(paused||joystick.hidden||e.button!==0||stickPointer!==null)return;
  if(floating&&(joystick.parentElement!==arena||!['touch','pen'].includes(e.pointerType)))return;
  if(e.cancelable)e.preventDefault();
  unlock();stickPointer=e.pointerId;stickCapture=e.currentTarget;joystick.dataset.active='true';
  const r=joystick.getBoundingClientRect();stickRadius=r.width*.30;
  if(floating){
   const bounds=arena.getBoundingClientRect(),limit=(v,size,width)=>Math.max(0,Math.min(v-width/2,size-width));
   joystick.dataset.floating='true';
   joystick.style.left=limit(e.clientX-bounds.left-arena.clientLeft,arena.clientWidth,r.width)+'px';
   joystick.style.top=limit(e.clientY-bounds.top-arena.clientTop,arena.clientHeight,r.height)+'px';
   // Even if the ring is visually clamped at the arena edge, the first touch is neutral.
   stickOrigin={x:e.clientX,y:e.clientY};
  }else stickOrigin={x:r.left+r.width/2,y:r.top+r.height/2};
  try{stickCapture.setPointerCapture(e.pointerId);}catch{}
  moveStick(e);
 }
 joystick.addEventListener('pointerdown',e=>beginStick(e,false));
 canvas.addEventListener('pointerdown',e=>beginStick(e,true));
 window.addEventListener('pointermove',moveStick,{capture:true,passive:false});
 window.addEventListener('pointerup',resetStick,true);
 for(const type of ['pointercancel','lostpointercapture'])window.addEventListener(type,e=>resetStick(e),true);
 for(const type of ['touchstart','touchmove']){
  joystick.addEventListener(type,e=>{if(e.cancelable)e.preventDefault();},{passive:false});
  canvas.addEventListener(type,e=>{if(!joystick.hidden&&joystick.parentElement===arena&&e.cancelable)e.preventDefault();},{passive:false});
 }
 for(const type of ['selectstart','contextmenu','dragstart'])document.addEventListener(type,e=>{
  if(!(e.target.nodeType===1?e.target:e.target.parentElement)?.closest('input,textarea,select,[contenteditable]')&&e.cancelable)e.preventDefault();
 },true);
 window.addEventListener('blur',resetMovement);window.addEventListener('orientationchange',resetMovement);
 $('sound').addEventListener('click',()=>{sound=!sound;if(!sound)stopClaimVoice();store.sound=sound;put(key,store);fixSound();unlock();ambience(mode==='play'&&!paused);});
 $('storyTeam').replaceChildren(...FieldStory.TEAMS.map(t=>new Option(t.label,t.key)));
 for(const button of document.querySelectorAll('.mode-picker [data-kind]'))button.addEventListener('click',()=>selectKind(button.dataset.kind));
 function newStory(){unlock();story=FieldStory.create($('storyTeam').value);showStoryIntro();}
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
  if(!best||area>best.area||(area===best.area&&p.score>best.score)){
   const entry={nick:name,area,score:p.score,cuts:p.cuts,combo:p.combo,rank:p.rank};
   if(rk==='single')store.best=entry;else store.modeBests[rk]=entry;
   setText('saveStatus','이 기기에 새 '+nameFor[rk]+' 최고 기록을 저장했어요.');
  } else setText('saveStatus','이전 최고 기록을 유지했어요.');
  const ok=put(key,store);
  if(!ok)setText('saveStatus','브라우저가 저장을 막아 이 페이지에서만 기록이 유지돼요.');
  resultSaved=true;$('save').disabled=true;savedBest();
 });
 Object.defineProperty(window,'__fieldReview',{value:()=>({mode,kind,stage,story:story?{opponent:story.opponent?.label,champion:story.champion?.label,round:story.current?.label,eliminated:story.eliminated}:null,progress,frame:g.frame,limit:g.limit,resultOpen,seated:mode==='result'&&!resultOpen,teams:g.teams.map(t=>({faction:t.faction,sex:t.sex,pos:t.pos,trail:t.trail.length,lives:t.lives,claims:t.claims,cuts:t.cuts,cutTaken:t.cutTaken})),atmosphere:atmosphere.state(),audio:{bgm:bgm?.getAttribute('src')??null,musicPlaying:!!bgm&&!bgm.paused,rainPlaying:!!rainAmbience&&!rainAmbience.paused},sound:{...soundCounts},win:g.result?.reason})});
 rebuildRivals();modeLayer();paintOwners();hud();requestAnimationFrame(frame);
})();
