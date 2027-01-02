/* 차의 움직임과 AI 운전. 플레이어와 AI가 같은 물리를 쓴다. */
(function(root,make){const N=typeof module==='object',M=make(N?require('../course.js'):root.RallyCourse,N?require('../garage.js'):root.NamsanGarage);if(typeof module==='object')module.exports=M;else root.RallyPhysics=M;})(typeof globalThis==='object'?globalThis:this,function(C,CARS){
'use strict';
const {clamp,mix}=C,G=15;
const GRIP={road:21.4,brick:20,cement:20.7,dirt:16.4,grass:12.4};
// 차의 힘. 사람 차와 상대 차가 똑같이 쓴다. REACH: 상대가 hold로 세져도 최고 속도는 이만큼만 따라 늘어난다. KICK: 드리프트를 놓을 때 뒤에서 밀어 주는 힘, 받으려면 미끄러져야 하는 시간, 가장 긴 시간, 다시 받을 때까지 쉬는 시간(초)
const POWER=1.24,TOP=1.06,REACH=.35,BOOST=11,KICK={push:15,min:.5,len:.8,rest:2.2};
// 담장: 부딪힌 세기마다 잃는 빠르기와 그 한계, 긁고 가는 1초마다 잃는 비율. 벽에 기대어 도는 것이 브레이크보다 이로우면 안 된다
const WALL={hit:.024,most:.42,rub:.3,lane:5,stop:.88,scrape:4,verge:.5,mud:.5,bump:.14,daze:1.3}; // lane: 좁은 갈림길의 담장은 더 많이 빼앗는다
const OUT=.7,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function place(car,course,d,offset,way=0){
 const p=course.at(d,way);Object.assign(car,{x:p.x-p.tz*offset,z:p.z+p.tx*offset,y:p.h,yaw:Math.atan2(p.tx,p.tz),vx:0,vy:0,vz:0,yawRate:0,steer:0,slip:0,d,offset,air:0,hit:0,stuck:0,speed:0,along:0,skid:0,deep:0,out:0,wall:0,surface:p.surface,way:p.way});
 const W=p.way&&course.ways[p.way];car.i=W?W.base+Math.round(p.s/C.STEP):Math.round(d/C.STEP);car.i=course.nearest(car.x,car.z,car.i).i;return car;
}
const makeCar=(spec,course,d,offset)=>place({spec,boost:.35,boosting:false,spin:0,pitch:0,roll:0,push:1,hold:1,gear:1,rpm:.2,drift:0,swing:0,braking:false,landed:0,kick:0,held:0,tired:0},course,d,offset);
const reset=(car,course)=>place(car,course,Math.max(4,car.d),car.way?0:clamp(car.offset,-3,3),car.way);
function step(car,input,course,dt){
 const S=car.spec,p=course.at(car),fx=Math.sin(car.yaw),fz=Math.cos(car.yaw),rx=-fz,rz=fx;
 let vf=car.vx*fx+car.vz*fz,vr=car.vx*rx+car.vz*rz;const v=Math.hypot(vf,vr);
 const off=Math.abs(car.offset)>p.half+.6,ground=off?'grass':p.surface,loose=ground==='dirt'||ground==='grass',flying=car.air>.09;
 let grip=GRIP[ground]*S.grip*(loose?S.rough:1)*car.hold;
 car.surface=ground;
 // 핸들은 빨리 돌고, 놓거나 반대로 꺾으면 더 빨리 풀린다
 const free=Math.abs(input.steer)<.05,quick=(free||input.steer*car.steer<0?14:7.5)*dt;car.steer+=clamp(input.steer-car.steer,-quick,quick);
 car.boosting=!!input.boost&&car.boost>.01&&v>4&&input.throttle>0;if(car.boosting)car.boost=Math.max(0,car.boost-dt*.34);
 const shove=car.kick>0&&!off&&input.throttle>0;car.kick=Math.max(0,car.kick-dt);car.tired=Math.max(0,car.tired-dt);if(shove)car.boosting=true;
 const top=S.top*TOP*(1+(car.hold-1)*REACH)*(car.boosting?1.2:1)*(off?car.way?WALL.verge:.72:1),power=S.accel*POWER*(loose?.93*S.rough:1)*car.push*(car.daze>0?.3:1);if(car.daze>0)car.daze-=dt;
 // 드리프트: 꺾은 채 누르면 그쪽으로 뒤가 흐르고, 반대로 꺾으면 진행 방향이 바로 따라오고 차체가 시계추처럼 넘어가며, 놓으면 차가 보는 쪽으로 붙는다
 if(!flying){if(car.skid){if(!input.hand||v<6||vf<0){if(vf>10&&!off&&car.held>KICK.min&&!(car.tired>0)){car.kick=Math.min(KICK.len,(car.held-KICK.min)*.8+.3);car.tired=KICK.rest;}car.skid=0;car.held=0;car.out=vf>6?OUT:0;}else if(car.steer*car.skid<-.55){car.skid=-car.skid;car.deep=-car.deep;car.swing=.6;}}else if(input.hand&&!(car.wall>0)&&vf>8&&Math.abs(car.steer)>.3){car.skid=Math.sign(car.steer);car.out=0;car.deep=clamp(-car.slip*car.skid*1.6,-1,1);}}
 let a=0;
 if(!flying){
  if(input.throttle)a+=vf<-1?14:input.throttle*(power+(shove?KICK.push:car.boosting?BOOST:0))*(1-Math.min(1.3,(Math.max(0,vf>0&&(car.skid||car.out>0)?v:vf)/top)**2));
  if(input.brake)a-=vf>1?input.brake*20:input.brake*7*Math.max(0,1+vf/11);
  if(!input.throttle&&!input.brake)a-=clamp(vf*3,-1.8,1.8);
  if(input.hand)a-=car.skid?1.4:clamp(vf*3,-5.2,5.2);
  a-=G*.32*p.slope*Math.sign(fx*p.tx+fz*p.tz||1);
  a-=vf*(off?car.way?WALL.mud:.12:.008);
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
 car.x+=car.vx*dt;car.z+=car.vz*dt;if(course.wind&&!car.way){const w=course.wind(car.d)*dt*Math.min(1,v/20);if(w){car.x-=p.tz*w;car.z+=p.tx*w;}}
 const q=course.nearest(car.x,car.z,car.i);car.i=q.i;car.d=q.d;car.offset=q.offset;car.way=q.way;
 const n=course.at(q),limit=n.half+course.margin-1.1;car.hit=0;
 if(Math.abs(q.offset)>limit){const s=Math.sign(q.offset),nx=-n.tz*s,nz=n.tx*s,over=Math.abs(q.offset)-limit;car.x-=nx*over;car.z-=nz*over;car.offset=limit*s;
  const vn=car.vx*nx+car.vz*nz;if(vn>0){car.vx-=nx*vn*1.3;car.vz-=nz*vn*1.3;const k=1-Math.min(q.way?WALL.stop:WALL.most,vn*WALL.hit*(q.way?WALL.lane:1));car.vx*=k;car.vz*=k;car.hit=vn;if((car.skid||car.out>0)&&vn>2){car.skid=car.out=car.held=0;car.wall=.8;}}
  {const k=1-dt*WALL.rub*(q.way?WALL.scrape:1);car.vx*=k;car.vz*=k;}const turn=Math.sin(Math.atan2(n.tx,n.tz)-car.yaw);if(vf>3)car.yaw+=turn*dt*1.6;}
 const TH=car.way?course.ways[car.way].things:course.gate&&Math.abs(car.d-course.gate.d)<40?course.things:null;if(TH)for(const t of TH){if(Math.abs(t.x-car.x)+Math.abs(t.z-car.z)>9)continue;const e=1.05+(S.long||0);for(const a of [-e,0,e])for(const b of t.half?[-t.half,t.half]:[0]){let dx=t.x+t.tx*b-car.x-f2x*a,dz=t.z+t.tz*b-car.z-f2z*a;const l=Math.hypot(dx,dz)||.01,o=t.r+.92-l;if(o<=0)continue;dx/=l;dz/=l;car.x-=dx*o;car.z-=dz*o;const vn=car.vx*dx+car.vz*dz;if(vn>0){car.vx-=dx*vn*1.25;car.vz-=dz*vn*1.25;const k=1-Math.min(WALL.stop,vn*WALL.bump);car.vx*=k;car.vz*=k;car.hit=Math.max(car.hit,vn);car.knock=vn;car.knockAt={x:car.x+f2x*a+dx,z:car.z+f2z*a+dz,nx:dx,nz:dz,kind:t.kind};if(vn>2)car.skid=car.out=car.held=0;}}}
 if(car.way&&car.hit>3.5)car.daze=WALL.daze; // 좁은 길에서 세게 부딪히면 잠깐 힘을 못 쓴다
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
/* 길을 함께 쓰는 다른 차와 닿았을 때. 다른 차는 제 차로로 돌아가려 하므로 조금만 밀린다 */
function brush(c,t){if(Math.abs(c.x-t.x)+Math.abs(c.z-t.z)>14||Math.abs(c.y-t.y)>2||c.way)return 0;let most=0;const p=1.05+(c.spec.long||0),q=1.05+(t.spec.long||0),list=(l,r)=>{const o=[];for(let s=-l;s<=l+.01;s+=2*l/Math.ceil(2*l/r))o.push(s);return o;};
 for(const s of list(p,1.8))for(const e of list(q,1.8)){let dx=t.x+Math.sin(t.yaw)*e-c.x-Math.sin(c.yaw)*s,dz=t.z+Math.cos(t.yaw)*e-c.z-Math.cos(c.yaw)*s;const l=Math.hypot(dx,dz)||.01,over=2.02-l;if(over<=0)continue;dx/=l;dz/=l;c.x-=dx*over*.85;c.z-=dz*over*.85;const vn=(c.vx-t.vx)*dx+(c.vz-t.vz)*dz;if(vn<=0)continue;const k=vn*.82;c.vx-=dx*k;c.vz-=dz*k;t.v+=(dx*t.tx+dz*t.tz)*k*.45;t.vo+=(-dx*t.tz+dz*t.tx)*k*.5;c.hit=Math.max(c.hit,vn*.7);most=Math.max(most,vn);}return most;}
function collide(cars){
 for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const a=cars[i],b=cars[j];
  if(Math.abs(a.x-b.x)+Math.abs(a.z-b.z)>12||Math.abs(a.y-b.y)>2)continue;
  const p=1.05+(a.spec.long||0),q=1.05+(b.spec.long||0);for(const s of p>1.6?[-p,0,p]:[-p,p])for(const t of q>1.6?[-q,0,q]:[-q,q]){
   let dx=b.x+Math.sin(b.yaw)*t-a.x-Math.sin(a.yaw)*s,dz=b.z+Math.cos(b.yaw)*t-a.z-Math.cos(a.yaw)*s;const l=Math.hypot(dx,dz)||.01,over=2-l;if(over<=0)continue;dx/=l;dz/=l;
   a.x-=dx*over*.5;a.z-=dz*over*.5;b.x+=dx*over*.5;b.z+=dz*over*.5;
   const vn=(a.vx-b.vx)*dx+(a.vz-b.vz)*dz;if(vn>0){const k=vn*.6;a.vx-=dx*k;a.vz-=dz*k;b.vx+=dx*k;b.vz+=dz*k;a.hit=Math.max(a.hit,vn*.7);b.hit=Math.max(b.hit,vn*.7);}}}
}
// 달리는 길: 길 폭 안에서 가장 완만하게 이어지는 선. 굽이 바깥에서 들어가 안쪽을 스치고 바깥으로 나온다
const LANE=4,lanes=new WeakMap();
// 갈림길 w로 갈 때의 길: d(결승까지의 진행)와 실제로 달린 길이 s를 오간다
const toS=(W,d)=>!W||d<=W.a?d:d>=W.b?d-(W.b-W.a)+W.len:W.a+W.at(d).s,atS=(course,W,s)=>!W||s<=W.a?course.at(s):s>=W.a+W.len?course.at(s-W.len+(W.b-W.a)):W.along(s-W.a);
function lane(course,w=0){
 const all=lanes.get(course)||lanes.set(course,[]).get(course);if(all[w])return all[w];const W=w?course.ways[w]:null,n=Math.floor((course.length+(W?W.len-(W.b-W.a):0))/LANE),pt=[];let L;for(let i=0;i<n;i++){const p=atS(course,W,i*LANE);pt.push({x:p.x,z:p.z,tx:p.tx,tz:p.tz,hi:p.half-2.6,lo:2.6-p.half});}
 if(W)for(const t of W.things)for(let i=0;i<n;i++){const s=i*LANE-W.a-t.s;if(Math.abs(s)<t.half+9){if(t.o>0)pt[i].hi=Math.min(pt[i].hi,t.o-t.r-1.35);else pt[i].lo=Math.max(pt[i].lo,t.o+t.r+1.35);}}
 const o=new Float32Array(n),k=new Float32Array(n),X=i=>pt[i].x-pt[i].tz*o[i],Z=i=>pt[i].z+pt[i].tx*o[i];
 const i0=W?Math.floor((W.a-160)/LANE):0,i1=W?Math.ceil((W.a+W.len+160)/LANE):n;if(W){const M=lane(course);for(let i=0;i<n;i++)o[i]=M.get(M.o,Math.min(course.length-9,i*LANE>W.a+W.len?i*LANE-W.len+W.b-W.a:i*LANE));for(let i=i0+20;i<i1-20;i++)o[i]=0;}
 for(const gap of [8,4,2,1])for(let t=0;t<120;t++)for(let i=Math.max(gap,i0);i<Math.min(n-gap,i1);i++){const p=pt[i],mx=(X(i-gap)+X(i+gap))/2-p.x,mz=(Z(i-gap)+Z(i+gap))/2-p.z;o[i]=clamp(mix(o[i],mz*p.tx-mx*p.tz,.6),Math.min(p.lo,p.hi),p.hi);}
 for(let i=2;i<n-2;i++){const ax=X(i)-X(i-2),az=Z(i)-Z(i-2),bx=X(i+2)-X(i),bz=Z(i+2)-Z(i);k[i]=wrap(Math.atan2(bx,bz)-Math.atan2(ax,az))/((Math.hypot(ax,az)+Math.hypot(bx,bz))/2);}
 L={o,k,lo:Float32Array.from(pt,p=>p.lo),hi:Float32Array.from(pt,p=>p.hi),get:(a,d)=>{const q=clamp(d/LANE,0,n-1.001),i=q|0;return mix(a[i],a[i+1],q-i);}};all[w]=L;return L;
}
function aiInput(car,course,skill,cars){
 const F=course.forks.findIndex(W=>car.d<W.b),G=course.forks[F],w=car.way||(car.plan&&G&&car.d<G.mouth+(car.offset*G.side>G.half?14:0)&&car.plan[F]||0),W=w?course.ways[w]:null,L=lane(course,w),s0=toS(W,car.d),v=Math.max(0,car.speed),ahead=5+v*.3,p=atS(course,W,s0+ahead),grip=s=>GRIP[s]*car.spec.grip*(s==='dirt'||s==='grass'?car.spec.rough*.88:1)*car.hold;
 // 앞차가 막으면 비켜 간다
 let line=L.get(L.o,s0+ahead)+(car.lane||0)*(p.half<5?.3:1);
 for(const o of cars||[])if(o!==car&&o.way===car.way){const gap=o.d-car.d;if(gap>0&&gap<14&&Math.abs(o.offset-car.offset)<2.6)line+=(car.offset>=o.offset?1:-1)*3.2;}
 // 함께 달리는 다른 차는 훨씬 느리다. 멀리서부터 보고 빈 쪽으로 비킨다
 if(course.flow&&!w){for(const o of course.flow){const gap=o.d-car.d;if(!o.on||gap<-5||gap>12+Math.max(0,v-o.v)*1.5||Math.abs(o.offset-line)>=3)continue;const r=o.offset+3.7,l=o.offset-3.7,can=x=>Math.abs(x)<p.half-1.4&&!course.flow.some(q=>q!==o&&q.on&&Math.abs(q.d-o.d)<14&&Math.abs(q.offset-x)<2.7);line=can(r)&&(!can(l)||Math.abs(r-car.offset)<Math.abs(l-car.offset))?r:can(l)?l:line;}}
 line=clamp(line,Math.min(0,2-p.half),Math.max(0,p.half-2));
 // 요금소에서는 가장 가까운 문의 가운데로
 {const g=course.gate;if(g&&!w&&car.d>g.d-190&&car.d<g.d+14){let b=g.gates[0];for(const o of g.gates)if(Math.abs(o-car.offset)<Math.abs(b-car.offset))b=o;line=b;}}if(w)line=clamp(line,Math.max(L.get(L.lo,s0+2),L.get(L.lo,s0+ahead)),Math.min(L.get(L.hi,s0+2),L.get(L.hi,s0+ahead)));
 const tx=p.x-p.tz*line-car.x,tz=p.z+p.tx*line-car.z,move=v>6?Math.atan2(car.vx,car.vz):car.yaw,aim=Math.atan2(tx,tz);
 const err=wrap(aim-car.yaw)*.5+wrap(aim-move)*.5;
 // 앞 굽이마다 돌 수 있는 속도에 브레이크로 줄일 수 있는 만큼을 더한다
 let limit=99;for(let s=0;s<110;s+=LANE)limit=Math.min(limit,Math.sqrt(grip(W&&s0+s>W.a&&s0+s<W.a+W.len?W.along(s0+s-W.a).surface:'road')*.9*skill/Math.max(.002,Math.abs(L.get(L.k,s0+s)))+2*15*skill*s));
 // 달리는 길에서 밀려났거나 미끄러지면 발을 떼어 접지력을 되찾는다
 const wide=Math.abs(car.offset-L.get(L.o,s0))-2.2,loose=v>9&&Math.abs(car.slip)>.2;if(wide>0&&limit<60)limit*=1-Math.min(.2,wide*.07);
 const slow=v>limit+.6;
 return {steer:clamp(-err*3.4,-1,1),throttle:v<limit&&!loose?1:0,brake:slow?clamp((v-limit)/3,.3,1):0,hand:false,boost:car.boost>(car.boosting?.02:.3)&&limit>v+6&&Math.abs(err)<.15&&skill>.6};
}
return {CARS,GRIP,WALL,makeCar,reset,step,collide,brush,aiInput,lane};
});
