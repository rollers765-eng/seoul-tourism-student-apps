const POP=(()=>{
 const N=8, CELLS=N*N, K=6;
 const tile=(c,s='')=>({c,s});
 function random(seed){let n=(seed>>>0)||1;return()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return(n>>>0)/4294967296;};}
 const valid=i=>Number.isInteger(i)&&i>=0&&i<CELLS;
 const adjacent=(i,j)=>valid(i)&&valid(j)&&Math.abs(i%N-j%N)+Math.abs((i/N|0)-(j/N|0))===1;
 function swap(b,i,j){const v=b.slice();[v[i],v[j]]=[v[j],v[i]];return v;}
 function find(b){
  const hits=new Set(), groups=[];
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
  for(let i=0;i<CELLS;i++)if(b[i]?.s)return [i];
  for(let i=0;i<CELLS;i++)for(const j of [i+1,i+N])if(adjacent(i,j)&&find(swap(b,i,j)).hits.size)return [i,j];
  return null;
 }
 function generate(rng=Math.random){
  for(let attempt=0;attempt<150;attempt++){const b=[];
   for(let i=0;i<CELLS;i++){const x=i%N,y=i/N|0;const opts=[];
    for(let c=0;c<K;c++){if(x>1&&b[i-1]?.c===c&&b[i-2]?.c===c)continue;if(y>1&&b[i-N]?.c===c&&b[i-2*N]?.c===c)continue;if(x&&y&&b[i-1]?.c===c&&b[i-N]?.c===c&&b[i-N-1]?.c===c)continue;opts.push(c);}
    b.push(tile(opts[Math.floor(rng()*opts.length)]));
   }
   if(hint(b))return b;
  }
  return Array.from({length:CELLS},(_,i)=>tile([1,0,1,2,3,4,5,2,0,1,0,3,4,5,2,3][i%16]??0));
 }
 function affected(board,i,code){
  const x=i%N,y=i/N|0,res=[];
  for(let j=0;j<CELLS;j++)if(
   (code==='row'&&(j/N|0)===y)||(code==='col'&&j%N===x)||
   (code==='burst'&&Math.abs(j%N-x)<=1&&Math.abs((j/N|0)-y)<=1)||
   (code==='star'&&board[j]?.c===board[i].c))res.push(j);
  return res;
 }
 function gravity(board,rng){const b=board.slice();for(let col=0;col<N;col++){const keep=[];for(let y=N-1;y>=0;y--){const cell=b[y*N+col];if(cell)keep.push(cell);}for(let y=N-1;y>=0;y--)b[y*N+col]=keep[N-1-y]??tile(Math.floor(rng()*K));}return b;}
 function run(board,move,ices,rng=Math.random){
  if(move.length===2&&!adjacent(...move))return null;
  if(move.length===1&&(!valid(move[0])||!board[move[0]]?.s))return null;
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
    for(const j of affected(b,i,b[i].s))f.hits.add(j);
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
 return {N,K,tile,random,adjacent,swap,find,hint,generate,run};
})();
if(typeof module!=='undefined')module.exports=POP;
