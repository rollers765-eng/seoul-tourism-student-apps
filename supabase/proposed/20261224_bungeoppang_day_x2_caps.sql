-- 제안만, 아직 서버에 적용하지 않음 (2026-12-24, 클로드 듀엣). 선생님이 원하실 때만 적용한다.
-- 14번 붕어빵 하루를 2배(120~180초)로 늘린 뒤의 점수 상한.
-- 시뮬레이션(불판 9칸·업그레이드 최대·손님 바로 서빙):
--   1초에 4번 누르는 아주 빠른 학생: 하루 약 10만~31만 원, 사람이 낼 수 없는 무한 속도 봇: 하루 최대 약 64만 원.
--   지금 서버에 있는 실제 학생 기록: 하루 최고 48,102원(19일치).
-- 지금 상한(하루 60만 원, 누적 하루 평균 30만 원)은 실제 학생 기록보다 훨씬 높아 바로 바꾸지 않아도 된다.
-- 다만 무한 장사에서 1초에 4번씩 3분 내내 누르는 학생은 하루 평균 30만 원에 닿을 수 있어, 바꾼다면 두 줄을 2배로 한다.
-- 이미 저장된 기록은 읽지도, 고치지도, 지우지도 않는다. 함수가 예상과 다르면 전체가 취소된다.
do $patch$
declare
  item record;
  body text;
begin
  for item in
    select * from (values
      ('public.bungeoppang_log_day(text,text,text,text,text,integer,bigint,bigint,integer,integer,boolean)',
       'p_day_sales > 600000', 'p_day_sales > 1200000'),
      ('public.bungeoppang_log_day(text,text,text,text,text,integer,bigint,bigint,integer,integer,boolean)',
       'p_total > 300000 * p_day::bigint', 'p_total > 600000 * p_day::bigint'),
      ('public.bungeoppang_submit_score(text,text,text,bigint,integer,integer,integer)',
       'p_sales > 300000 * p_days::bigint', 'p_sales > 600000 * p_days::bigint')
    ) as v(fn, old_text, new_text)
  loop
    body := pg_catalog.pg_get_functiondef(item.fn::regprocedure);
    if (length(body) - length(replace(body, item.old_text, ''))) <> length(item.old_text) then
      raise exception '예상한 줄이 정확히 한 번 있어야 합니다: % / %', item.fn, item.old_text;
    end if;
    execute replace(body, item.old_text, item.new_text);
  end loop;
end
$patch$;
