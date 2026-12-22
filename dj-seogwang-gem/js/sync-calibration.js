/* Temporary headphone calibration, using the same AudioContext clock as play.
 * Output changes are best-effort: some browsers do not expose devicechange. */
(function () {
  'use strict';
  function clamp(ms) { return Math.max(-400,Math.min(400,Math.round(Number(ms)/5)*5)); }
  function createMeter() {
    var start=null,samples=[],seen=new Set();
    return {
      begin:function(t){start=t;samples=[];seen.clear();},
      clear:function(){start=null;samples=[];seen.clear();},
      tap:function(now){
        if(start===null||!Number.isFinite(now))return false;
        var since=now-start,beat=Math.round(since),delta=(since-beat)*1000;
        if(beat<0||Math.abs(delta)>425||seen.has(beat))return false;
        seen.add(beat);samples.push(delta);if(samples.length>12)samples.shift();return true;
      },
      result:function(){
        var sorted=samples.slice().sort(function(a,b){return a-b;}),n=sorted.length;
        var med=n?(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2:0;
        return {count:n,ready:n>=8,ms:clamp(med)};
      }
    };
  }
  function createSession(){
    var ms=null;
    return {active:function(){return ms!==null;},effective:function(base){return ms===null?(Number(base)||0):ms;},
      apply:function(value){if(Number.isFinite(Number(value)))ms=clamp(value);},clear:function(){ms=null;}};
  }
  function watchDevice(devices,onChange){
    if(devices&&typeof devices.addEventListener==='function')devices.addEventListener('devicechange',onChange);
  }
  function createBeats(context,volume,onError){
    var active=false,timer=null,nodes=[],start=0,next=0;
    function stop(){
      active=false;if(timer!==null){clearInterval(timer);timer=null;}
      nodes.forEach(function(n){try{n.osc.stop();}catch(e){}try{n.osc.disconnect();n.gain.disconnect();}catch(e){}});
      nodes=[];
    }
    function schedule(){
      if(!active)return;
      try {
        if(context.state!=='running'){stop();if(onError)onError();return;}
        while(next<context.currentTime+.25){
          if(next>=context.currentTime+.01){
            var osc=context.createOscillator(),g=context.createGain(),n={osc:osc,gain:g};
            osc.type='sine';osc.frequency.value=1000;g.gain.setValueAtTime(0.0001,next);
            g.gain.exponentialRampToValueAtTime(Math.max(.0002,Math.min(.12,volume*.12)),next+.005);
            g.gain.exponentialRampToValueAtTime(.0001,next+.065);
            osc.connect(g);g.connect(context.destination);
            osc.onended=(function(item){return function(){try{item.osc.disconnect();item.gain.disconnect();}catch(e){}var i=nodes.indexOf(item);if(i>=0)nodes.splice(i,1);};})(n);
            nodes.push(n);osc.start(next);osc.stop(next+.075);
          }
          next+=1;
        }
      }catch(e){stop();if(onError)onError();}
    }
    function begin(){stop();active=true;start=context.currentTime+.7;next=start;schedule();if(active)timer=setInterval(schedule,60);return start;}
    return {begin:begin,stop:stop};
  }
  window.GEM_SYNC={createMeter:createMeter,createSession:createSession,watchDevice:watchDevice,createBeats:createBeats};
})();
