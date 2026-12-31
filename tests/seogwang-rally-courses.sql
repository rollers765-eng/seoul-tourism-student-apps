-- 4·5·6코스 순위 시험. seogwang-rally-places.sql 바로 뒤에 이어 돌린다.
truncate seogwang_rally_private.laps, seogwang_rally_private.scores, seogwang_rally_private.tickets, seogwang_rally_private.players;
select pg_temp.ok('일곱 코스의 하한', (select string_agg(course||floor_ms, ' ' order by course) from seogwang_rally_private.limits()), 'alley-v160000 grand-v1103000 jeju-v1126000 meadow-v171000 school-v145000 skyport-v1107000 store-v180000');
select pg_temp.ok('일곱 코스의 랩 하한', (select string_agg(course||floor_ms, ' ' order by course) from seogwang_rally_private.lap_limits()), 'alley-v129000 grand-v1103000 jeju-v1126000 meadow-v134000 school-v145000 skyport-v151000 store-v138000');
select pg_temp.ok(c||' 출발', public.seogwang_rally_start(pg_temp.tk(40),c)->>'ok', 'true') from unnest(array['skyport-v1','store-v1','jeju-v1']) c;
select pg_temp.ok(c||' 하한까지', pg_temp.play(41,c,lo)->>'ok', 'true') from (values ('skyport-v1',107000),('store-v1',80000),('jeju-v1',126000)) v(c,lo);
select pg_temp.ok(c||' 하한보다 빠름', pg_temp.play(42,c,lo-1)->>'reason', 'invalid_round') from (values ('skyport-v1',107000),('store-v1',80000),('jeju-v1',126000)) v(c,lo);
select pg_temp.ok(c||' 랩 하한까지', pg_temp.lap(41,c,lo)->>'ok', 'true') from (values ('skyport-v1',51000),('store-v1',38000),('jeju-v1',126000)) v(c,lo);
select pg_temp.ok(c||' 랩 하한보다 빠름', pg_temp.lap(42,c,lo-1)->>'reason', 'invalid_round') from (values ('skyport-v1',51000),('store-v1',38000),('jeju-v1',126000)) v(c,lo);
select pg_temp.ok('제주 둘째', pg_temp.play(43,'jeju-v1',187470)->>'place', '2');
select pg_temp.ok('제주 순위는 따로', (select string_agg(r->>'nickname', ',') from jsonb_array_elements(public.seogwang_rally_board('jeju-v1')) r), '학생41,학생43');
select pg_temp.ok('다른 코스는 비어 있음', public.seogwang_rally_board('school-v1')::text, '[]');
select pg_temp.ok('베스트랩에 새 코스', public.seogwang_rally_laps()->'store-v1'->0->>'ms', '38000');
select pg_temp.ok('종합 순위에 새 코스', (public.seogwang_rally_places(null)->'skyport-v1')::text, '{"mine": null, "times": [51000], "others": 1}');
select pg_temp.ok('없는 코스', public.seogwang_rally_start(pg_temp.tk(40),'moon-v1')->>'ok', 'false');
