/* DJ서광비트Gem — js/charts.js
 * 곡 카탈로그 · Suno 채보 JSON 스키마 검증
 * 전역: window.GEM_CHARTS
 */
(function () {
  'use strict';

  var SCHEMA_VERSION = 'dj-seogwang-gem.chart.v1';
  var LANE_COUNT = { '4B': 4, '5B': 5, '6B': 6 };
  var MODES = ['4B', '5B', '6B'];
  var DIFFS = ['NORMAL', 'HARD', 'MAXIMUM'];

  /* 앨범곡 채보 판 번호. 채보를 새로 만들면 올린다(기록을 옛 채보와 따로 저장하는 데 씀). 2: 2026-12-25 노래의 드럼·목소리를 따라 새로 만든 채보. 3: 같은 날 교차검토로 다듬은 일곱 곡(「연기 없이 더 멋져」는 2판 그대로) */
  var CHART_REV = 4; // 2026-12-26: 후렴의 반복 동작·악센트와 SIDE 보강; 이전 기록 보존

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

  /* 수록곡 목록. 앨범곡은 songs/*.js가 채보를 싣고 아래에서 검증해 넣는다.
   * (합성 데모곡 3곡은 2026-12-24 선생님 말씀으로 뺐다. 기기에 저장된 그 곡 기록은 지우지 않는다.) */
  var SONGS = [];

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
          if (nt.d === 0 || nt.d === 1 || nt.d === 2 || nt.d === 3) o.d = nt.d; /* 쳤을 때 울릴 드럼: 0 쿵, 1 짝, 2 치, 3 쨍 */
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
    if (album.ok) SONGS.push(Object.assign(album.song, {
      hue2: '#ffde81', style: '청춘의 8비트 · 먼저 인사해 B', custom: true,
      audioBuffer: null, music: null, chartRev: CHART_REV, charts: album.charts
    }));
  }

  // The second album track uses externally calibrated three-beat bar positions.
  if (window.GEM_FIRST_TRAIN_A) {
    var train = validateSunoChart(window.GEM_FIRST_TRAIN_A);
    if (train.ok) SONGS.push(Object.assign(train.song, {
      hue2: '#ff7ac4', style: '청춘의 8비트 · 브레이크왈츠 3/4', custom: true,
      audioBuffer: null, music: null, chartRev: CHART_REV, charts: train.charts
    }));
  }

  // Fixed charts use the original B recording and its measured 4/4 beat map.
  if (window.GEM_ONE_KIND_WORD_B) {
    var kindWord = validateSunoChart(window.GEM_ONE_KIND_WORD_B);
    if (kindWord.ok) SONGS.push(Object.assign(kindWord.song, {
      hue2: '#79e4ff', style: '청춘의 8비트 · 뒷말 대신 한마디 B', custom: true,
      audioBuffer: null, music: null, chartRev: CHART_REV, charts: kindWord.charts
    }));
  }

  // Original A recording, aligned to measured 173 BPM four-beat phrasing.
  if (window.GEM_SMOKEFREE_A) {
    var smokeFree = validateSunoChart(window.GEM_SMOKEFREE_A);
    if (smokeFree.ok) SONGS.push(Object.assign(smokeFree.song, {
      hue2: '#f6d56b', style: '청춘의 8비트 · 연기 없이 더 멋져 A', custom: true,
      audioBuffer: null, music: null, chartRev: CHART_REV, charts: smokeFree.charts
    }));
  }

  // The café track uses calibrated absolute times and a measured tempo ramp.
  if (window.GEM_TODAY_CUP_SMILE) {
    var cupSmile = validateSunoChart(window.GEM_TODAY_CUP_SMILE);
    if (cupSmile.ok) SONGS.push(Object.assign(cupSmile.song, {
      hue2: '#a6fff0', style: '청춘의 8비트 · 오늘의 한 잔, 오늘의 미소', custom: true,
      audioBuffer: null, music: null, chartRev: CHART_REV, charts: cupSmile.charts
    }));
  }

  // Sixth original: measured tempo-elastic absolute-time charts.
  if (window.GEM_FIRST_TRAVEL) {
    var travel = validateSunoChart(window.GEM_FIRST_TRAVEL);
    if (travel.ok) SONGS.push(Object.assign(travel.song, {
      hue2: '#ffd46d', style: '청춘의 8비트 · 여행의 첫인사', custom: true,
      audioBuffer: null, music: null, chartRev: CHART_REV, charts: travel.charts
    }));
  }

  // Department representatives flow café -> tourism -> culinary, followed by title.
  if (window.GEM_CHEF_RAP) {
    var chef = validateSunoChart(window.GEM_CHEF_RAP);
    if (chef.ok) SONGS.push(Object.assign(chef.song, {
      cover: '../dj-seogwang-gem/art/chef-rap.webp', previewStart: 42, hue2: '#ffd166',
      style: '청춘의 8비트 · 외식조리과 대표곡', custom: true,
      audioBuffer: null, music: null, chartRev: CHART_REV, charts: chef.charts
    }));
  }

  // Title track closes the album; retain its ID and existing record key.
  if (window.GEM_DREAM_CHECKPOINT) {
    var dream = validateSunoChart(window.GEM_DREAM_CHECKPOINT);
    if (dream.ok) SONGS.push(Object.assign(dream.song, {
      cover: '../dj-seogwang-gem/art/dream-checkpoint.webp', previewStart: 56, hue2: '#ffd166',
      style: '청춘의 8비트 · TITLE TRACK', custom: true,
      audioBuffer: null, music: null, chartRev: CHART_REV, charts: dream.charts
    }));
  }

  function getSong(id) {
    for (var i = 0; i < SONGS.length; i++) if (SONGS[i].id === id) return SONGS[i];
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
    SONGS: SONGS,
    MODES: MODES, DIFFS: DIFFS, LANE_COUNT: LANE_COUNT,
    getSong: getSong, getCharts: getCharts, getChart: getChart,
    validateSunoChart: validateSunoChart,
    mulberry32: mulberry32
  };
})();
