// arcade/index.html의 애니팡팡고 규칙을 글자 그대로 옮긴 것. tests/arcade-classic-rank.test.cjs가 같은지 확인한다.
const POP=(()=>{
 const N=8, CELLS=N*N, K=6, EXPANDED_K=8, SEED_V2=0x100000000, SEED_V3=0x200000000, SEED_V4=0x300000000, SEED_V5=0x400000000;
 const STAGE_MS=60000, STAGE_ICE=Object.freeze([[19,20,43,44],[10,13,19,20,43,44,50,53],[9,10,13,14,18,21,42,45,49,50,53,54]].map(a=>Object.freeze(a)));
 const TARGET=Object.freeze([600,1100,1650]);
 const CUTS=[[],[0,7,56,63],[0,1,6,7,8,15,48,55,56,57,62,63]].map(a=>new Set(a));
 const classicTargets=Object.freeze([650,950,1250,1550,1850,2150,2450,2750,3050,3450]);
 const classicCuts=[
  [],[0,7,56,63],[0,1,6,7,8,15,48,55,56,57,62,63],
  [0,7,8,15,48,55,56,63],
  [0,1,6,7,56,57,62,63],
  [8,15,16,23,24,31,32,39,40,47,48,55],
  [0,1,2,5,6,7,8,15,48,55,56,57,58,61,62,63],
  [0,1,6,7,8,15,24,31,32,39,48,55,56,57,62,63],
  [0,7,16,23,24,25,30,31,32,33,38,39,40,47,56,63],
  [0,1,6,7,8,15,24,31,32,39,48,55,56,57,62,63,27,28,35,36]
 ].map(s=>new Set(s));
 const classicIce=classicCuts.map((cut,i)=>Object.freeze(
  [...new Set(STAGE_ICE[Math.min(i,2)].concat([11,12,17,22,25,30,33,38,41,46,51,52]))]
   .filter(cell=>!cut.has(cell)).slice(0,4+i*2)
 ));
 const wideCuts=[...classicCuts.slice(0,5),[],[0,8,72,80],[0,80],[0,8,72,80],[]].map(a=>a instanceof Set?a:new Set(a));
 const size=(seed,stage)=>seed>=SEED_V5&&stage>=5?9:8;
 const wideIce=[...classicIce.slice(0,5),[10,16,22,38,42,58,64,70],[10,16,22,30,32,48,50,58,64,70],[10,16,20,24,30,32,48,50,56,60,64,70],[10,16,20,24,28,34,38,42,46,52,56,60,64,70],[10,16,20,22,24,28,34,38,42,46,52,56,58,60,64,70]].map(a=>Object.freeze(a));
 const goals=seed=>seed>=SEED_V4?classicTargets:TARGET;
 const ices=seed=>seed>=SEED_V5?wideIce:seed>=SEED_V4?classicIce:STAGE_ICE;
 function stageRandom(seed,stage){return random(stageSeed(seed,stage),seed>=SEED_V5?wideCuts[stage]:seed>=SEED_V4?classicCuts[stage]:seed>=SEED_V3?CUTS[stage]:null,size(seed,stage));}
 function stageSeed(seed,stage){return (seed>=SEED_V5?SEED_V5:seed>=SEED_V4?SEED_V4:seed>=SEED_V3?SEED_V3:SEED_V2)+((((seed>>>0)+Math.imul(stage,0x9e3779b9))>>>0)||1);}
 const tile=(c,s='')=>({c,s});
 function random(seed,cut=null,width=N){
  let n=(seed>>>0)||1;
  const next=()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return(n>>>0)/4294967296;};
  return Object.defineProperties(next,{tileCount:{value:seed>=SEED_V2&&seed<SEED_V3?EXPANDED_K:K},cut:{value:cut},width:{value:width}});
 }
 const valid=(i,n=N)=>Number.isInteger(i)&&i>=0&&i<n*n;
 const adjacent=(i,j,N=8)=>valid(i,N)&&valid(j,N)&&Math.abs(i%N-j%N)+Math.abs((i/N|0)-(j/N|0))===1;
 function swap(b,i,j){const v=b.slice();[v[i],v[j]]=[v[j],v[i]];return v;}
 function find(b){
  const N=Math.sqrt(b.length),hits=new Set(),groups=[];
  const add=(cells,special='')=>{cells.forEach(i=>hits.add(i));groups.push({cells,special});};
  for(let n=0;n<N;n++)for(const [step,base,axis] of [[1,n*N,'row'],[N,n,'col']]){
   let i=0;
   while(i<N){const first=base+i*step, c=b[first]?.c;if(c===undefined){i++;continue;}let j=i+1;while(j<N&&b[base+j*step]?.c===c)j++;
    const length=j-i;if(length>=3)add(Array.from({length},(_,k)=>first+k*step),length>=5?'star':length===4?axis:'');i=j;
   }
  }
  for(let y=0;y<N-1;y++)for(let x=0;x<N-1;x++){const i=y*N+x,c=b[i]?.c;if(c!==undefined&&[i+1,i+N,i+N+1].every(j=>b[j]?.c===c))add([i,i+1,i+N,i+N+1],'burst');}
  return {hits,groups};
 }
 function hint(b){
  const N=Math.sqrt(b.length),CELLS=b.length;
  for(let i=0;i<CELLS;i++)if(b[i]?.s)return [i];
  for(let i=0;i<CELLS;i++)for(const j of [i+1,i+N])if(adjacent(i,j,N)&&b[i]&&b[j]&&find(swap(b,i,j)).hits.size)return [i,j];
  return null;
 }
 function generate(rng=Math.random){
  const N=rng.width??8,CELLS=N*N;
  for(let attempt=0;attempt<150;attempt++){const b=[];
   for(let i=0;i<CELLS;i++){if(rng.cut?.has(i)){b.push(null);continue;}const x=i%N,y=i/N|0;const opts=[];
    for(let c=0;c<(rng.tileCount??K);c++){if(x>1&&b[i-1]?.c===c&&b[i-2]?.c===c)continue;if(y>1&&b[i-N]?.c===c&&b[i-2*N]?.c===c)continue;if(x&&y&&b[i-1]?.c===c&&b[i-N]?.c===c&&b[i-N-1]?.c===c)continue;opts.push(c);}
    b.push(tile(opts[Math.floor(rng()*opts.length)]));
   }
   if(hint(b))return b;
  }
  return Array.from({length:CELLS},(_,i)=>rng.cut?.has(i)?null:tile([1,0,1,2,3,4,5,2,0,1,0,3,4,5,2,3][i%16]??0));
 }
 function affected(board,i,code){
  const N=Math.sqrt(board.length),CELLS=board.length,x=i%N,y=i/N|0,res=[];
  for(let j=0;j<CELLS;j++)if(
   (code==='row'&&(j/N|0)===y)||(code==='col'&&j%N===x)||
   (code==='burst'&&Math.abs(j%N-x)<=1&&Math.abs((j/N|0)-y)<=1)||
   (code==='star'&&board[j]?.c===board[i].c))res.push(j);
  return res;
 }
 function gravity(board,rng){
  const N=Math.sqrt(board.length),b=board.slice();
  for(let col=0;col<N;col++){
   let segment=[];
   function drop(){
    const keep=segment.flatMap(i=>b[i]?[b[i]]:[]);
    segment.forEach((i,k)=>{b[i]=keep[k]??tile(Math.floor(rng()*(rng.tileCount??K)));});
    segment=[];
   }
   for(let y=N-1;y>=0;y--){const i=y*N+col;if(rng.cut?.has(i)){drop();b[i]=null;}else segment.push(i);}
   drop();
  }
  return b;
 }
 function run(board,move,ices,rng=Math.random){
  if(move.length===2&&(!adjacent(...move,Math.sqrt(board.length))||move.some(i=>!board[i])))return null;
  if(move.length===1&&(!valid(move[0],Math.sqrt(board.length))||!board[move[0]]?.s))return null;
  if(![1,2].includes(move.length))return null;
  let b=move.length===2?swap(board,...move):board.slice(), specialCount=0,score=0;
  const ice=new Set(ices),events=[];
  for(let depth=1;depth<=25;depth++){
   const f=find(b);if(depth===1&&move.length===1)f.hits.add(move[0]);
   if(!f.hits.size){if(depth===1)return null;break;}
   const specialPriority={star:3,burst:2,row:1,col:1}, created=new Map(), used=new Set();
   for(const g of f.groups.filter(x=>x.special).sort((a,b)=>specialPriority[b.special]-specialPriority[a.special])){
    if(g.cells.some(x=>used.has(x)))continue;
    const j=[...(depth===1?move.slice().reverse():[]),...g.cells].find(x=>g.cells.includes(x)&&!b[x].s);
    if(j===undefined)continue;
    created.set(j,tile(b[j].c,g.special));g.cells.forEach(x=>used.add(x));
   }
   const triggered=new Set();
   for(const i of f.hits){if(!b[i]?.s||triggered.has(i))continue;triggered.add(i);
    for(const j of affected(b,i,b[i].s))if(b[j])f.hits.add(j);
   }
   let broken=0;for(const i of f.hits)if(ice.delete(i))broken++;
   specialCount+=created.size;score+=f.hits.size*(18+5*depth)+broken*35+created.size*45;
   const old=b, next=b.slice();for(const i of f.hits)next[i]=created.get(i)||null;
   b=gravity(next,rng);
   events.push({board:b,old,cleared:[...f.hits].filter(i=>!created.has(i)),ice:new Set(ice),special:created.size,triggered:triggered.size,depth});
  }
  if(find(b).hits.size||!hint(b)){b=generate(rng);events.push({board:b,old:b,cleared:[],ice:new Set(ice),special:0,triggered:0,depth:0,shuffled:true});}
  return {board:b,ice,score,specialCount,events};
 }
 return {N,K,EXPANDED_K,SEED_V2,SEED_V3,SEED_V4,SEED_V5,size,wideCuts,TARGET,CUTS,classicTargets,classicCuts,classicIce,goals,ices,stageRandom,STAGE_MS,STAGE_ICE,stageSeed,tile,random,adjacent,swap,find,hint,generate,run};
})();
export default POP;
