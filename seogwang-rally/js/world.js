/* 땅, 길, 하늘, 나무, 동네 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,C=root.RallyCourse,{smooth,clamp,mix,MARGIN}=C;
const v3=(...a)=>new T.Vector3(...a),SUN=v3(.62,.52,.44).normalize();
// flock: 작은 뭉치가 떼를 이룬 양떼구름의 정도. 코스마다 하늘이 달라 보인다
const MORNING={sun:SUN,flock:.75,zenith:v3(.10,.34,.78),horizon:v3(.70,.83,.93),haze:v3(1,.80,.58),hazeMin:.25,cloud:v3(1.05,1,.95),shade:v3(.62,.68,.78),fog:'#bfd2dd',fogRange:[260,1900],hemi:['#b8d4fb','#8a7a58',.78],light:['#ffd598',7.2],glow:.5,hills:['#a9bccb','#90a9b3'],tower:['#8298a8','#93a8b6']};
const DUSK={sun:v3(-.50,.40,.72).normalize(),zenith:v3(.13,.20,.52),horizon:v3(.98,.62,.44),haze:v3(1.25,.56,.26),hazeMin:.45,cloud:v3(1.25,.74,.56),shade:v3(.46,.38,.56),fog:'#c79a8c',fogRange:[190,1500],hemi:['#a7a5ee','#8c6a58',1.25],light:['#ffa65e',6.5],glow:1,warm:v3(1.75,.74,.24),hills:['#9a86a4','#7f7396'],tower:['#6f6788','#7d7396']};
const NIGHT={sun:v3(-.42,.62,-.55).normalize(),night:1,zenith:v3(.012,.022,.085),horizon:v3(.13,.15,.36),haze:v3(.46,.27,.36),hazeMin:.55,cloud:v3(.17,.17,.32),shade:v3(.05,.06,.15),fog:'#2a2c52',fogRange:[180,1500],hemi:['#7189ea','#4a3f5c',1.38],light:['#a9bfff',1.9],hills:['#1b2142','#141936'],tower:['#4a4f86','#ffb9a0']};
// 해 쪽으로만 번지는 금빛. 공기 속 알갱이는 빛을 거의 앞으로만 흩뜨려, 해에 가깝고 낮을수록 노랗고 붉다. 밤에는 쓰지 않는다
function sky(scene,look=MORNING){
 const glow=root.RallyDetail.ON.sky&&!look.night?look.glow??.5:0,warm=look.warm||v3(1.42,1.12,.78);
 const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{zenith:{value:look.zenith},horizon:{value:look.horizon},haze:{value:look.haze},hazeMin:{value:look.hazeMin},cloud:{value:look.cloud},shade:{value:look.shade},sun:{value:look.sun},night:{value:look.night||0},time:{value:0},gain:{value:1},glow:{value:glow},warm:{value:warm},gloom:{value:0},murk:{value:new T.Color()}},
  vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:`varying vec3 d;uniform vec3 sun,zenith,horizon,haze,cloud,shade;uniform float time,gain,hazeMin,night,gloom,glow;uniform vec3 murk,warm;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<${look.fine||5};i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
  ${look.flock?'float puff(vec2 p){vec2 i=floor(p-.5),f=p-i;float m=1.;for(int a=0;a<2;a++)for(int b=0;b<2;b++){vec2 g=vec2(a,b),r=g+.2+.6*vec2(h(i+g),h(i+g+19.3))-f;m=min(m,dot(r,r));}return 1.-sqrt(m);}':''}
  void main(){vec3 v=normalize(d);float y=clamp(v.y,0.,1.),s=clamp(dot(v,sun),0.,1.);
   vec3 c=mix(horizon,zenith,pow(y,.55));c=mix(c,haze,pow(1.-y,7.)*(hazeMin+.55*pow(s,2.)));
   float low=pow(1.-y,2.2),mie=.42*pow(s,3.)*low+.0125*.4224/pow(1.5776-1.52*s,1.5)*(.45+.55*low);c=mix(c,warm*(1.-.25*(1.-y)*(1.-s)),min(.85,mie*glow));
   vec2 q=v.xz/(y+.16)*1.25+time*.004;float f=fb(q),g=fb(q+sun.xz*.16);${look.flock?`{float w=puff(q*3.1);f=mix(f,f*.72+w*.30,${look.flock.toFixed(2)}*smoothstep(.1,.3,y));}`:''}float k=smoothstep(.50,.78,f)*smoothstep(.02,.20,y);
   vec3 cl=mix(cloud,shade,clamp((g-.42)*1.9,0.,1.));cl=mix(cl,warm*1.12,min(.75,glow*pow(s,4.)*(1.15-k)));c=mix(c,cl,k*.9);
   if(night>.5){vec2 w=v.xz/(y+.35)*90.;float t=h(floor(w));c+=vec3(.9,.95,1.)*step(.988,t)*smoothstep(.45,.0,length(fract(w)-.5))*smoothstep(.06,.3,y)*(1.-k)*(.5+.5*sin(time*2.+t*900.));c+=vec3(.5,.6,.95)*(pow(s,60.)*.22)+vec3(1.9,1.85,1.6)*smoothstep(.9988,.9991,s);}
   else c+=vec3(1.,.82,.55)*(pow(s,9.)*.16+pow(s,220.)*1.1)+vec3(8.,6.6,4.6)*smoothstep(.9994,.9998,s);
   c=mix(c,murk*(.72+.62*f)+c*.12,gloom); // 비나 눈이 올 때는 구름이 덮는다
   gl_FragColor=vec4(c*gain,1.);}`});
 const m=new T.Mesh(new T.SphereGeometry(10,40,24),mat);m.frustumCulled=false;m.renderOrder=10;scene.add(m);return {mesh:m,mat}; // 하늘은 계산이 무거워, 다른 것을 그린 뒤 빈 곳만 칠한다
}
function textures(size){
 const {fbm,cells}=K,tint=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
 const grass=K.surface(size,(u,v)=>{const a=fbm(u,v,8,5,3),b=fbm(u*1,v*1,64,2,9),c=tint([.17,.27,.09],[.38,.45,.18],a*.55+b*.55);return [...c,a*.3+b*.7];},.8);
 const dirt=K.surface(size,(u,v)=>{const a=fbm(u,v,6,5,21),[d,,id]=cells(u,v,46,4),st=id>.8&&d<.26?1:0,b=fbm(u,v,70,2,8),c=tint([.55,.42,.29],[.80,.66,.49],a*.7+b*.3);return [...(st?tint(c,[.70,.66,.6],.55):c),a*.5+b*.35+(st?(.26-d)*.7:0)];},.4);
 const road=K.surface(size,(u,v)=>{const a=fbm(u,v,5,4,31),b=fbm(u,v,120,1,37),[d,,id]=cells(u,v,96,38),st=id>.72&&d<.34?(id-.72)*.5:0,g=.285+a*.12+(b-.5)*.12+st;return [g*1.03,g*1.01,g*.99,b*.5+st*2.2];},.14);
 // 붉은 보도블록: 지그재그로 어긋난 벽돌
 const brick=K.surface(size,(u,v)=>{const R=16,row=Math.floor(v*R),x=u*8+(row%2)*.5,cx=Math.floor(x),fx=x-cx,fy=v*R-row,edge=Math.min(fx*2,(1-fx)*2,fy,1-fy),id=K.noise((cx%8)*3.7+.5,row*2.3+.5,997,5),a=fbm(u,v,10,4,41),c=tint([.47,.24,.18],[.68,.42,.33],id*.75+a*.35);return edge<.07?[.50,.42,.35,.3]:[...c,.5+a*.2];},.3);
 // 골목 시멘트: 넓은 판, 가는 금, 때운 자국
 const cement=K.surface(size,(u,v)=>{const a=fbm(u,v,5,5,61),b=fbm(u,v,90,2,67),[d1,d2]=cells(u,v,3,63),crack=Math.max(0,1-(d2-d1)*26)*(fbm(u,v,7,2,66)>.52?1:0),seam=Math.min(v,1-v)<.006?1:0,g=.47+a*.16+(b-.5)*.07;return [g*1.03*(1-crack*.45-seam*.4),g*(1-crack*.45-seam*.4),g*.95*(1-crack*.45-seam*.4),b*.35-crack*.3-seam*.4];},.22);
 return {grass,dirt,road,brick,cement};
}
function sheen(g,m,c){
 const n=g.attributes.position.count/c.track.length;
 if(!Number.isInteger(n)||n<2)return m;
 const v=new Float32Array(g.attributes.position.count);
 c.track.forEach((q,i)=>{
  const coast=/해안/.test(q.name);
  const lamp=q.name==='활주로'?Math.pow(Math.cos((q.d-4)*Math.PI/11),4):
   q.name==='서광터널'?.65:0;
  for(let j=0;j<n;j++){
   const edge=Math.abs(2*j/(n-1)-1);
   v[i*n+j]=coast?edge*edge:lamp*(.3+.7*edge);
  }
 });
 g.setAttribute('shineK',new T.BufferAttribute(v,1));
 return root.RallyShine.hook(m,'sheen',s=>{
  s.vertexShader='attribute float shineK;varying float vShine;\n'+
   s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvShine=shineK;');
  s.fragmentShader='varying float vShine;\n'+s.fragmentShader.replace(
   '#include <roughnessmap_fragment>',
   '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.44,vShine);');
 });
}
function softEdge(g,m,c){
 const p=g.attributes.position,n=p.count/c.track.length;
 if(!Number.isInteger(n))return;
 const a=g.attributes.color||new T.BufferAttribute(new Float32Array(p.count*3).fill(1),3);
 c.track.forEach((q,i)=>{
  const k=[i-1,i+1].some(j=>c.track[j]&&(c.track[j].surface!==q.surface||c.skins?.[c.track[j].name]!==c.skins?.[q.name]));
  if(k)for(let j=i*n;j<(i+1)*n;j++)
   a.setXYZ(j,a.getX(j)*.97,a.getY(j)*.92,a.getZ(j)*.87);
 });
 g.setAttribute('color',a);m.vertexColors=true;
}
/* 길의 낡은 느낌: 바퀴가 다닌 줄, 굽이 앞의 고무 자국, 가장자리의 흙과 이끼, 때운 자국을 점 색으로 곱한다. 그리는 횟수와 그림(텍스처)은 늘지 않는다 */
const WEAR={road:{base:1.15,lane:-.32,edge:[1.2,1.14,1.02],spot:-.3,patch:.5},wet:{base:.58,lane:-.2,edge:[.9,.94,1.02],spot:-.42,patch:.1},cement:{base:1.13,lane:-.26,edge:[.74,.8,.62],spot:-.34,patch:.3},brick:{base:1.07,lane:.16,edge:[.62,.74,.48],spot:-.3},lane:{base:1.12,lane:-.24,edge:[.68,.74,.7],spot:-.3},
 dirt:{base:1.13,lane:-.34,edge:[.72,.88,.52],spot:-.3,ridge:.16},sand:{base:1.08,lane:-.24,edge:[1.1,1.05,.96],spot:-.2,ridge:.1},scoria:{base:1.13,lane:-.34,edge:[.8,.68,.6],spot:-.3,ridge:.16},snow:{base:1.05,lane:-.16,edge:[1.05,1.06,1.07],spot:-.1},cobble:{lane:.18,edge:[.66,.82,.62],spot:-.24},shop:{base:1.04,lane:-.13,edge:[.88,.84,.78],spot:-.1}};
function wear(g,m,c,kindOf){
 const p=g.attributes.position,n=p.count/c.track.length;if(!Number.isInteger(n))return m;
 const a=g.attributes.color||new T.BufferAttribute(new Float32Array(p.count*3).fill(1),3),last=c.track.length-1,bell=(x,w)=>Math.exp(-x*x/(w*w));
 c.track.forEach((q,i)=>{
  const R=WEAR[typeof kindOf==='function'?kindOf(q):kindOf||q.surface];if(!R)return;
  let bend=0;for(const k of [6,12,18])bend=Math.max(bend,Math.abs(c.track[Math.min(last,i+k)].curve));bend=smooth((bend-.012)/.02);
  const mend=R.patch&&K.noise(i/7+.5,3.5,997,71)>.74?K.noise(Math.floor(i/7)*3.1,8.5,997,72):0;
  for(let j=0;j<n;j++){
   const v=i*n+j,o=-(p.getX(v)-q.x)*q.tz+(p.getZ(v)-q.z)*q.tx,f=o/q.half,e=Math.abs(f),lane=bell(e-.42,.22),edge=smooth((e-.66)/.34),s=K.noise(q.d*.028+9,o*.16+40,997,73)*.65+K.noise(q.d*.075+5,o*.3+80,997,74)*.35; // 달릴 때 깜빡이지 않게 길게 번지는 얼룩
   let k=(R.base||1)*(1+R.lane*lane*(1+bend*.7)+R.spot*smooth((s-.44)/.26)+(R.ridge||0)*bell(e,.16));
   if(mend&&Math.abs(f-(mend-.5)*1.4)<.34)k*=1-R.patch*.4;
   a.setXYZ(v,a.getX(v)*k*mix(1,R.edge[0],edge),a.getY(v)*k*mix(1,R.edge[1],edge),a.getZ(v)*k*mix(1,R.edge[2],edge));
  }
 });
 g.setAttribute('color',a);m.vertexColors=true;
 {const V=g.attributes.uv,i=n*40;root.RallyShine.smear(m,'y',Math.abs(V.getY(i)-V.getY(0))/Math.max(.1,c.track[40].d-c.track[0].d));}
 return m;
}
/* 길가를 채우는 작은 것들. 울타리 밖에만 놓고, 구역마다 한 덩어리로 합쳐 한 번에 그린다. 멀면 통째로 쉰다 */
const ITEM={
 bush(B,x,y,z,ry,s,r,c){for(let i=0;i<3;i++)B.add(new T.IcosahedronGeometry(1,0),c[i%c.length],K.M(x+(i-1)*.72*s*Math.cos(ry),y+.3*s,z-(i-1)*.72*s*Math.sin(ry),r()*6,(.62+r()*.25)*s,(.52+r()*.25)*s,(.6+r()*.2)*s));},
 bloom(B,x,y,z,ry,s,r,c){B.add(new T.IcosahedronGeometry(1,0),'#5d8f43',K.M(x,y+.55*s,z,ry,.95*s,.72*s,.8*s));for(let i=0;i<9;i++){const a=i*2.4+r(),v=.15+r()*.95,e=Math.sin(v);B.add(new T.OctahedronGeometry(.17*s,0),c[i%c.length],K.M(x+Math.cos(a)*e*.9*s,y+(.58+Math.cos(v)*.72)*s,z+Math.sin(a)*e*.76*s,r()*6));}},
 rock(B,x,y,z,ry,s,r,c){for(let i=0;i<2;i++)B.add(new T.IcosahedronGeometry(1,0),c[Math.floor(r()*c.length)],K.M(x+i*s*.9,y+.2*s,z+i*s*.4,ry+i*2,(.8-i*.3)*s,(.55-i*.2)*s,(.7-i*.25)*s,r()*.5));},
 cairn(B,x,y,z,ry,s,r,c){let h=0;for(let i=0;i<5;i++){const w=(.58-i*.1)*s,t=(.24-i*.025)*s;B.add(new T.IcosahedronGeometry(1,0),c[i%c.length],K.M(x+(r()-.5)*.08,y+h+t,z+(r()-.5)*.08,r()*6,w,t*1.15,w*.9));h+=t*1.75;}},
 flag(B,x,y,z,ry,s,r,c){B.cyl('#eef1f4',x,y+1.9*s,z,.05,3.9*s,4);const main=c[Math.floor(r()*c.length)];for(const [h,lo,col] of [[.34,3.42,'#ffffff'],[1.5,1.9,main],[.34,1.56,'#ffffff']]){const g=new T.PlaneGeometry(.78,h,1,2);g.translate(.42,lo+h/2,0);const P=g.attributes.position;for(let i=0;i<P.count;i++)P.setZ(i,Math.sin(P.getY(i)*2.1)*.12*(P.getX(i)+.1));B.add(g,col,K.M(x,y,z,ry,s));}},
 sign(B,x,y,z,ry,s,r,c){for(const k of [-.55,.55])B.cyl('#5b626c',x+Math.cos(ry)*k,y+.8,z-Math.sin(ry)*k,.06,1.7,4);B.box('#1f2328',x,y+1.76,z,1.75,.72,.14,ry);B.box(c[Math.floor(r()*c.length)],x-Math.sin(ry)*.08,y+1.76,z-Math.cos(ry)*.08,1.56,.53,.02,ry);B.add(new T.CircleGeometry(.19,3),'#1f2328',K.M(x-Math.sin(ry)*.1,y+1.76,z-Math.cos(ry)*.1,ry+Math.PI));},
 lamp(B,x,y,z,ry,s,r,c){B.cyl('#dfe5eb',x,y+.3,z,.07,.6,5);B.add(new T.OctahedronGeometry(.17,0),c[Math.floor(r()*c.length)],K.M(x,y+.72,z));},
 planter(B,x,y,z,ry,s,r,c){B.box('#b9b1a4',x,y+.24,z,2.1,.5,.72,ry);for(let i=0;i<4;i++)B.add(new T.IcosahedronGeometry(1,0),c[i%c.length],K.M(x+Math.cos(ry)*(i-1.5)*.46,y+.58,z-Math.sin(ry)*(i-1.5)*.46,r()*6,.34,.28,.34));},
 buoy(B,x,y,z,ry,s,r,c){for(let i=0;i<3;i++)B.add(new T.IcosahedronGeometry(.3,1),c[i%c.length],K.M(x+(i-1)*.66*Math.cos(ry),y+1.25+(i%2)*.18,z-(i-1)*.66*Math.sin(ry),r()*6));B.box('#8a6f4c',x,y+1.62,z,2.3,.12,.12,ry);for(const k of [-1,1])B.cyl('#8a6f4c',x+Math.cos(ry)*k*1.1,y+.8,z-Math.sin(ry)*k*1.1,.07,1.7,5);},
 post(B,x,y,z,ry,s){B.cyl('#7a5d42',x,y+.5,z,.09,1.1,5);B.box('#c9b48a',x+Math.sin(ry)*1.5,y+.82,z+Math.cos(ry)*1.5,.045,.045,3,ry);}};
// 물건의 반지름(크기 1일 때). 이만큼 길 울타리에서 떼어 놓아, 차가 닿는 폭 안으로 들어오지 않게 한다
const REACH={bush:1.6,bloom:1,rock:1.65,cairn:.7,flag:.9,sign:.95,lamp:.2,planter:1.2,buoy:1.3,post:.1};
function roadside(scene,course,Q,clear,rules,{gain=1,ground=(x,z)=>course.height(x,z)}={}){
 const r=K.seeded(2027),cells=new Map(),size=110,lite=Q.detail<.5,M=course.margin;
 for(const [zones,every,out,spread,item,colors,o={}] of rules)for(let d=3;d<course.lap-2;d+=every*(lite?Math.min(1.15,o.thin||1):1)){
  for(const s of o.side||[-1,1]){const q=course.at(d+r()*every*(o.even?0:.6)),k=(o.size||1)*(o.even?1:.75+r()*.5),R=(REACH[item]??o.reach)*k,w=q.half+M+Math.max(out,R+.3)+r()*spread,x=q.x-q.tz*w*s,z=q.z+q.tx*w*s,ry=Math.atan2(q.tx,q.tz)+(o.face?0:r()*6);
   if(!zones.includes(q.name)||r()>(o.p??1)||Math.abs(q.d-course.start)<6||!clear(x,z,Math.max(o.r??.5,o.even?0:R)))continue;
   const key=Math.floor(x/size)+','+Math.floor(z/size);if(!cells.has(key))cells.set(key,new K.Bag());(ITEM[item]||item)(cells.get(key),x,ground(x,z)-.06,z,ry,k,r,colors);}}
 const m=K.paint({roughness:.95,side:T.DoubleSide});m.color.setScalar(gain);
 const list=scene.userData.roadside||(scene.userData.roadside=[]);
 for(const B of cells.values()){if(!B.p.length)continue;const o=B.mesh(m,{cast:false,receive:!lite});o.geometry.computeBoundingSphere();const b=o.geometry.boundingSphere;scene.add(o);list.push([o,b.center,b.radius+(lite?130:300)]);}
}
function thin(o,left,width,on){
 if(!on||!o.isInstancedMesh)return;
 const total=o.userData.fullCount??(o.userData.fullCount=o.count);
 o.count=Math.ceil(total*Math.max(0,Math.min(1,left/width)));
}
function dispersed(items){
 const keys=items.map((item,i)=>({item,i,k:Math.imul(i+1,0x9e3779b1)>>>0}));
 return keys.sort((a,b)=>a.k-b.k||a.i-b.i).map(x=>x.item);
}
function ribbon(course,cols,lift,uv){ // 길을 따라 가로로 cols 칸의 띠를 만든다
 const p=[],n=[],u=[],idx=[],W=cols.length;
 course.track.forEach((q,i)=>{const c=typeof cols==='function'?cols(q):cols;c.forEach((f,j)=>{const [o,y]=f(q);p.push(q.x-q.tz*o,q.h+lift+y,q.z+q.tx*o);const l=Math.hypot(q.slope,1);n.push(-q.slope*q.tx/l,1/l,-q.slope*q.tz/l);u.push(...uv(o,q.d));if(i&&j){const a=(i-1)*W+j-1,b=i*W+j-1;idx.push(a,a+1,b,a+1,b+1,b);}});});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(idx);return g;
}
function lights(scene,Q,look=MORNING){
 scene.fog=new T.Fog(look.fog,...look.fogRange);
 const hemi=new T.HemisphereLight(...look.hemi),sun=new T.DirectionalLight(...look.light);
 sun.castShadow=Q.shadow>0;sun.shadow.mapSize.set(Q.shadow||512,Q.shadow||512);const sc=sun.shadow.camera,R=Q.shadowRange;Object.assign(sc,{left:-R,right:R,top:R,bottom:-R,near:10,far:420});sc.updateProjectionMatrix();sun.shadow.bias=-.0004;sun.shadow.normalBias=.06;sun.shadow.radius=2.2;scene.add(hemi,sun,sun.target);
 return {sun,hemi,follow(focus){const g=R*2/(Q.shadow||512)*4,fx=Math.round(focus.x/g)*g,fz=Math.round(focus.z/g)*g,u=look.sun;sun.target.position.set(fx,focus.y,fz);sun.position.set(fx+u.x*200,focus.y+u.y*200,fz+u.z*200);}};
}
const fenceKinds=()=>{
 const wallTex={
  road:K.texture(K.canvas(1024,64,g=>{g.fillStyle='#d9dcdc';g.fillRect(0,0,1024,64);const t=['서광 랠리','천천히 말고, 안전하게','서울관광고등학교','오늘 급식 뭐지?'],cs=['#1f5fd0','#e2553d','#2f7a4d','#f0a51f'];t.forEach((s,i)=>{g.fillStyle=cs[i];g.fillRect(i*256+6,6,244,52);g.fillStyle='#fff';g.font=K.font(30);g.textAlign='center';g.textBaseline='middle';g.fillText(s,i*256+128,34,226);});})),
  dirt:K.texture(K.canvas(256,64,g=>{g.fillStyle='#17181b';g.fillRect(0,0,256,64);for(let i=0;i<8;i++)for(let j=0;j<3;j++){g.fillStyle=(i+j)%4===0?'#e9e6de':i%4===2?'#c43b2e':'#2b2d31';g.beginPath();g.roundRect(i*32+2,j*21+2,28,17,7);g.fill();g.fillStyle='rgba(0,0,0,.28)';g.fillRect(i*32+5,j*21+10,22,2);}})),
  brick:K.texture(K.canvas(256,64,g=>{g.fillStyle='#b99a86';g.fillRect(0,0,256,64);for(let j=0;j<6;j++)for(let i=-1;i<9;i++){const v=K.noise(i*3.3+9,j*5.1+9,97,3);g.fillStyle=`rgb(${128+v*52},${56+v*30},${42+v*22})`;g.fillRect(i*32+(j%2)*16+1,j*10+1,30,8);}g.fillStyle='#d9cdbb';g.fillRect(0,0,256,5);}))};
 return {road:{map:wallTex.road,h:1.05,th:.3,len:17},dirt:{map:wallTex.dirt,h:.95,th:.65,len:5.2},brick:{map:wallTex.brick,h:1.05,th:.3,len:4.4}};
};
function fence(scene,course,kinds,kindOf){
 if(course.at)course.barrier=d=>kindOf(course.at(d)); // 부딪힘(crash.js)이 재질을 물어본다
 const wp={};for(const k in kinds)wp[k]=[[],[],[],[]];const rows=course.track.length;
 for(const side of [-1,1])for(let i=1;i<rows;i++){const A=course.track[i-1],B=course.track[i],k=kindOf(B),D=kinds[k],[P,N,U,I]=wp[k],o=(q,x)=>{const r=side*(q.half+course.margin+x);return [q.x-q.tz*r,q.z+q.tx*r];},H=D.h,th=D.th;
  const prof=[[0,-.25,0,1],[0,H,0,0],[th,H,1,.02],[th,-1.4,1,1]],nn=[-1,0,1],base=P.length/3;let v=0;
  for(let s=0;s<3;s++){for(const q of [A,B])for(const t of [s,s+1]){const [ox,y,,tv]=prof[t],[x,z]=o(q,ox);P.push(x,q.h+y,z);const m=nn[s];N.push(-q.tz*side*m,m?0:1,q.tx*side*m);U.push(q.d/D.len*-side,1-tv);}const f=base+v;I.push(...(side>0?[f,f+2,f+1,f+1,f+2,f+3]:[f,f+1,f+2,f+1,f+3,f+2]));v+=4;}}
 for(const k in wp){const [P,N,U,I]=wp[k],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);if(kinds[k].top){const c=[];for(let i=0;i<P.length/3;i++)c.push(...(Math.floor(i/4)%3===1?kinds[k].top:[1,1,1]));g.setAttribute('color',new T.Float32BufferAttribute(c,3));} // 눈 둑의 윗면은 노란 햇빛을 받아 모래처럼 보여 푸른빛을 더한다
  const m=new T.Mesh(g,K.std({map:kinds[k].map,vertexColors:!!kinds[k].top,roughness:.7,side:T.DoubleSide,...(kinds[k].glow?{emissive:'#ffffff',emissiveMap:kinds[k].map,emissiveIntensity:kinds[k].glow}:{})}));root.RallyShine.smear(m.material,'x',1/kinds[k].len);m.castShadow=m.receiveShadow=true;scene.add(m);}
}
/* 소나무, 삼나무, 덤불. 바늘잎과 꽃을 그림 한 장에 그려 얇은 판에 붙이고, 잎 뭉치마다 둥근 덩어리처럼 빛을 받게 한다.
   그림 칸: 위 0·1 솔잎 뭉치, 2 꽃 덤불 / 아래 0 삼나무 가지, 1 나무껍질, 2 풀색 덤불 */
function needles(Q,wind){
  const lite=Q.detail<.5,V=v3,PI=Math.PI,up=V(0,1,0);
  const S=lite?192:320,map=K.texture(K.canvas(S*3,S*2,g=>{const r=K.seeded(907),k=S/256,line=(c,w,x0,y0,x1,y1)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();};g.lineCap='round';g.fillStyle='rgba(74,104,58,.02)';g.fillRect(0,0,S*3,S*2);
   const cell=(x,y,f)=>{g.save();g.beginPath();g.rect(x*S,y*S,S,S);g.clip();g.translate(x*S,y*S);g.scale(k,k);f();g.restore();};
   // 해송: 바늘잎이 부챗살처럼 위로 뻗은 다발을 아래부터 겹쳐, 밑이 평평하고 위가 봉긋한 뭉치를 만든다
   for(const x of [0,1])cell(x,0,()=>{const T=[];for(let i=0;i<135;i++){const a=r()*K.TAU,q=Math.sqrt(r());T.push([128+Math.cos(a)*q*96*(1-.18*r()),158+Math.sin(a)*q*(Math.sin(a)<0?98:58)]);}T.sort((a,b)=>b[1]-a[1]);
    for(const [X,Y] of T){const up=Math.min(1,Math.max(0,(205-Y)/135)),C=up>.62?['#7c9f5c','#6c9152','#8aab66','#5d834a']:up>.3?['#4f7746','#456b40','#5a824d','#3c603a']:['#2f4d33','#29442e','#37583b','#233c2a'];for(let i=0;i<15;i++){const a=-1.5+i/14*3+(r()-.5)*.25,l=17+r()*12;line(C[i%4],2.5,X,Y,X+Math.sin(a)*l,Y-Math.cos(a)*l*.9);}}});
   // 삼나무: 아래로 늘어진 깃털 같은 가지
   cell(0,1,()=>{for(let t=0;t<15;t++){const u=(t+.5)/15*2-1,x1=128+u*112,y1=246-u*u*50-r()*34,x0=128+u*40;for(let i=0;i<24;i++){const v=i/23,x=x0+(x1-x0)*v,y=6+(y1-6)*v,l=9+13*Math.sin(Math.min(1,v*1.1)*3),C=v<.35?['#2c4a33','#355840','#2a4431']:['#3f6a45','#4f7c4e','#5d8a56'];for(const s of [-1,1])line(C[Math.floor(r()*3)],3.2,x,y,x+s*l*(.6+r()*.5),y+l*(.6+r()*.5));}}});
   // 풀색 덤불: 색은 심을 때 곱한다
   cell(2,1,()=>{const T=[];for(let i=0;i<330;i++){const a=r()*PI,q=Math.sqrt(r());T.push([128+Math.cos(a)*q*106,250-Math.sin(a)*q*178]);}T.sort((a,b)=>a[1]-b[1]);for(const [x,y] of T){const k=(250-y)/178,b=Math.round(96+k*92+r()*34);g.fillStyle=`rgb(${b},${Math.min(255,b+10)},${Math.round(b*.62)})`;g.save();g.translate(x,y);g.rotate((x-128)/120+(r()-.5)*1.1);g.beginPath();g.ellipse(0,-6,6.5,15,0,0,7);g.fill();g.restore();}});
   cell(1,1,()=>{g.fillStyle='#6b5446';g.fillRect(0,0,256,256);for(let i=0;i<520;i++){const x=r()*256,y=r()*256;line(['#57433a','#7d6454','#8a7060','#4b3a33'][i%4],3+r()*5,x,y,x+(r()-.5)*8,y+12+r()*22);}});
   // 유채 덤불: 잎줄기가 모여 나고 위쪽에 노란 꽃이 송이로 핀다
   cell(2,0,()=>{for(let i=0;i<70;i++){const u=r()*2-1,h=92+r()*78*(1-u*u*.45),x0=128+u*58,x1=128+u*108,y1=252-h;line(['#4f7d33','#5f8f3c','#6f9f46','#416b2c'][i%4],4,x0,254,x1,y1+18);for(let j=0;j<5;j++){const v=.12+r()*.72,x=x0+(x1-x0)*v,y=254+(y1-236)*v,a=(r()<.5?-1:1)*(.5+r()*.8);g.fillStyle=['#4f7d33','#68983f','#7cab4e','#3f692b'][Math.floor(r()*4)];g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.ellipse(0,-11,6.5,14,0,0,7);g.fill();g.restore();}}
    for(let i=0;i<34;i++){const u=r()*2-1,h=112+r()*104*(1-u*u*.5),x=128+u*104,y=252-h;for(let j=0;j<13;j++){g.fillStyle=['#ffcf0a','#ffda24','#eeb400','#ffe65a'][Math.floor(r()*4)];g.beginPath();g.arc(x+(r()-.5)*25,y+(r()-.4)*21,3.6+r()*2.2,0,7);g.fill();}}});}),{repeat:false});
  const box=(x,y)=>[x/3+.004,1-(y+1)/2+.006,(x+1)/3-.004,1-y/2-.006],PAD=[box(0,0),box(1,0)],RAPE=box(2,0),DROOP=[box(0,1)].map(([a,b,c,d])=>[a,d,c,b])[0],BARK=box(1,1),LEAFY=box(2,1);
  const make=f=>{const P=[],N=[],U=[],C=[],I=[],o=V(0,0,0),q=V(0,0,0),put=(v,m,x,y,c)=>{P.push(v.x,v.y,v.z);o.copy(v).sub(m);o.y=o.y*1.3+.55;o.normalize();N.push(o.x,o.y,o.z);U.push(x,y);C.push(...c);},quad=()=>{const i=P.length/3-4;I.push(i,i+1,i+2,i,i+2,i+3);};
   // 판: 밑변 b에서 윗변 t까지, side 쪽으로 넓이 w. m은 빛을 받는 덩어리의 가운데
   const card=(b,t,side,w0,w1,[u0,v0,u1,v1],m,c0,c1)=>{put(q.copy(b).addScaledVector(side,-w0),m,u0,v0,c0);put(q.copy(b).addScaledVector(side,w0),m,u1,v0,c0);put(q.copy(t).addScaledVector(side,w1),m,u1,v1,c1);put(q.copy(t).addScaledVector(side,-w1),m,u0,v1,c1);quad();};
   const limb=(b,t,r0,r1,n,tone=1,hue=[1,1,1])=>{const d=t.clone().sub(b).normalize(),x=V(d.y,-d.x,d.z*.2).cross(d).normalize(),z=d.clone().cross(x),m=b.clone().lerp(t,.5),[u0,v0,u1,v1]=BARK,c=hue.map(v=>v*tone),e=(a,p,k)=>q.copy(p).addScaledVector(x,Math.cos(a)*k).addScaledVector(z,Math.sin(a)*k),h=v0+(v1-v0)*Math.min(1,b.distanceTo(t)/3);for(let i=0;i<n;i++){const A=i/n*K.TAU,B=(i+1)/n*K.TAU,a=u0+(u1-u0)*i/n,w=u0+(u1-u0)*(i+1)/n;put(e(A,b,r0),m,a,v0,c);put(e(B,b,r0),m,w,v0,c);put(e(B,t,r1),m,w,h,c);put(e(A,t,r1),m,a,h,c);quad();}};
   f({card,limb});const g=new T.BufferGeometry();for(const [k,a,s] of [['position',P,3],['normal',N,3],['uv',U,2],['color',C,3]])g.setAttribute(k,new T.Float32BufferAttribute(a,s));g.setIndex(I);return g;};
  // 소나무: 바람에 살짝 굽은 줄기, 층층이 벌어진 가지, 가지 끝의 납작하고 봉긋한 잎 뭉치
  const pine=(seed,far,bark)=>make(({card,limb})=>{const r=K.seeded(seed),sx=(r()-.5)*1.5,sz=(r()-.5)*1.1,at=k=>V(sx*Math.sin(k*2.6)*k,-.7+k*7.5,sz*Math.sin(k*2.2+.6)*k),n=far?3:lite?4:6;
   if(far)limb(at(0),at(.8),.26,.1,3,1,bark);else for(let i=0;i<3;i++)limb(at(i*.31),at((i+1)*.31),.27-i*.055,.215-i*.055,n,.86+i*.07,bark);
   const pad=(c,w,h,k)=>{const m=c.clone();m.y-=h*.35;const lo=.66+.22*k,hi=.92+.22*k,c0=[lo,lo,lo*1.05],c1=[hi*1.03,hi,hi*.9],y=r()*3,v=far?2:lite?3:4;for(let i=0;i<v;i++){const a=y+i*PI/(far?2:lite?2:3),s=V(Math.cos(a),0,Math.sin(a)),flat=i>=(far?2:lite?2:3);if(flat){const e=V(-s.z,.75,s.x).normalize();card(c.clone().addScaledVector(e,-w*.75),c.clone().addScaledVector(e,w*.72),s,w*.92,w*.92,PAD[i%2],m,c0,c1);}else card(c.clone().addScaledVector(up,-h*.62),c.clone().addScaledVector(up,h*.95),s,w,w,PAD[i%2],m,c0,c1);}};
   const arms=far?4:lite?7:9;for(let i=0;i<arms;i++){const k=i/(arms-1),b=at(.43+k*.42),a=i*2.4+r()*.7,l=(2.05-1.15*k)*(.75+r()*.45),t=b.clone().add(V(Math.cos(a)*l,.25+r()*.5+k*.3,Math.sin(a)*l));if(!far){limb(b,t,.085,.04,3,.95,bark);if(!lite&&i%2===0)pad(b.clone().lerp(t,.5).addScaledVector(up,.3),1.05,.85,k*.7);}pad(t.addScaledVector(up,.15),(far?1.85:1.6)-.4*k+r()*.3,(far?1.3:1.2)-.15*k,k);}
   pad(at(.95),far?1.5:1.4,1.25,1);});
  const mound=cell=>make(({card})=>{const r=K.seeded(12),m=V(0,.15,0),n=lite?5:7;for(let i=0;i<n;i++){const a=i/n*K.TAU+r()*.5,d=V(Math.cos(a),0,Math.sin(a)),s=V(-d.z,0,d.x);card(d.clone().multiplyScalar(.3),d.clone().multiplyScalar(.72).addScaledVector(up,1+r()*.25),s,.72,.9,cell,m,[.8,.84,.7],[.86,.84,.6]);}for(const a of [.4,1.97])card(V(0,0,0),V(0,1.5,0),V(Math.cos(a),0,Math.sin(a)),.9,.95,cell,m,[.8,.84,.7],[.88,.86,.62]);});
  const look={map,vertexColors:true,alphaTest:.42,side:T.DoubleSide},m=lite?new T.MeshLambertMaterial(look):K.std({...look,roughness:1});
  m.onBeforeCompile=s=>{s.uniforms.wind=wind;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\ntransformed.x+=sin(wind*1.5+instanceMatrix[3].x*.4+position.y)*.02*max(position.y-1.,0.);\n#endif');
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('#include <alphatest_fragment>',`{vec2 q=vMapUv*vec2(${(S*3).toFixed(1)},${(S*2).toFixed(1)});float d=max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)));diffuseColor.a*=1.+clamp(.5*log2(d),0.,5.)*.34;}\n#include <alphatest_fragment>`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(.15,.17,.16);');};m.customProgramCacheKey=()=>'haesong'+S;
  // 삼나무: 곧고 높은 줄기에 늘어진 가지가 어긋나게 겹친다. 단이 지지 않게 높이를 흩고 꼭대기는 둥글게 마무리한다
  const cedar=(seed,far)=>make(({card,limb})=>{const r=K.seeded(seed),H=22,low=far?4.5:6.2,N=far?13:lite?24:44,lean=(r()-.5)*.5;if(far)limb(V(0,-.6,0),V(lean,13,0),.42,.2,3,.95,[1.2,.95,.85]);else{limb(V(0,-.6,0),V(lean*.5,8,0),.40,.29,lite?5:7,.95,[1.2,.95,.85]);limb(V(lean*.5,8,0),V(lean,H*.84,0),.29,.1,lite?3:5,.8,[1.2,.95,.85]);}
   for(let i=0;i<N;i++){const k=(i+.5)/N,y=low+(H-low-1.2)*k+(r()-.5)*1.2,R=(2.35*Math.pow(1-k,.5)*(1-.35*Math.pow(1-k,6))+.5)*(.8+r()*.36)*(far?1.1:1),a=i*2.4+(r()-.5)*.7,L=(far?5.6:4.3)*(1-.3*k),o=lean*y/H,b=V(o+Math.cos(a)*R*.1,y+L*.5,Math.sin(a)*R*.1),t=V(o+Math.cos(a)*R,y-L*.5,Math.sin(a)*R),c=.74+.34*k+(r()-.5)*.1,w=R*(far?1.05:.88)+.2;card(b,t,V(-Math.sin(a),(r()-.5)*.25,Math.cos(a)),w*.55,w,DROOP,V(o,y-1,0),[c*1.06,c*1.05,c*.94],[c*.82,c*.85,c*.88]);}
   for(const a of [.3,1.87])card(V(lean,H+.5,0),V(lean,H-3.4,0),V(Math.cos(a),0,Math.sin(a)),.45,1.15,DROOP,V(lean,H-3,0),[1.08,1.08,.98],[1,1,.94]);});
  const bush=mound(RAPE),shrub=mound(LEAFY),sea=[1,1,1],red=[1.5,1,.74],cast={cell:120},quiet={cast:false,receive:false,cell:260};
  return {
   // tone: 'sea' 해송, 'red' 줄기가 붉은 소나무, 'dream' 꿈결 초원의 푸른빛 소나무
   pines(scene,list,tone='red'){const hue={sea:['#ffffff','#f1f5dc','#e4eedd','#fbf3da'],red:['#fffbe2','#f6f5d2','#eef2cf','#fff4d6'],dream:['#dff5ff','#d2f0f2','#e6e6ff','#d8fbe6']}[tone],kind=[[],[]],away=[[],[]];list.forEach((t,i)=>(t.far?away:kind)[i%2].push({...t,color:hue[i%4],sy:t.s*(.9+(i%5)*.07),sx:t.s,sz:t.s}));const bark=tone==='sea'?sea:red;
    [5,18].forEach((n,i)=>{if(kind[i].length)K.scatter(scene,pine(n,false,bark),m,kind[i],cast);if(away[i].length)K.scatter(scene,pine(n,true,bark),m,away[i],quiet);});},
   cedars(scene,near,far){const tint=l=>l.map((t,i)=>({...t,color:['#ffffff','#f0f4e2','#e6efe4'][i%3]}));const s=[[],[]];tint(near).forEach((t,i)=>s[i%2].push(t));[33,52].forEach((n,i)=>K.scatter(scene,cedar(n,false),m,s[i],{cell:90,cast:!i}));K.scatter(scene,cedar(33,true),m,tint(far),{...quiet,receive:true,cell:130});},
   mounds(scene,list,kind){const road=scene.userData.roadside||(scene.userData.roadside=[]);for(const o of K.scatter(scene,kind==='leaf'?shrub:bush,m,list,{cell:110,cast:false,receive:!lite})){const b=o.boundingSphere;road.push([o,b.center,b.radius+(lite?130:300)]);}}};
}
function flora(Q,shared){
 const leaf=(colors,n,sz)=>K.texture(K.canvas(128,128,g=>{const r=K.seeded(n*77);for(let i=0;i<n;i++){const an=r()*K.TAU,l=Math.sqrt(r())*50;g.fillStyle=colors[Math.floor(r()*colors.length)];g.save();g.translate(64+Math.cos(an)*l,64+Math.sin(an)*l);g.rotate(r()*7);g.beginPath();g.ellipse(0,0,sz*(.7+r()*.6),sz*.55,0,0,7);g.fill();g.restore();}}),{repeat:false});
 const crown=(count,rx,ry,cy,size,seed)=>{const r=K.seeded(seed),p=[],n=[],u=[],id=[],v=new T.Vector3(),e=new T.Euler(),o=new T.Vector3();for(let i=0;i<count;i++){const y=1-2*(i+.5)/count,an=i*2.39996,rr=Math.sqrt(1-y*y),k=.62+r()*.38;o.set(Math.cos(an)*rr*rx*k,cy+y*ry*k,Math.sin(an)*rr*rx*k);e.set(r()*6,r()*6,r()*6);const s=size*(.75+r()*.5);for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){v.set(a*s,b*s,0).applyEuler(e).add(o);p.push(v.x,v.y,v.z);v.set(o.x/rx,(o.y-cy)/ry+.35,o.z/rx).normalize();n.push(v.x,v.y,v.z);u.push((a+1)/2,(b+1)/2);}const f=i*4;id.push(f,f+1,f+2,f,f+2,f+3);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(id);return g;};
 // 잎은 아래가 짙고 서늘하며 위로 갈수록 해를 받아 밝고 노랗다. 벚꽃은 손대지 않는다
 const Leaf=root.RallyDetail.leaf,GREEN=[2.6,7.2,[.60,.76,.66],[1.20,1.13,.80]];
 const wind={value:0},leafMat=(map,color,light,tone)=>{const m=light?new T.MeshLambertMaterial({map,color,alphaTest:.45,side:T.DoubleSide}):K.std({map,color,alphaTest:.45,side:T.DoubleSide,roughness:1});m.onBeforeCompile=s=>{s.uniforms.wind=wind;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\ntransformed.x+=sin(wind*1.7+instanceMatrix[3].x*.4+position.y*1.3)*.07*max(position.y-1.,0.)*.35;\n#endif');
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.16;');if(tone)Leaf.paint(s,tone);};if(tone&&Leaf.on)m.customProgramCacheKey=()=>'leaf'+Leaf.key(tone);return m;};
 const trunk=new K.Bag();trunk.cyl('#5b4436',0,1.6,0,.24,3.4,7,.15);for(const [r,t] of [[.6,.5],[2.7,-.55],[4.6,.6]])trunk.add(new T.CylinderGeometry(.05,.11,2.2,5),'#5b4436',K.M(Math.cos(r)*.55,3.6,Math.sin(r)*.55,-r,1,1,1,0,-.6*Math.abs(t/.55)));
 const trunkG=trunk.geometry(),trunkM=K.paint({roughness:1});
 const full3=Q.leaves,cg=crown(full3,2.9,2.1,5,1.15,5);
 const LB=leafMat(leaf(['#ffffff','#ffe9f0','#ffd3e1','#f7b7cc'],150,8),'#ffffff'),LG=leafMat(leaf(['#e9f0c4','#cfdc9c','#b3c47c','#93a862'],130,9),'#ffffff',false,GREEN);
 const bare=l=>l.map(t=>({...t,color:undefined})),near=l=>l.filter(t=>!t.far),away=l=>l.filter(t=>t.far),lite=crown(Math.round(full3*.42),2.7,2,5,1.75,6),post=new T.CylinderGeometry(.16,.24,3.4,4,1,true).translate(0,1.6,0),postM=K.std({color:'#5b4436',roughness:1}),quiet={cast:false,receive:false,cell:260},needle=shared||needles(Q,wind);
 const blade=K.texture(K.canvas(128,64,g=>{const r=K.seeded(9);for(let i=0;i<46;i++){const x=6+r()*116,h=24+r()*38;g.strokeStyle=['#7f9b3e','#9db552','#5f7f33','#b9c46a'][i%4];g.lineWidth=2.4;g.beginPath();g.moveTo(x,64);g.quadraticCurveTo(x+(r()-.5)*8,64-h*.6,x+(r()-.5)*22,64-h);g.stroke();if(i%9===0){g.fillStyle=['#fff','#ffd84d','#f7a6c1'][i%3];g.beginPath();g.arc(x,64-h,3.4,0,7);g.fill();}}}),{repeat:false});
 const tuft=new K.Bag();for(let i=0;i<2;i++){const g=new T.PlaneGeometry(1.5,.75);g.translate(0,.35,0);const N=g.attributes.normal;for(let k=0;k<N.count;k++)N.setXYZ(k,0,1,0);tuft.add(g,'#fff',K.M(0,0,0,i*1.57));}
 const tg2=tuft.geometry();for(let i=0;i<tg2.attributes.normal.count;i++)tg2.attributes.normal.setXYZ(i,0,1,0);
 return {wind,mounds:needle.mounds,plant(scene,blossom,green,pine,tone){
 K.scatter(scene,trunkG,trunkM,bare(near([...blossom,...green])),{cell:120});K.scatter(scene,cg,LB,near(blossom),{cell:120});K.scatter(scene,cg,LG,near(green),{cell:120});
 // 멀리 있는 나무는 단순한 모양으로, 그림자 없이
 K.scatter(scene,post,postM,bare(away([...blossom,...green])),quiet);K.scatter(scene,lite,LB,away(blossom),quiet);K.scatter(scene,lite,LG,away(green),quiet);needle.pines(scene,pine,tone);
 },grass(scene,tufts){K.scatter(scene,tg2,leafMat(blade,'#ffffff',!Q.post),tufts,{cast:false,receive:!!Q.post,cell:80});}};
}
function town(scene,towns,apts,{lit=0,cast=true}={}){
 const facade=(wall,win,rows2,cols2,seed)=>K.texture(K.canvas(256,256,g=>{const r=K.seeded(seed),q=K.seeded(seed+70);g.fillStyle=wall;g.fillRect(0,0,256,256);for(let i=0;i<900;i++){g.fillStyle=`rgba(${r()<.5?0:255},${r()<.5?0:255},${r()<.5?0:200},.035)`;g.fillRect(r()*256,r()*256,14,4);}const w=232/cols2,h=222/rows2;for(let y=0;y<rows2;y++){g.fillStyle='rgba(0,0,0,.14)';g.fillRect(0,24+y*h+h*.86,256,3);for(let x=0;x<cols2;x++){const X=12+x*w+w*.16,Y=26+y*h+h*.16;g.fillStyle='#f0eee6';g.fillRect(X-2,Y-2,w*.68+4,h*.56+4);g.fillStyle=win[Math.floor(r()*win.length)];g.fillRect(X,Y,w*.68,h*.56);g.fillStyle='rgba(255,255,255,.55)';g.fillRect(X+w*.33,Y,2,h*.56);if(q()<.62)root.RallyDetail.drip(g,q,X,Y+h*.56+2,w*.68,h*(.26+q()*.3),.5);}}root.RallyDetail.drip(g,q,0,10,256,60,.36);g.fillStyle='#5d8f72';g.fillRect(0,0,256,10);}),{repeat:false});
 const block=new K.Bag(),bx=new T.BoxGeometry(1,1,1);bx.translate(0,.5,0);{const U=bx.attributes.uv;for(let i=0;i<U.count;i++)if(i>=8&&i<16)U.setXY(i,.5,.985);else U.setXY(i,U.getX(i),U.getY(i)*.95);}block.add(bx,'#fff');{const tk=new T.CylinderGeometry(.09,.09,.13,8);const U=tk.attributes.uv;for(let i=0;i<U.count;i++)U.setXY(i,.02,.5);block.add(tk,'#e8c15a',K.M(.24,1.06,.2));const hut=K.BOX.clone();for(let i=0;i<24;i++)hut.attributes.uv.setXY(i,.02,.5);block.add(hut,'#e6e0d4',K.M(-.2,1.06,-.15,0,.34,.14,.34));}
 const bgeo=block.geometry(),glass=['#5d7f94','#7d9aa8','#49687c','#93a9ad','#e8d6a6'],kinds=[['#b0573f',4,4],['#d8c4a2',4,4],['#c9c9c2',5,4],['#a4644c',4,3]].map(([w1,r1,c1],i)=>K.std({map:facade(w1,glass,r1,c1,i+4),vertexColors:true,roughness:.8})),apt=K.std({map:facade('#ece7da',glass,14,6,31),vertexColors:true,roughness:.8});
 if(lit)for(const m of [...kinds,apt]){m.emissiveMap=m.map;m.emissive=new T.Color('#ffb469');m.emissiveIntensity=lit;}
 towns.forEach((t,i)=>K.scatter(scene,bgeo,kinds[i],t,{cell:240,cast}));K.scatter(scene,bgeo,apt,apts,{cell:320,cast});
}
function skyline(scene,look=MORNING){
 const sharp=look.ridge||0,far=(r0,h0,amp,color,seed)=>{const p=[],id=[],n=sharp?260:160;for(let i=0;i<=n;i++){const t=i/n*K.TAU,b=K.fbm(i/n,.3,9,4,seed),h=h0+amp*(mix(b,.18+(1-Math.abs(2*K.fbm(i/n,.7,13,4,seed+5)-1))**2.2*.62,sharp)-.35);p.push(Math.sin(t)*r0,-60,Math.cos(t)*r0,Math.sin(t)*r0,Math.max(6,h),Math.cos(t)*r0);if(i)id.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(id);const m=new T.Mesh(g,new T.MeshBasicMaterial({color,fog:false,side:T.DoubleSide}));m.renderOrder=-5;return m;};
 const horizon=new T.Group();horizon.add(far(2500,130,520,look.hills[0],3),far(2100,60,360,look.hills[1],8));const tw=new K.Bag();tw.cyl(look.tower[0],0,60,0,7,120,8,5);tw.cyl(look.tower[1],0,128,0,17,20,12,14);tw.cyl(look.tower[0],0,180,0,3,90,6,1);const tower=tw.mesh(new T.MeshBasicMaterial({vertexColors:true,fog:false}),{cast:false,receive:false});tower.position.set(-900,190,-1850);horizon.add(tower);scene.add(horizon);
 return horizon;
}
function build(scene,course,quality){
 const Q=quality,tex=textures(Q.tex),rnd=K.seeded(1978),S=sky(scene);
 const {sun,hemi,follow}=lights(scene,Q);
 /* 땅 */
 const X0=-620,X1=760,Z0=-820,Z1=640,st=Q.cell,nx=Math.round((X1-X0)/st),nz=Math.round((Z1-Z0)/st),pos=[],uv=[],col=[],idx=[],c=new T.Color(),a=new T.Color('#fff'),b=new T.Color(),bldg=course.buildings;
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=X0+i*st,z=Z0+j*st,q=course.nearest(x,z),e=q.dist-course.at(q.d).half-MARGIN;let h=course.height(x,z,q);if(e<.5)h-=.7;pos.push(x,h,z);uv.push(x/7,z/7);
  const n=K.noise(x*.013+50,z*.013+50,4096,2),m=K.noise(x*.06+50,z*.06+50,4096,3);c.setRGB(.86+n*.34,.92+m*.2,.78+n*.2);
  const forest=smooth((h-26)/40)*smooth((-z-330)/90+smooth((Math.abs(x-40)-260)/80));b.setRGB(.52,.66,.5);c.lerp(b,forest*.8);
  if(z>250){b.setRGB(1.15,1.02,1.05);c.lerp(b,.5*smooth((z-250)/60));}
  col.push(c.r,c.g,c.b);if(i&&j){const k=j*(nx+1)+i;idx.push(k-nx-2,k-1,k-nx-1,k-nx-1,k-1,k);}}
 const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(pos,3));tg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));tg.setAttribute('color',new T.Float32BufferAttribute(col,3));tg.setIndex(idx);tg.computeVertexNormals();
 const land=new T.Mesh(tg,K.std({...tex.grass,vertexColors:true,roughness:1}));land.receiveShadow=true;scene.add(land);
 // 땅에 깔린 마당: 운동장 흙, 교사 앞 벽돌
 const drape=(x0,z0,x1,z1,mat,k,lift=.05,s=4)=>{const g=new T.PlaneGeometry(x1-x0,z1-z0,Math.ceil((x1-x0)/s),Math.ceil((z1-z0)/s));g.rotateX(-Math.PI/2);g.translate((x0+x1)/2,0,(z0+z1)/2);const P=g.attributes.position,U=g.attributes.uv;for(let i=0;i<P.count;i++){const x=P.getX(i),z=P.getZ(i),q=course.nearest(x,z),e=q.dist-course.at(q.d).half-MARGIN;P.setY(i,course.height(x,z,q)+(e<.5?-.6:lift));U.setXY(i,x/k,z/k);}g.computeVertexNormals();g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(P.count*3).fill(1),3)); // 길과 같은 재질을 쓴다. 꼭짓점 색이 없으면 새까맣게 나온다
  const m=new T.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m;};
 const mats={};for(const k of ['grass','dirt','road','brick'])mats[k]=K.std({...tex[k],roughness:k==='road'?.82:.96,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 mats.dirt.color.set('#fff2df');
 drape(-124,-196,102,-52,mats.dirt,9,.09);drape(-74,82,66,162,mats.brick,3.4,.06);drape(-74,-2,70,50,mats.brick,3.4,.06);drape(-58,-384,60,-366,mats.brick,3.4,.06);drape(-76,-298,14,-286,mats.brick,3.4,.06);drape(128,-162,204,-68,mats.brick,3.4,.07);
 /* 길: 노면별로 나누고, 바뀌는 곳은 흙먼지로 잇는다 */
 const HW=q=>q.half,w=f=>q=>[f*(q.half+MARGIN+.7),-.02-Math.max(0,Math.abs(f)-.5)*.1];
 const shoulder=new T.Mesh(ribbon(course,[q=>[-(HW(q)+MARGIN+2.4),-1.5],w(-1),w(-.5),w(0),w(.5),w(1),q=>[HW(q)+MARGIN+2.4,-1.5]],.03,(o,d)=>[o/7,d/7]),mats.grass);shoulder.receiveShadow=true;scene.add(shoulder);
 const cols=[-1,-.72,-.4,0,.4,.72,1].map(f=>q=>[f*q.half+(Math.abs(f)===1?Math.sin(q.d*.37)*.22*f+Math.sin(q.d*1.13)*.12*f:0),(1-Math.abs(f))*.05]);
 const full=ribbon(course,cols,.07,(o,d)=>[o/7,d/7]),rows=course.path.length,W=cols.length,ix=full.index.array;
 const strip={road:[],brick:[],dirt:[]};for(let i=1;i<rows;i++){const s=course.path[i].surface;strip[s].push(...ix.slice((i-1)*(W-1)*6,i*(W-1)*6));}
 for(const s in strip){const g=full.clone();g.setIndex(strip[s]);softEdge(g,mats[s],course);wear(g,mats[s],course);if(s==='brick'){const U=g.attributes.uv.clone();for(let i=0;i<U.array.length;i++)U.array[i]*=2.8;g.setAttribute('uv',U);}const m=new T.Mesh(g,mats[s]);m.receiveShadow=true;scene.add(m);}
 // 차선, 노면 글씨, 연석
 const mark=new K.Bag(),quad=(d,o,wd,ln,color)=>{const q=course.at(d);if(q.surface==='dirt')return;mark.box(color,q.x-q.tz*o,q.h+.105,q.z+q.tx*o,wd,.02,ln,Math.atan2(q.tx,q.tz),-Math.atan(q.slope));};
 for(let d=14;d<course.length-10;d+=2){const q=course.at(d);if(q.surface==='road'){if(d%10<4)quad(d,0,.16,2.02,'#e8d28a');}}
 for(const s of [-1,1]){const g=ribbon(course,[q=>[s*q.half-(s>0?.62:-.46),0],q=>[s*q.half-(s>0?.46:-.62),0]],.125,()=>[0,0]),a=g.index.array,keep=[];for(let i=1;i<rows;i++)if(course.path[i].surface==='road')keep.push(...a.slice((i-1)*6,i*6));g.setIndex(keep);const m=new T.Mesh(g,K.std({color:'#e9e9e4',polygonOffset:true,polygonOffsetFactor:-3}));m.receiveShadow=true;scene.add(m);}
 for(let i=0;i<16;i++)for(const [d,k] of [[course.start,0],[course.start+1,1],[course.finish,0],[course.finish+1,1]])quad(d,-7.5+i,1,1,(i+k)%2?'#1b1b1f':'#f6f6f2');
 const mk=mark.mesh(K.paint({roughness:.8,polygonOffset:true,polygonOffsetFactor:-3}),{cast:false});scene.add(mk);
 /* 울타리: 구간마다 재료가 다르다 */
 fence(scene,course,fenceKinds(),q=>q.surface);
 /* 나무 */
 const F=flora(Q),dens=Q.detail,blossom=[],green=[],pine=[];
 const clear=(x,z,r)=>{const q=course.nearest(x,z);return q.dist>course.at(q.d).half+MARGIN+r&&!bldg.some(b=>Math.abs(x-b.x)<b.w/2+r+2&&Math.abs(z-b.z)<b.d/2+r+2)&&!(x>-120&&x<98&&z>-192&&z<-56);};
 const put=(list,x,z,s,color)=>list.push({x,z,y:course.height(x,z)-.15,s,ry:rnd()*6,color,far:course.nearest(x,z).dist>52});
 const pinks=['#ffd9e4','#ffc6d8','#ffe6ec','#f9b9cf'],greens=['#8fb25a','#a9bf62','#789f4e','#b7c46c'];
 for(let d=8;d<course.length;d+=9)for(const s of [-1,1]){const q=course.at(d),o=s*(q.half+MARGIN+3.6+rnd()*2.6),x=q.x-q.tz*o,z=q.z+q.tx*o;if(!clear(x,z,2.4))continue;const bd=Math.min(...bldg.map(b=>Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w/2),Math.max(0,Math.abs(z-b.z)-b.d/2))));if(bd<46&&(q.name==='사랑관'||q.name==='급식실'||q.name==='체육관'||rnd()<.45))continue;const cherry=q.name==='은천로'||q.name==='정문'||q.name==='사랑관'||q.name==='급식실'||q.name==='소망관'||rnd()<.35;if(rnd()<.8)put(cherry?blossom:green,x,z,1.05+rnd()*.55,(cherry?pinks:greens)[Math.floor(rnd()*4)]);}
 for(let i=0;i<9500*dens;i++){const x=-560+rnd()*1180,z=-790+rnd()*1010;if(!clear(x,z,5))continue;const far=z<-405||x<-240||x>330,h=course.height(x,z);if(!far&&rnd()>.12)continue;if(far&&z>-60&&rnd()>.2)continue;if(z<-405&&far&&rnd()<.1)continue;const k=rnd();put(k<.13?blossom:k<.62?green:pine,x,z,1.25+rnd()*1.15,(k<.13?pinks:greens)[Math.floor(rnd()*4)]);}
 F.plant(scene,blossom,green,pine);
 /* 풀과 들꽃 */
 const tufts=[];for(let i=0;i<5200*dens;i++){const d=rnd()*course.length,q=course.at(d);if(q.surface==='dirt'&&q.name==='운동장')continue;const o=(rnd()<.5?-1:1)*(q.half+.7+rnd()*rnd()*(MARGIN+7)),x=q.x-q.tz*o,z=q.z+q.tx*o;tufts.push({x,z,y:course.height(x,z)-.03,s:.55+rnd()*.7,ry:rnd()*6});}
 F.grass(scene,root.RallyDetail.sow(tufts,{course,sun:MORNING.sun,blocks:bldg,trees:[...blossom,...green,...pine].filter(t=>!t.far)}));
 /* 봉천동: 빌라와 아파트 */
 const towns=[[],[],[],[]],apts=[],taken=[];
 const free=(x,z,r)=>clear(x,z,r+1)&&!taken.some(t=>Math.hypot(t[0]-x,t[1]-z)<t[2]+r);
 for(let i=0;i<2600*Math.max(.6,dens);i++){const x=-560+rnd()*1240,z=212+Math.pow(rnd(),1.3)*400,s=9+rnd()*7;if(!free(x,z,s*.75))continue;taken.push([x,z,s*.72]);towns[i%4].push({x,z,y:course.height(x,z)-1.6,sx:s*(1+rnd()*.35),sy:9+rnd()*7,sz:s,ry:Math.round(rnd()*3)*1.571+(rnd()-.5)*.14,color:['#ffffff','#fff3e2','#f1f4ff','#ffeedd'][i%4]});}
 for(let i=0;i<260;i++){const side=rnd()<.55,x=side?290+rnd()*220:-250-rnd()*230,z=-120+rnd()*330,s=9+rnd()*6;if(!free(x,z,s*.8))continue;taken.push([x,z,s*.78]);towns[i%4].push({x,z,y:course.height(x,z)-2.5,sx:s*1.2,sy:11+rnd()*6,sz:s,ry:Math.round(rnd()*3)*1.571,color:'#ffffff'});}
 for(let i=0;i<90;i++){const x=rnd()<.6?420+rnd()*250:-300-rnd()*260,z=20+rnd()*560;if(!free(x,z,22))continue;taken.push([x,z,20]);apts.push({x,z,y:course.height(x,z)-3,sx:34,sy:44+rnd()*20,sz:12,ry:.25+Math.round(rnd()*2)*.5,color:'#ffffff'});}
 town(scene,towns,apts);
 /* 먼 산과 남산타워 */
 const horizon=skyline(scene);
 return {tex,mats,sun,hemi,sky:S,clear,rnd,horizon,update(dt,focus,cam){F.wind.value+=dt;S.mat.uniforms.time.value+=dt;horizon.position.set(cam.x*.92,0,cam.z*.92);
  follow(focus);}};
}
root.RallyWorld={sheen,wear,roadside,softEdge,thin,dispersed,build,MORNING,DUSK,NIGHT,sky,lights,textures,ribbon,fence,fenceKinds,flora,needles,town,skyline};
})(globalThis);
