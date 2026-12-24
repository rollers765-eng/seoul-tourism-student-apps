(function(global) {
  'use strict';

  const departments = [
    {id:'cafe', name:'카페경영과', icon:'☕'},
    {id:'tourism', name:'관광서비스과', icon:'✈️'},
    {id:'culinary', name:'외식조리과', icon:'🍳'}
  ];
  const TEAMS = Object.freeze([1,2,3].flatMap(grade => departments.map(d => Object.freeze({
    ...d, grade, key:d.id+'-'+grade, label:grade+'학년 '+d.name
  }))));
  const match = (name,stage,teams=[null,null])=>({name,stage,teams,winner:null,score:[0,0]});

  class Bracket {
    constructor(teamKey,random=Math.random) {
      this.team = TEAMS.find(t=>t.key===teamKey);
      if (!this.team) throw new Error('unknown tournament team');
      this.random = random;
      const seeds = TEAMS.map(t=>({t,tie:random()}))
        .sort((a,b)=>b.t.grade-a.t.grade || a.tie-b.tie).map(s=>s.t);
      this.matches = [
        match('예선',1,[seeds[7],seeds[8]]),
        match('8강 A',2,[seeds[0],null]),match('8강 B',2,[seeds[3],seeds[4]]),
        match('8강 C',2,[seeds[1],seeds[6]]),match('8강 D',2,[seeds[2],seeds[5]]),
        match('준결승 A',3),match('준결승 B',3),match('결승',4)
      ];
      this.feeds = [[1,1],[5,0],[5,1],[6,0],[6,1],[7,0],[7,1],null];
      this.current = null;
      this.settle();
    }
    settle() {
      this.current = null;
      for (let i=0;i<this.matches.length;i++) {
        const m=this.matches[i];
        if(m.winner || m.teams.some(t=>!t)) continue;
        if (m.teams.some(t=>t.key===this.team.key)) { this.current=m; continue; }
        const [a,b]=m.teams;
        const side=this.random()<.5+.12*(a.grade-b.grade)?0:1;
        m.score[side]=2; m.score[1-side]=this.random()<.6?1:0;
        this.complete(i,side);
      }
    }
    complete(i,side) {
      const m=this.matches[i]; m.winner=m.teams[side];
      const to=this.feeds[i];
      if (to) this.matches[to[0]].teams[to[1]]=m.winner;
    }
    get opponent() { return this.current?.teams.find(t=>t.key!==this.team.key)||null; }
    get gameNumber() { return this.current ? this.current.score[0]+this.current.score[1]+1 : 0; }
    play(won) {
      if (!this.current) throw new Error('no active match');
      const m=this.current, i=this.matches.indexOf(m);
      const mine=m.teams.findIndex(t=>t.key===this.team.key);
      const side=won?mine:1-mine;
      m.score[side]++;
      let status='ongoing';
      if(m.score[side]===2) {
        this.complete(i,side);
        if(!won) { status='eliminated'; this.settle(); }
        else if(i===7) { status='champion'; this.current=null; }
        else { status='advanced'; this.settle(); }
      }
      return {status, name:m.name, score:[m.score[mine],m.score[1-mine]], opponent:m.teams[1-mine]};
    }
    // 새로고침하거나 나갔다 와도 이어 할 수 있게 대진표를 저장용 자료로 바꾸고, 다시 되살린다.
    toJSON() {
      return {team:this.team.key,matches:this.matches.map(m=>({teams:m.teams.map(t=>t?.key||null),winner:m.winner?.key||null,score:m.score.slice()}))};
    }
    static restore(data,random=Math.random) {
      const find=key=>TEAMS.find(t=>t.key===key)||null;
      const b=new Bracket(data.team,random);
      if(!Array.isArray(data.matches)||data.matches.length!==b.matches.length) throw new Error('bad bracket');
      b.matches.forEach((m,i)=>{
        const saved=data.matches[i];
        m.teams=[find(saved.teams[0]),find(saved.teams[1])];
        m.winner=find(saved.winner);
        m.score=[0,1].map(n=>[0,1,2].includes(saved.score[n])?saved.score[n]:0);
        if(m.winner&&!m.teams.includes(m.winner)) throw new Error('bad bracket');
      });
      b.settle();
      if(!b.current) throw new Error('finished bracket');
      return b;
    }
    rows() { return this.matches.map(m=>({...m,teams:m.teams.slice(),score:m.score.slice()})); }
  }
  // Columns mirror each other: quarters feed the semis, then the center final.
  // The portrait layout folds each wing vertically without changing the match order.
  const placements = ['playin','ql-top','ql-bottom','qr-top','qr-bottom','sl','sr','final'];
  const arrows = {
    wide: ['M100 50V150', 'M100 150H200V200H300', 'M100 250H200V200',
           'M900 150H800V200H700', 'M900 250H800V200', 'M350 200H650', 'M500 202V286'],
    portrait: ['M167 50V150',
      'M28 150H16V350H167', 'M28 250H16',
      'M972 150H984V350H833', 'M972 250H984',
      'M167 350H333V201H500', 'M833 350H667V201H500', 'M500 201V299']
  };
  function bracketLines(view) {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('class','sb-tree-lines sb-tree-lines-'+view);
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('viewBox','0 0 1000 '+(view==='wide'?300:400));
    svg.setAttribute('preserveAspectRatio','none');
    for (const d of arrows[view]) {
      const p=document.createElementNS(ns,'path');
      p.setAttribute('d',d);
      p.setAttribute('vector-effect','non-scaling-stroke');
      svg.append(p);
    }
    return svg;
  }

  function paintBracket(container,tournament) {
    const rows=tournament.rows();
    const tree=document.createElement('div');
    tree.className='sb-tree';
    tree.append(bracketLines('wide'),bracketLines('portrait'));
    for (const [index,match] of rows.entries()) {
      const row=document.createElement('article');
      row.classList.add('sb-tree-match','sb-tree-'+placements[index]);
      if (match.name===tournament.current?.name) {
        row.classList.add('current');
        row.setAttribute('aria-current','step');
      }
      const caption=document.createElement('b');
      caption.textContent=match.name;
      row.append(caption);
      match.teams.forEach((t,i)=>{
        const slot=document.createElement('span'),label=document.createElement('i'),score=document.createElement('strong');
        const waitingForPlayIn=index===1&&i===1;
        label.textContent=t?.label||(waitingForPlayIn?'예선 승자':'미정');
        if (t?.key===tournament.team.key) label.classList.add('mine');
        if (t && t.key===match.winner?.key) label.classList.add('winner');
        score.textContent=t ? String(match.score[i]) : '–';
        slot.append(label,score);
        row.append(slot);
      });
      tree.append(row);
    }
    const title=document.createElement('div'), emblem=document.createElement('div'), name=document.createElement('strong');
    title.className='sb-tree-champion';
    emblem.className='sb-tree-trophy';
    emblem.setAttribute('aria-hidden','true');
    emblem.textContent='🏆';
    const champion=rows[7].winner;
    name.className='sb-tree-champion-name';
    name.textContent=champion?.label||'우승팀 미정';
    if(champion) title.classList.add('has-champion');
    title.append(emblem,name);
    tree.append(title);
    const legend=document.createElement('p');
    legend.className='sb-tree-legend';
    legend.textContent='밑줄: 우리 팀 · 초록: 승리 팀 · 금색 테두리: 현재 경기';
    container.replaceChildren(tree,legend);
  }

  global.SnowbattleTournament = {TEAMS,Bracket,paintBracket};
})(window);
