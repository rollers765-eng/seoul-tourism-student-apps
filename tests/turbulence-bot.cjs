// 사람처럼 늦게 보고 조금 거칠게 조작하는 연습 상대. 난이도 시험에만 쓴다.
const Rules = require('../turbulence/js/rules.js');
const LEVELS = {
  idle: null,
  clumsy: {delay: 24, near: .6, slow: .15, lean: .3, shake: .6},
  novice: {delay: 20, near: .6, slow: .3, lean: .6, shake: .4},
  regular: {delay: 12, near: .7, slow: .4, lean: .85, shake: .22},
  good: {delay: 9, near: .8, slow: .5, lean: 1, shake: .1},
};
function play(venue, seed, level) {
  const r = Rules.createRound({venue, seed}), b = LEVELS[level], late = [];
  let s = seed, jx = 0, jz = 0;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647 - .5;
  while (!r.done) {
    if (!b) { Rules.step(r, {x: 0, z: 0, active: false}); continue; }
    let x = 0, z = 0, sum = 0;
    for (const i of r.tray.items) if (i.state === 'on') {
      const w = .2 + Math.max(Math.abs(i.x), Math.abs(i.z) / .65) ** 4 * 4;
      sum += w; x -= w * (b.near * i.x * .6 + b.slow * i.vx); z -= w * (b.near * i.z * .6 + b.slow * i.vz);
    }
    if (sum) { x /= sum; z /= sum; }
    // 1초도 안 되는 흔들림은 보고 따라갈 수 없으니, 긴 흔들림에만 버틴다.
    if (r.sway && r.sway.last > 1) { x -= r.force.x / 3 * b.lean; z -= r.force.z / 3 * b.lean; }
    if (r.n % 15 === 0) { jx = rnd() * b.shake; jz = rnd() * b.shake; }
    late.push([x + jx, z + jz]);
    const [a, c] = late.length > b.delay ? late.shift() : [0, 0];
    Rules.step(r, {x: a, z: c, active: Math.hypot(a, c) >= .08});
  }
  return r;
}
function average(venue, level, games = 40) {
  const all = Array.from({length: games}, (_, i) => play(venue, (i + 1) * 77, level));
  const mean = key => all.reduce((t, r) => t + r[key], 0) / games;
  return {score: mean('score'), delivered: mean('delivered'), spilled: mean('spilled'), least: Math.min(...all.map(r => r.delivered))};
}
module.exports = {play, average};
