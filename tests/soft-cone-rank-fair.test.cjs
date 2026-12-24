// 5번 소프트콘: 같은 그림 반복과 저절로 그려진 원은 순위에 받지 않고, 손으로 그린 원은 막지 않는다.
const {test}=require('node:test');const assert=require('node:assert/strict');const path=require('node:path');
const root=path.join(__dirname,'..'),fn=f=>import(path.join(root,'supabase/functions/soft-cone-rank-v3',f));
let seed=7;const rnd=()=>(seed=seed*48271%2147483647)/2147483647,gauss=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(6.28318*rnd());
const pack=pts=>{const f=[];for(const [x,y] of pts){const l=f.at(-1);if(l&&l[0]===x&&l[1]===y)l[2]++;else f.push([x,y,1]);}return {version:3,frames:f};};
async function draw(step,ticks=1150){const {quantize}=await import(path.join(root,'soft-cone/physics.mjs'));const pts=[];let a=-Math.PI/2;for(let i=0;i<ticks;i++){const {r,w}=step(i,i/ticks,a);a+=w/60;pts.push(quantize(Math.cos(a)*r,Math.sin(a)*r));}return pack(pts);}
// 손 흔들림: 반지름과 빠르기가 천천히 흔들리고, 원이 조금 찌그러진다.
const hand=(rough,wobble)=>{let dr=0,dw=0;return (i,t,a)=>{dr=dr*.94+gauss()*rough*.34;dw=dw*.94+gauss()*wobble*.34;return {r:(.6-.06*t)*(1+dr+rough*Math.cos(2*a)),w:4.4*(1+dw)};};};

test('방향키를 누르고만 있어 생긴 원은 자동으로 본다',async()=>{
 const {isAutomatic}=await fn('drawing-check.mjs');
 for(const w of [4.4,-4.4,3.2,5.5])assert.equal(isAutomatic(await draw(()=>({r:.58,w}))),true,'빠르기 '+w);
 assert.equal(isAutomatic(await draw(i=>({r:.58,w:i<40?0:4.4}))),true,'늦게 누른 방향키');
 assert.equal(isAutomatic(await draw(i=>({r:.58,w:i%50<35?4.4:0}))),true,'눌렀다 뗐다 한 방향키');
 assert.equal(isAutomatic(await draw((i,t)=>({r:.62-.12*t,w:4.4}))),true,'고르게 작아지는 원');
});
test('손으로 그린 원은 아주 침착해도 막지 않는다',async()=>{
 const {isAutomatic}=await fn('drawing-check.mjs');let blocked=0;
 for(const [r,w] of [[.03,.06],[.04,.08],[.06,.12],[.1,.2]])for(let i=0;i<250;i++)if(isAutomatic(await draw(hand(r,w),600+Math.floor(rnd()*900))))blocked++;
 assert.equal(blocked,0,'1000판 중 막힌 판');
});
test('같은 그림은 나누어 적어도 같은 지문, 한 점만 달라도 다른 지문',async()=>{
 const {fingerprint}=await fn('drawing-check.mjs');const a={frames:[[1,2,5],[3,4,1]]};
 assert.equal(await fingerprint(a),await fingerprint({frames:[[1,2,2],[1,2,3],[3,4,1]]}));
 assert.notEqual(await fingerprint(a),await fingerprint({frames:[[1,2,5],[3,5,1]]}));assert.match(await fingerprint(a),/^[0-9a-f]{64}$/);
});
test('서버: 첫 등록은 받고, 다른 기기의 같은 그림은 409, 자동 원은 422, 같은 판 다시 보내기는 그대로',async()=>{
 const {rankHandler}=await fn('handler.mjs');const {replayMonthly}=await import(path.join(root,'soft-cone/monthly-rules.mjs'));
 const used=new Map(),saves=[];const handler=rankHandler({top:async()=>[],save:async r=>{const id=r.p_device+r.p_attempt,old=used.get(r.p_drawing);if(old&&old!==id)return 'duplicate';used.set(r.p_drawing,id);saves.push(r);return 'saved';}});
 const post=(device,attempt,proof)=>handler(new Request('https://x/f',{method:'POST',headers:{origin:'https://rollers765-eng.github.io','content-type':'application/json'},body:JSON.stringify({action:'submit',device,attempt,nickname:'시험이',proof})}));
 let proof=null;for(let i=0;i<60&&!proof;i++){const p=await draw(hand(.04,.08),900);if(replayMonthly(p))proof=p;}assert.ok(proof,'성공한 손 그림');
 const d1='11111111-1111-4111-8111-111111111111',d2='22222222-2222-4222-8222-222222222222',a1='33333333-3333-4333-8333-333333333333',a2='44444444-4444-4444-8444-444444444444';
 let r=await post(d1,a1,proof);assert.equal(r.status,200);assert.equal((await r.json()).saved,true);
 r=await post(d1,a1,proof);assert.equal(r.status,200);
 r=await post(d2,a2,proof);assert.equal(r.status,409);assert.equal(r.headers.get('access-control-allow-origin'),'https://rollers765-eng.github.io');
 const auto=await draw(()=>({r:.58,w:4.4}),1000);assert.ok(replayMonthly(auto),'예전에는 통과하던 자동 원');
 const n=saves.length;r=await post(d2,a2,auto);assert.equal(r.status,422);assert.equal(saves.length,n);
});
