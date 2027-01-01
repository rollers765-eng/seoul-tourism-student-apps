/* 처음부터 달려 온 차들의 새 몸. 색과 번호와 장식은 그대로 두고 비율과 곡면을 다시 만들었다. 모두 서광 랠리에서 지어낸 모양이다 */
(function(root){
'use strict';
const C=root.RallyCar,{TYPES,EXTRA}=C,T=root.THREE,K=root.RallyKit,M=K.M,B='#131417';
const BASE={face:1,plain:1,low:1,lock:.315,bump:1.6,twin:1};
Object.assign(TYPES,{
 // 랠리 해치백: 짧은 앞뒤, 벌어진 바퀴 집, 가파른 뒷유리
 hatch:{...BASE,fw:1.28,rw:-1.2,r:.35,y0:.245,half:.93,wx:.74,gap:.05,deep:.38,nose:2.02,tail:-1.82,hood:.95,belt:.97,deck:1.10,door:-.2,doors:[.86,-.44],swell:1.25,nameY:.285,
  form:{top:[[-1.82,1.03],[-1.4,1.04],[0,.99],[.9,.985],[1.4,.95],[1.8,.875],[2.02,.81]],side:[[-1.82,.93],[-1.2,.95],[0,.895],[1.28,.915],[2.02,.77]],wide:[[-1.82,.84],[-1.2,.89],[0,.86],[1.28,.89],[2.02,.84]],sq:4.2,sv:4.4,rn:.36,rt:.24,crown:.04,fend:[.035,.03],hip:[.045,.05],tuck:.05,crease:1,rake:[-.08,.05],
   cab:{F0:1.0,F1:.34,R1:-1.16,R0:-1.6,yb:[.98,1.03],yr:[1.42,1.41],wb:.79,wr:.64,bf:.17,br:.10,kf:.95,kr:.90,dome:.06,side:[[0,0,'post'],[.05,.04,'glass'],[.50,.54,'pillar'],[.54,.58,'glass'],[.79,.83,'post']]}}},
 // 머슬카: 긴 보닛, 뚝 끊긴 앞, 잘록한 허리와 부푼 뒤 어깨
 muscle:{...BASE,fw:1.5,rw:-1.34,r:.37,y0:.245,half:1.0,wx:.775,gap:.05,deep:.4,nose:2.44,tail:-2.14,hood:.985,belt:.98,deck:1.10,door:-.62,doors:[.46,-.74],swell:.8,nameY:.27,numZ:-.1,
  form:{top:[[-2.14,1.03],[-1.85,1.055],[-1.3,1.04],[-.3,.985],[.5,.985],[1.3,.98],[2.0,.95],[2.44,.90]],side:[[-2.14,.93],[-1.34,.955],[-.4,.86],[.5,.87],[1.5,.895],[2.44,.82]],wide:[[-2.14,.90],[-1.34,.965],[-.35,.885],[.6,.895],[1.5,.945],[2.44,.90]],sq:4.8,sv:4.6,rn:.3,rt:.28,crown:.045,fend:[.03,.055],hip:[.025,.06],crease:1,tuck:.06,rake:[.05,.14],
   cab:{F0:.5,F1:-.16,R1:-.86,R0:-1.84,yb:[.98,1.035],yr:[1.345,1.33],wb:.82,wr:.60,bf:.15,br:.08,kf:.96,kr:.80,dome:.05,side:[[0,0,'post'],[.05,.05,'glass'],[.54,.60,'pillar'],[.58,.64,'glass'],[.73,.77,'post']]}}},
 // 스포츠 세단: 쐐기처럼 낮은 코, 짧은 트렁크, 네 문
 sedan:{...BASE,fw:1.42,rw:-1.34,r:.355,y0:.22,half:.96,wx:.745,gap:.04,deep:.4,nose:2.28,tail:-2.22,hood:.86,belt:.93,deck:1.04,door:-.1,doors:[.94,-.12,-.98],swell:.55,nameY:.275,
  form:{top:[[-2.22,.99],[-1.9,1.015],[-1.4,1.0],[0,.94],[1.0,.91],[1.6,.845],[2.05,.74],[2.28,.66]],side:[[-2.22,.87],[-1.34,.89],[0,.82],[1.42,.825],[2.28,.59]],wide:[[-2.22,.87],[-1.34,.925],[0,.87],[1.42,.905],[2.28,.86]],sq:3.3,sv:4,rn:.46,rt:.3,crown:.045,fend:[.045,.04],hip:[.03,.045],crease:1,tuck:.06,rake:[-.14,.10],
   cab:{F0:1.06,F1:.2,R1:-.84,R0:-1.7,yb:[.925,.995],yr:[1.315,1.30],wb:.80,wr:.59,bf:.19,br:.12,kf:.95,kr:.82,dome:.06,side:[[0,0,'post'],[.05,.045,'glass'],[.45,.49,'pillar'],[.48,.525,'glass'],[.82,.87,'post']]}}},
 // 정통 오프로더: 둥근 눈, 세운 앞유리, 몸 밖으로 나온 두꺼운 바퀴 덮개
 offroad:{...BASE,low:0,fw:1.28,rw:-1.26,r:.435,y0:.49,half:.95,wx:.745,gap:.05,deep:.4,nose:1.94,tail:-1.9,hood:1.22,belt:1.24,deck:1.36,door:-.24,doors:[.66,-.42],swell:1.7,bump:1.3,
  form:{top:[[-1.9,1.24],[0,1.25],[.8,1.25],[1.5,1.225],[1.94,1.17]],side:[[-1.9,1.13],[0,1.14],[1.3,1.11],[1.94,1.04]],wide:[[-1.9,.87],[0,.885],[1.3,.86],[1.94,.80]],sq:3.6,sv:4.6,rn:.30,rt:.22,crown:.06,fend:[.035,.01],hip:[.05,.05],tuck:.03,rake:[0,0],
   cab:{F0:.84,F1:.6,R1:-1.72,R0:-1.82,yb:[1.25,1.25],yr:[1.86,1.86],wb:.80,wr:.72,pw:1.1,bf:.08,br:.05,kf:.97,kr:.965,dome:.06,cf:.01,cr:.01,side:[[0,0,'post'],[.05,.04,'glass'],[.38,.385,'post'],[.46,.465,'glass'],[.70,.705,'post'],[.77,.775,'glass'],[.94,.94,'post']]}}},
 // 파이프 버기: 물방울 모양 몸통에 뼈대를 두르고 바퀴는 밖으로 드러난다
 buggy:{open:1,twin:1,face:1,plain:1,lock:.42,fw:1.36,rw:-1.14,r:.46,y0:.40,half:.62,wx:.88,nose:1.9,tail:-1.34,hood:.8,belt:.86,deck:.92,door:-.1,
  form:{top:[[-1.34,.84],[-.7,.88],[.4,.90],[.85,.95],[1.35,.86],[1.9,.66]],side:[[-1.34,.70],[0,.72],[.9,.75],[1.9,.56]],wide:[[-1.34,.42],[-.6,.60],[.5,.60],[1.2,.46],[1.9,.33]],sq:2.6,sv:3,rn:.34,rt:.2,crown:.06,tuck:.1}},
 // 마을버스: 둥근 모서리의 상자, 아래까지 내려온 큰 창
 bus:{...BASE,low:0,lock:.3,fw:1.56,rw:-1.42,r:.405,y0:.33,half:1.07,wx:.82,gap:.045,deep:.42,nose:2.42,tail:-2.4,hood:1.16,belt:1.2,deck:1.24,door:1.42,doors:0,swell:.8,bump:1.7,nameY:.2,numZ:-.04,numY:.42,
  form:{sit:1.42,plainIn:1,top:[[-2.4,1.2],[2.42,1.2]],side:[[-2.4,1.13],[2.42,1.13]],wide:[[-2.4,1.0],[-1.4,1.02],[1.56,1.02],[2.42,1.0]],sq:6,sv:7,rn:.26,rt:.22,crown:.015,hip:[.012,.012],tuck:.02,
   cab:{F0:2.37,F1:2.22,R1:-2.26,R0:-2.34,yb:[1.2,1.2],yr:[2.22,2.22],wb:.995,wr:.925,pw:1.5,bf:.15,br:.1,kf:.985,kr:.985,dome:.1,cap:1,cf:.03,cr:.02,side:[[0,0,'post'],[.03,.03,'glass'],[.165,.165,'pillar'],[.18,.18,'glass'],[.335,.335,'pillar'],[.35,.35,'glass'],[.505,.505,'pillar'],[.52,.52,'glass'],[.675,.675,'pillar'],[.69,.69,'glass'],[.845,.845,'pillar'],[.86,.86,'glass'],[.975,.975,'post']]}}}});
const both=f=>{f(-1);f(1);};
Object.assign(EXTRA,{
 baram(x){const {lens,RED,AMB,t,H,spec,plain,dark,lamp,patch,head,roofY,stick,lightbar,V,pipe,form,lite}=x,y=t.hood-.2; // 바람결처럼 뒤로 누운 등, 지붕 숨구멍과 뒷날개
  both(q=>{lens(6,1,q*(H-.325),y,.43,.21,{round:.6,skew:q*.1});lens(1,1,q*(H-.325),y+.012,.385,.16,{round:.6,off:.016,skew:q*.1,n:2});lens(2,1,q*(H-.325),y-.084,.34,.018,{round:1,off:.018,skew:q*.1,n:14,col:'#eef6ff'});lens(4,1,q*(H-.215),y-.15,.18,.045,{round:.7,col:AMB});});
  patch(dark,'#0a0b0d','z',1,0,y-.02,.86,.14,{round:.1,off:.012,nu:12,nv:3});for(let i=0;i<3;i++)patch(dark,'#767e85','z',1,0,y-.06+i*.04,.82,.01,{round:0,off:.022,nu:10,nv:1});patch(plain,spec.accent,'z',1,0,y-.02,.11,.07,{round:.3,off:.028,nu:3,nv:2});
  patch(dark,'#0a0b0d','z',1,0,t.y0+.25,1.02,.13,{round:.12,off:.014,nu:14,nv:3});for(let i=-3;i<=3;i++)patch(dark,'#3a3f45','z',1,i*.15,t.y0+.25,.012,.11,{round:0,off:.024,nu:1,nv:2});both(q=>patch(dark,'#0a0b0d','z',1,q*(H-.19),t.y0+.245,.15,.14,{round:.3,off:.014,nu:4,nv:4}));
  both(q=>{patch(dark,'#0c0d10','y',1,q*.34,1.2,.26,.2,{round:.25,off:.006,nu:3,nv:4});for(let i=0;i<3;i++)patch(dark,'#41474e','y',1,q*.34,1.14+i*.06,.22,.012,{round:0,off:.014,nu:3,nv:1});});
  lightbar(t.hood-.09,t.nose+.0,.42,4);both(q=>pipe('#1a1b1e',V(q*.3,t.hood-.1,t.nose),V(q*.3,t.y0+.3,t.nose-.02),.018));
  plain.box(spec.second,0,roofY+.02,.08,.40,.08,.42,0,-.07);dark.box('#0c0d0f',0,roofY+.028,.295,.33,.05,.02);stick('num',.5,.5,0,roofY+.012,-.46,Math.PI,-Math.PI/2);pipe('#16181b',V(.42,roofY,-.9),V(.42,roofY+.34,-1.0),.008);
  const wz=-1.3,wy=roofY+.04;plain.box(spec.second,0,wy+.05,wz-.02,1.24,.028,.3,0,.12);plain.box(spec.accent,0,wy+.085,wz-.165,1.24,.05,.02);both(q=>{plain.box(spec.second,q*.63,wy+.035,wz-.03,.02,.13,.32);dark.box(B,q*.36,wy-.01,wz+.04,.035,.12,.12);});
  both(q=>{lens(6,-1,q*(H-.215),t.deck-.29,.25,.31,{round:.5,skew:q*.16});for(let i=0;i<3;i++)lens(3,-1,q*(H-.215),t.deck-.2-i*.09,.222,.078,{round:.5,off:.016,skew:q*.16,col:RED});});
  patch(dark,'#0c0d0f','z',-1,0,t.y0+.1,H*1.5,.2,{round:.12,off:.062,nu:14,nv:3});for(let i=-2;i<=2;i++)dark.box('#1c1e22',i*.17,t.y0+.05,t.tail-.02,.016,.13,.2);},
 bulmat(x){const {lens,RED,AMB,t,H,spec,plain,dark,lamp,patch,V,pipe,seam,form}=x,y=t.hood-.215; // 동그란 네 눈, 보닛 위로 솟은 숨구멍, 옆으로 나온 배기관
  lens(6,1,0,y-.045,H*1.72,.205,{round:.55});for(let i=0;i<5;i++)for(const q of [-1,1]){patch(dark,i%2?'#e2641f':'#ffb02e','z',1,q*(.05+i*.088),y-.03+i*.008,.022,.17-i*.018,{round:.7,off:.022,skew:0,taper:0,nu:1,nv:4});} // 가운데가 높은 불꽃 모양 살
  both(q=>{for(const o of [0,.2]){const k=o?.76:1;lens(1,1,q*(H-.25-o),y-.01-(o?.03:0),.2*k,.2*k,{round:1,off:.014,bulge:.022,rim:1.7,col:o?'#ffd08a':'#fff4d8'});}lens(4,1,q*(H-.24),y-.2,.21,.06,{round:.6,col:AMB});});
  patch(dark,'#0a0a0c','z',1,0,t.y0+.25,1.2,.1,{round:.2,off:.014,nu:14,nv:2});
  const h=form.top(1.25);plain.box('#17181b',0,h+.055,1.25,.52,.15,.66,0,.04);dark.box('#0b0c0e',0,h+.065,1.585,.44,.1,.02);for(let i=0;i<3;i++)dark.box('#aab1b7',0,h+.035+i*.03,1.598,.42,.007,.008);both(q=>{plain.box(spec.accent,q*.19,h+.134,1.25,.05,.006,.64,0,.04);for(let i=0;i<4;i++)patch(dark,'#0d0e10','y',1,q*.56,1.5-i*.1,.2,.045,{round:.3,off:.008,skew:q*.2,nu:3,nv:1});dark.cyl('#c9ced2',q*.4,form.top(2.1)+.02,2.1,.026,.02,10,.026);});
  both(s=>{for(const o of [0,.1]){pipe('#c9ced2',V(s*(H-.05),t.y0-.02+o,.86),V(s*(H+.0),t.y0-.02+o,-.74),.042);pipe('#8f969c',V(s*(H-.2),t.y0+.06+o,1.0),V(s*(H-.05),t.y0-.02+o,.86),.042);}for(let i=0;i<2;i++)patch(dark,'#0d0e10','x',s,-.98-i*.09,t.belt-.19,.04,.17,{round:.3,off:.012,skew:-.2,nu:1,nv:4});});
  const wz=t.tail+.2;plain.box('#17181b',0,t.deck+.15,wz,1.62,.032,.28,0,.14);both(q=>{plain.box('#17181b',q*.82,t.deck+.15,wz,.02,.11,.3);dark.box(B,q*.5,t.deck+.04,wz+.03,.04,.2,.12);});plain.box(spec.accent,0,t.deck+.185,wz-.135,1.62,.03,.02);
  lens(6,-1,0,t.deck-.27,H*1.76,.19,{round:.45,off:.008,bulge:0});both(q=>{for(const o of [0,.165,.33])lens(3,-1,q*(H-.2-o),t.deck-.27,.148,.15,{round:.45,off:.016,col:RED});});
  patch(dark,'#0c0d0f','z',-1,0,t.y0+.1,H*1.5,.2,{round:.12,off:.062,nu:14,nv:3});},
 bam(x){const {lens,RED,AMB,t,H,spec,plain,dark,lamp,patch,V,pipe,seam,roofY}=x,y=t.hood-.24,teal=spec.accent; // 달빛처럼 가는 눈, 밤하늘 줄 등, 높은 뒷날개
  both(q=>{lens(6,1,q*(H-.365),y,.5,.14,{round:.6,skew:q*.17});for(const k of [-.14,0,.14])lens(1,1,q*(H-.365)+k,y+.008+q*k*.17,.128,.1,{round:.75,off:.016,skew:q*.17,col:'#f6faff'});lens(2,1,q*(H-.365),y-.056,.45,.014,{round:1,off:.018,skew:q*.17,col:teal});});
  patch(dark,'#08090d','z',1,0,y-.17,1.34,.15,{round:.14,off:.012,nu:18,nv:3});for(let r=0;r<2;r++)for(let i=0;i<9;i++)patch(dark,'#4a5168','z',1,(i-4)*.13+(r?.065:0),y-.2+r*.06,.05,.03,{round:.9,off:.022,nu:2,nv:2});both(q=>patch(dark,'#08090d','z',1,q*(H-.16),y-.19,.13,.2,{round:.2,off:.014,skew:q*.1,nu:4,nv:4}));
  both(q=>{patch(dark,'#0b0c12','y',1,q*.36,1.42,.15,.4,{round:.3,off:.006,nu:2,nv:5});for(let i=0;i<4;i++)patch(dark,'#3b4056','y',1,q*.36,1.3+i*.08,.13,.012,{round:0,off:.014,nu:2,nv:1});seam('y',1,q*.17,1.5,.008,1.0);});
  both(s=>{patch(plain,teal,'x',s,(t.fw+t.rw)/2,t.y0+.16,1.7,.02,{round:0,off:.04,nu:6,nv:1});patch(dark,'#0b0c12','x',s,.86,t.belt-.27,.14,.13,{round:.2,off:.012,skew:.3,nu:3,nv:3});patch(plain,teal,'x',s,.86,t.belt-.27,.1,.014,{round:0,off:.02,nu:2,nv:1});});patch(plain,teal,'z',1,0,t.y0+.02,H*1.5,.018,{round:0,off:.064,nu:16,nv:1});
  const wy=t.deck+.26,wz=t.tail+.16;plain.box(spec.color,0,wy,wz,1.66,.028,.3,0,.13);plain.box(teal,0,wy+.035,wz-.145,1.66,.03,.016);both(q=>{plain.box(spec.color,q*.84,wy-.01,wz-.01,.02,.14,.32);dark.box('#14161f',q*.46,wy-.15,wz+.06,.03,.28,.16,0,.2);});
  const ty=t.deck-.17;lens(6,-1,0,ty-.005,H*1.64,.115,{round:.7});lens(7,-1,0,ty+.028,H*1.5,.02,{round:1,off:.018,col:RED});both(q=>{for(let i=0;i<4;i++)lens(3,-1,q*(H-.235-i*.085),ty-.016,.078,.062,{round:.5,off:.016,skew:q*.25,col:RED});});
  patch(dark,'#0b0c10','z',-1,0,t.y0+.1,H*1.52,.21,{round:.12,off:.062,nu:14,nv:3});for(let i=-3;i<=3;i++)dark.box('#1a1c24',i*.15,t.y0+.05,t.tail-.02,.016,.14,.22);
  plain.box('#ffe07a',0,roofY+.055,-.3,.46,.11,.17);dark.box(B,0,roofY+.0,-.3,.5,.03,.2);},
 cream(x){const {lens,RED,AMB,t,H,spec,plain,dark,lamp,patch,rack,spare,lightbar,roofY,V,pipe}=x,y=t.hood-.23; // 동그란 눈과 능선 모양 숨구멍, 지붕 짐과 뒤에 매단 바퀴
  lens(6,1,0,y-.01,1.32,.29,{round:.5});for(let r=0;r<3;r++)for(const [dx,w,sk] of [[-.24,.17,.5],[-.09,.15,-.55],[.06,.16,.62],[.215,.17,-.5]])patch(dark,r===1?'#d08a2e':'#aeb5ae','z',1,dx,y-.085+r*.072,w,.02,{round:0,off:.024,skew:sk,nu:2,nv:1}); // 능선처럼 오르내리는 세 줄
  both(q=>{const X=q*(H-.43);lens(1,1,X,y,.285,.285,{round:1,off:.02,bulge:.035,rim:2});lens(4,1,q*(H-.25),y-.02,.06,.15,{round:.9,col:AMB});});
  dark.box('#1c1d20',0,.66,t.nose+.09,1.66,.15,.15);both(q=>{dark.box('#2a2c30',q*.83,.66,t.nose+.02,.1,.15,.24);dark.add(new T.TorusGeometry(.05,.016,6,12),'#d2452f',M(q*.42,.65,t.nose+.18));});dark.cyl('#5a6066',0,.69,t.nose+.17,.06,.34,10,.06,0,Math.PI/2);for(const q of [-.42,.42])pipe('#1c1d20',V(q,.72,t.nose+.12),V(q,1.0,t.nose+.1),.022);pipe('#1c1d20',V(-.42,1.0,t.nose+.1),V(.42,1.0,t.nose+.1),.024);
  rack(.42,-1.62,roofY+.13,.66);dark.box('#8a5a34',.24,roofY+.24,-1.2,.56,.2,.46);dark.box('#4f6b45',-.34,roofY+.22,-1.15,.4,.16,.6);dark.box('#d08a2e',-.1,roofY+.2,-.4,.88,.12,.34);for(const z of [-1.3,-1.06])dark.box('#1c1d20',.24,roofY+.345,z,.57,.008,.03);lightbar(roofY+.1,.5,.5,4);
  pipe('#1c1d20',V(H-.05,1.1,1.02),V(H-.14,roofY+.06,.55),.042);dark.box('#1c1d20',H-.14,roofY+.1,.57,.12,.12,.13);
  both(s=>{dark.box('#1c1d20',s*(H+.03),.45,0,.18,.045,1.4);for(const z of [-.5,.5])pipe('#1c1d20',V(s*(H-.15),.56,z),V(s*(H+.03),.45,z),.02);patch(dark,'#2b302b','x',s,.95,1.03,.24,.12,{round:.2,off:.012,nu:3,nv:3});for(let i=0;i<3;i++)patch(dark,'#8d958d','x',s,.95,1.0+i*.03,.2,.008,{round:0,off:.02,nu:3,nv:1});});
  spare(.06,1.13,t.tail-.15,1.16,1.57);dark.box('#1c1d20',.06,1.13,t.tail-.03,.3,.3,.06);both(s=>pipe('#c9ced2',V(-.6+s*.12,.68,t.tail-.05),V(-.6+s*.12,roofY+.08,t.tail+.06),.015));for(let i=0;i<6;i++)pipe('#c9ced2',V(-.72,.76+i*.21,t.tail-.045+i*.015),V(-.48,.76+i*.21,t.tail-.045+i*.015),.013);
  both(q=>{lens(6,-1,q*(H-.19),t.deck-.42,.155,.3,{round:.8});lens(3,-1,q*(H-.19),t.deck-.37,.13,.16,{round:.85,off:.016,col:RED});lens(4,-1,q*(H-.19),t.deck-.505,.13,.1,{round:.85,off:.016,col:'#ffb03a'});});},
 village01(x){const {lens,RED,AMB,t,H,spec,plain,dark,lamp,patch,stick,roofY,V,pipe,seam,head,lite}=x,y=t.y0+.40; // 둥근 눈매, 앞뒤 노선판, 접히는 앞문
  both(q=>{lens(6,1,q*(H-.3),y,.44,.25,{round:.85});lens(1,1,q*(H-.3),y,.4,.212,{round:.85,off:.016,n:2});lens(4,1,q*(H-.3),y-.168,.37,.052,{round:.8,col:AMB});});
  patch(dark,'#16201b','z',1,0,y-.03,.72,.13,{round:.25,off:.012,nu:12,nv:3});for(let i=0;i<3;i++)patch(dark,'#8fa79a','z',1,0,y-.07+i*.04,.64,.01,{round:0,off:.022,nu:10,nv:1});
  plain.box('#ae302d',0,2.1,2.215,1.5,.25,.1,0,-.1);stick('sign',1.1,.215,0,2.1,2.272,0,-.1);stick('sign',1.0,.2,0,2.09,t.tail+.085,Math.PI,.05);both(s=>stick('sign',.9,.19,s*(H-.04),1.03,-1.42+1.06,s*Math.PI/2));
  // 앞문: 차의 오른쪽
  {const s=-1;for(const z of [1.02,.71,.40])seam('x',s,z,.80,.012,.74);patch(dark,'#1c2422','x',s,.71,.80,.60,.70,{round:.03,off:.006,nu:3,nv:4});for(const z of [.865,.555]){patch(plain,spec.color,'x',s,z,.62,.24,.28,{round:.06,off:.012,nu:2,nv:2});patch(dark,'#3b4a48','x',s,z,.96,.24,.32,{round:.06,off:.012,nu:2,nv:3});}pipe('#ffcf3a',V(s*(H-.035),.7,.71),V(s*(H-.035),1.1,.71),.014);}
  plain.box('#e8efe6',0,roofY+.03,-.7,1.05,.16,1.35);dark.box('#9aa3a0',0,roofY+.115,-.7,.66,.02,.95);for(let i=0;i<5;i++)dark.box('#4c5552',0,roofY+.13,-1.05+i*.175,.6,.012,.03);for(const z of [.55,1.35]){plain.box('#dfe7dd',0,roofY-.005,z,.6,.05,.45);}both(s=>{for(const z of [2.0,-2.0])plain.box('#ffb03a',s*.62,roofY-.05,z,.12,.05,.06);});
  both(q=>{lens(6,-1,q*(H-.16),.86,.18,.51,{round:.8});for(const [dy,k,c] of [[.155,3,RED],[0,3,RED],[-.155,4,'#ffb03a']])lens(k,-1,q*(H-.16),.86+dy,.14,.14,{round:1,off:.016,col:c});});
  patch(dark,'#17211c','z',-1,0,.80,1.0,.17,{round:.1,off:.012,nu:10,nv:3});for(let i=0;i<4;i++)patch(dark,'#506058','z',-1,0,.74+i*.04,.94,.01,{round:0,off:.022,nu:8,nv:1});seam('z',-1,0,.92,H*1.2,.01);
  // 손님 자리와 손잡이
  dark.box('#1b211f',0,1.06,0,1.84,.04,4.4);if(!lite)for(let i=0;i<5;i++)both(s=>{const z=.55-i*.56;dark.box('#2d6fb0',s*.62,1.32,z,.5,.44,.1,0,-.12);dark.box('#2d6fb0',s*.62,1.14,z+.18,.5,.08,.34);});for(let i=0;i<4;i++)pipe('#ffcf3a',V(-.34,1.1,.5-i*.75),V(-.34,2.2,.5-i*.75),.016);pipe('#ffcf3a',V(-.34,2.12,.9),V(-.34,2.12,-2.0),.014);
  both(s=>{pipe('#1a1c1e',V(s*(H-.1),2.0,2.16),V(s*(H+.08),1.86,2.42),.016);dark.box('#1a1c1e',s*(H+.09),1.7,2.44,.15,.27,.05);});},
 ttang(x){const {lens,RED,AMB,t,H,spec,plain,dark,lamp,pipe,driver,V,stick,spare,patch,form,lite}=x,c='#26262b',top=1.7,p=(...a)=>pipe(c,...a); // 굵은 뼈대, 종과 확성기 한 쌍, 드러난 엔진과 용수철
  const ring=(z,y,r)=>V(0,y,z);patch(dark,'#0c0d10','y',1,0,-.06,.98,1.14,{round:.25,off:.012,nu:8,nv:10});
  both(s=>{const X=s*.56;
   // 지붕까지 이어지는 뼈대
   for(const [a,b,r] of [[V(X,.84,.78),V(s*.47,top,.2),.036],[V(s*.47,top,.2),V(s*.47,top,-.62),.036],[V(s*.47,top,-.62),V(s*.5,.78,-1.3),.036],[V(X,.82,-.6),V(s*.47,top,-.62),.032],[V(X,.84,.78),V(X,.9,-.6),.032],[V(X,.9,-.6),V(s*.5,.78,-1.3),.03],[V(s*.52,1.24,.49),V(s*.52,1.26,-.6),.022],[V(s*.3,.62,1.7),V(X,.84,.78),.03]])p(a,b,r);
   plain.add(new T.SphereGeometry(.045,8,6),spec.accent,M(s*.47,top,.2));plain.add(new T.SphereGeometry(.045,8,6),spec.accent,M(s*.47,top,-.62));
   // 바퀴를 잡는 팔과 용수철
   for(const [z,y] of [[t.fw,.60],[t.rw,.60]]){for(const o of [-.24,.24])p(V(s*.28,y,z+o),V(s*.76,.46,z),.026);p(V(s*.3,.5,z),V(s*.76,.40,z),.022);const a=V(s*.34,1.04,z-Math.sign(z)*.1),b=V(s*.7,.52,z);pipe('#c9ced2',a,b,.022);if(!lite)for(let i=1;i<8;i++){const g=new T.TorusGeometry(.055,.011,5,12),k=i/8,v=V().subVectors(b,a).normalize(),m=new T.Matrix4().compose(V().lerpVectors(a,b,k),new T.Quaternion().setFromUnitVectors(V(0,0,1),v),V(1,1,1));dark.add(g,spec.accent,m);}else pipe(spec.accent,a,b,.05);}
   // 바퀴 위를 덮는 휜 판
   for(const z of [t.fw,t.rw]){const g=new T.CylinderGeometry(t.r+.075,t.r+.075,.34,lite?8:14,1,true,-.95,1.75);g.rotateZ(Math.PI/2);const q=g.attributes.position,n=g.clone(),I=n.index.array;for(let i=0;i<I.length;i+=3){const u=I[i+1];I[i+1]=I[i+2];I[i+2]=u;}const mm=M(s*t.wx,t.r+.02,z,0,1,1,1,z>0?-Math.PI/2+.25:-Math.PI/2-.3);plain.add(g,spec.color,mm);dark.add(n,'#15161a',mm);p(V(s*.5,.84,z-.1),V(s*(t.wx-.12),t.r*2+.1,z-.05),.018);}
   driver(s*.25,.88,-.02,s<0?spec.accent:'#fff','#17335f');
   // 옆 상자와 번호
   plain.box(spec.color,s*.62,.62,.02,.1,.34,1.0);plain.box(spec.accent,s*.68,.47,.02,.02,.03,1.0);stick('num',.33,.33,s*.675,.64,.2,s*Math.PI/2);stick('rally',.5,.117,s*.675,.64,-.24,s*Math.PI/2);
   // 확성기와 앞등
   dark.cyl('#8f9499',s*.3,top+.2,-.5,.05,.2,12,.05,Math.PI/2);{const l=[[.05,0],[.06,.1],[.09,.2],[.14,.28],[.21,.34]].map(v=>new T.Vector2(...v));const g=new T.LatheGeometry(l,lite?12:20),b=new T.LatheGeometry(l.map(v=>new T.Vector2(v.x-.006,v.y)).reverse(),lite?12:20),mm=M(s*.3,top+.2,-.42,0,1,1,1,Math.PI/2);plain.add(g,spec.accent,mm);plain.add(b,'#ffe9d8',mm);dark.add(new T.TorusGeometry(.21,.012,6,lite?12:22),'#d3d9dd',M(s*.3,top+.2,-.08));}
   const hx=s*.27,hy=.80,hz=t.nose-.12;dark.cyl('#1a1b1e',hx,hy,hz-.05,.125,.14,18,.085,Math.PI/2);dark.add(new T.TorusGeometry(.115,.014,6,22),'#d3d9dd',M(hx,hy,hz+.025));lens(1,1,hx,hy,.222,.222,{round:1,z:hz+.024,bulge:.02,rim:.6});
   dark.cyl('#c9ced2',s*.22,.62,-1.3,.055,.24,14,.05,Math.PI/2);dark.cyl('#0c0c0d',s*.22,.62,-1.425,.042,.01,12,.042,Math.PI/2);pipe('#b08a5a',V(s*.3,.86,-1.0),V(s*.22,.62,-1.2),.04);dark.cyl('#1a1b1e',s*.42,.86,-1.34,.068,.07,18,.068,Math.PI/2);lens(3,-1,s*.42,.86,.126,.126,{round:1,z:-1.377,col:RED});});
  for(const z of [.2,-.62])p(V(-.47,top,z),V(.47,top,z),.036);p(V(-.47,top,.2),V(.47,top,-.62),.022);p(V(-.5,.78,-1.3),V(.5,.78,-1.3),.03);p(V(-.53,1.25,-.6),V(.53,1.25,-.6),.026);
  // 종
  plain.add(new T.LatheGeometry([[.215,0],[.2,.03],[.165,.09],[.145,.17],[.1,.23],[.02,.25]].map(v=>new T.Vector2(...v)),lite?12:22),'#ffcf3a',M(0,top+.05,.05));dark.cyl('#8a6a1c',0,top+.045,.05,.19,.012,18,.19);plain.add(new T.SphereGeometry(.034,10,8),'#fff0b8',M(0,top+.32,.05));
  // 엔진
  dark.box('#3a3d42',0,.8,-1.02,.62,.34,.42);both(s=>{for(let i=0;i<5;i++)dark.box('#c9ced2',s*.2,.86+i*.035,-1.02,.26,.016,.38,s*.12);});dark.cyl('#d23322',0,1.06,-1.0,.1,.1,14,.1);plain.box(spec.color,0,1.0,-1.28,.5,.03,.16,0,.3);
  dark.box('#8f9499',0,.44,t.nose-.28,.6,.03,.5,0,.28);for(const y of [.52,.64])p(V(-.34,y,t.nose+.05),V(.34,y,t.nose+.05),.024);both(s=>p(V(s*.3,.5,t.nose+.05),V(s*.3,.6,t.nose-.3),.02));
  spare(0,1.1,-1.42,.86,1.57);stick('plate',.44,.12,0,.5,-1.37,Math.PI);}});
})(globalThis);
