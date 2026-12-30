-- 오락실 누적 순위 시험. 빈 임시 데이터베이스에서만 돌린다(tests/arcade-alltime-rank.test.cjs 참고).
create function pg_temp.ok(label text, got text, want text) returns void language plpgsql as $$begin if got is distinct from want then raise exception 'FAIL % got % want %',label,got,want; end if; raise notice 'ok %',label; end$$;
create function pg_temp.id(n int) returns uuid language sql as $$select ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid$$;
create function pg_temp.week() returns text language sql as $$select to_char(timezone('Asia/Seoul',clock_timestamp()),'IYYY-"W"IW')$$;

-- ── 1번 블록 탑: 지난 두 주의 기록이 이미 있는 상태에서 시작한다
insert into block_tower_2_private.weekly_scores values
 (pg_temp.id(1),'2026-12-14','꽁치',22000,118,'2026-12-17'),(pg_temp.id(2),'2026-12-14','상자',4350,23,'2026-12-17'),
 (pg_temp.id(1),'2026-12-21','꽁치',9000,40,'2026-12-22'),(pg_temp.id(2),'2026-12-21','상자둘',8000,30,'2026-12-22');
create function pg_temp.bt(n int, nick text, score int, floors int) returns jsonb language plpgsql as $$declare r uuid; begin
 select round_id into r from public.bt2_weekly_start(pg_temp.id(n),7,clock_timestamp()+interval '30 minutes');
 return public.bt2_weekly_submit(r,pg_temp.id(n),nick,score,floors); end$$;
select pg_temp.ok('1번 지난 기록이 기기마다 한 줄', (select string_agg(nickname||score,',') from public.bt2_weekly_board(current_date)), '꽁치22000,상자둘8000');
select pg_temp.ok('1번 내 최고', (select score::text from public.bt2_weekly_personal(pg_temp.id(1),current_date)), '22000');
select pg_temp.ok('1번 낮은 점수는 거절', pg_temp.bt(1,'꽁치',21000,100)->>'reason', 'personal');
select pg_temp.ok('1번 더 높으면 등록', pg_temp.bt(2,'상자둘',22500,120)::text, '{"rank": 1, "saved": true}');
select pg_temp.ok('1번 새 순서', (select string_agg(nickname||score,',') from public.bt2_weekly_board(current_date)), '상자둘22500,꽁치22000');
select pg_temp.ok('1번 지난 주 기록은 그대로', (select string_agg(score::text,',' order by week_start,player_id) from block_tower_2_private.weekly_scores where week_start<'2026-12-28'), '22000,4350,9000,8000');
do $$declare r uuid; begin -- 일요일 밤에 시작해 월요일에 끝낸 판도 받는다
 select round_id into r from public.bt2_weekly_start(pg_temp.id(3),7,clock_timestamp()+interval '30 minutes');
 update block_tower_2_private.rounds set week_start=week_start-7 where round_id=r;
 perform pg_temp.ok('1번 주를 넘긴 판', public.bt2_weekly_submit(r,pg_temp.id(3),'밤샘탑',100,1)->>'rank', '3'); end$$;
select pg_temp.bt(n,'친구'||n,1000+n,5) from generate_series(10,40) n;
select pg_temp.ok('1번 20위까지', (select count(*)::text from public.bt2_weekly_board(current_date)), '20');
select pg_temp.ok('1번 21위는 전처럼 등록 안 함', pg_temp.bt(50,'늦은친구',500,2)->>'reason', 'rank');

-- ── 4번 5공항
insert into arcade_sta.campaign_v8_scores(week,device,nickname,score,clear) values
 ('2026-W50',pg_temp.id(1),'관제왕',9000,50),('2026-W51',pg_temp.id(1),'관제왕',7000,40),('2026-W51',pg_temp.id(2),'새관제',8000,45);
create function pg_temp.sta(n int, nick text, score int) returns jsonb language plpgsql as $$declare t uuid; begin
 insert into arcade_sta.campaign_v8_tokens(week,device,checked) values(pg_temp.week(),pg_temp.id(n),clock_timestamp()) returning token into t;
 return public.sta_campaign_save_v8(t,pg_temp.id(n),pg_temp.week(),nick,score,30); end$$;
select pg_temp.ok('4번 모든 주를 합친 순위', (select string_agg(rank||nickname||score,',') from public.sta_campaign_board_v8('2026-W53')), '1관제왕9000,2새관제8000');
select pg_temp.ok('4번 낮은 점수는 기존 유지', pg_temp.sta(1,'관제왕',8500)->>'saved', 'false');
select pg_temp.ok('4번 내 줄은 최고 기록의 줄', pg_temp.sta(1,'관제왕',8500)->>'entry_id', (select entry_id::text from public.sta_campaign_board_v8('x') where nickname='관제왕'));
select pg_temp.ok('4번 낮은 점수는 새 줄을 안 만듦', (select count(*)::text from arcade_sta.campaign_v8_scores), '3');
select pg_temp.ok('4번 더 높으면 등록', pg_temp.sta(2,'새관제',9500)->>'saved', 'true');
select pg_temp.ok('4번 같은 주에 또 올리기', pg_temp.sta(2,'새관제',9600)->>'saved', 'true');
select pg_temp.ok('4번 새 순서', (select string_agg(nickname||score,',') from public.sta_campaign_board_v8('x')), '새관제9600,관제왕9000');
select pg_temp.ok('4번 지난 기록 그대로', (select string_agg(score::text,',' order by week,device) from arcade_sta.campaign_v8_scores where week<pg_temp.week()), '9000,7000,8000');

-- ── 4번 단판
insert into public.sta_solo_scores_v1(week,airport,device,nickname,score,clear) values ('2026-W51',1,pg_temp.id(1),'단판왕',3000,20),('2026-W52',1,pg_temp.id(1),'단판왕',2500,18),('2026-W52',2,pg_temp.id(1),'단판왕',9999,30);
create function pg_temp.solo(n int, score int, clear int) returns jsonb language plpgsql as $$declare t uuid; begin
 delete from public.sta_solo_tickets_v1 where device=pg_temp.id(n);
 insert into public.sta_solo_tickets_v1(device,airport,week,opened_at) values(pg_temp.id(n),1::smallint,pg_temp.week(),clock_timestamp()-interval '10 minutes') returning token into t;
 return public.sta_solo_save_v1(pg_temp.id(n),1::smallint,pg_temp.week(),t,'단판'||n,score,clear,5400); end$$;
select pg_temp.ok('단판 모든 주에서 한 줄', public.sta_solo_board_v1('x',1::smallint)::text, '[{"clear": 20, "score": 3000, "nickname": "단판왕"}]');
select pg_temp.ok('단판 낮은 점수', pg_temp.solo(1,2900,25)::text, '{"saved": false, "score": 3000}');
select pg_temp.ok('단판 같은 점수, 더 많은 대수', pg_temp.solo(1,3000,21)::text, '{"saved": true, "score": 3000}');
select pg_temp.ok('단판 첫 기록', pg_temp.solo(2,3100,20)::text, '{"saved": true, "score": 3100}');
select pg_temp.ok('단판 새 순서', (select string_agg(e->>'score',',') from jsonb_array_elements(public.sta_solo_board_v1('x',1::smallint)) e), '3100,3000');

-- ── 5번 소프트콘
insert into softcone_public_rank.records(period,starts_on,device,nickname,height,price,shape_score) values
 ('month','2026-12-01',pg_temp.id(1),'이유',577,6250,96),('week','2026-12-07',pg_temp.id(1),'이유',577,6250,96),('week','2026-12-14',pg_temp.id(1),'이유',400,4000,60),
 ('month','2026-12-01',pg_temp.id(2),'담천',504,5350,62),('week','2026-12-07',pg_temp.id(2),'담천',504,5350,62);
create function pg_temp.cone(n int, price int, at date, attempt int) returns text language sql as $$
 select public.softcone_public_save(at,date_trunc('month',at)::date,pg_temp.id(n),pg_temp.id(attempt),'콘'||n,500,price,70)::text$$;
select pg_temp.ok('5번 새해에도 지난 기록', (select string_agg(nickname||price,',') from public.softcone_public_board('month','2027-01-01')), '이유6250,담천5350');
select pg_temp.ok('5번 로비도 같은 순위', (select string_agg(nickname||price,',') from public.softcone_public_board('week','2027-01-04')), '이유6250,담천5350');
select pg_temp.ok('5번 누적보다 낮으면 기존 유지', pg_temp.cone(1,6000,'2027-01-04',901), 'false');
select pg_temp.ok('5번 다시 보내도 같은 답', pg_temp.cone(1,9000,'2027-01-04',901), 'false');
select pg_temp.ok('5번 누적을 넘으면 등록', pg_temp.cone(2,7000,'2027-01-04',902), 'true');
select pg_temp.ok('5번 첫 등록', pg_temp.cone(3,1000,'2027-01-04',903), 'true');
select pg_temp.ok('5번 새 순서', (select string_agg(nickname||price,',') from public.softcone_public_board('week','2027-01-04')), '콘27000,이유6250,콘31000');
select pg_temp.cone(n,2000,'2027-01-04',1000+n) from generate_series(10,40) n;
select pg_temp.ok('5번 게임 안은 5위, 로비는 20위까지', (select count(*) from public.softcone_public_board('month','2027-01-01'))||','||(select count(*) from public.softcone_public_board('week','2027-01-01')), '5,20');
select pg_temp.ok('5번 지난 기록 그대로', (select string_agg(price::text,',' order by period,starts_on,device) from softcone_public_rank.records where starts_on<'2027-01-01'), '6250,5350,6250,5350,4000');

-- ── 2번과 1탄: 새 누적 순위
create function pg_temp.classic(n int, game text, nick text, score int) returns jsonb language sql as $$
 select public.arcade_classic_save(game,public.arcade_classic_start(game,pg_temp.id(n),7),pg_temp.id(n),nick,score)$$;
select pg_temp.ok('2번 빈 순위', public.arcade_classic_board('pop')::text, '{"mine": null, "entries": []}');
select pg_temp.ok('2번 첫 등록', pg_temp.classic(1,'pop','딸기',5000)::text, '{"mine": {"rank": 1, "score": 5000, "nickname": "딸기"}, "saved": true}');
select pg_temp.ok('2번 낮은 점수', pg_temp.classic(1,'pop','딸기',4000)::text, '{"mine": {"rank": 1, "score": 5000, "nickname": "딸기"}, "saved": false}');
select pg_temp.ok('2번 같은 기기의 다른 친구는 따로 남는다', pg_temp.classic(1,'pop','포도',6000)->'mine'->>'rank', '1');
select pg_temp.ok('2번 순위', (select string_agg((e->>'nickname')||(e->>'score'),',') from jsonb_array_elements(public.arcade_classic_board('pop')->'entries') e), '포도6000,딸기5000');
select pg_temp.ok('게임마다 따로', public.arcade_classic_board('tower')->>'entries', '[]');
select pg_temp.ok('남의 시작표는 거절', public.arcade_classic_save('pop',public.arcade_classic_start('pop',pg_temp.id(1),7),pg_temp.id(2),'몰래',9999)::text, null);
select pg_temp.ok('다른 게임 시작표는 거절', public.arcade_classic_save('tower',public.arcade_classic_start('pop',pg_temp.id(1),7),pg_temp.id(1),'몰래',9999)::text, null);
do $$declare t uuid:=public.arcade_classic_start('pop',pg_temp.id(5),7); begin
 update arcade_classic_private.rounds set issued_at=issued_at-interval '121 minutes' where token=t;
 perform pg_temp.ok('두 시간 지난 시작표', public.arcade_classic_round('pop',t,pg_temp.id(5))::text, null);
 update arcade_classic_private.rounds set issued_at=issued_at-interval '2 days' where token=t; perform public.arcade_classic_start('pop',pg_temp.id(6),7);
 perform pg_temp.ok('오래된 시작표만 치움', (select count(*)::text from arcade_classic_private.rounds where token=t)||','||(select count(*)::text from arcade_classic_private.scores), '0,2'); end$$;
select pg_temp.classic(n,'pop','팡팡'||n,1000+n) from generate_series(100,130) n;
select pg_temp.ok('2번 20위까지', jsonb_array_length(public.arcade_classic_board('pop')->'entries')::text, '20');
select pg_temp.ok('2번 20위 밖도 내 순위를 안다', public.arcade_classic_board('pop',pg_temp.id(100))->'mine'->>'rank', '33');
do $$declare t uuid; begin for i in 1..91 loop t:=public.arcade_classic_start('pop',pg_temp.id(777),7); end loop; perform pg_temp.ok('한 시간 90판까지', t::text, null); end$$;

-- ── 권한: 표와 서버 함수는 학생 화면에서 직접 못 쓴다
select pg_temp.ok(r||' '||p.proname, has_function_privilege(r,p.oid,'execute')::text, 'false') from pg_proc p, unnest(array['anon','authenticated']) r
 where p.pronamespace='public'::regnamespace and p.proname ~ '^(bt2_|sta_campaign|sta_solo|softcone_public|arcade_classic)';
select pg_temp.ok('서버 권한 '||p.proname, has_function_privilege('service_role',p.oid,'execute')::text, 'true') from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'arcade_classic%';
select pg_temp.ok(r||' 새 스키마', has_schema_privilege(r,'arcade_classic_private','usage')::text, 'false') from unnest(array['anon','authenticated']) r;
