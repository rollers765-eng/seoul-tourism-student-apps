// 화면 없이 처음부터 끝까지: node tools/test.cjs
const assert=require('assert'),C=require('../js/course.js'),P=require('../js/lib/physics.js'),R=require('../js/lib/race.js'),G=require('../js/ghost.js'),W=require('../js/rewind.js'),guide=require('../js/guide.js');
const c=C.makeCourse(),drive=(race,dt,on)=>{let n=0;while(race.phase!=='done'&&n++<30000){if(!on||!on(race))race.update(race.phase==='race'?P.aiInput(race.player,c,.9,race.cars):{},dt);}return race;};
// 유령차 기록: 담았다가 풀어도 같은 길이고, 완주한 시각에 결승선에 있다
{const rec=G.recorder(),race=R.makeRace({course:c,mode:'time',carIndex:3});drive(race,1/60,r=>{rec.add(r.time,r.player);});const t=race.player.finish,g=G.unpack(JSON.parse(JSON.stringify(G.pack(rec.rows,{time:t,car:'x'}))));assert(t>100&&t<170,'완주 '+t);const p=G.player(g),a=p.at(t-.05);assert(Math.abs(a.d-c.finish)<12);assert(Math.abs(p.when(3000)-rec.rows.findIndex(r=>r[4]>=3000)*.1)<.2);assert.equal(G.unpack({v:1,time:3,s:'1,2;x'}),null);assert.equal(G.unpack({}),null);console.log('유령차 확인: 완주',t.toFixed(2));}
// 되감기: 3.6초 앞으로 돌아가고 2초가 더해지며, 세 번까지만 된다
{const race=R.makeRace({course:c,mode:'time',carIndex:3}),rec=G.recorder(),t=W.make(race);let d0=0,t0=0,used=0,cut=null;t.done=at=>{cut=at;rec.cut(at);};
 drive(race,1/60,r=>{if(t.step(1/60)){if(!t.running){assert(r.player.d<d0-20,'뒤로 감');assert(Math.abs(r.time-(t0-3.6+2))<.15,'시간 '+(r.time-t0));assert(Math.abs(rec.rows.length*.1-cut)<.11);}return true;}if(r.phase==='race'){rec.add(r.time,r.player);t.record(1/60);if(used<5&&r.time>20+used*15){used++;d0=r.player.d;t0=r.time;assert.equal(t.start(),used<=3);if(used<=3)return true;}}});
 assert.equal(t.used,3);assert(race.player.finish>0);console.log('되감기 확인: 세 번 쓰고 완주',race.player.finish.toFixed(2));}
// 여덟 대 시합
for(const level of [0,1,2]){const race=R.makeRace({course:c,mode:'race',carIndex:2,level,pick:()=>.4});drive(race,1/60);assert.equal(race.cars.length,8);console.log('난이도',level,'내 순위',race.rank(),race.player.finish.toFixed(1),race.results().map(r=>r.time.toFixed(0)).join(' '));}
// 갈림길: 셋 다 달려 들어갔다 나오고, 진행은 거꾸로 가거나 크게 건너뛰지 않으며, 순위와 되돌아오기, 되감기가 그 길에서도 맞다
for(const F of c.forks){const race=R.makeRace({course:c,mode:'time',carIndex:0}),k=race.player;k.plan=c.forks.map(w=>w===F?w.no:0);let was=k.d,seen=0,jump=0,other=0;drive(race,1/60,()=>{if(race.phase==='race'){jump=Math.max(jump,k.d-was);assert(k.d-was>-2,F.id+' 뒤로 '+(k.d-was));was=k.d;if(k.way===F.no)seen++;else if(k.way)other++;}});assert(k.finish>0&&seen>60&&!other,F.id);assert(jump<9,F.id+' 건너뜀 '+jump);
 const m=P.makeCar(P.CARS[0],c,F.a+20,0),a=F.along(F.len*.5);Object.assign(m,{x:a.x,z:a.z,d:a.d,way:F.no,i:F.base+Math.round(F.len*.25),speed:0,offset:2});P.reset(m,c);assert(m.way===F.no&&Math.abs(m.d-a.d)<8&&Math.abs(m.offset)<1,F.id+' 되돌아오기');
 for(let d=F.a+2;d<F.b-2;d+=7){const q=c.at(d,F.no),n=c.nearest(q.x,q.z,F.base+Math.round(q.s/2));assert(Math.abs(n.d-d)<4,F.id+' 거리 '+d+' '+n.d);}
 const r2=R.makeRace({course:c,mode:'race',carIndex:2,level:1,pick:()=>.3}),[x,y]=[r2.player,r2.cars.find(q=>!q.isPlayer)];for(const q of r2.cars)q.d=10;const mid=(F.a+F.b)/2;x.d=mid;x.way=F.no;y.d=mid+5;y.way=0;assert.equal(r2.rank(),2);y.d=mid-5;assert.equal(r2.rank(),1);}
{const race=R.makeRace({course:c,mode:'time',carIndex:0}),k=race.player,F=c.forks[1],t=W.make(race);k.plan=[0,F.no,0];let used=0,in0=0;drive(race,1/60,r=>{if(t.step(1/60)){if(!t.running)in0=k.way;return true;}if(r.phase==='race'){t.record(1/60);if(!used&&k.way===F.no&&k.d>F.a+500){used=1;t.start();}}});assert(used&&in0===F.no&&k.finish>0,'갈림길 되감기');}
{const n=c.forks.map(()=>0);for(const pk of [.05,.3,.6,.9]){const r=R.makeRace({course:c,mode:'race',carIndex:2,level:1,pick:()=>pk});c.forks.forEach((F,j)=>{const m=r.cars.filter(q=>q.plan&&q.plan[j]).length;assert.equal(m,3);n[j]++;});}console.log('갈림길 확인:',c.forks.map(F=>F.name).join(', '));}
// 도장은 모두 길 위에 있다
for(const s of C.SPOTS)assert(Math.abs(s.o)<c.at(s.d).half-1&&s.d>c.start&&s.d<c.finish,s.name);
// 소리: 차마다 제 엔진이 하나씩 있고, 고리는 이어지며 너무 크지 않다
{const M=require('../js/lib/motor.js'),CARS=require('../js/garage.js');const own=new Set(CARS.map(c=>c.engine));if(own.size!==CARS.length||[...own].some(k=>!M.ENGINES[k]))throw Error('엔진 소리가 겹치거나 없음');for(const k of ['retro','ten','bus']){const o=M.loop(M.ENGINES[k],.62,1);if(!o.data.every(v=>Math.abs(v)<=1))throw Error('엔진 고리가 너무 큼 '+k);}}
assert(G.unpack(guide).time>120);console.log('모두 맞음');
