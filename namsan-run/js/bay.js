/* 차고: 저녁 남산이 내다보이는 전시대. 한 번만 짓고, 고른 차만 바꿔 세운다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit;
// 차에 비칠 둘레. 천장의 긴 조명과 옆의 큰 조명이 차체를 따라 흐르는 반사를 만든다
function lights(renderer){if(!renderer.capabilities.isWebGL2)return null;const s=new T.Scene(),add=(c,k,x,y,z,w,h,d)=>{const m=new T.Mesh(K.BOX||new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k)}));m.scale.set(w,h,d);m.position.set(x,y,z);s.add(m);};
 const room=new T.Mesh(new T.BoxGeometry(24,10,24),new T.MeshBasicMaterial({color:'#2a3244',side:T.BackSide}));room.position.y=4;s.add(room);add('#1a1c22',1,0,-1.1,0,24,.2,24);
 for(const x of [-3.6,0,3.6])add('#fff4e2',9,x,7.4,0,.9,.1,15);add('#ffd9a8',5,-11,3.4,1,.1,3.4,11);add('#bcd4ff',4.2,11,3.6,-2,.1,3.2,12);add('#ffb36a',3,0,2.2,-11.4,15,2.2,.1);add('#dfe9ff',2.6,0,3,11.4,13,2.4,.1);
 const pm=new T.PMREMGenerator(renderer),rt=pm.fromScene(s,.012);pm.dispose();return rt.texture;}
function build(renderer,Q){
 const scene=new T.Scene();scene.environment=lights(renderer);const fine=Q.tex>256;
 // 둥근 바닥: 가운데는 밝고 가장자리는 어둠에 묻힌다
 const floor=new T.Mesh(new T.CircleGeometry(26,48),new T.MeshStandardMaterial({roughness:.52,metalness:.1,envMapIntensity:.6,map:K.texture(K.canvas(512,512,g=>{const q=g.createRadialGradient(256,256,8,256,256,256);q.addColorStop(0,'#5a606d');q.addColorStop(.3,'#3a404d');q.addColorStop(.7,'#1a2030');q.addColorStop(1,'#101829');g.fillStyle=q;g.fillRect(0,0,512,512);}),{repeat:false})}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 const ring=(a,b,c,k)=>{const m=new T.Mesh(new T.RingGeometry(a,b,72),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k)}));m.rotation.x=-Math.PI/2;m.position.y=.012;scene.add(m);};ring(3.05,3.11,'#ffc83d',1.5);ring(3.3,3.32,'#ffffff',.35);
 // 뒤편: 노을 하늘과 남산, 도시의 윤곽
 const back=new T.Mesh(new T.CylinderGeometry(25,25,20,64,1,true),new T.MeshBasicMaterial({side:T.BackSide,map:K.texture(K.canvas(2048,512,g=>{const q=g.createLinearGradient(0,0,0,512);for(const [t,c] of [[0,'#0d1730'],[.34,'#2a2f5c'],[.56,'#85466a'],[.72,'#e27a4d'],[.8,'#f0a358'],[1,'#151b2b']])q.addColorStop(t,c);g.fillStyle=q;g.fillRect(0,0,2048,512);const r=K.seeded(8);for(let w=0;w<2;w++){const o=w*1024;
  g.fillStyle='#3b2f4e';g.beginPath();g.moveTo(o,420);g.bezierCurveTo(o+200,410,o+330,330,o+470,312);g.bezierCurveTo(o+600,318,o+760,400,o+1024,420);g.lineTo(o+1024,512);g.lineTo(o,512);g.fill();g.fillRect(o+468,232,5,84);g.fillRect(o+460,262,21,15);g.fillRect(o+463,250,15,8);g.fillRect(o+469.5,206,2,30);g.fillStyle='#ffd58a';g.fillRect(o+461,267,19,3);
  for(const [base,c,h] of [[424,'#2b2945',70],[436,'#1d2137',56]]){for(let x=0;x<1024;){const W=14+r()*34,H=12+r()*h*(Math.abs(x-470)<150?.45:1);g.fillStyle=c;g.fillRect(o+x,base-H,W+1,512);g.fillStyle='rgba(255,206,130,.75)';for(let y=base-H+5;y<base+4;y+=6)for(let u=4;u<W-4;u+=5)if(r()<.28)g.fillRect(o+x+u,y,2.2,2.6);x+=W;}}}
  const f=g.createLinearGradient(0,425,0,500);f.addColorStop(0,'rgba(16,24,41,0)');f.addColorStop(1,'#101829');g.fillStyle=f;g.fillRect(0,420,2048,92);}),{repeat:false})}));back.position.y=6.4;back.rotation.y=2.72;scene.add(back);
 const key=new T.DirectionalLight('#fff1dc',2.3),rim=new T.DirectionalLight('#9dbcff',1.5);key.position.set(4,8,5);rim.position.set(-6,5,-6);key.castShadow=true;key.shadow.mapSize.set(fine?1024:512,fine?1024:512);Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:2,far:18});key.shadow.radius=4;key.shadow.bias=-.0006;key.shadow.normalBias=.03;scene.add(key,rim,new T.HemisphereLight('#dfe6ff','#4a4038',scene.environment?.5:2));
 const spot=new T.Mesh(new T.PlaneGeometry(3.3,6.1),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:K.texture(K.canvas(128,128,g=>{const q=g.createRadialGradient(64,64,8,64,64,63);q.addColorStop(0,'rgba(6,9,16,.85)');q.addColorStop(.6,'rgba(6,9,16,.55)');q.addColorStop(1,'rgba(6,9,16,0)');g.fillStyle=q;g.fillRect(0,0,128,128);}),{repeat:false})}));spot.rotation.x=-Math.PI/2;spot.position.y=.018;scene.add(spot);
 const kept=new Map();let now=null,turn=.62,spin=0,drop=0;
 // 가벼운 모습으로 먼저 세우고, 자세한 파일이 오면 같은 자리에서 바꾼다
 function put(spec,fine2){const k=spec.id+(fine2?'L':'S');let m=kept.get(k);if(!m){m=root.NamsanCars.build(spec,{lite:!fine2});m.lamp(.55);kept.set(k,m);if(kept.size>6){const [a,o]=[...kept].find(([q,o])=>o!==m&&o!==now);kept.delete(a);o.dispose();}}if(now)scene.remove(now.group);now=m;scene.add(m.group);const b=m.type;spot.scale.set(b.half*2/1.85,(b.nose-b.tail)/4.5,1);return m;}
 return {scene,put,get car(){return now;},hop(){drop=1;},drag(x){turn-=x;spin=-x*12;},update(dt,cam,w,h,calm,box){if(!now)return;turn+=dt*(calm?.04:.1)+spin*dt;spin*=Math.exp(-dt*2.4);drop=Math.max(0,drop-dt*3.2);now.group.position.y=.0+(drop>0?Math.sin(drop*Math.PI)*.05*(calm?0:1):0);
  // 글자와 단추를 뺀 빈자리(box)의 한가운데에 차를 맞춘다
  const [l,t,r,b]=box||[0,0,w,h],cw=Math.max(120,r-l),ch=Math.max(90,b-t),len=Math.max(4.1,now.type.nose-now.type.tail),fov=27,a=cw/ch,need=Math.max(len*.62/a*1.0,now.tall*.8+.18)*1.12,dist=need/Math.tan(fov*Math.PI/360)+1.2;
  cam.fov=fov;cam.aspect=cw/ch;cam.near=.1;cam.far=80;cam.position.set(Math.sin(turn)*dist,1.05+dist*.075,Math.cos(turn)*dist);cam.lookAt(0,now.tall*.47,0);cam.setViewOffset(cw,ch,-l,-t,w,h);cam.updateProjectionMatrix();}};
}
root.NamsanBay={build};
})(globalThis);
