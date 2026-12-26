const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),c=vm.createContext({window:{}});
for(const f of fs.readdirSync(path.join(root,'songs')).filter(f=>f.endsWith('.js')))vm.runInContext(read('songs/'+f),c);
vm.runInContext(read('js/charts.js'),c);
const C=c.window.GEM_CHARTS;
test('final four album tracks follow café, tourism, culinary, title',()=>{
 a.deepEqual(Array.from(C.SONGS,s=>s.id),['first-greeting-b','first-train-a','one-kind-word-b','smokefree-a','today-cup-smile','first-travel','chef-rap','dream-checkpoint']);
 const s=C.getSong('chef-rap');a.equal(s.cover,'art/chef-rap.webp');a.equal(s.durationSec,123.008);a.equal(s.bpm,200);
});
test('culinary rap, nine layered two-finger charts with calibrated density',()=>{
 const s=C.getSong('chef-rap');a.ok(s);a.equal(s.charts.length,9);
 for(const mode of C.MODES){let prior=[];for(const diff of C.DIFFS){const notes=C.getChart(s,mode,diff).notes; a.ok(notes.length>prior.length);
 const sig=n=>JSON.stringify(n);let set=new Set(notes.map(sig));for(const n of prior)a.ok(set.has(sig(n)));
 let count=0;const edges=notes.flatMap(n=>[[n.t-.035,n.side?2:1],[n.t+(n.hold?n.hold+.035:.14),n.side?-2:-1]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 for(const [t,delta] of edges)a.ok((count+=delta)<=2,'at '+t);
 for(const n of notes){a.ok(n.t>=1.2&&n.t+(n.hold||0)<s.durationSec);if(n.side){a.ok(n.hold>0&&n.hold<=2);a.equal(n.d,undefined);}else a.ok(n.d>=0&&n.d<=3);}
 a.equal(new Set(notes.filter(n=>!n.side).map(n=>n.lane)).size,Number(mode[0]));
 a.ok(new Set(notes.map(n=>n.t)).size/(notes.at(-1).t-notes[0].t)<4.9);
 prior=notes;}
 }
 a.ok(C.getChart(s,'6B','MAXIMUM').notes.length>C.getChart(s,'4B','MAXIMUM').notes.length);
});
