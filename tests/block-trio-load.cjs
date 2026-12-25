// 브라우저용 파일을 상위 폴더 설정과 관계없이 그대로 읽어 온다.
const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '../block-trio');
const run = file => { const m = {exports: {}}; new Function('module', 'exports', fs.readFileSync(path.join(dir, file), 'utf8')).call(m.exports, m, m.exports); return m.exports; };
run('js/core.js'); const BT = globalThis.BT; for (const f of ['luggage', 'friends', 'circles', 'fruit']) run(`js/${f}.js`);
module.exports = {BT, dir, run};
