const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'../seogwang-rally',p),'utf8');
const js=n=>read('js/'+n+'.js'),app=js('app'),html=read('index.html');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
test('스크립트 문법과 캐시, DOM·코스·순위 탭 계약',()=>{
 const refs=[...html.matchAll(/(?:src|href)="((?:js\/[^"]+\.js|style\.css)\?v=\d+)"/g)].map(m=>m[1]);
 assert.equal(refs.length,24);
 for(const f of refs){assert.ok(f.endsWith('?v=46'));if(f.startsWith('js/'))new vm.Script(read(f.split('?')[0]),{filename:f})}
 assert.equal(new Set([...app.matchAll(/\$\('([A-Za-z]+)'\)/g)].map(m=>m[1])).size,86);
 assert.deepEqual([...html.matchAll(/data-course="(\d)"/g)].map(m=>+m[1]),[0,1,2,4,5,6,3]);
 assert.deepEqual([...part(html,'id="rankTabs"','</div>').matchAll(/data-v="(\d)"/g)].map(m=>+m[1]),[0,1,2,3,4,5,6]);
});
test('2 MiB 경계는 정규 사진과 문서를 빼고 엄격히 비교한다',()=>{
 const page=fs.readFileSync(path.join(__dirname,'seogwang-rally-page.test.cjs'),'utf8');
 const run=new Function('test','own','fs','photo','assert',part(page,"test('게임 코드는 2 MiB","\n});")+'\n});');
 const check=size=>run((name,fn)=>fn(),['game.js','a.md','shots/alley-1.webp'],{statSync:f=>({size:f==='game.js'?size:999})},f=>f.startsWith('shots/'),assert);
 check(2097151);assert.throws(()=>check(2097152),/size 2097152/);
});
test('광면 수와 CALM, 제동 여운, 터널 벽, 리셋 · 렌더러 없는 호출 검사',()=>{
 for(let tier=0;tier<3;tier++){
  const groups=[],sheet=(scene,n,add,map)=>{
   const g={items:[],start(){this.items=[]},put(...a){assert.ok(a.every(Number.isFinite));this.items.push(a);assert.ok(this.items.length<=n)},end(){},reset(){this.start()},dispose(){}};
   groups.push(g);return g;
  };
  const c={x:0,y:0,z:0,vx:0,vz:42,speed:42,d:16,along:42,air:0,yaw:0,slip:0,braking:true};
  const m={type:{wx:.8,nose:2,tail:-2,deck:1,hood:1},paintM:{envMapIntensity:1.9},body:{position:{y:0}},spec:{id:'baram'}};
  const q={name:'활주로',x:0,z:0,h:0,half:10,tx:0,tz:1},h={d:16,dist:0,offset:0};
  const scope={tier,root:{RallyFx:{sheet}},scene:{},stage:4,view:0,CALM:false,roadAt:()=>0,course:{at:()=>q,nearest:()=>h,lap:500,margin:2,start:10},clamp:(v,l,r)=>Math.max(l,Math.min(v,r)),mix:(a,b,t)=>a+(b-a)*t};
  vm.runInNewContext(part(app,'function lamps(map)','const GROUND=')+';this.batch=lamps({})',scope);
  const step=()=>scope.batch.update(c,m,1/60);
  step();step();step();
  assert.equal(groups[0].items.length,[2,6,10][tier]);
  const glow=groups.at(-1),count=glow.items.length;
  c.braking=false;step();const red=groups[1].items[0][9];
  scope.CALM=true;step();assert.ok(groups[1].items[0][9]<red);
  if(tier)assert.ok(glow.items.length<count);
  scope.stage=2;q.name='서광터널';h.dist=h.offset=11;step();
  if(tier)assert.equal(groups[2].items.length,2);
  scope.batch.reset();assert.ok(groups.every(g=>!g.items.length));
 }
});
test('입자 구역은 같은 풀 안에서만 순환한다',()=>{
 const fx=js('fx'),source=part(fx,'const level=N<=200','const PN=');
 for(const [N,W,H] of [[200,60,6],[440,140,14],[720,240,24]]){
  const live=Array.from({length:N},()=>({t:1})),ctx={N,live,g:{},mesh:{}};
  vm.runInNewContext(source,ctx);
  for(const lane of [1,2,0])for(let j=0;j<N+1;j++)ctx.spawn(0,0,0,0,0,0,1,1,1,[1,1,1],1,2,0,lane);
  for(let i=0;i<3;i++){
   ctx.reset();for(let j=0;j<N*2;j++)ctx.spawn(0,0,0,0,0,0,1,1,1,[1,1,1],1,2,0,i);
   assert.equal(live.filter(p=>p.t===0).length,[N-W-H,W,H][i]);
  }
 }
});
test('원경 점감은 다시 가까워질 때 복원되고 배치 순서는 결정적이다',()=>{
 const ctx={};vm.runInNewContext(part(js('world'),'function thin(','function ribbon('),ctx);
 const m={isInstancedMesh:true,userData:{},count:20};
 ctx.thin(m,5,10,true);assert.equal(m.count,10);ctx.thin(m,15,10,true);assert.equal(m.count,20);
 const a=[1,2,3,4];assert.deepEqual(ctx.dispersed(a),ctx.dispersed(a));assert.deepEqual(a,[1,2,3,4]);
});
