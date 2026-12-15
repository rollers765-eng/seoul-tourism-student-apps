-- Register only the two new authored recordings. Existing charts and records are untouched.
insert into ez2g_records.charts(chart,song,mode,note_count,max_bonus) values
('first-smile','first-smile','easy',175,300),
('first-smile','first-smile','normal',285,300),
('first-smile-bass-pedal','first-smile','easy',204,300),
('first-smile-bass-pedal','first-smile','normal',341,300),
('no-dam-no-smoke','no-dam-no-smoke','easy',97,320),
('no-dam-no-smoke','no-dam-no-smoke','normal',162,320),
('no-dam-no-smoke-bass-pedal','no-dam-no-smoke','easy',114,320),
('no-dam-no-smoke-bass-pedal','no-dam-no-smoke','normal',198,320)
on conflict (chart,mode) do update set note_count=excluded.note_count,max_bonus=excluded.max_bonus
where ez2g_records.charts.song=excluded.song;
