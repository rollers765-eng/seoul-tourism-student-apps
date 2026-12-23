const test=require("node:test");
const Beat=require("../engine.js");

const check=(Beat)=>{
  const events=[]; const hold={time:1,lane:1,type:"hold",duration:1};
  const create=()=>Beat.create([hold],(...v)=>events.push(v),.25);
  let r=create();r.press(1,1);r.tick(1.51);
  if(r.stats().combo!==2||events.length)throw Error("continuous combo or premature ending");
  r.tick(2.1);r.tick(2.2);
  if(events.length!==1||events[0][2]!==true)throw Error("clean tail cue must fire once");
  events.length=0;r=create();r.press(1,1);r.release(1,1.5);r.press(1,1.6);r.tick(2.1);
  if(events.length!==1||events[0][2]===true)throw Error("recovered hold must not get clean cue");
  events.length=0;r=create();r.press(1,1);r.release(1,1.92);
  if(r.notes[0].state!=="held"||events.length)throw Error("accepted release must retain tail until chart end");
  r.tick(2);r.tick(2.1);
  if(events.length!==1||events[0][2]===true)throw Error("early release within leniency is not a clean cue");
  events.length=0;r=create();r.press(1,1);r.release(1,1.3);r.tick(1.48);
  if(events.length!==1||events[0][0]!=="MISS"||events[0][2]===true)throw Error("miss must not get clean cue");
};
test("only an unbroken hold through its tail receives the clean cue; combo grows inside",()=>check(Beat));

test("sustained combo pulse marks timed increments without changing rank combo",()=>{
  const r=Beat.create([{time:1,lane:1,type:"hold",duration:1}],()=>{},.25);
  r.press(1,1);r.tick(1.28);
  require("node:assert/strict").equal(r.notes[0].lastComboAt,1.25);
  r.tick(1.62);
  require("node:assert/strict").equal(r.notes[0].lastComboAt,1.5);
  require("node:assert/strict").equal(r.stats().rankPeak,0);
});
test("spin scratch links louder sound and flash without making mute suppress visuals",()=>{
  const a=require("node:fs").readFileSync(require("node:path").join(__dirname,"../app.js"),"utf8");
  const src=a.slice(a.indexOf("function scratchWheel("),a.indexOf("function preloadDJ("));
  const c={wheelSparkAt:-Infinity,lastScratch:-Infinity,toggles:{sfx:false},ctx:{state:"running",currentTime:1},scratchBuffers:[{},{}],calls:[]};
  c.playFx=(...values)=>{c.calls.push(values);return true};
  require("node:vm").runInNewContext(src,c);
  const assert=require("node:assert/strict");
  c.scratchWheel(false,true,12,true);
  assert.equal(c.wheelSparkAt,12);assert.equal(c.calls.length,0);
  c.toggles.sfx=true;c.scratchWheel(true,true,12.12,true);
  assert.equal(c.wheelSparkAt,12.12);assert.equal(c.calls[0][1],.78);
  c.scratchWheel(false,true,12.14,true);assert.equal(c.calls.length,1);
});
test("mirror show changes with beat phase but is still under reduced motion",()=>{
 const {mirror,sphere}=require("../festival-show.js");
 const assert=require("node:assert/strict");
 function draw(beat,reduced,strength=1){
   const calls=[];
   const g=new Proxy({},{get(_,key){return (...args)=>{calls.push([key,...args]);return {addColorStop(){}}}}});
   if(strength) sphere(g,mirror(390,640,155,2,reduced),beat,strength,reduced);return calls;
 }
 assert.equal(draw(4,false,0).length,0);
 assert.notDeepEqual(draw(4,false),draw(4.5,false));
 assert.deepEqual(draw(4,true),draw(4.5,true));
});
test("temporary audio fetch failure retries using a reload, not a missing-file warning",async()=>{
 const a=require("node:fs").readFileSync(require("node:path").join(__dirname,"../app.js"),"utf8");
 const assert=require("node:assert/strict"),calls=[];
 const bytes=new ArrayBuffer(4);
 const c={AbortController,clearTimeout(){},setTimeout(fn,ms){if(ms<500)fn();},fetch:async(url,opts)=>{
  calls.push(opts.cache); return calls.length===1?{ok:false,status:503}:{ok:true,arrayBuffer:async()=>bytes};
 }};
 require("node:vm").runInNewContext(a.slice(a.indexOf("async function fetchTrackBytes"),a.indexOf("const bufferJobs")),c);
 assert.equal(await c.fetchTrackBytes("songs/test.mp3"),bytes);
 assert.deepEqual(calls,["default","reload"]);
 c.fetch=async()=>({ok:false,status:404});
 await assert.rejects(c.fetchTrackBytes("songs/test.mp3"),/파일 주소/);
});
test("rapid carousel changes never start a stale preview",async()=>{
  const assert=require("node:assert/strict"), vm=require("node:vm");
  const a=require("node:fs").readFileSync(require("node:path").join(__dirname,"../app.js"),"utf8");
  const starts=[], timers=new Map(), requests=new Map();let next=0;
  const song=id=>({id,seconds:110,lyrics:[{section:"Chorus",t:34}]});
  const c={previewTimer:0,previewJob:null,token:0,page:"select",previewEnabled:true,document:{hidden:false},current:song("a"),
    ctx:{state:"running",currentTime:0},toggles:{music:true},dropTrackLoads(){},
    selected:()=>c.current,
    buffer:s=>new Promise(resolve=>requests.set(s.id,resolve)),
    setTimeout:fn=>{timers.set(++next,fn);return next;},clearTimeout:id=>timers.delete(id),
    play:(buf,now,start,length)=>{c.source={};starts.push([buf.id,start,length]);}
  };
  vm.runInNewContext(a.slice(a.indexOf("function scheduleAlbumPreview"),a.indexOf('$("listen").onclick')),c);
  c.scheduleAlbumPreview();const first=timers.get(next)();
  c.current=song("b");c.scheduleAlbumPreview();c.current=song("c");c.scheduleAlbumPreview();
  assert.equal(timers.size,1);const last=timers.get(next)();
  assert.equal(requests.size,1);
  requests.get("a")({id:"a",duration:110});await first;await Promise.resolve();
  requests.get("c")({id:"c",duration:110});await last;
  assert.deepEqual(starts,[["c",32,60]]);
});
