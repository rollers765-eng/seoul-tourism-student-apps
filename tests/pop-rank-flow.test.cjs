const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(process.env.APP_DIR?path.join(process.env.APP_DIR,'arcade/index.html'):path.join(__dirname,'../arcade/index.html'),'utf8');
const cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const token='11111111-2222-4333-a444-555555555555';
// 실제 순위 등록 부분(PopRank)과 단계 종료·나가기 함수를 그대로 돌린다. 서버는 가짜다.
function lab({ask=()=>true}={}){
 const node=()=>({listeners:{},hidden:false,textContent:'',disabled:false,dataset:{},style:{},classList:{remove(){},add(){}},addEventListener(k,f){this.listeners[k]=f},setAttribute(){},append(){},after(){},focus(){},replaceChildren(){},showModal(){this.open=true},close(){this.open=false}});
 const ids={},sel={},popup=node();popup.querySelector=s=>sel[s]??=node();
 const posted=[],asked=[],stack=[null],pops=[];
 const document={getElementById:i=>ids[i]??=node(),querySelector:()=>node(),createElement:t=>t==='dialog'?popup:node(),body:node()};
 const window={HTMLDialogElement:true,dispatchEvent(){}};
 const clip=[];
 const c=vm.createContext({RANK_API:'https://rank.test/',RANK_KEY:'k',window,document,console,AbortController,setTimeout,clearTimeout,clearInterval,CustomEvent:class{},navigator:{clipboard:{writeText:async t=>{clip.push(t)}}},performance,
  localStorage:{getItem:()=>null,setItem(){}},POP:{SEED_V5:100,classicTargets:Array(10).fill(500),ices:()=>Array(10).fill([])},
  fetch:async(u,o)=>{if(u.includes('/round'))return{ok:true,json:async()=>({seed:200,token})};if(u.includes('/score')){posted.push(JSON.parse(o.body));return{ok:true,json:async()=>({saved:true,mine:{rank:2,score:c.lastScore,nickname:'팡팡이'}})}}return{ok:true,json:async()=>({entries:[]})}},
  confirm:m=>{asked.push(m);return ask(m)},addEventListener:(k,f)=>{if(k==='popstate')pops.push(f)},
  history:{get state(){return stack.at(-1)},pushState:s=>stack.push(s),back(){stack.pop();pops.forEach(f=>f())}},scrollTo(){}});
 window.scrollTo=()=>{};
 vm.runInContext(cut("(() => {\n 'use strict';\n const game=document.getElementById('popGame')","(()=>{\n'use strict';\nconst $=id=>"),c);
 vm.runInContext(`const $=i=>document.getElementById(i),fmt=n=>n.toLocaleString('ko-KR'),pico=null,popAudio=()=>null,snd=()=>{},report=()=>{},save=()=>{},clearDrag=()=>{},praise=[''],praiseAt=()=>0,overlay=$('popOverlay'),fxLayer={replaceChildren(){}},stageCount=10,stageMs=60000;
  let stage=0,stageScores=[],retry=false,complete=false,moves=[],stageMoveStart=0,score=0,best=0,playing=false,busy=false,preparing=false,finishing=false,round=0,session=1,clock=0,comboTimer=0,rankTicket=null,rootSeed=200,startedAt=0,sound=false;`+
  (html.includes('let skipPop=false')?cut('// 휴대폰 뒤로가기도','function timer(){'):cut('function back(){','function timer(){'))+cut('function finishStage(passed){','\n}\n')+'\n}\n'+
  `;function endOf(){}globalThis.api={ticket:async()=>{rankTicket=await window.PopRank.start();$('popGame').hidden=false},play(n,pass){playing=true;stage=stageScores.length;stageMoveStart=moves.length;moves.push([stage*60000+1,0,1]);score=n;globalThis.lastScore=stageScores.reduce((a,b)=>a+b,0)+n;finishStage(pass)},start(){playing=true},back};`,c);
 const send=async()=>{ids.popOverlaySubmit.listeners.click();sel.input.value='팡팡이';await sel.form.listeners.submit({preventDefault(){}});await new Promise(r=>setImmediate(r));};
 return {api:c.api,ids,sel,posted,asked,stack,c,send,clip,phoneBack(){stack.pop();pops.forEach(f=>f());return stack.length}};
}
test('단계를 깨고 멈춰도 그때까지의 점수를 올릴 수 있다',async()=>{
 const l=lab();await l.api.ticket();for(const n of [900,1000,1189])l.api.play(n,true);
 assert.equal(l.ids.popOverlaySubmit.hidden,false);await l.send();
 assert.equal(l.posted.length,1);assert.equal(l.posted[0].outcome,'timeout');assert.equal(l.posted[0].reached,4);assert.equal(l.posted[0].moves.length,3);
});
test('시간 초과 뒤 다시 깨고 올라가면 최신 점수로 올린다',async()=>{
 const l=lab();await l.api.ticket();l.api.play(900,true);l.api.play(78,false);l.api.play(1000,true);l.api.play(1189,true);await l.send();
 assert.equal(l.posted[0].reached,4);assert.equal(l.posted[0].moves.length,3);
});
test('올리지 않은 기록이 있으면 나가기 전에 물어보고, 올린 뒤에는 묻지 않는다',async()=>{
 const l=lab({ask:()=>false});await l.api.ticket();l.api.play(900,true);l.api.back();
 assert.equal(l.asked.length,1);assert.match(l.asked[0],/900점/);assert.equal(l.ids.popGame.hidden,false);
 await l.send();l.api.back();assert.equal(l.asked.length,1);assert.equal(l.ids.popGame.hidden,true);
});
test('올린 뒤에도 공유 문구를 복사할 수 있다',async()=>{
 const l=lab();await l.api.ticket();l.api.play(900,true);await l.send();await l.ids.popOverlayShare.listeners.click();await new Promise(r=>setImmediate(r));
 assert.match(l.clip[0]||'',/1단계 900점.*누적 2위/);
});
test('휴대폰 뒤로가기는 게임만 닫고, 취소하면 판이 그대로 남는다',async()=>{
 assert.match(html,/history\.pushState\(\{popGame:true\},''\);\n status\(/);
 const l=lab({ask:()=>false});await l.api.ticket();l.stack.push({popGame:true});l.api.start();
 assert.equal(l.phoneBack(),2,'취소하면 다시 게임 자리로');assert.equal(l.ids.popGame.hidden,false);
 const m=lab();await m.api.ticket();m.stack.push({popGame:true});m.api.start();assert.equal(m.phoneBack(),1);assert.equal(m.ids.popGame.hidden,true);
 const k=lab();await k.api.ticket();k.stack.push({popGame:true});k.api.back();assert.equal(k.stack.length,1);assert.equal(k.asked.length,0);assert.equal(k.ids.popGame.hidden,true);
});
