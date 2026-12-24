// 로비·2번 애니팡팡고: 내 최고 보호, 단계별 음악, 숨긴 카드
const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');const {join}=require('node:path');const vm=require('node:vm');
const root=process.env.APP_DIR||join(__dirname,'..');const html=readFileSync(join(root,'arcade/index.html'),'utf8');
test('소리 설정만 바꿔도 다른 창이 세운 최고 점수를 낮추지 않고, 깨진 옛 저장값에도 최고 점수를 읽는다',()=>{
 const i=html.indexOf('function savedPop(name)'),j=html.indexOf('function snd(k,n)',i);assert.ok(i>0&&j>i);
 const m=new Map([['k',JSON.stringify({best:100,sound:true})],['seogwang.arcade.anipangpanggo.v4','{깨짐']]);
 const ctx={key:'k',localStorage:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};vm.createContext(ctx);vm.runInContext('let best=0,sound=true;'+html.slice(i,j)+';this.get=()=>best;this.mute=()=>{sound=false;save();};',ctx);
 assert.equal(ctx.get(),100);m.set('k',JSON.stringify({best:9000,sound:true}));ctx.mute();assert.deepEqual(JSON.parse(m.get('k')),{best:9000,sound:false});
});
function music(){
 const got=[],timers=[];let tick=null,now=0;const p=()=>new Proxy({value:0},{get:(t,k)=>k in t?t[k]:()=>{},set:(t,k,v)=>(t[k]=v,true)});
 const node=()=>({connect(){},disconnect(){},start(){},stop(){},gain:p(),frequency:p(),Q:p()});
 class C{constructor(){this.state='running';this.sampleRate=100;this.destination={};}get currentTime(){return now;}createGain(){return node();}createBiquadFilter(){return node();}createBufferSource(){return node();}createBuffer(){return {getChannelData:()=>new Float32Array(20)};}decodeAudioData(){return Promise.resolve({duration:175});}}
 const window={AudioContext:C};const ctx={window,document:{currentScript:{src:'https://x.test/arcade/pop-audio.js'},visibilityState:'visible',addEventListener(){}},URL,Map,Object,Math,Promise,Number,Error,setTimeout:f=>timers.push(f),clearTimeout(){},setInterval:f=>(tick=f,1),clearInterval(){tick=null;},
  fetch:async u=>{got.push(String(u).split('/').pop());return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};}};
 vm.createContext(ctx);vm.runInContext(readFileSync(join(root,'arcade/pop-audio.js'),'utf8'),ctx);
 return {fx:window.PopAudio,songs:()=>got.filter(x=>/stage-/.test(x)),at:t=>{now=t;tick?.();},flush:()=>{for(const f of timers.splice(0))f();}};
}
test('단계에 맞는 곡 하나만 받고, 같은 곡은 다시 받지 않는다',async()=>{
 const m=music();await m.fx.unlock();
 for(let stage=1;stage<=10;stage++){assert.equal(await m.fx.startMusic(stage),true);assert.equal(m.fx.musicInfo().current,stage<=3?0:stage<=7?1:2);m.at(stage*100);m.fx.stopMusic();m.flush();}
 assert.deepEqual(m.songs(),['anipangpanggo-stage-1.mp3','anipangpanggo-stage-2.mp3','anipangpanggo-stage-3.mp3']);
});
test('숨겨 둔 카드의 순위는 묻지 않고, 1탄의 「오락실」은 진짜 오락실로 간다',()=>{
 assert.match(html,/filter\(b => !b\.closest\('article\[hidden\]'\)\)/);
 assert.match(readFileSync(join(root,'block-tower/index.html'),'utf8'),/E\.back\.addEventListener\('click',\(\)=>\{location\.href='\.\.\/arcade\/#featured-block-tower-2';\}\)/);
});
