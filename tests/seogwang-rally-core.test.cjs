const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
// 브라우저의 <script>처럼 차례로 불러온다
for(const f of ['course','physics','race','alley','grand','meadow','skyport','store','jeju'])vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../seogwang-rally/js',f+'.js'),'utf8'),{filename:f+'.js'});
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
test('바퀴마다 랩타임을 재고 합은 완주 시간과 같다',()=>{
 for(const way of [course,alley,grand,meadow,skyport,store,jeju]){const r=R.makeRace({course:way,carIndex:3,mode:'time',level:1});while(r.phase!=='done'&&r.time<220)r.update(r.phase==='race'?P.aiInput(r.player,way,1,[]):idle,1/60);
  assert.equal(r.laps.length,way.laps,way.name);assert.ok(Math.abs(r.laps.reduce((a,b)=>a+b)-r.player.finish)<1e-6);assert.ok(r.laps.every(l=>l>25));}
});
test('열 대 가운데 상대 일곱 대를 겹치지 않게 고른다',()=>{assert.equal(P.CARS.length,10);assert.equal(new Set(P.CARS.map(c=>c.id)).size,10);assert.equal(new Set(P.CARS.map(c=>c.no)).size,10);
 for(const pick of [()=>0,()=>.5,()=>.9999,Math.random])for(let me=0;me<10;me++){const r=R.makeRace({course,carIndex:me,mode:'race',pick});assert.equal(r.cars.length,8);assert.equal(new Set(r.cars.map(c=>c.index)).size,8);assert.equal(r.player.index,me);}
});
test('핸드브레이크 드리프트가 부스트를 채운다',()=>{
 const d=course.path.find(p=>p.name==='운동장').d+30;
 const run=hand=>{const c=P.makeCar(P.CARS[0],course,d,0);c.vx=Math.sin(c.yaw)*24;c.vz=Math.cos(c.yaw)*24;c.boost=0;let slip=0;for(let t=0;t<1.1;t+=DT){P.step(c,{...idle,throttle:1,steer:-1,hand:hand&&t<.85},course,DT);slip=Math.max(slip,Math.abs(c.slip));}return {slip,boost:c.boost};};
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
// 플레이어 자리에도 같은 AI를 앉혀 상대 일곱 대의 완주 시간을 잰다
function rivals(way,level,best){const r=R.makeRace({course:way,carIndex:0,mode:'race',level,best}),hold=R.mates(way,1,best)[3].hold;while(r.time<200&&r.cars.some(c=>!c.finish)){r.player.hold=r.player.push=hold;r.player.boost=Math.min(1,r.player.boost+.08/60);r.update(r.phase==='count'?idle:P.aiInput(r.player,way,.9,r.cars),1/60);}return r.cars.filter(c=>!c.isPlayer).map(c=>c.finish).sort((x,y)=>x-y);}
test('상대 차는 내 요즘 기록과 비슷한 시간에 들어온다',()=>{
 for(const [way,best] of [[course,50],[alley,74]]){const [easy,normal,hard]=[0,1,2].map(l=>rivals(way,l,best));console.log(way.name,best,normal.map(v=>v.toFixed(1)).join(' '));
  for(const l of [easy,normal,hard])assert.ok(l[0]>0);assert.ok(normal[0]>best*.94&&normal[0]<best*1.08,'빠른 상대 '+normal[0]);assert.ok(normal[3]<best*1.13&&normal[6]<best*1.2,'가운데와 끝 '+normal[3]+' '+normal[6]);assert.ok(easy[3]>normal[3]&&hard[3]<normal[3]);}
});
test('기록이 빨라지면 상대도 빨라지고, 처음이거나 아주 느려도 정해진 범위 안이다',()=>{
 for(const way of [course,alley,grand,meadow,skyport,store,jeju]){assert.equal(way.pace.length,R.HOLD.length);assert.ok(way.pace.every((t,i)=>!i||t<way.pace[i-1]));const hold=b=>R.mates(way,1,b)[3].hold;assert.ok(hold(way.pace[6])>hold(way.pace[3])&&hold(way.pace[3])>hold(way.pace[1]));for(const b of [0,1,999])for(const l of [0,1,2])for(const m of R.mates(way,l,b))assert.ok(m.hold>=.3&&m.hold<=1.71,b+' '+m.hold);}
});
test('플레이어의 차에는 상대용 배율이 붙지 않는다',()=>{const r=R.makeRace({course,carIndex:0,mode:'race',level:2,best:46});for(let i=0;i<900;i++)r.update({...idle,throttle:1},1/60);assert.equal(r.player.hold,1);assert.equal(r.player.push,1);assert.ok(r.cars.some(c=>c.hold>1.2));});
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
// 사람은 키를 켜고 끄며 0.2초쯤 늦게 반응한다
function person(){const q=[];let t=0,next=0,cur={...idle,throttle:1};const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 return c=>{t+=DT;if(t>=next){next=t+.11;const v=Math.max(0,c.speed),p=course.at(c.d+7+v*.5),line=C.clamp(course.at(c.d+16+v*.5).curve*110,-1,1)*(p.half-3.5);
  const aim=Math.atan2(p.x-p.tz*line-c.x,p.z+p.tx*line-c.z),mv=v>6?Math.atan2(c.vx,c.vz):c.yaw,err=wrap(aim-c.yaw-c.yawRate*.15)*.6+wrap(aim-mv)*.4;
  let lim=99;for(let k=0;k<60;k+=6){const e=course.at(c.d+k);lim=Math.min(lim,Math.sqrt(P.GRIP[e.surface]*.88/Math.max(.004,Math.abs(e.curve))+18*k));}
  q.push([t+.22,{...idle,steer:err>.07?-1:err<-.07?1:0,throttle:v<lim?1:0,brake:v>lim+2?1:0}]);}
  while(q.length&&q[0][0]<=t)cur=q.shift()[1];return cur;};}
test('반응이 늦은 키보드 운전자도 길 위를 달린다',()=>{
 for(const carIndex of [0,4,6]){const r=R.makeRace({course,carIndex,mode:'time',level:1}),key=person();let grass=0;while(r.phase!=='done'&&r.time<120){r.update(r.phase==='race'?key(r.player):idle,DT);if(Math.abs(r.player.offset)>course.at(r.player.d).half+.6)grass+=DT;}
  assert.equal(r.phase,'done');assert.ok(grass<3,P.CARS[carIndex].name+' 풀밭 '+grass.toFixed(1)+'초');}
});
test('핸들을 놓으면 0.2초 안에 회전이 멎는다',()=>{
 const c=P.makeCar(P.CARS[0],course,100,0);c.vx=Math.sin(c.yaw)*28;c.vz=Math.cos(c.yaw)*28;drive(c,{...idle,throttle:1,steer:1},.4);const peak=Math.abs(c.yawRate);drive(c,{...idle,throttle:1},.2);assert.ok(Math.abs(c.yawRate)<peak*.2,c.yawRate+' / '+peak);
});
test('핸들 도움은 플레이어에게만, 쉬울수록 크게',()=>{
 const a=[0,1,2].map(level=>{const r=R.makeRace({course,carIndex:0,mode:'race',level});assert.ok(r.cars.every(c=>c.isPlayer||!c.assist));return r.player.assist;});assert.ok(a[0]>a[1]&&a[1]>a[2]);
});

/* 2코스 골목 랠리 */
const alley=C.makeCourse(1);
test('골목은 두 바퀴 도는 고리이고 이음매가 없다',()=>{
 assert.equal(alley.laps,2);const a=alley.track[0],b=alley.track.at(-1);
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.01&&Math.abs(a.h-b.h)<.01);
 for(let i=1;i<alley.path.length;i++){const a=alley.path[i-1],b=alley.path[i],l=b.d-a.d;assert.ok(l>0&&Math.hypot(b.x-a.x,b.z-a.z)<l*1.05,'gap '+b.d);assert.ok(Math.abs(b.h-a.h)/l<=.3,'grade '+b.d);}
 assert.ok(Math.abs(alley.finish-alley.start-2*alley.lap)<2);
});
test('골목 구간 순서와 1코스가 그대로인지',()=>{
 const seen=[];for(const p of alley.track)if(seen.at(-1)!==p.name)seen.push(p.name);
 for(const n of ['은천로','시장 골목','빌라 골목','고갯길','후문','내리막 골목'])assert.ok(seen.includes(n),n);
 assert.equal(course.laps,1);assert.equal(course.track,course.path);assert.deepEqual([P.GRIP.road,P.GRIP.brick,P.GRIP.dirt,P.GRIP.grass],[21.4,20,16.4,12.4]);
});
test('집은 담장을 넘지 않고 서로 겹치지 않는다',()=>{
 const A=globalThis.RallyAlley,{homes}=A.plan(alley);assert.ok(homes.length>120,'homes '+homes.length);
 for(const h of homes)assert.ok(A.room(alley,h)>.5,h.zone+' '+h.d.toFixed(0));
 for(let i=0;i<homes.length;i++)for(let j=i+1;j<homes.length;j++)assert.ok(Math.hypot(homes[i].x-homes[j].x,homes[i].z-homes[j].z)>6,i+'-'+j);
 for(const n of Object.keys(A.ZONES))assert.ok(homes.some(h=>h.zone===n),n);
});
test('골목에서 8대가 세 난이도 모두 두 바퀴를 완주한다',()=>{
 for(const level of [0,1,2]){const r=R.makeRace({course:alley,carIndex:0,mode:'race',level}),laps=new Set();
  while(r.time<150&&r.cars.some(c=>!c.finish)){r.update(r.phase==='race'||r.phase==='done'?P.aiInput(r.player,alley,.7,r.cars):idle,1/60);laps.add(r.lap);for(const c of r.cars)assert.ok(Math.abs(c.offset)<=alley.at(c.d).half+alley.margin+.6);}
  assert.ok(r.cars.every(c=>c.finish),'level '+level);assert.deepEqual([...laps].sort(),[1,2]);if(level===1)assert.ok(r.cars[1].finish>78&&r.cars[1].finish<100,'time '+r.cars[1].finish);}
});

/* 3코스 서울 그랑프리 */
const grand=C.makeCourse(2);
test('그랑프리는 한강에서 급식실까지 순서대로 지난다',()=>{
 const seen=[];for(const p of grand.path)if(seen.at(-1)!==p.name)seen.push(p.name);
 const want=['한강공원','서광대교','도심','서광터널','빌라 골목','고갯길','내리막 골목','은천로','정문','사랑관','소망관','운동장','체육관','믿음관','급식실'];
 assert.deepEqual(seen.filter(n=>want.includes(n)),want);assert.ok(grand.finish>5000&&grand.finish<6000,'finish '+grand.finish);assert.equal(grand.laps,1);
 for(let i=1;i<grand.path.length;i++){const a=grand.path[i-1],b=grand.path[i],g=Math.abs(b.h-a.h)/(b.d-a.d);assert.ok(g<=.32,'grade '+g+' at '+b.d);}
});
test('그랑프리의 학교 길은 1코스와 같은 자리다',()=>{
 for(const n of ['정문','운동장','급식실']){const a=course.path.find(p=>p.name===n),b=grand.path.find(p=>p.name===n);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<6&&Math.abs(a.h-b.h)<1.5,n);}
});
test('그랑프리 길은 건물, 다른 구간과 겹치지 않는다',()=>{
 for(let i=0;i<grand.path.length;i+=6){const a=grand.path[i];for(const b of grand.buildings)assert.ok(edge(b,a.x,a.z)>a.half+4,b.name+' '+a.d);for(let j=i+6;j<grand.path.length;j+=6){const b=grand.path[j];if(b.d-a.d>=90)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>a.half+b.half+10,a.d+'-'+b.d);}}
});
test('빌딩과 골목 집이 길을 막지 않는다',()=>{
 const A=globalThis.RallyAlley,city=globalThis.RallyGrand.lots(grand),{homes}=A.plan(grand);assert.ok(city.length>40,'city '+city.length);assert.ok(homes.length>40,'homes '+homes.length);
 for(const h of [...city,...homes])assert.ok(A.room(grand,h)>.5,h.d.toFixed(0));
 for(let i=0;i<city.length;i++)for(let j=i+1;j<city.length;j++)assert.ok(!A.overlap(city[i],city[j]),i+'-'+j);
});
test('다리와 터널에서 카메라 바닥은 길 높이다',()=>{
 for(const n of ['서광대교','서광터널']){const L=grand.path.filter(p=>p.name===n),q=L[L.length>>1];assert.ok(Math.abs(grand.floor(q.x,q.z)-q.h)<.5,n);assert.ok(Math.abs(grand.height(q.x,q.z)-q.h)>5,n+' 땅');}
});
test('그랑프리에서 8대가 세 난이도 모두 완주한다',()=>{
 for(const level of [0,1,2]){const r=R.makeRace({course:grand,carIndex:0,mode:'race',level});
  while(r.time<230&&r.cars.some(c=>!c.finish)){r.update(r.phase==='race'||r.phase==='done'?P.aiInput(r.player,grand,.7,r.cars):idle,1/60);for(const c of r.cars)assert.ok(Math.abs(c.offset)<=grand.at(c.d).half+grand.margin+.6);}
  assert.ok(r.cars.every(c=>c.finish),'level '+level);if(level===1)assert.ok(r.cars[1].finish>125&&r.cars[1].finish<160,'time '+r.cars[1].finish);}
});

/* 보너스 꿈결 초원 */
const meadow=C.makeCourse(3);
test('꿈결 초원은 두 바퀴 도는 고리이고 구간이 순서대로다',()=>{
 assert.equal(meadow.laps,2);assert.ok(meadow.bonus);const a=meadow.track[0],b=meadow.track.at(-1);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.01&&Math.abs(a.h-b.h)<.01);
 const seen=[];for(const p of meadow.track)if(seen.at(-1)!==p.name)seen.push(p.name);assert.deepEqual(seen,['꽃바다','풍차 언덕','버섯 숲','무지개 다리','별빛 여울','꽃바다']);
 const t=meadow.track;for(let i=1;i<t.length;i++)assert.ok(Math.abs(t[i].h-t[i-1].h)/(t[i].d-t[i-1].d)<=.3,'grade '+t[i].d);
 for(let i=0;i<t.length;i+=4)for(let j=i+4;j<t.length;j+=4){const gap=t[j].d-t[i].d;if(Math.min(gap,meadow.lap-gap)<90)continue;assert.ok(Math.hypot(t[i].x-t[j].x,t[i].z-t[j].z)>t[i].half+t[j].half+10,t[i].d+'-'+t[j].d);}
});
test('풍차와 큰 버섯이 길을 막지 않고, 물은 여울에만 고인다',()=>{
 const {mills,caps,free}=globalThis.RallyMeadow.plan(meadow);assert.ok(mills.length>=8&&caps.length>40,'caps '+caps.length);
 for(const m of mills)assert.ok(free(m.x,m.z,m.r)>3);for(const c of caps)assert.ok(free(c.x,c.z,c.stem)>.5);
 const wet=meadow.track.filter(p=>p.h<meadow.ford);assert.ok(wet.length>4);assert.ok(wet.every(p=>p.name==='별빛 여울'));for(const c of [course,alley,grand])assert.equal(c.ford,undefined);
});
test('무지개 다리에서 카메라 바닥은 길 높이다',()=>{const L=meadow.track.filter(p=>p.name==='무지개 다리'),q=L[L.length>>1];assert.ok(Math.abs(meadow.floor(q.x,q.z)-q.h)<.5);assert.ok(q.h-meadow.height(q.x,q.z)>5);});
test('꿈결 초원에서 8대가 세 난이도 모두 두 바퀴를 완주한다',()=>{
 for(const level of [0,1,2]){const r=R.makeRace({course:meadow,carIndex:0,mode:'race',level});
  while(r.time<170&&r.cars.some(c=>!c.finish)){r.update(r.phase==='race'||r.phase==='done'?P.aiInput(r.player,meadow,.7,r.cars):idle,1/60);for(const c of r.cars)assert.ok(Math.abs(c.offset)<=meadow.at(c.d).half+meadow.margin+.6);}
  assert.ok(r.cars.every(c=>c.finish),'level '+level);}
});
/* 보너스 구름 공항 */
const skyport=C.makeCourse(4),store=C.makeCourse(5),jeju=C.makeCourse(6);
test('구름 공항은 두 바퀴 도는 고리이고 구간이 순서대로다',()=>{
 assert.equal(skyport.laps,2);assert.ok(!skyport.bonus&&!skyport.local);const t=skyport.track,a=t[0],b=t.at(-1);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.01&&Math.abs(a.h-b.h)<.01);assert.ok(skyport.lap>2750&&skyport.lap<2950,'lap '+skyport.lap);
 const seen=[];for(const p of t)if(seen.at(-1)!==p.name)seen.push(p.name);assert.deepEqual(seen,['활주로','유도로','계류장','수하물 처리장','출발층','주차장','구름 언덕','하늘 대교','공항로','지하차도','공항로','활주로']);
 for(let i=1;i<t.length;i++)assert.ok(Math.abs(t[i].h-t[i-1].h)/(t[i].d-t[i-1].d)<=.3,'grade '+t[i].d);
 for(let i=0;i<t.length;i+=4)for(let j=i+4;j<t.length;j+=4){const gap=t[j].d-t[i].d;if(Math.min(gap,skyport.lap-gap)<90)continue;assert.ok(Math.hypot(t[i].x-t[j].x,t[i].z-t[j].z)>t[i].half+t[j].half+10,t[i].d+'-'+t[j].d);}
 const widest=n=>Math.max(...t.filter(p=>p.name===n).map(p=>p.half)),slim=n=>Math.min(...t.filter(p=>p.name===n).map(p=>p.half));assert.ok(widest('활주로')>=14&&widest('주차장')>=12.5);assert.ok(slim('수하물 처리장')<6.6&&slim('계류장')<7.8,'넓은 곳과 좁은 곳이 번갈아 나온다');
 const low=t.filter(p=>p.name==='지하차도');assert.ok(low.every(p=>skyport.height(p.x,p.z)-p.h>8),'지하차도 위로 땅이 이어진다');assert.ok(low.every(p=>Math.abs(skyport.floor(p.x,p.z)-p.h)<.5));
});
test('가방, 비행기, 건물이 길을 막지 않고, 다리 밑은 구름바다다',()=>{
 const {bags,planes,free}=globalThis.RallySkyport.plan(skyport);assert.ok(bags.length>30&&planes.length>=5);for(const b of bags)assert.ok(free(b.x,b.z,b.s*.75)>.7);for(const p of planes)for(const [x,z,r] of p.low)assert.ok(free(x,z,r)>1.5,'비행기 '+p.k);assert.ok(planes.some(p=>p.low.some(([x,z,r])=>free(x,z,r)<14)),'비행기 바로 옆을 지난다');
 for(const b of skyport.buildings)for(const p of skyport.track)assert.ok(edge(b,p.x,p.z)>p.half+skyport.margin+3,b.id+' '+p.d);
 const L=skyport.track.filter(p=>p.name==='하늘 대교'),q=L[L.length>>1];assert.ok(Math.abs(skyport.floor(q.x,q.z)-q.h)<.5);assert.ok(q.h-skyport.height(q.x,q.z)>20,'다리 밑');
});
test('구름 공항에서 8대가 세 난이도 모두 두 바퀴를 완주하고, 한 바퀴에 네 번 뜬다',()=>{
 for(const level of [0,1,2]){const r=R.makeRace({course:skyport,carIndex:0,mode:'race',level});
  while(r.time<260&&r.cars.some(c=>!c.finish)){r.update(r.phase==='race'||r.phase==='done'?P.aiInput(r.player,skyport,.7,r.cars):idle,1/60);for(const c of r.cars)assert.ok(Math.abs(c.offset)<=skyport.at(c.d).half+skyport.margin+.6);}
  assert.ok(r.cars.every(c=>c.finish),'level '+level);}
 const c=P.makeCar(P.CARS[0],skyport,skyport.start-7,0);let jumps=0,up=0,t=0;while(c.d<skyport.start+skyport.lap&&t<120){P.step(c,P.aiInput(c,skyport,1,[c]),skyport,DT);t+=DT;if(c.air>.15&&!up){up=1;jumps++;}if(c.air<.01)up=0;}assert.equal(jumps,4);
});
test('첫 판의 상대는 쉬움이 가장 느리고, 예전 최고 기록만 있으면 조금만 당겨지며, 벌어지면 맞춰 온다',()=>{
 for(const way of [course,alley,grand,meadow,skyport,store,jeju]){const g=(l,b,o)=>R.mates(way,l,b,o)[3].goal;assert.ok(g(0,0)>g(1,0)&&g(1,0)>g(2,0));const old=g(1,0,way.pace[6]);assert.ok(old<g(1,0)&&old>g(1,0)*.93,'예전 기록 '+old/g(1,0));assert.ok(Math.abs(g(1,way.pace[4])-way.pace[4]*1.005)<1e-9);}
 const r=R.makeRace({course:skyport,carIndex:0,mode:'race',level:1,best:136}),me=r.player;let near=0,n=0,k=0;while(!me.finish&&r.time<200){me.hold=me.push=1.15;r.update(r.phase==='race'?P.aiInput(me,skyport,1,r.cars):idle,1/60);if(r.time>10&&++k%60===0){n++;if(r.cars.some(c=>c!==me&&Math.abs(c.d-me.d)<40))near++;}}assert.ok(me.finish&&near/n>.7,'가까이 달린 때 '+near/n);
});
/* 5코스 왔다가게 */
test('왔다가게는 두 바퀴 도는 고리이고 구간이 순서대로다',()=>{
 assert.equal(store.laps,2);assert.ok(!store.local&&!store.bonus&&store.index===5);const t=store.track,a=t[0],b=t.at(-1);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.01&&Math.abs(a.h-b.h)<.01);assert.ok(store.lap>1980&&store.lap<2130,'lap '+store.lap);
 const seen=[];for(const p of t)if(seen.at(-1)!==p.name)seen.push(p.name);assert.deepEqual(seen,['매점 앞 줄','과자 진열대','아이스크림 냉동고','젤리 고개','빨대 다리','컵라면 온천','계산대 광장','영수증 터널','매점 앞 줄']);
 for(let i=1;i<t.length;i++)assert.ok(Math.abs(t[i].h-t[i-1].h)/(t[i].d-t[i-1].d)<=.3,'grade '+t[i].d);
 for(let i=0;i<t.length;i+=4)for(let j=i+4;j<t.length;j+=4){const gap=t[j].d-t[i].d;if(Math.min(gap,store.lap-gap)<90)continue;assert.ok(Math.hypot(t[i].x-t[j].x,t[i].z-t[j].z)>t[i].half+t[j].half+10,t[i].d+'-'+t[j].d);}
 assert.ok(t.filter(p=>p.name==='아이스크림 냉동고').every(p=>p.surface==='dirt'),'얼음길은 미끄럽다');assert.ok(t.some(p=>p.name==='컵라면 온천'&&p.h<store.ford),'국물을 건넌다');
});
test('왔다가게의 과자와 물건이 길을 막지 않고, 다리 밑은 콜라 강이다',()=>{
 const {goods,free}=globalThis.RallyStore.plan(store),n=k=>goods.filter(g=>g.kind===k).length;assert.ok(n('snack')>60&&n('bear')>40&&n('cup')>12&&n('cone')>15&&n('can')>30);for(const k of ['machine','till','roll'])assert.equal(n(k),1,k);assert.equal(n('coin'),3);for(const g of goods)assert.ok(free(g.x,g.z,g.r)>1,g.kind+' '+g.x);
 for(const b of store.buildings)for(const p of store.track)assert.ok(edge(b,p.x,p.z)>p.half+store.margin+3,b.id+' '+p.d);const L=store.track.filter(p=>p.name==='빨대 다리'),q=L[L.length>>1];assert.ok(Math.abs(store.floor(q.x,q.z)-q.h)<.5);assert.ok(q.h-store.height(q.x,q.z)>10,'다리 밑');
});
test('왔다가게에서 8대가 세 난이도 모두 두 바퀴를 완주하고, 한 바퀴에 네 번 뜬다',()=>{
 for(const level of [0,1,2]){const r=R.makeRace({course:store,carIndex:0,mode:'race',level});
  while(r.time<220&&r.cars.some(c=>!c.finish)){r.update(r.phase==='race'||r.phase==='done'?P.aiInput(r.player,store,.7,r.cars):idle,1/60);for(const c of r.cars)assert.ok(Math.abs(c.offset)<=store.at(c.d).half+store.margin+.6);}
  assert.ok(r.cars.every(c=>c.finish),'level '+level);}
 const c=P.makeCar(P.CARS[0],store,store.start-7,0);let jumps=0,up=0,t=0;while(c.d<store.start+store.lap&&t<120){P.step(c,P.aiInput(c,store,1,[c]),store,DT);t+=DT;if(c.air>.15&&!up){up=1;jumps++;}if(c.air<.01)up=0;}assert.ok(jumps>=4&&jumps<=6,'뜬 횟수 '+jumps);
});
/* 6코스 제주 바람길 */
test('제주 바람길은 6km 남짓한 한 방향 길이고 구간, 경사, 굽이, 노면이 설계와 같다',()=>{
 assert.equal(jeju.laps,1);assert.ok(!jeju.local&&!jeju.bonus&&jeju.index===6);const len=jeju.finish-jeju.start,t=jeju.track;assert.ok(len>=6200&&len<=6500,'거리 '+len);assert.ok(jeju.length-jeju.finish>150,'멈출 자리');
 const seen=[];for(const p of t)if(seen.at(-1)!==p.name)seen.push(p.name);assert.deepEqual(seen,['바람의 출발선','모래 해변길','검은 돌담길','귤나무밭 길','삼나무 터널','한라산 눈길','바람의 오름','하늘 폭포길','검은 바위 해안','현무암 해안도로','일출봉 앞길']);
 const h=t.map(p=>p.h);assert.ok(Math.max(...h)>130&&Math.max(...h)<142&&Math.min(...h)>5);assert.ok(t.every(p=>Math.abs(p.slope)<.13));assert.ok(t.filter(p=>Math.abs(p.slope)>.1).length*2<40,'가파른 곳은 뜨는 자리뿐');assert.ok(t.every(p=>Math.abs(p.curve)<1/20),'굽이');
 for(let i=0;i<t.length;i+=4)for(let j=i+4;j<t.length;j+=4){if(t[j].d-t[i].d<90)continue;assert.ok(Math.hypot(t[i].x-t[j].x,t[i].z-t[j].z)>t[i].half+t[j].half+30,t[i].d+'-'+t[j].d);}
 assert.ok(t.filter(p=>/삼나무 터널|한라산 눈길|모래 해변길/.test(p.name)).every(p=>p.surface==='dirt'));assert.ok(t.filter(p=>p.name==='현무암 해안도로').every(p=>p.surface==='brick'));assert.deepEqual(jeju.skins,{'모래 해변길':'sand','한라산 눈길':'snow'});for(const c of [course,alley,grand,meadow,skyport,store])assert.equal(c.skins,undefined);
 {const w=t.filter(p=>p.name==='한라산 눈길');assert.ok(w.at(-1).h-w[0].h>60,'오르막');let turns=0,side=0;for(const p of w){const k=p.curve>.02?1:p.curve<-.02?-1:0;if(k&&k!==side){turns++;side=k;}}assert.ok(turns>=3,'구불구불 '+turns);assert.ok(w.every((p,i)=>!i||p.h>=w[i-1].h-.05),'내내 오른다');}assert.equal(jeju.ford,undefined,'물길이 없다');assert.ok(t.every(p=>p.half>=4.2&&p.half<=5.8),'좁은 길');assert.equal(jeju.margin,1.5);{const F=C.FALLS,q=jeju.nearest(F.x,F.z);assert.equal(jeju.at(q.d).name,'하늘 폭포길');assert.ok(q.dist>45&&q.dist<75);assert.ok(jeju.height(F.x-F.fx*20,F.z-F.fz*20)-jeju.height(F.x+F.fx*10,F.z+F.fz*10)>35,'폭포 절벽');}for(const p of t)assert.ok(C.shore(p.x,p.z)+p.half+jeju.margin<-10,'바다와 떨어져 있다 '+p.d);
});
test('제주 바람길의 큰 물건은 길을 막지 않고, 8대가 세 난이도 모두 완주한다',()=>{
 const {goods,free}=globalThis.RallyJeju.plan(jeju),n=k=>goods.filter(g=>g.kind===k).length;assert.ok(n('mill')>=10&&n('hut')>=40&&n('grove')>=60&&n('falls')===1&&n('cafe')>=6&&n('stone')>=30&&n('light')===2&&n('pony')>=8,JSON.stringify(['mill','hut','grove','cafe','stone','light','pony'].map(n)));for(const g of goods)assert.ok(free(g.x,g.z,g.r)>=.8,g.kind+' '+g.x);
 for(const level of [0,1,2]){const r=R.makeRace({course:jeju,carIndex:0,mode:'race',level});while(r.time<300&&r.cars.some(c=>!c.finish)){r.update(r.phase==='race'||r.phase==='done'?P.aiInput(r.player,jeju,.7,r.cars):idle,1/60);for(const c of r.cars)assert.ok(Math.abs(c.offset)<=jeju.at(c.d).half+jeju.margin+.6);}assert.ok(r.cars.every(c=>c.finish),'level '+level);}
});
test('제주 바람길은 모든 차가 완주하고, 화면이 느려도 기록이 거의 같으며, 풀밭으로는 빨라지지 않는다',()=>{
 const run=(k,dt,grass)=>{const c=P.makeCar(P.CARS[k],jeju,jeju.start-7,0);let t=0;while(c.d<jeju.finish&&t<400){const a=P.aiInput(c,jeju,.9,[c]);if(grass){const q=jeju.at(c.d),want=(q.half+1.6)*(q.curve>=0?1:-1);a.steer=clampS(a.steer+(want-c.offset)*.12);}P.step(c,a,jeju,dt);t+=dt;}return t;},clampS=v=>Math.max(-1,Math.min(1,v));
 const all=P.CARS.map((_,k)=>run(k,DT));assert.ok(all.every(t=>t<260),all.join(' '));assert.ok(Math.abs(run(0,1/60)-all[0])<all[0]*.03);assert.ok(run(0,DT,true)>all[0]);
});
test('드리프트는 꺾은 쪽으로 각도를 잡고 돌며, 놓으면 다시 붙고, 벽에 닿아도 옆으로 걸리지 않는다',()=>{
 for(const [k,way] of [course,alley,grand,meadow,skyport,store,jeju].entries())for(const s of [-1,1]){
  const d=[300,120,300,300,200,130,300][k],c=P.makeCar(P.CARS[0],way,d,0),y0=c.yaw;c.vx=Math.sin(c.yaw)*24;c.vz=Math.cos(c.yaw)*24;c.boost=0;
  for(let t=0;t<.6;t+=DT)P.step(c,{...idle,throttle:1,steer:s,hand:true},way,DT);
  assert.equal(c.skid,s);assert.ok(-s*c.slip>.25,'slip '+c.slip);assert.ok(-s*(c.yaw-y0)>.45,'turn');assert.ok(c.speed>14,'speed '+c.speed);assert.ok(c.boost>.03);
  for(let t=0;t<2;t+=DT)P.step(c,{...idle,throttle:1},way,DT);
  const p=way.at(c.d);assert.equal(c.skid,0);assert.ok(Math.abs(Math.sin(c.yaw-Math.atan2(p.tx,p.tz)))<.6,'길 방향 '+k+s);assert.ok(c.speed>9,'다시 달린다 '+c.speed);}
 const slow=P.makeCar(P.CARS[0],course,300,0);P.step(slow,{...idle,steer:1,hand:true},course,DT);assert.equal(slow.skid,0,'느리면 안 미끄러진다');
});
const plain={margin:900,length:4000,at:x=>({x:0,z:x,tx:0,tz:1,h:0,half:900,curve:0,slope:0,surface:'road'}),nearest:(x,z)=>({i:0,d:z,offset:-x})};
const slide=(v,time)=>{const c=P.makeCar(P.CARS[0],plain,300,0);c.vz=c.speed=v;c.assist=1;let jerk=0,last=0,turn=0;for(let t=0;t<time;t+=DT){P.step(c,{...idle,throttle:1,steer:1,hand:t>.1},plain,DT);if(t>.1)jerk=Math.max(jerk,Math.abs(c.yawRate-last)/DT);last=c.yawRate;turn=Math.max(turn,Math.abs(last));}return {c,jerk,turn};};
test('드리프트를 놓자마자 핸들이 듣는다',()=>{
 for(const v of [18,30]){const go=[1,0,-1].map(steer=>{const {c}=slide(v,1),a=Math.atan2(c.vx,c.vz);for(let t=0;t<.5;t+=DT)P.step(c,{...idle,throttle:1,steer},plain,DT);const b=Math.atan2(c.vx,c.vz)-a;return -Math.atan2(Math.sin(b),Math.cos(b));});
  assert.ok(go[0]>go[1]+.3&&go[0]>.5,'같은 쪽 '+go);assert.ok(go[2]<.05,'반대쪽 '+go);}
});
test('드리프트는 부드럽게 시작하고 각도는 30도 안팎이다',()=>{for(const v of [18,30]){const {c,jerk,turn}=slide(v,1.3);assert.ok(jerk<9,'급변 '+jerk);assert.ok(turn<2.5,'차체 도는 빠르기 '+turn);assert.ok(Math.abs(c.slip)>.48&&Math.abs(c.slip)<.62,'각도 '+c.slip);}});
test('드리프트는 그냥 꺾을 때보다 훨씬 더 돌고, 반대로 꺾으면 바로 따라온다',()=>{for(const v of [18,28,40])for(const assist of [0,1]){
 const go=(plan,time)=>{const c=P.makeCar(P.CARS[0],plain,300,0);c.vz=c.speed=v;c.assist=assist;const log=[];for(let t=0;t<time;t+=DT){const [steer,hand]=plan(t);P.step(c,{...idle,throttle:1,steer,hand},plain,DT);log.push([-Math.atan2(c.vx,c.vz),c.slip]);}return log;};
 const a=go(()=>[1,false],1).at(-1)[0],b=go(()=>[1,true],1).at(-1)[0];assert.ok(b>a*1.5,v+' 도는 양 '+b+' / '+a);
 const flip=go(t=>[t<1?1:-1,true],2),at=t=>flip[Math.round(t/DT)-1];assert.ok(at(1.4)[0]<at(1.15)[0]-.05,'0.15초 뒤부터 반대로 간다');assert.ok(at(1.75)[1]>.05,'차체가 넘어간다 '+at(1.75)[1]);}});
test('길 위로 굽은 버섯과 버섯 집의 줄기는 길 밖에 있다',()=>{const {bends,houses,free}=globalThis.RallyMeadow.plan(meadow);assert.equal(houses.length,4);assert.ok(bends.length>8);for(const b of bends){assert.ok(free(b.x,b.z,b.stem)>.5);assert.ok(b.h-4>7);}for(const h of houses)assert.ok(free(h.x,h.z,h.stem)>1.5);});
// 사람 차와 상대 차의 힘이 같고, 드리프트를 길게 하다 놓으면 잠깐 밀어 준다
test('드리프트를 놓으면 잠깐 밀어 주고, 곧은 길에서 되풀이해도 지나치게 빨라지지 않는다',()=>{
 const go=f=>{const c=P.makeCar(P.CARS[0],plain,300,0);c.vz=c.speed=36;let top=0;for(let t=0;t<3;t+=DT){P.step(c,{...idle,throttle:1,...f(t)},plain,DT);top=Math.max(top,Math.hypot(c.vx,c.vz));}return {c,top};};
 const a=go(()=>({})),b=go(t=>t<1.3?{steer:1,hand:true}:{}),short=go(t=>t<.5?{steer:1,hand:true}:{});assert.ok(b.top>a.top*1.02,b.top+' / '+a.top);assert.equal(short.c.tired,0);assert.ok(b.c.tired>0);assert.ok(b.top<P.CARS[0].top*1.06*1.2+1);
});
