BEGIN;

ALTER TABLE public.moa_blaster_scores
  ADD COLUMN IF NOT EXISTS total_score bigint NOT NULL DEFAULT 0 CHECK (total_score >= 0),
  ADD COLUMN IF NOT EXISTS best_stage bigint NOT NULL DEFAULT 0 CHECK (best_stage >= 0);

UPDATE public.moa_blaster_scores
SET total_score = greatest(total_score, best_score),
    best_stage = greatest(best_stage, best_score);

CREATE TABLE IF NOT EXISTS public.moa_blaster_rounds (
  round_id uuid PRIMARY KEY,
  nickname text NOT NULL,
  delta bigint NOT NULL CHECK (delta > 0)
);
ALTER TABLE public.moa_blaster_rounds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.moa_blaster_rounds FROM PUBLIC, anon, authenticated;

-- Seven distinct named arguments keep PostgREST dispatch compatible with v10.
-- The server owns the total. Retries cannot add an already credited round again.
CREATE OR REPLACE FUNCTION public.moa_blaster_submit(
  p_nickname text, p_round_id uuid, p_score_delta bigint, p_stage_score bigint,
  p_actions bigint, p_cleared_stages integer, p_best_combo integer
) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  saved_total bigint;
BEGIN
  IF p_nickname IS NULL OR p_nickname COLLATE "C" !~ '^[가-힣A-Za-z0-9 ]{2,10}$'
    OR p_nickname <> trim(regexp_replace(p_nickname, ' +', ' ', 'g'))
    OR replace(p_nickname, ' ', '') ~ '(시발|씨발|좆|병신|개새끼|벙어리)'
    OR p_round_id IS NULL OR p_score_delta IS NULL OR p_stage_score IS NULL
    OR p_actions IS NULL OR p_cleared_stages IS NULL OR p_best_combo IS NULL
    OR p_actions < 1 OR p_score_delta <= 0 OR p_score_delta > p_stage_score
    OR p_stage_score > 4000 + 270000 * p_actions::numeric
    OR p_cleared_stages NOT BETWEEN 0 AND 160 OR p_best_combo NOT BETWEEN 0 AND 9
  THEN RETURN NULL;
  END IF;

  INSERT INTO public.moa_blaster_rounds (round_id, nickname, delta)
  VALUES (p_round_id, p_nickname, p_score_delta)
  ON CONFLICT (round_id) DO NOTHING;

  IF FOUND THEN
    INSERT INTO public.moa_blaster_scores AS s
      (nickname, best_score, total_score, best_stage, cleared_stages, best_combo, updated_at)
    VALUES (p_nickname, 0, p_score_delta, p_stage_score, p_cleared_stages, p_best_combo, now())
    ON CONFLICT (nickname) DO UPDATE SET
      total_score = greatest(s.total_score, s.best_score) + excluded.total_score,
      best_stage = greatest(s.best_stage, s.best_score, excluded.best_stage),
      cleared_stages = greatest(s.cleared_stages, excluded.cleared_stages),
      best_combo = greatest(s.best_combo, excluded.best_combo),
      updated_at = now()
    RETURNING total_score INTO saved_total;
  ELSE
    SELECT s.total_score INTO saved_total
    FROM public.moa_blaster_scores s
    JOIN public.moa_blaster_rounds r ON r.nickname = s.nickname
    WHERE r.round_id = p_round_id AND r.nickname = p_nickname AND r.delta = p_score_delta;
  END IF;
  RETURN saved_total;
END;
$$;

-- Keep the existing leaderboard function available for a metadata-only rollback.
ALTER FUNCTION public.moa_blaster_leaderboard() RENAME TO moa_blaster_leaderboard_v10;
CREATE FUNCTION public.moa_blaster_leaderboard()
RETURNS TABLE (
  nickname text, best_score bigint, total_score bigint, best_stage bigint,
  cleared_stages integer, best_combo integer, updated_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT s.nickname::text, greatest(s.best_stage, s.best_score),
    greatest(s.total_score, s.best_score), greatest(s.best_stage, s.best_score),
    s.cleared_stages::integer, s.best_combo::integer, s.updated_at::timestamptz
  FROM public.moa_blaster_scores s
  ORDER BY greatest(s.total_score, s.best_score) DESC, s.cleared_stages DESC,
    s.updated_at ASC, s.nickname ASC
  LIMIT 20;
$$;

REVOKE ALL ON FUNCTION public.moa_blaster_submit(text, uuid, bigint, bigint, bigint, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.moa_blaster_leaderboard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.moa_blaster_submit(text, uuid, bigint, bigint, bigint, integer, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.moa_blaster_leaderboard() TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
