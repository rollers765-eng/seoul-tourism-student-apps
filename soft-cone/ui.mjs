import {FPS,MAX_POUR_TICKS,clamp,quantize} from './physics.mjs';
import {makeShopAudio} from './shop-audio.mjs?v=20261220-stamp1';
import {scene,size,rendering,available} from './render.mjs?v=no-height-cap1';
import {MonthlyCone,VERSION,PRICE,cleanNickname} from './monthly-rules.mjs';
import {MONTHLY_ENDPOINT,RANK_PUBLISHABLE_KEY} from './monthly-config.mjs';
(()=>{
'use strict';
const $=id=>document.getElementById(id),pad=$('pad'),result=$('result'),meter=$('meter'),cursor=$('cursor'),dialog=$('shareDialog'),rankDialog=$('rankDialog'),intro=$('intro');
const gauge=$('gauge'),gaugeFill=$('gaugeFill'),gaugeLabel=$('gaugeLabel'),settle=$('settle'),settleLeft=$('settleLeft'),miniBest=$('miniBest'),bestLine=$('bestLine'),bestDelta=$('bestDelta'),challenge=$('challenge');
const s=new MonthlyCone(),controls={x:0,y:0},shopAudio=makeShopAudio($('sound'));
let originX=0,originY=0,dragScale=1;
let attempt=null;
let pid=null,keyRun=false,byKey=false,keyAngle=0,loop=0,last=0,lag=0,keys=new Set(),hz=0,lastStatus='',interrupted=false,doneAt=-Infinity,sharing=null,frames=[],initial=[0,0],submitted=false,submitting=false,fedX=null,fedY=null;
let settleCueTick=30,lastStackBand=0,loadWarning=false;
// sale-stamp reaches its 60% impact keyframe at 192ms (0.32s × 0.6).
const STAMP_IMPACT_MS=192;
let stampTimer=null,stampPending=false;
function clearStampCue(){if(stampTimer!==null)clearTimeout(stampTimer);stampTimer=null;stampPending=false;}
function playStampCue(){
 if(!stampPending)return;
 stampPending=false;stampTimer=null;
 if(!result.hidden&&s.state==='done')shopAudio.tone('stamp');
}
$('sale').addEventListener('animationstart',event=>{
 if(event.target!==$('sale')||event.animationName!=='sale-stamp'||!stampPending||stampTimer!==null)return;
 const elapsed=Number.isFinite(event.elapsedTime)?event.elapsedTime*1000:0;
 stampTimer=setTimeout(playStampCue,Math.max(0,STAMP_IMPACT_MS-elapsed));
});
$('sale').addEventListener('animationcancel',event=>{if(event.target===$('sale')&&event.animationName==='sale-stamp')clearStampCue();});
const deviceStorage='watdaga-soft-public-device-v3', scoreStorage='watdaga-soft-public-best-v4', legacyScoreStorage='watdaga-soft-public-best-v3', autoStorage='watdaga-soft-public-auto-v1';
// 기기 「내 최고」 — 규칙 기준 분리(2026-12-20). 2026-12-18 형상 비중 상향(형상 만점 500→1,500원) 전후로 같은 플레이의
// 금액 눈금이 달라졌다. 옛 기준 기록(best-v3)은 지우지 않고 그대로 보존만 하고, 새 기준 기록(best-v4)과는 금액을
// 직접 비교하지 않는다. 신기록 문구는 같은 기준끼리만 띄운다.
const deviceBest=value=>{const n=Number(value);return Number.isFinite(n)&&n>0?n:0;};
let best=0,legacyBest=0;
try{best=deviceBest(localStorage.getItem(scoreStorage));}catch{}
try{legacyBest=deviceBest(localStorage.getItem(legacyScoreStorage));}catch{}
function judgeBest(price,current=best,legacy=legacyBest){
 const p=deviceBest(price);
 if(p>current)return {improved:true,firstUnderNewRule:current===0&&legacy>0,next:p};
 return {improved:false,firstUnderNewRule:false,next:current};
}
let autoName=null,rankRevision=0;
try{autoName=cleanNickname(localStorage.getItem(autoStorage));}catch{}
$('stopAuto').hidden=!autoName;
$('stopAuto').onclick=()=>{
 autoName=null;
 try{localStorage.removeItem(autoStorage);}catch{}
 $('stopAuto').hidden=true;
 $('rankStatus').textContent='자동 등록을 껐어요. 이전에 등록한 공개 기록은 유지돼요.';
};
let anonDevice=null;
if(MONTHLY_ENDPOINT)try{anonDevice=localStorage.getItem(deviceStorage);if(!/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(anonDevice??'')){anonDevice=crypto.randomUUID();localStorage.setItem(deviceStorage,anonDevice);}}catch{anonDevice=crypto.randomUUID();}
// 한 기기를 여럿이 쓸 때 앞 친구의 줄이 바뀌지 않도록 별명마다 번호를 따로 쓴다.
// 이 기기에서 처음 쓰는 별명은 지금까지의 번호를 그대로 이어 쓰므로 이미 올린 기록과 연결된다.
const namesStorage='watdaga-soft-public-names-v1';
let nameDevices=[];
try{const saved=JSON.parse(localStorage.getItem(namesStorage));if(Array.isArray(saved))nameDevices=saved.filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&/^[\da-f-]{36}$/i.test(x[1])).slice(-60);}catch{}
function deviceFor(nickname){
 const known=nameDevices.find(x=>x[0]===nickname);if(known)return known[1];
 const id=nameDevices.length?crypto.randomUUID():anonDevice;
 nameDevices=[...nameDevices,[nickname,id]].slice(-60);
 try{localStorage.setItem(namesStorage,JSON.stringify(nameDevices));}catch{}
 return id;
}
if(autoName&&!nameDevices.length)deviceFor(autoName);
let topPrice=0;
const scoreMm=x=>(x/10).toFixed(1)+' cm';
const won=x=>x.toLocaleString('ko-KR')+'원';
function announce(text){if(text!==lastStatus){lastStatus=text;$('message').textContent=text;}}
function paintBest(){
 const mine=best?'내 최고 '+won(best):legacyBest?'이전 기준 내 최고 '+won(legacyBest):'첫 도전!',board=best?'내 최고 '+won(best):legacyBest?'이전 기준 '+won(legacyBest):'첫 도전';
 const line=topPrice?mine+' · 이달 1위 '+won(topPrice):mine;
 if(bestLine.textContent!==line)bestLine.textContent=line;
 if(miniBest.textContent!==board)miniBest.textContent=board;
}
function hud(){
 $('height').textContent=scoreMm(s.state==='done'?s.result:Math.floor(s.tall*10));
 $('best').textContent=best?won(best):legacyBest?'이전 기준 '+won(legacyBest):'—';
 paintBest();
 $('padGuide').hidden=!s.guideVisible;
 $('guideHint').textContent=s.state==='settle'?'2초 균형 확인 중':s.guideVisible?'링을 따라 첫 층을 감아요':'누른 채 자유롭게 돌리기';
 $('padGuideNote').dataset.miss=String(s.flowing&&!s.hit);
 meter.style.width=clamp(s.load/1.1)*100+'%';meter.className=s.load>.84?'danger':s.load>.58?'warn':'';
 const pouring=s.state==='pour',level=clamp(s.load/1.1),near=level>=.84;
 if(pouring&&near&&!loadWarning)shopAudio.tone('warning');
 loadWarning=pouring&&near;
 if(s.state==='settle'){while(s.settled>=settleCueTick&&settleCueTick<=120){shopAudio.tone('settle');settleCueTick+=30;}}
 gauge.hidden=!pouring;
 if(pouring){
  gaugeFill.style.width=(level*100).toFixed(1)+'%';
  gauge.className='gauge'+(near?' danger':level>=.58?' warn':'');
  const pct=Math.round(level*100);
  gaugeLabel.textContent=level>=.98?'한계! 지금 손을 떼세요':near?'위험 '+pct+'% · 지금이 한계':level>=.58?'흔들림 '+pct+'%':'안정 '+pct+'%';
  gauge.setAttribute('aria-valuenow',String(Math.round(level*100)));
 }
 pad.classList.toggle('warn',pouring&&!near&&level>=.58);
 pad.classList.toggle('danger',pouring&&near);
 settle.hidden=s.state!=='settle';
 if(s.state==='settle')settleLeft.textContent=((120-s.settled)/60).toFixed(1);
 $('padGuide').style.inset=(50-42*Math.max(.40,.63-s.tall*.0033))+'%';
 $('balance').textContent=s.state==='idle'?'준비':s.state==='settle'?'확인 중':s.state==='done'?'성공':s.state==='failed'?'실패':s.load>.84?'위험':s.load>.58?'흔들림':'안정';
 if(s.state==='idle')announce('넓은 원 안을 누른 채 부드럽게 돌려 보세요!');
 else if(s.state==='pour')announce(s.raw>1.15?'바깥쪽이에요. 원 안으로 돌아오세요!':s.load>.86?'무너지기 전 지금 손을 떼도 좋아요!':s.rhythm>7.6?'빠르게 돌리면 크림이 가늘어져요.':s.rhythm<1.9&&s.time>1?'천천히만 돌리면 뭉쳐요. 속도를 조금 올려요.':'이 속도로 고르게 감아 올려요.');
 else if(s.state==='settle')announce('배출 멈춤 · '+((120-s.settled)/60).toFixed(1)+'초 더 버티면 성공!');
 else if(s.state==='fall')announce('아, 무너져요!');
 else if(s.state==='done')announce('2초 균형 통과! 높이를 기록했어요.');
 else announce('다시 도전해 보세요.');
 cursor.style.left=50+s.x*42+'%';cursor.style.top=50+s.y*42+'%';
}
function closeShare(){if(dialog.open&&typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}
function reset(focus=false){
 if(submitting)return;
 clearStampCue();
 shopAudio.clearRound();cancelAnimationFrame(loop);s.reset();pid=null;keys.clear();keyRun=false;frames=[];submitted=false;settleCueTick=30;lastStackBand=0;loadWarning=false;
 intro.hidden=false;pad.classList.remove('active');result.hidden=true;$('challengeText').hidden=true;closeShare();challenge.textContent='도전장 복사';hud();rendering(s);if(focus)pad.focus({preventScroll:true});
}
$('retry').onclick=()=>reset(true);
challenge.onclick=async()=>{
 if(s.state!=='done'||!s.score())return;
 const text='왔다가게 소프트콘 '+scoreMm(s.result)+' · '+won(s.score().price)+' 성공! 내 기록 깨볼 사람? https://rollers765-eng.github.io/seoul-tourism-student-apps/soft-cone/';
 try{await navigator.clipboard.writeText(text);challenge.textContent='도전장을 복사했어요 ✓';}
 catch{const box=$('challengeText');box.value=text;box.hidden=false;box.focus();box.select();challenge.textContent='아래 글자를 길게 눌러 복사해 주세요';}
 setTimeout(()=>{challenge.textContent='도전장 복사';},2200);
};
function show(){
 clearStampCue();
 pad.classList.remove('active');keyRun=false;pid=null;result.hidden=false;
 result.classList.toggle('is-failed',s.state!=='done');
 const share=$('share');share.hidden=!(s.state==='done'&&MONTHLY_ENDPOINT&&!byKey);share.disabled=submitted;share.textContent=submitted?'등록 확인 완료':autoName?'「'+autoName+'」 별명으로 등록':'순위 등록';$('shareOther').hidden=share.hidden||submitted||!autoName;
 challenge.hidden=s.state!=='done';
 const actions=result.querySelector('.result-actions');if(actions)actions.classList.toggle('single',share.hidden);
 if(s.state==='done'){
  doneAt=performance.now();
  const record=s.score(),before=best,verdict=judgeBest(record.price),improved=verdict.improved,firstUnderNewRule=verdict.firstUnderNewRule;
  if(improved){best=verdict.next;try{localStorage.setItem(scoreStorage,String(best));}catch{}shopAudio.fanfare();}
  $('recordType').textContent=(improved?(firstUnderNewRule?'새 기준 첫 기록! · ':'내 신기록! · '):'')+(byKey?'키보드로 만든 콘은 연습 기록이에요. 순위에는 손가락이나 마우스로 감은 콘만 올릴 수 있어요.':autoName?'이전 별명으로 자동 등록을 확인해요.':'아직 공개 순위에는 없어요.');
  $('shapeDetail').textContent=('좌우 균형 '+record.shape.balance+' · 층 간격 '+record.shape.spacing+
   ' · 테두리 채움 '+record.shape.rim+' · 흘림 억제 '+record.shape.clean).replace(/ (\d)/g,'\u00A0$1');
  $('price').textContent=won(record.price);
  // 표시 전용 내역: 총액은 기존 record.price 그대로 두고, 형상 몫은 10원 반올림을 포함해 합이 총액과 맞게 보여 준다.
  const heightWon=Math.round(record.height/10*PRICE.wonPerCm);
  $('priceDetail').textContent='높이 '+won(heightWon)+' + 형상 '+won(record.price-heightWon);
  const gap=[];
  if(improved)gap.push((firstUnderNewRule?'새 기준 내 최고 기록! ':'내 최고 기록! ')+won(best));
  else if(before)gap.push('내 최고 '+won(before)+' · '+won(before-record.price)+' 차이');
  if(topPrice>record.price)gap.push('이달 1위 '+won(topPrice)+' · '+won(topPrice-record.price)+' 차이');
  bestDelta.textContent=gap.join(' · ');
  $('headline').textContent=scoreMm(s.result);
  const {balance,spacing,rim,clean}=record.shape;
  const sellable=balance>=65&&clean>=90&&rim>=65;
  // 칭호·배지는 표시 전용이다. before는 기존 최고 가격이라, 이전 최고가 없을 때만 '첫'이라고 쓴다.
  const heightCm=s.result/10,badges=[];
  if(heightCm>=50)badges.push('50cm 클럽');
  else if(heightCm>=30)badges.push(before===0&&!legacyBest?'첫 30cm 돌파':'30cm 클럽');
  if(record.shapeScore>=100)badges.push('형상 만점');
  if(s.load>=.98)badges.push('아슬아슬 성공');
  $('sale').textContent=(sellable?'가격표 도장 쾅! 판매 가능':'가격표는 잠깐 보류 · 다시 만들기')+(badges.length?' · '+badges.join(' · '):'');
  $('detail').textContent=clean<90?'다음엔 입구를 벗어나지 않게 감아 보세요.':
   rim<65?'다음엔 첫 층부터 테두리를 고르게 채워 보세요.':
   balance<80||s.load>=.85?'다음엔 윗단을 조금 작게 감으면 더 높이 버텨요.':
   spacing<78?'다음엔 층 사이 간격을 조금 더 고르게 맞춰 보세요.':'고르게 쌓였어요. 다음엔 높이에 도전해 보세요.';
  if(!byKey)keepPending({attempt,frames:frames.map(f=>f.slice()),price:record.price,height:s.result});
  stampPending=true;
  shopAudio.complete();shopAudio.tone('success');
  // Reduced motion has no stamp animation; the visible result appears immediately.
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)playStampCue();
 }else{
  bestDelta.textContent='';
  // 붕괴 직전 높이는 s.tall 표시 전용이다. 점수·최고 기록·서버 등록에는 쓰지 않는다.
  const spilled=s.state==='short'&&!interrupted&&s.missed>s.caught;
  $('sale').textContent=interrupted?'이번 판은 기록되지 않아요':s.state==='short'?'아직 기록 전이에요':(s.tall>=30?'아깝다! 붕괴 직전 ':'붕괴 직전 ')+scoreMm(Math.floor(s.tall*10))+' · 기록에는 안 들어가요';
  $('headline').textContent=interrupted?'화면이 바뀌어 멈췄어요':spilled?'크림이 콘 밖으로 떨어졌어요':s.state==='short'?'한 바퀴부터!':'앗, 무너졌어요!';
  $('detail').textContent=interrupted?'알림이나 다른 화면으로 넘어가면 그 판은 끝나요. 다시 도전해 보세요.':spilled?'다음엔 원을 조금 작게 그려서 콘 안쪽에 감아 보세요.':s.state==='short'?'다음엔 원을 한 바퀴 이상 그리며, 크림을 조금 더 감아 보세요.':
   s.reason==='range'?'다음엔 바깥으로 나가지 않게, 원 안쪽에서 감아 보세요.':
   s.reason==='mound'?'다음엔 속도를 조금 올려서, 한쪽에 뭉치지 않게 고르게 돌려 보세요.':
   s.reason==='thin'?'다음엔 조금 천천히 돌려서, 크림이 가늘어지지 않게 감아 보세요.':
   '다음엔 윗단을 조금 작게 감고, 무너지기 전에 손을 떼 보세요.';
 }
 $('scoreDetail').hidden=s.state!=='done';hud();
 if(s.state==='done'&&autoName&&!byKey&&!submitted&&!submitting)waitAuto();
}
// 자동 등록 전에 3초 동안 누구 별명인지 보여 준다. 다른 친구가 했으면 그 사이 별명을 바꿀 수 있다.
let autoWait=0;
function waitAuto(){
 submitting=true;$('retry').disabled=true;$('shareOther').hidden=false;
 $('recordType').textContent='「'+autoName+'」 별명으로 곧 자동 등록해요. 다른 친구가 했으면 「다른 별명으로 등록」을 눌러 주세요.';
 autoWait=setTimeout(sendAuto,3000);
}
function endAutoWait(){if(!autoWait)return false;clearTimeout(autoWait);autoWait=0;submitting=false;$('retry').disabled=false;return true;}
function sendAuto(){if(endAutoWait()&&autoName)void publishRecord(autoName,false);}
function start(x,y,fromKey=false){
 if(!available||rankDialog.open||!['idle','done','short','failed'].includes(s.state)||submitting||dialog.open)return false;
 // 결과가 뜬 순간 손가락이 조작판에 닿아 새 판이 시작되지 않게 잠깐 막는다.
 if(s.state==='done'&&performance.now()-doneAt<800)return false;
 clearStampCue();
 shopAudio.unlock();shopAudio.clearRound();settleCueTick=30;lastStackBand=0;loadWarning=false;intro.hidden=true;result.hidden=true;$('challengeText').hidden=true;interrupted=false;byKey=fromKey;frames=[];submitted=false;attempt=crypto.randomUUID();initial=quantize(x,y);s.start(...initial);
 lag=0;last=performance.now();hz=0;fedX=null;fedY=null;pad.classList.add('active');cancelAnimationFrame(loop);loop=requestAnimationFrame(frame);return true;
}
function release(){
 if(s.state!=='pour')return;s.finish();shopAudio.setPour(false);pad.classList.remove('active');rendering(s);if(s.state==='short'){cancelAnimationFrame(loop);rendering(s);show();}
}
function packFrame(x,y){
 const f=frames.at(-1);if(f&&f[0]===x&&f[1]===y)f[2]++;else frames.push([x,y,1]);
}
function frame(now){
 lag+=Math.min(65,now-last);last=now;
 // 이번 프레임이 소화할 틱 수를 먼저 세고, 한 프레임에 여러 틱이 몰리면(저사양 기기)
 // 입력을 틱 사이로 나누어 넣는다. 한 틱당 각도 변화가 커져 첫 원이 무장되지 않는 것을 막는다.
 const frameTicks=Math.max(1,Math.floor(lag/(1000/FPS)));
 while(lag>=1000/FPS){
  if(keyRun&&s.state==='pour'){if(keys.has('ArrowLeft'))keyAngle-=4.4/FPS;if(keys.has('ArrowRight'))keyAngle+=4.4/FPS;
   const radius=.58;controls.x=Math.cos(keyAngle)*radius;controls.y=Math.sin(keyAngle)*radius;}
  const was=s.state;
  if(was==='pour'){
   const flowing=s.flowing,missSerial=s.missSerial,target=s.inputTicks?quantize(controls.x,controls.y):initial;
   let q=target;
   if(frameTicks>1&&fedX!==null){
    // 프레임이 느리면 이번 프레임이 소화할 틱 수만큼 나누어 넣고,
    // 한 틱 각도 변화가 '빠른 회전'으로 오인되지 않게 제한한다.
    let dx=(target[0]-fedX)/frameTicks,dy=(target[1]-fedY)/frameTicks;
    const dist=Math.hypot(dx,dy),limit=Math.max(1.6,.095*Math.hypot(fedX,fedY));
    if(dist>limit){dx=dx/dist*limit;dy=dy/dist*limit;}
    q=[Math.round(fedX+dx),Math.round(fedY+dy)];
   }
   fedX=q[0];fedY=q[1];
   packFrame(...q);s.step(...q);
   if(s.flowing&&!flowing)shopAudio.tone('start');
   if(s.flowing&&!s.hit&&s.missSerial!==missSerial)shopAudio.tone('spill');
   const stackBand=Math.floor(s.tall/10);
   if(stackBand>lastStackBand){lastStackBand=stackBand;shopAudio.tone('stack');}
   if(s.state==='pour'&&s.inputTicks>=MAX_POUR_TICKS)release();
  }
  else s.step();
  if(was!=='fall'&&s.state==='fall'){shopAudio.tone('fall');pad.classList.remove('active');}
  lag-=1000/FPS;
 }
 shopAudio.setPour(s.state==='pour'&&s.flowing);
 rendering(s);if(now-hz>75){hud();hz=now;}
 if(['done','short','failed'].includes(s.state))show();else loop=requestAnimationFrame(frame);
}
pad.addEventListener('pointerdown',e=>{
 if(pid!==null||keyRun||e.button>0)return;
 const b=pad.getBoundingClientRect(),r=Math.max(1,Math.min(b.width,b.height)*.48);
 if(Math.hypot(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2)>r*1.12||!start(0,0))return;
 originX=e.clientX;originY=e.clientY;dragScale=r;
 controls.x=0;controls.y=0;pid=e.pointerId;
 try{pad.setPointerCapture(e.pointerId);}catch{}
 e.preventDefault();
});
window.addEventListener('pointermove',e=>{
 if(pid!==e.pointerId)return;
 controls.x=(e.clientX-originX)/dragScale;
 controls.y=(e.clientY-originY)/dragScale;
 e.preventDefault();
});
window.addEventListener('pointerup',e=>{if(pid!==e.pointerId)return;pid=null;shopAudio.unlock();release();e.preventDefault();});
// 손을 뗀 뒤 2초 균형 확인은 결과가 이미 정해져 있으니, 화면이 바뀌어도 끊지 않고 돌아오면 이어서 판정한다.
const cancel=e=>{if(e&&pid!==e.pointerId)return;pid=null;if(s.state==='pour'){interrupted=true;keyRun=false;keys.clear();shopAudio.clearRound();s.cancel();cancelAnimationFrame(loop);rendering(s);show();}};
window.addEventListener('pointercancel',cancel);pad.addEventListener('lostpointercapture',cancel);
document.addEventListener('keydown',e=>{if(!keyRun&&e.target!==pad)return;
 if(e.code==='Space'){e.preventDefault();if(!e.repeat&&!keyRun&&pid===null){keyAngle=-Math.PI/2;controls.x=0;controls.y=-.58;if(start(0,-.58,true))keyRun=true;}}
 else if(['ArrowLeft','ArrowRight'].includes(e.key)&&keyRun){e.preventDefault();keys.add(e.key);}});
document.addEventListener('keyup',e=>{keys.delete(e.key);if(e.code==='Space'&&keyRun){keyRun=false;keys.clear();release();e.preventDefault();}});
window.addEventListener('blur',()=>{keys.clear();cancel();});
document.addEventListener('visibilitychange',()=>{shopAudio.setVisible(!document.hidden);if(document.hidden){clearStampCue();cancel();}});

async function rankRequest(action,extra={}){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
 try{
  const r=await fetch(MONTHLY_ENDPOINT,{method:'POST',headers:{'content-type':'application/json',apikey:RANK_PUBLISHABLE_KEY,Authorization:'Bearer '+RANK_PUBLISHABLE_KEY},
   body:JSON.stringify({action,device:anonDevice,...extra}),signal:controller.signal,referrerPolicy:'no-referrer'});
  if(!r.ok){
   const err=new Error('rank request failed');err.status=r.status;throw err;
  }
  const json=await r.json().catch(()=>null);
  if(!Array.isArray(json?.entries)||!/^\d{4}-\d{2}$/.test(json.month)||
     (action==='submit'&&typeof json.saved!=='boolean')){
   const err=new Error('rank response not confirmed');err.retryable=true;throw err;
  }
  return json;
 }finally{clearTimeout(timeout);}
}
function showRank(j){
 const lists=[$('rankList'),$('miniRankList')];
 for(const list of lists)list.replaceChildren();
 for(const record of j.entries.slice(0,5)){
  if(!Number.isInteger(record.rank)||!Number.isInteger(record.price)||typeof record.nickname!=='string')continue;
  const row=document.createElement('li'),place=document.createElement('span'),nick=document.createElement('strong'),price=document.createElement('span');
  place.textContent=record.rank+'위';nick.textContent=record.nickname;price.textContent=won(record.price);row.append(place,nick,price);
  for(const list of lists)list.append(row.cloneNode(true));
 }
 $('rankStatus').textContent=j.month+' · '+(lists[0].children.length?'모두의 공개 월간 TOP 5':'아직 등록된 기록이 없어요.');
 const first=j.entries[0];
 topPrice=Number.isInteger(first?.price)?first.price:0;
 const top=topPrice&&typeof first.nickname==='string'?'1위 '+first.nickname+' · '+won(topPrice):'TOP 5';
 $('miniRankStatus').textContent=lists[0].children.length?top:'등록 기록 없음';
 paintBest();
}
function offline(){
 $('rankList').replaceChildren();$('miniRankList').replaceChildren();
 $('rankStatus').textContent='이 기기 기록 · 공개 게시판 미연결';
 $('miniRankStatus').textContent='이 기기 기록';
 topPrice=0;paintBest();

}
let refreshing=false;
async function refreshRank(){
 if(!MONTHLY_ENDPOINT){offline();$('refreshRank').disabled=true;return;}
 if(refreshing||submitting)return;refreshing=true;const revision=rankRevision;$('refreshRank').disabled=true;
 try{
  const j=await rankRequest('rank');if(revision===rankRevision){showRank(j);}
 }catch{if(revision===rankRevision)offline();}
 finally{refreshing=false;$('refreshRank').disabled=false;}
}
$('refreshRank').onclick=refreshRank;
window.addEventListener('pageshow',e=>{if(e.persisted)void refreshRank();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshRank();});
$('openRank').onclick=()=>{
 if(rankDialog.open)return;
 if(typeof rankDialog.showModal==='function')rankDialog.showModal();
 else rankDialog.setAttribute('open','');
 void refreshRank();
};
$('closeRank').onclick=()=>{
 if(typeof rankDialog.close==='function')rankDialog.close();
 else rankDialog.removeAttribute('open');
 $('openRank').focus();
};
$('share').onclick=()=>{
 if(autoWait){sendAuto();return;}
 if(autoName&&s.state==='done'&&MONTHLY_ENDPOINT&&!byKey&&!submitting&&!submitted){void publishRecord(autoName,false);return;}
 openShare();
};
$('shareOther').onclick=()=>{endAutoWait();openShare();};
function openShare(){
 if(s.state!=='done'||!MONTHLY_ENDPOINT||byKey||submitting||submitted)return;
 sharing=null;$('shareHeight').textContent='이번 성공 기록 · '+scoreMm(s.result)+' · '+won(s.score().price);$('shareStatus').textContent='';
 if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');$('nickname').focus?.();
}
$('closeShare').onclick=closeShare;
$('pendingRank').onclick=()=>{
 if(!pending||submitting)return;
 sharing=pending;$('closeRank').onclick();
 $('shareHeight').textContent='아직 등록하지 않은 기록 · '+scoreMm(pending.height)+' · '+won(pending.price);$('shareStatus').textContent='';$('publish').disabled=false;
 if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');$('nickname').focus?.();
};
$('shareForm').addEventListener('submit',e=>{
 e.preventDefault();if(submitting||!sharing&&(submitted||s.state!=='done'))return;
 const nickname=cleanNickname($('nickname').value);
 if(!nickname){$('shareStatus').textContent='사용할 수 없는 별명이에요. 2~10자로 다른 별명을 적어 주세요.';return;}
 void publishRecord(nickname,$('autoShare').checked,sharing);
});
async function publishRecord(nickname,enableAuto,kept=null){
 const share=$('share'),retry=$('retry'),publish=$('publish'),recordType=$('recordType'),shareStatus=$('shareStatus');
 submitting=true;rankRevision++;$('shareOther').hidden=true;share.disabled=retry.disabled=publish.disabled=true;
 const status=text=>{recordType.textContent=text;if(dialog.open)shareStatus.textContent=text;};
 status('공개 순위에 기록을 확인하고 있어요…');
 try{
  // Replay the identical submission only on an ambiguous/transient failure.
  // The server de-duplicates by device and attempt, including a lost response after save.
  const mineAttempt=kept?.attempt??attempt,submission={device:deviceFor(nickname),nickname,attempt:mineAttempt,proof:{version:VERSION,frames:kept?.frames??frames}};
  let j;
  try{j=await rankRequest('submit',submission);}
  catch(err){
   if(!err.retryable&&![408,502,503,504].includes(err.status)&&!['AbortError','TypeError'].includes(err.name))throw err;
   status('연결을 확인하고 같은 기록을 한 번 더 등록하고 있어요…');
   await new Promise(resolve=>setTimeout(resolve,450));
   j=await rankRequest('submit',submission);
  }
  showRank(j);if(!kept||kept.attempt===attempt)submitted=true;dropPending(mineAttempt);
  try{shopAudio.fanfare();}catch{}
  let mine=null;
  try{
   const minePrice=kept?.price??s.score()?.price;
   mine=(j.entries||[]).find(e=>e.price===minePrice&&e.nickname===nickname)||null;
  }catch{}
  let autoMessage='';
  if(enableAuto){
   autoName=nickname;$('stopAuto').hidden=false;
   try{localStorage.setItem(autoStorage,nickname);autoMessage=' 다음 도전부터 자동으로 확인해요.';}
   catch{autoMessage=' 이 탭을 닫기 전까지만 자동 등록돼요.';}
  }
  share.textContent=j.saved===false?'최고 기록 유지':'등록 확인 완료';
  status((j.saved===false?'주간·월간의 기존 최고 기록을 유지했어요.':'주간·월간 최고 기록을 저장했어요. 이달의 우수직원 화면에는 상위 5명만 표시돼요.')+(mine?' 지금 이달 '+mine.rank+'위예요!':'')+autoMessage);
 }catch(err){
  // 서버가 순위에 받지 않는 그림이라고 답하면 다시 보내도 같으므로 여기서 끝낸다.
  const refused={409:'똑같은 그림이 이미 순위에 있어요. 새로 감은 콘으로 도전해 주세요.',422:'저절로 그려진 원은 순위에 올릴 수 없어요. 손가락이나 마우스로 감아 주세요.'}[err.status];
  if(refused){const id=kept?.attempt??attempt;if(id===attempt)submitted=true;dropPending(id);share.textContent='순위에 올리지 않았어요';status(refused);return;}
  const note=err.status===429?'요청이 많아요. 잠시 뒤 다시 눌러 주세요.':err.status===400?'기록을 확인하지 못했어요. 다른 별명이나 새 도전으로 다시 시도해 주세요.':'아직 서버 등록을 확인하지 못했어요. 연결을 확인한 뒤 다시 등록해 주세요.';
  share.textContent='순위 다시 등록';
  status(note);
 }finally{submitting=false;retry.disabled=false;share.disabled=submitted;$('shareOther').hidden=share.hidden||submitted||!autoName;publish.disabled=kept?!pending:submitted;paintPending();}
}
// 아직 등록하지 않은 가장 좋은 기록 하나를 이 기기에 남겨 두었다가 순위 창에서 다시 보낼 수 있게 한다.
// 서버가 판 번호로 중복을 막으므로 같은 기록을 다시 보내도 두 번 저장되지 않는다.
const pendingStorage='watdaga-soft-public-pending-v1',kstMonth=()=>new Date(Date.now()+324e5).toISOString().slice(0,7);
let pending=null;
try{const old=JSON.parse(localStorage.getItem(pendingStorage));if(old?.month===kstMonth()&&old.version===VERSION&&typeof old.attempt==='string'&&Array.isArray(old.frames)&&Number.isInteger(old.price))pending=old;else if(old)localStorage.removeItem(pendingStorage);}catch{}
function keepPending(record){
 if(!MONTHLY_ENDPOINT||pending&&pending.month===kstMonth()&&pending.price>=record.price)return;
 pending={...record,version:VERSION,month:kstMonth()};
 try{localStorage.setItem(pendingStorage,JSON.stringify(pending));}catch{}
 paintPending();
}
function dropPending(id){
 if(pending?.attempt!==id)return;
 pending=null;try{localStorage.removeItem(pendingStorage);}catch{}
 paintPending();
}
function paintPending(){
 const button=$('pendingRank');if(!button)return;
 button.hidden=!pending;if(pending)button.textContent='아직 등록하지 않은 기록 '+won(pending.price)+' 올리기';
}
scene.addEventListener('webglcontextlost',()=>cancel());
scene.addEventListener('stage-restored',()=>{size();rendering(s,true);});
const ro=new ResizeObserver(()=>{size();rendering(s,true);});ro.observe(scene);
$('scaleNote').hidden=kstMonth()!=='2026-12';paintPending();
size();hud();rendering(s);refreshRank();
})();
