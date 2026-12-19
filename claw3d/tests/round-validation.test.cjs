'use strict';
// Requires @electric-sql/pglite 0.3.15 (installed separately; no runtime dependency).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const { pgcrypto } = require('@electric-sql/pglite/contrib/pgcrypto');

const dir = path.join(__dirname, '..', '..', 'supabase', 'migrations');
const base = fs.readFileSync(path.join(dir, '20261215180000_claw3d_leaderboard.sql'), 'utf8')
  // Match the running schema's SQL special forms, which are not namespace-qualified functions.
  .replace(/pg_catalog\.(coalesce|greatest|least)\(/gi, '$1(');
const patch = fs.readdirSync(dir).find((name) => name.endsWith('_claw3d_round_validation.sql'));

test('preserves prior totals and accepts ordinary five-attempt records once', async (t) => {
  const db = new PGlite({ extensions: { pgcrypto } });
  t.after(() => db.close());
  await db.exec('create role anon; create role authenticated; create schema extensions;');
  await db.exec(base);
  const token = 'a'.repeat(64);
  const submit = async (id, caught, attempts, kinds) => (await db.query(
    'select public.claw3d_submit_round($1, $2, $3, $4, $5, $6) as result',
    [token, '00000000-0000-0000-0000-' + String(id).padStart(12, '0'), 'LocalClaw', caught, attempts, kinds],
  )).rows[0].result;
  assert.equal((await submit(1, 9, 5, 9)).reason, 'created');
  if (patch) await db.exec(fs.readFileSync(path.join(dir, patch), 'utf8'));
  await db.exec('set role anon;');
  for (const [index, caught, attempts, kinds] of [
    [2, 4, 6, 9], [3, 13, 5, 9], [4, 2, 5, 11], [5, 0, null, 9],
  ]) assert.equal((await submit(index, caught, attempts, kinds)).reason, 'invalid_round');
  assert.equal((await submit(1, 9, 5, 9)).reason, 'duplicate');
  assert.equal((await submit(6, 0, 5, 9)).reason, 'too_fast');
  await db.exec("reset role; update claw3d_public.rounds set created_at = now() - interval '13 seconds'; set role anon;");
  const result = await submit(6, 0, 5, 9);
  assert.equal(result.reason, 'created');
  assert.equal(result.player.dollsTotal, 9);
  assert.equal(result.player.rounds, 2);
  assert.equal(result.player.attempts, 10);
  await db.exec("reset role; update claw3d_public.rounds set created_at = now() - interval '13 seconds'; set role anon;");
  const boundary = await submit(7, 12, 5, 10);
  assert.equal(boundary.reason, 'created');
  assert.equal(boundary.player.dollsTotal, 21);
  assert.equal(boundary.player.bestRound, 12);
});
