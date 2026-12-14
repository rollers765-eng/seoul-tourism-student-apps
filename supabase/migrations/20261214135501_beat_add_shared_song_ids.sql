-- Widen the table check to the same allowlist as beat_submit, retaining all existing rows.
alter table public.beat_scores
  add constraint beat_scores_song_id_release_check
  check (song_id in ('dream','smile','way','stand','accounting','stand-muse','stand-g','bell-muse','bell-g'));
alter table public.beat_scores drop constraint beat_scores_song_id_check;
alter table public.beat_scores rename constraint beat_scores_song_id_release_check to beat_scores_song_id_check;
