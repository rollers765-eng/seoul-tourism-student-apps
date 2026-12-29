/* 화면 전환, 입력, 카메라, 반복 */
(function(root){
'use strict';
const T=root.THREE,C=root.RallyCourse,P=root.RallyPhysics,R=root.RallyRace,K=root.RallyKit,Rank=root.RallyRank,$=id=>document.getElementById(id),{clamp,mix}=C;
const KEY='seogwang-rally-v1',TOUCH=matchMedia('(pointer:coarse)').matches,CALM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const save=Object.assign({course:0,car:0,mode:'race',level:1,gfx:'',snd:1,mus:1,auto:1,best:{}},(()=>{try{return JSON.parse(localStorage.getItem(KEY))||{};}catch{return {};}})());
// 순위용 값(기기 확인값, 별명, 보관 기록)은 기기 기록과 따로 둔다
const RKEY='seogwang-rally-rank-v1',rget=()=>{try{return JSON.parse(localStorage.getItem(RKEY))||{};}catch{return {};}},rset=(k,v)=>{try{localStorage.setItem(RKEY,JSON.stringify({...rget(),[k]:v}));return true;}catch{return false;}};
const rank=Rank.create({load:k=>rget()[k]??null,save:rset,rpc:(f,data)=>(Rank.live(location)?Rank.online:Rank.offline)(f,data)});
if(!C.DEFS[save.course])save.course=0;
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save));}catch{/* 저장이 막혀도 이번 판은 계속한다 */}};
const QUALITY={low:{tex:256,shadow:1024,shadowRange:42,cell:9,detail:.35,leaves:30,crowd:.45,post:false,ratio:1,particles:160,petals:90},mid:{tex:256,shadow:1536,shadowRange:52,cell:6.5,detail:.7,leaves:44,crowd:.7,post:true,samples:2,ratio:1.25,particles:320,petals:200},high:{tex:512,shadow:4096,shadowRange:78,cell:5,detail:1,leaves:64,crowd:1.1,post:true,samples:4,ratio:1.75,particles:520,petals:320}};
if(!QUALITY[save.gfx])save.gfx=TOUCH?'low':'mid';
const Q=QUALITY[save.gfx],fmt=t=>{const c=Math.floor(t*100+1e-6);return `${Math.floor(c/6000)}:${String(Math.floor(c/100)%60).padStart(2,'0')}.${String(c%100).padStart(2,'0')}`;};
document.body.classList.toggle('touch',TOUCH);
let renderer,envRT,scene,camera,post,world,school,parts,skids,course,race=null,models=[],show=null,screen='load',paused=false,view=0,ratio=Q.ratio,shake=0,bump=0,zone='',bigT=0,lastCount=9,lapSeen=1,clock=0,endT=0,slow=0,frames=0;
const audio=root.RallyAudio.make();audio.sound=!!save.snd;audio.music=!!save.mus;
const go=s=>{screen=s;document.body.dataset.screen=s;if(s==='menu'){const b=document.querySelector('.ticket.on'),p=b.parentNode;p.scrollLeft=b.offsetLeft-p.offsetLeft-(p.clientWidth-b.offsetWidth)/2;}};
const wait=()=>new Promise(r=>setTimeout(r,20)),load=async(t,v)=>{$('loadText').textContent=t;$('loadBar').style.width=v+'%';await wait();};

async function boot(){
 try{renderer=new T.WebGLRenderer({canvas:$('view'),antialias:!Q.post,powerPreference:'high-performance'});}catch{$('loadText').textContent='이 기기에서는 3D 화면을 열 수 없어요. 다른 브라우저로 열어 주세요.';return;}
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;K.setAniso(Math.min(Q.tex>256?12:6,renderer.capabilities.getMaxAnisotropy()));
 camera=new T.PerspectiveCamera(60,1,.12,4200);
 post=root.RallyFx.makePost(renderer,Q.post,Q.samples);await mount();ui();rankUi();C.DEFS.forEach((_,i)=>drawMap($('mapArt'+i),true,C.makeCourse(i)));garage();await load('출발 준비 끝',100);loop.last=performance.now();requestAnimationFrame(loop);
}
// 고른 코스의 세상을 새로 만든다. 앞 코스의 그래픽 메모리는 비운다
async function mount(){
 if(scene){clearCars();const seen=new Set();scene.traverse(o=>{o.geometry?.dispose();o.dispose?.();for(const m of [o.material].flat())if(m&&!seen.has(m)){seen.add(m);for(const k in m)if(m[k]?.isTexture)m[k].dispose();m.dispose();}});envRT?.dispose();}
 scene=new T.Scene();miniBase=null;const kind=C.DEFS[save.course].id;
 await load({school:'등굣길 닦는 중',alley:'골목길 닦는 중',grand:'한강 다리 놓는 중',meadow:'점심시간에 스르르 잠드는 중'}[kind],12);course=C.makeCourse(save.course);
 if(kind==='grand'){await load('서울에 불 켜는 중',30);world=root.RallyGrand.build(scene,course,Q);school={update:world.tick,steam:world.steam};}
 else if(kind==='meadow'){await load('꿈속에 꽃씨 뿌리는 중',30);world=root.RallyMeadow.build(scene,course,Q);school={update:world.tick,steam:world.steam};}
 else if(kind==='alley'){await load('집집마다 불 켜는 중',30);world=root.RallyAlley.build(scene,course,Q);school={update:world.tick,steam:world.steam};}
 else{await load('벚꽃 심는 중',28);world=root.RallyWorld.build(scene,course,Q);await load('학교 세우는 중',66);school=root.RallySchool.build(scene,course,Q,world);}
 await load('랠리카 닦는 중',84);
 // 하늘을 비춘 반사
 const env=new T.Scene();env.add(world.sky.mesh.clone());const floor=new T.Mesh(new T.CircleGeometry(9,24),new T.MeshBasicMaterial({color:'#3a3828'}));floor.rotation.x=-Math.PI/2;floor.position.y=-1.2;env.add(floor);world.sky.mat.uniforms.gain.value=.5;const pm=new T.PMREMGenerator(renderer);envRT=pm.fromScene(env,.02);scene.environment=envRT.texture;pm.dispose();world.sky.mat.uniforms.gain.value=1;
 parts=root.RallyFx.makeParticles(scene,Q,CALM);skids=root.RallyFx.makeSkids(scene,course);
 resize();
}
function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,ratio));renderer.setSize(w,h,false);const s=renderer.getDrawingBufferSize(new T.Vector2());post.setSize(s.x,s.y);camera.aspect=w/h;camera.updateProjectionMatrix();parts.scale(s.y*.9);}
const drop=m=>{scene.remove(m.group);m.dispose();};
function clearCars(){for(const m of models)drop(m);models=[];if(show){drop(show);show=null;}}

/* 차고 */
function garage(){race=null;paused=false;clearCars();skids.clear();audio.play(false);const spec=P.CARS[save.car];show=root.RallyCar.build(spec);const q=course.at(course.show),yaw=Math.atan2(q.tx,q.tz)+Math.PI-.62;show.update({x:q.x,y:q.h,z:q.z,pitch:0,yaw,roll:0,spin:0,steer:-.55,speed:0,landed:0,air:0,surface:'road'},0);scene.add(show.group);
 $('dept').textContent=spec.dept;$('carName').textContent=spec.name;$('carNote').textContent=spec.note;const bar=(v,a,b)=>Math.round(clamp((v-a)/(b-a),0,1)*82+18);
 $('stats').innerHTML=[['최고 속도',bar(spec.top,46.5,51.3)],['가속',bar(spec.accel,10.3,11.5)],['코너링',bar(spec.grip,.97,1.05)],['흙길',bar(spec.rough,.92,1.08)]].map(([a,b])=>`<dt>${a}</dt><dd><i style="width:${b}%"></i></dd>`).join('');bestText();go('menu');}
const bestKey=()=>(save.course?'c'+(save.course+1)+':':'')+(save.mode==='time'?'time':'race'+save.level);
function bestText(){const b=save.best[bestKey()];$('best').textContent=b?`내 최고 기록 ${fmt(b)}`:'아직 기록이 없어요. 첫 완주에 도전!';$('level').hidden=save.mode==='time';}

/* 경주 시작과 끝 */
function begin(){run=save.mode==='time'&&Rank.COURSES[save.course]?rank.begin(Rank.COURSES[save.course],P.CARS[save.car].id):null;if(run)run.ticket.then(t=>t&&flush());audio.start();clearCars();skids.clear();race=R.makeRace({course,carIndex:save.car,mode:save.mode,level:save.level});for(const c of race.cars){const m=root.RallyCar.build(c.spec);scene.add(m.group);models.push(m);}paused=false;zone='';lastCount=9;lapSeen=1;endT=0;big('');camera.userData.ready=false;$('pos').hidden=save.mode==='time';release();go('race');audio.play(true);}
function finish(){const list=race.results(),me=list.find(r=>r.isPlayer),k=bestKey(),old=save.best[k],mine=me.time,best=!old||mine<old;if(best){save.best[k]=mine;store();}
 $('doneTitle').textContent=race.mode==='time'?(best?'새 기록이에요!':`${course.goal} 도착!`):me.rank===1?`1등으로 ${course.goal} 도착!`:`${me.rank}등으로 ${course.goal} 도착`;$('doneTime').textContent=`${fmt(mine)}${best?' · 내 최고 기록':' · 최고 '+fmt(old)}`;
 const ol=$('list');ol.textContent='';if(race.mode==='race')for(const r of list){const li=document.createElement('li');if(r.isPlayer)li.className='me';for(const t of [r.rank,r.spec.name,(r.done?'':'약 ')+fmt(r.time)]){const s=document.createElement('span');s.textContent=t;li.append(s);}ol.append(li);}
 offer(mine);go('done');$('again').focus({preventScroll:true});}

/* 순위 */
let run=null,mineTime=0,asked=0;
const typed=id=>$(id).value.normalize('NFC').trim();
function offer(t){mineTime=t;const time=!!run;$('register').hidden=!time;$('doneRanks').hidden=!time;$('tryTime').hidden=time||!Rank.COURSES[save.course];$('send').disabled=false;$('sent').textContent='';$('nickname').value=rget().nickname||'';
 if(time){const mine=run;mine.ticket.then(ok=>{if(!ok&&run===mine){$('register').hidden=true;$('sent').textContent=Rank.say({reason:'no_ticket'});}});}}
async function flush(name){const r=await rank.flush(name),mine=run&&r.done.find(d=>d.ticket===run.id);if(mine&&screen==='done'){$('sent').textContent=Rank.say(mine.result);$('register').hidden=true;}return r;}
async function board(n){const my=++asked,list=$('board'),me=rget().nickname;for(const b of $('rankTabs').children)b.setAttribute('aria-pressed',String(+b.dataset.v===n));list.textContent='';$('champ').hidden=true;$('ranksNote').textContent='불러오는 중…';$('rename').hidden=!rank.needName();
 let rows=null,champs=null;try{[rows,champs]=await Promise.all([rank.board(Rank.COURSES[n]),rank.champs()]);}catch{/* 아래에서 안내한다 */}if(my!==asked)return;
 if(!Array.isArray(rows)){$('ranksNote').textContent='순위를 불러오지 못했어요. 기기 기록은 그대로 있어요.';return;}
 const car=id=>(P.CARS.find(c=>c.id===id)||{name:''}).name,top=champs&&champs[Rank.COURSES[n]];if(top){$('champ').hidden=false;$('champ').textContent=`역대 1위 ${top.nickname} · ${car(top.car)} · ${Rank.fmt(top.ms)}`;}
 $('ranksNote').textContent=rows.length?'':'이번 주 기록이 아직 없어요. 첫 번째로 올려 보세요!';
 for(const r of rows){const li=document.createElement('li');if(r.nickname===me)li.className='me';for(const t of [r.place,r.nickname,car(r.car),Rank.fmt(r.ms)]){const s=document.createElement('span');s.textContent=t;li.append(s);}list.append(li);}}
function openRanks(){audio.click();$('renamed').textContent='';$('ranks').showModal();$('ranks').scrollTop=0;board(Rank.COURSES[save.course]?save.course:0);}
function rankUi(){
 $('openRanks').onclick=$('doneRanks').onclick=openRanks;$('closeRanks').onclick=()=>$('ranks').close();$('ranks').addEventListener('close',()=>{asked++;});
 $('rankTabs').onclick=e=>{const b=e.target.closest('button');if(b){audio.click();board(+b.dataset.v);}};
 $('tryTime').onclick=()=>{$('mode').querySelector('[data-v=time]').click();begin();};
 $('register').onsubmit=async e=>{e.preventDefault();if(!run||$('send').disabled)return;const mine=run;$('nickname').blur();$('send').disabled=true;$('sent').textContent='올리는 중…';const r=await rank.submit(mine,typed('nickname'),mineTime);if(r.ok){rset('nickname',r.nickname);flush(r.nickname);}if(run!==mine||screen!=='done')return;
  $('send').disabled=false;$('sent').textContent=Rank.say(r);$('register').hidden=r.reason!=='nickname_in_use'&&r.reason!=='nickname_invalid';};
 $('rename').onsubmit=async e=>{e.preventDefault();const name=typed('newname'),wrong=Rank.nameProblem(name);if(wrong){$('renamed').textContent=wrong;return;}$('newname').blur();$('renamed').textContent='올리는 중…';const r=await flush(name);if(r.done.length)rset('nickname',r.done[0].result.nickname);
  $('renamed').textContent=r.needName?Rank.say({reason:'nickname_in_use'}):r.done.length?'기록을 올렸어요.':r.left?'지금은 연결할 수 없어요. 연결되면 자동으로 올려요.':'30분이 지난 기록이라 올리지 못했어요.';if(r.done.length)board([...$('rankTabs').children].findIndex(b=>b.getAttribute('aria-pressed')==='true'));$('rename').hidden=!r.needName;};
 addEventListener('online',()=>flush());setInterval(()=>{if(!document.hidden&&screen!=='race'&&rank.pending())flush();},45000);if(rank.pending())flush();
}
function pause(v){if(!race||screen!=='race')return;paused=v;release();if(v){audio.suspend();openSet(true);}else{audio.resume();if($('set').open)$('set').close();}}
function openSet(inRace){$('setTitle').textContent=inRace?'일시정지':'설정 · 조작법';for(const id of ['resume','retry','garage'])$(id).hidden=!inRace;$('closeSet').hidden=inRace;$('gfx').parentElement.hidden=inRace;if(!$('set').open)$('set').showModal();}

/* 입력 */
const keys={},MAP={KeyW:'up',ArrowUp:'up',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'hand',ShiftLeft:'boost',ShiftRight:'boost'},held=new Map();
function release(){for(const k in keys)keys[k]=false;held.clear();for(const b of $('touch').children)b.classList.remove('down');}
function input(){const t=new Set(held.values()),k=n=>keys[n]||t.has(n),brake=k('brake');return {steer:(k('right')?1:0)-(k('left')?1:0),throttle:k('up')||((TOUCH||save.auto)&&!brake)?1:0,brake:brake?1:0,hand:!!k('hand'),boost:!!k('boost')};}
function ui(){
 const seg=(id,key,cast,then)=>{const paintSeg=()=>{for(const b of $(id).children)b.setAttribute('aria-pressed',String(String(save[key])===b.dataset.v));};paintSeg();$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;save[key]=cast(b.dataset.v);store();paintSeg();audio.click();then&&then();});};
 seg('mode','mode',String,bestText);seg('level','level',Number,bestText);seg('snd','snd',Number,()=>{audio.sound=!!save.snd;});seg('mus','mus',Number,()=>{audio.music=!!save.mus;});seg('auto','auto',Number);seg('gfx','gfx',String,()=>location.reload());
 for(const b of document.querySelectorAll('.ticket[data-course]'))b.onclick=async()=>{const n=+b.dataset.course;if(n===save.course||screen!=='menu')return;save.course=n;store();audio.start();audio.click();mark();go('load');await mount();garage();$('start').focus({preventScroll:true});};
 const mark=()=>{for(const b of document.querySelectorAll('.ticket[data-course]')){const on=+b.dataset.course===save.course;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));}};mark();
 const turn=n=>{save.car=(save.car+n+8)%8;store();audio.start();audio.click();garage();};$('prev').onclick=()=>turn(-1);$('next').onclick=()=>turn(1);
 $('start').onclick=begin;$('again').onclick=begin;$('home').onclick=garage;$('pause').onclick=()=>pause(true);$('openSet').onclick=()=>openSet(false);$('closeSet').onclick=()=>$('set').close();$('resume').onclick=()=>pause(false);$('retry').onclick=()=>{$('set').close();audio.resume();begin();};$('garage').onclick=()=>{$('set').close();audio.resume();garage();};
 $('set').addEventListener('cancel',e=>{if(paused){e.preventDefault();pause(false);}});
 addEventListener('keydown',e=>{if(screen==='menu'&&!$('set').open){if($('ranks').open)return;if(e.code==='ArrowLeft'||e.code==='ArrowRight'){turn(e.code==='ArrowLeft'?-1:1);e.preventDefault();}return;}if(screen!=='race'||paused)return;if(MAP[e.code]){keys[MAP[e.code]]=true;sync();e.preventDefault();}else if(e.repeat)return;else if(e.code==='Escape'){e.preventDefault();pause(true);}else if(e.code==='KeyC'){view=(view+1)%3;camera.userData.ready=false;}else if(e.code==='KeyR'&&race.phase==='race'){P.reset(race.player,course);camera.userData.ready=false;}});
 addEventListener('keyup',e=>{if(MAP[e.code]){keys[MAP[e.code]]=false;sync();}});
 const pad=$('touch'),sync=()=>{for(const b of pad.children)b.classList.toggle('down',[...held.values()].includes(b.dataset.k)||!!keys[b.dataset.k]);},hitKey=e=>{const b=document.elementFromPoint(e.clientX,e.clientY)?.closest?.('#touch button');return b&&b.dataset.k;};
 pad.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();if(b.hasPointerCapture?.(e.pointerId))b.releasePointerCapture(e.pointerId);held.set(e.pointerId,b.dataset.k);sync();});
 // 좌우 단추 사이로 손가락을 밀어도 이어진다
 addEventListener('pointermove',e=>{if(!held.has(e.pointerId))return;const k=hitKey(e),old=held.get(e.pointerId);if(k&&k!==old&&(k==='left'||k==='right')&&(old==='left'||old==='right')){held.set(e.pointerId,k);sync();}});
 for(const n of ['pointerup','pointercancel'])addEventListener(n,e=>{if(held.delete(e.pointerId))sync();});
 addEventListener('contextmenu',e=>e.preventDefault());addEventListener('resize',resize);addEventListener('blur',()=>release());document.addEventListener('visibilitychange',()=>{if(document.hidden){if(screen==='race'&&!paused)pause(true);else audio.suspend();}else if(!paused)audio.resume();});
 $('view').addEventListener('webglcontextlost',e=>{e.preventDefault();$('loadText').textContent='화면이 멈췄어요. 새로고침해 주세요.';go('load');});
}

/* 카메라 */
const camP=new T.Vector3(),camL=new T.Vector3(),want=new T.Vector3(),look=new T.Vector3();let camYaw=0,fov=60;
function chase(c,dt){
 const v=Math.hypot(c.vx,c.vz),move=c.speed>5?Math.atan2(c.vx,c.vz):c.yaw,d=Math.atan2(Math.sin(move-c.yaw),Math.cos(move-c.yaw)),aim=c.yaw+d*.5,first=!camera.userData.ready;
 camYaw=first?aim:camYaw+Math.atan2(Math.sin(aim-camYaw),Math.cos(aim-camYaw))*Math.min(1,dt*7.5);const f=[Math.sin(camYaw),Math.cos(camYaw)],[dist,up,ahead]=[[5.5,2.05,5],[8.6,3.5,6],[0,0,0]][view];
 if(view===2){const s=Math.sin(c.yaw),k=Math.cos(c.yaw);camP.set(c.x+s*.42,c.y+1.36,c.z+k*.42);camL.set(c.x+s*20,c.y+1.0+Math.sin(c.pitch)*20,c.z+k*20);models[race.cars.indexOf(c)].body.visible=false;}
 else{models[race.cars.indexOf(c)].body.visible=true;const back=dist*(camera.aspect<1?1.3:1)+v*.012+(c.boosting?.5:0);want.set(c.x-f[0]*back,c.y+up,c.z-f[1]*back);want.y=Math.max(want.y,course.floor(want.x,want.z)+1);look.set(c.x+f[0]*ahead,c.y+.95+c.pitch*4,c.z+f[1]*ahead);const k=first?1:Math.min(1,dt*13);camP.x=want.x;camP.z=want.z;camP.y=first?want.y:mix(camP.y,want.y,Math.min(1,dt*9));camL.x=look.x;camL.z=look.z;camL.y=first?look.y:mix(camL.y,look.y,k);}
 camera.userData.ready=true;camera.position.copy(camP);shake=Math.max(0,shake-dt*2.6);if(!CALM){const s=shake*.16+(c.boosting?.012:0)+(c.surface==='dirt'?v*.0004:0);camera.position.x+=(Math.random()-.5)*s;camera.position.y+=(Math.random()-.5)*s;}
 camera.lookAt(camL);if(!CALM)camera.rotateZ(clamp(c.yawRate*.022,-.035,.035));const tf=(camera.aspect<1?74:58)+Math.min(1,v/55)*13+(c.boosting&&!CALM?7:0);fov=first?tf:mix(fov,tf,Math.min(1,dt*4));if(Math.abs(camera.fov-fov)>.02){camera.fov=fov;camera.updateProjectionMatrix();}
}
function pose(dt){clock+=dt;const q=course.at(course.show),tall=camera.aspect<1,a=Math.atan2(q.tx,q.tz)+Math.PI+(CALM?0:Math.sin(clock*.16)*.13)+.02,d=tall?10.5:6.1;const p=new T.Vector3(q.x+Math.sin(a)*d,q.h+1.3,q.z+Math.cos(a)*d);p.y=Math.max(p.y,course.height(p.x,p.z)+.7);camera.position.copy(p);const s=tall?0:.95;camera.lookAt(q.x-Math.cos(a)*s,q.h+(tall?-1.1:.8),q.z+Math.sin(a)*s);if(camera.fov!==50){camera.fov=50;camera.updateProjectionMatrix();}}

/* 먼지와 자국 */
function effects(c,m,i,dt){
 const v=Math.hypot(c.vx,c.vz),fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),near=Math.hypot(c.x-camera.position.x,c.z-camera.position.z)<130,wet=c.y<course.ford&&v>3,loose=c.surface==='dirt'||c.surface==='grass',slide=Math.abs(c.slip)>.17&&v>7;if(!near)return;
 for(const s of [-1,1]){const x=c.x-fx*1.25-fz*.75*s,z=c.z-fz*1.25+fx*.75*s,g=c.air<.09;if(i===race.cars.indexOf(race.player)||slide)skids.mark(i*2+(s>0?1:0),x,z,fx,fz,c.y+.1,g&&(slide||(loose&&v>5&&c.isPlayer)||(c.braking&&v>14))?(slide?.85:.4):0,loose);
  if(g&&wet){if(Math.random()<Math.min(1,v/20)*46*dt)parts.spawn(x+fz*s*.4,c.y+.4,z-fx*s*.4,c.vx*.3-fz*s*(2+Math.random()*3),2.6+Math.random()*2.6,c.vz*.3+fx*s*(2+Math.random()*3),.4,2.6,.75,[1.05,1.25,1.4],.55);continue;}
  if(!g)continue;const rate=(loose?Math.min(1,v/22)*26:slide?26:0)*(c.isPlayer?1:.45);if(Math.random()<rate*dt)parts.spawn(x+(Math.random()-.5)*.4,c.y+.25,z+(Math.random()-.5)*.4,c.vx*.24+(Math.random()-.5)*1.6,.8+Math.random()*1.3,c.vz*.24+(Math.random()-.5)*1.6,.7,loose?3.6:2.7,loose?1.25:.8,loose?(c.surface==='grass'?[.42,.4,.24]:[.62,.47,.32]):[.82,.82,.84],loose?.42:.36);
  if(c.boosting&&s>0&&Math.random()<dt*70)parts.spawn(c.x-fx*2-fz*-.48,c.y+.34,c.z-fz*2+fx*-.48,c.vx*.7,.1,c.vz*.7,.34,.1,.12,[3.2,1.5,.5],.95);}
 if(c.landed>.2){for(let k=0;k<14;k++)parts.spawn(c.x+(Math.random()-.5)*2,c.y+.2,c.z+(Math.random()-.5)*2,(Math.random()-.5)*6,1+Math.random(),(Math.random()-.5)*6,.6,2.8,.9,[.66,.57,.48],.4);if(c.isPlayer){shake=Math.min(1,c.landed*1.3);audio.thud(4+c.landed*5);}}
}
const big=(t,word)=>{$('big').textContent=t;$('big').className=word?'word':'';bigT=t?1.3:0;};
let miniBase=null;
function drawMap(cv,icon,way=course){const g=cv.getContext('2d'),W=cv.width,p=way.track,x0=Math.min(...p.map(a=>a.x)),x1=Math.max(...p.map(a=>a.x)),z0=Math.min(...p.map(a=>a.z)),z1=Math.max(...p.map(a=>a.z)),k=(W-W*.16)/Math.max(x1-x0,z1-z0),ox=(W-(x1-x0)*k)/2,oz=(W-(z1-z0)*k)/2,to=(x,z)=>[ox+(x-x0)*k,oz+(z-z0)*k];const line=(c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.lineJoin=g.lineCap='round';g.beginPath();p.forEach((a,i)=>i%4||g.lineTo(...to(a.x,a.z)));g.stroke();};if(icon)line('#14284b',7);else{line('rgba(12,24,48,.75)',17);line('#fffaf0',8);}const dot=(d,c,r)=>{const a=way.at(d);g.fillStyle=c;g.beginPath();g.arc(...to(a.x,a.z),r,0,7);g.fill();};dot(way.start,'#e2432f',W*.05);if(way.laps<2)dot(way.finish,'#ffb52e',W*.065);return to;}
function mini(){const cv=$('mini'),g=cv.getContext('2d');if(!miniBase){const b=document.createElement('canvas');b.width=b.height=300;const to=drawMap(b);miniBase={b,to};}g.clearRect(0,0,300,300);g.drawImage(miniBase.b,0,0);for(const c of [...race.cars].sort((a,b)=>a.isPlayer-b.isPlayer)){g.fillStyle=c.isPlayer?'#e2432f':c.spec.color;g.strokeStyle='#fff';g.lineWidth=c.isPlayer?5:2.5;g.beginPath();g.arc(...miniBase.to(c.x,c.z),c.isPlayer?11:7,0,7);g.fill();g.stroke();}}
let hudN=0;
function hud(dt){const c=race.player;if(race.phase==='count'){const n=Math.ceil(race.count-.2);if(n!==lastCount&&n<=3&&n>0){lastCount=n;big(n);audio.beep(false);}}else if(lastCount!==0){lastCount=0;big('출발!',true);audio.beep(true);}
 else if(race.lap!==lapSeen){lapSeen=race.lap;big(lapSeen===course.laps?'마지막 바퀴!':lapSeen+'바퀴째',true);audio.beep(true);}
 if(bigT>0){bigT-=dt;if(bigT<=0)big('');}
 $('speed').firstChild.textContent=Math.round(Math.abs(c.speed)*3.6);$('boost').firstChild.style.transform=`scaleX(${c.boost})`;$('boost').className=c.boosting?'on':'';$('time').textContent=fmt(c.finish||race.time);$('warn').className=race.wrongWay?'on':'';
 if(hudN++%4===0){mini();$('pos').firstChild.textContent=race.rank();$('left').textContent=`${course.laps>1?`${race.lap}/${course.laps}바퀴 · `:`${course.goal}까지 `}${Math.max(0,Math.round((course.finish-c.d)/10)*10)}m`;const n=course.at(c.d).name;if(n!==zone){zone=n;$('zone').textContent=n;}}}

function loop(now){requestAnimationFrame(loop);const raw=(now-loop.last)/1000;loop.last=now;if(!document.hidden)frame(raw);}
function frame(raw,auto){const dt=clamp(raw,0,.1);
 if(screen==='load')return;
 if(race&&!paused){const c=race.player,h0=Math.hypot(c.vx,c.vz);race.update(auto&&race.phase==='race'?P.aiInput(race.player,course,auto,race.cars):screen==='race'?input():{},dt);
  race.cars.forEach((k,i)=>{models[i].update(k,dt);effects(k,models[i],i,dt);});
  bump=Math.max(0,bump-dt);const lost=h0-Math.hypot(c.vx,c.vz);if(lost>2.2&&bump===0&&!c.braking){shake=Math.min(1,lost*.09);audio.thud(lost);bump=.25;}
  const cheer=course.at(c.d),crowd=course.cheer.test(cheer.name)?1:.35;audio.drive(c,screen==='race'?input().throttle:0,crowd,false);
  if(race.phase==='done'){if(!endT){endT=1.7;big('도착!',true);audio.fanfare();}else if(endT>0){endT-=dt;if(endT<=0){endT=-1;finish();}}}
  chase(c,dt);race.cars.forEach((k,i)=>{models[i].group.visible=k===c||Math.hypot(k.x-camera.position.x,k.z-camera.position.z)>3.3;});if(screen==='race')hud(dt);$('touch').classList.toggle('drift',!!c.skid);world.update(dt,c,camera.position);
  // 느린 기기에서는 해상도를 조금씩 낮춘다
  frames++;slow=mix(slow||raw,raw,.05);if(frames>90&&slow>1/48&&ratio>.7&&raw<.3){ratio=Math.max(.7,Math.min(ratio,devicePixelRatio||1)-.2);frames=0;resize();}
 }else if(!race){audio.drive({rpm:.2,speed:0,slip:0,surface:'road',air:0},0,0,true);pose(dt);const q=course.at(course.show);world.update(dt,{x:q.x,y:q.h,z:q.z},camera.position);}
 if(!paused){school.update(dt);for(const s of school.steam)if(Math.random()<dt*5&&s.distanceTo(camera.position)<320)parts.spawn(s.x,s.y,s.z,1+Math.random(),2.6,.4,1.4,7,4.2,[1,.99,.96],.3);parts.update(dt,camera.position);}
 const c=race&&race.player;post.render(scene,camera,!CALM&&c&&!paused?clamp((Math.hypot(c.vx,c.vz)-24)/34,0,1)*(c.boosting?1.5:.7):0);
}
boot().catch(e=>{console.error(e);$('loadText').textContent='게임을 여는 데 실패했어요. 새로고침해 주세요.';});
root.RallyApp={frame,get race(){return race;},get course(){return course;},get info(){return renderer.info;},get scene(){return scene;},get camera(){return camera;},get world(){return world;}};
})(globalThis);
