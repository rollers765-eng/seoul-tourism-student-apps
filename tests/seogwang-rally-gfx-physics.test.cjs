const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../seogwang-rally/js/course.js'),P=require('../seogwang-rally/js/physics.js');
const R=require('../seogwang-rally/js/race.js'),w=C.makeCourse(0);
test('중앙 충돌에서 가벼운 쪽이 더 밀린다',()=>{
 const [a,b]=[5,9].map(k=>P.makeCar(P.CARS[k],w,w.start,0));
 Object.assign(a,{x:0,z:0,yaw:0,vz:10});
 Object.assign(b,{x:0,z:4,yaw:0,vz:0});
 P.collide([a,b]);
 assert.ok(Math.abs(820*a.vz+2380*b.vz-8200)<1e-6);
 assert.ok(10-a.vz>b.vz&&b.vz>0);
 assert.ok(Math.abs(a.yawRate)+Math.abs(b.yawRate)<1e-6);
});
test('첫 틱 착지를 한 번만 받는다',()=>{
 const r=R.makeRace({course:w,carIndex:0,mode:'time'});
 while(r.phase==='count')r.update({},R.DT);
 const c=r.player;c.air=.3;c.vy=-6;c.y+=.01;
 r.update({},2*R.DT);
 let n=0;
 const count=e=>{if(e.kind==='land'&&e.value>4)n++};
 r.events.drain(count);r.events.drain(count);
 assert.equal(n,1);
});

const dt=R.DT,flat={id:'school',length:1500,margin:4,
 at:d=>({x:0,z:d,d,tx:0,tz:1,h:0,slope:0,curve:0,half:8,name:'정문',surface:'road'}),
 nearest:(x,z)=>({d:z,i:0,offset:-x})};
function car(k=0){return P.makeCar(P.CARS[k],flat,300,0)}
test('벽 입사각을 바꿔도 속도가 늘지 않고 차가 경계 안에 남는다',()=>{
 for(const sign of [-1,1])for(const angle of [0,15,45,85]){
  const c=car(),a=angle*Math.PI/180;
  Object.assign(c,{x:sign*10.9,yaw:sign*(Math.PI/2-a),vx:sign*40*Math.cos(a),vz:40*Math.sin(a)});
  let wall=0;
  P.step(c,{},flat,dt,(_,kind)=>{if(kind==='wall')wall++});
  assert.equal(wall,1);assert.ok(sign*c.vx<=0&&Math.abs(c.offset)<=10.901);
  assert.ok(Math.hypot(c.vx,c.vz)<40);
 }
});
test('좌우로 비껴 맞으면 토크 방향도 반대다',()=>{
 const run=x=>{const a=car(),b=car();a.vz=22;b.x=x;b.z+=3.8;P.collide([a,b]);return a.yawRate};
 assert.ok(run(.6)*run(-.6)<0);
});
test('완전 중첩, 압착, 고속 맞대면, 교량 높이 분리',()=>{
 const a=car(),b=car(9);b.y=3;a.vz=15;P.collide([a,b]);assert.equal(a.vz,15);
 b.y=0;a.vz=0;
 for(let i=0;i<1200;i++){
  P.collide([a,b],flat);P.step(a,{steer:1,throttle:1},flat,dt);P.step(b,{steer:-1,throttle:1},flat,dt);
  for(const c of [a,b])assert.ok(Math.abs(c.yawRate)<=2.5&&Math.hypot(c.vx,c.vz)<=100.000001);
 }
 const x=car(),y=car();y.z+=5;x.vz=100;y.vz=-100;y.yaw=Math.PI;
 P.step(x,{},flat,dt);P.step(y,{},flat,dt);P.collide([x,y],flat);
 assert.ok(x.hit>0&&y.hit>0&&x.z<y.z);
});
test('30·60·120Hz에서 같은 입력과 같은 120Hz 적분',()=>{
 const drive=hz=>{const c=car();for(let i=0;i<hz*4;i++)P.step(c,{throttle:1,steer:i>=hz*3?.3:0},flat,1/hz);return [c.x,c.z,c.vz,c.yaw,c.load]};
 assert.deepEqual(drive(30),drive(120));assert.deepEqual(drive(60),drive(120));
});
test('재질·풍속·물 깊이·스프링 복귀와 초기화',()=>{
 for(const [n,name,id] of [[4,'활주로','runway'],[5,'아이스크림 냉동고','ice'],[5,'젤리 고개','jelly'],[6,'한라산 눈길','snow'],[6,'모래 해변길','sand']]){
  const road=C.makeCourse(n),q=road.track.find(p=>p.name===name),c=P.makeCar(P.CARS[0],road,q.d+4,0);
  c.vx=q.tx*20;c.vz=q.tz*20;P.step(c,{},road,dt);assert.equal(c.material,id);assert.ok(Number.isFinite(c.wind));
 }
 const c=car();P.step(c,{}, {...flat,ford:.38},dt);assert.equal(c.wetDepth,1);assert.equal(c.material,'water');
 Object.assign(c,{air:.4,y:.01,vy:-8});P.step(c,{},flat,dt);assert.ok(c.stroke>0&&c.recover>0);
 for(let i=0;i<360;i++)P.step(c,{},flat,dt);
 assert.ok(Math.abs(c.stroke)<.001&&c.recover===0);
 P.reset(c,flat);assert.equal(c.strokeV,0);assert.equal(c.hit,0);
});
test('가속·제동 하중과 후진 한계, 10대에서 모두 안정',()=>{
 for(let i=0;i<10;i++){
  const c=car(i);for(let j=0;j<180;j++)P.step(c,{throttle:1},flat,dt);
  assert.ok(c.speed>10&&c.dip>0);
  for(let j=0;j<55;j++)P.step(c,{brake:1},flat,dt);
  assert.ok(c.dip<0&&c.load<=1);
  for(let j=0;j<360;j++)P.step(c,{brake:1},flat,dt);
  assert.ok(c.speed<0&&c.speed>=-11);
 }
});
test('화면 신호를 읽거나 지우는 빈도는 물리·완주에 영향을 주지 않는다',()=>{
 function run(skip){
  const r=R.makeRace({course:w,carIndex:0,mode:'time'});
  for(let i=0;i<6000&&!r.player.finish;i++){
   r.update(P.aiInput(r.player,w,1,r.cars),1/60);
   if(i%skip===0)r.events.drain(()=>{});
  }
  assert.ok(r.player.finish>0);
  r.events.clear();r.events.drain(()=>assert.fail('지난 신호'));
  return [r.player.finish,r.player.d,r.laps];
 }
 assert.deepEqual(run(1),run(6));
});
