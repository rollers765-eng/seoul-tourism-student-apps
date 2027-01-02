/* 노들길에서 인천공항까지의 풍경. 구간마다 한눈에 어디인지 알 수 있게 한다:
   노들길 - 머리 위로 지나가는 네 다리와 강변공원, 올림픽대로 - 강 건너 불빛과 하늘공원, 방화대교 - 붉은 아치, 김포공항 - 내려앉는 비행기,
   공항고속도로 - 요금소와 공항철도, 영종대교 - 주탑과 케이블, 인천공항 - 활주로와 여객터미널.
   윤곽은 실제를 따르고 이름표와 상표, 항공사 무늬는 붙이지 않는다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,{Mesher,tint}=root.NamsanMesher,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);},TAU=6.28319;
const BANK=560; // 강 건너까지의 폭(m). 실제의 절반쯤으로 줄였다
/* 강을 건너는 다리. d 길과 만나는 자리, turn 길과 이루는 각, w 너비, c 빛깔 */
const SPANS=[
 {id:'dangsan',d:4335,turn:.10,w:11,c:'#6f8f86',rail:'line'},
 {id:'seonyu',d:4640,turn:-.05,w:6,c:'#8a6a4a',foot:1},
 {id:'yanghwa',d:5010,turn:.12,w:36,c:'#bfb9ab'},
 {id:'seongsan',d:5420,turn:-.10,w:28,c:'#c8552f'},
 {id:'worldcup',d:5790,turn:.14,w:30,c:'#dfe4e6'},
 {id:'gayang',d:7090,turn:-.08,w:27,c:'#a9b6b4'},
 {id:'magok',d:7930,turn:.06,w:12,c:'#4f7f9c',rail:'air'},
 {id:'banghwa',d:8610,turn:-.06,w:31,c:'#d2562c'}];
/* 길에서 옆(u, 오른쪽이 +)과 앞(v)으로 잰 자리 */
function frame(C,d,turn=0){const p=C.at(d),a=Math.atan2(p.tx,p.tz)+turn,tx=Math.sin(a),tz=Math.cos(a);return {p,h:p.h,tx,tz,ry:Math.atan2(-tx,-tz),pt:(u,v,y)=>[p.x-tz*u+tx*v,y,p.z+tx*u+tz*v]};}
/* 길 둘레를 짓기 전에 알려 줄 것: 비울 자리, 강 건너 풍경 */
function before(X){const {C,D}=X,S=SPANS.map(s=>({...s,f:frame(C,s.d,s.turn)}));
 // 다리가 지나가는 자리의 집은 짓지 않는다
 X.open=(q,r=0)=>q.offset>0&&(q.d>16680&&q.d<16850&&q.dist>40&&q.dist<175||q.d>16990&&q.d<17414&&q.dist<175)||S.some(s=>q.offset<0&&q.dist<175&&Math.abs(q.d-s.d+s.turn*q.offset)<s.w/2+5+r)||q.offset>0&&q.d>12200&&q.d<13560&&q.dist<66||Math.abs(q.d-C.gate.d)<30&&q.dist<62||q.offset<0&&q.d>15990&&q.d<17410&&q.dist<430||q.offset<0&&Math.abs(q.d-9876)<120&&q.dist<125;
 /* 강 건너: 둔치와 강변의 나무, 집과 높은 건물, 하늘공원과 노을공원 */
 X.extra=[];const P=(d,u,y)=>{const p=C.at(d);return [p.x-p.tz*u,y,p.z+p.tx*u];},W=C.water,rn=(a,b)=>K.noise(a,b,997,21);
 const mesa=(d,u)=>{let h=0;for(const [d0,d1,top] of [[6560,7180,88],[7260,7840,80]]){const e=Math.min(d-d0,d1-d),s=smooth(e/150)*smooth((u-BANK-62)/120);h=Math.max(h,top*Math.min(1,s*1.25));}return h;};
 // 길이 굽는 곳에서는 강 건너 땅이 다른 구간의 길과 겹친다: 그런 자리는 비운다
 const clash=(d,u,w=150)=>{const [x,,z]=P(d,u,0);return C.nearest(x,z).dist<w;};
 for(let d=4140;d<9420;d+=60){const c=P(d+30,BANK+160,0);X.extra.push({x:c[0],z:c[2],f:(B,house,r)=>{const q=(u0,y0,u1,y1,uv,col)=>{if(clash(d+30,(u0+u1)/2))return;const a=P(d,u0,y0),b=P(d,u1,y1),e=P(d+60,u1,y1),g=P(d+60,u0,y0);B(1).quad(g,e,b,a,[0,1,0],[uv,0,uv,0,uv,0,uv,0],col);};
   q(BANK-6,W-2,BANK+5,W+3.2,.7,[.34,.33,.30]);q(BANK+5,W+3.2,BANK+22,W+4,.7,[.24,.28,.12]);q(BANK+22,W+4,BANK+30,W+10+rn(d*.02,1)*7,0,[.2,.24,.1]);q(BANK+30,W+10+rn(d*.02,1)*7,BANK+46,W+7,0,[.2,.24,.1]);q(BANK+46,W+8.5,BANK+62,W+8.5,.95,[.16,.16,.17]);
   const big=mesa(d+30,BANK+220)>20;for(let u=BANK+62;u<BANK+420;u+=big?30:90){const s=big?30:90;if(clash(d+30,u+s/2))continue;const y=[mesa(d,u),mesa(d,u+s),mesa(d+60,u+s),mesa(d+60,u)].map(h=>h+W+8),top=Math.min(...y)>W+80,a=P(d,u,y[0]),b=P(d,u+s,y[1]),e=P(d+60,u+s,y[2]),g=P(d+60,u,y[3]),n=norm3(a,b,g),uv=big?(top?.7:0):1;B(1).quad(g,e,b,a,n,[uv,0,uv,0,uv,0,uv,0],big?top?[.36,.31,.15]:[.24,.25,.1]:[.28,.27,.24]);}
   if(!big){const hi=d>6000&&d<6560||d>7840&&d<8150;for(let i=0;i<(hi?9:7);i++){const u=BANK+72+r()*300,dd=d+r()*60,[x,,z]=P(dd,u,0),p=C.at(dd);if(C.nearest(x,z).dist<110)continue;const ap=r()<(hi?.7:.42),tower=ap&&(hi&&r()<.45||d>4380&&d<4700&&r()<.3),fl=tower?24+Math.floor(r()*14):ap?12+Math.floor(r()*10):3+Math.floor(r()*5),ry=Math.atan2(p.tx,p.tz)+(r()<.7?0:.4);house(x,z,tower?24:ap?44:12+r()*9,tower?24:ap?13:10+r()*8,ry,W+8,fl,tint(tower?['#9fb0bb','#c9ced0','#8fa2ae'][i%3]:ap?'#e2dccf':['#cfc6b6','#b88f79','#b8b6b0'][i%3],.86+r()*.2),tint('#8f8b82',.85+r()*.3));}}}});}
 // 하늘공원을 오르는 지그재그 계단과 꼭대기의 바람개비
 {const c=P(6830,BANK+120,0);X.extra.push({x:c[0],z:c[2],f:B=>{const m=B(1);let u=BANK+72,d=6800;for(let i=0;i<9;i++){const d1=i%2?6800:6862,u1=u+11,Y=(dd,uu)=>W+9.6+mesa(dd,uu),n=8;for(let k=0;k<n;k++){const t0=k/n,t1=(k+1)/n,a=[mix(d,d1,t0),mix(u,u1,t0)],b=[mix(d,d1,t1),mix(u,u1,t1)];m.quad(P(b[0],b[1],Y(...b)),P(b[0],b[1],Y(...b)+2.4),P(a[0],a[1],Y(...a)+2.4),P(a[0],a[1],Y(...a)),[0,1,0],[.7,0,.7,0,.7,0,.7,0],[1.5,1.3,.9]);}u=u1;d=d1;}
   for(const [dd,uu] of [[6700,BANK+210],[6900,BANK+230],[7060,BANK+205]]){const q=P(dd,uu,W+8+mesa(dd,uu)),h=46,M2=B(0);M2.beam([.85,.85,.85],q,[q[0],q[1]+h,q[2]],1.5);for(let k=0;k<3;k++){const a=k*2.094+dd*.01,p=C.at(dd);M2.beam([.9,.9,.9],[q[0],q[1]+h,q[2]],[q[0]+p.tx*Math.sin(a)*19,q[1]+h+Math.cos(a)*19,q[2]+p.tz*Math.sin(a)*19],1.1);}}}});}
 return S;}
const norm3=(a,b,c)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,s=n[1]<0?-1:1;return n.map(q=>q/l*s);};

/* 밤에 불을 비춘 것의 재료: 제 빛깔대로 은은하게 빛난다 */
function material(X){const {M,sweepBy}=X;const showK={value:0};M.show=new T.MeshLambertMaterial({vertexColors:true});M.show.onBeforeCompile=s=>{s.uniforms.showK=showK;s.fragmentShader='uniform float showK;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*showK;');};M.show.customProgramCacheKey=()=>'show';sweepBy(M.show,'.6','2.');return showK;}
/* 두 맵이 함께 쓰는 것: 멀리서 보이는 큰 덩어리, 기차, 배 */
function tools(X){
 const {scene,C,M,B,lampAt,hold,mesh1,seal,prime,far}=X,W=C.water,showK=X.showK;
 /* 큰 것: 덩어리보다 멀리서 보여야 하므로 따로 짓고, 지나가면 버린다 */
 const BIGS=[];let budget=0;
 const big=(a,b,build,{ahead=1050,after=170,seen=1000}={})=>{const o={a,b,c:null,ahead,after,seen,make(){const c={d:(a+b)/2,g:new T.Group(),m:{},halo:[]};hold(c);try{build(c);}finally{hold(null);}const was=c.m;for(const k in was)mesh1(c,k);seal(c);c.g.visible=false;c.g.traverse(e=>{if(e.geometry)prime(e);});o.c=c;},free(){scene.remove(o.c.g);o.c.g.traverse(e=>{if(!e.geometry)return;e.userData.dead=1;e.geometry.dispose();if(e.userData.own){e.material.map?.dispose();e.material.dispose();}});o.c=null;}};BIGS.push(o);return o;};
 far.push({update(dt,cam,d,now){showK.value=.03+now.lamp*.22;budget=1;for(const o of BIGS){const want=d>o.a-o.ahead&&d<o.b+o.after;if(!want){if(o.c)o.free();continue;}if(!o.c){if(budget>0){budget=0;o.make();}continue;}const c=o.c,q=Math.hypot(cam.x-c.s.center.x,cam.y-c.s.center.y,cam.z-c.s.center.z)-c.s.radius;c.g.visible=q<o.seen;if(c.pts)c.pts.visible=now.lamp>.05;if(c.pool)c.pool.visible=now.lamp>.05;}}});
 const sign=(c,text,w,h,x,y,z,ry,o={})=>{const t=K.sign(text,{w:640,h:Math.round(640*h/w),bg:'#1d4f9c',fg:'#fff',size:Math.round(640*h/w*.62),...o}),m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map:t,emissive:'#fff',emissiveMap:t,emissiveIntensity:.5}));m.userData.own=1;m.position.set(x,y,z);m.rotation.y=ry;c.g.add(m);};
 const carGeo=(body,band,len=19)=>{const c={g:new T.Group(),m:{},halo:[]};hold(c);const m=B(0,'show'),g=B(0,'glow');m.box(body,0,1,0,3,2.9,len-.5,0);m.box(tint(body,.8),0,3.9,0,2.5,.35,len-1.2,0);m.box(band,0,1.25,0,3.06,.5,len-.4,0);m.box('#1b2126',0,2.25,0,3.04,1.15,len-1.4,0);m.box('#30373c',0,0,0,2.4,1,len-3,0);for(let i=0;i<7;i++)for(const e of [-1,1])g.box([.95,.86,.66],e*1.53,2.36,-len/2+2.2+i*(len-4.4)/6,.05,.92,1.7,0);hold(null);return [new T.Mesh(m.geometry(),M.show),new T.Mesh(g.geometry(),M.glow)];};
 const train=(body,band,n,len)=>{const t=carGeo(body,band,len),cs=Array.from({length:n},()=>{const g=new T.Group();for(const m of t)g.add(new T.Mesh(m.geometry,m.material));g.visible=false;scene.add(g);return g;});return {cs,len};};
 const beamT=K.texture(K.canvas(64,64,g=>{const q=g.createRadialGradient(32,32,1,32,32,31);q.addColorStop(0,'rgba(255,250,230,1)');q.addColorStop(.25,'rgba(255,240,205,.55)');q.addColorStop(1,'rgba(255,235,190,0)');g.fillStyle=q;g.fillRect(0,0,64,64);}),{repeat:false}),flare=()=>{const s=new T.Sprite(new T.SpriteMaterial({map:beamT,transparent:true,opacity:.8,blending:T.AdditiveBlending,depthWrite:false,fog:false}));s.scale.setScalar(9);return s;};
 const boat=(kind)=>{const c={g:new T.Group(),m:{},halo:[]};hold(c);const m=B(0,'show'),g=B(0,'glow'),hull=(l,w,h,cc)=>{const q=[[-w/2,-l/2],[w/2,-l/2],[w/2,l*.28],[0,l/2],[-w/2,l*.28]];for(let i=0;i<5;i++){const a=q[i],b=q[(i+1)%5];m.wall(b[0],b[1],a[0],a[1],-.8,h,null,cc);m.wall(a[0],a[1],b[0],b[1],-.8,h,null,cc);}m.quad([q[0][0],h,q[0][1]],[q[4][0],h,q[4][1]],[q[2][0],h,q[2][1]],[q[1][0],h,q[1][1]],[0,1,0],[0,0,1,0,1,1,0,1],'#b9a88c');};
  if(kind==='cruise'){hull(44,9,2.6,'#eceff0');for(let k=0;k<2;k++){m.box('#f4f2ea',0,2.6+k*2.8,-3+k*-1,7.6-k,2.6,28-k*6,0);for(let i=0;i<9-k*2;i++)for(const e of [-1,1])g.box([1.35,1.05,.6],e*(3.84-k*.5),3.3+k*2.8,-13.5+k*2+i*2.9,.06,1.3,2.1,0);m.box('#c9452f',0,5.2+k*2.8,-3-k,7.9-k,.24,28.6-k*6,0);}m.box('#3a474f',0,8.4,4,4,2,4,0);}
  else if(kind==='cargo'){hull(120,19,8,'#2d3d52');m.box('#e6e4dc',0,8,-46,16,15,11,0);m.box('#d8542f',0,23,-48,4,6,4,0);const cc=['#b5452f','#2f6f8f','#d9a441','#5f7d52','#8c9498'];for(let i=0;i<10;i++)for(let j=0;j<4;j++)for(let k=0;k<1+(i*7+j*3)%3;k++)m.box(cc[(i+j*2+k)%5],-6.9+j*4.6,8+k*2.7,-34+i*8.4,4.3,2.6,8,0);for(let i=0;i<5;i++)for(let k=0;k<4;k++)g.box([1.3,1.05,.62],-6+i*3,10+k*3,-40.4,1.4,1,.1,0);}
  else{hull(13,3.6,1.5,'#e8ebea');m.box('#dfe6ea',0,1.5,-1.5,2.6,2,4.4,0);g.box([1.5,1.3,.9],0,2.2,.8,2,.8,.1,0);m.beam('#5d666b',[0,3.5,-2],[0,7,-2],.12);g.box([2.2,2,1.5],0,6.6,-2,1.2,.3,.3,0);}
  hold(null);return [m.geometry(),g.geometry()];};
 const BT={cruise:boat('cruise'),cargo:boat('cargo'),small:boat('small')},sail=(kind,d,u,v,turn=0,y=0)=>{const f=frame(C,d,turn),g=new T.Group(),q=BT[kind];g.add(new T.Mesh(q[0],M.show),new T.Mesh(q[1],M.glow));g.visible=false;scene.add(g);let t=0;{const big=kind==='cargo'?[[0,24,-44,26],[0,13,54,12],[6,14,-20,12]]:kind==='cruise'?[[0,8,2,18],[0,5,-14,12]]:[[0,6.6,-2,10]];for(const [a,b,c,e] of big){const s=flare();s.material.color.set('#ffd9a0');s.scale.setScalar(e);s.position.set(a,b,c);g.add(s);}}far.push({update(dt,cam,dd,now){const on=dd>d-950&&dd<d+260;g.visible=on;if(!on){t=0;return;}t+=dt;g.children[2]&&(g.children[2].material.opacity=.2+.55*now.lamp);const p=f.pt(u,v*t,W+y+Math.sin(t*.9+d)*.12);g.position.set(...p);g.rotation.y=Math.atan2(f.tx,f.tz)+(v<0?Math.PI:0);g.rotation.z=Math.sin(t*.7+d)*.012;}});};
 return {BIGS,big,sign,carGeo,train,flare,boat,sail,BT};
}
function make(X){
 const {scene,C,M,B,P,at,far,SIGHTS,lampAt,hold,mesh1,seal,prime,sweep,light,Q,R,ryOf,person,auto,CARC,MG,sweepBy,grid,spans:SP,tree}=X,W=C.water,L=C.length,pick=(a,r)=>a[Math.floor(r()*a.length)];
 const showK=X.showK,{BIGS,big,sign,train,flare,sail}=tools(X);
/* ---------- 다리 ---------- */
 const trains=[];
 for(const s of SP)big(s.d-20,s.d+20,c=>{const f=s.f,{pt,ry,h}=f,d=s.d,pl=B(d,'show'),gl=B(d,'glow'),co=B(d,'conc'),r=K.seeded(s.d),bx=(m,cc,u,v,y,w,hh,l)=>{const q=pt(u,v,0);m.box(cc,q[0],y,q[2],w,hh,l,ry,{bottom:true});},Hd=s.foot?7.2:s.rail?8.4:7.9,hump=s.foot?u=>u<30?0:7*Math.sin(clamp((u-30)/190,0,1)*Math.PI)-(h+Hd-W-4)*smooth((u-140)/84):u=>5*Math.sin(clamp(u/BANK,0,1)*Math.PI),yy=u=>h+Hd+hump(u),U0=-92,U1=s.foot?226:BANK+14,w=s.w,step=s.foot?8:20;
  // 상판과 밑의 보, 난간
  for(let u=U0;u<U1;u+=step){const u2=Math.min(U1,u+step),m=(u+u2)/2,y=yy(m),th=s.foot?.5:1.5,a=pt(u,0,yy(u)+th/2),b=pt(u2,0,yy(u2)+th/2);
   pl.beam(s.foot?'#7a5b3e':tint('#b9b4a8',.9),a,b,w,th);if(!s.foot)for(const v of s.rail?[-w*.3,w*.3]:[-w*.38,-w*.13,w*.13,w*.38])pl.beam(tint(s.id==='yanghwa'?'#aaa496':s.c,.86),pt(u,v,yy(u)-1),pt(u2,v,yy(u2)-1),s.id==='yanghwa'?w*.16:1,2);
   for(const e of [-1,1]){pl.beam(s.foot?'#e9e4d6':tint(s.c,1),pt(u,e*(w/2+.05),yy(u)+th+.45),pt(u2,e*(w/2+.05),yy(u2)+th+.45),.14,s.foot?.9:1);if(!s.foot&&!s.rail&&u>U0)lampAt(d,...(q=>[q[0],q[1],q[2]])(pt(u,e*(w/2-.6),yy(u)+th+8)),'#ffd9a0',.9),pl.beam('#6c757a',pt(u,e*(w/2-.3),yy(u)+th),pt(u,e*(w/2-.3),yy(u)+th+8),.16);}
   if(s.foot){const q=pt(u,w/2,yy(u)-.1),z=pt(u,-w/2,yy(u)-.1),cc=['#7fc8ff','#9be07a','#ffd25a','#ff9a6a'][(u-U0)/step&3];for(const k of [q,z]){gl.box(cc,k[0],k[1],k[2],.5,.16,.5,ry);lampAt(d,k[0],k[1],k[2],cc,.5);}}}
  // 교각: 길 양옆에 하나씩, 강에는 60m마다
  const piers=[-24-w*Math.abs(s.turn)*.5-24,19.5];for(let u=80;u<U1-20;u+=s.foot?75:60)piers.push(u);for(const u of piers){const top=yy(u)-2,y0=u>30?W-3:h-4,tw=s.foot?1.6:3.2;if(u<30&&u>0||u<0){for(const v of w>20?[-w*.28,w*.28]:[0]){const q=pt(u,v,0);co.cyl(tint('#cfc9bc',.92),q[0],y0,q[2],s.foot?.7:1.25,top-y0,12);}bx(co,tint('#cfc9bc',.95),u,0,top-1.3,tw*.9,1.4,w*.8);}else{bx(co,tint('#bcb6a8',.9),u,0,y0,tw,top-y0,w*.62);bx(co,tint('#a9a396',.9),u,0,W-3,tw+2.4,4.4,w*.78);}}
  // 왼쪽 땅으로 내려가는 옹벽
  if(!s.foot)for(let i=0;i<5;i++){const u=U0-9-i*17,y=mix(yy(U0)+1,h-1,(i+.5)/5);bx(co,tint('#c9c4b6',.92-i*.02),u,0,h-7,17.2,y-h+7,w);}else{for(let i=0;i<12;i++)bx(pl,'#8d8577',U0-1-i*1.1,0,h-3,1.15,Hd+3.3-i*.72,w);}
  if(s.id==='seonyu'){// 길 위를 건너 섬까지 가는 둥근 나무 다리. 밑을 받치는 활 모양 강철
   for(const v of [-2.1,2.1]){let p=null;for(let k=0;k<=18;k++){const t=k/18,u=mix(34,214,t),q=pt(u,v,mix(W+2,yy(124)-1.2,1-(2*t-1)**2));if(p)pl.beam('#dfe3e2',p,q,.5,.7);if(k%2===0&&k&&k<18)pl.beam('#dfe3e2',q,pt(u,v,yy(u)),.22);p=q;}}}
  if(s.id==='seongsan'){// 반달 모양의 붉은 옆판이 이어지는 다리
   for(const e of [-1,1])for(const [u0,u1] of [[-46,18],[18,78],[78,138],[138,198],[198,258],[258,318],[318,378],[378,438],[438,498],[498,558]]){const n=16,v=e*(w/2+.35),Y=t=>1.2+10.5*Math.sin(t*Math.PI)**.72;for(let k=0;k<n;k++){const a=k/n,b=(k+1)/n,ua=mix(u0,u1,a),ub=mix(u0,u1,b),A=pt(ua,v,yy(ua)+1.3),E=pt(ub,v,yy(ub)+1.3),G2=pt(ub,v,yy(ub)+Y(b)),F=pt(ua,v,yy(ua)+Y(a)),nn=[f.tx*e,0,f.tz*e];pl.beam(s.c,F,G2,.75,.9);if(k%2===0&&k)pl.beam(tint(s.c,.9),A,F,.4);void E;void nn;}pl.beam(tint(s.c,.95),pt(u0,v,yy(u0)+1.3),pt(u0,v,yy(u0)-2.5),1);}}
  if(s.id==='worldcup'){// 한쪽으로 기운 주탑 하나와 부챗살 케이블
   const top=pt(40,0,h+104),my=yy(70);for(const v of [-w*.36,w*.36]){pl.beam('#eef1f2',pt(78,v,W-3),pt(66,v*.9,my+6),4,5);pl.beam('#eef1f2',pt(66,v*.9,my+6),[top[0],top[1]-20,top[2]],3.2,4);}pl.beam('#eef1f2',pt(45,0,h+84),top,4,4.6);bx(pl,'#e3e7e9',72,0,my-4,6,3,w*.8);
   for(let i=0;i<14;i++)for(const v of [-w*.42,w*.42]){const t=i/13,A=pt(mix(44,41,t),v*.06,h+mix(70,101,t));pl.beam('#f2f4f5',A,pt(mix(96,272,t),v,yy(mix(96,272,t))+1.6),.2);if(i%2)pl.beam('#f2f4f5',A,pt(mix(20,-58,t),v,yy(mix(20,-58,t))+1.6),.2);}
   for(let i=0;i<9;i++){const t=i/8,q=pt(mix(77,41,t),0,mix(my,h+102,t));lampAt(d,...q,i===8?'#ff5a48':'#cfe2ff',1.1);}}
  if(s.id==='magok'||s.id==='dangsan'){// 기차가 건너는 강철 다리
   const TH=s.id==='magok'?8.5:0;if(TH)for(const e of [-1,1]){const v=e*(w/2+.2);for(let u=-60;u<BANK-20;u+=14){const b=u+14,m2=u+7;pl.beam(s.c,pt(u,v,yy(u)+TH),pt(b,v,yy(b)+TH),.7,.8);pl.beam(s.c,pt(u,v,yy(u)+1),pt(m2,v,yy(m2)+TH),.5,.6);pl.beam(s.c,pt(m2,v,yy(m2)+TH),pt(b,v,yy(b)+1),.5,.6);if(e>0)pl.beam(tint(s.c,.9),pt(m2,-v,yy(m2)+TH),pt(m2,v,yy(m2)+TH),.35);}}
   else for(let u=-70;u<BANK-20;u+=45){for(const e of [-1,1])pl.beam('#77838a',pt(u,e*(w/2-.3),yy(u)+1),pt(u,e*(w/2-.3),yy(u)+8),.28);pl.beam('#77838a',pt(u,-w/2,yy(u)+7.6),pt(u,w/2,yy(u)+7.6),.24);}}
  if(s.id==='banghwa'){// 비행기가 뜨고 내리는 곡선을 닮은 붉은 아치 트러스
   const u0=36,u1=390,n=26,Y=(u,k)=>{const t=(u-u0)/(u1-u0);return yy(u)+1+(k?58:46)*Math.sin(clamp(t,0,1)*Math.PI)**.86;};for(const e of [-1,1]){const v=e*(w/2+.9);let a=null,b=null;for(let i=0;i<=n;i++){const u=mix(u0,u1,i/n),A=pt(u,v,Y(u,0)),E=pt(u,v*.94,Y(u,1));if(a){pl.beam(s.c,a,A,1.5,1.7);pl.beam(s.c,b,E,1.3,1.5);pl.beam(tint(s.c,.92),i%2?a:b,i%2?E:A,.6);}pl.beam(tint(s.c,.95),A,E,.6);if(i>1&&i<n-1&&i%2===0)pl.beam('#e9e2da',pt(u,v,yy(u)+1),A,.26);if(i%2===0&&i>2&&i<n-2&&e>0){pl.beam(tint(s.c,.9),pt(u,-v*.94,Y(u,1)),E,.7);}if(i%2===0)lampAt(d,...E,'#ffb36a',1);a=A;b=E;}}
   for(const e of [-1,1]){const v=e*(w/2+.9);for(const [q0,q1,hgt] of [[-60,-4,9]]){const k=7;let a=null;for(let i=0;i<=k;i++){const u=mix(q0,q1,i/k),A=pt(u,v,yy(u)+1+hgt*Math.sin(i/k*Math.PI)**.8);if(a){pl.beam(s.c,a,A,1,1.1);pl.beam(tint(s.c,.9),i%2?a:pt(mix(q0,q1,(i-1)/k),v,yy(u)+1),i%2?pt(u,v,yy(u)+1):A,.45);}a=A;}}}}
  // 다리 위를 지나는 차의 불빛
  if(!s.rail&&!s.foot)for(let i=0;i<(light?8:14);i++){const u=mix(-60,300,(i+.5)/(light?8:14))+r()*12,v=(r()<.5?-1:1)*w*(.12+r()*.24),q=pt(u,v,yy(u)+1.5);auto(d,q[0],q[1],q[2],ry+(v>0?1:-1)*Math.PI/2,pick(['car','car','van','bus','taxi'],r),pick(CARC,r),true);}
 },{seen:1150});
 /* ---------- 기차 ---------- */
 for(const s of SP.filter(s=>s.rail)){const t=s.rail==='air'?train('#e6ecef','#2f7fb8',6,19):train('#d9dedc','#3f9a62',8,18),f=s.f,r0=s.id==='magok'?1:-1;let u=-999;far.push({update(dt,cam,d){const near=d>s.d-760&&d<s.d+120;if(!near){if(u>-998){u=-999;for(const g of t.cs)g.visible=false;}return;}if(u<-998)u=r0>0?-190:BANK-60;u+=r0*23*dt;t.cs.forEach((g,i)=>{const q=u-r0*i*t.len,on=q>-88&&q<BANK+10;g.visible=on;if(!on)return;const a=f.pt(q,0,f.h+8.4+1.5+5*Math.sin(clamp(q/BANK,0,1)*Math.PI));g.position.set(...a);g.rotation.y=f.ry+Math.PI/2;});}});}
 /* 공항철도: 고속도로 오른쪽의 높은 철길을 나란히 달린다 */
 const RAIL={a:12330,b:13524,u:46},rh=d=>at(d).h+mix(7.4,-9,smooth((d-13110)/420)); // 영종대교에서는 아래층으로 들어간다
 SIGHTS.push((a,b)=>{const A=Math.max(a,RAIL.a),E=Math.min(b,RAIL.b);if(E<=A)return;const rel=d=>rh(d)-at(d).h;sweep('conc',A,E,10,p=>{const y=rel(p.d),u=RAIL.u;return [[u-3.2,y+1.3],[u-3,y+1.3],[u-3,y+.3],[u+3,y+.3],[u+3,y+1.3],[u+3.2,y+1.3]];},tint('#cfcabd',.92));sweep('conc',A,E,10,p=>{const y=rel(p.d),u=RAIL.u;return [[u+3.2,y+1.3],[u+3.2,y-.4],[u+1.4,y-1.7],[u-1.4,y-1.7],[u-3.2,y-.4],[u-3.2,y+1.3]].reverse();},(d,i)=>tint('#c3beb0',i===2?.6:.9));
  for(const d of grid(A,E,32,RAIL.a)){const [x,z]=P(d,RAIL.u),p=at(d),y=rh(d)-1.5,g0=C.height(x,z)-2;B(d,'conc').cyl(tint('#c9c4b6',.92),x,g0,z,1.15,y-g0,10);B(d,'conc').box(tint('#c9c4b6',.96),x,y-1.1,z,5,1.1,2,ryOf(p));const [x2,z2]=P(d,RAIL.u+3.1),q=B(d,'plain');q.cyl('#6c757a',x2,rh(d)+1,z2,.11,6,5);const [x3,z3]=P(d,RAIL.u-.6);q.beam('#6c757a',[x2,rh(d)+6.6,z2],[x3,rh(d)+6.9,z3],.1);}
  for(const o of [-.8,.8])sweep('plain',A,E,10,p=>[[RAIL.u+o-.06,rel(p.d)+.5],[RAIL.u+o+.06,rel(p.d)+.5]],'#8b9196');});
 {const t=train('#e6ecef','#2f7fb8',6,19);let d1=-1,v=50,was=-1;far.push({update(dt,cam,d){const vp=was>=0&&dt>0?clamp((d-was)/dt,0,90):50;was=d;if(d<12180||d>13640){if(d1>0){d1=-1;for(const g of t.cs)g.visible=false;}return;}if(d1<0){d1=Math.max(RAIL.a+20,d-60);v=vp;}v+=(clamp(vp+5,24,80)-v)*Math.min(1,dt*1.2);d1+=v*dt;t.cs.forEach((g,i)=>{const q=d1-i*t.len,on=q>RAIL.a+4&&q<RAIL.b-6;g.visible=on;if(!on)return;const p=at(q),[x,z]=P(q,RAIL.u);g.position.set(x,rh(q)+.45,z);g.rotation.set(0,ryOf(p),0);});}});}
 /* ---------- 비행기 ---------- */
 const jet=(body,tail,k=1)=>{const c={g:new T.Group(),m:{},halo:[]};hold(c);const m=B(0,'show'),g=B(0,'glow'),RX=new T.Matrix4().makeRotationX(Math.PI/2),cone=(r1,r2,l,z,y,cc)=>m.add(new T.CylinderGeometry(r2,r1,l,14),cc,new T.Matrix4().makeTranslation(0,y,z).multiply(RX));
  cone(2,2,24,0,0,body);cone(2,1.5,3,13.5,0,body);cone(1.5,.5,2.2,16.1,-.15,body);cone(.55,2,10,-17,.5,body);m.box('#26323c',0,.45,15.1,2.3,.75,1.1,0);m.box(tail,0,-1.1,0,3.75,.42,23,0);
  const wing=(s,x0,z0,w0,x1,z1,w1,y0,y1,cc)=>{const a=[s*x0,y0,z0],b=[s*x1,y1,z1],e=[s*x1,y1,z1-w1],f=[s*x0,y0,z0-w0];for(const up of [1,-1]){const q=up*s>0?[a,f,e,b].reverse():[a,f,e,b];m.quad(...q.map(v=>[v[0],v[1]+up*.16,v[2]]),[0,up,0],[0,0,1,0,1,1,0,1],cc);}m.beam(tint(cc,.85),a,b,.3,.42);};
  for(const s of [-1,1]){wing(s,1.5,4,7.5,17.5,-5.2,2,-.9,.7,'#c9cfd3');wing(s,.6,-15.5,4.2,6.6,-19.2,1.6,.9,1.3,'#c9cfd3');m.beam('#dfe3e6',[s*17.5,.6,-6.2],[s*18.2,2.6,-7.4],.3,1.3);m.add(new T.CylinderGeometry(1.05,.85,4.2,12),'#e6e9eb',new T.Matrix4().makeTranslation(s*6,-2.1,3).multiply(RX));m.add(new T.CylinderGeometry(.9,.9,.1,12),'#22282d',new T.Matrix4().makeTranslation(s*6,-2.1,5.15).multiply(RX));g.box([2.4,2.3,2],s*2.3,-.7,4.6,.7,.45,.2,0);g.box(s>0?[.2,1.6,.5]:[1.8,.2,.15],s*17.7,.7,-5.4,.35,.25,.5,0);}
  {const y0=1.6,y1=8.6;for(const e of [1,-1]){const q=[[e*.17,y0,-14],[e*.17,y0,-20.5],[e*.17,y1,-22.3],[e*.17,y1,-19.4]];m.quad(...(e>0?q:q.reverse()),[e,0,0],[0,0,1,0,1,1,0,1],tail);}m.beam(tint(tail,.9),[0,y0,-14],[0,y1,-19.4],.3);}
  for(let i=0;i<15;i++)for(const s of [-1,1])g.box([.62,.56,.42],s*1.99,.35,-10.2+i*1.45,.06,.42,.62,0);g.box([1.9,.25,.18],0,2.05,0,.35,.25,.35,0);
  hold(null);const a=m.geometry(),b=g.geometry();for(const q of [a,b])q.scale(k,k,k);return [a,b];};
 const J1=jet('#eef1f2','#2c8f8a'),J2=jet('#eef1f2','#e08a3a'),J3=jet('#eef1f2','#7a5aa8'),craft=j=>{const g=new T.Group();g.add(new T.Mesh(j[0],M.show),new T.Mesh(j[1],M.glow));g.rotation.order='YXZ';g.visible=false;scene.add(g);return g;};
 /* 정해진 자리에 오면 한 번 날아간다: when 시작하는 자리, path(t초) -> [x,y,z], 머리의 기울기 */
 const fly=(j,when,until,time,path,pitch,scale=1)=>{const g=craft(j),f=flare();f.position.set(0,-1,17);f.scale.setScalar(11);g.add(f);g.scale.setScalar(scale);let t=-1;far.push({update(dt,cam,d){if(d<when-5||d>until){t=-1;g.visible=false;return;}if(t<0)t=0;t+=dt;g.visible=t<time;if(!g.visible)return;const a=path(t),b=path(t+.1);g.position.set(...a);g.rotation.y=Math.atan2(b[0]-a[0],b[2]-a[2]);g.rotation.x=pitch(t);}});return g;};
 // 김포공항으로 내려앉는 비행기: 강 쪽에서 낮게 머리 위를 지난다
 {const f=frame(C,9250),dir=(u,v)=>t=>{const s=t*74,k=s-380;return f.pt(-k*u,95+k*v,f.h+43-k*.052);};fly(J1,8960,9800,14,dir(.97,.12),()=>-.05,1.25);}
 {const f=frame(C,8050);fly(J2,7560,8700,24,t=>{const k=t*70-900;return f.pt(230-k*.28,420+k*.96,f.h+150-k*.045);},()=>-.045,1.25);}
 // 고속도로 위를 질러 떠나는 비행기
 {const f=frame(C,11250);fly(J3,10560,11700,26,t=>{const k=t*78-500;return f.pt(-120+k*.5,-60+k*.86,f.h+74+k*.16);},()=>.14,1.25);}
 /* 인천공항 앞의 둥근 유리 지붕 집: 은빛 껍질과 그 사이로 새는 불빛 */
 big(16700,16830,c=>{const d=16765,f=frame(C,d),m=B(d,'show'),g=B(d,'glow'),U=104,A=38,Bb=62,HH=25,n=40,k=9,pt=(i,j,e=1)=>{const a=i/n*TAU,b=j/k*1.5708,q=Math.max(0,Math.cos(b))**.85;return f.pt(U+Math.cos(a)*A*q*e,Math.sin(a)*Bb*q*e,f.h-.4+Math.sin(b)*HH*e);};
  for(let i=0;i<n;i++)for(let j=0;j<k;j++){const q=[pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1)],o=f.pt(U,0,f.h-8),c0=[0,1,2].map(e=>(q[0][e]+q[2][e])/2-o[e]),l=Math.hypot(...c0),nn=c0.map(v=>v/l),glass=i%4===1&&j<7||j===1;const s=q.slice();(glass?g:m).quad(...s.reverse(),nn,[0,0,1,0,1,1,0,1],glass?[.30+.1*((i*7+j)%3),.25+.07*((i*7+j)%3),.15]:tint(j%2?'#d5dbde':'#c6ced2',.96));}
  const t=f.pt(U,0,f.h+HH-1);m.cyl('#eef1f2',t[0],t[1],t[2],.5,12,8,.15);lampAt(d,t[0],t[1]+12,t[2],'#9fd0ff',1.2);for(let i=-3;i<4;i++){const q=f.pt(U-A-9,i*17,f.h);m.cyl('#6c757a',q[0],q[1]-1,q[2],.1,6,6);B(d,'glow').box([.8,.75,.6],q[0],q[1]+5,q[2],.5,.35,.5,0);lampAt(d,q[0],q[1]+5,q[2],'#fff0cc',.8);}poolAt(d,...f.pt(U-A-8,0,f.h+.3),46,130,ryOf(f.p)+Math.PI/2*0,'#ffe2b4');},{seen:900});
 /* ---------- 배 ---------- */
 sail('cruise',5240,190,5);sail('small',4520,118,-4);sail('cruise',6560,170,-6);sail('small',6120,90,7);sail('small',7420,130,-5);sail('small',8320,110,6);sail('small',6950,300,3);
 sail('cargo',14380,-300,3,.25);sail('cargo',15120,330,-3,-.2);for(const [d,u] of [[13900,150],[14080,-170],[14260,250],[14700,140],[14990,-190],[15330,-150],[15520,170],[15080,120]])sail('small',d,u,2,.6);
 /* ---------- 길가: 덩어리마다 짓는다 ---------- */
 /* 억새 한 무더기: 가는 잎 여러 가닥과 은빛 이삭. 앞뒤에서 모두 보이게 두 번 그린다 */
 const reed=(d,x,y,z,s,r)=>{const m=B(d,'plain'),n=light?4:7;for(let i=0;i<n;i++){const a=r()*TAU,o=r()*.55*s,lean=(.18+r()*.4)*s,h=(1.25+r()*.75)*s,w=.10*s,c=Math.cos(a),q=Math.sin(a),bx=x+c*o,bz=z+q*o,tx=bx+c*lean,tz=bz+q*lean,px=-q*w,pz=c*w,st=tint(r()<.6?'#a98f54':'#8a8a4c',.75+r()*.35),pl=tint('#e3d3ab',.8+r()*.3),k=.72,mx=mix(bx,tx,k),mz=mix(bz,tz,k),my=y+h*k;
   for(const e of [1,-1]){m.quad([bx-px*e,y,bz-pz*e],[bx+px*e,y,bz+pz*e],[mx+px*.5*e,my,mz+pz*.5*e],[mx-px*.5*e,my,mz-pz*.5*e],[0,.8,0],[0,0,1,0,1,1,0,1],st);m.quad([mx-px*1.1*e,my,mz-pz*1.1*e],[mx+px*1.1*e,my,mz+pz*1.1*e],[tx+px*.35*e,y+h,tz+pz*.35*e],[tx-px*.35*e,y+h,tz-pz*.35*e],[0,.9,0],[0,0,1,0,1,1,0,1],pl);}}};
 const bush=new T.SphereGeometry(.9,8,5);
 SIGHTS.push((a,b)=>{const t=C.typeAt((a+b)/2),r=R,E=d=>at(d).half+MG;
  if(t==='river'||t==='express'){const nod=t==='river',has=d=>d>=Math.max(a,4160)&&d<Math.min(b,9080);
   // 둔치의 자전거길과 가로등, 억새
   const u0=nod?30:17.5,PD=d=>!C.cut(d)&&!at(d).bridge&&!SP.some(s=>Math.abs(s.d-d)<4);
   const A=Math.max(a,4180),Z=Math.min(b,9050),gy=(x,z)=>C.height(x,z);if(Z>A){const Y=(d,u)=>{const [x,z,h]=P(d,u);return gy(x,z)-h+.12;};
    if(nod){sweep('plain',A,Z,10,p=>[[u0,Y(p.d,u0+2)],[u0+4.4,Y(p.d,u0+2)]],'#8a4a3c',{skip:d=>!PD(d)});sweep('plain',A,Z,10,p=>[[u0+2.1,Y(p.d,u0+2)+.03],[u0+2.25,Y(p.d,u0+2)+.03]],'#e9e4d6',{skip:d=>!PD(d)||Math.floor(d/5)%2>0});}
    for(const d of grid(A,Z,nod?36:42,9)){if(!PD(d))continue;const u=nod?u0+5.4:E(d)+3.6,[x,z]=P(d,u),y=gy(x,z),c=nod?'#ffe0b0':'#ffd29a';if(y<W+.4)continue;B(d,'plain').cyl('#5d666b',x,y,z,.08,4.6,6,.06);B(d,'glow').box(c,x,y+4.5,z,.34,.26,.34,0);lampAt(d,x,y+4.5,z,c,.7);}
    // 억새와 풀 무더기
    for(const d of grid(A,Z,light?4.5:2.6)){if(!PD(d))continue;const u=nod?mix(36,54,r()):E(d)+mix(4.5,13,r()),[x,z]=P(d+r()*2,u),y=gy(x,z);if(y<W-.2||r()<(nod?.35:.12))continue;for(let i=0;i<2;i++){const e=1.1*i;reed(d,x+e*(r()-.5)*2,y-.05,z+e*(r()-.5)*2,1+r()*.8,r);}}
    if(nod){// 공원에 나온 사람, 자전거, 천막, 분홍 억새밭
     for(const d of grid(A,Z,light?17:10)){if(!PD(d)||r()<.25)continue;const [x,z]=P(d,u0+r()*4.4),y=gy(x,z)+.1;person(B(d,'folk'),x,y,z,ryOf(at(d))+(r()<.5?0:Math.PI),{pose:'walk'});}
     for(const d of grid(A,Z,58,20)){if(!PD(d))continue;const k=r();if(k<.4){const n=light?16:34;for(let i=0;i<n;i++){const [x,z]=P(d+r()*18,38+r()*12),s=.7+r()*.5;B(d,'plain').add(bush,tint('#c9718f',.8+r()*.4),new T.Matrix4().compose(new T.Vector3(x,gy(x,z)+.3,z),new T.Quaternion(),new T.Vector3(s*1.3,s*.8,s*1.3)));}}else if(k<.8)for(let i=0;i<3;i++){const [x,z]=P(d+i*5,40+r()*9),y=gy(x,z),cc=pick(['#e9e2d0','#d98a3a','#4f86a8','#c9523f'],r),m=B(d,'plain');m.add(new T.ConeGeometry(2,1.9,4),cc,new T.Matrix4().compose(new T.Vector3(x,y+.95,z),new T.Quaternion().setFromEuler(new T.Euler(0,r()*6,0)),new T.Vector3(1,1,1)));B(d,'glow').box([.8,.62,.34],x,y+.2,z,1.2,.5,1.2,r());}}}
    }
   // 강 쪽 가드레일 밖의 돌로 쌓은 물가
   if(!nod)sweep('stone',A,Z,8,p=>{const k=E(p.d);return [[k+13.5,Math.max(W-1,0)-p.h+3.2],[k+19,W-1.6-p.h]];},d=>tint('#9a968a',.8+K.noise(d*.2,3,997,8)*.3),{uv:'world',skip:d=>!PD(d)});
   // 왼쪽: 마주 오는 길 밖의 방음벽. 위쪽은 유리
   const wall=d=>d>6330&&d<6900||d>7320&&d<7800||d>8120&&d<8480;const o=d=>-(E(d)+.8+C.apart(d)+1);
   sweep('conc',a,b,4,p=>[[o(p.d)-.3,0],[o(p.d)-.3,2.2],[o(p.d)+.02,2.2],[o(p.d)+.02,0]].reverse().map(q=>q),d=>tint((d/24|0)%3?'#b9b3a3':'#8fa08c',.9),{skip:d=>!wall(d)});
   sweep('plain',a,b,4,p=>[[o(p.d)-.06,2.2],[o(p.d)-.06,5],[o(p.d)-.9,5.9]].reverse(),d=>tint((d/4|0)%6?'#8fa9ad':'#7d8d90',.8),{skip:d=>!wall(d)});}
  if(t==='highway'){// 벼를 벤 들판의 비닐하우스와 볏짚
   for(const d of grid(a,b,26,7)){for(const s of [-1,1]){const u=s>0?30+r()*60:-(E(d)+C.apart(d)+14+r()*60),[x,z]=P(d,u),k=C.kindAt(x,z),q=C.nearest(x,z);if(k!==4&&k!==0||at(d).tunnel||C.cut(d)||q.dist<Math.abs(u)-6||X.taken(x,z,10)||X.open(q,8)||Math.abs(d-C.gate.d)<90||C.height(x,z)<W+1.2)continue;const y=C.height(x,z),ry=ryOf(at(d))+(r()<.5?0:.03),m=B(d,'plain');
     if(r()<.5){for(let i=0;i<(light?2:3);i++){const c=Math.cos(ry),q2=Math.sin(ry),cx=x+c*i*7.4*s,cz=z-q2*i*7.4*s,g=new T.CylinderGeometry(3,3,20,10,1,true,-Math.PI/2,Math.PI);m.add(g,tint('#b9c4bd',.62),new T.Matrix4().makeTranslation(cx,y-.3,cz).multiply(new T.Matrix4().makeRotationY(ry)).multiply(new T.Matrix4().makeRotationX(-Math.PI/2)));if(r()<.5)B(d,'glow').box([.27,.22,.11],cx,y+.1,cz,4.2,1.5,20.3,ry);}}
     else if(s<0||r()<.5)for(let i=0;i<5;i++){const [u2,v2]=P(d+r()*20,u+(r()-.5)*16);B(d,'plain').cyl('#e6e2d4',u2,C.height(u2,v2)-.1,v2,.75,1.3,9);}}}
   const o=d=>-(E(d)+.8+C.apart(d)+1),wall=d=>d>10760&&d<11180||d>12560&&d<12900;sweep('conc',a,b,4,p=>[[o(p.d)+.02,0],[o(p.d)+.02,3.4]],d=>tint((d/24|0)%2?'#a9a596':'#8d9a94',.85),{skip:d=>!wall(d)});}});
 /* ---------- 요금소 ---------- */
 {const g=C.gate;big(g.d-12,g.d+12,c=>{const d=g.d,f=frame(C,d),{pt,ry,h}=f,m=B(d,'show'),gl=B(d,'glow'),co=B(d,'conc'),bx=(mm,cc,u,v,y,w,hh,l)=>{const q=pt(u,v,0);mm.box(cc,q[0],y,q[2],w,hh,l,ry,{bottom:true});},lft=-(13.5+.8+C.apart(d)+1),LI=[lft+4.2,lft+9.6,lft+15,lft+20.4];
   // 섬과 창구, 노란 통
   for(const o of [...g.islands,...LI]){bx(co,'#c9c4b6',o,0,h-.1,1.3,.34,g.long+1);for(const e of [-1,1])for(let i=0;i<3;i++){const q=pt(o,e*(g.long/2+.3-i*.02),0);if(i===0){m.cyl('#e9b52f',q[0],h,q[2],.62,1.25,12,.56);m.cyl('#23272b',q[0],h+.5,q[2],.63,.28,12,.61);}}bx(m,'#dfe6e8',o,-1,h+.22,1.16,1.05,3.2);bx(m,'#1f2a33',o,-1,h+1.27,1.12,1.05,3.1);bx(gl,[1.1,.95,.62],o,-1,h+1.45,1.14,.6,2.5);bx(m,'#2f7fb8',o,-1,h+2.32,1.3,.28,3.5);for(const v of [-5.2,5.2]){const q=pt(o,v,0);m.cyl('#e6e9e8',q[0],h,q[2],.24,6.6,10);}}
   // 물결 지붕
   const u0=lft-2,u1=17,n=18,Y=u=>h+6.9+1.5*Math.sin((u-u0)/(u1-u0)*Math.PI*3)**2;for(let i=0;i<n;i++){const a=mix(u0,u1,i/n),b=mix(u0,u1,(i+1)/n);m.beam('#f1f3f2',pt(a,0,Y(a)),pt(b,0,Y(b)),15,.5);for(const e of [-1,1])m.beam('#2f7fb8',pt(a,e*7.6,Y(a)),pt(b,e*7.6,Y(b)),.3,1.15);}for(const e of [u0,u1]){const q=pt(e,0,0);for(const v of [-5.2,5.2]){const w=pt(e,v,0);m.cyl('#e6e9e8',w[0],h-.2,w[2],.34,7.2,10);}void q;}
   for(const o of g.gates){for(const v of [-3.6,3.6])bx(gl,[2,2,1.9],o,v,h+6.5,2.6,.1,.5);const q=pt(o,-7.9,h+6.1);B(d,'plain').box('#14181b',q[0],h+5.35,q[2],3.1,1.2,.3,ry);const y=h+5.95;for(const [a,b] of [[[0,.42],[0,-.42]],[[-.36,-.06],[0,-.44]],[[.36,-.06],[0,-.44]]])gl.beam([.25,1.9,.7],pt(o+a[0],-8.12,y+a[1]),pt(o+b[0],-8.12,y+b[1]),.14);lampAt(d,...pt(o,-8.2,y),'#35e08a',.55);const z=pt(o,0,0);poolAt(d,z[0],h+.12,z[2],6.5,20,ryOf(f.p),'#fff3d8');}
   const z=pt(0,-7.95,0);sign(c,'공항 요금소',9,1.7,z[0],h+9.3,z[2],ryOf(f.p)+Math.PI);for(const u of [-3.6,3.6]){m.beam('#8c9498',pt(u,-7.6,h+7),pt(u,-7.6,h+10.1),.2);}
   for(const s of [-1,1])for(const v of [-16,-30,-44]){const o=s>0?15.4:-14.3;void o;}
  },{seen:900});}
 function poolAt(d,x,y,z,w,h,ry,c){const s=Math.sin(ry),k=Math.cos(ry),q=(a,b)=>[x+a*k+b*s,z-a*s+b*k];B(d,'pool').flat([q(-w/2,h/2),q(w/2,h/2),q(w/2,-h/2),q(-w/2,-h/2)],y,c);}
 /* ---------- 영종대교 ---------- */
 {const T1=14930,T2=15250,MID=(T1+T2)/2,SIDE=145,lo=d=>-(at(d).half+MG+C.apart(d)+2.6),hi=d=>at(d).half+MG+1.6,cen=d=>(lo(d)+hi(d))/2,wid=d=>(hi(d)-lo(d))/2+1.2,H=82;
  const cab=d=>{// 주탑 꼭대기에서 모이고 가운데로 갈수록 벌어지는 케이블: [높이, 벌어진 몫]
   const t=d<T1?(T1-d)/SIDE:d>T2?(d-T2)/SIDE:Math.min(d-T1,T2-d)/((T2-T1)/2),m=d>T1&&d<T2,k=clamp(t,0,1);return [m?6+(H-7)*(1-k)**2:1+(H-2)*(1-k)**1.25,smooth(k*1.15)*.96+.04];};
  const spot=(d,e,y,k)=>{const [x,z,h]=P(d,cen(d)+e*wid(d)*k);return [x,h+y,z];};
  for(const [A,E] of [[T1-SIDE,MID],[MID,T2+SIDE]])big(A,E,c=>{const TW=A<T1?T1:T2,p=at(TW),ry=ryOf(p),m=B(TW,'show'),WHT='#eef0ee',top=p.h+H;
   // 주탑: 물에서 벌어졌다가 꼭대기에서 모이는 다이아몬드
   for(const e of [-1,1])for(const v of [-5,5]){const q=(k,y)=>{const [x,z]=P(TW,cen(TW)+e*(wid(TW)+2.6)*k);return [x+p.tx*v*(1-.75*clamp((y-p.h)/H,0,1)),y,z+p.tz*v*(1-.75*clamp((y-p.h)/H,0,1))];};m.beam(tint(WHT,.92),q(.55,W-4),q(1,p.h-3),4.4,5);m.beam(WHT,q(1,p.h-3),q(1,p.h+6),3.8,4.4);m.beam(WHT,q(1,p.h+6),q(.55,p.h+44),3.3,3.9);m.beam(WHT,q(.55,p.h+44),q(.07,top),2.9,3.4);}
   {const bar=(k,y,hh)=>{const a=P(TW,cen(TW)-(wid(TW)+2)*k),b=P(TW,cen(TW)+(wid(TW)+2)*k);m.beam(WHT,[a[0],p.h+y,a[1]],[b[0],p.h+y,b[1]],6,hh);};bar(1,-4.4,3);bar(.56,44,2.6);bar(.3,62,2);const [x,z]=P(TW,cen(TW));m.box('#dfe3e1',x,top-3,z,7,6,7,ry);B(TW,'conc').box('#a9a396',x,W-4,z,wid(TW)*1.5,6,18,ry);lampAt(TW,x,top+4,z,'#ff4a3a',1.6);B(TW,'glow').box([2.4,.3,.2],x,top+3,z,.8,.8,.8,ry);}
   // 주탑을 비추는 빛
   for(const e of [-1,1])for(let i=0;i<7;i++){const t=i/6,k=mix(1,.08,t),[x,z]=P(TW,cen(TW)+e*(wid(TW)+2.6)*k);lampAt(TW,x,p.h+mix(4,H-2,t),z,i%2?'#9fc4ff':'#e6efff',.9);}
   // 주케이블과 늘어뜨린 줄
   const n=Math.round((E-A)/9);for(const e of [-1,1]){let was=null;for(let i=0;i<=n;i++){const d=mix(A,E,i/n),[y,k]=cab(d),q=spot(d,e,y,k);if(was)m.beam('#dfe6ea',was,q,.5,.5);was=q;if(i%2===0&&i<n&&y>3)m.beam('#cfd6da',q,spot(d,e,.6,1),.11);if(i%2===0)lampAt(d,q[0],q[1],q[2],['#bcd6ff','#ffe2b0'][(i>>1)%2],1);}}
  },{seen:1300,ahead:1500,after:220});
  // 난간을 따라 이어지는 푸른 빛줄기와 바람자루
  SIGHTS.push((a,b)=>{const A=Math.max(a,13504),E=Math.min(b,15796);if(E<=A)return;const C1=[.05,.15,.46],C2=[.24,.09,.44],col=d=>{const t=.5+.5*Math.sin(d/150);return [0,1,2].map(i=>mix(C1[i],C2[i],t));};
   for(const s of [-1,1])sweep('glow',A,E,10,p=>{const o=s>0?hi(p.d)-1.3:lo(p.d)+1.2;return s>0?[[o,1.52],[o,1.7]]:[[o,1.02],[o,1.2]];},col);
   sweep('glow',A,E,10,p=>{const o=-(at(p.d).half+MG+.34);return [[o+.12,.97],[o-.12,.97]].reverse();},d=>col(d).map(v=>v*.5));
   for(const d of grid(A,E,210,40)){const w=C.wind(d+60)||.4*Math.sin(d),[x,z,h]=P(d,hi(d)+.4),m=B(d,'show'),p=at(d),s=Math.sign(w),u=clamp(Math.abs(w)/1.6,.2,1);m.cyl('#e6e9e8',x,h+.2,z,.07,6.4,6);for(let i=0;i<5;i++){const t0=i*.62,t1=t0+.62,q=t=>[x-p.tz*s*t*u+p.tx*.12*t,h+6.3-(1-u)*t*.9-t*.08,z+p.tx*s*t*u+p.tz*.12*t];m.beam(i%2?'#f4f2ea':'#e2572f',q(t0),q(t1),.62-i*.08);}}});
  // 저 멀리 남쪽 바다를 건너는 또 하나의 긴 다리: 점점이 이어지는 불빛으로만 보인다
  big(13900,15300,c=>{const f=frame(C,14600,0),q=(v,y)=>{const u=-620-Math.abs(v)*.06;return f.pt(u,v,f.h-8+y);};for(let v=-900;v<=900;v+=26)lampAt(14600,...q(v,16*Math.cos(v/900*1.3)),'#ffd6a0',.8);for(const t of [-190,190]){for(let i=0;i<8;i++)lampAt(14600,...q(t,16+i*17),i===7?'#ff5040':'#dfe8ff',1);for(const s of [-1,1])for(let i=1;i<9;i++){const k=i/9;lampAt(14600,...q(t+s*k*180,16+119*(1-k)),'#a9c4ff',.6);}}},{seen:2600,ahead:900,after:500});
  // 바다의 섬과 등대, 먼 도시의 불빛
  for(const [d,u,w,l,hh,lh] of [[13980,-420,90,240,34,1],[14560,410,70,170,26,0],[15420,-360,60,150,22,1],[13760,330,60,130,18,0]])big(d-60,d+60,c=>{const f=frame(C,d,.3),r=K.seeded(d),m=B(d,'plain'),n=10,k=14,Y=(i,j)=>{const a=i/n*2-1,b=j/k*2-1,e=1-a*a-b*b;return e<=0?W-2:W-2+hh*Math.pow(e,.8)*(.75+.5*K.noise(i*.9+d,j*.8,997,3));};for(let i=0;i<n;i++)for(let j=0;j<k;j++){const q=[[i,j+1],[i+1,j+1],[i+1,j],[i,j]].map(([a,b])=>f.pt(u+(a/n*2-1)*w,(b/k*2-1)*l,Y(a,b)));if(Math.max(...q.map(v=>v[1]))<W)continue;const nn=norm3(q[0],q[1],q[3]),g=r();m.quad(...q,nn,[0,0,1,0,1,1,0,1],tint(g<.5?'#3a4a2c':g<.8?'#5a5230':'#6a4a30',.8+r()*.3));}if(lh){const q=f.pt(u,l*.55,Y(n/2,k*.78)-1),s=B(d,'show');s.cyl('#f2f2ec',q[0],q[1],q[2],2,15,12,1.5);s.cyl('#c9452f',q[0],q[1]+9,q[2],1.78,2.4,12,1.68);s.cyl('#2b3237',q[0],q[1]+15,q[2],1.5,2,10);B(d,'glow').cyl([2.6,2.4,1.7],q[0],q[1]+15.3,q[2],1.1,1.4,10);lampAt(d,q[0],q[1]+16,q[2],'#ffeebb',1.6);}for(let i=0;i<9;i++){const q=f.pt(u+(r()-.5)*w*1.2,(r()-.5)*l*1.2,0);lampAt(d,q[0],W+4+r()*8,q[2],'#ffcf8a',.55);}},{seen:1100});
 }
 /* ---------- 인천공항 ---------- */
 {// 결승선 위의 문: 날개를 편 모양
  big(C.finish-6,C.finish+6,c=>{const d=C.finish,f=frame(C,d),m=B(d,'show'),g=B(d,'glow'),{pt,h}=f,r=at(d).half+MG+.9,n=18,Y=u=>h+7.6+3.4*(Math.abs(u)/r)**1.7;for(let i=0;i<n;i++){const a=mix(-r,r,i/n),b=mix(-r,r,(i+1)/n);m.beam('#f2f4f3',pt(a,0,Y(a)),pt(b,0,Y(b)),1.5,1);m.beam('#2f8f8a',pt(a,-.8,Y(a)-.1),pt(b,-.8,Y(b)-.1),.14,.5);g.beam([.62,.52,.3],pt(a,-.86,Y(a)-.52),pt(b,-.86,Y(b)-.52),.1,.12);}for(const e of [-1,1]){m.beam('#f2f4f3',pt(e*r,0,h-.5),pt(e*r,0,Y(r)+2.6),1.5,1.2);m.beam('#f2f4f3',pt(e*(r+.3),0,Y(r)-.3),pt(e*(r+6),0,Y(r)+3.2),1.1,.7);for(let i=0;i<5;i++)lampAt(d,...pt(e*r,-.9,h+1.4+i*2),'#ffe2a8',.8);}const z=pt(0,-.95,0);sign(c,'공항까지 달려 · 도착',12,1.9,z[0],h+9.5,z[2],ryOf(f.p)+Math.PI,{bg:'#12324a',fg:'#ffe9b8'});},{seen:800});
  // 왼쪽: 활주로의 불빛. 길과 나란하고, 비행기 한 대가 함께 달리다 떠오른다
  const f=frame(C,16930),ax=(s,o,y=.3)=>f.pt(-250-o,s,y+f.h),RW={a:-620,b:620};
  for(const [a,b] of [[RW.a,0],[0,RW.b]])big(16930+a,16930+b,c=>{const d=16930+(a+b)/2,m=B(d,'plain'),q=(s0,s1,o0,o1,y,cc)=>m.quad(ax(s0,o0,y),ax(s0,o1,y),ax(s1,o1,y),ax(s1,o0,y),[0,1,0],[0,0,1,0,1,1,0,1],cc);for(let s=a;s<b;s+=62){q(s,s+62,-26,26,.35,'#3a3d42');q(s+8,s+34,-.5,.5,.42,'#dfe2e0');q(s,s+62,-72,-52,.35,'#44474b');}for(let s=a;s<b;s+=31){for(const e of [-1,1])lampAt(d,...ax(s,e*27,1),Math.abs(s)>430?'#ffb04a':'#fff4dc',.62);lampAt(d,...ax(s+15,0,.7),'#bfe8c8',.34);for(const o of [-50,-74])lampAt(d,...ax(s,o,.8),'#3f74ff',.5);}if(a<0)for(let i=0;i<10;i++){const s=a-20-i*28;for(const o of i%3?[-4,0,4]:[-16,-10,-4,0,4,10,16])lampAt(d,...ax(s,o,1.4+i*.25),i%3?'#fff1d0':'#ffe2a8',.7);}for(let o=-24;o<=24;o+=6)lampAt(d,...ax(b>0?b-4:a+4,o,1),b>0?'#ff4634':'#3fe08a',.8);},{seen:1000,ahead:1100});
  let go=null;fly(J1,16120,17420,40,t=>{const s=-560+t*t*3.1+t*14,v=Math.max(0,s-120);return ax(Math.min(s,2400),0,3.4+v*v*.00021*1.6+v*.02);},t=>{const s=-560+t*t*3.1+t*14;return -.2*smooth((s-60)/160);},1.25);void go;
  // 주기장에 선 비행기와 탑승교
  for(const [i,[d,u,j]] of [[16440,-132,J2],[16560,-132,J3],[16680,-132,J1],[17150,-128,J3],[17290,-124,J2],[17420,-128,J1]].entries()){const q=frame(C,d),g=craft(j);g.scale.setScalar(1.3);g.position.set(...q.pt(u,0,q.h+3.9));g.rotation.y=Math.atan2(q.tx,q.tz)-Math.PI/2+(i%2?.04:0);far.push({update(dt,cam,dd){g.visible=dd>d-620&&dd<d+140;}});}
  big(16380,16740,c=>{for(const d of [16410,16500,16590,16680]){const q=frame(C,d),m=B(d,'show'),a=q.pt(-98,0,q.h);m.cyl('#6c757a',a[0],a[1]-1,a[2],.35,21,8,.22);m.box('#3b4247',a[0],a[1]+19.6,a[2],.6,1.4,5,q.ry);for(let i=-2;i<3;i++){const z=q.pt(-98.6,i*.95,q.h+20.2);B(d,'glow').box([2.6,2.5,2.1],z[0],z[1],z[2],.3,.8,.7,q.ry);}lampAt(d,...q.pt(-99,0,q.h+20.4),'#fff3d4',2);poolAt(d,...q.pt(-130,0,q.h+.4),70,90,ryOf(q.p),'#ffe9c4');}},{seen:760});
  // 길 따라 땅에 박힌 푸른 유도등과 둥근 관목
  SIGHTS.push((a,b)=>{if(C.typeAt((a+b)/2)!=='terminal')return;for(const d of grid(a,b,12,5))for(const o of [at(d).half+MG+2.4,-(at(d).half+MG+C.apart(d)+3.4)]){if(d>17090&&o>0)continue;const [x,z]=P(d,o),y=C.height(x,z);if(y<W+.6)continue;B(d,'glow').box([.3,.6,1.9],x,y+.1,z,.22,.3,.22,0);lampAt(d,x,y+.4,z,'#4f86ff',.42);if(Math.round(d/12)%3===0){const [u,v]=P(d+6,o+Math.sign(o)*6.5);B(d,'plain').add(bush,'#4f6b33',new T.Matrix4().makeTranslation(u,C.height(u,v)+.5,v));}}});
 }
 return {BIGS,showK};
}
root.NamsanJourney={make,material,before,tools,norm3,SPANS,BANK,frame};
})(globalThis);
