/* 나무. 줄기에서 갈라진 가지마다 잎 뭉치를 달아, 공처럼 보이지 않게 한다. 가까우면 자세히, 멀면 가볍게 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,V=(x,y,z)=>new T.Vector3(x,y,z);
// 잎 뭉치 그림: 뒤쪽 잎은 어둡고 작게, 앞쪽 잎은 밝게 겹쳐 그려 한 장 안에도 깊이가 생긴다
function leaves(px,seed,shape){return K.texture(K.canvas(px,px,g=>{const r=K.seeded(seed),c=px/2;g.strokeStyle='#4f4032';g.lineWidth=px/110;const tw=[];
  for(let i=0;i<11;i++){const a=i*.571+r()*.5,l=c*(.42+r()*.36),X=c+Math.cos(a)*l,Y=c+Math.sin(a)*l;tw.push([X,Y,c*(.14+r()*.16)]);g.beginPath();g.moveTo(c,c);g.quadraticCurveTo(c+Math.cos(a+.3)*l*.5,c+Math.sin(a+.3)*l*.5,X,Y);g.stroke();}tw.push([c,c,c*.34]);
  const N=shape==='fan'?560:520;for(let i=0;i<N;i++){const w=tw[i%tw.length],a=r()*6.283,d=Math.pow(r(),.62)*w[2]*1.75,x=w[0]+Math.cos(a)*d,y=w[1]+Math.sin(a)*d,t=i/N;if(Math.hypot(x-c,y-c)>c*.95)continue;
   const s=px*(.0135+r()*.0125),v=.40+.50*t+r()*.12-(y-w[1])/w[2]*.07;g.fillStyle=`rgb(${Math.round(255*Math.min(1,v))},${Math.round(252*Math.min(1,v*.99))},${Math.round(238*Math.min(1,v*(.84+r()*.16)))})`;g.save();g.translate(x,y);g.rotate(r()*7);g.beginPath();
   if(shape==='fan'){g.moveTo(0,s);g.quadraticCurveTo(-s*1.5,-s*.1,-s*1.1,-s);g.quadraticCurveTo(0,-s*1.5,s*1.1,-s);g.quadraticCurveTo(s*1.5,-s*.1,0,s);}else if(shape==='needle'){for(let k=0;k<7;k++){const a=-.9+k*.3;g.moveTo(0,s*.6);g.lineTo(Math.sin(a)*s*2.3+s*.12,s*.6-Math.cos(a)*s*2.3);g.lineTo(Math.sin(a)*s*2.3-s*.12,s*.6-Math.cos(a)*s*2.3);}}else if(shape==='oval')g.ellipse(0,0,s*1.25,s*.72,0,0,7);else{for(let k=0;k<10;k++){const a=k*.628,q=k%2?s*.55:s*1.35;g.lineTo(Math.cos(a)*q,Math.sin(a)*q);}}
   g.fill();g.restore();}}),{repeat:false});}
/* 잎 카드 묶음. 가지 끝마다 둥근 뭉치를 두고 그 겉에 카드를 붙인다. 뭉치 아래와 나무 안쪽은 어둡다
   balls: [x, y, z, 너비, 높이, 카드 몫] */
function crown({balls,cards,size,seed}){const r=K.seeded(seed),p=[],n=[],u=[],c=[],id=[],v=V(),o=V(),q=new T.Quaternion(),e=new T.Euler(),Z=V(0,0,1),d=V();let lo=9e9,hi=-9e9;for(const b of balls){lo=Math.min(lo,b[1]-b[4]);hi=Math.max(hi,b[1]+b[4]);}
 for(const [bx,by,bz,rw,rh,w=1] of balls){const N=Math.max(3,Math.round(cards*w));for(let k=0;k<N;k++){const h=1-2*(k+.5)/N,a=k*2.4+r(),f=Math.sqrt(1-h*h),in_=.62+r()*.34;d.set(Math.cos(a)*f,h,Math.sin(a)*f);o.set(bx+d.x*rw*in_,by+d.y*rh*in_,bz+d.z*rw*in_);
   // 카드는 뭉치의 겉을 보게 눕힌다
   const t=d.clone().add(V((r()-.5)*.9,(r()-.5)*.8+.15,(r()-.5)*.9)).normalize();q.setFromUnitVectors(Z,t).multiply(new T.Quaternion().setFromEuler(e.set(0,0,r()*6.28)));const s=size*(.82+r()*.4),nn=V(d.x+bx*.16,d.y*.8+.42,d.z+bz*.16).normalize(),all=(o.y-lo)/(hi-lo);
   for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){v.set(x*s,y*s,0).applyQuaternion(q).add(o);const un=Math.max(0,Math.min(1,(v.y-(by-rh))/(rh*2.1))),lum=(.40+.66*un)*(.74+.32*all);p.push(v.x,v.y,v.z);n.push(nn.x,nn.y,nn.z);u.push((x+1)/2,(y+1)/2);c.push(lum*(1.02+.04*un),lum,lum*(1.04-.16*un));}const z=p.length/3-4;id.push(z,z+1,z+2,z,z+2,z+3);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(id);return g;}
function trunk(h,r0,seed,color='#5d4a3c'){const r=K.seeded(seed),B=new K.Bag();let x=0,z=0;const S=4;for(let i=0;i<S;i++){const a=h*i/S,b=h*(i+1)/S,nx=x+(r()-.5)*.22,nz=z+(r()-.5)*.22,l=Math.hypot(nx-x,b-a,nz-z),m=new T.Matrix4().compose(V((x+nx)/2,(a+b)/2,(z+nz)/2),new T.Quaternion().setFromUnitVectors(V(0,1,0),V(nx-x,b-a,nz-z).normalize()),V(1,1,1));B.add(new T.CylinderGeometry(r0*(1-(i+1)*.19),r0*(1-i*.19),l*1.03,7,1,true),color,m);x=nx;z=nz;}
 for(let i=0;i<6;i++){const a=i*2.4+r(),y=h*(.42+i*.1),l=h*(.34-i*.02),d=V(Math.cos(a),.9,Math.sin(a)).normalize(),m=new T.Matrix4().compose(V(d.x*l/2,y+d.y*l/2,d.z*l/2),new T.Quaternion().setFromUnitVectors(V(0,1,0),d),V(1,1,1));B.add(new T.CylinderGeometry(.03,.085,l,5,1,true),color,m);}return B.geometry();}
function make(Q){
 const wind={value:0},px=Q.tex>256?512:256,fan=leaves(px,5,'fan'),star=leaves(px,9,'star'),oval=leaves(px,15,'oval');
 const leafM=(map,glow='.07')=>{const m=new T.MeshLambertMaterial({map,vertexColors:true,alphaTest:.42,side:T.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.wind=wind;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\n{float w=wind*1.5+instanceMatrix[3].x*.3+position.y;transformed.x+=sin(w)*.05*position.y*.3;transformed.z+=cos(w*.8)*.04*position.y*.3;}\n#endif');
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*'+glow+';');};m.customProgramCacheKey=()=>'leaf'+glow;return m;};
 const bark=K.paint({roughness:1}),k=Q.leaves/30,cards=n=>Math.max(5,Math.round(n*k));
 const GK=[[0,4.0,0,1.5,1.0],[1.25,4.7,.4,1.05,.9,.8],[-1.15,4.9,.7,1.05,.9,.8],[-.3,5.1,-1.25,1.05,.95,.8],[.5,6.2,.5,1.15,1.05,.9],[-.5,6.6,-.3,1.05,1.0,.8],[.1,7.8,.1,.85,1.05,.8]],
  MP=[[0,4.2,0,1.9,1.0],[2.0,4.6,.5,1.35,1.0,.8],[-1.7,4.9,1.2,1.35,1.0,.8],[-1.0,4.5,-1.9,1.3,.95,.8],[1.2,4.9,-1.6,1.25,1.0,.8],[.5,4.4,2.1,1.25,.95,.8],[.2,6.3,.1,1.65,1.15]],
  PL=[[0,5.0,0,1.5,1.1],[1.5,5.5,.6,1.25,1.1,.9],[-1.5,5.3,.4,1.25,1.05,.9],[-.1,5.7,-1.5,1.25,1.1,.9],[.2,7.1,.2,1.5,1.15]],few=(l,s)=>l.map(b=>[...b.slice(0,3),b[3]*s,b[4]*s,b[5]]);
 const KIND={
  ginkgo:{leaf:leafM(fan),near:crown({balls:GK,cards:cards(11),size:.66,seed:3}),far:crown({balls:few(GK,1.05),cards:4,size:1.15,seed:4}),trunk:trunk(6.6,.17,2,'#6a5a4b')},
  maple:{leaf:leafM(star),near:crown({balls:MP,cards:cards(11),size:.8,seed:13}),far:crown({balls:few(MP,1.05),cards:4,size:1.4,seed:14}),trunk:trunk(5.4,.2,7)},
  plane:{leaf:leafM(oval),near:crown({balls:PL,cards:cards(13),size:.78,seed:23}),far:crown({balls:few(PL,1.05),cards:5,size:1.35,seed:24}),trunk:trunk(6,.19,9,'#8a8272')}};
 // 소나무: 붉은 줄기가 비스듬히 오르고, 납작한 솔잎 구름이 층층이 얹힌다
 {const needle=leaves(px,27,'needle'),PN=[[.1,4.3,.2,1.25,.42,.8],[1.35,4.9,-.4,1.15,.45,.8],[-1.25,5.3,.5,1.2,.45,.8],[.5,6.0,.7,1.25,.5,.9],[-.35,6.9,-.3,1.2,.55,.9],[.3,7.7,.2,.8,.5,.6]];KIND.pine={leaf:leafM(needle),near:crown({balls:PN,cards:cards(12),size:.72,seed:33}),far:crown({balls:few(PN,1.05),cards:4,size:1.2,seed:34}),trunk:trunk(7.2,.2,11,'#9a6246')};}
 // 벚나무: 옆으로 넓게 퍼진 가지에 환한 꽃 뭉치
 {const SK=[[0,4.4,0,2.1,1.05],[2.2,4.3,.5,1.5,.95,.8],[-2,4.6,1.1,1.5,.95,.8],[-1.1,4.3,-2.1,1.45,.9,.8],[1.3,4.6,-1.8,1.4,.95,.8],[.5,4.2,2.3,1.4,.9,.8],[.1,5.8,0,1.9,1.05]],lf=leafM(oval,'.30');lf.color.setScalar(1.75);KIND.sakura={leaf:lf,near:crown({balls:SK,cards:cards(11),size:.84,seed:53}),far:crown({balls:few(SK,1.05),cards:4,size:1.45,seed:54}),trunk:trunk(5,.21,57,'#4f403c')};}
 /* list: {kind,x,y,z,s,ry,color,deep}. deep는 늘 가벼운 모양으로 그린다. 돌려주는 see()가 거리에 따라 모양을 바꾼다 */
 function plant(scene,list,CH){
  const cells=new Map();for(const t of list){const k=t.chunk+'|'+t.kind;if(!cells.has(k))cells.set(k,{x:0,z:0,n:0,l:[],kind:t.kind});const c=cells.get(k);c.l.push(t);c.x+=t.x;c.z+=t.z;c.n++;}
  const out=[],col=new T.Color(),put=(geo,mat,l,cast,tinted)=>{if(!l.length)return null;const m=new T.InstancedMesh(geo,mat,l.length);l.forEach((t,i)=>{m.setMatrixAt(i,K.M(t.x,t.y,t.z,t.ry,t.s*(t.w||1),t.s,t.s*(t.w||1)));if(tinted)m.setColorAt(i,col.set(t.color));});m.castShadow=cast;m.receiveShadow=false;m.computeBoundingSphere();scene.add(m);return m;};
  for(const c of cells.values()){const D=KIND[c.kind],front=c.l.filter(t=>!t.deep),deep=c.l.filter(t=>t.deep),tinted=!D.solid,o={x:c.x/c.n,z:c.z/c.n,near:[put(D.near,D.leaf,front,true,tinted),D.trunk?put(D.trunk,bark,front,true):null].filter(Boolean),far:[put(D.far,D.leaf,front,false,tinted)].filter(Boolean),deep:[put(D.far,D.leaf,deep,false,tinted)].filter(Boolean)};out.push(o);}
  return {wind,dispose(){for(const o of out)for(const m of [...o.near,...o.far,...o.deep]){scene.remove(m);m.dispose();}},update(dt,cam){wind.value+=dt;for(const o of out){const d=Math.hypot(o.x-cam.x,o.z-cam.z),n=d<CH*.5+Q.treeNear,v=d<Q.far*.8;for(const m of o.near)m.visible=n;for(const m of o.far)m.visible=!n&&v;for(const m of o.deep)m.visible=v;}},all(v){for(const o of out)for(const m of [...o.near,...o.far,...o.deep])m.visible=v;},count:list.length};
 }
 return {plant,KIND,bark};
}
root.NamsanTrees={make};
})(globalThis);
