"use strict";
// Song time is always in seconds. Beat zero affects only the grid and draft.
const Beat = (() => {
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
    for (const mode of ["easy", "hard"]) {
      const notes = pack.charts?.[mode],
        label = mode === "easy" ? "쉬움" : "도전";
      if (!Array.isArray(notes) || !notes.length || notes.length > 5000)
        fail(label + " 채보에 1~5000개 노트가 필요해요.");
      const last = Array(6).fill(-1);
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
          n.lane > 5 ||
          !(n.lane ? ["tap", "hold"] : ["scratch"]).includes(n.type)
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
  function create(chart, feedback = () => {}) {
    const notes = chart.map((n) => ({ ...n, state: "new" }));
    const counts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };
    const down = new Set();
    let combo = 0,
      peak = 0,
      points = 0,
      first = 0;
    function finish(n, grade) {
      n.state = "done";
      counts[grade]++;
      points += { PERFECT: 100, GREAT: 75, GOOD: 40, MISS: 0 }[grade];
      combo = grade === "MISS" ? 0 : combo + 1;
      peak = Math.max(peak, combo);
      feedback(grade, n);
    }
    function tick(t) {
      for (let i = first; i < notes.length && notes[i].time <= t; i++) {
        const n = notes[i];
        if (n.state === "new" && t > n.time + 0.16) finish(n, "MISS");
        if (n.state === "held") {
          if (!down.has(n.lane) && t > n.grace) finish(n, "MISS");
          else if (t >= n.time + n.duration && down.has(n.lane))
            finish(n, n.grade);
        }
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
        i < notes.length && notes[i].time <= t + 0.160001;
        i++
      ) {
        const n = notes[i],
          d = Math.abs(n.time - t);
        if (n.lane !== lane) continue;
        if (n.state === "held") {
          tick(t);
          return;
        }
        if (n.state === "new" && d <= 0.160001 && d < delta) {
          hit = n;
          delta = d;
        }
      }
      if (!hit) return;
      const grade =
        delta <= 0.055001 ? "PERFECT" : delta <= 0.105001 ? "GREAT" : "GOOD";
      if (hit.type === "hold")
        Object.assign(hit, { state: "held", grade, grace: -1 });
      else finish(hit, grade);
    }
    function release(lane, t) {
      tick(t);
      down.delete(lane);
      const n = notes.find((n) => n.lane === lane && n.state === "held");
      if (n) finish(n, t >= n.time + n.duration - 0.09 ? n.grade : "MISS");
    }
    function pause(t) {
      tick(t);
      down.clear();
      for (const n of notes) if (n.state === "held") n.grace = t + 0.35;
    }
    return {
      notes,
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
        score: Math.round((10000 * points) / notes.length),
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
    validate,
    media,
    stroke,
    time: (raw, ms) => raw - ms / 1000,
  };
})();
if (typeof module !== "undefined") module.exports = Beat;
