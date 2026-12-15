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
  if(events.length!==1||events[0][2]===true)throw Error("early release within leniency is not a clean cue");
  events.length=0;r=create();r.press(1,1);r.release(1,1.3);r.tick(1.48);
  if(events.length!==1||events[0][0]!=="MISS"||events[0][2]===true)throw Error("miss must not get clean cue");
};
test("only an unbroken hold through its tail receives the clean cue; combo grows inside",()=>check(Beat));
