const A=require('node:assert/strict'),{Match,DIR}=require('./rules.js');
const m=new Match({practice:true,seed:12});
const p=m.teams[0], old=m.count(0);
for(const dir of ['up','up','up','up','right','right','down','down','down','down']) m.step({0:DIR[dir]});
A.equal(p.trail.length,0);A(m.count(0)>=old+6);A.equal(p.combo,1);A(p.score>0);
const before=m.count(0);m.step({0:DIR.right});const tail=p.trail[0];A.notEqual(tail,undefined);
const e=m.teams[1];e.lives=3;e.pos=tail+m.w;e.dir=0;e.shield=0;
m.step({1:DIR.up});A.equal(p.lives,2);A.equal(m.count(0),before);A.equal(p.combo,0);A.equal(e.cuts,1);A(p.shield>0);
const fin=new Match({seed:11,limit:2}); fin.step({});fin.step({});A.equal(fin.result.reason,'time');A.equal(fin.result.rank.length,4);
const win=new Match({seed:11});for(let i=0;i<win.owner.length*.52;i++)win.owner[i]=0;
win.step({});A.equal(win.result.reason,'majority');A.equal(win.result.rank[0].id,0);
const ties=new Match({limit:1});ties.step({});A(ties.result.rank.filter(t=>t.rank===1).length>1);
for(let seed=1;seed<=12;seed++){
 const g=new Match({seed});let steps=0;
 while(!g.result&&steps++<750)g.tick();
 A(g.result);A(g.teams.every(t=>t.lives>=0&&t.lives<=3&&t.combo<=3));
 A(g.teams.slice(1).some(t=>t.claims>=3),'AI must keep expanding, seed '+seed);
 A(g.teams.slice(1).every(t=>g.count(t.id)>0));
}
console.log('PASS capture, risk score, cut/respawn with owned land, time/50%/ties, 12 AI matches');
