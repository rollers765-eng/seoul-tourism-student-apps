(()=>{
'use strict';
const $=id=>document.getElementById(id), pico=window.ArcadeAudio, fmt=n=>n.toLocaleString('ko-KR');
const names=['딸기 고양이','소다 토끼','귤 여우','버터 병아리','포도 곰','멜론 개구리'];
const lines=['<path d="M9 20 8 6l14 8m8 0 14-8-1 14" fill="#fff1e4"/>','<path d="M16 22C7 7 16 0 20 5l6 17m1-1 3-15c3-7 12-2 8 8l-5 9" fill="#f9ffff"/>','<path d="M9 23 6 6l17 9m7 0L46 6l-3 17" fill="#ffb45c"/>','<path d="M20 16c0-6 4-7 6-3 3-7 8-4 6 3" fill="#ffef8f"/>','<circle cx="13" cy="16" r="8" fill="#e2b4fc"/><circle cx="39" cy="16" r="8" fill="#e2b4fc"/>','<circle cx="15" cy="17" r="8" fill="#b5ef8c"/><circle cx="37" cy="17" r="8" fill="#b5ef8c"/>'];
const colors=['#fff1e4','#f6fdff','#ffb45c','#ffef8f','#e2b4fc','#b5ef8c'];
const faces=colors.map((fill,i)=>'<svg viewBox="0 0 52 52" aria-hidden="true"><g stroke="#573257" stroke-width="1.55" stroke-linejoin="round">'+lines[i]+'<path d="M7 31c0-10 8-17 19-17s19 7 19 17c0 9-9 15-19 15S7 40 7 31Z" fill="'+fill+'"/></g>'+(i===2?'<path d="M8 32q9-2 18 8 9-10 18-8c-1 8-10 13-18 13S9 40 8 32" fill="#fff0db"/>':'')+'<path d="M12 23q6-5 12-5" fill="none" stroke="white" stroke-opacity=".65" stroke-width="2.2" stroke-linecap="round"/><circle cx="19" cy="29" r="2.5" fill="#402349"/><circle cx="33" cy="29" r="2.5" fill="#402349"/><circle cx="18.5" cy="28.2" r=".65" fill="white"/><circle cx="32.5" cy="28.2" r=".65" fill="white"/><ellipse cx="14" cy="34" rx="3.3" ry="2" fill="#f47f9e" opacity=".66"/><ellipse cx="38" cy="34" rx="3.3" ry="2" fill="#f47f9e" opacity=".66"/>'+(i===3?'<path d="m22 33 4-3 4 3-4 4z" fill="#f7a157" stroke="#9d4f38" stroke-width="1"/>':'<path d="M23 34q3 5 6 0" fill="none" stroke="#704259" stroke-width="1.5" stroke-linecap="round"/>')+'</svg>');
const special={row:['↔','가로 줄팡'],col:['↕','세로 줄팡'],burst:['✧','별사탕'],star:['★','무지개팡']};
const cells=[],board=$('popBoard'), overlay=$('popOverlay'), live=$('popStatus'), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const iceStart=[10,13,19,20,43,44,50,53],key='seogwang.arcade.anipangpanggo.v1';
let best=0,session=null,ice=new Set(iceStart),b,rng,selected=-1,focus=0,hinted=new Set(),clock=0,deadline=0,score=0,busy=false,playing=false,round=0,pointer=null,suppress=0,comboTimer=0,sound=true;
try {const o=JSON.parse(localStorage.getItem(key)||'{}');if(Number.isSafeInteger(o.best)&&o.best>=0)best=o.best;sound=o.sound!==false;}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify({best,sound}));}catch{}}
function snd(k){if(sound)pico?.play(k);}
function report(){ $('popScore').textContent=fmt(score);$('popIce').textContent=String(ice.size);$('popBest').textContent=fmt(best);$('popLobbyBest').textContent=fmt(best); }
function status(text){live.textContent=text;}
function render(data=b,iceState=ice){
 for(let i=0;i<64;i++){const t=data[i],el=cells[i],s=special[t.s];el.className='p-tile c'+t.c+(iceState.has(i)?' ice':'')+(i===selected?' selected':'')+(hinted.has(i)?' hinted':'');
 const face=t.c+'-'+t.s;if(el.dataset.face!==face){el.dataset.face=face;el.innerHTML=faces[t.c]+(s?'<span class="p-special" aria-hidden="true">'+s[0]+'</span>':'');}
 el.setAttribute('aria-label',((i/8|0)+1)+'행 '+(i%8+1)+'열 '+names[t.c]+(s?', '+s[1]:'')+(iceState.has(i)?', 얼음':''));
 el.setAttribute('aria-pressed',String(i===selected));el.tabIndex=i===focus?0:-1;
 }
}
function combo(label){const e=$('popCombo');window.clearTimeout(comboTimer);e.textContent=label;e.classList.remove('shown');void e.offsetWidth;e.classList.add('shown');comboTimer=setTimeout(()=>e.classList.remove('shown'),710);}
function prepare(){
 rng=POP.random((Math.random()*4294967295)>>>0);b=POP.generate(rng);ice=new Set(iceStart);score=0;selected=-1;focus=0;hinted.clear();pointer=null;render();report();$('popTime').textContent='60';$('popMeter').style.transform='scaleX(1)';
}
function show(){
 $('lobby').hidden=true;$('game').hidden=true;$('popGame').hidden=false;
 overlay.hidden=false;$('popOverlayStart').textContent='게임 시작';$('popResult').textContent='팡팡, 준비됐나요?';$('popDesc').textContent='60초 안에 얼음 8칸을 깨고 최고점에 도전!';$('popHint').disabled=true;
 status('블록을 밀거나 두 칸을 차례로 누르세요.');prepare();if(sound&&pico)void pico.unlock().then(()=>snd('menu'));
 window.scrollTo(0,0);$('popTitle').focus();
}
function back(){
 round++;playing=false;busy=false;session=null;clearInterval(clock);clearTimeout(comboTimer);$('popCombo').classList.remove('shown');pico?.stopMusic();snd('menu');
 $('popGame').hidden=true;$('lobby').hidden=false;window.scrollTo(0,0);$('popEnter').focus();
}
function timer(){const left=Math.max(0,deadline-performance.now());$('popTime').textContent=String(Math.ceil(left/1000));$('popMeter').style.transform='scaleX('+left/60000+')';if(!left&&!busy)finish();}
function begin(){
 round++;session=round;playing=true;busy=false;prepare();deadline=performance.now()+60000;overlay.hidden=true;$('popHint').disabled=false;
 if(sound&&pico)void pico.unlock().then(()=>{if(playing&&session===round){snd('start');pico.startMusic();}});
 clearInterval(clock);clock=setInterval(timer,100);timer();cells[0].focus({preventScroll:true});
}
function finish(){
 if(!playing)return;playing=false;clearInterval(clock);pico?.stopMusic();$('popHint').disabled=true;const high=score>best;if(high){best=score;save();}report();
 snd(high?'record':ice.size?'time':'perfect');$('popResult').textContent=high?'내 최고 기록 갱신!':ice.size?'한 판 더 도전!':'얼음 미션 성공!';
 $('popDesc').textContent=fmt(score)+'점 · 얼음 '+(iceStart.length-ice.size)+'/'+iceStart.length+'칸';
 $('popOverlayStart').textContent='다시 시작';overlay.hidden=false;$('popOverlayStart').focus({preventScroll:true});
}
const sleep=ms=>new Promise(r=>setTimeout(r,reduced?0:ms));
async function move(indices){
 if(!playing||busy||performance.now()>=deadline)return;
 const seq=round;busy=true;selected=-1;hinted.clear();
 const result=POP.run(b,indices,ice,rng);
 if(!result){render(indices.length===2?POP.swap(b,...indices):b);indices.forEach(i=>cells[i].classList.add('invalid'));status('같은 친구가 이어지는 방향으로 바꿔 보세요.');await sleep(160);if(seq===round){render();busy=false;timer();}return;}
 for(const ev of result.events){
  if(seq!==round)return;
  if(ev.shuffled){render(ev.board,ev.ice);status('움직일 블록이 없어 보드를 섞었어요.');continue;}
  render(ev.old,ev.ice);ev.cleared.forEach(i=>cells[i].classList.add('popping'));
  if(ev.special||ev.triggered||ev.depth>1){combo(ev.depth>1?ev.depth+'연쇄 팡!':ev.triggered?'슈퍼 팡!':'특수 블록!');snd('perfect');}
  else snd('place');
  await sleep(170);if(seq!==round)return;
  render(ev.board,ev.ice);await sleep(70);
 }
 if(seq!==round)return;
 const cleared=ice.size>0&&result.ice.size===0;b=result.board;ice=result.ice;score+=result.score;render();report();
 status(cleared?'얼음 미션 완료! 남은 시간 동안 최고점을 노려요.':'+'+fmt(result.score)+'점 · 얼음 '+ice.size+'칸 남음');
 if(cleared)combo('미션 성공!');
 busy=false;timer();
}
function pick(i){if(!playing||busy||performance.now()>=deadline)return;
 focus=i;hinted.clear();
 if(i===selected){if(b[i].s){void move([i]);return;}selected=-1;}
 else if(selected>=0&&POP.adjacent(i,selected)){void move([selected,i]);return;}
 else selected=i;
 render();
}
for(let i=0;i<64;i++){const el=document.createElement('button');el.type='button';el.dataset.cell=i;el.addEventListener('click',()=>{if(performance.now()>=suppress)pick(i);});cells.push(el);board.append(el);}
board.addEventListener('pointerdown',e=>{const tile=e.target.closest('[data-cell]');if(!tile||!playing||busy)return;pointer={id:e.pointerId,i:+tile.dataset.cell,x:e.clientX,y:e.clientY};});
board.addEventListener('pointerup',e=>{
 if(!pointer||e.pointerId!==pointer.id)return;const q=pointer;pointer=null;const dx=e.clientX-q.x,dy=e.clientY-q.y;
 if(Math.max(Math.abs(dx),Math.abs(dy))<12)return;
 const j=q.i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):Math.sign(dy)*8);suppress=performance.now()+260;
 if(POP.adjacent(q.i,j)){e.preventDefault();focus=j;void move([q.i,j]);}
});board.addEventListener('pointercancel',()=>pointer=null);
board.addEventListener('keydown',e=>{const off={ArrowUp:-8,ArrowDown:8,ArrowLeft:-1,ArrowRight:1}[e.key];if(!off)return;e.preventDefault();const next=focus+off;if(POP.adjacent(focus,next)){focus=next;render();cells[focus].focus();}});
$('popHint').addEventListener('click',()=>{if(playing&&!busy){const h=POP.hint(b);hinted=new Set(h||[]);render();if(h)status(h.length===1?'반짝이는 특수 블록을 두 번 눌러 보세요.':'테두리가 반짝이는 두 칸을 바꿔 보세요.');}});
$('popSound').setAttribute('aria-pressed',String(sound));$('popSound').addEventListener('click',()=>{sound=!sound;$('popSound').setAttribute('aria-pressed',String(sound));if(sound&&pico)void pico.unlock().then(()=>{if(sound&&playing)pico.startMusic();});else pico?.stopMusic();save();});
$('popEnter').addEventListener('click',show);$('popBack').addEventListener('click',back);$('popOverlayStart').addEventListener('click',begin);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&playing)timer();});
$('popTeaser').innerHTML=[0,3,5,4].map((i,n)=>'<span class="p-tile c'+i+'" style="--float:'+([-1,-13,5,-5][n])+'px">'+faces[i]+'</span>').join('');
report();
})();
