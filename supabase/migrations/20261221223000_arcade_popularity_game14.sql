-- 서광오락실 인기 TOP 3: 14번 「서광 붕어빵 타이쿤」 정식 오픈 반영
-- (13번 DJ서광비트Gem은 출시예정 티저라 집계 대상에서 제외, 허용 범위는 1~14)
do $$
declare c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'arcade_popularity.launches'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%game%'
  loop
    execute format('alter table arcade_popularity.launches drop constraint %I', c.conname);
  end loop;
end $$;

alter table arcade_popularity.launches
  add constraint launches_game_check check (game between 1 and 14);

create or replace function public.arcade_launch_v1(p_game integer) returns void
language sql volatile security definer set search_path='' as $$
  insert into arcade_popularity.launches(hour_at,game,launches)
  select date_trunc('hour',now()),p_game,1 where p_game between 1 and 14
  on conflict(hour_at,game)
  do update set launches=arcade_popularity.launches.launches+1;
$$;

revoke all on function public.arcade_launch_v1(integer) from public,anon,authenticated;
grant execute on function public.arcade_launch_v1(integer) to anon,authenticated;
