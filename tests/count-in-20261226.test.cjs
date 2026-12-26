'use strict';
/* 11·12·13번: 곡 시작 전 드럼스틱 4·3·2·1 */
const test=require('node:test'),a=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const R=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(R,f),'utf8');
const FILES=['beat/count-in.js','ez2-g/count-in.js','dj-seogwang-gem/js/count-in.js'];
const C=require(path.join(R,FILES[0]));
const gem=read('dj-seogwang-gem/js/game.js'),ez=read('ez2-g/app.js'),beat=read('beat/index.html');
const grab=(src,from,to)=>{const i=src.indexOf(from);a.ok(i>=0,from);return src.slice(i+from.length,src.indexOf(to,i))};
const tables={13:vm.runInNewContext('({'+grab(gem,'var SONG_BEATS = {','};')+'})'),12:vm.runInNewContext('({'+grab(ez,'const songBeats = {','};')+'})'),11:vm.runInNewContext('({'+grab(beat,'const SONG_BEATS={','};')+'})')};

test('세 게임이 같은 네 박자 파일을 쓰고, 게임보다 먼저 불러온다',()=>{
  for(const f of FILES)a.equal(read(f),read(FILES[0]),f);
  a.match(beat,/<script src="count-in\.js\?v=[^"]+" defer><\/script>/);
  const z=read('ez2-g/index.html'),g=read('dj-seogwang-gem/index.html');
  a.ok(z.indexOf('src="count-in.js')>0&&z.indexOf('src="count-in.js')<z.indexOf('src="app.js'));
  a.ok(g.indexOf('src="js/count-in.js')>0&&g.indexOf('src="js/count-in.js')<g.indexOf('src="js/audio.js'));
});
test('네 번 고르게 치고, 마지막 소리에서 같은 간격 뒤에 노래 첫 박이 온다. 빠른 곡도 쉴 틈이 있다',()=>{
  let n=0;
  for(const g in tables)for(const id in tables[g]){
    const [b,first]=tables[g][id],p=C.plan(b,first);n++;
    a.equal(p.clicks.length,4);
    const all=[...p.clicks,p.first];
    for(let i=1;i<5;i++)a.ok(Math.abs(all[i]-all[i-1]-p.step)<1e-9,g+id);
    const k=p.step/b;a.ok(Math.abs(k-Math.round(k))<1e-9,'간격은 곡 박의 정수 배');
    a.ok(p.step>=.42&&p.step<=.95,g+id+' '+p.step);
    a.ok(p.lead+p.first>=2.8-1e-9&&p.lead+p.first<4.2,g+id+' 첫 박까지 '+(p.lead+p.first));
    a.ok(p.clicks[0]+p.lead>=.7-1e-9,'첫 소리 앞에 틈');
  }
  a.equal(n,25);
});
test('곡 박 값은 등록된 빠르기와 맞고, 곡이 빠짐없이 들어 있다',()=>{
  for(const f of fs.readdirSync(path.join(R,'dj-seogwang-gem/songs')).filter(f=>f.endsWith('.js'))){
    const w={};vm.runInNewContext(read('dj-seogwang-gem/songs/'+f),{window:w});const s=Object.values(w)[0].song,t=tables[13][s.id];
    a.ok(t,s.id);a.ok(Math.abs(t[0]*s.bpm/60-1)<.025,s.id);
  }
  const order=vm.runInNewContext('['+grab(beat,'const ALBUM_ORDER=[','];')+']');
  for(const id of order){a.ok(tables[11][id],id);}
  const g=vm.runInNewContext('['+grab(read('ez2-g/songs.js'),'const gAlbumOrder=[','];')+']');
  for(const id of g)a.ok(tables[12][id],id);
});
test('보여 줄 글자: 준비 → 4 → 3 → 2 → 1 → 없음',()=>{
  const p=C.plan(.5,.2),seen=[];
  for(let t=-p.lead;t<1;t+=.01){const c=C.cue(p,t);if(seen.at(-1)!==c)seen.push(c)}
  a.deepEqual(seen,['ready','4','3','2','1','']);
});
test('이상한 값도 안전하다(불러온 곡)',()=>{
  for(const [b,f] of [[NaN,NaN],[0,-1],[60/300,0],[60/40,0],[undefined,undefined]]){const p=C.plan(b,f);a.ok(p.lead>1&&p.lead<5&&p.step>=.42&&p.step<=.95)}
});
test('스틱 소리: 짧고, 찌그러지지 않고, 소리 끝이 조용하다',()=>{
  const x=C.samples(44100),pk=Math.max(...x.map(Math.abs));
  a.ok(x.length/44100<.15);a.ok(pk>.85&&pk<=.9001);a.ok(Math.abs(x.at(-1))<.001);
  const e=(s,t)=>Math.sqrt(x.slice(s*44100|0,t*44100|0).reduce((n,v)=>n+v*v,0));a.ok(e(0,.03)>10*e(.06,.13),'마른 소리');
});
test('소리 예약: 곡 0초 기준의 네 시각에 한 번씩, 멈추면 모두 끌 수 있다',()=>{
  const started=[],ctx={currentTime:5,sampleRate:8000,createBuffer:(c,n)=>({getChannelData:()=>new Float32Array(n)}),
    createGain:()=>({gain:{},connect(){}}),createBufferSource:()=>({playbackRate:{},connect(){},start(t){started.push(t)},stop(){}})};
  const p=C.plan(.5,.2),n=C.schedule(ctx,{},5.1+p.lead,p);
  a.equal(n.length,4);started.forEach((t,i)=>a.ok(Math.abs(t-(5.1+p.lead+p.clicks[i]))<1e-9));
});
test('판정·채보·기록은 그대로이고, 세는 동안 멈추면 처음부터 다시 센다',()=>{
  a.match(gem,/if \(play\.countIn\) \{ startPlay\(play\.song\.id, play\.mode, play\.diff\); return; \}/);
  a.match(beat,/if\(game\.countIn\)\{startPlay\(\);return\}/);
  a.match(ez,/countIn = frozen === 0 \? countInPlan\(s\) : null;/);
  a.doesNotMatch(gem,/if \(now < -0\.05\) now = 0;/,'세는 동안 누른 것이 곡 맨 앞 노트로 잡히지 않는다');
  a.match(beat,/const LEAD_BEATS=4;/);
});
