// 다섯 공항을 한 번에 다시 계산하면 서버의 계산 시간 제한을 넘길 수 있어, 공항마다 따로
// 확인하고 서버만 만들 수 있는 확인표를 돌려준다. 확인표는 주·기기·도전·공항·점수에 묶인다.
const text=new TextEncoder();
const body=r=>['sta-campaign-v8',r.week,r.device,r.token,r.stage,r.mode,r.score,r.clear].join('|');
const keyOf=secret=>crypto.subtle.importKey('raw',text.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
const hex=buf=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
export async function makeReceipt(secret,r){
 return {stage:r.stage,mode:r.mode,score:r.score,clear:r.clear,sign:hex(await crypto.subtle.sign('HMAC',await keyOf(secret),text.encode(body(r))))};
}
export async function readReceipts(secret,{week,device,token},list){
 if(!Array.isArray(list)||list.length!==5)return null;
 const key=await keyOf(secret),out=[];
 for(let i=0;i<5;i++){
  const r=list[i];
  if(!r||r.stage!==i+1||![r.mode,r.score,r.clear].every(Number.isSafeInteger)||typeof r.sign!=='string'||!/^[a-f0-9]{64}$/.test(r.sign))return null;
  if(i&&r.mode<list[i-1].mode)return null;
  const sign=new Uint8Array(r.sign.match(/../g).map(h=>parseInt(h,16)));
  if(!await crypto.subtle.verify('HMAC',key,sign,text.encode(body({week,device,token,stage:r.stage,mode:r.mode,score:r.score,clear:r.clear}))))return null;
  out.push({score:r.score,clear:r.clear});
 }
 return out;
}
