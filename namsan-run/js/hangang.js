/* 한강을 달려: 이 맵만의 하루, 다리, 삼성동의 지상과 지하, 이름난 곳. 길과 거리를 짓는 일은 air.js가 맡는다.
   이름난 건물은 윤곽만 따르고 이름표와 상표는 붙이지 않는다. 지하 광장은 실제에 없는 길을 지어낸 것이다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,{Mesher,tint,rgb}=root.NamsanMesher,J0=root.NamsanJourney,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);},TAU=6.28319,QU=[0,0,1,0,1,1,0,1],frame=J0.frame;
/* 지하 광장의 방: [시작, 끝]. 그 밖의 굴은 보통 지하차도의 모습이다 */
const ROOM={book:[6086,6336],sea:[6340,6650],park:[6654,6926]},inRoom=d=>{for(const k in ROOM)if(d>=ROOM[k][0]&&d<ROOM[k][1])return k;return '';};
const BK=430;
const V={
 keep:[[7820,8260,9860]],
 rad:{전시장:66,무역탑:34,야구장:58,큰경기장:90,높은탑:42,호수성:36,은빛집:60,동쪽성문:20,축구장:84},dusk:d=>d>8300&&d<20500,last:'',word:'강변',
 homes:()=>true,shore:(q,type)=>q.offset<0&&type(q.d)==='express'&&q.dist<240,
 hedge:()=>false,warm:d=>d<1300||d>12000,lamp:d=>d>15700&&d<17800?'#ffd6a0':null,poles:d=>d<690,
 boards:[[520,0],[1790,1],[3460,1],[5230,2],[7170,2],[11600,3],[13300,4],[18260,5],[20000,5]],
 bare:()=>false,river:q=>q.dist>105,thin:(q,o,type)=>o<0&&type(q.d)==='express',lawnd:()=>false,
 bank:(d,at,C)=>{const a=at(d-200),b=at(d+500),l=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=(b.z-a.z)/l,nz=-(b.x-a.x)/l,t=C.typeAt(d+120)==='express'?1:0,k=V.k=mix(V.k||0,t,.04);return [nx,nz,nx*b.x+nz*b.z+BK,k];},
 hall:d=>!!inRoom(d),journey:()=>API,sights:()=>{}};
/* 이 맵의 하루: 한낮에 떠나 잠실에서 노을을 보고, 광화문과 남산을 밤에 지나, 하늘공원에서 해돋이를 만난다 */
function plan(){const N=root.NamsanSky.KEYS,k=(i,d,o={})=>({...N[i],d,...o}),v3=(...a)=>new T.Vector3(...a);
 return {keys:[k(0,0),k(0,4800,{e:.74}),k(0,5900,{e:.62}),k(1,7000,{e:.40,lamp:0,win:.12}),k(1,7900,{e:.30,lamp:.1}),k(2,9000,{e:.19}),k(3,11000,{e:.11}),k(3,12300,{e:.07}),k(4,13200,{e:-.01}),k(5,14400),k(6,15800),k(6,17700),
   k(5,18400,{horizon:v3(.24,.24,.50),zenith:v3(.03,.06,.20),fog:new T.Color('#414468'),night:.75}),k(4,19500,{e:-.05,zenith:v3(.10,.17,.42),horizon:v3(.86,.52,.46),night:.3}),k(2,20700,{e:.035,far:860,zenith:v3(.18,.32,.66)}),k(2,21800,{e:.11,far:960,zenith:v3(.20,.38,.74),horizon:v3(1.05,.76,.52),lamp:.1})].map(q=>{if(q.fog.isColor)q.fog=v3(q.fog.r,q.fog.g,q.fog.b);return q;}),
  turn:6460,az:[1.31,-1.22],moon:14000,rise:{at:18600,light:20000,az:2.25},
  fade:d=>{let f=1;for(const [c,w,m] of [[6460,1,.16],[14000,600,.12],[20000,500,.12]])f=Math.min(f,Math.abs(d-c)/w+m);return Math.min(1,f);},
  photo:d=>1-smooth((d-6100)/300),envs:[0,3000,7000,9000,11600,13600,15600,19800,20900],dark:13500,isDark:d=>d>13500&&d<19700,lamps:12000,
  calm:d=>d<4000?1.25+3.7*(1-smooth((d-130)/130)):0,soft:d=>.5*(1-smooth((d-140)/100)),
  dusk:d=>.5*smooth((d-8600)/1200)*(1-.45*smooth((d-13500)/1500))*(1-.6*smooth((d-20000)/900)),deep:d=>mix(700,1300,smooth((d-1500)/300))};}
function before(X){const {C,D}=X,S=D.over.map(([d,n,a])=>{const p=C.at(d);let th=a+Math.PI/2;if(-Math.cos(th)*p.tz+Math.sin(th)*-p.tx<0)th-=Math.PI;const base=Math.atan2(p.tx,p.tz)+Math.PI;let t=Math.atan2(Math.sin(th-base),Math.cos(th-base));t=clamp(t,-.5,.5);const s={d,n,turn:t+Math.PI,f:frame(C,d,t+Math.PI)};
   let u=40;while(u<900){const q=s.f.pt(u,0,0);if(C.kindAt(q[0],q[2])===2)break;u+=10;}let e=u;while(e<1000){const q=s.f.pt(e,0,0);if(C.kindAt(q[0],q[2])!==2&&C.kindAt(...(w=>[w[0],w[2]])(s.f.pt(e+60,0,0)))!==2)break;e+=10;}s.u0=u;s.BK=Math.min(e,640);return s;});
const pos=q=>{const p=C.at(q.d);return [p.x-p.tz*q.offset,p.z+p.tx*q.offset];},near=(q,x,z,r)=>{const [a,b]=pos(q);return Math.hypot(a-x,b-z)<r;};{const g=C.at(15356);X.palace=[g.x,g.z-44];}
 X.open=(q,r=0)=>q.offset<0&&q.d>5572-r&&q.d<5648+r&&q.dist<50+r||q.d>15000&&q.d<15700&&(near(q,X.palace[0],X.palace[1]-20,74+r)||near(q,X.palace[0]-70,X.palace[1],40+r)||near(q,X.palace[0]+70,X.palace[1],40+r))||q.d>ROOM.book[0]-20&&q.d<ROOM.park[1]+10&&q.dist<31+r||S.some(s=>Math.abs(q.d-s.d)<22+r+q.dist*.55&&q.dist<175&&(w=>Math.abs(w)<20+r)(((x,z)=>{const f=s.f,p=f.p;return (x-p.x)*f.tx+(z-p.z)*f.tz;})(C.at(q.d).x-C.at(q.d).tz*q.offset,C.at(q.d).z+C.at(q.d).tx*q.offset)));
 X.extra=[];return S;}
const STYLE={동작대교:{w:30,c:'#6f93a8',arch:1},반포대교:{w:25,c:'#cfd3d0',low:1,jet:1},한남대교:{w:44,c:'#c9c4b6'},동호대교:{w:24,c:'#d98a3c',truss:1},성수대교:{w:32,c:'#c9523a',under:1},청담대교:{w:26,c:'#7fa7b8',low:2},'동작대교 북단':{w:30,c:'#6f93a8',arch:1},'한강대교 북단':{w:30,c:'#8fa08f',arch:2},'양화대교 북단':{w:36,c:'#bfb9ab'}};
function make(X){
 const {scene,C,D,M,B,P,at,far,SIGHTS,lampAt,sweep,light,Q,ryOf,person,auto,CARC,MG,grid,spans:SP,LM,plant,hold}=X,W=C.water,TL=J0.tools(X),{big,sail,train}=TL,pick=(a,r)=>a[Math.floor(r()*a.length)],side=s=>f=>p=>{const q=f(p);return s>0?q:q.map(([o,y])=>[-o,y]).reverse();};
 /* ---------- 강을 건너는 다리 ---------- */
 for(const s of SP){const o=STYLE[s.n]||STYLE.한남대교,w=o.w;big(s.d-20,s.d+20,c=>{const f=s.f,{pt,ry,h}=f,d=s.d,r=K.seeded(s.d),pl=B(d,'show'),gl=B(d,'glow'),co=B(d,'conc'),U0=-96,U1=s.BK+46,Hd=8.3,hump=u=>5*Math.sin(clamp((u-30)/(U1-60),0,1)*Math.PI),yy=u=>h+Hd+hump(u),bx=(m,cc,u,v,y,ww,hh,l)=>{const q=pt(u,v,0);m.box(cc,q[0],y,q[2],ww,hh,l,ry,{bottom:true});};
   for(let u=U0;u<U1;u+=20){const e=Math.min(U1,u+20),y0=yy(u),y1=yy(e);pl.beam(tint('#b9b4a8',.9),pt(u,0,y0+.75),pt(e,0,y1+.75),w,1.5);for(const v of [-.38,-.13,.13,.38])pl.beam(tint(o.c,.86),pt(u,v*w,y0-1),pt(e,v*w,y1-1),1,2);
    for(const k of [-1,1]){pl.beam(o.c,pt(u,k*(w/2+.05),y0+1.95),pt(e,k*(w/2+.05),y1+1.95),.14,1);lampAt(d,...pt(u,k*(w/2-.6),y0+9.5),'#ffd9a0',.9);pl.beam('#6c757a',pt(u,k*(w/2-.3),y0+1.5),pt(u,k*(w/2-.3),y0+9.5),.16);}}
   const piers=[19.5,-58];for(let u=s.u0+20;u<U1-20;u+=58)piers.push(u);for(const u of piers){const top=yy(u)-2;if(u<30){for(const v of [-.28,.28]){const q=pt(u,v*w,0);co.cyl(tint('#cfc9bc',.92),q[0],h-5,q[2],1.25,top-h+5,12);}bx(co,tint('#cfc9bc',.95),u,0,top-1.3,2.9,1.4,w*.8);}else{bx(co,tint('#bcb6a8',.9),u,0,W-3,3.2,top-W+3,w*.62);bx(co,tint('#a9a396',.9),u,0,W-3,5.6,4.4,w*.78);}}
   for(let i=0;i<5;i++){const u=U0-9-i*17,y=mix(yy(U0)+1,h-1,(i+.5)/5);bx(co,tint('#c9c4b6',.92-i*.02),u,0,h-7,17.2,y-h+7,w);}
   if(o.low){const ly=o.low===1?u=>mix(W+4.4,W+6.4,smooth((u-s.u0)/60)):u=>yy(u)-7.4;for(let u=s.u0-6;u<U1-20;u+=20){const e=u+20;pl.beam(tint('#b3aea2',.9),pt(u,0,ly(u)),pt(e,0,ly(e)),w*.86,.9);for(const k of [-1,1]){pl.beam(tint(o.c,.9),pt(u,k*w*.43,ly(u)+1),pt(e,k*w*.43,ly(e)+1),.12,.8);lampAt(d,...pt(u+10,k*w*.43,ly(u)+2.4),'#ffe2b4',.6);}}}
   // 물 위로 이어지는 활: 길을 받치는 강철 아치
   if(o.arch){const n=14,span=o.arch===2?64:82;for(let a=s.u0+8;a+span<U1-10;a+=span)for(const k of [-1,1]){const v=k*(w/2+.5);let p=null;for(let i=0;i<=n;i++){const t=i/n,u=a+span*t,q=pt(u,v,yy(u)+1.5+(o.arch===2?10:15)*Math.sin(t*Math.PI)**.9);if(p)pl.beam(o.c,p,q,1.1,1.3);if(i&&i<n)pl.beam(tint(o.c,1.05),pt(u,v,yy(u)+1),q,.28);p=q;}}}
   if(o.truss){const TH=9;for(let u=s.u0;u<U1-20;u+=14)for(const k of [-1,1]){const v=k*w*.2,b=u+14,m=u+7;pl.beam(o.c,pt(u,v,yy(u)+TH),pt(b,v,yy(b)+TH),.7,.8);pl.beam(o.c,pt(u,v,yy(u)+1.4),pt(m,v,yy(m)+TH),.5,.6);pl.beam(o.c,pt(m,v,yy(m)+TH),pt(b,v,yy(b)+1.4),.5,.6);if(k>0)pl.beam(tint(o.c,.9),pt(m,-v,yy(m)+TH),pt(m,v,yy(m)+TH),.35);}}
   if(o.under){for(let u=s.u0-10;u<U1-24;u+=12)for(const k of [-1,1]){const v=k*w*.42,b=u+12,m=u+6,z=q=>yy(q)-2-5*Math.abs(Math.cos((q-s.u0)/58*Math.PI));pl.beam(o.c,pt(u,v,z(u)),pt(b,v,z(b)),.8,.9);pl.beam(o.c,pt(u,v,z(u)),pt(m,v,yy(m)-1.6),.45,.5);pl.beam(o.c,pt(m,v,yy(m)-1.6),pt(b,v,z(b)),.45,.5);}}
   for(let i=0;i<(light?8:14);i++){const u=mix(-70,300,(i+.5)/(light?8:14))+r()*12,v=(r()<.5?-1:1)*w*(.12+r()*.24),q=pt(u,v,yy(u)+1.5);auto(d,q[0],q[1],q[2],ry+(v>0?1:-1)*Math.PI/2,pick(['car','car','van','bus','taxi'],r),pick(CARC,r),true);}
  },{seen:1150});}
 /* 반포의 물줄기: 다리 옆구리에서 강으로 쏟아지는 긴 물줄기. 해가 지면 빛깔이 돈다 */
 {const s=SP.find(s=>s.n==='반포대교');if(s){const f=s.f,N=light?26:44,S=9,g=new T.BufferGeometry(),p=[],u=[],ix=[],Hh=f.h+8.3;let v=0;for(const k of [-1,1])for(let i=0;i<N;i++){const U=s.u0+4+i*(s.BK-s.u0-20)/N,y0=Hh+5*Math.sin(clamp((U-30)/(s.BK-14),0,1)*Math.PI)+.4;for(let j=0;j<=S;j++){const t=j/S,w=.5+t*2.3,out=12.6+15*t,y=mix(y0,W-.3,t*t*.86+t*.14)+1.6*Math.sin(t*Math.PI)*(1-t);for(const e of [-1,1]){p.push(...f.pt(U+e*w,k*out,y));u.push(e*.5+.5+i*.37,t);}if(j<S){ix.push(v,v+1,v+3,v,v+3,v+2);}v+=2;}}
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeBoundingSphere();
   const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{t:{value:0},n:{value:0},k:{value:1}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 u;uniform float t,n,k;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float s(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){float x=fract(u.x),e=smoothstep(0.,.35,x)*smoothstep(1.,.65,x),q=sqrt(u.y),a=s(vec2(u.x*9.,q*7.-t*2.6))*.6+s(vec2(u.x*21.,q*19.-t*5.))*.4;a=smoothstep(.26,.78,a+(1.-u.y)*.28)*e*mix(.95,.55,u.y);vec3 c=mix(vec3(.90,.95,1.),.55+.5*cos(6.28*(u.x*.045+t*.05+vec3(0.,.33,.67))),n);gl_FragColor=vec4(c*mix(1.,1.15,n),a*k*.86);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`});const o=new T.Mesh(g,m);o.renderOrder=7;o.visible=false;scene.add(o);far.push({update(dt,cam,d,now){o.visible=d>s.d-900&&d<s.d+160;m.uniforms.t.value+=dt;m.uniforms.n.value=now.lamp;}});}}
 /* 물에 뜬 세 섬: 꽃봉오리처럼 깎인 유리 지붕 */
 {const d0=3240;big(d0-60,d0+60,c=>{for(const [d,u,R0,H] of [[d0-34,-112,17,13],[d0+14,-128,23,18],[d0+62,-116,14,10]]){const f=frame(C,d),m=B(d,'show'),g=B(d,'glow'),n=10,pr=[[1,0],[1.12,.35],[.86,.72],[.42,1]],pt=(i,[r,y])=>{const a=i/n*TAU,k=i%2?1:.84;return f.pt(u+Math.cos(a)*R0*r*k,Math.sin(a)*R0*r*k*1.15,W+1.2+y*H);};const q0=f.pt(u,0,0);m.cyl('#c9ccc8',q0[0],W-1.5,q0[2],R0*1.25,2.6,20);
   for(let i=0;i<n;i++)for(let j=0;j<3;j++){const q=[pt(i+1,pr[j]),pt(i,pr[j]),pt(i,pr[j+1]),pt(i+1,pr[j+1])],ctr=f.pt(u,0,W+H*.3),c0=[0,1,2].map(e=>(q[0][e]+q[2][e])/2-ctr[e]),l=Math.hypot(...c0),nn=c0.map(v=>v/l),gg=(i+j)%3===0;m.quad(...q,nn,QU,tint(['#8fb7c9','#a9c9d4','#739fb5'][(i+j)%3],.95));if(gg){const s=.06,w=q.map((v,e)=>v.map((x,a)=>mix(x,(q[0][a]+q[2][a])/2,.12)+nn[a]*s));g.quad(...w,nn,QU,[.34,.30,.22]);}}
   const t=pt(0,[0,1]);m.quad(...[0,1,2,3].map(i=>pt((i*2.5+1)%n,pr[3])).reverse(),[0,1,0],QU,'#c4d8de');for(let i=0;i<8;i++){const a=i/8*TAU;lampAt(d,...f.pt(u+Math.cos(a)*R0*1.2,Math.sin(a)*R0*1.2,W+1.6),['#8fd0ff','#ffd28a','#d79bff'][i%3],.8);}void t;}
  // 섬으로 건너가는 다리
  const f=frame(C,d0),m=B(d0,'show');for(const v of [-26,18]){let p=null;for(let i=0;i<=6;i++){const u=mix(-54,-112,i/6),q=f.pt(u,v,mix(W+4,W+2.2,i/6));if(p)m.beam('#d9d6cc',p,q,3,.4);p=q;}}});}
 sail('cruise',2700,-150,5);sail('small',2100,-120,6);sail('small',3650,-140,-5);sail('cruise',4250,-170,-5);sail('small',4600,-110,5);sail('small',11900,-130,4);sail('cruise',18400,-150,5);sail('small',19100,-120,-5);
 /* ---------- 강가의 둔치: 자전거길, 가로등, 억새, 나온 사람 ---------- */
 const reed=(d,x,y,z,s,r)=>{const m=B(d,'plain'),n=light?4:7;for(let i=0;i<n;i++){const a=r()*TAU,o=r()*.55*s,lean=(.18+r()*.4)*s,h=(1.25+r()*.75)*s,w=.10*s,c=Math.cos(a),q=Math.sin(a),x0=x+c*o,z0=z+q*o,tx=x0+c*lean,tz=z0+q*lean,px=-q*w,pz=c*w,st=tint(r()<.6?'#a98f54':'#8a8a4c',.75+r()*.35),pl=tint('#e3d3ab',.8+r()*.3),k=.72,mx=mix(x0,tx,k),mz=mix(z0,tz,k),my=y+h*k;for(const e of [1,-1]){m.quad([x0-px*e,y,z0-pz*e],[x0+px*e,y,z0+pz*e],[mx+px*.5*e,my,mz+pz*.5*e],[mx-px*.5*e,my,mz-pz*.5*e],[0,.8,0],QU,st);m.quad([mx-px*1.1*e,my,mz-pz*1.1*e],[mx+px*1.1*e,my,mz+pz*1.1*e],[tx+px*.35*e,y+h,tz+pz*.35*e],[tx-px*.35*e,y+h,tz-pz*.35*e],[0,.9,0],QU,pl);}}};
 SIGHTS.push((a,b)=>{const r=X.R;if(C.typeAt((a+b)/2)!=='express')return;const ok=d=>C.typeAt(d)==='express'&&!at(d).tunnel&&!C.cut(d)&&C.apart(d)>11&&!SP.some(s=>Math.abs(s.d-d)<5),E=d=>at(d).half+MG+.8+C.apart(d)+1;
  const Y=(d,o)=>{const [x,z,h]=P(d,o);return C.height(x,z)-h+.12;};
  sweep('plain',a,b,8,p=>[[-(E(p.d)+9.4),Y(p.d,-(E(p.d)+7))],[-(E(p.d)+5),Y(p.d,-(E(p.d)+7))]],'#8a4a3c',{skip:d=>!ok(d)||Y(d,-(E(d)+7))+at(d).h<W+.6});
  for(const d of grid(a,b,38,9)){if(!ok(d))continue;const u=-(E(d)+3.8),[x,z]=P(d,u),y=C.height(x,z);if(y<W+.5)continue;B(d,'plain').cyl('#5d666b',x,y,z,.08,4.6,6,.06);B(d,'glow').box('#ffe0b0',x,y+4.5,z,.34,.26,.34,0);lampAt(d,x,y+4.5,z,'#ffe0b0',.7);}
  for(const d of grid(a,b,light?5:2.8)){if(!ok(d)||r()<.3)continue;const u=-(E(d)+mix(11,34,r())),[x,z]=P(d+r()*2,u),y=C.height(x,z);if(y<W-.2)continue;for(let i=0;i<2;i++)reed(d,x+i*(r()-.5)*2,y-.05,z+i*(r()-.5)*2,1+r()*.8,r);}
  for(const d of grid(a,b,light?16:9)){if(!ok(d)||r()<.3)continue;const [x,z]=P(d,-(E(d)+5.4+r()*3.6)),y=C.height(x,z)+.1;if(y<W+.5)continue;person(B(d,'folk'),x,y,z,ryOf(at(d))+(r()<.5?0:Math.PI),{pose:'walk'});}});
 const rooms=roomsOf({...X,pick,side}),sam=samsung({...X,big:TL.big,sign:TL.sign,pick,side});sights({...X,big:TL.big,sign:TL.sign});finishGate({...X,big:TL.big,sign:TL.sign});void rooms;void sam;void train;void plant;void hold;void LM;void Q;
 return {BIGS:TL.BIGS,showK:X.showK};
}
/* ---------- 삼성동 지하 광장 ---------- */
function roomsOf(X){
 const {scene,C,M,B,P,at,far,SIGHTS,lampAt,sweep,light,ryOf,person,auto,CARC,MG,grid,pick,side}=X,px=light?512:1024;
 // 책이 꽂힌 벽. 가로 12m, 세로는 벽 밑에서 꼭대기까지. 글씨는 쓰지 않는다
 M.books=new T.MeshBasicMaterial({vertexColors:true,fog:false,map:K.texture(K.canvas(px,px,g=>{const r=K.seeded(31),R=9,C0=8,w=px/C0,h=px/R,CO=['#a8402f','#d9a441','#2f5f7f','#efe6d0','#5a7d4f','#7a4f7f','#d97a4a','#39424a','#c9b489','#8fb0b8','#e9c9b4','#b5523f','#f4efe2','#4a6b8f'];g.fillStyle='#3a2616';g.fillRect(0,0,px,px);for(let j=0;j<R;j++)for(let i=0;i<C0;i++){const x0=i*w+w*.035,y0=j*h+h*.10,W=w*.93,H=h*.80,q=g.createLinearGradient(0,y0,0,y0+H);q.addColorStop(0,'#f2c884');q.addColorStop(.35,'#a8743c');q.addColorStop(1,'#5a3a1e');g.fillStyle=q;g.fillRect(x0,y0,W,H);let x=x0+2;const k=r();while(x<x0+W-4){const bw=W*(.022+r()*.045),bh=H*(.58+r()*.34),c=CO[Math.floor(r()*CO.length)];if(r()<.05){x+=W*.07;continue;}g.fillStyle=c;if(k<.12&&r()<.5){for(let n=0;n<4;n++){g.fillStyle=CO[Math.floor(r()*CO.length)];g.fillRect(x,y0+H-(n+1)*H*.09,W*.22,H*.085);}x+=W*.24;continue;}g.fillRect(x,y0+H-bh,bw,bh);g.fillStyle='rgba(255,246,220,.34)';g.fillRect(x+bw*.2,y0+H-bh*(.72+r()*.15),bw*.6,bh*.05);g.fillStyle='rgba(20,10,4,.34)';g.fillRect(x+bw*.84,y0+H-bh,bw*.16,bh);x+=bw+.6;}
    g.fillStyle='rgba(255,214,140,.85)';g.fillRect(x0,y0,W,Math.max(1,h*.02));g.fillStyle='#8a5a30';g.fillRect(i*w,j*h+h*.90,w,h*.10);g.fillStyle='#b98048';g.fillRect(i*w,j*h+h*.90,w,h*.025);g.fillStyle='#7a4e28';g.fillRect(i*w-w*.018,j*h,w*.05,h);}}),{})});
 // 유리 굴 밖의 깊은 물. 물빛 무늬와 내려오는 빛줄기를 계산한다
 const sea=new T.ShaderMaterial({uniforms:{t:{value:0}},vertexColors:true,vertexShader:'varying vec2 u;varying vec3 w,c;void main(){u=uv;c=color;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
  fragmentShader:`varying vec2 u;varying vec3 w,c;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){float a=n(vec2(u.x*.13+t*.05,u.y*3.-t*.08)),b=n(vec2(u.x*.28-t*.07,u.y*6.+t*.1)),r=abs(a-b),ca=smoothstep(.16,.0,r)*u.y,ray=pow(n(vec2(u.x*.16+u.y*.5,t*.07)),3.)*smoothstep(.1,1.,u.y);vec3 k=c*(.86+.3*a)+vec3(.20,.46,.52)*ca*.32+vec3(.30,.62,.66)*ray*.7;gl_FragColor=vec4(k,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`});M.deep=sea;
 M.lit2=new T.MeshBasicMaterial({vertexColors:true,fog:false});
 // 물결처럼 일렁이는 바닥의 빛
 const wallAt=(d,W0,H0,c)=>{const p=at(d),r=p.half+MG+.5,ry=ryOf(p),m=B(d,'lit2');for(const s of [-1,1]){const [x,z]=P(d,s*(r+(W0-r)/2));m.box(c,x,p.h-.1,z,W0-r,H0,.7,ry);}const [x,z]=P(d,0);m.box(c,x,p.h+5.6,z,r*2+.2,H0-5.6,.7,ry,{bottom:true});for(const e of [-.42,.42]){const a=P(d,-r),b=P(d,r),y=p.h+5.62,ux=p.tx*e,uz=p.tz*e;B(d,'glow').beam([2.2,1.7,1.0],[a[0]+ux,y,a[1]+uz],[b[0]+ux,y,b[1]+uz],.12);for(const q of [a,b])B(d,'glow').beam([2.2,1.7,1.0],[q[0]+ux,p.h,q[1]+uz],[q[0]+ux,y,q[1]+uz],.12);}};
 const curb=(a,b,c,g)=>{for(const s of [-1,1]){const pf=side(s);sweep('lit2',a,b,4,pf(p=>[[p.half+MG,0],[p.half+MG+.04,.42],[p.half+MG+.5,.46],[p.half+MG+.54,.1]]),c);sweep('glow',a,b,4,pf(p=>[[p.half+MG-.02,.30],[p.half+MG-.01,.38]]),g);}};
 const spot=(d,o,y,w,h,c)=>{const p=at(d),ry=ryOf(p),[x,z]=P(d,o),s=Math.sin(ry),k=Math.cos(ry),q=(a,b)=>[x+a*k+b*s,z-a*s+b*k];B(d,'tpool').flat([q(-w/2,h/2),q(w/2,h/2),q(w/2,-h/2),q(-w/2,-h/2)],p.h+y,c);};
 SIGHTS.push((a,b)=>{
  /* 책벽 광장: 두 벽이 위로 갈수록 머리 위로 휘어 온다 */
  {const [A0,E0]=ROOM.book,A=Math.max(a,A0),E=Math.min(b,E0);if(E>A){const HW=23,HH=10.2;
    const cs=[[HW,0],[HW,3.4],[HW-.2,6.2],[HW-1.6,8.2],[HW-4.6,9.6],[HW-8.6,10.2]],V0=[0,.33,.60,.80,.95,1.1],lum=[.98,1,.94,.88,.78,.66];
    for(const s of [-1,1]){const pf=side(s);sweep('books',A,E,3,pf(()=>cs),(d,i)=>{const k=s>0?i:cs.length-2-i,v=lum[k]*(.92+.08*Math.cos((d-A0)/12*TAU));return [v*1.05,v,v*.94];},{uv:(d,e,i)=>{const k=s>0?i:cs.length-2-i,q=(x,j)=>[x/12,V0[j]];return s>0?[...q(d,k),...q(d,k+1),...q(e,k+1),...q(e,k)]:[...q(d,k+1),...q(d,k),...q(e,k),...q(e,k+1)];}});
      // 바닥: 나무 마루와 융단
      sweep('lit2',A,E,2,pf(p=>[[p.half+MG+.5,.12],[16.4,.12],[20.6,.12],[HW,.12]]),(d,i)=>{const k=s>0?i:2-i,v=.86+K.noise((d/2|0)*1.7+k*9,s*3,997,7)*.2;return k===1?[.34*v,.11*v,.08*v]:[.40*v,.25*v,.13*v];});
      // 벽 가운데의 발코니와 난간
      sweep('lit2',A,E,4,pf(()=>[[HW-2.6,4.35],[HW-2.6,4.05],[HW,4.05]].reverse()),d=>tint('#5a3a1e',.9));sweep('lit2',A,E,4,pf(()=>[[HW,4.36],[HW-2.6,4.36]].reverse()),tint('#9a6a3a',.8));sweep('glow',A,E,4,pf(()=>[[HW-2.62,4.04],[HW-2.62,4.14]].reverse()),[1.7,1.15,.5]);
      sweep('glow',A,E,4,pf(()=>[[HW-2.6,5.34],[HW-2.6,5.42]].reverse()),[.62,.42,.20]);for(const d of grid(A,E,4,1)){const [x,z,h]=P(d,s*(HW-2.6));B(d,'lit2').cyl('#3a2616',x,h+4.35,z,.05,1,5);}}
    // 천장: 둥근 등과 나무 살
    sweep('lit2',A,E,2,()=>[[HW-8.6,10.2],[0,10.5],[-HW+8.6,10.2]],d=>(d/2|0)%2?tint('#6b4526',.8):tint('#8a5c34',.8));
    for(const d of grid(A,E,15,6)){const p=at(d),ry=ryOf(p),[x,z,h]=P(d,0);for(const [o,R0] of [[0,2.3],[-8.5,1.5],[8.5,1.5]]){const [u,v]=P(d+(o?7:0),o);B(d,'glow').cyl([2.5,2.05,1.35],u,h+(o?9.0:9.7),v,R0,.12,18);B(d,'lit2').cyl('#3a2616',u,h+(o?9.1:9.8),v,R0+.18,.16,18);}spot(d,0,.1,18,16,tint('#ffdca6',.75));void x;void z;void ry;}
    curb(A,E,tint('#4a2f1a',1),[1.6,1.05,.45]);
    const r=K.seeded(A|0);
    for(const d of grid(A,E,light?13:9,4))for(const s of [-1,1]){const o=s*(13.6+r()*1.2),[x,z,h,p]=P(d,o),m=B(d,'lit2'),ry=ryOf(p);// 읽는 책상과 등
      if((d/9|0)%3<2){m.box('#a9743c',x,h+.84,z,1.5,.1,3.4,ry);for(const e of [-1.3,1.3]){const [u,v]=P(d+e,o);m.box('#4a2f1a',u,h+.12,v,.9,.72,.1,ry);}for(const e of [-.9,.9]){const [u,v]=P(d+e,o);B(d,'glow').cyl([2.3,1.7,.8],u,h+1.36,v,.18,.16,8,.09);m.cyl('#3a2616',u,h+.94,v,.03,.44,5);m.box(pick(['#c9523f','#efe6d0','#2f5f7f'],r),u+.24,h+.94,v,.3,.07,.42,ry+r());}for(const e of [-1,1])if(r()<.75)person(B(d,'folk'),...(q=>[q[0],h+.12,q[1]])(P(d+e*1.1,o+s*1.15)),ry+(s>0?-1:1)*Math.PI/2,{pose:'stand'});}
      else{m.cyl('#d9d2c2',x,h+.12,z,.85,.7,14,1);for(let i=0;i<6;i++){const a2=i/6*TAU;B(d,'plain').add(LEAF,i%2?'#6f9a4a':'#83ad55',new T.Matrix4().compose(new T.Vector3(x+Math.cos(a2)*.5,h+1.5+(i%3)*.35,z+Math.sin(a2)*.5),new T.Quaternion().setFromEuler(new T.Euler(0,a2,.5)),new T.Vector3(.75,1.1,.75)));}}
      if(r()<.8){const [u,v]=P(d+r()*6,s*(17.2+r()*2.8));person(B(d,'folk'),u,h+.13,v,ry+(r()<.5?0:Math.PI),{pose:'walk'});}if(r()<.8){const [u,v]=P(d+r()*6,s*(21.5));person(B(d,'folk'),u,h+4.37,v,ry-s*Math.PI/2,{pose:r()<.4?'photo':'stand'});}}
    for(const d of [A0+1,E0-1])if(d>=a&&d<b)wallAt(d,HW+.5,10.6,tint('#5a3a22',.9));}}
  /* 물고기 굴: 둥근 유리 밖으로 물이 차 있고, 바닥에는 산호가 자란다 */
  {const [A0,E0]=ROOM.sea,A=Math.max(a,A0),E=Math.min(b,E0);if(E>A){const n=10,sh=Array.from({length:n+1},(_,i)=>{const t=i/n*Math.PI;return [Math.cos(t)*27,-.6+Math.sin(t)**.8*12.1];});
    sweep('deep',A,E,6,()=>sh,(d,i)=>{const y=(sh[i][1]+sh[i+1][1])/2/12,k=smooth(y);return [mix(.004,.07,k),mix(.045,.36,k),mix(.085,.46,k)];},{uv:(d,e,i)=>{const y=j=>clamp(sh[j][1]/11.5,0,1);return [d,y(i),d,y(i+1),e,y(i+1),e,y(i)];}});
    const r=K.seeded(A*3|0),pt=(t,R1=0)=>[Math.cos(t)*(12.2+R1),.5+Math.sin(t)*(8.3+R1)];
    for(const s of [-1,1]){sweep('lit2',A,E,4,side(s)(()=>[[12.5,.1],[17,.5],[22,.25],[27,1.4]]),(d,i)=>{const v=.8+K.noise(d*.3,i+s*4,997,7)*.5;return [.16*v,.26*v,.24*v];});
     for(const d of grid(A,E,light?4.6:2.6)){const o=s*(13.8+r()*10),[x,z,h]=P(d,o),k=r(),c=pick(['#d9587a','#e9843a','#c9a03f','#8f6fd0','#4fae9a','#e7c6d0'],r),y=h+.3,m=B(d,'lit2');if(k<.4)for(let i=0;i<4;i++){const a2=r()*TAU,l=.7+r()*1.5;m.beam(tint(c,.34+r()*.3),[x,y,z],[x+Math.cos(a2)*l*.5,y+l,z+Math.sin(a2)*l*.5],.16);}else if(k<.72)m.add(LEAF,tint(c,.38),new T.Matrix4().compose(new T.Vector3(x,y+.2,z),new T.Quaternion(),new T.Vector3(1+r(),.7+r()*.6,1+r())));else for(let i=0;i<(light?4:6);i++){/* 물살에 휘어 끝이 가늘어지는 해초 */const l=2.2+r()*3.6,n=4,a2=r()*TAU,bx=x+Math.cos(a2)*r()*1.1,bz=z+Math.sin(a2)*r()*1.1,cc=.75+r()*.6,sw=.5+r()*.6,ph=r()*6;let q=[bx,y,bz];for(let j=1;j<=n;j++){const t=j/n,w=[bx+Math.sin(ph+t*3)*sw*t,y+l*t,bz+Math.cos(ph+t*2.4)*sw*t];m.beam([.04*cc+.03*t,.20*cc+.10*t,.10*cc],q,w,.09,.34*(1-t*.72));q=w;}}}}
    // 유리를 받치는 둥근 테와 길이 방향의 살
    for(const d of grid(A,E,12.5,A0+4)){let q=null;const g=(d/12.5|0)%3===0;for(let i=0;i<=14;i++){const [o,y]=pt(i/14*Math.PI),[x,z,h]=P(d,o),w=[x,h+y,z];if(q)B(d,'lit2').beam(g?'#9fc9d4':'#6fa9b8',q,w,g?.34:.2,g?.5:.26);q=w;}}
    for(const t of [.3,.9,Math.PI/2,Math.PI-.9,Math.PI-.3]){const [o,y]=pt(t),[o2,y2]=pt(t+.012);sweep('lit2',A,E,4,()=>[[o,y],[o2,y2+.06]],[.34,.62,.70]);}
    for(const d of grid(A,E,13,5))spot(d,0,.1,24,15,tint('#7fe0f0',.62));curb(A,E,[.05,.16,.20],[.25,1.35,1.7]);
    for(const s of [-1,1])for(const d of grid(A,E,light?16:10,3))if(r()<.5){const [x,z,h,p]=P(d,s*11.35);void p;void x;void z;void h;}
    for(const d of [A0+1,E0-1])if(d>=a&&d<b)wallAt(d,27.5,11.6,tint('#1f6f86',.8));}}
  /* 주차장: 낮은 천장, 색을 칠한 기둥, 빼곡히 선 차 */
  {const [A0,E0]=ROOM.park,A=Math.max(a,A0),E=Math.min(b,E0);if(E>A){const HW=26,H=5.5,COL=['#e9a53a','#3f8fbf','#5fae6a','#d9604a'],zone=d=>Math.floor((d-A0)/68)%4,r=K.seeded(A*7|0);
    sweep('lit2',A,E,4,()=>[[HW,0],[HW,1.2],[HW,1.5],[HW,H],[-HW,H],[-HW,1.5],[-HW,1.2],[-HW,0]],(d,i)=>i===1||i===5?tint(COL[zone(d)],.62):i===3?[.20,.205,.215]:[.44,.44,.43].map(v=>v*(i===0||i===6?.8:1)));
    for(const s of [-1,1])sweep('lit2',A,E,4,side(s)(p=>[[p.half+MG,.06],[18,.06],[HW,.06]]),(d,i)=>{const v=.9+K.noise(d*.4,s*5+i,997,7)*.18;return [.25*v,.27*v,.29*v];});
    for(const d of grid(A,E,16.8,A0+5)){const p=at(d),ry=ryOf(p),z0=zone(d),c=COL[z0];
      for(const s of [-1,1]){const [x,z,h]=P(d,s*(p.half+MG+.75)),m=B(d,'lit2');m.box([.40,.40,.39],x,h,z,.9,H,.9,ry);m.box(tint(c,.8),x,h+.9,z,.94,1.3,.94,ry);for(let i=0;i<4;i++)m.box(i%2?[.05,.05,.05]:[.85,.62,.06],x,h+i*.2,z,.95,.2,.95,ry);
        // 서 있는 차: 기둥 사이마다 두 대
        for(const e of [2.7,5.6,8.4,11.2,14]){if(r()<(light?.3:.16))continue;const [u,v]=P(d+e,s*(16.6+r()*.5));auto(d,u,h+.08,v,ry+(r()<.5?1:-1)*Math.PI/2,r()<.18?'van':'car',pick(CARC,r),false);if(!light||r()<.18){const [u2,v2]=P(d+e,s*22.9);if(r()<.75)auto(d,u2,h+.08,v2,ry+Math.PI/2,'car',pick(CARC,r),false);}}
        for(const e of [1.35,4.15,7,9.8,12.6,15.4]){const [u,v]=P(d+e,s*16.6);m.box([.78,.78,.74],u,h+.065,v,.1,.01,0.0001+5,ry+Math.PI/2);}
}
      const [x,z,h]=P(d,0);B(d,'lit2').box([.185,.19,.20],x,h+H-.75,z,HW*2,.75,.5,ry,{bottom:true});}
    // 천장의 등은 끊기지 않는 줄이라 빠르게 달려도 깜박이지 않는다
    for(const o of [-15,-5,5,15])sweep('glow',A,E,8,()=>[[o+.1,H-.8],[o-.1,H-.8]],[1.75,1.9,2.0]);sweep('tpool',A,E,8,()=>[[10,.1],[0,.1],[-10,.1]],tint('#dcecff',.3));
    for(const [o,c,w] of [[-8.2,'#b5452f',.16],[-7.7,'#c9ccc8',.12],[8,'#3f7fa0',.2],[7.5,'#c9a03f',.1]])sweep('lit2',A,E,8,()=>[[o+w,H-.9],[o+w,H-.9-w*2],[o-w,H-.9-w*2],[o-w,H-.9]].reverse(),tint(c,.5));
    // 벽의 큰 구역 글자와 바닥의 화살표
    for(let i=0;i<4;i++){const d=A0+34+i*68;if(d<a||d>=b||d>E0-6)continue;const t=K.sign('ABCD'[i],{w:128,h:128,bg:COL[i],fg:'#fff',size:104});for(const s of [-1,1]){const p=at(d),[x,z,h]=P(d,s*(HW-.06)),g=new T.Mesh(new T.PlaneGeometry(2.6,2.6),new T.MeshBasicMaterial({map:t,color:'#bdbdbd',fog:false}));g.userData.own=1;g.position.set(x,h+3.4,z);g.rotation.y=ryOf(p)+(s>0?-1:1)*Math.PI/2+Math.PI*0;X.chunkAdd(d,g);}}
    curb(A,E,[.42,.42,.40],[1.1,.85,.2]);for(const d of [A0+1,E0-1])if(d>=a&&d<b)wallAt(d,HW+.5,8.2,[.36,.36,.36]);}}});
 /* 헤엄치는 물고기: 가까이 왔을 때만 움직인다 */
 {const fish=(()=>{const m=new Mesher(),b=[[0,0,.5],[0,.2,.12],[0,-.16,.1],[.09,0,.1],[-.09,0,.1],[0,0,-.34],[0,.17,-.56],[0,-.15,-.56]],tri=(i,j,k,c)=>{const q=[b[i],b[j],b[k]],n=J0.norm3(...q);m.quad(q[0],q[1],q[2],q[2],[q[0][0]+q[1][0]+q[2][0]>0?1:-1,.3,0],QU,c);void n;};for(const s of [3,4]){tri(0,1,s,[1,1,1]);tri(0,s,2,[.8,.8,.8]);tri(1,5,s,[.9,.9,.9]);tri(s,5,2,[.7,.7,.7]);}tri(5,6,7,[1,1,1]);return m.geometry();})(),N=light?130:260,mt=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}),im=new T.InstancedMesh(fish,mt,N),r=K.seeded(9),L=[],[A,E]=ROOM.sea,CO=['#ffb84a','#ff7a4a','#8fd6ff','#f2f2ea','#ffe06a','#c98fff'];
   for(let i=0;i<N;i++){const sc=Math.floor(i/13),q=K.seeded(sc*13+5),o=(sc%2?1:-1)*(14.5+q()*6),y=2+q()*6.4,top=sc%4===3;L.push({d:A+16+q()*(E-A-32)+r()*9,o:top?(r()-.5)*12:o+(r()-.5)*4,y:top?9.3+r()*1.2:y+(r()-.5)*2,v:(q()<.5?-1:1)*(1.1+q()*1.2),p:r()*9,s:(1.1+q()*1.1)*(sc%6===5?1.7:1),c:new T.Color(CO[sc%6]).multiplyScalar(.55+r()*.35)});im.setColorAt(i,L[i].c);}
   im.frustumCulled=false;im.visible=false;scene.add(im);const m=new T.Matrix4(),qn=new T.Quaternion(),eu=new T.Euler(),ps=new T.Vector3(),sc=new T.Vector3();let t=0;
   // 천천히 머리 위를 지나는 큰 가오리와 고래상어
   const whale=(()=>{const g=new Mesher(),n=12,k=18,prof=[[0,0],[.25,.75],[.7,1.1],[1.4,1.34],[2.4,1.5],[3.4,1.52],[4.4,1.42],[5.4,1.22],[6.4,.95],[7.4,.66],[8.4,.38],[9.6,.1]];for(let j=0;j<prof.length-1;j++)for(let i=0;i<k;i++){const P0=(j,i)=>{const a=i/k*TAU,[z,R0]=prof[j];return [Math.cos(a)*R0*1.15,Math.sin(a)*R0*.86,4-z];},q=[P0(j,i),P0(j,i+1),P0(j+1,i+1),P0(j+1,i)],a=(i+.5)/k*TAU,up=Math.sin(a);g.quad(...q,[Math.cos(a),up,0],QU,(f=>[mix(.24,.07,f),mix(.44,.20,f),mix(.50,.27,f)].map(v=>v*(up>.15&&(i*5+j*3)%4===0?1.9:1)))(smooth((up+.45)/.9)));}for(const s of [-1,1]){const q=[[s*1.2,-.3,1.6],[s*4,-.8,-.2],[s*3.6,-.8,-1],[s*1.3,-.3,.2]];g.quad(...q,[0,1,0],QU,[.13,.24,.30]);g.quad(...q.slice().reverse(),[0,-1,0],QU,[.20,.38,.44]);}for(const e of [1,-1]){const q=[[0,.1,-4.6],[0,2.2,-7],[0,1.6,-7.2],[0,-.2,-5.6]],w=[[0,-.1,-5],[0,-1.5,-6.6],[0,-1.2,-6.9],[0,0,-5.8]],f=[[0,1.1,0],[0,2.3,-1.5],[0,2.2,-1.9],[0,1.1,-1.3]];for(const u of [q,w,f])g.quad(...(e>0?u:u.slice().reverse()),[e,0,0],QU,[.14,.25,.31]);}void n;return new T.Mesh(g.geometry(),new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide}));})();
   whale.visible=false;whale.rotation.order='YXZ';scene.add(whale);
   far.push({update(dt,cam,d){const on=d>A-240&&d<E+12;im.visible=whale.visible=on;if(!on)return;t+=dt;sea.uniforms.t.value=t;for(let i=0;i<N;i++){const f=L[i],q=f.d+((t*f.v+f.p*3)%24)-12*Math.sign(f.v),p=at(q),o=f.o+Math.sin(t*.7+f.p)*.5;ps.set(p.x-p.tz*o,p.h+f.y+Math.sin(t*1.3+f.p)*.25,p.z+p.tx*o);eu.set(0,Math.atan2(p.tx,p.tz)+(f.v<0?Math.PI:0)+Math.sin(t*6+f.p*7)*.16,0);qn.setFromEuler(eu);sc.setScalar(f.s);im.setMatrixAt(i,m.compose(ps,qn,sc));}im.instanceMatrix.needsUpdate=true;
     {const q=A+44+((t*3.2)%(E-A-80)),p=at(q),o=-15+Math.sin(t*.2)*.8;whale.scale.setScalar(1.25);whale.position.set(p.x-p.tz*o,p.h+7.2+Math.sin(t*.4)*.5,p.z+p.tx*o);whale.rotation.set(Math.sin(t*.4+1)*.05,Math.atan2(p.tx,p.tz),Math.sin(t*.5)*.06);}}});}
}
const LEAF=new T.SphereGeometry(.5,7,5);
/* ---------- 삼성동의 지상: 큰 전시장과 높은 무역 건물, 빛나는 벽 ---------- */
function samsung(X){const {C,B,P,at,LM,lampAt,ryOf,big,light,far,M}=X,lm=n=>LM.find(l=>l.name===n);
 const local=(l,turn=0)=>{const p=at(l.d),a=Math.atan2(p.tx,p.tz)+turn,s=Math.sin(a),c=Math.cos(a),y=Math.max(C.height(l.x,l.z),p.h-1);/* a 길 방향, b 길에서 멀어지는 쪽 */const e=l.off<0?-1:1;return {y,ry:a,pt:(u,b,h)=>[l.x+s*u-c*e*b,y+h,l.z+c*u+s*e*b],ax:[s,0,c],out:[-c*e,0,s*e]};};
 {const l=lm('전시장');if(l)big(l.d-60,l.d+60,c=>{const {pt,ry,y}=local(l),m=B(l.d,'show'),g=B(l.d,'glow'),co=B(l.d,'conc'),L=112,DD=58,H=25,bx=(mm,cc,u,b,h,w,hh,dd)=>{const q=pt(u,b,h);mm.box(cc,q[0],q[1],q[2],dd,hh,w,ry,{bottom:true});};
   bx(co,'#bdb8ab',0,0,-4,L+14,4.5,DD+20);bx(m,'#31424e',0,0,.5,L,H-3,DD);
   // 길을 보는 유리 벽: 기울어진 은빛 살과 안의 불빛
   const F=-DD/2;for(let i=0;i<=L/4;i++){const u=-L/2+i*4;m.beam('#dfe5e7',pt(u,F-.4,.5),pt(u+(i%2?2:-2)*0,F-3.2,H-1),.28,.5);}for(let j=0;j<5;j++){const h=3+j*4.4,b=F-.5-h/H*2.8;m.beam('#c9d2d6',pt(-L/2,b,h),pt(L/2,b,h),.22,.3);for(let i=0;i<L/4;i++){const k=((i*7+j*5)%11)/11,u=-L/2+2+i*4;const q=[pt(u-1.8,b+.35,h+.3),pt(u+1.8,b+.35,h+.3),pt(u+1.8,b+.1,h+4),pt(u-1.8,b+.1,h+4)];g.quad(...q,[0,0,1],QU,[.10+.10*k,.15+.10*k,.19+.08*k]);g.quad(...q.slice().reverse(),[0,0,1],QU,[.10+.10*k,.15+.10*k,.19+.08*k]);}}
   // 물결처럼 솟은 긴 지붕
   const n=28,f=t=>H+3.5*Math.sin(t*Math.PI)+1.6*Math.sin(t*Math.PI*3);for(let i=0;i<n;i++){const t0=i/n,t1=(i+1)/n,u0=(t0-.5)*(L+12),u1=(t1-.5)*(L+12),q=[pt(u0,F-9,f(t0)),pt(u1,F-9,f(t1)),pt(u1,DD/2+4,f(t1)-3),pt(u0,DD/2+4,f(t0)-3)];for(const w of [q,q.slice().reverse()])m.quad(...w,[0,w===q?1:-1,0],QU,tint(i%2?'#e9eceb':'#d6dcdd',w===q?1:.8));m.beam('#f4f6f5',pt(u0,F-9,f(t0)),pt(u1,F-9,f(t1)),.5,1.3);g.beam([.5,.62,.7],pt(u0,F-8.6,f(t0)-.8),pt(u1,F-8.6,f(t1)-.8),.1,.1);}
   for(let i=0;i<7;i++){const u=-L/2+6+i*(L-12)/6;m.beam('#eef1f0',pt(u,F-7.5,0),pt(u,F-8,f((u+L/2)/L)-.6),.7);}
   // 앞마당: 계단과 깃발, 사람을 모으는 넓은 차양
   for(let i=0;i<5;i++)bx(co,tint('#cfcabd',1-i*.03),0,F-10-i*1.2,-.9-i*.3,60,1.3,1.3);for(let i=-4;i<5;i++){const q=pt(i*7,F-15,0);m.cyl('#e6e9e8',q[0],q[1]-1,q[2],.09,9,6);const w=pt(i*7+.9,F-15,6.4);m.box(['#3f7fb5','#e9843a','#5fae6a','#d9587a'][(i+4)%4],w[0],w[1],w[2],.05,2.4,1.5,ry);}
   for(let i=0;i<8;i++)lampAt(l.d,...pt(-L/2+i*16,F-9,6),'#dff0ff',.8);void y;});}
 {const l=lm('무역탑');if(l)big(l.d-30,l.d+30,c=>{const {pt,ry}=local(l),m=B(l.d,'show'),g=B(l.d,'glow'),bx=(mm,cc,u,b,h,w,hh,dd)=>{const q=pt(u,b,h);mm.box(cc,q[0],q[1],q[2],dd,hh,w,ry);};
   // 계단처럼 위로 갈수록 좁아지는 푸른 유리 건물
   const S=[[-13,0,26,150],[3,0,10,172],[14,0,12,126],[23,0,8,92]];for(const [n,[u,b,w,h]] of S.entries()){bx(m,n%2?'#46667a':'#3d5a6c',u,b,-3,w,h+3,30);for(let j=0;j<h/3.6;j++)bx(m,(j+n)%6===5?'#a9bcc5':'#6f8fa0',u,b,1+j*3.6,w+.2,(j+n)%6===5?.9:.5,30.2);for(let i=0;i<=w/3;i++)bx(m,'#8fa9b6',u-w/2+i*3,b,0,.22,h,30.5);for(let i=0;i<=10;i++)for(const e of [-1,1]){const q=pt(u+e*(w/2+.1),-15+i*3,0);m.box('#8fa9b6',q[0],q[1],q[2],.22,h,.22,ry);}bx(m,'#c9d3d6',u,b,h,w+.8,1.6,30.8);}
   lampAt(l.d,...pt(3,0,175),'#ff5040',1.6);for(let i=0;i<9;i++)lampAt(l.d,...pt(-26,-15,10+i*16),'#9fd0ff',.5);},{seen:1400,ahead:1500});}
 /* 길모퉁이의 빛나는 벽: 파도가 밀려오는 커다란 화면. 글씨와 상표는 없다 */
 {const d=5610,mt=new T.ShaderMaterial({uniforms:{t:{value:0},k:{value:1}},side:T.DoubleSide,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 u;uniform float t,k;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
   void main(){vec2 p=vec2(u.x*3.,u.y);float s=.34+.16*sin(p.x*2.1+t*.5)+.10*sin(p.x*4.7-t*.8)+.05*n(vec2(p.x*9.,t)),d=p.y-s;vec3 c=mix(vec3(.02,.10,.22),vec3(.10,.42,.62),smoothstep(-.4,0.,d));c=mix(c,vec3(.86,.95,1.),smoothstep(.05,0.,abs(d+.012))*.8);c=mix(c,mix(vec3(.05,.13,.26),vec3(.24,.42,.60),u.y),smoothstep(.0,.03,d));float f=n(vec2(p.x*26.,p.y*26.-t*1.4));c+=vec3(.5,.6,.65)*smoothstep(.70,.9,f)*smoothstep(.14,0.,abs(d-.03))*.8;gl_FragColor=vec4(c*k,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   }`});
  big(d-10,d+10,c=>{const p=at(d),m=B(d,'show'),ry=ryOf(p),W0=40,H0=21,DP=22,o=-(p.half+22+DP/2),y=p.h-1,face=(w,h,x,z,r)=>{const g=new T.Mesh(new T.PlaneGeometry(w,h),mt);g.userData.own=0;g.position.set(x,y+4.4+h/2,z);g.rotation.y=r;c.g.add(g);};const [x,z]=P(d,o);m.box('#26313a',x,y-3,z,DP,H0+10,W0,ry);m.box('#a9b6bc',x,y+H0+7,z,DP+1,1.1,W0+1,ry);m.box('#a9b6bc',x,y+3.5,z,DP+1,.9,W0+1,ry);
   {const q=P(d,o+DP/2+.12);face(W0-1,H0+2,q[0],q[1],ry+Math.PI/2);const e=P(d-W0/2-.12,o);face(DP-1,H0+2,e[0],e[1],ry+Math.PI);}
   for(let i=0;i<9;i++){const q=P(d-16+i*4,o+DP/2+.3);B(d,'lit2').box(['#ffdf9f','#bfe6ff'][i%2],q[0],y+.4,q[1],.1,2.6,3.2,ry);}for(let i=0;i<5;i++)lampAt(d,...(w=>[w[0],y+4,w[1]])(P(d-16+i*8,o+DP/2+1)),'#9fd8ff',.9);});
  far.push({update(dt,cam,dd,now){mt.uniforms.t.value+=dt;mt.uniforms.k.value=.9-.3*now.lamp;}});}
 void light;void M;}
/* 하늘공원의 결승: 억새 언덕 위에 바람개비처럼 펼친 문 */
function finishGate(X){const {C,B,at,ryOf,lampAt,big,sign,MG}=X;big(C.finish-6,C.finish+6,c=>{const d=C.finish,f=frame(C,d),m=B(d,'show'),g=B(d,'glow'),{pt,h}=f,r=at(d).half+MG+1.2,n=16;let p=null;for(let i=0;i<=n;i++){const a=i/n*Math.PI,q=pt(-Math.cos(a)*r,0,h+2.6+Math.sin(a)**.8*7.4);if(p){m.beam('#f6efe0',p,q,1.1,1.1);g.beam([.62,.46,.22],[p[0],p[1]-.62,p[2]],[q[0],q[1]-.62,q[2]],.2,.1);}p=q;}for(const e of [-1,1]){m.beam('#f6efe0',pt(e*r,0,h-.5),pt(e*r,0,h+2.8),1.1,1.1);for(let i=0;i<14;i++){const u=e*(r+.6+(i%5)*.5),v=(i%3-1)*.7,l=3+(i*7%5)*.5;m.beam(i%3?'#b79a5a':'#8f9a4c',pt(u,v,h-.3),pt(u+e*.5,v+.3,h+l),.1);m.beam('#efe2c2',pt(u+e*.45,v+.28,h+l-.6),pt(u+e*1.1,v+.5,h+l+.5),.3);}lampAt(d,...pt(e*r,-.9,h+2),'#ffe2a8',.9);}const z=pt(0,-.75,0);sign(c,'한강을 달려 · 도착',10.6,1.8,z[0],h+8.2,z[2],ryOf(f.p)+Math.PI,{bg:'#7a3f24',fg:'#fff1d0'});},{seen:800});}
/* ---------- 나머지 이름난 곳: 지금은 윤곽만 세워 둔다 ---------- */
function sights(X){const {C,B,P,at,LM,lampAt,ryOf,big,sign,D,MG}=X,lm=n=>LM.find(l=>l.name===n);
 const put=(n,o,f)=>{const l=lm(n);if(!l)return;const y=Math.max(C.height(l.x,l.z),at(l.d).h-1),p=at(l.d),a=Math.atan2(p.tx,p.tz),s=Math.sin(a),c=Math.cos(a),e=l.off<0?-1:1,pt=(u,b,h)=>[l.x+s*u-c*e*b,y+h,l.z+c*u+s*e*b];big(l.d-50,l.d+50,()=>f({d:l.d,pt,ry:a,m:B(l.d,'show'),g:B(l.d,'glow'),co:B(l.d,'conc'),box:(mm,cc,u,b,h,w,hh,dd)=>{const q=pt(u,b,h);mm.box(cc,q[0],q[1],q[2],dd,hh,w,a,{bottom:true});}}),o);};
 /* 잠실의 높은 탑: 붓끝처럼 가늘어지는 몸과 위에서 갈라진 틈 */
 put('높은탑',{seen:2600,ahead:2400,after:900},({d,pt,m,g,co,box})=>{const H=270,n=20,R0=t=>19*(1-.14*t-.50*t**2.6),q0=(i,t)=>{const a=i/n*TAU,sq=.82+.18/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)));return pt(Math.cos(a)*R0(t)*sq,Math.sin(a)*R0(t)*sq,t*H);},K0=30;box(co,'#c9c4b6',0,0,-3,64,9,58);box(m,'#4a5f6c',0,0,5,58,14,52);
  for(let j=0;j<K0;j++)for(let i=0;i<n;i++){const t0=j/K0,t1=(j+1)/K0,q=[q0(i+1,t0),q0(i,t0),q0(i,t1),q0(i+1,t1)],o=pt(0,0,t0*H),nn=[0,1,2].map(k=>(q[0][k]+q[1][k])/2-o[k]),l=Math.hypot(...nn),seam=i===4||i===14;if(seam&&j>18)continue;m.quad(...q,nn.map(v=>v/l),QU,tint(j%5===4?'#dfe7ea':['#9fb9c6','#8fabb9'][i%2],.95+.1*(i%3===0)));if(!seam&&(i*7+j*3)%4===0){const w=q.map(v=>v.map((x,k)=>k===1?x:x+nn[k]/l*.12)),y0=q[0][1]+2,y1=q[0][1]+4.4;g.quad(w[0].map((v,k)=>k===1?y0:v),w[1].map((v,k)=>k===1?y0:v),w[1].map((v,k)=>k===1?y1:v),w[0].map((v,k)=>k===1?y1:v),nn.map(v=>v/l),QU,[.34,.30,.20]);}}
  for(const i of [4,15])for(let j=18;j<K0;j++)m.beam('#eef2f3',q0(i,j/K0),q0(i,(j+1)/K0+(j===K0-1?.02:0)),.9);for(let i=0;i<8;i++){lampAt(d,...q0(4,.55+i*.06),'#dff0ff',1.4);lampAt(d,...q0(14,.55+i*.06),'#dff0ff',1.4);}lampAt(d,...pt(0,0,H+4),'#ff5040',2.2);});
 /* 둥근 경기장: 비스듬한 관중석과 둘레의 지붕 */
 const bowl=(n,A,E,H,roof,c)=>put(n,{seen:1100},({d,pt,m,co})=>{const N=44,q=(i,r,h)=>{const a=i/N*TAU;return pt(Math.cos(a)*A*r,Math.sin(a)*E*r,h);};for(let i=0;i<N;i++){const nn=(a=>[a[0],.15,a[2]])((u=>{const o=pt(0,0,0),l=Math.hypot(u[0]-o[0],u[2]-o[2]);return [(u[0]-o[0])/l,0,(u[2]-o[2])/l];})(q(i+.5,1,0)));{const w=[q(i+1,1,-3),q(i,1,-3),q(i,1.03,H),q(i+1,1.03,H)];m.quad(...w,nn,QU,tint(c,i%2?1:.9));m.quad(...w.reverse(),nn,QU,tint(c,i%2?1:.9));}m.quad(q(i,1.0,H),q(i+1,1.0,H),q(i+1,.62,1),q(i,.62,1),[0,.8,0],QU,tint(['#3f7fb5','#d9a441','#c9523f','#5f9f6a'][(i/11|0)%4],.8));co.beam('#d9d4c8',q(i,1.05,-3),q(i,1.07,H+1),.9);
    if(roof){const k=roof===2?(i%11<8):1;if(k){const r0=.70,h0=H+(roof===2?9:5),w=[q(i,1.06,H+1),q(i+1,1.06,H+1),q(i+1,r0,h0),q(i,r0,h0)];m.quad(...w,[0,1,0],QU,'#eef1f0');m.quad(...w.slice().reverse(),[0,-1,0],QU,'#c9cdca');}}}
   for(let i=0;i<8;i++){const a=(i+.5)/8*N;lampAt(d,...q(a,.95,H+8),'#f4f7ff',1.2);if(roof===2&&i%2===0){m.beam('#e9ecec',q(a,1.1,-3),q(a,1.0,H+30),1.4);m.beam('#e9ecec',q(a,1.0,H+30),q(a,.72,H+9),.25);}}m.cyl('#5f8a44',...(w=>[w[0],w[1]-1,w[2]])(pt(0,0,0)),Math.min(A,E)*.62,1.4,24);});
 bowl('야구장',50,46,19,0,'#b9a58a');bowl('큰경기장',84,66,26,1,'#dcd8cc');bowl('축구장',78,60,24,2,'#d9d6cc');
 /* 옛 성문과 궁궐 문: 돌로 쌓은 몸, 무지개 문, 두 겹 기와지붕 */
 const gate=(c0,w,dd,hh,arch,floors)=>{const {pt,m,g,co,box,d}=c0,tile=(cw,cd,y,rise)=>{const n=10,cy=t=>Math.pow(Math.abs(t*2-1),3)*1.6;for(let i=0;i<n;i++){const t0=i/n,t1=(i+1)/n,u0=(t0-.5)*cw,u1=(t1-.5)*cw,r0=(t0-.5)*cw*.62,r1=(t1-.5)*cw*.62;for(const e of [-1,1]){const q=[pt(u0,e*cd/2,y+cy(t0)),pt(u1,e*cd/2,y+cy(t1)),pt(r1,0,y+rise),pt(r0,0,y+rise)];const ny=(q[1][2]-q[0][2])*(q[3][0]-q[0][0])-(q[1][0]-q[0][0])*(q[3][2]-q[0][2])>0;for(const w2 of [q,q.slice().reverse()]){const up=(w2===q)===ny;m.quad(...w2,[0,up?.9:-.9,0],QU,up?tint(i%2?'#56636a':'#4a575e',1):'#4f7a5c');}m.beam('#6f7a7e',q[0],q[1],.35);}}for(const e of [-1,1]){const q=[pt(e*cw/2,-cd/2,y+1.6),pt(e*cw/2,cd/2,y+1.6),pt(e*cw*.31,0,y+rise)];for(const w2 of [[q[0],q[1],q[2],q[2]],[q[1],q[0],q[2],q[2]]])m.quad(...w2,[0,.7,0],QU,'#4a5459');}m.beam('#cfd3d0',pt(-cw*.32,0,y+rise+.2),pt(cw*.32,0,y+rise+.2),.7,.9);};
  const k=arch.length,W1=w/2;// 문 사이의 돌 기둥
  let u=-W1;const ed=[...arch.flatMap(([a,r])=>[a-r,a+r]),W1];for(let i=0;i<ed.length;i+=2){const a=u,b=ed[i];box(m,'#cfc8b8',(a+b)/2,0,-3,b-a,hh+3,dd);u=ed[i+1]??W1;}for(const [a,r] of arch){const n=8;for(let i=0;i<n;i++){const t=(i+.5)/n*2-1,top=hh*.34+Math.sqrt(1-t*t)*r;box(m,'#c2baa8',a+t*r,0,top,r*2/n+.05,hh-top,dd);}}void k;
  for(let j=0;j<hh/1.4;j++)for(const e of [-1,1])box(m,tint('#a39b8a',j%2?1:.92),0,e*(dd/2+.02),j*1.4,w,.08,.06);box(m,'#bdb5a4',0,0,hh,w+.8,1,dd+.8);
  let y=hh+1;for(let f=0;f<floors;f++){const fw=w*(f?.52:.66),fd=dd*(f?.5:.66);box(m,'#8f3b2c',0,0,y,fw,3.4,fd);for(let i=0;i<=8;i++)for(const e of [-1,1])box(m,'#6f2a20',-fw/2+i*fw/8,e*fd/2,y,.5,3.6,.5);for(const e of [-1,1])for(let i=0;i<8;i++)box(g,[.42,.28,.12],-fw/2+(i+.5)*fw/8,e*(fd/2+.04),y+.7,fw/8-.7,2,.06);box(m,'#3f7f66',0,0,y+3.4,fw+1.4,.8,fd+1.4);tile(fw+7,fd+7,y+4.2,3.4);y+=5.6;}
  for(let i=0;i<7;i++)for(const e of [-1,1])lampAt(d,...pt(-W1+i*w/6,e*(dd/2+2),1.5),'#ffcf8a',1.1);};
 put('동쪽성문',{seen:800},c=>{gate(c,30,14,7.5,[[0,2.6]],2);const {co,box,m,pt}=c;const n=22;for(let i=0;i<n;i++){const a=(.12+.76*i/(n-1))*Math.PI,q=pt(Math.cos(a)*19,-7-Math.sin(a)*13,-3);co.box('#c9c2b2',q[0],q[1],q[2],3.2,8.6,3.2,a);m.box('#a8a08f',q[0],q[1]+8.6,q[2],2.2,1,2.2,a);}void box;});
 /* 은빛 곡면의 집: 물 흐르듯 부푼 금속판 */
 put('은빛집',{seen:900},({d,pt,m,g})=>{const N=34,K1=9,R=(i)=>{const a=i/N*TAU;return [62*(1+.16*Math.sin(a*2+.6)),34*(1+.18*Math.sin(a*3))];},q=(i,j)=>{const a=i/N*TAU,t=j/K1,[A,E]=R(i),k=Math.cos(t*1.5)**.62*(1+.16*Math.sin(t*3.1)),h=23*Math.sin(t*1.5708)*(1+.22*Math.sin(a+1));return pt(Math.cos(a)*A*k,Math.sin(a)*E*k,h-1);};for(let i=0;i<N;i++)for(let j=0;j<K1;j++){const w=[q(i+1,j),q(i,j),q(i,j+1),q(i+1,j+1)],nn=(v=>v)(J0.norm3(w[0],w[1],w[3])),o=pt(0,0,0),f=(w[0][0]-o[0])*nn[0]+(w[0][2]-o[2])*nn[2]<0?-1:1;m.quad(...w,[nn[0]*f,Math.abs(nn[1]),nn[2]*f],QU,tint(['#aeb6bb','#9fa8ae','#b9c1c5'][(i+j)%3],1));if((i*5+j*3)%7===0&&j<7){const z=[0,1,2].map(e=>(w[0][e]+w[2][e])/2);g.box([.8,.85,1],z[0],z[1],z[2],.5,.2,.5,0);}}for(let i=0;i<12;i++)lampAt(d,...q(i/12*N,1),['#cfe2ff','#d8b8ff'][i%2],1);});
 /* 세종대로 끝의 궁궐 문: 길이 그 앞에서 돌아 나온다 */
 {const d=15356,[cx,cz]=X.palace;big(d-60,d+60,()=>{const y=at(d).h-.6,ry=Math.PI/2,pt=(u,b,h)=>[cx+u,y+h,cz-b],m=B(d,'show'),g=B(d,'glow'),co=B(d,'conc'),box=(mm,cc,u,b,h,w,hh,dd)=>{const q=pt(u,b,h);mm.box(cc,q[0],q[1],q[2],w,hh,dd,0,{bottom:true});};void ry;gate({pt,m,g,co,box,d},38,16,9,[[-10,2.3],[0,2.9],[10,2.3]],2);for(const e of [-1,1]){box(m,'#bdb5a4',e*55,0,-2,72,7,2.4);box(m,'#4f5a5f',e*55,0,5,73,1.4,4);for(let i=0;i<5;i++)lampAt(d,...pt(e*(26+i*14),-3,1.2),'#ffcf8a',.8);}// 문 앞의 넓은 돌 단
  box(m,'#a8a296',0,-20,-1.5,26,1.9,24);for(const e of [-1,1])for(let i=0;i<9;i++)box(m,'#c9c3b5',e*13,-31+i*2.8,.4,.5,1,.5);},{seen:1100,ahead:1300});}
 void sign;void MG;void P;void ryOf;
}
const API={make,before,material:J0.material,BANK:BK};
root.NamsanHangang={V,plan,ROOM,inRoom,SPAN:STYLE};void rgb;
})(globalThis);
