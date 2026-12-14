-- Keep historical runs and the v2 API unchanged for older clients.
-- New arcade clients exclude the retired release recordings before aggregating.
create function public.ez2g_leaderboard_v3(p_song text default null)
returns table(nickname text,score bigint,played bigint,songs bigint)
language sql stable security definer set search_path = '' as $$
  with best as (
    select r.player,c.song,max(r.score) as score,count(*) as plays
    from ez2g_records.runs r join ez2g_records.charts c using(chart,mode)
    where c.song not in ('stand-muse','bell-muse') and (p_song is null or c.song=p_song)
    group by r.player,c.song
  ), totals as (
    select player,sum(best.score) as score,sum(plays)::bigint as played,count(*) as songs
    from best group by player
  )
  select p.nickname,t.score,t.played,t.songs from totals t join ez2g_records.players p on p.id=t.player
  order by t.score desc,t.songs desc,p.nickname_key,t.player limit 20
$$;
revoke all on function public.ez2g_leaderboard_v3(text) from public, anon, authenticated;
grant execute on function public.ez2g_leaderboard_v3(text) to anon, authenticated;
