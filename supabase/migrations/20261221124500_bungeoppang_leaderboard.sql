-- 14번 서광 붕어빵 타이쿤 · 10일 장사 / 무한 장사 전교생 공동 순위표
-- 기기의 개인 기록(localStorage)은 그대로 두고, 별명을 정한 기록만 기기 토큰(해시)별 최고 매출로 올린다.
begin;

create schema if not exists bungeoppang_private;
revoke all on schema bungeoppang_private from public, anon, authenticated;

create table if not exists bungeoppang_private.scores (
  owner_hash bytea not null,
  mode text not null check (mode in ('tenDay','endless')),
  nickname text not null check (char_length(nickname) between 1 and 12),
  sales bigint not null check (sales > 0 and sales <= 1000000000),
  days integer not null check (days between 1 and 10000),
  served integer not null check (served between 0 and 100000),
  max_combo integer not null check (max_combo between 0 and 100000),
  updated_at timestamptz not null,
  primary key (owner_hash, mode)
);
create index if not exists bungeoppang_private_scores_order
  on bungeoppang_private.scores (mode, sales desc, updated_at asc, owner_hash asc);

alter table bungeoppang_private.scores enable row level security;
revoke all on all tables in schema bungeoppang_private from public, anon, authenticated;

create or replace function public.bungeoppang_submit_score(
  p_token text,
  p_mode text,
  p_nickname text,
  p_sales bigint,
  p_days integer,
  p_served integer,
  p_max_combo integer
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  h bytea;
  v_name text := btrim(coalesce(p_nickname, ''));
  saved bungeoppang_private.scores%rowtype;
  at_time timestamptz := clock_timestamp();
  placement bigint;
begin
  if p_token is null or length(p_token) <> 64 or p_token !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_token');
  end if;
  if p_mode is null or p_mode not in ('tenDay', 'endless') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_mode');
  end if;
  if v_name is null or char_length(v_name) < 1 or char_length(v_name) > 12
     or v_name ~ '[[:cntrl:]]'
     or lower(v_name) ~ '(fuck|shit|bitch|asshole)' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_nickname');
  end if;
  if p_sales is null or p_sales <= 0 or p_sales > 1000000000
     or p_days is null or p_served is null or p_max_combo is null
     or p_days < 1 or p_days > 10000
     or (p_mode = 'tenDay' and p_days <> 10)
     or p_served < 0 or p_served > 100000
     or p_max_combo < 0 or p_max_combo > 100000 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_score');
  end if;
  h := extensions.digest(p_token, 'sha256');
  insert into bungeoppang_private.scores as s
    (owner_hash, mode, nickname, sales, days, served, max_combo, updated_at)
  values (h, p_mode, v_name, p_sales, p_days, p_served, p_max_combo, at_time)
  on conflict (owner_hash, mode) do update set
    nickname = excluded.nickname,
    sales = case when excluded.sales > s.sales then excluded.sales else s.sales end,
    days = case when excluded.sales > s.sales then excluded.days else s.days end,
    served = case when excluded.sales > s.sales then excluded.served else s.served end,
    max_combo = case when excluded.sales > s.sales then excluded.max_combo else s.max_combo end,
    updated_at = case when excluded.sales > s.sales then excluded.updated_at else s.updated_at end;
  select * into saved from bungeoppang_private.scores where owner_hash = h and mode = p_mode;
  select count(*) + 1 into placement from bungeoppang_private.scores b
    where b.mode = p_mode
      and (b.sales > saved.sales
        or (b.sales = saved.sales and (b.updated_at, b.owner_hash) < (saved.updated_at, saved.owner_hash)));
  return jsonb_build_object(
    'ok', true,
    'mode', saved.mode,
    'nickname', saved.nickname,
    'sales', saved.sales,
    'days', saved.days,
    'served', saved.served,
    'max_combo', saved.max_combo,
    'place', placement
  );
end;
$$;

create or replace function public.bungeoppang_leaderboard(p_mode text, p_limit integer default 20)
returns table (place bigint, nickname text, sales bigint, days integer, served integer, max_combo integer, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select row_number() over (order by s.sales desc, s.updated_at asc, s.owner_hash asc) as place,
         s.nickname, s.sales, s.days, s.served, s.max_combo, s.updated_at
  from bungeoppang_private.scores s
  where s.mode = p_mode
  order by s.sales desc, s.updated_at asc, s.owner_hash asc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

create or replace function public.bungeoppang_my_rank(p_token text)
returns table (mode text, nickname text, sales bigint, days integer, served integer, max_combo integer, place bigint, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.mode, m.nickname, m.sales, m.days, m.served, m.max_combo,
    (select count(*) + 1 from bungeoppang_private.scores b
      where b.mode = m.mode
        and (b.sales > m.sales
          or (b.sales = m.sales and (b.updated_at, b.owner_hash) < (m.updated_at, m.owner_hash)))) as place,
    m.updated_at
  from bungeoppang_private.scores m
  where m.owner_hash = case
    when p_token is not null and length(p_token) = 64 and p_token ~ '^[a-f0-9]{64}$'
      then extensions.digest(p_token, 'sha256')
    else null
  end
  order by m.mode;
$$;

revoke all on function public.bungeoppang_submit_score(text,text,text,bigint,integer,integer,integer) from public, anon, authenticated;
revoke all on function public.bungeoppang_leaderboard(text,integer) from public, anon, authenticated;
revoke all on function public.bungeoppang_my_rank(text) from public, anon, authenticated;
grant execute on function public.bungeoppang_submit_score(text,text,text,bigint,integer,integer,integer) to anon, authenticated;
grant execute on function public.bungeoppang_leaderboard(text,integer) to anon, authenticated;
grant execute on function public.bungeoppang_my_rank(text) to anon, authenticated;

commit;
