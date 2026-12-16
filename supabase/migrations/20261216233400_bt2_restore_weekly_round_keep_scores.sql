create or replace function public.bt2_weekly_start(
  p_player uuid,
  p_seed bigint,
  p_expires_at timestamptz
)
returns table (round_id uuid, week_start date, issued_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_kst timestamp := v_now at time zone 'Asia/Seoul';
  v_week date := v_kst::date - (extract(isodow from v_kst)::integer - 1);
  v_round uuid;
begin
  if p_player is null or p_seed is null or p_seed < 1 or p_seed > 4294967295 then
    raise exception 'invalid round request';
  end if;
  if p_expires_at <= v_now + interval '1 minute' or p_expires_at > v_now + interval '31 minutes' then
    raise exception 'invalid expiry';
  end if;

  delete from block_tower_2_private.rounds
   where expires_at < v_now - interval '7 days'
      or used_at < v_now - interval '30 days';
  -- Do not delete leaderboard records while issuing a round.

  insert into block_tower_2_private.rounds (player_id, week_start, seed, issued_at, expires_at)
  values (p_player, v_week, p_seed, v_now, p_expires_at)
  returning block_tower_2_private.rounds.round_id into v_round;

  round_id := v_round;
  week_start := v_week;
  issued_at := v_now;
  return next;
end;
$$;
