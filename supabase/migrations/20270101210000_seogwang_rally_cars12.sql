-- 서광 랠리 새 차 다섯 대의 이름표를 순위판이 알아보게 한다.
--
--  · 산마루 탐험대 sanmaru, 한강 물결 hangang, 노을 특급 noeul, 처마 GT maru, 번쩍 택시 taxi를 목록 끝에 더한다.
--  · 차고에서 나간 콩두 라떼, 벚꽃 스프린트, 은빛 식판의 이름표도 남긴다. 그 차로 세운 기록이 그대로 보인다.
--  · 함수 하나만 바꾼다. 표, 기록, 시간 기준, 공개 함수, 권한은 그대로다.
--
-- 되돌리기: 새 차로 올린 기록이 없을 때만 20261229230000_seogwang_rally_laps.sql의 cars()를 다시 적용한다.
begin;
create or replace function seogwang_rally_private.cars() returns text[]
language sql immutable set search_path = '' as $$
  select array['baram','kongdu','bulmat','byeot','guksa','bam','ttang','sikpan','peach','mint','cream','berry','apricot','village01','sanmaru','hangang','noeul','maru','taxi']
$$;
commit;
