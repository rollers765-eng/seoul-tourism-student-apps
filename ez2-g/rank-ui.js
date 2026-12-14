"use strict";
(() => {
  const by = id => document.getElementById(id);
  const project = "https://tstjreubarmklckjhelv.supabase.co";
  const {packRun,validNickname,published} = Ez2SharedRank;
  const tokenKey = "ez2g.shared-player.v2", queueKey = "ez2g.pending-runs.v2";
  const publishableKey = "sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN";
  let identity, nickname, queue = [], flushing, previous = "home", listToken = 0;
  const readJson = (key,fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const write = (key,value) => {
    localStorage.setItem(key,JSON.stringify(value));
  };
  function player() {
    if (identity) return identity;
    let local = readJson(tokenKey,"");
    if (!/^[a-f0-9]{64}$/.test(local)) {
      local = Array.from(crypto.getRandomValues(new Uint8Array(32)), n=>n.toString(16).padStart(2,"0")).join("");
      write(tokenKey,local);
    }
    identity = local;
    return local;
  }
  async function rpc(name, args) {
    const controller = new AbortController();
    const deadline = setTimeout(()=>controller.abort(),8000);
    try {
      const res = await fetch(project + "/rest/v1/rpc/ez2g_" + name + (name==="leaderboard"?"_v3":"_v2"), {
        method:"POST", headers:{apikey:publishableKey,"Content-Type":"application/json"},
        body:JSON.stringify(args), signal:controller.signal, cache:"no-store"
      });
      if (!res.ok) {
        const details = await res.json().catch(()=>({}));
        const err = Error("공유 순위에 연결하지 못했어요.");
        err.code = details.code;
        err.rejectedRun = details.code === "P0001" && /^invalid/.test(details.message || "");
        throw err;
      }
      return await res.json();
    } finally {clearTimeout(deadline);}
  }
  function syncProfile(value) {
    nickname = value;
    if (by("rankNickname") !== document.activeElement) by("rankNickname").value = value;
    if (by("boardNickname") !== document.activeElement) by("boardNickname").value = value;
  }
  async function rename(field,status) {
    const box = by(field), name = validNickname(box.value);
    if (box.value === nickname) {by(status).textContent = "현재 사용 중인 별명이에요.";return;}
    if (!name) {by(status).textContent = "실명·학번 대신 한글·영문이 들어간 별명 2~16자를 써 주세요.";return;}
    try {
      syncProfile(await rpc("profile",{p_token:player(),p_nickname:name}));
      by(status).textContent = "별명을 바꿨어요. 기록은 그대로예요.";
      if (!by("rankings").hidden) loadBoard();
    } catch(e) {
      by(status).textContent = e.code === "23505" ? "다른 사람이 쓰는 별명이에요." : "별명을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.";
    }
  }
  async function flush() {
    if (flushing) return flushing;
    flushing = (async () => {
      let rejected = false;
      while (queue.length) {
        const first = queue[0];
        try { await rpc("record",{...first,p_token:player()}); }
        catch(e) { if (!e.rejectedRun) throw e; rejected = true; }
        queue = queue.filter(r=>r.p_run!==first.p_run);
        write(queueKey,queue);
      }
      return !rejected;
    })().finally(()=>{flushing=null;});
    return flushing;
  }
  async function upload() {
    const label = by("sharedSaveStatus");
    try {
      label.textContent = "공유 순위에 기록 중…";
      const allSaved = await flush();
      label.textContent = allSaved ? "공유 순위에 저장했어요." : "기기 기록은 남았어요. 확인할 수 없는 경기는 공유 순위에 올리지 않았어요.";
      by("sharedRetry").hidden = true;
      try { if (!nickname) syncProfile(await rpc("profile",{p_token:player()})); } catch {}
    } catch {
      label.textContent = "기기 기록은 남았어요. 공유 순위 저장은 아직이에요.";
      by("sharedRetry").hidden = false;
    }
  }
  async function loadBoard() {
    const request = ++listToken;
    by("rankList").replaceChildren();
    by("rankStatus").textContent = "순위 불러오는 중…";
    by("rankRetry").hidden = true;
    try {
      const rows = await rpc("leaderboard",{p_song:by("rankSong").value || null});
      if (request!==listToken) return;
      by("rankStatus").textContent = rows.length ? "" : "아직 등록된 기록이 없어요.";
      const list = document.createElement("ol");
      for (const [i,row] of rows.entries()) {
        const li=document.createElement("li"), name=document.createElement("strong"), info=document.createElement("small");
        const rank=document.createElement("b"), score=document.createElement("span");
        rank.textContent=i+1; name.textContent=row.nickname;
        score.textContent=Number(row.score).toLocaleString()+"점";
        info.textContent = row.songs+"곡 · "+row.played+"회";
        li.append(rank,name,score,info); list.append(li);
      }
      by("rankList").replaceChildren(list);
    } catch {
      if (request!==listToken) return;
      by("rankStatus").textContent = "공유 순위를 불러오지 못했어요.";
      by("rankRetry").hidden = false;
    }
  }
  function open(from,chart="") {
    previous=from; show("rankings");
    by("rankSong").value=chart; loadBoard();
    by("boardNameStatus").textContent="";
    if (nickname) syncProfile(nickname);
    else Promise.resolve().then(()=>rpc("profile",{p_token:player()})).then(syncProfile).catch(()=>{
      by("boardNameStatus").textContent="별명 정보를 불러오지 못했어요.";
    });
  }
  for(const s of songs.filter(s=>published.has(s.id))) {
    by("rankSong").append(new Option(s.title,s.id));
  }
  const saved=readJson(queueKey,[]);
  if (Array.isArray(saved)) queue=saved.filter(r=>r && typeof r.p_run==="string").slice(0,30);
  if (queue.length) flush().catch(()=>{});
  addEventListener("online",()=>{if(queue.length) upload();});
  by("openRank").onclick=()=>open("home");
  by("rankClose").onclick=()=>{listToken++; show(previous);};
  by("rankSong").onchange=loadBoard;
  by("rankRetry").onclick=loadBoard;
  by("sharedRetry").onclick=upload;
  by("rankForm").onsubmit=e=>{e.preventDefault();rename("rankNickname","rankSaveStatus");};
  by("boardNameForm").onsubmit=e=>{e.preventDefault();rename("boardNickname","boardNameStatus");};
  document.addEventListener("ez2g:result",({detail})=>{
    const payload=packRun(detail);
    by("rankForm").hidden=!payload;
    by("rankFromResult").hidden=!payload;
    by("sharedSaveStatus").hidden=!payload;
    by("sharedRetry").hidden=true;
    by("rankSaveStatus").textContent="";
    if(!payload) return;
    by("rankFromResult").onclick=()=>open("result", detail.song.baseId || detail.song.id);
    try {
      player();
      if(!queue.some(r=>r.p_run===payload.p_run)) queue.push(payload);
      if(queue.length>30) queue.shift();
      write(queueKey,queue);
      upload();
    } catch { by("sharedSaveStatus").textContent="기기 저장소를 사용할 수 없어 공유 순위에는 등록하지 않았어요."; }
  });
})();
