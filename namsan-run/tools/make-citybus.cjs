/* 서울 파란 시내버스를 처음부터 빚는다(사진은 모양과 색만 보고, 그림은 쓰지 않음): node tools/make-citybus.cjs <나올 폴더>
   몸통은 위에서 본 둘레(앞이 둥근 네모)를 높이마다 쌓고, 창과 문, 등은 그 둘레를 따라 휘어 붙인다 */
const fs=require('fs'),path=require('path'),{Form,wheel,pack,mix,DARK}=require('./make-bus.cjs'),rig=process.env.RIG||'/home/user/rig';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),sm=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
/* W 너비, z0~z1 길이, y0~H 높이, R 지붕 어깨의 둥글기, cf·cb 앞뒤 모서리의 둥글기, bf·bb 앞뒤 면의 배부름, rake 앞유리가 눕는 길이 */
class Shell extends Form{
 constructor(o){super();Object.assign(this,o);this.X=this.W/2;const N=10,out=[];// 둘레: 오른쪽 뒤에서 시작해 한 바퀴
  const F=(x,c,b)=>{const a=Math.abs(x),e=a-(this.X-c);return b*(a/this.X)**2+(e>0?c-Math.sqrt(Math.max(0,c*c-e*e)):0);};this.fz=x=>this.z1-F(x,this.cf,this.bf);this.bz=x=>this.z0+F(x,this.cb,this.bb);
  const xs=c=>{const a=[];for(let i=0;i<=N;i++)a.push(this.X-c+c*Math.sin(i/N*Math.PI/2));const m=[];for(let i=-4;i<=4;i++)m.push(i/4*(this.X-c));return [...a.map(v=>-v).reverse(),...m.slice(1,-1),...a];};
  for(const x of xs(this.cb))out.push([x,this.bz(x)]);for(const x of xs(this.cf).reverse())out.push([x,this.fz(x)]);this.ring=out;}
 /* 옆면에서 z 자리의 x: 모서리에서는 안으로 휜다 */
 sx(z){const f=z>this.fz(this.X)+0?this.fz:z<this.bz(this.X)?this.bz:null;if(!f)return this.X;let a=this.X*.5,b=this.X;for(let i=0;i<30;i++){const m=(a+b)/2;(f===this.fz?f(m)>z:f(m)<z)?a=m:b=m;}return a;}
 bend(p){const [x,y,z]=p,t=sm((z-(this.z1-1.3))/1.3),k=Math.max(0,(y-1.15)/(this.H-1.15));return [x*(1-.035*Math.max(0,y-1.2)/this.H),y,z-t*k*k*this.rake];}
 add(p,n,col,o){const l=Math.hypot(...n)||1;return this.pt(this.bend(p),n.map(v=>v/l),col,o.part??2,o.rough??.5,o.metal??0);}
 /* 몸통 */
 body(col='#ffffff',o={part:0,rough:.28},y0=this.y0,top=this.H){const R=this.R,G=this.ring,n=G.length,lv=[[y0+.03,0,0],[y0+.9,0,0],[y0+1.5,0,0],[top-R-.3,0,0]];for(let i=0;i<=7;i++){const a=i/7*Math.PI/2;lv.push([top-R+R*Math.sin(a),R*(1-Math.cos(a)),Math.sin(a)]);}
  const nr=G.map((g,i)=>{const a=G[(i+n-1)%n],b=G[(i+1)%n],d=[b[1]-a[1],-(b[0]-a[0])],l=Math.hypot(...d)||1;return [-d[0]/l*-1,d[1]/l];}),row=lv.map(([y,e,s])=>G.map((g,i)=>this.add([g[0]-nr[i][0]*e,y,g[1]-nr[i][1]*e],[nr[i][0]*Math.sqrt(1-s*s),s,nr[i][1]*Math.sqrt(1-s*s)],col,o)));
  for(let r=0;r<row.length-1;r++)for(let i=0;i<n;i++){const j=(i+1)%n,a=row[r][i],b=row[r][j],c=row[r+1][j],d=row[r+1][i];this.i.push(a,c,b,a,d,c);}
  const e=row[row.length-1],c=this.add([0,top+.03,(this.z0+this.z1)/2],[0,1,0],col,o);for(let i=0;i<n;i++)this.i.push(e[i],c,e[(i+1)%n]);}
 /* 휜 판. kind: 's' 옆(s=±1, a는 z), 'f' 앞(a는 x), 'b' 뒤. lo, hi: a에서의 아래·위 높이(함수나 수). r: 모서리 둥글기 */
 panel(kind,s,a0,a1,lo,hi,col,o={}){const off=o.off??.008,r=o.r??0,L=v=>typeof v==='function'?v:()=>v,f0=L(lo),f1=L(hi),cut=new Set([a0,a1]),step=o.step??(kind==='s'?.45:.12);for(let i=1,n=Math.ceil((a1-a0)/step);i<n;i++)cut.add(mix(a0,a1,i/n));if(r)for(let i=1;i<=6;i++){const e=r*(1-Math.cos(i/6*Math.PI/2));cut.add(a0+e);cut.add(a1-e);}
  if(kind==='s')for(const z of [this.fz(this.X),this.bz(this.X)])for(let i=-1;i<8;i++){const v=z+(z>0?1:-1)*i*this.cf/8;if(v>a0&&v<a1)cut.add(v);}
  const A=[...cut].sort((p,q)=>p-q),cols=A.map(a=>{const e=r?Math.min(a-a0,a1-a):9,d=e<r?r-Math.sqrt(Math.max(0,r*r-(r-e)**2)):0;return [a,f0(a)+d,f1(a)-d];}),P=(a,y)=>{let p,n;if(kind==='s'){const x=this.sx(a),h=.01,g=(this.sx(a+h)-this.sx(a-h))/(2*h);n=[s,0,-g];p=[s*x,y,a];}else{const f=kind==='f'?this.fz:this.bz,g=(f(a+.01)-f(a-.01))/.02,d=kind==='f'?1:-1;n=[-g*d,0,d];p=[a,y,f(a)];}const l=Math.hypot(...n);n=n.map(v=>v/l);return [p.map((v,i)=>v+n[i]*off),n];},rows=o.rows??(((f1(a0)-f0(a0))>.5)?3:1);
  const V=cols.map(([a,y0,y1])=>{const q=[];for(let i=0;i<=rows;i++){const [p,n]=P(a,mix(y0,y1,i/rows));q.push(this.add(p,o.back?n.map(v=>-v):n,col,o));}return q;}),flip=((kind==='s'&&s>0)||kind==='b')!==!!o.back;for(let i=0;i<V.length-1;i++)for(let k=0;k<rows;k++){const a=V[i][k],b=V[i+1][k],c=V[i+1][k+1],d=V[i][k+1];flip?this.i.push(a,c,b,a,d,c):this.i.push(a,b,c,a,c,d);}
  if(o.both){const m=o.inner??.05;this.panel(kind,s,a0,a1,lo,hi,o.inside??col,{...o,both:false,off:off-m,back:true});}}
 /* 테를 두른 유리. 아래에 고무 테, 위에 유리, 그 위에 미닫이 창살 */
 pane(kind,s,a0,a1,y0,y1,{r=.07,slide=false,tone='#33444f',rim=.035,up=0}={}){this.panel(kind,s,a0,a1,y0,y1,'#0d0f11',{off:.014+up,r,rough:.5});this.panel(kind,s,a0+rim,a1-rim,y0+rim,y1-rim,tone,{off:.019+up,r:Math.max(.01,r-rim*.6),part:1,rough:.06,metal:.1});
  if(slide){const h=y1-(y1-y0)*.34,m=(a0+a1)/2,c='#15191c',q={off:.026,rough:.4};this.panel(kind,s,a0+rim,a1-rim,h-.014,h+.014,c,q);this.panel(kind,s,m-.014,m+.014,y0+rim,y1-rim,c,q);this.panel(kind,s,a0+rim,a1-rim,y0+rim,y0+rim+.016,'#59636b',q);}}
 word(kind,s,t,a,y,h,col,o={}){const off=o.off??.022,font=o.font;this.text(t,(u,v,as)=>{const w=h*as*(o.k??1),b=(o.mid===false?0:-w/2)+u*w;let p;if(kind==='s'){const z=a-s*b*1,x=this.sx(z)+off;p=[s*x,y+v*h,z];}else if(kind==='f')p=[a+b,y+v*h,this.fz(a+b)+off];else p=[a-b,y+v*h,this.bz(a-b)-off];return this.bend(p);},o.px??26,col,{rough:.5,...o},font);}
 /* 굵기 있는 막대 */
 rod(a,b,w,col,o={}){const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d)||1,u=d.map(v=>v/l),t=Math.abs(u[1])>.9?[1,0,0]:[0,1,0],c=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]],e=c(u,t),el=Math.hypot(...e),E=e.map(v=>v/el*w/2),g=c(u,E.map(v=>v/(w/2))).map(v=>v*w/2),K=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([p,q])=>[a,b].map(z=>z.map((v,i)=>v+E[i]*p+g[i]*q)));for(let i=0;i<4;i++){const p=K[i],q=K[(i+1)%4];this.quad(p[0],q[0],q[1],p[1],col,o);this.quad(p[1],q[1],q[0],p[0],col,o);}}
 mirror(s,y,h,z=this.z1-.02,{out=.2,fwd=.13,from=y+h+.04}={}){const x=this.X,A=this.bend([s*(x-.06),from,z-.34]),c=[s*(x+out),y+h+.05,z+fwd];this.rod(A,c,.05,'#15181b');this.rod(this.bend([s*(x-.06),from-.16,z-.34]),[s*(x+out*.7),y+h-.02,z+fwd*.6],.03,'#15181b');const k=new Form();k.round(.25,y-.02,y+h+.06,z+fwd-.07,z+fwd+.07,.05,'#1a1d20',{part:2,rough:.35},p=>[p[0]+s*(x+out),p[1],p[2]],3);k.front(-1,()=>z+fwd-.074,s*(x+out)-.09,s*(x+out)+.09,y+.05,y+h-.03,'#7e8d99',{part:2,rough:.05,metal:.9});this.join(k);}
 /* 옆면에 그리는 선: [z, y] 점을 잇는다 */
 line(s,pts,w,col,o={}){for(let i=0;i<pts.length-1;i++){let [a,y0]=pts[i],[b,y1]=pts[i+1];const l=Math.hypot(b-a,y1-y0)||1,nz=-(y1-y0)/l*w/2,ny=(b-a)/l*w/2,ex=(b-a)/l*w*.25,ey=(y1-y0)/l*w*.25,q=(z,y)=>this.bend([s*(this.sx(z)+(o.off??.014)),y,z]);a-=ex;y0-=ey;b+=ex;y1+=ey;const k=[q(a-nz,y0-ny),q(b-nz,y1-ny),q(b+nz,y1+ny),q(a+nz,y0+ny)],u=k[1].map((v,j)=>v-k[0][j]),v2=k[3].map((v,j)=>v-k[0][j]),nx=u[1]*v2[2]-u[2]*v2[1];nx*s>0?this.quad(...k,col,o):this.quad(k[3],k[2],k[1],k[0],col,o);}}
 /* 지붕 없는 둘레 벽, 그리고 앞쪽만 덮는 지붕 */
 wall(y0,y1,col='#ffffff',o={part:0,rough:.28}){const G=this.ring,n=G.length,nr=this.norms(),lv=[y0+.03,mix(y0,y1,.33),mix(y0,y1,.66),y1],row=lv.map(y=>G.map((g,i)=>this.add([g[0],y,g[1]],[nr[i][0],0,nr[i][1]],col,o)));for(let r=0;r<3;r++)for(let i=0;i<n;i++){const j=(i+1)%n,a=row[r][i],b=row[r][j],c=row[r+1][j],d=row[r+1][i];this.i.push(a,c,b,a,d,c);}}
 norms(){const G=this.ring,n=G.length;return G.map((g,i)=>{const a=G[(i+n-1)%n],b=G[(i+1)%n],d=[b[1]-a[1],-(b[0]-a[0])],l=Math.hypot(...d)||1;return [d[0]/l,d[1]/l];});}
 canopy(y0,top,zb,R,col='#ffffff',o={part:0,rough:.28}){const nr=this.norms(),A=this.ring.map((g,i)=>[g,nr[i]]).filter(([g])=>g[1]>zb).sort((p,q)=>p[0][0]-q[0][0]);const X=this.X;A.unshift([[-X,zb],[-1,0]]);A.push([[X,zb],[1,0]]);const lv=[[y0,0,0]];for(let i=0;i<=6;i++){const a=i/6*Math.PI/2;lv.push([top-R+R*Math.sin(a),R*(1-Math.cos(a)),Math.sin(a)]);}
  const row=lv.map(([y,e,s])=>A.map(([g,n])=>this.add([g[0]-n[0]*e,y,g[1]-n[1]*e],[n[0]*Math.sqrt(1-s*s),s,n[1]*Math.sqrt(1-s*s)],col,o)));for(let r=0;r<row.length-1;r++)for(let i=0;i<A.length-1;i++){const a=row[r][i],b=row[r][i+1],c=row[r+1][i+1],d=row[r+1][i];this.i.push(a,b,c,a,c,d);}
  const e=row[row.length-1],c=this.add([0,top+.02,zb+.5],[0,1,0],col,o);for(let i=0;i<A.length-1;i++)this.i.push(c,e[i],e[i+1]);this.i.push(c,e[e.length-1],e[0]);
  const u=A.map(([g])=>this.add([g[0]*.985,y0,g[1]-.015],[0,-1,0],'#3b3f42',{rough:.9})),uc=this.add([0,y0,zb+.5],[0,-1,0],'#3b3f42',{rough:.9});for(let i=0;i<A.length-1;i++)this.i.push(uc,u[i+1],u[i]);this.i.push(uc,u[0],u[u.length-1]);
  const q=(x,y)=>this.bend([x,y,zb]);this.quad(q(X-.005,y0),q(-X+.005,y0),q(-X+R*.6,top),q(X-R*.6,top),col,o);}
 join(k){const b=this.v;for(const q of ['p','n','c','q'])for(const v of k[q])this[q].push(v);for(const i of k.i)this.i.push(i+b);this.v+=k.v;}
 arch(z,r,lip='#ffffff'){for(const s of [1,-1]){const x=this.X;this.side(s,x+.009,z-r-.12,z+r+.12,this.y0+.02,r+.03,'#050607',{rough:1});this.disc(s,x+.004,r+.02,z,r+.19,lip,{part:0,rough:.3},0,Math.PI,26);this.disc(s,x+.01,r+.02,z,r+.125,'#050607',{rough:1},-.3,Math.PI+.3,26);
   for(let i=0;i<22;i++){const a=i/22*Math.PI,b=(i+1)/22*Math.PI,q=(t,R,e)=>[s*(x+e),r+.02+Math.sin(t)*R,z+Math.cos(t)*R],n=[[a,r+.19,.004],[a,r+.15,.035],[b,r+.15,.035],[b,r+.19,.004]].map(v=>q(...v)),m=[[a,r+.15,.035],[a,r+.125,.01],[b,r+.125,.01],[b,r+.15,.035]].map(v=>q(...v));for(const w of [n,m])s>0?this.quad(w[3],w[2],w[1],w[0],'#ffffff',{part:0,rough:.3}):this.quad(...w,'#ffffff',{part:0,rough:.3});}}}
}
function done(f,zf,zr,r,k,wb,by){const dz=(zf+zr)/2;for(let i=2;i<f.p.length;i+=3)f.p[i]-=dz;const B=f.node(),Wh=wheel(r,.3);for(const n of [B,Wh])for(let i=0;i<n.POSITION.a.length;i++)n.POSITION.a[i]*=k;return {body:B,wheel:Wh,wb:(zf-zr)*k,r:r*k,track:(f.X+by)*k};}
function city(){
 const f=new Shell({W:2.42,z0:-4.55,z1:4.55,y0:.34,H:2.98,R:.27,cf:.3,cb:.2,bf:.11,bb:.05,rake:.2}),r=.48,zf=2.52,zr=-2.72,z1=f.z1,z0=f.z0,INK='#23282c',SEAM='#173a66';
 f.body();
 // 창 띠: 짙은 회색 바탕이 옆을 길게 두르고, 그 안에 창이 들어앉는다
 const y0=1.42,y1=2.68,w0=1.47,w1=2.42;f.panel('s',1,z0+.1,z1-.5,y0,y1,INK,{r:.1,rough:.3});f.panel('s',-1,-1.9,z0+.1>-1.9?-1.8:-1.8,y0,y1,INK);
 f.panel('s',-1,z0+.1,-2.02,y0,y1,INK,{r:.1,rough:.3});f.panel('s',-1,-.8,3.22,y0,y1,INK,{rough:.3});f.panel('s',-1,-2.1,-.7,2.44,y1,INK,{rough:.3});f.panel('s',-1,3.1,z1-.34,2.5,y1,INK,{rough:.3});
 const P=(s,a,b,slide=true,tone)=>f.pane('s',s,a,b,w0,w1,{slide,tone});
 for(let i=0;i<6;i++)P(1,z0+.2+i*1.235,z0+.2+(i+1)*1.235-.05);P(1,z1-1.58,z1-.58,false);// 운전석 창
 P(-1,z0+.2,z0+1.34);P(-1,z0+1.39,-2.07);P(-1,-.72,.5,false,'#4a5b67');P(-1,.58,1.86);P(-1,1.92,3.16);
 // 문: 앞문은 앞바퀴 앞, 가운데 문은 뒷바퀴 앞. 두 짝의 긴 유리
 const frontDoor=()=>{const a=3.2,b=4.2;f.panel('s',-1,a-.05,b+.05,.44,2.6,SEAM,{off:.01});f.panel('s',-1,a,b,.46,2.56,'#ffffff',{off:.014,part:0,rough:.3});for(let i=0;i<2;i++){const u=mix(a,b,i/2)+.05,v=mix(a,b,(i+1)/2)-.05;f.panel('s',-1,u,v,.6,2.46,'#0f1214',{off:.02,r:.05});f.panel('s',-1,u+.03,v-.03,.64,2.42,'#33434f',{off:.025,r:.04,part:1,rough:.06,metal:.1});}for(const z of [(a+b)/2-.075,(a+b)/2+.075])f.rod([-(f.sx(z)*.985+.055),1.0,z],[-(f.sx(z)*.985+.05),1.75,z],.03,'#d8dde0',{rough:.3,metal:.7});};frontDoor();
 {const a=-1.9,b=-.82;f.panel('s',-1,a-.05,b+.05,.44,2.44,SEAM,{off:.01});f.panel('s',-1,a,b,.46,2.4,'#ffffff',{off:.014,part:0,rough:.3});f.pane('s',-1,a+.2,b-.2,1.52,2.24,{r:.06,tone:'#33434f',up:.01});f.panel('s',-1,a+.06,b-.06,.5,.52,SEAM,{off:.018});f.rod([-(f.X+.03),2.43,a-.1],[-(f.X+.03),2.43,b+.1],.05,'#3a4147');}
 // 옆면의 이음매와 점검 문, 통풍구, 옆 등
 for(const s of [1,-1]){for(const z of s>0?[-3.6,-1.6,-.2,1.3,3.4]:[-3.6,.56,1.75])if(Math.abs(z-zf)>.75&&Math.abs(z-zr)>.75)f.panel('s',s,z-.006,z+.006,.4,y0,SEAM,{off:.005});f.panel('s',s,z0+.16,z1-.4,1.1,1.112,SEAM,{off:.005});f.panel('s',s,z0+.14,zr-.75,.36,.44,INK);f.panel('s',s,zr+.75,zf-.75,.34,.42,INK);
  const g=s>0?[-4.3,-3.6]:[-4.3,-3.75];f.panel('s',s,g[0],g[1],.72,1.04,'#14171a',{r:.03});for(let i=0;i<5;i++)f.panel('s',s,g[0]+.04,g[1]-.04,.75+i*.056,.772+i*.056,'#4d565d',{off:.014});for(const z of [3.3,-.1,-3.5])if(s>0||z<3)f.panel('s',s,z-.05,z+.05,1.16,1.2,'#e8891c',{off:.014,r:.015});}
 // 앞: 큰 앞유리, 위쪽에 번호와 행선지
 const gx=1.1,low=x=>1.36+.02*(x/gx)**2,topY=x=>2.72-.04*(x/gx)**2;f.panel('f',1,-gx,gx,low,topY,'#0e1113',{off:.01,r:.2,rough:.25,rows:6});f.panel('f',1,-gx+.045,gx-.045,x=>low(x)+.05,x=>2.34,'#384954',{off:.016,r:.12,part:1,rough:.05,metal:.1,rows:5});f.panel('f',1,-gx+.07,gx-.07,2.375,x=>topY(x)-.05,'#1b2024',{off:.016,r:.07,rough:.2,rows:2});
 f.word('f',1,'18',-.58,2.395,.25,'#ffffff',{off:.024,part:3,rough:.5,px:34});f.panel('f',1,-.24,.92,2.4,2.64,'#f4f6f5',{off:.022,r:.03});f.panel('f',1,.24,.46,2.41,2.63,'#1f6fd0',{off:.027,r:.108,step:.03});f.word('f',1,'은천로',.0,2.455,.13,'#16263a',{off:.03});f.word('f',1,'남산',.69,2.445,.15,'#16263a',{off:.03});f.word('f',1,'행',.35,2.455,.13,'#ffffff',{off:.033});
 // 와이퍼 두 쌍
 for(const s of [-1,1]){const A=(x,y,e=.05)=>{const q=f.bend([x,y,f.fz(x)]);q[2]+=e;return q;};f.rod(A(s*.62,1.36),A(s*.16,1.86),.03,'#0c0e10');f.rod(A(s*.56,1.35),A(s*.11,1.8),.018,'#0c0e10');f.rod(A(s*.2,1.5,.045),A(s*.06,2.22,.04),.035,'#0a0c0d');f.rod(A(s*.62,1.33,.03),A(s*.62,1.4,.05),.07,'#15181b');}
 // 앞 얼굴: 아래로 모이는 접힘, 은빛 선, 세로로 긴 앞 등, 짙은 범퍼, 번호판
 f.panel('f',1,-.44,.44,1.0,1.022,'#d5dbdf',{off:.016,r:.01,part:7,rough:.25,metal:.8});f.panel('f',1,-.085,.085,.965,1.057,'#d5dbdf',{off:.02,r:.045,part:7,rough:.25,metal:.8,step:.03});
 for(const s of [-1,1]){const k=[-.97,-.8],lx=(a,b,y0,y1,col,o)=>s>0?f.panel('f',1,-b*-1<0?a:a,b,y0,y1,col,o):f.panel('f',1,-b,-a,y0,y1,col,o);void k;
  const X=f.X,top=x=>mix(.98,1.24,clamp((Math.abs(x)-.78)/.3,0,1)),bot=()=>.7;lx(.78,X-.035,bot,top,'#1b2024',{off:.01,rough:.3,step:.03});lx(.81,X-.055,()=>.73,x=>top(x)-.035,'#c6d0d6',{off:.016,rough:.12,metal:.35,step:.03});
  const lamp=(x,y,q,c,part)=>lx(x-q,x+q,x2=>y-Math.sqrt(Math.max(0,q*q-(Math.abs(x2)-x)**2)),x2=>y+Math.sqrt(Math.max(0,q*q-(Math.abs(x2)-x)**2)),c,{off:.024,part,rough:.12,step:.02,rows:1});lamp(.9,.83,.085,'#ffffff',3);lamp(1.055,.9,.075,'#fff2d0',3);lx(1.0,X-.06,()=>1.02,x=>top(x)-.05,'#f08a1e',{off:.024,rough:.2,step:.03});
  f.panel('f',1,s>0?.8:-1.0,s>0?1.0:-.8,.45,.56,'#0c0e10',{off:.055,r:.03});f.panel('f',1,s>0?.84:-.96,s>0?.96:-.84,.465,.545,'#fff2d0',{off:.06,r:.035,part:3,rough:.2});
  const edge=x=>mix(1.3,.72,clamp((.78-Math.abs(x))/.16,0,1));void edge;f.rod([s*.72,1.3,f.fz(.72)+.006],[s*.56,.7,f.fz(.56)+.012],.014,'#b9d2ee',{part:0,rough:.2});}
 const bump=(kind,y,Y,col)=>{f.panel(kind,1,-f.X+.004,f.X-.004,y,Y,col,{off:.045,rough:.55,step:.05});};
 const belt=(front)=>{const G=f.ring.filter(p=>front?p[1]>z1-.62:p[1]<z0+.42),a=f.X,pts=[...G].sort((p,q)=>p[0]-q[0]),zz=front?z1-.66:z0+.46;pts.unshift([-a,zz]);pts.push([a,zz]);const e=.04,lo=.3,hi=.67,V=pts.map(([x,z],i)=>{const p=pts[Math.max(0,i-1)],q=pts[Math.min(pts.length-1,i+1)],d=[q[1]-p[1],-(q[0]-p[0])],l=Math.hypot(...d)||1,n=front?[-d[0]/l,-d[1]/l]:[d[0]/l,d[1]/l];return [x,z,n];});
  const lev=[[lo,0],[lo+.05,e],[hi-.05,e],[hi,.008]],R=V.map(([x,z,n])=>lev.map(([y,o],k)=>f.add([x+n[0]*o,y,z+n[1]*o],[n[0],k===3?.7:k===0?-.5:0,n[1]],'#2e3337',{rough:.55})));for(let i=0;i<R.length-1;i++)for(let k=0;k<3;k++){const a=R[i][k],b=R[i+1][k],c=R[i+1][k+1],d=R[i][k+1];front?f.i.push(a,b,c,a,c,d):f.i.push(a,c,b,a,d,c);}};belt(true);belt(false);void bump;
 f.panel('f',1,-.24,.24,.41,.6,'#f0c419',{off:.056,r:.02});f.word('f',1,'서울 18',0,.455,.1,'#2b2410',{off:.062});
 // 뒤: 넓은 뒤 유리, 세로로 긴 빨간 등, 통풍구
 f.panel('b',1,-1.0,1.0,1.72,2.66,'#0e1113',{off:.01,r:.12,rows:3});f.panel('b',1,-.95,.95,1.77,2.38,'#31414c',{off:.016,r:.09,part:1,rough:.06,metal:.1,rows:2});f.panel('b',1,-.5,.5,2.41,2.62,'#f4f6f5',{off:.017,r:.03});f.word('b',1,'18 남산',0,2.44,.15,'#16263a',{off:.024});
 for(const s of [-1,1]){const q=(a,b,y0,y1,c,o)=>s>0?f.panel('b',1,a,b,y0,y1,c,o):f.panel('b',1,-b,-a,y0,y1,c,o),e=f.X-.012;q(.93,e,.8,1.68,'#5c0f0c',{off:.01,step:.03,r:.02});q(.95,e-.01,1.3,1.64,'#d81f17',{off:.018,step:.03,part:4,rough:.15});q(.95,e-.01,1.08,1.27,'#f08a1e',{off:.018,step:.03,rough:.2});q(.95,e-.01,.98,1.06,'#e8edf0',{off:.018,step:.03,rough:.2});q(.95,e-.01,.83,.96,'#d81f17',{off:.018,step:.03,part:4,rough:.15});}
 f.panel('b',1,-.84,.84,.76,1.62,SEAM,{off:.004,r:.03});f.panel('b',1,-.83,.83,.77,1.61,'#ffffff',{off:.009,r:.03,part:0,rough:.3});f.panel('b',1,-.7,.7,.8,1.02,'#14171a',{off:.014,r:.03});for(let i=0;i<4;i++)f.panel('b',1,-.66,.66,.825+i*.05,.845+i*.05,'#4d565d',{off:.02});f.panel('b',1,-.24,.24,1.1,1.29,'#f0c419',{off:.016,r:.02});f.word('b',1,'서울 18',0,1.145,.1,'#2b2410',{off:.022});
 // 지붕: 흰 냉방기와 환기구
 const A=new Form(),ay=f.H+.0;A.round(1.72,ay-.1,ay+.27,.15,3.55,.13,'#f1f4f5',{part:2,rough:.35},([x,y,z])=>{const k=clamp((y-ay)/.27,0,1);return [x*(1-.14*k),y,z-(z>1.85?k*.3*sm((z-2.6)/.95):-k*.18*sm((1-z)/.85))];},6);A.round(1.5,ay-.08,ay+.16,-.75,.3,.08,'#e9edef',{part:2,rough:.4},p=>p,4);
 for(const s of [1,-1])for(let i=0;i<5;i++){const a=.75+i*.42,x=.86*.955;A.quad(...(s>0?[[x,ay+.06,a+.34],[x,ay+.06,a],[x-.045,ay+.2,a],[x-.045,ay+.2,a+.34]]:[[-x,ay+.06,a],[-x,ay+.06,a+.34],[-x+.045,ay+.2,a+.34],[-x+.045,ay+.2,a]]).map(p=>[p[0]+s*.02,p[1],p[2]]),'#15191c',{rough:.6});for(let k=1;k<4;k++){const z=a+k*.085;A.rod?0:0;A.box(s*(x-.005),ay+.06,z,.03,.13,.012,'#c9d0d4',{rough:.4});}}
 for(let i=0;i<7;i++)A.box(-.45+i*.15,ay+.262,2.75,.05,.012,.55,'#aab3b9',{rough:.5});A.round(.8,ay-.02,ay+.09,-3.5,-2.75,.05,'#e9edef',{part:2,rough:.4},p=>p,3);f.join(A);
 // 글자와 안내판(모두 이 게임의 것)
 for(const s of [1,-1]){const z=s>0?.9:1.3;f.word('s',s,'서울투어레이싱  남산까지 달려',z,2.745,.125,'#ffffff',{off:.006,px:30});}
 const board=(s,z)=>{f.panel('s',s,z-.33,z+.33,.5,1.36,'#f6f8f8',{off:.012,r:.02});f.word('s',s,'18',z,.62,.46,'#1b5fc0',{off:.018,px:40});[['은천로','#1f6fd0'],['한강','#1f6fd0'],['남산','#1f6fd0']].forEach(([t,c],i)=>{const q=z-s*(-.22+i*.22);f.panel('s',s,q-.1,q+.1,1.13,1.33,c,{off:.017,r:.1,step:.04});f.word('s',s,t,q,1.195,.07,'#ffffff',{off:.022,px:22});});};board(-1,-.1);board(1,.45);
 for(const s of [-1]){const a=.62,b=1.42;f.panel('s',s,a,b,.98,1.36,'#f6f8f8',{off:.012,r:.02});for(const y of [1.07,1.17,1.27]){f.panel('s',s,a+.06,b-.06,y-.005,y+.005,'#1b5fc0',{off:.018});for(let i=0;i<6;i++){const z=a+.1+i*.12;f.panel('s',s,z-.016,z+.016,y-.016,y+.016,i===5?'#e0452c':'#1b5fc0',{off:.021,r:.015,step:.02});}}}
 f.word('s',1,'남산행 18',-.75,.72,.3,'#ffffff',{off:.01,px:36});
 for(const s of [1,-1])f.mirror(s,1.95,.5);
 f.arch(zf,r);f.arch(zr,r);f.quad([-f.X+.1,.36,z0+.15],[f.X-.1,.36,z0+.15],[f.X-.1,.36,z1-.2],[-f.X+.1,.36,z1-.2],'#0a0b0c');
 return done(f,zf,zr,r,.8,0,.085);}
/* 시티투어 2층 버스. 앞쪽만 지붕이 있고 뒤는 열려 있다. 2층의 맑은 유리는 비워 두어 노란 좌석이 들여다보인다 */
function tour(){
 const f=new Shell({W:2.42,z0:-4.45,z1:4.45,y0:.3,H:3.92,R:.16,cf:.34,cb:.16,bf:.15,bb:.03,rake:.34}),r=.5,zf=2.28,zr=-2.45,z1=f.z1,z0=f.z0,X=f.X,INK='#1f2326',SEAM='#5d0c10',ST={part:7,rough:.25,metal:.85},G={part:1,rough:.05,metal:.1},deck=2.46,sill=2.6,rail=3.14;
 f.wall(f.y0,deck+.04);
 // 지붕 선: 앞은 높고, 비스듬히 내려와 뒤는 난간 높이로 이어진다
 const za=2.55,zb=1.5,line=z=>z>za?3.78:z>zb?mix(rail,3.78,(z-zb)/(za-zb)):rail;
 f.canopy(3.7,f.H,za-.05,f.R);
 for(const s of [1,-1]){const two={both:true,off:.012,rough:.3},red={both:true,off:.004,rough:.3};
  f.panel('s',s,zb-.05,za+.1,z=>line(z)-.13,line,'#ffffff',{...red,part:0,step:.2});f.panel('s',s,za+.05,z1-.06,3.62,3.74,'#ffffff',{...red,part:0,step:.1});
  f.panel('s',s,z0+.06,zb,rail-.055,rail,INK,two);f.panel('s',s,z0+.03,z1-.34,deck-.04,z=>sill+.3*sm((z-2.9)/1.15)**2,INK,{...two,step:.15});
  for(let i=0;i<8;i++){const z=mix(z0+.1,1.42,i/7);f.panel('s',s,z-.03,z+.03,sill-.02,rail-.02,INK,{...two,step:.06});}for(const z of [2.6,3.55])f.panel('s',s,z-.03,z+.03,sill-.02,zz=>line(zz)-.1,INK,{...two,step:.06});f.panel('s',s,z1-.5,z1-.06,sill-.1,3.7,'#ffffff',{...red,part:0,step:.05});
  f.panel('s',s,z1-.56,z1-.49,zz=>sill+.2,3.66,INK,{...two,step:.06});
  // 은빛 난간
  const R=(z,y)=>{const p=f.bend([s*(X-.03),y,z]);return p;},pts=[[za+.1,3.86],[zb,rail+.16],[z0+.12,rail+.16]];for(let i=0;i<pts.length-1;i++)f.rod(R(...pts[i]),R(...pts[i+1]),.042,'#dfe4e7',ST);f.rod(R(zb,rail+.08),R(z0+.12,rail+.08),.026,'#c9d0d4',ST);for(let i=0;i<8;i++){const z=mix(z0+.12,zb,i/7);f.rod(R(z,rail-.02),R(z,rail+.16),.03,'#c9d0d4',ST);}}
 // 2층 앞 창: 테만 두고 비운다. 아래에는 짙은 띠와 행선지 판
 const fb=(a,b,lo,hi,c,o={})=>f.panel('f',1,a,b,lo,hi,c,{both:true,off:o.part===0?.004:.012,rough:.3,...o});fb(-X+.02,X-.02,3.6,3.76,'#ffffff',{part:0,step:.06});fb(-X+.1,X-.1,3.56,3.64,INK,{step:.06});for(const s of [-1,1])fb(s>0?X-.13:-X+.02,s>0?X-.02:-X+.13,deck,3.7,'#ffffff',{part:0,step:.03}),fb(s>0?X-.19:-X+.12,s>0?X-.12:-X+.19,sill,3.62,INK,{step:.03});
 fb(-X+.06,X-.06,2.2,x=>2.62+.1*clamp((Math.abs(x)-.7)/.1,0,1),INK,{off:.012,step:.05});
 {const q=(x,y)=>f.bend([x,y,f.fz(x)-.16]);for(const y of [2.92,3.08])for(let i=0;i<6;i++){const a=mix(-1.02,1.02,i/6),b=mix(-1.02,1.02,(i+1)/6);f.rod(q(a,y),q(b,y),.028,'#dfe4e7',ST);}for(const x of [-1.02,-.5,.5,1.02])f.rod(q(x,2.6),q(x,3.08),.028,'#dfe4e7',ST);}
 f.panel('f',1,-.5,.5,2.3,2.74,'#3a4045',{off:.05,r:.03,both:true,inner:.02});f.panel('f',1,-.42,.42,2.36,2.69,'#0f8f86',{off:.056,r:.02});f.word('f',1,'남산 코스',0,2.425,.2,'#dcfff6',{off:.062,part:3,px:30});
 // 1층 앞유리: 모서리까지 감싸는 한 장
 f.panel('f',1,-X+.05,X-.05,x=>1.2,2.27,'#0e1113',{off:.01,r:.17,rows:4,step:.06});f.panel('f',1,-X+.095,X-.095,x=>1.25,2.25,'#4b5d66',{off:.016,r:.13,...G,rows:4,step:.06});f.panel('f',1,-X+.11,X-.11,1.26,x=>1.43+.1*Math.exp(-(((x-.5)/.28)**2)),'#1f282d',{off:.02,r:.1,...G,step:.05});
 {const q=(x,y,e=.05)=>{const p=f.bend([x,y,f.fz(x)]);p[2]+=e;return p;};for(const s of [-1,1]){f.rod(q(s*.2,1.16),q(s*.62,1.3),.03,'#0c0e10');f.rod(q(s*.34,1.27),q(s*1.0,1.34),.03,'#0c0e10');f.rod(q(s*.2,1.12),q(s*.2,1.19),.07,'#15181b');}}
 // 앞 얼굴: 잎 모양 등에 동그란 등 셋, 아래에 안개등
 for(const s of [-1,1]){const P2=(a,b,lo,hi,c,o)=>s>0?f.panel('f',1,a,b,lo,hi,c,o):f.panel('f',1,-b,-a,x=>typeof lo==='function'?lo(-x):lo,x=>typeof hi==='function'?hi(-x):hi,c,o),t=x=>clamp((x-.56)/(X-.02-.56),0,1),mid=x=>mix(.72,.98,t(x)),h=x=>.155*Math.pow(Math.sin(Math.PI*clamp(t(x)*.86+.02,0,1)),.55);
  P2(.56,X-.02,x=>mid(x)-h(x)*.9,x=>mid(x)+h(x),'#8f1418',{off:.01,rough:.08,step:.03});const disc=(x,y,q,c,o)=>P2(x-q,x+q,u=>y-Math.sqrt(Math.max(0,q*q-(u-x)**2)),u=>y+Math.sqrt(Math.max(0,q*q-(u-x)**2)),c,{step:q/4,rows:1,...o});
  [[.74,.8,.07],[.9,.89,.085],[1.06,.96,.075]].forEach(([x,y,q],i)=>{disc(x,y,q,'#14171a',{off:.018,rough:.3});disc(x,y,q*.78,'#c9d2d7',{off:.024,part:7,rough:.15,metal:.8});disc(x,y,q*.55,i===2?'#ffcf8a':'#ffffff',{off:.03,part:3,rough:.15});});disc(.84,.5,.065,'#14171a',{off:.014});disc(.84,.5,.042,'#ffffff',{off:.02,part:3,rough:.2});
  f.line; P2(.3,1.1,x=>.34+.09*Math.sin(Math.PI*clamp((x-.3)/.8,0,1)),x=>.352+.09*Math.sin(Math.PI*clamp((x-.3)/.8,0,1)),SEAM,{off:.006,step:.06});}
 f.panel('f',1,-X+.1,X-.1,1.1,1.112,SEAM,{off:.006});f.panel('f',1,-.24,.24,.44,.62,'#f0c419',{off:.014,r:.02});f.word('f',1,'서울 18',0,.48,.1,'#2b2410',{off:.02});
 // 옆면의 짙은 창 모양
 const wy0=1.24,wy1=2.1,tone='#40525c',dark=(s,a,b,lo,hi,r0=.06)=>f.panel('s',s,a,b,lo,hi,INK,{off:.01,r:r0,rough:.25,step:.1}),glass=(s,a,b,lo=wy0+.05,hi=wy1-.05)=>f.panel('s',s,a,b,lo,hi,tone,{off:.016,r:.05,...G,step:.12});
 // 왼쪽: 운전석 창은 뒤로 갈수록 뾰족하게 올라가고, 가운데는 창 네 장
 const wedge=z=>mix(wy0,wy1-.12,clamp((3.05-z)/1.25,0,1)**1.3);dark(1,1.72,z1-.3,wedge,wy1,.03);glass(1,3.25,z1-.42);f.panel('s',1,2.5,3.18,z=>wedge(z)+.06,wy1-.05,tone,{off:.016,...G,step:.1});
 const nose=z=>z>.85?wy0+.0+.55*clamp((z-.85)/.5,0,1)**2:wy0;dark(1,-1.95,1.32,nose,wy1,.05);for(const [a,b] of [[-1.9,-1.12],[-1.06,-.3],[-.24,.52]])glass(1,a,b);f.panel('s',1,.58,1.25,z=>nose(z)+.05,wy1-.05,tone,{off:.016,...G,step:.08});
 // 오른쪽: 앞문, 뾰족한 창, 가운데 문과 창
 const door=(a,b,top)=>{f.panel('s',-1,a-.03,b+.03,.38,top+.03,'#0d0f11',{off:.01,rough:.4});for(let i=0;i<2;i++){const u=mix(a,b,i/2)+.035,v=mix(a,b,(i+1)/2)-.035;f.panel('s',-1,u,v,.5,top-.05,tone,{off:.018,r:.04,...G});f.panel('s',-1,u,v,.5,.72,'#2b3136',{off:.023,r:.03,rough:.4});}for(const z of [(a+b)/2-.07,(a+b)/2+.07])f.rod([-(f.sx(z)+.045),.95,z],[-(f.sx(z)+.04),1.6,z],.028,'#e8c02a',{rough:.35});};
 door(3.1,z1-.38,2.16);dark(-1,1.72,3.03,wedge,wy1,.02);f.panel('s',-1,2.45,2.98,z=>wedge(z)+.06,wy1-.05,tone,{off:.016,...G,step:.1});dark(-1,-1.95,1.32,nose,wy1,.05);glass(-1,-1.9,-.72);f.panel('s',-1,.42,1.25,z=>nose(z)+.05,wy1-.05,tone,{off:.016,...G,step:.08});door(-.62,.34,2.06);
 // 이음매와 점검 문, 통풍구
 for(const s of [1,-1]){f.panel('s',s,z0+.1,z1-.4,2.3,2.31,SEAM,{off:.005});for(const z of [-3.35,-1.75,1.5])f.panel('s',s,z-.005,z+.005,.4,1.2,SEAM,{off:.005});f.panel('s',s,z0+.1,zr-.78,.34,.41,INK,{off:.008});f.panel('s',s,zr+.78,zf-.78,.32,.39,INK,{off:.008});for(const z of [3.0,0,-3.3])if(!(s<0&&Math.abs(z)<.6))f.panel('s',s,z-.05,z+.05,1.14,1.18,'#e8891c',{off:.012,r:.015});}
 // 뒤쪽 큰 그림: 하늘빛 「서울」과 흰 「투어」, 노란 길이 한강처럼 휘어 내려간다
 const slant=(s,t,zc,y,h,col,tilt,o={})=>f.text(t,(u,v,as)=>{const w=h*as,a=(u-.5)*w,b=v*h,z=zc-s*(a*Math.cos(tilt)-b*Math.sin(tilt)*.9),yy=y+a*Math.sin(tilt)+b*Math.cos(tilt);return f.bend([s*(f.sx(z)+(o.off??.014)),yy,z]);},o.px??46,col,{rough:.45});
 for(const s of [1,-1]){const up=s>0?-.0:.0;slant(s,'서울',-3.28,1.16+up,1.02,'#2e74d8',s>0?.05:.05,{off:.011,px:54});const arc=[];for(let i=0;i<=22;i++){const t=i/22,z=mix(z0+.06,-.95,t);arc.push([z,mix(2.06,.44,t**2.6)+.1*Math.sin(Math.PI*t)]);}f.line(s,arc,.085,'#f2c21c',{off:.018,rough:.4});slant(s,'투어',-3.72,.5,.62,'#16181b',.1,{off:.022,px:50});slant(s,'투어',-3.72+s*.03,.525,.62,'#ffffff',.1,{off:.027,px:50});
  f.word('s',s,'남산까지 달려',s>0?-3.2:-3.2,2.34,.0001,'#ffffff',{off:.01,px:8});
  // 흰 도시 윤곽선: 산등성이와 남산타워, 숭례문, 한강 다리, 높은 빌딩
  const sky=(z,k,P)=>f.line(s,P.map(([a,b])=>[z+a*k,.56+b*k]),.022,'#ffffff',{off:.014,rough:.5});
  const art=[[0,0],[.18,.16],[.3,.1],[.46,.3],[.5,.3],[.5,.46],[.47,.46],[.47,.52],[.51,.52],[.53,.8],[.55,.52],[.59,.52],[.59,.46],[.56,.46],[.56,.3],[.6,.3],[.78,.08],[.9,.14],[1.02,0],[1.08,0],[1.08,.16],[1.04,.16],[1.12,.26],[1.44,.26],[1.52,.16],[1.48,.16],[1.48,0],[1.32,0],[1.32,.1],[1.28,.13],[1.24,.1],[1.24,0]];
  const more=[[1.56,0],[1.6,.05],[1.68,.15],[1.8,.18],[1.92,.15],[2.0,.05],[2.08,.15],[2.2,.18],[2.32,.15],[2.4,.05],[2.44,0],[2.5,0],[2.5,.42],[2.58,.48],[2.66,.42],[2.66,0],[2.72,0],[2.72,.24],[2.86,.24],[2.86,0],[2.95,0]];
  if(s>0){sky(-1.0,.72,art);sky(-1.0,.72,more);}else{sky(.45,.66,art.slice(0,20));sky(-1.72,.7,art.slice(0,14).map(([a,b])=>[a,b]));}
  sky(z1-1.3,.5,[[0,0],[.15,.2],[.3,.08],[.5,.34],[.72,.08],[.86,.2],[1.05,0]].map(([a,b])=>[a,b]));
  // 동그란 문양: 남산타워와 이름
  if(1){const zc=2.55,yc=2.14;if(s>0||s<0){f.panel('s',s,zc-.2,zc+.2,2.13,2.53,'#f6f8f8',{off:.02,r:.2,step:.05});f.panel('s',s,zc-.18,zc+.18,2.15,2.51,'#1f6fd0',{off:.025,r:.18,step:.05});f.line(s,[[zc,2.2],[zc,2.47]],.028,'#ffffff',{off:.03});f.panel('s',s,zc-.05,zc+.05,2.34,2.4,'#ffffff',{off:.031,r:.02,step:.03});f.line(s,[[zc-.13,2.21],[zc-.05,2.26],[zc+.05,2.26],[zc+.13,2.21]],.02,'#f2c21c',{off:.032});void yc;}f.word('s',s,'서울투어',zc-.62,2.33,.15,'#ffffff',{off:.012,px:30});}}
 // 뒤: 둥근 창 둘과 비상문, 통풍구, 세로로 모은 등
 for(const s of [-1,1]){const q=(a,b,y0,y1,c,o)=>s>0?f.panel('b',1,a,b,y0,y1,c,o):f.panel('b',1,-b,-a,y0,y1,c,o);q(.38,1.02,1.68,2.34,'#0e1113',{off:.01,r:.16});q(.42,.98,1.72,2.3,tone,{off:.016,r:.13,...G});q(X-.17,X-.02,.72,1.62,'#5c0f0c',{off:.01,r:.05,step:.03});[[.8,'#d81f17',4],[.98,'#e8edf0',2],[1.16,'#f08a1e',2],[1.34,'#d81f17',4],[1.52,'#d81f17',4]].forEach(([y,c,p])=>{const x=X-.095,R=.066;q(x-R,x+R,u=>y-Math.sqrt(Math.max(0,R*R-(Math.abs(u)-x)**2)),u=>y+Math.sqrt(Math.max(0,R*R-(Math.abs(u)-x)**2)),c,{off:.018,step:R/3,part:p,rough:.15,rows:1});});}
 f.panel('b',1,-.28,.28,1.5,2.36,SEAM,{off:.008,r:.03});f.panel('b',1,-.27,.27,1.51,2.35,'#ffffff',{off:.012,part:0,r:.03});f.panel('b',1,-.2,.2,1.8,2.28,tone,{off:.018,r:.05,...G});f.panel('b',1,-.85,.85,.78,1.42,'#14171a',{off:.01,r:.04});for(let i=0;i<9;i++)f.panel('b',1,-.8,.8,.82+i*.064,.845+i*.064,'#5a1518',{off:.016});f.panel('b',1,-.24,.24,.5,.68,'#f0c419',{off:.014,r:.02});f.word('b',1,'서울 18',0,.54,.1,'#2b2410',{off:.02});
 f.panel('b',1,-X+.03,X-.03,deck-.04,sill,INK,{off:.01,both:true});f.panel('b',1,-X+.03,X-.03,rail-.055,rail,INK,{off:.01,both:true});for(const x of [-.6,0,.6])f.panel('b',1,x-.025,x+.025,sill,rail-.02,INK,{off:.01,both:true});{const a=[-X+.03,rail+.16,z0+.12],b=[X-.03,rail+.16,z0+.12];f.rod(a,b,.042,'#dfe4e7',ST);}
 // 2층 바닥과 좌석. 노란 등받이가 줄지어 보인다
 const Zf=f.fz(0)-.35;f.quad([-X+.03,deck,Zf],[X-.03,deck,Zf],[X-.03,deck,z0+.06],[-X+.03,deck,z0+.06],'#4b4f54',{rough:.95});for(let i=0;i<10;i++){const z=3.15-i*.76;for(const x of [-.86,-.42,.42,.86]){if(i===7&&x>0)continue;const k=new Form();k.round(.4,2.72,3.34,z-.06,z+.05,.05,'#dcbc2e',{part:2,rough:.55},([a,b,c])=>{const t=(b-2.72)/.62;return [a*(1-.5*t**4)*(1-.1*(1-t))+x,b,c-t*.12-.02*Math.cos(a*7)];},3);k.box(x,2.66,z+.24,.38,.1,.44,'#2c3034',{rough:.85});k.box(x,deck,z+.2,.07,.22,.07,'#8b9398',{rough:.5});k.box(x,3.16,z-.155,.2,.13,.02,'#2c3034',{rough:.8});f.join(k);}}
 for(const s of [1,-1])f.mirror(s,1.78,.5,z1-.02,{out:.3,fwd:.34,from:2.42});
 f.arch(zf,r);f.arch(zr,r);f.quad([-X+.1,.33,z0+.15],[X-.1,.33,z0+.15],[X-.1,.33,z1-.3],[-X+.1,.33,z1-.3],'#0a0b0c');
 return done(f,zf,zr,r,.77,0,.085);}
module.exports={Shell,done,city,tour};
if(require.main===module)(async()=>{const E=require(rig+'/node_modules/meshoptimizer/meshopt_encoder.js').MeshoptEncoder;await E.ready;const out=process.argv[2];fs.mkdirSync(out,{recursive:true});for(const [n,make] of [['citybus',city],['skybus',tour]]){const o=make(),b=await pack(o,E);for(const s of ['-s','-l'])fs.writeFileSync(path.join(out,n+s+'.bin'),b);console.log(n,b.length/1024|0,'KB',o.body.index.length/3,'삼각형');}})();
