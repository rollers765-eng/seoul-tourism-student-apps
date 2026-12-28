const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../seogwang-rally'),html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const own=walk(dir).filter(f=>!f.includes('vendor'));
test('참조한 파일이 모두 있다',()=>{for(const m of html.matchAll(/(?:src|href)="([^"#]+?)(?:\?[^"]*)?"/g)){if(m[1].startsWith('data:'))continue;assert.ok(fs.existsSync(path.join(dir,m[1])),m[1]);}});
test('외부 접속과 이미지·음원·모델 파일이 없다',()=>{for(const f of own){assert.match(f,/\.(html|css|js|md)$/);if(!f.endsWith('.md'))assert.doesNotMatch(fs.readFileSync(f,'utf8'),/https?:\/\//,f);}});
test('게임 코드는 300KB 이하',()=>{const n=own.filter(f=>!f.endsWith('.md')).reduce((s,f)=>s+fs.statSync(f).size,0);assert.ok(n<300*1024,'size '+n);});
test('화면에서 찾는 요소가 모두 있다',()=>{const app=fs.readFileSync(path.join(dir,'js/app.js'),'utf8');for(const m of app.matchAll(/\$\('([A-Za-z]+)'\)/g))assert.ok(html.includes(`id="${m[1]}"`),m[1]);});
test('기록은 경주 시계가 아니라 내 완주 시간으로 저장한다',()=>{const app=fs.readFileSync(path.join(dir,'js/app.js'),'utf8');assert.doesNotMatch(app,/save\.best\[k\]=race\.time/);assert.match(app,/mine=me\.time/);});
