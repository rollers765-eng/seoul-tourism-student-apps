/* 랠리카. 옆모습을 그려 두께를 주고 장식을 붙인 뒤, 한 대를 다섯 덩어리(칠·검은 부품·유리·등·바퀴)로 합친다. +z가 앞.
   cab이 있으면 속이 비치는 객실, out이 있으면 지붕까지 통짜인 차다. */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,M=K.M,V=(x,y,z)=>new T.Vector3(x,y,z),B='#131417',mix=(a,b,k)=>a+(b-a)*k;
const TYPES={ // fw·rw 앞뒤 바퀴, r 바퀴 크기, y0 바닥 높이, half 폭의 절반, cab 유리 객실(앞에서 뒤로)
 hatch:{twin:1,fw:1.26,rw:-1.22,nose:2.02,tail:-1.86,hood:.93,belt:1,deck:1.02,cab:[[.98,.98],[.34,1.45],[-1.05,1.47],[-1.68,1.02]],door:-.25,wx:.72,lock:.34},
 sedan:{twin:1,fw:1.36,rw:-1.3,nose:2.2,tail:-2.2,hood:.86,belt:.93,deck:.98,cab:[[.98,.92],[.22,1.33],[-.8,1.35],[-1.6,.97]],door:-.2,low:1,wx:.72,lock:.34},
 muscle:{twin:1,fw:1.45,rw:-1.3,r:.36,half:.93,nose:2.38,tail:-2.12,hood:.95,belt:.99,deck:1.05,cab:[[.5,.98],[-.14,1.37],[-.92,1.38],[-1.92,1.03]],door:-.62,lock:.42},
 offroad:{fw:1.24,rw:-1.24,r:.43,y0:.47,half:.88,nose:1.96,tail:-1.94,hood:1.2,belt:1.25,deck:1.25,cab:[[.84,1.24],[.62,1.92],[-1.82,1.94],[-1.88,1.27]],door:-.28,wx:.7,lock:.32,eye:.13},
 buggy:{fw:1.3,rw:-1.12,r:.45,y0:.42,half:.56,nose:1.72,tail:-1.3,hood:.78,belt:.86,deck:.92,door:-.1,wx:.86,open:1},
 wedge:{fw:1.42,rw:-1.42,r:.42,y0:.45,half:.94,wx:.73,lock:.36,nose:2.24,tail:-2.24,lean:.15,sharp:1,out:[[2.24,.84],[2.14,.98],[.2,1.76],[-2.24,1.2]],shield:[[1.36,1.3],[.3,1.72]],win:[[[1.2,1.24],[.2,1.62],[-.86,1.4],[-.98,1.2]]]},
 bus:{twin:1,fw:1.5,rw:-1.42,r:.4,y0:.36,half:1,nose:2.38,tail:-2.36,lean:.035,out:[[2.38,1.0],[2.34,1.24],[2.24,2.2],[2.06,2.36],[-2.2,2.36],[-2.36,2.2]],shield:[[2.345,1.2],[2.27,1.92]],back:[[-2.365,1.95],[-2.365,1.4]],win:[1.9,1.0,.24,-.52,-1.28].map((z,i)=>[[z,1.22],[z,1.92],[z-(i?.66:.78),1.92],[z-(i?.66:.78),1.22]])}};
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
function wheel(kind,lite){if(kind==='gt'||kind==='gta')return wheelGt(kind==='gta',lite);const w=new K.Bag(),big=kind==='lock',flat=M(0,0,0,0,1,1,1,0,Math.PI/2),cyl=(r,l,n,c,x)=>w.add(new T.CylinderGeometry(r,r,l,n),c,M(x,0,0,0,1,1,1,0,Math.PI/2));
 w.add(new T.LatheGeometry([[.2,-.1],[.3,-.118],[.328,-.1],[.338,-.055],[.338,.055],[.328,.1],[.3,.118],[.228,.104]].map(v=>new T.Vector2(...v)),26).rotateZ(Math.PI/2),'#1b1b1d');w.add(new T.TorusGeometry(.282,.006,4,28).rotateY(Math.PI/2),'#3b3c40',M(.114,0,0));
 const n=big?14:20;for(let i=0;i<n;i++){const a=i/n*K.TAU;for(const q of [-1,1])w.box('#0f0f11',q*.056,Math.cos(a+q*.07)*.337,Math.sin(a+q*.07)*.337,.088,big?.036:.02,big?.075:.048,0,a+q*.07);}
 w.add(new T.LatheGeometry([[.196,.03],[.206,.085],[.222,.108],[.236,.108],[.236,.02],[.222,-.1]].map(v=>new T.Vector2(...v)),26).rotateZ(-Math.PI/2),'#f4f4f0');cyl(.2,.02,18,'#26282b',.0);cyl(.152,.03,24,'#a9afb4',.012);cyl(.082,.036,16,'#4a4d52',.016);for(let i=0;i<12;i++){const a=i/12*K.TAU;w.box('#3a3d42',.0285,Math.cos(a)*.118,Math.sin(a)*.118,.003,.03,.01,0,a+.5);}w.add(new T.TorusGeometry(.231,.0065,6,32).rotateY(Math.PI/2),'#ffffff',M(.108,0,0));for(const o of [0,Math.PI])for(let i=0;i<5;i++){const a=o+(i-2)*.15;w.box('#b9b9b2',.1165,Math.cos(a)*.266,Math.sin(a)*.266,.003,.018,i%2?.022:.03,0,a);}
 const spoke=(a,wd,x=.075,tk=.028,l=.17)=>w.box('#fff',x,Math.cos(a)*(.04+l/2),Math.sin(a)*(.04+l/2),tk,l,wd,0,a);
 if(kind==='sport')for(let i=0;i<5;i++)for(const q of [-.13,.13])spoke(i/5*K.TAU+q,.022);
 else if(kind==='steel'){w.add(new T.CylinderGeometry(.2,.2,.02,24),'#e9e9e4',M(.066,0,0,0,1,1,1,0,Math.PI/2));for(let i=0;i<8;i++){const a=i/8*K.TAU;w.add(new T.CylinderGeometry(.026,.026,.006,10),'#17181b',M(.078,Math.cos(a)*.145,Math.sin(a)*.145,0,1,1,1,0,Math.PI/2));}w.add(new T.SphereGeometry(.085,14,8),'#ffffff',M(.07,0,0,0,.5,1,1));}
 else if(kind==='aero'){cyl(.205,.03,24,'#dfe3e6',.075);for(let i=0;i<7;i++){const a=i/7*K.TAU;w.box('#17191c',.092,Math.cos(a)*.125,Math.sin(a)*.125,.004,.11,.034,0,a+.35);}}
 else if(big){for(let i=0;i<6;i++)spoke(i/6*K.TAU,.062,.07,.04);for(let i=0;i<12;i++){const a=i/12*K.TAU+.1;w.box('#2a2c30',.11,Math.cos(a)*.222,Math.sin(a)*.222,.012,.018,.018,0,a);}}
 else for(let i=0;i<8;i++)spoke(i/8*K.TAU,.042);
 if(kind!=='steel'){cyl(.044,.05,10,'#d9dadb',.085);for(let i=0;i<5;i++){const a=i/5*K.TAU+.3;w.box('#6a6e73',.1,Math.cos(a)*.026,Math.sin(a)*.026,.02,.01,.01,0,a);}}
 return w.geometry();}
function parts(){if(shared)return shared;
 const lampM=()=>{const u={value:.5},m=new T.MeshBasicMaterial({vertexColors:true});m.userData.brake=u;m.onBeforeCompile=s=>{s.uniforms.brake=u;s.vertexShader='varying float vRear;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRear=uv.x;');s.fragmentShader='uniform float brake;varying float vRear;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=vRear>.5?brake:1.7;');};return m;};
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
 const paint=new K.Bag(),plain=new K.Bag(),dark=new K.Bag(),lamp=new K.Bag();
 const side=(y,z)=>H*(solid?1-Math.max(0,y-t.y0)*t.lean:1);
 const warp=solid?(x,y,z)=>[x*(1-Math.max(0,y-t.y0)*t.lean),y,z]:(x,y,z)=>{const e=Math.max(0,(Math.abs(z)-1.15)/.95),up=Math.max(0,(y-.62-t.y0+.27)/.5);let k=1-e*e*(t.square??.13)-up*up*.075;if(!t.open)for(const c of [t.fw,t.rw]){const d=Math.abs(z-c),q=t.r+.28;if(d<q&&y<t.r+.52)k+=(.05+(c<0?t.hip||0:0))*Math.cos(d/q*1.57)*Math.max(0,1-Math.abs(y-t.r-.24)/.3);}return [x*k,y,z];};
 // 칠한 면: 옆은 칠 그림을 그대로, 윗면은 가운데 줄 색을 쓴다
 const skin=(g,roof)=>{const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<P.count;i++){const y=P.getY(i),top=Math.abs(N.getY(i))>.75&&y>t.belt*.7,v=roof||(top&&y>VH*.82)?.9:top&&!solid?t.topv||.42+P.getX(i)*.12:Math.min(.99,y/VH);U.setXY(i,Math.max(.004,Math.min(.996,.5-P.getZ(i)/4.8)),.625+v*.375);}paint.add(g);};
 if(form){skin(form.geo.skin);dark.add(form.geo.under,'#0c0d0f');}else skin(loft(outline(t),H,t.sharp?.015:.07,warp,t.sharp?.97:.62));
 // 등·그릴·번호·문틈은 차체에 빛을 쏘듯 닿는 자리를 찾아 표면을 따라 붙인다. ax 보는 축, s 앞뒤·좌우, (a,b) 가운데, w·h 크기
 const shell=paint.p.slice(),cast=(ax,s,a,b)=>{const ia=ax==='x'?2:0,ib=ax==='y'?2:1,ic=ax==='x'?0:ax==='y'?1:2;let best=null;for(let i=0;i<shell.length;i+=9){const x1=shell[i+ia],x2=shell[i+3+ia],x3=shell[i+6+ia];if(a<Math.min(x1,x2,x3)-1e-6||a>Math.max(x1,x2,x3)+1e-6)continue;const y1=shell[i+ib],y2=shell[i+3+ib],y3=shell[i+6+ib],d=(y2-y3)*(x1-x3)+(x3-x2)*(y1-y3);if(Math.abs(d)<1e-9)continue;const u=((y2-y3)*(a-x3)+(x3-x2)*(b-y3))/d,v=((y3-y1)*(a-x3)+(x1-x3)*(b-y3))/d;if(u<-1e-5||v<-1e-5||u+v>1.00001)continue;const z=s*(u*shell[i+ic]+v*shell[i+3+ic]+(1-u-v)*shell[i+6+ic]);if(best===null||z>best)best=z;}return best===null?null:best*s;};
 const patch=(bag,col,ax,s,a0,b0,w,h,{round=.35,off=.01,nu=8,nv=5,skew=0,bulge=0,taper=0,bend=0,box='',red=0}={})=>{const dir=ax==='z'?s:ax==='x'?-s:-1,mid=cast(ax,s,a0,b0),pos=[],uv=[],idx=[],put=(a,b,d)=>ax==='x'?[d,b,a]:ax==='y'?[a,d,b]:[a,b,d];if(mid===null)return;const W=nu+1;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu*2-1,v=j/nv*2-1,U=mix(u,u*Math.sqrt(1-v*v/2),round),Y=mix(v,v*Math.sqrt(1-u*u/2),round),da=dir*U*w/2*(1+taper*Y),db=Y*h/2+skew*da+bend*Math.pow(Math.abs(U),2.6);let d=null,k=1;for(;k>.05;k-=.04){d=cast(ax,s,a0+da*k,b0+db*k);if(d!==null)break;}if(d===null){d=mid;k=0;}pos.push(...put(a0+da*k,b0+db*k,d+s*(off+bulge*(1-Math.max(u*u,v*v)))));uv.push(...(box?uvOf(box,(u+1)/2,(v+1)/2):[red,red]));if(i<nu&&j<nv){const n=j*W+i;idx.push(n,n+1,n+W+1,n,n+W+1,n+W);}}
  const mk=(P,U,I)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));if(I)g.setIndex(I);g.computeVertexNormals();return g;};bag.add(mk(pos,uv,idx),col);
  if(off>.02){const rim=[];for(let i=0;i<nu;i++)rim.push(i);for(let j=0;j<nv;j++)rim.push(j*W+nu);for(let i=nu;i>0;i--)rim.push(nv*W+i);for(let j=nv;j>0;j--)rim.push(j*W);const P=[],at=(n,back)=>{const q=pos.slice(n*3,n*3+3);if(back)q[ax==='x'?0:ax==='y'?1:2]-=s*(off+.03);return q;};rim.forEach((n,i)=>{const m=rim[(i+1)%rim.length];P.push(...at(n,1),...at(m,1),...at(m),...at(n,1),...at(m),...at(n));});bag.add(mk(P,P.slice(0,P.length/3*2).fill(red)),col);}};
 const seam=(ax,s,a,b,w,h)=>patch(dark,'#0b0c0e',ax,s,a,b,w,h,{round:0,off:.004,nu:w>h?10:1,nv:w>h?1:10});
 // 앞등: 검은 테두리, 반사판, 밝은 알. 뒷등: 짙은 테두리와 빨간 알
 const head=(x,y,w,h,o={})=>{const e=o.edge??.045;patch(dark,o.ring||B,'z',1,x,y,w+e,h+e,{...o,off:.008});patch(dark,'#d3d9dd','z',1,x,y,w+e*.34,h+e*.34,{...o,off:.011});patch(lamp,'#55626b','z',1,x,y,w,h,{...o,off:.014,bulge:.012});
  for(const q of o.cores||[0]){const cx=x+q*w,cy=y+(o.skew||0)*q*w,cw=Math.min(w*.62,h*.74),ch=h*.74;patch(lamp,'#a9b6be','z',1,cx,cy,cw*1.14,ch*1.14,{round:1,off:.019,bulge:.012,nu:8,nv:6});patch(lamp,'#fff4d8','z',1,cx,cy,cw*.8,ch*.8,{round:1,off:.026,bulge:.016,nu:6,nv:6});}
  if(w>h*1.3)patch(lamp,'#eef6ff','z',1,x,y-h*.4,w*.84,h*.11,{...o,round:.1,off:.027,nu:8,nv:1});};
 const tail=(x,y,w,h,o={})=>{patch(dark,'#1a0c0c','z',-1,x,y,w+.04,h+.04,{...o,off:.008});patch(lamp,'#ff2010','z',-1,x,y,w,h,{...o,off:.016,bulge:.01,red:1});
  // 등 안의 칸막이와 후진등
  const up=h>w*1.15,n=Math.max(1,Math.round((up?h/w:w/h)*1.3));if(Math.max(w,h)>.15)for(let i=1;i<=n;i++){const k=i/(n+1)-.5;patch(dark,'#5a0d0a','z',-1,x+(up?0:k*w),y+(up?k*h:0)+(up?0:(o.skew||0)*-k*w),up?w*.86:.011,up?.011:h*.8,{round:0,off:.029,nu:up?4:1,nv:up?1:4});}
  if(up)patch(lamp,'#6b7378','z',-1,x,y-h*.37,w*.6,h*.13,{round:.3,off:.028,nu:4,nv:2});};
 // 바퀴 둘레 덧댐: 차체 옆면에서 살짝 부풀어 오른 테
 const flare=(col,z,k=1)=>{const R=t.r+(t.gap||.09),cy=t.r+.02,a0=Math.asin(Math.max(-.9,(t.y0-cy)/(R+.04)))+.1,N=18,F=[[R+.075*k,.004],[R+.055*k,.04*k],[R+.01,.052*k],[R-.012,.044*k],[R-.012,-.12]];for(const s of [-1,1]){const P=[],I=[];let last=null;for(let i=0;i<=N;i++){const a=a0+(Math.PI-2*a0)*i/N,ca=Math.cos(a),sa=Math.sin(a);last=cast('x',s,z+ca*F[0][0],cy+sa*F[0][0])??last??s*H;for(const [q,o] of F)P.push(last+s*o,cy+sa*q,z+ca*q);}for(let i=0;i<N;i++)for(let j=0;j<F.length-1;j++){const n=i*F.length+j,m=n+F.length;s>0?I.push(n,n+1,m,n+1,m+1,m):I.push(n,m,n+1,n+1,m,m+1);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();if(col==='skin'){g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(P.length/3*2),2));skin(g.toNonIndexed());}else (col===B?dark:plain).add(g,col);}};
 const mirror=(x,y,z,col,s)=>{plain.add(new T.SphereGeometry(1,12,8),col,M(x+s*.09,y+.03,z,0,.1,.075,.055));dark.box(B,x+s*.02,y-.01,z+.01,.12,.03,.04);dark.box('#7e93a0',x+s*.09,y+.03,z-.05,.13,.085,.012);};
 const beam=(bag,col,a,b,w,h=w)=>{const v=V().subVectors(b,a),l=v.length(),m=new T.Matrix4().lookAt(V(),v,V(0,1,0));m.setPosition(a.clone().add(b).multiplyScalar(.5));m.multiply(new T.Matrix4().makeScale(w,h,l));bag.add(K.BOX,col,m);};
 const pipe=(col,a,b,r=.03,bag=dark)=>{const v=V().subVectors(b,a),l=v.length(),m=new T.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()),V(1,1,1));bag.add(new T.CylinderGeometry(r,r,l,6),col,m);};
 const stick=(k,w,h,x,y,z,ry,rx=0)=>{const g=new T.PlaneGeometry(w,h),U=g.attributes.uv;for(let i=0;i<4;i++)U.setXY(i,...uvOf(k,U.getX(i),U.getY(i)));paint.add(g,'#fff',M(x,y,z,ry,1,1,1,rx));};
 const quad=(bag,col,z1,y1,z2,y2,w1,w2,off=.014)=>{const l=Math.hypot(z2-z1,y2-y1),ny=(z1-z2)/l,nz=(y2-y1)/l,g=new T.BufferGeometry(),p=[[-w1,y1,z1],[w1,y1,z1],[w2,y2,z2],[-w2,y2,z2]].map(([x,y,z])=>[x,y+ny*off,z+nz*off]);g.setAttribute('position',new T.Float32BufferAttribute([0,1,2,0,2,3].flatMap(i=>p[i]),3));g.computeVertexNormals();bag.add(g,col);};
 const driver=(x,y,z,hel,suit='#2d4a86')=>{dark.box('#a22a24',x,y,z-.18,.42,.62,.14,0,-.16);dark.add(new T.SphereGeometry(.15,12,8),hel,M(x,y+.31,z,0,1,1.05,1.1));dark.box('#17191c',x,y+.31,z+.14,.2,.09,.05);dark.box(suit,x,y,z,.36,.38,.22);};
 const spare=(x,y,z,k,ry=0,rx=0)=>{const n=dark.c.length;dark.add(S.wheel(rimKind),'#fff',M(x,y,z,ry,k,k,k,rx));S.wheel(rimKind).attributes.color.array.forEach((v,i)=>{dark.c[n+i]=v;});};
 const rack=(z0,z1,y,w,col='#1c1d20')=>{for(const s of [-1,1]){pipe(col,V(s*w,y,z0),V(s*w,y,z1),.022);for(const z of [z0,z1])pipe(col,V(s*w,y-.12,z),V(s*w,y,z),.018);}for(let i=0;i<5;i++){const z=z0+(z1-z0)*i/4;pipe(col,V(-w,y,z),V(w,y,z),.016);}};
 const lightbar=(y,z,w,n)=>{dark.box(B,0,y,z,w*2+.12,.05,.06);for(let i=0;i<n;i++){const x=-w+i*2*w/(n-1);dark.cyl('#1a1b1e',x,y+.09,z,.085,.09,10,.085,Math.PI/2);lamp.add(new T.CylinderGeometry(.07,.07,.02,10),'#ffedc0',M(x,y+.09,z+.05,0,1,1,1,Math.PI/2));}};
 const wing=(y,z,w,h=.24,col=spec.color)=>{plain.box(col,0,y,z,w,.035,.32,0,.1);plain.box(spec.accent,0,y+.03,z-.15,w,.06,.03);for(const s of [-1,1]){plain.box(spec.second,s*w/2,y,z,.03,.2,.36);plain.box(B,s*w*.32,y-h/2,z+.04,.035,h,.14);}};
 const lean=(x,y,z)=>{const top=t.cab?t.cab[1][1]:roofY;return [x*(1-Math.max(0,(y-t.belt)/(top-t.belt))*(spec.body==='offroad'?.07:.17)),y,z];};
 let glassG=null;
 if(t.cab){ // 객실: 유리 덩어리 위에 지붕과 기둥
  const c=t.cab,ch=H-.11,top=c[1][1];glassG=loft(poly(c.map(([z,y],i)=>[z,y-(i%3?.03:.05)])),ch,.03,lean);
  const rs=new T.Shape();rs.moveTo(c[1][0]+.07,c[1][1]-.055);rs.quadraticCurveTo((c[1][0]+c[2][0])/2,top+.06,c[2][0]-.07,c[2][1]-.05);rs.lineTo(c[2][0]-.04,c[2][1]-.1);rs.lineTo(c[1][0]+.04,c[1][1]-.1);rs.closePath();const rg=loft(rs,ch+.015,.03,lean);if(spec.top2)plain.add(rg,spec.top2);else skin(rg,true);
  const P3=(x,y,z)=>V(...lean(x,y,z));for(const s of [-1,1]){const e=s*(ch+.005);beam(plain,spec.color,P3(e,c[0][1]-.04,c[0][0]),P3(e,c[1][1]-.06,c[1][0]),.075,.085);beam(plain,spec.post||spec.color,P3(e,c[3][1]-.04,c[3][0]),P3(e,c[2][1]-.06,c[2][0]),t.slim?.05:.08,t.slim||.17);beam(plain,B,P3(e,t.belt,t.door-.03),P3(e,top-.06,t.door),.05,.1);if(c[2][0]<-1.4)beam(plain,spec.color,P3(e,t.belt,-1.05),P3(e,top-.06,-1.05),.05,.12);beam(plain,B,P3(e,c[0][1]-.03,c[0][0]-.02),P3(e,c[3][1]-.03,c[3][0]+.02),.045);
   beam(dark,'#e8e8e4',P3(s*.6,t.belt-.2,t.door-.5),P3(s*.62,top-.11,t.door-.42),.045);driver(s*.34,t.belt-.14,t.door+.06,s<0?spec.accent:'#f0f0ee');mirror(s*(H-.01),t.belt+.06,c[0][0]-.26,spec.color,s);patch(dark,B,'x',s,t.door+.02,t.belt-.13,.16,.035,{off:.022,nu:3,nv:2});const z0=Math.min(c[0][0]-.13,t.fw-t.r-.18),z1=Math.max(t.door-.13,t.rw+t.r+.18),y1=t.belt-.05,y0=t.y0+.16;for(const z of [z0,z1])seam('x',s,z,(y0+y1)/2,.012,y1-y0);seam('x',s,(z0+z1)/2,y0,z0-z1,.012);}
 }
 if(form){ // 매끈한 차체: 유리와 기둥과 지붕이 한 면으로 이어진다
  const g=form.geo,F=t.form.cab;glassG=g.glass;for(const k of ['post','tailpost'])if(g[k])spec.post?plain.add(g[k],spec.post):skin(g[k]);if(g.pillar)plain.add(g.pillar,'#0e0e0f');plain.add(g.trim,'#0d0d0e');if(spec.top2)plain.add(g.roof,spec.top2);else skin(g.roof,true);
  // 실내: 계기판, 운전대, 좌석과 안전 기둥, 헬멧 쓴 두 사람
  const fy=F.yr[0]-.53,dz=t.door,sx=F.wb*.46;dark.box('#15171b',0,F.yb[0]-.02,F.F0-.42,F.wb*1.7,.10,.34,0,.1);dark.add(new T.TorusGeometry(.15,.017,6,18),'#1d1f24',M(-sx,F.yb[0]+.01,dz+.52,0,1,1,1,-.35));for(const s of [-1,1]){driver(s*sx,fy,dz,s<0?spec.accent:'#f0f0ee');if(!lite){pipe('#d9dbdc',V(s*F.wb*.84,t.belt-.2,dz-.42),V(s*F.wr*.9,F.yr[0]-.05,dz-.34),.024);pipe('#d9dbdc',V(s*F.wr*.9,F.yr[0]-.05,dz-.34),V(s*F.wr*.84,F.yr[1]-.05,F.R1+.1),.02);}{const g=new T.SphereGeometry(1,lite?8:16,lite?6:10),p=g.attributes.position;for(let i=0;i<p.count;i++)if(p.getZ(i)<0)p.setZ(i,p.getZ(i)*.22);g.computeVertexNormals();const mx=s*(F.wb+.155),my=F.yb[0]+.085,mz=F.F0-.44;plain.add(g,spec.color,M(mx,my,mz,0,.105,.062,.115));dark.box(B,s*(F.wb+.06),my-.045,mz+.02,.13,.022,.045);const w=new T.CylinderGeometry(.9,.9,.1,lite?8:16);dark.add(w,'#8fa3ae',M(mx,my,mz-.024,0,.1,.1,.055,Math.PI/2));}
   for(const z of t.doors||[])seam('x',s,z,(form.side(z)+t.y0+.17)/2,.011,form.side(z)-t.y0-.17);if(t.doors)seam('x',s,(t.doors[0]+t.doors[t.doors.length-1])/2,t.y0+.17,t.doors[0]-t.doors[t.doors.length-1],.011);for(const z of (t.doors||[]).slice(1))patch(plain,spec.color,'x',s,z+.15,form.side(z)-.055,.17,.03,{off:.022,round:.3,nu:4,nv:2});}
  if(!lite){dark.box('#2a2d33',0,F.yr[0]-.05,dz-.34,F.wr*1.8,.04,.04);for(const s of [-1,1])seam('y',1,s*F.wb*.78,(F.F0+t.nose)/2-.06,.010,t.nose-F.F0-.5);}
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
  if(!t.plain)for(const q of [-1,1]){patch(dark,'#08090a','z',1,q*H*.43,yb+.03,.17,.1,{round:.4,off:.054,nu:5,nv:3});patch(lamp,'#d9c79a','z',1,q*H*.43,yb+.03,.1,.06,{round:1,off:.062,bulge:.008,nu:5,nv:4});}
  for(const s of [-1,1])patch(lamp,'#ff9a2a','x',s,t.fw-t.r-.17,solid?t.y0+.5:t.belt-.19,.075,.03,{round:.4,off:.012,nu:3,nv:2});
  if(!wedge){const z=solid?t.rw-t.r-.24:t.rw-.1,y=solid?t.y0+.5:t.belt-.13,w=.075,h=.065;for(const q of [-1,1]){seam('x',1,z+q*w,y,.009,h*2);seam('x',1,z,y+q*h,w*2,.009);}}
  if(solid&&!wedge&&spec.body!=='bus')for(const s of [-1,1]){const z=t.win[0][3][0]+.1,y=t.win[0][0][1]-.14;patch(dark,'#0d0e10','x',s,z,y,.17,.045,{round:.3,off:.012,nu:4,nv:2});patch(dark,'#c3c9ce','x',s,z,y,.13,.018,{round:.3,off:.026,nu:4,nv:1});}
  // 브레이크 집게: 휠 살 사이로 보인다. 바퀴 안쪽에만 둔다
  for(const s of [-1,1])for(const z of [t.fw,t.rw])dark.box(spec.metal?'#e2a21f':'#c8321f',s*(t.wx+.045),t.r+t.r*.36,z+t.r*.12,.045,t.r*.2,t.r*.34,0,.3);
  // 등
  const ry=solid?t.y0+.42:t.deck-.25,body=spec.body;
  if(t.face){}
  else if(wedge){patch(lamp,'#fff6e0','z',1,0,.93,1.72,.035,{round:0,off:.012,nu:16,nv:1});patch(lamp,'#ff2010','z',-1,0,1.1,1.72,.055,{round:0,off:.012,nu:16,nv:1,red:1});}
  else for(const q of [-1,1]){
   if(t.eye)head(q*(H-.25),ly+.02,t.eye*2,t.eye*2,{round:1,ring:'#dfe4e6',nu:10,nv:10,edge:.06});else if(body==='muscle')for(const o of [0,.2])head(q*(H-.27-o),ly,.16,.16,{round:1,nu:8,nv:8});else if(t.low)head(q*(H-.33),ly,.42,.09,{skew:q*.16,cores:[-.28,.05,.36].map(k=>k*q)});else if(body==='bus')head(q*(H-.27),ly,.3,.16,{cores:[-.24,.24]});else head(q*(H-.32),ly,.36,.16,{skew:q*.14,cores:[-.2,.24].map(k=>k*q)});
   if(!t.low)patch(lamp,'#ff9a2a','z',1,q*(H-.24),gy+.02,.12,.05,{round:.2,off:.012,nu:4,nv:2});
   if(t.low)tail(q*(H-.3),ry,.44,.075,{skew:q*.06});else if(body==='muscle')for(const o of [0,.17,.34])tail(q*(H-.2-o),ry,.13,.15,{round:.2});else if(body==='mini')tail(q*(H-.2),ry-.04,.17,.17,{round:1,nu:8,nv:8});else if(solid)tail(q*(H-.15),ry+.1,.12,.36,{round:.2});else tail(q*(H-.2),ry,.2,.26,{round:.3});}
  if(t.low&&!t.face)patch(dark,'#3a0c0c','z',-1,0,ry,.72,.05,{off:.01});if(!solid)seam('z',-1,0,ry-.18,H*1.5,.01);
  patch(paint,'#fff','z',-1,0,t.y0+.27,.46,.126,{round:0,off:.02,nu:4,nv:1,box:'plate'});if(!solid)patch(paint,'#fff','z',-1,0,t.deck-(t.nameY||(t.low?.18:.2)),t.low?.44:.7,t.low?.082:.13,{round:0,off:.012,nu:6,nv:2,box:'name'});
  const ny=t.y0+(solid?.44:t.numY||.37),nz=solid?(body==='bus'?.08:-.1):t.numZ??t.door+.24,ns=solid?.44:.44;for(const s of [-1,1]){patch(paint,'#fff','x',s,nz,ny,ns,ns,{round:0,off:.012,nu:4,nv:6,box:'num'});patch(paint,'#fff','x',s,nz-(solid?.62:.55),ny+.02,.6,.14,{round:0,off:.012,nu:4,nv:2,box:'rally'});}
 }
 (EXTRA[spec.id]||(()=>{}))({t,H,spec,paint,plain,dark,lamp,pipe,stick,spare,rack,lightbar,wing,quad,driver,roofY,V,beam,side,patch,seam,flare,head,tail,mirror,box:dark,cast,beam,form,lite});
 /* 합치기 */
 for(let i=0;i<plain.u.length;i+=2)[plain.u[i],plain.u[i+1]]=uvOf('white',.5,.5);const n=paint.p.length;for(const k of 'pnuc')paint[k]=paint[k].concat(plain[k]);
 for(let i=0;i<lamp.u.length;i+=2)if(lamp.u[i]!==1||lamp.u[i+1]!==1||!isRed(lamp.c,i/2))lamp.u[i]=0;
 const map=atlas(spec),paintM=new T.MeshPhysicalMaterial({map,vertexColors:true,alphaTest:.5,roughness:spec.metal?.27:.3,metalness:spec.metal?.68:form?.34:.14,clearcoat:spec.metal?.5:1,clearcoatRoughness:.035,envMapIntensity:2.05});
 // 칠: 아래쪽과 바퀴 집 둘레는 그늘지고, 모서리를 따라 윤기가 돈다. 통짜 차의 유리 칸은 따로 매끈하게
 root.RallyShine.hook(paintM,form?'coatF':'coat',s=>{const [gx,gy,gw,gh]=BOXES.glass;s.uniforms.axle={value:new T.Vector4(t.fw,t.rw,t.r+.02,t.open?-9:t.y0)};s.uniforms.gbox={value:new T.Vector4(gx/A,1-(gy+gh)/A,(gx+gw)/A,1-gy/A)};
  s.vertexShader='varying vec3 vB;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvB=position;');
  s.fragmentShader='varying vec3 vB;uniform vec4 axle,gbox;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   bool pane=vMapUv.x>gbox.x&&vMapUv.x<gbox.z&&vMapUv.y>gbox.y&&vMapUv.y<gbox.w;
   if(pane)roughnessFactor=.04;else if(axle.w>-1.){float ao=mix(.58,1.,smoothstep(-.02,.34,vB.y-axle.w));float d=min(length(vec2(vB.z-axle.x,vB.y-axle.z)),length(vec2(vB.z-axle.y,vB.y-axle.z)))-axle.z;ao*=mix(.66,1.,smoothstep(.04,.24,d));diffuseColor.rgb*=ao;}`)
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nif(pane)metalnessFactor=0.;')
   .replace('#include <opaque_fragment>',form?`if(!pane){float fd=length(vViewPosition),nr=smoothstep(10.,3.5,fd);if(vColor.b<.012&&vColor.b>vColor.r*1.6){vec2 w=vec2(vB.x+vB.y*.7,vB.z)*46.;float tw=step(1.,mod(floor(w.x)+floor(w.y),2.));nr=smoothstep(5.5,2.4,fd);outgoingLight*=1.+nr*(tw*.8-.25);outgoingLight+=nr*tw*vec3(.005,.0055,.006);} // 탄소 섬유의 엇갈린 결
    else if(nr>0.){vec3 fc=floor(vB*430.);float h1=fract(sin(dot(fc,vec3(12.9,78.2,37.7)))*43758.5),h2=fract(h1*57.31),h3=fract(h1*113.7);float gl=pow(max(0.,dot(normalize(vViewPosition),normalize(normal+(vec3(h1,h2,h3)-.5)*1.3))),22.);outgoingLight+=diffuseColor.rgb*gl*step(.5,h2)*smoothstep(5.5,2.2,fd)*.2;}
     outgoingLight*=mix(1.07,.84,pow(1.-abs(dot(normalize(vViewPosition),normal)),1.6));} // 금속 가루
    #include <opaque_fragment>`:'#include <opaque_fragment>')
   .replace('#include <opaque_fragment>','if(!pane){float e=1.-max(dot(normalize(vViewPosition),normal),0.);outgoingLight+=diffuseColor.rgb*e*e*e*.22;}\n#include <opaque_fragment>');});
 const main=paint.mesh(paintM),parts2=dark.mesh(S.black),lampM=S.lampM(),lights=lamp.mesh(lampM,{cast:false,receive:false});body.add(main,parts2,lights);if(glassG){const g=new T.Mesh(glassG,S.glass);g.renderOrder=2;body.add(g);}
 // 바퀴 네 개는 한 번에 그린다
 const wheels=new T.InstancedMesh(S.wheel(rimKind,lite),S.wheelM,4),k=t.r/.34,at=[[1,t.fw,1],[-1,t.fw,1],[1,t.rw,0],[-1,t.rw,0]],E=new T.Euler(0,0,0,'YXZ'),Q=new T.Quaternion(),turn=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI),mt=new T.Matrix4(),pos=V(),sc=V(k*(t.r>.4?1.15:1),k,k),rim=new T.Color(spec.rim||'#ffffff');for(let i=0;i<4;i++)wheels.setColorAt(i,rim);wheels.castShadow=true;group.add(wheels);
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
 return {group,body,wheels,spec,type:t,tall:roofY,dispose(){for(const o of body.children){o.geometry.dispose();}map.dispose();paintM.dispose();lampM.dispose();wheels.dispose();},update(car,dt,calm){group.position.set(car.x,car.y+.07,car.z);group.rotation.set(-car.pitch,car.yaw,0,'YXZ');sv+=(-sag*160-sv*13)*dt-(car.landed?Math.min(1.6,car.landed*2):0);sag=Math.max(-.12,Math.min(.08,sag+sv*dt));const v=Math.abs(car.speed),rough=car.surface==='dirt'||car.surface==='grass'?Math.min(1,v/25)*.012:Math.max(0,Math.min(1,(v-14)/30))*(car.surface==='road'?.0035:.006);body.position.y=sag+(car.air>.09?.06:0)+(Math.random()-.5)*rough;body.rotation.z=car.roll*(t.half>.95?1.5:1)+(Math.random()-.5)*rough*.7;if(SWAY)sway(car,dt,calm);roll(car.steer,car.spin*.34/t.r,car.air>.09);lampM.userData.brake.value=car.braking?BRAKE[1]:BRAKE[0];}};
}
// 뒷등 밝기 [평소, 밟을 때]. 1.2를 넘기면 빛을 눌러 담는 셈에서 빨강이 살구색으로 뜬다
const BRAKE=[.2,1.08];
const isRed=(c,i)=>c[i*3]>.9&&c[i*3+1]<.1;
const whiten=g=>{const U=g.attributes.uv,[u,v]=uvOf('white',.5,.5);for(let i=0;i<U.count;i++)U.setXY(i,u,v);return g;};
/* 차마다 다른 장식 */
const EXTRA={
 baram({t,plain,dark,wing,spec,roofY,lightbar,stick}){wing(roofY+.09,t.cab[2][0]-.2,1.42,.12);plain.box(spec.second,0,roofY+.03,t.cab[1][0]-.18,.34,.08,.36,0,-.08);dark.box(B,0,roofY+.03,t.cab[1][0]+.0,.27,.05,.02);lightbar(t.hood-.1,t.nose-.02,.42,4);stick('num',.5,.5,0,roofY+.018,-.5,Math.PI,-Math.PI/2);},
 bulmat({t,plain,dark,wing,H,pipe,V,seam}){plain.box(B,0,t.hood+.05,1.35,.5,.16,.62,0,.05);dark.box('#0c0d0f',0,t.hood+.06,1.665,.42,.1,.02);for(const s of [-1,1])seam('y',1,s*.42,1.4,.012,.7);wing(t.deck+.24,t.tail+.16,1.6,.24,'#17181b');for(const s of [-1,1])for(const o of [0,.13])pipe('#c9ced2',V(s*(H+.03),t.y0-.0+o*.4,.6),V(s*(H+.05),t.y0-.02+o*.4,-.8),.045);},
 bam({t,plain,wing,H,dark,roofY,patch}){wing(t.deck+.34,t.tail+.14,1.6,.34);plain.box('#ffe07a',0,roofY+.07,-.3,.5,.14,.2);dark.box(B,0,roofY+.07,-.3,.52,.03,.22);for(const s of [-1,1])patch(plain,'#62e0d2','x',s,(t.fw+t.rw)/2,t.y0+.15,1.62,.025,{round:0,off:.04,nu:4,nv:1});patch(plain,'#62e0d2','z',1,0,t.y0+.02,H*1.9,.03,{round:0,off:.09,nu:18,nv:1});},
 ttang({t,H,plain,dark,lamp,pipe,driver,spec,V,stick,lightbar,spare}){ // 파이프 뼈대 버기와 확성기, 종
  const c='#26262b',top=1.72,p=(...a)=>pipe(c,...a);for(const s of [-1,1]){const x=s*.52;p(V(x,.86,.78),V(s*.46,top,.22),.04);p(V(s*.46,top,.22),V(s*.46,top,-.66),.04);p(V(s*.46,top,-.66),V(x,.8,-1.3),.04);p(V(x,.84,-.62),V(s*.46,top,-.66),.035);p(V(x,.86,.78),V(x,.92,-.62),.035);p(V(x,.62,.7),V(s*.5,.58,1.62),.03);for(const [z,r] of [[t.fw,.05],[t.rw,.06]]){p(V(s*.3,.62,z-.22),V(s*.78,.45,z),r*.6);p(V(s*.3,.62,z+.22),V(s*.78,.45,z),r*.6);pipe(spec.accent,V(s*.42,1.0,z),V(s*.72,.5,z),r);}driver(s*.24,.86,-.02,s<0?spec.accent:'#fff','#17335f');plain.box(spec.color,s*.82,.98,t.fw,.36,.04,.62,0,.06);stick('num',.4,.4,s*(H*.96+.03),.68,.08,s*Math.PI/2);
   dark.cyl('#8f9499',s*.3,top+.2,-.5,.05,.2,10,.05,Math.PI/2);plain.add(new T.CylinderGeometry(.19,.06,.34,14,1,false),spec.accent,M(s*.3,top+.2,-.25,0,1,1,1,Math.PI/2));dark.cyl('#1a1b1e',s*.3,.76,t.nose-.02,.125,.1,16,.09,Math.PI/2);dark.add(new T.TorusGeometry(.108,.013,6,20),'#d3d9dd',M(s*.3,.76,t.nose+.035));lamp.add(new T.CylinderGeometry(.1,.1,.02,16),'#8f9ba3',M(s*.3,.76,t.nose+.025,0,1,1,1,Math.PI/2));lamp.add(new T.SphereGeometry(.062,12,6),'#fff4d8',M(s*.3,.76,t.nose+.033,0,1,1,.35));}
  for(const z of [.22,-.66])p(V(-.46,top,z),V(.46,top,z),.04);plain.add(new T.SphereGeometry(.17,14,8,0,7,0,1.6),'#ffcf3a',M(0,top+.1,.05));plain.cyl('#ffcf3a',0,top+.07,.05,.2,.06,14,.17);dark.box('#3a3d42',0,.78,-1.1,.8,.4,.5);for(let i=0;i<4;i++)dark.box('#c9ced2',0,.9+i*.04,-1.1,.7,.015,.46);spare(0,1.06,-1.42,.9,1.57);lamp.box('#ff2010',.35,.8,-1.38,.16,.1,.04);lamp.box('#ff2010',-.35,.8,-1.38,.16,.1,.04);stick('plate',.5,.137,0,.52,-1.36,Math.PI);},
 cream({t,plain,dark,rack,spare,pipe,lightbar,H,roofY,V,spec}){rack(.4,-1.7,roofY+.17,.66);dark.box('#8a5a34',.22,roofY+.29,-1.25,.6,.22,.5);dark.box('#4f6b45',-.34,roofY+.27,-1.2,.42,.18,.62);dark.box('#d08a2e',-.1,roofY+.25,-.4,.9,.14,.34);lightbar(roofY+.14,.48,.52,4);spare(0,1.12,t.tail-.16,1.2,1.57);pipe('#1c1d20',V(H-.0,1.1,1.0),V(H-.02,roofY+.1,.62),.045);dark.box('#1c1d20',H-.02,roofY+.14,.64,.12,.13,.13);for(const s of [-1,1]){dark.box('#1c1d20',s*(H+.08),.42,0,.18,.05,1.3);pipe('#c9ced2',V(-.58+s*.13,.62,t.tail-.05),V(-.58+s*.13,roofY+.1,t.tail-.03),.016);}for(let i=0;i<6;i++)pipe('#c9ced2',V(-.71,.72+i*.22,t.tail-.05),V(-.45,.72+i*.22,t.tail-.05),.014);dark.box('#1c1d20',0,.62,t.nose+.1,1.6,.16,.14);},
 berry({t,dark,plain,H,quad,side,lamp,stick}){quad(dark,'#5f6b73',.0,1.72,-2.1,1.23,.62,.72,.01);for(let i=1;i<7;i++)dark.box('#3f484f',0,1.735-i*.0705,-i*.3,1.3,.012,.03,0,-.23);for(const s of [-1,1])for(const z of [t.fw,t.rw]){for(const [a,b,c,d] of [[-.56,.62,-.3,.98],[-.3,.98,.3,.98],[.3,.98,.56,.62]])dark.box('#23272b',s*(H-.01),(b+d)/2,z+(a+c)/2,.12,.07,Math.hypot(c-a,d-b)+.03,0,-Math.atan2(d-b,c-a));}dark.box('#23272b',0,.56,t.nose-.0,1.7,.2,.08);stick('name',.7,.15,0,.98,t.tail-.02,Math.PI);},
 village01({t,H,plain,dark,side,stick,roofY,spec,pipe,V}){stick('sign',1.35,.316,0,2.1,2.29,0,-.1);dark.box('#17191c',0,2.1,2.235,1.5,.34,.08,0,-.1);for(const s of [-1,1])stick('sign',1.15,.27,s*(side(.75)+.016),.99,-1.5+.25,s*Math.PI/2);stick('sign',1.1,.26,0,2.13,t.tail-.012,Math.PI);plain.box('#e8efe6',0,roofY+.1,-.6,1.1,.2,1.5);dark.box('#9aa3a0',0,roofY+.21,-.6,.7,.03,1.1);dark.box('#10151a',side(1.3)+.008,1.12,1.42+.05,.02,1.5,.02);dark.box('#10151a',side(1.3)+.008,1.12,.98,.02,1.5,.02);for(let i=0;i<3;i++)pipe('#ffcf3a',V(-.6,1.5,1.3-i),V(.6,1.5,1.3-i),.02);}};
root.RallyCar={build,TYPES,PAINT,EXTRA};
})(globalThis);
