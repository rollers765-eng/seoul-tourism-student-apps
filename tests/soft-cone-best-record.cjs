const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const test=require('node:test');
const vm=require('node:vm');

// 5번 소프트콘 기기 「내 최고」 — 2026-12-18 형상 비중 상향(옛 기준 500→새 기준 1,500원) 전후로
// 금액 눈금이 달라졌다. 옛 기준 기록(v3)은 보존만 하고, 새 기준 기록(v4)과 직접 비교하지 않는다.
const source=readFileSync(join(__dirname,'../soft-cone/ui.mjs'),'utf8');
const start=source.indexOf('const deviceStorage=');
const end=source.indexOf('let autoName=null');
const block=source.slice(start,end);

function setup(seed={}){
 const data=new Map(Object.entries(seed));
 const ctx={
  localStorage:{
   getItem:key=>data.has(key)?data.get(key):null,
   setItem:(key,value)=>data.set(key,String(value)),
   removeItem:key=>data.delete(key)
  }
 };
 vm.createContext(ctx);
 vm.runInContext(block,ctx);
 return {ctx,data};
}

test('옛 기준 기록(v3)만 있으면 새 기준 금액과 비교해 가짜 「내 신기록!」을 띄우지 않는다',()=>{
 const {ctx}=setup({'watdaga-soft-public-best-v3':'6250'});
 assert.equal(vm.runInContext('best',ctx),0);
 assert.equal(vm.runInContext('legacyBest',ctx),6250);
 const verdict=ctx.judgeBest(3000);
 assert.equal(verdict.improved,true);
 assert.equal(verdict.firstUnderNewRule,true);
 assert.equal(verdict.next,3000);
});

test('기록이 아예 없는 첫 성공은 기존처럼 「내 신기록!」로 판정한다',()=>{
 const {ctx}=setup({});
 const verdict=ctx.judgeBest(650);
 assert.equal(verdict.improved,true);
 assert.equal(verdict.firstUnderNewRule,false);
 assert.equal(verdict.next,650);
});

test('새 기준 기록(v4)이 있으면 옛 기준 기록은 비교에 쓰지 않는다',()=>{
 const {ctx}=setup({'watdaga-soft-public-best-v3':'6250','watdaga-soft-public-best-v4':'4000'});
 assert.equal(ctx.judgeBest(3500).improved,false);
 assert.equal(ctx.judgeBest(3990).improved,false);
 const verdict=ctx.judgeBest(4500);
 assert.equal(verdict.improved,true);
 assert.equal(verdict.firstUnderNewRule,false);
 assert.equal(verdict.next,4500);
});

test('기록 값이 비정상(0·음수·NaN)이면 기록 없음으로 다룬다',()=>{
 const {ctx}=setup({'watdaga-soft-public-best-v3':'-100','watdaga-soft-public-best-v4':'oops'});
 assert.equal(vm.runInContext('best',ctx),0);
 assert.equal(vm.runInContext('legacyBest',ctx),0);
 assert.equal(ctx.judgeBest(0).improved,false);
});

test('ui.mjs는 새 기준 키(v4)에만 저장하고 옛 기준 기록 키(v3)는 덮어쓰거나 지우지 않는다',()=>{
 assert.match(source,/scoreStorage='watdaga-soft-public-best-v4'/);
 assert.match(source,/legacyScoreStorage='watdaga-soft-public-best-v3'/);
 assert.match(source,/localStorage\.setItem\(scoreStorage,/);
 assert.doesNotMatch(source,/localStorage\.setItem\(legacyScoreStorage/);
 assert.doesNotMatch(source,/removeItem\(['"]watdaga-soft-public-best-v3/);
 assert.match(source,/paintBest[\s\S]*legacyBest/);
});
