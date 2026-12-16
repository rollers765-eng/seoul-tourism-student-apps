(()=>{
'use strict';
const API='https://tstjreubarmklckjhelv.supabase.co/functions/v1/block-tower-2-weekly-rank';
const KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRzdGpyZXViYXJta2xja2poZWx2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMzk5NjMsImV4cCI6MjEwOTcxNTk2M30.tm-tMip7NkXPCJ7JZ9D95CkOjTGgtT75UaR9zZ53pKw';
const STORE='seogwang.arcade.blockTower2.rank.v1';
const $=id=>document.getElementById(id);
const panel=$('bt2Rank'),toggle=$('bt2RankBtn'),refreshButton=$('bt2RankRefresh');
const period=$('bt2RankPeriod'),status=$('bt2RankStatus'),list=$('bt2RankList');
const form=$('bt2RankForm'),nameInput=$('bt2RankNick'),attest=$('bt2RankAttest'),submitButton=$('bt2RankSubmit');
const playerKey=STORE;
const scoreFormat=new Intl.NumberFormat('ko-KR');
const dateFormat=new Intl.DateTimeFormat('ko-KR',{month:'numeric',day:'numeric',timeZone:'Asia/Seoul'});
const shared=$('bt2RankShared'),sharedName=$('bt2RankSharedName'),changeNick=$('bt2RankChangeNick');
let player=null,nickname='',active=null,sequence=0,consentSaved=false,lastBoard=null,autoFilled='';
try{
  const saved=JSON.parse(localStorage.getItem(STORE)||'{}');
  if(typeof saved.player==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved.player))player=saved.player.toLowerCase();
  if(typeof saved.nickname==='string')nickname=saved.nickname;
  if(saved.consent===true)consentSaved=true;
}catch{}
if(!player){
  try{player=crypto.randomUUID().toLowerCase();}catch{
    try{
      const bytes=crypto.getRandomValues(new Uint8Array(16));
      bytes[6]=(bytes[6]&15)|64; bytes[8]=(bytes[8]&63)|128;
      const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
      player=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
    }catch{player=null;}
  }
  if(player)try{localStorage.setItem(STORE,JSON.stringify({player,nickname}));}catch{}
}

function saveLocal(){try{localStorage.setItem(STORE,JSON.stringify({player,nickname,consent:consentSaved}));}catch{}}
function updateSharedHint(prefilled){
  if(!shared)return;
  const show=!!prefilled&&nameInput.value===prefilled;
  shared.hidden=!show;
  if(sharedName)sharedName.textContent=prefilled;
}
if(changeNick)changeNick.addEventListener('click',()=>{
  autoFilled='';nameInput.value='';attest.checked=false;consentSaved=false;if(player)saveLocal();
  if(shared)shared.hidden=true;
  nameInput.focus({preventScroll:true});
});
if(nameInput)nameInput.addEventListener('input',()=>updateSharedHint(autoFilled));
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
  toggle.setAttribute('aria-expanded',String(open));
  toggle.textContent=open?'주간 랭킹 닫기':'주간 랭킹 보기';
}
function renderBoard(data){
  if(!data||!Array.isArray(data.entries)||!/^\d{4}-\d{2}-\d{2}$/.test(data.week||''))throw new Error('순위 응답을 확인할 수 없어요.');
  const start=Date.parse(data.week+'T00:00:00+09:00'),close=Date.parse(data.closes);
  if(!Number.isFinite(start)||!Number.isFinite(close))throw new Error('순위 날짜를 확인할 수 없어요.');
  period.textContent=dateFormat.format(start)+' ~ '+dateFormat.format(close-1)+' · 한국시간 월요일 0시 갱신';
  list.replaceChildren();
  data.entries.slice(0,20).forEach((row,index)=>{
    if(!row||typeof row.nickname!=='string'||!Number.isFinite(Number(row.score)))return;
    const item=document.createElement('li');
    const rank=document.createElement('strong');rank.textContent=(index<3?['🥇','🥈','🥉'][index]+' ':'')+(index+1)+'위';
    const nick=document.createElement('span');nick.textContent=row.nickname;
    const points=document.createElement('b');points.textContent=scoreFormat.format(Number(row.score))+'점';
    item.append(rank,nick,points);list.append(item);
  });
  status.textContent=list.children.length?'이번 주 상위 20위':'아직 이번 주에 등록된 기록이 없어요.';
  lastBoard=data.entries.slice(0,20);
  try{window.dispatchEvent(new CustomEvent('bt2-board',{detail:{entries:lastBoard,week:data.week,closes:data.closes}}));}catch{}
}
async function refresh(){
  const seq=++sequence;
  status.textContent='주간 순위를 불러오는 중이에요…';
  try{const data=await request('board');if(seq===sequence&& !panel.hidden)renderBoard(data);}
  catch(error){if(seq===sequence&& !panel.hidden)status.textContent=error.message;}
}
function open(){showPanel(true);void refresh();}
async function board(){
  try{const data=await request('board');
    if(!data||!Array.isArray(data.entries))return lastBoard;
    lastBoard=data.entries.slice(0,20);
    try{window.dispatchEvent(new CustomEvent('bt2-board',{detail:{entries:lastBoard,week:data.week,closes:data.closes}}));}catch{}
    return lastBoard;
  }catch{return lastBoard;}
}
function displayMessage(text){
  showPanel(true);
  status.textContent=text;
}
async function begin(){
  if(!player)return null;
  try{
    const round=await request('round',{player},2600);
    if(!uuid(round.round_id)||!Number.isSafeInteger(Number(round.seed))||Number(round.seed)<1)return null;
    return {round_id:round.round_id,seed:Number(round.seed),player};
  }catch{return null;}
}
async function finish(round,trace,endMs,outcome){
  if(!round){displayMessage('이번 판은 순위 서버에 연결되지 않아 기기에만 저장됐어요. 다시 시작하면 순위 연결을 재시도해요.');return;}
  showPanel(true);
  await refresh();
  status.textContent='이번 점수가 TOP 20에 드는지 확인하는 중이에요…';
  const pending={round_id:round.round_id,trace,outcome,end_ms:endMs,player:round.player,rules_version:2};
  let retry=null;
  const check=async()=>{
    if(retry) retry.remove();
    try{
    const result=await request('check',pending,8000);
    if(result.eligible){
      active=pending;
      autoFilled=result.nickname||nickname||'';
      nameInput.value=autoFilled;
      attest.checked=!!(consentSaved&&autoFilled);
      form.hidden=false;
      updateSharedHint(autoFilled);
      status.textContent=scoreFormat.format(result.score)+'점 · 현재 '+result.rank+'위 후보예요. 실명·학번이 아닌 별명과 확인란을 확인해 등록하세요.';
      nameInput.focus({preventScroll:true});
    }else{
      form.hidden=true;
      status.textContent=result.message||'이번 점수는 주간 순위에 등록되지 않았어요.';
    }
    }catch(error){
      form.hidden=true;status.textContent=error.message+' 기기 최고 기록은 유지돼요.';
      retry=document.createElement('button'); retry.type='button'; retry.textContent='이 점수 다시 확인';
      retry.addEventListener('click',()=>void check(),{once:true}); status.append(' ',retry);
    }
  };
  await check();
  panel.scrollIntoView({block:'nearest',behavior:'smooth'});
}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!active||submitButton.disabled)return;
  if(!attest.checked){status.textContent='실명·학번이 아닌 별명을 사용했는지 확인해 주세요.';attest.focus();return;}
  const checked=validNickname(nameInput.value);
  if(!checked.ok){status.textContent=checked.message;nameInput.focus();return;}
  const current=active;
  submitButton.disabled=true;
  status.textContent='기록을 확인하고 있어요…';
  try{
    const saved=await request('score',{...current,nickname:checked.value},8000);
    if(saved.saved){
      active=null;nickname=checked.value;consentSaved=attest.checked===true;saveLocal();autoFilled='';if(shared)shared.hidden=true;form.hidden=true;
      await refresh();
      status.textContent=saved.message||'이번 주 주간 순위판에 기록을 올렸어요.';
    }else{
      if(['used','expired','week','personal','rank'].includes(saved.reason)){active=null;form.hidden=true;}
      status.textContent=saved.message||'기록을 등록하지 못했어요.';
    }
  }catch(error){status.textContent=error.message;}
  finally{submitButton.disabled=false;}
});
refreshButton.addEventListener('click',()=>void refresh());
toggle.addEventListener('click',()=>panel.hidden?open():showPanel(false));
if(new URLSearchParams(location.search).get('weekly')==='1'){
  open();
  requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}));
}
window.BT2WeeklyRank={begin,finish,open,board,toggle:()=>panel.hidden?open():showPanel(false),note:displayMessage};
})();
