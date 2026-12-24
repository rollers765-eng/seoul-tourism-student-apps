// 5번 소프트콘: 화면이 바뀌거나 등록에 실패해도 기록을 잃지 않는지, 실제 ui.mjs를 작은 가짜 화면에서 돌려 본다.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.env.APP_DIR||path.join(__dirname,'..');
const KST=()=>new Date(Date.now()+324e5).toISOString().slice(0,7);
function element(){
 const on={};const el={style:{},dataset:{},hidden:false,textContent:'',value:'',disabled:false,open:false,children:[],on,
  classList:{set:new Set(),add(c){this.set.add(c);},remove(c){this.set.delete(c);},toggle(c,v){v?this.set.add(c):this.set.delete(c);},contains(c){return this.set.has(c);}},
  addEventListener(t,f){(on[t]??=[]).push(f);},setAttribute(k,v){if(k==='open')el.open=true;},removeAttribute(){el.open=false;},showModal(){el.open=true;},close(){el.open=false;},
  focus(){},select(){},querySelector:()=>element(),replaceChildren(){el.children=[];},append(...x){el.children.push(...x);},cloneNode(){return element();},setPointerCapture(){},
  getBoundingClientRect:()=>({left:0,top:0,width:300,height:300})};
 el.fire=(t,e={})=>{for(const f of on[t]||[])f({preventDefault(){},target:el,button:0,...e});};return el;}
async function boot({store=new Map(),reply}={}){
 const rules=await import(path.join(root,'soft-cone/monthly-rules.mjs')),phys=await import(path.join(root,'soft-cone/physics.mjs')),conf=await import(path.join(root,'soft-cone/monthly-config.mjs'));
 const els=new Map(),$=id=>{if(!els.has(id))els.set(id,element());return els.get(id);};let now=0,raf=[],sent=[];
 $('result').hidden=true;$('pendingRank').hidden=true;
 const doc=element();doc.getElementById=$;doc.createElement=element;doc.hidden=false;const win=element();
 const tones=[],audio={tone:k=>tones.push(k),clearRound(){},setPour(){},setVisible(){},unlock(){},complete(){},fanfare(){}};
 const cones=[];class Cone extends rules.MonthlyCone{constructor(...a){super(...a);cones.push(this);}}
 const ctx={...phys,...conf,...rules,MonthlyCone:Cone,makeShopAudio:()=>audio,scene:element(),size(){},rendering(){},available:true,document:doc,window:win,
  localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},navigator:{clipboard:{writeText:async()=>{throw Error('no');}}},
  performance:{now:()=>now},requestAnimationFrame:f=>{raf.push(f);return raf.length;},cancelAnimationFrame:()=>{raf=[];},ResizeObserver:class{observe(){}},crypto:{randomUUID:()=>crypto.randomUUID()},
  setTimeout:(f,ms)=>setTimeout(f,ms>=5000?ms:0),clearTimeout,AbortController,Event,Response,Date,Math,JSON,Map,Set,Number,String,Object,Array,Promise,Error,isFinite,console,
  fetch:async(u,o)=>{const b=JSON.parse(o.body);if(b.action==='submit')sent.push(b);const r=reply?.(b);if(r instanceof Error)throw r;return r??Response.json({month:KST(),entries:[],saved:true});}};
 vm.createContext(ctx);
 const src=fs.readFileSync(path.join(root,'soft-cone/ui.mjs'),'utf8').replace(/^import .*$/gm,'');vm.runInContext(src,ctx);
 const pad=$('pad'),tick=n=>{for(let i=0;i<n&&raf.length;i++){now+=1000/60;const q=raf;raf=[];q.forEach(f=>f(now));}};
 const pour=cm=>{pad.fire('pointerdown',{clientX:150,clientY:150,pointerId:1});const s=cones[0];let a=-Math.PI/2;
  for(let i=0;i<2400&&s.state==='pour'&&s.tall<cm;i++){a+=4.4/60;const r=.58*144;win.fire('pointermove',{pointerId:1,clientX:150+Math.cos(a)*r,clientY:150+Math.sin(a)*r});tick(1);}return s;};
 const lift=()=>win.fire('pointerup',{pointerId:1});
 return {$,pad,win,doc,pour,lift,tick,sent,store,s:()=>cones[0],wait:ms=>{now+=ms;}};
}
const flush=()=>new Promise(r=>setTimeout(r,30));

test('손을 뗀 뒤 2초를 버티는 중에는 화면이 바뀌어도 성공으로 이어진다',async()=>{
 const g=await boot();g.pour(40);g.lift();g.tick(20);assert.equal(g.s().state,'settle');
 g.win.fire('blur');g.doc.hidden=true;g.doc.fire('visibilitychange');g.doc.hidden=false;g.doc.fire('visibilitychange');g.tick(200);
 assert.equal(g.s().state,'done');assert.equal(g.$('share').hidden,false);
});
test('감는 중에 화면이 바뀌면 이유를 바로 알려 준다',async()=>{
 const g=await boot();g.pour(40);g.win.fire('blur');
 assert.match(g.$('headline').textContent,/화면이 바뀌어/);assert.doesNotMatch(g.$('detail').textContent,/한 바퀴/);
 g.pour(40);g.lift();g.tick(200);assert.match(g.$('headline').textContent,/cm/);
});
test('높이 쌓은 성공은 보류라고 하지 않는다',async()=>{
 const g=await boot(),s=g.pour(56);g.lift();g.tick(200);assert.equal(s.state,'done');assert.ok(s.load>=.98,'한계 높이 '+s.load);
 assert.doesNotMatch(g.$('sale').textContent,/보류/);assert.match(g.$('sale').textContent,/아슬아슬/);
});
test('결과가 뜬 직후 조작판을 건드려도 기록이 사라지지 않는다',async()=>{
 const g=await boot();g.pour(40);g.lift();g.tick(200);g.pad.fire('pointerdown',{clientX:150,clientY:150,pointerId:2});
 assert.equal(g.s().state,'done');g.wait(900);g.pad.fire('pointerdown',{clientX:150,clientY:150,pointerId:3});assert.equal(g.s().state,'pour');
});
test('등록에 실패한 기록은 기기에 남아 나중에 그대로 다시 보낼 수 있다',async()=>{
 const store=new Map();let g=await boot({store,reply:b=>b.action==='submit'?new Response('',{status:500}):null});
 g.pour(45);g.lift();g.tick(200);g.$('share').onclick();g.$('nickname').value='시험이';g.$('shareForm').fire('submit');await flush();
 const first=g.sent[0];assert.ok(first);g.$('retry').onclick();
 g=await boot({store});assert.equal(g.$('pendingRank').hidden,false);assert.match(g.$('pendingRank').textContent,/원 올리기/);
 g.$('pendingRank').onclick();g.$('nickname').value='시험이';g.$('shareForm').fire('submit');await flush();
 assert.deepEqual([g.sent[0].attempt,g.sent[0].proof],[first.attempt,first.proof]);assert.equal(g.$('pendingRank').hidden,true);assert.equal(store.has('watdaga-soft-public-pending-v1'),false);
});
test('복사가 안 되는 브라우저에서는 도전장 글자를 보여 준다',async()=>{
 const g=await boot();g.$('challengeText').hidden=true;g.pour(40);g.lift();g.tick(200);await g.$('challenge').onclick();
 assert.equal(g.$('challengeText').hidden,false);assert.match(g.$('challengeText').value,/소프트콘/);
});
test('키보드로 만든 콘은 연습 기록으로만 남고 순위에 보내지 않는다',async()=>{
 const store=new Map([['watdaga-soft-public-auto-v1','시험이']]);const g=await boot({store});
 g.doc.fire('keydown',{code:'Space',key:' ',target:g.pad});g.doc.fire('keydown',{code:'ArrowRight',key:'ArrowRight',target:g.pad});
 for(let i=0;i<2400&&g.s().state==='pour'&&g.s().tall<45;i++)g.tick(1);
 g.doc.fire('keyup',{code:'Space',key:' ',target:g.pad});g.tick(200);await flush();
 assert.equal(g.s().state,'done');assert.equal(g.$('share').hidden,true);assert.match(g.$('recordType').textContent,/연습 기록/);
 assert.equal(g.sent.length,0);assert.equal(g.$('pendingRank').hidden,true);
 g.$('retry').onclick();g.pour(45);g.lift();g.tick(200);assert.equal(g.$('share').hidden,false);
});
test('서버가 같은 그림이라고 답하면 이유를 알려 주고 다시 보내지 않는다',async()=>{
 const store=new Map();const g=await boot({store,reply:b=>b.action==='submit'?new Response('{}',{status:409}):null});
 g.pour(45);g.lift();g.tick(200);g.$('share').onclick();g.$('nickname').value='시험이';g.$('shareForm').fire('submit');await flush();
 assert.equal(g.sent.length,1);assert.match(g.$('recordType').textContent,/똑같은 그림/);assert.equal(g.$('share').disabled,true);assert.equal(store.has('watdaga-soft-public-pending-v1'),false);
});
test('한 기기에서 별명마다 번호를 따로 써서 앞 친구의 줄이 그대로 남는다',async()=>{
 const legacy='11111111-1111-4111-8111-111111111111',store=new Map([['watdaga-soft-public-device-v3',legacy]]);
 const rows=new Map(),reply=b=>{if(b.action!=='submit')return null;rows.set(b.device,b.nickname);return null;};
 const play=async(name,auto=false)=>{const g=await boot({store,reply});g.pour(40);g.lift();g.tick(200);g.$('share').onclick();g.$('nickname').value=name;g.$('autoShare').checked=auto;g.$('shareForm').fire('submit');await flush();return g;};
 await play('가나다');await play('라마바');await play('가나다');
 assert.deepEqual([...rows.values()],['가나다','라마바']);assert.equal(rows.get(legacy),'가나다');
});
test('자동 등록을 켜 둔 기기는 누구 별명으로 올리는지 보여 주고, 다른 별명으로도 올릴 수 있다',async()=>{
 const legacy='11111111-1111-4111-8111-111111111111',store=new Map([['watdaga-soft-public-device-v3',legacy],['watdaga-soft-public-auto-v1','가나다']]);
 const g=await boot({store});g.pour(40);g.lift();g.tick(200);assert.match(g.$('share').textContent,/「가나다」/);assert.equal(g.$('shareOther').hidden,false);
 g.$('shareOther').onclick();g.$('nickname').value='라마바';g.$('shareForm').fire('submit');await flush();
 assert.equal(g.sent[0].nickname,'라마바');assert.notEqual(g.sent[0].device,legacy);assert.equal(g.$('shareOther').hidden,true);
 const h=await boot({store});h.pour(40);h.lift();h.tick(200);assert.equal(h.sent.length,0);await flush();assert.deepEqual([h.sent.length,h.sent[0].nickname,h.sent[0].device],[1,'가나다',legacy]);
});
