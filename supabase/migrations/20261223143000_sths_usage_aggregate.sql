-- Anonymous aggregate telemetry; no raw event log or individual identifiers.
create schema sths_usage;
revoke all on schema sths_usage from public,anon,authenticated;
create table sths_usage.hourly(hour_kst timestamp without time zone not null, app text not null, views bigint not null default 0 check(views>=0), primary key(hour_kst,app));
create table sths_usage.periods(period text not null check(period in ('day','week','month')),starts date not null,app text not null,views bigint not null default 0 check(views>=0),occupied bit(4096) not null default B'0'::bit(4096),primary key(period,starts,app));
alter table sths_usage.hourly enable row level security;
alter table sths_usage.periods enable row level security;
revoke all on all tables in schema sths_usage from public,anon,authenticated;
-- Data API input adapter: trigger consumes each event and returns NULL, so no input row is retained.
create table public.sths_usage_ping_v1(app text not null, day_bucket integer not null,week_bucket integer not null,month_bucket integer not null);
alter table public.sths_usage_ping_v1 enable row level security;
revoke all on public.sths_usage_ping_v1 from public,anon,authenticated;
grant insert on public.sths_usage_ping_v1 to anon,authenticated;
create policy usage_ingest_only on public.sths_usage_ping_v1 for insert to anon,authenticated with check(true);
create function sths_usage.consume_ping_v1() returns trigger language plpgsql security definer set search_path = '' as $$
declare
 lnow timestamp without time zone := pg_catalog.now() at time zone 'Asia/Seoul';
 d date := lnow::date;
 w date := pg_catalog.date_trunc('week',lnow)::date;
 m date := pg_catalog.date_trunc('month',lnow)::date;
 scope text;
begin
 if new.app is null or new.app not in ('accounting-blast','accounting-final','accounting-library','accounting-materials','accounting-study','accounting-system','accounting-village','accounting-village-2','ai-attitude-lesson','ai-classroom','arcade','arcade-01','arcade-03','arcade-04','arcade-05','arcade-06','arcade-07','arcade-08','arcade-09','arcade-10','arcade-11','arcade-12','arcade-13','arcade-14','broadcast','bungae-school','business-finance','career-explore','career-lesson','career-prompt','interview','major-guide','portal','startup-idea','store-sales','successful-career','winter-quest') or new.day_bucket is null or new.week_bucket is null or new.month_bucket is null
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
create trigger consume_usage_ping_v1 before insert on public.sths_usage_ping_v1 for each row execute function sths_usage.consume_ping_v1();
create view sths_usage.report with (security_invoker=true) as
select period,starts,app,views,case when bit_count(occupied)=4096 then null else round(-4096 * ln(1-bit_count(occupied)::numeric/4096))::bigint end as estimated_browsers from sths_usage.periods;
revoke all on sths_usage.report from public,anon,authenticated;
