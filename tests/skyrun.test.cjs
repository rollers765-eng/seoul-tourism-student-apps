// 서광 스카이런(STS) v1 규칙 테스트: node tests/skyrun.test.cjs
const assert=require('node:assert/strict');
const R=require('../skyrun/rules.js');
const {C,COURSE}=R;
const DT=1/60;

function run(state,seconds,input){
 const events=[];
 for(let t=0;t<seconds&&state.phase!=='done';t+=DT){if(input)R.setInput(state,typeof input==='function'?input(state):input);events.push(...R.step(state,DT));}
 return events;
}
function place(state,x,y,z,yaw){state.pos={x,y,z};state.yaw=yaw;state.pitch=0;state.roll=0;state.axis={turn:0,climb:0};}
// 다음 링을 향해 조종하는 간단한 자동 조종사
function pilot(aim=0){
 return s=>{
  const ring=COURSE.rings[Math.min(s.next,COURSE.rings.length-1)];
  const want=Math.atan2(ring.x-s.pos.x,-(ring.z-s.pos.z));
  const dist=Math.hypot(ring.x-s.pos.x,ring.z-s.pos.z);
  return {turn:R.clamp(R.wrap(want-s.yaw)*2.4,-1,1),climb:R.clamp((ring.y+aim-s.pos.y)/Math.max(6,dist*.25)*1.6,-1,1),boost:s.boost>.5};
 };
}

// 1. 시작: 자막 동안 조작이 잠기고 타이머가 멈췄다가, 자막 뒤 조작이 열린다
{
 const s=R.createFlight();
 assert.equal(s.phase,'intro');
 const yaw0=s.yaw;
 const ev=run(s,C.INTRO-.05,{turn:1,climb:1,boost:true});
 assert.equal(s.phase,'intro');assert.equal(s.time,C.DURATION);
 assert.ok(Math.abs(s.yaw-yaw0)<1e-9,'자막 중에는 선회하지 않음');
 assert.equal(s.boost,1,'자막 중에는 부스트를 쓰지 않음');
 assert.ok(!ev.some(e=>e.type==='unlock'));
 const ev2=run(s,.2,{turn:0,climb:0,boost:false});
 assert.equal(s.phase,'play');assert.ok(ev2.some(e=>e.type==='unlock'));
 assert.ok(ev2.some(e=>e.type==='stage'&&e.name==='운동장'));
 console.log('ok 1 intro locks controls and timer, then unlocks');
}

// 2. 선회하면 기울고, 입력을 떼면 수평으로 돌아온다. 동시 입력(선회+부스트)이 된다
{
 const s=R.createFlight();run(s,C.INTRO+.1);
 place(s,-120,60,40,0);
 run(s,1.2,{turn:1,climb:0,boost:true});
 assert.ok(s.roll>.6,'오른쪽 선회 시 오른쪽으로 기울어짐: '+s.roll);
 assert.ok(s.yaw>.3,'오른쪽으로 방향이 바뀜');
 assert.ok(s.speed>C.BASE_SPEED+5,'선회하면서 부스트 가속: '+s.speed);
 assert.ok(s.boost<1,'부스트 게이지 감소');
 run(s,2.5,{turn:0,climb:0,boost:false});
 assert.ok(Math.abs(s.roll)<.03,'입력을 떼면 수평 복귀: '+s.roll);
 console.log('ok 2 bank, auto-level, simultaneous turn+boost');
}

// 3. 부스트 게이지는 다 쓰면 멈추고, 떼고 있으면 회복된다
{
 const s=R.createFlight();run(s,C.INTRO+.1);place(s,-150,70,60,0);
 run(s,3,{boost:true});
 assert.equal(s.boost,0);assert.equal(s.boosting,false);
 run(s,1,{boost:false});
 assert.ok(s.boost>.15&&s.boost<.2,'회복 '+s.boost);
 console.log('ok 3 boost gauge drains and refills');
}

// 4. 입력 초기화(화면 회전·탭 전환용)
{
 const s=R.createFlight();run(s,C.INTRO+.1);
 R.setInput(s,{turn:-1,climb:1,boost:true});R.step(s,DT);
 R.resetInput(s);
 assert.deepEqual(s.input,{turn:0,climb:0,boost:false});assert.deepEqual(s.axis,{turn:0,climb:0});assert.equal(s.boosting,false);
 console.log('ok 4 input reset clears held keys and touches');
}

// 5. 링 판정: 정중앙 통과, 일반 통과, 놓침과 콤보
function throughRing(s,index,dx,dy){
 const r=COURSE.rings[index];const fx=Math.sin(r.yaw),fz=-Math.cos(r.yaw),rx=Math.cos(r.yaw),rz=Math.sin(r.yaw);
 place(s,r.x-fx*8+rx*dx,r.y+dy,r.z-fz*8+rz*dx,r.yaw);s.safe=5;
 return run(s,.7);
}
{
 const s=R.createFlight();run(s,C.INTRO+.1);
 let ev=throughRing(s,0,0,0);
 let ring=ev.find(e=>e.type==='ring');
 assert.ok(ring&&ring.center,'정중앙');assert.equal(s.combo,1);assert.equal(ring.points,C.PASS_PTS+C.CENTER_PTS);
 ev=throughRing(s,1,4.5,0);ring=ev.find(e=>e.type==='ring');
 assert.ok(ring&&!ring.center,'일반 통과');assert.equal(s.combo,0);assert.equal(ring.points,C.PASS_PTS);
 ev=throughRing(s,2,0,1.5);ring=ev.find(e=>e.type==='ring');
 assert.ok(ring.center);assert.equal(s.combo,1);assert.equal(s.bestCombo,1);
 const before=s.score;
 ev=throughRing(s,3,12,0);
 assert.ok(ev.some(e=>e.type==='miss'),'링 밖으로 지나치면 놓침');
 assert.equal(s.combo,0,'놓치면 콤보만 초기화');assert.equal(s.score,before,'점수는 그대로');
 assert.equal(s.bestCombo,1);assert.equal(s.next,4);
 assert.ok(ev.some(e=>e.type==='stage'&&e.name==='이루어짐 체육관'),'다음 구간 안내');
 assert.equal(s.passed,3);assert.equal(s.centers,2);
 const chain=R.createFlight();run(chain,C.INTRO+.1);
 throughRing(chain,0,0,0);const two=throughRing(chain,1,0,0).find(e=>e.type==='ring');
 assert.equal(chain.combo,2);assert.equal(two.points,C.PASS_PTS+C.CENTER_PTS+C.COMBO_PTS);
 console.log('ok 5 center-only streak, ordinary pass and miss scoring');
}

// 6. 다음 링을 건너뛰고 그다음 링을 통과하면, 건너뛴 링은 놓침으로 처리
{
 const s=R.createFlight();run(s,C.INTRO+.1);
 const ev=throughRing(s,1,0,0);
 assert.deepEqual(ev.filter(e=>e.type==='miss'||e.type==='ring').map(e=>[e.type,e.index]),[['miss',0],['ring',1]]);
 console.log('ok 6 skipped ring counts as a miss');
}

// 7. 아이템 획득
{
 const s=R.createFlight();run(s,C.INTRO+.1);
 const it=COURSE.items[0];place(s,it.x,it.y,it.z+3,0);s.safe=5;
 const ev=run(s,.3);const got=ev.find(e=>e.type==='item');
 assert.ok(got);assert.equal(got.points,C.ITEM_PTS[it.kind]);assert.equal(s.score,got.points);
 assert.equal(run(s,.3).filter(e=>e.type==='item'&&e.index===0).length,0,'한 번만 획득');
 assert.ok(COURSE.items.some(i=>i.kind==='cone')&&COURSE.items.some(i=>i.kind==='badge'));
 console.log('ok 7 school items add points once');
}

// 8. 구름: 잠시 감속하고 콤보가 끊긴다(폭발·격추 없음)
{
 const s=R.createFlight();run(s,C.INTRO+.1);
 throughRing(s,0,0,0);assert.equal(s.combo,1);
 const cl=COURSE.clouds[0];place(s,cl.x,cl.y,cl.z+2,0);s.safe=5;
 const ev=run(s,.1);
 const hit=ev.find(e=>e.type==='cloud');
 assert.ok(hit&&hit.broke);assert.equal(s.combo,0);assert.ok(s.slow>0);
 run(s,.6);assert.ok(s.speed<C.BASE_SPEED*.8,'감속 '+s.speed);
 assert.ok(!ev.some(e=>e.type==='respawn'),'구름은 복귀시키지 않음');
 place(s,-150,70,60,0);run(s,3);assert.ok(s.speed>C.BASE_SPEED*.95,'감속은 잠시뿐');
 console.log('ok 8 cloud slows briefly and breaks combo');
}

// 9. 너무 낮거나 건물·지형에 닿으면 마지막 체크포인트로 복귀, 타이머는 계속
{
 const s=R.createFlight();run(s,C.INTRO+.1);
 throughRing(s,0,0,0);
 const cp=COURSE.rings[0];
 place(s,-140,4,40,0);s.safe=0;const t0=s.time;
 let ev=run(s,.05);
 assert.ok(ev.some(e=>e.type==='respawn'&&e.reason==='low'));
 assert.ok(Math.hypot(s.pos.x-cp.x,s.pos.z-cp.z)<3,'링 1 위치로 복귀');assert.equal(s.combo,0);
 assert.ok(s.time<t0,'타이머는 계속 흐름');
 const gym=R.BUILDINGS.find(b=>b.id==='gym');
 place(s,gym.x,gym.h-2,gym.z,0);s.safe=0;ev=run(s,.05);
 assert.ok(ev.some(e=>e.type==='respawn'&&e.reason==='building'),'체육관에 닿으면 복귀');
 place(s,0,R.groundHeight(0,-500)+2,-500,0);s.safe=0;ev=run(s,.05);
 assert.ok(ev.some(e=>e.type==='respawn'),'국사봉 지형에 닿으면 복귀');
 assert.ok(R.groundHeight(0,-500)>30);
 // 복귀 직후 무적 시간 동안은 다시 복귀하지 않음
 assert.ok(s.safe>0);
 console.log('ok 9 low altitude, building and terrain respawn at checkpoint');
}

// 10. 코스의 링이 건물 안에 있지 않고, 정해진 순서(운동장→체육관→후문→본관)를 따른다
{
 for(const r of COURSE.rings){
  assert.equal(R.hitBuilding({x:r.x,y:r.y-C.RING_R,z:r.z},0),null,'링 '+r.i+' 아래쪽이 건물과 겹치지 않음');
  assert.ok(r.y-C.RING_R>=R.groundHeight(r.x,r.z)+C.MIN_ALT,'링 '+r.i+'은 최저 고도 위');
 }
 assert.deepEqual([...new Set(COURSE.rings.map(r=>r.stage))],[0,1,2,3]);
 assert.deepEqual(R.STAGES,['운동장','이루어짐 체육관','후문 붉은 벽돌길','본관 상공']);
 for(const it of COURSE.items)assert.equal(R.hitBuilding(it,0),null);
 console.log('ok 10 course order and placements are flyable');
}

// 11. 자동 조종으로 60초 안에 완주할 수 있다(코스 길이 점검) + 완주 보너스
{
 const s=R.createFlight();
 const ev=run(s,80,pilot());
 const res=R.result(s);
 assert.equal(s.phase,'done');assert.equal(res.reason,'course','완주: '+JSON.stringify(res));
 assert.equal(res.passed,COURSE.rings.length,'모든 링 통과');
 assert.ok(res.timeBonus>0&&s.time>3,'남은 시간 '+s.time.toFixed(1));
 assert.equal(ev.filter(e=>e.type==='respawn').length,0,'자동 조종 중 복귀 없음');
 console.log('ok 11 autopilot clears the course in',(C.DURATION-s.time).toFixed(1)+'s, score',res.score);
}

// 12. 타이머 종료와 결과
{
 const s=R.createFlight();
 const ev=run(s,C.INTRO+C.DURATION+1,{turn:.25,climb:.1});
 assert.equal(s.phase,'done');assert.equal(R.result(s).reason,'time');assert.equal(s.time,0);
 assert.equal(ev.filter(e=>e.type==='end').length,1);
 assert.deepEqual(R.step(s,DT),[],'끝난 뒤에는 진행하지 않음');
 const res=R.result(s);for(const k of ['score','passed','total','centers','bestCombo'])assert.ok(k in res);
 console.log('ok 12 timer ends the run with a result');
}

// 13. 최고 점수 저장(localStorage)과 다시하기
{
 const mem=new Map(),storage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v))};
 assert.equal(R.readBest(storage),null);
 let r=R.saveBest(storage,{score:900,passed:5,centers:2,bestCombo:3});assert.ok(r.isNew);
 r=R.saveBest(storage,{score:400,passed:2,centers:0,bestCombo:1});assert.ok(!r.isNew);assert.equal(r.best.score,900);
 r=R.saveBest(storage,{score:1200,passed:7,centers:3,bestCombo:4});assert.ok(r.isNew);assert.equal(R.readBest(storage).score,1200);
 mem.set(R.BEST_KEY,'{broken');assert.equal(R.readBest(storage),null,'깨진 기록은 무시');
 const again=R.createFlight();assert.equal(again.score,0);assert.equal(again.next,0);assert.equal(again.phase,'intro');
 console.log('ok 13 best score saves only improvements; retry starts clean');
}
// 14. A miss advances the route but does not move the respawn checkpoint.
{
 const s=R.createFlight();run(s,C.INTRO+.1);
 const start={...s.checkpoint};
 let ev=throughRing(s,0,12,0);
 assert.ok(ev.some(e=>e.type==='miss'&&e.index===0));
 assert.equal(s.next,1);
 assert.deepEqual(s.checkpoint,start,'first miss keeps the starting checkpoint');
 throughRing(s,1,0,0);
 const cp={...s.checkpoint}, earned=s.score;
 assert.equal(cp.x,COURSE.rings[1].x);
 ev=throughRing(s,2,12,0);
 assert.ok(ev.some(e=>e.type==='miss'&&e.index===2));
 assert.deepEqual(s.checkpoint,cp,'later miss keeps the last cleared ring');
 place(s,-140,4,40,0);s.safe=0;ev=run(s,.05);
 assert.ok(ev.some(e=>e.type==='respawn'&&e.reason==='low'));
 assert.ok(Math.hypot(s.pos.x-cp.x,s.pos.z-cp.z)<3,'returned to the cleared ring');
 assert.equal(s.next,3);assert.equal(s.passed,1);assert.equal(s.score,earned);
 console.log('ok 14 missed rings do not change the checkpoint or duplicate score');
}
// 15. Missing the final ring does not end the flight or award a time bonus.
{
 const s=R.createFlight();run(s,C.INTRO+.1);
 const last=COURSE.rings.length-1;s.next=last;
 const miss=throughRing(s,last,12,0);
 assert.ok(miss.some(e=>e.type==='miss'));
 assert.equal(s.phase,'play');assert.equal(s.next,last);assert.equal(s.timeBonus,0);
 const clean=throughRing(s,last,0,0);
 assert.ok(clean.some(e=>e.type==='end'&&e.reason==='course'));
 assert.ok(s.timeBonus>0);
 console.log('ok 15 final miss stays playable; passing ends with a time bonus');
}
console.log('skyrun rules: all passed');
