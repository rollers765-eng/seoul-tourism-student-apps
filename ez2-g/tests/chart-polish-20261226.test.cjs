const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const order=[...read('index.html').matchAll(/<script src="([^?"]+)(?:\?[^"]*)?"><\/script>/g)].map(m=>m[1]);
const sources=['engine','song4','growing-editions','duo-editions','new-tracks','dream-checkpoint','songs','pedal','pedal-accents','bass-pedal-modes','extra-levels','chart-polish','mobile-chart'];
function load(polished){
 const c=vm.createContext({});
 for(const f of order.filter(x=>sources.includes(x.slice(0,-3))))if(polished||f!=='chart-polish.js')vm.runInContext(read(f),c,{filename:f});
 const data=vm.runInContext(`songs.filter(s=>s.sunoVocal&&!s.pending).flatMap(s=>[s,bassPedalSongs.get(s.id)].filter(Boolean).map(x=>extraLevels.get(x)||x))`,c);
 const M=vm.runInContext('G12MobileChart',c),engine=vm.runInContext('Beat',c);
 return {data,M,engine,c};
}
const base=load(false),current=load(true),levels=['easy','normal','hard','expert'];
const sig=n=>[n.time,n.lane,n.type,n.duration||0].join('/');
const holds=ns=>ns.filter(n=>n.duration).map(n=>n.duration).sort((a,b)=>a-b);
const expected={'growing-idol':[131,275,240,240],'growing-idol-bass-pedal':[135,279,240,240],'this-is-the-way':[133,225,240,240],'this-is-the-way-bass-pedal':[130,210,360,480],bell:[122,178,240,330],'bell-bass-pedal':[122,178,240,330],'growing-band':[132,253,240,240],'growing-band-bass-pedal':[136,255,240,240],'stand-g':[163,226,440,680],'stand-g-bass-pedal':[163,226,440,680],'first-smile':[175,285,300,300],'first-smile-bass-pedal':[204,341,300,300],'no-dam-no-smoke':[97,162,320,320],'no-dam-no-smoke-bass-pedal':[114,198,320,320],'dream-checkpoint':[406,654,320,320],'dream-checkpoint-bass-pedal':[432,697,320,320]};
const serialize=x=>JSON.parse(JSON.stringify(x));
function playable(env,s,d){return env.M.arrange(s,s.charts[d],env.M.zone(s),d)}
function thumbs(notes,s,d,z){
 const cap=s.mobileMaster||['hard','expert'].includes(d)?2:1,pad=s.mobileMaster?0:cap===2?.14:.22,tap=s.mobileMaster?.14:.085;
 const ev=[],last={};
 for(const n of [...notes,{time:z.start-pad,lane:0,duration:z.end-z.start+2*pad-.02}].sort((x,y)=>x.time-y.time)){
  const end=n.time+(n.duration?n.duration+.02:tap);
  a.ok((last[n.lane]??-Infinity)<=n.time+1e-6,s.id+'/'+d+' overlap '+n.time);
  last[n.lane]=end;ev.push([n.time,1],[end,-1]);
 }
 let n=0;for(const [t,delta] of ev.sort((x,y)=>x[0]-y[0]||x[1]-y[1]))a.ok((n+=delta)<=cap,s.id+'/'+d+' contact '+t);
 a.equal(n,0);
}
function perfect(env,s,d,chart){
 const z=env.M.zone(s),run=env.engine.create(chart,()=>{},60/s.bpm),events=[];
 for(const n of chart){events.push([n.time,1,n.lane],[n.time+(n.duration||.04),0,n.lane]);}
 for(let i=0;i<4;i++)events.push([(z.beats[i]+z.beats[i+1])/2,2,0]);
 for(const [t,kind,lane] of events.sort((x,y)=>x[0]-y[0]||x[1]-y[1])){
  if(kind===2)env.M.award(z,t,at=>run.awardSpin(at));
  else if(kind===1)run.press(lane,t);
  else run.release(lane,t);
 }
 run.tick(s.seconds+1);return run.stats();
}
test('64 released charts preserve every note count, hold bonus and shared-rank contract; <=2s spin and thumbs',()=>{
 a.equal(current.data.length,16);let count=0,changed=0;
 for(const s of current.data){const old=base.data.find(x=>x.id===s.id),z=current.M.zone(s);a.ok(z.end-z.start<=2.000001);a.ok(z.beats.length===5);let previous=[],oldPrev=[];
  for(let i=0;i<levels.length;i++){const d=levels[i],before=playable(base,old,d),after=playable(current,s,d);count++;
   a.equal(after.length,before.length,s.id+'/'+d);
   a.deepEqual(serialize(holds(after)),serialize(holds(before)));
   if(i<2){a.equal(after.length,expected[s.id][i]);a.equal(holds(after).reduce((s,v)=>s+10*Math.floor(v/.25+1e-6),0),expected[s.id][i+2]);}
   if(JSON.stringify(after)!==JSON.stringify(before))changed++;
   current.engine.validate({...s,fourLevels:false,charts:{easy:after,normal:after}},s.seconds);
   thumbs(after,s,d,z);
   const oldSet=new Set(before.map(sig)),newSet=new Set(after.map(sig));
   a.ok(previous.filter(x=>newSet.has(sig(x))).length>=oldPrev.filter(x=>oldSet.has(sig(x))).length,s.id+'/'+d+' layering lost');
   const prevLane={};for(const n of after){
    a.ok(n.time-(prevLane[n.lane]??-Infinity)>=.15-1e-6,s.id+'/'+d+' repeated lane '+n.time);
    prevLane[n.lane]=n.time+(n.duration||0);
   }
   const score0=perfect(base,old,d,before),score1=perfect(current,s,d,after);
   a.equal(score1.counts.PERFECT,after.length,s.id+'/'+d+' perfect simulation');
   a.equal(score0.score-score0.spinBonus,score1.score-score1.spinBonus,s.id+'/'+d+' score cap');
   a.equal(score1.spinBonus,400,s.id+'/'+d+' wheel checkpoints');
   previous=after;oldPrev=before;
  }
 }
 a.equal(count,64);a.ok(changed>=50);
});
test('title favorite preserved, weak Way slot moved to actual 7.455s, new high-level scratches and more balanced dream lane',()=>{
 for(const s of current.data.filter(x=>x.baseId==='growing-idol'))for(const d of levels)a.deepEqual(serialize(playable(current,s,d)),serialize(playable(base,base.data.find(x=>x.id===s.id),d)));
 for(const s of current.data.filter(x=>x.baseId==='this-is-the-way'))for(const d of levels){const n=playable(current,s,d);a.ok(n.some(x=>x.time===7.455));a.ok(!n.some(x=>x.time===7.7665));}
 for(const s of current.data.filter(x=>['bell','stand-g','first-smile','no-dam-no-smoke','dream-checkpoint'].includes(x.baseId))){
  for(const [d,target] of [['hard',10],['expert',12]])a.ok(playable(current,s,d).filter(n=>n.lane===0).length>=target,s.id+'/'+d);
 }
 const dream=current.data.find(x=>x.id==='dream-checkpoint'),n=playable(current,dream,'normal'),k=n.filter(x=>x.lane>0&&x.lane<6);a.ok(k.filter(x=>x.lane===5).length/k.length<.29);
});
test('changed source does not apply a stale note-index patch',()=>{
 const P=vm.runInContext('G12ChartPolish',current.c),s=base.data.find(x=>x.id==='this-is-the-way'),n=serialize(playable(base,s,'easy'));
 const mutated=n.map(x=>({...x}));mutated[0].time+=.001;
 a.equal(P.apply(s,'easy',mutated),mutated);
 a.notEqual(P.apply(s,'easy',n),n);
});
