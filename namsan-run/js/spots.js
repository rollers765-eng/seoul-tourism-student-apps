/* 명소 도장 */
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
  take(c,was,hit){if(!c.way)for(const q of list)if(!q.got&&was<=q.s.d&&c.d>=q.s.d&&c.d-was<30&&Math.abs(c.offset-q.s.o)<3.3){q.got=.001;hit(q.s);}},
  undo(d){for(const q of list)if(q.got&&q.s.d>d){q.got=0;q.coin.scale.setScalar(1);q.g.visible=q.col.visible=true;q.coin.position.y=1.75;return true;}return false;},
  get count(){return list.filter(q=>q.got).length;},
  update(dt,cam){t+=dt;for(const q of list){const far=Math.hypot(q.g.position.x-cam.x,q.g.position.z-cam.z);if(q.got){q.got+=dt;const k=q.got/.55;q.col.visible=false;if(k>=1){q.g.visible=false;continue;}q.coin.position.y=1.75+k*3;q.coin.scale.setScalar(1+k*.5);q.coin.rotation.y=q.ry+k*9;continue;}q.g.visible=far<520;if(!q.g.visible)continue;q.coin.rotation.y=q.ry+Math.sin(t*1.7+q.s.d)*.75;q.coin.position.y=1.75+Math.sin(t*2.1)*.12;}}};
}
root.NamsanSpots={stamps,stamp};
})(globalThis);
