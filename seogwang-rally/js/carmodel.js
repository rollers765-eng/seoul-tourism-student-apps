/* 랠리카. 옆모습을 그려 두께를 주고 장식을 붙인 뒤, 한 대를 다섯 덩어리(칠·검은 부품·유리·등·바퀴)로 합친다. +z가 앞.
   cab이 있으면 속이 비치는 객실, out이 있으면 지붕까지 통짜인 차다. */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,M=K.M,V=(x,y,z)=>new T.Vector3(x,y,z),B='#131417',mix=(a,b,k)=>a+(b-a)*k;
const TYPES={ // fw·rw 앞뒤 바퀴, r 바퀴 크기, y0 바닥 높이, half 폭의 절반, cab 유리 객실(앞에서 뒤로)
 hatch:{fw:1.26,rw:-1.22,nose:2.02,tail:-1.86,hood:.93,belt:1,deck:1.02,cab:[[.98,.98],[.34,1.45],[-1.05,1.47],[-1.68,1.02]],door:-.25},
 sedan:{fw:1.36,rw:-1.3,nose:2.2,tail:-2.2,hood:.86,belt:.93,deck:.98,cab:[[.98,.92],[.22,1.33],[-.8,1.35],[-1.6,.97]],door:-.2,low:1},
 muscle:{fw:1.45,rw:-1.3,r:.36,half:.93,nose:2.38,tail:-2.12,hood:.95,belt:.99,deck:1.05,cab:[[.5,.98],[-.14,1.37],[-.92,1.38],[-1.92,1.03]],door:-.62},
 mini:{fw:1.08,rw:-1.06,r:.32,half:.8,nose:1.7,tail:-1.6,hood:.98,belt:1.04,deck:1.05,cab:[[.86,1.02],[.5,1.5],[-1.02,1.52],[-1.42,1.06]],door:-.1,eye:.15},
 offroad:{fw:1.24,rw:-1.24,r:.43,y0:.47,half:.88,nose:1.96,tail:-1.94,hood:1.2,belt:1.25,deck:1.25,cab:[[.84,1.24],[.62,1.92],[-1.82,1.94],[-1.88,1.27]],door:-.28,wx:.79,eye:.13},
 buggy:{fw:1.3,rw:-1.12,r:.45,y0:.42,half:.56,nose:1.72,tail:-1.3,hood:.78,belt:.86,deck:.92,door:-.1,wx:.86,open:1},
 van:{fw:1.12,rw:-1.14,half:.86,nose:1.84,tail:-1.88,lean:.06,out:[[1.84,.82],[1.66,1.04],[1.2,1.76],[1.0,1.9],[-1.66,1.92],[-1.84,1.72]],shield:[[1.61,1.12],[1.24,1.7]],back:[[-1.86,1.62],[-1.89,1.16]],win:[[[1.36,1.14],[1.02,1.7],[.3,1.7],[.3,1.14]],[[.16,1.14],[.16,1.7],[-.5,1.7],[-.5,1.14]]],eye:.16},
 truck:{fw:1.36,rw:-1.3,r:.37,half:.92,nose:2.04,tail:-2.2,y0:.36,lean:.02,out:[[2.04,.92],[1.92,1.12],[1.62,1.78],[1.42,1.86],[.86,1.86],[.84,2.22],[-2.2,2.22]],shield:[[1.9,1.18],[1.65,1.72]],win:[[[1.78,1.18],[1.5,1.7],[.96,1.7],[.96,1.18]]]},
 wedge:{fw:1.42,rw:-1.42,r:.42,y0:.45,half:.94,nose:2.24,tail:-2.24,lean:.15,sharp:1,out:[[2.24,.84],[2.14,.98],[.2,1.76],[-2.24,1.2]],shield:[[1.36,1.3],[.3,1.72]],win:[[[1.2,1.24],[.2,1.62],[-.86,1.4],[-.98,1.2]]]},
 bus:{fw:1.5,rw:-1.42,r:.4,y0:.36,half:1,nose:2.38,tail:-2.36,lean:.035,out:[[2.38,1.0],[2.34,1.24],[2.24,2.2],[2.06,2.36],[-2.2,2.36],[-2.36,2.2]],shield:[[2.345,1.2],[2.27,1.92]],back:[[-2.365,1.95],[-2.365,1.4]],win:[1.9,1.0,.24,-.52,-1.28].map((z,i)=>[[z,1.22],[z,1.92],[z-(i?.66:.78),1.92],[z-(i?.66:.78),1.22]])}};
// wx, arch, roof-number z, helmet, co-driver
const TRIM={
 baram:[.842,.450,-.51,'#254880','#fff6da'],
 kongdu:[.828,.448,.46,'#6d3821','#ffefd1'],
 bulmat:[.890,.470,-.46,'#28242a','#ff8426'],
 byeot:[.780,.420,-.30,'#f37492','#fff3db'],
 bam:[.840,.445,-.40,'#25305d','#62e0d2'],
 ttang:[.885,.575,-.28,'#ff7437','#fff7e9'],
 sikpan:[.875,.485,.37,'#b94432','#f7f5ef'],
 cream:[.852,.548,.05,'#536347','#f5e4c0'],
 berry:[.878,.535,-.46,'#7354bd','#dfe9ff'],
 village01:[.918,.520,.95,'#277657','#fff6e0']
};
function trimType(spec){
 const [wx,arch,roofZ,lead,mate]=TRIM[spec.id];
 return {r:.34,y0:.27,half:.87,door:-.2,...TYPES[spec.body],
         wx,arch,roofZ,lead,mate};
}
// 옆모습 윤곽. 바퀴 자리는 둥글게 파낸다
function outline(t){const s=new T.Shape(),r=t.arch,y0=t.y0,arch=c=>{s.lineTo(c-r-.03,y0);s.absarc(c,t.r+.02,r,Math.PI*1.06,-Math.PI*.06,true);s.lineTo(c+r+.03,y0);};
 s.moveTo(t.open?t.tail+.12:Math.min(t.tail+.12,t.rw-r-.04),y0+.06);if(!t.open){arch(t.rw);arch(t.fw);}s.lineTo(t.nose-.16,y0);
 if(t.out){s.lineTo(t.nose,y0+.12);for(const [z,y] of t.out)s.lineTo(z,y);s.lineTo(t.tail,y0+.16);}
 else{const f=y0+.19;s.quadraticCurveTo(t.nose,y0+.02,t.nose+.02,f);s.lineTo(t.nose-.02,t.hood-.25);s.quadraticCurveTo(t.nose-.08,t.hood-.1,t.nose-.34,t.hood-.07);const cz=t.cab?t.cab[0][0]:.7;s.quadraticCurveTo(t.fw,t.hood+.02,cz+.06,t.belt);s.lineTo((t.cab?t.cab[3][0]:t.tail+.3)-.04,t.belt+.02);s.quadraticCurveTo(t.tail+.1,t.deck,t.tail+.02,t.deck-.12);s.lineTo(t.tail-.03,y0+.28);s.quadraticCurveTo(t.tail,y0+.1,t.open?t.tail+.12:Math.min(t.tail+.12,t.rw-t.arch-.04),y0+.06);}return s;}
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
 kongdu(g,s,r){g.fillStyle=s.second;g.beginPath();g.moveTo(0,0);g.lineTo(1024,0);g.lineTo(1024,190);for(let x=1024;x>=0;x-=16)g.lineTo(x,196+Math.sin(x*.02)*16);g.fill();for(let i=0;i<16;i++){g.save();g.translate(30+i*64,300+(i%3)*24);g.rotate(r()*3);g.fillStyle=i%2?'#c98d57':s.accent;g.beginPath();g.ellipse(0,0,15,10,0,0,7);g.fill();g.fillStyle=s.color;g.fillRect(-14,-1.5,28,3);g.restore();}},
 bulmat(g){for(const [c,k] of [['#ff8a1e',1],['#ffd23d',.68],['#fff4c4',.36]]){g.fillStyle=c;g.beginPath();g.moveTo(0,60);for(let i=0;i<7;i++){const y=70+i*48,l=(520+(i*173)%330)*k;g.quadraticCurveTo(l*.5,y-8,l,y+4);g.quadraticCurveTo(l*.55,y+26,90*k,y+36);}g.lineTo(0,384);g.fill();}},
 byeot(g,s,r){area(g,s.second,[[0,300],[1024,250],[1024,384],[0,384]]);for(let i=0;i<46;i++){const x=r()*1024,y=r()*330,q=9+r()*13;g.fillStyle=i%3?'#fff3f7':s.accent;for(let k=0;k<5;k++){g.beginPath();g.ellipse(x+Math.cos(k*1.257)*q*.6,y+Math.sin(k*1.257)*q*.6,q*.5,q*.34,k*1.257,0,7);g.fill();}}},
 bam(g,s,r){const q=g.createLinearGradient(0,0,1024,0);q.addColorStop(0,'#141833');q.addColorStop(1,'#4b3f8f');g.fillStyle=q;g.fillRect(0,0,1024,384);for(let i=0;i<34;i++)star(g,r()*1024,r()*340,5+r()*17,i%4?s.second:'#ffe07a');area(g,s.accent,[[0,316],[1024,270],[1024,284],[0,338]]);},
 ttang(g,s){for(let i=0;i<7;i++)area(g,s.second,[[i*170,0],[i*170+70,0],[i*170-10,192],[i*170+70,384],[i*170,384],[i*170-80,192]]);},
 sikpan(g,s){const q=g.createLinearGradient(0,0,0,384);['#eef3f5','#a9b5bd','#e3eaee','#9aa7b0'].forEach((c,i)=>q.addColorStop(i/3,c));g.fillStyle=q;g.fillRect(0,0,1024,384);g.fillStyle=s.accent;g.fillRect(0,262,1024,40);g.fillStyle=s.second;g.fillRect(0,310,1024,12);},
 cream(g,s){g.fillStyle=s.second;g.fillRect(0,236,1024,148);['#e8762c',s.accent,'#f4c542'].forEach((c,i)=>area(g,c,[[600+i*44,0],[636+i*44,0],[516+i*44,384],[480+i*44,384]]));},
 berry(g){const q=g.createLinearGradient(0,0,1024,384);['#c9d0d5','#eef2f4','#b6bfc6','#e6ebee'].forEach((c,i)=>q.addColorStop(i/3,c));g.fillStyle=q;g.fillRect(0,0,1024,384);g.globalAlpha=.75;['#ff6fae','#ffc14d','#5fe0b8','#5aa7ff','#a07bff'].forEach((c,i)=>{g.fillStyle=c;g.fillRect(0,300+i*8,1024,8);});g.globalAlpha=1;},
 village01(g,s){g.fillStyle=s.second;g.fillRect(0,0,1024,56);g.fillRect(0,232,1024,18);g.fillStyle=s.accent;g.fillRect(0,262,1024,62);}};
// 한 장에 모은 그림: 위는 칠, 아래는 번호·이름, 구석은 단색 부품용 흰 칸
const A=1024,BOXES={num:[0,400,240,240],rally:[250,400,512,120],name:[250,530,512,110],plate:[250,650,512,140],sign:[0,800,640,150],white:[900,900,100,100]};
function atlas(spec){return K.texture(K.canvas(A,A,g=>{g.fillStyle=spec.color;g.fillRect(0,0,A,392);g.save();g.beginPath();g.rect(0,0,A,392);g.clip();PAINT[spec.id](g,spec,K.seeded(spec.no+5));
{
 const dust=g.createLinearGradient(0,225,0,384);
 dust.addColorStop(0,'rgba(93,65,40,0)');
 dust.addColorStop(.72,'rgba(96,63,38,.12)');
 dust.addColorStop(1,'rgba(62,44,32,.38)');
 g.fillStyle=dust;g.fillRect(0,225,1024,159);
 const rand=K.seeded(4700+spec.no);
 for(let i=0;i<54;i++){
  g.fillStyle=i%3?'rgba(60,44,31,.22)':'rgba(247,219,165,.26)';
  g.fillRect(rand()*1024,296+rand()*82,3+rand()*26,1+rand()*2);
 }
 g.fillStyle=spec.accent;g.fillRect(44,262,190,5);
 g.fillStyle=spec.second;g.fillRect(44,270,132,3);
}
  g.fillStyle='rgba(20,18,16,.2)';for(let i=0;i<220;i++){g.beginPath();g.arc((i*397)%A,354-((i*i*7)%60),1+(i%4),0,7);g.fill();}g.restore();
  const put=(k,text,fg,bg,size,round=18)=>{const [x,y,w,h]=BOXES[k];if(bg){g.fillStyle=bg;g.beginPath();g.roundRect(x+3,y+3,w-6,h-6,round);g.fill();}g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font=K.font(size);g.fillText(text,x+w/2,y+h*.53,w*.88);};
  put('num',String(spec.no),'#17181c','#fffdf5',181,spec.round?117:20);put('rally','서광 랠리','#fffdf5','#17335f',84);put('name',spec.name,'#fffdf5','#22252c',82);put('plate','서광 '+String(spec.no).padStart(2,'0')+' 랠','#1d2430','#f7f6ef',96);put('sign',spec.sign||spec.dept,spec.sign?'#fff':'#17335f',spec.sign?'#ae302d':'#fff4d6',96);
  g.fillStyle='#fff';g.fillRect(...BOXES.white);}),{repeat:false});}
const uvOf=(k,u,v)=>{const [x,y,w,h]=BOXES[k];return [(x+u*w)/A,1-(y+(1-v)*h)/A];};
let shared;
// 휠 모양: rally 여덟 살, sport 가는 열 살, steel 구멍 난 철휠, lock 험로용, aero 막힌 판
function wheel(kind){const w=new K.Bag(),big=kind==='lock',flat=M(0,0,0,0,1,1,1,0,Math.PI/2),cyl=(r,l,n,c,x)=>w.add(new T.CylinderGeometry(r,r,l,n),c,M(x,0,0,0,1,1,1,0,Math.PI/2));
 w.add(new T.LatheGeometry([[.2,-.1],[.3,-.118],[.328,-.1],[.338,-.055],[.338,.055],[.328,.1],[.3,.118],[.228,.104]].map(v=>new T.Vector2(...v)),26).rotateZ(Math.PI/2),'#1b1b1d');w.add(new T.TorusGeometry(.282,.006,4,28).rotateY(Math.PI/2),'#3b3c40',M(.114,0,0));
 const n=big?14:20;for(let i=0;i<n;i++){const a=i/n*K.TAU;for(const q of [-1,1])w.box('#0f0f11',q*.056,Math.cos(a+q*.07)*.337,Math.sin(a+q*.07)*.337,.088,big?.036:.02,big?.075:.048,0,a+q*.07);}
 const rimStart=w.p.length/3;
 w.add(new T.LatheGeometry([[.196,.03],[.206,.085],[.222,.108],[.236,.108],[.236,.02],[.222,-.1]].map(v=>new T.Vector2(...v)),26).rotateZ(-Math.PI/2),'#f4f4f0');cyl(.2,.02,18,'#3a3c40',.0);cyl(.125,.03,18,'#8b8f94',.015);
 const spoke=(a,wd,x=.075,tk=.028,l=.17)=>w.box('#fff',x,Math.cos(a)*(.04+l/2),Math.sin(a)*(.04+l/2),tk,l,wd,0,a);
 if(kind==='sport')for(let i=0;i<5;i++)for(const q of [-.13,.13])spoke(i/5*K.TAU+q,.022);
 else if(kind==='steel'){w.add(new T.CylinderGeometry(.2,.2,.02,24),'#e9e9e4',M(.066,0,0,0,1,1,1,0,Math.PI/2));for(let i=0;i<8;i++){const a=i/8*K.TAU;w.add(new T.CylinderGeometry(.026,.026,.006,10),'#17181b',M(.078,Math.cos(a)*.145,Math.sin(a)*.145,0,1,1,1,0,Math.PI/2));}w.add(new T.SphereGeometry(.085,14,8),'#ffffff',M(.07,0,0,0,.5,1,1));}
 else if(kind==='aero'){cyl(.205,.03,24,'#dfe3e6',.075);for(let i=0;i<7;i++){const a=i/7*K.TAU;w.box('#17191c',.092,Math.cos(a)*.125,Math.sin(a)*.125,.004,.11,.034,0,a+.35);}}
 else if(big){for(let i=0;i<6;i++)spoke(i/6*K.TAU,.062,.07,.04);for(let i=0;i<12;i++){const a=i/12*K.TAU+.1;w.box('#2a2c30',.11,Math.cos(a)*.222,Math.sin(a)*.222,.012,.018,.018,0,a);}}
 else for(let i=0;i<8;i++)spoke(i/8*K.TAU,.042);
 if(kind!=='steel'){cyl(.044,.05,10,'#d9dadb',.085);for(let i=0;i<5;i++){const a=i/5*K.TAU+.3;w.box('#6a6e73',.1,Math.cos(a)*.026,Math.sin(a)*.026,.02,.01,.01,0,a);}}
 return finishWheel(w,rimStart,kind);}
let tyreInk;
function tyreMap(){
 if(tyreInk)return tyreInk;
 tyreInk=K.texture(K.canvas(512,64,g=>{
  g.fillStyle='#000';g.fillRect(0,0,512,64);
  g.font=K.font(38);g.fillStyle='#fff';
  g.textBaseline='middle';g.textAlign='center';
  for(const x of [128,384])g.fillText('SG  •  RALLY',x,32,200);
 }),{repeat:false,srgb:false});
 return tyreInk;
}
function finishWheel(w,rimStart,kind){
 const rimEnd=w.p.length/3,spare=w.geometry();
 const ring=new T.BufferGeometry(),p=[],u=[],ix=[];
 for(let i=0;i<=48;i++){
  const a=i*K.TAU/48;
  for(const r of [.253,.309]){
   p.push(.122,r*Math.cos(a),r*Math.sin(a));u.push(1-i/48,r>.28?1:0);
  }
  const j=i*2;if(i<48)ix.push(j,j+1,j+2,j+2,j+1,j+3);
 }
 ring.setAttribute('position',new T.Float32BufferAttribute(p,3));
 ring.setAttribute('uv',new T.Float32BufferAttribute(u,2));
 ring.setIndex(ix);ring.computeVertexNormals();w.add(ring,'#222226');
 const brakeStart=w.p.length/3;
 // 닫힌 림은 바깥쪽 붉은 커버만 드러낸다.
 const closed=kind==='steel'||kind==='aero';
 w.box('#ce3028',closed?.100:.046,.015,-.151,.023,.118,.061,0,-.1);
 w.box('#ff6441',closed?.114:.059,.03,-.166,.004,.073,.012);
 const g=w.geometry(),n=g.attributes.position.count,ids=new Float32Array(n);
 for(let i=0;i<n;i++)ids[i]=i<rimStart?0:i<rimEnd?1:i<brakeStart?2:3;
 g.setAttribute('piece',new T.BufferAttribute(ids,1));
 g.userData.spare=spare;return g;
}
function parts(){if(shared)return shared;
 const lampM=()=>{const u={value:.5},m=new T.MeshBasicMaterial({vertexColors:true});m.userData.brake=u;m.onBeforeCompile=s=>{s.uniforms.brake=u;s.vertexShader='varying float vRear;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRear=uv.x;');s.fragmentShader='uniform float brake;varying float vRear;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=vRear>.5?brake:1.85;');};return m;};
 const made={};shared={made,wheel:k=>made[k]||(made[k]=wheel(k)),wheelM:K.paint({roughness:.55,metalness:.12}),black:K.paint({roughness:.6}),lampM,glass:new T.MeshPhysicalMaterial({color:'#223446',roughness:.05,metalness:0,envMapIntensity:2.6,transparent:true,opacity:.49,depthWrite:false,clearcoat:1})};
 return shared;}
function wheelFinish(base,spec){
 const angle={value:0},rim={value:new T.Color(spec.rim)},ink={value:tyreMap()};
 const mat=base.clone(),depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
 for(const m of [mat,depth]){
  const lit=m===mat;
  m.customProgramCacheKey=()=>lit?'sg47wheel':'sg47depth';
  m.onBeforeCompile=s=>{
   for(const [source,key] of [[s.vertexShader,'begin_vertex'],...(lit?[
    [s.vertexShader,'beginnormal_vertex'],[s.vertexShader,'uv_vertex'],[s.fragmentShader,'color_fragment']]:[])]){
    if(!source.includes('#include <'+key+'>'))throw Error('wheel shader chunk '+key);
   }
   s.uniforms.roll47=angle;
   const prefix=[
    'attribute float piece; uniform float roll47;',
    'mat2 undo47(){float a=-roll47*sign(instanceMatrix[0].x);',
    'float c=cos(a),d=sin(a); return mat2(c,d,-d,c);}'
   ].join('\n')+'\n';
   s.vertexShader=prefix+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nif(piece>2.5)transformed.yz=undo47()*transformed.yz;');
   if(!lit)return;
   s.uniforms.rim47=rim;s.uniforms.ink47=ink;
   s.vertexShader='varying vec3 mark47;\n'+s.vertexShader
    .replace('#include <beginnormal_vertex>',
     '#include <beginnormal_vertex>\nif(piece>2.5)objectNormal.yz=undo47()*objectNormal.yz;')
    .replace('#include <uv_vertex>','#include <uv_vertex>\nmark47=vec3(uv,piece);');
   s.fragmentShader='uniform vec3 rim47;uniform sampler2D ink47;varying vec3 mark47;\n'+
    s.fragmentShader.replace('#include <color_fragment>',[
     '#include <color_fragment>',
     'if(abs(mark47.z-1.)<.25)diffuseColor.rgb*=rim47;',
     'if(abs(mark47.z-2.)<.25)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94),texture2D(ink47,mark47.xy).r);'
    ].join('\n'));
  };
 }
 return {mat,depth,angle,dispose(){mat.dispose();depth.dispose()}};
}
function build(spec){
 const t=trimType(spec),S=parts(),group=new T.Group(),body=new T.Group();group.add(body);
 const H=t.half,solid=!!t.out,roofY=solid?Math.max(...t.out.map(p=>p[1])):t.cab?t.cab[2][1]:t.belt+.7,VH=Math.max(1.8,roofY),wedge=spec.body==='wedge',rimKind=spec.wheel||'rally';
 const paint=new K.Bag(),plain=new K.Bag(),dark=new K.Bag(),lamp=new K.Bag();
 const side=(y,z)=>H*(solid?1-Math.max(0,y-t.y0)*t.lean:1);
 const warp=solid?(x,y,z)=>[x*(1-Math.max(0,y-t.y0)*t.lean),y,z]:(x,y,z)=>{const e=Math.max(0,(Math.abs(z)-1.15)/.95),up=Math.max(0,(y-.62-t.y0+.27)/.5);let k=1-e*e*.13-up*up*.075;if(!t.open)for(const c of [t.fw,t.rw]){const d=Math.abs(z-c),q=t.r+.28;if(d<q&&y<t.r+.52)k+=.05*Math.cos(d/q*1.57)*Math.max(0,1-Math.abs(y-t.r-.24)/.3);}return [x*k,y,z];};
 // 칠한 면: 옆은 칠 그림을 그대로, 윗면은 가운데 줄 색을 쓴다
 const skin=(g,roof)=>{const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<P.count;i++){const y=P.getY(i),top=Math.abs(N.getY(i))>.75&&y>t.belt*.7,v=roof||(top&&y>VH*.82)?.9:top&&!solid?.42+P.getX(i)*.12:Math.min(.99,y/VH);U.setXY(i,Math.max(.004,Math.min(.996,.5-P.getZ(i)/4.8)),.625+v*.375);}paint.add(g);};
 skin(loft(outline(t),H,t.sharp?.015:.07,warp,t.sharp?.97:.62));
 // 등·그릴·번호·문틈은 차체에 빛을 쏘듯 닿는 자리를 찾아 표면을 따라 붙인다. ax 보는 축, s 앞뒤·좌우, (a,b) 가운데, w·h 크기
 const shell=paint.p.slice(),cast=(ax,s,a,b)=>{const ia=ax==='x'?2:0,ib=ax==='y'?2:1,ic=ax==='x'?0:ax==='y'?1:2;let best=null;for(let i=0;i<shell.length;i+=9){const x1=shell[i+ia],x2=shell[i+3+ia],x3=shell[i+6+ia];if(a<Math.min(x1,x2,x3)-1e-6||a>Math.max(x1,x2,x3)+1e-6)continue;const y1=shell[i+ib],y2=shell[i+3+ib],y3=shell[i+6+ib],d=(y2-y3)*(x1-x3)+(x3-x2)*(y1-y3);if(Math.abs(d)<1e-9)continue;const u=((y2-y3)*(a-x3)+(x3-x2)*(b-y3))/d,v=((y3-y1)*(a-x3)+(x1-x3)*(b-y3))/d;if(u<-1e-5||v<-1e-5||u+v>1.00001)continue;const z=s*(u*shell[i+ic]+v*shell[i+3+ic]+(1-u-v)*shell[i+6+ic]);if(best===null||z>best)best=z;}return best===null?null:best*s;};
 const patch=(bag,col,ax,s,a0,b0,w,h,{round=.35,off=.01,nu=8,nv=5,skew=0,bulge=0,taper=0,box='',red=0}={})=>{const dir=ax==='z'?s:ax==='x'?-s:-1,mid=cast(ax,s,a0,b0),pos=[],uv=[],idx=[],put=(a,b,d)=>ax==='x'?[d,b,a]:ax==='y'?[a,d,b]:[a,b,d];if(mid===null)return;const W=nu+1;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu*2-1,v=j/nv*2-1,U=mix(u,u*Math.sqrt(1-v*v/2),round),Y=mix(v,v*Math.sqrt(1-u*u/2),round),da=dir*U*w/2*(1+taper*Y),db=Y*h/2+skew*da;let d=null,k=1;for(;k>.05;k-=.04){d=cast(ax,s,a0+da*k,b0+db*k);if(d!==null)break;}if(d===null){d=mid;k=0;}pos.push(...put(a0+da*k,b0+db*k,d+s*(off+bulge*(1-Math.max(u*u,v*v)))));uv.push(...(box?uvOf(box,(u+1)/2,(v+1)/2):[red,red]));if(i<nu&&j<nv){const n=j*W+i;idx.push(n,n+1,n+W+1,n,n+W+1,n+W);}}
  const mk=(P,U,I)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));if(I)g.setIndex(I);g.computeVertexNormals();return g;};bag.add(mk(pos,uv,idx),col);
  if(off>.02){const rim=[];for(let i=0;i<nu;i++)rim.push(i);for(let j=0;j<nv;j++)rim.push(j*W+nu);for(let i=nu;i>0;i--)rim.push(nv*W+i);for(let j=nv;j>0;j--)rim.push(j*W);const P=[],at=(n,back)=>{const q=pos.slice(n*3,n*3+3);if(back)q[ax==='x'?0:ax==='y'?1:2]-=s*(off+.03);return q;};rim.forEach((n,i)=>{const m=rim[(i+1)%rim.length];P.push(...at(n,1),...at(m,1),...at(m),...at(n,1),...at(m),...at(n));});bag.add(mk(P,P.slice(0,P.length/3*2).fill(red)),col);}};
 const seam=(ax,s,a,b,w,h)=>patch(dark,'#0b0c0e',ax,s,a,b,w,h,{round:0,off:.004,nu:w>h?10:1,nv:w>h?1:10});
 // 앞등: 검은 테두리, 반사판, 밝은 알. 뒷등: 짙은 테두리와 빨간 알
 const head=(x,y,w,h,o={})=>{const e=o.edge??.045;patch(dark,o.ring||B,'z',1,x,y,w+e,h+e,{...o,off:.008});patch(lamp,'#93a0a8','z',1,x,y,w,h,{...o,off:.014,bulge:.012});for(const q of o.cores||[0])patch(lamp,'#fff4d8','z',1,x+q*w,y+(o.skew||0)*q*w,Math.min(w*.62,h*.74),h*.74,{round:1,off:.024,bulge:.012,nu:6,nv:6});};
 const tail=(x,y,w,h,o={})=>{patch(dark,'#1a0c0c','z',-1,x,y,w+.04,h+.04,{...o,off:.008});patch(lamp,'#ff2010','z',-1,x,y,w,h,{...o,off:.016,bulge:.01,red:1});};
 // 바퀴 둘레 덧댐: 차체 옆면에서 살짝 부풀어 오른 테
 const flare=(col,z,k=1)=>{const R=t.arch,cy=t.r+.02,a0=Math.asin(Math.max(-.9,(t.y0-cy)/(R+.04)))+.1,N=18,F=[[R+.075*k,.004],[R+.055*k,.04*k],[R+.01,.052*k],[R-.012,.044*k],[R-.012,-.12]];for(const s of [-1,1]){const P=[],I=[];let last=null;for(let i=0;i<=N;i++){const a=a0+(Math.PI-2*a0)*i/N,ca=Math.cos(a),sa=Math.sin(a);last=cast('x',s,z+ca*F[0][0],cy+sa*F[0][0])??last??s*H;for(const [q,o] of F)P.push(last+s*o,cy+sa*q,z+ca*q);}for(let i=0;i<N;i++)for(let j=0;j<F.length-1;j++){const n=i*F.length+j,m=n+F.length;s>0?I.push(n,n+1,m,n+1,m+1,m):I.push(n,m,n+1,n+1,m,m+1);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();(col===B?dark:plain).add(g,col);}};
 const mirror=(x,y,z,col,s)=>{plain.add(new T.SphereGeometry(1,12,8),col,M(x+s*.09,y+.03,z,0,.1,.075,.055));dark.box(B,x+s*.02,y-.01,z+.01,.12,.03,.04);dark.box('#7e93a0',x+s*.09,y+.03,z-.05,.13,.085,.012);};
 const beam=(bag,col,a,b,w,h=w)=>{const v=V().subVectors(b,a),l=v.length(),m=new T.Matrix4().lookAt(V(),v,V(0,1,0));m.setPosition(a.clone().add(b).multiplyScalar(.5));m.multiply(new T.Matrix4().makeScale(w,h,l));bag.add(K.BOX,col,m);};
 const pipe=(col,a,b,r=.03,bag=dark)=>{const v=V().subVectors(b,a),l=v.length(),m=new T.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()),V(1,1,1));bag.add(new T.CylinderGeometry(r,r,l,6),col,m);};
 const stick=(k,w,h,x,y,z,ry,rx=0)=>{const g=new T.PlaneGeometry(w,h),U=g.attributes.uv;for(let i=0;i<4;i++)U.setXY(i,...uvOf(k,U.getX(i),U.getY(i)));paint.add(g,'#fff',M(x,y,z,ry,1,1,1,rx));};
 const quad=(bag,col,z1,y1,z2,y2,w1,w2,off=.014)=>{const l=Math.hypot(z2-z1,y2-y1),ny=(z1-z2)/l,nz=(y2-y1)/l,g=new T.BufferGeometry(),p=[[-w1,y1,z1],[w1,y1,z1],[w2,y2,z2],[-w2,y2,z2]].map(([x,y,z])=>[x,y+ny*off,z+nz*off]);g.setAttribute('position',new T.Float32BufferAttribute([0,1,2,0,2,3].flatMap(i=>p[i]),3));g.computeVertexNormals();bag.add(g,col);};
const driver=(x,y,z,hel,suit='#2d4a86')=>{
 const lead=x<0,coat=lead?t.lead:t.mate;
 const head=Math.min(y+.31,(t.open?1.72:t.cab[1][1])-.226);
 const orb=(col,X,Y,Z,a,b,c)=>dark.add(
  new T.SphereGeometry(1,10,7),col,M(X,Y,Z,0,a,b,c));
 dark.box('#382633',x,y,z-.17,.38,.55,.12,0,-.14);
 dark.box(suit,x,y,z,.32,.34,.23);
 orb(coat,x,head,z,.156,.162,.158);
 orb('#172a3c',x,head+.003,z+.095,.146,.084,.085);
 for(const d of [-1,1]){
  dark.box('#f9fcff',x+d*.049,head+.009,z+.177,.031,.048,.014,0,0,d*.09);
  dark.box('#142638',x+d*.049,head+.006,z+.185,.014,.028,.006);
  dark.box(lead?'#ffb540':'#e75d42',x+d*.096,y+.025,z+.119,.037,.28,.016,0,0,d*.14);
  dark.box(hel,x+d*.156,y+.018,z+.095,.052,.084,.18,0,-.35);
 }
 dark.box('#ffce67',x,head+.006,z-.154,.105,.025,.013);
};
 const spare=(x,y,z,k,ry=0,rx=0)=>{const n=dark.c.length;dark.add(S.wheel(rimKind).userData.spare,'#fff',M(x,y,z,ry,k,k,k,rx));S.wheel(rimKind).userData.spare.attributes.color.array.forEach((v,i)=>{dark.c[n+i]=v;});};
 const rack=(z0,z1,y,w,col='#1c1d20')=>{for(const s of [-1,1]){pipe(col,V(s*w,y,z0),V(s*w,y,z1),.022);for(const z of [z0,z1])pipe(col,V(s*w,y-.12,z),V(s*w,y,z),.018);}for(let i=0;i<5;i++){const z=z0+(z1-z0)*i/4;pipe(col,V(-w,y,z),V(w,y,z),.016);}};
 const lightbar=(y,z,w,n)=>{dark.box(B,0,y,z,w*2+.12,.05,.06);for(let i=0;i<n;i++){const x=-w+i*2*w/(n-1);dark.cyl('#1a1b1e',x,y+.09,z,.085,.09,10,.085,Math.PI/2);lamp.add(new T.CylinderGeometry(.07,.07,.02,10),'#ffedc0',M(x,y+.09,z+.05,0,1,1,1,Math.PI/2));}};
 const wing=(y,z,w,h=.24,col=spec.color)=>{plain.box(col,0,y,z,w,.035,.32,0,.1);plain.box(spec.accent,0,y+.03,z-.15,w,.06,.03);for(const s of [-1,1]){plain.box(spec.second,s*w/2,y,z,.03,.2,.36);plain.box(B,s*w*.32,y-h/2,z+.04,.035,h,.14);}};
 const lean=(x,y,z)=>{const top=t.cab?t.cab[1][1]:roofY;return [x*(1-Math.max(0,(y-t.belt)/(top-t.belt))*(spec.body==='offroad'?.07:.17)),y,z];};
 let glassG=null,roofSurface=null;
 if(t.cab){ // 객실: 유리 덩어리 위에 지붕과 기둥
  const c=t.cab,ch=H-.11,top=c[1][1];glassG=loft(poly(c.map(([z,y],i)=>[z,y-(i%3?.03:.05)])),ch,.03,lean);
  const rs=new T.Shape();rs.moveTo(c[1][0]+.07,c[1][1]-.055);rs.quadraticCurveTo((c[1][0]+c[2][0])/2,top+.06,c[2][0]-.07,c[2][1]-.05);rs.lineTo(c[2][0]-.04,c[2][1]-.1);rs.lineTo(c[1][0]+.04,c[1][1]-.1);rs.closePath();const rg=loft(rs,ch+.015,.03,lean);roofSurface=rg;if(spec.top2)plain.add(rg,spec.top2);else skin(rg,true);
  const P3=(x,y,z)=>V(...lean(x,y,z));for(const s of [-1,1]){const e=s*(ch+.005);beam(plain,spec.color,P3(e,c[0][1]-.04,c[0][0]),P3(e,c[1][1]-.06,c[1][0]),.075,.085);beam(plain,spec.color,P3(e,c[3][1]-.04,c[3][0]),P3(e,c[2][1]-.06,c[2][0]),.08,.17);beam(plain,B,P3(e,t.belt,t.door-.03),P3(e,top-.06,t.door),.05,.1);if(c[2][0]<-1.4)beam(plain,spec.color,P3(e,t.belt,-1.05),P3(e,top-.06,-1.05),.05,.12);beam(plain,B,P3(e,c[0][1]-.03,c[0][0]-.02),P3(e,c[3][1]-.03,c[3][0]+.02),.045);
   beam(dark,'#e8e8e4',P3(s*.6,t.belt-.2,t.door-.5),P3(s*.62,top-.11,t.door-.42),.045);driver(s*.34,t.belt-.14,t.door+.06,s<0?spec.accent:'#f0f0ee');mirror(s*(H-.01),t.belt+.06,c[0][0]-.26,spec.color,s);patch(dark,B,'x',s,t.door+.02,t.belt-.13,.16,.035,{off:.022,nu:3,nv:2});const z0=Math.min(c[0][0]-.13,t.fw-t.r-.18),z1=Math.max(t.door-.13,t.rw+t.r+.18),y1=t.belt-.05,y0=t.y0+.16;for(const z of [z0,z1])seam('x',s,z,(y0+y1)/2,.012,y1-y0);seam('x',s,(z0+z1)/2,y0,z0-z1,.012);}
 }
 if(solid){ // 통짜 차의 창은 겉에 붙인 검은 유리
  for(const w of t.win)paint.add(whiten(loft(poly(w),H+.008,0,warp,.9)),'#152738');const f=t.shield,b=t.back,wide=(y,k)=>side(y)*k;quad(plain,'#152738',f[0][0],f[0][1],f[1][0],f[1][1],wide(f[0][1],.9),wide(f[1][1],.88));if(b)quad(plain,'#152738',b[0][0],b[0][1],b[1][0],b[1][1],wide(b[0][1],.82),wide(b[1][1],.82));
  for(const s of [-1,1]){const [z,y]=t.win[0][0];{const mz=z-(wedge?.22:.02),my=y+(wedge?.04:.12);mirror(cast('x',s,mz,my)??s*side(my),my,mz,wedge?'#23272b':B,s);}if(spec.body!=='bus')for(const e of [z+.06,t.win[0][3][0]-.05])seam('x',s,e,(t.y0+.18+y-.05)/2,.013,y-.05-t.y0-.18);}
{
 const [[z0,y0],[z1,y1]]=f;
 const face=(x,y,dx,dy,col,off)=>{
  const g=new T.PlaneGeometry(dx,dy,4,2),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   const X=x+p.getX(i)*(1-.12*Math.abs(p.getY(i)*2/dy)),Y=y+p.getY(i);
   const Z=mix(z0,z1,(Y-y0)/(y1-y0));
   p.setXYZ(i,X,Y,Math.max(Z+.018,cast('z',1,X,Y)??Z)+off);
  }
  g.computeVertexNormals();dark.add(g,col);
 };
 for(const s of [-1,1]){
  const Y=mix(y0,y1,.51),X=s*.285,col=s<0?t.lead:t.mate;
  face(X,Y-.103,.29,.085,s<0?'#364c69':'#925546',.012);
  face(X,Y,.237,.196,col,.016);
  face(X,Y+.003,.212,.104,'#0a182a',.020);
  for(const u of [-1,1])face(X+u*.043,Y+.007,.023,.043,'#fff8dc',.024);
  face(X,Y+.073,.141,.012,'#c9eaf2',.022);
  const w=t.win[0],Z=w.reduce((v,p)=>v+p[0],0)/w.length;
  const y=w.reduce((v,p)=>v+p[1],0)/w.length;
  const xx=s*(side(y)+.025);
  dark.add(new T.SphereGeometry(1,10,6),col,M(xx,y,Z,0,.016,.105,.116));
  dark.box('#091e36',xx+s*.018,y,Z+.042,.009,.073,.13);
  dark.box('#f5f5df',xx+s*.024,y+.01,Z+.068,.005,.033,.021);
 }
}
 }
 for(const s of [-1,1]){if(!t.open){patch(dark,'#0f1012','x',s,(t.fw+t.rw)/2,t.y0+.085,t.fw-t.rw-t.r*2-.3,.12,{round:0,off:.035,nu:4,nv:1});}}
 /* 앞뒤 공통: 그릴, 범퍼, 등, 번호판 */
 const ly=solid?t.y0+(wedge?.44:.34):t.hood-.26,gy=ly-.17,bw=H*.62;
 if(!t.open){
  for(const z of [t.fw,t.rw])dark.box('#08090a',0,t.y0+(t.r+.3-t.y0)/2,z,(H-.29)*2,t.r+.3-t.y0,(t.r+.08)*2);
  if(!wedge)for(const z of [t.fw,t.rw])flare(spec.flare||B,z,t.swell||1);
  // 범퍼와 그릴
  const yb=t.y0+.09;patch(dark,'#1b1c1f','z',1,0,yb,H*1.84,.19,{round:.1,off:.05,nu:18,nv:3});patch(dark,'#191a1d','z',-1,0,yb+.01,H*1.76,.19,{round:.1,off:.05,nu:18,nv:3});dark.box('#8f9499',0,t.y0+.02,t.nose-.46,.9,.03,.5);if(!wedge)dark.cyl('#b9bcc0',-.48,t.y0+.06,t.tail+.02,.045,.22,12,.045,Math.PI/2);if(!wedge)dark.cyl('#0c0c0d',-.48,t.y0+.06,t.tail-.092,.034,.01,10,.034,Math.PI/2);dark.add(new T.TorusGeometry(.045,.014,6,14),'#e5402f',M(.52,yb,t.nose+.05,Math.PI/2));
  if(!wedge){const gw=t.grille?.[0]??H*1.05,gh=t.grille?.[1]??.15;patch(dark,'#0a0b0c','z',1,0,gy,gw,gh,{round:.12,off:.007,nu:12});for(let i=0;i<4;i++)patch(dark,'#5a6066','z',1,0,gy-gh*.36+i*gh*.24,gw*.94,.014,{round:0,off:.016,nu:12,nv:1});for(const q of [-1,1])seam('y',1,q*H*.62,(t.cab?(t.cab[0][0]+t.nose)/2:0)-.05,.01,t.cab?t.nose-t.cab[0][0]-.42:0);}
  // 등
  const ry=solid?t.y0+.42:t.deck-.25,body=spec.body;
  if(wedge){patch(lamp,'#fff6e0','z',1,0,.93,1.72,.035,{round:0,off:.012,nu:16,nv:1});patch(lamp,'#ff2010','z',-1,0,1.1,1.72,.055,{round:0,off:.012,nu:16,nv:1,red:1});}
  else for(const q of [-1,1]){
   if(t.eye)head(q*(H-.25),ly+.02,t.eye*2,t.eye*2,{round:1,ring:'#dfe4e6',nu:10,nv:10,edge:.06});else if(body==='muscle')for(const o of [0,.2])head(q*(H-.27-o),ly,.16,.16,{round:1,nu:8,nv:8});else if(t.low)head(q*(H-.33),ly,.42,.09,{skew:q*.16,cores:[-.28,.05,.36].map(k=>k*q)});else if(body==='bus')head(q*(H-.27),ly,.3,.16,{cores:[-.24,.24]});else head(q*(H-.32),ly,.36,.16,{skew:q*.14,cores:[-.2,.24].map(k=>k*q)});
   if(!t.low)patch(lamp,'#ff9a2a','z',1,q*(H-.24),gy+.02,.12,.05,{round:.2,off:.012,nu:4,nv:2});
   if(t.low)tail(q*(H-.3),ry,.44,.075,{skew:q*.06});else if(body==='muscle')for(const o of [0,.17,.34])tail(q*(H-.2-o),ry,.13,.15,{round:.2});else if(body==='mini')tail(q*(H-.2),ry-.04,.17,.17,{round:1,nu:8,nv:8});else if(solid)tail(q*(H-.15),ry+.1,.12,.36,{round:.2});else tail(q*(H-.2),ry,.2,.26,{round:.3});}
  if(t.low)patch(dark,'#3a0c0c','z',-1,0,ry,.72,.05,{off:.01});if(!solid)seam('z',-1,0,ry-.18,H*1.5,.01);
  patch(paint,'#fff','z',-1,0,t.y0+.27,.46,.126,{round:0,off:.02,nu:4,nv:1,box:'plate'});if(!solid)patch(paint,'#fff','z',-1,0,t.deck-(t.low?.18:.2),t.low?.44:.7,t.low?.082:.13,{round:0,off:.012,nu:6,nv:2,box:'name'});
  const ny=t.y0+(solid?.44:.37),nz=solid?(body==='bus'?.08:-.1):t.door+.24,ns=solid?.49:.52;for(const s of [-1,1]){patch(paint,'#fff','x',s,nz,ny,ns,ns,{round:0,off:.012,nu:4,nv:6,box:'num'});patch(paint,'#fff','x',s,nz-(solid?.65:.59),ny+.02,.6,.14,{round:0,off:.012,nu:4,nv:2,box:'rally'});}
 }
 (EXTRA[spec.id]||(()=>{}))({t,H,spec,paint,plain,dark,lamp,pipe,stick,spare,rack,lightbar,wing,quad,driver,roofY,V,beam,side,patch,seam,flare});
function roofBadge(){
 const z=t.roofZ,w=t.open?.32:spec.id==='cream'?.30:.44;
 if(t.open){
  dark.box('#303641',0,1.73,z,.39,.023,.4);
  stick('num',w,w,0,1.746,z,Math.PI,-Math.PI/2);
  return;
 }
 const g=new T.PlaneGeometry(w,w,5,5),p=g.attributes.position,U=g.attributes.uv;
 const ray=new T.Raycaster(),cap=roofSurface?new T.Mesh(roofSurface,S.black):null;
 if(cap)cap.updateMatrixWorld();
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),Z=z-p.getY(i);
  let y=cast('y',1,x,Z);
  if(cap){
   ray.set(V(x,4,Z),V(0,-1,0));
   y=ray.intersectObject(cap,false)[0]?.point.y??y;
  }
  if(y==null){g.dispose();return}
  if(wedge)y=Math.max(y,1.755+.235*Z);
  if(spec.id==='kongdu')y=Math.max(y,roofY+.035);
  p.setXYZ(i,x,y+.011,Z);
  U.setXY(i,...uvOf('num',U.getX(i),U.getY(i)));
 }
 g.computeVertexNormals();paint.add(g,'#fff');
}
roofBadge();
for(const s of [-1,1]){
 for(const z of [t.fw,t.rw]){
  const Z=z-t.arch-.035;
  dark.box('#292832',s*t.wx,.212,Z,.215,.264,.026,0,-.10);
  plain.box(spec.accent,s*t.wx,.106,Z-.027,.214,.044,.014);
 }
 dark.box('#272933',s*.25,t.y0+.003,t.tail+.08,.038,.12,.30);
 if(wedge)dark.box('#101619',s*.46,.48,t.tail-.01,.29,.064,.035);
}
dark.box('#1c2028',0,t.y0+.035,t.tail+.07,.74,.062,.27);
if(t.open)pipe('#a6abb2',V(-.25,.49,-.83),V(-.25,.43,-1.38),.057);
else if(!wedge)dark.cyl('#bbc1c9',-.48,t.y0+.06,t.tail-.076,.052,.021,12,.052,Math.PI/2);
for(const s of [-1,1]){
 const x=s*.41;
 switch(spec.id){
  case 'baram':dark.box(B,x,t.hood-.12,t.nose-.08,.045,.13,.11);break;
  case 'kongdu':plain.box(spec.accent,s*(H+.13),1.80,-.65,.33,.03,.056);break;
  case 'bulmat':plain.box(spec.accent,s*.22,t.hood+.12,1.47,.034,.024,.35);break;
  case 'byeot':plain.box(spec.accent,x,.43,t.nose+.044,.056,.14,.023);break;
  case 'bam':plain.box('#62e0d2',s*.79,t.deck+.34,t.tail+.14,.02,.044,.28);break;
  case 'ttang':pipe('#db3e27',V(s*.41,1,t.rw),V(s*(t.wx-.12),.51,t.rw),.032);break;
  case 'sikpan':pipe('#bbc3c8',V(s*H,1.49,-.94),V(s*(H+.31),1.78,-.94),.021);break;
  case 'cream':pipe('#303740',V(x,.49,t.nose+.10),V(x,.86,t.nose+.10),.042);break;
  case 'berry':plain.box(spec.accent,s*.58,.64,t.tail-.02,.19,.023,.024);break;
  case 'village01':plain.box(spec.second,s*.702,2.10,2.296,.031,.29,.026);break;
 }
}
 /* 합치기 */
 for(let i=0;i<plain.u.length;i+=2)[plain.u[i],plain.u[i+1]]=uvOf('white',.5,.5);const n=paint.p.length;for(const k of 'pnuc')paint[k]=paint[k].concat(plain[k]);
 for(let i=0;i<lamp.u.length;i+=2)if(lamp.u[i]!==1||lamp.u[i+1]!==1||!isRed(lamp.c,i/2))lamp.u[i]=0;
 const map=atlas(spec),paintM=new T.MeshPhysicalMaterial({map,vertexColors:true,alphaTest:.5,roughness:spec.metal?.3:.34,metalness:spec.metal?.72:.12,clearcoat:spec.metal?.4:1,clearcoatRoughness:.08,envMapIntensity:1.9});
 const main=paint.mesh(paintM),parts2=dark.mesh(S.black),lampM=S.lampM(),lights=lamp.mesh(lampM,{cast:false,receive:false});body.add(main,parts2,lights);if(glassG){const g=new T.Mesh(glassG,S.glass);g.renderOrder=2;body.add(g);}
 // 바퀴 네 개는 한 번에 그린다
 const finish=wheelFinish(S.wheelM,spec);
 const wheels=new T.InstancedMesh(S.wheel(rimKind),finish.mat,4),k=t.r/.34,at=[[1,t.fw,1],[-1,t.fw,1],[1,t.rw,0],[-1,t.rw,0]],E=new T.Euler(0,0,0,'YXZ'),Q=new T.Quaternion(),turn=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI),mt=new T.Matrix4(),pos=V(),sc=V(k*(t.r>.4?1.15:1),k,k);wheels.customDepthMaterial=finish.depth;wheels.castShadow=true;group.add(wheels);
 const roll=(steer,spin,air,travel=null)=>{finish.angle.value=spin%K.TAU;at.forEach(([s,z,f],i)=>{E.set(spin%K.TAU,f?-steer*.48:0,0);Q.setFromEuler(E);if(s<0)Q.multiply(turn);mt.compose(pos.set(s*t.wx,t.r+(air?-.07:(travel?.[i]||0)),z),Q,sc);wheels.setMatrixAt(i,mt);});wheels.instanceMatrix.needsUpdate=true;};roll(0,0,false);wheels.computeBoundingSphere();
const travel=new Float32Array(4),lag=new Float32Array(4);
let since=1;
function ride(car,dt,hit=null,calm=false,r={}){
 const grade=r.grade??car.pitch??0,air=car.air>.045;
 const [, ,mm,hz]=root.RallyPhysics.roadProfile(car.material);
 const amp=air||calm?0:mm*.001*Math.min(1,Math.abs(car.speed||0)/20);
 const phase=(car.d||0)*hz*Math.PI/10;
 if(hit){
  since=0;
  let min=Infinity;
  for(let i=0;i<4;i++){
   const [s,z]=at[i];
   lag[i]=(z*(hit.pitch-grade)+s*t.wx*hit.lean)/Math.max(3,hit.value);
   min=Math.min(min,lag[i]);
  }
  for(let i=0;i<4;i++)lag[i]=Math.min(.064,lag[i]-min);
 }else since+=dt;
 let heave=0;
 for(let i=0;i<4;i++){
  const [s,z,front]=at[i];
  const ripple=amp*Math.sin(phase+z*hz*Math.PI/10+s*.29);
  const delay=calm?0:Math.max(0,lag[i]-since);
  travel[i]=r.wheel?.[i]??((front?r.front:r.rear)||0);
  travel[i]+=Math.min(.06,delay*1.4);
  heave+=ripple*.25;
 }
 group.position.set(car.x,car.y+.07,car.z);
 group.rotation.set(-grade,car.yaw,0,'YXZ');
 body.rotation.x=calm?0:grade-(car.pitch||0);
 body.rotation.z=calm?0:(car.roll||0);
 body.position.y=calm?0:heave-(car.stroke||0)+(air?.045:0);
if(!air&&!calm&&!t.open){
 const clearance=t.arch+.02-.012-t.r*1.05-.008;
 // 과도한 롤과 피치만 줄여 셸을 들어 올리는 양을 75 mm로 제한한다.
 let scale=1;
 for(let i=0;i<4;i++){
  const [s,z]=at[i],sink=z*Math.sin(body.rotation.x)-s*t.wx*Math.sin(body.rotation.z);
  if(sink>0)scale=Math.min(scale,Math.max(0,(.075+clearance-travel[i])/sink));
 }
 if(scale<1){
  body.rotation.x=Math.asin(scale*Math.sin(body.rotation.x));
  body.rotation.z=Math.asin(scale*Math.sin(body.rotation.z));
 }
 let required=-Infinity;
 for(let i=0;i<4;i++){
  const [s,z]=at[i];
  const edgeY=s*t.wx*Math.sin(body.rotation.z)-z*Math.sin(body.rotation.x);
  required=Math.max(required,travel[i]-edgeY-clearance);
 }
 body.position.y=Math.max(body.position.y,Math.min(.075,required));
}
 roll(car.steer||0,(car.spin||0)*.34/t.r,air,travel);
 lampM.userData.brake.value=car.braking?4.15:.68;
}
 return {group,body,wheels,spec,type:t,tall:roofY,dispose(){for(const o of body.children){o.geometry.dispose();}map.dispose();paintM.dispose();lampM.dispose();wheels.dispose();finish.dispose();},update:ride,paintM};
}
const isRed=(c,i)=>c[i*3]>.9&&c[i*3+1]<.1;
const whiten=g=>{const U=g.attributes.uv,[u,v]=uvOf('white',.5,.5);for(let i=0;i<U.count;i++)U.setXY(i,u,v);return g;};
/* 차마다 다른 장식 */
const EXTRA={
 baram({t,plain,dark,wing,spec,roofY,lightbar,stick}){wing(roofY+.09,t.cab[2][0]-.2,1.42,.12);plain.box(spec.second,0,roofY+.03,t.cab[1][0]-.18,.34,.08,.36,0,-.08);dark.box(B,0,roofY+.03,t.cab[1][0]+.0,.27,.05,.02);lightbar(t.hood-.1,t.nose-.02,.42,4);},
 kongdu({plain,dark,roofY,stick,side,spec,H,V}){ // 지붕의 커피잔과 줄무늬 차양
  const y=roofY;plain.cyl('#fff8ec',0,y+.3,-.62,.2,.56,18,.3);plain.cyl(spec.accent,0,y+.32,-.62,.236,.2,18,.268);plain.cyl('#4a2a18',0,y+.585,-.62,.27,.02,18,.27);plain.add(new T.TorusGeometry(.13,.035,6,14),'#fff8ec',M(.33,y+.32,-.62));for(const s of [-1,1])for(let i=0;i<8;i++)plain.box(i%2?'#fff8ec':spec.accent,s*(H+.13),1.78,-.42-i*.17,.34,.03,.17,0,0,-s*.42);for(const s of [-1,1])stick('sign',1.25,.3,s*(side(1.45)+.016),1.46,-1.06,s*Math.PI/2);dark.box('#c98d57',0,y+.02,.5,.8,.03,.5);},
 bulmat({t,plain,dark,wing,H,pipe,V,seam}){plain.box(B,0,t.hood+.05,1.35,.5,.16,.62,0,.05);dark.box('#0c0d0f',0,t.hood+.06,1.665,.42,.1,.02);for(const s of [-1,1])seam('y',1,s*.42,1.4,.012,.7);wing(t.deck+.24,t.tail+.16,1.6,.24,'#17181b');for(const s of [-1,1])for(const o of [0,.13])pipe('#c9ced2',V(s*(H+.03),t.y0-.0+o*.4,.6),V(s*(H+.05),t.y0-.02+o*.4,-.8),.045);},
 byeot({t,plain,dark,H,roofY,stick,patch}){for(const x of [-.17,.17])patch(plain,'#fff7f4','y',1,x,1.2,.13,.66,{round:.1,off:.006,nu:2,nv:8});for(const z of [-1,1])patch(dark,'#e4e8ea','z',z,0,t.y0+.16,H*1.8,.06,{round:.4,off:.075,nu:16,nv:2});for(let k=0;k<5;k++)plain.add(new T.SphereGeometry(.11,8,6),'#fff1f6',M(Math.cos(k*1.257)*.13,roofY+.1,-.95+Math.sin(k*1.257)*.13,0,1,.45,1));plain.add(new T.SphereGeometry(.08,8,6),'#ffd23d',M(0,roofY+.13,-.95));},
 bam({t,plain,wing,H,dark,roofY,patch}){wing(t.deck+.34,t.tail+.14,1.6,.34);plain.box('#ffe07a',0,roofY+.07,.025,.5,.14,.2);dark.box(B,0,roofY+.07,.025,.52,.03,.22);for(const s of [-1,1])patch(plain,'#62e0d2','x',s,(t.fw+t.rw)/2,t.y0+.15,1.62,.025,{round:0,off:.04,nu:4,nv:1});patch(plain,'#62e0d2','z',1,0,t.y0+.02,H*1.9,.03,{round:0,off:.09,nu:18,nv:1});},
 ttang({t,H,plain,dark,lamp,pipe,driver,spec,V,stick,lightbar,spare}){ // 파이프 뼈대 버기와 확성기, 종
  const c='#26262b',top=1.72,p=(...a)=>pipe(c,...a);for(const s of [-1,1]){const x=s*.52;p(V(x,.86,.78),V(s*.46,top,.22),.04);p(V(s*.46,top,.22),V(s*.46,top,-.66),.04);p(V(s*.46,top,-.66),V(x,.8,-1.3),.04);p(V(x,.84,-.62),V(s*.46,top,-.66),.035);p(V(x,.86,.78),V(x,.92,-.62),.035);p(V(x,.62,.7),V(s*.5,.58,1.62),.03);for(const [z,r] of [[t.fw,.05],[t.rw,.06]]){p(V(s*.3,.62,z-.22),V(s*(t.wx-.08),.45,z),r*.6);p(V(s*.3,.62,z+.22),V(s*(t.wx-.08),.45,z),r*.6);pipe(spec.accent,V(s*.42,1.0,z),V(s*(t.wx-.14),.5,z),r);}driver(s*.24,.86,-.02,s<0?spec.accent:'#fff','#17335f');plain.box(spec.color,s*(t.wx-.04),.98,t.fw,.36,.04,.62,0,.06);stick('num',.46,.46,s*(H*.96+.03),.68,.08,s*Math.PI/2);
   dark.cyl('#8f9499',s*.3,top+.2,-.5,.05,.2,10,.05,Math.PI/2);plain.add(new T.CylinderGeometry(.19,.06,.34,14,1,false),spec.accent,M(s*.3,top+.2,-.25,0,1,1,1,Math.PI/2));lamp.add(new T.CylinderGeometry(.1,.1,.03,12),'#fff2cf',M(s*.3,.76,t.nose+.02,0,1,1,1,Math.PI/2));}
  for(const z of [.22,-.66])p(V(-.46,top,z),V(.46,top,z),.04);plain.add(new T.SphereGeometry(.17,14,8,0,7,0,1.6),'#ffcf3a',M(0,top+.1,.05));plain.cyl('#ffcf3a',0,top+.07,.05,.2,.06,14,.17);dark.box('#3a3d42',0,.78,-1.1,.8,.4,.5);for(let i=0;i<4;i++)dark.box('#c9ced2',0,.9+i*.04,-1.1,.7,.015,.46);spare(0,1.06,-1.42,.9,1.57);const firstRear=lamp.u.length;
for(const x of [-.35,.35])lamp.box('#ff2010',x,.8,-1.38,.16,.1,.04);
lamp.u.fill(1,firstRear);
stick('plate',.5,.137,0,.52,-1.36,Math.PI);},
 sikpan({t,H,plain,dark,side,stick,spec,roofY}){ // 급식 트럭: 배식 창과 숟가락 젓가락
  for(const s of [-1,1]){dark.box('#1c2126',s*(H-.01),1.5,-.72,.03,.5,1.5);plain.box(spec.accent,s*(H+.2),1.84,-.72,.44,.035,1.6,0,0,-s*.3);plain.box('#e3eaee',s*(H+.1),1.22,-.72,.24,.04,1.6);for(let i=0;i<3;i++)plain.box(['#fff8ec','#e2553d','#7bbf5a'][i],s*(H+.12),1.3,-.3-i*.42,.18,.1,.26);stick('sign',.95,.23,s*(side(1.98)+.02),2.02,-1.66,s*Math.PI/2);}plain.add(new T.SphereGeometry(.2,14,8),'#dfe6ea',M(-.3,roofY+.13,.1,0,1.0,.3,1.4));plain.box('#dfe6ea',-.3,roofY+.1,-.7,.07,.05,1.3);for(const x of [.2,.34])plain.box('#dfe6ea',x,roofY+.08,-.4,.045,.045,1.8,x*.2);stick('name',1.4,.31,0,1.5,t.tail-.02,Math.PI);dark.box('#b9bcc0',0,1.24,t.tail-.01,1.5,.02,.02);},
 cream({t,plain,dark,rack,spare,pipe,lightbar,H,roofY,V,spec}){rack(.4,-1.7,roofY+.17,.66);dark.box('#8a5a34',.22,roofY+.29,-1.25,.6,.22,.5);dark.box('#4f6b45',-.34,roofY+.27,-1.2,.42,.18,.62);dark.box('#d08a2e',-.1,roofY+.25,-.4,.9,.14,.34);lightbar(roofY+.14,.48,.52,4);spare(0,1.12,t.tail-.16,1.2,1.57);pipe('#1c1d20',V(H-.0,1.1,1.0),V(H-.02,roofY+.1,.62),.045);dark.box('#1c1d20',H-.02,roofY+.14,.64,.12,.13,.13);for(const s of [-1,1]){dark.box('#1c1d20',s*(H+.08),.42,0,.18,.05,1.3);pipe('#c9ced2',V(-.58+s*.13,.62,t.tail-.05),V(-.58+s*.13,roofY+.1,t.tail-.03),.016);}for(let i=0;i<6;i++)pipe('#c9ced2',V(-.71,.72+i*.22,t.tail-.05),V(-.45,.72+i*.22,t.tail-.05),.014);dark.box('#1c1d20',0,.62,t.nose+.1,1.6,.16,.14);},
 berry({t,dark,plain,H,quad,side,lamp,stick}){quad(dark,'#5f6b73',.0,1.72,-2.1,1.23,.62,.72,.01);for(let i=1;i<7;i++)dark.box('#3f484f',0,1.735-i*.0705,-i*.3,1.3,.012,.03,0,-.23);for(const s of [-1,1])for(const z of [t.fw,t.rw]){for(const [a,b,c,d] of [[-.56,.62,-.3,t.r+t.arch+.04],[-.3,t.r+t.arch+.04,.3,t.r+t.arch+.04],[.3,t.r+t.arch+.04,.56,.62]])dark.box('#23272b',s*(t.wx+.044),(b+d)/2,z+(a+c)/2,.12,.07,Math.hypot(c-a,d-b)+.03,0,-Math.atan2(d-b,c-a));}dark.box('#23272b',0,.56,t.nose-.0,1.7,.2,.08);stick('name',.7,.15,0,t.r+t.arch+.04,t.tail-.02,Math.PI);},
 village01({t,H,plain,dark,side,stick,roofY,spec,pipe,V}){stick('sign',1.35,.316,0,2.1,2.29,0,-.1);dark.box('#17191c',0,2.1,2.235,1.5,.34,.08,0,-.1);for(const s of [-1,1])stick('sign',1.15,.27,s*(side(.75)+.016),.99,-1.5+.25,s*Math.PI/2);stick('sign',1.1,.26,0,2.13,t.tail-.012,Math.PI);plain.box('#e8efe6',0,roofY+.1,-.6,1.1,.2,1.5);dark.box('#9aa3a0',0,roofY+.21,-.6,.7,.03,1.1);dark.box('#10151a',side(1.3)+.008,1.12,1.42+.05,.02,1.5,.02);dark.box('#10151a',side(1.3)+.008,1.12,.98,.02,1.5,.02);for(let i=0;i<3;i++)pipe('#ffcf3a',V(-.6,1.5,1.3-i),V(.6,1.5,1.3-i),.02);}};
function disposeShared(){
 if(shared){
  for(const g of Object.values(shared.made)){g.userData.spare.dispose();g.dispose()}
  shared.glass.dispose();shared.black.dispose();shared.wheelM.dispose();shared=null;
 }
 tyreInk?.dispose();tyreInk=null;
}
root.RallyCar={build,TYPES,PAINT,disposeShared};
})(globalThis);
