const P=require('../seogwang-rally/js/physics.js'),C=require('../seogwang-rally/js/course.js'),R=require('../seogwang-rally/js/race.js');
for(let n=0;n<7;n++){
 const course=C.makeCourse(n),rows=P.CARS.map((_,carIndex)=>{
  const r=R.makeRace({course,carIndex,mode:'time',level:1});
  while(r.phase!=='done'&&r.time<360)r.update(r.phase==='count'?{}:P.aiInput(r.player,course,1,r.cars),1/60);
  if(!r.player.finish)throw Error(course.id+' '+carIndex);
  return [r.player.finish,Math.min(...r.laps)].map(t=>Math.floor(t*1000+1e-6));
 });
 console.log(JSON.stringify(rows));
}
