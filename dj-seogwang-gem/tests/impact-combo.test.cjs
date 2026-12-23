'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const js=fs.readFileSync(path.join(__dirname,'..','js/game.js'),'utf8');
const section=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return js.slice(i,j);};

test('judgment line matches the 91.5% guide and keeps room for arrows',()=>{
 const ctx={};
 vm.runInNewContext(section('  function judgeLineY(','  function resizeGear(')+section('  function noteRefY(','  function noteHeadRect('),ctx);
 assert.equal(ctx.judgeLineY(500),458);
 for(const h of [80,180,400,500,800]) {
   const y=ctx.judgeLineY(h); assert.ok(h-y>=27); 
   assert.equal(ctx.noteRefY(4,4,y,500),y);
   assert.ok(ctx.noteRefY(4,3.9,y,500)<y);
   assert.ok(ctx.noteRefY(4,4.1,y,500)>y);
 }
 assert.match(js,/geom = \{ w: w, h: h, judgeY: judgeLineY\(h\)/);
});

function harness(combo,reduced=false) {
 const rects=[], rings=[], stars=[];
 const gradient=()=>({addColorStop(){}});
 const gctx={createLinearGradient:gradient,createRadialGradient:gradient,save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fillRect(...a){rects.push(a)},arc(...a){rings.push(a)}};
 const ctx={gctx,rects,rings,stars,effects:[],LANE_COLORS:Array(5).fill('#ff4477'),play:{combo,lights:{},lanes:[[],[],[],[],[]],sides:[]},performance:{now:()=>1000},drawStar(){stars.push(1)},hexToRgba:x=>x};
 vm.runInNewContext(section('  function addHitEffect(','  /* ---------------- 프레임 업데이트')+section('  var SPARK_LIMIT','  function fillHead('),ctx);
 ctx.addHitEffect('tap',2,100,ctx.play.combo);
 ctx.play.combo=0; // Effect retains the streak it was created with.
 ctx.drawImpacts(1.05,360,460,5,reduced);
 return ctx;
}
test('streak progressively increases local radii, records combo at hit, caps growth',()=>{
 const low=harness(0), mid=harness(50), high=harness(200), huge=harness(100000);
 assert.equal(mid.effects[0].combo,50);
 assert.ok(mid.rings[0][2]>low.rings[0][2]);
 assert.ok(high.rings[0][2]>mid.rings[0][2]);
 assert.ok(huge.rings[0][2]>=high.rings[0][2]);
 assert.ok(huge.comboFxScale(1e6,false)<=1.88);
 assert.equal(huge.comboFxScale(1e6,true),1);
 assert.ok(high.rings.length>low.rings.length);
});
test('reduced motion does not escalate a flash; upcoming notes remain above it',()=>{
 const low=harness(0,true),high=harness(500,true);
 assert.equal(low.rings.length,0); assert.equal(high.rings.length,0);
 assert.deepEqual(low.rects,high.rects);
 const renderer=section('  function renderGear(','  function drawStar(');
 assert.ok(renderer.indexOf('drawImpacts(wall')<renderer.indexOf('/* 사이드 노트 */'));
});

