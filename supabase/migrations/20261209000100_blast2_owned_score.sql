begin;

-- digest() is provided by pgcrypto. Keep the extension in the conventional
-- Supabase extensions schema and never persist the bearer token itself.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

alter table blast2_public.scores
  add column if not exists owner_token_hash bytea;

create unique index if not exists blast2_scores_owner_token_hash_uq
  on blast2_public.scores (owner_token_hash)
  where owner_token_hash is not null;

create or replace function public.blast2_submit_owned(
  p_token text,
  p_nickname text,
  p_dept text,
  p_score integer,
  p_max_combo integer,
  p_lines integer
) returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := p_token;
  v_nickname text := pg_catalog.btrim(coalesce(p_nickname, ''));
  v_dept text := pg_catalog.btrim(coalesce(p_dept, ''));
  v_token_hash bytea;
  v_existing blast2_public.scores%rowtype;
  v_conflict boolean;
begin
  -- Tokens are client-generated 64-character bearer secrets. Rejecting all
  -- whitespace also prevents visually ambiguous values from being submitted.
  if v_token is null or pg_catalog.char_length(v_token) <> 64
     or v_token ~ '[[:space:]]' then
    return pg_catalog.json_build_object('ok', false, 'reason', 'invalid_token');
  end if;
  if v_nickname = '' or pg_catalog.char_length(v_nickname) < 2
     or pg_catalog.char_length(v_nickname) > 10
     or v_nickname !~ '^[가-힣a-zA-Z0-9]+$' then
    return pg_catalog.json_build_object('ok', false, 'reason', 'invalid_nickname');
  end if;
  if v_dept = '' then
    v_dept := '일반';
  elsif pg_catalog.char_length(v_dept) > 20 then
    return pg_catalog.json_build_object('ok', false, 'reason', 'invalid_dept');
  end if;
  if p_score is null or p_score < 1 or p_score > 5000000 then
    return pg_catalog.json_build_object('ok', false, 'reason', 'invalid_score');
  end if;
  if p_max_combo is null or p_max_combo < 0 or p_max_combo > 500 then
    return pg_catalog.json_build_object('ok', false, 'reason', 'invalid_max_combo');
  end if;
  if p_lines is null or p_lines < 0 or p_lines > 5000 then
    return pg_catalog.json_build_object('ok', false, 'reason', 'invalid_lines');
  end if;

  v_token_hash := extensions.digest(v_token, 'sha256');

  -- Serialize operations for the same nickname. This is not a uniqueness
  -- rule: first submissions intentionally remain compatible with legacy rows.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_nickname, 0)
  );

  select s.* into v_existing
  from blast2_public.scores as s
  where s.owner_token_hash = v_token_hash
  for update;

  if found then
    -- A retry may only change the display nickname. All score facts and the
    -- original timestamp remain untouched; department is deliberately ignored.
    if v_existing.nickname <> v_nickname and exists (
      select 1
      from blast2_public.scores as other
      where other.nickname = v_nickname
        and other.id <> v_existing.id
    ) then
      return pg_catalog.json_build_object('ok', false, 'reason', 'nickname_in_use');
    end if;

    if v_existing.score <> p_score
       or v_existing.max_combo <> p_max_combo
       or v_existing.lines <> p_lines then
      return pg_catalog.json_build_object('ok', false, 'reason', 'score_immutable');
    end if;

    if v_existing.nickname <> v_nickname then
      update blast2_public.scores
      set nickname = v_nickname
      where id = v_existing.id;
    end if;

    return pg_catalog.json_build_object('ok', true, 'reason', 'updated_nickname');
  end if;

  insert into blast2_public.scores
    (nickname, dept, score, max_combo, lines, owner_token_hash)
  values
    (v_nickname, v_dept, p_score, p_max_combo, p_lines, v_token_hash);

  return pg_catalog.json_build_object('ok', true, 'reason', 'created');
exception
  when unique_violation then
    -- Covers a concurrent token submission without exposing token material.
    return pg_catalog.json_build_object('ok', false, 'reason', 'submission_conflict');
end;
$$;

revoke all on function public.blast2_submit_owned(text,text,text,integer,integer,integer)
  from public, anon, authenticated;
grant execute on function public.blast2_submit_owned(text,text,text,integer,integer,integer)
  to anon, authenticated;

commit;
