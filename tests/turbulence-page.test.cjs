const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '../turbulence', f), 'utf8'), html = read('index.html'), css = read('style.css');
const section = name => html.match(new RegExp(`<section data-for="${name}">([\\s\\S]*?)</section>`))[1];
test('알림 글자가 손가락을 가로막지 않는다', () => assert.match(css, /#pops,#cue\{pointer-events:none\}/));
test('3D를 못 여는 화면에도 오락실로 가는 버튼이 있다', () => assert.match(section('unsupported'), /<a class="go" href="\.\.\/arcade\/#turbulence-service">/));
test('음악 세 곡의 만든 사람과 이용 허락을 게임 안에서 밝힌다', () => {
  for (const t of ['Airport Lounge', 'Jazz Brunch', 'Court of the Queen', 'USUAN1100806', 'USUAN1700074', 'USUAN1100728', 'Kevin MacLeod', 'creativecommons.org/licenses/by/4.0/']) assert.ok(section('paused').includes(t), t);
});
test('도감 그림 위에서도 화면을 밀 수 있다', () => assert.match(css, /html\.arcade-touch-page \.guests canvas\{touch-action:pan-y!important\}/));
test('연습 중 처음부터를 누르면 연습을 다시 한다', () => assert.match(section('paused'), /data-start="same"/));
test('오래된 브라우저에 없는 배열 at을 쓰지 않는다', () => { for (const f of fs.readdirSync(path.join(__dirname, '../turbulence/js'))) assert.doesNotMatch(read('js/' + f), /\.(at|findLast|toSorted)\(|structuredClone/, f); });
test('파일을 고치면 버전 번호가 모두 같다', () => assert.equal(new Set([...html.matchAll(/(?:js\/\w+\.js|"style\.css)\?v=(\d+)/g)].map(m => m[1])).size, 1));
test('순위는 누적이라 주마다 비운다는 말이 화면에 없다', () => {
  for (const f of ['index.html', 'js/game.js', 'js/rank.js']) assert.doesNotMatch(read(f), /주간|이번 주|월요일/, f);
  assert.match(section('board'), /누적 순위/);
});
