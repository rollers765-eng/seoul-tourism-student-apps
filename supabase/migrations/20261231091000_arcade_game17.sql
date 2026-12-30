-- 서광 오락실 17번 「서광 랠리」 등록: 인기 집계 1~17, 이용 집계 arcade-17
-- 허용 범위만 넓히며 지금까지 쌓인 숫자는 그대로 둔다.
begin;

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
  add constraint launches_game_check check (game between 1 and 17);

create or replace function public.arcade_launch_v1(p_game integer) returns void
language sql volatile security definer set search_path='' as $$
  insert into arcade_popularity.launches(hour_at,game,launches)
  select date_trunc('hour',now()),p_game,1 where p_game between 1 and 17
  on conflict(hour_at,game)
  do update set launches=arcade_popularity.launches.launches+1;
$$;

revoke all on function public.arcade_launch_v1(integer) from public,anon,authenticated;
grant execute on function public.arcade_launch_v1(integer) to anon,authenticated;

-- 20261227091000_arcade_game16.sql의 함수에서 허용 목록에 arcade-17만 더했다.
create or replace function sths_usage.consume_ping_v1() returns trigger language plpgsql security definer set search_path = '' as $$
declare
 lnow timestamp without time zone := pg_catalog.now() at time zone 'Asia/Seoul';
 d date := lnow::date;
 w date := pg_catalog.date_trunc('week',lnow)::date;
 m date := pg_catalog.date_trunc('month',lnow)::date;
 scope text;
begin
 if new.app is null or new.app not in ('accounting-blast','accounting-final','accounting-library','accounting-materials','accounting-study','accounting-system','accounting-village','accounting-village-2','ai-attitude-lesson','ai-classroom','arcade','arcade-01','arcade-03','arcade-04','arcade-05','arcade-06','arcade-07','arcade-08','arcade-09','arcade-10','arcade-11','arcade-12','arcade-13','arcade-14','arcade-15','arcade-16','arcade-17','broadcast','bungae-school','business-finance','career-explore','career-lesson','career-prompt','interview','major-guide','portal','startup-idea','store-sales','successful-career','winter-quest') or new.day_bucket is null or new.week_bucket is null or new.month_bucket is null
 or new.day_bucket not between 0 and 4095 or new.week_bucket not between 0 and 4095 or new.month_bucket not between 0 and 4095 then return null; end if;
 insert into sths_usage.hourly(hour_kst,app,views) values(pg_catalog.date_trunc('hour',lnow),new.app,1)
 on conflict(hour_kst,app) do update set views=sths_usage.hourly.views+1;
 foreach scope in array array['all',new.app] loop
  insert into sths_usage.periods(period,starts,app,views,occupied) values
    ('day',d,scope,1,pg_catalog.set_bit(B'0'::bit(4096),new.day_bucket,1)),
    ('week',w,scope,1,pg_catalog.set_bit(B'0'::bit(4096),new.week_bucket,1)),
    ('month',m,scope,1,pg_catalog.set_bit(B'0'::bit(4096),new.month_bucket,1))
  on conflict(period,starts,app) do update set views=sths_usage.periods.views+1,occupied=sths_usage.periods.occupied | excluded.occupied;
 end loop;
 return null;
end
$$;
revoke execute on function sths_usage.consume_ping_v1() from public,anon,authenticated;

commit;
