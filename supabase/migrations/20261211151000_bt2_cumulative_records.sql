-- Completed solo games, independent of the existing weekly podium.
create table block_tower_2_private.completed_games (
  round_id uuid primary key,
  player_id uuid not null,
  nickname text not null check (char_length(nickname) between 2 and 12),
  score integer not null check (score between 0 and 1000000),
  floors integer not null check (floors between 0 and 1000),
  saved_at timestamptz not null default clock_timestamp(),
  weekly_saved boolean not null default false
);
alter table block_tower_2_private.completed_games enable row level security;
revoke all on block_tower_2_private.completed_games from public, anon, authenticated;
create index bt2_completed_game_player_idx on block_tower_2_private.completed_games (player_id, saved_at desc, round_id);

create function public.bt2_record_completed(p_round_id uuid, p_player uuid, p_nickname text, p_score integer, p_floors integer)
returns jsonb language plpgsql security definer set search_path = '' as $sql$
declare
  v_round block_tower_2_private.rounds%rowtype;
  v_previous block_tower_2_private.completed_games%rowtype;
  v_nick text := btrim(coalesce(p_nickname, ''));
  v_now timestamptz := clock_timestamp();
  v_kst date := (v_now at time zone 'Asia/Seoul')::date;
  v_week date := v_kst - (extract(isodow from v_kst)::integer-1);
  v_weekly jsonb := '{"saved":false}'::jsonb;
  v_weekly_saved boolean := false;
  v_total bigint;
  v_count bigint;
begin
  select * into v_round from block_tower_2_private.rounds
   where round_id=p_round_id and player_id=p_player for update;
  if not found then return jsonb_build_object('saved',false,'reason','round'); end if;
  select * into v_previous from block_tower_2_private.completed_games
   where round_id=p_round_id and player_id=p_player;
  if found then
    v_weekly_saved:=v_previous.weekly_saved;
  else
    if v_round.used_at is not null then return jsonb_build_object('saved',false,'reason','used'); end if;
    if v_round.expires_at<=v_now then return jsonb_build_object('saved',false,'reason','expired'); end if;
    if not public.bt2_weekly_nickname_ok(v_nick) then return jsonb_build_object('saved',false,'reason','nickname'); end if;
    if p_score is null or p_score not between 0 and 1000000 or p_floors is null or p_floors not between 0 and 1000 then
      return jsonb_build_object('saved',false,'reason','score');
    end if;
    if v_round.week_start=v_week and p_score>0 and p_floors>0 then
      v_weekly:=public.bt2_weekly_submit(p_round_id,p_player,v_nick,p_score,p_floors);
      v_weekly_saved:=coalesce((v_weekly->>'saved')::boolean,false);
    end if;
    insert into block_tower_2_private.completed_games(round_id,player_id,nickname,score,floors,weekly_saved)
      values(p_round_id,p_player,v_nick,p_score,p_floors,v_weekly_saved);
    update block_tower_2_private.rounds set used_at=coalesce(used_at,v_now) where round_id=p_round_id;
  end if;
  select count(*), sum(score) into v_count,v_total
    from block_tower_2_private.completed_games where player_id=p_player;
  return jsonb_build_object('saved',true,'played',v_count,'total',v_total,'weekly_saved',v_weekly_saved);
end;
$sql$;

create function public.bt2_cumulative_board()
returns table(nickname text, total bigint, played bigint, best integer)
language sql stable security definer set search_path = '' as $sql$
  with totals as (
    select g.player_id, sum(g.score) as total, count(*) as played, max(g.score) as best, min(g.saved_at) as first
    from block_tower_2_private.completed_games g group by g.player_id having sum(g.score)>0
  )
  select latest.nickname, t.total, t.played, t.best
  from totals t cross join lateral (
    select g.nickname from block_tower_2_private.completed_games g where g.player_id=t.player_id
    order by g.saved_at desc,g.round_id limit 1
  ) latest order by t.total desc,t.best desc,t.first,t.player_id limit 20;
$sql$;
revoke all on function public.bt2_record_completed(uuid,uuid,text,integer,integer), public.bt2_cumulative_board() from public, anon, authenticated;
grant execute on function public.bt2_record_completed(uuid,uuid,text,integer,integer), public.bt2_cumulative_board() to service_role;

-- Qualify table columns so they do not collide with RETURNS TABLE output names.
create or replace function public.bt2_weekly_start(p_player uuid,p_seed bigint,p_expires_at timestamptz)
returns table(round_id uuid,week_start date,issued_at timestamptz)
language plpgsql security definer set search_path='' as $sql$
declare
  v_now timestamptz:=clock_timestamp();
  v_kst date:=(v_now at time zone 'Asia/Seoul')::date;
  v_week date:=v_kst-(extract(isodow from v_kst)::integer-1);
  v_round uuid;
begin
  if p_player is null or p_seed is null or p_seed not between 1 and 4294967295 then
    raise exception 'invalid round request';
  end if;
  if p_expires_at<=v_now+interval '1 minute' or p_expires_at>v_now+interval '31 minutes' then
    raise exception 'invalid expiry';
  end if;
  delete from block_tower_2_private.rounds r
    where r.expires_at<v_now-interval '7 days' or r.used_at<v_now-interval '30 days';
  delete from block_tower_2_private.weekly_scores w where w.week_start<v_week-14;
  insert into block_tower_2_private.rounds as r (player_id,week_start,seed,issued_at,expires_at)
    values (p_player,v_week,p_seed,v_now,p_expires_at) returning r.round_id into v_round;
  return query select v_round,v_week,v_now;
end;
$sql$;

-- Run assertions in a subtransaction; fixtures are always rolled back.
do $test$
declare p uuid:=gen_random_uuid(); a uuid; b uuid; result jsonb;
begin
  begin
    select r.round_id into a from public.bt2_weekly_start(p,1,clock_timestamp()+interval '5 minutes') r;
    select r.round_id into b from public.bt2_weekly_start(p,1,clock_timestamp()+interval '5 minutes') r;
    result:=public.bt2_record_completed(a,p,'검수탑17',300,2);
    if result->>'saved' is distinct from 'true' or result->>'total' is distinct from '300' then
      raise exception 'first completed record did not persist';
    end if;
    result:=public.bt2_record_completed(b,p,'검수탑17',100,1);
    if result->>'played' is distinct from '2' or result->>'total' is distinct from '400' or result->>'weekly_saved' is distinct from 'false' then
      raise exception 'lower weekly score was not accumulated separately';
    end if;
    result:=public.bt2_record_completed(b,p,'검수탑17',100,1);
    if result->>'played' is distinct from '2' or result->>'total' is distinct from '400' then
      raise exception 'duplicate submission increased the totals';
    end if;
    if has_function_privilege('anon','public.bt2_record_completed(uuid,uuid,text,integer,integer)','execute') then
      raise exception 'record write must be restricted to service role';
    end if;
    raise sqlstate 'BT201';
  exception when sqlstate 'BT201' then
    null;
  end;
end;
$test$;
