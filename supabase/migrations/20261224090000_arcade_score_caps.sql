-- 게임으로는 나올 수 없는 점수를 새 기록에서만 거절한다(3·6·8·10·14번).
-- 이미 저장된 기록은 읽지도, 고치지도, 지우지도 않는다.
-- 지금 서버에 있는 함수에서 아래 검사 줄만 바꾼다. 함수가 예상과 다르면 전체가 취소된다.
do $patch$
declare
  item record;
  body text;
begin
  for item in
    select * from (values
      -- 3번 STR: 가장 빠른 차 자동 주행 18.28 / 22.05 / 23.70초, 지금 1위 19.83 / 24.40 / 26.80초보다 여유 있게 낮은 하한
      ('public.str_rank_v3_write(text,uuid,uuid,text,text,text,text,integer[],text)',
       'when ''yard-v8c'' then 2600 when ''hill-v8c'' then 3200 else 3450 end;',
       'when ''yard-v8c'' then 3300 when ''hill-v8c'' then 4100 else 4600 end;'),
      ('public.str_rank_v3_write(text,uuid,uuid,text,text,text,text,integer[],text)',
       'if prev-last_lap not between 10000 and 480000 then',
       'if prev-last_lap not between (case r.course when ''yard-v8c'' then 16500 when ''hill-v8c'' then 20000 else 21500 end) and 480000 then'),
      -- 6번 블라스트2: 지금 최고 206,710점·322줄·23콤보의 약 5배까지. 점수는 줄 수와 콤보로 만들 수 있는 최댓값 안이어야 한다
      ('public.blast2_submit_owned(text,text,text,integer,integer,integer)',
       'p_score > 5000000 then', 'p_score > 1000000 then'),
      ('public.blast2_submit_owned(text,text,text,integer,integer,integer)',
       'p_max_combo < 0 or p_max_combo > 500 then', 'p_max_combo < 0 or p_max_combo > 200 or p_max_combo > p_lines then'),
      ('public.blast2_submit_owned(text,text,text,integer,integer,integer)',
       'p_lines < 0 or p_lines > 5000 then',
       'p_lines < 0 or p_lines > 2000 or p_score > 1000 + p_lines::bigint * (2400 * (p_max_combo + 10) + 8000) then'),
      -- 8번 인형뽑기: 다섯 번에 많아야 열 마리(집게 한 번에 두 마리)
      ('public.claw3d_submit_round(text,uuid,text,integer,integer,integer)',
       'p_caught > 12', 'p_caught > 10'),
      -- 한 판은 빨라도 37초쯤 걸린다. 10분에 17판을 넘으면 저장을 미룬다(기기 대기열에 남아 나중에 다시 보낸다)
      ('public.claw3d_submit_round(text,uuid,text,integer,integer,integer)',
       'interval ''12 seconds''
  ) then',
       'interval ''12 seconds''
  ) or (
    select count(*) from claw3d_public.rounds r
    where r.player_id = v_player.id
      and r.created_at > pg_catalog.now() - interval ''10 minutes''
  ) >= 17 then'),
      -- 10번 스카이런: 13개 링을 지나는 가장 짧은 길을 부스트로 날아도 약 21초
      ('public.skyrun_submit_round(text,uuid,text,text,double precision,boolean,integer,integer,integer,integer)',
       'or 60-p_remaining<passes*0.6', 'or 60-p_remaining<passes*0.6 or (p_completed and 60-p_remaining<17.8)'),
      -- 14번 붕어빵: 1초에 20번 누르는 봇도 하루 21만 원. 하루 60만 원, 누적은 하루 평균 30만 원까지
      ('public.bungeoppang_log_day(text,text,text,text,text,integer,bigint,bigint,integer,integer,boolean)',
       'p_day_sales > 100000000', 'p_day_sales > 600000'),
      ('public.bungeoppang_log_day(text,text,text,text,text,integer,bigint,bigint,integer,integer,boolean)',
       'p_total > 1000000000', 'p_total > 300000 * p_day::bigint'),
      ('public.bungeoppang_submit_score(text,text,text,bigint,integer,integer,integer)',
       'p_sales > 1000000000', 'p_sales > 300000 * p_days::bigint')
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

-- 6번: 게임이 더는 쓰지 않는 옛 등록 함수. 주인 확인이 없어 남의 별명으로 올릴 수 있었다.
revoke execute on function public.blast2_submit(text,text,integer,integer,integer) from public, anon, authenticated;
