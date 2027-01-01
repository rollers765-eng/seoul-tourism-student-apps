// Reproducible 8-car grid. AI supplies player input without altering player stats.
const P=require('../seogwang-rally/js/physics.js'),C=require('../seogwang-rally/js/course.js'),R=require('../seogwang-rally/js/race.js');
const count=Number(process.argv[2]||10);
for(let n=0;n<7;n++){
 const course=C.makeCourse(n);
 for(let seed=1;seed<=count;seed++)for(let level=0;level<3;level++){
  let z=seed;
  const r=R.makeRace({course,carIndex:0,level,mode:'race',pick:()=>((z=z*16807%2147483647)/2147483647)});
  let ticks=0,near=0;
  while(r.time<310&&r.cars.some(c=>!c.finish)){
   r.update(r.phase==='count'?{}:P.aiInput(r.player,course,.7,r.cars),1/60);
   if(r.phase==='race'){
    ticks++;
    if(r.cars.some(c=>!c.isPlayer&&!c.finish&&Math.abs(c.d-r.player.d)<25))near++;
   }
  }
  const times=r.cars.filter(c=>!c.isPlayer).map(c=>c.finish).sort((a,b)=>a-b);
  console.log(JSON.stringify([n,seed,level,r.cars.filter(c=>c.finish).length,+times[3].toFixed(3),+(near/ticks).toFixed(3)]));
 }
}
