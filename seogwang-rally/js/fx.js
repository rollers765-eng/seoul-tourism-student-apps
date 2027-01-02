/* 빛 번짐과 색 보정, 흙먼지, 바퀴 자국, 꽃잎 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit;
/* 코스별 색감. low: 어두운 곳, high: 밝은 곳에 곱하는 색, sat: 진하기, gain: 전체 밝기(가벼운 화질에도 먹는다) */
const GRADE={base:{low:[.96,.99,1.06],high:[1.05,1,.94],sat:1.13},
 school:{low:[.95,1,1.06],high:[1.06,1.01,.93],sat:1.17,gain:1.03},alley:{low:[1,.95,1.07],high:[1.1,.99,.87],sat:1.16,gain:1},grand:{low:[.9,.97,1.16],high:[1.06,1,.95],sat:1.2,gain:1.05},
 meadow:{low:[1.01,.95,1.1],high:[1.05,.99,1],sat:1.16,gain:1.02},skyport:{low:[.92,1,1.1],high:[1.03,1.01,.98],sat:1.17,gain:1.02},store:{low:[1.05,.97,.98],high:[1.07,1,.9],sat:1.15,gain:1.01},jeju:{low:[.92,1.02,1.06],high:[1.07,1.02,.91],sat:1.18,gain:1.03}};
/* 가벼운 화질의 코스별 색감. 화면을 한 번 더 그리지 않고, 점의 색을 정하는 마지막 셈에 넣는다. 노출 값의 열 자리에 코스 차례를 실어 보낸다(0은 차고: 그대로) */
const LOOKS=Object.keys(GRADE).filter(k=>k!=='base');
if(T?.ShaderChunk){const v=a=>`vec3(${a.map(x=>x.toFixed(3)).join()})`;const L=LOOKS.map(k=>GRADE[k]),N=L.length+1,arr=(k,n,f)=>`const ${k} ${n}[${N}]=${k}[${N}](${f});`;T.ShaderChunk.tonemapping_pars_fragment=T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',`${arr('vec3','TLO',['vec3(1.)',...L.map(g=>v(g.low))])}${arr('vec3','THI',['vec3(1.)',...L.map(g=>v(g.high))])}${arr('float','TSA',['1.',...L.map(g=>g.sat.toFixed(3))])}
vec3 CustomToneMapping( vec3 color ){
 int n=int(toneMappingExposure*.1+.001);float e=toneMappingExposure-float(n)*10.,l=dot(color,vec3(.22,.7,.08));
 if(n>0)color=max(mix(vec3(l),color,TSA[n]),0.)*mix(TLO[n],THI[n],smoothstep(0.,.8,l));
 const mat3 A=mat3(vec3(.59719,.07600,.02840),vec3(.35458,.90834,.13383),vec3(.04823,.01566,.83777)),B=mat3(vec3(1.60475,-.10208,-.00327),vec3(-.53108,1.10813,-.07276),vec3(-.07367,-.00605,1.07602));
 return saturate(B*RRTAndODTFit(A*(color*e/.6)));}`);}
// 거친 면(잎, 흙, 벽, 길)은 비치는 빛과 둘레 빛이 거의 같아서, 이미 읽은 둘레 빛을 그대로 쓴다. 눈에 띄지 않으면서 그리는 일이 준다
if(T?.ShaderChunk)T.ShaderChunk.lights_fragment_maps=T.ShaderChunk.lights_fragment_maps.replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );','#if defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV ) && defined( RE_IndirectDiffuse )\n if(material.roughness>.79)radiance+=iblIrradiance*RECIPROCAL_PI;else radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);\n#else\n radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);\n#endif');
function makePost(renderer,on,samples=4){
 const base=renderer.toneMappingExposure,light=s=>{renderer.toneMappingExposure=base*(s.userData.grade?.gain||1);};
 // 셰이더를 한꺼번에 맡겨 두고 모두 끝나기를 기다린다. 하나씩 그리면서 만들면 그동안 화면이 멈추고 몇 배 더 걸린다. 그림자용도 이때 빛이 정해져 두 벌 만들지 않는다
 // list: [장면, 카메라, 그리는 곳]. 'main' 경주 화면, 'off' 화면 밖 그림, 'out' 마지막 화면. 그리는 곳에 따라 셰이더가 다르다
 const ready=async(main,list,say=()=>{})=>{const was=renderer.getRenderTarget(),off=new T.WebGLRenderTarget(1,1);for(const [s,c,to] of list){renderer.setRenderTarget(to==='out'?null:to==='off'?off:main);renderer.compile(s,c);}renderer.setRenderTarget(was);off.dispose();const all=[...renderer.info.programs],t=performance.now();let left=all;while((left=left.filter(p=>!p.isReady())).length&&performance.now()-t<30000){say(1-left.length/all.length);await new Promise(r=>setTimeout(r,30));}};
 if(!on)return {setSize(){},ready:(list,say)=>ready(null,list,say),render(s,c){light(s);renderer.toneMappingExposure+=10*(1+LOOKS.findIndex(k=>GRADE[k]===s.userData.grade));renderer.render(s,c);}};
 const rt=(w,h,o={})=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false,...o}),main=rt(4,4,{samples,depthBuffer:true,depthTexture:new T.DepthTexture(4,4)}),lv=[0,1,2,3,4].map(()=>[rt(4,4),rt(4,4)]);
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),tri=new T.Mesh(new T.PlaneGeometry(2,2)),sc=new T.Scene();tri.frustumCulled=false;sc.add(tri);
 const V='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',mk=(f,u)=>new T.ShaderMaterial({vertexShader:V,fragmentShader:'varying vec2 v;uniform sampler2D a;uniform vec2 px;'+f,uniforms:{a:{value:null},px:{value:new T.Vector2()},...u},depthTest:false,depthWrite:false});
 const down=mk('uniform float cut;void main(){vec3 c=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec3 s=min(texture2D(a,v+vec2(i,j)*px).rgb,vec3(14.));float l=max(s.r,max(s.g,s.b));c+=s*(cut>0.?smoothstep(cut,cut+1.3,l):1.);}gl_FragColor=vec4(c/9.,1.);}',{cut:{value:0}});
 const up=mk('uniform sampler2D b;void main(){vec3 c=vec3(0.);c+=texture2D(a,v+px*vec2(1,1)).rgb+texture2D(a,v+px*vec2(-1,1)).rgb+texture2D(a,v+px*vec2(1,-1)).rgb+texture2D(a,v-px).rgb;c+=2.*(texture2D(a,v+px*vec2(1,0)).rgb+texture2D(a,v-px*vec2(1,0)).rgb+texture2D(a,v+px*vec2(0,1)).rgb+texture2D(a,v-px*vec2(0,1)).rgb)+4.*texture2D(a,v).rgb;gl_FragColor=vec4(c/16.*.9+texture2D(b,v).rgb,1.);}',{b:{value:null}});
 /* 물체마다 번지는 속도감. 점마다 깊이로 세상 속 자리를 되찾아 바로 앞 화면의 자리와 견준다. 차 둘레의 점은 그 차가 움직인 만큼을 빼므로, 나란히 달리는 차는 또렷하고 스쳐 가는 것만 번진다 */
 const fin=mk(`uniform sampler2D b,z;uniform float speed,sat,shut;uniform vec3 low,high;uniform mat4 inv,was;uniform int many;uniform vec4 car[8];uniform vec3 went[8];
 vec2 flow(vec2 p,out float w){float d=texture2D(z,p).r;vec4 q=inv*vec4(vec3(p,d)*2.-1.,1.);vec3 g=q.xyz/q.w;w=q.w;for(int i=0;i<8;i++){if(i>=many)break;vec3 e=g-car[i].xyz;if(dot(e,e)<car[i].w){g-=went[i];break;}}vec4 o=was*vec4(g,1.);return p-(o.xy/o.w*.5+.5);}
 void main(){vec2 c=v-.5;float r=dot(c,c);vec3 k=texture2D(a,v).rgb;
  if(speed>.01){float w0,w1;vec2 f=flow(v,w0)*shut*min(1.,speed*1.4);float l=length(f*vec2(1.6,1.));f*=min(1.,.045/max(l,1e-5));if(l>.0015){float n=1.,j=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5;for(int i=0;i<7;i++){vec2 p=clamp(v+f*((float(i)+j)/6.-.5),.001,.999);vec2 h=flow(p,w1);float m=length(h*shut*vec2(1.6,1.))>l*.35?1.:.0;k+=texture2D(a,p).rgb*m;n+=m;}k/=n;}}
  k+=texture2D(b,v).rgb*.11;k*=1.-r*.52;float l=dot(k,vec3(.22,.7,.08));k=mix(vec3(l),k,sat);k*=mix(low,high,smoothstep(0.,.8,l));gl_FragColor=vec4(max(k,0.),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`,{b:{value:null},speed:{value:0},z:{value:main.depthTexture},shut:{value:1},inv:{value:new T.Matrix4()},was:{value:new T.Matrix4()},many:{value:0},car:{value:Array.from({length:8},()=>new T.Vector4(0,-1e5,0,0))},went:{value:Array.from({length:8},()=>new T.Vector3())},sat:{value:1.13},low:{value:new T.Vector3()},high:{value:new T.Vector3()}});
 const now=new T.Matrix4(),prev=new T.Matrix4(),ahead=new T.Vector3(),seen=[];let old=null;
 const pass=(m,src,dst)=>{m.uniforms.a.value=src.texture;m.uniforms.px.value.set(1/src.width,1/src.height);tri.material=m;renderer.setRenderTarget(dst);renderer.render(sc,cam);};
 const own=(...l)=>{const s=new T.Scene();for(const m of l)s.add(new T.Mesh(tri.geometry,m));return s;},mine=[[own(down,up),cam,'off'],[own(fin),cam,'out']];
 return {ready:(list,say)=>ready(main,[...list,...mine],say),setSize(w,h){main.setSize(w,h);lv.forEach((p,i)=>p.forEach(t=>t.setSize(Math.max(2,w>>(i+1)),Math.max(2,h>>(i+1)))));},
  render(s,c,speed=0,cars=null,dt=1/60){if(!cars)speed=0;{const F=fin.uniforms;c.updateMatrixWorld();now.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);if(old===s&&speed){F.was.value.copy(prev);F.inv.value.copy(now).invert();F.shut.value=Math.min(1.6,.021/Math.max(dt,.004));/* 화면에 나오는 가까운 차만 점마다 견준다. 110m 밖은 번짐이 점 하나에도 못 미친다 */let n=0;const q=c.position;c.getWorldDirection(ahead);cars.forEach((k,i)=>{if(i>7)return;const e=seen[i]||(seen[i]=new T.Vector3(k.x,k.y,k.z)),X=k.x-q.x,Y=k.y-q.y,Z=k.z-q.z;if(X*X+Y*Y+Z*Z<12100&&X*ahead.x+Y*ahead.y+Z*ahead.z>-3){const w=F.went.value[n].set(k.x-e.x,k.y-e.y,k.z-e.z);if(w.lengthSq()>25)w.set(0,0,0);F.car.value[n++].set(k.x,k.y+.9,k.z,7.6);}e.set(k.x,k.y,k.z);});F.many.value=n;}else{speed=0;seen.length=0;}old=s;prev.copy(now);}
   const G=s.userData.grade||GRADE.base,U=fin.uniforms;light(s);U.sat.value=G.sat;U.low.value.set(...G.low);U.high.value.set(...G.high);renderer.setRenderTarget(main);renderer.render(s,c);down.uniforms.cut.value=1.15;pass(down,main,lv[0][0]);down.uniforms.cut.value=0;for(let i=1;i<5;i++)pass(down,lv[i-1][0],lv[i][0]);let last=lv[4][0];for(let i=3;i>=0;i--){up.uniforms.b.value=lv[i][0].texture;pass(up,last,lv[i][1]);last=lv[i][1];}fin.uniforms.b.value=last.texture;fin.uniforms.speed.value=speed;pass(fin,main,null);}};
}
/* 먼지·돌·물방울. 늘 카메라를 보는 네모에 뭉게 무늬를 입히고, 땅에 닿는 쪽과 카메라에 가까운 것은 서서히 흐려져 잘린 자국이 없다 */
function sheet(scene,cap,add=false,map=null){
 if(!map)map=K.texture(K.canvas(128,128,g=>{
 const grad=g.createRadialGradient(64,64,0,64,64,64);
 for(const [r,a] of [[0,1],[.12,.91],[.32,.62],[.56,.27],[.78,.08],[1,0]])
  grad.addColorStop(r,'rgba(255,255,255,'+a+')');
 g.fillStyle=grad;g.fillRect(0,0,128,128);
}),{repeat:false,srgb:false});
 const g=new T.BufferGeometry(),ix=[];
 function attr(k,d){const a=new T.BufferAttribute(new Float32Array(cap*4*d),d);
  g.setAttribute(k,a);return a}
 const P=attr('position',3),U=attr('uv',2),C=attr('color',4);
 for(let i=0;i<cap*4;i+=4){
  ix.push(i,i+2,i+1,i+1,i+2,i+3);
  for(let j=0;j<4;j++)U.setXY(i+j,j&1,j>>1);
 }
 g.setIndex(ix);
 const m=new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,
  blending:add?T.AdditiveBlending:T.NormalBlending,depthWrite:false,
  side:T.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-2});
 const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=add?4:1;
 scene.add(o);let n=0;
 function put(x,y,z,a,w,h,r,b,c,alpha,p=0){
  if(n>=cap||alpha<=0)return;
  const s=Math.sin(a),k=Math.cos(a);
  for(let j=0;j<4;j++){
   const u=((j&1)-.5)*w,v=((j>>1)-.5)*h,t=v*Math.cos(p),i=n*4+j;
   P.setXYZ(i,x+k*u+s*t,y+v*Math.sin(p),z-s*u+k*t);
   C.setXYZW(i,r,b,c,alpha);
  }n++;
 }
 function end(){o.visible=n>0;g.setDrawRange(0,n*6);P.needsUpdate=C.needsUpdate=true}
 g.setDrawRange(0,0);o.visible=false;
 return {map,mesh:o,put,start(){n=0},end,reset(){n=0;end()},
  dispose(){scene.remove(o);g.dispose();m.dispose()}};
}
const KIND={puff:0,chip:2,drop:3};
/* 구간마다 떠다니는 것. n: 수(꽃잎 기준 배수), move: 떨어지는 빠르기·바람 둘·흔들림, cap: 눈앞에서 커지는 한계, fog: 그 구간의 먼 공기 빛깔과 거리 */
const DOT={petal:c=>{c.fillStyle='#ffd0de';c.rotate(.6);c.beginPath();c.ellipse(0,0,12,7,0,0,7);c.fill();c.fillStyle='#fff0f4';c.beginPath();c.ellipse(-2,-1,7,4,0,0,7);c.fill();},
 leaf:c=>{c.fillStyle='#e8a63a';c.beginPath();c.moveTo(0,11);c.quadraticCurveTo(-15,2,-11,-8);c.quadraticCurveTo(0,-13,11,-8);c.quadraticCurveTo(15,2,0,11);c.fill();c.fillStyle='#f7cf6a';c.beginPath();c.ellipse(0,-4,7,4,0,0,7);c.fill();},
 seed:c=>{c.strokeStyle='#fffaf0';c.lineWidth=2.4;for(let i=0;i<7;i++){c.beginPath();c.moveTo(0,4);c.lineTo(Math.cos(-.35-i*.41)*13,4+Math.sin(-.35-i*.41)*13);c.stroke();}c.fillStyle='#d9c9a0';c.fillRect(-1.5,3,3,10);},
 canola:c=>{c.fillStyle='#ffd83a';for(let i=0;i<4;i++){c.rotate(1.571);c.beginPath();c.ellipse(0,-6,5,6,0,0,7);c.fill();}},
 mote:c=>{c.fillStyle='#fff2d2';c.beginPath();c.arc(0,0,6,0,7);c.fill();},
 spore:c=>{c.fillStyle='#ffe98a';c.beginPath();c.arc(0,0,8,0,7);c.fill();c.fillStyle='#fffbe0';c.beginPath();c.arc(0,0,4,0,7);c.fill();}},
 dot=k=>{const t=K.texture(K.canvas(32,32,c=>{c.translate(16,16);DOT[k](c);}),{repeat:false});t.generateMipmaps=false;t.minFilter=T.LinearFilter;return t;},
 kind=(map,o={})=>({map,n:1,move:[.85,1.7,.8,1.2],size:.13,cap:.06,...o}),off={n:0,move:[0,0,0,0]},
 AIR=(()=>{const petal=kind('petal'),seeds=kind('seed',{n:.9,size:.17,move:[.25,1.5,.5,1.6]}),none=off;return {petal,
  alley:{all:kind('leaf',{n:.45,size:.15,move:[1.1,1.3,.7,1.5]})},
  grand:{'서광대교':none,'도심':{...off,fog:['#2c3457',110,1000]},'서광터널':none},
  meadow:{all:seeds,'버섯 숲':kind('spore',{n:1.1,size:.1,cap:.04,move:[-.35,.5,.3,1.4],fog:['#c9b2f2',150,1150]}),'무지개 다리':none,'별빛 여울':kind('spore',{n:.9,size:.09,cap:.04,move:[-.3,.4,.2,1.2]})},
  skyport:{'수하물 처리장':none,'출발층':none,'지하차도':none,'구름 언덕':kind('mote',{n:1.2,size:.12,cap:.04,move:[-.2,2.2,.6,1]}),'하늘 대교':none},
  store:{all:none,'매점 앞 줄':petal,'아이스크림 냉동고':{...off,fog:['#dcefff',170,1300]}},
  jeju:{all:kind('canola',{n:.7,size:.12,move:[.7,2.4,1,1.2]}),'모래 해변길':none,'삼나무 터널':kind('mote',{n:.7,size:.07,cap:.03,move:[.15,.3,.2,.9],fog:['#b7cdb8',150,1500]}),'한라산 눈길':{...off,fog:['#d5e0ea',80,850]}/* 비와 눈은 weather.js */,'바람의 오름':{...seeds,n:1.3,move:[.3,4.4,1.6,1.8],fog:['#ecd9b4',240,1900]},'검은 바위 해안':none,'현무암 해안도로':none}};})();
function makeParticles(scene,quality,reduced,course){
 const M0=quality.particles,N=M0+(course&&course.id==='jeju'?M0<=300?170:260:0),A=new T.InstancedBufferAttribute(new Float32Array(N*4),4),B=new T.InstancedBufferAttribute(new Float32Array(N*4),4),C=new T.InstancedBufferAttribute(new Float32Array(N*4),4),g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1);
 g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('at',A);g.setAttribute('tint',B);g.setAttribute('more',C);for(const a of [A,B,C])a.setUsage(T.DynamicDrawUsage);
 // 그림 네 칸: 뭉게먼지 둘, 돌조각, 물방울
 const art=K.texture(K.canvas(256,256,c=>{const r=K.seeded(3),blob=(x,y,s,a)=>{const q=c.createRadialGradient(x,y,0,x,y,s);for(const [t,k] of [[0,1],[.35,.72],[.7,.22],[1,0]])q.addColorStop(t,`rgba(255,255,255,${a*k})`);c.fillStyle=q;c.fillRect(x-s,y-s,s*2,s*2);};
  for(const ox of [0,128])for(let i=0;i<46;i++){const a=r()*7,d=Math.sqrt(r())*34,z=9+r()*17*(1-d/50);blob(ox+64+Math.cos(a)*d,64+Math.sin(a)*d,z,.2+r()*.16);}
  c.fillStyle='#fff';c.beginPath();[[64,158],[92,170],[104,200],[80,226],[42,218],[26,186]].forEach(p=>c.lineTo(...p));c.fill();blob(192,192,40,1);blob(180,206,24,1);}),{srgb:false,repeat:false});
 const m=new T.ShaderMaterial({uniforms:{map:{value:art}},transparent:true,depthWrite:false,vertexShader:`attribute vec4 at,tint,more;varying vec4 c;varying vec3 w;varying vec2 v,q;void main(){c=tint;float s=sin(more.x),k=cos(more.x);vec2 p=position.xy*at.w;if(more.w>.5)p*=vec2(2.3,.47);
p=vec2(p.x*k-p.y*s,p.x*s+p.y*k);vec4 e=viewMatrix*vec4(at.xyz,1.);e.xy+=p;c.a*=smoothstep(.4,2.4,-e.z);
  vec3 up=vec3(viewMatrix[1][0],viewMatrix[1][1],viewMatrix[1][2]);w=vec3(at.y+dot(up.xy,p)-more.z,at.w,more.y);v=(position.xy+.5+vec2(mod(more.y,2.),1.-floor(more.y/2.)))*.5;q=p/at.w;gl_Position=projectionMatrix*e;}`,
  fragmentShader:`uniform sampler2D map;varying vec4 c;varying vec3 w;varying vec2 v,q;void main(){float a=texture2D(map,v).a*c.a;if(w.z<1.5)a*=smoothstep(-.02,.12+w.y*.28,w.x);if(a<.004)discard;gl_FragColor=vec4(c.rgb*(w.z<2.5?.86+q.y*.42:1.),a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=5;scene.add(mesh);const live=Array.from({length:N},()=>({t:1}));const level=M0<=300?0:M0<=440?1:2,W=Math.min(M0>>1,[60,140,240][level]),H=Math.min(M0>>2,[6,14,24][level]);
const start=[0,N-H-W,N-H],stop=[N-H-W,N-H,N],cursor=start.slice();
let busy=0;
function reset(){
 for(const p of live)p.t=1;
 busy=g.instanceCount=0;mesh.visible=false;
 for(let i=0;i<3;i++)cursor[i]=start[i];
}
 function spawn(x,y,z,vx,vy,vz,s0,s1,life,rgb,a,kind=0,ground=-1e4,lane=0){const p=live[cursor[lane]++];
if(cursor[lane]===stop[lane])cursor[lane]=start[lane];
p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.s0=s0;p.s1=s1;p.life=life;p.rgb=rgb;p.a=a;p.kind=kind||(Math.random()<.5?0:1);p.ground=ground;p.t=0;p.rot=Math.random()*7;p.turn=(Math.random()-.5)*(kind===2?18:1.1);}
 // 공기: 꽃잎·풀씨·눈·비가 카메라 둘레를 돌며 되풀이된다. 모두 점 한 덩어리라 종류가 바뀌어도 그리는 횟수는 같다
 const PN=quality.petals,NMAX=Math.round(PN*2.4),pp=new Float32Array(NMAX*3),pg=new T.BufferGeometry(),r=K.seeded(12),seed=Array.from({length:NMAX},()=>[r()*60,r()*18,r()*60,r()*6]);pg.setAttribute('position',new T.BufferAttribute(pp,3).setUsage(T.DynamicDrawUsage));
 const cap={value:.06},pm=new T.Points(pg,new T.PointsMaterial({map:dot('petal'),size:.13,alphaTest:.4,transparent:false}));pm.frustumCulled=false;pm.material.onBeforeCompile=s=>{s.uniforms.cap=cap;s.vertexShader='uniform float cap;\n'+s.vertexShader.replace('#include <logdepthbuf_vertex>','gl_PointSize=min(gl_PointSize,scale*cap);\n#include <logdepthbuf_vertex>');};pm.material.air_petal=pm.material.map;if(PN)scene.add(pm);let clock=0,air=null,amount=0,hint,jump=false;
 const fog=scene.fog,clear=fog&&{c:fog.color.clone(),n:fog.near,f:fog.far},tone=new T.Color();
 const zoneAir=cam=>{let q=course.nearest(cam.x,cam.z,hint);jump=q.dist>40;if(jump)q=course.nearest(cam.x,cam.z);hint=q.i;const Z=AIR[course.id]||{};return course.at(q.d).name in Z?Z[course.at(q.d).name]:Z.all||AIR.petal;};
 /* 그림은 재질에 달아 두어, 코스를 치울 때 함께 비워진다 */const dress=()=>{if(!air.map)return;const m=pm.material,k='air_'+air.map;m.map=m[k]||(m[k]=dot(air.map));m.size=air.size;cap.value=air.cap;m.color.setScalar(quality.post&&air.dim||1);},clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const wrap=(v,c,S=60)=>c-S/2+((v-c+S/2)%S+S)%S;
 return {mesh,air:pm,reset,get crowded(){return busy>=N*.8},spawn,update(dt,cam){clock+=dt;let n=0;
  for(const p of live){if(reduced()&&p.kind===2&&p.rgb?.[0]>3)p.t=1;if(p.t>=1)continue;p.t+=dt/p.life;if(p.t>=1)continue;const hard=p.kind>1,drag=1-dt*(hard?.5:1.25);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vx*=drag;p.vz*=drag;p.rot+=p.turn*dt;
   if(hard){p.vy-=9.8*dt;if(p.y<p.ground&&p.vy<0){if(p.kind===3)p.t=Math.max(p.t,.9);p.y=p.ground;p.vy*=-.36;p.vx*=.55;p.vz*=.55;p.turn*=.5;}}else p.vy*=1-dt*1.5;
   const o=n*4,k=p.t,fade=hard?Math.min(1,(1-k)*5):Math.min(1,k*20)*(1-k)*(1-k*.45);A.array[o]=p.x;A.array[o+1]=p.y;A.array[o+2]=p.z;A.array[o+3]=p.s0+(p.s1-p.s0)*(1-(1-k)*(1-k));B.array[o]=p.rgb[0];B.array[o+1]=p.rgb[1];B.array[o+2]=p.rgb[2];B.array[o+3]=p.a*fade;C.array[o]=p.rot;C.array[o+1]=p.kind;C.array[o+2]=p.ground;C.array[o+3]=level&&p.kind===2&&p.rgb[0]>3?1:0;
n++;}
  busy=g.instanceCount=n;mesh.visible=n>0;for(const a of [A,B,C])a.needsUpdate=n>0;
  for(const [o,c,far] of scene.userData.roadside||[])o.visible=Math.hypot(c.x-cam.x,c.z-cam.z)<far;
  if(!course)return;const want=zoneAir(cam);if(!air||jump){air=want;amount=1;dress();}
  // 구간이 바뀌면 지금 것을 줄여 없앤 뒤 새것을 늘린다
  amount=clamp(amount+(want===air?dt:-dt)*1.1,0,1);if(amount<=0){air=want;dress();}
  const F=want.fog;if(clear){tone.set(F?F[0]:clear.c);const k=jump?1:Math.min(1,dt*.7);fog.color.lerp(tone,k);fog.near+=((F?F[1]:clear.n)-fog.near)*k;fog.far+=((F?F[2]:clear.f)-fog.far)*k;}
  const few=root.RallyShine&&root.RallyShine.FX.n<2?.55:1,count=Math.round(Math.min(PN*(air.n||0),NMAX,quality.post?560:420)*amount*few),on=count>0&&!reduced();pm.visible=on;if(!on)return;pg.setDrawRange(0,count);const [fall,wx,wz,sway]=air.move,H=air.tall||14,S=air.wide||60;
  for(let i=0;i<count;i++){const s=seed[i],v=.75+s[3]*.083;pp[i*3]=wrap(s[0]+clock*wx*v+Math.sin(clock+s[3])*sway,cam.x,S);pp[i*3+1]=cam.y-5+((s[1]-clock*fall*v)%H+H)%H;pp[i*3+2]=wrap(s[2]+clock*wz*v+Math.cos(clock*.8+s[3])*sway,cam.z,S);}pg.attributes.position.needsUpdate=true;}};
}
/* 바퀴 자국: 달린 방향에 수직인 띠를 잇는다. 가장자리는 무늬로 흐리고, 오래된 것부터 서서히 옅어진다 */
const RUT={snow:[.42,.5,.62,.55],sand:[.34,.26,.15,.6],scoria:[.13,.045,.03,.7],cloud:[.42,.52,.74,.5],road:[.018,.018,.02,.85],brick:[.05,.035,.03,.75],cement:[.05,.05,.052,.75],dirt:[.15,.09,.045,.72],grass:[.12,.085,.035,.75],deep:[1,1,1,.95],wet:[.05,.05,.06,.5]};
/* 눈에 파인 바퀴 자국: 눌려 푸르스름한 골, 옆으로 밀려 오른 하얀 턱, 바퀴 무늬. 개수를 넘으면 오래된 것부터 지워진다 */
const DEEP=c=>{const d=c.createImageData(64,128),r=K.seeded(21);for(let y=0;y<128;y++)for(let x=0;x<64;x++){const u=Math.abs(x-31.5)/32,i=(y*64+x)*4,wob=.03*Math.sin(y*.49)+.02*Math.sin(y*1.13),in1=Math.max(0,Math.min(1,(.66+wob-u)/.10)),lip=Math.exp(-(((u-.80-wob)/.10)**2)),tread=((y+Math.abs(x-31.5)*.7)%16<7?1:0)*in1,n=r();
 d.data[i]=255*(lip>in1?1:.42+.13*tread+.05*n);d.data[i+1]=255*(lip>in1?1:.53+.12*tread+.05*n);d.data[i+2]=255*(lip>in1?1:.72+.10*tread+.04*n);d.data[i+3]=255*Math.min(1,in1*(.74+.14*tread)+lip*.62)*Math.min(1,(1-u)*9);}c.putImageData(d,0,0);};
function makeSkids(scene,{N=1800,old=500,art=null}={}){
 const g=new T.BufferGeometry(),at=(k,n)=>{const a=new T.BufferAttribute(new Float32Array(N*4*n),n);a.setUsage(T.DynamicDrawUsage);g.setAttribute(k,a);return a;},P=at('position',3),C=at('color',4),U=at('uv',2),S=at('born',1),idx=[];for(let i=0;i<N;i++)idx.push(i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3);g.setIndex(idx);
 const map=K.texture(K.canvas(64,128,art||(c=>{const d=c.createImageData(64,128),r=K.seeded(8);for(let y=0;y<128;y++)for(let x=0;x<64;x++){const e=Math.min(1,Math.min(x,63-x)/13),i=(y*64+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=255;d.data[i+3]=255*e*e*(3-2*e)*(.66+.34*r())*(.8+.2*Math.cos(x*.62));}c.putImageData(d,0,0);})),{srgb:!!art}),head={value:0};
 const mat=new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,side:T.DoubleSide,forceSinglePass:true});mat.onBeforeCompile=s=>{s.uniforms.head=head;s.vertexShader='attribute float born;uniform float head;\n'+s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nvColor.a*=clamp(('+N+'.-head+born)/'+old+'.,0.,1.);');};mat.customProgramCacheKey=()=>'skid'+N+'|'+old;
 const m=new T.Mesh(g,mat);m.frustumCulled=false;m.renderOrder=1;scene.add(m);let n=0;const last=new Map();
 return {mesh:m,mark(key,x,z,dx,dz,y,a,kind,w=.12,every=.4){if(a<.03){last.delete(key);return;}const L=last.get(key),gap=L?Math.hypot(L.x-x,L.z-z):9;if(gap<every)return;const q=[x-dz*w,y,z+dx*w,x+dz*w,y,z-dx*w],k=RUT[kind]||RUT.road,run=(L?L.run:0)+gap*.7;
   if(gap<3){const i=n%N;n++;head.value=n;P.array.set([...L.q,...q],i*12);C.array.set([...L.c,...L.c,k[0],k[1],k[2],k[3]*a,k[0],k[1],k[2],k[3]*a],i*16);U.array.set([0,L.run,1,L.run,0,run,1,run],i*8);S.array.fill(n,i*4,i*4+4);for(const b of [P,C,U,S]){b.addUpdateRange(i*4*b.itemSize,4*b.itemSize);b.needsUpdate=true;}}
   last.set(key,{x,z,q,run,c:[k[0],k[1],k[2],gap<3?k[3]*a:0]});},
  clear(){C.array.fill(0);C.clearUpdateRanges();C.needsUpdate=true;last.clear();}};
}
/* 차 바로 아래의 짙은 그늘. 눈밭은 밝아서 차가 떠 보이기 쉬워, 차체 아래와 바퀴 닿는 곳을 어둡게 눌러 준다 */
function makeGround(scene){
 const map=K.texture(K.canvas(64,64,g=>{const d=g.createImageData(64,64);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const q=(v,e)=>{const k=Math.max(0,Math.min(1,(1-Math.abs(v-31.5)/32)/e));return k*k*(3-2*k);},i=(y*64+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=255;d.data[i+3]=255*q(x,.42)*q(y,.30);}g.putImageData(d,0,0);}),{repeat:false,srgb:false}),S=sheet(scene,48,false,map);S.mesh.renderOrder=2;
 return {mesh:S.mesh,reset:S.reset,begin:S.start,end:S.end,car(c,t,k){k*=Math.max(0,1-c.air*2.2);if(k<.02)return;const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),p=c.pitch||0,mid=(t.nose+t.tail)/2,y=c.y+.135,tan=Math.tan(p);
  S.put(c.x+fx*mid,y+tan*mid,c.z+fz*mid,c.yaw,t.half*2+1.25,t.nose-t.tail+1.1,.05,.08,.16,.78*k,p);
  for(const z of [t.fw,t.rw])for(const s of [-1,1])S.put(c.x+fx*z-fz*t.wx*s,y+tan*z+.004,c.z+fz*z+fx*t.wx*s,c.yaw,.72,1.15,.03,.045,.09,.66*k,p);}};
}
root.RallyFx={sheet,makeGround,DEEP,GRADE,AIR,makePost,makeParticles,makeSkids,KIND};
})(globalThis);
