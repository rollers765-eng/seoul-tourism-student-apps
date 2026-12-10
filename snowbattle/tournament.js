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
    rows() { return this.matches.map(m=>({...m,teams:m.teams.slice(),score:m.score.slice()})); }
  }
  global.SnowbattleTournament = {TEAMS,Bracket};
})(window);
