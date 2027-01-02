/* 남산까지 달려: 지도 자료(map.js)로 길을 잇고, 땅 높이와 가까운 길을 셈한다. 화면이 없어도 돌아가 시험할 수 있다 */
(function(root,make){const N=typeof module==='object',M=make(N?require('./map.js'):root.NamsanMap,()=>N?require('./airmap.js'):root.NamsanAirMap,()=>N?require('./hanmap.js'):root.NamsanHanMap);if(N)module.exports=M;else root.RallyCourse=M;})(typeof globalThis==='object'?globalThis:this,function(MAP0,airMap,hanMap){
'use strict';
const STEP=2,MARGIN=1.5,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
// 보도 폭. 길 가장자리에서 담장까지가 MARGIN, 담장 밖이 보도다
const WALK=5,WATER=1.2,SKIRT=46;
/* 명소. d는 길에서 도장이 떠 있는 자리, say는 모았을 때 보여 주는 한 줄. 사실은 국가유산청, 서울시 자료로 확인했다(tools/README.md) */
const SPOTS=[
 {id:'sangdo',d:2100,o:0,name:'상도터널',en:'Sangdo Tunnel',say:'터널을 나서면 바로 한강이 열려요.'},
 {id:'bridge',d:2350,o:-4,name:'한강대교',en:'Hangang Bridge',say:'1917년, 한강에 처음 놓인 사람이 걷는 다리예요.'},
 {id:'nodeul',d:2510,o:5,name:'노들섬',en:'Nodeul Island',say:'다리 한가운데에 있는 음악과 노을의 섬이에요.'},
 {id:'yongsan',d:3290,o:-5,name:'용산역',en:'Yongsan Station',say:'1900년에 문을 열어 지금도 기차가 떠나는 곳이에요.'},
 {id:'seoul',d:5075,o:5,name:'옛 서울역',en:'Old Seoul Station',say:'1925년에 지은 붉은 벽돌 역, 지금은 전시가 열려요.'},
 {id:'gate',d:5330,o:-4,name:'숭례문',en:'Sungnyemun Gate',say:'1398년에 세운 서울의 남쪽 큰 문, 남대문이에요.'},
 {id:'wall',d:5850,o:3,name:'한양도성',en:'Seoul City Wall',say:'남산을 타고 넘는 서울의 옛 성곽이에요.'},
 {id:'tower',d:6538,o:0,name:'남산타워',en:'Namsan Tower',say:'높이 236.7m, 남산 꼭대기에서 서울을 한눈에 봐요.'}];
/* 갈림길 셋. a에서 갈라져 b에서 다시 만난다. 거리 d는 어느 길에서나 결승까지 얼마나 왔는지를 뜻하므로, 짧은 길에서는 같은 1m에도 더 많이 나아간다.
   pts는 지도의 길을 따라 찍은 점. real이 false인 길은 놀이를 위해 이은 길이다 */
const WAYS=[
 {id:'danji',name:'아파트 단지 안길',sign:'단지 안길',main:'은천로',a:200,b:540,wave:[[70,190,1.3,58]],half:3.6,blocks:[[86,2.6,'car'],[122,-2.6,'car'],[156,-2.5,'planter'],[190,2.6,'car'],[224,-2.6,'car']],grade:.13,surface:'cement',walk:1.5,real:false,pts:[[-1216,2633],[-1196,2614],[-1188,2590],[-1194,2564],[-1201,2542],[-1196,2518],[-1192,2494],[-1193,2470]]},
 {id:'huam',name:'후암동 언덕길',sign:'후암동',main:'서울역 · 숭례문',a:4386,b:5806,half:3.8,grade:.15,wave:[[352,516,3.4,76],[540,712,3.4,80]],blocks:[[92,2.6,'car'],[132,-2.6,'car'],[172,2.6,'car'],[212,-2.6,'car'],[252,2.6,'car'],[291,-2.6,'car'],[330,2.5,'car'],[372,2.5,'car'],[410,-2.5,'car'],[448,2.5,'car'],[486,-2.5,'car'],[528,2.5,'car'],[566,2.5,'car'],[604,-2.5,'car'],[642,2.5,'car'],[680,-2.5,'car'],[718,2.6,'car'],[754,-2.6,'car'],[790,2.6,'car'],[826,-2.6,'car']],surface:'road',walk:2,real:true,pts:[[121,-928],[167,-935],[248,-948],[333,-962],[379,-970],[402,-981],[404,-1006],[399,-1037],[385,-1100],[372,-1157],[358,-1223],[345,-1283],[334,-1336],[322,-1394],[317,-1412],[326,-1424],[345,-1431],[364,-1445],[382,-1457],[402,-1469]]},
 {id:'forest',name:'남산 숲길',sign:'숲길',main:'남산공원길',a:6226,b:6506,half:3.5,grade:.24,blocks:[[48,2.5,'rock'],[68,-2.5,'stump'],[88,2.5,'rock'],[108,-2.5,'rock'],[126,2.5,'stump']],surface:'dirt',walk:0,real:false,pts:[[743,-1207],[758,-1208],[774,-1217],[791,-1220],[806,-1213],[821,-1208],[837,-1213],[851,-1223],[866,-1232]]}];
/* 공항까지 달려. 글자로 눌러 담은 땅 자료를 펴고, 이 맵의 도장과 시간을 더한다 */
const AB=(()=>{let s='';for(let c=35;c<127;c++)if(c!==92)s+=String.fromCharCode(c);return s;})();
/* 되풀이는 「글자 + 공백 아래 글자 둘」로 적었다: 몇 번 더 되풀이되는지(0~8191) */
const expand=(s,n)=>{const o=[];for(let i=0;i<s.length;i++){const c=s[i];let k=1;if(s.charCodeAt(i+1)>=0x3131){k=s.charCodeAt(i+1)-0x3131+1;i++;}for(;k--;)o.push(c);}if(o.length!==n)throw Error('map '+o.length);return o;};
/* 구간의 모습마다 보도 폭. 차만 다니는 길은 갓길뿐이다 */
// 가운데를 막고 오가는 길을 따로 낸 구간. 마주 오는 길은 늘 왼쪽에 있다
const APART=new Set(['river','express','ramp','highway','sea','terminal']);
const WALKS={town:5,park:5,boulevard:7,garden:5,bridge:3,river:1.2,express:1.2,ramp:1.2,airport:4,highway:1.2,sea:1.2,terminal:2,plaza:6,hill:2,mount:2,under:1};
const AIR_SPOTS=[
 {id:'park',d:1010,o:3,name:'보라매공원',en:'Boramae Park',say:'옛 공군사관학교 자리에 1986년 문을 연 공원이에요.'},
 {id:'yoido',d:2420,o:-5,name:'여의도공원',en:'Yeouido Park',say:'달처럼 둥근 기구가 130m 높이까지 떠올라요.'},
 {id:'dome',d:3500,o:2,name:'국회의사당',en:'National Assembly',say:'1975년에 지었고, 돌기둥 24개가 둥근 지붕을 둘러요.'},
 {id:'nodl',d:4560,o:3,name:'선유도',en:'Seonyudo Island',say:'정수장이던 섬이 2002년에 공원이 되었어요.'},
 {id:'sky',d:6900,o:-4,name:'하늘공원',en:'Haneul Park',say:'쓰레기 산이던 난지도가 억새 언덕으로 바뀌었어요.'},
 {id:'arch',d:8560,o:4,name:'방화대교',en:'Banghwa Bridge',say:'2,559m. 아치는 비행기가 뜨고 내리는 모습이에요.'},
 {id:'gimpo',d:9900,o:-3,name:'김포공항',en:'Gimpo Airport',say:'1958년에 국제공항이 된 서울의 하늘 문이에요.'},
 {id:'rail',d:12700,o:4,name:'공항철도',en:'Airport Railroad',say:'2010년부터 서울역과 인천공항을 이어요.'},
 {id:'yeongjong',d:14650,o:-3,name:'영종대교',en:'Yeongjong Bridge',say:'2000년에 완공된 4,420m 바다 다리예요.'},
 {id:'incheon',d:17270,o:0,name:'인천공항',en:'Incheon Airport',say:'갯벌을 메운 땅에서 2001년 3월 29일에 문을 열었어요.'}];
/* 공항고속도로 요금소: 네 문 사이에 콘크리트 섬 셋. 섬에 부딪히면 크게 느려진다 */
const TOLL={d:11540,gates:[-10.69,-3.56,3.56,10.69],islands:[-7.125,0,7.125],long:18};
/* 영종대교의 옆바람(초속 m). 오른쪽이 +. 세 번 불고, 불 때마다 방향이 바뀐다 */
const GUSTS=[[13720,14130,1.5],[14290,14760,-1.8],[14930,15480,1.7]];
const wind=d=>{for(const [a,b,w] of GUSTS)if(d>a&&d<b)return w*smooth((d-a)/120)*smooth((b-d)/120)*(.82+.18*Math.sin(d*.045));return 0;};
/* 다른 차가 달리는 구간. 먼저 앞쪽에 나타나고, 지나가면 다시 앞에서 만난다 */
// 다른 차가 함께 달리는 구간. 도심의 두 방향 길에서는 오른쪽 차로에만 드문드문 나온다(race.js)
const FLOWS=[[430,1400],[2050,3700],[4020,8980],[10740,11280],[12480,13400],[13640,15720]];
/* 한강을 달려 */
const HAN_SPOTS=[
 {id:'hsangdo',d:1000,o:-3,name:'상도터널',en:'Sangdo Tunnel',say:'터널을 나서면 바로 한강이 열려요.'},
 {id:'hbanpo',d:3060,o:-3,name:'달빛무지개분수',en:'Banpo Bridge Fountain',say:'양쪽 1,140m, 2008년 기네스에 오른 다리 분수예요.'},
 {id:'hexpo',d:5760,o:3,name:'삼성동 전시장',en:'Samseong Exhibition Hall',say:'1979년에 종합전시장이 문을 연 자리예요.'},
 {id:'hunder',d:6490,o:0,name:'지하 광장',en:'Underground Plaza',say:'책벽과 물고기 굴은 이 게임에서만 달리는 상상의 길이에요.'},
 {id:'hstad',d:7290,o:-4,name:'잠실종합운동장',en:'Jamsil Sports Complex',say:'1984년 준공, 큰 경기장은 조선백자의 곡선을 본떴어요.'},
 {id:'htower',d:8340,o:3,name:'잠실의 높은 탑',en:'Jamsil Tower',say:'지상 123층, 높이 555m. 2017년에 문을 열었어요.'},
 {id:'hlake',d:9180,o:-3,name:'석촌호수',en:'Seokchon Lake',say:'송파강이 흐르던 자리가 호수로 남았어요.'},
 {id:'hbridge',d:10540,o:4,name:'잠실대교',en:'Jamsil Bridge',say:'1972년 7월에 놓인 길이 1,280m의 다리예요.'},
 {id:'httuk',d:12100,o:-3,name:'뚝섬한강공원',en:'Ttukseom Hangang Park',say:'옛날에는 나루와 말 목장이 있던 강가예요.'},
 {id:'hheung',d:13690,o:3,name:'흥인지문',en:'Heunginjimun Gate',say:'1869년에 고쳐 지은 동대문, 밖으로 옹성을 둘렀어요.'},
 {id:'hgwang',d:15180,o:-4,name:'광화문',en:'Gwanghwamun Gate',say:'경복궁의 정문. 문 앞 월대는 2023년에 되살아났어요.'},
 {id:'hdulle',d:16700,o:0,name:'남산둘레길',en:'Namsan Dulle Trail',say:'남산을 한 바퀴 도는 약 7.5km의 걷는 길이에요.'},
 {id:'hcup',d:20560,o:3,name:'월드컵경기장',en:'Seoul World Cup Stadium',say:'지붕은 마포나루의 황포 돛대를 본떴어요.'},
 {id:'hsky',d:21640,o:0,name:'하늘공원',en:'Haneul Park',say:'쓰레기 산이던 난지도가 억새 언덕으로 바뀌었어요.'}];
// 잠실대교 위의 옆바람
const HGUSTS=[[10200,10420,1.4],[10560,10800,-1.6],[10920,11120,1.5]],hwind=d=>{for(const [a,b,w] of HGUSTS)if(d>a&&d<b)return w*smooth((d-a)/70)*smooth((b-d)/70)*(.82+.18*Math.sin(d*.045));return 0;};
// 석촌호수: 길이 한 바퀴 감싸 도는 호수. 가운데 섬의 자리와 물 높이
const LAKE={c:[5092,-742],o:[5020,-700],y:10.4};
const HFLOWS=[[320,1400],[1900,5500],[7000,11100],[11560,12440],[12880,15400],[18000,20200]];
const unfold=f=>{const D=f();if(!D)throw Error('map');if(!D.ready){D.ready=1;D.ground=expand(D.ground,D.w*D.h).map(c=>AB.indexOf(c));D.kind=expand(D.kind,D.w*D.h).join('');}return D;};
const KITS={namsan:{D:()=>MAP0,ways:WAYS,spots:SPOTS,pace:()=>PACE,name:'서울투어레이싱',goal:'남산',cheer:/은천로|남산 오르막/,tail:64},
 air:{D:()=>unfold(airMap),ways:[],spots:AIR_SPOTS,pace:()=>AIR_PACE,name:'서울투어레이싱',goal:'인천공항',cheer:/은천로|인천공항/,tail:96,toll:TOLL,wind,flows:FLOWS},
 han:{D:()=>unfold(hanMap),ways:[],spots:HAN_SPOTS,pace:()=>HAN_PACE,name:'서울투어레이싱',goal:'하늘공원',cheer:/은천로|하늘공원/,tail:96,wind:hwind,flows:HFLOWS,other:13,lift:n=>n==='삼성동 지하 광장'?11:6.6}};
function makeCourse(id='namsan'){
 const AIR=id==='air',KIT=KITS[id]||KITS.namsan,D=KIT.D(),WAYS=KIT.ways,BR=D.bridges||[D.bridge],walkAt=D.zones[0][2]?((d,s=1)=>{if(cut(d)||at(d).tunnel)return .6;const t=typeAt(d);return (WALKS[t]??5)+(s<0&&APART.has(t)?apart(d)+2.6:0);}):(()=>WALK);
 /* 길: 8m마다 있는 점을 매끈하게 잇고 2m로 고르게 나눈다 */
 const R=D.route,cat=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t),pick=i=>R[clamp(i,0,R.length-1)],raw=[];
 for(let i=0;i<R.length-1;i++)for(let k=0;k<8;k++){const t=k/8,p=[pick(i-1),pick(i),pick(i+1),pick(i+2)];raw.push([0,1,2,3].map(j=>j<2||j===3?cat(p[0][j],p[1][j],p[2][j],p[3][j],t):mix(p[1][j],p[2][j],t)));}
 let line=[],len=0,next=0;for(let i=1;i<raw.length;i++){const a=raw[i-1],b=raw[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(next<=len+l){const t=(next-len)/l;line.push(a.map((v,j)=>mix(v,b[j],t)));next+=STEP;}len+=l;}
 for(let k=0;k<14;k++)line=line.map((p,i)=>i&&i<line.length-1?[0,1,2,3].map(j=>(line[i-1][j]+2*p[j]+line[i+1][j])/4):p);
 const zoneAt=d=>{let z=D.zones[0];for(const q of D.zones)if(q[0]<=d)z=q;return z[1];},typeAt=d=>{let z=D.zones[0];for(const q of D.zones)if(q[0]<=d)z=q;return z[2]||'';},inside=(d,l)=>l.some(([a,b])=>d>=a&&d<=b);
 const path=line.map((p,i)=>({x:p[0],z:p[1],half:p[2],h:p[3],d:i*STEP})),n=path.length,length=(n-1)*STEP,W=i=>path[clamp(i,0,n-1)];
 path.forEach((p,i)=>{const a=W(i-1),b=W(i+1),l=Math.hypot(b.x-a.x,b.z-a.z);p.tx=(b.x-a.x)/l;p.tz=(b.z-a.z)/l;p.name=zoneAt(p.d);p.tunnel=inside(p.d,D.tunnels);p.bridge=inside(p.d,BR);p.type=typeAt(p.d);p.surface='road';});
 path.forEach((p,i)=>{const a=W(i-1),b=W(i+1);p.slope=(b.h-a.h)/(b.d-a.d);const u=W(i-3),v=W(i+3);p.curve=-Math.atan2(u.tz*v.tx-u.tx*v.tz,u.tx*v.tx+u.tz*v.tz)/(v.d-u.d);});
 const at=(q,w)=>{if(typeof q==='object'){w=q.way;q=q.d;}if(w&&ways[w]&&q>ways[w].a&&q<ways[w].b)return ways[w].at(q);const f=clamp(q/STEP,0,n-1),i=Math.min(n-2,Math.floor(f)),t=f-i,a=path[i],b=path[i+1],m=k=>mix(a[k],b[k],t),tx=m('tx'),tz=m('tz'),l=Math.hypot(tx,tz),s=t<.5?a:b;
  return {way:0,x:m('x'),z:m('z'),h:m('h'),d:clamp(q,0,length),tx:tx/l,tz:tz/l,half:m('half'),slope:m('slope'),curve:m('curve'),surface:s.surface,name:s.name,tunnel:s.tunnel,bridge:s.bridge,type:s.type};};
 const surfaceAt=()=>'road';
 // 노들길 옆 강변공원은 실제로는 더 넓다. 달리면서 강이 보이도록 물가를 길 쪽으로 당기고, 선유도만 섬으로 남긴다
 if(AIR&&!D.river){D.river=1;const K0=[...D.kind],I=at(4730),ix=I.x-I.tz*236,iz=I.z+I.tx*236;for(let d=4170;d<5640;d+=12){const p=at(d),fade=smooth((d-4170)/130)*smooth((5640-d)/10+.6);for(let o=60+(1-fade)*200;o<560;o+=14){const x=p.x-p.tz*o,z=p.z+p.tx*o,i=Math.round((x-D.x0)/D.cell),j=Math.round((z-D.z0)/D.cell);if(i<0||j<0||i>=D.w||j>=D.h)continue;const a=(x-ix)*I.tx+(z-iz)*I.tz,b=-(x-ix)*I.tz+(z-iz)*I.tx;K0[j*D.w+i]=(a/230)**2+(b/62)**2<1?'1':'2';}}D.kind=K0.join('');}
 // 여객터미널은 결승선에서 바로 보이는 자리로 옮긴다
 if(AIR&&!D.moved){D.moved=1;const l=D.lm.find(l=>l[0]==='인천공항'),p=at(17300),o=112;if(l){l[1]=p.x-p.tz*o;l[2]=p.z+p.tx*o;l[3]=17300;l[4]=o;}}
 // 석촌호수는 길 안쪽까지 물을 넓히고 물가를 낮춰, 달리면서 물과 섬이 보이게 한다. 길의 선과 높이는 그대로다
 if(id==='han'&&!D.lake){D.lake=1;const K0=[...D.kind],[ox,oz]=LAKE.c,S=[];for(let d=8540;d<9580;d+=8)S.push(at(d));for(let j=0;j<D.h;j++)for(let i=0;i<D.w;i++){const x=D.x0+i*D.cell,z=D.z0+j*D.cell;if(Math.hypot(x-ox,z-oz)>230)continue;let b=null,r=1e9;for(const p of S){const q=Math.hypot(x-p.x,z-p.z);if(q<r){r=q;b=p;}}const o=-(x-b.x)*b.tz+(z-b.z)*b.tx,c=j*D.w+i;if(o<0||r<14)continue;K0[c]=r>40&&z>-880&&x>4940?'2':'1';D.ground[c]=mix(D.ground[c],LAKE.y+.9,smooth((r-14)/16)*smooth((z+960)/80));}D.kind=K0.join('');const l=D.lm.find(l=>l[0]==='호수성');if(l){l[1]=LAKE.o[0];l[2]=LAKE.o[1];}}
 // 큰 집이 선 자리는 높이 자료에 지붕이 섞여 언덕처럼 솟아 있다. 길 높이에 맞추어 평평하게 고른다
 if(D.bridges&&!D.level){D.level=1;for(const l of D.lm){const R0=AIR?l[0]==='여의도공원'?0:130:({전시장:70,야구장:62,큰경기장:95,은빛집:66,축구장:90,높은탑:44,무역탑:34})[l[0]]||0,h=at(l[3]).h+.4;if(R0)for(let j=0;j<D.h;j++)for(let i=0;i<D.w;i++){const q=Math.hypot(D.x0+i*D.cell-l[1],D.z0+j*D.cell-l[2]);if(q<R0+60){const k=smooth((R0+60-q)/60),c=j*D.w+i;D.ground[c]=mix(D.ground[c],h,k);}}}}
 /* 지하차도로 내려가는 길: 땅은 그대로 두고 길만 깎아 내린 구간(옹벽이 선다). wild는 아래에서 만든다 */
 let CUT=null;const cut=d=>!!CUT&&CUT[clamp(Math.round(d/STEP),0,n-1)]===1;
 // 마주 오는 길이 가운데 담에서 바깥 담까지 차지하는 폭. 구간의 끝과 옹벽 앞에서는 좁아지며 갈라져 나간다
 let WIDE=null;const apart=d=>WIDE?WIDE[clamp(Math.round(d/STEP),0,n-1)]:0;
 /* 가까운 길 찾기. 50m 칸마다 지나가는 점을 적어 두어 멀리 있는 점은 보지 않는다 */
 const G=50,grid=new Map(),key=(i,j)=>i*4096+j;path.forEach((p,i)=>{const k=key(Math.floor(p.x/G)+2048,Math.floor(p.z/G)+2048);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i);});
 const ways=[null];
 const settle=(x,z,best,path=path0,way=0,base=0)=>{const n=path.length;let i=Math.min(best,n-2),t=0;const proj=k=>{const a=path[k],b=path[k+1],dx=b.x-a.x,dz=b.z-a.z;return ((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz);};
  t=proj(i);if(t<0&&i>0){i--;t=proj(i);}t=clamp(t,0,1);const a=path[i],b=path[i+1],cx=mix(a.x,b.x,t),cz=mix(a.z,b.z,t),tx=mix(a.tx,b.tx,t),tz=mix(a.tz,b.tz,t);
  return {i:best+base,way,half:mix(a.half,b.half,t),d:mix(a.d,b.d,t),dist:Math.hypot(x-cx,z-cz),offset:-(x-cx)*tz+(z-cz)*tx};};
 const path0=path;function nearest0(x,z,hint){
  let best=0,bd=Infinity;const look=i=>{const p=path[i],q=(p.x-x)**2+(p.z-z)**2;if(q<bd){bd=q;best=i;}};
  if(hint!==undefined){for(let i=Math.max(0,hint-14);i<=Math.min(n-1,hint+14);i++)look(i);return settle(x,z,best);}
  const ci=Math.floor(x/G)+2048,cj=Math.floor(z/G)+2048;
  for(let r=0;r<9;r++){for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;const l=grid.get(key(ci+i,cj+j));if(l)for(const k of l)look(k);}if(bd<(r*G)**2)return settle(x,z,best);}
  for(let i=0;i<n;i+=6)look(i);const b0=best;for(let i=Math.max(0,b0-6);i<=Math.min(n-1,b0+6);i++)look(i);return settle(x,z,best);
 }
 const cell=(i,j)=>D.ground[clamp(j,0,D.h-1)*D.w+clamp(i,0,D.w-1)],kindAt=(x,z)=>+D.kind[clamp(Math.round((z-D.z0)/D.cell),0,D.h-1)*D.w+clamp(Math.round((x-D.x0)/D.cell),0,D.w-1)];
 const wild=(x,z)=>{const u=(x-D.x0)/D.cell,v=(z-D.z0)/D.cell,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;return mix(mix(cell(i,j),cell(i+1,j),a),mix(cell(i,j+1),cell(i+1,j+1),a),b);};
 if(D.bridges){CUT=new Uint8Array(n);for(const [a,b] of D.tunnels)for(const [i0,s] of [[Math.floor(a/STEP),-1],[Math.ceil(b/STEP),1]])for(let i=i0;Math.abs(i-i0)<150&&i>0&&i<n-1;i+=s){if(path[i].tunnel)continue;if(wild(path[i].x,path[i].z)-path[i].h<1)break;CUT[i]=1;}
  WIDE=new Float32Array(n);let run=0;const ok=i=>APART.has(path[i].type)&&!CUT[i]&&!path[i].tunnel,k=new Float32Array(n);for(let i=0;i<n;i++)k[i]=run=ok(i)?run+1:0;run=0;for(let i=n-1;i>=0;i--){run=ok(i)?run+1:0;const t=smooth(Math.min(k[i],run)*STEP/70);WIDE[i]=t<.02?0:(KIT.other||2*path[i].half+3)*t;}}
 /* 갈림길의 점을 만든다. 두 끝은 큰길의 가운데 선과 겹쳐 시작하고, 높이는 큰길과 만나는 곳에서 큰길에 맞춘다 */
 const LIM=MARGIN-1.1;let base=n;
 for(const W of WAYS){const A=at(W.a),E=at(W.b),V=at(W.a-14),U=at(W.b+14),ctl=[[V.x,V.z],[A.x,A.z],...W.pts,[E.x,E.z],[U.x,U.z]],r=[];
  for(let i=1;i<ctl.length-2;i++){const p=[ctl[i-1],ctl[i],ctl[i+1],ctl[i+2]],k=Math.ceil(Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1]));for(let j=0;j<k;j++)r.push([0,1].map(q=>cat(p[0][q],p[1][q],p[2][q],p[3][q],j/k)));}r.push([E.x,E.z]);
  const even=l=>{const o=[l[0]];let left=STEP;for(let i=1;i<l.length;i++){let a=l[i-1];const b=l[i];for(;;){const s=Math.hypot(b[0]-a[0],b[1]-a[1]);if(s<left){left-=s;break;}a=[mix(a[0],b[0],left/s),mix(a[1],b[1],left/s)];o.push(a);left=STEP;}}return o;};
  let l=even(r);for(let k=0;k<30;k++)l=l.map((p,i)=>i&&i<l.length-1?[0,1].map(j=>(l[i-1][j]+2*p[j]+l[i+1][j])/4):p);
  // 좌우로 비켜 가게 한 구간: [시작, 끝, 너비, 굽이 하나의 길이]
  for(const [s0,s1,A,Q] of W.wave||[]){const o=l.map(p=>[...p]);l=l.map((p,i)=>{const s=i*STEP;if(s<s0||s>s1)return p;const a=o[Math.max(0,i-2)],b=o[Math.min(o.length-1,i+2)],q=Math.hypot(b[0]-a[0],b[1]-a[1]),e=A*Math.sin((s-s0)/Q*6.28319)*smooth(Math.min(s-s0,s1-s)/24);return [p[0]-(b[1]-a[1])/q*e,p[1]+(b[0]-a[0])/q*e];});}
  // 큰길과 나란히 떠나고 나란히 돌아온다
  const m0=l.length;l=l.map((p,i)=>{const s=i*STEP,e=(m0-1-i)*STEP,f=s<24?smooth(s/24):e<24?smooth(e/24):1,q=s<24?at(W.a+s):at(W.b-e);return f<1?[mix(q.x,p[0],f),mix(q.z,p[1],f)]:p;});l=even(l);
  const m=l.length,len=(m-1)*STEP,gap=(W.b-W.a)-len,w=l.map(([x,z],i)=>{const s=i*STEP;return {x,z,s,half:W.half+2.2*(1-smooth(Math.min(s,len-s)/30))};});
  // 진행 거리: 두 끝에서는 달린 만큼, 가운데에서 모자란 만큼을 나누어 채운다
  for(const p of w)p.d=W.a+p.s+gap*smooth((p.s-26)/(len-52));
  for(const p of w){const q=nearest0(p.x,p.z);p.near=1-smooth((q.dist-q.half-p.half-1)/16);p.h=p.near>0?mix(wild(p.x,p.z),at(q.d).h,p.near):wild(p.x,p.z);p.fix=p.near>.98;}
  const calm=(k)=>{for(;k--;){const h=w.map(p=>p.h);for(let i=1;i<m-1;i++)if(!w[i].fix)w[i].h=(h[i-1]+2*h[i]+h[i+1])/4;}};calm(260);
  // 너무 가파른 곳은 앞뒤로 나누어 오른다
  for(let t=0;t<40;t++){const up=w.map(p=>p.h),dn=[...up],e=W.grade*STEP;for(let i=1;i<m;i++)if(!w[i].fix){up[i]=Math.min(up[i],up[i-1]+e);dn[i]=Math.max(dn[i],dn[i-1]-e);}for(let i=m-2;i>=0;i--)if(!w[i].fix){up[i]=Math.min(up[i],up[i+1]+e);dn[i]=Math.max(dn[i],dn[i+1]-e);}w.forEach((p,i)=>{if(!p.fix)p.h=(up[i]+dn[i])/2;});calm(5);}
  const g=i=>w[clamp(i,0,m-1)];w.forEach((p,i)=>{const a=g(i-1),b=g(i+1),q=Math.hypot(b.x-a.x,b.z-a.z);p.tx=(b.x-a.x)/q;p.tz=(b.z-a.z)/q;p.slope=(b.h-a.h)/(b.s-a.s);p.surface=p.near>.55?'road':W.surface;});
  w.forEach((p,i)=>{const u=g(i-3),v=g(i+3);p.curve=-Math.atan2(u.tz*v.tx-u.tx*v.tz,u.tx*v.tx+u.tz*v.tz)/(v.s-u.s);});
  // 두 길의 담장이 갈라서는 곳. side는 큰길에서 보아 갈림길이 놓인 쪽(+ 오른쪽)
  const split=w.find(p=>{const q=nearest0(p.x,p.z);return q.dist>q.half+p.half+LIM*.6;}),s0=nearest0(split.x,split.z),side=Math.sign(s0.offset),mouth=s0.d;
  const no=ways.length,find=d=>{let lo=0,hi=m-1;while(hi-lo>1){const c=(lo+hi)>>1;if(w[c].d<=d)lo=c;else hi=c;}return lo;},get=(i,t)=>{const a=w[i],b=w[i+1],k=q=>mix(a[q],b[q],t),tx=k('tx'),tz=k('tz'),e=Math.hypot(tx,tz);return {way:no,s:k('s'),x:k('x'),z:k('z'),h:k('h'),d:k('d'),tx:tx/e,tz:tz/e,half:k('half'),slope:k('slope'),curve:k('curve'),surface:(t<.5?a:b).surface,name:W.name,tunnel:false,bridge:false};};
  ways.push({...W,no,side,mouth,out:Math.sign(nearest0(w[m-16].x,w[m-16].z).offset),path:w,len,base,n:m,at:d=>{const i=find(d);return get(i,clamp((d-w[i].d)/(w[i+1].d-w[i].d),0,1));},along:s=>{const f=clamp(s/STEP,0,m-1.0001);return get(Math.floor(f),f%1);}});base+=m;}
 // 좁은 길에 놓인 것: 세운 차, 화분, 바위. 부딪히면 거의 멈춘다
 const SIZE={car:[.95,1.25],planter:[.62,.6],rock:[.85,0],stump:[.6,0]};
 for(const W of ways)if(W)W.things=(W.blocks||[]).map(([s,o,kind])=>{const p=W.along(s);return {s,o,kind,x:p.x-p.tz*o,z:p.z+p.tx*o,tx:p.tx,tz:p.tz,h:p.h,r:SIZE[kind][0],half:SIZE[kind][1]};});
 const over=q=>Math.abs(q.offset)-q.half-LIM,part=(W,x,z,i0,i1)=>{let b=0,bd=1e18;for(let i=Math.max(0,i0);i<=Math.min(W.n-1,i1);i++){const p=W.path[i],q=(p.x-x)**2+(p.z-z)**2;if(q<bd){bd=q;b=i;}}return settle(x,z,b,W.path,W.no,W.base);};
 const wayOf=i=>{for(let w=ways.length-1;w>0;w--)if(i>=ways[w].base)return w;return 0;},END=46;
 /* hint가 있으면 달리던 길을 그대로 따라가고, 그 길을 벗어나 다른 길 안으로 들어섰을 때만 길을 바꾼다 */
 function nearest(x,z,hint){
  if(hint===undefined){let q=nearest0(x,z);for(const W of ways)if(W&&x>W.x0&&x<W.x1&&z>W.z0&&z<W.z1){const e=part(W,x,z,0,W.n-1);if(e.dist-e.half<q.dist-q.half-.01)q=e;}return q;}
  const w=wayOf(hint);if(!w){const q=nearest0(x,z,hint);for(const W of ways)if(W&&q.d>W.a-4&&q.d<W.b+4){const s=q.d-W.a<90,e=W.b-q.d<90;if((s||e)&&over(q)>0){const r=s?part(W,x,z,2,END):part(W,x,z,W.n-END,W.n-3);if(over(r)<over(q)-.02)return r;}}return q;}
  const W=ways[w],i=hint-W.base,q=part(W,x,z,i-14,i+14),s=(q.i-W.base)*STEP,near=s<END*2||s>W.len-END*2;if(near){const r=nearest0(x,z,Math.round(mix(0,1,0)+(s<END*2?W.a+s:W.b-(W.len-s))/STEP));if(q.d<=W.a+1||q.d>=W.b-3||over(q)>0&&over(r)<over(q)-.02)return r;}return q;}
 for(const W of ways)if(W){const X=W.path.map(p=>p.x),Z=W.path.map(p=>p.z),e=150;Object.assign(W,{x0:Math.min(...X)-e,x1:Math.max(...X)+e,z0:Math.min(...Z)-e,z1:Math.max(...Z)+e});}
 /* 갈림길이 큰길 가장자리를 여는 자리. room[d/2][옆]: 그 자리의 연석에서 갈림길 포장까지의 틈(m). 0보다 작으면 길이 이어져 있다 */
 const room=new Map();for(const W of ways)if(W)for(let d=W.a+8;d<=W.b;d+=2)for(const s of [-1,1]){if(d-W.a>260&&W.b-d>260||s!==W.side&&d-W.a<200||s!==W.out&&W.b-d<200)continue;const p=at(d),o0=p.half+MARGIN;let r=99;for(let o=-1;o<14;o+=.25){const x=p.x-p.tz*s*(o0+o),z=p.z+p.tx*s*(o0+o),q=part(W,x,z,0,W.n-1);if(q.dist<q.half+MARGIN-.05&&Math.abs(q.offset)<q.half+MARGIN){r=o;break;}}if(r<99)room.set(d*2+(s>0?1:0),r);}
 const gap=(d,s)=>room.get(Math.round(d/2)*4+(s>0?1:0))??99;
 /* 땅 높이: 40m 격자를 잇고, 길 둘레는 길 높이로 부드럽게 맞춘다. 물과 굴 위의 산은 그대로 둔다 */
 const liftAt=d=>{const t=D.tunnels.find(([a,b])=>d>=a&&d<=b);return KIT.lift&&t?KIT.lift(t[2]):6.6;};
 const height1=(x,z,q)=>{
  const h=wild(x,z),p=at(q);if(p.bridge){const B=BR.find(([a,b])=>q.d>=a-1&&q.d<=b+1)||BR[0],s=Math.min(q.d-B[0],B[1]-q.d);if(s>14||q.dist>p.half+30)return Math.min(h,Math.max(h,0));}
  const e=q.dist-p.half-MARGIN-walkAt(q.d,q.offset);
  // 지하차도: 땅은 그대로 두고 길만 내려간다
  if(p.tunnel&&D.bridges)return Math.max(h,p.h+liftAt(q.d));
  if(cut(q.d))return q.dist<p.half+MARGIN+.3?p.h-.02:Math.max(h,p.h+.2);
  if(p.tunnel){const s=Math.min(...D.tunnels.map(([a,b])=>q.d>=a&&q.d<=b?Math.min(q.d-a,b-q.d):1e9)),up=p.h+10.5+6*smooth(s/40);return mix(Math.max(h,up),h,smooth((q.dist-30)/50));}
  // 강가를 달리는 길의 오른쪽은 둔치로 낮게 떨어져, 난간 너머로 물이 보인다
  if(AIR&&q.offset>0&&q.d>4150&&q.d<9130&&!p.bridge){const k=smooth((q.d-4150)/110)*smooth((9130-q.d)/90),low=mix(h,Math.min(h,WATER+2.9),k),S=mix(SKIRT,20,k);return e<S?mix(p.h-.02,low,smooth(e/S)):low;}
  return e<SKIRT?mix(p.h-.02,h,smooth(e/SKIRT)):h;
 };
 // 두 길이 가까우면 두 길의 높이를 가까운 만큼 섞는다
 function height(x,z,q=nearest(x,z)){const W=q.way?ways[q.way]:ways.find(W=>W&&x>W.x0+80&&x<W.x1-80&&z>W.z0+80&&z<W.z1-80);if(!W)return height1(x,z,q);
  const A=q.way?nearest0(x,z):q,E=q.way?q:part(W,x,z,0,W.n-1),f=q=>{const e=q.dist-at(q).half-MARGIN-(q.way?W.walk+.6:walkAt(q.d)),r=q.way?24:SKIRT;return [1-smooth(e/r),Math.max(0,e)];},[a,ea]=f(A),[b,eb]=f(E);if(b<=0||at(A).tunnel)return height1(x,z,A);
  const u=a/(ea+.5)**2,v=b/(eb+.5)**2,k=Math.max(a,b);return mix(wild(x,z),(at(A).h*u+at(E).h*v)/(u+v)-.02,k);}
 const floor=(x,z)=>{const q=nearest(x,z),p=at(q);return q.dist<p.half+MARGIN+2?p.h:height(x,z,q);};
 const start=40,finish=length-KIT.tail;
 /* 큰길에 놓인 것(요금소의 섬). 앞머리의 노란 통부터 섬 끝까지를 작은 둥근 덩이로 나누어 둔다 */
 const gate=KIT.toll||null,things=[];if(gate)for(const o of gate.islands)for(let s=-gate.long/2;s<=gate.long/2;s+=1.5){const p=at(gate.d+s);things.push({s,o,kind:s<-gate.long/2+2?'planter':'rock',x:p.x-p.tz*o,z:p.z+p.tx*o,tx:p.tx,tz:p.tz,h:p.h,r:.72,half:0});}
 return {id:KITS[id]?id:'namsan',index:0,name:KIT.name,goal:KIT.goal,cheer:KIT.cheer,walkAt,fast:d=>APART.has(typeAt(d)),apart,cut,bridges:BR,typeAt,margin:MARGIN,walk:WALK,water:WATER,laps:1,lap:length,path,track:path,length,start,show:start+30,finish,buildings:[],pace:KIT.pace(),spots:KIT.spots,map:D,at,surfaceAt,nearest,height,wild,kindAt,floor,ford:-99,roadHeight:q=>at(q).h,ways,gap,lake:id==='han'?LAKE:null,main:nearest0,forks:ways.slice(1),gate,things,wind:KIT.wind||null,flows:KIT.flows||null,flow:null};
}
// race.js의 HOLD 여덟 값마다 혼자 달린 완주 시간(초). 길이나 차의 힘을 바꾸면 tools/pace.cjs로 다시 잰다
const PACE=[183.2,165.4,152.7,142.4,131.7,122.7,113.4,105.9];
const AIR_PACE=[428.8,392.7,365.9,343.3,318.4,297.1,274.8,256.1];
const HAN_PACE=[587,529,488,455,420,391,361,336];
return {makeCourse,SPOTS,AIR_SPOTS,HAN_SPOTS,WAYS,STEP,MARGIN,WALK,clamp,mix,smooth,DEFS:[{id:'namsan',name:'남산까지 달려',laps:1},{id:'air',name:'공항까지 달려',laps:1},{id:'han',name:'한강을 달려',laps:1}]};
});
