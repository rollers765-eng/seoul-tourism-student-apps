(()=>{
'use strict';
const $=id=>document.getElementById(id), E=Object.fromEntries(['portal','lobby','game','gameTitle','lobbyBest','enter','back','time','score','best','canvas','overlay','result','detail','feedback','start','drop','save'].map(x=>[x,$(x)]));
const storeKey='seogwang.arcade.blockTower.best.v1', hoverColors=['#ffe28c','#f39fca','#a2f5d3','#b0a4ef','#8cc9fc'];
const c=E.canvas.getContext('2d'), AUDIO=window.ArcadeAudio;
const stage=document.createElement('canvas');stage.width=320;stage.height=300;const bg=stage.getContext('2d');
const sky=bg.createLinearGradient(0,0,0,300);sky.addColorStop(0,'#202953');sky.addColorStop(.58,'#4d356b');sky.addColorStop(1,'#d17a85');bg.fillStyle=sky;bg.fillRect(0,0,320,300);
for(let i=0;i<22;i++){const x=(19+i*73)%320,y=(11+i*43)%164;bg.fillStyle=i%3?'#ffdfad64':'#ffe8c9b5';bg.fillRect(x,y,i%3?1:2,i%3?1:2);}
bg.fillStyle='#ffce9e';bg.beginPath();bg.arc(265,56,19,0,Math.PI*2);bg.fill();bg.fillStyle='#252c57';bg.beginPath();bg.arc(273,50,16,0,Math.PI*2);bg.fill();
for(let layer=0;layer<2;layer++){const bottom=275+layer*2;for(let i=0;i<15;i++){const x=i*24-layer*10,y=bottom-28-(i*23+layer*19)%58;bg.fillStyle=layer?'#342745':'#554067';bg.fillRect(x,y,20+layer*4,bottom-y);bg.fillRect(x+3,y-3,7,3);for(let j=0;j<3;j++){if((i+j+layer)%3!==0){bg.fillStyle=layer?'#f9af7966':'#eaa18555';bg.fillRect(x+4+(j%2)*8,y+9+j*8,3,4);}}}}
bg.fillStyle='#272033';bg.fillRect(0,275,320,25);bg.fillStyle='#d58b99';bg.fillRect(0,275,320,2);for(let i=0;i<320;i+=17){bg.fillStyle=i%2?'#463450':'#3e2b46';bg.fillRect(i,284,10,2);}
let sparkle=null;const fancy=!matchMedia('(prefers-reduced-motion: reduce)').matches;
let best=0,s=null,raf=0,storage=true,dropMessage='',messageUntil=0;
let queuedRound=null,rankedRound=null,trace=[],lastDrop=-1000;
const mode=$('roundMode'), rankStatus=$('roundRankStatus');
try{const probe=storeKey+'.probe';localStorage.setItem(probe,'1');localStorage.removeItem(probe);const b=Number(localStorage.getItem(storeKey));if(Number.isSafeInteger(b)&&b>=0)best=b;}catch{storage=false;}
if(!storage)E.save.textContent='이 브라우저는 기록을 저장할 수 없어요. 현재 창에서만 기록이 유지됩니다.';
function record(){E.lobbyBest.textContent=best.toLocaleString('ko-KR');E.best.textContent=E.lobbyBest.textContent;}
function block(x,y,w,n,active=false){
 const radius=Math.min(5,w/3);
 c.fillStyle='#161027aa';c.beginPath();c.roundRect(x+2,y+4,w,19,radius);c.fill();
 const g=c.createLinearGradient(0,y,0,y+18);g.addColorStop(0,'#fff8');g.addColorStop(.24,hoverColors[n%hoverColors.length]);g.addColorStop(.77,hoverColors[n%hoverColors.length]);g.addColorStop(1,'#3b295b');
 c.fillStyle=hoverColors[n%hoverColors.length];c.beginPath();c.roundRect(x,y,w,18,radius);c.fill();c.fillStyle=g;c.fill();
 c.strokeStyle=active?'#fff2cb':'#fff7';c.lineWidth=active?1.3:1;c.stroke();c.lineWidth=1;
 if(w>13){c.fillStyle='#fff9';c.beginPath();c.roundRect(x+4,y+3,Math.min(w-8,w*.45),2,1);c.fill();}
}
function render(now){
 c.drawImage(stage,0,0);
 let bs=s?s.blocks:CORE.initial(0).blocks, first=Math.max(0,bs.length-10);
 for(let i=first;i<bs.length;i++){const item=bs[i];block(item.x,259-(i-first)*22,item.width,i);}
 if(s&&!s.ended){const upper=bs.at(-1),y=259-(bs.length-first)*22;const x=position(now);
  c.strokeStyle='#ffdda9a0';c.setLineDash([2,3]);c.beginPath();for(const edge of [upper.x,upper.x+upper.width]){c.moveTo(edge,y-6);c.lineTo(edge,y+19);}c.stroke();c.setLineDash([]);
  block(x,y,upper.width,bs.length,true);
 }
 if(sparkle && fancy && now>sparkle.at){const elapsed=now-sparkle.at, t=elapsed/410;if(t<1){
  c.save();c.globalAlpha=1-t;for(let i=0;i<9;i++){let angle=i*Math.PI*2/9;const x=sparkle.x+Math.cos(angle)*t*29,y=sparkle.y+Math.sin(angle)*t*16+t*t*11;c.fillStyle=i%2?'#fff0b1':'#ffc084';c.fillRect(x,y,i%3===0?3:2,2);}c.restore();
 }}
}
function position(now){const span=CORE.W-s.blocks.at(-1).width;return CORE.movingX(span,s.move,now,.095+Math.min(s.blocks.length-1,14)*.009);}
function outputs(now){E.time.textContent=s?CORE.remaining(s,now):60;E.score.textContent=(s?.score??0).toLocaleString('ko-KR');}
function finish(type){
 cancelAnimationFrame(raf);raf=0;const prev=best;if(s.score>best){best=s.score;try{if(storage)localStorage.setItem(storeKey,String(best));}catch{storage=false;E.save.textContent='저장되지 않았어요. 현재 창에서만 기록이 유지됩니다.';}}
 AUDIO?.stopMusic();AUDIO?.play(s.score>prev?'record':type==='time'?'time':'fail');record();E.overlay.hidden=false;E.result.textContent=s.score>prev?'내 최고 기록 갱신!':type==='time'?'60초가 끝났어요!':'탑이 무너졌어요!';
 E.detail.textContent=s.score.toLocaleString('ko-KR')+'점 · '+(s.blocks.length-1)+'층';const submitted=rankedRound;rankedRound=null;E.start.textContent=submitted?'연습 다시 시작':'다시 시작';E.start.disabled=false;E.drop.disabled=true;E.feedback.textContent='';E.start.focus();
 if(submitted){const end=type==='time'?60000:trace.at(-1);RANK.submit(submitted,trace.slice(),end,type);}
}
function frame(now){if(!s||s.ended)return;outputs(now);if(!CORE.remaining(s,now)){s={...s,ended:'time'};render(now);finish('time');return;}render(now);E.feedback.textContent=now<=messageUntil?dropMessage:'';raf=requestAnimationFrame(frame);}
function begin(){rankedRound=queuedRound;queuedRound=null;trace=[];lastDrop=-1000;rankStatus.textContent='';rankStatus.dataset.token=rankedRound?.token??'';mode.textContent=rankedRound?'랭킹 도전 · '+rankedRound.nickname:'연습 모드 · 기기 기록만 저장';const now=performance.now();if(AUDIO)void AUDIO.unlock().then(()=>{if(s && !s.ended && s.start===now){AUDIO.play('start');AUDIO.startMusic();}});sparkle=null;cancelAnimationFrame(raf);s=CORE.initial(now);E.overlay.hidden=true;E.start.disabled=true;E.drop.disabled=false;E.drop.focus();messageUntil=0;frame(now);}
function drop(){if(!s||s.ended)return;const elapsed=Math.floor(performance.now()-s.start);if(elapsed-lastDrop<55)return;lastDrop=elapsed;const now=s.start+elapsed,old=s;if(rankedRound&&elapsed<60000)trace.push(elapsed);s=CORE.drop(s,position(now),now);outputs(now);render(now);
 if(s.ended){finish(s.ended);return;}
 const perfect=s.score-old.score===150;AUDIO?.play(perfect?'perfect':'place');if(perfect){const b=s.blocks.at(-1);sparkle={x:b.x+b.width/2,y:259-Math.min(s.blocks.length-1,9)*22,at:now};}
 dropMessage=perfect?(s.streak>1?'딱 맞았다! '+s.streak+'연속 · +150':'딱 맞았다! +150'):'좋아요! +100';messageUntil=now+720;E.feedback.textContent=dropMessage;
}
function open(round=null){queuedRound=round?.token?round:null;mode.textContent=queuedRound?'랭킹 도전 · '+queuedRound.nickname:'연습 모드 · 기기 기록만 저장';rankStatus.textContent='';if(AUDIO)void AUDIO.unlock().then(()=>{if(!E.game.hidden&&!s)AUDIO.play('menu');});E.lobby.hidden=true;E.game.hidden=false;window.scrollTo(0,0);render(0);outputs(0);E.gameTitle.focus();}
function close(){queuedRound=null;rankedRound=null;rankStatus.dataset.token='';AUDIO?.stopMusic();AUDIO?.play('menu');sparkle=null;cancelAnimationFrame(raf);raf=0;s=null;E.overlay.hidden=false;E.result.textContent='준비되면 시작!';E.detail.textContent='움직이는 블록을 탑 위에 맞춰요.';E.start.textContent='시작';E.start.disabled=false;E.drop.disabled=true;E.feedback.textContent='';E.game.hidden=true;E.lobby.hidden=false;window.scrollTo(0,0);E.enter.focus();RANK.refresh();}
if(location.pathname.split('/').includes('seogwang-arcade'))E.portal.href='../';
E.enter.addEventListener('click',open);E.back.addEventListener('click',close);E.start.addEventListener('click',begin);E.drop.addEventListener('click',drop);E.canvas.addEventListener('click',drop);
document.addEventListener('keydown',e=>{if(e.code!=='Space'||E.game.hidden||!s||s.ended||e.ctrlKey||e.altKey||e.metaKey)return;e.preventDefault();if(!e.repeat)drop();});
for(const el of document.querySelectorAll('[data-audio]')){const key=el.dataset.audio;el.setAttribute('aria-pressed',String(!!AUDIO?.get(key)));el.disabled=!AUDIO;el.addEventListener('click',()=>{AUDIO?.unlock();const on=!AUDIO.get(key);AUDIO.set(key,on);el.setAttribute('aria-pressed',String(on));if(key==='music'&&on&&s&&!s.ended)AUDIO.startMusic();});}
RANK.onPlay(open);RANK.refresh();record();
})();
