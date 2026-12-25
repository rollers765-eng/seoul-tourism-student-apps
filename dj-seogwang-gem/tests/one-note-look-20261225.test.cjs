/* 13번 2026-12-25 노트는 어디서나 가득 차고 빛나는 블록 하나 */
const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.join(__dirname,'..'), read=f=>fs.readFileSync(path.join(root,f),'utf8'), {fnSrc}=require('./upgrade-20261222.test.cjs');
const g=read('js/game.js'), gear=fnSrc('renderGear');
/* 그리기 기록만 남기는 가짜 화면 */
function screen(log,name){let shadow='',fill='',stroke='';return{name,save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},closePath(){},setTransform(){},
  createLinearGradient(){const q=[];return{q,addColorStop:(t,c)=>q.push([t,c])}},
  set shadowColor(v){shadow=v},get shadowColor(){return shadow},set shadowBlur(v){},set lineWidth(v){},set strokeStyle(v){stroke=v},set fillStyle(v){fill=v},
  fill(){log.push({on:name,op:'fill',fill,shadow})},stroke(){log.push({on:name,op:'stroke',stroke})},fillRect(...r){log.push({on:name,op:'rect',fill,r})},drawImage(i,...r){log.push({on:name,op:'image',i,r})}}}
function stage(){
  const log=[],made=[],gctx=screen(log,'gear');
  const c=vm.createContext({Math,gctx,geom:{dpr:2},document:{createElement(){const s={getContext:()=>s.c,c:null};s.c=screen(log,'sprite'+made.length);made.push(s);return s;}}});
  vm.runInContext(g.match(/var SIDE_COLOR[^\n]*/)[0]+g.match(/var noteSprites[^\n]*/)[0]+['roundRect','tapHighlightY','paintNoteBlock','drawNoteBlock'].map(fnSrc).join('\n'),c);return{c,log,made};
}
test('짧은 노트, 롱노트 머리, SIDE 머리를 같은 함수 하나로만 그린다',()=>{
  a.equal((gear.match(/drawNoteBlock\(/g)||[]).length,3);
  a.match(gear,/drawNoteBlock\(col, nx, tr\.y, nw, nh\)/);a.match(gear,/it\.state === 'pending'\) \{ var hhr[^\n]*drawNoteBlock\(col, nx/);a.match(gear,/drawNoteBlock\(SIDE_COLOR, sx, shr\.y, sw, shr\.h\)/);
  a.doesNotMatch(g,/drawCalmHead|markDense|LANE_DEEP|\.dense\b/,'촘촘한 곳에서 모양을 바꾸는 코드가 없다');
  a.doesNotMatch(read('js/lyrics.js'),/r\[4\]/);
});
test('블록 모양은 색과 크기에만 달려 있다: 콤보, 피버, 난이도, 줄인 단계를 보지 않는다',()=>{
  for(const f of ['paintNoteBlock','drawNoteBlock'])a.doesNotMatch(fnSrc(f),/play\b|settings|reduced|level|overlay|combo|fever|pace/i,f);
});
test('속은 칸 색으로 비치지 않게 가득 차고, 둘레 빛과 윗면 광택이 있다',()=>{
  const {c,log}=stage();c.drawNoteBlock('#ff4f7b',10,20,70,25);
  const own=log.filter(x=>x.on==='sprite0'), glow=own.filter(x=>x.op==='fill'&&x.shadow==='#ff4f7b'), face=own.filter(x=>x.op==='fill').pop();
  a.ok(glow.length>=1);a.deepEqual(face.fill.q,[[0,'#ffffff'],[.3,'#ff4f7b'],[1,'#ff4f7b']],'끝까지 불투명한 칸 색');
  a.ok(own.some(x=>x.op==='rect'&&x.fill==='rgba(255,255,255,0.85)'));
});
test('같은 색과 크기는 한 번만 그려 두고 붙이며, 자리가 바뀌어도 크기가 같다',()=>{
  const {c,log,made}=stage();for(let i=0;i<50;i++)c.drawNoteBlock('#47c7ff',10,i*3,70,25);
  a.equal(made.length,1);const im=log.filter(x=>x.op==='image');a.equal(im.length,50);a.deepEqual(im[0].r,[-10,-20,110,65]);a.equal(im[49].r[1],147-20);
  for(let i=0;i<60;i++)c.drawNoteBlock('#47c7ff',0,0,40+i,25);a.ok(Object.keys(vm.runInContext('noteSprites',c)).length<=24,'크기가 자꾸 바뀌어도 쌓이지 않는다');
});
test('따로 그려 둘 수 없는 기기에서도 같은 블록을 바로 그린다',()=>{
  const {c,log}=stage();c.document.createElement=()=>({getContext:()=>null});c.drawNoteBlock('#ffe66d',10,20,70,25);
  a.ok(log.some(x=>x.on==='gear'&&x.op==='fill'&&x.shadow==='#ffe66d'));a.ok(!log.some(x=>x.op==='image'));
});
