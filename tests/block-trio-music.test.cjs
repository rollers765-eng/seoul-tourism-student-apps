const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {BT, dir} = require('./block-trio-load.cjs');
new Function('window', fs.readFileSync(path.join(dir, 'js/music.js'), 'utf8'))({BT});
test('게임마다 한 곡이고 모든 마디가 8칸이다', () => {
  assert.deepEqual(Object.keys(BT.TRACKS), ['luggage', 'friends', 'fruit']);
  for (const [name, t] of Object.entries(BT.TRACKS)) for (const part of Object.values(t.parts)) { assert.equal(part.length, 8, name); for (const [, line] of part) { assert.equal(line.split(' ').length, 8, line); assert.notEqual(line[0], '.'); } }
});
test('센박의 가락은 화음 안의 음이다', () => { for (const name of Object.keys(BT.TRACKS)) for (const b of BT.score(name).bars) for (const n of b.notes) if (n.at % 4 === 0) assert.ok(b.chord.tones.includes(n.n % 12), `${name} ${n.n} ${b.chord.tones}`); });
test('가락이 듣기 편한 높이에 있고 한 번에 크게 뛰지 않는다', () => { for (const name of Object.keys(BT.TRACKS)) { const all = BT.score(name).bars.flatMap(b => b.notes.map(n => n.n)); assert.ok(Math.min(...all) >= 67 && Math.max(...all) <= 86, name); all.slice(1).forEach((n, i) => assert.ok(Math.abs(n - all[i]) <= 14, `${name} ${all[i]}→${n}`)); } });
test('한 바퀴가 1분을 넘어 금방 되풀이되지 않는다', () => { for (const name of Object.keys(BT.TRACKS)) { const s = BT.score(name); assert.ok(s.bars.length * 240 / s.bpm > 60, name); } });
