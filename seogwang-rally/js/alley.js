/* 2코스 풍경: 해 질 녘 골목 동네. 집, 가게, 시장 아케이드, 전봇대, 후문. 가게와 집은 모두 가상이다. */
(function(root){
'use strict';
const C=root.RallyCourse,{clamp,mix,smooth}=C;
const rng=s=>()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
// 구간마다 담장에서 집까지의 거리, 층수, 가게가 있을 확률, 지붕
const SOFT={'은천로':1,'시장 골목':1,'고갯길':1,'내리막 골목':1};/* 가게가 줄지은 길은 차양과 유리의 밝기 차이를 줄여 번쩍임을 낮춘다 */
const ZONES={
 '은천로':{back:4.4,floors:[3,4],shop:.9,gable:0,fence:'road',gap:.5},
 '시장 골목':{back:2.5,floors:[2,3],shop:1,gable:0,fence:'market',gap:.3},
 '빌라 골목':{back:1,floors:[3,4],shop:.14,gable:0,fence:'mural',gap:1},
 '고갯길':{back:1,floors:[1,2],shop:.12,gable:.65,fence:'mural',gap:1},
 '후문':{back:3.4,floors:[2,3],shop:.5,gable:.1,fence:'brick',gap:1.2},
 '내리막 골목':{back:1,floors:[2,3],shop:.2,gable:.3,fence:'mural',gap:1}};
const SHOPS=['서광분식','달빛슈퍼','무지개 문구','콩두 빵집','언덕 세탁소','골목 만화방','둥근달 방앗간','솔솔 커피','김이 모락 만두','꽃길 미용실','별별 오락실','햇살 과일','뚝딱 철물','포근 이불','노을 사진관','싱싱 채소'];
const corners=(h,grow=0)=>{const s=Math.sin(h.ry),c=Math.cos(h.ry),a=h.w/2+grow,b=h.dp/2+grow;return [[-a,-b],[a,-b],[a,b],[-a,b]].map(([x,z])=>[h.x+x*c+z*s,h.z-x*s+z*c]);};
function overlap(a,b,grow=.12){
 if(Math.hypot(a.x-b.x,a.z-b.z)>(a.w+a.dp+b.w+b.dp)/2)return false;const A=corners(a,grow),B=corners(b,grow);
 for(const ry of [a.ry,b.ry])for(const [ax,az] of [[Math.cos(ry),-Math.sin(ry)],[Math.sin(ry),Math.cos(ry)]]){const f=l=>l.map(p=>p[0]*ax+p[1]*az),p=f(A),q=f(B);if(Math.max(...p)<=Math.min(...q)||Math.max(...q)<=Math.min(...p))return false;}
 return true;
}
// 길과 가장 가까운 점까지 남는 거리
function room(course,h){let m=99;const P=corners(h);for(let i=0;i<4;i++)for(let k=0;k<4;k++){const t=k/4,a=P[i],b=P[(i+1)%4],q=course.nearest(mix(a[0],b[0],t),mix(a[1],b[1],t));m=Math.min(m,q.dist-course.at(q.d).half-course.margin);}return m;}
function plan(course){
 const r=rng(4021),homes=[],fixed=course.buildings.map(b=>({x:b.x,z:b.z,w:b.w+8,dp:b.d+22,ry:0}));let shop=0;
 for(const side of [1,-1])for(let d=0;d<course.lap;){
  const w=8+r()*4.5,dp=8.5+r()*2.5,q=course.at(d+w/2),Z=ZONES[q.name];if(!Z){d+=4;continue;}const o=side*(q.half+course.margin+Z.back+dp/2),x=q.x-q.tz*o,z=q.z+q.tx*o;
  const h={x,z,w,dp,ry:Math.atan2(q.tz*side,-q.tx*side),d:d+w/2,side,zone:q.name};
  // 학교 앞은 비워 교사와 후문이 보이게 한다
  const yard=side<0&&q.name==='후문'&&Math.abs(x-course.buildings[0].x)<course.buildings[0].w/2+8;
  if(yard||room(course,h)<Math.min(Z.back-.1,.85)||homes.some(k=>overlap(h,k))||fixed.some(k=>overlap(h,k))){d+=1.5;continue;}
  const f=Z.floors,isShop=r()<Z.shop;h.floors=f[0]+Math.floor(r()*(f[1]-f[0]+1));h.shop=isShop?shop++%SHOPS.length:-1;h.gable=h.floors<3&&r()<Z.gable;h.tone=Math.floor(r()*6);h.seed=Math.floor(r()*1e6);h.y=q.h;h.h=h.floors*2.9+(isShop?.5:0);homes.push(h);
  d+=w+Z.gap+(r()<.12?3.5:0);
 }
 return {homes};
}
// 시장과 벽화 담장
function fences(){
 const K=root.RallyKit,kinds=root.RallyWorld.fenceKinds();
 kinds.market={h:.85,th:.3,len:12,map:K.texture(K.canvas(512,64,g=>{for(let i=0;i<16;i++){g.fillStyle=i%2?'#d98a5c':'#c8452f';g.fillRect(i*32,0,32,64);}g.fillStyle='#ffc93f';g.fillRect(0,52,512,12);}))};
 kinds.mural={h:1.3,th:.26,len:26,map:K.texture(K.canvas(2048,128,g=>{const r=rng(31),bg=['#f3d9a8','#a9d0c8','#f0b9a4','#bcc6e6'];bg.forEach((c,i)=>{g.fillStyle=c;g.fillRect(i*512,0,512,128);});
  for(let i=0;i<34;i++){const x=20+r()*470,h=34+r()*44;g.strokeStyle='#4f7d4c';g.lineWidth=4;g.beginPath();g.moveTo(x,128);g.lineTo(x,128-h);g.stroke();g.fillStyle=['#e2553d','#ffffff','#f2a32b','#c86fa0'][i%4];for(let k=0;k<5;k++){g.beginPath();g.arc(x+Math.cos(k*1.257)*8,128-h+Math.sin(k*1.257)*8,6,0,7);g.fill();}g.fillStyle='#ffd84d';g.beginPath();g.arc(x,128-h,5,0,7);g.fill();}
  g.fillStyle='#3f7f8f';for(let i=0;i<9;i++){g.beginPath();g.arc(512+30+i*58,140,42,0,7);g.fill();}g.fillStyle='#fff';for(const [x,y] of [[600,40],[800,34],[930,52]])for(const [a,b,c] of [[-18,4,14],[0,-4,20],[20,4,14]]){g.beginPath();g.arc(x+a,y+b,c,0,7);g.fill();}
  g.fillStyle='#3a3340';for(const x of [1100,1220,1420]){g.beginPath();g.ellipse(x,98,30,24,0,0,7);g.fill();g.beginPath();g.arc(x+26,66,19,0,7);g.fill();for(const a of [14,34]){g.beginPath();g.moveTo(x+a-6,54);g.lineTo(x+a,36);g.lineTo(x+a+8,54);g.fill();}g.lineWidth=8;g.strokeStyle='#3a3340';g.beginPath();g.moveTo(x-26,100);g.quadraticCurveTo(x-62,90,x-46,56);g.stroke();}
  g.fillStyle='#fff';g.font=K.font(62);g.textAlign='center';g.textBaseline='middle';g.fillText('천천히 걸어요, 우리 골목',1792,58,470);g.fillStyle='rgba(60,40,40,.18)';for(let i=0;i<260;i++)g.fillRect(r()*2048,60+r()*68,2+r()*16,2);g.fillStyle='#8d7f76';g.fillRect(0,0,2048,9);}))};
 return kinds;
}
// 집과 가게가 함께 쓰는 재질, 70m 구역별 묶음
function pieces(scene,Q,night=0){
 const paint=root.RallyKit.paint();
 const T=root.THREE,K=root.RallyKit;
 /* 재질별 묶음을 구역으로 나눠 안 보이는 곳은 그리지 않는다 */
 const wallTex=(kind)=>K.surface(Q.tex,(u,v)=>{if(kind==='brick'){const R=16,row=Math.floor(v*R),x=u*8+(row%2)*.5,cx=Math.floor(x),fx=x-cx,fy=v*R-row,e=Math.min(fx*2,(1-fx)*2,fy,1-fy),id=K.noise((cx%8)*3.7+.5,row*2.3+.5,997,15);const g=e<.09?.86:.62+id*.3;return [g,g,g,e<.09?0:.6+id*.2];}const a=K.fbm(u,v,5,5,71),b=K.fbm(u,v,64,2,75),st=K.fbm(u*3%1,v*.4,8,3,77);const g=.80+a*.18-(st>.62?.08:0);return [g,g*.99,g*.97,b*.4];},kind==='brick'?.35:.14);
 const wallM={brick:K.std({...wallTex('brick'),vertexColors:true,roughness:.95}),plaster:K.std({...wallTex('plaster'),vertexColors:true,roughness:.95})};
 const signs=K.texture(K.canvas(1024,1024,g=>{const bg=['#c9372c','#1d4f91','#2f7a4d','#f3b72c','#5b3a8c','#e0702a','#1f2b3f','#d9578a'];SHOPS.forEach((t,i)=>{const x=i%2*512,y=(i>>1)*128,b=bg[(i*5+(i>>1))%8],light=b==='#f3b72c';g.fillStyle=b;g.fillRect(x,y,512,128);g.fillStyle=light?'#7a2c16':'#ffe9b8';g.fillRect(x+8,y+110,496,6);g.fillStyle=light?'#4a2412':'#fffaf0';g.font=K.font(78);g.textAlign='center';g.textBaseline='middle';g.fillText(t,x+256,y+60,470);});}),{repeat:false});
 // big: 그림자를 만드는 큰 것, paint: 작은 물건
 const M3={stain:root.RallyDetail.stainMat(),big:paint,brick:wallM.brick,plaster:wallM.plaster,paint,glass:K.std({color:'#4b5f78',roughness:.12,metalness:.4,envMapIntensity:2}),lit:K.std({vertexColors:true,color:'#5a4630',roughness:.5}),sign:K.std({map:signs,emissiveMap:signs,emissive:'#ffffff',emissiveIntensity:night?1.15:.75,roughness:.5})};
 // 켜진 창과 전구는 정점 색 그대로 빛난다
 M3.lit.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=vColor.rgb*${night?'1.5':'.55'};`);};
 // 가볍게 그릴 때(near<1)는 구역을 넓혀 그리기 명령을 줄이고, 보이는 거리를 당기고, 그림자를 만들지 않는다
 const near=Q.near||1,size=near<1?110:70,cells=new Map(),bag=(m,x,z)=>{const k=m+'|'+Math.floor(x/size)+','+Math.floor(z/size);if(!cells.has(k))cells.set(k,new K.Bag());return cells.get(k);};
 const shown=[];
 // 멀리 있는 작은 물건은 거의 안 보이므로 그리지 않는다
 return {bag,cull(cam,reach=1){for(const [x,c,R,far] of shown)x.visible=Math.hypot(c.x-cam.x,c.z-cam.z)<R+far*reach;},flush(){
 for(const [k,g] of cells){const m=k.split('|')[0],x=g.mesh(M3[m],{cast:near===1&&(m==='brick'||m==='plaster'||m==='big')});scene.add(x);x.geometry.computeBoundingSphere();const s=x.geometry.boundingSphere;
 if((m==='brick'||m==='plaster')&&((Math.floor(s.center.x/18)+Math.floor(s.center.z/18))&1)){
  const u=x.geometry.attributes.uv;
  for(let i=0;i<u.count;i++)u.setX(i,u.getX(i)+.25);
 }
 shown.push([x,s.center,s.radius,({paint:190,stain:130,glass:190,sign:320,lit:520}[m]||650)*near]);if(near<1)x.matrixAutoUpdate=false;}
 }};
}
function houses({homes,bag,Q,person,pick,lit=.36}){
 const T=root.THREE,K=root.RallyKit;
 const plane=new T.PlaneGeometry(1,1),tank=new T.CylinderGeometry(.62,.62,1.25,10),L=new T.Matrix4();
 const TONES=[['brick','#b8563f'],['brick','#9a4a3a'],['plaster','#ead9b8'],['brick','#d8b184'],['plaster','#d7dcd8'],['plaster','#e6bfa6']],WARM=['#ffc873','#ffdca0','#ffb35c','#fff0cf'];
 for(const h of homes){
  const r=rng(h.seed+7),H=K.M(h.x,h.y,h.z,h.ry),put=(m,geo,color,mat)=>bag(m,h.x,h.z).add(geo,color,L.multiplyMatrices(H,mat).clone()),box=(color,x,y,z,w,hh,d,ry=0,rx=0,rz=0,m='paint')=>put(m,K.BOX,color,K.M(x,y,z,ry,w,hh,d,rx,rz));
  const [wm,wall]=TONES[h.zone==='고갯길'&&h.gable?[2,4,5][h.tone%3]:h.tone],tone=SOFT[h.zone]?'#'+new T.Color(wall).lerp(new T.Color('#c4936f'),h.zone==='시장 골목'?.5:.28).getHexString():wall,w=h.w,D=h.dp,F=D/2,top=h.h,fh=2.9,base=h.shop>=0?.5:0;
  // 벽 네 면. 비탈에 묻히도록 아래로 더 내린다
  for(const [len,x,z,ry] of [[w,0,F,0],[w,0,-F,Math.PI],[D,w/2,0,Math.PI/2],[D,-w/2,0,-Math.PI/2]]){const g=plane.clone(),U=g.attributes.uv,k=wm==='brick'?2.2:5;for(let i=0;i<4;i++)U.setXY(i,U.getX(i)*len/k,U.getY(i)*(top+4)/k);put(wm,g,tone,K.M(x,top/2-2,z,ry,len,top+4,1));}
  const age=K.seeded(h.seed+41),stain=(k,x,y,z,ry,w,hh)=>put('stain',root.RallyDetail.patch(k,Math.floor(age()*4),age()<.5),'#fff',K.M(x+Math.sin(ry)*.03,y-hh/2,z+Math.cos(ry)*.03,ry,w,hh,1));
  const win=(x,y,z,ry,ww,hh)=>{if(age()<.66)stain(0,x,y-hh/2-.12,z,ry,ww+.2,.7+age()*.75);const s=Math.sin(ry),c=Math.cos(ry),at=(a,b,o)=>[x+a*c+o*s,y+b,z-a*s+o*c],on=r()<lit,f=(m,color,a,b,o,pw,ph)=>{const p=at(a,b,o);put(m,plane,color,K.M(p[0],p[1],p[2],ry,pw,ph,1));};
   const p=at(0,0,.02);box(SOFT[h.zone]?'#c4ad93':'#efece3',p[0],p[1],p[2],ww+.16,hh+.16,.1,ry);if(on)f('lit',pick(WARM),0,0,.08,ww,hh);else f('glass','#fff',0,0,.08,ww,hh);f('paint',SOFT[h.zone]?'#c4ad93':'#efece3',0,0,.09,.07,hh);if(Q.detail>.5){const q=at(0,-hh/2-.1,.1);box('#cfc8ba',q[0],q[1],q[2],ww+.3,.08,.26,ry);}};
  const n=Math.max(2,Math.round(w/3.3)),step=w/n;
  for(let f=0;f<h.floors;f++){const y=base+f*fh+1.55;
   if(f===0){if(h.shop>=0){ // 가게: 환한 유리문, 간판, 줄무늬 차양
     box('#4a4038',0,1.35,F+.03,w*.9,2.7,.12);put('lit',plane,pick(SOFT[h.zone]?['#e6bd80','#e8c794','#e2b070']:['#ffe2ae','#fff1d4','#ffd08a']),K.M(0,1.3,F+.1,0,w*.84,2.3,1));for(let i=1;i<n*2;i++)box(SOFT[h.zone]?'#8a6c4e':'#4a4038',-w*.42+i*w*.84/(n*2),1.3,F+.12,.08,2.3,.06);
     for(let i=0;i<n;i++)box(pick(['#a86f43','#c98a4e','#7d8f5a']),-w*.36+i*w*.72/Math.max(1,n-1),.5,F+.16,.9,.9,.1);
     const g=plane.clone(),U=g.attributes.uv,cx=h.shop%2/2,cy=1-(h.shop>>1)/8;for(let i=0;i<4;i++)U.setXY(i,cx+U.getX(i)*.5,cy-.125+U.getY(i)*.125);const sw=Math.min(w*.92,5.6);box('#2b2a30',0,3.12,F+.2,sw+.16,sw/4.4+.12,.34);put('sign',g,'#fff',K.M(0,3.12,F+.39,0,sw,sw/4.4,1));
     const a=pick(['#d8432f','#2f7a4d','#1d5fa8','#e08a2c']),m=Math.round(w*.9/.7);for(let i=0;i<m;i++)box(i%2?(SOFT[h.zone]?'#d9b48c':'#f7efe0'):a,-w*.45+(i+.5)*w*.9/m,2.38,F+.62,w*.9/m,.06,1.2,0,.32,0,'big');
    }else{box('#5b4a40',-w*.22,1.1,F+.05,1.2,2.2,.12);box('#8d9a96',-w*.22,1.1,F+.1,.95,2,.08);box('#cfc8ba',-w*.22,2.4,F+.5,1.9,.12,1);win(w*.22,1.6,F,0,1.7,1.2);}}
   else for(let i=0;i<n;i++){const x=-w/2+(i+.5)*step;win(x,y,F,0,Math.min(1.9,step*.62),1.35);if(r()<.2){box('#e6e7e4',x+step*.36,y-.75,F+.26,.8,.62,.4);stain(1,x+step*.36,y-1.05,F,0,.75,1+age()*.8);}}
   if(f&&r()<.42&&!h.gable){const bw=w*.44,bx=(r()<.5?-1:1)*w*.24;box('#c9c1b3',bx,y-1.18,F+.5,bw,.14,1,0,0,0,'big');for(let i=0;i<=5;i++)box('#7d8488',bx-bw/2+i*bw/5,y-.72,F+.97,.05,.85,.05);box('#7d8488',bx,y-.3,F+.97,bw,.07,.07);stain(1,bx,y-1.12,F+1,0,bw*.95,.16);stain(1,bx,y-1.26,F,0,bw*.9,.8+age()*.7);if(r()<.6)for(let i=0;i<3;i++)box(pick(['#4f8a4a','#6fa053','#c95f6f']),bx-bw*.3+i*bw*.3,y-.9,F+.7,.34,.42,.3);}
   if(f||h.shop<0)for(const s of [-1,1])win(s*w/2,y,-F*.05,s*Math.PI/2,1.4,1.1);
   if(f&&Q.detail>.5)box(wm==='brick'?(SOFT[h.zone]?'#b08a72':'#d9cdb9'):'#b9aa98',0,base+f*fh+.05,F+.03,w+.06,.16,.12);
  }
  // 가스관
  if(r()<.55){const x=(r()<.5?-1:1)*(w/2-.3);put('paint',new T.CylinderGeometry(.05,.05,top-.6,5,1,true),'#e2b84a',K.M(x,top/2,F+.1));for(let i=1;i<h.floors+1;i++)stain(1,x,i*fh-.6,F,0,.34,.8+age()*.6);}
  if(h.gable){const c=pick(['#8f4a3a','#4e6373','#6d6f72','#3f7470']),rise=1.7,sl=Math.hypot(F+.5,rise),a=Math.atan2(rise,F+.5);for(const s of [-1,1])box(c,0,top+rise/2-.05,s*(F+.5)/2,w+.7,.16,sl,0,s*a,0,'big');
   const tri=new T.BufferGeometry();tri.setAttribute('position',new T.Float32BufferAttribute([0,0,F,0,0,-F,0,rise,0],3));tri.setAttribute('normal',new T.Float32BufferAttribute([1,0,0,1,0,0,1,0,0],3));tri.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,1,1],2));for(const s of [-1,1])put(wm,tri,tone,K.M(s*w/2,top-.08,0,s>0?0:Math.PI));if(r()<.5)box('#a9553f',w*.25,top+1.5,-F*.3,.6,1.5,.6);}
  else{ // 초록 방수 옥상
   box(pick(['#5f9a78','#6aa584','#7d9b86','#8c8f8c']),0,top+.02,0,w,.1,D);for(const [x,z,a,b] of [[0,F,w+.2,.2],[0,-F,w+.2,.2],[w/2,0,.2,D],[-w/2,0,.2,D]])box(wm==='brick'?'#d9cdb9':tone,x,top+.4,z,a,.85,b,0,0,0,'big');
   const k=r();if(k<.5){put('big',tank,pick(['#e6b530','#2f78b7','#3f8fc4']),K.M(-w*.27,top+1.5,-F*.35));stain(1,-w*.27,top+.84,-F*.35+.55,0,1,.7);box('#8a8f92',-w*.27,top+.5,-F*.35,1.1,.8,1.1);}
   if(k>.28&&k<.75){box(tone,w*.2,top+1.35,-F*.35,w*.38,2.6,D*.36,0,0,0,'big');box('#5f9a78',w*.2,top+2.7,-F*.35,w*.42,.12,D*.41);put('lit',plane,pick(WARM),K.M(w*.2,top+1.5,-F*.35+D*.181,0,1.2,.9,1));}
   if(k>.6){for(const s of [-1,1])put('paint',new T.CylinderGeometry(.04,.04,1.9,5),'#9aa0a2',K.M(s*w*.34,top+1,F*.45));box('#e9ecec',0,top+1.9,F*.45,w*.68,.02,.02);for(let i=0;i<6;i++)if(r()<.85)box(pick(['#f6f4ee','#e98a76','#7fa9d6','#f3d27a','#f6f4ee']),-w*.27+i*w*.11,top+1.5,F*.45,.62,.55+r()*.25,.02);}
   if(h.floors<3&&r()<.45*Q.crowd+.1)for(let i=0;i<3;i++){const a=-w*.28+i*w*.27,s=Math.sin(h.ry),c=Math.cos(h.ry),z=F-.55;person(h.x+a*c+z*s,h.y+top+.05,h.z-a*s+z*c,h.ry);}
  }
 }
}
function poles({course,homes,bag,rnd,wires,wire,from,to,skip}){
 const T=root.THREE,K=root.RallyKit,M=course.margin,E=q=>q.half+M,V=(x,y,z)=>new T.Vector3(x,y,z),side=(q,o,y)=>V(q.x-q.tz*o,q.h+y,q.z+q.tx*o);
 const pools=[],poles=[];let n=0;for(let d=from;d<to;d+=27,n++){const q=course.at(d);if(skip(d))continue;const s=n%2?1:-1,p=side(q,s*(E(q)+.5),0),B=bag('paint',p.x,p.z),ry=Math.atan2(q.tx,q.tz);
  bag('big',p.x,p.z).cyl('#9b9791',p.x,p.y+4.2,p.z,.17,9,8,.12);B.cyl('#5f5a50',p.x,p.y+.22,p.z,.188,.46,8,.18);for(const [y,w,l] of [[7.02,.05,.55],[7.66,.045,.42],[5.55,.04,.5]])B.box('#6e4c38',p.x+q.tz*s*.135,p.y+y,p.z-q.tx*s*.135,.02,l,w,ry);for(const y of [8,7.35])B.box('#6e6a66',p.x,p.y+y,p.z,1.7,.12,.12,ry);if(n%3===0)B.cyl('#8c9396',p.x-q.tz*s*-.1,p.y+6.5,p.z+q.tx*s*-.1,.3,.95,9);for(let k=0;k<3;k++)B.box(k%2?'#d8d2c4':'#e0b83f',p.x,p.y+1+k*.42,p.z,.37,.2,.37,ry);
  const L1=side(q,s*(E(q)-1.3),5.9),mid=side(q,s*(E(q)-.4),5.95);B.box('#6e7478',mid.x,mid.y,mid.z,1.9,.08,.08,ry);B.box('#50565a',L1.x,L1.y+.02,L1.z,.7,.14,.34,ry);bag('lit',L1.x,L1.z).box('#ffcf8c',L1.x,L1.y-.08,L1.z,.56,.06,.26,ry);pools.push({x:L1.x,z:L1.z,y:q.h+.17,ry,rx:-Math.atan(q.slope)});poles.push({d,p,s,q});}
 poles.forEach((a,i)=>{const b=poles[(i+1)%poles.length];if(b.d>a.d&&b.d-a.d<40)for(const [k,y] of [[-.75,8.1],[0,8.1],[.75,8.1],[-.4,7.4]])wire(V(a.p.x-a.q.tz*k,a.p.y+y,a.p.z+a.q.tx*k),V(b.p.x-b.q.tz*k,b.p.y+y,b.p.z+b.q.tx*k),.6+(k+1)*.15);
  for(const h of homes)if(Math.hypot(h.x-a.p.x,h.z-a.p.z)<17&&rnd()<.6)wire(V(a.p.x,a.p.y+7.4,a.p.z),V(h.x+Math.sin(h.ry)*h.dp/2,h.y+h.h-.3,h.z+Math.cos(h.ry)*h.dp/2),.5,5);});
 return pools;
}
function wiring(scene,wires,color='#2b2631'){
 const T=root.THREE;
 const wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute(wires,3));scene.add(new T.LineSegments(wg,new T.LineBasicMaterial({color})));
}
// 가로등 불빛이 길에 떨어진 자국
function glowPools(scene,pools,size=9,color='#ffffff'){
 const T=root.THREE,K=root.RallyKit;
 const glow=K.texture(K.canvas(64,64,g=>{const a=g.createRadialGradient(32,32,2,32,32,32);a.addColorStop(0,'rgba(255,190,110,.55)');a.addColorStop(1,'rgba(255,170,90,0)');g.fillStyle=a;g.fillRect(0,0,64,64);}),{repeat:false}),pg=new T.PlaneGeometry(size,size);pg.rotateX(-Math.PI/2);const pb=new K.Bag();for(const p of pools)pb.add(pg,'#fff',K.M(p.x,p.y,p.z,p.ry,1,1,1,p.rx));const pm=new T.Mesh(pb.geometry(),new T.MeshBasicMaterial({map:glow,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}));pm.renderOrder=1;scene.add(pm);
 return pm;
}
function build(scene,course,Q){
 const T=root.THREE,K=root.RallyKit,W=root.RallyWorld,S=root.RallySchool,look=W.DUSK,M=course.margin,rnd=rng(88),pick=a=>a[Math.floor(rnd()*a.length)];
 const tex=W.textures(Q.tex),sky=W.sky(scene,look),{sun,hemi,follow}=W.lights(scene,Q,look),{homes}=plan(course);
 const paint=K.paint(),V=(x,y,z)=>new T.Vector3(x,y,z),track=course.track,lap=course.lap;
 /* 땅: 길 가까이는 시멘트빛, 멀어지면 풀빛 언덕 */
 const X0=-640,X1=700,Z0=-700,Z1=620,st=Q.cell*1.1,nx=Math.round((X1-X0)/st),nz=Math.round((Z1-Z0)/st),pos=[],uv=[],col=[],idx=[],near=new T.Color(),wild=new T.Color();
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=X0+i*st,z=Z0+j*st,q=course.nearest(x,z),e=q.dist-course.at(q.d).half-M;let h=course.height(x,z,q);if(e<7)h-=.55;pos.push(x,h,z);uv.push(x/8,z/8);
  const n=K.noise(x*.03+50,z*.03+50,4096,2);near.setRGB(.86+n*.2,.80+n*.18,.74+n*.14);wild.setRGB(.42+n*.2,.56+n*.2,.24+n*.08);near.lerp(wild,clamp(smooth((e-26)/90)*.75+smooth((-z-190)/60),0,1));col.push(near.r,near.g,near.b);if(i&&j){const k=j*(nx+1)+i;idx.push(k-nx-2,k-1,k-nx-1,k-nx-1,k-1,k);}}
 const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(pos,3));tg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));tg.setAttribute('color',new T.Float32BufferAttribute(col,3));tg.setIndex(idx);tg.computeVertexNormals();
 const land=new T.Mesh(tg,K.std({...tex.cement,vertexColors:true,roughness:1}));land.receiveShadow=true;scene.add(land);
 /* 길과 보도 */
 const mats={};for(const k of ['road','brick','cement'])mats[k]=K.std({...tex[k],roughness:k==='road'?.72:.92,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const add=(g,m,cast=false)=>{const x=new T.Mesh(g,m);x.receiveShadow=true;x.castShadow=cast;scene.add(x);return x;},E=q=>q.half+M;
 const walk=K.std({...tex.cement,color:'#d9cfc2',roughness:.95});
 add(W.ribbon(course,[q=>[-(E(q)+6),-1.4],q=>[-(E(q)+5.6),-.02],q=>[-(q.half+.1),.02],q=>[0,-.1],q=>[q.half+.1,.02],q=>[E(q)+5.6,-.02],q=>[E(q)+6,-1.4]],.1,(o,d)=>[o/6,d/6]),walk);
 const cols=[-1,-.6,-.25,.25,.6,1].map(f=>q=>[f*q.half,(1-Math.abs(f))*.05]),full=W.ribbon(course,cols,.09,(o,d)=>[o/7,d/7]),ix=full.index.array,per=(cols.length-1)*6,strip={road:[],brick:[],cement:[]};
 for(let i=1;i<track.length;i++)strip[track[i].surface].push(...ix.slice((i-1)*per,i*per));
 for(const s in strip){const g=full.clone();g.setIndex(strip[s]);if(s==='brick'){const U=g.attributes.uv.clone();for(let i=0;i<U.array.length;i++)U.array[i]*=2.8;g.setAttribute('uv',U);}W.wear(g,mats[s],course);add(g,mats[s]);}
 // 경계석과 배수로
 for(const s of [-1,1]){
  const g=W.ribbon(course,(s<0?[1,0]:[0,1]).map(k=>q=>[s*(q.half-.12+k*.24),.07]),.09,(o,d)=>[o,d/2]);
  const color=new Float32Array(g.attributes.position.count*3).fill(1);
  for(let j=s<0?0:3;j<color.length;j+=6)color.fill(.90,j,j+3);
  g.setAttribute('color',new T.BufferAttribute(color,3));
  add(g,K.std({color:'#d4cfc5',vertexColors:true,roughness:.9,polygonOffset:true,polygonOffsetFactor:-2}));
 }
 const mark=new K.Bag(),quad=(d,o,wd,ln,color)=>{const q=course.at(d);mark.box(color,q.x-q.tz*o,q.h+.14,q.z+q.tx*o,wd,.02,ln,Math.atan2(q.tx,q.tz),-Math.atan(q.slope));};
 for(let d=0;d<lap;d+=2){const q=course.at(d);if(q.name==='은천로'&&d%10<4&&Math.abs(d-course.start)>5)quad(d,0,.16,2.02,'#e8c46a');}
 for(let i=0;i<16;i++)for(const k of [0,1])quad(course.start+k,-7.5+i,1,1,(i+k)%2?'#1b1b1f':'#f6f6f2');
 for(const at of [course.start+52,lap-30])for(let i=-6;i<=6;i++)quad(at,i*1.1,.6,3.2,'#ece9e0'); // 건널목
 add(mark.geometry(),K.paint({roughness:.8,polygonOffset:true,polygonOffsetFactor:-3}));
 /* 담장 */
 const kinds=fences();
 W.fence(scene,course,kinds,q=>ZONES[q.name].fence);
 const {bag,flush}=pieces(scene,Q);
 const people=[[],[]],tops=['#f7f7f2','#2f5fa8','#e2553d','#ffcf3f','#38a169','#f08bb0','#8a6fc0','#36c0c4'],person=(x,y,z,ry)=>people[rnd()<.6?0:1].push({x,y,z,ry:ry+(rnd()-.5)*.6,s:.94+rnd()*.14,color:pick(tops)});
 houses({homes,bag,Q,person,pick});
 /* 시장 아케이드 */
 const mk=track.filter(q=>q.name==='시장 골목'),m0=mk[0].d+18,m1=mk.at(-1).d-14,inMarket=d=>d>m0-3&&d<m1+3,arcTex=K.texture(K.canvas(128,128,g=>{/* 살과 띠의 밝기 차이를 줄이고 사이를 넓혀, 빨리 지날 때 번쩍이지 않게 한다 */g.fillStyle='rgba(232,240,236,.36)';g.fillRect(0,0,128,128);g.fillStyle='rgba(244,240,230,.55)';g.fillRect(0,0,4,128);}));
 {const part={track:track.filter(q=>q.d>=m0&&q.d<=m1)},N=8,arc=Array.from({length:N+1},(_,i)=>{const a=Math.PI*(1-i/N);return q=>[Math.cos(a)*(E(q)+.55),5.1+Math.sin(a)*2.5];}),g=W.ribbon(part,arc,.1,(o,d)=>[o/2.4,d/8]);const m=new T.Mesh(g,new T.MeshStandardMaterial({map:arcTex,transparent:true,side:T.DoubleSide,roughness:.4,depthWrite:false,emissive:'#ffdcae',emissiveIntensity:.1}));m.renderOrder=2;scene.add(m);
  for(let d=m0;d<=m1;d+=16){const q=course.at(d),e=E(q)+.55,g=new T.TorusGeometry(1,.016,5,18,Math.PI);bag('big',q.x,q.z).add(g,'#a08672',K.M(q.x,q.h+5.2,q.z,Math.atan2(q.tx,q.tz),e,2.5,e));for(const s of [-1,1])bag('paint',q.x,q.z).cyl('#8d7464',q.x-q.tz*e*s,q.h+2.4,q.z+q.tx*e*s,.11,5.8,7);}}
 // 전구 줄
 const bulb=new T.OctahedronGeometry(.11,0),string=(x0,y0,z0,x1,y1,z1,n,sag)=>{for(let i=0;i<=n;i++){const t=i/n;bag('lit',x0,z0).add(bulb,['#ffd489','#ffb65a','#fff0cc'][i%3],K.M(mix(x0,x1,t),mix(y0,y1,t)-Math.sin(t*Math.PI)*sag-.12,mix(z0,z1,t)));}};
 const wires=[],wire=(a,b,sag,n=7)=>{let p=a;for(let i=1;i<=n;i++){const t=i/n,q=V(mix(a.x,b.x,t),mix(a.y,b.y,t)-Math.sin(t*Math.PI)*sag,mix(a.z,b.z,t));wires.push(p.x,p.y,p.z,q.x,q.y,q.z);p=q;}},side=(q,o,y)=>V(q.x-q.tz*o,q.h+y,q.z+q.tx*o);
 for(let d=m0+.3;d<m1;d+=16){const q=course.at(d),e=E(q),a=side(q,-e,5),b=side(q,e,5);wire(a,b,.7);string(a.x,a.y,a.z,b.x,b.y,b.z,9,.7);}
 for(let d=lap*.39;d<lap;d+=34){const q=course.at(d);if(q.name==='은천로')continue;const e=E(q)+.6,a=side(q,-e,5.6),b=side(q,e,5.6);wire(a,b,.8);string(a.x,a.y,a.z,b.x,b.y,b.z,12,.8);}
 // 시장 가판
 const fruit=new T.IcosahedronGeometry(.13,0);for(let d=m0;d<m1;d+=5.2)for(const s of [-1,1]){const q=course.at(d+rnd()*2),o=s*(E(q)+1.35),p=side(q,o,0),B=bag('paint',p.x,p.z),ry=Math.atan2(q.tx,q.tz);B.box('#a9794c',p.x,p.y+.62,p.z,.9,.14,1.9,ry,0,s*.14);B.box('#8a6340',p.x,p.y+.3,p.z,.8,.6,1.8,ry);if(Q.detail>.5)for(const k of [-.6,0,.6]){const c=pick(['#e2452f','#f2a32b','#ffd23d','#7fae3c','#c7476f']);for(let i=0;i<7;i++){const a=(i%3-1)*.24,b=k+((i/3|0)-1)*.16;B.add(fruit,c,K.M(p.x-q.tz*a+q.tx*b,p.y+.82+(i%2)*.08,p.z+q.tx*a+q.tz*b));}}}
 /* 전봇대, 전선, 가로등 */
 const pools=poles({course,homes,bag,rnd,wires,wire,from:12,to:lap-8,skip:d=>inMarket(d)||Math.abs(d-course.start)<6});
 wiring(scene,wires);glowPools(scene,pools);
 /* 고양이와 볼록거울 */
 const cat=(x,y,z,ry,c)=>{const at=(f,u)=>[x+Math.sin(ry)*f,y+u,z+Math.cos(ry)*f],B=bag('paint',x,z);let p=at(0,.2);B.add(new T.SphereGeometry(.17,7,5),c,K.M(...p,ry,1,1.1,1.5));p=at(.24,.42);B.add(new T.SphereGeometry(.12,7,5),c,K.M(...p));for(const s of [-1,1])B.add(new T.ConeGeometry(.05,.11,4),c,K.M(p[0]+Math.cos(ry)*.07*s,p[1]+.12,p[2]-Math.sin(ry)*.07*s));p=at(-.3,.34);B.cyl(c,...p,.03,.42,5,.03,-.5,0,ry);};
 for(let i=0;i<14;i++){const q=course.at(lap*(.4+rnd()*.58));if(q.name==='은천로')continue;const s=rnd()<.5?-1:1,p=side(q,s*(E(q)+.13),ZONES[q.name].fence==='mural'?1.3:1.05);cat(p.x,p.y,p.z,rnd()*6,pick(['#d98b45','#3a3436','#efe9de','#8b8580']));}
 let last=-60;for(const q of track){if(Math.abs(q.curve)<.03||q.d-last<45||ZONES[q.name].back>2)continue;last=q.d;const s=q.curve>0?-1:1,p=side(q,s*(E(q)+.45),0),B=bag('paint',p.x,p.z),ry=Math.atan2(q.tz*s,-q.tx*s);B.cyl('#e8772e',p.x,p.y+1.5,p.z,.06,3.4,6);B.add(new T.SphereGeometry(.62,14,6,0,K.TAU,0,.9),'#e8772e',K.M(p.x,p.y+3,p.z,ry,1,1,1,Math.PI/2));bag('glass',p.x,p.z).add(new T.SphereGeometry(.56,14,6,0,K.TAU,0,.9),'#fff',K.M(p.x+Math.sin(ry)*.08,p.y+3,p.z+Math.cos(ry)*.08,ry,1,1,1,Math.PI/2));}
 /* 학교 후문 */
 const b=course.buildings[0],red=S.wallTile({wall:'#a4513e',band:'#d9c9b0',brick:true,seed:8}),solid=new K.Bag();red.envMapIntensity=1.2;
 for(const [len,dx,dz,ry] of [[b.w,0,b.d/2,0],[b.w,0,-b.d/2,Math.PI],[b.d,b.w/2,0,Math.PI/2],[b.d,-b.w/2,0,-Math.PI/2]]){const g=new T.PlaneGeometry(len,b.h),U=g.attributes.uv;for(let i=0;i<4;i++)U.setXY(i,U.getX(i)*Math.max(1,Math.round(len/7.6))/2,U.getY(i)*4);const m=add(g,red,true);m.position.set(b.x+dx,b.y+b.h/2,b.z+dz);m.rotation.y=ry;}
 solid.box('#a9a59b',b.x,b.y-3.6,b.z,b.w+1.6,8,b.d+1.6);solid.box('#e0d3bb',b.x,b.y+b.h+.5,b.z,b.w+.8,1.2,b.d+.8);solid.box('#5f8b72',b.x,b.y+b.h+1.12,b.z,b.w-.6,.1,b.d-.6);for(let i=0;i<=6;i++)solid.box('#8c4233',b.x-b.w/2+i*b.w/6,b.y+b.h/2,b.z+b.d/2+.16,.8,b.h,.46);
 const label=(t,x,y,z,ry,w,h,o)=>{const m=add(new T.PlaneGeometry(w,h),K.std({map:K.sign(t,o),roughness:.6}));m.position.set(x,y,z);m.rotation.y=ry;};
 label('서울관광고등학교',b.x-18,b.y+b.h-1.8,b.z+b.d/2+1.1,0,26,3.3,{w:1024,h:130,bg:'#e0d3bb',fg:'#7a2f22',size:100});
 {const q=course.at(track.filter(p=>p.name==='후문')[Math.floor(track.filter(p=>p.name==='후문').length*.36)].d),ry=Math.atan2(-q.tz,q.tx),e=-(E(q)+1.5);for(const k of [-4.4,4.4]){const x=q.x-q.tz*e+q.tx*k,z=q.z+q.tx*e+q.tz*k;solid.box('#9b4a37',x,q.h+2.1,z,1.5,4.4,1.5,ry);solid.box('#eadcc2',x,q.h+4.4,z,1.9,.35,1.9,ry);bag('lit',x,z).add(new T.SphereGeometry(.4,10,8),'#ffdf9e',K.M(x,q.h+4.95,z));}
  const p=side(q,e,5.6);solid.box('#1c3f73',p.x,p.y,p.z,10.6,1.5,.5,ry);label('서울관광고 후문',p.x+Math.sin(ry)*.28,p.y,p.z+Math.cos(ry)*.28,ry,9.6,1.35,{w:1024,h:144,bg:'#1c3f73',size:104});for(let i=-7;i<=7;i++){const x=p.x+q.tx*i*.52,z=p.z+q.tz*i*.52;solid.box('#2f4c45',x,q.h+1.5,z,.08,2.6,.08,ry);}}
 /* 출발선, 시장 문, 굽은 길 표시 */
 const {gateAt,board,truss}=S.stage(scene,course);
 gateAt(course.start,(g,e)=>{truss(g,e,'#e2432f');board(g,'골목 랠리   START · FINISH',15,1.8,7.5,0,{w:1024,h:123,bg:'#e2432f',size:80});});
 gateAt(m0-6,(g,e)=>{const B=new K.Bag();for(const s of [-1,1]){B.box('#b23a2a',s*(e+.1),2.9,0,.8,6.2,.8);B.box('#f3c64a',s*(e+.1),6.1,0,1.1,.3,1.1);}B.box('#7d251b',0,6.7,0,e*2+2,1.8,.6);B.box('#f3c64a',0,7.7,0,e*2+2.4,.2,.9);g.add(B.mesh(paint));board(g,'서 광 시 장',11,1.5,6.7,0,{w:1024,h:140,bg:'#7d251b',fg:'#ffe6a6',size:104});});
 S.arrows(scene,course,solid,{min:.021,out:.35,every:8});
 scene.add(solid.mesh(paint));
 /* 응원: 담장 뒤와 옥상 */
 const crowdZone=(a,z,n,only)=>{for(let d=a;d<z;d+=1/(n*Q.crowd))for(const s of only?[only]:[-1,1]){const q=course.at((d+rnd()+lap)%lap),o=s*(E(q)+.8+rnd()*1.3),p=side(q,o,0);if(rnd()<.15||ZONES[q.name].back<3)continue;person(p.x,q.h+.06,p.z,Math.atan2(q.tz*s,-q.tx*s));}};
 crowdZone(20,course.start+75,1,0);crowdZone(course.start+110,course.start+190,.35,0);const gateD=track.filter(p=>p.name==='후문');crowdZone(gateD[0].d+8,gateD.at(-1).d-20,.7,-1);
 const time={value:0};S.cheer(scene,people,time);
 /* 나무와 뒤쪽 동네 */
 const F=W.flora(Q),blossom=[],green=[],pine=[],pinks=['#ffc9b8','#ffb9ae','#ffd6c4'],greens=['#8f9f4e','#a7a552','#7a8c48'],taken=homes.map(h=>[h.x,h.z,Math.hypot(h.w,h.dp)*.42]);taken.push([b.x-30,b.z,24],[b.x,b.z,24],[b.x+30,b.z,24]);
 const free=(x,z,r)=>{const q=course.nearest(x,z);return q.dist>course.at(q.d).half+M+r&&!taken.some(t=>Math.hypot(t[0]-x,t[1]-z)<t[2]+r);},tree=(list,x,z,s,c)=>list.push({x,z,y:course.height(x,z)-.15,s,ry:rnd()*6,color:c,far:course.nearest(x,z).dist>50});
 for(let d=6;d<lap;d+=15)for(const s of [-1,1]){const q=course.at(d);if(ZONES[q.name].back<3||Math.abs(d-course.start)<9)continue;const p=side(q,s*(E(q)+2.7),0);tree(q.name==='후문'||rnd()<.6?blossom:green,p.x,p.z,.72+rnd()*.22,pick(q.name==='후문'?pinks:greens.concat(pinks)));}
 const towns=[[],[],[],[]],apts=[];
 for(let i=0;i<2400*Math.max(.6,Q.detail);i++){const x=-520+rnd()*1080,z=-190+rnd()*640,s=8+rnd()*6;if(!free(x,z,s*.72))continue;taken.push([x,z,s*.7]);towns[i%4].push({x,z,y:course.height(x,z)-2,sx:s*(1+rnd()*.3),sy:9+rnd()*6,sz:s,ry:Math.round(rnd()*3)*1.571+(rnd()-.5)*.2,color:pick(['#ffffff','#ffeeda','#f1ecff'])});}
 for(let i=0;i<120;i++){const x=rnd()<.5?300+rnd()*300:-280-rnd()*300,z=-60+rnd()*560;if(!free(x,z,20))continue;taken.push([x,z,20]);apts.push({x,z,y:course.height(x,z)-3,sx:34,sy:40+rnd()*22,sz:12,ry:.25+Math.round(rnd()*2)*.5,color:'#ffffff'});}
 W.town(scene,towns,apts,{lit:.22,cast:false});
 for(let i=0;i<5200*Q.detail;i++){const x=-600+rnd()*1240,z=-690+rnd()*900;if(z>-185&&rnd()>.12||!free(x,z,3.2))continue;const k=rnd();tree(k<.1?blossom:k<.62?green:pine,x,z,1.1+rnd()*.9,pick(k<.1?pinks:greens));}
 F.plant(scene,blossom,green,pine);
 flush();
 const horizon=W.skyline(scene,look),steam=[.3,.7].map(t=>{const q=course.at(mix(m0,m1,t));return side(q,(t<.5?1:-1)*(E(q)+1.8),1.4);});
 return {sun,hemi,sky,steam,homes,tick(dt){time.value+=dt;},update(dt,focus,cam){F.wind.value+=dt;sky.mat.uniforms.time.value+=dt;horizon.position.set(cam.x*.92,0,cam.z*.92);follow(focus);}};
}
root.RallyAlley={plan,build,room,overlap,fences,pieces,houses,poles,wiring,glowPools,ZONES,SHOPS};
})(typeof globalThis==='object'?globalThis:this);
