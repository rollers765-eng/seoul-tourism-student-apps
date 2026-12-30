-- 서광 랠리 순위 시험. 빈 임시 데이터베이스에서만 돌린다(tests/seogwang-rally-rank.test.cjs 참고).
create function pg_temp.ok(label text, got text, want text) returns void language plpgsql as $$begin if got is distinct from want then raise exception 'FAIL % got % want %',label,got,want; end if; raise notice 'ok %',label; end$$;
create function pg_temp.tk(n int) returns text language sql as $$select encode(extensions.digest(n::text,'sha256'),'hex')$$;
create function pg_temp.own(n int) returns bytea language sql as $$select extensions.digest(pg_temp.tk(n),'sha256')$$;
-- 이번 주 수요일 정오(서울). 시험이 언제 돌아도 주가 갈리지 않는다.
create function pg_temp.noon() returns timestamptz language sql as $$select (date_trunc('week', now() at time zone 'Asia/Seoul') + interval '2 days 12 hours') at time zone 'Asia/Seoul'$$;
create function pg_temp.issue(n int, course text, at_time timestamptz) returns uuid language plpgsql as $$declare t uuid; begin
 t := (public.seogwang_rally_start(pg_temp.tk(n), course)->>'ticket')::uuid; update seogwang_rally_private.tickets set started_at = at_time where ticket = t; return t; end$$;
-- n번 학생이 age초 전에 출발한 기록을 at_time에 올린다.
create function pg_temp.play(n int, course text, ms int, age numeric default 600, at_time timestamptz default pg_temp.noon(), nick text default null, car text default 'baram') returns jsonb language plpgsql as $$begin
 return seogwang_rally_private.submit_at(pg_temp.tk(n), pg_temp.issue(n, course, at_time - make_interval(secs => age::float8)), coalesce(nick, '학생'||n), car, ms, at_time); end$$;

-- 시간과 값
select pg_temp.ok('30분', pg_temp.play(1,'school-v1',60000,1800)->>'ok', 'true');
select pg_temp.ok('30분 1초', pg_temp.play(2,'school-v1',60000,1801)->>'reason', 'invalid_round');
select pg_temp.ok('없는 코스', public.seogwang_rally_start(pg_temp.tk(3),'moon-v1')->>'ok', 'false');
select pg_temp.ok('빈 코스', public.seogwang_rally_start(pg_temp.tk(3),null)->>'ok', 'false');
select pg_temp.ok('이상한 기기 값', public.seogwang_rally_start('abc','school-v1')->>'ok', 'false');
select pg_temp.ok('빈 값', seogwang_rally_private.submit_at(null,null,null,null,null,now())->>'reason', 'invalid_round');
select pg_temp.ok('빈 기록', pg_temp.play(3,'school-v1',null)->>'reason', 'invalid_round');
select pg_temp.ok('음수', pg_temp.play(3,'school-v1',-5)->>'reason', 'invalid_round');
select pg_temp.ok('10분 넘음', pg_temp.play(3,'school-v1',600001,1200)->>'reason', 'invalid_round');
select pg_temp.ok('없는 차', pg_temp.play(3,'school-v1',60000,600,pg_temp.noon(),null,'tank')->>'reason', 'invalid_round');
select pg_temp.ok('빈 차', pg_temp.play(3,'school-v1',60000,600,pg_temp.noon(),null,null)->>'reason', 'invalid_round');
select pg_temp.ok('남의 ticket', seogwang_rally_private.submit_at(pg_temp.tk(4), pg_temp.issue(3,'school-v1',pg_temp.noon()-interval '80 seconds'),'학생4','baram',60000,pg_temp.noon())->>'reason', 'invalid_round');
-- 나올 수 없이 빠른 기록: 코스마다 다르다
select pg_temp.ok(c||' 하한까지', pg_temp.play(5,c,lo)->>'ok', 'true') from (values ('school-v1',45000),('alley-v1',60000),('grand-v1',103000),('meadow-v1',71000)) v(c,lo);
select pg_temp.ok(c||' 하한보다 빠름', pg_temp.play(6,c,lo-1)->>'reason', 'invalid_round') from (values ('school-v1',45000),('alley-v1',60000),('grand-v1',103000),('meadow-v1',71000)) v(c,lo);
-- 서버가 잰 시간: 50초면 60초 기록까지
select pg_temp.ok('경과 시간 안', pg_temp.play(7,'school-v1',60000,50)->>'ok', 'true');
select pg_temp.ok('경과 시간보다 긴 기록', pg_temp.play(8,'school-v1',60001,50)->>'reason', 'invalid_round');
select pg_temp.ok('바로 보낸 기록', pg_temp.play(8,'grand-v1',150000,1)->>'reason', 'invalid_round');
select pg_temp.ok('거절한 기록은 저장 안 함', (select count(*)::text from seogwang_rally_private.scores where owner_hash in (pg_temp.own(6),pg_temp.own(8))), '0');

-- 같은 ticket 두 번: 응답이 같고 기록은 하나. 다음 주로 넘어가 다시 보내도 같다.
do $$declare t uuid := pg_temp.issue(9,'school-v1',pg_temp.noon()-interval '80 seconds'); a jsonb; b jsonb; begin
 a := seogwang_rally_private.submit_at(pg_temp.tk(9),t,'학생9','bam',70000,pg_temp.noon());
 b := seogwang_rally_private.submit_at(pg_temp.tk(9),t,'다른이름','bam',60000,pg_temp.noon()+interval '7 days');
 perform pg_temp.ok('같은 ticket 같은 응답', b::text, a::text); perform pg_temp.ok('같은 ticket 성공', a->>'best', '70000');
 perform pg_temp.ok('같은 ticket 한 건', (select count(*)::text from seogwang_rally_private.scores where owner_hash=pg_temp.own(9)), '1'); end$$;
do $$declare r jsonb; begin for i in 1..13 loop r := public.seogwang_rally_start(pg_temp.tk(10),'alley-v1'); end loop;
 perform pg_temp.ok('13번째 출발', r->>'ok', 'true');
 perform pg_temp.ok('미사용 10개까지', (select count(*)::text from seogwang_rally_private.tickets where owner_hash=pg_temp.own(10)), '10'); end$$;

-- 별명
select pg_temp.ok('별명 거절 '||n, pg_temp.play(11,'school-v1',60000,600,pg_temp.noon(),n)->>'reason', 'nickname_invalid') from unnest(array['가','하늘3012','1234','123','나쁜시발','xFUCKx','별 명','<b>별','열세글자를넘기는아주긴별명','']) n;
select pg_temp.ok('겹친 별명', pg_temp.play(11,'school-v1',60000,600,pg_temp.noon(),'학생1')->>'reason', 'nickname_in_use');
select pg_temp.ok('영문 별명', pg_temp.play(12,'school-v1',60000,600,pg_temp.noon(),'SkyCat')->>'ok', 'true');
select pg_temp.ok('대소문자만 다른 별명 거절', pg_temp.play(13,'school-v1',60000,600,pg_temp.noon(),'skycat')->>'reason', 'nickname_in_use');
select pg_temp.ok('별명이 겹친 기록은 다시 보낼 수 있음', (select seogwang_rally_private.submit_at(pg_temp.tk(13),ticket,'하늘고양이','baram',60000,pg_temp.noon())->>'ok' from seogwang_rally_private.tickets where owner_hash=pg_temp.own(13) and not used limit 1), 'true');

-- 일요일 23:58 출발, 월요일 00:01 도착. 2026-12-28이 월요일이다.
select pg_temp.ok('일요일 밤', pg_temp.play(14,'school-v1',60000,180,'2026-12-28 00:01+09')->>'ok', 'true');
select pg_temp.ok('월요일 주에 저장', (select week::text from seogwang_rally_private.scores where owner_hash=pg_temp.own(14)), '2026-12-28');

-- 순위표
truncate seogwang_rally_private.scores, seogwang_rally_private.tickets;
select pg_temp.ok('빈 순위', public.seogwang_rally_board('school-v1')::text, '[]');
select pg_temp.ok('빈 역대 1위', public.seogwang_rally_champs()::text, '{}');
select pg_temp.play(n,'alley-v1',90000+n,600,now()) from generate_series(21,45) n;
select pg_temp.play(21,'school-v1',61234,600,now(),null,'bulmat');
select pg_temp.play(22,'school-v1',58000,600,now()-interval '7 days',null,'guksa');
select pg_temp.ok('20명까지', jsonb_array_length(public.seogwang_rally_board('alley-v1'))::text, '20');
select pg_temp.ok('빠른 기록이 1위', public.seogwang_rally_board('alley-v1')->0->>'nickname', '학생21');
select pg_temp.ok('코스마다 따로, 지난주 기록도 남음', public.seogwang_rally_board('school-v1')::text, '[{"ms": 58000, "car": "guksa", "place": 1, "nickname": "학생22"}, {"ms": 61234, "car": "bulmat", "place": 2, "nickname": "학생21"}]');
-- 같은 학생이 다른 주에 더 느리게 달려도 최고 기록 하나만 남고, 더 빠르면 바뀐다
select pg_temp.ok('다른 주의 느린 기록은 내 최고 그대로', (select (r->>'best')||'/'||(r->>'place') from pg_temp.play(22,'school-v1',70000,600,now()) r), '58000/1');
select pg_temp.ok('한 사람은 한 줄', jsonb_array_length(public.seogwang_rally_board('school-v1'))::text, '2');
select pg_temp.ok('기록은 주마다 그대로 보관', (select count(*)::text from seogwang_rally_private.scores where owner_hash=pg_temp.own(22) and course='school-v1'), '2');
select pg_temp.ok('다른 주에 더 빠르면 앞지름', (select (r->>'best')||'/'||(r->>'place') from pg_temp.play(21,'school-v1',57000,600,now()+interval '7 days',null,'bulmat') r), '57000/1');
select pg_temp.ok('앞지른 뒤 순위', public.seogwang_rally_board('school-v1')->1->>'nickname', '학생22');
select pg_temp.ok('역대 1위는 누적 1위와 같음', (public.seogwang_rally_champs()->'school-v1')::text, '{"ms": 57000, "car": "bulmat", "nickname": "학생21"}');
select pg_temp.ok('초원 기록', pg_temp.play(23,'meadow-v1',101234,600,now(),null,'ttang')->>'place', '1');
select pg_temp.ok('초원 순위는 따로', public.seogwang_rally_board('meadow-v1')::text, '[{"ms": 101234, "car": "ttang", "place": 1, "nickname": "학생23"}]');
select pg_temp.ok('초원 역대 1위', public.seogwang_rally_champs()->'meadow-v1'->>'nickname', '학생23');
select pg_temp.ok('기록 없는 코스는 빠짐', (public.seogwang_rally_champs() ? 'grand-v1')::text, 'false');
select pg_temp.ok('같은 기록은 먼저 세운 쪽이 위', pg_temp.play(46,'alley-v1',90021,600,now()+interval '1 second')->>'place', '2');
select pg_temp.ok('느린 기록은 최고를 안 바꿈', pg_temp.play(21,'alley-v1',95000,600,now(),null,'sikpan')->>'best', '90021');
select pg_temp.ok('느린 기록은 차도 안 바꿈', public.seogwang_rally_board('alley-v1')->0->>'car', 'baram');
select pg_temp.ok('빠른 기록은 바꿈', pg_temp.play(45,'alley-v1',80000,600,now(),null,'byeot')->>'place', '1');
select pg_temp.ok('빠른 기록의 차', public.seogwang_rally_board('alley-v1')->0->>'car', 'byeot');
select pg_temp.ok('별명은 세 코스가 함께', pg_temp.play(21,'grand-v1',150000,600,now(),'새이름')->>'nickname', '새이름');
select pg_temp.ok('다른 코스 순위에도 새 별명', public.seogwang_rally_board('school-v1')->0->>'nickname', '새이름');
select pg_temp.ok('없는 코스 순위', public.seogwang_rally_board('moon-v1')::text, '[]');

-- 다시 오지 않는 기기의 오래된 확인도 다른 사람이 출발할 때 조금씩 치운다
truncate seogwang_rally_private.tickets;
insert into seogwang_rally_private.tickets (owner_hash, course, started_at) select extensions.digest('떠남'||n,'sha256'),'school-v1',clock_timestamp()-interval '2 days' from generate_series(1,70) n;
insert into seogwang_rally_private.tickets (owner_hash, course) values (extensions.digest('하는중','sha256'),'school-v1');
select public.seogwang_rally_start(repeat('b',64),'school-v1');
select pg_temp.ok('오래된 확인 50개 정리', (select count(*) from seogwang_rally_private.tickets)::text, '22');

-- 권한
select pg_temp.ok(r||' 표 '||t, has_table_privilege(r,'seogwang_rally_private.'||t,'select,insert,update,delete')::text, 'false') from unnest(array['anon','authenticated']) r, unnest(array['tickets','players','scores']) t;
select pg_temp.ok(r||' 스키마', has_schema_privilege(r,'seogwang_rally_private','usage')::text, 'false') from unnest(array['anon','authenticated']) r;
select pg_temp.ok('내부 함수', has_function_privilege('anon','seogwang_rally_private.submit_at(text,uuid,text,text,integer,timestamptz)','execute')::text, 'false');
select pg_temp.ok('공개 함수 '||p.proname, has_function_privilege('anon',p.oid,'execute')::text, 'true') from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'seogwang_rally%';
set role anon;
select public.seogwang_rally_board('school-v1'), public.seogwang_rally_champs(), public.seogwang_rally_start(repeat('a',64),'school-v1');
select public.seogwang_rally_submit(repeat('a',64),gen_random_uuid(),'구름토끼','baram',60000);
do $$begin perform 1 from seogwang_rally_private.scores; raise exception 'FAIL anon이 표를 읽음'; exception when insufficient_privilege then raise notice 'ok anon 직접 조회 거절'; end$$;
reset role;
