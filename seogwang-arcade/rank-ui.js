const RANK=(()=>{
 const $=id=>document.getElementById(id), disk='seogwang.arcade.rank.v1';
 let player=null, nick='', canStore=true, weekTimer=0, loading=0, onPlay=null;
 const f=$('rankForm'), input=$('rankName'), btn=f.querySelector('button'), message=$('rankMessage');
 try { const old=JSON.parse(localStorage.getItem(disk)||'{}');player=old.player||crypto.randomUUID();nick=old.nick||'';localStorage.setItem(disk,JSON.stringify({player,nick}));input.value=nick; }
 catch {canStore=false;btn.disabled=true;message.textContent='기록 저장이 꺼진 브라우저에서는 연습만 할 수 있어요.';}
 const pretty=n=>Number(n).toLocaleString('ko-KR');
 async function api(path,data){
  const req={headers:{'Accept':'application/json'}};if(player)req.headers['X-Arcade-Player']=player;
  if(data){req.method='POST';req.headers['Content-Type']='application/json';req.body=JSON.stringify({player,...data});}
  const res=await fetch('/api/'+path,req); const b=await res.json();
  if(!res.ok)throw Object.assign(new Error(b.error||'랭킹에 연결하지 못했어요.'),{nickname:b.nickname});
  return b;
 }
 function el(tag,text,cls){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==null)node.textContent=text;return node;}
 function render(data){
  const start=data.week.split('-').slice(1).map(Number).join('/');
  const close=Date.parse(data.closes);const endParts=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric'}).formatToParts(new Date(close-1));
  const end=['month','day'].map(k=>endParts.find(p=>p.type===k).value).join('/');
  $('rankPeriod').textContent=start+' ~ '+end+' · 한국시간 월요일 0시 새 순위';
  clearTimeout(weekTimer);weekTimer=setTimeout(refresh,Math.max(500,close-Date.now()+700));
  const podium=$('rankPodium'), others=$('rankOthers');podium.replaceChildren();others.replaceChildren();
  const medals=[['🥇','금','gold'],['🥈','은','silver'],['🥉','동','bronze']];
  medals.forEach(([emoji,metal,cls],i)=>{
   const row=data.entries[i];const m=el('li',null,cls);
   m.append(el('span',emoji+' '+metal,'medal'),el('b',row?row.nickname:'빈자리'),el('span',row?pretty(row.score)+'점':'—','points'));podium.append(m);
  });
  data.entries.slice(3).forEach((r,i)=>{const li=el('li',null);li.append(el('b',(i+4)+'위'),el('span',r.nickname),el('span',pretty(r.score)+'점','points'));others.append(li);});
  $('rankEmpty').hidden=data.entries.length>0;
  const mine=$('rankMine');mine.hidden=!data.mine;
  if(data.mine)mine.textContent='내 순위 '+data.mine.rank+'위 · '+data.mine.nickname+' · '+pretty(data.mine.score)+'점';
 }
 async function refresh(){
  const seq=++loading;
  try{const data=await api('rank');if(seq===loading){render(data);if(canStore&&message.dataset.error==='1'){message.textContent='';delete message.dataset.error;}}}
  catch {if(seq===loading){message.textContent='랭킹을 불러오지 못했어요. 새로고침으로 다시 시도해 주세요.';message.dataset.error='1';}}
 }
 f.addEventListener('submit',async e=>{
  e.preventDefault();if(!canStore||btn.disabled)return;
  const raw=input.value.trim();
  if(!/^[가-힣A-Za-z0-9_-]{2,12}$/.test(raw)||!/[가-힣A-Za-z]/.test(raw)){message.textContent='한글 또는 영문을 포함한 2~12자 별명을 적어 주세요.';input.focus();return;}
  btn.disabled=true;message.textContent='도전 기록 준비 중…';
  try{
   const round=await api('round',{nick:raw});nick=round.nickname;input.value=nick;try{localStorage.setItem(disk,JSON.stringify({player,nick}));}catch{}
   message.textContent='';onPlay?.(round);
  }catch(err){message.textContent=err.message;if(err.nickname)input.value=err.nickname;input.focus();}
  finally{btn.disabled=false;}
 });
 $('rankRefresh').addEventListener('click',refresh);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!$('lobby').hidden)refresh();});
 const closeControl=el('button','순위 보러 가기','ghost');closeControl.type='button';
 closeControl.addEventListener('click',()=>{$('back').click();$('rankBoard').scrollIntoView({block:'start'});});
 async function submit(round,trace,end,cause){
  const st=$('roundRankStatus');st.textContent='이번 주 순위에 기록을 올리는 중…';
  try{const res=await api('score',{token:round.token,trace,end,cause});if(!st.isConnected||$('game').hidden||st.dataset.token!==round.token)return;
   st.textContent=res.saved?'이번 주 랭킹에 기록을 올렸어요.':res.score?'기존 최고 기록이 더 높아 유지했어요.':'한 층 이상 쌓아야 순위에 기록돼요.';
   st.append(' ',closeControl);refresh();
  }catch(err){if(!$('game').hidden&&st.dataset.token===round.token)st.textContent=err.message+' 기기 기록은 유지돼요.';}
 }
 return {refresh,submit,onPlay:f=>{onPlay=f;}};
})();
