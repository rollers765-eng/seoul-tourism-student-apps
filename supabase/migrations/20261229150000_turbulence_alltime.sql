-- 서광 오락실 15번 「난기류 서비스」 순위를 주간에서 누적으로 바꾼다.
--
--  · 개인 순위는 무대별 지금까지의 최고 점수 20명, 학과 순위는 무대별 상위 5명 평균의 합이다.
--  · 학과는 한 사람에 하나이고, 마지막에 올린 기록의 학과를 따른다. 바꾸면 앞서 올린 기록도 함께 옮겨 간다.
--  · 표와 저장된 기록은 그대로 둔다. 주별로 쌓인 기록에서 최고만 골라 읽으므로 되돌릴 수도 있다.
--  · 공개 함수의 이름, 인자, 답의 모양은 같다. 화면보다 먼저 적용해도 지금 게임이 그대로 돌아간다.
begin;

-- 한 사람의 무대별 최고 점수. 같은 점수면 먼저 낸 때를 쓴다.
create view turbulence_private.bests as
  select distinct on (venue, owner_hash) venue, owner_hash, score, updated_at
  from turbulence_private.scores order by venue, owner_hash, score desc, updated_at;
-- 한 사람의 학과. 가장 최근 주에 올린 학과다.
create view turbulence_private.homes as
  select distinct on (owner_hash) owner_hash, dept
  from turbulence_private.weekly_dept order by owner_hash, week desc;
revoke all on turbulence_private.bests, turbulence_private.homes from public, anon, authenticated;

create or replace function turbulence_private.submit_at(p_owner text, p_ticket uuid, p_nickname text, p_dept text,
  p_score integer, p_delivered integer, p_now timestamptz) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  h bytea; t turbulence_private.tickets%rowtype; mine turbulence_private.bests%rowtype;
  this_week date := turbulence_private.week_of(p_now); placement bigint;
begin
  if p_owner is null or p_owner !~ '^[a-f0-9]{64}$' or p_ticket is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_round');
  end if;
  h := extensions.digest(p_owner, 'sha256');
  perform pg_advisory_xact_lock(hashtextextended('turbulence:' || p_owner, 0));
  select * into t from turbulence_private.tickets where ticket = p_ticket and owner_hash = h for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'invalid_round'); end if;

  -- 이미 저장한 판을 응답이 끊겨 다시 보냈으면 저장하지 않고 등수만 답한다.
  if not t.used then
    if p_now > t.started_at + interval '30 minutes' then return jsonb_build_object('ok', false, 'reason', 'invalid_round'); end if;
    if p_now < t.started_at + interval '75 seconds' then return jsonb_build_object('ok', false, 'reason', 'too_early'); end if;
    if p_score is null or p_delivered is null or p_dept is null
       or not (p_score between 1 and 22500) or not (p_delivered between 1 and 25)
       or p_score > p_delivered * 900 or p_score < p_delivered * 100
       or p_dept not in ('관광서비스과','카페경영과','외식조리과') then
      return jsonb_build_object('ok', false, 'reason', 'invalid_round');
    end if;
    if not turbulence_private.valid_nickname(p_nickname) then return jsonb_build_object('ok', false, 'reason', 'nickname_invalid'); end if;
    begin
      insert into turbulence_private.players (owner_hash, nickname) values (h, p_nickname)
      on conflict (owner_hash) do update set nickname = excluded.nickname;
    exception when unique_violation then
      return jsonb_build_object('ok', false, 'reason', 'nickname_in_use');
    end;
    insert into turbulence_private.weekly_dept (week, owner_hash, dept) values (this_week, h, p_dept)
    on conflict (week, owner_hash) do update set dept = excluded.dept;
    insert into turbulence_private.scores as s (week, venue, owner_hash, score, delivered, updated_at)
    values (this_week, t.venue, h, p_score, p_delivered, p_now)
    on conflict (week, venue, owner_hash) do update
      set score = excluded.score, delivered = excluded.delivered, updated_at = excluded.updated_at
      where excluded.score > s.score;
    update turbulence_private.tickets set used = true, used_week = this_week where ticket = p_ticket;
  end if;

  select * into mine from turbulence_private.bests where venue = t.venue and owner_hash = h;
  select count(*) + 1 into placement from turbulence_private.bests s
  where s.venue = t.venue
    and (s.score > mine.score or (s.score = mine.score and (s.updated_at, s.owner_hash) < (mine.updated_at, mine.owner_hash)));
  return jsonb_build_object('ok', true, 'best', mine.score, 'place', placement,
    'nickname', (select nickname from turbulence_private.players where owner_hash = h),
    'dept', (select dept from turbulence_private.homes where owner_hash = h));
end;
$$;

create or replace function public.turbulence_board(p_venue text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('place', r.place, 'nickname', r.nickname, 'dept', r.dept, 'score', r.score) order by r.place), '[]'::jsonb)
  from (
    select row_number() over (order by s.score desc, s.updated_at, s.owner_hash) as place, p.nickname, d.dept, s.score
    from turbulence_private.bests s
    join turbulence_private.players p using (owner_hash)
    join turbulence_private.homes d using (owner_hash)
    where s.venue = p_venue
    order by place limit 20
  ) r
$$;

create or replace function public.turbulence_depts() returns jsonb
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select d.dept, s.venue, s.score, row_number() over (partition by d.dept, s.venue order by s.score desc) as n
    from turbulence_private.bests s join turbulence_private.homes d using (owner_hash)
  ), cells as (
    select x.dept, x.ord, v.venue, coalesce(round(sum(r.score) / 5.0), 0)::integer as average
    from unnest(array['관광서비스과','카페경영과','외식조리과']) with ordinality as x(dept, ord)
    cross join unnest(array['cabin','cafe','banquet']) as v(venue)
    left join ranked r on r.dept = x.dept and r.venue = v.venue and r.n <= 5
    group by x.dept, x.ord, v.venue
  ), totals as (
    select dept, ord, sum(average)::integer as total, jsonb_object_agg(venue, average) as venues from cells group by dept, ord
  )
  select jsonb_agg(jsonb_build_object('dept', dept, 'total', total, 'venues', venues) order by total desc, ord) from totals
$$;

commit;
