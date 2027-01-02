// 상대 차가 혼자 달린 완주 시간을 잰다: node tools/pace.cjs  -> course.js의 PACE
const C=require('../js/course.js'),P=require('../js/lib/physics.js'),R=require('../js/lib/race.js');const c=C.makeCourse(process.argv[2]||'namsan');
console.log('length',c.length,'path',c.path.length);
const run=(hold,rec)=>{const k=P.makeCar(P.CARS[0],c,c.start-7,0);k.hold=k.push=hold;k.lane=0;let t=0,top=0,wall=0;for(;t<600&&k.d<c.finish;t+=R.DT){k.boost=Math.min(1,k.boost+R.DT*.08);P.step(k,P.aiInput(k,c,.9,[k]),c,R.DT);top=Math.max(top,k.speed);if(k.hit)wall++;if(rec)rec(k,t);}return [t,top,wall];};
if(require.main===module){console.log(R.HOLD.map(h=>{const [t,top,w]=run(h);return h+': '+t.toFixed(1)+'s top '+(top*3.6).toFixed(0)+' wall '+w;}).join('\n'));
 const z={};let last=0;run(1,(k,t)=>{const n=c.at(k.d).name;z[n]=z[n]||[99,0];z[n][0]=Math.min(z[n][0],k.speed*3.6);z[n][1]=Math.max(z[n][1],k.speed*3.6);});console.log(z);}
module.exports={run};
