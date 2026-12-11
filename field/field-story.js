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
 const schema=[
  ['play-in','예비전',1,[1,1]],['q1','예선 A',2,[5,0]],['q2','예선 B',2,[5,1]],
  ['q3','예선 C',2,[5,2]],['q4','예선 D',2,[5,3]],['final','4팀 결승',3,null]
 ];
 const placeholders=[['',''],['','예비전 승자'],['',''],['',''],['',''],
  ['예선 A 승자','예선 B 승자','예선 C 승자','예선 D 승자']];
 const pct=n=>n===null||n===undefined||!Number.isFinite(Number(n))?null:Math.max(0,Math.min(100,Number(n)));
 const layoutObservers=new WeakMap();
 function create(teamKey,random=Math.random){
  const team=TEAMS.find(t=>t.key===teamKey);
  if(!team)throw new RangeError('Unknown Field Story team: '+teamKey);
  const seeds=TEAMS.map(t=>({t,tie:random()})).sort((a,b)=>b.t.grade-a.t.grade||a.tie-b.tie).map(s=>s.t);
  const entrants=[[seeds[7],seeds[8]],[seeds[0],null],[seeds[3],seeds[4]],[seeds[1],seeds[6]],[seeds[2],seeds[5]]];
  const matches=schema.map(([id,label,stage,feed],i)=>({id,label,stage,feed,teams:entrants[i]||Array(4).fill(null),winner:null,source:null,score:placeholders[i].map(()=>null)}));
  const run={
   team,matches,current:null,eliminated:false,
   get lineup(){return this.current?[team,...this.current.teams.filter(t=>t&&t!==team)]:[];},
   get opponent(){return this.lineup[1]||null;},
   get champion(){return matches.at(-1).winner;},
   record(won,oursPercent,theirsPercent){
    if(!this.current||typeof won!=='boolean'||this.current.id==='final')return null;
    const rows=[{id:0,area:oursPercent},{id:1,area:theirsPercent}];
    return this.recordStandings(won?rows:rows.reverse());
   },
   recordStandings(rows){
    if(!this.current)return null;
    const played=this.current,lineup=this.lineup;
    const byTeam=new Map(rows.map(r=>[lineup[r.id],pct(r.area)]));
    const winTeam=lineup[rows[0]?.id];if(!winTeam)return null;
    const won=winTeam===team,score=played.teams.map(t=>byTeam.get(t)??null);
    complete(played,played.teams.indexOf(winTeam),score,'played');
    if(!won)this.eliminated=true;
    settle();
    return {status:!won?'eliminated':played.id==='final'?'champion':'advanced',
     match:played,opponent:lineup[1],champion:this.champion};
   },
   render(container){return render(container,this);}
  };
  function complete(m,index,score,source){
   m.winner=m.teams[index];m.source=source;m.score=score;
   if(m.feed)matches[m.feed[0]].teams[m.feed[1]]=m.winner;
  }
  function settle(){
   run.current=null;
   const next=run.eliminated?null:matches.find(m=>!m.winner&&m.teams.includes(team));
   const stop=next?.stage??Infinity;
   for(const m of matches){
    if(m.winner||m.stage>stop||m.teams.some(t=>!t))continue;
    if(m.teams.includes(team)){
     if(!run.eliminated)run.current=m;
     continue;
    }
    const side=m.teams.length===2?(random()<.5+.082*(m.teams[0].grade-m.teams[1].grade)?0:1):
     m.teams.map((t,i)=>[i,random()+.14*(t.grade-1)]).sort((a,b)=>b[1]-a[1])[0][0];
    complete(m,side,m.teams.map(()=>null),'ai');
   }
  }
  settle();
  return run;
 }
 function render(container,run){
  const doc=container.ownerDocument;
  const mk=(tag,cls,text)=>{
   const node=doc.createElement(tag);
   if(cls)node.className=cls;
   if(text!=null)node.textContent=text;
   return node;
  };
  layoutObservers.get(container)?.disconnect();
  const section=mk('section','ft-story');
  section.setAttribute('aria-label','운동장 점령전 스토리 대진표');
  const grid=mk('div','ft-story__grid');
  const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');
  svg.setAttribute('class','ft-story__links');svg.setAttribute('aria-hidden','true');
  grid.append(svg);
  const cards=run.matches.map((m,i)=>{
   const card=mk('article','ft-story__match ft-story__'+m.id);
   card.dataset.match=m.id;
   if(m===run.current){
    card.classList.add('is-current');card.setAttribute('aria-current','step');
   }
   const head=mk('h4','ft-story__heading',m.label);
   if(m===run.current)head.append(mk('span','ft-story__next','다음 경기'));
   card.append(head);
   m.teams.forEach((t,j)=>{
    const row=mk('div','ft-story__entrant');
    const label=mk('span','ft-story__team');
    if(t){
     label.style.setProperty('--ft-team',t.color);
     label.append(mk('span','ft-story__grade',t.grade+'학년'),mk('strong','ft-story__department',t.department));
     if(t===run.team){row.classList.add('is-mine');row.dataset.mine='';label.setAttribute('aria-label','우리 팀: '+t.label);}
    }else{label.classList.add('is-pending');label.textContent=placeholders[i][j]||'미정';}
    row.append(label);
    if(t&&m.score[j]!=null)row.append(mk('span','ft-story__score',m.score[j].toFixed(1)+'%'));
    if(t&&t===m.winner){row.classList.add('is-winner');row.append(mk('span','ft-story__win','승'));}
    card.append(row);
   });
   grid.append(card);
   return card;
  });
  const crown=mk('div','ft-story__champion');
  crown.setAttribute('aria-live','polite');
  crown.append(mk('span','ft-story__trophy','🏆'),mk('span','ft-story__crown-label','우승팀'),mk('strong','ft-story__crown-team',run.champion?.label||'미정'));
  if(run.champion)crown.classList.add('has-champion');
  grid.append(crown);
  const legend=mk('p','ft-story__legend','밑줄: 우리 팀 · 초록: 승리 팀 · 금색 테두리: 다음 경기');
  section.append(grid,legend);
  container.replaceChildren(section);

  // Measure the actual card positions in each layout so lines stay connected even
  // after a font reflow or an odd amount of text on narrow screens.
  function drawLinks(){
   const r=grid.getBoundingClientRect();
   if(!r.width||!r.height)return;
   svg.setAttribute('viewBox','0 0 '+r.width+' '+r.height);
   svg.replaceChildren();
   const box=node=>{const b=node.getBoundingClientRect();return {
    l:b.left-r.left,t:b.top-r.top,r:b.right-r.left,b:b.bottom-r.top,x:b.left+b.width/2-r.left,y:b.top+b.height/2-r.top
   };};
   const bounds=[...cards,crown].map(box);
   const portrait=getComputedStyle(grid).getPropertyValue('--ft-portrait').trim()==='1';
   for(let i=0;i<cards.length;i++){
    const stop=run.matches[i].feed?.[0]??cards.length;
    const a=bounds[i],b=bounds[stop];let d;
    if(i===0||stop===cards.length){
     const y=(a.b+b.t)/2;d='M'+a.x+' '+a.b+'V'+y+'H'+b.x+'V'+b.t;
    }else if(portrait){
     const left=i<=2,lane=left?(i===1?2:5):r.width-(i===3?2:5);
     const y=b.t+18+(i%2)*19;
     d='M'+(left?a.l:a.r)+' '+a.y+'H'+lane+'V'+y+'H'+(left?b.l:b.r);
    }else{
     const right=a.x>b.x,px=right?a.l:a.r,qx=right?b.r:b.l,mid=(px+qx)/2;
     const y=b.t+(i%2===1?.36:.69)*(b.b-b.t);
     d='M'+px+' '+a.y+'H'+mid+'V'+y+'H'+qx;
    }
    const p=doc.createElementNS(ns,'path');p.setAttribute('d',d);
    if(run.matches[i].winner===run.team)p.classList.add('is-mine');
    if(stop===cards.length&&run.champion)p.classList.add('is-final');
    svg.append(p);
   }
  }
  drawLinks();
  if(typeof ResizeObserver==='function'){
   const ro=new ResizeObserver(drawLinks);
   ro.observe(grid);for(const c of cards)ro.observe(c);
   layoutObservers.set(container,ro);
  }
  return section;
 }
 return Object.freeze({TEAMS,create,render});
});
