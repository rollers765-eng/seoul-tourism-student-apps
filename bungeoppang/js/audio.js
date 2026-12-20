(function(global){
  'use strict';
  let ctx, loop, playing=false, music=true, sound=true, beat=0;
  function unlock(){
    const Audio=global.AudioContext || global.webkitAudioContext;
    if(!Audio)return;
    const fresh=!ctx;
    ctx ||= new Audio();
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    if(fresh)sync();
  }
  function note(hz,delay,length,volume,wave='sine',bend=1){
    if(!ctx || document.hidden)return;
    const osc=ctx.createOscillator(), gain=ctx.createGain(), t=ctx.currentTime+delay;
    osc.type=wave;
    osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(hz*bend,t+length);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(volume,t+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t+length+.01);
  }
  function motif(notes,wave,bend){
    return ()=>{if(sound)notes.forEach((hz,i)=>note(hz,i*.075,.24,.08,wave,bend))};
  }
  function sync(){
    clearInterval(loop);
    if(!ctx || !playing || !music || document.hidden)return;
    const tune=[392,494,587,0,659,587,494,0,440,523,659,784,659,523,440,0];
    loop=setInterval(()=>{
      const i=beat++%16;
      if(tune[i])note(tune[i],0,.45,.024);
      if(i%4===0)note([196,165,147,175][i/4],0,.9,.035,'triangle');
    },340);
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)ctx?.suspend().catch(()=>{});
    else ctx?.resume().catch(()=>{});
    sync();
  });
  global.BungeoAudio = {
    unlock, start(){playing=true;sync()}, stop(){playing=false;sync()},
    configure(options){music=options.music;sound=options.sound;sync()},
    click:motif([560]), pour:motif([310,390,440],'sine',1.6),
    fill:motif([200,320],'triangle',1.3), flip:motif([250],'triangle',3),
    ready:motif([660,880]), burn:motif([190,130],'sawtooth',.6),
    collect:motif([523,784]), serve:motif([784,988,1318]), combo:motif([1047,1568]),
    fever:motif([523,659,784,1047,1318]), leave:motif([350,262,196]),
    buy:motif([659,988,1318]), trash:motif([170],'triangle',.4),
    win:motif([392,523,659,784,1047]), lose:motif([440,392,330,220])
  };
})(window);
