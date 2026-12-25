-- 제안만, 아직 서버에 적용하지 않음 (2026-12-25, 클로드 듀엣). 선생님이 "올리기"라고 답하실 때만 적용한다.
-- 14번 붕어빵: 10일 장사를 마치면 15일 장사(11~15일차), 30일 장사(16~30일차)로 이어 간다.
-- 15일·30일 장사는 순위를 따로 쌓는다(10일 장사 순위와 섞이지 않음). 누적 매출은 1일차부터 센다.
-- 바꾸는 것: 순위 종류 두 개(day15, day30)를 받도록 허용하고, 각 순위에서 셀 수 있는 마지막 날을 정한다.
-- 이미 저장된 기록은 읽지도, 고치지도, 지우지도 않는다. 함수가 예상과 다르면 전체가 취소된다.
begin;

alter table bungeoppang_private.day_log drop constraint day_log_mode_check;
alter table bungeoppang_private.day_log add constraint day_log_mode_check
  check (mode = any (array['tenDay'::text, 'day15'::text, 'day30'::text, 'endless'::text]));
alter table bungeoppang_private.scores drop constraint scores_mode_check;
alter table bungeoppang_private.scores add constraint scores_mode_check
  check (mode = any (array['tenDay'::text, 'day15'::text, 'day30'::text, 'endless'::text]));

do $patch$
declare
  item record;
  body text;
begin
  for item in
    select * from (values
      ('public.bungeoppang_log_day(text,text,text,text,text,integer,bigint,bigint,integer,integer,boolean)',
       $a$p_mode not in ('tenDay', 'endless')$a$,
       $a$p_mode not in ('tenDay', 'day15', 'day30', 'endless')$a$),
      ('public.bungeoppang_log_day(text,text,text,text,text,integer,bigint,bigint,integer,integer,boolean)',
       $a$(p_mode = 'tenDay' and p_day > 10)$a$,
       $a$(p_mode = 'tenDay' and p_day > 10) or (p_mode = 'day15' and p_day > 15) or (p_mode = 'day30' and p_day > 30)$a$),
      ('public.bungeoppang_submit_score(text,text,text,bigint,integer,integer,integer)',
       $a$p_mode not in ('tenDay', 'endless')$a$,
       $a$p_mode not in ('tenDay', 'day15', 'day30', 'endless')$a$),
      ('public.bungeoppang_submit_score(text,text,text,bigint,integer,integer,integer)',
       $a$(p_mode = 'tenDay' and p_days <> 10)$a$,
       $a$(p_mode = 'tenDay' and p_days <> 10) or (p_mode = 'day15' and p_days <> 15) or (p_mode = 'day30' and p_days <> 30)$a$)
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

commit;
