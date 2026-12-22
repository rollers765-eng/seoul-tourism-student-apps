const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../dj-seogwang-gem');const ctx={window:{}};vm.createContext(ctx);
for(const f of ['songs/first-greeting-b.js','songs/first-train-a.js','songs/one-kind-word-b.js','songs/smokefree-a.js','songs/today-cup-smile.js','js/charts.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx);
const C=ctx.window.GEM_CHARTS,song=C.getSong('today-cup-smile'),raw=ctx.window.GEM_TODAY_CUP_SMILE;
test('café track retains ID/audio and uses explicit calibrated note seconds',()=>{assert(song);assert.equal(song.id,'today-cup-smile');assert.equal(song.audio,'songs/today-cup-smile.mp3');assert.equal(song.audioBuffer,null);assert.equal(song.music,null);assert.equal(C.validateSunoChart(raw).ok,true);assert.equal(song.charts.length,9);assert.equal(song.bpm,113.4);assert.equal(song.offsetMs,0);assert(song.durationSec>135&&song.durationSec<136);assert(raw.charts.every(c=>c.notes.every(n=>Number.isFinite(n.t)&&!('beat' in n))));assert(C.getSong('first-greeting-b'));assert(C.getSong('first-train-a'));assert(C.getSong('one-kind-word-b'));assert(C.getSong('smokefree-a'));assert.notEqual(song.charts[0].notes[0].t,Math.round(song.charts[0].notes[0].t*112.35/60)*60/112.35)});
for(const mode of C.MODES)test(mode+' nested difficulty, all lanes and max two fingers with holds/SIDE',()=>{
 let prior=null;
 for(const diff of C.DIFFS){const c=C.getChart(song,mode,diff),notes=c.notes;
 if(prior){const keys=new Set(notes.map(x=>JSON.stringify(x)));assert(prior.every(x=>keys.has(JSON.stringify(x))));assert(notes.length>prior.length);}
 assert.equal(new Set(notes.filter(x=>!x.side).map(x=>x.lane)).size,C.LANE_COUNT[mode]);assert.equal(notes.filter(x=>x.side).length,2);assert(notes.some(x=>x.hold&&!x.side));
 for(const side of notes.filter(s=>s.side)){assert(side.hold>0&&side.hold<2);for(const x of notes.filter(n=>!n.side))assert(x.t+(x.hold||0)+.38<side.t||x.t>side.t+side.hold+.38);}
 const times=notes.flatMap(x=>[x.t,x.t+(x.hold||0),x.t-.035,x.t+(x.hold||0)+.035]);
 for(const x of notes)assert(x.t>1 && x.t+(x.hold||0)<song.durationSec);
 for(const t of times){const active=notes.filter(x=>x.t-.035<=t&&t<=x.t+(x.hold||0)+.035);assert(active.reduce((s,x)=>s+(x.side?2:1),0)<=2,'3+ simultaneous at '+t);const ls=active.filter(x=>!x.side).map(x=>x.lane);assert.equal(new Set(ls).size,ls.length);}
 prior=notes;
 }
});
