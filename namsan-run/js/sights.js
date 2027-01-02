/* 공항 맵의 이름난 곳. 실제 건물의 윤곽만 따르고, 이름표와 상표는 붙이지 않는다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,{Mesher}=root.NamsanMesher;
function make(X){
 const {scene,C,M,B,P,at,LM,far,SIGHTS,lampAt,tint,mix,smooth,QU,norm,light,Q,R,ryOf}=X,lm=n=>LM.find(l=>l.name===n);
 /* 멀리서도 보이는 덩어리 하나: put(m,g,bx)가 제자리 좌표(a 옆, b 앞)로 그린다. b가 커지는 쪽이 길 */
 const site=(n,turn,put,seen=1)=>{const l=lm(n),p=at(l.d),ry=ryOf(p)+(l.off<0?-Math.PI/2:Math.PI/2)+turn,y=Math.max(C.height(l.x,l.z),p.h-1),m=new Mesher(),g=new Mesher(),bx=(mm,cc,a,b,yy,w,h,d,r=0)=>mm.box(cc,a,yy,b,w,h,d,r);put(m,g,bx,l,y);const G=new T.Group(),a=new T.Mesh(m.geometry(),M.plain);a.castShadow=a.receiveShadow=true;G.add(a);if(g.v)G.add(new T.Mesh(g.geometry(),M.glow));G.position.set(l.x,y,l.z);G.rotation.y=ry;G.updateMatrixWorld(true);scene.add(G);far.push({update(dt,cam,d){G.visible=Math.hypot(cam.x-l.x,cam.z-l.z)<Q.far*seen+120;}});return G;};
 /* 국회의사당: 기단 위의 네모난 집, 둘레의 높은 기둥, 잿빛 푸른 둥근 지붕 */
 site('국회의사당',0,(m,g,bx)=>{const W=98,D=64,H=23,ST='#d9d5c8';
  for(let i=0;i<5;i++)bx(m,tint('#c9c4b6',1-i*.03),0,0,-3+i*.9,W+18-i*2.6,i?.9:3.9,D+18-i*2.6);bx(m,'#aaa79b',0,0,1.5,W-9,H-2,D-9);
  for(let i=0;i<15;i++)for(let f=0;f<4;f++)for(const s of [-1,1]){bx(m,f?'#37424a':'#2c353b',(i-7)*5.7,s*(D/2-4.4),2.4+f*5,3.3,4.3,.3);bx(m,'#8e9698',(i-7)*5.7,s*(D/2-4.25),4.3+f*5,3.3,.14,.3);bx(m,'#c6c2b4',(i-7)*5.7+2.85,s*(D/2-4.2),1.5,.7,H-2,.9);if((i*5+f*3)%4)bx(g,[.20,.18,.13],(i-7)*5.7,s*(D/2-4.24),2.6+f*5,2.9,1.5,.1);}for(let i=0;i<9;i++)for(let f=0;f<4;f++)for(const s of [-1,1])bx(m,'#37424a',s*(W/2-4.4),(i-4)*5.6,2.4+f*5,.3,4.3,3.3);
  const col=(a,b)=>{m.add(new T.CylinderGeometry(1.15,1.35,H-2.2,8),ST,new T.Matrix4().makeTranslation(a,1.5+(H-2.2)/2,b));bx(m,ST,a,b,1.4,3.1,.7,3.1);};for(let i=0;i<8;i++)for(const s of [-1,1])col(mix(-W/2+1.6,W/2-1.6,i/7),s*(D/2-1.6));for(let i=1;i<5;i++)for(const s of [-1,1])col(s*(W/2-1.6),mix(-D/2+1.6,D/2-1.6,i/5));
  bx(m,ST,0,0,H-1,W+1.5,3.4,D+1.5);bx(m,tint(ST,.9),0,0,H+2.4,W-1,1.2,D-1);bx(m,tint(ST,.82),0,0,H+3.6,W-16,2.4,D-14);
  const RR=24,n=36,pr=[[1.06,0],[1.06,2.2],[1,2.3],[1,5.2],[1.03,5.3],[.985,9],[.9,13],[.76,16.6],[.56,19.6],[.32,21.6],[.1,22.5],[0,22.7]];for(let i=0;i<n;i++){const a0=i/n*6.28319,a1=(i+1)/n*6.28319;for(let j=0;j<pr.length-1;j++){const pt=(a,[r,y])=>[Math.cos(a)*r*RR,H+5.6+y,Math.sin(a)*r*RR],q=[pt(a1,pr[j]),pt(a0,pr[j]),pt(a0,pr[j+1]),pt(a1,pr[j+1])],nn=norm(q[0],q[1],q[2]),c=j<4?ST:(i%3?'#7d9d93':'#6f8f86');m.quad(...q,nn,QU,tint(c,j===2?.8:1));for(let k=0;k<4;k++){const e=(k===0||k===3)?a1:a0,u=Math.max(0,(j-3)/8);if(j>3)m.n.splice((m.v-4+k)*3,3,Math.cos(e)*(1-u),u+.1,Math.sin(e)*(1-u));}}}
  m.cyl('#8fb0a5',0,H+28,0,1.4,3.2,8,.3);
  for(let i=0;i<7;i++)bx(m,tint('#bdb8aa',1-i*.02),0,D/2+9+i*1.1,-2.4-i*.35,40,.5,1.3);
  // 앞뜰: 가운데 길과 둥근 나무, 깃대
  bx(m,'#cfcabb',0,D/2+30,-.55,9,.7,30);for(const s of [-1,1])for(let i=0;i<9;i++){const a=s*(9+i*5),b=D/2+22+(i%2)*6;m.add(new T.SphereGeometry(1.5,10,7),i%3?'#4f6b33':'#6d7f3a',new T.Matrix4().makeTranslation(a,.9,b));}for(let i=-2;i<3;i++){m.cyl('#e9ecec',i*3.4,0,D/2+14,.1,15,6);bx(m,['#3f7fb5','#e9e4d2','#4b8f6a','#e9e4d2','#d9a441'][i+2],i*3.4+1.15,D/2+14,12.9,2.2,1.5,.05);}});
 /* 여의도공원 위의 달: 줄에 매여 오르내리는 둥근 기구. 모양과 무늬는 지어냈다 */
 {const l=lm('여의도공원'),y=C.height(l.x,l.z),tex=K.texture(K.canvas(512,256,g=>{const r=K.seeded(5);g.fillStyle='#f3e7c3';g.fillRect(0,0,512,256);for(let i=0;i<34;i++){g.fillStyle=`rgba(196,172,118,${.12+r()*.2})`;g.beginPath();g.ellipse(r()*512,40+r()*176,8+r()*34,6+r()*20,0,0,7);g.fill();}g.strokeStyle='rgba(150,126,80,.35)';for(let i=0;i<24;i++){g.beginPath();g.moveTo(i*21.33,0);g.lineTo(i*21.33,256);g.stroke();}})),mt=new T.MeshLambertMaterial({map:tex,emissive:'#ffe9b0',emissiveMap:tex,emissiveIntensity:.18}),G=new T.Group(),ball=new T.Mesh(new T.SphereGeometry(11.5,28,18),mt),m=new Mesher();
  for(let i=0;i<12;i++){const a=i/12*6.28319;m.beam('#8a8f92',[Math.cos(a)*7,-9,Math.sin(a)*7],[Math.cos(a)*2.6,-17,Math.sin(a)*2.6],.08);}m.cyl('#c9452f',0,-18.6,0,2.9,1.5,14);m.cyl('#e9e4d6',0,-17.2,0,2.95,.2,14);
  const body=new T.Mesh(m.geometry(),M.plain),rope=new T.Mesh(new T.CylinderGeometry(.07,.07,1,5).translate(0,-.5,0),new T.MeshLambertMaterial({color:'#4a4f52'})),pad=new Mesher();pad.cyl('#b9b2a2',0,-1.5,0,15,1.9,24);pad.cyl('#8f9a86',0,.35,0,10,.1,24);const base=new T.Mesh(pad.geometry(),M.plain);G.add(ball,body,rope);scene.add(G,base);base.position.set(l.x,y,l.z);let t=0;
  far.push({update(dt,cam,d,now){t+=dt;const v=Math.hypot(cam.x-l.x,cam.z-l.z)<Q.far*1.05;G.visible=base.visible=v;if(!v)return;const h=62+18*Math.sin(t*.07+1);G.position.set(l.x+Math.sin(t*.21)*1.5,y+h,l.z);G.rotation.y=t*.03;rope.position.y=-18.6;rope.scale.y=h-18.6;mt.emissiveIntensity=.18+now.lamp*.7;}});}
 /* 공항 두 곳의 바탕: 긴 유리 벽과 물결치는 지붕. 다음에 더 다듬는다 */
 const terminal=(n,W,D,H,seen)=>site(n,0,(m,g,bx)=>{bx(m,'#b9b4a8',0,4,-4,W+20,4.3,D+20);bx(m,'#33495a',0,0,.3,W,H,D);for(let i=0;i<=W/8;i++)for(const s of [-1,1])bx(m,'#dfe3e3',-W/2+i*8,s*(D/2+.3),.3,.5,H,.6);for(let i=0;i<W/8;i++)for(let j=0;j<Math.floor(H/5);j++){const k=.45+.5*((i*7+j*13)%10)/10;bx(g,[.66*k,.6*k,.46*k],-W/2+4+i*8,D/2+.15,1.2+j*5,7.2,4,.1);}
  const N=40,f=t=>H+2.5+Math.sin(t*Math.PI)*7+Math.sin(t*Math.PI*6)*.9;for(let i=0;i<N;i++){const t0=i/N,t1=(i+1)/N,a0=(t0-.5)*(W+16),a1=(t1-.5)*(W+16),Y0=f(t0),Y1=f(t1);for(const [b0,b1,up] of [[D/2+11,0,1],[0,-D/2-8,1]]){const y=(Y,b)=>Y+(b>0?1.6:b<0?-.6:0),q=[[a0,y(Y0,b0),b0],[a1,y(Y1,b0),b0],[a1,y(Y1,b1),b1],[a0,y(Y0,b1),b1]];m.quad(...q,norm(q[0],q[1],q[2]),QU,i%2?'#e9ecea':'#dde2e1');m.quad(q[3],q[2],q[1],q[0],[0,-1,0],QU,'#8f989b');}m.quad([a0,Y0-.1,D/2+11],[a1,Y1-.1,D/2+11],[a1,Y1+1.6,D/2+11],[a0,Y0+1.6,D/2+11],[0,0,1],QU,'#d3d8d8');m.quad([a0,H-.5,D/2],[a1,H-.5,D/2],[a1,Y1+1.2,D/2],[a0,Y0+1.2,D/2],[0,0,1],QU,'#4d6472');}
  for(let i=0;i<8;i++)m.cyl('#e6e9e7',-W/2+8+i*(W-16)/7,0,D/2+9,.5,H+3,8);bx(g,[1,.95,.8],0,D/2+6,H+.6,W-6,.12,.4);
  const tx=W/2+34;m.cyl('#d5d2c8',tx,0,-10,3.6,44,10,2.6);m.cyl('#2f4452',tx,44,-10,4.4,5,10,6.4);m.cyl('#e6e8e6',tx,49,-10,6.8,1.3,10,6.2);g.cyl([.7,.95,1.1],tx,45.2,-10,4.95,2.6,10,6);},seen);
 terminal('김포공항',120,34,15,1.05);terminal('인천공항',150,40,18,1.25);
}
root.NamsanSights={make};
})(globalThis);
