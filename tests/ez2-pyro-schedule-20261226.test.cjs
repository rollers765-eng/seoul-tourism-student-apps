"use strict";
const test=require("node:test"), assert=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const dir=path.join(__dirname,"../ez2-g");
const api=require(path.join(dir,"festival-show.js"));
const ctx=vm.createContext({});
for(const p of ["song4.js","growing-editions.js","duo-editions.js","new-tracks.js","dream-checkpoint.js"])
  vm.runInContext(fs.readFileSync(path.join(dir,p),"utf8"),ctx);
const songs=vm.runInContext("[songFourB,...growingEditions,...duoEditions.filter(s=>s.id==='bell'||s.id==='stand-g'),...gNewTracks]",ctx);
for(const song of songs)test(song.id+" has 3-5 spaced stage cues, original climax and no reduced-motion bursts",()=>{
  const cues=api.flameSchedule(song);
  assert.ok(cues.length>=3&&cues.length<=5);
  assert.ok(cues.some(c=>c.at===api.climax(song)&&c.scale===1));
  assert.ok(cues.every((c,i)=>c.at>=0&&c.at<=song.seconds-1.45&&(!i||c.at-cues[i-1].at>=8)));
  for(const cue of cues){
    assert.equal(api.flameCue(song,cue.at-.001,false),null);
    assert.equal(api.flameCue(song,cue.at+1.10,false),null);
    assert.equal(api.flameCue(song,cue.at+.4,true),null);
    assert.equal(api.flameCue(song,cue.at+.4,false).at,cue.at);
    assert.ok(api.flameCue(song,cue.at+.4,false).strength>0);
  }
});
test("lighting uses stateless song clock and versioned scripts",()=>{
 const js=fs.readFileSync(path.join(dir,"lighting.js"),"utf8");
 assert.match(js,/G12Festival\.flameCue\(song,time,reduced\)/);
 assert.doesNotMatch(js,/burstState/);
 const html=fs.readFileSync(path.join(dir,"index.html"),"utf8");
 assert.match(html,/festival-show\.js\?v=pyro1226/);
 assert.match(html,/lighting\.js\?v=pyro1226/);
});
