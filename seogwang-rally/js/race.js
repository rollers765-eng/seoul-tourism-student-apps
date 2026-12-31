/* 경주 진행: 카운트다운, 순위, 완주, 역주행 */
(function(root,make){const N=typeof module==='object',M=make(N?require('./physics.js'):root.RallyPhysics);if(N)module.exports=M;else root.RallyRace=M;})(typeof globalThis==='object'?globalThis:this,function(P){
'use strict';
const DT=1/120,HOLD=[.8,.9,1,1.1,1.2,1.3,1.4,1.55,1.7],LEVEL=[1.06,.985,.96],SPREAD=[.012,-.012,.03,0,.042,-.005,.02],ASSIST=[1,.6,.3],NEAR={k:.0007,up:1.05,down:.94},STILL={steer:0,throttle:0,brake:1,hand:false,boost:false};
// 상대는 플레이어의 최고 기록(best, 초)에 맞춰 달린다. 기록이 없으면 코스의 보통 기록을 쓴다.
// course.rival이 있으면 그 코스만 첫 판 기준(ref)이 더 빠르고, 플레이어와 벌어졌을 때 따라붙는 정도(k, up, down)가 다르다
// course.pace는 HOLD(접지력·힘·최고 속도 배율)마다 혼자 달린 완주 시간. AI 운전이나 길을 바꾸면 다시 잰다
function mates(course,level,best){const P=course.pace,n=P.length-1,ref=best>0?Math.max(P[n],Math.min(P[0],best)):P[course.rival?course.rival.ref:2];
 return SPREAD.map(x=>{const goal=Math.max(P[n],Math.min(P[0]*1.04,ref*LEVEL[level]*(1+x)));let i=0;while(i<n-1&&goal<P[i+1])i++;return {goal,hold:HOLD[i]+(HOLD[i+1]-HOLD[i])*(P[i]-goal)/(P[i]-P[i+1])};});}
function makeRace({course,carIndex=0,mode='race',level=1,best=0,pick=()=>0,roster=null}){
 // 상대 일곱 대. pick이 난수면 판마다 다른 차가 나온다
 const rest=P.CARS.map((_,i)=>i).filter(i=>i!==carIndex),order=roster?[...roster]:mode==='race'?Array.from({length:7},()=>rest.splice(Math.floor(pick()*rest.length),1)[0]):[];if(!roster)order.splice(mode==='race'?5:0,0,carIndex); // 6번째 자리에서 출발
 const cars=order.map((n,k)=>{const lane=k%2?3:-3,c=P.makeCar(P.CARS[n],course,mode==='race'?course.start-7-k*5.5:course.start-7,mode==='race'?lane:0);
  c.index=n;c.isPlayer=n===carIndex;c.lane=((k*37)%5-2)*.5;c.finish=0;return c;});
 const team=mates(course,level,best);cars.filter(c=>!c.isPlayer).forEach((c,k)=>Object.assign(c,{goal:team[k].goal,pace:team[k].hold}));
 const player=cars.find(c=>c.isPlayer);player.assist=mode==='time'?.6:ASSIST[level];const near=course.rival||NEAR;let bank=0,back=0,from=0,live=cars; // live: 포기하지 않은 차
 // Strongest contact per car and kind until the next rendered frame.
 const slots=Array.from({length:8*3},()=>({value:0,last:-10}));
function emit(c,kind,value,x,y,z,nx,nz,vt,id,other){
 if(race.phase==='count'||!(value>0))return;
 const owner=other?.isPlayer?other:c;
 const h=slots[cars.indexOf(owner)*3+({wall:0,pair:1,land:2})[kind]];
 if(value<=h.value||race.time-h.last<(kind==='land'?.04:.09))return;
 Object.assign(h,{c,other,kind,value,x,y,z,nx,nz,vt,id,time:race.time,
  me:!!owner.isPlayer,vx:c.vx,vz:c.vz,airTime:c.landed,lean:c.roll,pitch:c.pitch});
}
const events={
 clear(){for(const h of slots){h.value=0;h.last=-10}},
 drain(fn){
  for(const me of [false,true])for(const h of slots)if(h.value&&h.me===me){
   fn(h);h.last=h.time;h.value=0;
  }
 }
};
const race={events,course,cars,player,mode,level,phase:'count',count:3.4,time:0,wrongWay:false,laps:[],update,rank,results,retire,settle,get lap(){return Math.max(1,Math.min(course.laps,Math.floor((player.d-course.start)/course.lap)+1));}};
 function tick(input){
  if(race.phase==='count'){race.count-=DT;if(race.count<=0)race.phase='race';return;}
  race.time+=DT;
  for(const c of live){
   if(c.finish){P.step(c,STILL,course,DT,emit);if(c.speed<0){c.vx=c.vz=0;}continue;}
   if(!c.isPlayer){const gap=player.finish?0:c.d-player.d;c.hold=c.push=c.pace*Math.max(near.down,Math.min(near.up,1-gap*near.k));c.boost=Math.min(1,c.boost+DT*.08); // 드리프트 대신 부스트가 조금씩 찬다
    P.step(c,P.aiInput(c,course,.9,live),course,DT,emit);
    c.stuck=c.speed<2?c.stuck+DT:0;if(c.stuck>2.5)P.reset(c,course);
   }else P.step(c,input,course,DT,emit);
   if(c.d>=course.finish){c.finish=race.time;if(c.isPlayer)race.phase='done';}
   // 바퀴 기록: 출발 신호나 앞 바퀴 끝부터 결승선까지
   if(c.isPlayer&&race.laps.length<course.laps&&(c.finish||c.d>=course.start+(race.laps.length+1)*course.lap)){race.laps.push(race.time-from);from=race.time;}
  }
  P.collide(live,course,emit);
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
