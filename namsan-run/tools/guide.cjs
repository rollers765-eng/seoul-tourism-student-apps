// 처음 달리는 사람과 함께 달릴 길잡이 유령차를 만든다: node tools/guide.cjs  -> js/guide.js
const fs=require('fs'),path=require('path'),G=require('../js/ghost.js'),{run}=require('./pace.cjs');
const r=G.recorder(),[t]=run(.62,(c,s)=>r.add(s,c)),o=G.pack(r.rows,{time:Math.round(t*100)/100,car:'block',name:'길잡이'});
fs.writeFileSync(path.join(__dirname,'../js/guide.js'),`/* 길잡이 유령차의 달리기(tools/guide.cjs로 만듦) */\n(function(r,g){if(typeof module==='object')module.exports=g;else r.NamsanGuide=g;})(typeof globalThis==='object'?globalThis:this,${JSON.stringify(o)});\n`);
console.log('길잡이',t.toFixed(2)+'초',r.rows.length+'칸',fs.statSync(path.join(__dirname,'../js/guide.js')).size+'바이트');
