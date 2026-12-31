-- 서광 랠리: 정상으로 달린 빠른 기록이 순위에서 거절되던 문제를 고친다 (선생님이 전한 의견, 2026-12-31).
-- (설계: docs/superpowers/specs/2026-12-29-seogwang-rally-rank-design.md 14절)
--
--  · 원인: 하한을 서툰 자동 운전의 85%로 잡아, 잘 달린 기록보다 높았다. 등교 랠리는 42.8초가 가능한데 45초부터만 받았다.
--  · 새 하한은 구간마다 운전을 다듬어 찾은 가장 빠른 기록의 약 80%다. 모든 값이 낮아지기만 하므로 이미 받은 기록에는 영향이 없다.
--  · 코스 목록 함수 두 개의 숫자만 바꾼다. 표, 기록, 공개 함수와 권한은 그대로다.
--  · 20261231120000_seogwang_rally_three_courses.sql 다음에 적용한다.
begin;

create or replace function seogwang_rally_private.limits() returns table (course text, floor_ms integer)
language sql immutable set search_path = '' as $$
  values ('school-v1', 34000), ('alley-v1', 52000), ('grand-v1', 87000), ('meadow-v1', 60000),
    ('skyport-v1', 97000), ('store-v1', 71000), ('jeju-v1', 116000)
$$;

create or replace function seogwang_rally_private.lap_limits() returns table (course text, floor_ms integer)
language sql immutable set search_path = '' as $$
  values ('school-v1', 34000), ('alley-v1', 24000), ('grand-v1', 87000), ('meadow-v1', 26000),
    ('skyport-v1', 44000), ('store-v1', 33000), ('jeju-v1', 116000)
$$;

commit;
