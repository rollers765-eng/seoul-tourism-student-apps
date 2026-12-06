begin;
create table arcade_str.v3_runs(
 run uuid primary key, player uuid not null, course text not null,
 weather text not null, mode text not null, team text not null, started bigint not null,
 splits integer[] not null default '{}', committed jsonb,
 unique (player,run)
);
create index str_v3_runs_player on arcade_str.v3_runs(player,started desc);
create index str_v3_runs_gc on arcade_str.v3_runs(started);
create table arcade_str.v3_laps(
 run uuid not null, lap smallint not null check(lap between 1 and 3),
 player uuid not null, course text not null, mode text not null check(mode in ('C','S','T')),
 team text not null check(team in ('카페경영과','관광서비스과','외식조리과')),
 ms integer not null check(ms>0), reached bigint not null, nickname text not null, weather text not null,
 primary key(run,lap)
);
create index str_v3_course_time on arcade_str.v3_laps(course,ms,reached,run,lap);
create index str_v3_course_player on arcade_str.v3_laps(player,course,ms,reached,run,lap);
alter table arcade_str.v3_runs enable row level security;
alter table arcade_str.v3_laps enable row level security;
revoke all on arcade_str.v3_runs,arcade_str.v3_laps from public,anon,authenticated;
create view arcade_str.v3_all_laps as
 select course,player,mode,team,ms,reached,nickname,weather,run,lap from arcade_str.v3_laps where true
 union all
 select course,player,null::text,team,ms,reached,nickname,weather,player,0::smallint from arcade_str.lap_records;
revoke all on arcade_str.v3_all_laps from public,anon,authenticated;
create function public.str_rank_v3_board(p_course text,p_page integer default 1) returns jsonb
language sql stable security definer set search_path=''
as $$
 with x as (select * from arcade_str.v3_all_laps where course=p_course
 order by ms,reached,run,lap limit 21 offset ((greatest(1,least(coalesce(p_page,1),10000))-1)*20)),
 y as (select * from x order by ms,reached,run,lap limit 20)
 select jsonb_build_object('entries',(select coalesce(jsonb_agg(jsonb_build_object('nickname',nickname,'ms',ms,'weather',weather,'team',team,'mode',mode) order by ms,reached,run,lap),'[]'::jsonb) from y),'hasMore',(select count(*)>20 from x),'page',greatest(1,least(coalesce(p_page,1),10000)));
$$;
create function public.str_rank_v3_snapshot(p_player uuid default null) returns jsonb
language sql stable security definer set search_path=''
as $$
 select jsonb_object_agg(c.course,jsonb_build_object(
  'entries',(select coalesce(jsonb_agg(jsonb_build_object('nickname',x.nickname,'ms',x.ms,'weather',x.weather,'team',x.team,'mode',x.mode) order by x.ms,x.reached,x.run,x.lap),'[]'::jsonb)
   from (select l.* from arcade_str.v3_all_laps l where l.course=c.course order by l.ms,l.reached,l.run,l.lap limit 3) x),
  'own',(select jsonb_build_object('ms',me.ms,'rank',1+(select count(*) from arcade_str.v3_all_laps l
    where l.course=c.course and (l.ms,l.reached,l.run,l.lap)<(me.ms,me.reached,me.run,me.lap)))
   from (select * from arcade_str.v3_all_laps where course=c.course and player=p_player order by ms,reached,run,lap limit 1) me)
 )) from (values ('yard-v8c'::text),('hill-v8c'),('pass-v8c')) c(course);
$$;
create function public.str_rank_v3_teams() returns jsonb
language sql stable security definer set search_path=''
as $$
 with best as (select distinct on(course,team) course,team,ms,reached,run,lap from arcade_str.v3_all_laps
 where team is not null order by course,team,ms,reached,run,lap),
 ranked as (select course,team,ms,(row_number() over(partition by course order by ms,reached,run,lap))::integer as course_position from best)
 select jsonb_build_object('best',coalesce(jsonb_agg(to_jsonb(ranked)),'[]'::jsonb)) from ranked;
$$;
revoke all on function public.str_rank_v3_snapshot(uuid),public.str_rank_v3_teams(),public.str_rank_v3_board(text,integer) from public,anon,authenticated;
grant execute on function public.str_rank_v3_snapshot(uuid),public.str_rank_v3_teams(),public.str_rank_v3_board(text,integer) to anon;
create function public.str_rank_v3_write(p_action text,p_player uuid,p_run uuid,p_course text,p_weather text,p_mode text,p_team text,p_splits integer[],p_nickname text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 t bigint:=floor(extract(epoch from clock_timestamp())*1000);
 r arcade_str.v3_runs%rowtype;
 i integer; n integer; prev integer:=0; last_lap integer:=0; best integer:=480001;
 result jsonb; minimum integer;
begin
 if p_player is null or p_run is null then return jsonb_build_object('code','invalid'); end if;
 perform pg_advisory_xact_lock(hashtextextended(p_player::text, 321));
 select * into r from arcade_str.v3_runs where player=p_player and run=p_run;
 if p_action='start' then
  if not (p_course=any(array['yard-v8c','hill-v8c','pass-v8c'])
      and p_weather=any(array['맑음','비','눈'])) or p_course is null or p_weather is null or p_mode is null or p_mode not in ('C','S','T') or p_team is null or p_team not in ('카페경영과','관광서비스과','외식조리과') then
    return jsonb_build_object('code','invalid');
  end if;
  if r.run is null then
   if (select count(*) from arcade_str.v3_runs where player=p_player and started>t-3600000)>=90
    then return jsonb_build_object('code','limited'); end if;
   insert into arcade_str.v3_runs(run,player,course,weather,mode,team,started)
   values(p_run,p_player,p_course,p_weather,p_mode,p_team,t) on conflict do nothing;
   if not found then return jsonb_build_object('code','invalid'); end if;
   if get_byte(uuid_send(p_run),15)<3 then
    delete from arcade_str.v3_runs where started<t-7200000;
   end if;
  elsif r.course<>p_course or r.weather<>p_weather or r.mode is distinct from p_mode or r.team is distinct from p_team then
   return jsonb_build_object('code','invalid');
  end if;
  return jsonb_build_object('started',true);
 end if;
 if r.run is null or r.started<t-7200000 then return jsonb_build_object('code','expired'); end if;
 if r.committed is not null then return r.committed; end if;
 minimum:=case r.course when 'yard-v8c' then 2600 when 'hill-v8c' then 3200 else 3450 end;
 n:=coalesce(cardinality(p_splits),0);
 if p_action not in ('gate','submit') or n not between 1 and 12 or
    (p_action='submit' and (n<>12 or p_nickname is null or p_nickname !~ '^[A-Za-z0-9가-힣][A-Za-z0-9가-힣_-]{1,11}$' or p_nickname !~ '[A-Za-z가-힣]'))
  then return jsonb_build_object('code','invalid'); end if;
 for i in 1..n loop
  if p_splits[i] is null or p_splits[i]-prev not between minimum and 120000
      or p_splits[i]>t-r.started+1500
      or (i<=cardinality(r.splits) and p_splits[i]<>r.splits[i]) then
    return jsonb_build_object('code','split','step',i);
  end if;
  prev:=p_splits[i];
  if i%4=0 then
   if prev-last_lap not between 10000 and 480000 then return jsonb_build_object('code','split','step',i); end if;
   best:=least(best,prev-last_lap);last_lap:=prev;
  end if;
 end loop;
 if (p_action='submit' and cardinality(r.splits)<>12)
     or (p_action='gate' and n>cardinality(r.splits)+1) then
  return jsonb_build_object('code','split');
 end if;
 if n>cardinality(r.splits) then update arcade_str.v3_runs set splits=p_splits where run=r.run; end if;
 if p_action='gate' then return jsonb_build_object('ok',true); end if;
 insert into arcade_str.v3_laps(run,lap,player,course,mode,team,ms,reached,nickname,weather)
 select r.run,k,r.player,r.course,r.mode,r.team,p_splits[k*4]-case when k=1 then 0 else p_splits[(k-1)*4] end,t,p_nickname,r.weather
 from generate_series(1,3) k;
 result:=jsonb_build_object('saved',true,'laps',3,'best',best);
 update arcade_str.v3_runs set committed=result where run=r.run;
 return result;
end;
$$;
revoke all on function public.str_rank_v3_write(text,uuid,uuid,text,text,text,text,integer[],text) from public,anon,authenticated;
grant execute on function public.str_rank_v3_write(text,uuid,uuid,text,text,text,text,integer[],text) to service_role;
commit;
