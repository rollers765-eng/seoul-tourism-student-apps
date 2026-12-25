const test = require('node:test'), assert = require('node:assert/strict');
const {average} = require('./turbulence-bot.cjs'), Venues = require('../turbulence/js/venues.js');
for (const venue of Venues.list) {
  const at = level => average(venue, level);
  test(venue.name + ': 가만히 있는 것이 서툰 조작보다 유리하지 않다', () => assert.ok(at('idle').score < at('clumsy').score, JSON.stringify([at('idle'), at('clumsy')])));
  test(venue.name + ': 초보는 8건 이상 전달하고 쏟기도 한다', () => { const a = at('novice'); assert.ok(a.least >= 8 && a.spilled >= 1, JSON.stringify(a)); });
  test(venue.name + ': 잘할수록 점수가 뚜렷이 오른다', () => assert.ok(at('good').score > at('novice').score * 2));
}
