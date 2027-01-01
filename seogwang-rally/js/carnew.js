/* 새 차 다섯 대의 모양. 실제 회사의 차, 이름, 로고, 그 회사만의 생김새를 쓰지 않고 새로 지어낸다 */
(function(root){
'use strict';
const C=root.RallyCar,{TYPES,PAINT,EXTRA}=C,T=root.THREE,K=root.RallyKit,M=K.M,B='#131417';
const area=(g,c,l)=>{g.fillStyle=c;g.beginPath();l.forEach(p=>g.lineTo(...p));g.fill();};
const BASE={face:1,plain:1,low:1,lock:.315,bump:1.5};
Object.assign(TYPES,{
 // 산길 SUV: 짧은 앞뒤, 곧은 옆면과 높은 지붕, 큰 바퀴
 trail:{...BASE,low:0,twin:1,fw:1.32,rw:-1.3,r:.425,y0:.46,half:.97,wx:.755,gap:.05,deep:.4,nose:1.98,tail:-2.0,hood:1.2,belt:1.2,deck:1.3,door:-.2,doors:[.72,-.3,-1.02],swell:1.25,
  form:{top:[[-2,1.19],[0,1.2],[.95,1.215],[1.5,1.19],[1.98,1.13]],side:[[-2,1.1],[0,1.11],[1.4,1.1],[1.98,1.03]],wide:[[-2,.93],[-1.3,.95],[0,.93],[1.32,.95],[1.98,.93]],sq:5,sv:6.5,rn:.24,rt:.2,crown:.035,fend:[.015,.01],hip:[.02,.02],tuck:.035,crease:1,rake:[-.05,.02],
   cab:{F0:1.04,F1:.64,R1:-1.74,R0:-1.94,yb:[1.2,1.2],yr:[1.8,1.8],wb:.87,wr:.745,pw:1.15,bf:.09,br:.05,kf:.97,kr:.965,dome:.05,cf:.01,cr:.01,side:[[0,0,'post'],[.045,.03,'glass'],[.36,.37,'pillar'],[.40,.405,'glass'],[.665,.67,'pillar'],[.70,.705,'glass'],[.955,.955,'post']]}}},
 // 대형 세단: 높고 곧은 앞, 긴 바퀴 사이, 넓은 어깨, 따로 떨어진 트렁크
 saloon:{...BASE,twin:1,fw:1.56,rw:-1.46,r:.395,y0:.29,half:1.0,wx:.778,gap:.04,deep:.4,nose:2.44,tail:-2.5,hood:.98,belt:1.0,deck:1.13,door:-.1,doors:[.98,-.12,-1.06],swell:.55,nameY:.27,
  form:{top:[[-2.5,1.075],[-2.1,1.10],[-1.6,1.09],[0,1.03],[1.0,1.03],[1.7,1.0],[2.2,.94],[2.44,.885]],side:[[-2.5,.97],[-1.46,.985],[0,.945],[1.56,.935],[2.44,.84]],wide:[[-2.5,.93],[-1.46,.975],[0,.935],[1.56,.96],[2.44,.93]],sq:3.9,sv:5,rn:.4,rt:.34,crown:.035,fend:[.025,.02],hip:[.025,.035],tuck:.05,crease:1,rake:[-.05,.10],
   cab:{F0:1.04,F1:.28,R1:-.98,R0:-1.66,yb:[1.02,1.075],yr:[1.44,1.43],wb:.84,wr:.635,bf:.17,br:.15,kf:.95,kr:.87,dome:.065,side:[[0,0,'post'],[.05,.04,'glass'],[.44,.47,'pillar'],[.475,.51,'glass'],[.84,.90,'tailpost']]}}},
 // 정통 그란투리스모: 긴 보닛, 뒤로 물러난 낮은 객실, 꼬리까지 흐르는 지붕, 부푼 뒷바퀴 위
 longnose:{...BASE,fw:1.52,rw:-1.34,r:.36,y0:.215,half:.97,wx:.755,gap:.035,deep:.4,nose:2.44,tail:-2.06,hood:.845,belt:.93,deck:1.0,door:-.62,doors:[.5,-.72],swell:.45,hip:0,quad:1,nameY:.27,numZ:-.08,
  form:{top:[[-2.06,.955],[-1.8,.985],[-1.2,.97],[-.3,.925],[.45,.905],[1.1,.875],[1.55,.855],[1.95,.785],[2.44,.66]],side:[[-2.06,.84],[-1.34,.865],[-.4,.79],[.5,.785],[1.52,.82],[2.0,.72],[2.44,.58]],wide:[[-2.06,.88],[-1.34,.93],[-.3,.875],[.6,.87],[1.52,.92],[2.1,.90],[2.44,.85]],sq:3,sv:3.6,rn:.5,rt:.3,crown:.05,fend:[.055,.05],hip:[.035,.055],tuck:.07,rake:[-.14,.12],
   cab:{F0:.46,F1:-.34,R1:-.92,R0:-1.88,yb:[.91,.965],yr:[1.195,1.185],wb:.79,wr:.555,bf:.20,br:.10,kf:.95,kr:.72,dome:.055,cr:.055,side:[[0,0,'post'],[.05,.05,'glass'],[.52,.60,'pillar'],[.555,.64,'glass'],[.80,.84,'post']]}}},
 // 전기 그란투리스모: 엔진이 없어 짧고 낮은 코, 앞유리에서 꼬리까지 한 줄로 흐르는 지붕
 wide:{...BASE,fw:1.46,rw:-1.44,r:.365,y0:.205,half:1.0,wx:.775,gap:.035,deep:.42,nose:2.2,tail:-2.16,hood:.80,belt:.90,deck:.985,door:-.02,doors:[.92,-.42],swell:.4,ev:1,nameY:.315,
  form:{top:[[-2.16,.945],[-1.9,.965],[-1.2,.945],[0,.90],[.95,.865],[1.5,.825],[1.85,.745],[2.2,.60]],side:[[-2.16,.84],[-1.44,.85],[0,.745],[1.46,.81],[1.9,.69],[2.2,.53]],wide:[[-2.16,.90],[-1.44,.955],[0,.875],[1.46,.935],[2.2,.88]],sq:2.9,sv:3.4,rn:.52,rt:.3,crown:.055,fend:[.06,.05],hip:[.035,.05],tuck:.085,rake:[-.12,.14],
   cab:{F0:1.16,F1:.14,R1:-.66,R0:-1.92,yb:[.855,.95],yr:[1.175,1.165],wb:.80,wr:.54,bf:.24,br:.10,kf:.94,kr:.70,dome:.055,cr:.06,side:[[0,0,'pillar'],[.05,.05,'glass'],[.50,.56,'pillar'],[.525,.585,'glass'],[.82,.86,'post']]}}},
 // 택시: 타고 내리기 좋게 지붕이 높고 둥근 네 문 차
 taxi:{...BASE,twin:1,fw:1.36,rw:-1.3,r:.36,y0:.27,half:.92,wx:.72,gap:.04,deep:.38,nose:2.1,tail:-2.2,hood:.965,belt:.99,deck:1.11,door:-.1,doors:[.94,-.1,-.98],swell:.5,topv:.8,
  form:{top:[[-2.2,1.05],[-1.9,1.075],[-1.4,1.065],[0,1.0],[1.0,.995],[1.6,.945],[2.1,.84]],side:[[-2.2,.93],[-1.3,.945],[0,.905],[1.36,.90],[2.1,.77]],wide:[[-2.2,.85],[-1.3,.895],[0,.87],[1.36,.885],[2.1,.84]],sq:3.1,sv:4,rn:.44,rt:.34,crown:.045,fend:[.025,.015],hip:[.02,.025],tuck:.05,rake:[-.08,.10],
   cab:{F0:1.1,F1:.34,R1:-.9,R0:-1.54,yb:[.99,1.05],yr:[1.455,1.445],wb:.785,wr:.61,bf:.17,br:.14,kf:.95,kr:.87,dome:.07,side:[[0,0,'post'],[.05,.04,'glass'],[.45,.48,'pillar'],[.485,.52,'glass'],[.85,.90,'post']]}}}});
Object.assign(PAINT,{
 sanmaru(g,s){area(g,s.second,[[0,250],[300,230],[470,170],[1024,210],[1024,384],[0,384]]);g.fillStyle=s.accent;for(const [x,h] of [[120,60],[210,104],[320,70],[640,86],[760,128],[890,74]]){g.beginPath();g.moveTo(x-h*.9,262);g.lineTo(x,262-h);g.lineTo(x+h*.9,262);g.fill();}g.fillStyle='#fff';for(const [x,h] of [[210,104],[760,128]]){g.beginPath();g.moveTo(x-h*.28,262-h*.69);g.lineTo(x,262-h);g.lineTo(x+h*.28,262-h*.69);g.lineTo(x+h*.08,262-h*.78);g.lineTo(x-h*.08,262-h*.66);g.fill();}},
 hangang(g,s){const q=g.createLinearGradient(0,0,0,384);q.addColorStop(0,'#1f4653');q.addColorStop(1,'#0c222b');g.fillStyle=q;g.fillRect(0,0,1024,384);area(g,s.second,[[0,292],[1024,262],[1024,384],[0,384]]);g.lineWidth=6;for(let i=0;i<3;i++){g.strokeStyle=i%2?s.second:s.accent;g.beginPath();for(let x=0;x<=1024;x+=16){const y=276-x*.029-i*15+Math.sin(x*.013+i*.5)*9;x?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();}},
 noeul(g,s){const q=g.createLinearGradient(0,0,1024,0);[['#ffae3f',0],['#f0603a',.42],['#a8325c',.78],['#5c2355',1]].forEach(([c,t])=>q.addColorStop(t,c));g.fillStyle=q;g.fillRect(0,0,1024,384);g.lineCap='round';g.strokeStyle=s.second;for(const [y,w] of [[258,7],[272,3.5]]){g.lineWidth=w;g.beginPath();g.moveTo(300,y+44);g.bezierCurveTo(540,y+34,740,y+2,930,y-36);g.stroke();}},
 maru(g,s){g.lineCap='round';area(g,s.second,[[0,262],[90,270],[330,322],[640,300],[1024,214],[1024,384],[0,384]]);g.strokeStyle=s.accent;g.lineWidth=7;g.beginPath();g.moveTo(0,255);g.lineTo(92,263);g.bezierCurveTo(240,300,300,318,400,314);g.quadraticCurveTo(760,290,1024,206);g.stroke();},
 taxi(g,s){const y=216,q=17;g.fillStyle=s.second;g.fillRect(0,y-6,1024,q*2+12);g.fillStyle='#22262e';for(let i=0;i<61;i++)g.fillRect(i*q,y+(i%2)*q,q,q);g.fillRect(0,y-9,1024,3);g.fillRect(0,y+q*2+6,1024,3);}});
// 앞뒤 등을 차마다 따로 그린다
// 꼬리 끝을 따라 휘어 살짝 들린 날개. 차체 윗면에 붙는다
const lip=(x,col,w,z0,bow,h,d=.16)=>{const n=x.lite?8:14,p=i=>{const u=i/n*2-1,X=u*w/2,z=z0+bow*Math.pow(Math.abs(u),2.4);return x.V(X,(x.cast('y',1,X,z)??x.t.deck)+h*.5,z);};const P=[],I=[],L=Array.from({length:n+1},(_,i)=>p(i));L.forEach((q,i)=>{const e=Math.min(1,Math.min(i,n-i)/1.5),H=h*(.25+.75*e);for(const [dy,dz] of [[-H*.5-.03,d/2],[H*.1,d/2],[H*.5+.012,-d/2],[H*.5-.006,-d/2-.006],[-H*.5-.03,-d/2+.02]])P.push(q.x,q.y+dy,q.z+dz);if(i<n)for(let k=0;k<4;k++){const a=i*5+k,b=a+5;I.push(a,a+1,b,a+1,b+1,b);}});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);const f=g.toNonIndexed();f.computeVertexNormals();const N=f.attributes.normal,Q=f.attributes.position;let up=0;for(let i=0;i<N.count;i++)up+=N.getY(i);if(up<0){for(let i=0;i<Q.count;i+=3){const a=[Q.getX(i+1),Q.getY(i+1),Q.getZ(i+1)];Q.setXYZ(i+1,Q.getX(i+2),Q.getY(i+2),Q.getZ(i+2));Q.setXYZ(i+2,...a);}f.computeVertexNormals();}x.plain.add(f,col);};
const bar=(x,bag,c,y,w,h,z=1,o={})=>x.patch(bag,c,'z',z,0,y,w,h,{round:.06,off:.014,nu:18,nv:1,...o});
Object.assign(EXTRA,{
 sanmaru(x){const {t,H,plain,dark,lamp,rack,pipe,V,patch,tail,roofY,spec,lightbar}=x,y=t.hood-.25; // 산 모양으로 꺾인 등, 지붕 짐칸, 물길용 굴뚝
  patch(dark,'#15171a','z',1,0,y,H*1.74,.25,{round:.1,off:.012,nu:18,nv:3});for(const dy of [.05,-.045])patch(dark,'#6d757b','z',1,0,y+dy,.62,.03,{round:.1,off:.03,nu:8,nv:1});
  for(const q of [-1,1]){for(const [dx,dy,w,sk] of [[.52,.03,.2,.55],[.7,.03,.2,-.55]])patch(lamp,'#fff4d8','z',1,q*dx,y+dy,w,.045,{round:.05,off:.034,skew:q*sk,nu:5,nv:1});patch(lamp,'#ff9a2a','z',1,q*.62,y-.07,.3,.03,{round:.1,off:.034,nu:5,nv:1});
   for(const dy of [0,.13,.26])tail(q*(H-.2),t.deck-.34+dy,.2,.07,{round:.1});}
  rack(.26,-1.1,roofY+.15,.68);lightbar(roofY+.1,.32,.5,3);dark.box('#c86a2a',-.28,roofY+.24,-.7,.5,.18,.6);dark.box('#3c5b4a',.3,roofY+.22,-.52,.44,.14,.8);pipe('#1c1d20',V(-H+.02,1.08,1.1),V(-H+.03,roofY+.06,.42),.045);dark.box('#1c1d20',-H+.03,roofY+.1,.46,.12,.12,.15);
  dark.box('#23262a',0,.6,t.nose+.07,1.5,.14,.16);for(const q of [-1,1])dark.box('#d2452f',q*.5,.6,t.nose+.16,.07,.09,.04);for(const s of [-1,1])dark.box('#1c1d20',s*(H+.09),.44,0,.16,.05,1.5);},
 hangang(x){const {t,H,dark,lamp,patch,plain,tail,lightbar,roofY,pipe,V,seam}=x,y=t.hood-.2; // 네모난 두 겹 등, 물결 세 줄 숨구멍, 랠리용 앞 받침과 보조등
  for(const q of [-1,1]){patch(dark,'#0b0e11','z',1,q*(H-.27),y,.4,.17,{round:.08,off:.012,nu:9,nv:4});for(const dy of [.038,-.038])for(const k of [-.09,.09])patch(lamp,dy>0?'#fff4d8':'#dfeefc','z',1,q*(H-.27)+k,y+dy,.15,.052,{round:.12,off:.03,nu:4,nv:2});patch(lamp,'#ff9a2a','z',1,q*(H-.27),y-.11,.36,.024,{round:.1,off:.02,nu:6,nv:1});}
  patch(dark,'#0b0d0f','z',1,0,y,1.02,.17,{round:.06,off:.012,nu:16,nv:4});for(let r=0;r<3;r++)for(let i=0;i<10;i++)patch(dark,r===1?'#c9b27a':'#a9b9c0','z',1,(i-4.5)*.1,y+(r-1)*.05+Math.sin(i*1.05+r*.6)*.009,.098,.016,{round:0,off:.026,skew:Math.cos(i*1.05+r*.6)*.09,nu:2,nv:1});
  dark.box('#1a1d20',0,.49,t.nose+.06,1.12,.10,.10);for(const q of [-.34,.34])pipe('#1a1d20',V(q,.5,t.nose+.11),V(q,.74,t.nose+.11),.024);pipe('#1a1d20',V(-.62,.74,t.nose+.11),V(.62,.74,t.nose+.11),.026);for(const q of [-.45,-.15,.15,.45]){dark.cyl('#1a1b1e',q,.83,t.nose+.1,.085,.09,12,.085,Math.PI/2);lamp.add(new T.CylinderGeometry(.07,.07,.02,12),'#ffedc0',M(q,.83,t.nose+.152,0,1,1,1,Math.PI/2));}
  for(const q of [-1,1]){patch(dark,'#1a0c0c','z',-1,q*(H-.25),t.deck-.28,.2,.3,{round:.1,off:.01,nu:5,nv:6});for(let i=0;i<3;i++)patch(lamp,'#ff2010','z',-1,q*(H-.25),t.deck-.19-i*.09,.16,.06,{round:.12,off:.028,red:1,nu:4,nv:2});}bar(x,plain,'#c9b27a',t.deck-.17,1.24,.018,-1);
  for(const s of [-1,1]){seam('x',s,-1.06,(t.y0+t.belt)/2+.08,.012,t.belt-t.y0-.26);patch(dark,B,'x',s,-.88,t.belt-.13,.16,.035,{off:.022,nu:3,nv:2});patch(plain,'#c9b27a','x',s,0,t.y0+.17,2.1,.022,{round:0,off:.03,nu:6,nv:1});}
  plain.box(x.spec.color,0,roofY+.015,-.1,.42,.09,.40,0,-.05);dark.box('#0c0d0f',0,roofY+.022,.105,.35,.055,.02);pipe('#16181b',V(.4,roofY,-.9),V(.4,roofY+.34,-1.0),.009);lip(x,x.spec.color,1.5,t.tail+.16,.12,.035,.12);},
 noeul(x){const {t,H,dark,lamp,patch,plain,seam,pipe,V}=x,y=t.hood-.24; // 반쯤 지는 해 모양 앞등, 보닛 위로 나온 터보 엔진, 수평선처럼 가는 한 줄 뒷등
  for(const q of [-1,1]){patch(dark,'#120c10','z',1,q*.68,y+.01,.34,.13,{round:.5,off:.01,nu:10,nv:6});for(let i=0;i<3;i++)patch(lamp,i?'#ffd9a0':'#fff4d8','z',1,q*.68,y+.04-i*.038,.27-i*.06,.02,{round:.4,off:.03,nu:8,nv:1});}
  // 공기 식힘판: 은빛 살이 보인다
  patch(dark,'#0d0a0c','z',1,0,y-.165,1.5,.15,{round:.08,off:.012,nu:18,nv:3});patch(dark,'#aeb6bc','z',1,0,y-.165,.98,.1,{round:.02,off:.022,nu:12,nv:2});for(let i=0;i<4;i++)patch(dark,'#40464c','z',1,0,y-.2+i*.024,.96,.007,{round:0,off:.027,nu:12,nv:1});
  {const h=x.form.top(1.26)-.055,z=1.26; // 보닛 구멍과 엔진
   patch(dark,'#0b0c0e','y',1,0,z,.92,.98,{round:.12,off:.012,nu:10,nv:10});for(const s of [-1,1])plain.box(x.spec.color,s*.475,h+.03,z,.045,.05,1.0);
   dark.box('#5f666c',0,h+.03,z-.04,.56,.12,.72);for(const s of [-1,1]){dark.box('#d23322',s*.17,h+.115,z-.04,.19,.07,.66);for(let i=0;i<4;i++)dark.box('#f3c9bf',s*.17,h+.153,z-.27+i*.155,.13,.008,.05);}
   dark.box('#c3c9ce',0,h+.15,z-.06,.13,.1,.6);for(let i=0;i<4;i++)dark.cyl('#dfe3e6',0,h+.215,z-.27+i*.145,.045,.04,10,.055);
   for(const s of [-1,1]){const cx=s*.3,cz=z+.34,cy=h+.11; // 터보 한 쌍: 달팽이 모양 통과 앞을 보는 흡입구
    dark.add(new T.TorusGeometry(.082,.046,8,18),'#b8bec4',M(cx,cy,cz));dark.add(new T.CylinderGeometry(.062,.085,.13,14,1,true),'#e3e7ea',M(cx,cy,cz+.075,0,1,1,1,Math.PI/2));dark.cyl('#17191c',cx,cy,cz+.06,.058,.02,14,.058,Math.PI/2);for(let i=0;i<5;i++)dark.box('#d9dde0',cx,cy,cz+.073,.1,.012,.008,0,0,i*.628);dark.add(new T.TorusGeometry(.064,.011,6,16),'#ffb347',M(cx,cy,cz+.14));
    pipe('#a9683c',V(cx,cy-.02,cz-.05),V(s*.3,h+.07,z-.02),.038);pipe('#d8dde1',V(cx-s*.06,cy+.07,cz-.02),V(s*.05,h+.2,z+.2),.03);pipe('#2b2e33',V(s*.28,h+.06,z-.1),V(s*.36,h-.02,z-.44),.034);}}
  for(const s of [-1,1])for(let i=0;i<3;i++)patch(dark,'#0d0e10','x',s,.84-i*.1,t.belt-.2,.045,.16,{round:.3,off:.012,nu:1,nv:4});
  // 뒤: 움푹한 검은 띠 안에 가는 한 줄, 끝에서 두 겹으로 갈라진다
  const ty=t.deck-.135;bar(x,dark,'#120a0c',ty-.012,H*1.66,.085,-1,{round:.35});bar(x,lamp,'#ff2010',ty+.012,H*1.56,.017,-1,{off:.03,red:1,round:0});for(const q of [-1,1])for(let i=0;i<2;i++)patch(lamp,'#ff2010','z',-1,q*(H-.34+i*.03),ty-.012-i*.022,.3-i*.08,.011,{round:0,off:.03,red:1,nu:6,nv:1});
  lip(x,'#4b1c42',1.42,t.tail+.13,.13,.05,.14);patch(dark,'#0c0d0f','z',-1,0,t.y0+.1,H*1.5,.22,{round:.12,off:.062,nu:14,nv:3});for(let i=-2;i<=2;i++)dark.box('#1b1d21',i*.2,t.y0+.07,t.tail-.03,.02,.16,.24);
  for(const q of [-1,1])for(const k of [0,.12]){dark.cyl('#d5dade',q*(.52+k),t.y0+.1,t.tail+.0,.05,.2,16,.05,Math.PI/2);dark.cyl('#070708',q*(.52+k),t.y0+.1,t.tail-.101,.038,.006,12,.038,Math.PI/2);}},
 maru(x){const {t,H,dark,lamp,patch,plain,roofY,seam}=x,y=t.hood-.30,mint='#1fb09c'; // 전기차: 숨구멍과 배기구가 없고, 처마처럼 끝이 들린 가는 빛줄기
  const eave=(z,y0,w,c,{bag=lamp,h=.02,...o}={})=>patch(bag,c,'z',z,0,y0,w,h,{round:.02,off:.032,bend:.075,nu:24,nv:h>.05?4:1,...o});
  eave(1,y-.03,H*1.72,'#0d1114',{bag:dark,h:.1,off:.014,round:.3});eave(1,y,H*1.7,'#f2fdff');for(const q of [-1,1])for(let i=0;i<3;i++)patch(lamp,'#eaf6ff','z',1,q*(H-.26-i*.085),y-.05+.075*Math.pow((H-.26-i*.085)/(H*.86),2.6),.062,.03,{round:.15,off:.024,nu:3,nv:1});
  patch(dark,'#0f1215','z',1,0,t.y0+.13,H*1.5,.09,{round:.3,off:.062,nu:16,nv:2});patch(lamp,mint,'z',1,0,t.y0+.05,H*1.1,.014,{round:0,off:.064,nu:12,nv:1});
  const ty=t.deck-.17;eave(-1,ty-.018,H*1.72,'#140a0c',{bag:dark,h:.075,off:.014,round:.3});eave(-1,ty-.006,H*1.68,'#ff2010',{red:1});
  lip(x,'#101418',1.44,t.tail+.13,.14,.035,.15);patch(dark,'#0c0e10','z',-1,0,t.y0+.09,H*1.56,.2,{round:.12,off:.062,nu:14,nv:3});for(let i=-3;i<=3;i++)dark.box('#1c2024',i*.2,t.y0+.05,t.tail-.02,.018,.15,.26);patch(lamp,mint,'z',-1,0,t.y0+.185,H*1.2,.012,{round:0,off:.068,nu:12,nv:1});
  for(const s of [-1,1]){patch(lamp,mint,'x',s,(t.fw+t.rw)/2,t.y0+.16,1.5,.014,{round:0,off:.04,nu:6,nv:1});for(const q of [-1,1])patch(dark,'#1c2226','y',1,q*.4,1.5,.03,.5,{round:.2,off:.006,nu:1,nv:5});}},
 taxi(x){const {t,H,dark,lamp,patch,plain,roofY,stick,seam,pipe,V}=x,y=t.hood-.22; // 지붕 표시등을 켠 서광 택시
  for(const q of [-1,1]){patch(dark,'#14171a','z',1,q*(H-.27),y,.36,.19,{round:.35,off:.01,nu:9,nv:6});patch(lamp,'#a9b6be','z',1,q*(H-.27),y,.3,.14,{round:.35,off:.016,nu:8,nv:5});for(const k of [-.07,.07])patch(lamp,'#fff4d8','z',1,q*(H-.27)+k,y+.008,.1,.1,{round:1,off:.028,nu:6,nv:6});patch(lamp,'#ff9a2a','z',1,q*(H-.27),y-.125,.3,.03,{round:.3,off:.018,nu:6,nv:1});}
  patch(dark,'#0d0f11','z',1,0,y-.02,.92,.12,{round:.2,off:.012,nu:14,nv:3});for(let i=0;i<11;i++)patch(dark,i%2?'#f4efe2':'#2a2f36','z',1,(i-5)*.08,y-.02,.076,.05,{round:0,off:.024,nu:1,nv:1});
  for(const q of [-1,1]){dark.cyl('#1a1b1e',q*.28,t.y0+.3,t.nose+.06,.1,.09,14,.1,Math.PI/2);lamp.add(new T.CylinderGeometry(.084,.084,.02,14),'#ffedc0',M(q*.28,t.y0+.3,t.nose+.112,0,1,1,1,Math.PI/2));}
  // 지붕 표시등: 앞뒤에서 글자가 보인다
  dark.box('#1b1d20',0,roofY+.03,-.16,.74,.05,.3);plain.box('#fff3cf',0,roofY+.15,-.16,.7,.2,.22);plain.box(x.spec.color,0,roofY+.262,-.16,.72,.025,.24);stick('sign',.66,.155,0,roofY+.15,-.045);stick('sign',.66,.155,0,roofY+.15,-.275,Math.PI);
  for(const q of [-1,1]){patch(dark,'#1a0c0c','z',-1,q*(H-.19),t.deck-.25,.24,.28,{round:.3,off:.01,nu:6,nv:6});for(const dy of [.065,-.025])patch(lamp,'#ff2010','z',-1,q*(H-.19),t.deck-.25+dy,.19,.07,{round:.35,off:.028,red:1,nu:5,nv:3});patch(lamp,'#ffb03a','z',-1,q*(H-.19),t.deck-.345,.19,.04,{round:.35,off:.026,nu:5,nv:1});}
  plain.box(x.spec.color,0,roofY-.085,-.99,.96,.025,.16,0,.16);for(const s of [-1,1]){seam('x',s,-1.0,(t.y0+t.belt)/2+.06,.012,t.belt-t.y0-.26);patch(dark,B,'x',s,-.82,t.belt-.13,.15,.035,{off:.022,nu:3,nv:2});}}});
})(globalThis);
