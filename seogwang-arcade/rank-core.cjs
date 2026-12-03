const POLICY=(()=>{
 const DAY=86400000,KST=9*3600000;
 function week(ms){const d=new Date(ms+KST);d.setUTCHours(0,0,0,0);return new Date(d.getTime()-((d.getUTCDay()+6)%7)*DAY).toISOString().slice(0,10);}
 function closes(w){return new Date(Date.parse(w+'T00:00:00+09:00')+7*DAY).toISOString();}
 function nickname(raw){
  if(typeof raw!=='string'||raw.length>64)return null;
  const label=raw.normalize('NFKC').trim(),key=label.toLowerCase();
  if(!/^[가-힣a-zA-Z0-9_-]{2,12}$/.test(label)||!/^[\p{L}\d]/u.test(label)||!/[가-힣a-zA-Z]/.test(label)
   ||/씨발|시발|씹|병신|개새끼|좆|지랄|fuck|shit|bitch|dick|kkk/.test(key))return null;
  return {label,key};
 }
 function replay(trace,end,cause,g){
  if(!Array.isArray(trace)||trace.length>420||!Number.isInteger(end)||end<0||end>60000||!['time','miss'].includes(cause))return null;
  if(cause==='time'&&end!==60000)return null;
  let s=g.initial(0), last=-1000;
  for(let i=0;i<trace.length;i++){
   const t=trace[i];
   if(!Number.isInteger(t)||t<0||t>=60000||t>end||t-last<55||s.ended)return null;
   const top=s.blocks.at(-1), speed=.095+Math.min(s.blocks.length-1,14)*.009;
   s=g.drop(s,g.movingX(g.W-top.width,s.move,t,speed),t);
   if(s.ended&&(cause!=='miss'||i!==trace.length-1||end!==t))return null;
   last=t;
  }
  if(cause==='miss'&&s.ended!=='miss')return null;
  return {score:s.score,floors:s.blocks.length-1};
 }
 return {week,closes,nickname,replay};
})();
if(typeof module!=='undefined')module.exports=POLICY;
