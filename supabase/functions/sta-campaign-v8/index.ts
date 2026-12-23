import {weekKey,nickname} from './core.mjs';
import {verifiedCampaign,verifiedStage,campaignTotal} from './verify.mjs';
import {makeReceipt,readReceipts} from './receipt.mjs';

const base=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ORIGIN='https://rollers765-eng.github.io';
const isId=(x:unknown)=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const maxBytes=40000;
async function rpc(action:string,payload:unknown){
 const r=await fetch(base+'/rest/v1/rpc/'+action,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(4200)});
 if(!r.ok)throw Error('Storage unavailable');return r.json();
}
Deno.serve(async (req:Request)=>{
 const origin=req.headers.get('origin')??'';
 const headers={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'content-type,authorization,apikey','Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'};
 const answer=(data:unknown,status=200)=>Response.json(data,{status,headers});
 if(origin&&origin!==ORIGIN)return answer({error:'허용되지 않은 페이지입니다.'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 const action=new URL(req.url).searchParams.get('action'),week=weekKey();
 try{
  if(req.method==='GET'&&action==='board'){
   return answer({week,entries:await rpc('sta_campaign_board_v8',{p_week:week})});
  }
  if(req.method!=='POST'||!['start','stage','submit'].includes(action??''))return answer({},405);
  if(origin!==ORIGIN||!req.headers.get('content-type')?.startsWith('application/json'))return answer({},403);
  if(Number(req.headers.get('content-length'))>maxBytes)return answer({},413);
  const reader=req.body?.getReader();
  if(!reader)return answer({},400);
  const decode=new TextDecoder('utf-8',{fatal:true});let body='',size=0;
  while(true){
   const {done,value}=await reader.read();if(done)break;
   size+=value.byteLength;if(size>maxBytes){await reader.cancel();return answer({},413);}
   body+=decode.decode(value,{stream:true});
  }
  let data;try{data=JSON.parse(body+decode.decode());}catch{return answer({},400);}
  if(!data||!isId(data.device))return answer({},400);
  const p_device=data.device;
  if(action==='start'){
   const r=await rpc('sta_campaign_begin_v8',{p_device});
   return r?answer(r):answer({error:'잠시 뒤 순위 도전을 시작해 주세요.'},429);
  }
  const known=[14,15,16,17,18,19,20,21,22,23,24,25,26,27];
  if(action==='stage'){
   const {stage,mode,log}=data;
   if(!isId(data.token)||!Number.isInteger(stage)||stage<1||stage>5||!known.includes(mode)||!Array.isArray(log)||log.length<1||log.length>360)return answer({},422);
   const checked=verifiedStage(week,stage,log,mode);
   if(!checked)return answer({error:'이 공항의 관제 기록을 확인할 수 없어요.'},422);
   return answer(await makeReceipt(key,{week,device:p_device,token:data.token,stage,mode,...checked}));
  }
  const name=nickname(data.nickname);
  if(!name||!isId(data.token))return answer({error:'별명을 확인하거나 새로 도전해 주세요.'},400);
  const receipts=data.receipts===undefined?null:await readReceipts(key,{week,device:p_device,token:data.token},data.receipts);
  if(data.receipts!==undefined&&!receipts)return answer({error:'공항별 확인을 다시 받아야 해요.'},422);
  if(!receipts&&(!Array.isArray(data.logs)||data.logs.length!==5||data.logs.some((x:unknown)=>!Array.isArray(x)||x.length>360)))return answer({error:'다섯 공항의 기록이 필요해요.'},422);
  const args={p_device,p_token:data.token,p_week:week};
  const gate=await rpc('sta_campaign_check_v8',args);
  if(!gate)return answer({error:'이번 주 도전을 확인할 수 없어요. 잠시 뒤 다시 등록해 주세요.'},409);
  if(gate.eligible!==true)return answer(gate);
  let result;
  if(receipts)result=campaignTotal(receipts);
  else{
   const revision=data.taxiRevision,modes=data.stageModes;
   if(!known.includes(revision)||!Array.isArray(modes)||modes.length!==5||modes[4]!==revision||modes.some((x:number,i:number)=>!known.includes(x)||i>0&&x<modes[i-1]))return answer({},422);
   result=verifiedCampaign(week,data.logs,revision,0,1,modes);
  }
  if(!result)return answer({error:'다섯 공항의 관제 기록을 확인할 수 없어요.'},422);
  const r=await rpc('sta_campaign_save_v8',{...args,p_nickname:name,p_score:result.score,p_clear:result.clear});
  return r?answer(r):answer({error:'새로운 주간 순위가 시작되었거나, 기록이 만료되었어요.'},409);
 }catch{return answer({error:'공유 순위에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'},503);}
});
