// 1번 블록 탑 2: 누르는 순간 놓기, 두 번째 손가락, 그만둘 때 내 최고
const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');const {join}=require('node:path');const vm=require('node:vm');
const html=readFileSync(join(process.env.APP_DIR||join(__dirname,'..'),'block-tower-2/index.html'),'utf8');
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i,a);return html.slice(i,j);};
test('초점이 「블록 놓기」에 있어도 스페이스를 누르는 순간 놓고, 다른 버튼에서는 가로채지 않는다',()=>{
 const on={};let drops=0;const E={drop:{}},other={};E.drop.closest=()=>E.drop;other.closest=()=>other;
 const ctx={document:{addEventListener:(t,f)=>on[t]=f},E,s:{ended:null},drop:()=>drops++};vm.createContext(ctx);vm.runInContext(cut("document.addEventListener('keydown',e=>{","document.addEventListener('selectstart'"),ctx);
 let stopped=0;const key=(target,o={})=>({code:'Space',target,preventDefault(){stopped++;},...o});
 on.keydown(key(E.drop));assert.equal(drops,1);on.keydown(key(E.drop,{repeat:true}));assert.equal(drops,1);on.keyup(key(E.drop));assert.equal(stopped,3);
 on.keydown(key(other));assert.equal(drops,1);assert.equal(stopped,3);
});
test('「블록 놓기」는 다른 손가락이 닿아 있어도 눌리고, 다른 버튼은 전과 같다',()=>{
 const make=immediate=>{const on={};let n=0,t=0;const el={addEventListener:(k,f)=>on[k]=f,setPointerCapture(){},hasPointerCapture:()=>false};
  const ctx={performance:{now:()=>t}};vm.createContext(ctx);vm.runInContext(cut('function press(','press(E.start,onStartPress);'),ctx);ctx.press(el,()=>n++,150,immediate);
  return {down:(id,isPrimary)=>{t+=500;on.pointerdown({pointerId:id,isPrimary,pointerType:'touch',preventDefault(){}});},n:()=>n};};
 const a=make(true);a.down(1,true);a.down(2,false);assert.equal(a.n(),2);const b=make(false);b.down(2,false);assert.equal(b.n(),0);
});
test('그만둬도 내 최고를 넘은 점수는 기기에 남기고, 결과 직후 누른 키로 새 판이 시작되지 않는다',()=>{
 const quit=cut('function quitRound(){','let resultAt=');assert.match(quit,/const isRecord=players===1&&total>best;/);assert.match(quit,/localStorage\.setItem\(storeKey,String\(best\)\)/);
 assert.match(html,/if\(performance\.now\(\)-resultAt<600\) return;/);
});
test('무너지는 동안에는 새 판이 시작되지 않고, 판이 도는 동안에는 1인·2인을 바꿀 수 없다',()=>{
 assert.match(cut("if(type==='lives'&&fancy){",'else {'),/E\.start\.disabled=true;.*collapseAnim\(show\)/);
 assert.match(cut('const show=()=>{',"if(type==='lives'&&fancy)"),/lockMode\(false\)/);assert.match(cut('function quitRound(){','let resultAt='),/lockMode\(false\)/);
 assert.match(cut('async function beginRound(){','if(players===1) round='),/lockMode\(true\)/);
});
test('늦게 온 순위 번호는 바람이 처음 불기 전의 같은 1인 판에만 붙는다',()=>{
 const run=(s,id=1,r={seed:9})=>{const ctx={E:{mode:{}},s,roundId:1,rankedRound:null};vm.createContext(ctx);vm.runInContext(cut('function attachLate(','async function beginRound(){'),ctx);ctx.attachLate(id,r);return ctx;};
 const now={ended:null,players:1,maxFloor:9,rngState:5};let c=run(now);assert.equal(c.rankedRound.seed,9);assert.equal(c.s.rngState,9);
 for(const c of [run({...now,maxFloor:10}),run({...now,ended:'lives'}),run({...now,players:2}),run(now,2),run(now,1,null)]){assert.equal(c.rankedRound,null);assert.equal(c.s.rngState,5);}
});
