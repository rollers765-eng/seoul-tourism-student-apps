const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path');
const {packRun,published}=require('../shared-rank.js');
const ids=['bell','stand-g','first-smile','no-dam-no-smoke'];
const retired=['bell-muse','stand-muse'];
const files=['engine.js','song4.js','growing-editions.js','duo-editions.js','new-tracks.js','songs.js','pedal.js','pedal-accents.js','bass-pedal-modes.js','extra-levels.js','mobile-chart.js'];
const ctx=vm.createContext({});
for(const f of files)vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx,{filename:f});
const meta=vm.runInContext(`songs.filter(s=>s.releaseAudio).flatMap(s=>[s,bassPedalSongs.get(s.id)].flatMap(t=>['easy','normal'].map(d=>{
 const chart=G12MobileChart.arrange(t, t.charts[d], G12MobileChart.zone(t));
 return {s:t,d,count:chart.length,max:10*chart.reduce((v,n)=>v+Math.floor((n.duration||0)/.25+1e-7),0)};
})))`,ctx);
if(process.env.METADATA){console.log(JSON.stringify(meta.map(({s,d,count,max})=>[s.id,s.baseId||s.id,d,count,max])))}else{
 test('all four active recent tracks join shared scores, basic and pedal',()=>{
   assert.equal(meta.length,16);
   for(const id of retired)assert(!published.has(id),id);
   for(const id of ids)assert(published.has(id),id);
   for(const {s,d,count,max} of meta){
    assert.equal(!!s.localRanking,false);
    const p=packRun({song:s,difficulty:d,runId:'5b57614c-e3a6-4553-a4c5-1adaa66fe46e',counts:{PERFECT:count},bonus:max,combo:count});
    assert.equal(p?.p_chart,s.id);
    assert.equal(p?.p_counts[0],count);
    assert.equal(packRun({song:s,difficulty:'expert',runId:p.p_run,counts:{PERFECT:count},bonus:max,combo:count}),null);
   }
 });
 test('11 keeps both G editions and unrelated songs, minus the retired Muse editions',()=>{
   const h=fs.readFileSync(path.join(__dirname,'../../beat/index.html'),'utf8');
   const data=h.slice(h.indexOf('const LEAD_BEATS='),h.indexOf('function chordAt('));
   const catalog=vm.runInNewContext(data+"SONGS.map(s=>s.id).join(',')",{}).split(',');
   assert.deepEqual(catalog,['smile','dream','growing','way','accounting','stand-g','bell-g','one-kind-word','smokefree-a']);
   const rankFilter=h.slice(h.indexOf('const RETIRED_RANK_SONGS='),h.indexOf('function submitQueue()'));
   assert.equal(vm.runInNewContext(rankFilter+"['stand','stand-muse','bell-muse','bell-g','stand-g'].filter(isActiveRankSong).join(',')"),'stand,bell-g,stand-g');
   assert.match(h,/rows\.filter\(r=>isActiveRankSong\(r.song_id\)\)/);
   assert.match(h,/if\(!isLocked\(game.song\)\)\{[\s\S]{0,120}submitScore/);
   assert.match(h,/if\(song\.real&&!AudioEngine\.buffers\[song\.id\]\)\{\s*if\(ui\.screen/); // 음원이 없으면 모든 곡에서 시작하지 않는다
   assert.match(h,/if\(isSharedRelease\(game.song\)&&!game\.song\.karaokeAligned\)/);
   assert.match(h,/p_song_id:rankSongId\(game.song\)/);
   assert.match(h,/r.song_id===rankSongId\(song\)/);
   assert.doesNotMatch(h,/deviceOnlySong|기록은 이 기기에 저장돼요/);
 });
}
