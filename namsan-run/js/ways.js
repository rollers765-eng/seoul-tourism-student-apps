/* 갈림길 셋의 거리: 포장, 연석과 보도, 담장과 줄, 세운 차와 바위, 가로등, 안내판 */
(function(root){
'use strict';
const T=root.THREE,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);},{tint,rgb}=root.NamsanMesher;
/* 안내판 그림: 왼쪽 칸과 오른쪽 칸. 갈라지는 쪽 화살표는 비스듬히, 큰길은 곧게 */
function board(K,W){return K.texture(K.canvas(1024,320,g=>{const A=W.side<0?[0,1]:[1,0];g.fillStyle='#1f5fa8';g.fillRect(0,0,1024,320);g.strokeStyle='#f2f5f8';g.lineWidth=9;g.strokeRect(13,13,998,294);g.fillStyle='#f2f5f8';g.fillRect(509,26,6,268);
 const arrow=(x,y,a)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle='#f2f5f8';g.beginPath();g.moveTo(0,-88);g.lineTo(46,-26);g.lineTo(17,-26);g.lineTo(17,82);g.lineTo(-17,82);g.lineTo(-17,-26);g.lineTo(-46,-26);g.fill();g.restore();};
 const text=(t,x,y,w,s,c='#ffffff')=>{g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.font=K.font(s);const m=g.measureText(t).width;if(m>w)g.font=K.font(s*w/m);g.fillText(t,x,y);};
 const put=(k,far)=>{const x=k*512,ax=k?x+412:x+100,tx=k?x+190:x+318;arrow(ax,166,far?(W.side<0?-.72:.72):0);text(far?W.sign:W.main,tx,far?122:160,330,92);if(far){g.fillStyle='#ffcf3f';g.beginPath();g.roundRect(tx-150,188,300,76,14);g.fill();text('지름길 · 좁음',tx,228,276,50,'#14202c');}};put(A[0],true);put(A[1],false);}),{repeat:false});}
/* 가까이 지나치는 세운 차. 단면을 이어 둥글게 빚는다. tall이면 승합차 모양 */
const WH=new T.CylinderGeometry(.335,.335,.24,16),RIM=new T.CylinderGeometry(.2,.2,.25,10);
function parked(m,g,x,y,z,ry,tall,color){const s0=Math.sin(ry),c0=Math.cos(ry),L=(a,b)=>[x+a*c0+b*s0,z-a*s0+b*c0];
 // 단면: [앞뒤, 아래 높이, 위 높이, 반너비]
 const body=tall?[[-2.24,.42,.86,.72],[-2.2,.3,1.0,.86],[-1.7,.24,1.02,.92],[0,.22,.98,.93],[1.25,.24,.98,.92],[1.95,.28,.9,.88],[2.2,.34,.76,.78],[2.27,.42,.66,.6]]:[[-2.28,.44,.82,.7],[-2.22,.32,.95,.84],[-1.6,.24,.96,.91],[-.8,.22,.9,.92],[.9,.22,.88,.92],[1.7,.26,.82,.88],[2.15,.32,.7,.78],[2.27,.42,.6,.58]];
 const ring=([b,lo,hi,w])=>{const h=hi-lo;return [[-w*.9,lo],[-w,lo+h*.28],[-w*1.01,lo+h*.62],[-w*.95,lo+h*.9],[-w*.82,hi],[0,hi+.03],[w*.82,hi],[w*.95,lo+h*.9],[w*1.01,lo+h*.62],[w,lo+h*.28],[w*.9,lo]].map(([a,q])=>[a,q,b]);};
 const cab=tall?[[-2.02,.98,1.02,.8],[-1.86,.98,1.56,.74],[-1.1,.97,1.66,.74],[.1,.96,1.64,.73],[.62,.96,1.5,.72],[1.42,.95,.99,.76]]:[[-1.72,.92,.95,.76],[-1.02,.9,1.32,.68],[-.5,.88,1.41,.66],[.12,.87,1.4,.66],[.42,.87,1.3,.66],[1.16,.85,.88,.74]];
 const dome=([b,lo,hi,w])=>{const h=hi-lo;return [[-w*1.1,lo],[-w*1.0,lo+h*.5],[-w*.88,lo+h*.9],[-w*.7,hi],[0,hi+.03],[w*.7,hi],[w*.88,lo+h*.9],[w*1.0,lo+h*.5],[w*1.1,lo]].map(([a,q])=>[a,q,b]);};
 const loft=(S,R,paint)=>{const P=S.map(R),N=P.map((r,i)=>r.map((p,j)=>{const a=P[Math.max(0,i-1)][j],b=P[Math.min(P.length-1,i+1)][j],c=r[Math.max(0,j-1)],d=r[Math.min(r.length-1,j+1)],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-c[0],d[1]-c[1],d[2]-c[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;const k=i===0||i===P.length-1?.5:1;return [n[0]/l*k,n[1]/l*k,n[2]/l*k+(i===0?-.85:i===P.length-1?.85:0)];}));
  const go=p=>{const [u,v]=L(p[0],p[2]);return [u,y+p[1],v];},tn=n=>[n[0]*c0+n[2]*s0,n[1],-n[0]*s0+n[2]*c0];
  for(let i=0;i<P.length-1;i++)for(let j=0;j<P[0].length-1;j++){const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];m.quad(...q.map(([a,b])=>go(P[a][b])),[0,1,0],[0,0,1,0,1,1,0,1],paint(i,j));m.n.splice(-12,12,...q.flatMap(([a,b])=>tn(N[a][b])));}
  for(const e of [0,P.length-1]){const r=P[e],n=tn([0,0,e?1:-1]);for(let j=0;j<r.length>>1;j++){const k=r.length-1-j;if(k-1<j+1)break;const q=[r[j],r[j+1],r[k-1],r[k]].map(go);m.quad(...(e?[q[3],q[2],q[1],q[0]].reverse():q).slice(0,4),n,[0,0,1,0,1,1,0,1],paint(e?P.length-2:0,j));const t=m.i.length;/* 앞뒤 마개는 두 면 모두 보이게 */m.i.push(m.v-4,m.v-2,m.v-3,m.v-4,m.v-1,m.v-2);void t;}}};
 const gl=rgb('#1a242d'),col=rgb(color),dk=tint(color,.8);
 loft(body,ring,(i,j)=>j===0||j===9?tint(color,.45):j===2||j===7?tint(color,1.08):j===1||j===8?dk:col);
 loft(cab,dome,(i,j)=>{const roof=j===3||j===4,mid=tall?i>0&&i<3:i>0&&i<3;if(roof)return mid?col:gl;if(j===2||j===5)return mid?col:tint(color,.9);return tall&&i===1&&(j===0||j===7)?dk:gl;});
 for(const b of [-1.38,1.4])for(const a of [-.83,.83]){const [u,v]=L(a,b),q=new T.Quaternion().setFromEuler(new T.Euler(0,ry,Math.PI/2,'YXZ')),p=new T.Vector3(u,y+.335,v),o=new T.Vector3(1,1,1);m.add(WH,'#15171a',new T.Matrix4().compose(p,q,o));m.add(RIM,'#a9b0b5',new T.Matrix4().compose(p,q,o));}
 const bx=(mm,c,a,b,h,w,t,d)=>{const [u,v]=L(a,b);mm.box(c,u,y+h,v,w,t,d,ry);};
 for(const e of [-1,1]){bx(m,'#dfe6ea',e*.56,2.17,.6,.34,.1,.16);bx(g,[.75,.07,.05],e*.62,-2.24,tall?.78:.72,.26,.12,.08);bx(m,color,e*1.0,.72,.9,.16,.12,.1);for(const b of [-.35,.55])bx(m,'#30363b',e*.935,b,.78,.02,.025,.16);}
 bx(m,'#22272b',0,2.24,.42,.9,.12,.06);bx(m,'#e9ece6',0,-2.275,.56,.5,.12,.03);bx(m,'#e9ece6',0,2.28,.44,.46,.1,.03);}
function dress(X){
 const {C,D,Q,K,B,M,MG,lampAt,sweep,scene,auto,person,CARC,P,at}=X,rnd=K.seeded(909),ryOf=p=>Math.atan2(p.tx,p.tz),pick=a=>a[Math.floor(rnd()*a.length)],light=Q.trees<1000,signs=[],jobs=[];
 for(const W of C.forks){
  const PW=(s,o)=>{const p=W.along(clamp(s,0,W.len));return [p.x-p.tz*o,p.z+p.tx*o,p.h,p];},KD=s=>({way:W.no,s:clamp(s,0,W.len-.01)}),BW=(s,k)=>B(KD(s),k),huam=W.id==='huam',danji=W.id==='danji',wild=W.id==='forest',opt=o=>({P:PW,key:KD,...o});
  // 그 자리의 바깥 끝이 큰길의 연석에서 얼마나 떨어졌는가. 음수면 아직 큰길 안이다
  const free=new Map(),out=(s,t,pad=0)=>{const k=Math.round(s*2)*8+t*2+pad*.01;if(free.has(k))return free.get(k);const p=W.along(clamp(s,0,W.len)),o=t*(p.half+MG+pad),q=C.main(p.x-p.tz*o,p.z+p.tx*o),v=q.dist-q.half-MG;free.set(k,v);return v;};
  const both=f=>{for(const t of [-1,1])f(t,g=>p=>{const q=g(p);return t>0?q:q.map(([o,y])=>[-o,y]).reverse();});},shut=(t,m=.15)=>s=>out(s,t)<m;
  /* 포장. 큰길과 겹치는 어귀에서는 큰길 아래로 살짝 숨는다 */
  const low=new Map(),sink=p=>{const k=Math.round(p.s*2);if(!low.has(k))low.set(k,-.07*(1-smooth((out(p.s,0,0)+W.half+1)/3)));return low.get(k);},LANE=[-1,-.8,-.55,-.28,0,.28,.55,.8,1],crown=t=>.05*(1-t*t);
  // 큰길 포장 안에 온전히 든 조각은 그리지 않는다
  const hid=(p,i)=>{if(out(p.s,0)>W.half+8)return false;const e=[-p.half-MG,...LANE.map(t=>t*p.half),p.half+MG],o=(e[i]+e[i+1])/2;return [0,4].every(k=>{const r=W.along(clamp(p.s+k,0,W.len)),q=C.main(r.x-r.tz*o,r.z+r.tx*o);return q.dist<q.half+MG-.35;});};
  const base=p=>{const y=sink(p);return [[-p.half-MG,y],...LANE.map(t=>[t*p.half,y+crown(t)]),[p.half+MG,y]];};
  if(huam)sweep('road',0,W.len,4,base,(s,i,p)=>{if(hid(p,i))return null;const e=Math.min(i,LANE.length-i),v=1.2*([.9,1.02,.93,1.02,1][e]||1)*(.84+K.noise(s*.03+i*.9,i*.31,997,3)*.3);return [v,v,v*1.01];},opt({uv:'world'}));
  else if(danji)sweep('walk',0,W.len,4,base,(s,i,p)=>{if(hid(p,i))return null;const e=Math.min(i,LANE.length-i);return tint(e<1?'#c9cbcc':'#c9cacd',1.22*([.92,1,.93,1,1][e]||1)*(.86+K.noise(s*.06+i*.7,i*.4,997,3)*.22));},opt({uv:'fine'}));
  else{sweep('leafy',0,W.len,4,base,(s,i,p)=>{if(hid(p,i))return null;const v=.9+K.noise(s*.1+i,i*.7,997,3)*.3;return [v,v*.95,v*.85];},opt({uv:'world'}));sweep('city',0,W.len,4,p=>{const y=sink(p)+.045,w=Math.max(.2,p.half*.86*smooth(out(p.s,0)/5));return [[-w,y],[-w*.5,y+.035],[0,y+.03],[w*.5,y+.035],[w,y]];},(s,i,p)=>{if(out(s,0)<.5)return null;const v=(i===0||i===3?.92:1.06)*(.84+K.noise(s*.08+i*.8,i*.5,997,4)*.34);return [v*1.02,v*.80,v*.56];},opt({uv:'fine'}));}
  const line=(s0,s1,o,w,c,y=.066)=>sweep('mark',s0,s1,4,p=>{const q=o(p),e=sink(p);return [[q-w/2,y+e],[q+w/2,y+e]];},c,opt());
  if(huam)for(const t of [-1,1])for(let s=0;s<W.len;s+=4)if(out(s+2,t)>0)line(s,Math.min(W.len,s+4),p=>t*(p.half-.05),.12,'#d9d9d2',.05);
  // 과속방지턱 그림: 흰 줄과 노란 줄이 번갈아
  if(!wild)for(let s=72;s<W.len-40;s+=huam?118:88)for(let k=-3;k<=3;k++){const a=k*.9;line(s-1.5+Math.abs(k)*.05,s+1.5-Math.abs(k)*.05,()=>a,.42,k%2?'#c99a2e':'#d2d2cb',.07);}
  // 길바닥 글씨
  if(!wild)for(let s=66,i=0;s<W.len-40;s+=huam?58+rnd()*12:70,i++){const c=i%2?0:2,len=i%2?4.6:4.2,w=i%2?2.3:1.3,X0=(c%4)/4+.004,Y0=.5,n=4,V=t=>Y0+.004+t*.492;if(W.things.some(t=>Math.abs(t.s-s-2)<6))continue;for(let j=0;j<n;j++){const a=PW(s+j/n*len,0)[3],b=PW(s+(j+1)/n*len,0)[3],pt=(p,o)=>[p.x-p.tz*o,p.h+.085,p.z+p.tx*o];BW(s,'paint').quad(pt(a,-w/2),pt(a,w/2),pt(b,w/2),pt(b,-w/2),[0,1,0],[X0,V(j/n),X0+.242,V(j/n),X0+.242,V((j+1)/n),X0,V((j+1)/n)],'#cfcfc8');}}
  /* 연석과 보도, 그 너머 */
  both((t,pf)=>{const skip=shut(t),wd=p=>clamp(out(p.s,t)-.05,.3,W.walk);
   if(!wild){sweep('plain',0,W.len,2,pf(p=>{const e=sink(p);return [[p.half+MG,e],[p.half+MG+.05,.15],[p.half+MG+.3,.158]];}),s=>tint(danji&&(s/2|0)%2?'#b99a4a':'#b3b5b6',.82+K.noise((s/2|0)*3.1,t*7,997,7)*.24),opt({skip}));
    sweep('walk',0,W.len,4,pf(p=>[[p.half+MG+.3,.152],[p.half+MG+Math.max(.4,wd(p)),.152]]),s=>tint(huam?'#d9d6cf':'#dfe3e4',.88+K.noise(s*.12,t*5,997,11)*.2),opt({uv:'fine',skip}));
    sweep('plain',0,W.len,4,pf(p=>[[p.half+MG+W.walk,.152],[p.half+MG+W.walk+.25,-2.4]]),'#8b857a',opt({skip:s=>out(s,t)<W.walk+4}));}
   const far=s=>out(s,t)<W.walk+2.4,wall=s=>K.noise(Math.floor(s/22)*1.7+t*3.3,W.no*2.1,997,12);
   // 단지: 산울타리. 언덕길: 낮은 담과 난간이 번갈아. 숲길: 말뚝과 밧줄
   if(danji)sweep('grass',0,W.len,2,pf(p=>{const h=.8+K.noise(p.s*.35,t*4,997,9)*.25,o=p.half+MG+W.walk+.1;return [[o,.1],[o+.03,h],[o+.3,h+.08],[o+.85,h],[o+.9,.1]];}),(s,i)=>{const v=(i===(t>0?0:3)?.62:.95)*(.85+K.noise(s*.9,t,997,10)*.3);return [.74*v,.92*v,.52*v];},opt({uv:'fine',skip:far}));
   if(huam){const no=s=>far(s)||(([x,z])=>X.taken(x,z,.8))(PW(s,t*(W.half+MG+W.walk+.5)));
    sweep('plain',0,W.len,2,pf(p=>{const o=p.half+MG+W.walk+.05,k=wall(p.s),h=k>.56?.42:k<.4?1.0:.82;return [[o,.1],[o,h*.35],[o,h],[o+.28,h],[o+.3,-.6]];}),(s,i)=>{const k=wall(s),v=(i===(t>0?0:3)?.66:1)*(.84+K.noise((s/2|0)*2.3,t*3,997,6)*.3);return tint(k<.4?'#a8674e':k<.56?'#b9b0a0':'#a9a59b',v);},opt({skip:no}));
    for(let s=1;s<W.len;s+=2){const k=wall(s);if(no(s))continue;const h=k>.56?.42:k<.4?1.0:.82,o=t*(W.half+MG+W.walk+.19),[x,z,y,p]=PW(s,o),ry=ryOf(p),m=BW(s,'plain');m.box(k<.4?'#8e8a82':'#cfc8ba',x,y+h,z,.4,.07,2.04,ry);if((s>>1)%4===0)m.box(k<.4?'#8a4f3c':'#aaa294',x,y,z,.42,h+.16,.42,ry);if(k>.56){if((s>>1)%2===0)m.cyl('#3f6b55',x,y+h,z,.04,.85,5);for(const e of [.35,.78])m.beam('#3f6b55',[x-p.tx,y+h+e-p.slope,z-p.tz],[x+p.tx,y+h+e+p.slope,z+p.tz],.045);for(let j=-3;j<4;j++)m.box('#4a7a62',x+p.tx*j*.28,y+h+.07+p.slope*j*.28,z+p.tz*j*.28,.025,.72,.025,ry);}}}
   if(wild){for(let s=2;s<W.len;s+=2.6){if(out(s,t)<.3)continue;const [x,z,h]=PW(s,t*(W.half+MG+.12));BW(s,'plain').cyl('#7d5f43',x,h-.3,z,.085,1.25,6,.07);const e=Math.min(W.len,s+2.6);if(out(e,t)<.3)continue;const [u,v,w]=PW(e,t*(W.half+MG+.12));for(const y of [.42,.8]){const a=[x,h+y,z],b=[u,w+y,v],c=[(x+u)/2,(h+w)/2+y-.11,(z+v)/2];BW(s,'plain').beam('#c9b186',a,c,.05);BW(s,'plain').beam('#c9b186',c,b,.05);}}}});
  // 땅의 굽이를 따라 눕는 둥근 빛
  const shine=(s0,len,o,w,c,k)=>{const a=Math.max(0,s0-len/2),b=Math.min(W.len,s0+len/2),t=s=>clamp((s-s0)/len+.5,0,1);sweep('pool',a,b,2,p=>[-.5,-.17,.17,.5].map(u=>[o+u*w,.17+crown(clamp((o+u*w)/p.half,-1,1))]),tint(c,k),opt({uv:(s,e,i)=>{const u=[0,.33,.67,1];return [u[i],t(s),u[i+1],t(s),u[i+1],t(e),u[i],t(e)];}}));};
  /* 길을 좁히는 것 */
  for(const t of W.things){const m=BW(t.s,'plain'),ry=Math.atan2(t.tx,t.tz),sg=Math.sign(t.o),h=t.h;
   if(t.kind==='car'){const k=rnd();k<.22&&huam?auto(KD(t.s),t.x,h+.05,t.z,ry,'truck',pick(CARC),false):parked(BW(t.s,'plain'),BW(t.s,'glow'),t.x,h+.05,t.z,ry+(rnd()<.3?Math.PI:0),k<.5,pick(CARC));}
   else if(t.kind==='planter'){m.box('#9c958a',t.x,h-.1,t.z,1.3,.75,2.4,ry);for(let i=0;i<3;i++){const e=(i-1)*.72;m.add(new T.SphereGeometry(.5,8,6),['#5f7d3f','#6e8d48','#a9543c'][i],new T.Matrix4().compose(new T.Vector3(t.x+t.tx*e,h+.95,t.z+t.tz*e),new T.Quaternion(),new T.Vector3(1,.95,1)));}}
   else if(t.kind==='rock')for(const [a,b,r,y] of [[0,0,.95,.22],[.5,-.7,.5,.2],[-.45,.65,.42,.15]])m.add(new T.IcosahedronGeometry(r,1),tint('#746f65',.8+rnd()*.25),new T.Matrix4().compose(new T.Vector3(t.x-t.tz*a+t.tx*b,h+y,t.z+t.tx*a+t.tz*b),new T.Quaternion().setFromEuler(new T.Euler(rnd()*3,rnd()*6,rnd()*3)),new T.Vector3(1,.82,1.1)));
   else{m.cyl('#6b4f38',t.x,h-.2,t.z,.62,.85,10,.52);m.cyl('#c9a878',t.x,h+.65,t.z,.5,.03,10,.5);}
    // 숲길에서는 바위와 그루터기 앞에 낮은 등을 두어 멀리서도 보이게 한다
   if(wild){const [x,z,y]=PW(t.s-t.half-1.1,sg*(Math.abs(t.o)+.35));m.cyl('#4b4238',x,y,z,.09,.7,6);BW(t.s,'glow').box('#ffe0a8',x,y+.5,z,.2,.18,.2);lampAt(KD(t.s),x,y+.6,z,'#ffd9a0',.6);shine(t.s-.6,11,t.o*.75,6.5,'#ffe2b0',1);}
   // 둘레의 노란 빗금과 앞쪽 반사 고깔
   if(!wild){const w=Math.abs(t.o)-t.r,a=t.s-t.half-1.7,b=t.s+t.half+1.5;for(let q=a;q<b;q+=.9)line(q,q+.34,p=>sg*(w-.25+p.half)/2,W.half-w+.25,'#b98a24',.06);line(a,b,()=>sg*(w-.28),.1,'#d2d2cb',.064);}
   const [cx,cz,ch]=PW(t.s-t.half-1.5,sg*(Math.abs(t.o)-.15));m.cyl('#d9562a',cx,ch+.02,cz,.2,.72,8,.05);m.cyl('#ece8dc',cx,ch+.34,cz,.135,.15,8,.105);}
  /* 가로등 */
  for(let s=14,i=0;s<W.len-6;s+=wild?11:danji?24:28,i++){const t=i%2?1:-1;if(out(s,t)<1)continue;const p=PW(s,0)[3],[x,z,h]=PW(s,t*(p.half+MG+(wild?.5:.5))),hh=wild?1.05:danji?4.6:6.6,m=BW(s,'plain'),g=BW(s,'glow'),c=danji?'#ffe2b4':'#ffb469',ry=ryOf(p);
   if(wild){m.box('#4b4238',x,h,z,.2,hh,.2,ry);g.box(c,x,h+hh-.3,z,.215,.16,.215,ry);lampAt(KD(s),x,h+hh-.2,z,c,.55);}
   else{const [x2,z2]=PW(s,t*(p.half+MG-(danji?.5:1.5)));m.cyl('#4b5358',x,h,z,.09,hh,6,.06);m.beam('#4b5358',[x,h+hh-.05,z],[x2,h+hh+.15,z2],.08);m.box('#3b4247',x2,h+hh+.1,z2,.3,.12,.7,ry+Math.PI/2);g.box(c,x2,h+hh+.05,z2,.22,.06,.6,ry+Math.PI/2);lampAt(KD(s),x2,h+hh,z2,c,.85);}
   const s0=Math.sin(ry),k=Math.cos(ry),[px,pz]=PW(s,t*p.half*.45),w=p.half*3.2,l=24,sl=p.slope*l/2,q=(a,b)=>[px+a*k+b*s0,pz-a*s0+b*k];if(wild)shine(s,15,t*p.half*.3,p.half*2.5,c,.95);else BW(s,'pool').flat([q(-w/2,l/2),q(w/2,l/2),q(w/2,-l/2),q(-w/2,-l/2)],[h+.13+sl,h+.13+sl,h+.13-sl,h+.13-sl],tint(c,.9));}
  /* 언덕길의 전봇대와 전깃줄 */
  if(huam){let was=null;for(let s=34;s<W.len-20;s+=33){if(out(s,1)<3){was=null;continue;}const o=W.half+MG+W.walk-.25,[x,z,h,p]=PW(s,o),m=BW(s,'plain'),ry=ryOf(p);m.cyl('#8e8a82',x,h,z,.16,9.4,7,.11);m.box('#6b6a66',x,h+8.4,z,1.7,.12,.12,ry);m.box('#e0b43a',x,h+.9,z,.4,1.2,.4,ry);if(rnd()<.45)m.cyl('#7d8286',x+.4,h+6.4,z,.26,.9,8);const E=[[-.75,8.5],[0,8.55],[.75,8.5],[-.5,7.4],[.5,6.9]].map(([a,y])=>{const [u,v]=PW(s,o+a);return [u,h+y,v];});if(was)E.forEach((e,i)=>{const a=was[i],c=[(a[0]+e[0])/2,(a[1]+e[1])/2-.6,(a[2]+e[2])/2];m.beam('#1d1f22',a,c,.035);m.beam('#1d1f22',c,e,.035);});was=E;}}
  /* 걷는 사람과 집 앞의 차 */
  if(!wild)for(const t of [-1,1]){for(let s=24;s<W.len-20;s+=light?24:14)if(out(s,t)>3&&rnd()<.5){const [x,z,h,p]=PW(s,t*(W.half+MG+.7+rnd()*Math.max(0,W.walk-1.1)));person(BW(s,'folk'),x,h+.15,z,ryOf(p)+(rnd()<.5?Math.PI:0),{pose:rnd()<.25?'stand':'walk'});}
   for(let s=18;s<W.len-16;s+=6.6+rnd()*3){const o=t*(W.half+MG+W.walk+(danji?2.5:1.7)),[x,z,h,p]=PW(s,o);if(out(s,t)<W.walk+7||[-2.4,0,2.4].some(e=>{const [u,v]=PW(s+e,o);return X.taken(u,v,1.2)||Math.abs(C.height(u,v)-h)>.6;})||rnd()>(light?.35:.5))continue;parked(BW(s,'plain'),BW(s,'glow'),x,h+.08,z,ryOf(p)+(rnd()<.5?Math.PI:0),rnd()<.35,pick(CARC));}}
  /* 미리 알리는 안내판: 갈라지기 90m와 30m 앞. 기둥은 갈라지는 쪽에 */
  const tx=board(K,W),mt=new T.MeshLambertMaterial({map:tx,emissive:'#ffffff',emissiveMap:tx,emissiveIntensity:.2});signs.push(mt);
  const hang=(d,w,y,o,post)=>{const p=at(d),h=p.h,m=B(d,'plain'),ry=ryOf(p),[a,b]=P(d,W.side*(p.half+MG+.9)),[u,v]=P(d,o),[e,f]=P(d,o-W.side*w*.42);m.cyl('#6c757a',a,h,b,.19,y+2.2,8,.15);m.beam('#6c757a',[a,h+y+1.5,b],[e,h+y+1.5,f],.2);m.beam('#6c757a',[a,h+y+.5,b],[e,h+y+.5,f],.16);void post;const g=new T.Mesh(new T.PlaneGeometry(w,w*.3125),mt);g.position.set(u-p.tx*.22,h+y+w*.156,v-p.tz*.22);g.rotation.y=ry+Math.PI;X.chunks[Math.floor(d/X.CH)].g.add(g);m.box('#8c9498',u,h+y,v,w,w*.3125,.12,ry);};
  {const far=Math.max(W.a-58,C.start+58);hang(far,8.6,5.5,W.side*(at(far).half-3.4));}
  /* 갈라지는 코: 완충 통과 화살 표지 */
  {let d=W.a+10;while(d<W.b-20&&!(C.gap(d,W.side)>1.6&&C.gap(d,W.side)<30))d+=1;const g=Math.min(C.gap(d,W.side),5),p=at(d),o=W.side*(p.half+MG+g/2),[x,z]=P(d,o),h=p.h,m=B(d,'plain'),ry=ryOf(p);
   for(let i=0;i<3;i++){const [u,v]=P(d-.2-i*.8,W.side*(p.half+MG+Math.min(g/2,.7)));void i;m.cyl('#e0b02c',u,h,v,.36,.95,10,.34);m.cyl('#23272b',u,h+.35,v,.372,.22,10,.366);}
   m.cyl('#5d666b',x,h,z,.07,2.6,6);const t=K.texture(K.canvas(256,256,g=>{g.fillStyle='#ffcf3f';g.fillRect(0,0,256,256);g.strokeStyle='#15181b';g.lineWidth=34;g.lineJoin='miter';for(const e of [-1,1]){g.beginPath();g.moveTo(128+e*34,52);g.lineTo(128+e*98,128);g.lineTo(128+e*34,204);g.stroke();}}),{repeat:false}),mm=new T.MeshLambertMaterial({map:t,emissive:'#fff',emissiveMap:t,emissiveIntensity:.2}),q=new T.Mesh(new T.PlaneGeometry(1.5,1.5),mm);signs.push(mm);q.position.set(x-p.tx*.15,h+2.1,z-p.tz*.15);q.rotation.y=ry+Math.PI;X.chunks[Math.floor(d/X.CH)].g.add(q);m.box('#6c757a',x,h+1.34,z,1.52,1.52,.1,ry);}
  // 큰길과 갈림길 사이의 좁은 섬은 보도블록으로 메운다
  for(let d=W.a+8;d<W.b;d+=2){const s=d<(W.a+W.b)/2?W.side:W.out,g0=C.gap(d,s),g1=C.gap(d+2,s);if(g0>16||g1>16||g0<-.2&&g1<-.2)continue;const a=at(d),b=at(d+2),pt=(p,o,y)=>[p.x-p.tz*s*(p.half+MG+o),p.h+y,p.z+p.tx*s*(p.half+MG+o)],y0=g0>.9?.145:.012,y1=g1>.9?.145:.012,q=[pt(a,0,y0),pt(a,Math.max(0,g0),y0),pt(b,Math.max(0,g1),y1),pt(b,0,y1)];if(s<0)q.reverse();B(d,wild?'leafy':'walk').quad(...q,[0,1,0],q.flatMap(e=>[e[0]/3.2,-e[2]/3.2]),wild?[.95,.9,.8]:[.8,.8,.8]);}
  /* 나무 */
  jobs.push(addT=>{const ok=(x,z,r)=>{const q=C.nearest(x,z);return q.dist>C.at(q).half+MG+(q.way?W.walk:2.6)+r&&!X.taken(x,z,2.2);};
   if(danji)for(const t of [-1,1])for(let s=20;s<W.len-12;s+=12.5){const [x,z,h,p]=PW(s+rnd()*3,t*(W.half+MG+W.walk+1.7+rnd()));if(out(s,t)>W.walk+4&&ok(x,z,1))addT(rnd()<.5?'ginkgo':rnd()<.6?'maple':'plane',p.d,x,z,C.height(x,z)-.05,.7+rnd()*.25);}
   if(huam)for(const t of [-1,1])for(let s=26;s<W.len-16;s+=s>640?11:29){const [x,z,,p]=PW(s+rnd()*5,t*(W.half+MG+W.walk+1.4+rnd()*3));if(out(s,t)>W.walk+4&&ok(x,z,.8))addT(s>640?(rnd()<.35?'pine':'maple'):rnd()<.5?'ginkgo':'maple',p.d,x,z,C.height(x,z)-.1,.7+rnd()*.35);}
   // 남영동 쪽 들머리의 오른쪽은 집이 없는 너른 터라 나무를 심는다
   if(huam)for(let s=34;s<335;s+=3.1){const o=W.half+MG+W.walk+2.2+Math.pow(rnd(),1.5)*34,[x,z,,p]=PW(s,o);if(ok(x,z,1))addT(rnd()<.45?'plane':rnd()<.5?'ginkgo':'maple',p.d,x,z,C.height(x,z)-.15,.85+rnd()*.45,{deep:o>W.half+MG+16});}
   if(wild)for(const t of [-1,1])for(let s=3;s<W.len-3;s+=3.4){const o=W.half+MG+1.3+Math.pow(rnd(),1.6)*16,[x,z,,p]=PW(s+rnd()*3,t*o);if(out(s,t)>2.5&&ok(x,z,.7))addT(rnd()<.55?'pine':'maple',p.d,x,z,C.height(x,z)-.15,.85+rnd()*.5,{deep:o>W.half+MG+9});}});}
 return {trees(addT){for(const j of jobs)j(addT);},update(now){for(const m of signs)m.emissiveIntensity=.16+now.lamp*.5;}};
}
root.NamsanWays={dress};
})(globalThis);
