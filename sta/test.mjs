import assert from 'node:assert/strict';
import {Sim,schedule,replay,weekKey,AIR,FPS,END,nickname} from './core.mjs';
const weekly=weekKey(Date.parse('2026-12-06T14:59:59Z'));
assert.equal(weekly,'2026-W49');
assert.equal(weekKey(Date.parse('2026-12-06T15:00:00Z')),'2026-W50');
assert.equal(weekKey(Date.parse('2027-01-01T00:00:00Z')),'2026-W53');
assert.deepEqual(schedule(weekly),schedule(weekly));assert.notDeepEqual(schedule(weekly),schedule('2026-W50'));
for(let w=1;w<=53;w++){
 const tag='2026-W'+String(w).padStart(2,'0'),s=new Sim(tag);
 const due=s.plan.filter(p=>p.kind==='in').map(p=>p.when+AIR[p.type].approach*FPS);
 for(let i=1;i<due.length;i++)assert.ok(due[i]-due[i-1]>=7*FPS);
 while(!s.done){s.advance();
  const p=s.air.find(a=>a.state==='hold');
  const imminent=Math.min(Infinity,...s.air.filter(a=>a.state==='approach').map(a=>s.eta(a)));
  if(p&&imminent>AIR[p.type].take+1&&!s.air.some(a=>a.state==='take'||a.state==='land'||(a.state==='taxiin'&&a.y<322)))s.command(p.id,'take');
 }
 assert.equal(s.done,'success',tag);assert.ok(s.clear>=12);assert.equal(replay(tag,s.log).score,s.score);
}
const late=new Sim(weekly);while(late.tick<18*FPS)late.advance();
assert.equal(late.command(2,'around'),false);
let a=late.air.find(p=>p.kind==='out');assert.equal(late.command(a.id,'take'),true);
while(!late.done&&late.tick<24*FPS)late.advance();
assert.equal(late.done,'crash');
const turn=new Sim(weekly);while(turn.tick<10*FPS)turn.advance();
assert.equal(turn.command(2,'around'),true);
while(turn.air.find(p=>p.id===2)?.state==='around'&&turn.tick<90*FPS)turn.advance();
assert.equal(turn.air.find(p=>p.id===2).state,'approach');
const stall=new Sim(weekly);while(stall.tick<52*FPS)stall.advance();assert.ok(stall.penalty>=30);
assert.equal(replay(weekly,[[1,1,'take']]),null);assert.equal(replay(weekly,[[END,1,'take']]),null);
assert.equal(nickname('＜svg＞'),null);assert.equal(nickname('씨발'),null);assert.equal(nickname('타워7'),'타워7');
console.log('53 schedules, ISO/KST boundary, playable full runs, replay parity, collision, go-around, late commit and delay passed.');

// Queue follows a single shared taxiway, and aircraft advance continuously.
const queue=new Sim(weekly);
queue.plan=[{id:1,kind:'out',type:2,when:1},{id:2,kind:'out',type:2,when:50},{id:3,kind:'out',type:0,when:100}];
for(let i=0;i<FPS*25;i++)queue.advance();
const waiting=queue.air.filter(p=>p.state==='hold'||p.state==='taxi').sort((a,b)=>a.lane-b.lane);
assert.equal(waiting.length,3);assert.equal(waiting.filter(p=>p.state==='hold').length,1);
for(let i=1;i<waiting.length;i++)assert.ok(waiting[i].lane-waiting[i-1].lane>=46.99);
const leader=waiting[0],follower=waiting[1];
assert.equal(queue.command(follower.id,'lineup'),false);
assert.equal(queue.command(leader.id,'lineup'),true);
const followBefore=[follower.x,follower.y];
for(let i=0;i<26;i++){queue.advance();assert.equal(leader.x,225);}
assert.equal(leader.state,'lineup');assert.ok(leader.y<385&&leader.y>=310);
assert.ok(Math.hypot(follower.x-followBefore[0],follower.y-followBefore[1])<=50);
while(leader.state==='lineup')queue.advance();
assert.equal(leader.state,'lined');assert.equal(leader.angle,0);assert.equal(leader.y,269);
for(let i=0;i<20;i++)queue.advance();
assert.equal(leader.state,'lined');assert.equal(queue.command(leader.id,'take'),true);
while(leader.state==='take')queue.advance();
for(let i=0;i<15;i++)queue.advance();
assert.equal(leader.state,'climb');assert.ok(leader.alt>0);

const clocks={};
for(const mode of ['slow','normal','fast']){
 const s=new Sim(weekly);s.plan=[{id:1,kind:'in',type:0,when:1}];s.advance();
 const p=s.air[0],initial=s.eta(p);assert.ok(p.alt>0);
 if(mode!=='normal'){assert.equal(s.command(1,mode),true);assert.ok(mode==='slow'?s.eta(p)>initial:s.eta(p)<initial);}
 while(p.state==='approach')s.advance();
 assert.equal(p.alt,0);assert.equal(p.touchAt,s.tick);clocks[mode]=s.tick;
 while(p.state==='land')s.advance();
 assert.equal(p.state,'exit');
 while(p.state==='exit')s.advance();
 assert.equal(p.state,'taxiin');assert.ok(p.y>=330);assert.equal(s.clear,1);
}
assert.ok(clocks.slow>clocks.normal&&clocks.normal>clocks.fast);
const ranked=new Sim(weekly);
while(ranked.tick<7*FPS)ranked.advance();assert.ok(ranked.command(2,'slow'));
while(ranked.tick<12*FPS)ranked.advance();assert.ok(ranked.command(2,'normal'));
while(!ranked.done)ranked.advance();assert.equal(replay(weekly,ranked.log).score,ranked.score);
console.log('Continuous queue, staged/direct lineup, approach speed, rotate and nearest safe turnoff verified.');
