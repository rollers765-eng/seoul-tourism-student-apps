'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const scenes = require('../js/bga-scenes.js');
const {create, cutAt, rawTime, motion, shouldDraw} = require('../js/bga.js');
const root = path.join(__dirname,'..');
const read = name => fs.readFileSync(path.join(root,name),'utf8');
const sandbox = vm.createContext({window:{}});
for (const file of fs.readdirSync(path.join(root,'songs')).filter(f=>f.endsWith('.js'))) {
  vm.runInContext(read('songs/'+file),sandbox);
}
vm.runInContext(read('js/charts.js'),sandbox);
const charts = sandbox.window.GEM_CHARTS;
const ids = Object.keys(scenes);

test('BGA covers the eight registered tracks exactly',()=>{
  assert.equal(ids.length,8);
  assert.deepEqual([...ids].sort(),Array.from(charts.SONGS,s=>s.id).sort());
  assert.equal(new Set(Object.values(scenes).map(s=>s.theme)).size,8);
});

function harness(t) {
  let time=0, draws=0, sky;
  const layer = new Proxy({
    createLinearGradient:()=>({addColorStop(_,color){ if (!sky) sky=color; }}),
    createRadialGradient:()=>({addColorStop(){}})
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const ctx={drawImage(){ draws++; }};
  const canvas={style:{},getBoundingClientRect:()=>({width:390,height:844}),getContext:()=>ctx};
  const caption={};
  const oldWindow=global.window, oldDocument=global.document;
  global.window={innerWidth:390,devicePixelRatio:1};
  global.document={createElement:()=>({getContext:()=>layer})};
  t.after(()=>{ global.window=oldWindow; global.document=oldDocument; });
  const e=create(canvas,caption,scenes);
  const configure=(bgaOn,reduced=false)=>e.configure({bgaOn,lyricsOn:true,bgBrightness:.85},reduced);
  configure(true);
  return {e,canvas,caption,configure,draws:()=>draws,sky:()=>sky,
    start(id,at=0){ sky=null; time=at; e.start({id},()=>time); },
    tick(at){ time=at; return e.tick(); }};
}

for (const id of ids) {
  const scene=scenes[id], song=charts.getSong(id);
  test(id+' catalog, boundaries, signed offsets and static poses',()=>{
    for (const field of ['durationSec','bpm','hue']) assert.equal(scene[field],song[field]);
    assert.equal(scene.timeline,'provisional');
    assert.equal(scene.lyricsVerified,false);
    assert.deepEqual(scene.lyrics,[]);
    assert.equal(new Set(scene.cuts.map(c=>c.id)).size,scene.cuts.length);
    let boundary=0;
    for (const cut of scene.cuts) {
      assert.equal(cut.start,boundary);
      assert.ok(cut.end-cut.start>=2);
      assert.equal(cut.sky.length,2);
      for (const color of [...cut.sky,cut.middle]) assert.match(color,/^#[0-9a-f]{6}$/i);
      assert.equal(cutAt(scene,cut.start),cut);
      assert.equal(cutAt(scene,cut.end-.001),cut);
      assert.deepEqual(motion(scene,cut,cut.start,true),motion(scene,cut,cut.end-.01,true));
      for (const offset of [-145,0,85+120]) {
        const adjusted=cut.start-((song.offsetMs||0)+offset)/1000;
        assert.ok(Math.abs(rawTime(adjusted,song,offset)-cut.start)<1e-9);
      }
      boundary=cut.end;
    }
    assert.equal(boundary,scene.durationSec);
    assert.equal(cutAt(scene,boundary),undefined);
  });

  test(id+' renders all cuts, hides lyrics and respects pause, off and reduced motion',t=>{
    const {e,draws,start,tick,canvas,caption,configure}=harness(t);
    start(id);
    for (const cut of scene.cuts) {
      const before=draws();
      assert.ok(tick(cut.start+1.3));
      assert.equal(draws(),before+1);
      assert.equal(e.state().cut,cut.id);
      assert.ok(caption.hidden);
      assert.equal(caption.textContent,'');
    }
    configure(false);
    assert.equal(tick(0),false);
    assert.ok(canvas.hidden);
    const off=draws();
    configure(true);
    assert.equal(draws(),off+1);
    assert.ok(!canvas.hidden);
    e.pause();
    tick(1);
    assert.equal(e.state().time,0);
    assert.equal(draws(),off+1);
    e.resume();
    tick(.001);
    assert.equal(draws(),off+2);
    configure(true,true);
    const before=draws();
    start(id);
    for (const [i,cut] of scene.cuts.entries()) {
      assert.ok(tick(cut.start));
      assert.ok(tick(cut.end-.01));
      assert.equal(e.state().cut,cut.id);
      assert.equal(draws(),before+i+1);
    }
  });
}

test('switching songs draws only the new sky and clears previous state',t=>{
  const {e,start,draws,sky}=harness(t);
  for (const [i,id] of ids.entries()) {
    const cut=scenes[id].cuts[i%2];
    start(id,cut.start+1.5);
    assert.equal(draws(),i+1);
    assert.equal(sky(),cut.sky[0]);
    assert.equal(e.state().cut,cut.id);
  }
  e.stop();
  assert.equal(e.state().active,false);
  assert.equal(e.state().cut,null);
});

test('30 fps gate, slow frame fallback and new start',t=>{
  const cut=scenes['smokefree-a'].cuts[0];
  assert.equal(shouldDraw(false,cut,cut,false,1/60),false);
  assert.equal(shouldDraw(false,cut,cut,false,1/30),true);
  const {e,start,tick,draws}=harness(t);
  start('smokefree-a');
  assert.equal(e.state().fpsCap,30);
  for (let i=1;i<=50;i++) tick(i*.08);
  assert.equal(e.state().fpsCap,14);
  const before=draws();
  tick(4.05);
  assert.equal(draws(),before);
  tick(4.08);
  assert.equal(draws(),before+1);
  start('smokefree-a');
  assert.equal(e.state().fpsCap,30);
  assert.equal(e.state().lowPower,false);
});

test('BGA stays below notes, HUD and pads and ignores input',()=>{
  const css=read('bga.css');
  assert.match(css,/#bga-canvas, #bga-lyrics\s*\{[^}]*pointer-events:none/);
  assert.match(css,/#bga-canvas\s*\{[^}]*z-index:0;/);
  const group=css.match(/\.screen-play > :is\(([^)]+)\)\s*\{[^}]*z-index:1;/);
  assert.ok(group);
  for (const target of ['.touch-pad','.play-hud','.play-stage']) {
    assert.ok(group[1].split(',').map(s=>s.trim()).includes(target));
  }
});
