const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {dir} = require('./block-trio-load.cjs'), read = f => fs.readFileSync(path.join(dir, f), 'utf8'), html = read('index.html'), js = fs.readdirSync(path.join(dir, 'js'));
test('3D 라이브러리는 첫 화면에서 받지 않는다', () => { assert.doesNotMatch(html, /three|draw-fruit/); assert.match(read('js/app.js'), /vendor\/three\.min\.js/); });
test('첫 화면은 500KB 이하', () => { const files = ['index.html', ...[...html.matchAll(/(?:src|href)="((?:js|style)[^"?]*)/g)].map(m => m[1])]; assert.ok(files.length > 9); assert.ok(files.reduce((s, f) => s + fs.statSync(path.join(dir, f)).size, 0) < 500 * 1024); });
test('쓰지 않기로 한 이름이 없다', () => { for (const f of ['index.html', 'style.css', ...js.map(f => 'js/' + f)]) assert.doesNotMatch(read(f), /테트리스|tetris/i, f); });
test('오래된 브라우저에 없는 문법을 쓰지 않는다', () => { for (const f of js) assert.doesNotMatch(read('js/' + f), /\.(at|findLast|toSorted)\(-?\d|\.(findLast|toSorted)\(|structuredClone/, f); });
test('저장소가 막혀도 멈추지 않는다', () => { for (const f of js) for (const line of read('js/' + f).split('\n')) if (/localStorage/.test(line)) for (const m of line.matchAll(/localStorage/g)) assert.match(line.slice(0, m.index), /try \{[^}]*$/); });
test('화면에 있는 id를 모두 갖췄다', () => { for (const [, id] of read('js/app.js').matchAll(/\$\('(\w+)'\)/g)) assert.match(html, new RegExp(`id="${id}"`), id); });
test('화면 버튼은 기본으로 꺼져 있고, 다섯 버튼에 이름과 동작이 있다', () => {
  assert.match(read('js/app.js'), /buttons: false/); assert.match(html, /id="pad" hidden/); const pads = [...html.matchAll(/data-pad="(\w+)" aria-label="[^"]+"/g)].map(m => m[1]); assert.deepEqual(pads, ['left', 'right', 'turn', 'soft', 'drop']);
  const act = read('js/app.js').match(/const act = \{([^\n]*)\}\[b\.dataset\.pad\]/)[1]; for (const p of pads) assert.match(act, new RegExp(p + ':'));
});
