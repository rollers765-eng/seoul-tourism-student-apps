const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../dj-seogwang-gem');const ctx={window:{}};vm.createContext(ctx);
for(const f of ['songs/first-greeting-b.js','songs/first-train-a.js','songs/one-kind-word-b.js','songs/smokefree-a.js','js/charts.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx);
const C=ctx.window.GEM_CHARTS,song=C.getSong('smokefree-a'),raw=ctx.window.GEM_SMOKEFREE_A;
test('new track and previous album coexist; lazy full-length audio',()=>{assert.equal(C.SONGS.length,4);assert(C.getSong('first-greeting-b'));assert(C.getSong('first-train-a'));assert(C.getSong('one-kind-word-b'));assert.equal(song.audio,'songs/smokefree-a.mp3');assert.equal(song.audioBuffer,null);assert.equal(song.music,null);assert.equal(C.validateSunoChart(raw).ok,true);assert.equal(song.charts.length,9);assert.equal(song.bpm,173);assert(song.durationSec>129&&song.durationSec<130)});
for(const mode of C.MODES)test(mode+' nested difficulty, all lanes and max two fingers with holds/SIDE',()=>{
 let prior=null;
 for(const diff of C.DIFFS){const c=C.getChart(song,mode,diff),notes=c.notes
 // JSON.stringify receives array index as second parameter in map, so use explicit wrappers for comparison.
 if(prior){const keys=new Set(notes.map(x=>JSON.stringify(x)));assert(prior.every(x=>keys.has(JSON.stringify(x))));assert(notes.length>prior.length);}
 assert.equal(new Set(notes.filter(x=>!x.side).map(x=>x.lane)).size,C.LANE_COUNT[mode]);assert.equal(notes.filter(x=>x.side).length,2);assert(notes.some(x=>x.hold&&!x.side));
 const times=notes.flatMap(x=>[x.t,x.t+(x.hold||0)]);
 for(const x of notes){assert(x.t>1 && x.t+(x.hold||0)<song.durationSec);for(const side of notes.filter(s=>s.side))if(!x.side)assert(x.t+(x.hold||0)+.38<side.t||x.t>side.t+side.hold+.38);}
 for(const t of times){const active=notes.filter(x=>x.t-.035<=t&&t<=x.t+(x.hold||0)+.035);assert(active.reduce((s,x)=>s+(x.side?2:1),0)<=2,'3+ simultaneous at '+t);const ls=active.filter(x=>!x.side).map(x=>x.lane);assert.equal(new Set(ls).size,ls.length);}
 prior=notes;
 }
});
