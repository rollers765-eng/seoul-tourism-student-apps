-- 서광 랠리 순위에 보너스 「꿈결 초원」을 넣고, 새 드리프트에 맞춰 코스별 하한을 다시 정한다.
-- (설계: docs/superpowers/specs/2026-12-29-seogwang-rally-rank-design.md 9절)
--
--  · 겨루는 코스 목록 함수 하나만 바꾼다. 표, 기록, 공개 함수와 권한은 그대로다.
--  · 하한은 드리프트를 쓰는 자동 운전 최고 기록(53.20 / 71.55 / 122.21 / 84.64초)의 약 85%다.
--  · 하한을 낮추기만 하므로 이미 받은 기록에는 영향이 없다.
begin;

create or replace function seogwang_rally_private.limits() returns table (course text, floor_ms integer)
language sql immutable set search_path = '' as $$
  values ('school-v1', 45000), ('alley-v1', 60000), ('grand-v1', 103000), ('meadow-v1', 71000)
$$;

commit;
