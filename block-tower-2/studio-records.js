(() => {
'use strict';
const KEY='seogwang.arcade.blockTower2.history.v1';
const MISSION_KEY='seogwang.arcade.blockTower2.missions.v1';
const TITLE='사랑관 건축가';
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
/* Local daily missions live under their own storage key so the history and best keys never change shape. */
const MISSIONS=[
 {id:'play',label:'오늘 3판, 탑 쌓기 출석!',goal:3,field:'rounds'},
 {id:'streak',label:'한 판에서 5연속 딱 맞히기',goal:5,field:'bestStreak'},
 {id:'gold',label:'황금 블록 3개 얹기',goal:3,field:'gold'}
];
function missionDay(now){
 const t=Number.isFinite(now)?now:Date.now();
 return new Date(t+9*60*60*1000).toISOString().slice(0,10);
}
const missionBlank=()=>({day:'',rounds:0,bestStreak:0,gold:0,titles:[]});
function missionMode(value,day){
 const v=value&&typeof value==='object'?value:{};
 const safe=x=>valid(x)?x:0;
 const titles=Array.isArray(v.titles)?v.titles.filter(t=>typeof t==='string').slice(0,12):[];
 if(v.day!==day)return {day,rounds:0,bestStreak:0,gold:0,titles};
 return {day,rounds:safe(v.rounds),bestStreak:safe(v.bestStreak),gold:safe(v.gold),titles};
}
function readMissions(storage,now){
 let parsed=null;
 try{parsed=JSON.parse(storage.getItem(MISSION_KEY)||'null');}catch{}
 return missionMode(parsed,missionDay(now));
}
function missionList(current){
 const today=current&&typeof current.day==='string'&&current.day?current.day:missionDay(Date.now());
 const m=missionMode(current,today);
 return MISSIONS.map(def=>({id:def.id,label:def.label,goal:def.goal,progress:Math.min(def.goal,m[def.field]||0),done:(m[def.field]||0)>=def.goal}));
}
function addMission(current,round,now){
 const today=missionDay(now);
 const m=missionMode(current,today);
 const next=missionMode({...m,
  rounds:m.rounds+1,
  bestStreak:Math.max(m.bestStreak,valid(round?.combo)?round.combo:0),
  gold:m.gold+(valid(round?.gold)?round.gold:0)
 },today);
 const all=MISSIONS.every(def=>(next[def.field]||0)>=def.goal);
 if(all&&!next.titles.includes(TITLE))next.titles=[...next.titles,TITLE];
 return next;
}
const exports={KEY,MISSION_KEY,TITLE,MISSIONS,read,add,blank,missionBlank,missionDay,readMissions,missionList,addMission};
if(typeof module!=='undefined'&&module.exports)module.exports=exports;
else window.BT2Records=exports;
})();
