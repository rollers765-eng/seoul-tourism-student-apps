-- 낮춘 하한 시험. seogwang-rally-courses.sql 바로 뒤에 이어 돌린다.
truncate seogwang_rally_private.laps, seogwang_rally_private.scores, seogwang_rally_private.tickets, seogwang_rally_private.players;
select pg_temp.ok('등교 45.09초', pg_temp.play(51,'school-v1',45091)->>'best', '45091');
select pg_temp.ok('거절되던 42.81초로 갱신', pg_temp.play(51,'school-v1',42810)->>'best', '42810');
select pg_temp.ok('랩타임도 갱신', (pg_temp.lap(51,'school-v1',45091)->>'best')||' '||(pg_temp.lap(51,'school-v1',42810)->>'best'), '45091 42810');
select pg_temp.ok('골목 랩 28.9초', pg_temp.lap(51,'alley-v1',28900)->>'ok', 'true');
select pg_temp.ok('골목 완주 59.9초', pg_temp.play(51,'alley-v1',59900)->>'ok', 'true');
select pg_temp.ok(l.course||' 하한보다 빠름', pg_temp.play(52,l.course,l.floor_ms-1)->>'reason', 'invalid_round') from seogwang_rally_private.limits() l;
select pg_temp.ok(l.course||' 랩 하한까지', pg_temp.lap(53,l.course,l.floor_ms)->>'ok', 'true') from seogwang_rally_private.lap_limits() l;
