/* 3코스 풍경: 밤의 한강, 다리, 도심, 터널, 골목, 학교. 다리와 건물, 가게는 모두 가상이다. */
(function(root){
'use strict';
const C=root.RallyCourse,{clamp,mix,smooth}=C;
const rng=s=>()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
const BACK=6.5,GATE=[611,-940];
// 도심 길가 빌딩 자리. 화면과 상관없는 계산이라 시험할 수 있다
function lots(course){
 const A=root.RallyAlley,r=rng(907),out=[];
 for(const side of [1,-1])for(let d=0;d<course.lap;){
  const w=19+r()*13,dp=17+r()*8,q=course.at(d+w/2);if(q.name!=='도심'){d+=4;continue;}
  const o=side*(q.half+course.margin+BACK+dp/2),x=q.x-q.tz*o,z=q.z+q.tx*o,h={x,z,w,dp,ry:Math.atan2(q.tz*side,-q.tx*side),d:d+w/2,side,y:q.h};
  const gate=Math.hypot(x-GATE[0],z-GATE[1])<33,rail=Math.abs(x-706)<20&&z<-1010;
  if(z<-1130||gate||rail||A.room(course,h)<BACK-.3||out.some(k=>A.overlap(h,k))){d+=2;continue;}
  h.h=26+Math.pow(r(),1.6)*78;h.kind=Math.floor(r()*3);h.tone=Math.floor(r()*5);h.seed=Math.floor(r()*1e6);out.push(h);d+=w+2+(r()<.15?7:0);
 }
 return out;
}
function build(scene,course,Q){
 const T=root.THREE,K=root.RallyKit,W=root.RallyWorld,S=root.RallySchool,A=root.RallyAlley,look=(Q.near||1)<1?{...W.NIGHT,fine:3}:W.NIGHT,M=course.margin,rnd=rng(5150),pick=a=>a[Math.floor(rnd()*a.length)];
 const tex=W.textures(Q.tex),sky=W.sky(scene,look),{sun,hemi,follow}=W.lights(scene,Q,look),track=course.track,lap=course.lap,paint=K.paint(),E=q=>q.half+M,campus=new T.Group(),river=new T.Group();scene.add(campus,river);
 const V=(x,y,z)=>new T.Vector3(x,y,z),side=(q,o,y=0)=>V(q.x-q.tz*o,q.h+y,q.z+q.tx*o),names={};for(const q of track){(names[q.name]??=[q.d,q.d])[1]=q.d;}
 const span=(a,b)=>({track:track.filter(q=>q.d>=a&&q.d<=b)}),[b0,b1]=names['서광대교'],[t0,t1]=names['서광터널'],gateD=names['정문'][0],inTown=n=>n==='도심'||n==='한강공원'||n==='서광대교'||n==='서광터널';
 const add=(g,m,{to=scene,cast=false,receive=true}={})=>{const x=new T.Mesh(g,m);x.castShadow=cast;x.receiveShadow=receive;to.add(x);return x;};
 const pads=course.buildings,clear=(x,z,r)=>{const q=course.nearest(x,z);return q.dist>course.at(q.d).half+M+r&&!pads.some(b=>Math.abs(x-b.x)<b.w/2+r+2&&Math.abs(z-b.z)<b.d/2+r+2)&&!(x>-120&&x<98&&z>-192&&z<-56);};
 /* 땅: 도시는 포장 바닥, 학교와 산은 풀 */
 {const X0=-560,X1=1240,Z0=-1920,Z1=470,st=Q.cell*1.25,nx=Math.round((X1-X0)/st),nz=Math.round((Z1-Z0)/st),pos=[],uv=[],col=[],hole=[],lawn=[],idx=new Map(),c=new T.Color();
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=X0+i*st,z=Z0+j*st,q=course.nearest(x,z),p=course.at(q.d),e=q.dist-p.half-M,tun=p.name==='서광터널';let h=course.height(x,z,q);if(e<7&&!tun&&p.name!=='서광대교')h-=.55;pos.push(x,h,z);uv.push(x/8,z/8);hole.push(e<4?(tun?(h<p.h+9?3:2):1):0);
  const n=K.noise(x*.03+50,z*.03+50,4096,2),school=x<405&&z>-760;if(school)c.setRGB(.86+n*.34,.95,.82);else{c.setRGB(.5+n*.12,.5+n*.12,.56+n*.12);const green=Math.max(smooth((h-9)/12)*(x>560&&z>-250&&z<220&&e<60?.25:1),h<3.6&&z<-1488&&z>-1600?.9:0);if(green>.5)c.setRGB(.8+n*.3,.92,.76);lawn.push(green>.5);;}if(school)lawn.push(true);
  col.push(c.r,c.g,c.b);if(i&&j){const k=j*(nx+1)+i,key=(lawn[k]&&lawn[k-nx-2]?1:0)+'|'+(i>>6)+','+(j>>6);if(!idx.has(key))idx.set(key,[]);const I=idx.get(key);for(const t of [[k-nx-2,k-1,k-nx-1],[k-nx-1,k-1,k]]){const f=t.map(v=>hole[v]);if(!f.includes(3)&&!(f.includes(1)&&f.includes(2)))I.push(...t);}}}
 const g=new T.BufferGeometry();for(const [k,a,s] of [['position',pos,3],['uv',uv,2],['color',col,3]])g.setAttribute(k,new T.Float32BufferAttribute(a,s));const all=[];for(const I of idx.values())for(const v of I)all.push(v);g.setIndex(all);g.computeVertexNormals();const soil=[tex.cement,tex.grass].map(t=>K.std({...t,vertexColors:true,roughness:1}));
 // 땅을 조각으로 나눠 화면 밖은 그리지 않는다. 꼭짓점은 함께 쓴다
 for(const [k,I] of idx){if(!I.length)continue;const h=new T.BufferGeometry(),b=new T.Box3(),v=new T.Vector3();for(const n in g.attributes)h.setAttribute(n,g.attributes[n]);h.setIndex(I);for(const i of I)b.expandByPoint(v.fromArray(pos,i*3));h.boundingBox=b;h.boundingSphere=b.getBoundingSphere(new T.Sphere());add(h,soil[+k[0]]);}}
 const mats={};for(const k of ['grass','dirt','road','brick','cement'])mats[k]=K.std({...tex[k],roughness:k==='road'?.55:.94,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});mats.dirt.color.set('#fff2df');
 // 골목은 금 간 시멘트 대신 고른 콘크리트 판
 mats.lane=K.std({...K.surface(Q.tex,(u,v)=>{const a=K.fbm(u,v,4,5,161),b=K.fbm(u,v,80,2,167),e=Math.min(Math.abs(u-.5),u,1-u,Math.abs(v-.5),v,1-v),j=e<.006?1:0,id=K.noise(Math.floor(u*2)+.5,Math.floor(v*2)+.5,2,9),g=(.5+a*.16+(b-.5)*.09+id*.05)*(1-j*.27);return [g*1.08,g,g*.93,b*.35-j*.5];},.2),roughness:.8,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const drape=(x0,z0,x1,z1,mat,k,lift)=>{const g=new T.PlaneGeometry(x1-x0,z1-z0,Math.ceil((x1-x0)/4),Math.ceil((z1-z0)/4));g.rotateX(-Math.PI/2);g.translate((x0+x1)/2,0,(z0+z1)/2);const P=g.attributes.position,U=g.attributes.uv;for(let i=0;i<P.count;i++){const x=P.getX(i),z=P.getZ(i),q=course.nearest(x,z),e=q.dist-course.at(q.d).half-M;P.setY(i,course.height(x,z,q)+(e<.5?-.6:lift));U.setXY(i,x/k,z/k);}g.computeVertexNormals();add(g,mat,{to:campus});};
 drape(-124,-196,102,-52,mats.dirt,9,.12);for(const [a,b,c,d] of [[-74,82,66,162],[-74,-2,70,50],[-58,-384,60,-366],[-76,-298,14,-286],[128,-162,204,-68]])drape(a,b,c,d,mats.brick,3.4,.1);
 /* 길과 보도 */
 const walkM=K.std({...tex.cement,color:'#b9bccb',roughness:.9});
 add(W.ribbon(span(0,gateD),[q=>[-(E(q)+6),-1.4],q=>[-(E(q)+5.6),-.02],q=>[-(q.half+.1),.02],q=>[0,-.1],q=>[q.half+.1,.02],q=>[E(q)+5.6,-.02],q=>[E(q)+6,-1.4]],.1,(o,d)=>[o/6,d/6]),walkM);
 add(W.ribbon(span(gateD,lap),[q=>[-(E(q)+2.4),-1.5],q=>[-(E(q)+.7),-.07],q=>[-q.half,-.02],q=>[0,-.02],q=>[q.half,-.02],q=>[E(q)+.7,-.07],q=>[E(q)+2.4,-1.5]],.05,(o,d)=>[o/7,d/7]),mats.grass);
 const cols=[-1,-.6,-.25,.25,.6,1].map(f=>q=>[f*q.half,(1-Math.abs(f))*.05]),full=W.ribbon(course,cols,.09,(o,d)=>[o/7,d/7]),ix=full.index.array,per=(cols.length-1)*6,strip={road:[],brick:[],cement:[],dirt:[],lane:[]};
 for(let i=1;i<track.length;i++)strip[track[i].surface==='cement'&&A.ZONES[track[i].name]?'lane':track[i].surface].push(...ix.slice((i-1)*per,i*per));
 for(const s in strip){const g=full.clone();g.setIndex(strip[s]);if(s==='brick'){const U=g.attributes.uv.clone();for(let i=0;i<U.array.length;i++)U.array[i]*=2.8;g.setAttribute('uv',U);}if(s==='road'){W.sheen(g,mats[s],course,Q);root.RallyShine.wet(g,mats[s],course);}add(g,s==='dirt'||s==='brick'?W.wear(g,mats[s].clone(),course):W.wear(g,mats[s],course,q=>s==='lane'?s:q.name==='도심'?'wet':s));}
 const edge=K.std({color:'#e4e6ee',roughness:.8,emissive:'#8f97b8',emissiveIntensity:.25,polygonOffset:true,polygonOffsetFactor:-2});
 for(const s of [-1,1]){const g=W.ribbon(course,(s<0?[1,0]:[0,1]).map(k=>q=>[s*(q.half-.45+k*.2),.05]),.1,(o,d)=>[o,d]),a=g.index.array,keep=[];for(let i=1;i<track.length;i++)if(track[i].surface!=='dirt')keep.push(...a.slice((i-1)*6,i*6));g.setIndex(keep);add(g,edge);}
 const mark=new K.Bag(),quad=(d,o,wd,ln,color)=>{const q=course.at(d);mark.box(color,q.x-q.tz*o,q.h+.14,q.z+q.tx*o,wd,.02,ln,Math.atan2(q.tx,q.tz),-Math.atan(q.slope));};
 for(let d=14;d<lap-10;d+=2){const q=course.at(d);if(q.surface!=='road'||Math.abs(d-course.start)<5)continue;if(inTown(q.name)){for(const o of [-.09,.09])quad(d,o*2.4,.13,2.02,'#ffcf4d');if(d%12<5)for(const s of [-1,1])quad(d,s*q.half*.5,.13,2.02,'#f2f3f7');}else if(d%10<4)quad(d,0,.16,2.02,'#e8c46a');}
 for(let i=0;i<16;i++)for(const [d,k] of [[course.start,0],[course.start+1,1],[course.finish,0],[course.finish+1,1]])quad(d,-7.5+i,1,1,(i+k)%2?'#1b1b1f':'#f6f6f2');
 const [c0,c1]=names['도심'],zebra=[];for(let d=c0+60;d<c1-20;d+=1){const q=course.at(d);if(Math.abs(q.curve)<.002&&(!zebra.length||d-zebra.at(-1)>170)){zebra.push(d);for(let i=-7;i<=7;i++)quad(d,i*1.15,.62,3.4,'#eef0f6');}}
 add(mark.geometry(),K.paint({roughness:.8,emissive:'#ffffff',emissiveIntensity:.04,polygonOffset:true,polygonOffsetFactor:-3}));
 /* 담장 */
 const kinds=A.fences();delete kinds.market;for(const k in kinds)kinds[k].glow=k==='road'?.42:k==='mural'?.38:.2;
 kinds.bridge={h:1.15,th:.35,len:8,glow:.9,map:K.texture(K.canvas(256,64,g=>{g.fillStyle='#27345f';g.fillRect(0,0,256,64);g.fillStyle='#6fa8ff';g.fillRect(0,4,256,7);g.fillStyle='#3d4f8c';for(let i=0;i<16;i++)g.fillRect(i*16+5,14,5,50);}))};
 kinds.tunnel={h:1.05,th:.3,len:6,glow:.6,map:K.texture(K.canvas(128,64,g=>{g.fillStyle='#8a7a66';g.fillRect(0,0,128,64);g.fillStyle='#ffd23f';g.fillRect(0,0,64,16);g.fillStyle='#2b2724';g.fillRect(64,0,64,16);}))};
 W.fence(scene,course,kinds,q=>q.name==='서광대교'?'bridge':q.name==='서광터널'?'tunnel':A.ZONES[q.name]?A.ZONES[q.name].fence:q.surface==='cement'?'brick':q.surface);
 /* 한강: 물결, 불빛 그림자, 오리배 */
 const [z0,z1]=C.RIVER,wave=K.surface(Q.tex,(u,v)=>{const h=K.fbm(u,v,6,5,91);return [.1,.16,.34,h];},.9).normalMap;wave.repeat.set(170,26);
 const water=new T.PlaneGeometry(2300,z1-z0+30);water.rotateX(-Math.PI/2);add(water,K.std({color:'#16264f',roughness:.2,metalness:.55,normalMap:wave,normalScale:new T.Vector2(.55,.55),envMapIntensity:3}),{to:river}).position.set(340,-1.7,(z0+z1)/2);
 {const glow=K.texture(K.canvas(32,256,g=>{const a=g.createLinearGradient(0,0,0,256);a.addColorStop(0,'rgba(255,255,255,.75)');a.addColorStop(.35,'rgba(255,255,255,.25)');a.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=a;g.fillRect(0,0,32,256);const b=g.createLinearGradient(0,0,32,0);b.addColorStop(0,'rgba(0,0,0,1)');b.addColorStop(.5,'rgba(0,0,0,0)');b.addColorStop(1,'rgba(0,0,0,1)');g.globalCompositeOperation='destination-out';g.fillStyle=b;g.fillRect(0,0,32,256);g.globalCompositeOperation='source-over';}),{repeat:false}),B=new K.Bag(),p=new T.PlaneGeometry(1,1);p.rotateX(-Math.PI/2);p.translate(0,0,.5);
  for(const [z,s] of [[z0+12,1],[z1-12,-1]])for(let x=-600;x<1300;x+=9+rnd()*13)B.add(p,pick(['#ffb45e','#ffd9a0','#7fb0ff','#ff7f9e','#9fffe0','#ffcf7a']),K.M(x,-1.55,z,s>0?0:Math.PI,1.6+rnd()*3.4,1,45+rnd()*95));
  add(B.geometry(),new T.MeshBasicMaterial({map:glow,vertexColors:true,transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false}),{to:river,receive:false}).renderOrder=1;}
 const swan=new K.Bag();swan.add(new T.SphereGeometry(1,10,7),'#ffffff',K.M(0,.35,0,0,1.05,.7,1.7));swan.cyl('#ffffff',0,1.5,1.25,.17,1.9,7,.13,.25);swan.add(new T.SphereGeometry(.3,8,6),'#ffffff',K.M(0,2.45,1.55));swan.box('#ff9a3d',0,2.4,1.92,.16,.12,.4);swan.box('#ffd76a',0,1.15,-.3,1.3,.12,1.5);for(const x of [-.6,.6])swan.cyl('#dfe5f5',x,.85,-.3,.05,.7,5);
 const boats=[];for(let i=0;i<9;i++)boats.push({x:60+i*62+rnd()*20,z:z0+30+rnd()*24,y:-1.8,ry:rnd()*6,s:1.15});K.scatter(river,swan.geometry(),K.paint({emissive:'#ffffff',emissiveIntensity:.18}),boats,{cast:false});
 /* 공용 묶음과 불빛 */
 const {bag,flush,cull}=A.pieces(scene,Q,1),wires=[],wire=(a,b,sag,n=7)=>{let p=a;for(let i=1;i<=n;i++){const t=i/n,q=V(mix(a.x,b.x,t),mix(a.y,b.y,t)-Math.sin(t*Math.PI)*sag,mix(a.z,b.z,t));wires.push(p.x,p.y,p.z,q.x,q.y,q.z);p=q;}},cables=[],pools=[],cool=[];
 /* 서광대교: 교각, 두 주탑과 케이블, 무지개 분수 */
 const deck=q=>E(q)+5.6;for(let d=b0+14;d<b1-6;d+=34){const q=course.at(d),ry=Math.atan2(q.tx,q.tz);for(const s of [-1,1]){const p=side(q,s*8,0);bag('big',p.x,p.z).cyl('#7b84a6',p.x,q.h-10,p.z,1.7,18,10);}bag('big',q.x,q.z).box('#6b7498',q.x,q.h-1.7,q.z,deck(q)*2-1,1.5,3,ry);}
 for(const s of [-1,1])for(let d=b0;d<b1;d+=6){const q=course.at(d+3),p=side(q,s*(deck(q)+.42),-.35);bag('lit',p.x,p.z).box(['#3f7dff','#57c8ff'][d/6&1],p.x,p.y,p.z,.12,.3,5.4,Math.atan2(q.tx,q.tz));}
 for(const f of [.32,.68]){const q=course.at(mix(b0,b1,f)),ry=Math.atan2(q.tx,q.tz),e=deck(q)-.7;for(const s of [-1,1]){const p=side(q,s*e,0);bag('big',p.x,p.z).box('#cfd8f2',p.x,q.h+17,p.z,1.9,62,2.6,ry);for(const k of [-1,1])bag('lit',p.x,p.z).box('#4f74e8',p.x+q.tx*k*1.36,q.h+24,p.z+q.tz*k*1.36,.5,46,.1,ry);bag('lit',p.x,p.z).add(new T.SphereGeometry(.5,8,6),'#ff3a30',K.M(p.x,q.h+48.6,p.z));
   for(let k=1;k<=7;k++)for(const w of [-1,1]){const t=course.at(q.d+w*k*8.5),a=side(t,s*(deck(t)-.7),.2),b=V(p.x,q.h+46-k*2.2+4,p.z);cables.push(a.x,a.y,a.z,b.x,b.y,b.z);}}
  for(const y of [13,44])bag('big',q.x,q.z).box('#cfd8f2',q.x,q.h+y,q.z,e*2,1.6,2,ry);bag('lit',q.x,q.z).box('#6f9cff',q.x,q.h+12.1,q.z,e*2-2,.16,1.6,ry);}
 {const P=[],U=[],N=[],I=[],c=new T.Color(),G=9;for(const s of [-1,1])for(let d=b0+20;d<b1-20;d+=2.6){const q=course.at(d),f=(d-b0)/(b1-b0);c.setHSL((f*2.2+(s>0?.1:0))%1,.85,.6);const base=P.length/3;for(let i=0;i<=G;i++){const t=i/G,o=s*(deck(q)+.4+17*t),y=-.6+24*t-(q.h+25.2)*t*t;for(const w of [-.55,.55]){const p=side(q,o,y);P.push(p.x+q.tx*w*(1+t),p.y,p.z+q.tz*w*(1+t));U.push(w>0?1:0,t*1.6);N.push(c.r,c.g,c.b);}if(i){const k=base+i*2;I.push(k-2,k-1,k,k,k-1,k+1);}}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setAttribute('color',new T.Float32BufferAttribute(N,3));g.setIndex(I);
  var jet=K.texture(K.canvas(32,128,g=>{const r=rng(3);for(let i=0;i<150;i++){g.fillStyle=`rgba(255,255,255,${.15+r()*.5})`;g.fillRect(4+r()*22,r()*128,2+r()*3,6+r()*16);}}));add(g,new T.MeshBasicMaterial({map:jet,vertexColors:true,transparent:true,opacity:.7,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),{to:river,receive:false}).renderOrder=2;}
 /* 옆 철교와 전철 */
 const RX=706,rail=[-1850,-1030];for(let z=rail[0];z<rail[1];z+=40)bag('big',RX,z).box('#5d6688',RX,2,z,3,20,3);for(let z=rail[0];z<rail[1];z+=20){bag('big',RX,z).box('#737da3',RX,12.4,z+10,9,1.3,20);for(const s of [-1,1])bag('paint',RX,z).box('#8f99bd',RX+s*4.3,13.6,z+10,.2,1.1,20);}
 bag('big',RX,-1030).box('#8c95b8',RX,14,-1034,20,8,44);bag('lit',RX,-1030).box('#ffe2ad',RX,15,-1034,20.2,2.4,40);bag('big',RX,-1030).box('#46507a',RX,18.4,-1034,24,.8,48);
 const train=new K.Bag(),tglow=new K.Bag();for(let i=0;i<6;i++){train.box('#dfe5ee',0,2,i*15,3.1,3.1,14.4);train.box('#33a457',0,1.2,i*15,3.16,.5,14.4);for(let k=0;k<5;k++)tglow.box('#ffe9b8',0,2.5,i*15-5.4+k*2.7,3.2,1,1.9);}
 const metro=new T.Group();metro.add(train.mesh(paint,{cast:false}),tglow.mesh(new T.MeshBasicMaterial({vertexColors:true}),{cast:false,receive:false}));river.add(metro);
 /* 빌딩: 창문 한 판을 벽 크기만큼 되풀이한다 */
 const px=Q.tex>256?1024:512,cell=px/8;const facade=(k)=>{const r=rng(300+k*17),on=Array.from({length:64},(_,i)=>r()<[.42,.34,.5,.52][k]*(r()<.3?1.5:.8)),hue=[['#ffe3ae','#cfe2ff','#fff3d6'],['#ffd793','#ffe9c4','#dbe8ff'],['#e4efff','#ffe7bb','#bfe6ff'],['#ffcf86','#ffe2b0','#ffd59a']][k],B=[[.04,.05,.92,.9],[.18,.2,.64,.6],[0,.24,1,.56],[.1,.18,.8,.58]][k];
  // 사무실은 층마다 함께 켜지고, 창 안쪽은 천장 등과 블라인드, 가구로 채운다
  const row=Array.from({length:8},()=>r()<.6?.88:.2);if(k===0)for(let i=0;i<64;i++)on[i]=r()<row[i>>3];
  const draw=lit=>K.canvas(px,px,g=>{const q=rng(9+k);g.fillStyle=lit?'#000':['#3b4660','#c9c3bb','#aeb4c2','#e8e0d2'][k];g.fillRect(0,0,px,px);for(let i=0;i<64;i++){const x=(i%8)*cell+B[0]*cell,y=(i>>3)*cell+B[1]*cell,w=B[2]*cell,h=B[3]*cell,a=q(),b=q(),c=q(),d=q();if(lit&&!on[i])continue;
    if(lit){g.globalAlpha=.5+a*.5;g.fillStyle=hue[Math.floor(b*3)];g.fillRect(x,y,w,h);g.globalAlpha=1;const v=g.createLinearGradient(0,y,0,y+h);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(10,8,30,.62)');g.fillStyle=v;g.fillRect(x,y,w,h);g.fillStyle='rgba(255,255,255,.75)';if(k!==3&&k!==1)g.fillRect(x+w*.12,y+h*.1,w*.76,Math.max(1,h*.05));if(c<.35){g.fillStyle='rgba(30,22,40,.55)';g.fillRect(x,y,w,h*(.25+d*.4));}else if(c<.6){g.fillStyle='rgba(24,18,36,.6)';g.fillRect(x+w*(.1+d*.4),y+h*.62,w*.34,h*.38);}else if(c<.75&&k!==0){g.fillStyle='rgba(120,60,40,.45)';g.fillRect(x,y,w*.2,h);g.fillRect(x+w*.8,y,w*.2,h);}}
    else{const v=g.createLinearGradient(0,y,0,y+h);v.addColorStop(0,['#3f5686','#33466e','#4a608e'][Math.floor(a*3)]);v.addColorStop(1,'#182238');g.fillStyle=v;g.fillRect(x,y,w,h);}
    g.fillStyle=lit?'#000':['#59668a','#ddd8d0','#7f8aa6','#ddd8d0'][k];g.fillRect(x+w*.48,y,Math.max(1,w*.045),h);if(k===0||k===2){g.fillRect(x+w*.23,y,Math.max(1,w*.03),h);g.fillRect(x+w*.74,y,Math.max(1,w*.03),h);}}});
  return K.std({map:K.texture(draw(false)),emissiveMap:K.texture(draw(true)),emissive:'#ffffff',emissiveIntensity:1.05,vertexColors:true,roughness:k?.8:.25,metalness:k?0:.3});};
 const facades=[0,1,2,3].map(facade),blocks=new Map(),plane=new T.PlaneGeometry(1,1),BAY=[3.2,3.4,3.6,4.2],STORY=[3.6,3.5,3.7,3];
 const tower=(k,x,z,w,dp,h,ry,y,tint)=>{const key=k+'|'+Math.floor(x/300)+','+Math.floor(z/300);if(!blocks.has(key))blocks.set(key,new K.Bag());const B=blocks.get(key),s=Math.sin(ry),c=Math.cos(ry),du=Math.floor(rnd()*8)/8,dv=Math.floor(rnd()*8)/8;
  for(const [len,a,b,r2] of [[w,0,dp/2,0],[w,0,-dp/2,Math.PI],[dp,w/2,0,Math.PI/2],[dp,-w/2,0,-Math.PI/2]]){const g=plane.clone(),U=g.attributes.uv,n=Math.max(1,Math.round(len/BAY[k])),m=Math.max(1,Math.round(h/STORY[k]));for(let i=0;i<4;i++)U.setXY(i,du+U.getX(i)*n/8,dv+U.getY(i)*m/8);B.add(g,tint,K.M(x+a*c+b*s,y+h/2,z-a*s+b*c,ry+r2,len,h,1));}
  bag('paint',x,z).box('#59617e',x,y+h+.3,z,w+.5,.8,dp+.5,ry);};
 const TINT=['#ffffff','#e6ecff','#ffeeda','#d6dcf0','#f4e6e2'],city=lots(course),taken=city.map(h=>[h.x,h.z,Math.hypot(h.w,h.dp)*.46]);
 taken.push([...GATE,30],[RX,-1034,26]);for(let z=rail[0];z<rail[1];z+=12)taken.push([RX,z,8]);
 // 큰 화면과 세로 간판
 const LED=['서울 그랑프리','천천히 말고, 안전하게','오늘 급식 뭐지?','서울관광고등학교','한강 야경 즐기는 중','결승선은 급식실','졸리면 쉬어 가요','별이 빛나는 밤'],TALL=['별빛 호텔','달빛 시네마','구름 서점','노래하는 곰','서광 안경','밤새 우동','하늘 여행사','꿈나무 학원','초록 약국','모퉁이 찻집','둥실 볼링장','은하수 사진'];
 const led=K.texture(K.canvas(1024,1024,g=>{const bg=[['#1b2cff','#c22bd6'],['#ff5a2b','#ffb31f'],['#0a9d6b','#0a5bd0'],['#17335f','#2f6fd8'],['#2a1670','#0f8fd0'],['#d6204e','#ff8a3a'],['#0b3b52','#19a3a0'],['#2b1a6b','#7a3bd6']];LED.forEach((t,i)=>{const x=i%2*512,y=(i>>1)*256,a=g.createLinearGradient(x,y,x+512,y+256);a.addColorStop(0,bg[i][0]);a.addColorStop(1,bg[i][1]);g.fillStyle=a;g.fillRect(x,y,512,256);g.fillStyle='rgba(255,255,255,.16)';for(let k=0;k<6;k++){g.beginPath();g.arc(x+60+k*80,y+225,34,0,7);g.fill();}g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.font=K.font(88);const m=g.measureText(t).width;if(m>450)g.font=K.font(88*450/m);g.fillText(t,x+256,y+118);});}),{repeat:false});
 const tall=K.texture(K.canvas(1024,1024,g=>{const bg=['#e0245e','#ffb300','#1f8fff','#00a86b','#8a3ffc','#ff6a2b'];TALL.forEach((t,i)=>{const x=(i%6)*170,y=(i>=6?512:0),b=bg[(i*5+(i>=6?2:0))%6];g.fillStyle='#10142a';g.fillRect(x,y,170,512);g.fillStyle=b;g.fillRect(x+8,y+8,154,496);g.fillStyle=b==='#ffb300'?'#3a1c00':'#fff';g.textAlign='center';g.textBaseline='middle';const l=[...t.replace(' ','')],sz=Math.min(100,470/l.length);g.font=K.font(sz);l.forEach((h,n)=>g.fillText(h,x+85,y+256+(n-(l.length-1)/2)*sz*1.03));});}),{repeat:false});
 const ledB=new K.Bag(),tallB=new K.Bag();const pads3=[],LC=['#8a3cff','#ff8a2a','#1f8fd0','#3f78e0','#2f7ad0','#ff4a5a','#1fb0a8','#8a4ae0'],spill=(h,color,w,l)=>{const q=course.at(h.d),p=side(q,h.side*q.half*.62,.2);pads3.push({x:p.x,y:p.y,z:p.z,ry:Math.atan2(q.tx,q.tz),rx:-Math.atan(q.slope),w,l,color});};let nL=0,nT=0,nS=0;const uvOf=(x,y,w,h)=>{const g=plane.clone(),U=g.attributes.uv;for(let i=0;i<4;i++)U.setXY(i,x+U.getX(i)*w,y+U.getY(i)*h);return g;};
 for(const h of city){const s=Math.sin(h.ry),c=Math.cos(h.ry),at=(a,b)=>[h.x+a*c+b*s,h.z-a*s+b*c],F=h.dp/2,r=rng(h.seed+3),y=h.y-.1;tower(h.kind,h.x,h.z,h.w,h.dp,h.h-5,h.ry,y+5,TINT[h.tone]);
  const box=(m,color,a,yy,b,w,hh,d,ry=0)=>{const p=at(a,b);bag(m,h.x,h.z).box(color,p[0],y+yy,p[1],w,hh,d,h.ry+ry);};
  // 1층: 환한 유리와 가게 간판, 뒤집힌 처마
  box('big','#525a74',0,2.3,0,h.w+.4,5.6,h.dp+.4);box('lit',['#96713f','#5f7898','#93794f'][h.tone%3],0,1.75,F+.24,h.w*.92,2.9,.1);for(let i=0;i<=5;i++)box('paint','#30364d',-h.w*.46+i*h.w*.184,1.75,F+.3,.16,2.9,.12);for(let i=0;i<10;i++){const a=-h.w*.42+i*h.w*.093,t=.5+r()*1.1;box('paint',pick(['#7a4a3a','#3f5d6e','#8a7a4a','#5a4a72','#44604a','#99606a']),a,.4+t/2,F+.32,h.w*.05,t,.08);}for(const a of [-.23,.23])box('lit','#ffe3b0',a*h.w,2.95,F+.32,h.w*.3,.1,.08);box('paint','#3a4160',0,3.4,F+1,h.w*.96,.16,1.7);
  const n=h.w>25?2:1;for(let i=0;i<n;i++){const k=nS++%A.SHOPS.length,sw=Math.min(8,h.w*.8/n),p=at(n>1?(i-.5)*h.w*.48:0,F+.36);bag('sign',h.x,h.z).add(uvOf(k%2/2,1-(k>>1)/8-.125,.5,.125),'#fff',K.M(p[0],y+4.25,p[1],h.ry,sw,sw/4.6,1));}
  if(h.h>34&&r()<.42){const k=nL++%8,w=h.w*.78,p=at(0,F+.35),hh=Math.min(h.h*.7,12+r()*10);spill(h,LC[k],15,26);ledB.add(uvOf(k%2/2,1-((k>>1)+1)/4,.5,.25),'#fff',K.M(p[0],y+hh,p[1],h.ry,w,w/2,1));box('paint','#14182b',0,hh,F+.14,w+.6,w/2+.6,.3);}
  else{spill(h,pick(['#c9762f','#c04a7a','#2f8fb0','#b89038']),9,18);for(let i=0;i<2;i++)if(r()<.8){const k=nT++%12,e=(i?1:-1)*(h.w/2-.25),p0=at(e,F+1.15);for(const f of [-1,1]){const p=at(e+f*.14,F+1.15);tallB.add(uvOf((k%6)*170/1024,k>=6?0:.5,170/1024,.5),'#fff',K.M(p[0],y+10.5,p[1],h.ry+f*Math.PI/2,1.9,7.4,1));}bag('paint',h.x,h.z).box('#14182b',p0[0],y+10.5,p0[1],.24,7.6,2.05,h.ry);}}
  if(r()<.55){const cc=pick(['#5b8cff','#ff6fae','#ffd27a','#6ff0e0','#b58cff']);for(const [a,b,w,d] of [[0,F+.2,h.w,.2],[h.w/2+.1,0,.2,h.dp],[-h.w/2-.1,0,.2,h.dp]])box('lit',cc,a,h.h-.7,b,w,.34,d);}
  // 모서리 불빛과 한 단 들어간 꼭대기
  if(r()<.4){const cc=pick(['#6f9cff','#ffb86a','#ff7fc0','#7ff0e0']);for(const a of [-1,1])box('lit',cc,a*(h.w/2+.06),(h.h+5)/2,F+.06,.22,h.h-6,.22);}
  if(h.h>46&&h.h<=70)tower(h.kind,h.x,h.z,h.w*.66,h.dp*.66,7+r()*8,h.ry,h.y+h.h-.2,TINT[h.tone]);
  if(h.h>70){const p=at(0,0);bag('paint',h.x,h.z).cyl('#8a92b5',p[0],y+h.h+5,p[1],.25,11,6,.08);bag('lit',h.x,h.z).add(new T.SphereGeometry(.45,8,6),'#ff3b30',K.M(p[0],y+h.h+10.6,p[1]));}}
 const neon=t=>new T.MeshBasicMaterial({map:t,color:'#e8e8e8'});add(ledB.geometry(),neon(led),{receive:false});add(tallB.geometry(),neon(tall),{receive:false});
 // 뒤쪽 빌딩과 아파트. x0,x1,z0,z1,개수,종류,높이
 const free=(x,z,r)=>clear(x,z,r+1)&&!taken.some(t=>Math.hypot(t[0]-x,t[1]-z)<t[2]+r),dens=Math.max(.6,Q.detail);
 for(const [x0,x1,za,zb,n,k,lo,hi,s0,s1] of [[450,1080,-1125,-478,900,-1,34,120,18,30],[-420,1180,-1690,-1622,240,3,34,58,24,32],[-480,440,-1135,-880,260,3,30,56,22,30],[930,1220,-420,430,130,3,30,50,22,30],[-540,-250,-120,380,110,3,34,52,24,30]])for(let i=0;i<n*dens;i++){const x=x0+rnd()*(x1-x0),z=za+rnd()*(zb-za),w=s0+rnd()*(s1-s0);if(z>-480&&z<-250&&x>740||!free(x,z,w*.62))continue;const y=course.height(x,z);if(y>32&&k<0)continue;taken.push([x,z,w*.62]);const mid=1-Math.min(1,Math.hypot(x-740,z+820)/420),h=lo+Math.pow(rnd(),1.7)*(hi-lo)*(k<0?.45+mid:1);tower(k<0?Math.floor(rnd()*3):k,x,z,w,k===3?12:w*(.7+rnd()*.3),h,k===3?pick([0,.12,-.1]):pick([0,1.571])+(rnd()-.5)*.1,y-2,new T.Color(pick(TINT)).multiplyScalar(.89/1.05));}
 /* 터널: 안쪽 벽과 등, 들머리 */
 {const lining=K.texture(K.canvas(1024,512,g=>{const a=g.createLinearGradient(0,0,1024,0);for(const [t,c] of [[0,'#a87a48'],[.2,'#f0bd74'],[.34,'#a8794a'],[.5,'#6e5238'],[.66,'#a8794a'],[.8,'#f0bd74'],[1,'#a87a48']])a.addColorStop(t,c);g.fillStyle=a;g.fillRect(0,0,1024,512);
   // 아래쪽 타일 벽: 밤하늘 띠와 별, 언덕, 달
   const r=rng(77);for(const [x0,m] of [[0,1],[1024,-1]]){const X=v=>x0+m*v;for(const [p,w,c] of [[34,150,'#23377c'],[30,5,'#ffd98a'],[184,5,'#ffd98a']])g.fillRect(Math.min(X(p),X(p+w)),0,w,(g.fillStyle=c,512));g.fillStyle='#23377c';g.fillRect(Math.min(X(35),X(184)),0,149,512);g.fillStyle='#4f6fd0';for(let i=0;i<9;i++){g.beginPath();g.arc(X(38),i*64,34+r()*22,0,7);g.fill();}g.fillStyle='#fff4c8';for(let i=0;i<46;i++){g.beginPath();g.arc(X(84+r()*94),r()*512,1+r()*1.9,0,7);g.fill();}g.beginPath();g.arc(X(142),256,22,0,7);g.fill();g.fillStyle='#23377c';g.beginPath();g.arc(X(151),247,19,0,7);g.fill();}
   g.fillStyle='rgba(40,24,12,.28)';for(let i=0;i<=16;i++)if(i>2&&i<14)g.fillRect(i*64,0,2,512);for(let i=0;i<8;i++)g.fillRect(190,i*64,644,2);g.fillStyle='#fff6da';for(const x of [286,722])for(const y of [22,278])g.fillRect(x,y,16,190);})),N=20,part=span(t0,t1),arc=Array.from({length:N+1},(_,i)=>{const a=Math.PI*(1-i/N);return q=>[Math.cos(a)*(E(q)+.5),-.2+Math.sin(a)*7.2];});
  const g=W.ribbon(part,arc,.1,(o,d)=>[Math.acos(clamp(o/11.6,-1,1))/Math.PI,d/14]);add(g,new T.MeshBasicMaterial({map:lining,side:T.DoubleSide}),{receive:false});
  const stage=S.stage(scene,course,true);for(const [d,t] of [[t0,'서광터널'],[t1,'']])stage.gateAt(d,(G,e)=>{const s=new T.Shape();s.moveTo(-34,-2);s.lineTo(34,-2);s.lineTo(34,11);s.lineTo(20,14.5);s.lineTo(-20,14.5);s.lineTo(-34,11);s.closePath();const h=new T.Path();h.moveTo(e-.45,-1);h.lineTo(e-.45,0);h.absellipse(0,0,e-.45,7.1,0,Math.PI,false);h.lineTo(-e+.45,-1);h.closePath();s.holes.push(h);const x=new T.ExtrudeGeometry(s,{depth:1.6,bevelEnabled:false,curveSegments:24});x.translate(0,0,-.8);const m=new T.Mesh(x,K.std({color:'#7d7f95',roughness:.9}));m.castShadow=m.receiveShadow=true;G.add(m);const ring=new T.TorusGeometry(1,.022,5,36,Math.PI);for(const z of [-.86,.86]){const r=new T.Mesh(ring,new T.MeshBasicMaterial({color:'#ffb055'}));r.scale.set(e-.2,7.4,e);r.position.z=z;G.add(r);}stage.board(G,t||'우리 동네 입구',12,2,10.6,.45,{w:768,h:128,bg:'#17335f',size:92});});
  for(let d=t0+6;d<t1;d+=9){const q=course.at(d);pools.push({x:q.x,z:q.z,y:q.h+.18,ry:Math.atan2(q.tx,q.tz),rx:-Math.atan(q.slope)});}}
 /* 가로등과 신호등 */
 const lamp=(d,s,{h=8,arm=2.6,color='#ffd9a0',base='#59617e'}={})=>{const q=course.at(d),p=side(q,s*(E(q)+.8),0),ry=Math.atan2(q.tx,q.tz),L=side(q,s*(E(q)+.8-arm),h),m=side(q,s*(E(q)+.8-arm/2),h+.1);bag('paint',p.x,p.z).cyl(base,p.x,p.y+h/2,p.z,.12,h,6,.08).box(base,m.x,m.y,m.z,arm,.1,.12,ry);bag('lit',p.x,p.z).box(color,L.x,L.y-.05,L.z,.9,.1,.36,ry);const w=side(q,s*Math.max(0,E(q)+.8-arm-1.6),0);(color==='#ffd9a0'?pools:cool).push({x:w.x,z:w.z,y:q.h+.18,ry,rx:-Math.atan(q.slope)});};
 let n=0;for(let d=10;d<t0-4;d+=24,n++)if(Math.abs(d-course.start)>5)lamp(d,n%2?1:-1,{color:d<b1?'#cfe0ff':'#ffd9a0'});
 for(let d=gateD+16;d<lap-6;d+=26,n++)if(Math.abs(d-course.finish)>5)lamp(d,n%2?1:-1,{h:6.2,arm:1.8,color:course.at(d).name==='운동장'?'#cfe0ff':'#ffd9a0'});
 for(const d of zebra)for(const s of [-1,1]){const q=course.at(d+3),p=side(q,s*(E(q)+.5),0),t=side(q,s*(q.half-1.6),6.4),m=side(q,s*(q.half+.6),6.6),ry=Math.atan2(q.tx,q.tz),B=bag('paint',p.x,p.z);B.cyl('#e0b43c',p.x,p.y+3.4,p.z,.13,6.8,7);B.box('#e0b43c',m.x,m.y,m.z,4.6,.14,.14,ry);B.box('#15182a',t.x,t.y,t.z,2.1,.72,.34,ry);['#2a3550','#2a3550','#35ff8a'].forEach((c,i)=>{const o=(i-1)*.62*-1,x=t.x-q.tz*o-q.tx*.19,z=t.z+q.tx*o-q.tz*.19;bag('lit',p.x,p.z).add(new T.CircleGeometry(.24,12),c,K.M(x,t.y,z,ry+Math.PI));});}
 /* 골목 집, 전봇대 */
 const people=[[],[]],tops=['#f7f7f2','#5b8cff','#ff6b55','#ffd84d','#4fd08a','#ff9cc0','#b295ff','#5fe0e4'],person=(x,y,z,ry)=>people[rnd()<.6?0:1].push({x,y,z,ry:ry+(rnd()-.5)*.6,s:.94+rnd()*.14,color:pick(tops)});
 const {homes}=A.plan(course);A.houses({homes,bag,Q,person,pick,lit:.6});for(const h of homes)taken.push([h.x,h.z,Math.hypot(h.w,h.dp)*.42]);
 const deco=root.RallyGlow.build({scene,river,course,Q,bag,side,E,names,taken,wire,homes,person,clear,pick,GATE,RX,pads:pads3});
 pools.push(...A.poles({course,homes,bag,rnd,wires,wire,from:t1+14,to:gateD-6,skip:()=>false}));
 {const bulb=new T.OctahedronGeometry(.12,0);for(let d=t1+30;d<names['내리막 골목'][1];d+=30){const q=course.at(d),e=E(q)+.6,a=side(q,-e,5.6),b=side(q,e,5.6);wire(a,b,.8);for(let i=0;i<=12;i++){const t=i/12;bag('lit',a.x,a.z).add(bulb,['#ffd489','#ff9c6a','#9fe0ff'][i%3],K.M(mix(a.x,b.x,t),mix(a.y,b.y,t)-Math.sin(t*Math.PI)*.8-.12,mix(a.z,b.z,t)));}}}
 // 뒤쪽 동네
 for(const [x0,x1,za,zb,n] of [[430,1000,-245,440,1500],[-540,430,212,460,1300],[285,430,-150,205,170]])for(let i=0;i<n*dens;i++){const x=x0+rnd()*(x1-x0),z=za+rnd()*(zb-za),w=8+rnd()*6;if(!free(x,z,w*.72))continue;taken.push([x,z,w*.7]);tower(3,x,z,w*(1+rnd()*.3),w,9+rnd()*6,Math.round(rnd()*3)*1.571+(rnd()-.5)*.2,course.height(x,z)-2,pick(['#c98a72','#e8d9bd','#cfd4e4','#b9785f']));}
 /* 나무 */
 const F=W.flora(Q),blossom=[],green=[],pine=[],pinks=['#ffd9e4','#ffc6d8','#f9b9cf'],greens=['#8fb25a','#86a35c','#789f4e'],tree=(l,x,z,s,c)=>l.push({x,z,y:course.height(x,z)-.15,s,ry:rnd()*6,color:c,far:course.nearest(x,z).dist>50});
 for(let d=8;d<lap;d+=13)for(const s of [-1,1]){const q=course.at(d);if(q.name==='서광대교'||q.name==='서광터널'||(A.ZONES[q.name]&&A.ZONES[q.name].back<3)||Math.abs(d-course.start)<8)continue;const school=d>gateD,p=side(q,s*(E(q)+(school?3.8+rnd()*2:2.7)),0);if(!clear(p.x,p.z,school?2.4:1.4)||q.name==='한강공원'&&s>0&&d%26<13||school&&(q.name==='체육관'||q.name==='급식실'||rnd()<.35)||q.name==='도심'&&(rnd()<.35||Math.hypot(p.x-GATE[0],p.z-GATE[1])<44))continue;const ch=q.name!=='도심'&&rnd()<.75;tree(ch?blossom:green,p.x,p.z,(school?1:.72)+rnd()*.3,pick(ch?pinks:greens));}
 for(let i=0;i<9000*Q.detail;i++){const x=-550+rnd()*1500,z=-1800+rnd()*2040;const h=course.height(x,z);if(h<8&&!(z<z0-4&&z>-1610&&h>1)||h<9&&x>410&&z>-1480)continue;if(z>-1546&&z<z0||!free(x,z,3.4))continue;const k=rnd();tree(k<.14?blossom:k<.6?green:pine,x,z,1.15+rnd()*1.05,pick(k<.14?pinks:greens));}
 W.roadside(scene,course,Q,(x,z,r)=>r<=.1?course.nearest(x,z).dist>12:clear(x,z,r),[[['운동장','체육관'],22,2.7,.1,'flag',['#ff6a3c','#5b8cff','#ffd23c','#3ddc97'],{even:1,face:1,r:.1}],[['운동장','소망관','믿음관','사랑관'],7,1.8,7,'bush',['#6f9a55','#5f8a4a','#7fae62'],{r:1,p:.7,size:1.8}],[['사랑관','소망관','믿음관','급식실','정문'],12,1.6,4,'bloom',['#ffffff','#ffd24a','#ff9cc0'],{size:1.5,r:.9}],[['한강공원'],9,2.2,8,'bush',['#5f8a6a','#6f9a78','#54805f'],{r:1,p:.7,size:1.8}]],{gain:1.5});
 F.plant(scene,blossom,green,pine);
 const tufts=[];for(let i=0;i<2600*Q.detail;i++){const d=gateD+rnd()*(lap-gateD),q=course.at(d);if(q.name==='운동장')continue;const p=side(q,(rnd()<.5?-1:1)*(E(q)+.7+rnd()*6),0);tufts.push({x:p.x,z:p.z,y:course.height(p.x,p.z)-.03,s:.55+rnd()*.7,ry:rnd()*6});}F.grass(campus,tufts);
 /* 학교: 1코스와 같은 건물에 불을 켠다 */
 const first=C.makeCourse(0),shift=gateD-first.path.find(p=>p.name==='정문').d,school=S.build(campus,course,Q,{clear},{night:.85,title:'서울 그랑프리',shift,front:scene,arrow:{min:.0135,out:.35,every:9,glow:.75}});
 for(const [x,z] of [[-118,-60],[92,-60],[-118,-190],[92,-190]]){const y=course.height(x,z);bag('paint',x,z).cyl('#8f97b5',x,y+8,z,.3,16,8,.2).box('#59617e',x,y+16.3,z,4.4,2.2,.5,Math.atan2(-12-x,-126-z));for(let i=0;i<8;i++){const a=Math.atan2(-12-x,-126-z),o=(i%4-1.5)*1.05;bag('lit',x,z).box('#f2f6ff',x+Math.cos(a)*o+Math.sin(a)*.3,y+15.8+(i>>2)*1,z-Math.sin(a)*o+Math.cos(a)*.3,.85,.8,.12,a);}}
 {const flood=[];for(const q of track)if(q.name==='운동장'&&q.d%22<2)flood.push({x:q.x,z:q.z,y:q.h+.2,ry:Math.atan2(q.tx,q.tz),rx:-Math.atan(q.slope)});A.glowPools(campus,flood,34,'#9fb4e0');}
 /* 길가 응원 */
 const zones=(a,b,n)=>{for(let d=a;d<b;d+=1/(n*Q.crowd))for(const s of [-1,1]){const q=course.at(d+rnd()),p=side(q,s*(E(q)+.8+rnd()*1.2),0);if(rnd()<.2||zebra.some(k=>Math.abs(k-d)<5))continue;person(p.x,q.h+.06,p.z,Math.atan2(q.tz*s,-q.tx*s));}};
 zones(course.start+50,course.start+150,.4);for(const d of zebra)zones(d-24,d+24,.8);zones(gateD-70,gateD-16,.6);const time={value:0};S.cheer(scene,people,time);
 A.wiring(scene,wires,'#171a30');A.wiring(river,cables,'#a9c4ff');A.glowPools(scene,pools,15);A.glowPools(scene,cool,16,'#8fb0ff');flush();
 const towers=[...blocks].map(([k,B])=>add(B.geometry(),facades[+k[0]],{receive:false}));
 /* 불꽃놀이: 한강 위와 급식실 위 */
 const burst=(list,to)=>{const P=[],O=[],L=[],H=[],r=rng(12),c=new T.Color(),n=Math.round(110+130*Q.detail);for(const [x,y,z,s,h] of list){const ph=r();for(let i=0;i<n;i++){const u=1-2*(i+.5)/n,a=i*2.39996,q=Math.sqrt(1-u*u),k=s*(.85+r()*.3);P.push(Math.cos(a)*q*k,u*k,Math.sin(a)*q*k);O.push(x,y,z);c.setHSL((h+(i%5?0:.12))%1,.95,.66);L.push(c.r,c.g,c.b);H.push(ph);}}
  const g=new T.BufferGeometry();for(const [k,a,s] of [['position',P,3],['origin',O,3],['tint',L,3],['phase',H,1]])g.setAttribute(k,new T.Float32BufferAttribute(a,s));const m=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time},vertexShader:'uniform float time;attribute vec3 origin,tint;attribute float phase;varying vec4 c;void main(){float t=fract(time/3.4+phase);vec3 p=origin+position*(1.-exp(-4.*t))-vec3(0.,16.*t*t,0.);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(2300./-m.z,2.5,13.);c=vec4(tint,pow(1.-t,1.6)*step(.02,t));}',fragmentShader:'varying vec4 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c.rgb*2.2,c.a*smoothstep(.5,.05,d));}'}));m.frustumCulled=false;m.renderOrder=3;to.add(m);};
 burst([[250,105,-1340,38,.02],[360,130,-1300,46,.13],[470,112,-1360,40,.6],[880,120,-1330,46,.8],[1010,100,-1310,38,.45]],river);
 const party=new T.Group();scene.add(party);burst([[-70,96,-450,26,.05],[-20,112,-470,32,.15],[40,100,-455,28,.55],[90,118,-480,30,.85]],party);
 /* 전조등 */
 const head=new T.SpotLight('#ffe9c4',0,85,.46,.75,1.25);scene.add(head,head.target);
 // 나무와 사람도 멀면 그리지 않는다
 // 휴대폰에서는 작은 것일수록 가까이서만 그리고, 밤안개를 당겨 사라지는 자리를 가린다
 const lite=(Q.near||1)<1,herd=[];let reach=1;scene.traverse(o=>{if(!o.isInstancedMesh||!o.frustumCulled)return;o.computeBoundingSphere();const s=o.boundingSphere;let far=o.castShadow?330:620;if(lite){o.geometry.computeBoundingSphere();far=clamp(o.geometry.boundingSphere.radius*62,70,300);o.castShadow=false;o.matrixAutoUpdate=false;}herd.push([o,s.center,s.radius,far]);});
 if(lite){scene.fog.near=130;scene.fog.far=950;for(const m of towers){m.geometry.computeBoundingSphere();const s=m.geometry.boundingSphere;herd.push([m,s.center,s.radius,520]);m.matrixAutoUpdate=false;}
  // 학교 간판과 창틀처럼 한 장씩 붙은 것도 크기에 맞는 거리에서만 그린다
  scene.updateMatrixWorld(true);for(const o of [...scene.children,...campus.children]){if(!o.isMesh||!o.frustumCulled||!o.matrixAutoUpdate)continue;o.castShadow=o.matrixAutoUpdate=false;o.geometry.computeBoundingSphere();const s=o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);herd.push([o,s.center,s.radius,clamp(s.radius*22,110,460)]);}}
 const horizon=W.skyline(scene,look);let clock=0;
 return {sun,hemi,sky,lean:lite?()=>{reach=.6;}:null,steam:school.steam,homes,city,tick(dt){time.value+=dt;school.update(dt);},update(dt,focus,cam){clock+=dt;F.wind.value+=dt;sky.mat.uniforms.time.value+=dt;horizon.position.set(cam.x*.92,0,cam.z*.92);follow(focus);
  wave.offset.set(clock*.012,clock*.02);jet.offset.y=-clock*.9;deco.update(dt);const u=(clock/46)%2,k=smooth(u<1?u:2-u);metro.position.set(RX,13,mix(rail[0]+20,rail[1]-90,k));
  cull(cam,reach);for(const [o,c,R,far] of herd)o.visible=Math.hypot(c.x-cam.x,c.z-cam.z)<R+far*reach;const d=focus.d??course.show;river.visible=d<t0-(river.visible?0:8);
campus.visible=d>t1+(campus.visible?0:8);
party.visible=d>course.finish-520;
  if(focus.yaw!==undefined){const s=Math.sin(focus.yaw),c=Math.cos(focus.yaw);head.intensity=260;head.position.set(focus.x+s*1.6,focus.y+1.5,focus.z+c*1.6);head.target.position.set(focus.x+s*24,focus.y+(focus.pitch?0:0)+.2+Math.sin(Math.atan(course.at(d).slope))*24,focus.z+c*24);}else head.intensity=0;}};
}
root.RallyGrand={lots,build};
})(typeof globalThis==='object'?globalThis:this);
