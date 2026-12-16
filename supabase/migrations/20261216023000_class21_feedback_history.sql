begin;

-- 2-1 자율자치활동 — 교사 피드백 1~3차 누적 저장.
--
--  · class21.projects.feedback_history (jsonb 배열): [{round, text, status, at}, ...]
--  · 기존 단일 피드백(feedback_text/status/at)은 지우지 않고 1차로 옮겨 보존합니다.
--  · feedback_text/feedback_status/feedback_at 은 계속 "가장 최근 차수" 피드백으로 채워
--    하위 호환(목록의 hasFeedback, 학생 화면의 feedback 등)을 유지합니다.
--  · 재실행해도 안전합니다(ADD COLUMN IF NOT EXISTS / CREATE OR REPLACE / 이력 없는 행만 백필).

alter table class21.projects
  add column if not exists feedback_history jsonb not null default '[]'::jsonb;

-- 기존 단일 피드백 → 1차 이력으로 백필(아직 이력이 비어 있는 행만).
update class21.projects
   set feedback_history = jsonb_build_array(jsonb_build_object(
         'round', 1,
         'text', feedback_text,
         'status', coalesce(nullif(btrim(feedback_status), ''), '검토중'),
         'at', class21.ts_min(feedback_at)
       ))
 where (feedback_history is null or feedback_history = '[]'::jsonb)
   and btrim(coalesce(feedback_text, '')) <> '';

-- ── 공용 도구 ──────────────────────────────────────────────────────

-- 이력 배열을 차수 순으로 정렬해 돌려줍니다. 이력이 비어 있고 예전 단일 피드백이 있으면 1차로 봅니다.
create or replace function class21.feedback_list(p_hist jsonb, p_text text, p_status text, p_at timestamptz)
returns jsonb language sql immutable set search_path = class21, extensions, pg_temp
as $$
  select case
    when p_hist is not null and jsonb_typeof(p_hist) = 'array' and jsonb_array_length(p_hist) > 0
      then (select coalesce(jsonb_agg(e order by (e->>'round')::int), '[]'::jsonb) from jsonb_array_elements(p_hist) e)
    when btrim(coalesce(p_text, '')) <> ''
      then jsonb_build_array(jsonb_build_object(
             'round', 1,
             'text', p_text,
             'status', coalesce(nullif(btrim(coalesce(p_status, '')), ''), '검토중'),
             'at', class21.ts_min(p_at)))
    else '[]'::jsonb
  end
$$;

-- 가장 최근 차수(없으면 빈 객체).
create or replace function class21.feedback_latest(p_hist jsonb)
returns jsonb language sql immutable set search_path = class21, extensions, pg_temp
as $$
  select coalesce(
    (select e from jsonb_array_elements(coalesce(p_hist, '[]'::jsonb)) e
      order by (e->>'round')::int desc limit 1),
    jsonb_build_object('round', 0, 'text', '', 'status', '', 'at', '')
  )
$$;

-- 프로젝트 한 건을 예전과 같은 모양으로 + feedbackHistory(1~3차 배열) 추가로 돌려줍니다.
create or replace function class21.project_json(p_no text, p_role text default 'student')
returns jsonb language sql stable security definer set search_path = class21, extensions, pg_temp
as $$
  select jsonb_build_object(
    'studentNo', p_no,
    'studentName', coalesce(r.name, ''),
    'track', coalesce(p.track, ''),
    'status', coalesce(p.status, ''),
    'a', jsonb_build_object(
      'career', coalesce(p.a_career, ''),
      'topic', coalesce(p.a_topic, ''),
      'question', coalesce(p.a_question, ''),
      'motivation', coalesce(p.a_motivation, ''),
      'research', coalesce(p.a_research, ''),
      'conclusion', coalesce(p.a_conclusion, '')
    ),
    'b', jsonb_build_object(
      'toolName', coalesce(p.b_tool_name, ''),
      'origin', coalesce(p.b_origin, ''),
      'features', coalesce(p.b_features, ''),
      'audience', coalesce(p.b_audience, ''),
      'revision', coalesce(p.b_revision, ''),
      'prompt', coalesce(p.b_prompt, ''),
      'promptFinal', coalesce(p.b_prompt_final, ''),
      'submitType', coalesce(p.b_submit_type, ''),
      'url', coalesce(p.b_url, ''),
      'fileName', coalesce(p.b_file_name, ''),
      'html', coalesce(p.b_html, '')
    ),
    'feedbackHistory', class21.feedback_list(p.feedback_history, p.feedback_text, p.feedback_status, p.feedback_at),
    'feedback', jsonb_build_object(
      'text', coalesce(class21.feedback_latest(class21.feedback_list(p.feedback_history, p.feedback_text, p.feedback_status, p.feedback_at))->>'text', ''),
      'status', coalesce(class21.feedback_latest(class21.feedback_list(p.feedback_history, p.feedback_text, p.feedback_status, p.feedback_at))->>'status', ''),
      'at', coalesce(class21.feedback_latest(class21.feedback_list(p.feedback_history, p.feedback_text, p.feedback_status, p.feedback_at))->>'at', '')
    ),
    'createdAt', class21.ts_min(p.created_at),
    'updatedAt', class21.ts_min(p.updated_at),
    'submittedAt', class21.ts_min(p.submitted_at)
  ) || case when p_role = 'teacher' then jsonb_build_object(
    'record', jsonb_build_object(
      'text', coalesce(p.record_text, ''),
      'at', class21.ts_min(p.record_at)
    )
  ) else '{}'::jsonb end
  from class21.roster r
  left join class21.projects p on p.no = r.no
  where r.no = p_no
$$;

-- ── 교사: 차수별 피드백 저장 ────────────────────────────────────────

-- p_round(1~3)에 피드백을 저장합니다. 빈 내용이면 그 차수를 지웁니다(비우기).
create or replace function class21.teacher_feedback_round(p_no text, p_round integer, p_feedback text, p_status text)
returns jsonb language plpgsql security definer set search_path = class21, extensions, pg_temp
as $$
declare
  v_no text := btrim(coalesce(p_no, ''));
  v_round integer := coalesce(p_round, 1);
  v_name text;
  v_text text := left(coalesce(p_feedback, ''), 10000);
  v_status text := left(nullif(btrim(coalesce(p_status, '')), ''), 20);
  v_hist jsonb;
  v_entry jsonb;
  v_latest jsonb;
  v_latest_at text;
begin
  if v_round < 1 or v_round > 3 then
    return jsonb_build_object('ok', false, 'error', 'bad_round', 'message', '피드백 차수는 1~3차만 저장할 수 있습니다.');
  end if;
  select name into v_name from class21.roster where no = v_no;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_listed', 'message', '명단에서 학번을 찾지 못했습니다.');
  end if;
  perform class21.ensure_project(v_no);

  select class21.feedback_list(feedback_history, feedback_text, feedback_status, feedback_at)
    into v_hist
    from class21.projects where no = v_no for update;

  -- 이 차수에 있던 기존 내용을 먼저 뺍니다(수정·비우기 공통).
  select coalesce(jsonb_agg(e order by (e->>'round')::int), '[]'::jsonb)
    into v_hist
    from jsonb_array_elements(v_hist) e
   where (e->>'round')::int <> v_round;

  if btrim(v_text) <> '' then
    v_entry := jsonb_build_object(
      'round', v_round,
      'text', v_text,
      'status', coalesce(v_status, '검토중'),
      'at', class21.ts_min(now())
    );
    select coalesce(jsonb_agg(e order by (e->>'round')::int), '[]'::jsonb)
      into v_hist
      from (select jsonb_array_elements(v_hist) as e union all select v_entry) x;
  end if;

  v_latest := class21.feedback_latest(v_hist);
  v_latest_at := coalesce(v_latest->>'at', '');

  update class21.projects set
    feedback_history = v_hist,
    feedback_text = coalesce(v_latest->>'text', ''),
    feedback_status = coalesce(v_latest->>'status', ''),
    feedback_at = case when v_latest_at = '' then null
                       else (v_latest_at::timestamp at time zone 'Asia/Seoul') end
    where no = v_no;

  if btrim(v_text) = '' then
    perform class21.log(v_no, v_name, '피드백비움', v_round || '차 피드백 비움');
  else
    perform class21.log(v_no, v_name, '피드백',
      v_round || '차 · ' || coalesce(v_status, '검토중') || ' · ' || left(v_text, 120));
  end if;

  return jsonb_build_object('ok', true, 'round', v_round, 'project', class21.project_json(v_no, 'teacher'));
end
$$;

-- 예전 3인자 교사 피드백 RPC 호환: 이력이 없으면 1차, 있으면 가장 최근 차수를 덮어씁니다.
create or replace function class21.teacher_feedback(p_no text, p_feedback text, p_status text)
returns jsonb language plpgsql security definer set search_path = class21, extensions, pg_temp
as $$
declare
  v_no text := btrim(coalesce(p_no, ''));
  v_hist jsonb;
  v_round integer;
begin
  select class21.feedback_list(feedback_history, feedback_text, feedback_status, feedback_at)
    into v_hist
    from class21.projects where no = v_no;
  v_round := greatest(1, coalesce(class21.feedback_latest(v_hist)->>'round', '0')::int);
  return class21.teacher_feedback_round(v_no, least(3, v_round), p_feedback, p_status);
end
$$;

-- 기록 초기화 시 누적 피드백 이력도 함께 비웁니다.
create or replace function class21.teacher_reset_project(p_no text)
returns jsonb language plpgsql security definer set search_path = class21, extensions, pg_temp
as $$
declare
  v_no text := btrim(coalesce(p_no, ''));
  v_name text;
begin
  select name into v_name from class21.roster where no = v_no;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_listed', 'message', '명단에서 학번을 찾지 못했습니다.');
  end if;
  perform class21.ensure_project(v_no);
  update class21.projects set
    track = null, status = '미시작',
    a_career = '', a_topic = '', a_question = '', a_motivation = '', a_research = '', a_conclusion = '',
    b_tool_name = '', b_origin = '', b_features = '', b_audience = '', b_revision = '',
    b_prompt = '', b_prompt_final = '', b_submit_type = '', b_url = '', b_file_name = '', b_html = '',
    feedback_text = '', feedback_status = '', feedback_at = null,
    feedback_history = '[]'::jsonb,
    record_text = '', record_at = null,
    submitted_at = null, updated_at = null
    where no = v_no;
  perform class21.log(v_no, v_name, '기록초기화', '담임선생님이 작성 기록을 초기화했습니다(PIN은 유지).');
  return jsonb_build_object('ok', true,
    'message', v_name || ' 학생의 작성 기록을 초기화했습니다. PIN은 그대로라서 같은 PIN으로 다시 시작할 수 있습니다.',
    'student', jsonb_build_object('no', v_no, 'name', v_name));
end
$$;

-- ── anon 키로 부를 수 있는 공개 RPC ────────────────────────────────

create or replace function public.class21_teacher_feedback_round(
  p_pin text, p_no text, p_round integer, p_feedback text, p_status text
)
returns jsonb language sql security definer set search_path = class21, extensions, pg_temp
as $$
  select case when class21.teacher_ok(p_pin)
    then class21.teacher_feedback_round(p_no, p_round, p_feedback, p_status)
    else jsonb_build_object('ok', false, 'error', 'teacher_auth', 'message', '교사용 PIN이 맞지 않습니다.') end
$$;

revoke execute on function public.class21_teacher_feedback_round(text, text, integer, text, text) from public;
grant execute on function public.class21_teacher_feedback_round(text, text, integer, text, text) to anon, authenticated;

-- 예전 공개 래퍼(4인자)와 나머지 피드백 관련 래퍼는 그대로 두되, 함수 본문이 바뀐 내부 함수를 부르도록 유지.
grant execute on function public.class21_teacher_feedback(text, text, text, text) to anon, authenticated;
grant execute on function public.class21_teacher_detail(text, text) to anon, authenticated;
grant execute on function public.class21_teacher_reset_project(text, text) to anon, authenticated;
grant execute on function public.class21_teacher_export(text) to anon, authenticated;
grant execute on function public.class21_teacher_list(text) to anon, authenticated;

commit;
