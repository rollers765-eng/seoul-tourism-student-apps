-- Add the selected smoke-free A track without changing or deleting any score rows.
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
  if p_song_id is null or p_song_id not in ('dream','smile','way','growing','stand','accounting','stand-muse','stand-g','bell-muse','bell-g','one-kind-word','smokefree-a') then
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
$function$;
ALTER TABLE public.beat_scores
  DROP CONSTRAINT beat_scores_song_id_check,
  ADD CONSTRAINT beat_scores_song_id_check CHECK ((song_id = ANY (ARRAY['dream'::text, 'smile'::text, 'way'::text, 'growing'::text, 'stand'::text, 'accounting'::text, 'stand-muse'::text, 'stand-g'::text, 'bell-muse'::text, 'bell-g'::text, 'one-kind-word'::text, 'smokefree-a'::text])));
