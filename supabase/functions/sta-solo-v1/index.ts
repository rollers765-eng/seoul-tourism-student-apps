import {weekKey,nickname} from './core.mjs';
import {verifiedSolo} from './verify-solo.mjs';

const base=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ORIGIN='https://rollers765-eng.github.io';
const isId=(x:unknown)=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const maxBytes=40000;
async function rpc(action:string,payload:unknown){
 const r=await fetch(base+'/rest/v1/rpc/'+action,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(4200)});
 if(!r.ok)throw Error('Storage unavailable');return r.json();
}

const airportNumber=(v:string|null)=>/^[1-5]$/.test(v??'')?Number(v):0;
Deno.serve(async (req:Request)=>{
 const origin=req.headers.get('origin')??'';
 const headers={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'content-type,authorization,apikey','Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'};
 const answer=(data:unknown,status=200)=>Response.json(data,{status,headers});
 if(origin&&origin!==ORIGIN)return answer({},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 const params=new URL(req.url).searchParams,action=params.get('action'),week=weekKey(),airport=airportNumber(params.get('airport'));
 if(!airport)return answer({},400);
 try{
  if(req.method==='GET'&&action==='board')return answer({week,entries:await rpc('sta_solo_board_v1',{p_week:week,p_airport:airport})});
  if(req.method!=='POST'||!['start','submit'].includes(action??''))return answer({},405);
  if(origin!==ORIGIN||!req.headers.get('content-type')?.startsWith('application/json'))return answer({},403);
  if(Number(req.headers.get('content-length'))>maxBytes)return answer({},413);
  const reader=req.body?.getReader(); if(!reader)return answer({},400);
  const decode=new TextDecoder('utf-8',{fatal:true});let body='',size=0,data;
  try{
   while(true){
    const {done,value}=await reader.read();if(done)break;
    size+=value.byteLength;if(size>maxBytes){await reader.cancel();return answer({},413);}
    body+=decode.decode(value,{stream:true});
   }
   data=JSON.parse(body+decode.decode());
  }catch{return answer({},400);}
  if(!data||!isId(data.device))return answer({},400);
  const args={p_device:data.device,p_airport:airport,p_week:week};
  if(action==='start'){
   const ticket=await rpc('sta_solo_begin_v1',args);
   return ticket?answer(ticket):answer({},429);
  }
  const name=nickname(data.nickname);
  const rules=data.rules??26;
  if(![26,27].includes(rules))return answer({},422);
  if(!name||!isId(data.token)||!Array.isArray(data.log)||data.log.length<1||data.log.length>360)return answer({},422);
  const ticket={...args,p_token:data.token};
  if(await rpc('sta_solo_gate_v1',ticket)!==true)return answer({},409);
  const result=verifiedSolo(week,airport,data.log,rules);
  if(!result)return answer({},422);
  const saved=await rpc('sta_solo_save_v1',{...ticket,p_nickname:name,p_score:result.score,p_clear:result.clear,p_ticks:result.ticks});
  return saved?answer(saved):answer({},409);
 }catch{return answer({},503);}
});
