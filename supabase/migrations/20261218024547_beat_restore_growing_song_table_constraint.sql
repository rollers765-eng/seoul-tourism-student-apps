ALTER TABLE public.beat_scores
  DROP CONSTRAINT beat_scores_song_id_check,
  ADD CONSTRAINT beat_scores_song_id_check CHECK ((song_id = ANY (ARRAY['dream'::text, 'smile'::text, 'way'::text, 'growing'::text, 'stand'::text, 'accounting'::text, 'stand-muse'::text, 'stand-g'::text, 'bell-muse'::text, 'bell-g'::text])));
