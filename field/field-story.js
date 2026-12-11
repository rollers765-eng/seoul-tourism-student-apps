(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FieldStory=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const departments=[
  {department:'카페경영과',kind:'cafe',icon:'☕',color:'#f4bd77'},
  {department:'관광서비스과',kind:'tourism',icon:'✈',color:'#a9d8ff'},
  {department:'외식조리과',kind:'culinary',icon:'●',color:'#f8aaab'}
 ];
 const TEAMS=Object.freeze([1,2,3].flatMap(grade=>departments.map(d=>Object.freeze({
  ...d,grade,key:d.kind+'-'+grade,label:grade+'학년 '+d.department
 }))));
 const BASE=[12,8,5,2];
 const DRAW=[[0,1,5,7],[4,2,1],[0,7,6,4],[5,7,8,1],[7,4,2,8],[0,1,3,8],
  [4,8,5],[3,5,2,6],[0,6,5,2],[6,8,3],[2,1,3,7],[0,6,4,3]];
 const int=(n,lo,hi)=>Math.min(hi,Math.max(lo,Math.round(n)));
 const points=(rank,area)=>(BASE[rank-1]||0)*10+int(area,0,100);
 const fmt=n=>(n/10).toFixed(1);
 function create(teamKey,random=Math.random,simulate){
  const team=TEAMS.find(t=>t.key===teamKey);
  if(!team)throw RangeError('Unknown team '+teamKey);
  const seeds=[team,...TEAMS.filter(t=>t!==team).map(t=>[t,random()]).sort((a,b)=>a[1]-b[1]).map(x=>x[0])];
  const fills=new Set();
  let localNo=0;
  const matches=DRAW.map((indices,i)=>{
   const scoring=indices.map(n=>seeds[n]);
   const teams=[...scoring];let guest=null;
   if(teams.length<4){
    guest=seeds.find(t=>t!==team&&!teams.includes(t)&&!fills.has(t))||seeds.find(t=>t!==team&&!teams.includes(t));
    fills.add(guest);teams.push(guest);
   }
   const ours=scoring.includes(team);
   return {id:'league-'+(i+1),phase:'league',label:ours?'리그 '+(++localNo)+'경기 / 5':'리그 경기',stage:ours?Math.min(3,1+Math.floor((localNo-1)/2)):2,
    teams,scoring,guest,ourGame:ours,rows:null,winner:null};
  });
  const stats=new Map(seeds.map((t,i)=>[t,{team:t,played:0,points:0,area:0,wins:0,tie:i}]));
  const run={team,matches,current:null,eliminated:false,champion:null,semifinal:null,final:null,leagueDone:false,qualified:null,
   get lineup(){return this.current?[team,...this.current.teams.filter(t=>t!==team)]:[];},
   get opponent(){return this.lineup[1]||null;},
   get standings(){return [...stats.values()].sort((a,b)=>b.points-a.points||b.area-a.area||b.wins-a.wins||a.tie-b.tie).map((r,i)=>({...r,rank:i+1}));},
   get playerRank(){return this.standings.find(row=>row.team===team)?.rank;},
   recordStandings(rows){
    if(!this.current)return null;
    const match=this.current,lineup=this.lineup;
    if(rows.length!==lineup.length||new Set(rows.map(x=>x.id)).size!==lineup.length||rows.some(x=>!lineup[x.id]||!Number.isFinite(x.area)))return null;
    const data=complete(match,rows.map(x=>({team:lineup[x.id],area:x.area})));
    if(match.phase!=='league'&&match.winner!==team)this.eliminated=true;
    settle();
    return {status:this.champion===team?'champion':this.current?'advanced':'eliminated',
     match,points:data.find(x=>x.team===team)?.points||0,rank:this.playerRank,champion:this.champion};
   },
   render(container){return render(container,this);}
  };
  function complete(match,ordered){
   const result=ordered.map((r,i)=>({...r,rank:i+1,area:int(r.area*10,0,1000)/10,
    points:match.phase==='league'&&match.scoring.includes(r.team)?points(i+1,r.area):null}));
   match.rows=result;match.winner=result[0].team;
   if(match.phase==='league')for(const r of result){
    if(r.points===null)continue;
    const s=stats.get(r.team);s.played++;s.points+=r.points;s.area+=Math.round(r.area*10);if(r.rank===1)s.wins++;
   }
   return result;
  }
  function cpu(m){
   // Shuffle spawn slots so the advantageous corner isn't always the same team.
   const lineup=m.teams.map(t=>[t,random()]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
   if(simulate){
    const result=simulate(lineup,m);
    if(result?.length===lineup.length&&new Set(result.map(r=>r.id)).size===lineup.length&&result.every(r=>lineup[r.id]&&Number.isFinite(r.area))){
     complete(m,result.map(r=>({team:lineup[r.id],area:r.area})));return;
    }
   }
   const simulated=lineup.map(t=>({team:t,area:8+random()*19+(t.grade-1)*2.4})).sort((a,b)=>b.area-a.area);
   complete(m,simulated);
  }
  function playoff(id,label,teams){return{id,phase:id,label,stage:3,teams,ourGame:teams.includes(team),rows:null,winner:null};}
  function settle(){
   run.current=null;
   for(const m of matches){
    if(m.rows)continue;
    if(m.ourGame){run.current=m;return;}
    cpu(m);
   }
   run.leagueDone=true;
   if(!run.qualified){
    run.qualified=run.standings.slice(0,3).map(row=>row.team);
    if(!run.qualified.includes(team))run.eliminated=true;
    run.semifinal=playoff('semi','준결승 · 리그 2위 vs 3위',run.qualified.slice(1));
   }
   if(!run.semifinal.rows){
    if(run.semifinal.ourGame&&!run.eliminated){run.current=run.semifinal;return;}
    cpu(run.semifinal);
   }
   if(!run.final)run.final=playoff('final','결승 · 리그 1위 vs 준결승 승자',[run.qualified[0],run.semifinal.winner]);
   if(!run.final.rows){
    if(run.final.ourGame&&!run.eliminated){run.current=run.final;return;}
    cpu(run.final);
   }
   run.champion=run.final.winner;
  }
  settle();
  return run;
 }
 function render(host,run){
  const doc=host.ownerDocument;
  const el=(tag,text,cls)=>{
   const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;
  };
  const league=el('section',null,'ft-league');
  league.append(el('h3','9팀 리그 순위'),el('p','매 경기 1~4위는 12·8·5·2점. 점령률의 10분의 1(37% → 3.7점)을 더해요. 동점이면 누적 점령률, 1위 횟수, 시작 전 추첨 순이에요.'));
  const table=el('table',null,'ft-league-table'),head=el('thead'),header=el('tr');
  for(const text of ['순위','팀','경기','승점','평균 점령률']){const th=el('th',text);th.scope='col';header.append(th);}
  head.append(header);table.append(head);
  const body=el('tbody');
  for(const row of run.standings){
   const tr=el('tr',null,(row.team===run.team?'is-mine ':'')+(row.rank<=3?'is-seeded':''));
   tr.append(el('td',row.rank+'위'),el('th',row.team.label),el('td',row.played+' / 5'),el('td',fmt(row.points)),
    el('td',row.played?(row.area/10/row.played).toFixed(1)+'%':'—'));
   tr.children[1].scope='row';body.append(tr);
  }
  table.append(body);league.append(table,el('p','모든 팀의 승점은 5경기만 집계해요. 일부 AI 경기의 빈자리를 메운 지원팀은 그 경기 승점을 받지 않아요.'));
  const recent=el('ol',null,'ft-league-recent');
  for(const m of run.matches.filter(m=>m.ourGame)){
   const result=m.rows?.find(r=>r.team===run.team);
   const li=el('li',m.label+' · '+(result?result.rank+'위 · '+result.area.toFixed(1)+'% · +'+fmt(result.points)+'점':'경기 전'));
   if(m===run.current)li.setAttribute('aria-current','step');
   recent.append(li);
  }
  league.append(el('h3','우리 팀 5경기'),recent);
  const playoffs=el('div',null,'ft-league-playoff');playoffs.append(el('h3','플레이오프'));
  for(const [m,label,slots] of [[run.semifinal,'준결승',['리그 2위','리그 3위']],[run.final,'결승',[run.qualified?.[0]?.label||'리그 1위',run.semifinal?.winner?.label||'준결승 승자']]]){
   const card=el('article',null,'ft-league-card');card.append(el('h4',label));
   if(m&&m===run.current)card.setAttribute('aria-current','step');
   (m?.teams.map(t=>t.label)||slots).forEach((label,i)=>{
    const r=m?.rows?.find(r=>r.team===m.teams[i]);
    card.append(el('p',label+(r?' · '+r.area.toFixed(1)+'%':''),r?.rank===1?'is-winner':''));
   });
   playoffs.append(card);
  }
  playoffs.append(el('p',run.champion?'🏆 최종 우승 · '+run.champion.label:'리그 1위는 결승 직행. 준결승과 결승은 단판이에요.'));
  league.append(playoffs);host.replaceChildren(league);return league;
 }
 return Object.freeze({TEAMS,create,points,render});
});
