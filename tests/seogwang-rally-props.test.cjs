// 라바콘·안전판의 자리와 움직임, 길 위에 뜻밖의 물체가 없는지
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const load=f=>vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../seogwang-rally',f),'utf8'),{filename:f});
for(const f of ['course','physics','race','props'])load('js/'+f+'.js');
const C=globalThis.RallyCourse,P=globalThis.RallyPhysics,R=globalThis.RallyRace,O=globalThis.RallyProps,courses=[0,1,2,3].map(n=>C.makeCourse(n));
const near=(c,b)=>{const q=c.nearest(b.p?b.p[0]:b.x,b.p?b.p[2]:b.z);return {q,a:c.at(q.d)};};
test('네 코스의 모든 굽이 바깥에 라바콘과 안전판이 있다',()=>{for(const c of courses){const all=O.corners(c),items=O.place(c);assert.ok(all.length>=6);assert.ok(items.length<420,'많으면 휴대폰이 느리다 '+items.length);
 all.forEach((k,n)=>{const mine=items.filter(i=>i.corner===n&&near(c,i).q.offset*k.s<0);assert.ok(mine.some(i=>i.kind==='cone'),c.id+n);assert.ok(mine.some(i=>i.kind==='board'),c.id+n);});}});
test('모두 달리는 길 밖, 울타리 안에 서 있다',()=>{for(const c of courses)for(const i of O.place(c)){const {q,a}=near(c,i),o=Math.abs(q.offset);assert.ok(o>a.half+.2,c.id+' '+i.d+' '+o);assert.ok(o<a.half+c.margin-.4,c.id+' '+i.d);}});
// 차가 곧게 지나가며 치는 장면
function crash(kind,v,side=.3){const c=courses[0],sim=O.makeSim(c,O.place(c)),b=sim.bodies.find(x=>x.kind===kind),a=c.at(b.d),from=[...b.p],hits=[];const car={x:b.x-a.tx*6-a.tz*side,z:b.z-a.tz*6+a.tx*side,y:a.h,yaw:Math.atan2(a.tx,a.tz),vx:a.tx*v,vz:a.tz*v};let top=0;for(let t=0;t<22*60;t++){car.x+=car.vx/60;car.z+=car.vz/60;if(t>240)car.x=1e5;sim.step([car],1/60,(x,s)=>hits.push([x,s]));if(b.hit)top=Math.max(top,b.p[1]-a.h);}
 return {sim,b,hits,top,far:Math.hypot(b.p[0]-from[0],b.p[2]-from[2]),up:1-2*(b.q[0]**2+b.q[2]**2),h:b.p[1]-c.height(b.p[0],b.p[2])};}
test('치면 넘어지거나 날아가고, 빠를수록 높이 뜨고, 결국 땅에 멈춘다',()=>{for(const kind of ['cone','drum','board']){const slow=crash(kind,6),fast=crash(kind,42);for(const r of [slow,fast]){assert.ok(r.hits.length>0);assert.equal(r.sim.live.size,0,kind+' 멈춤');assert.ok(r.up<.6,kind+' 넘어짐 '+r.up);assert.ok(r.h>-.25&&r.h<.8,kind+' 땅 위 '+r.h);assert.ok(r.b.q.every(Number.isFinite));}
 assert.ok(slow.top<1.6,kind+slow.top);assert.ok(fast.top>slow.top+1,kind+fast.top);assert.ok(fast.top<12);assert.ok(fast.far>slow.far);}});
test('건드리지 않으면 가만히 서 있고, 새 경기에는 제자리로 돌아온다',()=>{const {sim,b}=crash('cone',20);const still=sim.bodies.filter(x=>!x.hit);assert.ok(still.length>100);assert.ok(still.every(x=>x.q[0]===0&&x.q[2]===0));sim.reset();assert.ok(!b.hit&&Math.abs(b.p[0]-b.x)<1e-9&&sim.live.size===0);});
test('화면이 끊겨도 건너뛰지 않고 부딪힌다',()=>{const c=courses[0],sim=O.makeSim(c,O.place(c)),b=sim.bodies.find(x=>x.kind==='cone'),a=c.at(b.d),v=45;let hit=0;const car={x:b.x-a.tx*4.4,z:b.z-a.tz*4.4,y:a.h,yaw:Math.atan2(a.tx,a.tz),vx:a.tx*v,vz:a.tz*v};for(let i=0;i<4;i++){car.x+=car.vx*.1;car.z+=car.vz*.1;sim.step([car],.1,()=>hit++);}assert.ok(hit>0);});
test('차의 기록은 라바콘을 쳐도 그대로다',()=>{const c=courses[1],run=on=>{const race=R.makeRace({course:c,mode:'race',level:1}),sim=on&&O.makeSim(c,O.place(c));for(let i=0;i<60*30;i++){race.update(P.aiInput(race.player,c,.9,race.cars),1/60);if(sim)sim.step(race.cars,1/60);}return race.cars.map(x=>x.d);};assert.deepEqual(run(true),run(false));});
// 화면을 실제로 지어 보고, 차가 닿는 폭 안에 기둥 같은 물체가 있는지 모두 잰다
test('길 위에 부딪히지 않는 기둥이나 표지판이 없다',()=>{
 const g2=new Proxy({},{get:(t,k)=>k==='measureText'?()=>({width:100}):k==='createImageData'||k==='getImageData'?(...a)=>{const [w,h]=a.slice(-2);return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)};}:k==='createRadialGradient'||k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});
 globalThis.document={createElement:()=>({getContext:()=>g2,width:1,height:1})};globalThis.self=globalThis;load('vendor/three.min.js');for(const f of ['kit','world','school','alley','glow','grand','meadow'])load('js/'+f+'.js');
 const T=globalThis.THREE,Q={tex:16,shadow:64,shadowRange:40,cell:9,detail:.3,leaves:8,crowd:.3,particles:10,petals:0};
 const build=[(s,c)=>{const w=globalThis.RallyWorld.build(s,c,Q);globalThis.RallySchool.build(s,c,Q,w);},(s,c)=>globalThis.RallyAlley.build(s,c,Q),(s,c)=>globalThis.RallyGrand.build(s,c,Q),(s,c)=>globalThis.RallyMeadow.build(s,c,Q)];
 courses.forEach((c,n)=>{const scene=new T.Scene();build[n](scene,c);scene.updateMatrixWorld(true);const cell=8,grid=new Set(),memo=new Map(),bad=new Set(),v=[0,1,2].map(()=>new T.Vector3()),m=new T.Matrix4();for(const p of c.track)for(let a=-2;a<3;a++)for(let b=-2;b<3;b++)grid.add(Math.floor(p.x/cell+a)+','+Math.floor(p.z/cell+b));
  const look=(x,y,z)=>{if(!grid.has(Math.floor(x/cell)+','+Math.floor(z/cell)))return;const key=Math.round(x*3)*1e5+Math.round(z*3);let e=memo.get(key);if(!e){const q=c.nearest(x,z);memo.set(key,e={q,a:c.at(q.d)});}const {q,a}=e,h=y-a.h;if(h<1.1||h>2.45||q.dist>a.half+c.margin)return;const t=c.nearest(x,z),b=c.at(t.d),up=y-b.h;if(up>1.35&&up<2.2&&t.dist<b.half+c.margin-.5)bad.add(Math.round(t.d/5)*5+'m');};
  scene.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.position||o.geometry.isInstancedBufferGeometry||(!o.frustumCulled&&!o.isInstancedMesh))return;const p=o.geometry.attributes.position,ix=o.geometry.index,N=ix?ix.count:p.count;
   for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){if(o.isInstancedMesh){o.getMatrixAt(k,m);m.premultiply(o.matrixWorld);if(!grid.has(Math.floor(m.elements[12]/cell)+','+Math.floor(m.elements[14]/cell)))continue;}else m.copy(o.matrixWorld);
    for(let i=0;i<N;i+=3){for(let j=0;j<3;j++)v[j].fromBufferAttribute(p,ix?ix.getX(i+j):i+j).applyMatrix4(m);const lo=Math.min(v[0].y,v[1].y,v[2].y),hi=Math.max(v[0].y,v[1].y,v[2].y);const size=Math.max(v[0].distanceTo(v[1]),v[1].distanceTo(v[2]),v[0].distanceTo(v[2]));if(size>60)continue;const s=Math.max(1,Math.min(20,Math.ceil(size/.7)));
     if(!v.some(e=>grid.has(Math.floor(e.x/cell)+','+Math.floor(e.z/cell)))&&size<cell)continue;for(let a=0;a<=s;a++)for(let b=0;b<=s-a;b++){const e=1-(a+b)/s,y=v[0].y*a/s+v[1].y*b/s+v[2].y*e;look(v[0].x*a/s+v[1].x*b/s+v[2].x*e,y,v[0].z*a/s+v[1].z*b/s+v[2].z*e);}}}});
  assert.deepEqual([...bad],[],c.name);});
});
