BEGIN;

DO $patch$
DECLARE
  original text := pg_get_functiondef(
    'public.moa_blaster_submit(text,uuid,bigint,bigint,bigint,integer,integer)'::regprocedure);
  old_guard constant text := $guard$NOT public.moa_blaster_nickname_ok(p_nickname)$guard$;
  new_guard constant text := $guard$replace(p_nickname, ' ', '') ~ '(시발|씨발|좆|병신|개새끼|벙어리)'$guard$;
BEGIN
  IF strpos(original, old_guard) = 0 OR strpos(original, new_guard) > 0 THEN
    RAISE EXCEPTION 'Unexpected Blast submit nickname guard; no changes applied.';
  END IF;
  EXECUTE replace(original, old_guard, new_guard);
END
$patch$;

DROP FUNCTION public.moa_blaster_nickname_ok(text);
REVOKE ALL ON FUNCTION public.moa_blaster_submit(text, uuid, bigint, bigint, bigint, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.moa_blaster_submit(text, uuid, bigint, bigint, bigint, integer, integer) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
