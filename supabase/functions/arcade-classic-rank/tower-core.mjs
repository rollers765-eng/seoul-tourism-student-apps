// arcade/index.html의 1탄 블록 탑 규칙을 글자 그대로 옮긴 것. tests/arcade-classic-rank.test.cjs가 같은지 확인한다.
const CORE=(()=>{
  const W=320, ROUND=60000;
  const initial=now=>({start:now,move:now,blocks:[{x:100,width:120}],score:0,streak:0,ended:null});
  const remaining=(s,now)=>Math.max(0,Math.ceil((s.start+ROUND-now)/1000));
  const movingX=(span,move,now,speed=.115)=>{
    if(span<=0)return 0;
    const v=Math.max(0,now-move)*speed%(2*span);
    return v<=span?v:2*span-v;
  };
  const drop=(s,x,now)=>{
    if(s.ended)return s;
    if(!remaining(s,now))return {...s,ended:'time'};
    const top=s.blocks.at(-1);
    const safe=Math.max(0,Math.min(W-top.width,x));
    const exact=Math.abs(safe-top.x)<=5;
    const l=exact?top.x:Math.max(safe,top.x);
    const w=exact?top.width:Math.min(safe+top.width,top.x+top.width)-l;
    if(w<7)return {...s,ended:'miss'};
    return {...s,move:now,blocks:[...s.blocks,{x:l,width:w}],score:s.score+(exact?150:100),streak:exact?s.streak+1:0};
  };
  return {W,initial,remaining,movingX,drop};
})();
export default CORE;
