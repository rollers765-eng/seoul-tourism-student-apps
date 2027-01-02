/* 비와 눈. 빗줄기와 눈송이는 공중에 떠 있고 차가 그 사이를 지나가므로, 빠를수록 진행 방향에서 비스듬히 길게 다가온다.
   자리와 길이는 모두 그래픽 장치가 셈한다. 물리와 기록에는 닿지 않는다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
/* 어느 구역에 무엇이 내리는지. from·to: 구역의 몇 할에서 시작하고 그치는지(없으면 끝에서 끝까지), n: 양, fall: 떨어지는 빠르기(m/s), wind: 길을 가로지르는 바람, blur: 길게 번지는 시간(초),
   size: 굵기(m), lean: 차의 빠르기가 기울기에 얼마나 드러나는지(1이면 그대로. 빗줄기가 가로로 눕지 않게 줄인다), sky: 하늘이 흐려지는 정도와 빛깔, drift: 길 위로 깔리는 눈보라 */
const WEATHER={
 grand:{'도심':{kind:'rain',n:1,fall:15,wind:3.4,blur:.05,size:.015,lean:.42,sky:[.92,'#1b2140']}},
 jeju:{'한라산 눈길':{kind:'snow',from:.1,to:.9,n:1,fall:2.2,wind:5,blur:.016,size:.05,lean:.5,sky:[.74,'#c6d2df'],drift:1}},
 store:{'아이스크림 냉동고':{kind:'snow',n:.55,fall:1.2,wind:1.2,blur:.016,size:.032,lean:.5,sky:[0,'#000000'],drift:.5}}};
const PLAIN=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function make(scene,course,Q){
 const table=WEATHER[course.id];if(!table)return null;
 const zones=Object.keys(table).map(name=>{const t=course.track.filter(q=>q.name===name),a=t[0].d,b=t[t.length-1].d,z=table[name],l=b-a;return {...z,a:a+l*(z.from||0),b:a+l*(z.to??1),tone:new T.Color(z.sky[1])};});
 const fine=!!Q.post,N=fine?1700:1100,r=K.seeded(71),quad=new T.PlaneGeometry(2,1).translate(0,.5,0);
 const inst=(n,keys)=>{const g=new T.InstancedBufferGeometry();g.index=quad.index;g.setAttribute('position',quad.attributes.position);for(const k of keys){const a=new Float32Array(n*4);for(let i=0;i<a.length;i++)a[i]=r();g.setAttribute(k,new T.InstancedBufferAttribute(a,4));}return g;};
 const V=()=>({value:new T.Vector3()}),u={mid:V(),run:V(),vel:V(),car:V(),lamp:V(),way:V(),carV:V(),amt:{value:0},blur:{value:0},size:{value:.01},px:{value:.002},snow:{value:0},beam:{value:0},lit:{value:.9},time:{value:0},plane:{value:new T.Vector4()},pic:{value:null}};
 const g=inst(N,['seat','seed']),m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`attribute vec4 seat,seed;uniform vec3 mid,run,vel,car,lamp,carV;uniform float amt,blur,size,px,snow,beam,lit,time;varying vec2 q;varying float L;varying vec4 c;
  void main(){
   // 가까운 겹과 먼 겹. 먼 겹은 넓은 상자에 가늘게 깔려 깊이를 만든다
   float far=step(.6,seat.w),fv=.8+seed.x*.45;vec3 bx=mix(vec3(24.,9.5,26.),vec3(62.,26.,66.),far);
   float a1=time*(.9+seed.y)+seed.z*6.3;vec3 sway=snow*vec3(sin(a1)*.55,sin(a1*1.3)*.16,cos(a1*.8)*.55);
   vec3 at=seat.xyz*bx+run*fv+sway,o=mid+vec3(0.,far*6.,0.),box=(at-o)/bx;box=fract(box+.5)-.5;vec3 p=o+box*bx;
   float side=max(abs(box.x),abs(box.z));
   // 차에서 본 움직임만큼 뒤로 길게 잇는다
   vec3 rv=vel*fv-carV,t=p-rv*blur;vec4 a=viewMatrix*vec4(p,1.),b=viewMatrix*vec4(t,1.);b.z=min(b.z,-.3);
   float z=-a.z;vec2 sa=a.xy/max(z,.3),sb=b.xy/-b.z,dv=sb-sa;float l=length(dv);vec2 along=l>1e-4?dv/l:vec2(0.,1.),perp=vec2(-along.y,along.x);
   float w=size*(snow>.5?.55+seed.z*seed.z*1.5:.75+seed.z*.6),thin=px*z*(snow>.5?1.6:.7),wide=max(w,thin);wide=min(wide,z*(snow>.5?.0095:.005));
   L=l*z/wide;vec4 e=mix(a,b,position.y);float end=position.y*2.-1.;e.xy+=(perp*position.x+along*end)*wide*(-e.z/max(z,.3));
   q=vec2(position.x,mix(-1.,L+1.,position.y));
   float fade=smoothstep(.5,.4,side)*mix(smoothstep(1.,3.,z),smoothstep(11.,17.,z),far)*min(1.,w/thin*1.5+.35);
   vec3 D=p-lamp;float dl=length(D);vec2 h=normalize(car.xz);float cone=smoothstep(.9,.985,dot(D.xz/max(length(D.xz),.01),h))*smoothstep(26.,3.,dl)*beam;
   vec3 up=normalize(p-cameraPosition);
   // 눈은 하늘 앞에서는 희게, 흰 길 앞에서는 그늘진 푸른빛으로 보인다
   vec3 sn=mix(vec3(.60,.68,.80),vec3(1.06,1.09,1.14),smoothstep(-.06,.05,up.y)*(.55+.45*seed.w)+step(.8,seed.w)*.5),rn=mix(vec3(.36,.45,.68),vec3(.78,.86,1.),seed.w*seed.w)+vec3(1.15,.95,.66)*cone;
   c=vec4(mix(rn,min(sn,vec3(1.15)),snow)*lit,fade*(snow>.5?.95/(1.+L*.045):(.42+.40*seed.w+cone*.5)));
   if(seed.y>amt||z<.6||c.a<.02)gl_Position=vec4(0.,0.,2.,1.);else gl_Position=projectionMatrix*e;}`,
  fragmentShader:`uniform float snow;varying vec2 q;varying float L;varying vec4 c;void main(){float d=length(vec2(q.x,q.y-clamp(q.y,0.,L))),a=snow>.5?smoothstep(1.,.1,d):(1.-d*d)*smoothstep(L+1.,L*.35,q.y);a*=c.a;if(a<.012)discard;gl_FragColor=vec4(c.rgb,a);${PLAIN}`});
 const drops=new T.Mesh(g,m);drops.frustumCulled=false;drops.renderOrder=6;drops.visible=false;scene.add(drops);
 /* 길 위의 것: 비는 떨어져 튀는 물관, 눈은 바람에 쓸려 길을 건너는 눈보라 */
 const art=K.texture(K.canvas(256,64,c=>{c.fillStyle='#fff';
  // 오른쪽 칸: 길을 쓸고 가는 눈보라
  const R=K.seeded(5);for(let i=0;i<26;i++){const x=196+R()*56,y=6+R()*52,l=6+R()*9,a=.16+R()*.3,q=c.createRadialGradient(x,y,0,x,y,l);q.addColorStop(0,`rgba(255,255,255,${a})`);q.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=q;c.fillRect(193,0,62,64);}}),{srgb:false,repeat:false});u.pic.value=art;
 const M=fine?520:320,gg=inst(M,['seat']),floor=new T.Mesh(gg,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`attribute vec4 seat;uniform vec3 mid,run,way,lamp;uniform vec4 plane;uniform float amt,snow,time,beam,lit;varying vec2 v;varying vec4 c;varying vec3 b;
  float h(float n){return fract(sin(n*91.7)*4375.85);}
  void main(){float T=snow>.5?0.:time*(1.7+seat.w*2.)+seat.z*9.,life=fract(T),n=floor(T);vec2 B=snow>.5?vec2(40.,46.):vec2(24.,30.);
   vec2 s=snow>.5?seat.xy*B+run.xz*(1.5+seat.w*.8):vec2(h(n+seat.x*57.),h(n*1.7+seat.y*83.))*B;
   vec2 o=(fract((s-mid.xz)/B+.5)-.5)*B,w=mid.xz+o,d=w-plane.xy;float y=plane.z+dot(d,way.xz)*plane.w,lat=abs(d.x*way.z-d.y*way.x);vec3 p=vec3(w.x,y,w.y);
   float z=-(viewMatrix*vec4(p,1.)).z,edge=smoothstep(.5,.38,max(abs(o.x)/B.x,abs(o.y)/B.y))*smoothstep(2.,5.,z);vec4 e;
   if(snow>.5){float k=sin(seat.z*6.3+time*(.5+seat.w*.5))*.5+.5;vec2 dir=normalize(run.xz+way.xz*.01);vec2 g=w+dir*(position.y-.5)*(3.+seat.w*5.)+vec2(-dir.y,dir.x)*position.x*(.18+seat.z*.34);
    g+=vec2(-dir.y,dir.x)*sin(position.y*3.+time+seat.x*6.)*.3;p=vec3(g.x,plane.z+dot(g-plane.xy,way.xz)*plane.w+.12,g.y);e=viewMatrix*vec4(p,1.);v=vec2(.76+.23*position.y,.5+position.x*.46);c=vec4(seat.w<.5?vec3(.47,.58,.78):vec3(1.15,1.18,1.25),edge*k*(seat.w<.5?.62:1.)*smoothstep(9.5,7.,lat));}
   else{float g=h(n*2.3+seat.w*31.),q=.07+g*g*.2;b=vec3(life,h(n+seat.z*77.)*40.,g);e=viewMatrix*vec4(p,1.);e.xy+=vec2(position.x,position.y*1.9-.18)*q;v=vec2(position.x,position.y*1.9-.18);
    vec2 D=w-lamp.xz;c=vec4(vec3(.62,.72,.95)+vec3(.6,.5,.32)*beam*smoothstep(20.,4.,length(D)),edge*(.35+.6*h(n*3.1+seat.x*19.))*smoothstep(13.,10.,lat));}
   c.rgb*=lit;if(seat.x>amt||c.a<.02)gl_Position=vec4(0.,0.,2.,1.);else gl_Position=projectionMatrix*e;}`,
  fragmentShader:`uniform sampler2D pic;uniform float snow;varying vec2 v;varying vec4 c;varying vec3 b;
  float h(float n){return fract(sin(n*12.9898)*43758.5453);}
  void main(){float a=0.;if(snow>.5)a=texture2D(pic,v).a;else{
   // 물방울 하나하나가 제각기 튀어 올랐다 떨어진다. 바닥에는 얇은 물결이 퍼지며 옅어진다
   float t=b.x;for(int i=0;i<6;i++){float k=b.y+float(i)*3.17,x=(h(k)-.5)*2.,u=(.9+h(k+1.3)*2.6),s=t*(.8+h(k+2.1)*.7);vec2 o=vec2(x*s*(.55+.45*b.z),u*s-2.9*s*s),f=v-o;float z=.045+.1*h(k+4.7)*(1.-t*.6);f.y*=.72;a+=smoothstep(z,z*.15,length(f))*step(0.,o.y+.05)*(.35+.65*h(k+5.9));}
   float w=.12+t*.8,e=length(vec2(v.x,v.y*4.2));a+=(smoothstep(.16,0.,abs(e-w))*.3+smoothstep(w,0.,e)*.22)*(1.-t);a*=smoothstep(1.,.55,t)*smoothstep(0.,.06,t);}
   a=min(a,1.)*c.a;if(a<.012)discard;gl_FragColor=vec4(c.rgb,a);${PLAIN}`}));
 floor.material.uniforms=u;floor.frustumCulled=false;floor.renderOrder=3;floor.visible=false;scene.add(floor);
 const look=new T.Vector3(),vel=new T.Vector3();let now=null,clock=0,k=0;
 return {hide:[drops,floor],rain:0,
  update(dt,car,camera,world,calm){
   clock+=dt;const d=car.d;let z=zones.find(q=>d>q.a-60&&d<q.b+60);if(z)now=z;const FX=root.RallyShine.FX;
   k=z?smooth((d-z.a)/70)*smooth((z.b-d)/70):0;const q=now||zones[0],show=k*q.n*(calm?.6:1)*(FX.n<2?.55:1)/* 화면 움직임을 줄여도 비와 눈은 옅게 내린다 */;this.rain=q.kind==='rain'?k:0;
   const sky=world.sky&&world.sky.mat.uniforms;if(sky&&sky.gloom){const over=z?smooth((d-z.a+60)/160)*smooth((z.b+60-d)/160):0;sky.gloom.value=over*q.sky[0];sky.murk.value.copy(q.tone);}
   drops.visible=show>.01;floor.visible=show>.01&&FX.n>0&&(q.kind==='rain'||!!q.drift);if(!drops.visible)return;
   // 바람은 길을 가로지르며 세졌다 잦아든다
   const gust=.75+.45*Math.sin(clock*.55)+.2*Math.sin(clock*1.7+1),snow=q.kind==='snow';u.vel.value.set(q.wind*gust,-q.fall,q.wind*gust*.45);u.run.value.addScaledVector(u.vel.value,dt);
   vel.set(car.vx||0,car.vy||0,car.vz||0);vel.multiplyScalar(q.lean);u.carV.value.lerp(vel,Math.min(1,dt*9));camera.getWorldDirection(look);const h=Math.hypot(look.x,look.z)||1,p=camera.position;u.mid.value.set(p.x+look.x/h*11,p.y+1.2,p.z+look.z/h*11);
   const a=course.at(d),b=course.at(Math.min(course.length-1,d+18)),run=Math.hypot(b.x-a.x,b.z-a.z)||1;u.way.value.set((b.x-a.x)/run,0,(b.z-a.z)/run);u.plane.value.set(a.x,a.z,a.h+.1,(b.h-a.h)/run);
   const fx=Math.sin(car.yaw),fz=Math.cos(car.yaw);u.car.value.set(fx,0,fz);u.lamp.value.set(car.x+fx*1.6,car.y+.7,car.z+fz*1.6);
   u.amt.value=show;u.blur.value=q.blur;u.size.value=q.size;u.snow.value=snow?1:0;u.lit.value=fine?snow?1:.55:.9;u.beam.value=snow?0:1;u.time.value=clock%600;u.px.value=2/(camera.projectionMatrix.elements[5]*innerHeight);
  },
  dispose(){for(const o of [drops,floor]){scene.remove(o);o.geometry.dispose();o.material.dispose();}art.dispose();}};
}
root.RallyWeather={make,WEATHER};
})(globalThis);
