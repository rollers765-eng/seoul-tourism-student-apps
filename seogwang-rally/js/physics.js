/* 차의 움직임과 AI 운전. 플레이어와 AI가 같은 물리를 쓴다. */
(function(root,make){const M=make(typeof module==='object'?require('./course.js'):root.RallyCourse);if(typeof module==='object')module.exports=M;else root.RallyPhysics=M;})(typeof globalThis==='object'?globalThis:this,function(C){
'use strict';
const {clamp,mix}=C,G=15;
// 모두 지어낸 차. body는 carmodel.js의 TYPES 이름. 앞의 일곱 대는 서광 랠리, 뒤의 세 대는 3번 게임 STR에서 왔다. wheel 휠 모양, flare 바퀴 둘레 색, engine 엔진 소리(audio.js)
const CARS=[
 {id:'baram',name:'서광 바람',dept:'관광서비스과',kind:'랠리 해치백',body:'hatch',color:'#1f5fd0',second:'#f4f1e6',accent:'#ffb52e',no:7,top:49.4,accel:10.6,grip:1.03,rough:.96,note:'어디서든 고르게 잘 달린다.'},
 {id:'kongdu',engine:'four',wheel:'steel',flare:'#5c3620',name:'콩두 라떼',dept:'카페경영과',kind:'커피 밴',body:'van',color:'#7a4a2c',second:'#f7e6c8',accent:'#ff8a4c',no:12,top:47.5,accel:10.8,grip:1.02,rough:1.06,round:1,note:'지붕에 커피잔을 이고도 흙길에서 힘을 잃지 않는다.'},
 {id:'bulmat',engine:'v8',wheel:'sport',flare:'#a81b14',name:'불맛 GT',dept:'외식조리과',kind:'머슬카',body:'muscle',color:'#c4241c',second:'#fff4df',accent:'#ffd23d',no:21,top:51.3,accel:10.4,grip:1.0,rough:.93,round:1,rim:'#ffd23d',note:'긴 코에 불꽃을 두르고 곧은 길에서 가장 빠르다.'},
 {id:'byeot',engine:'mini',wheel:'steel',flare:'#fff7f4',name:'벚꽃 스프린트',dept:'관광서비스과',kind:'클래식 소형차',body:'mini',color:'#f08bb0',second:'#fff7f4',accent:'#ffd1e0',no:3,top:48,accel:11.3,grip:1.05,rough:.95,round:1,top2:'#fff7f4',note:'작고 가벼워 출발과 급커브가 날쌔다.'},
 {id:'bam',engine:'six',wheel:'sport',flare:'#1b1f3b',name:'한밤의 자습',dept:'도서부',kind:'스포츠 세단',body:'sedan',color:'#2a2f52',second:'#c9d3f5',accent:'#62e0d2',no:88,top:50.8,accel:10.5,grip:1.02,rough:.94,rim:'#8fa2d8',note:'낮게 깔려 속도가 붙으면 묵직하다.'},
 {id:'ttang',engine:'mini',wheel:'lock',name:'땡종 터보',dept:'방송부',kind:'파이프 버기',body:'buggy',color:'#f2b51d',second:'#26262b',accent:'#e5402f',no:16,top:49.9,accel:10.9,grip:.98,rough:1.0,rim:'#ff7a66',note:'종과 확성기를 달았다. 잘 미끄러져 부스트가 빨리 찬다.'},
 {id:'sikpan',engine:'diesel',wheel:'steel',name:'은빛 식판',dept:'급식부',kind:'급식 트럭',body:'truck',color:'#c3ccd2',second:'#2c4a63',accent:'#ff6b35',no:1,top:48.9,accel:10.8,grip:1.01,rough:1.02,note:'배식 창을 단 트럭. 급식실 가는 길을 가장 잘 안다.'},
 {id:'cream',engine:'diesel',wheel:'lock',flare:'#5b6f4a',name:'리지 오프로더',dept:'STR 레이싱팀',kind:'정통 오프로더',body:'offroad',color:'#e9d9b2',second:'#5b6f4a',accent:'#c43b2e',no:62,top:47.2,accel:11.2,grip:1.0,rough:1.07,top2:'#fffaf0',rim:'#d9d3c2',note:'각진 몸에 짐을 싣고 비·흙길을 가리지 않는다.'},
 {id:'berry',engine:'ev',wheel:'aero',name:'프리즘 픽업',dept:'STR 레이싱팀',kind:'각진 전기 트럭',body:'wedge',color:'#c9d0d5',second:'#aeb8bf',accent:'#3a4046',no:99,top:50.9,accel:10.8,grip:.99,rough:.96,metal:1,rim:'#6d757c',note:'종이를 접은 듯한 쇠붙이 트럭. 힘이 세고 무겁다.'},
 {id:'village01',engine:'diesel',wheel:'steel',flare:'#2d6a41',name:'관악03 마을버스',dept:'STR 레이싱팀',kind:'마을버스',body:'bus',color:'#3f8f58',second:'#f4f7ee',accent:'#9ed989',no:30,top:47.6,accel:11.0,grip:1.01,rough:1.0,sign:'관악03',note:'언덕길을 매일 오르내린 실력. 크고 묵직하다.'}];
const GRIP={road:19,brick:17.8,cement:18.4,dirt:14.2,grass:11};
const OUT=.7,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function place(car,course,d,offset){
 const p=course.at(d);Object.assign(car,{x:p.x-p.tz*offset,z:p.z+p.tx*offset,y:p.h,yaw:Math.atan2(p.tx,p.tz),vx:0,vy:0,vz:0,yawRate:0,steer:0,slip:0,d,offset,air:0,hit:0,stuck:0,speed:0,along:0,skid:0,deep:0,out:0,wall:0,surface:p.surface});
 car.i=Math.round(d/C.STEP);car.i=course.nearest(car.x,car.z,car.i).i;return fresh(car);
}
const makeCar=(spec,course,d,offset)=>place({spec,boost:.35,boosting:false,spin:0,pitch:0,roll:0,push:1,hold:1,gear:1,rpm:.2,drift:0,swing:0,braking:false,landed:0},course,d,offset);
const reset=(car,course)=>place(car,course,Math.max(4,car.d),clamp(car.offset,-3,3));
// kg, CG (m), front share, wheelbase/track (m), axle k/c (kN), roll, steering, brake, grip, boost
const TUNE={
 baram:    [1120,.49,.56,2.48,1.50,36,30,3.9,3.3,16,31,238,22,.62,1,1.02,6,.34],
 kongdu:   [1420,.67,.57,2.26,1.50,42,36,4.8,4.2,24,30,219,27,.64,.99,1.04,6.2,.32],
 bulmat:   [1510,.46,.54,2.66,1.50,48,42,5.3,4.8,21,29,214,29,.61,1.03,.99,6.7,.38],
 byeot:    [880,.47,.59,2.08,1.50,30,23,3.3,2.6,13,33,264,17,.65,1,1.01,5.6,.35],
 bam:      [1320,.44,.52,2.66,1.50,44,41,4.7,4.5,19,30,230,26,.60,1.01,1.02,6.4,.36],
 ttang:    [820,.54,.46,2.42,1.72,21,25,2.5,2.9,11,34,275,15,.56,1.03,.97,5.8,.31],
 sikpan:   [1850,.72,.54,2.66,1.50,55,51,6.2,5.9,30,29,203,35,.63,.98,1.04,6.4,.34],
 cream:    [1650,.68,.52,2.48,1.58,42,41,5.1,5,24,31,218,31,.61,1,1.02,6,.32],
 berry:    [1960,.48,.50,2.84,1.50,61,60,6.8,6.6,28,28,211,39,.59,1.02,.99,6.6,.38],
 village01:[2380,.78,.55,2.92,1.50,74,68,8.5,7.8,41,29,198,45,.65,.98,1.05,6.5,.33]
};
const PROFILE={};
for(const [id,row] of Object.entries(TUNE)){
 const [m,h,f,L,w,kf,kr,df,dr,arb,deg,rate,br,bias,F,R,kick,burn]=row;
 PROFILE[id]={m,h,f,L,w,kf,kr,df,dr,arb,deg,rate,br,bias,F,R,kick,burn,
  I:m*(L*L+w*w)*.19};
}
const specOf=c=>PROFILE[c.spec.id]||PROFILE.baram;
function fresh(c){
 Object.assign(c,{ax:0,ay:0,dip:0,bank:0,dipV:0,bankV:0,stroke:0,
  strokeV:0,rest:0,recover:0,impact:0,landed:0,alphaF:0,alphaR:0,load:0,
  pitch:0,roll:0,wallMat:'',wetDepth:0,material:'road',rub:0,wall:0,
  skid:0,swing:0,drift:0,steer:0,delta:0,spin:0,boosting:false,braking:false});
 return c;
}
// Effective friction, drag per second, amplitude (mm), Hz at 20 m/s.
const ROAD={
 road:[1.26,.008,1.5,2],brick:[1.18,.0105,4,6],cement:[1.23,.009,2.5,3],
 dirt:[.95,.017,9,4],grass:[.73,.12,7,3],cloud:[.98,.0135,3,1.4],
 scoria:[.96,.0205,11,5],sand:[.84,.0345,5,2.3],snow:[.76,.0225,4,1.8],
 runway:[1.30,.0085,2,2.5],snack:[1.14,.012,3,3],jelly:[1.01,.0215,8,2.7],
 ice:[.65,.009,1,1.6],water:[.86,.11,3,3],cola:[.80,.16,4,2.2]
};
function mat(way,p){
 const n=p.name;
 if(way.id==='store'){
  if(n==='아이스크림 냉동고')return 'ice';
  if(n==='젤리 고개')return 'jelly';
  if(n==='과자 진열대')return 'snack';
 }
 if(way.id==='skyport'&&n==='활주로')return 'runway';
 if(p.surface==='dirt'){
  if(way.scoria)return way.skins?.[n]||'scoria';
  if(way.cloud)return 'cloud';
 }
 return p.surface;
}
function weather(c,way,p){
 const off=Math.abs(c.offset)>p.half+(way.id==="jeju"?-.34:.6);
 c.surface=off?'grass':p.surface;
 const dry=off?'grass':mat(way,p);
 const u=c.air>0||way.ford==null?0:clamp((way.ford-c.y)/.38,0,1);
 const wet=way.id==='store'?'cola':'water';
 c.wetDepth=u;c.material=u>0?wet:dry;
 const b=ROAD[dry],a=ROAD[wet];
 c.mu=mix(b[0],Math.min(b[0],a[0]),u);
 c.drag=mix(b[1],Math.max(b[1],a[1]),u);
 const wind=way.id==='jeju'&&/해안|해변|출발선/.test(p.name)?.42:
  way.id==='skyport'&&/활주로|하늘 대교/.test(p.name)?.31:0;
 c.wind=wind*Math.sin(c.d*.019)*Math.min(1,Math.hypot(c.vx,c.vz)/20)*1120/specOf(c).m;
}
function spring(c,t,dt){
 const af=c.air>0?0:c.ax,ar=c.air>0?0:c.ay;
 const shift=t.m*t.h*af/t.L;
 const target=clamp(shift*(1/t.kf+1/t.kr)/1000/t.L,-.088,.075);
 const stiffness=(t.kf+t.kr)*t.w*t.w*.25+t.arb;
 const lean=clamp(-ar*t.m*t.h/(1000*stiffness),-.12,.12);
 const k=1000*(t.kf+t.kr)/t.m,b=1000*(t.df+t.dr)/t.m;
 c.dipV+=((target-c.dip)*k-c.dipV*b)*dt;
 c.bankV+=((lean-c.bank)*k-c.bankV*b)*dt;
 c.dip+=c.dipV*dt;c.bank+=c.bankV*dt;
 c.strokeV+=(-k*c.stroke-b*c.strokeV)*dt;
 c.stroke=clamp(c.stroke+c.strokeV*dt,-.07,.145);
 if(c.stroke>=.145)c.strokeV=Math.min(0,c.strokeV);
 c.roll=c.bank;
}
function vertical(c,p,dt){
 const groundV=p.slope*c.along,fall=c.vy-G*dt;
 const y=c.y+(fall+c.vy)*dt*.5;
 c.landed=c.impact=0;c.recover=Math.max(0,c.recover-dt);
 if(y>p.h+.004&&(c.air>0||fall>groundV)){
  c.y=y;c.vy=fall;c.air+=dt;
  c.pitch=mix(c.pitch,clamp(Math.atan2(fall,Math.max(8,Math.abs(c.speed)))*.55,-.22,.22),dt*4);
 }else{
  if(c.air>.045){
   c.impact=clamp(groundV-fall,0,16);
   if(c.air>.2)c.landed=c.air;
   c.strokeV+=Math.min(2.8,c.impact*.43);
   c.recover=Math.min(.19,c.impact*.016);
  }
  c.y=p.h;c.vy=groundV;c.air=0;
  const grade=Math.atan(p.slope)*(Math.sin(c.yaw)*p.tx+Math.cos(c.yaw)*p.tz);
  c.pitch=mix(c.pitch,grade+c.dip,Math.min(1,dt*13));
 }
 spring(c,specOf(c),dt);
}
// Restitution, tangential impulse limit, speed kept away per m/s of impact.
// 벽을 타고 도는 것이 길로 도는 것보다 빠르지 않게 한다
const WALL={concrete:[.18,.27,.006],rail:[.26,.16,.002],stone:[.13,.32,.004],
 wood:[.12,.28,.0025],fence:[.10,.21,.0025],frame:[.16,.23,.0025],curb:[.04,.12,0]};
function barrier(w,p){
 switch(w.id){
 case 'school':return /운동장|체육관/.test(p.name)?'fence':'concrete';
 case 'alley':return /시장/.test(p.name)?'wood':'concrete';
 case 'grand':return /대교/.test(p.name)?'rail':/터널/.test(p.name)?'concrete':'frame';
 case 'meadow':return /다리/.test(p.name)?'rail':'wood';
 case 'skyport':return /대교|지하차도/.test(p.name)?'rail':'frame';
 case 'store':return /다리|터널/.test(p.name)?'frame':'fence';
 case 'jeju':return /돌담|현무암|바위/.test(p.name)?'stone':/삼나무/.test(p.name)?'wood':'fence';
 default:return 'fence';
 }
}
function sync(c,w){
 const q=w.nearest(c.x,c.z,c.i);c.i=q.i;c.d=q.d;c.offset=q.offset;
 return w.at(c.d);
}
function velocity(c,p){
 const s=Math.sin(c.yaw),k=Math.cos(c.yaw);
 c.speed=c.vx*s+c.vz*k;c.along=c.vx*p.tx+c.vz*p.tz;
 c.slip=Math.hypot(c.vx,c.vz)>3?Math.atan2(-c.vx*k+c.vz*s,Math.abs(c.speed)):0;
}
function bounds(c,w,dt,emit){
 let p=sync(c,w);
 const lim=p.half+w.margin-1.1,s=Math.sign(c.offset),over=Math.abs(c.offset)-lim;
 if(over>0){
  const nx=-p.tz*s,nz=p.tx*s;
  c.x-=nx*over;c.z-=nz*over;c.offset=s*lim;
  const vn=c.vx*nx+c.vz*nz,vt=c.vx*p.tx+c.vz*p.tz;
  if(vn>0){
   const id=barrier(w,p),[e,u,lose]=WALL[id],t=specOf(c);
   const J=(1+(vn<1?0:e))*vn;
   const loss=clamp(vt,-u*J,u*J)+vt*Math.min(.35,vn*lose);
   c.vx-=J*nx+loss*p.tx;c.vz-=J*nz+loss*p.tz;
   c.wallMat=id;c.hit=Math.max(c.hit,vn);c.rub=Math.abs(loss);
   const arm=clamp((Math.cos(c.yaw)*nx-Math.sin(c.yaw)*nz)*t.L*.25,-.6,.6);
   c.yawRate=clamp(c.yawRate-J*arm*t.m/t.I,-2.5,2.5);
   if(vn>2&&(c.skid||c.out>0||vn>10&&Math.abs(vt)>vn*.35)){c.skid=c.out=c.deep=0;c.wall=.8}
   if(emit)emit(c,'wall',vn,c.x+nx*1.05,c.y+.28,c.z+nz*1.05,nx,nz,vt,id);
  }
 }
 if(dt&&c.wall>0){
  c.wall=Math.max(0,c.wall-dt);
  const gap=wrap(Math.atan2(p.tx,p.tz)-c.yaw);
  c.yaw+=clamp(gap*5,-3.2,3.2)*(gap*s>0?1:1-Math.abs(c.steer))*dt;
 }
 const end=clamp(c.d,4,w.length-6);
 if(end!==c.d){
  const side=Math.sign(c.d-end),v=(c.vx*p.tx+c.vz*p.tz)*side;
  if(v>0){c.vx-=p.tx*v*side*1.2;c.vz-=p.tz*v*side*1.2}
  c.x-=p.tx*(c.d-end);c.z-=p.tz*(c.d-end);c.d=end;p=w.at(end);
 }
 velocity(c,p);return p;
}
// Two circles per vehicle. Resolve the deepest overlap twice, rebound only on the first pass.
function collide(cars,way,emit){
 for(let pass=0;pass<2;pass++)for(let i=0;i<cars.length;i++)
 for(let j=i+1;j<cars.length;j++){
  const a=cars[i],b=cars[j];
  if(Math.abs(a.x-b.x)+Math.abs(a.z-b.z)>9||Math.abs(a.y-b.y)>1.55)continue;
  const A=specOf(a),B=specOf(b),ia=1/A.m,ib=1/B.m;
  const sa=Math.sin(a.yaw),ca=Math.cos(a.yaw),sb=Math.sin(b.yaw),cb=Math.cos(b.yaw);
  let best=4,X=0,Z=0,U=0,V=0;
  for(let k=0;k<4;k++){
   const u=k&1?1.05:-1.05,v=k&2?1.05:-1.05;
   const x=b.x+sb*v-a.x-sa*u,z=b.z+cb*v-a.z-ca*u,d=x*x+z*z;
   if(d<best){best=d;X=x;Z=z;U=u;V=v}
  }
  if(best>=4)continue;
  const d=Math.sqrt(best),nx=d>1e-6?X/d:ca,nz=d>1e-6?Z/d:-sa;
  const sep=Math.min(.55,Math.max(0,2-d-.003)*.78)/(ia+ib);
  a.x-=nx*sep*ia;a.z-=nz*sep*ia;b.x+=nx*sep*ib;b.z+=nz*sep*ib;
  const x=(a.x+sa*U+b.x+sb*V)*.5,z=(a.z+ca*U+b.z+cb*V)*.5;
  const ax=x-a.x,az=z-a.z,bx=x-b.x,bz=z-b.z;
  function impulse(dx,dz,e,bound){
   const ra=az*dx-ax*dz,rb=bz*dx-bx*dz;
   const speed=(a.vx-b.vx)*dx+(a.vz-b.vz)*dz+a.yawRate*ra-b.yawRate*rb;
   if(bound===Infinity&&speed<=0)return 0;
   const J=clamp((1+e)*speed/(ia+ib+ra*ra/A.I+rb*rb/B.I),-bound,bound);
   a.vx-=J*dx*ia;a.vz-=J*dz*ia;b.vx+=J*dx*ib;b.vz+=J*dz*ib;
   a.yawRate-=ra*J/A.I;b.yawRate+=rb*J/B.I;
   return J;
  }
  const J=impulse(nx,nz,pass?0:.16,Infinity);
  if(J>0){
   const T=impulse(-nz,nx,0,.21*J);
   a.hit=Math.max(a.hit,J*ia);b.hit=Math.max(b.hit,J*ib);
   if(emit&&!pass)emit(a,'pair',J*(ia+ib),x,(a.y+b.y)*.5+.45,z,nx,nz,T*(ia+ib),'paint',b);
  }
  for(const c of [a,b]){
   c.yawRate=clamp(c.yawRate,-2.5,2.5);
   capSpeed(c);
   if(way)bounds(c,way,0,emit);
  }
 }
}
function capSpeed(c){
 const r=100/Math.max(100,Math.hypot(c.vx,c.vz));c.vx*=r;c.vz*=r;
}
function curbStroke(c,w,p,oldOffset,emit){
 if(w.id!=='alley'||c.air>0)return;
 const [e,u]=WALL.curb,edge=p.half-.12;
 const vn=Math.abs(c.offset-oldOffset)*120;
 for(const side of [-1,1]){
  const a=Math.abs(oldOffset+side*specOf(c).w*.5);
  const b=Math.abs(c.offset+side*specOf(c).w*.5);
  if(a>=edge||b<edge||vn<.35)continue;
  const j=Math.min(.65,(1+e)*vn*.12);
  c.strokeV=Math.min(2.8,c.strokeV+j);
  const sign=Math.sign(c.offset);
  if(emit)emit(c,'wall',j*6,c.x-p.tz*side*.75,c.y+.12,c.z+p.tx*side*.75,
   -p.tz*sign,p.tx*sign,c.along*u,'curb');
 }
}

function step(c,input,w,dt,emit){
 if(dt>1/120+1e-10){
  const n=Math.ceil(dt*120-1e-9);
  for(let i=0;i<n;i++)step(c,input,w,dt/n,emit);
  return;
 }
 const S=c.spec,t=specOf(c),p=w.at(c.d),s=Math.sin(c.yaw),k=Math.cos(c.yaw);
 const vf=c.vx*s+c.vz*k,v=Math.hypot(c.vx,c.vz),side=-c.vx*k+c.vz*s;
 const ground=c.air<=.09,u=input.steer||0,gas=input.throttle||0,br=input.brake||0;
 c.hit=c.rub=0;weather(c,w,p);
 const rate=t.rate/t.deg*(u*c.steer<=0?1.85:1);
 c.steer+=clamp(u-c.steer,-rate*dt,rate*dt);
 c.delta=-c.steer*t.deg*Math.PI/180;
 c.braking=!!br&&vf>1;
 c.boosting=!!(ground&&gas&&input.boost&&v>4&&c.boost>.01);
 if(c.boosting)c.boost=Math.max(0,c.boost-t.burn*dt);
 if(ground){
  if(c.skid&&(!input.hand||vf<6)){c.skid=0;c.out=OUT}
  if(c.skid&&c.steer*c.skid<-.55){c.skid*=-1;c.deep=-c.deep;c.swing=.6}
  if(!c.skid&&input.hand&&vf>8&&Math.abs(c.steer)>.3&&!c.wall){
   c.skid=Math.sign(c.steer);c.deep=clamp(-c.slip*c.skid*1.6,-1,1);c.out=0;
  }
  c.deep=c.skid?Math.min(1,c.deep+dt/(c.deep<0?.105:.43)):0;
  c.out=Math.max(0,c.out-dt);c.swing=Math.max(0,c.swing-dt);
  const drift=Math.abs(c.deep),blend=drift*drift*(3-2*drift);
  const loose=c.surface==='grass'||c.surface==='dirt';
  const off=c.surface==='grass',top=S.top*c.hold*(off?.72:1)*(c.boosting?1.2:1);
  const power=S.accel*c.push*(loose?.93*S.rough:1);
  let request=gas*(vf<-1?14:power*(1-Math.min(1.3,(Math.max(0,vf)/top)**2))+(c.boosting?t.kick:0));
  if(br)request-=br*(vf>1?t.br*1000/t.m:7*Math.max(0,1+vf/11));
  if(!gas&&!br)request-=clamp(vf*3,-1.8,1.8);
  if(input.hand)request-=c.skid?3.6:clamp(vf*3,-5.2,5.2);
  if(c.assist&&!input.hand&&!c.boosting&&vf>12&&gas&&!br){
   const bend=w.at(c.d+9+vf*.56);
   const safe=Math.sqrt(G*c.mu*.76/Math.max(.002,Math.abs(bend.curve)));
   request-=c.assist*clamp((vf-safe)*2,0,16);
  }
  const nf=clamp(t.f-t.h*c.ax/(G*t.L),.24,.78);
  const lr=clamp(c.ay*t.h/(G*t.w),-.42,.42);
  const bump=ROAD[c.material],ripple=bump[2]*.001*Math.sin(c.d*bump[3]*Math.PI/10);
  const cap=G*(1+.35*blend)*c.mu*S.grip*c.hold*(loose?S.rough:1)*
    (1-.22*lr*lr)*(1-.65*c.recover)*(1-Math.abs(ripple)*Math.min(1,v/20));
  const cf=cap*nf*t.F,cr=cap*(1-nf)*t.R*(1-.11*blend);
  const split=request<0?t.bias:.46;
  const reserve=1-.36*Math.abs(c.steer)*clamp(v/12,0,1);
  const xf=clamp(request*split,-cf*reserve,cf*reserve),xr=clamp(request*(1-split),-cr*reserve,cr*reserve);
  const yf=Math.sqrt(Math.max(0,cf*cf-xf*xf)),yr=Math.sqrt(Math.max(0,cr*cr-xr*xr));
  const den=Math.max(4,Math.abs(vf));
  c.alphaF=Math.atan2(side-c.yawRate*t.L*(1-t.f),den)+c.delta;
  c.alphaR=Math.atan2(side+c.yawRate*t.L*t.f,den);
  const gain=clamp(1+.8*(t.F-t.R)-.07*(nf-t.f),.9,1.1);
  // 길 밖으로 밀려날 때만 바퀴가 조금 더 붙는다(플레이어 도움). 드리프트 중에는 없다
  const wide=c.assist&&!input.hand?c.assist*clamp((Math.abs(c.offset)/p.half-.55)/.35,0,1)*clamp((c.vz*p.tx-c.vx*p.tz)*Math.sign(c.offset)*.3,0,1):0;
  const budget=(yf+yr)*(1+.5*wide);
  const steerCap=Math.min(Math.abs(vf)*t.deg*Math.PI/(180*t.L),budget/Math.max(5,v));
  let turn=-c.steer*Math.sign(vf||1)*steerCap*gain*(1+.04*blend);
  const edge=Math.abs(c.offset)/p.half;
  if(c.assist&&!input.hand&&vf>8&&edge>.67){
   const toward=(c.vz*p.tx-c.vx*p.tz)*Math.sign(c.offset);
   turn+=Math.sign(c.offset)*c.assist*clamp((edge-.67)*2,0,.6)*clamp(toward*.32,0,1);
  }
  const road=wrap(Math.atan2(p.tx,p.tz)-c.yaw);
  // 핸들을 몇 초 넘게 아예 안 잡으면 길 안내가 옅어진다. 다시 누르면 바로 돌아온다
  c.rest=Math.abs(u)>.05?0:c.rest+dt;
  const guide=c.assist?c.assist*(1-.6*clamp((c.rest-2.5)/1.5,0,1)):0;
  if(c.assist&&!input.hand&&!off&&vf>8&&Math.abs(road)<.6)
   turn+=(road*2.1-p.curve*vf*.8)*guide*(1-Math.min(1,Math.abs(c.steer)*2));
  if(c.assist&&!input.hand&&vf>9&&!c.out){
   const aim=w.at(c.d+6+.50*v);
   const goal=wrap(Math.atan2(aim.x-c.x,aim.z-c.z)-c.yaw);
   const help=clamp(goal*3.7,-steerCap,steerCap);
   // 핸들을 누르고 있으면 도움은 물러나고 차가 학생 손을 따른다
   const mine=1-.6*Math.min(1,Math.abs(u)*1.6);
   const weight=Math.min(.65,guide*.4*(1+.6*clamp(edge,0,1)))*clamp(12/p.half,0,1)*mine;
   turn=mix(turn,help,weight);
  }
  const dir=v>1?Math.atan2(c.vx,c.vz):c.yaw;
  // 놓은 뒤: 꺾던 쪽을 계속 누르면 차가 보는 쪽으로 더 붙고(part), 나머지 틈은 차체가 돌아와 메운다
  const nose=wrap(c.yaw-dir),close=5.5*Math.min(1,.25+(OUT-c.out)/.2),part=clamp(.45-.43*c.steer*Math.sign(nose),.02,.88);
  const beta=c.skid?-c.skid*Math.sign(c.deep)*blend*.54/S.grip:0;
  const follow=c.skid?wrap(dir+beta-c.yaw)*7:c.out>0?wrap(dir-c.yaw)*close*(1-part):0;
  const flip=c.skid&&c.swing>0,most=flip?3.4:2.4,jerk=flip?16:8.6;
  const want=clamp(turn+follow,-most,most);
  const change=(want-c.yawRate)*(c.skid?9:Math.abs(u)<.05?20:13);
  c.yawRate+=clamp(change,-jerk,jerk)*dt;
  c.yaw+=c.yawRate*dt;
  const gripForce=yf*Math.tanh(c.alphaF*6)+yr*Math.tanh(c.alphaR*6);
  const slip=wrap(c.yaw-dir);
  const normal=clamp(gripForce*.22+v*(turn+slip*6)*.78,-budget,budget);
  const recovery=clamp((wrap(c.yaw-dir))*v*4,-budget,budget);
  let lateral=vf<1?clamp(side*10,-budget,budget):
   c.skid?clamp(v*turn,-budget,budget):c.out>.25?clamp(turn*v+recovery*.10,-budget,budget):mix(normal,recovery,.3*c.out/OUT);
  // 드리프트: 미끄러지는 동안 그냥 꺾을 때의 약 1.7배를 돌고, 놓으면 차가 보는 쪽으로 진행 방향이 붙는다.
  // 접지력(노면·차 무게·하중)에서 나온 힘을 쓰므로 눈·얼음에서는 덜 돈다
  if(vf>=1&&(c.skid||c.out>0)){
   const g=(cf+cr)/(1+.35*blend),free=-c.steer*g*1.18;
   if(c.skid){
    const push=Math.max(0,c.steer*c.skid);
    lateral=mix(free,-c.skid*g*(.62+1.1*push),Math.max(0,Math.sign(c.deep)*blend));
   }else{
    lateral=free+v*slip*close*part;
    if(Math.abs(slip)<.05)c.out=0;
   }
   // 길 쪽으로 당기는 도움은 꺾는 핸들과 맞서지 않는다
   const along=wrap(Math.atan2(p.tx,p.tz)-dir),hold=Math.min(1,Math.abs(c.steer));
   if(c.assist&&!off&&Math.abs(along)<.9)lateral+=v*c.assist*(c.skid?along*.7*(along*c.skid<0?1:1-hold):Math.abs(along)<.6?(along*1.6-p.curve*vf*.6)*Math.max(0,1-hold*2):0);
  }
  const a=xf+xr;
  const moving=vf>1;
  const dx=moving?Math.sin(dir):s,dz=moving?Math.cos(dir):k;
  const slope=G*.32*p.slope;
  c.vx+=(dx*a+dz*lateral-c.drag*c.vx-p.tx*slope-p.tz*c.wind)*dt;
  c.vz+=(dz*a-dx*lateral-c.drag*c.vz-p.tz*slope+p.tx*c.wind)*dt;
  c.ax=mix(c.ax,a,.16);c.ay=mix(c.ay,-lateral,.16);
  c.load=clamp(Math.hypot(a,lateral)/Math.max(.01,cf+cr),0,1);
 }else{
  c.yawRate*=1-2.5*dt;c.yaw+=c.yawRate*dt;c.load=0;
 }
 capSpeed(c);c.x+=c.vx*dt;c.z+=c.vz*dt;
 const oldOffset=c.offset; const n=bounds(c,w,dt,emit);
 vertical(c,n,dt);curbStroke(c,w,n,oldOffset,emit);
 if(emit&&c.impact>0)emit(c,'land',c.impact,c.x,c.y,c.z,0,0,c.along,c.material);
 if(ground&&v>9&&Math.abs(c.slip)>.16){
  c.drift+=dt;c.boost=Math.min(1,c.boost+dt*Math.min(.7,Math.abs(c.slip))*v*(c.skid?.037:.021));
 }else c.drift=0;
 c.spin+=(input.hand&&!gas?0:c.speed)*dt/.34;
 const g=Math.abs(c.speed)/S.top*5.2;
 c.gear=c.speed<-.5?0:Math.min(6,1+Math.floor(g));c.rpm=clamp(.25+(g-Math.floor(g))*.7,.2,1);
}
// 달리는 길: 길 폭 안에서 가장 완만하게 이어지는 선. 굽이 바깥에서 들어가 안쪽을 스치고 바깥으로 나온다
const LANE=4,lanes=new WeakMap();
function lane(course){
 let L=lanes.get(course);if(L)return L;const n=Math.floor(course.length/LANE),pt=[];for(let i=0;i<n;i++){const p=course.at(i*LANE);pt.push({x:p.x,z:p.z,tx:p.tx,tz:p.tz,room:p.half-2.6});}
 const o=new Float32Array(n),k=new Float32Array(n),X=i=>pt[i].x-pt[i].tz*o[i],Z=i=>pt[i].z+pt[i].tx*o[i];
 for(const gap of [8,4,2,1])for(let t=0;t<120;t++)for(let i=gap;i<n-gap;i++){const p=pt[i],mx=(X(i-gap)+X(i+gap))/2-p.x,mz=(Z(i-gap)+Z(i+gap))/2-p.z;o[i]=clamp(mix(o[i],mz*p.tx-mx*p.tz,.6),-p.room,p.room);}
 for(let i=2;i<n-2;i++){const ax=X(i)-X(i-2),az=Z(i)-Z(i-2),bx=X(i+2)-X(i),bz=Z(i+2)-Z(i);k[i]=wrap(Math.atan2(bx,bz)-Math.atan2(ax,az))/((Math.hypot(ax,az)+Math.hypot(bx,bz))/2);}
 L={o,k,get:(a,d)=>{const q=clamp(d/LANE,0,n-1.001),i=q|0;return mix(a[i],a[i+1],q-i);}};lanes.set(course,L);return L;
}
function aiInput(c,w,skill,cars){
 const L=lane(w),v=Math.max(0,c.speed),ahead=6+v*.36,p=w.at(c.d+ahead);
 let line=L.get(L.o,c.d+ahead)+(c.lane||0),traffic=99;
 for(const o of cars||[])if(o!==c&&Math.abs(o.y-c.y)<1.55){
  const gap=o.d-c.d,delta=c.offset-o.offset;
  if(gap>0&&gap<14&&Math.abs(delta)<2.6){
   line+=(delta>=0?1:-1)*3.2;
   if(gap<6&&Math.abs(delta)<1.5&&v>o.speed+3)traffic=Math.max(9,o.speed+2);
  }
 }
 line=clamp(line,2-p.half,p.half-2);
 const aim=Math.atan2(p.x-p.tz*line-c.x,p.z+p.tx*line-c.z);
 const move=v>6?Math.atan2(c.vx,c.vz):c.yaw;
 const err=wrap(aim-c.yaw)*.5+wrap(aim-move)*.5;
 let limit=traffic,room=0;
 for(let d=0;d<110;d+=LANE){
  const q=w.path[Math.min(w.path.length-1,Math.round((c.d+d)/C.STEP))];
  const mu=ROAD[mat(w,q)][0],g=G*mu*c.spec.grip*c.hold*(q.surface==='dirt'?c.spec.rough*.91:1);
  limit=Math.min(limit,Math.sqrt(g*.81*skill/Math.max(.002,Math.abs(L.get(L.k,c.d+d)))+room));
  room+=2*Math.min(15,.87*g)*skill*LANE;
 }
 const wide=Math.abs(c.offset-L.get(L.o,c.d))-2.2;
 if(wide>0&&limit<60)limit*=1-Math.min(.2,wide*.07);
 return {steer:clamp(-err*4.4,-1,1),throttle:v<limit&&!(v>9&&Math.abs(c.slip)>.22)?1:0,
  brake:v>limit+.6?clamp((v-limit)/3,.3,1):0,hand:false,
  boost:c.boost>(c.boosting?.02:.3)&&limit>v+6&&Math.abs(err)<.15&&skill>.6};
}
return {CARS,GRIP,roadProfile:id=>ROAD[id]||ROAD.road,makeCar,reset,step,collide,aiInput,lane};
});
