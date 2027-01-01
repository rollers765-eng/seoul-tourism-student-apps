-- 서광 랠리 새 판(?v=50)용 순위 기준. 아직 서버에 적용하지 않았다. 선생님이 새 판 배포를 정하신 뒤에만 적용한다.
--
--  · 새 판은 사람 차가 12월 31일 판보다 빠르다(같은 흉내 운전으로 4~7% 빠름).
--  · 자동 탐색으로 찾은 새 판의 가장 빠른 완주: 등교 37.97, 골목 53.04, 그랑프리 90.60, 초원 60.44, 공항 98.53, 왔다가게 72.71, 제주 110.76초.
--    지금 기준(34, 52, 87, 60, 97, 71, 116초)은 골목·초원·공항·왔다가게에서 여유가 1~2초뿐이고 제주는 더 높아, 아주 잘 달린 기록을 거절할 수 있다.
--  · 새 기준은 위 기록의 약 92%(등교는 지금보다 조금만 낮춘 33초). 모든 값이 낮아지기만 하므로 이미 받은 기록에는 영향이 없다.
--  · v2 줄은 새 판의 기록을 옛 기록과 따로 쌓고 싶을 때를 위한 자리다. 게임의 js/rank.js COURSES가 v1이면 쓰이지 않는다. 옛 기록(v1)은 지우지 않는다.
--
-- 올리는 순서: 1) 이 파일을 서버에 적용 → 2) 새 판을 학생용에 올림. 거꾸로 하면 그 사이에 아주 빠른 기록이나 v2 기록이 거절된다.
-- 되돌리기: 20261231140000_seogwang_rally_floor_fix.sql을 다시 적용하면 기준이 옛 값으로 돌아간다. 표와 기록은 건드리지 않는다.
begin;

create or replace function seogwang_rally_private.limits() returns table (course text, floor_ms integer)
language sql immutable set search_path = '' as $$
  values ('school-v1', 33000), ('alley-v1', 48500), ('grand-v1', 83000), ('meadow-v1', 55500),
    ('skyport-v1', 90500), ('store-v1', 67000), ('jeju-v1', 102000),
    ('school-v2', 33000), ('alley-v2', 48500), ('grand-v2', 83000), ('meadow-v2', 55500),
    ('skyport-v2', 90500), ('store-v2', 67000), ('jeju-v2', 102000)
$$;

create or replace function seogwang_rally_private.lap_limits() returns table (course text, floor_ms integer)
language sql immutable set search_path = '' as $$
  values ('school-v1', 33000), ('alley-v1', 22000), ('grand-v1', 83000), ('meadow-v1', 24000),
    ('skyport-v1', 41000), ('store-v1', 30500), ('jeju-v1', 102000),
    ('school-v2', 33000), ('alley-v2', 22000), ('grand-v2', 83000), ('meadow-v2', 24000),
    ('skyport-v2', 41000), ('store-v2', 30500), ('jeju-v2', 102000)
$$;

commit;
