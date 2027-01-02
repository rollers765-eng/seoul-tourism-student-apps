/* AI로 빚은 모델은 칠과 유리의 경계가 삐뚤빼뚤하다. 창과 등, 바퀴 집의 윤곽을 곧은 다각형으로 다시 정하고, 걸친 면을 그 선에서 잘라 나눈다
   side: 옆에서 본 창(앞뒤, 높이), front·rear: 앞뒤에서 본 창(좌우, 높이). 모두 볼록 다각형. 나머지 유리는 차체 색이 된다 */
const K=i=>i/15.9375;
// 삼각형 묶음으로 풀기와 다시 묶기
function open(o){const P=o.POSITION,N=o.NORMAL,C=o._COL,R=o._PRT,ix=o.index,out=[];for(let t=0;t<ix.length;t+=3)out.push([0,1,2].map(j=>{const i=ix[t+j];return {p:[0,1,2].map(k=>P.a[i*P.n+k]),n:[0,1,2].map(k=>N.a[i*N.n+k]),c:C?[0,1,2].map(k=>C.a[i*C.n+k]):[.1,.1,.1],r:R?[0,1,2].map(k=>R.a[i*R.n+k]):[K(1),.1,0]};}));return out;}
function close(o,tris){const id=new Map(),v=[],ix=[];for(const t of tris)for(const q of t){const k=[...q.p.map(x=>Math.round(x*2e4)),...q.n.map(x=>Math.round(x*60)),...q.c.map(x=>Math.round(x*80)),...q.r.map(x=>Math.round(x*200))].join();let i=id.get(k);if(i===undefined){id.set(k,i=v.length);v.push(q);}ix.push(i);}
 const put=(k,f)=>{const n=o[k]?.n;if(!n)return;const a=new Float32Array(v.length*n).fill(1);v.forEach((q,i)=>f(q).forEach((x,j)=>{a[i*n+j]=x;}));o[k]={...o[k],a};};put('POSITION',q=>q.p);put('NORMAL',q=>q.n);put('_COL',q=>q.c);put('_PRT',q=>q.r);o.index=Float32Array.from(ix);return o;}
const mix=(a,b,t)=>({p:a.p.map((x,i)=>x+(b.p[i]-x)*t),n:a.n.map((x,i)=>x+(b.n[i]-x)*t),c:t<.5?a.c:b.c,r:t<.5?a.r:b.r});
// 반평면(f>=0)으로 자르기
function half(poly,f){const d=poly.map(f),a=[],b=[];for(let i=0;i<poly.length;i++){const j=(i+1)%poly.length;if(d[i]>=0)a.push(poly[i]);else b.push(poly[i]);if(d[i]>=0!==d[j]>=0&&Math.abs(d[i]-d[j])>1e-9){const m=mix(poly[i],poly[j],d[i]/(d[i]-d[j]));a.push(m);b.push(m);}}return [a.length>2?a:null,b.length>2?b:null];}
const fan=(poly,out)=>{for(let i=1;i+1<poly.length;i++)out.push([poly[0],poly[i],poly[i+1]]);};
// 볼록 다각형 안과 밖으로 나누기. uv: 점 → [가로, 세로]
function cut(tri,S,uv){let area=0;S.forEach((a,i)=>{const b=S[(i+1)%S.length];area+=a[0]*b[1]-b[0]*a[1];});const s=Math.sign(area),out=[];let inn=tri;for(let i=0;i<S.length&&inn;i++){const a=S[i],b=S[(i+1)%S.length],[x,y]=half(inn,q=>{const [u,v]=uv(q);return s*((b[0]-a[0])*(v-a[1])-(b[1]-a[1])*(u-a[0]));});if(y)fan(y,out);inn=x;}const ins=[];if(inn)fan(inn,ins);return [ins,out];}
const inside=(S,u,v)=>{let s=0;return S.every((a,i)=>{const b=S[(i+1)%S.length],c=(b[0]-a[0])*(v-a[1])-(b[1]-a[1])*(u-a[0]);if(!s)s=Math.sign(c);return c*s>=0;});};
const SIDE=q=>[q.p[2],q.p[1]],FACE=q=>[q.p[0],q.p[1]],ring=(z,y,r)=>Array.from({length:28},(_,i)=>[z+r*Math.cos(i*Math.PI/14),y+r*Math.sin(i*Math.PI/14)]),both=L=>L.flatMap(S=>[S,S.map(([x,y])=>[-x,y])]);
const face=t=>{const a=t[1].p.map((x,i)=>x-t[0].p[i]),b=t[2].p.map((x,i)=>x-t[0].p[i]),n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=Math.hypot(...n)||1;return n.map(x=>x/l);};
// 여러 윤곽에 차례로 대어 본다: 안쪽은 got(번호, 조각), 남은 것은 돌려준다
function sift(t,L,uv,got){let rest=[t];L.forEach((S,i)=>{const u=S.map(p=>p[0]),v=S.map(p=>p[1]),x0=Math.min(...u),x1=Math.max(...u),y0=Math.min(...v),y1=Math.max(...v),next=[];for(const r of rest){const q=r.map(uv);if(q.every(p=>p[0]<x0)||q.every(p=>p[0]>x1)||q.every(p=>p[1]<y0)||q.every(p=>p[1]>y1)){next.push(r);continue;}const [a,b]=cut(r,S,uv);for(const k of a)got(i,k);next.push(...b);}rest=next;});return rest;}
const dye=(t,part,c,ro=.3,me=0)=>t.map(q=>({...q,c,r:[K(part),ro,me]}));
const PAINT=t=>dye(t,0,[.7,.7,.7],.3,0),DARK=t=>dye(t,2,[.09,.09,.095],.7,0),GLASS=t=>dye(t,1,[.1,.1,.1],.1,0),RED=t=>dye(t,4,[.62,.04,.04],.2,0);
// 도드라진 마크를 둘레에 맞춰 편다: [가운데 x, y, 반지름 x, y, 앞이면 1]
function press(tris,list){for(const [cx,cy,rx,ry,s] of list){const V=new Set();for(const t of tris)for(const q of t)if(q.p[2]*s>.8&&Math.hypot((q.p[0]-cx)/rx,(q.p[1]-cy)/ry)<1.7)V.add(q);let edge=[...V].filter(q=>Math.hypot((q.p[0]-cx)/rx,(q.p[1]-cy)/ry)>1);if(edge.length<6)continue;const top=edge.map(q=>q.p[2]*s).sort((a,b)=>b-a)[edge.length>>3];edge=edge.filter(q=>q.p[2]*s>top-.12);
  // z = a + b x² + c y 로 둘레를 맞춘다
  const A=[[0,0,0],[0,0,0],[0,0,0]],B=[0,0,0];for(const q of edge){const f=[1,(q.p[0]-cx)**2,q.p[1]-cy];for(let i=0;i<3;i++){B[i]+=f[i]*q.p[2];for(let j=0;j<3;j++)A[i][j]+=f[i]*f[j];}}for(let i=0;i<3;i++){A[i][i]+=1e-9;for(let j=i+1;j<3;j++){const m=A[j][i]/A[i][i];for(let k=0;k<3;k++)A[j][k]-=m*A[i][k];B[j]-=m*B[i];}}const x=[0,0,0];for(let i=2;i>=0;i--){let v=B[i];for(let j=i+1;j<3;j++)v-=A[i][j]*x[j];x[i]=v/A[i][i];}
  const n=[0,1,2].map(k=>edge.reduce((a,q)=>a+q.n[k],0)),l=Math.hypot(...n)||1;for(const q of V)if(Math.hypot((q.p[0]-cx)/rx,(q.p[1]-cy)/ry)<=1.02&&q.p[2]*s>top-.16){q.p[2]=x[0]+x[1]*(q.p[0]-cx)**2+x[2]*(q.p[1]-cy);q.n=n.map(v=>v/l);}}}
// 창 안쪽을 막는 어두운 속: [아래 반폭, 위 반폭, 아래 높이, 위 높이, 아래 뒤, 아래 앞, 위 뒤, 위 앞]
function core(res,[w,v,y0,y1,a,b,d,e]){const A=[[-w,y0,a],[w,y0,a],[w,y0,b],[-w,y0,b]],B=[[-v,y1,d],[v,y1,d],[v,y1,e],[-v,y1,e]],q=(p,n)=>({p,n,c:[.03,.03,.035],r:[K(2),.9,0]}),quad=(a,b,c,d)=>{const t=[a,b,c].map(p=>({p})),n=face(t);res.push([q(a,n),q(b,n),q(c,n)],[q(a,n),q(c,n),q(d,n)]);};for(let i=0;i<4;i++){const j=(i+1)%4;quad(A[j],A[i],B[i],B[j]);}quad(B[0],B[3],B[2],B[1]);}
function repaint(nodes,c){const front=c.front||[],rear=c.rear||[],side=c.side||[],arch=(c.arch||[]).map(a=>ring(...a)),lampS=c.lampS||[],lampR=both(c.lampR||[]),newGlass=[],spill=[];
 // 유리: 창 안쪽만 남긴다
 if(side.length)for(const t of open(nodes.glass0)){const n=face(t),sd=Math.abs(n[0])>(c.s||.6),z=(t[0].p[2]+t[1].p[2]+t[2].p[2])/3;if(c.spare&&z<c.spare){spill.push(DARK(t));continue;}const back=n[2]<0,L=sd?side:back?rear:front,uv=sd?SIDE:FACE;const out=x=>Math.max(...x.map(q=>Math.abs(q.p[0])))>c.wide;if(out(t)){spill.push(c.mirror?DARK(t):PAINT(t));continue;}for(const r of sift(t,L,uv,(i,k)=>newGlass.push(GLASS(k))))spill.push(PAINT(r));}
 for(const key of ['body0','body1']){if(!nodes[key])continue;const res=[];for(const t0 of [...open(nodes[key]),...spill]){let t=t0;const part=Math.round(t[0].r[0]*15.9375),n=face(t),sd=Math.abs(n[0])>.45,m=[0,1,2].map(k=>(t[0].p[k]+t[1].p[k]+t[2].p[k])/3);
   if(c.fix){const q=c.fix(part,m,n,t,{PAINT,DARK,RED,GLASS,dye});if(q===null)continue;if(q)t=q;}
   let L0=null;if(part===1&&side.length){if(c.spare&&m[2]<c.spare)t=DARK(t);else if(Math.abs(m[0])>c.wide)t=c.mirror?DARK(t):PAINT(t);else{const s6=Math.abs(n[0])>(c.s||.6);L0=sift(t,s6?side:n[2]<0?rear:front,s6?SIDE:FACE,(i,k)=>res.push(k)).map(PAINT);}}
   // 창 안에 떠 있는 가는 몰딩 조각은 흰 금으로 보이므로 뺀다
   if(side.length&&!L0&&(part===0||part===2)&&m[1]>c.belt&&!(c.spare&&m[2]<c.spare)){if(Math.abs(m[0])>c.in&&Math.abs(m[0])<c.wide&&side.some(S=>inside(S,m[2],m[1]))&&Math.abs(n[0])<=(c.s||.6))continue;if((m[2]>.2&&front.some(S=>inside(S,m[0],m[1]))||m[2]<-1.5&&rear.some(S=>inside(S,m[0],m[1])))&&(Math.abs(n[0])>.6||Math.abs(n[1])>=.93))continue;}
   let L=L0||[t];const p2=Math.round(t[0].r[0]*15.9375);
   // 창 자리에 남은 칠과 몰딩은 유리로(가까운 모양에서만 옮기고, 먼 모양에서는 뺀다)
   if(!L0&&side.length&&(p2===0||p2===2)&&m[1]>c.belt){const s6=Math.abs(n[0])>(c.s||.6),w=s6?Math.abs(m[0])>c.in:true;if(w&&Math.abs(m[0])<c.wide&&Math.abs(n[1])<.93&&!(c.spare&&m[2]<c.spare))L=sift(t,s6?side:n[2]<0?rear:front,s6?SIDE:FACE,(i,k)=>{if(key==='body0')newGlass.push(GLASS(k));});}
   // 등
   if(lampS.length||lampR.length){const rearSide=m[2]<c.lampZ&&Math.abs(m[0])>.45&&m[1]>c.lampY;if(rearSide){if(p2===4&&!(m[1]<.72&&m[2]<-1.9&&c.lampY>.8))L=L.map(PAINT);const s5=lampS.length&&Math.abs(n[0])>.6,LL=s5?lampS:lampR;if(s5||!lampS.length||n[2]<-.2)L=L.flatMap(k=>sift(k,LL,s5?SIDE:FACE,(i,q)=>res.push(RED(q))));}}
   if(c.lampF&&m[2]>1&&n[2]>.1&&(p2===0||p2===2))L=L.flatMap(k=>sift(k,both(c.lampF),FACE,(i,q)=>res.push(dye(q,3,[.85,.88,.92],.1,.1))));if(c.ventR&&m[2]<-1&&n[2]<0)L=L.flatMap(k=>sift(k,both(c.ventR),FACE,(i,q)=>res.push(DARK(q))));
   if(c.grille&&m[2]>1.5&&n[2]>.2&&p2!==3)L=L.flatMap(k=>sift(k,c.grille,FACE,(i,q)=>res.push(Math.round(q[0].r[0]*15.9375)===0?dye(q,2,[.1,.1,.105],.4,.3):q)));
   // 바퀴 집과 문턱
   if(arch.length&&sd&&(p2===0||p2===2)&&Math.abs(m[0])>c.in&&m[1]<1.05&&Math.abs(m[2])<c.ends){const o=[];for(const k of L){let [hi,lo]=half(k,q=>q.p[1]-c.sill);if(lo)fan(lo.map(q=>q),{push:q=>o.push(DARK(q))});if(hi){const f=[];fan(hi,f);for(const q of f)for(const r of sift(q,arch,SIDE,(i,g)=>o.push(DARK(g))))o.push(PAINT(r));}}L=o;}
   res.push(...L);}
  if(c.press)press(res,c.press);if(c.core)core(res,c.core);if(c.extra){const f=c.extra();res.push(...open(f));}close(nodes[key],res);}
 if(side.length)close(nodes.glass0,newGlass);return nodes;}
// 통째로 까만 휠: 가운데 원 안쪽을 은빛 금속으로 오려 낸다. k는 바퀴 반지름에 대한 비율
function rim(o,k){const t=open(o);let R=0;for(const x of t)for(const q of x)R=Math.max(R,Math.hypot(q.p[1],q.p[2]));const S=[ring(0,0,R*k)],out=[];for(const x of t)out.push(...sift(x,S,SIDE,(i,g)=>out.push(dye(g,7,[.8,.8,.81],.32,.8))));return close(o,out);}
const CARS={
 santafecm:{core:[.78,.58,1.12,1.64,-1.95,.72,-1.7,.1],wide:.93,in:.6,belt:1.14,lampZ:-1.7,lampY:.9,sill:.43,ends:1.95,side:[[[.78,1.2],[.1,1.61],[-.12,1.64],[-.12,1.19]],[[-.2,1.19],[-.2,1.64],[-.95,1.63],[-1.08,1.2]],[[-1.17,1.21],[-1.06,1.62],[-1.55,1.57],[-1.83,1.33],[-1.8,1.24]]],front:[[[-.78,1.24],[-.6,1.62],[.6,1.62],[.78,1.24]]],rear:[[[-.74,1.25],[-.58,1.6],[.58,1.6],[.74,1.25]]],lampS:[[[-1.78,1.11],[-2.35,1.18],[-2.35,.98],[-2,.99]]],lampR:[[[.6,1.01],[.64,1.13],[1,1.19],[1,.99]]],arch:[[-1.4,.37,.475],[1.29,.37,.49]],
  press:[[0,.92,.13,.075,1],[0,1.19,.09,.07,-1]],grille:[[[-.37,.93],[-.3,.77],[.3,.77],[.37,.93],[.22,.96],[-.22,.96]]],fix:(p,m,n,t,T)=>{if(p===2&&m[2]>1.2&&m[1]>.82&&Math.abs(m[0])>.45)return T.dye(t,3,[.8,.84,.9],.1,.1);if(p===2&&t[0].c[2]>t[0].c[0]*1.25)return T.dye(t,2,[.1,.1,.105],.4,.3);}},
 galloper:{core:[.68,.58,1.1,1.68,-1.68,.72,-1.62,.38],wide:.8,in:.55,belt:1.12,lampZ:-1.62,lampY:.7,sill:.47,ends:1.75,spare:-1.86,side:[[[.64,1.19],[.34,1.63],[-.05,1.65],[-.05,1.19]],[[-.13,1.19],[-.13,1.65],[-.78,1.65],[-.85,1.19]],[[-.95,1.19],[-.95,1.65],[-1.62,1.63],[-1.72,1.19]]],front:[[[-.7,1.22],[-.58,1.65],[.58,1.65],[.7,1.22]]],rear:[[[-.64,1.2],[-.56,1.64],[.56,1.64],[.64,1.2]]],lampS:[[[-1.68,.76],[-1.68,1],[-1.95,1],[-1.95,.76]]],lampR:[[[.66,.76],[.66,1],[.95,1],[.95,.76]]],arch:[[-1.17,.45,.415],[1.11,.44,.445]],
  grille:[[[-.33,.985],[-.31,.84],[.31,.84],[.33,.985]]],press:[[0,.91,.1,.06,1]],fix:(p,m,n,t,T)=>{if(p===2&&n[2]<-.4&&m[2]<-1.5&&m[2]>-1.95&&m[1]>.66&&m[1]<1.15&&Math.hypot(Math.abs(m[0])-.15,m[1]-1.06)>.4)return T.PAINT(t);}},
 p356:{s:.4,core:[.52,.38,.8,1.2,-.9,.25,-.6,.02],wide:.9,in:.45,belt:.84,lampZ:-1.4,lampY:.45,sill:.235,ends:1.5,side:[[[.33,.94],[.13,1.17],[-.4,1.19],[-.42,.92]],[[-.5,.92],[-.49,1.17],[-.68,1.13],[-.84,.98],[-.83,.93]]],front:[[[-.56,.975],[-.48,1.2],[.48,1.2],[.56,.975]]],rear:[[[-.43,1.02],[-.36,1.19],[.36,1.19],[.43,1.02]]],lampR:[ring(.6,.56,.045)],lampF:[ring(.625,.695,.105)],ventR:[[[.03,.865],[.03,.91],[.22,.9],[.22,.865]]],arch:[[-1.05,.33,.375],[1.03,.33,.385]],fix:(p,m,n,t,T)=>{if((p===2||p===3)&&(m[2]>1.45||m[2]<-1.5)&&m[1]>.28){if(m[2]>0&&Math.abs(m[0])<.3&&m[1]<.46||m[1]>.62)return T.PAINT(t);return T.dye(t,2,[.88,.89,.9],.22,.85);}}},
};
module.exports={...Object.fromEntries(Object.entries(CARS).map(([k,c])=>[k,n=>repaint(n,c)])),rim,open,close,half,fan};
