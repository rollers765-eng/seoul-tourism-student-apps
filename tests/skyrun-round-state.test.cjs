const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../skyrun/flight.js'), 'utf8');
const code = source.slice(source.indexOf('function begin(which)'), source.indexOf('for(const choice of choices)'));
function harness(previous, {readFails=false, writeFails=false}={}) {
 const nodes = new Map(), sounds=[], writes=[];
 const el=()=>({focus(){},replaceChildren(){},append(){}});
 const ctx = vm.createContext({
  $: id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id);},
  mode:'title', lastChoice:'start', landCount:5, stuntCount:7, smoke:null, soloRank:null, useTouch:false,
  setMode(mode){ctx.mode=mode;}, holdResultKeys(){}, clearInput(){}, playEngine(){}, updateHUD(){}, toast(){},
  M:{create:()=>({})}, R:{START:{},create:n=>({rivals:Array(n).fill(1)}),ranking:()=>[{id:0,passed:0,finish:null},{id:1,passed:0,finish:null}]},
  names:['나','민트'], document:{activeElement:null,createElement:el}, performance:{now:()=>0},
  pauseButton:el(),resetButton:el(), bestKey:'best',
  Sound:{stopAll(){},clip(name){sounds.push(name);}},
  localStorage:{getItem(){if(readFails)throw Error();return previous;},setItem(k,v){if(writeFails)throw Error();writes.push([k,v]);}}
 });
 vm.runInContext(code,ctx);
 return {ctx,sounds,writes,result(score,rivals=[]){
  Object.assign(ctx,{race:{rivals,score,passed:0,centers:0,best:0,finish:null}});
  ctx.launchResult();
  return nodes.get('race-summary').textContent;
 }};
}
test('a new free flight or solo round resets counts, without rewriting a saved score',()=>{
 const {ctx,writes}=harness(500);
 ctx.begin('start');
 assert.equal(ctx.landCount,0);assert.equal(ctx.stuntCount,0);
 Object.assign(ctx,{mode:'result',landCount:2,stuntCount:3});
 ctx.begin('solo');
 assert.equal(ctx.landCount,0);assert.equal(ctx.stuntCount,0);
 assert.deepEqual(writes,[]);
});
test('zero without a record and inaccessible storage do not claim a tie',()=>{
 assert.doesNotMatch(harness(null).result(0),/최고 기록과 같아요/);
 assert.doesNotMatch(harness(200,{readFails:true}).result(0),/최고 기록과 같아요/);
});
test('a failed record save never announces a new record or plays its cue',()=>{
 const h=harness(200,{writeFails:true});
 assert.doesNotMatch(h.result(210),/신기록|최고 기록과 같아요/);
 assert.deepEqual(h.sounds,['end']);
});
test('positive tie, lower score, saved best and AI modes keep expected behavior',()=>{
 assert.match(harness(200).result(200),/최고 기록과 같아요/);
 assert.match(harness(200).result(180),/최고까지 20점/);
 const h=harness(200);
 assert.match(h.result(205),/신기록이에요/);
 assert.deepEqual(h.writes,[['best','205']]);assert.deepEqual(h.sounds,['record']);
 const ai=harness(200);
 assert.doesNotMatch(ai.result(205,[1]),/신기록|최고 기록과 같아요/);
 assert.deepEqual(ai.writes,[]);
});
