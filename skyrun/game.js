// 서광 스카이런 (SeoulTourSkyrun, STS) v1 — 화면·입력·소리
// Canvas 2D 의사 3D: 낮은 해상도로 직접 투영해 그린 뒤 픽셀 그대로 확대합니다.
(()=>{
'use strict';
const R=window.SkyrunRules,C=R.C,COURSE=R.COURSE;
const $=id=>document.getElementById(id);
const canvas=$('view'),ctx=canvas.getContext('2d',{alpha:false});
const stage=$('stage');
const reduced=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
const coarse=!!(window.matchMedia&&matchMedia('(pointer: coarse)').matches);
const storage=(()=>{try{const k='sts-probe';localStorage.setItem(k,'1');localStorage.removeItem(k);return localStorage;}catch{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};}})();

let state=null,mode='title',last=0,clock=0,boostFx=0,touchMode=coarse;
let W=320,H=180,F=170,pixel=2;
const cam={x:0,y:60,z:80,yaw:0,pitch:-.2,roll:0,cy:1,sy:0,cp:1,sp:0,cr:1,sr:0,f:170};
const flashes=[]; // 통과한 링이 퍼지는 효과
if(touchMode)document.documentElement.classList.add('is-touch');

/* ---------- 색 ---------- */
const HAZE=[232,170,170];
const rgbCache=new Map();
function rgb(hex){let v=rgbCache.get(hex);if(!v){const n=parseInt(hex.slice(1),16);v=[n>>16&255,n>>8&255,n&255];rgbCache.set(hex,v);}return v;}
function shade(hex,k=1,depth=0){
 const c=rgb(hex),fog=Math.min(.82,Math.max(0,(depth-140)/520));
 const m=i=>Math.round(Math.min(255,c[i]*k)*(1-fog)+HAZE[i]*fog);
 return `rgb(${m(0)},${m(1)},${m(2)})`;
}

/* ---------- 투영 ---------- */
const NEAR=.6;
function setCamera(){cam.cy=Math.cos(cam.yaw);cam.sy=Math.sin(cam.yaw);cam.cp=Math.cos(cam.pitch);cam.sp=Math.sin(cam.pitch);cam.cr=Math.cos(cam.roll);cam.sr=Math.sin(cam.roll);}
function toCam(x,y,z){
 const dx=x-cam.x,dy=y-cam.y,dz=z-cam.z;
 const X=dx*cam.cy+dz*cam.sy,fz=dx*cam.sy-dz*cam.cy;
 return [X,dy*cam.cp-fz*cam.sp,fz*cam.cp+dy*cam.sp];
}
function screen(p){
 const sx=p[0]/p[2]*cam.f,sy=-p[1]/p[2]*cam.f;
 return [W/2+sx*cam.cr+sy*cam.sr,H/2-sx*cam.sr+sy*cam.cr];
}
function clipNear(pts){
 const out=[];
 for(let i=0;i<pts.length;i++){
  const a=pts[i],b=pts[(i+1)%pts.length],ia=a[2]>=NEAR,ib=b[2]>=NEAR;
  if(ia)out.push(a);
  if(ia!==ib){const t=(NEAR-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,NEAR]);}
 }
 return out;
}
// 월드 좌표 다각형을 그립니다. 화면에 안 보이면 false
function poly(world,color,k=1,stroke){
 let cs=world.map(p=>toCam(p[0],p[1],p[2]));
 if(cs.every(p=>p[2]<NEAR))return false;
 let depth=0;for(const p of cs)depth+=p[2];depth/=cs.length;
 cs=clipNear(cs);if(cs.length<3)return false;
 const s=cs.map(screen);
 let minx=Infinity,maxx=-Infinity,miny=Infinity,maxy=-Infinity;
 for(const [x,y] of s){if(x<minx)minx=x;if(x>maxx)maxx=x;if(y<miny)miny=y;if(y>maxy)maxy=y;}
 if(maxx<0||minx>W||maxy<0||miny>H)return false;
 ctx.beginPath();ctx.moveTo(s[0][0],s[0][1]);for(let i=1;i<s.length;i++)ctx.lineTo(s[i][0],s[i][1]);ctx.closePath();
 ctx.fillStyle=shade(color,k,Math.max(0,depth));ctx.fill();
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
 return true;
}

/* ---------- 캠퍼스 장면 ---------- */
const G=0.05; // 바닥 장식 높이
const rect=(x,z,w,d)=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
function stadium(cx,cz,w,d,n=10){
 const r=d/2,half=w/2-r,pts=[];
 for(let i=0;i<=n;i++){const a=-Math.PI/2+Math.PI*i/n;pts.push([cx+half+Math.cos(a)*r,cz+Math.sin(a)*r]);}
 for(let i=0;i<=n;i++){const a=Math.PI/2+Math.PI*i/n;pts.push([cx-half+Math.cos(a)*r,cz+Math.sin(a)*r]);}
 return pts;
}
function strip(path,width){
 const L=[],Rt=[];
 for(let i=0;i<path.length;i++){
  const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l*width/2,nz=dx/l*width/2;
  L.push([path[i][0]+nx,path[i][1]+nz]);Rt.unshift([path[i][0]-nx,path[i][1]-nz]);
 }
 return [...L,...Rt];
}
const DECALS=[ // 그리는 순서대로
 {pts:rect(0,60,600,760),color:'#79b35f'},                       // 캠퍼스 잔디
 {pts:strip([[-320,172],[-60,168],[120,170],[330,166]],16),color:'#8d8f97'}, // 남쪽 도로(은천로 방향)
 {pts:strip([[-260,-20],[-150,10],[-150,170]],12),color:'#8d8f97'},
 {pts:rect(0,62,124,40),color:'#d8ccb0'},                         // 본관·소망관 사이 마당
 {pts:rect(0,140,150,22),color:'#d8ccb0'},                        // 본관 앞마당
 {pts:rect(-116,139,51,26),color:'#878d92'},                       // 주차장
 {pts:rect(-80,-104,30,18),color:'#4f7fcc'},                       // 농구장
 {pts:rect(35,278,78,37),color:'#5f9c86'},                         // 테니스장
 {pts:stadium(0,-116,118,70),color:'#bd5b42'},                     // 운동장 트랙
 {pts:rect(0,-116,80,44),color:'#5da64e'},                         // 운동장 잔디
 {pts:rect(0,-116,1.2,44),color:'#f4f0de'},
 {pts:strip(R.BRICK_ROAD.map(p=>[p[0],p[1]]),12),color:'#a8533f'},    // 후문 붉은 벽돌길(임시 배치)
 {pts:strip(R.BRICK_ROAD.map(p=>[p[0],p[1]]),5),color:'#c56c52'}
];
const LABELS=[
 {text:'운동장',x:0,y:3,z:-116},{text:'이루어짐 체육관',x:147,y:30,z:-100},{text:'후문',x:193,y:13,z:8},
 {text:'붉은 벽돌길',x:150,y:6,z:74},{text:'본관(사랑관)',x:0,y:26,z:113},{text:'소망관',x:0,y:28,z:8},{text:'믿음관',x:-23,y:30,z:-263}
];
// 결정적인 의사난수(매번 같은 풍경)
let seed=20261211;const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
const TREES=[],HOUSES=[],WALLS=[];
for(let i=1;i<R.BRICK_ROAD.length;i++){ // 벽돌길 담장과 벚나무
 const [ax,az]=R.BRICK_ROAD[i-1],[bx,bz]=R.BRICK_ROAD[i],len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len,nx=-uz,nz=ux;
 for(let d=0;d<len;d+=12){
  const x=ax+ux*d,z=az+uz*d;
  WALLS.push({x:x+nx*8,z:z+nz*8,w:Math.abs(ux)*12+Math.abs(nx)*1.2,d:Math.abs(uz)*12+Math.abs(nz)*1.2,h:3,wall:'#a24c3a',roof:'#d9b79a'});
  WALLS.push({x:x+nx*8,z:z+nz*8,w:2,d:2,h:4,wall:'#c0705a',roof:'#f2dcc0'});
  if(d%24===0)TREES.push({x:x-nx*11,z:z-nz*11,h:8+rnd()*3,pink:true});
  else TREES.push({x:x+nx*13,z:z+nz*13,h:8+rnd()*3,pink:true});
 }
}
const clearOf=(x,z,pad)=>!R.BUILDINGS.some(b=>Math.abs(x-b.x)<b.w/2+pad&&Math.abs(z-b.z)<b.d/2+pad)
 &&!(Math.abs(x)<66&&Math.abs(z+116)<42)&&!COURSE.rings.some(r=>Math.hypot(x-r.x,z-r.z)<14);
for(let i=0;i<260&&TREES.length<110;i++){
 const x=-230+rnd()*440,z=-300+rnd()*460;
 if(clearOf(x,z,10)&&!R.BRICK_ROAD.some(p=>Math.hypot(p[0]-x,p[1]-z)<16))TREES.push({x,z,h:7+rnd()*6,pink:rnd()<.22});
}
const ROOFS=['#b5523e','#5f8d97','#c9874c','#8b6a9a','#6f9a6a','#d0a35a'];
for(let i=0;i<400&&HOUSES.length<70;i++){ // 캠퍼스 밖 주택가
 const a=rnd()*Math.PI*2,r=300+rnd()*230,x=Math.cos(a)*r+40,z=Math.sin(a)*r*.8+20;
 if(z<-380||x<-360)continue;
 if(HOUSES.some(h=>Math.hypot(h.x-x,h.z-z)<26))continue;
 const w=12+rnd()*12,d=10+rnd()*10;
 HOUSES.push({x,z,w,d,h:8+rnd()*22,wall:rnd()<.5?'#efe2cf':'#e2d3c4',roof:ROOFS[Math.floor(rnd()*ROOFS.length)],band:'#7a7f8f',floors:2});
}
// 북쪽·서쪽 언덕 지형 조각
const HILLS=[];
for(let z=-380;z>-720;z-=40)for(let x=-440;x<520;x+=80)HILLS.push([x,z,80,40]);
for(let x=-360;x>-680;x-=40)for(let z=-380;z<420;z+=80)HILLS.push([x,z,40,80]);

/* ---------- 상자(건물) ---------- */
function drawBox(b,objDepth){
 const x0=b.x-b.w/2,x1=b.x+b.w/2,z0=b.z-b.d/2,z1=b.z+b.d/2,h=b.h,y0=0;
 const faces=[];
 if(cam.z>z1)faces.push({p:[[x0,y0,z1],[x1,y0,z1],[x1,h,z1],[x0,h,z1]],k:.98,len:b.w});
 if(cam.z<z0)faces.push({p:[[x1,y0,z0],[x0,y0,z0],[x0,h,z0],[x1,h,z0]],k:.72,len:b.w});
 if(cam.x>x1)faces.push({p:[[x1,y0,z1],[x1,y0,z0],[x1,h,z0],[x1,h,z1]],k:.84,len:b.d});
 if(cam.x<x0)faces.push({p:[[x0,y0,z0],[x0,y0,z1],[x0,h,z1],[x0,h,z0]],k:1.08,len:b.d});
 for(const f of faces){
  if(!poly(f.p,b.wall,f.k))continue;
  if(b.floors&&objDepth<380&&!b.small){ // 층마다 창문 띠
   const [a,c]=[f.p[0],f.p[1]];
   for(let fl=0;fl<b.floors;fl++){
    const v0=h*(fl+.32)/b.floors,v1=h*(fl+.68)/b.floors,inset=Math.min(2.5,f.len*.06),ix=(c[0]-a[0])/f.len*inset,iz=(c[2]-a[2])/f.len*inset;
    poly([[a[0]+ix,v0,a[2]+iz],[c[0]-ix,v0,c[2]-iz],[c[0]-ix,v1,c[2]-iz],[a[0]+ix,v1,a[2]+iz]],b.band||'#55707e',f.k);
   }
  }
 }
 if(cam.y>h)poly([[x0,h,z0],[x1,h,z0],[x1,h,z1],[x0,h,z1]],b.roof,1.02);
}

/* ---------- 경비행기 모델(로컬: r 오른쪽, u 위, f 앞) ---------- */
const WHITE='#f6f3ea',BLUE='#2f55b8',NAVY='#25315e',GLASSC='#5a7fb6';
const PLANE=(()=>{
 const sec=[[3.6,.42,-.42,.42],[1.0,.72,-.72,.8],[-1.6,.5,-.42,.62],[-4.4,.16,0,.36]]; // f, 반폭, 아래, 위
 const parts=[];
 for(let i=0;i<sec.length-1;i++){
  const [fa,wa,da,ua]=sec[i],[fb,wb,db,ub]=sec[i+1];
  parts.push({c:WHITE,p:[[-wa,ua,fa],[wa,ua,fa],[wb,ub,fb],[-wb,ub,fb]]});
  parts.push({c:'#d8d4ca',p:[[-wa,da,fa],[-wb,db,fb],[wb,db,fb],[wa,da,fa]]});
  for(const s of [-1,1]){
   parts.push({c:WHITE,p:[[s*wa,da,fa],[s*wa,ua,fa],[s*wb,ub,fb],[s*wb,db,fb]]});
   const m=(da+ua)/2,mb=(db+ub)/2;
   parts.push({c:BLUE,p:[[s*(wa+.01),m-.12,fa],[s*(wa+.01),m+.04,fa],[s*(wb+.01),mb+.04,fb],[s*(wb+.01),mb-.12,fb]]});
  }
 }
 for(const s of [-1,1])parts.push({c:GLASSC,p:[[s*.73,.12,.9],[s*.73,.68,.75],[s*.6,.66,-.9],[s*.6,.1,-1.0]]});
 parts.push({c:GLASSC,p:[[-.55,.55,1.9],[.55,.55,1.9],[.66,.78,.95],[-.66,.78,.95]]});
 parts.push({c:NAVY,p:[[-.42,-.42,3.6],[.42,-.42,3.6],[.42,.42,3.6],[-.42,.42,3.6]]});
 parts.push({c:WHITE,p:[[-5.6,.86,1.35],[5.6,.86,1.35],[5.6,.86,-.25],[-5.6,.86,-.25]],wing:true});
 for(const s of [-1,1])parts.push({c:BLUE,p:[[s*5.0,.87,1.35],[s*5.65,.87,1.35],[s*5.65,.87,-.25],[s*5.0,.87,-.25]],wing:true});
 parts.push({c:WHITE,p:[[-2.1,.3,-3.4],[2.1,.3,-3.4],[2.1,.3,-4.35],[-2.1,.3,-4.35]],wing:true});
 parts.push({c:BLUE,p:[[0,.34,-3.1],[0,2.15,-3.9],[0,2.15,-4.5],[0,.3,-4.4]],wing:true});
 for(const s of [-1,1])parts.push({c:'#3b3f4a',p:[[s*1.1,-1.3,1.1],[s*1.1,-.7,1.1],[s*1.1,-.7,.6],[s*1.1,-1.3,.6]],wing:true});
 return parts;
})();
const LIGHT=(()=>{const v=[-.62,.6,.45],l=Math.hypot(...v);return v.map(n=>n/l);})();
function planeBasis(s){
 const sy=Math.sin(s.yaw),cy=Math.cos(s.yaw),sp=Math.sin(s.pitch),cp=Math.cos(s.pitch),sr=Math.sin(s.roll),cr=Math.cos(s.roll);
 const f=[sy*cp,sp,-cy*cp],r0=[cy,0,sy],u0=[-sy*sp,cp,cy*sp];
 const r=[r0[0]*cr-u0[0]*sr,r0[1]*cr-u0[1]*sr,r0[2]*cr-u0[2]*sr];
 const u=[u0[0]*cr+r0[0]*sr,u0[1]*cr+r0[1]*sr,u0[2]*cr+r0[2]*sr];
 return {f,r,u};
}
function drawPlane(s){
 const B=planeBasis(s),P=s.pos;
 const toW=([a,b,c])=>[P.x+B.r[0]*a+B.u[0]*b+B.f[0]*c,P.y+B.r[1]*a+B.u[1]*b+B.f[1]*c,P.z+B.r[2]*a+B.u[2]*b+B.f[2]*c];
 const list=PLANE.map(part=>{
  const w=part.p.map(toW);
  const e1=[w[1][0]-w[0][0],w[1][1]-w[0][1],w[1][2]-w[0][2]],e2=[w[2][0]-w[0][0],w[2][1]-w[0][1],w[2][2]-w[0][2]];
  const n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],nl=Math.hypot(...n)||1;
  const lit=.62+.45*Math.abs((n[0]*LIGHT[0]+n[1]*LIGHT[1]+n[2]*LIGHT[2])/nl);
  let d=0;for(const v of w)d+=toCam(v[0],v[1],v[2])[2];
  return {w,c:part.c,k:lit,d:d/w.length};
 }).sort((a,b)=>b.d-a.d);
 const blink=s.safe>0&&!reduced&&Math.floor(clock*10)%2===0;
 if(blink)ctx.globalAlpha=.45;
 for(const it of list)poly(it.w,it.c,it.k);
 // 프로펠러 원판
 const nose=toCam(...toW([0,0,3.75]));
 if(nose[2]>NEAR){const [x,y]=screen(nose),rad=1.25/nose[2]*cam.f;ctx.fillStyle='rgba(255,255,255,.28)';ctx.beginPath();ctx.ellipse(x,y,rad,rad*.92,0,0,Math.PI*2);ctx.fill();}
 ctx.globalAlpha=1;
}

/* ---------- 링·아이템·구름·나무 ---------- */
function ringPoints(r,radius){
 const rx=Math.cos(r.yaw),rz=Math.sin(r.yaw),pts=[];
 for(let i=0;i<=24;i++){const a=i/24*Math.PI*2;pts.push(toCam(r.x+rx*Math.cos(a)*radius,r.y+Math.sin(a)*radius,r.z+rz*Math.cos(a)*radius));}
 return pts;
}
function strokeRing(r,radius,color,width){
 const pts=ringPoints(r,radius);
 ctx.strokeStyle=color;ctx.lineCap='round';
 for(let i=0;i<pts.length-1;i++){
  const a=pts[i],b=pts[i+1];if(a[2]<NEAR||b[2]<NEAR)continue;
  const sa=screen(a),sb=screen(b);ctx.lineWidth=Math.max(1,width/((a[2]+b[2])/2)*cam.f);
  ctx.beginPath();ctx.moveTo(sa[0],sa[1]);ctx.lineTo(sb[0],sb[1]);ctx.stroke();
 }
}
function drawRing(r,kind){
 if(kind==='next'){
  const pulse=reduced?1:1+.12*Math.sin(clock*6);
  strokeRing(r,C.RING_R+.35,'#7a3b2a',1.25*pulse);
  strokeRing(r,C.RING_R,'#ffd45c',.95*pulse);
  strokeRing(r,C.CENTER_R,'rgba(255,248,214,.55)',.18);
 }else strokeRing(r,C.RING_R,'rgba(255,245,230,.38)',.4);
}
function billboard(x,y,z,fn){
 const p=toCam(x,y,z);if(p[2]<NEAR)return;const s=screen(p),k=cam.f/p[2];
 if(s[0]<-60*k||s[0]>W+60*k||s[1]<-60*k||s[1]>H+60*k)return;
 fn(s[0],s[1],k,p[2]);
}
function drawItem(it){
 const bob=reduced?0:Math.sin(clock*3+it.id)*.6;
 billboard(it.x,it.y+bob,it.z,(x,y,k,d)=>{
  const s=Math.max(1.5,2.1*k);
  if(it.kind==='badge'){ // 서광 배지: 금색 별
   ctx.fillStyle=shade('#ffd45c',1,d);ctx.beginPath();
   for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?s*.45:s;ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}
   ctx.closePath();ctx.fill();ctx.fillStyle=shade(BLUE,1,d);ctx.beginPath();ctx.arc(x,y,s*.3,0,Math.PI*2);ctx.fill();
  }else{ // 왔다가게 소프트콘
   ctx.fillStyle=shade('#d79a55',1,d);ctx.beginPath();ctx.moveTo(x-s*.55,y);ctx.lineTo(x+s*.55,y);ctx.lineTo(x,y+s*1.3);ctx.closePath();ctx.fill();
   ctx.fillStyle=shade('#fff8ec',1,d);ctx.beginPath();ctx.arc(x,y-s*.2,s*.62,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(x,y-s*.8,s*.38,0,Math.PI*2);ctx.fill();
  }
 });
}
function drawCloud(cl){
 billboard(cl.x,cl.y,cl.z,(x,y,k,d)=>{
  const a=Math.max(.35,.9-Math.max(0,d-300)/500);
  ctx.fillStyle=`rgba(255,246,250,${a})`;
  for(const [ox,oy,rr] of [[-.55,.15,.55],[0,-.1,.75],[.6,.12,.55],[.2,.3,.6],[-.25,.32,.55]]){ctx.beginPath();ctx.arc(x+ox*cl.r*k,y+oy*cl.r*k,rr*cl.r*k,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle=`rgba(240,190,210,${a*.5})`;ctx.beginPath();ctx.ellipse(x,y+.42*cl.r*k,cl.r*.9*k,cl.r*.18*k,0,0,Math.PI*2);ctx.fill();
 });
}
function drawTree(t){
 billboard(t.x,t.h*.55,t.z,(x,y,k,d)=>{
  const r=Math.max(1,t.h*.42*k);
  ctx.fillStyle=shade('#7a5a40',1,d);ctx.fillRect(Math.round(x-r*.14),Math.round(y),Math.max(1,Math.round(r*.28)),Math.round(t.h*.55*k));
  ctx.fillStyle=shade(t.pink?'#f4a9c6':'#4f8f4a',1,d);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=shade(t.pink?'#ffd0e2':'#6caf5c',1,d);ctx.beginPath();ctx.arc(x-r*.3,y-r*.3,r*.5,0,Math.PI*2);ctx.fill();
 });
}

/* ---------- 하늘·먼 산 ---------- */
function drawSky(){
 const horizon=Math.tan(cam.pitch)*cam.f,big=Math.hypot(W,H)*1.2;
 ctx.save();ctx.translate(W/2,H/2);ctx.rotate(-cam.roll);
 let g=ctx.createLinearGradient(0,horizon-big*.6,0,horizon);
 g.addColorStop(0,'#3d3170');g.addColorStop(.45,'#b5679a');g.addColorStop(.8,'#f19a8d');g.addColorStop(1,'#ffd0a0');
 ctx.fillStyle=g;ctx.fillRect(-big,horizon-big*2,big*2,big*2+1);
 // 해
 const sunA=R.wrap(-1.95-cam.yaw);
 if(Math.abs(sunA)<1.2){const sx=Math.tan(sunA)*cam.f,sy=horizon-cam.f*.09;ctx.fillStyle='#fff1b8';ctx.beginPath();ctx.arc(sx,sy,Math.max(3,cam.f*.045),0,Math.PI*2);ctx.fill();}
 // 먼 산 두 겹(관악산·국사봉 느낌의 실루엣)
 const ridge=(b,layer)=>layer?.045+.03*Math.sin(b*3.1+1)+.02*Math.sin(b*7.3)+.035*Math.max(0,Math.cos(b)):.03+.018*Math.sin(b*5.2+2)+.012*Math.sin(b*11.7);
 for(const [layer,color] of [[1,'#7b5b8f'],[0,'#56708a']]){
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(-big,horizon+2);
  for(let a=-1.3;a<=1.3;a+=.05){const b=cam.yaw+a,x=Math.tan(a)*cam.f;ctx.lineTo(x,horizon-ridge(b,layer)*cam.f);}
  ctx.lineTo(big,horizon+2);ctx.closePath();ctx.fill();
 }
 // 남산 타워(북쪽 멀리)
 const tA=R.wrap(-.28-cam.yaw);
 if(Math.abs(tA)<1.2){const tx=Math.tan(tA)*cam.f,th=cam.f*.085;ctx.fillStyle='#4a5a78';ctx.fillRect(tx-1,horizon-th,2,th);ctx.fillRect(tx-2.5,horizon-th*.82,5,2);}
 // 땅(먼 곳은 노을빛 안개)
 g=ctx.createLinearGradient(0,horizon,0,horizon+cam.f*.5);
 g.addColorStop(0,'#cf9f9a');g.addColorStop(.35,'#86ab72');g.addColorStop(1,'#6fa65a');
 ctx.fillStyle=g;ctx.fillRect(-big,horizon,big*2,big*2);
 ctx.restore();
}

/* ---------- 화면 밖 링 방향 표시 ---------- */
function drawPointer(){
 const r=COURSE.rings[state.next];if(!r)return;
 const p=toCam(r.x,r.y,r.z),dist=Math.hypot(r.x-state.pos.x,r.y-state.pos.y,r.z-state.pos.z);
 const m=16;
 if(p[2]>NEAR){const s=screen(p);if(s[0]>m&&s[0]<W-m&&s[1]>m+18&&s[1]<H-m){label(`${Math.round(dist)}m`,s[0],s[1]+C.RING_R/p[2]*cam.f+7,'#ffe9a6');return;}}
 let dx=p[0],dy=-p[1];if(p[2]<0&&Math.hypot(dx,dy)<1)dy=1;
 const vx=dx*cam.cr+dy*cam.sr,vy=-dx*cam.sr+dy*cam.cr,l=Math.hypot(vx,vy)||1,ux=vx/l,uy=vy/l;
 const hx=W/2-m,hy=H/2-m,t=Math.min(Math.abs(hx/(ux||1e-6)),Math.abs(hy/(uy||1e-6)));
 const x=W/2+ux*t,y=H/2+uy*t,a=Math.atan2(uy,ux),s=Math.max(5,Math.min(W,H)*.035);
 ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle='#ffd45c';ctx.strokeStyle='#4a2450';ctx.lineWidth=1;
 ctx.beginPath();ctx.moveTo(s,0);ctx.lineTo(-s*.7,-s*.75);ctx.lineTo(-s*.35,0);ctx.lineTo(-s*.7,s*.75);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
 label(`${Math.round(dist)}m`,x-ux*s*2.2,y-uy*s*2.2,'#ffe9a6');
}
function label(text,x,y,color='#fff6dc'){
 const size=Math.max(7,Math.round(Math.min(W,H)*.045));
 ctx.font=`800 ${size}px system-ui,"Noto Sans KR",sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.lineWidth=2;ctx.strokeStyle='rgba(26,20,48,.85)';ctx.strokeText(text,x,y);ctx.fillStyle=color;ctx.fillText(text,x,y);
}

/* ---------- 한 장면 그리기 ---------- */
function render(){
 setCamera();
 drawSky();
 for(const d of DECALS)poly(d.pts.map(p=>[p[0],G,p[1]]),d.color);
 // 기체 그림자
 if(state){const gy=R.groundHeight(state.pos.x,state.pos.z),alt=state.pos.y-gy,s=Math.max(.2,1-alt/90);
  if(gy<.5)poly([[state.pos.x-4*s,G,state.pos.z-3*s],[state.pos.x+4*s,G,state.pos.z-3*s],[state.pos.x+4*s,G,state.pos.z+3*s],[state.pos.x-4*s,G,state.pos.z+3*s]],'#3f5a3a',.9);}
 const objs=[];
 const push=(x,y,z,draw)=>{const p=toCam(x,y,z);if(p[2]>-60&&p[2]<900)objs.push({d:p[2],draw});};
 for(const [x,z,w,d] of HILLS){
  const hx=x+w/2,hz=z+d/2;push(hx,0,hz,()=>poly([[x,R.groundHeight(x,z),z],[x+w,R.groundHeight(x+w,z),z],[x+w,R.groundHeight(x+w,z+d),z+d],[x,R.groundHeight(x,z+d),z+d]],((x/40+z/40)&1)?'#5f9150':'#679a56',.95+R.groundHeight(hx,hz)/300));
 }
 for(const b of [...R.BUILDINGS,...HOUSES,...WALLS]){
  const dx=Math.max(Math.abs(cam.x-b.x)-b.w/2,0),dz=Math.max(Math.abs(cam.z-b.z)-b.d/2,0);
  const nx=b.x+Math.sign(cam.x-b.x)*Math.min(b.w/2,Math.abs(cam.x-b.x)),nz=b.z+Math.sign(cam.z-b.z)*Math.min(b.d/2,Math.abs(cam.z-b.z));
  const p=toCam(nx,b.h/2,nz),centre=toCam(b.x,b.h/2,b.z);
  if(centre[2]<-Math.max(b.w,b.d)||Math.hypot(dx,dz)>950)continue;
  objs.push({d:(p[2]+centre[2])/2,draw:()=>drawBox(b,p[2])});
 }
 for(const t of TREES)push(t.x,t.h*.5,t.z,()=>drawTree(t));
 if(state){
  for(const cl of COURSE.clouds)push(cl.x,cl.y,cl.z,()=>drawCloud(cl));
  COURSE.items.forEach((it,i)=>{if(!state.items[i])push(it.x,it.y,it.z,()=>drawItem(it));});
  for(let i=state.next;i<Math.min(COURSE.rings.length,state.next+3);i++){const r=COURSE.rings[i];push(r.x,r.y,r.z,()=>drawRing(r,i===state.next?'next':'later'));}
  push(state.pos.x,state.pos.y,state.pos.z,()=>drawPlane(state));
 }
 objs.sort((a,b)=>b.d-a.d);
 for(const o of objs)o.draw();
 for(const f of flashes){const r=COURSE.rings[f.i],k=f.t/.5;strokeRing(r,C.RING_R*(1+k*.8),`rgba(${f.center?'255,224,120':'255,255,255'},${.8*(1-k)})`,.5);}
 if(state&&mode!=='title'){
  for(const l of LABELS){const p=toCam(l.x,l.y,l.z);if(p[2]>NEAR&&p[2]<300){const s=screen(p);if(s[0]>0&&s[0]<W&&s[1]>0&&s[1]<H)label(l.text,s[0],s[1],'#fff0c8');}}
  if(boostFx>.05&&!reduced)speedLines();
  if(state.phase==='play')drawPointer();
 }
}
function speedLines(){
 ctx.strokeStyle=`rgba(255,250,235,${.35*boostFx})`;ctx.lineWidth=1;
 for(let i=0;i<16;i++){
  const a=(i*2.399+Math.floor(clock*14)*.7)%(Math.PI*2),r0=Math.min(W,H)*(.36+((i*37)%10)/40),r1=r0+Math.min(W,H)*.14*boostFx;
  ctx.beginPath();ctx.moveTo(W/2+Math.cos(a)*r0,H/2+Math.sin(a)*r0*.8);ctx.lineTo(W/2+Math.cos(a)*r1,H/2+Math.sin(a)*r1*.8);ctx.stroke();
 }
}

/* ---------- 카메라 ---------- */
const MAX_LAG=.55;
function updateCamera(dt,snap){
 const s=state;
 if(snap){cam.yaw=s.yaw;}
 else{cam.yaw=R.wrap(cam.yaw+R.wrap(s.yaw-cam.yaw)*(1-Math.exp(-3.4*dt)));const lag=R.wrap(s.yaw-cam.yaw);if(Math.abs(lag)>MAX_LAG)cam.yaw=R.wrap(s.yaw-Math.sign(lag)*MAX_LAG);}
 const dist=12.5+(s.speed-C.BASE_SPEED)*.28;
 const fx=Math.sin(cam.yaw),fz=-Math.cos(cam.yaw);
 const tx=s.pos.x-fx*dist,tz=s.pos.z-fz*dist,ty=Math.max(R.groundHeight(tx,tz)+1.6,s.pos.y+3.4-Math.sin(s.pitch)*dist*.45);
 const k=snap?1:1-Math.exp(-9*dt);
 cam.x+=(tx-cam.x)*k;cam.y+=(ty-cam.y)*k;cam.z+=(tz-cam.z)*k;
 const f=R.forward(s.yaw,s.pitch),lx=s.pos.x+f.x*7,ly=s.pos.y+f.y*7+.8,lz=s.pos.z+f.z*7;
 const hd=Math.hypot(lx-cam.x,lz-cam.z);
 cam.pitch=Math.atan2(ly-cam.y,hd);
 cam.roll=reduced?0:s.roll*.32;
 const fast=Math.max(0,Math.min(1,(s.speed-C.BASE_SPEED)/(C.BOOST_SPEED-C.BASE_SPEED)));
 boostFx+=(fast-boostFx)*(snap?1:1-Math.exp(-5*dt));
 cam.f=F/(1+.2*boostFx);
}
// 시작 화면: 캠퍼스 위를 천천히 도는 카메라
function titleCamera(){
 const a=clock*.06;cam.x=Math.cos(a)*230+40;cam.z=Math.sin(a)*230-30;cam.y=95;
 cam.yaw=Math.atan2(40-cam.x,-(-30-cam.z));cam.pitch=-.3;cam.roll=0;cam.f=F;
}

/* ---------- 크기와 해상도 ---------- */
function layout(){
 const r=stage.getBoundingClientRect(),cw=Math.max(200,r.width),ch=Math.max(200,r.height);
 pixel=cw>=900?3:cw>=560?2.5:2;
 W=Math.round(cw/pixel);H=Math.round(ch/pixel);
 if(W>420){const k=420/W;W=420;H=Math.round(H*k);}
 canvas.width=W;canvas.height=H;F=Math.min(W,H)*.98+Math.max(0,W-H)*.12;cam.f=F;
 ctx.imageSmoothingEnabled=false;
}

/* ---------- 입력 ---------- */
const keys=new Set();
const KEYMAP={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',Space:'boost',ShiftLeft:'boost',ShiftRight:'boost'};
const touch={stickId:null,boostId:null,sx:0,sy:0};
function held(action){
 for(const code of keys)if(KEYMAP[code]===action)return true;
 return false;
}
function pushInput(){
 if(!state)return;
 const kTurn=(held('right')?1:0)-(held('left')?1:0),kClimb=(held('up')?1:0)-(held('down')?1:0);
 R.setInput(state,{turn:R.clamp(kTurn+touch.sx,-1,1),climb:R.clamp(kClimb+touch.sy,-1,1),boost:held('boost')||touch.boostId!==null});
}
function resetAllInput(){
 keys.clear();touch.stickId=null;touch.boostId=null;touch.sx=0;touch.sy=0;
 $('knob').style.transform='';$('stick').classList.remove('on');$('boostBtn').classList.remove('on');
 if(state)R.resetInput(state);
}
addEventListener('keydown',e=>{
 if(e.code==='KeyP'||e.code==='Escape'){if(mode==='play'){pause();e.preventDefault();}else if(mode==='paused'&&e.code==='KeyP'){resume();e.preventDefault();}return;}
 if(e.code==='KeyM'&&!e.repeat&&!(e.target instanceof HTMLInputElement)){toggleSound();return;}
 const k=KEYMAP[e.code];if(!k)return;
 if(mode==='play'){e.preventDefault();keys.add(e.code);pushInput();}
});
addEventListener('keyup',e=>{const k=KEYMAP[e.code];if(!k)return;if(mode==='play')e.preventDefault();keys.delete(e.code);pushInput();});
// A boost key still held at the finish must not press 「다시 도전」 when it is released.
let resultKeysAt=-Infinity,resultHeld=new Set();
for(const type of ['keydown','keyup'])addEventListener(type,e=>{
 if(mode!=='result'||(e.code!=='Space'&&e.code!=='Enter'))return;
 if(resultHeld.has(e.code)||performance.now()-resultKeysAt<600)e.preventDefault();
 if(type==='keyup')resultHeld.delete(e.code);
});
function showTouch(){if(!touchMode){touchMode=true;document.documentElement.classList.add('is-touch');}if(mode==='play'||mode==='paused')$('touch').hidden=false;}
addEventListener('touchstart',showTouch,{passive:true});
const zone=$('stickZone'),stickEl=$('stick'),knob=$('knob'),boostBtn=$('boostBtn');
function stickMove(e){
 const r=stickEl.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,max=r.width*.38;
 let dx=e.clientX-cx,dy=e.clientY-cy;const l=Math.hypot(dx,dy);if(l>max){dx*=max/l;dy*=max/l;}
 knob.style.transform=`translate(${dx}px,${dy}px)`;
 const dead=.12,ax=v=>Math.abs(v)<dead?0:(v-Math.sign(v)*dead)/(1-dead);
 touch.sx=ax(dx/max);touch.sy=ax(-dy/max);pushInput();
}
zone.addEventListener('pointerdown',e=>{
 if(touch.stickId!==null||mode!=='play')return;e.preventDefault();
 touch.stickId=e.pointerId;try{zone.setPointerCapture(e.pointerId);}catch{}stickEl.classList.add('on');stickMove(e);
});
window.addEventListener('pointermove',e=>{if(e.pointerId===touch.stickId)stickMove(e);});
const stickEnd=e=>{if(e.pointerId!==touch.stickId)return;touch.stickId=null;touch.sx=touch.sy=0;knob.style.transform='';stickEl.classList.remove('on');pushInput();};
for(const t of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(t,stickEnd,true);
boostBtn.addEventListener('pointerdown',e=>{
 if(touch.boostId!==null||mode!=='play')return;e.preventDefault();
 touch.boostId=e.pointerId;try{boostBtn.setPointerCapture(e.pointerId);}catch{}boostBtn.classList.add('on');pushInput();
});
const boostEnd=e=>{if(e.pointerId!==touch.boostId)return;touch.boostId=null;boostBtn.classList.remove('on');pushInput();};
for(const t of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(t,boostEnd,true);
boostBtn.addEventListener('contextmenu',e=>e.preventDefault());
stage.addEventListener('contextmenu',e=>{if(mode==='play')e.preventDefault();});
// 화면 회전·창 크기 변경·탭 전환 때 입력 초기화
let lastSize='';
function onResize(){const r=stage.getBoundingClientRect(),size=Math.round(r.width)+'x'+Math.round(r.height);if(size===lastSize)return;lastSize=size;resetAllInput();layout();}
addEventListener('resize',onResize);
addEventListener('orientationchange',()=>{resetAllInput();setTimeout(onResize,120);});
if(screen.orientation&&screen.orientation.addEventListener)screen.orientation.addEventListener('change',()=>{resetAllInput();setTimeout(onResize,120);});
addEventListener('blur',resetAllInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden){resetAllInput();if(mode==='play')pause();}});

/* ---------- 소리 ---------- */
const Sound={
 ctx:null,master:null,engine:null,music:null,musicActive:false,playlist:null,buffers:{},muted:storage.getItem('sts-muted')==='1',
 init(){
  if(this.ctx)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  try{this.ctx=new AC();}catch{return;}
  this.master=this.ctx.createGain();this.master.gain.value=this.muted?0:.8;this.master.connect(this.ctx.destination);
  this.playlist=window.SkyBgm?.create(this.ctx,this.master,{gain:.03})||null;
  for(const name of ['start','perfect','end','record'])
   fetch(`audio/${name}.mp3`).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>this.ctx.decodeAudioData(b)).then(buf=>{this.buffers[name]=buf;}).catch(()=>{});
 },
 resume(){if(this.ctx&&this.ctx.state!=='running'&&this.ctx.state!=='closed')this.ctx.resume().catch(()=>{});},
 setMuted(m){this.muted=m;storage.setItem('sts-muted',m?'1':'0');if(this.master)this.master.gain.setTargetAtTime(m?0:.8,this.ctx.currentTime,.03);},
 clip(name,vol=.5){const b=this.buffers[name];if(!b||!this.ctx)return false;const s=this.ctx.createBufferSource(),g=this.ctx.createGain();g.gain.value=vol;s.buffer=b;s.connect(g).connect(this.master);s.start();return true;},
 tone(freq,dur,{type='sine',vol=.12,to=null,at=0}={}){
  if(!this.ctx)return;const t=this.ctx.currentTime+at,o=this.ctx.createOscillator(),g=this.ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0008,t+dur);
  o.connect(g).connect(this.master);o.start(t);o.stop(t+dur+.05);
 },
 noise(dur,vol=.08){
  if(!this.ctx)return;const n=Math.floor(this.ctx.sampleRate*dur),b=this.ctx.createBuffer(1,n,this.ctx.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
  const s=this.ctx.createBufferSource(),f=this.ctx.createBiquadFilter(),g=this.ctx.createGain();f.type='lowpass';f.frequency.value=900;g.gain.value=vol;
  s.buffer=b;s.connect(f).connect(g).connect(this.master);s.start();
 },
 startEngine(){
  if(!this.ctx||this.engine)return;const c=this.ctx,o1=c.createOscillator(),o2=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain();
  o1.type='sawtooth';o2.type='square';o1.frequency.value=70;o2.frequency.value=141;f.type='lowpass';f.frequency.value=520;g.gain.value=0;
  o1.connect(f);o2.connect(f);f.connect(g).connect(this.master);o1.start();o2.start();g.gain.setTargetAtTime(.022,c.currentTime,.3);
  this.engine={o1,o2,f,g};
 },
 updateEngine(speed){if(!this.engine)return;const t=this.ctx.currentTime,hz=48+speed*1.7;this.engine.o1.frequency.setTargetAtTime(hz,t,.15);this.engine.o2.frequency.setTargetAtTime(hz*2.01,t,.15);this.engine.f.frequency.setTargetAtTime(420+speed*14,t,.2);this.playlist?.setGain(speed>20?.022:.028);this.playlist?.setEngineFrequency(hz);},
 stopEngine(){if(!this.engine)return;const e=this.engine,t=this.ctx.currentTime;e.g.gain.setTargetAtTime(0,t,.08);setTimeout(()=>{try{e.o1.stop();e.o2.stop();}catch{}},400);this.engine=null;},
 startMusic(){
  if(!this.ctx||this.musicActive)return;this.musicActive=true;
  if(this.playlist){this.playlist.start().then(tracks=>{if(this.musicActive&&!tracks.length)this.startSynthMusic();});return;}
  this.startSynthMusic();
 },
 startSynthMusic(){
  if(!this.ctx||this.music)return;
  const notes=[392,440,523,587,659,587,523,440, 392,523,659,784,659,523,587,523],bass=[131,131,175,175,147,147,196,196];
  let i=0,next=this.ctx.currentTime+.05;const beat=60/116/2;
  const tick=()=>{while(next<this.ctx.currentTime+.3){
   const t=next-this.ctx.currentTime;this.tone(notes[i%16],beat*.9,{type:'triangle',vol:.012,at:t});
   if(i%2===0)this.tone(bass[(i>>1)%8],beat*1.8,{type:'sine',vol:.015,at:t});
   i++;next+=beat;}};
  tick();this.music=setInterval(tick,90);
 },
 stopMusic(){this.musicActive=false;this.playlist?.stop();clearInterval(this.music);this.music=null;},
 stopAll(){this.stopEngine();this.stopMusic();}
};
function toggleSound(){Sound.setMuted(!Sound.muted);syncSoundButton();}
function syncSoundButton(){const b=$('sound');b.textContent=Sound.muted?'소리 꺼짐':'소리 켜짐';b.setAttribute('aria-pressed',String(!Sound.muted));}
$('sound').addEventListener('click',()=>{Sound.init();Sound.resume();toggleSound();});
syncSoundButton();

/* ---------- 화면 문구 ---------- */
let bannerTimer=0;
function banner(html,ms){const b=$('banner');b.innerHTML=html;b.hidden=false;clearTimeout(bannerTimer);if(ms)bannerTimer=setTimeout(()=>{b.hidden=true;},ms);}
function pop(text,cls=''){
 const box=$('pops');const el=document.createElement('div');el.className='pop '+cls;el.textContent=text;box.appendChild(el);
 while(box.children.length>3)box.firstChild.remove();
 setTimeout(()=>el.remove(),1150);
}
let hintTimer=0;
function hint(text,ms=5000){const h=$('hint');h.textContent=text;h.hidden=false;clearTimeout(hintTimer);hintTimer=setTimeout(()=>{h.hidden=true;},ms);}
function updateHud(){
 const s=state;
 $('time').textContent=String(Math.ceil(s.time));
 $('timeCell').classList.toggle('urgent',s.phase==='play'&&s.time<=10);
 $('score').textContent=String(s.score);
 $('combo').textContent=s.combo?'×'+s.combo:'0';
 const r=COURSE.rings[Math.min(s.next,COURSE.rings.length-1)];
 $('stageName').textContent=`${r.stage+1}/4 ${R.STAGES[r.stage]}`;
 $('rings').textContent=`${s.passed} / ${COURSE.rings.length}`;
 $('gauge').style.transform=`scaleX(${s.boost.toFixed(3)})`;
}

/* ---------- 흐름 ---------- */
function showLayer(id){for(const l of ['titleLayer','pauseLayer','resultLayer'])$(l).hidden=l!==id;}
function start(){
 Sound.init();Sound.resume();
 if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
 resetAllInput();
 state=R.createFlight();mode='play';flashes.length=0;
 showLayer(null);$('hud').hidden=false;$('touch').hidden=!touchMode;$('pause').disabled=false;
 updateCamera(0,true);updateHud();
 banner('<small>SEOGWANG TOWER</small>서광 타워, 사랑합니다!');
 Sound.startEngine();
 last=performance.now();
}
function handle(ev){
 for(const e of ev){
  if(e.type==='unlock'){banner('<small>CONTROL</small>조작 시작!',900);Sound.clip('start',.4)||Sound.tone(660,.18,{to:990});Sound.startMusic();
   hint(touchMode?'왼쪽 스틱으로 조종 · 오른쪽 버튼을 누르는 동안 부스트':'WASD·방향키로 조종 · Space 부스트 · P 일시정지');}
  else if(e.type==='stage'&&e.stage>0)banner(`<small>STAGE ${e.stage+1} / 4</small>${e.name}`,1300);
  else if(e.type==='ring'){
   flashes.push({i:e.index,t:0,center:e.center});
   pop(e.center?`정중앙! +${e.points}`:`+${e.points}`,e.center?'center':'');
   if(e.combo>1)pop(`콤보 ×${e.combo}`,'item');
   if(e.center){Sound.clip('perfect',.35)||Sound.tone(1046,.25,{vol:.1});}
   Sound.tone(784,.16,{vol:.09});Sound.tone(1175,.22,{vol:.07,at:.08});
  }
  else if(e.type==='miss'){pop(e.retry?'마지막 링을 다시 통과하세요':'링을 놓쳤어요 · 콤보 초기화','warn');Sound.tone(330,.25,{type:'triangle',vol:.07,to:250});}
  else if(e.type==='item'){pop(`${e.kind==='badge'?'서광 배지':'소프트콘'} +${e.points}`,'item');Sound.tone(1320,.09,{type:'square',vol:.04});Sound.tone(1760,.1,{type:'square',vol:.035,at:.06});}
  else if(e.type==='cloud'){pop(e.broke?'구름 속! 감속 · 콤보 끊김':'구름 속! 잠깐 감속','warn');Sound.noise(.6,.07);}
  else if(e.type==='respawn'){
   pop(e.reason==='low'?'너무 낮아요! 체크포인트로 복귀':e.reason==='building'?'건물에 닿았어요! 체크포인트로 복귀':'코스를 벗어났어요! 체크포인트로 복귀','warn');
   Sound.tone(520,.4,{vol:.08,to:200});updateCamera(0,true);
  }
  else if(e.type==='end')finish();
 }
}
function finish(){
 resultKeysAt=performance.now();resultHeld=new Set(keys);mode='result';resetAllInput();Sound.stopAll();
 const res=R.result(state);
 // 「내 최고」 와 신기록 기준은 3D(sts-best-3d-rings-v1)와 클래식(sts-best-v1)을 합친 최댓값 하나로 통일한다.
 const prevOverall=R.overallBestScore(storage);
 R.saveBest(storage,res);
 const overall=R.overallBestScore(storage),isNew=res.score>prevOverall&&res.score>0;
 $('resultHeading').textContent=res.reason==='course'?'코스 완주!':'시간 종료!';
 $('resultScore').textContent=String(res.score);$('newBest').hidden=!isNew;
 $('resultRings').textContent=`${res.passed} / ${res.total}`;$('resultCenters').textContent=String(res.centers);
 $('resultCombo').textContent=String(res.bestCombo);$('resultBest').textContent=String(overall);
 const bits=[];if(res.timeBonus)bits.push(`남은 시간 보너스 +${res.timeBonus}`);if(res.itemPts)bits.push(`아이템 +${res.itemPts}`);if(res.respawns)bits.push(`복귀 ${res.respawns}번`);if(res.clouds)bits.push(`구름 ${res.clouds}번`);
 $('resultDetail').textContent=bits.join(' · ');
 $('titleBest').textContent=String(overall);
 setTimeout(()=>{if(isNew)Sound.clip('record',.45);else Sound.clip('end',.4);},150);
 $('hud').hidden=true;$('touch').hidden=true;$('pause').disabled=true;$('banner').hidden=true;$('hint').hidden=true;
 showLayer('resultLayer');$('retry').focus({preventScroll:true});
}
function pause(){if(mode!=='play')return;mode='paused';resetAllInput();Sound.stopAll();$('pause').textContent='계속하기';showLayer('pauseLayer');$('resume').focus({preventScroll:true});}
function resume(){if(mode!=='paused')return;mode='play';resetAllInput();showLayer(null);$('pause').textContent='일시정지';Sound.resume();Sound.startEngine();if(state.phase==='play')Sound.startMusic();last=performance.now();}
function toTitle(){mode='title';state=null;resetAllInput();Sound.stopAll();$('hud').hidden=true;$('touch').hidden=true;$('banner').hidden=true;$('hint').hidden=true;$('pause').disabled=true;$('pause').textContent='일시정지';showLayer('titleLayer');}
$('start').addEventListener('click',start);
$('retry').addEventListener('click',start);
$('resume').addEventListener('click',resume);
$('quit').addEventListener('click',toTitle);
$('pause').addEventListener('click',()=>{if(mode==='play')pause();else if(mode==='paused')resume();});
$('titleBest').textContent=String(R.overallBestScore(storage));

/* ---------- 루프 ---------- */
function frame(now){
 const dt=Math.min(.05,Math.max(0,(now-last)/1000||0));last=now;clock+=dt;
 if(mode==='play'&&state){
  // 작은 단계로 나눠 판정이 빠지지 않게
  const steps=Math.max(1,Math.ceil(dt/(1/90)));
  for(let i=0;i<steps&&mode==='play';i++)handle(R.step(state,dt/steps));
  if(state){updateCamera(dt);updateHud();Sound.updateEngine(state.speed);}
 }else if(mode==='title')titleCamera();
 for(const f of flashes)f.t+=dt;while(flashes.length&&flashes[0].t>.5)flashes.shift();
 render();
 requestAnimationFrame(frame);
}
layout();lastSize='';onResize();
requestAnimationFrame(t=>{last=t;frame(t);});
// 테스트·디버그용 읽기 전용 창구
window.__skyrun={get state(){return state;},get mode(){return mode;},get size(){return {W,H,pixel};}};
})();
