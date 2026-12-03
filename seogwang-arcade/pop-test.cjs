const a=require('node:assert/strict'),p=require('./pop-game.cjs');
let z=new Array(64).fill(null);z[0]=z[1]=z[8]=z[9]=p.tile(1);a.equal(p.find(z).groups[0].special,'burst');
z=new Array(64).fill(null);for(let i=0;i<4;i++)z[i]=p.tile(1);a.equal(p.find(z).groups[0].special,'row');
z[4]=p.tile(1);a.equal(p.find(z).groups[0].special,'star');
a.equal(p.adjacent(7,8),false);
for(let seed=1;seed<=50;seed++){
 const rng=p.random(seed),b=p.generate(rng);
 a.equal(p.find(b).hits.size,0);const move=p.hint(b);a.ok(move);
 let found;
 for(let i=0;i<64&&!found;i++)for(const j of [i+1,i+8])if(p.adjacent(i,j)&&!p.find(p.swap(b,i,j)).hits.size){found=[i,j];break;}
 a.equal(p.run(b,found,new Set(),rng),null);
 const ice=new Set(move.slice(0,1)),res=p.run(b,move,ice,rng);
 a.ok(res.score>0&&res.events.length&&res.board.every(Boolean));a.ok(res.events.every(ev=>ev.board.every(Boolean)&&ev.old.every(Boolean)));a.equal(p.find(res.board).hits.size,0);
}
z=p.generate(p.random(415));z[12]=p.tile(1,'row');let r=p.run(z,[12],new Set([8,10,15,24]),p.random(6));a.ok([8,10,15].every(i=>r.events[0].cleared.includes(i)));a.ok(!r.ice.has(8));
console.log('Match3: 50 valid starts; legal/missing swaps, squares, rockets, stars, cascades, ice and activation verified.');
