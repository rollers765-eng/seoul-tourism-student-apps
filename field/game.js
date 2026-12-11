(function(){
 'use strict';
 const {Match,Series,DIR,STEP,clamp}=FieldRules;
 const $=id=>document.getElementById(id);
 const canvas=$('field'),ctx=canvas.getContext('2d');
 const bw=canvas.width,bh=canvas.height,GW=38,GH=24;
 const yard={x:49,y:128,w:544,h:531},cellW=yard.w/GW,cellH=yard.h/GH;
 const cols=['#d7ff79','#ff8e7c','#7edbff','#ceafff'];
 const teams=['나','돌파형','견제형','수비형'];
 const suits=['#805135','#9d443d','#263f70','#594177'];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const base=document.createElement('canvas');base.width=bw;base.height=bh;
 const b=base.getContext('2d');
 const overlay=document.createElement('canvas');overlay.width=bw;overlay.height=bh;
 const oc=overlay.getContext('2d');
 const px=i=>yard.x+(i%GW+.5)*cellW,py=i=>yard.y+(Math.floor(i/GW)+.5)*cellH;
 const round=(c,x,y,w,h,r)=>{
  c.beginPath();
  if(c.roundRect)c.roundRect(x,y,w,h,r);
  else{c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
 };
 const fillRound=(c,x,y,w,h,r,color)=>{round(c,x,y,w,h,r);c.fillStyle=color;c.fill();};
 const strokeRound=(c,x,y,w,h,r,color,s)=>{round(c,x,y,w,h,r);c.strokeStyle=color;c.lineWidth=s;c.stroke();};
 const seg=(c,points,color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();};
 const groundLabel=(c,name,x,y,w)=>{
  fillRound(c,x-w/2,y-14,w,28,7,'#172923f2');
  strokeRound(c,x-w/2,y-14,w,28,7,'#e8d3a38c',1);
  c.fillStyle='#fff1d5';c.textAlign='center';c.textBaseline='middle';
  c.font='800 18px system-ui, sans-serif';c.fillText(name,x,y);
 };
 function paintField(){
  const sky=b.createLinearGradient(0,0,0,bh);
  sky.addColorStop(0,'#344b3e');sky.addColorStop(1,'#182e2d');
  b.fillStyle=sky;b.fillRect(0,0,bw,bh);
  let seed=811;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const {x,y,w,h}=yard, right=x+w, bottom=y+h;
  fillRound(b,12,93,630,622,22,'#32463a');
  // Downhill bends away from the rear gate; it never enters the board.
  const road=[[683,86],[676,139],[682,278],[690,412],[668,529],[657,607],[683,679],[740,737]];
  b.lineCap='round';b.lineJoin='round';
  seg(b,road,'#1b2b2b',48);seg(b,road,'#76695a',43);seg(b,road,'#3b4243',37);
  b.setLineDash([8,12]);seg(b,road,'#d8bd77b8',1.6);b.setLineDash([]);
  for(let i=0;i<8;i++){const n=i*10;seg(b,[[662+n*.52,651+n],[670+n*.52,648+n]],'#d9c39d7a',1);}
  // 소망관: 운동장 바로 아래 긴 벽돌 건물 (안내도 ⑦). 좌우 가장자리만 작은 잔디 띠로 남긴다.
  fillRound(b,40,671,560,58,8,'#182b2a');fillRound(b,45,665,550,58,7,'#75463b');
  fillRound(b,45,665,550,16,7,'#a0725e');b.fillStyle='#cfad8a';b.fillRect(52,669,529,2);
  b.fillStyle='#9c654e';b.fillRect(46,681,548,42);
  for(let by=685;by<720;by+=5){seg(b,[[48,by],[587,by]],'#3c272333',1);for(let bx=55+((by/5|0)%2)*9;bx<580;bx+=19)seg(b,[[bx,by],[bx,by+5]],'#3c272330',1);}
  for(let i=0;i<19;i++)for(let f=0;f<2;f++){
   const wx=56+i*27,wy=686+f*17;
   fillRound(b,wx,wy,19,11,2,'#dcb49b');b.fillStyle=i%5===1?'#bdac80':'#354b4a';b.fillRect(wx+2,wy+2,15,7);
   seg(b,[[wx+10,wy+2],[wx+10,wy+9]],'#c5c6a387',1);
  }
  fillRound(b,14,726,58,12,6,'#54764f');fillRound(b,606,726,40,12,6,'#54764f');
  fillRound(b,x-21,y-21,w+42,h+42,24,'#8a6150');
  strokeRound(b,x-16,y-16,w+32,h+32,19,'#d9ac8150',1.2);
  strokeRound(b,x-10,y-10,w+20,h+20,14,'#e2b69553',1.15);
  // Orthographic square dirt surface. The 38 × 24 logical grid is unchanged.
  const dirt=b.createLinearGradient(x,y,right,bottom);
  dirt.addColorStop(0,'#bf9565');dirt.addColorStop(.55,'#ac7d54');dirt.addColorStop(1,'#a27955');
  b.fillStyle=dirt;b.fillRect(x,y,w,h);
  for(let i=0;i<4400;i++){
   const dx=x+rand()*(w-3),dy=y+rand()*(h-3);
   b.fillStyle=i%4?'#f7d6a21d':'#69432734';
   b.fillRect(dx,dy,1+rand()*2,.6+rand()*1.1);
  }
  for(let i=0;i<30;i++){
   const tx=x+9+rand()*(w-100),ty=y+8+rand()*(h-17);
   seg(b,[[tx,ty],[tx+rand()*80+10,ty+2-rand()*3]],i%2?'#f0cd9c28':'#6d482324',.8);
  }
  b.strokeStyle='#f7e5bb23';b.lineWidth=1;b.beginPath();
  for(let i=1;i<GW;i++){b.moveTo(x+i*cellW,y);b.lineTo(x+i*cellW,bottom);}
  for(let i=1;i<GH;i++){b.moveTo(x,y+i*cellH);b.lineTo(right,y+i*cellH);}b.stroke();
  b.setLineDash([5,4]);b.strokeStyle='#fff1d288';b.strokeRect(x+.5,y+.5,w-1,h-1);b.setLineDash([]);
  // 믿음관: brick facade, inset windows and a deep roof parapet.
  fillRound(b,54,14,548,44,8,'#182b2a');fillRound(b,45,8,545,44,7,'#75463b');
  fillRound(b,45,8,545,18,7,'#a0725e');b.fillStyle='#cfad8a';b.fillRect(52,12,529,2);
  b.fillStyle='#9c654e';b.fillRect(46,26,543,26);
  for(let by=30;by<50;by+=5){seg(b,[[48,by],[587,by]],'#3c272333',1);for(let bx=55+((by/5|0)%2)*9;bx<580;bx+=19)seg(b,[[bx,by],[bx,by+5]],'#3c272330',1);}
  for(let i=0;i<19;i++){
   const wx=56+i*27,wy=32;
   fillRound(b,wx,wy,19,12,2,'#dcb49b');b.fillStyle=i%5===1?'#bdac80':'#354b4a';b.fillRect(wx+2,wy+2,15,8);
   seg(b,[[wx+10,wy+2],[wx+10,wy+10]],'#c5c6a387',1);
  }
  // 이루어짐 체육관: 돔 지붕의 긴 강당 — 운동장 바로 위, 믿음관 아래.
  fillRound(b,60,72,520,54,10,'#1c3030');fillRound(b,64,70,512,54,10,'#b7c6be');
  const roof=b.createLinearGradient(0,36,0,72);roof.addColorStop(0,'#e0e4d9');roof.addColorStop(.55,'#a8b8b5');roof.addColorStop(1,'#72868c');
  b.fillStyle=roof;b.beginPath();b.arc(320,70,34,Math.PI,0);b.closePath();b.fill();
  b.strokeStyle='#5d707680';b.lineWidth=1.2;b.beginPath();b.arc(320,70,34,Math.PI,0);b.stroke();
  for(let sx=289;sx<=351;sx+=15){const h=Math.sqrt(Math.max(0,34*34-(sx-320)*(sx-320)))*.55;if(h>2)seg(b,[[sx,70],[sx,70-h]],'#4f656958',1);}
  for(let wx=80;wx<560;wx+=22){b.fillStyle='#243c45';b.fillRect(wx,80,13,26);b.fillStyle='#9fb8bd';b.fillRect(wx+2,82,9,8);}
  b.fillStyle='#586a69';b.fillRect(64,108,512,16);
  for(let i=0;i<12;i++){b.fillStyle='#243c45';b.fillRect(72+i*42,110,16,12);b.fillStyle='#e1d2b1';b.fillRect(78+i*42,110,3,12);}
  // 후문: hinged gate between masonry posts at the upper right.
  fillRound(b,622,71,14,28,4,'#ac7561');fillRound(b,700,71,14,28,4,'#ac7561');
  b.fillStyle='#e2c6a2';b.fillRect(620,69,18,5);b.fillRect(698,69,18,5);
  seg(b,[[635,75],[701,75],[701,91],[635,91],[635,75]],'#83958a',3);
  for(let sx=641;sx<699;sx+=7)seg(b,[[sx,76],[sx,90]],'#bec4a2',1);
  for(const [tx,ty,s] of [[25,124,13],[25,207,11],[25,282,13],[25,364,10],[25,443,12],[25,518,11],[23,580,11],[24,652,13],[35,709,9],[611,694,11],[599,721,9],[730,113,11],[638,119,13],[719,165,11]]){
   b.fillStyle='#192e29';b.beginPath();b.ellipse(tx+3,ty+3,s,s*.8,0,0,Math.PI*2);b.fill();
   b.fillStyle='#496851';b.beginPath();b.ellipse(tx,ty,s,s*.87,0,0,Math.PI*2);b.fill();
   b.fillStyle='#6b8957';b.beginPath();b.ellipse(tx-3,ty-4,s*.63,s*.55,0,0,Math.PI*2);b.fill();
  }
  // Small benches stay outside the active grid.
  for(const [lx,ly] of [[18,306],[18,387],[100,730],[380,730]]){
   b.fillStyle='#40352b';b.fillRect(lx,ly,25,8);b.fillStyle='#a87d51';b.fillRect(lx-1,ly-2,27,5);
  }
  groundLabel(b,'믿음관',140,30,90);
  groundLabel(b,'후문',668,55,63);
  groundLabel(b,'이루어짐 체육관',320,100,144);
  groundLabel(b,'소망관',320,694,78);
  groundLabel(b,'내리막길',697,623,89);
 }
 const crowd=[
  [24,266,0,1],[24,311,1,0],[25,346,2,2],[25,392,3,0],[24,471,0,1],
  [24,676,2,0],[24,700,3,1],[24,724,1,2],
  [621,180,2,0],[623,215,3,1],[620,250,1,2],
  [621,581,3,1],[623,613,2,0],[619,640,0,2],
  [624,676,2,1],[624,700,3,0],[624,724,0,2]
 ];
 function paintCrowd(time){
  const c=ctx;
  for(let i=0;i<crowd.length;i++){
   const [x,y,id,pose]=crowd[i], swing=reduced?0:Math.sin(time*.0034+i*1.7);
   c.save();c.translate(x,y);
   c.fillStyle='#1729236b';c.beginPath();c.ellipse(0,2,5.8,2.6,0,0,Math.PI*2);c.fill();
   if(pose===2)c.translate(0,-Math.max(0,swing)*2.4);
   c.lineCap='round';
   const sitting=pose===0, dy=sitting?2:0;
   if(sitting)seg(c,[[-3,-1],[-5,3],[4,3]],'#172b38',2.3);
   else{seg(c,[[-1,-2],[-3,3]],'#172b38',2.1);seg(c,[[1,-2],[3,3]],'#172b38',2.1);}
   fillRound(c,-3.7,-9+dy,7.4,7,2.2,suits[id]);
   seg(c,[[-3,-7+dy],[-6,-5+dy]],suits[id],2.2);
   seg(c,[[3,-7+dy],[5,-8+dy],[6+swing,-9+dy-(pose===1?3+swing*2:0)]],suits[id],2.3);
   fillRound(c,-3.35,-15+dy,6.7,7,3.2,'#352923');
   fillRound(c,-2.25,-12.7+dy,5.2,4.5,2.1,'#edbf96');
   c.restore();
  }
 }
 const pathFX=[];
 function markFootprints(previous,now){
  if(reduced)return;
  for(const t of g.teams){
   if(!t.lives||t.prev===t.pos||previous[t.id].pos!==t.prev)continue;
   const chalk=!!(t.trail.length||previous[t.id].chalk);
   const turn=previous[t.id].dir!==null&&previous[t.id].dir!==t.dir;
   pathFX.push({at:now,x:px(t.prev),y:py(t.prev),dx:px(t.pos)-px(t.prev),dy:py(t.pos)-py(t.prev),chalk,turn,dust:turn||g.frame%3===t.id%3,seed:g.frame*13+t.id*31});
  }
  while(pathFX.length>84)pathFX.shift();
 }
 function paintFootprints(now){
  while(pathFX.length&&now-pathFX[0].at>1900)pathFX.shift();
  if(!pathFX.length)return;
  ctx.save();ctx.beginPath();ctx.rect(yard.x,yard.y,yard.w,yard.h);ctx.clip();
  for(const mark of pathFX){
   const {x,y,dx,dy,seed}=mark, age=now-mark.at, walk=Math.hypot(dx,dy)||1;
   if(mark.chalk){
    ctx.fillStyle='#fff5db';ctx.globalAlpha=Math.max(0,1-age/1900)*.67;
    for(let i=0;i<7;i++){const s=(i+.7)/8,j=Math.sin(seed+i*17)*3.5;ctx.fillRect(x+dx*s-dy/walk*j,y+dy*s+dx/walk*j,1+i%2,1);}
   }
   if(mark.dust&&age<560){
    const t=age/560;ctx.fillStyle='#ebc38d';ctx.globalAlpha=(1-t)*.47;
    for(let i=0;i<(mark.turn?6:4);i++){
     const angle=(seed+i*2.4)%6.28, distance=2+t*(5+i*1.8);
     ctx.beginPath();ctx.ellipse(x+Math.cos(angle)*distance-dx*t*.3,y+Math.sin(angle)*distance-dy*t*.3,1.15+t*2.5,1+t*1.4,angle,0,Math.PI*2);ctx.fill();
    }
   }
  }
  ctx.restore();
 }
 paintField();
 let sound=true,audio=null;
 const beep=(notes,shape='sine')=>{
  if(!sound||!audio||audio.state!=='running')return;
  notes.forEach(([hz,amp,delay,length])=>{
   const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime+delay;
   o.type=shape;o.frequency.value=hz;g.gain.setValueAtTime(amp,at);g.gain.exponentialRampToValueAtTime(.001,at+length);
   o.connect(g);g.connect(audio.destination);o.start(at);o.stop(at+length+.02);
  });
 };
 const unlock=()=>{if(!sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});}catch(_){}};
 const get=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f;}catch(_){return f;}};
 const put=(k,value)=>{try{localStorage.setItem(k,JSON.stringify(value));return true;}catch(_){return false;}};
 const key='seogwang.arcade.field.preview.v1',common=['seogwang.arcade.public-rank.v1','seogwang.arcade.anipangpanggo.public-rank.v1'];
 const validName=s=>typeof s==='string'&&/^[가-힣A-Za-z0-9 _-]{2,12}$/.test(s)&&!/\d{4,}|시발|씨발|병신|개새끼|좆|fuck|shit/i.test(s);
 const store=get(key,{}),seen=store.seen===true;
 sound=store.sound!==false;
 function fixSound(){$('sound').setAttribute('aria-pressed',String(sound));$('sound').textContent=sound?'소리 켜짐':'소리 꺼짐';}
 fixSound();
 function savedBest(){$('record').textContent=store.best?'기기 최고 · '+store.best.nick+' · '+store.best.area.toFixed(1)+'%':'';}
 savedBest();
 let g=new Match({seed:9}),mode='entry',pending=null,queue=[],paused=false,acc=0,then=0,eventUntil=0,pulse=[],lastSecond=null,pointGuide=true,resultSaved=false,resultDismissed=false;
 let series=new Series(),roundNo=1,weather=series.weather,zoomed=false,viewX=bw/2,viewY=bh/2,greetUntil=0,greetReply=0,musicAt=0,musicStep=0;
 const synth=window.speechSynthesis;
 const greetingVoice=new Audio('greeting.mp3');greetingVoice.preload='auto';greetingVoice.volume=.74;
 // BGM: Kevin MacLeod "Five Armies" (incompetech.com, CC BY 4.0).
 // 파일이 아직 없어도 게임은 그대로 동작하고, 기존 신스 멜로디가 대신 흐른다.
 const bgm=new Audio('bgm-five-armies.mp3');bgm.loop=true;bgm.volume=.35;bgm.preload='auto';
 let bgmOn=store.bgm!==false,bgmMissing=false;
 bgm.addEventListener('error',()=>{bgmMissing=true;$('bgm').disabled=true;$('bgm').textContent='BGM 없음';});
 const syncBgm=()=>{
  if(!sound||!bgmOn||bgmMissing||paused||document.hidden||!['play','practice','greeting'].includes(mode)){bgm.pause();return;}
  bgm.play().catch(()=>{});
 };
 const fixBgm=()=>{if(!bgmMissing){$('bgm').setAttribute('aria-pressed',String(bgmOn));$('bgm').textContent=bgmOn?'BGM 켜짐':'BGM 꺼짐';}};
 fixBgm();
 const fallbackSpeech=(pitch)=>{
  if(!sound||!synth||!window.SpeechSynthesisUtterance)return;
  try{const u=new SpeechSynthesisUtterance('사랑합니다!');u.lang='ko-KR';u.rate=1.14;u.pitch=pitch;u.volume=.77;
   const voice=synth.getVoices().find(v=>/^ko(?:[-_]|$)/i.test(v.lang));if(voice)u.voice=voice;else if(synth.getVoices().length)return;
   synth.speak(u);
  }catch(_){}
 };
 const speak=(pitch)=>{
  if(!sound)return;
  try{greetingVoice.currentTime=0;greetingVoice.playbackRate=pitch<1?.94:1.10;greetingVoice.play().catch(()=>{if(mode==='greeting'&&!document.hidden)fallbackSpeech(pitch);});}
  catch(_){fallbackSpeech(pitch);}
 };
 const stopSpeech=()=>{greetingVoice.pause();try{synth?.cancel();}catch(_){}};
 const midi=n=>440*2**((n-69)/12), melody=[[76,79,81,79,76,72,74,76],[74,77,81,77,74,72,69,72],[76,79,84,83,79,76,74,72]];
 const chords=[[48,60,64,67],[45,57,60,64],[41,53,57,60],[43,55,59,62]];
 function music(){
  // 실제 BGM 파일이 있으면 신스 멜로디는 쉬고, 파일이 없을 때만 대신 흐른다.
  if(!bgmMissing)return;
  if(!sound||!audio||audio.state!=='running'||mode!=='play'||paused||document.hidden)return;
  if(audio.currentTime<musicAt)return;
  const t=musicStep++, a=(t>>3)%4, beat=t%8, chord=chords[a], lead=melody[roundNo-1][beat]-(a===1?3:a===2?2:0);
  const duration=[.215,.234,.203][roundNo-1];
  beep([[midi(lead),.036,0,.17],[midi(chord[1+(beat%3)]),.015,0,.20]],'triangle');
  if(beat%2===0)beep([[midi(chord[0]),.033,0,.22],[midi(chord[2]),.011,0,.24],[midi(chord[3]),.010,.025,.22]]);
  musicAt=audio.currentTime+duration;
 }
 function paintWeather(time){
  if(weather.id==='clear')return;
  const rain=weather.id==='rain',ms=reduced?0:time;
  ctx.save();
  ctx.fillStyle=rain?'#4a86a126':'#d4ecfe25';ctx.fillRect(0,0,bw,bh);
  ctx.globalAlpha=rain?.27:.63;ctx.strokeStyle='#cbeeff';ctx.fillStyle='#f6fcff';ctx.lineWidth=1.5;
  if(rain)ctx.beginPath();
  for(let i=0;i<(rain?47:56);i++){
   const x=(i*167+ms*(rain?.11:.016))%bw,y=(i*97+ms*(rain?.41:.043))%bh;
   if(rain){ctx.moveTo(x,y);ctx.lineTo(x-5,y+11);}
   else {ctx.moveTo(x+2,y);ctx.arc(x,y,1.1+i%3*.50,0,Math.PI*2);}
  }
  if(rain)ctx.stroke();else ctx.fill();
  ctx.restore();
 }
 let first=!seen, autoPractice=false, lastDir=null;
 const modeLayer=()=>{$('entry').hidden=mode!=='entry';$('result').hidden=mode!=='result'||resultDismissed;$('pauseLayer').hidden=!paused;$('pause').disabled=!['play','practice'].includes(mode);$('skip').hidden=mode!=='practice';$('pad').hidden=paused||!['play','practice'].includes(mode);$('greeting').hidden=mode!=='greeting';};
 const timer=()=>Math.min(g.practice?12:90,Math.ceil((g.limit-g.frame)*STEP/1000));
 const setText=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t;};
 const rivals=teams.map((name,i)=>{
  const s=document.createElement('span'), dot=document.createElement('i'), val=document.createElement('b');
  dot.style.background=cols[i];s.style.setProperty('--team',cols[i]);
  const line=document.createElement('span');line.className='share-meter';line.setAttribute('aria-hidden','true');
  const track=document.createElement('i');line.append(track);s.append(dot,name+' ',val,line);$('rivals').append(s);return {val,track};
 });
 function paintOwners(){
  oc.clearRect(0,0,bw,bh);
  for(let i=0;i<g.size;i++){
   const owner=g.owner[i];if(owner<0)continue;
   const x=yard.x+(i%g.w)*cellW,y=yard.y+Math.floor(i/g.w)*cellH,color=cols[owner];
   oc.globalAlpha=g.core[i]===owner?.59:.43;oc.fillStyle=color;oc.fillRect(x,y,cellW+.2,cellH+.2);
   oc.globalAlpha=.85;oc.fillStyle='#fff2cf';
   for(let d=0;d<4;d++){
    if(g.owner[g.next(i,d)]===owner)continue;
    if(d===0)oc.fillRect(x,y,cellW,1.25);if(d===1)oc.fillRect(x+cellW-1.25,y,1.25,cellH);
    if(d===2)oc.fillRect(x,y+cellH-1.25,cellW,1.25);if(d===3)oc.fillRect(x,y,1.25,cellH);
   }
   // 한 번 흔들린 땅(두 번 덮어야 빼앗김)은 작은 금 표시로 알린다.
   // AI에게 두 번 흔들린 플레이어 땅(armor=2)은 더 큰 표시로 알린다.
   if(g.armor&&g.armor[i]>=1){const cx=x+cellW/2,cy=y+cellH/2,big=g.armor[i]===2;oc.fillStyle='#ffd76a';oc.beginPath();oc.arc(cx,cy,big?5:3.8,0,Math.PI*2);oc.fill();oc.strokeStyle='#7a4d00';oc.lineWidth=1.4;oc.stroke();if(big){oc.strokeStyle='#ffd76a';oc.lineWidth=2;oc.beginPath();oc.arc(cx,cy,7.4,0,Math.PI*2);oc.stroke();}}
  }
  oc.globalAlpha=1;
 }
 function drawRunner(t,x,y,ended,motion){
  const c=ctx, d=t.pos-t.prev, side=d===-1?-1:d===1?1:t.dir===3?-1:1;
  const moving=!ended&&d!==0&&!reduced;
  const stride=moving?Math.sin((g.frame+motion)*Math.PI*.56+t.id)*4.8:0;
  const bob=moving?1.1-Math.abs(stride)*.32:0;
  c.save();c.translate(x,y);
  c.fillStyle='#0c2224a0';c.beginPath();c.ellipse(0,2,10.5,4.4,0,0,Math.PI*2);c.fill();
  if(t.id===0){c.strokeStyle='#efffb9';c.lineWidth=1.7;c.beginPath();c.ellipse(0,2,12,5.5,0,0,Math.PI*2);c.stroke();}
  c.translate(0,bob);c.scale(side*1.23,1.23);
  c.lineCap='round';c.lineJoin='round';
  for(const s of [-1,1]){
   const k=stride*s;
   seg(c,[[s*2,-4],[s*2+k*.6,-.8],[s*2+k,2.5]],'#1b2027',5.2);
   seg(c,[[s*2,-4],[s*2+k*.6,-.8],[s*2+k,1.8]],suits[t.id],3.5);
   seg(c,[[s*2+k-.5,3],[s*2+k+2,3]],'#fff3db',3.1);
  }
  fillRound(c,-6.5,-14.5,13.2,12.5,4.7,'#1a2129');
  fillRound(c,-5.35,-13.4,11,10.2,3.6,suits[t.id]);
  seg(c,[[1.5,-13],[1.5,-4.6]],cols[t.id],1.9);
  const hx=t.trail.length?-10:7+stride*.5, hy=t.trail.length?-1:-7-stride*.4;
  seg(c,[[t.trail.length?-4:4,-11],[hx,hy]],'#1a2129',5);
  seg(c,[[t.trail.length?-4:4,-11],[hx,hy]],suits[t.id],3.3);
  seg(c,[[hx,hy],[hx+.5,hy+1]],'#efbf93',3.5);
  if(t.trail.length)seg(c,[[hx-1,hy+2],[hx-2,hy+4]],'#fff9e1',2.3);
  if(t.id===0||t.id===3)fillRound(c,-8.7,-24,6.8,8.5,3,'#2b2423');
  fillRound(c,-5.5,-24,12.8,12,5.6,'#2b2423');
  fillRound(c,-3.2,-21.7,10.1,9.1,4.3,'#f1c39a');
  fillRound(c,-4.8,-23.7,11.2,4.6,2.4,t.id===1?'#58302b':'#362928');
  fillRound(c,3.2,-19.3,1.8,2.2,.8,'#2c2725');
  c.restore();
 }
 function draw(time){
  ctx.clearRect(0,0,bw,bh);ctx.save();
  const scale=zoomed&&mode==='play'?1.14:1;
  // 3라운드 종료 연출: 카메라를 필드 하단 사이드에 앉은 캐릭터들에게 맞춘다.
  const seatedScene=mode==='result'&&series.done;
  const p=g.teams[0],focus=seatedScene?22*g.w+19:(p.lives?p.pos:p.start),marginX=bw/(scale*2),marginY=bh/(scale*2);
  const tx=clamp(px(focus),marginX,bw-marginX),ty=clamp(py(focus),marginY,bh-marginY);
  viewX=clamp(reduced?tx:viewX+(tx-viewX)*.18,marginX,bw-marginX);
  viewY=clamp(reduced?ty:viewY+(ty-viewY)*.18,marginY,bh-marginY);
  ctx.translate(bw/2-viewX*scale,bh/2-viewY*scale);ctx.scale(scale,scale);
  ctx.drawImage(base,0,0);ctx.drawImage(overlay,0,0);paintFootprints(time);paintCrowd(time);paintWeather(time);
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
    ctx.fillRect(px(i)-cellW/2+1,py(i)-cellH/2+1,cellW-2,cellH-2);
   }
  }
  ctx.globalAlpha=1;pulse=pulse.filter(f=>time-f.at<570);
  const f=reduced||paused||mode==='result'?1:Math.min(1,acc/STEP);
  const runners=(seatedScene?g.teams:g.teams.filter(t=>t.lives)).map(t=>(
   t.seated?{t,x:px(t.seat),y:py(t.seat)}:{t,x:px(t.prev)+(px(t.pos)-px(t.prev))*f,y:py(t.prev)+(py(t.pos)-py(t.prev))*f}
  ));
  if(!seatedScene)for(const {t,x,y} of runners){
   if(!t.trail.length)continue;
   const points=[t.trailOrigin,...t.trail.slice(0,-1)].filter(i=>i!=null).map(i=>[px(i),py(i)]);
   points.push([x,y]);if(points.length<2)continue;
   ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
   seg(ctx,points,'#172524',5.3);seg(ctx,points,cols[t.id],3.6);
   ctx.globalAlpha=.93;ctx.setLineDash([5,1.2]);seg(ctx,points,'#fff8e6',1.75);
   ctx.restore();
  }
  runners.sort((a,b)=>a.y-b.y);
  for(const {t,x,y} of runners){
   if(t.seated){drawSeated(t,x,y);continue;}
   if(t.shield>0&&g.owner[t.pos]===t.id){ctx.strokeStyle='#fcffe9b8';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y+2,15,7,0,0,Math.PI*2);ctx.stroke();}
   drawRunner(t,x,y,paused||!['play','practice'].includes(mode),f);
  }
  ctx.restore();
 }
 // 3라운드 종료 후 사이드에 앉아 쉬는 자세: 다리를 앞으로 뻗고 앉는다.
 function drawSeated(t,x,y){
  const c=ctx;
  c.save();c.translate(x,y);
  c.fillStyle='#0c2224a0';c.beginPath();c.ellipse(0,3,13,5,0,0,Math.PI*2);c.fill();
  c.lineCap='round';c.lineJoin='round';
  for(const s of [-1,1]){
   seg(c,[[s*3,0],[s*7,3]],'#1b2027',5.2);
   seg(c,[[s*3,0],[s*7,3]],suits[t.id],3.5);
   seg(c,[[s*7,3],[s*10,3]],'#fff3db',3.1);
  }
  fillRound(c,-7,-13,14,13,5,'#1a2129');
  fillRound(c,-5.8,-11.8,11.6,10.6,4,suits[t.id]);
  seg(c,[[1.5,-11],[1.5,-2]],cols[t.id],1.9);
  if(t.id===0||t.id===3)fillRound(c,-8.7,-24,6.8,8.5,3,'#2b2423');
  fillRound(c,-5.5,-24,12.8,12,5.6,'#2b2423');
  fillRound(c,-3.2,-21.7,10.1,9.1,4.3,'#f1c39a');
  fillRound(c,-4.8,-23.7,11.2,4.6,2.4,t.id===1?'#58302b':'#362928');
  fillRound(c,3.2,-19.3,1.8,2.2,.8,'#2c2725');
  c.restore();
 }
 function hud(){
  const t=timer(),p=g.teams[0],risk=Math.min(100,p.trail.length*5);
  setText('time',Math.floor(t/60)+':'+String(t%60).padStart(2,'0'));
  // Derive both HUD and team bars from exactly one ownership snapshot.
  const share=g.teams.map((_,i)=>g.percent(i)), label=share.map(n=>n.toFixed(1)+'%');
  setText('area',label[0]);
  setText('lives','● '.repeat(p.lives)+'○ '.repeat(3-p.lives));
  $('lives').setAttribute('aria-label','목숨 '+p.lives+'개');
  setText('combo',p.combo?'×'+p.combo:'—');
  setText('riskNumber',risk+'%');$('risk').value=risk;
  rivals.forEach(({val,track},i)=>{
   const active=!g.practice||i===0,text=active?label[i]:'연습 제외',width=(active?share[i]:0)+'%';
   if(val.textContent!==text)val.textContent=text;
   if(track.style.width!==width)track.style.width=width;
  });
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
 function drive(d){
  if(paused||!['play','practice'].includes(mode))return;
  unlock();if(queue.length<2&&queue[queue.length-1]!==d)queue.push(d);
  // 자동재생이 막혀 BGM이 시작되지 않았으면, 첫 조작에서 다시 시도한다.
  syncBgm();
 }
 function start(practice=false,automatic=false){
  unlock();stopSpeech();roundNo=practice?1:series.round;weather=practice?{id:'clear',label:'맑음',icon:'☀'}:series.weather;
  mode=practice?'practice':'greeting';musicAt=0;musicStep=0;greetUntil=0;greetReply=0;resultDismissed=false;
  setText('roundBadge',(practice?'연습':roundNo+' / 3 라운드')+' · '+weather.icon+' '+weather.label);
  setText('seriesScore',series.results.length?'누적 '+series.standings().find(r=>r.id===0).points+'점':'');
  if(!practice){greetUntil=performance.now()+2780;greetReply=0;
   setText('greetRound',roundNo+' / 3 라운드 · '+weather.label);setText('greetCount','3');
   // "사랑합니다" 인사말과 음성은 게임 시작(1라운드) 때 딱 한 번만.
   $('greetTitle').textContent=roundNo===1?'사랑합니다!':roundNo+'라운드';
   $('greetSub').textContent=roundNo===1?'서로 인사하고 시작!':'준비됐나요?';
   if(roundNo===1)speak(.96);
  }g=new Match({practice,seed:Date.now()});pointGuide=practice;autoPractice=automatic;
  pending=null;queue=[];acc=0;pulse=[];pathFX.length=0;lastSecond=null;lastDir=null;paused=false;resultSaved=false;
  $('event').hidden=true;$('instruction').textContent=practice?'오른쪽으로 나가 아래로 한 칸 이상, 왼쪽으로 돌아와 선을 닫아 보세요.':'내 색 밖에서는 꼬리가 노출돼요. 오래 나갔다 돌아올수록 배짱 보너스가 커져요.';
  modeLayer();paintOwners();hud();syncBgm();
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  if(practice)message('연습 · 오른쪽 → 아래 → 왼쪽');
 }
 function donePractice(){
  store.seen=true;put(key,store);first=false;
  if(autoPractice)start(false);
  else{home();$('instruction').textContent='연습 완료. 경기 시작을 누르면 3라운드 승부가 열려요.';}
 }
 function home(){
  stopSpeech();series=new Series();roundNo=1;weather=series.weather;greetUntil=0;greetReply=0;resultDismissed=false;
  setText('roundBadge','1 / 3 라운드 · ☀ 맑음');setText('seriesScore','');
  g=new Match({seed:9});pulse=[];pathFX.length=0;mode='entry';paused=false;queue=[];pending=null;acc=0;lastSecond=null;
  $('event').hidden=true;$('instruction').textContent='방향키·WASD 또는 방향패드로 이동. 선을 그려 내 땅으로 돌아오세요.';
  modeLayer();paintOwners();hud();syncBgm();$('start').focus({preventScroll:true});
 }
 function finish(){
  if(mode==='practice'){donePractice();return;}
  mode='result';paused=false;resultDismissed=false;modeLayer();hud();$('event').hidden=true;syncBgm();
  series.add(g.result,g.size);
  if(series.done){
   // 3라운드 종료: 캐릭터들이 사라지지 않고 필드 하단 사이드에 앉아 쉰다.
   // add() 뒤에 검사해야 한다: 3라운드 종료 직전에는 기록이 2개라 done이 false여서,
   // 검사를 먼저 하면 seated가 단 한 번도 설정되지 않는다(이전 버그).
   const seats=[[5,22],[14,22],[23,22],[32,22]];
   g.teams.forEach((t,i)=>{t.seated=true;t.seat=seats[i][1]*g.w+seats[i][0];});
  }
  const totals=series.standings(), best=totals.find(row=>row.id===0);
  const rankLabel=(row,list)=>(list.filter(r=>r.rank===row.rank).length>1?'공동 ':'')+row.rank+'위';
  const avgLabel=row=>{
   const near=totals.some(r=>Math.abs(r.percent-row.percent)>1e-8&&r.percent.toFixed(1)===row.percent.toFixed(1));
   return row.percent.toFixed(near?2:1)+'%';
  };
  setText('seriesScore','누적 '+best.points+'점');
  setText('seriesResult',series.done?'최종 '+rankLabel(best,totals)+' · 총 '+best.points+'점 · 평균 점령 '+avgLabel(best):'현재 종합 '+rankLabel(best,totals)+' · 누적 '+best.points+'점');
  setText('retry',series.done?'새 3라운드 도전':'다음 라운드');
  const rows=g.result.rank, p=rows.find(r=>r.id===0), standing=series.done?totals:rows;
  setText('resultTitle',p.rank===1&&rows.filter(r=>r.rank===1).length===1?'운동장 점령 성공!':rankLabel(p,rows)+'로 경기 종료');
  setText('resultLabel',roundNo+' / 3 라운드 · '+weather.label+' · '+(g.result.reason==='majority'?'60% 이상 점령':'90초 종료'));
  setText('resultStats','점령 '+(p.area/g.size*100).toFixed(1)+'% · 상대 꼬리 차단 '+p.cuts+'회 · 최고 콤보 '+(p.combo?'×'+p.combo:'—')+' · '+p.score.toLocaleString()+'점');
  $('standing').replaceChildren(...standing.map(r=>{
   const li=document.createElement('li'), n=document.createElement('span'), v=document.createElement('b');
   n.textContent=rankLabel(r,standing)+' '+teams[r.id];v.textContent=series.done?r.points+'점 · '+avgLabel(r):(r.area/g.size*100).toFixed(1)+'% · '+(5-r.rank)+'점';li.classList.toggle('mine',r.id===0);li.append(n,v);return li;
  }));
  const nick=[store.nick,...common.map(k=>get(k,{}).nick)].find(validName)||'';
  $('nick').value=nick;$('save').disabled=false;setText('saveStatus','이 기록은 공유 순위에 올라가지 않아요.');
  beep(p.rank===1?[[440,.11,0,.26],[554,.10,.15,.29],[660,.11,.3,.43]]:[[330,.07,0,.24],[277,.05,.15,.28]],'triangle');
  // 최종 우승 팡파레: 3라운드 종합 1위일 때만 한 번 더.
  if(series.done&&best.rank===1)beep([[523,.09,.55,.2],[659,.09,.7,.2],[784,.11,.85,.3],[1047,.12,1,.45]],'triangle');
  $('retry').focus({preventScroll:true});
 }
 // 결과 모달 닫기: ✕·Esc·바깥 클릭으로 닫으면 앉아 쉬는 선수들이 보인다.
 // mode는 'result'로 남아 있어 3라운드 종료 앉기 연출이 계속 그려진다.
 function closeResult(){
  if(mode!=='result')return;
  resultDismissed=true;$('result').hidden=true;
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
 }
 function advance(now){
  let changed=false;
  pending=queue.shift()??null;
  if(pending!==null)lastDir=pending;
  const previous=g.teams.map(t=>({pos:t.pos,dir:t.dir,chalk:t.trail.length>0}));
  g.tick(pending);markFootprints(previous,now);
  for(const e of g.events){
   if(e.type==='claim'){
    changed=true;pulse.push({at:now,cells:e.cells,id:e.id});
    if(e.id===0){
     pointGuide=false;
     message('점령 +'+e.cells.length+'칸 · ×'+e.combo+(e.risk?' · 배짱 '+e.risk+'%':''));
     beep([[525,.08,0,.19],[660,.077,.076,.20],[e.combo===3?960:784,.07,.15,.24]],'triangle');
     if(mode==='practice')$('instruction').textContent='점령 성공! 더 크게 돌아와 배짱 게이지를 채워 보세요.';
    }
   } else if(e.type==='armor'){
    changed=true; // 아머 표시만 바뀐 캡처에서도 오버레이를 다시 그린다.
    if(e.id===0)message('상대 땅이 흔들렸어요 · 한 번 더 덮으면 빼앗아요');
    else if(e.shookPlayer)message('내 땅이 흔들리고 있어요 · 지켜야 해요!',true);
   } else if(e.type==='cut'){
    if(e.id===0){
     queue=[];lastDir=null;message(e.lives?'꼬리가 끊겼어요 · 내 땅에서 다시 시작':'목숨 소진 · 최종 점령률 관전',true);
     beep([[210,.1,0,.18],[142,.07,.085,.24]],'triangle');
    }else if(e.by===0){message('상대 꼬리 차단!');beep([[570,.06,0,.21],[740,.055,.1,.18]]);}
   } else if(e.type==='stuck'){
    // 자기 선 포켓에 갇혀 선이 풀린 경우: 점령 없이 궤적만 접히고 다시 움직일 수 있다.
    if(e.id===0)message('선에 갇혀 꼬리가 풀렸어요 · 다시 그려 보세요');
   }
  }
  if(changed)paintOwners();
  hud();if(g.result)finish();
 }
 function setPause(v){
  if(!['play','practice'].includes(mode))return;
  paused=v;if(v)stopSpeech();queue=[];acc=0;then=performance.now();modeLayer();syncBgm();
  if(v)$('resume').focus({preventScroll:true});
  else if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
 }
 function frame(now){
  const dt=then?Math.max(0,now-then):0;then=now;
  if(mode==='greeting'&&!document.hidden){
   setText('greetCount',String(Math.max(1,Math.ceil((greetUntil-now)/1000))));
   if(now>=greetUntil){mode='play';stopSpeech();modeLayer();acc=0;syncBgm();beep([[590,.05,0,.18],[880,.05,.12,.24]],'triangle');}
  }
  music();
  if(!paused&&!document.hidden&&['play','practice'].includes(mode)){
   acc+=Math.min(dt,400);
   while(acc>=STEP&&!paused&&['play','practice'].includes(mode)){acc-=STEP;advance(now);}
  }
  if(eventUntil&&now>eventUntil){$('event').hidden=true;eventUntil=0;}
  draw(now);requestAnimationFrame(frame);
 }
 const map={arrowup:0,w:0,arrowright:1,d:1,arrowdown:2,s:2,arrowleft:3,a:3};
 window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea'))return;
  const k=e.key.toLowerCase();
  if(map[k]!==undefined&&['play','practice'].includes(mode)&&!paused){e.preventDefault();if(!e.repeat)drive(map[k]);}
  if(k==='escape'&&mode==='result'){e.preventDefault();closeResult();}
  if(k==='escape'&&['play','practice'].includes(mode)){e.preventDefault();setPause(!paused);}
 });
 for(const button of $('pad').querySelectorAll('[data-dir]')){
  button.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();drive(DIR[button.dataset.dir]);});
  button.addEventListener('click',e=>{if(e.detail===0)drive(DIR[button.dataset.dir]);});
 }
 $('sound').addEventListener('click',()=>{sound=!sound;store.sound=sound;put(key,store);fixSound();if(!sound)stopSpeech();unlock();syncBgm();});
 $('bgm').addEventListener('click',()=>{bgmOn=!bgmOn;store.bgm=bgmOn;put(key,store);fixBgm();syncBgm();});
 $('start').addEventListener('click',()=>start(first,first));
 $('practice').addEventListener('click',()=>start(true,true));
 $('skip').addEventListener('click',donePractice);
 $('retry').addEventListener('click',()=>{if(series.done)series=new Series();start(false);});
 $('resultClose').addEventListener('click',closeResult);
 $('result').addEventListener('click',e=>{if(e.target===$('result'))closeResult();});
 $('zoom').addEventListener('click',()=>{zoomed=!zoomed;$('zoom').setAttribute('aria-pressed',String(zoomed));setText('zoom',zoomed?'전체 보기':'확대 보기');});$('menu').addEventListener('click',home);
 $('pause').addEventListener('click',()=>setPause(true));$('resume').addEventListener('click',()=>{unlock();setPause(false);});$('exit').addEventListener('click',home);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)setPause(true);then=performance.now();});
 $('recordForm').addEventListener('submit',e=>{
  e.preventDefault();if(mode!=='result'||resultSaved)return;
  const name=$('nick').value.trim();
  if(!validName(name)){setText('saveStatus','별명은 실명·학번 없이 2~12자, 한글·영문·숫자로 적어 주세요.');return;}
  const p=g.result.rank.find(x=>x.id===0),area=p.area/g.size*100;store.nick=name;
  if(!store.best||area>store.best.area||(area===store.best.area&&p.score>store.best.score)){
   store.best={nick:name,area,score:p.score,cuts:p.cuts,combo:p.combo,rank:p.rank};setText('saveStatus','이 기기에 새 최고 기록을 저장했어요.');
  } else setText('saveStatus','이전 최고 기록을 유지했어요.');
  const ok=put(key,store);
  if(!ok)setText('saveStatus','브라우저가 저장을 막아 이 페이지에서만 기록이 유지돼요.');
  resultSaved=true;$('save').disabled=true;savedBest();
 });
 modeLayer();paintOwners();hud();requestAnimationFrame(frame);
})();

