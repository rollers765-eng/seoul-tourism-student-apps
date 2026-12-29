// PGTEST='-h 폴더 -p 포트 -U postgres' 로 실행하면 빈 임시 PostgreSQL에서 SQL 시험까지 돌린다. 운영 서버 주소를 넣지 않는다.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),M='supabase/migrations/';
const change=M+'20261230000100_arcade_alltime_rank.sql',classic=M+'20261230000200_arcade_classic_rank.sql';
test('누적으로 바꾸는 SQL은 함수만 바꾸고 표와 기록을 건드리지 않는다',()=>{
 const sql=read(change).replace(/--.*$/gm,'');
 assert.doesNotMatch(sql,/\b(drop|truncate|delete|alter|create table)\b/i);
 assert.deepEqual([...sql.matchAll(/create or replace function (\S+?)\(/g)].map(m=>m[1]).sort(),['block_trio_private.submit_at','public.block_trio_board','public.block_trio_tops','public.bt2_weekly_board','public.bt2_weekly_personal','public.bt2_weekly_submit','public.softcone_public_board','public.softcone_public_save','public.sta_campaign_board_v8','public.sta_campaign_save_v8','public.sta_solo_board_v1','public.sta_solo_save_v1']);
 assert.doesNotMatch(sql,/turbulence|seogwang_rally/);
 for(const f of sql.split('create or replace function ').slice(1))assert.match(f,/set search_path to ''/,f.slice(0,40));
});
test('새 순위 SQL은 새 표만 만들고 점수를 지우지 않는다',()=>{
 const sql=read(classic).replace(/--.*$/gm,'');
 assert.doesNotMatch(sql,/\b(drop|truncate)\b|create or replace|delete from arcade_classic_private\.scores/i);
 for(const f of sql.split('create function ').slice(1))assert.match(f,/set search_path = ''/);
});
test('학생 화면에 주간 순위 문구가 남지 않았다',()=>{
 for(const f of ['arcade/index.html','block-tower/index.html','block-tower-2/index.html','block-tower-2/weekly-rank.js','block-trio/index.html','block-trio/js/app.js','block-trio/js/rank.js','soft-cone/layout.html','soft-cone/ui.mjs','supabase/functions/block-tower-2-weekly-rank/index.ts']){
  assert.doesNotMatch(read(f),/이번 ?주(?!행)|주간|월요일 0시|이달|월간|WEEKLY/,f);
 }
 assert.doesNotMatch(read('sta/index.html'),/이번 주|주간/);
});
const skip=process.env.PGTEST?false:'PGTEST가 없어 건너뜀';
function database(files){
 const base=process.env.PGTEST.split(' '),name='t'+process.pid+'_'+Math.random().toString(36).slice(2,8);
 const psql=(db,args,input)=>execFileSync('psql',[...base,'-d',db,'-X','-q','-v','ON_ERROR_STOP=1',...args],{input,encoding:'utf8',stdio:['pipe','pipe','pipe']});
 psql('postgres',['-c','create database '+name]);
 try{
  for(const r of ['anon','authenticated','service_role'])psql(name,['-c',`do $$begin create role ${r}; exception when duplicate_object or unique_violation then null; end$$`]);
  psql(name,['-c','create schema extensions; create extension pgcrypto with schema extensions']);
  const sql=files.map(f=>typeof f==='string'?read(f):f.sql).join('\n;\n');
  const out=execFileSync('sh',['-c','psql "$@" 2>&1','sh',...base,'-d',name,'-X','-q','-v','ON_ERROR_STOP=1'],{input:sql,encoding:'utf8'});
  return out.match(/NOTICE:  ok /g)?.length??0;
 }catch(e){throw new Error((e.stdout||'')+(e.stderr||'')+e.message);}
 finally{psql('postgres',['-c','drop database if exists '+name]);}
}
// 4번 5공항 표는 저장소에 만들기 SQL이 없어 운영 표와 같은 모양을 여기서 만든다.
const sta={sql:`create schema arcade_sta;
create table arcade_sta.campaign_v8_scores(week text not null check(week ~ '^[0-9]{4}-W[0-9]{2}$'),device uuid not null,entry_id uuid not null default gen_random_uuid(),nickname text not null check(char_length(nickname) between 2 and 10),score integer not null check(score between 1 and 250000),clear integer not null check(clear between 1 and 500),achieved timestamptz not null default clock_timestamp(),primary key(week,device));
create table arcade_sta.campaign_v8_tokens(token uuid primary key default gen_random_uuid(),week text not null,device uuid not null,started timestamptz not null default clock_timestamp(),checked timestamptz,result jsonb);
create function public.sta_campaign_board_v8(p_week text) returns table(rank integer,entry_id uuid,nickname text,score integer,clear integer) language sql stable as $$select 1,gen_random_uuid(),'',1,1$$;
create function public.sta_campaign_save_v8(p_token uuid,p_device uuid,p_week text,p_nickname text,p_score integer,p_clear integer) returns jsonb language sql as $$select null::jsonb$$;
revoke all on function public.sta_campaign_board_v8(text),public.sta_campaign_save_v8(uuid,uuid,text,text,integer,integer) from public,anon,authenticated;`};
const before=[M+'20261211134901_block_tower_2_weekly_rank.sql',M+'20261216233400_bt2_restore_weekly_round_keep_scores.sql',M+'20261224070000_bt2_weekly_claim.sql',M+'20261206000100_softcone_public.sql',M+'20261224130000_softcone_drawings.sql',M+'20261217230000_sta_solo_v1.sql',M+'20261227090000_block_trio_rank.sql',sta];
test('임시 데이터베이스에서 누적 순위 시험',{skip},()=>{const n=database([...before,change,classic,'tests/arcade-alltime-rank.sql']);assert.ok(n>=75,String(n));});
test('16번은 누적으로 바뀐 뒤에도 원래 시험을 통과한다',{skip},()=>{const n=database([...before,change,'tests/block-trio-rank.sql']);assert.ok(n>=55,String(n));});
