create function public.str_lap_public_snapshot_v1(p_player uuid default null)
returns jsonb language sql stable security definer set search_path=''
as $$
 select jsonb_object_agg(c.course,jsonb_build_object(
   'entries',coalesce((select jsonb_agg(to_jsonb(top_row) order by top_row.ms,top_row.seq)
      from (select s.nickname,s.ms,s.team,s.weather,row_number() over(order by s.ms,s.reached,s.player) as seq
        from arcade_str.lap_records s where s.course=c.course order by s.ms,s.reached,s.player limit 3) top_row),'[]'::jsonb),
   'own',(select jsonb_build_object('ms',me.ms,'team',me.team,'rank',1+
      (select count(*) from arcade_str.lap_records o where o.course=c.course and (o.ms,o.reached,o.player)<(me.ms,me.reached,me.player)))
      from arcade_str.lap_records me where me.course=c.course and me.player=p_player)))
 from (values ('yard-v8c'::text),('hill-v8c'),('pass-v8c')) c(course)
$$;
revoke all on function public.str_lap_public_snapshot_v1(uuid) from public,anon,authenticated;
grant execute on function public.str_lap_public_snapshot_v1(uuid) to anon;
