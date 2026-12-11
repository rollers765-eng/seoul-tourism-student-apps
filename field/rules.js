(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FieldRules=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const DIR={up:0,right:1,down:2,left:3},dx=[0,1,0,-1],dy=[-1,0,1,0], STEP=133;
 const names=['나','돌파형','견제형','수비형'];
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const random=seed=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
 const SERIES_WEATHER=[
  {id:'clear',label:'맑음',icon:'☀'},
  {id:'rain',label:'가랑비',icon:'☂'},
  {id:'snow',label:'눈',icon:'❄'}
 ];
 class Series{
  constructor(){this.results=[];}
  get done(){return this.results.length>=SERIES_WEATHER.length;}
  get round(){return Math.min(this.results.length+1,SERIES_WEATHER.length);}
  get weather(){return SERIES_WEATHER[this.round-1];}
  add(result,size){
   if(this.done||!result?.rank||result.rank.length!==4||!(size>0))return false;
   this.results.push(result.rank.map(row=>({...row,percent:100*row.area/size,points:5-row.rank})));
   return true;
  }
  standings(){
   const rows=names.map((_,id)=>({id,points:0,percent:0}));
   for(const result of this.results)for(const row of result){
    rows[row.id].points+=row.points;rows[row.id].percent+=row.percent/this.results.length;
   }
   rows.sort((a,b)=>b.points-a.points||b.percent-a.percent||a.id-b.id);
   rows.forEach((r,i)=>{r.rank=i&&r.points===rows[i-1].points&&Math.abs(r.percent-rows[i-1].percent)<1e-8?rows[i-1].rank:i+1;});
   return rows;
  }
 }
 class Match{
  constructor({practice=false,seed=Date.now(),limit=practice?90:Math.ceil(90000/STEP)}={}){
   this.w=38;this.h=24;this.size=this.w*this.h;this.practice=practice;this.limit=limit;this.frame=0;this.result=null;this.events=[];
   this.owner=new Int8Array(this.size).fill(-1);this.core=new Int8Array(this.size).fill(-1);this.armor=new Int8Array(this.size);this.rnd=random(seed>>>0);
   this.teams=[[4,5],[33,18],[5,18],[33,5]].map(([x,y],id)=>{
    const start=y*this.w+x;
    for(let j=y-2;j<=y+2;j++)for(let i=x-2;i<=x+2;i++)this.owner[j*this.w+i]=id;
    // 시작 사각형 5×5 전체가 보호 구역(core): 누구도 덮어씌울 수 없다.
    for(let j=y-2;j<=y+2;j++)for(let i=x-2;i<=x+2;i++)this.core[j*this.w+i]=id;
    return {id,name:names[id],start,pos:start,prev:start,dir:null,lives:3,shield:0,combo:0,bestCombo:0,score:0,cuts:0,claims:0,trail:[],trailOrigin:null,line:new Set(),route:[],cooldown:id?5+id*3:0};
   });
   if(practice){
    this.teams.slice(1).forEach(t=>{t.lives=0;for(let i=0;i<this.size;i++)if(this.owner[i]===t.id){this.owner[i]=-1;this.core[i]=-1;}});
   }
  }
  next(i,d){
   if(d==null||!Number.isInteger(d)||d<0||d>3)return -1;
   const x=i%this.w+dx[d],y=Math.floor(i/this.w)+dy[d];
   return x<0||x>=this.w||y<0||y>=this.h?-1:y*this.w+x;
  }
  distance(a,b){return Math.abs(a%this.w-b%this.w)+Math.abs(Math.floor(a/this.w)-Math.floor(b/this.w));}
  // 네 방향 중 이동 가능한 칸이 하나라도 있는가. 보드 안 + 자기 선 위가 아닌 칸이면
  // 이동 가능하고, 자기 땅으로 돌아가는 칸도 이동 가능하므로 따로 제외하지 않는다.
  hasExit(t){
   for(let d=0;d<4;d++){const j=this.next(t.pos,d);if(j>=0&&!t.line.has(j))return true;}
   return false;
  }
  count(id){let n=0;for(const t of this.owner)if(t===id)n++;return n;}
  percent(id){return 100*this.count(id)/this.size;}
  // Find only components newly separated by this run. The largest remaining
  // piece of each old component stays outside; do not fill unrelated pockets.
  capture(t){
   const line=t.line, touched=new Set(), enclosed=[];
   const beforeSeen=new Uint8Array(this.size), afterSeen=new Uint8Array(this.size);
   const expand=(start,seen,excludeLine)=>{
    const q=[start];seen[start]=1;
    for(let k=0;k<q.length;k++)for(let d=0;d<4;d++){
     const j=this.next(q[k],d);
     if(j<0||seen[j]||this.owner[j]===t.id||(excludeLine&&line.has(j)))continue;
     seen[j]=1;q.push(j);
    }
    return q;
   };
   for(const k of line){
    if(beforeSeen[k])continue;
    const before=expand(k,beforeSeen,false),parts=[];
    for(const j of before)if(!line.has(j)&&!afterSeen[j])parts.push(expand(j,afterSeen,true));
    parts.sort((a,b)=>b.length-a.length);
    if(parts.length)parts.shift();
    // AI는 한 번에 큰 빈 공간을 통째로 삼키지 못한다: 상한을 넘는 빈틈은 남겨둔다.
    // 돌파형은 15칸, 다른 AI는 25칸. (플레이어의 큰 고리는 그대로 인정한다.)
    if(t.id!==0){const cap=t.id===1?15:25;for(let pi=parts.length-1;pi>=0;pi--)if(parts[pi].length>cap)parts.splice(pi,1);}
    parts.forEach(a=>a.forEach(i=>enclosed.push(i)));
   }
   // 남의 땅은 한 번 덮으면 흔들리기만 하고(armor=1), 두 번째 덮어야 빼앗긴다.
   // AI가 플레이어 땅을 덮을 때는 두 번 흔들려야 빼앗긴다(armor 1→2→빼앗김).
   let armored=false,shookPlayer=false;
   for(const i of [...line,...enclosed]){
    if(this.core[i]<0&&this.owner[i]!==t.id){
     if(this.owner[i]>=0){
      if(!this.armor[i]){this.armor[i]=1;armored=true;if(t.id!==0&&this.owner[i]===0)shookPlayer=true;continue;}
      if(t.id!==0&&this.owner[i]===0&&this.armor[i]===1){this.armor[i]=2;armored=true;shookPlayer=true;continue;}
      this.armor[i]=0;
     }
     this.owner[i]=t.id;this.armor[i]=0;touched.add(i);
    }
   }
   if(armored)this.events.push({type:'armor',id:t.id,shookPlayer});
   const risk=Math.min(100,line.size*5);t.trail=[];t.trailOrigin=null;line.clear();
   if(!touched.size){t.combo=0;return;}
   t.combo=Math.min(3,t.combo+1);
   t.bestCombo=Math.max(t.bestCombo,t.combo);t.claims++;
   const points=touched.size*10*t.combo+Math.round(touched.size*risk/10);
   t.score+=points;
   // 역할별 점령 후 대기: 돌파형 짧게, 견제형 중간, 수비형 길게.
   // 돌파형 소프트 상한: 점령률이 12%를 넘으면 대기가 길어져 20% 언저리에서 속도가 꺾인다.
   // (고리 크기만 줄여서는 라운드당 반복 횟수를 막지 못해 평균 29.5%까지 갔다.)
   if(t.id!==0){
    t.route=[];t.dir=null;
    let cd=(t.id===1?28:t.id===2?30:38)+Math.floor(this.rnd()*(t.id===1?11:12));
    if(t.id===1){const p=this.percent(1);if(p>12)cd=Math.round(cd*Math.min(2,1+(p-12)/8));}
    t.cooldown=cd;
   }
   this.events.push({type:'claim',id:t.id,cells:[...touched],risk,combo:t.combo,points});
  }
  cut(t,by){
   t.lives--;t.trail=[];t.trailOrigin=null;t.line.clear();t.combo=0;t.route=[];t.dir=null;t.cooldown=4;
   t.pos=t.prev=t.start;t.shield=t.lives?12:0;
   if(by&&by!==t)by.cuts++;
   this.events.push({type:'cut',id:t.id,by:by?.id,lives:t.lives});
  }
  finish(reason){
   const rank=this.teams.filter(t=>!this.practice||t.id===0).map(t=>({
    id:t.id,name:t.name,area:this.count(t.id),score:t.score,cuts:t.cuts,combo:t.bestCombo,lives:t.lives
   })).sort((a,b)=>b.area-a.area||a.id-b.id);
   rank.forEach((r,i)=>{r.rank=i&&r.area===rank[i-1].area?rank[i-1].rank:i+1;});
   this.result={reason,rank};this.events.push({type:'end',reason});
  }
  // One grid step for everyone. Cuts at this step happen before closing loops.
  step(commands,coast=false){
   if(this.result)return;
   this.events=[];this.frame++;
   const moves=this.teams.map(t=>{
    t.prev=t.pos;if(t.shield)t.shield--;
    if(!t.lives)return -1;
    // 소프트락 방지: 자기 선으로 둘러싸인 포켓 안에 갇히면 선을 푼다.
    // 선 위의 칸으로는 이동할 수 없어 네 방향이 모두 막히면 점령도 죽음도 없이
    // 라운드 끝까지 멈춰 있게 된다. 입력이 없어도 검사해야 한다.
    if(t.trail.length&&!this.hasExit(t)){
     t.line.clear();t.trail=[];t.trailOrigin=null;t.combo=0;
     this.events.push({type:'stuck',id:t.id});
    }
    let d=commands[t.id];if(d==null&&coast)d=t.dir;
    if(d==null)return -1;
    if(t.trail.length&&t.dir!==null&&((d+2)%4)===t.dir)d=t.dir;
    const i=this.next(t.pos,d);
    if(i<0||t.line.has(i)){t.dir=null;return -1;}
    t.dir=d;return i;
   });
   const broken=new Map();
   this.teams.forEach(t=>{
    const i=moves[t.id];if(i<0)return;
    for(const rival of this.teams){
     // 꼬리 절단은 주인의 현재 위치에서 3칸 이상 떨어진 선에서만 일어난다.
     // 자기 땅 근처를 스치는 것만으로는 끊기지 않아 느린 방향 전환으로도 버틸 수 있다.
     if(rival!==t&&rival.lives&&rival.line.has(i)&&!broken.has(rival.id)&&this.distance(i,rival.pos)>=3)broken.set(rival.id,t);
    }
   });
   broken.forEach((by,id)=>this.cut(this.teams[id],by));
   this.teams.forEach(t=>{
    const i=moves[t.id];if(i<0||broken.has(t.id))return;
    t.pos=i;
    if(this.owner[i]===t.id){if(t.trail.length)this.capture(t);}
    else {if(!t.trail.length)t.trailOrigin=t.prev;t.trail.push(i);t.line.add(i);}
   });
   if(!this.practice&&this.teams.some(t=>this.count(t.id)*5>=this.size*3))this.finish('majority');
   else if(this.frame>=this.limit)this.finish(this.practice?'practice':'time');
  }
  shortest(t,predicate,maxDepth=45){
   const seen=new Int16Array(this.size).fill(-2),via=new Int8Array(this.size),depth=new Uint8Array(this.size),q=[t.pos];seen[t.pos]=-1;
   for(let n=0;n<q.length;n++){
    const i=q[n];
    if(i!==t.pos&&predicate(i)){
     const path=[];let j=i;while(seen[j]>=0){path.push(via[j]);j=seen[j];}return path.reverse();
    }
    if(depth[i]>=maxDepth)continue;
    for(let k=0;k<4;k++){
     const d=(k+t.id)%4,j=this.next(i,d);
     if(j<0||seen[j]!==-2||t.line.has(j)||(this.core[j]>=0&&this.core[j]!==t.id))continue;
     if(i===t.pos&&t.trail.length&&t.dir!==null&&(d+2)%4===t.dir)continue;
     seen[j]=i;via[j]=d;depth[j]=depth[i]+1;q.push(j);
    }
   }
   return [];
  }
  plan(t){
   if(t.trail.length){return this.shortest(t,i=>this.owner[i]===t.id);}
   // Hunter considers any nearby exposed trail, not specifically the human.
   // 견제형만 사냥하고, 확률·범위를 더 낮춰 플레이어가 숨 돌릴 틈을 준다.
   if(t.id===2&&this.rnd()<.2){
    const seen=new Set();
    for(const r of this.teams)if(r.id!==t.id&&r.lives)for(const i of r.trail)if(this.distance(i,t.pos)<=4)seen.add(i);
    if(seen.size){const hunt=this.shortest(t,i=>seen.has(i),4);if(hunt.length)return hunt;}
   }
   let best=[],score=-Infinity;
   // Compose a closed rectangular excursion from the owned edge.
   const border=[];
   for(let i=0;i<this.size;i++)if(this.owner[i]===t.id&&this.distance(t.pos,i)<=16){
    for(let d=0;d<4;d++){
     const j=this.next(i,d);if(j>=0&&this.owner[j]!==t.id&&this.core[j]<0)border.push([i,d]);
    }
   }
   if(!border.length)return [];
   for(let k=0;k<Math.min(95,border.length*3);k++){
    const [start,out]=border[Math.floor(this.rnd()*border.length)];
    const side=(out+(this.rnd()<.5?1:3))%4,back=(out+2)%4;
    // 역할별 고리 크기 상한: 한 번의 점령이 필드의 1/4을 넘지 않게 한다.
    // 돌파형 3 × 3칸, 견제형 3 × 3칸, 수비형 2-3 × 2칸.
    const reach=t.id===1?3:t.id===2?3:2+Math.floor(this.rnd()*2);
    const width=t.id===1?3:t.id===2?3:2+Math.floor(this.rnd()*1);
    const route=[];let i=start,valid=true,exit=0,gain=0;
    for(const [d,len] of [[out,reach],[side,width],[back,reach+3]]){
     if(!valid||exit)break;
     for(let p=0;p<len;p++){
      i=this.next(i,d);
      if(i<0||(this.core[i]>=0&&this.core[i]!==t.id)){valid=false;break;}
      route.push(d);if(this.owner[i]!==t.id)gain++;
      else if(d===back&&p>=1){exit=1;break;}else {valid=false;break;}
     }
    }
    if(!valid||!exit)continue;
    const cost=this.distance(t.pos,start);
    const rank=(reach*width+gain)*.8-cost*(t.id===3?2.2:1.5)+this.rnd()*8;
    if(rank<=score)continue;
    const access=this.shortest(t,i=>i===start,22);
    if(start!==t.pos&&!access.length)continue;
    // The route to the launch cell must remain within owned cells.
    let a=t.pos;if(!access.every(d=>{a=this.next(a,d);return this.owner[a]===t.id;}))continue;
    score=rank;best=access.concat(route);
   }
   if(best.length)return best;
   return [];
  }
  tick(playerDirection){
   const commands={0:playerDirection};
   if(!this.practice)for(const t of this.teams.slice(1)){
    if(!t.lives)continue;
    if(t.cooldown>0){t.cooldown--;continue;}
    if(t.route.length){
     const j=this.next(t.pos,t.route[0]);
     if(j<0||t.line.has(j)||(this.core[j]>=0&&this.core[j]!==t.id))t.route=[];
    }
    if(!t.route.length){t.route=this.plan(t);if(!t.route.length){t.dir=null;t.cooldown=8;}}
    if(t.route.length)commands[t.id]=t.route.shift();
   }
   this.step(commands,true);
  }
 }
 return {Match,Series,SERIES_WEATHER,DIR,STEP,clamp};
});

