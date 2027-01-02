/* 건물, 거리의 물건, 이름난 곳 */
(function(root){
'use strict';
const T=root.THREE,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const {Mesher,rgb,tint}=root.NamsanMesher;
/* ---------- 건물 ---------- */
function buildings(X){
 const {C,D,B,at,K,FH,MG,Q,inTunnel,lampAt}=X,hash=new Map(),hk=(i,j)=>i*4096+j,G=30;
 X.moved=new Set();const TINT=[['#ffffff','#f3e6dc','#e9d6c8','#f6efe6'],['#ffffff','#f4e7d2','#dfe8ea','#e9c9b4','#cfd8cf'],['#ffffff','#e3cdbb','#f1e2c6','#c9d3dc','#b9a9a0'],['#8793a0','#788b97','#8f959c'],['#ffffff','#fbf3e4','#eef1f1'],['#ffffff','#f3eee4','#eaedea','#efe3da','#dfe6ea']],ROOF=['#8a8f8c','#4f7d62','#4f7d62','#9a958a','#6f7a80','#a5695a'];
 X.taken=(x,z,r=2)=>{const i=Math.floor(x/G),j=Math.floor(z/G);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const q of hash.get(hk(i+a,j+b))||[]){const dx=x-q[0],dz=z-q[1],s=Math.sin(q[4]),c=Math.cos(q[4]),u=Math.abs(dx*s+dz*c),v=Math.abs(dx*c-dz*s);if(u<q[2]/2+r&&v<q[3]/2+r)return true;}return false;};
 const LM=X.later?[]:D.lm.map(l=>[l[1],l[2],l[0]==='숭례문'?34:l[0]==='남산타워'?52:46]);if(!X.later)for(const a of [3274,3326]){const p=at(a),o=-(p.half+MG+C.walk+17);LM.push([p.x-p.tz*o,p.z+p.tx*o,16]);} // 용산역 자리를 비운다
 const one=(b,n)=>{let [x,z,w,d,deg,floors,style,front]=b;x+=D.x0;z+=D.z0;const ry=deg*Math.PI/180;let q=C.nearest(x,z);const R=Math.hypot(w,d)/2;
  // 갈림길을 막는 건물은 길 밖으로 조금 물리고, 그래도 걸리면 뺀다
  if(C.forks.some(W=>x>W.x0&&x<W.x1&&z>W.z0&&z<W.z1)){const a=deg*Math.PI/180,s=Math.sin(a),c=Math.cos(a),deep=()=>{let m=0,w0=null;for(let i=-3;i<4;i++)for(let j=-3;j<4;j++){const u=i/6*d,v=j/6*w,X1=x+u*c+v*s,Z1=z-u*s+v*c,e=C.nearest(X1,Z1),p=at(e),lim=p.half+MG+(e.way?C.ways[e.way].walk:1)+.4-e.dist;if((e.way||C.gap(e.d,Math.sign(e.offset))<8)&&lim>m){m=lim;w0=[e,p];}}return [m,w0];};let [m,e]=deep();if(m>.05)X.moved.add(b);if(m>5)return;for(let k=0;k<3&&m>.05;k++){const sg=Math.sign(e[0].offset)||1;x-=e[1].tz*sg*m;z+=e[1].tx*sg*m;[m,e]=deep();}if(m>.3)return;q=C.nearest(x,z);if(q.way&&q.dist<q.half+MG+C.ways[q.way].walk+R+5&&q.way===2)front=1;}
  if(LM.some(l=>Math.hypot(l[0]-x,l[1]-z)<l[2]+R*.6))return;const near=D.tunnels.some(([a,e])=>Math.min(Math.abs(q.d-a),Math.abs(q.d-e))<30)&&q.dist<44+R;if(near)return;
  const r=K.seeded(n*77+5),pick=a=>a[Math.floor(r()*a.length)];
  // 사무실 띠창만 이어지지 않게 동네에 맞춰 섞는다. 노들섬과 남산 비탈의 건물은 낮고 수수하게
  if(X.later){if(style===2&&floors<9){const k=r();style=k<.42?1:k<.66?0:k<.8?5:2;}}else{const k=r();if(style===2){if(floors<9)style=k<.42?1:k<.66?0:k<.8?5:2;else if(q.d<2000)style=k<.5?4:k<.62?1:2;else style=k<.14?4:k<.24?3:2;}if(q.d>D.bridge[0]&&q.d<D.bridge[1]){if(q.dist<22+R*.5)return;floors=Math.min(floors,2);front=0;style=3;}else if(q.d>5900){floors=Math.min(floors,4);front=0;if(style===3||style===1)style=0;}}
  // 외벽 사진이 있으면 벽돌 집과 사무실 몇 채에 입힌다
  let skin=style;if(X.photo){const k=r();if(style===0&&floors>=4&&k<.45)skin=k<.28?6:8;else if(style===2&&k<.72)skin=k<.26?7:k<.48?9:6;else if(style===5&&floors>=4&&k<.3)skin=8;else if(style===1&&floors>=6&&k<.35)skin=k<.18?6:9;}
  const s=Math.sin(ry),c=Math.cos(ry),PT=(a,b,k=1)=>[x+(a*c*d+b*s*w)*.5*k,z+(-a*s*d+b*c*w)*.5*k];
  const cor=[PT(-1,1),PT(1,1),PT(1,-1),PT(-1,-1)],hs=cor.map(p=>C.height(p[0],p[1])),lo=Math.min(...hs),hi=Math.max(...hs),road=at(q),y0=front?Math.max(lo,Math.min(hi,road.h+.16)):mix(lo,hi,.35),H=floors*FH+(front?1:0);
  if(!X.later){const key=hk(Math.floor(x/G),Math.floor(z/G));if(!hash.has(key))hash.set(key,[]);hash.get(key).push([x,z,w,d,ry]);}
  if(q.dist>(q.way?150:Q.ground+20))return;
  const col=(skin>5?rgb(pick(['#ffffff','#fff4e6','#eef2f4'])):rgb(pick(TINT[style]))).map(v=>v*(.88+r()*.14)),key2='f'+skin,m=B(q,key2),pl=B(q,'plain'),lod=q.dist<70?2:q.dist<130?1:0,u0=(n%61)*128+Math.floor(r()*4)*2;
  const wallsOf=(mm,cs,ya,yb,fl,c0)=>{for(let i=0;i<4;i++){const a=cs[i],e=cs[(i+1)%4],l=Math.hypot(a[0]-e[0],a[1]-e[1]),nc=Math.max(1,Math.round(l/3.3)),k=u0+i*2;const U0=k/8,U1=(k+nc)/8;if(lod<1||fl<2){mm.wall(a[0],a[1],e[0],e[1],ya,yb,[U0,c0/8,U1,c0/8,U1,(c0+fl)/8,U0,(c0+fl)/8],col);continue;}
    // 벽은 땅에 가까울수록 어두워진다
    const t=Math.min(1.6,fl)/fl,ym=mix(ya,yb,t),vm=(c0+fl*t)/8;mm.wall(a[0],a[1],e[0],e[1],ya,ym,[U0,c0/8,U1,c0/8,U1,vm,U0,vm],col);for(let q=mm.c.length-12;q<mm.c.length-6;q++)mm.c[q]*=.58;mm.wall(a[0],a[1],e[0],e[1],ym,yb,[U0,vm,U1,vm,U1,(c0+fl)/8,U0,(c0+fl)/8],col);}};
  const pod=floors>=9&&style!==4&&style!==3&&Math.min(w,d)>17&&r()<.75,fl0=pod?3:floors,c0=Math.floor(r()*8),y1=pod?y0+3*FH+1:y0+H;
  if(hi-lo>.3||y0>lo)for(let i=0;i<4;i++){const a=cor[i],e=cor[(i+1)%4];pl.wall(a[0],a[1],e[0],e[1],lo-1.5,y0,null,tint('#8d877c',.9));}
  wallsOf(m,cor,y0,y1,fl0,c0);const rc=pick(ROOF);pl.flat(cor,y1,tint(rc,.8+r()*.3));let top=cor,yt=y1;
  if(pod){const k=.74+r()*.1;top=[PT(-1,1,k),PT(1,1,k),PT(1,-1,k),PT(-1,-1,k)];yt=y0+H;wallsOf(m,top,y1,yt,floors-3,c0+3);pl.flat(top,yt,tint(rc,.9));}
  const edge=(cs,y,h,t,cc)=>{for(let i=0;i<4;i++){const a=cs[i],e=cs[(i+1)%4],dx=e[0]-a[0],dz=e[1]-a[1],l=Math.hypot(dx,dz);pl.box(cc,(a[0]+e[0])/2,y,(a[1]+e[1])/2,l+t,h,t,Math.atan2(-dz,dx));}};
  const trim=tint(style===0?'#d9cfc2':style===3?'#c6d2d8':'#cfc9bd',.9+r()*.1);
  if(lod>0){edge(top,yt,.75,.32,trim);if(pod)edge(cor,y1,.6,.3,trim);}
  if(lod>0){const spot=(a,b)=>{const k=pod?.5:.62;return PT(a*k,b*k);};const [hx,hz]=spot(r()-.5,r()-.5);pl.box(tint('#bcb6ab',.95),hx,yt,hz,Math.min(4,d*.35),2.3,Math.min(3.4,w*.35),ry);
   if(style!==3&&r()<.6){const [tx,tz]=spot(r()*1.4-.7,r()*1.4-.7),yb=yt+.5;pl.cyl(r()<.5?'#d9b23a':'#3f78ad',tx,yb,tz,.95,1.7,8,.85);}
   if(lod>1&&floors>2)for(let i=0;i<2;i++){const [ax,az]=spot(r()*1.6-.8,r()*1.6-.8);pl.box('#d5d8d6',ax,yt+.02,az,1.3,.9,.8,ry);}
   if(floors>=18)lampAt(q,x,yt+3.4,z,'#ff3b2e',1.1);}
  // 아파트의 좁은 옆벽에는 동 번호를 쓴다
  if(X.photo&&lod>0&&style===4&&floors>=9&&skin===4){const no=Math.floor(r()*16),uv=[(no%4)/4+.002,1-((no>>2)+1)/4+.002,(no%4)/4+.248,1-((no>>2)+1)/4+.002,(no%4)/4+.248,1-(no>>2)/4-.002,(no%4)/4+.002,1-(no>>2)/4-.002];for(let i=0;i<4;i++){const a=cor[i],e=cor[(i+1)%4],l=Math.hypot(a[0]-e[0],a[1]-e[1]);if(l>Math.max(w,d)*.9&&Math.abs(w-d)>3||l<7||l>20)continue;const ux=(e[0]-a[0])/l,uz=(e[1]-a[1])/l,nx=-uz*.12,nz=ux*.12,S=l*.98,y2=yt-.3;B(q,'dong').wall(a[0]+ux*l*.01+nx,a[1]+uz*l*.01+nz,e[0]-ux*l*.01+nx,e[1]-uz*l*.01+nz,y2-S,y2,uv,col);}}
  if(!front)return;
  // 길을 보는 벽에 가게와 간판을 단다
  const rx=road.x-x,rz=road.z-z;let best=0,bd=-9;for(let i=0;i<4;i++){const a=cor[i],e=cor[(i+1)%4],dx=e[0]-a[0],dz=e[1]-a[1],l=Math.hypot(dx,dz),k=(-dz*rx+dx*rz)/l/Math.hypot(rx,rz);if(k>bd){bd=k;best=i;}}
  const a=cor[best],e=cor[(best+1)%4],dx=e[0]-a[0],dz=e[1]-a[1],l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l,nx=-uz,nz=ux,put=(t,o)=>[a[0]+ux*t+nx*o,a[1]+uz*t+nz*o],face=(mm,t0,t1,ya,yb,o,uv,cc='#ffffff')=>{const A=put(t0,o),E=put(t1,o);mm.wall(A[0],A[1],E[0],E[1],ya,yb,uv,cc);};
  // 길 쪽 벽의 입체: 아파트는 층마다 발코니 턱, 다른 건물은 층 띠와 양 끝 기둥
  if(X.photo&&q.dist<60){const lip=(t0,t1,ya,hh,o,cc)=>{const A=put(t0,o),E=put(t1,o),A0=put(t0,0),E0=put(t1,0);pl.wall(A[0],A[1],E[0],E[1],ya,ya+hh,null,cc);pl.quad([A[0],ya+hh,A[1]],[E[0],ya+hh,E[1]],[E0[0],ya+hh,E0[1]],[A0[0],ya+hh,A0[1]],[0,1,0],[0,0,1,0,1,1,0,1],tint(cc,1.05));pl.quad([A0[0],ya,A0[1]],[E0[0],ya,E0[1]],[E[0],ya,E[1]],[A[0],ya,A[1]],[0,-1,0],[0,0,1,0,1,1,0,1],tint(cc,.5));},
    fh=(y1-y0)/fl0,top2=Math.min(fl0,12),wall=col.map((v,i)=>v*X.mean[skin][i]),wc=tint(wall,1.3),tr=tint(wall,1.34);
   if(style===4){for(let f=1;f<=top2;f++)lip(.5,l-.5,y0+f*fh-.16,.3,.55,wc);for(let t=0;t<=l+.1;t+=Math.max(6.6,l/Math.max(1,Math.round(l/13.2)))){const u=Math.min(l-.35,t);const A=put(u,.62),E=put(u+.35,.62),A0=put(u,0),E0=put(u+.35,0),Y=y0+top2*fh;pl.wall(A[0],A[1],E[0],E[1],y0,Y,null,wc);pl.wall(E[0],E[1],E0[0],E0[1],y0,Y,null,tint(wc,.8));pl.wall(A0[0],A0[1],A[0],A[1],y0,Y,null,tint(wc,.8));}}
   else if(style!==3){for(let f=2;f<=Math.min(fl0,8);f+=skin>5?1:2)lip(0,l,y0+f*fh-.1,.2,.22,tr);}}
  const night=lod>1&&(X.later?X.dusk(q.d):q.d>1900||q.way===2),depth=Math.abs((a[0]+e[0])/2-x)*0+Math.hypot((a[0]+e[0])/2-x,(a[1]+e[1])/2-z);
  if(style!==4&&l>4){const n=Math.max(1,Math.round(l/6.2)),sw=l/n,sm=B(q,'shop');for(let i=0;i<n;i++){const k=Math.floor(r()*16),cx=(k%4)/4,cy=1-((k>>2)+1)/4,e1=.002;face(sm,i*sw+.06,(i+1)*sw-.06,y0,y0+3.75,.16,[cx+e1,cy+e1,cx+.25-e1,cy+e1,cx+.25-e1,cy+.25-e1,cx+e1,cy+.25-e1]);
    // 밤이면 가게 불빛이 앞길로 쏟아지고, 간판 빛이 위쪽 벽에 번진다
    if(night&&k%7!==3){const t0=i*sw-.9,t1=(i+1)*sw+.9,far=clamp(q.dist-q.half-depth+1.6,3,7.5),a=put(t0,.3),b=put(t1,.3),c2=put(t1,far),d2=put(t0,far),yn=Math.max(y0,road.h+.15)+.06,c=tint(SPILL[k],1.9);B(q,'pool').quad([d2[0],road.h+.2,d2[1]],[c2[0],road.h+.2,c2[1]],[b[0],yn,b[1]],[a[0],yn,a[1]],[0,1,0],[.04,.04,.96,.04,.96,.56,.04,.56],c);
     face(B(q,'pool'),i*sw-.4,(i+1)*sw+.4,y0+3.75,y0+6.6,.27,[.06,.5,.94,.5,.94,.98,.06,.98],tint(SIGNC[k],.7));}
    if(r()<.5){const A=put(i*sw+.3,.2),E=put((i+1)*sw-.3,.2),A2=put(i*sw+.3,1.35),E2=put((i+1)*sw-.3,1.35),cc=pick(['#c8453a','#2f6f57','#e9e0cc','#3b5d93','#d99a33']);pl.quad([A2[0],y0+2.28,A2[1]],[E2[0],y0+2.28,E2[1]],[E[0],y0+2.66,E[1]],[A[0],y0+2.66,A[1]],[nx*.3,.95,nz*.3],[0,0,1,0,1,1,0,1],cc);pl.wall(A2[0],A2[1],E2[0],E2[1],y0+2.06,y0+2.28,null,tint(cc,.85));}}
   edge(cor,y0+3.72,.22,.42,trim);
   const sg=B(q,'sign'),vert=Math.min(floors,5),tallUV=k=>{const X0=(k%8)/8,Y=1-((k>>3)+1)/4;return [X0,Y,X0+.125,Y,X0+.125,Y+.25,X0,Y+.25];},wideUV=k=>{const X0=(k%4)/4,Y=.5-((k>>2)+1)/8;return [X0,Y,X0+.25,Y,X0+.25,Y+.125,X0,Y+.125];};
   // 돌출간판: 벽에서 나온 판의 두 면
   for(const t of l>11?[.5,l-.5]:[.5])for(let j=0;j<vert-1&&j<3;j++)if(r()<.7){const k=Math.floor(r()*16),ya=y0+4.3+j*2.35,A=put(t,.25),E=put(t,1.25),uv=tallUV(k);sg.wall(A[0]-ux*.07,A[1]-uz*.07,E[0]-ux*.07,E[1]-uz*.07,ya,ya+2,uv,'#ffffff');sg.wall(E[0]+ux*.07,E[1]+uz*.07,A[0]+ux*.07,A[1]+uz*.07,ya,ya+2,uv,'#ffffff');if(night)face(B(q,'pool'),t-2.1,t+2.1,ya-1.1,ya+3.1,.26,[0,0,1,0,1,1,0,1],tint(BGS[(k*3+(k>>3))%8],.8));const M1=put(t,1.25);pl.wall(M1[0]-ux*.07,M1[1]-uz*.07,M1[0]+ux*.07,M1[1]+uz*.07,ya,ya+2,null,'#3a3d42');}
   for(let f=1;f<Math.min(floors,5);f++)for(let t=2;t<l-5;t+=6.4)if(r()<(style===1?.42:.22)){const k=Math.floor(r()*16),ya=y0+1+f*FH+.02;face(sg,t,t+4.4,ya,ya+.72,.14,wideUV(k));}}
  if(X.photo&&style===4&&q.dist<60)for(let t=.6;t<l-1;t+=2){if(Math.abs((t+1-7.6+700)%14-0)<2.6||Math.abs((t+1-7.6+700)%14-14)<2.6)continue;const [hx,hz]=put(t+1,2.1),k=.8+r()*.3;B(q,'grass').box([.42*k,.62*k,.30*k],hx,y0-.3,hz,1.98,1.15+r()*.2,.85,Math.atan2(-uz,ux),{uv:[0,0,.4,0,.4,.25,0,.25]});}
  if(style===4)for(let t=6;t<l-5;t+=14){face(pl,t,t+3.2,y0,y0+2.7,.1,null,'#39464d');face(B(q,'glow'),t+.3,t+2.9,y0+.1,y0+2.35,.13,null,[.26,.24,.18]);for(const k of [.25,.9,1.56,2.22,2.87])face(pl,t+k,t+k+.08,y0+.1,y0+2.4,.16,null,'#2b3236');face(pl,t+.25,t+2.95,y0+1.02,y0+1.1,.17,null,'#aeb6b8');const A=put(t-.4,.15),E=put(t+3.6,.15),A2=put(t-.4,1.7),E2=put(t+3.6,1.7);pl.quad([A2[0],y0+2.8,A2[1]],[E2[0],y0+2.8,E2[1]],[E[0],y0+2.9,E[1]],[A[0],y0+2.9,A[1]],[0,1,0],[0,0,1,0,1,1,0,1],trim);pl.wall(A2[0],A2[1],E2[0],E2[1],y0+2.55,y0+2.8,null,trim);}
 };
 // 미리 자리만 적어 두는 일(X.later)은 지나가며 짓는 맵에서 쓴다
 if(X.later){for(const b of D.bld){const x=b[0]+D.x0,z=b[1]+D.z0,k=hk(Math.floor(x/G),Math.floor(z/G));if(!hash.has(k))hash.set(k,[]);hash.get(k).push([x,z,b[2],b[3],b[4]*Math.PI/180]);}X.house=one;}else D.bld.forEach(one);
}

/* 가게 등과 간판의 빛깔. skins.js의 차례와 같다 */
const SPILL=['#ffab58','#ffd596','#d4ebff','#c9e0ff','#ffc4a0','#ffae60','#ffb870','#ffa050','#ffdcae','#deeeff','#ffc887','#ffb268','#ffe6ba','#ff9a4c','#e4e2ff','#ffd092'],SIGNC=['#ff5a3c','#ffc24a','#3fd08c','#6fa8ff','#ffd9c4','#ff9c4a','#ffb878','#7fd0a8','#ffd23f','#dfe8ff','#5a92e8','#ffd9a0','#b8e04a','#ff5a3c','#b8c8e0','#c8a8ff'],BGS=['#ff4a34','#3a92ff','#34c888','#ffc424','#a860f0','#ff7a90','#8a94a8','#fff2da'];
/* ---------- 거리 ---------- */
function street(X){
 const {C,Q,D,B,P,at,sweep,lampAt,rnd,K,inTunnel,onBridge,hill,wk,mouth,zone,L,MG,M,S}=X,ryOf=p=>Math.atan2(p.tx,p.tz);
 const pool=(d,x,y,z,w,h,ry,c)=>{const s=Math.sin(ry),k=Math.cos(ry),q=(a,b)=>[x+a*k+b*s,z-a*s+b*k],sl=at(d).slope*h/2;B(d,'pool').flat([q(-w/2,h/2),q(w/2,h/2),q(w/2,-h/2),q(-w/2,-h/2)],[y+sl,y+sl,y-sl,y-sl],c);};
 const pool2=(d,x,y,z,w,h,ry,c)=>{const s=Math.sin(ry),k=Math.cos(ry),q=(a,b)=>[x+a*k+b*s,z-a*s+b*k],sl=at(d).slope*h/2;B(d,'tpool').flat([q(-w/2,h/2),q(w/2,h/2),q(w/2,-h/2),q(-w/2,-h/2)],[y+sl,y+sl,y-sl,y-sl],c);};
 /* 가로등: 위로 뻗은 기둥과 길 쪽으로 나온 팔 */
 for(let d=24,i=0;d<L-10;d+=onBridge(d)?30:33,i++){if(inTunnel(d)||inTunnel(d+6)||inTunnel(d-6))continue;const both=at(d).half>9,z0=zone(d);for(const s of both?[-1,1]:[i%2?1:-1]){if(mouth(d,s,1))continue;const p=at(d),o=s*(p.half+MG+.75),[x,z,h]=P(d,o),[x2,z2]=P(d,s*(p.half+MG-2.1)),m=B(d,'plain'),hh=hill(d)?6.2:8.6,warm=hill(d)||z0==='숭례문'||z0==='은천로',c=warm?'#ffb469':'#ffd29a';
   m.cyl('#4b5358',x,h,z,.11,hh,6,.07);m.beam('#4b5358',[x,h+hh-.1,z],[x2,h+hh+.35,z2],.1);m.box('#3b4247',x2,h+hh+.26,z2,.34,.14,.95,ryOf(p)+Math.PI/2);B(d,'glow').box(c,x2,h+hh+.2,z2,.26,.06,.8,ryOf(p)+Math.PI/2);lampAt(d,x2,h+hh+.1,z2,c,1);const [px,pz]=P(d,s*(p.half*.62));pool(d,px,h+.1,pz,p.half*3,32,ryOf(p),tint(c,hill(d)?.9:1));
   // 다리와 도심의 기둥에는 깃발을 건다
   if(!hill(d)&&i%3===0&&!onBridge(d)){const [fx,fz]=P(d,s*(p.half+MG+1.3)),n=[x-fx,z-fz];void n;const a=P(d,s*(p.half+MG+.85)),b=P(d,s*(p.half+MG+1.55)),cc=['#c8452f','#2f6f8f','#d99a2b'][i%9/3|0];const pl=B(d,'plain');for(const [u,v] of [[a,b],[b,a]])pl.wall(u[0],u[1],v[0],v[1],h+4.6,h+6.6,null,cc);}}}
 /* 전봇대와 전깃줄: 학교 앞 은천로와 양녕로, 상도동 */
 const poles=[];for(let d=30;d<1640;d+=38){if(inTunnel(d)||mouth(d,1,1)){poles.push(null);continue;}const p=at(d),o=p.half+MG+2.3,[x,z,h]=P(d,o),m=B(d,'plain'),ry=ryOf(p);m.cyl('#8e8a82',x,h+.1,z,.17,10.2,7,.12);m.box('#6b6a66',x,h+9.1,z,1.9,.12,.12,ry);m.box('#6b6a66',x,h+8.2,z,1.5,.1,.1,ry);if(rnd()<.45){m.cyl('#7d8286',x+.45,h+6.9,z,.28,.95,8);}m.box('#e0b43a',x,h+1,z,.42,1.3,.42,ry);poles.push([d,o,h,p]);}
 for(let i=0;i<poles.length-1;i++){const a=poles[i],b=poles[i+1];if(!a||!b)continue;for(const [dx,y] of [[-.85,9.2],[0,9.25],[.85,9.2],[-.6,8.3],[.6,7.7]]){const A=P(a[0],a[1]+dx),E=P(b[0],b[1]+dx),n=4;let was=[A[0],A[2]+y,A[1]];for(let k=1;k<=n;k++){const t=k/n,sag=.75*4*t*(1-t),q=[mix(A[0],E[0],t),mix(A[2],E[2],t)+y-sag,mix(A[1],E[1],t)];B(a[0],'plain').beam('#1d1f22',was,q,.035);was=q;}}}
 /* 신호등과 길 안내판 */
 const light=(d,s,on)=>{const p=at(d),[x,z,h]=P(d,s*(p.half+MG+.9)),[x2,z2]=P(d,s*p.half*.34),m=B(d,'plain'),ry=ryOf(p);m.cyl('#5d666b',x,h,z,.15,6.6,7,.12);m.beam('#5d666b',[x,h+6.3,z],[x2,h+6.5,z2],.14);for(const t of [.04,.46]){const X0=mix(x2,x,t),Z0=mix(z2,z,t);m.box('#1b1e21',X0,h+5.75,Z0,1.9,.62,.3,ry);['#ff3b30','#ffb02e','#2fd675'].forEach((c,i)=>{const o=(i-1)*.58,cx=X0+Math.cos(ry)*o-p.tx*.17,cz=Z0-Math.sin(ry)*o-p.tz*.17;B(d,'glow').box(i===on?tint(c,2.2):tint(c,.1),cx,h+5.86,cz,.4,.4,.06,ry);if(i===on)lampAt(d,cx,h+6.05,cz,c,.5);});}};
 for(const c of D.cross)if(c[3]>=6&&!inTunnel(c[0])&&!hill(c[0]))for(const s of [1])light(c[0]+c[3]+4,s,2);
 [[1980,0],[2800,1],[4900,2],[5436,3],[6010,4],[1560,0]].forEach(([d0,k])=>{const d=d0>1648&&d0<2120?1610:d0,p=at(d),h=p.h,m=B(d,'plain'),ry=ryOf(p),[a,b]=P(d,p.half+MG+.9),[e,f]=P(d,-(p.half+MG+.9));if(d0===1980)return;for(const [x,z] of [[a,b],[e,f]])m.cyl('#6c757a',x,h,z,.2,7.6,8);m.beam('#6c757a',[a,h+7.3,b],[e,h+7.3,f],.26);m.beam('#6c757a',[a,h+6.1,b],[e,h+6.1,f],.2);
  const w=p.half*1.5,ux=Math.cos(ry),uz=-Math.sin(ry),bw=6.4,bx=p.x-p.tx*.25,bz=p.z-p.tz*.25,y=h+5.55,V=1-(k+1)*170/1024,uv=[0,V+.006,1,V+.006,1,V+.164,0,V+.164];void w;const A=[bx+ux*bw/2*-1,bz+uz*bw/2*-1],E=[bx+ux*bw/2,bz+uz*bw/2];
  // 달려오는 쪽에서 글자가 바로 보이게 방향을 맞춘다
  const n=[-(E[1]-A[1]),E[0]-A[0]],toward=n[0]*-p.tx+n[1]*-p.tz>0,[p0,p1]=toward?[A,E]:[E,A];B(d,'board').wall(p0[0],p0[1],p1[0],p1[1],y,y+1.9*.96,uv,'#ffffff');m.wall(p1[0]+p.tx*.1,p1[1]+p.tz*.1,p0[0]+p.tx*.1,p0[1]+p.tz*.1,y,y+1.85,null,'#8c9498');});
 X.ads=[];
 /* 버스 정류장, 벤치, 화분 */
 for(let d=150,i=0;d<5300;d+=230,i++){const s=i%2?1:-1;if(inTunnel(d)||inTunnel(d+20)||inTunnel(d-20)||onBridge(d)||mouth(d,s,6))continue;const p=at(d),[x,z,h]=P(d,s*(p.half+MG+3.6)),ry=ryOf(p),m=B(d,'plain'),y=h+.17,off=(a,b)=>[x+p.tx*a-p.tz*b,z+p.tz*a+p.tx*b];for(const a of [-2.6,2.6]){const [u,v]=off(a,0);m.box('#3d474d',u,y,v,.14,2.5,.14,ry);}m.box('#3d474d',x,y+2.5,z,1.9,.14,6,ry);{const [u,v]=off(0,s*.75);m.box('#9fc0cc',u,y+.35,v,.06,1.95,5.4,ry);}{const [u,v]=off(0,s*.45);m.box('#8a6a48',u,y+.42,v,.42,.08,3.2,ry);}B(d,'glow').box('#f2f7ff',x,y+2.43,z,.5,.05,4.6,ry);lampAt(d,x,y+2.3,z,'#dfeaff',.5);{const [u,v]=off(3.3,.1);m.box('#2b3237',u,y,v,1.62,2.5,.2,ry);X.ads.push([d,u,y+.3,v,1.4,2.1,ry]);}{const [u,v]=off(-3.5,0);m.cyl('#2d5fa8',u,y,v,.06,2.9,6);m.box('#2d5fa8',u,y+2.3,v,.08,.72,.72,ry);}}
 for(let d=70;d<5400;d+=21){const s=rnd()<.5?1:-1;if(inTunnel(d)||onBridge(d)||mouth(d,s,2)||X.edge(d,s)===1)continue;const p=at(d),[x,z,h]=P(d,s*(p.half+MG+.6+rnd()*.3)),m=B(d,'plain'),ry=ryOf(p),t=rnd();if(t<.4){m.box('#7c7468',x,h+.17,z,.7,.5,1.9,ry);m.box('#5f7d3f',x,h+.66,z,.6,.3,1.75,ry);m.box(['#d9587a','#e9b93a','#e77a3a'][d%3],x,h+.92,z,.46,.12,1.5,ry);}else if(t<.55)m.box('#3f6e58',x,h+.17,z,.5,1.25,.9,ry);else if(t<.68)m.cyl('#c8372d',x,h+.17,z,.16,.75,8,.13);}
 /* 굴 안쪽 */
 const dark=new T.Color();void dark;
 for(const [a,b] of D.tunnels){const arch=p=>{const R=p.half+MG+.95,o=[[R,.5],[R,2.7],[R,4.4]];for(let i=1;i<8;i++){const t=i/8*Math.PI;o.push([Math.cos(t)*R,4.4+Math.sin(t)*3.5]);}o.push([-R,4.4],[-R,2.7],[-R,.5]);return o;};
  // 양녕로 터널은 주황 등, 상도터널은 흰 등에 푸른 띠
  const amber=a<1000,WALL=amber?'#d9a765':'#c9cdc4',VAULT=amber?'#8f6838':'#747d80',STRIPE=amber?'#c9602c':'#2f79b5',vAt=i=>i/12;
  sweep('tube',a,b,4,arch,(d,i)=>{const e=Math.abs(i-5.5),n=(d-a)/8,side=.5+.5*Math.cos((n-Math.floor(n)-.5)*Math.PI),k=e>3.9?1:e>2.5?.92:e>1.5?1.06:.8,v=(.62+.10*side)*(Math.min(d-a,b-d)<16?1.25:1);return tint(e>3.9?WALL:VAULT,v*k*(e>3.9?.94:1));},{uv:(d,e,i)=>[d/8,vAt(i),d/8,vAt(i+1),e/8,vAt(i+1),e/8,vAt(i)]});
  for(const s of [-1,1]){const f=p=>{const R=p.half+MG+.92,o=[[R,1.55],[R,2]];return s>0?o:o.map(([x,y])=>[-x,y]).reverse();};sweep('tube',a,b,4,f,tint(STRIPE,.9),{uv:()=>[.06,.5,.06,.5,.06,.5,.06,.5]});}
  for(const s of [-1,1]){const f=p=>{const R=p.half+MG,o=[[R,0],[R,.5],[R+1,.5]];return s>0?o:o.map(([x,y])=>[-x,y]).reverse();};sweep('tube',a,b,4,f,(d,i)=>((d/8|0)%2)?tint('#d99f2f',.6):tint('#4a443c',.6),{uv:()=>[.06,.5,.06,.5,.06,.5,.06,.5]});}
  for(let d=a+6;d<b;d+=8)for(const s of [-1,1]){const p=at(d),[x,z,h]=P(d,s*p.half*.55),ry=ryOf(p),R=p.half+MG+.95,y=h+4.4+Math.sqrt(1-(p.half*.55/R)**2)*3.5-.18;B(d,'glow').box(amber?[2.6,1.75,.85]:[2.2,2.35,2.5],x,y,z,.42,.1,5.2,ry);B(d,'plain').box('#2c2a28',x,y+.1,z,.62,.1,5.5,ry);if(s>0){const r=C.at(d),A=P(d,0);pool2(d,A[0],A[2]+.1,A[1],r.half*3.4,15,ry,tint(amber?'#ffb45e':'#dfe9ff',amber?1:.8));}}
  for(let d=a+22,i=0;d<b-10;d+=32,i++)for(const s of [-1,1]){const p=at(d+(s>0?16:0)),q=d+(s>0?16:0),ry=ryOf(p),[x,z,h]=P(q,s*(p.half+MG+.86)),g=B(q,'glow'),m=B(q,'plain');if((i+(s>0))%2){m.box('#1c5a3c',x,h+3.05,z,.16,.62,1.9,ry);g.box([.12,.85,.42],x-Math.cos(ry)*s*.02,h+3.1,z+Math.sin(ry)*s*.02,.16,.5,1.76,ry);const [u,v]=P(q,s*(p.half+MG+.74));g.box([1.5,1.6,1.5],u,h+3.22,v,.04,.26,.5,ry);g.box([1.5,1.6,1.5],u+p.tx*.62,h+3.3,v+p.tz*.62,.04,.1,.5,ry);}else{m.box('#b3281f',x,h+.5,z,.3,1.3,1.1,ry);g.box([1.3,.12,.08],x,h+1.95,z,.3,.22,.22,ry);}}
  for(let d=a+40;d<b-20;d+=70){const p=at(d),m=B(d,'plain');for(const s of [-1,1]){const [x,z,h]=P(d,s*1.7);m.add(new T.CylinderGeometry(.62,.62,3.4,12,1,false),'#a9adad',new T.Matrix4().compose(new T.Vector3(x,h+6.7,z),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(p.tx,0,p.tz)),new T.Vector3(1,1,1)));}}
  const name=a<1000?'양녕로 터널':'상도터널';
  for(const [d,dir] of [[a,-1],[b,1]]){const dd=clamp(d+dir*.3,0,L),p=at(dd),m=B(dd,'plain'),mc=B(dd,'conc'),W=36,top=12.6,half=arch(p),px=(o,y)=>[p.x-p.tz*o,p.h+y,p.z+p.tx*o],nm=[p.tx*dir,0,p.tz*dir],R=half[0][0],face=(o0,y0,o1,y1,c)=>{let q=[px(o0,y0),px(o1,y0),px(o1,y1),px(o0,y1)];if(dir>0)q=[q[1],q[0],q[3],q[2]];mc.quad(...q,nm,[0,0,1,0,1,1,0,1],c);};
   // 앞에서 볼 때 오른쪽(o>0)이 오른쪽이 되도록. dir<0이면 달려오는 차가 본다
   for(const s of [-1,1])for(let k=0;k<6;k++){const o0=s*(R+k*(W-R)/6),o1=s*(R+(k+1)*(W-R)/6);for(let j=0;j<6;j++){const c=tint('#a39a8b',.84+rnd()*.24);face(Math.min(o0,o1),j*top/6-.3*(j===0),Math.max(o0,o1),(j+1)*top/6,c);}}
   for(let i=2;i<half.length-3;i++){const A=half[i],E=half[i+1],c=tint('#b4ab9c',.9+rnd()*.2);let q=[px(E[0],E[1]),px(A[0],A[1]),px(A[0],top),px(E[0],top)];if(dir>0)q=[q[1],q[0],q[3],q[2]];mc.quad(...q,nm,[0,0,1,0,1,1,0,1],c);}
   {const ry=ryOf(p);m.box('#cfc8ba',p.x+p.tx*dir*.4,p.h+top,p.z+p.tz*dir*.4,W*2,.7,1.5,ry);for(let i=2;i<half.length-3;i++){const A=px(...half[i]),E=px(...half[i+1]);m.beam('#d8d1c2',[A[0]+p.tx*dir*.25,A[1],A[2]+p.tz*dir*.25],[E[0]+p.tx*dir*.25,E[1],E[2]+p.tz*dir*.25],.5,.7);}
    const t=K.sign(name,{w:512,h:112,bg:'#22473a',fg:'#fff',size:72}),sg=new T.Mesh(new T.PlaneGeometry(9.6,2.1),new T.MeshLambertMaterial({map:t,emissive:'#fff',emissiveMap:t,emissiveIntensity:.25}));sg.position.set(p.x+p.tx*dir*.55,p.h+9.9,p.z+p.tz*dir*.55);sg.rotation.y=dir<0?ry+Math.PI:ry;X.chunks[Math.min(X.chunks.length-1,Math.floor(dd/X.CH))].g.add(sg);}
   // 어귀 양옆의 옹벽과 바닥
   const d0=clamp(d+(dir<0?-26:0),0,L),d1=clamp(d0+26,0,L),hh=q=>{const t=Math.abs(q.d-d)/26;return 11.6-8.8*smooth(t);};
   for(const s of [-1,1]){const f=q=>{const o=q.half+MG+(inTunnel(q.d)?5:wk(q.d))+.35,y=hh(q),l=[[o,0],[o,y],[o+.7,y]];return s>0?l:l.map(([x,v])=>[-x,v]).reverse();};sweep('conc',d0,d1,4,f,()=>tint('#d8d2c6',.9+rnd()*.14),{uv:(d,e,i)=>i?[0,0,1,0,1,.2,0,.2]:[0,0,0,2.6,1,2.6,1,0]});
    const g=q=>{const a0=q.half+MG+(inTunnel(q.d)?0:wk(q.d)),l=[[a0,.1],[a0+30,.1]];return s>0?l:l.map(([x,v])=>[-x,v]).reverse();};sweep('plain',d0,d1,8,g,'#7d776c');}}}
 /* 한강대교 */
 {const [b0,b1]=D.bridge;for(const s of [-1,1]){const f=q=>{const o=q.half+MG+3.1,l=[[o,.17],[o+.25,.17],[o+.25,-1.7],[o-1.6,-2.5]];return s>0?l:l.map(([x,v])=>[-x,v]).reverse();};sweep('plain',b0-4,b1+4,8,f,(d,i)=>tint(i===(s>0?1:1)?'#9fb0ba':'#7d8d97',.95));
   sweep('fence',b0-4,b1+4,4,q=>s>0?[[q.half+MG+2.95,.15],[q.half+MG+2.95,1.5]]:[[-(q.half+MG+2.95),1.5],[-(q.half+MG+2.95),.15]],'#ffffff',{uv:(d,e)=>{const v0=.504,v1=.746,u=x=>x/4;return s>0?[u(d),v0,u(d),v1,u(e),v1,u(e),v0]:[u(d),v1,u(d),v0,u(e),v0,u(e),v1];}});
   for(let d=b0+6;d<b1;d+=7.5){const [x,z,h]=P(d,s*(at(d).half+MG+2.7));lampAt(d,x,h+.5,z,'#ffb56b',.5);B(d,'glow').box('#ffb56b',x,h+.3,z,.18,.12,.3,ryOf(at(d)));}}
  const ST='#a6b8c2',SPAN=43,A0=b0+10;for(let i=0;i<6;i++){const a=A0+i*SPAN,b=a+SPAN,n=10;for(const s of [-1,1]){const o=d=>s*(at(d).half+MG+.55),pt=(d,y)=>{const [x,z,h]=P(d,o(d));return [x,h+y,z];},Y=t=>.4+8.6*4*t*(1-t);let was=pt(a,Y(0));for(let k=1;k<=n;k++){const t=k/n,d=a+SPAN*t,q=pt(d,Y(t));B(d-1,'plain').beam(tint(ST,1),was,q,.55,.8);if(k<n){if(k%2===0)B(d,'plain').beam(tint(ST,.9),pt(d,.2),q,.2);else lampAt(d,q[0],q[1]+.5,q[2],'#bfd8ff',.7);}was=q;}}
   for(const t of [.3,.5,.7]){const d=a+SPAN*t,p=at(d),y=.4+8.6*4*t*(1-t),A=P(d,p.half+MG+.55),E=P(d,-(p.half+MG+.55));B(d,'plain').beam(tint(ST,.95),[A[0],A[2]+y,A[1]],[E[0],E[2]+y,E[1]],.34,.5);}}
  for(let d=A0;d<b1;d+=SPAN){const p=at(d),h=C.wild(p.x,p.z),land=C.kindAt(p.x,p.z)!==2;B(d,'plain').box('#a39c90',p.x,-6,p.z,2*(p.half+MG+2.4),p.h-2.4+6,2.8,ryOf(p));if(!land)B(d,'plain').box('#8b857b',p.x,-6,p.z,2*(p.half+MG+4),8.4,5,ryOf(p));void h;}}
}
/* ---------- 이름난 곳 ---------- */
// 네 귀가 들린 기와지붕
function hanok(m,x,y,z,ry,w,d,h,over,c){const s=Math.sin(ry),k=Math.cos(ry),at=(a,b,yy)=>[x+a*k+b*s,y+yy,z-a*s+b*k],W=w/2+over,Dp=d/2+over,n=8,edge=(t,e)=>{const u=Math.abs(t*2-1);return .55*u*u*u*e;},ridge=w*.34;
 for(const side of [0,1,2,3]){const long=side%2===0,A=long?W:Dp,dpt=long?Dp:W,sg=side<2?1:-1;for(let i=0;i<n;i++){const t0=i/n,t1=(i+1)/n,pt=(t,r)=>{const e=(t*2-1)*A,rr=long?(t*2-1)*ridge:0,o=long?[mix(e,rr,r),sg*mix(dpt,0,r)]:[sg*mix(dpt,ridge,r),mix(e,0,r)];return at(o[0],o[1],r<1?mix(edge(t,1),h,Math.pow(r,1.35)):h);};for(const [r0,r1,cc] of [[0,.45,.95],[.45,1,1.1]]){let q=[pt(t0,r0),pt(t1,r0),pt(t1,r1),pt(t0,r1)];const u=[q[1][0]-q[0][0],q[1][1]-q[0][1],q[1][2]-q[0][2]],v=[q[2][0]-q[0][0],q[2][1]-q[0][1],q[2][2]-q[0][2]];let nm=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(nm[1]<0){q=[q[1],q[0],q[3],q[2]];nm=nm.map(a=>-a);}const l=Math.hypot(...nm)||1;m.quad(...q,nm.map(a=>a/l),[0,0,1,0,1,1,0,1],tint(c,cc*(i%2?1:.9)));}
   // 처마 밑
   const a=pt(t0,0),b=pt(t1,0),e=at(long?0:sg*d*.3,long?sg*d*.3:0,-.5);void e;const ia=at(long?(t0*2-1)*w/2:sg*w/2,long?sg*d/2:(t0*2-1)*d/2,-.25),ib=at(long?(t1*2-1)*w/2:sg*w/2,long?sg*d/2:(t1*2-1)*d/2,-.25);let q=[a,ia,ib,b];const u=[ia[0]-a[0],0,ia[2]-a[2]],v=[ib[0]-a[0],0,ib[2]-a[2]];if(u[2]*v[0]-u[0]*v[2]>0)q=[b,ib,ia,a];m.quad(...q,[0,-.5,0],[0,0,1,0,1,1,0,1],i%2?'#3f7a5e':'#a8433a');}}
 {const a=at(-ridge,0,h),b=at(ridge,0,h);m.beam('#4a4f54',[a[0],a[1]+.15,a[2]],[b[0],b[1]+.15,b[2]],.5,.6);}}
function landmarks(X){
 const flood=(m,i,k)=>{for(;i<m.c.length;i+=3)for(let j=0;j<3;j++)m.c[i+j]*=k[j];};
 const {scene,C,D,Q,sky,B,P,at,lampAt,rnd,K,L,MG,chunks,CH,sweep}=X,ryOf=p=>Math.atan2(p.tx,p.tz),lm=n=>D.lm.find(l=>l[0]===n);
 const local=(x,z,ry)=>{const s=Math.sin(ry),c=Math.cos(ry);return (a,b)=>[x+a*c+b*s,z-a*s+b*c];};
 /* 출발 문과 학교 */
 {const d=C.start+2,p=at(d),m=B(d,'plain'),ry=ryOf(p),h=p.h;for(const s of [-1,1]){const [x,z]=P(d,s*(p.half+MG+.7));m.box('#3c5570',x,h,z,1,7.4,1,ry);}const [a,b]=P(d,p.half+MG+.7),[e,f]=P(d,-(p.half+MG+.7));m.beam('#3c5570',[a,h+6.5,b],[e,h+6.5,f],1,1.7);const t=K.sign('서울투어레이싱',{w:1024,h:128,bg:'#3c5570',fg:'#ffe08a',size:96}),s=new T.Mesh(new T.PlaneGeometry(13,1.62),new T.MeshLambertMaterial({map:t,emissive:'#fff',emissiveMap:t,emissiveIntensity:.35}));s.position.set(p.x-p.tx*.56,h+6.5,p.z-p.tz*.56);s.rotation.y=ry+Math.PI;chunks[0].g.add(s);
  for(let o=-p.half;o<p.half;o+=.8)for(let k=0;k<2;k++)sweepBox(B(d,'mark'),P,d+k*.8,o,(Math.round((o+p.half)/.8)+k)%2?'#c2c3be':'#5d5f63');
  const q=at(70),[x,z]=P(70,-(q.half+MG+30)),sry=ryOf(q)+Math.PI/2,gy=C.height(x,z),L2=local(x,z,sry),M0=B(70,'f4'),pl=B(70,'plain');if(!X.taken(x,z,16)){const box=(w,hh,dd,fl)=>{const cs=[L2(-w/2,dd/2),L2(w/2,dd/2),L2(w/2,-dd/2),L2(-w/2,-dd/2)];for(let i=0;i<4;i++){const A=cs[i],E=cs[(i+1)%4],n=Math.round(Math.hypot(A[0]-E[0],A[1]-E[1])/3.3);M0.wall(A[0],A[1],E[0],E[1],gy,gy+hh,[0,0,n/8,0,n/8,fl/8,0,fl/8],'#fff3df');}pl.flat(cs,gy+hh,'#8f948f');};box(54,15,14,5);const [fx,fz]=L2(0,9);pl.box('#c9683f',fx,gy,fz,9,17,5,sry);}}
 /* 옛 서울역: 붉은 벽돌 두 층과 초록 둥근 지붕 */
 {const l=lm('서울역 옛 역사'),p=at(l[3]),x=l[1],z=l[2],ry=ryOf(p)-Math.PI/2*Math.sign(l[4])*-1,LL=local(x,z,ry),y=p.h+.1,m=B(l[3],'plain'),from=m.c.length,br='#9c4a38',st='#d9cdb6',bx=(c,a,b,yy,w,h,d)=>{const [u,v]=LL(a,b);m.box(c,u,y+yy,v,w,h,d,ry);},g=B(l[3],'glow');
  // 앞면(b>0)이 길을 본다
  bx('#b7ad9c',0,0,-14,66,14.6,21);for(const s of [-1,1]){bx(br,s*20,0,.6,20,10.2,15);bx(st,s*20,0,10.8,20.8,.7,15.8);bx('#5f6b66',s*20,0,11.5,18,1.4,12.6);bx(st,s*20,0,5.4,20.3,.5,15.3);bx(br,s*31,0,.6,4.5,11.6,16.4);bx(st,s*31,0,12.2,5.2,.6,17);}
  bx(br,0,1.4,.6,20,13,18);bx(st,0,1.4,13.6,21,.9,19);bx(br,0,1.4,14.5,13,3.4,13);bx(st,0,1.4,17.9,13.8,.6,13.8);bx(st,0,1.4,6.1,20.4,.5,18.4);
  for(const s of [-1,1])for(const e of [-1,1]){const [u,v]=LL(s*5.9,1.4+e*5.9);m.cyl('#a9b6ac',u,y+18.5,v,1.1,1.6,10);m.add(new T.SphereGeometry(1.15,10,6,0,6.3,0,1.6),'#5f8f7c',new T.Matrix4().makeTranslation(u,y+20.1,v));}
  {const [u,v]=LL(0,1.4);m.cyl(st,u,y+18.5,v,5.2,2.2,20);m.add(new T.SphereGeometry(5.3,24,12,0,6.3,0,1.62),'#4f8472',new T.Matrix4().compose(new T.Vector3(u,y+20.7,v),new T.Quaternion(),new T.Vector3(1,1.02,1)));m.cyl('#c9b27a',u,y+26,v,.28,3,6,.05);}
  // 창과 큰 반달창, 시계
  const win=(a,b,yy,w,h)=>{const [u,v]=LL(a,b);m.box(st,u,y+yy-.15,v,w+.5,h+.4,.18,ry);g.box([.75,.52,.26],u,y+yy,v,w,h,.3,ry);};
  for(const s of [-1,1]){for(let i=0;i<5;i++)for(const yy of [1.8,6.6])win(s*(12.6+i*3.5),7.55,yy,1.5,2.9);win(s*31,8.25,1.8,1.6,2.9);win(s*31,8.25,6.8,1.6,3);}
  for(const a of [-6,0,6])win(a,10.45,.9,3.2,4.4);{const [u,v]=LL(0,10.5);const mt=new T.Matrix4().compose(new T.Vector3(u,y+7,v),new T.Quaternion().setFromEuler(new T.Euler(0,ry,0)),new T.Vector3(1,1,1));m.add(new T.CircleGeometry(5.5,24,0,Math.PI),st,mt);mt.setPosition(u+Math.sin(ry)*.08,y+7.2,v+Math.cos(ry)*.08);g.add(new T.CircleGeometry(4.9,24,0,Math.PI),[.7,.46,.22],mt);for(const a of [-3,0,3]){const [e,f]=LL(a,10.66);m.box(st,e,y+7,f,.25,a?3.6:5,.1,ry);}}
  {const [u,v]=LL(0,8.05);m.add(new T.CylinderGeometry(1.25,1.25,.3,20),'#f2ead6',new T.Matrix4().compose(new T.Vector3(u,y+16.2,v),new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,-ry,'YXZ')),new T.Vector3(1,1,1)));}
  bx('#8f8778',0,24,-13.7,70,13.75,28);for(let i=0;i<9;i++){const [u,v]=LL(-32+i*8,13);lampAt(l[3],u,y+1.2,v,'#ffbf78',.6);}flood(m,from,[2.3,1.85,1.35]);}
 /* 숭례문: 돌 축대 위 두 겹 기와지붕 */
 {const l=lm('숭례문'),p=at(l[3]),x=l[1],z=l[2],ry=ryOf(p),y=C.height(x,z)+.1,m=B(l[3],'plain'),from=m.c.length,LL=local(x,z,ry);for(let j=0;j<5;j++){const k=1-j*.016;for(let i=0;i<9;i++){const w=27*k/9,a=-13.5*k+(i+.5)*w;if(j<3&&Math.abs(a)<2.4)continue;const [u,v]=LL(a,0);m.box(tint('#b3a894',.82+rnd()*.3),u,y+j*1.35,v,w-.04,1.34,9.4*k,ry);}}
  {const [u,v]=LL(0,0);m.box('#141210',u,y,v,4.4,4,8.6,ry);m.box('#8d8372',u,y+4,v,5,.4,9.3,ry);}
  const y1=y+6.75;for(let i=0;i<14;i++)for(const s of [-1,1]){const [u,v]=LL(-12.6+i*1.94,s*4.45);m.box('#a79c88',u,y1,v,1.5,.8,.35,ry);}
  const hall=(yy,w,d,h)=>{const [cu,cv]=LL(0,0);m.box('#5f2a22',cu,yy,cv,w-.5,h,d-.5,ry);for(const s of [-1,1]){for(let i=0;i<=5;i++){const [u,v]=LL(-w/2+i*w/5,s*d/2);m.cyl('#8f2f26',u,yy,v,.27,h,8);}for(const e of [-1,1]){const [u,v]=LL(s*w/2,e*0);m.box('#2f6b56',u,yy+h-.7,v,.3,.7,d,ry);}const [u,v]=LL(0,s*d/2);m.box('#2f6b56',u,yy+h-.75,v,w,.75,.34,ry);m.box('#c9a24a',u,yy+h-.95,v,w,.16,.38,ry);B(l[3],'glow').box([.5,.3,.12],u,yy+.4,v,w*.86,h-1.5,.1,ry);}};
  hall(y1+.1,19.5,6.6,3.3);{const [u,v]=LL(0,0);hanok(m,u,y1+3.5,v,ry,19.5,6.6,2.3,2.6,'#565d63');hall(y1+5.2,14.5,4.6,2.5);hanok(m,u,y1+7.9,v,ry,14.5,4.6,3.1,2.5,'#5b6268');}
  flood(m,from,[2.7,2.1,1.45]);for(let i=0;i<8;i++){const a=i/8*6.28,[u,v]=LL(Math.cos(a)*17,Math.sin(a)*9);lampAt(l[3],u,y+.6,v,'#ffb866',1.1);B(l[3],'glow').box('#ffb866',u,y+.2,v,.4,.3,.4);}{const [u,v]=LL(0,0);const pm=B(l[3],'pool');const q=(a,b)=>LL(a,b);void u;void v;pm.flat([q(-24,16),q(24,16),q(24,-16),q(-24,-16)],y+.15,tint('#ffb866',.9));}}
 /* 한양도성: 소월로 산 쪽을 따라 오르는 성벽 */
 {const a=5640,b=6036,s=-1;const o0=q=>q.half+MG+10.3,YS=[4.2,2.7,1.2,-.3];for(let i=0;i<48;i++)rnd();// 들쭉날쭉한 돌을 쌓은 벽. 아래는 이끼로 어둡고, 자리마다 빛바랜 정도가 다르다
  sweep('stone',a,b,3,q=>YS.map(v=>[-o0(q)-v*.05,v]),(d,i)=>{const k=(.86+K.noise(d*.045,i*2.3,997,8)*.42)*[1.12,1,.8][i];return [k*1.04,k*.98,k*.86*(i===2?.94:1)];},{uv:(d,e,i)=>[d/6.4,YS[i]/4.5,d/6.4,YS[i+1]/4.5,e/6.4,YS[i+1]/4.5,e/6.4,YS[i]/4.5]});
  for(let d=a+4.4;d<b;d+=8.8)sweep('pool',Math.max(a,d-2.7),Math.min(b,d+2.7),2.7,q=>[[-o0(q)-.03,3.9],[-o0(q)+.1,.05]],tint('#ffb060',.9),{uv:(u,e)=>{const t=x=>clamp((x-d+2.7)/5.4,0,1);return [t(u),1,t(u),.4,t(e),.4,t(e),1];}});sweep('plain',a,b,4,q=>{const o=q.half+MG+10.3;return [[-o-2.2,4.2],[-o,4.2]];},'#9c9280');for(let d=a;d<b;d+=2.2){const p=at(d),[x,z,h]=P(d,s*(p.half+MG+10.8));B(d,'plain').box(tint('#b8ad94',.85+rnd()*.25),x,h+4.2,z,.6,.95,1.6,ryOf(p));if(Math.round(d/2.2)%4===0){const [u,v]=P(d,s*(p.half+MG+9.7));B(d,'glow').box('#ffc27a',u,h+.3,v,.3,.15,.3);lampAt(d,u,h+.8,v,'#ffb968',.75);}}}
 /* 남산타워. 멀리서도 보이도록 따로 그린다 */
 X.open=(x,z)=>D.lm.some(l=>Math.hypot(l[1]-x,l[2]-z)<(l[0]==='숭례문'?38:l[0]==='남산타워'?30:46));
 const tower=new T.Group(),far=[];{const l=lm('남산타워'),y=C.height(l[1],l[2])-.5,m=new Mesher(),g=new Mesher();tower.position.set(l[1],y,l[2]);tower.scale.setScalar(1.3);
  /* 몸통은 아래에서 비춘 빛이 위로 갈수록 옅어진다. 둥근 면마다 밝기를 달리해 밋밋하지 않게 한다 */
  const ring=(y0,y1,r0,r1,seg,cc,n=1)=>{const k0=rgb(cc);for(let j=0;j<n;j++){const a0=mix(y0,y1,j/n),a1=mix(y0,y1,(j+1)/n),q0=mix(r0,r1,j/n),q1=mix(r0,r1,(j+1)/n);for(let i=0;i<seg;i++){const t0=i/seg*6.28319,t1=(i+1)/seg*6.28319,pt=(t,r,y)=>[Math.sin(t)*r,y,Math.cos(t)*r],tm=(t0+t1)/2,low=clamp(1-(a0-4)/46,0,1),under=clamp((a0-34)/16,0,1)*(a0<52?1:0),k=(.62+low*.95+under*.6)*(i%2?1.06:.9);m.quad(pt(t0,q0,a0),pt(t1,q0,a0),pt(t1,q1,a1),pt(t0,q1,a1),[Math.sin(tm),0,Math.cos(tm)],[0,0,1,0,1,1,0,1],k0.map(v=>v*k));}}};
  for(let j=0;j<9;j++)for(let i=0;i<40;i++){const a=(i+(j%2)*.5)/40*6.28319,b=a+6.28319/40,r0=19-j*.1,y0=-18+j*2.04,f=(t,y)=>[Math.sin(t)*r0,y,Math.cos(t)*r0];m.quad(f(a,y0),f(b,y0),f(b,y0+2.04),f(a,y0+2.04),[Math.sin((a+b)/2),0,Math.cos((a+b)/2)],[0,0,1,0,1,1,0,1],tint('#7d7161',(.6+rnd()*.36)*(.6+j*.07)));}m.cyl('#b9b3a8',0,.4,0,18,.5,28);
  // 광장 건물: 유리 두 층과 기둥, 난간, 등
  m.cyl('#2b3a44',0,.9,0,12.4,7.4,28);m.cyl('#e6e1d4',0,4.3,0,13.3,.55,28);m.cyl('#e6e1d4',0,8.3,0,14.2,.7,28);m.cyl('#a49d90',0,8.9,0,13.9,.12,28);for(let i=0;i<28;i++){const a=i/28*6.28319,s=Math.sin(a),c=Math.cos(a);m.box('#efeade',s*12.8,.9,c*12.8,.42,7.4,.42,a);const b=(i+.5)/28*6.28319;for(const [yy,hh] of [[1.2,2.7],[5.1,2.8]]){const k=.55+((i*7+yy*3|0)%5)*.1;g.box([1.05*k,.78*k,.44*k],Math.sin(b)*12.42,yy,Math.cos(b)*12.42,2.15,hh,.1,b);}m.box('#c9ced0',s*13.8,9,c*13.8,.1,1.1,.1,a);g.box([1.3,.95,.5],s*17.2,.9,c*17.2,.3,.5,.3,a);}m.cyl('#dfe3e4',0,10,0,13.9,.12,28);
  ring(8.9,52,4.1,3.2,24,'#dfe2e6',9);
  // 몸통을 타고 오르는 여덟 줄의 빛: 푸른빛에서 보랏빛으로
  for(let i=0;i<8;i++){const a=i/8*6.28319,s=Math.sin(a),c=Math.cos(a);for(let j=0;j<10;j++){const t=j/9,r=mix(4.05,3.25,t)+.06,y=9.6+j*4.2;g.box([mix(.12,.95,t*t)*1.25,mix(.75,.30,t)*1.25,1.35],s*r,y,c*r,.34,3.6,.12,a);}}
  const pod=(yy,r,h)=>{ring(yy,yy+h*.34,r*.5,r,28,'#c9ced2');for(let i=0;i<28;i++){const a=(i+.5)/28*6.28319;m.box('#f0f2f1',Math.sin(a)*r,yy+h*.32,Math.cos(a)*r,.16,h*.34,.3,a);const k=.7+((i*5)%7)*.07;g.box([1.1*k,.86*k,.5*k],Math.sin(a)*(r-.12),yy+h*.37,Math.cos(a)*(r-.12),r*.212,h*.24,.14,a);}m.cyl('#f2f3f1',0,yy+h*.64,0,r*1.05,h*.08,28);g.cyl([.25,.8,1.35],0,yy+h*.335,0,r*1.03,h*.03,28);g.cyl([.25,.8,1.35],0,yy+h*.72,0,r*1.02,h*.03,28);ring(yy+h*.72,yy+h,r*1.0,r*.7,28,'#d3d8da');m.cyl('#aeb5b8',0,yy+h,0,r*.7,.1,28);};
  pod(51,9,8);pod(59.8,7.6,6.6);ring(66.4,74,3,2.5,16,'#cdd2d4');m.cyl('#e8e6e0',0,73,0,4.2,1.1,18);m.cyl('#8f989c',0,74.1,0,3.9,.9,18,3.1);for(let i=0;i<8;i++){const a=i/8*6.28;m.box('#dfe3e4',Math.sin(a)*3.4,75,Math.cos(a)*3.4,.9,1.1,.5,a);}
  for(let i=0;i<8;i++)m.cyl(i%2?'#f4f2ea':'#d8402c',0,75+i*6,0,1.35-i*.13,6,8,1.22-i*.13);for(let i=0;i<7;i++){m.cyl('#cfd4d6',0,77+i*6,0,1.9-i*.15,.16,10);if(i%2===0)g.box([1.9,.35,.2],0,77.3+i*6,0,2.9-i*.24,.28,.28,.4);}m.cyl('#d8402c',0,123,0,.22,9,6,.06);
  g.box([2.4,.3,.2],0,131.6,0,.9,.9,.9);
  flood(m,0,[1.35,1.45,1.75]);const a=new T.Mesh(m.geometry(),X.M.plain.clone()),b=new T.Mesh(g.geometry(),X.M.glow);a.castShadow=true;tower.add(a,b);scene.add(tower);far.push(a);tower.userData.body=a;
  const pts=[[0,132.5,0,'#ff4a3a',2],[0,70,0,'#7fe0ff',2.4]],pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(pts.flatMap(q=>q.slice(0,3)),3));pg.setAttribute('color',new T.Float32BufferAttribute(pts.flatMap(q=>tint(q[3],q[4]*.5)),3));}
 /* 결승: 남산 꼭대기의 문 */
 {const d=C.finish,p=at(d),m=B(d,'plain'),ry=ryOf(p),h=p.h;for(const s of [-1,1]){const [x,z]=P(d,s*(p.half+MG+.7));m.box('#f2ead6',x,h,z,1.1,8.4,1.1,ry);for(let i=0;i<5;i++)m.box(i%2?'#c8402f':'#f2ead6',x,h+.5+i*1.5,z,1.16,.75,1.16,ry);}const [a,b]=P(d,p.half+MG+.7),[e,f]=P(d,-(p.half+MG+.7));m.beam('#16202a',[a,h+7.6,b],[e,h+7.6,f],1.1,2);const t=K.sign('남산 도착',{w:1024,h:150,bg:'#16202a',fg:'#ffcf5a',size:112}),s=new T.Mesh(new T.PlaneGeometry(13,1.9),new T.MeshLambertMaterial({map:t,emissive:'#fff',emissiveMap:t,emissiveIntensity:.7}));s.position.set(p.x-p.tx*.62,h+7.6,p.z-p.tz*.62);s.rotation.y=ry+Math.PI;chunks[Math.min(chunks.length-1,Math.floor(d/CH))].g.add(s);
  for(let o=-p.half;o<p.half;o+=.8)for(let k=0;k<3;k++)sweepBox(B(d,'mark'),P,d+k*.8,o,(Math.round((o+p.half)/.8)+k)%2?'#c2c3be':'#5d5f63');for(let i=0;i<12;i++){const q=P(d,-p.half-2+i*(2*p.half+4)/11);lampAt(d,q[0],h+8.9,q[1],i%2?'#ffd27a':'#ff8a5a',.9);}}
 const U=sky.U,{wat,sea}=waters(X);{const p=at(2480);sea.position.set(p.x,C.water,p.z);scene.add(sea);}
 X.clear=(x,z,R)=>D.lm.some(l=>Math.hypot(l[1]-x,l[2]-z)<(l[0]==='숭례문'?34:l[0]==='남산타워'?52:46)+R*.6);
 /* 먼 남산타워. 안개 너머에서도 알아보게, 조명을 받은 몸통과 빛 띠를 함께 그린다 */
 {const V=glow=>new T.ShaderMaterial({uniforms:{fogc:wat.uniforms.fogc,night:U.night,lampK:{value:0}},vertexColors:true,
   vertexShader:`varying vec3 vC,vN;varying float vD;void main(){vC=color;vN=mat3(modelMatrix)*normal;vec4 q=modelMatrix*vec4(position,1.);vD=length(q.xyz-cameraPosition);vec4 p=projectionMatrix*viewMatrix*q;p.z=p.w*mix(${(1-.4/Q.far+.00004).toFixed(6)},.99989,sqrt(min(vD,4500.)/4500.));gl_Position=p;}`,
   fragmentShader:`varying vec3 vC,vN;varying float vD;uniform vec3 fogc;uniform float night,lampK;void main(){float k=min(.5,1.-exp(-pow(vD/3600.,1.1)));${glow?'vec3 c=vC*(.35+lampK*.8)*(1.-k*.35);':'float l=.62+.38*dot(normalize(vN),normalize(vec3(-.6,.3,.5)));vec3 c=mix(vC*l*mix(.13,.46,smoothstep(.25,.9,night)),fogc*.7,k*mix(1.,.5,night));'}gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}),F=new T.Group();F.position.copy(tower.position);F.scale.copy(tower.scale);tower.children.forEach((o,i)=>{const t=new T.Mesh(o.geometry,V(i));t.renderOrder=6;F.add(t);});scene.add(F);X.farTower=F;}
 const beacon=new T.Sprite(new T.SpriteMaterial({color:'#9fe6ff',map:X.M.pool.map,blending:T.AdditiveBlending,transparent:true,depthTest:true,depthWrite:false,fog:false}));beacon.scale.set(60,60,1);beacon.position.set(tower.position.x,tower.position.y+80,tower.position.z);scene.add(beacon);
 return {update(dt,cam,d){wat.uniforms.fogc.value.copy(scene.fog.color);sea.visible=Math.abs(d-2480)<950;const td=Math.hypot(cam.x-tower.position.x,cam.z-tower.position.z);tower.visible=td<Q.far;{const k=Math.min(1,sky.now.lamp);for(const o of X.farTower.children)o.material.uniforms.lampK.value=k;{const q=Math.min(1,Math.max(0,(td-500)/1600));X.farTower.scale.setScalar(tower.scale.x*(1+.35*q*q*(3-2*q)));}X.farTower.visible=!tower.visible&&!(X.inTunnel(d)&&X.inTunnel(Math.min(L,d+40)));}beacon.material.opacity=sky.now.night*.5*Math.min(1,td/500);beacon.visible=sky.now.night>.1&&td>160;},tower,sea};
}
/* 물: 가까운 물 한 장과, 먼 풍경에 얹는 물 */
function waters(X){
 const {C,D,sky}=X,U=sky.U,wat=new T.ShaderMaterial({uniforms:{t:X.time,sun:U.sun,moon:U.moon,horizon:U.horizon,zenith:U.zenith,haze:U.haze,warm:U.warm,glow:U.glow,night:U.night,fogc:{value:new T.Color()},fn:{value:260},ff:{value:2600}},
  vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:`varying vec3 w;uniform float t,glow,night,fn,ff;uniform sampler2D wet;uniform vec4 box;uniform vec2 nf;${X.later?'uniform vec4 bank;uniform float lamp;':''}uniform vec3 sun,moon,horizon,zenith,haze,warm,fogc;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 v=normalize(w-cameraPosition);float D=length(w-cameraPosition);if(D<nf.x||D>nf.y||texture2D(wet,(w.xz-box.xy)*box.zw+.5*box.zw*40.).r<.02)discard;float a=1./(1.+D*${X.later?'.006':'.012'});vec2 p=w.xz;float e=.35;float h0=n(p*.16+t*.25)+.5*n(p*.42-t*.33)+.22*n(p*1.3+t*.7),hx=n((p+vec2(e,0))*.16+t*.25)+.5*n((p+vec2(e,0))*.42-t*.33)+.22*n((p+vec2(e,0))*1.3+t*.7),hz=n((p+vec2(0,e))*.16+t*.25)+.5*n((p+vec2(0,e))*.42-t*.33)+.22*n((p+vec2(0,e))*1.3+t*.7);
   vec3 N=normalize(vec3((h0-hx)*.9*a,1.,(h0-hz)*.9*a)),R=reflect(v,N);R.y=abs(R.y);float F=.04+.96*pow(1.-max(dot(-v,N),0.),5.),s=max(dot(R,sun),0.);vec3 sk=mix(horizon,zenith,pow(R.y,.5));sk=mix(sk,haze,pow(1.-R.y,7.)*.5);${X.later?`
   // 강 건너가 물에 어린다: 낮게 비치는 쪽은 둔치와 건물의 어두운 그림자, 밤에는 불빛이 길게 늘어진다
   float lay=n(p*vec2(.012,.012)+t*.02)+.5*n(p*.05-t*.05),low=1.-smoothstep(.015,.085+.06*lay,R.y+(h0-.86)*.05*a);sk=mix(sk,vec3(dot(sk,vec3(.3,.5,.2)))*vec3(.62,.90,1.18),.72*smoothstep(.10,.34,sun.y));vec2 hv=normalize(v.xz);float td=(bank.z-dot(bank.xy,cameraPosition.xz))/max(.05,dot(bank.xy,hv));vec2 hit=cameraPosition.xz+hv*td;float al=dot(hit,vec2(-bank.y,bank.x))/17.,id=floor(al),lit=step(.38,h(vec2(id,3.)))*bank.w*smoothstep(1500.,500.,td);
   float gr=dot(sk,vec3(.3,.5,.2));sk=mix(sk,vec3(gr)*vec3(1.06,.98,1.02),.22);sk=mix(sk,mix(vec3(gr),sk,.45)*vec3(.50,.49,.58),clamp(low*.8*bank.w+(lay-.72)*.30,0.,.9));float st=smoothstep(.5,.06,abs(fract(al)-.5+(h0-.86)*.5))*(.35+.65*h(vec2(floor(p.x*.22+p.y*.31+t*.6),id)));sk+=lamp*lit*st*low*mix(vec3(1.5,.85,.38),vec3(.9,1.,1.25),step(.72,h(vec2(id,9.))));`:''}sk+=warm*glow*(pow(s,8.)*.5+pow(s,60.)*1.2)+vec3(6.,4.,2.)*smoothstep(.9965,.9995,s)*step(0.,sun.y);sk+=night*vec3(.9,.95,1.1)*pow(max(dot(R,moon),0.),220.)*1.6;
   vec3 deep=mix(vec3(.05,.11,.13),vec3(.012,.02,.05),night);vec3 c=mix(deep,sk,clamp(F*1.15+.1,0.,1.));float fo=.85*smoothstep(fn,ff,D);gl_FragColor=vec4(mix(pow(clamp(c,0.,5.),vec3(2.2))*.82,fogc,fo),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
 const wet=new T.DataTexture(new Uint8Array([...D.kind].flatMap(k=>k==='2'?[255,255,255,255]:[0,0,0,255])),D.w,D.h);wet.magFilter=wet.minFilter=T.LinearFilter;wet.needsUpdate=true;
 // 가까운 강물과, 먼 풍경에 얹는 강물. 앞뒤가 NEAR에서 이어진다
 Object.assign(wat.uniforms,{wet:{value:wet},box:{value:new T.Vector4(D.x0,D.z0,1/(D.cell*D.w),1/(D.cell*D.h))},nf:{value:new T.Vector2(0,170)},bank:{value:new T.Vector4(1,0,1e6,0)},lamp:{value:0}});X.water=PUSH=>{const m=wat.clone();for(const k of ['t','sun','moon','horizon','zenith','haze','warm','glow','night','fogc','fn','ff','wet','bank','lamp'])m.uniforms[k]=wat.uniforms[k];m.uniforms.nf={value:new T.Vector2(170,9999)};m.vertexShader=`varying vec3 w;void main(){w=position;vec4 p=projectionMatrix*viewMatrix*vec4(position,1.);float d=length(w-cameraPosition);${PUSH}gl_Position=p;}`;return m;};
 const sea=new T.Mesh(new T.PlaneGeometry(2600,1100),wat);sea.rotation.x=-Math.PI/2;return {wat,sea};
}
const sweepBox=(m,P,d,o,c)=>{const a=P(d+.8,o),b=P(d+.8,o+.8),e=P(d,o+.8),f=P(d,o);m.quad([f[0],f[2]+.08,f[1]],[e[0],e[2]+.08,e[1]],[b[0],b[2]+.08,b[1]],[a[0],a[2]+.08,a[1]],[0,1,0],[0,0,1,0,1,1,0,1],c);};
root.NamsanBuild={buildings,street,landmarks,waters};
})(globalThis);
