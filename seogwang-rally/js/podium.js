/* 그랑프리 시상식: 마지막 경기가 끝나면 결승선 앞에 단상을 놓고, 종합 1·2·3위의 차와 선수를 세운다.
   점수와 기록은 시상식보다 먼저 셈해 저장해 둔다. 여기서는 보여 주기만 한다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,ease=v=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v);};
const STEP=[{x:0,h:1.35,c:'#e9b020'},{x:-3.55,h:.95,c:'#aeb8c4'},{x:3.55,h:.62,c:'#bf7a41'}],LONG=5.5,AT=17;
// 헬멧을 쓴 선수. 얼굴은 바이저가 가린다. 몸과 팔을 나누어 팔만 흔든다
function racer(color,first){
 const body=new K.Bag(),arm=new K.Bag(),suit=color,dark='#20242c',white='#f6f4ee';
 for(const s of [-1,1]){body.cyl(suit,s*.13,.5,0,.12,.86,8,.105);body.box(dark,s*.13,.06,.05,.2,.13,.36);}
 body.add(new T.CylinderGeometry(.25,.21,.64,10),suit,K.M(0,1.22,0,0,1,1,.68));body.box(white,0,1.2,.155,.11,.6,.05);body.cyl(white,0,.93,0,.215,.06,10);body.add(new T.SphereGeometry(.13,8,6),suit,K.M(-.25,1.44,0));body.add(new T.SphereGeometry(.13,8,6),suit,K.M(.25,1.44,0));
 body.cyl(dark,0,1.58,0,.1,.1,8);body.add(new T.SphereGeometry(.24,16,12),white,K.M(0,1.82,0,0,1,1.05,1.08));body.add(new T.SphereGeometry(.245,16,10,Math.PI*.16,Math.PI*.68,Math.PI*.38,Math.PI*.22),'#141a26',K.M(0,1.82,.006,0,1.02,1.05,1.1));body.box(suit,0,2.065,0,.13,.03,.34);
 // 오른팔: 어깨가 원점, 위로 뻗는다
 arm.cyl(suit,0,.27,0,.075,.54,8,.09);arm.add(new T.SphereGeometry(.085,8,6),white,K.M(0,.58,0));
 const arms=new K.Bag();arms.cyl(suit,0,-.27,0,.075,.54,8,.09);arms.add(new T.SphereGeometry(.085,8,6),white,K.M(0,-.58,0));
 if(first){const cup=new T.LatheGeometry([[0,0],[.13,0],[.13,.05],[.035,.09],[.03,.2],[.12,.27],[.165,.42],[.17,.52],[.15,.52],[.13,.4],[0,.3]].map(p=>new T.Vector2(...p)),14);arm.add(cup,'#f2b92c',K.M(0,.6,0));for(const s of [-1,1])arm.add(new T.TorusGeometry(.085,.018,6,10),'#f2b92c',K.M(s*.19,1.02,0));}
 return {body:body.geometry(),arm:arm.geometry(),rest:arms.geometry()};
}
// order: 종합 순위 차례의 {spec, model}. 경주에 쓰던 차를 그대로 올려 새로 만들지 않는다
function make({scene,camera,course,order,calm,night=false,wide=.5}){
 const q=course.at(course.finish+AT),g=new T.Group(),own=[],paint=K.paint({roughness:.5}),gloss=K.paint({roughness:.28,metalness:.35}),bag=new K.Bag(),shine=new K.Bag();
 g.position.set(q.x,q.h,q.z);g.rotation.y=Math.atan2(q.tx,q.tz);const keep=o=>(own.push(o),o),add=(geo,m,at=g)=>{const o=new T.Mesh(keep(geo),m);o.castShadow=o.receiveShadow=true;at.add(o);return o;};keep(paint);keep(gloss);
 // 밤에는 단상과 선수가 스스로 조금 빛난다
 if(night)for(const m of [paint,gloss])m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.34;');};
 bag.box('#23345c',0,.02,.15,11.6,.34,LONG+1.5);bag.box('#b9281f',0,.2,.15,11.2,.03,LONG+1.1);
 STEP.forEach((s,i)=>{bag.box('#f4f0e6',s.x,s.h/2+.1,0,3.45,s.h,LONG);shine.box(s.c,s.x,s.h+.12,0,3.53,.08,LONG+.08);shine.box(s.c,s.x,.24,0,3.53,.07,LONG+.08);
  const m=keep(K.std({map:keep(K.sign(String(i+1),{w:256,h:128,bg:'#f4f0e6',fg:['#b98200','#717c8a','#96582a'][i],size:120})),roughness:.6}));if(night){m.emissive.set('#fff');m.emissiveMap=m.map;m.emissiveIntensity=.34;}const b=add(new T.PlaneGeometry(Math.min(1.5,s.h*1.55),Math.min(.75,s.h*.78)),m);b.position.set(s.x,s.h/2+.11,LONG/2+.012);b.castShadow=false;});
 add(bag.geometry(),paint);add(shine.geometry(),gloss);
 const crew=order.slice(0,3).map((o,i)=>{const s=STEP[i],r=racer(o.spec.color,!i),c=new T.Group(),side=i===1?-1:1,lift=new T.Group();c.position.set(s.x+side*1.28,s.h+.16,LONG/2-.5);c.scale.setScalar(1.16);add(r.body,paint,c);lift.position.set(.3,1.46,0);add(r.arm,i?paint:gloss,lift);c.add(lift);const rest=add(r.rest,paint,c);rest.position.set(-.3,1.46,0);rest.rotation.z=-.16;g.add(c);return {c,lift,y:s.h+.16,i};});
 // 차는 비스듬히 세운다. 셈은 세상 좌표로 한다
 const cos=Math.cos(g.rotation.y),sin=Math.sin(g.rotation.y),spots=order.slice(0,3).map((o,i)=>{const s=STEP[i],side=i===1?1:-1,lx=s.x+side*.42,lz=-.35;o.model.group.visible=o.model.body.visible=true;return {model:o.model,car:{x:q.x+lx*cos+lz*sin,y:q.h+s.h+.1,z:q.z-lx*sin+lz*cos,yaw:g.rotation.y+side*-.3,pitch:0,roll:0,speed:0,spin:0,steer:side*-.5,air:0,landed:0,surface:'road',braking:false,x0:0}};});
 scene.add(g);// 카메라가 울타리 밖 나무와 표지판 사이로 나가지 않을 만큼만 옆에서 시작한다
 const SIDE=Math.min(.62,Math.asin(Math.min(.58,(q.half+course.margin-1.2)/(innerWidth<innerHeight?21:17))));let t=0,open=0;const spot={d:course.finish+AT,x:q.x,y:q.h,z:q.z};
 return {spot,
  // 결과 창이 열리면 단상을 창이 없는 쪽으로 옮긴다
  reveal(){open=open||1e-4;},
  update(dt){t+=dt;if(open)open=Math.min(1,open+dt*1.5);
   for(const s of spots)s.model.update(s.car,dt);for(const c of crew){const k=calm?0:1,w=t*(5.2-c.i*.7)+c.i*1.9;c.c.position.y=c.y+Math.max(0,Math.sin(w))*.16*k;c.lift.rotation.z=-.22+(c.i?Math.sin(w*1.15)*.34*k:Math.sin(w*.5)*.1*k);}
   const W=innerWidth,H=innerHeight,tall=W<H,o=ease(open),a=calm?.1:-SIDE+(SIDE+.12)*ease(t/5),f=(tall?52:40),need=(tall?10.9:14)/2/Math.tan(f*Math.PI/360)/camera.aspect,base=Math.max(tall?15:12.5,need+2.6),near=base*(1+(calm?0:.3*(1-ease(t/4.2)))),far=tall?near:near+(Math.max(near,11.9/2/Math.tan(f*Math.PI/360)/camera.aspect/wide+1)-near)*o,up=calm?2.5:4.2-1.9*ease(t/5),ang=g.rotation.y+a;
   camera.position.set(q.x+Math.sin(ang)*far,q.h+up,q.z+Math.cos(ang)*far);camera.lookAt(q.x,q.h+(tall?2.6:3),q.z);camera.fov=f;
   if(o)camera.setViewOffset(W,H,tall?0:W*(1-wide)/2*o,tall?H*.24*o:0,W,H);else if(camera.view?.enabled)camera.clearViewOffset();camera.updateProjectionMatrix();},
  dispose(){if(camera.view?.enabled)camera.clearViewOffset();scene.remove(g);for(const o of own)o.dispose();}};
}
root.RallyPodium={make};
})(globalThis);
