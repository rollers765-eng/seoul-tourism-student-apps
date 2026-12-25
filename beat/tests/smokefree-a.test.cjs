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
test('runtime mobile shaping keeps the 1/1/2 contact rule, all keys, two short spins and only drops conflicting notes',()=>{
 const song=data.SONGS.find(s=>s.id===id);
 assert.ok(song);
 const spin=song.spinZones.map(([start,end])=>({start,end:data.shortSpinEnd(start,end,song.spb,song.charts.normal.notes)}));
 assert.equal(spin.length,2);
 for(const z of spin) assert.ok(z.end-z.start>1&&z.end-z.start<=2.001);
 const before=JSON.stringify(['easy','normal','hard'].map(k=>song.charts[k].notes));
 const cap={easy:1,normal:1,hard:2}, pad={easy:.220,normal:.220,hard:.150};
 const counts={easy:[145,145],normal:[245,245],hard:[594,593]};
 const stages=[];
 for(const diff of ['easy','normal','hard']){
  const raw=song.charts[diff];
  const shaped=data.shapeMobileChart(song,raw,spin,diff);
  assert.equal(raw.count,counts[diff][0]);
  assert.equal(shaped.count,shaped.notes.length);
  assert.equal(shaped.count,counts[diff][1],diff+': mobile adapter keeps every note the contact rule allows');
  const rawKeys=new Set(raw.notes.map(n=>[n.t,n.lane,n.hold].join(',')));
  assert.ok(shaped.notes.every(n=>rawKeys.has([n.t,n.lane,n.hold].join(','))),'kept notes come from the original chart');
  const dropped=raw.notes.filter(n=>!shaped.notes.some(m=>m.t===n.t&&m.lane===n.lane&&m.hold===n.hold));
  assert.equal(dropped.length,raw.count-shaped.count);
  for(const n of dropped){
   const end=n.t+Math.max(.072,n.hold||0);
   const overlap=raw.notes.filter(m=>m!==n&&m.t<end&&m.t+Math.max(.072,m.hold||0)>n.t);
   assert.ok(overlap.some(m=>m.lane===n.lane)||overlap.length+1>cap[diff],diff+' drop at '+n.t+' is a same-lane or contact-cap conflict');
  }
  assert.ok(shaped.notes.some(n=>n.lane===5),'turntable taps');
  assert.ok(shaped.notes.some(n=>n.hold>.4),'standard keyboard holds');
  assert.equal(new Set(shaped.notes.map(n=>n.lane)).size,6);
  assert.ok(shaped.notes.every(n=>n.t>=data.LEAD_BEATS*song.spb&&n.t+n.hold<=data.LEAD_BEATS*song.spb+song.audioDur));
  for(const z of spin) assert.ok(!shaped.notes.some(n=>(diff!=='hard'||n.lane===5)&&n.t<z.end+pad[diff]&&n.t+Math.max(.072,n.hold||0)>z.start-pad[diff]),'spin zone keeps its '+pad[diff]+'s margin');
  const intervals=[...spin.map(z=>({lane:5,t:z.start-pad[diff],end:z.end+pad[diff]})),...shaped.notes.map(n=>({lane:n.lane,t:n.t,end:n.t+Math.max(.072,n.hold)}))];
  for(const p of intervals){
   const active=intervals.filter(n=>n.t<=p.t&&p.t<n.end);
   assert.ok(active.length<=cap[diff]);
   assert.equal(new Set(active.map(n=>n.lane)).size,active.length);
  }
  stages.push(shaped.notes.length);
 }
 assert.ok(stages[1]>stages[0]&&stages[2]>stages[1],'clear count grows by difficulty');
 assert.equal(JSON.stringify(['easy','normal','hard'].map(k=>song.charts[k].notes)),before,'charts are never edited');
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
