const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const js=readFileSync(join(__dirname,'../field/game.js'),'utf8');
const start=js.indexOf('function advance(now)');
const end=js.indexOf('function setPause(',start);
assert.ok(start>=0&&end>start);

function cut(length,lives,own=false){
  const calls=[];
  const player={id:0,faction:0,pos:24,trail:Array(length).fill(20)};
  const g={teams:[player],owner:{24:own?0:1},events:[],tick(){
    player.trail=[];
    this.events=[{type:'cut',id:0,lives}];
  }};
  const noop=()=>{};
  runInNewContext(js.slice(start,end)+'\nadvance(1000)',{
    g,heading:1,turns:[],views:[],setView:noop,STEP:133,
    resetMovement:()=>calls.push('reset'),message:(text, urgent)=>calls.push([text,urgent]),
    beep:()=>calls.push('beep'),blockedCue:()=>calls.push('blocked'),lifeCue:n=>calls.push(n),hud:noop
  });
  return calls;
}

test('an exposed 15-cell trail uses the long hint even outside owned ground',()=>{
  const calls=cut(15,2);
  assert.match(calls[1][0],/긴 꼬리 15칸/);
  assert.equal(calls[1][1],true);
  assert.deepEqual([calls[0],...calls.slice(2)],['reset','beep','blocked',2]);
});

test('an exposed 14-cell trail uses the short hint',()=>{
  assert.match(cut(14,1)[1][0],/짧은 꼬리/);
});

test('a final loss takes priority over trail length',()=>{
  assert.match(cut(18,0)[1][0],/목숨을 다 썼어요/);
});

test('no active trail keeps the generic hint',()=>{
  assert.match(cut(0,2)[1][0],/밖에서 꼬리가 끊겼어요/);
});
