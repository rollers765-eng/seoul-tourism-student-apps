const pedalTimes = Object.assign({}, pedalAccentTimes, ...[...duoEditions,...gNewTracks].map(s => ({[s.id]:s.pedalAccents})));
const bassPedalSongs = new Map(songs.filter(s => !s.pending && pedalTimes[s.id]).map(base => {
  const source = base.id === "this-is-the-way" ? pedalSong : base;
  const charts = Object.fromEntries(Object.entries(pedalTimes[base.id]).map(([mode,times]) => [
    mode, source.charts[mode].filter(n => n.lane !== 6)
      .concat(times.map(time => ({time,lane:6,type:"tap"}))).sort((a,b)=>a.time-b.time),
  ]));
  return [base.id,{...base, baseId:base.id,id:base.id+"-bass-pedal",pedal:true,charts}];
}));
