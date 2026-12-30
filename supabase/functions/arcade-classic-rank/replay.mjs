import POP from './pop-core.mjs';
import CORE from './tower-core.mjs';

const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;

// 화면이 보낸 수를 같은 규칙으로 다시 놓아 점수를 센다. 규칙에 맞지 않으면 null.
// timeout은 도전하던 단계에서 멈춘 기록이고, 깬 단계 바로 다음에서 멈추면 수가 없어도 된다.
export function replayPop(seed,moves,outcome,reached){
 const stages=POP.classicTargets.length;
 if(!int(seed,POP.SEED_V5,POP.SEED_V5+0xffffffff)||!Array.isArray(moves)||!moves.length||moves.length>150*stages)return null;
 if(!['clear','timeout'].includes(outcome)||!int(reached,1,stages))return null;
 let i=0,total=0,played=0;
 for(let stage=0;stage<stages;stage++){
  const from=stage*POP.STAGE_MS,goal=POP.goals(seed)[stage],rng=POP.stageRandom(seed,stage);
  let board=null,ice=null,score=0,last=-1;
  while(i<moves.length&&Array.isArray(moves[i])&&moves[i][0]<from+POP.STAGE_MS){
   const move=moves[i];
   if((move.length!==2&&move.length!==3)||!move.every(v=>int(v,0,stages*POP.STAGE_MS))||move[0]<from||move[0]-from<last||score>=goal)return null;
   board??=POP.generate(rng);ice??=new Set(POP.ices(seed)[stage]);
   const result=POP.run(board,move.slice(1),ice,rng);
   if(!result)return null;
   board=result.board;ice=result.ice;score+=result.score;last=move[0]-from;i++;
  }
  total+=score;played+=last+1;
  if(score<goal){
   // 다 깨지 못한 단계가 마지막이어야 한다.
   return i===moves.length&&outcome==='timeout'&&reached===stage+1&&total>0?{score:total,played}:null;
  }
  if(stage===stages-1)return i===moves.length&&outcome==='clear'&&reached===stages?{score:total,played}:null;
 }
 return null;
}

// 1탄 블록 탑: 블록을 놓은 시각만으로 같은 판을 다시 만든다.
export function replayTower(trace,end,cause){
 if(!Array.isArray(trace)||trace.length>1200||!int(end,0,60000)||!['time','miss'].includes(cause))return null;
 let s=CORE.initial(0),last=-1000;
 for(const at of trace){
  if(!int(at,0,59999)||at-last<55||s.ended)return null;
  const span=CORE.W-s.blocks.at(-1).width,speed=.095+Math.min(s.blocks.length-1,14)*.009;
  s=CORE.drop(s,CORE.movingX(span,s.move,at,speed),at);last=at;
 }
 if(cause==='miss'?s.ended!=='miss'||end!==last:s.ended||end!==60000)return null;
 return {score:s.score,played:end};
}
