-- Register only the uploaded dream-checkpoint chart; preserve existing records.
insert into ez2g_records.charts(chart,song,mode,note_count,max_bonus) values
('dream-checkpoint','dream-checkpoint','easy',406,320),
('dream-checkpoint','dream-checkpoint','normal',654,320),
('dream-checkpoint-bass-pedal','dream-checkpoint','easy',432,320),
('dream-checkpoint-bass-pedal','dream-checkpoint','normal',697,320)
on conflict(chart,mode) do nothing;
