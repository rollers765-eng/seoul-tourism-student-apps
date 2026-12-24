// 9번 땅따먹기: 빠른 두 번 꺾기, 저장된 별명, 망가진 저장값, AI끼리의 경기, 가로 화면 비율
const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');const {join}=require('node:path');const vm=require('node:vm');
const root=process.env.APP_DIR||join(__dirname,'..');
const js=readFileSync(join(root,'field/game.js'),'utf8'),css=readFileSync(join(root,'field/style.css'),'utf8');
const {Match,DIR}=require(join(root,'field/rules.js'));
const cut=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i);assert.ok(i>=0&&j>i,a);return js.slice(i,j);};

function runner(){
 const g=new Match({seed:3,practice:true});const ctx={g,arrows:[],paused:false,mode:'practice',views:[],STEP:133,setView(){},atmosphere:{footprint(){}},px:()=>0,py:()=>0,footstep(){},chalkSound(){},lastStep:0,lastChalk:0,
  pulse:[],pointGuide:false,message(){},beep(){},comboCue(){},stolenCue(){},playClaimVoice(){},paintOwners(){},hud(){},$:()=>({}),resetMovement(){},blockedCue(){},lifeCue(){},finish(){}};
 vm.createContext(ctx);vm.runInContext('let heading=1,turns=[];'+cut(' function showHeading()',' // The dock is portrait-only')+cut(' function advance(now){',' function setPause('),ctx);
 return {g,press:d=>vm.runInContext(`steer(${d})`,ctx),step:n=>{for(let i=0;i<n;i++)vm.runInContext('advance(1)',ctx);},at:()=>{const p=g.teams[0].pos,w=g.width||g.w||g.cols;return p;}};
}
test('한 칸 가는 사이에 위·왼쪽을 이어 눌러도 두 번 모두 꺾인다',()=>{
 const r=runner();while(!r.g.teams[0].trail.length)r.step(1);r.step(1);
 const t=r.g.teams[0],a=t.pos;r.press(DIR.up);r.press(DIR.left);r.step(1);const b=t.pos;r.step(1);const c=t.pos;
 assert.equal(b,r.g.next(a,DIR.up));assert.equal(c,r.g.next(b,DIR.left));assert.equal(t.dir,DIR.left);
});
test('꼬리가 나온 채 되돌아가는 방향은 여전히 무시하고 멈추지 않는다',()=>{
 const r=runner();while(!r.g.teams[0].trail.length)r.step(1);const t=r.g.teams[0],a=t.pos;
 r.press(DIR.left);r.step(1);assert.equal(t.pos,r.g.next(a,DIR.right));
 r.press(DIR.up);r.press(DIR.down);r.step(1);const b=t.pos;r.step(1);assert.equal(t.pos,r.g.next(b,DIR.up));
});
test('AI끼리의 경기는 첫 자리라고 늘 이기지 않고 학년 강약을 따른다',()=>{
 const play=(grades,seed)=>{const m=new Match({kind:'story',seed,level:2,labels:grades.map(x=>x+'학년'),grades});while(!m.result)m.tick(null,true);return m.result.rank[0].id;};
 let first=0,strong=0;const n=40;
 for(let i=0;i<n;i++){const flip=i%2;const w=play(flip?[1,3]:[3,1],i*7919+11);if(w===0)first++;if(w===(flip?1:0))strong++;}
 assert.ok(first<n*.8,'첫 자리 승 '+first+'/'+n);assert.ok(strong>n*.65,'3학년 승 '+strong+'/'+n);
});
test('망가진 저장값이 있어도 게임이 켜지고 새 기록으로 바뀐다',()=>{
 for(const best of [{area:null},{},{area:'x'}]){
  const el={textContent:'-'},ctx={store:{best},$:()=>el};vm.createContext(ctx);
  vm.runInContext(cut(' const recordWins=',' let g=new Match('),ctx);assert.equal(el.textContent,'');assert.equal(vm.runInContext('recordWins(10,1,store.best)',ctx),true);
 }
});
test('신기록에도 저장해 둔 별명을 남기고, 저장에 실패하면 사실대로 말한다',()=>{
 assert.match(js,/entry=\{nick:validName\(store\.nick\)\?store\.nick:''/);assert.match(js,/!bestKept\?'이 기기에는 기록을 저장하지 못했어요/);
 assert.match(js,/setText\('skip',automatic\?'연습 끝내고 경기 시작':'연습 끝내기'\)/);
});
test('짧은 가로 화면의 마지막 경기장 규칙은 1008:676 비율을 지킨다',()=>{
 const block=css.slice(css.lastIndexOf('@media (orientation:landscape) and (max-height:540px)'));
 assert.match(block,/\.arena\{[^}]*width:auto;[^}]*aspect-ratio:1008\/676/);
});
