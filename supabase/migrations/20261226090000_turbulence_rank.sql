-- 서광 오락실 15번 「난기류 서비스」 주간 순위
--
--  · 판을 시작할 때 ticket을 발급하고, 75초 뒤부터 30분까지 한 번만 기록을 받는다.
--  · 개인 순위는 무대별 주간 최고 점수 20명, 학과 순위는 무대별 상위 5명 평균의 합이다.
--  · 한 주는 월요일 0시(한국시간)부터이고, 학과는 그 주 첫 기록으로 정해진다.
--  · 기기 값은 해시만 저장한다. anon은 아래 공개 함수 네 개만 쓸 수 있고 표는 직접 볼 수 없다.
--  · 기존 게임의 표와 함수는 건드리지 않는다.
begin;

create schema turbulence_private;
revoke all on schema turbulence_private from public, anon, authenticated;

create table turbulence_private.tickets (
  ticket uuid primary key default gen_random_uuid(),
  owner_hash bytea not null,
  venue text not null check (venue in ('cabin','cafe','banquet')),
  started_at timestamptz not null default clock_timestamp(),
  used boolean not null default false,
  used_week date
);
create index turbulence_tickets_owner on turbulence_private.tickets (owner_hash, started_at);
create index turbulence_tickets_age on turbulence_private.tickets (started_at);
create table turbulence_private.players (
  owner_hash bytea primary key,
  nickname text not null check (char_length(nickname) between 2 and 12),
  nickname_key text generated always as (lower(nickname)) stored unique
);
create table turbulence_private.weekly_dept (
  week date not null,
  owner_hash bytea not null references turbulence_private.players on delete cascade,
  dept text not null check (dept in ('관광서비스과','카페경영과','외식조리과')),
  primary key (week, owner_hash)
);
create table turbulence_private.scores (
  week date not null,
  venue text not null check (venue in ('cabin','cafe','banquet')),
  owner_hash bytea not null,
  score integer not null check (score between 1 and 22500),
  delivered integer not null check (delivered between 1 and 25),
  updated_at timestamptz not null,
  primary key (week, venue, owner_hash),
  foreign key (week, owner_hash) references turbulence_private.weekly_dept on delete cascade
);
create index turbulence_scores_order on turbulence_private.scores (week, venue, score desc, updated_at, owner_hash);
alter table turbulence_private.tickets enable row level security;
alter table turbulence_private.players enable row level security;
alter table turbulence_private.weekly_dept enable row level security;
alter table turbulence_private.scores enable row level security;
revoke all on all tables in schema turbulence_private from public, anon, authenticated;

create function turbulence_private.week_of(p_at timestamptz) returns date
language sql immutable set search_path = '' as $$
  select date_trunc('week', p_at at time zone 'Asia/Seoul')::date
$$;

-- turbulence/js/rank.js의 nameProblem과 같은 규칙
create function turbulence_private.valid_nickname(p_name text) returns boolean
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

create function public.turbulence_start(p_owner text, p_venue text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare h bytea; issued uuid;
begin
  if p_owner is null or p_owner !~ '^[a-f0-9]{64}$' or p_venue is null or p_venue not in ('cabin','cafe','banquet') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_round');
  end if;
  h := extensions.digest(p_owner, 'sha256');
  perform pg_advisory_xact_lock(hashtextextended('turbulence:' || p_owner, 0));
  delete from turbulence_private.tickets where owner_hash = h and started_at < clock_timestamp() - interval '30 minutes';
  -- 다시 시작하기를 거듭한 학생을 막지 않고, 가장 오래된 미사용 판부터 지워 10개로 맞춘다.
  delete from turbulence_private.tickets where ticket in (
    select ticket from turbulence_private.tickets where owner_hash = h and not used order by started_at desc, ticket offset 9
  );
  -- 다시 오지 않는 기기의 지난 판도 한 번에 50개까지 치운다. 다른 사람이 쓰는 중인 줄은 건너뛴다.
  delete from turbulence_private.tickets where ticket in (
    select ticket from turbulence_private.tickets where started_at < clock_timestamp() - interval '30 minutes'
    order by started_at limit 50 for update skip locked
  );
  insert into turbulence_private.tickets (owner_hash, venue) values (h, p_venue) returning ticket into issued;
  return jsonb_build_object('ok', true, 'ticket', issued);
end;
$$;

create function turbulence_private.submit_at(p_owner text, p_ticket uuid, p_nickname text, p_dept text,
  p_score integer, p_delivered integer, p_now timestamptz) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  h bytea; t turbulence_private.tickets%rowtype; mine turbulence_private.scores%rowtype;
  this_week date := turbulence_private.week_of(p_now); placement bigint;
begin
  if p_owner is null or p_owner !~ '^[a-f0-9]{64}$' or p_ticket is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_round');
  end if;
  h := extensions.digest(p_owner, 'sha256');
  perform pg_advisory_xact_lock(hashtextextended('turbulence:' || p_owner, 0));
  select * into t from turbulence_private.tickets where ticket = p_ticket and owner_hash = h for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'invalid_round'); end if;

  if t.used then
    this_week := t.used_week;  -- 응답이 끊겨 다시 보낸 판: 저장하지 않고 같은 답을 준다.
  else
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
    insert into turbulence_private.weekly_dept (week, owner_hash, dept) values (this_week, h, p_dept) on conflict do nothing;
    insert into turbulence_private.scores as s (week, venue, owner_hash, score, delivered, updated_at)
    values (this_week, t.venue, h, p_score, p_delivered, p_now)
    on conflict (week, venue, owner_hash) do update
      set score = excluded.score, delivered = excluded.delivered, updated_at = excluded.updated_at
      where excluded.score > s.score;
    update turbulence_private.tickets set used = true, used_week = this_week where ticket = p_ticket;
  end if;

  select * into mine from turbulence_private.scores where week = this_week and venue = t.venue and owner_hash = h;
  select count(*) + 1 into placement from turbulence_private.scores s
  where s.week = this_week and s.venue = t.venue
    and (s.score > mine.score or (s.score = mine.score and (s.updated_at, s.owner_hash) < (mine.updated_at, mine.owner_hash)));
  return jsonb_build_object('ok', true, 'best', mine.score, 'place', placement,
    'nickname', (select nickname from turbulence_private.players where owner_hash = h),
    'dept', (select dept from turbulence_private.weekly_dept where week = this_week and owner_hash = h));
end;
$$;

create function public.turbulence_submit(p_owner text, p_ticket uuid, p_nickname text, p_dept text, p_score integer, p_delivered integer) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select turbulence_private.submit_at(p_owner, p_ticket, p_nickname, p_dept, p_score, p_delivered, clock_timestamp())
$$;

create function public.turbulence_board(p_venue text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('place', r.place, 'nickname', r.nickname, 'dept', r.dept, 'score', r.score) order by r.place), '[]'::jsonb)
  from (
    select row_number() over (order by s.score desc, s.updated_at, s.owner_hash) as place, p.nickname, d.dept, s.score
    from turbulence_private.scores s
    join turbulence_private.players p using (owner_hash)
    join turbulence_private.weekly_dept d using (week, owner_hash)
    where s.week = turbulence_private.week_of(now()) and s.venue = p_venue
    order by place limit 20
  ) r
$$;

create function public.turbulence_depts() returns jsonb
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select d.dept, s.venue, s.score, row_number() over (partition by d.dept, s.venue order by s.score desc) as n
    from turbulence_private.scores s join turbulence_private.weekly_dept d using (week, owner_hash)
    where s.week = turbulence_private.week_of(now())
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

revoke all on all functions in schema turbulence_private from public, anon, authenticated;
revoke all on function public.turbulence_start(text, text), public.turbulence_submit(text, uuid, text, text, integer, integer),
  public.turbulence_board(text), public.turbulence_depts() from public, anon, authenticated;
grant execute on function public.turbulence_start(text, text), public.turbulence_submit(text, uuid, text, text, integer, integer),
  public.turbulence_board(text), public.turbulence_depts() to anon, authenticated;

commit;
