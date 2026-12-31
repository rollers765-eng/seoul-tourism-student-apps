const P=require('../seogwang-rally/js/physics.js'),C=require('../seogwang-rally/js/course.js'),R=require('../seogwang-rally/js/race.js');
function run(w,k,hold,skill=.9,charge=true){
 const c=P.makeCar(P.CARS[k],w,w.start-7,0);
 c.hold=c.push=hold;
 let jumps=0,hits=0,first=0,land=0,peak=0;
 for(let i=1;i<=48000;i++){
  if(charge)c.boost=Math.min(1,c.boost+.08*R.DT);
  const before=c.air;
  P.step(c,P.aiInput(c,w,skill,[c]),w,R.DT);
  if(c.hit>2)hits++;
  if(c.air>.15&&before<=.15)jumps++;
  peak=Math.max(peak,c.impact);
  if(!first&&c.d>=w.start+w.lap){first=i;land=jumps}
  if(c.d>=w.finish)return [+(i*R.DT).toFixed(3),hits,first?land:jumps,+peak.toFixed(2),
    first&&first!==i?Math.min(i-first,first)*R.DT:i*R.DT];
 }
 throw Error(w.id+' DNF '+k+' '+hold+' '+c.d);
}
for(let n=0;n<7;n++){
 const w=C.makeCourse(n);
 const rows=R.HOLD.map(h=>P.CARS.slice(0,Number(process.argv[2])||10).map((_,k)=>run(w,k,h)));
 console.log(JSON.stringify({n,rows,jump:run(w,0,1,1,false)}));
}
