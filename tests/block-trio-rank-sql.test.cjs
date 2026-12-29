const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), {pathToFileURL} = require('node:url');
const {BT, run} = require('./block-trio-load.cjs'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); run('js/rank.js');
const sql = read('supabase/migrations/20261227090000_block_trio_rank.sql'), wide = read('supabase/migrations/20261227091000_arcade_game16.sql');
test('공개 함수는 넷이고 모두 정의자 권한과 빈 search_path를 쓴다', () => {
  assert.deepEqual([...sql.matchAll(/create function public\.(\w+)/g)].map(m => m[1]).sort(), ['block_trio_board', 'block_trio_start', 'block_trio_submit', 'block_trio_tops']);
  const heads = sql.match(/create function [\s\S]*?as \$\$/g); for (const h of heads) assert.match(h, /set search_path = ''/, h); for (const h of heads.filter(h => h.includes('public.'))) assert.match(h, /security definer/, h);
});
test('기존 게임의 표와 함수를 건드리지 않는다', () => { assert.doesNotMatch(sql, /turbulence|claw|snowbattle|arcade_popularity|sths_usage|drop |alter table (?!block_trio_private\.)/i); assert.doesNotMatch(sql, /create or replace/i); });
test('금칙어와 유효 시간이 게임과 같다', () => {
  const list = [...sql.match(/array\[([\s\S]*?)\]\) as w/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]); assert.deepEqual(list, BT.Rank.BANNED);
  const turb = [...read('turbulence/js/rank.js').match(/BANNED = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]); assert.deepEqual(BT.Rank.BANNED, turb); assert.equal(BT.Rank.EXPIRE, 2 * 3600e3); assert.match(sql, /interval '2 hours'/);
});
test('16번 집계는 범위만 넓힌다', () => {
  assert.match(wide, /check \(game between 1 and 16\)/); assert.match(wide, /where p_game between 1 and 16/); assert.doesNotMatch(wide, /\b(truncate|drop table|delete from)\b/i);
  const ids = s => s.match(/not in \(([^)]*)\)/)[1].match(/'[^']+'/g), old = ids(read('supabase/migrations/20261226091000_arcade_game15.sql')); assert.deepEqual(ids(wide).filter(i => !old.includes(i)), ["'arcade-16'"]); assert.deepEqual(old.filter(i => !ids(wide).includes(i)), []);
});
// PGLITE=<@electric-sql/pglite가 있는 폴더> 로 실행하면 임시 데이터베이스에서 SQL 시험까지 돌린다.
const skip = process.env.PGLITE ? false : 'PGLITE가 없어 건너뜀', lib = f => import(pathToFileURL(path.join(process.env.PGLITE, f)));
test('임시 데이터베이스에서 순위 시험', {skip}, async () => {
  const {PGlite} = await lib('dist/index.js'), {pgcrypto} = await lib('dist/contrib/pgcrypto.js'), db = await PGlite.create({extensions: {pgcrypto}}); let ok = 0;
  await db.exec('create schema extensions; create extension pgcrypto with schema extensions; create role anon; create role authenticated;');
  // 15번이 먼저 있는 실제 순서대로 적용한다.
  await db.exec(read('supabase/migrations/20261226090000_turbulence_rank.sql')); await db.exec(sql); // 누적 순위로 바꾼 뒤의 규칙을 시험한다. 다른 게임 함수도 함께 든 파일이라 16번 부분만 골라 적용한다.
  await db.exec(read('supabase/migrations/20261230000100_arcade_alltime_rank.sql').split('16번 블록 삼총사')[1].replace(/^.*\n/, '')); await db.exec(read('tests/block-trio-rank.sql'), {onNotice: n => { if (/^ok /.test(n.message)) ok++; }}); await db.close(); assert.ok(ok >= 55, String(ok));
});
test('임시 데이터베이스에서 16번 집계를 넓혀도 쌓인 숫자가 남는다', {skip}, async () => {
  const {PGlite} = await lib('dist/index.js'), db = await PGlite.create(); await db.exec('create role anon; create role authenticated;');
  for (const f of ['arcade/sql/arcade-popularity-v1.sql', 'supabase/migrations/20261223143000_sths_usage_aggregate.sql', 'supabase/migrations/20261226091000_arcade_game15.sql']) await db.exec(read(f));
  const use = id => db.exec(`set role anon; insert into public.sths_usage_ping_v1 values ('${id}',1,2,3); select public.arcade_launch_v1(${Number(id.slice(-2))}); reset role;`);
  const seen = async () => [(await db.query('select game, launches::int from public.arcade_top_v1() order by game')).rows.map(r => r.game + ':' + r.launches).join(), (await db.query('select app, views::int from sths_usage.hourly order by app')).rows.map(r => r.app + ':' + r.views).join()];
  await use('arcade-15'); await use('arcade-16'); assert.deepEqual(await seen(), ['15:1', 'arcade-15:1']);
  await db.exec(wide); for (const id of ['arcade-15', 'arcade-16', 'arcade-17']) await use(id); assert.deepEqual(await seen(), ['15:2,16:1', 'arcade-15:2,arcade-16:1']); await db.close();
});
