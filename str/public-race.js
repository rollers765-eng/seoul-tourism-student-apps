const PublicRace=(()=>{
 const api='https://seogwang-arcade-preview.rollers765.chatgpt.site/api/str6/';
 const profileKey='str-rank-profile-v1',playerKey='str6-participant';
 const teamOptions=['카페경영과','관광서비스과','외식조리과'];
 const get=id=>document.getElementById(id);
 let snapshotSeq=0,profileControlsReady=false,sessionOnly=false;
 // A5 — localStorage가 막힌 기기(시크릿·인앱)에서는 sessionStorage로 한 번 더 시도하고,
 // 그래도 안 되면 배너로 "별명 다시 입력"을 안내한다.
 const store={
  read(key){
   try{const v=localStorage.getItem(key);if(v!==null)return v;}catch{}
   try{return sessionStorage.getItem(key);}catch{return null;}
  },
  write(key,value){
   try{localStorage.setItem(key,value);return true;}catch{}
   try{sessionStorage.setItem(key,value);return 'session';}catch{return false;}
  },
  remove(key){try{localStorage.removeItem(key);}catch{}try{sessionStorage.removeItem(key);}catch{}}
 };
 function newDevice(){
  try{if(typeof crypto.randomUUID==='function')return crypto.randomUUID();}catch{}
  const a=crypto.getRandomValues(new Uint8Array(16));a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;
  const s=Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
  return [s.slice(0,8),s.slice(8,12),s.slice(12,16),s.slice(16,20),s.slice(20)].join('-');
 }
 const validId=s=>/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s||'');
 let savedPlayer='';try{savedPlayer=store.read(playerKey)||'';}catch{}
 const player=validId(savedPlayer)?savedPlayer:newDevice();
 const playerWrite=store.write(playerKey,player);
 let persistent=playerWrite!==false;      // 프로필을 저장할 수 있는가(세션 저장 포함)
 const localBlocked=playerWrite!==true;   // localStorage 자체가 막혔는가 → 배너 안내
 function validateProfile(nickname,team){
  const name=String(nickname??'').normalize('NFKC').trim();
  if(!/^[가-힣A-Za-z0-9][가-힣A-Za-z0-9_-]{1,11}$/.test(name)||!/[가-힣A-Za-z]/.test(name)||!teamOptions.includes(team))return null;
  if(/시발|씨발|ㅅㅂ|씹|병신|새끼|좆|개새|지랄|꺼져|fuck|shit|bitch|dick|kkk|asshole|admin|관리자/i.test(name))return null;
  return {nickname:name,team};
 }
 let profile=null;
 try{const p=JSON.parse(store.read(profileKey)||'null');if(p?.enabled===true&&persistent)profile=validateProfile(p.nickname,p.team);}catch{}
 function setBadge(){
  const el=get('strRegisterBadge');if(!el)return;
  const on=!!profile;
  el.textContent=on?'공개 등록 켜짐':(persistent?'공개 등록 꺼짐':'자동 등록 꺼짐 · 저장 차단');
  el.dataset.on=on?'1':'0';
 }
 function storageBanner(){const el=get('strStorageBanner');if(el)el.hidden=!localBlocked;}
 function profileSave(input,team,status){
  const p=validateProfile(input.value,team.value);
  if(!p){status.textContent='실명·학번 대신 한글·영문·숫자 2~12자의 별명을 쓰고 학과를 선택해 주세요.';return null;}
  const saved=store.write(profileKey,JSON.stringify({...p,enabled:true}));
  if(saved===false){status.textContent='이 브라우저에 저장하지 못해 다음 경기 자동 등록은 꺼져 있어요.';setBadge();return {...p,temporary:true};}
  if(saved==='session')sessionOnly=true;
  profile=p;setBadge();storageBanner();
  status.textContent='자동 등록 켜짐 · '+p.nickname+(saved==='session'?' (이 탭에서만 유지)':'');return p;
 }
 function entryTeam(team){
  const label=get('strProfileTeam');if(label)label.textContent=team;
 }
 function bindProfile(){
  const f=get('strProfile');if(!f||profileControlsReady)return;profileControlsReady=true;
  const nick=f.elements.namedItem('nickname'),status=get('strProfileStatus');
  entryTeam(teamOptions[ui.team]);nick.value=profile?.nickname??'';
  setBadge();storageBanner();paintPitSummary();
  if(profile)status.textContent='자동 등록 켜짐 · '+profile.nickname;
  f.onsubmit=e=>{e.preventDefault();const p=profileSave(nick,{value:teamOptions[ui.team]},status);if(p&&!p.temporary)get('strProfileOff').hidden=false;};
  get('strProfileOff').hidden=!profile;
  get('strProfileOff').onclick=()=>{
   store.remove(profileKey);profile=null;nick.value='';status.textContent='자동 등록 꺼짐 · 기존 공개 기록은 유지돼요.';get('strProfileOff').hidden=true;setBadge();
  };
 }
 async function fetchJSON(url,options={},wait=8000){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),wait);
  try{
   const res=await fetch(url,{...options,cache:'no-store',credentials:'omit',signal:ctl.signal});
   const data=await res.json().catch(()=>({}));
   if(!res.ok)throw Object.assign(Error(data.error||String(res.status)),{status:res.status,code:data.code});
   return data;
  }finally{clearTimeout(timer);}
 }
 const snapshotURL='https://tstjreubarmklckjhelv.supabase.co/rest/v1/rpc/str_lap_public_snapshot_v1';
 const snapshotKey='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRzdGpyZXViYXJta2xja2poZWx2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMzk5NjMsImV4cCI6MjEwOTcxNTk2M30.tm-tMip7NkXPCJ7JZ9D95CkOjTGgtT75UaR9zZ53pKw';
 const transientStatus=new Set([408,425,429,500,502,503,504]);
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const transientError=e=>transientStatus.has(e?.status)||e?.name==='AbortError'||e instanceof TypeError;
 // v3 writes are safe to retry: the server keys runs by (player, run), gates by
 // the accumulated split list, and returns the committed submit result on replay.
 async function retryTransient(run,attempts=3){
  for(let i=0;;i++){
   try{return await run();}
   catch(e){if(!transientError(e)||i>=attempts-1)throw e;await pause(250*(i+1));}
  }
 }
 const origin=new URL(snapshotURL).origin;
 let v3=false;
 const rpc=(name,body={})=>retryTransient(()=>fetchJSON(origin+'/rest/v1/rpc/str_rank_v3_'+name,{method:'POST',headers:{apikey:snapshotKey,'Content-Type':'application/json'},body:JSON.stringify(body)}));
 let probe,seenHistory=false;try{seenHistory=localStorage.getItem('str-history-ready-v3')==='1';}catch{}
 const detect=()=>probe??=(rpc('snapshot',{p_player:player}).then(data=>{
  v3=!!data?.['yard-v8c'];if(v3){seenHistory=true;try{localStorage.setItem('str-history-ready-v3','1');}catch{}}
  if(!v3)probe=null;return v3;
 },error=>{probe=null;if(!seenHistory&&error?.status===404)return false;throw error;}));
 const edge=(action,run,p)=>retryTransient(()=>fetchJSON(origin+'/functions/v1/str-rank-v3',{method:'POST',headers:{apikey:snapshotKey,Authorization:'Bearer '+snapshotKey,'Content-Type':'application/json'},body:JSON.stringify({action,player,run,...p})},10000));
 const loadSnapshot=async()=>await detect()?rpc('snapshot',{p_player:player}):retryTransient(()=>fetchJSON(snapshotURL,{method:'POST',headers:{apikey:snapshotKey,'Content-Type':'application/json'},body:JSON.stringify({p_player:player})}));
 const fmtMs=n=>(n/1000).toFixed(2)+'초';
 function rankText(li,prefix,e,suffix=''){
  li.textContent=prefix+e.nickname+' · '+fmtMs(e.ms);
  if(['C','S','T'].includes(e.mode)){const box=document.createElement('span');box.className='strModeTag';box.textContent=e.mode;box.title={C:'커리어',S:'싱글 레이스',T:'혼자달리기'}[e.mode];box.setAttribute('aria-label',box.title);li.append(' ',box);}
  li.append(' · '+(e.team||'학과 미등록')+suffix);
 }
 function renderSnapshots(data){
  const host=get('strCourseRecords'),status=get('strCourseStatus');if(!host||!data)return;
  const by=[...teamCourses],rows=[];
  for(const [i,[key,name]] of by.entries()){
   const local=ui.save.bests[key.replace('-v8c','-campus8c')],d=data[key],own=d?.own,top=Array.isArray(d?.entries)?d.entries:[];
   const card=document.createElement('section'),title=document.createElement('h3'),list=document.createElement('ol'),self=document.createElement('p');
   title.textContent=['초급','중급','고급'][i]+' · '+name;
   for(let j=0;j<3;j++){const li=document.createElement('li'),e=top[j];if(e)rankText(li,(j+1)+'위 ',e);else li.textContent=(j+1)+'위 —'; list.append(li);}
   const leader=top[0],base=own?'내 공개 최고 '+fmtMs(own.ms)+' · 전체 '+own.rank+'위':local?'내 기기 최고 '+fmtMs(local*1000)+' · 공개 기록 없음':'내 기록 없음';
   const ms=own?.ms??(local?Math.round(local*1000):null);
   const gap=leader&&ms!==null?(own?.rank===1?' · 현재 1위!':ms>leader.ms?' · 1위까지 '+fmtMs(ms-leader.ms)+' 단축':ms===leader.ms?' · 1위와 같은 랩타임':' · 1위보다 빠름 · 공개 기록 미반영'):'';
   self.textContent=base+gap;card.append(title,list,self);rows.push(card);
  }
  host.replaceChildren(...rows);status.textContent=v3?'코스별 누적 랩타임 · 같은 사람이 여러 번 표시될 수 있어요 · C 커리어 / S 싱글 / T 혼자달리기':'별명·학과·기기별 최고 랩 기준';
  summary.yard=data['yard-v8c']?.entries?.[0]?.ms??null;paintPitSummary();
 }
 // B4 — 차고 상단에 학과 1위·본관 1위·내 최고를 한 줄로 보여 준다.
 const summary={team:'',yard:null};
 function paintPitSummary(){
  const host=get('pitSummary');if(!host)return;
  let local=null;try{local=ui.save.bests['yard-campus8c']??null;}catch{}
  const parts=[];
  parts.push(summary.team?'학과 1위 '+summary.team:'학과 순위 확인 중');
  parts.push(Number.isSafeInteger(summary.yard)?'본관 1위 '+fmtMs(summary.yard):'본관 1위 확인 중');
  parts.push(local?'내 최고 '+local.toFixed(2)+'초':'내 본관 기록 없음');
  host.textContent=parts.join('  ·  ');
 }
 // B3·U2 — 결과 카드 3줄: 1위까지 · 다음 메달까지 · 내 순위.
 const COURSE_NAMES=['본관 마당','후문 언덕길','능선 연결로'];
 const courseIndex=course=>['yard','hill','pass'].indexOf(String(course||'').split('-')[0]);
 function renderGoals(s){
  const host=get('goalLines');if(!host)return;
  const ms=s.bestLapMs;if(!Number.isSafeInteger(ms)){host.hidden=true;return;}
  const d=s.snapshot?.[s.course],leader=d?.entries?.[0],own=d?.own,lines=[];
  if(Number.isSafeInteger(leader?.ms)){
   if(own?.rank===1)lines.push('코스 1위 기록이에요!');
   else if(ms<=leader.ms)lines.push('코스 1위와 같은 랩타임이에요');
   else lines.push('1위까지 <b>−'+((ms-leader.ms)/1000).toFixed(2)+'초</b>'+(own?'':' (기록 올리면 반영)'));
  }
  const targets=typeof medalTargets!=='undefined'?medalTargets[courseIndex(s.course)]:null;
  if(Array.isArray(targets)){
   const names=['골드','실버','브론즈'];
   if(ms<=targets[0]*1000)lines.push('골드 메달 기록!');
   else{
    const idx=targets.findIndex(t=>ms<=t*1000);
    if(idx>0)lines.push(names[idx]+'까지 <b>−'+((ms-targets[idx]*1000)/1000).toFixed(2)+'초</b>');
    else lines.push('브론즈까지 <b>−'+((ms-targets[targets.length-1]*1000)/1000).toFixed(2)+'초</b>');
   }
  }
  if(Number.isSafeInteger(own?.rank))lines.push('내 공개 순위 <b>'+own.rank+'위</b>');
  else lines.push(s.posted?'공개 순위 <b>반영 중</b>':'공개 순위는 기록을 올리면 표시돼요');
  host.innerHTML=lines.map(t=>'<span>'+t+'</span>').join('');host.hidden=false;
 }
 function challengeText(s){
  if(!Number.isSafeInteger(s.bestLapMs))return '';
  const name=COURSE_NAMES[courseIndex(s.course)]||'STR';
  const nick=(profile?.nickname||'').trim();
  return 'STR '+name+' '+(s.bestLapMs/1000).toFixed(2)+'초 · '+s.bestLapIndex+'번째 랩타임'+(nick?' · '+nick:'');
 }
 function bindChallengeCopy(){
  const btn=get('strChallengeCopy');if(!btn||btn.dataset.bound)return;btn.dataset.bound='1';
  btn.addEventListener('click',async()=>{
   const s=race,text=s?challengeText(s):'';if(!text)return;
   try{await navigator.clipboard.writeText(text);}catch{
    const area=document.createElement('textarea');area.value=text;area.setAttribute('readonly','');area.style.position='fixed';area.style.opacity='0';document.body.append(area);area.select();try{document.execCommand('copy');}catch{}area.remove();
   }
   btn.textContent='복사했어요 ✓';setTimeout(()=>{btn.textContent='도전장 복사';},1800);
  });
 }
 async function refreshCourses(){
  const seq=++snapshotSeq;
  try{const d=await loadSnapshot();if(seq===snapshotSeq)renderSnapshots(d);return seq===snapshotSeq?d:null;}
  catch{if(seq===snapshotSeq)get('strCourseStatus').textContent='공개 순위를 연결하지 못했어요. 순위 다시 불러오기를 눌러 주세요.';return null;}
 }

 let race=null,voice=null,party=null,voiceGeneration=0;
 const urls={greeting:'../asset-moa-village-2/greeting-eleven-v1.mp3',lead1:'sound/teacher-lead1.mp3',lead2:'sound/teacher-lead2.mp3',chase1:'sound/teacher-chase1.mp3',chase2:'sound/teacher-chase2.mp3',record:'sound/teacher-record.mp3'};
 const bank=new Map();
 function loadClip(key){
  const ctx=AudioFX.ctx;if(!ctx||!urls[key])return Promise.resolve(null);
  if(!bank.has(key))bank.set(key,fetch(urls[key]).then(res=>{if(!res.ok)throw Error(String(res.status));return res.arrayBuffer();}).then(bytes=>ctx.decodeAudioData(bytes)).catch(()=>{bank.delete(key);return null;}));
  return bank.get(key);
 }
 function preload(){Object.keys(urls).forEach(loadClip);}
 function stopVoice(){voiceGeneration++;PitAudio.clearSpeech();if(voice){try{voice.stop();}catch{}voice=null;}}
 const request=async(path,data)=>{
  if(!data&&await detect()){
   if(path==='teams')return rpc('teams');
   const params=new URLSearchParams(path.split('?')[1]),course=params.get('course');
   if(path.startsWith('board?')&&teamCourses.has(course))return rpc('board',{p_course:course,p_page:Number(params.get('page')||1)});
  }
  const call=()=>fetchJSON(api+path,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined},path==='submit'?10000:7500);
  // Legacy write idempotency is not verified; only its reads are retried.
  return data?call():retryTransient(call);};

 const teamMeta=new Map([
  ['카페경영과',{color:'#893a29',light:'#ffe2a7'}],
  ['관광서비스과',{color:'#294f7e',light:'#e1f4f0'}],
  ['외식조리과',{color:'#265b49',light:'#fff0b4'}]
 ]);
 const teamCourses=new Map([['yard-v8c','본관 마당'],['hill-v8c','후문 언덕길'],['pass-v8c','능선 연결로']]);
 function standings(best){
  const seats=new Map([...teamMeta].map(([team])=>[team,{team,points:0,totalMs:0,courses:0}]));
  const courseRanks=new Map();
  for(const [course] of teamCourses){
   const seen=new Set(),ranked=best.filter(x=>x?.course===course&&teamMeta.has(x.team)&&Number.isSafeInteger(x.ms)&&x.ms>0&&[1,2,3].includes(x.course_position))
    .sort((a,b)=>a.course_position-b.course_position);
   for(const r of ranked){if(seen.has(r.team))continue;seen.add(r.team);
    const team=seats.get(r.team);team.points+=4-r.course_position;team.totalMs+=r.ms;team.courses++;
    if(r.course_position===1&&!courseRanks.has(course))courseRanks.set(course,r);
   }
  }
  const total=t=>t.courses===teamCourses.size?t.totalMs:Infinity;
  const order=(a,b)=>b.points-a.points||(total(a)===total(b)?0:total(a)-total(b));
  const ordered=[...seats.values()].filter(s=>s.points).sort(order);
  let rank=0;
  return {league:ordered.map((t,i)=>{if(!i||order(t,ordered[i-1])!==0)rank=i+1;return {...t,rank};}),courseRanks};
 }
 let teamSeq=0,cached=false;
 async function teamBoard(){
  const id=++teamSeq,status=document.getElementById('strTeamStatus');
  const league=document.getElementById('strTeamOverall'),courses=document.getElementById('strTeamCourses');
  if(!status||!league||!courses)return;
  const make=(left,right)=>{const li=document.createElement('li'),span=document.createElement('span'),b=document.createElement('b');span.textContent=left;b.textContent=right;li.append(span,b);return li;};
  try {
   const data=await request('teams');if(id!==teamSeq)return;
   if(!Array.isArray(data.best))throw Error('Unexpected team data');
   const {league:teams,courseRanks}=standings(data.best),leaders=teams.filter(t=>t.rank===1);
   league.replaceChildren(...(teams.length?teams.map(t=>make((teams.filter(x=>x.rank===t.rank).length>1?'공동 ':'')+t.rank+'등 · '+t.team,t.points+'점')):[make('1등 도전!','학과 기록 대기')]));
   courses.replaceChildren(...[...teamCourses].map(([c,label])=>{const first=courseRanks.get(c);return make(label,first?first.team+' · '+(first.ms/1000).toFixed(2)+'초':'학과 기록 대기');}));
   document.querySelectorAll('[data-str-flag]').forEach(flag=>{
    const entry=leaders.length===1?teamMeta.get(leaders[0].team):null;
    const label=entry?'학과 종합 · 🏆 1등! '+leaders[0].team:leaders.length?'🏆 공동 1등!':'🏆 1등 도전!';
    if(flag.textContent!==label)flag.textContent=label;
    flag.style.setProperty('--flag',entry?.color||'#243751');
    flag.style.setProperty('--flag-ink',entry?.light||'#fff0ba');
   });
   status.textContent=teams.length?'코스별 학과 최고 랩 기준 · 3점 / 2점 / 1점':'학과가 담긴 공개 기록이 아직 없어요.';
   summary.team=leaders.length===1?leaders[0].team:(leaders.length?'공동 1위':' ');paintPitSummary();
   cached=true;
  }catch{if(id===teamSeq)status.textContent=cached?'최신 순위를 불러오지 못했어요.':'학과 순위를 불러오지 못했어요.';}
 }
 function silence(){stopVoice();if(party){cancelAnimationFrame(party.frame);party.canvas.remove();party=null;}}
 async function board(s){
  const list=document.getElementById('entries');list.replaceChildren();try{
   const {entries}=await request('board?course='+s.course);if(race!==s)return;
   list.replaceChildren(...Array.from({length:3},(_,i)=>{const node=document.createElement('li'),r=entries[i];if(r)rankText(node,'',r);else node.textContent='—';return node;}));
  }catch{if(race===s)list.textContent='순위 연결 대기';}
 }
 async function speak(s,file,priority=false){
  if(AudioFX.muted||document.hidden||(!priority&&s.time<s.nextVoice)||!AudioFX.ctx)return;
  s.nextVoice=s.time+5;stopVoice();const ticket=voiceGeneration;
  const buffer=await loadClip(file),ctx=AudioFX.ctx;
  if(!buffer||ticket!==voiceGeneration||race!==s||(!priority&&s.done)||AudioFX.muted||document.hidden)return;
  const node=ctx.createBufferSource(),gain=ctx.createGain();
  node.buffer=buffer;gain.gain.value=file==='record'?.80:file==='greeting'?.61:.64;
  node.connect(gain).connect(PitAudio.bus(ctx));voice=node;
  node.onended=()=>{node.disconnect();gain.disconnect();if(voice===node)voice=null;};
  s.nextVoice=Math.max(s.nextVoice,s.time+buffer.duration+.2);PitAudio.speech(buffer.duration+.12);node.start();
 }
 function celebrate(quiet=false){
  if(!AudioFX.muted&&AudioFX.ctx){const a=AudioFX.ctx,t=a.currentTime;
   [523,659,784,1047].forEach((n,i)=>{const osc=a.createOscillator(),g=a.createGain();osc.frequency.value=n;g.gain.setValueAtTime(0,t);g.gain.setValueAtTime(quiet?.009:.033,t+i*.11);g.gain.exponentialRampToValueAtTime(.001,t+i*.11+.23);osc.connect(g).connect(PitAudio.bus(a));osc.start(t+i*.11);osc.stop(t+i*.11+.24);});
   const buf=a.createBuffer(1,Math.floor(a.sampleRate*.80),a.sampleRate),samples=buf.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*(quiet?.009:.05)*Math.exp(-((i/a.sampleRate)% .094)*72)*(1-i/samples.length);
   const src=a.createBufferSource();src.buffer=buf;src.connect(PitAudio.bus(a));src.start(t+.22);
  }
  if(ui.save.gentle||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const c=document.createElement('canvas');c.id='celebrate';c.width=innerWidth;c.height=innerHeight;document.body.append(c);const g=c.getContext('2d'),begin=performance.now();party={canvas:c,frame:0};
  function draw(time){if(!party)return;const u=(time-begin)/1000;g.clearRect(0,0,c.width,c.height);for(let i=0;i<90;i++){g.fillStyle=['#ffd66e','#ff897c','#9de1c7','#b6baff'][i%4];if(i<54)g.fillRect((i*97+Math.sin(u+i)*12)%c.width,(i*31+u*(75+i))%(c.height+90)-50,5,3);else{const k=i%12,burst=((u+i%3*.4)%1.4),angle=k*Math.PI/6;g.fillRect(c.width*(.16+(i%3)*.33)+Math.cos(angle)*burst*43,c.height*.25+Math.sin(angle)*burst*43+burst*burst*10,3,3);}}if(u<2.3)party.frame=requestAnimationFrame(draw);else{c.remove();party=null;}}
  party.frame=requestAnimationFrame(draw);
 }
 function start(g){
  silence();const form=document.getElementById('claim');document.getElementById('claimStatus').hidden=true;form.hidden=true;form.reset();form.querySelector('[role=status]').textContent='';
  const s=race={course:g.track.id+"-v8c",gid:g.id,run:validId(g.id)?g.id:newDevice(),mode:({커리어:'C',혼자달리기:'T'})[g.mode]||'S',team:g.player.team[0],profile,splits:[],step:0,sent:0,time:0,nextVoice:4,stable:g.rank(),seenRank:g.rank(),since:0,leadLine:0,chaseLine:0,nextCheer:9,done:false};board(s);
  get('strResultBoard').hidden=true;get('strRetryPost').hidden=true;get('strResultRank').textContent='공개 순위 반영 중…';
  s.weather=g.track.weather;s.chain=sync(s);
 }
 // 끊겼다 이어져도 기록을 잃지 않도록, 서버가 확인한 구간(s.sent) 다음부터 차례로 다시 보낸다.
 // 잠깐의 연결 문제는 s.late에 남겨 다음 구간이나 완주 때 이어 보내고, 서버가 거절한 것만 s.failed로 끝낸다.
 const clockNow=()=>performance.now();
 async function open(s){
  const available=await detect();s.history=available;
  if(available){
   const r=await edge('start',s.run,{course:s.course,weather:s.weather,team:s.team,mode:s.mode});
   if(!r.started)throw Error('start');
  }else if(s.mode==='T')s.localOnly=true;
  else{
   try{
    const r=await request('start',{course:s.course,weather:s.weather,player});
    if(!validId(r.token))throw Error('start');s.token=r.token;
   }catch(e){s.failed={step:'시작',status:e.status};throw e;}
  }
  s.openedAt=clockNow();
 }
 async function sync(s,final=false){
  if(s.failed||s.localOnly)return;
  let step='시작';
  try{
   if(s.openedAt===undefined)await open(s);
   if(!s.history)return;
   while(s.sent<s.splits.length){
    const n=s.sent+1;step=n+'/12 구간';
    // 서버는 시작 신호를 받은 때부터 시간을 잰다. 시작이 늦게 닿았으면 그만큼 기다렸다 보낸다.
    const early=s.splits[n-1]-1000-(clockNow()-s.openedAt);
    if(early>0){
     if(!final)return;
     if(early>30000){s.failed={step:'시작'};return;}
     await pause(early);if(race!==s)return;
    }
    await edge('gate',s.run,{splits:s.splits.slice(0,n)});s.sent=n;
   }
   s.late=null;
   if(s.sent===12){s.proof=true;s.verifiedMs=Math.min(s.splits[3],s.splits[7]-s.splits[3],s.splits[11]-s.splits[7]);}
  }catch(e){
   if(s.failed)return;
   const problem={step,status:e.status};
   if(transientError(e))s.late=problem;else s.failed=problem;
  }
 }
 function tick(g){const s=race;if(!s||s.gid!==g.id||s.done)return;const p=g.player;s.time=g.elapsed;
  const step=Math.min(12,Math.max(p.laps.length*4,Math.floor(p.d/g.track.length*4)));
  while(s.step<step){const n=++s.step,ms=Math.round((n%4===0?(p.laps[n/4-1]??p.clock):p.clock)*1000);s.splits.push(ms);s.chain=s.chain.then(async()=>{if(s.failed||s.localOnly)return;
   if(s.history!==false)await sync(s);
   else{const answer=await request('gate',{token:s.token,step:n,ms});if(answer.eligible){s.proof=answer.proof;s.verifiedMs=answer.best;}}
  }).catch(e=>{s.failed={step:n+'/12 구간',status:e.status};});}
  const rank=g.rank();if(rank!==s.seenRank){s.seenRank=rank;s.since=g.elapsed;}
  if(g.mode!=='혼자달리기'&&g.elapsed-s.since>.9&&rank!==s.stable){if(rank<s.stable&&g.elapsed>5)speak(s,'greeting');s.stable=rank;}
  if(g.mode!=='혼자달리기'&&!AudioFX.muted&&!document.hidden&&g.elapsed>=s.nextCheer&&s.time>=s.nextVoice&&g.elapsed-s.since>.9){
   const line=rank===1?'lead'+(1+s.leadLine++%2):'chase'+(1+s.chaseLine++%2);
   s.nextCheer=g.elapsed+12;speak(s,line);
  }
 }
 function renderResultRank(s,data){
  if(race!==s||s.game.phase!=='done'||!data)return;
  const d=data[s.course],text=get('strResultRank'),list=get('strResultEntries');
  if(!d||!Array.isArray(d.entries))return;
  const pending=s.posted&&s.history&&Number.isSafeInteger(s.verifiedMs)&&(!Number.isSafeInteger(d.own?.ms)||d.own.ms>s.verifiedMs);
  s.snapshot=pending?{...data,[s.course]:{...d,own:null}}:data;
  const own=s.snapshot[s.course].own;
  if(!own)text.textContent=s.posted?'공개 순위 반영 중이에요… (잠시 뒤 차고에서 확인)':'이 기기에 등록된 공개 기록은 아직 없어요.';
  else if(s.saved)text.textContent=(s.history?'내 공개 최고 · 코스 전체 ':'새 공개 기록 · 코스 전체 ')+own.rank+'위 · '+fmtMs(own.ms);
  else text.textContent='내 공개 최고 · 코스 전체 '+own.rank+'위 · '+fmtMs(own.ms);
  list.replaceChildren(...d.entries.map((entry,i)=>{
   const li=document.createElement('li');rankText(li,(i+1)+'위 ',entry);return li;
  }));
  get('strResultBoard').hidden=false;
  renderGoals(s);
 }
 function failMsg(s){
  if(s.failed?.status===429)return '기록 서버에 요청이 몰렸어요. 잠시 뒤 다시 출발해 주세요.';
  if(s.failed?.status===409)return '이번 주행 확인이 만료됐거나 구간 기록이 일치하지 않아요(409). 새 레이스로 다시 출발하면 기록을 올릴 수 있어요.';
  if(s.late)return '연결이 끊겨 아직 공개 순위에 올리지 못했어요 ('+s.late.step+'). 연결을 확인하고 다시 눌러 주세요.';
  return '기록 서버에 연결하지 못했어요'+(s.failed?' ('+s.failed.step+')':'')+'. 이번 랩은 기기에만 저장됐어요.';
 }
 async function submitProfile(s,p){
  if(race!==s||s.submitting||s.posted||s.game.phase!=='done')return;
  const status=get('claimStatus'),retry=get('strRetryPost'),form=get('claim');
  s.submitting=true;retry.hidden=true;status.hidden=false;status.textContent='공개 랩타임 등록 중…';form.hidden=true;
  try{
   const r=s.history?await edge('submit',s.run,{nickname:p.nickname,splits:s.splits}):await request('submit',{token:s.token,proof:s.proof,nickname:p.nickname,team:s.team});
   if(!r.saved&&!r.kept)throw Error('저장 미확인');
   s.posted=true;s.saved=!!r.saved;
   if(s.history&&Number.isSafeInteger(r.best)&&r.best>0)s.verifiedMs=r.best;
   if(race!==s||s.game.phase!=='done')return;
   status.textContent=(s.history?'완주 랩 3개를 공개 순위에 추가했어요.':r.saved?'새 최고 랩을 공개 순위에 등록했어요.':'기존 공개 최고 랩을 유지했어요.')+(p.temporary?' 자동 등록 설정은 이 브라우저에 저장하지 못했어요.':'');
   get('oldBoard').value='-v8c';
   await Promise.allSettled([()=>board(s),()=>PitMenu.board(ui),()=>teamBoard(),()=>refreshCourses().then(data=>renderResultRank(s,data))].map(refresh=>Promise.resolve().then(refresh)));
  }catch(e){
   if(race!==s||s.game.phase!=='done')return;
   const data=await refreshCourses();renderResultRank(s,data);
   const own=data?.[s.course]?.own;
   if(!s.history&&e.status===409&&own&&Number.isSafeInteger(s.verifiedMs)&&own.ms<=s.verifiedMs){
    s.posted=true;status.textContent='이 코스의 공개 최고 랩이 저장된 것을 확인했어요.';
    await Promise.all([board(s),PitMenu.board(ui),teamBoard()]);
   }else if(e.status===400){
    status.textContent='별명이나 학과를 다시 확인해 주세요.';showClaim(s,p);
   }else if(e.status===409){
    status.textContent='이번 주행 확인이 만료됐거나 구간 기록이 일치하지 않아요(409). [새 레이스]를 눌러 다시 출발하면 기록을 올릴 수 있어요.';
    retry.hidden=false;retry.textContent='새 레이스 시작';retry.onclick=()=>{ui.course=routes.findIndex(r=>r.id===s.game.track.id);game.start();};
   }else{
    status.textContent='공개 순위에 등록하지 못했어요. 연결을 확인하고 다시 눌러 주세요.';
    retry.hidden=false;retry.textContent='공개 등록 다시 시도';retry.onclick=()=>submitProfile(s,p);
   }
  }finally{s.submitting=false;}
 }
 function showClaim(s,p=s.profile){
  const form=get('claim'),input=form.elements.namedItem('nickname'),msg=form.querySelector('[role=status]');
  form.hidden=false;input.value=p?.nickname??'';get('claimTeam').textContent=s.team;msg.textContent='';
  form.onsubmit=e=>{
   e.preventDefault();const confirmed=profileSave(input,{value:s.team},msg);
   if(!confirmed)return;
   if(!confirmed.temporary)profileControlsReady=false;
   void submitProfile(s,confirmed);
  };
 }
 async function finish(g,place,improved){
  const s=race;if(!s||s.done||s.gid!==g.id)return;s.done=true;s.game=g;stopVoice();
  // B3·U2 — 내 최고 랩(초)과 그것이 몇 번째 랩인지 기억해 3줄 목표·도전장에 쓴다.
  const laps=g.player.laps.map((v,i)=>v-(g.player.laps[i-1]||0)),best=Math.min(...laps);
  s.bestLapMs=Math.round(best*1000);s.bestLapIndex=laps.indexOf(best)+1;
  const copyBtn=get('strChallengeCopy');
  if(copyBtn){copyBtn.hidden=false;copyBtn.textContent='도전장 복사';bindChallengeCopy();}
  if(improved)speak(s,'record',true);
  if(place===1&&g.mode!=='혼자달리기')celebrate(Boolean(improved&&!AudioFX.muted));
  const status=get('claimStatus');status.hidden=false;status.textContent='이 코스의 공개 기록을 확인하고 있어요…';
  await settle(s,g);
 }
 async function settle(s,g){
  const status=get('claimStatus');
  await s.chain;
  for(let i=0;s.history!==false&&!s.proof&&!s.failed&&!s.localOnly&&i<3;i++){
   if(race!==s||g.phase!=='done')return;
   status.textContent='밀린 구간 기록을 보내고 있어요…';
   if(i)await pause(1500*i);
   await sync(s,true);
  }
  if(race!==s||g.phase!=='done')return;
  if(s.localOnly){status.textContent='혼자달리기 기록은 현재 이 기기에 저장돼요.';return;}
  if(s.failed||!s.proof){
   status.textContent=failMsg(s);
   const retry=get('strRetryPost');
   if(s.failed?.status===409&&retry){retry.hidden=false;retry.textContent='새 레이스 시작';retry.onclick=()=>{ui.course=routes.findIndex(r=>r.id===g.track.id);game.start();};}
   else if(s.late&&!s.failed&&retry){retry.hidden=false;retry.textContent='공개 등록 다시 시도';retry.onclick=()=>{retry.hidden=true;status.textContent='밀린 구간 기록을 보내고 있어요…';void settle(s,g);};}
   void refreshCourses().then(d=>renderResultRank(s,d));return;
  }
  if(s.profile){void submitProfile(s,s.profile);return;}
  status.textContent='공개할 별명을 처음 한 번만 정해 주세요. 학과는 이번 출전 학과로 기록돼요.';showClaim(s);
  void refreshCourses().then(data=>renderResultRank(s,data));
 }
 return {start,tick,finish,silence,preload,teamBoard,refreshCourses,bindProfile,entryTeam,rankText,request};
})();
