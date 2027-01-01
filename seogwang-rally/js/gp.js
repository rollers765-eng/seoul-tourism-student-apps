/* 그랑프리 규칙: 점수, 동점 처리, 명단, 저장값 검사. 화면과 서버를 모른다 */
(function(root,make){const M=make();if(typeof module==='object')module.exports=M;else root.RallyGp=M;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const POINTS=[12,10,8,6,4,3,2,1],RULES=1,SERIES={gp1:{season:'시즌 1',name:'학교에서 서울까지',courses:['school','alley','grand']},gp2:{season:'시즌 2',name:'하늘에서 제주까지',courses:['skyport','store','jeju']}};
const box=v=>v&&typeof v==='object'&&!Array.isArray(v)?{...v}:{},num=v=>Number.isFinite(v)&&v>0,LV=['0','1','2'];
// 플레이어 한 대와 상대 일곱 대를 세 라운드 내내 쓴다. 플레이어는 여섯 번째 자리에서 출발한다
function begin(series,carId,ids,level,versions,pick=Math.random){
 const rest=ids.filter(i=>i!==carId),roster=Array.from({length:7},()=>rest.splice(Math.floor(pick()*rest.length),1)[0]);roster.splice(5,0,carId);
 return {series,round:0,carId,roster,level,rounds:[],courseVersions:Object.fromEntries(SERIES[series].courses.map(c=>[c,versions[c]])),rulesVersion:RULES};
}
// list: 확정된 순서대로 [차 이름표, 완주 시간]. 완주하지 못하면 시간이 0이다
function record(a,list){a.rounds.push({course:SERIES[a.series].courses[a.round],order:list});a.round++;return a;}
const over=a=>a.round>=SERIES[a.series].courses.length;
const scoreOf=(round,id)=>{const i=round.order.findIndex(o=>o[0]===id),time=round.order[i][1];return {rank:time>0?i+1:0,time,points:time>0?POINTS[i]:0};};
// 합산 점수 → 완주 라운드 → 우승 횟수 → 합산 시간 → 마지막 라운드 순위 → 공동 순위
function standings(a){
 const rows=a.roster.map(id=>{const r=a.rounds.map(x=>scoreOf(x,id)),last=r[r.length-1];return {id,each:r,points:r.reduce((s,x)=>s+x.points,0),done:r.filter(x=>x.rank).length,wins:r.filter(x=>x.rank===1).length,time:Math.round(r.reduce((s,x)=>s+x.time,0)*1000)/1000,last:last?last.rank||99:0};});
 const order=(x,y)=>y.points-x.points||y.done-x.done||y.wins-x.wins||x.time-y.time||x.last-y.last;rows.sort(order);
 rows.forEach((r,i)=>{r.rank=i&&!order(rows[i-1],r)?rows[i-1].rank:i+1;});return rows;
}
// 세 라운드를 모두 완주했을 때만 최고 기록과 상대 기준 기록을 고친다
function settle(gp,a){
 const me=standings(a).find(r=>r.id===a.carId),clean=over(a)&&me.done===a.rounds.length,s=gp[a.series],old=s.best[a.level],now={points:me.points,rank:me.rank,time:me.time};let fresh=false;
 if(clean){fresh=!old||now.points>old.points||now.points===old.points&&(now.rank<old.rank||now.rank===old.rank&&now.time<old.time);if(fresh)s.best[a.level]=now;
  const b=s.roundBest[a.level]=box(s.roundBest[a.level]);a.rounds.forEach((r,i)=>{const t=me.each[i].time;if(!num(b[r.course])||t<b[r.course])b[r.course]=t;});}
 gp.active=null;return {me,clean,fresh};
}
function sound(a,ids,versions){
 const S=a&&Object.hasOwn(SERIES,a.series)&&SERIES[a.series];if(!S||a.rulesVersion!==RULES||![0,1,2].includes(a.level)||!Array.isArray(a.roster)||!Array.isArray(a.rounds))return false;
 const same=l=>l.length===8&&new Set(l).size===8,known=new Set(a.roster);
 return same(a.roster)&&a.roster.every(i=>ids.includes(i))&&known.has(a.carId)&&a.round===a.rounds.length&&a.round<S.courses.length&&S.courses.every(c=>versions[c]&&box(a.courseVersions)[c]===versions[c])
  &&a.rounds.every((r,i)=>r&&r.course===S.courses[i]&&Array.isArray(r.order)&&r.order.every(o=>Array.isArray(o)&&known.has(o[0])&&(o[1]===0||num(o[1])))&&same(r.order.map(o=>o[0]))&&r.order.every((o,k)=>!k||!o[1]||r.order[k-1][1]>0&&r.order[k-1][1]<=o[1]));
}
// 상한 칸만 버리고 모르는 칸은 남긴다. 길이나 규칙이 바뀐 진행 중 대회는 이어 달리지 않는다
function tidy(o,ids,versions){
 const g={...box(o),version:1};for(const k in SERIES){const s=g[k]=box(g[k]);s.best=box(s.best);s.roundBest=box(s.roundBest);
  for(const l of LV){const b=s.best[l];if(l in s.best&&!(b&&Number.isInteger(b.points)&&b.points>=0&&b.points<=36&&Number.isInteger(b.rank)&&b.rank>0&&b.rank<9&&num(b.time)))delete s.best[l];
   if(l in s.roundBest){const r=s.roundBest[l]=box(s.roundBest[l]);for(const c of SERIES[k].courses)if(c in r&&!num(r[c]))delete r[c];}}}
 g.active=sound(g.active,ids,versions)?g.active:null;g.season=g.active?g.active.series:Object.hasOwn(SERIES,g.season)?g.season:'gp1';return g;
}
// 이어 달리던 대회에 지금은 없는 차가 있으면 점수는 그대로 두고 이어받을 차로 이름만 바꾼다. 그 차가 이미 달리고 있으면 아직 없는 다른 새 차로 바꾼다
function swap(gp,past){const a=box(gp).active;if(!a||!Array.isArray(a.roster)||!Array.isArray(a.rounds)||!a.roster.some(i=>past[i]))return gp;const to={};for(const i of a.roster)if(past[i])to[i]=[past[i][1],'hangang','noeul','maru'].find(n=>!a.roster.includes(n)&&!Object.values(to).includes(n));const as=i=>to[i]||i;
 return {...gp,active:{...a,carId:as(a.carId),roster:a.roster.map(as),rounds:a.rounds.map(r=>r&&Array.isArray(r.order)?{...r,order:r.order.map(o=>Array.isArray(o)?[as(o[0]),...o.slice(1)]:o)}:r)}};}
return {POINTS,SERIES,RULES,swap,begin,record,over,scoreOf,standings,settle,tidy};
});
