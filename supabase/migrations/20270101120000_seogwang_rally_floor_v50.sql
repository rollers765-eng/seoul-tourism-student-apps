-- 서광 랠리 새 판(?v=50)용 순위 기준. 선생님이 「지금 올리기」와 「기록 이어가기」를 정하셨다 (2027-01-01).
--
--  · 새 판은 사람 차가 12월 31일 판보다 빠르다(같은 흉내 운전으로 4~7% 빠름).
--  · 자동 탐색으로 찾은 새 판의 가장 빠른 완주는 그랑프리 90.60, 공항 98.53, 제주 110.76초다.
--    지금 기준(87, 97, 116초)은 여유가 적거나 더 높아, 잘 달린 기록을 거절할 수 있다. 세 코스의 숫자만 약 92%로 낮춘다.
--  · 나머지 네 코스(등교 34, 골목 52, 초원 60, 왔다가게 71초)와 그 랩 기준은 그대로다.
--  · 값이 낮아지기만 하므로 이미 받은 기록에는 영향이 없다. 표, 기록, 공개 함수, 권한, 코스 이름(v1)은 그대로다.
--  · 먼저 지금 기록을 같은 비공개 스키마의 보관 표에 그대로 복사해 둔다. 공개 함수는 이 표를 읽지 않는다.
--
-- 되돌리기: 20261231140000_seogwang_rally_floor_fix.sql의 함수 두 개를 다시 적용하면 기준이 옛 값으로 돌아간다. 기록은 건드리지 않는다.
begin;

create table seogwang_rally_private.keep_20270101_players as table seogwang_rally_private.players;
create table seogwang_rally_private.keep_20270101_scores as table seogwang_rally_private.scores;
create table seogwang_rally_private.keep_20270101_laps as table seogwang_rally_private.laps;
alter table seogwang_rally_private.keep_20270101_players enable row level security;
alter table seogwang_rally_private.keep_20270101_scores enable row level security;
alter table seogwang_rally_private.keep_20270101_laps enable row level security;
revoke all on seogwang_rally_private.keep_20270101_players, seogwang_rally_private.keep_20270101_scores,
  seogwang_rally_private.keep_20270101_laps from public, anon, authenticated;

create or replace function seogwang_rally_private.limits() returns table (course text, floor_ms integer)
language sql immutable set search_path = '' as $$
  values ('school-v1', 34000), ('alley-v1', 52000), ('grand-v1', 83000), ('meadow-v1', 60000),
    ('skyport-v1', 90500), ('store-v1', 71000), ('jeju-v1', 102000)
$$;

create or replace function seogwang_rally_private.lap_limits() returns table (course text, floor_ms integer)
language sql immutable set search_path = '' as $$
  values ('school-v1', 34000), ('alley-v1', 24000), ('grand-v1', 83000), ('meadow-v1', 26000),
    ('skyport-v1', 41000), ('store-v1', 33000), ('jeju-v1', 102000)
$$;

commit;
