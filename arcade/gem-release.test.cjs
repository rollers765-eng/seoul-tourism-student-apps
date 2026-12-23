const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8'),pop=fs.readFileSync(path.join(__dirname,'popularity.js'),'utf8');
const card=()=>html.match(/<article[^>]*id="dj-seogwang-gem"[^>]*>[\s\S]*?<\/article>/)?.[0];
test('game 13 is a playable cabinet with an unblocked gem start link and current art',()=>{
 const c=card();assert.ok(c);assert.doesNotMatch(c,/출시예정|sta-coming|disabled/);
 assert.match(c,/<a[^>]*arcade-gem-start[^>]*href="\.\.\/dj-seogwang-gem\/"[^>]*>/);
 assert.match(c,/시작하기/);assert.match(c,/dj-seogwang-gem-official\.webp/);
 assert.match(c,/data-spotlight-poster="\.\/art\/dj-seogwang-gem-portrait\.webp"/);
 assert.ok(fs.existsSync(path.join(__dirname,'art/dj-seogwang-gem-official.webp')));
 assert.ok(fs.existsSync(path.join(__dirname,'art/dj-seogwang-gem-portrait.webp')));
});
test('game 13 becomes the newest release without dropping 14 from popularity or links',()=>{
 assert.match(html,/<div data-new="13"><a[^>]*href="\.\.\/dj-seogwang-gem\/"[\s\S]*?DJ서광비트Gem/);
 assert.match(pop,/\[13,"dj-seogwang-gem"\]/);assert.match(pop,/\[14,"seogwang-bungeoppang-tycoon"\]/);
 assert.match(html,/href="\.\.\/bungeoppang\/"[^>]*>플레이하기/);
});
test('release retains search-engine noindex, removes misleading test-only description and preserves personal-project notice',()=>{
 const page=fs.readFileSync(path.join(__dirname,'../dj-seogwang-gem/index.html'),'utf8');
 assert.match(page,/<meta name="robots" content="noindex, nofollow">/);
 assert.doesNotMatch(page,/비공개 테스트/);
 assert.match(page,/서울관광고 정식 서비스 아님/);
 assert.match(html,/@media\(prefers-reduced-motion:reduce\)\{#dj-seogwang-gem \.arcade-gem-start/);
});
