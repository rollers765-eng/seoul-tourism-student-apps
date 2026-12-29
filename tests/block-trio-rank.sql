-- 서광 블록 삼총사 순위 시험. 빈 임시 데이터베이스에서만 돌린다(tests/block-trio-rank-sql.test.cjs 참고).
create function pg_temp.ok(label text, got text, want text) returns void language plpgsql as $$begin if got is distinct from want then raise exception 'FAIL % got % want %',label,got,want; end if; raise notice 'ok %',label; end$$;
create function pg_temp.tk(n int) returns text language sql as $$select encode(extensions.digest(n::text,'sha256'),'hex')$$;
-- 이번 주 수요일 정오(서울). 시험이 언제 돌아도 주가 갈리지 않는다.
create function pg_temp.noon() returns timestamptz language sql as $$select (date_trunc('week', now() at time zone 'Asia/Seoul') + interval '2 days 12 hours') at time zone 'Asia/Seoul'$$;
create function pg_temp.issue(n int, game text, at_time timestamptz) returns uuid language plpgsql as $$declare t uuid; begin
 t := (public.block_trio_start(pg_temp.tk(n), game)->>'ticket')::uuid; update block_trio_private.tickets set started_at = at_time where ticket = t; return t; end$$;
-- n번 학생이 age초 전에 시작한 판을 at_time에 올린다.
create function pg_temp.play(n int, game text, score int, age numeric default 600, at_time timestamptz default pg_temp.noon(), nick text default null) returns jsonb language plpgsql as $$begin
 return block_trio_private.submit_at(pg_temp.tk(n), pg_temp.issue(n, game, at_time - make_interval(secs => age::float8)), coalesce(nick, '학생'||n), score, at_time); end$$;

-- 시간과 값
select pg_temp.ok('2시간', pg_temp.play(1,'luggage',1000,7200)->>'ok', 'true');
select pg_temp.ok('2시간 1초', pg_temp.play(2,'luggage',1000,7201)->>'reason', 'invalid_round');
select pg_temp.ok('없는 게임', public.block_trio_start(pg_temp.tk(3),'moon')->>'ok', 'false');
select pg_temp.ok('빈 게임', public.block_trio_start(pg_temp.tk(3),null)->>'ok', 'false');
select pg_temp.ok('이상한 기기 값', public.block_trio_start('abc','fruit')->>'ok', 'false');
select pg_temp.ok('빈 값', block_trio_private.submit_at(null,null,null,null,now())->>'reason', 'invalid_round');
select pg_temp.ok('빈 점수', pg_temp.play(3,'fruit',null)->>'reason', 'invalid_round');
select pg_temp.ok('0점', pg_temp.play(3,'fruit',0)->>'reason', 'invalid_round');
select pg_temp.ok('음수', pg_temp.play(3,'fruit',-5)->>'reason', 'invalid_round');
select pg_temp.ok('남의 ticket', block_trio_private.submit_at(pg_temp.tk(4), pg_temp.issue(3,'fruit',pg_temp.noon()-interval '80 seconds'),'학생4',1000,pg_temp.noon())->>'reason', 'invalid_round');
-- 나올 수 없는 최고점: 게임마다 다르다
select pg_temp.ok(g||' 최고점까지', pg_temp.play(5,g,top,3600)->>'ok', 'true') from (values ('luggage',3300000),('friends',450000),('fruit',260000)) v(g,top);
select pg_temp.ok(g||' 최고점 넘음', pg_temp.play(6,g,top+1,3600)->>'reason', 'invalid_round') from (values ('luggage',3300000),('friends',450000),('fruit',260000)) v(g,top);
-- 지난 시간 대비: 50초면 60초어치까지
select pg_temp.ok(g||' 속도 안', pg_temp.play(7,g,60*per,50)->>'ok', 'true') from (values ('luggage',4100),('friends',1850),('fruit',1400)) v(g,per);
select pg_temp.ok(g||' 속도 넘음', pg_temp.play(8,g,60*per+1,50)->>'reason', 'invalid_round') from (values ('luggage',4100),('friends',1850),('fruit',1400)) v(g,per);
select pg_temp.ok('거절한 판은 저장 안 함', (select count(*)::text from block_trio_private.scores where owner_hash in (extensions.digest(pg_temp.tk(6),'sha256'),extensions.digest(pg_temp.tk(8),'sha256'))), '0');

-- 같은 ticket 두 번: 응답이 같고 기록은 하나. 다음 주로 넘어가 다시 보내도 같다.
do $$declare t uuid := pg_temp.issue(9,'fruit',pg_temp.noon()-interval '80 seconds'); a jsonb; b jsonb; begin
 a := block_trio_private.submit_at(pg_temp.tk(9),t,'학생9',2000,pg_temp.noon());
 b := block_trio_private.submit_at(pg_temp.tk(9),t,'다른이름',4000,pg_temp.noon()+interval '7 days');
 perform pg_temp.ok('같은 ticket 같은 응답', b::text, a::text); perform pg_temp.ok('같은 ticket 성공', a->>'best', '2000');
 perform pg_temp.ok('같은 ticket 한 건', (select count(*)::text from block_trio_private.scores where owner_hash=extensions.digest(pg_temp.tk(9),'sha256')), '1'); end$$;
-- 버리고 다시 시작하기를 반복해도 새 판은 열리고, 남는 미사용 ticket은 10개까지
do $$declare r jsonb; begin for i in 1..13 loop r := public.block_trio_start(pg_temp.tk(10),'friends'); end loop;
 perform pg_temp.ok('13번째 시작', r->>'ok', 'true');
 perform pg_temp.ok('미사용 10개까지', (select count(*)::text from block_trio_private.tickets where owner_hash=extensions.digest(pg_temp.tk(10),'sha256')), '10'); end$$;

-- 별명
select pg_temp.ok('별명 거절 '||n, pg_temp.play(11,'fruit',1000,600,pg_temp.noon(),n)->>'reason', 'nickname_invalid') from unnest(array['가','하늘3012','1234','123','나쁜시발','xFUCKx','별 명','<b>별','열세글자를넘기는아주긴별명','']) n;
select pg_temp.ok('겹친 별명', pg_temp.play(11,'fruit',1000,600,pg_temp.noon(),'학생1')->>'reason', 'nickname_in_use');
select pg_temp.ok('대소문자만 다른 별명', pg_temp.play(12,'fruit',1000,600,pg_temp.noon(),'SkyCat')->>'ok', 'true');
select pg_temp.ok('대소문자만 다른 별명 거절', pg_temp.play(13,'fruit',1000,600,pg_temp.noon(),'skycat')->>'reason', 'nickname_in_use');
select pg_temp.ok('별명이 겹친 판은 다시 보낼 수 있음', (select block_trio_private.submit_at(pg_temp.tk(13),ticket,'하늘고양이',1000,pg_temp.noon())->>'ok' from block_trio_private.tickets where owner_hash=extensions.digest(pg_temp.tk(13),'sha256') and not used limit 1), 'true');

-- 일요일 23:59 발급, 월요일 00:01 제출. 2026-12-28이 월요일이다.
select pg_temp.ok('일요일 밤', pg_temp.play(14,'fruit',1000,120,'2026-12-28 00:01+09')->>'ok', 'true');
select pg_temp.ok('월요일 주에 저장', (select week::text from block_trio_private.scores where owner_hash=extensions.digest(pg_temp.tk(14),'sha256')), '2026-12-28');

-- 순위표
truncate block_trio_private.scores, block_trio_private.tickets;
select pg_temp.ok('빈 순위', public.block_trio_board('fruit')::text, '[]');
select pg_temp.ok('빈 1위', public.block_trio_tops()::text, '{}');
select pg_temp.play(n,'friends',1000+n,600,now()) from generate_series(21,45) n;
select pg_temp.play(21,'fruit',777,600,now());
select pg_temp.play(22,'fruit',99999,600,now()-interval '7 days');
select pg_temp.ok('20명까지', jsonb_array_length(public.block_trio_board('friends'))::text, '20');
select pg_temp.ok('1위', public.block_trio_board('friends')->0->>'nickname', '학생45');
select pg_temp.ok('게임마다 따로, 지난주 기록도 함께', public.block_trio_board('fruit')::text, '[{"place": 1, "score": 99999, "nickname": "학생22"}, {"place": 2, "score": 777, "nickname": "학생21"}]');
select pg_temp.ok('카드의 1위는 모든 주에서', public.block_trio_tops()->'fruit'->>'score', '99999');
select pg_temp.ok('지난주보다 낮으면 최고 그대로', pg_temp.play(22,'fruit',500,600,now())->>'best', '99999');
select pg_temp.ok('두 주에 올려도 한 줄', jsonb_array_length(public.block_trio_board('fruit'))::text, '2');
select pg_temp.ok('카드의 1위', public.block_trio_tops()->'friends'->>'nickname', '학생45');
select pg_temp.ok('기록 없는 게임은 빠짐', (public.block_trio_tops() ? 'luggage')::text, 'false');
select pg_temp.ok('같은 점수는 먼저 낸 쪽이 위', pg_temp.play(46,'friends',1045,600,now()+interval '1 second')->>'place', '2');
select pg_temp.ok('낮은 점수는 최고를 안 바꿈', pg_temp.play(45,'friends',600,600,now())->>'best', '1045');
select pg_temp.ok('별명은 세 게임이 함께', pg_temp.play(21,'luggage',500,600,now(),'새이름')->>'nickname', '새이름');
select pg_temp.ok('다른 게임 순위에도 새 별명', public.block_trio_board('fruit')->1->>'nickname', '새이름');
select pg_temp.ok('없는 게임 순위', public.block_trio_board('moon')::text, '[]');

-- 다시 오지 않는 기기의 오래된 확인도 다른 사람이 시작할 때 조금씩 치운다
truncate block_trio_private.tickets;
insert into block_trio_private.tickets (owner_hash, game, started_at) select extensions.digest('떠남'||n,'sha256'),'fruit',clock_timestamp()-interval '2 days' from generate_series(1,70) n;
insert into block_trio_private.tickets (owner_hash, game) values (extensions.digest('하는중','sha256'),'fruit');
select public.block_trio_start(repeat('b',64),'fruit');
select pg_temp.ok('오래된 확인 50개 정리', (select count(*) from block_trio_private.tickets)::text, '22');

-- 권한
select pg_temp.ok(r||' 표 '||t, has_table_privilege(r,'block_trio_private.'||t,'select,insert,update,delete')::text, 'false') from unnest(array['anon','authenticated']) r, unnest(array['tickets','players','scores']) t;
select pg_temp.ok(r||' 스키마', has_schema_privilege(r,'block_trio_private','usage')::text, 'false') from unnest(array['anon','authenticated']) r;
select pg_temp.ok('내부 함수', has_function_privilege('anon','block_trio_private.submit_at(text,uuid,text,integer,timestamptz)','execute')::text, 'false');
select pg_temp.ok('공개 함수 '||p.proname, has_function_privilege('anon',p.oid,'execute')::text, 'true') from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'block_trio%';
set role anon;
select public.block_trio_board('fruit'), public.block_trio_tops(), public.block_trio_start(repeat('a',64),'fruit');
do $$begin perform 1 from block_trio_private.scores; raise exception 'FAIL anon이 표를 읽음'; exception when insufficient_privilege then raise notice 'ok anon 직접 조회 거절'; end$$;
reset role;
