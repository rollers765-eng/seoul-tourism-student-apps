const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const A=process.env.SG46_JS,B=path.resolve(__dirname,'../seogwang-rally/js');
const read=(d,k)=>fs.readFileSync(path.join(d,k+'.js'),'utf8');
const rims={baram:'#f5f1df',kongdu:'#d8b890',byeot:'#fff1dc',
 sikpan:'#d6e0e7',village01:'#a8d9bd'};
const sha=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
const locks={
 "physics": "4651c7ff8f0c89854f86c1002677bf40e66ff66713e0fe0075a4bb21102e143d",
 "course": "5b703112768a3ed2c148890e0d8384aff6119fa8cb4bd942cecc8bd19dac7119",
 "rank": "5d9a8e4ef93d38a2bc4d7e2c4247f56c5edb497e38201b4728beca4c7f44416a",
 "props": "761a831a50cfbad5cb29e3aa8d8c0dea12893fb7a34d41e8d35b4341a618b03d",
 "race": "ffa456f322d16a25558a61cbd6b9ca220cc5d47725279794ba19fce4deb68bd6"
};
const snippets=[
 "function input(){const o=input.o||(input.o={}),k=n=>{if(keys[n])return true;for(const h of held.values())if(h===n)return true;return false;},brake=k('brake');o.steer=k('right')-k('left');o.throttle=k('up')||((TOUCH||save.auto)&&!brake)?1:0;o.brake=brake?1:0;o.hand=k('hand');o.boost=k('boost');return o;}",
 "function tidy(o){const s={course:0,car:0,mode:'race',level:1,gfx:'',snd:1,mus:1,auto:1,move:'',...box(o)},only=(k,list,v)=>{if(!list.includes(s[k]))s[k]=v;};only('course',[...C.DEFS.keys()],0);only('mode',['race','time'],'race');only('level',[0,1,2],1);for(const k of ['snd','mus','auto'])only(k,[0,1],1);\n for(const [k,own] of [['best',/^(c\\d+:)?(time|race\\d)$/],['lap',/^\\d+$/]]){const b=s[k]=box(s[k]);for(const n in b)if(own.test(n)&&!(Number.isFinite(b[n])&&b[n]>0))delete b[n];}s.gp=GP.tidy(s.gp,P.CARS.map(c=>c.id),VERS);return s;}",
 "seg('auto','auto',Number)",
 "race.update(auto&&race.phase==='race'?P.aiInput(race.player,course,auto,race.cars):screen==='race'?input():{},dt);"
];
test('드리프트·속도·자동 도움 원문 잠금',()=>{
 if(A)assert.notEqual(fs.realpathSync(A),fs.realpathSync(B));
 let src=read(B,'physics');
 for(const [id,color] of Object.entries(rims)){
  const key="id:'"+id+"',",pair=key+"rim:'"+color+"',";
  assert.equal(src.split(pair).length,2);src=src.replace(pair,key);
 }
 for(const [k,h] of Object.entries(locks)){
  const value=k==='physics'?src:read(B,k);
  assert.equal(sha(value),h,k);
  if(A)assert.equal(value,read(A,k));
 }
 const patterns=[/^function input\(\).*$/m,
  /^function tidy\([\s\S]*?return s;\}/m,
  /seg\('auto','auto',Number\)/m,
  /race\.update\(auto&&[^;]+;/m];
 patterns.forEach((re,i)=>{
  assert.equal(read(B,'app').match(re)?.[0],snippets[i]);
  if(A)assert.equal(read(A,'app').match(re)?.[0],snippets[i]);
 });
});
test('드리프트·속도·자동 도움 입력 32조합',()=>{
 const vm=require('node:vm');
 function evaluate(dir,bits){
  const ctx={TOUCH:!!(bits&1),save:{auto:(bits>>1)&1},
   keys:{up:bits&4,brake:bits&8,hand:bits&16},held:new Map()};
  const source=!dir?snippets[0]:read(dir,'app').match(/^function input\(\).*$/m)[0];
  return JSON.parse(vm.runInNewContext(source+';JSON.stringify(input())',ctx));
 }
 for(let b=0;b<32;b++)assert.deepEqual(evaluate(A,b),evaluate(B,b));
});
// SG46_JS가 없을 때도 원문 해시를 확인한 v46 모듈을 별도 인스턴스로 실행한다.
const reference=new Map();
function original(k){
 if(reference.has(k))return reference.get(k);
 let src=read(B,k);
 if(k==='physics')for(const [id,c] of Object.entries(rims))
  src=src.replace("id:'"+id+"',rim:'"+c+"',","id:'"+id+"',");
 assert.equal(sha(src),locks[k]);
 const m={exports:{}};
 new Function('module','require',src)(m,file=>original(path.basename(file,'.js')));
 reference.set(k,m.exports);
 return m.exports;
}
function make(d,n,i,level,mode){
 const mod=!d?original:k=>require(path.join(d,k+'.js'));
 const course=mod('course').makeCourse(n);mod('physics').lane(course);
 return mod('race').makeRace({course,carIndex:i,level,mode,pick:()=>.375});
}
test('드리프트·속도·자동 도움 매 틱 동일',t=>{
 let entries=0,exits=0,ticks=0;
 for(let n=0;n<7;n++)for(let i=0;i<10;i++)
 for(const [level,mode] of [[0,'race'],[1,'race'],[2,'race'],[1,'time']]){
  const a=make(A,n,i,level,mode),b=make(B,n,i,level,mode);
  assert.equal(b.player.assist,mode==='time'?.6:[1,.6,.3][level]);
  for(let k=0;k<1600;k++){
   const u={throttle:k<1480?1:0,steer:k<910?0:k<1050?1:k<1140?-1:0,
    hand:k>=930&&k<1010,boost:k>=1250&&k<1420,brake:k>=1480?1:0};
   const skid=a.player.skid;
   a.update({...u},1/120);b.update({...u},1/120);
   ticks++;
   if(!skid&&a.player.skid)entries++;
   if(skid&&!a.player.skid)exits++;
   for(const key of ['skid','out','slip','speed','vx','vz','yaw','assist','x','y','z','d','boosting'])
    assert.equal(a.player[key],b.player[key],n+'/'+i+'/'+level+'/'+mode+'/'+k+'/'+key);
   assert.equal(a.phase,b.phase);assert.equal(a.time,b.time);
  }
 }

 assert.equal(ticks,448000);
 t.diagnostic(`280 runs, ${ticks} ticks, skid entries ${entries}, exits ${exits}`);
 assert.ok(entries>0&&exits>0);
});

const vm=require('node:vm'),P=require(path.join(B,'physics.js')),app=read(B,'app');
const part=(s,start,end)=>{
 const a=s.indexOf(start),b=s.indexOf(end,a+1);
 assert.ok(a>=0&&b>a,start);
 return s.slice(a,b);
};
const model=read(B,'carmodel');
test('10대 표시 치수와 충돌 상자, 네 바퀴 접지와 AO',()=>{
 const dims=[[.842,.450],[.828,.448],[.890,.470],[.780,.420],[.840,.445],
  [.885,.575],[.875,.485],[.852,.548],[.878,.535],[.918,.520]];
 const types=part(model,'const TYPES=','// 옆모습 윤곽');
 const calls=[],ctx={skin:c=>c.surface,clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),
  roadAt:(c,x,z)=>{calls.push([x,z]);return .11},course:{ford:-10},view:0};
 vm.runInNewContext(types+part(app,'function seatFx','function lamps')+
  part(app,'function seatUnder','const drop='),ctx);
 if(A)assert.equal(part(model,'const TYPES=','// wx,'),part(read(A,'carmodel'),'const TYPES=','// 옆모습 윤곽'));
 for(const [i,spec] of P.CARS.entries()){
  const t=ctx.trimType(spec),c=Object.freeze({x:0,y:0,z:0,yaw:0,air:0,isPlayer:true});
  assert.deepEqual([t.wx,t.arch],dims[i]);
  assert.ok(t.open||t.rw-t.arch-.03>t.tail);
  assert.ok(t.wx+.122*(t.r/.34)*(t.r>.4?1.15:1)<=1.075);
  const v={set(){}},m={type:t,under:{position:v,rotation:v,scale:v,material:{}}};
  calls.length=0;ctx.view=0;
  const r=ctx.seatFx(c,m,true);
  assert.deepEqual(calls,[[t.wx,t.fw],[-t.wx,t.fw],[t.wx,t.rw],[-t.wx,t.rw]]);
  for(const h of r.wheel)assert.ok(Math.abs(h+.07-.11)<.00001);
  ctx.seatUnder(c,m,r);assert.ok(m.under.visible);
  ctx.view=2;ctx.seatUnder(c,m,r);assert.ok(!m.under.visible);
  ctx.view=0;
  for(const change of [{air:.07},{y:-11}]){
   ctx.seatUnder({...c,...change},m,r);assert.ok(!m.under.visible);
  }
  assert.ok(ctx.seatFx(c,m,false).wheel.every(h=>h===0));
  const ride={t,group:{position:v,rotation:v},body:{position:{},rotation:{}},
   at:[[1,t.fw],[-1,t.fw],[1,t.rw],[-1,t.rw]],root:{RallyPhysics:P},
   lampM:{userData:{brake:{}}},roll:(a,b,air,h)=>assert.ok(h.every(Number.isFinite))};
  vm.runInNewContext(part(model,'const travel=',' return {group,body'),ride);
  ride.ride(Object.freeze({...c,stroke:.145,roll:.21,pitch:-.1,speed:24}),1/60,null,false,r);
  assert.ok(Number.isFinite(ride.body.position.y)&&ride.body.position.y<=.075);
 }
});
test('차고 100회 전환, 생성 실패 및 반복 해제',()=>{
 let built=0,disposed=0;
 const live=new Set(),ctx={scene:{add:x=>live.add(x),remove:x=>live.delete(x)},
  root:{RallyCar:{build(spec){
   if(!spec.id)throw Error('build');
   built++;return {group:{},body:{},paintM:{},type:{wx:1,nose:2,tail:-2},
    update(){},dispose(){disposed++}};
  }}},shade:{rotation:{},scale:{set(){}}},contact(){},stale(){}};
 vm.runInNewContext('let show=null,keyLast=-1;'+part(read(B,'garage'),'const parked47=', 'return {scene,accent,'),ctx);
 for(const spec of P.CARS)ctx.prepare47(spec);
 assert.equal(live.size,0);
 for(let i=0;i<100;i++){ctx.park47(P.CARS[i%10]);assert.equal(live.size,1)}
 assert.throws(()=>ctx.park47({}),/build/);
 assert.equal(live.size,1);assert.equal(built,10);assert.equal(disposed,0);
 ctx.clearPark47();ctx.clearPark47();assert.equal(disposed,10);assert.equal(live.size,0);
});
test('월드 인계, 중복 출발, 취소, 실패 복구, GP와 컨텍스트 손실',async()=>{
 let starts=0,built=0,compiled=0,freed=0,failed=0,stops=0,active=0,breakCompile=false;
 const noop=()=>{},nodes={},ctx={screen:'menu',CALM:false,tab:'one',race:null,
  clearTimeout:noop,setTimeout:noop,requestAnimationFrame:setImmediate,document:{body:{dataset:{},classList:{toggle:noop}}},
  $:id=>nodes[id]??={style:{},setAttribute:noop},console:{error:()=>failed++,warn:noop},
  camera:{clear:noop},renderer:{shadowMap:{type:1},getRenderTarget:()=>null,
   compile(){compiled++;if(breakCompile)throw Error('compile')}},
  T:{Scene:class{constructor(){assert.equal(++active,1)}add(){}remove(){}traverse(){active--}},PCFSoftShadowMap:1},
  C:{DEFS:[{id:'alley'},{id:'grand'}],makeCourse:n=>({n})},P:{CARS:P.CARS,lane:noop},
  save:{course:0,car:0,gp:{}},shown:()=>0,tier:0,Q:{},miniBase:null,scene:null,envRT:null,
  clearCars:noop,lamps:()=>({dispose:noop}),env47:noop,release:noop,audio:{start:noop},
  garage(){ctx.goMenu()},begin(){starts++;ctx.screen='race'},
  sets:()=>({courses:['alley','grand']}),courseNo:k=>k==='alley'?0:1,
  root:{RallyCar:{build:()=>({group:{},dispose(){freed++}})},
   RallyFx:{sheet:()=>({map:{dispose:noop},dispose:noop}),makeParticles:noop,makeSkids:noop},
   RallyProps:{build:noop},RallyParty:{make:()=>({stop(){stops++}})}}};
 for(const k of ['RallyAlley','RallyGrand'])ctx.root[k]={build(){built++;return {}}};
 vm.runInNewContext('let world,course,school,axle,lights,parts,skids,props,party,cup,counting;'+
  part(app,'const panels47=', 'async function boot')+part(app,'const STAGES=','function env47')+
  part(app,'async function mount','function resize')+part(app,'function enter47','// 차고로')+
  'this.goMenu=()=>go("menu");this.state=()=>[stage,job47,launch47];this.lose=()=>{lost47=true}',ctx);
 const warm=ctx.mount(0,true);
 await Promise.all([warm,...Array.from({length:5},()=>ctx.depart())]);
 assert.deepEqual([built,starts,compiled,stops,freed],[1,1,1,1,1]);
 assert.deepEqual([...ctx.state()],[0,null,false]);assert.equal(nodes.menu.inert,true);
 ctx.goMenu();await ctx.depart();assert.equal(built,1);assert.equal(starts,2);
 ctx.goMenu();ctx.save.course=1;
 const old=ctx.mount(1,true).catch(e=>e);
 ctx.save.course=0;await ctx.depart();assert.equal(typeof await old,'symbol');
 assert.equal(ctx.state()[0],0);assert.equal(starts,3);
 ctx.goMenu();ctx.save.course=1;breakCompile=true;await ctx.depart();
 assert.equal(ctx.screen,'menu');assert.equal(failed,1);assert.equal(active,0);
 assert.deepEqual([...ctx.state()],[-1,null,false]);assert.equal(freed,compiled);
 breakCompile=false;await ctx.depart();assert.equal(starts,4);assert.equal(ctx.state()[0],1);
 ctx.screen='cup';ctx.save.gp.active={round:0};await Promise.all([ctx.gpGo(),ctx.gpGo()]);
 assert.equal(starts,5);assert.equal(ctx.state()[0],0);assert.equal(ctx.save.course,1);
 ctx.goMenu();const pending=ctx.depart();ctx.lose();await pending;
 assert.equal(starts,5);assert.equal(ctx.state()[1],null);assert.equal(ctx.state()[2],false);
});
test('골목 연석 양방향 10대의 접촉 이벤트와 궤적',()=>{
 function run(old){
  const mod=old?(A?k=>require(path.join(A,k+'.js')):original):k=>require(path.join(B,k+'.js'));
  const w=mod('course').makeCourse(1),p=mod('physics'),a=w.at(w.start+60);
  const trace=[],hits=[];
  for(const s of [-1,1])for(const spec of p.CARS){
   const c=p.makeCar(spec,w,w.start+60,s*(a.half-1.3));
   c.vx=-s*a.tz*17;c.vz=s*a.tx*17;
   for(let j=0;j<20;j++){
    p.step(c,{},w,1/120,(_,kind,v,x,y,z,nx,nz,vt,id)=>{
     if(id==='curb')hits.push([s,spec.id,j,v,x,y,z,nx,nz,vt]);
    });
    trace.push([c.x,c.y,c.z,c.yaw,c.d,c.stroke]);
   }
  }
  assert.equal(new Set(hits.map(h=>h[0]+h[1])).size,20);
  return {hits,trace};
 }
 assert.deepEqual(run(false),run(true));
});
test('휠과 깊이 셰이더의 회전 보정, 차량별 uniform과 공용 문자 맵',()=>{
 const ink={},ctx={T:{Color:class{},MeshDepthMaterial:class{}},tyreMap:()=>ink};
 vm.runInNewContext(part(model,'function wheelFinish','function build('),ctx);
 const base={clone:()=>({})},angles=new Set();
 for(const spec of P.CARS){
  const f=ctx.wheelFinish(base,spec);angles.add(f.angle);
  for(const m of [f.mat,f.depth]){
   const s={uniforms:{},vertexShader:['begin_vertex','beginnormal_vertex','uv_vertex'].map(k=>'#include <'+k+'>').join('\n'),fragmentShader:'#include <color_fragment>'};
   m.onBeforeCompile(s);assert.equal(s.uniforms.roll47,f.angle);
   assert.match(s.vertexShader,/transformed.yz=undo47/);
   if(m===f.mat){assert.equal(s.uniforms.ink47.value,ink);assert.match(s.vertexShader,/objectNormal.yz=undo47/)}
   assert.throws(()=>m.onBeforeCompile({...s,vertexShader:''}),/chunk/);
  }
 }
 assert.equal(angles.size,10);
});
