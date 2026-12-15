"use strict";
(()=>{
  const reset=albumFlow.reset;
  const panel=$("displayOptions"),status=$("displayStatus"),root=document.documentElement;
  const screenMode=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const dir=screen.orientation;
  const choices=[...panel.querySelectorAll("[data-dir]")];
  let pending=0, lastFullscreen=!!screenMode();
  function sync(){
    const full=!!screenMode();
    for(const b of [$("fullHome"),$("fullMenu")])b.textContent=full?"전체화면 종료":"전체화면";
    const selected=root.dataset.direction||"auto";
    for(const b of choices)b.setAttribute("aria-pressed",b.dataset.dir===selected);
    return full;
  }
  function clear(){
    reset();
    if(page==="stage"){pauseGame();clearControls()}
  }
  function open(){
    clear();sync();
    if(!panel.open)panel.showModal();
  }
  function orientMessage(mode){
    const match=matchMedia("(orientation: "+mode+")").matches;
    return (mode==="portrait"?"세로":"가로")+(match?" 방향입니다.":"로 기기를 돌려 주세요.")+" 자동 잠금은 적용되지 않았어요.";
  }
  async function orient(mode){
    const ticket=++pending;
    root.dataset.direction=mode;sync();
    if(mode==="auto"){
      try{dir?.unlock?.()}catch{}
      status.textContent="자동 · 화면 크기와 방향에 맞춰 표시합니다.";return;
    }
    if(!screenMode()||!dir?.lock){
      status.textContent=orientMessage(mode);return;
    }
    try{
      await dir.lock(mode);
      if(ticket!==pending)return;
      status.textContent=screenMode()&&dir.type.startsWith(mode)?
        (mode==="portrait"?"세로":"가로")+" 방향 잠금이 적용됐어요.":orientMessage(mode);
    }catch{if(ticket===pending)status.textContent=orientMessage(mode)}
  }
  async function fullscreen(){
    clear();
    const entering=!screenMode();
    const fn=entering?(root.requestFullscreen||root.webkitRequestFullscreen):(document.exitFullscreen||document.webkitExitFullscreen);
    try{
      if(!fn)throw Error();
      await fn.call(entering?root:document);
      if(entering!==!!screenMode())await new Promise(r=>setTimeout(r,400));
      if(entering!==sync())throw Error();
      if(entering && root.dataset.direction && root.dataset.direction!=="auto")await orient(root.dataset.direction);
    }catch{
      open();status.textContent=entering?"전체화면을 열지 못했어요. 브라우저에서 지원 여부를 확인해 주세요.":"브라우저의 전체화면 종료 기능을 이용하세요.";
    }
  }
  for(const ev of ["fullscreenchange","webkitfullscreenchange"])document.addEventListener(ev,()=>{
    const full=sync();
    if(full===lastFullscreen)return;
    lastFullscreen=full;
    clear();
    if(!full){pending++;root.dataset.direction="auto";sync()}
    status.textContent=full?"전체화면입니다.":"전체화면이 종료됐어요. 자동 방향으로 돌아갑니다.";
  });
  for(const ev of ["blur","orientationchange","pagehide"])addEventListener(ev,reset);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)reset()});
  dir?.addEventListener?.("change",clear);
  $("direction").onclick=open;
  $("fullMenu").onclick=$("fullHome").onclick=fullscreen;
  for(const b of choices)b.onclick=()=>orient(b.dataset.dir);
  panel.addEventListener("keydown",e=>e.stopPropagation());
  sync();
})();

