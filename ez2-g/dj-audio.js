"use strict";
const DJAudio = (() => {
  const labels={perfect:"퍼펙트!",awesome:"어썸!",great:"대단해!",fantastic:"판타스틱!",encourage:"사랑합니다!"};
  const keys=Object.keys(labels);
  function cues(){
    let previous;
    function reset(){previous=0;}
    reset();
    return {reset,next(grade,combo){
      if(grade==="MISS"){
        previous=0;
        return "encourage";
      }
      const fresh=combo>previous;
      previous=combo;
      if(!fresh)return null;
      return {10:"perfect",20:"awesome",30:"great"}[combo] || (combo>=50 && combo%10===0?"fantastic":null);
    }};
  }
  function scratch(ctx,reverse){
    const rate=ctx.sampleRate,buf=ctx.createBuffer(1,Math.ceil(rate*.128),rate),a=buf.getChannelData(0);
    let phase=0,seed=0x7f01be1d,low=0,ticks=0;
    for(let i=0;i<a.length;i++){
      const t=i/rate,u=i/(a.length-1);
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const noise=seed/0x80000000-1;
      low+=.34*(noise-low);
      const sweep=reverse?.25+u*.75:1-u*.75;
      phase+=(470+2210*sweep**2)/rate;
      ticks+=(63+121*sweep)/rate;
      const scrape=.51*Math.sin(phase*6.2831853+.64*low)+.17*Math.sin(phase*12.566371);
      const groove=(.72+.28*Math.sin(ticks*6.2831853))*(.36*scrape+.58*low+.15*(noise-low));
      const shape=Math.max(0,1-Math.abs((u-.39)*2.0))+.28*Math.exp(-t/.016);
      a[i]=Math.tanh(1.76*groove*shape)*Math.min(1,t/.003,(a.length-1-i)/(rate*.014));
    }
    return buf;
  }
  return {labels,keys,cues,scratch};
})();
