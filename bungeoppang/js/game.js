(function(global){
'use strict';
const STORAGE_KEY = 'seogwang_bungeoppang_v1';
const audio=global.BungeoAudio;
const $=id=>document.getElementById(id);
// Artwork shared by the title and responsive backdrop.
const artwork=file=>'assets/'+file;
const stage=document.querySelector('main');
const sign=document.querySelector('.hero');
if(stage?.dataset?.portrait && sign?.dataset?.art){
  sign.src=artwork(sign.dataset.art);
  stage.style.setProperty('--portrait','url('+artwork(stage.dataset.portrait)+')');
}
const dom={toastLayer:$('toastLayer')};
const money=n=>Number(n).toLocaleString('ko-KR')+'원';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const names=['반죽','팥','슈크림','고구마','피자'];
const icons=['assets/tool-batter.png','assets/ing-redbean.png','assets/ing-custard.png','assets/ing-sweetpotato.png','assets/ing-pizza.png'];
const shortNames=['','팥','슈','고','피'];
const flavorKeys=['','redbean','custard','sweetpotato','pizza'];
// 6차 판매 단가: 팥 < 슈크림 < 고구마 < 피자
const prices=[0,500,600,800,1000];
// 6차 상점: 추가 불판(4→6→9칸), 고구마·피자 소 해금, 굽는 속도 향상, 보온 트레이 확장
const goods=[
 ['불판 추가(4→6→9칸)',[8000,14000]],
 ['고구마 소',[6000]],
 ['피자 소',[10000]],
 ['굽는 속도 향상',[4000,7500,12000]],
 ['보온 트레이 넓히기(+6개)',[3500,7000]]
];
const MOLD_COUNTS=[4,6,9];
// 손님 13종: 기존 5종 + 학생·아이·아주머니·회사원·대학생·할아버지·할머니·아저씨 (기존 0~4번 순서·방문 기록 유지)
const CUSTOMER_NAMES=['여학생','목도리 여성','남학생','직장인','어르신','고등학생','아이','아주머니','회사원','대학생','할아버지','할머니','아저씨'];
const CUSTOMER_CLOCK=['phone','phone','phone','watch','watch','phone','watch','phone','watch','phone','watch','watch','phone'];
// 특별 손님 4명: 랜덤 방문 · 대량주문 5개 · 인내심이 닳지 않고 줄 때까지 기다림
const VIP_KEYS=['influencer','chef','pastor','pe','young-pastor'];
const VIP_NAMES=['인플루언서','이준엽 조리과 선생님','조원철 목사님','이충언 체육 선생님','정의주 목사님'];
const VIP={count:5,chance:0.18,bonus:1000,wait:'줄 때까지 기다림'};
// 앞면·뒷면 별도 굽기 게이지. 완성(황금)과 완벽 구간은 기존 폭의 정확히 2배다.
// 기존: 완성 70~90%(폭 20), 완벽 82~88%(폭 6) → 확장: 완성 50~90%(폭 40), 완벽 74~86%(폭 12).
// 2026-12-25 선생님 말씀(너무 촉박하고 금방 탐, 황금 구간 넓히기): 완벽 70~90%·완성 50~95%로 넓히고,
// 앞면은 뒤집을 때가 된 뒤(40%~), 뒷면은 완벽 구간에 들어선 뒤(70%~) 불이 약해지듯 0.55배로 천천히 익는다(타기까지 여유).
const COOK={max:112,frontFlip:40,doneMin:50,doneMax:95,perfectMin:70,perfectMax:90,scaleMax:100,slow:.55};
// 2026-12-22 개편: 굽기 실력이 매출로 이어진다. 뒷면 완벽 1.2배 · 황금빛 1배 · 진한 갈색 0.8배,
// 앞면을 95% 넘겨 뒤집었으면 한 단계 낮춘다. 품질 값이 없는 옛 저장 빵은 1배(황금빛)로 본다.
const QUALITY={perfect:1.2,golden:1,plain:.8};
const QUALITY_ORDER=['plain','golden','perfect'];
// 2026-12-22 입소문: 황금빛 +1·완벽 +2. 10점마다 1단계(최대 5). 2일차부터 단계마다 손님이 10%씩 빨리 오고 주문이 커진다.
// 입소문(2026-12-25 선생님 말씀: 처음엔 손님이 적고, 입소문이 나야 많이 온다): 만족한 손님이 소문을 낸다.
// 기분 좋게 받은 손님 +2, 보통 +1, 특별 손님 +4, 기다리다 그냥 간 손님 -3. 단계 기준은 누적 점수.
const BUZZ={happy:2,neutral:1,vip:4,miss:3,steps:[0,15,40,80,130,200],maxLevel:5};
// 2026-12-22 오후 선생님 지시 모음
// 특별 손님은 하루의 22%·58% 지점에 반드시 온다(하루 2회 이상). 탄 붕어빵 양동이는 5개가 차면 처리비 5,000원.
const VIP_PLAN=[.22,.58];
const BIN={cap:5,fee:5000};
const SLOTS=3;
// 손님 대기 반응 4단계: 남은 인내심 비율 기준 (웃으며 대기 → 웃음 사라짐 → 시계 보며 화남 → 그냥 갈게요)
const MOOD={happy:2/3,neutral:1/3,leaveTime:1};
// 6차 하루 시간대 5단계: 아침 → 낮 → 노을 → 저녁 → 밤
const TIME_PHASES=[
 {key:'morning',label:'아침',max:.2},
 {key:'day',label:'낮',max:.4},
 {key:'sunset',label:'노을',max:.6},
 {key:'evening',label:'저녁',max:.8},
 {key:'night',label:'밤',max:1}
];
function timePhase(f){const x=Math.min(.999999,Math.max(0,Number(f)||0));return TIME_PHASES.find(p=>x<p.max)||TIME_PHASES[TIME_PHASES.length-1];}
function dayFraction(){
  if(!run)return 0;
  if(run.mode==='endless'){const L=Number(run.dayLen)||60,t=((run.time-90)%L+L)%L;return Math.min(1,Math.max(0,t/L));}
  const total=Number(run.dayLen)||daySeconds(run.day);
  return Math.min(1,Math.max(0,1-run.time/total));
}
// 2026-12-25 선생님 말씀: 10일 장사가 끝나면 15일, 15일이 끝나면 30일로 이어 간다(번 돈·장비·입소문 그대로).
// 순위는 단계마다 따로 쌓는다(1~10일 10일 장사, 11~15일 15일 장사, 16~30일 30일 장사). 예전 10일 기록은 그대로 둔다.
const STAGES=[10,15,30];
const stageEnd=d=>STAGES.find(s=>d<=s)||STAGES[STAGES.length-1];
const nextStage=d=>STAGES.find(s=>s>d)||0;
const rankModeOf=r=>r&&r.mode==='endless'?'endless':(Number(r&&r.day)||1)<=10?'tenDay':(Number(r&&r.day)||1)<=15?'day15':'day30';
const STAGE_NAMES={tenDay:'10일 장사',day15:'15일 장사',day30:'30일 장사',endless:'무한 장사'};
function musicTrackForRun(){ if(!run)return 1; return run.day<=3?1:run.day<=7?2:3; }
// 2026-12-24 선생님 지시: 하루를 2배로. 같은 손님 간격에서 하루 매출이 2배쯤 되므로 목표도 2배로 맞춘다.
// 11일차부터는 하루 +1,500원씩만 올린다(15일 64,500원, 30일 87,000원). 손님 수가 하루 180초에서 더 늘지 않기 때문.
function getDayGoal(day) { return day <= 1 ? 6000 : day <= 10 ? 12000 + (day - 1) * 5000 : 57000 + (day - 10) * 1500; }
function daySeconds(day) { return Math.min(180, 120 + (day - 1) * 6); }
const ENDLESS_DAY=120;
function defaultStore(){
  return { records: { tenDay: [], endless: [] }, winter:{cash:0,levels:[0,0,0,0,0],visits:[0,0,0,0,0],run:null,music:true,sound:true} };
}
function migratedWinter(old){
  const w={...defaultStore().winter};
  if(old&&old.settings){w.sound=old.settings.sfx!==false;w.music=old.settings.bgm!==false}
  const sv=old&&old.savedTenDay;
  if(sv&&sv.day>=1&&sv.day<=10){
    const u=sv.upgrades||{};
    w.cash=Number(sv.wallet)||0;
    w.levels=[u.mold>0?1:0,u.sweetpotato>0?1:0,u.pizza>0?1:0,Math.min(3,u.heat||0),Math.min(2,u.tray||0)];
    w.run={mode:'tenDay',day:sv.day,total:Number(sv.totalSales)||0,goal:getDayGoal(sv.day),sales:0,time:daySeconds(sv.day),hearts:3,combo:0,best:Number(sv.runMaxCombo)||0,fever:0,served:Number(sv.totalServed)||0,missed:0,perfect:0,tool:1,customers:[],tray:[],molds:Array.from({length:w.levels[0]?6:4},()=>({state:'empty',progress:0,flavor:0})),first:false,next:0.6};
  }
  return w;
}
let store=defaultStore(), writable=true, previous;
try{
  previous=localStorage.getItem(STORAGE_KEY);
  if(previous!==null){
    const old=JSON.parse(previous);
    if(!Array.isArray(old.records.tenDay)||!Array.isArray(old.records.endless))throw Error();
    const hasWinter=old.winter&&typeof old.winter==='object'&&Array.isArray(old.winter.levels);
    store={...store,...old,winter:hasWinter?{...store.winter,...old.winter}:migratedWinter(old)};
  }
}catch{writable=false}
const data=store.winter, levels=data.levels;
if(!Array.isArray(data.visits))data.visits=[];
while(data.visits.length<CUSTOMER_NAMES.length)data.visits.push(0);
let run=data.run,screen='title',back='title',serial=0,elapsed=0,rankTab='tenDay',nickNext='',dayRank={state:'idle',place:null,sales:0};
let rankSource='remote',rankData={tenDay:{state:'idle',rows:[],at:0},day15:{state:'idle',rows:[],at:0},day30:{state:'idle',rows:[],at:0},endless:{state:'idle',rows:[],at:0}},myRanks={tenDay:null,day15:null,day30:null,endless:null},rankSubmit={mode:'',state:'idle',ok:false,place:null,nickname:'',sales:0,reason:''};
function toast(message){
  while (dom.toastLayer.children.length >= 3) { dom.toastLayer.removeChild(dom.toastLayer.firstChild); }
  const el=document.createElement('div');
  if(message.startsWith('+'))el.className='reward';
  if(/완벽!|황금빛!/.test(message))el.className='spark';
  el.textContent=message;dom.toastLayer.append(el);
  setTimeout(()=>el.remove(),1700);
}
function resetProgress(){
  try{localStorage.setItem(STORAGE_KEY+'.reset-backup',JSON.stringify(data))}catch(e){}
  data.cash=0;
  for(let i=0;i<levels.length;i++)levels[i]=0;
  data.run=null;data.endlessRun=null;run=null;
  for(let i=0;i<data.visits.length;i++)data.visits[i]=0;
  save();
  toast('게임을 처음부터 다시 시작해요. 기록은 그대로예요.');
}
function save(){
  if(!writable)return;
  try{
    if(localStorage.getItem(STORAGE_KEY)!==previous)throw Error();
    if(previous && !localStorage.getItem(STORAGE_KEY+'.backup'))localStorage.setItem(STORAGE_KEY+'.backup',previous);
    const json=JSON.stringify(store);
    localStorage.setItem(STORAGE_KEY,json);previous=json;
  }catch{writable=false;toast('저장 중단 · 기존 데이터는 유지됩니다')}
}
const empty=()=>({state:'empty',progress:0,flavor:0});
function bakeQuality(front,back){
  let i=back>=COOK.perfectMin&&back<=COOK.perfectMax?2:back<=COOK.doneMax?1:0;
  if(Number(front)>COOK.doneMax)i=Math.max(0,i-1);
  const key=QUALITY_ORDER[i];return {key,value:QUALITY[key]};
}
// 10일 장사의 서빙 수·최고 콤보는 성공한 날을 모두 합친 값이다(매출 total과 같은 기준). 하루 값은 run.served·run.best.
const servedAll=r=>(Number(r&&r.prevServed)||0)+(Number(r&&r.served)||0);
const bestAll=r=>Math.max(Number(r&&r.prevBest)||0,Number(r&&r.best)||0);
const qualityOf=x=>Number(x&&x.quality)||1;
const qualityKey=x=>{const v=qualityOf(x);return v>=QUALITY.perfect?'perfect':v<QUALITY.golden?'plain':'golden';};
const bestFirst=items=>items.slice().sort((a,b)=>qualityOf(b)-qualityOf(a));
function lowestQualityIndex(tray){let k=-1,min=Infinity;(tray||[]).forEach((x,i)=>{const v=qualityOf(x);if(v<min){min=v;k=i}});return k;}
const itemsValue=items=>items.reduce((s,x)=>s+prices[x.flavor]*qualityOf(x),0);
const buzzLevel=b=>{const v=Number(b)||0;let l=0;while(l<BUZZ.maxLevel&&v>=BUZZ.steps[l+1])l++;return l;};
// 1일차는 천천히 익숙해지는 날: 손님 최대 2명, 한 개씩, 7.5초 간격
// 손님 수는 입소문 단계가 정한다: 소문이 없으면 2명까지·9초 간격, 5단계면 3명까지·3.8초 간격(날이 갈수록 조금 더 자주, 최소 3초)
const BUZZ_GAP=[9,7.5,6.3,5.3,4.5,3.8],BUZZ_PULL=[8,6,4.8,3.8,3.2,2.7];
const maxGuests=(day,buzz)=>day<=1?2:buzzLevel(buzz)>=2?3:2;
const orderMax=(day,buzz)=>{const l=buzzLevel(buzz);return day<=1?1:l>=4&&day>4?4:l>=2?3:2;};
const spawnGap=(day,buzz)=>day<=1?9:Math.max(3,BUZZ_GAP[buzzLevel(buzz)]-.05*day);
// 손님을 받고 나서 다음 손님이 오기까지 최대 몇 초(소문이 날수록 금방 온다)
const servePull=buzz=>run&&run.day<=1?9:BUZZ_PULL[buzzLevel(buzz)];
function addBuzz(n){
  const before=buzzLevel(run.buzz);
  run.buzz=Math.max(0,(Number(run.buzz)||0)+n);
  const after=buzzLevel(run.buzz);
  if(run.day>1&&after>before)toast('입소문 '+after+'단계! 손님이 더 자주 와요');
  return after!==before;
}
// 2026-12-22 시작 화면에서 게임 그림을 미리 받아 둔다(틀·불판은 처음 쓸 때 늦게 뜨던 문제). 손님 그림은 조금 뒤에.
function preloadArt(){
  if(typeof Image==='undefined')return;
  const core=['grill-base','mold-empty','mold-batter','mold-filling','mold-filling-custard','mold-filling-sweetpotato','mold-filling-pizza','mold-flour','mold-cooked','mold-golden','mold-overcooked','mold-burnt','trash-bin','bungeo-icon','tool-batter','ing-redbean','ing-custard','ing-sweetpotato','ing-pizza'];
  const guests=CUSTOMER_NAMES.map((_,i)=>'customer-'+(i+1)).concat(VIP_KEYS.map(k=>'customer-vip-'+k));
  const load=list=>list.forEach(n=>{try{const im=new Image();im.decoding='async';im.src='assets/'+n+'.png';}catch{}});
  load(core);load(['showcase/rack-lower','showcase/rack-upper-left','showcase/rack-upper-right'].concat(['redbean','custard','sweetpotato','pizza'].flatMap(f=>['showcase/bun-'+f+'-golden','showcase/bun-'+f+'-plain'])));setTimeout(()=>load(guests),1200);
}
// 2026-12-22 주전자로 반죽 붓기 연출. 틀 버튼 안은 render()가 다시 그리므로 불판 위에 따로 띄운다.
function pourFx(i){
  if(typeof document==='undefined'||!document.getElementById)return;
  if(global.matchMedia&&global.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const grid=document.getElementById('molds'),el=grid&&grid.children[i],tool=document.querySelector('#tools [data-tool="0"]');
  if(!el||!tool||!el.getBoundingClientRect)return;
  const m=el.getBoundingClientRect(),t=tool.getBoundingClientRect();
  const k=Math.max(48,m.width*.78),kh=k*202/256;
  const cx=m.left+m.width/2,mtop=m.top,mcy=m.top+m.height/2;
  // 주전자 중심: 틀 오른쪽 위. -40도 기울이면 왼쪽 주둥이가 틀 가운데 위로 온다.
  const px=cx+k*.35,py=mtop-k*.15,sx=t.left+t.width/2,sy=t.top+t.height/2;
  const kettle=document.createElement('div');kettle.className='pour-kettle';kettle.setAttribute('aria-hidden','true');
  kettle.style.width=k+'px';kettle.style.height=kh+'px';kettle.style.left=(-k/2)+'px';kettle.style.top=(-kh/2)+'px';
  const stream=document.createElement('div');stream.className='pour-stream';stream.setAttribute('aria-hidden','true');
  const spx=cx-k*.16,spy=mtop+k*.02,len=Math.max(12,mcy-spy);
  stream.style.left=(spx-Math.max(4,k*.05))+'px';stream.style.top=spy+'px';stream.style.width=Math.max(8,k*.1)+'px';stream.style.height=len+'px';
  document.body.append(stream,kettle);tool.classList.add('lifted');
  const T=(x,y,r)=>`translate(${x}px,${y}px) rotate(${r}deg)`;
  if(typeof kettle.animate!=='function'){kettle.remove();stream.remove();tool.classList.remove('lifted');return;}
  kettle.animate([
    {transform:T(sx,sy,0),opacity:.2},
    {transform:T(sx,sy-20,-6),opacity:1,offset:.12},
    {transform:T(px,py,-12),opacity:1,offset:.38},
    {transform:T(px,py,-40),opacity:1,offset:.52},
    {transform:T(px,py,-42),opacity:1,offset:.8},
    {transform:T(sx,sy,0),opacity:.2}
  ],{duration:1000,easing:'ease-in-out',fill:'forwards'});
  stream.animate([
    {transform:'scaleY(0)',opacity:0},
    {transform:'scaleY(0)',opacity:0,offset:.5},
    {transform:'scaleY(1)',opacity:1,offset:.6},
    {transform:'scaleY(1)',opacity:1,offset:.8},
    {transform:'scaleY(1)',opacity:0,offset:.88},
    {transform:'scaleY(1)',opacity:0}
  ],{duration:1000,fill:'forwards'});
  setTimeout(()=>{kettle.remove();stream.remove();tool.classList.remove('lifted');},1050);
}
// 손님 자리 3칸: 손님이 떠나도 나머지는 제자리, 새 손님은 빈 칸에 선다(터치 중 손님이 밀려 잘못 누르던 문제)
function freeSlot(){const used=new Set(run.customers.map(c=>c.slot));for(let i=0;i<SLOTS;i++)if(!used.has(i))return i;return -1;}
// 2026-12-24 보온 유리 진열장(선생님 말씀): 아래 트레이 10개, 업그레이드하면 위층 트레이를 절반씩 세워 6개씩 더(16·22개).
// 보관 수는 SHOWCASE_CAPS 한 줄만 바꾸면 된다(자리 수 22개 안에서). 실제 가게처럼 맛별로 모아(팥 → 슈크림 → 고구마 → 피자,
// 같은 맛은 잘 구운 빵부터) 아래 트레이 앞줄부터 채운다. 빵 위에 글자·스티커는 없고, 맛은 껍질 아래로 비치는 속 색으로 보인다.
const SHOWCASE_CAPS=[10,16,22];
// 진열 자리(assets/showcase/를 3D로 그린 같은 카메라에서 잰 값): [왼쪽, 위, 폭, 높이(진열대 그림 비율), 층(0 아래·1 위), 줄(0 앞)]
const SC_SLOTS=[[0.0677,0.5451,0.1997,0.3701,0,0],[0.2881,0.5451,0.1997,0.3701,0,0],[0.5085,0.5451,0.1997,0.3701,0,0],[0.729,0.5451,0.1997,0.3701,0,0],[0.1907,0.4764,0.1918,0.3555,0,1],[0.4023,0.4764,0.1918,0.3555,0,1],[0.614,0.4764,0.1918,0.3555,0,1],[0.2025,0.413,0.1845,0.3419,0,2],[0.4061,0.413,0.1845,0.3419,0,2],[0.6097,0.413,0.1845,0.3419,0,2],[0.0498,0.1043,0.2037,0.3775,1,0],[0.2598,0.1043,0.2037,0.3775,1,0],[0.0666,0.0562,0.1961,0.3635,1,1],[0.2688,0.0562,0.1961,0.3635,1,1],[0.0822,0.0115,0.189,0.3504,1,2],[0.2771,0.0115,0.189,0.3504,1,2],[0.5328,0.1043,0.2037,0.3775,1,0],[0.7427,0.1043,0.2037,0.3775,1,0],[0.5315,0.0562,0.1961,0.3635,1,1],[0.7337,0.0562,0.1961,0.3635,1,1],[0.5304,0.0115,0.189,0.3504,1,2],[0.7253,0.0115,0.189,0.3504,1,2]],SC_ASPECT=2.8372;
function showcaseView(tray,cap){
  const n=Math.max(0,Math.min(SC_SLOTS.length,Number(cap)||SHOWCASE_CAPS[0]));
  const sorted=(tray||[]).map((x,i)=>({x,i})).sort((a,b)=>(a.x.flavor-b.x.flavor)||(qualityOf(b.x)-qualityOf(a.x))||(a.i-b.i));
  const buns=[],tags=[];
  sorted.slice(0,n).forEach(({x,i},slot)=>{
    buns.push({flavor:x.flavor,q:qualityKey(x),slot,i});
    const t=tags[tags.length-1];
    if(t&&t.flavor===x.flavor){t.to=slot;t.n++;}else tags.push({from:slot,to:slot,flavor:x.flavor,label:names[x.flavor],n:1});
  });
  return {buns,tags,hidden:Math.max(0,sorted.length-n)};
}
function dayProgress(){
  if(run.mode==='endless'){const L=Number(run.dayLen)||60;return (((run.time-90)%L)+L)%L/L;}
  const len=Number(run.dayLen)||Math.min(90,60+(run.day-1)*3);
  return Math.min(1,Math.max(0,1-run.time/len));
}
function vipDue(){
  if(run.vipDay!==run.day){run.vipDay=run.day;run.vipSeen=0;run.vipMet=[];}
  if(run.mode==='tenDay'&&run.day<=1)return false; // 10일 장사의 첫날은 연습 날이라 특별 손님이 오지 않는다
  return (run.vipSeen||0)<VIP_PLAN.length&&dayProgress()>=VIP_PLAN[run.vipSeen||0];
}
const celebrateTier=(day,mode)=>{const d=mode==='endless'?((Math.max(1,day)-1)%9)+1:day;return mode!=='endless'&&STAGES.includes(d)?4:d<=3?1:d<=6?2:3;};
function binAdd(){
  run.bin=(run.bin||0)+1;
  if(run.bin<BIN.cap)return;
  run.bin=0;run.binFees=(run.binFees||0)+1;
  run.sales-=BIN.fee;data.cash=Math.max(0,(Number(data.cash)||0)-BIN.fee);
  toast('양동이가 가득 찼어요! 처리비 -'+money(BIN.fee));
}
// 장사 마감 축하: 1~3일 꽃가루 · 4~6일 많은 꽃가루+팡파르 · 7~9일 불꽃놀이 · 10일 파이널+현수막
function celebrate(tier,light){
  if(typeof document==='undefined'||!document.createElement)return;
  const old=document.getElementById('celebrate');if(old)old.remove();
  const box=document.createElement('div');box.id='celebrate';box.dataset.tier=String(tier);box.setAttribute('role','status');
  const pieces=light?20:tier===1?40:110,colors=['#ffd75e','#ff7a59','#7fd1ff','#a6f08a','#ff9ad5','#fff3c4'];
  let html='';
  for(let k=0;k<pieces;k++)html+=`<span class="confetti" style="left:${(Math.random()*100).toFixed(1)}%;background:${colors[k%colors.length]};animation-delay:${(Math.random()*(tier===1?.8:1.6)).toFixed(2)}s;animation-duration:${(2.2+Math.random()*1.6).toFixed(2)}s;--sway:${Math.round(Math.random()*80-40)}px"></span>`;
  if(tier>=3&&!light)for(let k=0;k<6;k++)html+=`<span class="firework" style="left:${12+k*15+Math.random()*6}%;top:${6+Math.random()*16}%;animation-delay:${(.2+k*.45).toFixed(2)}s;--fw:${colors[(k*2)%colors.length]}"></span>`;
  // 무한 장사는 장사가 계속되므로 가운데 카드로 손님과 트레이를 가리지 않는다(알림 글은 위쪽에 따로 뜬다)
  if(!light)html+=tier===4
    ?'<div class="celebrate-card final"><div class="celebrate-banner">축 · 서광 붕어빵 '+stageEnd(run&&run.day||10)+'일 장사 성공!</div><strong>'+stageEnd(run&&run.day||10)+'일 장사 완주!</strong><p>수고했어 오늘도</p></div>'
    :'<div class="celebrate-card"><strong>장사 마감!</strong><p>수고했어 오늘도</p></div>';
  box.innerHTML=html;
  (document.querySelector('main')||document.body).append(box);
  try{audio.win();if(tier>=2)setTimeout(()=>audio.fever(),650);if(tier>=3)[1.1,1.6,2.1].forEach(t=>setTimeout(()=>audio.combo(),t*1000));}catch{}
  setTimeout(()=>box.remove(),tier===4?5200:3600);
}
const comboRate=()=>(1+Math.min(20,run.combo)*.05)*(run.fever>0?2:1);
const capacity=()=>SHOWCASE_CAPS[Math.max(0,Math.min(SHOWCASE_CAPS.length-1,Number(levels[4])||0))];
const moldCount=()=>MOLD_COUNTS[Math.min(MOLD_COUNTS.length-1,Math.max(0,levels[0]||0))];
const unlocked=i=>i<3||levels[i-2]>0;
// 보온함 칠판: 맛별 남은 개수(열린 맛은 0개도, 잠긴 맛은 보관 중일 때만)
function chalkLines(tray){
  return [1,2,3,4].map(f=>({flavor:f,label:names[f],n:(tray||[]).filter(x=>x.flavor===f).length})).filter(l=>unlocked(l.flavor)||l.n>0);
}
// 손님 인내심: 기존(1일차 1개 약 12초)보다 약 2배 이상 넉넉하게
// 2026-12-22 선생님 지시로 다시 두 배: 최소 32초, 1일차 48초에서 하루 1초씩 줄고 주문 1개당 4.4초
function patienceFor(day,count){ return Math.max(32,48-day)+count*4.4; }
function needOf(c){ return c.vip!=null?(c.remaining??c.count):c.count; }
function moodOf(c){
  if(c.vip!=null)return 'vip';
  if(c.leaving)return 'leave';
  const r=c.max>0?c.patience/c.max:0;
  return r>MOOD.happy?'happy':r>MOOD.neutral?'neutral':'angry';
}
// 굽기 5단계 색: 밀가루(덜 익음) → 구워진 붕어빵 → 황금(완벽) → 짙은 갈색(오버쿡) → 까맣게 탄(탐)
function bakeStage(state,p){
  if(state==='burnt')return 'burnt';
  if(state==='flipped'){
    if(p<COOK.doneMin)return 'raw';
    if(p>=COOK.perfectMin&&p<=COOK.perfectMax)return 'golden';
    if(p>COOK.doneMax)return 'overcooked';
    return 'cooked';
  }
  if(state==='filling')return p<COOK.frontFlip?'raw':'cooked';
  return '';
}
// 틀 게이지 표시(구간 색·라벨)는 모두 COOK 상수에서 계산해 판정과 100% 일치시킨다.
function moldInfo(m){
  const p=m.progress;
  const side=m.state==='filling'?'front':m.state==='flipped'?'rear':'';
  let label={empty:'반죽',batter:'속 넣기',burnt:'탐 · 버리기'}[m.state]||'';
  let ready=false,perfect=false,danger=false;
  if(m.state==='filling'){
    label=p>=COOK.doneMax?'빨리 뒤집기':p>=COOK.frontFlip?'뒤집기!':'앞면 굽는 중';
    ready=p>=COOK.frontFlip&&p<=COOK.doneMax;danger=p>COOK.doneMax;
  }else if(m.state==='flipped'){
    const frontOver=Number(m.front)>COOK.doneMax;
    label=p<COOK.doneMin?'뒷면 굽는 중':p>=COOK.perfectMin&&p<=COOK.perfectMax?(frontOver?'황금빛':'완벽!'):p>COOK.doneMax?'빨리 꺼내기':'꺼내기';
    ready=p>=COOK.doneMin&&p<=COOK.doneMax;
    perfect=!frontOver&&p>=COOK.perfectMin&&p<=COOK.perfectMax;
    danger=p>COOK.doneMax;
  }
  const gradient=side==='front'
    ?`linear-gradient(90deg,#9c8874 0 ${COOK.frontFlip}%,#ffe9a8 ${COOK.frontFlip}% ${COOK.doneMax}%,#ffc4b8 ${COOK.doneMax}% 100%)`
    :side==='rear'
    ?`linear-gradient(90deg,#9c8874 0 ${COOK.doneMin}%,#ffe9a8 ${COOK.doneMin}% ${COOK.perfectMin}%,#b9f2c8 ${COOK.perfectMin}% ${COOK.perfectMax}%,#ffe9a8 ${COOK.perfectMax}% ${COOK.doneMax}%,#ffc4b8 ${COOK.doneMax}% 100%)`
    :'';
  const zones=side==='front'
    ?'<span class="side">앞면</span><span class="zone flip">뒤집기</span><span class="zone burn">탐</span>'
    :side==='rear'
    ?'<span class="side">뒷면</span><span class="zone done">완성</span><span class="zone zone-perfect">완벽</span><span class="zone burn">탐</span>'
    :'';
  return {side,label,ready,perfect,danger,gradient,zones,stage:bakeStage(m.state,p)};
}
function addVip(vip,flavor){
  const met=Array.isArray(run.vipMet)?run.vipMet:(run.vipMet=[]);
  const fresh=VIP_NAMES.map((_,k)=>k).filter(k=>!met.includes(k));
  const pool=fresh.length?fresh:VIP_NAMES.map((_,k)=>k);
  const vi=Number.isInteger(vip)?Math.max(0,Math.min(VIP_NAMES.length-1,vip)):pool[Math.floor(Math.random()*pool.length)];
  met.push(vi);run.vipSeen=(run.vipSeen||0)+1;
  const fl=[1,2,3,4].filter(unlocked);
  const f=flavor||fl[Math.floor(Math.random()*fl.length)]||1;
  const c={id:++serial,vip:vi,flavor:f,count:VIP.count,remaining:VIP.count,regular:false,patience:1,max:1,mood:'vip',slot:freeSlot()};
  run.customers.push(c);
  toast('★ 특별 손님 방문! '+VIP_NAMES[vi]+' · '+names[f]+' ×'+VIP.count);
  if(typeof speakArrival==='function')speakArrival(c);
  return c;
}
function spawn(){
  if(!run.first&&run.day>1&&!run.customers.some(c=>c.vip!=null)&&Math.random()<VIP.chance){
    run.first=false;addVip();return;
  }
  const person=Math.floor(Math.random()*CUSTOMER_NAMES.length);
  const flavors=[1,2,3,4].filter(unlocked);
  const flavor=run.first?1:flavors[Math.floor(Math.random()*flavors.length)];
  const count=run.first?1:1+Math.floor(Math.random()*orderMax(run.day,run.buzz));
  const patience=patienceFor(run.day,count);
  run.customers.push({id:++serial,person,flavor,count,regular:data.visits[person]>=2,patience,max:patience,mood:'happy',slot:freeSlot()});
  run.first=false;
  speakArrival(run.customers[run.customers.length-1]);
}
// 손님 음성(js/voice.js): 효과음과 손님 목소리가 켜져 있을 때 맞이 인사와 주문을 말한다
const voice=global.BungeoVoice?global.BungeoVoice.create({enabled:()=>data.sound!==false&&data.voice!==false,clipBase:'assets/voice/'}):{arrive(){return false},stop(){},unlock(){}};
function speakArrival(c){
  if(!c||screen!=='play')return;
  try{voice.arrive({person:c.person,vip:c.vip,flavor:c.flavor,flavorName:names[c.flavor],count:c.count});}catch{}
}
// 한 판(10일 장사 또는 무한 장사)마다 붙는 번호. 서버 누가기록에서 같은 판의 하루 기록을 묶는다.
function newRunId(){
  const b=new Uint8Array(8);
  try{global.crypto.getRandomValues(b)}catch{for(let i=0;i<8;i++)b[i]=Math.floor(Math.random()*256)}
  return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
}
function start(mode,day=1,total=0,buzz=0,runId='',prevServed=0,prevBest=0){
  run={mode,day,total,buzz,prevServed,prevBest,runId:runId||newRunId(),goal:getDayGoal(day),sales:0,time:mode==='endless'?90:daySeconds(day),hearts:3,combo:0,best:0,fever:0,
    served:0,missed:0,perfect:0,tool:1,customers:[],tray:[],molds:Array.from({length:moldCount()},empty),dayLen:mode==='endless'?ENDLESS_DAY:daySeconds(day),bin:0,first:day===1,buzzV:2,next:day<=1||mode==='endless'?3:5};
  if(mode==='tenDay')data.run=run;else data.endlessRun=run;
  // 2일차부터는 첫 손님 전에 5초 동안 미리 구워 둘 수 있다
  if(day<=1||mode==='endless')spawn();
  openScreen('play');save();
  toast('서울관광고 후문 앞 · 영업 시작!');
  toast('빈 틀 → 속 넣기 → 뒤집기 → 꺼내기');
}
function tapMold(i){
  if(screen!=='play')return;
  const m=run.molds[i];
  if(!m)return;
  switch(m.state){
    case 'empty':m.state='batter';audio.pour();pourFx(i);break;
    case 'batter':
      if(!run.tool)return toast('속재료를 선택하세요');
      m.flavor=run.tool;m.state='filling';m.progress=0;m.front=0;audio.fill();break;
    case 'filling':
      if(m.progress<COOK.frontFlip)return toast(COOK.frontFlip+'%부터 뒤집어요');
      m.front=Math.round(m.progress);m.state='flipped';m.progress=0;audio.flip();break;
    case 'flipped':{
      if(m.progress<COOK.doneMin)return toast(COOK.doneMin+'%부터 꺼내요');
      if(run.tray.length>=capacity())return toast('보온함이 가득 찼어요');
      const q=bakeQuality(m.front||0,m.progress);
      const perfect=q.key==='perfect';
      if(perfect)run.perfect++;
      if(q.key==='plain')run.overcooked=(run.overcooked||0)+1;
      run.tray.push({flavor:m.flavor,quality:q.value});
      toast(names[m.flavor]+' · '+(perfect?'완벽!':q.key==='golden'?'황금빛!':'완성'));
      run.molds[i]=empty();audio.collect();if(perfect)audio.perfect();break;
    }
    case 'burnt':run.molds[i]=empty();audio.trash();binAdd();break;
  }
  render();save();
}
function serveCustomer(id){
  if(screen!=='play')return;
  const c=run.customers.find(x=>x.id===Number(id));
  if(!c||c.leaving)return;
  const satisfaction=moodOf(c);
  if(c.vip!=null){
    const need=needOf(c);
    const have=bestFirst(run.tray.filter(x=>x.flavor===c.flavor));
    if(!have.length){run.tool=c.flavor;render();return toast(names[c.flavor]+' '+need+'개 더 필요해요 · 기다려 줄게요');}
    const items=have.slice(0,need);
    run.tray=run.tray.filter(x=>!items.includes(x));
    // 이전 버전 저장에서 넘어온 미지급 빵(sold만 있고 paidCount 없음)은 완료 때 1배로 함께 정산한다.
    const backlog=Math.max(0,(c.sold||0)-(c.paidCount||0));
    c.sold=(c.sold||0)+items.length;
    c.remaining=need-items.length;
    if(c.remaining>0){
      // 부분 서빙한 빵 값은 바로 받는다(하루가 끝나도 날아가지 않음). 보너스는 다 채웠을 때.
      const part=Math.round(itemsValue(items)*comboRate());
      c.paidCount=(c.paidCount||0)+backlog+items.length;
      const late=Math.round(backlog*prices[c.flavor]*comboRate());
      run.sales+=part+late;data.cash+=part+late;
      toast('특별 손님 '+names[c.flavor]+' '+items.length+'개 서빙 · '+c.remaining+'개 남았어요 · +'+money(part+late));
      audio.serve();render();save();return;
    }
    run.customers.splice(run.customers.indexOf(c),1);
    run.served++;run.combo++;run.best=Math.max(run.best,run.combo);
    addBuzz(BUZZ.vip); // run.buzz=(Number(run.buzz)||0)+BUZZ.vip
    if(run.combo%5===0){run.fever=8;audio.fever()}
    c.paidCount=(c.paidCount||0)+backlog+items.length;
    const base=itemsValue(items)+backlog*prices[c.flavor]+VIP.bonus;
    const gain=Math.round(base*comboRate());
    run.sales+=gain;data.cash+=gain;
    audio.serve();audio.sale();audio.love();audio.perfect();if(run.combo>1)audio.combo();
    const el=$('guest'+c.id);
    if(el){
      el.classList.add('happy');
      for(const [index,symbol] of ['★','₩','♥','✦','₩'].entries()){
        const particle=document.createElement('span');
        particle.className='tip';
        particle.setAttribute('aria-hidden','true');
        particle.style.setProperty('--drift',(index-2)*19+'px');
        particle.textContent=symbol;
        el.append(particle);
      }el.disabled=true;
      el.querySelector('strong').textContent='★ +'+money(gain);
      setTimeout(()=>el.remove(),620);
    }
    toast('★ 특별 손님 '+VIP_NAMES[c.vip]+' 만족! +'+money(gain)+' · 보너스 '+money(VIP.bonus)+' 포함');
    run.next=Math.min(run.next,servePull(run.buzz));render();save();return;
  }
  const items=bestFirst(run.tray.filter(x=>x.flavor===c.flavor)).slice(0,c.count);
  if(items.length<c.count){
    run.tool=c.flavor;render();return toast(names[c.flavor]+' '+(c.count-items.length)+'개 더 필요해요');
  }
  run.tray=run.tray.filter(x=>!items.includes(x));
  run.customers.splice(run.customers.indexOf(c),1);
  data.visits[c.person]++;run.served++;run.combo++;run.best=Math.max(run.best,run.combo);
  addBuzz(satisfaction==='happy'?BUZZ.happy:satisfaction==='neutral'?BUZZ.neutral:0);
  if(run.combo%5===0){run.fever=8;audio.fever()}
  const gain=Math.round(itemsValue(items)*comboRate())+(c.regular?300:0);
  run.sales+=gain;data.cash+=gain;
  audio.serve();audio.sale();
  if(satisfaction==='happy')audio.love();else if(satisfaction==='neutral')audio.thanks();
  if(run.combo>1)audio.combo();
  const el=$('guest'+c.id);
  if(el){
    el.classList.add('happy');
    for(const [index,symbol] of ['♥','₩','✦','₩','♥'].entries()){
      const particle=document.createElement('span');
      particle.className='tip';
      particle.setAttribute('aria-hidden','true');
      particle.style.setProperty('--drift',(index-2)*19+'px');
      particle.textContent=symbol;
      el.append(particle);
    }el.disabled=true;
    el.querySelector('strong').textContent='♥ +'+money(gain);
    setTimeout(()=>el.remove(),620);
  }
  toast('+'+money(gain)+' · '+run.combo+'콤보'+(c.regular?' · 팁 +300원 포함':''));
  run.next=Math.min(run.next,servePull(run.buzz));render();save();
}
function addRecord(nickname){
  const clean=(String(nickname||'').trim()||'서광사장님').slice(0,12);
  const key=rankModeOf(run);
  const rec={nickname:clean,sales:run.total,days:run.day,served:servedAll(run),maxCombo:bestAll(run),date:new Date().toLocaleDateString('ko-KR')};
  if(run.mode!=='endless')Object.assign(rec,{buzz:Math.round(Number(run.buzz)||0),runId:run.runId||'',cont:false});
  if(!Array.isArray(store.records[key]))store.records[key]=[];
  store.records[key].unshift(rec);
  store.records[key].sort((a,b)=>((b?.sales??b?.score??b?.total??0)-(a?.sales??a?.score??a?.total??0)));
  store.nickname=clean;
  return rec;
}
function commitRecord(nickname){
  if(!run)return;
  const clean=(String(nickname||'').trim()||'서광사장님').slice(0,12);
  const key=rankModeOf(run);
  if(run.record&&Array.isArray(store.records[key])&&store.records[key].includes(run.record)){
    run.record.nickname=clean;
  }else{
    run.record=addRecord(clean);
  }
  store.nickname=clean;run.recordSaved=true;save();
  rankTab=rankModeOf(run);
  toast('★ '+clean+' · '+money(run.total)+' 순위표 저장!');
  openScreen('records');
  if(typeof submitRunToRank==='function')submitRunToRank(run);
}
// 이 기기에서 지금 별명으로 끝낸 10일·15일 장사 기록 중, 아직 이어 가지 않은 가장 긴(같으면 매출 높은) 기록
function continuable(){
  const me=(String(store.nickname||'').trim()||'서광사장님');
  for(const [key,days] of [['day15',15],['tenDay',10]]){
    const list=Array.isArray(store.records[key])?store.records[key]:[];
    const rec=list.filter(r=>r&&typeof r==='object'&&Number(r.days)===days&&!r.cont&&(String(r.nickname||'').trim()||'서광사장님')===me)
      .sort((a,b)=>(Number(b.sales)||0)-(Number(a.sales)||0))[0];
    if(rec)return rec;
  }
  return null;
}
function continueRecord(rec){
  if(!rec)return openScreen('title');
  rec.cont=true;
  // 예전(입소문을 기록하지 않던) 10일 기록은 입소문 3단계에서 시작한다
  const buzz=Number.isFinite(Number(rec.buzz))&&rec.buzz!==undefined?Number(rec.buzz):BUZZ.steps[3];
  start('tenDay',Number(rec.days)+1,Number(rec.sales)||0,buzz,/^[a-f0-9]{16}$/.test(String(rec.runId||''))?rec.runId:'',Number(rec.served)||0,Number(rec.maxCombo)||0);
}
// 2026-12-25 선생님 말씀: 장사가 끝나면 위로가 되는 멜로디로 마무리. 클로드 듀엣이 새로 지은 짧은 곡(기존 노래를 본뜨지 않음).
// 배경음을 끈 학생은 듣지 않고, 다음 날을 시작하거나 타이틀로 가면 멈춘다. 파일을 못 받아도 게임은 그대로.
let closingEl=null;
function playClosing(){
  if(data.music===false||typeof Audio!=='function')return;
  try{
    if(!closingEl){closingEl=new Audio('assets/audio/closing-melody.mp3');closingEl.preload='auto';}
    closingEl.volume=.75;closingEl.currentTime=0;
    const p=closingEl.play();if(p&&p.catch)p.catch(()=>{});
  }catch{}
}
function stopClosing(){try{if(closingEl)closingEl.pause()}catch{}}
function finishDayNow(){
  if(screen!=='play')return;
  run.won=run.sales>=run.goal;
  run.total+=run.sales;
  const dayEntry=run.mode==='endless'
    ?{day:run.day,daySales:Math.max(0,run.sales-(run.loggedSales||0)),total:run.total,won:true}
    :{day:run.day,daySales:run.sales,total:run.total,won:run.won};
  if(typeof logDayToRank==='function')logDayToRank(run,dayEntry);
  if(run.mode==='endless'||(run.won&&STAGES.includes(run.day))){
    run.record=addRecord(store.nickname||'서광사장님');
    run.recordSaved=false;
    if(run.mode==='tenDay')data.run=null;else data.endlessRun=null;
    openScreen('final');
  }else{run.closed=true;openScreen('summary')}
  if(run.won&&run.mode==='tenDay')celebrate(celebrateTier(run.day,'tenDay'));else audio.lose();
  if(typeof setTimeout==='function')setTimeout(playClosing,run.won?1400:900);
  save();
}
function tick(dt){
  if(screen!=='play'||!Number.isFinite(dt)||dt<=0)return;
  run.time+=run.mode==='endless'?dt:-dt;
  if(run.mode==='endless'){const was=run.day;run.day=1+Math.floor((run.time-90)/(Number(run.dayLen)||60));if(run.day>was&&was>=1){celebrate(celebrateTier(was,'endless'),true);toast(was+'일째 장사 마감! 수고했어 오늘도');const e={day:was,daySales:Math.max(0,run.sales-(run.loggedSales||0)),total:run.total+run.sales,won:true};run.loggedSales=run.sales;if(typeof logDayToRank==='function')logDayToRank(run,e);}}
  run.fever=Math.max(0,run.fever-dt);
  for(const m of run.molds){
    if(!['filling','flipped'].includes(m.state))continue;
    const old=m.progress;
    const r=12+levels[3]*1.5,th=m.state==='filling'?COOK.frontFlip:COOK.perfectMin;
    if(old>=th)m.progress=old+dt*r*COOK.slow;
    else{const need=(th-old)/r;m.progress=dt<=need?old+dt*r:th+(dt-need)*r*COOK.slow;}
    if(m.progress>=COOK.max){m.state='burnt';audio.burn()}
    else if(m.state==='filling'&&old<COOK.frontFlip&&m.progress>=COOK.frontFlip)audio.ready();
    else if(m.state==='flipped'&&old<COOK.doneMin&&m.progress>=COOK.doneMin)audio.ready();
  }
  run.customers=run.customers.filter(c=>{
    if(c.vip!=null){c.mood='vip';return true}
    if(c.leaving){c.leave-=dt;return c.leave>0}
    c.patience-=dt;
    c.mood=moodOf(c);
    if(c.patience>0)return true;
    c.patience=0;c.mood='leave';c.leaving=true;c.leave=MOOD.leaveTime;
    run.combo=0;run.missed++;audio.leave();addBuzz(-BUZZ.miss);
    if(run.mode==='endless')run.hearts=Math.max(0,run.hearts-1);
    return true;
  });
  if(run.time<=0||!run.hearts)return finishDayNow();
  run.next-=dt;
  if(vipDue()&&run.customers.filter(c=>c.vip!=null).length<2&&freeSlot()>=0)addVip();
  if(run.next<=0&&run.customers.length<maxGuests(run.day,run.buzz)&&freeSlot()>=0){spawn();run.next=spawnGap(run.day,run.buzz)}
  render();elapsed+=dt;
  if(elapsed>=2){elapsed=0;run.savedAt=Date.now();save()}
}
// 무한 장사 도중 창이 닫혔으면, 다음에 열 때 그때까지의 매출을 내 기록으로 남기고 서버에도 보낸다.
// 다른 탭에서 아직 하고 있는 판(10초 안에 저장됨)은 건드리지 않는다.
function rescueEndless(){
  const r=data.endlessRun;
  if(!r||typeof r!=='object'||!writable)return;
  if(Date.now()-(Number(r.savedAt)||0)<10000)return;
  data.endlessRun=null;
  const total=Math.max(0,Math.round(Number(r.sales)||0));
  if(total>0){
    const rec={nickname:store.nickname||'서광사장님',sales:total,days:Math.max(1,Number(r.day)||1),served:Number(r.served)||0,maxCombo:Number(r.best)||0,date:new Date().toLocaleDateString('ko-KR')};
    store.records.endless.unshift(rec);
    store.records.endless.sort((a,b)=>((b?.sales??b?.score??b?.total??0)-(a?.sales??a?.score??a?.total??0)));
    logDayToRank(r,{day:rec.days,daySales:Math.max(0,total-(Number(r.loggedSales)||0)),total,won:true});
    toast('지난번 무한 장사 '+money(total)+'을 기록해 두었어요');
  }
  save();
}
// 진열장 크기: 선반 높이에 맞춰 붕어빵 크기와 겹치는 간격을 정한다(화면 크기가 바뀔 때만 다시 잰다)
let scBox=null,scKey='';
if(typeof ResizeObserver==='function'&&typeof document!=='undefined'){
  const t=document.getElementById('tray');
  if(t)new ResizeObserver(()=>{scBox=null;scKey='';}).observe(t);
}
if(typeof addEventListener==='function')addEventListener('resize',()=>{scBox=null;});
// 진열대 그림은 비율이 정해져 있어, 유리장 안에 꽉 차게 맞춘다(유리장 틀 크기는 단계와 상관없이 같다)
function sizeShowcase(tray){
  if(!scBox){const r=tray.getBoundingClientRect();scBox={w:r.width,h:r.height};}
  const key=scBox.w+'x'+scBox.h;
  if(key===scKey)return;scKey=key;
  const caseW=Math.max(60,scBox.w*.94-8),caseH=Math.max(30,scBox.h-16-3);
  // 왼쪽에 칠판 자리를 두고 트레이는 오른쪽으로(칠판은 최소 52px, 남는 자리는 칠판이 넓게)
  const rw=Math.min(caseW-56,caseH*SC_ASPECT),rh=rw/SC_ASPECT,boardW=Math.max(52,Math.min(caseW-rw-8,110));
  tray.style.setProperty('--rw',rw.toFixed(1)+'px');
  tray.style.setProperty('--rh',rh.toFixed(1)+'px');
  tray.style.setProperty('--bw',boardW.toFixed(1)+'px');
}
function markup(el,html){
  if(el._markup!==html){el.innerHTML=html;el._markup=html}
}
function updateTime(){
  const play=$('play');
  if(!play)return;
  const f=dayFraction(),ph=timePhase(f);
  play.dataset.timeofday=ph.key;
  const clock=$('dayClock');
  if(clock){
    clock.dataset.phase=ph.key;
    clock.setAttribute('aria-label','하루 장사 시간 '+ph.label+' ('+Math.round(f*100)+'%)');
    const arc=$('clockArc');if(arc)arc.style.strokeDashoffset=String(100-f*100);
    const hour=$('clockHour'),minute=$('clockMinute');
    if(hour)hour.style.transform='rotate('+(180+f*540)+'deg)';
    if(minute)minute.style.transform='rotate('+(f*360)+'deg)';
    const label=$('clockPhase');if(label)label.textContent=ph.label;
  }
}
function orderHtml(c){
  const vip=c.vip!=null;
  return `${vip?'<em class="vip-badge">VIP</em>':c.regular?'♥ ':''}${names[c.flavor]} ×${needOf(c)}`+(vip?`<span class="vip-name">${VIP_NAMES[c.vip]}</span>`:'');
}
function render(){
  audio.setCooking(run.molds.filter(m=>m.state==='filling'||m.state==='flipped').length,levels[3]);
  updateTime();
  const endless=run.mode==='endless';
  $('day').textContent=endless?'♥'.repeat(run.hearts):run.day+'일차';
  $('timer').textContent=(endless?Math.floor(run.time-90):Math.ceil(run.time))+'초';
  $('timer').classList.toggle('urgent',!endless&&run.time<=10);
  $('goal').firstElementChild.textContent=money(run.sales)+(endless?'':' / '+money(run.goal));
  audio.setTrack(musicTrackForRun());
  $('goal').lastElementChild.style.width=Math.min(100,100*run.sales/run.goal)+'%';
  const bz=buzzLevel(run.buzz),bs=$('buzzSign');
  if(bs&&bs.dataset.lv!==String(bz)){bs.dataset.lv=String(bz);bs.innerHTML='입소문 <b>'+'★'.repeat(bz)+'</b><i>'+'★'.repeat(BUZZ.maxLevel-bz)+'</i>';bs.setAttribute('aria-label','입소문 '+bz+'단계');bs.classList.remove('up');void bs.offsetWidth;bs.classList.add('up');}
  $('combo').innerText=run.fever>0?'×2 🔥\n'+Math.ceil(run.fever)+'초':run.combo+'\n콤보';
  $('combo').classList.toggle('hot',run.combo>=5||run.fever>0);
  $('play').classList.toggle('fever',run.fever>0);
  for(const el of [...$('queue').children]){
    if(el.tagName==='BUTTON'&&!el.disabled&&!run.customers.some(c=>'guest'+c.id===el.id))el.remove();
  }
  for(const c of run.customers){
    let el=$('guest'+c.id);
    const vip=c.vip!=null;
    if(!el){
      if(!Number.isInteger(c.slot)||c.slot<0)c.slot=Math.max(0,freeSlot());
      el=document.createElement('button');el.id='guest'+c.id;el.style.gridColumn=String(c.slot+1);el.dataset.serve=c.id;el.classList.toggle('regular',!!c.regular);el.classList.toggle('vip',vip);
      const prop=CUSTOMER_CLOCK[c.person]||'watch';
      const imgTag=vip?`<img decoding="async" src="assets/customer-vip-${VIP_KEYS[c.vip]}.png" alt="${VIP_NAMES[c.vip]}">`:`<img decoding="async" src="assets/customer-${c.person+1}.png" alt="${CUSTOMER_NAMES[c.person]}">`;
      el.innerHTML=`<strong data-flavor="${flavorKeys[c.flavor]}">${orderHtml(c)}</strong><span class="mood-bubble" aria-hidden="true"></span><span class="clockprop" data-kind="${prop}" aria-hidden="true"><span></span></span>${vip?`<span class="vip-wait">∞ 줄 때까지 기다림</span>`:`<u class="patience" aria-hidden="true"><i></i></u>`}${imgTag}`;
      $('queue').append(el);
    }
    const mood=moodOf(c);
    el.dataset.mood=mood;
    el.classList.toggle('mood-happy',mood==='happy');
    el.classList.toggle('mood-neutral',mood==='neutral');
    el.classList.toggle('mood-angry',mood==='angry');
    el.classList.toggle('mood-leave',mood==='leave');
    el.classList.toggle('mood-vip',mood==='vip');
    el.classList.toggle('leaving',mood==='leave');
    el.classList.toggle('available',mood!=='leave'&&run.tray.filter(x=>x.flavor===c.flavor).length>=needOf(c));
    el.classList.toggle('urgent',mood==='angry'||mood==='leave');
    const strongEl=el.querySelector('strong');
    if(!el.disabled){const oh=orderHtml(c);if(strongEl._html!==oh){strongEl.innerHTML=oh;strongEl._html=oh;}}
    if(!vip){
      const bar=el.querySelector('.patience i');
      bar.style.width=100*c.patience/c.max+'%';
      bar.style.background=mood==='happy'?'#3fae4a':mood==='neutral'?'#e6a331':'#ff5942';
    }
    el.querySelector('.mood-bubble').textContent=mood==='leave'?'그냥 갈게요':mood==='angry'?'빨리요!':mood==='neutral'?'…':'';
  }
  const tray=$('tray'),tn=run.tray.length,tcap=capacity(),stage=Math.max(0,SHOWCASE_CAPS.indexOf(tcap));
  const view=showcaseView(run.tray,tcap);
  tray.className='showcase stage-'+(stage+1)+(tn>=tcap?' full':'');
  sizeShowcase(tray);
  const layers='<div class="sc-layer sc-lower"></div>'+(stage>=1?'<div class="sc-layer sc-upper-left"></div>':'')+(stage>=2?'<div class="sc-layer sc-upper-right"></div>':'');
  const bunHtml=view.buns.map(b=>{const [l,t,w,h,tier,row]=SC_SLOTS[b.slot];
    return `<div class="sc-bun" data-q="${b.q}" data-flavor="${flavorKeys[b.flavor]}" style="left:${(l*100).toFixed(2)}%;top:${(t*100).toFixed(2)}%;width:${(w*100).toFixed(2)}%;height:${(h*100).toFixed(2)}%;z-index:${tier?40-row*2:20-row*2}"></div>`;}).join('');
  const trayHtml=`<b>보온함 ${tn}/${tcap}</b><div class="showcase-case"><div class="showcase-lamp" aria-hidden="true"></div><div class="sc-board" aria-hidden="true">${chalkLines(run.tray).map(l=>`<div class="sc-chalk${l.n?'':' zero'}">${l.label} ${l.n}</div>`).join('')}</div><div class="sc-rack">${layers}${bunHtml}</div><div class="showcase-glass" aria-hidden="true"></div></div>`;
  markup(tray,trayHtml);
  tray.setAttribute('aria-label','보온함 '+tn+'/'+tcap+(view.tags.length?' · '+[1,2,3,4].map(f=>{const k=run.tray.filter(x=>x.flavor===f).length;return k?names[f]+' '+k+'개':''}).filter(Boolean).join(', '):''));
  const binBtn=document.querySelector('[data-action="trash"]'),bin=run.bin||0;
  if(binBtn)markup(binBtn,`버리기<span class="bin-stack" aria-hidden="true">${'<em></em>'.repeat(bin)}</span><small class="bin-count">탄 빵 ${bin}/${BIN.cap}</small>`);
  const grid=$('molds');
  const gridClass='mold-grid--'+(run.molds.length===4?'2x2':run.molds.length===6?'3x2':'3x3');
  if(grid.className!==gridClass)grid.className=gridClass;
  if(grid.children.length!==run.molds.length)grid.innerHTML=run.molds.map((_,i)=>`<button data-mold="${i}"></button>`).join('');
  run.molds.forEach((m,i)=>{
    const el=grid.children[i],p=m.progress,info=moldInfo(m);
    const phase=m.state==='flipped'?'golden':m.state;
    const cls=phase+(info.danger&&phase!=='burnt'?' danger':info.ready&&phase!=='burnt'?' ready':'');
    if(el.className!==cls)el.className=cls;
    el.classList.toggle('perfect',info.perfect&&phase!=='burnt');
    el.dataset.side=info.side;
    el.dataset.bake=info.stage;
    el.dataset.front=m.state==='flipped'?(m.front?Math.round(m.front)+'%':''):'';
    el.dataset.flavor=phase==='filling'&&m.flavor?flavorKeys[m.flavor]:'';
    markup(el,`<b>${m.flavor&&phase!=='burnt'?names[m.flavor]+' · ':''}${info.label}</b><i></i><u></u><s class="zones" aria-hidden="true">${info.zones}</s><small></small>`);
    el.querySelector('i').style.width=Math.min(COOK.scaleMax,p)*.84+'%';
    el.querySelector('u').style.background=info.gradient;
    el.querySelector('small').textContent=p&&phase!=='burnt'?Math.floor(p)+'%':'';
  });
  markup($('tools'),names.map((name,i)=>`<button data-tool="${i}" style="background-image:url(${icons[i]})" aria-pressed="${run.tool===i}" ${unlocked(i)?'':'disabled'}>${unlocked(i)?'':'🔒'}${name}</button>`).join(''));
}
const btn=(action,label)=>`<button data-action="${action}">${label}</button>`;
const RANK_MODES=STAGE_NAMES;
function rankCanUse(){try{return !!(globalThis.BungeoRank&&globalThis.BungeoRank.allowed&&globalThis.BungeoRank.allowed())}catch{return false}}
function ensureRankBoard(mode,force){
  const rank=globalThis.BungeoRank;
  if(!rank||!rankCanUse()){rankData[mode]={state:'local',rows:[],at:Date.now()};return}
  const d=rankData[mode]||{state:'idle',rows:[],at:0};
  if(!force&&(d.state==='loading'||(d.state==='ready'&&Date.now()-(d.at||0)<15000)))return;
  rankData[mode]={state:'loading',rows:d.rows||[],at:Date.now()};
  Promise.resolve().then(()=>rank.loadBoard(mode,20)).then(out=>{
    if(out&&out.ok)rankData[mode]={state:'ready',rows:out.rows||[],at:Date.now()};
    else rankData[mode]={state:(out&&out.state)||'offline',rows:[],at:Date.now()};
    if(screen==='records')redrawRecords();
  }).catch(()=>{rankData[mode]={state:'offline',rows:[],at:Date.now()};if(screen==='records')redrawRecords()});
  if(rank.myRank)Promise.resolve().then(()=>rank.myRank()).then(out=>{
    if(out&&out.ok&&out.ranks){myRanks=Object.assign({tenDay:null,day15:null,day30:null,endless:null},out.ranks);if(screen==='records')redrawRecords()}
  }).catch(()=>{});
}
function retryPendingRank(){
  const rank=globalThis.BungeoRank;
  if(!rank||!rankCanUse()||!rank.pending)return;
  const q=rank.pending();
  if(!q.length)return;
  const item=q[0];
  Promise.resolve().then(()=>rank.flush()).then(out=>{
    if(out&&out.ok){
      const mode=out.mode||(item&&item.mode)||rankTab;
      rankSubmit={mode,state:'sent',ok:true,place:out.place!=null?out.place:null,nickname:out.nickname||(item&&item.nickname)||'',sales:out.sales||(item&&item.sales)||0,reason:''};
      rankData[mode]={state:'idle',rows:[],at:0};
      if(screen==='records'){if(rankTab===mode)ensureRankBoard(rankTab,true);redrawRecords();}
    }
  }).catch(()=>{});
}
function redrawRecords(){if(screen!=='records')return;const c=$('content');if(c)c.innerHTML=recordsMarkup()}
function rankNotice(mode){
  if(rankSubmit.mode===mode&&rankSubmit.state!=='idle'){
    if(rankSubmit.state==='sending')return '별명 '+rankSubmit.nickname+' 님의 기록을 전교생 순위표에 올리는 중이에요…';
    if(rankSubmit.ok)return '전교생 순위표에 등록 완료 · '+rankSubmit.nickname+' · '+money(rankSubmit.sales)+(rankSubmit.place?' · 현재 '+rankSubmit.place+'위':'');
    if(rankSubmit.state==='rejected')return rankSubmit.reason==='invalid_nickname'?'쓸 수 없는 별명이에요. 다른 별명으로 다시 저장해 주세요. 기기 기록은 저장됐어요.':'이 기록은 전교생 순위표에 올리지 못했어요. 기기 기록은 저장됐어요.';
    if(rankSubmit.state==='empty')return '매출 0원 기록은 기기에만 저장했어요.';
    if(rankSubmit.state==='local')return '기기 기록으로 저장했어요. 서광 오락실에서 열면 전교생 순위표에 올라가요.';
    return '지금은 서버에 연결하지 못했어요. 기기 기록은 저장됐고, 연결되면 순위표에 올라가요.';
  }
  if(!rankCanUse())return '지금은 이 기기 기록만 볼 수 있어요. 서광 오락실에서 열면 전교생 순위표가 보여요.';
  if(myRanks[mode])return '내 최고 '+money(Number(myRanks[mode].sales)||0)+' · 전교생 '+(Number(myRanks[mode].place)||'?')+'위';
  return '';
}
function recordsMarkup(){
  const mode=rankTab;
  const tabs=`<div class="rank-tabs" role="tablist">`+
    ['tenDay','day15','day30','endless'].map(k=>`<button data-ranktab="${k}" role="tab" aria-selected="${rankTab===k}" aria-pressed="${rankTab===k}">${STAGE_NAMES[k]}</button>`).join('')+'</div>';
  const sources=`<div class="rank-sources" role="tablist" aria-label="순위표 종류">`+
    `<button type="button" data-ranksource="remote" role="tab" aria-selected="${rankSource==='remote'}" aria-pressed="${rankSource==='remote'}">전교생 순위</button>`+
    `<button type="button" data-ranksource="local" role="tab" aria-selected="${rankSource==='local'}" aria-pressed="${rankSource==='local'}">내 기기 기록</button></div>`;
  const local=[...(store.records[mode]||[])].sort((a,b)=>((b?.sales??b?.score??b?.total??0)-(a?.sales??a?.score??a?.total??0)));
  let body='';
  if(rankSource==='local'){
    body=`<h3>${STAGE_NAMES[mode]||'10일 장사'} 순위 <small>${local.length}건</small></h3>`+(local.slice(0,10).map((r,i)=>{
      const val=r?.sales??r?.score??r?.total??r;
      const sub=[r?.nickname,r?.days?r.days+'일차':null,r?.date].filter(Boolean).join(' · ');
      return `<p class="rank"><b>${i+1}</b> ${money(val)}${sub?'<br><small>'+sub+'</small>':''}</p>`;
    }).join('')||'<p>첫 기록을 기다려요</p>');
  }else{
    const board=rankData[mode]||{state:'idle',rows:[]};
    const rows=Array.isArray(board.rows)?board.rows:[];
    const notice=rankNotice(mode);
    let list='';
    if(board.state==='loading')list='<p class="rank-status" role="status">전교생 순위를 불러오는 중이에요…</p>';
    else if(board.state==='ready'){
      if(rows.length){
        list='<ol class="rank-board" aria-label="'+RANK_MODES[mode]+' 전교생 순위">'+rows.map(row=>{
          const nick=String(row.nickname==null?'':row.nickname);
          // 별명은 겹칠 수 있어(기본값 '서광사장님') 서버가 알려 준 내 순위와 같은 줄만 (나)로 표시한다
          const me=myRanks[mode],mine=!!me&&Number(me.place)===Number(row.place)&&Number(me.sales)===Number(row.sales);
          const detail=[row.days?row.days+'일차':null,row.served!=null?'서빙 '+row.served+'명':null,row.max_combo!=null?'최고 '+row.max_combo+'콤보':null].filter(Boolean).join(' · ');
          return `<li class="${mine?'is-mine':''}"><b>${Number(row.place)||''}위</b><span class="rank-nick">${esc(nick)}${mine?' <small>(나)</small>':''}</span><strong>${money(Number(row.sales)||0)}</strong>${detail?'<small>'+detail+'</small>':''}</li>`;
        }).join('')+'</ol>';
      }else list=`<p class="rank-status" role="status">아직 ${RANK_MODES[mode]} 전교생 순위에 오른 친구가 없어요. 첫 기록을 남겨 보세요!</p>`;
    }else if(board.state==='local')list=notice?'':'<p class="rank-status" role="status">지금은 이 기기 기록만 볼 수 있어요. 서광 오락실에서 열면 전교생 순위표가 보여요.</p>';
    else if(board.state==='not_ready')list='<p class="rank-status" role="status">전교생 순위표를 준비 중이에요. 기기 기록은 그대로 남아 있어요.</p>';
    else if(board.state==='offline')list=notice?'':'<p class="rank-status" role="status">순위표에 연결하지 못했어요. 기기 기록은 그대로 남아 있어요.</p>';
    else list='<p class="rank-status" role="status">전교생 순위를 불러오려면 새로고침을 눌러 주세요.</p>';
    const localBest=local[0]?(local[0]?.sales??local[0]?.score??local[0]?.total??0):0;
    body=`<h3>${RANK_MODES[mode]} 전교생 순위 <small>${rows.length?'TOP '+rows.length:'전교생 공동'}</small></h3>`+
      (notice?`<p class="rank-status" role="status">${notice}</p>`:'')+
      list+
      `<p class="sta-rank-summary">내 기기 기록 ${local.length}건 · 내 최고 ${money(Number(localBest)||0)}</p>`+
      `<div class="rank-actions"><button type="button" data-rankrefresh="1">새로고침</button><button type="button" data-ranksource="local">내 기기 기록 보기</button></div>`;
  }
  return tabs+sources+body;
}
async function submitRunToRank(r){
  if(!r)return;
  const rank=globalThis.BungeoRank;
  rankSource='remote';
  const mode=rankModeOf(r);
  const payload={mode,nickname:r.record?.nickname||store.nickname||'서광사장님',sales:r.total,days:r.day,served:servedAll(r),maxCombo:bestAll(r)};
  if(!rank||typeof rank.submitRecord!=='function'){
    rankSubmit={mode,state:'local',ok:false,place:null,nickname:payload.nickname,sales:payload.sales,reason:'local'};
    if(screen==='records')redrawRecords();
    return;
  }
  rankSubmit={mode,state:'sending',ok:false,place:null,nickname:payload.nickname,sales:payload.sales,reason:''};
  if(screen==='records')redrawRecords();
  let out=null;
  try{out=await rank.submitRecord(payload);}catch{out={ok:false,state:'offline',reason:'offline'};}
  rankSubmit={mode,state:(out&&out.state)||'error',ok:!!(out&&out.ok),place:out&&out.place!=null?out.place:null,nickname:payload.nickname,sales:payload.sales,reason:(out&&out.reason)||''};
  if(screen==='records')redrawRecords();
  if(rankSubmit.ok)ensureRankBoard(mode,true);
  else if(rank.myRank)Promise.resolve().then(()=>rank.myRank()).then(my=>{
    if(my&&my.ok&&my.ranks){myRanks=Object.assign({tenDay:null,day15:null,day30:null,endless:null},my.ranks);if(screen==='records')redrawRecords()}
  }).catch(()=>{});
}
async function logDayToRank(r,e){
  const rank=globalThis.BungeoRank;
  if(!r||!e||!rank||typeof rank.logDay!=='function'||!rankCanUse())return;
  if(!r.runId){r.runId=newRunId();save();}
  const mode=rankModeOf(r);
  const listed=mode==='endless'||e.won===true;
  dayRank={state:'sending',place:null,sales:e.total,listed};
  let out=null;
  try{
    out=await rank.logDay({mode,runId:r.runId,nickname:store.nickname||'서광사장님',day:e.day,daySales:e.daySales,total:e.total,served:servedAll(r),maxCombo:bestAll(r),won:e.won});
  }catch{out={ok:false,state:'offline'};}
  dayRank={state:(out&&out.state)||'error',place:out&&out.place!=null?out.place:null,sales:out&&out.sales!=null?out.sales:e.total,listed};
  if(out&&out.ok)rankData[mode]={state:'idle',rows:[],at:0};
  if(screen==='summary'){const n=$('dayRankNote');if(n)n.textContent=dayRankText();}
}
function dayRankText(){
  if(dayRank.listed===false&&(dayRank.state==='sending'||dayRank.state==='sent'))return '오늘 기록을 쌓아 두었어요. 순위표에는 목표를 채운 날 올라가요.';
  if(dayRank.state==='sending')return '오늘 기록을 전교생 순위표에 올리는 중이에요…';
  if(dayRank.state==='sent')return '오늘 기록을 올렸어요'+(dayRank.place?' · 지금 '+dayRank.place+'위':'')+'.';
  if(dayRank.state==='local')return '이 기기에서는 기록만 저장돼요. 서광 오락실에서 열면 순위표에 올라가요.';
  if(dayRank.state==='rejected')return '쓸 수 없는 별명이라 순위표에 올리지 못했어요. 설정에서 별명을 바꿔 주세요.';
  if(dayRank.state==='idle')return '';
  return '연결이 안 돼서 기록을 보관해 두었어요. 다음에 자동으로 다시 올라가요.';
}
function openScreen(name){
  if(name==='play'&&!run)return;
  // 예전 방식(빵 굽기로 쌓인) 소문을 가진 진행 중인 판은 2단계까지로 맞춰 이어 간다
  if(run&&run.buzzV!==2){run.buzz=Math.min(Number(run.buzz)||0,BUZZ.steps[2]);run.buzzV=2;}
  screen=name;
  if(name!=='play')voice.stop();
  if(name==='play'||name==='title')stopClosing();
  $('title').hidden=name!=='title';
  $('play').hidden=name!=='play';
  if(name!=='title'&&name!=='play')$('toastLayer').textContent='';
  $('panel').hidden=['title','play'].includes(name);
  $('continue').disabled=!data.run;
  {const c=$('contStage'),rec=!data.run&&continuable();if(c){c.hidden=!rec;if(rec)c.textContent=nextStage(Number(rec.days))+'일 장사 이어하기';}}
  $('finalLink').hidden=name!=='final';
  $('recordLink').hidden=name!=='records';
  if(name==='play'){audio.setTrack(musicTrackForRun());audio.start();render();return}
  audio.stop();
  if(name==='title'){audio.startTitle();return}
  let heading='',html='';
  const home=btn('title','타이틀로');
  switch(name){
    case 'confirm':heading='새로 시작할까요?';html='<p>지금 하던 장사('+(data.run?data.run.day+'일차':'')+') 진행을 새 도전으로 교체합니다.</p>'+btn('new','새 도전')+home;break;
    case 'pause':case 'settings':
      heading=name==='pause'?'잠시 쉬는 중':'설정';
      html=btn('sound','효과음 '+(data.sound?'켜짐':'꺼짐'))+btn('music','배경음 '+(data.music?'켜짐':'꺼짐'))+btn('voice','손님 목소리 '+(data.voice!==false?'켜짐':'꺼짐'))+'<p class="ai-voice-note">손님 목소리는 AI(Supertonic 3)로 만들었어요.</p>'+
        `<details class="audio-credits"><summary>배경음악 출처 · CC BY 4.0</summary>`+
        `<p><a href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN2500003" target="_blank" rel="noopener noreferrer">“Dentaneosuchus Hunt” — Kevin MacLeod</a> (incompetech.com). Licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">Creative Commons: By Attribution 4.0 License</a>.</p>`+
        `<p><a href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN2300003" target="_blank" rel="noopener noreferrer">“Morning” — Kevin MacLeod</a> (incompetech.com). Licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">Creative Commons: By Attribution 4.0 License</a>.</p>`+
        `<p><a href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN2300012" target="_blank" rel="noopener noreferrer">“Sergio's Magic Dustbin” — Kevin MacLeod</a> (incompetech.com). Licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">Creative Commons: By Attribution 4.0 License</a>.</p>`+
        `<p><a href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN2300002" target="_blank" rel="noopener noreferrer">“Evening” — Kevin MacLeod</a> (incompetech.com). Licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">Creative Commons: By Attribution 4.0 License</a>.</p>`+
        `<p>음원은 곡을 바꾸지 않고 파일 용량만 줄여 사용합니다. 1~3일차 Morning · 4~7일차 Sergio's Magic Dustbin · 8일차 이후 Evening.</p></details>`+
        `<p>앞면 ${COOK.frontFlip}%부터 뒤집고, 뒷면 ${COOK.doneMin}~${COOK.doneMax}%에 꺼내세요. ${COOK.perfectMin}~${COOK.perfectMax}%는 완벽!(값 1.2배) ${COOK.doneMax}%를 넘기면 진한 갈색(0.8배), 앞면도 ${COOK.doneMax}% 전에 뒤집어야 제값이에요. 익을 때가 되면 천천히 익어서 여유가 있어요. 1일차는 손님이 적은 연습 날이고, 만족한 손님이 입소문을 내면 손님이 점점 더 자주 와요. 하루는 아침→낮→노을→저녁→밤으로 흘러요.</p>`+
        (name==='settings'?btn('nickEdit','순위표 별명 바꾸기'):'')+(name==='settings'?btn('resetConfirm','게임 초기화'):'')+
        (name==='pause'?btn('play','계속하기')+btn('shop','상점'):'')+(name==='pause'&&run.mode==='endless'?btn('end','무한 도전 종료'):home);break;
    case 'nick':heading='순위표에 올릴 별명';html=`<div class="nick-form"><label for="nickFirst">전교생 순위표에 보일 별명</label><input id="nickFirst" name="nickname" type="text" maxlength="12" value="${esc(store.nickname||'')}" placeholder="서광사장님" autocomplete="off"><small>비워 두면 '서광사장님'으로 올라가요. 실명 대신 별명을 써 주세요.</small><small>하루 장사가 끝날 때마다 전교생 순위표에 올라가요.</small></div>`+btn('nickSave',nickNext?'시작하기':'저장')+btn(nickNext?'title':'settings','취소');break;
    case 'resetConfirm':heading='게임을 처음부터 다시 시작할까요?';html='<p>이 기기에 저장된 진행(일차·지갑·상점 업그레이드·이어하기)만 처음으로 돌아가요.</p><p>순위표와 이 기기의 기록, 소리 설정은 그대로 남아요.</p>'+btn('resetGame','초기화하기')+btn('settings','취소');break;
    case 'shop':{
      heading='상점 · '+money(data.cash);
      const products=['assets/mold-empty.png',icons[3],icons[4],icons[0],'assets/tray-warmer.png'];
      html=goods.map(([label,costs],i)=>{
        const cost=costs[levels[i]];
        const lv=costs.length>1?` <small>(${levels[i]}/${costs.length})</small>`:'';
        return `<button data-buy="${i}" ${!cost||cost>data.cash?'disabled':''}><img alt="" src="${products[i]}"><span>${label}${lv}</span><b>${cost?money(cost):'보유'}</b></button>`;
      }).join('')+
      `<p class="shop-note">판매단가 · 팥 500 · 슈크림 600 · 고구마 800 · 피자 1,000원<br>불판 ${moldCount()}칸 · 굽는 속도 ${(12+levels[3]*1.5).toFixed(1)}%/초 · 트레이 ${capacity()}칸</p>`+btn(back,'돌아가기');break;
    }
    case 'records':{
      heading='순위표';
      retryPendingRank();
      ensureRankBoard(rankTab);
      html=recordsMarkup()+home;break;
    }
    case 'summary':
      heading=run.day+'일차 '+(run.won?'성공!':'마감');
      html=`<p>하루 매출 ${money(run.sales)}<br>누적 매출 ${money(run.total)}<br>서빙 ${run.served}명 · 놓친 손님 ${run.missed}명<br>완벽 ${run.perfect}개 · 진한 갈색 ${run.overcooked||0}개 · 최고 ${run.best}콤보<br>입소문 ${buzzLevel(run.buzz||0)}단계${run.binFees?'<br>양동이 처리비 '+run.binFees+'회 (−'+money(run.binFees*BIN.fee)+')':''}</p>`+
        `<p class="day-rank" id="dayRankNote" role="status">${esc(dayRankText())}</p><p class="day-rank-nick"><small>별명 ${esc(store.nickname||'서광사장님')} · 하루 장사가 끝날 때마다 전교생 순위표에 올라가요.</small></p>`+
        btn('next',run.won?'다음 날':'같은 날 재도전')+btn('shop','상점')+home;break;
    case 'final':{
      heading=run.mode==='endless'?'무한 장사 종료!':stageEnd(run.day)+'일 장사 완주!';
      const def=run.record?.nickname||store.nickname||'서광사장님';
      html=`<p>하루 매출 ${money(run.sales)}<br>누적 매출 ${money(run.total)}<br>${run.mode==='tenDay'?run.day+'일 서빙 '+servedAll(run)+'명 · 마지막 날 놓친 손님 '+run.missed:'서빙 '+run.served+'명 · 놓친 손님 '+run.missed}명<br>완벽 ${run.perfect}개 · 진한 갈색 ${run.overcooked||0}개 · 최고 ${bestAll(run)}콤보<br>입소문 ${buzzLevel(run.buzz||0)}단계${run.binFees?'<br>양동이 처리비 '+run.binFees+'회 (−'+money(run.binFees*BIN.fee)+')':''}</p>`+
        `<div class="nick-form"><label for="nickInput">${STAGE_NAMES[rankModeOf(run)]} 순위표에 올릴 별명</label><input id="nickInput" name="nickname" type="text" maxlength="12" value="${esc(def)}" placeholder="서광사장님" autocomplete="off"><small>비워 두면 '서광사장님'으로 저장됩니다.</small><small>저장하면 기기 기록과 전교생 공동 순위표에 함께 올라가요.</small></div>`+
        btn('saveRecord','별명 저장하고 순위표 보기')+(run.mode==='tenDay'&&nextStage(run.day)?'<p class="endless-ask">'+nextStage(run.day)+'일 장사로 이어 갈까요?<br><small>번 돈, 장비, 입소문, 누적 매출이 그대로 이어져요.</small></p>'+btn('cont',nextStage(run.day)+'일 장사로 이어가기'):'')+(run.mode==='tenDay'?'<p class="endless-ask">무한장사로 기록을 이어가시겠습니까?<br><small>번 돈과 장비는 그대로, 매출은 0원부터 새로 세요.</small></p>'+btn('endless','무한 장사 이어가기'):'')+home;break;
    }
  }
  $('panel').querySelector('h2').textContent=heading;
  $('content').innerHTML=html;
  $('panel').dataset.screen=name;
}
document.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  audio.unlock();voice.unlock();
  const {action,mold,tool,serve,buy,ranktab,ranksource,rankrefresh}=button.dataset;
  if(mold!=null)return tapMold(+mold);
  if(serve!=null)return serveCustomer(serve);
  audio.click();
  if(ranktab){rankTab=ranktab;openScreen('records');return}
  if(ranksource){rankSource=ranksource;if(rankSource==='remote')ensureRankBoard(rankTab);redrawRecords();return}
  if(rankrefresh){retryPendingRank();ensureRankBoard(rankTab,true);redrawRecords();return}
  if(tool!=null){run.tool=+tool;render();return}
  if(buy!=null){
    const cost=goods[buy][1][levels[buy]];
    if(!cost||cost>data.cash)return;
    data.cash-=cost;levels[buy]++;audio.buy();
    if(+buy===0){
      for(const r of [run,data.run]){
        if(r&&Array.isArray(r.molds)){const want=moldCount();while(r.molds.length<want)r.molds.push(empty());}
      }
    }
    save();openScreen('shop');return;
  }
  if(action==='saveRecord'){commitRecord($('nickInput')?.value);return}
  switch(action){
    case 'start':if(data.run)return openScreen('confirm');
    case 'new':if(!store.nickname){nickNext='tenDay';return openScreen('nick')}return start('tenDay');
    case 'endless':if(!store.nickname){nickNext='endless';return openScreen('nick')}return start('endless');
    case 'nickEdit':nickNext='';return openScreen('nick');
    case 'nickSave':{
      store.nickname=(String($('nickFirst')?.value||'').trim()||'서광사장님').slice(0,12);save();
      const go=nickNext;nickNext='';
      if(go)return start(go);
      toast('별명을 '+store.nickname+'(으)로 바꿨어요');return openScreen('settings');
    }
    case 'continue':
      run=data.run;serial=Math.max(serial,...run.customers.map(c=>c.id));
      return openScreen(run.closed?'summary':'play');
    case 'cont':return continueRecord(screen==='final'&&run&&run.mode==='tenDay'&&run.record&&!run.record.cont&&nextStage(run.day)?run.record:continuable());
    case 'next':return start('tenDay',run.day+Number(run.won),run.total-(run.won?0:run.sales),run.buzz||0,run.runId,run.won?servedAll(run):run.prevServed||0,run.won?bestAll(run):run.prevBest||0);
    case 'end':screen='play';return finishDayNow();
    case 'trash':if(run.tray.length){run.tray.splice(lowestQualityIndex(run.tray),1);audio.trash();render();save()}return;
    case 'sound':case 'music':data[action]=!data[action];audio.configure(data);if(data.music===false)stopClosing();if(!data.sound)voice.stop();save();return openScreen(screen);
    case 'voice':data.voice=data.voice===false;if(data.voice===false)voice.stop();save();return openScreen(screen);
    case 'shop':if(screen!=='shop')back=screen;break;
    case 'resetGame':resetProgress();return openScreen('title');
    case 'title':case 'pause':save();break;
  }
  openScreen(action);
});
document.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&event.target&&event.target.id==='nickInput'){event.preventDefault();if(run)commitRecord(event.target.value);}
  if(event.key==='Enter'&&event.target&&event.target.id==='nickFirst'){event.preventDefault();document.querySelector('[data-action="nickSave"]')?.click();}
});
function pause(){
  if(screen==='play'){run.savedAt=Date.now();openScreen('pause');save()}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
global.addEventListener('pagehide',pause);
global.addEventListener('pageshow',()=>{const rank=globalThis.BungeoRank;if(rank&&rankCanUse()&&rank.pending&&rank.pending().length)retryPendingRank();if(rank&&rankCanUse()&&rank.pendingDays&&rank.pendingDays().length)rank.flushDays().catch(()=>{})});
global.BUNGEO_APP = {
  getState:()=>JSON.parse(JSON.stringify({...run,screen,run,store})),
  tick,tapMold,serveCustomer,finishDayNow,openScreen,commitRecord,addVip,moldCount,unlocked,capacity,bakeStage,timePhase,dayFraction,orderHtml,
  COOK,MOOD,CUSTOMER_NAMES,CUSTOMER_CLOCK,VIP,VIP_NAMES,VIP_KEYS,MOLD_COUNTS,TIME_PHASES,goods,prices,patienceFor,moodOf,moldInfo
};
audio.configure(data);openScreen('title');
preloadArt();rescueEndless();
if(!writable)toast('기존 저장 보호 중 · 이번 플레이는 임시입니다');
let last=performance.now();
function frame(now){
  if(now-last>=32){tick(Math.min(.25,(now-last)/1000));last=now}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})(window);
