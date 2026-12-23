"use strict";
// Song time is always in seconds. Beat zero affects only the grid and draft.
const Beat = (() => {
  // V2 public lanes 0..4 are keys, 5 is the disc, 6 is the optional pedal.
  function mapCharts(charts, fn) {
    return Object.fromEntries(
      ["easy", "normal"].map((mode) => {
        if (!Array.isArray(charts?.[mode]) || charts[mode].length > 5000)
          throw Error("두 난이도의 채보를 확인하세요.");
        return [mode, charts[mode].map(fn)];
      }),
    );
  }
  function unpack(data) {
    if (data?.version === 1)
      return {
        ...data,
        charts: {
          easy: data.charts?.easy,
          normal: data.charts?.normal ?? data.charts?.hard,
        },
      };
    if (data?.version !== 2) throw Error("지원하지 않는 곡 팩입니다.");
    const charts = mapCharts(data.charts, (n) => {
      if (
        !Number.isInteger(n?.lane) ||
        n.lane < 0 ||
        n.lane > (data.pedal === true ? 6 : 5) ||
        ("hold" in n &&
          (!Number.isFinite(n.hold) || n.hold < 0.2 || n.lane >= 5))
      )
        throw Error("레인 또는 롱 길이를 확인하세요.");
      return {
        time: n.t,
        lane: n.lane === 6 ? 6 : (n.lane + 1) % 6,
        type: n.lane === 5 ? "scratch" : n.hold ? "hold" : "tap",
        ...(n.hold ? { duration: n.hold } : {}),
      };
    });
    return { ...data, version: 1, charts };
  }
  function pack(data) {
    return {
      ...data,
      version: 2,
      charts: mapCharts(data.charts, (n) => ({
        t: n.time,
        lane: n.lane === 6 ? 6 : (n.lane + 5) % 6,
        ...(n.duration ? { hold: n.duration } : {}),
      })),
    };
  }
  function validate(pack, duration) {
    const fail = (message) => {
      throw Error(message);
    };
    if (
      pack?.version !== 1 ||
      typeof pack.title !== "string" ||
      !pack.title.trim() ||
      pack.title.length > 60 ||
      !/^[a-z0-9-]{1,50}$/.test(String(pack.id || "")) ||
      typeof pack.id !== "string"
    )
      fail("곡명 또는 곡 ID를 확인하세요.");
    if (
      !Number.isFinite(duration) ||
      duration < 1 ||
      duration > 420 ||
      !Number.isFinite(pack.bpm) ||
      pack.bpm < 40 ||
      pack.bpm > 300 ||
      !Number.isFinite(pack.offset) ||
      pack.offset < 0 ||
      pack.offset >= duration
    )
      fail("길이 1~420초, BPM 40~300, 첫 박은 곡 안의 초 단위로 입력하세요.");
    if (pack.lyrics !== undefined) {
      if (
        !Array.isArray(pack.lyrics) ||
        pack.lyrics.length > 2000 ||
        pack.lyrics.some(
          (line, i) =>
            !Number.isFinite(line?.t) ||
            line.t < 0 ||
            line.t >= duration ||
            (i > 0 && line.t <= pack.lyrics[i - 1].t) ||
            typeof line.text !== "string" ||
            line.text.length > 180 ||
            (line.section !== undefined && typeof line.section !== "string"),
        )
      )
        fail("가사의 시각 순서와 내용을 확인하세요.");
    }
    for (const mode of (pack.fourLevels ? ["easy","normal","hard","expert"] : ["easy","normal"])) {
      const notes = pack.charts?.[mode],
        label = ({easy:"쉬움",normal:"보통",hard:"어려움",expert:"매우 어려움"})[mode];
      if (!Array.isArray(notes) || !notes.length || notes.length > 5000)
        fail(label + " 채보에 1~5000개 노트가 필요해요.");
      const last = Array(7).fill(-1);
      let prev = -1;
      notes.forEach((n, i) => {
        const msg = label + " " + (i + 1) + "번째 노트 · ";
        if (
          !n ||
          !Number.isFinite(n.time) ||
          n.time < 0 ||
          n.time < prev ||
          !Number.isInteger(n.lane) ||
          n.lane < 0 ||
          n.lane > (pack.pedal === true ? 6 : 5) ||
          !(n.lane === 6 ? ["tap"] : n.lane ? ["tap", "hold"] : ["scratch"]).includes(n.type)
        )
          fail(msg + "시각 순서, 레인, 종류를 확인하세요.");
        const len = n.duration ?? 0;
        if (
          !Number.isFinite(len) ||
          (n.type === "hold" ? len < 0.2 : len !== 0) ||
          n.time + len > duration
        )
          fail(msg + "길이 또는 음원 범위 오류");
        if (n.time < last[n.lane] + 0.08 - 1e-7)
          fail(msg + "같은 레인에서 겹치거나 너무 가까워요.");
        last[n.lane] = n.time + len;
        prev = n.time;
      });
    }
    return pack;
  }
  function media(pack) {
    for (const [key, prefix, max] of [
      ["audio", /^data:audio\/(mpeg|mp3|wav|x-wav|ogg|mp4);base64,/, 28000000],
      ["cover", /^data:image\/(png|jpeg|webp);base64,/, 4200000],
    ]) {
      const s = pack?.[key];
      if (
        typeof s !== "string" ||
        s.length > max ||
        !prefix.test(s) ||
        !/^[a-zA-Z0-9+/]+=*$/.test(s.slice(s.indexOf(",") + 1))
      )
        throw Error("내장 음원 또는 커버 형식 오류");
    }
  }
  const judgments = [
    ["PERFECT", 0.045, 100],
    ["VERY_GOOD", 0.065, 85],
    ["GOOD", 0.090, 70],
    ["COOL", 0.115, 55],
    ["BAD", 0.135, 40],
    ["MISS", Infinity, 0],
  ];
  const tolerance = 0.000001;
  const hitWindow = judgments[judgments.length - 2][1] + tolerance;
  const scoreByGrade = Object.fromEntries(judgments.map(([grade,, score]) => [grade, score]));
  function create(chart, feedback = () => {}, comboInterval = Infinity) {
    const notes = chart.map((n) => ({ ...n, state: "new" }));
    const counts = Object.fromEntries(judgments.map(([grade]) => [grade, 0]));
    const down = new Set();
    let gauge = 40,
      bonus = 0, spinBonus = 0;
    function award(n, t, events) {
      const elapsed = Math.min(n.duration - n.gap, Math.max(0, t - n.time - n.gap));
      const ticks = Math.floor(elapsed / .25 + tolerance);
      const earned = Math.max(0, ticks - n.ticks);
      bonus += earned * 10;
      gauge = Math.min(100, gauge + earned);
      n.ticks += earned;
      const beats = Math.floor(elapsed / comboInterval + tolerance);
      while (n.comboTicks < beats) {
        n.comboTicks++;
        n.lastComboAt=n.time+n.gap+n.comboTicks*comboInterval;
        events.push({at:n.lastComboAt});
      }
    }
    let combo = 0,
      peak = 0, rankCombo = 0, rankPeak = 0,
      points = 0,
      first = 0;
    function finish(n, grade, cleanTail = false) {
      n.state = "done";
      counts[grade]++;
      gauge = Math.max(0, Math.min(100, gauge + (grade === "MISS" ? -6 : 3)));
      points += scoreByGrade[grade];
      combo = grade === "MISS" ? 0 : combo + 1;
      peak = Math.max(peak, combo);
      rankCombo = grade === "MISS" ? 0 : rankCombo + 1;
      rankPeak = Math.max(rankPeak, rankCombo);
      feedback(grade, n, cleanTail);
    }
    function tick(t) {
      const events = [];
      for (let i = first; i < notes.length && notes[i].time <= t; i++) {
        const n = notes[i];
        if (n.state === "new" && t > n.time + hitWindow)
          events.push({at:n.time+hitWindow, n, grade:"MISS"});
        if (n.state === "held") {
          if(n.releaseAt!=null){
            if(t>=n.time+n.duration)events.push({at:n.time+n.duration,n,grade:n.grade});
          } else if (down.has(n.lane)) {
            award(n,t,events);
            if (t >= n.time+n.duration) events.push({at:n.time+n.duration,n,grade:n.grade,cleanTail:!n.interrupted});
          } else if(t>n.grace)events.push({at:n.grace,n,grade:"MISS"});
          else if(t>=n.time+n.duration)events.push({at:n.time+n.duration,n,grade:n.grade});
        }
      }
      // A delayed frame can span another lane's miss between two hold ticks.
      if (events.length > 1) events.sort((a,b)=>a.at-b.at);
      for (const event of events) {
        if (event.n) finish(event.n,event.grade,event.cleanTail);
        else peak = Math.max(peak, ++combo);
      }
      while (notes[first]?.state === "done") first++;
    }
    function press(lane, t) {
      tick(t);
      if (lane && down.has(lane)) return;
      if (lane) down.add(lane);
      let hit = null,
        delta = Infinity;
      for (
        let i = first;
        i < notes.length && notes[i].time <= t + hitWindow;
        i++
      ) {
        const n = notes[i],
          d = Math.abs(n.time - t);
        if (n.lane !== lane) continue;
        if (n.state === "held") {
          if (n.pausedAt != null) {
            n.gap += Math.max(0,t-n.pausedAt);
            n.pausedAt=null;
          }
          tick(t);
          return;
        }
        if (n.state === "new" && d <= hitWindow && d < delta) {
          hit = n;
          delta = d;
        }
      }
      if (!hit) return;
      const [grade] = judgments.find(([, window]) => delta <= window + tolerance);
      if (hit.type === "hold")
        Object.assign(hit, { state: "held", grade, grace: -1, ticks: 0, comboTicks: 0, gap:Number.isFinite(comboInterval) ? Math.max(0,t-hit.time) : 0 });
      else finish(hit, grade);
    }
    function release(lane, t) {
      tick(t);
      down.delete(lane);
      const n = notes.find((n) => n.lane === lane && n.state === "held");
      if(!n)return;
      if(t>=n.time+n.duration-.09){n.releaseAt=t;}
      else if(t<n.resumeAt){n.grace=n.resumeAt+.35;n.pausedAt=n.resumeAt;} // 다시 세는 동안 뗀 것은 놓친 것이 아니다
      else {n.grace=t+.17;n.pausedAt=t;n.interrupted=true;}
    }
    function pause(t) {
      tick(t);
      down.clear();
      for (const n of notes) if (n.state === "held") {n.grace=t+.35; n.pausedAt ??= t; n.resumeAt=t; n.interrupted=true;}
    }
    function awardSpin(t){
      tick(t);bonus+=100;spinBonus+=100;peak=Math.max(peak,++combo);gauge=Math.min(100,gauge+1);
    }
    return {
      notes,
      awardSpin,
      tick,
      press,
      release,
      pause,
      down,
      get first() {
        return first;
      },
      stats: () => ({
        counts,
        combo,
        peak,
        score: points + bonus,
        gauge,
        bonus, spinBonus, rankPeak,
        rank:
          points / notes.length >= 95
            ? "S"
            : points / notes.length >= 85
              ? "A"
              : points / notes.length >= 70
                ? "B"
                : "C",
        accuracy: points / notes.length,
      }),
    };
  }
  function stroke(p, x, y, t) {
    const moved = Math.hypot(x - p.x, y - p.y) >= 14 && t - p.last >= 0.065;
    if (moved) Object.assign(p, { x, y, last: t });
    return moved;
  }
  return {
    create,
    pack,
    unpack,
    validate,
    media,
    stroke,
    time: (raw, ms) => raw - ms / 1000,
  };
})();
if (typeof module !== "undefined") module.exports = Beat;
