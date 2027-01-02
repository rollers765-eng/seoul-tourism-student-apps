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
  P.collide(live);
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
