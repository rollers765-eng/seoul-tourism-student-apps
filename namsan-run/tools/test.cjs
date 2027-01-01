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
// 도장은 모두 길 위에 있다
for(const s of C.SPOTS)assert(Math.abs(s.o)<c.at(s.d).half-1&&s.d>c.start&&s.d<c.finish,s.name);
assert(G.unpack(guide).time>120);console.log('모두 맞음');
