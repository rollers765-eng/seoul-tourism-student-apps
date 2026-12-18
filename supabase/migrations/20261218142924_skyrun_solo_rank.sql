-- Solo-only board. No existing game tables or local scores are modified.
create schema if not exists skyrun_private;
revoke all on schema skyrun_private from public, anon, authenticated;
create table skyrun_private.tickets (
  owner_hash bytea primary key,
  ticket uuid not null,
  started_at timestamptz not null,
  used boolean not null default false
);
create table skyrun_private.best (
  owner_hash bytea primary key,
  nickname text not null,
  nickname_key text generated always as (lower(nickname)) stored unique,
  score integer not null check (score between 1 and 6010),
  passed integer not null check (passed between 1 and 13),
  centers integer not null check (centers between 0 and passed),
  best_combo integer not null check (best_combo between 0 and centers),
  updated_at timestamptz not null
);
create index skyrun_best_order on skyrun_private.best (score desc, updated_at, owner_hash);
alter table skyrun_private.best enable row level security;
alter table skyrun_private.tickets enable row level security;
revoke all on all tables in schema skyrun_private from public, anon, authenticated;

create function public.skyrun_start_round(p_owner text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare h bytea; issued uuid; at_time timestamptz := clock_timestamp();
begin
  if p_owner is null or length(p_owner) <> 64 or p_owner !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok',false,'reason','invalid_round');
  end if;
  h := extensions.digest(p_owner,'sha256');
  insert into skyrun_private.tickets as t (owner_hash,ticket,started_at)
  values (h,gen_random_uuid(),at_time)
  on conflict (owner_hash) do update set ticket=excluded.ticket,started_at=excluded.started_at,used=false
  where t.started_at < at_time - interval '2 seconds'
  returning ticket into issued;
  if issued is null then
    select ticket into issued from skyrun_private.tickets
    where owner_hash=h and not used;
  end if;
  return jsonb_build_object('ok',issued is not null,'ticket',issued);
end;
$$;

create function public.skyrun_leaderboard()
returns table (place bigint,nickname text,score integer,passed integer,centers integer,best_combo integer,updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select row_number() over (order by b.score desc,b.updated_at,b.owner_hash),b.nickname,b.score,b.passed,b.centers,b.best_combo,b.updated_at
  from skyrun_private.best b order by b.score desc,b.updated_at,b.owner_hash limit 20
$$;

create function public.skyrun_submit_round(p_owner text,p_ticket uuid,p_nickname text,p_events text,
  p_remaining double precision,p_completed boolean,p_score integer,p_passed integer,p_centers integer,p_combo integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  h bytea; name text := btrim(p_nickname);
  t skyrun_private.tickets%rowtype; saved skyrun_private.best%rowtype;
  at_time timestamptz := clock_timestamp();
  gate integer := 0; points integer := 0; passes integer := 0; centers_count integer := 0;
  combo_count integer := 0; best_count integer := 0; last_miss boolean := false;
  c text; i integer; placement bigint;
begin
  if p_owner is null or length(p_owner) <> 64 or p_owner !~ '^[a-f0-9]{64}$' or p_ticket is null then
    return jsonb_build_object('ok',false,'reason','invalid_round');
  end if;
  if name is null or char_length(name) not between 2 and 12 or name !~ '^[가-힣a-zA-Z0-9_-]+$'
     or name !~ '[가-힣a-zA-Z]' or lower(name) ~ '(fuck|shit|시발|씨발|병신|개새끼|좆|ㅅㅂ)' then
    return jsonb_build_object('ok',false,'reason','nickname_invalid');
  end if;
  h := extensions.digest(p_owner,'sha256');
  select * into t from skyrun_private.tickets where owner_hash=h and ticket=p_ticket for update;
  if not found or t.started_at < at_time - interval '30 minutes' then
    return jsonb_build_object('ok',false,'reason','invalid_round');
  end if;
  if not t.used then
    if p_events is null or length(p_events) not between 1 and 14 or p_events !~ '^[CMPS]+$'
      or p_completed is null or p_remaining is null or not (p_remaining between 0 and 60)
      or (not p_completed and p_remaining <> 0)
      or extract(epoch from at_time-t.started_at)+2 < 60-p_remaining
      or p_score is null or p_passed is null or p_centers is null or p_combo is null then
      return jsonb_build_object('ok',false,'reason','invalid_round');
    end if;
    for i in 1..length(p_events) loop
      c := substr(p_events,i,1);
      if gate >= 13 or (c='M' and gate>=12) or (c='S' and (gate<>12 or last_miss)) then
        return jsonb_build_object('ok',false,'reason','invalid_round');
      end if;
      if c='S' then combo_count:=0; last_miss:=true; continue; end if;
      gate:=gate+1;
      if c='M' then combo_count:=0;continue;end if;
      passes:=passes+1;
      if c='C' then
        combo_count:=combo_count+1;centers_count:=centers_count+1;
        best_count:=greatest(best_count,combo_count);points:=points+250+20*(combo_count-1);
      else combo_count:=0;points:=points+100;
      end if;
    end loop;
    if p_completed then points:=points+ceil(p_remaining)::integer*20;end if;
    if p_completed<>(gate=13) or passes<1 or 60-p_remaining<passes*0.6
       or points<>p_score or passes<>p_passed or centers_count<>p_centers or best_count<>p_combo then
      return jsonb_build_object('ok',false,'reason','invalid_round');
    end if;
    begin
      insert into skyrun_private.best as b (owner_hash,nickname,score,passed,centers,best_combo,updated_at)
      values(h,name,points,passes,centers_count,best_count,at_time)
      on conflict(owner_hash) do update set
        nickname=excluded.nickname,
        score=greatest(b.score,excluded.score),
        passed=case when excluded.score>b.score then excluded.passed else b.passed end,
        centers=case when excluded.score>b.score then excluded.centers else b.centers end,
        best_combo=case when excluded.score>b.score then excluded.best_combo else b.best_combo end,
        updated_at=case when excluded.score>b.score then excluded.updated_at else b.updated_at end;
    exception when unique_violation then
      return jsonb_build_object('ok',false,'reason','nickname_in_use');
    end;
    update skyrun_private.tickets set used=true where owner_hash=h;
  end if;
  select * into saved from skyrun_private.best where owner_hash=h;
  select count(*)+1 into placement from skyrun_private.best b where b.score>saved.score
    or (b.score=saved.score and (b.updated_at,b.owner_hash)<(saved.updated_at,saved.owner_hash));
  return jsonb_build_object('ok',true,'nickname',saved.nickname,'score',saved.score,'place',placement);
end;
$$;
revoke all on function public.skyrun_start_round(text), public.skyrun_leaderboard(),
  public.skyrun_submit_round(text,uuid,text,text,double precision,boolean,integer,integer,integer,integer)
  from public,anon,authenticated;
grant execute on function public.skyrun_start_round(text), public.skyrun_leaderboard(),
  public.skyrun_submit_round(text,uuid,text,text,double precision,boolean,integer,integer,integer,integer)
  to anon,authenticated;
