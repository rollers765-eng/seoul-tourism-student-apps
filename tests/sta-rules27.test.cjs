// 4번 서광 타워: 27판 규칙(멈춤 풀기·선택 출발)과 화면/서버 엔진이 같은지 본다.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path');
const root=process.env.APP_DIR||path.join(__dirname,'..'),at=p=>path.join(root,p),read=p=>fs.readFileSync(at(p),'utf8');
const load=()=>Promise.all([import(at('supabase/functions/sta-solo-v1/core.mjs')),import(path.join(__dirname,'../supabase/functions/sta-solo-v1/test/bot.mjs'))]);
const spread={spread:true,delay:.6},calm={spread:true,delay:1.5},model={spread:false,delay:1};
// 고치기 전 엔진으로 계산한 값
const GOLDEN=[[1,'2026-W52',model,1820,6965],[2,'2026-W52',calm,2335,7420],[3,'2026-W52',calm,2205,7697],[4,'2026-W52',model,5370,12312],[5,'2027-W01',calm,5235,13800]];

test('화면·단판 서버·누적 서버가 같은 엔진을 쓴다',()=>{
 const solo=read('supabase/functions/sta-solo-v1/core.mjs');
 assert.equal(read('supabase/functions/sta-campaign-v8/core.mjs'),solo);
 const engine=solo.slice(0,solo.indexOf('\nexport {')).replace(/^const DEFAULT_STAGE=.*$/m,'').trim().split('\n').filter(Boolean);
 const html=new Set(read('sta/index.html').split('\n'));
 assert.deepEqual(engine.filter(l=>!html.has(l)),[]);
});
test('예전 규칙(26판)으로 보낸 기록은 전과 같은 점수로 계산된다',async()=>{
 const [m,{play}]=await load();
 for(const [stage,week,opt,score,tick] of GOLDEN){const r=play(m,week,stage,26,opt);assert.deepEqual([r.done,r.score,r.tick],['success',score,tick],stage+'/'+week);}
});
test('서로 기다리며 멈추던 공항이 풀려 끝까지 갈 수 있다',async()=>{
 const [m,{play}]=await load();
 for(const [stage,week,opt] of [[2,'2027-W02',calm],[3,'2026-W53',spread],[4,'2027-W05',spread],[4,'2026-W53',spread],[4,'2026-W52',calm]]){
  assert.equal(play(m,week,stage,26,opt).done,'incomplete','예전 규칙은 실패하던 판 '+stage+'/'+week);
  const r=play(m,week,stage,27,opt);assert.equal(r.done,'success',stage+'/'+week);assert.ok(r.frozen<=20,'정지 '+r.frozen+'초');
 }
});
test('막판 추가 출발은 보내도 끝까지 선택이고, 시간 안에 뜨면 점수를 준다',async()=>{
 const [m,{play}]=await load();
 assert.equal(play(m,'2026-W52',3,26,model).done,'incomplete');
 assert.equal(play(m,'2026-W52',3,27,model).done,'success');
 const a=play(m,'2027-W01',1,26,model),b=play(m,'2027-W01',1,27,model);
 assert.deepEqual([b.done,b.score],[a.done,a.score]);
});
test('단판 서버는 새 규칙과 예전 규칙 기록을 각각 맞게 확인한다',async()=>{
 const [m,{play}]=await load();const {verifiedSolo}=await import(at('supabase/functions/sta-solo-v1/verify-solo.mjs'));
 const r=play(m,'2027-W05',4,27,spread);
 assert.deepEqual(verifiedSolo('2027-W05',4,r.s.log,27),{score:r.score,clear:r.s.clear,ticks:r.tick});
 assert.equal(verifiedSolo('2027-W05',4,r.s.log),null);
 const old=play(m,'2027-W01',1,26,model);assert.equal(verifiedSolo('2027-W01',1,old.s.log).score,old.score);
});
test('누적 서버는 26판으로 시작해 27판으로 이어 깬 기록도 받는다',async()=>{
 const [m,{play}]=await load();const {verifiedCampaign}=await import(at('supabase/functions/sta-campaign-v8/verify.mjs'));
 const week='2027-W01',modes=[26,27,27,27,27],R=modes.map((v,i)=>play(m,week,i+1,v,model));
 assert.deepEqual(R.map(r=>r.done),Array(5).fill('success'));
 assert.deepEqual(verifiedCampaign(week,R.map(r=>r.s.log),27,0,1,modes),{score:R.reduce((s,r)=>s+r.score,0),clear:R.reduce((s,r)=>s+r.s.clear,0)});
});
test('누적 등록은 공항별 확인표로 받고, 고치거나 섞은 확인표는 거절한다',async()=>{
 const [m,{play}]=await load();const V=await import(at('supabase/functions/sta-campaign-v8/verify.mjs')),Q=await import(at('supabase/functions/sta-campaign-v8/receipt.mjs'));
 const week='2027-W01',who={week,device:'a',token:'t'},list=[],R=[];
 for(let stage=1;stage<=5;stage++){const r=play(m,week,stage,27,model);R.push(r);list.push(await Q.makeReceipt('secret',{...who,stage,mode:27,...V.verifiedStage(week,stage,r.s.log,27)}));}
 const total=V.campaignTotal(await Q.readReceipts('secret',who,JSON.parse(JSON.stringify(list))));
 assert.deepEqual(total,V.verifiedCampaign(week,R.map(r=>r.s.log),27,0,1,Array(5).fill(27)));
 const bad=(change,w=who,key='secret')=>{const x=JSON.parse(JSON.stringify(list));change(x);return Q.readReceipts(key,w,x);};
 assert.equal(await bad(x=>{x[4].score+=1;}),null);
 assert.equal(await bad(x=>{x[1]=x[0];}),null);
 assert.equal(await bad(x=>{x.pop();}),null);
 assert.equal(await bad(()=>{},{...who,device:'b'}),null);
 assert.equal(await bad(()=>{},{...who,week:'2027-W02'}),null);
 assert.equal(await bad(()=>{},who,'other'),null);
});
