(function(){
 'use strict';
 const {Match,Series,DIR,STEP,clamp}=FieldRules;
 const $=id=>document.getElementById(id);
 const canvas=$('field'),ctx=canvas.getContext('2d');
 const bw=canvas.width,bh=canvas.height,tile=24,GW=38,GH=24;
 const cols=['#d7ff79','#ff8e7c','#7edbff','#ceafff'];
 const teams=['나','돌파형','견제형','수비형'];
 const suits=['#805135','#9d443d','#263f70','#594177'];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const lineColor='#f4edcd';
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
 const courtMark=(x,y,w,h)=>{
  b.strokeStyle=lineColor;b.lineWidth=2;b.strokeRect(x,y,w,h);
  seg(b,[[x+w*.5,y],[x+w*.5,y+h]],lineColor,2);
  b.beginPath();b.arc(x+w*.5,y+h*.5,16,0,Math.PI*2);b.stroke();
  for(const s of [1,-1]){
   const ex=s===1?x:x+w;b.strokeRect(s===1?ex:ex-21,y+h*.32,21,h*.36);
   b.beginPath();b.arc(ex,y+h*.5,34,s===1?-Math.PI/2:Math.PI/2,s===1?Math.PI/2:Math.PI*1.5);b.stroke();
   seg(b,[[ex+s*8,y+h*.44],[ex+s*8,y+h*.56]],'#ffe6a4',3);
  }
 };
 function paintField(){
  b.fillStyle='#18302b';b.fillRect(0,0,bw,bh);
  const edge=b.createLinearGradient(0,0,bw,bh);edge.addColorStop(0,'#35524b');edge.addColorStop(1,'#1d2c2a');
  fillRound(b,7,7,898,562,22,edge);
  fillRound(b,24,22,864,532,102,'#a46c54');
  for(let i=0;i<4;i++)strokeRound(b,28+i*10,27+i*10,856-i*20,522-i*20,100-i*9,'#ead2adbe',1.3);
  fillRound(b,68,66,776,443,64,'#3e654e');
  fillRound(b,83,82,747,412,48,'#4b7660');
  for(let i=0;i<15;i++){b.fillStyle=i%2?'#36665380':'#77a57b43';b.fillRect(96+i*47,101,47,374);}
  const x=180,y=116,w=550,h=343;
  b.strokeStyle='#d8e8c9cc';b.lineWidth=2.6;b.strokeRect(x,y,w,h);
  seg(b,[[455,y],[455,y+h]],'#d8e8c9cc',2);
  b.beginPath();b.arc(455,287.5,49,0,Math.PI*2);b.stroke();
  b.fillStyle=lineColor;b.beginPath();b.arc(455,287.5,3,0,Math.PI*2);b.fill();
  for(const left of [true,false]){
   const a=left?x:x+w;b.strokeRect(left?a:a-62,y+85,62,173);
   b.strokeRect(left?a:a-24,y+129,24,86);
   const gx=left?a-19:a;
   b.fillStyle='#e3ebd72b';b.fillRect(gx,y+143,19,57);b.strokeRect(gx,y+143,19,57);
   for(let j=3;j<55;j+=7)seg(b,[[gx,y+143+j],[gx+19,y+143+j]],'#e1f2d9aa',1);
   for(let j=3;j<19;j+=5)seg(b,[[gx+j,y+143],[gx+j,y+200]],'#e1f2d9aa',1);
  }
  fillRound(b,110,77,192,94,8,'#3e777d');
  courtMark(120,89,172,68);
  for(let i=0;i<3;i++)fillRound(b,615,12+i*8,200,7,2,['#768686','#546d69','#344f4b'][i]);
  for(const x of [638,672,723,766,791])for(let i=0;i<3;i++){b.fillStyle=['#e5bf7d','#d5ebe9','#b3cc92'][i];b.fillRect(x+(i%2)*3,13+i*8,5,4);}
  for(const y of [39,523]){
   for(let i=0;i<10;i++)seg(b,[[334+i*24,y],[334+i*24,y+8]],'#f5e7bfd0',1.5);
  }
  // Subtle grid doubles as a visual ruler; all markings are traversable.
  b.strokeStyle='#10282431';b.lineWidth=1;b.beginPath();
  for(let x=tile;x<bw;x+=tile){b.moveTo(x,0);b.lineTo(x,bh);}
  for(let y=tile;y<bh;y+=tile){b.moveTo(0,y);b.lineTo(bw,y);}b.stroke();
  let r=87;
  for(let i=0;i<2300;i++){
   r=(Math.imul(r,1664525)+1013904223)>>>0;const x=r%bw;
   r=(Math.imul(r,1664525)+1013904223)>>>0;b.fillStyle=(i%3?'#deedd81a':'#06191524');
   b.fillRect(x,r%bh,1,i%3?1:2);
  }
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
 let g=new Match({seed:9}),mode='entry',pending=null,queue=[],paused=false,acc=0,then=0,eventUntil=0,pulse=[],lastSecond=null,pointGuide=true,resultSaved=false;
 let series=new Series(),roundNo=1,weather=series.weather,zoomed=true,viewX=bw/2,viewY=bh/2,greetUntil=0,greetReply=0,musicAt=0,musicStep=0;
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
 const modeLayer=()=>{['entry','result'].forEach(i=>$(i).hidden=mode!==i);$('pauseLayer').hidden=!paused;$('pause').disabled=!['play','practice'].includes(mode);$('skip').hidden=mode!=='practice';$('pad').hidden=paused||!['play','practice'].includes(mode);$('greeting').hidden=mode!=='greeting';};
 const timer=()=>Math.min(g.practice?12:90,Math.ceil((g.limit-g.frame)*STEP/1000));
 const setText=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t;};
 const rivals=teams.map((name,i)=>{
  const s=document.createElement('span'), dot=document.createElement('i'), val=document.createElement('b');
  dot.style.background=cols[i];s.append(dot,name+' ',val);$('rivals').append(s);return val;
 });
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
   // 한 번 흔들린 땅(두 번 덮어야 빼앗김)은 작은 금 표시로 알린다.
   if(g.armor&&g.armor[i]===1){oc.fillStyle='#101b1c';oc.beginPath();oc.arc(x+tile/2,y+tile/2,3,0,Math.PI*2);oc.fill();}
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
  ctx.drawImage(base,0,0);ctx.drawImage(overlay,0,0);paintWeather(time);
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
  setText('area',g.percent(0).toFixed(1)+'%');
  setText('lives','● '.repeat(p.lives)+'○ '.repeat(3-p.lives));
  $('lives').setAttribute('aria-label','목숨 '+p.lives+'개');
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
 function drive(d){
  if(paused||!['play','practice'].includes(mode))return;
  unlock();if(queue.length<2&&queue[queue.length-1]!==d)queue.push(d);
 }
 function start(practice=false,automatic=false){
  unlock();stopSpeech();roundNo=practice?1:series.round;weather=practice?{id:'clear',label:'맑음',icon:'☀'}:series.weather;
  mode=practice?'practice':'greeting';musicAt=0;musicStep=0;greetUntil=0;greetReply=0;
  setText('roundBadge',(practice?'연습':roundNo+' / 3 라운드')+' · '+weather.icon+' '+weather.label);
  setText('seriesScore',series.results.length?'누적 '+series.standings().find(r=>r.id===0).points+'점':'');
  if(!practice){greetUntil=performance.now()+2780;greetReply=0;
   setText('greetRound',roundNo+' / 3 라운드 · '+weather.label);setText('greetCount','3');
   // "사랑합니다" 인사말과 음성은 게임 시작(1라운드) 때 딱 한 번만.
   $('greetTitle').textContent=roundNo===1?'사랑합니다!':roundNo+'라운드';
   $('greetSub').textContent=roundNo===1?'서로 인사하고 시작!':'준비됐나요?';
   if(roundNo===1)speak(.96);
  }g=new Match({practice,seed:Date.now()});pointGuide=practice;autoPractice=automatic;
  pending=null;queue=[];acc=0;pulse=[];lastSecond=null;lastDir=null;paused=false;resultSaved=false;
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
  stopSpeech();series=new Series();roundNo=1;weather=series.weather;greetUntil=0;greetReply=0;
  setText('roundBadge','1 / 3 라운드 · ☀ 맑음');setText('seriesScore','');
  g=new Match({seed:9});mode='entry';paused=false;queue=[];pending=null;acc=0;lastSecond=null;
  $('event').hidden=true;$('instruction').textContent='방향키·WASD 또는 방향패드로 이동. 선을 그려 내 땅으로 돌아오세요.';
  modeLayer();paintOwners();hud();syncBgm();$('start').focus({preventScroll:true});
 }
 function finish(){
  if(mode==='practice'){donePractice();return;}
  mode='result';paused=false;modeLayer();hud();$('event').hidden=true;syncBgm();
  if(series.done){
   // 3라운드 종료: 캐릭터들이 사라지지 않고 필드 하단 사이드에 앉아 쉰다.
   const seats=[[5,22],[14,22],[23,22],[32,22]];
   g.teams.forEach((t,i)=>{t.seated=true;t.seat=seats[i][1]*g.w+seats[i][0];});
  }
  series.add(g.result,g.size);
  const totals=series.standings(), best=totals.find(row=>row.id===0);
  setText('seriesScore','누적 '+best.points+'점');
  setText('seriesResult',series.done?'최종 '+best.rank+'위 · 총 '+best.points+'점 · 평균 점령 '+best.percent.toFixed(1)+'%':'현재 종합 '+best.rank+'위 · 누적 '+best.points+'점');
  setText('retry',series.done?'새 3라운드 도전':'다음 라운드');
  const rows=g.result.rank, p=rows.find(r=>r.id===0), draw=rows.filter(r=>r.rank===1).length>1;
  setText('resultTitle',p.rank===1?(draw?'공동 1위':'운동장 점령 성공!'):p.rank+'위로 경기 종료');
  setText('resultLabel',roundNo+' / 3 라운드 · '+weather.label+' · '+(g.result.reason==='majority'?'60% 이상 점령':'90초 종료'));
  setText('resultStats','점령 '+(p.area/g.size*100).toFixed(1)+'% · 끊은 선 '+p.cuts+'회 · 최고 콤보 '+(p.combo?'×'+p.combo:'—')+' · '+p.score.toLocaleString()+'점');
  $('standing').replaceChildren(...(series.done?totals:rows).map(r=>{
   const li=document.createElement('li'), n=document.createElement('span'), v=document.createElement('b');
   n.textContent=r.rank+'위 '+teams[r.id];v.textContent=series.done?r.points+'점 · '+r.percent.toFixed(1)+'%':(r.area/g.size*100).toFixed(1)+'% · '+(5-r.rank)+'점';li.classList.toggle('mine',r.id===0);li.append(n,v);return li;
  }));
  const nick=[store.nick,...common.map(k=>get(k,{}).nick)].find(validName)||'';
  $('nick').value=nick;$('save').disabled=false;setText('saveStatus','이 기록은 공유 순위에 올라가지 않아요.');
  beep(p.rank===1?[[440,.11,0,.26],[554,.10,.15,.29],[660,.11,.3,.43]]:[[330,.07,0,.24],[277,.05,.15,.28]],'triangle');
  // 최종 우승 팡파레: 3라운드 종합 1위일 때만 한 번 더.
  if(series.done&&best.rank===1)beep([[523,.09,.55,.2],[659,.09,.7,.2],[784,.11,.85,.3],[1047,.12,1,.45]],'triangle');
  $('retry').focus({preventScroll:true});
 }
 function advance(now){
  let changed=false;
  pending=queue.shift()??null;
  if(pending!==null)lastDir=pending;
  g.tick(pending);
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
    if(e.id===0)message('상대 땅이 흔들렸어요 · 한 번 더 덮으면 빼앗아요');
   } else if(e.type==='cut'){
    if(e.id===0){
     queue=[];lastDir=null;message(e.lives?'꼬리가 끊겼어요 · 내 땅에서 다시 시작':'목숨 소진 · 최종 점령률 관전',true);
     beep([[210,.1,0,.18],[142,.07,.085,.24]],'triangle');
    }else if(e.by===0){message('상대 꼬리 차단!');beep([[570,.06,0,.21],[740,.055,.1,.18]]);}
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
