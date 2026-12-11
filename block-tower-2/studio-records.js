(() => {
'use strict';
const KEY='seogwang.arcade.blockTower2.history.v1';
const LIMIT=24;
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const blankMode=()=>({count:0,total:0,best:0});
const blank=()=>({solo:blankMode(),duo:blankMode(),recent:[]});
function mode(v){return v&&[v.count,v.total,v.best].every(valid)?{count:v.count,total:v.total,best:v.best}:blankMode();}
function read(storage){
 const parsed=JSON.parse(storage.getItem(KEY)||'null');
 if(!parsed||typeof parsed!=='object')return blank();
 const recent=Array.isArray(parsed.recent)?parsed.recent.filter(x=>x&&[1,2].includes(x.players)&&[x.score,x.floors,x.combo,x.at].every(valid)).slice(0,LIMIT):[];
 return {solo:mode(parsed.solo),duo:mode(parsed.duo),recent};
}
function add(current,round){
 const key=round.players===2?'duo':'solo', mode=current[key];
 return {...current,[key]:{count:mode.count+1,total:mode.total+round.score,best:Math.max(mode.best,round.score)},recent:[round,...current.recent].slice(0,LIMIT)};
}
function nameRound(history,run,nickname){
 return {...history,recent:history.recent.map(row=>row.run===run?{...row,nickname}:row)};
}
const exports={KEY,read,add,blank,nameRound};
if(typeof module!=='undefined'&&module.exports)module.exports=exports;
else window.BT2Records=exports;
})();
