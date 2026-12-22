const test=require('node:test'), assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../dj-seogwang-gem');const ctx={window:{}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root,'songs/first-greeting-b.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(root,'js/charts.js'),'utf8'),ctx);
const C=ctx.window.GEM_CHARTS, song=C.getSong('first-greeting-b'), raw=ctx.window.GEM_FIRST_GREETING_B;
test('packaged album is validated with existing demo catalog intact',()=>{assert.equal(C.SONGS.length,4);assert.equal(song.audio,'songs/first-greeting-b.mp3');assert.equal(song.audioBuffer,null);assert.equal(song.music,null);assert.equal(C.validateSunoChart(raw).ok,true);assert.equal(song.charts.length,9);});
for(const mode of C.MODES) test(mode+' nested difficulty, valid duration, two-finger limit and side padding',()=>{
 let prior=null;
 for(const diff of C.DIFFS){const c=C.getChart(song,mode,diff), notes=c.notes;const stringify=x=>JSON.stringify(x);
 if(prior){const set=new Set(notes.map(stringify));assert(prior.every(x=>set.has(stringify(x))));assert(notes.length>prior.length);}
 assert.equal(notes.filter(x=>x.side).length,2);
 assert(notes.some(x=>x.hold&&!x.side));
 const times=notes.flatMap(x=>[x.t,x.t+(x.hold||0)]);
 for(const x of notes){assert(x.t>1 && x.t+(x.hold||0)<song.durationSec);for(const side of notes.filter(s=>s.side))if(!x.side)assert(x.t+(x.hold||0)+.38<side.t||x.t>side.t+side.hold+.38);}
 for(const t of times){const active=notes.filter(x=>x.t-.03<=t&&t<=x.t+(x.hold||0)+.03);
 assert(active.reduce((s,x)=>s+(x.side?2:1),0)<=2,'3+ simultaneous at '+t);const ls=active.filter(x=>!x.side).map(x=>x.lane);assert.equal(new Set(ls).size,ls.length);}
 prior=notes;
 }
});
