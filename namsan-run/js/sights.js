/* 공항 맵의 이름난 곳. 실제 건물의 윤곽만 따르고, 이름표와 상표는 붙이지 않는다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,{Mesher}=root.NamsanMesher,clamp01=v=>Math.min(1,Math.max(0,v));
function make(X){
 const {scene,C,M,B,P,at,LM,far,SIGHTS,lampAt,tint,mix,smooth,QU,norm,light,Q,R,ryOf}=X,lm=n=>LM.find(l=>l.name===n);
 /* 멀리서도 보이는 덩어리 하나: put(m,g,bx)가 제자리 좌표(a 옆, b 앞)로 그린다. b가 커지는 쪽이 길 */
 const site=(n,turn,put,seen=1)=>{const l=lm(n),p=at(l.d),ry=ryOf(p)+(l.off<0?-Math.PI/2:Math.PI/2)+turn,y=Math.max(C.height(l.x,l.z),p.h-1),m=new Mesher(),g=new Mesher(),bx=(mm,cc,a,b,yy,w,h,d,r=0)=>mm.box(cc,a,yy,b,w,h,d,r);put(m,g,bx,l,y);const G=new T.Group(),a=new T.Mesh(m.geometry(),/공항/.test(n)?M.show:M.plain);a.castShadow=a.receiveShadow=true;G.add(a);if(g.v)G.add(new T.Mesh(g.geometry(),M.glow));G.position.set(l.x,y,l.z);G.rotation.y=ry;G.updateMatrixWorld(true);scene.add(G);far.push({update(dt,cam,d){G.visible=Math.hypot(cam.x-l.x,cam.z-l.z)<Q.far*seen+120;}});return G;};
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
 /* 공항의 여객터미널. 아래층은 도착, 위층은 출발: 유리 벽, 위층 앞길과 그 위의 긴 처마, 물결치거나 둥글게 솟은 지붕. 이름과 상표는 없다 */
 const roofs=(m,W,D0,D1,f,N,cc,edge)=>{for(let i=0;i<N;i++){const t0=i/N,t1=(i+1)/N,a0=(t0-.5)*W,a1=(t1-.5)*W,S=6;for(let j=0;j<S;j++){const b0=mix(D1,D0,j/S),b1=mix(D1,D0,(j+1)/S),q=[[a0,f(t0,j/S),b0],[a1,f(t1,j/S),b0],[a1,f(t1,(j+1)/S),b1],[a0,f(t0,(j+1)/S),b1]];m.quad(...q,norm(q[0],q[1],q[2]),QU,tint(cc[i%cc.length],1-.04*(j%2)));m.quad(q[3],q[2],q[1],q[0],[0,-1,0],QU,tint(['#c8c2b2','#b3ae9f'][(i>>1)%2],1-.34*(j/S)));}for(const [b,k,e] of [[D1,0,1],[D0,1,-1]]){const q=[[a0,f(t0,k)-1.1,b],[a1,f(t1,k)-1.1,b],[a1,f(t1,k)+.15,b],[a0,f(t0,k)+.15,b]];m.quad(...(e>0?q:[q[1],q[0],q[3],q[2]]),[0,0,e],QU,edge);}}};
 const hall=(n,W,D,H,o)=>site(n,0,(m,g,bx)=>{const F=D/2,LV=6.2;
  bx(m,'#b4afa3',0,2,-4,W+24,4.35,D+26);
  // 아래층: 기둥 뒤로 물러난 유리 문과 벽
  bx(m,'#a7a196',0,-1,.3,W,LV,D-4);for(let i=0;i<W/6;i++){const a=-W/2+3+i*6;bx(m,i%5===2?'#8c5a3a':'#2a3942',a,F-2.9,.35,5.3,4.6,.3);bx(g,i%5===2?[.34,.20,.08]:[.40,.31,.18],a,F-2.7,.5,4.8,i%5===2?3:3.9,.1);if(i%2===0)bx(m,'#d9d4c6',a-3,F+1.4,.3,.9,LV,.9);}
  // 위층 앞길: 차가 서는 높은 길과 난간
  bx(m,'#c9c4b6',0,F+6.5,LV,W+16,.9,13);bx(m,'#8f9698',0,F+12.9,LV+.9,W+16,1,.25);bx(g,[.62,.54,.38],0,F+6.5,LV-.14,W,.1,.5);for(let i=0;i<=W/18;i++)bx(m,'#bdb7a9',-W/2+i*18,F+11.6,0,1.2,LV,1.2);
  // 위층: 안이 들여다보이는 높은 유리 벽
  const y0=LV+.9,hh=H-y0;bx(m,'#1f2e38',0,0,y0,W,hh,D-3);for(let i=0;i<W/4;i++){const a=-W/2+2+i*4,k=.62+.38*(((i*7)%10)/10);bx(g,[.40*k,.31*k,.18*k],a,F-1.35,y0+.4,3.5,Math.min(3.6,hh*.4),.1);bx(g,[.20*k,.185*k,.15*k],a,F-1.35,y0+4.4,3.5,hh-5.2,.1);if(i%2===0)bx(m,'#dfe3e3',a-2,F-1.15,y0,.24,hh,.5);if(i%9===4)bx(g,[.52,.48,.38],a,F-1.2,y0+.4,3.1,2.9,.14);}for(const e of [-1,1])for(let i=0;i<D/6-1;i++)bx(g,[.17,.15,.11],e*(W/2+.05),-F+5+i*6,y0+1,.1,hh-3,4.4);bx(m,'#e6e9e8',0,F-1.1,y0+4.1,W,.3,.4);
  // 안의 사람 그림자와 안내판 자리
  for(let i=0;i<W/3;i++)bx(m,'#14191d',-W/2+1.5+i*3+((i*13)%7)*.2,F-1.22,y0+.4,.5,1.55+((i*5)%4)*.08,.06);for(let i=0;i<4;i++){const a=(i-1.5)*W/4.4;bx(m,'#16364f',a,F+2.6,y0+5,11,1.7,.3);bx(g,[.6,.6,.55],a-3.8,F+2.8,y0+5.5,.9,.7,.06);bx(g,[.55,.45,.12],a+.8,F+2.8,y0+5.62,6.4,.42,.06);}
  o.roof(m,g,bx,F,y0);
  // 앞마당: 줄 선 택시와 버스, 짐수레, 가로등, 화단
  for(let i=0;i<W/11;i++){const a=-W/2+5+i*11;bx(m,'#9a9488',a,F+21,-.6,7.6,1.1,2.4);bx(m,'#4f6b33',a,F+21,.5,7.2,.55,2);if(i%2)bx(m,'#d9587a',a,F+21,.95,6.4,.16,1.3);}
  const tx=W/2+30;m.cyl('#d5d2c8',tx,0,-12,4,o.tower-1,14,2.6);m.cyl('#cbd0cf',tx,o.tower-5,-12,2.7,4,14,5);m.cyl('#20333f',tx,o.tower-1,-12,5,5,14,6.6);m.cyl('#e6e8e6',tx,o.tower+4,-12,6.9,1.2,14,6);m.cyl('#8c9498',tx,o.tower+5.2,-12,.25,7,6);g.cyl([.24,.42,.48],tx,o.tower+.4,-12,5.35,2.6,14,6);g.box([2.3,.3,.2],tx,o.tower+12,-12,.6,.6,.6);},o.seen);
 // 김포공항: 낮은 물결이 세 번 이어지는 지붕
 hall('김포공항',132,34,17,{seen:1.2,tower:46,roof:(m,g,bx,F)=>{const f=(t,k)=>17.6+Math.abs(Math.sin(t*Math.PI*3))**.8*4.6+(1-k)*2.2-k*1.2;roofs(m,148,-F-6,F+12,f,42,['#e7eae8','#dce1e0'],'#2f8f8a');for(let i=0;i<=6;i++)m.cyl('#eef0ee',-66+i*22,7.1,F+9.6,.42,f(i/6,.15)-8,8);for(let i=0;i<22;i++)bx(g,[.6,.5,.34],-66+i*6.3,F+5,17.2,2.4,.12,.3);}});
 // 인천공항: 날개처럼 둥글게 솟은 세 지붕을 기운 기둥과 줄이 잡아당긴다
 hall('인천공항',210,46,22,{seen:1.6,tower:72,roof:(m,g,bx,F)=>{const f=(t,k)=>{const u=t*3%1,c=Math.sin(clamp01(t===1?1:u)*Math.PI);return 23.5+7.5*Math.sin(t*Math.PI)+5.2*c**.7+(1-k)*3.6-2.5*(k*2-1)**2;};roofs(m,232,-F-9,F+18,f,54,['#eef1f0','#e2e7e7'],'#cfd8dc');for(let i=0;i<=12;i++){const a=-105+i*17.5,t=(a+116)/232;m.beam('#f3f5f4',[a,7.1,F+2],[a+(i%2?3:-3),f(t,.12)-1,F+15],.7);if(i%2===0)m.beam('#f3f5f4',[a,f(t,.5),0],[a,f(t,.5)+11,4],.6);}for(let i=0;i<36;i++)bx(g,[.62,.52,.36],-104+i*5.95,F+8,21.9,2.6,.12,.34);for(let i=0;i<54;i+=1){const t=(i+.5)/54;g.box([.20,.34,.62],(t-.5)*232,f(t,0)-1.35,F+18.1,3.9,.22,.12);}}});
}
root.NamsanSights={make};
})(globalThis);
