const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const at = f => path.join(__dirname, '..', f), read = f => fs.readFileSync(at(f), 'utf8'), lobby = read('arcade/index.html'), page = read('block-trio/index.html');
const card = lobby.match(/<article[^>]*id="seogwang-block-trio"[\s\S]*?<\/article>/)[0];
test('16번 카드와 NEW', () => {
  assert.match(card, /<a[^>]*str-release-play[^>]*href="\.\.\/block-trio\/"/); assert.match(card, /<h2[^>]*>서광 블록 삼총사<\/h2>/); assert.match(card, /alt="[^"]{8,}"/); assert.match(lobby, /CARTRIDGE 16/);
  assert.equal(lobby.match(/data-new="/g).length, 1); assert.match(lobby, /data-new="16"><a[^>]*href="\.\.\/block-trio\/"[\s\S]{0,300}서광 블록 삼총사/); assert.match(page, /href="\.\.\/arcade\/#seogwang-block-trio"/);
  const art = 'arcade/' + card.match(/<img src="\.\/(art\/[^"]+)"/)[1]; assert.ok(fs.statSync(at(art)).size < 200 * 1024);
});
test('인기 집계에서 세 게임을 16번 하나로 센다', () => { assert.equal(card.match(/<a /g).length, 1); assert.equal(read('arcade/popularity.js').match(/seogwang-block-trio/g).length, 1); });
test('로비의 내 최고는 게임이 남긴 값을 읽는다', () => { assert.match(card, /id="trioLobbyBest"/); assert.match(lobby, /blockTrio\.v1\.best\./); assert.match(read('block-trio/js/app.js'), /'blockTrio\.v1\.'/); });
test('이용 집계 arcade-16이 페이지와 경로표에 있다', () => { assert.match(page, /data-usage-app="arcade-16" defer/); assert.equal(JSON.parse(read('docs/student-usage-routes.json'))['block-trio/index.html'], 'arcade-16'); });
test('바깥 주소는 순위 서버 하나만 쓴다', () => {
  for (const f of ['index.html', 'style.css', ...fs.readdirSync(at('block-trio/js')).map(f => 'js/' + f)]) assert.deepEqual((read('block-trio/' + f).replace(/http:\/\/www\.w3\.org\/\S*/g, '').match(/(?:https?:)\/\/[a-z0-9-]+\.[a-z0-9.-]+/gi) || []).filter(u => !(f === 'js/rank.js' && u === 'https://tstjreubarmklckjhelv.supabase.co')), [], f);
});
