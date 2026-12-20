// 서광 스카이런 (SeoulTourSkyrun, STS) v1 — 비행·코스·판정 규칙
// 화면과 무관한 순수 로직이라 브라우저와 Node 테스트에서 함께 씁니다.
// 좌표: x 동쪽(+), y 위(+), z 남쪽(+), 단위 m. yaw 0 = 북쪽(-z), 오른쪽으로 돌면 yaw 증가.
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SkyrunRules=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';

 // 직접 정한 값. 보고서와 PR 설명의 "직접 정한 값" 목록과 같습니다.
 const C=Object.freeze({
  DURATION:60,        // 제한 시간(초)
  INTRO:2.4,          // "서광 타워, 사랑합니다!" 자막 동안 자동 비행(초)
  BASE_SPEED:22,      // 기본 속도 m/s (약 79 km/h)
  BOOST_SPEED:34,     // 부스트 속도 m/s (약 122 km/h)
  SPEED_EASE:2.6,     // 속도 보간 계수
  MAX_ROLL:.78,       // 최대 날개 기울기(rad, 약 45°)
  ROLL_EASE:4.6,      // 기울기 보간 계수(입력을 떼면 이 속도로 수평 복귀)
  MAX_PITCH:.42,      // 최대 기수 각도(rad, 약 24°)
  PITCH_EASE:3.8,
  TURN_RATE:1.15,     // 기울기 1rad당 선회 속도(rad/s)
  INPUT_EASE:9,       // 키보드 입력 보간 계수
  RING_R:7,           // 링 반지름(m) — 이 안이면 통과
  CENTER_R:2.2,       // 정중앙 판정 반지름(m)
  MISS_R:30,          // 링 평면을 이 거리 안에서 지나쳤는데 링 밖이면 "놓침"
  MIN_ALT:5,          // 지면 위 최저 고도(m). 이보다 낮으면 체크포인트 복귀
  MAX_ALT:130,        // 최고 고도(m). 넘으면 더 오르지 않음
  BOUND:640,          // 캠퍼스 중심에서 이 거리를 벗어나면 체크포인트 복귀
  BOOST_DRAIN:.45,    // 부스트 게이지 소모(초당, 가득 찬 게이지로 약 2.2초)
  BOOST_FILL:.18,     // 부스트를 떼고 있을 때 회복(초당)
  CLOUD_SLOW:.58,     // 구름 충돌 시 속도 배율
  CLOUD_TIME:1.4,     // 구름 감속 시간(초)
  CLOUD_COOLDOWN:1.6,
  ITEM_R:4.5,         // 아이템 획득 반경(m)
  SAFE_TIME:1.2,      // 복귀 직후 무적 시간(초)
  BUILDING_MARGIN:1.2,
  PASS_PTS:100,       // 링 통과
  COMBO_PTS:20,       // 연속 정중앙 통과 콤보 1단계마다 추가
  CENTER_PTS:150,     // 정중앙 보너스
  TIME_BONUS:20,      // 마지막 링까지 통과했을 때 남은 1초당
  ITEM_PTS:{badge:50,cone:30}
 });

 const STAGES=['운동장','이루어짐 체육관','후문 붉은 벽돌길','본관 상공'];

 // 캠퍼스 배치: STR(str/world.js)의 양식화된 배치 좌표를 8배로 키워 씀.
 // temp:true 는 사진·기존 코드로 위치를 확인하지 못한 "임시 배치".
 const BUILDINGS=Object.freeze([
  {id:'main',name:'본관(사랑관)',x:0,z:113,w:117,d:27,h:20,wall:'#efe3c6',roof:'#7fa58d',band:'#55707e',floors:3},
  {id:'somang',name:'소망관',x:0,z:8,w:114,d:24,h:22,wall:'#f0dfb3',roof:'#628c94',band:'#698b96',floors:3},
  {id:'gym',name:'이루어짐 체육관',x:147,z:-100,w:50,d:62,h:24,wall:'#b25d48',roof:'#b6c1c2',band:'#536977',floors:2},
  {id:'faith',name:'믿음관',x:-23,z:-263,w:72,d:34,h:24,wall:'#ad675a',roof:'#b5a29b',band:'#86584b',floors:3},
  {id:'dining',name:'후생관',x:0,z:-336,w:64,d:30,h:22,wall:'#f3dcc0',roof:'#d5a452',band:'#a88b6a',floors:2},
  {id:'guam',name:'구암관',x:-100,z:137,w:40,d:29,h:20,wall:'#e6cdb2',roof:'#a83c2a',band:'#8a6f5c',floors:3},
  {id:'lab',name:'실습관',x:100,z:278,w:48,d:32,h:18,wall:'#dfe4da',roof:'#7d8f69',band:'#6f7f7a',floors:2},
  {id:'gateN',name:'후문 기둥',x:186,z:8,w:3,d:3,h:8,wall:'#b47665',roof:'#f4e2c0',temp:true,small:true},
  {id:'gateS',name:'후문 기둥',x:200,z:8,w:3,d:3,h:8,wall:'#b47665',roof:'#f4e2c0',temp:true,small:true}
 ]);

 // 후문 붉은 벽돌길(임시 배치): 후문에서 본관 동쪽으로 내려가는 길
 const BRICK_ROAD=Object.freeze([[232,-6],[193,8],[166,58],[122,96],[76,104]]);

 const START=Object.freeze({x:-170,y:42,z:30});
 const RING_POINTS=[
  [-112,40,-40,0],[-70,30,-100,0],[-10,20,-128,0],[55,26,-132,0],
  [108,46,-152,1],[147,40,-100,1],[196,32,-45,1],
  [194,20,6,2],[166,16,58,2],[122,18,96,2],
  [60,32,118,3],[0,38,113,3],[-66,44,96,3]
 ];
 const yawOf=(dx,dz)=>Math.atan2(dx,-dz);

 function buildCourse(){
  const pts=[START,...RING_POINTS.map(([x,y,z])=>({x,y,z}))];
  const rings=RING_POINTS.map(([x,y,z,stage],i)=>{
   const prev=pts[i],next=pts[i+2]||{x:x+(x-prev.x),z:z+(z-prev.z)};
   const a=yawOf(x-prev.x,z-prev.z),b=yawOf(next.x-x,next.z-z);
   const yaw=a+wrap(b-a)*.5; // 들어오는 방향과 나가는 방향의 가운데
   return {i,x,y,z,stage,yaw};
  });
  const clouds=[],items=[];
  for(let s=0;s<pts.length-1;s++){
   const p=pts[s],q=pts[s+1],dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len;
   const at=(t,off=0,dy=0)=>({x:p.x+dx*t+nx*off,y:p.y+(q.y-p.y)*t+dy,z:p.z+dz*t+nz*off});
   const cloudy=s%2===1;
   if(cloudy){clouds.push({...at(.5,s%4===1?11:-11,4),r:7});items.push(at(.24),at(.8));}
   else items.push(at(.5));
  }
  items.forEach((it,k)=>{it.kind=k%3===1?'cone':'badge';it.id=k;});
  const startYaw=yawOf(RING_POINTS[0][0]-START.x,RING_POINTS[0][2]-START.z);
  return Object.freeze({start:{...START,yaw:startYaw},rings,clouds,items});
 }

 const COURSE=buildCourse();

 function wrap(a){while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;}
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const ease=(rate,dt)=>1-Math.exp(-rate*dt);

 // 북쪽 국사봉 방향으로만 올라가는 지형. 캠퍼스 안은 평지.
 function groundHeight(x,z){
  const north=Math.max(0,-z-380);
  const west=Math.max(0,-x-360);
  return north*.36+west*.22;
 }

 function hitBuilding(p,margin=C.BUILDING_MARGIN){
  for(const b of BUILDINGS){
   if(Math.abs(p.x-b.x)<=b.w/2+margin&&Math.abs(p.z-b.z)<=b.d/2+margin&&p.y<=b.h+margin)return b;
  }
  return null;
 }

 function forward(yaw,pitch){
  const c=Math.cos(pitch);
  return {x:Math.sin(yaw)*c,y:Math.sin(pitch),z:-Math.cos(yaw)*c};
 }

 function createFlight(){
  const s=COURSE.start;
  return {
   phase:'intro',clock:0,time:C.DURATION,
   pos:{x:s.x,y:s.y,z:s.z},yaw:s.yaw,pitch:0,roll:0,speed:C.BASE_SPEED,
   boost:1,boosting:false,slow:0,cloudCooldown:0,safe:0,
   input:{turn:0,climb:0,boost:false},axis:{turn:0,climb:0},
   next:0,ringState:COURSE.rings.map(()=>null),
   checkpoint:{x:s.x,y:s.y,z:s.z,yaw:s.yaw},
   score:0,combo:0,bestCombo:0,passed:0,centers:0,missed:0,
   items:COURSE.items.map(()=>false),itemPts:0,clouds:0,respawns:0,timeBonus:0,endReason:null
  };
 }

 function setInput(state,input){
  const i=state.input;
  if('turn' in input)i.turn=clamp(+input.turn||0,-1,1);
  if('climb' in input)i.climb=clamp(+input.climb||0,-1,1);
  if('boost' in input)i.boost=!!input.boost;
 }

 // 화면 회전·탭 전환·창 크기 변경·일시정지 때 남은 입력을 모두 지웁니다.
 function resetInput(state){
  state.input={turn:0,climb:0,boost:false};
  state.axis={turn:0,climb:0};
  state.boosting=false;
 }

 function respawn(state,reason,events){
  const c=state.checkpoint;
  state.pos={x:c.x,y:Math.max(c.y,groundHeight(c.x,c.z)+24),z:c.z};
  state.yaw=c.yaw;state.pitch=0;state.roll=0;state.speed=C.BASE_SPEED;state.slow=0;
  state.safe=C.SAFE_TIME;state.combo=0;state.respawns++;
  events.push({type:'respawn',reason});
 }

 // 다음 링(와 그다음 링)의 평면을 이번 프레임에 지났는지 확인
 function crossRing(ring,a,b){
  const nx=Math.sin(ring.yaw),nz=-Math.cos(ring.yaw);
  const sa=(a.x-ring.x)*nx+(a.z-ring.z)*nz,sb=(b.x-ring.x)*nx+(b.z-ring.z)*nz;
  if(!(sa<0&&sb>=0))return null;
  const t=sa/(sa-sb),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,z=a.z+(b.z-a.z)*t;
  return Math.hypot(x-ring.x,y-ring.y,z-ring.z);
 }

 function judgeRing(state,index,offset,events){
  const ring=COURSE.rings[index];
  if(offset<=C.RING_R){
   const center=offset<=C.CENTER_R;
   state.combo=center?state.combo+1:0;state.bestCombo=Math.max(state.bestCombo,state.combo);state.passed++;
   if(state.ringState[index]==='miss')state.missed--;
   let pts=C.PASS_PTS+C.COMBO_PTS*Math.max(0,state.combo-1);
   if(center){state.centers++;pts+=C.CENTER_PTS;}
   state.score+=pts;state.ringState[index]=center?'center':'pass';
   state.checkpoint={x:ring.x,y:ring.y,z:ring.z,yaw:ring.yaw};
   events.push({type:'ring',index,center,points:pts,combo:state.combo,offset});
  }else{
   if(state.ringState[index]!=='miss')state.missed++;
   state.combo=0;state.ringState[index]='miss';
   const retry=index===COURSE.rings.length-1;
   events.push({type:'miss',index,offset,retry});
   if(retry)return;
  }
  state.next=index+1;
  if(state.next<COURSE.rings.length&&COURSE.rings[state.next].stage!==ring.stage)
   events.push({type:'stage',stage:COURSE.rings[state.next].stage,name:STAGES[COURSE.rings[state.next].stage]});
 }

 function finish(state,reason,events){
  if(state.phase==='done')return;
  if(reason==='course'){state.timeBonus=Math.ceil(state.time)*C.TIME_BONUS;state.score+=state.timeBonus;}
  state.phase='done';state.endReason=reason;
  events.push({type:'end',reason});
 }

 function step(state,dt){
  const events=[];
  if(state.phase==='done'||!(dt>0))return events;
  dt=Math.min(dt,.1);
  state.clock+=dt;
  if(state.phase==='intro'){
   if(state.clock>=C.INTRO){state.phase='play';events.push({type:'unlock'},{type:'stage',stage:0,name:STAGES[0]});}
  }else{
   state.time=Math.max(0,state.time-dt);
  }
  const live=state.phase==='play';
  const raw=live?state.input:{turn:0,climb:0,boost:false};
  const k=ease(C.INPUT_EASE,dt);
  state.axis.turn+=(raw.turn-state.axis.turn)*k;
  state.axis.climb+=(raw.climb-state.axis.climb)*k;
  state.roll+=(state.axis.turn*C.MAX_ROLL-state.roll)*ease(C.ROLL_EASE,dt);
  state.pitch+=(state.axis.climb*C.MAX_PITCH-state.pitch)*ease(C.PITCH_EASE,dt);
  state.yaw=wrap(state.yaw+state.roll*C.TURN_RATE*dt);

  state.boosting=live&&raw.boost&&state.boost>0;
  if(state.boosting)state.boost=Math.max(0,state.boost-C.BOOST_DRAIN*dt);
  else if(!raw.boost)state.boost=Math.min(1,state.boost+C.BOOST_FILL*dt);
  state.slow=Math.max(0,state.slow-dt);state.cloudCooldown=Math.max(0,state.cloudCooldown-dt);state.safe=Math.max(0,state.safe-dt);
  let target=state.boosting?C.BOOST_SPEED:C.BASE_SPEED;
  if(state.slow>0)target*=C.CLOUD_SLOW;
  const rate=state.slow>0?C.SPEED_EASE*3:C.SPEED_EASE;
  state.speed+=(target-state.speed)*ease(rate,dt);

  const f=forward(state.yaw,state.pitch),a={...state.pos};
  const b={x:a.x+f.x*state.speed*dt,y:Math.min(C.MAX_ALT,a.y+f.y*state.speed*dt),z:a.z+f.z*state.speed*dt};
  state.pos=b;

  if(live){
   // 링 판정: 다음 링, 혹은 다음 링을 건너뛰고 그다음 링을 통과한 경우
   for(let j=state.next;j<Math.min(state.next+2,COURSE.rings.length);j++){
    const off=crossRing(COURSE.rings[j],a,b);
    if(off===null||off>C.MISS_R)continue;
    if(j>state.next){
     if(off>C.RING_R)continue;
     judgeRing(state,state.next,Infinity,events);
    }
    judgeRing(state,j,off,events);
    break;
   }
   for(let i=0;i<COURSE.items.length;i++){
    if(state.items[i])continue;const it=COURSE.items[i];
    if(Math.hypot(b.x-it.x,b.y-it.y,b.z-it.z)<=C.ITEM_R){
     state.items[i]=true;const pts=C.ITEM_PTS[it.kind];state.score+=pts;state.itemPts+=pts;
     events.push({type:'item',index:i,kind:it.kind,points:pts});
    }
   }
   if(state.cloudCooldown<=0)for(const cl of COURSE.clouds){
    if(Math.hypot(b.x-cl.x,b.y-cl.y,b.z-cl.z)<=cl.r){
     state.slow=C.CLOUD_TIME;state.cloudCooldown=C.CLOUD_COOLDOWN;state.clouds++;
     const broke=state.combo>0;state.combo=0;
     events.push({type:'cloud',broke});break;
    }
   }
   if(state.safe<=0){
    const ground=groundHeight(b.x,b.z);
    if(b.y<ground+C.MIN_ALT)respawn(state,'low',events);
    else if(hitBuilding(b))respawn(state,'building',events);
    else if(Math.hypot(b.x,b.z)>C.BOUND)respawn(state,'bounds',events);
   }
   if(state.next>=COURSE.rings.length)finish(state,'course',events);
   else if(state.time<=0)finish(state,'time',events);
  }
  return events;
 }

 function result(state){
  return {score:state.score,passed:state.passed,total:COURSE.rings.length,centers:state.centers,
   bestCombo:state.bestCombo,missed:state.missed,itemPts:state.itemPts,timeBonus:state.timeBonus,
   clouds:state.clouds,respawns:state.respawns,reason:state.endReason};
 }

 // 기기 최고 기록(localStorage). storage 를 넘기면 테스트에서도 씁니다.
 // 클래식 2D 는 sts-best-v1(JSON), 3D 는 sts-best-3d-rings-v1(정수)에 각자의 최고를 남기고,
 // 화면에 보여 주는 「내 최고」 는 두 기록 중 큰 값(overallBestScore) 하나로 통일합니다.
 const BEST_KEY='sts-best-v1';
 const BEST_KEY_3D='sts-best-3d-rings-v1';
 function readBest(storage){
  try{const v=JSON.parse(storage.getItem(BEST_KEY)||'null');return v&&Number.isFinite(v.score)?v:null;}catch{return null;}
 }
 function read3dBest(storage){
  try{const v=Number(storage.getItem(BEST_KEY_3D));return Number.isSafeInteger(v)&&v>0?v:0;}catch{return 0;}
 }
 function overallBestScore(storage){
  const classic=readBest(storage),c=classic&&classic.score>0?classic.score:0;
  return Math.max(c,read3dBest(storage));
 }
 function saveBest(storage,res,now=Date.now()){
  const prev=readBest(storage);
  if(prev&&prev.score>=res.score)return {best:prev,isNew:false};
  const best={score:res.score,passed:res.passed,centers:res.centers,bestCombo:res.bestCombo,at:now};
  try{storage.setItem(BEST_KEY,JSON.stringify(best));}catch{}
  return {best,isNew:true};
 }

 return {C,STAGES,BUILDINGS,BRICK_ROAD,COURSE,groundHeight,hitBuilding,forward,wrap,clamp,
  createFlight,setInput,resetInput,step,result,readBest,saveBest,BEST_KEY,BEST_KEY_3D,read3dBest,overallBestScore};
});
