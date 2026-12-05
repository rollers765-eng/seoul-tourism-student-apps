import {nickname} from './core.mjs';
const ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRzdGpyZXViYXJta2xja2poZWx2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMzk5NjMsImV4cCI6MjEwOTcxNTk2M30.tm-tMip7NkXPCJ7JZ9D95CkOjTGgtT75UaR9zZ53pKw';
// Keep QA offline. Set the separate edge URL only when v2 replay validation is deployed.
const API='';
const json=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f;}catch{return f;}};
const set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
export const device=json('sta-id-v1',globalThis.crypto?.randomUUID?.()??'');if(device)set('sta-id-v1',device);
const storage='sta-local-v1';
export const local=week=>json(storage,{})[week]??null;
export function saveLocal(week,score,name){
 const all=json(storage,{}),old=all[week];if(typeof old?.score==='number'&&old.score>score)return;
 all[week]={score,nickname:nickname(name)||'내 기록'};set(storage,Object.fromEntries(Object.entries(all).slice(-8)));
}
export async function req(action,payload){
 if(!API||!device)throw Error('공유 순위가 연결되지 않았어요.');
 const r=await fetch(API+'?action='+action+(payload?.week?'&week='+encodeURIComponent(payload.week):''),{
  method:action==='board'?'GET':'POST',headers:{apikey:ANON,Authorization:'Bearer '+ANON,...(action==='board'?{}:{'Content-Type':'application/json'})},
  body:action==='board'?undefined:JSON.stringify(payload),signal:AbortSignal.timeout(action==='start'?3500:8000),cache:'no-store'
 });
 let d={};try{d=await r.json();}catch{}
 if(!r.ok)throw Error(d.error??'순위 서버에 연결되지 않았어요.');return d;
}
