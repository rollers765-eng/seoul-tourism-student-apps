/* 도착 연출: 결승선 뒤로 터지는 꽃가루, 길가와 화면에 휘날리는 체크기 */
(function(root){
'use strict';
/* 폭죽: 한 발은 꼬리를 끌고 올라가 공처럼 퍼진다. 불티 한 줄기는 시간을 조금씩 늦춘 점 네 개로 그려 꼬리가 남는다.
   화면 전체를 밝히지 않고, 1초에 세 번 넘게 터지지 않는다. from: 쏘는 자리, side·ahead: 옆과 앞 방향 */
const SHOTS=[[13,35,6,0,.01],[-13,41,20,.42,.13],[34,45,34,.95,.56],[-22,32,0,1.5,.9],[6,47,40,2.1,.36],[-40,43,20,2.7,.06],[44,36,10,3.3,.74],[-8,38,46,3.9,.15]],SPAN=6;
function makeSky(scene,Q,night){
 const T=root.THREE,K=root.RallyKit,r=K.seeded(77),rays=Q.particles<300?72:Q.particles<600?96:130,P=[],S=[],L=[],W=[],c=new T.Color();
 SHOTS.forEach(([x,y,z,t,h],n)=>{for(let i=0;i<rays;i++){const u=1-2*(i+.5)/rays,a=i*2.39996,q=Math.sqrt(1-u*u),k=(25+r()*5)*(n%3===2&&i%2?.55:1);c.setHSL((h+(i%4?0:.09)+r()*.03)%1,1,night?.58:.48);for(let j=0;j<4;j++){P.push(Math.cos(a)*q*k,u*k,Math.sin(a)*q*k);S.push(x,y,z);L.push(c.r,c.g,c.b);W.push(t+j*.055,j,i/rays);}}});
 const g=new T.BufferGeometry();for(const [k,a,s] of [['position',P,3],['shell',S,3],['tint',L,3],['when',W,3]])g.setAttribute(k,new T.Float32BufferAttribute(a,s));
 const U={age:{value:0},from:{value:new T.Vector3()},side:{value:new T.Vector3()},ahead:{value:new T.Vector3()},px:{value:1},lift:{value:1},big:{value:1}},RISE='.5';
 const m=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:U,vertexShader:`uniform float age,px,lift,big;uniform vec3 from,side,ahead;attribute vec3 shell,tint,when;varying vec4 c;
  void main(){float t=age-when.x-${RISE},k=1.-when.y*.22;vec3 base=from+side*shell.x*big+ahead*shell.z*big+vec3(0.,shell.y*lift*big,0.),p=base;float a=0.,s=1.;
  if(t<0.){float u=1.+t/${RISE};if(u>0.&&when.z<.13){p.y=from.y+shell.y*lift*big*(1.-(1.-u)*(1.-u))-when.z*26.*(1.-u);p.x+=sin(u*9.+shell.x)*.25;a=.85*k*(1.-when.z*5.);s=.75;}}
  else{p=base+position*big*(1.-exp(-3.1*t))/1.-vec3(0.,1.6*t*t+.4*t,0.);a=(1.-smoothstep(1.05,2.1,t+when.z*.35))*k*smoothstep(0.,.05,t);a*=t>.95?.7+.3*sin(t*24.+when.z*90.):1.;}
  vec4 v=viewMatrix*vec4(p,1.);gl_Position=a>.01?projectionMatrix*v:vec4(2.,2.,2.,1.);gl_PointSize=clamp(px*1.25*big*s*k/-v.z,2.2,13.);c=vec4(mix(tint,vec3(1.,.97,.86),t<0.?.7:.8*exp(-9.*t)),a);}`,
  fragmentShader:`varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb*${night?'1.9':'1.'},c.a*(1.-smoothstep(.45,1.,d)));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));m.frustumCulled=false;m.visible=false;m.renderOrder=15;scene.add(m);const f=new T.Vector3(),n=SHOTS.length*rays*4;let left=0;
 return {get on(){return m.visible;},
  // 정한 자리 위에 띄운다: size배로 크게
  show(camera,x,y,z,size,calm){U.big.value=size;U.lift.value=1;f.set(x-camera.position.x,0,z-camera.position.z).normalize();U.ahead.value.copy(f);U.side.value.set(-f.z,0,f.x);U.from.value.set(x,y,z);U.age.value=0;left=1;g.setDrawRange(0,calm?n/2:n);m.visible=true;},
  launch(camera,y,reach,lift,times,calm,aim){U.lift.value=lift;camera.updateMatrixWorld();camera.getWorldDirection(f);if(aim)f.set(aim.x-aim.fx,0,aim.z-aim.fz);f.y=0;f.normalize();U.ahead.value.copy(f);U.side.value.set(-f.z,0,f.x);U.from.value.copy(camera.position);if(aim)U.from.value.set(aim.fx,0,aim.fz);U.from.value.addScaledVector(f,reach);U.from.value.y=y;U.age.value=0;left=times;g.setDrawRange(0,calm?n/2:n);m.visible=true;},
  more(){left=Math.max(left,2);},stop(){m.visible=false;left=0;},
  update(dt,h){if(!m.visible)return;U.px.value=h;U.age.value+=dt;if(U.age.value>SPAN+1.2){if(--left>0)U.age.value=0;else m.visible=false;}}};
}
const T=root.THREE,K=root.RallyKit,TONE='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
function make(scene,camera,course,Q,calm){
 const time={value:0},wave={value:1};
 // 천: 깃대 쪽은 붙어 있고 끝으로 갈수록 크게 물결친다. 기울기로 명암을 낸다
 const cloth=new T.PlaneGeometry(1,1,22,8);cloth.translate(.5,0,0);
 const silk=over=>new T.ShaderMaterial({side:T.DoubleSide,transparent:over,depthTest:!over,depthWrite:!over,uniforms:{time,wave,lit:{value:over?1:.45}},vertexShader:`uniform float time,wave;varying vec2 v;varying float s;void main(){v=uv;vec3 p=position;mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
  m=m*instanceMatrix;
  #endif
  float ph=m[3].x*.7+m[3].z,a=p.x*9.-time*8.+ph,b=p.x*5.+p.y*3.-time*5.3+ph,k=wave*(.25+p.x)*smoothstep(0.,.18,p.x);p.z+=(sin(a)*.095+sin(b)*.06)*k;p.y+=sin(b)*.035*k-p.x*p.x*.07;p.x*=1.-.05*wave*p.x;s=(cos(a)*.62+cos(b)*.3)*k;gl_Position=projectionMatrix*viewMatrix*m*vec4(p,1.);}`,
  fragmentShader:`uniform float lit;varying vec2 v;varying float s;void main(){float c=mod(floor(v.x*7.)+floor(v.y*5.),2.);vec3 k=mix(vec3(.018,.02,.03),vec3(.95,.94,.9),c)*(.86+s*.5)+vec3(.05)*max(s,0.);gl_FragColor=vec4(k*lit,1.);${TONE}}`});
 // 길가 깃발 여덟: 결승선 앞뒤 울타리 밖
 const spots=[],bag=new K.Bag();for(const d of [-26,-13,9,21])for(const s of [-1,1]){const q=course.at(course.finish+d),o=s*(q.half+course.margin+.55),x=q.x-q.tz*o,z=q.z+q.tx*o;spots.push({x,z,y:q.h+3.35,sx:2.3,sy:1.55,sz:2.3,ry:Math.atan2(q.tx,q.tz)+(s>0?0:Math.PI)});bag.cyl('#e9ecec',x,q.h+2,z,.05,4.4,6);bag.add(new T.SphereGeometry(.1,8,6),'#ffc53a',K.M(x,q.h+4.25,z));}
 K.scatter(scene,cloth,silk(false),spots,{cast:false,receive:false});scene.add(bag.mesh(K.paint({roughness:.5})));
 // 화면에 휘날리는 큰 체크기
 const flag=new T.Group(),big=new T.Mesh(cloth,silk(true)),pole=new T.Mesh(new T.CylinderGeometry(.014,.018,1.75,8),new T.MeshBasicMaterial({color:'#d8b36a',depthTest:false,transparent:true}));big.scale.set(1.5,1,1);big.position.y=.3;big.renderOrder=21;pole.position.y=-.02;pole.renderOrder=22;for(const o of [big,pole])o.frustumCulled=false;flag.add(big,pole);flag.visible=false;camera.add(flag);
 // 꽃가루: 앞쪽은 길 양쪽에서 터지고, 나머지는 카메라 둘레에 흩날린다
 const N=Q.particles<300?300:Q.particles<600?620:900,g=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1),O=new Float32Array(N*4),V=new Float32Array(N*4),C=new Float32Array(N*3),col=new T.Color(),tint=['#ff4d4d','#ffc52e','#2f9bff','#37c871','#ff7ab8','#fff7e6','#9a6bff'];
 const fill=still=>{const r=K.seeded(31),M=still?Math.round(N*.75):N;for(let i=0;i<M;i++){const burst=still||i<N*.55,j=i%8,s=j%2?1:-1;if(burst){const q=course.at(course.finish+15+(j>>1)*15),o=s*(q.half+course.margin*.8),up=8+r()*8,a=2+r()*7;O.set([q.x-q.tz*o,q.h+.8,q.z+q.tx*o,(j>>1)*.28],i*4);V.set([q.tz*s*a+q.tx*(r()*9-1),up,-q.tx*s*a+q.tz*(r()*9-1),r()],i*4);}else{O.set([r()*24,r()*11,r()*24,-1],i*4);V.set([0,0,0,r()],i*4);}col.set(tint[Math.floor(r()*7)]);C.set([col.r,col.g,col.b],i*3);}
  g.instanceCount=M;for(const k of ['at','go','tint'])g.attributes[k].needsUpdate=true;};
 g.index=quad.index;g.setAttribute('position',quad.attributes.position);for(const [k,a,n] of [['at',O,4],['go',V,4],['tint',C,3]])g.setAttribute(k,new T.InstancedBufferAttribute(a,n));fill(calm());
 const age={value:0},paper=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{age},vertexShader:`uniform float age;attribute vec4 at,go;attribute vec3 tint;varying vec3 c;void main(){float t=age-max(at.w,0.),e=go.w;vec3 p;float size=.17+e*.13;
  if(at.w<0.){p=vec3(at.x+sin(age*1.3+e*40.)*.8,at.y-age*(1.3+e),at.z+cos(age*1.1+e*30.)*.8)-cameraPosition;p=vec3(mod(p.x,24.)-12.,mod(p.y,11.)-4.,mod(p.z,24.)-12.);size*=smoothstep(1.6,3.4,length(p))*.8*smoothstep(.2+e,1.2+e,t);p+=cameraPosition;}
  else{float k=(1.-exp(-1.5*t))/1.5;p=at.xyz+go.xyz*k*1.5+vec3(sin(t*2.+e*40.)*.4,-1.5*max(0.,t-.4)-.35*t*t,cos(t*2.3+e*30.)*.4);if(t<0.)size=0.;}
  size*=1.-smoothstep(9.,12.,age);float a=age*(5.+e*7.)+e*60.,b=age*(3.+e*5.)+e*20.;vec3 q=vec3(position.x,position.y*.62,0.)*size;q=vec3(q.x,q.y*cos(a),q.y*sin(a));q=vec3(q.x*cos(b)-q.z*sin(b),q.y,q.x*sin(b)+q.z*cos(b));c=tint*(.72+.42*abs(cos(a)));gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);}`,fragmentShader:`varying vec3 c;void main(){gl_FragColor=vec4(c,1.);${TONE}}`}));
 paper.frustumCulled=false;paper.visible=false;scene.add(paper);let on=false,mini=1;
 // 폭죽은 「화면 효과」를 끄면 쏘지 않는다
 const show=root.RallyDetail.ON.show,joy={value:0},night=true,sky=show?makeSky(scene,Q,night):null,ground=course.at(course.finish+20).h;
 return {aim:null,start(small){fill(calm());on=true;mini=small?.6:1;age.value=0;flag.visible=true;paper.visible=!small;if(show)joy.value=1;if(sky&&!small&&root.RallyShine.FX.on)sky.launch(camera,ground,this.aim?165:150,this.aim?1.7:1,this.aim?2:1,calm(),this.aim);},
  // 시상식: 꽃가루를 다시 터뜨리고 단상 뒤로 불꽃을 올린다. 큰 깃발은 단상을 가리지 않게 내린다
  award(){fill(calm());on=true;age.value=0;paper.visible=true;flag.visible=false;if(sky&&root.RallyShine.FX.on)sky.launch(camera,ground,84,camera.aspect<1?.8:.56,3,calm());},
  // 신기록이면 한 번 더 쏜다
  more(){if(sky)sky.more();},stop(){on=false;joy.value=0;if(sky)sky.stop();paper.visible=flag.visible=false;},
  update(dt){time.value+=dt;wave.value=calm()?.6:1;if(!on)return;if(sky)sky.update(dt,root.innerHeight*(root.devicePixelRatio?Math.min(root.devicePixelRatio,Q.ratio):1));age.value+=dt;const t=age.value;if(t>12)paper.visible=false;
   // 화면 왼쪽 위에서 휘둘러 들어와 살랑인다
   const h=Math.tan(camera.fov*Math.PI/360)*3,w=h*camera.aspect,tall=camera.aspect<1,size=tall?w*.72:Math.min(h*.72,w*.36),k=Math.min(1,t/.7),e=1-(1-k)**3;flag.scale.setScalar(size*mini);flag.position.set(-w*(tall?.86:.95)-(1-e)*size*1.6,h*(tall?.62:.35),-3);flag.rotation.z=(1-e)*1.1+(calm()?0:Math.sin(t*2.1)*.09*Math.min(1,t)-.04);}};
}
root.RallyParty={make,makeSky};
})(globalThis);
