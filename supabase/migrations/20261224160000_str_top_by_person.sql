-- 3번 STR: TOP 3와 「내 순위」를 랩이 아니라 사람(별명)별 최고 랩으로 보여 준다.
-- 저장된 랩은 하나도 바꾸지 않고, 보여 주는 함수 두 개만 바꾼다.
begin;

create or replace function public.str_rank_v3_snapshot(p_player uuid default null) returns jsonb
language sql stable security definer set search_path=''
as $$
 with best as (select distinct on(course,nickname) * from arcade_str.v3_all_laps
  order by course,nickname,ms,reached,run,lap)
 select jsonb_object_agg(c.course,jsonb_build_object(
  'entries',(select coalesce(jsonb_agg(jsonb_build_object('nickname',x.nickname,'ms',x.ms,'weather',x.weather,'team',x.team,'mode',x.mode) order by x.ms,x.reached,x.run,x.lap),'[]'::jsonb)
   from (select b.* from best b where b.course=c.course order by b.ms,b.reached,b.run,b.lap limit 3) x),
  'own',(select jsonb_build_object('ms',me.ms,'rank',1+(select count(*) from best b
    where b.course=c.course and b.nickname<>me.nickname and (b.ms,b.reached,b.run,b.lap)<(me.ms,me.reached,me.run,me.lap)))
   from (select * from arcade_str.v3_all_laps where course=c.course and player=p_player order by ms,reached,run,lap limit 1) me)
 )) from (values ('yard-v8c'::text),('hill-v8c'),('pass-v8c')) c(course);
$$;

create or replace function public.str_rank_v3_board(p_course text,p_page integer default 1) returns jsonb
language sql stable security definer set search_path=''
as $$
 with best as (select distinct on(nickname) * from arcade_str.v3_all_laps where course=p_course
  order by nickname,ms,reached,run,lap),
 x as (select * from best order by ms,reached,run,lap limit 21 offset ((greatest(1,least(coalesce(p_page,1),10000))-1)*20)),
 y as (select * from x order by ms,reached,run,lap limit 20)
 select jsonb_build_object('entries',(select coalesce(jsonb_agg(jsonb_build_object('nickname',nickname,'ms',ms,'weather',weather,'team',team,'mode',mode) order by ms,reached,run,lap),'[]'::jsonb) from y),'hasMore',(select count(*)>20 from x),'page',greatest(1,least(coalesce(p_page,1),10000)));
$$;

commit;
