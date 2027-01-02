/* 화면 전환, 입력, 카메라, 반복 */
(function(root){
'use strict';
const T=root.THREE,C=root.RallyCourse,P=root.RallyPhysics,R=root.RallyRace,K=root.RallyKit,Cars=root.NamsanCars,Ghost=root.NamsanGhost,Rewind=root.NamsanRewind,Spots=root.NamsanSpots,Shine=root.RallyShine,Boost=root.RallyBoost,Crash=root.RallyCrash,FX=Shine.FX,$=id=>document.getElementById(id),{clamp,mix}=C,CARS=P.CARS;
const KEY='namsan-run-v1',GKEY='namsan-run-ghost-v1',TOUCH=matchMedia('(pointer:coarse)').matches;
/* 기록. 상한 값은 처음 값으로 돌린다. 별명, 이름, 학번은 묻지 않고 이 기기에만 남긴다 */
const box=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},read=k=>{try{return box(JSON.parse(localStorage.getItem(k)));}catch{return {};}},good=t=>Number.isFinite(t)&&t>0;
function tidy(o){const s={car:'block',mode:'duel',level:1,gfx:'',snd:1,mus:1,auto:1,fxs:1,move:'',...box(o)},only=(k,l,v)=>{if(!l.includes(s[k]))s[k]=v;};only('car',CARS.map(c=>c.id),'block');only('mode',['duel','race'],'duel');only('level',[0,1,2],1);only('gfx',['low','mid','high'],TOUCH?'low':'mid');for(const k of ['snd','mus','auto','fxs'])only(k,[0,1],1);
 if(!good(s.best))s.best=0;const r=box(s.race);s.race={};for(const k of [0,1,2])if(good(r[k]))s.race[k]=r[k];s.recent=Array.isArray(s.recent)?s.recent.filter(good).slice(-3):[];const b=box(s.stamps);s.stamps={};for(const q of C.SPOTS)if(b[q.id])s.stamps[q.id]=1;return s;}
const save=tidy(read(KEY));if(save.move!==0&&save.move!==1)save.move=matchMedia('(prefers-reduced-motion:reduce)').matches?0:1;let CALM=!save.move,mine=Ghost.unpack(read(GKEY));
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}},store=()=>write(KEY,save);
const QUALITY={low:{tex:256,bump:false,shadow:1024,shadowRange:40,ground:105,trees:900,far:400,treeNear:45,leaves:26,post:false,ratio:1,particles:270,petals:110},mid:{tex:512,bump:true,shadow:2048,shadowRange:62,ground:150,trees:1900,far:560,treeNear:100,leaves:38,post:true,samples:2,ratio:1.25,particles:440,petals:200},high:{tex:512,bump:true,shadow:4096,shadowRange:84,ground:180,trees:3200,far:720,treeNear:150,leaves:54,post:true,samples:4,ratio:1.75,particles:720,petals:300}};
const Q=QUALITY[save.gfx],fmt=t=>{const c=Math.floor(t*100+1e-6);return `${Math.floor(c/6000)}:${String(Math.floor(c/100)%60).padStart(2,'0')}.${String(c%100).padStart(2,'0')}`;};
document.body.classList.toggle('touch',TOUCH);FX.on=!!save.fxs;
/* 메달: 금·은·동의 기준(초) */
const MEDAL=[[133,'금','gold'],[139,'은','silver'],[154,'동','bronze']],medal=t=>MEDAL.find(m=>t<=m[0]);
let renderer,camera,post,bay,scene=null,sky,city,course,parts,skids,trims,party,bits,flame,veil,stamps,envs=[],feel=Crash.watch(),race=null,models=[],ghost=null,gm=null,tape=null,rec=null,screen='load',paused=false,view=0,ratio=Q.post?Q.ratio:clamp(Math.sqrt(7e5/(innerWidth*innerHeight)),1,1.5),shake=0,bump=0,clock=0,endT=0,ticks=0,slow=0,frames=0,tune=0,wasD=0,zone='',callT=0,bigT=0,wordT=0,cardT=0,lastCount=9,dim=0,runNo=0,fixed=false;
const audio=root.RallyAudio.make();audio.sound=!!save.snd;audio.music=!!save.mus;
const go=s=>{screen=s;document.body.dataset.screen=s;},wait=()=>new Promise(r=>setTimeout(r,24)),load=async(t,v)=>{$('loadText').textContent=t;$('loadBar').style.transform=`scaleX(${v/100})`;await wait();};
const spec=()=>CARS.find(c=>c.id===save.car),carNo=()=>CARS.indexOf(spec());

async function boot(){
 try{renderer=new T.WebGLRenderer({canvas:$('view'),antialias:!Q.post,powerPreference:'high-performance'});}catch{$('loadText').textContent='이 기기에서는 3D 화면을 열 수 없어요. 다른 브라우저로 열어 주세요.';return;}
 renderer.toneMapping=Q.post?T.ACESFilmicToneMapping:T.CustomToneMapping;renderer.toneMappingExposure=.92;renderer.shadowMap.enabled=true;renderer.shadowMap.type=Q.post?T.PCFSoftShadowMap:T.PCFShadowMap;K.setAniso(Math.min(Q.tex>256?8:4,renderer.capabilities.getMaxAnisotropy()));
 camera=new T.PerspectiveCamera(60,1,.2,6000);post=root.RallyFx.makePost(renderer,Q.post,Q.samples);course=C.makeCourse();
 await load('차고 불 켜는 중',30);bay=root.NamsanBay.build(renderer,Q);await load('차 꺼내는 중',60);await Cars.load(spec().file,false);resize();ui();garage();await load('준비 끝',100);loop.last=performance.now();requestAnimationFrame(loop);
}
/* 길과 도시를 짓는다. 차고에서 처음 출발할 때 한 번만 */
async function mount(){
 await load('서울 사진 펼치는 중',8);await root.NamsanPhoto.load();await load('은천로에 은행나무 심는 중',14);scene=new T.Scene();scene.add(camera);sky=root.NamsanSky.make(scene,Q);for(const W of course.ways)P.lane(course,W?W.no:0);await load('서울에 건물 세우는 중',24);city=root.NamsanCity.make(scene,course,Q,sky);
 await load('한강에 노을 띄우는 중',66);envs=[];if(renderer.capabilities.isWebGL2){const pm=new T.PMREMGenerator(renderer);for(const d of [0,1500,2600,3900,5400]){const e=new T.Scene();sky.set(d,true);const m=sky.mesh.clone();e.add(m);const f=new T.Mesh(new T.CircleGeometry(9,24),new T.MeshBasicMaterial({color:d>3500?'#14161f':'#3a342e'}));f.rotation.x=-Math.PI/2;f.position.y=-1;e.add(f);
   // 해가 지면 둘레의 창과 가로등이 차체에 비친다
   if(d>3000)for(let i=0;i<16;i++){const a=i/16*K.TAU,w=new T.Mesh(K.BOX,new T.MeshBasicMaterial({color:new T.Color(i%3?'#ffd9a0':'#bcd0ff').multiplyScalar(i%2?2.2:1.1)}));w.position.set(Math.sin(a)*7,.5+i%4*.7,Math.cos(a)*7);w.scale.set(.5,.35+i%3*.3,.5);e.add(w);}
   sky.mat.uniforms.gain.value=d>3500?1.7:.95;envs.push({d,t:pm.fromScene(e,.02).texture});sky.mat.uniforms.gain.value=1;}pm.dispose();}
 await load('달릴 준비하는 중',78);scene.userData.grade=root.RallyFx.GRADE.namsan;const fog=scene.fog;scene.fog=null;parts=root.RallyFx.makeParticles(scene,Q,()=>CALM,course);scene.fog=fog;skids=root.RallyFx.makeSkids(scene);trims=Shine.trims(scene,course,Q.post);bits=Crash.debris(scene,!Q.post);flame=Boost.flames(scene,()=>CALM);veil=Boost.veil(renderer);party=root.RallyParty.make(scene,camera,course,Q,()=>CALM);{const t=city.marks.tower.position,p=course.at(course.length-16);party.aim={x:t.x,z:t.z,fx:p.x,fz:p.z};}stamps=Spots.stamps(scene,course);Shine.rest();resize();
}
// 달리다 처음 보는 것에서 멈칫하지 않게, 안 보이는 것까지 한 번 그려 둔다
function warm(){const off=[],at=d=>{const p=course.at(d);sky.set(d,true);light(d);camera.position.set(p.x,p.h+3,p.z);camera.lookAt(p.x+p.tx*20,p.h+2,p.z+p.tz*20);city.update(0,camera.position,d);};scene.traverse(o=>{if(o.isMesh||o.isPoints||o.isSprite||o.isGroup){off.push([o,o.frustumCulled,o.visible]);o.frustumCulled=false;o.visible=true;}});at(60);scene.traverse(o=>{if(o.isMesh||o.isPoints||o.isSprite||o.isGroup)o.visible=true;});post.render(scene,camera,0);veil?.warm();for(const [o,f,v] of off){o.frustumCulled=f;o.visible=v;}}
function light(d){let e=null;for(const q of envs)if(q.d<=d)e=q;if(e&&scene.environment!==e.t)scene.environment=e.t;}
function resize(){if(fixed)return;const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,ratio));renderer.setSize(w,h,false);const s=renderer.getDrawingBufferSize(new T.Vector2());post.setSize(s.x,s.y);camera.clearViewOffset();camera.aspect=w/h;camera.updateProjectionMatrix();bayBox=null;}
const drop=m=>{scene.remove(m.group);m.dispose();};function clearCars(){feel.reset();bits?.rest();flame?.rest();veil?.rest();for(const m of models)drop(m);models=[];if(gm){drop(gm);gm=null;}}

/* 차고 */
const put=(to,tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;to.append(e);return e;};
let bayBox=null,look=0;
async function show(hop){const s=spec(),my=++look,say=$('carWait');$('kind').textContent=`${s.kind} · ${carNo()+1}/${CARS.length}`;$('carName').textContent=s.name;$('carNote').textContent=s.note;const bar=(v,a,b)=>Math.round(clamp((v-a)/(b-a),0,1)*82+18);$('stats').innerHTML=[['최고 속도',bar(s.top,47,51.5)],['가속',bar(s.accel,10.3,11.6)],['코너링',bar(s.grip,.99,1.045)]].map(([a,b])=>`<dt>${a}</dt><dd><i style="transform:scaleX(${b/100})"></i></dd>`).join('');bayBox=null;
 try{if(!Cars.ready(s.file,false)){say.hidden=false;await Cars.load(s.file,false);}if(my!==look)return;say.hidden=true;bay.put(s,false);if(hop)bay.hop();
  // 잠깐 멈춰 보면 자세한 모습을 받아 바꾸고, 양옆의 차를 미리 받아 둔다
  await new Promise(r=>setTimeout(r,hop?260:60));if(my!==look)return;await Cars.load(s.file,true);if(my!==look||screen!=='menu')return;bay.put(s,true);for(const k of [1,-1,2])Cars.load(CARS[(carNo()+k+CARS.length)%CARS.length].file,false).catch(()=>{});}catch{if(my===look){say.hidden=false;say.textContent='차를 불러오지 못했어요. 인터넷을 확인해 주세요.';}}}
function garage(){race=null;ghost=null;runNo++;audio.hush();fin(false);paused=false;if(scene){clearCars();skids.clear();}audio.play(false);document.body.classList.remove('back');go('menu');show();deck();}
function deck(){const race8=save.mode==='race';for(const b of $('mode').children)b.setAttribute('aria-pressed',String(b.dataset.v===save.mode));$('level').hidden=!race8;$('ghostNote').hidden=race8;$('ghostNote').textContent=mine?`지난 내 기록 ${fmt(mine.time)}의 유령차와 달려요`:'처음에는 길잡이 유령차가 함께 달려요';const t=race8?save.race[save.level]:save.best,m=t&&!race8&&medal(t);$('best').textContent=t?`내 최고 기록 ${fmt(t)}${m?` · ${m[1]}메달`:''}`:`6.5km, 처음이면 2분 40초쯤이 좋은 목표예요`;const n=Object.keys(save.stamps).length;$('openBook').textContent=`도장첩 ${n}/8`;}

/* 경주 */
const fin=(v,small)=>{document.body.classList.toggle('fin',v);if(party)v?party.start(small):party.stop();};
async function depart(){const my=++runNo;audio.start();try{const first=!scene,need=[Cars.load(spec().file,true).catch(()=>Cars.load(spec().file,false))];go('load');await load('차에 시동 거는 중',6);if(first)await mount();
  const r=R.makeRace({course,carIndex:carNo(),mode:save.mode==='duel'?'time':'race',level:save.level,best:save.recent.length?save.recent.reduce((a,b)=>a+b)/save.recent.length:0,old:save.best,pick:Math.random});await load(save.mode==='duel'?'유령차 부르는 중':'상대 차 부르는 중',86);
  const g=save.mode==='duel'?mine||Ghost.unpack(root.NamsanGuide):null,gs=g&&(CARS.find(c=>c.id===g.car)||CARS[1]);for(const c of r.cars)if(!c.isPlayer)need.push(Cars.load(c.spec.file,false));if(gs)need.push(Cars.load(gs.file,false));await Promise.all(need);if(my!==runNo)return;await load('출발선에 서는 중',94);begin(r,g,gs,first);}catch(e){fail(e);}}
function begin(r,g,gs,first){fin(false);audio.start();clearCars();skids.clear();stamps.reset();race=r;for(const c of race.cars){const m=Cars.build(c.spec,{lite:!c.isPlayer});scene.add(m.group);models.push(m);if(!Q.post&&!c.isPlayer)m.group.traverse(o=>{if(o!==m.body.children[0])o.castShadow=false;});}flame.set(models);
 ghost=null;if(g){gm=Cars.build(gs,{lite:true});gm.ghost();scene.add(gm.group);ghost=Ghost.player(g);}
 rec=Ghost.recorder();tape=Rewind.make(race);tape.done=at=>{rec.cut(at);while(stamps.undo(race.player.d));camera.userData.ready=false;wasD=race.player.d;feel.reset();word(race.mode==='time'?`+${Rewind.COST}초`:'다시!');audio.beep(true);};
 paused=false;zone='';callT=0;$('call').textContent='';lastCount=9;endT=0;dim=0;wasD=race.player.d;$('big').className='';big('');word('');cardT=0;camera.userData.ready=false;camera.clearViewOffset();camera.near=.2;camera.far=6000;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();document.body.classList.toggle('duel',race.mode==='time');$('ghostDot').hidden=!ghost;release();routeDots();rewindUi();sky.set(race.player.d,true);light(race.player.d);if(first)warm();frames=slow=0;go('race');audio.play(true);
 if(!save.seen){save.seen=1;store();say(TOUCH?'굽이 앞에서는 제동을 눌러요':'굽이 앞에서는 S로 속도를 줄여요',5);}}
function finish(){const me=race.player.finish,duel=race.mode==='time',old=duel?save.best:save.race[race.level]||0,best=!old||me<old,got=stamps.list.filter(q=>q.got);if(best)duel?save.best=me:save.race[race.level]=me;save.recent=[...save.recent,me].slice(-3);
 const beat=duel&&ghost?me-ghost.ghost.time:0;if(duel&&best){const o=Ghost.pack(rec.rows,{time:me,car:race.player.spec.id});mine=Ghost.unpack(o);write(GKEY,o);}const kept=store();
 const rank=race.rank(),m=medal(me);$('doneTitle').textContent=duel?(best?(old?'새 기록으로 남산 도착!':'남산에 도착했어요!'):'남산 도착!'):rank===1?'1등으로 남산 도착!':`${rank}등으로 남산 도착`;
 $('doneLap').textContent=fmt(me);$('medal').hidden=!duel||!m;if(m){$('medal').textContent=m[1];$('medal').className=m[2];}
 const up=MEDAL.filter(q=>q[0]<me).pop();$('doneNote').textContent=[duel&&ghost?`${mine&&ghost.ghost.car&&old?'지난 내 기록':'길잡이'}보다 ${Math.abs(beat).toFixed(2)}초 ${beat<0?'빨랐어요':'늦었어요'}`:'',!best&&old?`내 최고 기록 ${fmt(old)}`:'',duel&&up?`${up[1]}메달까지 ${(me-up[0]).toFixed(2)}초`:'',tape.used?`되감기 ${tape.used}번`:'',kept?'':'이 기기에는 기록이 저장되지 않아요'].filter(Boolean).join(' · ');
 const ol=$('list');ol.textContent='';ol.hidden=duel;if(!duel)for(const r of race.results()){const li=put(ol,'li',null,r.isPlayer?'me':'');put(li,'span',r.rank);put(li,'span',r.spec.name);put(li,'span',(r.done?'':'약 ')+fmt(r.time));}
 $('gotWord').textContent=`이번에 모은 도장 ${got.length}/8`;const box2=$('got');box2.textContent='';for(const q of stamps.list)box2.append(seal(q.s,!!q.got,46));
 if(best&&old)party.more();go('done');$('done').querySelector('.sheet').scrollTop=0;$('again').focus({preventScroll:true});}
function seal(s,on,px){const c=document.createElement('canvas'),k=2;c.width=c.height=px*k;c.style.width=c.style.height=px+'px';c.title=s.name;c.setAttribute('role','img');c.setAttribute('aria-label',s.name+(on?' 도장':' 아직 없음'));Spots.stamp(c.getContext('2d'),s.id,px*k/2,px*k/2,px*k/2-1,on?'#c93a2b':'rgba(30,42,66,.2)',on?'#fff3dc':'');return c;}
function book(){const ol=$('pages');ol.textContent='';for(const s of C.SPOTS){const on=!!save.stamps[s.id],li=put(ol,'li',null,on?'on':'');li.append(seal(s,on,64));const d=put(li,'div');put(d,'b',s.name);put(d,'small',s.en);put(d,'p',on?s.say:'달리면서 이 도장을 지나가면 모을 수 있어요.');}$('book').showModal();$('book').scrollTop=0;}

/* 입력 */
const keys={},MAP={KeyW:'up',ArrowUp:'up',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'hand',ShiftLeft:'boost',ShiftRight:'boost'},held=new Map();
function release(){for(const k in keys)keys[k]=false;held.clear();for(const b of $('touch').children)b.classList.remove('down');}
function input(){const o=input.o||(input.o={}),k=n=>{if(keys[n])return true;for(const h of held.values())if(h===n)return true;return false;},brake=k('brake');o.steer=k('right')-k('left');o.throttle=k('up')||((TOUCH||save.auto)&&!brake)?1:0;o.brake=brake?1:0;o.hand=k('hand');o.boost=k('boost');return o;}
function rewindUi(){const b=$('rewind');b.lastElementChild.textContent=tape.left;b.disabled=!tape.left;}
function back(){if(screen!=='race'||paused||!tape||!tape.start())return;release();rewindUi();audio.whoosh?.();word('되감기');}
function pause(v){if(!race||screen!=='race')return;paused=v;release();if(v){audio.suspend();openSet(true);}else{audio.resume();if($('set').open)$('set').close();loop.last=performance.now();}}
function openSet(inRace){$('setTitle').textContent=inRace?'일시정지':'설정 · 조작법';for(const id of ['resume','retry','garage'])$(id).hidden=!inRace;$('closeSet').hidden=inRace;$('gfx').parentElement.hidden=inRace;if(!$('set').open)$('set').showModal();}
const page=document.documentElement,enter=page.requestFullscreen||page.webkitRequestFullscreen,isFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
async function flip(){if(!enter)return $('fullTip').showModal();try{await(isFull()?(document.exitFullscreen||document.webkitExitFullscreen).call(document):enter.call(page,{navigationUI:'hide'}));}catch{if(screen!=='race')$('fullTip').showModal();}}
function ui(){
 const seg=(id,key,cast,then)=>{const paint=()=>{for(const b of $(id).children)b.setAttribute('aria-pressed',String(String(save[key])===b.dataset.v));};paint();$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;audio.start();save[key]=cast(b.dataset.v);store();paint();audio.click();then&&then();});};
 seg('mode','mode',String,deck);seg('level','level',Number,deck);seg('snd','snd',Number,()=>{audio.sound=!!save.snd;});seg('mus','mus',Number,()=>{audio.music=!!save.mus;});seg('auto','auto',Number);seg('move','move',Number,()=>{CALM=!save.move;});seg('fxs','fxs',Number,()=>{FX.on=!!save.fxs;});seg('gfx','gfx',String,()=>location.reload());
 const turn=n=>{save.car=CARS[(carNo()+n+CARS.length)%CARS.length].id;store();audio.start();show(true);audio.rev(spec());};$('prev').onclick=()=>turn(-1);$('next').onclick=()=>turn(1);
 const on=(id,f)=>{$(id).onclick=()=>{audio.click();f();};};on('start',depart);on('again',depart);on('home',garage);on('pause',()=>pause(true));on('openSet',()=>openSet(false));on('closeSet',()=>$('set').close());on('resume',()=>pause(false));on('retry',()=>{$('set').close();audio.resume();depart();});on('garage',()=>{$('set').close();audio.resume();garage();});on('openBook',book);on('doneBook',book);on('closeBook',()=>$('book').close());on('openCredits',()=>{$('credits').showModal();$('credits').scrollTop=0;});on('closeCredits',()=>$('credits').close());on('closeTip',()=>$('fullTip').close());$('rewind').onclick=e=>{back();e.currentTarget.blur();};
 for(const b of document.querySelectorAll('.full')){b.onclick=()=>{audio.click();flip();b.blur();};b.hidden=matchMedia('(display-mode:standalone)').matches||!!navigator.standalone||(!enter&&!!b.closest('#hud'));}for(const n of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(n,()=>{for(const b of document.querySelectorAll('.full'))b.textContent=isFull()?'전체화면 끝내기':'전체화면';resize();});
 root.NamsanCredits.fill($('creditList'));
 $('set').addEventListener('cancel',e=>{if(paused){e.preventDefault();pause(false);}});
 addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;if(screen==='menu'){if(e.code==='ArrowLeft'||e.code==='ArrowRight'){turn(e.code==='ArrowLeft'?-1:1);e.preventDefault();}return;}if(screen!=='race'||paused)return;if(MAP[e.code]){keys[MAP[e.code]]=true;sync();e.preventDefault();}else if(e.repeat)return;else if(e.code==='Escape'){e.preventDefault();pause(true);}else if(e.code==='KeyF')flip();else if(e.code==='KeyR')back();else if(e.code==='KeyC'){view=(view+1)%3;camera.userData.ready=false;}else if(e.code==='KeyT'&&race.phase==='race'&&!tape.running){P.reset(race.player,course);camera.userData.ready=false;}});
 addEventListener('keyup',e=>{if(MAP[e.code]){keys[MAP[e.code]]=false;sync();}});
 const pad=$('touch'),sync=()=>{for(const b of pad.children)b.classList.toggle('down',[...held.values()].includes(b.dataset.k)||!!keys[b.dataset.k]);},hit=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest?.('#touch button')?.dataset.k;
 pad.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();if(b.hasPointerCapture?.(e.pointerId))b.releasePointerCapture(e.pointerId);held.set(e.pointerId,b.dataset.k);sync();});
 // 좌우 단추 사이로 손가락을 밀어도 이어진다
 addEventListener('pointermove',e=>{if(!held.has(e.pointerId))return;const k=hit(e),old=held.get(e.pointerId);if(k&&k!==old&&(k==='left'||k==='right')&&(old==='left'||old==='right')){held.set(e.pointerId,k);sync();}});for(const n of ['pointerup','pointercancel'])addEventListener(n,e=>{if(held.delete(e.pointerId))sync();});
 // 차고에서는 밀어서 차를 돌려 본다
 let px=null;$('view').addEventListener('pointerdown',e=>{if(screen==='menu')px=e.clientX;});addEventListener('pointermove',e=>{if(px===null)return;bay.drag((e.clientX-px)*.008);px=e.clientX;});addEventListener('pointerup',()=>{px=null;});
 addEventListener('contextmenu',e=>e.preventDefault());addEventListener('resize',resize);addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden){if(screen==='race'&&!paused)pause(true);else audio.suspend();}else if(!paused)audio.resume();});
 $('view').addEventListener('webglcontextlost',e=>{e.preventDefault();$('loadText').textContent='화면이 멈췄어요. 새로고침해 주세요.';go('load');});
}

/* 카메라. 출발 전에는 차 앞에서 뒤로 돌아오고, 결승 뒤에는 차 둘레를 천천히 돈다 */
const camP=new T.Vector3(),camL=new T.Vector3(),want=new T.Vector3(),aimAt=new T.Vector3();let camYaw=0,fov=60,orbit=0;const CAMS=[[6.3,2.6,5.4],[9,3.7,6],[0,0,0]];
function chase(c,dt){
 const v=Math.hypot(c.vx,c.vz),move=c.speed>5?Math.atan2(c.vx,c.vz):c.yaw,d=Math.atan2(Math.sin(move-c.yaw),Math.cos(move-c.yaw)),me=models[race.cars.indexOf(c)];let aim=c.yaw+d*.5;/* 막 출발해 차끼리 밀칠 때는 길 쪽을 보아 화면이 홱 돌지 않게 한다 */{const p=course.at(c),e=Math.atan2(p.tx,p.tz)-aim,q=Math.atan2(Math.sin(e),Math.cos(e));if(Math.abs(q)<.9)aim+=q*.8*clamp((30-v)/12,0,1)*clamp((170-c.d)/60,0,1);}const first=!camera.userData.ready;
 const intro=race.phase==='count'&&!CALM?clamp((race.count-.7)/2.7,0,1):0,I=intro*intro*(3-2*intro);orbit=race.phase==='done'?orbit+dt*(CALM?.7:1):0;camYaw=first?aim:camYaw+Math.atan2(Math.sin(aim-camYaw),Math.cos(aim-camYaw))*Math.min(1,dt*7.5);// 도착하면 차 앞으로 돌아가, 불을 밝힌 남산타워를 차 뒤에 세운다
 const U=clamp((orbit-.7)/2.6,0,1),hero=U*U*(3-2*U),tp=party.aim,face=Math.atan2(tp.x-c.x,tp.z-c.z),a=camYaw+I*1.5+(hero?Math.atan2(Math.sin(face-camYaw),Math.cos(face-camYaw))*hero+(CALM?0:Math.sin(Math.max(0,orbit-3.3)*.22)*.16):0),f=[Math.sin(a),Math.cos(a)],[dist,up,ahead]=view===2&&(I>0||orbit>0)?CAMS[0]:CAMS[view],tall=Math.max(0,me.tall-1.6);
 if(!dist){const s=Math.sin(c.yaw),k=Math.cos(c.yaw);camP.set(c.x+s*.42,c.y+1.36,c.z+k*.42);camL.set(c.x+s*20,c.y+1+Math.sin(c.pitch)*20,c.z+k*20);me.group.visible=false;}
 else{me.group.visible=true;const o=clamp(orbit*.5,0,1),back=dist*(camera.aspect<1?1.3:1)+tall+(c.spec.long||0)+v*.012+(c.boosting?.5:0)-I*.9+o*.4+hero*1.1;want.set(c.x-f[0]*back,c.y+mix(mix(up+tall,1.05,I),.95,hero),c.z-f[1]*back);if(orbit>0){const q=course.nearest(want.x,want.z),p=course.at(q),m=p.half+course.margin-.5;if(Math.abs(q.offset)>m){const e=(Math.abs(q.offset)-m)*Math.sign(q.offset);want.x+=p.tz*e;want.z-=p.tx*e;}}want.y=Math.max(want.y,course.floor(want.x,want.z)+.7);const ah=ahead*(1-Math.max(I,o));aimAt.set(c.x+f[0]*ah,c.y+.95+tall*.5+c.pitch*4*(1-I)+hero*(camera.aspect<1?5.2:3.1),c.z+f[1]*ah);const k=first||I>0?1:Math.min(1,dt*13);/* 밀쳐서 튀는 자리도 잠깐에 나누어 따라간다 */{const kk=first||I>0||orbit>0||v>26?1:Math.min(1,dt*(4+30*(v/26)**3));camP.x+=(want.x-camP.x)*kk+c.vx*dt*(1-kk);camP.z+=(want.z-camP.z)*kk+c.vz*dt*(1-kk);}camP.y=first||I>0?want.y:mix(camP.y,want.y,Math.min(1,dt*9));camL.x=aimAt.x;camL.z=aimAt.z;camL.y=first?aimAt.y:mix(camL.y,aimAt.y,k);}
 camera.userData.ready=true;camera.position.copy(camP);shake=Math.max(0,shake-dt*2.6);if(!CALM&&!I&&!orbit){const s=shake*.08+(c.boosting?.012:0),hum=c.air<.09?clamp((v-14)/32,0,1)*.007:0;camera.position.y+=(Math.sin(c.d*1.9)+Math.sin(c.d*.83+1)*.8)*hum;/* 떨림은 느린 물결로. 마구 떨면 화면 전체가 깜박인다 */camera.position.x+=Math.sin(shake*5.5)*.5*s;camera.position.y+=Math.sin(shake*4.6)*.5*s;}
 camera.lookAt(camL);if(!CALM)camera.rotateZ(clamp(c.yawRate*.022,-.035,.035));const tf=(camera.aspect<1?74:58)+hero*13+Math.min(1,v/55)*13*(orbit?0:1)+(c.boosting&&!CALM?FX.n>0?7+2*Boost.POWER.veil:7:0);fov=first?tf:mix(fov,tf,Math.min(1,dt*4));if(Math.abs(camera.fov-fov)>.02){camera.fov=fov;camera.updateProjectionMatrix();}
}
/* 먼지와 자국 */
const rnd=k=>(Math.random()-.5)*k,some=n=>Math.floor(n+Math.random()),PUFF=[.8,.8,.83],GRIT=[[.3,.3,.31],[.42,.41,.4]],LEAF=[[.95,.62,.12],[.85,.42,.1],[.98,.75,.2]];
function struck(e){const far=Math.hypot(e.x-camera.position.x,e.z-camera.position.z);if(far>55)return;const me=e.car.isPlayer||!!(e.other&&e.other.isPlayer);if(FX.n>0)bits.throwBits(e,'metal',(me?1:.55)*(CALM?.5:1)*(far>30?.5:1),(...a)=>parts.spawn(...a));if(me||e.kind!=='rub')audio.crash('metal',e.v*(me?1:.45*(1-far/60)),e.kind==='rub');}
function effects(c,m,i,dt){
 if(Math.hypot(c.x-camera.position.x,c.z-camera.position.z)>130)return;const v=Math.hypot(c.vx,c.vz),me=c.isPlayer,fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),W=m.type,on=c.air<.09,slide=v>7?clamp((Math.abs(c.slip)-.1)/.3,0,1):0,share=me?1:.4,dx=v>2?c.vx/v:fx,dz=v>2?c.vz/v:fz,y=c.y+.1,night=sky.now.night,puff=PUFF.map(q=>q*(1-night*.55)),edge=Math.abs(c.offset)>course.at(c.d).half-2.2&&!course.at(c.d).tunnel&&!course.at(c.d).bridge;
 for(const s of [-1,1]){const x=c.x+fx*W.rw-fz*W.wx*s,z=c.z+fz*W.rw+fx*W.wx*s;if(me||slide)skids.mark(i*2+(s>0?1:0),x,z,dx,dz,y,!on?0:Math.max(slide,c.braking&&v>12?.7:0),'road',.11+slide*.05);if(!on)continue;const put2=(n,f)=>{for(let k=some(n*dt*share);k>0;k--){const back=Math.random()*dt;f(x-c.vx*back+rnd(.3),z-c.vz*back+rnd(.3));}};
  put2(48*slide,(X,Z)=>{const k=.8+Math.random()*.4;parts.spawn(X,y+.16,Z,c.vx*.6+rnd(2.2),.5+Math.random()*1.2,c.vz*.6+rnd(2.2),.6,2.9*k,1.1*k,puff,.3*(.35+slide*.65),0,y-.1);});
  // 길가를 스치면 은행잎이 날린다
  if(me&&edge&&v>12)put2(22*clamp((v-12)/25,0,1),(X,Z)=>{const l=.11+Math.random()*.08;parts.spawn(X+rnd(1),y+.1,Z+rnd(1),c.vx*.6+rnd(4),1.4+Math.random()*2.6,c.vz*.6+rnd(4),l,l,1.3,LEAF[Math.floor(Math.random()*3)].map(q=>q*(1-night*.5)),1,2,y);});
  put2(2.2*slide,(X,Z)=>{const l=.055+Math.random()*.08;parts.spawn(X,y+.05,Z,c.vx*.72+rnd(3.2),1.6+Math.random()*2.8,c.vz*.72+rnd(3.2),l,l,1.1,GRIT[Math.random()<.5?0:1],1,2,y);});}
 if(c.landed>.2&&me){shake=Math.min(1,c.landed*1.3);audio.thud(4+c.landed*5);}
}
/* 달리는 동안의 글자 */
const big=t=>{$('big').textContent=t;bigT=t?1.3:0;},
 // 달리는 중의 안내는 맨 위 한 칸을 같이 쓴다. 급한 것이 앞선다: 역주행, 짧은 알림, 도장, 도움말
 word=t=>{$('word').textContent=t;wordT=t?1.3:0;},say=(t,s=5)=>{$('call').textContent=t;callT=s;},pct=d=>clamp((d-course.start)/(course.finish-course.start),0,1);
function routeDots(){const r=$('dots');if(r.childElementCount)for(const e of r.children)e.className='';else for(const s of C.SPOTS){const e=put(r,'i');e.style.left=pct(s.d)*100+'%';}}
let hudN=0,mapYaw=0;
/* 작은 지도: 차가 가는 쪽이 늘 위. 흰 선은 큰길, 노란 선은 지름길 */
function chart(c){const e=$('chart'),n=e.width,g=e.getContext('2d'),k=n/330,p=course.at(c),turn=Math.atan2(p.tx,p.tz)-mapYaw;mapYaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*.3;const s=Math.sin(mapYaw),q=Math.cos(mapYaw),X=(x,z)=>{x-=c.x;z-=c.z;return [n*.5+(-x*q+z*s)*k,n*.66-(x*s+z*q)*k];};
 g.clearRect(0,0,n,n);g.save();g.beginPath();g.arc(n/2,n/2,n/2-1,0,7);g.fillStyle='rgba(16,24,41,.58)';g.fill();g.clip();g.lineJoin=g.lineCap='round';
 const draw=(l,a,b,step)=>{g.beginPath();for(let i=Math.max(0,a);i<Math.min(l.length,b+step);i+=step){const t=l[Math.min(i,l.length-1)];g.lineTo(...X(t.x,t.z));}},two=(w,col)=>{g.strokeStyle='rgba(8,12,22,.9)';g.lineWidth=w+n*.03;g.stroke();g.strokeStyle=col;g.lineWidth=w;g.stroke();};
 const i=Math.round(c.d/C.STEP);for(const W of course.forks)if(c.d>W.a-340&&c.d<W.b+200){draw(W.path,0,W.path.length,3);two(n*.036,'#ffc83d');}draw(course.path,i-190,i+260,4);two(n*.05,'#f4f6f8');
 const dot=(o,r,col)=>{g.beginPath();g.arc(...X(o.x,o.z),r,0,7);g.fillStyle=col;g.fill();};for(const o of race.cars)if(o!==c)dot(o,n*.028,'#ff7a5c');if(ghost)dot(ghost.car,n*.03,'#8fd6ff');
 g.translate(n*.5,n*.66);g.rotate(-(Math.atan2(Math.sin(c.yaw-mapYaw),Math.cos(c.yaw-mapYaw))));g.beginPath();g.moveTo(0,-n*.075);g.lineTo(n*.052,n*.055);g.lineTo(0,n*.025);g.lineTo(-n*.052,n*.055);g.closePath();g.fillStyle='#e5452f';g.strokeStyle='#fff';g.lineWidth=n*.018;g.stroke();g.fill();g.restore();}
function hud(dt){const c=race.player;if(race.phase==='count'){const n=Math.ceil(race.count-.2);if(n!==lastCount&&n<=3&&n>0){lastCount=n;big(n);audio.beep(false);}}else if(lastCount!==0){lastCount=0;big('');word('출발!');audio.beep(true);}
 if(bigT>0){bigT-=dt;if(bigT<=0)big('');}if(callT>0&&(callT-=dt)<=0)$('call').textContent='';if(cardT>0&&(cardT-=dt)<=0)$('card').className='';if(wordT>0&&(wordT-=dt)<=0)word('');$('hud').dataset.top=race.wrongWay?'warn':wordT>0?'word':cardT>0?'card':callT>0?'call':'';
 $('speed').firstChild.textContent=Math.round(Math.abs(c.speed)*3.6);$('boost').firstChild.style.transform=`scaleX(${c.boost})`;$('boost').className=c.boosting?'on':'';$('time').textContent=fmt(c.finish||race.time);$('meDot').style.left=pct(c.d)*100+'%';$('routeFill').style.transform=`scaleX(${pct(c.d)})`;
 if(hudN%3===0)chart(c);if(hudN++%5===0){if(ghost){$('ghostDot').style.left=pct(ghost.car.d)*100+'%';if(race.phase==='race'&&race.time>1.5){const g=race.time-ghost.when(c.d),e=$('gap');e.textContent=(g<0?'−':'+')+Math.abs(g).toFixed(1);e.className=g<0?'ahead':'behind';}else if(race.phase==='count')$('gap').textContent='';}else $('pos').firstChild.textContent=race.rank();
  const n=course.at(c).name;if(n!==zone){zone=n;const z=$('zone');z.textContent=n;z.classList.remove('in');void z.offsetWidth;z.classList.add('in');}$('left').textContent=`남산까지 ${(Math.max(0,course.finish-c.d)/1000).toFixed(1)}km`;}}
function hitStamp(s){const fresh=!save.stamps[s.id];if(fresh){save.stamps[s.id]=1;store();}race.player.boost=Math.min(1,race.player.boost+.3);audio.ring('bell');const i=C.SPOTS.indexOf(s);$('dots').children[i].className='got';const k=$('card');k.textContent='';k.append(seal(s,true,30));const d=put(k,'span',' 도장'+(stamps.count===8?', 여덟 개 모두!':''));d.prepend(Object.assign(document.createElement('b'),{textContent:s.name}));k.classList.remove('in');void k.offsetWidth;k.classList.add('in');cardT=2.4;}

/* 반복 */
function loop(now){requestAnimationFrame(loop);const raw=(now-loop.last)/1000;loop.last=now;if(!document.hidden)frame(raw);}
function world(dt,d,p){const want2=course.at(d).tunnel?1:0;dim+=(want2-dim)*Math.min(1,dt*4);sky.dim=dim;sky.set(d,dim>.004&&dim<.996);light(d);sky.U.time.value+=dt;sky.follow(p);city.look(camera,dt,renderer.domElement.height,CALM?1:clamp((240-d)/80,0,1));city.update(dt,camera.position,d);}
function frame(raw,auto){const dt=clamp(raw,0,.1);if(screen==='load')return;
 if(!race||screen==='menu'){audio.drive({spec:spec(),rpm:.2,gear:1,speed:0,slip:0,surface:'road',air:0},0,0,true);if(document.querySelector('#book[open],#credits[open]'))return;if(!bayBox)bayBox=space();bay.update(dt,camera,innerWidth,innerHeight,CALM,bayBox);post.render(bay.scene,camera,0);return;}
 if(!paused){const c=race.player,h0=Math.hypot(c.vx,c.vz);const back2=tape.running;if(back2){tape.step(dt);wasD=c.d;}else{race.update(auto&&race.phase==='race'?P.aiInput(c,course,auto,race.cars):screen==='race'?input():{},dt);if(race.phase==='race'){rec.add(race.time,c);tape.record(dt);}}
  race.cars.forEach((k,i)=>{models[i].update(k,dt,CALM);if(!back2)effects(k,models[i],i,dt);});
  if(ghost){const g=ghost.at(race.phase==='count'?0:Math.min(race.time,ghost.ghost.time));gm.update(g,dt,CALM);const far=Math.hypot(g.x-c.x,g.z-c.z);// 내 차나 카메라와 겹치면 사라졌다가, 멀어지면 다시 보인다
   const close=Math.hypot(g.x-camera.position.x,g.z-camera.position.z),shade=Math.min(.5,clamp((far-3.2)/8,0,.5),clamp((close-7)/8,0,.5));gm.group.visible=!g.done&&shade>.02;gm.fade(shade);}
  if(!back2){stamps.take(c,wasD,hitStamp);wasD=c.d;bump=Math.max(0,bump-dt);const lost=h0-Math.hypot(c.vx,c.vz);feel.read(race.cars,course,ticks+=dt,struck);if(lost>2.2&&bump===0&&!c.braking){shake=Math.min(1,lost*.09);audio.thud(lost);bump=.25;}}
  let near=null,nd=26;for(const o of race.cars)if(o!==c){const d=Math.hypot(o.x-c.x,o.z-c.z);if(d<nd){nd=d;near=o;}}audio.drive(c,screen==='race'&&race.phase!=='count'?input().throttle:0,0,false,{near,nd,cam:camera});
  if(race.phase==='done'){if(!endT){endT=4.4;$('big').className='word';big('남산 도착!');fin(true);audio.fanfare();}else if(endT>0){endT-=dt;if(endT<=0){endT=-1;finish();}}}
  chase(c,dt);race.cars.forEach((k,i)=>{if(k!==c)models[i].group.visible=Math.hypot(k.x-camera.position.x,k.z-camera.position.z)>3.3;});world(dt,c.d,c);stamps.update(dt,camera.position);trims.update(race.cars,models,camera,dt,CALM);const nl=sky.now;models.forEach(m=>m.lamp(Math.max(dim,nl.lamp*.9)));flame.update(race.cars,dt,camera,FX.n>0,course);Shine.tick(dt,Math.hypot(c.vx,c.vz),c.boosting,CALM);if(screen==='race')hud(dt);$('touch').classList.toggle('drift',!!c.skid);document.body.classList.toggle('back',back2);
  party.update(dt);parts.air.material.color.setScalar(1-.62*nl.night);parts.update(dt,camera.position);bits.update(dt);
  // 느린 기기에서는 화면 효과와 해상도를 차례로 낮춰 보고, 그래도 빨라지지 않으면 되돌린다
  if(raw<.3){frames++;slow=mix(slow||raw,raw,.05);}else frames=0;if(frames>150&&tune>=0&&!fixed){const cap=Math.min(ratio,devicePixelRatio||1);if(tune>0&&slow>tune*.92){if(cap<.95)ratio=cap+.2;tune=-1;resize();}else if(slow>1/48){if(FX.level>1)FX.level=1;if(cap>.72){tune=slow;ratio=Math.max(.72,cap-(slow>1/34?.4:.2));resize();}else tune=-1;}frames=0;}}
 const c=race.player;post.render(scene,camera,!CALM&&!paused&&race.phase!=='done'?clamp((Math.hypot(c.vx,c.vz)-24)/34,0,1)*(c.boosting?1.5:.7):0,!paused&&FX.n>1?race.cars:null,dt);if(veil)veil.render(c,view===2?-1:models[race.cars.indexOf(c)]?.tall||1.5,camera,paused?0:dt,FX.n>0&&!CALM&&screen==='race',FX.n<2);
}
// 차고에서 글자와 단추를 뺀 빈자리
function space(){const W=innerWidth,H=innerHeight,r=q=>document.querySelector('#menu '+q).getBoundingClientRect(),top=r('header').bottom,car=r('.car'),deck2=r('.deck');if(W<H*1.05)return [0,top-10,W,Math.min(car.top,deck2.top)+6];return [W*.18,Math.min(top*.55,48),W*.88,deck2.top+30];}
const fail=e=>{console.error(e);$('loadText').textContent='게임을 여는 데 실패했어요. 새로고침해 주세요.';go('load');};boot().catch(fail);
root.NamsanApp={frame,depart,garage,back,set fixed(v){fixed=v;},get race(){return race;},get course(){return course;},get tape(){return tape;},get stamps(){return stamps;},get info(){return renderer.info;},get scene(){return scene;},get camera(){return camera;},get bay(){return bay;},get screen(){return screen;},get save(){return save;},get city(){return city;},get renderer(){return renderer;}};
})(globalThis);
