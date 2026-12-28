-- 서광 랠리 타임어택 주간 순위 (설계: docs/superpowers/specs/2026-12-29-seogwang-rally-rank-design.md)
--
--  · 타임어택을 출발할 때 ticket을 발급하고, 30분 안에 한 번만 기록을 받는다.
--  · 순위는 코스마다 따로이고 주간 가장 빠른 기록 20명이다. 한 주는 월요일 0시(한국시간)부터다.
--  · 길이나 운전감을 바꾸면 코스 이름의 판 번호(-v1)를 올려 새 순위표로 시작한다.
--  · 서버가 잰 시간보다 긴 기록과 나올 수 없이 빠른 기록은 받지 않는다.
--    하한은 자동 운전 최고 기록(55.92 / 83.46 / 140.16초)의 약 85%다. limits 함수 참고.
--  · 기기 값은 해시만 저장한다. anon은 아래 공개 함수 네 개만 쓸 수 있고 표는 직접 볼 수 없다.
--  · 기존 게임의 표와 함수는 건드리지 않는다.
begin;

create schema seogwang_rally_private;
revoke all on schema seogwang_rally_private from public, anon, authenticated;

create table seogwang_rally_private.tickets (
  ticket uuid primary key default gen_random_uuid(),
  owner_hash bytea not null,
  course text not null,
  started_at timestamptz not null default clock_timestamp(),
  used boolean not null default false,
  used_week date
);
create index seogwang_rally_tickets_owner on seogwang_rally_private.tickets (owner_hash, started_at);
create index seogwang_rally_tickets_age on seogwang_rally_private.tickets (started_at);
create table seogwang_rally_private.players (
  owner_hash bytea primary key,
  nickname text not null check (char_length(nickname) between 2 and 12),
  nickname_key text generated always as (lower(nickname)) stored unique
);
create table seogwang_rally_private.scores (
  week date not null,
  course text not null,
  owner_hash bytea not null references seogwang_rally_private.players on delete cascade,
  ms integer not null check (ms between 1 and 600000),
  car text not null check (car in ('baram','kongdu','bulmat','byeot','guksa','bam','ttang','sikpan')),
  updated_at timestamptz not null,
  primary key (week, course, owner_hash)
);
create index seogwang_rally_scores_order on seogwang_rally_private.scores (week, course, ms, updated_at, owner_hash);
create index seogwang_rally_scores_champ on seogwang_rally_private.scores (course, ms, updated_at, owner_hash);
alter table seogwang_rally_private.tickets enable row level security;
alter table seogwang_rally_private.players enable row level security;
alter table seogwang_rally_private.scores enable row level security;
revoke all on all tables in schema seogwang_rally_private from public, anon, authenticated;

create function seogwang_rally_private.week_of(p_at timestamptz) returns date
language sql immutable set search_path = '' as $$
  select date_trunc('week', p_at at time zone 'Asia/Seoul')::date
$$;

-- 지금 겨루는 코스와 가장 빠를 수 있는 기록(1/1000초). 여기 없는 코스는 받지 않는다.
create function seogwang_rally_private.limits() returns table (course text, floor_ms integer)
language sql immutable set search_path = '' as $$
  values ('school-v1', 47000), ('alley-v1', 70000), ('grand-v1', 118000)
$$;

-- seogwang-rally/js/rank.js의 nameProblem과 같은 규칙
create function seogwang_rally_private.valid_nickname(p_name text) returns boolean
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

create function public.seogwang_rally_start(p_owner text, p_course text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare h bytea; issued uuid;
begin
  if p_owner is null or p_owner !~ '^[a-f0-9]{64}$' or p_course is null
     or not exists (select 1 from seogwang_rally_private.limits() l where l.course = p_course) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_round');
  end if;
  h := extensions.digest(p_owner, 'sha256');
  perform pg_advisory_xact_lock(hashtextextended('seogwang_rally:' || p_owner, 0));
  delete from seogwang_rally_private.tickets where owner_hash = h and started_at < clock_timestamp() - interval '30 minutes';
  -- 다시 시작하기를 거듭한 학생을 막지 않고, 가장 오래된 미사용 판부터 지워 10개로 맞춘다.
  delete from seogwang_rally_private.tickets where ticket in (
    select ticket from seogwang_rally_private.tickets where owner_hash = h and not used order by started_at desc, ticket offset 9
  );
  -- 다시 오지 않는 기기의 지난 판도 한 번에 50개까지 치운다. 다른 사람이 쓰는 중인 줄은 건너뛴다.
  delete from seogwang_rally_private.tickets where ticket in (
    select ticket from seogwang_rally_private.tickets where started_at < clock_timestamp() - interval '30 minutes'
    order by started_at limit 50 for update skip locked
  );
  insert into seogwang_rally_private.tickets (owner_hash, course) values (h, p_course) returning ticket into issued;
  return jsonb_build_object('ok', true, 'ticket', issued);
end;
$$;

create function seogwang_rally_private.submit_at(p_owner text, p_ticket uuid, p_nickname text, p_car text, p_ms integer, p_now timestamptz) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  h bytea; t seogwang_rally_private.tickets%rowtype; mine seogwang_rally_private.scores%rowtype; fastest integer;
  this_week date := seogwang_rally_private.week_of(p_now); placement bigint;
begin
  if p_owner is null or p_owner !~ '^[a-f0-9]{64}$' or p_ticket is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_round');
  end if;
  h := extensions.digest(p_owner, 'sha256');
  perform pg_advisory_xact_lock(hashtextextended('seogwang_rally:' || p_owner, 0));
  select * into t from seogwang_rally_private.tickets where ticket = p_ticket and owner_hash = h for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'invalid_round'); end if;

  if t.used then
    this_week := t.used_week;  -- 응답이 끊겨 다시 보낸 판: 저장하지 않고 같은 답을 준다.
  else
    if p_now > t.started_at + interval '30 minutes' then return jsonb_build_object('ok', false, 'reason', 'invalid_round'); end if;
    select l.floor_ms into fastest from seogwang_rally_private.limits() l where l.course = t.course;
    -- 확인이 출발보다 조금 늦게 발급될 수 있어 10초를 더 쳐 준다.
    if fastest is null or p_ms is null or p_ms < fastest or p_ms > 600000
       or p_ms > 1000 * (extract(epoch from p_now - t.started_at) + 10)
       or p_car is null or p_car not in ('baram','kongdu','bulmat','byeot','guksa','bam','ttang','sikpan') then
      return jsonb_build_object('ok', false, 'reason', 'invalid_round');
    end if;
    if not seogwang_rally_private.valid_nickname(p_nickname) then return jsonb_build_object('ok', false, 'reason', 'nickname_invalid'); end if;
    begin
      insert into seogwang_rally_private.players (owner_hash, nickname) values (h, p_nickname)
      on conflict (owner_hash) do update set nickname = excluded.nickname;
    exception when unique_violation then
      return jsonb_build_object('ok', false, 'reason', 'nickname_in_use');
    end;
    insert into seogwang_rally_private.scores as s (week, course, owner_hash, ms, car, updated_at)
    values (this_week, t.course, h, p_ms, p_car, p_now)
    on conflict (week, course, owner_hash) do update
      set ms = excluded.ms, car = excluded.car, updated_at = excluded.updated_at
      where excluded.ms < s.ms;
    update seogwang_rally_private.tickets set used = true, used_week = this_week where ticket = p_ticket;
  end if;

  select * into mine from seogwang_rally_private.scores where week = this_week and course = t.course and owner_hash = h;
  select count(*) + 1 into placement from seogwang_rally_private.scores s
  where s.week = this_week and s.course = t.course
    and (s.ms, s.updated_at, s.owner_hash) < (mine.ms, mine.updated_at, mine.owner_hash);
  return jsonb_build_object('ok', true, 'best', mine.ms, 'place', placement,
    'nickname', (select nickname from seogwang_rally_private.players where owner_hash = h));
end;
$$;

create function public.seogwang_rally_submit(p_owner text, p_ticket uuid, p_nickname text, p_car text, p_ms integer) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select seogwang_rally_private.submit_at(p_owner, p_ticket, p_nickname, p_car, p_ms, clock_timestamp())
$$;

create function public.seogwang_rally_board(p_course text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('place', r.place, 'nickname', r.nickname, 'ms', r.ms, 'car', r.car) order by r.place), '[]'::jsonb)
  from (
    select row_number() over (order by s.ms, s.updated_at, s.owner_hash) as place, p.nickname, s.ms, s.car
    from seogwang_rally_private.scores s
    join seogwang_rally_private.players p using (owner_hash)
    where s.week = seogwang_rally_private.week_of(now()) and s.course = p_course
    order by place limit 20
  ) r
$$;

-- 코스마다 「역대 1위」. 기록이 없는 코스는 빠진다.
create function public.seogwang_rally_champs() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(l.course, jsonb_build_object('nickname', r.nickname, 'ms', r.ms, 'car', r.car)), '{}'::jsonb)
  from seogwang_rally_private.limits() l
  cross join lateral (
    select p.nickname, s.ms, s.car
    from seogwang_rally_private.scores s
    join seogwang_rally_private.players p using (owner_hash)
    where s.course = l.course
    order by s.ms, s.updated_at, s.owner_hash limit 1
  ) r
$$;

revoke all on all functions in schema seogwang_rally_private from public, anon, authenticated;
revoke all on function public.seogwang_rally_start(text, text), public.seogwang_rally_submit(text, uuid, text, text, integer),
  public.seogwang_rally_board(text), public.seogwang_rally_champs() from public, anon, authenticated;
grant execute on function public.seogwang_rally_start(text, text), public.seogwang_rally_submit(text, uuid, text, text, integer),
  public.seogwang_rally_board(text), public.seogwang_rally_champs() to anon, authenticated;

commit;
