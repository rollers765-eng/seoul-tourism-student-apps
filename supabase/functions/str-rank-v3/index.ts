const ORIGIN='https://rollers765-eng.github.io';
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
const clean=(v:unknown)=>{
 if(typeof v!=='string')return null;
 const n=v.normalize('NFKC').trim();
 return /^[가-힣A-Za-z0-9][가-힣A-Za-z0-9_-]{1,11}$/.test(n)&&/[가-힣A-Za-z]/.test(n)&&!/(시발|씨발|ㅅㅂ|씹|병신|새끼|좆|개새|지랄|꺼져|fuck|shit|bitch|dick|kkk|asshole|admin|관리자)/i.test(n)?n:null;
};
Deno.serve(async req=>{
 const origin=req.headers.get('origin'), headers={
 'Vary':'Origin','Cache-Control':'no-store','Access-Control-Allow-Origin':ORIGIN,
 'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, apikey, Authorization'};
 const reply=(d:unknown,status=200)=>Response.json(d,{status,headers});
 if(origin!==ORIGIN)return reply({code:'origin'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return reply({code:'invalid'},400);
 try{
  const b=await req.text();if(b.length>2048)return reply({code:'size'},413);
  const j=JSON.parse(b);if(!j||!['start','gate','submit'].includes(j.action)||!uuid(j.player)||!uuid(j.run))return reply({code:'invalid'},400);
  const {action}=j;const nickname=action==='submit'?clean(j.nickname):null;
  if(action==='start'&&(!['yard-v8c','hill-v8c','pass-v8c'].includes(j.course)||!['맑음','비','눈'].includes(j.weather)||!['C','S','T'].includes(j.mode)||!['카페경영과','관광서비스과','외식조리과'].includes(j.team)))return reply({code:'invalid'},400);
  if(action!=='start'&&(!Array.isArray(j.splits)||!j.splits.length||j.splits.length>12||j.splits.some((x:unknown)=>!Number.isInteger(x)||Number(x)<=0||Number(x)>1440000)))return reply({code:'invalid'},400);
  if(action==='submit'&&!nickname)return reply({code:'nickname'},400);
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const endpoint=Deno.env.get('SUPABASE_URL');
  if(!key||!endpoint)return reply({code:'unavailable'},503);
  const res=await fetch(endpoint+'/rest/v1/rpc/str_rank_v3_write',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
   body:JSON.stringify({p_action:action,p_player:j.player,p_run:j.run,p_course:action==='start'?j.course:null,p_weather:action==='start'?j.weather:null,p_mode:action==='start'?j.mode:null,p_team:action==='start'?j.team:null,p_splits:action==='start'?null:j.splits,p_nickname:nickname}),
   signal:AbortSignal.timeout(7500)});
  if(!res.ok)return reply({code:'unavailable'},503);
  const d=await res.json();
  return reply(d,d.code==='limited'?429:d.code==='invalid'?400:d.code?409:200);
 }catch(error){
  return reply({code:error instanceof SyntaxError?'invalid':'unavailable'},error instanceof SyntaxError?400:503);
 }
});
