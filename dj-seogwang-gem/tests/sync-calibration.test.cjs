const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
function load(){const ctx={window:{},Math,Number,Array,Set};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(root,'js/sync-calibration.js'),'utf8'),ctx);return ctx.window.GEM_SYNC}
test('8 distinct audible beats required, median is positive for output lag and rejects duplicates',()=>{
 const s=load().createMeter();s.begin(1);
 for(let i=0;i<7;i++){assert(s.tap(1+i+0.151));assert(!s.tap(1+i+0.18));}
 assert.equal(s.result().ready,false);assert.equal(s.result().count,7);
 s.tap(8.162);assert.equal(s.result().ready,true);assert.equal(s.result().ms,150);
});
test('fast taps and outlier handled, bounded +/-400ms, reset empties samples',()=>{
 const s=load().createMeter();s.begin(10);assert(!s.tap(8));assert(!s.tap(10.49));
 [-.105,-.095,-.1,-.11,-.09,-.1,-.095,.39].forEach((n,i)=>s.tap(10+i+n));
 assert.equal(s.result().ms,-100);assert.equal(s.result().ready,true);s.clear();assert.equal(s.result().count,0);assert(!s.tap(11));
});
test('temporary session offset restores base on device change and fresh instance; no persistence',()=>{
 const api=load(),s=api.createSession();assert.equal(s.effective(35),35);s.apply(155);assert.equal(s.effective(35),155);s.apply(900);assert.equal(s.effective(35),400);
 let handler,devices={addEventListener(e,f){assert.equal(e,'devicechange');handler=f;}};let changes=0;api.watchDevice(devices,()=>{s.clear();changes++});handler();assert.equal(changes,1);assert.equal(s.effective(35),35);assert(!s.active());assert.equal(api.createSession().effective(35),35);
});
test('calibration UI is reachable and transient offset used by game transport (not storage)',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),game=fs.readFileSync(path.join(root,'js/game.js'),'utf8');
 assert.match(html,/id="btn-sync-cal"/);assert.match(html,/id="sync-cal-modal"/);assert.match(html,/id="sync-cal-tap"/);assert.match(html,/sync-calibration.js\?v=/);
 assert.match(game,/offsetMs: \(Number\(song.offsetMs\) \|\| 0\) \+ effectiveOffset\(\)/);
 assert.match(game,/function resetTemporarySync/);assert.match(game,/SYNC\.watchDevice/);assert.match(game,/pagehide/);
});
