// v59에서 가볍게 한 것이 되돌아가지 않는지 본다: 셰이더 미리 준비, 모양 나눠 쓰기, 깨진 픽셀
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const R=path.join(__dirname,'..','seogwang-rally'),read=f=>fs.readFileSync(path.join(R,f),'utf8'),js=fs.readdirSync(path.join(R,'js')).filter(f=>f.endsWith('.js'));
test('셰이더는 화면을 보여 주기 전에 한꺼번에 준비한다',()=>{const a=read('js/app.js'),f=read('js/fx.js');
 assert.match(f,/KHR_parallel_shader_compile|isReady\(\)/);assert.ok(a.indexOf('await post.ready([[scene,camera')<a.indexOf('post.render'),'코스를 그리기 전');
 assert.match(a,/await post\.ready\(den\.shaders\(camera\)[^;]*;[^;]*;?[^;]*;?\s*\}?\)?;?den\.bake\(\)/,'차고를 찍기 전');assert.match(a,/await post\.ready\(\[\[den\.scene/);assert.match(a,/checkShaderErrors=false/);});
test('셰이더의 거듭제곱에 음수가 들어가지 않는다',()=>{const s=js.map(f=>read('js/'+f)).join('\n');
 assert.ok(!/pow\(1\.-vT/.test(s),'빛기둥: 가장자리에서 vT가 1을 넘는다');assert.ok(!/pow\(\(up-/.test(s),'유리: 음수의 제곱');assert.match(read('js/world.js'),/y=clamp\(v\.y,0\.,1\.\)/);});
test('모양을 나눠 쓰는 사본은 점 자료를 함께 쓰고, 버려도 원본은 남는다',()=>{const g={self:null,document:{createElement:()=>({getContext:()=>({})})},console};g.self=g.globalThis=g;vm.createContext(g);vm.runInContext(read('vendor/three.min.js'),g);vm.runInContext(read('js/kit.js'),g);
 const T=g.THREE,a=new T.BoxGeometry(1,1,1),b=g.RallyKit.share(a);assert.notEqual(a,b);assert.equal(a.attributes.position,b.attributes.position);assert.equal(a.index,b.index);b.dispose();assert.equal(a.attributes.position.count,24);});
test('초원은 사본에서도 꽃 카드를 알아본다',()=>{const s=read('js/meadow.js');assert.ok(!/geometry===cardG/.test(s));assert.match(s,/geometry\.attributes\.position===cardG\.attributes\.position/);});
test('모든 파일이 같은 판 번호로 불린다',()=>{const v=[...read('index.html').matchAll(/"(?:js|vendor|style)[^"]*\?v=(\d+)/g)].map(m=>m[1]);assert.ok(v.length>30);assert.equal(new Set(v).size,1);});

test('느려져도 비침과 비를 먼저 지키고, 새 판에서 되돌린다',()=>{
 const read=n=>require('node:fs').readFileSync(require('node:path').join(__dirname,'../seogwang-rally/js',n),'utf8'),app=read('app.js');
 assert.match(app,/slow<=1\/26\|\|FX\.n<2/);assert.match(app,/function begin\(\)\{closeShow\(\);fresh\(\);/);
 assert.ok(!/show=calm\?0/.test(read('weather.js')),'화면 움직임을 줄여도 비와 눈은 남는다');
});
test('차고 거울은 옆으로 민 값을 뒤집어 쓴다',()=>{
 const g=require('node:fs').readFileSync(require('node:path').join(__dirname,'../seogwang-rally/js/garage.js'),'utf8');
 assert.match(g,/mir\.projectionMatrix\.elements\[8\]=-camera\.projectionMatrix\.elements\[8\]/);assert.match(g,/mir\.projectionMatrix\.elements\[9\]=camera\.projectionMatrix\.elements\[9\]/);
});
