/* Suno album track "오늘의 한 잔, 오늘의 미소".
 * The recorded audio was measured at 112.35 BPM (quarter-note pulse); all notes
 * are expressed as quarter-beat positions and validated into seconds at load.
 */
(function () {
  'use strict';

  var BPM = 112.35;
  var DURATION_SEC = 135.552;
  var SECONDS_PER_BEAT = 60 / BPM;
  var TOTAL_BARS = Math.floor((DURATION_SEC - 2.2) / (SECONDS_PER_BEAT * 4));
  var MODE_LANES = { '4B': 4, '5B': 5, '6B': 6 };
  var MODE_LEVELS = {
    '4B': { NORMAL: 4, HARD: 7, MAXIMUM: 10 },
    '5B': { NORMAL: 5, HARD: 8, MAXIMUM: 11 },
    '6B': { NORMAL: 6, HARD: 9, MAXIMUM: 12 }
  };
  var LANE_MOTIFS = {
    '4B': [0, 1, 3, 2, 1, 2, 0, 3],
    '5B': [0, 2, 4, 1, 3, 2, 1, 4, 3, 0],
    '6B': [0, 2, 4, 1, 3, 5, 2, 4, 1, 3, 0, 5]
  };

  function sectionFor(bar) {
    if (bar < 4 || bar >= 58) return 'quiet';
    if ((bar >= 18 && bar <= 29) || (bar >= 41 && bar <= 55)) return 'chorus';
    if (bar >= 30 && bar <= 40) return 'drive';
    if (bar >= 13 && bar <= 17) return 'lift';
    return 'verse';
  }

  function rhythmFor(difficulty, section, bar) {
    var rhythm;
    if (difficulty === 'NORMAL') {
      if (section === 'quiet') rhythm = [0, 2];
      else if (section === 'chorus') rhythm = [0, 1, 2, 3, 3.5];
      else if (section === 'lift') rhythm = [0, 0.5, 1, 2, 3, 3.5];
      else if (section === 'drive') rhythm = [0, 1, 1.5, 2, 3];
      else rhythm = [0, 1, 2, 3];
    } else if (difficulty === 'HARD') {
      if (section === 'quiet') rhythm = [0, 1, 2, 3];
      else if (section === 'verse') rhythm = [0, 0.5, 1, 2, 2.5, 3, 3.5];
      else rhythm = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];
    } else {
      if (section === 'quiet') rhythm = [0, 0.5, 1, 2, 3, 3.5];
      else if (section === 'verse') rhythm = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];
      else rhythm = [0, 0.5, 0.75, 1, 1.5, 2, 2.5, 2.75, 3, 3.5, 3.75];
    }
    // Leave a small phrase-ending breath every eighth bar.
    if (bar % 8 === 7) rhythm = rhythm.filter(function (beat) { return beat <= 2.5; });
    return rhythm;
  }

  function makeChart(mode, difficulty) {
    var laneCount = MODE_LANES[mode];
    var motif = LANE_MOTIFS[mode];
    var notes = [];
    for (var bar = 1; bar < TOTAL_BARS; bar++) {
      var section = sectionFor(bar);
      var rhythm = rhythmFor(difficulty, section, bar);
      var heldLaneUntil = {};
      rhythm.forEach(function (beatInBar, index) {
        var beat = bar * 4 + beatInBar;
        var lane = motif[(bar * 2 + index * 3) % motif.length] % laneCount;
        if (heldLaneUntil[lane] !== undefined && beat <= heldLaneUntil[lane]) return;
        var note = { beat: beat, lane: lane };
        // A short hold on phrase pickups adds articulation without blocking a run.
        if (difficulty !== 'NORMAL' && section !== 'quiet' && bar % 8 === 3 && beatInBar === 0) {
          note.hold = SECONDS_PER_BEAT * 0.5;
          heldLaneUntil[lane] = beat + 0.5;
        }
        notes.push(note);

        // Selected chorus downbeats become readable two-key accents on HARD+.
        if (difficulty !== 'NORMAL' && section === 'chorus' && bar % 4 === 2 && beatInBar === 0) {
          var chordLane = (lane + Math.ceil(laneCount / 2)) % laneCount;
          if (heldLaneUntil[chordLane] === undefined || beat >= heldLaneUntil[chordLane]) {
            notes.push({ beat: beat, lane: chordLane });
          }
        }
      });
    }
    notes.sort(function (a, b) { return a.beat - b.beat || a.lane - b.lane; });
    return { mode: mode, difficulty: difficulty, level: MODE_LEVELS[mode][difficulty], notes: notes };
  }

  var charts = [];
  ['4B', '5B', '6B'].forEach(function (mode) {
    ['NORMAL', 'HARD', 'MAXIMUM'].forEach(function (difficulty) {
      charts.push(makeChart(mode, difficulty));
    });
  });

  window.GEM_TODAY_CUP_SMILE = {
    schema: 'dj-seogwang-gem.chart.v1',
    song: {
      id: 'today-cup-smile',
      title: '오늘의 한 잔, 오늘의 미소',
      artist: '청춘의 8비트 · 서광오락실',
      bpm: BPM,
      durationSec: DURATION_SEC,
      audio: 'songs/today-cup-smile.mp3',
      offsetMs: 25,
      hue: '#66dcc2'
    },
    charts: charts
  };
})();
