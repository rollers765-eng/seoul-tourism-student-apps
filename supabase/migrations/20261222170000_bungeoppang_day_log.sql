-- 14번 서광 붕어빵 타이쿤 · 하루 장사마다 누가기록 + 순위표 반영 (선생님 지시 2026-12-22)
--  · 새 표 bungeoppang_private.day_log 에 하루 장사 결과를 한 줄씩 쌓는다(지우거나 덮어쓰지 않음).
--  · 같은 하루 기록이 대기열 재전송으로 두 번 와도 (기기, 장사 기록 번호)로 한 번만 쌓인다.
--  · 10일 장사는 목표를 채운 날, 무한 장사는 하루가 끝날 때마다 그때까지의 누적 매출로
--    기존 순위표(bungeoppang_private.scores)의 기기별 최고 매출을 갱신한다(더 높을 때만).
--  · 기존 scores 행·기존 함수 3개(submit_score·leaderboard·my_rank)는 그대로 둔다.
--  · 재실행해도 안전하다(create ... if not exists / create or replace).
begin;

create table if not exists bungeoppang_private.day_log (
  id bigint generated always as identity primary key,
  owner_hash bytea not null,
  event_id text not null check (event_id ~ '^[a-f0-9]{16}$'),
  run_id text not null check (run_id ~ '^[a-f0-9]{16}$'),
  mode text not null check (mode in ('tenDay','endless')),
  nickname text not null check (char_length(nickname) between 1 and 12),
  day integer not null check (day between 1 and 10000),
  day_sales bigint not null check (day_sales between 0 and 100000000),
  total bigint not null check (total between 0 and 1000000000),
  served integer not null check (served between 0 and 100000),
  max_combo integer not null check (max_combo between 0 and 100000),
  won boolean not null,
  created_at timestamptz not null default clock_timestamp(),
  unique (owner_hash, event_id)
);
create index if not exists bungeoppang_private_day_log_run
  on bungeoppang_private.day_log (owner_hash, run_id, day);
create index if not exists bungeoppang_private_day_log_time
  on bungeoppang_private.day_log (created_at desc);

alter table bungeoppang_private.day_log enable row level security;
revoke all on bungeoppang_private.day_log from public, anon, authenticated;

create or replace function public.bungeoppang_log_day(
  p_token text,
  p_event text,
  p_run text,
  p_mode text,
  p_nickname text,
  p_day integer,
  p_day_sales bigint,
  p_total bigint,
  p_served integer,
  p_max_combo integer,
  p_won boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  h bytea;
  v_name text := btrim(coalesce(p_nickname, ''));
  saved bungeoppang_private.scores%rowtype;
  at_time timestamptz := clock_timestamp();
  placement bigint;
  logged boolean := false;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_token');
  end if;
  if p_event is null or p_event !~ '^[a-f0-9]{16}$' or p_run is null or p_run !~ '^[a-f0-9]{16}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_event');
  end if;
  if p_mode is null or p_mode not in ('tenDay', 'endless') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_mode');
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 12
     or v_name ~ '[[:cntrl:]]'
     or lower(v_name) ~ '(fuck|shit|bitch|asshole)' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_nickname');
  end if;
  if p_day is null or p_day_sales is null or p_total is null or p_served is null or p_max_combo is null or p_won is null
     or p_day < 1 or p_day > 10000 or (p_mode = 'tenDay' and p_day > 10)
     or p_day_sales < 0 or p_day_sales > 100000000
     or p_total < 0 or p_total > 1000000000
     or p_served < 0 or p_served > 100000
     or p_max_combo < 0 or p_max_combo > 100000 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_score');
  end if;
  h := extensions.digest(p_token, 'sha256');

  insert into bungeoppang_private.day_log
    (owner_hash, event_id, run_id, mode, nickname, day, day_sales, total, served, max_combo, won, created_at)
  values (h, p_event, p_run, p_mode, v_name, p_day, p_day_sales, p_total, p_served, p_max_combo, p_won, at_time)
  on conflict (owner_hash, event_id) do nothing;
  logged := found;

  if p_total > 0 and (p_won or p_mode = 'endless') then
    insert into bungeoppang_private.scores as s
      (owner_hash, mode, nickname, sales, days, served, max_combo, updated_at)
    values (h, p_mode, v_name, p_total, p_day, p_served, p_max_combo, at_time)
    on conflict (owner_hash, mode) do update set
      nickname = excluded.nickname,
      sales = case when excluded.sales > s.sales then excluded.sales else s.sales end,
      days = case when excluded.sales > s.sales then excluded.days else s.days end,
      served = case when excluded.sales > s.sales then excluded.served else s.served end,
      max_combo = case when excluded.sales > s.sales then excluded.max_combo else s.max_combo end,
      updated_at = case when excluded.sales > s.sales then excluded.updated_at else s.updated_at end;
  end if;

  select * into saved from bungeoppang_private.scores where owner_hash = h and mode = p_mode;
  if not found then
    return jsonb_build_object('ok', true, 'logged', logged, 'mode', p_mode, 'nickname', v_name, 'place', null);
  end if;
  select count(*) + 1 into placement from bungeoppang_private.scores b
    where b.mode = p_mode
      and (b.sales > saved.sales
        or (b.sales = saved.sales and (b.updated_at, b.owner_hash) < (saved.updated_at, saved.owner_hash)));
  return jsonb_build_object(
    'ok', true,
    'logged', logged,
    'mode', saved.mode,
    'nickname', saved.nickname,
    'sales', saved.sales,
    'days', saved.days,
    'place', placement
  );
end;
$$;

revoke all on function public.bungeoppang_log_day(text,text,text,text,text,integer,bigint,bigint,integer,integer,boolean) from public, anon, authenticated;
grant execute on function public.bungeoppang_log_day(text,text,text,text,text,integer,bigint,bigint,integer,integer,boolean) to anon, authenticated;

commit;
