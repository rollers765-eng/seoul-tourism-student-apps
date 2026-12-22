const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'js/album-select.js'),'utf8');
function harness(){
 const media=[],transports=[],timers=new Map();let timerId=0;
 const clock={setTimeout(fn){timers.set(++timerId,fn);return timerId},clearTimeout(id){timers.delete(id)}};
 function makeMedia(){const m={listeners:{},pauseCount:0,load(){},removeAttribute(){this.src=''},pause(){this.pauseCount++},play(){return Promise.resolve()},addEventListener(k,f){this.listeners[k]=f},currentTime:0};media.push(m);return m;}
 const audio={createTransport(song,opts){const t={song,opts,stops:0,play(at){this.startAt=at;return Promise.resolve(true)},stop(){this.stops++},setVolume(){}};transports.push(t);return t}};
 const ctx={window:{GEM_AUDIO:audio,...clock},Audio:makeMedia,Promise,Date,setTimeout:clock.setTimeout,clearTimeout:clock.clearTimeout};vm.createContext(ctx);vm.runInContext(src,ctx);
 return {module:ctx.window.GEM_ALBUM,media,transports,timers,clock,makeMedia,audio};
}
const opts={enabled:true,muted:false,volume:.8}, song={id:'smokefree-a',durationSec:129.493,audio:'songs/smokefree-a.mp3'};
const flush=async()=>{await Promise.resolve();await Promise.resolve();await Promise.resolve()};
test('one preview only; same song does not restart; changing and disabling stop previous playback',async()=>{
 const h=harness(),p=h.module.createPreview(h.audio,h.makeMedia,h.clock);
 p.start(song,opts);await flush();assert.equal(p.getStatus(),'playing');const m=h.media[0];assert.match(m.src,/#t=41.50,101.50/);
 m.listeners.loadedmetadata();assert.equal(m.currentTime,41.5);
 p.start(song,opts);assert.equal(h.media.length,1);
 p.start({...song,id:'other'},opts);assert(m.pauseCount>0);await flush();assert.equal(h.media.length,2);
 p.start(song,{...opts,enabled:false});assert(h.media[1].pauseCount>0);assert.equal(p.getStatus(),'idle');
});
test('preview stops at 60 seconds and ignores old events after switch',async()=>{
 const h=harness(),p=h.module.createPreview(h.audio,h.makeMedia,h.clock);
 p.start(song,opts);await flush();const m=h.media[0];m.currentTime=102;m.listeners.timeupdate();assert.equal(p.getStatus(),'done');assert(m.pauseCount>0);
 p.start({...song,id:'next'},opts);await flush();m.listeners.ended();assert.equal(p.getStatus(),'playing');
 p.stop();assert.equal(p.getStatus(),'idle');assert(h.media[1].pauseCount>0);
});
test('demo preview uses isolated transport and stops immediately when leaving or playing',async()=>{
 const h=harness(),p=h.module.createPreview(h.audio,h.makeMedia,h.clock);
 p.start({id:'gem-signal',durationSec:72,music:{}},opts);await flush();assert.equal(p.getStatus(),'playing');assert.equal(h.transports.length,1);assert.equal(h.media.length,0);
 p.stop();assert.equal(h.transports[0].stops,1);assert.equal(h.timers.size,0);
});
test('known covers, future coffee and custom fallback provided, original catalog scripts retained',()=>{
 const h=harness(),cover=h.module.coverFor;
 for(const id of ['gem-signal','prism-rush','neon-cathedral','first-greeting-b','first-train-a','one-kind-word-b','smokefree-a'])assert(cover({id,title:id}));
 assert.equal(cover({id:'future',title:'오늘의 한 잔, 오늘의 미소'}),'art/coffee-smile.svg');
 assert.equal(cover({id:'custom',title:'user'}),'art/custom.svg');assert.equal(cover({cover:'my.webp'}),'my.webp');
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),game=fs.readFileSync(path.join(root,'js/game.js'),'utf8');
 assert.match(html,/id="btn-preview"[^>]*aria-pressed="true"/);assert.match(game,/previewOn: true/);
 assert.match(game,/function startPlay[\s\S]*?ALBUM\.preview\.stop\(\)/);
 assert.match(game,/function showScreen[\s\S]*?name !== 'lobby'\) ALBUM\.preview\.stop/);
 assert.match(html,/js\/audio\.js\?v=cue-audio-20261220b/);
});
