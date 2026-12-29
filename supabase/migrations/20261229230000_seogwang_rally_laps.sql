-- 서광 랠리 「베스트랩 5」와 새 차 여섯 대 (설계: docs/superpowers/specs/2026-12-29-seogwang-rally-rank-design.md 10절)
--
--  · 코스마다 역대 가장 빠른 한 바퀴 다섯 명만 남긴다. 여섯 번째가 되는 기록은 지운다. 주간 순위와는 따로다.
--  · 타임어택과 8대 레이스가 모두 겨룬다. 출발할 때 받은 같은 ticket으로 주간 기록과 랩타임을 한 번씩 보낼 수 있다.
--  · 하한은 자동 운전 최고 바퀴(53.20 / 34.93 / 122.21 / 40.42초)의 약 85%다. lap_limits 함수 참고.
--  · 차 목록은 cars 함수 하나로 모으고 여섯 대를 더한다. 이미 받은 주간 기록은 그대로다.
--  · 20261229210000_seogwang_rally_meadow.sql 다음에 적용한다.
begin;

-- seogwang-rally/js/physics.js의 CARS와 같은 순서
create function seogwang_rally_private.cars() returns text[]
language sql immutable set search_path = '' as $$
  select array['baram','kongdu','bulmat','byeot','guksa','bam','ttang','sikpan','peach','mint','cream','berry','apricot','village01']
$$;
alter table seogwang_rally_private.scores drop constraint scores_car_check;
alter table seogwang_rally_private.scores add constraint scores_car_check check (car = any (seogwang_rally_private.cars()));
alter table seogwang_rally_private.tickets add column lap_used boolean not null default false;

create table seogwang_rally_private.laps (
  course text not null,
  owner_hash bytea not null references seogwang_rally_private.players on delete cascade,
  ms integer not null check (ms between 1 and 600000),
  car text not null check (car = any (seogwang_rally_private.cars())),
  updated_at timestamptz not null,
  primary key (course, owner_hash)
);
create index seogwang_rally_laps_order on seogwang_rally_private.laps (course, ms, updated_at, owner_hash);
create index seogwang_rally_laps_owner on seogwang_rally_private.laps (owner_hash);
alter table seogwang_rally_private.laps enable row level security;
revoke all on table seogwang_rally_private.laps from public, anon, authenticated;

create function seogwang_rally_private.lap_limits() returns table (course text, floor_ms integer)
language sql immutable set search_path = '' as $$
  values ('school-v1', 45000), ('alley-v1', 29000), ('grand-v1', 103000), ('meadow-v1', 34000)
$$;

-- 차 목록 확인만 cars 함수로 바꾼다. 나머지는 처음 만든 것과 같다.
create or replace function seogwang_rally_private.submit_at(p_owner text, p_ticket uuid, p_nickname text, p_car text, p_ms integer, p_now timestamptz) returns jsonb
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
       or p_car is null or p_car <> all (seogwang_rally_private.cars()) then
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

create function seogwang_rally_private.lap_at(p_owner text, p_ticket uuid, p_nickname text, p_car text, p_ms integer, p_now timestamptz) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  h bytea; t seogwang_rally_private.tickets%rowtype; mine seogwang_rally_private.laps%rowtype; fastest integer; placement bigint;
begin
  if p_owner is null or p_owner !~ '^[a-f0-9]{64}$' or p_ticket is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_round');
  end if;
  h := extensions.digest(p_owner, 'sha256');
  perform pg_advisory_xact_lock(hashtextextended('seogwang_rally:' || p_owner, 0));
  select * into t from seogwang_rally_private.tickets where ticket = p_ticket and owner_hash = h for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'invalid_round'); end if;

  if not t.lap_used then
    if p_now > t.started_at + interval '30 minutes' then return jsonb_build_object('ok', false, 'reason', 'invalid_round'); end if;
    select l.floor_ms into fastest from seogwang_rally_private.lap_limits() l where l.course = t.course;
    if fastest is null or p_ms is null or p_ms < fastest or p_ms > 600000
       or p_ms > 1000 * (extract(epoch from p_now - t.started_at) + 10)
       or p_car is null or p_car <> all (seogwang_rally_private.cars()) then
      return jsonb_build_object('ok', false, 'reason', 'invalid_round');
    end if;
    if not seogwang_rally_private.valid_nickname(p_nickname) then return jsonb_build_object('ok', false, 'reason', 'nickname_invalid'); end if;
    -- 같은 코스에 동시에 들어온 기록은 차례로 센다. 다섯 명 안에 못 들면 아무것도 저장하지 않는다.
    perform pg_advisory_xact_lock(hashtextextended('seogwang_rally_laps:' || t.course, 0));
    if (select count(*) from seogwang_rally_private.laps l where l.course = t.course and l.owner_hash <> h and l.ms <= p_ms) >= 5 then
      return jsonb_build_object('ok', false, 'reason', 'not_top');
    end if;
    begin
      insert into seogwang_rally_private.players (owner_hash, nickname) values (h, p_nickname)
      on conflict (owner_hash) do update set nickname = excluded.nickname;
    exception when unique_violation then
      return jsonb_build_object('ok', false, 'reason', 'nickname_in_use');
    end;
    insert into seogwang_rally_private.laps as l (course, owner_hash, ms, car, updated_at)
    values (t.course, h, p_ms, p_car, p_now)
    on conflict (course, owner_hash) do update
      set ms = excluded.ms, car = excluded.car, updated_at = excluded.updated_at
      where excluded.ms < l.ms;
    delete from seogwang_rally_private.laps l where l.course = t.course and l.owner_hash in (
      select x.owner_hash from seogwang_rally_private.laps x where x.course = t.course order by x.ms, x.updated_at, x.owner_hash offset 5
    );
    update seogwang_rally_private.tickets set lap_used = true where ticket = p_ticket;
  end if;

  select * into mine from seogwang_rally_private.laps l where l.course = t.course and l.owner_hash = h;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_top'); end if;  -- 다시 보내는 사이 밀려난 기록
  select count(*) + 1 into placement from seogwang_rally_private.laps l
  where l.course = t.course and (l.ms, l.updated_at, l.owner_hash) < (mine.ms, mine.updated_at, mine.owner_hash);
  return jsonb_build_object('ok', true, 'lap', true, 'best', mine.ms, 'place', placement,
    'nickname', (select nickname from seogwang_rally_private.players where owner_hash = h));
end;
$$;

create function public.seogwang_rally_lap(p_owner text, p_ticket uuid, p_nickname text, p_car text, p_ms integer) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select seogwang_rally_private.lap_at(p_owner, p_ticket, p_nickname, p_car, p_ms, clock_timestamp())
$$;

-- 모든 코스의 베스트랩 5를 한 번에 준다. 기록이 없는 코스는 빈 목록이다.
create function public.seogwang_rally_laps() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_object_agg(c.course, (
    select coalesce(jsonb_agg(jsonb_build_object('place', r.place, 'nickname', r.nickname, 'ms', r.ms, 'car', r.car) order by r.place), '[]'::jsonb)
    from (
      select row_number() over (order by l.ms, l.updated_at, l.owner_hash) as place, p.nickname, l.ms, l.car
      from seogwang_rally_private.laps l
      join seogwang_rally_private.players p using (owner_hash)
      where l.course = c.course
      order by place limit 5
    ) r
  )) from seogwang_rally_private.lap_limits() c
$$;

revoke all on all functions in schema seogwang_rally_private from public, anon, authenticated;
revoke all on function public.seogwang_rally_lap(text, uuid, text, text, integer), public.seogwang_rally_laps() from public, anon, authenticated;
grant execute on function public.seogwang_rally_lap(text, uuid, text, text, integer), public.seogwang_rally_laps() to anon, authenticated;

commit;
