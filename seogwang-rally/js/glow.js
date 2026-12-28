/* 3코스 밤 장식: 다리의 빛 고리, 유람선, 빛섬, 전망탑, 성문, 등불, 터널 별빛. 모두 가상이다. */
(function(root){
'use strict';
const {mix}=root.RallyCourse,TAU=Math.PI*2;
// 흰 불빛 자국 한 장에 색을 입혀 바닥이나 벽에 붙인다
function neon(T,K,to,list){
 if(!list.length)return;
 const tex=K.texture(K.canvas(64,64,g=>{const a=g.createRadialGradient(32,32,1,32,32,32);a.addColorStop(0,'rgba(255,255,255,.6)');a.addColorStop(.45,'rgba(255,255,255,.2)');a.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=a;g.fillRect(0,0,64,64);}),{repeat:false}),B=new K.Bag(),p=new T.PlaneGeometry(1,1);
 // 바닥(flat)은 눕히고 벽은 세운다
 for(const n of list)B.add(p,n.color,n.wall?K.M(n.x,n.y,n.z,n.ry,n.w,n.l,1):K.M(n.x,n.y,n.z,n.ry||0,n.w,n.l,1,-Math.PI/2+(n.rx||0)));
 const m=new T.Mesh(B.geometry(),new T.MeshBasicMaterial({map:tex,vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}));m.renderOrder=1;to.add(m);
}
// 차례로 밝아지는 빛 묶음. 재질 네 개만 쓴다
function chase(T,K,to,n=4){
 const bags=Array.from({length:n},()=>new K.Bag()),mats=bags.map(()=>new T.MeshBasicMaterial({vertexColors:true}));
 return {bags,flush(){bags.forEach((b,i)=>{if(!b.p.length)return;const m=new T.Mesh(b.geometry(),mats[i]);to.add(m);});},tick(t,speed=2.4){mats.forEach((m,i)=>m.color.setScalar(.5+.75*Math.pow(.5+.5*Math.cos(t*speed-i/n*TAU),2)));}};
}
const hue=(T,h,s=.9,l=.62)=>'#'+new T.Color().setHSL(((h%1)+1)%1,s,l).getHexString();
/* 처마가 휘어 올라간 기와지붕 */
function hanok(T,w,d,h,top,lift){
 const N=40,R=6,P=[],pt=(i,k)=>{const s=(i%N)/N*4,e=Math.floor(s),f=s-e,[x,z]=[[-1+2*f,1],[1,1-2*f],[1-2*f,-1],[-1,-1+2*f]][e],t=k/R,g=mix(1,top,t);return [x*w/2*mix(1,mix(top,1,1-d/w*.55),t),h*Math.pow(t,1.55)+lift*Math.pow(Math.abs(x*z),4)*(1-t)*(1-t),z*d/2*g];};
 for(let k=0;k<R;k++)for(let i=0;i<N;i++){const a=pt(i,k),b=pt(i+1,k),c=pt(i+1,k+1),e=pt(i,k+1);P.push(...a,...b,...c,...a,...c,...e);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(P.length/3*2),2));g.computeVertexNormals();
 return {g,eave:Array.from({length:N},(_,i)=>pt(i,0))};
}
function build(X){
 const {scene,river,course,Q,bag,side,E,names,taken,wire,homes,person,clear,pick,GATE,RX,pads}=X,T=root.THREE,K=root.RallyKit,V=(x,y,z)=>new T.Vector3(x,y,z),track=course.track;
 const [p0,p1]=names['한강공원'],[b0,b1]=names['서광대교'],[c0,c1]=names['도심'],[t0,t1]=names['서광터널'],basic=o=>new T.MeshBasicMaterial({vertexColors:true,...o}),deck=q=>E(q)+5.6;
 const floorGlow=[...pads],wallGlow=[],waterGlow=[],bulb=new T.OctahedronGeometry(.13,0),lamp=new T.CylinderGeometry(.34,.34,.5,8),rim=new T.CylinderGeometry(.24,.24,.12,8);
 const string=(a,b,n,sag,colors)=>{wire(a,b,sag);for(let i=1;i<n;i++){const t=i/n;bag('lit',a.x,a.z).add(bulb,colors[i%colors.length],K.M(mix(a.x,b.x,t),mix(a.y,b.y,t)-Math.sin(t*Math.PI)*sag-.12,mix(a.z,b.z,t)));}};
 // 청사초롱: 위는 붉고 아래는 푸르다
 const lanterns=(d,y,n,sag)=>{const q=course.at(d),e=E(q)+.7,a=side(q,-e,y),b=side(q,e,y);wire(a,b,sag);for(let i=1;i<n;i++){const t=i/n,x=mix(a.x,b.x,t),z=mix(a.z,b.z,t),h=mix(a.y,b.y,t)-Math.sin(t*Math.PI)*sag-.55,B=bag('lit',a.x,a.z);B.add(lamp,'#ff5a3c',K.M(x,h,z));B.add(lamp,'#3f78ff',K.M(x,h-.42,z,0,.96,.7,.96));B.add(rim,'#ffd98a',K.M(x,h+.3,z));}for(const p of [a,b])bag('paint',p.x,p.z).cyl('#3a4160',p.x,p.y-y/2,p.z,.1,y,6);};
 /* 한강공원: 푸드트럭, 빛나는 천막, 전구 */
 [[p0+150,'#ff8a5c'],[p0+262,'#ffd35c'],[p0+345,'#6fd6c4'],[p0+432,'#ff9cc4']].forEach(([d,col],i)=>{const q=course.at(d),p=side(q,E(q)+8.5,0),y=course.height(p.x,p.z),ry=Math.atan2(q.tz,-q.tx),s=Math.sin(ry),c=Math.cos(ry),box=(m,color,a,yy,b,w,h,dd,rx=0)=>bag(m,p.x,p.z).box(color,p.x+a*c+b*s,y+yy,p.z-a*s+b*c,w,h,dd,ry,rx);
  taken.push([p.x,p.z,7]);box('big',col,0,1.75,0,5.6,2.3,2.3);box('big',col,3.5,1.35,0,1.5,1.5,2.2);box('paint','#22304d',3.6,1.75,0,1.32,.6,2.24);box('paint','#23263a',.3,.45,0,7.2,.4,2);for(const a of [-1.9,3.2])for(const b of [-1,1])bag('paint',p.x,p.z).cyl('#15182a',p.x+a*c+b*s,y+.45,p.z-a*s+b*c,.45,.3,10,.45,Math.PI/2,0,ry);
  box('lit','#ffe3a0',-.4,2,1.17,3.6,1.1,.05);box('paint','#5b3a2c',-.4,1.38,1.42,3.8,.1,.6);for(let k=0;k<6;k++)box('paint',k%2?'#ffffff':col,-2+k*.64+.02,2.95,1.75,.64,.07,1.3,.32);box('lit',['#ff5c7a','#ffcf4d','#5fe0ff','#ffa14d'][i],-.4,3.35,.5,3.6,.55,.16);
  floorGlow.push({x:p.x+3*s,z:p.z+3*c,y:y+.25,ry,w:11,l:8,color:'#ffb868'});for(let k=0;k<3;k++){const a=-1.8+k*1.4;person(p.x+a*c+2.9*s,y+.05,p.z-a*s+2.9*c,ry+Math.PI);}
 });
 for(let i=0,d=p0+122;d<p1-26;d+=15+(i%3)*5,i++){const q=course.at(d),p=side(q,E(q)+(i%2?14:19),0),y=course.height(p.x,p.z);if(y<1.4||taken.some(t=>Math.hypot(t[0]-p.x,t[1]-p.z)<t[2]+1.5))continue;taken.push([p.x,p.z,3.4]);bag('lit',p.x,p.z).add(new T.SphereGeometry(1.7,7,4,0,TAU,0,Math.PI/2),['#ff9d57','#59c6b8','#ffc95c','#7f9dff','#f58fb4'][i%5],K.M(p.x,y-.05,p.z,i,1,.95,1.25));floorGlow.push({x:p.x,z:p.z,y:y+.22,w:9,l:9,color:'#c98d5a'});}
 for(let d=p0+118;d<p1-20;d+=17){const q=course.at(d),r=course.at(d+17),a=side(q,E(q)+5.2,4.4),b=side(r,E(r)+5.2,4.4);bag('paint',a.x,a.z).cyl('#7f88a8',a.x,a.y-2.3,a.z,.07,4.8,6);string(a,b,11,.9,['#ffe0a0','#ffc06a','#fff2d2']);}
 /* 서광대교: 색이 흐르는 빛 고리와 난간 별빛 */
 const arches=chase(T,K,river),half=new T.TorusGeometry(1,.017,5,30,Math.PI),tall=[.32,.68].map(f=>mix(b0,b1,f));let k=0;
 for(let d=b0+16;d<b1-8;d+=22){if(tall.some(t=>Math.abs(t-d)<9))continue;const q=course.at(d),e=E(q)+.75;arches.bags[k++%4].add(half,hue(T,.52+(d-b0)/(b1-b0)*.42,1,.5),K.M(q.x,q.h,q.z,Math.atan2(q.tx,q.tz),e,10.5,e));}
 {const P=[],C=[],c=new T.Color();for(const f of tall){const q=course.at(f),e=deck(q)-.7;for(const s of [-1,1]){const p=side(q,s*e,0);for(let n=1;n<=7;n++)for(const w of [-1,1]){const t=course.at(f+w*n*8.5),a=side(t,s*(deck(t)-.7),.2);for(let i=1;i<9;i++){const u=i/9;P.push(mix(a.x,p.x,u),mix(a.y,q.h+50-n*2.2,u),mix(a.z,p.z,u));c.set(hue(T,.55+u*.3+n*.02,.8,.74));C.push(c.r,c.g,c.b);}}}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));river.add(new T.Points(g,new T.PointsMaterial({map:K.texture(K.canvas(32,32,g=>{const a=g.createRadialGradient(16,16,1,16,16,16);a.addColorStop(0,'#fff');a.addColorStop(.35,'rgba(255,255,255,.7)');a.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=a;g.fillRect(0,0,32,32);}),{repeat:false}),size:.75,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending})));}
 /* 유람선: 교각 사이 물길로 오간다 */
 const ship=new T.Group(),hull=new K.Bag(),glow=new K.Bag();hull.box('#f3f6ff',0,.9,0,30,2.2,7.4);hull.box('#2a53b8',0,.35,0,30.3,.7,7.6);for(const s of [-1,1])hull.add(new T.CylinderGeometry(3.7,3.7,2.2,3),'#f3f6ff',K.M(s*16.6,.9,0,s*Math.PI/2,1,1,.9));hull.box('#e4eaff',-1,3.3,0,24,2.4,6.2);hull.box('#ffffff',-1,4.65,0,25,.25,6.9);hull.box('#e4eaff',-3,5.7,0,14,1.9,5);hull.box('#ffffff',-3,6.75,0,15,.22,5.8);
 for(const s of [-1,1]){for(let i=0;i<9;i++)glow.box('#ffdf9c',-11.4+i*2.6,3.3,s*3.12,1.9,1.3,.06);for(let i=0;i<5;i++)glow.box('#ffeec4',-8.4+i*2.7,5.7,s*2.52,1.9,1,.06);for(let i=0;i<24;i++)glow.add(bulb,['#ff8fb0','#ffd77a','#7fe0ff'][i%3],K.M(-13.5+i*1.1,4.95,s*3.45));}for(let i=0;i<20;i++){const t=i/19;glow.add(bulb,'#fff0c0',K.M(mix(-15,15,t),6.9+Math.sin(t*Math.PI)*3,0));}hull.cyl('#dfe5f5',0,8.4,0,.1,3.4,6);
 ship.add(hull.mesh(K.paint({emissive:'#8fa4e0',emissiveIntensity:.22}),{cast:false}),glow.mesh(basic(),{cast:false,receive:false}));{const L=[];for(const s of [-1,1])for(let i=0;i<4;i++)L.push({x:-10+i*6.6,y:.25,z:s*9,w:9,l:16,color:'#ffbe6e'});neon(T,K,ship,L);}river.add(ship);
 /* 빛섬: 물 위의 둥근 유리 집 세 채 */
 const isles=chase(T,K,river,3),shell=K.texture(K.canvas(256,128,g=>{g.fillStyle='#8f8f8f';g.fillRect(0,0,256,128);const r=K.seeded(8);for(let y=0;y<8;y++)for(let x=0;x<16;x++){const v=120+Math.floor(r()*135);g.fillStyle=`rgb(${v},${v},${v})`;g.beginPath();g.moveTo(x*16+1,y*16+1);g.lineTo(x*16+15,y*16+1);g.lineTo(x*16+(y%2?1:15),y*16+15);g.fill();}}),{repeat:false});
 [[478,-1424,19,.56],[424,-1440,13,.8],[520,-1392,14,.93]].forEach(([x,z,r,h],i)=>{isles.bags[i].add(new T.SphereGeometry(1,18,8,0,TAU,0,Math.PI/2),hue(T,h,.85,.6),K.M(x,-.9,z,i,r,r*.62,r*.86));bag('big',x,z).cyl('#c6d0ee',x,-1.2,z,r*1.22,1.3,24);const n=22;for(let j=0;j<n;j++)bag('lit',x,z).add(bulb,'#fff1c9',K.M(x+Math.cos(j/n*TAU)*r*1.17,-.3,z+Math.sin(j/n*TAU)*r*1.17,0,1.6));waterGlow.push({x,z,y:-1.5,w:r*5,l:r*5,color:hue(T,h,.8,.42)});});
 isles.flush();isles.bags.forEach((_,i)=>{const m=river.children[river.children.length-3+i];m.material.map=shell;m.material.needsUpdate=true;});
 /* 언덕 위 전망탑 */
 {const x=330,z=-1000,y=course.height(x,z)-2,B=new K.Bag(),L=new K.Bag();B.cyl('#cdd6f2',x,y+30,z,3.6,60,14,2);B.cyl('#9aa6cf',x,y+66,z,5,8,18,9);B.cyl('#cdd6f2',x,y+72,z,9,4,18,5);B.cyl('#cdd6f2',x,y+92,z,.9,40,8,.2);L.cyl('#ffd98c',x,y+68.6,z,9.05,2,24);for(let i=0;i<11;i++)L.cyl(hue(T,.5+i*.035),x,y+6+i*5,z,3.7-i*.145,.7,14);L.add(new T.SphereGeometry(.9,8,6),'#ff4438',K.M(x,y+112,z));river.add(B.mesh(K.paint({emissive:'#5f78d8',emissiveIntensity:.5}),{cast:false}),L.mesh(basic({fog:false}),{cast:false,receive:false}));}
 /* 성문: 돌벽, 단청, 휜 기와지붕 */
 {const [x,z]=GATE,y=course.height(x,z)-.2,f=course.at(b1+90),ry=Math.atan2(f.x-x,f.z-z),s=Math.sin(ry),c=Math.cos(ry),at=(a,b)=>[x+a*c+b*s,z-a*s+b*c],box=(m,col,a,yy,b,w,h,d)=>{const p=at(a,b);bag(m,x,z).box(col,p[0],y+yy,p[1],w,h,d,ry);};
  const stone=(w,door)=>K.texture(K.canvas(w,256,g=>{const r=K.seeded(41+w);g.fillStyle='#4d4238';g.fillRect(0,0,w,256);for(let j=0;j<8;j++)for(let i=-1;i<w/64+1;i++){const v=.72+r()*.28,t=.55+.45*(j/8),X0=i*64+(j%2)*32;g.fillStyle=`rgb(${236*v*t},${196*v*t},${146*v*t})`;g.fillRect(X0+2,j*32+2,60,28);}
    if(door){const m=w/2;g.fillStyle='#2c1a12';g.beginPath();g.arc(m,122,92,Math.PI,0);g.lineTo(m+92,256);g.lineTo(m-92,256);g.fill();const a=g.createLinearGradient(0,40,0,256);a.addColorStop(0,'#ffdf96');a.addColorStop(1,'#ff9a45');g.fillStyle=a;g.beginPath();g.arc(m,126,76,Math.PI,0);g.lineTo(m+76,256);g.lineTo(m-76,256);g.fill();g.fillStyle='#8c3a26';for(const e of [-1,1]){g.fillRect(m+e*60-18,64,36,192);g.fillStyle='#f0c060';for(let n=0;n<5;n++)for(const q of [-9,9]){g.beginPath();g.arc(m+e*60+q,90+n*34,4,0,7);g.fill();}g.fillStyle='#8c3a26';}}}),{repeat:false});
  const wood=K.texture(K.canvas(512,128,g=>{g.fillStyle='#7c2a20';g.fillRect(0,0,512,128);for(let i=0;i<6;i++){const X0=i*85+10;g.fillStyle='#ffc877';g.fillRect(X0,42,66,72);g.strokeStyle='#6a3a22';g.lineWidth=2;for(let n=1;n<6;n++){g.beginPath();g.moveTo(X0+n*11,42);g.lineTo(X0+n*11,114);g.moveTo(X0,42+n*12);g.lineTo(X0+66,42+n*12);g.stroke();}}['#1f8f78','#2f62c8','#e2543a','#f4c44a'].forEach((col,i)=>{g.fillStyle=col;g.fillRect(0,2+i*8,512,7);});for(let i=0;i<32;i++){g.fillStyle=['#fff','#f4c44a'][i%2];g.beginPath();g.arc(i*16+8,18,4,0,7);g.fill();}g.fillStyle='#c0392b';for(let i=0;i<7;i++)g.fillRect(i*83.5,34,10,94);}),{repeat:false});
  const face=(map,a,yy,b,w,h,r=0,glowing=.62)=>{const p=at(a,b),m=new T.Mesh(new T.PlaneGeometry(w,h),K.std({map,emissiveMap:map,emissive:'#ffffff',emissiveIntensity:glowing,roughness:.9}));m.position.set(p[0],y+yy,p[1]);m.rotation.y=ry+r;scene.add(m);};
  box('big','#8d8171',0,4,0,30,8,13);face(stone(1024,true),0,4,6.53,30,8,0,1.05);const flank=stone(512,false);for(const e of [-1,1])face(flank,e*15.02,4,0,13,8,e*Math.PI/2,.4);box('paint','#d8c9ac',0,8.35,0,30.8,.7,13.8);for(let i=0;i<=15;i++)box('paint','#b9aa90',-14.6+i*1.95,9.1,6.6,1.25,.95,.6);
  // 좌우 성벽: 길에서 충분히 떨어진 칸만 세운다
  for(const e of [-1,1])for(let n=0;n<4;n++){const a=e*(17+n*4),p=at(a,0);if(!clear(p[0],p[1],4.2))break;box('big','#8d8171',a,2.6,0,4,5.2,4);face(flank,a,2.6,2.03,4,5.2,0,.8);for(const w of [-1,1])box('paint','#b9aa90',a+w,5.6,1.7,1.2,.8,.6);}
  for(const [yy,w,d] of [[10.6,21,8],[17.4,16,6.4]]){box('big','#7e2f26',0,yy,0,w,4,d);face(wood,0,yy,d/2+.04,w,4,0,.85);for(const e of [-1,1])face(wood,e*(w/2+.04),yy,0,d,4,e*Math.PI/2,.6);}
  for(const [yy,w,d,h,top,lift] of [[12.7,28,14,2.9,.62,1.5],[19.5,23,12,4.6,.1,1.9]]){const {g,eave}=hanok(T,w,d,h,top,lift);bag('big',x,z).add(g,'#4a5272',K.M(x,y+yy,z,ry));box('paint','#2f7a63',0,yy-.1,0,w*.86,.35,d*.82);eave.forEach((v,i)=>{const n=eave[(i+1)%eave.length],p=at((v[0]+n[0])/2,(v[2]+n[2])/2),len=Math.hypot(n[0]-v[0],n[2]-v[2]);bag('lit',x,z).box('#ffae52',p[0],y+yy+(v[1]+n[1])/2-.1,p[1],Math.abs(n[0]-v[0])>.1?len:.16,.16,Math.abs(n[0]-v[0])>.1?.16:len,ry);});}
  box('paint','#e6e2da',0,24.2,0,15,.7,1);for(const e of [-1,1])box('paint','#e6e2da',e*7.4,24.8,0,.8,1.2,1);
  for(const e of [-1,1]){const p=at(e*9,9);floorGlow.push({x:p[0],z:p[1],y:y+.4,ry,w:20,l:16,color:'#ff9c4a'});}for(const a of [-12,-5.4,5.4,12]){const p=at(a,8.2);bag('paint',x,z).cyl('#3a4160',p[0],y+1.4,p[1],.09,2.8,6);bag('lit',x,z).add(lamp,'#ff5a3c',K.M(p[0],y+3,p[1],0,1.3)).add(lamp,'#3f78ff',K.M(p[0],y+2.45,p[1],0,1.25,.9,1.25));}}
 for(const d of [b1+58,b1+72,b1+86,b1+100])lanterns(d,8.6,11,1);
 for(const d of [c0+330,c0+342,c0+354,c0+930,c0+942,c0+954])lanterns(d,8.4,11,1);
 /* 도심 길 안내판 */
 {const st=root.RallySchool.stage(scene,course,true);for(const [d,t] of [[c0+262,'↑ 한강로    서광시장 →'],[c0+705,'↑ 서광터널    별빛광장 →'],[c1-120,'↑ 서광터널    급식실 3km']])st.gateAt(d,(G,e)=>{const B=new K.Bag();for(const s of [-1,1])B.cyl('#8f99bd',s*(e+.2),4,0,.2,8,8);B.box('#8f99bd',0,7.9,0,e*2+.6,.3,.3);B.box('#8f99bd',0,6.6,0,e*2+.6,.2,.2);G.add(B.mesh(K.paint()));st.board(G,t,13,2.1,7.2,0,{w:1024,h:165,bg:'#0d6b4f',size:84});});}
 /* 터널: 별빛 구간과 비상구 표시 */
 const rings=chase(T,K,scene);k=0;for(let d=t0+16;d<t1-10;d+=k>4&&k<19?6:16){const q=course.at(d),e=E(q)+.3;rings.bags[k%4].add(half,hue(T,.5+(d-t0)/(t1-t0)*.55,1,.52),K.M(q.x,q.h-.1,q.z,Math.atan2(q.tx,q.tz),e,6.95,e));k++;}
 for(let d=t0+30,i=0;d<t1-12;d+=38,i++){const q=course.at(d),s=i%2?1:-1,e=E(q),p=side(q,s*(e-.15),2.5),ry=Math.atan2(q.tx,q.tz);bag('lit',p.x,p.z).box('#25d07a',p.x,p.y,p.z,.12,.75,1.7,ry).box('#f2fff7',p.x-q.tz*-s*.07,p.y,p.z+q.tx*-s*.07,.03,.3,1,ry);for(const o of [-2.6,2.6]){const f=side(q,o,6.1);bag('paint',f.x,f.z).cyl('#59617e',f.x,f.y,f.z,.5,2.8,10,.5,Math.PI/2,0,ry);}}
 /* 골목: 담장 등불, 초롱, 고양이, 집 앞 불빛 */
 const end=names['내리막 골목'][1],orb=new T.SphereGeometry(.17,8,6);for(let d=t1+6,i=0;d<end;d+=8,i++)for(const s of [-1,1]){const q=course.at(d),p=side(q,s*(E(q)+.13),1.52);bag('lit',p.x,p.z).add(orb,['#ffd08a','#ffb37a','#ffe6b0'][i%3],K.M(p.x,p.y,p.z));if(i%2===0){const w=side(q,s*(q.half-.6),.2);floorGlow.push({x:w.x,z:w.z,y:w.y,ry:Math.atan2(q.tx,q.tz),rx:-Math.atan(q.slope),w:7,l:9,color:'#d98a4a'});}}
 for(let d=t1+45;d<end-6;d+=30)lanterns(d,6.2,8,.8);
 const cat=(x,y,z,ry,c)=>{const B=bag('paint',x,z),at=(f,u)=>[x+Math.sin(ry)*f,y+u,z+Math.cos(ry)*f];let p=at(0,.2);B.add(orb,c,K.M(...p,ry,1,1.1,1.5));p=at(.24,.42);B.add(orb,c,K.M(...p,ry,.72));for(const s of [-1,1])B.add(new T.ConeGeometry(.05,.11,4),c,K.M(p[0]+Math.cos(ry)*.07*s,p[1]+.12,p[2]-Math.sin(ry)*.07*s));p=at(-.3,.34);B.cyl(c,...p,.03,.42,5,.03,-.5,0,ry);};
 for(let d=t1+26,i=0;d<end;d+=43,i++){const q=course.at(d),s=i%2?1:-1,p=side(q,s*(E(q)+.13),1.3);cat(p.x,p.y,p.z,Math.atan2(q.tx,q.tz)+(i%3-1)*.5,['#f0a052','#f4efe4','#b9b2ae'][i%3]);}
 for(const h of homes){const f=h.dp/2+.12,g=2.4;wallGlow.push({wall:1,x:h.x+Math.sin(h.ry)*f,y:h.y+g,z:h.z+Math.cos(h.ry)*f,ry:h.ry,w:h.w*1.1,l:6,color:h.shop>=0?'#e0894a':['#a8643a','#7a5a8c','#94703c'][h.seed%3]});}
 neon(T,K,scene,floorGlow);neon(T,K,scene,wallGlow);neon(T,K,river,waterGlow);arches.flush();rings.flush();
 let t=0;
 return {update(dt){t+=dt;arches.tick(t,3.2);isles.tick(t,1);rings.tick(t,3.6);const u=(t/70)%2,go=u<1,s=root.RallyCourse.smooth(go?u:2-u);ship.position.set(mix(560,1010,s),-1.7+Math.sin(t*.8)*.08,-1426);ship.rotation.y=go?0:Math.PI;}};
}
root.RallyGlow={build,hanok};
})(globalThis);
