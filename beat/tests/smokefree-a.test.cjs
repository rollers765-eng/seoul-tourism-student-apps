const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const defs=html.slice(html.indexOf('const LEAD_BEATS='),html.indexOf('/* ---------- 데모 반주 멜로디 생성'));
const mobile=html.slice(html.indexOf('function shapeMobileChart('),html.indexOf('let startPending='));
const data=vm.runInNewContext(defs+'\n'+mobile+'\n({SONGS,shapeMobileChart,shortSpinEnd,LEAD_BEATS})');
const id='smokefree-a';
test('original A recording has a playable independent track and its own album art',()=>{
 const songs=data.SONGS, song=songs.find(s=>s.id===id);
 assert.ok(song, 'new song in album');
 assert.ok(song.real&&!song.locked);
 assert.equal(song.title,'연기 없이 더 멋져');
 assert.ok(song.bpm===173);
 assert.ok(song.audioDur>129&&song.audioDur<130);
 for(const asset of [song.audio,song.cover]){
  const p=path.join(__dirname,'..',asset);
  assert.ok(fs.statSync(p).size>10000);
 }
 assert.equal(songs.length,9);
 assert.deepEqual(Array.from(songs.filter(s=>s.id!==id),s=>s.id),['smile','dream','growing','way','accounting','stand-g','bell-g','one-kind-word']);
});
test('runtime mobile shaping preserves nested charts, all keys, two short spins and sensible play length',()=>{
 const song=data.SONGS.find(s=>s.id===id);
 assert.ok(song);
 const spin=song.spinZones.map(([start,end])=>({start,end:data.shortSpinEnd(start,end,song.spb,song.charts.normal.notes)}));
 assert.equal(spin.length,2);
 for(const z of spin) assert.ok(z.end-z.start>1&&z.end-z.start<=2.001);
 const stages=[];
 for(const diff of ['easy','normal','hard']){
  const raw=song.charts[diff];
  const shaped=data.shapeMobileChart(song,raw,spin,diff);
  assert.equal(shaped.count,raw.count,'no chart notes discarded by mobile adapter');
  assert.ok(shaped.notes.some(n=>n.lane===5),'turntable taps');
  assert.ok(shaped.notes.some(n=>n.hold>.4),'standard keyboard holds');
  assert.equal(new Set(shaped.notes.map(n=>n.lane)).size,6);
  assert.ok(shaped.notes.every(n=>n.t>=data.LEAD_BEATS*song.spb&&n.t+n.hold<=data.LEAD_BEATS*song.spb+song.audioDur));
  const intervals=[...spin.map(z=>({lane:5,t:z.start-.15,end:z.end+.15})),...shaped.notes.map(n=>({lane:n.lane,t:n.t,end:n.t+Math.max(.072,n.hold)}))];
  for(const p of intervals){
   const active=intervals.filter(n=>n.t<=p.t&&p.t<n.end);
   assert.ok(active.length<=2);
   assert.equal(new Set(active.map(n=>n.lane)).size,active.length);
  }
  stages.push(new Set(shaped.notes.map(n=>[n.t,n.lane,n.hold].join(','))));
 }
 for(let i=1;i<stages.length;i++){
  assert.ok(stages[i].size>stages[i-1].size);
  for(const note of stages[i-1])assert.ok(stages[i].has(note),'preserves base note '+note);
 }
});
test('the nine-song carousel wraps correctly and hides distant cards instead of covering controls',()=>{
 const start=html.indexOf('function layoutCarousel()');
 const end=html.indexOf('function renderSelect()',start);
 const cards=Array.from({length:9},()=>({style:{}}));
 const ui={songIdx:8};
 vm.runInNewContext(html.slice(start,end)+'\nlayoutCarousel()', {carouselCards:cards,SONGS:data.SONGS,ui,$:()=>({})});
 for(const i of [2,3,4,5]) {
  assert.equal(cards[i].style.visibility,'hidden','distant card '+i);
  assert.equal(cards[i].style.pointerEvents,'none');
 }
 for(const i of [6,7,8,0,1]) assert.equal(cards[i].style.visibility,'visible');
 assert.match(html,/\.beat-carousel\{[^}]*overflow:hidden/);
});

test('timed lyrics contain both chorus reprises and preserve original order',()=>{
 const song=data.SONGS.find(s=>s.id===id);
 assert.equal(song.lyrics.length,35);
 assert.equal(song.lyrics.filter(l=>l.section.startsWith('후렴')).length,16);
 assert.ok(song.lyrics.every((l,i,a)=>l.end>=l.t&&(i===0||l.t>=a[i-1].t)));
 assert.match(song.lyrics.find(l=>l.section==='후렴 1').text,/연기 없이 더 멋져/);
 assert.ok(song.lyrics.at(-1).end<=song.endTime);
});
