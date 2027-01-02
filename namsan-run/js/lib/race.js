/* 경주 진행: 카운트다운, 순위, 완주, 역주행 */
(function(root,make){const N=typeof module==='object',M=make(N?require('./physics.js'):root.RallyPhysics);if(N)module.exports=M;else root.RallyRace=M;})(typeof globalThis==='object'?globalThis:this,function(P){
'use strict';
const DT=1/120,HOLD=[.35,.5,.65,.8,1,1.2,1.45,1.7],ASSIST=[.4,.2,.05],STILL={steer:0,throttle:0,brake:1,hand:false,boost:false};
/* 상대의 빠르기. 쉬움·보통·어려움 차례
   FIRST  첫 판(기록이 없을 때)에 쓰는 course.pace 자리
   LEVEL  플레이어의 요즘 기록에 곱하는 값. 1보다 크면 상대가 느리다
   NEAR   경주 도중 맞춰 주는 정도. k: 1m 벌어질 때마다 바뀌는 비율, up: 뒤처진 상대가 세지는 한계, down: 앞선 상대가 늦추는 한계 */
const FIRST=[2.2,2.9,3.9],LEVEL=[1.05,1.005,.98],NEAR=[{k:.005,up:1.08,down:.62},{k:.003,up:1.16,down:.82},{k:.0016,up:1.14,down:.9}],SPREAD=[.02,-.012,.045,-.03,.085,.005,.065];
// 상대는 플레이어의 요즘 기록(best, 초)에 맞춰 달린다. 기록이 없으면 난이도마다 정한 첫 판 기준을 쓴다
// course.pace는 HOLD(접지력·힘 배율)마다 혼자 달린 완주 시간. AI 운전이나 길, 차의 힘을 바꾸면 다시 잰다
// old: 요즘 기록은 없고 예전 최고 기록만 있을 때. 최고 기록은 평소 달리기보다 빠르므로 첫 판 기준에서 조금만 당긴다
function mates(course,level,best,old=0){const P=course.pace,n=P.length-1,f=FIRST[level],i0=f|0,first=P[i0]+(P[Math.min(n,i0+1)]-P[i0])*(f-i0),ref=best>0?Math.max(P[n],Math.min(P[0],best)):old>0?Math.min(first,Math.max(old*1.1,first*.94)):first;
 return SPREAD.map(x=>{const goal=Math.max(P[n],Math.min(P[0]*1.04,ref*(best>0?LEVEL[level]:1)*(1+x)));let i=0;while(i<n-1&&goal<P[i+1])i++;return {goal,hold:HOLD[i]+(HOLD[i+1]-HOLD[i])*(P[i]-goal)/(P[i]-P[i+1])};});}
function makeRace({course,carIndex=0,mode='race',level=1,best=0,old=0,pick=()=>0,roster=null}){
 // 상대 일곱 대. pick이 난수면 판마다 다른 차가 나온다
 const rest=P.CARS.map((_,i)=>i).filter(i=>i!==carIndex),order=roster?[...roster]:mode==='race'?Array.from({length:7},()=>rest.splice(Math.floor(pick()*rest.length),1)[0]):[];if(!roster)order.splice(mode==='race'?5:0,0,carIndex); // 6번째 자리에서 출발
 const cars=order.map((n,k)=>{const lane=k%2?3:-3,c=P.makeCar(P.CARS[n],course,mode==='race'?course.start-7-k*5.5:course.start-7,mode==='race'?lane:0);
  c.index=n;c.isPlayer=n===carIndex;c.lane=((k*37)%5-2)*.5;c.finish=0;return c;});
 const team=mates(course,level,best,old);cars.filter(c=>!c.isPlayer).forEach((c,k)=>Object.assign(c,{goal:team[k].goal,pace:team[k].hold}));
 // 갈림길마다 상대 일곱 가운데 셋은 지름길로, 넷은 큰길로 간다. 판마다 나누는 차가 바뀐다
 const turn=Math.floor(pick()*7);cars.filter(c=>!c.isPlayer).forEach((c,k)=>{c.plan=(course.forks||[]).map((W,j)=>(k*3+j*2+turn)%7<3?W.no:0);});
 const player=cars.find(c=>c.isPlayer);player.assist=mode==='time'?.2:ASSIST[level];const near=NEAR[level]||NEAR[1];let bank=0,back=0,from=0,live=cars; // live: 포기하지 않은 차
 const race={course,cars,player,mode,level,phase:'count',count:3.4,time:0,wrongWay:false,laps:[],update,rank,results,retire,settle,get lap(){return Math.max(1,Math.min(course.laps,Math.floor((player.d-course.start)/course.lap)+1));}};
 /* 길을 함께 쓰는 다른 차(넓은 길이 있는 맵만). 언제나 플레이어의 앞쪽에 드문드문 있고, 지나치면 다시 저 앞에서 만난다 */
 const FLOW=course.flows,flow=FLOW?Array.from({length:12},(_,i)=>({on:false,d:-999,offset:0,lane:0,base:0,v:0,vo:0,vx:0,vz:0,x:0,y:-99,z:0,yaw:0,tx:0,tz:1,kind:['car','van','car','truck','taxi','car','bus','car','truck','van','car','car'][i],tone:i,spec:{long:[0,.1,0,.35,0,0,4.1,0,.35,.1,0,0][i]},hit:0,close:0})):null;course.flow=flow;race.flow=flow;race.news=[];
 let seed=7919;const any=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;},roomy=d=>FLOW.some(([a,b])=>d>a&&d<b);
 // 차로 여섯(-10..10)의 자리. 한쪽으로만 달리는 넓은 길은 여섯 차로를 다 쓰고, 중앙선이 있는 길에서는 오른쪽 차로만 쓴다
 const oneWay=d=>course.fast?course.fast(d):true,spot=(lane,d)=>{const h=course.at(d).half;if(oneWay(d)&&oneWay(d+280))return lane*h/12;const n=h>=13?4:h>=9?3:2;return h*(Math.min(n-1,Math.floor((lane+10)/8))+.5)/n;},CITY=7;
 const clear=(t,to)=>{const o=spot(to,t.d);if(Math.abs(o-t.offset)<1.2)return false;for(const q of flow)if(q!==t&&q.on&&Math.abs(q.d-t.d)<17+q.spec.long+t.spec.long&&(Math.abs(q.offset-o)<2.4||q.to===to&&q.sign>0))return false;for(const c of live){const gap=t.d-c.d;if(Math.abs(c.offset-o)<3&&gap>-16&&gap<14+Math.max(0,c.speed-t.v)*2.6)return false;}return true;};
 function drive(){const pd=player.d;for(const t of flow){
   if(!t.on||t.d<pd-60){t.on=false;const d=pd+(t.d<0?180:470)+any()*380,n=Math.floor(any()*6),o=-10+n*4;if(t.wait>0){t.wait-=DT;continue;}t.wait=.25;const two=!oneWay(d);if(!roomy(d)||two&&flow.filter(q=>q.on).length>=CITY||flow.some(q=>q!==t&&q.on&&(Math.abs(q.d-d)<30||Math.abs(q.d-d)<55&&Math.abs(q.offset-o)<2)))continue;const q=course.at(d);Object.assign(t,{on:true,d,lane:o,offset:spot(o,d),base:22+any()*7-(t.spec.long>1?3:0)+(o>4?-2:o<-4?2:0),vo:0,close:0,turn:0,brake:0,rock:0,sign:0,next:2+any()*9});t.v=t.base;}
   const g=course.gate,q=course.at(t.d);let want=spot(t.lane,t.d);if(g&&t.d>g.d-170&&t.d<g.d+20)want=g.gates.reduce((a,b)=>Math.abs(b-want)<Math.abs(a-want)?b:a);
   // 깜빡이를 먼저 켜고 1초쯤 뒤에 옆 차로로 간다. 옆이 비었을 때만 옮기고, 달려오는 차 앞으로는 끼어들지 않는다
   if(t.sign>0){t.sign-=DT;if(t.sign<=0){if(clear(t,t.to))t.lane=t.to;else t.turn=0;}}else if(t.turn&&Math.abs(want-t.offset)<.5)t.turn=0;else if(!t.turn&&(t.next-=DT)<=0){t.next=5+any()*10;const to=t.lane+(any()<.5?-4:4);if(Math.abs(to)<=10&&!(g&&t.d>g.d-330&&t.d<g.d+40)&&clear(t,to)){t.to=to;t.turn=to>t.lane?-1:1;t.sign=1.1;}}
   let goal=t.base*(oneWay(t.d)?1:.68);for(const o of flow)if(o!==t&&o.on&&o.d>t.d&&o.d-t.d<20+(o.spec.long+t.spec.long)&&Math.abs(o.offset-t.offset)<2)goal=Math.min(goal,o.v-1.2);t.brake=goal<t.v-.6?1:0;
   t.v+=(goal-t.v)*DT*(t.brake?1.8:.8);const pull=Math.max(-1.6,Math.min(1.6,(want-t.offset)*.9));t.vo+=(pull-t.vo)*DT*3;t.d+=t.v*DT;t.offset=Math.max(-q.half+.6,Math.min(q.half-.6,t.offset+t.vo*DT));if(t.d>course.length-120){t.on=false;t.d=-999;continue;}
   const p=course.at(t.d);t.tx=p.tx;t.tz=p.tz;t.x=p.x-p.tz*t.offset;t.z=p.z+p.tx*t.offset;t.y=p.h;t.slope=p.slope;t.yaw=Math.atan2(p.tx,p.tz)-Math.atan2(t.vo,Math.max(8,t.v));t.vx=p.tx*t.v-p.tz*t.vo;t.vz=p.tz*t.v+p.tx*t.vo;}
  for(const c of live)for(const t of flow)if(t.on){const v=P.brush(c,t);if(v>1){t.rock=Math.min(1,v*.07);t.side=c.offset>t.offset?-1:1;}if(v>1&&c.isPlayer)race.news.push(['bump',v,(c.x+t.x)/2,(c.z+t.z)/2]);}
  // 앞차 뒤에 바짝 붙으면 바람이 막혀 부스터가 빨리 찬다. 아슬아슬하게 스쳐 지나가도 조금 찬다
  const c=player;let tail=false;if(!c.finish&&c.speed>20)for(const o of [...live,...flow]){if(o===c||o.on===false)continue;const gap=o.d-c.d,side=Math.abs(o.offset-c.offset);if(gap>3&&gap<26&&side<1.7)tail=true;if(o.base&&!o.close&&gap<0){o.close=1;if(gap>-6&&side<3.1&&c.along-o.v>12){c.boost=Math.min(1,c.boost+.07);race.news.push(['near',side]);}}}
  c.draft=Math.max(0,Math.min(1,(c.draft||0)+DT*(tail?2.2:-2.6)));c.push=1+.16*c.draft;c.boost=Math.min(1,c.boost+DT*.12*c.draft);
  const g=course.gate;if(g&&!race.passed&&c.d>g.d+g.long/2){race.passed=1;c.boost=Math.min(1,c.boost+.2);race.news.push(['gate',0]);}}
 function tick(input){
  if(race.phase==='count'){race.count-=DT;if(race.count<=0)race.phase='race';return;}
  race.time+=DT;
  for(const c of live){
   if(c.finish){P.step(c,STILL,course,DT);if(c.speed<0){c.vx=c.vz=0;}continue;}
   if(!c.isPlayer){const gap=player.finish?0:c.d-player.d;c.hold=c.push=c.pace*Math.max(near.down,Math.min(near.up,1-gap*near.k));c.boost=Math.min(1,c.boost+DT*.08); // 드리프트 대신 부스트가 조금씩 찬다
    P.step(c,P.aiInput(c,course,.9,live),course,DT);
    c.stuck=c.speed<2?c.stuck+DT:0;if(c.stuck>2.5)P.reset(c,course);
   }else P.step(c,input,course,DT);
   if(c.d>=course.finish){c.finish=race.time;if(c.isPlayer)race.phase='done';}
   // 바퀴 기록: 출발 신호나 앞 바퀴 끝부터 결승선까지
   if(c.isPlayer&&race.laps.length<course.laps&&(c.finish||c.d>=course.start+(race.laps.length+1)*course.lap)){race.laps.push(race.time-from);from=race.time;}
  }
  P.collide(live);if(flow)drive();
  if(player.along<-3)back+=DT;else back=0;race.wrongWay=back>.7&&!player.finish;
 }
 function update(given,dt){const input={...STILL,brake:0,...given};bank+=Math.min(.1,Math.max(0,dt));while(bank>=DT-1e-9){bank-=DT;tick(input);}}
 // 그랑프리: 포기한 차는 길에서 빠지고, 남은 상대는 추정하지 않고 끝까지 달려 순위를 정한다. 다 정해지면 참
 const out=list=>{for(const c of list)c.dnf=true;live=cars.filter(c=>!c.dnf);};
 function retire(){out([player]);race.phase='done';}
 function settle(n){for(;;){const left=live.filter(c=>!c.finish);if(!left.length)return true;if(race.time>Math.max(course.pace[0]*1.6,player.finish+30)){out(left);return true;}if(n--<=0)return false;tick(STILL);}}
 const sorted=()=>[...cars].sort((a,b)=>a.finish&&b.finish?a.finish-b.finish:a.finish?-1:b.finish?1:b.d-a.d);
 function rank(){return sorted().indexOf(player)+1;}
 function results(){return sorted().map((c,i)=>({rank:i+1,spec:c.spec,isPlayer:c.isPlayer,time:c.finish||race.time+(course.finish-c.d)/(c.goal?(course.finish-course.start)/c.goal:28),done:!!c.finish}));}
 return race;
}
return {makeRace,mates,HOLD,DT};
});
