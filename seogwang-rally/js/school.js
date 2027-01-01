/* 서울관광고: 건물, 정문, 운동장, 응원하는 학생, 출발과 결승 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit;
// 밤에는 간판이 스스로 빛난다
const shine=(o,night,k=.6)=>night?{...o,emissive:'#ffffff',emissiveMap:o.map,emissiveIntensity:k}:o;
// 창문이 있는 벽 한 칸(가로 1칸 × 세로 1층)을 그려 되풀이한다
function wallTile(o){
 const color=K.canvas(512,256,g=>{const r=K.seeded(o.seed||3);g.fillStyle=o.wall;g.fillRect(0,0,512,256);
  if(o.brick)for(let y=0;y<32;y++)for(let x=-1;x<22;x++){const v=r();g.fillStyle=`rgba(${v>.5?255:40},${v>.5?190:10},${v>.5?150:0},${.05+v*.12})`;g.fillRect(x*24+(y%2)*12+1,y*8+1,22,6);}
  else for(let i=0;i<500;i++){g.fillStyle=`rgba(${r()<.5?'0,0,0':'255,255,255'},.025)`;g.fillRect(r()*512,r()*256,30*r(),40*r());}
  g.fillStyle=o.band;g.fillRect(0,0,512,o.bandH||26);g.fillStyle='rgba(0,0,0,.22)';g.fillRect(0,o.bandH||26,512,5);
  for(const x of [14,270]){g.fillStyle=o.frame||'#f3f1ea';g.fillRect(x,58,228,142);const s=g.createLinearGradient(0,64,0,194);s.addColorStop(0,'#2d4656');s.addColorStop(.6,'#5c7f90');s.addColorStop(1,'#87a3aa');g.fillStyle=s;g.fillRect(x+7,65,214,128);
   for(let k=0;k<4;k++)if(r()<.42){g.fillStyle=['rgba(246,236,205,.62)','rgba(214,226,226,.5)'][k%2];g.fillRect(x+7+k*54,65,53,30+r()*80);}
   g.fillStyle=o.frame||'#f3f1ea';for(let k=1;k<4;k++)g.fillRect(x+5+k*54,65,5,128);g.fillRect(x+7,102,214,4);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(x-3,200,234,6);g.fillStyle='#dcd8cc';g.fillRect(x-4,194,236,7);}
 });
 const rough=K.canvas(256,128,g=>{g.fillStyle='#e4e4e4';g.fillRect(0,0,256,128);g.fillStyle='#1c1c1c';for(const x of [10,138])g.fillRect(x+1,33,107,63);});
 const mat=K.std({map:K.texture(color),roughnessMap:K.texture(rough,{srgb:false}),roughness:1,envMapIntensity:2});
 if(o.night){const r=K.seeded(o.seed*31+5);mat.emissiveMap=K.texture(K.canvas(512,256,g=>{g.fillStyle='#000';g.fillRect(0,0,512,256);for(const x of [14,270])if(r()<.75)for(let k=0;k<4;k++){g.fillStyle=['#ffd890','#ffe9bd','#ffc56e','#fff4da'][Math.floor(r()*4)];g.fillRect(x+7+k*54,65,49,37);g.fillRect(x+7+k*54,106,49,87);}}));mat.emissive=new T.Color('#ffffff');mat.emissiveIntensity=o.night;}
 return mat;
}
function stage(scene,course,night=false){
 const MARGIN=course.margin,paint=K.paint();
 const gateAt=(d,make)=>{const q=course.at(d),g=new T.Group();g.position.set(q.x,q.h,q.z);g.rotation.y=Math.atan2(q.tx,q.tz)+Math.PI;scene.add(g);make(g,q.half+MARGIN+.9);return q;};
 const board=(g,text,w,h,y,z,o)=>{for(const s of [1,-1]){const m=new T.Mesh(new T.PlaneGeometry(w,h),K.std(shine({map:K.sign(text,o),roughness:.5},night)));m.position.set(0,y,z+s*.42);m.rotation.y=s>0?0:Math.PI;m.castShadow=true;g.add(m);}};
 const truss=(g,e,color)=>{const b=new K.Bag();for(const s of [-1,1])for(const [dx,dz] of [[-.4,-.4],[.4,-.4],[-.4,.4],[.4,.4]])b.cyl('#dfe4e6',s*e+dx,3.6,dz,.07,7.4,6);for(const s of [-1,1])for(let i=0;i<7;i++){b.box('#c4cbce',s*e,.6+i,.4,.95,.06,.06,0,0,i%2?.8:-.8);b.box('#c4cbce',s*e,.6+i,-.4,.95,.06,.06,0,0,i%2?.8:-.8);}b.box(color,0,7.5,0,e*2+1.6,2.3,.75);g.add(b.mesh(paint));};
 return {gateAt,board,truss};
}
// 굽은 길 안내 화살표
function arrows(scene,course,solid,{min=.0135,out=1.1,every=9,glow=0}={}){
 // 표지판이 울타리 안으로 튀어나오지 않을 만큼 길 쪽으로 돌려 세운다
 const MARGIN=course.margin,turn=Math.max(.5,Math.acos(Math.min(1,(out-.05)/1.7)));
 const arrow=K.texture(K.canvas(256,128,g=>{g.fillStyle='#d9281e';g.fillRect(0,0,256,128);g.fillStyle='#fff';for(let i=0;i<2;i++){g.beginPath();const x=i*118+30;g.moveTo(x,20);g.lineTo(x+46,20);g.lineTo(x+90,64);g.lineTo(x+46,108);g.lineTo(x,108);g.lineTo(x+44,64);g.fill();}}),{repeat:true}),ag=[new T.PlaneGeometry(3.4,1.6),new T.PlaneGeometry(3.4,1.6)];{const U=ag[1].attributes.uv;for(let i=0;i<U.count;i++)U.setX(i,1-U.getX(i));}
 const am=K.std(shine({map:arrow,roughness:.5,side:T.DoubleSide},glow,glow)),marks=[[],[]];let last=-99;for(const q of course.track){if(Math.abs(q.curve)<min||q.d-last<every)continue;last=q.d;const right=q.curve>0,o=(right?-1:1)*(q.half+MARGIN+out);marks[right?0:1].push({x:q.x-q.tz*o,z:q.z+q.tx*o,y:q.h+2,ry:Math.atan2(q.tx,q.tz)+Math.PI+(right?turn:-turn)});}
 marks.forEach((m,i)=>{if(m.length)K.scatter(scene,ag[i],am,m);for(const p of m)solid.cyl('#d5d8d8',p.x,p.y-.9,p.z,.07,2.2,6);});
}
// joy: 1이면 도착을 반기는 중. 모든 코스의 관중이 함께 쓴다
const joy={value:0};
function cheer(scene,people,time){
 const crowd=(up)=>{const skin=new K.Bag(),shirt=new K.Bag(),S='#e9b48c',H='#2a211e',P='#33405e';for(const s of [-1,1]){skin.add(new T.CylinderGeometry(.075,.085,.84,5,1,true),P,K.M(s*.1,.42,0));skin.box('#f2f2f0',s*.1,.04,.05,.13,.09,.27);const a=up?(s>0?2.65:2.9):(s>0?2.5:.35);shirt.add(new T.CylinderGeometry(.055,.06,.3,5,1,true),'#fff',K.M(s*(.23+Math.sin(a)*.12),1.32-Math.cos(a)*.13,0,0,1,1,1,0,s*a));skin.add(new T.CylinderGeometry(.04,.045,.32,4,1),S,K.M(s*(.23+Math.sin(a)*.4),1.32-Math.cos(a)*.42,0,0,1,1,1,0,s*a));}
  shirt.add(new T.CylinderGeometry(.19,.16,.56,7),'#fff',K.M(0,1.12,0,0,1,1,.68));skin.add(new T.SphereGeometry(.135,8,6),S,K.M(0,1.58,0,0,1,1.12,1));skin.add(new T.SphereGeometry(.152,8,5,0,K.TAU,0,1.75),H,K.M(0,1.61,-.018,0,1,1.08,1,-.25));if(!up)skin.cyl(H,0,1.45,-.12,.07,.32,7,.1);return [skin.geometry(),shirt.geometry()];};
 const bob=()=>{const m=K.paint({roughness:.9});m.onBeforeCompile=s=>{s.uniforms.time=time;s.uniforms.joy=joy;s.vertexShader='uniform float time,joy;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*2.3+instanceMatrix[3].z*1.7;'+(root.RallyDetail.ON.show?'if(abs(position.x)>.19&&position.y>.84){float sd=sign(position.x),aw=sin(time*(4.6+joy*2.6)+ph*1.9+sd*.7)*(.24+joy*.26)*sd,ac=cos(aw),as=sin(aw);vec2 q=transformed.xy-vec2(sd*.23,1.32);transformed.xy=vec2(sd*.23,1.32)+vec2(q.x*ac-q.y*as,q.x*as+q.y*ac);}':'')+'transformed.y+=max(0.,sin(time*7.+ph))*(.13+joy*.2);transformed.x+=sin(time*7.+ph)*.07*max(0.,position.y-1.2);\n#endif');};return m;};
 const M1=bob();people.forEach((l,i)=>{const [a,b]=crowd(!i);K.scatter(scene,a,M1,l.map(p=>({...p,color:'#ffffff'})),{cell:90,cast:false});K.scatter(scene,b,M1,l,{cell:90});});
}
function build(scene,course,quality,world,{night=0,title='서광 랠리',shift=0,front=scene,arrow}={}){
 const MARGIN=course.margin,paint=K.paint(),solid=new K.Bag(),glassM=K.std({color:'#6f97a8',roughness:.08,metalness:.35,envMapIntensity:2.6}),by=Object.fromEntries(course.buildings.map(b=>[b.id,b])),add=m=>(scene.add(m),m);
 const old=root.RallyDetail.stains(scene,.55),rq=K.seeded(515);
 const label=(text,x,y,z,ry,w,h,o)=>{const S=Math.sin(ry),N=Math.cos(ry);for(const k of [-.42,.42])old.put(1,x+k*w*N-S*.5,y-h/2,z-k*w*S-N*.5,ry,Math.min(1.5,w*.1),1.1+rq()*1.1,rq); // 간판 쇠틀 아래 녹물
  const m=new T.Mesh(new T.PlaneGeometry(w,h),K.std(shine({map:K.sign(text,o),roughness:.6},night)));m.position.set(x,y,z);m.rotation.y=ry;m.receiveShadow=true;return add(m);};
 const roofM=K.std({map:K.texture(K.canvas(128,128,g=>{const r=K.seeded(4);g.fillStyle='#6fa081';g.fillRect(0,0,128,128);for(let i=0;i<500;i++){g.fillStyle=`rgba(${r()<.5?'20,50,30':'220,240,210'},.06)`;g.fillRect(r()*128,r()*128,9,9);}g.fillStyle='rgba(30,60,45,.3)';g.fillRect(0,0,128,2);})),roughness:.95});
 // 층과 창문이 있는 교사 한 채
 function hall(b,mat,floors,trim,o={}){
  const {x,z,w,d,h}=b,y=b.y-.2,bays=n=>Math.max(1,Math.round(n/7.6)),faces=[[w,0,d/2,0],[w,0,-d/2,Math.PI],[d,w/2,0,Math.PI/2],[d,-w/2,0,-Math.PI/2]];
  for(const [len,dx,dz,ry] of faces){const g=new T.PlaneGeometry(len,h),U=g.attributes.uv;for(let i=0;i<U.count;i++)U.setXY(i,U.getX(i)*bays(len)/2*(1),U.getY(i)*floors);const m=new T.Mesh(g,mat);m.position.set(x+dx,y+h/2,z+dz);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;add(m);}
  // 창턱 밑으로 흘러내린 빗물 자국과 처마 밑 얼룩. 창문 자리를 그대로 따라간다
  {const q=K.seeded(Math.round(x*3+z*7+900)),sh=h/floors;for(const [len,dx,dz,ry] of faces){const n=bays(len),tw=len/n*1,s=Math.sin(ry),c=Math.cos(ry),put=(k,a,up,ww,hh)=>old.put(k,x+dx+a*c+s*.04,y+up,z+dz-a*s+c*.04,ry,ww,hh,q);
   for(let f=0;f<floors;f++)for(let i=0;i<n;i++)if(q()<.62)put(0,-len/2+(i+.5)*tw,sh*(f+.212),tw*(.5+q()*.36),sh*(.16+q()*.26));
   for(let a=-len/2+2;a<len/2-2;a+=3+q()*7)if(q()<.42)put(0,a,h-.3,1.6+q()*2.6,1.2+q()*1.8);}}
  const roof=new T.Mesh(new T.PlaneGeometry(w,d),roofM.clone());roof.material.map=roofM.map.clone();roof.material.map.repeat.set(w/8,d/8);roof.rotation.x=-Math.PI/2;roof.position.set(x,y+h,z);roof.receiveShadow=roof.castShadow=true;add(roof);
  solid.box('#a9a59b',x,y-4,z,w+1.6,8.6,d+1.6); // 기단
  for(const [dx,dz,ww,dd] of [[0,d/2,w+.7,.5],[0,-d/2,w+.7,.5],[w/2,0,.5,d+.7],[-w/2,0,.5,d+.7]])solid.box(trim,x+dx,y+h+.55,z+dz,ww,1.5,dd);
  for(let f=1;f<floors;f++)for(const s of [-1,1])solid.box(o.ledge||'#e9e4d6',x,y+h*f/floors,z+s*(d/2+.18),w+.5,.28,.42);
  if(o.piers!==false)for(let i=0;i<=bays(w)/2;i++)for(const s of [-1,1])solid.box(o.pier||'#ddd6c6',x-w/2+i*w/(bays(w)/2),y+h/2,z+s*(d/2+.16),.75,h,.46);
  // 옥상 설비
  const r=K.seeded(Math.round(w*7+z));for(let i=0;i<Math.round(w/16);i++)solid.box('#d3d6d4',x+(r()-.5)*w*.85,y+h+1,z+(r()-.5)*d*.5,2+r()*2,1.8,2);
  solid.box('#dfe0da',x+w*.3,y+h+1.9,z,7,3.8,6);solid.box('#5f8b72',x+w*.3,y+h+3.9,z,7.6,.3,6.6);
 }
 const cream=wallTile({wall:'#dcd8cd',band:'#c9cdc8',seed:2,night}),yellow=wallTile({wall:'#efdfb6',band:'#4f8f95',seed:6,night}),red=wallTile({wall:'#a4513e',band:'#d9c9b0',brick:true,seed:8,night}),dine=wallTile({wall:'#f2dfc2',band:'#e08a3c',seed:12,night});
 hall(by.sarang,cream,4,'#5f8b72');hall(by.somang,yellow,4,'#3f7d86',{pier:'#f3e7c6'});hall(by.faith,red,4,'#e0d3bb',{pier:'#8c4233',ledge:'#d8c6ab'});hall(by.dining,dine,2,'#d9762c',{pier:'#fff0d8'});hall(by.guam,red,3,'#8f2f24',{pier:'#8c4233'});
 /* 사랑관: 가운데 유리 계단탑과 파란 차양 계단 */
 {const b=by.sarang,y=b.y;for(const s of [-1,1]){const g=new T.Mesh(new T.BoxGeometry(11,b.h+4,1.6),glassM);g.position.set(b.x,y+b.h/2+1.6,b.z+s*(b.d/2+.6));g.castShadow=true;add(g);for(let i=-2;i<=2;i++)solid.box('#e7ebe9',b.x+i*2.6,y+b.h/2+1.6,b.z+s*(b.d/2+1.5),.22,b.h+4,.2);for(let i=0;i<6;i++)solid.box('#e7ebe9',b.x,y+2+i*3.3,b.z+s*(b.d/2+1.5),11,.2,.2);}
  solid.box('#d5dbd9',b.x,y+b.h+3.9,b.z,12.4,1,b.d+4.4);
  solid.box('#f4f1e8',b.x,y+4.1,b.z+b.d/2+4.6,17,.5,7.6);solid.box('#2c6fb3',b.x,y+4.45,b.z+b.d/2+4.6,17.4,.25,8);for(const sx of [-7.6,7.6])solid.cyl('#f4f1e8',b.x+sx,y+2,b.z+b.d/2+7.6,.32,4.2,12);
  for(let i=0;i<4;i++)solid.box('#cfcabd',b.x,y+.55-i*.16,b.z+b.d/2+4+i*1.1,15-i*.2,.3,8);
  label('서울관광고등학교',b.x-29,y+b.h-1.9,b.z+b.d/2+.75,0,30,4,{w:1024,h:136,bg:'#dcd8cd',fg:'#1c3f73',size:104});label('사랑관',b.x+27,y+b.h-1.9,b.z+b.d/2+.75,0,12,3.4,{bg:'#dcd8cd',fg:'#4a5a55',size:84});label('사랑관',b.x-24,y+b.h-1.9,b.z-b.d/2-.75,Math.PI,12,3.4,{bg:'#dcd8cd',fg:'#4a5a55',size:84});}
 {const b=by.somang;label('소망관',b.x-20,b.y+b.h-2.1,b.z+b.d/2+.75,0,14,3.6,{bg:'#4f8f95',size:86});label('소망관',b.x+22,b.y+b.h-2.1,b.z-b.d/2-.75,Math.PI,14,3.6,{bg:'#4f8f95',size:86});
  label('서로 먼저 인사하는 학교',b.x+16,b.y+9,b.z+b.d/2+.8,0,30,3,{w:1024,h:104,bg:'#fff6dc',fg:'#d0532f',size:72});}
 /* 이루어짐 체육관: 아래는 벽돌, 위는 둥근 은빛 지붕 */
 {const b=by.gym,y=b.y;solid.box('#b8b6ae',b.x,y-3.6,b.z,b.w+2,8,b.d+2);for(const [len,dx,dz,ry] of [[b.w,0,b.d/2,0],[b.w,0,-b.d/2,Math.PI],[b.d,b.w/2,0,Math.PI/2],[b.d,-b.w/2,0,-Math.PI/2]]){const g=new T.PlaneGeometry(len,13),U=g.attributes.uv;for(let i=0;i<U.count;i++)U.setXY(i,U.getX(i)*Math.round(len/11),U.getY(i)*2);const m=new T.Mesh(g,red);m.position.set(b.x+dx,y+6.5,b.z+dz);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;add(m);}
  const arch=new T.Shape();arch.absellipse(0,0,b.w/2+1.4,9,0,Math.PI,false);const ag=new T.ExtrudeGeometry(arch,{depth:b.d+3,bevelEnabled:false,curveSegments:28});ag.translate(0,0,-(b.d+3)/2);const am=new T.Mesh(ag,K.std({color:'#c9d1d4',metalness:.55,roughness:.34}));am.position.set(b.x,y+13,b.z);am.castShadow=am.receiveShadow=true;add(am);
  for(let i=0;i<9;i++){const r=new T.TorusGeometry(b.w/2+1.5,.18,5,28,Math.PI);solid.add(r,'#aeb8bc',K.M(b.x,y+13,b.z-b.d/2+i*b.d/8,0,1,9.1/(b.w/2+1.5),1));}
  label('이루어짐 체육관',b.x-b.w/2-.35,y+15.4,b.z,-Math.PI/2,26,4.4,{w:1024,h:172,bg:'#22384c',size:112});label('이루어짐 체육관',b.x,y+15.6,b.z-b.d/2-1.75,Math.PI,24,4,{w:1024,h:172,bg:'#22384c',size:112});}
 {const b=by.faith;label('믿음관',b.x+14,b.y+b.h-2.2,b.z+b.d/2+.8,0,13,3.6,{bg:'#e0d3bb',fg:'#7a2f22',size:88});}
 /* 급식실: 줄무늬 차양, 굴뚝 김, 큰 간판 */
 {const b=by.dining,y=b.y,f=b.z+b.d/2;for(let i=0;i<24;i++)solid.box(i%2?'#fff5e6':'#e8662f',b.x-23+i*2,y+4.7,f+2.4,2,.18,5.2,0,.2);for(const sx of [-22,-7,8,22])solid.cyl('#f7ecd8',b.x+sx,y+2.1,f+4.6,.16,4.4,8);
  label('급 식 실',b.x,y+b.h+2.8,f+.6,0,30,6,{w:1024,h:206,bg:'#e8662f',size:150,stripe:'#ffd45c'});for(const sx of [-12,12])solid.box('#8c8f8f',b.x+sx,y+b.h+1.6,f+.3,.4,4.6,.3);for(const sx of [-20,20])solid.cyl('#c4c9c9',b.x+sx,y+b.h+2.5,b.z-4,1,5.5,12);
  label('오늘의 메뉴 · 돈가스 · 떡볶이 · 요구르트',b.x-17,y+7.4,f+.7,0,20,2.4,{w:1024,h:124,bg:'#28382f',fg:'#fff3c9',size:64});}
 /* 운동장: 골대, 구령대, 스탠드, 만국기, 안쪽 하프라인 */
 {const Y=(x,z)=>course.height(x,z),cx=-12,cz=-128;for(const s of [-1,1]){const x=cx+s*42,y=Y(x,cz);for(const o of [-3.6,3.6])solid.cyl('#ffffff',x,y+1.25,cz+o,.09,2.5,8);solid.box('#fff',x,y+2.5,cz,.18,.18,7.4);for(const o of [-3.6,3.6])solid.box('#fff',x+s*.9,y+1.3,cz+o,.07,.07,3,Math.PI/2,0,0);}
  const line=(x,z,w,d)=>solid.box('#f3ead6',x,Y(x,z)+.11,z,w,.03,d);line(cx,cz,.2,46);for(const s of [-1,1]){line(cx,cz+s*23,84,.2);line(cx+s*42,cz,.2,46);line(cx+s*32,cz,.2,24);for(const o of [-12,12])line(cx+s*37,cz+o,10,.2);}
  const ring=new T.RingGeometry(8.9,9.1,40);ring.rotateX(-Math.PI/2);solid.add(ring,'#f3ead6',K.M(cx,Y(cx,cz)+.12,cz));
  // 구령대는 소망관 쪽
  const py=Y(-14,-48);solid.box('#c9c3b5',-14,py+.7,-47,16,1.6,6);solid.box('#2c6fb3',-14,py+5.4,-47,18,.35,8);for(const sx of [-7.4,7.4])solid.cyl('#e9ece9',-14+sx,py+3.4,-45,.18,4.2,8);label('오늘도 힘찬 하루',-14,py+4.4,-51.1,Math.PI,12,1.7,{w:1024,h:146,bg:'#fff',fg:'#1f5fd0',size:96});
  // 만국기 깃대는 모두 길 밖에 세운다
  const flags=['#e2553d','#ffcf3f','#2f7fd1','#38a169','#ffffff','#f08bb0'];const tri=new T.CircleGeometry(.62,3,-Math.PI/2);for(const [ax,az,bx,bz] of [[-118,-196,-14,-128],[96,-192,-14,-128],[-118,-56,-14,-128],[92,-62,-14,-128]]){const ay=Y(ax,az)+9,byy=Y(bx,bz)+15;for(let i=1;i<34;i++){const t=i/34,x=ax+(bx-ax)*t,z=az+(bz-az)*t,yy=ay+(byy-ay)*t-Math.sin(t*Math.PI)*4;for(const r of [0,Math.PI])solid.add(tri,flags[i%6],K.M(x,yy-.4,z,Math.atan2(bz-az,-(bx-ax))*-1+r));}solid.cyl('#dfe3e4',ax,ay-4.6,az,.12,9.4,6);}solid.cyl('#dfe3e4',-14,Y(-14,-128)+7.5,-128,.16,15,8);}
 // 농구장
 {const x=166,z=-52,y=course.height(x,z);solid.box('#2f6fb0',x,y+.02,z,34,.12,18);solid.box('#ffffff',x,y+.1,z,.15,.03,18);for(const s of [-1,1]){solid.cyl('#d7dadb',x+s*16.5,y+1.7,z,.13,3.6,8);solid.box('#fff',x+s*15.4,y+3.6,z,.12,1.2,1.9);solid.add(new T.TorusGeometry(.32,.04,5,14),'#ee6b2d',K.M(x+s*14.9,y+3.2,z,0,1,1,1,Math.PI/2));}}
 /* 길 위의 문: 정문, 출발, 결승 */
 const {gateAt,board,truss}=stage(front,course,night),gd=course.path.find(p=>p.name==='정문').d+6;
 gateAt(gd,(g,e)=>{const b=new K.Bag();for(const s of [-1,1]){b.box('#9b4a37',s*(e+.8),2.9,0,2.2,6.2,2.2);for(let i=0;i<9;i++)b.box('#7f3a2b',s*(e+.8),.5+i*.62,0,2.26,.07,2.26);b.box('#eadcc2',s*(e+.8),6.15,0,2.7,.45,2.7);b.add(new T.SphereGeometry(.55,14,10),'#fff3cf',K.M(s*(e+.8),6.95,0));b.box('#b4634b',s*(e+6),1.1,0,8.4,2.4,.8);b.box('#eadcc2',s*(e+6),2.4,0,8.6,.25,1.1);for(let i=0;i<7;i++)b.box('#2f4c45',s*(e+3+i*1.05),3.1,0,.1,1.3,.1);}
  b.box('#1c3f73',0,7.6,0,e*2+3.6,1.9,.7);b.box('#ffb52e',0,6.55,0,e*2+3.6,.16,.8);g.add(b.mesh(paint));board(g,'서울관광고등학교',19,1.75,7.62,0,{w:1024,h:96,bg:'#1c3f73',size:80});});
 gateAt(course.start,(g,e)=>{truss(g,e,'#e2432f');board(g,title+'   START',22,2,7.5,0,{w:1024,h:96,bg:'#e2432f',size:80});});
 gateAt(course.finish,(g,e)=>{truss(g,e,'#ffb52e');board(g,'급식실 도착!  FINISH',22,2,7.5,0,{w:1024,h:96,bg:'#ffb52e',fg:'#5a2410',size:80});
  const col=['#ff6b5e','#ffd34d','#58b7e8','#7ccf7a','#f59ac0'],b=new K.Bag(),r=K.seeded(5);for(const s of [-1,1])for(let i=0;i<15;i++)b.add(new T.SphereGeometry(.55+r()*.25,12,9),col[i%5],K.M(s*(e+.2+(r()-.5)*1.8),1.5+i*.5,.9+(r()-.5)*1.2));g.add(b.mesh(K.paint({roughness:.25})));});
 const posts=front===scene?solid:new K.Bag();arrows(front,course,posts,arrow);if(posts!==solid)front.add(posts.mesh(paint));
 const time={value:0};
 add(solid.mesh(paint));
 /* 응원하는 학생: 모두 울타리 바깥. 셔츠 색만 바꿔 되풀이한다 */
 const people=[[],[]],tops=['#f7f7f2','#f7f7f2','#2f5fa8','#e2553d','#ffcf3f','#38a169','#f08bb0','#8a6fc0','#36c0c4'],rnd=K.seeded(77);
 const zones=[[course.start-60,course.start+46,1.15],[gd-14,gd+60,.7],...[[250,330,.5],[620,660,.4],[860,1230,.55],[1330,1390,.35],[1570,1700,.4]].map(([a,b,n])=>[a+shift,b+shift,n]),[course.finish-110,course.finish+60,1.35]];
 for(const [a,b,n] of zones)for(let d=a;d<b;d+=1/(n*quality.crowd+.001)){for(const s of [-1,1]){const dd=d+rnd()*.8,q=course.at(dd),row=rnd()<.35?1:0,o=s*(q.half+MARGIN+1+row*1.05+rnd()*.35),x=q.x-q.tz*o,z=q.z+q.tx*o;if(course.nearest(x,z).dist<q.half+MARGIN+.7||rnd()<.12||(Math.abs(dd-gd)<4)||Math.abs(dd-course.start)<2||Math.abs(dd-course.finish)<2)continue;people[rnd()<.6?0:1].push({x,z,y:course.height(x,z)-.02,s:.94+rnd()*.14,ry:Math.atan2(q.tz*s,-q.tx*s)+(rnd()-.5)*.5,color:tops[Math.floor(rnd()*tops.length)]});}}
 if(course.id==='school')for(const group of people)for(const p of group)if(Math.hypot(p.x-40,p.z-171)<55)p.sy=p.s*(1+.05*Math.sin(p.x*.71));
 cheer(front,people,time);
 /* 천막 */
 const tent=new K.Bag();for(const [x,z] of [[-1.9,-1.4],[1.9,-1.4],[-1.9,1.4],[1.9,1.4]])tent.cyl('#e8ebeb',x,1.2,z,.06,2.4,6);const roof=new T.ConeGeometry(2.9,1.2,4,1);roof.rotateY(Math.PI/4);roof.scale(1.08,1,.82);tent.add(roof,'#ffffff',K.M(0,2.95,0));tent.box('#f6f2ea',0,.75,.7,3,.08,.9);for(const x of [-1.3,1.3])tent.box('#b9bfc1',x,.37,.7,.08,.74,.7);
 const tents=[];for(const [d,s] of [[46,1],[60,-1],[70,1],[122,-1],...[925,1000,1095,1150,1370].map(d=>[d+shift,-1]),[course.finish-70,1],[course.finish-45,1],[course.finish+36,1]]){const q=course.at(d),o=s*(q.half+MARGIN+6.2),x=q.x-q.tz*o,z=q.z+q.tx*o;if(!world.clear(x,z,3)&&q.name!=='운동장')continue;tents.push({x,z,y:course.height(x,z),ry:Math.atan2(q.tz*s,-q.tx*s),s:1.25,color:['#ff6b57','#4a9be0','#ffd04a','#57b97b'][tents.length%4]});}
 K.scatter(scene,tent.geometry(),paint,tents);
 old.flush();
 return {update(dt){time.value+=dt;},steam:[-24,16].map(x=>new T.Vector3(by.dining.x+(x<0?-20:20),by.dining.y+by.dining.h+5.4,by.dining.z-4))};
}
root.RallySchool={build,stage,arrows,cheer,joy,wallTile};
})(globalThis);
