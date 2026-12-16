// Compare GitHub Pages Pop (arg 1) to an exact Sites worker checkout (arg 2).
// Pure in-process play/replay; no network calls or leaderboard writes.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict'), path=require('node:path');
const src=fs.readFileSync(process.argv[2],'utf8'), dir=path.resolve(process.argv[3]);
const begin=src.indexOf('const POP=(()=>{'),end=src.indexOf("if(typeof module!=='undefined')module.exports=POP;",begin);
assert.ok(begin>=0&&end>begin);
const local={module:{exports:{}}};
vm.runInNewContext(src.slice(begin,end)+'module.exports=POP;',local);
const C=local.module.exports,S=require(path.join(dir,'pop-game.cjs')),server={POP:S};
vm.runInNewContext(fs.readFileSync(path.join(dir,'pop-rank-worker.mjs'),'utf8'),server);
const same=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const ms=[];let runs=0,clears=0,timeouts=0,turns=0;
for(let k=0;k<10;k++){
 const seed=C.SEED_V5+k+3913,moves=[];let total=0;
 for(let i=0;i<10;i++){
  const cs=C.stageRandom(seed,i),ss=S.stageRandom(seed,i);
  let cb=C.generate(cs),sb=S.generate(ss),ci=new Set(C.ices(seed)[i]),si=new Set(S.ices(seed)[i]), score=0;
  same(cb,sb);
  const limit=k<3?10:70;
  for(let j=0;j<limit&&score<C.goals(seed)[i];j++){
   const cm=C.hint(cb),sm=S.hint(sb);same(cm,sm);
   const t=performance.now(),cr=C.run(cb,cm,ci,cs);ms.push(performance.now()-t);
   const sr=S.run(sb,sm,si,ss);same(cr,sr);same([...cr.ice],[...sr.ice]);
   cb=cr.board;sb=sr.board;ci=cr.ice;si=sr.ice;
   const at=Math.min(59999,j*800+500);
   moves.push([i*60000+at,...cm]);score+=cr.score;total+=cr.score;turns++;
  }
  if(score<C.goals(seed)[i]||i===9){
   const outcome=score<C.goals(seed)[i]?'timeout':'clear';
   if(outcome==='timeout')timeouts++;else clears++;
   assert.equal(server.popRankReplay(seed,moves,outcome,i+1),total);runs++;break;
  }
  // If the next stage times out without making a move, keep all prior verified points.
  assert.equal(server.popRankReplay(seed,moves,'timeout',i+2),total);
 }
}
assert.ok(clears>0&&timeouts>0);
ms.sort((a,b)=>a-b);
console.log({runs,clears,timeouts,turns,runP95Ms:+ms[Math.floor(ms.length*.95)].toFixed(3),runMaxMs:+ms.at(-1).toFixed(3)});
