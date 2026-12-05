import { FPS, replay, weekKey, nickname } from "./core.mjs";
const base=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const encoder=new TextEncoder(),decoder=new TextDecoder();
const signKey=crypto.subtle.importKey('raw',encoder.encode('STA-v1:'+key),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
const hex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const sig=(s:string)=>signKey.then(k=>crypto.subtle.sign('HMAC',k,encoder.encode(s))).then(hex);
const isId=(x:unknown)=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const accept=(s:string)=>s==='https://rollers765-eng.github.io'||s==='http://localhost:8080'||s==='http://127.0.0.1:8080';
async function rpc(action:string,payload:unknown){
 const r=await fetch(base+'/rest/v1/rpc/'+action,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(5500)});
 if(!r.ok)throw Error('database');return r.json();
}
Deno.serve(async (req:Request)=>{
 const origin=req.headers.get('origin')??'';
 const headers={'Content-Type':'application/json','Access-Control-Allow-Origin':accept(origin)?origin:'https://rollers765-eng.github.io','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'content-type,authorization,apikey','Cache-Control':'no-store','Vary':'Origin'};
 const answer=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(origin&&!accept(origin))return answer({error:'허용되지 않은 페이지입니다.'},403);
 const action=new URL(req.url).searchParams.get('action'),now=Date.now(),week=weekKey(now);
 try{
  if(req.method==='GET'&&action==='board'){
   const w=new URL(req.url).searchParams.get('week')||week;
   if(!/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/.test(w))return answer({},400);
   return answer({week:w,entries:await rpc('sta_read_v1',{p_week:w})});
  }
  if(req.method!=='POST')return answer({},405);
  if(Number(req.headers.get('content-length'))>13000)return answer({},413);
  const raw=await req.text();if(raw.length>13000)return answer({},413);
  let d;try{d=JSON.parse(raw);}catch{return answer({},400);}
  if(!d||!isId(d.device))return answer({},400);
  if(action==='start'){
   const stamp=btoa(JSON.stringify([d.device,now,week]));return answer({week,token:stamp+'.'+await sig(stamp)});
  }
  const nick=nickname(d.nickname);
  if(action!=='submit'||!nick||typeof d.token!=='string'||d.token.length>400)return answer({error:'공개 별명을 확인해 주세요.'},400);
  const [stamp,signature,...tail]=d.token.split('.');
  if(tail.length||!/^[a-f0-9]{64}$/.test(signature??''))return answer({},403);
  const ok=await crypto.subtle.verify('HMAC',await signKey,new Uint8Array(signature.match(/../g)!.map((s:string)=>parseInt(s,16))),encoder.encode(stamp));
  if(!ok)return answer({},403);
  const [owner,started,gameWeek]=JSON.parse(atob(stamp));
  const age=now-started;
  if(d.device!==owner||!Number.isSafeInteger(started)||age<0||age>1200000||gameWeek!==weekKey(started))return answer({error:'이번 주행의 등록 시간이 끝났어요. 다시 도전해 주세요.'},409);
  const run=replay(gameWeek,d.log);
  if(!run||run.score<=0||age+1250<run.tick/FPS*1000)return answer({error:'플레이 기록을 확인할 수 없었어요.'},422);
  return answer(await rpc('sta_save_v1',{p_week:gameWeek,p_device:owner,p_nickname:nick,p_score:run.score}));
 }catch{return answer({error:'공유 순위 저장소에 연결하지 못했어요.'},503);}
});
