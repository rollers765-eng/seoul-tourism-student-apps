// 서광 랠리: 사람 흉내(서툰·보통·잘함) × 난이도 × 저장된 기록으로 경주해 등수와 1등과의 차이를 잰다. 값이 맞는지 보는 시험이 아니라 손으로 재는 도구다.
// node tests/measure-rally-gap.cjs [코스 번호 0~6, 쉼표로] [판 수]
// 읽는 법: 보1121(-0.6)은 보통 난이도 네 판에서 1, 1, 2, 1등, 평균 0.6초 앞섬. 밖은 길 밖에 있던 시간, 벽은 세게 부딪힌 횟수
const [,,which='0,1,2,3,4,5,6',NN='4']=process.argv,R=require('path').join(__dirname,'../seogwang-rally/js/'),P=require(R+'physics.js'),C=require(R+'course.js'),RC=require(R+'race.js'),DT=1/60;
const idle={steer:0,throttle:0,brake:0,hand:false,boost:false},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),seed=n=>{let z=n;return()=>((z=z*16807%2147483647)/2147483647);};
const KIND={서툰:{delay:.26,risk:1.45,drift:0,miss:.035,useBoost:.3,need:.55,wob:.16},보통:{delay:.19,risk:1.28,drift:.5,miss:.012,useBoost:.7,need:.35,wob:.08},잘함:{delay:.11,risk:1.18,drift:1,miss:0,useBoost:1,need:.2,wob:.03}};
// 손가락으로 톡톡 누르는 운전: 벌어진 만큼 오래 누른다. 늦게 반응하고, 가끔 굽이를 놓치고, 길 밖에 나가면 천천히 돌아온다
function drv(course,o,rnd){const q=[];let t=0,next=0,cur={...idle,throttle:1},try1=false,bend=false,miss=0,ph=0,wob=0,lost=0;const step=.05;return c=>{t+=DT;
 if(t>=next){next=t+step;ph=(ph+step/.2)%1;wob+=(rnd()-.5)*o.wob*.6-wob*.06;const p0=course.at(c.d),off=Math.abs(c.offset)>p0.half+.3,look=off?7+c.speed*.25:8+c.speed*.48,p=course.at(c.d+look),a=Math.atan2(p.x-c.x,p.z-c.z),mv=c.speed>6?Math.atan2(c.vx,c.vz):c.yaw,body=wrap(a-c.yaw);let e=wrap(a-mv)*.6+body*.4+wob;let k=0;for(let s=8;s<50;s+=4)k=Math.max(k,Math.abs(course.at(c.d+s).curve));
  const big=Math.abs(e)>.17;if(big&&!bend)try1=rnd()<o.drift;bend=big||!!c.skid;if(miss>0)miss-=step;else if(k>.01&&rnd()<o.miss)miss=.35;
  const u=Math.min(1,Math.abs(e)*(3.2)+(Math.abs(e)>.05?.12:0));let steer=u>ph?(e<0?1:-1):0;if(c.skid&&Math.abs(e)>.05)steer=e<0?1:-1;if(miss>0)steer=0;
  lost=c.speed<3&&t>4?lost+step:0;const limit=Math.sqrt(19/Math.max(.004,k)),turned=Math.abs(body)>1.1&&c.speed>6,brake=(c.speed>limit*o.risk&&miss<=0)||turned||(off&&c.speed>24)?1:0;
  q.push([t+o.delay,lost>1.2?{...idle,brake:1,steer:-steer}:{steer,throttle:brake?0:1,brake,hand:!off&&try1&&steer!==0&&(big||(c.skid&&Math.abs(e)>.06))&&c.speed>12&&!brake,boost:!off&&c.boost>.25&&k<.014&&(c.boosting||rnd()<o.useBoost*.25)}]);if(lost>2.6)lost=0;}
 while(q.length&&q[0][0]<=t)cur=q.shift()[1];return cur;};}
module.exports={drv,KIND,seed,P,C,RC,idle,DT};if(require.main!==module)return;
const OLDBEST={school:47,alley:70,grand:115,meadow:84,skyport:127,store:99,jeju:144};const N=+NN,avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
for(const n of which.split(',').map(Number)){const course=C.makeCourse(n);console.log('['+course.id+']');
 for(const nm in KIND){ // 혼자 달린 기록
  const solo=[];for(let i=0;i<3;i++){const r=RC.makeRace({course,carIndex:[0,2,9][i],mode:'time',level:1}),key=drv(course,KIND[nm],seed(i*31+7));while(r.phase!=='done'&&r.time<300)r.update(r.phase==='race'?key(r.player):idle,DT);solo.push(r.time);}
  const row=[nm,'혼자 '+avg(solo).toFixed(1)];
  for(const [bn,best] of [['새기기',0],['요즘',avg(solo)],['옛최고',-OLDBEST[course.id]]])for(const lv of [0,1,2]){const rk=[],gp=[],gr=[],ht=[];for(let i=1;i<=N;i++){const r=RC.makeRace({course,carIndex:[0,2,9,4][i%4],mode:'race',level:lv,best:Math.max(0,best),old:Math.max(0,-best),pick:seed(i*77)}),key=drv(course,KIND[nm],seed(i*13+lv));let g=0,h=0,was=0;while(r.phase!=='done'&&r.time<300){r.update(r.phase==='race'?key(r.player):idle,DT);const c=r.player;if(c.hit>3&&!was)h++;was=c.hit>3;if(Math.abs(c.offset)>course.at(c.d).half+.6)g+=DT;}
    rk.push(r.rank());gr.push(g);ht.push(h);const me=r.player.finish||r.time,o=r.cars.filter(c=>!c.isPlayer);let f=Math.min(...o.map(c=>c.finish||1e9));if(f>1e8){r.settle(20000);f=Math.min(...o.map(c=>c.finish||1e9));}gp.push(me-f);}
   row.push(`${lv?'':bn+' '}${['쉬','보','어'][lv]}${rk.join('')}(${avg(gp)>0?'+':''}${avg(gp).toFixed(1)})`);if(lv===1&&!best)row.push(`밖${avg(gr).toFixed(1)}s벽${avg(ht).toFixed(0)}`);}
  console.log(row.join(' | '));}}
