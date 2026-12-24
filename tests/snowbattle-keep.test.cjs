// 7번 Snowbattle: 연습 명중 반응, 마지막 눈덩이, 토너먼트 이어 하기, 소리 다시 받기
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=path.join(process.env.APP_DIR||path.join(__dirname,'..'),'snowbattle');
const load=(file,extra={})=>{const window={...extra.window};const ctx={window,console,Math,Date,Object,...extra.globals};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(dir,file),'utf8'),ctx);return window;};
const seeded=(n=7)=>()=>(n=(n*16807)%2147483647)/2147483647;

test('연습에서 상대를 맞히면 체력은 그대로 두고 명중 반응을 알린다',()=>{
 const {SnowbattleGame}=load('rules.js').SnowbattleRules;const g=new SnowbattleGame();
 g.resetRound('playing');g.practice=true;g.consumeEvents();
 const enemy=g.characters.find(c=>c.team==='enemy'),hp=enemy.hp,score=g.score;
 g._applyHit(enemy,{x:enemy.x,y:1,z:enemy.z},'ally',0,-5);
 assert.deepEqual(JSON.parse(JSON.stringify(g.consumeEvents())).map(e=>[e.type,e.practice]),[['char_hit',true]]);
 assert.equal(enemy.hp,hp);assert.equal(g.score,score);assert.notEqual(enemy.state,'stunned');
});

test('승부가 난 뒤 날아가던 눈덩이는 판정 없이 땅에 떨어져 사라진다',()=>{
 const {SnowbattleGame}=load('rules.js').SnowbattleRules;const g=new SnowbattleGame();g.resetRound('playing');
 const enemy=g.characters.find(c=>c.team==='enemy');
 g.snowballs.push({x:enemy.x,y:6,z:enemy.z,vx:0,vy:0,vz:0,team:'ally',tempo:1,extraStep:0,flurryIn:null,alive:true});
 g._finishRound('defeat',true);const hp=enemy.hp;g.consumeEvents();
 for(let i=0;i<180;i++)g.update(1/60);
 assert.equal(g.snowballs.length,0);assert.equal(enemy.hp,hp);assert.ok(g.consumeEvents().some(e=>e.type==='hit_ground'));
});

test('토너먼트는 저장했다가 그대로 이어 할 수 있다',()=>{
 const {Bracket,TEAMS}=load('tournament.js').SnowbattleTournament;
 for(let seed=1;seed<60;seed++){
  const team=TEAMS[seed%9].key,b=new Bracket(team,seeded(seed));b.play(true);b.play(false);
  const saved=JSON.parse(JSON.stringify(b)),r=Bracket.restore(saved,seeded(seed+1));
  assert.equal(r.current.name,b.current.name);assert.equal(r.gameNumber,3);assert.equal(r.opponent.key,b.opponent.key);
  assert.deepEqual(JSON.parse(JSON.stringify(r)),saved);
  let last;for(let i=0;i<12&&r.current;i++)last=r.play(true);assert.equal(last.status,'champion');
 }
 assert.throws(()=>Bracket.restore({team:'cafe-1',matches:[]}));assert.throws(()=>Bracket.restore({team:'nope'}));
});

test('한 번 못 받은 소리는 잠시 뒤 다시 받고, 전화로 멈춘 소리도 되살린다',async()=>{
 let now=1000,ok=false,fetches=0,resumed=0;
 const node=()=>({gain:{value:0,setTargetAtTime(){},cancelScheduledValues(){},setValueAtTime(){}},connect(){},threshold:{},knee:{},ratio:{},attack:{},release:{}});
 class Ctx{constructor(){this.state='interrupted';}createGain(){return node();}createDynamicsCompressor(){return node();}resume(){resumed++;return Promise.resolve();}decodeAudioData(){return Promise.resolve({duration:1});}}
 const el=()=>({addEventListener(){},setAttribute(){},style:{}});
 const w=load('audio.js',{window:{AudioContext:Ctx,localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}},globals:{URL,Promise,Set,Map,Number,Boolean,JSON,Error,setTimeout,clearTimeout,Date:class{static now(){return now;}},console:{warn(){}},
  document:{baseURI:'https://x.test/snowbattle/',readyState:'loading',addEventListener(){},getElementById:el},fetch:async()=>{fetches++;return ok?{ok:true,arrayBuffer:async()=>new ArrayBuffer(4)}:{ok:false,status:503};}}});
 const s=w.SnowbattleAudio||w.SoundFX||Object.values(w).find(x=>x&&x._loadAsset);
 s.unlock();assert.equal(resumed,1);
 assert.equal(await s._loadAsset('throw'),null);assert.equal(await s._loadAsset('throw'),null);assert.equal(fetches,1);
 now+=9000;ok=true;assert.ok(await s._loadAsset('throw'));assert.equal(fetches,2);
});

test('나갔다 오면 바로 이어지지 않고 계속하기를 눌러야 한다',()=>{
 const src=fs.readFileSync(path.join(dir,'world3d.js'),'utf8');
 const part=src.slice(src.indexOf("document.addEventListener('visibilitychange'"),src.indexOf('// HUD & 5단계'));
 let handler,paused=false,bgm=0;const document={hidden:true,addEventListener:(t,f)=>handler=f};
 const ctx={document,cancelActiveInput(){},SoundFX:{stopBgmLoop(){},startBgm(){bgm++;}},game:{phase:'playing',practice:false,round:2},introActive:false,settingsPanel:{hidden:true},helpOpen:()=>paused,openPause(){paused=true;}};
 vm.createContext(ctx);vm.runInContext(part.slice(0,part.lastIndexOf('});')+3),ctx);
 handler();assert.equal(paused,true);document.hidden=false;handler();assert.equal(bgm,0);
 paused=false;ctx.game.phase='ready';document.hidden=true;handler();assert.equal(paused,false);
});

test('조작 연습에서는 던진 눈덩이가 중간에 흩어지지 않고, 본 경기는 전과 같다',()=>{
 const {SnowbattleGame}=load('rules.js').SnowbattleRules;const thrown=practice=>{const g=new SnowbattleGame(seeded());g.resetRound('playing');g.practice=practice;
  const ally=g.characters.find(c=>c.team==='ally');for(let i=0;i<2000;i++)g._spawnSnowball(ally,.7,0,-1,true);return g.snowballs.filter(b=>b.flurryIn!==null).length;};
 assert.equal(thrown(true),0);const n=thrown(false);assert.ok(n>140&&n<260,'본 경기 '+n+' / 2000');
});
