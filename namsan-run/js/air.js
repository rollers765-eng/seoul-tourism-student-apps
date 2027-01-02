/* 공항까지 달려: 17.4km를 180m 덩어리로 나누어, 달려가는 앞쪽만 조금씩 짓고 지나온 뒤쪽은 버린다.
   재료와 도구는 남산 맵과 같다(city.js의 base). 구간의 모습은 course.typeAt이 정한다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,{Mesher,rgb,tint}=root.NamsanMesher,CH=180,FH=2.9,g0=10;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);},QU=[0,0,1,0,1,1,0,1];
/* 맵마다 다른 것: 비워 둘 자리, 길가의 나무와 등, 안내판, 물에 어릴 강 건너. 한강 맵의 것은 hangang.js에 있다 */
const AIRV={
 rad:{국회의사당:84,여의도공원:24,김포공항:92,인천공항:128},dusk:d=>d>6400,last:'인천공항',word:'공항',
 homes:(x,z)=>!(x>-760&&x<500&&z>-2300&&z<-1150)&&x>-6900,
 shore:q=>q.offset>0&&q.d>4150&&q.d<9050||q.offset<0&&q.d>3405&&q.d<3600&&q.dist<75, // 강 쪽에는 집을 세우지 않아 물이 트여 보인다
 hedge:d=>d>3180&&d<3350,warm:d=>d<9000||d>11000,lamp:()=>null,poles:d=>d<1400,
 boards:[[690,0],[2700,1],[4260,2],[5700,2],[7300,2],[8900,3],[10620,4],[12500,5],[13300,5]],
 bare:(d,s)=>s<0&&d>3436&&d<3590, /* 국회의사당 앞은 잔디 너머로 트여 있다 */
 river:(q,o)=>o>0&&q.d>4150&&q.d<9050&&q.dist>58,thin:(q,o)=>o>0&&q.d>4150&&q.d<9050,lawnd:q=>q.d>3430&&q.d<3600&&q.dist<80,
 bank:(d,at)=>{const a=at(Math.max(4200,d-300)),b=at(Math.min(9000,d+500)),l=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=-(b.z-a.z)/l,nz=(b.x-a.x)/l;return [nx,nz,nx*b.x+nz*b.z+root.NamsanJourney.BANK,smooth((d-4050)/200)*smooth((9300-d)/200)];},
 journey:()=>root.NamsanJourney,sights:X=>root.NamsanSights.make(X)};
/* 이 맵의 하루: 오후에 학교를 나서 여의도를 지나고, 올림픽대로에서 정면으로 지는 해를 보고, 영종대교를 밤에 건넌다 */
function plan(){const N=root.NamsanSky.KEYS,k=(i,d,o={})=>({...N[i],d,...o});
 return {keys:[k(0,0),k(0,3000,{e:.74}),k(1,4700,{e:.42}),k(2,6100,{e:.2}),k(3,8400,{e:.125}),k(4,10900,{e:0}),k(5,12900),k(6,15000)],turn:4050,az:[1.31,-1.31],moon:11500,
  fade:d=>{const a=Math.abs(d-4050),b=Math.abs(d-11500);return Math.min(1,a<420?a/420+.16:1,b<700?b/700+.12:1);},photo:d=>1-smooth((d-2900)/900),envs:[0,3000,5200,7600,10600,13000],dark:10000,lamps:9500,calm:d=>d<4000?1.25+3.7*(1-smooth((d-130)/130)):0,soft:d=>1.7*smooth((d-3000)/100)*(1-smooth((d-3420)/120))+1.6*(1-smooth((d-3950)/300))+.5*(1-smooth((d-140)/100)),
  dusk:d=>.5*smooth((d-5600)/900)*(1-.45*smooth((d-10600)/1600)),deep:d=>mix(700,1300,smooth((d-3600)/900))};}
function make(scene,C,Q,sky){
 const V=C.id==='air'?AIRV:root.NamsanHangang.V,kit=root.NamsanCity.base(scene,C,Q,sky),{D,rnd,S,WL,M,time,at,P,sweepBy,look,chunks,CK,hold,B,lampAt,norm,sweep,soften,mesh1,seal,glowAll}=kit,L=C.length,MG=C.margin,ryOf=p=>Math.atan2(p.tx,p.tz);
 const type=C.typeAt,fast=C.fast,cut=C.cut,CITY=new Set(['town','park','boulevard','garden','bridge','airport']);
 const inTunnel=d=>D.tunnels.some(([a,b])=>d>=a&&d<=b),dug=d=>inTunnel(d)||cut(d),bridgeOf=d=>D.bridges.find(([a,b])=>d>=a&&d<=b),onBridge=d=>!!bridgeOf(d);
 const foot=d=>({town:5,park:5,boulevard:7,garden:5,bridge:3,airport:4,terminal:2,plaza:6,hill:2,mount:2,under:1})[type(d)]||1.2;
 const mouth=(d,s,pad=0)=>D.cross.some(c=>c[1]===s&&Math.abs(c[0]-d)<c[3]+2.2+pad);
 const dusk=V.dusk;
 soften();
 const ctx={later:true,dusk,moved:new Set(),edge:()=>0,mean:WL.mean,sweepBy,photo:!!root.NamsanPhoto?.has('plaster'),scene,C,Q,sky,ads:[],D,M,B,P,at,sweep,lampAt,rnd:()=>R(),K,inTunnel,onBridge,hill:()=>false,wk:foot,mouth,CH,FH,L,MG,S,chunks,norm,time};
 let R=K.seeded(1);const rr=()=>R(),pick=a=>a[Math.floor(R()*a.length)];
 const LM=D.lm.map(l=>({name:l[0],x:l[1],z:l[2],d:l[3],off:l[4]})),RAD=V.rad;
 ctx.clear=(x,z,r)=>LM.some(l=>Math.hypot(l.x-x,l.z-z)<(RAD[l.name]||50)+r*.6);
 // 여의도 안쪽은 지도에 건물이 다 있다. 없는 집을 지어 채우는 일은 그 바깥에서만
 ctx.homes=(i,j)=>{const x=D.x0+i*D.cell,z=D.z0+j*D.cell;return V.homes(x,z)&&C.wild(x,z)<60;};
 const J=V.journey(),SPANS=J.before(ctx);ctx.showK=J.material(ctx);root.NamsanBuild.buildings(ctx);const WAT=root.NamsanBuild.waters(ctx),vista=(ctx.prime=e=>queue.push(e),root.NamsanVista.make(ctx));
 const cast=root.NamsanLife.cast(ctx,rr),{person,CARC}=ctx,boxy=ctx.auto;let lot=null,path=null,lotN=0;const auto=(d,x,y,z,ry,k,c,on)=>{if(!lot)return boxy(d,x,y,z,ry,k,c,on);lotN++;lot.push([root.NamsanTraffic.pick(k,lotN*5+(x|0)&255),x,y,z,ry,k==='bus'||k==='taxi'?c:root.NamsanTraffic.COLORS[(lotN*3+(z|0)&255)%10],on?1:0]);};
 const plant=root.NamsanTrees.make(Q);for(const k in plant.KIND)for(const m of [plant.KIND[k].leaf,plant.bark])if(m&&!m.userData.sw){m.userData.sw=1;m.userData.leaf=1;sweepBy(m,k==='sakura'&&m!==plant.bark?'.42':'.85','1.8');}
 // 집마다 어느 덩어리에서 지을지 미리 나눈다
 const shore=q=>V.shore(q,type);
 const houses=chunks.map(()=>[]);D.bld.forEach((b,n)=>{const q=C.nearest(b[0]+D.x0,b[1]+D.z0);if(shore(q)||ctx.open(q,Math.hypot(b[2],b[3])/2)){ctx.moved.add(b);return;}if(!ctx.clear(b[0]+D.x0,b[1]+D.z0,Math.hypot(b[2],b[3])/2))houses[clamp(Math.floor(q.d/CH),0,chunks.length-1)].push([b,n]);});
 const WHITE='#d9d9d2',YEL='#d79a20',crown=t=>.05*(1-t*t),LANE=[-1,-.86,-.64,-.5,-.36,-.14,0,.14,.36,.5,.64,.86,1];
 const wide=[...new Set(D.cross.filter(c=>c[3]>=6&&!dug(c[0])).map(c=>c[0]))],near=(d,r)=>wide.some(w=>Math.abs(w-d)<r);
 const line=(d0,d1,o,w,c,y=.065)=>{if(d1>d0)sweep('mark',d0,d1,4,p=>{const q=o(p);return [[q-w/2,y-Math.abs(q)*.003],[q+w/2,y-Math.abs(q)*.003]];},c);};
 const grid=(a,b,step,off=0)=>{const o=[];for(let d=Math.ceil((a-off)/step)*step+off;d<b;d+=step)o.push(d);return o;};
 const side=s=>f=>p=>{const q=f(p);return s>0?q:q.map(([o,y])=>[-o,y]).reverse();};
 const pool=(key,d,x,y,z,w,h,ry,c)=>{const s=Math.sin(ry),k=Math.cos(ry),q=(a,b)=>[x+a*k+b*s,z-a*s+b*k],sl=at(d).slope*h/2;B(d,key).flat([q(-w/2,h/2),q(w/2,h/2),q(w/2,-h/2),q(-w/2,-h/2)],[y+sl,y+sl,y-sl,y-sl],c);};
 /* ---------- 차도 ---------- */
 const lanes=p=>fast(p.d)?Math.max(2,Math.round(2*p.half/3.7)):2*(p.half>=13?4:p.half>=9?3:2);
 /* 빠른 길의 바닥: 차로마다 바퀴가 지나간 자국과 기름 자국, 콘크리트 판의 이음매, 미끄럼을 막는 붉은 포장을 점마다 계산한다.
    uv는 (갈래*100+왼쪽에서 센 차로, 길 위의 거리). 멀어서 한 점보다 가는 선은 옅어지게 해 아른거리지 않는다 */
 const Gt=C.gate,conc=d=>type(d)==='highway'&&!inTunnel(d)&&(d<11540||d>12200),grip=d=>Gt&&d>Gt.d-262&&d<Gt.d-166||!inTunnel(d)&&fast(d)&&inTunnel(d+64)&&d>9000,
  pave=d=>grip(d)?3:conc(d)?1:onBridge(d)||inTunnel(d)?2:0;
 M.hway=new T.MeshStandardMaterial({vertexColors:true,map:M.road.map,normalMap:M.road.normalMap,roughness:.86,metalness:0,envMapIntensity:.35,normalScale:new T.Vector2(.4,.4)});
 M.hway.onBeforeCompile=s=>{s.uniforms.nz=M.road.userData.maps.nz;s.vertexShader='varying vec2 rW,rU;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
  rW=position.xz;rU=uv;
  #ifdef USE_MAP
   vMapUv=vec2(position.x,-position.z)/6.;
  #endif
  #ifdef USE_NORMALMAP
   vNormalMapUv=vec2(position.x,-position.z)/6.;
  #endif`);
  s.fragmentShader=`uniform sampler2D nz;varying vec2 rW,rU;float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float ln(float x,float w,float f){float q=max(w,f*.75);return smoothstep(q,q*.35,abs(x))*min(1.,w/q);}\n`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  {vec3 a=texture2D(nz,rW*.019).rgb,b=texture2D(nz,rW*.083).rgb,c=texture2D(nz,rW*.047+.31).rgb;float kd=floor((rU.x+10.)/100.),u=rU.x-kd*100.,d=rU.y,fd=fwidth(d),fu=fwidth(u)*3.8,L=floor(u),f=(u-L-.5)*3.8,k=smoothstep(110.,14.,length(vViewPosition));
   float wob=(a.g-.5)*.5,tr=exp(-pow((abs(f+wob*.5)-.84)/.30,2.)),oil=exp(-pow((f+wob)/.34,2.)),worn=.55+.9*smoothstep(.38,.62,a.r);vec3 t=vec3(.80+.40*a.g)*(.91+.18*b.r);
   float c1=smoothstep(.011,.003,abs(c.r-.5))*smoothstep(.50,.60,a.r)*smoothstep(.42,.52,b.g);
   if(kd==1.){vec2 sl=vec2(L,floor(d/6.));float dj=(fract(d/6.)-.5)*6.;dj=3.-abs(dj);float lj=(.5-abs(fract(u)-.5))*3.8;t*=vec3(1.95,1.90,1.76)*(.94+.12*hs(sl));t*=1.-.20*tr*worn-.24*oil*(.6+.6*b.r);
     t*=1.-.62*ln(dj,.022,fd)-.14*smoothstep(.45,0.,dj)*b.g;t*=1.-.5*ln(lj-.16,.018,fu);float g=smoothstep(.022,.006,fd);t*=1.-.10*g*step(.5,fract(d/.045));t*=1.-.42*c1*k*step(.72,hs(sl+7.));
     if(hs(sl*1.7+3.)>.965)t*=vec3(.56,.55,.56);}
   else{float seg=floor(d/118.+L*.37);t*=.95+.10*hs(vec2(floor(L*.5),seg));t*=1.-.27*tr*worn-.20*oil*(.5+.8*b.r);t*=1.-.30*c1*k;float pz=hs(vec2(L*3.1,floor(d/37.)));if(pz>.88){float pd=abs(fract(d/37.)-.5)*37.,pl=4.+10.*fract(pz*57.),in1=smoothstep(.25,-.25,pd-pl)*smoothstep(1.62,1.52,abs(f));t*=1.-.24*in1;t*=1.-.3*in1*smoothstep(1.40,1.5,abs(f));}if(kd==2.)t*=vec3(.94,.96,1.);if(kd==3.)t*=mix(vec3(1.),vec3(1.50,.80,.62),.86-.34*tr*worn);}
   diffuseColor.rgb*=t;}`);};M.hway.customProgramCacheKey=()=>'hway1';
 /* 빠른 길의 글씨: 제한 속도, 공항, 안전거리, 천천히 */
 M.paint2=new T.MeshLambertMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,map:K.texture(K.canvas(1024,512,g=>{g.fillStyle='#fff';g.strokeStyle='#fff';g.textAlign='center';g.textBaseline='middle';const put=(k,draw)=>{g.save();g.translate(128+k*256,256);draw();g.restore();},tx=(s,y,px,sx=1)=>{g.save();g.translate(0,y);g.scale(sx,1);g.font='900 '+px+'px Pretendard,sans-serif';g.fillText(s,0,0);g.restore();};
   put(0,()=>{g.lineWidth=20;g.beginPath();g.ellipse(0,0,108,220,0,0,7);g.stroke();g.scale(1,2.5);tx('100',3,92);});put(1,()=>{g.beginPath();g.moveTo(0,-246);g.lineTo(54,-120);g.lineTo(16,-120);g.lineTo(16,-20);g.lineTo(-16,-20);g.lineTo(-16,-120);g.lineTo(-54,-120);g.fill();g.scale(1,2);tx(V.word,62,118);});put(2,()=>{g.scale(1,2);tx('안전',-62,112);tx('거리',62,112);});put(3,()=>{g.scale(1,1.62);tx('천',-104,98);tx('천',0,98);tx('히',104,98);});
   // 닳은 자국
   g.globalCompositeOperation='destination-out';for(let i=0;i<1500;i++){const v=(i*7919)%1024,w=(i*104729)%512;g.globalAlpha=.18+(i%7)*.07;g.fillRect(v,w,2+i%5,1+i%3);}}),{repeat:false})});
 const big2=(d0,len,o,w,c)=>{const X0=c/4+.004,n=Math.ceil(len/2);for(let i=0;i<n;i++){const A=at(d0+i/n*len),E=at(d0+(i+1)/n*len),pt=(p,q)=>[p.x-p.tz*(o+q),p.h+crown(o/p.half)+.07,p.z+p.tx*(o+q)];B(d0,'paint2').quad(pt(A,-w/2),pt(A,w/2),pt(E,w/2),pt(E,-w/2),[0,1,0],[X0,i/n,X0+.242,i/n,X0+.242,(i+1)/n,X0,(i+1)/n],'#cfcfc8');}};
 function highway(a,b){const lane=(k,p)=>(k/lanes(p)*2-1)*(p.half-.3);
  for(const d of grid(a,b,18,11)){if(!fast(d)||inTunnel(d)&&light)continue;const p=at(d),n=lanes(p),ry=ryOf(p);for(let k=0;k<=n;k++){const o=lane(k,p)+(k===0?-.14:k===n?.14:0),x=p.x-p.tz*o,z=p.z+p.tx*o,y=p.h+crown(o/p.half)+.05;B(d,'plain').box('#8d8f92',x,y,z,.13,.022,.11,ry);B(d,'glow').box(k===0?[1.5,.8,.12]:[1.25,1.3,1.4],x,y+.004,z-0,.1,.02,.125,ry,{top:false});}}
  // 바닥 글씨. 차로를 바꿔 가며 드문드문
  for(const d of grid(a,b,130,64)){if(!fast(d)||!fast(d+14)||inTunnel(d)||inTunnel(d+14)||Gt&&d>Gt.d-190&&d<Gt.d+40)continue;const i=Math.round((d-64)/130),p=at(d+5),n=lanes(p),c=Gt&&d>Gt.d-420&&d<Gt.d?3:[0,1,2][i%3];for(let k=0;k<n;k++)if(c===0||(k+i)%2===0)big2(d,c===2?8.5:8,(lane(k,p)+lane(k+1,p))/2,c===0?2.1:2.4,c);}
  // 다리의 쇠 이음새. 소리가 나는 자리와 같다
  for(const [x,y] of C.bridges||[]){const J=y-x>1000?92:46,at0=[x+.2,y-.2];for(let q=x+J;q<y-8;q+=J)at0.push(q);for(const q of at0)if(q>=a&&q<b&&q>20){line(q-.34,q+.34,()=>0,2*(at(q).half+MG),[.035,.036,.04],.07);for(const e of [-.33,.33])line(q+e-.06,q+e+.06,()=>0,2*(at(q).half+MG),[.34,.35,.37],.082);line(q-.045,q+.045,()=>0,2*(at(q).half+MG),[.2,.205,.215],.084);}}
  // 요금소 앞의 드르륵 띠
  if(Gt)for(const x of [150,120,95,74,57,43])for(let q=Gt.d-x+.5;q<Gt.d-x+7;q+=1.1)if(q>=a&&q<b)line(q,q+.42,()=>0,2*at(q).half-1,[.5,.42,.2],.074);}
 function road(a,b){highway(a,b);
  for(const d of grid(a,b,4)){if(!fast(d+2))continue;const e=Math.min(b,d+4),kd=pave(d+2)*100,v=1.2;sweep('hway',d,e,4,p=>[[-p.half-MG,0],[-p.half,crown(-1)],[-p.half*.5,crown(.5)],[0,crown(0)],[p.half*.5,crown(.5)],[p.half,crown(1)],[p.half+MG,0]],(q,i)=>i===0||i===5?[v*.84,v*.84,v*.84]:[v*.985,v,v*1.01],{uv:(x,y,i,pa)=>{const A=at(x),E=at(y),m=lanes(A),f=(p,o)=>kd+Math.max(-9,(o/(p.half-.3)+1)/2*m);return [f(A,pa[i][0]),x,f(A,pa[i+1][0]),x,f(E,pa[i+1][0]),y,f(E,pa[i][0]),y];}});}
  sweep('road',a,b,4,p=>[[-p.half-MG,0],...LANE.map(t=>[t*p.half,crown(t)]),[p.half+MG,0]],(d,i)=>{const e=Math.min(i,LANE.length-i),rut=i===0||i===LANE.length?.92:[,1,.92,1,1,.94,1][e]||1,v=rut*1.2*(.84+K.noise(d*.03+i*.9,i*.31,997,3)*.3);return [v*.985,v*1.0,v*1.01];},{uv:'world',skip:fast});
  for(const d of grid(a,b,4)){const f=fast(d+2);if(!f){if(!near(d+2,13))for(const o of [-.17,.17])line(d,d+4,()=>o,.12,YEL);for(const s of [-1,1])line(d,d+4,p=>s*(p.half-.05),.13,WHITE,.06);}else{line(d,d+4,p=>-(p.half-.3),.16,YEL,.06);line(d,d+4,p=>p.half-.3,.16,WHITE,.06);}}
  for(const d of grid(a,b,18,2)){if(near(d+1.5,18))continue;const p=at(d+3),n=lanes(p),f=fast(d+3);for(let k=1;k<n;k++){if(!f&&k===n/2)continue;line(d,Math.min(b,d+(f?8:7)),q=>(k/n*2-1)*(q.half-(f?.3:0)),.13,WHITE);}}
  for(const w of wide)if(w>=a&&w<b)for(const e of [-1,1]){const d=w+e*13.5;if(d<20||dug(d)||fast(d)||onBridge(d)||wide.some(q=>q!==w&&Math.abs(q-d)<9))continue;const p=at(d);for(let o=-p.half+.5;o<p.half-.4;o+=1.15)line(d-1.9,d+1.9,()=>o,.56,WHITE,.07);if(e<0)line(d-4.6,d-4.1,()=>p.half*.5,p.half*.94,WHITE,.07);}
  // 때운 자국과 이음매
  for(let d=a+2+R()*10;d<b-9;d+=9+R()*18){if(d<30||inTunnel(d)||near(d,15)||fast(d)||fast(d+8))continue;const p=at(d),q=R(),o=(R()*2-1)*(p.half-1.6),y=.056;if(q<.5){const w=.9+R()*1.7,l=2+R()*6,v=.5+R()*.22,f=p=>{const u=o-w/2,e=o+w/2,c=q=>crown(q/p.half)+.014;return [[u,c(u)],[e,c(e)]];};sweep('road',d,d+l,3,f,[v*1.25,v*1.25,v*1.27],{uv:'world'});const E=[.045,.045,.048];for(const e of [o-w/2,o+w/2])line(d,d+l,()=>e,.07,E,.074);}else if(q<.62)line(d,d+.14,()=>0,p.half*2,[.05,.05,.052],y);}
  if(!fast((a+b)/2))decals(a,b);
 }
 const decal=(d0,len,o,w,c,back)=>{const X0=(c%4)/4+.004,Y0=c<4?.5:0,n=Math.ceil(len/1.6),V=t=>Y0+.004+(back?1-t:t)*.492;for(let i=0;i<n;i++){const A=P(d0+i/n*len),E=P(d0+(i+1)/n*len),pt=(p,q)=>{const k=o(p)+q;return [p.x-p.tz*k,p.h+crown(k/p.half)+.07,p.z+p.tx*k];},l=back?X0+.242:X0,r=back?X0:X0+.242;B(d0,'paint').quad(pt(A[3],-w/2),pt(A[3],w/2),pt(E[3],w/2),pt(E[3],-w/2),[0,1,0],[l,V(i/n),r,V(i/n),r,V((i+1)/n),l,V((i+1)/n)],'#dededa');}};
 const SEQ=[[6,5,2.9],[0,5.4,2.7],[2,4.6,1.5],[7,4.4,2.1],[3,4.6,2],[5,4.6,1.5],[0,5.4,2.7],[1,4.4,2.1],[2,4.6,1.5]];
 function decals(a,b){for(const back of [0,1])for(const d0 of grid(a,b,47,back?52:88)){const d=d0+R()*10,i=Math.round(d0/47);if(d>b-6||dug(d-6)||dug(d+10)||near(d+2,19)||onBridge(d+4))continue;const [c,l,w]=SEQ[(i+back*4)%SEQ.length],n=lanes(at(d))/2,both=c===2||c===0;for(let k=0;k<n;k++)if(both||k===i%n)decal(d,l,p=>(back?-1:1)*p.half*(k+.5)/n,w,c,back);}}
 /* ---------- 길가 ---------- */
 const rail=(d,e,s,k)=>{const v0=1-(k+1)/4+.004,v1=1-k/4-.004,u=x=>x/4;return s>0?[u(d),v0,u(d),v1,u(e),v1,u(e),v0]:[u(d),v1,u(d),v0,u(e),v0,u(e),v1];};
 const edge=(d,s)=>d<116||onBridge(d)||type(d)==='bridge'?0:type(d)==='boulevard'||V.hedge(d)?1:[1,2,0,1,2][Math.floor(K.noise(Math.floor(d/46)*1.7+s*9.3,3.3,997,12)*4.99)];
 function verge(a,b){for(const s of [-1,1]){const pf=side(s),no=d=>dug(d)||fast(d),yes=d=>dug(d)||!fast(d);
   // 걸어 다니는 거리: 물받이, 화강석 연석, 점자블록, 산울타리와 말뚝, 보도
   sweep('plain',a,b,4,pf(p=>[[p.half+MG-.42,.016],[p.half+MG,.02]]),d=>tint('#a5a39c',.86+K.noise(d*.21,s*3,997,6)*.24),{skip:no});
   sweep('plain',a,b,2,pf(p=>[[p.half+MG,0],[p.half+MG+.05,.17],[p.half+MG+.36,.178]]),d=>tint(d<200?'#a3a5a6':'#b3b5b6',d<200?.93+K.noise((d/2|0)*3.1,s*7,997,7)*.08:.82+K.noise((d/2|0)*3.1,s*7,997,7)*.26),{skip:no});
   sweep('mark',a,b,4,pf(p=>[[p.half+MG+2.62,.182],[p.half+MG+2.92,.182]]),d=>tint('#b8963f',.8+K.noise(d*.3,s*5,997,8)*.22),{skip:d=>no(d)||onBridge(d)||mouth(d,s,.5)});
   sweep('grass',a,b,2,pf(p=>{const h=.60+K.noise(p.d*.35,s*4,997,9)*.2,o=p.half+MG,w=type(p.d)==='boulevard'?1.5:1;return [[o+.42,.17],[o+.44,h],[o+.66,h+.07],[o+w,h],[o+w+.02,.17]];}),(d,i)=>{const v=(i===(s>0?0:3)?.62:i===(s>0?3:0)?.5:.95)*(.85+K.noise(d*.9,s,997,10)*.3);return [.52*v,.74*v,.36*v];},{uv:'fine',skip:d=>no(d)||mouth(d,s,1)||edge(d,s)!==1});
   for(const d of grid(a,b,2.1))if(edge(d,s)===2&&!no(d)&&!mouth(d,s,.5)){const [x,z,h]=P(d,s*(at(d).half+MG+.5)),m=B(d,'plain');m.cyl('#7d8387',x,h+.17,z,.085,.82,7,.075);m.cyl('#e2b43c',x,h+.78,z,.088,.1,7);}
   sweep('walk',a,b,4,pf(p=>[[p.half+MG+.36,.17],[p.half+MG+foot(p.d),.17]]),d=>tint(type(d)==='garden'?'#e6c9b4':'#eef0f2',.9+K.noise(d*.12,s*5,997,11)*.2),{uv:'fine',skip:no});
   sweep('plain',a,b,6,pf(p=>[[p.half+MG+foot(p.d),.17],[p.half+MG+foot(p.d)+.25,-2.4]]),'#8b857a',{skip:d=>no(d)||onBridge(d)});
   {const hi=[1.12,1.35,.95,1.05],kd=d=>onBridge(d)?1:0;sweep('fence',a,b,4,pf(p=>{const k=mouth(p.d,s)?3:kd(p.d),o=p.half+MG+.02;return [[o,.12],[o,.12+hi[k]]];}),'#ffffff',{skip:d=>no(d)||mouth(d,s)||edge(d,s)!==0,uv:(d,e)=>rail(d,e,s,kd(d))});}
   for(const c of D.cross)if(c[1]===s&&c[0]>=a&&c[0]<b&&!dug(c[0])){const w=c[3]+2.2,n=Math.max(2,Math.round(w));for(let i=0;i<n;i++){const d=c[0]-w+(i+.5)*w*2/n,[x,z,h,p]=P(d,s*(at(d).half+MG+.25)),ry=ryOf(p)+Math.PI/2,m=B(d,'plain');m.box(i%2?'#ece8dc':'#dd6f26',x,h+.02,z,w*2/n-.12,.62,.34,ry);m.box(i%2?'#ece8dc':'#dd6f26',x,h+.62,z,w*2/n-.12,.26,.18,ry);}}
   // 차만 다니는 길: 오른쪽은 갓길과 가드레일(강가는 난간), 왼쪽은 가운데 담과 마주 오는 길
   if(s>0){sweep('road',a,b,4,pf(p=>[[p.half+MG,0],[p.half+MG+1.3,-.02]]),[.8,.8,.82],{uv:'world',skip:yes});sweep('plain',a,b,4,pf(p=>[[p.half+MG+.02,0],[p.half+MG+.05,.2],[p.half+MG+.34,.22],[p.half+MG+.36,0]]),d=>tint('#b9b7af',.86+K.noise((d/4|0)*3.1,7,997,7)*.2),{skip:yes});
    const kd=d=>onBridge(d)?1:2;sweep('fence',a,b,4,pf(p=>[[p.half+MG+.2,.18],[p.half+MG+.2,kd(p.d)===1?1.5:1.12]]),'#ffffff',{skip:yes,uv:(d,e)=>rail(d,e,s,kd(d))});}
   else{sweep('conc',a,b,4,pf(p=>{const o=p.half+MG;return [[o,0],[o+.1,.28],[o+.24,.95],[o+.44,.95],[o+.58,.28],[o+.68,0]];}),d=>tint('#d6d2c8',.84+K.noise((d/4|0)*1.9,5,997,7)*.24),{uv:()=>[0,0,0,.2,.5,.2,.5,0],skip:yes});
    const E=p=>p.half+MG+.8,w=p=>C.apart(p.d),non=d=>yes(d)||C.apart(d)<2;
    for(const d of grid(a,b,4)){if(non(d+2))continue;const e=Math.min(b,d+4),kd=(conc(d+2)?1:onBridge(d+2)?2:0)*100,nl=Math.max(1,Math.round(w(at(d))/3.9)),v=1.16;sweep('hway',d,e,4,pf(p=>[[E(p)-.14,-.01],[E(p)+w(p)*.5,.05],[E(p)+w(p),-.01]]),[v*.985,v,v*1.01],{uv:(x,y,i)=>{const l=kd+nl*(1-i*.5),r=l-nl*.5;return [l,x,r,x,r,y,l,y];}});}
    for(const d of grid(a,b,4))if(!non(d+2)){line(d,d+4,p=>-(E(p)+.5),.16,YEL,.09);line(d,d+4,p=>-(E(p)+w(p)-.5),.16,WHITE,.09);}
    for(const d of grid(a,b,18,2))if(!non(d+3)){const n=Math.max(1,Math.round(C.apart(d+3)/3.9));for(let k=1;k<n;k++)line(d,Math.min(b,d+7),p=>-(E(p)+w(p)*k/n),.13,WHITE,.14);}
    sweep('conc',a,b,4,pf(p=>{const o=E(p)+w(p);return [[o,0],[o+.12,.9],[o+.34,.9],[o+.46,-.6]];}),d=>tint('#c9c6bd',.84+K.noise((d/4|0)*1.9,9,997,7)*.24),{uv:()=>[0,0,0,.2,.5,.2,.5,0],skip:non});}}}
 /* ---------- 옆길 ---------- */
 function cross(a,b){for(const [d,s,an,hw] of D.cross){if(d<a||d>=b||dug(d))continue;const [x0,z0]=P(d,s*(at(d).half+MG-.3)),dx=Math.sin(an),dz=Math.cos(an),len=hw>5?150:80,nx=-dz,nz=dx;let pa=null;for(let t=0;t<=len;t+=8){const x=x0+dx*t,z=z0+dz*t,q=C.nearest(x,z);if(t>24&&q.dist<at(q).half+MG+3)break;const h=Math.max(C.height(x,z,q),q.dist<at(q).half+MG+foot(q.d)+4?at(q).h:-9)+(t<8?.03:.14),e=[x-nx*hw,h,z-nz*hw],f=[x+nx*hw,h,z+nz*hw];if(pa){B(d,'road').quad(pa[0],pa[1],f,e,[0,1,0],[pa[0],pa[1],f,e].flatMap(p=>[p[0]/6,-p[2]/6]),[.8,.8,.82]);}pa=[e,f];}
   const lns=hw>=6?[-hw*.62,-hw*.22]:[-1.5];for(const [i,l] of lns.entries()){let t=9+R()*3;for(let j=0;j<(light?1:hw>=6?3:2);j++){const bus=hw>=6&&(j+i+d)%5===1,ln=bus?12.2:5.6,c=t+ln/2,x=x0+dx*c-dz*l,z=z0+dz*c+dx*l,q=C.nearest(x,z),h=Math.max(C.height(x,z,q),q.dist<at(q).half+MG+foot(q.d)+4?at(q).h:-9)+.1;t+=ln+1+R()*2.5;if(q.dist<at(q).half+MG+2.6)continue;const r=R();auto(d,x,h,z,Math.atan2(-dx,-dz),bus?'bus':r<.24?'taxi':r<.4?'van':r<.52?'truck':'car',bus?pick(['#2c62b4','#2f8a57']):r<.24?'#e8862c':pick(CARC),true);}}}}
 const light=Q.trees<1000;
 /* ---------- 땅: 10m 칸. 가장 가까운 길이 이 덩어리에 속하는 칸만 짓는다 ---------- */
 const node=new Map(),key=(i,j)=>(i+4096)*8192+j+4096;
 const wet=(x,z)=>{const u=(x-D.x0)/D.cell,v=(z-D.z0)/D.cell,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,w=(p,q)=>D.kind[clamp(j+q,0,D.h-1)*D.w+clamp(i+p,0,D.w-1)]==='2'?1:0;return mix(mix(w(0,0),w(1,0),a),mix(w(0,1),w(1,1),a),b);};
 const N=(i,j)=>{const k=key(i,j);let n=node.get(k);if(!n){const x=i*g0,z=j*g0,q=C.nearest(x,z),p=at(q);let h=C.height(x,z,q);const w=wet(x,z),in_=q.dist<p.half+MG+C.walkAt(q.d,q.offset)+1.5,pit=cut(q.d)&&q.dist<p.half+MG+.5;if(w>0&&!(in_&&!p.bridge))h=mix(h,-5,smooth((w-.3)/.34));else if(in_&&!p.tunnel&&!p.bridge&&!cut(q.d))h-=.35;if(p.bridge&&q.dist<p.half+14)h=Math.min(h,p.h-4);n={x,z,h,q,pit,t:p.tunnel,w,c:C.kindAt(x,z)};node.set(k,n);}return n;};
 const nrm=(i,j)=>{const n=N(i,j);if(!n.n){const a=N(i-1,j).h,b=N(i+1,j).h,c=N(i,j-1).h,e=N(i,j+1).h,l=Math.hypot(a-b,2*g0,c-e);n.n=[(a-b)/l,2*g0/l,(c-e)/l];}return n.n;};
 const full=new Set();for(const b of D.bld){const x=(b[0]+D.x0)/g0,z=(b[1]+D.z0)/g0,r=Math.hypot(b[2],b[3])/2/g0+.2;for(let i=Math.floor(x-r);i<=x+r;i++)for(let j=Math.floor(z-r);j<=z+r;j++)full.add(key(i,j));}
 const lawn=(x,z,q)=>!full.has(key(Math.floor(x/g0),Math.floor(z/g0)))&&q.dist<80&&!onBridge(q.d)&&!D.cross.some(c=>Math.abs(c[0]-q.d)<c[3]+7&&c[1]===Math.sign(q.offset));
 function* ground(c,a,b){const me=chunks.indexOf(c),RG=Q.ground,seen=new Set();let n=0;for(let d=a;d<=b;d+=30){const p=at(Math.min(L,d));for(let i=Math.floor((p.x-RG)/g0);i<(p.x+RG)/g0;i++)for(let j=Math.floor((p.z-RG)/g0);j<(p.z+RG)/g0;j++)seen.add(key(i,j));}
  for(const k of seen){const I=Math.floor(k/8192)-4096,j=k%8192-4096,m=N(I,j);if(clamp(Math.floor(m.q.d/CH),0,chunks.length-1)!==me||m.q.dist>RG+30)continue;if(++n%40===0)yield;const q4=[N(I,j+1),N(I+1,j+1),N(I+1,j),m];if(q4.every(q=>q.w>.72)||q4.some(q=>q.pit))continue;const T1=q4.some(q=>q.t&&q.q.dist<24),T0=q4.some(q=>!q.t&&q.q.dist<24);if(T1&&T0&&Math.max(...q4.map(q=>q.q.d))-Math.min(...q4.map(q=>q.q.d))<300)continue;
   const hs=q4.map(q=>q.h),steep=Math.max(...hs)-Math.min(...hs)>3.2&&!onBridge(m.q.d),gd=type(m.q.d),kind=steep||m.c===3?'leafy':m.c===1||m.c===4||m.w>.12||gd==='garden'&&m.q.dist<60||lawn(m.x+5,m.z+5,m.q)?'grass':'city',v=.82+K.noise(I*.37,j*.41,997,8)*.3,c=kind==='leafy'?[v,v,v*.96]:kind==='grass'?m.c===4?[v*1.5,v*1.2,v*.7]:[v*1.02,v,v*.9]:[v*1.42,v*1.45,v*1.5],s=kind==='city'?1/7:1/6,mm=B(m.q,kind);
   mm.quad(...q4.map(q=>[q.x,q.h,q.z]),[0,1,0],q4.flatMap(q=>[q.x*s,-q.z*s]),c);mm.n.splice(-12,12,...nrm(I,j+1),...nrm(I+1,j+1),...nrm(I+1,j),...nrm(I,j));}}
 /* ---------- 지하차도 ---------- */
 const HI=5.7,hall=d=>!!V.hall?.(d+.01);
 function under(a,b){const top=p=>(o)=>{const x=p.x-p.tz*o,z=p.z+p.tx*o;return C.wild(x,z)-p.h;};
  // 내려가는 길 양옆의 옹벽과, 그 위의 땅
  for(const s of [-1,1]){const pf=side(s),no=d=>!cut(d);sweep('conc',a,b,4,pf(p=>{const o=p.half+MG+.05,H=Math.max(.5,top(p)(s*(o+.4)))+.95;return [[o,0],[o,H*.5],[o,H],[o+.42,H],[o+.43,H-1.1]];}),(d,i)=>{const v=.84+K.noise((d/4|0)*1.3,s*3,997,7)*.24;return tint('#cfcabd',v*(i===(s>0?0:3)?.8:1));},{uv:(d,e,i)=>[d/8,0,d/8,.5,e/8,.5,e/8,0],skip:no});
   sweep('plain',a,b,4,pf(p=>[[p.half+MG-.02,.02],[p.half+MG+.02,.62],[p.half+MG+.06,.62]]),d=>(d/8|0)%2?tint('#d99f2f',.8):tint('#4a443c',.8),{skip:no});
   sweep('city',a,b,4,pf(p=>{const o=p.half+MG+.46,f=top(p);return [0,5,10,15].map(e=>[o+e,Math.max(.4,f(s*(o+e)))+.04]);}),[1.2,1.22,1.26],{uv:'world',skip:no});}
  for(const [ta,tb,name] of D.tunnels){if(tb<a||ta>b)continue;const A=Math.max(a,ta),E=Math.min(b,tb),warm=V.warm(ta),box=p=>{const r=p.half+MG+.5;return [[r,0],[r,2.9],[r,HI],[r*.5,HI],[0,HI],[-r*.5,HI],[-r,HI],[-r,2.9],[-r,0]];},VV=[0,.085,.168,.34,.5,.66,.832,.915,1];
   if(E>A){sweep('tube',A,E,4,box,(d,i)=>{const wall=i<2||i>5,n=(d-ta)/8,sd=.5+.5*Math.cos((n-Math.floor(n)-.5)*Math.PI),v=(.62+.1*sd)*(Math.min(d-ta,tb-d)<16?1.25:1);return tint(wall?(warm?'#d8c39a':'#c9cdc4'):(warm?'#8d7f66':'#747d80'),v*(wall?1:.84));},{uv:(d,e,i)=>[d/8,VV[i],d/8,VV[i+1],e/8,VV[i+1],e/8,VV[i]],skip:hall});
    for(const s of [-1,1]){const pf=side(s),flatU=()=>[.06,.5,.06,.5,.06,.5,.06,.5];sweep('tube',A,E,4,pf(p=>[[p.half+MG+.47,1.5],[p.half+MG+.47,1.95]]),tint(warm?'#c9602c':'#2f79b5',.9),{uv:flatU,skip:hall});sweep('tube',A,E,4,pf(p=>[[p.half+MG,0],[p.half+MG,.5],[p.half+MG+.5,.5]]),d=>(d/8|0)%2?tint('#d99f2f',.6):tint('#4a443c',.6),{uv:flatU,skip:hall});}
    for(const d of grid(A,E,8,ta+6))if(d<tb-1&&!hall(d))for(const s of [-1,1]){const p=at(d),[x,z,h]=P(d,s*p.half*.5),ry=ryOf(p),y=h+HI-.14;B(d,'glow').box(warm?[2.5,1.95,1.25]:[2.2,2.35,2.5],x,y,z,.42,.1,5.2,ry);B(d,'plain').box('#2c2a28',x,y+.06,z,.62,.08,5.5,ry);if(s>0){const q=P(d,0);pool('tpool',d,q[0],q[2]+.1,q[1],p.half*3,15,ry,tint(warm?'#ffdca6':'#dfe9ff',.85));}}
    for(const d of grid(A,E,32,ta+22))for(const s of [-1,1]){if(d>tb-10||hall(d))continue;const p=at(d),ry=ryOf(p),[x,z,h]=P(d,s*(p.half+MG+.4)),g=B(d,'glow');B(d,'plain').box('#1c5a3c',x,h+2.6,z,.16,.62,1.9,ry);g.box([.12,.85,.42],x-Math.cos(ry)*s*.03,h+2.66,z+Math.sin(ry)*s*.03,.16,.5,1.76,ry);}}
   for(const [d,dir] of [[ta,-1],[tb,1]]){if(d<a||d>=b)continue;const dd=d+dir*.3,p=at(dd),f=top(p),r=p.half+MG+.5,px=(o,y)=>[p.x-p.tz*o,p.h+y,p.z+p.tx*o],nm=[p.tx*dir,0,p.tz*dir],m=B(d,'conc'),pl=B(d,'plain'),n=8,H=o=>Math.max(HI+1.2,f(o)+1);
    for(let i=0;i<n;i++){const o0=-r-.6+(2*r+1.2)*i/n,o1=-r-.6+(2*r+1.2)*(i+1)/n;let q=[px(o0,HI),px(o1,HI),px(o1,H(o1)),px(o0,H(o0))];if(dir>0)q=[q[1],q[0],q[3],q[2]];m.quad(...q,nm,QU,tint('#c4bdae',.9+R()*.18));}
    pl.beam('#dcd6c8',[...px(-r-.6,H(-r)-.1)],[...px(r+.6,H(r)-.1)],.7,.55);for(const s of [-1,1])pl.box('#b9b2a4',px(s*(r+.45),0)[0]+p.tx*dir*.2,p.h,px(s*(r+.45),0)[2]+p.tz*dir*.2,.8,H(s*r),.8,ryOf(p));
    pl.beam('#e0b43a',px(-r,HI+.14).map((v,k)=>v+nm[k]*.2),px(r,HI+.14).map((v,k)=>v+nm[k]*.2),.12,.3);
    const t=K.sign(name,{w:640,h:104,bg:'#22473a',fg:'#fff',size:66}),sg=new T.Mesh(new T.PlaneGeometry(9.2,1.5),new T.MeshLambertMaterial({map:t,emissive:'#fff',emissiveMap:t,emissiveIntensity:.25}));sg.userData.own=1;sg.position.set(p.x+nm[0]*.5,p.h+HI+1.15,p.z+nm[2]*.5);sg.rotation.y=dir<0?ryOf(p)+Math.PI:ryOf(p);CK(d).g.add(sg);
    // 굴 위를 덮는 땅
    const q0=dir<0?ta:tb-13,q1=q0+13;sweep('city',q0,q1,4,q=>{const f2=top(q);return [-2,-1,-.5,0,.5,1,2].map(k=>{const o=k*(q.half+MG+.5)*(Math.abs(k)>1?.9:1);return [o,Math.max(HI+.7,f2(o))+.05];});},[1.2,1.22,1.26],{uv:'world'});}}}
 /* ---------- 가로등, 전봇대, 표지판, 정류장 ---------- */
 const lampC=d=>V.lamp(d)||({garden:'#ffb469',terminal:'#eaf2ff',sea:'#dfeaff'})[type(d)]||(d<600?'#ffb469':'#ffd29a');
 function street(a,b){
  for(const d of grid(a,b,33,24)){if(dug(d)||dug(d+6)||dug(d-6)||d>L-10)continue;const i=Math.round((d-24)/33),p=at(d),ry=ryOf(p),c=lampC(d),m=B(d,'plain');
   if(fast(d)){const both=C.apart(d)>8,o=-(p.half+MG+.34),[x,z,h]=P(d,o),y=h+.9;m.cyl('#5d666b',x,y,z,.14,10.4,7,.08);for(const e of both?[1,-1]:[1]){const [x2,z2]=P(d,o+e*3.4);m.beam('#5d666b',[x,y+10.3,z],[x2,y+10.9,z2],.1);m.box('#3b4247',x2,y+10.8,z2,.34,.14,1,ry+Math.PI/2);B(d,'glow').box(c,x2,y+10.73,z2,.26,.06,.84,ry+Math.PI/2);lampAt(d,x2,y+10.6,z2,c,1);}const [u,v]=P(d,-p.half*.2);pool('pool',d,u,h+.1,v,p.half*2.6,32,ry,tint(c,.9));continue;}
   for(const s of p.half>9?[-1,1]:[i%2?1:-1]){if(mouth(d,s,1))continue;const o=s*(p.half+MG+.75),[x,z,h]=P(d,o),[x2,z2]=P(d,s*(p.half+MG-2.1)),hh=type(d)==='garden'?6.4:8.6;m.cyl('#4b5358',x,h,z,.11,hh,6,.07);m.beam('#4b5358',[x,h+hh-.1,z],[x2,h+hh+.35,z2],.1);m.box('#3b4247',x2,h+hh+.26,z2,.34,.14,.95,ry+Math.PI/2);B(d,'glow').box(c,x2,h+hh+.2,z2,.26,.06,.8,ry+Math.PI/2);lampAt(d,x2,h+hh+.1,z2,c,1);const [px,pz]=P(d,s*(p.half*.62));pool('pool',d,px,h+.1,pz,p.half*(p.half>9?1.9:3),32,ry,c);
    if(i%3===0&&!onBridge(d)&&['town','boulevard','park'].includes(type(d))){const A=P(d,s*(p.half+MG+.85)),E=P(d,s*(p.half+MG+1.55)),cc=['#c8452f','#2f6f8f','#d99a2b'][i%9/3|0];for(const [u,v] of [[A,E],[E,A]])m.wall(u[0],u[1],v[0],v[1],h+4.6,h+6.6,null,cc);}}}
  // 전봇대와 전깃줄: 학교 앞에서 여의대방로까지의 동네 길
  const pole=d=>d<30||!V.poles(d)||dug(d)||mouth(d,1,1)?null:[d,at(d).half+MG+2.3];
  for(const d of grid(a,b,38,30)){const q=pole(d);if(!q)continue;const [x,z,h,p]=P(d,q[1]),m=B(d,'plain'),ry=ryOf(p);m.cyl('#8e8a82',x,h+.1,z,.17,10.2,7,.12);m.box('#6b6a66',x,h+9.1,z,1.9,.12,.12,ry);m.box('#6b6a66',x,h+8.2,z,1.5,.1,.1,ry);if(R()<.45)m.cyl('#7d8286',x+.45,h+6.9,z,.28,.95,8);m.box('#e0b43a',x,h+1,z,.42,1.3,.42,ry);const e=pole(d+38);if(e)for(const [dx,y] of [[-.85,9.2],[0,9.25],[.85,9.2],[-.6,8.3],[.6,7.7]]){const A=P(d,q[1]+dx),E=P(d+38,e[1]+dx);let was=[A[0],A[2]+y,A[1]];for(let k=1;k<=4;k++){const t=k/4,c=[mix(A[0],E[0],t),mix(A[2],E[2],t)+y-.75*4*t*(1-t),mix(A[1],E[1],t)];m.beam('#1d1f22',was,c,.035);was=c;}}}
  // 신호등
  for(const c of D.cross){const d=c[0]+c[3]+4;if(c[3]<6||d<a||d>=b||dug(d)||fast(d))continue;const p=at(d),s=1,[x,z,h]=P(d,p.half+MG+.9),[x2,z2]=P(d,p.half*.34),m=B(d,'plain'),ry=ryOf(p);m.cyl('#5d666b',x,h,z,.15,6.6,7,.12);m.beam('#5d666b',[x,h+6.3,z],[x2,h+6.5,z2],.14);for(const t of [.04,.46]){const X0=mix(x2,x,t),Z0=mix(z2,z,t);m.box('#1b1e21',X0,h+5.75,Z0,1.9,.62,.3,ry);['#ff3b30','#ffb02e','#2fd675'].forEach((cc,i)=>{const o=(i-1)*.58,cx=X0+Math.cos(ry)*o-p.tx*.17,cz=Z0-Math.sin(ry)*o-p.tz*.17;B(d,'glow').box(tint(cc,i===2?2.2:.1),cx,h+5.86,cz,.4,.4,.06,ry);if(i===2)lampAt(d,cx,h+6.05,cz,cc,.5);});}void s;}
  // 길 위의 안내판
  for(const [d,k] of V.boards)if(d>=a&&d<b){const p=at(d),h=p.h,m=B(d,'plain'),ry=ryOf(p),o=p.half+MG+.5,A0=P(d,o),E0=P(d,-o),ux=Math.cos(ry),uz=-Math.sin(ry),bw=p.half>9?8.2:6.4,V=1-(k+1)*170/1024,uv=[0,V+.006,1,V+.006,1,V+.164,0,V+.164],y=h+5.55,bh=bw*.29;for(const q of [A0,E0])m.cyl('#6c757a',q[0],h,q[1],.2,8,8);m.beam('#6c757a',[A0[0],h+7.7,A0[1]],[E0[0],h+7.7,E0[1]],.26);m.beam('#6c757a',[A0[0],h+6.1,A0[1]],[E0[0],h+6.1,E0[1]],.2);const bx=p.x-p.tx*.25,bz=p.z-p.tz*.25,A=[bx-ux*bw/2,bz-uz*bw/2],E=[bx+ux*bw/2,bz+uz*bw/2],n=[-(E[1]-A[1]),E[0]-A[0]],[p0,p1]=n[0]*-p.tx+n[1]*-p.tz>0?[A,E]:[E,A];B(d,'board').wall(p0[0],p0[1],p1[0],p1[1],y,y+bh,uv,'#ffffff');m.wall(p1[0]+p.tx*.1,p1[1]+p.tz*.1,p0[0]+p.tx*.1,p0[1]+p.tz*.1,y,y+bh,null,'#8c9498');}
  // 정류장, 길가의 화분과 우체통
  for(const d of grid(a,b,230,150)){const s=Math.round((d-150)/230)%2?1:-1;if(fast(d)||dug(d)||dug(d+20)||dug(d-20)||onBridge(d)||type(d)==='garden'||mouth(d,s,6)||d>L-200)continue;const p=at(d),[x,z,h]=P(d,s*(p.half+MG+3.6)),ry=ryOf(p),m=B(d,'plain'),y=h+.17,off=(u,v)=>[x+p.tx*u-p.tz*v,z+p.tz*u+p.tx*v];for(const e of [-2.6,2.6]){const [u,v]=off(e,0);m.box('#3d474d',u,y,v,.14,2.5,.14,ry);}m.box('#3d474d',x,y+2.5,z,1.9,.14,6,ry);{const [u,v]=off(0,s*.75);m.box('#9fc0cc',u,y+.35,v,.06,1.95,5.4,ry);}{const [u,v]=off(0,s*.45);m.box('#8a6a48',u,y+.42,v,.42,.08,3.2,ry);}B(d,'glow').box('#f2f7ff',x,y+2.43,z,.5,.05,4.6,ry);lampAt(d,x,y+2.3,z,'#dfeaff',.5);{const [u,v]=off(3.3,.1);m.box('#2b3237',u,y,v,1.62,2.5,.2,ry);ctx.poster(d,u,y+.3,v,1.4,2.1,ry);}for(let i=0;i<(light?2:4);i++){const [u,v]=off(-2+R()*4,-s*.3);person(B(d,'folk'),u,y,v,ry+(s>0?-1:1)*Math.PI/2+(R()-.5)*.6);}}
  for(const d of grid(a,b,21,70)){const s=R()<.5?1:-1;if(fast(d)||dug(d)||onBridge(d)||mouth(d,s,2)||edge(d,s)===1)continue;const p=at(d),[x,z,h]=P(d,s*(p.half+MG+.6+R()*.3)),m=B(d,'plain'),ry=ryOf(p),t=R();if(t<.4){m.box('#7c7468',x,h+.17,z,.7,.5,1.9,ry);m.box('#5f7d3f',x,h+.66,z,.6,.3,1.75,ry);m.box(pick(['#d9587a','#e9b93a','#e77a3a']),x,h+.92,z,.46,.12,1.5,ry);}else if(t<.55)m.box('#3f6e58',x,h+.17,z,.5,1.25,.9,ry);else if(t<.66)m.cyl('#c8372d',x,h+.17,z,.16,.75,8,.13);}}
 /* ---------- 다리 ---------- */
 function bridges(a,b){for(const [b0,b1] of D.bridges){if(b1<a||b0>b)continue;const A=Math.max(a,b0-4),E=Math.min(b,b1+4),sea=type((b0+b1)/2)==='sea',lo=p=>-(p.half+MG+(fast(p.d)?C.apart(p.d)+1.5:foot(p.d)+.25)),hi=p=>p.half+MG+(fast(p.d)?.6:foot(p.d)+.25);
   if(E>A){sweep('plain',A,E,8,p=>[[hi(p),.17],[hi(p),-1.7],[hi(p)-1.6,-2.5]],(d,i)=>tint(i?'#7d8d97':'#9fb0ba',.95));sweep('plain',A,E,8,p=>[[lo(p)+1.6,-2.5],[lo(p),-1.7],[lo(p),.17]],(d,i)=>tint(i?'#9fb0ba':'#7d8d97',.95));
    for(const d of grid(A,E,sea?60:31,b0+12)){const p=at(d),w=hi(p)-lo(p),c=(hi(p)+lo(p))/2,[x,z]=P(d,c);B(d,'plain').box('#a39c90',x,-6,z,w*.82,p.h-2.4+6,2.8,ryOf(p));}
    if(!fast(A+1))for(const d of grid(A,E,7.5,b0+6))for(const s of [-1,1]){const p=at(d),[x,z,h]=P(d,s*(p.half+MG+foot(d)-.3));lampAt(d,x,h+.5,z,'#ffb56b',.5);B(d,'glow').box('#ffb56b',x,h+.3,z,.18,.12,.3,ryOf(p));}
    if(!fast(A+1))for(const s of [-1,1])sweep('fence',A,E,4,side(s)(p=>[[p.half+MG+foot(p.d)-.05,.15],[p.half+MG+foot(p.d)-.05,1.5]]),'#ffffff',{uv:(d,e)=>rail(d,e,s,1)});}}}
 /* ---------- 사람, 세운 차 ---------- */
 const FL=['#ffcf5a','#d8442f','#ffffff','#9fe0ff'];
 const crowd=(d,s,o,o2,cheer,n,flags)=>{for(let i=0;i<n;i++){const dd=d+(i+R()*.7)*.95,p=at(dd),[x,z]=P(dd,s*(p.half+MG+mix(o,o2,R())));person(B(dd,'folk'),x,p.h+.17,z,ryOf(p)+(s>0?-1:1)*Math.PI/2+(R()-.5)*.9+(cheer?(s>0?-1:1)*-.35:0),{cheer,flag:flags&&R()<.3?pick(flags):''});}};
 function life(a,b){const has=d=>d>=a&&d<b;
  for(const s of [-1,1]){if(has(C.start-22))crowd(C.start-22,s,.9,3.6,1,light?34:62,FL);if(has(C.start+44))crowd(C.start+44,s,.9,3.4,1,light?10:20,FL);if(s>0&&has(C.finish-58))crowd(C.finish-58,s,.5,1.8,1,light?36:70,FL);if(s>0&&has(C.finish+10))crowd(C.finish+10,s,.5,1.8,1,light?14:26,FL);
   for(const q of C.spots)if(has(q.d+4)&&!fast(q.d)&&!dug(q.d)&&!mouth(q.d,s,8))crowd(q.d+4,s,.8,2.2,1,light?5:10,['#ffcf5a']);}
  const busy={town:.5,park:.45,boulevard:.62,garden:.6,bridge:.25,airport:.3,plaza:.7,hill:.1,mount:.12};
  for(const d of grid(a,b,light?15:9,C.start+70)){if(fast(d)||dug(d)||dug(d+4))continue;for(const s of [-1,1]){if(mouth(d,s,1)||R()>(busy[type(d)]||0))continue;const n=R()<.34?2:1,p=at(d),back=R()<.5,still=R()<.25;for(let i=0;i<n;i++){const u=s*(p.half+MG+1.7+R()*(foot(d)-2.3)*.9+i*.55),[x,z]=P(d+i*.25,u);if(!still&&path&&!mouth(d-9,s,2)&&!mouth(d+9,s,2)&&!mouth(d-4,s,2)&&!mouth(d+4,s,2)&&!dug(d-10)&&!dug(d+10)){path.push([d,u,Math.floor(R()*90),1.05+R()*.5,R()]);continue;}person(B(d,'folk'),x,p.h+.17,z,ryOf(p)+(still?(s>0?-1:1)*Math.PI/2:back?Math.PI:0)+(R()-.5)*.3,{pose:still?(R()<.4?'photo':'stand'):'walk'});}}}
  for(const s of [-1,1])for(const d of grid(a,b,7.1,14)){if(fast(d)||dug(d-8)||dug(d+8)||onBridge(d-8)||onBridge(d+8)||mouth(d,s,3.5)||['garden','boulevard','plaza','hill','mount','under'].includes(type(d)))continue;const p=at(d),o=s*(p.half+MG+foot(d)+1.35),[x,z]=P(d,o),f=e=>{const [u,v]=P(d+e,o);return ctx.taken(u,v,1.15)||Math.abs(C.height(u,v)-at(d+e).h)>.55||C.kindAt(u,v)===2;};if(!f(-2)&&!f(0)&&!f(2)&&R()<(light?.5:.66)){const r=R();auto(d,x,p.h+.1,z,ryOf(p)+(R()<.5?Math.PI:0),r<.22?'van':r<.36?'truck':'car',pick(CARC),false);}
   if(R()<.4){const [u,v]=P(d+1.5,s*(p.half+MG+foot(d)-.5-R()*.25)),y=p.h+.17,m=B(d,'plain'),ry=ryOf(p)+(R()-.5)*.4,k=R(),cs=Math.cos(ry),q=Math.sin(ry),LL=(e,w)=>[u+e*cs+w*q,v-e*q+w*cs];
    if(k<.34){m.box('#b08a5c',u,y,v,.5,.38,.6,ry);m.box('#a27c50',u,y+.38,v,.42,.3,.46,ry+.3);}else if(k<.6)for(let i=0;i<2;i++){const [e,w]=LL(0,i*.62);m.cyl(i?'#3d6f9e':'#4f8a62',e,y,w,.24,.78,8,.27);m.cyl('#2f3438',e,y+.78,w,.27,.05,8);}else for(let i=0;i<3;i++){const [e,w]=LL(0,i*.62-.6);m.cyl('#8d5a3c',e,y,w,.17,.34,7,.22);m.add(BUSH,['#5c7a3a','#6d8a44','#a8503f'][i],new T.Matrix4().makeTranslation(e,y+.56,w));}}}}
 const BUSH=new T.SphereGeometry(.3,7,5);
 /* ---------- 나무 ---------- */
 const PAL={ginkgo:['#f6cc3c','#f0bb30','#f7d65c','#e4c146'],maple:['#c2482a','#d9692b','#b8352a','#dd8a35'],plane:['#8fa04a','#a3a048','#7c9446','#b59a3e'],pine:['#4d6a3a','#58733f','#435f36','#62793f'],cherry:['#d9692b','#e08a38','#c8512c','#e6a446']},GREEN=['#6f8a45','#7f9650'];
 function forest(a,b,list){const add=(kind,d,x,z,y,s,o={})=>{const k=kind==='cherry'?'maple':kind;list.push({kind:k,x,y,z,s,ry:R()*6.3,color:kind!=='pine'&&R()<.16?pick(GREEN):pick(PAL[kind]),chunk:0,...o});};
  const ROW={town:[21,d=>R()<(d<600?.72:.45)?'ginkgo':'plane'],park:[16,()=>R()<.5?'plane':'maple'],boulevard:[17,()=>'ginkgo'],garden:[9.5,()=>'cherry'],airport:[19,()=>'plane'],plaza:[15,()=>'ginkgo'],hill:[8.5,()=>R()<.72?'pine':'cherry'],mount:[17,()=>R()<.6?'plane':'maple']};
  for(const d0 of grid(a,b,.5)){const t=type(d0),r=ROW[t];if(!r||Math.floor(d0/r[0])===Math.floor((d0-.5)/r[0])||d0<46||d0>L-60)continue;for(const s of [-1,1]){if(dug(d0)||dug(d0+14)||dug(d0-14)||onBridge(d0)||mouth(d0,s,3)||(d0<600&&s>0))continue;if(V.bare(d0,s))continue;const d=d0+R()*2,o=at(d).half+MG,[x,z,h]=P(d,s*(o+(t==='garden'?2.2:1.7)));add(r[1](d),d,x,z,h+.15,t==='garden'?1+R()*.25:.78+R()*.24);if(t==='garden'||t==='park'&&R()<.5){const [u,v]=P(d+4,s*(o+foot(d)+3.4+R()*2));if(!ctx.taken(u,v,2.5)&&C.kindAt(u,v)!==2)add(t==='garden'&&R()<.7?'cherry':'maple',d,u,v,C.height(u,v)-.1,1.05+R()*.4);}}}
  // 공원과 산, 강가의 빈 땅
  const green=type((a+b)/2)==='boulevard',want=Math.round(Q.trees/30*(green?2.2:1));for(let k=0,c=0;k<want*9&&c<want;k++){const d=a+R()*(b-a),s=R()<(green?.82:.5)?-1:1,p=at(d),base=p.half+MG+C.walkAt(d,s)+3,o=s*(base+Math.pow(R(),green?1.15:1.5)*(green?120:170)),[x,z]=P(d,o),q=C.nearest(x,z),t=C.kindAt(x,z);if(ctx.open(q,3)||V.thin(q,o,type)&&(V.river(q,o)||R()<.62)||q.d<a-40||q.d>b+40||q.dist<at(q).half+MG+C.walkAt(q.d,q.offset)+2.5||t===2||t===5)continue;const fr=type(q.d);if(!(t===3||t===1&&R()<(fr==='boulevard'||fr==='garden'||fr==='park'?.8:.35)||t===0&&lawn(x,z,q)&&R()<.25))continue;if(ctx.taken(x,z,3.5)||ctx.clear(x,z,-20)||s<0&&V.lawnd(q)||at(q).tunnel&&q.dist<9)continue;c++;add(R()<.28?'pine':R()<.5?'plane':'maple',q.d,x,z,C.height(x,z,q)-.2,1+R()*.7,{deep:q.dist>46});}}
 /* ---------- 덩어리 짓기 ---------- */
 const live=new Map(),queue=[],primer=new T.Group(),PM=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});scene.add(primer);let quads=0,trees=0,cur=null;
 // 새 덩어리의 점들을 그래픽 장치에 미리 올린다. 한꺼번에 보이는 순간 멈칫하지 않게, 세모 하나만 그려 나누어 올린다
 const prime=()=>{for(const m of primer.children)m.geometry.setDrawRange(0,Infinity);primer.clear();const e=queue.shift();if(!e||e.userData.dead)return;const g=e.geometry;g.setDrawRange(0,3);const m=new T.Mesh(g,PM);m.frustumCulled=false;m.matrixAutoUpdate=false;primer.add(m);};
 function* raise(i){const c=chunks[i],a=i*CH,b=Math.min(L,a+CH),step=f=>{hold(c);lot=c.parks;path=c.walks;try{f();}finally{hold(null);lot=path=null;}},list=[];c.g=new T.Group();c.m={};c.halo=[];c.pts=c.pool=null;c.parks=[];c.walks=[];const seed=n=>{R=K.seeded(1009*i+n);};
  seed(1);step(()=>road(a,b));yield;step(()=>{verge(a,b);});yield;step(()=>{seed(2);cross(a,b);under(a,b);bridges(a,b);});yield;
  {const g=ground(c,a,b);for(;;){let e;step(()=>{e=g.next();});if(e.done)break;yield;}}
  let n=0;for(const [q,k] of houses[i]){step(()=>ctx.house(q,k));if(++n%5===0)yield;}yield;
  step(()=>{seed(3);street(a,b);});yield;step(()=>{seed(4);life(a,b);});yield;step(()=>{seed(5);forest(a,b,list);for(const f of SIGHTS)f(a,b);V.dress?.(list,a,b,{C,P,at,mouth,R,MG});});yield;
  const was=c.m;for(const k in was){if(was[k].v)quads+=mesh1(c,k);yield;}c.wood=plant.plant(scene,list,CH);trees+=list.length;yield;seal(c);c.g.visible=false;c.g.traverse(o=>{if(o.geometry)queue.push(o);});live.set(i,c);}
 function drop(i){const c=live.get(i);live.delete(i);scene.remove(c.g);c.g.traverse(o=>{if(!o.geometry)return;o.userData.dead=1;o.geometry.dispose();if(o.userData.own){o.material.map?.dispose();o.material.dispose();}});c.wood.dispose();c.g=c.wood=c.pts=c.pool=null;
  if(node.size>26000)for(const [k,n] of node){if(Math.abs(n.q.d-i*CH)<CH*2||n.q.d<i*CH)node.delete(k);}}
 const AHEAD=Q.far+CH*1.6,BACK=Math.min(Q.far,420)+CH,mid=chunks.map(c=>at(c.d));let head=-1;
 const wantAt=d=>{let best=-1;for(let i=Math.max(0,Math.floor((d-CH)/CH));i<chunks.length&&i*CH<d+AHEAD;i++)if(!live.has(i)){best=i;break;}return best;};
 const spend=(ms,d,cam)=>{const t=performance.now();do{if(!cur){const i=wantAt(d);if(i<0){vista.stream(cam);if(performance.now()-t>ms*.6)break;if(!vista.stream(cam))break;continue;}cur={i,g:raise(i)};}if(cur.g.next().done)cur=null;}while(performance.now()-t<ms);};
 const keep=(i,d)=>(V.keep||[]).some(([a,b,e])=>i*CH<b&&(i+1)*CH>a&&d>a&&d<e);// 길이 한 바퀴 돌아 다시 만나는 자리
 const clean=d=>{for(const i of live.keys())if(!keep(i,d)&&((i+1)*CH<d-BACK||i*CH>d+AHEAD+CH*3))drop(i);};
 /* ---------- 이름난 곳: 멀리서도 보이므로 덩어리와 따로 둔다 ---------- */
 const SIGHTS=[],far=[];V.sights({...ctx,tint,LM,SIGHTS,far,hold,R:rr,ryOf,lampAt,mix,smooth,QU,foot,fast,person,auto,CARC,light,plant});
 const JR=J.make({...ctx,tint,far,SIGHTS,hold,mesh1,seal,prime:e=>queue.push(e),grid,light,R:rr,ryOf,person,auto,CARC,spans:SPANS,LM,plant,fast,chunkAdd:(d,o)=>CK(d).g.add(o)});
 const sea=WAT.sea,wat=WAT.wat;scene.add(sea);
 /* ---------- 마주 오는 차 ---------- */
 const TF=root.NamsanTraffic,TR=TF.make(scene,sky,light),WK=TF.walkers(scene,K,light),flow=(()=>{const order=['car','car','van','truck','taxi','bus','car','car','van'],cs=Array.from({length:light?12:22},(_,i)=>({d:-1,l:0,v:20+i*7%9,k:TF.pick(order[i%order.length],i),spin:0,c:order[i%order.length]==='bus'?['#3f86d8','#3f9a5f'][i%2]:order[i%order.length]==='taxi'?['#e07b1a','#d9dadb'][i%3?0:1]:TF.COLORS[(i*3)%10]}));let k=1;const r=()=>{k=(k*16807)%2147483647;return k/2147483647;};
  return (dt,d)=>{for(const c of cs){if(c.d<d-90||c.d>d+900){c.d=c.d<0?d+80+r()*700:d+420+r()*420;c.l=r();c.v=19+r()*9;}c.d-=c.v*dt;c.spin+=c.v*dt/.34;const w=c.d>0&&c.d<L?C.apart(c.d):0;if(w<=9||Math.abs(c.d-d)>Q.far*.95)continue;const p=at(c.d),n=Math.max(1,Math.round(w/3.9)),o=-(p.half+MG+.8+w*(Math.floor(c.l*n)+.5)/n);TR.put(c.k,p.x-p.tz*o,p.h+.04,p.z+p.tx*o,Math.atan2(-p.tx,-p.tz),-p.slope,c.c,{spin:c.spin,near:Math.abs(c.d-d)<190});}};})();
 /* 길가에 세워 둔 차와 옆길의 차: 덩어리마다 자리만 적어 두고 가까운 것만 그린다 */
 // 걷는 사람: [거리, 쪽, 벗어난 만큼, 방향, 모양, 빠르기, 박자]. 제자리 앞뒤 9m를 오간다
 function strollers(){for(const c of live.values()){if(!c.walks.length||Math.abs(c.d-eyeD)>CH*1.6)continue;for(const [d,o,k,v,ph] of c.walks){const span=18,q=(WK.time*v+ph*span*2)%(span*2),back=q>span,dd=d+(back?span*2-q:q)-9,near=q%span<1?q%span:1;if(Math.abs(dd-eyeD)>(light?85:150))continue;const p=at(dd);WK.put(k,p.x-p.tz*o,p.h+.17,p.z+p.tx*o,ryOf(p)+(back?Math.PI:0)*near,ph);}}WK.end();}
 const eye=new T.Vector3();let eyeD=0;function parked(d){eyeD=d;for(const c of live.values()){if(!c.parks.length||Math.abs(c.d-d)>CH*2.2)continue;for(const q of c.parks){const u=q[1]-eye.x,v=q[3]-eye.z;if(u*u+v*v<(light?90:150)**2)TR.put(q[0],q[1],q[2],q[3],q[4],0,q[5],{park:true,lit:q[6],near:u*u+v*v<(light?45:70)**2});}}}
 /* 함께 달리는 다른 차. 자리는 race.js가 정하고 여기서는 그리기만 한다. 부딪히면 들썩인다 */
 const rock=new Map();function traffic(list,dt=1/60){for(const [i,t] of (list||[]).entries()){let q=rock.get(i);if(!q)rock.set(i,q={a:0,v:0,b:0,w:0,spin:0,k:TF.pick(t.kind,i),c:t.kind==='bus'?['#3f86d8','#3f9a5f'][i%2]:t.kind==='taxi'?'#e07b1a':TF.COLORS[(i*3+1)%10]});if(t.rock){q.v+=t.rock*(t.side||1)*1.5;q.w+=t.rock*.9;t.rock=0;}const h=Math.min(dt,.05);q.v+=(-q.a*120-q.v*7)*h;q.a+=q.v*h;q.w+=(-q.b*140-q.w*8)*h;q.b+=q.w*h;q.spin+=(t.v||0)*dt/.34;
   if(!t.on||Math.abs(t.d-head)>Q.far*1.3)continue;TR.put(q.k,t.x,t.y+.04,t.z,t.yaw,t.slope,q.c,{brake:t.brake?1:0,turn:t.turn||0,spin:q.spin,tilt:clamp(q.a,-.09,.09)+(t.vo||0)*.006,nod:clamp(q.b,-.05,.05)+(t.brake?.012:0),near:Math.abs(t.d-head)<220});}TR.end();}
 const v=new T.Vector3();
 function update(dt,cam,d){time.value+=dt;const now=sky.now;TR.begin(dt,now.lamp>.12?1:.25,cam,smooth((now.lamp-.12)/.5));WK.begin(dt);scene.userData.vig=now.lamp;eye.copy(cam);glowAll(now);prime();head=d;spend(busyMs,d,cam);{const i=wantAt(d-CH*.2);if(i>=0&&i*CH<d+CH*1.5){/* 너무 빨리 와서 아직 못 지은 앞길은 바로 짓는다 */const g=cur&&cur.i===i?cur.g:raise(i);if(cur&&cur.i===i)cur=null;while(!g.next().done);}}clean(d);
  let first=true;for(const c of live.values()){const q=v.copy(cam).distanceTo(c.s.center)-c.s.radius;c.g.visible=q<Q.far&&Math.abs(c.d-d)<Q.far*2.2+CH;if(c.pts)c.pts.visible=now.lamp>.05;if(c.pool)c.pool.visible=now.lamp>.05;c.wood.update(first?dt:0,cam);first=false;}
  cast.beat.value+=dt;M.post.emissiveIntensity=.12+now.lamp*.5;wat.uniforms.fogc.value.copy(scene.fog.color);sea.position.set(cam.x,C.water,cam.z);{/* 물에 어릴 강 건너의 자리: 길과 나란한 선 */wat.uniforms.bank.value.set(...V.bank(d,at,C));wat.uniforms.lamp.value=now.lamp;}flow(dt,d);parked(d);strollers();for(const f of far)f.update(dt,cam,d,now);vista.update(d,cam);}
 const busyMs=light?3.2:5;
 /* 출발하기 전에 앞길을 미리 짓는다. tell(0~1)로 얼마나 지었는지 알린다 */
 async function ready(d,tell,cam={x:at(d).x,z:at(d).z}){clean(d);const n=Math.ceil((AHEAD+CH)/CH);for(;;){const t=performance.now();while(performance.now()-t<40){if(!cur){const i=wantAt(d);if(i<0){let k=0;while(performance.now()-t<40&&vista.stream(cam))k++;if(!k)return;break;}cur={i,g:raise(i)};}if(cur.g.next().done)cur=null;}tell?.(clamp(live.size/n,0,1));await new Promise(r=>setTimeout(r,0));}}
 const LAST=LM.find(l=>l.name===V.last)||{x:at(L).x,z:at(L).z};
 return {look,update,ready,traffic,cars:TR,M,plant,journey:JR,get chunks(){return [...live.values()];},get quads(){return quads;},get trees(){return trees;},time,marks:{tower:{position:new T.Vector3(LAST.x,0,LAST.z)}},life:cast,vista,live,node};
}
root.NamsanAir={make,plan};
})(globalThis);
