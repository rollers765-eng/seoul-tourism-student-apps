const validId=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const json=(b,status=200)=>Response.json(b,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function rank(req,env,clock=Date){
 const now=clock.now(),w=POLICY.week(now),p=new URL(req.url).pathname, db=env.DB;
 if(!db)return json({error:'랭킹 서버를 연결하는 중이에요.'},503);
 if(req.method==='GET'&&p==='/api/rank'){
  const player=req.headers.get('x-arcade-player')||'';
  const items=await db.prepare('SELECT nickname,score,floors FROM weekly_scores WHERE week=? ORDER BY score DESC,reached_at,player LIMIT 20').bind(w).all();
  let mine=null;if(validId(player))mine=await db.prepare('SELECT nickname,score,floors,1+(SELECT count(*) FROM weekly_scores q WHERE q.week=s.week AND (q.score>s.score OR (q.score=s.score AND (q.reached_at<s.reached_at OR (q.reached_at=s.reached_at AND q.player<s.player))))) AS rank FROM weekly_scores s WHERE week=? AND player=?').bind(w,player).first();
  return json({week:w,closes:POLICY.closes(w),entries:items.results,mine});
 }
 if(req.method!=='POST'||!['/api/round','/api/score'].includes(p))return json({error:'지원하지 않는 요청이에요.'},405);
 const origin=req.headers.get('origin');
 if(origin&&origin!==new URL(req.url).origin)return json({error:'이 오락실에서만 기록을 올릴 수 있어요.'},403);
 const bytes=new Uint8Array(await req.arrayBuffer());if(bytes.byteLength>7000)return json({error:'기록이 너무 길어요.'},413);
 let b;try{b=JSON.parse(new TextDecoder().decode(bytes))}catch{return json({error:'기록 형식이 올바르지 않아요.'},400);}
 if(!b||!validId(b.player))return json({error:'이 브라우저의 기록을 확인하지 못했어요.'},400);
 if(p==='/api/round'){
  const nick=POLICY.nickname(b.nick);
  if(!nick)return json({error:'별명은 한글 또는 영문을 포함해 2~12자로 써 주세요. 실명은 쓰지 마세요.'},400);
  await db.prepare('INSERT OR IGNORE INTO player_claims(week,player,nickname_key,nickname) VALUES(?,?,?,?)').bind(w,b.player,nick.key,nick.label).run();
  const claim=await db.prepare('SELECT nickname_key,nickname FROM player_claims WHERE week=? AND player=?').bind(w,b.player).first();
  if(!claim)return json({error:'이번 주에 이미 쓰는 별명이에요. 다른 별명을 골라 주세요.'},409);
  if(claim.nickname_key!==nick.key)return json({error:'이번 주는 처음 등록한 별명으로만 도전할 수 있어요.',nickname:claim.nickname},409);
  const token=crypto.randomUUID();
  const write=await db.prepare('INSERT INTO arcade_rounds(player,token,started_at,week,nickname,used) VALUES(?,?,?,?,?,0) ON CONFLICT(player) DO UPDATE SET token=excluded.token,started_at=excluded.started_at,week=excluded.week,nickname=excluded.nickname,used=0 WHERE arcade_rounds.started_at<=?').bind(b.player,token,now,w,claim.nickname,now-1000).run();
  if(!write.meta.changes)return json({error:'잠깐 기다렸다가 다시 눌러 주세요.'},429);
  return json({token,nickname:claim.nickname,week:w});
 }
 if(!validId(b.token))return json({error:'이번 판의 도전 번호가 없어요.'},400);
 const game=await db.prepare('SELECT token,started_at,week,nickname,used FROM arcade_rounds WHERE player=? AND token=?').bind(b.player,b.token).first();
 if(!game||game.used||now-game.started_at>180000)return json({error:'지난 도전 기록이에요. 새 게임으로 도전해 주세요.'},409);
 if(game.week!==w)return json({error:'새 주간 랭킹이 열렸어요. 다시 도전해 주세요.'},409);
 const result=POLICY.replay(b.trace,b.end,b.cause,CORE);
 if(!result||now-game.started_at+800<b.end)return json({error:'게임 기록이 일치하지 않아요. 다시 도전해 주세요.'},400);
 if(result.score===0){await db.prepare('UPDATE arcade_rounds SET used=1 WHERE player=? AND token=? AND used=0').bind(b.player,b.token).run();return json({saved:false,score:0});}
 const resultBatch=await db.batch([
  db.prepare('INSERT INTO weekly_scores(week,player,nickname,score,floors,reached_at) SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM arcade_rounds WHERE player=? AND token=? AND used=0) ON CONFLICT(week,player) DO UPDATE SET score=excluded.score,floors=excluded.floors,reached_at=excluded.reached_at WHERE excluded.score>weekly_scores.score').bind(w,b.player,game.nickname,result.score,result.floors,now,b.player,b.token),
  db.prepare('UPDATE arcade_rounds SET used=1 WHERE player=? AND token=? AND used=0').bind(b.player,b.token)
 ]);
 if(!resultBatch[1].meta.changes)return json({error:'이미 제출한 기록이에요.'},409);
 return json({saved:Boolean(resultBatch[0].meta.changes),score:result.score});
}
async function handler(req,env){
 try {
  const path=new URL(req.url).pathname;
  if(path.startsWith('/api/'))return await rank(req,env);
  const item=ASSETS[path];
  if(!item||!['GET','HEAD'].includes(req.method))return new Response('Not found',{status:404});
  return new Response(req.method==='HEAD'?null:Uint8Array.from(atob(item[1]),x=>x.charCodeAt(0)),{headers:{'Content-Type':item[0],'Cache-Control':path==='/'?'no-cache':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
 }catch(err){console.error('arcade request failed',String(err));return json({error:'랭킹 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'},503);}
}
export {rank};
export default {fetch:handler};
