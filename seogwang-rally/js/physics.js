/* 차의 움직임과 AI 운전. 플레이어와 AI가 같은 물리를 쓴다. */
(function(root,make){const M=make(typeof module==='object'?require('./course.js'):root.RallyCourse);if(typeof module==='object')module.exports=M;else root.RallyPhysics=M;})(typeof globalThis==='object'?globalThis:this,function(C){
'use strict';
const {clamp,mix}=C,G=15;
// 모두 지어낸 차. body는 carmodel.js의 TYPES 이름. 리지 오프로더, 프리즘 픽업, 관악03 마을버스는 3번 게임 STR에서 왔다. wheel 휠 모양, flare 바퀴 둘레 색, engine 엔진 소리(audio.js)
// 차고에서 나간 차: 이름은 순위판의 옛 기록에 쓰고, 둘째 값은 그 차를 골라 두었던 학생에게 대신 보여 줄 차다
const PAST={kongdu:['콩두 라떼','sanmaru'],byeot:['벚꽃 스프린트','taxi'],sikpan:['은빛 식판','village01']},heir=id=>PAST[id]?PAST[id][1]:id;
const CARS=[
 {id:'baram',name:'서광 바람',dept:'관광서비스과',kind:'랠리 해치백',body:'hatch',color:'#1f5fd0',second:'#f4f1e6',accent:'#ffb52e',no:7,top:49.4,accel:10.6,grip:1.03,rough:.96,note:'어디서든 고르게 잘 달린다.'},
 {id:'noeul',engine:'v8',wheel:'gt',name:'노을 특급',dept:'외식조리과',kind:'긴 코 그란투리스모',body:'longnose',color:'#f2653a',second:'#fff0d8',accent:'#ffd257',no:77,flare:'skin',rim:'#ffd9a0',top:51.2,accel:10.5,grip:1.015,rough:0.96,note:'긴 보닛 위로 터보 엔진이 솟았다. 곧은 길에서 힘이 넘친다.'},
 {id:'bulmat',engine:'v8',wheel:'sport',flare:'#a81b14',name:'불맛 GT',dept:'외식조리과',kind:'머슬카',body:'muscle',color:'#c4241c',second:'#fff4df',accent:'#ffd23d',no:21,top:51.3,accel:10.4,grip:1.012,rough:.95,round:1,rim:'#ffd23d',note:'긴 코에 불꽃을 두르고 곧은 길에서 가장 빠르다.'},
 {id:'hangang',engine:'six',wheel:'gt',name:'한강 물결',dept:'호텔경영과',kind:'대형 세단',body:'saloon',color:'#1c424c',second:'#d8eef0',accent:'#c9b27a',no:10,rim:'#d9cfa8',flare:'skin',top:50.0,accel:10.5,grip:1.02,rough:0.97,note:'크고 묵직해 빠른 길에서도 흔들림이 적다.'},
 {id:'bam',engine:'six',wheel:'sport',flare:'#1b1f3b',name:'한밤의 자습',dept:'도서부',kind:'스포츠 세단',body:'sedan',color:'#2a2f52',second:'#c9d3f5',accent:'#62e0d2',no:88,top:50.8,accel:10.5,grip:1.02,rough:.94,rim:'#8fa2d8',note:'낮게 깔려 속도가 붙으면 묵직하다.'},
 {id:'maru',engine:'evgt',wheel:'gta',name:'처마 GT',dept:'방송부',kind:'전기 스포츠 GT',body:'wide',color:'#f1f2ef',second:'#1f7a6d',accent:'#7fe9d8',no:24,top2:'#0f0f10',flare:'skin',rim:'#cfd8da',top:48.6,accel:10.8,grip:1.035,rough:0.95,note:'소리 없이 낮게 깔려 코너를 매끈하게 돈다. 전기로 달린다.'},
 {id:'ttang',engine:'mini',wheel:'lock',name:'땡종 터보',dept:'방송부',kind:'파이프 버기',body:'buggy',color:'#f2b51d',second:'#26262b',accent:'#e5402f',no:16,top:49.9,accel:10.9,grip:1.0,rough:1.0,rim:'#ff7a66',note:'종과 확성기를 달았다. 잘 미끄러져 부스트가 빨리 찬다.'},
 {id:'taxi',engine:'four',wheel:'steel',name:'별빛 택시',dept:'도서부',kind:'네 문 택시',body:'taxi',color:'#ee8f25',second:'#fff6e2',accent:'#22262e',no:5,sign:'별빛 택시',signBg:'#ffe28a',signInk:'#14181f',signSize:134,flare:'skin',rim:'#fff6e2',top:48.4,accel:11.3,grip:1.02,rough:0.96,note:'지붕 등을 켜고 밤길을 달린다. 출발이 빠르고 골목에 밝다.'},
 {id:'cream',engine:'diesel',wheel:'lock',flare:'#5b6f4a',name:'리지 오프로더',dept:'STR 레이싱팀',kind:'정통 오프로더',body:'offroad',color:'#e9d9b2',second:'#5b6f4a',accent:'#c43b2e',no:62,top:47.8,accel:11.2,grip:1.0,rough:1.07,top2:'#fffaf0',rim:'#d9d3c2',note:'각진 몸에 짐을 싣고 비·흙길을 가리지 않는다.'},
 {id:'sanmaru',engine:'diesel',wheel:'lock',name:'산마루 탐험대',dept:'관광서비스과',kind:'산길 SUV',body:'trail',color:'#e07b39',second:'#f5efe2',accent:'#2f5d50',no:45,rim:'#e9e2d2',top:47.8,accel:11.0,grip:1.0,rough:1.05,note:'높은 지붕에 짐을 싣고 눈길과 흙길을 거침없이 오른다.'},
 {id:'berry',engine:'ev',wheel:'aero',name:'프리즘 픽업',dept:'STR 레이싱팀',kind:'각진 전기 트럭',body:'wedge',color:'#c9d0d5',second:'#aeb8bf',accent:'#3a4046',no:99,top:50.9,accel:10.8,grip:1.005,rough:.96,metal:1,rim:'#6d757c',note:'종이를 접은 듯한 쇠붙이 트럭. 힘이 세고 무겁다.'},
 {id:'village01',engine:'diesel',wheel:'steel',flare:'#2d6a41',name:'관악03 마을버스',dept:'STR 레이싱팀',kind:'마을버스',body:'bus',color:'#3f8f58',second:'#f4f7ee',accent:'#9ed989',no:30,top:48.2,accel:11.0,grip:1.015,rough:1.0,sign:'관악03',note:'언덕길을 매일 오르내린 실력. 크고 묵직하다.'}];
const GRIP={road:21.4,brick:20,cement:20.7,dirt:16.4,grass:12.4};
// 차의 힘. 사람 차와 상대 차가 똑같이 쓴다. REACH: 상대가 hold로 세져도 최고 속도는 이만큼만 따라 늘어난다. KICK: 드리프트를 놓을 때 뒤에서 밀어 주는 힘, 받으려면 미끄러져야 하는 시간, 가장 긴 시간, 다시 받을 때까지 쉬는 시간(초)
const POWER=1.24,TOP=1.06,REACH=.35,BOOST=11,KICK={push:15,min:.5,len:.8,rest:2.2};
const OUT=.7,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function place(car,course,d,offset){
 const p=course.at(d);Object.assign(car,{x:p.x-p.tz*offset,z:p.z+p.tx*offset,y:p.h,yaw:Math.atan2(p.tx,p.tz),vx:0,vy:0,vz:0,yawRate:0,steer:0,slip:0,d,offset,air:0,hit:0,stuck:0,speed:0,along:0,skid:0,deep:0,out:0,wall:0,surface:p.surface});
 car.i=Math.round(d/C.STEP);car.i=course.nearest(car.x,car.z,car.i).i;return car;
}
const makeCar=(spec,course,d,offset)=>place({spec,boost:.35,boosting:false,spin:0,pitch:0,roll:0,push:1,hold:1,gear:1,rpm:.2,drift:0,swing:0,braking:false,landed:0,kick:0,held:0,tired:0},course,d,offset);
const reset=(car,course)=>place(car,course,Math.max(4,car.d),clamp(car.offset,-3,3));
function step(car,input,course,dt){
 const S=car.spec,p=course.at(car.d),fx=Math.sin(car.yaw),fz=Math.cos(car.yaw),rx=-fz,rz=fx;
 let vf=car.vx*fx+car.vz*fz,vr=car.vx*rx+car.vz*rz;const v=Math.hypot(vf,vr);
 const off=Math.abs(car.offset)>p.half+.6,ground=off?'grass':p.surface,loose=ground==='dirt'||ground==='grass',flying=car.air>.09;
 let grip=GRIP[ground]*S.grip*(loose?S.rough:1)*car.hold;
 car.surface=ground;
 // 핸들은 빨리 돌고, 놓거나 반대로 꺾으면 더 빨리 풀린다
 const free=Math.abs(input.steer)<.05,quick=(free||input.steer*car.steer<0?14:7.5)*dt;car.steer+=clamp(input.steer-car.steer,-quick,quick);
 car.boosting=!!input.boost&&car.boost>.01&&v>4&&input.throttle>0;if(car.boosting)car.boost=Math.max(0,car.boost-dt*.34);
 const shove=car.kick>0&&!off&&input.throttle>0;car.kick=Math.max(0,car.kick-dt);car.tired=Math.max(0,car.tired-dt);if(shove)car.boosting=true;
 const top=S.top*TOP*(1+(car.hold-1)*REACH)*(car.boosting?1.2:1)*(off?.72:1),power=S.accel*POWER*(loose?.93*S.rough:1)*car.push;
 // 드리프트: 꺾은 채 누르면 그쪽으로 뒤가 흐르고, 반대로 꺾으면 진행 방향이 바로 따라오고 차체가 시계추처럼 넘어가며, 놓으면 차가 보는 쪽으로 붙는다
 if(!flying){if(car.skid){if(!input.hand||v<6||vf<0){if(vf>10&&!off&&car.held>KICK.min&&!(car.tired>0)){car.kick=Math.min(KICK.len,(car.held-KICK.min)*.8+.3);car.tired=KICK.rest;}car.skid=0;car.held=0;car.out=vf>6?OUT:0;}else if(car.steer*car.skid<-.55){car.skid=-car.skid;car.deep=-car.deep;car.swing=.6;}}else if(input.hand&&!(car.wall>0)&&vf>8&&Math.abs(car.steer)>.3){car.skid=Math.sign(car.steer);car.out=0;car.deep=clamp(-car.slip*car.skid*1.6,-1,1);}}
 let a=0;
 if(!flying){
  if(input.throttle)a+=vf<-1?14:input.throttle*(power+(shove?KICK.push:car.boosting?BOOST:0))*(1-Math.min(1.3,(Math.max(0,vf>0&&(car.skid||car.out>0)?v:vf)/top)**2));
  if(input.brake)a-=vf>1?input.brake*20:input.brake*7*Math.max(0,1+vf/11);
  if(!input.throttle&&!input.brake)a-=clamp(vf*3,-1.8,1.8);
  if(input.hand)a-=car.skid?1.4:clamp(vf*3,-5.2,5.2);
  a-=G*.32*p.slope*Math.sign(fx*p.tx+fz*p.tz||1);
  a-=vf*(off?.12:.008);
 }
 car.braking=!!input.brake&&vf>1;
 if(!flying&&(car.skid||car.out>0)){
  let dir=Math.atan2(car.vx,car.vz);const road=wrap(Math.atan2(p.tx,p.tz)-dir);
  const plain=-car.steer*grip*1.18/Math.max(6,v);
  // 각도와 도는 힘이 0.45초에 걸쳐 차오른다. deep이 음수면 반대쪽에서 넘어오는 중이다. 그냥 꺾을 때보다 약 40% 더 돈다
  if(car.skid){const cap=car.swing>0?3.4:2.4;car.swing-=dt;car.deep=Math.min(1,car.deep+dt/(car.deep<0?.2:.43));if(car.deep>.7&&Math.abs(car.slip)>.2)car.held+=dt;const m=Math.abs(car.deep),e=Math.sign(car.deep)*m*m*(3-2*m),s=Math.max(0,car.steer*car.skid),angle=(.36+.18*s)/S.grip*e;let w=mix(plain,-car.skid*grip/Math.max(8,v)*(.62+1.03*s),Math.max(0,e));
   // 길 쪽으로 당기는 도움은 꺾는 핸들과 맞서지 않는다
   if(car.assist&&!off&&Math.abs(road)<.9)w+=road*car.assist*.7*(road*car.skid<0?1:1-Math.min(1,Math.abs(car.steer)));
   dir+=w*dt;car.yawRate+=(clamp(wrap(dir-car.skid*angle-car.yaw)*7+w,-cap,cap)-car.yawRate)*Math.min(1,dt*(cap>3?11:8));}
  // 풀림: 핸들은 바로 듣고, 차체와 진행 방향의 틈만 서서히 닫힌다. 같은 쪽으로 꺾고 있으면 차가 보는 쪽으로 더 붙는다
  else{const gap=wrap(car.yaw-dir),k=5.5*Math.min(1,.25+(OUT-car.out)/.2),part=clamp(.45-.43*car.steer*Math.sign(gap),.02,.88);car.out=Math.abs(gap)<.05?0:car.out-dt;
   let w=plain;if(car.assist&&!off&&Math.abs(road)<.6)w+=(road*1.6-p.curve*vf*.6)*car.assist*(1-Math.min(1,Math.abs(car.steer)*2));
   dir+=(w+gap*k*part)*dt;car.yawRate+=(w-gap*k*(1-part)-car.yawRate)*Math.min(1,dt*12);}
  car.yaw+=car.yawRate*dt;const go=Math.max(0,v+a*dt);car.vx=Math.sin(dir)*go;car.vz=Math.cos(dir)*go;
 }else{
 // 회전: 느릴 때는 바퀴 각도만큼, 빠를 때는 접지력만큼 돈다
 let want=-car.steer*Math.sign(vf||1)*Math.min(Math.abs(vf)/5.2,grip*1.18/Math.max(6,Math.abs(vf)));
 // 핸들 도움(플레이어만): 키를 놓고 있으면 차가 길 방향으로 천천히 선다
 if(car.assist&&!input.hand&&!off&&vf>8){const turn=wrap(Math.atan2(p.tx,p.tz)-car.yaw),calm=1-Math.min(1,Math.abs(car.steer)*2);if(Math.abs(turn)<.6)want+=(turn*1.6-p.curve*vf*.6)*car.assist*calm;}
 car.yawRate+=(want-car.yawRate)*Math.min(1,dt*(flying?.6:input.hand?7:free?15:11));car.yaw+=car.yawRate*dt;
 // 옆 미끄럼: 접지력 한도 안에서만 줄어든다
 const sliding=Math.abs(car.slip)>.2&&v>8,hold=input.hand?.36:sliding&&input.throttle?.74:1;
 if(!flying){vr-=clamp(vr*11*dt,-grip*hold*dt,grip*hold*dt);vf+=a*dt;}
 // 속도 벡터는 세상 기준으로 유지하고 차체만 돌아가야 미끄러진다
 car.vx=fx*vf+rx*vr;car.vz=fz*vf+rz*vr;
 }
 const f2x=Math.sin(car.yaw),f2z=Math.cos(car.yaw);
 car.x+=car.vx*dt;car.z+=car.vz*dt;
 const q=course.nearest(car.x,car.z,car.i);car.i=q.i;car.d=q.d;car.offset=q.offset;
 const n=course.at(q.d),limit=n.half+course.margin-1.1;car.hit=0;
 if(Math.abs(q.offset)>limit){const s=Math.sign(q.offset),nx=-n.tz*s,nz=n.tx*s,over=Math.abs(q.offset)-limit;car.x-=nx*over;car.z-=nz*over;car.offset=limit*s;
  const vn=car.vx*nx+car.vz*nz;if(vn>0){car.vx-=nx*vn*1.3;car.vz-=nz*vn*1.3;const k=1-Math.min(.22,vn*.009);car.vx*=k;car.vz*=k;car.hit=vn;if((car.skid||car.out>0)&&vn>2){car.skid=car.out=car.held=0;car.wall=.8;}}
  const turn=Math.sin(Math.atan2(n.tx,n.tz)-car.yaw);if(vf>3)car.yaw+=turn*dt*1.6;}
 // 드리프트하다 담장에 닿으면 차를 길 방향으로 빨리 세워 준다. 담장에서 떨어지는 쪽으로 꺾으면 핸들이 이긴다
 if(car.wall>0){car.wall-=dt;const gap=wrap(Math.atan2(n.tx,n.tz)-car.yaw),s=Math.sign(car.offset);car.yaw+=clamp(gap*5,-3.2,3.2)*(gap*s>0?1:1-clamp(-car.steer*s,0,1))*dt;}
 for(const [end,s] of [[4,-1],[course.length-6,1]])if((q.d-end)*s>0){const vn=(car.vx*n.tx+car.vz*n.tz)*s;if(vn>0){car.vx-=n.tx*vn*s*1.2;car.vz-=n.tz*vn*s*1.2;}car.x-=n.tx*(q.d-end);car.z-=n.tz*(q.d-end);car.d=end;}
 car.speed=car.vx*f2x+car.vz*f2z;const side=-car.vx*f2z+car.vz*f2x,total=Math.hypot(car.speed,side);
 car.slip=total>3?Math.atan2(side,Math.abs(car.speed)):0;car.along=car.vx*n.tx+car.vz*n.tz;
 if(!flying&&total>9&&Math.abs(car.slip)>.16){car.drift+=dt;car.boost=Math.min(1,car.boost+dt*Math.min(.7,Math.abs(car.slip))*total*(car.skid?.037:.021));}else car.drift=0;
 // 위아래: 길이 꺼지면 떠오른다
 const vs=n.slope*car.along,y=car.y+car.vy*dt-G*dt*dt*.5;car.landed=0;
 if(y>n.h+.004){car.y=y;car.vy-=G*dt;car.air+=dt;}else{if(car.air>.2)car.landed=car.air;car.y=n.h;car.vy=vs;car.air=0;}
 const lean=(fx*n.tx+fz*n.tz)*Math.atan(n.slope);
 car.pitch=mix(car.pitch,(car.air>.09?lean*.4:lean)+clamp(a*.0032,-.045,.035),Math.min(1,dt*9));
 car.roll=mix(car.roll,clamp(car.yawRate*total*.0042,-.075,.075),Math.min(1,dt*7));
 car.spin+=(input.hand&&!input.throttle?0:car.speed)*dt/.34;
 const g=Math.abs(car.speed)/(S.top*TOP)*5.2;car.gear=car.speed<-.5?0:Math.min(6,1+Math.floor(g));car.rpm=clamp(.25+(g-Math.floor(g))*.7,.2,1);
}
function collide(cars){
 for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const a=cars[i],b=cars[j];
  if(Math.abs(a.x-b.x)+Math.abs(a.z-b.z)>9||Math.abs(a.y-b.y)>2)continue;
  for(const s of [-1.05,1.05])for(const t of [-1.05,1.05]){
   let dx=b.x+Math.sin(b.yaw)*t-a.x-Math.sin(a.yaw)*s,dz=b.z+Math.cos(b.yaw)*t-a.z-Math.cos(a.yaw)*s;const l=Math.hypot(dx,dz)||.01,over=2-l;if(over<=0)continue;dx/=l;dz/=l;
   a.x-=dx*over*.5;a.z-=dz*over*.5;b.x+=dx*over*.5;b.z+=dz*over*.5;
   const vn=(a.vx-b.vx)*dx+(a.vz-b.vz)*dz;if(vn>0){const k=vn*.6;a.vx-=dx*k;a.vz-=dz*k;b.vx+=dx*k;b.vz+=dz*k;a.hit=Math.max(a.hit,vn*.7);b.hit=Math.max(b.hit,vn*.7);}}}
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
function aiInput(car,course,skill,cars){
 const L=lane(course),v=Math.max(0,car.speed),ahead=5+v*.3,p=course.at(car.d+ahead),grip=s=>GRIP[s]*car.spec.grip*(s==='dirt'||s==='grass'?car.spec.rough*.88:1)*car.hold;
 // 앞차가 막으면 비켜 간다
 let line=L.get(L.o,car.d+ahead)+(car.lane||0);
 for(const o of cars||[])if(o!==car){const gap=o.d-car.d;if(gap>0&&gap<14&&Math.abs(o.offset-car.offset)<2.6)line+=(car.offset>=o.offset?1:-1)*3.2;}
 line=clamp(line,2-p.half,p.half-2);
 const tx=p.x-p.tz*line-car.x,tz=p.z+p.tx*line-car.z,move=v>6?Math.atan2(car.vx,car.vz):car.yaw,aim=Math.atan2(tx,tz);
 const err=wrap(aim-car.yaw)*.5+wrap(aim-move)*.5;
 // 앞 굽이마다 돌 수 있는 속도에 브레이크로 줄일 수 있는 만큼을 더한다
 let limit=99;for(let s=0;s<110;s+=LANE)limit=Math.min(limit,Math.sqrt(grip(course.surfaceAt(car.d+s))*.9*skill/Math.max(.002,Math.abs(L.get(L.k,car.d+s)))+2*15*skill*s));
 // 달리는 길에서 밀려났거나 미끄러지면 발을 떼어 접지력을 되찾는다
 const wide=Math.abs(car.offset-L.get(L.o,car.d))-2.2,loose=v>9&&Math.abs(car.slip)>.2;if(wide>0&&limit<60)limit*=1-Math.min(.2,wide*.07);
 const slow=v>limit+.6;
 return {steer:clamp(-err*3.4,-1,1),throttle:v<limit&&!loose?1:0,brake:slow?clamp((v-limit)/3,.3,1):0,hand:false,boost:car.boost>(car.boosting?.02:.3)&&limit>v+6&&Math.abs(err)<.15&&skill>.6};
}
return {CARS,PAST,heir,GRIP,makeCar,reset,step,collide,aiInput,lane};
});
