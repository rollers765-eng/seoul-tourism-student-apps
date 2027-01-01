/* 새 차의 차체. 앞에서 뒤로 자른 단면을 매끈하게 이어 빛이 끊기지 않고 흐르는 곡면을 만든다. 유리와 기둥과 지붕은 높이마다 두른 고리로 짜서 차체와 한 면처럼 맞닿는다.
   숫자는 모두 서광 랠리에서 정한 것이며, 어떤 실제 차의 치수나 모양도 옮기지 않았다 */
(function(root){
'use strict';
const T=root.THREE,mix=(a,b,k)=>a+(b-a)*k,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
// [자리, 값] 점들을 지나는 매끈한 선
const curve=l=>{const a=[...l].sort((p,q)=>p[0]-q[0]),n=a.length,m=a.map((p,i)=>{const s=j=>(a[j+1][1]-a[j][1])/(a[j+1][0]-a[j][0]);if(!i)return s(0);if(i===n-1)return s(n-2);const u=s(i-1),v=s(i);return u*v<=0?0:2*u*v/(u+v);});
 return x=>{if(x<=a[0][0])return a[0][1];if(x>=a[n-1][0])return a[n-1][1];let i=0;while(x>a[i+1][0])i++;const h=a[i+1][0]-a[i][0],t=(x-a[i][0])/h,t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*a[i][1]+(t3-2*t2+t)*h*m[i]+(3*t2-2*t3)*a[i+1][1]+(t3-t2)*h*m[i+1];};};
// 단면의 점들을 둥글게 잇는다. 셋째 값이 1이면 그 점에서 모서리가 선다
const round=(P,sub)=>{const o=[];for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],p=P[i-1]&&!a[2]?P[i-1]:a,n=P[i+2]&&!b[2]?P[i+2]:b;for(let k=0;k<sub;k++){const t=k/sub,t2=t*t,t3=t2*t,f=j=>.5*(2*a[j]+(b[j]-p[j])*t+(2*p[j]-5*a[j]+4*b[j]-n[j])*t2+(3*a[j]-p[j]-3*b[j]+n[j])*t3);o.push([f(0),f(1)]);}}o.push([P[P.length-1][0],P[P.length-1][1]]);return o;};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
/* 점의 격자를 세모로. 법선은 격자의 이웃에서 구해 면 사이가 매끈하다. key가 돌려준 이름의 덩어리에 담고, 없으면 비운다 */
function weave(G,key,out,core,{wrap=false,ends=false}={}){const R=G.length,C=G[0].length,at=(i,j)=>G[clamp(i,0,R-1)][wrap?(j+C)%C:clamp(j,0,C-1)],N=G.map((r,i)=>r.map((p,j)=>{let n=null;for(const s of [1,2,3]){n=cross(sub(at(i+s,j),at(i-s,j)),sub(at(i,j+s),at(i,j-s)));if(Math.hypot(...n)>1e-7)break;}const q=core(p),l=Math.hypot(...n);if(l<1e-7){const d=sub(p,q),h=Math.hypot(...d)||1;return d.map(v=>v/h);}n=n.map(v=>v/l);return dot(n,sub(p,q))<0?n.map(v=>-v):n;}));
 if(ends)for(const [e,i] of [[0,1],[R-1,R-2]]){const a=[0,0,0];N[i].forEach(n=>{a[1]+=n[1];a[2]+=n[2];});const l=Math.hypot(...a)||1;N[e]=N[e].map(()=>a.map(v=>v/l));} // 앞뒤 끝은 한 점으로 모이므로 바로 안쪽 고리의 법선을 평균 낸다
 for(let i=0;i<R-1;i++)for(let j=0;j<(wrap?C:C-1);j++){const k=key(i,j);if(!k)continue;const J=(j+1)%C,q=[[i,j],[i,J],[i+1,J],[i+1,j]],O=out[k]||(out[k]=[[],[]]);for(const t of [[0,1,2],[0,2,3]]){let v=t.map(x=>q[x]);const p=v.map(([a,b])=>G[a][b]),n=cross(sub(p[1],p[0]),sub(p[2],p[0]));if(Math.hypot(...n)<1e-8)continue;if(dot(n,N[v[0][0]][v[0][1]])+dot(n,N[v[1][0]][v[1][1]])+dot(n,N[v[2][0]][v[2][1]])<0)v=[v[0],v[2],v[1]];for(const [a,b] of v){O[0].push(...G[a][b]);O[1].push(...N[a][b]);}}}}
function body(t,f,lite,out){
 const top=curve(f.top),side=curve(f.side),wide=curve(f.wide),y0=t.y0,step=lite?.105:.062,n=f.sq||3.2,m=f.sv||4.2,rn=f.rn||.42,rt=f.rt||.3,a=t.tail+rt,b=t.nose-rn,E=lite?7:11,St=[];
 for(let i=E;i>0;i--){const p=i/E*Math.PI/2;St.push([a,-Math.pow(Math.sin(p),2/n)]);}const K=Math.round((b-a)/step);for(let i=0;i<=K;i++)St.push([mix(a,b,i/K),0]);for(let i=1;i<=E;i++){const p=i/E*Math.PI/2;St.push([b,Math.pow(Math.sin(p),2/n)]);}
 const bell=(z,c,w)=>Math.exp(-(((z-c)/w)**2)),wheels=t.open?[]:[t.fw,t.rw],cr=f.crown??.03,R=t.r+(t.gap||.05),cy=t.r+.02;
 const G=St.map(([z0,u])=>{const e=Math.abs(u),zr=z0+u*(u>0?rn:rt),sx=e?Math.pow(Math.max(0,1-Math.pow(e,n)),1/n):1,sy=e?Math.pow(Math.max(0,1-Math.pow(e,m)),1/m):1,W=wide(zr),tp=top(zr),S=Math.min(side(zr),tp-.02),ym=mix(y0,S,.55),fe=(f.fend?.[0]||0)*bell(zr,t.fw,.42)+(f.fend?.[1]||0)*bell(zr,t.rw,.46),hp=1+(f.hip?.[0]||0)*bell(zr,t.fw,.44)+(f.hip?.[1]||0)*bell(zr,t.rw,.5),tuck=f.tuck??.05;
  const P=[[0,tp],[.34*W,tp-cr*.10],[.60*W,tp-cr*.45+fe*.35],[.80*W*mix(1,hp,.5),mix(tp-cr,S+.05,.25)+fe],[.93*W*hp,S+.030+fe*.5],[.982*W*hp,S,f.crease?1:0],[1.0*W*hp,mix(S,y0,.30)],[(1-tuck*.35)*W*mix(1,hp,.8),mix(S,y0,.62)],[(1-tuck*.75)*W*mix(1,hp,.5),y0+.085],[(1-tuck*1.2)*W,y0+.005],[.78*W,y0-.012],[0,y0-.012]];
  const pts=round(P,lite?2:3).map(([x,y])=>{const yy=ym+(y-ym)*sy,rake=(u>0?f.rake?.[0]:f.rake?.[1])||0;return [x*sx,yy,zr+rake*(yy-ym)*Math.min(1,e*1.1)];});return pts;});
 // 바퀴 자리의 테두리를 동그라미 위로 옮긴다
 const s=lite?2:3,edge=3*s;for(const r of G)r.forEach((p,j)=>{if(j<edge)return;for(const c of wheels){const dz=p[2]-c,dy=p[1]-cy,d=Math.hypot(dz,dy);if(d>1e-3&&Math.abs(d-R)<step*.62&&p[1]>y0-.005){p[2]=c+dz/d*R;p[1]=cy+dy/d*R;}}});
 const inside=p=>wheels.some(c=>Math.hypot(p[2]-c,p[1]-cy)<R+.006),under=9*s,zs=G.map(r=>r[under][2]);
 const key=(i,j)=>{const q=[G[i][j],G[i][j+1],G[i+1][j],G[i+1][j+1]];if(j>=edge&&q.every(inside))return null;if(j>=under&&wheels.some(c=>Math.abs((zs[i]+zs[i+1])/2-c)<R))return null;return j>=under-s&&q.every(p=>p[1]<y0+.045)?'under':'skin';},core=p=>[0,.55,clamp(p[2],t.tail+.7,t.nose-.7)];
 weave(G,key,out,core,{ends:true});weave(G.map(r=>r.map(p=>[-p[0],p[1],p[2]])),key,out,core,{ends:true});
 return {top,side,wide};}
function cabin(t,g,lite,out){
 const nu=lite?6:10,rows=[-.16,0,.045,.28,.52,.75,.935,1],V=rows.length,w=v=>mix(g.wb,g.wr,Math.pow(clamp(v),g.pw||1.25))+(v<0?.02:0),zf=v=>mix(g.F0,g.F1,v)+(g.cf??.03)*Math.sin(clamp(v)*Math.PI),zr=v=>mix(g.R0,g.R1,v)-(g.cr??.03)*Math.sin(clamp(v)*Math.PI),yb=curve([[g.R0,g.yb[1]],[g.F0,g.yb[0]]]),yr=curve([[g.R1,g.yr[1]],[g.F1,g.yr[0]]]),kf=g.kf||.95,kr=g.kr||.82,bf=g.bf??.15,br=g.br??.12,peak=.35;
 const Y=(z,v)=>v<0?yb(z)+v*.5:mix(yb(z),yr(clamp(z,g.R1,g.F1)),v),wx=(u,v)=>w(v)*(u<peak?1-(1-kf)*((peak-u)/peak)**2:1-(1-kr)*((u-peak)/(1-peak))**2);
 const front=v=>Array.from({length:nu+1},(_,i)=>{const u=i/nu*2-1,s=Math.sign(u)*Math.pow(Math.abs(u),.9),z=zf(v)-bf*Math.pow(Math.abs(s),2.3);return [s*wx(0,v),Y(z,v),z];});
 const back=v=>Array.from({length:nu+1},(_,i)=>{const u=i/nu*2-1,s=Math.sign(u)*Math.pow(Math.abs(u),.9),z=zr(v)+br*Math.pow(Math.abs(s),2.3);return [s*wx(1,v),Y(z,v),z];});
 // 옆면의 칸: [아래 자리, 위 자리, 이름]. 창과 창 사이의 기둥까지 한 면으로 이어진다
 const cells=[];g.side.forEach(([b0,t0,k],i)=>{const [b1,t1]=g.side[i+1]||[1,1],n=k==='glass'?(lite?3:5):2;for(let j=0;j<n;j++)cells.push([mix(b0,b1,j/n),mix(t0,t1,j/n),k]);});cells.push([1,1,'post']);
 const flank=(v,s)=>cells.map(([b,tp])=>{const u=mix(b,tp,clamp(v)),z=mix(zf(v)-bf,zr(v)+br,u);return [s*wx(u,v),Y(z,v),z];});
 const core=p=>[0,g.yb[0]+.1,clamp(p[2],g.R1,g.F1)],cap=g.cap?V-2-g.cap:V,trim=i=>i===0?'skin':i===1||i===V-2&&!g.cap||i===cap-1&&0?'trim':i>=cap?'post':null; // cap: 창 위로 차체가 이어지는 단 수(버스의 노선판 자리)
 weave(rows.map(front),(i,j)=>i===0?'skin':trim(i)||(j===0||j===nu-1?'post':'glass'),out,core);weave(rows.map(back),(i,j)=>i===0?'skin':trim(i)||(j===0||j===nu-1?'tailpost':'glass'),out,core);
 for(const s of [-1,1])weave(rows.map(v=>flank(v,s)),(i,j)=>{const k=cells[j][2];return i===0?'skin':k==='post'||k==='tailpost'?k:trim(i)||k;},out,core);
 // 지붕: 유리 위쪽 고리에서 가운데로 모이는 낮은 둥근 면
 const F=front(1),B=back(1),L=flank(1,1),l=flank(1,-1),ring=[...F,...L.slice(1,-1),...[...B].reverse(),...[...l].reverse().slice(1,-1)],zc=(g.F1+g.R1)/2-.02,dome=g.dome??.055;
 const caps=[1,.985,.93,.8,.58,.3,.001].map((k,i)=>ring.map(([x,y,z])=>[x*k,mix(y,(g.yr[0]+g.yr[1])/2,1-k)+dome*(1-k**2.2)+(i===1?.008:0),zc+(z-zc)*k]));weave(caps,()=>'roof',out,p=>[0,g.yr[0]-.9,clamp(p[2],g.R1+.3,g.F1-.3)],{wrap:true});
 return {roofY:(g.yr[0]+g.yr[1])/2+dome};}
function make(t,lite){const out={},f=t.form,b=body(t,f,lite,out),c=f.cab?cabin(t,f.cab,lite,out):{roofY:t.belt+.84},geo={};for(const k in out){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(out[k][0],3));g.setAttribute('normal',new T.Float32BufferAttribute(out[k][1],3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(out[k][0].length/3*2),2));geo[k]=g;}return {...b,...c,geo};}
root.RallyForm={make,curve};
})(globalThis);
