const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const test=require('node:test');
const vm=require('node:vm');

const source=readFileSync(join(__dirname,'../soft-cone/ui.mjs'),'utf8');
const flow=source.slice(source.indexOf('async function rankRequest('),source.indexOf('function showRank('));
const publish=source.slice(source.indexOf('async function publishRecord('),source.indexOf("scene.addEventListener('webglcontextlost'"));
const ok=saved=>Response.json({month:'2026-12',entries:[],saved});

function harness(responses){
 const fields=new Map(),requests=[];
 const get=id=>{if(!fields.has(id))fields.set(id,{textContent:'',disabled:false});return fields.get(id);};
 const ctx={
  $:get,dialog:{open:true},submitting:false,rankRevision:0,submitted:false,autoName:null,
  attempt:'test-attempt',deviceFor:()=>'test-device',frames:[[1,2,3]],VERSION:3,anonDevice:'test-device',
  MONTHLY_ENDPOINT:'https://rank.invalid',RANK_PUBLISHABLE_KEY:'test',
  localStorage:{setItem(){}},AbortController,setTimeout:(fn,ms)=>setTimeout(fn,ms===450?0:ms),clearTimeout,
  showRank(){},fetch:async (url,options)=>{
   requests.push(JSON.parse(options.body));
   const res=responses.shift(); if(res instanceof Error)throw res;
   return res;
  }
 };
 vm.createContext(ctx);
 vm.runInContext(flow+publish,ctx);
 return {run:()=>ctx.publishRecord('테스트',false),requests,get,ctx};
}

test('retries an interrupted response with the same attempt and proof, then confirms storage',async()=>{
 const h=harness([new Response('gateway',{status:503}),ok(true)]);
 await h.run();
 assert.equal(h.requests.length,2);
 assert.deepEqual(h.requests[0],h.requests[1]);
 assert.equal(h.ctx.submitted,true);
 assert.match(h.get('recordType').textContent,/저장했어요/);
});

test('retains the better score without implying a new save',async()=>{
 const h=harness([ok(false)]);
 await h.run();
 assert.equal(h.requests.length,1);
 assert.match(h.get('recordType').textContent,/기존 최고 기록을 유지/);
});

test('does not repeat rejected proof or mark it submitted',async()=>{
 const h=harness([Response.json({},{status:400})]);
 await h.run();
 assert.equal(h.requests.length,1);
 assert.equal(h.ctx.submitted,false);
 assert.equal(h.get('share').disabled,false);
});

test('does not confirm a save until the server explicitly acknowledges it',async()=>{
 const h=harness([ok(undefined),ok(undefined)]);
 await h.run();
 assert.equal(h.requests.length,2);
 assert.equal(h.ctx.submitted,false);
 assert.equal(h.get('share').disabled,false);
});

test('offers manual retry after two connection failures',async()=>{
 const h=harness([new TypeError('offline'),new TypeError('offline')]);
 await h.run();
 assert.equal(h.requests.length,2);
 assert.equal(h.ctx.submitted,false);
 assert.equal(h.get('share').disabled,false);
 assert.match(h.get('share').textContent,/다시 등록/);
});
