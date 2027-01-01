/* 명소 도장과 추천 주행선 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
/* 도장 그림: 단순한 윤곽. 도장첩과 달리는 중의 도장이 같은 그림을 쓴다 */
const ICON={
 sangdo:g=>{g.beginPath();g.moveTo(-34,30);g.lineTo(-34,-4);g.arc(0,-4,34,Math.PI,0);g.lineTo(34,30);g.stroke();g.beginPath();g.moveTo(-9,30);g.lineTo(-3,6);g.moveTo(9,30);g.lineTo(3,6);g.stroke();},
 bridge:g=>{for(const x of [-28,0,28]){g.beginPath();g.arc(x,12,14,Math.PI,0);g.stroke();}g.beginPath();g.moveTo(-44,13);g.lineTo(44,13);g.moveTo(-42,26);g.quadraticCurveTo(-28,20,-14,26);g.quadraticCurveTo(0,32,14,26);g.quadraticCurveTo(28,20,42,26);g.stroke();},
 nodeul:g=>{g.beginPath();g.arc(0,-8,15,0,7);g.stroke();for(let i=0;i<7;i++){const a=Math.PI+i*Math.PI/6;g.beginPath();g.moveTo(Math.cos(a)*22,-8+Math.sin(a)*22);g.lineTo(Math.cos(a)*31,-8+Math.sin(a)*31);g.stroke();}g.beginPath();g.ellipse(0,22,38,9,0,Math.PI,0);g.moveTo(-40,32);g.lineTo(40,32);g.stroke();},
 yongsan:g=>{g.beginPath();g.roundRect(-26,-32,52,50,10);g.moveTo(-26,-6);g.lineTo(26,-6);g.moveTo(-20,32);g.lineTo(-10,18);g.moveTo(20,32);g.lineTo(10,18);g.stroke();for(const x of [-13,13]){g.beginPath();g.arc(x,6,3.5,0,7);g.fill();}},
 seoul:g=>{g.beginPath();g.arc(0,-8,18,Math.PI,0);g.moveTo(0,-26);g.lineTo(0,-36);g.moveTo(-24,-8);g.lineTo(24,-8);g.moveTo(-40,8);g.lineTo(40,8);g.moveTo(-38,8);g.lineTo(-38,30);g.lineTo(38,30);g.lineTo(38,8);g.stroke();g.beginPath();g.arc(0,30,13,Math.PI,0);g.stroke();},
 gate:g=>{g.beginPath();g.moveTo(-36,-12);g.quadraticCurveTo(-20,-16,-16,-30);g.lineTo(16,-30);g.quadraticCurveTo(20,-16,36,-12);g.closePath();g.moveTo(-42,8);g.quadraticCurveTo(-26,4,-22,-8);g.moveTo(42,8);g.quadraticCurveTo(26,4,22,-8);g.moveTo(-42,8);g.lineTo(42,8);g.moveTo(-32,8);g.lineTo(-32,32);g.lineTo(32,32);g.lineTo(32,8);g.stroke();g.beginPath();g.arc(0,26,9,Math.PI,0);g.lineTo(9,32);g.moveTo(-9,26);g.lineTo(-9,32);g.stroke();},
 wall:g=>{g.beginPath();g.moveTo(-42,30);g.lineTo(-42,2);g.lineTo(-30,2);g.lineTo(-30,10);g.lineTo(-18,6);g.lineTo(-18,-4);g.lineTo(-6,-4);g.lineTo(-6,2);g.lineTo(6,-4);g.lineTo(6,-14);g.lineTo(18,-14);g.lineTo(18,-8);g.lineTo(30,-14);g.lineTo(30,-24);g.lineTo(42,-24);g.lineTo(42,30);g.closePath();g.stroke();},
 tower:g=>{g.beginPath();g.moveTo(0,-42);g.lineTo(0,-24);g.moveTo(-9,-24);g.lineTo(9,-24);g.lineTo(13,-12);g.lineTo(-13,-12);g.closePath();g.moveTo(-4,-12);g.lineTo(-7,24);g.moveTo(4,-12);g.lineTo(7,24);g.moveTo(-38,34);g.quadraticCurveTo(0,10,38,34);g.stroke();}};
// 도장 한 개를 그린다: 둥근 테두리와 윤곽
function stamp(g,id,x,y,r,ink,paper){g.save();g.translate(x,y);g.scale(r/64,r/64);g.lineJoin=g.lineCap='round';if(paper){g.fillStyle=paper;g.beginPath();g.arc(0,0,62,0,7);g.fill();}g.strokeStyle=g.fillStyle=ink;g.lineWidth=5;g.beginPath();g.arc(0,0,58,0,7);g.stroke();g.lineWidth=2;g.beginPath();g.arc(0,0,51,0,7);g.stroke();g.lineWidth=5;ICON[id](g);g.restore();}
function stamps(scene,C){
 const spots=C.spots,px=128,cv=K.canvas(px*8,px,g=>{spots.forEach((s,i)=>{g.save();g.beginPath();g.rect(i*px,0,px,px);g.clip();g.fillStyle='#c93a2b';g.fillRect(i*px,0,px,px);stamp(g,s.id,i*px+px/2,px/2,px/2-2,'#fff3dc');g.restore();});}),map=K.texture(cv,{repeat:false});
 const beam=K.texture(K.canvas(8,64,g=>{const q=g.createLinearGradient(0,0,0,64);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(1,'rgba(255,255,255,.75)');g.fillStyle=q;g.fillRect(0,0,8,64);}),{repeat:false}),
  bm=new T.MeshBasicMaterial({map:beam,color:'#ffcf5a',transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false}),rim=new T.MeshBasicMaterial({color:'#ffc83d',fog:false}),face=new T.MeshBasicMaterial({map,fog:false});
 const list=spots.map((s,i)=>{const p=C.at(s.d),g=new T.Group(),coin=new T.Group(),f=new T.CircleGeometry(1.18,28),U=f.attributes.uv;for(let k=0;k<U.count;k++)U.setX(k,(i+U.getX(k))/8);const a=new T.Mesh(f,face),b=new T.Mesh(f,face),e=new T.Mesh(new T.CylinderGeometry(1.32,1.32,.26,28).rotateX(Math.PI/2),rim);a.position.z=.15;b.position.z=-.15;b.rotation.y=Math.PI;coin.add(a,b,e);coin.position.y=1.75;const col=new T.Mesh(new T.CylinderGeometry(1.25,1.25,C.at(s.d).tunnel?4:15,18,1,true).translate(0,C.at(s.d).tunnel?2:7.5,0),bm);col.renderOrder=4;g.add(coin,col);g.position.set(p.x-p.tz*s.o,p.h+.05,p.z+p.tx*s.o);scene.add(g);return {s,g,coin,col,ry:Math.atan2(p.tx,p.tz)+Math.PI,got:0};});
 let t=0;return {list,reset(){for(const q of list){q.got=0;q.g.visible=true;q.coin.scale.setScalar(1);q.col.visible=true;}},
  // 지나간 도장을 모은다. was: 바로 앞 화면의 거리
  take(c,was,hit){for(const q of list)if(!q.got&&was<=q.s.d&&c.d>=q.s.d&&c.d-was<30&&Math.abs(c.offset-q.s.o)<3.3){q.got=.001;hit(q.s);}},
  undo(d){for(const q of list)if(q.got&&q.s.d>d){q.got=0;q.coin.scale.setScalar(1);q.g.visible=q.col.visible=true;q.coin.position.y=1.75;return true;}return false;},
  get count(){return list.filter(q=>q.got).length;},
  update(dt,cam){t+=dt;for(const q of list){const far=Math.hypot(q.g.position.x-cam.x,q.g.position.z-cam.z);if(q.got){q.got+=dt;const k=q.got/.55;q.col.visible=false;if(k>=1){q.g.visible=false;continue;}q.coin.position.y=1.75+k*3;q.coin.scale.setScalar(1+k*.5);q.coin.rotation.y=q.ry+k*9;continue;}q.g.visible=far<520;if(!q.g.visible)continue;q.coin.rotation.y=q.ry+Math.sin(t*1.7+q.s.d)*.75;q.coin.position.y=1.75+Math.sin(t*2.1)*.12;}}};
}
/* 추천 주행선: 지금 빠르기로 앞 굽이를 돌 수 있으면 하늘빛, 줄여야 하면 노랑, 브레이크를 밟아야 하면 빨강 */
function line(scene,C,P){
 const N=34,STEP=4,L=P.lane(C),pos=new Float32Array(N*6),col=new Float32Array(N*8),g=new T.BufferGeometry(),ix=[];for(let i=0;i<N-1;i++){const a=i*2;ix.push(a,a+2,a+1,a+1,a+2,a+3);}
 const A=new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage),B=new T.BufferAttribute(col,4).setUsage(T.DynamicDrawUsage);g.setAttribute('position',A);g.setAttribute('color',B);g.setIndex(ix);
 const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));m.frustumCulled=false;m.renderOrder=3;scene.add(m);
 const GO=[.03,.42,1],SLOW=[1,.55,.02],STOP=[1,.06,.03],need=new Float32Array(N),heat=new Float32Array(N);
 return {mesh:m,update(c,on,dt){m.visible=on;if(!on)return;const v=Math.max(0,c.speed),grip=P.GRIP.road*c.spec.grip*.9*.9,d0=Math.ceil((c.d+5)/STEP)*STEP;
  for(let i=0;i<N;i++){const s=i*STEP+d0-c.d,lim=Math.sqrt(grip/Math.max(.002,Math.abs(L.get(L.k,d0+i*STEP))));need[i]=v>lim?(v*v-lim*lim)/(2*Math.max(4,s-3)):0;}
  let w=0;for(let i=N-1;i>=0;i--){w=Math.max(need[i],w*.985);heat[i]+=(clamp(w/13,0,1)-heat[i])*Math.min(1,dt*9);
   const d=Math.min(C.length-3,d0+i*STEP),p=C.at(d),o=L.get(L.o,d),h=heat[i],k=h<.5?h*2:h*2-1,[a,b]=h<.5?[GO,SLOW]:[SLOW,STOP],al=Math.min(1,i/3)*Math.min(1,(N-1-i)/9)*(d0+i*STEP>C.finish?0:.72);
   for(let j=0;j<2;j++){const q=o+(j?.34:-.34),n=(i*2+j);pos[n*3]=p.x-p.tz*q;pos[n*3+1]=p.h+.085;pos[n*3+2]=p.z+p.tx*q;for(let e=0;e<3;e++)col[n*4+e]=a[e]+(b[e]-a[e])*k;col[n*4+3]=al;}}
  A.needsUpdate=B.needsUpdate=true;}};
}
root.NamsanSpots={stamps,line,stamp};
})(globalThis);
