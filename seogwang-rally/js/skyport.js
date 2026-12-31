/* 보너스 「구름 공항」: 구름 위에 뜬 공항 섬. 활주로, 관제탑, 구름 언덕, 하늘 다리, 수하물 벨트, 터미널. 공항과 비행기는 모두 지어낸 것이다 */
(function(root){
'use strict';
const C=root.RallyCourse,{clamp,mix,smooth}=C,HILL='구름 언덕',BRIDGE='하늘 다리',BELT='수하물 벨트',HALL='터미널',RUN='활주로';
const rng=s=>()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
/* 큰 가방과 세워 둔 비행기 자리. 화면 없이도 길을 막지 않는지 잴 수 있게 따로 둔다 */
function plan(course){
 const M=course.margin,r=rng(88),free=(x,z,s)=>{const q=course.nearest(x,z);return q.dist-course.at(q.d).half-M-s;},bags=[],planes=[[-88,150,.5],[-14,150,.5],[60,150,.5],[134,150,.5],[24,40,2.2]].map(([x,z,ry],k)=>({x,z,ry,r:19,k}));
 const span=course.track.filter(q=>q.name===BELT);
 for(let i=0;i<500&&bags.length<44;i++){const q=span[Math.floor(r()*span.length)],s=2.6+r()*3.6,o=(r()<.5?-1:1)*(q.half+M+s*.75+1.2+r()*r()*22),x=q.x-q.tz*o,z=q.z+q.tx*o;if(free(x,z,s*.75)<.8||C.isle(x,z)<.95||bags.some(b=>Math.hypot(b.x-x,b.z-z)<(b.s+s)*.72)||course.buildings.some(b=>Math.abs(x-b.x)<b.w/2+s&&Math.abs(z-b.z)<b.d/2+s))continue;bags.push({x,z,s,ry:r()*6.28,tone:Math.floor(r()*6),flat:r()<.25});}
 return {bags,planes,free};
}
function build(scene,course,Q){
 const T=root.THREE,K=root.RallyKit,W=root.RallyWorld,S=root.RallySchool,A=root.RallyAlley,M=course.margin,TAU=K.TAU,rnd=rng(1717),pick=a=>a[Math.floor(rnd()*a.length)],V=(x,y,z)=>new T.Vector3(x,y,z);
 const look={sun:V(-.46,.46,.50).normalize(),...(Q.post?{zenith:V(.06,.27,.98),horizon:V(.72,.90,1.35),haze:V(1.5,1.12,.86)}:{zenith:V(.09,.31,.74),horizon:V(.62,.78,.96),haze:V(1,.84,.70)}),hazeMin:.35,cloud:V(1.5,1.45,1.42),shade:V(.92,.96,1.2),fog:'#d5e6f7',fogRange:[260,1500],hemi:['#e6f0ff','#c4cfe2',1.3],light:['#ffe9c8',7.4],hills:['#e3edf8','#eef4fb'],tower:['#e3edf8','#e3edf8']};
 const tex=W.textures(Q.tex),sky=W.sky(scene,look),{sun,hemi,follow}=W.lights(scene,Q,look),track=course.track,lap=course.lap,E=q=>q.half+M,time={value:0},lite=Q.detail<.5;
 const add=(g,m,{cast=false,receive=true,to=scene}={})=>{const x=new T.Mesh(g,m);x.castShadow=cast;x.receiveShadow=receive;to.add(x);return x;},side=(q,o,y=0)=>V(q.x-q.tz*o,q.h+y,q.z+q.tx*o),yaw=q=>Math.atan2(q.tx,q.tz),{bag,flush,cull}=A.pieces(scene,Q),{bags,planes,free}=plan(course),pads=course.buildings,on=n=>q=>q.name===n,span=n=>{const l=track.filter(on(n));return [l[0].d,l.at(-1).d];};
 // 활주로는 출발선을 품고 있어 끝이 두 토막이다. 앞 토막만 쓴다
 const runEnd=track.find(q=>q.name!==RUN).d,apron=(x,z)=>x>-140&&x<176&&z>112&&z<204,clear=(x,z,r)=>free(x,z,r)>0&&C.isle(x,z)>.97&&!apron(x,z)&&!pads.some(b=>Math.abs(x-b.x)<b.w/2+r+3&&Math.abs(z-b.z)<b.d/2+r+3)&&![...bags.map(b=>[b.x,b.z,b.s]),...planes.map(p=>[p.x,p.z,p.r])].some(t=>Math.hypot(t[0]-x,t[1]-z)<t[2]+r);
 /* 섬과 구름바다. 섬 가장자리는 절벽이 되어 구름으로 스민다 */
 const R0=-640,R1=640,st=Q.cell*1.08,nn=Math.round((R1-R0)/st),pos=[],uv=[],col=[],idx=[],a=new T.Color(),b=new T.Color();
 for(let j=0;j<=nn;j++)for(let i=0;i<=nn;i++){const x=R0+i*st,z=R0+j*st,q=course.nearest(x,z),p=course.at(q.d),e=q.dist-p.half-M;let h=course.height(x,z,q);if(e<.6)h-=p.name===BRIDGE?.3:.7;const on=C.isle(x,z);h+=(1-on)*(K.noise(x*.022+60,z*.022+60,4096,4)-.3)*13;pos.push(x,h,z);uv.push(x/7,z/7);
  const n=K.noise(x*.03+50,z*.03+50,4096,3);a.setRGB(1.35+n*.4,1.75+n*.35,1.15+n*.35);b.setRGB(4.1,3.5,7.4);const puffy=p.name===HILL?smooth((74-e)/34):0,sea=smooth((.97-on)/.3)*smooth((e-1)/9+(p.name===BRIDGE?1:0));a.lerp(b,Math.max(puffy,sea));col.push(a.r,a.g,a.b);
  if(i&&j){const c=j*(nn+1)+i;idx.push(c-nn-2,c-1,c-nn-1,c-nn-1,c-1,c);}}
 const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(pos,3));tg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));tg.setAttribute('color',new T.Float32BufferAttribute(col,3));tg.setIndex(idx);tg.computeVertexNormals();add(tg,K.std({...tex.grass,vertexColors:true,roughness:1}));
 {const g=new T.RingGeometry(560,3600,48,1);g.rotateX(-Math.PI/2);add(g,K.std({color:'#eef4fc',roughness:1,emissive:'#c9dcf2',emissiveIntensity:.35}),{receive:false}).position.y=1;}
 /* 길 */
 const over={polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1},strips=(cols,lift,uvf,want)=>{const g=W.ribbon(course,cols,lift,uvf),ix=g.index.array,per=(cols.length-1)*6,keep=[];for(let i=1;i<track.length;i++)if(want(track[i]))keep.push(...ix.slice((i-1)*per,i*per));g.setIndex(keep);return g;},land=q=>q.name!==BRIDGE;
 const cotton=K.surface(Q.tex,(u,v)=>{const n=K.fbm(u,v,7,5,12),m=K.fbm(u,v,34,2,19);return [.80+n*.2,.85+n*.15,.95+n*.05,n*.8+m*.2];},.5),tile=K.surface(Q.tex,(u,v)=>{const x=u*4%1,y=v*4%1,e=Math.min(x,1-x,y,1-y),d=(Math.floor(u*4)+Math.floor(v*4))%2;return e<.025?[.55,.60,.66,.2]:[d?.84:.70,d?.87:.78,d?.89:.85,.6];},.12);
 const verge=f=>q=>[f*(E(q)+.7),-.02-Math.max(0,Math.abs(f)-.5)*.1],shoulder=[q=>[-(E(q)+2.6),-1.5],...[-1,-.5,0,.5,1].map(verge),q=>[E(q)+2.6,-1.5]],mesh=(cols,lift,uvf,want,m,o)=>add(strips(cols,lift,uvf,want),K.std({roughness:.9,...over,...m}),o),round=k=>d=>d/lap*Math.round(lap/k),v7=round(7);
 const grassM=mesh(shoulder,.03,(o,d)=>[o/7,v7(d)],q=>land(q)&&q.name!==HILL,tex.grass);grassM.material.color.setRGB(1.6,1.9,1.45);mesh(shoulder,.03,(o,d)=>[o/9,d/9],on(HILL),cotton);
 const flat=[-1,-.72,-.4,0,.4,.72,1].map(f=>q=>[f*q.half,(1-Math.abs(f))*.05]),wavy=[-1,-.72,-.4,0,.4,.72,1].map(f=>q=>[f*q.half+(Math.abs(f)===1?(Math.sin(q.d*.31)*.3+Math.sin(q.d*.97)*.16)*f:0),(1-Math.abs(f))*.05]);
 mesh(flat,.07,(o,d)=>[o/7,v7(d)],q=>q.name===RUN||q.name==='관제탑',tex.road);mesh(wavy,.07,(o,d)=>[o/9,d/9],on(HILL),{...cotton,color:'#8fa9e0'});mesh(flat,.07,(o,d)=>[o/9,d/9],on(HALL),{...tile,roughness:.35});
 const belt=K.texture(K.canvas(256,128,g=>{g.fillStyle='#34383f';g.fillRect(0,0,256,128);g.fillStyle='#272a30';for(let i=0;i<4;i++)g.fillRect(0,i*32,256,4);g.strokeStyle='#ffc21a';g.lineWidth=11;for(const x of [64,128,192]){g.beginPath();g.moveTo(x-20,38);g.lineTo(x,62);g.lineTo(x+20,38);g.stroke();}}));
 mesh(flat,.07,(o,d)=>[o/16+.5,-d/8],on(BELT),{map:belt,roughness:.75});
 const glass=K.texture(K.canvas(256,256,g=>{g.fillStyle='#e8f4fc';g.fillRect(0,0,256,256);g.fillStyle='#6fb3e2';g.fillRect(8,8,240,240);g.fillStyle='rgba(255,255,255,.28)';g.beginPath();g.moveTo(30,248);g.lineTo(110,248);g.lineTo(220,8);g.lineTo(150,8);g.fill();}));
 mesh([-1,-.5,0,.5,1].map(f=>q=>[f*(E(q)+.2),(1-Math.abs(f))*.05]),.08,(o,d)=>[o/6,d/6],on(BRIDGE),{map:glass,roughness:.2,metalness:.1,envMapIntensity:1.5,side:T.DoubleSide});
 const deck=q=>E(q)+1.2;mesh([q=>[deck(q)-1.1,.02],q=>[deck(q),.02],q=>[deck(q),-1.1],q=>[0,-1.9],q=>[-deck(q),-1.1],q=>[-deck(q),.02],q=>[-deck(q)+1.1,.02]].reverse(),.05,()=>[0,0],on(BRIDGE),{color:'#f3f7fb',roughness:.5,side:T.DoubleSide},{cast:true});
 /* 노면 표시: 활주로 줄과 번호, 점프 앞 화살표 */
 const mark=new K.Bag(),paintAt=(d,o,w,l,c,turn=0)=>{const q=course.at(d);mark.box(c,q.x-q.tz*o,q.h+.14,q.z+q.tx*o,w,.02,l,yaw(q)+turn,-Math.atan(q.slope));};
 for(let d=6;d<runEnd-8;d+=13)if(Math.abs(d-course.start)>12)paintAt(d,0,.7,6,'#f4f6f8');for(let i=0;i<8;i++)for(const s of [-1,1])paintAt(course.start+16,s*(1.7+i*1.25),.75,11,'#f4f6f8');
 for(const s of [-1,1])for(let d=2;d<runEnd-4;d+=4)paintAt(d,s*(course.at(d).half-.6),.35,4.05,'#f4f6f8');
 for(const [o,w,l,k] of [[-2.2,.8,7,0],[1.1,3,.9,3.05],[2.2,.8,6.6,-.1]])paintAt(course.start+36+k,-o,w,l,'#f4f6f8');
 for(let i=0;i<24;i++)for(const k of [0,1])paintAt(course.start+k,-11.5+i,1,1,(i+k)%2?'#1d2b45':'#ffffff');
 for(const [x,z] of C.DEFS[course.index].humps){const d=course.nearest(x,z).d;for(const k of [30,23,16])for(const s of [-1,1])paintAt(d-k,s*1.25,.8,3.6,'#ff7a1c',s*.75);}
 add(mark.geometry(),K.paint({roughness:.8,polygonOffset:true,polygonOffsetFactor:-3}));
 /* 울타리 */
 const art=(w,f)=>K.texture(K.canvas(w,64,g=>f(g,K.seeded(w+3)))),kinds={
  run:{h:1.05,th:.35,len:18,map:art(1024,g=>{for(let i=0;i<8;i++){g.fillStyle=i%2?'#ffffff':['#e2452f','#1f5fd0','#e2452f','#f0a51f'][i>>1];g.fillRect(i*128,0,128,64);}g.font=K.font(34);g.textAlign='center';g.textBaseline='middle';['구름 공항','서광 랠리','안전 비행','탑승 환영'].forEach((t,i)=>{g.fillStyle='#17335f';g.fillText(t,i*256+192,34,120);});})},
  puff:{h:1.1,th:.7,len:9,map:art(512,(g,r)=>{g.fillStyle='#6f93dc';g.fillRect(0,0,512,64);for(let i=0;i<46;i++){const x=r()*512,s=14+r()*18;for(const w of [-512,0,512]){g.fillStyle=i%3?'#ffffff':'#ffc4d8';g.beginPath();g.arc(x+w,40+r()*30,s,0,7);g.fill();}}})},
  rail:{h:1.15,th:.3,len:12,glow:.18,map:art(512,g=>{g.fillStyle='#bfe3f7';g.fillRect(0,0,512,64);g.fillStyle='#ffffff';g.fillRect(0,0,512,9);for(let i=0;i<8;i++)g.fillRect(i*64,0,7,64);g.fillStyle='#ff9d3c';for(let i=0;i<8;i++)g.fillRect(i*64+30,20,12,12);})},
  belt:{h:1,th:.5,len:8,map:art(512,g=>{g.fillStyle='#c4ccd4';g.fillRect(0,0,512,64);g.fillStyle='#ffc21a';g.fillRect(0,36,512,28);g.fillStyle='#23262c';for(let i=0;i<17;i++){g.beginPath();g.moveTo(i*32-16,64);g.lineTo(i*32,64);g.lineTo(i*32+16,36);g.lineTo(i*32,36);g.fill();}})},
  hall:{h:1.05,th:.3,len:12,map:art(512,g=>{g.fillStyle='#17335f';g.fillRect(0,0,512,64);g.fillStyle='#ffc93c';g.fillRect(0,56,512,8);g.font=K.font(34);g.textBaseline='middle';['탑승구 17 →','→ GATE 17'].forEach((t,i)=>g.fillText(t,i*256+24,30,210));})}};
 W.fence(scene,course,kinds,q=>({[HILL]:'puff',[BRIDGE]:'rail',[BELT]:'belt',[HALL]:'hall'})[q.name]||'run');
 /* 구름 */
 const puff=new T.IcosahedronGeometry(1,lite?1:2),soft=K.std({color:'#ffffff',roughness:1,emissive:'#cfdcf6',emissiveIntensity:.24}),lump=(n,flat,seed)=>{const r=rng(seed),B=new K.Bag();for(let i=0;i<n;i++){const t=i*2.4,d=.75*Math.sqrt(i/n),k=(.62-.32*i/n)*(.8+r()*.4);B.add(puff,'#fff',K.M(Math.cos(t)*d,r()*k*.3,Math.sin(t)*d,0,k,k*flat,k));}return B.geometry();},clouds=[lump(9,.6,3),lump(7,.8,8)],heaps=[[],[]],TINT=['#ffffff','#ffdbe8','#dfe6ff','#fff3dc'],heap=(x,y,z,s,k=0,color='#ffffff')=>heaps[k].push({x,y,z,s,color,sy:s*(.7+rnd()*.5),ry:rnd()*6});
 for(let i=0;i<190*Math.max(.55,Q.detail);i++){const t=rnd()*TAU,r=1.08+rnd()*.75,x=25+Math.cos(t)*392*r,z=38+Math.sin(t)*268*r;if(course.nearest(x,z).dist>40)heap(x,3+rnd()*9,z,20+rnd()*34);}
 for(let i=0;i<34;i++){const x=-115+rnd()*260,z=-112-rnd()*150,q=course.nearest(x,z);heap(x,2+rnd()*8,z,q.dist<34?14+rnd()*8:18+rnd()*18);}
 const [h0,h1]=span(HILL),[b0,b1]=span(BRIDGE),[l0,l1]=span(BELT),[t0]=span(HALL);
 for(let d=h0+4;d<h1-4;d+=lite?9:6)for(const s of [-1,1]){const q=course.at(d),k=2.2+rnd()*2.8,p=side(q,s*(E(q)+k*1.25+1+rnd()*3));if(free(p.x,p.z,k*1.2)>0)heap(p.x,course.height(p.x,p.z)+k*.1,p.z,k,1,pick(TINT));if(rnd()<.45){const w=side(q,s*(E(q)+16+rnd()*26)),n=6+rnd()*8;if(free(w.x,w.z,n*1.25)>1)heap(w.x,course.height(w.x,w.z),w.z,n,0,pick(TINT));}}
 for(let d=b0+16;d<b1-10;d+=34){const q=course.at(d);for(const s of [-1,1]){const p=side(q,s*7,-6.4);heap(p.x,p.y,p.z,8,1);
  // 다리 양옆 구름은 길 높이까지 솟아, 구름 사이를 달리는 느낌을 준다
  const n=9+rnd()*9,w=side(q,s*(E(q)+n*1.3+6+rnd()*22),n*-.35+rnd()*2);if(free(w.x,w.z,n*1.25)>2&&C.isle(w.x,w.z)<.4)heap(w.x,w.y,w.z,n,0,pick(TINT));}}
 heaps.forEach((l,k)=>K.scatter(scene,clouds[k],soft,l,{cast:!k&&!lite,cell:220}));
 const drift=[];for(let i=0;i<12;i++){const m=add(clouds[i%2],soft,{receive:false}),t=i/12*TAU,r=190+rnd()*330;m.scale.set(26+rnd()*22,14+rnd()*8,20+rnd()*14);m.position.set(Math.cos(t)*r,100+rnd()*60,Math.sin(t)*r);drift.push(m);}
 /* 비행기. 앞은 +z, 바퀴 바닥이 0 */
 const jet=(c,c2,fly)=>{const B=new K.Bag(),w='#fbfcfe',n=lite?10:16,wing=(s,root0,tip,len,x,y,z,sweep,t,col)=>{const g=new T.BufferGeometry(),P=[[0,-t,root0/2],[0,-t,-root0/2],[len,-t*.3+len*.1,-root0/2-sweep],[len,-t*.3+len*.1,-root0/2-sweep+tip],[0,t,root0/2],[0,t,-root0/2],[len,t*.3+len*.1,-root0/2-sweep],[len,t*.3+len*.1,-root0/2-sweep+tip]],F=[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,3,7],[0,7,4],[1,5,6],[1,6,2],[3,2,6],[3,6,7]],p=[];for(const f of F)for(const i of f)p.push(...P[i]);g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Array(p.length/3*2).fill(0),2));g.computeVertexNormals();B.add(g,col,K.M(x*s,y,z,0,s,1,1));};
  B.cyl(w,0,3.6,0,1.9,20,n,1.9,Math.PI/2);B.add(new T.SphereGeometry(1.9,n,8),w,K.M(0,3.6,10,0,1,1,1.9));B.add(new T.ConeGeometry(1.9,8,n),w,K.M(0,3.9,-13.9,0,1,1,1,-Math.PI/2-.07));B.cyl(c,0,3.32,0,1.93,19.8,n,1.93,Math.PI/2);B.cyl(w,0,3.78,0,1.95,20,n,1.95,Math.PI/2);
  B.box('#22324e',0,4.45,11.7,1.9,.75,1.1,0,.55);for(const s of [-1,1]){for(let i=0;i<14;i++)B.box('#3a5c86',s*1.9,4.1,7.6-i*1.15,.12,.55,.5);wing(s,6,2,15,1.5,2.9,0,5.2,.32,w);wing(s,3,1.4,5.6,.6,4.3,-15,2.4,.16,c);B.cyl(c2,s*6,1.85,1.4,1.05,3.6,n,.85,-Math.PI/2);B.cyl('#2a3446',s*6,1.85,3.24,.82,.1,n,.82,Math.PI/2);if(!fly){B.cyl('#8b97a6',s*2,1.1,-1.4,.14,1.7,6);B.cyl('#22262e',s*2,.55,-1.4,.55,.6,10,.55,0,Math.PI/2);}
   B.add(new T.SphereGeometry(.62,8,6),'#ffffff',K.M(s*1.72,3.3,9.6,0,.25,1,1));B.add(new T.SphereGeometry(.34,8,6),'#1d2b45',K.M(s*1.86,3.3,9.85,0,.2,1,1));B.add(new T.SphereGeometry(.4,8,5),'#ff9fb4',K.M(s*1.6,2.6,10.6,0,.4,.6,1));}
  if(!fly){B.cyl('#8b97a6',0,1.1,8,.12,1.7,6);B.cyl('#22262e',0,.45,8,.45,.5,10,.45,0,Math.PI/2);}
  {const g=new T.BoxGeometry(.42,5.2,4),P=g.attributes.position;for(let i=0;i<P.count;i++)if(P.getY(i)>0)P.setZ(i,P.getZ(i)*.55-2.2);g.computeVertexNormals();B.add(g,c,K.M(0,7.2,-14.4));}B.add(new T.SphereGeometry(.85,10,6),c2,K.M(0,7.9,-15.6,0,.32,1,1));return B.geometry();};
 const LIVERY=[['#ff7f9e','#ffd35c'],['#2f86e0','#ff9d3c'],['#38b48b','#ffe27a'],['#8a6fe0','#ffb3d3']],shell=K.paint({roughness:.35,envMapIntensity:1.2}),parked=LIVERY.map(c=>jet(...c)),flying=LIVERY.map(c=>jet(...c,true));
 for(const p of planes){const m=add(parked[p.k%4],shell,{cast:true});m.position.set(p.x,course.height(p.x,p.z)+.12,p.z);m.rotation.y=p.ry;}
 const fleet=[0,1,2,3,0].map((k,i)=>{const m=add(flying[k],shell,{receive:false,cast:!i});m.rotation.order='YXZ';return m;});
 /* 주기장과 활주로 가의 등 */
 {const g=new T.PlaneGeometry(316,92,40,12);g.rotateX(-Math.PI/2);g.translate(18,0,158);const P=g.attributes.position,U=g.attributes.uv;for(let i=0;i<P.count;i++){P.setY(i,course.height(P.getX(i),P.getZ(i))+.1);U.setXY(i,P.getX(i)/7,P.getZ(i)/7);}g.computeVertexNormals();add(g,K.std({...tex.cement,color:'#dfe6ee',roughness:.95,...over}));
  const B=new K.Bag();for(const p of planes.slice(0,4)){B.box('#ffc21a',p.x,40.2,p.z,.4,.04,40,p.ry);B.box('#ffc21a',p.x,40.2,p.z,14,.04,.4,p.ry);}add(B.geometry(),K.paint({...over,polygonOffsetFactor:-3}));}
 for(let d=4;d<runEnd;d+=11)for(const s of [-1,1]){const q=course.at(d),p=side(q,s*(E(q)+.9)),c=d<course.start?'#ff6a4d':s>0?'#7fd4ff':'#ffe08a';bag('paint',p.x,p.z).cyl('#e8edf3',p.x,p.y+.65,p.z,.09,1.5,6);bag('lit',p.x,p.z).add(new T.SphereGeometry(.26,8,6),c,K.M(p.x,p.y+1.5,p.z));}
 const at=(x,z,ry)=>(o,f)=>[x+Math.cos(ry)*o+Math.sin(ry)*f,z-Math.sin(ry)*o+Math.cos(ry)*f],sign=(text,x,y,z,ry,w,h,o)=>{const m=add(new T.PlaneGeometry(w,h),K.std({map:K.sign(text,o),roughness:.6,emissive:'#ffffff',emissiveIntensity:.03}));m.position.set(x,y,z);m.rotation.y=ry;return m;};
 /* 풍향 자루, 짐 수레, 탑승 계단차 */
 for(const [d,s] of [[60,1],[210,-1],[340,1]]){const q=course.at(d),p=side(q,s*(E(q)+7)),y=course.height(p.x,p.z),B=bag('paint',p.x,p.z);B.cyl('#f2f5f8',p.x,y+3.6,p.z,.13,7.4,7);for(let i=0;i<5;i++)B.cyl(i%2?'#ffffff':'#ff6a3c',p.x+.6+i*1.05,y+7-i*.13,p.z,.62-i*.07,1.06,10,.55-i*.07,0,-Math.PI/2-.1);}
 for(let i=0;i<5;i++){const x=-52+i*37,z=182,y=40.15,B=bag('paint',x,z),c=pick(['#ff9d3c','#2f86e0','#38b48b']);B.box(c,x,y+.95,z,2,1.1,3);B.box('#dcecf7',x,y+1.95,z-.4,1.7,1,1.4);for(let k=1;k<4;k++){B.box('#5b6675',x,y+.6,z+k*3.4,1.9,.25,2.8);for(const o of [-.45,.45])B.box(pick(['#ff7f9e','#ffc93c','#7fb8f0','#b48cff']),x+o,y+1.25,z+k*3.4+o,.8,1.1,1.3);}for(let k=0;k<4;k++)for(const o of [-1,1])B.cyl('#22262e',x+o*.95,y+.35,z+k*3.4-(k?0:.8),.35,.25,8,.35,0,Math.PI/2);}
 /* 관제탑: 도는 레이더가 달린다 */
 const radar=new T.Group();{const {x,z}=pads[1],y=course.height(x,z),B=bag('big',x,z);B.cyl('#e9eef4',x,y+2.6,z,9,5.2,20,8.4);B.cyl('#ff9d3c',x,y+5.4,z,8.7,.5,20);B.cyl('#fbfcfe',x,y+20,z,3.7,34,18,2.9);for(let i=0;i<4;i++)B.cyl(i%2?'#ffffff':'#ff7a4d',x,y+30+i*1.3,z,3.25-i*.03,1.3,18);B.cyl('#e9eef4',x,y+37.6,z,3.2,3.2,20,7.4);
  add(new T.CylinderGeometry(8.6,7.4,4.8,20,1,true),K.std({color:'#5b93c4',roughness:.08,metalness:.4,envMapIntensity:2.6,side:T.DoubleSide}),{cast:true}).position.set(x,y+41.6,z);for(let i=0;i<20;i++){const t=(i+.5)/20*TAU;B.box('#fbfcfe',x+Math.sin(t)*8.05,y+41.6,z+Math.cos(t)*8.05,.25,4.8,.25,t,.24);}B.cyl('#fbfcfe',x,y+44.4,z,9.4,.9,20,9);B.cyl('#ff7a4d',x,y+45.1,z,6,.7,20,5);B.cyl('#cfd8e2',x,y+48,z,.3,6,8);
  const D=new K.Bag();D.box('#ff7a4d',0,0,0,7,1.7,.4,0,-.18);D.box('#ffffff',0,0,.24,6,.3,.12);D.cyl('#cfd8e2',0,-1,0,.35,1.6,8);radar.add(D.mesh(shell,{receive:false}));radar.position.set(x,y+51.6,z);scene.add(radar);
  const q=course.nearest(x,z),p=course.at(q.d),ry=Math.atan2(p.x-x,p.z-z);sign('구름 관제탑',x+Math.sin(ry)*9.1,y+3.2,z+Math.cos(ry)*9.1,ry,9,2.2,{bg:'#17335f'});}
 /* 터미널: 물결 지붕, 유리벽, 출발 안내판 */
 {const {x,z,w,d}=pads[0],y=course.height(x,z),B=bag('big',x,z);B.box('#e9eef4',x,y+.8,z,w+3,2,d+3);const gl=K.texture(K.canvas(256,128,g=>{g.fillStyle='#5f9bcb';g.fillRect(0,0,256,128);for(let i=0;i<16;i++){g.fillStyle=['#76b0dc','#8cc2e8','#5a92c0'][i%3];g.fillRect(i%8*32+2,(i>>3)*64+2,28,60);}g.fillStyle='#f4f8fc';for(let i=0;i<9;i++)g.fillRect(i*32-1,0,3,128);g.fillRect(0,62,256,4);}));gl.repeat.set(5,1);
  add(new T.BoxGeometry(w,11,d),K.std({map:gl,roughness:.12,metalness:.25,envMapIntensity:2}),{cast:true}).position.set(x,y+7,z);for(let i=0;i<7;i++){const Z=z-d/2+(i+.5)*d/7;B.add(new T.CylinderGeometry(d/14+.4,d/14+.4,w+7,14,1,false,0,Math.PI),i%2?'#fbfcfe':'#e4edf6',K.M(x,y+12.4,Z,0,1,1,1,0,Math.PI/2));}
  for(let i=0;i<8;i++)for(const s of [-1,1])B.cyl('#fbfcfe',x+s*(w/2+2.2),y+6.4,z-d/2+i*d/7,.45,12.8,10);
  for(const s of [-1,1])sign('구름 공항',x+s*(w/2+3.9),y+15.6,z,s*Math.PI/2,26,6,{w:768,h:176,bg:'#17335f',fg:'#ffffff',size:128,stripe:'#ffc93c'});
  // 탑승교: 주기장 쪽으로 뻗는다
  for(const k of [-20,14]){B.box('#dfe7ef',x+w/2+12,y+5.4,z+k,24,3.4,3.6);B.cyl('#8b97a6',x+w/2+21,y+2.2,z+k,.5,5,8);}
  const board=K.texture(K.canvas(1024,512,g=>{g.fillStyle='#0f1c33';g.fillRect(0,0,1024,512);g.fillStyle='#ffc93c';g.fillRect(0,0,1024,92);g.fillStyle='#0f1c33';g.font=K.font(60);g.textBaseline='middle';g.fillText('출발  DEPARTURES',34,48);[['12:20','급식실','탑승 중'],['12:40','꿈결 초원','정시'],['13:10','한강공원','정시'],['13:30','운동장','지연'],['16:30','우리 집','곧 출발']].forEach((r,i)=>{const Y=136+i*80;g.fillStyle=i%2?'#16274a':'#0f1c33';g.fillRect(0,Y-40,1024,80);g.font=K.font(50,800);r.forEach((t,k)=>{g.fillStyle=k===2?(t==='지연'?'#ff8a6a':'#7fe0a8'):k?'#ffffff':'#ffd86a';g.fillText(t,[34,270,720][k],Y);});});}),{repeat:false});
  const q=course.at(t0+92),s=(x-q.x)*-q.tz+(z-q.z)*q.tx>0?-1:1,p=side(q,s*(E(q)+6)),Y=course.height(p.x,p.z),ry=Math.atan2(q.x-p.x,q.z-p.z),L=at(p.x,p.z,ry);const m=add(new T.PlaneGeometry(14,7),K.std({map:board,emissiveMap:board,emissive:'#ffffff',emissiveIntensity:.5,roughness:.5}));m.position.set(p.x,Y+7,p.z);m.rotation.y=ry;const G=bag('paint',p.x,p.z),k=L(0,-.35);G.box('#dfe7ef',k[0],Y+7,k[1],14.8,7.8,.5,ry);for(const o of [-5.5,5.5]){const u=L(o,-.6);G.cyl('#8b97a6',u[0],Y+1.8,u[1],.25,4.4,8);}}
 /* 길 위의 문: 출발선, 터미널 유리 지붕, 보안 검색대, 다리의 바람 고리 */
 const {gateAt,board,truss}=S.stage(scene,course);gateAt(course.start,(g,e)=>{truss(g,e,'#17335f');board(g,'구름 공항   START · FINISH',22,1.8,7.5,0,{w:1024,h:96,bg:'#17335f',fg:'#ffffff',size:66});});
 {const B=new K.Bag();for(let d=t0+26;d<t0+178;d+=14){const q=course.at(d);if(q.name!==HALL||Math.abs(d-t0-92)<18)continue;const r=E(q)+1.6;B.add(new T.TorusGeometry(1,.022,6,lite?16:26,Math.PI),'#fbfcfe',K.M(q.x,q.h-.4,q.z,yaw(q),r,9.4,r));}
  const [r0,r1]=[b0+30,b1-26];for(let i=0;i<6;i++){const q=course.at(mix(r0,r1,i/5)),r=E(q)+1.7;B.add(new T.TorusGeometry(1,.03,6,lite?20:34,Math.PI),['#ff9d3c','#ffffff'][i%2],K.M(q.x,q.h-1,q.z,yaw(q),r,11,r));}add(B.geometry(),shell,{cast:true});}
 for(const f of [.17,.62])gateAt(mix(l0,l1,f),(g,e)=>{const B=new K.Bag();for(const s of [-1,1])B.box('#dfe7ef',s*(e+.9),3.4,0,1.9,8,5);B.box('#2f86e0',0,8.3,0,e*2+3.8,2.4,5);B.box('#ffc93c',0,7.05,0,e*2,.25,5.1);g.add(B.mesh(shell));for(const s of [1,-1]){const m=new T.Mesh(new T.PlaneGeometry(13,1.7),K.std({map:K.sign('짐 검사 중 · 드리프트 환영',{w:1024,h:134,bg:'#2f86e0',size:76}),roughness:.6}));m.position.set(0,8.3,s*2.54);if(s<0)m.rotation.y=Math.PI;g.add(m);}});
 /* 거대한 여행 가방 */
 const TONE=[['#ff7f9e','#d95a7c'],['#2f86e0','#1f65b4'],['#ffc93c','#d99e1c'],['#38b48b','#248a68'],['#8a6fe0','#6a50be'],['#ff8a4c','#d8662c']];
 for(const g of bags){const [c,c2]=TONE[g.tone],s=g.s,y=course.height(g.x,g.z)-.15,B=bag('big',g.x,g.z),P=bag('paint',g.x,g.z),X=K.M(g.x,y,g.z,g.ry).multiply(g.flat?K.M(0,s*.28,0,0,1,1,1,Math.PI/2):K.M(0,s*.86,0)),box=(H,col,a,b,k,w,h,d)=>H.add(K.BOX,col,X.clone().multiply(K.M(a,b,k,0,w,h,d)));
  box(B,c,0,0,0,s*1.1,s*1.5,s*.5);for(let i=-2;i<3;i++)box(P,c2,i*s*.2,0,0,s*.05,s*1.46,s*.54);box(P,'#39424f',0,0,0,s*1.13,s*.05,s*.53);box(P,'#39424f',0,s*.98,0,s*.5,s*.07,s*.1);for(const o of [-1,1]){box(P,'#39424f',o*s*.22,s*.86,0,s*.06,s*.26,s*.08);box(P,'#22262e',o*s*.4,-s*.79,0,s*.14,s*.14,s*.4);}
  box(P,'#fffaf0',s*.16,s*.3,s*.28,s*.42,s*.3,.05);box(P,pick(['#e2452f','#1f5fd0','#38b48b']),s*.16,s*.3,s*.285,s*.3,s*.12,.08);}
 /* 열기구 */
 const balloons=[0,1,2].map(k=>{const B=new K.Bag();for(let i=0;i<12;i++)B.add(new T.SphereGeometry(5,3,10,i*TAU/12,TAU/12,0,2.5),i%2?'#ffffff':LIVERY[k][0],K.M(0,0,0,0,1,1.15,1));B.cyl(LIVERY[k][1],0,-4.9,0,2.3,1,12,3);B.box('#a8754c',0,-9,0,1.8,1.4,1.8);for(const x of [-.8,.8])for(const z of [-.8,.8])B.cyl('#6b5a55',x,-7,z,.05,3.2,4);return B.geometry();}),air=[[180,86,-40],[380,92,40],[230,96,-190],[90,80,-60],[-60,84,-40],[-330,78,-60],[-80,90,330],[190,84,320]].map(([x,y,z],k)=>{const m=add(balloons[k%3],shell,{receive:false});m.scale.setScalar(1+k%3*.25);return {m,x,y,z,k};});
 /* 화살표, 응원, 나무와 풀 */
 const solid=new K.Bag();S.arrows(scene,course,solid,{min:.0135,out:.6,every:9});add(solid.geometry(),K.paint());
 const people=[[],[]],tops=['#f7f7f2','#5b8cff','#ff6b8a','#ffd84d','#4fd08a','#ff9cc0','#b295ff','#5fd8e4'],zones=(p,q,n)=>{for(let d=p;d<q;d+=1/(n*Q.crowd))for(const s of [-1,1]){const w=course.at((d+rnd()+lap)%lap),t=side(w,s*(E(w)+1.5+rnd()*2));if(rnd()<.2||free(t.x,t.z,.5)<0||pads.some(b=>Math.abs(t.x-b.x)<b.w/2+1&&Math.abs(t.z-b.z)<b.d/2+1))continue;people[rnd()<.6?0:1].push({x:t.x,y:course.height(t.x,t.z)+.02,z:t.z,ry:Math.atan2(w.tz*s,-w.tx*s)+(rnd()-.5)*.6,s:.94+rnd()*.14,color:pick(tops)});}};
 zones(30,course.start+190,1);zones(runEnd+40,runEnd+120,.6);zones(t0+20,t0+80,.7);S.cheer(scene,people,time);
 const F=W.flora(Q),blossom=[],green=[],tufts=[];for(let i=0;i<900*Math.max(.5,Q.detail);i++){const x=-330+rnd()*700,z=-190+rnd()*470;if(!clear(x,z,4.5)||course.at(course.nearest(x,z).d).name===HILL)continue;const l=rnd()<.4?blossom:green;l.push({x,z,y:course.height(x,z)-.15,s:1+rnd()*.7,ry:rnd()*6,color:pick(l===blossom?['#ffd9e4','#ffc6d8','#ffe6ec']:['#a9d272','#8fc46a','#c1dc84']),far:course.nearest(x,z).dist>54});}
 F.plant(scene,blossom,green,[]);for(let i=0;i<5200*Q.detail;i++){const q=course.at(rnd()*lap),p=side(q,(rnd()<.5?-1:1)*(E(q)+.8+rnd()*rnd()*32));if(q.name===BRIDGE||q.name===HILL||!clear(p.x,p.z,.6))continue;tufts.push({x:p.x,z:p.z,y:course.height(p.x,p.z)-.03,s:.6+rnd()*.6,ry:rnd()*6});}F.grass(scene,tufts);
 flush();let clock=0;const mid=course.at((b0+b1)/2),takeoff=course.at(course.start);
 return {sun,hemi,sky,steam:[],bags,fleet,tick(dt){time.value+=dt;clock+=dt;belt.offset.y=-(clock*.22)%1;radar.rotation.y=clock*1.1;
   for(const {m,x,y,z,k} of air)m.position.set(x+Math.sin(clock*.06+k)*12,y+Math.sin(clock*.25+k*2)*2.4,z+Math.cos(clock*.05+k)*12);drift.forEach((m,i)=>{m.position.x+=dt*(1+i%3*.5);if(m.position.x>560)m.position.x=-560;});
   // 하나는 하늘 다리 옆을 나란히 날고, 하나는 활주로 위로 떠오르고, 나머지는 섬 둘레를 돈다
   {const u=(clock*.055)%1,k=(u-.5)*760,s=1;fleet[0].position.set(mid.x+mid.tx*k-mid.tz*s*34,mid.h+3+Math.sin(clock*.7)*1.6+Math.abs(u-.5)*30,mid.z+mid.tz*k+mid.tx*s*34);fleet[0].rotation.set(0,yaw(mid),Math.sin(clock*.5)*.08);}
   {const u=(clock*.07)%1,k=-420+u*1300,up=smooth((u-.1)/.9);fleet[1].position.set(takeoff.x+takeoff.tx*k,takeoff.h+22+up*120,takeoff.z+takeoff.tz*k);fleet[1].rotation.set(-.2,yaw(takeoff),0);}
   for(let i=2;i<5;i++){const t=clock*(.075+i*.008)+i*2.1,rx=430+i*30,rz=330+i*24;fleet[i].position.set(25+Math.cos(t)*rx,92+i*13,38+Math.sin(t)*rz);fleet[i].rotation.set(0,Math.atan2(-Math.sin(t)*rx,Math.cos(t)*rz),.2);}},
  update(dt,focus,cam){F.wind.value+=dt;sky.mat.uniforms.time.value+=dt;follow(focus);cull(cam);}};
}
root.RallySkyport={plan,build};
})(typeof globalThis==='object'?globalThis:this);
