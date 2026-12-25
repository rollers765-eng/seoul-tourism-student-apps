-- 서광 오락실 16번 「서광 블록 삼총사」 주간 순위
--
--  · 판을 시작할 때 ticket을 발급하고, 2시간 안에 한 번만 기록을 받는다.
--  · 순위는 게임마다 따로이고 주간 최고 점수 20명이다. 한 주는 월요일 0시(한국시간)부터다.
--  · 별명은 세 게임이 함께 쓴다.
--  · 지난 시간에 비해 너무 높은 점수와 나올 수 없는 최고점은 받지 않는다.
--    기준은 쉬지 않는 자동 플레이(tests/block-trio-bot.cjs max)로 잰 값의 3배다. limits 함수 참고.
--  · 기기 값은 해시만 저장한다. anon은 아래 공개 함수 네 개만 쓸 수 있고 표는 직접 볼 수 없다.
--  · 기존 게임의 표와 함수는 건드리지 않는다.
begin;

create schema block_trio_private;
revoke all on schema block_trio_private from public, anon, authenticated;

create table block_trio_private.tickets (
  ticket uuid primary key default gen_random_uuid(),
  owner_hash bytea not null,
  game text not null check (game in ('luggage','friends','fruit')),
  started_at timestamptz not null default clock_timestamp(),
  used boolean not null default false,
  used_week date
);
create index block_trio_tickets_owner on block_trio_private.tickets (owner_hash, started_at);
create index block_trio_tickets_age on block_trio_private.tickets (started_at);
create table block_trio_private.players (
  owner_hash bytea primary key,
  nickname text not null check (char_length(nickname) between 2 and 12),
  nickname_key text generated always as (lower(nickname)) stored unique
);
create table block_trio_private.scores (
  week date not null,
  game text not null check (game in ('luggage','friends','fruit')),
  owner_hash bytea not null references block_trio_private.players on delete cascade,
  score integer not null check (score between 1 and 3300000),
  updated_at timestamptz not null,
  primary key (week, game, owner_hash)
);
create index block_trio_scores_order on block_trio_private.scores (week, game, score desc, updated_at, owner_hash);
alter table block_trio_private.tickets enable row level security;
alter table block_trio_private.players enable row level security;
alter table block_trio_private.scores enable row level security;
revoke all on all tables in schema block_trio_private from public, anon, authenticated;

create function block_trio_private.week_of(p_at timestamptz) returns date
language sql immutable set search_path = '' as $$
  select date_trunc('week', p_at at time zone 'Asia/Seoul')::date
$$;

-- 자동 플레이로 잰 값(2026-12-25): 최고점 1,080,730 / 148,110 / 84,335, 1초에 1,349 / 602 / 463점
create function block_trio_private.limits(p_game text, out top integer, out per_second integer)
language sql immutable set search_path = '' as $$
  select v.top, v.per_second from (values ('luggage', 3300000, 4100), ('friends', 450000, 1850), ('fruit', 260000, 1400)) as v(game, top, per_second)
  where v.game = p_game
$$;

-- block-trio/js/rank.js의 nameProblem과 같은 규칙
create function block_trio_private.valid_nickname(p_name text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p_name ~ '^[가-힣a-zA-Z0-9_-]{2,12}$' and p_name !~ '[0-9]{4,}' and p_name ~ '[가-힣a-zA-Z]'
    and not exists (
      select 1 from unnest(array[
        '시발','씨발','씨팔','ㅅㅂ','ㅆㅂ','병신','ㅂㅅ','지랄','ㅈㄹ','개새','새끼','ㅅㄲ',
        '미친','ㅁㅊ','존나','ㅈㄴ','좆','엿먹','꺼져','닥쳐','뒤져','죽어','애미','애비',
        '창녀','보지','자지','섹스','야동','fuck','shit','bitch','asshole',
        '운영자','관리자','admin','system','teacher'
      ]) as w where strpos(lower(p_name), w) > 0
    ), false)
$$;

create function public.block_trio_start(p_owner text, p_game text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare h bytea; issued uuid;
begin
  if p_owner is null or p_owner !~ '^[a-f0-9]{64}$' or p_game is null or p_game not in ('luggage','friends','fruit') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_round');
  end if;
  h := extensions.digest(p_owner, 'sha256');
  perform pg_advisory_xact_lock(hashtextextended('block_trio:' || p_owner, 0));
  delete from block_trio_private.tickets where owner_hash = h and started_at < clock_timestamp() - interval '2 hours';
  -- 다시 시작하기를 거듭한 학생을 막지 않고, 가장 오래된 미사용 판부터 지워 10개로 맞춘다.
  delete from block_trio_private.tickets where ticket in (
    select ticket from block_trio_private.tickets where owner_hash = h and not used order by started_at desc, ticket offset 9
  );
  -- 다시 오지 않는 기기의 지난 판도 한 번에 50개까지 치운다. 다른 사람이 쓰는 중인 줄은 건너뛴다.
  delete from block_trio_private.tickets where ticket in (
    select ticket from block_trio_private.tickets where started_at < clock_timestamp() - interval '2 hours'
    order by started_at limit 50 for update skip locked
  );
  insert into block_trio_private.tickets (owner_hash, game) values (h, p_game) returning ticket into issued;
  return jsonb_build_object('ok', true, 'ticket', issued);
end;
$$;

create function block_trio_private.submit_at(p_owner text, p_ticket uuid, p_nickname text, p_score integer, p_now timestamptz) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  h bytea; t block_trio_private.tickets%rowtype; mine block_trio_private.scores%rowtype; cap record;
  this_week date := block_trio_private.week_of(p_now); placement bigint;
begin
  if p_owner is null or p_owner !~ '^[a-f0-9]{64}$' or p_ticket is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_round');
  end if;
  h := extensions.digest(p_owner, 'sha256');
  perform pg_advisory_xact_lock(hashtextextended('block_trio:' || p_owner, 0));
  select * into t from block_trio_private.tickets where ticket = p_ticket and owner_hash = h for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'invalid_round'); end if;

  if t.used then
    this_week := t.used_week;  -- 응답이 끊겨 다시 보낸 판: 저장하지 않고 같은 답을 준다.
  else
    if p_now > t.started_at + interval '2 hours' then return jsonb_build_object('ok', false, 'reason', 'invalid_round'); end if;
    select * into cap from block_trio_private.limits(t.game);
    -- 확인이 놀이보다 조금 늦게 발급될 수 있어 10초를 더 쳐 준다.
    if p_score is null or p_score < 1 or p_score > cap.top
       or p_score > cap.per_second * (extract(epoch from p_now - t.started_at) + 10) then
      return jsonb_build_object('ok', false, 'reason', 'invalid_round');
    end if;
    if not block_trio_private.valid_nickname(p_nickname) then return jsonb_build_object('ok', false, 'reason', 'nickname_invalid'); end if;
    begin
      insert into block_trio_private.players (owner_hash, nickname) values (h, p_nickname)
      on conflict (owner_hash) do update set nickname = excluded.nickname;
    exception when unique_violation then
      return jsonb_build_object('ok', false, 'reason', 'nickname_in_use');
    end;
    insert into block_trio_private.scores as s (week, game, owner_hash, score, updated_at)
    values (this_week, t.game, h, p_score, p_now)
    on conflict (week, game, owner_hash) do update
      set score = excluded.score, updated_at = excluded.updated_at
      where excluded.score > s.score;
    update block_trio_private.tickets set used = true, used_week = this_week where ticket = p_ticket;
  end if;

  select * into mine from block_trio_private.scores where week = this_week and game = t.game and owner_hash = h;
  select count(*) + 1 into placement from block_trio_private.scores s
  where s.week = this_week and s.game = t.game
    and (s.score > mine.score or (s.score = mine.score and (s.updated_at, s.owner_hash) < (mine.updated_at, mine.owner_hash)));
  return jsonb_build_object('ok', true, 'best', mine.score, 'place', placement,
    'nickname', (select nickname from block_trio_private.players where owner_hash = h));
end;
$$;

create function public.block_trio_submit(p_owner text, p_ticket uuid, p_nickname text, p_score integer) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select block_trio_private.submit_at(p_owner, p_ticket, p_nickname, p_score, clock_timestamp())
$$;

create function public.block_trio_board(p_game text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('place', r.place, 'nickname', r.nickname, 'score', r.score) order by r.place), '[]'::jsonb)
  from (
    select row_number() over (order by s.score desc, s.updated_at, s.owner_hash) as place, p.nickname, s.score
    from block_trio_private.scores s
    join block_trio_private.players p using (owner_hash)
    where s.week = block_trio_private.week_of(now()) and s.game = p_game
    order by place limit 20
  ) r
$$;

-- 첫 화면 카드의 「이번 주 1위」. 기록이 없는 게임은 빠진다.
create function public.block_trio_tops() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(r.game, jsonb_build_object('nickname', r.nickname, 'score', r.score)), '{}'::jsonb)
  from (
    select distinct on (s.game) s.game, p.nickname, s.score
    from block_trio_private.scores s
    join block_trio_private.players p using (owner_hash)
    where s.week = block_trio_private.week_of(now())
    order by s.game, s.score desc, s.updated_at, s.owner_hash
  ) r
$$;

revoke all on all functions in schema block_trio_private from public, anon, authenticated;
revoke all on function public.block_trio_start(text, text), public.block_trio_submit(text, uuid, text, integer),
  public.block_trio_board(text), public.block_trio_tops() from public, anon, authenticated;
grant execute on function public.block_trio_start(text, text), public.block_trio_submit(text, uuid, text, integer),
  public.block_trio_board(text), public.block_trio_tops() to anon, authenticated;

commit;
