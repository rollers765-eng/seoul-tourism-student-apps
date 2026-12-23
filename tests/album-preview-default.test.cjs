const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const beat=fs.readFileSync(path.join(__dirname,'../beat/index.html'),'utf8');
const g=fs.readFileSync(path.join(__dirname,'../ez2-g/app.js'),'utf8');
const gHtml=fs.readFileSync(path.join(__dirname,'../ez2-g/index.html'),'utf8');
function region(s,from,to){const a=s.indexOf(from),b=s.indexOf(to,a+from.length);assert(a>=0&&b>a,from);return s.slice(a,b);}
function beatHarness(pref){
 const settings={music:true,albumPreview:pref};let saves=0;
 const button={setAttribute(k,v){this[k]=v}};
 const elements=new Map([['beat-preview-toggle',button]]);
 const $=id=>elements.get(id)||{classList:{toggle(){},contains(){return false}},open:false};
 const doc={hidden:false,hasFocus:()=>true};
 const log=[];class Audio{play(){log.push(['play',this.src]);return Promise.resolve();}pause(){log.push(['pause']);}removeAttribute(){this.src=undefined;}load(){}}
 const song={sections:[],lyrics:[],spb:.5,audio:'a.mp3'};
 const ui={screen:'main',songIdx:0};
 const code=region(beat,'let albumPreviewEnabled=','document.addEventListener(\'keydown\',e=>{');
 const sync=region(beat,'function showScreen(name){','function coverArt');
 const h=new Function('settings','saveSettings','$','document','Audio','SONGS','ui','isLocked','LEAD_BEATS','closeTopMenu','startPending','clearTimeout','setTimeout','log','button',
 'let keyBindLane=0;'+code+sync+'return {showScreen,enabled:()=>albumPreviewEnabled,stopAlbumPreview,previewAlbumSong, toggle:typeof toggleAlbumPreview===\'function\'?toggleAlbumPreview:null,log,button,doc:document};')
 (settings,()=>saves++,$,doc,Audio,[song],ui,()=>false,0,()=>{},false,()=>{},(cb)=>{cb();return 1;},log,button);return {...h,saved:()=>({count:saves,pref:settings.albumPreview})};
}
test('Muse defaults to preview on and starts on selection, but respects explicit off',()=>{
 const fresh=beatHarness(undefined);assert.equal(fresh.enabled(),true);fresh.showScreen('select');assert.deepEqual(fresh.log,[['play','a.mp3']]);fresh.showScreen('main');assert.deepEqual(fresh.log.at(-1),['pause']);
 const off=beatHarness(false);assert.equal(off.enabled(),false);off.showScreen('select');assert.equal(off.log.length,0);
});
test('Muse toggle preference persists through settings and updates existing button',()=>{
 const h=beatHarness(undefined);h.showScreen('select');assert.equal(typeof h.toggle,'function');h.toggle();assert.equal(h.enabled(),false);assert.equal(h.button['aria-pressed'],'false');assert.deepEqual(h.log.at(-1),['pause']);assert.deepEqual(h.saved(),{count:1,pref:false});
});
function gHarness(pref,bufferFn=async()=>({duration:120})){
 const button={setAttribute(k,v){this[k]=v}};const el={scrollTop:0};let queued=[],logs=[],stored;
 const $=id=>id==='listen'?button:id==='preview'?{pause(){}}:id==='musicLevel'||id==='volume'?{valueAsNumber:100}:el;
 const code=region(g,'let previewEnabled=','const sections');
 const init=g.match(/previewEnabled\s*=\s*read\("album-preview"\)\s*!==\s*"0";/)?.[0]||'';
 const show=region(g,'function show(id) {','async function unlock()');
 const preview=region(g,g.includes('function syncPreviewButton(')?'function syncPreviewButton(':'function scheduleAlbumPreview(','$("cal").onclick');
 const h=new Function('$','read','save','document','sections','clearControls','clearTimeout','setTimeout','refresh','unlock','selected','buffer','play','warn','logs','queued','button',
 code+init+'let page="home",token=0,source=null;const dropTrackLoads=()=>{};const ctx={state:"running",currentTime:0};const toggles={music:true};\nfunction silence(){logs.push("silence");clearTimeout(previewTimer);previewTimer=0;if(typeof syncPreviewButton==="function")syncPreviewButton();}\n'+show+preview+'return {show,enabled:()=>previewEnabled,button,logs,queued};')
 ($,()=>pref,(_,v)=>stored=v,{hidden:false},[],()=>{},()=>{queued.length=0},cb=>{queued.push(cb);return 1},()=>{},async()=>{},()=>({seconds:120,pending:false}),bufferFn,()=>logs.push('play'),()=>{},logs,queued,button);return {...h,saved:()=>stored};
}
test('G defaults to preview on and respects saved off through screen transitions',async()=>{
 const h=gHarness(undefined);assert.equal(h.enabled(),true);h.show('select');await Promise.resolve();assert.equal(h.queued.length,1);h.show('stage');assert.equal(h.queued.length,0);assert.equal(h.enabled(),true);
 const off=gHarness('0');assert.equal(off.enabled(),false);off.show('select');await Promise.resolve();assert.equal(off.queued.length,0);
});
test('both initial HTML labels say preview can be turned off',()=>{
 assert.match(beat,/id="beat-preview-toggle" aria-pressed="true">🎧 앨범 미리 듣기 끄기/);
 assert.match(gHtml,/id="listen" aria-pressed="true">■ 미리듣기 끄기/);
});

test('G off switch clears pending preview and persists explicit off across return',async()=>{
 const h=gHarness(undefined);h.show('select');await Promise.resolve();assert.equal(h.queued.length,1);
 await h.button.onclick();assert.equal(h.enabled(),false);assert.equal(h.queued.length,0);assert.equal(h.button['aria-pressed'],'false');
 h.show('home');h.show('select');await Promise.resolve();assert.equal(h.queued.length,0);
 assert.equal(h.saved(),'0');
});
test('G ignores a late buffer after leaving selection for gameplay',async()=>{
 let release;const h=gHarness(undefined,()=>new Promise(r=>release=r));h.show('select');await Promise.resolve();
 const pending=h.queued.shift()();assert.equal(typeof release,'function');
 h.show('stage');release({duration:120});await pending;
 assert.equal(h.logs.includes('play'),false);assert.equal(h.enabled(),true);
});
