/* 메인 화면의 정비소. 코스와 따로 한 번만 짓고, 열린 문 밖에는 등교 랠리의 아침 풍경이 보인다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,W=15,D=12,H=7.4,DOOR=6.2,UP=5.3; // 반폭, 반깊이, 높이, 문 반폭, 문 높이
/* 문 밖: 벚꽃길, 출발 문, 학교 */
function outdoors(Q){
 const G=root.RallyWorld,S=root.RallySchool,s=new T.Scene(),look=G.sky(s),{sun,follow}=G.lights(s,{shadow:Q.shadow,shadowRange:60}),tex=G.textures(Q.tex/2),rnd=K.seeded(17),track=[];
 for(let i=0;i<80;i++){const z=-D-i*2,x=-Math.pow(i/79,2)*34,dx=-68*i/6241,l=Math.hypot(dx,2);track.push({x,z,h:0,slope:0,d:i*2,half:6.4,tx:dx/l,tz:-2/l,surface:'road'});}
 const way={track,margin:.8,at:d=>track[Math.min(79,Math.round(d/2))]},mesh=(g,m)=>{const o=new T.Mesh(g,m);o.receiveShadow=true;s.add(o);return o;};
 const lawn=new T.PlaneGeometry(700,500);lawn.rotateX(-Math.PI/2);for(let i=0,U=lawn.attributes.uv;i<U.count;i++)U.setXY(i,U.getX(i)*90,U.getY(i)*64);mesh(lawn,K.std({...tex.grass,roughness:1})).position.set(0,-.08,-200);
 mesh(G.ribbon(way,[q=>[-q.half,0],q=>[0,.05],q=>[q.half,0]],0,(o,d)=>[o/7,d/7]),K.std({...tex.road,roughness:.85}));
 const b=new K.Bag();for(let i=9;i<76;i+=5){const q=track[i];b.box('#e8d28a',q.x,.08,q.z,.18,.02,3.4,Math.atan2(q.tx,q.tz));}for(let k=0;k<2;k++)for(let i=0;i<13;i++)b.box((i+k)%2?'#1b1b1f':'#f6f6f2',i-6,.08,-39-k,1,.02,1);
 const kinds=G.fenceKinds();for(const k of ['dirt','brick'])kinds[k].map.dispose();G.fence(s,{track:track.slice(4),margin:.8},{road:kinds.road},()=>'road');
 const st=S.stage(s,way);st.gateAt(26,(g,e)=>{st.truss(g,e,'#e2432f');st.board(g,'서광 랠리   START',15,1.7,7.5,0,{w:1024,h:116,bg:'#e2432f',size:88});});
 // 학교 두 채
 const tile=o=>S.wallTile(o),hall=(x,z,w,h,d,ry,mat,trim,name)=>{const g=new T.Group();g.position.set(x,0,z);g.rotation.y=ry;s.add(g);for(const [len,dx,dz,r] of [[w,0,d/2,0],[d,w/2,0,Math.PI/2],[d,-w/2,0,-Math.PI/2]]){const p=new T.PlaneGeometry(len,h),U=p.attributes.uv,n=Math.max(1,Math.round(len/7.6))/2;for(let i=0;i<U.count;i++)U.setXY(i,U.getX(i)*n,U.getY(i)*4);const m=new T.Mesh(p,mat);m.position.set(dx,h/2,dz);m.rotation.y=r;m.castShadow=m.receiveShadow=true;g.add(m);}
  const c=new K.Bag();c.box(trim,0,h+.5,0,w+.8,1.4,d+.8);for(let f=1;f<4;f++)c.box('#e9e4d6',0,h*f/4,d/2+.15,w+.4,.28,.4);for(let x1=-w/2;x1<=w/2+.1;x1+=w/6)c.box('#ddd6c6',x1,h/2,d/2+.15,.7,h,.4);c.box('#dfe0da',w*.28,h+3,0,8,4,6);g.add(c.mesh(K.paint()));const l=new T.Mesh(new T.PlaneGeometry(w*.46,4),K.std({map:K.sign(name,{w:1024,h:136,bg:'#f4f0e4',fg:'#1c3f73',size:104})}));l.position.set(0,h-1.8,d/2+.5);g.add(l);};
 hall(16,-118,66,18,15,-.12,tile({wall:'#efdfb6',band:'#4f8f95',seed:6}),'#5f8b72','서울관광고등학교');hall(-66,-122,44,15,14,.42,tile({wall:'#a4513e',band:'#d9c9b0',brick:true,seed:8}),'#e0d3bb','믿음관');
 s.add(b.mesh(K.paint({polygonOffset:true,polygonOffsetFactor:-2})));
 const pinks=['#ffd9e4','#ffc6d8','#ffe6ec','#f9b9cf'],greens=['#8fb25a','#a9bf62','#789f4e'],blossom=[],green=[],pine=[],tufts=[],pick=l=>l[Math.floor(rnd()*l.length)];
 for(let i=6;i<78;i+=4)for(const k of [-1,1]){const q=track[i],o=k*(11+rnd()*2.5);blossom.push({x:q.x+o,z:q.z,y:-.1,s:1.15+rnd()*.5,ry:rnd()*6,color:pick(pinks)});}
 for(let i=0;i<90;i++){const k=rnd()<.5?-1:1,z=-24-rnd()*150,x=k*(24+rnd()*95)-Math.pow(-z/160,2)*30;if(z<-100&&x>-95&&x<56)continue;(i%5<2?blossom:i%5<4?green:pine).push({x,z,y:-.1,s:1.2+rnd(),ry:rnd()*6,color:pick(i%5<2?pinks:greens),far:z<-90});}
 for(let i=0;i<700*Math.max(.4,Q.detail);i++){const q=track[Math.floor(rnd()*60)],o=(rnd()<.5?-1:1)*(7.6+rnd()*rnd()*14);tufts.push({x:q.x+o,z:q.z,y:-.1,s:.6+rnd()*.7,ry:rnd()*6});}
 const F=G.flora(Q);F.plant(s,blossom,green,pine);F.grass(s,tufts);
 const time={value:0},people=[[],[]],tops=['#f7f7f2','#2f5fa8','#e2553d','#ffcf3f','#38a169','#f08bb0'];for(let i=6;i<34;i++)for(const k of [-1,1])if(rnd()<.62&&Math.abs(i-13)>1){const q=track[i];people[rnd()<.6?0:1].push({x:q.x+k*(8.4+rnd()*.8),z:q.z+rnd(),y:-.05,s:.95+rnd()*.13,ry:-k*1.57+(rnd()-.5)*.5,color:pick(tops)});}S.cheer(s,people,time);
 G.skyline(s);follow({x:0,y:0,z:-52});sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
 return {scene:s,update(dt){time.value+=dt;F.wind.value+=dt;look.mat.uniforms.time.value+=dt;}};
}
// 벽과 지붕의 무늬가 늘어나지 않게 실제 길이로 입힌다
const worldUV=(g,k)=>{const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<P.count;i++){const x=Math.abs(N.getX(i)),y=Math.abs(N.getY(i));U.setXY(i,(x>.5?P.getZ(i):P.getX(i))/k,(y>.5?P.getZ(i):P.getY(i))/k);}return g;};
function tyre(){const w=.13,p=[[.2,-w],[.33,-w*1.02],[.365,-w*.78]];for(const x of [-.6,-.2,.2,.6])p.push([.368,w*(x-.14)],[.368,w*(x+.12)],[.352,w*(x+.14)],[.352,w*(x+.24)]);p.push([.365,w*.8],[.33,w*1.02],[.2,w]);const b=new K.Bag();b.add(new T.LatheGeometry(p.map(([r,y])=>new T.Vector2(r,y)),26),'#1d1e21');
 b.add(new T.CylinderGeometry(.205,.205,w*1.7,22,1,true),'#8d949b');b.add(new T.TorusGeometry(.2,.014,5,22),'#e4e8ec',K.M(0,w*.95,0,0,1,1,1,Math.PI/2));for(let i=0;i<5;i++)b.box('#cfd5da',Math.cos(i*1.2566)*.1,w*.62,Math.sin(i*1.2566)*.1,.2,.035,.055,-i*1.2566);b.cyl('#eef1f3',0,w*.62,0,.055,.05,12);return b.geometry();}
function tools(){return K.texture(K.canvas(1024,400,g=>{g.fillStyle='#d9b27a';g.fillRect(0,0,1024,400);g.fillStyle='rgba(70,40,10,.4)';for(let y=14;y<400;y+=22)for(let x=14;x<1024;x+=22){g.beginPath();g.arc(x,y,2.6,0,7);g.fill();}
 const draw=(ink,dx)=>{g.save();g.translate(dx,dx);g.strokeStyle=g.fillStyle=ink;g.lineCap='round';for(let i=0;i<9;i++){const x=60+i*44,l=190-i*13;g.strokeStyle=ink||'#c9d0d6';g.lineWidth=13-i*.6;g.beginPath();g.moveTo(x,60);g.lineTo(x,60+l);g.stroke();g.lineWidth=7;for(const y of [46,72+l]){g.beginPath();g.arc(x,y,13-i*.5,y<60?-.9:2.2,y<60?4:7.1);g.stroke();}}
  for(let i=0;i<5;i++){const x=500+i*40;g.fillStyle=ink||['#e2432f','#ffc53a','#2f6fd0','#2f9a5a','#e2432f'][i];g.beginPath();g.roundRect(x-10,46,20,72,8);g.fill();g.fillStyle=ink||'#c9d0d6';g.fillRect(x-3.5,118,7,92-i*8);}
  g.fillStyle=ink||'#7a4a26';g.fillRect(738,84,16,180);g.fillStyle=ink||'#59616a';g.fillRect(706,54,82,36);g.fillStyle=ink||'#b9c1c8';g.beginPath();g.moveTo(838,60);g.lineTo(980,60);g.lineTo(980,82);g.lineTo(838,120);g.fill();g.fillStyle=ink||'#e2432f';g.beginPath();g.roundRect(808,56,40,72,8);g.fill();
  g.strokeStyle=ink||'#e08a22';g.lineWidth=13;g.beginPath();g.arc(900,250,62,0,7);g.stroke();g.lineWidth=9;g.beginPath();g.arc(900,250,42,0,7);g.stroke();for(let i=0;i<10;i++){g.fillStyle=ink||'#aeb6bd';g.beginPath();g.arc(70+i*60,340,18-i*.9,0,7);g.fill();g.fillStyle=ink||'#3a4046';g.beginPath();g.arc(70+i*60,340,9-i*.5,0,7);g.fill();}g.restore();};
 draw('rgba(60,35,10,.35)',7);draw('',0);}),{repeat:false});}
const stripes=()=>K.texture(K.canvas(128,128,g=>{g.fillStyle='#ffc21f';g.fillRect(0,0,128,128);g.fillStyle='#1b1c20';for(let i=-1;i<2;i++){g.beginPath();g.moveTo(i*128,128);g.lineTo(i*128+64,128);g.lineTo(i*128+192,0);g.lineTo(i*128+128,0);g.fill();}}));
function build(renderer,Q){
 const scene=new T.Scene(),out=outdoors(Q),rnd=K.seeded(5),fine=!!Q.post,solid=new K.Bag(),steel=new K.Bag(),gloss=new K.Bag(),lamp=new K.Bag(),add=(g,m,x=0,y=0,z=0,ry=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.y=ry;o.receiveShadow=true;scene.add(o);return o;};
 /* 벽과 지붕 */
 const block=K.surface(Q.tex,(u,v)=>{const R=8,row=Math.floor(v*R),x=u*4+(row%2)*.5,cx=Math.floor(x),e=Math.min((x-cx)*2,(1-x+cx)*2,v*R-row,1-v*R+row),a=K.fbm(u,v,7,5,71),b=K.fbm(u,v,60,2,73),id=K.noise((cx%4)*3.7+.5,row*2.3+.5,997,5),k=.70+a*.16+id*.05+(b-.5)*.07;return e<.045?[k*.80,k*.78,k*.75,.25]:[k,k*.985,k*.95,.6+b*.15];},.35);
 const sheet=K.surface(Q.tex,(u,v)=>{const a=K.fbm(u,v,6,4,81),w=Math.sin(u*K.TAU*12)*.5+.5,k=.55+a*.12+w*.1;return [k*.93,k*.98,k*1.04,w];},.5);
 const wall=new K.Bag(),roof=new K.Bag();wall.box('#fff',0,H/2,D+.15,W*2+.6,H,.3);for(const s of [-1,1]){wall.box('#fff',s*(W+.15),H/2,0,.3,H,D*2+.6);wall.box('#fff',s*(W+DOOR)/2,H/2,-D-.15,W-DOOR,H,.3);}wall.box('#fff',0,(H+UP)/2,-D-.15,DOOR*2,H-UP,.3);roof.box('#aeb7bf',0,H+.15,0,W*2+.6,.3,D*2+.6);
 const wm=add(worldUV(wall.geometry(),1.6),K.std({...block,roughness:.9})),rm=add(worldUV(roof.geometry(),3),K.std({...sheet,roughness:.6,metalness:.3}));wm.castShadow=rm.castShadow=true;
function foot(o,k=.24){
 const g=o.geometry,p=g.attributes.position;
 let c=g.attributes.color;
 if(!c){c=new T.BufferAttribute(new Float32Array(p.count*3).fill(1),3);
  g.setAttribute('color',c)}
 for(let i=0;i<p.count;i++){
  const a=1-k*Math.max(0,1-Math.max(0,p.getY(i))/.45);
  c.setXYZ(i,c.getX(i)*a,c.getY(i)*a,c.getZ(i)*a);
 }
 o.material.vertexColors=true;
}
foot(wm,.09);
 // 허리 높이까지 남색 칠과 노란 줄
 const band=(x,z,w,d)=>{solid.box('#1d3a69',x,.62,z,w,1.24,d);solid.box('#ffc53a',x,1.29,z,w,.1,d);};band(0,D-.01,W*2,.05);for(const s of [-1,1]){band(s*(W-.01),0,.05,D*2);band(s*(W+DOOR)/2,-D+.01,W-DOOR,.05);}
 // 기둥, 트러스, 등
 for(const x of [-W+.25,W-.25])for(const z of [-8,-2.6,2.8,8.2]){for(const o of [-.13,.13])steel.box('#5d6b7b',x,H/2,z+o,.3,H,.05);steel.box('#5d6b7b',x,H/2,z,.06,H,.24);}
 for(const z of [-8,-2.6,2.8,8.2]){steel.box('#66758a',0,H-.25,z,W*2,.16,.2);steel.box('#66758a',0,H-1.2,z,W*2,.14,.18);for(let i=0;i<20;i++)steel.box('#7a899b',-W+.75+i*1.5,H-.72,z,.07,1.2,.07,0,0,i%2?.92:-.92);}
 for(const z of [-5.3,.1,5.5])for(const x of [-9.5,-3.2,3.2,9.5]){lamp.box(Math.abs(x)>8?'#c8e6ff':'#fff4dc',x,5.86,z,2.7,.05,.3);solid.box('#e9ecee',x,5.94,z,2.9,.1,.44);for(const o of [-1.1,1.1])steel.cyl('#30363d',x+o,6.7,z,.012,1.5,4);}
 steel.cyl('#c6ccd2',0,H-1.55,-D+.5,.34,DOOR*2+.4,18,.34,0,Math.PI/2);for(let i=0;i<5;i++)steel.box('#b9c2ca',0,UP+.42-i*.17,-D+.42,DOOR*2,.15,.05); // 말아 올린 셔터
 // 배관과 높은 창
 for(const [y,c] of [[4.9,'#e2432f'],[5.15,'#3d7fd0']])steel.cyl(c,0,y,D-.2,.05,W*2-.4,8,.05,0,Math.PI/2);for(let i=0;i<4;i++){const z=-7.6+i*5;for(const o of [-1.05,0,1.05])solid.box('#39434f',W-.05,4.7,z+o,.1,1.7,.07);for(const y of [3.85,4.7,5.55])solid.box('#39434f',W-.05,y,z,.1,.07,2.17);lamp.box('#cfe6ff',W-.02,4.7,z,.04,1.66,2.1);}
 /* 바닥: 윤이 나는 회색 칠, 노란 선, 가운데 둥근 작업 자리 */
 const epoxy=K.surface(Q.tex,(u,v)=>{const a=K.fbm(u,v,4,5,91),b=K.fbm(u,v,80,2,93),[d]=K.cells(u,v,5,95),k=.40+a*.12+(b-.5)*.04-Math.max(0,.16-d)*.5;const grain=Math.max(.02,Math.min(.92,a*.3+b*.2+.036*Math.sin(2*Math.PI*(u*37+v*3))));
return [k*.97,k,k*1.03,grain];},.06),fg=new T.PlaneGeometry(W*2,D*2+1,fine?1:60,fine?1:50);fg.rotateX(-Math.PI/2);for(let i=0,U=fg.attributes.uv;i<U.count;i++)U.setXY(i,U.getX(i)*5,U.getY(i)*4.1);const fm=K.std({...epoxy,roughness:.34}),floor=add(fg,fm);
if(!fine){
 const p=fg.attributes.position,c=new T.BufferAttribute(new Float32Array(p.count*3),3);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  const a=.12*Math.exp(-(((Math.abs(x)-4.5)/1.35)**4+(z/.65)**2));
  c.setXYZ(i,1+a*.89,1+a,1+a*1.1);
 }
 fg.setAttribute('color',c);fm.vertexColors=true;
}
 const paintM=K.paint({roughness:.45,polygonOffset:true,polygonOffsetFactor:-2}),lines=new K.Bag(),ring=(a,b,c,y)=>lines.add(new T.RingGeometry(a,b,72).rotateX(-Math.PI/2),c,K.M(0,y,0));ring(3.5,3.62,'#ffc53a',.006);const bandN=lines.c.length/3;ring(0,3.5,'#2b3036',.004);
 for(const x of [-9,9])lines.box('#ffc53a',x,.003,0,.12,.006,18);for(const z of [-9,9])lines.box('#ffc53a',0,.003,z,18.12,.006,.12);for(const s of [-1,1])for(let i=0;i<5;i++)lines.box(i===2?'#a6a79d':'#f2f2ee',s*(4.4+i*.75),.003,-7.4,.42,.006,i===2?1.82:2.2);const lm=lines.mesh(paintM,{cast:false});scene.add(lm);
let keyLast=-1;
function accent(n,mode,level){
 const id=n*1000+(mode==='time'?100:0)+level*10+root.RallyPhysics.CARS.indexOf(show.spec);
 if(id===keyLast)return;
 keyLast=id;
 const v=lm.geometry.attributes.color;
 const c=new T.Color('#ffc53a').lerp(new T.Color(
  ['#53b7ff','#ff895c','#878cff','#ff99da','#58e2ee','#ff6653','#6dea91'][n]),.25);
 c.lerp(new T.Color(show.spec.color),.09);
 c.multiplyScalar(mode==='time'?1.12:1+.04*level);
 for(let i=0;i<bandN;i++)v.setXYZ(i,c.r,c.g,c.b);
 v.needsUpdate=true;
 key.intensity=150+(mode==='time'?3:level*2);
}
 const decal=(w,h,tex,x,y,z,ry,flat)=>{const o=add(flat?new T.PlaneGeometry(w,h).rotateX(-Math.PI/2):new T.PlaneGeometry(w,h),K.std({map:tex,transparent:!!flat,roughness:.55,polygonOffset:true,polygonOffsetFactor:-3}),x,y,z,ry);return o;};
 decal(7,1.5,K.texture(K.canvas(1024,220,g=>{g.fillStyle='rgba(255,197,58,.92)';g.font=K.font(170);g.textAlign='center';g.textBaseline='middle';g.fillText('서광 랠리 17',512,118);}),{repeat:false}),0,.012,6.6,Math.PI,true);
 const shade=add(new T.PlaneGeometry(4.2,6.4).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:K.texture(K.canvas(128,128,g=>{const r=g.createRadialGradient(64,64,8,64,64,63);r.addColorStop(0,'rgba(0,0,0,.85)');r.addColorStop(.55,'rgba(0,0,0,.5)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,128,128);}),{repeat:false}),transparent:true,depthWrite:false}),0,.016,0);
function contact(t){
 const map=shade.material.map,g=map.image.getContext('2d');
 g.clearRect(0,0,128,128);
 function spot(x,y,w,h,a){
  g.save();g.translate(x,y);g.scale(w,h);
  const b=g.createRadialGradient(0,0,0,0,0,1);
  b.addColorStop(0,'rgba(0,0,0,'+a+')');
  b.addColorStop(.6,'rgba(0,0,0,'+a*.54+')');
  b.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=b;g.fillRect(-1,-1,2,2);g.restore();
 }
 spot(64,64,61,62,.67);
 const kx=128/(4.2*shade.scale.x),kz=128/(6.4*shade.scale.z);
 for(const s of [-1,1])for(const z of [t.fw,t.rw])
  spot(64+s*t.wx*kx,64+z*kz,.29*kx,.45*kz,.84);
 map.needsUpdate=true;
}
 /* 뒷벽: 간판, 공구판, 작업대, 공구함, 사물함 */
 decal(11,1.5,K.sign('서광 랠리 정비소',{w:1024,h:140,bg:'#14284b',fg:'#fffaf0',size:104,stripe:'#ffc53a'}),0,5.95,D-.24,Math.PI).castShadow=true;decal(6.2,2.4,tools(),-1.2,2.75,D-.1,Math.PI);
 const chest=(x,z,ry,c,n=5,w=1.5)=>{const g=new K.Bag();g.box(c,0,.62,0,w,.98,.62);g.box('#22262b',0,1.13,0,w+.04,.05,.66);for(let i=0;i<n;i++){const y=.24+i*.92/n+.02;g.box('#15181b',0,y+.44/n,-.312,w-.08,.012,.01);g.box('#dfe4e8',0,y+.3/n,-.335,w*.7,.022,.04);}for(const a of [-1,1])for(const b of [-1,1])g.cyl('#1b1c1f',a*(w/2-.14),.07,b*.2,.07,.05,10,.07,0,Math.PI/2);gloss.add(g.geometry(),'#fff',K.M(x,0,z,ry));g.c.forEach((v,i)=>{gloss.c[gloss.c.length-g.c.length+i]=v;});};
 chest(4.1,D-.5,0,'#d8321f');chest(5.75,D-.5,0,'#d8321f',7);chest(7.4,D-.5,0,'#1f5fc4',4);chest(-6.4,-9.9,-2.2,'#d8321f',6,1.1);
 solid.box('#9a6a3c',-1.2,.96,D-.62,6,.09,1);for(const x of [-4.05,-1.2,1.65])for(const z of [-1,-.25])steel.box('#48525d',x,.46,D+z,.09,.92,.09);steel.box('#48525d',-1.2,.3,D-.62,5.8,.05,.8);
 gloss.box('#2a5ea8',.9,1.12,D-.85,.3,.22,.42);steel.box('#aab2b9',.9,1.24,D-1.05,.34,.12,.1);for(let i=0;i<5;i++)gloss.cyl(['#e2432f','#ffc53a','#f4f4f0','#2f9a5a','#1f5fc4'][i],-3.7+i*.27,1.14,D-.35,.09,.28,14);gloss.box('#e2432f',-1.9,1.12,D-.65,.6,.24,.3);steel.box('#c8ced4',-1.9,1.28,D-.65,.34,.03,.04);for(let i=0;i<4;i++)solid.box(['#c49a62','#b98a50'][i%2],-3.6+i*1.3,.46,D-.6,.8,.28,.5);
 for(let i=0;i<5;i++){const x=-6.1-i*.72;gloss.box(i%2?'#dfe3e6':'#ffc53a',x,1.02,D-.36,.7,2,.6);for(let k=0;k<4;k++)solid.box('#3b434c',x,1.78-k*.05,D-.67,.36,.014,.01);solid.box('#3b434c',x+.24,1.05,D-.68,.03,.16,.03);}
 decal(1.6,2.1,K.texture(K.canvas(300,400,g=>{g.fillStyle='#22402f';g.fillRect(0,0,300,400);g.strokeStyle='#b98a50';g.lineWidth=16;g.strokeRect(0,0,300,400);g.fillStyle='#fff6dc';g.textAlign='center';g.font=K.font(38);g.fillText('오늘의 정비',150,66);g.textAlign='left';g.font=K.font(27,700);['타이어 공기 넣기 ✓','오일 갈기 ✓','브레이크 보기 ✓','안전벨트 매기!','급식 먹고 출발'].forEach((t,i)=>{g.fillStyle=i===3?'#ffd45c':'#eef4ea';g.fillText(t,28,132+i*56);});}),{repeat:false}),3.55,2.95,D-.1,Math.PI);
 /* 오른쪽 벽: 여분 타이어 선반과 쌓아 둔 타이어 */
 const up=tyre(),flat=up.clone();up.rotateX(Math.PI/2);const rack=[],pile=[];for(let k=0;k<3;k++){const y=.42+k*1.02;for(const z of [-9.6,-6.4,-3.2,0])for(const o of [-.38,.38])steel.box('#e2662a',W-.85+o,1.6,z,.08,3.2,.08);for(const o of [-.26,.26])steel.box('#8a949e',W-.85+o,y-.05,-4.8,.07,.07,9.7);for(let i=0;i<30;i++)if(rnd()<.94)rack.push({x:W-.85,y:y+.34,z:-9.3+i*.31,s:1+rnd()*.05});}
 for(const [x,z,n] of [[12.9,2,6],[13.5,3.1,4],[12.7,4,5],[-7.6,-10.7,5],[-8.6,-10.4,3],[7.7,-10.6,6],[8.7,-10.7,4],[10.4,10.6,5],[11.3,10.9,7],[12.2,10.5,3]])for(let i=0;i<n;i++)pile.push({x:x+(rnd()-.5)*.05,y:.13+i*.262,z:z+(rnd()-.5)*.05,ry:rnd()*6});
 const rub=K.paint({roughness:.62,metalness:.08});K.scatter(scene,up,rub,rack,{cell:60});K.scatter(scene,flat,rub,pile,{cell:60});
 /* 왼쪽: 두 기둥 리프트에 올린 차, 엔진 크레인 */
 for(const z of [-.4,3.4]){gloss.box('#1f5fc4',-11.6,2,z,.42,4,.34);steel.box('#aab2b9',-11.6,.03,z,1.26,.06,1.02);}gloss.box('#1f5fc4',-11.6,4.05,1.5,.3,.22,4.1);
 {const x=-12.4,z=-6.4;gloss.box('#ffc53a',x,.12,z-.5,.1,.1,1.9);gloss.box('#ffc53a',x,.12,z+.5,.1,.1,1.9);gloss.box('#ffc53a',x,1.1,z,.14,2.1,.14);gloss.box('#ffc53a',x+.75,2.25,z,1.9,.13,.13,0,0,.16);steel.cyl('#c9d0d6',x+.4,1.6,z,.05,1.1,10,.05,0,-.6);steel.cyl('#8a939b',x+1.6,1.95,z,.012,.9,5);
  solid.box('#4c545c',x+1.6,1.05,z,.62,.5,.8);for(const s of [-1,1]){gloss.box('#d8321f',x+1.6+s*.24,1.38,z,.2,.18,.74,0,0,-s*.5);for(let i=0;i<4;i++)steel.cyl('#b9a184',x+1.6+s*.4,1.2,z-.27+i*.18,.035,.3,7,.035,0,s*.9);}steel.cyl('#22262b',x+1.6,1.05,z-.45,.17,.06,18,.17,Math.PI/2);solid.box('#2c3238',x+1.6,.7,z,.5,.24,.6);}
 // 드럼통, 압축기, 가스통, 소화기, 고깔, 잭
 for(const [x,z,c] of [[-13.6,8.2,'#1f5fc4'],[-12.8,8.9,'#d8321f'],[-13.7,9.5,'#2f9a5a'],[-13.9,-10.6,'#d8321f'],[-13.2,-11,'#ffc53a'],[13.9,-10.9,'#1f5fc4']]){gloss.cyl(c,x,.45,z,.3,.9,24);for(const y of [.03,.3,.6,.88])gloss.cyl(c,x,y,z,.315,.035,24);solid.cyl('#22262b',x+.12,.91,z,.04,.03,10);}
 gloss.cyl('#d8321f',13.2,.75,6.4,.38,1.5,22,.38,Math.PI/2);for(const s of [-1,1])gloss.add(new T.SphereGeometry(.38,18,10),'#d8321f',K.M(13.2,.75,6.4+s*.75,0,1,1,.5));solid.box('#30363d',13.2,1.28,6.2,.42,.34,.6);steel.cyl('#c9d0d6',13.2,1.35,6.75,.13,.3,14);for(const s of [-1,1])solid.box('#30363d',13.2,.2,6.4+s*.5,.6,.4,.08);
 for(let i=0;i<3;i++){const x=9.7+i*.42;gloss.cyl(['#2f9a5a','#8a949e','#2f9a5a'][i],x,.78,-D+.5,.17,1.5,18);gloss.add(new T.SphereGeometry(.17,16,8),['#2f9a5a','#8a949e','#2f9a5a'][i],K.M(x,1.53,-D+.5));steel.cyl('#d9b25a',x,1.76,-D+.5,.04,.16,8);}
 for(const x of [-6.9,6.9]){gloss.cyl('#d8321f',x,1.9,-D+.16,.1,.5,16);solid.cyl('#1b1c1f',x,2.2,-D+.16,.035,.12,8);}
 for(const [x,z] of [[-5.5,-10.8],[5.6,-10.8],[-10,9.6],[9.9,-7.4]]){solid.box('#1f2226',x,.03,z,.44,.05,.44);solid.cyl('#ff6a1f',x,.36,z,.16,.66,18,.03);solid.cyl('#fff',x,.42,z,.113,.14,18,.085);}
 gloss.box('#d8321f',9.7,.17,1.6,1.1,.14,.36,.5);steel.cyl('#22262b',10.35,.62,1.25,.022,1.1,8,.022,0,-.7);steel.cyl('#c9d0d6',9.35,.3,1.8,.08,.1,14);for(const z of [.3,.75]){solid.add(new T.ConeGeometry(.17,.34,4),'#ffc53a',K.M(10.3,.17,z,.78));steel.cyl('#aab2b9',10.3,.4,z,.03,.2,8);}
 // 천장 깃발과 호스 걸이
 const flags=['#e2432f','#ffc53a','#1f5fc4','#2f9a5a','#f4f4f0'],tri=new T.CircleGeometry(.24,3,-Math.PI/2);for(const z of [-9.6,9.8])for(let i=0;i<24;i++)for(const r of [0,Math.PI])solid.add(tri,flags[i%5],K.M(-W+.6+i*1.26,5.15-Math.sin(i/23*Math.PI)*.45,z,r));
 for(const z of [6.6,9])for(let i=0;i<3;i++)gloss.add(new T.TorusGeometry(.3+i*.05,.03,6,26),i?'#1b1c1f':'#e2662a',K.M(W-.15,2.4,z,Math.PI/2));
 const hz=K.std({map:stripes(),roughness:.6});for(const s of [-1,1]){const g=K.BOX.clone(),U=g.attributes.uv;for(let i=0;i<U.count;i++)U.setY(i,U.getY(i)*8);const o=add(g,hz,s*(DOOR+.16),UP/2,-D-.1);o.scale.set(.34,UP,.62);o.castShadow=true;}
 decal(3.4,.8,K.sign('출발은 이쪽 →',{w:512,h:120,bg:'#1f7a4a',size:72}),-10.4,3.2,-D+.03,0);decal(3,1.9,K.texture(K.canvas(480,304,g=>{const s=g.createLinearGradient(0,0,0,304);s.addColorStop(0,'#ff9f6b');s.addColorStop(1,'#ffd9a0');g.fillStyle=s;g.fillRect(0,0,480,304);g.fillStyle='#7c3f63';g.beginPath();g.moveTo(0,210);g.lineTo(120,110);g.lineTo(230,200);g.lineTo(340,90);g.lineTo(480,210);g.lineTo(480,304);g.lineTo(0,304);g.fill();g.fillStyle='#fff';g.font=K.font(62);g.textAlign='center';g.fillText('SEOGWANG',240,262);g.font=K.font(30);g.fillText('RALLY TEAM',240,292);}),{repeat:false}),-W+.04,3.3,6.6,Math.PI/2);
{
 const x=-6.5,z=10.25;
 steel.box('#80919c',x,6.17,z,5.8,.52,.64);
 steel.box('#687b88',-9.22,5.48,z,.36,1.06,.64);
 for(const X of [-8.5,-4.5])steel.box('#475665',X,6.17,z,.065,.56,.68);
 for(const Z of [-.4,3.4])solid.box('#29313c',-11.6,.075,Z,1.12,.03,.88);
 if(fine)for(const X of [-8.5,-4.5]){
  steel.box('#596776',X,6.94,z,.04,.95,.04);
  steel.box('#b1bcc3',X,5.86,z,.10,.04,.73);
 }
}
if(fine&&Q.samples===4)for(const s of [-1,1])
 lamp.box('#c3e7ff',s*14.55,3.92,0,.07,.13,4.6);
{
 const p=[[-7.6,1.14,10.3],[-7.55,.36,9.8],[-7.2,.042,9.3],
  [-6.45,.042,8.6],[-6.95,.042,7.88],[-7.98,.042,8.26],
  [-7.3,.095,8.98],[-6.5,.042,9.14],[-5.92,.042,8.8]];
 const curve=new T.CatmullRomCurve3(p.map(v=>new T.Vector3(...v)));
 solid.add(new T.TubeGeometry(curve,fine?40:24,.032,fine?6:4,false),
  '#28333c',K.M(0,0,0));
 for(const [x,y,z] of [p[0],p[p.length-1]])
  steel.box('#ba8c48',x,y+.012,z,.14,.085,.09);
}
 for(const [b,m] of [[solid,K.paint({roughness:.75})],[steel,K.paint({roughness:.38,metalness:.55})],[gloss,K.paint({roughness:.24,metalness:.08})]]){const o=b.mesh(m);foot(o);scene.add(o);}scene.add(lamp.mesh(new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(2.6,2.6,2.5)}),{cast:false,receive:false}));
 const raised=root.RallyCar.build(root.RallyPhysics.CARS.find(c=>c.id==='bulmat'));raised.update({x:-11.6,y:1.75,z:1.5,pitch:0,yaw:0,roll:0,spin:0,steer:0,speed:0,landed:0,air:0,surface:'road'},0);scene.add(raised.group);
 /* 빛: 문으로 드는 아침 햇살, 천장 등, 작업 자리 위 조명. 그림자는 차가 바뀔 때만 다시 그린다 */
 const sun=new T.DirectionalLight('#ffe2b4',5.2),key=new T.SpotLight('#fff6ea',150,14,.72,.7,2);sun.position.set(-9,15,-24);sun.target.position.set(0,0,-3);Object.assign(sun.shadow.camera,{left:-19,right:19,top:17,bottom:-17,near:2,far:60});sun.shadow.mapSize.set(2048,2048);key.position.set(1.4,6.9,1.6);key.shadow.mapSize.set(1024,1024);
 for(const l of [sun,key]){l.castShadow=true;l.shadow.autoUpdate=false;l.shadow.bias=-.0005;l.shadow.normalBias=.03;l.shadow.radius=3;scene.add(l,l.target);}scene.add(new T.HemisphereLight('#e6eefb','#8a8178',1.55));
 /* 문: 바깥 장면을 따로 그려 문 자리에 비춘다. 반사를 뜰 때는 하늘빛으로 대신한다 */
 const view=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:fine?Q.samples:2}),pane=new T.Mesh(new T.PlaneGeometry(DOOR*2,UP),new T.ShaderMaterial({uniforms:{a:{value:view.texture},px:{value:new T.Vector2(1,1)},far:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;uniform sampler2D a;uniform vec2 px;uniform float far;void main(){vec3 c=far>.5?mix(vec3(.62,.62,.5),vec3(1.5,1.75,2.),smoothstep(.15,.6,v.y)):texture2D(a,gl_FragCoord.xy/px).rgb*1.22;gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`}));pane.position.set(0,UP/2,-D-.2);scene.add(pane);
 /* 바닥 반사: 뒤집은 카메라로 한 번 더 그려 흐리게 비춘다 */
 const glass=fine?new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}):null,mir=new T.PerspectiveCamera(),mat=new T.Matrix4(),dir=new T.Vector3();
 if(glass)for(const m of [fm,paintM])m.onBeforeCompile=s=>{s.uniforms.mir={value:glass.texture};s.uniforms.mirM={value:mat};s.vertexShader='uniform mat4 mirM;varying vec4 mv;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nmv=mirM*modelMatrix*vec4(transformed,1.);');
  s.fragmentShader='uniform sampler2D mir;varying vec4 mv;\n'+s.fragmentShader.replace('#include <opaque_fragment>','vec2 mu=mv.xy/mv.w+normal.xz*.012;vec3 mc=texture2D(mir,mu,1.6).rgb*.6+texture2D(mir,mu,3.4).rgb*.4;outgoingLight+=min(mc,vec3(3.))*(.13+.55*pow(1.-max(dot(normalize(vViewPosition),normal),0.),4.));\n#include <opaque_fragment>');};
 const u=pane.material.uniforms,sight=new T.Frustum(),gate=new T.Box3(new T.Vector3(-DOOR,0,-D-.3),new T.Vector3(DOOR,UP,-D-.1));let show=null;
 // 정비소를 한 바퀴 찍어 차체에 비칠 그림으로 쓴다
 function shine(){u.far.value=1;scene.position.y=-1.3;scene.updateMatrixWorld(true);const pm=new T.PMREMGenerator(renderer),was=scene.environment,rt=pm.fromScene(scene,.015,.1,80);scene.environment=rt.texture;scene.environmentIntensity=1;pm.dispose();scene.position.y=0;scene.updateMatrixWorld(true);u.far.value=0;}
 const stale=()=>{sun.shadow.needsUpdate=key.shadow.needsUpdate=true;};shade.visible=false;stale();shine();shade.visible=true;
const parked47=new Map();
function prepare47(spec){
 let m=parked47.get(spec.id);
 if(m)return m;
 m=root.RallyCar.build(spec);
 try{m.update({x:0,y:-.06,z:0,pitch:0,yaw:.62,roll:0,spin:0,steer:-.42,
  speed:0,air:0,landed:0,surface:'road',material:'road',braking:false},0)}catch(e){m.dispose();throw e}
 parked47.set(spec.id,m);
 return m;
}
function park47(spec){
 const next=prepare47(spec);
 if(next===show)return;
 if(show)scene.remove(show.group);
 show=next;show.group.visible=show.body.visible=true;
 show.paintM.envMapIntensity=1.9;
 scene.add(show.group);
 const t=show.type;
 shade.rotation.y=.62;
 shade.scale.set(t.wx*2/1.62,1,(t.nose-t.tail)/4.1);
 contact(t);stale();
}
function clearPark47(){
 if(show)scene.remove(show.group);
 show=null;
 for(const m of parked47.values())m.dispose();
 parked47.clear();keyLast=-1;
}
 return {scene,accent,prepare:prepare47,clearPark:clearPark47,hasCar:id=>parked47.has(id),get car(){return show;},
  // 한가운데에 차를 세운다
  park:park47,
  resize(w,h){const k=fine?1:.8;view.setSize(Math.ceil(w*k),Math.ceil(h*k));u.px.value.set(w,h);glass&&glass.setSize(w>>1,h>>1);},
  // 카메라를 옮긴 뒤 부른다. 문이 보일 때만 바깥을 그린다
  draw(camera,dt){out.update(dt);camera.updateMatrixWorld();camera.getWorldDirection(dir);const old=renderer.getRenderTarget();
   if(sight.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsBox(gate)){renderer.setRenderTarget(view);renderer.render(out.scene,camera);}
   if(glass){const p=camera.position;mir.fov=camera.fov;mir.aspect=camera.aspect;mir.near=.1;mir.far=90;mir.updateProjectionMatrix();mir.projectionMatrix.elements[8]=camera.projectionMatrix.elements[8];
mir.projectionMatrix.elements[9]=camera.projectionMatrix.elements[9];
mir.projectionMatrixInverse.copy(mir.projectionMatrix).invert();
mir.position.set(p.x,-p.y,p.z);mir.up.set(0,-1,0);mir.lookAt(p.x+dir.x,-p.y-dir.y,p.z+dir.z);mir.updateMatrixWorld();mat.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mir.projectionMatrix).multiply(mir.matrixWorldInverse);
    floor.visible=lm.visible=shade.visible=false;u.far.value=1;renderer.setRenderTarget(glass);renderer.render(scene,mir);u.far.value=0;floor.visible=lm.visible=shade.visible=true;}
   renderer.setRenderTarget(old);}};
}
root.RallyGarage={build,W,D,H};
})(globalThis);
