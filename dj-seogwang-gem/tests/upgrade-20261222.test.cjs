/* 13번 DJ서광비트Gem 2026-12-22 업그레이드 테스트
 * 가짜 DOM·WebAudio로 js/charts.js + js/game.js 전체를 node에서 불러와 검사합니다. */
const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const JS=path.join(__dirname,'../js');
const src=n=>fs.readFileSync(path.join(JS,n+'.js'),'utf8');
const KEY='dj_seogwang_gem_v1';

function makeEl(id){
  const el={id,hidden:false,textContent:'',innerHTML:'',value:'',checked:false,disabled:false,style:{setProperty(){}},dataset:{},
    _cls:new Set(),attrs:{},children:[],listeners:{},
    classList:{add(...c){c.forEach(x=>el._cls.add(x))},remove(...c){c.forEach(x=>el._cls.delete(x))},toggle(c,on){if(on===undefined)on=!el._cls.has(c);on?el._cls.add(c):el._cls.delete(c);return on},contains(c){return el._cls.has(c)}},
    get className(){return [...el._cls].join(' ')},set className(v){el._cls=new Set(String(v).split(/\s+/).filter(Boolean))},
    setAttribute(k,v){el.attrs[k]=String(v)},getAttribute(k){return el.attrs[k]??null},
    addEventListener(t,f){(el.listeners[t]=el.listeners[t]||[]).push(f)},
    appendChild(c){el.children.push(c);return c},removeChild(){},
    getBoundingClientRect(){return {left:0,top:0,width:360,height:480}},
    getContext(){el.calls=[];return new Proxy({},{get:(t,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):k==='rotate'?(r=>el.calls.push(['rotate',r])):(typeof k==='string'?(t[k]??(()=>{})):undefined),set:(t,k,v)=>{t[k]=v;return true}})},
    querySelectorAll(){return []},querySelector(){return null},setPointerCapture(){},offsetWidth:1,tagName:'DIV',click(){}};
  return el;
}
/* opts: storage(초기 localStorage), debug(true면 GEM_DEBUG), failKeys(setItem 실패시킬 키 정규식), search(location.search) */
function load(opts={}){
  const els={};const $=s=>{if(!els[s])els[s]=makeEl(s);return els[s]};
  const storage=new Map(Object.entries(opts.storage||{}));
  let clock=0;const transports=[],rafs=[];
  const win={};
  const document={readyState:'complete',hidden:false,body:Object.assign(makeEl('body'),{dataset:{}}),activeElement:null,
    querySelector:s=>s==='.kl'?$('kl'):$(s),
    querySelectorAll:s=>{if(s==='.mode-tab')return ['4B','5B','6B'].map(m=>{const e=$('mode-'+m);e.attrs['data-mode']=m;return e});if(s==='.diff-tab')return ['NORMAL','HARD','MAXIMUM'].map(d=>{const e=$('diff-'+d);e.attrs['data-diff']=d;return e});return []},
    createElement:t=>Object.assign(makeEl('new-'+t),{tagName:t.toUpperCase()}),addEventListener(){}};
  const localStorage={getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>{if(opts.failKeys&&opts.failKeys.test(k))throw new Error('quota');storage.set(k,String(v))},removeItem:k=>storage.delete(k)};
  const ctx={window:win,document,navigator:{},localStorage,
    performance:{now:()=>clock*1000},requestAnimationFrame:f=>{rafs.push(f);return rafs.length},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
    Promise,JSON,Math,Number,String,Object,Array,Date,isFinite,isNaN,parseInt,console,Blob:function(){},URL:{createObjectURL:()=>'',revokeObjectURL(){}},FileReader:function(){}};
  Object.assign(win,{document,localStorage,addEventListener(){},innerWidth:360,innerHeight:640,devicePixelRatio:2,matchMedia:opts.matchMedia});
  if(opts.debug)win.GEM_DEBUG=true;
  if(opts.search)win.location={search:opts.search};
  vm.createContext(ctx);
  vm.runInContext(src('charts'),ctx);
  /* 수록곡에서는 뺀 합성 데모곡을 시험에만 끼워 넣는다(짧고 늘 같은 채보) */
  vm.runInContext(fs.readFileSync(path.join(__dirname,'fixtures/demo-songs.js'),'utf8'),ctx);
  win.GEM_AUDIO={ensure(){return{}},resume:()=>Promise.resolve(true),playSfx(){},setVolumes(){},setFlags(){},getContext:()=>({state:'running'}),
    createTransport(song,o){const t={off:(o.offsetMs||0)/1000,t0:0,play(){t.t0=clock;return Promise.resolve(true)},pause(){return Promise.resolve(true)},resume(){return Promise.resolve(true)},stop(){},time(){return clock-t.t0-t.off},duration(){return song.durationSec},o};transports.push(t);return t},
    decodeFile(){},analyzeOnsets(){return[]}};
  if(opts.sync) { vm.runInContext(src('sync-calibration'),ctx); $('#sync-cal-modal').hidden=true; }
  vm.runInContext(src('game'),ctx);
  const app=win.GEM_APP;
  const flush=async()=>{for(let i=0;i<6;i++)await Promise.resolve()};
  return {app,win,$,storage,ctx,flush,transports,rafs,setClock:v=>{clock=v},
    get play(){return app._internal&&app._internal.play},
    /* 기어 터치(손가락 1개) */
    touch(lane,id=1){const p=this.play,gs=$('#gear-stage');const x=(lane+.5)*360/p.laneCount;gs.listeners.pointerdown.forEach(f=>f({pointerId:id,clientX:x,preventDefault(){}}));},
    untouch(id=1){$('#gear-stage').listeners.pointerup.forEach(f=>f({pointerId:id}));},
    /* 곡이 끝까지 재생된 것처럼 마감(디버그 훅 아님) */
    end(){this.transports[this.transports.length-1].o.onended();}};
}
function fnSrc(name){const s=src('game');const i=s.indexOf('  function '+name+'(');a.ok(i>=0,name);const end=s.indexOf('\n  }',i);return s.slice(i,end+4);}

module.exports={load,fnSrc};

/* ---------- 1. 저장 보호 ---------- */
test('1: corrupted save is backed up before any write and the raw string survives init', ()=>{
  const raw='{"settings":{"speed":5},"best":{"gem-signal|4B|NORMAL":{"score":990000,"rate":99,"rank":"S","playCount":12}}';
  const h=load({storage:{[KEY]:raw}});
  const backups=[...h.storage.keys()].filter(k=>k.startsWith(KEY+'_backup_'));
  a.equal(backups.length,1,'one backup key');
  a.match(backups[0],/^dj_seogwang_gem_v1_backup_\d+$/);
  a.equal(h.storage.get(backups[0]),raw,'backup holds the exact raw string');
});
test('1: if the backup write fails, saving is disabled for the session and the raw data is untouched', ()=>{
  const raw='{"best":{"x|4B|NORMAL":{"rate":91';
  const h=load({storage:{[KEY]:raw},failKeys:/_backup_/});
  a.equal(h.storage.get(KEY),raw);
  h.app.showScreen('lobby');
  a.equal(h.storage.get(KEY),raw,'still untouched after UI use');
  a.ok(/저장/.test(h.$('#toast').textContent),'a short notice is shown');
});
test('1: unknown top-level fields and unknown settings survive init and later saves', ()=>{
  const data={settings:{speed:5,futureSetting:'x'},best:{},v:1,history:[1,2,3],customSongs:[{id:'x'}]};
  const h=load({storage:{[KEY]:JSON.stringify(data)}});
  const out=JSON.parse(h.storage.get(KEY));
  a.deepEqual(out.history,[1,2,3]);a.deepEqual(out.customSongs,[{id:'x'}]);
  a.equal(out.settings.futureSetting,'x');a.equal(out.settings.speed,5);
});
test('1: malformed best entries are shown as no record, never undefined or NaN', ()=>{
  const h=load({storage:{[KEY]:JSON.stringify({best:{'gem-signal|4B|NORMAL':{score:5},'gem-signal|4B|NORMAL|pair1':{rank:'S',rate:'abc'}}})}});
  h.app.showScreen('lobby');
  const texts=[h.$('#detail-best-rank').textContent,h.$('#detail-best-rate').textContent,h.$('#detail-best-score').textContent,h.$('#song-list').children.map(c=>c.innerHTML).join('')].join('|');
  a.doesNotMatch(texts,/undefined|NaN/);
  a.equal(h.$('#detail-best-rate').textContent,'기록 없음');
});

/* ---------- 2. 이전 채보(pair1 이전) 기록 ---------- */
const OLD={score:985000,rate:98.5,rank:'S',maxCombo:500,breaks:0,fc:true,pp:false,maxFever:5,playCount:37};
async function playTo(h,rate,song='gem-signal',mode='4B',diff='NORMAL'){
  h.app.startPlay(song,mode,diff);await h.flush();
  const p=h.play;a.equal(p.playing,true);
  p.sum=rate*p.totalJudge;p.judged=p.totalJudge;p.rate=rate;
  h.end();
}
test('2: old-key S 98.5% stays the best after a 60% play on the new key; plays shown as 38; old entry untouched', async ()=>{
  const h=load({debug:true,storage:{[KEY]:JSON.stringify({settings:{},best:{'gem-signal|4B|NORMAL':OLD},v:1})}});
  await playTo(h,60);
  a.equal(h.$('#result-newbest').hidden,true,'no NEW BEST');
  a.doesNotMatch(h.$('#result-next').textContent,/첫 기록|경신/);
  const saved=JSON.parse(h.storage.get(KEY)).best;
  a.deepEqual(saved['gem-signal|4B|NORMAL'],OLD,'old key never modified');
  a.equal(saved['gem-signal|4B|NORMAL|pair1'].rate,60,'write goes to the new key');
  a.equal(saved['gem-signal|4B|NORMAL|pair1'].playCount,1);
  h.app.showScreen('lobby');
  a.match(h.$('#detail-best-rate').textContent,/^98\.50%/);
  a.equal(h.$('#detail-best-rank').textContent,'S');
  a.match(h.$('#detail-best-plays').textContent,/38/);
  a.equal(h.$('#detail-best-prev').hidden,false,'이전 채보 label shown');
});
test('2: beating the old-key record is NEW BEST and the label disappears', async ()=>{
  const h=load({debug:true,storage:{[KEY]:JSON.stringify({best:{'gem-signal|4B|NORMAL':OLD}})}});
  await playTo(h,99);
  a.equal(h.$('#result-newbest').hidden,false);
  h.app.showScreen('lobby');
  a.match(h.$('#detail-best-rate').textContent,/^99\.00%/);
  a.equal(h.$('#detail-best-prev').hidden,true);
  a.match(h.$('#detail-best-plays').textContent,/38/);
  a.deepEqual(JSON.parse(h.storage.get(KEY)).best['gem-signal|4B|NORMAL'],OLD);
});

/* ---------- 3. 터치로 칠 수 있는 SIDE ---------- */
async function startAtSide(opts={}){
  const h=load(Object.assign({debug:true},opts));h.app.startPlay('gem-signal','4B','NORMAL');await h.flush();
  const sn=h.play.sides[0];a.equal(sn.side,'L');return {h,sn};
}
test('3: one thumb touch on lane 0 at the SIDE head gives MAX 100% for the SIDE head (easySide default on)', async ()=>{
  const {h,sn}=await startAtSide();
  a.equal(h.app._internal.getSettings().easySide,true,'default on when missing');
  h.setClock(sn.t);h.touch(0);
  a.equal(sn.state,'holding');a.equal(sn.headVal,100);
  a.equal(h.play.judged,1,'only the SIDE head was judged (no lane judgment from that press)');
  a.equal(h.app.getState().lastJudgment,'MAX 100%');
  h.setClock(sn.end);h.untouch();
  a.equal(sn.state,'done');a.equal(h.play.counts['100'],2,'release keeps the head value');
});
test('3: a touch on the right half does not take a LEFT SIDE; easySide off needs two fingers', async ()=>{
  let {h,sn}=await startAtSide();
  h.setClock(sn.t);h.touch(3);a.equal(sn.state,'pending');
  ({h,sn}=await startAtSide({storage:{[KEY]:JSON.stringify({settings:{easySide:false}})}}));
  a.equal(h.app._internal.getSettings().easySide,false,'stored setting respected');
  h.setClock(sn.t);h.touch(0,1);a.equal(sn.state,'pending');
  h.touch(1,2);a.equal(sn.state,'holding','two-finger pair still works');
});
test('3: keyboard pair counts regardless of order or gap, as long as both are down inside the head window', async ()=>{
  const {h,sn}=await startAtSide();
  h.setClock(sn.t-1.0);h.app.debug.keyDown(1);   // F를 1초 전부터 누르고 있음
  a.equal(sn.state,'pending');
  h.setClock(sn.t+0.02);h.app.debug.keyDown(0);  // D를 판정창 안에서 누름
  a.equal(sn.state,'holding');a.equal(sn.headVal,100);
  h.setClock(sn.end);h.app.debug.keyUp(1);
  a.equal(sn.state,'holding','releasing one key while the other is held keeps the SIDE');
  h.app.debug.keyUp(0);a.equal(sn.state,'done');
});
test('3: easySide toggle is persisted in settings', async ()=>{
  const h=load();
  const box=h.$('#set-easyside');box.checked=false;box.listeners.change.forEach(f=>f());
  a.equal(JSON.parse(h.storage.get(KEY)).settings.easySide,false);
});

/* ---------- 4. 판정 기준점 통일(노트 세로 중심) ---------- */
test('4: tap, hold head and SIDE head all put their visual centre on the judge line at the note time', ()=>{
  const c={};vm.createContext(c);vm.runInContext(fnSrc('noteHeadRect')+'\n'+fnSrc('tapHighlightY')+'\n'+fnSrc('noteRefY'),c);
  for(const laneW of [60,90,105]) for(const kind of ['tap','hold','side']){
    const judgeY=400, pps=380, t=12.5, now=12.5;
    const y=c.noteRefY(t,now,judgeY,pps);a.equal(y,judgeY);
    const r=c.noteHeadRect(kind,y,laneW);
    a.ok(Math.abs(r.y+r.h/2-judgeY)<1e-9,kind+' centre on judge line');
  }
  const r=c.noteHeadRect('tap',400,90);
  const hl=c.tapHighlightY(400,r.h);
  a.equal(hl,400-r.h/2+2);a.ok(hl>=r.y&&hl<r.y+r.h,'highlight sits inside the note');
  const g=fnSrc('renderGear');
  for(const kind of ['tap','hold','side'])a.match(g,new RegExp("noteHeadRect\\('"+kind+"'"),'renderGear draws '+kind+' with the shared rect');
});

/* ---------- 5. 데모 채보 마지막 3노트 동시타 제거 ---------- */
test('5: demo charts: NORMAL never needs more than 2 notes at once, HARD/MAXIMUM at most 2 per hand', ()=>{
  const c={window:{}};vm.runInNewContext(src('charts'),c);vm.runInNewContext(fs.readFileSync(path.join(__dirname,'fixtures/demo-songs.js'),'utf8'),c);const C=c.window.GEM_CHARTS;
  let charts=0;
  for(const s of C.SONGS)for(const ch of s.charts){
    charts++;
    const n=C.LANE_COUNT[ch.mode],half=Math.floor(n/2),byT={};
    ch.notes.filter(x=>!x.side).forEach(x=>(byT[x.t]=byT[x.t]||[]).push(x.lane));
    for(const t in byT){
      const ls=byT[t],L=ls.filter(l=>l<half).length,R=ls.filter(l=>l>=n-half).length;
      const where=s.id+' '+ch.mode+' '+ch.difficulty+' t='+t+' lanes='+ls;
      if(ch.difficulty==='NORMAL')a.ok(ls.length<=2,where);
      else {a.ok(L<=2&&R<=2&&ls.length<=4,where);}
    }
    const lastT=Math.max(...ch.notes.filter(x=>!x.side).map(x=>x.t));
    a.ok(byT[lastT].length>=1&&byT[lastT].length<=2,'ending accent kept with ≤2 notes: '+s.id+' '+ch.mode+' '+ch.difficulty);
  }
  a.equal(charts,9);
});

/* ---------- 6. 롱노트·SIDE FAST/SLOW 이중 집계 ---------- */
test('6: a late hold head counts one SLOW, the release does not add the head offset again', async ()=>{
  const h=load({debug:true});h.app.startPlay('gem-signal','4B','NORMAL');await h.flush();
  const hold=h.play.lanes.flat().find(x=>x.type==='hold');
  h.setClock(hold.t+0.07);h.app.debug.keyDown(hold.lane);
  a.equal(h.play.slow,1);a.equal(hold.headVal,70);
  h.setClock(hold.end);h.app.debug.keyUp(hold.lane);
  a.equal(hold.state,'done');a.equal(h.play.slow,1,'still one SLOW');a.equal(h.play.counts['70'],2);
});
test('6: a late SIDE head counts one SLOW in total', async ()=>{
  const {h,sn}=await startAtSide();
  h.setClock(sn.t+0.07);h.touch(0);a.equal(h.play.slow,1);
  h.setClock(sn.end);h.untouch();a.equal(sn.state,'done');a.equal(h.play.slow,1);
});

/* ---------- 7. 디버그 훅 ---------- */
test('7: debug hooks and internals exist only with ?debug=1 or window.GEM_DEBUG', ()=>{
  let h=load();a.equal(h.app.debug,undefined);a.equal(h.app._internal,undefined);
  a.equal(typeof h.app.getState,'function');a.equal(typeof h.app.startPlay,'function');
  h=load({search:'?x=2&debug=1'});a.equal(typeof h.app.debug.complete,'function');
  h=load({search:'?debug=10'});a.equal(h.app.debug,undefined);
  h=load({debug:true});a.equal(typeof h.app.debug.autoPlay,'function');
});
test('7: a debug-completed play is never saved as a record', async ()=>{
  const h=load({debug:true,storage:{[KEY]:JSON.stringify({best:{'gem-signal|4B|NORMAL':OLD},keep:1})}});
  const before=h.storage.get(KEY);
  h.app.startPlay('neon-cathedral','6B','MAXIMUM');await h.flush();h.setClock(3);
  h.app.debug.complete(100);
  a.equal(h.app.getState().screen,'result');
  a.equal(h.$('#result-newbest').hidden,true);
  a.match(h.$('#result-next').textContent,/기록하지 않/);
  const best=JSON.parse(h.storage.get(KEY)).best;
  a.equal(Object.keys(best).some(k=>k.startsWith('neon-cathedral')),false,'no record written');
  a.deepEqual(best['gem-signal|4B|NORMAL'],OLD);
  // 디버그 훅을 쓰지 않은 다음 판은 정상 저장
  await playTo(h,95,'neon-cathedral','6B','MAXIMUM');
  a.equal(JSON.parse(h.storage.get(KEY)).best['neon-cathedral|6B|MAXIMUM|pair1'].rate,95);
});

/* ---------- 8. HUD 누적 점수 ---------- */
test('8: running HUD score climbs from 0 and ends exactly at the final SCORE, with thousands separators', ()=>{
  const c={};vm.createContext(c);vm.runInContext(fnSrc('runningScore')+'\n'+fnSrc('fmtScore'),c);
  a.equal(c.runningScore(0,40),0);
  a.equal(c.runningScore(100,40),25000,'one MAX 100% of 40 notes');
  for(const [sum,total] of [[4000,40],[3333,37],[12345,180],[1,3],[99999,1001]]){
    const rate=Math.max(0,Math.min(100,sum/total));
    a.equal(c.runningScore(sum,total),Math.round(rate*10000),'same as final SCORE');
  }
  let prev=0,sum=0;for(let i=0;i<50;i++){sum+=[100,90,1,0][i%4];const v=c.runningScore(sum,50);a.ok(v>=prev);prev=v;}
  a.equal(c.fmtScore(1000000),'1,000,000');a.equal(c.fmtScore(985000),'985,000');a.equal(c.fmtScore(0),'0');a.equal(c.fmtScore(999.6),'1,000');
  a.match(fnSrc('updatePlay'),/runningScore\(play\.sum, play\.totalJudge\)/);
});

/* ---------- 9. 레이아웃·안내 문구 (브라우저 없이 CSS 규칙으로 확인) ---------- */
const ROOT=path.join(__dirname,'..');
const css=()=>fs.readFileSync(path.join(ROOT,'style.css'),'utf8');
function rule(text,sel){const re=new RegExp('(?:^|[}\\s])'+sel.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\{([^}]*)\\}','g');const out=[];let m;while((m=re.exec(text)))out.push(m[1]);return out.join(';');}
function block(text,media){const i=text.indexOf(media);a.ok(i>=0,media);let d=0,j=text.indexOf('{',i);const st=j;for(;j<text.length;j++){if(text[j]==='{')d++;else if(text[j]==='}'){d--;if(!d)break;}}return text.slice(st+1,j);}
const px=(decl,prop)=>{const m=new RegExp('(?:^|;|\\s)'+prop+':\\s*(\\d+)px').exec(decl);return m?Number(m[1]):null;};
test('9: touch pad width follows the gear width so pads line up with lanes', ()=>{
  const s=css();
  a.match(rule(s,'.gear-wrap'),/width:var\(--gear-w/);
  const pad=rule(s,'.touch-pad');a.match(pad,/width:var\(--gear-w/);a.match(pad,/margin-inline:auto/);
  a.match(rule(s,'.screen-play'),/--gear-w:min\(94vw,420px\)/);
  a.match(block(s,'@media (max-height:500px)'),/--gear-w:min\(88vw,340px\)/);
  a.match(block(s,'@media (min-width:900px) and (min-height:520px)'),/--gear-w:420px/);
  // 768px 세로 태블릿 6B: 기어 420px가 가운데 → 패드 0번과 레인 0번이 같은 x 범위
  const vw=768,gear=Math.min(.94*vw,420),left=(vw-gear)/2;a.ok(Math.abs(left-174)<1);
});
test('9: PLAY stays visible on 360x640 and touch targets meet 44px (40px landscape)', ()=>{
  const s=css();
  const cta=rule(s,'.detail-cta');a.match(cta,/position:sticky/);a.match(cta,/bottom:0/);
  a.ok(px(rule(s,'input[type=range]'),'height')>=44,'slider hit area 44px');
  a.ok(px(rule(s,'.mode-tab,.diff-tab'),'min-height')>=44);
  const land=block(s,'@media (max-height:500px)');
  a.ok(px(rule(land,'.mode-tab,.diff-tab'),'min-height')>=40);
  a.ok(px(rule(land,'input[type=range]'),'height')>=40);
});
test('9: README controls match the code and cache markers are bumped', ()=>{
  const md=fs.readFileSync(path.join(ROOT,'README.md'),'utf8');
  a.doesNotMatch(md,/Shift/);a.doesNotMatch(md,/노출되지 않습니다/);a.match(md,/학생용 정식 출시/);
  a.doesNotMatch(md,/debug\.\{keyDown/);a.match(md,/debug=1/);
  const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  a.match(html,/<meta name="robots" content="noindex, nofollow">/);
  for(const f of ['style.css','js/charts.js','js/game.js','album-select.css','js/album-select.js'])a.ok(html.includes(f+'?v='),f);
  for(const f of ['js/audio.js','js/keysound.js','js/lyrics-data.js','js/lyrics.js','js/showtime.js','showtime.css'])a.ok(html.includes(f+'?v='),f);
});

/* ---------- 10. 결과 화면 판정 보정 도우미 ---------- */
test('10: offset advice only when |avg| >= 15ms and >= 20 hits; delta rounded to 5ms and clamped', ()=>{
  const c={};vm.createContext(c);vm.runInContext(fnSrc('offsetAdvice'),c);
  let r=c.offsetAdvice(0.038*30,30,0);a.equal(r.avgMs,38);a.equal(r.show,true);a.equal(r.delta,40);a.equal(r.next,40);
  r=c.offsetAdvice(0.038*19,19,0);a.equal(r.show,false,'too few hits');
  r=c.offsetAdvice(0.012*40,40,0);a.equal(r.show,false,'small average');
  r=c.offsetAdvice(-0.022*25,25,100);a.equal(r.avgMs,-22);a.equal(r.delta,-20);a.equal(r.next,80);
  r=c.offsetAdvice(0.09*25,25,380);a.equal(r.next,400,'clamped to slider max');
  r=c.offsetAdvice(0,0,0);a.equal(r.show,false);
});
test('10: result shows the average offset and the button applies it to the offset setting', async ()=>{
  const h=load({debug:true});h.app.startPlay('gem-signal','4B','NORMAL');await h.flush();
  const p=h.play;p.sum=90*p.totalJudge;p.judged=p.totalJudge;p.offSum=0.05*24;p.offN=24;h.end();
  a.equal(h.$('#result-offset').hidden,false);
  a.match(h.$('#result-offset-text').textContent,/\+50ms/);a.match(h.$('#result-offset-text').textContent,/SLOW|늦/);
  const btn=h.$('#btn-apply-offset');a.equal(btn.hidden,false);a.match(btn.textContent,/오프셋 \+50ms 적용/);
  btn.listeners.click.forEach(f=>f());
  a.equal(h.app._internal.getSettings().offsetMs,50);a.equal(JSON.parse(h.storage.get(KEY)).settings.offsetMs,50);a.equal(btn.hidden,true);
});
test('10: hits feed the offset average (taps and heads only, not releases or misses)', async ()=>{
  const h=load({debug:true});h.app.startPlay('gem-signal','4B','NORMAL');await h.flush();
  const hold=h.play.lanes.flat().find(x=>x.type==='hold');
  h.setClock(hold.t+0.03);h.app.debug.keyDown(hold.lane);h.setClock(hold.end);h.app.debug.keyUp(hold.lane);
  a.equal(h.play.offN,1);a.ok(Math.abs(h.play.offSum-0.03)<1e-9);
});

/* ---------- 11. 움직임 줄이기 ---------- */
function runBg(h,ts){const f=h.rafs.filter(x=>x.name==='bgLoop').pop();a.ok(f,'bgLoop scheduled');h.$('#bg-canvas').calls.length=0;f(ts);return h.$('#bg-canvas').calls.filter(c=>c[0]==='rotate').map(c=>c[1]);}
test('11: prefers-reduced-motion stops background rotation and particles; normal motion still animates', ()=>{
  const mm=q=>({matches:/reduce/.test(q),addEventListener(){},addListener(){}});
  let h=load({debug:true,matchMedia:mm});
  a.equal(h.app._internal.motionReduced(),true);
  const ys=()=>h.app._internal.bgParticles.map(p=>p.y+','+p.rot).join('|');
  runBg(h,1000);const before=ys();const rot1=runBg(h,2000);const rot2=runBg(h,3500);
  a.equal(ys(),before,'particles frozen');a.deepEqual(rot1,rot2,'no rotation over time');
  a.equal(h.ctx.document.body.classList.contains('reduce-motion'),true);
  h=load({debug:true});a.equal(h.app._internal.motionReduced(),false);
  runBg(h,1000);const b2=ys();const r1=runBg(h,2000);runBg(h,2016);a.notEqual(ys(),b2,'particles move');
  a.notDeepEqual(runBg(h,3500),r1,'background rotates');
});
test('11: the in-game "움직임 줄이기" setting also reduces motion and is persisted', ()=>{
  const h=load({debug:true});
  const box=h.$('#set-reducemotion');box.checked=true;box.listeners.change.forEach(f=>f());
  a.equal(h.app._internal.motionReduced(),true);
  a.equal(JSON.parse(h.storage.get(KEY)).settings.reduceMotion,true);
  a.equal(h.ctx.document.body.classList.contains('reduce-motion'),true);
});

/* ---------- 1(추가). 다른 탭·새 버전이 그 사이 쓴 기록도 지우지 않음 ---------- */
test('1: a save keeps records and fields written by another tab after this page loaded', ()=>{
  const h=load({storage:{[KEY]:JSON.stringify({settings:{},best:{'a|4B|NORMAL':{rate:90,score:900000,rank:'A',playCount:2}},v:1})}});
  const other=JSON.parse(h.storage.get(KEY));other.best['b|5B|HARD']={rate:80,score:800000,rank:'B',playCount:1};other.later={x:1};
  h.storage.set(KEY,JSON.stringify(other));
  const box=h.$('#set-haptic');box.checked=true;box.listeners.change.forEach(f=>f());
  const out=JSON.parse(h.storage.get(KEY));
  a.equal(out.settings.haptic,true);a.deepEqual(out.later,{x:1});
  a.equal(out.best['b|5B|HARD'].rate,80);a.equal(out.best['a|4B|NORMAL'].rate,90);
});
test('1: if the stored value became unreadable after load, it is backed up before being overwritten', ()=>{
  const h=load({storage:{[KEY]:JSON.stringify({settings:{},best:{}})}});
  h.storage.set(KEY,'{broken');
  const box=h.$('#set-haptic');box.checked=true;box.listeners.change.forEach(f=>f());
  a.ok([...h.storage.entries()].some(([k,v])=>k.startsWith(KEY+'_backup_')&&v==='{broken'));
});

test('temporary headphone preset and manual adjustment do not overwrite baseline, clearing and reload recover it', async()=>{
  const h=load({sync:true,debug:true,storage:{[KEY]:JSON.stringify({settings:{offsetMs:35},best:{}})}});
  const click=sel=>h.$(sel).listeners.click.forEach(fn=>fn({target:h.$(sel)}));
  click('#btn-preset-bt');
  a.equal(h.app.getState().settings.offsetMs,150);
  a.equal(JSON.parse(h.storage.get(KEY)).settings.offsetMs,35);
  h.$('#quick-offset').value='175';h.$('#quick-offset').listeners.input.forEach(fn=>fn());
  a.equal(h.app.getState().settings.offsetMs,175);
  a.equal(JSON.parse(h.storage.get(KEY)).settings.offsetMs,35);
  h.app.startPlay('gem-signal','4B','NORMAL');await h.flush();
  a.equal(h.transports[h.transports.length-1].off,.175);
  h.app.backToLobby();
  click('#btn-sync-clear');a.equal(h.app.getState().settings.offsetMs,35);
  const reopened=load({sync:true,storage:{[KEY]:h.storage.get(KEY)}});
  a.equal(reopened.app.getState().settings.offsetMs,35);
});

test('student feedback: any recorded chart replaces first challenge on the song card', async ()=>{
  const records={'gem-signal|5B|NORMAL|pair1':{score:841981,rate:84.20,rank:'B',playCount:1}};
  const h=load({storage:{[KEY]:JSON.stringify({best:records})}});
  h.app.showScreen('lobby');
  const cards=h.$('#song-list').children;
  const played=cards.find(c=>c.attrs['data-song-id']==='gem-signal');
  const unplayed=cards.find(c=>c.attrs['data-song-id']==='prism-rush');
  a.ok(played && unplayed);
  a.doesNotMatch(played.innerHTML,/첫 도전|기록을 남겨/);
  a.match(played.innerHTML,/84\.20%/);
  a.match(played.innerHTML,/곡 최고 기록 · 5B NORMAL/);
  a.match(unplayed.innerHTML,/첫 도전/);
  a.equal(h.$('#detail-best-rate').textContent,'기록 없음','currently selected 4B NORMAL is separate');
  a.deepEqual(JSON.parse(h.storage.get(KEY)).best,records,'display must not change stored data');
});

test('student feedback: old and current charts compete for song-wide best, not only first chart', ()=>{
  const records={'gem-signal|4B|NORMAL|pair1':{score:720000,rate:72,rank:'C',playCount:1},'gem-signal|4B|HARD':{score:912000,rate:91.2,rank:'A',playCount:2}};
  const h=load({storage:{[KEY]:JSON.stringify({best:records})}});
  h.app.showScreen('lobby');
  const played=h.$('#song-list').children.find(c=>c.attrs['data-song-id']==='gem-signal');
  a.match(played.innerHTML,/91\.20%/);a.match(played.innerHTML,/이전 채보/);
  a.equal(h.$('#detail-best-rate').textContent,'72.00%');
  a.deepEqual(JSON.parse(h.storage.get(KEY)).best,records);
});
test('student feedback: note heads are 25% taller with the timing center unchanged',()=>{
  const c={};vm.createContext(c);vm.runInContext(fnSrc('noteHeadRect'),c);
  for(const laneW of [38,60,90,105])for(const kind of ['tap','hold']){
    const r=c.noteHeadRect(kind,400,laneW);
    a.ok(Math.abs(r.h-Math.min(20,laneW*.46)*1.25)<1e-9);
    a.equal(r.y+r.h/2,400);
  }
  a.equal(c.noteHeadRect('side',400,90).h,8);
});

test('gear rails: beat phase, varied patterns, fever intensity and reduced-motion stability',()=>{
  const c={RAIL_ACCENTS:{}};vm.createContext(c);
  vm.runInContext(fnSrc('railFrame'),c);
  const song={id:'demo',bpm:120};
  const at=t=>c.railFrame(song,t,1,0,false);
  a.ok(at(0).pulse>at(.24).pulse);
  a.ok(at(.5).pulse>at(.74).pulse);
  a.equal(new Set([0,8,16,24].map(t=>at(t).pattern)).size,4);
  a.notEqual(at(0).leftHue,at(8).leftHue);
  a.ok(c.railFrame(song,0,5,400,false).intensity>at(0).intensity);
  a.ok(c.railFrame(song,0,5,400,false).intensity<=1);
  a.deepEqual(c.railFrame(song,0,1,0,true),c.railFrame(song,32,5,400,true));
});
test('gear rails: measured audio attacks drive the pulse, not wall time or nominal grid',()=>{
  const c={RAIL_ACCENTS:{test:[.13,.77,1.44]}};vm.createContext(c);
  vm.runInContext(fnSrc('railFrame'),c);
  const song={id:'test',bpm:120};
  const at=t=>c.railFrame(song,t,1,0,false);
  a.ok(at(.77).pulse>.95);
  a.ok(at(.77).pulse>at(.5).pulse);
  a.ok(at(.77).pulse>at(.97).pulse);
  a.equal(at(0).pulse,0);
});
test('gear rails are rendered at left and right edges before the heads, using audio time',()=>{
  const s=src('game'), r=fnSrc('renderGear');
  a.match(r,/drawGearRails\(w, h, .*now.*reduced\)/);
  a.ok(r.indexOf('drawGearRails(')<r.indexOf('drawBeams('));
  const c={gctx:{save(){},restore(){},createLinearGradient(){return{addColorStop(){}}},fillRect(...x){rects.push(x)}},railFrame:()=>({leftHue:180,rightHue:300,intensity:1,pulse:1,travel:.4,pattern:2}),play:{song:{},feverLevel:2,combo:30},effectiveOffset:()=>0};const rects=[];
  vm.createContext(c);vm.runInContext(fnSrc('drawGearRails'),c);c.drawGearRails(360,480,10,false);
  a.ok(rects.some(x=>x[0]===0));a.ok(rects.some(x=>Math.abs(x[0]+x[2]-360)<1e-6));
  a.ok(rects.every(x=>x[2]<=18),'edge-only, never across lanes');
});
