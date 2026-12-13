BEGIN;

CREATE FUNCTION public.moa_blaster_nickname_ok(p_name text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = ''
AS $fn$
  -- Canonical list mirrored in asset-moa-blast/nickname.js.
  WITH words(word) AS (
    SELECT unnest(string_to_array('시발 씨발 씨팔 시팔 십팔 좆 좇 존나 졸라 좆같 지랄 지랄맞 병신 븅신 빙신 ㅄ 개새끼 개색끼 개쉐 새끼 쌍놈 썅 염병 닥쳐 꺼져 죽어 뒤져 뒤질 개같 개소리 미친 미쳤 돌아이 정신병 바보 멍청 멍충 등신 머저리 찌질 한심 쓰레기 인간쓰레기 벙어리 장애인 뚱땡 돼지 못난 찐따 왕따 ㅅㅂ ㅆㅂ ㅂㅅ ㅈㄹ ㄱㅅㄲ ㅅㄲ ㅁㅊㄴ ㅈㄴ sibal sipal ssibal shipal jot jonna jiral byungsin babo gaesekki gasekki michin ddong jjintta', ' '))
  ), keys AS (
    SELECT regexp_replace(translate(lower(normalize(p_name, NFC) COLLATE "C"),
      'ᄀᄁᄂᄃᄄᄅᄆᄇᄈᄉᄊᄋᄌᄍᄎᄏᄐᄑᄒᆨᆩᆫᆯᆷᆸᆺᆻᆼᆽᆾᆿᇀᇁᇂ', 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㄱㄲㄴㄹㅁㅂㅅㅆㅇㅈㅊㅋㅌㅍㅎ'),
      '[^가-힣ㄱ-ㅎㅏ-ㅣa-z]', '', 'g') COLLATE "C" AS key
  ), folded AS (
    SELECT key, regexp_replace(regexp_replace(key, '(.)\1+', '\1', 'g'),
      '시이+발', '시발', 'g') AS compact FROM keys
  ), blocked AS (
    SELECT word FROM words
    UNION
    SELECT regexp_replace(regexp_replace(word, '(.)\1+', '\1', 'g'),
      '시이+발', '시발', 'g') FROM words
  )
  SELECT p_name IS NOT NULL AND p_name COLLATE "C" ~ '^[가-힣A-Za-z0-9 ]{2,10}$'
    AND p_name = trim(regexp_replace(p_name, ' +', ' ', 'g'))
    AND NOT EXISTS (
      SELECT 1 FROM blocked
      WHERE strpos(folded.key, blocked.word) > 0 OR strpos(folded.compact, blocked.word) > 0
    ) FROM folded;
$fn$;

REVOKE ALL ON FUNCTION public.moa_blaster_nickname_ok(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.moa_blaster_nickname_ok(text) TO anon, authenticated;

DO $patch$
DECLARE
  original text := pg_get_functiondef(
    'public.moa_blaster_submit(text,uuid,bigint,bigint,bigint,integer,integer)'::regprocedure);
  old_guard constant text := $guard$replace(p_nickname, ' ', '') ~ '(시발|씨발|좆|병신|개새끼|벙어리)'$guard$;
  new_guard constant text := $guard$NOT public.moa_blaster_nickname_ok(p_nickname)$guard$;
BEGIN
  IF strpos(original, old_guard) = 0 OR strpos(original, new_guard) > 0 THEN
    RAISE EXCEPTION 'Unexpected Blast submit nickname guard; no changes applied.';
  END IF;
  EXECUTE replace(original, old_guard, new_guard);
END
$patch$;

REVOKE ALL ON FUNCTION public.moa_blaster_submit(text, uuid, bigint, bigint, bigint, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.moa_blaster_submit(text, uuid, bigint, bigint, bigint, integer, integer) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
