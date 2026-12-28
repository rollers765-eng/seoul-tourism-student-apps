/* 랠리카. 옆모습을 그려 두께를 준 뒤, 위로 갈수록 좁아지게 다듬는다. +z가 앞. */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit;
const TYPES={ // 앞바퀴·뒷바퀴 위치, 옆모습(앞에서 뒤로), 지붕선
 hatch:{fw:1.26,rw:-1.22,nose:2.02,tail:-1.86,hood:.93,belt:1.0,deck:1.02,cab:[[.98,.98],[.34,1.45],[-1.05,1.47],[-1.68,1.02]],door:-.25},
 sedan:{fw:1.34,rw:-1.3,nose:2.16,tail:-2.18,hood:.9,belt:.96,deck:1.0,cab:[[.96,.95],[.28,1.38],[-.78,1.4],[-1.52,1.0]],door:-.2},
 box:{fw:1.3,rw:-1.28,nose:2.02,tail:-2.0,hood:1.02,belt:1.08,deck:1.1,cab:[[1.0,1.05],[.5,1.6],[-1.55,1.62],[-1.9,1.1]],door:-.3}};
const WR=.34,HALF=.87;
function shapeWithArches(t){const s=new T.Shape(),r=WR+.09,y0=.27,arch=(c)=>{s.lineTo(c-r-.03,y0);s.absarc(c,WR+.02,r,Math.PI*1.06,-Math.PI*.06,true);s.lineTo(c+r+.03,y0);};
 s.moveTo(t.tail+.12,y0+.06);arch(t.rw);arch(t.fw);s.lineTo(t.nose-.16,y0);s.quadraticCurveTo(t.nose,y0+.02,t.nose+.02,.46);s.lineTo(t.nose-.02,.68);s.quadraticCurveTo(t.nose-.08,t.hood-.1,t.nose-.34,t.hood-.07);s.quadraticCurveTo(t.fw,t.hood+.02,t.cab[0][0]+.06,t.belt);s.lineTo(t.cab[3][0]-.04,t.belt+.02);s.quadraticCurveTo(t.tail+.1,t.deck,t.tail+.02,t.deck-.12);s.lineTo(t.tail-.03,.55);s.quadraticCurveTo(t.tail,y0+.1,t.tail+.12,y0+.06);return s;}
// 옆모습(x=앞뒤, y=높이)을 폭으로 밀어낸 뒤 (폭, 높이, 앞뒤)로 돌린다
function loft(shape,half,bevel,warp){const g=new T.ExtrudeGeometry(shape,{depth:half*2-bevel*2,steps:4,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel*.7,bevelOffset:-bevel*.7,bevelSegments:3,curveSegments:10});g.translate(0,0,-half+bevel);const P=g.attributes.position;for(let i=0;i<P.count;i++){const z=P.getX(i),y=P.getY(i),x=-P.getZ(i);const w=warp(x,y,z);P.setXYZ(i,w[0],w[1],w[2]);}
 return smoothNormals(g,.62);}
// 각이 완만한 면끼리만 매끈하게 잇는다
function smoothNormals(g,limit){g.computeVertexNormals();const P=g.attributes.position,N=g.attributes.normal,map=new Map(),key=i=>`${Math.round(P.getX(i)*400)},${Math.round(P.getY(i)*400)},${Math.round(P.getZ(i)*400)}`,F=N.array.slice();for(let i=0;i<P.count;i++){const k=key(i);if(!map.has(k))map.set(k,[]);map.get(k).push(i);}
 for(const l of map.values())for(const i of l){let x=0,y=0,z=0;for(const j of l){const d=F[i*3]*F[j*3]+F[i*3+1]*F[j*3+1]+F[i*3+2]*F[j*3+2];if(d>limit){x+=F[j*3];y+=F[j*3+1];z+=F[j*3+2];}}const q=Math.hypot(x,y,z)||1;N.setXYZ(i,x/q,y/q,z/q);}return g;}
function livery(spec){ // 옆면 전체를 덮는 그림: 가로 앞뒤 4.8m, 세로 1.8m
 return K.texture(K.canvas(1024,384,g=>{const W=1024,H=384;g.fillStyle=spec.color;g.fillRect(0,0,W,H);g.fillStyle=spec.second;g.beginPath();g.moveTo(330,0);g.lineTo(700,0);g.lineTo(560,H);g.lineTo(150,H);g.fill();g.fillStyle=spec.accent;g.beginPath();g.moveTo(700,0);g.lineTo(742,0);g.lineTo(602,H);g.lineTo(560,H);g.fill();g.fillStyle=spec.accent;g.beginPath();g.moveTo(330,0);g.lineTo(312,0);g.lineTo(132,H);g.lineTo(150,H);g.fill();
  g.fillStyle='rgba(20,18,16,.24)';for(let i=0;i<260;i++){const x=(i*397)%W,y=H-30-((i*i*7)%64);g.beginPath();g.arc(x,y,1+(i%4),0,7);g.fill();}}),{repeat:false});}
function decal(text,fg,bg,w=256,h=256,size=170){return K.texture(K.canvas(w,h,g=>{if(bg){g.fillStyle=bg;g.beginPath();g.roundRect(4,4,w-8,h-8,18);g.fill();}g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font=K.font(size);g.fillText(text,w/2,h*.53,w*.88);}),{repeat:false});}
let shared;
function parts(){if(shared)return shared;
 const tire=new K.Bag();const pr=[];for(const [r,x] of [[.2,-.1],[.31,-.115],[.335,-.095],[.34,-.05],[.34,.05],[.335,.095],[.31,.115],[.2,.1]])pr.push(new T.Vector2(r,x));const tg=new T.LatheGeometry(pr,22);tg.rotateZ(Math.PI/2);tire.add(tg,'#1a1a1c');for(let i=0;i<20;i++){const a=i/20*K.TAU;for(const s of [-1,1])tire.box('#101012',s*.055,Math.cos(a+s*.06)*.338,Math.sin(a+s*.06)*.338,.085,.022,.05,0,a+s*.06);}
 const rim=new K.Bag();const rg=new T.LatheGeometry([[.05,.075],[.09,.085],[.12,.06],[.2,.05],[.215,.1],[.23,.105],[.232,.02],[.22,-.1]].map(v=>new T.Vector2(...v)),24);rg.rotateZ(-Math.PI/2);rim.add(rg,'#f2f2ee');for(let i=0;i<10;i++){const a=i/10*K.TAU;rim.box('#ffffff',.085,Math.cos(a)*.14,Math.sin(a)*.14,.022,.17,.032,0,a);}rim.add(new T.CylinderGeometry(.04,.04,.05,10),'#d9dadb',K.M(.1,0,0,0,1,1,1,0,Math.PI/2));const disc=new T.CylinderGeometry(.165,.165,.02,20);rim.add(disc,'#77797c',K.M(.02,0,0,0,1,1,1,0,Math.PI/2));
 shared={tire:tire.geometry(),rim:rim.geometry(),black:K.paint({roughness:.62}),rubber:K.paint({roughness:.95}),glass:new T.MeshPhysicalMaterial({color:'#0c1318',roughness:.05,metalness:0,envMapIntensity:2.6,transparent:true,opacity:.62,clearcoat:1})};
 return shared;}
function build(spec,{detail=true}={}){
 const t=TYPES[spec.body],S=parts(),group=new T.Group(),body=new T.Group();group.add(body);
 const paintM=new T.MeshPhysicalMaterial({map:livery(spec),roughness:.34,metalness:.12,clearcoat:1,clearcoatRoughness:.08,envMapIntensity:1.9});
 const taper=(x,y,z)=>{const e=Math.max(0,(Math.abs(z)-1.15)/.95),up=Math.max(0,(y-.62)/.5);let k=1-e*e*.13-up*up*.075;for(const c of [t.fw,t.rw]){const d=Math.abs(z-c);if(d<.62&&y<.86)k+=.05*Math.cos(d/.62*1.57)*Math.max(0,1-Math.abs(y-.58)/.3);}return [x*k,y,z];};
 const main=loft(shapeWithArches(t),HALF,.07,taper);{const P=main.attributes.position,N=main.attributes.normal,U=main.attributes.uv;for(let i=0;i<P.count;i++){const top=Math.abs(N.getY(i))>.75&&P.getY(i)>.7;U.setXY(i,.5-P.getZ(i)/4.8*1,top?.42+P.getX(i)*.12:P.getY(i)/1.8);}}
 const add=(g,m,cast=true)=>{const o=new T.Mesh(g,m);o.castShadow=cast;o.receiveShadow=true;body.add(o);return o;};add(main,paintM);
 // 객실: 유리 덩어리 위에 지붕과 기둥
 const c=t.cab,cabHalf=.76,top=c[1][1],lean=(x,y,z)=>[x*(1-Math.max(0,(y-t.belt)/(top-t.belt))*.17),y,z],cs=new T.Shape();cs.moveTo(c[0][0],c[0][1]-.05);cs.lineTo(c[1][0],c[1][1]-.03);cs.lineTo(c[2][0],c[2][1]-.03);cs.lineTo(c[3][0],c[3][1]-.05);cs.closePath();
 const gl=add(loft(cs,cabHalf,.03,lean),S.glass,false);gl.renderOrder=2;
 const rs=new T.Shape();rs.moveTo(c[1][0]+.07,c[1][1]-.055);rs.quadraticCurveTo((c[1][0]+c[2][0])/2,top+.06,c[2][0]-.07,c[2][1]-.05);rs.lineTo(c[2][0]-.04,c[2][1]-.1);rs.lineTo(c[1][0]+.04,c[1][1]-.1);rs.closePath();const roof=loft(rs,cabHalf+.015,.03,lean);{const P=roof.attributes.position,U=roof.attributes.uv;for(let i=0;i<P.count;i++)U.setXY(i,.5-P.getZ(i)/4.8,.8);}add(roof,paintM);
 const tone=new K.Bag(),dark=new K.Bag(),B='#131417',beam=(bag,col,a,b,w,h)=>{const v=new T.Vector3().subVectors(b,a),l=v.length(),m=new T.Matrix4().lookAt(new T.Vector3(),v,new T.Vector3(0,1,0));m.setPosition(a.clone().add(b).multiplyScalar(.5));m.multiply(new T.Matrix4().makeScale(w,h,l));bag.add(K.BOX,col,m);},P3=(x,y,z)=>new T.Vector3(...lean(x,y,z));
 for(const s of [-1,1]){const e=s*(cabHalf+.005);beam(tone,spec.color,P3(e,c[0][1]-.04,c[0][0]),P3(e,c[1][1]-.06,c[1][0]),.075,.085);beam(tone,spec.color,P3(e,c[3][1]-.04,c[3][0]),P3(e,c[2][1]-.06,c[2][0]),.08,.17);beam(tone,B,P3(e,t.belt,t.door-.03),P3(e,top-.06,t.door+.0),.05,.1);beam(tone,B,P3(e,c[0][1]-.03,c[0][0]-.02),P3(e,c[3][1]-.03,c[3][0]+.02),.045,.045);
  // 안쪽 보호대와 의자
  beam(dark,'#e8e8e4',P3(s*.6,t.belt-.2,t.door-.5),P3(s*.62,top-.11,t.door-.42),.045,.045);beam(dark,'#e8e8e4',P3(s*.6,t.belt-.1,t.door-.5),P3(-s*.6,top-.12,t.door-.5),.04,.04);
  dark.box('#a22a24',s*.34,.86,t.door-.12,.42,.62,.14,0,-.16);dark.add(new T.SphereGeometry(.15,14,10),s<0?spec.accent:'#f0f0ee',K.M(s*.34,1.17,t.door+.06,0,1,1.05,1.1));dark.box('#17191c',s*.34,1.17,t.door+.2,.2,.09,.05);dark.box('#2d4a86',s*.34,.86,t.door+.06,.36,.38,.22);
  // 거울, 문손잡이, 문틈, 흙받이
  tone.box(spec.color,s*.95,t.belt+.09,c[0][0]-.24,.2,.13,.1);dark.box(B,s*(HALF*.955+.012),t.belt-.13,t.door-.02,.02,.03,.15);for(const z of [t.door-.13,c[0][0]-.13])dark.box('#0d0e10',s*(HALF-.012),.62,z,.012,.62,.014);dark.box('#0d0e10',s*(HALF+.0),.35,(t.fw+t.rw)/2,.03,.1,t.fw-t.rw-1);
  for(const w of [t.fw,t.rw])tone.box(spec.accent,s*.77,.22,w-WR-.12,.26,.32,.025,0,-.08);}
 // 앞: 그릴, 전조등, 보조등. 뒤: 후미등, 번호판, 날개, 배기구
 dark.box(B,0,.5,t.nose+.005,1.08,.17,.05);for(let i=0;i<4;i++)dark.box('#3a3d42',0,.45+i*.035,t.nose+.035,1.04,.008,.01);dark.box('#1b1c1f',0,.3,t.nose-.02,1.42,.13,.12);dark.box('#8f9499',0,.25,t.nose-.14,1.1,.03,.4);
 dark.box('#191a1d',0,.33,t.tail+.02,1.4,.18,.12);dark.cyl('#b9bcc0',-.48,.27,t.tail-.03,.055,.2,12,.055,Math.PI/2);
 const roofTop=c[2][1],wy=spec.body==='sedan'?t.deck+.32:roofTop+.09,wz=spec.body==='sedan'?t.tail+.12:c[2][0]-.2;tone.box(spec.color,0,wy,wz,1.42,.035,.32,0,.1);tone.box(spec.accent,0,wy+.03,wz-.15,1.42,.06,.03);for(const s of [-1,1]){tone.box(spec.second,s*.72,wy,wz,.03,.2,.36);tone.box(B,s*.45,wy-(spec.body==='sedan'?.17:.05),wz+.04,.035,spec.body==='sedan'?.34:.12,.14);}
 const scoop=c[1][0]-.18;tone.box(spec.second,0,top+.04,scoop,.34,.08,.36,0,-.08);dark.box(B,0,top+.045,scoop+.18,.27,.05,.02);dark.cyl('#222',.36,top+.3,c[2][0]+.3,.008,.62,5,.004,-.25);
 for(const s of [-1,1]){tone.box(B,s*.3,t.hood+.01,t.nose-.78,.26,.012,.2,0,.07);}
 if(detail){for(let i=0;i<4;i++){const x=-.45+i*.3,z=t.nose+.02,y=t.hood-.06;dark.cyl('#1a1b1e',x,y,z,.115,.1,16,.115,Math.PI/2);}dark.box('#1a1b1e',0,t.hood-.17,t.nose-.02,1.1,.035,.05);}
 const tm=tone.mesh(K.paint({roughness:.36,metalness:.1})),dm=dark.mesh(S.black);body.add(tm,dm);
 const lamp=new T.MeshStandardMaterial({color:'#fffbe8',emissive:'#ffedc0',emissiveIntensity:1.5,roughness:.15}),tail=new T.MeshStandardMaterial({color:'#a01410',emissive:'#ff2010',emissiveIntensity:.5,roughness:.3}),lb=new K.Bag(),rb=new K.Bag();
 for(const s of [-1,1]){lb.box('#fff',s*.57,.66,t.nose-.045,.36,.15,.09,s*.12);rb.box('#fff',s*.62,.75,t.tail+.02,.3,.17,.07,-s*.1);}
 if(detail)for(let i=0;i<4;i++)lb.add(new T.CylinderGeometry(.096,.096,.02,16),'#fff',K.M(-.45+i*.3,t.hood-.06,t.nose+.075,0,1,1,1,Math.PI/2));
 const front=lb.mesh(lamp,{cast:false}),rear=rb.mesh(tail,{cast:false});body.add(front,rear);
 // 번호와 이름
 const stick=(tex,w,h,x,y,z,ry,rx=0)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex,transparent:true,roughness:.4,polygonOffset:true,polygonOffsetFactor:-2}));m.position.set(x,y,z);m.rotation.set(rx,ry,0,'YXZ');m.receiveShadow=true;body.add(m);};
 const num=decal(String(spec.no),'#17181c','#fffdf5'),nm=decal(spec.name,spec.second,null,512,110,82),rally=decal('서광 랠리','#fffdf5','#17335f',512,120,84);
 for(const s of [-1,1]){stick(num,.46,.46,s*(HALF+.012),.64,t.door+.24,s*Math.PI/2);stick(rally,.62,.145,s*(HALF+.012),.66,t.door-.56,s*Math.PI/2);}
 stick(decal('서광 '+String(spec.no).padStart(2,'0')+' 랠','#1d2430','#f7f6ef',512,140,96),.5,.137,0,.55,t.tail-.05,Math.PI);dark.box(B,0,t.deck-.3,t.tail-.02,1.3,.012,.02);stick(nm,.78,.17,0,t.deck-.17,t.tail-.035,Math.PI);stick(num,.5,.5,0,top+.032,(c[1][0]+c[2][0])/2-.2,Math.PI,-Math.PI/2);
 const wheels=[];for(const [x,z,f] of [[.75,t.fw,1],[-.75,t.fw,1],[.75,t.rw,0],[-.75,t.rw,0]]){const steer=new T.Group(),roll=new T.Group();steer.position.set(x,WR,z);if(x<0)roll.scale.x=-1;const a=new T.Mesh(S.tire,S.rubber),b=new T.Mesh(S.rim,S.rimM||(S.rimM=K.paint({roughness:.3,metalness:.35})));a.castShadow=true;roll.add(a,b);steer.add(roll);group.add(steer);wheels.push({steer,roll,front:f,home:WR});}
 let sag=0,sv=0;
 return {group,body,wheels,spec,type:t,dispose(){body.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();const m=o.material;if(m!==S.black&&m!==S.glass){m.map&&m.map.dispose();m.dispose();}});},setLights(on){front.material.emissiveIntensity=on?3:1.5;},update(car,dt){group.position.set(car.x,car.y+.07,car.z);group.rotation.set(-car.pitch,car.yaw,0,'YXZ');sv+=(-sag*160-sv*13)*dt-(car.landed?Math.min(1.6,car.landed*2):0);sag=Math.max(-.12,Math.min(.08,sag+sv*dt));const rough=(car.surface==='dirt'||car.surface==='grass')?Math.min(1,Math.abs(car.speed)/25)*.012:0;body.position.y=sag+(car.air>.09?.06:0)+(Math.random()-.5)*rough;body.rotation.z=car.roll+(Math.random()-.5)*rough*.7;
   for(const w of wheels){w.steer.rotation.y=w.front?-car.steer*.48:0;w.roll.rotation.x=car.spin%K.TAU;w.steer.position.y=w.home-(car.air>.09?.07:0);}tail.emissiveIntensity=car.braking?4.5:.5;}};
}
root.RallyCar={build,TYPES};
})(globalThis);
