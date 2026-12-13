-- Run on a disposable local database with Supabase-like roles (anon, authenticated).
\set ON_ERROR_STOP on
\ir ../supabase/migrations/20261207000100_blast2_leaderboard.sql
\ir ../supabase/migrations/20261209000100_blast2_owned_score.sql

begin;
DO $$
declare
  response json;
  original_id bigint;
  original_time timestamptz;
  rank_before bigint;
  rank_after bigint;
  original_count bigint;
begin
  if pg_catalog.has_table_privilege('anon', 'blast2_public.scores', 'SELECT')
     or pg_catalog.has_table_privilege('anon', 'blast2_public.scores', 'UPDATE')
     or not pg_catalog.has_function_privilege('anon', 'public.blast2_submit_owned(text,text,text,integer,integer,integer)', 'EXECUTE') then
    raise exception 'unexpected public table or RPC privileges';
  end if;
  -- Seed an upper and lower score to prove that the displayed rank is preserved.
  if not public.blast2_submit('상위테스트', '일반', 30000, 2, 2) then raise exception 'seed failed'; end if;
  if not public.blast2_submit('하위테스트', '일반', 1000, 2, 2) then raise exception 'seed failed'; end if;
  response := public.blast2_submit_owned(repeat('a',64), '소유테스트', '테스트', 12345, 77, 12);
  if response->>'ok' <> 'true' then raise exception 'initial submit failed: %', response; end if;
  select id, created_at into original_id, original_time from blast2_public.scores
    where owner_token_hash = extensions.digest(repeat('a',64), 'sha256');
  select place into rank_before from (
    select nickname, row_number() over () as place from public.blast2_leaderboard(50)
  ) ranked where nickname = '소유테스트';
  if rank_before <> 2 then raise exception 'unexpected rank before rename: %', rank_before; end if;

  -- Identical retries keep one row, even if the old public game had this nickname too.
  if not public.blast2_submit('소유테스트', '일반', 900, 0, 0) then raise exception 'legacy seed failed'; end if;
  response := public.blast2_submit_owned(repeat('a',64), '소유테스트', '다른부서', 12345, 77, 12);
  if response->>'ok' <> 'true' then raise exception 'idempotent retry failed: %', response; end if;
  if (select count(*) from blast2_public.scores where owner_token_hash = extensions.digest(repeat('a',64), 'sha256')) <> 1 then
    raise exception 'retry duplicated owned score';
  end if;

  -- Rename the same row; the values affecting rank never change.
  response := public.blast2_submit_owned(repeat('a',64), '새소유닉', '다른부서', 12345, 77, 12);
  if response->>'ok' <> 'true' then raise exception 'rename failed: %', response; end if;
  if not exists (select 1 from blast2_public.scores where id = original_id and nickname = '새소유닉'
      and score = 12345 and max_combo = 77 and lines = 12 and created_at = original_time) then
    raise exception 'rename changed record identity, score, or time';
  end if;
  select place into rank_after from (
    select nickname, row_number() over () as place from public.blast2_leaderboard(50)
  ) ranked where nickname = '새소유닉';
  if rank_after <> rank_before then raise exception 'rank changed on rename from % to %', rank_before, rank_after; end if;

  -- Cannot replace score or adopt another nickname during an edit.
  response := public.blast2_submit_owned(repeat('a',64), '새소유닉', '테스트', 12346, 77, 12);
  if response->>'reason' <> 'score_immutable' then raise exception 'mutable score'; end if;
  response := public.blast2_submit_owned(repeat('a',64), '상위테스트', '테스트', 12345, 77, 12);
  if response->>'reason' <> 'nickname_in_use' then raise exception 'existing nickname allowed'; end if;
  if not exists (select 1 from blast2_public.scores where id = original_id and nickname = '새소유닉' and score = 12345) then
    raise exception 'rejected call changed original';
  end if;

  -- A different token creates a separate row and cannot modify the original.
  select count(*) into original_count from blast2_public.scores;
  response := public.blast2_submit_owned(repeat('b',64), '다른플레이어', '일반', 12345, 77, 12);
  if response->>'ok' <> 'true' or (select count(*) from blast2_public.scores) <> original_count + 1
     or not exists (select 1 from blast2_public.scores where id = original_id and nickname = '새소유닉') then
    raise exception 'another token changed original';
  end if;
  response := public.blast2_submit_owned(repeat('c',63), '검증테스트', '일반', 1, 0, 0);
  if response->>'reason' <> 'invalid_token' then raise exception 'invalid token allowed'; end if;
  response := public.blast2_submit_owned(repeat('d',64), 'x', '일반', 1, 0, 0);
  if response->>'reason' <> 'invalid_nickname' then raise exception 'invalid nickname allowed'; end if;
  response := public.blast2_submit_owned(repeat('e',64), '검증테스트', '일반', 0, 0, 0);
  if response->>'reason' <> 'invalid_score' then raise exception 'invalid score allowed'; end if;
  response := public.blast2_submit_owned(repeat('f',64), '검증테스트', '일반', 1, 501, 0);
  if response->>'reason' <> 'invalid_max_combo' then raise exception 'invalid combo allowed'; end if;
  response := public.blast2_submit_owned(repeat('0',64), '검증테스트', '일반', 1, 0, 5001);
  if response->>'reason' <> 'invalid_lines' then raise exception 'invalid lines allowed'; end if;
  raise notice 'All ownership, idempotency, rank, and validation tests passed';
end $$;
rollback;
