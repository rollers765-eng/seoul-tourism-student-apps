import {AIR,END,FPS,Sim,weekKey,nickname,canOperate} from './core.mjs';
import {render} from './art.mjs';
import {device,req,local,saveLocal} from './rank.mjs';
const $=id=>document.getElementById(id),cv=$('airport'),ids=['title','play','controls','results','board'];
let sim=null,which='title',previousView='title',selected=0,raf=0,last=0,lag=0,paused=false,token=null,muted=false,actx,myRank='',busy=false,boardTurn=0,flightsSignature='';
const radio=new Map(); const time=v=>Math.floor(v/60)+':'+String(v%60).padStart(2,'0');
const weekLabel=w=>w.replace('-W','년 ')+'주차 · 한국시간';
$('week').textContent=weekLabel(weekKey());
function view(next){which=next;for(const x of ids)$(x).hidden=x!==next&&!(x==='controls'&&next==='play');$('field').hidden=next==='board'||next==='results';}
function beep(kind){
 if(muted||!actx||actx.state!=='running')return;
 const t=actx.currentTime,o=actx.createOscillator(),v=actx.createGain();o.type=kind==='warn'?'triangle':'sine';
 o.frequency.setValueAtTime(kind==='warn'?365:660,t);o.frequency.setValueAtTime(kind==='warn'?283:515,t+.055);
 v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.12,t+.012);v.gain.exponentialRampToValueAtTime(.0001,t+.13);
 o.connect(v).connect(actx.destination);o.start(t);o.stop(t+.14);
}
function events(){for(const e of sim.events.splice(0)){radio.set(e.id,{...e,until:sim.tick+2.2*FPS});beep(e.kind);}
 for(const [id,o] of radio)if(o.until<sim.tick)radio.delete(id);}
$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'🔇 무전 꺼짐':'🔊 무전 켜짐';$('sound').setAttribute('aria-pressed',String(muted));if(!muted)actx?.resume().catch(()=>{});};
function resize(){
 const b=cv.getBoundingClientRect();if(!b.width)return;
 const ratio=Math.min(devicePixelRatio||1,1.65),w=Math.round(b.width*ratio);cv.width=w;cv.height=Math.round(w*560/960);
 render(cv,sim,selected,radio);
}
new ResizeObserver(resize).observe(cv);
const oper=p=>canOperate(p)||p.state==='lineup';
const label=p=>'S'+String(p.id).padStart(2,'0');
function actions(){
 const p=sim?.air.find(p=>p.id===selected&&oper(p)),dep=p?.kind==='out',inbound=p?.state==='approach',committed=inbound&&sim.eta(p)<=4;
 const states={join:'게이트에서 유도로 진입 중',taxi:'유도로에서 앞 비행기를 따라가는 중',hold:'대기선 · 바로 이륙하거나 먼저 정대할 수 있어요',lineup:'활주로 방향으로 정대 중',lined:'정대 완료 · 이륙 허가 대기'};
 $('selected').textContent=p?label(p)+' · '+AIR[p.type].name:'기체를 선택하세요';
 $('hint').textContent=p?(inbound?(committed?'착륙 확정 · 추가 명령 불가':'접지까지 '+Math.ceil(sim.eta(p))+'초 · '+['감속','보통','가속'][p.speedMode]):states[p.state]):'기체나 아래 항공편을 누르세요.';
 $('take').hidden=!dep;$('wait').hidden=!dep;$('lineup').hidden=!dep||p.state==='lined';$('around').hidden=!inbound;
 $('take').disabled=paused||!p||!['hold','lined'].includes(p.state);
 $('lineup').disabled=paused||p?.state!=='hold';$('wait').disabled=paused||!p||p.state==='lineup';
 $('around').disabled=paused||!inbound||committed;$('around').textContent=committed?'착륙 확정':'↻ 복행';
 ['slow','normal','fast'].forEach((name,i)=>{
  const b=$(name);b.hidden=!inbound;b.disabled=paused||!inbound||committed||p.speedMode===i;b.setAttribute('aria-pressed',String(inbound&&p.speedMode===i));
 });
 const flights=sim?.air.filter(oper)??[],signature=flights.map(a=>a.id+':'+a.state).join(',')+'|'+selected;
 if(signature!==flightsSignature){flightsSignature=signature;$('flights').replaceChildren(...flights.map(a=>{
  const b=document.createElement('button');b.textContent=(a.kind==='out'?'↑ ':'↓ ')+label(a);b.setAttribute('aria-pressed',String(selected===a.id));b.onclick=()=>{selected=a.id;actions();};return b;
 }));}
}
function hud(){
 $('clock').textContent=time(Math.ceil((END-sim.tick)/FPS));$('points').textContent=sim.score.toLocaleString();$('cleared').textContent=sim.clear+'대';
 const eta=Math.min(Infinity,...sim.air.filter(p=>p.state==='approach').map(a=>sim.eta(a)));$('eta').textContent=Number.isFinite(eta)?Math.ceil(eta)+'초':'—';$('risk').hidden=!sim.risk;
}
function frame(now){
 if(which!=='play'||paused)return;
 lag+=Math.min(100,now-last);last=now;
 while(lag>=1000/FPS&&!sim.done){sim.advance();events();lag-=1000/FPS;}
 render(cv,sim,selected,radio);hud();actions();if(sim.done)finish();else raf=requestAnimationFrame(frame);
}
async function start(){
 if(busy)return; busy=true;const b=which==='results'?$('retry'):$('start');b.disabled=true;
 try{if(!actx){const Audio=window.AudioContext||window.webkitAudioContext;if(Audio)actx=new Audio();}actx?.resume().catch(()=>{});}catch{}
 token=null;let week=weekKey();try{const r=await req('start',{device});token=r.token;week=r.week;}catch{}
 cancelAnimationFrame(raf);sim=new Sim(week);selected=0;paused=false;radio.clear();lag=0;last=performance.now();
 $('pause').textContent='일시정지';view('play');resize();hud();actions();raf=requestAnimationFrame(frame);busy=false;b.disabled=false;
}
function action(act){if(paused||which!=='play')return;if(act==='wait'){const p=sim.air.find(x=>x.id===selected);if(p){radio.set(p.id,{text:'대기 유지합니다.',until:sim.tick+58});beep('radio');}return;}
 if(sim.command(selected,act)){events();actions();}}
for(const cmd of ['take','wait','lineup','slow','normal','fast','around'])$(cmd).onclick=()=>action(cmd);
function setPause(v){if(which!=='play'||paused===v)return;paused=v;cancelAnimationFrame(raf);$('pause').textContent=v?'계속하기':'일시정지';if(!v){last=performance.now();lag=0;raf=requestAnimationFrame(frame);}actions();}
$('pause').onclick=()=>setPause(!paused);document.addEventListener('visibilitychange',()=>{if(document.hidden)setPause(true);});
cv.addEventListener('pointerup',e=>{if(which!=='play'||paused)return;const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*960/r.width,y=(e.clientY-r.top)*560/r.height;
 const hit=sim.air.filter(oper).map(a=>[a,Math.hypot(x-a.x,y-a.y)]).filter(([a,d])=>d<=Math.max(30,AIR[a.type].size+10)).sort((a,b)=>a[1]-b[1])[0];selected=hit?.[0].id??0;actions();});
document.addEventListener('keydown',e=>{
 if(which!=='play'||paused||e.target.matches('button,input,a,select'))return;
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();const a=sim.air.filter(oper);if(!a.length)return;const i=a.findIndex(p=>p.id===selected);selected=a[i<0?0:(i+(e.key==='ArrowRight'?1:a.length-1))%a.length].id;actions();
 }else if(e.code==='Space'){e.preventDefault();const p=sim.air.find(p=>p.id===selected);if(p)action(p.kind==='in'?'around':'take');}
});
function finish(){
 saveLocal(sim.week,sim.score);view('results');
 $('outcome').textContent=sim.done==='success'?'3분 무사고 관제 완료!':'활주로 접촉으로 관제 종료';
 $('totals').textContent=sim.score.toLocaleString()+'점 · 안전 처리 '+sim.clear+'대';
 $('summary').textContent='처리 '+sim.points+'점 · 지연 −'+sim.penalty+'점 · 보너스 +'+(sim.done==='success'?500:0)+'점';
 $('claim').hidden=!token||sim.score<=0;$('claim').reset();$('status').textContent=token?'실명이나 학번 대신 별명을 사용하세요.':'공유 순위 연결 안 됨 · 이 기기 기록만 저장했어요.';
}
$('claim').onsubmit=async e=>{
 e.preventDefault();if(busy||!sim||!token)return;const n=nickname($('nick').value);if(!n){$('status').textContent='별명은 한글·영문·숫자 2~10자로 입력해 주세요. 금칙어와 숫자만 있는 별명은 쓸 수 없어요.';return;}
 busy=true;const b=$('claim').querySelector('button');b.disabled=true;
 try{const d=await req('submit',{device,token,nickname:n,log:sim.log});myRank=d.entry_id??'';$('status').textContent=d.saved?'주간 공유 순위에 등록했어요.':'같은 주의 더 높은 기록을 유지했어요.';$('claim').hidden=true;}
 catch(err){$('status').textContent=(err.message||'공유 순위 연결 실패')+' 이 기기 기록은 저장돼 있어요.';}
 finally{busy=false;b.disabled=false;}
};
async function board(){
 if(which!=='board'){previousView=which;view('board');}
 const serial=++boardTurn,w=sim?.week??weekKey(),ol=$('leaders');
 $('boardWeek').textContent=weekLabel(w);$('boardStatus').textContent='공유 순위 불러오는 중…';ol.replaceChildren();
 try{const r=await req('board',{week:w});if(serial!==boardTurn)return;
  for(const [i,row] of r.entries.entries()){const li=document.createElement('li');li.textContent=(['🥇 ','🥈 ','🥉 '][i]??'')+row.nickname+' · '+row.score.toLocaleString()+'점';if(row.entry_id===myRank)li.className='mine';ol.append(li);}
  $('boardStatus').textContent=r.entries.length?'모두가 보는 이번 주 TOP 10':'아직 공개 기록이 없어요. 첫 기록에 도전해 보세요.';
 }catch{if(serial!==boardTurn)return;$('boardStatus').textContent='공유 순위 연결 안 됨 · 이 기기 최고 기록: '+(local(w)?.score?.toLocaleString()??'없음');}
}
$('start').onclick=start;$('retry').onclick=start;$('home').onclick=()=>{sim=null;selected=0;radio.clear();view('title');resize();};$('resultBoard').onclick=board;$('openBoard').onclick=board;$('reload').onclick=board;
$('closeBoard').onclick=()=>{boardTurn++;view(previousView);if(previousView==='title')resize();};
view('title');resize();
