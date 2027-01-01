/* 부스트: 배기구에서 나오는 푸르고 붉은 로켓 불꽃과, 차와 앞길은 또렷한 채 주변만 번지고 희미해지는 화면.
   모두 코드로 그리며 빠르기와 기록에는 닿지 않는다. 설정의 「화면 효과」를 끄면 예전 불씨만 남고, 움직임을 줄인 기기에서는 주변을 번지게 하지 않는다 */
(function(root){
'use strict';
const T=root.THREE,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
// 1을 0으로 바꾸면 그것만 예전 모습으로 돌아간다: flame 불꽃, veil 주변이 번지는 화면, sound 가스가 들어가 타는 소리(audio.js)
const ON={flame:1,veil:1,sound:1};
// 세기. 1이면 처음 만든 것, 선생님 말씀으로 0.7로 낮춤(2027-01-01). flame 불꽃의 길이와 빛, veil 주변이 번지는 정도와 바람 줄, sound 귀로 느끼는 크기(0.7은 소리 값으로 약 5데시벨 작다)
const POWER={flame:.7,veil:.7,sound:.7};
/* 불꽃이 나오는 자리 [좌우, 높이, 앞뒤, 굵기]. 배기구가 있는 차는 그 끝, 없는 차는 차체 뒤 아래의 공기 빠지는 자리. ev: 전기차는 더 가늘고 푸르다 */
const JET={one:t=>[[-.48,t.y0+.06,t.tail-.1,1.15]],two:(x,y=.06,r=.9)=>t=>[[-x,t.y0+y,t.tail-.1,r],[x,t.y0+y,t.tail-.1,r]]};
const PAIR=JET.two(.48),PLACE={hatch:{at:PAIR},sedan:{at:PAIR},muscle:{at:PAIR},bus:{at:JET.two(.48,.06,1)},saloon:{at:PAIR},trail:{at:PAIR},taxi:{at:PAIR},longnose:{at:t=>[-.64,-.52,.52,.64].map(x=>[x,t.y0+.1,t.tail-.1,.66])},wide:{at:t=>[-.56,.56].map(x=>[x,t.y0+.13,t.tail-.04,.85]),ev:1},wedge:{at:t=>[[-.6,t.y0+.13,t.tail-.02,.85],[.6,t.y0+.13,t.tail-.02,.85]],ev:1},buggy:{at:()=>[[-.22,.62,-1.36,1],[.22,.62,-1.36,1]]}};
const nozzles=(spec,t=root.RallyCar.TYPES[spec.body])=>{const full={y0:.27,...t},p=full.jet||PLACE[spec.body];return p?{at:typeof p.at==='function'?p.at(full):p.at,ev:p.ev||0}:{at:JET.two((full.half||.85)*.6)(full),ev:/^ev/.test(spec.engine)?1:0};};
const SEG=12,RING=9;
const MAX=32;
function flames(scene,calm){
 let models=[],spots=[],heat=[];
 // 겉불꽃과 속불꽃 두 겹의 원뿔, 그리고 분사구의 빛무리와 길바닥에 비친 빛을 한 덩어리로 그린다
 const P=[],L=[],I=[];for(const layer of [0,1]){const o=P.length/3;for(let j=0;j<=RING;j++)for(let i=0;i<=SEG;i++){const a=i/SEG*Math.PI*2;P.push(Math.cos(a),Math.sin(a),j/RING);L.push(layer);}for(let j=0;j<RING;j++)for(let i=0;i<SEG;i++){const n=o+j*(SEG+1)+i,m=n+SEG+1;I.push(n,n+1,m,n+1,m+1,m);}}
 for(const layer of [2,3]){const o=P.length/3;for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){P.push(x,y,0);L.push(layer);}I.push(o,o+1,o+2,o+1,o+3,o+2);}
 const N=MAX,g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('layer',new T.Float32BufferAttribute(L,1));g.setIndex(I);
 const at=(k,n)=>{const a=new T.InstancedBufferAttribute(new Float32Array(N*n),n).setUsage(T.DynamicDrawUsage);g.setAttribute(k,a);return a;},X=at('side',3),Y=at('up',3),Z=at('back',3),O=at('spot',4),K=at('fire',4);
 const time={value:0},m=new T.ShaderMaterial({uniforms:{time},transparent:true,depthWrite:false,premultipliedAlpha:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`attribute float layer;attribute vec3 side,up,back;attribute vec4 spot,fire;uniform float time;varying vec3 vN,vE;varying vec4 q;varying vec2 f;
  void main(){float t=position.z,k=fire.x,s=fire.y*6.28;q=vec4(t,layer,position.xy);f=fire.zw;vec4 e;vec3 n=vec3(0.,0.,1.);
   if(layer<1.5){ // 분사구에서 조금 부풀었다가 뾰족하게 모인다. 겉은 길게, 속은 짧게
    float len=(layer<.5?2.1:1.05)*${POWER.flame.toFixed(2)}*k*(1.+.07*sin(time*41.+s)+.05*sin(time*67.+s*2.)),r=spot.w*(layer<.5?.19:.085)*${(.5+.5*POWER.flame).toFixed(2)}*min(1.,.45+k*.6);
    float w=r*(.62+.75*smoothstep(0.,.22,t))*pow(max(0.,1.-t),.8)*(1.+.10*sin(t*26.-time*48.+s));
    vec2 sway=vec2(sin(time*23.+t*7.+s),cos(time*19.+t*6.+s))*.045*t*t*k;
    vec3 p=spot.xyz+side*(position.x*w+sway.x)+up*(position.y*w+sway.y)+back*(t*len);n=normalize(side*position.x+up*position.y+back*.12);e=viewMatrix*vec4(p,1.);
   }else if(layer<2.5){e=viewMatrix*vec4(spot.xyz+back*.16*k,1.);e.xy+=position.xy*spot.w*(.30+.22*k)*${(.4+.6*POWER.flame).toFixed(2)};} // 빛무리
   else{vec3 p=spot.xyz+back*(.9+position.y*1.5)*${POWER.flame.toFixed(2)}*max(.4,k)+side*position.x*.95;p.y=fire.z;e=viewMatrix*vec4(p,1.);} // 길바닥에 비친 빛
   vN=normalize((viewMatrix*vec4(n,0.)).xyz);vE=normalize(-e.xyz);q.w=layer<1.5?k:position.y;q.z=layer<1.5?s:position.x;gl_Position=projectionMatrix*e;if(layer>2.5)gl_Position.z-=.03;}`,
  fragmentShader:`uniform float time;varying vec3 vN,vE;varying vec4 q;varying vec2 f;
  void main(){vec3 c;float a,t=q.x,ev=f.y,hide=0.;
   if(q.y<1.5){float e=abs(dot(normalize(vN),normalize(vE)));bool core=q.y>.5;
    vec3 blue=vec3(.05,.34,2.1),vio=vec3(.75,.16,1.25),red=vec3(2.1,.26,.04);
    c=core?mix(vec3(.8,1.5,2.6),vec3(.12,.42,2.2),smoothstep(.1,.8,t)):mix(mix(blue,vio,smoothstep(.12,.34,t)),red,smoothstep(.27+.2*ev,.52+.22*ev,t));
    if(core)c*=1.+.5*pow(.5+.5*sin(t*30.-time*9.),4.)*(1.-t); // 로켓 불꽃의 마디
    a=pow(e,core?1.1:1.5)*(1.-smoothstep(.55,1.,t))*smoothstep(0.,.25,q.w)*(.82+.18*sin(t*19.-time*60.+q.z*3.))*(core?.95:.9)*${(.4+.6*POWER.flame).toFixed(2)};hide=a*.9;
   }else{float d=dot(q.zw,q.zw);a=max(0.,1.-d);a*=a;if(q.y<2.5)c=mix(vec3(.85,.28,.35),vec3(.45,.75,2.1),smoothstep(.35,.9,a))*${(.55*POWER.flame).toFixed(3)};else c=mix(vec3(.12,.24,.9),vec3(.85,.16,.05),smoothstep(-.5,.7,q.w))*${(.34*POWER.flame).toFixed(3)};}
   c*=a;if(max(c.r,max(c.g,c.b))<.003)discard;gl_FragColor=vec4(c,hide);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}),mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=6;mesh.visible=false;g.instanceCount=0;scene.add(mesh);
 const p=new T.Vector3(),M=new T.Matrix4();
 return {mesh,set(list){models=list;spots=list.map(m=>nozzles(m.spec,m.type));heat=list.map(()=>({k:0,age:9,was:false}));this.rest();},rest(){g.instanceCount=0;mesh.visible=false;},update(cars,dt,cam,fine,road){time.value+=dt;let n=0;cars.forEach((c,i)=>{const h=heat[i],md=models[i];if(c.boosting&&!h.was)h.age=0;h.was=c.boosting;h.age+=dt;
   // 가스가 먼저 짧고 푸르게 나오고, 0.1초 뒤 불이 붙으며 길게 뻗었다가 제자리를 잡는다
   const want=c.boosting?h.age<.1?.28:h.age<.3?1.18:1:0;h.k+=(want-h.k)*Math.min(1,dt*(c.boosting?16:11));if(h.k<.03||!fine||!md.group.visible)return;const near=Math.hypot(c.x-cam.position.x,c.z-cam.position.z);if(near>110)return;
   md.body.updateWorldMatrix(true,false);M.copy(md.body.matrixWorld);const e=M.elements,s=spots[i];for(const [x,y,z,r] of s.at){if(n>=N)break;p.set(x,y,z).applyMatrix4(M);X.setXYZ(n,e[0],e[1],e[2]);Y.setXYZ(n,e[4],e[5],e[6]);Z.setXYZ(n,-e[8],-e[9],-e[10]);O.setXYZW(n,p.x,p.y,p.z,r*(s.ev?.82:1));K.setXYZW(n,h.k*(calm()?.85:1),(i*.37+x)%1,c.air>.09||!road?-999:c.y+.05,s.ev);n++;}});
  g.instanceCount=n;mesh.visible=n>0;if(n)for(const a of [X,Y,Z,O,K])a.needsUpdate=true;}};
}
/* 다 그린 화면을 한 번 떠서, 차와 앞길은 그대로 두고 바깥쪽만 달리는 쪽으로 길게 번지게 하고 옅게 만든다. 부스트가 꺼져 있으면 아무것도 하지 않는다 */
function veil(renderer){
 const u={shot:{value:null},k:{value:0},time:{value:0},eye:{value:new T.Vector2(.5,.56)},car:{value:new T.Vector4(.5,.3,.2,.2)},asp:{value:1.6},taps:{value:11}},tri=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D shot;uniform int taps;uniform float k,time,asp;uniform vec2 eye;uniform vec4 car;varying vec2 v;float hash(float n){return fract(sin(n*91.7)*43758.5);}
  float keep(vec2 p){vec2 d=(p-eye)*vec2(min(asp,1.5),1.25),c=(p-car.xy)/car.zw;if(c.y<0.)c.y*=.6;return smoothstep(.13,.52,length(d))*smoothstep(.8,1.45,length(c));}
  void main(){vec3 o=texture2D(shot,v).rgb;float m=keep(v)*k;if(m<.01){gl_FragColor=vec4(o,1.);return;}
   vec2 d=v-eye;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5;vec3 c=o;float n=1.;
   for(int i=0;i<taps;i++){vec2 p=v-d*((float(i)+j*.7)/float(taps-1)-.35)*.25*m;p=clamp(p,.002,.998);float w=i<1?1.:.25+keep(p);c+=texture2D(shot,p).rgb*w;n+=w;}c/=n; // 차의 색이 번져 나오지 않게 가린다
   float l=dot(c,vec3(.3,.59,.11));c=mix(c,mix(vec3(l),vec3(.74,.82,.94),.34),.30*m);
   float a=atan(d.y,d.x*asp)*38.,id=floor(a),h=hash(id),r=length(d*vec2(asp,1.)),s=fract(r*.9-time*(1.6+h)+h*7.);
   c+=vec3(.75,.86,1.)*step(.74,h)*smoothstep(.5,.0,abs(fract(a)-.5))*smoothstep(0.,.25,s)*smoothstep(.62,.25,s)*.16*m; // 가는 바람 줄
   gl_FragColor=vec4(c,1.);}`})),sc=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1),size=new T.Vector2(),zero=new T.Vector2(),p=new T.Vector3();tri.frustumCulled=false;sc.add(tri);let k=0,shot=null;
 // lite: 느린 기기에서 화면 효과를 줄였을 때도 부스트의 번짐은 남기고, 번지게 읽는 횟수만 줄인다
 // 길이 끊기지 않게, 첫 부스트 전에 한 번 그려 둔다
 const draw=()=>{renderer.getDrawingBufferSize(size);if(!shot||shot.image.width!==size.x||shot.image.height!==size.y){shot?.dispose();shot=new T.FramebufferTexture(size.x,size.y);shot.minFilter=shot.magFilter=T.LinearFilter;shot.colorSpace=T.NoColorSpace;u.shot.value=shot;}
  renderer.copyFramebufferToTexture(zero,shot);const was=renderer.autoClear,sh=renderer.shadowMap.autoUpdate;renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;renderer.render(sc,cam);renderer.autoClear=was;renderer.shadowMap.autoUpdate=sh;};
 return {get k(){return k;},rest(){k=0;},warm(){u.k.value=0;draw();},render(c,tall,camera,dt,on,lite){u.taps.value=lite?6:11;const want=on&&c&&c.boosting?(c.kick>0?.7:1):0;k+=(want-k)*Math.min(1,dt*(want>k?7.5:3.6));if(!on||!c)k=on?k:0;if(k<.02||!c)return;u.k.value=k*POWER.veil;u.time.value=(u.time.value+dt)%64;u.asp.value=camera.aspect;
  const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);p.set(c.x+fx*70,c.y+1.6,c.z+fz*70).project(camera);u.eye.value.set(clamp(p.x*.5+.5,.3,.7),clamp(p.y*.5+.5,.42,.72));
  p.set(c.x,c.y+.15+Math.abs(tall)*.45,c.z).applyMatrix4(camera.matrixWorldInverse);const z=Math.max(1.5,-p.z),h=1/Math.tan(camera.fov*Math.PI/360)*.5;p.applyMatrix4(camera.projectionMatrix);if(tall<0)u.car.value.set(-9,-9,.1,.1);else u.car.value.set(p.x*.5+.5,p.y*.5+.5,h/z*(1.7+tall*.18)/camera.aspect,h/z*(tall*.66+.85));draw();}};
}
root.RallyBoost={ON,POWER,PLACE,JET,nozzles,flames,veil};
})(globalThis);
