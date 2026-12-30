-- 서광 랠리 랩타임을 6위부터도 센다 (선생님 말씀, 2026-12-31).
-- (설계: docs/superpowers/specs/2026-12-29-seogwang-rally-rank-design.md 12절)
--
--  · lap_at: 다섯 명 밖의 기록을 거절하고 지우던 것을 그만둔다. 기기마다 코스별 가장 빠른 랩 하나를 모두 남긴다.
--    나머지 확인(하한, 30분, 별명, 차)은 그대로다.
--  · places: 코스마다 다른 사람들의 랩타임 숫자와 인원, 내 기록을 준다. 별명과 기기 값은 주지 않는다.
--  · 「베스트랩 5」 목록(seogwang_rally_laps)은 그대로 다섯 명이다. 이미 있는 기록, 표, 권한도 그대로다.
--  · 전에 지워진 6위 아래 기록은 되살릴 수 없다. 적용한 뒤의 기록부터 쌓인다.
--  · 20261231090000_seogwang_rally_alltime.sql 다음에 적용한다.
begin;

create or replace function seogwang_rally_private.lap_at(p_owner text, p_ticket uuid, p_nickname text, p_car text, p_ms integer, p_now timestamptz) returns jsonb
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
    update seogwang_rally_private.tickets set lap_used = true where ticket = p_ticket;
  end if;

  select * into mine from seogwang_rally_private.laps l where l.course = t.course and l.owner_hash = h;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_top'); end if;  -- 예전 규칙에서 밀려난 기록을 다시 보낸 경우
  select count(*) + 1 into placement from seogwang_rally_private.laps l
  where l.course = t.course and (l.ms, l.updated_at, l.owner_hash) < (mine.ms, mine.updated_at, mine.owner_hash);
  return jsonb_build_object('ok', true, 'lap', true, 'best', mine.ms, 'place', placement,
    'nickname', (select nickname from seogwang_rally_private.players where owner_hash = h));
end;
$$;

create function public.seogwang_rally_places(p_owner text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select case when p_owner ~ '^[a-f0-9]{64}$' then extensions.digest(p_owner, 'sha256') else ''::bytea end as h)
  select jsonb_object_agg(c.course, jsonb_build_object(
    'others', (select count(*) from seogwang_rally_private.laps l, me where l.course = c.course and l.owner_hash <> me.h),
    'mine', (select l.ms from seogwang_rally_private.laps l, me where l.course = c.course and l.owner_hash = me.h),
    'times', (select coalesce(jsonb_agg(o.ms order by o.ms), '[]'::jsonb) from (
      select l.ms from seogwang_rally_private.laps l, me where l.course = c.course and l.owner_hash <> me.h order by l.ms limit 1000
    ) o)
  )) from seogwang_rally_private.lap_limits() c
$$;

revoke all on function public.seogwang_rally_places(text) from public, anon, authenticated;
grant execute on function public.seogwang_rally_places(text) to anon, authenticated;

commit;
