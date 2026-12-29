const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const sql = () => read('supabase/migrations/20261226090000_turbulence_rank.sql'), alltime = () => read('supabase/migrations/20261229150000_turbulence_alltime.sql');
test('공개 함수는 넷이고 모두 정의자 권한과 빈 search_path를 쓴다', () => {
  assert.deepEqual([...sql().matchAll(/create function public\.(\w+)/g)].map(m => m[1]).sort(), ['turbulence_board', 'turbulence_depts', 'turbulence_start', 'turbulence_submit']);
  const heads = sql().match(/create function [\s\S]*?as \$\$/g); for (const h of heads) assert.match(h, /set search_path\s*=\s*''/, h); for (const h of heads.filter(h => h.includes('public.'))) assert.match(h, /security definer/, h);
});
test('누적 순위로 바꿔도 공개 함수의 이름과 인자가 같고 표와 기록은 건드리지 않는다', () => {
  const heads = [...alltime().matchAll(/create or replace function (public\.\w+\([\s\S]*?\) returns jsonb\nlanguage [\s\S]*?as \$\$)/g)].map(m => m[1]); assert.equal(heads.length, 2);
  for (const h of heads) assert.ok(sql().includes('create function ' + h), h);
  assert.doesNotMatch(alltime(), /\b(drop|truncate|delete from|alter table)\b/i); assert.match(alltime(), /revoke all on turbulence_private\.bests, turbulence_private\.homes from public, anon, authenticated/);
});
test('표 직접 권한을 회수하고 RLS를 켠다', () => {
  for (const t of ['tickets', 'players', 'weekly_dept', 'scores']) assert.match(sql(), new RegExp(`alter table turbulence_private\\.${t} enable row level security`));
  assert.match(sql(), /revoke all on all tables in schema turbulence_private from public, anon, authenticated/); assert.match(sql(), /revoke all on schema turbulence_private from public, anon, authenticated/);
});
test('상한값과 금칙어가 게임과 같다', () => {
  assert.match(sql(), /between 1 and 22500/); assert.match(sql(), /between 1 and 25/); assert.match(sql(), /interval '75 seconds'/); assert.match(sql(), /interval '30 minutes'/);
  const list = [...sql().match(/array\[([\s\S]*?)\]\) as w/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]); assert.deepEqual(list, require('../turbulence/js/rank.js').BANNED);
});
// PGLITE=<@electric-sql/pglite가 있는 폴더> 로 실행하면 임시 데이터베이스에서 SQL 시험까지 돌린다.
test('임시 데이터베이스에서 SQL 시험', {skip: process.env.PGLITE ? false : 'PGLITE가 없어 건너뜀'}, async () => {
  const {PGlite} = await import(require('node:url').pathToFileURL(path.join(process.env.PGLITE, 'dist/index.js'))), {pgcrypto} = await import(require('node:url').pathToFileURL(path.join(process.env.PGLITE, 'dist/contrib/pgcrypto.js')));
  const db = await PGlite.create({extensions: {pgcrypto}}); let ok = 0;
  await db.exec('create schema extensions; create extension pgcrypto with schema extensions; create role anon; create role authenticated;');
  await db.exec(sql()); await db.exec(alltime()); await db.exec(read('tests/turbulence-rank.sql'), {onNotice: n => { if (/^ok /.test(n.message)) ok++; }}); await db.close(); assert.ok(ok >= 80, String(ok));
});
test('임시 데이터베이스에서 15번 집계를 넓혀도 쌓인 숫자가 남는다', {skip: process.env.PGLITE ? false : 'PGLITE가 없어 건너뜀'}, async () => {
  const {PGlite} = await import(require('node:url').pathToFileURL(path.join(process.env.PGLITE, 'dist/index.js'))), db = await PGlite.create();
  await db.exec('create role anon; create role authenticated;'); await db.exec(read('arcade/sql/arcade-popularity-v1.sql')); await db.exec(read('supabase/migrations/20261223143000_sths_usage_aggregate.sql'));
  const use = id => db.exec(`set role anon; insert into public.sths_usage_ping_v1 values ('${id}',1,2,3); select public.arcade_launch_v1(${Number(id.slice(-2))}); reset role;`);
  const seen = async () => [(await db.query('select game, launches::int from public.arcade_top_v1() order by game')).rows.map(r => r.game + ':' + r.launches).join(), (await db.query('select app, views::int from sths_usage.hourly order by app')).rows.map(r => r.app + ':' + r.views).join()];
  await use('arcade-14'); await use('arcade-15'); assert.deepEqual(await seen(), ['14:1', 'arcade-14:1']);
  await db.exec(read('supabase/migrations/20261226091000_arcade_game15.sql')); await use('arcade-14'); await use('arcade-15'); await use('arcade-16');
  assert.deepEqual(await seen(), ['14:2,15:1', 'arcade-14:2,arcade-15:1']); await db.close();
});
