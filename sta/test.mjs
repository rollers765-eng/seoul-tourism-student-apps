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
