begin;

create schema if not exists block_tower_2_private;
revoke all on schema block_tower_2_private from public, anon, authenticated;

create table block_tower_2_private.weekly_scores (
  player_id uuid not null,
  week_start date not null,
  nickname text not null check (char_length(nickname) between 2 and 12),
  score integer not null check (score between 1 and 1000000),
  floors integer not null check (floors between 0 and 1000),
  created_at timestamptz not null default now(),
  primary key (player_id, week_start)
);

create table block_tower_2_private.rounds (
  round_id uuid primary key default gen_random_uuid(),
  player_id uuid not null,
  week_start date not null,
  seed bigint not null check (seed between 1 and 4294967295),
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  check (expires_at > issued_at)
);

create index block_tower_2_rounds_expiry on block_tower_2_private.rounds (expires_at);
create index block_tower_2_scores_week_order on block_tower_2_private.weekly_scores (week_start, score desc, floors desc, created_at asc);

alter table block_tower_2_private.weekly_scores enable row level security;
alter table block_tower_2_private.rounds enable row level security;
revoke all on all tables in schema block_tower_2_private from public, anon, authenticated;

create or replace function public.bt2_weekly_nickname_ok(p_nickname text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    char_length(btrim(coalesce(p_nickname, ''))) between 2 and 12
    and btrim(coalesce(p_nickname, '')) ~ '^[가-힣A-Za-z0-9_-]{2,12}$'
    and btrim(coalesce(p_nickname, '')) ~ '[가-힣A-Za-z]'
    and btrim(coalesce(p_nickname, '')) !~ '[0-9]{4,}'
    and btrim(coalesce(p_nickname, '')) !~ '^[0-9]{1,2}[-_][0-9]{1,2}[-_][0-9]{1,3}$'
    and not (
      btrim(coalesce(p_nickname, '')) ~ '^[가-힣]{2,4}$'
      and left(btrim(coalesce(p_nickname, '')), 1) = any (array[
        '김','이','박','최','정','강','조','윤','장','임','한','오','서','신','권','황','안','송','전','홍','유','고','문','양','손','배','백','허','남','심','노','하','곽','성','차','주','우','구','민','진','지','엄','채','원','천','방','공','현','함','변','염','명','어','도'
      ]::text[])
    );
$$;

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
  delete from block_tower_2_private.weekly_scores
   where week_start < v_week - 14;

  insert into block_tower_2_private.rounds (player_id, week_start, seed, issued_at, expires_at)
  values (p_player, v_week, p_seed, v_now, p_expires_at)
  returning block_tower_2_private.rounds.round_id into v_round;

  round_id := v_round;
  week_start := v_week;
  issued_at := v_now;
  return next;
end;
$$;

create or replace function public.bt2_weekly_round(p_round_id uuid, p_player uuid)
returns table (
  round_id uuid,
  player_id uuid,
  week_start date,
  seed bigint,
  issued_at timestamptz,
  expires_at timestamptz,
  used_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
  select r.round_id, r.player_id, r.week_start, r.seed, r.issued_at, r.expires_at, r.used_at
    from block_tower_2_private.rounds as r
   where r.round_id = p_round_id and r.player_id = p_player;
$$;

create or replace function public.bt2_weekly_board(p_week_start date)
returns table (
  player_id uuid,
  nickname text,
  score integer,
  floors integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.player_id, s.nickname, s.score, s.floors, s.created_at
    from block_tower_2_private.weekly_scores as s
   where s.week_start = p_week_start
   order by s.score desc, s.floors desc, s.created_at asc
   limit 20;
$$;

create or replace function public.bt2_weekly_personal(p_player uuid, p_week_start date)
returns table (nickname text, score integer, floors integer, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.nickname, s.score, s.floors, s.created_at
    from block_tower_2_private.weekly_scores as s
   where s.player_id = p_player and s.week_start = p_week_start;
$$;

create or replace function public.bt2_weekly_submit(
  p_round_id uuid,
  p_player uuid,
  p_nickname text,
  p_score integer,
  p_floors integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_round block_tower_2_private.rounds%rowtype;
  v_nickname text := btrim(coalesce(p_nickname, ''));
  v_now timestamptz := clock_timestamp();
  v_kst timestamp := v_now at time zone 'Asia/Seoul';
  v_this_week date := v_kst::date - (extract(isodow from v_kst)::integer - 1);
  v_old_score integer;
  v_old_floors integer;
  v_rank integer;
begin
  select r.* into v_round
    from block_tower_2_private.rounds as r
   where r.round_id = p_round_id and r.player_id = p_player
   for update;
  if not found then
    return jsonb_build_object('saved', false, 'reason', 'round');
  end if;
  if v_round.used_at is not null then
    return jsonb_build_object('saved', false, 'reason', 'used');
  end if;
  if v_round.expires_at <= v_now then
    update block_tower_2_private.rounds set used_at = v_now where round_id = v_round.round_id;
    return jsonb_build_object('saved', false, 'reason', 'expired');
  end if;
  if v_round.week_start <> v_this_week then
    update block_tower_2_private.rounds set used_at = v_now where round_id = v_round.round_id;
    return jsonb_build_object('saved', false, 'reason', 'week');
  end if;
  if not public.bt2_weekly_nickname_ok(v_nickname) then
    return jsonb_build_object('saved', false, 'reason', 'nickname');
  end if;
  if p_score is null or p_score < 1 or p_score > 1000000 or p_floors is null or p_floors < 0 or p_floors > 1000 then
    update block_tower_2_private.rounds set used_at = v_now where round_id = v_round.round_id;
    return jsonb_build_object('saved', false, 'reason', 'score');
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_player::text || ':' || v_round.week_start::text, 0));
  select s.score, s.floors into v_old_score, v_old_floors
    from block_tower_2_private.weekly_scores as s
   where s.player_id = p_player and s.week_start = v_round.week_start
   for update;
  if found and (p_score < v_old_score or (p_score = v_old_score and p_floors <= v_old_floors)) then
    update block_tower_2_private.rounds set used_at = v_now where round_id = v_round.round_id;
    return jsonb_build_object('saved', false, 'reason', 'personal');
  end if;

  select count(*)::integer + 1 into v_rank
    from block_tower_2_private.weekly_scores as s
   where s.week_start = v_round.week_start
     and s.player_id <> p_player
     and (
       s.score > p_score
       or (s.score = p_score and s.floors > p_floors)
       or (s.score = p_score and s.floors = p_floors and s.created_at <= v_round.issued_at)
     );
  if v_rank > 20 then
    update block_tower_2_private.rounds set used_at = v_now where round_id = v_round.round_id;
    return jsonb_build_object('saved', false, 'reason', 'rank');
  end if;

  insert into block_tower_2_private.weekly_scores (player_id, week_start, nickname, score, floors, created_at)
  values (p_player, v_round.week_start, v_nickname, p_score, p_floors, v_now)
  on conflict (player_id, week_start) do update
     set nickname = excluded.nickname,
         score = excluded.score,
         floors = excluded.floors,
         created_at = excluded.created_at
   where excluded.score > block_tower_2_private.weekly_scores.score
      or (excluded.score = block_tower_2_private.weekly_scores.score and excluded.floors > block_tower_2_private.weekly_scores.floors);

  update block_tower_2_private.rounds set used_at = v_now where round_id = v_round.round_id;
  return jsonb_build_object('saved', true, 'rank', v_rank);
end;
$$;

revoke all on function public.bt2_weekly_nickname_ok(text) from public, anon, authenticated;
revoke all on function public.bt2_weekly_start(uuid, bigint, timestamptz) from public, anon, authenticated;
revoke all on function public.bt2_weekly_round(uuid, uuid) from public, anon, authenticated;
revoke all on function public.bt2_weekly_board(date) from public, anon, authenticated;
revoke all on function public.bt2_weekly_personal(uuid, date) from public, anon, authenticated;
revoke all on function public.bt2_weekly_submit(uuid, uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.bt2_weekly_nickname_ok(text) to service_role;
grant execute on function public.bt2_weekly_start(uuid, bigint, timestamptz) to service_role;
grant execute on function public.bt2_weekly_round(uuid, uuid) to service_role;
grant execute on function public.bt2_weekly_board(date) to service_role;
grant execute on function public.bt2_weekly_personal(uuid, date) to service_role;
grant execute on function public.bt2_weekly_submit(uuid, uuid, text, integer, integer) to service_role;

commit;
