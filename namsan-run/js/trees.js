/* 나무. 줄기에서 갈라진 가지마다 잎 뭉치를 달아, 공처럼 보이지 않게 한다. 가까우면 자세히, 멀면 가볍게 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,V=(x,y,z)=>new T.Vector3(x,y,z);
// 잎 뭉치 그림: 잔가지를 따라 작은 잎을 흩뿌린다
function leaves(px,seed,shape){return K.texture(K.canvas(px,px,g=>{const r=K.seeded(seed),c=px/2;g.strokeStyle='#6a5540';g.lineWidth=px/90;const tips=[];
  for(let i=0;i<9;i++){const a=i*.698+r()*.5,l=c*(.55+r()*.38);g.beginPath();g.moveTo(c,c);const X=c+Math.cos(a)*l,Y=c+Math.sin(a)*l;g.quadraticCurveTo(c+Math.cos(a+.3)*l*.5,c+Math.sin(a+.3)*l*.5,X,Y);g.stroke();for(let k=0;k<20;k++){const t=.2+r()*.85;tips.push([c+(X-c)*t+(r()-.5)*px*.2,c+(Y-c)*t+(r()-.5)*px*.2]);}}
  for(const [x,y] of tips){if(Math.hypot(x-c,y-c)>c*.95)continue;const s=px*(.026+r()*.022),v=.74+r()*.26;g.fillStyle=`rgb(${Math.round(255*v)},${Math.round(252*v)},${Math.round((235+r()*20)*v)})`;g.save();g.translate(x,y);g.rotate(r()*7);g.beginPath();
   if(shape==='fan'){g.moveTo(0,s);g.quadraticCurveTo(-s*1.5,-s*.1,-s*1.1,-s);g.quadraticCurveTo(0,-s*1.5,s*1.1,-s);g.quadraticCurveTo(s*1.5,-s*.1,0,s);}else{for(let k=0;k<10;k++){const a=k*.628,q=k%2?s*.55:s*1.35;g.lineTo(Math.cos(a)*q,Math.sin(a)*q);}}
   g.fill();g.restore();}}),{repeat:false});}
// 잎 카드 묶음. tall: 키, wide: 너비, low: 잎이 시작되는 높이
function crown({tall,wide,low,clumps,cards,size,seed,point=.5}){const r=K.seeded(seed),p=[],n=[],u=[],c=[],id=[],v=V(),o=V(),e=new T.Euler(),mid=V(0,(tall+low)/2,0);
 for(let q=0;q<clumps;q++){const t=(q+.5)/clumps,a=q*2.4+r(),h=low+(tall-low)*t,w=wide*Math.pow(Math.sin(Math.PI*Math.min(1,.16+t*.84)),.7)*(1-t*point)*(.55+r()*.5),cx=Math.cos(a)*w*.72,cz=Math.sin(a)*w*.72;
  for(let k=0;k<cards;k++){o.set(cx+(r()-.5)*wide*.55,h+(r()-.5)*(tall-low)*.3,cz+(r()-.5)*wide*.55);e.set((r()-.5)*1.5,r()*6.28,(r()-.5)*1.5);const s=size*(.7+r()*.6),d=o.clone().sub(mid),out=Math.min(1,Math.hypot(d.x/wide,d.y/(tall-low)*1.6,d.z/wide)),up=(o.y-low)/(tall-low),lum=.5+.34*out+.26*up;
   d.y=d.y*.8+1.1;d.normalize();for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){v.set(x*s,y*s,0).applyEuler(e).add(o);p.push(v.x,v.y,v.z);n.push(d.x,d.y,d.z);u.push((x+1)/2,(y+1)/2);c.push(lum*(1+.06*up),lum,lum*(1-.14*up));}const f=p.length/3-4;id.push(f,f+1,f+2,f,f+2,f+3);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(id);return g;}
function trunk(h,r0,seed,color='#5d4a3c'){const r=K.seeded(seed),B=new K.Bag();let x=0,z=0;const S=4;for(let i=0;i<S;i++){const a=h*i/S,b=h*(i+1)/S,nx=x+(r()-.5)*.22,nz=z+(r()-.5)*.22,l=Math.hypot(nx-x,b-a,nz-z),m=new T.Matrix4().compose(V((x+nx)/2,(a+b)/2,(z+nz)/2),new T.Quaternion().setFromUnitVectors(V(0,1,0),V(nx-x,b-a,nz-z).normalize()),V(1,1,1));B.add(new T.CylinderGeometry(r0*(1-(i+1)*.19),r0*(1-i*.19),l*1.03,7,1,true),color,m);x=nx;z=nz;}
 for(let i=0;i<6;i++){const a=i*2.4+r(),y=h*(.42+i*.1),l=h*(.34-i*.02),d=V(Math.cos(a),.9,Math.sin(a)).normalize(),m=new T.Matrix4().compose(V(d.x*l/2,y+d.y*l/2,d.z*l/2),new T.Quaternion().setFromUnitVectors(V(0,1,0),d),V(1,1,1));B.add(new T.CylinderGeometry(.03,.085,l,5,1,true),color,m);}return B.geometry();}
function make(Q){
 const wind={value:0},px=Q.tex>256?256:128,fan=leaves(px,5,'fan'),star=leaves(px,9,'star');
 const leafM=map=>{const m=new T.MeshLambertMaterial({map,vertexColors:true,alphaTest:.42,side:T.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.wind=wind;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\n{float w=wind*1.5+instanceMatrix[3].x*.3+position.y;transformed.x+=sin(w)*.05*position.y*.3;transformed.z+=cos(w*.8)*.04*position.y*.3;}\n#endif');
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.13;');};return m;};
 const bark=K.paint({roughness:1}),k=Q.leaves/44,cards=n=>Math.max(3,Math.round(n*k));
 const KIND={
  ginkgo:{leaf:leafM(fan),near:crown({tall:8.6,wide:2.5,low:2.5,clumps:9,cards:cards(8),size:.82,seed:3,point:.62}),far:crown({tall:8.4,wide:2.4,low:2.4,clumps:5,cards:3,size:1.7,seed:4,point:.55}),trunk:trunk(6.6,.19,2)},
  maple:{leaf:leafM(star),near:crown({tall:7.6,wide:3.5,low:2.2,clumps:10,cards:cards(8),size:.95,seed:13,point:.3}),far:crown({tall:7.4,wide:3.3,low:2,clumps:5,cards:3,size:2,seed:14,point:.25}),trunk:trunk(5.4,.2,7)}};
 const pine=new K.Bag();{const r=K.seeded(8);for(let i=0;i<6;i++){const g=new T.ConeGeometry(2.3-i*.33,1.7,9,1,true),P=g.attributes.position;for(let j=0;j<P.count;j++)if(P.getY(j)<0){const w=.82+r()*.36;P.setXYZ(j,P.getX(j)*w,P.getY(j)-r()*.35,P.getZ(j)*w);}g.computeVertexNormals();pine.add(g,['#2c4431','#324d36','#38563b','#3f6041','#466947','#4d724c'][i],K.M(0,2+i*1.15,0,i*1.3));}pine.cyl('#5a4433',0,1,0,.2,2.2,6);}
 const pineFar=new K.Bag();for(let i=0;i<2;i++)pineFar.add(new T.ConeGeometry(2.2-i*.8,4.2,5,1,true),['#31493a','#42634a'][i],K.M(0,3+i*2.6,0));
 KIND.pine={leaf:K.paint({roughness:1}),near:pine.geometry(),far:pineFar.geometry(),solid:true};
 /* list: {kind,x,y,z,s,ry,color,deep}. deep는 늘 가벼운 모양으로 그린다. 돌려주는 see()가 거리에 따라 모양을 바꾼다 */
 function plant(scene,list,CH){
  const cells=new Map();for(const t of list){const k=t.chunk+'|'+t.kind;if(!cells.has(k))cells.set(k,{x:0,z:0,n:0,l:[],kind:t.kind});const c=cells.get(k);c.l.push(t);c.x+=t.x;c.z+=t.z;c.n++;}
  const out=[],col=new T.Color(),put=(geo,mat,l,cast,tinted)=>{if(!l.length)return null;const m=new T.InstancedMesh(geo,mat,l.length);l.forEach((t,i)=>{m.setMatrixAt(i,K.M(t.x,t.y,t.z,t.ry,t.s*(t.w||1),t.s,t.s*(t.w||1)));if(tinted)m.setColorAt(i,col.set(t.color));});m.castShadow=cast;m.receiveShadow=false;m.computeBoundingSphere();scene.add(m);return m;};
  for(const c of cells.values()){const D=KIND[c.kind],front=c.l.filter(t=>!t.deep),deep=c.l.filter(t=>t.deep),tinted=!D.solid,o={x:c.x/c.n,z:c.z/c.n,near:[put(D.near,D.leaf,front,true,tinted),D.trunk?put(D.trunk,bark,front,true):null].filter(Boolean),far:[put(D.far,D.leaf,front,false,tinted)].filter(Boolean),deep:[put(D.far,D.leaf,deep,false,tinted)].filter(Boolean)};out.push(o);}
  return {update(dt,cam){wind.value+=dt;for(const o of out){const d=Math.hypot(o.x-cam.x,o.z-cam.z),n=d<CH*.5+Q.treeNear,v=d<Q.far*.8;for(const m of o.near)m.visible=n;for(const m of o.far)m.visible=!n&&v;for(const m of o.deep)m.visible=v;}},all(v){for(const o of out)for(const m of [...o.near,...o.far,...o.deep])m.visible=v;},count:list.length};
 }
 return {plant,KIND,bark};
}
root.NamsanTrees={make};
})(globalThis);
