-- Register both editions of both recordings without changing legacy chart limits or scores.
CREATE OR REPLACE FUNCTION public.beat_submit(p_nickname text, p_song_id text, p_difficulty text, p_score integer, p_grade text, p_max_combo integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_nickname text := btrim(coalesce(p_nickname, ''));
begin
  if char_length(v_nickname) < 1 or char_length(v_nickname) > 20 then
    raise exception 'invalid nickname';
  end if;
  if p_song_id is null or p_song_id not in ('dream','smile','way','stand','accounting','stand-muse','stand-g','bell-muse','bell-g') then
    raise exception 'invalid song_id';
  end if;
  if p_difficulty not in ('easy','normal','hard') then
    raise exception 'invalid difficulty';
  end if;
  if p_score is null or p_score < 0 or p_score > 100000 then
    raise exception 'invalid score';
  end if;
  if p_grade not in ('S','A','B','C') then
    raise exception 'invalid grade';
  end if;

  insert into public.beat_scores (nickname, song_id, difficulty, score, grade, max_combo)
  values (v_nickname, p_song_id, p_difficulty, p_score, p_grade,
          least(greatest(coalesce(p_max_combo, 0), 0), 10000))
  on conflict (nickname, song_id, difficulty) do update
    set score      = excluded.score,
        grade      = excluded.grade,
        max_combo  = excluded.max_combo,
        updated_at = now()
    where excluded.score > beat_scores.score;
end;
$function$
;

insert into ez2g_records.charts(chart,song,mode,note_count,max_bonus) values
('bell','bell','easy',142,240),
('bell','bell','normal',223,330),
('bell-bass-pedal','bell','easy',157,240),
('bell-bass-pedal','bell','normal',236,330),
('bell-muse','bell-muse','easy',181,270),
('bell-muse','bell-muse','normal',289,450),
('bell-muse-bass-pedal','bell-muse','easy',200,270),
('bell-muse-bass-pedal','bell-muse','normal',304,450),
('stand-muse','stand-muse','easy',172,440),
('stand-muse','stand-muse','normal',261,640),
('stand-muse-bass-pedal','stand-muse','easy',189,440),
('stand-muse-bass-pedal','stand-muse','normal',274,640),
('stand-g','stand-g','easy',186,440),
('stand-g','stand-g','normal',280,680),
('stand-g-bass-pedal','stand-g','easy',208,440),
('stand-g-bass-pedal','stand-g','normal',298,680)
on conflict (chart,mode) do update set note_count=excluded.note_count,max_bonus=excluded.max_bonus
where ez2g_records.charts.song=excluded.song;
