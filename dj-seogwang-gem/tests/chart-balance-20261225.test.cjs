/* 13번 2026-12-25 교차검토에서 고른 네 가지: 약한 노트, 칸 쏠림, 빠른 같은 칸 연타, 쉬움의 빈 시간 */
const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.join(__dirname,'..'), read=f=>fs.readFileSync(path.join(root,f),'utf8'), w=vm.createContext({window:{}});
for(const f of fs.readdirSync(path.join(root,'songs')).filter(f=>f.endsWith('.js')))vm.runInContext(read('songs/'+f),w);vm.runInContext(read('js/charts.js'),w);
const C=w.window.GEM_CHARTS, get=(id,m,d)=>C.getChart(C.getSong(id),m,d).notes, lanes=n=>n.filter(x=>!x.side);
test('일흔두 채보 어디에도 같은 칸을 0.15초 안에 두 번 치는 곳이 없다',()=>{
  for(const s of C.SONGS)for(const ch of s.charts){const last={};for(const n of lanes(ch.notes).slice().sort((x,y)=>x.t-y.t)){a.ok(!(n.t-last[n.lane]<.15),s.id+' '+ch.mode+ch.difficulty+' '+n.t);last[n.lane]=n.t;}}
});
test('불꽃 앞의 우리와 꿈의 체크포인트는 왼손과 오른손이 거의 반반이고, 쉬움은 어려움에, 어려움은 최고에 그대로 들어 있다',()=>{
  for(const id of ['chef-rap','dream-checkpoint'])for(const m of C.MODES){const k=+m[0];let prior=[];
    for(const d of C.DIFFS){const n=lanes(get(id,m,d)),L=n.filter(x=>x.lane<(k-1)/2).length,R=n.filter(x=>x.lane>(k-1)/2).length,cnt=Array(k).fill(0);n.forEach(x=>cnt[x.lane]++);
      a.ok(Math.abs(L-R)/(L+R)<.08,id+m+d+' '+L+':'+R);a.ok(Math.max(...cnt)/n.length<1.4/k,id+m+d+' '+cnt);
      const set=new Set(n.map(x=>x.t+'/'+x.lane));for(const x of prior)a.ok(set.has(x.t+'/'+x.lane),id+m+d+' '+x.t);prior=n;}}
});
test('쉬움에서도 파란 바 앞뒤로 1초 넘게 비지 않는다',()=>{
  for(const s of C.SONGS)for(const m of C.MODES){const n=get(s.id,m,'NORMAL'),L=lanes(n);for(const z of n.filter(x=>x.side)){
    const before=Math.max(...L.filter(x=>x.t<z.t).map(x=>x.t+(x.hold||0))),after=Math.min(...L.filter(x=>x.t>z.t).map(x=>x.t));
    a.ok(z.t-before<1&&after-z.t-z.hold<1,s.id+m+' '+z.t);a.ok(z.t-before>.38&&after-z.t-z.hold>.38,'바와 겹치지 않는다 '+s.id+m);}}
});
