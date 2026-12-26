const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),ctx=vm.createContext({window:{}});
for(const f of fs.readdirSync(path.join(root,'songs')).filter(f=>f.endsWith('.js')))vm.runInContext(read('songs/'+f),ctx);
vm.runInContext(read('js/charts.js'),ctx);vm.runInContext(read('js/lyrics-data.js'),ctx);
const C=ctx.window.GEM_CHARTS,L=ctx.window.GEM_LYRICS;
const sig=n=>[n.t,n.lane,n.hold||0,n.side||'',n.d].join('/');
const code=read('js/game.js'),start=code.indexOf('  function reserveChordChart('),end=code.indexOf('  function pairLanes(',start);
vm.runInContext(code.slice(start,end),ctx);
test('eight songs, 72 version-four charts; two-contact and actual runtime reserve',()=>{
 a.equal(C.SONGS.length,8);let count=0;
 for(const s of C.SONGS){a.equal(s.chartRev,4);a.equal(s.charts.length,9);
  for(const mode of C.MODES){let previous=[];for(const diff of C.DIFFS){
   const n=C.getChart(s,mode,diff).notes,label=s.id+'/'+mode+'/'+diff;count++;
   a.equal(n.filter(x=>x.side).length,2,label);a.equal(ctx.reserveChordChart(n).length,n.length,label);
   const set=new Set(n.map(sig));for(const x of previous)a.ok(set.has(sig(x)),label+' nested');
   const events=[],last={};for(const x of n){
    a.ok(x.t>=0&&x.t+(x.hold||0)<s.durationSec,label);
    if(x.side)a.ok(x.hold>0&&x.hold<=2,label);else{a.ok(x.t-(last[x.lane]??-1)>=.15,label);last[x.lane]=x.t}
    const q=x.side?2:1;events.push([x.t-.035,q],[x.t+(x.hold?x.hold+.035:.035),-q]);
   }
   let active=0;for(const [t,d] of events.sort((x,y)=>x[0]-y[0]||x[1]-y[1])){active+=d;a.ok(active>=0&&active<=2,label+' at '+t)}
   previous=n;
  }}
 }a.equal(count,72);
});
function pairs(rows){
 const grouped=new Map(),out=[];
 for(const r of rows){if(r[2]!=='chorus')continue;const k=r[3].trim();if(grouped.has(k))out.push([grouped.get(k),r]);else grouped.set(k,r);}
 return out;
}
function match(notes,sections){
 let hit=0,total=0;
 for(const [r,s] of sections){
  const A=notes.filter(n=>!n.side&&r[0]<=n.t&&n.t<r[1]),B=notes.filter(n=>!n.side&&s[0]<=n.t&&n.t<s[1]);
  const used=new Set();
  for(const n of A){
   const t=s[0]+(n.t-r[0])*(s[1]-s[0])/(r[1]-r[0]);
   let i=-1,dist=.095+1e-8;
   B.forEach((b,j)=>{if(!used.has(j)&&Math.abs(b.t-t)<dist){i=j;dist=Math.abs(b.t-t)}});
   if(i>=0){used.add(i);total++;hit+=Number(B[i].lane===n.lane)}
  }
 }return [hit,total];
}
const density=(notes,regions)=>notes.filter(n=>!n.side&&regions.some(r=>r[0]<=n.t&&n.t<r[1])).length/regions.reduce((s,r)=>s+r[1]-r[0],0);
test('repeated chorus lines share familiar gestures; NORMAL/HARD chorus stronger than verse',()=>{
 const sums=[[0,0],[0,0],[0,0]];let checked=0;
 for(const s of C.SONGS){const rows=L[s.id];if(!rows)continue;
  for(const mode of C.MODES)C.DIFFS.forEach((diff,i)=>{
   const n=C.getChart(s,mode,diff).notes,rep=match(n,pairs(rows));sums[i][0]+=rep[0];sums[i][1]+=rep[1];checked++;
   if(i<2){const chorus=rows.filter(r=>r[2]==='chorus'),verse=rows.filter(r=>r[2]==='verse'||r[2]==='rap');a.ok(density(n,chorus)>=density(n,verse),s.id+'/'+mode+'/'+diff);}
  });
 }a.equal(checked,63);
 for(let i=0;i<3;i++)a.ok(sums[i][0]/sums[i][1]>[.85,.77,.70][i],JSON.stringify(sums));
});
test('new SIDE charts use new keys without silently deleting no-SIDE c3 records',()=>{
 const old={'chef-rap|4B|NORMAL|c3':{score:985000,rate:98.5,rank:'S',playCount:7}};
 const kctx=vm.createContext({best:JSON.parse(JSON.stringify(old)),findSong:id=>C.getSong(id),CHARTS:C});
 const f=code.indexOf('  function legacyBestKey('),l=code.indexOf('\n  }',code.indexOf('  function getBest('))+4;
 vm.runInContext(code.slice(f,l),kctx);a.equal(kctx.bestKey('chef-rap','4B','NORMAL'),'chef-rap|4B|NORMAL|pair1|c4');
 const b=kctx.getBest('chef-rap','4B','NORMAL');a.equal(b.rate,98.5);a.equal(b.previousRules,true);a.equal(b.playCount,7);
 a.deepEqual(JSON.parse(JSON.stringify(kctx.best)),old);
});
