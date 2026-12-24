// 3번 STR·4번 STA·14번 붕어빵: 남은 보완
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function bgm({ios=false}={}){
 const src=read('str/index.html');const a=src.indexOf('const CAROL_TRACKS='),b=src.indexOf('class Controls{');
 const made=[],routed=[];
 class Audio{constructor(s){this.src=s;this.v=1;this.paused=true;made.push(this);}get volume(){return this.v;}set volume(x){if(!ios)this.v=x;}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}addEventListener(){}removeAttribute(){}load(){}}
 const gain={gain:{value:1},connect(){return this;}};
 const box={Audio,performance:{now:()=>0},requestAnimationFrame(){},volume:.8,game:{phase:'pause',track:{weather:'맑음'}},
  AudioFX:{muted:false,ctx:{createGain:()=>gain,createMediaElementSource:el=>{routed.push(el);return{connect:()=>gain};}}},PitAudio:{bus:()=>({})},Math,Set};
 vm.runInNewContext(src.slice(a,b)+';this.R=RaceBgm;',box);return{box,R:box.R,made,routed,gain};
}
test('3번: 일시정지 중 소리를 껐다 켜도 다시 달릴 때 배경음악이 나온다',()=>{
 const {box,R,made}=bgm();box.game.phase='race';R.start();R.pause();box.game.phase='pause';R.stop();
 box.game.phase='race';R.resume();
 assert.equal(made.length,2);assert.equal(made[1].paused,false);
});
test('3번: 소리를 꺼 두었으면 다시 달려도 음악을 틀지 않는다',()=>{
 const {box,R,made}=bgm();box.game.phase='race';box.AudioFX.muted=true;R.resume();assert.equal(made.length,0);
});
test('3번: 크기 조절이 안 되는 아이폰에서만 음량 장치를 거친다',()=>{
 const ip=bgm({ios:true});ip.box.game.phase='race';ip.R.start();assert.equal(ip.routed.length,1);assert.equal(ip.gain.gain.value,.4);
 const pc=bgm();pc.box.game.phase='race';pc.R.start();assert.equal(pc.routed.length,0);assert.equal(pc.made[0].volume,0);
});
test('3번: 소리 단추는 핸들 높이보다 위에 있다',()=>{
 const s=read('str/index.html');assert.match(s,/#strSound\{[^}]*clamp\(124\.2px,28\.8vmin,198px\)/);assert.match(s,/\.wheel\{width:clamp\(124\.2px,28\.8vmin,198px\)\}/);
});
test('3·4·14번: 나가면 로비의 그 게임 칸으로 돌아간다',()=>{
 const lobby=read('arcade/index.html');
 for(const [f,id,n] of [['str/index.html','seoul-tour-racing',2],['sta/index.html','seoul-tour-airport',2],['bungeoppang/index.html','seogwang-bungeoppang-tycoon',3]]){
  assert.equal(read(f).split('arcade/#'+id+'"').length-1,n,f);assert.ok(!/href="[^"]*arcade\/"/.test(read(f)),f);assert.ok(lobby.includes('id="'+id+'"'),id);
 }
});
test('배경음악 파일은 한 곡에 4MB를 넘지 않는다',()=>{
 for(const d of ['str','bungeoppang/assets/audio'])for(const f of fs.readdirSync(path.join(__dirname,'..',d)))if(f.endsWith('.mp3'))assert.ok(fs.statSync(path.join(__dirname,'..',d,f)).size<4e6,f);
});
