/* 화면 전환, 입력, 카메라, 반복 */
(function(root){
'use strict';
const T=root.THREE,C=root.RallyCourse,P=root.RallyPhysics,R=root.RallyRace,K=root.RallyKit,Rank=root.RallyRank,GP=root.RallyGp,$=id=>document.getElementById(id),{clamp,mix}=C;
const KEY='seogwang-rally-v1',TOUCH=matchMedia('(pointer:coarse)').matches;
// 저장값이 상해도 열리게 틀린 칸만 처음 값으로 돌린다. 맞는 값과 모르는 칸은 그대로 둔다
const box=v=>v&&typeof v==='object'?{...v}:{},getBox=k=>{try{return box(JSON.parse(localStorage.getItem(k)));}catch{return {};}};
const VERS=Object.fromEntries(C.DEFS.map((d,i)=>[d.id,Rank.COURSES[i]]).filter(v=>v[1]));
function tidy(o){const s={course:0,car:0,mode:'race',level:1,gfx:'',snd:1,mus:1,auto:1,move:'',...box(o)},only=(k,list,v)=>{if(!list.includes(s[k]))s[k]=v;};only('course',[...C.DEFS.keys()],0);only('mode',['race','time'],'race');only('level',[0,1,2],1);for(const k of ['snd','mus','auto'])only(k,[0,1],1);
 for(const [k,own] of [['best',/^(c\d+:)?(time|race\d)$/],['lap',/^\d+$/]]){const b=s[k]=box(s[k]);for(const n in b)if(own.test(n)&&!(Number.isFinite(b[n])&&b[n]>0))delete b[n];}s.gp=GP.tidy(s.gp,P.CARS.map(c=>c.id),VERS);return s;}
const save=tidy(getBox(KEY));
// 구름 공항과 제주 바람길은 2026-12-31에 길을 새로 그렸다. 옛 길의 기록은 지우지 않고 skyOld, jejuOld로 옮기고 새로 쌓는다
for(const [id,n] of [['sky',4],['jeju',6]])if(save[id]!==2){const old={};for(const k in save.best)if(k.startsWith('c'+(n+1)+':')){old[k]=save.best[k];delete save.best[k];}if(save.lap[n]){old.lap=save.lap[n];delete save.lap[n];}if(Object.keys(old).length)save[id+'Old']=old;save[id]=2;}
// 순위용 값(기기 확인값, 별명, 보관 기록)은 기기 기록과 따로 둔다
const RKEY='seogwang-rally-rank-v1',rget=()=>getBox(RKEY),rset=(k,v)=>{try{localStorage.setItem(RKEY,JSON.stringify({...rget(),[k]:v}));return true;}catch{return false;}};
const rank=Rank.create({load:k=>rget()[k]??null,save:rset,rpc:(f,data)=>(Rank.live(location)?Rank.online:Rank.offline)(f,data)});
// 고른 차는 이름표로 기억한다. 14대일 때의 번호로 남은 기록은 이름표로 바꾸고, 빠진 차는 비슷한 차로 잇는다
const OLD=['baram','kongdu','bulmat','byeot','cream','bam','ttang','sikpan','baram','bam','cream','berry','byeot','village01'];save.car=Math.max(0,P.CARS.findIndex(c=>c.id===(save.carId||OLD[save.car])));save.carId=P.CARS[save.car].id;
// 화면 움직임(흔들림, 속도 번짐, 시야 넓어짐). 처음에는 기기의 '움직임 줄이기'를 따르고 설정에서 바꿀 수 있다
if(save.move!==0&&save.move!==1)save.move=matchMedia('(prefers-reduced-motion:reduce)').matches?0:1;let CALM=!save.move;
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save));return true;}catch{return false;/* 저장이 막혀도 이번 판은 계속한다 */}};
const QUALITY={low:{tex:256,shadow:1024,shadowRange:42,cell:9,detail:.35,leaves:30,crowd:.45,post:false,ratio:1,particles:200,petals:90},mid:{tex:256,shadow:1536,shadowRange:52,cell:6.5,detail:.7,leaves:44,crowd:.7,post:true,samples:2,ratio:1.25,particles:440,petals:200},high:{tex:512,shadow:4096,shadowRange:78,cell:5,detail:1,leaves:64,crowd:1.1,post:true,samples:4,ratio:1.75,particles:720,petals:320}};
if(!Object.keys(QUALITY).includes(save.gfx))save.gfx=TOUCH?'low':'mid';
const Q=QUALITY[save.gfx],fmt=t=>{const c=Math.floor(t*100+1e-6);return `${Math.floor(c/6000)}:${String(Math.floor(c/100)%60).padStart(2,'0')}.${String(c%100).padStart(2,'0')}`;};
document.body.classList.toggle('touch',TOUCH);
let renderer,den,envRT,scene,camera,post,world,school,parts,skids,props,party,course,race=null,models=[],screen='load',paused=false,view=0,ratio=Q.ratio,shake=0,bump=0,zone='',callT=0,bigT=0,lastCount=9,lapSeen=1,clock=0,endT=0,slow=0,frames=0,tune=0;
let axle,lights;
const audio=root.RallyAudio.make();audio.sound=!!save.snd;audio.music=!!save.mus;
const panels47={menu:'menu',race:'hud',done:'done',cup:'cupDone',load:'load'};
const wait=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
const go=s=>{
 if(!panels47[s])throw Error('화면 키 '+s);
 screen=s;document.body.classList.toggle('calm47',CALM);
 for(const [key,id] of Object.entries(panels47)){
  const node=$(id);node.inert=key!==s;
  node.setAttribute('aria-hidden',String(key!==s));
 }
 document.body.dataset.screen=s;
 if(s==='menu')schedule47();
};
function progress47(text,percent){
 const bar=$('loadBar');
 $('loadText').textContent=text;bar.style.width=percent+'%';
 bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',text);
 bar.setAttribute('aria-valuenow',String(percent));
}
async function load(text,percent){
 if(lost47)throw cancelled47;
 if(job47){job47.text=text;job47.pct=percent}
 if(screen==='load')progress47(text,percent);
 await wait();await wait();
 while(document.hidden&&!lost47)await wait();
 if(lost47)throw cancelled47;
}

async function boot(){
 go('load');
 try{renderer=new T.WebGLRenderer({canvas:$('view'),antialias:!Q.post,powerPreference:'high-performance'});}catch{$('loadText').textContent='이 기기에서는 3D 화면을 열 수 없어요. 다른 브라우저로 열어 주세요.';return;}
 $('view').addEventListener('webglcontextlost',e=>{e.preventDefault();lost47=true;serial47++;clearTimeout(idle47);if(job47)job47.cancel=true;den?.clearPark();$('loadText').textContent='화면이 멈췄어요. 새로고침해 주세요.';go('load');});
 addEventListener('pagehide',e=>{
  if(e.persisted)return;
  lost47=true;serial47++;clearTimeout(idle47);
  if(job47)job47.cancel=true;
  den?.clearPark();disposeWorld47();root.RallyCar.disposeShared();renderer.dispose();
 });
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;K.setAniso(Math.min(Q.tex>256?12:6,renderer.capabilities.getMaxAnisotropy()));
 camera=new T.PerspectiveCamera(60,1,.12,4200);
 post=root.RallyFx.makePost(renderer,Q.post,Q.samples);await load('정비소 문 여는 중',30);den=root.RallyGarage.build(renderer,Q);resize();await load('랠리카 닦는 중',80);ui();rankUi();await load('출발 준비 끝',100);garage();loop.last=performance.now();requestAnimationFrame(loop);
}
// 코스마다 짓는 법. 새 코스는 여기에 올린다. lite: 물건이 많아 휴대폰 화질에서는 멀리 있는 것과 그림자를 덜 그린다
const STAGES={school:{word:'등굣길 닦는 중',step:'벚꽃 심는 중',at:28,async build(q){world=root.RallyWorld.build(scene,course,q);await load('학교 세우는 중',66);if(job47?.cancel||lost47)throw cancelled47;return root.RallySchool.build(scene,course,q,world);}},
 alley:{word:'골목길 닦는 중',step:'집집마다 불 켜는 중',maker:'RallyAlley'},grand:{word:'한강 다리 놓는 중',step:'서울에 불 켜는 중',maker:'RallyGrand',lite:{near:.55}},meadow:{word:'점심시간에 스르르 잠드는 중',step:'꿈속에 꽃씨 뿌리는 중',maker:'RallyMeadow'},skyport:{word:'구름 위에 활주로 까는 중',step:'비행기 띄우는 중',maker:'RallySkyport'},store:{word:'매점 문 여는 중',step:'과자 진열하는 중',maker:'RallyStore'},jeju:{word:'제주 바람 부르는 중',step:'돌담 쌓고 유채꽃 심는 중',maker:'RallyJeju',lite:{near:.55}}};
// stage: 준비 완료된 월드만 가리킨다. GP는 save.course를 바꾸지 않는다.
let stage=-1;const LITE=()=>save.gfx==='low'&&STAGES[C.DEFS[stage].id].lite;
// 고른 코스의 세상을 새로 만든다. 앞 코스의 그래픽 메모리는 비운다
let job47=null,launch47=false,lost47=false,serial47=0,idle47=0;
const cancelled47=Symbol('cancelled');
function target47(){
 if(tab!=='gp')return save.course;
 const a=going();
 return courseNo(sets(a).courses[a?.round??0]);
}
function schedule47(){
 const token=++serial47;clearTimeout(idle47);
 const ok=()=>token===serial47&&!lost47&&!launch47&&!race&&screen==='menu';
 const later=(ms,f)=>{idle47=setTimeout(()=>{
  if(!ok())return;
  const run=()=>{if(ok())f()};
  if(root.requestIdleCallback)root.requestIdleCallback(run,{timeout:950});
  else requestAnimationFrame(run);
 },ms)};
 const pump=async()=>{
  if(!ok())return;
  if(document.hidden||document.querySelector('dialog[open]')){later(400,pump);return}
  const n=target47(),id=shown(),N=P.CARS.length;
  const order=[1,N-1,...Array.from({length:N},(_,j)=>j)];
  const next=order.map(k=>P.CARS[(id+k)%N]).find(s=>!den.hasCar(s.id));
  try{
   const adjacent=[(id+1)%N,(id+N-1)%N].some(i=>!den.hasCar(P.CARS[i].id));
   if(adjacent&&next)den.prepare(next);
   else if(stage!==n)await mount(n,true);
   else if(next)den.prepare(next);
   else return;
  }catch(e){if(e!==cancelled47)console.warn('미리 준비 실패',e);return}
  if(ok())later(115,pump);
 };
 later(550,pump);
}
function disposeWorld47(){
 stage=-1;
 if(scene){
  clearCars();lights?.dispose();axle?.dispose();axle?.map.dispose();
  const seen=new Set();
  const free=x=>{if(x&&!seen.has(x)){seen.add(x);x.dispose?.()}};
  scene.traverse(o=>{
   free(o.geometry);
   if(o.isInstancedMesh||o.isLight)free(o);
   for(const m of [o.material].flat())if(m&&!seen.has(m)){
    for(const v of Object.values(m))if(v?.isTexture&&v!==envRT?.texture)free(v);
    for(const u of Object.values(m.uniforms||{}))
     if(u.value?.isTexture&&u.value!==envRT?.texture)free(u.value);
    free(m);
   }
  });
  scene.remove(camera);camera.clear();
 }
 envRT?.dispose();
 scene=course=school=world=parts=skids=props=party=lights=axle=envRT=null;
 miniBase=null;
}
function env47(stage){
 const env=new T.Scene();env.add(world.sky.mesh.clone());const floor=new T.Mesh(new T.CircleGeometry(9,24),new T.MeshBasicMaterial({color:'#3a3828'}));floor.rotation.x=-Math.PI/2;floor.position.y=-1.2;env.add(floor);
const tint=['#968472','#bf7858','#434c83','#ad8aba','#8db6d4','#ce9567','#609eac'][stage];
floor.material.color.set(tint).multiplyScalar(.42);
let skyline;
if(tier){
 const B=new K.Bag(),n=tier===1?8:12;
 for(let i=0;i<n;i++){
  const a=i*K.TAU/n;
  B.add(new T.PlaneGeometry(24/n,i%3?.48:1.3),i%3?tint:'#fff4da',
   K.M(5*Math.sin(a),i%3?.25:.78,5*Math.cos(a),a));
 }
 skyline=B.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
  {cast:false,receive:false});env.add(skyline);
}
const target=renderer.getRenderTarget(),pm=new T.PMREMGenerator(renderer);
world.sky.mat.uniforms.gain.value=.5;try{envRT=pm.fromScene(env,.02);scene.environment=envRT.texture}
finally{
 if(renderer.getRenderTarget()!==target)renderer.setRenderTarget(target);
 pm.dispose();world.sky.mat.uniforms.gain.value=1;
 floor.geometry.dispose();floor.material.dispose();
 if(skyline){skyline.geometry.dispose();skyline.material.dispose()}
}
}
async function mount(n=save.course,idle=false){
 const kind=C.DEFS[n]?.id,S=STAGES[kind];
 if(!S)throw Error('짓는 법이 없는 코스: '+kind);
 if(scene){if(stage===n&&!job47)return;}
 if(lost47||idle&&(race||screen!=='menu'||launch47))throw cancelled47;
 if(job47){
  const old=job47;
  if(old.n===n&&!old.cancel){
   if(!idle){old.idle=false;progress47(old.text,old.pct)}
   return old.promise;
  }
  old.cancel=true;
  try{await old.promise}catch(e){if(e!==cancelled47)console.warn(e)}
  if(idle&&(screen!=='menu'||launch47||target47()!==n))throw cancelled47;
  return mount(n,idle);
 }
 const j={n,idle,cancel:false,text:S.word,pct:4,promise:null};
 job47=j;
 const guard=()=>{
  if(j.cancel||lost47||j.idle&&(screen!=='menu'||target47()!==n))throw cancelled47;
 };
 const step=async(text,pct)=>{guard();await load(text,pct);guard()};
 j.promise=Promise.resolve().then(async()=>{
  await step(S.word,6);
  disposeWorld47();
  const lite=save.gfx==='low'&&S.lite;
  const q=lite?{...Q,...S.lite}:Q;
  scene=new T.Scene();scene.add(camera);
  course=C.makeCourse(n);P.lane(course);
  await step(S.step,S.at||30);
  if(S.build)school=await S.build(q);
  else{
   world=root[S.maker].build(scene,course,q);
   school={update:world.tick,steam:world.steam};
  }
  await step('하늘과 도장 준비',74);
  env47(n);
  await step('노면과 결승선 준비',84);
  axle=root.RallyFx.sheet(scene,2+4*tier);lights=lamps(axle.map);
  parts=root.RallyFx.makeParticles(scene,Q,()=>CALM);
  skids=root.RallyFx.makeSkids(scene,course);
  props=root.RallyProps.build(scene,course,Q);
  party=root.RallyParty.make(scene,camera,course,Q,()=>CALM);party.stop();
  await step('화면 프로그램 준비',92);
  const warm=root.RallyCar.build(P.CARS[shown()]);
  const shadow=renderer.shadowMap.type,target=renderer.getRenderTarget();
  try{
   scene.add(warm.group);
   renderer.shadowMap.type=lite?T.PCFShadowMap:T.PCFSoftShadowMap;
   renderer.compile(scene,camera);
  }finally{
   renderer.shadowMap.type=shadow;
   scene.remove(warm.group);warm.dispose();
   if(renderer.getRenderTarget()!==target)renderer.setRenderTarget(target);
  }
  await step('출발 준비 끝',100);
  stage=n;
 }).catch(e=>{
  if(stage===-1)disposeWorld47();
  throw e;
 }).finally(()=>{if(job47===j)job47=null});
 return j.promise;
}
function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,ratio));renderer.setSize(w,h,false);const s=renderer.getDrawingBufferSize(new T.Vector2());post.setSize(s.x,s.y);den.resize(s.x,s.y);camera.aspect=w/h;camera.updateProjectionMatrix();}
function bindUnder(m){
 const g=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const mat=new T.MeshBasicMaterial({map:axle.map,color:0x15121a,transparent:true,
  opacity:.36,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 const o=new T.Mesh(g,mat);
 o.visible=false;o.renderOrder=0;o.castShadow=o.receiveShadow=false;
 m.under=o;scene.add(o);
}
function seatUnder(c,m,r){
 const o=m.under,t=m.type;
 o.visible=c.air<.065&&!(c.y<course.ford)&&!(c.isPlayer&&view===2);
 if(!o.visible)return;
 const z=(t.fw+t.rw)*.5,x=c.x+Math.sin(c.yaw)*z,Z=c.z+Math.cos(c.yaw)*z;
 const y=r.fine?roadAt(c,x,Z):c.y+.11;
 o.position.set(x,y+.014,Z);
 o.rotation.set(-r.grade,c.yaw,0,'YXZ');
 o.scale.set(2*t.wx+.47,1,(t.fw-t.rw)+1.25);
 o.material.opacity=(t.open?.30:.36)*Math.max(0,1-c.air/.065);
}
const drop=m=>{
 if(m.under){scene.remove(m.under);m.under.geometry.dispose();m.under.material.dispose();m.under=null}
 scene.remove(m.group);m.dispose();
};
function clearCars(){for(const m of models)drop(m);models=[];}

/* 차고 */
const fin=(v,small)=>{document.body.classList.toggle('fin',v);v?party.start(small):party&&party.stop();};
function garage(){race?.events.clear();shake=bump=0;axle?.reset();lights?.reset();parts?.reset();race=null;renderer.shadowMap.type=T.PCFSoftShadowMap;audio.hush();fin(false);paused=false;if(scene&&stage>=0){props.reset();clearCars();skids.clear();}audio.play(false);const spec=P.CARS[shown()];den.park(spec);
 $('dept').textContent=`${spec.kind} · ${spec.dept} · ${shown()+1}/${P.CARS.length}`;$('carName').textContent=spec.name;$('carNote').textContent=spec.note;const bar=(v,a,b)=>Math.round(clamp((v-a)/(b-a),0,1)*82+18);
 $('stats').innerHTML=[['최고 속도',bar(spec.top,46.5,51.3)],['가속',bar(spec.accel,10.3,11.5)],['코너링',bar(spec.grip,.97,1.05)],['흙길',bar(spec.rough,.92,1.08)]].map(([a,b])=>`<dt>${a}</dt><dd><i style="width:${b}%"></i></dd>`).join('');bestText();if(!tops)getTops().then(()=>{if(screen==='menu')bestText();});go('menu');invalidate();}
const soloKey=(n,level)=>(n?'c'+(n+1)+':':'')+'race'+level; // 그랑프리 라운드가 남길 칸. 아래 bestKey의 레이스 칸과 같다
const bestKey=()=>(save.course?'c'+(save.course+1)+':':'')+(save.mode==='time'?'time':'race'+save.level);
// 내 베스트랩. 한 바퀴 코스는 예전 완주 기록도 한 바퀴 기록으로 친다
const myLap=(n=save.course)=>{const k=n?'c'+(n+1)+':':'',l=[save.lap[n],...((C.DEFS[n].laps||1)<2?['time','race0','race1','race2'].map(m=>save.best[k+m]):[])].filter(Boolean);return l.length?Math.min(...l):0;};
// 랩타임이 이 코스 전체에서 몇 위인지 짧게 적는다
const place=t=>Rank.standing(tops?.[Rank.COURSES[save.course]],Math.floor(t*1000+1e-6),rget().nickname,places?.[Rank.COURSES[save.course]]),placeText=t=>{const p=t?place(t):null;return p?p.place?`종합 ${p.place}위`:`종합 ${p.up}위 밖`:'';};
function bestText(){const b=save.best[bestKey()],l=myLap(),p=placeText(l);$('best').textContent=(b?`내 최고 기록 ${fmt(b)}`:'아직 기록이 없어요. 첫 완주에 도전!')+(l?` · 베스트랩 ${fmt(l)}${p?` (${p})`:''}`:'');cupUi();}

/* 경주 시작과 끝 */
// 이 코스를 완주한 내 가장 빠른 기록. 상대 차가 여기에 맞춰 달린다
const fastest=()=>{const k=save.course?'c'+(save.course+1)+':':'',l=['time','race0','race1','race2'].map(m=>save.best[k+m]).filter(Boolean);return l.length?Math.min(...l):0;};
// 순위가 없는 코스는 서버를 부르지 않고 기기에만 남긴다
const ranked=()=>!C.DEFS[save.course].local;
function begin(){
if(lost47||stage<0||job47)return;
renderer.shadowMap.type=LITE()?T.PCFShadowMap:T.PCFSoftShadowMap;
camera.updateProjectionMatrix();slow=frames=0;tune=0;
resize();loop.last=performance.now();
 race?.events.clear();shake=bump=0;axle?.reset();lights?.reset();parts?.reset();exhibit=null;points=[];fin(false);props.reset();counting=false;if(cup||!ranked())run=null;else{run=rank.begin(Rank.COURSES[save.course],P.CARS[save.car].id);run.time=save.mode==='time';getTops();run.ticket.then(t=>t&&flush());}audio.start();clearCars();skids.clear();race=R.makeRace(cup?{course,carIndex:carNo(cup.carId),roster:cup.roster.map(carNo),level:cup.level,best:save.gp[cup.series].roundBest[cup.level]?.[course.id]||0}:{course,carIndex:save.car,mode:save.mode,level:save.level,best:fastest(),pick:Math.random});for(const c of race.cars){const m=root.RallyCar.build(c.spec);scene.add(m.group);models.push(m);bindUnder(m);c.box=m.type;if(LITE()&&!c.isPlayer)m.group.traverse(o=>{if(o!==m.body.children[0])o.castShadow=false;});}paused=false;zone='';callT=0;$('call').textContent='';if(world.begin)world.begin();lapN=-1;lastCount=9;lapSeen=1;endT=0;big('');camera.userData.ready=false;$('pos').hidden=race.mode==='time';release();go('race');audio.play(true);}
// 완주 기록과 랩타임을 코스 n의 개인 기록에 남긴다. 단일 코스와 그랑프리가 함께 쓴다
function keep(n,k,mine,lap){const was=myLap(n),old=save.best[k],best=!old||mine<old,fast=!was||lap<was;if(best)save.best[k]=mine;if(fast)save.lap[n]=lap;return {was,old,best,fast};}
function finish(){const lap=Math.min(...race.laps),list=race.results(),me=list.find(r=>r.isPlayer),mine=me.time,{was,old,best,fast}=keep(save.course,bestKey(),mine,lap);if(best||fast)store();
 $('doneTitle').textContent=race.mode==='time'?(best||fast?'새 기록이에요!':`${course.goal} 도착!`):me.rank===1?`1등으로 ${course.goal} 도착!`:`${me.rank}등으로 ${course.goal} 도착`;$('doneTime').textContent=course.laps>1?`완주 ${fmt(mine)}${best?' · 내 최고 기록':' · 내 최고 '+fmt(old)}`:'';
 $('doneLap').textContent=fmt(lap);$('lapWord').textContent=course.laps>1?'가장 빠른 바퀴':'랩타임';record={lap,was,fast};versus();
 const ol=$('list');ol.textContent='';if(race.mode==='race')for(const r of list){const li=document.createElement('li');if(r.isPlayer)li.className='me';for(const t of [r.rank,r.spec.name,(r.done?'':'약 ')+fmt(r.time)]){const s=document.createElement('span');s.textContent=t;li.append(s);}ol.append(li);}
 offer(mine,lap);go('done');document.querySelector('.sheet').scrollTop=0;if(!keys.hand)$('again').focus({preventScroll:true});toName();}
// 랩타임을 내 최고, 역대 1위와 견준다. 앞서면 빨라요, 뒤지면 늦어요로 글로도 알린다
let record=null;const cs=t=>Math.floor(t*100+1e-6),gapText=(a,b)=>{const d=cs(a)-cs(b);return [d?`${(Math.abs(d)/100).toFixed(2)}초 ${d<0?'빨라요':'늦어요'}`:'똑같아요',d<0?'up':d?'down':''];};
// 개인 기록과 종합 순위를 나란히 놓는다
function versus(){const {lap,was,fast}=record,p=ranked()?place(lap):null,top=tops?.[Rank.COURSES[save.course]]?.[0],first=ranked()&&!!tops&&(!top||cs(lap)<cs(top.ms/1000)),dl=$('versus'),mine=was?gapText(lap,was):['첫 기록이에요',''];dl.textContent='';
 $('myBest').textContent=fmt(fast?lap:was);$('myGap').textContent=fast?(was?`${mine[0].replace('빨라요','당겼어요')}`:mine[0]):mine[0];$('allPlace').textContent=p?p.place?p.place+'위':p.up+'위 밖':'–';$('allWord').textContent='종합 순위'+(p&&p.of?` · ${p.of}명 중`:'');$('allGap').textContent=!p?(!ranked()?'아직 순위가 없어요':tops?'':'불러오지 못했어요'):p.up?`${p.up}위까지 ${(p.gap/100).toFixed(2)}초`:'가장 빨라요';$('allPlace').className=p&&p.place?'in':'';
 $('badge').textContent=first?'역대 1위 랩타임!':fast?(was?'랩타임 신기록!':'첫 랩타임 기록!'):'';
 for(const [name,t,none] of !ranked()?[]:[[top?`역대 1위 ${top.nickname}`:'역대 1위',top?top.ms/1000:0,tops?'아직 없어요':'불러오지 못했어요']]){const [say,cls]=t?gapText(lap,t):[none,''];for(const [tag,text,c] of [['dt',name,''],['dd',t?fmt(t):'',''],['dd',say,cls]]){const e=document.createElement(tag);e.textContent=text;e.className=c;dl.append(e);}}}
// 별명 칸이 열리면 바로 쓸 수 있게 한다. 휴대폰은 자판이 화면을 가리지 않게 누를 때 연다
const toName=()=>{const a=document.activeElement;if(!TOUCH&&screen==='done'&&!$('register').hidden&&!$('ranks').open&&(a===$('again')||a===document.body)){const n=$('nickname');n.focus({preventScroll:true});n.setSelectionRange(n.value.length,n.value.length);}};

/* 그랑프리: 시즌마다 세 코스 점수 합산. 기기에만 남기고 순위 서버는 부르지 않는다. 완주한 라운드는 그 코스의 개인 기록(레이스, 같은 난이도)에도 남긴다 */
let cup=null,counting=false,tab=save.gp.active?'gp':'one',safe=true;
const LEVELS=['쉬움','보통','어려움'],sets=a=>GP.SERIES[a?a.series:save.gp.season],carNo=id=>P.CARS.findIndex(c=>c.id===id),courseNo=id=>C.DEFS.findIndex(d=>d.id===id),going=()=>tab==='gp'?save.gp.active:null,shown=()=>going()?carNo(going().carId):save.car;
const put=(to,tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;to.append(e);return e;},UNSAVED='이 기기에는 저장되지 않아 이 화면에서만 이어갈 수 있어요.';
// 라운드마다 글로도 진행을 알린다
function steps(ol,a){ol.textContent='';sets(a).courses.forEach((id,i)=>{const r=a?.rounds[i],me=r&&GP.scoreOf(r,a.carId),now=a&&a.round===i,li=put(ol,'li',null,r?'past':now?'now':'');put(li,'small',i+1+'R'+(r?me.rank?' 완료':' 포기':now?' 차례':''));put(li,'b',C.DEFS[courseNo(id)].name);put(li,'em',me?me.rank?`${me.rank}위 · ${me.points}점`:'0점':C.DEFS[courseNo(id)].laps>1?'2바퀴':C.DEFS[courseNo(id)].goal+'까지');});}
function cupUi(){const on=tab==='gp';document.body.classList.toggle('gp',on);const a=going(),b=save.gp[save.gp.season].best[save.level];for(const e of $('season').children){e.setAttribute('aria-pressed',String(e.dataset.v===save.gp.season));e.disabled=!!a;}$('gpName').textContent=sets(a).name;for(const e of $('kind').children)e.setAttribute('aria-pressed',String(e.dataset.v===tab));$('courses').hidden=$('mode').hidden=on;$('gpCard').hidden=!on;$('level').hidden=on?!!a:save.mode==='time';$('prev').disabled=$('next').disabled=!!a;$('gpDrop').hidden=!a;calm('gpDrop','대회 포기');
 $('start').textContent=!on?'출발':a?a.round+1+'R 이어하기':'그랑프리 출발';if(!on)return;steps($('gpSteps'),a);const me=a&&a.round&&GP.standings(a).find(r=>r.id===a.carId);
 $('gpNote').textContent=(a?`${LEVELS[a.level]} · ${me?`지금 종합 ${me.rank}위, ${me.points}점`:'1R부터 달려요'}`:b?`내 최고 ${b.points}점 · 종합 ${b.rank}위`:'차 한 대로 세 코스를 달려 점수를 모아요. 만점 36점!')+(safe?'':' '+UNSAVED);$('best').textContent='';}
// 되돌릴 수 없는 단추는 두 번 눌러야 듣는다
const calm=(id,text)=>{$(id).textContent=text;$(id).dataset.ask='';},twice=(id,text,go)=>{$(id).onclick=()=>{audio.click();if($(id).dataset.ask){calm(id,text);go();}else{$(id).textContent='한 번 더 누르면 포기해요';$(id).dataset.ask=1;}};};
function enter47(n){
 if(launch47||lost47||!['menu','cup'].includes(screen))return false;
 launch47=true;serial47++;clearTimeout(idle47);
 try{audio.start()}catch(e){launch47=false;fallback47(e);return false}
 if(job47||stage!==n){
  if(job47?.n===n)job47.idle=false;
  progress47(job47?.n===n?job47.text:'코스 준비',job47?.n===n?job47.pct:0);
  go('load');
 }
 return true;
}
function fallback47(e){
 if(lost47)return;
 console.error(e);
 race=null;cup=null;counting=false;release();
 garage();
 $('start').textContent='준비 실패 · 다시 시도';
}
async function depart(){if(!enter47(save.course))return;try{if(stage!==save.course||job47)await mount();if(!lost47)begin()}catch(e){fallback47(e)}finally{launch47=false}}
async function gpGo(){
 if(launch47||lost47||!['menu','cup'].includes(screen))return;
 if(!save.gp.active){
  save.gp.active=GP.begin(save.gp.season,P.CARS[save.car].id,P.CARS.map(c=>c.id),save.level,VERS);
  safe=store();
 }
 cup=save.gp.active;
 const n=courseNo(sets(cup).courses[cup.round]);
 if(!enter47(n))return;
 try{
  if(stage!==n||job47)await mount(n);
  if(!lost47)begin();
 }catch(e){fallback47(e)}finally{launch47=false}
}
// 차고로
function goHome(){cup=null;counting=false;garage();picker.sync();if(tops)getTops();}
// 남은 상대까지 모두 들어온 뒤에 점수를 매긴다
function gpRound(){const a=cup,solo=courseNo(course.id),t=race.player.finish,lap=t?Math.min(...race.laps):0,kept=t?keep(solo,soloKey(solo,a.level),t,lap):{};GP.record(a,race.results().map(r=>[r.spec.id,r.done?r.time:0]));const end=GP.over(a),i=a.round-1,rows=GP.standings(a),me=rows.find(r=>r.id===a.carId),now=me.each[i],last=end&&GP.settle(save.gp,a);safe=store();
 $('cupTitle').textContent=!end?`${i+1}R ${now.rank?now.rank+'위':'포기'} · ${now.points}점${now.rank?' 획득!':''}`:!last.clean?'끝까지 달렸어요!':me.rank===1?`그랑프리 ${sets(a).season} 챔피언!`:me.rank<4?'시상대에 올랐어요!':'세 경기를 모두 완주했어요!';
 $('cupSum').textContent=`종합 ${me.rank}위 · ${me.points}점`;$('cupArt').toggleAttribute('hidden',!end||me.rank>3);$('cupArt').setAttribute('class',['','gold','silver','bronze'][me.rank]||'');
 $('cupNote').textContent=[end&&P.CARS[carNo(a.carId)].name,last&&last.fresh&&'그랑프리 최고 기록!',kept.fast?`${course.name} 랩타임 신기록! ${fmt(lap)}`:kept.best&&`${course.name} 완주 신기록! ${fmt(t)}`,last&&!last.clean&&'포기한 라운드가 있어 최고 기록에는 넣지 않아요.',!safe&&UNSAVED].filter(Boolean).join(' · ');
 steps($('cupSteps'),a);const ol=$('cupList');ol.textContent='';for(const r of rows){const li=put(ol,'li',null,r.id===a.carId?'me':'');put(li,'span',r.rank);put(li,'span',P.CARS[carNo(r.id)].name);put(li,'span',r.each.map(x=>x.rank?x.points:'포기').join(' + '));put(li,'b',r.points+'점');}
 $('cupNext').textContent=end?'한 번 더':'다음 라운드';$('cupLater').textContent=end?'차고로':'나중에 계속';$('cupDone').className=CALM?'':'move';release();go('cup');document.querySelector('#cupDone .sheet').scrollTop=0;$('cupNext').focus({preventScroll:true});}
function gpKeys(){$('season').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled||b.dataset.v===save.gp.season)return;save.gp.season=b.dataset.v;invalidate();safe=store();audio.start();audio.click();cupUi();schedule47();};$('kind').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.v===tab)return;tab=b.dataset.v;invalidate();audio.start();audio.click();garage();};
 $('cupNext').onclick=gpGo;$('cupLater').onclick=goHome;twice('gpDrop','대회 포기',()=>{save.gp.active=null;safe=store();garage();});twice('giveUp','이 라운드 포기 (0점)',()=>{$('set').close();audio.resume();paused=false;race.retire();endT=-1;count();});}
const count=()=>{counting=true;big('순위 계산 중',true);};

/* 순위 */
let run=null,mineTime=0,mineLap=0,lapRun=null,asked=0,tops=null,places=null;
// 베스트랩 5는 출발할 때 미리 받아 두고, 완주하면 다시 확인한다
// 늦게 온 옛 답이 새 답을 덮지 않게 물은 차례를 센다
let topAsk=0,topGot=0,topBusy=0,picker=null;const getTops=()=>{const my=++topAsk;topBusy++;return Promise.all([rank.laps(),rank.places().catch(()=>null)]).then(([r,p])=>{if(my>topGot){topGot=my;if(r&&typeof r==='object')tops=r;if(p&&typeof p==='object')places=p;}return tops;}).catch(()=>tops).finally(()=>{topBusy--;picker?.rows();});},row=(list,r,car)=>{const li=document.createElement('li');if(r.nickname===rget().nickname)li.className='me';for(const t of [r.place,r.nickname,car(r.car),Rank.fmt(r.ms)]){const s=document.createElement('span');s.textContent=t;li.append(s);}list.append(li);},carName=id=>(P.CARS.find(c=>c.id===id)||{name:''}).name;
const typed=id=>$(id).value.normalize('NFC').trim();
// 누적 순위(타임어택)와 베스트랩 5(두 방식 모두)를 별명 한 번으로 함께 올린다
// 타임어택은 순위 답이 늦거나 끊겨도 랩타임까지 올리도록 먼저 후보로 잡고, 답이 오면 줄인 기록이 아닐 때만 뺀다
function offer(t,lap){if(!run){$('register').hidden=$('tryTime').hidden=true;lapRun=null;$('sent').textContent='이 코스는 아직 온라인 순위가 없어요. 기록은 이 기기에 남아요.';return;}const mine=run,id=mine.course;mineTime=t;mineLap=lap;lapRun=mine.time?rank.lapOf(mine):null;const name=rget().nickname||'';$('register').hidden=!mine.time;$('tryTime').hidden=mine.time;$('send').disabled=false;$('sent').textContent='';$('nickname').value=name;$('askName').textContent=record.fast?'기록을 깼어요! 별명을 남겨 주세요':'별명으로 순위에 올리기';
 mine.ticket.then(async ok=>{if(run!==mine)return;if(!ok){$('register').hidden=true;if(mine.time)$('sent').textContent=Rank.say({reason:'no_ticket'});return;}
  const l=(await getTops())?.[id];if(run!==mine||screen!=='done'||!Array.isArray(l))return;versus();if(mine.result||$('send').disabled)return;const ms=Math.floor(lap*1000+1e-6),own=l.find(r=>r.nickname===name),others=l.filter(r=>r!==own&&r.ms<=ms).length,all=places?.[id],spot=place(lap);
  if(all?!(all.mine&&all.mine<=ms):others<5&&!(own&&own.ms<=ms)){lapRun=lapRun||rank.lapOf(mine);$('askName').textContent=others<5?`베스트랩 5에 들었어요! 역대 ${others+1}위 ${Rank.fmt(ms)}`:spot?.place?`종합 ${spot.place}위 기록이에요! ${Rank.fmt(ms)}`:'별명으로 순위에 올리기';$('register').hidden=false;if(others<5)toName();}
  else{lapRun=null;if(others>=5&&record.fast&&!mine.time)$('sent').textContent=`베스트랩 5까지 ${((cs(lap)-cs(l[4].ms/1000))/100).toFixed(2)}초 남았어요.`;}});}
async function flush(name){const r=await rank.flush(name),mine=run?r.done.filter(d=>d.ticket===run.id):[];if(mine.length&&screen==='done'){$('sent').textContent=mine.map(d=>Rank.say(d.result)).join(' ');$('register').hidden=true;}return r;}
async function board(n){const my=++asked,list=$('board'),fast=$('laps');for(const b of $('rankTabs').children)b.setAttribute('aria-pressed',String(+b.dataset.v===n));list.textContent=fast.textContent='';$('lapsNote').textContent='';$('ranksNote').textContent='불러오는 중…';$('rename').hidden=!rank.needName();
 let rows=null,all=null;try{[rows,all]=await Promise.all([rank.board(Rank.COURSES[n]),getTops()]);}catch{/* 아래에서 안내한다 */}if(my!==asked)return;
 const five=all&&all[Rank.COURSES[n]];for(const r of five||[])row(fast,r,carName);const all1=places?.[Rank.COURSES[n]],mine1=all1?.mine&&Rank.standing(null,all1.mine,'',all1);$('lapsNote').textContent=mine1&&mine1.place?`올린 내 랩타임 ${Rank.fmt(all1.mine)} · 종합 ${mine1.place}위 (${mine1.of}명 중)`:!five?'베스트랩을 불러오지 못했어요.':five.length?'':'아직 비어 있어요. 레이스든 타임어택이든 완주하면 도전할 수 있어요!';
 if(!Array.isArray(rows)){$('ranksNote').textContent='순위를 불러오지 못했어요. 기기 기록은 그대로 있어요.';return;}
 $('ranksNote').textContent=rows.length?'':'아직 기록이 없어요. 첫 번째로 올려 보세요!';
 for(const r of rows)row(list,r,carName);}
function openRanks(){audio.click();$('renamed').textContent='';$('ranks').showModal();$('ranks').scrollTop=0;board(Rank.COURSES[save.course]?save.course:0);}
function rankUi(){
 $('openRanks').onclick=$('doneRanks').onclick=openRanks;$('closeRanks').onclick=()=>$('ranks').close();$('ranks').addEventListener('close',()=>{asked++;});
 $('rankTabs').onclick=e=>{const b=e.target.closest('button');if(b){audio.click();board(+b.dataset.v);}};
 $('tryTime').onclick=()=>{$('mode').querySelector('[data-v=time]').click();begin();};
 $('register').onsubmit=async e=>{e.preventDefault();if(!run||$('send').disabled)return;const mine=run,name=typed('nickname'),jobs=[];$('nickname').blur();$('send').disabled=true;$('sent').textContent='올리는 중…';if(mine.time)jobs.push([mine,mineTime]);if(lapRun)jobs.push([lapRun,mineLap]);const all=[];for(const [j,t] of jobs)all.push(await rank.submit(j,name,t));const r=all.find(x=>x.reason==='nickname_in_use'||x.reason==='nickname_invalid')||all[0],good=all.find(x=>x.ok);if(good){rset('nickname',good.nickname);flush(good.nickname);}if(run!==mine||screen!=='done')return;
  $('send').disabled=false;$('sent').textContent=r.ok||good&&r===all[0]?all.map(Rank.say).join(' '):Rank.say(r);$('register').hidden=r.reason!=='nickname_in_use'&&r.reason!=='nickname_invalid';};
 $('rename').onsubmit=async e=>{e.preventDefault();const name=typed('newname'),wrong=Rank.nameProblem(name);if(wrong){$('renamed').textContent=wrong;return;}$('newname').blur();$('renamed').textContent='올리는 중…';const r=await flush(name);if(r.done.length)rset('nickname',r.done[0].result.nickname);
  $('renamed').textContent=r.needName?Rank.say({reason:'nickname_in_use'}):r.done.length?'기록을 올렸어요.':r.left?'지금은 연결할 수 없어요. 연결되면 자동으로 올려요.':'30분이 지난 기록이라 올리지 못했어요.';if(r.done.length)board([...$('rankTabs').children].findIndex(b=>b.getAttribute('aria-pressed')==='true'));$('rename').hidden=!r.needName;};
 addEventListener('online',()=>flush());setInterval(()=>{if(!document.hidden&&screen!=='race'&&rank.pending())flush();},45000);if(rank.pending())flush();
}
function pause(v){if(!race||screen!=='race')return;paused=v;if(v){race.events.clear();lights.reset();}release();if(v){audio.suspend();openSet(true);}else{audio.resume();if($('set').open)$('set').close();}}
function openSet(inRace){$('setTitle').textContent=inRace?(cup?cup.round+1+'R ':'')+'일시정지':'설정 · 조작법';for(const id of ['resume','retry','garage'])$(id).hidden=!inRace;
 // 그랑프리에서는 들어온 뒤에 다시 달려 순위를 바꿀 수 없다
 const won=inRace&&cup&&race.phase==='done';if(won)$('retry').hidden=$('garage').hidden=true;$('giveUp').hidden=!inRace||!cup||won;calm('giveUp','이 라운드 포기 (0점)');$('retry').textContent=cup?'이 라운드 다시':'처음부터 다시';$('garage').textContent=cup?'나중에 계속':'차고로';$('closeSet').hidden=inRace;$('gfx').parentElement.hidden=inRace;if(!$('set').open)$('set').showModal();}

/* 입력 */
const keys={},MAP={KeyW:'up',ArrowUp:'up',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'hand',ShiftLeft:'boost',ShiftRight:'boost'},held=new Map();
function release(){for(const k in keys)keys[k]=false;held.clear();for(const b of $('touch').children)b.classList.remove('down');}
function input(){const o=input.o||(input.o={}),k=n=>{if(keys[n])return true;for(const h of held.values())if(h===n)return true;return false;},brake=k('brake');o.steer=k('right')-k('left');o.throttle=k('up')||((TOUCH||save.auto)&&!brake)?1:0;o.brake=brake?1:0;o.hand=k('hand');o.boost=k('boost');return o;}
/* 전체화면. 아이폰 사파리처럼 막힌 곳에서는 방법을 알려 준다 */
const page=document.documentElement,enter=page.requestFullscreen||page.webkitRequestFullscreen,isFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
function fullUi(){const all=document.querySelectorAll('.full'),paint=()=>{for(const b of all){b.textContent=isFull()?'전체화면 끝내기':'전체화면';b.setAttribute('aria-pressed',String(isFull()));}},tip=()=>{if(screen!=='race')$('fullTip').showModal();};
 const flip=async()=>{if(!enter)return tip();try{await(isFull()?(document.exitFullscreen||document.webkitExitFullscreen).call(document):enter.call(page,{navigationUI:'hide'}));}catch{tip();}};
 for(const b of all){b.onclick=()=>{audio.click();flip();b.blur();};b.hidden=matchMedia('(display-mode:standalone)').matches||!!navigator.standalone||(!enter&&!!b.closest('#hud'));}
 for(const n of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(n,()=>{paint();resize();});$('closeTip').onclick=()=>$('fullTip').close();paint();return flip;}
function ui(){const flip=fullUi();gpKeys();
 const seg=(id,key,cast,then)=>{const paintSeg=()=>{for(const b of $(id).children)b.setAttribute('aria-pressed',String(String(save[key])===b.dataset.v));};paintSeg();$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;save[key]=cast(b.dataset.v);store();paintSeg();audio.click();then&&then();});};
 seg('mode','mode',String,()=>{invalidate();bestText()});seg('level','level',Number,()=>{invalidate();bestText()});seg('snd','snd',Number,()=>{audio.sound=!!save.snd;});seg('mus','mus',Number,()=>{audio.music=!!save.mus;});seg('auto','auto',Number);seg('move','move',Number,()=>{CALM=!save.move;document.body.classList.toggle('calm47',CALM);if(CALM){shake=0;lights?.reset();race?.events.clear();}});seg('gfx','gfx',String,()=>location.reload());
 picker=root.RallyPicker.make({now:()=>save.course,tops:n=>tops?.[Rank.COURSES[n]]||(tops?[]:!Rank.live(location)?'공개 주소에서 보여요':topBusy?'불러오는 중…':'불러오지 못했어요'),me:()=>rget().nickname,fmt:Rank.fmt,calm:()=>CALM,on:()=>screen==='menu'&&tab!=='gp',click:()=>{audio.start();audio.click();},choose(n){save.course=n;store();bestText();schedule47();}});
 const turn=n=>{if(going())return;save.car=(save.car+n+P.CARS.length)%P.CARS.length;save.carId=P.CARS[save.car].id;store();audio.start();garage();audio.rev(P.CARS[save.car]);};$('prev').onclick=()=>turn(-1);$('next').onclick=()=>turn(1);
 $('start').onclick=()=>tab==='gp'?gpGo():depart();$('again').onclick=begin;$('home').onclick=goHome;$('pause').onclick=()=>pause(true);$('openSet').onclick=()=>openSet(false);$('closeSet').onclick=()=>$('set').close();$('resume').onclick=()=>pause(false);$('retry').onclick=()=>{$('set').close();audio.resume();begin();};$('garage').onclick=()=>{$('set').close();audio.resume();goHome();};
 $('set').addEventListener('cancel',e=>{if(paused){e.preventDefault();pause(false);}});
 addEventListener('keydown',e=>{if(screen==='menu'&&!$('set').open){if(document.querySelector('dialog[open]'))return;if(e.code==='KeyF'&&!e.repeat)flip();else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){turn(e.code==='ArrowLeft'?-1:1);e.preventDefault();}return;}if(screen!=='race'||paused)return;if(MAP[e.code]){keys[MAP[e.code]]=true;sync();e.preventDefault();}else if(e.repeat)return;else if(e.code==='Escape'){e.preventDefault();pause(true);}else if(e.code==='KeyF')flip();else if(e.code==='KeyC'){view=(view+1)%3;camera.userData.ready=false;}else if(e.code==='KeyR'&&race.phase==='race'){P.reset(race.player,course);lights.reset();race.events.clear();axle.reset();camera.userData.ready=false;}});
 addEventListener('keyup',e=>{if(MAP[e.code]){keys[MAP[e.code]]=false;sync();}});
 const pad=$('touch'),sync=()=>{for(const b of pad.children)b.classList.toggle('down',[...held.values()].includes(b.dataset.k)||!!keys[b.dataset.k]);},hitKey=e=>{const b=document.elementFromPoint(e.clientX,e.clientY)?.closest?.('#touch button');return b&&b.dataset.k;};
 pad.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();if(b.hasPointerCapture?.(e.pointerId))b.releasePointerCapture(e.pointerId);held.set(e.pointerId,b.dataset.k);sync();});
 // 좌우 단추 사이로 손가락을 밀어도 이어진다
 addEventListener('pointermove',e=>{if(!held.has(e.pointerId))return;const k=hitKey(e),old=held.get(e.pointerId);if(k&&k!==old&&(k==='left'||k==='right')&&(old==='left'||old==='right')){held.set(e.pointerId,k);sync();}});
 for(const n of ['pointerup','pointercancel'])addEventListener(n,e=>{if(held.delete(e.pointerId))sync();});
 addEventListener('contextmenu',e=>e.preventDefault());addEventListener('resize',resize);addEventListener('blur',()=>release());document.addEventListener('visibilitychange',()=>{if(document.hidden){if(screen==='race'&&!paused)pause(true);else audio.suspend();}else if(!paused)audio.resume();});
}

/* 카메라 */
const camP=new T.Vector3(),camL=new T.Vector3(),want=new T.Vector3(),look=new T.Vector3();let camYaw=0,fov=60;const CAMS=[[5.5,2.05,5],[8.6,3.5,6],[0,0,0]]; // 거리, 높이, 앞을 보는 거리
function chase(c,dt){
 const v=Math.hypot(c.vx,c.vz),move=c.speed>5?Math.atan2(c.vx,c.vz):c.yaw,d=Math.atan2(Math.sin(move-c.yaw),Math.cos(move-c.yaw)),aim=c.yaw+d*.5,first=!camera.userData.ready;
 camYaw=first?aim:camYaw+Math.atan2(Math.sin(aim-camYaw),Math.cos(aim-camYaw))*Math.min(1,dt*7.5);const f=[Math.sin(camYaw),Math.cos(camYaw)],[dist,up,ahead]=CAMS[view],tall=Math.max(0,models[race.cars.indexOf(c)].tall-1.6);
const hill=CALM&&course.at(c.d);
const eyePitch=hill?Math.atan(hill.slope)*Math.cos(c.yaw-Math.atan2(hill.tx,hill.tz)):c.pitch;
 if(view===2){const s=Math.sin(c.yaw),k=Math.cos(c.yaw);camP.set(c.x+s*.42,c.y+1.36,c.z+k*.42);camL.set(c.x+s*20,c.y+1.0+Math.sin(eyePitch)*20,c.z+k*20);models[race.cars.indexOf(c)].body.visible=false;}
 else{models[race.cars.indexOf(c)].body.visible=true;const back=dist*(camera.aspect<1?1.3:1)+tall+v*.012+(c.boosting&&!CALM?.5:0);want.set(c.x-f[0]*back,c.y+up+tall,c.z-f[1]*back);want.y=Math.max(want.y,course.floor(want.x,want.z)+1);look.set(c.x+f[0]*ahead,c.y+.95+tall*.5+eyePitch*4,c.z+f[1]*ahead);const k=first?1:Math.min(1,dt*13);camP.x=want.x;camP.z=want.z;camP.y=first?want.y:mix(camP.y,want.y,Math.min(1,dt*9));camL.x=look.x;camL.z=look.z;camL.y=first?look.y:mix(camL.y,look.y,k);}
 camera.userData.ready=true;camera.position.copy(camP);shake=Math.max(0,shake-dt*2.6);if(!CALM){const s=shake*.16+(c.boosting?.012:0)+(c.surface==='dirt'?v*.0004:0),hum=c.air<.09&&c.surface!=='dirt'?clamp((v-14)/32,0,1)*(c.surface==='road'?.007:.012):0;camera.position.y+=(Math.sin(c.d*1.9)+Math.sin(c.d*.83+1)*.8)*hum;camera.position.x+=(Math.random()-.5)*s;camera.position.y+=(Math.random()-.5)*s;}
 camera.lookAt(camL);if(!CALM)camera.rotateZ(clamp(c.yawRate*.014-(c.ay||0)*.0008,-.035,.035));const tf=(camera.aspect<1?74:58)+(CALM?0:Math.min(1,v/55)*11+2*(c.load||0))+(c.boosting&&!CALM?7:0);fov=first?tf:mix(fov,tf,Math.min(1,dt*4));if(Math.abs(camera.fov-fov)>.02){camera.fov=fov;camera.updateProjectionMatrix();}
}
// 차고: 카메라가 42초에 한 바퀴 차 둘레를 돈다. 문 밖 풍경을 등진 앞모습에서 시작하고 높이도 천천히 오르내린다. 화면 움직임을 끄면 더 천천히 돈다
// 세로 화면은 벽에 부딪히지 않게 거리 대신 시야를 넓힌다
// 세로 화면에서는 제목과 차 이름 사이 빈자리 가운데에 차를 놓는다
let exhibit=null,points=[],baySafe=null,dirty=true,chosen=null;
const tmp=new T.Vector3();
const invalidate=()=>{dirty=true};
const watch=typeof ResizeObserver==='function'?new ResizeObserver(invalidate):null;
for(const s of ['#menu header','#menu .car','#menu .deck'])watch?.observe(document.querySelector(s));
addEventListener('resize',()=>{document.body.classList.remove('tightBay');invalidate()});
function pose(dt){
 const car=den.car,W=innerWidth,H=innerHeight;
if(exhibit!==car){
 exhibit=car;dirty=true;
 if(!car.parkPoints){
  car.group.updateMatrixWorld(true);
  const b=new T.Box3().setFromObject(car.group,true);
  car.parkPoints=Array.from({length:8},(_,i)=>new T.Vector3(
   (i&1?b.max:b.min).x,(i&2?b.max:b.min).y,(i&4?b.max:b.min).z));
 }
 points=car.parkPoints;
}
 if(dirty||!watch){
  const rect=s=>document.querySelector('#menu '+s).getBoundingClientRect();
  const top=rect('header').bottom+8,carBox=rect('.car'),deck=rect('.deck');
  const bottom=deck.top-8,left=carBox.right+8;
  baySafe=[[8,top,W-8,Math.min(bottom,carBox.top-8)]];
  if(W>H)baySafe.push([left,top,W-8,bottom]);
  dirty=false;chosen=null;
 }
 if(!CALM)clock+=dt;
 const a=CALM?1.30:.1+clock*K.TAU/42;
 const d=W<H?8.4:Math.min(8.4,6.3+Math.max(0,car.tall-1.6)*1.5);
 camera.position.set(Math.sin(a)*d,CALM?1.58:1.62-Math.cos(clock*.15)*.4,Math.cos(a)*d);
 camera.lookAt(0,.85,0);
 camera.fov=50;camera.aspect=W/H;camera.updateProjectionMatrix();camera.updateMatrixWorld();
 let x0=W,x1=0,y0=H,y1=0;
 for(const v of points){
  tmp.copy(v).project(camera);
  const x=(1+tmp.x)*W/2,y=(1-tmp.y)*H/2;
  x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
 }
 let scale=0,cx=W/2,cy=H/2;
 for(const rect of chosen?[chosen]:baySafe){
  const [l,t,r,b]=rect;
  const k=Math.min((r-l)/(x1-x0),(b-t)/(y1-y0),1);
  if(k>scale){chosen=rect;scale=k;cx=(l+r)/2;cy=(t+b)/2}
 }
 if(scale<=0){if(!document.body.classList.contains('tightBay')){
  document.body.classList.add('tightBay');dirty=true}return}
 const zoom=scale*.97;
 camera.fov=360/Math.PI*Math.atan(Math.tan(Math.PI*25/180)/zoom);
 camera.updateProjectionMatrix();
 const e=camera.projectionMatrix.elements;
 e[8]=1-2*cx/W+zoom*((x0+x1)/W-1);
 e[9]=2*cy/H-1+zoom*(1-(y0+y1)/H);
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}


/* 먼지와 자국: 노면마다 날리는 것이 다르다. dust 달릴 때, slip 미끄러질 때, bit 튀는 조각 */
const tier=Q.post?(Q.samples===4?2:1):0;
function skin(c){return c.material||c.surface}
function roadAt(c,x,z){
 const q=course.nearest(x,z,c.i),p=course.at(q.d),a=q.dist/p.half;
 const flat=stage===1||stage===2;
 const lift=flat?.09:/다리|대교/.test(p.name)&&stage>=3?.08:.07;
 return p.h+(a>1?.03:lift+.05*(1-Math.max(flat?.25:0,a)));
}
function seatFx(c,m,fine){
 const r=m.ride||(m.ride={wheel:new Float32Array(4)}),t=m.type;
 r.sf=skin(c);r.grade=c.pitch??0;r.fine=fine;r.front=r.rear=0;
 r.wheel.fill(0);
 if(!fine||c.air>.045)return r;
 const s=Math.sin(c.yaw),k=Math.cos(c.yaw);
 for(let i=0;i<4;i++){
  const u=(i%2?-1:1)*t.wx,z=i<2?t.fw:t.rw;
  r.wheel[i]=roadAt(c,c.x+k*u+s*z,c.z-s*u+k*z);
 }
 const h=r.wheel;
 r.grade=Math.atan2((h[0]+h[1]-h[2]-h[3])*.5,t.fw-t.rw);
 for(let i=0;i<4;i++){
  const z=i<2?t.fw:t.rw;
  h[i]=clamp((h[i]-c.y-.07-z*Math.sin(r.grade))/Math.cos(r.grade),-.055,.065);
 }
 return r;
}
function lamps(map){
 const mk=n=>root.RallyFx.sheet(scene,n,true,map);
 const front=mk([2,6,10][tier]),back=mk([1,3,5][tier]);
 const wall=tier?mk(2):null,glow=mk([4,16,26][tier]);
 const all=[front,back,glow,wall].filter(Boolean);
 // A passed runway lamp fades for 90 ms in the same glow batch.
 let after=0,used=0,lastD=NaN;
 const history=Array.from({length:2},()=>({}));
 function reset(){lastD=NaN;used=after=0;for(const b of all)b.reset()}
 function update(c,m,dt){
  for(const b of all)b.start();
  const q=course.at(c.d),name=q.name,t=m.type;
  const tunnel=/서광터널|지하차도|영수증 터널/.test(name);
  const night=stage===2,dim=tunnel||night;
  const env=m.paintM;
  env.envMapIntensity=mix(env.envMapIntensity,tunnel?1.2:1.9,1-Math.exp(-dt/.25));
  after=c.braking?.12:CALM?0:Math.max(0,after-dt);
  const hot=after/.12,rev=c.speed<-.5,a=c.yaw,s=Math.sin(a),k=Math.cos(a);
  const v=Math.hypot(c.vx,c.vz),r=Math.min(.82,(t.half??t.wx)-.205);
  const X=(u,z)=>c.x+k*u+s*z,Z=(u,z)=>c.z-s*u+k*z;
  const ground=c.air<=.09&&!(c.y<course.ford);
  function pool(batch,u,z,w,l,col,alpha){
   const x=X(u,z),y=Z(u,z),h=course.nearest(x,y,c.i),p=course.at(h.d);
   const side=Math.abs(s*p.tz-k*p.tx);
   if(h.dist+w*.5+side*l*.5>p.half+course.margin-.15)return;
   const height=roadAt(c,x,y),end=roadAt(c,X(u,z+l*.5),Z(u,z+l*.5));
   const start=roadAt(c,X(u,z-l*.5),Z(u,z-l*.5));
   if(Math.abs((start+end)*.5-height)>.10)return;
   batch.put(x,height+.024,y,a,w,l,...col,alpha,Math.atan2(end-start,l));
  }
  if(ground){
   const n=[1,3,5][tier],L=8/n;
   const strength=tunnel?.29:night?.14:stage===1?.13:.065;
   for(const side of [-1,1])for(let j=0;j<n;j++){
    const z=2+(j+.5)*L;
    pool(front,side*(r+z*.075),z,1.2+z*.24,L*(tier?1.55:1),
     [1,.88,.62],strength*(1-j/n*.72));
   }
   const red=[1,.026,.009],white=[.9,.95,1];
   for(const u of tier?[-r,r]:[0])
    pool(back,u,t.tail-.8,tier?1.25:2.4,1.6,rev?white:red,
     rev?.32:.07+.36*hot);
   if(tier&&rev)pool(back,0,t.tail-.35,.6,.68,white,.35);
   if(wall&&['서광터널','지하차도'].includes(name)){
    for(const z of [6,-2.7]){
     const h=course.nearest(X(0,z),Z(0,z),c.i),p=course.at(h.d);
     const side=Math.sign(h.offset),E=p.half+course.margin;
     if(!side||p.name!==name||E-h.dist>(z>0?4:2.2)||h.dist>E+.2)continue;
     if(course.at(h.d-1.6).name!==name||course.at(h.d+1.6).name!==name)continue;
     const o=side*(E-.075),alpha=z>0?.21:.05+.26*hot;
     wall.put(p.x-p.tz*o,p.h+.65,p.z+p.tx*o,Math.atan2(p.tx,p.tz)+Math.PI/2,
      2.8,.78,...(z>0?[1,.85,.55]:rev?white:red),alpha,Math.PI/2);
    }
   }
  }
  if(CALM||view===2||dt>.055||used&&Math.hypot(c.x-history[0].x,c.z-history[0].z)>6)used=0;
  for(let i=0;i<used;i++)history[i].age+=dt;
  if(view!==2){
   const drift=Math.min(1,Math.abs(c.slip)*3),fast=clamp((v-24)/34,0,1);
   const count=!CALM&&Math.max(fast,drift)>.32?tier:0;
   const buggy=m.spec.id==='ttang',wedge=m.spec.body==='wedge';
   const base=c.y+.07+m.body.position.y;
   const y=base+(buggy?.8:wedge?1.1:t.out?t.y0+.52:t.deck-.25);
   const eye=base+(buggy?.76:wedge?.93:t.out?t.y0+.36:t.hood-.24);
   for(const side of [-1,1]){
    const u=side*(buggy?.35:r);
    for(let j=0;j<=count;j++){
     const prev=j?history[j-1]:null;
     if(j&&(j>used||prev.age>.055))continue;
     const z=buggy?-1.47:t.tail-.09,ang=j?prev.a:a;
     const px=j?prev.x+Math.cos(ang)*u+Math.sin(ang)*z:X(u,z);
     const pz=j?prev.z-Math.sin(ang)*u+Math.cos(ang)*z:Z(u,z);
     glow.put(px,j?prev.y:y,pz,ang,.58,.38,
      1,rev?.92:.045,rev?.78:.012,(rev?.5:.12+.52*hot)*(j?.62*Math.exp(-prev.age*40):1),Math.PI/2);
    }
    glow.put(X(side*r,t.nose+.08),eye,Z(side*r,t.nose+.08),a,
     .55,.38,1,.9,.68,dim?.34:.12,Math.PI/2);
   }
   if(!CALM&&tier&&dt>0){
    if(used)Object.assign(history[1],history[0]);
    Object.assign(history[0],{x:c.x,z:c.z,y,a,age:0});
    used=Math.min(tier,used+1);
   }
  }
  if(tier&&stage===4&&name==='활주로'){
   const local=c.d%course.lap;
   const speed=!CALM&&Math.abs(c.d-lastD)<6?Math.max(0,c.along):0;
   const span=speed*.09;
   const first=4+11*Math.ceil((local-span-4)/11);
   for(let j=0;j<(tier===1?5:9);j++){
    const d=first+j*11;
    if(d<0||d>course.lap)continue;
    const p=course.at(d);
    if(p.name!=='활주로')continue;
    for(const side of [-1,1]){
     const o=side*(p.half+course.margin+.9);
     glow.put(p.x-p.tz*o,p.h+1.5,p.z+p.tx*o,Math.atan2(p.tx,p.tz),
      1.3,1.3,...(d<course.start?[1,.3,.1]:side>0?[.4,.7,1]:[1,.8,.3]),.24*(d>=local?1:Math.max(0,1-(local-d)/Math.max(.001,span))),Math.PI/2);
    }
   }
  }
  lastD=c.d;
  for(const b of all)b.end();
 }
 return {update,reset,dispose(){for(const b of all)b.dispose()}};
}
const GROUND={snow:{dust:30,slip:34,puff:[1.02,1.08,1.18],size:3.4,a:.5,bit:12,bits:[[.95,1,1.1],[.8,.88,1]]},sand:{dust:26,slip:30,puff:[1,.88,.64],size:3.4,a:.5,bit:14,bits:[[.78,.66,.45],[.9,.8,.58]]},scoria:{dust:26,slip:28,puff:[.66,.36,.25],size:3.6,a:.55,bit:16,bits:[[.34,.14,.1],[.46,.22,.15],[.2,.1,.09]]},cloud:{dust:30,slip:30,puff:[1.25,1.27,1.34],size:3.8,a:.5,bit:5,bits:[[1.2,1.22,1.3]]},dirt:{dust:26,slip:26,puff:[.76,.6,.42],size:3.6,a:.55,bit:12,bits:[[.36,.27,.19],[.5,.42,.34],[.27,.21,.16]]},grass:{dust:9,slip:20,puff:[.5,.47,.3],size:2.8,a:.38,bit:15,bits:[[.2,.36,.1],[.3,.44,.14],[.26,.18,.1]]},brick:{dust:0,air:13,slip:26,puff:[.72,.66,.6],size:2.5,a:.26,bit:3,bits:[[.45,.3,.24],[.5,.45,.4]]},cement:{dust:0,air:13,slip:28,puff:[.78,.76,.73],size:2.6,a:.28,bit:3,bits:[[.5,.49,.47]]},road:{dust:0,air:15,slip:32,puff:[.8,.8,.83],size:2.9,a:.3,bit:1.2,bits:[[.3,.3,.31],[.42,.41,.4]]}};
Object.assign(GROUND,{
 runway:{...GROUND.cement,air:18},snack:{...GROUND.brick,dust:4,bit:9},
 jelly:{...GROUND.road,air:0,slip:8,puff:[1,.45,.68]},
 ice:{...GROUND.snow,dust:3,slip:12,bit:2,puff:[.7,.9,1.1]},
 water:GROUND.road,cola:GROUND.road
});
const rnd=k=>(Math.random()-.5)*k,some=n=>Math.floor(n+Math.random());
function strike(h){
 const {x,y,z,nx,nz,id,value:v,kind}=h;
 const land=kind==='land',pair=kind==='pair',wet=y<course.ford;
 const under=land&&v>6&&['bam','bulmat','berry'].includes(h.c.spec.id)
   &&['road','brick','cement','runway'].includes(id);
 if(wet||(land&&!under)||v<.6||Math.hypot(x-camera.position.x,z-camera.position.z)>65)return;
 const hot=!CALM&&(under||pair&&v>5||['rail','frame'].includes(id)&&v>1.5);
 const col=hot?[4.2,1.65,.32]:id==='wood'?[.46,.24,.10]:pair?[.36,.37,.4]:[.55,.52,.48];
 const n=CALM?1:Math.min([3,6,10][tier],1+Math.floor(.47*v+.08*Math.abs(h.vt)));
 const t=(-nz*h.vx+nx*h.vz)*.32;
 for(let j=0;j<n;j++){
  const k=1+j*.37,b=pair?(j%2?1:-1):-1;
  const dx=land?-h.vx*.22+rnd(3):-nz*t+nx*k*b;
  const dz=land?-h.vz*.22+rnd(3):nx*t+nz*k*b;
  parts.spawn(x,y+.1,z,dx,.8+j*.26,dz,.056,.015,.14+j*.018,col,.86,2,y-.13,2);
 }
 if(!land&&!CALM&&Math.abs(h.vt)>1)
  parts.spawn(x,y+.16,z,-nz*t,.6,nx*t,.22,1.08,.39,[.52,.5,.49],.22,0,y-.2,2);
}
function drawCars(dt){
 bump=Math.max(0,bump-dt);
 let loud=null,quota=2*tier;
 for(const m of models)m.kick=null;
 race.events.drain(h=>{
  if(h.kind==='land')models[race.cars.indexOf(h.c)].kick={...h};
  strike(h);
  if(h.me&&(!loud||loud.value<h.value))loud={...h};
 });
 if(loud&&loud.value>1.1){
  if(!CALM)shake=Math.max(shake,Math.min(.85,loud.value*.069));
  if(!bump){audio.thud(loud.value,loud.id);bump=.11}
 }
 axle.start();
 race.cars.forEach((c,i)=>{
  const m=models[i],fine=c.isPlayer||quota>0&&Math.hypot(c.x-race.player.x,c.z-race.player.z)<35;
  if(fine&&!c.isPlayer)quota--;
  const r=seatFx(c,m,fine);
  if(CALM&&!fine){const p=course.at(c.d);r.grade=Math.atan(p.slope)*Math.cos(c.yaw-Math.atan2(p.tx,p.tz))}
  m.update(c,dt,m.kick,CALM,r);
  seatUnder(c,m,r);
  if(fine&&c.air<=.045&&!(view===2&&c.isPlayer)){
   const t=m.type,s=Math.sin(c.yaw),b=Math.cos(c.yaw);
   for(const z of [t.fw,t.rw]){
    const x=c.x+s*z,y=c.z+b*z;
    axle.put(x,roadAt(c,x,y)+.012,y,c.yaw,2*t.wx+.45,.69,0,0,0,.21,r.grade);
   }
  }
  effects(c,m,i,dt,m.kick?.value||0,m.kick);
 });
 axle.end();
}
function effects(c,m,i,dt,land=0,impact=null){
 if(Math.hypot(c.x-camera.position.x,c.z-camera.position.z)>130)return;
 const v=Math.hypot(c.vx,c.vz),me=c.isPlayer,fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),W=m.type,sf=skin(c),G=GROUND[sf]||GROUND.road,pool=c.y<course.ford,on=c.air<.09,slide=v>7?clamp(Math.max((Math.abs(c.slip)-.1)/.3,((c.load||0)-.88)*2*Math.abs(c.steer)),0,1):0,share=me?1:parts.crowded?0:(pool&&!tier?.25:.4),big=W.r>.4?1.25:1,run=clamp(v/22,0,1);
 m.wet=pool?1.6:Math.max(0,(m.wet||0)-dt);const dx=v>2?c.vx/v:fx,dz=v>2?c.vz/v:fz,loose=c.surface==='dirt'||c.surface==='grass',y=c.y+.1;
 for(const s of [-1,1]){const x=c.x+fx*W.rw-fz*W.wx*s,z=c.z+fz*W.rw+fx*W.wx*s;
  if(me||slide)skids.mark(i*2+(s>0?1:0),x,z,dx,dz,y,!on||pool?0:Math.max(slide,c.braking&&v>12?.7:0,m.wet*.4,loose&&v>4?.34:0),m.wet>0&&!slide?'wet':sf,(.11+slide*.05)*big);
  if(!on)continue;const put=(n,f)=>{for(let k=some(n*dt*share);k>0;k--){const back=Math.random()*dt;f(x-c.vx*back+rnd(.3),z-c.vz*back+rnd(.3));}};
  if(pool){if(v<=3)continue;const w=Math.max(y,course.ford+.06);put(run*130,(X,Z)=>{const o=s*(1+Math.random()*4.5),l=.07+Math.random()*.13;parts.spawn(X,w,Z,c.vx*.78-fz*o,2.2+Math.random()*3.8,c.vz*.78+fx*o,l,l*.6,1,stage===5?[1.25,.68,.27]:[1.5,1.7,1.85],.95,3,w-.1,1);});put(run*46,(X,Z)=>parts.spawn(X-fz*s*.3,w+.2,Z+fx*s*.3,c.vx*.7-fz*s*3,1.6+Math.random()*1.6,c.vz*.7+fx*s*3,.6,3,.8,stage===5?[1.5,1.15,.72]:[1.45,1.6,1.7],.8,0,w-.1,1));continue;}
  // 젖은 바퀴는 먼지를 내지 않는다
const lift=sf==='cloud'?1.45:sf==='snow'?1.18:sf==='sand'?.60:1,
 chip=sf==='scoria'?.74:sf==='sand'?.55:1,
 fan=sf==='sand'?s*2.2:sf==='grass'?s*1.2:0;
  if(!(m.wet>0))put((G.dust*run+G.slip*slide)*1.5,(X,Z)=>{const k=.8+Math.random()*.4;parts.spawn(X,y+.16,Z,c.vx*.6+rnd(2.2),lift*(.5+Math.random()*1.2),c.vz*.6+rnd(2.2),.6,G.size*k*big,(loose?1.5:1.1)*k,G.puff.map(q=>q*(.9+Math.random()*.2)),G.a*(loose?1:.35+slide*.65),0,y-.1);});
  // 포장길도 빠르면 바퀴 뒤로 옅은 바람먼지가 낮게 깔리고 잔모래가 튄다
  if(G.air&&me&&v>15&&!(m.wet>0)){const fast=clamp((v-15)/25,0,1);put(G.air*(.3+fast),(X,Z)=>parts.spawn(X,y+.1,Z,c.vx*.5+rnd(1.4),.25+Math.random()*.5,c.vz*.5+rnd(1.4),.45,1.5+fast,.75,G.puff,.09+fast*.11,0,y-.08));put(1.5*fast,(X,Z)=>{const l=.035+Math.random()*.03;parts.spawn(X,y+.03,Z,c.vx*.7+rnd(2),.8+Math.random()*1.4,c.vz*.7+rnd(2),l,l,.7,G.bits[0],1,2,y);});}
  if(G.bit&&!m.wet)put(G.bit*(loose?run*.8:0)+G.bit*2.2*slide,(X,Z)=>{const l=.055+Math.random()*.085;parts.spawn(X,y+.05,Z,c.vx*.72+rnd(3.2)-fz*fan,chip*(1.6+Math.random()*2.8),c.vz*.72+rnd(3.2)+fx*fan,l,l,1.1,G.bits[Math.floor(Math.random()*G.bits.length)],1,2,y);});}
 if(c.boosting)for(let k=some(dt*60*share);k>0;k--)parts.spawn(c.x+fx*(W.tail-.1)+fz*.48,c.y+W.y0+.08,c.z+fz*(W.tail-.1)-fx*.48,c.vx*.75,.1,c.vz*.75,.36,.12,.13,[3.2,1.5,.5],.95);
if(land>1.2&&impact){
 const wet=impact.y<course.ford;
 const count=!wet&&m.wet?0:me?(CALM?4:16):parts.crowded?0:6;
 for(let j=0;j<count;j++){
  const a=j*6.283/count,X=Math.cos(a),Z=Math.sin(a);
  parts.spawn(impact.x+X,wet?course.ford+.08:impact.y+.2,impact.z+Z,
   impact.vx*.3+X*3,wet?2.6:1,impact.vz*.3+Z*3,wet?.12:.6,wet?.06:2.8,
   wet?.65:1,wet?(stage===5?[1.5,1.15,.72]:[1.5,1.7,1.85]):(GROUND[impact.id]||G).puff,
   wet?.9:.3,wet?3:0,wet?course.ford:impact.y,wet?1:0);
 }

}
}
const big=(t,word)=>{$('big').textContent=t;$('big').className=word?'word':'';bigT=t?1.3:0;};
let miniBase=null;
function drawMap(cv,way=course){const g=cv.getContext('2d'),W=cv.width,p=way.track,x0=Math.min(...p.map(a=>a.x)),x1=Math.max(...p.map(a=>a.x)),z0=Math.min(...p.map(a=>a.z)),z1=Math.max(...p.map(a=>a.z)),k=(W-W*.16)/Math.max(x1-x0,z1-z0),ox=(W-(x1-x0)*k)/2,oz=(W-(z1-z0)*k)/2,to=(x,z)=>[ox+(x-x0)*k,oz+(z-z0)*k];const line=(c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.lineJoin=g.lineCap='round';g.beginPath();p.forEach((a,i)=>i%4||g.lineTo(...to(a.x,a.z)));g.stroke();};line('rgba(12,24,48,.75)',17);line('#fffaf0',8);const dot=(d,c,r)=>{const a=way.at(d);g.fillStyle=c;g.beginPath();g.arc(...to(a.x,a.z),r,0,7);g.fill();};dot(way.start,'#e2432f',W*.05);if(way.laps<2)dot(way.finish,'#ffb52e',W*.065);return to;}
function mini(){const cv=$('mini'),g=cv.getContext('2d');if(!miniBase){const b=document.createElement('canvas');b.width=b.height=300;const to=drawMap(b);miniBase={b,to};}g.clearRect(0,0,300,300);g.drawImage(miniBase.b,0,0);for(const c of [...race.cars].sort((a,b)=>a.isPlayer-b.isPlayer)){g.fillStyle=c.isPlayer?'#e2432f':c.spec.color;g.strokeStyle='#fff';g.lineWidth=c.isPlayer?5:2.5;g.beginPath();g.arc(...miniBase.to(c.x,c.z),c.isPlayer?11:7,0,7);g.fill();g.stroke();}}
let hudN=0,lapN=-1;
function hud(dt){const c=race.player;if(race.phase==='count'){const n=Math.ceil(race.count-.2);if(n!==lastCount&&n<=3&&n>0){lastCount=n;big(n);audio.beep(false);}}else if(lastCount!==0){lastCount=0;big('출발!',true);audio.beep(true);}
 else if(race.lap!==lapSeen){lapSeen=race.lap;big(lapSeen===course.laps?'마지막 바퀴!':lapSeen+'바퀴째',true);audio.beep(true);}
 if(bigT>0){bigT-=dt;if(bigT<=0)big('');}
 $('speed').firstChild.textContent=Math.round(Math.abs(c.speed)*3.6);$('boost').firstChild.style.transform=`scaleX(${c.boost})`;$('boost').className=c.boosting?'on':'';$('time').textContent=fmt(c.finish||race.time);if(race.laps.length!==lapN){lapN=race.laps.length;const l=cup?0:lapN?Math.min(...race.laps,myLap()||999):myLap();$('lapT').textContent=cup?`그랑프리 ${cup.round+1}R / 3`+(lapN&&course.laps>1?` · ${lapN}바퀴 ${fmt(race.laps[lapN-1])}`:''):(course.laps>1&&lapN?`${lapN}바퀴 ${fmt(race.laps[lapN-1])} ${placeText(race.laps[lapN-1])} · `:'')+(l?`베스트랩 ${fmt(l)} ${course.laps>1&&lapN?'':placeText(l)}`:'');}$('warn').className=race.wrongWay?'on':'';
 if(hudN++%4===0){mini();$('pos').firstChild.textContent=race.rank();$('left').textContent=`${course.laps>1?`${race.lap}/${course.laps}바퀴 · `:`${course.goal}까지 `}${Math.max(0,Math.round((course.finish-c.d)/10)*10)}m`;const n=course.at(c.d).name;if(n!==zone){zone=n;$('zone').textContent=n;const say=world.call&&world.call(n),ring=world.ring&&world.ring(n);if(ring)audio.ring(ring);if(say){callT=7;$('call').textContent=say;audio.announce(say,!!world.ring);}}}
 if(callT>0&&(callT-=dt)<=0)$('call').textContent='';}

function loop(now){requestAnimationFrame(loop);const raw=(now-loop.last)/1000;loop.last=now;if(!document.hidden)frame(raw);}
function frame(raw,auto){const dt=clamp(raw,0,.1);
 if(screen==='load')return;
 if(race&&!paused&&counting){const t=performance.now();let ok;do ok=race.settle(40);while(!ok&&performance.now()-t<12);race.events.clear();if(ok){counting=false;big('');gpRound();}}
 else if(race&&!paused){const c=race.player;race.update(auto&&race.phase==='race'?P.aiInput(race.player,course,auto,race.cars):screen==='race'?input():{},dt);
  drawCars(dt);
  if(race.phase!=='count')props.update(race.cars,dt,(b,v,k)=>{const d=k===c?1:1-Math.hypot(k.x-c.x,k.z-c.z)/45;if(d>.1)audio.knock(b.kind,v*d*d);});

  const cheer=course.at(c.d),crowd=course.cheer.test(cheer.name)?1:.35;let near=null,nd=26;for(const o of race.cars)if(o!==c){const d=Math.hypot(o.x-c.x,o.z-c.z);if(d<nd){nd=d;near=o;}}audio.drive(c,screen==='race'&&race.phase!=='count'?input().throttle:0,crowd,false,{wet:c.y<course.ford,near,nd,cam:camera});audio.jet(world.jet&&world.jet.v,world.jet&&world.jet.p);audio.air(world.air&&world.air.sea,world.air&&world.air.wood);
  if(race.phase==='done'){if(!endT){endT=1.9;big('도착! '+fmt(race.laps[race.laps.length-1]),true);const small=!!cup&&cup.round<2;fin(true,small);audio.fanfare(small);}else if(endT>0){endT-=dt;if(endT<=0){endT=-1;if(cup)count();else finish();}}}
  chase(c,dt);race.cars.forEach((k,i)=>{models[i].group.visible=k===c||Math.hypot(k.x-camera.position.x,k.z-camera.position.z)>3.3;if(!models[i].group.visible)models[i].under.visible=false;});props.see(camera.position);if(screen==='race')hud(dt);$('touch').classList.toggle('drift',!!c.skid);world.update(dt,c,camera.position);lights.update(c,models[race.cars.indexOf(c)],dt);
  // 느린 기기에서는 해상도를 낮춰 보고, 그래도 빨라지지 않으면 되돌린 뒤 더 손대지 않는다
  if(raw<.3){frames++;slow=mix(slow||raw,raw,.05);}else frames=0;if(frames>150&&(tune>=0||world.lean)){const cap=Math.min(ratio,devicePixelRatio||1);if(tune>0&&slow>tune*.92){ratio=cap+.2;tune=-1;resize();}else if(tune>=0&&slow>1/48&&cap>.7){tune=slow;ratio=Math.max(.7,cap-.2);resize();}else if((tune<0||cap<=.7)&&slow>1/42&&world.lean){world.lean();world.lean=null;}frames=0;}
 }else if(!race){audio.drive({spec:P.CARS[shown()],rpm:.2,gear:1,speed:0,slip:0,surface:'road',air:0},0,0,true);audio.jet();audio.air();if(document.querySelector('#pick[open]'))return;const active=going()?save.gp.active:null;
 const roundId=active&&GP.SERIES[active.series]?.courses[active.round];
 den.accent(roundId?courseNo(roundId):save.course,active?'race':save.mode,active?.level??save.level);
pose(dt);den.draw(camera,dt);}
 if(race&&!paused){party.update(dt);school.update(dt);for(const s of school.steam)if(Math.random()<dt*5&&s.distanceTo(camera.position)<320)parts.spawn(s.x,s.y,s.z,1+Math.random(),2.6,.4,1.4,7,4.2,[1,.99,.96],.3);parts.update(dt,camera.position);}
 const c=race&&race.player;post.render(race?scene:den.scene,camera,!CALM&&c&&!paused?clamp((Math.hypot(c.vx,c.vz)-24)/34,0,1)*(c.boosting?1.5:.7):0);
}
const fail=e=>{if(lost47)return;console.error(e);$('loadText').textContent='게임을 여는 데 실패했어요. 새로고침해 주세요.';};boot().catch(fail);
root.RallyApp={frame,get race(){return race;},get course(){return course;},get info(){return renderer.info;},get scene(){return scene;},get camera(){return camera;},get den(){return den;},get world(){return world;},get save(){return save;}};
})(globalThis);
