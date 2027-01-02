/* 벽, 가게, 간판, 길의 그림. 모두 코드로 그리고 가게 이름은 지어낸 것이다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,PH=root.NamsanPhoto;
const pair=(w,h,draw)=>{const c=()=>{const k=document.createElement('canvas');k.width=w;k.height=h;return k;},a=c(),b=c(),g=a.getContext('2d'),e=b.getContext('2d');e.fillStyle='#000';e.fillRect(0,0,w,h);draw(g,e);return {map:K.texture(a),lit:K.texture(b)};};
const pickOf=r=>a=>a[Math.floor(r()*a.length)];
/* 창문 하나: 낮에는 하늘이 비친 유리와 커튼, 밤에는 켜진 방. kind 0 두 짝 미닫이, 1 넓은 통창, 2 띠창 */
function win(g,e,r,x,y,w,h,{kind=0,on=.4,frame='#e9e6de',warm=['#ffdf9e','#ffcf86','#fff0cf','#dfe9ff'],sticker=null,bar=false}={}){
 const pick=pickOf(r),f=Math.max(1.5,w*.035);
 g.fillStyle='rgba(0,0,0,.34)';g.fillRect(x-f*1.6,y-f*1.6,w+f*3.2,h+f*3.2);g.fillStyle=frame;g.fillRect(x-f,y-f,w+f*2,h+f*2);
 const v=g.createLinearGradient(0,y,0,y+h);const sky=pick([['#9db9cc','#3e5261'],['#7f9db3','#2c3c49'],['#b7c9d2','#4b6070'],['#6d8699','#25323c']]);v.addColorStop(0,sky[0]);v.addColorStop(.55,sky[1]);v.addColorStop(1,'#1b252d');g.fillStyle=v;g.fillRect(x,y,w,h);
 const cur=r(),lit=r()<on;
 if(cur<.42){g.globalAlpha=.75;g.fillStyle=pick(['#e9e2d2','#d8cdb8','#c9d2d6','#e3d3c6']);const k=.2+r()*.5;if(kind===2||r()<.4)g.fillRect(x,y,w,h*k);else{g.fillRect(x,y,w*k*.6,h);g.fillRect(x+w*(1-k*.3),y,w*k*.3,h);}g.globalAlpha=1;}
 g.fillStyle='rgba(255,255,255,.22)';g.beginPath();g.moveTo(x+w*.1,y+h);g.lineTo(x+w*.34,y);g.lineTo(x+w*.48,y);g.lineTo(x+w*.24,y+h);g.fill();
 g.fillStyle='rgba(0,0,0,.38)';g.fillRect(x,y,w,Math.max(1,h*.07));
 if(lit){const c=pick(warm),q=e.createLinearGradient(0,y,0,y+h);e.globalAlpha=.55+r()*.45;e.fillStyle=c;e.fillRect(x,y,w,h);e.globalAlpha=1;q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(20,8,10,.55)');e.fillStyle=q;e.fillRect(x,y,w,h);
  if(kind===2||kind===1){e.fillStyle='rgba(255,255,255,.8)';for(let i=0;i<3;i++)e.fillRect(x+w*(.08+i*.32),y+h*.12,w*.2,Math.max(1,h*.05));}
  if(cur<.42){e.fillStyle='rgba(60,30,20,.45)';e.fillRect(x,y,w*(.16+r()*.2),h);}
  if(r()<.5){e.fillStyle='rgba(18,12,20,.6)';const o=x+w*(.1+r()*.6);e.fillRect(o,y+h*.55,w*.22,h*.45);}}
 if(sticker){for(const c of [g]){c.fillStyle=sticker[1];c.globalAlpha=.9;c.fillRect(x+w*.04,y+h*.3,w*.92,h*.4);c.globalAlpha=1;c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font=K.font(h*.3);c.fillText(sticker[0],x+w/2,y+h*.51,w*.86);}if(lit){e.fillStyle='rgba(0,0,0,.5)';e.fillRect(x+w*.04,y+h*.3,w*.92,h*.4);}}
 const n=kind===0?2:kind===1?3:4;for(const c of [g,e]){c.fillStyle=c===g?frame:'#000';for(let i=1;i<n;i++)c.fillRect(x+w*i/n-f*.5,y,f,h);if(kind===1)c.fillRect(x,y+h*.72,w,f*.8);}
 if(bar){g.fillStyle='rgba(190,196,200,.9)';for(let i=1;i<8;i++)g.fillRect(x+w*i/8,y+h*.35,1.2,h*.65);g.fillRect(x,y+h*.35,w,1.6);}
 g.fillStyle='rgba(255,255,255,.5)';g.fillRect(x-f*1.6,y+h+f,w+f*3.2,f*.9);
}
const drips=(g,r,x,y,w,len,a)=>{for(let i=0;i<5;i++){const X=x+r()*w,l=len*(.3+r()*.7),q=g.createLinearGradient(0,y,0,y+l);q.addColorStop(0,`rgba(40,34,30,${a})`);q.addColorStop(1,'rgba(40,34,30,0)');g.fillStyle=q;g.fillRect(X,y,2+r()*4,l);}};
const grime=(g,r,px,a=.05)=>{for(let i=0;i<260;i++){g.fillStyle=`rgba(${r()<.5?'0,0,0':'255,245,230'},${a*r()})`;g.fillRect(r()*px,r()*px,20+r()*90,3+r()*16);}};
const bricks=(g,r,px,rows,base,var_,mortar)=>{g.fillStyle=mortar;g.fillRect(0,0,px,px);const h=px/rows,w=h*3;for(let j=0;j<rows;j++)for(let i=-1;i<px/w+1;i++){const v=(r()-.5)*var_;g.fillStyle=`rgb(${base.map(c=>Math.round(c+v*c/120)).join()})`;g.fillRect(i*w+(j%2)*w/2+.6,j*h+.6,w-1.2,h-1.2);}};
// 벽 그림의 밝은 곳과 어두운 곳의 차이를 재어, 차이가 큰 벽일수록 제 가운데 색을 더 많이 덮는다
function calm(g,px,span=.17){const S=64,k=document.createElement('canvas');k.width=k.height=S;const q=k.getContext('2d',{willReadFrequently:true});q.drawImage(g.canvas,0,0,S,S);const D=q.getImageData(0,0,S,S).data,L=[],m=[0,0,0];for(let i=0;i<D.length;i+=4){const v=[D[i],D[i+1],D[i+2]];v.forEach((x,j)=>m[j]+=x/S/S);L.push(.2126*(v[0]/255)**2.2+.7152*(v[1]/255)**2.2+.0722*(v[2]/255)**2.2);}L.sort((a,b)=>a-b);
 const gap=L[L.length*.92|0]-L[L.length*.08|0],a=Math.min(.52,Math.max(.27,1-span/Math.max(gap,.01)));g.fillStyle=`rgba(${m.map(x=>Math.round(x*.6+146*.4)).join()},${a.toFixed(3)})`;g.fillRect(0,0,px,px);}
/* 벽 여섯 가지. 가로 여덟 칸, 세로 여덟 층이 한 장이다 */
const N=8;
function facades(px){
 const c=px/N,make=(seed,wall,cell)=>pair(px,px,(g,e)=>{const r=K.seeded(seed),q=K.seeded(seed+50);wall(g,r);grime(g,q,px);for(let j=0;j<N;j++)for(let i=0;i<N;i++)cell(g,e,r,i*c,j*c,i,j);
  // 빠르게 지나갈 때 밝은 벽과 검은 창이 번쩍이지 않게 사이를 좁힌다
  if(seed!==11&&seed!==41)PH.tile(g,'plaster',px,px,4,{mode:'overlay',alpha:.55});calm(g,px);});
 const TXT=[['영어','#2f6fd8'],['수학','#d8442f'],['피아노','#3a3a44'],['태권도','#1f8a5a'],['미술','#e08a1f'],['독서실','#5a4a9a'],['요가','#c0568a'],['한의원','#7a5a34']];
 const list=[
  // 0 벽돌 빌라: 층마다 흰 띠, 두 짝 창
  make(11,(g,r)=>{if(!PH.tile(g,'brick',px,px,10))bricks(g,r,px,96,[158,92,70],46,'#b9a594');g.fillStyle='#d9d2c6';for(let j=0;j<N;j++){g.fillRect(0,j*c+c*.93,px,c*.07);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(0,j*c+px/N-1,px,2);g.fillStyle='#d9d2c6';}},
   (g,e,r,x,y,i)=>{if(i%4===3){win(g,e,r,x+c*.34,y+c*.3,c*.3,c*.42,{on:.5,warm:['#fff0cf']});return;}win(g,e,r,x+c*.14,y+c*.24,c*.72,c*.5,{on:.42,bar:r()<.3});drips(g,r,x+c*.14,y+c*.78,c*.72,c*.14,.3);}),
  // 1 상가: 밝은 판 마감, 넓은 창과 창에 붙인 글씨
  make(23,(g,r)=>{g.fillStyle='#d6d2c8';g.fillRect(0,0,px,px);for(let j=0;j<N*2;j++)for(let i=0;i<N;i++){const v=200+r()*22;g.fillStyle=`rgb(${v+6},${v+2},${v-8})`;g.fillRect(i*c+1,j*c/2+1,c-2,c/2-2);}},
   (g,e,r,x,y,i,j)=>{const two=i%2===0;if(two)win(g,e,r,x+c*.1,y+c*.2,c*1.78,c*.56,{kind:1,on:.62,frame:'#4a4f57',warm:['#eef4ff','#fff3d9','#ffe7b4'],sticker:(i/2+j*3)%5<2?TXT[(i/2+j*3)%8]:null});if(two)drips(g,r,x+c*.1,y+c*.8,c*1.7,c*.2,.22);}),
  // 2 사무실: 띠창과 돌판
  make(37,(g,r)=>{g.fillStyle='#b9b4aa';g.fillRect(0,0,px,px);for(let j=0;j<N;j++)for(let i=0;i<N*2;i++){const v=172+r()*26;g.fillStyle=`rgb(${v+4},${v},${v-8})`;g.fillRect(i*c/2+.7,j*c+.7,c/2-1.4,c-1.4);}},
   (g,e,r,x,y,i,j)=>{const row=K.noise(j+.5,3.5,97,37)>.42;win(g,e,r,x+c*.02,y+c*.22,c*.96,c*.52,{kind:2,on:row?.86:.16,frame:'#50565e',warm:['#eaf2ff','#fff6e2','#ffeec6']});}),
  // 3 유리 커튼월
  make(41,(g,r)=>{const q=g.createLinearGradient(0,0,0,px);q.addColorStop(0,'#8fb3c9');q.addColorStop(.5,'#5f839b');q.addColorStop(1,'#8fb3c9');g.fillStyle=q;g.fillRect(0,0,px,px);},
   (g,e,r,x,y,i,j)=>{for(let k=0;k<2;k++){const X=x+k*c/2,v=r();g.fillStyle=`rgba(${v<.5?'18,34,48':'214,232,242'},${.08+r()*.26})`;g.fillRect(X,y,c/2,c);g.fillStyle='rgba(24,38,50,.55)';g.fillRect(X,y+c*.8,c/2,c*.2);g.fillStyle='rgba(225,235,242,.75)';g.fillRect(X,y,1.6,c);g.fillRect(X,y+c*.79,c/2,1.6);if(r()<(K.noise(j+.5,7.5,97,5)>.45?.8:.2)){e.globalAlpha=.35+r()*.5;e.fillStyle=['#fff1d0','#e6f0ff','#ffe2ae'][Math.floor(r()*3)];e.fillRect(X+1.5,y+1.5,c/2-3,c*.77);e.globalAlpha=1;}}}),
  // 4 아파트: 발코니 창과 난간, 칸 사이 벽
  make(53,(g,r)=>{g.fillStyle='#e7e1d4';g.fillRect(0,0,px,px);for(let i=0;i<N;i+=4){g.fillStyle='#b98f6c';g.fillRect(i*c,0,c*.2,px);}},
   (g,e,r,x,y,i)=>{win(g,e,r,x+c*(i%4===0?.26:.08),y+c*.18,c*(i%4===0?.68:.86),c*.6,{kind:i%2?0:1,on:.46,frame:'#f4f2ec'});g.fillStyle='rgba(120,126,130,.9)';g.fillRect(x+c*.06,y+c*.56,c*.9,1.6);for(let k=0;k<10;k++)g.fillRect(x+c*(.08+k*.09),y+c*.56,1,c*.22);g.fillStyle='rgba(0,0,0,.2)';g.fillRect(x,y+c*.93,c,c*.03);}),
  // 5 낡은 모르타르: 물자국, 작은 창, 바깥 실외기
  make(67,(g,r)=>{g.fillStyle='#cfc2a8';g.fillRect(0,0,px,px);for(let i=0;i<500;i++){g.fillStyle=`rgba(${r()<.5?'120,96,70':'244,236,216'},${.06+r()*.06})`;g.beginPath();g.ellipse(r()*px,r()*px,20+r()*60,8+r()*30,0,0,7);g.fill();}},
   (g,e,r,x,y,i)=>{if(i%3===2){if(r()<.6){g.fillStyle='#d7dad8';g.fillRect(x+c*.24,y+c*.5,c*.5,c*.28);g.fillStyle='#6f7678';g.beginPath();g.arc(x+c*.42,y+c*.64,c*.11,0,7);g.fill();g.fillStyle='rgba(0,0,0,.3)';g.fillRect(x+c*.22,y+c*.78,c*.54,c*.03);}return;}win(g,e,r,x+c*.16,y+c*.24,c*.7,c*.5,{on:.4,frame:r()<.5?'#8b6b4c':'#e6e2d8',bar:r()<.35});drips(g,r,x+c*.1,y+c*.78,c*.8,c*.22,.34);})];
 return list;
}
/* 가게 열여섯 칸(가로 4, 세로 4). 위는 간판, 아래는 진열창과 문 */
const SHOPS=[['노을 분식','#d8442f','#fff'],['은행잎 문구','#f2b51d','#3a2a10'],['달빛 약국','#1f8a5a','#fff'],['구름 세탁','#3f78c0','#fff'],['봄날 꽃집','#f4efe4','#c0467a'],['한입 김밥','#f08a24','#fff'],['동네 빵집','#5a3a24','#ffe9c4'],['모퉁이 찻집','#26463c','#f6efd9'],['바람 자전거','#20242b','#ffd23f'],['별빛 안경','#f7f7f4','#1d2c5c'],['푸른 서점','#1d3f6e','#fff'],['하루 국수','#f6ead0','#a5281e'],['손맛 반찬','#7a9a2e','#fff'],['남산골 만두','#a5281e','#ffe7b0'],['맑은 사진관','#3a3f48','#fff'],['해오름 떡집','#e9e1f2','#5a3a8a']];
/* 밤에 들여다보이는 가게 안. 가게마다 등의 빛깔과 살림이 다르다: 뒷벽은 등 아래가 밝고 구석이 어둡다 */
const ROOM=[['#ffb765','#8a3d16'],['#ffe3b0','#7d6238'],['#e6f4ff','#5f7f8e'],['#dcecff','#4f6684'],['#ffd9c0','#7c4a44'],['#ffbe72','#87441c'],['#ffc98a','#84491f'],['#ffb061','#62341a'],['#ffe9c6','#6a5a40'],['#eef6ff','#64788c'],['#ffd49a','#70502e'],['#ffc27c','#7c4420'],['#fff0d0','#6d6a3c'],['#ffa95c','#7c3216'],['#f2f0ff','#625e78'],['#ffdca8','#7a5636']];
function glowRoom(e,n,x,y,w,h){const r=K.seeded(700+n*13),[hi,lo]=ROOM[n],q=e.createLinearGradient(0,y,0,y+h);q.addColorStop(0,lo);q.addColorStop(.72,lo);q.addColorStop(.8,'#3a2a1e');q.addColorStop(1,'#15110e');e.fillStyle=q;e.fillRect(x,y,w,h);
 e.save();e.beginPath();e.rect(x,y,w,h);e.clip();
 // 천장 등이 뒷벽에 떨구는 둥근 빛
 const m=3+n%3;for(let i=0;i<m;i++){const X=x+w*(i+.5)/m,R=w/m*.95,t=e.createRadialGradient(X,y+h*.1,2,X,y+h*.2,R);t.addColorStop(0,hi);t.addColorStop(.45,hi+'99');t.addColorStop(1,hi+'00');e.fillStyle=t;e.fillRect(x,y,w,h*.8);}
 // 안쪽 벽의 모서리와 옆벽: 방이 깊어 보인다
 e.fillStyle='rgba(20,12,8,.42)';for(const s of [0,1]){e.beginPath();e.moveTo(x+s*w,y);e.lineTo(x+(s?.93:.07)*w,y+h*.1);e.lineTo(x+(s?.93:.07)*w,y+h*.76);e.lineTo(x+s*w,y+h);e.fill();}
 e.fillStyle='rgba(20,12,8,.35)';e.fillRect(x,y,w,h*.045);
 // 뒷벽의 차림표나 그림
 for(let i=0;i<2;i++){e.fillStyle=i?'#f4ead2':SHOPS[n][1];e.globalAlpha=.75;e.fillRect(x+w*(.14+i*.44+r()*.1),y+h*.13,w*(.1+r()*.1),h*.1);}e.globalAlpha=1;
 // 바닥에 비친 불빛
 const f=e.createLinearGradient(0,y+h*.78,0,y+h);f.addColorStop(0,hi+'77');f.addColorStop(1,hi+'00');e.fillStyle=f;e.fillRect(x+w*.1,y+h*.78,w*.8,h*.22);e.restore();}
/* 유리 가까이의 것: 계산대, 의자와 손님의 그림자, 내려온 등 */
function glowFront(e,n,x,y,w,h){const r=K.seeded(900+n*7),hi=ROOM[n][0],eat=[0,5,6,7,11,13].includes(n);
 if(eat){for(let i=0;i<4;i++){const X=x+w*(.15+i*.23+r()*.04),Y=y+h*(.2+r()*.04);e.strokeStyle='#120c08';e.lineWidth=1.5;e.beginPath();e.moveTo(X,y);e.lineTo(X,Y);e.stroke();const t=e.createRadialGradient(X,Y+3,1,X,Y+3,w*.05);t.addColorStop(0,'#fff3d4');t.addColorStop(.3,hi);t.addColorStop(1,hi+'00');e.fillStyle=t;e.fillRect(X-w*.05,Y-w*.04,w*.1,w*.1);}
  for(let i=0;i<4;i++){const X=x+w*(.09+i*.235);e.fillStyle='#1c120b';e.fillRect(X,y+h*.71,w*.13,h*.028);e.fillRect(X+w*.06,y+h*.72,w*.01,h*.24);for(const s of [-.02,.135])e.fillRect(X+w*s,y+h*.62,w*.012,h*.34);}}
 else{const X=x+w*(n%2?.08:.56);e.fillStyle='#241a13';e.fillRect(X,y+h*.68,w*.36,h*.28);e.fillStyle=hi;e.globalAlpha=.6;e.fillRect(X,y+h*.675,w*.36,h*.016);e.globalAlpha=1;}
 const man=(X,s)=>{const H=h*s,Y=y+h*.97;e.fillStyle='#160f0b';e.beginPath();e.ellipse(X,Y-H*.91,H*.062,H*.08,0,0,7);e.fill();e.beginPath();e.moveTo(X-H*.13,Y-H*.45);e.quadraticCurveTo(X-H*.14,Y-H*.8,X,Y-H*.83);e.quadraticCurveTo(X+H*.14,Y-H*.8,X+H*.13,Y-H*.45);e.lineTo(X+H*.08,Y);e.lineTo(X-H*.08,Y);e.fill();};
 for(let i=0;i<1+n%3;i++)man(x+w*(.14+r()*.74),.6+r()*.12);}
function shops(px){const W=px*2,H=px,w=W/4,h=H/4;return pair(W,H,(g,e)=>{const r=K.seeded(91),pick=pickOf(r);SHOPS.forEach(([name,bg,fg],n)=>{const x=(n%4)*w,y=(n>>2)*h;
  g.fillStyle='#8d877d';g.fillRect(x,y,w,h);
  // 안쪽: 어둑한 방과 흐린 선반. 물건은 유리 너머로 옅게만 보인다
  const gy=y+h*.34,gh=h*.6,shut=n%7===3,q=g.createLinearGradient(0,gy,0,gy+gh);
  if(shut){g.fillStyle='#a9adae';g.fillRect(x+w*.03,gy,w*.94,gh);for(let i=0;i<26;i++){g.fillStyle=i%2?'rgba(255,255,255,.16)':'rgba(40,46,52,.26)';g.fillRect(x+w*.03,gy+gh*i/26,w*.94,Math.max(1,gh/52));}g.fillStyle='rgba(60,54,46,.16)';for(let i=0;i<9;i++)g.fillRect(x+w*(.05+r()*.9),gy+gh*r()*.5,2+r()*5,gh*(.2+r()*.5));g.fillStyle='#6d7274';g.fillRect(x+w*.03,gy+gh*.94,w*.94,gh*.06);}
  else{q.addColorStop(0,'#4a463f');q.addColorStop(.5,'#3a3732');q.addColorStop(1,'#25272a');g.fillStyle=q;g.fillRect(x+w*.03,gy,w*.94,gh);glowRoom(e,n,x+w*.03,gy,w*.94,gh);
   for(let s=0;s<3;s++){const Y=gy+gh*(.34+s*.22);for(let i=0;i<20;i++){const c=pick(['#a8796a','#b39a68','#6f8570','#6d7f94','#b9b09c','#85707c','#a58a6a']),bw=w*(.018+r()*.022),bh=gh*(.05+r()*.10),X=x+w*(.05+i*.046);g.globalAlpha=.5;g.fillStyle=c;g.fillRect(X,Y-bh,bw,bh);g.globalAlpha=1;e.fillStyle=c;e.globalAlpha=.55;e.fillRect(X,Y-bh,bw,bh);e.globalAlpha=1;}g.fillStyle='rgba(20,18,16,.6)';g.fillRect(x+w*.04,Y,w*.92,2);e.fillStyle='rgba(0,0,0,.5)';e.fillRect(x+w*.04,Y,w*.92,2);}
   e.fillStyle='#fff6dc';g.fillStyle='rgba(255,240,206,.75)';for(let i=0;i<5;i++)for(const c of [e,g])c.fillRect(x+w*(.1+i*.18),gy+gh*.05,w*.09,2.5);glowFront(e,n,x+w*.03,gy,w*.94,gh);}
  // 유리에 비친 하늘과 길 건너, 아래쪽 띠지
  if(!shut){const s=g.createLinearGradient(0,gy,0,gy+gh);s.addColorStop(0,'rgba(176,196,210,.62)');s.addColorStop(.38,'rgba(150,172,188,.30)');s.addColorStop(.42,'rgba(88,96,100,.30)');s.addColorStop(1,'rgba(70,76,80,.12)');g.fillStyle=s;g.fillRect(x+w*.03,gy,w*.94,gh);g.fillStyle='rgba(255,255,255,.10)';for(const t of [.1,.42,.72]){g.beginPath();g.moveTo(x+w*t,gy+gh);g.lineTo(x+w*(t+.10),gy);g.lineTo(x+w*(t+.17),gy);g.lineTo(x+w*(t+.07),gy+gh);g.fill();}if(n%3===1){g.globalAlpha=.62;g.fillStyle=bg;g.fillRect(x+w*.03,gy+gh*.52,w*.94,gh*.13);g.globalAlpha=1;}}
  const door=(n%3)*.3+.07;if(!shut)for(const [c,k] of [[g,'#3a3f45'],[e,'#000']]){c.fillStyle=k;for(const t of [.03,.34,.64,.955])c.fillRect(x+w*t,gy,w*.014,gh);c.fillRect(x+w*.03,gy,w*.94,h*.016);c.fillRect(x+w*.03,gy+gh*.985,w*.94,h*.02);c.fillRect(x+w*(door+.02),gy+gh*.14,w*.2,h*.012);c.fillRect(x+w*(door+.2),gy+gh*.14,w*.012,gh*.86);}
  g.fillStyle='#c6cacd';if(!shut)g.fillRect(x+w*(door+.18),gy+gh*.45,w*.008,gh*.22);
  // 포스터
  if(!shut)for(let i=0;i<1+n%2;i++){const X=x+w*(.42+i*.40),c=pick(['#d9c789','#c07f70','#dcdad2','#8fb0c4']);g.fillStyle=c;g.fillRect(X,gy+gh*.34,w*.055,gh*.25);g.fillStyle='rgba(0,0,0,.4)';g.fillRect(X+w*.008,gy+gh*.39,w*.038,3);g.fillRect(X+w*.008,gy+gh*.46,w*.03,2);e.fillStyle='rgba(0,0,0,.45)';e.fillRect(X,gy+gh*.34,w*.055,gh*.25);}
  // 벽 아래와 간판
  g.fillStyle='#6d665c';g.fillRect(x,y+h*.945,w,h*.055);g.fillStyle='rgba(0,0,0,.4)';g.fillRect(x,y+h*.3,w,h*.05);
  for(const [c,a] of [[g,1],[e,.62]]){c.globalAlpha=a;c.fillStyle=bg;c.fillRect(x+w*.015,y+h*.03,w*.97,h*.27);c.globalAlpha=1;c.fillStyle=fg;c.textAlign='left';c.textBaseline='middle';c.font=K.font(h*.17);const m=Math.min(w*.62,c.measureText(name).width),X=x+w*.5-m/2-h*.1;c.beginPath();c.arc(X,y+h*.165,h*.07,0,7);c.fill();c.fillText(name,X+h*.13,y+h*.172,w*.62);}
  g.fillStyle='rgba(255,255,255,.35)';g.fillRect(x+w*.015,y+h*.03,w*.97,h*.012);});});}
/* 돌출간판 16개(위), 가로 간판 16개(아래) */
const TALL=['학원','약국','치과','미용실','분식','안경','꽃집','서점','카페','세탁','태권도','한의원','사진','국수','문구','빵집'],WIDE=['3층 영어 수학','내과 의원','스터디 카페','피아노 교실','맛있는 한 끼','부동산 상담','요가와 명상','컴퓨터 수리','치아 튼튼 치과','바른 자세 체육관','책 읽는 다락방','사진 잘 나오는 집','옷 수선','따뜻한 국밥','미술 작업실','회계 사무소'];
function signs(px){const bgs=['#d8442f','#1f6fd0','#1f8a5a','#f2b51d','#7a3ab0','#e0667a','#20242b','#f6f4ee'];return pair(px,px,(g,e)=>{for(const [c,a] of [[g,1],[e,.72]]){const w=px/8,h=px/4,W=px/4,H=px/8;c.textAlign='center';c.textBaseline='middle';
  TALL.forEach((t,i)=>{const x=(i%8)*w,y=(i>>3)*h,b=bgs[(i*3+(i>>3))%8],f=b==='#f2b51d'||b==='#f6f4ee'?'#20242b':'#fff';c.globalAlpha=1;c.fillStyle='#2a2d33';c.fillRect(x,y,w,h);c.globalAlpha=a;c.fillStyle=b;c.fillRect(x+w*.05,y+w*.05,w*.9,h-w*.1);c.globalAlpha=1;c.fillStyle=f;const l=[...t],s=Math.min(w*.62,h*.8/l.length);c.font=K.font(s);l.forEach((k,n)=>c.fillText(k,x+w/2,y+h/2+(n-(l.length-1)/2)*s*1.08));});
  WIDE.forEach((t,i)=>{const x=(i%4)*W,y=px/2+(i>>2)*H,b=bgs[(i*5+(i>>2)*3)%8],f=b==='#f2b51d'||b==='#f6f4ee'?'#20242b':'#fff';c.globalAlpha=a;c.fillStyle=b;c.fillRect(x+2,y+2,W-4,H-4);c.globalAlpha=1;c.fillStyle=f;c.font=K.font(H*.46);c.fillText(t,x+W/2,y+H*.53,W*.88);});}});}
/* 굴 안쪽. 가로 8m(길 방향), 세로는 오른쪽 벽 밑에서 천장을 지나 왼쪽 벽 밑까지. 벽은 타일 판, 천장은 이음매 있는 콘크리트와 전선 받침 */
function tube(px){return K.texture(K.canvas(px,px,g=>{const r=K.seeded(19),w=px,h=px,u=w/8;g.fillStyle='#e9e6de';g.fillRect(0,0,w,h);
 for(let i=0;i<260;i++){g.fillStyle=`rgba(${r()<.6?'70,58,44':'255,250,238'},${.03+r()*.05})`;g.beginPath();g.ellipse(r()*w,h*(.2+r()*.6),10+r()*w*.09,6+r()*h*.03,0,0,7);g.fill();}
 // 천장의 가로 이음매와 세로 물길
 for(const x of [0,4]){g.fillStyle='rgba(40,34,28,.5)';g.fillRect(x*u,h*.17,w*.008,h*.66);g.fillStyle='rgba(255,250,240,.28)';g.fillRect(x*u+w*.008,h*.17,w*.004,h*.66);}
 for(const y of [.34,.66]){g.fillStyle='#8d8a84';g.fillRect(0,h*y-h*.012,w,h*.024);g.fillStyle='#4a4742';g.fillRect(0,h*y+h*.006,w,h*.006);for(let i=0;i<8;i++){g.fillStyle='#5d5a54';g.fillRect(i*u+u*.45,h*y-h*.016,u*.08,h*.032);}}
 // 벽 타일
 for(const [a,b] of [[0,.17],[.83,1]]){g.fillStyle='#f6f4ee';g.fillRect(0,a*h,w,(b-a)*h);for(let i=0;i<8;i++)for(let j=0;j<4;j++){const v=r();g.fillStyle=`rgba(${v<.5?'110,104,92':'255,255,255'},${.05+r()*.13})`;g.fillRect(i*u+2,(a+(b-a)*j/4)*h+2,u-4,(b-a)/4*h-4);}
  g.fillStyle='rgba(60,54,46,.42)';for(let i=0;i<8;i++)g.fillRect(i*u,a*h,Math.max(1.5,w*.003),(b-a)*h);for(let j=0;j<=4;j++)g.fillRect(0,(a+(b-a)*j/4)*h,w,Math.max(1.5,h*.002));
  for(let i=0;i<26;i++){g.fillStyle='rgba(86,72,54,.10)';const y=a?b*h:a*h,l=h*(.02+r()*.07);g.fillRect(r()*w,a?y-l:y,2+r()*7,l);}}
 }),{});}
/* 길 안내판 */
const AIRBOARDS=[['여의도','보라매공원'],['국회의사당','여의서로'],['김포공항','올림픽대로'],['인천공항','김포공항'],['인천공항','공항고속도로'],['영종대교','인천공항']];
const HANBOARDS=[['올림픽대로','상도터널'],['삼성동','올림픽대로'],['잠실','종합운동장'],['동대문','강변북로'],['광화문','종로'],['하늘공원','월드컵경기장']];
const BOARDS=[['한강대교','상도터널'],['용산역','서울역'],['서울역','숭례문'],['남산','소월로'],['남산타워','남산도서관'],['은천로','상도동']];
function boards(id){return K.texture(K.canvas(1024,1024,g=>{(id==='air'?AIRBOARDS:id==='han'?HANBOARDS:BOARDS).forEach(([a,b],i)=>{const y=i*170;g.fillStyle='#0f6b45';g.fillRect(0,y,1024,168);g.strokeStyle='#fff';g.lineWidth=7;g.strokeRect(10,y+10,1004,148);g.fillStyle='#fff';g.textBaseline='middle';g.textAlign='left';g.font=K.font(82);g.fillText(a,190,y+64,560);g.font=K.font(48,700);g.fillText(b,190,y+126,560);g.beginPath();const x=100;g.moveTo(x,y+30);g.lineTo(x+42,y+78);g.lineTo(x+16,y+78);g.lineTo(x+16,y+140);g.lineTo(x-16,y+140);g.lineTo(x-16,y+78);g.lineTo(x-42,y+78);g.fill();g.fillStyle='#8a5a2c';g.beginPath();g.roundRect(700,y+38,290,92,16);g.fill();g.strokeStyle='#fff';g.lineWidth=4;g.stroke();g.fillStyle='#fff';g.textAlign='center';g.font=K.font(44);g.fillText('관광 길',845,y+86);});}),{repeat:false});}
/* 길바닥 칠. 오래된 칠처럼 군데군데 벗겨졌다 */
function paints(){return K.texture(K.canvas(1024,1024,g=>{const r=K.seeded(44),W=256,H=512,at=(i,f)=>{g.save();g.translate((i%4)*W,(i>>2)*H);g.fillStyle=g.strokeStyle='#fff';f();g.restore();},word=(t,s=1)=>{const l=[...t];g.save();g.translate(W/2,H/2);g.scale(1,2.7*s);g.textAlign='center';g.textBaseline='middle';g.font=K.font(108);const m=g.measureText(t).width;g.scale(Math.min(1.2,W*.94/m),1);g.fillText(l.join(''),0,6);g.restore();},ring=t=>{g.save();g.translate(W/2,H/2);g.scale(1,1.95);g.lineWidth=17;g.beginPath();g.arc(0,0,W*.43,0,7);g.stroke();g.textAlign='center';g.textBaseline='middle';g.font=K.font(132);g.fillText(t,0,8,W*.62);g.restore();},
 shaft=(x,y0,y1)=>g.fillRect(x-17,y0,34,y1-y0),head=(x,y,a)=>{g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(0,-92);g.lineTo(50,30);g.lineTo(-50,30);g.fill();g.restore();};
 at(0,()=>word('천천히'));at(1,()=>ring('50'));at(2,()=>{shaft(W/2,130,490);head(W/2,120,0);});at(3,()=>{shaft(W*.4,130,490);head(W*.4,120,0);g.fillRect(W*.4,330,70,40);g.beginPath();g.moveTo(W*.96,350);g.lineTo(W*.66,270);g.lineTo(W*.66,430);g.fill();});
 at(4,()=>{shaft(W*.62,290,490);g.fillRect(W*.34,270,W*.28+17,44);g.beginPath();g.moveTo(W*.06,292);g.lineTo(W*.38,200);g.lineTo(W*.38,384);g.fill();});at(5,()=>{g.lineWidth=30;g.beginPath();g.moveTo(W/2,30);g.lineTo(W*.88,H/2);g.lineTo(W/2,H-30);g.lineTo(W*.12,H/2);g.closePath();g.stroke();});at(6,()=>word('학교앞'));at(7,()=>ring('30'));
 g.globalCompositeOperation='destination-out';for(let i=0;i<5200;i++){g.globalAlpha=.25+r()*.6;g.fillRect(r()*1024,r()*1024,1+r()*5,1+r()*9);}for(let i=0;i<90;i++){g.globalAlpha=.16+r()*.2;g.beginPath();g.ellipse(r()*1024,r()*1024,10+r()*30,20+r()*60,0,0,7);g.fill();}}),{repeat:false});}
/* 바닥: 아스팔트, 보도블록, 도시 땅, 낙엽 깔린 숲 */
const hash2=x=>{const s=Math.sin(x*127.1)*43758.5453;return s-Math.floor(s);};
function grounds(px){const {fbm,cells,surface}=K;
 const road=surface(px,(u,v)=>{const a=fbm(u,v,5,4,31),b=fbm(u,v,120,1,37),[d,,id]=cells(u,v,96,38),st=id>.72&&d<.34?(id-.72)*.4:0,g=.33+a*.1+(b-.5)*.1+st;return [g*1.02,g*1.0,g*1.01,b*.5+st*2];},.12);
 const walk=surface(px,(u,v)=>{const R=16,row=Math.floor(v*R),x=u*8+(row%2)*.5,cx=Math.floor(x),fx=x-cx,fy=v*R-row,e=Math.min(fx*2,(1-fx)*2,fy,1-fy),id=K.noise((cx%8)*3.7+.5,row*2.3+.5,997,5),a=fbm(u,v,8,4,41),k=.46+id*.13+a*.12;return e<.07?[.36,.34,.32,.2]:[k*1.04,k*.99,k*.93,.5+a*.2];},.26);
 const city=surface(px,(u,v)=>{const a=fbm(u,v,5,5,61),b=fbm(u,v,90,2,67),g=.36+a*.17+(b-.5)*.06;return [g*1.02,g,g*.96,b*.3];},.2);
 const leafy=surface(px,(u,v)=>{const a=fbm(u,v,6,5,3),b=fbm(u,v,60,2,9),[d,,id]=cells(u,v,40,12),l=d<.36?1:0,c=[.25+a*.12,.27+a*.14,.12+a*.05],L=id<.34?[.72,.36,.10]:id<.62?[.80,.58,.16]:id<.8?[.56,.20,.10]:[.34,.36,.16];return l?[...L.map(k=>k*(.7+b*.5)),.6]:[...c,a*.3+b*.4];},.7);
 const grass=surface(px,(u,v)=>{const a=fbm(u,v,8,5,3),b=fbm(u,v,64,2,9),t=a*.55+b*.55;return [.26+t*.24,.30+t*.2,.12+t*.1,a*.3+b*.7];},.7);
 // 사진이 있으면 바닥 그림을 사진으로 바꾼다. 요철은 그대로 쓴다
 const lay=(s,f)=>{s.map.dispose();s.map=K.texture(K.canvas(px*(px<512?2:1),px*(px<512?2:1),(g,w)=>f(g,w)));};
 const mul=(g,w,c,mode='multiply')=>{g.save();g.globalCompositeOperation=mode;g.fillStyle=c;g.fillRect(0,0,w,w);g.restore();};
 if(PH.has('asphalt'))lay(road,(g,w)=>{PH.tile(g,'asphalt',w,w,1);PH.tile(g,'asphalt',w,w,3,{mode:'overlay',alpha:.55,ox:.3,oy:.6});mul(g,w,'#b2b5ba');
  // 갈라진 금과 때운 자국
  const r=K.seeded(5);g.strokeStyle='rgba(24,24,26,.3)';g.lineWidth=Math.max(1,w/420);for(let i=0;i<2;i++){let x=r()*w,y=r()*w,a=r()*6.3;g.beginPath();g.moveTo(x,y);for(let k=0;k<16;k++){a+=(r()-.5)*1.1;x+=Math.cos(a)*w*.022;y+=Math.sin(a)*w*.022;g.lineTo(x,y);}g.stroke();}});
 if(PH.has('pave'))lay(walk,(g,w)=>{PH.tile(g,'pave',w,w,2);mul(g,w,'#dfe2e6');mul(g,w,'rgba(255,255,255,.10)','source-over');});
 if(PH.has('plaster'))lay(city,(g,w)=>{PH.tile(g,'asphalt',w,w,1);PH.tile(g,'plaster',w,w,1,{mode:'overlay',alpha:.6});mul(g,w,'#b9b3a8');});
 if(PH.has('grass'))lay(grass,(g,w)=>{PH.tile(g,'grass',w,w,2);mul(g,w,'#c6d6a8');});
 if(PH.has('forest'))lay(leafy,(g,w)=>{PH.tile(g,'forest',w,w,2);const r=K.seeded(9);for(let i=0;i<w*2.4;i++){g.fillStyle=['#b8622a','#c98f2e','#8f3a1e','#7c6a2c','#d0a13c'][Math.floor(r()*5)];g.globalAlpha=.55+r()*.4;g.beginPath();g.ellipse(r()*w,r()*w,w*(.004+r()*.006),w*(.003+r()*.003),r()*3,0,7);g.fill();}g.globalAlpha=1;mul(g,w,'#d8cbb8');});
 let conc=null;if(PH.has('plaster'))conc=K.texture(K.canvas(px,px,(g,w)=>{PH.tile(g,'plaster',w,w,1);mul(g,w,'rgba(255,255,255,.28)','source-over');g.fillStyle='rgba(30,28,26,.5)';g.fillRect(0,0,w,Math.max(1,w*.008));g.fillRect(0,0,Math.max(1,w*.008),w);for(const x of [.2,.8])for(const y of [.25,.75]){g.beginPath();g.arc(w*x,w*y,w*.012,0,7);g.fill();}}));

 /* 성벽의 돌: 줄마다 크기가 다른 네모돌을 쌓고 모서리를 둥글린다 */
 const stone=surface(px,(u,v)=>{const R=7,y=v*R,j=Math.floor(y)%R,n=5+(j*3)%4,x=u*n+j*.37,c=i=>{const k=((i%n)+n)%n;return i+(hash2(k*1.7+j*9.1)-.5)*.5;};let i=Math.floor(x);if(x<c(i))i--;else if(x>=c(i+1))i++;const a0=c(i),a1=c(i+1),id=((i%n)+n)%n,fx=(x-a0)/(a1-a0),wd=(a1-a0)/n*6.4,fy=y-Math.floor(y),ex=Math.min(fx,1-fx)*wd,ey=Math.min(fy,1-fy)*.64,w=fbm(u,v,40,3,21)*.05,e=Math.min(ex,ey)-w*.6,t=Math.max(0,Math.min(1,e/.07)),q=hash2(id*3.3+j*5.7),s=fbm(u,v,14,4,23),z=fbm(u,v,90,2,27),g=(.44+q*.24+(s-.5)*.34+(z-.5)*.12)*(.34+.66*t),h=q>.78?.94:1;return [g*1.03,g*.99*(h<1?.98:1),g*.9*h,t*.55+s*.3+z*.15];},.5);
 if(PH.has('rock')){const old=stone.map.image;lay(stone,(g,w)=>{g.drawImage(old,0,0,w,w);PH.tile(g,'rock',w,w,2,{mode:'overlay',alpha:.55});});}
 return {road,walk,city,leafy,grass,conc,stone};}
/* 아파트 옆벽의 동 번호와 색 띠. 열여섯 칸 */
function dongs(px){const C=['#2f6d8f','#3f8a6a','#b4633a','#6a5a9a'];return K.texture(K.canvas(px,px,g=>{for(let i=0;i<16;i++){const x=(i%4)*px/4,y=(i>>2)*px/4,w=px/4,c=C[i%4];g.fillStyle='#d9d6cd';g.fillRect(x,y,w,w);g.fillStyle=c;g.fillRect(x,y,w*.07,w);g.globalAlpha=.55;g.fillRect(x+w*.10,y,w*.025,w);g.globalAlpha=1;g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.font=K.font(w*.25);g.fillText(101+i,x+w*.58,y+w*.27);}}),{repeat:false});}
root.NamsanSkins={paints,dongs,facades,shops,signs,tube,boards,grounds,SHOPS,TALL,WIDE,BOARDS,CELLS:N};
})(globalThis);
