-- Align validation with the current post-arrangement playable charts.
insert into ez2g_records.charts(chart,song,mode,note_count,max_bonus) values
('growing-idol','growing-idol','easy',131,240),
('growing-idol','growing-idol','normal',275,240),
('growing-idol-bass-pedal','growing-idol','easy',135,240),
('growing-idol-bass-pedal','growing-idol','normal',279,240),
('this-is-the-way','this-is-the-way','easy',133,240),
('this-is-the-way','this-is-the-way','normal',225,240),
('this-is-the-way-bass-pedal','this-is-the-way','easy',130,360),
('this-is-the-way-bass-pedal','this-is-the-way','normal',210,480),
('bell','bell','easy',122,240),
('bell','bell','normal',178,330),
('bell-bass-pedal','bell','easy',122,240),
('bell-bass-pedal','bell','normal',178,330),
('growing-band','growing-band','easy',132,240),
('growing-band','growing-band','normal',253,240),
('growing-band-bass-pedal','growing-band','easy',136,240),
('growing-band-bass-pedal','growing-band','normal',255,240),
('stand-g','stand-g','easy',163,440),
('stand-g','stand-g','normal',226,680),
('stand-g-bass-pedal','stand-g','easy',163,440),
('stand-g-bass-pedal','stand-g','normal',226,680)
on conflict(chart,mode) do update set note_count=excluded.note_count,max_bonus=excluded.max_bonus;

-- Match leaderboard v3 ordering, but return only the token owner's position.
create or replace function public.ez2g_my_rank_v1(p_token text,p_song text default null)
returns bigint language sql stable security definer set search_path='' as $$
  with best as (
    select r.player,c.song,max(r.score) as score
    from ez2g_records.runs r join ez2g_records.charts c using(chart,mode)
    where c.song not in ('stand-muse','bell-muse') and (p_song is null or c.song=p_song)
    group by r.player,c.song
  ), totals as (
    select player,sum(score) as score,count(*) as songs from best group by player
  ), ranked as (
    select p.token_hash,row_number() over(order by t.score desc,t.songs desc,p.nickname_key,t.player) as position
    from totals t join ez2g_records.players p on p.id=t.player
  )
  select position from ranked
  where token_hash=case when p_token ~ '^[a-f0-9]{64}$'
    then pg_catalog.sha256(pg_catalog.decode(p_token,'hex')) end
$$;
revoke all on function public.ez2g_my_rank_v1(text,text) from public, anon, authenticated;
grant execute on function public.ez2g_my_rank_v1(text,text) to anon, authenticated;
