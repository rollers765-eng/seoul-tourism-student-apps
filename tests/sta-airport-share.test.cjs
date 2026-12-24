// 4번 서광 타워: 5공항 도전 중에도 깬 공항을 단판 순위에 올린다.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../sta/index.html'),'utf8');
const cut=(from,to)=>{const a=html.indexOf(from),b=html.indexOf(to,a);assert.ok(a>0&&b>a,from);return html.slice(a,b);};
function ticketBox(answers,rev=27){
 const calls=[],waits=[];const box={campaign:{taxiRevision:rev},device:'d',sim:null,soloTicket:null,Date,Promise,Error,
  setTimeout:(f,ms)=>{waits.push(ms);f();},rankRequest:async(...a)=>{calls.push(a);const r=answers.shift();if(r instanceof Error)throw r;return r;}};
 vm.runInNewContext(cut('async function openSoloTicket','function action(act)')+';this.open=openSoloTicket;',box);return{box,calls,waits};
}
const fail=status=>Object.assign(new Error(),{status});
test('관제를 시작하면 그 공항의 단판 표를 받는다',async()=>{
 const {box,calls}=ticketBox([{week:'2026-W52',token:'t'}]);box.sim={week:'2026-W52'};await box.open(box.sim,3);
 assert.equal(box.soloTicket.token,'t');assert.equal(calls[0][4],3);
});
test('연결이 끊기면 다시 받고, 너무 빨리 다시 시작했으면 10초 뒤에 받는다',async()=>{
 const {box,calls,waits}=ticketBox([new Error('net'),fail(429),{week:'w',token:'t'}]);box.sim={week:'w'};await box.open(box.sim,1);
 assert.equal(calls.length,3);assert.deepEqual(waits,[2000,10500]);assert.equal(box.soloTicket.token,'t');
});
test('주가 다르거나, 다른 판으로 넘어갔거나, 예전 규칙이면 표를 쓰지 않는다',async()=>{
 let t=ticketBox([{week:'2027-W01',token:'t'}]);t.box.sim={week:'2026-W52'};await t.box.open(t.box.sim,1);assert.equal(t.box.soloTicket,null);
 t=ticketBox([{week:'w',token:'t'}]);t.box.sim={week:'w'};await t.box.open({week:'w'},1);assert.equal(t.box.soloTicket,null);
 t=ticketBox([{week:'w',token:'t'}],13);t.box.sim={week:'w'};await t.box.open(t.box.sim,1);assert.equal(t.calls.length,0);
});
test('표를 늦게 받은 판은 서버가 받아 줄 때까지 기다렸다가 보내고, 기다린 시각은 서버로 보내지 않는다',async()=>{
 const waits=[],sent=[];const box={Date,Math,Promise,setTimeout:(f,ms)=>{waits.push(ms);f();},rankRequest:async(...a)=>{sent.push(a);return{};}};
 vm.runInNewContext(cut('async function submitSolo',"$('publishScore').onsubmit")+';this.go=submitSolo;',box);
 const share={airport:2,device:'d',token:'t',rules:27,log:[]};Object.defineProperty(share,'readyAt',{value:Date.now()+5000});
 await box.go(share,'별명');assert.equal(waits.length,1);assert.ok(waits[0]>4000&&waits[0]<=5300);
 assert.deepEqual(Object.keys(sent[0][1]).sort(),['device','log','nickname','rules','token']);assert.equal(sent[0][4],2);
 Object.defineProperty(share,'x',{value:1});const now={...share};await box.go(now,'별명');assert.equal(waits.length,1);
});
