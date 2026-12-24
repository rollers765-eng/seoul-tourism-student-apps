import {cleanNickname,replayMonthly} from '../../../soft-cone/monthly-rules.mjs';
import {fingerprint,isAutomatic} from './drawing-check.mjs';

const ORIGIN='https://rollers765-eng.github.io';
const UUID=/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
const DAY=86400000;
const iso=date=>date.toISOString().slice(0,10);

export function periods(now){
 const local=new Date(now.getTime()+9*3600000);
 const midnight=Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate());
 const monday=midnight-((local.getUTCDay()+6)%7)*DAY;
 const startsOn=iso(new Date(monday));
 return {month:iso(local).slice(0,7),week:{
  id:startsOn,startsOn,endsOn:iso(new Date(monday+6*DAY))
 }};
}

async function readBody(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||'')||!request.body)return null;
 const reader=request.body.getReader(),decoder=new TextDecoder();
 let length=0,text='';
 for(;;){
  const {value,done}=await reader.read();
  if(done)break;
  length+=value.byteLength;
  if(length>100000){await reader.cancel();throw new RangeError('payload');}
  text+=decoder.decode(value,{stream:true});
 }
 try{return JSON.parse(text+decoder.decode());}catch{return null;}
}

export function rankHandler(store,clock=()=>new Date()){
 return async request=>{
  const origin=request.headers.get('origin');
  const headers={'Vary':'Origin','Cache-Control':'no-store'};
  const reply=(value,status=200)=>Response.json(value,{status,headers});
  // Non-browser anonymous GET reads are supported. Cross-origin browsers
  // and all browser writes must use the published Pages origin.
  if((origin&&origin!==ORIGIN)||(!origin&&request.method!=='GET'))return reply({},403);
  if(origin){
   headers['Access-Control-Allow-Origin']=ORIGIN;
   headers['Access-Control-Allow-Methods']='GET, POST, OPTIONS';
   headers['Access-Control-Allow-Headers']='Content-Type, apikey, Authorization';
  }
  if(request.method==='OPTIONS'){
   const method=request.headers.get('access-control-request-method');
   const requested=request.headers.get('access-control-request-headers')||'';
   if(!['GET','POST'].includes(method)||requested.split(',').some(h=>h.trim()&&!['content-type','apikey','authorization'].includes(h.trim().toLowerCase()))){
    return reply({},403);
   }
   return new Response(null,{status:204,headers});
  }
  const {month,week}=periods(clock());
  const monthly=async saved=>reply({month,entries:(await store.top('month',month+'-01')).slice(0,5)
   .map(({nickname,price,shape_score},i)=>({rank:i+1,nickname,price,shapeScore:shape_score})),saved});
  try{
   if(request.method==='GET'){
    const q=new URL(request.url).searchParams;
    if(q.get('action')!=='board'||q.get('period')!=='week')return reply({},400);
    const rows=await store.top('week',week.startsOn);
    return reply({week,entries:rows.slice(0,20).map(({nickname,price,height},i)=>
     ({rank:i+1,nickname,score:price,heightCm:height/10}))});
   }
   if(request.method!=='POST')return reply({},405);
   const input=await readBody(request);
   if(input?.action==='rank')return await monthly();
   if(input?.action!=='submit'||typeof input.device!=='string'||typeof input.attempt!=='string'||
      !UUID.test(input.device)||!UUID.test(input.attempt))return reply({},400);
   const nickname=cleanNickname(input.nickname),record=replayMonthly(input.proof);
   if(!nickname||!record)return reply({},400);
   // 이미 쌓인 기록은 그대로 두고, 새로 올리는 그림만 살핀다.
   if(isAutomatic(input.proof))return reply({reason:'automatic'},422);
   const saved=await store.save({
    p_week:week.startsOn,p_month:month+'-01',p_device:input.device.toLowerCase(),
    p_attempt:input.attempt.toLowerCase(),p_nickname:nickname,p_height:record.height,
    p_price:record.price,p_shape_score:record.shapeScore,
    p_drawing:await fingerprint(input.proof)
   });
   if(saved==='duplicate')return reply({reason:'duplicate'},409);
   return await monthly(saved==='saved');
  }catch(error){
   return reply({},error instanceof RangeError?413:503);
  }
 };
}
