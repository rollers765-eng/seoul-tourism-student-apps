(()=>{
'use strict';
const API='https://tstjreubarmklckjhelv.supabase.co/functions/v1/block-tower-2-weekly-rank';
const KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRzdGpyZXViYXJta2xja2poZWx2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMzk5NjMsImV4cCI6MjEwOTcxNTk2M30.tm-tMip7NkXPCJ7JZ9D95CkOjTGgtT75UaR9zZ53pKw';
const STORE='seogwang.arcade.blockTower2.rank.v1';
const $=id=>document.getElementById(id);
const panel=$('bt2Rank'),toggle=$('bt2RankBtn'),cum=$('bt2CumBtn'),refreshButton=$('bt2RankRefresh');
const title=$('bt2RankTitle'),record=$('bt2RecordResult'),notice=$('bt2RecordStatus'),note=$('bt2RecordNote'),consent=$('bt2RankConsent');
const period=$('bt2RankPeriod'),status=$('bt2RankStatus'),list=$('bt2RankList');
const form=$('bt2RankForm'),nameInput=$('bt2RankNick'),attest=$('bt2RankAttest'),submitButton=$('bt2RankSubmit');
const scoreFormat=new Intl.NumberFormat('ko-KR');
const dateFormat=new Intl.DateTimeFormat('ko-KR',{month:'numeric',day:'numeric',timeZone:'Asia/Seoul'});
let player=null,nickname='',active=null,sequence=0,boardType='board';
try{
  const saved=JSON.parse(localStorage.getItem(STORE)||'{}');
  if(typeof saved.player==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved.player))player=saved.player.toLowerCase();
  if(typeof saved.nickname==='string')nickname=saved.nickname;
}catch{}
if(!player){
  try{player=crypto.randomUUID().toLowerCase();}catch{player=null;}
  if(player)try{localStorage.setItem(STORE,JSON.stringify({player,nickname}));}catch{}
}

function saveLocal(){try{localStorage.setItem(STORE,JSON.stringify({player,nickname}));}catch{}}
function uuid(value){return typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);}
function nameLike(value){
  const surnames=new Set('김 이 박 최 정 강 조 윤 장 임 한 오 서 신 권 황 안 송 전 홍 유 고 문 양 손 배 백 허 남 심 노 하 곽 성 차 주 우 구 민 진 지 엄 채 원 천 방 공 현 함 변 염 명 어 도'.split(' '));
  return /^[가-힣]{2,4}$/.test(value)&&surnames.has(value[0]);
}
function validNickname(value){
  const clean=typeof value==='string'?value.normalize('NFKC').trim():'';
  if(clean.length<2||clean.length>12||!/^[가-힣A-Za-z0-9_-]+$/.test(clean)||!/[가-힣A-Za-z]/.test(clean))return {ok:false,message:'한글·영문을 포함한 2~12자 별명을 입력해 주세요.'};
  if(/[0-9]{4,}/.test(clean)||/^[0-9]{1,2}[-_][0-9]{1,2}[-_][0-9]{1,3}$/.test(clean))return {ok:false,message:'학번처럼 보이는 별명은 사용할 수 없어요.'};
  if(nameLike(clean))return {ok:false,message:'사람 이름처럼 보이는 별명은 사용할 수 없어요. 게임 별명을 골라 주세요.'};
  return {ok:true,value:clean};
}
async function request(action,data=null,timeoutMs=6000){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const headers={Accept:'application/json',apikey:KEY,Authorization:'Bearer '+KEY};
    const options={method:data?'POST':'GET',headers,cache:'no-store',signal:controller.signal};
    let url=API+'?action='+encodeURIComponent(action);
    if(data){headers['Content-Type']='application/json';options.body=JSON.stringify({action,player,...data});url=API;}
    const response=await fetch(url,options);
    const body=await response.json();
    if(!response.ok)throw new Error(body.message||body.error||'순위 서버에 연결하지 못했어요.');
    return body;
  }catch(error){
    if(error.name==='AbortError')throw new Error('순위 서버 응답이 늦어요. 잠시 후 다시 확인해 주세요.');
    if(error instanceof TypeError||error instanceof SyntaxError)throw new Error('순위 서버에 연결하지 못했어요. 잠시 후 다시 확인해 주세요.');
    throw error;
  }finally{clearTimeout(timer);}
}
function showPanel(open){
  panel.hidden=!open;
  toggle.setAttribute('aria-expanded',String(open&&boardType==='board'));
  cum.setAttribute('aria-expanded',String(open&&boardType==='cumulative'));
}
function renderBoard(data,type){
  if(!data||!Array.isArray(data.entries))throw new Error('순위 응답을 확인할 수 없어요.');
  const all=type==='cumulative';
  if(!all){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(data.week||''))throw new Error('순위 날짜를 확인할 수 없어요.');
    const start=Date.parse(data.week+'T00:00:00+09:00'),close=Date.parse(data.closes);
    if(!Number.isFinite(start)||!Number.isFinite(close))throw new Error('순위 날짜를 확인할 수 없어요.');
    period.textContent=dateFormat.format(start)+' ~ '+dateFormat.format(close-1)+' · 한국시간 월요일 0시 갱신';
  }else period.textContent='1인 모드에 등록한 모든 판 합계 · 주가 바뀌어도 유지';
  list.replaceChildren();
  data.entries.slice(0,20).forEach((row,index)=>{
    const pointsKey=all?'total':'score';
    if(!row||typeof row.nickname!=='string'||!Number.isFinite(Number(row[pointsKey])))return;
    const item=document.createElement('li');
    const rank=document.createElement('strong');rank.textContent=(index<3?['🥇','🥈','🥉'][index]+' ':'')+(index+1)+'위';
    const nick=document.createElement('span');nick.textContent=row.nickname+(all?' · '+scoreFormat.format(Number(row.played))+'판':'');
    const points=document.createElement('b');points.textContent=scoreFormat.format(Number(row[pointsKey]))+'점';
    item.append(rank,nick,points);list.append(item);
  });
  status.textContent=list.children.length?(all?'누적 상위 20위':'이번 주 상위 20위'):'아직 등록된 기록이 없어요.';
}
async function refresh(){
  const seq=++sequence,type=boardType;
  status.textContent='순위를 불러오는 중이에요…';
  try{const data=await request(type);if(seq===sequence&&!panel.hidden)renderBoard(data,type);}
  catch(error){if(seq===sequence&&!panel.hidden)status.textContent=error.message;}
}
function open(type='board'){
  boardType=type;
  title.textContent=type==='cumulative'?'60초 블록 탑 2 · 누적 랭킹':'60초 블록 탑 2 · 주간 랭킹';
  list.setAttribute('aria-label',type==='cumulative'?'누적 상위 20위':'이번 주 상위 20위');
  period.textContent='';list.replaceChildren();showPanel(true);void refresh();
}
function choose(type){
  if(!panel.hidden&&boardType===type)showPanel(false);
  else open(type);
}
async function begin(){
  if(!player)return null;
  try{
    const round=await request('round',{player},2600);
    if(!uuid(round.round_id)||!Number.isSafeInteger(Number(round.seed))||Number(round.seed)<1)return null;
    return {round_id:round.round_id,seed:Number(round.seed),player};
  }catch{return null;}
}
function clear(){
  active=null;record.hidden=true;form.hidden=false;notice.textContent='';submitButton.disabled=false;
}
function finish(current){
  active=current;
  record.hidden=false;form.hidden=false;
  submitButton.disabled=false;
  nameInput.value=nickname||'';
  attest.checked=false;
  consent.hidden=!current.round;
  attest.required=!!current.round;
  note.textContent=current.round
    ? '점수와 상관없이 이번 판이 누적돼요. 주간 순위에는 최고 기록만 반영돼요.'
    : current.players===2?'2인 모드는 이 기기에만 저장돼요.':'이번 판은 서버 연결 없이 시작되어 이 기기에만 저장할 수 있어요.';
  notice.textContent='';
  record.scrollIntoView({block:'nearest',behavior:'auto'});
}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!active||submitButton.disabled)return;
  const checked=validNickname(nameInput.value);
  if(!checked.ok){notice.textContent=checked.message;nameInput.focus();return;}
  const current=active;
  if(current.round&&!attest.checked){
    notice.textContent='공개 기록에 사용할 별명인지 확인해 주세요.';attest.focus();return;
  }
  nickname=checked.value;
  const stored=current.saveLocalRecord(nickname);
  saveLocal();
  if(!current.round){
    form.hidden=true;active=null;
    notice.textContent=stored?'별명으로 이 기기에 저장했어요.':'별명을 붙였어요. 저장 공간을 사용할 수 없어 이 창에서만 유지돼요.';
    return;
  }
  const start=$('bt2Start');
  submitButton.disabled=true;start.disabled=true;
  notice.textContent='누적 기록에 저장하는 중이에요…';
  try{
    const saved=await request('record',{round_id:current.round.round_id,trace:current.trace,outcome:current.outcome,end_ms:current.endMs,nickname},10000);
    if(saved.saved){
      active=null;form.hidden=true;
      notice.textContent='공개 누적 '+scoreFormat.format(saved.played)+'판 · '+scoreFormat.format(saved.total)+'점 저장 완료'+(saved.weekly_saved?' · 주간 기록 갱신!':'');
      if(!panel.hidden)void refresh();
    }else{
      const permanent=['used','expired','week','round','score'].includes(saved.reason);
      if(permanent){active=null;form.hidden=true;}
      notice.textContent=(saved.message||'공개 기록을 등록하지 못했어요.')+(stored?' 이 기기 기록은 저장했어요.':'');
    }
  }catch(error){notice.textContent=(stored?'이 기기에는 저장했어요. ':'')+error.message+' 다시 저장을 눌러 보세요.';}
  finally{submitButton.disabled=false;start.disabled=false;}
});
refreshButton.addEventListener('click',()=>void refresh());
toggle.addEventListener('click',()=>choose('board'));
cum.addEventListener('click',()=>choose('cumulative'));
if(new URLSearchParams(location.search).get('weekly')==='1'){
  open();
  requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}));
}
window.BT2WeeklyRank={begin,finish,clear,open};
})();
