
-- 베스트랩 5 시험. seogwang-rally-rank.sql 바로 뒤에 이어 돌린다.
truncate seogwang_rally_private.laps, seogwang_rally_private.scores, seogwang_rally_private.tickets, seogwang_rally_private.players;
create function pg_temp.lap(n int, course text, ms int, age numeric default 600, at_time timestamptz default pg_temp.noon(), nick text default null, car text default 'baram') returns jsonb language plpgsql as $$begin
 return seogwang_rally_private.lap_at(pg_temp.tk(n), pg_temp.issue(n, course, at_time - make_interval(secs => age::float8)), coalesce(nick, '학생'||n), car, ms, at_time); end$$;
select pg_temp.ok('빈 베스트랩', public.seogwang_rally_laps()::text, '{"alley-v1": [], "grand-v1": [], "meadow-v1": [], "school-v1": []}');
select pg_temp.ok('랩 하한까지 '||c, pg_temp.lap(1,c,lo)->>'ok', 'true') from (values ('school-v1',45000),('alley-v1',29000),('grand-v1',103000),('meadow-v1',34000)) v(c,lo);
select pg_temp.ok('랩 하한보다 빠름 '||c, pg_temp.lap(2,c,lo-1)->>'reason', 'invalid_round') from (values ('school-v1',45000),('alley-v1',29000),('grand-v1',103000),('meadow-v1',34000)) v(c,lo);
select pg_temp.ok('랩 30분 1초', pg_temp.lap(2,'alley-v1',40000,1801)->>'reason', 'invalid_round');
select pg_temp.ok('랩 경과 시간보다 긴 기록', pg_temp.lap(2,'alley-v1',40001,30)->>'reason', 'invalid_round');
select pg_temp.ok('랩 빈 기록', pg_temp.lap(2,'alley-v1',null)->>'reason', 'invalid_round');
select pg_temp.ok('랩 없는 차', pg_temp.lap(2,'alley-v1',40000,600,pg_temp.noon(),null,'tank')->>'reason', 'invalid_round');
select pg_temp.ok('랩 빈 값', seogwang_rally_private.lap_at(null,null,null,null,null,now())->>'reason', 'invalid_round');
select pg_temp.ok('랩 별명 거절', pg_temp.lap(2,'alley-v1',40000,600,pg_temp.noon(),'하늘3012')->>'reason', 'nickname_invalid');
select pg_temp.ok('랩 겹친 별명', pg_temp.lap(2,'alley-v1',40000,600,pg_temp.noon(),'학생1')->>'reason', 'nickname_in_use');
select pg_temp.ok('새 차 랩 '||c, pg_temp.lap(3,'grand-v1',150000,600,pg_temp.noon(),null,c)->>'ok', 'true') from unnest(array['peach','mint','cream','berry','apricot','village01']) c;
select pg_temp.ok('새 차 주간 '||c, pg_temp.play(3,'grand-v1',150000,600,pg_temp.noon(),null,c)->>'ok', 'true') from unnest(array['peach','mint','cream','berry','apricot','village01']) c;
truncate seogwang_rally_private.laps;
select pg_temp.lap(n,'alley-v1',40000+n,600,pg_temp.noon()-interval '30 days') from generate_series(11,15) n;
select pg_temp.ok('여섯 번째는 거절', pg_temp.lap(16,'alley-v1',40099)->>'reason', 'not_top');
select pg_temp.ok('같은 기록이면 먼저 세운 다섯 명을 지킴', pg_temp.lap(16,'alley-v1',40015)->>'reason', 'not_top');
select pg_temp.ok('거절한 사람은 별명도 저장 안 함', (select count(*)::text from seogwang_rally_private.players where owner_hash = pg_temp.own(16)), '0');
select pg_temp.ok('빠르면 들어가고 순위를 받음', pg_temp.lap(16,'alley-v1',40012)->>'place', '3');
select pg_temp.ok('다섯 명만 남음', (select count(*)::text from seogwang_rally_private.laps where course='alley-v1'), '5');
select pg_temp.ok('가장 느린 사람이 빠짐', (select count(*)::text from seogwang_rally_private.laps where owner_hash = pg_temp.own(15)), '0');
select pg_temp.ok('지난달 기록도 남음', public.seogwang_rally_laps()->'alley-v1'->0->>'nickname', '학생11');
select pg_temp.ok('느린 내 기록은 최고를 안 바꿈', pg_temp.lap(11,'alley-v1',40014)->>'best', '40011');
select pg_temp.ok('내 기록을 줄이면 한 자리만 차지', pg_temp.lap(14,'alley-v1',39000)->>'place', '1');
select pg_temp.ok('그래도 다섯 명', jsonb_array_length(public.seogwang_rally_laps()->'alley-v1')::text, '5');
select pg_temp.ok('코스마다 따로', public.seogwang_rally_laps()->>'school-v1', '[]');
do $$declare t uuid := pg_temp.issue(21,'school-v1',pg_temp.noon()-interval '80 seconds'); a jsonb; b jsonb; w jsonb; begin
 a := seogwang_rally_private.lap_at(pg_temp.tk(21),t,'학생21','berry',60000,pg_temp.noon()); w := seogwang_rally_private.submit_at(pg_temp.tk(21),t,'학생21','berry',60000,pg_temp.noon());
 b := seogwang_rally_private.lap_at(pg_temp.tk(21),t,'다른이름','berry',50000,pg_temp.noon());
 perform pg_temp.ok('같은 확인으로 주간 기록도 받음', w->>'ok', 'true'); perform pg_temp.ok('같은 랩을 두 번 보내도 같은 답', b::text, a::text); end$$;
select pg_temp.ok(r||' 랩 표', has_table_privilege(r,'seogwang_rally_private.laps','select,insert,update,delete')::text, 'false') from unnest(array['anon','authenticated']) r;
select pg_temp.ok('내부 랩 함수', has_function_privilege('anon','seogwang_rally_private.lap_at(text,uuid,text,text,integer,timestamptz)','execute')::text, 'false');
set role anon;
select public.seogwang_rally_laps(), public.seogwang_rally_lap(repeat('a',64),gen_random_uuid(),'구름토끼','baram',60000);
reset role;
