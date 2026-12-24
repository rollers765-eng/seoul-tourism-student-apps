(function (root) {
  'use strict';
  function capture(events, event, nextBeforeTick) {
    if (event.type === 'gate') events.push(event.center ? 'C' : 'P');
    if (event.type === 'miss' && nextBeforeTick < 12) events.push('M');
    if (event.type === 'miss' && nextBeforeTick === 12 && events.at(-1) !== 'S') events.push('S');
  }
  function report(events, race) {
    const completed = race.finish !== null;
    return {p_events:events.join(''),p_remaining:completed?race.clock:0,p_completed:completed,
      p_score:race.score,p_passed:race.passed,p_centers:race.centers,p_combo:race.best};
  }
  async function requestStartTicket(start, isCurrent, now, wait) {
    const started=now();
    try { return await start(); }
    catch (error) { if (error?.noRetry) return null; }
    // 느린 와이파이에서도 등록할 수 있게, 이륙 준비 1.2초와 서버가 봐주는 2초 안(3초)까지 몇 번 더 시도한다.
    const deadline=3000,least=250;
    for(const pause of [180,350,600,900]){
      if(!isCurrent()||now()-started+pause+least>deadline)return null;
      await wait(pause);
      const left=deadline-(now()-started);
      if(!isCurrent()||left<least)return null;
      try { return await start(Math.min(1500,left)); }
      catch (error) { if (error?.noRetry) return null; }
    }
    return null;
  }
  // 자동 별명에 숫자가 네 개 이상 이어지면 학번처럼 보이므로 사이에 글자를 섞는다.
  const softName=name=>name.replace(/\d{4,}/g,run=>run.replace(/(\d\d)(\d)/g,(_,a,b)=>a+'abcdefghij'[b]));
  if (typeof module === 'object') {module.exports={capture,report,requestStartTicket,softName};return;}
  const endpoint='https://tstjreubarmklckjhelv.supabase.co/rest/v1/rpc/';
  const apiKey='sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN';
  const doc=root.document;
  const $=id=>doc.getElementById(id);
  const identityKey='skyrun.solo.identity.v1';
  function identity() {
    try {
      const saved=JSON.parse(root.localStorage.getItem(identityKey));
      if (/^[0-9a-f]{64}$/.test(saved?.token||'')) return saved;
    } catch {}
    const token=Array.from(root.crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
    return {token,nickname:softName('윙'+token.slice(0,8))};
  }
  let owner;try{owner=identity();remember();}catch{}
  function remember(){try{root.localStorage.setItem(identityKey,JSON.stringify(owner));}catch{}}
  async function rpc(name,body,timeout=7500) {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
    try {
      const r=await fetch(endpoint+name,{method:'POST',headers:{apikey:apiKey,'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});
      if(!r.ok)throw Object.assign(new Error('network'),{noRetry:r.status>=400&&r.status<500});
      return await r.json();
    } finally {clearTimeout(timer);}
  }
  const dialog=$('sky-solo-dialog'),form=$('sky-solo-form'),nickname=$('sky-solo-nickname'),notice=$('sky-solo-notice'),
        entries=$('sky-solo-entries'),save=$('sky-solo-save'),resultButton=$('sky-solo-result-button');
  let round=null,flightResult=null,revision=0,lastFocus=null,saving=false,submitted=false;
  let takingOff=null,shownFromResult=false;
  function begin(){
    if(!owner)return null;
    const current={events:[],ticket:null};
    takingOff=current;
    current.ticket=requestStartTicket(
      timeout=>rpc('skyrun_start_round',{p_owner:owner.token},timeout),
      ()=>takingOff===current,()=>root.performance.now(),
      ms=>new Promise(resolve=>setTimeout(resolve,ms))
    );
    return current;
  }
  function reset(){takingOff=null;round=null;flightResult=null;submitted=false;shownFromResult=false;++revision;resultButton.hidden=true;if(dialog.open)dialog.close();}
  // Remember whether the start ticket arrived. A round without a ticket cannot be registered,
  // so the result dialog says so up front instead of showing the form and failing on submit.
  function watchTicket(current){
    if(!current||current.ticketReady!==undefined)return;
    current.ticketReady=false;current.ticketStart=null;
    const settle=start=>{current.ticketReady=true;current.ticketStart=start&&start.ticket?start:null;
      if(round===current&&dialog.open&&shownFromResult)syncForm();};
    Promise.resolve(current.ticket).then(settle,()=>settle(null));
  }
  function syncForm(){
    const fromResult=shownFromResult;
    const pending=!!(round&&round.ticketReady===false);
    const noTicket=!!(round&&round.ticketReady&&!round.ticketStart);
    const scored=!!flightResult?.p_score;
    const canSave=!!(fromResult&&round&&scored&&!submitted&&!noTicket&&!pending);
    form.hidden=!canSave;
    notice.textContent=!fromResult?'':submitted?'이 판의 기록은 이미 순위에 등록했어요.':
      !scored?'0점인 판은 순위에 등록할 수 없어요. 기기 기록은 그대로입니다.':
      pending?'온라인 연결을 확인하고 있어요…':
      noTicket?'이 판은 온라인 연결을 시작하지 못해 순위에 등록할 수 없어요. 기기 기록은 그대로예요.':'';
  }
  function end(current,race){
    takingOff=null;round=current;flightResult=report(current?.events||[],race);submitted=false;shownFromResult=false;
    // 0점인 판에는 「순위 등록」 버튼 자체를 보여 주지 않는다.
    resultButton.hidden=!(flightResult.p_score>0);
    watchTicket(current);
  }
  async function refresh(id=revision, quiet=false){
    if(!quiet){entries.replaceChildren();entries.setAttribute('aria-busy','true');}
    try {
      const data=await rpc('skyrun_leaderboard',{});
      if(id!==revision)return;
      if(!Array.isArray(data))throw new Error('response');
      entries.replaceChildren();
      for(const row of data){
        const li=doc.createElement('li');
        li.textContent=row.place+'위 · '+row.nickname+' · '+Number(row.score).toLocaleString('ko-KR')+'점 · 링 '+row.passed+'/13 · 정중앙 '+row.centers+' · 콤보 ×'+row.best_combo;
        entries.append(li);
      }
      if(!entries.children.length){const li=doc.createElement('li');li.textContent='아직 등록된 기록이 없어요.';entries.append(li);}
    }catch{
      if(id!==revision)return;
      const li=doc.createElement('li');li.textContent='순위표에 연결하지 못했어요.';entries.replaceChildren(li);
    }finally{if(id===revision)entries.removeAttribute('aria-busy');}
  }
  function show(fromResult,source){
    ++revision;lastFocus=source;shownFromResult=!!fromResult;
    if(fromResult&&round)watchTicket(round);
    syncForm();
    if(owner)nickname.value=/^윙[0-9a-f]{8}$/.test(owner.nickname)?softName(owner.nickname):owner.nickname;
    if(!dialog.open)dialog.showModal();
    refresh();
  }
  $('sky-solo-open').addEventListener('click',e=>show(false,e.currentTarget));
  resultButton.addEventListener('click',e=>show(true,e.currentTarget));
  $('sky-solo-close').addEventListener('click',()=>dialog.close());
  $('sky-solo-refresh').addEventListener('click',()=>refresh());
  dialog.addEventListener('close',()=>{++revision;lastFocus?.focus();});
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(saving||!round||!owner||!flightResult)return;
    const name=nickname.value.trim();
    if(!/^[가-힣a-zA-Z0-9_-]{2,12}$/.test(name)){notice.textContent='한글·영문·숫자·-_로 별명 2~12자를 입력해 주세요.';return;}
    if(/\d{4,}/.test(name)){notice.textContent='숫자가 네 개 이상 이어지면 학번처럼 보여요. 다른 별명을 써 주세요.';return;}
    const id=revision,current=round,stats=flightResult;
    saving=true;save.disabled=true;notice.textContent='기록을 등록하고 있어요…';
    try{
      const start=await current.ticket;
      if(!start?.ticket){if(id===revision)notice.textContent='이 판의 온라인 연결을 시작하지 못했어요. 기기 기록은 남아 있어요.';return;}
      if(round!==current)return;
      const data=await rpc('skyrun_submit_round',{p_owner:owner.token,p_ticket:start.ticket,p_nickname:name,...stats});
      if(data?.ok){owner.nickname=data.nickname;remember();
        // 저장 중에 창을 닫았다 다시 열어도 같은 판을 또 등록하게 하지 않는다.
        if(round===current){submitted=true;form.hidden=true;}
        if(id===revision||(round===current&&dialog.open&&shownFromResult)){
        notice.textContent='「'+data.nickname+'」으로 등록했어요 · 내 최고 '+Number(data.score).toLocaleString('ko-KR')+'점 · '+data.place+'위';await refresh(revision,true);
      }}
      else if(id===revision)notice.textContent=data?.reason==='nickname_in_use'?'이미 쓰는 별명이에요. 다른 별명을 입력해 주세요.':data?.reason==='nickname_invalid'?'다른 별명을 입력해 주세요. 실명·학번은 쓰지 마세요.':'이 판은 온라인 순위에 올리지 못했어요. 기기 기록은 유지됩니다.';
    }catch{if(id===revision)notice.textContent='연결이 끊겼어요. 다시 등록해도 같은 판은 중복 저장되지 않아요.';}
    finally{saving=false;save.disabled=false;}
  });
  root.SkySoloRank={begin,reset,end,capture};
})(globalThis);
