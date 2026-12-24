const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../dj-seogwang-gem'),ctx={window:{}};vm.createContext(ctx);
for(const f of ['songs/first-greeting-b.js','songs/first-train-a.js','songs/one-kind-word-b.js','songs/smokefree-a.js','songs/today-cup-smile.js','songs/first-travel.js','js/charts.js','js/album-select.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx);
const C=ctx.window.GEM_CHARTS,song=C.getSong('first-travel'),raw=ctx.window.GEM_FIRST_TRAVEL;
test('sixth song and five prior tracks, exact packaged file, cover and sync retained',()=>{
 assert.equal(C.SONGS.length,6);for(const id of ['first-greeting-b','first-train-a','one-kind-word-b','smokefree-a','today-cup-smile'])assert(C.getSong(id));
 assert.equal(song.audio,'songs/first-travel.mp3'); assert.equal(fs.statSync(path.join(root,song.audio)).size,3247102);assert.equal(song.audioBuffer,null);assert.equal(C.validateSunoChart(raw).ok,true);assert.equal(song.charts.length,9);assert(song.durationSec>134&&song.durationSec<136);assert.equal(song.bpm,186.4);assert.equal(song.offsetMs,0);
 assert(fs.existsSync(path.join(root,'art/first-travel.webp')));const index=fs.readFileSync(path.join(root,'index.html'),'utf8');assert(index.includes('sync-calibration.js')&&index.includes('noindex, nofollow'));assert(index.indexOf('songs/first-travel.js')<index.indexOf('js/charts.js'));assert(index.includes('songs/today-cup-smile.js'));
});
for(const mode of C.MODES)test(mode+' nested difficulty and two fingers including holds and SIDE',()=>{
 let prior=null;for(const diff of C.DIFFS){const c=C.getChart(song,mode,diff),a=c.notes;
 if(prior){const keys=new Set(a.map(x=>JSON.stringify(x)));assert(prior.every(x=>keys.has(JSON.stringify(x))));assert(a.length>prior.length);}
 assert.equal(new Set(a.filter(x=>!x.side).map(x=>x.lane)).size,C.LANE_COUNT[mode]);assert.equal(a.filter(x=>x.side).length,2);assert(a.some(x=>x.hold&&!x.side));
 for(const x of a){assert(x.t>1&&x.t+(x.hold||0)<song.durationSec);if(x.side)assert(x.hold<=2);for(const side of a.filter(s=>s.side))if(!x.side)assert(x.t+(x.hold||0)+.38<side.t||x.t>side.t+side.hold+.38);}
 const times=a.flatMap(x=>[x.t-.035,x.t+(x.hold||0)+.035,x.t]);for(const t of times){const active=a.filter(x=>x.t-.035<=t&&t<=x.t+(x.hold||0)+.035);assert(active.reduce((s,x)=>s+(x.side?2:1),0)<=2,'3+ simultaneous at '+t);const ls=active.filter(x=>!x.side).map(x=>x.lane);assert.equal(new Set(ls).size,ls.length);}
 prior=a;}
});
