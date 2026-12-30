const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),dir='supabase/functions/arcade-classic-rank/';
const load=f=>import(pathToFileURL(path.join(root,dir+f)));
const cut=(s,a,b)=>{const i=s.indexOf(a);return s.slice(i,s.indexOf(b,i));};
test('서버의 두 게임 규칙이 학생 화면과 글자까지 같다',()=>{
 for(const page of ['arcade/index.html','block-tower/index.html']){
  const html=read(page);
  for(const [file,name] of [['pop-core.mjs','POP'],['tower-core.mjs','CORE']]){
   if(page!=='arcade/index.html'&&name==='POP')continue;
   const body=cut(html,`const ${name}=(()=>{`,"if(typeof module!=='undefined')module.exports="+name);
   assert.ok(body.length>500);assert.ok(read(dir+file).includes(body),page+' '+name);
  }
 }
});
// 화면과 같은 순서로 한 판을 둔다. until 단계까지 깨고, extra면 다음 단계에서 몇 수를 더 둔 뒤 멈춘다.
async function play(seed,until,extra=0){
 const {default:POP}=await load('pop-core.mjs'),moves=[];let total=0,cleared=0;
 for(let stage=0;stage<10;stage++){
  const rng=POP.stageRandom(seed,stage);let b=POP.generate(rng),ice=new Set(POP.ices(seed)[stage]),score=0;const goal=POP.goals(seed)[stage];
  for(let j=0;j<(stage<until?70:extra)&&score<goal;j++){const m=POP.hint(b),r=POP.run(b,m,ice,rng);b=r.board;ice=r.ice;score+=r.score;moves.push([stage*60000+Math.min(59999,j*800+500),...m]);}
  total+=score;if(score<goal)break;cleared++;
 }
 return {moves,total,cleared};
}
const SEED=0x400000000;
test('애니팡팡고: 화면이 센 점수와 서버가 다시 센 점수가 같다',async()=>{
 const {replayPop}=await load('replay.mjs');let clears=0,slow=0;
 for(let k=0;k<12;k++){
  const seed=SEED+k*7919+11,g=await play(seed,10),t=performance.now();
  const clear=g.cleared===10,out=replayPop(seed,g.moves,clear?'clear':'timeout',clear?10:g.cleared+1);slow=Math.max(slow,performance.now()-t);
  assert.equal(out?.score,g.total);clears+=clear;
  const part=await play(seed,3);assert.equal(replayPop(seed,part.moves,'timeout',part.cleared+1).score,part.total,'깬 단계에서 멈춤');
  const more=await play(seed,3,4);assert.equal(replayPop(seed,more.moves,'timeout',more.cleared+1).score,more.total,'다음 단계에서 시간 종료');
 }
 assert.ok(clears>0);assert.ok(slow<500,'한 판 다시 세기 '+slow+'ms');
});
test('애니팡팡고: 손댄 기록은 받지 않는다',async()=>{
 const {replayPop}=await load('replay.mjs'),seed=SEED+5,g=await play(seed,3),n=g.cleared+1,copy=()=>g.moves.map(m=>m.slice());
 assert.ok(replayPop(seed,g.moves,'timeout',n));
 assert.equal(replayPop(seed+1,g.moves,'timeout',n),null,'다른 판');
 assert.equal(replayPop(seed,g.moves,'clear',10),null,'안 깬 완주');
 assert.equal(replayPop(seed,g.moves,'timeout',n+1),null,'단계 부풀리기');
 assert.equal(replayPop(seed,g.moves.slice(1),'timeout',n),null,'빠진 수');
 let m=copy();m.push([...m.at(-1)]);assert.equal(replayPop(seed,m,'timeout',n),null,'목표를 넘은 뒤의 수');
 m=copy();[m[0],m[1]]=[m[1],m[0]];assert.equal(replayPop(seed,m,'timeout',n),null,'뒤섞인 시각');
 for(const bad of [null,[],[[1]],[['1',2,3]],[[0,1,2,3]],[[NaN,1,2]],[[500,-1,0]],[null]])assert.equal(replayPop(seed,bad,'timeout',1),null);
 assert.equal(replayPop(SEED-1,g.moves,'timeout',n),null);assert.equal(replayPop(seed,g.moves,'win',n),null);
});
async function tower(limit){
 const {default:CORE}=await load('tower-core.mjs');let s=CORE.initial(0);const trace=[];
 while(trace.length<limit){const top=s.blocks.at(-1),span=CORE.W-top.width,v=.095+Math.min(s.blocks.length-1,14)*.009;let t=(trace.at(-1)??-60)+60;
  while(t<60000&&Math.abs(CORE.movingX(span,s.move,t,v)-top.x)>4)t++;if(t>=60000)break;trace.push(t);s=CORE.drop(s,CORE.movingX(span,s.move,t,v),t);}
 return {trace,score:s.score,CORE,s};
}
test('1탄 블록 탑: 놓은 시각만으로 같은 점수가 나온다',async()=>{
 const {replayTower}=await load('replay.mjs'),g=await tower(400);
 assert.ok(g.score>3000);assert.deepEqual(replayTower(g.trace,60000,'time'),{score:g.score,played:60000});
 assert.equal(replayTower(g.trace,59000,'time'),null);assert.equal(replayTower(g.trace,g.trace.at(-1),'miss'),null);
 assert.equal(replayTower([100,120],60000,'time'),null,'너무 빠른 두 번');assert.deepEqual(replayTower([],60000,'time'),{score:0,played:60000});
 // 무너질 때까지 같은 간격으로 놓는다.
 const fall=[];let out=null;while(!out&&fall.length<200){fall.push((fall.at(-1)??0)+700);out=replayTower(fall,fall.at(-1),'miss');}
 assert.ok(out&&out.score>0&&out.played===fall.at(-1));assert.equal(replayTower([...fall,fall.at(-1)+700],60000,'time'),null,'무너진 뒤의 블록');
});
function memory(){
 const rounds=new Map(),scores=[];let n=0;
 const board=(game,player)=>{const all=scores.filter(s=>s.game===game).sort((a,b)=>b.score-a.score||a.n-b.n).map((s,i)=>({rank:i+1,nickname:s.nickname,score:s.score,player:s.player}));
  const plain=({player:_,...x})=>x,mine=all.find(s=>s.player===player);return {entries:all.slice(0,20).map(plain),mine:mine?plain(mine):null};};
 return {rounds,scores,elapsed:600000,
  async start(game,player,seed){const token='00000000-0000-4000-8000-'+String(++n).padStart(12,'0');rounds.set(token,{game,player,seed});return token;},
  async round(game,token,player){const r=rounds.get(token);return r&&r.game===game&&r.player===player?{seed:r.seed,elapsed_ms:this.elapsed}:null;},
  async board(game,player){return board(game,player);},
  async save(game,token,player,nickname,score){let row=scores.find(s=>s.game===game&&s.player===player&&s.nickname===nickname),saved=!row||score>row.score;
   if(!row)scores.push({game,player,nickname,score,n:++n});else if(saved)row.score=score;return {saved,mine:board(game,player).entries.find(e=>e.nickname===nickname)};}};
}
const ORIGIN='https://rollers765-eng.github.io',BASE='https://x.supabase.co/functions/v1/arcade-classic-rank/',ME='11111111-2222-4333-a444-555555555555';
async function server(){
 const {classicHandler}=await load('handler.mjs'),store=memory(),handle=classicHandler(store);
 const call=async(p,body,h={})=>{const r=await handle(new Request(BASE+p,{method:body?'POST':'GET',headers:{origin:ORIGIN,...(body?{'content-type':'application/json'}:{}),...h},...(body?{body:JSON.stringify(body)}:{})}));return {status:r.status,headers:r.headers,...await r.json()};};
 return {store,handle,call};
}
test('애니팡팡고 요청: 시작, 등록, 순위가 예전 서버와 같은 모양이다',async()=>{
 const {store,call}=await server();
 const round=await call('pop/round',{player:ME,rules:5});assert.ok(round.seed>=SEED&&Number.isSafeInteger(round.seed));
 const g=await play(round.seed,3),send=o=>call('pop/score',{player:ME,token:round.token,nick:'딸기용사',moves:g.moves,outcome:'timeout',reached:g.cleared+1,...o});
 store.elapsed=1000;assert.equal((await send()).status,422,'놀이보다 빨리 온 기록');store.elapsed=6e5;
 const saved=await send();assert.equal(saved.saved,true);assert.deepEqual(saved.mine,{rank:1,nickname:'딸기용사',score:g.total});
 assert.equal((await send()).saved,false,'같은 점수는 기존 최고 유지');
 assert.equal((await send({nick:'시발이'})).status,400);assert.equal((await send({nick:'하늘30123'})).status,400);
 assert.equal((await send({player:ME.replace('1111','2222')})).status,409,'남의 시작표');
 const board=await call('pop/rank?rules=5');assert.deepEqual(board.entries,[{rank:1,nickname:'딸기용사',score:g.total}]);assert.equal('week' in board||'closes' in board,false);
 assert.equal((await call('pop/round',{player:ME,rules:4})).status,400);
});
test('1탄 요청: 확인, 등록, 내 순위가 예전 서버와 같은 모양이다',async()=>{
 const {store,call}=await server(),g=await tower(20),{token}=await call('round',{player:ME});
 const proof={player:ME,token,trace:g.trace,end:60000,cause:'time'};
 const check=await call('score/check',proof);assert.deepEqual([check.eligible,check.rank,check.score],[true,1,g.score]);
 assert.equal((await call('score',{...proof,nick:'블록별17'})).saved,true);
 assert.equal((await call('score/check',proof)).reason,'personal');
 assert.equal((await call('rank',null,{'x-arcade-player':ME})).mine.nickname,'블록별17');assert.equal((await call('rank')).mine,undefined);
 assert.equal((await call('score/check',{...proof,trace:[]})).reason,'zero');
 store.scores.push(...Array.from({length:20},(_,i)=>({game:'tower',player:'p'+i,nickname:'n'+i,score:9e4,n:i})));store.scores.splice(0,1);
 assert.equal((await call('score/check',proof)).reason,'rank');
});
test('다른 사이트와 이상한 요청은 받지 않는다',async()=>{
 const {handle,call}=await server();
 assert.equal((await handle(new Request(BASE+'pop/rank',{headers:{origin:'https://evil.example'}}))).status,403);
 assert.equal((await handle(new Request(BASE+'pop/round',{method:'POST',body:'{}'}))).status,403);
 const pre=await handle(new Request(BASE+'rank',{method:'OPTIONS',headers:{origin:ORIGIN}}));assert.equal(pre.status,204);assert.match(pre.headers.get('access-control-allow-headers'),/apikey.*x-arcade-player/);
 assert.equal((await call('nothing')).status,404);assert.equal((await call('pop/score/check',{player:ME})).status,404);assert.equal((await call('round',{player:'x'})).status,400);
 assert.equal((await handle(new Request(BASE+'round',{method:'POST',headers:{origin:ORIGIN,'content-type':'application/json'},body:'x'.repeat(130000)}))).status,400);
});
