/* 풍경의 잔손질: 바닥에서 튄 빛, 물에 일렁이는 빛무늬, 자리를 가려 심는 풀, 창문 아래 얼룩과 쇠붙이 아래 녹물.
   모두 코드로 그리고, 주행과 기록에는 닿지 않는다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
// 묶음마다 켜고 끈다. 1을 0으로 바꾸면 그것만 예전 모습으로 돌아간다: light 바닥에서 튄 빛, water 물, grass 풀, stain 낡은 흔적,
// show 결승 폭죽과 관중 환호와 그랑프리 시상식, sway 차체의 기울고 출렁이는 모습, sky 해 쪽으로 번지는 금빛, tree 나무 위아래 빛깔
const ON={light:1,water:1,grass:1,stain:1,show:1,sway:1,sky:1,tree:1};
/* ① 바닥에서 튄 빛. 해가 비춘 땅의 빛깔이 그늘진 벽과 차 밑으로 되돌아온다. 코스마다 해의 세기와 구역의 바닥 빛깔로 정하고, 반구광의 아래쪽 빛깔로 넣어 그리는 시간이 늘지 않는다 */
const SOIL={road:'#85807a',brick:'#b06c52',cement:'#b9b3a8',dirt:'#c09a68',grass:'#8ea35a',snow:'#eef5ff'};
const BOUNCE={
 school:{k:1.15,sky:.12},alley:{k:.55,sky:.12,zones:{'시장 골목':'#d98a4e'}},
 grand:{k:1,sky:.08,zones:{'도심':'#7a68d8','서광대교':'#5f74c8','서광터널':'#d99a52','한강공원':'#6f86c0'}},
 meadow:{k:.55,sky:.08,zones:{'버섯 숲':'#8a6fd0','별빛 여울':'#6fb6d8','무지개 다리':'#e6dcff'}},
 skyport:{k:.8,sky:.06,zones:{'구름 언덕':'#eef2ff','하늘 대교':'#dfe8f6'}},
 store:{k:.6,sky:.06,zones:{'아이스크림 냉동고':'#e6f2ff'}},
 jeju:{k:.72,sky:.06,zones:{'한라산 눈길':'#e8f2ff','모래 해변길':'#cdbd98','바람의 오름':'#c98a52','검은 바위 해안':'#5f6a70'}}};
function bounce(world,course,look){
 const B=BOUNCE[course.id];if(!ON.light||!B||!world.hemi)return {update(){}};const hemi=world.hemi,base=hemi.groundColor.clone(),sky=hemi.color.clone(),want=new T.Color(),now=new T.Color(),sun=new T.Color(),gray=new T.Color(),soil={};let first=true;
 const tone=q=>{const c=B.zones&&B.zones[q.name]||SOIL[q.surface]||SOIL.road;return soil[c]||(soil[c]=new T.Color(c));};
 return {update(dt,d){const a=tone(course.at(d)),b=tone(course.at(Math.min(course.length-1,d+26)));want.copy(a).lerp(b,.5);{const g=want.r*.3+want.g*.5+want.b*.2;gray.setRGB(g,g,g);want.lerp(gray,.45);}const k=first?1:Math.min(1,dt*1.6);first=false;now.lerp(want,k);
  // 해가 셀수록 많이 튀고, 밤에는 간판과 가로등이 비춘 만큼만 튄다
  sun.copy(world.sun.color);const s=B.k*(.55+.45*Math.min(1,world.sun.intensity/6));hemi.groundColor.copy(base).multiplyScalar(1-Math.min(1,s)).add(sun.multiply(now).multiplyScalar(4.4*s));hemi.color.copy(sky).lerp(now,B.sky);}};
}
/* ② 물. 얕은 바닥에 일렁이는 빛무늬와, 비스듬히 볼수록 하늘이 더 비치는 물빛. 젖은 길의 비침은 shine.js에 있어 여기서는 물만 다룬다. depth: 얕을수록 1에 가까운 셈 */
const W={time:{value:0},on:{value:1},net:{value:null}};
const net=()=>W.net.value||(W.net.value=K.texture(K.canvas(128,128,g=>{const d=g.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const u=x/128,v=y/128,wx=(K.fbm(u,v,4,3,41)-.5)*.09,wy=(K.fbm(u,v,4,3,42)-.5)*.09,[a,b]=K.cells(u+wx,v+wy,6,77),e=1-smooth((b-a)/.34),i=(y*128+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=Math.round(255*e);d.data[i+3]=255;}g.putImageData(d,0,0);}),{srgb:false}));
function water(m,{k=.5,size=.16,depth='1.',light='vec3(1.,.97,.86)',sky='vec3(.6,.78,.95)',fresnel=.4}={}){if(!ON.water)return m;
 net();return root.RallyShine.hook(m,'water'+[k,size,depth,light,sky,fresnel].join(),s=>{s.uniforms.net=W.net;s.uniforms.netT=W.time;s.uniforms.netOn=W.on;
  s.vertexShader='varying vec3 vNet;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 netW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nnetW=instanceMatrix*netW;\n#endif\nvNet=(modelMatrix*netW).xyz;');
  s.fragmentShader='varying vec3 vNet;uniform sampler2D net;uniform float netT,netOn;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`if(netOn>.5){vec2 nq=vNet.xz*${size.toFixed(3)};float nd=length(vViewPosition),nf=1.-smoothstep(45.,130.,nd),n1=texture2D(net,nq+vec2(netT*.034,netT*.021)).r,n2=texture2D(net,nq*1.31+vec2(.37-netT*.027,netT*.031)).r,nr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),5.);
   float nk=clamp(${depth},0.,1.)*nf;outgoingLight=mix(outgoingLight*(1.-${(k*.5).toFixed(3)}*nk),${sky},nr*${fresnel.toFixed(2)})+${light}*(min(1.,n1*n2*2.2)*${k.toFixed(3)})*nk;}
   #include <opaque_fragment>`);});
}
/* ③ 풀. 차가 밟는 길가는 짧고 성기게, 울타리 밑은 우거지게, 건물과 나무 그늘은 성기고 짙게, 물가는 길고 촘촘하게 심는다. 길 위에는 심지 않는다.
   원래 뿌린 자리에서 덜어 내고 더하므로 나무와 건물의 자리는 바뀌지 않는다 */
function sow(list,{course,sun,blocks=[],trees=[],wet,bare,high=(x,z)=>course.height(x,z),more=root.RallyApp&&root.RallyApp.save.gfx==='low'?2.3:1.7}){if(!ON.grass)return list;
 const r=K.seeded(2027),out=[],cap=list.length*more,sx=sun?sun.x/Math.max(.2,sun.y):0,sz=sun?sun.z/Math.max(.2,sun.y):0,grid=new Map(),cell=(x,z)=>Math.floor(x/8)+','+Math.floor(z/8);
 for(const t of trees){const x=t.x-sx*3.4*t.s,z=t.z-sz*3.4*t.s,k=cell(x,z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push([x,z,2.9*t.s]);}
 const shadeAt=(x,z)=>{for(const b of blocks)for(const t of [2,6,11,17])if(t<b.h&&Math.abs(x+sx*t-b.x)<b.w/2&&Math.abs(z+sz*t-b.z)<b.d/2)return 1;
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const [a,b,c] of grid.get(cell(x+i*8,z+j*8))||[])if((a-x)**2+(b-z)**2<c*c)return .75;return 0;};
 const col=new T.Color(),dry=new T.Color('#d8c684'),deep=new T.Color('#64825c'),lush=new T.Color('#98c874'),plain=new T.Color('#b8cc88');
 for(const t of list){const q=course.nearest(t.x,t.z),p=course.at(q.d),o=q.dist-p.half;if(o<.55)continue;
  const n=K.noise(t.x*.11+60,t.z*.11+60,4096,5),shade=shadeAt(t.x,t.z),w=wet?clamp(wet(t.x,t.z)):0,salt=bare?clamp(bare(t.x,t.z)):0,edge=Math.abs(o-course.margin),track=o<1.3?.45:1,line=1+.9*smooth((1.5-edge)/1.2);
  const k=more*.78*Math.max(.14,n*2.5-.5)*track*line*(1-.5*shade)*(1+.9*w)*(1-.8*salt);let c=Math.floor(k+r());
  for(let i=0;i<c&&out.length<cap;i++){const x=t.x+(i?(r()-.5)*2.8:0),z=t.z+(i?(r()-.5)*2.8:0);if(i){const a=course.nearest(x,z),e=a.dist-course.at(a.d).half;if(e<.55||o>course.margin&&e<course.margin+.45)continue;}
   const s=t.s*(.6+.5*n)*(track<1?.62:1)*(1+.28*(line-1))*(1-.25*shade);col.copy(plain).lerp(dry,clamp((.62-n)*1.1)*(1-shade)*(1-w)).lerp(deep,shade*.85).lerp(lush,w*.8);
   out.push({x,z,y:i?high(x,z)-.03:t.y,ry:i?r()*6:t.ry,sx:s,sy:s*(1+w*(.5+r()*.7)),sz:s,color:'#'+col.getHexString()});}}
 return out;
}
/* 나무 색: 한 그루 안에서는 아래와 위의 빛깔이 다르고, 서 있는 자리마다 조금씩 노랗거나 푸르다. tone: [아래 높이, 위 높이, 아래 빛, 위 빛]. 색만 곱하므로 그리는 횟수와 그림은 늘지 않는다 */
const leaf={on:ON.tree,key:t=>t.join(),paint(s,[lo,hi,a,b]){if(!ON.tree)return;const v=c=>`vec3(${c.map(x=>x.toFixed(3)).join()})`;
  s.vertexShader='varying vec2 vLeaf;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\nvLeaf=vec2(smoothstep(${lo.toFixed(2)},${hi.toFixed(2)},position.y),.5);\n#ifdef USE_INSTANCING\nvLeaf.y=.5+.25*sin(instanceMatrix[3].x*.071+instanceMatrix[3].z*.043)+.25*sin(instanceMatrix[3].x*.9+instanceMatrix[3].z*1.3);\n#endif`);
  s.fragmentShader='varying vec2 vLeaf;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\ndiffuseColor.rgb*=mix(${v(a)},${v(b)},vLeaf.x)*mix(vec3(.88,1.02,1.06),vec3(1.14,1.02,.84),vLeaf.y);`);},
 dress(m,t){if(ON.tree){m.onBeforeCompile=s=>leaf.paint(s,t);m.customProgramCacheKey=()=>'dress'+leaf.key(t);}return m;}};
/* ④ 낡은 흔적. 얼룩은 창문 아래와 처마 밑에, 녹물은 쇠붙이 아래에만 흘러내린다. 아무 데나 묻히지 않는다.
   한 장의 그림에 윗줄은 빗물 얼룩 네 가지, 아랫줄은 녹물 네 가지를 담아 벽 위에 얇게 덧붙인다 */
// 녹물은 붉지 않은 흙갈색으로 옅게 둔다. 붉고 또렷하면 다른 것으로 보인다
let sheet=null;const streaks=(g,r,x,y,w,h,rgb,a,n)=>{
 const soft=(X,b,l,k)=>{const m=Math.max(3,Math.ceil(b));for(let s=0;s<m;s++){const e=Math.sin((s+.5)/m*Math.PI),q=g.createLinearGradient(0,y,0,y+l*(.7+.3*e));for(const [t,v] of [[0,.55],[.12,1],[.45,.55],[1,0]])q.addColorStop(t,`rgba(${rgb},${k*v*e})`);g.fillStyle=q;g.fillRect(X+b*s/m,y,b/m+.6,l);}};
 soft(x,w,h*.34,a*.5); // 창턱 밑에 고르게 앉은 때
 for(let i=0;i<n;i++){const e=r(),u=i<n*.5?(r()<.5?e*.2:1-e*.2):e,b=w*(.05+r()*.13),l=h*(.35+r()*.65)*(1-.4*Math.sin(u*Math.PI));soft(x+u*(w-b),b,l,a*(.25+r()*.45));}};
const stainMap=()=>{if(sheet)return sheet;sheet=K.texture(K.canvas(512,256,g=>{const r=K.seeded(64);for(let i=0;i<4;i++){streaks(g,r,i*128+5,2,118,120,'54,49,43',.62,9+i*2);streaks(g,r,i*128+5,130,118,120,i%2?'92,76,58':'104,86,64',.76,6+i*2);}}),{repeat:false});return sheet;};
const stainMat=()=>new T.MeshLambertMaterial({map:stainMap(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,visible:!!ON.stain});
// 그림 칸 하나를 잘라 쓴 판. kind 0 빗물 얼룩, 1 녹물
function patch(kind,i,flip){const g=new T.PlaneGeometry(1,1),U=g.attributes.uv,a=(i%4)/4+.008,b=.234,v=kind?0:.5;for(let k=0;k<4;k++){const u=flip?1-U.getX(k):U.getX(k);U.setXY(k,a+u*b,v+.008+U.getY(k)*.484);}return g;}
function stains(scene,fade=1,size=90){const cells=new Map();return {
 // x,y,z: 얼룩이 시작되는 윗변의 가운데
 put(kind,x,y,z,ry,w,h,r){const k=Math.floor(x/size)+','+Math.floor(z/size);if(!cells.has(k))cells.set(k,new K.Bag());cells.get(k).add(patch(kind,Math.floor(r()*4),r()<.5),'#fff',K.M(x,y-h/2,z,ry,w,h,1));},
 flush(){if(!cells.size||!ON.stain)return;const m=stainMat();m.opacity=fade;for(const b of cells.values()){const o=b.mesh(m,{cast:false});o.renderOrder=1;scene.add(o);}}};}
// 벽 그림을 그릴 때 창문 아래에 바로 흘려 둔다
const drip=(g,r,x,y,w,h,a=.3,rgb='52,46,40')=>ON.stain&&streaks(g,r,x,y,w,h,rgb,a,Math.max(4,Math.round(w/14)));
const tick=dt=>{W.time.value+=dt;W.on.value=root.RallyShine.FX.on?1:0;};
root.RallyDetail={ON,leaf,bounce,BOUNCE,SOIL,water,sow,stains,stainMat,patch,drip,tick};
})(globalThis);
