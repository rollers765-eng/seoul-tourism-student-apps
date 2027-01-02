/* 랠리카. 옆모습을 그려 두께를 주고 장식을 붙인 뒤, 한 대를 다섯 덩어리(칠·검은 부품·유리·등·바퀴)로 합친다. +z가 앞.
   cab이 있으면 속이 비치는 객실, out이 있으면 지붕까지 통짜인 차다. */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,M=K.M,V=(x,y,z)=>new T.Vector3(x,y,z),B='#131417',mix=(a,b,k)=>a+(b-a)*k;
const TYPES={ // fw·rw 앞뒤 바퀴, r 바퀴 크기, y0 바닥 높이, half 폭의 절반, cab 유리 객실(앞에서 뒤로)
 wedge:{fw:1.42,rw:-1.42,r:.42,y0:.45,half:.94,wx:.73,lock:.33,nose:2.24,tail:-2.24,lean:.15,sharp:1,out:[[2.24,.84],[2.14,.98],[.2,1.76],[-2.24,1.2]],shield:[[1.36,1.3],[.3,1.72]],win:[[[1.2,1.24],[.2,1.62],[-.86,1.4],[-.98,1.2]]]}};
// 옆모습 윤곽. 바퀴 자리는 둥글게 파낸다
function outline(t){const s=new T.Shape(),r=t.r+(t.gap||.09),y0=t.y0,arch=c=>{s.lineTo(c-r-.03,y0);s.absarc(c,t.r+.02,r,Math.PI*1.06,-Math.PI*.06,true);s.lineTo(c+r+.03,y0);};
 s.moveTo(t.tail+.12,y0+.06);if(!t.open){arch(t.rw);arch(t.fw);}s.lineTo(t.nose-.16,y0);
 if(t.out){s.lineTo(t.nose,y0+.12);for(const [z,y] of t.out)s.lineTo(z,y);s.lineTo(t.tail,y0+.16);}
 else{const f=y0+.19;s.quadraticCurveTo(t.nose,y0+.02,t.nose+.02,f);s.lineTo(t.nose-.02,t.hood-.25);s.quadraticCurveTo(t.nose-.08,t.hood-.1,t.nose-.34,t.hood-.07);const cz=t.cab?t.cab[0][0]:.7;s.quadraticCurveTo(t.fw,t.hood+.02,cz+.06,t.belt);s.lineTo((t.cab?t.cab[3][0]:t.tail+.3)-.04,t.belt+.02);s.quadraticCurveTo(t.tail+.1,t.deck,t.tail+.02,t.deck-.12);s.lineTo(t.tail-.03,y0+.28);s.quadraticCurveTo(t.tail,y0+.1,t.tail+.12,y0+.06);}return s;}
const poly=l=>{const s=new T.Shape();l.forEach(([z,y],i)=>i?s.lineTo(z,y):s.moveTo(z,y));s.closePath();return s;};
// 옆모습(x=앞뒤, y=높이)을 폭으로 밀어낸 뒤 (폭, 높이, 앞뒤)로 돌린다
function loft(shape,half,bevel,warp,limit=.62){const g=new T.ExtrudeGeometry(shape,{depth:half*2-bevel*2,steps:4,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel*.7,bevelOffset:-bevel*.7,bevelSegments:3,curveSegments:10});g.translate(0,0,-half+bevel);const P=g.attributes.position;for(let i=0;i<P.count;i++){const w=warp(-P.getZ(i),P.getY(i),P.getX(i));P.setXYZ(i,...w);}return smoothNormals(g,limit);}
// 각이 완만한 면끼리만 매끈하게 잇는다
function smoothNormals(g,limit){g.computeVertexNormals();const P=g.attributes.position,N=g.attributes.normal,map=new Map(),key=i=>`${Math.round(P.getX(i)*400)},${Math.round(P.getY(i)*400)},${Math.round(P.getZ(i)*400)}`,F=N.array.slice();for(let i=0;i<P.count;i++){const k=key(i);if(!map.has(k))map.set(k,[]);map.get(k).push(i);}
 for(const l of map.values())for(const i of l){let x=0,y=0,z=0;for(const j of l){const d=F[i*3]*F[j*3]+F[i*3+1]*F[j*3+1]+F[i*3+2]*F[j*3+2];if(d>limit){x+=F[j*3];y+=F[j*3+1];z+=F[j*3+2];}}const q=Math.hypot(x,y,z)||1;N.setXYZ(i,x/q,y/q,z/q);}return g;}
/* 차마다 다른 칠. 왼쪽이 앞, 가로 1024가 4.8m */
const star=(g,x,y,r,c)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<10;i++){const a=i*.6283-1.57,q=i%2?r*.45:r;g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q);}g.fill();},area=(g,c,l)=>{g.fillStyle=c;g.beginPath();l.forEach(p=>g.lineTo(...p));g.fill();};
const PAINT={
 baram(g,s){area(g,s.second,[[330,0],[700,0],[560,384],[150,384]]);area(g,s.accent,[[700,0],[742,0],[602,384],[560,384]]);area(g,s.accent,[[330,0],[312,0],[132,384],[150,384]]);},
 bulmat(g){for(const [c,k] of [['#ff8a1e',1],['#ffd23d',.68],['#fff4c4',.36]]){g.fillStyle=c;g.beginPath();g.moveTo(0,60);for(let i=0;i<7;i++){const y=70+i*48,l=(520+(i*173)%330)*k;g.quadraticCurveTo(l*.5,y-8,l,y+4);g.quadraticCurveTo(l*.55,y+26,90*k,y+36);}g.lineTo(0,384);g.fill();}},
 bam(g,s,r){const q=g.createLinearGradient(0,0,1024,0);q.addColorStop(0,'#141833');q.addColorStop(1,'#4b3f8f');g.fillStyle=q;g.fillRect(0,0,1024,384);for(let i=0;i<34;i++)star(g,r()*1024,r()*340,5+r()*17,i%4?s.second:'#ffe07a');area(g,s.accent,[[0,316],[1024,270],[1024,284],[0,338]]);},
 ttang(g,s){for(let i=0;i<7;i++)area(g,s.second,[[i*170,0],[i*170+70,0],[i*170-10,192],[i*170+70,384],[i*170,384],[i*170-80,192]]);},
 cream(g,s){g.fillStyle=s.second;g.fillRect(0,236,1024,148);['#e8762c',s.accent,'#f4c542'].forEach((c,i)=>area(g,c,[[600+i*44,0],[636+i*44,0],[516+i*44,384],[480+i*44,384]]));},
 berry(g){const q=g.createLinearGradient(0,0,1024,384);['#c9d0d5','#eef2f4','#b6bfc6','#e6ebee'].forEach((c,i)=>q.addColorStop(i/3,c));g.fillStyle=q;g.fillRect(0,0,1024,384);g.globalAlpha=.75;['#ff6fae','#ffc14d','#5fe0b8','#5aa7ff','#a07bff'].forEach((c,i)=>{g.fillStyle=c;g.fillRect(0,300+i*8,1024,8);});g.globalAlpha=1;},
 village01(g,s){g.fillStyle=s.second;g.fillRect(0,0,1024,56);g.fillRect(0,232,1024,18);g.fillStyle=s.accent;g.fillRect(0,262,1024,62);}};
// 한 장에 모은 그림: 위는 칠, 아래는 번호·이름, 구석은 단색 부품용 흰 칸
const A=1024,BOXES={num:[0,400,240,240],rally:[250,400,512,120],name:[250,530,512,110],plate:[250,650,512,140],sign:[0,800,640,150],white:[900,900,100,100],glass:[664,800,228,210]};
function atlas(spec){return K.texture(K.canvas(A,A,g=>{g.fillStyle=spec.color;g.fillRect(0,0,A,392);g.save();g.beginPath();g.rect(0,0,A,392);g.clip();PAINT[spec.id](g,spec,K.seeded(spec.no+5));
  {const q=g.createLinearGradient(0,300,0,392);q.addColorStop(0,'rgba(48,40,32,0)');q.addColorStop(1,'rgba(48,40,32,.3)');g.fillStyle=q;g.fillRect(0,300,A,92);}g.fillStyle='rgba(20,18,16,.15)';for(let i=0;i<220;i++){g.beginPath();g.arc((i*397)%A,354-((i*i*7)%60),1+(i%4),0,7);g.fill();}g.restore();
  const put=(k,text,fg,bg,size,round=18)=>{const [x,y,w,h]=BOXES[k];if(bg){g.fillStyle=bg;g.beginPath();g.roundRect(x+3,y+3,w-6,h-6,round);g.fill();}g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font=K.font(size);g.fillText(text,x+w/2,y+h*.53,w*.88);};
  put('num',String(spec.no),'#17181c','#fffdf5',165,spec.round?117:20);put('rally','서광 랠리','#fffdf5','#17335f',84);put('name',spec.name,'#fffdf5','#22252c',82);put('plate','서광 '+String(spec.no).padStart(2,'0')+' 랠','#1d2430','#f7f6ef',96);put('sign',spec.sign||spec.dept,spec.sign?spec.signInk||'#fff':'#17335f',spec.sign?spec.signBg||'#ae302d':'#fff4d6',spec.signSize||96);
  g.fillStyle='#fff';g.fillRect(...BOXES.white);
  // 통짜 차의 유리: 위는 하늘빛이 조금 비치고 아래는 깊다. 비스듬한 빛 한 줄기
  {const [x,y,w,h]=BOXES.glass,q=g.createLinearGradient(0,y,0,y+h);for(const [t,c] of [[0,'#31475a'],[.4,'#15212c'],[1,'#0a1016']])q.addColorStop(t,c);g.fillStyle=q;g.fillRect(x-6,y-6,w+12,h+12);g.save();g.beginPath();g.rect(x,y,w,h);g.clip();for(const [o,k,a] of [[.18,.17,.16],[.43,.05,.1]]){g.fillStyle=`rgba(190,222,245,${a})`;g.beginPath();g.moveTo(x+w*(o+.24),y);g.lineTo(x+w*(o+k+.24),y);g.lineTo(x+w*(o+k),y+h);g.lineTo(x+w*o,y+h);g.fill();}g.restore();}}),{repeat:false});}
const uvOf=(k,u,v)=>{const [x,y,w,h]=BOXES[k];return [(x+u*w)/A,1-(y+(1-v)*h)/A];};
let shared;
// 휠 모양: rally 여덟 살, sport 가는 열 살, steel 구멍 난 철휠, lock 험로용, aero 막힌 판
/* 그란투리스모 휠: 얇은 타이어, 큰 테, 가운데가 들어간 열 살, 구멍 뚫린 브레이크 판 */
function wheelGt(aero,lite){const w=new K.Bag(),q=n=>lite?Math.ceil(n*.62):n,lathe=(l,c,n=32)=>w.add(new T.LatheGeometry(l.map(v=>new T.Vector2(...v)),q(n)).rotateZ(-Math.PI/2),c),flat=x=>M(x,0,0,0,1,1,1,0,Math.PI/2),cyl=(r,l,n,c,x)=>w.add(new T.CylinderGeometry(r,r,l,q(n)),c,flat(x));
 lathe([[.258,-.1],[.3,-.118],[.329,-.106],[.338,-.07],[.338,.07],[.329,.106],[.3,.118],[.264,.108]],'#18181a',34);if(!lite)for(const x of [-.042,0,.042])w.add(new T.TorusGeometry(.3385,.0035,4,34).rotateY(Math.PI/2),'#060607',M(x,0,0));if(!lite)for(const r of [.279,.322])w.add(new T.TorusGeometry(r,.0025,4,36).rotateY(Math.PI/2),'#3c3d42',M(r<.3?.113:.109,0,0));
 lathe([[.216,-.02],[.232,.06],[.252,.104],[.266,.112],[.270,.104],[.262,.06],[.256,-.1]],'#f4f4f0',34);cyl(.24,.012,22,'#17181a',-.03);cyl(.186,.022,30,'#a4aab0',.008);cyl(.088,.03,18,'#3c4045',.014);if(!lite)for(let i=0;i<20;i++){const a=i/20*K.TAU;w.box('#33363b',.0198,Math.cos(a)*(i%2?.158:.126),Math.sin(a)*(i%2?.158:.126),.003,.012,.012,0,a);}
 if(aero){lathe([[.045,.088],[.15,.098],[.225,.088],[.238,.07]],'#e6e9ea',30);for(let i=0;i<9;i++){const a=i/9*K.TAU;w.box('#101114',.094,Math.cos(a)*.168,Math.sin(a)*.168,.008,.088,.018,0,a+.55);}cyl(.05,.05,16,'#2a2d31',.07);}
 else for(let i=0;i<5;i++){const a=i/5*K.TAU;for(const q of [-1,1])for(const [r,l,x,wd,t] of [[.085,.1,.064,.028,.03],[.185,.13,.086,.021,.026]]){const b=a+q*(r<.1?.16:.215);w.box('#fff',x,Math.cos(b)*r,Math.sin(b)*r,t,l,wd,0,b+q*.07);}w.box('#5d6268',.072,Math.cos(a+.63)*.034,Math.sin(a+.63)*.034,.014,.011,.011,0,a);}cyl(.055,.05,16,'#e4e5e5',.052);cyl(.03,.012,14,'#22252a',.082);return w.geometry();}
const RIMS={};
function wheel(kind,lite){if(kind==='gt'||kind==='gta')return wheelGt(kind==='gta',lite);const w=new K.Bag(),big=kind==='lock',flat=M(0,0,0,0,1,1,1,0,Math.PI/2),cyl=(r,l,n,c,x)=>w.add(new T.CylinderGeometry(r,r,l,n),c,M(x,0,0,0,1,1,1,0,Math.PI/2));
 w.add(new T.LatheGeometry([[.2,-.1],[.3,-.118],[.328,-.1],[.338,-.055],[.338,.055],[.328,.1],[.3,.118],[.228,.104]].map(v=>new T.Vector2(...v)),lite?20:26).rotateZ(Math.PI/2),'#1b1b1d');if(!lite)w.add(new T.TorusGeometry(.282,.006,4,28).rotateY(Math.PI/2),'#3b3c40',M(.114,0,0));
 const n=lite?10:big?14:20;for(let i=0;i<n;i++){const a=i/n*K.TAU;for(const q of [-1,1])w.box('#0f0f11',q*.056,Math.cos(a+q*.07)*.337,Math.sin(a+q*.07)*.337,.088,big?.036:.02,big?.075:.048,0,a+q*.07);}
 w.add(new T.LatheGeometry([[.196,.03],[.206,.085],[.222,.108],[.236,.108],[.236,.02],[.222,-.1]].map(v=>new T.Vector2(...v)),lite?20:26).rotateZ(-Math.PI/2),'#f4f4f0');cyl(.2,.02,18,'#26282b',.0);cyl(.152,.03,24,'#a9afb4',.012);cyl(.082,.036,16,'#4a4d52',.016);if(!lite)for(let i=0;i<12;i++){const a=i/12*K.TAU;w.box('#3a3d42',.0285,Math.cos(a)*.118,Math.sin(a)*.118,.003,.03,.01,0,a+.5);}w.add(new T.TorusGeometry(.231,.0065,lite?4:6,lite?20:32).rotateY(Math.PI/2),'#ffffff',M(.108,0,0));if(!lite)for(const o of [0,Math.PI])for(let i=0;i<5;i++){const a=o+(i-2)*.15;w.box('#b9b9b2',.1165,Math.cos(a)*.266,Math.sin(a)*.266,.003,.018,i%2?.022:.03,0,a);}
 const spoke=(a,wd,x=.075,tk=.028,l=.17)=>w.box('#fff',x,Math.cos(a)*(.04+l/2),Math.sin(a)*(.04+l/2),tk,l,wd,0,a);
 if(kind==='sport')for(let i=0;i<5;i++)for(const q of [-.13,.13])spoke(i/5*K.TAU+q,.022);
 else if(kind==='steel'){w.add(new T.CylinderGeometry(.2,.2,.02,24),'#e9e9e4',M(.066,0,0,0,1,1,1,0,Math.PI/2));for(let i=0;i<8;i++){const a=i/8*K.TAU;w.add(new T.CylinderGeometry(.026,.026,.006,lite?6:10),'#17181b',M(.078,Math.cos(a)*.145,Math.sin(a)*.145,0,1,1,1,0,Math.PI/2));}w.add(new T.SphereGeometry(.085,lite?8:14,lite?5:8),'#ffffff',M(.07,0,0,0,.5,1,1));}
 else if(kind==='aero'){cyl(.205,.03,24,'#dfe3e6',.075);for(let i=0;i<7;i++){const a=i/7*K.TAU;w.box('#17191c',.092,Math.cos(a)*.125,Math.sin(a)*.125,.004,.11,.034,0,a+.35);}}
 else if(big){for(let i=0;i<6;i++)spoke(i/6*K.TAU,.062,.07,.04);if(!lite)for(let i=0;i<12;i++){const a=i/12*K.TAU+.1;w.box('#2a2c30',.11,Math.cos(a)*.222,Math.sin(a)*.222,.012,.018,.018,0,a);}}
 else for(let i=0;i<8;i++)spoke(i/8*K.TAU,.042);
 if(kind!=='steel'){cyl(.044,.05,10,'#d9dadb',.085);for(let i=0;i<5;i++){const a=i/5*K.TAU+.3;w.box('#6a6e73',.1,Math.cos(a)*.026,Math.sin(a)*.026,.02,.01,.01,0,a);}}
 return w.geometry();}
function parts(){if(shared)return shared;
 /* 등: 조각 하나에 자리(lq: 가운데에서 잰 x, y와 반너비, 반높이)와 생김새(lk: 모서리 둥글기, 갈래, 칸 수, 테 굵기)를 실어 보내고
    점마다 고무 테, 은빛 테, 움푹한 안쪽, 알, 유리 덮개를 그린다. 그래서 가까이 봐도 모서리가 각지지 않고, 보는 쪽에 따라 속이 깊어 보인다
    1 알이 든 앞등 · 2 빛줄기 · 3 뒷등 · 4 깜빡이 · 5 후진등 · 6 검은 집 · 7 빨간 빛줄기 · 8 세모 앞등 · 9 세모 뒷등 */
 const lampM=()=>{const u={value:.5},m=new T.MeshBasicMaterial({vertexColors:true,transparent:true});m.userData.brake=u;m.customProgramCacheKey=()=>'lens';m.onBeforeCompile=s=>{s.uniforms.brake=u;
  s.vertexShader='attribute vec4 lq,lk;varying vec4 vQ,vK;varying vec3 vN,vT,vU,vE;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=lq;vK=lk;vN=normalMatrix*normal;vT=normalMatrix*(abs(normal.x)>.75?vec3(0.,0.,1.):vec3(1.,0.,0.));vU=normalMatrix*vec3(0.,1.,0.);vE=-(modelViewMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader=`uniform float brake;varying vec4 vQ,vK;varying vec3 vN,vT,vU,vE;
float sdR(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
vec4 lens(vec3 col){vec2 p=vQ.xy,b=vQ.zw;float r=vK.x,kd=floor(vK.y+.5),n=max(1.,vK.z),rim=vK.w,m=min(b.x,b.y),aa=max(length(vec2(dFdx(p.x),dFdy(p.x))),length(vec2(dFdx(p.y),dFdy(p.y)))),sd=sdR(p,b,r),A=clamp(.5-(sd+aa*.5)/aa,0.,1.);
 if(A<.02)discard;
 vec3 V=normalize(vE),N=normalize(vN),T=normalize(vT-N*dot(N,vT)),U=normalize(vU-N*dot(N,vU)-T*dot(T,vU));
 vec2 pv=vec2(dot(V,T),dot(V,U))/max(.34,dot(V,N)),q=abs(p)-b+r,g=(q.x>0.&&q.y>0.?normalize(q):q.x>q.y?vec2(1.,0.):vec2(0.,1.))*sign(p);
 float far=smoothstep(.0022,.008,aa),gk=min(.007,m*.13)*(1.-.75*far),bz=min(.0075,m*.15)*rim*(1.-.6*far),k=clamp((brake-.2)/.88,0.,1.),fine=smoothstep(.0035,.0012,aa),e=1.-dot(V,N),shine=1.;vec3 c;vec2 a=b.x>=b.y?p:p.yx,ba=b.x>=b.y?b:b.yx;
 if(kd==6.){c=vec3(.0075,.008,.0095)*(1.+1.6*smoothstep(-.012,-.003,sd)*max(0.,g.y));shine=.7;}
 else if(kd==2.||kd==7.){float f=1.-smoothstep(.35,1.,abs(a.y)/ba.y),cut=n>1.?mix(1.,smoothstep(.0,.0016+aa,abs(fract((a.x/ba.x*.5+.5)*n)-.5<0.?fract((a.x/ba.x*.5+.5)*n):1.-fract((a.x/ba.x*.5+.5)*n))*2.*ba.x/n),.8):1.;
  c=kd==7.?col*mix(.16+.30*f,.62+.5*f,k)*cut:col*(.62+1.1*f)*cut;shine=.35;}
 else if(kd>=8.){float w=2.*b.x/n,x=p.x/w+.5*n,h=p.y/b.y*.5+.5,i=floor(x),f=fract(x),up=min(f,1.-f)*2.-h,t1=up*w*.42,x2=x+.5,f2=fract(x2),dn=min(f2,1.-f2)*2.-(1.-h),t2=dn*w*.42,t=max(t1,t2);bool o=t1>t2;float ff=o?f:f2;
  float in1=smoothstep(.0022,.0022+aa,t),face=.62+.38*(ff<.5?1.:.35),core=smoothstep(.004,.016,t);vec3 glow=kd==9.?col*mix(.10+.20*core,.55+.55*core,k)*face:mix(col,vec3(.72,.84,1.),o?.0:.45)*(.45+1.25*core)*mix(face,1.,.4);c=mix(vec3(.011),glow,in1);}
 else{float s1=-gk,s2=-gk-bz;vec2 ib=b-gk-bz,p2=p-pv*min(.03,m*.55);float ir=max(r-gk-bz,0.),sd2=sdR(p2,ib,ir),wall=smoothstep(-.001,.003,sd2);vec2 a2=b.x>=b.y?p2:p2.yx,ia=b.x>=b.y?ib:ib.yx;
  float cw=2.*ia.x/n,cx=(clamp(floor((a2.x+ia.x)/cw),0.,n-1.)+.5)*cw-ia.x;vec2 d2=vec2(a2.x-cx,a2.y);vec2 dd=b.x>=b.y?d2:d2.yx;float d=length(d2),flute=mix(.9,.78+.22*cos(p2.x*6.2832/.011),fine);
  if(kd==1.){float rc=min(ia.y*.60,cw*.40),t=d/rc,fa=atan(dd.y,dd.x),bowl=mix(.05,.34,smoothstep(.2,1.,clamp(.5-dd.y/ia.y*.55,0.,1.)))*(1.+fine*.22*sin(fa*22.));
   c=mix(vec3(.86,.94,1.),col,.35)*bowl;c+=col*.55*exp(-max(0.,d-rc)*mix(90.,45.,clamp(rc*12.,0.,1.)));
   float ring=smoothstep(1.24+aa/rc,1.24,t);c=mix(c,vec3(.80,.87,.93)*(.16+.62*clamp(.5+dd.y/max(d,1e-4)*.6,0.,1.)),ring);
   vec3 eye=mix(mix(vec3(1.9),col*1.9,.5),col*1.4,smoothstep(.1,.7,t));eye=mix(eye,vec3(.35,.46,.62),smoothstep(.80,1.,t)*.75);c=mix(c,eye,smoothstep(1.+aa/rc,1.-aa/rc,t));}
  else if(kd==3.){float tube=1.-smoothstep(ia.y*.10,ia.y*.10+.003+aa,abs(sd2+ia.y*.30)),inn=smoothstep(-ia.y*.40,-ia.y*.46,sd2);vec2 cell=abs(fract(p2/.017)-.5)*.017;float dot1=(1.-smoothstep(.0028,.0045,length(cell)))*inn*fine;
   float lv=mix(.10,.80,k)*flute;lv=mix(lv,mix(.10,.88,k)+dot1*mix(.05,.34,k),inn);lv=mix(lv,mix(.36,1.14,k),tube);c=col*lv;
   if(n>1.){float q1=abs(a2.x-cx)-cw*.5;c*=mix(.30,1.,smoothstep(0.,.0022+aa,-q1));}c=mix(c,col*mix(.21,1.08,k),far);}
  else if(kd==4.)c=col*(.34+.34*flute+.22*(1.-smoothstep(.0,ia.y*.7,d)));
  else c=vec3(.34,.38,.41)*(.55+.55*flute)*(.8+.35*clamp(-p2.y/ia.y,-1.,1.));
  c=mix(c,(kd==3.?col*mix(mix(.06,.45,k),mix(.16,1.,k),far):vec3(.07,.078,.085))*(1.-.5*g.y),wall);
  float lit=clamp(.46+.54*(g.y*.9-dot(V,U)*.25),0.,1.);vec3 bezel=(kd==3.?vec3(.10,.012,.012)+vec3(.20)*lit*lit+col*.45*k:vec3(.74,.80,.86)*(.07+.80*lit*lit));
  c=mix(c,bezel,smoothstep(s2-aa*.5,s2+aa*.5,sd));c=mix(c,vec3(.006),smoothstep(s1-aa*.5,s1+aa*.5,sd));}
 // 유리 덮개: 가장자리가 둥글게 말려 하늘빛이 맺힌다
 float ed=smoothstep(-min(.03,m*.8),-.002,sd);vec3 Nc=normalize(N+(T*g.x+U*g.y)*ed*.55),Rf=reflect(-V,Nc);float up=dot(Rf,(viewMatrix*vec4(0.,1.,0.,0.)).xyz),fr=.045+.955*pow(1.-max(0.,dot(V,Nc)),5.);
 c+=vec3(.78,.88,1.)*shine*(smoothstep(-.05,.7,up)*fr*.8+exp(-(up-.58)*(up-.58)*81.)*.075*smoothstep(.0,.3,m*12.));
 return vec4(c,A);}
`+s.fragmentShader.replace('#include <color_fragment>','vec4 ln=vK.y>.5?lens(vColor.rgb):vec4(vColor.rgb*1.7,1.);diffuseColor=ln;');};return m;};
 const made={},hook=root.RallyShine.hook;
 // 색으로 재질을 가른다: 밝은 무채색은 금속, 어두운 것은 고무와 플라스틱
 const metal=(m,lo,hi,k,rub,bright)=>hook(m,'metal'+lo,s=>{s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
  {float mx=max(vColor.r,max(vColor.g,vColor.b)),mn=min(vColor.r,min(vColor.g,vColor.b)),q=smoothstep(${lo},${hi},mx)${k<.7?'*(1.-smoothstep(.10,.24,mx-mn))':''};metalnessFactor=q*${k.toFixed(2)};roughnessFactor=mix(${rub.toFixed(2)},${bright.toFixed(2)},q);}`);});
 const glass=new T.MeshPhysicalMaterial({color:'#0a1117',roughness:.03,metalness:0,envMapIntensity:2.9,transparent:true,opacity:.68,clearcoat:1,clearcoatRoughness:.02});
 // 유리: 비스듬히 볼수록 더 비치고 덜 들여다보인다
 hook(glass,'deep',s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','{float e=1.-abs(dot(normalize(vViewPosition),normal));diffuseColor.a=mix(diffuseColor.a,.97,e*e*e);outgoingLight+=vec3(.020,.032,.046)*(1.+2.*e);}\n#include <opaque_fragment>');});
 shared={wheel:(k,l)=>made[k+(l?1:0)]||(made[k+(l?1:0)]=wheel(k,l)),wheelM:metal(K.paint({roughness:.55,metalness:.12,envMapIntensity:1.5}),'.18','.55',.42,.86,.24),black:metal(K.paint({roughness:.6,envMapIntensity:1.3}),'.30','.55',.65,.58,.24),lampM,glass};
 return shared;}
function build(spec,{lite=false}={}){
 const t={r:.34,y0:.27,half:.87,wx:.75,door:-.2,...TYPES[spec.body]},S=parts(),group=new T.Group(),body=new T.Group();group.add(body);
 const form=t.form?root.RallyForm.make(t,lite):null,H=t.half,solid=!!t.out,roofY=solid?Math.max(...t.out.map(p=>p[1])):form?form.roofY:t.cab?t.cab[2][1]:t.belt+.7,VH=Math.max(1.8,roofY),wedge=spec.body==='wedge',rimKind=spec.wheel||'rally';
 const paint=new K.Bag(),plain=new K.Bag(),dark=new K.Bag(),lamp=new K.Bag(),LQ=[],LK=[],add0=lamp.add;
 lamp.add=(g,c,m)=>{const f=g.index?g.toNonIndexed():g,n=f.attributes.position.count*4,a=f.attributes;for(const [to,k] of [[LQ,'lq'],[LK,'lk']])if(a[k])for(const v of a[k].array)to.push(v);else for(let i=0;i<n;i++)to.push(0);return add0.call(lamp,f,c,m);};
 const side=(y,z)=>H*(solid?1-Math.max(0,y-t.y0)*t.lean:1);
 const warp=solid?(x,y,z)=>[x*(1-Math.max(0,y-t.y0)*t.lean),y,z]:(x,y,z)=>{const e=Math.max(0,(Math.abs(z)-1.15)/.95),up=Math.max(0,(y-.62-t.y0+.27)/.5);let k=1-e*e*(t.square??.13)-up*up*.075;if(!t.open)for(const c of [t.fw,t.rw]){const d=Math.abs(z-c),q=t.r+.28;if(d<q&&y<t.r+.52)k+=(.05+(c<0?t.hip||0:0))*Math.cos(d/q*1.57)*Math.max(0,1-Math.abs(y-t.r-.24)/.3);}return [x*k,y,z];};
 // 칠한 면: 옆은 칠 그림을 그대로, 윗면은 가운데 줄 색을 쓴다
 const skin=(g,roof)=>{const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<P.count;i++){const y=P.getY(i),top=Math.abs(N.getY(i))>.75&&y>t.belt*.7,v=roof||(top&&y>VH*.82)?.9:top&&!solid?t.topv||.42+P.getX(i)*.12:Math.min(.99,y/VH);U.setXY(i,Math.max(.004,Math.min(.996,.5-P.getZ(i)/4.8)),.625+v*.375);}paint.add(g);};
 if(form){skin(form.geo.skin);dark.add(form.geo.under,'#0c0d0f');}else skin(loft(outline(t),H,t.sharp?.015:.07,warp,t.sharp?.97:.62));
 // 등·그릴·번호·문틈은 차체에 빛을 쏘듯 닿는 자리를 찾아 표면을 따라 붙인다. ax 보는 축, s 앞뒤·좌우, (a,b) 가운데, w·h 크기
 // 세모를 눈금칸에 나눠 담아 그 칸의 세모만 본다
 const shell=paint.p.slice(),GR={},Q0=.16,near=(ax,a,b)=>{let g=GR[ax];if(!g){g=GR[ax]=new Map();const ia=ax==='x'?2:0,ib=ax==='y'?2:1;for(let i=0;i<shell.length;i+=9){const A=[shell[i+ia],shell[i+3+ia],shell[i+6+ia]],U=[shell[i+ib],shell[i+3+ib],shell[i+6+ib]];for(let p=Math.floor((Math.min(...A)-1e-5)/Q0);p<=Math.floor((Math.max(...A)+1e-5)/Q0);p++)for(let q=Math.floor((Math.min(...U)-1e-5)/Q0);q<=Math.floor((Math.max(...U)+1e-5)/Q0);q++){const k=p*1000+q;let l=g.get(k);if(!l)g.set(k,l=[]);l.push(i);}}}return g.get(Math.floor(a/Q0)*1000+Math.floor(b/Q0))||[];};
 const cast=(ax,s,a,b)=>{const ia=ax==='x'?2:0,ib=ax==='y'?2:1,ic=ax==='x'?0:ax==='y'?1:2;let best=null;for(const i of near(ax,a,b)){const x1=shell[i+ia],x2=shell[i+3+ia],x3=shell[i+6+ia];if(a<Math.min(x1,x2,x3)-1e-6||a>Math.max(x1,x2,x3)+1e-6)continue;const y1=shell[i+ib],y2=shell[i+3+ib],y3=shell[i+6+ib],d=(y2-y3)*(x1-x3)+(x3-x2)*(y1-y3);if(Math.abs(d)<1e-9)continue;const u=((y2-y3)*(a-x3)+(x3-x2)*(b-y3))/d,v=((y3-y1)*(a-x3)+(x1-x3)*(b-y3))/d;if(u<-1e-5||v<-1e-5||u+v>1.00001)continue;const z=s*(u*shell[i+ic]+v*shell[i+3+ic]+(1-u-v)*shell[i+6+ic]);if(best===null||z>best)best=z;}return best===null?null:best*s;};
 const patch=(bag,col,ax,s,a0,b0,w,h,{round=.35,off=.01,nu=8,nv=5,skew=0,bulge=0,taper=0,bend=0,box='',red=0}={})=>{const dir=ax==='z'?s:ax==='x'?-s:-1,mid=cast(ax,s,a0,b0),pos=[],uv=[],idx=[],put=(a,b,d)=>ax==='x'?[d,b,a]:ax==='y'?[a,d,b]:[a,b,d];if(mid===null)return;const W=nu+1;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu*2-1,v=j/nv*2-1,U=mix(u,u*Math.sqrt(1-v*v/2),round),Y=mix(v,v*Math.sqrt(1-u*u/2),round),da=dir*U*w/2*(1+taper*Y),db=Y*h/2+skew*da+bend*Math.pow(Math.abs(U),2.6);let d=null,k=1;for(;k>.05;k-=.04){d=cast(ax,s,a0+da*k,b0+db*k);if(d!==null)break;}if(d===null){d=mid;k=0;}pos.push(...put(a0+da*k,b0+db*k,d+s*(off+bulge*(1-Math.max(u*u,v*v)))));uv.push(...(box?uvOf(box,(u+1)/2,(v+1)/2):[red,red]));if(i<nu&&j<nv){const n=j*W+i;idx.push(n,n+1,n+W+1,n,n+W+1,n+W);}}
  const mk=(P,U,I)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));if(I)g.setIndex(I);g.computeVertexNormals();return g;};bag.add(mk(pos,uv,idx),col);
  if(off>.02){const rim=[];for(let i=0;i<nu;i++)rim.push(i);for(let j=0;j<nv;j++)rim.push(j*W+nu);for(let i=nu;i>0;i--)rim.push(nv*W+i);for(let j=nv;j>0;j--)rim.push(j*W);const P=[],at=(n,back)=>{const q=pos.slice(n*3,n*3+3);if(back)q[ax==='x'?0:ax==='y'?1:2]-=s*(off+.03);return q;};rim.forEach((n,i)=>{const m=rim[(i+1)%rim.length];P.push(...at(n,1),...at(m,1),...at(m),...at(n,1),...at(m),...at(n));});bag.add(mk(P,P.slice(0,P.length/3*2).fill(red)),col);}};
 // 등 하나: 차체를 따라 휜 조각. 가장자리는 차체에 붙고 가운데만 살짝 부푼다. z를 주면 그 자리에 선 둥근 판이 된다
 const lens=(kind,s,a0,b0,w,h,{round=.35,n=1,col='#fff4d8',skew=0,bend=0,off=.008,bulge=.01,rim=1,ax='z',z=null}={})=>{const st=lite?.085:.034,cl=(v,a,b)=>Math.max(a,Math.min(b,Math.ceil(v))),nu=cl(w/st,lite?1:2,lite?12:44),nv=cl(h/st,lite?1:2,lite?3:9),dir=ax==='z'?s:-s,mid=z??cast(ax,s,a0,b0),P=[],Q=[],D=[],I=[],W=nu+1;if(mid===null)return;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu*2-1,v=j/nv*2-1,da=dir*u*w/2,db=v*h/2,at=k=>cast(ax,s,a0+da*k,b0+db*k+skew*da*k+bend*Math.pow(Math.abs(u*k),2.6));let k=1,d=z;if(d===null){for(;k>.05;k-=.02){d=at(k);if(d!==null)break;}if(d===null){d=mid;k=0;}}
   const A=a0+da*k,B1=b0+db*k+skew*da*k+bend*Math.pow(Math.abs(u*k),2.6),C=d+s*(off+bulge*(1-Math.max(u*u,v*v)));P.push(...(ax==='x'?[C,B1,A]:[A,B1,C]));Q.push(da*k,db*k,w/2,h/2);D.push(round*Math.min(w,h)/2,kind,n,rim);if(i<nu&&j<nv){const q=j*W+i;I.push(q,q+1,q+W+1,q,q+W+1,q+W);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('lq',new T.Float32BufferAttribute(Q,4));g.setAttribute('lk',new T.Float32BufferAttribute(D,4));g.setIndex(I);g.computeVertexNormals();lamp.add(g,col);};
 const seam=(ax,s,a,b,w,h)=>patch(dark,'#0b0c0e',ax,s,a,b,w,h,{round:0,off:.004,nu:w>h?10:1,nv:w>h?1:10});
 // 앞등과 뒷등
 const RED='#ff2010',AMB='#ff9a2a',head=(x,y,w,h,o={})=>lens(1,1,x,y,w+.03,h+.03,{n:(o.cores||[0]).length,round:o.round,skew:o.skew,rim:o.ring?1.8:1});
 const tail=(x,y,w,h,o={})=>{lens(3,-1,x,y,w+.03,h+.03,{col:RED,round:o.round,skew:o.skew,off:o.off,n:w>h*2?Math.round(w/h/2):1});if(h>w*1.15)lens(5,-1,x,y-h*.37,w*.66,h*.15,{round:.4,off:.022});};
 // 바퀴 둘레 덧댐: 차체 옆면에서 살짝 부풀어 오른 테
 const flare=(col,z,k=1)=>{const R=t.r+(t.gap||.09),cy=t.r+.02,a0=Math.asin(Math.max(-.9,(t.y0-cy)/(R+.04)))+.1,N=18,F=[[R+.075*k,.004],[R+.055*k,.04*k],[R+.01,.052*k],[R-.012,.044*k],[R-.012,-.12]];for(const s of [-1,1]){const P=[],I=[];let last=null;for(let i=0;i<=N;i++){const a=a0+(Math.PI-2*a0)*i/N,ca=Math.cos(a),sa=Math.sin(a);last=cast('x',s,z+ca*F[0][0],cy+sa*F[0][0])??last??s*H;for(const [q,o] of F)P.push(last+s*o,cy+sa*q,z+ca*q);}for(let i=0;i<N;i++)for(let j=0;j<F.length-1;j++){const n=i*F.length+j,m=n+F.length;s>0?I.push(n,n+1,m,n+1,m+1,m):I.push(n,m,n+1,n+1,m,m+1);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();if(col==='skin'){g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(P.length/3*2),2));skin(g.toNonIndexed());}else (col===B?dark:plain).add(g,col);}};
 const mirror=(x,y,z,col,s)=>{plain.add(new T.SphereGeometry(1,12,8),col,M(x+s*.09,y+.03,z,0,.1,.075,.055));dark.box(B,x+s*.02,y-.01,z+.01,.12,.03,.04);dark.box('#7e93a0',x+s*.09,y+.03,z-.05,.13,.085,.012);};
 const beam=(bag,col,a,b,w,h=w)=>{const v=V().subVectors(b,a),l=v.length(),m=new T.Matrix4().lookAt(V(),v,V(0,1,0));m.setPosition(a.clone().add(b).multiplyScalar(.5));m.multiply(new T.Matrix4().makeScale(w,h,l));bag.add(K.BOX,col,m);};
 const pipe=(col,a,b,r=.03,bag=dark)=>{const v=V().subVectors(b,a),l=v.length(),m=new T.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()),V(1,1,1));bag.add(new T.CylinderGeometry(r,r,l,form&&!lite?10:6),col,m);};
 const stick=(k,w,h,x,y,z,ry,rx=0)=>{const g=new T.PlaneGeometry(w,h),U=g.attributes.uv;for(let i=0;i<4;i++)U.setXY(i,...uvOf(k,U.getX(i),U.getY(i)));paint.add(g,'#fff',M(x,y,z,ry,1,1,1,rx));};
 const quad=(bag,col,z1,y1,z2,y2,w1,w2,off=.014)=>{const l=Math.hypot(z2-z1,y2-y1),ny=(z1-z2)/l,nz=(y2-y1)/l,g=new T.BufferGeometry(),p=[[-w1,y1,z1],[w1,y1,z1],[w2,y2,z2],[-w2,y2,z2]].map(([x,y,z])=>[x,y+ny*off,z+nz*off]);g.setAttribute('position',new T.Float32BufferAttribute([0,1,2,0,2,3].flatMap(i=>p[i]),3));g.computeVertexNormals();bag.add(g,col);};
 const driver=(x,y,z,hel,suit='#2d4a86')=>{dark.box('#a22a24',x,y,z-.18,.42,.62,.14,0,-.16);dark.add(new T.SphereGeometry(.15,12,8),hel,M(x,y+.31,z,0,1,1.05,1.1));dark.box('#17191c',x,y+.31,z+.14,.2,.09,.05);dark.box(suit,x,y,z,.36,.38,.22);};
 const spare=(x,y,z,k,ry=0,rx=0)=>{const n=dark.c.length;dark.add(S.wheel(rimKind),'#fff',M(x,y,z,ry,k,k,k,rx));S.wheel(rimKind).attributes.color.array.forEach((v,i)=>{dark.c[n+i]=v;});};
 const rack=(z0,z1,y,w,col='#1c1d20')=>{for(const s of [-1,1]){pipe(col,V(s*w,y,z0),V(s*w,y,z1),.022);for(const z of [z0,z1])pipe(col,V(s*w,y-.12,z),V(s*w,y,z),.018);}for(let i=0;i<5;i++){const z=z0+(z1-z0)*i/4;pipe(col,V(-w,y,z),V(w,y,z),.016);}};
 const lightbar=(y,z,w,n)=>{dark.box(B,0,y,z,w*2+.12,.05,.06);for(let i=0;i<n;i++){const x=-w+i*2*w/(n-1);dark.cyl('#1a1b1e',x,y+.09,z,.085,.09,lite?10:20,.085,Math.PI/2);lens(1,1,x,y+.09,.166,.166,{round:1,z:z+.046,bulge:.012,rim:1.3});}};
 const wing=(y,z,w,h=.24,col=spec.color)=>{plain.box(col,0,y,z,w,.035,.32,0,.1);plain.box(spec.accent,0,y+.03,z-.15,w,.06,.03);for(const s of [-1,1]){plain.box(spec.second,s*w/2,y,z,.03,.2,.36);plain.box(B,s*w*.32,y-h/2,z+.04,.035,h,.14);}};
 const lean=(x,y,z)=>{const top=t.cab?t.cab[1][1]:roofY;return [x*(1-Math.max(0,(y-t.belt)/(top-t.belt))*(spec.body==='offroad'?.07:.17)),y,z];};
 let glassG=null;
 if(t.cab){ // 객실: 유리 덩어리 위에 지붕과 기둥
  const c=t.cab,ch=H-.11,top=c[1][1];glassG=loft(poly(c.map(([z,y],i)=>[z,y-(i%3?.03:.05)])),ch,.03,lean);
  const rs=new T.Shape();rs.moveTo(c[1][0]+.07,c[1][1]-.055);rs.quadraticCurveTo((c[1][0]+c[2][0])/2,top+.06,c[2][0]-.07,c[2][1]-.05);rs.lineTo(c[2][0]-.04,c[2][1]-.1);rs.lineTo(c[1][0]+.04,c[1][1]-.1);rs.closePath();const rg=loft(rs,ch+.015,.03,lean);if(spec.top2)plain.add(rg,spec.top2);else skin(rg,true);
  const P3=(x,y,z)=>V(...lean(x,y,z));for(const s of [-1,1]){const e=s*(ch+.005);beam(plain,spec.color,P3(e,c[0][1]-.04,c[0][0]),P3(e,c[1][1]-.06,c[1][0]),.075,.085);beam(plain,spec.post||spec.color,P3(e,c[3][1]-.04,c[3][0]),P3(e,c[2][1]-.06,c[2][0]),t.slim?.05:.08,t.slim||.17);beam(plain,B,P3(e,t.belt,t.door-.03),P3(e,top-.06,t.door),.05,.1);if(c[2][0]<-1.4)beam(plain,spec.color,P3(e,t.belt,-1.05),P3(e,top-.06,-1.05),.05,.12);beam(plain,B,P3(e,c[0][1]-.03,c[0][0]-.02),P3(e,c[3][1]-.03,c[3][0]+.02),.045);
   beam(dark,'#e8e8e4',P3(s*.6,t.belt-.2,t.door-.5),P3(s*.62,top-.11,t.door-.42),.045);driver(s*.34,t.belt-.14,t.door+.06,s<0?spec.accent:'#f0f0ee');mirror(s*(H-.01),t.belt+.06,c[0][0]-.26,spec.color,s);patch(dark,B,'x',s,t.door+.02,t.belt-.13,.16,.035,{off:.022,nu:3,nv:2});const z0=Math.min(c[0][0]-.13,t.fw-t.r-.18),z1=Math.max(t.door-.13,t.rw+t.r+.18),y1=t.belt-.05,y0=t.y0+.16;for(const z of [z0,z1])seam('x',s,z,(y0+y1)/2,.012,y1-y0);seam('x',s,(z0+z1)/2,y0,z0-z1,.012);}
 }
 if(form&&t.form.cab){ // 매끈한 차체: 유리와 기둥과 지붕이 한 면으로 이어진다
  const g=form.geo,F=t.form.cab;glassG=g.glass;for(const k of ['post','tailpost'])if(g[k])spec.post?plain.add(g[k],spec.post):skin(g[k]);if(g.pillar)plain.add(g.pillar,'#0e0e0f');plain.add(g.trim,'#0d0d0e');if(spec.top2)plain.add(g.roof,spec.top2);else skin(g.roof,true);
  // 실내: 계기판, 운전대, 좌석과 안전 기둥, 헬멧 쓴 두 사람
  const fy=t.form.sit||F.yr[0]-.53,dz=t.door,sx=F.wb*.46;dark.box('#15171b',0,F.yb[0]-.02,F.F0-.42,F.wb*1.7,.10,.34,0,.1);dark.add(new T.TorusGeometry(.15,.017,6,18),'#1d1f24',M(-sx,F.yb[0]+.01,dz+.52,0,1,1,1,-.35));for(const s of [-1,1]){driver(s*sx,fy,dz,s<0?spec.accent:'#f0f0ee');if(!lite&&!t.form.plainIn){pipe('#d9dbdc',V(s*F.wb*.84,t.belt-.2,dz-.42),V(s*F.wr*.9,F.yr[0]-.05,dz-.34),.024);pipe('#d9dbdc',V(s*F.wr*.9,F.yr[0]-.05,dz-.34),V(s*F.wr*.84,F.yr[1]-.05,F.R1+.1),.02);}{const g=new T.SphereGeometry(1,lite?8:16,lite?6:10),p=g.attributes.position;for(let i=0;i<p.count;i++)if(p.getZ(i)<0)p.setZ(i,p.getZ(i)*.22);g.computeVertexNormals();const mx=s*(F.wb+.155),my=F.yb[0]+.085,mz=F.F0-.44;if(!t.form.plainIn){plain.add(g,spec.color,M(mx,my,mz,0,.105,.062,.115));dark.box(B,s*(F.wb+.06),my-.045,mz+.02,.13,.022,.045);const w=new T.CylinderGeometry(.9,.9,.1,lite?8:16);dark.add(w,'#8fa3ae',M(mx,my,mz-.024,0,.1,.1,.055,Math.PI/2));}}
   for(const z of t.doors||[])seam('x',s,z,(form.side(z)+t.y0+.17)/2,.011,form.side(z)-t.y0-.17);if(t.doors)seam('x',s,(t.doors[0]+t.doors[t.doors.length-1])/2,t.y0+.17,t.doors[0]-t.doors[t.doors.length-1],.011);for(const z of (t.doors||[]).slice(1))patch(plain,spec.color,'x',s,z+.15,form.side(z)-.055,.17,.03,{off:.022,round:.3,nu:4,nv:2});}
  if(!lite&&!t.form.plainIn){dark.box('#2a2d33',0,F.yr[0]-.05,dz-.34,F.wr*1.8,.04,.04);for(const s of [-1,1])seam('y',1,s*F.wb*.78,(F.F0+t.nose)/2-.06,.010,t.nose-F.F0-.5);}
 }
 if(solid){ // 통짜 차의 창은 겉에 붙인 검은 유리
  const pane=g=>{const P=g.attributes.position,U=g.attributes.uv||(g.setAttribute('uv',new T.BufferAttribute(new Float32Array(P.count*2),2)),g.attributes.uv);g.computeBoundingBox();const b=g.boundingBox,wide=b.max.x-b.min.x>1.9*Math.max(.01,0)&&b.max.z-b.min.z<.8;for(let i=0;i<P.count;i++){const u=wide?(P.getX(i)-b.min.x)/(b.max.x-b.min.x):(P.getZ(i)-b.min.z)/Math.max(.01,b.max.z-b.min.z),v=(P.getY(i)-b.min.y)/Math.max(.01,b.max.y-b.min.y);U.setXY(i,...uvOf('glass',.03+u*.94,.03+v*.94));}return g;};
  for(const w of t.win){const mz=w.reduce((a,p)=>a+p[0],0)/w.length,my=w.reduce((a,p)=>a+p[1],0)/w.length;dark.add(loft(poly(w.map(([z,y])=>[z+Math.sign(z-mz)*.03,y+Math.sign(y-my)*.03])),H+.004,0,warp,.9),'#101215');paint.add(pane(loft(poly(w),H+.009,0,warp,.9)),'#fff');}const f=t.shield,b=t.back,wide=(y,k)=>side(y)*k,shield=(...a)=>{const q=new K.Bag();quad(q,'#fff',...a);paint.add(pane(q.geometry()),'#fff');};shield(f[0][0],f[0][1],f[1][0],f[1][1],wide(f[0][1],.9),wide(f[1][1],.88));if(b)shield(b[0][0],b[0][1],b[1][0],b[1][1],wide(b[0][1],.82),wide(b[1][1],.82));
  for(const s of [-1,1]){const [z,y]=t.win[0][0];{const mz=z-(wedge?.22:.02),my=y+(wedge?.04:.12);mirror(cast('x',s,mz,my)??s*side(my),my,mz,wedge?'#23272b':B,s);}if(spec.body!=='bus')for(const e of [z+.06,t.win[0][3][0]-.05])seam('x',s,e,(t.y0+.18+y-.05)/2,.013,y-.05-t.y0-.18);}
 }
 for(const s of [-1,1]){if(!t.open){patch(dark,'#0f1012','x',s,(t.fw+t.rw)/2,t.y0+.085,t.fw-t.rw-t.r*2-.3,.12,{round:0,off:.035,nu:4,nv:1});for(const w of [t.fw,t.rw])dark.box('#141518',s*(H-.17),t.y0-.02,w-t.r-.115,.24,.2,.02);}}
 /* 앞뒤 공통: 그릴, 범퍼, 등, 번호판 */
 const ly=solid?t.y0+(wedge?.44:.34):t.hood-.26,gy=ly-.17,bw=H*.62;
 if(!t.open){
  for(const z of [t.fw,t.rw]){const hh=t.r+(form?.2:.3);dark.box('#08090a',0,t.y0+(hh-t.y0)/2,z,(H-(t.deep||.29))*2,hh-t.y0,(t.r+(form?.03:.08))*2);}
  if(!wedge)for(const z of [t.fw,t.rw])flare(spec.flare||B,z,t.swell||1);
  // 범퍼와 그릴
  const yb=t.y0+.09;patch(dark,'#1b1c1f','z',1,0,yb,H*(t.bump||1.84),.19,{round:.1,off:.05,nu:18,nv:3});patch(dark,'#191a1d','z',-1,0,yb+.01,H*(t.bump||1.76),.19,{round:.1,off:.05,nu:18,nv:3});dark.box('#8f9499',0,t.y0+.02,t.nose-.46,.9,.03,.5);if(!wedge&&!t.ev&&!t.hip&&!t.quad)for(const q of t.twin?[-.48,.48]:[-.48]){dark.cyl('#b9bcc0',q,t.y0+.06,t.tail+.02,.045,.22,12,.045,Math.PI/2);dark.cyl('#0c0c0d',q,t.y0+.06,t.tail-.092,.034,.01,10,.034,Math.PI/2);}{const hx=form?.44:.52;dark.add(new T.TorusGeometry(.045,.014,6,14),'#e5402f',M(hx,yb,form?(cast('z',1,hx,yb)??t.nose)+.05:t.nose+.05,Math.PI/2));}
  if(!wedge&&!t.plain){const gw=t.grille?.[0]??H*1.05,gh=t.grille?.[1]??.15;patch(dark,'#0a0b0c','z',1,0,gy,gw,gh,{round:.12,off:.007,nu:12});for(let i=0;i<4;i++)patch(dark,'#5a6066','z',1,0,gy-gh*.36+i*gh*.24,gw*.94,.014,{round:0,off:.016,nu:12,nv:1});for(const q of [-1,1])seam('y',1,q*H*.62,(t.cab?(t.cab[0][0]+t.nose)/2:0)-.05,.01,t.cab?t.nose-t.cab[0][0]-.42:0);}
  // 앞 번호판, 안개등, 옆 깜빡이, 주유구, 문손잡이
  patch(paint,'#fff','z',1,0,yb+.015,.4,.11,{round:0,off:t.face?.085:.056,nu:4,nv:1,box:'plate'});
  if(!t.plain)for(const q of [-1,1]){patch(dark,'#08090a','z',1,q*H*.43,yb+.03,.17,.1,{round:.4,off:.054,nu:5,nv:3});lens(1,1,q*H*.43,yb+.03,.12,.075,{round:1,off:.06});}
  for(const s of [-1,1])lens(4,s,t.fw-t.r-.17,solid?t.y0+.5:t.belt-.19,.09,.04,{ax:'x',col:AMB,round:.6});
  if(!wedge){const z=solid?t.rw-t.r-.24:t.rw-.1,y=solid?t.y0+.5:t.belt-.13,w=.075,h=.065;for(const q of [-1,1]){seam('x',1,z+q*w,y,.009,h*2);seam('x',1,z,y+q*h,w*2,.009);}}
  if(solid&&!wedge&&spec.body!=='bus')for(const s of [-1,1]){const z=t.win[0][3][0]+.1,y=t.win[0][0][1]-.14;patch(dark,'#0d0e10','x',s,z,y,.17,.045,{round:.3,off:.012,nu:4,nv:2});patch(dark,'#c3c9ce','x',s,z,y,.13,.018,{round:.3,off:.026,nu:4,nv:1});}
  // 브레이크 집게: 휠 살 사이로 보인다. 바퀴 안쪽에만 둔다
  for(const s of [-1,1])for(const z of [t.fw,t.rw])dark.box(spec.metal?'#e2a21f':'#c8321f',s*(t.wx+.045),t.r+t.r*.36,z+t.r*.12,.045,t.r*.2,t.r*.34,0,.3);
  // 등
  const ry=solid?t.y0+.42:t.deck-.25,body=spec.body;
  if(t.face){}
  else if(wedge){ // 프리즘을 늘어놓은 듯 세모로 나뉜 등
   for(const [s,y,h] of [[1,.925,.085],[-1,1.1,.095]]){lens(6,s,0,y,1.70,h,{round:.25});lens(s>0?8:9,s,0,y,1.64,h-.024,{n:16,col:s>0?'#fff4d8':RED,round:.1,off:.013});}}
  else for(const q of [-1,1]){
   if(t.eye)head(q*(H-.25),ly+.02,t.eye*2,t.eye*2,{round:1,ring:'#dfe4e6',nu:10,nv:10,edge:.06});else if(body==='muscle')for(const o of [0,.2])head(q*(H-.27-o),ly,.16,.16,{round:1,nu:8,nv:8});else if(t.low)head(q*(H-.33),ly,.42,.09,{skew:q*.16,cores:[-.28,.05,.36].map(k=>k*q)});else if(body==='bus')head(q*(H-.27),ly,.3,.16,{cores:[-.24,.24]});else head(q*(H-.32),ly,.36,.16,{skew:q*.14,cores:[-.2,.24].map(k=>k*q)});
   if(!t.low)lens(4,1,q*(H-.24),gy+.02,.13,.055,{col:AMB});
   if(t.low)tail(q*(H-.3),ry,.44,.075,{skew:q*.06});else if(body==='muscle')for(const o of [0,.17,.34])tail(q*(H-.2-o),ry,.13,.15,{round:.2});else if(body==='mini')tail(q*(H-.2),ry-.04,.17,.17,{round:1,nu:8,nv:8});else if(solid)tail(q*(H-.15),ry+.1,.12,.36,{round:.2});else tail(q*(H-.2),ry,.2,.26,{round:.3});}
  if(t.low&&!t.face)patch(dark,'#3a0c0c','z',-1,0,ry,.72,.05,{off:.01});if(!solid)seam('z',-1,0,ry-.18,H*1.5,.01);
  patch(paint,'#fff','z',-1,0,t.y0+.27,.46,.126,{round:0,off:.02,nu:4,nv:1,box:'plate'});if(!solid)patch(paint,'#fff','z',-1,0,t.deck-(t.nameY||(t.low?.18:.2)),t.low?.44:.7,t.low?.082:.13,{round:0,off:.012,nu:6,nv:2,box:'name'});
  const ny=t.y0+(solid?.44:t.numY||.37),nz=solid?(body==='bus'?.08:-.1):t.numZ??t.door+.24,ns=solid?.44:.44;for(const s of [-1,1]){patch(paint,'#fff','x',s,nz,ny,ns,ns,{round:0,off:.012,nu:4,nv:6,box:'num'});patch(paint,'#fff','x',s,nz-(solid?.62:.55),ny+.02,.6,.14,{round:0,off:.012,nu:4,nv:2,box:'rally'});}
 }
 (EXTRA[spec.id]||(()=>{}))({t,H,spec,paint,plain,dark,lamp,pipe,stick,spare,rack,lightbar,wing,quad,driver,roofY,V,beam,side,patch,lens,RED,AMB,seam,flare,head,tail,mirror,box:dark,cast,beam,form,lite});
 /* 합치기 */
 for(let i=0;i<plain.u.length;i+=2)[plain.u[i],plain.u[i+1]]=uvOf('white',.5,.5);const n=paint.p.length;for(const k of 'pnuc')paint[k]=paint[k].concat(plain[k]);
 const map=atlas(spec),paintM=new T.MeshPhysicalMaterial({map,vertexColors:true,alphaTest:.5,roughness:spec.metal?.27:.3,metalness:spec.metal?.68:form?.34:.14,clearcoat:spec.metal?.5:1,clearcoatRoughness:.035,envMapIntensity:2.05});
 // 칠: 아래쪽과 바퀴 집 둘레는 그늘지고, 모서리를 따라 윤기가 돈다. 통짜 차의 유리 칸은 따로 매끈하게
 root.RallyShine.hook(paintM,form?'coatF':spec.metal?'coatM':'coat',s=>{const [gx,gy,gw,gh]=BOXES.glass;s.uniforms.axle={value:new T.Vector4(t.fw,t.rw,t.r+.02,t.open?-9:t.y0)};s.uniforms.gbox={value:new T.Vector4(gx/A,1-(gy+gh)/A,(gx+gw)/A,1-gy/A)};
  s.vertexShader='varying vec3 vB;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvB=position;');
  s.fragmentShader='varying vec3 vB;uniform vec4 axle,gbox;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   bool pane=vMapUv.x>gbox.x&&vMapUv.x<gbox.z&&vMapUv.y>gbox.y&&vMapUv.y<gbox.w;
   if(pane)roughnessFactor=.04;else if(axle.w>-1.){float ao=mix(.58,1.,smoothstep(-.02,.34,vB.y-axle.w));float d=min(length(vec2(vB.z-axle.x,vB.y-axle.z)),length(vec2(vB.z-axle.y,vB.y-axle.z)))-axle.z;ao*=mix(.66,1.,smoothstep(.04,.24,d));diffuseColor.rgb*=ao;}`)
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nif(pane)metalnessFactor=0.;')
   .replace('#include <opaque_fragment>',form?`if(!pane){float fd=length(vViewPosition),nr=smoothstep(10.,3.5,fd);if(vColor.b<.012&&vColor.b>vColor.r*1.6){vec2 w=vec2(vB.x+vB.y*.7,vB.z)*46.;float tw=step(1.,mod(floor(w.x)+floor(w.y),2.));nr=smoothstep(5.5,2.4,fd);outgoingLight*=1.+nr*(tw*.8-.25);outgoingLight+=nr*tw*vec3(.005,.0055,.006);} // 탄소 섬유의 엇갈린 결
    else if(nr>0.){vec3 fc=floor(vB*430.);float h1=fract(sin(dot(fc,vec3(12.9,78.2,37.7)))*43758.5),h2=fract(h1*57.31),h3=fract(h1*113.7);float gl=pow(max(0.,dot(normalize(vViewPosition),normalize(normal+(vec3(h1,h2,h3)-.5)*1.3))),22.);outgoingLight+=diffuseColor.rgb*gl*step(.5,h2)*smoothstep(5.5,2.2,fd)*.2;}
     outgoingLight*=mix(1.07,.84,pow(1.-abs(dot(normalize(vViewPosition),normal)),1.6));} // 금속 가루
    #include <opaque_fragment>`:spec.metal?`if(!pane){vec3 v=normalize(vViewPosition);float f=1.-abs(dot(v,normal)),k=f*2.4+vB.y*.9+vB.z*.16;outgoingLight*=.94+.12*fract(sin(floor(vB.y*520.)*12.9898)*43758.5453)*smoothstep(7.,2.5,length(vViewPosition));outgoingLight*=mix(vec3(1.),.80+.46*cos(6.283*(k+vec3(0.,.33,.67))),.16+.34*f);} // 결을 낸 쇠붙이 위로 보는 쪽에 따라 도는 무지갯빛
    #include <opaque_fragment>`:'#include <opaque_fragment>')
   .replace('#include <opaque_fragment>','if(!pane){float e=1.-max(dot(normalize(vViewPosition),normal),0.);outgoingLight+=diffuseColor.rgb*e*e*e*.22;}\n#include <opaque_fragment>');});
 const main=paint.mesh(paintM),parts2=dark.mesh(S.black),lampM=S.lampM(),lights=lamp.mesh(lampM,{cast:false,receive:false});lights.geometry.setAttribute('lq',new T.Float32BufferAttribute(LQ,4));lights.geometry.setAttribute('lk',new T.Float32BufferAttribute(LK,4));lights.renderOrder=1;body.add(main,parts2,lights);if(glassG){const g=new T.Mesh(glassG,S.glass);g.renderOrder=2;body.add(g);}
 // 바퀴 네 개는 한 번에 그린다. 차마다 겉봉을 따로 쥐고, 차를 치우면 다음 차가 물려받는다
 const rimKey=rimKind+(lite?1:0),rims=RIMS[rimKey]||(RIMS[rimKey]=[]);
 const wheels=new T.InstancedMesh(rims.length?rims.pop():K.share(S.wheel(rimKind,lite)),S.wheelM,4),k=t.r/.34,at=[[1,t.fw,1],[-1,t.fw,1],[1,t.rw,0],[-1,t.rw,0]],E=new T.Euler(0,0,0,'YXZ'),Q=new T.Quaternion(),turn=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI),mt=new T.Matrix4(),pos=V(),sc=V(k*(t.r>.4?1.15:1),k,k),rim=new T.Color(spec.rim||'#ffffff');for(let i=0;i<4;i++)wheels.setColorAt(i,rim);wheels.castShadow=true;group.add(wheels);
 const roll=(steer,spin,air)=>{at.forEach(([s,z,f],i)=>{E.set(spin%K.TAU,f?-steer*(t.lock||.48):0,0);Q.setFromEuler(E);if(s<0)Q.multiply(turn);mt.compose(pos.set(s*t.wx,t.r-(air?.07:0),z),Q,sc);wheels.setMatrixAt(i,mt);});wheels.instanceMatrix.needsUpdate=true;};roll(0,0,false);wheels.computeBoundingSphere();
 let sag=0,sv=0;
 /* 차체의 쏠림: 밟으면 뒤가 눌리고, 멈추면 앞이 숙고, 돌면 바깥으로 기운다. 용수철처럼 한 번 출렁이고 선다.
    차의 자리, 빠르기, 카메라에는 닿지 않고 차체 그림만 기운다. 바퀴가 차체 밖으로 나오지 않게 기우는 한도를 둔다 */
 const SWAY=root.RallyDetail.ON.sway,heavy=t.half>.95?1.25:1,lim=(v,a)=>Math.max(-a,Math.min(a,v));let was=null,acc=0,nod=0,nv=0,tilt=0,tv=0,wave=0;
 const sway=(car,dt,calm)=>{if(was===null||dt<=0){was=car.speed;return;}const a=lim((car.speed-was)/dt,26);was=car.speed;acc+=(a-acc)*Math.min(1,dt*14);
  const on=car.air>.09?0:1,lat=(car.yawRate||0)*Math.abs(car.speed),soft=car.surface==='dirt'||car.surface==='grass'?1:.3,v=Math.min(1,Math.abs(car.speed)/24),D=car.d||0;
  const goN=on*lim(-acc*.0042*heavy,.05)+(car.boosting?-.014:0),goT=on*lim(lat*.00275*heavy,.05),n=Math.max(1,Math.ceil(dt/.02)),h=Math.min(dt,.1)/n;
  for(let i=0;i<n;i++){nv+=((goN-nod)*105-nv*8.6)*h;nod+=nv*h;tv+=((goT-tilt)*92-tv*8)*h;tilt+=tv*h;}nod=lim(nod,.06);tilt=lim(tilt,.06);
  if(calm){nod*=.5;tilt*=.5;}wave=Math.sin(D*.62)*.6+Math.sin(D*1.37+2)*.4;body.rotation.x=nod+wave*.005*soft*v*on;body.position.y+=Math.sin(D*.9+1)*.007*soft*v*on;body.rotation.z+=tilt;};
 return {group,body,wheels,spec,type:t,tall:roofY,dispose(){for(const o of body.children){o.geometry.dispose();}map.dispose();paintM.dispose();lampM.dispose();wheels.dispose();rims.push(wheels.geometry);},update(car,dt,calm){group.position.set(car.x,car.y+.07,car.z);group.rotation.set(-car.pitch,car.yaw,0,'YXZ');sv+=(-sag*160-sv*13)*dt-(car.landed?Math.min(1.6,car.landed*2):0);sag=Math.max(-.12,Math.min(.08,sag+sv*dt));const v=Math.abs(car.speed),rough=car.surface==='dirt'||car.surface==='grass'?Math.min(1,v/25)*.012:Math.max(0,Math.min(1,(v-14)/30))*(car.surface==='road'?.0035:.006);body.position.y=sag+(car.air>.09?.06:0)+(Math.random()-.5)*rough;body.rotation.z=car.roll*(t.half>.95?1.5:1)+(Math.random()-.5)*rough*.7;if(SWAY)sway(car,dt,calm);roll(car.steer,car.spin*.34/t.r,car.air>.09);lampM.userData.brake.value=car.braking?BRAKE[1]:BRAKE[0];}};
}
// 뒷등 밝기 [평소, 밟을 때]. 1.2를 넘기면 빛을 눌러 담는 셈에서 빨강이 살구색으로 뜬다
const BRAKE=[.2,1.08];
const whiten=g=>{const U=g.attributes.uv,[u,v]=uvOf('white',.5,.5);for(let i=0;i<U.count;i++)U.setXY(i,u,v);return g;};
/* 차마다 다른 장식 */
const EXTRA={
 berry({t,dark,plain,H,quad,side,lamp,stick,patch,seam,lite}){ // 모양은 처음 그대로 두고 접힌 선과 무지갯빛만 더했다
  const C=['#ff6fae','#ffc14d','#5fe0b8','#5aa7ff','#a07bff'];for(const s of [-1,1]){C.forEach((c,i)=>patch(plain,c,'x',s,.56-i*.1,.62+i*.0,.085,.045,{round:0,off:.012,skew:.0,nu:1,nv:1}));for(const z of [1.18,.12,-.98])seam('x',s,z,.86,.009,.5);seam('x',s,0,1.1,2.9,.008);for(const z of [.2,-.86])patch(dark,'#171a1d','x',s,z-.06,1.02,.16,.026,{round:.2,off:.012,nu:2,nv:1});for(let i=0;i<4;i++)patch(dark,'#1a1d20','x',s,-1.86-i*.07,.95,.022,.2,{round:0,off:.01,skew:-.5,nu:1,nv:2});}
  for(const q of [-1,1]){patch(dark,'#1a1d20','z',1,q*.56,.74,.34,.1,{round:.1,off:.012,nu:4,nv:2});for(let i=0;i<3;i++)patch(dark,'#6d757c','z',1,q*.56,.71+i*.03,.3,.007,{round:0,off:.02,nu:3,nv:1});}seam('z',-1,0,.94,1.5,.009);if(!lite)C.forEach((c,i)=>patch(plain,c,'z',-1,(i-2)*.05,.80,.04,.016,{round:0,off:.014,nu:1,nv:1}));quad(dark,'#5f6b73',.0,1.72,-2.1,1.23,.62,.72,.01);for(let i=1;i<7;i++)dark.box('#3f484f',0,1.735-i*.0705,-i*.3,1.3,.012,.03,0,-.23);for(const s of [-1,1])for(const z of [t.fw,t.rw]){for(const [a,b,c,d] of [[-.56,.62,-.3,.98],[-.3,.98,.3,.98],[.3,.98,.56,.62]])dark.box('#23272b',s*(H-.01),(b+d)/2,z+(a+c)/2,.12,.07,Math.hypot(c-a,d-b)+.03,0,-Math.atan2(d-b,c-a));}dark.box('#23272b',0,.56,t.nose-.0,1.7,.2,.08);stick('name',.7,.15,0,.98,t.tail-.02,Math.PI);}};
root.RallyCar={build,TYPES,PAINT,EXTRA};
})(globalThis);
