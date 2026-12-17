import {clamp,TAU} from './physics.mjs';
import {CONE_TRAVEL,GUIDE_RADIUS} from './monthly-rules.mjs';
import {makeCream,NOZZLE_Y,NOZZLE_RADIUS,TRAY_Y,lowering,extraLowering,stackY} from './cream.mjs?v=no-height-cap1';

const T=globalThis.THREE;
export const scene=document.getElementById('stage');
let renderer,world,camera,ground,wall,keyLight,lastExtension=0,carrier,cone,cream,creamBed,creamCore,ring,guide,landing,lever,leftHand,rightHand,missStream,lastKey='';
const drops=[];
let lastMiss=0,lastClock=0;
export let available=false;
const unavailable=document.getElementById('webglError');
function status(message){
 available=!message;
 unavailable.hidden=available;
 if(message)unavailable.textContent=message;
 scene.style.visibility=available?'':'hidden';
 document.getElementById('pad').disabled=!available;
}
if(T){
 try{
  renderer=new T.WebGLRenderer({canvas:scene,antialias:true,alpha:false,powerPreference:'default'});
  initialize();
  scene.addEventListener('webglcontextlost',event=>{
   event.preventDefault();
   status('3D 그래픽 연결이 끊겼어요. 잠시 기다리거나 페이지를 새로고침해 주세요.');
  });
  scene.addEventListener('webglcontextrestored',()=>{
   status('');
   scene.dispatchEvent(new Event('stage-restored'));
  });
  status('');
 }catch(error){
  console.error('3D stage initialization failed',error);
  status('이 브라우저에서는 WebGL 3D 화면을 열 수 없어요. WebGL이 지원되는 브라우저에서 다시 열어 주세요.');
 }
}else{
 status('3D 엔진 파일을 불러오지 못했어요. 검수판의 파일 경로를 확인해 주세요.');
}

function initialize(){
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.17;
 world=new T.Scene();
 world.background=new T.Color(0xe9dfc8);
 world.environment=studioEnvironment();
 camera=new T.PerspectiveCamera(37,1,.1,80);
 camera.position.set(0,6.65,12.7);
 camera.lookAt(0,.30,0);
 world.add(new T.HemisphereLight(0xfff5e4,0xc8a889,1.6));
 for(const [color,intensity,x,y,z] of [
  [0xfff1df,2.2,-3,8,4],[0xffe1ad,1.3,3,5,-5],[0xd7f0ef,.85,4,1,4]
 ]){
  const light=new T.DirectionalLight(color,intensity);
  light.position.set(x,y,z);
  if(x<0){
   keyLight=light;
   light.castShadow=true;
   light.shadow.mapSize.set(1024,1024);
   Object.assign(light.shadow.camera,{left:-4.4,right:4.4,top:5,bottom:-5,near:.1,far:18});
   light.shadow.camera.updateProjectionMatrix();
   light.shadow.normalBias=.018;
  }
  world.add(light);
 }
 wall=tileWall();world.add(wall);
 ground=new T.Group();world.add(ground);
 const floor=new T.Mesh(new T.PlaneGeometry(200,200),mat(0xd8b68d,.87));
 floor.rotation.x=-Math.PI/2;
 floor.position.y=TRAY_Y-.20;
 floor.receiveShadow=true;
 ground.add(floor);
 const plate=new T.Mesh(new T.CylinderGeometry(2.56,2.62,.14,96),mat(0x9cbaa8,.57));
 plate.position.y=TRAY_Y-.10;
 plate.name='fixed-tray';ground.add(plate);
 const inset=new T.Mesh(new T.CylinderGeometry(2.43,2.43,.035,96),mat(0xc0d5be,.78));
 inset.position.y=TRAY_Y-.018;
 inset.receiveShadow=true;
 ground.add(inset);
 ring=new T.Mesh(new T.TorusGeometry(2.05,.024,8,96),mat(0x397260,.56));
 ring.rotation.x=Math.PI/2;
 ring.position.y=TRAY_Y+.012;
 ground.add(ring);
 const shadow=contactShadow();
 cone=waffleCone();
 shadow.position.y=TRAY_Y+.016;
 ground.add(shadow);
 const nozzle=steelNozzle();
 cone.traverse(object=>{
  if(object.isMesh&&object!==shadow)object.castShadow=true;
 });
 carrier=new T.Group();carrier.name='cone-carrier';
 cone.name='waffle-cone';nozzle.name='fixed-nozzle';
 carrier.add(cone);world.add(carrier,nozzle);
 buildStation(nozzle);
 guide=new T.Mesh(new T.TorusGeometry(GUIDE_RADIUS,.021,8,84),
  new T.MeshBasicMaterial({color:0x349c87,transparent:true,opacity:.74,depthTest:false,depthWrite:false}));
 guide.name='opening-guide';guide.renderOrder=4;
 guide.rotation.x=Math.PI/2;
 guide.position.y=.028;
 landing=new T.Mesh(new T.SphereGeometry(.065,12,8),new T.MeshBasicMaterial({color:0xffe990,depthTest:false,depthWrite:false}));
 landing.renderOrder=5;
 cone.add(guide,landing);
 buildSpill();
 cream=makeCream(T);
 cream.mesh.castShadow=true;
 cream.mesh.receiveShadow=true;
 cream.mesh.name='cream-ribbon';carrier.add(cream.mesh);
 // The first serving fills the mouth as a shallow base; the measured ribbon
 // still follows the player's exact path on top of it.
 const profile=[[0,-.44],[.48,-.42],[.72,-.32],[.91,-.14],
  [1.015,-.012],[1.018,.056],[.98,.115],[.88,.158],
  [.66,.190],[.37,.224],[0,.235]];
 creamBed=new T.Mesh(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64),cream.mesh.material);
 creamBed.name='cream-bed';creamBed.visible=false;creamBed.receiveShadow=true;
 carrier.add(creamBed);
 const coreProfile=[[0,0],[.58,0],[.60,.12],[.585,.45],[.555,.76],
  [.53,.91],[.48,.95],[.34,.982],[.16,.996],[0,1]];
 creamCore=new T.Mesh(new T.LatheGeometry(coreProfile.map(([r,y])=>new T.Vector2(r,y)),48),cream.mesh.material);
 creamCore.name='cream-core';creamCore.visible=false;creamCore.receiveShadow=true;
 carrier.add(creamCore);
}

function buildStation(nozzle){
 const steel=mat(0xadb8b9,.36,.78), dark=mat(0x232c2a,.61);
 const panel=new T.Mesh(new T.BoxGeometry(3.75,1.09,.42),steel);
 panel.name='fixed-machine';
 panel.position.set(0,5.22,-.83);
 world.add(panel);
 const gauge=new T.Mesh(new T.BoxGeometry(.74,.27,.055),dark);
 gauge.position.set(.92,5.48,-.593);
 world.add(gauge);
 lever=new T.Group();
 lever.name='feed-lever';
 lever.position.set(-.60,.68,.12);
 const arm=new T.Mesh(new T.CylinderGeometry(.061,.073,.61,12),steel);
 arm.rotation.x=Math.PI/2;
 arm.position.z=.28;
 const grip=new T.Mesh(new T.CapsuleGeometry(.143,.30,4,10),dark);
 grip.rotation.z=Math.PI/2;
 grip.position.set(-.11,0,.61);
 lever.add(arm,grip);
 nozzle.add(lever);
 leftHand=hand();leftHand.name='lever-hand';
 rightHand=grippingHand();rightHand.name='cone-hand';
 leftHand.scale.setScalar(1.30);rightHand.scale.setScalar(1.42);
 rightHand.rotation.set(.14,-.06,-.23);
 world.add(leftHand);carrier.add(rightHand);
 const grate=new T.Mesh(new T.BoxGeometry(4.25,.07,1.16),dark);
 grate.position.set(0,TRAY_Y+.020,-1.69);
 ground.add(grate);
 const bars=new T.InstancedMesh(new T.BoxGeometry(.065,.035,1.07),steel,19);
 const matrix=new T.Matrix4();
 for(let i=0;i<19;i++)bars.setMatrixAt(i,matrix.makeTranslation((i-9)*.217,TRAY_Y+.067,-1.69));
 ground.add(bars);
}
function hand(){
 const group=new T.Group(),skin=mat(0xc88967,.74),sleeve=mat(0x557c69,.86);
 const palm=new T.Mesh(new T.SphereGeometry(1,12,8),skin);
 palm.scale.set(.30,.145,.23);
 group.add(palm);
 for(let i=0;i<4;i++){
  const finger=new T.Mesh(new T.CapsuleGeometry(.056,.16-i*.015,3,8),skin);
  finger.rotation.z=Math.PI/2;
  finger.position.set(-.25,-.017,(i-1.5)*.103);
  group.add(finger);
 }
 const thumb=new T.Mesh(new T.CapsuleGeometry(.065,.16,3,8),skin);
 thumb.rotation.z=1;
 thumb.position.set(-.08,.05,.24);
 const cuff=new T.Mesh(new T.CapsuleGeometry(.16,.55,4,10),sleeve);
 cuff.rotation.z=Math.PI/2;
 cuff.position.x=.51;
 group.add(thumb,cuff);
 return group;
}
function grippingHand(){
 const group=new T.Group(),skin=mat(0xc88967,.74),sleeve=mat(0x557c69,.86);
 const ellipsoid=(x,y,z,w,h,d,material=skin)=>{
  const mesh=new T.Mesh(new T.SphereGeometry(1,14,10),material);
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);group.add(mesh);
  return mesh;
 };
 ellipsoid(.29,-.02,.17,.60,.24,.27);
 const cuff=ellipsoid(.91,-.11,.08,.44,.24,.24,sleeve);
 cuff.rotation.z=-.14;
 for(let i=0;i<4;i++){
  const y=.16-i*.106;
  const finger=ellipsoid(-.17-i*.035,y,.32,.36-i*.032,.060,.088);
  finger.rotation.z=.11;
  ellipsoid(-.46-i*.015,y+.024,.235,.077,.055,.10).rotation.y=-.34;
 }
 const thumb=ellipsoid(-.01,.25,-.04,.23,.095,.10);
 thumb.rotation.z=-.46;
 return group;
}
function buildSpill(){
 const material=mat(0xffedcf,.41),geometry=new T.SphereGeometry(1,10,7);
 missStream=new T.Mesh(new T.CylinderGeometry(.15,.077,3.9,12),material);
 missStream.name='miss-stream';
 missStream.position.y=NOZZLE_Y-1.95;
 missStream.visible=false;
 world.add(missStream);
 for(let i=0;i<24;i++){
  const mesh=new T.Mesh(geometry,material);
  mesh.name='spill-drop';mesh.visible=false;world.add(mesh);
  drops.push({mesh,age:2});
 }
}
function updateSpill(s){
 const time=(s.inputTicks+s.settled)/60+s.fall;
 if(s.inputTicks<lastClock||s.inputTicks===0||s.state==='short'){
  lastMiss=0;for(const drop of drops)drop.age=2;
 }
 const delta=Math.max(0,time-(updateSpill.time??time));
 updateSpill.time=time;lastClock=s.inputTicks;
 missStream.visible=!!s.flowing&&!s.hit;
 missStream.scale.x=missStream.scale.z=clamp(s.flow,.45,1.5);
 if(s.state!=='short'&&s.missSerial>lastMiss&&Math.floor(s.missSerial/3)>Math.floor(lastMiss/3)){
  const index=Math.floor(s.missSerial/3),drop=drops[index%drops.length];
  drop.age=0;drop.angle=index*2.39996;
 }
 lastMiss=s.missSerial;
 for(const drop of drops){
  drop.age+=delta;
  const a=drop.age, tray=TRAY_Y-lastExtension, impact=.74*Math.sqrt((.35-tray)/(.35-TRAY_Y));
  drop.mesh.visible=a<1.65;
  if(!drop.mesh.visible)continue;
  const scatter=Math.max(0,a-impact);
  drop.mesh.position.set(Math.cos(drop.angle)*scatter*.7,
   a<impact?.35-(.35-tray)*(a/impact)**2:tray+Math.max(0,2.35*scatter-10*scatter**2),
   Math.sin(drop.angle)*scatter*.7);
  drop.mesh.scale.set(.093+scatter*.10,a<impact?.145:.046,.093+scatter*.10);
 }
}

function tileWall(){
 const side=64,data=new Uint8Array(side*side*4);
 for(let y=0;y<side;y++)for(let x=0;x<side;x++){
  const seam=Math.min(x,y,side-1-x,side-1-y);
  const tone=seam<1?[185,194,174]:seam<3?[218,223,197]:[229,231,207];
  data.set([...tone,255],(y*side+x)*4);
 }
 const map=new T.DataTexture(data,side,side);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.repeat.set(36.667,13.333);
 map.colorSpace=T.SRGBColorSpace;
 map.magFilter=T.LinearFilter;
 map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;
 map.needsUpdate=true;
 const wall=new T.Mesh(new T.PlaneGeometry(44,16),new T.MeshStandardMaterial({map,roughness:.92}));
 wall.position.set(0,5.35,-5.5);
 return wall;
}

function mat(color,roughness=.46,metalness=0){
 return new T.MeshStandardMaterial({color,roughness,metalness});
}

function studioEnvironment(){
 const width=128,height=64,data=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const softbox=(x>11&&x<34&&y>14&&y<47)||(x>72&&x<79&&y>12&&y<49);
  const fill=(x>91&&x<113&&y>18&&y<38);
  const l=softbox?255:fill?171:y<32?104:56;
  const o=(y*width+x)*4;
  data.set([l,Math.round(l*.98),Math.round(l*.94),255],o);
 }
 const texture=new T.DataTexture(data,width,height);
 texture.mapping=T.EquirectangularReflectionMapping;
 texture.colorSpace=T.SRGBColorSpace;
 texture.needsUpdate=true;
 return texture;
}

function contactShadow(){
 const width=48,data=new Uint8Array(width*width*4);
 for(let y=0;y<width;y++)for(let x=0;x<width;x++){
  const r=Math.hypot(x/(width-1)-.5,y/(width-1)-.5)*2;
  data.set([47,52,35,Math.round(102*clamp(1-r)**1.8)],(y*width+x)*4);
 }
 const map=new T.DataTexture(data,width,width);
 map.needsUpdate=true;
 const mesh=new T.Mesh(new T.PlaneGeometry(2.4,2.4),new T.MeshBasicMaterial({
  map,transparent:true,depthWrite:false
 }));
 mesh.rotation.x=-Math.PI/2;
 return mesh;
}

function waffleCone(){
 const group=new T.Group(), sectors=154, rows=82;
 const verts=[],colors=[],triangles=[];
 const baked=new T.Color(),dark=new T.Color(0x9b471f),gold=new T.Color(0xe7a456);
 for(let row=0;row<=rows;row++){
  const h=row/rows;
  for(let j=0;j<sectors;j++){
   const a=j/sectors*TAU;
   const grid=(phase)=>((1+Math.cos(phase))/2)**8;
   const ridge=Math.max(grid(11*a+h*43),grid(11*a-h*43));
   const r=.047+h*1.025+ridge*.046*Math.min(1,h*9);
   verts.push(r*Math.cos(a),-2.42+2.42*h,r*Math.sin(a));
   baked.copy(dark).lerp(gold,.36+.62*ridge);
   colors.push(baked.r,baked.g,baked.b);
   if(row===rows)continue;
   const i=row*sectors+j,b=row*sectors+(j+1)%sectors;
   triangles.push(i,i+sectors,b,b,i+sectors,b+sectors);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(triangles);
 g.computeVertexNormals();
 group.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.83})));
 const rim=new T.Mesh(new T.TorusGeometry(1.068,.057,12,96),mat(0xc38145,.82));
 rim.rotation.x=Math.PI/2;
 group.add(rim);
 const inner=new T.LatheGeometry([
  new T.Vector2(0,-.55),new T.Vector2(.32,-.53),new T.Vector2(.59,-.44),
  new T.Vector2(.84,-.25),new T.Vector2(1.066,0)
 ],96);
 const interiorColors=[],surface=inner.getAttribute('position');
 const bottom=new T.Color(0x552916),edge=new T.Color(0xbd773f);
 for(let i=0;i<surface.count;i++){
  baked.copy(bottom).lerp(edge,clamp((surface.getY(i)+.55)/.55));
  interiorColors.push(baked.r,baked.g,baked.b);
 }
 inner.setAttribute('color',new T.Float32BufferAttribute(interiorColors,3));
 const inside=new T.Mesh(inner,new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.BackSide}));
 group.add(inside);
 return group;
}

function steelNozzle(){
 const group=new T.Group(),steel=mat(0xcad4d5,.243,.91);
 const collar=new T.Mesh(new T.LatheGeometry([
  [.20,.06],[.29,.15],[.43,.46],[.44,.51],[.52,.52],[.54,.56],
  [.54,.66],[.51,.70],[.45,.71],[.45,1.05],[.39,1.12],[0,1.12]
 ].map(([r,y])=>new T.Vector2(r,y)),96),steel);
 group.add(collar);
 const profile=new T.Shape(),hole=new T.Path(), facets=72;
 for(let i=0;i<=facets;i++){
  const a=TAU*i/facets,r=NOZZLE_RADIUS*(1.06+.195*Math.cos(6*a));
  const op=i?'lineTo':'moveTo';
  profile[op](.263*Math.cos(a),.263*Math.sin(a));
  hole[op](r*Math.cos(a),r*Math.sin(a));
 }
 profile.holes.push(hole);
 const lip=new T.Mesh(new T.ExtrudeGeometry(profile,{
  depth:.09,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:2
 }),steel);
 lip.rotation.x=-Math.PI/2;
 group.add(lip);
 const recess=new T.Mesh(new T.CylinderGeometry(.246,.246,.016,64),mat(0x292725,.93));
 recess.position.y=.071;
 group.add(recess);
 const housing=new T.Mesh(new T.BoxGeometry(1.98,.55,1.2),steel);
 housing.position.y=1.21;
 group.add(housing);
 group.position.y=NOZZLE_Y;
 return group;
}

export function size(){
 if(!available)return;
 lastKey='';
 const {width,height}=scene.getBoundingClientRect();
 if(!width||!height)return;
 const top=Math.min(136,height*.33),bottom=Math.min(40,height*.10);
 const sceneFraction=(height-top-bottom)/height;
 camera.aspect=width/height;
 camera.fov=2*Math.atan(Math.tan(37*Math.PI/360)/sceneFraction)*180/Math.PI;
 camera.updateProjectionMatrix();
 // Reserve vertical space for the score and idle caption without moving the camera.
 camera.projectionMatrix.elements[9]=(top-bottom)/height;
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
 renderer.setSize(width,height,false);
}

export function rendering(s,force=false){
 if(!available)return;
 // 화면에 영향을 주는 값이 그대로면 지오메트리 재생성과 렌더를 건어뜨린다.
 // (idle·균형 확인·결과 화면에서 매 프레임 480링 재생성하던 부하 제거)
 const key=[s.state,s.tall,s.x,s.y,s.sx,s.sy,s.flow,s.hit,s.raw,s.load,s.lever,s.fall,
  s.samples.length,s.samples.at(-1)?.h,s.inputTicks,s.settled,s.missSerial,s.guideVisible,
  s.sign,s.landingX,s.landingZ].join('|');
 if(!force&&key===lastKey)return;
 lastKey=key;
 const extension=extraLowering(s.tall);
 if(Math.abs(extension-lastExtension)>.0001){
  lastExtension=extension;
  ground.position.y=-extension;
  // Lengthen the tiled backdrop downward without moving its top or stretching the tiles.
  wall.scale.y=1+extension/16;wall.position.y=5.35-extension/2;
  wall.material.map.repeat.y=13.333*wall.scale.y;
  // Keep the nozzle and the receding cone in frame; preserve the original view at ordinary heights.
  camera.position.set(0,6.65-extension*.28,12.7+extension*1.55);
  camera.lookAt(0,.30-extension*.48,0);
  Object.assign(keyLight.shadow.camera,{bottom:-5-extension,far:18+2*extension});
  keyLight.shadow.camera.updateProjectionMatrix();
 }
 carrier.position.set(s.x*CONE_TRAVEL,-lowering(s.tall),s.y*CONE_TRAVEL);
 guide.visible=!!s.guideVisible;
 landing.visible=guide.visible;
 landing.position.set(s.landingX||0,.045,s.landingZ||0);
 landing.material.color.set(s.flowing&&!s.hit?0xd76342:0xffe990);
 lever.rotation.x=(s.lever||0)*.79;
 leftHand.visible=s.state==='pour'&&s.lever>0;
 leftHand.rotation.set(.08,.23,Math.PI+.20);
 leftHand.position.set(-.87-1.75*(1-(s.lever||0)),NOZZLE_Y+1.24-.97*(s.lever||0),.73);
 rightHand.visible=s.state==='idle'||s.state==='pour'||s.state==='settle';
 rightHand.position.set(.61,-1.18,.24);
 updateSpill(s);
 ring.material.color.set(s.raw>1.13||s.load>.90?0xb45239:0x397260);
 const fill=clamp(s.tall/5.6),spread=fill*fill*(3-2*fill);
 creamBed.visible=s.samples.length>0;
 creamBed.scale.set(.24+.76*spread,.52+.48*fill,.24+.76*spread);
 creamBed.position.y=-.34*(1-fill);
 const intact=1-clamp((s.fall||0)/.9);
 const coreWidth=(.82+.18*spread)*(1-.26*clamp(s.tall/49));
 creamCore.visible=s.samples.length>0&&s.tall>3.5&&intact>0;
 creamCore.position.set(0,.08,0);
 creamCore.scale.set(coreWidth,Math.max(.01,stackY(s.tall)-.12)*intact,coreWidth);
 cream.update(s,carrier.position);
 renderer.render(world,camera);
}
