begin;

-- Validate only new submissions. This migration does not rewrite or reset stored records.
-- Keep the RPC signature, grants, and retry interval unchanged for already-open clients.
create or replace function public.claw3d_submit_round(
  p_token text,
  p_round_id uuid,
  p_nickname text,
  p_caught integer,
  p_attempts integer,
  p_kinds integer
) returns json
language plpgsql security definer set search_path = ''
as $$
declare
  v_nick text := pg_catalog.btrim(coalesce(p_nickname, ''));
  v_hash bytea;
  v_player claw3d_public.players%rowtype;
begin
  if not claw3d_public.valid_token(p_token) then
    return pg_catalog.json_build_object('ok', false, 'reason', 'invalid_token');
  end if;
  if not claw3d_public.valid_nickname(v_nick) then
    return pg_catalog.json_build_object('ok', false, 'reason', 'invalid_nickname');
  end if;
  if p_round_id is null then
    return pg_catalog.json_build_object('ok', false, 'reason', 'invalid_round');
  end if;
  -- Normal play completes exactly five attempts; the cabinet has ten collectible kinds.
  if p_attempts is distinct from 5
     or p_caught is null or p_caught < 0 or p_caught > 12
     or p_kinds is null or p_kinds < 0 or p_kinds > 10 then
    return pg_catalog.json_build_object('ok', false, 'reason', 'invalid_round');
  end if;

  v_hash := extensions.digest(p_token, 'sha256');
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_token, 0));

  select * into v_player from claw3d_public.players where owner_token_hash = v_hash for update;
  if not found then
    begin
      insert into claw3d_public.players (nickname, owner_token_hash)
      values (v_nick, v_hash)
      returning * into v_player;
    exception when unique_violation then
      return pg_catalog.json_build_object('ok', false, 'reason', 'nickname_in_use');
    end;
  elsif v_player.nickname <> v_nick then
    begin
      update claw3d_public.players
        set nickname = v_nick, updated_at = pg_catalog.now()
        where id = v_player.id
        returning * into v_player;
    exception when unique_violation then
      return pg_catalog.json_build_object('ok', false, 'reason', 'nickname_in_use');
    end;
  end if;

  -- 같은 판을 다시 올리면(전송 실패 후 재시도) 누적을 두 번 더하지 않는다
  if exists (select 1 from claw3d_public.rounds where round_id = p_round_id) then
    return pg_catalog.json_build_object('ok', true, 'reason', 'duplicate',
      'player', claw3d_public.player_json(v_player, claw3d_public.rank_of(v_player)));
  end if;

  -- This is a submission throttle, not a measure of play time. Keep it aligned with rank.js retries.
  if exists (
    select 1 from claw3d_public.rounds r
    where r.player_id = v_player.id
      and r.created_at > pg_catalog.now() - interval '12 seconds'
  ) then
    return pg_catalog.json_build_object('ok', false, 'reason', 'too_fast');
  end if;

  insert into claw3d_public.rounds (round_id, player_id, caught, attempts, kinds)
  values (p_round_id, v_player.id, p_caught, p_attempts, p_kinds);

  update claw3d_public.players
    set dolls_total = dolls_total + p_caught,
        rounds_played = rounds_played + 1,
        attempts_total = attempts_total + p_attempts,
        best_round = greatest(best_round, p_caught),
        updated_at = pg_catalog.now()
    where id = v_player.id
    returning * into v_player;

  return pg_catalog.json_build_object('ok', true, 'reason', 'created',
    'player', claw3d_public.player_json(v_player, claw3d_public.rank_of(v_player)));
end;
$$;

commit;
