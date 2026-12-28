/* 1코스 「등교 랠리」: 길, 지형, 건물 자리. 화면을 모르는 순수 계산. 단위 m, -z가 북쪽. */
(function(root,make){const M=make();if(typeof module==='object')module.exports=M;else root.RallyCourse=M;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const MARGIN=4,STEP=2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
// x, z, 길 반폭, 노면, 구간 이름
const ROUTE=[
 [372,268,8,'road','은천로'],[318,240,8,'road','은천로'],[272,212,8,'road','은천로'],[232,190,7.5,'road','정문'],[176,176,7.5,'road','정문'],
 [110,176,7.5,'brick','사랑관'],[40,171,7.5,'brick','사랑관'],[-36,173,7.5,'brick','사랑관'],[-94,158,7.5,'brick','사랑관'],[-118,114,7.5,'road','사랑관'],[-98,74,7.5,'road','소망관'],
 [-48,64,7.5,'road','소망관'],[24,66,7.5,'road','소망관'],[82,60,7.5,'road','소망관'],[108,24,7.5,'road','소망관'],[96,-22,8,'road','소망관'],
 [62,-62,11,'dirt','운동장'],[4,-82,12,'dirt','운동장'],[-62,-86,12,'dirt','운동장'],[-102,-126,12,'dirt','운동장'],[-64,-168,12,'dirt','운동장'],[4,-172,12,'dirt','운동장'],
 [74,-170,9,'dirt','체육관'],[150,-178,7.5,'road','체육관'],[210,-190,7.5,'road','체육관'],[238,-222,7.5,'road','체육관'],[214,-256,7.5,'road','체육관'],
 [150,-264,7.5,'brick','믿음관'],[70,-256,7.5,'brick','믿음관'],[-30,-262,7.5,'brick','믿음관'],[-104,-266,7.5,'brick','믿음관'],[-140,-304,8,'dirt','믿음관'],[-114,-344,8,'dirt','믿음관'],
 [-58,-353,7.5,'brick','급식실'],[-4,-353,8,'brick','급식실'],[62,-351,8,'brick','급식실'],[122,-347,8,'brick','급식실']];
const BUILDINGS=[
 {id:'sarang',name:'사랑관',x:-4.5,z:114,w:108,d:30,h:16},{id:'somang',name:'소망관',x:-4.5,z:18,w:104,d:24,h:18},
 {id:'gym',name:'이루어짐 체육관',x:166,z:-114,w:44,d:62,h:20},{id:'faith',name:'믿음관',x:-33,z:-308,w:62,d:26,h:16},
 {id:'dining',name:'급식실',x:-4,z:-393,w:64,d:28,h:13},{id:'guam',name:'구암관',x:-182,z:176,w:42,d:26,h:12}];
const base=(x,z)=>4*smooth((330-x)/200)+5*smooth((150-z)/110)+4*smooth((20-z)/70)+34*smooth((-185-z)/170);
const bell=(x,z,cx,cz,sx,sz,h)=>h*Math.exp(-(((x-cx)/sx)**2+((z-cz)/sz)**2));
// 학교 밖: 북쪽은 국사봉 능선, 남쪽은 은천로 쪽으로 낮아지는 비탈
function wild(x,z){
 const out=smooth((Math.max(Math.abs(x-40)-230,z-230,-z-405))/130);
 const hills=bell(x,z,-60,-640,260,150,70)+bell(x,z,300,-560,190,150,52)+bell(x,z,-420,-330,150,240,48)+bell(x,z,470,-190,110,160,22);
 return base(x,z)+hills+out*(Math.sin(x*.021+z*.013)*3+Math.cos(z*.027-x*.011)*3)-16*smooth((z-255)/210);
}
function makeCourse(){
 const cat=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
 const raw=[];
 for(let i=0;i<ROUTE.length-1;i++){const p=[ROUTE[Math.max(0,i-1)],ROUTE[i],ROUTE[i+1],ROUTE[Math.min(ROUTE.length-1,i+2)]];
  for(let k=0;k<40;k++){const t=k/40;raw.push([cat(p[0][0],p[1][0],p[2][0],p[3][0],t),cat(p[0][1],p[1][1],p[2][1],p[3][1],t),mix(p[1][2],p[2][2],smooth(t)),t<.5?p[1]:p[2]]);}}
 // 굽이가 꺾이지 않게 고르게 나눈 뒤 부드럽게 다듬는다
 const even=list=>{const out=[];let d=0,next=0;for(let i=1;i<list.length;i++){const a=list[i-1],b=list[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(next<=d+l){const t=(next-d)/l;out.push([mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t),b[3]]);next+=STEP;}d+=l;}return out;};
 let line=even(raw);for(let k=0;k<70;k++)line=line.map((p,i)=>i&&i<line.length-1?[(line[i-1][0]+2*p[0]+line[i+1][0])/4,(line[i-1][1]+2*p[1]+line[i+1][1])/4,p[2],p[3]]:p);
 const path=even(line).map((p,i)=>({x:p[0],z:p[1],d:i*STEP,half:p[2],surface:p[3][3],name:p[3][4]}));
 const n=path.length,length=(n-1)*STEP;
 path.forEach((p,i)=>{const a=path[Math.max(0,i-1)],b=path[Math.min(n-1,i+1)],l=Math.hypot(b.x-a.x,b.z-a.z);p.tx=(b.x-a.x)/l;p.tz=(b.z-a.z)/l;});
 const where=(x,z)=>path.reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<Math.hypot(b.x-x,b.z-z)?a:b).d;
 const humps=[[where(8,172),1.5,10],[where(20,-259),1.7,10]];
 path.forEach(p=>{p.h=base(p.x,p.z)+humps.reduce((s,[c,h,w])=>s+h*Math.exp(-(((p.d-c)/w)**2)),0);});
 for(let k=0;k<2;k++){const h=path.map((p,i)=>(path[Math.max(0,i-1)].h+2*p.h+path[Math.min(n-1,i+1)].h)/4);path.forEach((p,i)=>p.h=h[i]);}
 path.forEach((p,i)=>{const a=path[Math.max(0,i-1)],b=path[Math.min(n-1,i+1)];p.slope=(b.h-a.h)/(b.d-a.d);
  const u=path[Math.max(0,i-3)],v=path[Math.min(n-1,i+3)];p.curve=-(Math.atan2(u.tz*v.tx-u.tx*v.tz,u.tx*v.tx+u.tz*v.tz))/(v.d-u.d);}); // 오른쪽 굽이가 양수
 const at=q=>{const f=clamp(q/STEP,0,n-1),i=Math.min(n-2,Math.floor(f)),t=f-i,a=path[i],b=path[i+1],m=k=>mix(a[k],b[k],t),tx=m('tx'),tz=m('tz'),l=Math.hypot(tx,tz);
  return {x:m('x'),z:m('z'),h:m('h'),d:clamp(q,0,length),tx:tx/l,tz:tz/l,half:m('half'),slope:m('slope'),curve:m('curve'),surface:(t<.5?a:b).surface,name:(t<.5?a:b).name};};
 function nearest(x,z,hint){
  let lo=0,hi=n-1,stride=6;if(hint!==undefined){lo=Math.max(0,hint-14);hi=Math.min(n-1,hint+14);stride=1;}
  let best=lo,bd=Infinity;const scan=(a,b,s)=>{for(let i=a;i<=b;i+=s){const p=path[i],q=(p.x-x)**2+(p.z-z)**2;if(q<bd){bd=q;best=i;}}};
  scan(lo,hi,stride);if(stride>1)scan(Math.max(0,best-stride),Math.min(n-1,best+stride),1);
  let i=Math.min(best,n-2),t=0;const proj=k=>{const a=path[k],b=path[k+1],dx=b.x-a.x,dz=b.z-a.z;return ((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz);};
  t=proj(i);if(t<0&&i>0){i--;t=proj(i);}t=clamp(t,0,1);
  const a=path[i],b=path[i+1],cx=mix(a.x,b.x,t),cz=mix(a.z,b.z,t),tx=mix(a.tx,b.tx,t),tz=mix(a.tz,b.tz,t);
  return {i:best,d:mix(a.d,b.d,t),dist:Math.hypot(x-cx,z-cz),offset:-(x-cx)*tz+(z-cz)*tx};
 }
 const pads=BUILDINGS.map(b=>({...b,y:base(b.x,b.z)}));
 function height(x,z){
  let h=wild(x,z);
  for(const b of pads){const e=Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w/2-3),Math.max(0,Math.abs(z-b.z)-b.d/2-3));if(e<9)h=mix(b.y,h,smooth(e/9));}
  const q=nearest(x,z),p=at(q.d),e=q.dist-p.half-MARGIN;
  return e<14?mix(p.h,h,smooth(e/14)):h;
 }
 return {name:'등교 랠리',path,length,start:92,finish:where(-4,-353),buildings:pads,at,nearest,height,wild,roadHeight:q=>at(q).h};
}
return {makeCourse,MARGIN,STEP,smooth,clamp,mix};
});
