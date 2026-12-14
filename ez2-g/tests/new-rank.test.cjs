const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path');
const {packRun,published}=require('../shared-rank.js');
const ids=['bell','bell-muse','stand-muse','stand-g'];
const files=['engine.js','song4.js','growing-editions.js','duo-editions.js','songs.js','pedal.js','pedal-accents.js','bass-pedal-modes.js','extra-levels.js','mobile-chart.js'];
const ctx=vm.createContext({});
for(const f of files)vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx,{filename:f});
const meta=vm.runInContext(`songs.filter(s=>s.releaseAudio).flatMap(s=>[s,bassPedalSongs.get(s.id)].flatMap(t=>['easy','normal'].map(d=>{
 const chart=G12MobileChart.arrange(t, t.charts[d], G12MobileChart.zone(t));
 return {s:t,d,count:chart.length,max:10*chart.reduce((v,n)=>v+Math.floor((n.duration||0)/.25+1e-7),0)};
})))`,ctx);
if(process.env.METADATA){console.log(JSON.stringify(meta.map(({s,d,count,max})=>[s.id,s.baseId||s.id,d,count,max])))}else{
 test('four editions join shared scores, basic and pedal, without opening pending songs',()=>{
   assert.equal(meta.length,16);
   for(const id of ids)assert(published.has(id),id);
   for(const {s,d,count,max} of meta){
    assert.equal(!!s.localRanking,false);
    const p=packRun({song:s,difficulty:d,runId:'5b57614c-e3a6-4553-a4c5-1adaa66fe46e',counts:{PERFECT:count},bonus:max,combo:count});
    assert.equal(p?.p_chart,s.id);
    assert.equal(p?.p_counts[0],count);
    assert.equal(packRun({song:s,difficulty:'expert',runId:p.p_run,counts:{PERFECT:count},bonus:max,combo:count}),null);
   }
 });
 test('11 Muse does not block shared publication or lose real-audio handling',()=>{
   const h=fs.readFileSync(path.join(__dirname,'../../beat/index.html'),'utf8');
   assert.match(h,/if\(!isLocked\(game.song\)\)\{[\s\S]{0,120}submitScore/);
   assert.match(h,/if\(isSharedRelease\(song\)&&!AudioEngine.buffers/);
   assert.match(h,/if\(isSharedRelease\(game.song\)\)/);
   assert.match(h,/p_song_id:rankSongId\(game.song\)/);
   assert.match(h,/r.song_id===rankSongId\(song\)/);
   assert.doesNotMatch(h,/deviceOnlySong|기록은 이 기기에 저장돼요/);
 });
}
