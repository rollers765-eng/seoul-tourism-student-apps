\set ON_ERROR_STOP 1
create or replace function pg_temp.ok(label text, got anyelement, want anyelement) returns void language plpgsql as $$begin if got is distinct from want then raise exception 'FAIL % got % want %',label,got,want; end if; raise notice 'ok %',label; end$$;
create or replace function pg_temp.tk(n int) returns text language sql as $$select encode(extensions.digest(n::text,'sha256'),'hex')$$;
create or replace function pg_temp.str(player int, course text, gate int) returns text language plpgsql as $$
declare p uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); s int[]:='{}'; x jsonb; begin
 x:=public.str_rank_v3_write('start',p,r,course,'맑음','C','카페경영과',null,null);
 update arcade_str.v3_runs set started=started-600000 where run=r;
 for i in 1..12 loop s:=s||(gate*i); x:=public.str_rank_v3_write('gate',p,r,course,'맑음','C','카페경영과',s,null); if x ? 'code' then return x->>'code'; end if; end loop;
 x:=public.str_rank_v3_write('submit',p,r,course,'맑음','C','카페경영과',s,'시험차'); return coalesce(x->>'saved',x->>'code'); end$$;
select pg_temp.ok('str 가짜 10.4초', pg_temp.str(1,'yard-v8c',2600), :'fake_str');
select pg_temp.ok('str 봇 최고 18.28', pg_temp.str(2,'yard-v8c',4570), 'true');
select pg_temp.ok('str 언덕 22.05', pg_temp.str(3,'hill-v8c',5513), 'true');
select pg_temp.ok('str 연결로 23.7', pg_temp.str(4,'pass-v8c',5925), 'true');
select pg_temp.ok('blast 500만', (public.blast2_submit_owned(pg_temp.tk(1),'가나다','일반',4999999,0,0)->>'ok'), :'fake');
select pg_temp.ok('blast 0줄 5만', (public.blast2_submit_owned(pg_temp.tk(2),'가나라','일반',50000,0,0)->>'ok'), :'fake');
select pg_temp.ok('blast 실제 최고', (public.blast2_submit_owned(pg_temp.tk(3),'가나마','일반',206710,19,322)->>'ok'), 'true');
select pg_temp.ok('blast 실제 2위', (public.blast2_submit_owned(pg_temp.tk(4),'가나바','일반',41380,23,43)->>'ok'), 'true');
select pg_temp.ok('blast 줄 없음 640', (public.blast2_submit_owned(pg_temp.tk(5),'가나사','일반',640,0,0)->>'ok'), 'true');
select pg_temp.ok('claw 12', (public.claw3d_submit_round(pg_temp.tk(6),gen_random_uuid(),'집게왕',12,5,3)->>'ok'), :'fake');
select pg_temp.ok('claw 5', (public.claw3d_submit_round(pg_temp.tk(7),gen_random_uuid(),'집게둘',5,5,10)->>'ok'), 'true');
update claw3d_public.rounds set created_at=now()-interval '20 seconds';
insert into claw3d_public.rounds(round_id,player_id,caught,attempts,kinds,created_at) select gen_random_uuid(),player_id,1,5,1,now()-interval '1 minute' from claw3d_public.rounds, generate_series(1,15) where caught=5;
select pg_temp.ok('claw 17번째', (public.claw3d_submit_round(pg_temp.tk(7),gen_random_uuid(),'집게둘',1,5,1)->>'ok'), 'true');
update claw3d_public.rounds set created_at=now()-interval '20 seconds' where created_at>now()-interval '20 seconds';
select pg_temp.ok('claw 18번째', (public.claw3d_submit_round(pg_temp.tk(7),gen_random_uuid(),'집게둘',1,5,1)->>'reason'), :'fast');
create or replace function pg_temp.sky(n int, remain float8, score int) returns text language plpgsql as $$declare t uuid; x jsonb; begin
 x:=public.skyrun_start_round(pg_temp.tk(n)); t:=(x->>'ticket')::uuid; update skyrun_private.tickets set started_at=started_at-interval '70 seconds' where ticket=t;
 x:=public.skyrun_submit_round(pg_temp.tk(n),t,'윙'||n||'가','CCCCCCCCCCCCC',remain,true,score,13,13,13); return x->>'ok'; end$$;
select pg_temp.ok('sky 8초', pg_temp.sky(20,52,13*250+20*78+52*20), :'fake');
select pg_temp.ok('sky 21초', pg_temp.sky(21,39,13*250+20*78+39*20), 'true');
create or replace function pg_temp.ev(n int) returns text language sql as $$select left(pg_temp.tk(n),16)$$;
select pg_temp.ok('bun 1일 10억', (public.bungeoppang_log_day(pg_temp.tk(30),pg_temp.ev(1),pg_temp.ev(2),'tenDay','붕어',1,0,1000000000,0,0,true)->>'ok'), :'fake');
select pg_temp.ok('bun 초인 하루', (public.bungeoppang_log_day(pg_temp.tk(31),pg_temp.ev(3),pg_temp.ev(4),'tenDay','붕어',1,210000,210000,60,60,true)->>'ok'), 'true');
select pg_temp.ok('bun 초인 10일', (public.bungeoppang_log_day(pg_temp.tk(32),pg_temp.ev(5),pg_temp.ev(6),'tenDay','붕어',10,210000,1460000,600,60,true)->>'ok'), 'true');
select pg_temp.ok('bun 무한 고수 60분', (public.bungeoppang_log_day(pg_temp.tk(33),pg_temp.ev(7),pg_temp.ev(8),'endless','붕어',60,140000,8400000,5000,300,true)->>'ok'), 'true');
select pg_temp.ok('bun 등록 10억', (public.bungeoppang_submit_score(pg_temp.tk(34),'tenDay','붕어',1000000000,10,0,0)->>'ok'), :'fake');
select pg_temp.ok('bun 등록 146만', (public.bungeoppang_submit_score(pg_temp.tk(35),'tenDay','붕어',1460000,10,600,60)->>'ok'), 'true');
select pg_temp.ok('옛 blast 함수 권한', has_function_privilege('anon','public.blast2_submit(text,text,integer,integer,integer)','execute'), :'oldfn'::boolean);
select pg_temp.ok('새 함수 권한', has_function_privilege('anon','public.blast2_submit_owned(text,text,text,integer,integer,integer)','execute'), true);
