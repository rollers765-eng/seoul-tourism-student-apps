const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../beat/index.html'), 'utf8');
const extract=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end));
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));

test('canvas taps use the current rectangle when moved and CSS-scaled',()=>{
  const listeners={}, captured={}, hits=[], held=[];
  let box={left:0,top:0,width:640,height:320};
  const pads=Array.from({length:6},()=>new Set());
  const ctx=vm.createContext({
    canvasRect:box,viewW:640,viewH:320, LANE_TOTAL:6.4,clamp,
    game:{active:true,paused:false,finished:false,padPointers:pads},
    canvas:{getBoundingClientRect:()=>box,addEventListener:(k,fn)=>listeners[k]=fn,
      setPointerCapture:id=>captured[id]=true},
    highwayGeo:()=>({cx:320,vpY:0,judgeY:320}),
    projHW:(_geo,p)=>100+220*p,
    AudioEngine:{ensure(){}},pressLane:(lane)=>hits.push(lane),
    pressTurntable:()=>hits.push(5),refreshHeld:(lane)=>held.push(lane)
  });
  vm.runInContext(extract('function initCanvasInput()','const DEFAULT_KEY_CODES=')+'\ninitCanvasInput();',ctx);
  function tap(x,y,id) {
    const event={clientX:x,clientY:y,pointerId:id,timeStamp:id,preventDefault(){}};
    listeners.pointerdown(event);
    assert.equal(captured[id],true);
    listeners.pointerup(event);
  }
  tap(390,300,1);
  box={left:120,top:100,width:320,height:160};
  tap(120+195,100+150,2);
  assert.deepEqual(hits,[2,2]);
  assert.deepEqual(held,[2,2,2,2]);
  assert.ok(pads.every(p=>p.size===0));
});

test('release and re-press timestamp a long active hold more than two seconds after its head',()=>{
  const lane=2,note={t:1,hold:4,state:'holding',lane,releaseAt:null},calls=[];
  const held=[false,false,true,false,false,false],keys=held.slice();
  const ctx=vm.createContext({
    game:{active:true,finished:false,paused:false,notes:[note],held,keyHeld:keys,padPointers:Array.from({length:6},()=>new Set())},
    sustainPads:Array(6).fill(null),sustainRefs:[null,null,note,null,null,null],
    firstVisibleIndex:(notes,time)=>notes[0].t<time?notes.length:0,
    judgePos:t=>t,setSustainLight(){},
    stepHold:(n,t,down)=>calls.push([n,t,down])
  });
  vm.runInContext(extract('function refreshHeld(','function pressTurntable('),ctx);
  keys[lane]=false;ctx.refreshHeld(lane,3.7);
  assert.equal(note.releaseAt,3.7);assert.equal(held[lane],false);
  keys[lane]=true;ctx.refreshHeld(lane,3.9);
  assert.equal(note.releaseAt,null);assert.equal(held[lane],true);
  assert.deepEqual(calls,[[note,3.7,true],[note,3.9,false]]);
});
