"use strict";
const ArcadePopularity = (() => {
 const topThree = (rows, playable) => rows.map(r=>({game:Number(r.game),launches:Number(r.launches)}))
  .filter(r=>playable.has(r.game) && Number.isSafeInteger(r.launches) && r.launches>0)
  .sort((a,b)=>b.launches-a.launches || a.game-b.game).slice(0,3);
 const permitted = (seen,game,now) => {
  if (seen.has(game) && now-seen.get(game)<30000) return false;
  seen.set(game,now); return true;
 };
 return {topThree,permitted};
})();
if(typeof module!=="undefined") module.exports=ArcadePopularity;
if(typeof document!=="undefined") (() => {
 const shelf = document.getElementById("arcade-spotlight");
 if(!shelf) return;
 const key="sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN";
 const endpoint="https://tstjreubarmklckjhelv.supabase.co/rest/v1/rpc/arcade_";
 // 정식 플레이 카드만 집계한다. 17번(서광 랠리) 출시 반영.
 const sourceCards=[[1,"featured-block-tower-2"],[2,"anipangpanggo"],[3,"seoul-tour-racing"],[4,"seoul-tour-airport"],[5,"watdaga-soft-cone"],[6,"asset-moa-blast-2"],[7,"snowbattle-seogwang"],[8,"claw-machine-3d"],[9,"playground-territory"],[10,"seogwang-skyrun"],[11,"seogwang-beat"],[12,"ez2-seogwang-beat-g"],[13,"dj-seogwang-gem"],[14,"seogwang-bungeoppang-tycoon"],[15,"turbulence-service"],[16,"seogwang-block-trio"],[17,"seogwang-rally"]];
 const cards = new Map(), seen = new Map();
 let loading=false, initial=true;
 for(const [game,id] of sourceCards){
  const card=document.getElementById(id);
  const target=card?.querySelector(game===1?"a.primary":game===2?"#popEnter":"a.str-release-play[href]");
  const title=card?.querySelector("h2")?.textContent?.trim();
  const poster=card?.dataset.spotlightPoster || card?.querySelector("img")?.getAttribute("src");
  if(!target || !title || !poster || card.hidden) continue;
  const targets=game===1?[...new Set([target,...card.querySelectorAll("a[data-launch][href]")])]:[target];
  cards.set(game,{title,poster,target,targets});
 }
 function rpc(name,body,keepalive=false){
   return fetch(endpoint+name,{
     method:"POST",headers:{"Content-Type":"application/json",apikey:key},
     body:JSON.stringify(body),keepalive,cache:"no-store"
   }).then(r=>{if(!r.ok) throw Error("popularity unavailable"); return name==="launch_v1" ? null : r.json();});
 }
 function record(game){
   if(!ArcadePopularity.permitted(seen,game,Date.now())) return;
   rpc("launch_v1",{p_game:game},true).then(()=>{
     if(!document.hidden&&!shelf.closest("[hidden]")) refresh();
   }).catch(()=>{});
 }
 function fill(slot,game,slotName,launches){
   const c=cards.get(game);
   if(!c) return;
   const inner=document.createElement(c.target.tagName==="A"?"a":"button");
   if(inner.tagName==="A"){inner.href=c.target.href; if(c.target.target) inner.target=c.target.target;}
   else inner.type="button";
   inner.className="arcspot-tile";
   if(game===11) inner.dataset.museSpotlight="";
   inner.setAttribute("aria-label",slotName+" "+c.title+" 플레이");
   const poster=document.createElement("span"); poster.className="arcspot-poster";
   const img=document.createElement("img"); img.src=c.poster; img.alt=""; img.decoding="async"; img.addEventListener("error",()=>img.remove(),{once:true}); poster.append(img);
   const rank=document.createElement("b"); rank.className="arcspot-rank"; rank.textContent=slotName;
   rank.setAttribute("aria-hidden","true");
   const title=document.createElement("strong"); title.className="arcspot-name"; title.textContent=c.title;
   const sub=document.createElement("small");
   sub.textContent=launches==null?"가장 최근 출시작":launches.toLocaleString("ko-KR")+"회 실행";
   inner.append(poster,rank,title,sub);
   if(inner.tagName==="A"){
    inner.addEventListener("click",()=>record(game));
    inner.addEventListener("auxclick",e=>{if(e.button===1) record(game);});
   } else inner.addEventListener("click",()=>c.target.click());
   slot.replaceChildren(inner);
 }
 for(const [game,{targets}] of cards) for(const target of targets) {
   target.addEventListener("click",()=>record(game));
   if(target.tagName==="A") target.addEventListener("auxclick",e=>{if(e.button===1) record(game);});
 }
 const newSlot=shelf.querySelector("[data-new]");
 const newest=Number(newSlot?.dataset.new);
 if(cards.has(newest)) fill(newSlot,newest,"NEW",null);
 const slots=[...shelf.querySelectorAll("[data-top]")];
 const status=shelf.querySelector(".arcspot-status");
 const blank=(slot,i,message)=>{
  const d=document.createElement("div");d.className="arcspot-tile arcspot-wait";
  const b=document.createElement("b");b.className="arcspot-rank";b.textContent=i+1;
  const s=document.createElement("span");s.textContent=message;d.append(b,s);slot.replaceChildren(d);
 };
 async function refresh(){
  if(loading || document.hidden) return;
  loading=true;
  try {
    const top=ArcadePopularity.topThree(await rpc("top_v1",{}),cards);
    slots.forEach((slot,i)=>{
      const row=top[i];
      const stamp=row?row.game+":"+row.launches:"empty";
      if(slot.dataset.snapshot===stamp) return;
      if(slot.contains(document.activeElement)) return;
      slot.dataset.snapshot=stamp;
      if(row) fill(slot,row.game,String(i+1),row.launches);
      else blank(slot,i,"집계 중");
    });
    status.textContent=top.length<3?"실제 클릭이 쌓이면 순위가 채워져요.":"최근 7일 · 최대 30초마다 갱신";
    initial=false;
  } catch {
    if(initial) slots.forEach((slot,i)=>blank(slot,i,"순위 연결 대기"));
    status.textContent="인기 순위를 잠시 불러오지 못했어요. 게임은 바로 즐길 수 있어요.";
  } finally {loading=false;}
 }
 refresh();
 setInterval(()=>{if(!shelf.closest("[hidden]"))refresh();},30000);
 addEventListener("online",refresh);
 addEventListener("pageshow",refresh);
 document.addEventListener("visibilitychange",refresh);
})();
