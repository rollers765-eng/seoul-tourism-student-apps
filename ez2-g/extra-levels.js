"use strict";
const levelNames = {easy:"쉬움", normal:"보통", hard:"어려움", expert:"매우 어려움"};
const extraLevels = new Map();

function arrangePractice(song) {
  // For tempo-changing recordings do not synthesize straight midpoint taps.
  if (song.releaseAudio && song.advanced) {
    const charts = {...song.charts};
    for (const mode of ["hard","expert"]) {
      const base = song.advanced[mode];
      charts[mode] = song.pedal
        ? base.concat(song.advancedPedals[mode].map(time => ({time,lane:6,type:"tap"})))
          .sort((a,b)=>a.time-b.time || a.lane-b.lane)
        : base;
    }
    return {...song,fourLevels:true,charts};
  }
  const {normal} = song.charts;
  // Only add playable taps. Keep the authored holds, scratch gestures and bass accents.
  function room(chart, time, lane, gap, onsetGap) {
    let occupied = 0;
    for (const n of chart) {
      const end = n.time + (n.duration || 0);
      if (n.lane === lane && time > n.time-gap && time < end+gap) return false;
      if (time >= n.time-.001 && time <= end+.001) occupied++;
      if (Math.abs(time-n.time) < onsetGap) return false;
    }
    return occupied < 2;
  }
  const sorted = chart => chart.sort((a,b)=>a.time-b.time || a.lane-b.lane);
  function addFills(source, spacing) {
    const chart = source.slice();
    const grid = song.beatMarkers;
    let last = -Infinity;
    for (let i=1;i<grid.length-1;i++) {
      const start=grid[i][0], end=grid[i+1][0];
      if (start-last < spacing || end-start < .34 || end-start > .85) continue;
      // Re-strike the preceding authored key halfway to the next measured beat.
      const anchor = source.find(n=>n.type==="tap" && n.lane!==6 && Math.abs(n.time-start)<.045);
      const time = +(0.5*(start+end)).toFixed(4);
      if (!anchor || !room(chart,time,anchor.lane,.16,.095) ||
          chart.some(n=>n.time>anchor.time+.001 && n.time<time-.001)) continue;
      chart.push({time,lane:anchor.lane,type:"tap"});
      last=start;
    }
    return sorted(chart);
  }
  const hard=addFills(normal,3.6), expert=addFills(hard,1.7);
  return {...song,fourLevels:true,charts:{...song.charts,hard,expert}};
}
for (const base of songs.filter(s=>s.sunoVocal && !s.pending)) {
  for (const chart of [base,bassPedalSongs.get(base.id)].filter(Boolean))
    extraLevels.set(chart,arrangePractice(chart));
}
