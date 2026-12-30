import POP from './pop-core.mjs';
import {replayPop,replayTower} from './replay.mjs';

const ORIGIN='https://rollers765-eng.github.io';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BANNED=['시발','씨발','씨팔','ㅅㅂ','ㅆㅂ','병신','ㅂㅅ','지랄','ㅈㄹ','개새','새끼','ㅅㄲ','미친','ㅁㅊ','존나','ㅈㄴ','좆','엿먹','꺼져','닥쳐','뒤져','죽어','애미','애비','창녀','보지','자지','섹스','야동','fuck','shit','bitch','asshole','운영자','관리자','admin','system','teacher'];
const id=v=>typeof v==='string'&&UUID.test(v)?v.toLowerCase():null;
export function cleanNickname(value){
 const nick=typeof value==='string'?value.normalize('NFKC').trim():'';
 return /^[가-힣A-Za-z0-9_-]{2,12}$/.test(nick)&&/[가-힣A-Za-z]/.test(nick)&&!/[0-9]{4,}/.test(nick)&&!BANNED.some(w=>nick.toLowerCase().includes(w))?nick:null;
}
async function readBody(request){
 const reader=request.body?.getReader();if(!reader)return null;
 const decoder=new TextDecoder();let size=0,text='';
 for(;;){
  const {value,done}=await reader.read();if(done)break;
  size+=value.byteLength;if(size>120000){await reader.cancel();return null;}
  text+=decoder.decode(value,{stream:true});
 }
 try{const body=JSON.parse(text+decoder.decode());return body&&typeof body==='object'&&!Array.isArray(body)?body:null;}catch{return null;}
}
const seed32=()=>crypto.getRandomValues(new Uint32Array(1))[0]||1;

// 저장소 밖 서버와 같은 길과 응답을 쓴다: 2번은 pop/round, pop/score, pop/rank, 1탄은 round, score/check, score, rank.
export function classicHandler(store){
 return async request=>{
  const origin=request.headers.get('origin');
  const headers={'Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  const answer=(value,status=200)=>Response.json(value,{status,headers});
  if((origin&&origin!==ORIGIN)||(!origin&&request.method!=='GET'))return answer({error:'허용되지 않은 페이지예요.'},403);
  if(origin)Object.assign(headers,{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'content-type, accept, apikey, authorization, x-arcade-player'});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  const path=new URL(request.url).pathname.replace(/^.*\/arcade-classic-rank\/?/,'').replace(/\/$/,'');
  const pop=path.startsWith('pop/'),game=pop?'pop':'tower',action=pop?path.slice(4):path;
  try{
   if(request.method==='GET'){
    if(action!=='rank')return answer({error:'지원하지 않는 요청이에요.'},404);
    const board=await store.board(game,id(request.headers.get('x-arcade-player')));
    return answer({entries:board.entries,...(board.mine?{mine:board.mine}:{})});
   }
   if(request.method!=='POST')return answer({error:'지원하지 않는 요청이에요.'},405);
   if(!(request.headers.get('content-type')||'').startsWith('application/json'))return answer({error:'요청을 확인해 주세요.'},400);
   const body=await readBody(request),player=id(body?.player);
   if(!player)return answer({error:'요청을 확인해 주세요.'},400);
   if(action==='round'){
    if(pop&&body.rules!==5)return answer({error:'오락실 화면을 새로고침해 주세요.'},400);
    const seed=pop?POP.SEED_V5+seed32():seed32(),token=await store.start(game,player,seed);
    if(!token)return answer({error:'도전이 너무 많아요. 잠시 뒤 다시 시작해 주세요.'},429);
    return answer(pop?{token,seed}:{token});
   }
   if(action!=='score'&&(pop||action!=='score/check'))return answer({error:'지원하지 않는 요청이에요.'},404);
   const token=id(body.token),round=token&&await store.round(game,token,player);
   if(!round)return answer({error:'기록 시간이 지났어요. 한 판 더 플레이해 주세요.',eligible:false},409);
   const result=pop?replayPop(Number(round.seed),body.moves,body.outcome,body.reached):replayTower(body.trace,body.end,body.cause);
   // 놀이에 걸린 시간보다 빨리 온 기록은 받지 않는다. 시계 차이로 1.5초까지 봐준다.
   if(!result||Number(round.elapsed_ms)+1500<result.played)return answer({error:'점수 기록을 확인할 수 없어요.',eligible:false},422);
   if(action==='score/check'){
    if(!result.score)return answer({eligible:false,reason:'zero',score:0});
    const {entries,mine}=await store.board(game,player);
    if(mine&&mine.score>=result.score)return answer({eligible:false,reason:'personal',score:result.score});
    const rank=entries.filter(e=>e.score>=result.score).length+1;
    return answer(rank>20?{eligible:false,reason:'rank',score:result.score}:{eligible:true,score:result.score,rank});
   }
   const nickname=cleanNickname(body.nick);
   if(!nickname)return answer({error:'사용할 수 없는 별명이에요. 실명·학번이 아닌 2~12자 별명을 적어 주세요.'},400);
   if(!result.score)return answer({error:'한 층 이상 쌓아야 순위에 등록할 수 있어요.',eligible:false},422);
   const saved=await store.save(game,token,player,nickname,result.score);
   if(!saved)return answer({error:'기록 시간이 지났어요. 한 판 더 플레이해 주세요.',eligible:false},409);
   return answer(pop?saved:{...saved,saved:true});
  }catch{return answer({error:'순위 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'},503);}
 };
}
