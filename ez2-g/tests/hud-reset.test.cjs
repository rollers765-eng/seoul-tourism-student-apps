const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const section = (start, end) => source.slice(source.indexOf(start), source.indexOf(end));

function stage() {
  function node() {
    return { textContent: 'previous', value: .75, dataset: {}, style: {
      opacity: '.8', setProperty(k,v) { this[k]=v; }, removeProperty(k) { delete this[k]; }
    } };
  }
  const nodes = new Map();
  const $ = id => { if (!nodes.has(id)) nodes.set(id,node()); return nodes.get(id); };
  $('vinyl').firstElementChild = node();
  $('vinyl').firstElementChild.style.rotate = '120deg';
  $('sky').style['--power'] = .8;
  $('stage-fan').style['--sweep'] = '22deg';
  $('lyric').style['--fill'] = '75%';
  const countLabels = ['PERFECT','MISS'].map(x=>({dataset:{count:x},lastElementChild:node()}));
  const run = { stats: () => ({ combo:0, gauge:70, peak:0, counts:{PERFECT:0,MISS:0} }) };
  const env = { $, countLabels, dropTrackLoads() {}, show() {}, song: null, pedalSong: null, stageArt: {}, keys: [],
    albumFlow:{cover() {return '';}}, keyName() {}, takeLabel(){return '';}, levelNames:['보통'],
    difficulty(){return 0;}, hitFlashes:new Map(), resetComboEffects(){}, comboLook(){return {tier:0};},
    run, djCues:{reset(){}}, lighting:{resetBudget(){}}, G12MobileChart:{zone(){return null;}},
    arrangedNotes(){return [];}, Beat:{create(){return run;}}, feedback(){}, crypto:{randomUUID(){return 'local';}},
    token:0, unlock:() => new Promise(()=>{})
  };
  vm.runInNewContext(section('async function start(', '$("learn").onclick') +
    section('const hudEls', 'function frame(stamp)') +
    'hudPower=.8; hudSweep=22; hudRotate=120; hudJudgeOp=.8; hudFill=75; hudProgress=.75; renderedScore=600;',env);
  return { $, countLabels, run, env };
}

test('new song immediately resets previous HUD while audio is loading',()=>{
  const { $, countLabels, env } = stage();
  void env.start({id:'new', title:'다음 곡',bpm:120,genre:'팝'});
  assert.equal($('elapsed').value,0);
  assert.equal($('meter').value,70);
  assert.equal($('pk').textContent,'최대 0');
  assert.equal($('miss-total').textContent,'MISS 0');
  assert.equal($('energy').textContent,'70%');
  assert.deepEqual(countLabels.map(x=>x.lastElementChild.textContent),['0','0']);
  assert.equal($('lyric').style['--fill'],'0%');
  assert.equal($('vinyl').firstElementChild.style.rotate,'0deg');
  assert.notEqual($('sky').style['--power'],.8);
  assert.notEqual($('stage-fan').style['--sweep'],'22deg');
  assert.equal(vm.runInNewContext('hudProgress',env),-1);
});

test('resuming preserves progress and counters but invalidates judge opacity cache',()=>{
  const { $, env } = stage();
  void env.start({id:'same',title:'같은 곡',bpm:120},true);
  assert.equal($('elapsed').value,.75);
  assert.equal($('pk').textContent,'previous');
  assert.equal($('judge').style.opacity,'0');
  assert.equal(vm.runInNewContext('hudJudgeOp',env),-1);
});
