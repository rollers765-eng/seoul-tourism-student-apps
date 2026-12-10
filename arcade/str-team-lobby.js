;(() => {
 const box=document.getElementById('arcadeStrTeams');if(!box)return;
 const list=box.querySelector('ol'),status=box.querySelector('[role=status]'),lobby=document.getElementById('lobby');
 const schools=['카페경영과','관광서비스과','외식조리과'];
 const courses=['yard-v8c','hill-v8c','pass-v8c'];
 function standings(rows){
  const teams=new Map(schools.map(name=>[name,{name,points:0,total:0,count:0}]));
  for(const course of courses){
   const seen=new Set();
   for(const r of rows.filter(r=>r&&r.course===course&&teams.has(r.team)&&Number.isSafeInteger(r.ms)&&r.ms>0&&[1,2,3].includes(r.course_position)).sort((a,b)=>a.course_position-b.course_position)){
    if(seen.has(r.team))continue;seen.add(r.team);
    const t=teams.get(r.team);t.points+=4-r.course_position;t.total+=r.ms;t.count++;
   }
  }
  const time=t=>t.count===3?t.total:Infinity;
  const order=(a,b)=>b.points-a.points||(time(a)===time(b)?0:time(a)-time(b));
  const ranked=[...teams.values()].filter(t=>t.points).sort(order);
  let rank=0;
  return ranked.map((t,i)=>{if(!i||order(t,ranked[i-1]))rank=i+1;return {...t,rank};});
 }
 function paint(rows){
  const ranked=standings(rows),parts=[];
  for(const t of ranked){
   const li=document.createElement('li'),medal=document.createElement('span'),label=document.createElement('b'),score=document.createElement('small');
   medal.textContent=['','🥇','🥈','🥉'][t.rank];medal.setAttribute('aria-hidden','true');
   const tied=ranked.filter(x=>x.rank===t.rank).length>1;
   label.textContent=(tied?'공동 ':'')+t.rank+'위 · '+t.name;
   score.textContent=t.points+'점';
   li.append(medal,label,score);parts.push(li);
  }
  for(const name of schools.filter(n=>!ranked.some(x=>x.name===n))){
   const li=document.createElement('li'),medal=document.createElement('span'),label=document.createElement('b'),score=document.createElement('small');
   medal.textContent='·';medal.setAttribute('aria-hidden','true');
   label.textContent=name;score.textContent='기록 대기';li.className='is-awaiting';
   li.append(medal,label,score);parts.push(li);
  }
  list.replaceChildren(...parts);status.textContent=ranked.length?'세 코스 누적 점수':'학과 공개 기록이 아직 없어요.';
 }
 let pending=false,last=0,loaded=false;
 async function refresh(force=false){
  if(pending||document.hidden||lobby?.hidden||(!force&&Date.now()-last<18000))return;
  pending=true;last=Date.now();
  const controller=new AbortController(),stop=setTimeout(()=>controller.abort(),6000);
  try{
   // Read the same Supabase standings RPC the game itself uses (str_rank_v3_teams);
   // the legacy str6 API below holds older data and disagreed with the game.
   const key='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRzdGpyZXViYXJta2xja2poZWx2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMzk5NjMsImV4cCI6MjEwOTcxNTk2M30.tm-tMip7NkXPCJ7JZ9D95CkOjTGgtT75UaR9zZ53pKw';
   let j=null;
   try{
    const r=await fetch('https://tstjreubarmklckjhelv.supabase.co/rest/v1/rpc/str_rank_v3_teams',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:'{}',cache:'no-store',credentials:'omit',signal:controller.signal});
    if(r.ok)j=await r.json();
   }catch{}
   if(!j||!Array.isArray(j.best)){
    const r=await fetch('https://seogwang-arcade-preview.rollers765.chatgpt.site/api/str6/teams',{cache:'no-store',credentials:'omit',signal:controller.signal});
    if(!r.ok)throw Error();j=await r.json();
   }
   if(!Array.isArray(j.best))throw Error();
   paint(j.best);loaded=true;
  }catch{status.textContent=loaded?'직전 확인 순위 · 갱신 대기':'순위를 불러오지 못했어요.';}
  finally{clearTimeout(stop);pending=false;}
 }
 void refresh(true);
 window.addEventListener('pageshow',()=>void refresh(true));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh(true);});
 setInterval(()=>void refresh(),45000);
})();
