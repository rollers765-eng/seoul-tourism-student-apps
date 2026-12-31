-- 서광 랠리 순위에 4코스 「구름 공항」, 5코스 「왔다가게」, 6코스 「제주 바람길」을 넣는다 (선생님 말씀, 2026-12-31).
-- (설계: docs/superpowers/specs/2026-12-29-seogwang-rally-rank-design.md 13절)
--
--  · 겨루는 코스 목록 함수 두 개(완주, 한 바퀴)에 세 줄씩만 더한다. 표, 기록, 공개 함수와 권한은 그대로다.
--  · 원래 네 코스의 하한은 바꾸지 않는다.
--  · 새 하한은 드리프트를 쓰는 자동 운전 최고 기록(완주 126.38 / 94.53 / 149.38초, 한 바퀴 61.11 / 45.54 / 149.38초)의 약 85%다.
--  · 20261231100000_seogwang_rally_lap_places.sql 다음에 적용한다.
begin;

create or replace function seogwang_rally_private.limits() returns table (course text, floor_ms integer)
language sql immutable set search_path = '' as $$
  values ('school-v1', 45000), ('alley-v1', 60000), ('grand-v1', 103000), ('meadow-v1', 71000),
    ('skyport-v1', 107000), ('store-v1', 80000), ('jeju-v1', 126000)
$$;

create or replace function seogwang_rally_private.lap_limits() returns table (course text, floor_ms integer)
language sql immutable set search_path = '' as $$
  values ('school-v1', 45000), ('alley-v1', 29000), ('grand-v1', 103000), ('meadow-v1', 34000),
    ('skyport-v1', 51000), ('store-v1', 38000), ('jeju-v1', 126000)
$$;

commit;
