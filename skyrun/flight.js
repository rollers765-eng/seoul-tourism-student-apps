(function(){
'use strict';
const $=id=>document.getElementById(id), stage=$('stage');
const start=$('start'),pauseButton=$('pause'),resetButton=$('reset'),M=SkyFree,C=SkyRegion,R=SkyRace,S=SkyStunt,Sound=SkySound,runway=C.RUNWAY,T=window.THREE;
const coarse=matchMedia('(pointer:coarse)').matches;let useTouch=coarse;if(coarse)document.documentElement.classList.add('is-touch');
const keys=new Set(),stuntTaps=S.taps(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,boostCanvas=$('speed-lines'),fx=boostCanvas.getContext('2d');
const choices=['start','solo','duel','squad'],names=['나','민트','살구','라벤더','골드','코랄'],liveries=[0x369575,0xe9886e,0x7858a2,0xd29d4a,0xa53a57];
let race=null,lastChoice='start',introRemaining=0,gateViews=[],rivalModel=[],boostFx=0,centerFovT=0,soundAt=0,lastBoost=false,ringProjection;
let soloRound=null;
const soloRank=window.SkySoloRank;
const bestKey='sts-best-3d-rings-v1';
const keyGroup={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',Space:'boost',ShiftLeft:'boost',ShiftRight:'boost'};
const held=k=>[...keys].some(c=>keyGroup[c]===k);
const stick=$('stick'),zone=$('stick-zone'),knob=$('knob'),boostButton=$('boost-button');
let stickID=null,boostID=null,sx=0,sy=0,flick=null,smoke=null,mode='loading',planeState=M.create(),toastUntil=0,trafficTime=0,stuntCount=0,landCount=0;
let world=null,track=null,plane=null,frameID=0,last=0,pixelRatio=1,lastW=0,lastH=0,slowFor=0,slowGates=0,hudAt=0;
let viewpoint,viewTarget,wantCam,wantLook,cameraReady=false,landscape,marker,lastPhase='air',wide=false,shadow,avoid=false;
const obstacles=new Map(),cell=18;
const runwayBtn=$('runway-action'),viewBtn=$('view-toggle');
const result={minFrame:Infinity,totalFrames:0};const STEP=1/90;let lag=0;
const routespec=[{u:.018,pace:10.1,shape:0,lane:-1.40},{u:.056,pace:10.65,shape:1,lane:1.15},{u:.09,pace:10.35,shape:4,lane:-.52},{u:.123,pace:10.8,shape:2,lane:1.56}];
let groundCars=[],landmarks=[];
function setMode(next){
 mode=next;document.documentElement.classList.toggle('flight-playing',next==='play');
}
const controlTarget=t=>t instanceof Element&&(zone.contains(t)||boostButton.contains(t));
const gameTarget=t=>t instanceof Node&&($('stage').parentElement.contains(t));
function removeGameSelection(){
 const selection=getSelection();
 if(!selection?.isCollapsed&&(gameTarget(selection?.anchorNode)||gameTarget(selection?.focusNode)))selection.removeAllRanges();
}
function pointerCapture(el,id){try{el.setPointerCapture(id);}catch{}}
function pointerRelease(el,id){try{if(id!==null&&el.hasPointerCapture(id))el.releasePointerCapture(id);}catch{}}
// Orbit is relative to the live chase camera. It never writes to the aircraft.
const orbit={id:null,x:0,y:0,yaw:0,elevation:0,released:0};
let radial,aim,pivot;
function stopOrbit(reset){
 const id=orbit.id;
 orbit.id=null;
 pointerRelease(stage,id);
 if(reset){
  orbit.yaw=orbit.elevation=orbit.released=0;
 }else{
  orbit.yaw=Math.atan2(Math.sin(orbit.yaw),Math.cos(orbit.yaw));
  orbit.startYaw=orbit.yaw;orbit.startElevation=orbit.elevation;orbit.released=performance.now();
 }
}
stage.addEventListener('pointerdown',e=>{
 if(mode!=='play'||orbit.id!==null||e.button!==0||controlTarget(e.target)||e.target.closest('button,a,input,select,dialog'))return;
 e.preventDefault();removeGameSelection();
 Object.assign(orbit,{id:e.pointerId,x:e.clientX,y:e.clientY,released:0});
 pointerCapture(stage,e.pointerId);
});
function moveOrbit(e){
 if(e.cancelable)e.preventDefault();
 orbit.yaw-=(e.clientX-orbit.x)*Math.PI*2/(stage.clientWidth*.78);
 orbit.elevation=clamp(orbit.elevation+(e.clientY-orbit.y)*1.45/stage.clientHeight,-.56,.86);
 orbit.x=e.clientX;orbit.y=e.clientY;
}
function orbitCamera(cam,s){
 if(orbit.id===null&&!orbit.released)return;
 if(orbit.released){
  const t=clamp((performance.now()-orbit.released)/1000,0,1);
  const remaining=1-t*t*(3-2*t);
  orbit.yaw=orbit.startYaw*remaining;
  orbit.elevation=orbit.startElevation*remaining;
  if(t===1){orbit.released=0;return;}
 }
 pivot.set(s.x,s.y,s.z);
 radial.copy(viewpoint).sub(pivot);
 const weight=Math.min(1,Math.hypot(2*Math.sin(orbit.yaw/2),orbit.elevation)*2);
 const distance=radial.length(),yaw=Math.atan2(radial.x,radial.z)+orbit.yaw;
 const pitch=clamp(Math.atan2(radial.y,Math.hypot(radial.x,radial.z))+orbit.elevation,-.22,1.27);
 const dx=Math.sin(yaw),dz=Math.cos(yaw),span=distance*Math.cos(pitch);
 let rise=distance*Math.sin(pitch);
 for(let i=1;i<=8;i++){
  const k=i/8,x=s.x+dx*span*k,z=s.z+dz*span*k;
  const floor=Math.max(landscape.floor(x,z)+.65,solidFloor(x,z));
  rise=Math.max(rise,(floor-s.y)/k);
 }
 cam.position.set(s.x+dx*span,s.y+rise,s.z+dz*span);
 if(weight<1)cam.position.y+=(viewpoint.y-cam.position.y)*(1-weight);
 aim.copy(viewTarget).lerp(pivot,weight);
 cam.lookAt(aim);
}
function clearInput(){
 stopOrbit(true);
 keys.clear();stuntTaps.clear();flick=null;const a=stickID,b=boostID;stickID=boostID=null;sx=sy=0;knob.style.transform='';boostButton.classList.remove('on');
 pointerRelease(zone,a);pointerRelease(boostButton,b);
}
function readInput(){return {x:clamp(+held('right')-+held('left')+sx,-1,1),y:clamp(+held('up')-+held('down')+sy,-1,1),boost:held('boost')||boostID!==null};}
function useTouchControls(){if(!useTouch){useTouch=true;document.documentElement.classList.add('is-touch');}if(mode==='play')$('touch').hidden=false;}
function updateStick(e){
 const r=stick.getBoundingClientRect(),max=r.width*.37;
 let dx=e.clientX-r.x-r.width/2,dy=e.clientY-r.y-r.height/2;const l=Math.hypot(dx,dy);if(l>max){dx*=max/l;dy*=max/l;}
 knob.style.transform='translate('+dx+'px,'+dy+'px)';const axis=n=>Math.abs(n)<.1?0:(n-Math.sign(n)*.1)/.9;sx=axis(dx/max);sy=axis(-dy/max);
 if(Math.max(Math.abs(sx),Math.abs(sy))<.32)flick=null;
 const dir=Math.abs(sx)>Math.abs(sy)?(sx<-.71?'left':sx>.71?'right':null):(sy>.71?'up':sy<-.71?'down':null);
 if(dir&&!flick){flick=dir;considerStunt(dir,e.timeStamp,410);}

}
zone.addEventListener('pointerdown',e=>{
 if(mode!=='play'||stickID!==null)return;
 e.preventDefault();removeGameSelection();stickID=e.pointerId;pointerCapture(zone,e.pointerId);updateStick(e);
});
window.addEventListener('pointermove',e=>{
 if(e.pointerId===orbit.id){moveOrbit(e);return;}
 if(e.pointerId!==stickID)return;
 if(e.cancelable)e.preventDefault();updateStick(e);
},{passive:false,capture:true});
boostButton.addEventListener('pointerdown',e=>{
 if(mode!=='play'||boostID!==null)return;
 e.preventDefault();removeGameSelection();boostID=e.pointerId;pointerCapture(boostButton,e.pointerId);boostButton.classList.add('on');
});
function endControl(e){
 if(e.pointerId===orbit.id)stopOrbit(false);
 if(e.pointerId===stickID){stickID=null;sx=sy=0;flick=null;knob.style.transform='';}
 if(e.pointerId===boostID){boostID=null;boostButton.classList.remove('on');}
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,endControl,true);
// WebKit can start text selection/scroll from a TouchEvent even when pointer capture succeeds.
for(const type of ['touchstart','touchmove'])document.addEventListener(type,e=>{
 if(mode!=='play')return;
 const touches=Array.from(e.changedTouches||[]);
 if(!controlTarget(e.target)&&!touches.some(t=>controlTarget(t.target)||(stage.contains(t.target)&&!t.target.closest('button,a,input,select,dialog')))&&!(type==='touchmove'&&(stickID!==null||boostID!==null)))return;
 if(e.cancelable)e.preventDefault();removeGameSelection();
},{capture:true,passive:false});
for(const type of ['gesturestart','gesturechange','gestureend'])document.addEventListener(type,e=>{
 if(mode==='play'&&(stage.contains(e.target)||stickID!==null||boostID!==null)&&e.cancelable)e.preventDefault();
},{capture:true,passive:false});
for(const type of ['selectstart','contextmenu','dragstart'])document.addEventListener(type,e=>{
 if(mode==='play'&&gameTarget(e.target)&&e.cancelable)e.preventDefault();
},true);
document.addEventListener('selectionchange',()=>{if(mode==='play')removeGameSelection();});
stage.addEventListener('touchstart',useTouchControls,{passive:true});
addEventListener('keydown',e=>{
 if(e.code==='KeyP'||e.code==='Escape'){if(mode==='play'||mode==='pause'){e.preventDefault();if(!e.repeat)togglePause();}return;}
 if(mode==='play'&&(e.code==='KeyE'||e.code==='KeyC'||e.code==='KeyM')){e.preventDefault();if(!e.repeat)(e.code==='KeyE'?flightAction:e.code==='KeyM'?toggleSound:toggleView)();return;}
 if(mode==='play'&&keyGroup[e.code]){e.preventDefault();const d=keyGroup[e.code];if(!e.repeat&&!held(d)&&d!=='boost')considerStunt(d);keys.add(e.code);}
});
addEventListener('keyup',e=>{if(keyGroup[e.code]){keys.delete(e.code);if(mode==='play')e.preventDefault();}});
// A boost key still held at the finish must not press 「다시 도전」 when it is released.
let resultKeysAt=-Infinity,resultHeld=new Set();
function holdResultKeys(){resultKeysAt=performance.now();resultHeld=new Set(keys);}
for(const type of ['keydown','keyup'])addEventListener(type,e=>{
 if(mode!=='result'||(e.code!=='Space'&&e.code!=='Enter'))return;
 if(resultHeld.has(e.code)||performance.now()-resultKeysAt<600)e.preventDefault();
 if(type==='keyup')resultHeld.delete(e.code);
});
addEventListener('blur',clearInput);let viewportWidth=innerWidth;
addEventListener('resize',()=>{if(innerWidth!==viewportWidth){viewportWidth=innerWidth;clearInput();}lastW=0;});
addEventListener('orientationchange',clearInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();if(mode==='play')togglePause();}});
function toast(message,ms=2200){$('toast').textContent=message;$('toast').hidden=false;toastUntil=performance.now()+ms;}
function considerStunt(dir,at=performance.now(),window){
 if(mode!=='play'||introRemaining>0||planeState.phase!=='air'||planeState.stunt)return;
 if(!stuntTaps.hit(dir,at,window))return;
 if(S.start(planeState,dir,reservedFloor,solidFloor)){
  stuntCount++;toast((dir==='up'?'위로 한 바퀴!':dir==='left'?'왼쪽 롤!':'오른쪽 롤!')+(stuntCount>1?' 묘기 '+stuntCount+'회째예요':''),1100);
  Sound.tone(330,.24,{to:580,vol:.06});
 }else if(planeState.t>=(planeState.stuntReadyAt||0))toast('고도를 조금 더 확보한 뒤 시도하세요.',1350);
}
function syncSound(){const el=$('sound');el.textContent=Sound.muted?'소리 꺼짐':'소리 켜짐';el.setAttribute('aria-pressed',String(!Sound.muted));}
function toggleSound(){Sound.init();Sound.resume();Sound.setMuted(!Sound.muted);syncSound();}
function playEngine(music=false){Sound.init();Sound.resume();Sound.startEngine();if(music)Sound.startMusic();}
function togglePause(){
 if(mode!=='play'&&mode!=='pause')return;
 clearInput();lag=0;setMode(mode==='play'?'pause':'play');$('paused').hidden=mode!=='pause';$('touch').hidden=mode!=='play'||!useTouch;
 pauseButton.textContent=mode==='pause'?'계속하기':'일시정지';last=performance.now();
 if(mode==='pause')Sound.stopAll();else playEngine(true);
}
function toMenu(){
 soloRank?.reset();soloRound=null;
 clearInput();Sound.stopAll();smoke?.reset();race=null;setMode('title');lag=0;introRemaining=0;planeState=M.create();cameraReady=false;lastPhase='air';centerFovT=0;
 for(const id of ['hud','paused','race-hud','ring-direction','race-result','touch','flight-tools','toast','runway-marker'])$(id).hidden=true;
 $('intro').hidden=false;pauseButton.disabled=resetButton.disabled=true;pauseButton.textContent='일시정지';viewBtn.hidden=false;
}
function begin(which){
 if(mode!=='title'&&mode!=='result')return;
 landCount=stuntCount=0;
 lastChoice=which;setMode('play');clearInput();smoke?.reset();lastBoost=false;soundAt=0;cameraReady=false;planeState=M.create();lastPhase='air';lag=0;centerFovT=0;
 race=which==='start'?null:R.create(which==='duel'?1:which==='squad'?5:0);
 if(race)Object.assign(planeState,R.START);
 introRemaining=race?1.2:0;
 $('intro').hidden=true;$('race-result').hidden=true;$('hud').hidden=false;$('touch').hidden=!useTouch;
 $('flight-tools').hidden=!!race;$('race-hud').hidden=!race;pauseButton.disabled=resetButton.disabled=false;document.activeElement?.blur();
 playEngine(true);if(!race)Sound.clip('start',.4);
 soloRank?.reset();soloRound=which==='solo'?soloRank?.begin():null;
 hudAt=0;updateHUD(performance.now());toast(race?'금빛 링을 향해 날아가세요!':useTouch?'왼쪽 스틱으로 조종하고, 화면을 끌어 둘러보세요':'빈 화면을 끌어 주위를 둘러보세요',2000);
}
function launchResult(){
 holdResultKeys();setMode('result');clearInput();Sound.stopAll();$('touch').hidden=true;pauseButton.disabled=true;
 $('race-result').hidden=false;$('race-hud').hidden=true;$('ring-direction').hidden=true;$('toast').hidden=true;
 let recordNote='',newRecord=false;
 if(!race.rivals.length){
  try{
   const record3d=Number(localStorage.getItem(bestKey))||0;
   let recordClassic=0;
   try{const c=JSON.parse(localStorage.getItem('sts-best-v1')||'null'),v=Number(c&&c.score);if(Number.isSafeInteger(v)&&v>0)recordClassic=v;}catch{}
   // 「내 최고」 기준: 3D(sts-best-3d-rings-v1)와 클래식(sts-best-v1) 중 큰 값 하나.
   const record=Math.max(record3d,recordClassic);
   if(race.score>record3d&&race.score>0)localStorage.setItem(bestKey,String(race.score));
   if(race.score>record&&race.score>0){
    newRecord=true;recordNote=' — 신기록이에요!';
   }else if(record>race.score){
    recordNote=' — 최고까지 '+(record-race.score).toLocaleString()+'점!';
   }else if(record>0&&record===race.score){
    recordNote=' — 최고 기록과 같아요!';
   }
  }catch{}
 }
 const rows=R.ranking(race),place=rows.findIndex(q=>q.id===0)+1;
 $('race-title').textContent=race.rivals.length?place+'위 · 비행 경주 종료':race.done==='finish'?'비행 코스 완료!':'60초 비행 종료';
 $('race-summary').textContent='링 '+race.passed+'/13 · 정중앙 '+race.centers+'회 · 최고 콤보 ×'+race.best+' · '+race.score.toLocaleString()+'점'+(race.finish!==null?' · '+race.finish.toFixed(1)+'초':'')+recordNote;
 const list=$('race-standings');list.replaceChildren();list.hidden=!race.rivals.length;
 if(race.rivals.length)rows.forEach((r,i)=>{const item=document.createElement('li');item.textContent=(i+1)+'위 '+(r.id?'AI '+names[r.id]:'나')+' · '+r.passed+'/13'+(r.finish!==null?' · '+r.finish.toFixed(1)+'초':'');if(!r.id)item.className='player';list.append(item);});
 if(lastChoice==='solo')soloRank?.end(soloRound,race);
 Sound.clip(newRecord?'record':'end',.42);$('again').focus({preventScroll:true});
}
for(const choice of choices)$(choice).addEventListener('click',()=>begin(choice));
resetButton.addEventListener('click',toMenu);pauseButton.addEventListener('click',togglePause);$('resume').addEventListener('click',togglePause);$('reload').addEventListener('click',()=>location.reload());
$('again').addEventListener('click',()=>begin(lastChoice));$('race-menu').addEventListener('click',toMenu);
$('sound').addEventListener('click',toggleSound);syncSound();
function flightAction(){
 if(mode!=='play'||race)return;
 const old=planeState.phase;
 if(!M.flightAction(planeState,runway)){if(old==='air')toast('착륙장 쪽으로 조금 더 가까이 날아가세요.');return;}
 if(planeState.phase==='air')toast('착륙을 취소했어요. 자유 조종으로 돌아갑니다.');
 if(planeState.phase==='approach')toast('다운힐 착륙장으로 접근합니다. 착륙 전까지 취소할 수 있어요.');
 if(planeState.phase==='takeoff')toast('이륙합니다. 상승 후 조종이 돌아옵니다.');
 hudAt=0;updateHUD(performance.now());
}
function toggleView(){if(mode!=='play')return;wide=!wide;viewBtn.setAttribute('aria-pressed',String(wide));viewBtn.textContent=wide?'기본 시점':'넓게 보기';}
runwayBtn.addEventListener('click',flightAction);viewBtn.addEventListener('click',toggleView);
function fallback(){Sound.stopAll();setMode('error');clearInput();cancelAnimationFrame(frameID);$('intro').hidden=true;$('touch').hidden=true;$('paused').hidden=true;$('hud').hidden=true;$('fallback').hidden=false;$('flight-tools').hidden=true;pauseButton.disabled=resetButton.disabled=true;}
function mkPlane(tint){return SkyAircraft.model(T,tint);}
function makeRingViews(){
 const thin=new T.TorusGeometry(R.RADIUS,.18,6,48),solid=new T.TorusGeometry(R.RADIUS,.31,8,48),center=new T.TorusGeometry(R.CENTER,.061,5,28);
 const dim=new T.MeshBasicMaterial({color:0xe2e6e4,opacity:.37,transparent:true,depthWrite:false});
 const gold=new T.MeshBasicMaterial({color:0xffd668}),edge=new T.MeshBasicMaterial({color:0x845242});
 const inner=new T.MeshBasicMaterial({color:0xffeed1,opacity:.66,transparent:true,depthWrite:false});
 gateViews=R.RINGS.map(r=>{
  const root=new T.Group(),normal=new T.Mesh(thin,dim),active=new T.Group();active.add(new T.Mesh(solid,edge),new T.Mesh(thin,gold),new T.Mesh(center,inner));
  root.position.set(r.x,r.y,r.z);root.rotation.y=-r.heading;root.add(normal,active);root.visible=false;world.scene.add(root);return {root,normal,active};
 });
 rivalModel=liveries.map(color=>{const o=mkPlane(color);o.root.scale.setScalar(.91);o.root.visible=false;world.scene.add(o.root);return o;});
 ringProjection=new T.Vector3();
}
function stepVisualRace(dt){
 const live=mode==='play'||mode==='pause';
 for(let i=0;i<gateViews.length;i++){
  const o=gateViews[i],on=live&&race&&i===race.next;o.root.visible=!!(live&&race&&i>=race.next&&i<=race.next+2);
  o.active.visible=!!on;o.normal.visible=!on;
 }
 for(let i=0;i<rivalModel.length;i++){
  const view=rivalModel[i],r=live&&race?.rivals?.[i];
  view.root.visible=!!r&&(r.finish===null||R.TIME-race.clock-r.finish<3);
  if(!r)continue;
  view.root.position.set(r.x,r.y,r.z);view.root.rotation.y=-r.heading;view.tilt.rotation.set(r.pitch,0,-r.bank,'YXZ');view.prop.rotation.z+=dt*43;
 }
}
function nextRingMarker(cam){
 const el=$('ring-direction'),r=race&&R.RINGS[race.next];
 if(!r||mode!=='play'){el.hidden=true;return;}
 const s=planeState;ringProjection.set(r.x,r.y,r.z).project(cam);
 const angle=Math.atan2(r.x-s.x,s.z-r.z)-s.heading;
 const visible=Math.cos(angle)>.2&&ringProjection.z<1&&ringProjection.z>-1&&Math.abs(ringProjection.x)<.83&&Math.abs(ringProjection.y)<.72;
 el.hidden=visible;
 if(!visible){$('ring-arrow').style.transform='rotate('+angle+'rad)';$('ring-distance').textContent='다음 링 '+Math.max(1,Math.round(Math.hypot(r.x-s.x,r.z-s.z)))+' m';}
}
function speedLines(dt,zBoost){
 if(!fx)return;boostFx+=(zBoost-boostFx)*(1-Math.exp(-5*dt));
 const w=boostCanvas.width,h=boostCanvas.height;fx.clearRect(0,0,w,h);
 if(reduced||boostFx<.06||mode!=='play')return;
 fx.strokeStyle='rgba(255,250,235,'+(.37*boostFx)+')';fx.lineWidth=1.1;fx.beginPath();
 for(let i=0;i<21;i++){
  const a=i*2.399+Math.floor(planeState.t*14)*.7,ux=Math.cos(a),uy=Math.sin(a),r0=Math.min(w,h)*(.36+((i*37)%10)/40);
  const n=r0+Math.min(w,h)*.14*boostFx;fx.moveTo(w*.5+ux*r0,h*.49+uy*r0);fx.lineTo(w*.5+ux*n,h*.49+uy*n);
 }
 fx.stroke();
}
function reservedFloor(x,z){
 let y=landscape.floor(x,z);
 for(const f of landscape.city.buildings){const d=Math.max(Math.abs(x-f.x)-f.w*.5,Math.abs(z-f.z)-f.d*.5);if(d<14){const k=clamp((14-d)/12,0,1);y=Math.max(y,y+(landscape.floor(f.x,f.z)+f.h+2-y)*k*k*(3-2*k));}}
 for(const f of track.frontages){if(Math.abs(x-f.cx)<f.rx+1&&Math.abs(z-f.cz)<f.rz+1)y=Math.max(y,f.roof+2.5);}
 return y;
}
function markObstacle(x0,z0,x1,z1,y){
 if(!(y>0))return;
 const margin=4.25,entry={x0:x0-margin,z0:z0-margin,x1:x1+margin,z1:z1+margin,y:y+1.2};
 for(let ix=Math.floor(entry.x0/cell);ix<=Math.floor(entry.x1/cell);ix++){
  for(let iz=Math.floor(entry.z0/cell);iz<=Math.floor(entry.z1/cell);iz++){
   const k=ix+','+iz;if(!obstacles.has(k))obstacles.set(k,[]);obstacles.get(k).push(entry);
  }
 }
}
function solidFloor(x,z){
 const rows=obstacles.get(Math.floor(x/cell)+','+Math.floor(z/cell));let y=-Infinity;
 if(rows)for(const b of rows)if(x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1)y=Math.max(y,b.y);
 return y;
}
function prepFlightLandscape(){
 const ground=world.scene.children.find(o=>o.geometry?.type==='PlaneGeometry'&&o.geometry.parameters.width===250);
 if(ground){world.scene.remove(ground);ground.geometry.dispose();ground.material.dispose();}
 const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),sz=new T.Vector3();
 const bounds=new T.Box3(),treeGeos=[world.ball,world.cone],baseMemo=[-57.2,-42.9,-28.6,35.1,49.4];
 for(const o of world.scene.children){
  if(!o.isInstancedMesh)continue;
  o.geometry.computeBoundingBox();const isTree=treeGeos.includes(o.geometry);let changed=false;
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m);m.decompose(p,q,sz);
   const exterior=Math.abs(p.x)>51||p.z>68||p.z<-74;
   if(isTree&&exterior&&(!C.roadClear(p.x,p.z,Math.max(sz.x,sz.z)*.55)||C.inReserve(p.x,p.z))){
    m.makeScale(0,0,0);m.setPosition(p.x,p.y,p.z);o.setMatrixAt(i,m);changed=true;continue;
   }
   const oldFloor=landHeight(p.x,p.z),outsideY=C.height(landHeight,p.x,p.z),isOldBlock=Math.abs(p.x-65)<.34&&baseMemo.some(z=>Math.abs(z-p.z)<.25);
   if(isOldBlock){p.y=oldFloor+(p.y-oldFloor)*.31;sz.y*=.31;}
   if(exterior&&(isOldBlock||Math.abs(outsideY-oldFloor)>.055)){
    p.y+=outsideY-oldFloor;m.compose(p,q,sz);o.setMatrixAt(i,m);changed=true;
   }
   bounds.copy(o.geometry.boundingBox).applyMatrix4(m);
   if(bounds.max.y-outsideY>1.85&&(bounds.max.y-bounds.min.y>1.05)&&(bounds.max.x-bounds.min.x)>.7&&(bounds.max.z-bounds.min.z)>.7){
    markObstacle(bounds.min.x,bounds.min.z,bounds.max.x,bounds.max.z,bounds.max.y);
   }
  }
  if(changed){o.instanceMatrix.needsUpdate=true;o.boundingSphere=null;}
 }
 landscape=SkyLandscape.build(T,world,landHeight);
 for(const a of landscape.city.buildings){const y=landscape.floor(a.x,a.z)+a.h+1.8;
  markObstacle(a.x-a.w*.5-.4,a.z-a.d*.5-.4,a.x+a.w*.5+.4,a.z+a.d*.5+.4,y);
 }
 for(const f of landscape.city.trees){const r=f.r*1.08;markObstacle(f.x-r,f.z-r,f.x+r,f.z+r,landscape.floor(f.x,f.z)+f.h*1.17);}
 marker=new T.Vector3();
 const paper=document.createElement('canvas');paper.width=paper.height=64;const g=paper.getContext('2d'),fill=g.createRadialGradient(32,32,2,32,32,31);
 fill.addColorStop(0,'rgba(22,31,35,.48)');fill.addColorStop(.58,'rgba(22,31,35,.23)');fill.addColorStop(1,'rgba(22,31,35,0)');g.fillStyle=fill;g.fillRect(0,0,64,64);
 shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(paper),transparent:true,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;world.scene.add(shadow);
}
function setup(){
 if(!T||!window.SkyFree||!window.SkyLandscape){fallback();return;}
 track=new Track({...routes[1],weather:'맑음',night:false});
 const raceModels=routespec.map((spec,i)=>({visualShape:spec.shape,model:{shape:spec.shape},team:teams[i%teams.length]}));
 // Omit the old fragmentary perimeter roads in this preview only.
 QuarterWorld.prototype.outerRoads=function(){};
 world=QuarterWorld.create($('road'),track,raceModels);const canvas=world.renderer.domElement;
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();},{once:true});
 pixelRatio=Math.min(devicePixelRatio||1,useTouch?1.1:1.45);world.renderer.setPixelRatio(pixelRatio);
 world.camera.near=.2;world.camera.far=690;world.camera.fov=52;
 prepFlightLandscape();
 plane=mkPlane();world.scene.add(plane.root);makeRingViews();smoke=SkySmoke.create(T,world.scene);
 radial=new T.Vector3();aim=new T.Vector3();pivot=new T.Vector3();
 viewpoint=new T.Vector3();viewTarget=new T.Vector3();wantCam=new T.Vector3();wantLook=new T.Vector3();
 groundCars=routespec.map((spec,i)=>({...spec,car:world.cars[i],distance:spec.u*track.length}));
 // Airport and flight HUD use the flight camera, not STR's ground camera.
 landmarks=track.frontages.map(f=>({x:f.cx,z:f.cz,label:f.name==='체육관'?'이루어짐 체육관':f.name}));
 landmarks.push(...track.gates.map(g=>({x:g.x,z:g.z,label:g.name==='후문'?'후문 붉은 벽돌길':g.name})));
 landmarks.push({x:runway.x,z:runway.z,label:'다운힐 착륙장'});
 $('rank-count').textContent=groundCars.length;setMode('title');
 size(true);render(0);world.renderer.compile(world.scene,world.camera);
 for(const choice of choices)$(choice).disabled=false;
 window.__flightReview={snapshot:()=>({mode,plane:{...planeState,plan:undefined},smoke:smoke.snapshot(),region:{roadCount:C.ROADS.length,blocks:landscape.city.buildings.length,trees:landscape.city.trees.length,locals:landscape.locals.count},positionChecked:planeState.y>=solidFloor(planeState.x,planeState.z),view:wide?'wide':'follow',match:race?{clock:race.clock,passed:race.passed,next:race.next,count:race.rivals.length,rivals:race.rivals.map(r=>r.d),done:race.done}:null,engine:!!Sound.engine,calls:world.renderer.info.render.calls,input:readInput(),pixelRatio,frames:result.totalFrames,scene:world.scene.children.length,cars:groundCars.map(o=>({d:o.distance,x:o.car.root.position.x,z:o.car.root.position.z,gap:Math.hypot(o.car.root.position.x-track.at(o.distance).x,o.car.root.position.z-track.at(o.distance).z)})),landmarks:landmarks.map(({label})=>label),webgl:!world.renderer.getContext().isContextLost()})};
 frameID=requestAnimationFrame(frame);
}
function size(force){
 const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h||!force&&w===lastW&&h===lastH)return;
 lastW=w;lastH=h;boostCanvas.width=Math.min(960,w);boostCanvas.height=Math.round(boostCanvas.width*h/w);world.renderer.setSize(w,h,false);world.camera.aspect=w/h;world.camera.updateProjectionMatrix();
}
function poseCars(dt){
 trafficTime+=dt;
 // Keep four moving STR models on the STR line; rates and offsets are deterministic.
 for(let i=0;i<groundCars.length;i++){
  const o=groundCars[i];o.distance+=o.pace*(1+.085*Math.sin(trafficTime*.54+i*1.31))*dt;
  const p=track.at(o.distance),forwardYaw=Math.atan2(p.tx,p.tz),nose=track.at(o.distance+2),a=Math.atan2(nose.tx,nose.tz)-forwardYaw;
  const lateral=o.lane+.36*Math.sin(trafficTime*.58+i*1.7);
  o.car.root.position.set(p.x+p.tz*lateral,p.h+.032,p.z-p.tx*lateral);
  o.car.root.rotation.set(-Math.atan(p.grade),forwardYaw,0,'YXZ');
  o.car.wheels.forEach(w=>w.rotation.y=clamp(-Math.atan2(Math.sin(a),Math.cos(a)),-.42,.42));
 }
}
function render(dt){
 size(false);const s=planeState, fwdx=Math.sin(s.heading),fwdz=-Math.cos(s.heading);
 plane.root.position.set(s.x,s.y,s.z);
 plane.root.rotation.y=-s.heading;plane.tilt.rotation.set(s.pitch+s.fxPitch,0,-s.bank-s.fxRoll,'YXZ');
 plane.prop.rotation.z+=dt*(s.boosting?57:s.phase==='parked'?3:19+s.speed*.52);
 const zBoost=clamp((s.speed-M.BASE)/(M.FAST-M.BASE),0,1);
 stepVisualRace(dt);speedLines(dt,zBoost);smoke.update(dt,plane,s,mode==='play'&&s.boosting&&!reduced,world.renderer.domElement.height*.82);plane.disk.material.opacity=s.phase==='parked'?.05:.19+zBoost*.10;
 const near=['rollout','parked','takeoff'].includes(s.phase),back=(lastW<lastH?21:17)+(wide?10:0),bank=s.bank;
 const backDist=back+zBoost*3.4;
 wantCam.set(s.x-fwdx*backDist+fwdz*bank*3.4,s.y+(near?4.6:7.8)+(wide?8:0)+zBoost*1.6,s.z-fwdz*backDist-fwdx*bank*3.4);
 wantCam.y=Math.max(wantCam.y,reservedFloor(wantCam.x,wantCam.z)+(near?3.6:8.8));
 const farLook=wide?27:21;wantLook.set(s.x+fwdx*farLook,s.y-(near?1.2:wide?2.4:5.6)+s.pitch*12,s.z+fwdz*farLook);
 const shadowY=landscape.floor(s.x,s.z),clearance=s.y-shadowY;
 shadow.visible=clearance<23;shadow.position.set(s.x,shadowY+.045,s.z);
 shadow.scale.set(7+clearance*.42,4+clearance*.3,1);shadow.material.opacity=clamp(1-clearance/27,.07,.9);
 if(!cameraReady){viewpoint.copy(wantCam);viewTarget.copy(wantLook);cameraReady=true;}
 else{viewpoint.lerp(wantCam,1-Math.exp(-dt*5.7));viewTarget.lerp(wantLook,1-Math.exp(-dt*6.5));}
 const cam=world.camera;cam.position.copy(viewpoint);cam.lookAt(viewTarget);orbitCamera(cam,s);if(!reduced)cam.rotateZ(-s.bank*.26);
 let centerFovAdd=0;
 if(mode==='play'&&centerFovT>0){
  centerFovT=Math.max(0,centerFovT-dt);
  const k=centerFovT>.22?1:centerFovT/.22; // 앞 60ms 유지(1.0), 뒤 220ms 선형 복귀(1→0)
  centerFovAdd=4*k;
 }
 const fov=2*Math.atan(Math.tan((wide?60:51)*Math.PI/360)*(1+.20*boostFx))*180/Math.PI+centerFovAdd;
 cam.updateMatrixWorld();nextRingMarker(cam);if(Math.abs(cam.fov-fov)>.08){cam.fov=fov;cam.updateProjectionMatrix();}
 const nav=$('runway-marker');
 if(mode==='play'&&!race&&s.phase!=='parked'){
  marker.set(runway.x,runway.y+1.6,runway.z);cam.updateMatrixWorld();marker.project(cam);
  const visible=marker.z>=-1&&marker.z<1&&Math.abs(marker.x)<.78&&Math.abs(marker.y)<.67&&Math.hypot(runway.x-s.x,runway.z-s.z)<245;
  nav.hidden=!visible;
  if(visible){nav.style.left=(50+50*marker.x)+'%';nav.style.top=(50-50*marker.y)+'%';}
 }else nav.hidden=true;
 $('boost-vignette').style.opacity=mode==='play'?String(Math.max(0,zBoost-.32)*.83):'0';
 world.renderer.render(world.scene,cam);
}
function updateHUD(now){
 if(now<hudAt)return;hudAt=now+100;
 const s=planeState;$('speed').textContent=Math.round(s.speed*3.6);$('alt').textContent=Math.max(0,Math.round(s.y-landscape.floor(s.x,s.z)-(s.phase==='parked'||s.phase==='rollout'?M.WHEEL_HEIGHT:0)));$('boost-meter').value=s.boost;
 const n=landmarks.reduce((a,b)=>Math.hypot(s.x-a.x,s.z-a.z)<=Math.hypot(s.x-b.x,s.z-b.z)?a:b);
 $('landmark').textContent=Math.hypot(s.x-n.x,s.z-n.z)<64?n.label:s.z<-140?'외곽 능선':'서광 하늘마을';
 if(race){
  $('race-clock').textContent=Math.ceil(race.clock)+'초';$('race-gates').textContent=race.passed+' / 13';$('race-score').textContent=race.score+'점';$('race-stage').textContent=R.STAGES[R.RINGS[race.next]?.stage??3];
  $('race-combo').hidden=!race.combo;$('race-combo').textContent='콤보 ×'+race.combo;const rank=$('race-rank');rank.hidden=!race.rivals.length;
  if(race.rivals.length)rank.textContent=(R.ranking(race).findIndex(o=>o.id===0)+1)+'위 / '+(race.rivals.length+1);
 }
 const distance=Math.hypot(s.x-runway.x,s.z-runway.z),angle=Math.atan2(runway.x-s.x,s.z-runway.z)-s.heading;
 $('runway-distance').textContent=s.phase==='parked'?'정지':Math.round(distance)+' m';
 $('runway-arrow').style.transform='rotate('+angle+'rad)';
 const guided=s.phase==='approach'||s.phase==='final';
 const label=s.phase==='parked'?'이륙':s.phase==='takeoff'?'이륙 중':s.phase==='rollout'?'활주 중':guided?'착륙 취소':'착륙 요청';
 if(runwayBtn.textContent!==label)runwayBtn.textContent=label;runwayBtn.disabled=s.phase==='takeoff'||s.phase==='rollout';
 if(s.phase!==lastPhase){if(s.phase==='parked'){landCount++;toast('착륙 완료! '+(landCount>=5?'서광 착륙왕 등극!':landCount>=3?'이번 비행 '+landCount+'번째 착륙! 착륙왕에 가까워요!':landCount>1?'이번 비행 '+landCount+'번째 착륙이에요.':'이륙 버튼으로 다시 뜰 수 있어요.'))}if(lastPhase==='takeoff'&&s.phase==='air')toast('이륙 완료. 자유비행으로 돌아갑니다.');lastPhase=s.phase;}

 if(now>=toastUntil)$('toast').hidden=true;
}
function frame(now){
 if(mode==='error')return;
 const frameMs=last?now-last:16.7,dt=clamp(frameMs/1000,0,.05);last=now;
 if(mode!=='pause'){
  if(mode==='play'){
   lag=Math.min(lag+dt,STEP*5);let lifted=false;
   while(lag>=STEP&&mode==='play'){
    const input=readInput(),s=planeState,old={x:s.x,y:s.y,z:s.z};
    const intro=introRemaining>0;
    M.step(s,intro?{}:input,STEP,reservedFloor,solidFloor);if(s.stuntEvent==='clearance')toast('지형에 가까워 묘기를 중단했어요.',1000);s.stuntEvent='';lifted=lifted||s.lifted;lag-=STEP;
    if(intro){
     introRemaining=Math.max(0,introRemaining-STEP);
     if(!introRemaining){toast('조작 시작 · 금빛 링을 통과하세요!');Sound.clip('start',.4)||Sound.tone(660,.18,{to:990});Sound.startMusic();}
    }else if(race){
     const nextBeforeTick=race.next;
     for(const e of R.tick(race,old,s,STEP,s.pushed)){
      if(soloRound)soloRank.capture(soloRound.events,e,nextBeforeTick);
      if(e.type==='gate'){
       const r=R.RINGS[e.index];toast(e.center?'정중앙! 멋져요'+(e.combo>1?' · 콤보 ×'+e.combo:''):'링 통과 · '+R.STAGES[r.stage],930);
       if(e.center){if(!reduced)centerFovT=.28;Sound.clip('perfect',.35)||Sound.tone(1046,.25,{vol:.1});}
       else {Sound.tone(784,.16,{vol:.09});Sound.tone(1175,.22,{vol:.07,at:.08});}
      }else if(e.type==='miss'){toast(race.rivals.length||race.next===12?'아깝다! 방향을 돌려 다시 통과해 보세요.':'괜찮아요, 다음 링으로 가요!',1300);Sound.tone(330,.25,{type:'triangle',vol:.07,to:250});}
      else if(e.type==='end')launchResult();
     }
    }
   }
   if(mode==='play'&&now>=soundAt){soundAt=now+80;Sound.updateEngine(planeState.phase==='parked'?3:planeState.speed);}
   if(mode==='play'&&planeState.boosting&&!lastBoost)Sound.noise(.24,.046);lastBoost=planeState.boosting;
   if(lifted&&!avoid&&now>=toastUntil)toast('지형과 건물을 피해 고도를 맞췄어요.');avoid=lifted;
   if(mode==='play')updateHUD(now);
  }
  poseCars(dt);if(result.totalFrames%3===0)landscape.locals.update(trafficTime);render(dt);
  if(frameMs>=34)slowFor+=dt;else slowFor=Math.max(0,slowFor-dt*.45);
  if(slowFor>.55&&pixelRatio>.75&&slowGates<4){pixelRatio=Math.max(.75,pixelRatio-.12);world.renderer.setPixelRatio(pixelRatio);lastW=0;slowFor=0;slowGates++;}
  result.minFrame=Math.min(result.minFrame,frameMs);result.totalFrames++;
 }
 frameID=requestAnimationFrame(frame);
}
requestAnimationFrame(()=>{try{setup();}catch(error){console.error(error);fallback();}});
})();
