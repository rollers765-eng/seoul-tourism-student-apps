const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../seogwang-rally'),html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const own=walk(dir).filter(f=>!f.includes('vendor'));
test('참조한 파일이 모두 있다',()=>{for(const m of html.matchAll(/(?:src|href)="([^"#]+?)(?:\?[^"]*)?"/g)){if(m[1].startsWith('data:'))continue;assert.ok(fs.existsSync(path.join(dir,m[1])),m[1]);}});
test('순위 서버 말고는 외부 접속이 없고, 이미지·음원·모델 파일이 없다',()=>{for(const f of own){assert.match(f,/\.(html|css|js|md)$/);if(f.endsWith('.md'))continue;const text=fs.readFileSync(f,'utf8');if(path.basename(f)==='rank.js')assert.deepEqual(text.match(/https?:\/\/[^/'"]+/g),['https://tstjreubarmklckjhelv.supabase.co'],'순위 서버 한 곳만');else assert.doesNotMatch(text,/https?:\/\//,f);}});
test('게임 코드는 300KB 이하',()=>{const n=own.filter(f=>!f.endsWith('.md')).reduce((s,f)=>s+fs.statSync(f).size,0);assert.ok(n<300*1024,'size '+n);});
test('화면에서 찾는 요소가 모두 있다',()=>{const app=fs.readFileSync(path.join(dir,'js/app.js'),'utf8');for(const m of app.matchAll(/\$\('([A-Za-z]+)'\)/g))assert.ok(html.includes(`id="${m[1]}"`),m[1]);});
test('기록은 경주 시계가 아니라 내 완주 시간으로 저장한다',()=>{const app=fs.readFileSync(path.join(dir,'js/app.js'),'utf8');assert.doesNotMatch(app,/save\.best\[k\]=race\.time/);assert.match(app,/mine=me\.time/);});
test('코스마다 기록 칸이 다르고 1코스 기록 이름은 그대로다',()=>{const app=fs.readFileSync(path.join(dir,'js/app.js'),'utf8'),m=app.match(/const bestKey=\(\)=>(.+);/);const key=(course,mode,level)=>new Function('save','return '+m[1])({course,mode,level});assert.equal(key(0,'race',1),'race1');assert.equal(key(0,'time',1),'time');assert.equal(key(1,'race',1),'c2:race1');assert.equal(key(1,'time',0),'c2:time');assert.equal(key(2,'race',2),'c3:race2');assert.equal(key(2,'time',1),'c3:time');assert.equal(key(3,'race',1),'c4:race1');assert.equal(key(3,'time',1),'c4:time');});
test('세 코스와 보너스 트랙을 모두 고를 수 있다',()=>{for(const n of [0,1,2,3]){assert.ok(html.includes(`data-course="${n}"`),n);assert.ok(html.includes(`id="mapArt${n}"`),n);}assert.doesNotMatch(html,/준비 중/);});

test('자동 가속은 기본으로 켜져 있고 끌 수 있으며, 제동할 때는 쉰다',()=>{
 const fs=require('fs'),path=require('path'),app=fs.readFileSync(path.join(__dirname,'../seogwang-rally/js/app.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../seogwang-rally/index.html'),'utf8');
 const line=app.match(/function input\(\)\{.*\}/)[0],drive=(TOUCH,auto,keys)=>new Function('TOUCH','save','keys','held',line+';return input();')(TOUCH,{auto},keys,new Map());
 assert.match(app,/auto:1/);assert.match(html,/id="auto"/);
 assert.equal(drive(false,1,{}).throttle,1);assert.equal(drive(false,1,{brake:true}).throttle,0);assert.equal(drive(false,0,{}).throttle,0);assert.equal(drive(false,0,{up:true}).throttle,1);
 assert.equal(drive(true,0,{}).throttle,1,'가속 단추가 없는 휴대폰은 늘 자동');
});
test('드리프트 단추는 PC와 휴대폰에 모두 있고 Space와 이어진다',()=>{const fs=require('fs'),path=require('path'),read=f=>fs.readFileSync(path.join(__dirname,'../seogwang-rally',f),'utf8');assert.match(read('index.html'),/data-k="hand">드리프트/);assert.match(read('js/app.js'),/Space:'hand'/);assert.match(read('style.css'),/body:not\(\.touch\) #touch \[data-k=hand\]\{display:block/);});
