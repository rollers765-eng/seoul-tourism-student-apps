(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FieldRules=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const DIR={up:0,right:1,down:2,left:3,upRight:4,downRight:5,downLeft:6,upLeft:7};
 const dx=[0,1,0,-1,1,1,-1,-1],dy=[-1,0,1,0,-1,1,1,-1], STEP=133;
 const opposite=d=>d<4?(d+2)%4:4+(d-2)%4;
 const names=['나','돌파형','견제형','수비형'];
 // Planning only: shorter loops limit exposure; scoring and captures use the same rules.
 const bots=[null,{reach:3,reachRange:3,width:4,widthRange:3,rest:21,comfort:18},
  {reach:2,reachRange:3,width:3,widthRange:3,rest:35,comfort:20},
  {reach:2,reachRange:2,width:3,widthRange:2,rest:33,comfort:20}];
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const random=seed=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
 class Match{
  constructor({practice=false,seed=Date.now(),limit=practice?90:Math.ceil(90000/STEP)}={}){
   this.w=38;this.h=24;this.size=this.w*this.h;this.practice=practice;this.limit=limit;this.frame=0;this.result=null;this.events=[];
   this.owner=new Int8Array(this.size).fill(-1);this.core=new Int8Array(this.size).fill(-1);this.rnd=random(seed>>>0);
   this.teams=[[4,5],[33,18],[5,18],[33,5]].map(([x,y],id)=>{
    const start=y*this.w+x;
    for(let j=y-2;j<=y+2;j++)for(let i=x-2;i<=x+2;i++)this.owner[j*this.w+i]=id;
    for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)this.core[j*this.w+i]=id;
    return {id,name:names[id],start,pos:start,prev:start,dir:null,diagonalCredit:0,lives:3,shield:0,combo:0,bestCombo:0,score:0,cuts:0,cutTaken:0,claims:0,trail:[],trailOrigin:null,line:new Set(),route:[],cooldown:id?5+id*3:0};
   });
   if(practice){
    this.teams.slice(1).forEach(t=>{t.lives=0;for(let i=0;i<this.size;i++)if(this.owner[i]===t.id){this.owner[i]=-1;this.core[i]=-1;}});
   }
  }
  next(i,d){
   if(d==null||!Number.isInteger(d)||d<0||d>7)return -1;
   const x=i%this.w+dx[d],y=Math.floor(i/this.w)+dy[d];
   return x<0||x>=this.w||y<0||y>=this.h?-1:y*this.w+x;
  }
  // Diagonal traces can intersect between four tile centers without sharing a tile.
  crossesTrace(t,from,to){
   const x0=from%this.w,x1=to%this.w,y0=Math.floor(from/this.w),y1=Math.floor(to/this.w);
   if(Math.abs(x1-x0)!==1||Math.abs(y1-y0)!==1||!t.trail.length)return false;
   const a=y0*this.w+x1,b=y1*this.w+x0;
   if(!(t.line.has(a)||t.line.has(b)))return false;
   let prev=t.trailOrigin;
   for(const i of t.trail){if((prev===a&&i===b)||(prev===b&&i===a))return true;prev=i;}
   return false;
  }
  distance(a,b){return Math.abs(a%this.w-b%this.w)+Math.abs(Math.floor(a/this.w)-Math.floor(b/this.w));}
  count(id){let n=0;for(const t of this.owner)if(t===id)n++;return n;}
  percent(id){return 100*this.count(id)/this.size;}
  // Find only components newly separated by this run. The largest remaining
  // piece of each old component stays outside; do not fill unrelated pockets.
  capturedCells(t,line){
   const touched=new Set(), enclosed=[];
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
    parts.forEach(a=>a.forEach(i=>enclosed.push(i)));
   }
   for(const i of [...line,...enclosed])if(this.core[i]<0&&this.owner[i]!==t.id)touched.add(i);
   return touched;
  }
  capture(t){
   const line=t.line,touched=this.capturedCells(t,line);
   let stolen=0;
   for(const i of touched){if(this.owner[i]>=0)stolen++;this.owner[i]=t.id;}
   const risk=Math.min(100,line.size*5);t.trail=[];t.trailOrigin=null;line.clear();
   if(!touched.size){t.combo=0;return;}
   t.combo=Math.min(3,t.combo+1);
   t.bestCombo=Math.max(t.bestCombo,t.combo);t.claims++;
   const points=touched.size*10*t.combo+Math.round(touched.size*risk/10);
   t.score+=points;
   // Leave a short, visible planning beat inside safe territory.
   if(t.id!==0){t.route=[];t.dir=null;t.cooldown=bots[t.id].rest+Math.floor(this.rnd()*7);}
   this.events.push({type:'claim',id:t.id,cells:[...touched],stolen,risk,combo:t.combo,points});
  }
  cut(t,by){
   t.lives--;t.cutTaken++;t.trail=[];t.trailOrigin=null;t.line.clear();t.combo=0;t.route=[];t.dir=null;t.cooldown=4;
   t.pos=t.prev=t.start;t.diagonalCredit=0;t.shield=t.lives?12:0;
   if(by&&by!==t)by.cuts++;
   this.events.push({type:'cut',id:t.id,by:by?.id,lives:t.lives});
  }
  finish(reason){
   const rank=this.teams.filter(t=>!this.practice||t.id===0).map(t=>({
    id:t.id,name:t.name,area:this.count(t.id),score:t.score,cuts:t.cuts,cutTaken:t.cutTaken,combo:t.bestCombo,lives:t.lives
   })).sort((a,b)=>b.area-a.area||a.id-b.id);
   rank.forEach((r,i)=>{r.rank=i&&r.area===rank[i-1].area?rank[i-1].rank:i+1;});
   this.result={reason,rank};this.events.push({type:'end',reason});
  }
  // One grid step for everyone. Cuts at this step happen before closing loops.
  step(commands,coast=false,manualPlayer=false){
   if(this.result)return;
   this.events=[];this.frame++;
   const moves=this.teams.map(t=>{
    t.prev=t.pos;if(t.shield)t.shield--;
    if(!t.lives)return -1;
    const manual=manualPlayer&&t.id===0;
    let d=commands[t.id];if(d==null&&coast&&!manual)d=t.dir;
    if(d==null)return -1;
    if(t.trail.length&&t.dir!==null&&opposite(d)===t.dir){if(manual)return -1;d=t.dir;}
    const i=this.next(t.pos,d);
    if(i<0||t.line.has(i)||(d>=4&&this.crossesTrace(t,t.pos,i))){t.dir=null;t.diagonalCredit=0;return -1;}
    if(d>=4){
     if(t.dir===null||t.dir<4)t.diagonalCredit=Math.SQRT2-1;
     t.dir=d;t.diagonalCredit+=1;
     if(t.diagonalCredit+1e-9<Math.SQRT2)return -1;
     t.diagonalCredit-=Math.SQRT2;
    }else t.diagonalCredit=0;
    t.dir=d;return i;
   });
   const broken=new Map();
   this.teams.forEach(t=>{
    const i=moves[t.id];if(i<0)return;
    for(const rival of this.teams){
     if(rival!==t&&rival.lives&&(rival.line.has(i)||(t.dir>=4&&this.crossesTrace(rival,t.pos,i)))&&!broken.has(rival.id))broken.set(rival.id,t);
    }
   });
   broken.forEach((by,id)=>this.cut(this.teams[id],by));
   this.teams.forEach(t=>{
    const i=moves[t.id];if(i<0||broken.has(t.id))return;
    t.pos=i;
    if(this.owner[i]===t.id){if(t.trail.length)this.capture(t);}
    else {if(!t.trail.length)t.trailOrigin=t.prev;t.trail.push(i);t.line.add(i);}
   });
   if(!this.practice&&this.teams.some(t=>this.count(t.id)*2>=this.size))this.finish('majority');
   else if(this.frame>=this.limit)this.finish(this.practice?'practice':'time');
  }
  shortest(t,predicate,maxDepth=45,ownedOnly=false){
   const seen=new Int16Array(this.size).fill(-2),via=new Int8Array(this.size),depth=new Uint8Array(this.size),q=[t.pos];seen[t.pos]=-1;
   for(let n=0;n<q.length;n++){
    const i=q[n];
    if(i!==t.pos&&predicate(i)){
     const path=[];let j=i;while(seen[j]>=0){path.push(via[j]);j=seen[j];}return path.reverse();
    }
    if(depth[i]>=maxDepth)continue;
    for(let k=0;k<4;k++){
     const d=(k+t.id)%4,j=this.next(i,d);
     if(j<0||(ownedOnly&&this.owner[j]!==t.id)||seen[j]!==-2||t.line.has(j)||(this.core[j]>=0&&this.core[j]!==t.id))continue;
     if(i===t.pos&&t.trail.length&&t.dir!==null&&opposite(d)===t.dir)continue;
     seen[j]=i;via[j]=d;depth[j]=depth[i]+1;q.push(j);
    }
   }
   return [];
  }
  plan(t){
   if(t.trail.length){return this.shortest(t,i=>this.owner[i]===t.id);}
   // Hunter considers any nearby exposed trail, not specifically the human.
   if(t.id===2&&this.rnd()<.40){
    const seen=new Set();
    for(const r of this.teams)if(r.id!==t.id&&r.lives)for(const i of r.trail)if(this.distance(i,t.pos)<=7)seen.add(i);
    if(seen.size){const hunt=this.shortest(t,i=>seen.has(i),6);if(hunt.length)return hunt;}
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
    const profile=bots[t.id];
    const reach=profile.reach+Math.floor(this.rnd()*profile.reachRange);
    const width=profile.width+Math.floor(this.rnd()*profile.widthRange);
    const route=[],trail=new Set();let i=start,valid=true,exit=0,gain=0;
    for(const [d,len] of [[out,reach],[side,width],[back,reach+3]]){
     if(!valid||exit)break;
     for(let p=0;p<len;p++){
      i=this.next(i,d);
      if(i<0||(this.core[i]>=0&&this.core[i]!==t.id)){valid=false;break;}
      route.push(d);if(this.owner[i]!==t.id){gain++;trail.add(i);}
      else if(d===back&&p>=1){exit=1;break;}else {valid=false;break;}
     }
    }
    if(!valid||!exit)continue;
    const cost=this.distance(t.pos,start);
    const rank=(reach*width+gain)*.8-cost*(t.id===3?2.2:1.5)+this.rnd()*8;
    if(rank<=score)continue;
    const access=this.shortest(t,i=>i===start,22,true);
    if(start!==t.pos&&!access.length)continue;
    // An apparent small loop at a map edge can enclose a very large pocket.
    // Bots choose not to risk those routes; actual ownership keeps the standard rule.
    if(this.capturedCells(t,trail).size>profile.comfort)continue;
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
    if(!t.route.length){t.route=this.plan(t);if(!t.route.length){t.dir=null;t.cooldown=3;}}
    if(t.route.length)commands[t.id]=t.route.shift();
   }
   this.step(commands,true,true);
  }
 }
 return {Match,DIR,STEP,clamp};
});
