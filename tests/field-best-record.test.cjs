const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const test=require('node:test');
const vm=require('node:vm');

// 9번 땅따먹기 — 별명 없이도 최고 점령률 자동 저장 + 첫 방문 스토리 라벨.
const source=readFileSync(join(__dirname,'../field/game.js'),'utf8');
const winsSrc=source.slice(source.indexOf('const recordWins='),source.indexOf('function savedBest()'));
const labelSrc=source.slice(source.indexOf('const fixStartLabel='),source.indexOf("let kind='single'"));

function recordWins(){
 const ctx={};vm.createContext(ctx);vm.runInContext(winsSrc,ctx);return vm.runInContext('recordWins',ctx);
}

test('최고 점령률은 점령률이 높을 때, 같으면 점수가 높을 때만 갱신한다',()=>{
 const wins=recordWins();
 assert.equal(wins(37.4,900,null),true);
 assert.equal(wins(37.4,900,{area:37.4,score:900}),false);
 assert.equal(wins(40.2,800,{area:37.4,score:900}),true);
 assert.equal(wins(30,800,{area:37.4,score:900}),false);
 assert.equal(wins(37.4,901,{area:37.4,score:900}),true);
 assert.equal(wins(37.4,899,{area:37.4,score:900}),false);
});

function labelCtx(){
 const els={start:{textContent:'',title:''},firstVisitNote:{hidden:true}};
 const ctx={$:id=>els[id],els};
 vm.createContext(ctx);
 vm.runInContext("let first=true, kind='single';",ctx);
 vm.runInContext(labelSrc,ctx);
 return ctx;
}

test('첫 방문이라도 스토리 모드는 「12초 연습부터」가 아니라 스토리 시작 라벨을 쓴다',()=>{
 const ctx=labelCtx();
 vm.runInContext("kind='single'; first=true; fixStartLabel();",ctx);
 assert.equal(ctx.els.start.textContent,'12초 연습부터');
 assert.equal(ctx.els.firstVisitNote.hidden,false);
 vm.runInContext("kind='story'; fixStartLabel();",ctx);
 assert.equal(ctx.els.start.textContent,'스토리 시작');
 assert.equal(ctx.els.firstVisitNote.hidden,true);
 assert.doesNotMatch(ctx.els.start.title,/12초만 연습/);
 vm.runInContext("kind='team'; fixStartLabel();",ctx);
 assert.equal(ctx.els.start.textContent,'12초 연습부터');
 assert.equal(ctx.els.firstVisitNote.hidden,false);
});

test('첫 방문 이후에는 어느 모드든 「경기 시작」 라벨을 쓴다',()=>{
 const ctx=labelCtx();
 vm.runInContext("first=false; kind='story'; fixStartLabel();",ctx);
 assert.equal(ctx.els.start.textContent,'경기 시작');
 assert.equal(ctx.els.firstVisitNote.hidden,true);
 vm.runInContext("kind='single'; fixStartLabel();",ctx);
 assert.equal(ctx.els.start.textContent,'경기 시작');
});

test('결과 화면은 별명 저장 없이 이 기기 최고 점령률을 자동 저장하고, 원격 제출은 하지 않는다',()=>{
 assert.match(source,/const autoBest=recordWins\(myArea,p\.score,prevBest\);/);
 assert.match(source,/if\(autoBest\)\{[\s\S]{0,260}put\(key,store\);savedBest\(\);/);
 assert.match(source,/autoSavedBest=autoBest;/);
 // 별명 규칙: 저장 버튼을 눌렀을 때 기존 validName 검사를 그대로 거치고, 그때만 이름이 붙는다.
 assert.match(source,/if\(!validName\(name\)\)\{setText\('saveStatus'/);
 assert.match(source,/const attach=autoSavedBest&&best&&area===best\.area&&p\.score===best\.score;/);
 const autoBlock=source.slice(source.indexOf('const autoBest='),source.indexOf('autoSavedBest=autoBest;'));
 assert.doesNotMatch(autoBlock,/fetch|XMLHttpRequest|sendBeacon|supabase/i);
 // 모드 선택을 바꿀 때도 라벨을 다시 계산한다.
 assert.match(source,/fixStartLabel\(\);\n \}/);
});
