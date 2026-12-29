/* 경주 진행: 카운트다운, 순위, 완주, 역주행 */
(function(root,make){const N=typeof module==='object',M=make(N?require('./physics.js'):root.RallyPhysics);if(N)module.exports=M;else root.RallyRace=M;})(typeof globalThis==='object'?globalThis:this,function(P){
'use strict';
const DT=1/120,SKILL=[.54,.7,.8],PACE=[.88,.97,1],ASSIST=[1,.6,.3],STILL={steer:0,throttle:0,brake:1,hand:false,boost:false};
function makeRace({course,carIndex=0,mode='race',level=1,pick=()=>0}){
 // 상대 일곱 대. pick이 난수면 판마다 다른 차가 나온다
 const rest=P.CARS.map((_,i)=>i).filter(i=>i!==carIndex),order=mode==='race'?Array.from({length:7},()=>rest.splice(Math.floor(pick()*rest.length),1)[0]):[];order.splice(mode==='race'?5:0,0,carIndex); // 6번째 자리에서 출발
 const cars=order.map((n,k)=>{const lane=k%2?3:-3,c=P.makeCar(P.CARS[n],course,mode==='race'?course.start-7-k*5.5:course.start-7,mode==='race'?lane:0);
  c.index=n;c.isPlayer=n===carIndex;c.lane=((k*37)%5-2)*.5;c.skill=SKILL[level]*course.rival[level]*(1+((n*29)%7-3)*.009);c.finish=0;return c;});
 const player=cars.find(c=>c.isPlayer);player.assist=mode==='time'?.6:ASSIST[level];let bank=0,back=0,from=0;
 const race={course,cars,player,mode,level,phase:'count',count:3.4,time:0,wrongWay:false,laps:[],update,rank,results,get lap(){return Math.max(1,Math.min(course.laps,Math.floor((player.d-course.start)/course.lap)+1));}};
 function tick(input){
  if(race.phase==='count'){race.count-=DT;if(race.count<=0)race.phase='race';return;}
  race.time+=DT;
  for(const c of cars){
   if(c.finish){P.step(c,STILL,course,DT);if(c.speed<0){c.vx=c.vz=0;}continue;}
   if(!c.isPlayer){const gap=player.finish?0:c.d-player.d;c.push=PACE[level]*Math.max(.92,Math.min(1.07,1-gap*.0007));
    P.step(c,P.aiInput(c,course,c.skill,cars),course,DT);
    c.stuck=c.speed<2?c.stuck+DT:0;if(c.stuck>2.5)P.reset(c,course);
   }else P.step(c,input,course,DT);
   if(c.d>=course.finish){c.finish=race.time;if(c.isPlayer)race.phase='done';}
   // 바퀴 기록: 출발 신호나 앞 바퀴 끝부터 결승선까지
   if(c.isPlayer&&race.laps.length<course.laps&&(c.finish||c.d>=course.start+(race.laps.length+1)*course.lap)){race.laps.push(race.time-from);from=race.time;}
  }
  P.collide(cars);
  if(player.along<-3)back+=DT;else back=0;race.wrongWay=back>.7&&!player.finish;
 }
 function update(given,dt){const input={...STILL,brake:0,...given};bank+=Math.min(.1,Math.max(0,dt));while(bank>=DT-1e-9){bank-=DT;tick(input);}}
 const sorted=()=>[...cars].sort((a,b)=>a.finish&&b.finish?a.finish-b.finish:a.finish?-1:b.finish?1:b.d-a.d);
 function rank(){return sorted().indexOf(player)+1;}
 function results(){return sorted().map((c,i)=>({rank:i+1,spec:c.spec,isPlayer:c.isPlayer,time:c.finish||race.time+(course.finish-c.d)/28,done:!!c.finish}));}
 return race;
}
return {makeRace,SKILL,PACE,DT};
});
