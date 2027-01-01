// 서광 랠리: 상대 빠르기 표(course.js의 pace)를 다시 잰다. physics.js의 힘·접지력, race.js의 HOLD, AI 운전, 길을 바꾼 뒤에 돌린다.
// node tests/measure-rally-pace.cjs          재서 보여 주기만
// node tests/measure-rally-pace.cjs --write  course.js에 써넣기
const fs=require('fs'),path=require('path'),J=path.join(__dirname,'../seogwang-rally/js/'),P=require(J+'physics.js'),C=require(J+'course.js'),R=require(J+'race.js');
const mid=a=>{a=[...a].sort((x,y)=>x-y);return (a[4]+a[5])/2;};let src=fs.readFileSync(J+'course.js','utf8');
C.DEFS.forEach((D,n)=>{const w=C.makeCourse(n),pace=R.HOLD.map(h=>+mid(P.CARS.map(s=>{const c=P.makeCar(s,w,w.start-7,0);c.hold=c.push=h;for(let i=1;i<=48000;i++){c.boost=Math.min(1,c.boost+.08*R.DT);P.step(c,P.aiInput(c,w,.9,[c]),w,R.DT);if(c.d>=w.finish)return i*R.DT;}return 999;})).toFixed(1));
 console.log(D.id.padEnd(8),'지금',JSON.stringify(D.pace),'\n         새로',JSON.stringify(pace));const a=src.indexOf(`{id:'${D.id}'`),k=src.indexOf('pace:[',a),e=src.indexOf(']',k);src=src.slice(0,k)+'pace:'+JSON.stringify(pace)+src.slice(e+1);});
if(process.argv.includes('--write')){fs.writeFileSync(J+'course.js',src);console.log('course.js에 써넣었어요.');}
