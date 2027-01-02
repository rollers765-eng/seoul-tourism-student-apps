/* 먼 풍경: 건물 사이로 보이는 동네와 언덕, 그 너머의 산줄기. 길가 덩어리가 사라지는 거리부터 이어 받아 그린다.
   자리와 높이는 지도 자료를 쓰고, 자료가 없는 먼 집만 어림해 채운다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),{Mesher,tint}=root.NamsanMesher;
const REACH=880,SEEN=3000;
function make(X){
 const {scene,C,D,Q,sky,inTunnel,norm,FH}=X;let r=K.seeded(611),hold=null;const pick=a=>a[Math.floor(r()*a.length)],near=1-.4/Q.far+.00004;
 const U={fogc:{value:new T.Color()},fr:{value:new T.Vector2(60,760)},hA:{value:new T.Color()},hB:{value:new T.Color()},sunC:{value:new T.Color()},sunD:{value:new T.Vector3(0,1,0)},win:{value:0},deepK:{value:620},night:{value:0},dusk:{value:0}};
 const PUSH=`p.z=p.w*(d>4500.?.999985:mix(${near.toFixed(6)},.99989,sqrt(d/4500.)));`,mat=kind=>new T.ShaderMaterial({uniforms:U,vertexColors:true,extensions:{derivatives:true},
  vertexShader:`varying vec3 vC,vN,w;varying vec2 vU;varying float vD;void main(){vC=color;vN=normal;vU=uv;w=(modelMatrix*vec4(position,1.)).xyz;vec4 p=projectionMatrix*viewMatrix*vec4(w,1.);float d=length(w-cameraPosition);vD=d;${PUSH}gl_Position=p;}`,
  fragmentShader:`varying vec3 vC,vN,w;varying vec2 vU;varying float vD;uniform vec3 fogc,hA,hB,sunC,sunD;uniform vec2 fr;uniform float win,deepK,night,dusk;
  float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 N=normalize(vN),c=vC,gl=vec3(0.);
  ${kind===0?`{ // 집과 아파트: 층마다 창 한 줄
   vec2 e=fwidth(vU)+1e-4,f=fract(vU);float far=smoothstep(.3,.8,max(e.x,e.y)),r=h(floor(vU)+.5),wn=step(0.,vU.y)*step(abs(N.y),.5)*mix(smoothstep(.18-e.x,.18+e.x,f.x)*smoothstep(.82+e.x,.82-e.x,f.x)*smoothstep(.28-e.y,.28+e.y,f.y)*smoothstep(.78+e.y,.78-e.y,f.y),.32,far);
   c=mix(c,mix(vec3(.13,.16,.20),vec3(.25,.32,.39),r),wn*.8);c*=vU.y<0.?.72:1.;
   // 해가 지면 창마다 불이 켜진다. 멀면 평균 밝기로
   float on=mix(step(.56,r)*(.45+.9*h(floor(vU)+9.5)),.34,far);gl=mix(vec3(1.,.62,.28),vec3(.85,.9,1.),step(.86,r)*(1.-far))*wn*on*win*.62;}`
  :`{ // 숲은 나무 꼭대기가 모인 결로, 집이 모인 땅은 밝은 흙빛으로
   float wd=step(vU.x,.5),a=smoothstep(900.,160.,vD);vec2 p=w.xz/5.5;vec2 i=floor(p);float m=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=i+vec2(float(x),float(y));vec2 o=g+vec2(h(g),h(g+7.3));float q=length(o-p);if(q<m){m=q;id=h(g+3.1);}}
   vec3 leaf=id<.40?vec3(.10,.15,.045):id<.66?vec3(.17,.19,.05):id<.82?vec3(.34,.17,.035):id<.93?vec3(.40,.25,.05):vec3(.26,.07,.03);float tuft=mix(.55,1.18*(1.-m*.95)+.12,a*.9);
   c=mix(c,leaf*tuft*1.45*(.75+.5*n(w.xz/46.)),wd*step(vD,4500.));
   // 밤의 골목 불빛
   vec2 g=w.xz/13.;float lp=h(floor(g)+3.3);gl=vec3(1.,.55,.22)*night*step(.99,vU.x)*mix(step(.72,lp)*smoothstep(.34,.05,length(fract(g)-.5))*.8,.045,smoothstep(.25,.7,max(fwidth(g.x),fwidth(g.y))))*step(vD,4500.);}`}
   c*=1.-dusk;float l=max(dot(N,sunD),0.);vec3 lit=c*(mix(hB,hA,N.y*.5+.5)+sunC*l)/3.14159;
   float k=smoothstep(fr.x,fr.y,vD);k=max(k,1.-exp(-pow(vD/deepK,1.15)*.78));k=min(k,vD>4500.?vU.x:.90);${kind===1?'k*=1.-.55*(1.-step(.5,vU.x))*smoothstep(0.,.05,night);':''}gl_FragColor=vec4(mix(lit,fogc*(vD>4500.?1.-.62*min(1.,night):1.),k)+gl*(1.-k*.72),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
 const M0=mat(0),M1=mat(1),M2=X.water(PUSH),cell=new Map(),G=520,B=(x,z,k)=>{if(hold)return hold[k]||(hold[k]=new Mesher());const q=Math.floor(x/G)+','+Math.floor(z/G)+','+k;if(!cell.has(q))cell.set(q,{k,m:new Mesher()});return cell.get(q).m;};
 // 집: 지도에 있는 것은 그 자리에, 자료가 끝나는 곳부터는 어림해서
 const WALL=['#d9d4c8','#cfc6b6','#c2a592','#a97a66','#b8b6b0','#dedbd2','#9c6e5b','#c9bda6'],ROOF=['#8f8b82','#5f8468','#7a8287','#a19a8c','#6d8f76','#9b6a5a'];
 let count=0;const house=(x,z,w,d,ry,y,fl,wall,roof)=>{const m=B(x,z,0),s=Math.sin(ry),c=Math.cos(ry),PT=(a,b)=>[x+(a*c*d+b*s*w)*.5,z+(-a*s*d+b*c*w)*.5],cs=[PT(-1,1),PT(1,1),PT(1,-1),PT(-1,-1)],H=fl*FH+.8;
  for(let i=0;i<4;i++){const a=cs[i],e=cs[(i+1)%4],n=Math.max(1,Math.round(Math.hypot(a[0]-e[0],a[1]-e[1])/3.3));const u=32*((count*4+i)%61),v0=-9*(fl+.28)/H;m.wall(a[0],a[1],e[0],e[1],y-9,y+H,[u,v0,u+n,v0,u+n,fl+.28,u,fl+.28],wall);}count++;
  m.flat(cs,y+H,roof);if(fl>3){const q=PT(.2,.2);m.box(tint(wall,.9),q[0],y+H,q[1],Math.min(3.4,w*.3),2.2,Math.min(3,d*.3),ry);}};
 const old=b=>{if(X.moved.has(b))return;const x=b[0]+D.x0,z=b[1]+D.z0;if(X.clear(x,z,Math.hypot(b[2],b[3])/2))return;const q=C.nearest(x,z),br=D.bridge&&q.d>D.bridge[0]&&q.d<D.bridge[1];if(br&&q.dist<22+Math.hypot(b[2],b[3])*.25)return;const fl=Math.min(b[5],br?2:!X.later&&q.d>5900?4:99),s=Math.hypot(b[2],b[3])*.25,hs=[C.height(x-s,z-s),C.height(x+s,z+s),C.height(x-s,z+s),C.height(x+s,z-s)],y=mix(Math.min(...hs),Math.max(...hs),.35),ap=b[6]===4;house(x,z,b[2],b[3],b[4]*Math.PI/180,y,fl,tint(ap?pick(['#e6e1d6','#dcd9d0','#e4ddd0']):b[6]===0?pick(['#a5705c','#b08873','#94604f']):pick(WALL),.86+r()*.2),tint(pick(ROOF),.85+r()*.3));};
 if(!X.later)D.bld.forEach(old);
 const at=(i,j)=>C.wild(D.x0+i*D.cell,D.z0+j*D.cell),kind=(i,j)=>+D.kind[clamp(j,0,D.h-1)*D.w+clamp(i,0,D.w-1)],ok=new Uint8Array(D.w*D.h),dist=new Float32Array(D.w*D.h).fill(9e9);
 for(let j=0;j<D.h;j++)for(let i=0;i<D.w;i++){if(kind(i,j)===9)continue;const q=C.nearest(D.x0+i*D.cell,D.z0+j*D.cell);if(q.dist<(X.later?940:q.d>2050&&q.d<2950?1300:REACH)){ok[j*D.w+i]=1;dist[j*D.w+i]=q.dist;}}
 // 성긴 먼 땅이 길 위로 솟지 않게: 길 가까이에서는 길보다 낮게, 그 밖에서는 촘촘한 땅보다 낮게
 const low=(i,j,s)=>{if(s>170)return 1e9;const x=D.x0+i*D.cell,z=D.z0+j*D.cell,q=C.nearest(x,z),p=C.at(q);return p.tunnel&&C.at(q.d-60).tunnel&&C.at(q.d+60).tunnel?1e9:Math.min(C.height(x,z,q)-2.2,s<p.half+56?Math.min(p.h,C.at(q.d-40).h,C.at(q.d+40).h)-3:1e9);};
 const H=(i,j)=>{const k=j*D.w+i,top=X.later?low(i,j,dist[k]):1e9;if(kind(i,j)===2)return C.water-5;return Math.min(top,at(i,j)+(kind(i,j)===3||kind(i,j)===1&&at(i,j)>70?4+K.noise(i*.9,j*.9,997,4)*5:0)-(dist[k]<170?2.2:0));};
 const land=(i,j)=>{if(!(ok[j*D.w+i]&&ok[j*D.w+i+1]&&ok[(j+1)*D.w+i]&&ok[(j+1)*D.w+i+1]))return;const kk=[kind(i,j),kind(i+1,j),kind(i,j+1),kind(i+1,j+1)],nw=kk.filter(k=>k===2).length;if(nw){const a=D.x0+i*D.cell,b=D.z0+j*D.cell,e=D.cell;B(a+e/2,b+e/2,2).flat([[a,b+e],[a+e,b+e],[a+e,b],[a,b]],C.water,[1,1,1]);if(nw===4)return;}const q=[[0,1],[1,1],[1,0],[0,0]].map(([a,b])=>[D.x0+(i+a)*D.cell,H(i+a,j+b),D.z0+(j+b)*D.cell]),wd=kind(i,j)===3||!X.later&&D.z0+j*D.cell<-700&&at(i,j)>72||kind(i,j)===1&&dist[j*D.w+i]>120,v=.85+r()*.25;
  const nn=[[0,1],[1,1],[1,0],[0,0]].map(([a,b])=>{const u=clamp(i+a,1,D.w-2),w=clamp(j+b,1,D.h-2),x=at(u-1,w)-at(u+1,w),z=at(u,w-1)-at(u,w+1),l=Math.hypot(x,2*D.cell,z);return [x/l,2*D.cell/l,z/l];}),m=B(q[3][0],q[3][2],1);const fk=X.later?kind(i,j):0,uw=wd?0:fk===4||fk===5||fk===1?.7:1;m.quad(...q,[0,1,0],[uw,0,uw,0,uw,0,uw,0],fk===4?[.36*v,.33*v,.15*v]:fk===1?[.20*v,.24*v,.10*v]:fk===5?[.34*v,.34*v,.34*v]:[.30*v,.285*v,.25*v]);m.n.splice(-12,12,...nn.flat());
  // 자료가 끝난 바깥의 집
  const dd=dist[j*D.w+i];if(!wd&&dd>320&&kind(i,j)===0&&(!X.later||X.homes(i,j)))for(let k=0;k<2;k++)if(r()<.72){const x=D.x0+(i+.15+r()*.7)*D.cell,z=D.z0+(j+.15+r()*.7)*D.cell,ap=r()<.05,fl=ap?14+Math.floor(r()*9):2+Math.floor(r()*3.4);house(x,z,ap?34:9+r()*6,ap?13:8+r()*5,r()<.5?.3:.3+Math.PI/2,C.wild(x,z),fl,tint(ap?'#e4dfd4':pick(WALL),.86+r()*.2),tint(pick(ROOF),.85+r()*.3));}};
 if(!X.later)for(let j=0;j<D.h-1;j++)for(let i=0;i<D.w-1;i++)land(i,j);
 // 먼 산줄기. 방위마다 높이를 달리한다: 북쪽 북한산, 남쪽 관악산, 동쪽과 서쪽은 낮은 산
 const o={x:0,h:0,z:0},far=new Mesher(),peak=(a,c,w,h)=>{let t=Math.atan2(Math.sin(a-c),Math.cos(a-c))/w;return h*Math.exp(-t*t);};
 for(const [R,lift,k,hz] of [[5600,1.5,1,.80],[5000,.85,2.3,.68]]){const n=220,hh=i=>{const a=i/n*6.28319,e=X.later?peak(a,.9,.5,330)+peak(a,.1,.4,170)+peak(a,2.7,.5,330)+peak(a,-2.2,.5,110)+peak(a,-.9,.3,90)+40:peak(a,0,.42,300)+peak(a,.5,.3,150)+peak(a,3.3,.5,430)+peak(a,2.4,.35,230)+peak(a,-1.5,.5,120)+peak(a,1.5,.5,140)+46,q=(i%n)*k;return o.h+lift*e*(.62+.55*K.noise(q*.11,k,997,1)+.3*K.noise(q*.37,k,997,2)+.14*K.noise(q*1.3,k,997,3));};
  for(let i=0;i<n;i++){const P=(i,y)=>{const a=i/n*6.28319;return [o.x+Math.sin(a)*R,y,o.z-Math.cos(a)*R];},a=P(i,hh(i)),b=P(i+1,hh(i+1)),v=.8+.35*K.noise(i*.9,k,997,7);far.quad(P(i+1,-40),P(i,-40),a,b,[0,.6,0],[hz,0,hz,0,hz,0,hz,0],[.10*v,.15*v,.10*v]);far.i.push(far.v-4,far.v-2,far.v-3,far.v-4,far.v-1,far.v-2);}}
 let ring=null;const cut=[],all=[];for(const {k,m} of cell.values()){if(!m.v)continue;const o=new T.Mesh(m.geometry(),[M0,M1,M2][k]);o.renderOrder=6;scene.add(o);all.push(o);cut.push(o);}
 {const o=new T.Mesh(far.geometry(),M1);o.frustumCulled=false;o.renderOrder=7;scene.add(o);all.push(o);ring=o;}
 for(const o of all){o.matrixAutoUpdate=o===ring;o.castShadow=o.receiveShadow=false;}
 /* 지나가며 짓는 맵: 먼 풍경도 520m 칸마다 다가가면 짓고 멀어지면 버린다 */
 const jobs=new Map(),live=new Map();let cur=null;const REACH2=Q.far<500?1500:2100;
 if(X.later){const J=(x,z)=>{const a=Math.floor(x/G),b=Math.floor(z/G),k=a+','+b;if(!jobs.has(k))jobs.set(k,{k,x:(a+.5)*G,z:(b+.5)*G,l:[]});return jobs.get(k);};D.bld.forEach((b,i)=>J(b[0]+D.x0,b[1]+D.z0).l.push(i));for(let j=0;j<D.h-1;j++)for(let i=0;i<D.w-1;i++)if(ok[j*D.w+i])J(D.x0+(i+.5)*D.cell,D.z0+(j+.5)*D.cell).l.push(-1-(j*D.w+i));for(const e of X.extra||[])J(e.x,e.z).l.push(e.f);}
 function* raise(c){const m=[];r=K.seeded(c.l.length*7+Math.abs(c.x*3+c.z)|0);count=0;let n=0;for(const i of c.l){hold=m;if(typeof i==='function')i(k=>B(0,0,k),house,r);else if(i>=0)old(D.bld[i]);else land((-1-i)%D.w,Math.floor((-1-i)/D.w));hold=null;if(++n%24===0)yield;}const o=[];for(let k=0;k<3;k++)if(m[k]?.v){const e=new T.Mesh(m[k].geometry(),[M0,M1,M2][k]);e.renderOrder=6;e.matrixAutoUpdate=false;e.visible=on;o.push(e);X.prime?.(e);yield;}for(const e of o){scene.add(e);cut.push(e);all.push(e);}live.set(c.k,{c,o});}
 const gone=new Set(),stream=cam=>{for(const [k,{c,o}] of live)if(Math.hypot(c.x-cam.x,c.z-cam.z)>REACH2+G*1.3){for(const e of o){scene.remove(e);e.geometry.dispose();cut.splice(cut.indexOf(e),1);all.splice(all.indexOf(e),1);}live.delete(k);}if(!cur){let best=null,bd=REACH2+G*.5;for(const c of jobs.values()){if(live.has(c.k))continue;const q=Math.hypot(c.x-cam.x,c.z-cam.z);if(q<bd){bd=q;best=c;}}if(best)cur=raise(best);}if(!cur)return false;if(cur.next().done)cur=null;return true;};void gone;
 const tmp=new T.Vector3();let on=true;const PL=sky.plan;
 return {count,stream,get live(){return live.size;},update(d,cam){const v=!(inTunnel(d)&&inTunnel(d+40));if(v!==on){on=v;for(const o of all)o.visible=v;}if(!v)return;ring.position.set(cam.x,Math.min(cam.y,60)-4,cam.z);for(const o of cut){const s=o.geometry.boundingSphere;o.visible=Math.hypot(s.center.x-cam.x,s.center.z-cam.z)-s.radius<SEEN;}U.win.value=sky.now.win*Math.min(1,sky.now.lamp*1.3)*(.4+.6*sky.now.night);U.night.value=sky.now.lamp;/* 노을을 등진 먼 건물과 산은 어둡게 */if(PL.dusk)U.dusk.value=PL.dusk(d);else{const t=Math.max(0,Math.min(1,(d-1900)/250)),n=Math.max(0,Math.min(1,(d-3900)/1200));U.dusk.value=.62*t*(1-.45*n);}U.deepK.value=PL.deep?PL.deep(d):d<1900?620:d<3000?1250:950;U.fogc.value.copy(scene.fog.color);U.fr.value.set(scene.fog.near,Math.max(scene.fog.far,PL.deep?U.deepK.value*2.6:d<1900?0:U.deepK.value*3.4));U.hA.value.copy(sky.hemi.color).multiplyScalar(sky.hemi.intensity);U.hB.value.copy(sky.hemi.groundColor).multiplyScalar(sky.hemi.intensity);U.sunC.value.copy(sky.sun.color).multiplyScalar(sky.sun.intensity);U.sunD.value.copy(tmp.copy(sky.sun.position).sub(sky.sun.target.position).normalize());}};
}
root.NamsanVista={make};
})(globalThis);
