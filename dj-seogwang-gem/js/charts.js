/* DJ서광비트Gem — js/charts.js
 * 곡 카탈로그 · 데모 채보 결정적 생성 · Suno 채보 JSON 스키마 검증
 * 전역: window.GEM_CHARTS
 */
(function () {
  'use strict';

  var SCHEMA_VERSION = 'dj-seogwang-gem.chart.v1';
  var LANE_COUNT = { '4B': 4, '5B': 5, '6B': 6 };
  var MODES = ['4B', '5B', '6B'];
  var DIFFS = ['NORMAL', 'HARD', 'MAXIMUM'];

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function r3(x) { return Math.round(x * 10000) / 10000; }

  /* ---------------------------------------------------------------
   * 데모곡 3곡 정의 (WebAudio 합성 + 결정적 채보)
   * ------------------------------------------------------------- */
  var DEMO_DEFS = [
    {
      id: 'gem-signal', title: 'GEM SIGNAL', artist: '서광오락실', bpm: 128, durationSec: 72,
      hue: '#b36bff', hue2: '#38e8ff', style: 'GEM SIGNAL · 신스웨이브 아르페지오',
      music: {
        root: 61, // C#4
        chords: [[0, 3, 7, 12], [8, 12, 15, 20], [5, 8, 12, 17], [7, 10, 14, 19]],
        arpPat: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 2, 1, 3],
        kickA: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        kickB: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 1],
        snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
        bassPat: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1],
        padOn: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
      },
      chartDefs: [
        { mode: '4B', difficulty: 'NORMAL', level: 3, seed: 1011, density: 0.82, sides: 1, holdProb: 0.16, chordProb: 0.08 },
        { mode: '4B', difficulty: 'HARD', level: 6, seed: 1012, density: 0.95, sides: 2, holdProb: 0.24, chordProb: 0.2 },
        { mode: '5B', difficulty: 'NORMAL', level: 4, seed: 1013, density: 0.85, sides: 1, holdProb: 0.18, chordProb: 0.1 }
      ]
    },
    {
      id: 'prism-rush', title: 'PRISM RUSH', artist: '서광오락실', bpm: 150, durationSec: 78,
      hue: '#47c7ff', hue2: '#ff4fd8', style: 'PRISM RUSH · 드라이브 신스',
      music: {
        root: 66, // F#4
        chords: [[0, 3, 7, 12], [5, 8, 12, 17], [8, 12, 15, 20], [10, 14, 17, 22]],
        arpPat: [0, 2, 1, 3, 2, 0, 1, 3, 2, 1, 0, 2, 3, 1, 0, 2],
        kickA: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        kickB: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
        snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        bassPat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1],
        padOn: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
      },
      chartDefs: [
        { mode: '5B', difficulty: 'NORMAL', level: 4, seed: 2011, density: 0.88, sides: 1, holdProb: 0.18, chordProb: 0.1 },
        { mode: '5B', difficulty: 'HARD', level: 8, seed: 2012, density: 0.97, sides: 3, holdProb: 0.24, chordProb: 0.22 },
        { mode: '6B', difficulty: 'NORMAL', level: 5, seed: 2013, density: 0.86, sides: 1, holdProb: 0.2, chordProb: 0.12 }
      ]
    },
    {
      id: 'neon-cathedral', title: 'NEON CATHEDRAL', artist: '서광오락실', bpm: 168, durationSec: 84,
      hue: '#ff4f7b', hue2: '#ffd166', style: 'NEON CATHEDRAL · 고속 아르페지오',
      music: {
        root: 57, // A3
        chords: [[0, 3, 7, 12], [7, 10, 14, 19], [8, 12, 15, 20], [10, 14, 17, 22]],
        arpPat: [0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 1, 3, 2, 1, 0, 3],
        kickA: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        kickB: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 1],
        snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
        hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
        bassPat: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 1],
        padOn: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
      },
      chartDefs: [
        { mode: '6B', difficulty: 'NORMAL', level: 5, seed: 3011, density: 0.86, sides: 1, holdProb: 0.2, chordProb: 0.12 },
        { mode: '6B', difficulty: 'HARD', level: 9, seed: 3012, density: 0.96, sides: 3, holdProb: 0.26, chordProb: 0.24 },
        { mode: '6B', difficulty: 'MAXIMUM', level: 12, seed: 3013, density: 1.0, sides: 5, holdProb: 0.32, chordProb: 0.34 }
      ]
    }
  ];

  /* ---------------------------------------------------------------
   * 데모 채보 생성기
   * ------------------------------------------------------------- */
  function lanesOfMode(mode) { return LANE_COUNT[mode] || 4; }

  function motifLane(kind, i, n) {
    switch (kind) {
      case 0: return i % n; // staircase up
      case 1: return (n - 1) - (i % n); // staircase down
      case 2: return (i % 2 === 0) ? 1 % n : 2 % n; // trill
      case 3: return [0, n - 1, 0, n - 1, 1, n - 2, 1, n - 2][i % 8] % n; // zigzag wide
      case 4: return [0, 1, 2, 1, 0, n - 2, n - 1, n - 2][i % 8] % n; // valley
      case 5: return [Math.floor(n / 2) - 1 + (i % 2), Math.floor(n / 2) + (i % 2)][i % 2] % n; // center jack
      case 6: return [0, 2, 1, 3, 2, 4, 3, 5][i % 8] % n; // running
      default: return [n - 1, 0, n - 2, 0, 1, 0, n - 1, n - 2][i % 8] % n;
    }
  }

  /* Demo chords can overlap an already-held lane. Reserve both fingers for
   * SIDE, then preserve regular holds before adding taps in their original
   * order. Inclusive 35 ms transition guard keeps fast touch changes feasible.
   * This is chart construction only: no change to hit windows or scoring. */
  function keepTwoFingerDemo(notes) {
    var kept = [], intervals = [];
    function reserve(note) {
      var start = note.t - 0.035, end = note.t + (note.hold || 0) + 0.035;
      var width = note.side ? 2 : 1;
      var events = [[start, width], [end, -width]];
      for (var i = 0; i < intervals.length; i++) {
        var it = intervals[i];
        if (it.end < start || it.start > end) continue;
        events.push([Math.max(start, it.start), it.width], [Math.min(end, it.end), -it.width]);
      }
      events.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
      var active = 0;
      for (var j = 0; j < events.length; j++) {
        active += events[j][1];
        if (active > 2) return;
      }
      intervals.push({ start: start, end: end, width: width });
      kept.push(note);
    }
    notes.filter(function (n) { return !!n.side; }).forEach(reserve);
    notes.filter(function (n) { return !n.side && !!n.hold; }).forEach(reserve);
    notes.filter(function (n) { return !n.side && !n.hold; }).forEach(reserve);
    return kept.sort(function (a, b) { return a.t - b.t; });
  }

  function buildChart(def, song) {
    var mode = def.mode, n = lanesOfMode(mode);
    var rnd = mulberry32(def.seed);
    var stepDur = 60 / song.bpm / 4;
    var barDur = stepDur * 16;
    var totalBars = Math.floor((song.durationSec - 2.2) / barDur);
    var startBar = Math.max(1, Math.ceil(1.5 / barDur));
    var endBar = totalBars;
    var notes = [];

    /* 사이드 트랙 배치 (겹침 없는 바 선택: 최소 2바 간격) */
    var sideByBar = {};
    var sideCount = def.sides;
    var minSideBar = startBar + 3;
    var maxSideBar = endBar - 3;
    if (sideCount > 0 && maxSideBar > minSideBar) {
      var span = maxSideBar - minSideBar;
      for (var k = 0; k < sideCount; k++) {
        var bar = Math.round(minSideBar + ((k + 0.5) / sideCount) * span);
        while (sideByBar[bar] || sideByBar[bar + 1]) bar++;
        if (bar > maxSideBar) bar = maxSideBar;
        sideByBar[bar] = { side: (k % 2 === 0) ? 'L' : 'R', holdSteps: 8 };
      }
    }

    var heldLaneUntil = {}; // lane -> time; general notes must not collide with hold
    for (var lane = 0; lane < n; lane++) heldLaneUntil[lane] = -1;

    for (var b = startBar; b < endBar; b++) {
      var barStart = b * barDur;
      var prog = (b - startBar) / Math.max(1, endBar - startBar);
      var energy = 1;
      if (prog < 0.1) energy = 0.62; else if (prog > 0.9) energy = 0.66;
      else if (prog > 0.42 && prog < 0.78) energy = 1.14;

      var isSideBar = !!sideByBar[b];
      var sideHalfLanes = [];
      if (isSideBar) {
        var sSide = sideByBar[b].side;
        var half = Math.floor(n / 2);
        if (sSide === 'L') { for (var i = 0; i < half; i++) sideHalfLanes.push(i); }
        else { for (var j = n - half; j < n; j++) sideHalfLanes.push(j); }
        notes.push({ t: r3(barStart), side: sSide, hold: r3(sideByBar[b].holdSteps * stepDur) });
      }

      /* 모티프 선택 */
      var motifKind = Math.floor(rnd() * 8);
      var motifSeq = 0;
      var holdLane = -1, holdStartStep = -1, holdSteps = 0;

      if (!isSideBar && rnd() < def.holdProb && energy >= 0.9) {
        holdLane = Math.floor(rnd() * n);
        holdStartStep = (rnd() < 0.5) ? 0 : 8;
        holdSteps = 4; // 1 beat
        notes.push({ t: r3(barStart + holdStartStep * stepDur), lane: holdLane, hold: r3(holdSteps * stepDur) });
        heldLaneUntil[holdLane] = Math.max(heldLaneUntil[holdLane], barStart + (holdStartStep + holdSteps + 0.6) * stepDur);
      }

      var useSixteenths = (def.difficulty === 'MAXIMUM') ||
        (def.difficulty === 'HARD' && (b % 2 === 1 || energy > 1)) ||
        (def.difficulty === 'NORMAL' && rnd() < 0.14 * energy);

      for (var s = 0; s < 16; s++) {
        var t = barStart + s * stepDur;
        /* 사이드 반쪽 레인은 사이드 지속(8스텝) 동안 일반 노트 금지 */
        if (isSideBar && s <= 9) continue;

        var emit = false;
        if (useSixteenths) {
          if (def.difficulty === 'MAXIMUM') emit = (s % 4 === 3 && rnd() < 0.3) ? false : (rnd() < 0.94 * def.density);
          else emit = (s % 2 === 0) ? (rnd() < 0.95) : (rnd() < 0.5 * energy);
        } else {
          if (s % 2 === 0) emit = rnd() < def.density * (energy < 1 ? 0.86 : 1);
          else if (s % 4 === 3) emit = rnd() < 0.16 * energy;
        }
        if (!emit) continue;
        if (energy < 0.8 && s % 4 === 2 && rnd() < 0.55) continue;

        var laneIdx = motifLane(motifKind, motifSeq, n);
        motifSeq++;
        if (isSideBar && sideHalfLanes.indexOf(laneIdx) !== -1) {
          var tries = 0;
          while (sideHalfLanes.indexOf(laneIdx) !== -1 && tries < 6) {
            laneIdx = motifLane((motifKind + 2 + tries) % 8, motifSeq + tries, n);
            tries++;
          }
          if (sideHalfLanes.indexOf(laneIdx) !== -1) continue;
        }
        if (t < heldLaneUntil[laneIdx]) continue;
        if (holdLane === laneIdx && s >= holdStartStep && s <= holdStartStep + holdSteps) continue;

        /* 동시 타(코드) */
        var chord = rnd() < def.chordProb && s % 2 === 0 && def.difficulty !== 'NORMAL';
        notes.push({ t: r3(t), lane: laneIdx });
        if (chord) {
          var l2 = (laneIdx + 2 + Math.floor(rnd() * 2)) % n;
          if (l2 !== laneIdx && (t >= heldLaneUntil[l2]) && !(isSideBar && sideHalfLanes.indexOf(l2) !== -1) &&
              !(holdLane === l2 && s >= holdStartStep && s <= holdStartStep + holdSteps)) {
            notes.push({ t: r3(t), lane: l2 });
          }
        }
      }
    }

    /* 마지막 강조 화음: 그 시각에 이미 있는 노트와 합쳐 최대 2노트, 한 손에 1노트까지만.
     * (예전에는 기존 노트 + 양끝 2노트 = 3노트 동시타가 되어 두 엄지로 PERFECT가 불가능했음) */
    var finalStep = endBar * 16 - 4;
    var finalT = r3(finalStep * stepDur);
    var halfN = Math.floor(n / 2);
    var handOf = function (l) { return l < halfN ? 'L' : l >= n - halfN ? 'R' : 'C'; };
    var atFinal = notes.filter(function (x) { return !x.side && x.t === finalT; });
    var finalLanes = n > 3 ? [0, n - 1] : [0];
    finalLanes.forEach(function (fl) {
      if (atFinal.length >= 2) return;
      if (atFinal.some(function (x) { return x.lane === fl || handOf(x.lane) === handOf(fl); })) return;
      var add = { t: finalT, lane: fl };
      notes.push(add); atFinal.push(add);
    });

    /* 정리: 정렬 + 동일 레인 근접 중복 제거 + 사이드/일반 겹침 제거 */
    notes.sort(function (a, b2) { return a.t - b2.t || (a.side ? 1 : 0) - (b2.side ? 1 : 0); });
    var sides = notes.filter(function (x) { return !!x.side; });
    var regular = notes.filter(function (x) { return !x.side; });
    var half = Math.floor(n / 2);
    regular = regular.filter(function (x) {
      for (var q = 0; q < sides.length; q++) {
        var sn = sides[q];
        var inSideHalf = sn.side === 'L' ? x.lane < half : x.lane >= n - half;
        if (inSideHalf && x.t >= sn.t - 0.06 && x.t <= sn.t + sn.hold + 0.1) return false;
      }
      return true;
    });
    var lastByLane = {};
    var clean = [];
    regular.forEach(function (x) {
      var lt = lastByLane[x.lane];
      if (lt !== undefined && (x.t - lt) < 0.085) return;
      lastByLane[x.lane] = x.t;
      clean.push(x);
    });
    var all = clean.concat(sides).sort(function (a, b2) { return a.t - b2.t; });
    /* 동시각 같은 레인 중복 제거 */
    var seen = {};
    all = all.filter(function (x) {
      var key = x.t.toFixed(4) + '|' + (x.side ? 'S' + x.side : 'L' + x.lane);
      if (seen[key]) return false; seen[key] = true; return true;
    });
    return { mode: mode, difficulty: def.difficulty, level: def.level, notes: keepTwoFingerDemo(all) };
  }

  var DEMO_SONGS = DEMO_DEFS.map(function (d) {
    var song = {
      id: d.id, title: d.title, artist: d.artist, bpm: d.bpm, durationSec: d.durationSec,
      hue: d.hue, hue2: d.hue2, style: d.style, custom: false, audioBuffer: null,
      music: d.music, charts: []
    };
    song.charts = d.chartDefs.map(function (def) { return buildChart(def, song); });
    return song;
  });

  /* ---------------------------------------------------------------
   * Suno 채보 JSON 검증/정규화
   * ------------------------------------------------------------- */
  function validateSunoChart(json) {
    var errors = [];
    var out = { ok: false, errors: errors, song: null, charts: [] };
    if (!json || typeof json !== 'object') { errors.push('JSON 객체가 아닙니다.'); return out; }
    if (json.schema !== SCHEMA_VERSION) {
      errors.push('schema가 "' + SCHEMA_VERSION + '" 여야 합니다.');
    }
    var s = json.song;
    if (!s || typeof s !== 'object') { errors.push('song 객체가 없습니다.'); return out; }
    var bpm = Number(s.bpm);
    if (!(bpm >= 40 && bpm <= 300)) errors.push('song.bpm은 40~300 사이 숫자여야 합니다.');
    if (typeof s.title !== 'string' || !s.title.trim()) errors.push('song.title이 비어 있습니다.');
    var dur = Number(s.durationSec);
    if (!(dur > 0)) errors.push('song.durationSec은 0보다 커야 합니다.');
    if (!Array.isArray(json.charts) || json.charts.length === 0) { errors.push('charts 배열이 비어 있습니다.'); return out; }
    var normCharts = [];
    json.charts.forEach(function (c, ci) {
      var tag = 'charts[' + ci + ']';
      if (!c || typeof c !== 'object') { errors.push(tag + '가 객체가 아닙니다.'); return; }
      var n = LANE_COUNT[c.mode];
      if (!n) { errors.push(tag + '.mode는 4B/5B/6B 중 하나여야 합니다.'); return; }
      if (DIFFS.indexOf(c.difficulty) === -1) { errors.push(tag + '.difficulty는 NORMAL/HARD/MAXIMUM 중 하나여야 합니다.'); return; }
      var level = Number(c.level);
      if (!(level >= 1 && level <= 20)) { errors.push(tag + '.level은 1~20이어야 합니다.'); return; }
      if (!Array.isArray(c.notes)) { errors.push(tag + '.notes 배열이 없습니다.'); return; }
      var notes = [], bad = 0;
      c.notes.forEach(function (nt, ni) {
        if (!nt || typeof nt !== 'object') { bad++; return; }
        var t = (typeof nt.t === 'number') ? nt.t : (typeof nt.beat === 'number' ? nt.beat * 60 / bpm : NaN);
        if (!isFinite(t) || t < 0) { bad++; return; }
        if (nt.side) {
          if (nt.side !== 'L' && nt.side !== 'R') { bad++; return; }
          var h = Number(nt.hold);
          if (!(h > 0)) { bad++; return; }
          notes.push({ t: r4(t), side: nt.side, hold: r4(h) });
        } else {
          var lane = Number(nt.lane);
          if (!(lane >= 0 && lane < n) || Math.floor(lane) !== lane) { bad++; return; }
          var hold = nt.hold === undefined ? 0 : Number(nt.hold);
          if (isNaN(hold) || hold < 0) { bad++; return; }
          var o = { t: r4(t), lane: lane };
          if (hold > 0) o.hold = r4(hold);
          notes.push(o);
        }
      });
      if (bad > 0) errors.push(tag + '.notes에 잘못된 노트 ' + bad + '개가 있습니다.');
      if (notes.length === 0) { errors.push(tag + '.notes가 비어 있습니다.'); return; }
      notes.sort(function (a, b2) { return a.t - b2.t; });
      normCharts.push({ mode: c.mode, difficulty: c.difficulty, level: level, notes: notes });
    });
    function r4(x) { return Math.round(x * 10000) / 10000; }
    out.song = {
      id: (typeof s.id === 'string' && s.id) ? s.id : ('suno-' + Date.now()),
      title: String(s.title || 'SUNO TRACK').slice(0, 60),
      artist: String(s.artist || 'Suno AI').slice(0, 60),
      bpm: bpm, durationSec: dur,
      audio: typeof s.audio === 'string' ? s.audio : '',
      offsetMs: Number(s.offsetMs) || 0,
      hue: (typeof s.hue === 'string' && s.hue) ? s.hue : '#b36bff'
    };
    out.charts = normCharts;
    out.ok = errors.length === 0 && normCharts.length > 0;
    return out;
  }

  // Packaged album track: chart is validated once; MP3 is decoded only on play.
  if (window.GEM_FIRST_GREETING_B) {
    var album = validateSunoChart(window.GEM_FIRST_GREETING_B);
    if (album.ok) DEMO_SONGS.push(Object.assign(album.song, {
      hue2: '#ffde81', style: '청춘의 8비트 · 먼저 인사해 B', custom: true,
      audioBuffer: null, music: null, charts: album.charts
    }));
  }

  // The second album track uses externally calibrated three-beat bar positions.
  if (window.GEM_FIRST_TRAIN_A) {
    var train = validateSunoChart(window.GEM_FIRST_TRAIN_A);
    if (train.ok) DEMO_SONGS.push(Object.assign(train.song, {
      hue2: '#ff7ac4', style: '청춘의 8비트 · 브레이크왈츠 3/4', custom: true,
      audioBuffer: null, music: null, charts: train.charts
    }));
  }

  // Fixed charts use the original B recording and its measured 4/4 beat map.
  if (window.GEM_ONE_KIND_WORD_B) {
    var kindWord = validateSunoChart(window.GEM_ONE_KIND_WORD_B);
    if (kindWord.ok) DEMO_SONGS.push(Object.assign(kindWord.song, {
      hue2: '#79e4ff', style: '청춘의 8비트 · 뒷말 대신 한마디 B', custom: true,
      audioBuffer: null, music: null, charts: kindWord.charts
    }));
  }

  // Original A recording, aligned to measured 173 BPM four-beat phrasing.
  if (window.GEM_SMOKEFREE_A) {
    var smokeFree = validateSunoChart(window.GEM_SMOKEFREE_A);
    if (smokeFree.ok) DEMO_SONGS.push(Object.assign(smokeFree.song, {
      hue2: '#f6d56b', style: '청춘의 8비트 · 연기 없이 더 멋져 A', custom: true,
      audioBuffer: null, music: null, charts: smokeFree.charts
    }));
  }

  // The café track uses calibrated absolute times and a measured tempo ramp.
  if (window.GEM_TODAY_CUP_SMILE) {
    var cupSmile = validateSunoChart(window.GEM_TODAY_CUP_SMILE);
    if (cupSmile.ok) DEMO_SONGS.push(Object.assign(cupSmile.song, {
      hue2: '#a6fff0', style: '청춘의 8비트 · 오늘의 한 잔, 오늘의 미소', custom: true,
      audioBuffer: null, music: null, charts: cupSmile.charts
    }));
  }

  // Sixth original: measured tempo-elastic absolute-time charts.
  if (window.GEM_FIRST_TRAVEL) {
    var travel = validateSunoChart(window.GEM_FIRST_TRAVEL);
    if (travel.ok) DEMO_SONGS.push(Object.assign(travel.song, {
      hue2: '#ffd46d', style: '청춘의 8비트 · 여행의 첫인사', custom: true,
      audioBuffer: null, music: null, charts: travel.charts
    }));
  }

  function getSong(id) {
    for (var i = 0; i < DEMO_SONGS.length; i++) if (DEMO_SONGS[i].id === id) return DEMO_SONGS[i];
    return null;
  }
  function getCharts(song) { return (song && song.charts) ? song.charts : []; }
  function getChart(song, mode, diff) {
    var cs = getCharts(song);
    for (var i = 0; i < cs.length; i++) if (cs[i].mode === mode && cs[i].difficulty === diff) return cs[i];
    return null;
  }

  window.GEM_CHARTS = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    SONGS: DEMO_SONGS,
    MODES: MODES, DIFFS: DIFFS, LANE_COUNT: LANE_COUNT,
    getSong: getSong, getCharts: getCharts, getChart: getChart,
    validateSunoChart: validateSunoChart,
    buildChart: buildChart,
    mulberry32: mulberry32
  };
})();
