const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const at = f => path.join(__dirname, '..', f), read = f => fs.readFileSync(at(f), 'utf8');
const sql = () => read('supabase/migrations/20261226091000_arcade_game15.sql'), page = () => read('turbulence/index.html'), lobby = read('arcade/index.html');
const card = id => lobby.match(new RegExp(`<article[^>]*id="${id}"[\\s\\S]*?</article>`))?.[0] || '';
test('15번 카드와 NEW', () => {
  const c = card('turbulence-service'); assert.match(c, /<a[^>]*str-release-play[^>]*href="\.\.\/turbulence\/"/); assert.match(c, /<h2[^>]*>난기류 서비스<\/h2>/);
  const art = c.match(/<img src="\.\/(art\/[^"]+)"/)[1]; assert.ok(fs.existsSync(at('arcade/' + art)), art); assert.match(c, /alt="[^"]{8,}"/);
  assert.equal(lobby.match(/data-new="/g).length, 1); assert.match(lobby, /data-new="15"><a[^>]*href="\.\.\/turbulence\/"[\s\S]{0,300}난기류 서비스/); assert.match(lobby, /CARTRIDGE 15/);
  assert.match(page(), /href="\.\.\/arcade\/#turbulence-service"/);
});
test('로비의 내 최고는 게임이 남긴 값을 읽는다', () => { assert.match(lobby, /turbLobbyBest/); assert.match(lobby, /turbulence\.v1\.progress/); });
test('인기 집계에 [15,"turbulence-service"]', () => assert.match(read('arcade/popularity.js'), /\[15,"turbulence-service"\]/));
test('1~14번 카드와 링크가 그대로 있다', () => {
  const cards = {'seoul-tour-racing': 'str', 'seoul-tour-airport': 'sta', 'watdaga-soft-cone': 'soft-cone', 'asset-moa-blast-2': 'asset-moa-blast-2', 'snowbattle-seogwang': 'snowbattle', 'claw-machine-3d': 'claw3d', 'playground-territory': 'field', 'seogwang-skyrun': 'skyrun', 'seogwang-beat': 'beat', 'ez2-seogwang-beat-g': 'ez2-g', 'dj-seogwang-gem': 'dj-seogwang-gem', 'seogwang-bungeoppang-tycoon': 'bungeoppang'};
  for (const [id, dir] of Object.entries(cards)) assert.match(card(id), new RegExp(`href="\\.\\./${dir}/`), id);
  assert.ok(card('featured-block-tower-2')); assert.match(card('anipangpanggo'), /id="popEnter"/);
});
test('이용 집계 arcade-15가 페이지, 경로표, SQL에 모두 있다', () => {
  assert.match(page(), /data-usage-app="arcade-15" defer/); assert.equal(JSON.parse(read('docs/student-usage-routes.json'))['turbulence/index.html'], 'arcade-15'); assert.match(sql(), /'arcade-15'/);
});
test('SQL은 범위만 넓히고 기존 집계를 지우지 않는다', () => {
  assert.match(sql(), /check \(game between 1 and 15\)/); assert.match(sql(), /where p_game between 1 and 15/); assert.doesNotMatch(sql(), /\b(truncate|drop table|delete from)\b/i);
  const ids = s => new Set(s.match(/not in \(([^)]*)\)/)[1].match(/'[^']+'/g)), old = ids(read('supabase/migrations/20261223143000_sths_usage_aggregate.sql')), now = ids(sql());
  assert.deepEqual([...now].filter(i => !old.has(i)), ["'arcade-15'"]); assert.deepEqual([...old].filter(i => !now.has(i)), []);
});
// 음악 출처 링크는 눌러야 열리므로 뺀다.
test('외부 주소를 불러오지 않는다', () => {
  for (const f of ['index.html', 'style.css', ...fs.readdirSync(at('turbulence/js')).map(f => 'js/' + f)]) {
    const urls = (read('turbulence/' + f).replace(/<a href="https:\/\/(?:incompetech\.com|creativecommons\.org)\/[^>]*>/g, '').match(/(?:https?:)?\/\/[a-z0-9-]+\.[a-z0-9.-]+/gi) || []).filter(u => !(f === 'js/rank.js' && u === 'https://tstjreubarmklckjhelv.supabase.co')); assert.deepEqual(urls, [], f);
  }
});
test('첫 화면 파일 합계가 2MB 이하', () => {
  const files = [...page().matchAll(/(?:src|href)="([^"?#]+\.(?:js|css))/g)].map(m => m[1].startsWith('/') ? m[1].replace('/seoul-tourism-student-apps/', '') : path.posix.join('turbulence', m[1]));
  assert.ok(files.length >= 12); const total = files.reduce((n, f) => n + fs.statSync(at(f)).size, fs.statSync(at('turbulence/index.html')).size); assert.ok(total <= 2 * 1024 * 1024, String(total));
});
