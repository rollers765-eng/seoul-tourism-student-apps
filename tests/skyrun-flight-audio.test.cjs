const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const bgm=require('../skyrun/bgm.js');
const effects=[];
function param(initial=0){return {value:initial,setValueAtTime(v){this.value=v;},setTargetAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;},exponentialRampToValueAtTime(v){this.value=v;},cancelScheduledValues(){}};}
class AC{
	 constructor(){this.currentTime=0;this.state='running';this.sampleRate=44100;this.destination={};}
	 createGain(){return {gain:param(),connect(n){return n;}};}
	 createOscillator(){return {frequency:param(),connect(n){return n;},start(){},stop(){}};}
	 createBiquadFilter(){return {type:'',frequency:param(),Q:param(),connect(n){return n;}};}
	 createBufferSource(){return {connect(n){return n;},start(){effects.push('bgm-start');},stop(){effects.push('bgm-stop');}};}
	 decodeAudioData(data){return Promise.resolve({duration:60,name:data.toString()});}
	 resume(){return Promise.resolve();}
}
const scope={window:{AudioContext:AC},SkyBgm:bgm,localStorage:{getItem(){return null;},setItem(){}},fetch:async url=>({ok:true,arrayBuffer:async()=>Buffer.from(url)}),setTimeout:(f,ms)=>{const t=setTimeout(f,ms);t.unref?.();return t;},clearTimeout,setInterval,clearInterval,console};
scope.globalThis=scope;
// The shared BGM module resolves fetch in its own global scope.
const originalFetch=global.fetch;global.fetch=scope.fetch;
vm.runInNewContext(fs.readFileSync('skyrun/flight-sound.js','utf8'),scope);
(async()=>{
 const sound=scope.SkySound;sound.init();sound.startEngine();sound.startMusic();
 await sound.playlist.start();
 assert.ok(sound.engine,'비행 엔진 시작');assert.equal(sound.engine.g.gain.value,.022,'엔진 기존 게인 보존');
 assert.equal(sound.playlist.trackCount,1,'첫 곡만 로딩');assert.equal(effects.filter(e=>e==='bgm-start').length,1,'음악은 중복 없이 시작');
 sound.updateEngine(30);sound.setMuted(true);assert.equal(sound.master.gain.value,0,'기존 음소거 유지');
 sound.setMuted(false);assert.equal(sound.master.gain.value,.8,'음소거 해제');
 sound.stopAll();assert.equal(sound.playlist.isPlaying,false,'일시정지 시 음악 정지');assert.equal(sound.engine,null,'일시정지 시 엔진 정지');
 sound.startEngine();sound.startMusic();assert.equal(effects.filter(e=>e==='bgm-start').length,2,'재개 시 음악 재생');
 sound.stopAll();console.log('skyrun flight audio: engine, music, mute, pause and resume passed');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>{global.fetch=originalFetch;});
