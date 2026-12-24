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
const pickLine=$('bt2RankPick'),pickText=$('bt2RankPickText'),swapButton=$('bt2RankSwap'),retryButton=$('bt2RankRetry');
const whoBox=$('bt2RankWho'),whoText=$('bt2RankWhoText'),otherButton=$('bt2RankOther'),sameButton=$('bt2RankSame');
const nextLine=$('bt2NextWho'),nextName=$('bt2NextName'),nextButton=$('bt2NextFriend');
const HOLD_MS=30*60*1000-5000; // the server accepts a round for 30 minutes after it starts
let player=null,nickname='',active=null,sequence=0,consentSaved=false,lastBoard=null,autoFilled='';
let others=[];              // earlier players of a shared device: [{player,nickname}]
let held=[],latest=null;    // finished rounds not registered yet, kept in this window only
let finishSeq=0,playing=false,lowEntry=null,whoAnswer=null;
const freshIds=new Map();   // nickname -> participant number, so a retry reuses the same number
try{
  const saved=JSON.parse(localStorage.getItem(STORE)||'{}');
  if(typeof saved.player==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved.player))player=saved.player.toLowerCase();
  if(typeof saved.nickname==='string')nickname=saved.nickname;
  if(saved.consent===true)consentSaved=true;
  if(Array.isArray(saved.others))others=saved.others.filter(o=>o&&uuid(o.player)&&typeof o.nickname==='string'&&o.nickname).map(o=>({player:o.player.toLowerCase(),nickname:o.nickname})).slice(0,40);
}catch{}
if(!player){player=newId();if(player)saveLocal();}

function newId(){
  try{return crypto.randomUUID().toLowerCase();}catch{
    try{
      const bytes=crypto.getRandomValues(new Uint8Array(16));
      bytes[6]=(bytes[6]&15)|64; bytes[8]=(bytes[8]&63)|128;
      const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
      return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
    }catch{return null;}
  }
}
function saveLocal(){try{localStorage.setItem(STORE,JSON.stringify({player,nickname,consent:consentSaved,others}));}catch{}}
// Each nickname on a shared device keeps its own participant number, so one student never replaces another's record.
function switchTo(id,name,consent){
  if(id!==player){
    if(nickname)others=[{player,nickname},...others.filter(o=>o.player!==player)].slice(0,40);
    player=id;
  }
  others=others.filter(o=>o.player!==id);
  nickname=name;consentSaved=consent;saveLocal();showNext();
}
function showNext(){
  if(!nextLine)return;
  nextLine.hidden=!nickname;
  nextName.textContent=nickname;
  nextButton.disabled=playing;
}
function updateSharedHint(prefilled){
  if(!shared)return;
  const show=!!prefilled&&nameInput.value===prefilled;
  shared.hidden=!show;
  if(sharedName)sharedName.textContent=prefilled;
}
if(changeNick)changeNick.addEventListener('click',()=>{
  autoFilled='';nameInput.value='';attest.checked=false;
  if(shared)shared.hidden=true;
  hideWho();
  nameInput.focus({preventScroll:true});
});
if(nameInput)nameInput.addEventListener('input',()=>{
  if(autoFilled&&nameInput.value!==autoFilled&&shared&&!shared.hidden)attest.checked=false; // a new nickname needs its own confirmation
  updateSharedHint(autoFilled);
  hideWho();
});
function uuid(value){return typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);}
function nameLike(value){
  const surnames=new Set('김 이 박 최 정 강 조 윤 장 임 한 오 서 신 권 황 안 송 전 홍 유 고 문 양 손 배 백 허 남 심 노 하 곽 성 차 주 우 구 민 진 지 엄 채 원 천 방 공 현 함 변 염 명 어 도'.split(' '));
  return /^[가-힣]{2,4}$/.test(value)&&surnames.has(value[0]);
}
function validNickname(value){
  const clean=typeof value==='string'?value.normalize('NFKC').trim():'';
  if(clean.length<2||clean.length>12||!/^[가-힣A-Za-z0-9_-]+$/.test(clean)||!/[가-힣A-Za-z]/.test(clean))return {ok:false,message:'한글·영문을 포함한 2~12자 별명을 입력해 주세요.'};
  if(/[0-9]{4,}/.test(clean)||/^[0-9]{1,2}[-_][0-9]{1,2}[-_][0-9]{1,3}$/.test(clean))return {ok:false,message:'학번처럼 보이는 별명은 사용할 수 없어요.'};
  if(nameLike(clean))return {ok:false,message:'사람 이름과 모양이 비슷해 등록할 수 없어요. 「블록고양이」나 「노을17」처럼 적어 주세요.'};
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
    if(!response.ok)throw Object.assign(new Error(body.message||body.error||'순위 서버에 연결하지 못했어요.'),{status:response.status});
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
function renderBoard(data,quiet){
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
  if(!quiet)status.textContent=list.children.length?'이번 주 상위 20위':'아직 이번 주에 등록된 기록이 없어요.';
  lastBoard=data.entries.slice(0,20);
  try{window.dispatchEvent(new CustomEvent('bt2-board',{detail:{entries:lastBoard,week:data.week,closes:data.closes}}));}catch{}
}
async function refresh(quiet=false){
  const seq=++sequence;
  if(!quiet)status.textContent='주간 순위를 불러오는 중이에요…';
  try{const data=await request('board');if(seq===sequence&& !panel.hidden)renderBoard(data,quiet);}
  catch(error){if(!quiet&&seq===sequence&& !panel.hidden)status.textContent=error.message;}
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
// The game never waits longer than 2.6 seconds. It then returns false and a later answer goes to onLate, so a sleeping server does not cost the round.
async function begin(onLate){
  if(!player)return null;
  const until=Date.now()+HOLD_MS,owner=player;
  let late=false,timer=0;
  const asked=request('round',{player:owner},onLate?12000:2600).then(round=>{
    if(!uuid(round.round_id)||!Number.isSafeInteger(Number(round.seed))||Number(round.seed)<1)return null;
    return {round_id:round.round_id,seed:Number(round.seed),player:owner,until,...(late?{since:Date.now()}:{})};
  }).catch(()=>null).then(round=>{clearTimeout(timer);if(late)onLate(round);return round;});
  if(!onLate)return asked;
  return Promise.race([asked,new Promise(resolve=>{timer=setTimeout(()=>{late=true;resolve(false);},2600);})]);
}
function play(on){playing=on===true;if(nextButton)nextButton.disabled=playing;}
function points(entry){return scoreFormat.format(entry.score)+'점';}
function payload(entry){return {round_id:entry.round_id,trace:entry.trace,outcome:entry.outcome,end_ms:entry.end_ms,player:entry.player,rules_version:2};}
function drop(entry){held=held.filter(h=>h!==entry);}
function mine(){
  const now=Date.now();
  held=held.filter(h=>h.until>now);
  return held.filter(h=>h.owner===player).sort((a,b)=>b.score-a.score||b.floors-a.floors||b.until-a.until);
}
function hideWho(){whoBox.hidden=true;lowEntry=null;whoAnswer=null;}
function hideForm(){active=null;form.hidden=true;pickLine.hidden=true;}
function showPick(entry){
  const other=entry===latest?mine().find(h=>!h.low&&h.score>entry.score):held.includes(latest)&&latest.owner===entry.owner&&!latest.low?latest:null;
  pickText.textContent='등록할 점수 '+points(entry)+(entry===latest?'':' · 방금 판보다 높은 앞 판이에요');
  swapButton.hidden=!other;
  if(!swapButton.hidden)swapButton.textContent=(other===latest?'방금 판 ':'앞 판 ')+points(other)+'으로 바꾸기';
  swapButton.onclick=()=>{
    if(other===latest)entry.declined=true;else other.declined=false;
    void offer(other,++finishSeq);
  };
  pickLine.hidden=false;
}
// Ask the server about one held round. If it can no longer be used, move on to the next best one.
async function offer(entry,seq,note=''){
  hideWho();retryButton.hidden=true;
  if(!entry){hideForm();if(note)status.textContent=note;return;}
  status.textContent='이번 점수가 TOP 20에 드는지 확인하는 중이에요…';
  // A round that was attached late has to reach its full play time on the server clock first.
  const early=entry.since?entry.since+entry.end_ms-Date.now():0;
  if(early>0){await new Promise(resolve=>setTimeout(resolve,Math.min(early,12000)));if(seq!==finishSeq)return;}
  let result;
  try{result=await request('check',payload(entry),8000);}
  catch(error){
    if(seq!==finishSeq)return;
    hideForm();
    status.textContent=error.message+' 기기 최고 기록은 유지돼요.';
    retryButton.hidden=false;
    retryButton.onclick=()=>void offer(held.includes(entry)?entry:mine()[0],++finishSeq,'기록 시간이 지났어요. 한 판 더 플레이해 주세요.');
    return;
  }
  if(seq!==finishSeq)return;
  if(Number.isFinite(result.score))entry.score=result.score;
  if(result.eligible){
    // Whether this number already holds a record this week. Unknown counts as yes.
    if(entry.player===entry.owner)entry.recorded=!!result.nickname;
    active=entry;
    autoFilled=nickname||(entry.player===entry.owner&&result.nickname)||'';
    nameInput.value=autoFilled;
    attest.checked=!!(consentSaved&&autoFilled);
    form.hidden=false;
    updateSharedHint(autoFilled);
    showPick(entry);
    status.textContent=(note?note+' ':'')+points(entry)+' · 현재 '+result.rank+'위 후보예요. 실명·학번이 아닌 별명과 확인란을 확인해 등록하세요.';
    if(!playing)nameInput.focus({preventScroll:true});
    return;
  }
  const message=result.message||'이번 점수는 주간 순위에 등록되지 않았어요.';
  if(result.reason==='personal'&&entry.player===entry.owner){
    // Lower than this nickname's own record. A different student may still have played the last round.
    held=held.filter(h=>h.owner!==player||h===latest||h.score>entry.score);
    hideForm();
    status.textContent=message;
    if(held.includes(latest)&&latest.owner===player&&nickname){
      lowEntry=latest;latest.low=true;
      whoText.textContent='「'+nickname+'」의 이번 주 기록이 더 높아요. 다른 친구가 한 판이면 그 친구 별명으로 올릴 수 있어요.';
      otherButton.textContent='다른 친구가 했어요';
      sameButton.hidden=true;whoBox.hidden=false;
    }
    return;
  }
  if(result.reason==='rank')held=held.filter(h=>h.owner!==entry.owner||h.score>entry.score);
  drop(entry);
  await offer(mine()[0],seq,message);
}
async function finish(round,trace,endMs,outcome){
  play(false);
  if(!round){displayMessage('이번 판은 순위 서버에 연결되지 않아 기기에만 저장됐어요. 다시 시작하면 순위 연결을 재시도해요.');return;}
  latest={round_id:round.round_id,trace,outcome,end_ms:endMs,player:round.player,owner:round.player,
    score:Number(round.score)||0,floors:Number(round.floors)||0,until:round.until||Date.now()+HOLD_MS,recorded:true,declined:false,since:round.since||0};
  held.push(latest);
  const seq=++finishSeq;
  showPanel(true);
  void refresh(true);
  // The highest round still waiting goes first, so skipping one registration never loses it.
  await offer(mine().find(h=>!h.declined)||latest,seq);
  if(!playing&&seq===finishSeq)panel.scrollIntoView({block:'nearest',behavior:'smooth'});
}
// Which participant number a nickname belongs to. null: the student has to say who they are. undefined: no new number can be made.
function numberFor(entry,name){
  if(!entry.low&&name===nickname)return entry.owner;
  const known=others.find(o=>o.nickname===name);
  if(known)return known.player;
  if(!entry.low){
    if(!entry.recorded)return entry.owner;
    if(!whoAnswer||whoAnswer.name!==name)return null;
    if(whoAnswer.same)return entry.owner;
  }
  if(!freshIds.has(name)){const id=newId();if(!id)return undefined;freshIds.set(name,id);}
  return freshIds.get(name);
}
async function register(){
  if(!active||submitButton.disabled)return;
  if(!attest.checked){status.textContent='실명·학번이 아닌 별명을 사용했는지 확인해 주세요.';attest.focus();return;}
  const checked=validNickname(nameInput.value);
  if(!checked.ok){status.textContent=checked.message;nameInput.focus();return;}
  const name=checked.value,entry=active;
  if(entry.low&&name===nickname){status.textContent='「'+name+'」의 이번 주 기록이 더 높아요. 다른 별명을 적어 주세요.';nameInput.focus();return;}
  const target=numberFor(entry,name);
  if(target===undefined){status.textContent='이 브라우저에서는 새 별명을 따로 등록할 수 없어요.';return;}
  if(target===null){
    whoText.textContent='이 기기에는 「'+nickname+'」의 이번 주 기록이 있어요. 「'+name+'」 별명은 누가 쓰나요?'+(entry!==latest&&held.includes(latest)&&latest.owner===entry.owner?' 다른 친구면 방금 판 '+points(latest)+'이 올라가요.':'');
    otherButton.textContent='다른 친구예요';sameButton.hidden=false;whoBox.hidden=false;
    status.textContent='누구 별명인지 골라 주세요. 다른 친구를 고르면 「'+nickname+'」 기록은 그대로 남아요.';
    if(!playing)otherButton.focus({preventScroll:true});
    return;
  }
  // Another student takes over only the round that has just finished, not the earlier ones.
  const seq=++finishSeq;
  const round=target!==entry.owner&&held.includes(latest)&&latest.owner===entry.owner?latest:entry;
  submitButton.disabled=true;
  whoBox.hidden=true;
  status.textContent='기록을 확인하고 있어요…';
  try{
    if(round.player!==target){
      let moved;
      try{moved=await request('claim',{player:round.player,new_player:target,round_id:round.round_id},8000);}
      catch(error){
        if(error.status!==400)throw error;
        // The server cannot hand a round over yet: keep the earlier record and start fresh from the next round.
        const before=nickname;
        if(seq===finishSeq){hideForm();hideWho();}
        switchTo(target,name,true);
        status.textContent='이번 판은 「'+(before||'앞 친구')+'」 별명으로 시작해서 올리지 못했어요. 그 기록은 그대로 있고, 다음 판부터 「'+name+'」 별명으로 올릴 수 있어요.';
        return;
      }
      if(!moved.claimed){drop(round);if(seq===finishSeq)await offer(mine()[0],seq,moved.message||'이번 판 기록을 확인할 수 없어요.');return;}
      round.player=target;
    }
    const saved=await request('score',{...payload(round),nickname:name},8000);
    if(saved.saved){
      held=held.filter(h=>h!==round&&(target!==round.owner||h.owner!==round.owner||(h.score>round.score&&!h.declined)));
      if(seq===finishSeq){hideForm();hideWho();autoFilled='';if(shared)shared.hidden=true;}
      switchTo(target,name,true);
      await refresh(true);
      if(seq===finishSeq)status.textContent=points(round)+' · '+(saved.message||'이번 주 주간 순위판에 기록을 올렸어요.');
    }else if(['used','round','expired','week','score','personal','rank'].includes(saved.reason)){
      drop(round);
      if(target!==player&&['personal','rank'].includes(saved.reason))switchTo(target,name,true);
      if(seq===finishSeq)await offer(mine()[0],seq,saved.message||'기록을 등록하지 못했어요.');
    }else status.textContent=saved.message||'기록을 등록하지 못했어요.';
  }catch(error){if(seq===finishSeq)status.textContent=error.message;}
  finally{submitButton.disabled=false;}
}
form.addEventListener('submit',event=>{event.preventDefault();void register();});
otherButton.addEventListener('click',()=>{
  if(lowEntry){
    const entry=lowEntry;
    active=entry;autoFilled='';nameInput.value='';attest.checked=false;form.hidden=false;whoBox.hidden=true;
    updateSharedHint('');showPick(entry);swapButton.hidden=true;
    status.textContent='친구 별명을 적어 등록해 주세요. 「'+nickname+'」 기록은 그대로 남아요.';
    nameInput.focus({preventScroll:true});
    return;
  }
  const checked=validNickname(nameInput.value);
  if(checked.ok){whoAnswer={name:checked.value,same:false};void register();}
});
sameButton.addEventListener('click',()=>{
  const checked=validNickname(nameInput.value);
  if(checked.ok){whoAnswer={name:checked.value,same:true};void register();}
});
// "The next round is another student's": pick a new number before the round starts.
if(nextButton)nextButton.addEventListener('click',()=>{
  if(playing||submitButton.disabled)return;
  const id=newId(),before=nickname;
  if(!id)return;
  finishSeq++;hideForm();hideWho();retryButton.hidden=true;
  switchTo(id,'',false);
  displayMessage('이제 다른 친구 차례예요. 판이 끝나면 별명을 적어 순위에 올릴 수 있어요. 「'+before+'」 기록은 그대로 남아요.');
});
refreshButton.addEventListener('click',()=>void refresh());
toggle.addEventListener('click',()=>panel.hidden?open():showPanel(false));
if(new URLSearchParams(location.search).get('weekly')==='1'){
  open();
  requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}));
}
window.BT2WeeklyRank={begin,finish,open,board,toggle:()=>panel.hidden?open():showPanel(false),note:displayMessage,play};
showNext();
})();
