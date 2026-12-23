const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const dir=process.env.EZ2_DIR||path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const app=read('app.js'),clip=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const flush=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r))};

test('무대 조명은 구간 첫 순간에 멈추지 않고 시간에 따라 바뀐다',()=>{
 const p=read('projection.js'),c=vm.createContext({});
 vm.runInContext(clip(p,'function stageCue(','const comboLooks'),c);
 const call=p.match(/const scene = (\w+)\(song, musicTime, reduced\)/)[1];
 if(call!=='stageCue')vm.runInContext(clip(p,'let _cueSong','// Pre-rendered'),c);
 const plain={id:'bell'},song={id:'way',lyrics:[{t:10,section:'Chorus',text:'a'},{t:40,section:'Outro',text:'b'}]};
 const levels=[0.01,1,5].map(t=>c[call](plain,t,false).level);
 assert(levels[0]<levels[1]&&levels[1]<levels[2],'가사 없는 곡도 도입부가 밝아진다 '+levels);
 assert.equal(levels[2],.85);
 assert(c[call](song,10.1,false).sweep<c[call](song,11,false).sweep,'후렴 빛이 열린다');
 assert(c[call](song,41,false).level>c[call](song,50,false).level,'끝에서 서서히 어두워진다');
});

test('노트 줄은 실제 버튼 줄과 같은 자리에 그린다',()=>{
 const p=read('projection.js'),c=vm.createContext({});
 vm.runInContext(clip(p,'let _laneEdges','// Pre-rendered')+'\nglobalThis.edges=()=>_laneEdges;',c);
 const bounds=[[10,72],[72,128],[128,184],[184,240],[240,296],[296,352],[352,400]];
 c.setLaneEdges(bounds,{left:10,width:390});
 assert.deepEqual([...c.edges()],[0,62,118,174,230,286,342,390]);
 c.setLaneEdges(bounds.map(()=>[0,0]),{left:0,width:390});assert.equal(c.edges(),null,'크기를 못 재면 기본 비율');
 c.setLaneEdges(bounds.slice(1),{left:10,width:390});assert.equal(c.edges(),null);
 assert.match(p,/_laneEdges \? _laneEdges\[i\]/);
 assert.match(clip(app,'function cachePadBounds(){','function resizeCanvas()'),/setLaneEdges\(padBounds,canvas\.getBoundingClientRect\(\)\)/);
});

test('다시 세는 동안 긴 건반을 눌렀다 떼도 놓친 것이 되지 않는다',()=>{
 const Beat=require(path.join(dir,'engine.js'));
 const make=()=>{const r=Beat.create([{time:10,lane:1,type:'hold',duration:3}],()=>{},.25);r.press(1,10);r.tick(11);r.pause(11);return r};
 const a=make();a.tick(9);a.press(1,9.5);a.release(1,9.8);a.tick(10.6);
 assert.equal(a.stats().counts.MISS,0);
 a.press(1,11.1);a.tick(13.01);a.release(1,13.01);
 const b=make();b.tick(9);b.press(1,11.1);b.tick(13.01);b.release(1,13.01);
 assert.deepEqual(a.stats(),b.stats(),'건드리지 않은 것과 결과가 같다');
 assert.equal(a.stats().counts.PERFECT,1);
 const late=make();late.tick(9);late.press(1,9.5);late.release(1,9.8);late.tick(11.36);
 assert.equal(late.stats().counts.MISS,1,'카운트가 끝나고 0.35초 안에 안 누르면 놓침');
 const normal=Beat.create([{time:10,lane:1,type:'hold',duration:3}]);normal.press(1,10);normal.release(1,11);normal.tick(11.18);
 assert.equal(normal.stats().counts.MISS,1,'평소 판정은 그대로');
});

function loader(){
 const asked=[],stopped=[],ready=new Map();
 const c=vm.createContext({AbortController,setTimeout,clearTimeout,buffers:new Map(),lesson:{},releaseLessonAudio:{file:'lesson.mp3',seconds:10},page:'select',song:null,
  ctx:{decodeAudioData:async b=>({duration:b.seconds})},decode:async()=>({duration:1}),$:()=>({}),active:false,
  fetch:(u,{signal})=>{asked.push(u);return new Promise((res,rej)=>{signal.addEventListener('abort',()=>{stopped.push(u);rej(Error('abort'))});ready.set(u,()=>res({ok:true,arrayBuffer:async()=>({seconds:10})}))})}});
 vm.runInContext(clip(app,'async function fetchTrackBytes','function play(buf')+'\nglobalThis.drop=typeof dropTrackLoads==="function"?dropTrackLoads:()=>{};',c);
 return {c,asked,stopped,ready};
}
test('곡을 넘기면 앞 곡의 받던 음원을 그만 받고, 고른 곡은 그대로 이어 받는다',async()=>{
 const {c,asked,stopped,ready}=loader(),A={file:'a.mp3',seconds:10},B={file:'b.mp3',seconds:10};
 const a=c.buffer(A).catch(()=>'stopped');await flush();
 c.drop({...A,id:'pedal'});assert.deepEqual(stopped,[],'같은 음원을 쓰는 채보로 바꾸면 이어 받는다');
 c.drop(B);const b=c.buffer(B);assert.equal(await a,'stopped');assert.deepEqual(asked,['a.mp3','b.mp3'],'끊은 곡을 다시 받지 않는다');
 const again=c.buffer(A);await flush();c.drop(A);assert.deepEqual(stopped,['a.mp3','b.mp3']);b.catch(()=>{});
 ready.get('a.mp3')();assert.equal((await again).duration,10,'다시 고른 곡은 새로 받아 재생한다');
});
test('연주를 시작하거나 미리듣기를 끄면 다른 곡 내려받기를 멈춘다',()=>{
 assert.match(clip(app,'async function start(','show("stage")'),/dropTrackLoads\(s\)/);
 assert.match(clip(app,'function scheduleAlbumPreview(','previewTimer=setTimeout'),/dropTrackLoads\(s\)/);
 assert.match(clip(app,'$("listen").onclick','$("cal").onclick'),/!previewEnabled\)\{dropTrackLoads\(\);return;\}/);
});

test('이어 하기에서 소리가 안 켜져도 하던 판을 버리지 않는다',async()=>{
 const run=async resuming=>{
  const log=[],el=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='style'?{}:k==='dataset'?(t[k]={}):undefined,set:(t,k,v)=>{t[k]=v;return true}});
  const c=vm.createContext({$:()=>el,show:id=>log.push('show '+id),pauseGame:()=>log.push('pause'),warn:m=>log.push('warn '+m),unlock:async()=>{throw Error('소리 시작 시간 초과')},
   dropTrackLoads(){},stageArt:{},albumFlow:{cover:()=>''},takeLabel:()=>'',keyName:()=>'',keys:[],levelNames:{},difficulty:()=>'easy',hitFlashes:new Map(),resetComboEffects(){},comboLook:()=>({tier:0}),
   run:{stats:()=>({combo:3})},djCues:{reset(){}},lighting:{resetBudget(){}},G12MobileChart:{zone:()=>null},arrangedNotes:()=>[],Beat:{create:()=>({stats:()=>({})})},feedback(){},crypto:{},resetStageHud(){},pedalSong:null,
   token:1,hudJudgeOp:0,song:null,frozen:9,rankingRunId:null,timingSum:0,timingCount:0,lastGrade:0,wheelZone:null});
  vm.runInContext(clip(app,'async function start(','$("learn").onclick'),c);
  await c.start({id:'x',bpm:100},resuming);return log;
 };
 const again=await run(true);assert(!again.includes('show select'));assert(again.includes('pause'));assert.match(again.at(-1),/「계속하기」/);
 const first=await run(false);assert(first.includes('show select'));
});

test('S등급까지 필요한 판정 수는 실제로 바꿀 수 있는 만큼으로 센다',()=>{
 const code=clip(app,'const notePoints = score - bonus','$("summary").textContent');
 const need=counts=>{const pts={PERFECT:100,VERY_GOOD:85,GOOD:70,COOL:55,BAD:40,MISS:0},n=Object.values(counts).reduce((a,b)=>a+b);
  const score=Object.entries(counts).reduce((s,[k,v])=>s+pts[k]*v,0);
  return vm.runInNewContext(`(()=>{${code};return typeof sNeed==='undefined'?Math.ceil(sGap/100):sNeed})()`,{score,bonus:0,run:{notes:Array(n)},counts});};
 const z={PERFECT:0,VERY_GOOD:0,GOOD:0,COOL:0,BAD:0,MISS:0};
 assert.equal(need({...z,PERFECT:50,GOOD:50}),34);
 assert.equal(need({...z,PERFECT:90,MISS:10}),5);
 assert.equal(need({...z,PERFECT:100}),0);
});

test('새 기록 뒤에는 채보를 다시 계산하지 않고 로비 요약만 올린다',()=>{
 assert.match(clip(app,'function results()','const canvas ='),/song !== lesson\) raiseLobbyBest\(score\)/);
 const store={};const c=vm.createContext({lobbyBestKey:'k',localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v}});
 vm.runInContext(clip(app,'function raiseLobbyBest(','function clearControls'),c);
 c.raiseLobbyBest(500);c.raiseLobbyBest(300);assert.equal(store.k,'500');
});

test('연결이 끊긴 채 30판 넘게 놀아도 앞 기록이 대기열에서 빠지지 않는다',()=>{
 const r=read('rank-ui.js');
 const limit=+(r.match(/const queueLimit = (\d+)/)?.[1]||30);
 assert(limit>=300);assert.doesNotMatch(r,/queue\.length>30/);assert.match(r,/slice\(-queueLimit\)/);
});
