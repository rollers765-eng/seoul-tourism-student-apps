const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
// 브라우저의 <script>처럼 차례로 불러온다
for(const f of ['course','physics','race'])vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../seogwang-rally/js',f+'.js'),'utf8'),{filename:f+'.js'});
const C=globalThis.RallyCourse,P=globalThis.RallyPhysics,R=globalThis.RallyRace;
const course=C.makeCourse(),DT=1/120;
const idle={steer:0,throttle:0,brake:0,hand:false,boost:false};
const edge=(b,x,z)=>Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w/2),Math.max(0,Math.abs(z-b.z)-b.d/2));

test('코스 길이, 오르막, 경사',()=>{
 assert.ok(course.length>1700&&course.length<2200,'length '+course.length);
 const gate=course.path.find(p=>p.name==='정문'),climb=course.at(course.finish).h-gate.h;
 assert.ok(climb>40&&climb<55,'climb '+climb);
 for(let i=1;i<course.path.length;i++){const a=course.path[i-1],b=course.path[i],g=Math.abs(b.h-a.h)/(b.d-a.d);assert.ok(g<=.32,'grade '+g+' at '+b.d);}
});
test('학교 건물 순서대로 지난다',()=>{
 const seen=[];for(const p of course.path)if(seen.at(-1)!==p.name)seen.push(p.name);
 const want=['정문','사랑관','소망관','운동장','체육관','믿음관','급식실'];
 assert.deepEqual(seen.filter(n=>want.includes(n)),want);
});
test('길이 건물과 겹치지 않는다',()=>{
 for(const p of course.path)for(const b of course.buildings)assert.ok(edge(b,p.x,p.z)>p.half+5,`${b.name} at ${p.d.toFixed(0)}: ${edge(b,p.x,p.z).toFixed(1)}`);
});
test('떨어진 구간의 길끼리 겹치지 않는다',()=>{
 for(let i=0;i<course.path.length;i+=4)for(let j=i+4;j<course.path.length;j+=4){const a=course.path[i],b=course.path[j];
  if(b.d-a.d<90)continue;assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>a.half+b.half+10,`${a.d.toFixed(0)}-${b.d.toFixed(0)}`);}
});
test('nearest는 진행 방향 오른쪽을 양수로 준다',()=>{
 const p=course.at(500),n=course.nearest(p.x-p.tz*3,p.z+p.tx*3);
 assert.ok(Math.abs(n.d-500)<2);assert.ok(Math.abs(n.offset-3)<.3,'offset '+n.offset);
});
function drive(car,input,sec){for(let t=0;t<sec;t+=DT)P.step(car,typeof input==='function'?input(t):input,course,DT);return car;}
test('가속하면 앞으로, 오른쪽 조향은 오른쪽으로',()=>{
 const a=P.makeCar(P.CARS[0],course,60,0);drive(a,{...idle,throttle:1},2);assert.ok(a.d>70);
 const b=P.makeCar(P.CARS[0],course,60,0);drive(b,{...idle,throttle:1},1.5);const before=b.offset;drive(b,{...idle,throttle:1,steer:1},.7);assert.ok(b.offset>before+.4,'offset '+(b.offset-before));
});
test('핸드브레이크 드리프트가 부스트를 채운다',()=>{
 const d=course.path.find(p=>p.name==='운동장').d+30;
 const run=hand=>{const c=P.makeCar(P.CARS[0],course,d,0);c.vx=Math.sin(c.yaw)*24;c.vz=Math.cos(c.yaw)*24;c.boost=0;let slip=0;for(let t=0;t<1.1;t+=DT){P.step(c,{...idle,throttle:1,steer:-1,hand:hand&&t<.5},course,DT);slip=Math.max(slip,Math.abs(c.slip));}return {slip,boost:c.boost};};
 const a=run(true),b=run(false);assert.ok(a.slip>b.slip+.1,`${a.slip} ${b.slip}`);assert.ok(a.boost>b.boost&&a.boost>.03,'boost '+a.boost);
});
test('아무렇게나 몰아도 울타리 안에 있다',()=>{
 let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
 for(let k=0;k<4;k++){const c=P.makeCar(P.CARS[k*2],course,80+k*400,0);let input=idle;
  for(let i=0;i<60*120;i++){if(i%50===0)input={steer:rnd()*2-1,throttle:rnd()>.15?1:0,brake:rnd()>.9?1:0,hand:rnd()>.8,boost:rnd()>.5};P.step(c,input,course,DT);
   assert.ok(Number.isFinite(c.x+c.y+c.z+c.vx+c.vz+c.yaw));const p=course.at(c.d);assert.ok(Math.abs(c.offset)<=p.half+C.MARGIN+.6,`offset ${c.offset} d ${c.d}`);}}
});
test('울타리에 박아도 후진으로 나온다',()=>{
 const c=P.makeCar(P.CARS[0],course,300,0);c.yaw+=Math.PI/2;drive(c,{...idle,throttle:1},4);const x=c.x,z=c.z;drive(c,{...idle,brake:1},4);assert.ok(Math.hypot(c.x-x,c.z-z)>10);
});
function lap(level){const r=R.makeRace({course,carIndex:0,mode:'time',level});r.player.push=R.PACE[level];for(let i=0;i<120*200&&r.phase!=='done';i++)r.update(r.phase==='race'?P.aiInput(r.player,course,R.SKILL[level],r.cars):idle,DT);assert.equal(r.phase,'done');return r.time;}
test('AI가 세 난이도 모두 완주하고 기록이 목표 안이다',()=>{
 const t=[0,1,2].map(lap);console.log('AI 기록',t.map(v=>v.toFixed(1)).join(' / '));
 assert.ok(t[1]>=60&&t[1]<=80,'normal '+t[1]);assert.ok(t[0]-t[2]>=6,'난이도 차이');assert.ok(t[1]<t[0]&&t[2]<t[1]);
});
test('8대가 함께 달려도 모두 완주한다',()=>{
 const r=R.makeRace({course,carIndex:2,mode:'race',level:1});assert.equal(r.cars.length,8);
 for(let i=0;i<120*150&&!(r.cars.every(c=>c.finish)&&r.time>r.player.finish+1);i++)r.update(P.aiInput(r.player,course,.85,r.cars),DT);
 assert.ok(r.cars.every(c=>c.finish),r.cars.map(c=>c.d.toFixed(0)).join());
 const mine=r.results().find(v=>v.isPlayer);assert.equal(mine.time,r.player.finish);assert.ok(r.time>mine.time,'완주 뒤 시계가 더 가도 내 기록은 그대로');
 assert.deepEqual(r.results().map(v=>v.rank),[1,2,3,4,5,6,7,8]);
});
test('경주 규칙',()=>{
 const make=()=>R.makeRace({course,carIndex:0,mode:'time',level:1}),go={...idle,throttle:1};
 let r=make();assert.equal(r.cars.length,1);const d0=r.player.d;r.update(go,.1);r.update(go,.1);assert.equal(r.phase,'count');assert.ok(Math.abs(r.player.d-d0)<.1);
 r=make();while(r.phase==='count')r.update(idle,.1);const t=r.time;r.update(go,30);assert.ok(r.time-t<=.1001);
 for(let i=0;i<80;i++)r.update({...idle,brake:1},.1);assert.equal(r.phase,'race');assert.ok(!r.player.finish);
 r.player.d=500;P.reset(r.player,course);r.player.yaw+=Math.PI;for(let i=0;i<40;i++)r.update(go,.1);assert.equal(r.phase,'race');assert.ok(r.wrongWay);
});
