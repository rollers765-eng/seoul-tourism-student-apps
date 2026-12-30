-- 서광 랠리 타임어택 순위를 주간 초기화 없이 누적으로 바꾼다 (선생님 말씀, 2026-12-30).
-- (설계: docs/superpowers/specs/2026-12-29-seogwang-rally-rank-design.md 11절)
--
--  · 함수 두 개가 읽는 방법만 바꾼다. 표, 기록, 권한, 함수 이름과 인자, 응답 모양은 그대로다.
--  · 주(week) 칸에는 앞으로도 언제 세운 기록인지 남는다. 순위에는 기기마다 가장 빠른 기록 하나만 쓴다.
--  · 베스트랩 5는 처음부터 누적이라 바꾸지 않는다.
--  · 20261229230000_seogwang_rally_laps.sql 다음에 적용한다.
begin;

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

  -- 이미 쓴 ticket은 응답이 끊겨 다시 보낸 판이다: 저장하지 않고 지금 기록으로 답한다.
  if not t.used then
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

  -- 누적 순위: 모든 주를 통틀어 기기마다 가장 빠른 기록 하나로 줄을 세운다.
  select * into mine from seogwang_rally_private.scores s
  where s.course = t.course and s.owner_hash = h order by s.ms, s.updated_at limit 1;
  select count(*) + 1 into placement from (
    select distinct on (s.owner_hash) s.owner_hash, s.ms, s.updated_at from seogwang_rally_private.scores s
    where s.course = t.course and s.owner_hash <> h order by s.owner_hash, s.ms, s.updated_at
  ) o
  where (o.ms, o.updated_at, o.owner_hash) < (mine.ms, mine.updated_at, h);
  return jsonb_build_object('ok', true, 'best', mine.ms, 'place', placement,
    'nickname', (select nickname from seogwang_rally_private.players where owner_hash = h));
end;
$$;

create or replace function public.seogwang_rally_board(p_course text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('place', r.place, 'nickname', r.nickname, 'ms', r.ms, 'car', r.car) order by r.place), '[]'::jsonb)
  from (
    select row_number() over (order by b.ms, b.updated_at, b.owner_hash) as place, p.nickname, b.ms, b.car
    from (
      select distinct on (s.owner_hash) s.owner_hash, s.ms, s.car, s.updated_at from seogwang_rally_private.scores s
      where s.course = p_course order by s.owner_hash, s.ms, s.updated_at
    ) b
    join seogwang_rally_private.players p using (owner_hash)
    order by place limit 20
  ) r
$$;

commit;
