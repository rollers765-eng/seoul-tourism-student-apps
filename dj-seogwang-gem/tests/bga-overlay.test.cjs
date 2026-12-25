'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const scenes = require('../js/bga-scenes.js');
const {create} = require('../js/bga.js');

test('BGA is outside flex flow at every width and touch controls stay above it', () => {
  const css = read('bga.css');
  assert.match(css, /#bga-canvas\s*\{[^}]*position:absolute;[^}]*inset:0;[^}]*width:100%;[^}]*height:100%;[^}]*z-index:0;/);
  assert.doesNotMatch(css, /#bga-canvas\s*\{[^}]*(?:position:relative|11vh)/);
  assert.match(css, /\.screen-play > :is\([^)]*\.touch-pad\)[^{]*\{[^}]*z-index:1/);
  assert.match(css, /#bga-canvas:not\(\[hidden\]\) ~ \.play-stage \.gear-stage\s*\{[^}]*background:var\(--gear-glass\)/);
});

test('both pilots paint the entire width including the center across cuts and resizes', () => {
  let width, height, time;
  const spans = [];
  const ctx = new Proxy({
    createLinearGradient: () => ({addColorStop(){}}),
    drawImage: (buffer,x,y) => buffer.height===height && spans.push([x,x+buffer.width,y+buffer.height])
  }, {get:(o,k)=>o[k] || (()=>{})});
  const canvas = {style:{},getContext:()=>ctx,getBoundingClientRect:()=>({width,height})};
  global.document = {createElement:()=>({...canvas})};
  global.window = {};
  try {
    const engine = create(canvas,{},scenes);
    engine.configure({bgaOn:true,bgBrightness:.85},false);
    for (const [id,scene] of Object.entries(scenes)) {
      for ([width,height] of [[360,640],[599,800],[768,1024],[845,390],[1280,800]]) {
        window.innerWidth=width;
        time=0;
        engine.start({id},()=>time);
        for (const cut of scene.cuts) {
          spans.length=0;
          time=cut.start+2;
          assert.ok(engine.tick());
          let end=0;
          for (const [x,right,bottom] of spans) {
            assert.ok(x<=end);
            assert.equal(bottom,height);
            end=Math.max(end,right);
          }
          assert.equal(end,width);
        }
      }
    }
  } finally { delete global.window; delete global.document; }
});

function harness() {
  const js=read('js/game.js');
  const section=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
  const rects=[], rings=[], stars=[];
  const gradient=()=>({addColorStop(){}});
  const gctx={
    createLinearGradient:gradient,createRadialGradient:gradient,
    save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},
    fillRect(...args){rects.push([...args,this.globalAlpha])},
    arc(...args){rings.push(args)}
  };
  const env={
    gctx, rects, rings, stars, effects:[], LANE_COLORS:Array(4).fill('#ff4477'),
    play:{lanes:[[],[],[],[]],sides:[]},$:()=>null,performance:{now:()=>1000},
    drawStar(){stars.push(1)},hexToRgba:color=>color
  };
  vm.runInNewContext(section('  function setPadDown(', '  function pressLane(')+
    section('  var SPARK_LIMIT', '  function fillHead('),env);
  return env;
}

test('key persists, fades after release, and SIDE covers half the stage',()=>{
  const h=harness();
  h.setPadDown('L0',true);
  h.drawBeams(1,400,400,4,false);
  assert.equal(h.rects[0][4],1);
  h.setPadDown('L0',false);
  h.drawBeams(1.08,400,400,4,false);
  assert.ok(Math.abs(h.rects[4][4]-.5)<.001);
  h.drawBeams(1.2,400,400,4,false);
  assert.equal(h.rects.length,8);
  h.play.sides.push({state:'holding',side:'R'});
  h.drawBeams(2,400,400,4,false);
  assert.deepEqual(h.rects[8].slice(0,4),[202,152,196,248]);
  h.drawImpacts(2,400,400,4,false);
  assert.equal(h.stars.length,5);
});

test('judgment tiers, simultaneous spark budget and reduced motion',()=>{
  function hit(val,count,reduced) {
    const h=harness();
    h.drawBeams(1,400,400,4,reduced);
    for(let i=0;i<count;i++) h.effects.push({type:'flare',lane:i%4,t0:1,val});
    let lines=0;
    h.gctx.lineTo=()=>lines++;
    h.drawImpacts(1.05,400,400,4,reduced);
    return [lines+h.stars.length,h.rings.length];
  }
  assert.deepEqual(hit(100,1,false),[22,1]);
  assert.deepEqual(hit(80,1,false),[12,1]);
  assert.deepEqual(hit(60,1,false),[4,1]);
  assert.deepEqual(hit(100,30,false),[90,30]);
  assert.deepEqual(hit(100,1,true),[0,0]);
});
