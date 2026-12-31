/* 굽이마다 길가에 서 있는 라바콘, 안전판, 안전 드럼. 차에 치이면 무게중심과 회전 관성대로 날아가고, 구르고, 넘어져 멈춘다.
   기록이 공평하도록 차는 느려지지 않는다. 배치와 움직임은 화면을 모르는 계산이고, 그리기는 build가 맡는다. */
(function(root,make){const M=make(root);if(typeof module==='object')module.exports=M;else root.RallyProps=M;})(typeof globalThis==='object'?globalThis:this,function(root){
'use strict';
const G=12,H=1/120,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ring=(n,r,y)=>Array.from({length:n},(_,i)=>[Math.cos(i/n*6.283)*r,y,Math.sin(i/n*6.283)*r]),four=(x,y,z)=>[[x,y,z],[-x,y,z],[x,y,-z],[-x,y,-z]];
// com 바닥에서 무게중심까지 높이, r 차와 닿는 반지름, I 무게 1당 회전 관성(x, y, z), pts 바닥에 닿는 점
const KINDS={cone:{com:.2,r:.24,I:[.05,.03,.05],pts:[...four(.22,-.2,.22),...ring(4,.05,.53)]},drum:{com:.4,r:.3,I:[.12,.06,.12],pts:[...ring(8,.29,-.4),...ring(8,.27,.6)]},board:{com:.38,r:.42,I:[.11,.12,.14],pts:[...four(.5,-.38,.27),...four(.5,.6,.04)]}};
// 이어지는 굽이. turn이 양수면 오른쪽으로 돈다
function corners(course){
 const out=[];for(const p of course.track){const s=Math.abs(p.curve)>.009?Math.sign(p.curve):0,l=out[out.length-1];if(!s)continue;if(l&&l.s===s&&p.d-l.b<=12){l.b=p.d;l.turn+=p.curve*2;}else out.push({s,a:p.d,b:p.d,turn:p.curve*2});}
 return out.filter(c=>Math.abs(c.turn)>.3);
}
function place(course,few=1){few*=Math.min(1,6000/course.lap); // 아주 긴 길은 조금 성기게 놓아 전체 수를 지킨다

 const items=[],put=(kind,d,o,n,s)=>{const q=course.at(clamp(d,0,course.lap)),side=o*(q.half+(kind==='board'?.65:.4));if(course.ford&&q.h<course.ford+.2)return;items.push({kind,corner:n,right:s>0,d:q.d,x:q.x-q.tz*side,z:q.z+q.tx*side,yaw:Math.atan2(q.tx,q.tz)+Math.PI});};
 corners(course).forEach((c,n)=>{const a=c.a-5,b=c.b+5,count=Math.max(4,Math.min(Math.round(21*few),Math.round((b-a)/5.5*few))),mid=(c.a+c.b)/2;
  for(let i=0;i<=count;i++)put(!i||i===count?'drum':i%4===2?'board':'cone',a+(b-a)*i/count,-c.s,n,c.s);
  for(const k of [-4.5,0,4.5])put(k?'cone':'drum',mid+k,c.s,n,c.s);});
 return items;
}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const turn=(q,v,k=1)=>{const u=[q[0]*k,q[1]*k,q[2]*k],t=cross(u,v).map(n=>n*2),w=cross(u,t);return [v[0]+q[3]*t[0]+w[0],v[1]+q[3]*t[1]+w[1],v[2]+q[3]*t[2]+w[2]];};
function makeSim(course,items){
 const bodies=items.map(it=>({...it,k:KINDS[it.kind],p:[0,0,0],v:[0,0,0],w:[0,0,0],q:[0,0,0,1]})),live=new Set();
 const ground=b=>{const q=course.nearest(b.p[0],b.p[2],b.i),a=course.at(q.d);b.i=q.i;const l=Math.hypot(a.slope,1);b.side=q.offset;b.edge=a.half+course.margin;b.a=a;
  if(b.over){b.gy=course.height(b.p[0],b.p[2]);b.n=[0,1,0];}else{b.gy=a.h+.05;b.n=[-a.tx*a.slope/l,1/l,-a.tz*a.slope/l];}b.gx=b.p[0];b.gz=b.p[2];};
 function set(b){b.p=[b.x,0,b.z];b.i=Math.round(b.d/2);b.over=false;ground(b);b.p[1]=b.gy+b.k.com;b.v=[0,0,0];b.w=[0,0,0];b.q=[0,Math.sin(b.yaw/2),0,Math.cos(b.yaw/2)];b.calm=b.age=0;b.hit=false;b.moved=true;}
 const reset=()=>{live.clear();bodies.forEach(set);};
 const spin=(b,t)=>turn(b.q,turn(b.q,t,-1).map((v,i)=>v/b.k.I[i])); // 회전 관성의 역수를 곱한다
 const push=(b,r,n,j)=>{const w=spin(b,cross(r,n));for(let i=0;i<3;i++){b.v[i]+=n[i]*j;b.w[i]+=w[i]*j;}},soft=(b,r,n)=>1/(1+dot(cross(spin(b,cross(r,n)),r),n)),speedAt=(b,r)=>{const c=cross(b.w,r);return [b.v[0]+c[0],b.v[1]+c[1],b.v[2]+c[2]];};
 // 차는 앞뒤 길이와 폭이 있는 상자로 본다. t초 전 자리에서 부딪쳤는지 본다
 function bump(b,c,back,onHit){
  const T=c.box||{},nose=T.nose||2.1,tail=T.tail||-2.1,half=(T.half||.9)+.04,x=c.x-c.vx*back,z=c.z-c.vz*back;if(c.y>b.p[1]+.35||b.p[1]>c.y+1.9)return;
  const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),dx=b.p[0]-x,dz=b.p[2]-z,l=dx*fx+dz*fz,s=-dx*fz+dz*fx,cl=clamp(l,tail,nose),cs=clamp(s,-half,half),R=b.k.r;let nl=l-cl,ns=s-cs,d=Math.hypot(nl,ns),deep;if(d>=R)return;
  if(d>1e-6){nl/=d;ns/=d;deep=R-d;}else{const e=[nose-l,l-tail,half-s,s+half],m=e.indexOf(Math.min(...e));nl=m<2?1-m*2:0;ns=m>1?5-m*2:0;deep=e[m]+R;}
  const n=[nl*fx-ns*fz,0,nl*fz+ns*fx];b.p[0]+=n[0]*deep;b.p[2]+=n[2]*deep;
  const r=[-n[0]*R,clamp(c.y+.5-b.p[1],-.1,.28),-n[2]*R],u=speedAt(b,r),rel=[c.vx-u[0],0,c.vz-u[2]],hit=dot(rel,n);if(hit<=0)return;
  // 범퍼와 보닛이 비스듬해 살짝 떠오르고, 스치면 옆으로 끌려 돈다
  const lift=.1+Math.min(.16,hit*.008),m=[n[0]*(1-lift),lift,n[2]*(1-lift)],a=soft(b,r,n);push(b,r,m,hit*1.15*a);
  const g=[rel[0]-n[0]*hit,0,rel[2]-n[2]*hit],gl=Math.hypot(g[0],g[2]);if(gl>.01)push(b,r,[g[0]/gl,0,g[2]/gl],Math.min(gl,hit*.35+1)*a*.6);
  live.add(b);b.calm=b.age=0;if(!b.hit||hit>4){if(onHit)onHit(b,hit,c);b.hit=true;}
 }
 function move(b){
  const {p,v,w,q,k}=b;v[1]-=G*H;const drag=1-Math.min(.5,(.12+Math.hypot(...v)*.022)*H);for(let i=0;i<3;i++){v[i]*=drag;w[i]*=1-.5*H;p[i]+=v[i]*H;}
  const s=Math.hypot(...w);if(s>26)for(let i=0;i<3;i++)w[i]*=26/s;
  const [x,y,z]=w,[a,c,d,e]=q,h=H/2;q[0]+=h*(x*e+y*d-z*c);q[1]+=h*(y*e+z*a-x*d);q[2]+=h*(z*e+x*c-y*a);q[3]+=-h*(x*a+y*c+z*d);const L=Math.hypot(...q);for(let i=0;i<4;i++)q[i]/=L;
  const n=b.n,base=b.gy-(n[0]*(p[0]-b.gx)+n[2]*(p[2]-b.gz))/n[1];let sink=0,on=0;
  for(const o of k.pts){const r=turn(q,o),deep=(base-p[1]-r[1]-(n[0]*r[0]+n[2]*r[2])/n[1])*n[1];if(deep<0)continue;on++;sink=Math.max(sink,deep);const u=speedAt(b,r),vn=dot(u,n);if(vn<0){const j=-vn*(vn<-1.2?1.32:1)*soft(b,r,n);push(b,r,n,j);
    const t=[u[0]-n[0]*vn,u[1]-n[1]*vn,u[2]-n[2]*vn],tl=Math.hypot(...t);if(tl>1e-4){const m=t.map(c=>-c/tl);push(b,r,m,Math.min(j*.6,tl*soft(b,r,m)));}}}
  if(on){p[1]+=sink*.6;for(let i=0;i<3;i++)w[i]*=1-2.2*H;}
  // 울타리: 낮게 날면 튕겨 나오고 높이 날면 넘어간다
  b.age+=H;const still=on&&Math.hypot(...v)<.22&&Math.hypot(...w)<.6;b.calm=still?b.calm+H:0;if(b.calm>.35||(b.age>14&&on)||p[1]<-60){live.delete(b);v.fill(0);w.fill(0);}
  b.moved=true;
 }
 function wall(b){ground(b);const s=Math.sign(b.side),lim=b.edge-.25,a=b.a;if(b.over||Math.abs(b.side)<lim)return;if(b.p[1]>a.h+1.15&&Math.abs(b.side)<b.edge+2){b.over=true;return;}
  const nx=-a.tz*s,nz=a.tx*s,o=Math.abs(b.side)-lim,vn=b.v[0]*nx+b.v[2]*nz;b.p[0]-=nx*o;b.p[2]-=nz*o;if(vn>0){b.v[0]-=nx*vn*1.4;b.v[2]-=nz*vn*1.4;}}
 function step(cars,dt,onHit){
  dt=Math.min(.1,dt);const pairs=[];for(const c of cars){const reach=4+Math.hypot(c.vx,c.vz)*dt;for(const b of bodies)if(Math.abs(b.p[0]-c.x)<reach&&Math.abs(b.p[2]-c.z)<reach)pairs.push([b,c]);}
  if(!pairs.length&&!live.size)return;for(const b of live)wall(b);
  const n=Math.max(1,Math.round(dt/H));for(let i=1;i<=n;i++){for(const [b,c] of pairs)bump(b,c,dt*(1-i/n),onHit);for(const b of [...live])move(b);}
 }
 reset();return {bodies,live,step,reset};
}
/* 그리기: 굽이마다 한 묶음이라 안 보이는 굽이는 그리지 않는다 */
function build(scene,course,Q){
 const T=root.THREE,K=root.RallyKit,sim=makeSim(course,place(course,Q.detail<.5?.72:1)),dream=course.id==='meadow',night={school:0,alley:.3,grand:.34,meadow:.1}[course.id]||0,seg=Q.detail<.5?8:14,A=dream?'#ff86b0':'#ff5a1c',W='#fbfaf4';
 const cone=()=>{const b=new K.Bag();b.box(dream?'#c65a86':'#2b2b2e',0,-.175,0,.44,.05,.44);let y=-.15;for(const [h,c] of [[.2,A],[.13,W],[.12,A],[.1,W],[.13,A]]){const r=t=>.165-(t+.15)*.18;b.cyl(c,0,y+h/2,0,r(y),h,seg,r(y+h));y+=h;}return b.geometry();};
 const drum=()=>{const b=new K.Bag();let y=-.4;for(const [h,c,r] of [[.07,'#2b2b2e',.31],[.2,A,.29],[.17,W,.285],[.2,A,.28],[.17,W,.275],[.15,A,.27],[.04,'#2b2b2e',.2]]){b.cyl(c,0,y+h/2,0,r,h,seg+2,r-.004);y+=h;}return b.geometry();};
 // A자로 선 안전판. 앞면 화살표는 도는 쪽을 가리킨다
 const board=s=>{const b=new K.Bag(),t=.24,at=(x,y,off,w,h,c,rz=0)=>{b.box(c,x,y,.155-(y-.11)*Math.tan(t)+off,w,h,.02,0,-t,rz);};at(0,.12,0,1,.92,'#f6c21c');b.box('#d9a410',0,.12,-.155,1,.92,.03,0,t);at(0,.12,.012,.94,.84,'#1d1f24');for(const x of [-.27,0,.27])for(const u of [-1,1])at(x*s,.12+u*.13,.026,.13,.36,'#ffd23a',s*u*.62);for(const x of [-.42,.42])b.box('#2b2b2e',x,-.3,0,.05,.04,.5);return b.geometry();};
 const geo={cone:cone(),drum:drum(),boardR:board(1),boardL:board(-1)},mat=K.paint({roughness:.55});if(night)mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*'+night.toFixed(2)+';');};
 const sets=new Map();for(const b of sim.bodies){const kind=b.kind==='board'?b.kind+(b.right?'R':'L'):b.kind,k=b.corner+kind;if(!sets.has(k))sets.set(k,{kind,list:[]});sets.get(k).list.push(b);}
 const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),one=new T.Vector3(1,1,1);
 for(const s of sets.values()){const g=s.mesh=new T.InstancedMesh(geo[s.kind],mat,s.list.length);g.castShadow=g.receiveShadow=true;g.instanceMatrix.setUsage(T.DynamicDrawUsage);const c=new T.Vector3();for(const b of s.list)c.add(p.set(...b.p));c.multiplyScalar(1/s.list.length);const R=Math.max(...s.list.map(b=>c.distanceTo(p.set(...b.p))));g.boundingSphere=new T.Sphere(c,R+45);g.matrixAutoUpdate=false;s.far=R+(Q.detail<.5?130:300);scene.add(g);}
 const draw=()=>{for(const s of sets.values()){let any=false;s.list.forEach((b,i)=>{if(!b.moved)return;b.moved=false;any=true;s.mesh.setMatrixAt(i,m.compose(p.set(...b.p),q.set(...b.q),one));});if(any)s.mesh.instanceMatrix.needsUpdate=true;}};draw();
 return {sim,update(cars,dt,onHit){sim.step(cars,dt,onHit);draw();},reset(){sim.reset();draw();},
  // 멀리 있는 굽이의 것은 점만 하게 보이므로 그리지 않는다
  see(cam){for(const s of sets.values()){const c=s.mesh.boundingSphere.center;s.mesh.visible=Math.hypot(c.x-cam.x,c.z-cam.z)<s.far;}}};
}
return {KINDS,corners,place,makeSim,build};
});
