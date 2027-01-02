/* 먼 풍경: 건물 사이로 보이는 동네와 언덕, 그 너머의 산줄기. 길가 덩어리가 사라지는 거리부터 이어 받아 그린다.
   자리와 높이는 지도 자료를 쓰고, 자료가 없는 먼 집만 어림해 채운다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),{Mesher,tint}=root.NamsanMesher;
const END=1700,REACH=880;
function make(X){
 const {scene,C,D,Q,sky,inTunnel,norm,FH}=X,r=K.seeded(611),pick=a=>a[Math.floor(r()*a.length)],near=1-.4/Q.far+.00004;
 const U={fogc:{value:new T.Color()},fr:{value:new T.Vector2(60,760)},hA:{value:new T.Color()},hB:{value:new T.Color()},sunC:{value:new T.Color()},sunD:{value:new T.Vector3(0,1,0)}};
 const mat=kind=>new T.ShaderMaterial({uniforms:U,vertexColors:true,extensions:{derivatives:true},
  vertexShader:`varying vec3 vC,vN,w;varying vec2 vU;varying float vD;void main(){vC=color;vN=normal;vU=uv;w=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);float d=length(position-cameraPosition);vD=d;p.z=p.w*(d>4500.?.999985:mix(${near.toFixed(6)},.99989,sqrt(d/4500.)));gl_Position=p;}`,
  fragmentShader:`varying vec3 vC,vN,w;varying vec2 vU;varying float vD;uniform vec3 fogc,hA,hB,sunC,sunD;uniform vec2 fr;
  float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 N=normalize(vN),c=vC;float sh=1.;
  ${kind===0?`{ // 집과 아파트: 층마다 창 한 줄
   vec2 e=fwidth(vU)+1e-4,f=fract(vU);float far=smoothstep(.3,.8,max(e.x,e.y)),wn=step(.001,vU.y)*mix(smoothstep(.18-e.x,.18+e.x,f.x)*smoothstep(.82+e.x,.82-e.x,f.x)*smoothstep(.28-e.y,.28+e.y,f.y)*smoothstep(.78+e.y,.78-e.y,f.y),.32,far);
   c=mix(c,mix(vec3(.10,.13,.17),vec3(.30,.38,.46),h(floor(vU)+.5)),wn*.8);}`
  :`{ // 숲은 나무 꼭대기가 모인 결로, 집이 모인 땅은 밝은 흙빛으로
   float wd=step(vU.x,.5),a=smoothstep(900.,160.,vD);vec2 p=w.xz/5.5;vec2 i=floor(p);float m=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=i+vec2(float(x),float(y));vec2 o=g+vec2(h(g),h(g+7.3));float q=length(o-p);if(q<m){m=q;id=h(g+3.1);}}
   vec3 leaf=id<.40?vec3(.10,.15,.045):id<.66?vec3(.17,.19,.05):id<.82?vec3(.34,.17,.035):id<.93?vec3(.40,.25,.05):vec3(.26,.07,.03);float tuft=mix(.55,1.18*(1.-m*.95)+.12,a*.9);
   c=mix(c,leaf*tuft*1.45*(.75+.5*n(w.xz/46.)),wd*step(vD,4500.));}`}
   float l=max(dot(N,sunD),0.);vec3 lit=c*(mix(hB,hA,N.y*.5+.5)+sunC*l)/3.14159;
   float k=smoothstep(fr.x,fr.y,vD);k=max(k,1.-exp(-pow(vD/620.,1.15)*.78));k=min(k,vD>4500.?vU.x:.90);gl_FragColor=vec4(mix(lit,fogc,k),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
 const M0=mat(0),M1=mat(1),cell=new Map(),G=520,B=(x,z,k)=>{const q=Math.floor(x/G)+','+Math.floor(z/G)+','+k;if(!cell.has(q))cell.set(q,{k,m:new Mesher()});return cell.get(q).m;};
 // 집: 지도에 있는 것은 그 자리에, 자료가 끝나는 곳부터는 어림해서
 const WALL=['#d9d4c8','#cfc6b6','#c2a592','#a97a66','#b8b6b0','#dedbd2','#9c6e5b','#c9bda6'],ROOF=['#8f8b82','#5f8468','#7a8287','#a19a8c','#6d8f76','#9b6a5a'];
 const house=(x,z,w,d,ry,y,fl,wall,roof)=>{const m=B(x,z,0),s=Math.sin(ry),c=Math.cos(ry),PT=(a,b)=>[x+(a*c*d+b*s*w)*.5,z+(-a*s*d+b*c*w)*.5],cs=[PT(-1,1),PT(1,1),PT(1,-1),PT(-1,-1)],H=fl*FH+.8;
  for(let i=0;i<4;i++){const a=cs[i],e=cs[(i+1)%4],n=Math.max(1,Math.round(Math.hypot(a[0]-e[0],a[1]-e[1])/3.3));m.wall(a[0],a[1],e[0],e[1],y-9,y,[0,-.01,1,-.01,1,-.005,0,-.005],tint(wall,.72));m.wall(a[0],a[1],e[0],e[1],y,y+H,[0,.002,n,.002,n,fl+.28,0,fl+.28],wall);}
  m.flat(cs,y+H,roof);if(fl>2){const q=PT(.2,.2);m.box(tint(wall,.9),q[0],y+H,q[1],Math.min(3.4,w*.3),2.2,Math.min(3,d*.3),ry);}};
 let count=0;for(const b of D.bld){const x=b[0]+D.x0,z=b[1]+D.z0,q=C.nearest(x,z);if(q.d>END+60)continue;const fl=b[5],s=Math.hypot(b[2],b[3])*.25,hs=[C.height(x-s,z-s),C.height(x+s,z+s),C.height(x-s,z+s),C.height(x+s,z-s)],y=mix(Math.min(...hs),Math.max(...hs),.35),ap=b[6]===4;house(x,z,b[2],b[3],b[4]*Math.PI/180,y,fl,tint(ap?pick(['#e6e1d6','#dcd9d0','#e4ddd0']):b[6]===0?pick(['#a5705c','#b08873','#94604f']):pick(WALL),.86+r()*.2),tint(pick(ROOF),.85+r()*.3));count++;}
 const from=C.nearest?1:0;void from;const at=(i,j)=>C.wild(D.x0+i*D.cell,D.z0+j*D.cell),kind=(i,j)=>+D.kind[clamp(j,0,D.h-1)*D.w+clamp(i,0,D.w-1)],ok=new Uint8Array(D.w*D.h),dist=new Float32Array(D.w*D.h).fill(9e9);
 for(let j=0;j<D.h;j++)for(let i=0;i<D.w;i++){const q=C.nearest(D.x0+i*D.cell,D.z0+j*D.cell);if(q.d<=END+40&&q.dist<REACH&&kind(i,j)!==2){ok[j*D.w+i]=1;dist[j*D.w+i]=q.dist;}}
 const H=(i,j)=>{const k=j*D.w+i;return at(i,j)+(kind(i,j)===3?4+K.noise(i*.9,j*.9,997,4)*5:0)-(dist[k]<170?2.2:0);};
 for(let j=0;j<D.h-1;j++)for(let i=0;i<D.w-1;i++){if(!(ok[j*D.w+i]&&ok[j*D.w+i+1]&&ok[(j+1)*D.w+i]&&ok[(j+1)*D.w+i+1]))continue;const q=[[0,1],[1,1],[1,0],[0,0]].map(([a,b])=>[D.x0+(i+a)*D.cell,H(i+a,j+b),D.z0+(j+b)*D.cell]),wd=kind(i,j)===3||kind(i,j)===1&&dist[j*D.w+i]>120,v=.85+r()*.25;
  const nn=[[0,1],[1,1],[1,0],[0,0]].map(([a,b])=>{const u=clamp(i+a,1,D.w-2),w=clamp(j+b,1,D.h-2),x=at(u-1,w)-at(u+1,w),z=at(u,w-1)-at(u,w+1),l=Math.hypot(x,2*D.cell,z);return [x/l,2*D.cell/l,z/l];}),m=B(q[3][0],q[3][2],1);m.quad(...q,[0,1,0],[wd?0:1,0,wd?0:1,0,wd?0:1,0,wd?0:1,0],[.30*v,.285*v,.25*v]);m.n.splice(-12,12,...nn.flat());
  // 자료가 끝난 바깥의 집
  const dd=dist[j*D.w+i];if(!wd&&dd>320&&kind(i,j)===0)for(let k=0;k<2;k++)if(r()<.72){const x=D.x0+(i+.15+r()*.7)*D.cell,z=D.z0+(j+.15+r()*.7)*D.cell,ap=r()<.05,fl=ap?14+Math.floor(r()*9):2+Math.floor(r()*3.4);house(x,z,ap?34:9+r()*6,ap?13:8+r()*5,r()<.5?.3:.3+Math.PI/2,C.wild(x,z),fl,tint(ap?'#e4dfd4':pick(WALL),.86+r()*.2),tint(pick(ROOF),.85+r()*.3));count++;}}
 // 먼 산줄기. 방위마다 높이를 달리한다: 북쪽 북한산, 남쪽 관악산, 동쪽과 서쪽은 낮은 산
 const o=C.at(800),far=new Mesher(),peak=(a,c,w,h)=>{let t=Math.atan2(Math.sin(a-c),Math.cos(a-c))/w;return h*Math.exp(-t*t);};
 for(const [R,lift,k,hz] of [[5600,1.5,1,.80],[5000,.85,2.3,.68]]){const n=220,hh=i=>{const a=i/n*6.28319,e=peak(a,0,.42,300)+peak(a,.5,.3,150)+peak(a,3.3,.5,430)+peak(a,2.4,.35,230)+peak(a,-1.5,.5,120)+peak(a,1.5,.5,140)+46,q=(i%n)*k;return o.h+lift*e*(.62+.55*K.noise(q*.11,k,997,1)+.3*K.noise(q*.37,k,997,2)+.14*K.noise(q*1.3,k,997,3));};
  for(let i=0;i<n;i++){const P=(i,y)=>{const a=i/n*6.28319;return [o.x+Math.sin(a)*R,y,o.z-Math.cos(a)*R];},a=P(i,hh(i)),b=P(i+1,hh(i+1)),v=.8+.35*K.noise(i*.9,k,997,7);far.quad(P(i+1,-40),P(i,-40),a,b,[0,.6,0],[hz,0,hz,0,hz,0,hz,0],[.10*v,.15*v,.10*v]);far.i.push(far.v-4,far.v-2,far.v-3,far.v-4,far.v-1,far.v-2);}}
 const all=[];for(const {k,m} of cell.values()){if(!m.v)continue;const o=new T.Mesh(m.geometry(),k?M1:M0);o.renderOrder=-1;scene.add(o);all.push(o);}
 {const o=new T.Mesh(far.geometry(),M1);o.frustumCulled=false;o.renderOrder=-3;scene.add(o);all.push(o);}
 for(const o of all){o.matrixAutoUpdate=false;o.castShadow=o.receiveShadow=false;}
 const tmp=new T.Vector3();let on=true;
 return {count,update(d){const v=d<2130&&!(inTunnel(d)&&inTunnel(d+40));if(v!==on){on=v;for(const o of all)o.visible=v;}if(!v)return;U.fogc.value.copy(scene.fog.color);U.fr.value.set(scene.fog.near,scene.fog.far);U.hA.value.copy(sky.hemi.color).multiplyScalar(sky.hemi.intensity);U.hB.value.copy(sky.hemi.groundColor).multiplyScalar(sky.hemi.intensity);U.sunC.value.copy(sky.sun.color).multiplyScalar(sky.sun.intensity);U.sunD.value.copy(tmp.copy(sky.sun.position).sub(sky.sun.target.position).normalize());}};
}
root.NamsanVista={make};
})(globalThis);
