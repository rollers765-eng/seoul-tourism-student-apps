// 로비, 공유 문구, 게임 안 제목이 한 이름을 쓴다
const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');const {join}=require('node:path');
const read=f=>readFileSync(join(__dirname,'..',f),'utf8');
test('1번 블록 탑은 어디서나 「60초 블록 탑 : 리뉴얼」로 보인다',()=>{
 const game=read('block-tower-2/index.html'),lobby=read('arcade/index.html');
 assert.match(game,/<title>60초 블록 탑 : 리뉴얼<\/title>/);assert.match(game,/id="bt2Title"[^>]*>60초 블록 탑 <em>: 리뉴얼<\/em>/);
 assert.match(game,/id="bt2RankTitle">60초 블록 탑 : 리뉴얼 · 주간 랭킹/);assert.doesNotMatch(game,/블록 탑 2(?!인)/);
 assert.match(lobby,/<h2>60초 블록 탑 : 리뉴얼<\/h2>/);assert.match(lobby,/tower2:\{name:'60초 블록 탑 : 리뉴얼'/);
});
