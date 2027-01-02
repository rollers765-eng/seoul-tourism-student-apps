/* 차 스무 대의 엔진 소리와 길바닥 소리의 재료. 녹음이나 남의 소리 파일 없이 모두 계산해서 만든다.
   엔진: 실린더마다 터지는 때와 세기, 배기관 길이를 따로 두고, 터진 압력이 관 안에서 되튀는 것을 셈한다(관 양 끝을 오가는 파동).
   회전이 다른 고리 넷(밟을 때)과 둘(뗄 때)을 만들어 빠르기에 맞춰 섞는다. 고리는 처음과 끝이 이어진다. */
(function(root){
'use strict';
const RATE=24000,TAU=Math.PI*2;
const even=n=>[...Array(n)].map((_,i)=>i*720/n);
/* fire 터지는 각도(두 바퀴 720도), bank 어느 쪽 배기관인지, idle·red 회전수(실제보다 낮게 잡아 귀가 아프지 않다), pipe 관 길이(m), back 되튀는 세기,
   soft 소음기(높을수록 밝다), rough 거친 숨, lump 실린더끼리 고르지 않은 정도, clat 딸깍거리는 쇳소리, body 몸통 울림 [Hz, dB], form 차마다 다른 목소리 [Hz, dB, Hz, dB](휴대폰 스피커에서도 들리는 높이), vol 음량, turbo 터빈 [높이, 크기], shift 변속에 걸리는 시간, pops 발을 뗄 때 튀는 소리 */
const V8=[0,90,180,270,360,450,540,630],CROSS=[0,1,1,0,1,0,0,1];
const ENGINES={
 // 옛날 승용차: 카뷰레터 달린 네 실린더, 가는 관이 달달거린다
 retro:{fire:even(4),bank:[0,0,0,0],idle:780,red:4300,pipe:[1.5],back:.5,soft:2100,rough:.5,lump:.2,clat:.22,body:[235,6],form:[620,9,1450,7],vol:1.1,shift:.2,pops:.35},
 // 옛날 쿠페: 마주 보고 누운 네 실린더, 바람으로 식히는 팔랑거림
 flat:{fire:even(4),bank:[0,1,0,1],idle:760,red:4200,pipe:[1.05,1.62],back:.55,soft:1800,rough:.42,lump:.3,clat:.3,body:[165,6],form:[480,6,2100,9],vol:1.1,fan:.5,shift:.18,pops:.2},
 // 작은 상자차: 세 실린더의 통통거림
 three:{fire:even(3),bank:[0,0,0],idle:850,red:4700,pipe:[1.25],back:.42,soft:1500,rough:.28,lump:.14,clat:.14,body:[190,5],form:[820,9,1700,4],vol:1.05,shift:.1,pops:0},
 // 날렵한 SUV: 터보 단 네 실린더
 turbo4:{fire:even(4),bank:[0,0,0,0],idle:740,red:4300,pipe:[1.9],back:.5,soft:1350,rough:.3,lump:.08,clat:.07,body:[125,6],form:[540,7,1150,7],vol:1.1,turbo:[1500,.8],shift:.09,pops:.3},
 // 가족 SUV: 조용한 여섯 실린더
 v6:{fire:even(6),bank:[0,1,0,1,0,1],idle:640,red:4000,pipe:[1.7,1.95],back:.45,soft:1050,rough:.2,lump:.1,clat:.04,body:[110,5],form:[430,7,980,3],vol:.98,shift:.13,pops:0},
 // 택시: 가스로 도는 네 실린더. 부드럽고 짤깍거린다
 gas4:{fire:even(4),bank:[0,0,0,0],idle:680,red:3900,pipe:[2.3],back:.38,soft:900,rough:.16,lump:.05,clat:.26,body:[105,5],form:[800,5,2900,10],vol:1.02,shift:.15,pops:0},
 // 큰 스포츠 SUV: 터보 단 곧은 여섯 실린더
 six:{fire:even(6),bank:[0,0,0,1,1,1],idle:680,red:4500,pipe:[1.35,1.4],back:.6,soft:1500,rough:.3,lump:.08,clat:.04,body:[120,6],form:[610,8,1900,6],vol:1.02,turbo:[1900,.5],shift:.07,pops:.6},
 // 머슬카: 크게 으르렁대는 여덟 실린더
 muscle:{fire:V8,bank:CROSS,idle:560,red:3900,pipe:[2.1,2.35],back:.66,soft:1350,rough:.5,lump:.2,clat:.05,body:[82,8],form:[400,11,950,7],vol:1.12,shift:.11,pops:.9},
 // 두 자리 스포츠카: 더 높이 도는 여덟 실린더
 vette:{fire:V8,bank:CROSS,idle:620,red:4500,pipe:[1.45,1.6],back:.62,soft:1800,rough:.38,lump:.14,clat:.05,body:[112,6],form:[690,10,1500,9],vol:1.05,shift:.07,pops:.7},
 // 각진 SUV: 옆으로 뺀 짧은 관, 낮게 두둥거린다
 block8:{fire:V8,bank:CROSS,idle:540,red:3600,pipe:[.95,1.1],back:.58,soft:1050,rough:.44,lump:.26,clat:.04,body:[72,8],form:[270,12,1750,5],vol:1.15,turbo:[1300,.35],shift:.09,pops:1},
 // 큰 쿠페: 노래하듯 오르는 여덟 실린더
 opera:{fire:V8,bank:CROSS,idle:640,red:4900,pipe:[1.15,1.2],back:.7,soft:2300,rough:.24,lump:.1,clat:.03,body:[260,5],form:[760,9,1500,8],vol:.95,shift:.08,pops:.5},
 // 낮은 스포츠카: 열 실린더
 ten:{fire:even(10),bank:[0,1,0,1,0,1,0,1,0,1],idle:640,red:5000,pipe:[1.0,1.08],back:.62,soft:2100,rough:.26,lump:.12,clat:.04,body:[215,5],form:[900,8,2000,8],vol:.95,shift:.06,pops:.5},
 // 가운데 엔진 경주차: 고르게 터져 날카로운 여덟 실린더
 race8:{fire:even(8),bank:[0,1,0,1,0,1,0,1],idle:760,red:5200,pipe:[.78,.84],back:.66,soft:2500,rough:.3,lump:.07,clat:.05,body:[320,4],form:[1100,8,2300,9],vol:.9,turbo:[2500,.5],shift:.045,pops:.8},
 // 옛날 오프로더: 덜덜거리는 디젤 네 실린더
 clatter:{fire:even(4),bank:[0,0,0,0],idle:600,red:3000,pipe:[2.0],back:.46,soft:1150,rough:.55,lump:.16,clat:.95,body:[92,6],form:[560,6,1700,10],vol:1.05,shift:.24,pops:0},
 // 능선 SUV: 터보 단 디젤
 diesel:{fire:even(4),bank:[0,0,0,0],idle:640,red:3200,pipe:[1.6],back:.5,soft:1000,rough:.4,lump:.08,clat:.6,body:[118,6],form:[420,8,1350,8],vol:1.05,turbo:[2100,1],shift:.17,pops:0},
 // 2층 버스: 뒤에서 크게 우는 여섯 실린더 디젤
 bus:{fire:even(6),bank:[0,0,0,0,0,0],idle:480,red:2150,pipe:[1.9],back:.5,soft:900,rough:.5,lump:.1,clat:.5,body:[78,7],form:[380,8,1050,7],vol:1.15,turbo:[1150,.9],shift:.28,pops:0,air:1},
 // 시내버스: 가스로 도는 여섯 실린더, 변속기가 우웅 운다
 cng:{fire:even(6),bank:[0,0,0,0,0,0],idle:520,red:2250,pipe:[2.6],back:.4,soft:700,rough:.3,lump:.05,clat:.2,body:[95,6],form:[300,7,700,5],vol:1.15,turbo:[900,.35],shift:.2,pops:0,air:1,box:1},
 // 전기와 수소: 터지는 소리 대신 모터가 도는 음. hum은 [빠르기에 곱하는 수, 크기, 모양], base 선 자리의 높이
 spark:{ev:1,base:88,span:300,hum:[[1,.5,'triangle'],[1.5,.3,'sine'],[4.02,.1,'sine']],hiss:[2600,.05],vol:1.25,soft:1500,gate:.5},
 hush:{ev:1,base:62,span:190,hum:[[1,.62,'sine'],[2,.3,'sine'],[3.01,.12,'triangle']],hiss:[1400,.05],vol:1.3,soft:900,gate:0},
 cell:{ev:1,base:104,span:420,hum:[[1,.42,'sine'],[1.26,.3,'triangle'],[6.1,.08,'sine']],hiss:[3100,.1],vol:1.15,soft:1900,gate:.2}
};
const hzOf=(E,r)=>(E.idle+(E.red-E.idle)*Math.max(0,(r-.12)/.88))*E.fire.length/120,cycOf=(E,r)=>(E.idle+(E.red-E.idle)*Math.max(0,(r-.12)/.88))/120;
const seeded=s=>()=>((s=Math.imul(s^s>>>15,2246822519)+0x6D2B79F5|0)>>>0)/4294967296;
// 한 자리를 두드러지게 하는 거르개와, 낮은 쪽을 덜어 내는 거르개
function ring(d,f,q,g,sr){const w=TAU*f/sr,al=Math.sin(w)/2/q,c=Math.cos(w),b0=al/(1+al),a1=-2*c/(1+al),a2=(1-al)/(1+al),n=d.length,x=d.slice();let x1=0,x2=0,y1=0,y2=0;for(let p=0;p<2;p++)for(let i=0;i<n;i++){const y=b0*(x[i]-x2)-a1*y1-a2*y2;x2=x1;x1=x[i];y2=y1;y1=y;if(p)d[i]+=g*y;}}
function shelf(d,f,k,sr){const a=1-Math.exp(-TAU*f/sr),n=d.length,x=d.slice();let y=0;for(let p=0;p<2;p++)for(let i=0;i<n;i++){y+=(x[i]-y)*a;if(p)d[i]=x[i]-k*y;}}
// 고리 하나. r 회전(0~1), on 밟음(1) 뗌(0)
function loop(E,r,on,seed=1,rate=RATE){
 const R=seeded(seed*7919+Math.round(r*997)+on*13),cps=cycOf(E,r),turns=Math.max(5,Math.round(cps*.95)),n=Math.round(turns/cps*rate),cyl=E.fire.length,lanes=E.pipe.length,bus=lanes>1?[new Float32Array(n),new Float32Array(n)]:[new Float32Array(n)],top=new Float32Array(n);
 const C=E.fire.map(()=>({a:1+(R()-.5)*2*E.lump,t:(R()-.5)*E.lump*.05,h:R()*E.lump*.0042}));
 // 터질 때 뿜는 압력: 재빨리 솟고 가라앉은 뒤 조금 빨려 들어간다. 빨리 돌수록 짧다
 const w=Math.min(.0032,.2/(cps*cyl))*(on?.8:1.15),len=Math.min(n,Math.ceil(w*9*rate));
 for(let k=0;k<turns;k++)for(let i=0;i<cyl;i++){const c=C[i],amp=c.a*(1+(R()-.5)*(on?.14:.5))*(on?1:.5),at=((k+E.fire[i]/720+c.t)/cps+c.h)*rate,i0=Math.ceil(at),b=bus[lanes>1?E.bank[i]:0];let y=0;
  for(let j=0;j<len;j++){const x=(i0+j-at)/rate/w,p=x*Math.exp(1-x)-.42*Math.max(0,x-1.1)*Math.exp(1.1-x);y+=((R()*2-1)-y)*.5;b[(i0+j)%n]+=amp*(p+E.rough*(on?1:.55)*y*Math.exp(-x*.75)*1.1);}
  if(E.clat){const m=Math.floor(rate*.006),q=amp*E.clat*(.7+R()*.6)*(on?1:.75),f=1900+R()*900;for(let j=0;j<m;j++){const t=j/rate;top[(i0+j)%n]+=q*Math.exp(-t*900)*(Math.sin(TAU*f*t)*.5+(R()*2-1)*.5);}}}
 // 배기관: 끝에서 뒤집혀 되돌아오는 파동. 고리를 세 번 돌려 처음과 끝을 잇는다
 const out=new Float32Array(n);bus.forEach((b,i)=>{const L=E.pipe[i],D=Math.max(8,Math.round(2*L/380*rate)),z=new Float32Array(n),D2=Math.max(5,Math.round(D*.37)),k=.42;let lp=0;for(let pass=0;pass<3;pass++)for(let j=0;j<n;j++){const a=z[(j-D+n*9)%n],c=z[(j-D2+n*9)%n];lp+=(a-lp)*k;z[j]=b[j]-E.back*lp+.16*c;}const off=i?Math.round(rate*.0011):0;for(let j=0;j<n;j++)out[(j+off)%n]+=z[j];});
 // 소음기와 낮은 쪽 정리
 const a1=1-Math.exp(-TAU*E.soft*(on?1.7:1)/rate),h1=Math.exp(-TAU*30/rate);let p=0,q=0,hp=0,pr=0;for(let pass=0;pass<2;pass++)for(let j=0;j<n;j++){p+=(out[j]-p)*a1;q+=(p-q)*Math.min(1,a1*1.6);hp=h1*(hp+q-pr);pr=q;if(pass)top[j]=top[j]*.55+hp;}
 // 차의 목소리: 중간 높이의 두 울림. 낮은 쪽은 조금 덜어 휴대폰에서도 들리게 한다
 if(E.form){const [f0,g0,f1,g1]=E.form;ring(top,f0,2.2,10**(g0/20)-1,rate);ring(top,f1,2.8,10**(g1/20)-1,rate);shelf(top,170,.55,rate);}
 let e=0,m=0;for(let j=0;j<n;j++){e+=top[j]*top[j];}e=Math.sqrt(e/n)||1;for(let j=0;j<n;j++){top[j]/=e*5.2;m=Math.max(m,Math.abs(top[j]));}if(m>.98)for(let j=0;j<n;j++)top[j]=Math.tanh(top[j]/m*1.2)*m/Math.tanh(1.2)*.98/m;
 return {data:top,hz:hzOf(E,r),rate};}
const ON=[.16,.36,.62,.9],OFF=[.2,.6];
/* ---------- 길바닥 ---------- */
// 잡음에 결을 준다: 이음새 없이 도는 잡음 고리
function grain(sec,f,rate=RATE,seed=5){const n=Math.round(sec*rate),d=new Float32Array(n),R=seeded(seed);f(d,n,rate,R);let e=0;for(const v of d)e+=v*v;e=Math.sqrt(e/n)||1;let m=0;for(let i=0;i<n;i++){d[i]/=e*5;m=Math.max(m,Math.abs(d[i]));}if(m>1)for(let i=0;i<n;i++)d[i]/=m;return d;}
const band=(d,n,sr,R,f0,f1)=>{let a=0,b=0,c=0;const k0=1-Math.exp(-TAU*f0/sr),k1=1-Math.exp(-TAU*f1/sr),s=[...Array(n)].map(()=>R()*2-1);for(let p=0;p<2;p++)for(let i=0;i<n;i++){a+=(s[i]-a)*k1;c+=(a-c)*k1;b+=(c-b)*k0;if(p)d[i]+=c-b;}};
const MADE={
 // 아스팔트: 굵은 골재를 밟는 낮은 웅웅거림. 세기가 천천히 물결친다
 tar:()=>grain(2.6,(d,n,sr,R)=>{band(d,n,sr,R,70,520);const u=new Float32Array(n);band(u,n,sr,R,500,1500);for(let i=0;i<n;i++)d[i]=(d[i]*1.5+u[i]*.6)*(1+.16*Math.sin(TAU*3*i/n)+.1*Math.sin(TAU*7*i/n+1));}),
 // 홈을 판 콘크리트: 홈을 밟는 가는 떨림이 섞인다
 groove:()=>grain(2,(d,n,sr,R)=>{band(d,n,sr,R,90,700);const u=new Float32Array(n);band(u,n,sr,R,900,1700);for(let i=0;i<n;i++)d[i]=d[i]*.7+u[i]*(.5+.5*Math.sin(TAU*Math.round(430*n/sr)*i/n))*1.5;}),
 // 판을 이은 콘크리트: 앞바퀴와 뒷바퀴가 이음새를 차례로 넘는다 '토독'
 slab:()=>grain(1,(d,n,sr,R)=>{for(let k=0;k<7;k++)for(const [o,a] of [[0,1],[.053,.72]]){const at=Math.floor((k/7+o)*n),v=a*(.85+R()*.3);for(let i=0;i<sr*.045;i++){const t=i/sr;d[(at+i)%n]+=v*Math.min(1,t*900)*(Math.exp(-t*95)*Math.sin(TAU*88*t)+.3*Math.exp(-t*240)*(R()*2-1));}}}),
 // 자갈과 마른 흙: 크고 작은 돌이 튀는 짧은 소리
 dirt:()=>grain(2.3,(d,n,sr,R)=>{band(d,n,sr,R,60,300);for(let i=0;i<n;i++)d[i]*=.9;for(let k=0;k<680;k++){const at=Math.floor(R()*n),a=.1+R()**2.4*.55,l=Math.floor(sr*(.003+R()*.011));let f=0,s=0;for(let i=0;i<l;i++){const r=R()*2-1;f+=(r-f)*.6;s+=(r-s)*.15;d[(at+i)%n]+=a*Math.min(1,i/(sr*.0005))*Math.exp(-i/l*4)*(.7*f+.5*s);}}}),
 // 마른 잎: 바스락
 leaf:()=>grain(2.1,(d,n,sr,R)=>{for(let k=0;k<420;k++){const at=Math.floor(R()*n),a=.2+R()**3,l=Math.floor(sr*(.004+R()*.02));let p=0;for(let i=0;i<l;i++){const r=R()*2-1,y=r-p;p=r;d[(at+i)%n]+=a*Math.sin(Math.PI*i/l)*y*(R()<.5?1:.2);}}}),
 // 골목의 시멘트: 거칠고 메마른 구름과 잔 금
 alley:()=>grain(2,(d,n,sr,R)=>{band(d,n,sr,R,200,1100);for(let k=0;k<26;k++){const at=Math.floor((k+R()*.7)/26*n),v=.25+R()*.5;for(let i=0;i<sr*.03;i++){const t=i/sr;d[(at+i)%n]+=v*Math.min(1,t*1200)*Math.exp(-t*150)*(Math.sin(TAU*120*t)*.5+(R()*2-1)*.25);}}}),
 // 졸음 막는 홈: 드르르륵
 rib:()=>grain(1,(d,n,sr,R)=>{for(let k=0;k<62;k++){const at=Math.floor(k/62*n);for(let i=0;i<sr*.02;i++){const t=i/sr;d[(at+i)%n]+=Math.min(1,t*1500)*Math.exp(-t*190)*(Math.sin(TAU*105*t)+.22*(R()*2-1));}}})
};
// 지하차도와 터널의 울림: 벽에서 되돌아오는 소리 (소리 나는 기기의 표본 수에 맞춘다)
function echo(rate,sec=.95){const n=Math.floor(sec*rate),L=new Float32Array(n),Q=new Float32Array(n),R=seeded(77);for(const [d,g] of [[L,0],[Q,1]]){let y=0;for(let i=0;i<n;i++){const t=i/rate,k=.5*Math.exp(-t*2.4)+.06;y+=((R()*2-1)-y)*k;d[i]=y*Math.exp(-t*5.4)*Math.min(1,t*160);}for(const [t,a] of [[.019,.6],[.031,.5],[.047,.38],[.071,.3]])d[Math.floor((t+g*.004)*rate)]+=a*.5;}let e=0;for(const v of L)e+=v*v;e=Math.sqrt(e);for(let i=0;i<n;i++){L[i]/=e;Q[i]/=e;}return [L,Q];}
/* 어느 길바닥을 달리는지. rum 웅웅거림(크기, 밝기), tex 재료 고리와 크기, hiss 타이어의 쉬익, echo 울림, joint 이음새 사이(m) */
const ROADS={
 city:{tex:[['tar',.3]],hiss:.03,bright:.9},
 smooth:{tex:[['tar',.15]],hiss:.075,bright:.6},
 leafy:{tex:[['tar',.22],['leaf',.13]],hiss:.03,bright:1.7},
 concrete:{tex:[['groove',.27],['slab',.2]],hiss:.035,bright:1.5},
 deck:{tex:[['tar',.2],['groove',.1]],hiss:.05,bright:.75,hollow:1,joint:46},
 tunnel:{tex:[['groove',.22]],hiss:.04,bright:1.1,echo:1},
 alley:{tex:[['alley',.36]],hiss:.015,bright:1},
 dirt:{tex:[['dirt',.6]],hiss:.01,bright:1.4}
};
const KEYS=Object.keys(MADE);
/* 달리는 자리의 길바닥. c는 차(d, way, offset), course는 코스 */
function ground(course,c,p=course.at(c)){const air=course.id!==undefined&&course.id!=='namsan',d=c.d;if(c.way){if(p.surface==='dirt')return 'dirt';if(p.surface!=='road')return 'alley';return course.ways?.[c.way]?.id==='huam'?'alley':'city';}
 if(p.tunnel)return 'tunnel';if(p.bridge)return 'deck';if(!air)return d>5470?'leafy':'city';
 const t=p.type;return t==='garden'||t==='boulevard'||t==='park'||t==='hill'||t==='mount'?'leafy':t==='highway'&&(d<11540||d>12200)?'concrete':t==='river'||t==='express'||t==='ramp'||t==='highway'||t==='sea'||t==='terminal'?'smooth':'city';}
// 길가의 드르륵 홈: 고속도로의 갓길 가장자리와 요금소 앞
function ribs(course,c,p){if(course.id==='namsan'||c.way)return 0;const T=course.toll?.d;if(T)for(const x of [150,120,95,74,57,43])if(c.d>T-x&&c.d<T-x+7)return 1;if(p.tunnel||p.type!=='highway'&&p.type!=='sea'&&p.type!=='express'&&p.type!=='river')return 0;return Math.max(0,Math.min(1,(Math.abs(c.offset)-p.half+.5)/.7));}
// 지난 사이에 넘은 이음새의 세기. 다리의 처음과 끝은 더 크다
function joint(course,a,b,way){if(way||b<=a||b-a>20)return 0;for(const [x,y] of course.bridges||[]){if(b<x||a>y)continue;if(a<x&&b>=x||a<y&&b>=y)return 1;const J=ROADS.deck.joint*(y-x>1000?2:1);if(Math.floor((a-x)/J)!==Math.floor((b-x)/J))return .6;}return 0;}
const API={ENGINES,ROADS,MADE,KEYS,ON,OFF,RATE,loop,echo,hzOf,ground,ribs,joint};
if(typeof module==='object')module.exports=API;root.NamsanMotor=API;
})(typeof globalThis==='object'?globalThis:this);
