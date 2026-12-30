-- 난기류 서비스 순위 시험. 빈 임시 데이터베이스에서만 돌린다(tests/turbulence-rank-sql.test.cjs 참고).
create function pg_temp.ok(label text, got text, want text) returns void language plpgsql as $$begin if got is distinct from want then raise exception 'FAIL % got % want %',label,got,want; end if; raise notice 'ok %',label; end$$;
create function pg_temp.tk(n int) returns text language sql as $$select encode(extensions.digest(n::text,'sha256'),'hex')$$;
-- 이번 주 수요일 정오(서울). 시험이 언제 돌아도 주가 갈리지 않는다.
create function pg_temp.noon() returns timestamptz language sql as $$select (date_trunc('week', now() at time zone 'Asia/Seoul') + interval '2 days 12 hours') at time zone 'Asia/Seoul'$$;
create function pg_temp.issue(n int, venue text, at_time timestamptz) returns uuid language plpgsql as $$declare t uuid; begin
 t := (public.turbulence_start(pg_temp.tk(n), venue)->>'ticket')::uuid; update turbulence_private.tickets set started_at = at_time where ticket = t; return t; end$$;
-- n번 학생이 age초 전에 시작한 판을 at_time에 올린다.
create function pg_temp.play(n int, venue text, dept text, score int, delivered int, age numeric default 80, at_time timestamptz default pg_temp.noon(), nick text default null) returns jsonb language plpgsql as $$begin
 return turbulence_private.submit_at(pg_temp.tk(n), pg_temp.issue(n, venue, at_time - make_interval(secs => age::float8)), coalesce(nick, '학생'||n), dept, score, delivered, at_time); end$$;

select pg_temp.ok('74초', pg_temp.play(1,'cabin','카페경영과',1000,5,74)->>'reason', 'too_early');
select pg_temp.ok('75초', pg_temp.play(1,'cabin','카페경영과',1000,5,75)->>'ok', 'true');
select pg_temp.ok('30분', pg_temp.play(2,'cabin','카페경영과',1000,5,1800)->>'ok', 'true');
select pg_temp.ok('30분 1초', pg_temp.play(3,'cabin','카페경영과',1000,5,1801)->>'reason', 'invalid_round');
select pg_temp.ok('없는 무대', public.turbulence_start(pg_temp.tk(3),'moon')->>'ok', 'false');
select pg_temp.ok('이상한 기기 값', public.turbulence_start('abc','cabin')->>'ok', 'false');
select pg_temp.ok('빈 값', turbulence_private.submit_at(null,null,null,null,null,null,now())->>'reason', 'invalid_round');
select pg_temp.ok('남의 ticket', turbulence_private.submit_at(pg_temp.tk(4), pg_temp.issue(3,'cabin',pg_temp.noon()-interval '80 seconds'),'학생4','카페경영과',1000,5,pg_temp.noon())->>'reason', 'invalid_round');
select pg_temp.ok('없는 학과', pg_temp.play(4,'cabin','없는과',1000,5)->>'reason', 'invalid_round');
select pg_temp.ok('22501점', pg_temp.play(4,'cabin','카페경영과',22501,25)->>'reason', 'invalid_round');
select pg_temp.ok('22500점', pg_temp.play(4,'cabin','카페경영과',22500,25)->>'ok', 'true');
select pg_temp.ok('26건', pg_temp.play(5,'cabin','카페경영과',9000,26)->>'reason', 'invalid_round');
select pg_temp.ok('전달보다 높은 점수', pg_temp.play(5,'cabin','카페경영과',1801,2)->>'reason', 'invalid_round');
select pg_temp.ok('전달보다 낮은 점수', pg_temp.play(5,'cabin','카페경영과',199,2)->>'reason', 'invalid_round');
select pg_temp.ok('0점', pg_temp.play(5,'cabin','카페경영과',0,0)->>'reason', 'invalid_round');

-- 같은 ticket 두 번: 응답이 같고 기록은 하나. 다음 주로 넘어가 다시 보내도 같다.
do $$declare t uuid := pg_temp.issue(6,'cafe',pg_temp.noon()-interval '80 seconds'); a jsonb; b jsonb; begin
 a := turbulence_private.submit_at(pg_temp.tk(6),t,'학생6','외식조리과',2000,5,pg_temp.noon());
 b := turbulence_private.submit_at(pg_temp.tk(6),t,'다른이름','카페경영과',4000,9,pg_temp.noon()+interval '7 days');
 perform pg_temp.ok('같은 ticket 같은 응답', b::text, a::text); perform pg_temp.ok('같은 ticket 성공', a->>'ok', 'true');
 perform pg_temp.ok('같은 ticket 한 건', (select count(*)::text from turbulence_private.scores where venue='cafe'), '1'); end$$;
-- 앞 판을 보내기 전에 새 판을 시작
do $$declare n timestamptz := clock_timestamp(); a uuid := pg_temp.issue(7,'cafe',n-interval '200 seconds'); b uuid := pg_temp.issue(7,'cafe',n-interval '90 seconds'); begin
 perform pg_temp.ok('새 판 먼저', turbulence_private.submit_at(pg_temp.tk(7),b,'학생7','외식조리과',900,3,n)->>'best', '900');
 perform pg_temp.ok('앞 판도', turbulence_private.submit_at(pg_temp.tk(7),a,'학생7','외식조리과',800,3,n)->>'best', '900'); end$$;
-- 버리고 다시 시작하기를 반복해도 새 판은 열리고, 남는 미사용 ticket은 10개까지
do $$declare r jsonb; begin for i in 1..13 loop r := public.turbulence_start(pg_temp.tk(8),'cabin'); end loop;
 perform pg_temp.ok('13번째 시작', r->>'ok', 'true');
 perform pg_temp.ok('미사용 10개', (select count(*)::text from turbulence_private.tickets where owner_hash=extensions.digest(pg_temp.tk(8),'sha256') and not used), '10');
 perform pg_temp.ok('마지막 ticket은 남음', (select count(*)::text from turbulence_private.tickets where ticket=(r->>'ticket')::uuid), '1');
 update turbulence_private.tickets set started_at=now()-interval '31 minutes' where owner_hash=extensions.digest(pg_temp.tk(8),'sha256'); r := public.turbulence_start(pg_temp.tk(8),'cabin');
 perform pg_temp.ok('30분 지난 것 정리', (select count(*)::text from turbulence_private.tickets where owner_hash=extensions.digest(pg_temp.tk(8),'sha256')), '1'); end$$;

select pg_temp.ok('별명 '||n, pg_temp.play(9,'cabin','카페경영과',1000,5,80,pg_temp.noon(),n)->>'reason', 'nickname_invalid') from unnest(array['가','하늘3012','나쁜시발','xFUCKx','1234567','12','별 명','<b>별</b>','열두글자를넘기는아주긴별명','']) n;
select pg_temp.ok('남이 쓰는 별명', pg_temp.play(9,'cabin','카페경영과',1000,5,80,pg_temp.noon(),'학생1')->>'reason', 'nickname_in_use');
select pg_temp.ok('대소문자만 다른 별명', pg_temp.play(9,'cabin','카페경영과',1000,5,80,pg_temp.noon(),'Sky')->>'ok', 'true');
select pg_temp.ok('대소문자만 다른 별명 2', pg_temp.play(10,'cabin','카페경영과',1000,5,80,pg_temp.noon(),'sKY')->>'reason', 'nickname_in_use');
-- 거절된 판은 별명만 바꿔 같은 ticket으로 다시 올릴 수 있고, 거절될 때 학과가 정해지지 않는다.
do $$declare n timestamptz := pg_temp.noon(); t uuid := pg_temp.issue(10,'cabin',n-interval '80 seconds'); begin
 perform pg_temp.ok('겹침', turbulence_private.submit_at(pg_temp.tk(10),t,'학생1','카페경영과',1000,5,n)->>'reason', 'nickname_in_use');
 perform pg_temp.ok('겹친 뒤 다시', turbulence_private.submit_at(pg_temp.tk(10),t,'새이름','외식조리과',1000,5,n)->>'dept', '외식조리과'); end$$;

select pg_temp.ok('학과 변경은 바로', pg_temp.play(10,'cafe','관광서비스과',1000,5,80,pg_temp.noon(),'새이름')->>'dept', '관광서비스과');
select pg_temp.ok('다음 주 학과 변경', pg_temp.play(10,'cafe','카페경영과',900,5,80,pg_temp.noon()+interval '7 days','새이름')->>'dept', '카페경영과');
-- 일요일 23:59 발급, 월요일 00:01 제출. 2026-12-28이 월요일이다.
select pg_temp.ok('일요일 밤', pg_temp.play(11,'banquet','카페경영과',1000,5,120,'2026-12-28 00:01+09')->>'ok', 'true');
select pg_temp.ok('월요일 주에 저장', (select week::text from turbulence_private.scores where owner_hash=extensions.digest(pg_temp.tk(11),'sha256')), '2026-12-28');

-- 학과 평균과 순위표
truncate turbulence_private.scores, turbulence_private.weekly_dept, turbulence_private.tickets;
select pg_temp.play(n,'cabin','카페경영과',1000,5,80,now()) from generate_series(21,25) n;
select pg_temp.play(26,'cabin','카페경영과',500,5,80,now());
select pg_temp.play(27,'cafe','외식조리과',1000,5,80,now());
select pg_temp.ok('학과 셋', jsonb_array_length(public.turbulence_depts())::text, '3');
select pg_temp.ok('상위 5명 평균', (select d->'venues'->>'cabin' from jsonb_array_elements(public.turbulence_depts()) d where d->>'dept'='카페경영과'), '1000');
select pg_temp.ok('한 명 평균', (select d->'venues'->>'cafe' from jsonb_array_elements(public.turbulence_depts()) d where d->>'dept'='외식조리과'), '200');
select pg_temp.ok('기록 없는 학과', (select d->>'total' from jsonb_array_elements(public.turbulence_depts()) d where d->>'dept'='관광서비스과'), '0');
select pg_temp.ok('학과 1위', public.turbulence_depts()->0->>'dept', '카페경영과');
select pg_temp.play(n,'cabin','관광서비스과',1000+n,5,80,now()) from generate_series(31,50) n;
select pg_temp.ok('20명까지', jsonb_array_length(public.turbulence_board('cabin'))::text, '20');
select pg_temp.ok('1위', public.turbulence_board('cabin')->0->>'nickname', '학생50');
select pg_temp.ok('순위와 응답이 같음', pg_temp.play(31,'cabin','관광서비스과',1200,5,80,now())->>'place', '1');
select pg_temp.ok('낮은 점수는 최고를 안 바꿈', pg_temp.play(31,'cabin','관광서비스과',600,5,80,now())->>'best', '1200');
select pg_temp.ok('빈 무대', public.turbulence_board('banquet')::text, '[]');
select pg_temp.ok('없는 무대 순위', public.turbulence_board('moon')::text, '[]');
select pg_temp.ok('순위표에 네 칸만', (select string_agg(k,',' order by k) from jsonb_object_keys(public.turbulence_board('cabin')->0) k), 'dept,nickname,place,score');

-- 누적: 주가 바뀌어도 최고 점수가 남고, 한 사람은 한 줄이며, 학과는 마지막에 올린 학과 하나로 센다.
truncate turbulence_private.scores, turbulence_private.weekly_dept, turbulence_private.tickets;
select pg_temp.play(61,'cabin','카페경영과',2000,5,80,now()-interval '21 days');
select pg_temp.play(62,'cabin','외식조리과',1500,5,80,now()-interval '14 days');
select pg_temp.ok('지난주 최고가 이번 주 응답에', pg_temp.play(61,'cabin','카페경영과',900,5,80,now())->>'best', '2000');
select pg_temp.ok('지난 기록까지 넣은 등수', pg_temp.play(63,'cabin','외식조리과',1800,5,80,now())->>'place', '2');
select pg_temp.ok('한 사람 한 줄', (select string_agg((b->>'place')||(b->>'nickname')||(b->>'score'), ' ' order by (b->>'place')::int) from jsonb_array_elements(public.turbulence_board('cabin')) b), '1학생612000 2학생631800 3학생621500');
select pg_temp.ok('같은 점수는 먼저 낸 사람이 위', pg_temp.play(64,'cabin','외식조리과',2000,5,80,now())->>'place', '2');
select pg_temp.ok('같은 점수를 다시 내도 처음 낸 때로 센다', pg_temp.play(61,'cabin','카페경영과',2000,5,80,now())->>'place', '1');
select pg_temp.ok('학과는 한 사람을 한 번만', (select d->'venues'->>'cabin' from jsonb_array_elements(public.turbulence_depts()) d where d->>'dept'='카페경영과'), '400');
select pg_temp.ok('학과를 바꾸면', pg_temp.play(61,'cafe','관광서비스과',1000,5,80,now())->>'dept', '관광서비스과');
select pg_temp.ok('앞 기록도 새 학과로', (select string_agg((d->>'dept')||(d->>'total'), ' ' order by d->>'dept') from jsonb_array_elements(public.turbulence_depts()) d), '관광서비스과600 외식조리과1060 카페경영과0');
select pg_temp.ok('순위표의 학과도', public.turbulence_board('cabin')->0->>'dept', '관광서비스과');

-- 다시 오지 않는 기기의 오래된 확인도 다른 사람이 시작할 때 조금씩 치운다
truncate turbulence_private.tickets;
insert into turbulence_private.tickets (owner_hash, venue, started_at) select extensions.digest('떠남'||n,'sha256'),'cabin',clock_timestamp()-interval '2 days' from generate_series(1,70) n;
insert into turbulence_private.tickets (owner_hash, venue) values (extensions.digest('하는중','sha256'),'cabin');
select public.turbulence_start(repeat('b',64),'cabin');
select pg_temp.ok('오래된 확인 50개 정리', (select count(*) from turbulence_private.tickets)::text, '22');
select public.turbulence_start(repeat('b',64),'cabin');
select pg_temp.ok('진행 중인 확인은 남음', (select count(*) from turbulence_private.tickets)::text, '3');

-- 권한
select pg_temp.ok(r||' 표 '||t, has_table_privilege(r,'turbulence_private.'||t,'select,insert,update,delete')::text, 'false') from unnest(array['anon','authenticated']) r, unnest(array['tickets','players','weekly_dept','scores','bests','homes']) t;
select pg_temp.ok(r||' 스키마', has_schema_privilege(r,'turbulence_private','usage')::text, 'false') from unnest(array['anon','authenticated']) r;
select pg_temp.ok('내부 함수', has_function_privilege('anon','turbulence_private.submit_at(text,uuid,text,text,integer,integer,timestamptz)','execute')::text, 'false');
select pg_temp.ok('공개 함수 '||p.proname, has_function_privilege('anon',p.oid,'execute')::text, 'true') from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'turbulence%';
set role anon;
select public.turbulence_board('cabin'), public.turbulence_depts(), public.turbulence_start(repeat('a',64),'cabin');
do $$begin perform 1 from turbulence_private.scores; raise exception 'FAIL anon이 표를 읽음'; exception when insufficient_privilege then raise notice 'ok anon 직접 조회 거절'; end$$;
reset role;
