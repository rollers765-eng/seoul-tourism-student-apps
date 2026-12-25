const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');

// 11번 기록 의미(콤보·최대 콤보) 복구 회귀 검사 — 2026-12-25.
// - 스핀 콤보는 회전 진행 25%마다 1씩(기존 규칙). 키·포인터 유지 반박 틱은 표시만 하고 콤보를 올리지 않는다.
// - 롱노트 종료는 콤보를 더하지 않는다. 내부 반박 틱에서만 콤보가 오른다.
// - 새 판 시작에서 spinPrevZone을 비운다.

function spinSandbox(){
  const start=html.indexOf('const SPIN_TARGET_ROT='), end=html.indexOf('const holdGrace=');
  assert.ok(start>0&&end>start);
  const judged=[], els={};
  const $=id=>els[id]||(els[id]={classList:{add(){},remove(){},toggle(){}},style:{},textContent:''});
  const game={song:{spb:.5,edition:'shared-release'},spinZones:[{start:1,end:3,progress:0,done:false,announced:false}],
    spinIdx:-1,spinPrevZone:null,keyHeld:[false,false,false,false,false,true],padPointers:Array.from({length:6},()=>new Set()),
    earned:0,combo:0,maxCombo:0,gauge:0,vinylVel:0,laneFlash:[0,0,0,0,0,0],judgeText:'',judgeColor:'#fff',judgeLane:2,
    spinMeterOn:false,spinHot:false,spinPctShown:null,spinLabel:null,scratchAt:0};
  const g={game,pos:{v:1.5},clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),$,
    AudioEngine:{sfx(){}},spawnBurst(){},spawnParticles(){},spawnConfetti(){},spawnCo2Jet(){},updateHud(){},
    setJudge:(...a)=>judged.push(a),setTimeout:()=>0,approachTime:()=>4.6,matchMedia:()=>({matches:false})};
  g.judgePos=()=>g.pos.v;
  vm.runInNewContext(html.slice(start,end),g);
  return {g,game,judged};
}

test('11번 스핀 콤보는 회전 진행 25%마다 1씩만 오르고, 키 유지 반박 틱은 표시만 남긴다',()=>{
  const {g,game,judged}=spinSandbox();
  // 존 안에서 키를 누른 채 반박(0.25초) 틱을 여러 번 지나도 콤보는 그대로
  for(const jp of [1.3,1.6,1.9,2.2,2.5,2.8]) g.updateSpin(jp,0.016);
  assert.equal(game.combo,0,'held ticks must not add combo');
  assert.equal(game.maxCombo,0);
  assert.ok(judged.some(a=>a[0]==='삐끼삐끼'),'tick keeps its visual judgement text');
  assert.ok(game.earned>0,'held spin still earns the progress score');
  // 회전 진행 25%·50%·75%·100%에서만 콤보 +1 (최대 4)
  g.pos.v=1.5;
  for(const rot of [0.3,0.3,0.3,0.3]) g.addSpin(rot);
  assert.equal(game.combo,4);
  assert.equal(game.maxCombo,4);
  assert.equal(game.spinZones[0].done,true);
  assert.equal(Math.round(game.earned),3000);
  g.addSpin(0.3);
  assert.equal(game.combo,4,'finished zone never awards more combo');
});

test('11번 롱노트 종료 판정은 콤보를 더하지 않고, 내부 반박 틱에서만 콤보가 오른다',()=>{
  const start=html.indexOf('const holdGrace='), end=html.indexOf('function breakHold');
  assert.ok(start>0&&end>start);
  const judged=[];
  const game={song:{spb:.5},earned:0,combo:0,maxCombo:0,gauge:0,laneFlash:[0,0,0,0,0,0],held:[true,false,false,false,false,false],
    judgeText:'완벽!',judgeColor:'#ffe45c',judgeLane:0,milestoneCombo:0,milestoneAt:0,
    notes:[{t:1,hold:1,lane:0,state:'holding',tickIdx:0,tickCount:3,releaseAt:null,holdKind:'perfect',seen:true,seenFrames:5,firstSeenPos:0.5}]};
  const g={game,JUDGE_WINDOWS:{perfect:.05,good:.1,ok:.15},clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),
    sustainRefs:[game.notes[0],null,null,null,null,null],setSustainLight(){},spawnBurst(){},spawnParticles(){},
    spawnConfetti(){},applyMiss(){},setJudge:(...a)=>judged.push(a),performance:{now:()=>0}};
  vm.runInNewContext(html.slice(start,end),g);
  g.updateNotes(1.3);   // 첫 내부 틱
  g.updateNotes(1.8);   // 두 번째·세 번째 틱
  assert.equal(game.combo,3,'three interior ticks = +3');
  g.updateNotes(2.01);  // 종료 시각
  assert.equal(game.notes[0].state,'done');
  assert.equal(game.combo,3,'hold completion must not add combo');
  assert.equal(game.maxCombo,3);
  assert.equal(game.earned,600);
  assert.equal(judged.at(-1)[2],'끝까지 꾹, 롱노트 성공!');
});

test('11번 새 판 시작은 이전 판의 스핀 참조를 비우고, 끝난 스핀 안내는 한 번만 낸다',()=>{
  assert.match(html,/game\.spinIdx=-1;game\.spinPrevZone=null/);
  assert.match(html,/spinZones:\[\],spinIdx:-1,spinPrevZone:null/);
  const {g,game,judged}=spinSandbox();
  const prev={start:0,end:1,progress:.5,done:false,announced:true};
  game.spinZones=[{start:1,end:3,progress:0,done:false,announced:false}];
  game.spinPrevZone=prev;
  g.updateSpin(1.2,0.016);
  const ends=judged.filter(a=>a[2]&&a[2].startsWith('삐끼삐끼 종료'));
  assert.equal(ends.length,1);
  assert.equal(prev.endShown,true);
  g.updateSpin(1.3,0.016);
  assert.equal(judged.filter(a=>a[2]&&a[2].startsWith('삐끼삐끼 종료')).length,1,'end notice is shown once');
});
