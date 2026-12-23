/* Aggregate page views; no identifiers, input content, URLs or raw events are stored. */
(function(root){
  'use strict';
  const M=4096, BASE='/seoul-tourism-student-apps/', SEED='sths-usage-random-v1', OFF='sths-usage-optout-v1';
  function periods(now){
    const date=new Date(now+9*3600000), day=date.toISOString().slice(0,10);
    const week=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()-((date.getUTCDay()+6)%7)));
    return [day,week.toISOString().slice(0,10),day.slice(0,7)+'-01'];
  }
  async function buckets(seed,now,crypto){
    return Promise.all(periods(now).map(async (p,i)=>{
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('sths-usage-v1:'+i+':'+p+':'+seed));
      return new DataView(hash).getUint16(0)%M;
    }));
  }
  function countEstimate(used){
    if(used<0||used>=M||!Number.isInteger(used))return null;
    return Math.round(-M*Math.log1p(-used/M));
  }
  async function main(win){
    const sc=win.document.currentScript, app=sc && sc.dataset.usageApp;
    if(!app||win.top!==win.self||win.location.origin!=='https://rollers765-eng.github.io'||!win.location.pathname.startsWith(BASE))return;
    if(win.navigator.globalPrivacyControl===true||win.navigator.doNotTrack==='1'||win.doNotTrack==='1')return;
    let seed;
    try{
      if(win.localStorage.getItem(OFF)==='1')return;
      seed=win.localStorage.getItem(SEED);
      if(!/^[0-9a-f]{32}$/.test(seed||'')){
        seed=Array.from(win.crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
        win.localStorage.setItem(SEED,seed);
      }
    }catch(e){return;} // opt out where storage or Web Crypto is blocked
    if(win.__sthsUsageSent)return;
    win.__sthsUsageSent=true;
    async function send(){
      try{
        if(win.localStorage.getItem(OFF)==='1'||win.document.visibilityState!=='visible')return;
        const [day_bucket,week_bucket,month_bucket]=await buckets(seed,Date.now(),win.crypto);
        if(win.localStorage.getItem(OFF)==='1')return;
        await win.fetch('https://tstjreubarmklckjhelv.supabase.co/rest/v1/sths_usage_ping_v1',{
          method:'POST',headers:{'Content-Type':'application/json','apikey':'sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN','Prefer':'return=minimal'},
          body:JSON.stringify({app,day_bucket,week_bucket,month_bucket}),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',keepalive:true
        });
      }catch(e){} // analytics failure never affects the application
    }
    if(win.document.visibilityState==='visible')setTimeout(send,0);
    else{
      const listener=()=>{if(win.document.visibilityState==='visible'){win.document.removeEventListener('visibilitychange',listener);send();}};
      win.document.addEventListener('visibilitychange',listener);
    }
  }
  if(typeof module!=='undefined')module.exports={periods,buckets,countEstimate,main};
  else if(root&&root.document)main(root).catch(()=>{});
})(typeof window!=='undefined'?window:null);
