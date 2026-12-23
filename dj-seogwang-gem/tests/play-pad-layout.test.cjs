const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('gameplay mini metrics render after the keys, outside the gear',()=>{
  const html=read('index.html');
  const play=html.slice(html.indexOf('id="screen-play"'),html.indexOf('id="screen-result"'));
  const stop=play.indexOf('class="gear-mini-bar"');
  assert.ok(stop>play.indexOf('id="touch-pad"'));
  assert.ok(stop>play.indexOf('id="side-R"'));
  for(const id of ['mini-speed','mini-fever','mini-breaks']) assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
});

test('portrait play screen reserves bottom thumb clearance without shrinking key targets',()=>{
  const css=read('style.css');
  assert.match(css,/@media\s*\(orientation:portrait\)\s*and\s*\(max-width:599px\)\s*\{[\s\S]*?\.screen-play\s*\{[^}]*padding-bottom:calc\(var\(--sab\)\s*\+\s*clamp\(18px,4\.5vh,42px\)\)/);
  assert.match(css,/\.touch-pad\s*\{[^}]*min-height:74px/);
  assert.match(css,/\.pad-btn\s*\{[^}]*min-height:56px/);
  assert.match(read('bga.css'),/\.screen-play\s*>\s*\.gear-mini-bar\s*\{[^}]*z-index:1/);
});
