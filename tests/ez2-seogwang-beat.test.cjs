const { test } = require("node:test");
const assert = require("node:assert/strict");
const Beat = require("../ez2-seogwang-beat/engine");
const compose = require("../ez2-seogwang-beat/music");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const songs = vm.runInNewContext(
  fs.readFileSync(
    path.join(__dirname, "../ez2-seogwang-beat/songs.js"),
    "utf8",
  ) + ";songs",
  { Beat },
);
const tap = { time: 1, lane: 1, type: "tap" },
  hold = { ...tap, type: "hold", duration: 1 },
  scratch = { time: 1, lane: 0, type: "scratch" };
const pack = {
  version: 1,
  id: "ok",
  title: "sample",
  bpm: 120,
  offset: 0,
  charts: { easy: [tap], normal: [hold, scratch] },
};
test("Audio offset and judgement boundaries", () => {
  assert.equal(Beat.time(1.1, 100), 1);
  for (const [dt, grade] of [
    [0, "PERFECT"],
    [-0.045, "PERFECT"],
    [0.08, "GREAT"],
    [-0.09, "GREAT"],
    [0.125, "GOOD"],
    [0.135, "GOOD"],
    [0.136, "MISS"],
  ]) {
    const r = Beat.create([tap]);
    r.press(1, 1 + dt);
    r.tick(2);
    assert.equal(r.stats().counts[grade], 1);
  }
});
test("Input resolves overdue notes even between render frames", () => {
  const r = Beat.create([tap, { ...tap, time: 1.32 }]);
  r.press(1, 1.31);
  r.press(1, 1.32);
  r.tick(2);
  assert.deepEqual(r.stats().counts, {
    PERFECT: 1,
    GREAT: 0,
    GOOD: 0,
    MISS: 1,
  });
  assert.equal(r.stats().score, 100);
});
test("Held key, scratch motion and simultaneous tap are independent", () => {
  const p = { x: 0, y: 0, last: -Infinity };
  assert.equal(Beat.stroke(p, 1, 2, 1), false);
  assert.equal(Beat.stroke(p, 18, 2, 1), true);
  assert.equal(Beat.stroke(p, 18, 2, 2), false);
  const r = Beat.create([hold, scratch, { ...tap, lane: 2 }]);
  for (const l of [1, 0, 2]) r.press(l, 1);
  r.release(2, 1.04);
  r.tick(2.4);
  assert.equal(r.stats().peak, 3);
  assert.equal(r.stats().accuracy, 100);
});
test("Early release and pause with or without re-grip", () => {
  for (const action of ["early", "pause", "lost"]) {
    const r = Beat.create([hold]);
    r.press(1, 1);
    if (action === "early") r.release(1, 1.5);
    else {
      r.pause(1.25);
      if (action === "pause") r.press(1, 1.4);
    }
    r.tick(3);
    assert.equal(
      r.stats().score,
      action === "pause" ? 140 : action === "early" ? 20 : 10,
    );
  }
});
test("Reject invalid times, overlap, absent charts and mismatched lanes", () => {
  Beat.validate(pack, 3);
  for (const notes of [
    [],
    null,
    [tap, tap],
    [hold, { ...tap, time: 1.5 }],
    [{ ...hold, duration: 3 }],
    [{ ...hold, duration: 0.01 }],
    [{ ...tap, lane: -1 }],
    [{ ...tap, lane: 0 }],
    [{ ...scratch, lane: 1 }],
    [{ ...tap, time: NaN }],
    [{ ...tap, time: 1.4 }, scratch],
    [{ ...tap, time: -1 }],
    [{ ...tap, time: 4 }],
    [{ ...tap, type: "other" }],
  ]) {
    assert.throws(() =>
      Beat.validate({ ...pack, charts: { easy: notes, normal: [tap] } }, 3),
    );
  }
  for (const key of [
    { bpm: 0 },
    { bpm: "120" },
    { id: "../x" },
    { offset: 4 },
    { title: "" },
    { version: 2 },
  ])
    assert.throws(() => Beat.validate({ ...pack, ...key }, 3));
  assert.throws(() =>
    Beat.media({
      ...pack,
      audio: "https://invalid.example/x",
      cover: "data:image/png;base64,WA==",
    }),
  );
  assert.throws(() =>
    Beat.media({
      ...pack,
      audio: "data:audio/wav;base64,WA==",
      cover: "data:image/svg+xml;base64,WA==",
    }),
  );
});
test("All scores render real, bounded PCM and all charts can reach 100%", () => {
  for (const s of songs) {
    const { rate, mix } = compose(s.id);
    const duration = mix.length / rate;
    Beat.validate(s, duration);
    assert.ok(mix.every((x) => Number.isFinite(x) && Math.abs(x) < 1));
    if (s.id === "gate") assert.equal(duration, 60.6);
    for (let i = 0; i < duration - 1; i++)
      assert.ok(
        mix.subarray(rate * i, rate * (i + 1)).some((x) => Math.abs(x) > 0.025),
      );
    for (const notes of Object.values(s.charts)) {
      const r = Beat.create(notes);
      const actions = notes.flatMap((n) => [
        [n.time, n.lane, true],
        [n.time + (n.duration || 0.02), n.lane, false],
      ]);
      for (const [time, lane, press] of actions.sort((a, b) => a[0] - b[0]))
        (press ? r.press : r.release)(lane, time);
      r.tick(duration + 1);
      assert.equal(r.stats().peak, notes.length);
      assert.equal(
        r.stats().score,
        100 * notes.length +
          notes.reduce(
            (a, n) => a + 10 * Math.floor((n.duration || 0) / 0.25),
            0,
          ),
      );
    }
  }
});

test("Wire format, lyrics, judgement weights, hold ticks, floor and recovery", () => {
  const data = Beat.pack({ ...pack, lyrics: [{ t: 0.1, text: "첫 줄" }] });
  assert.deepEqual(data.charts.normal, [
    { t: 1, lane: 0, hold: 1 },
    { t: 1, lane: 5 },
  ]);
  assert.deepEqual(Beat.unpack(data).charts, pack.charts);
  assert.throws(() =>
    Beat.unpack({
      ...data,
      charts: { ...data.charts, easy: [{ lane: 5, t: 1, hold: 0.5 }] },
    }),
  );
  assert.throws(() =>
    Beat.validate({ ...pack, lyrics: [{ t: 5, text: "bad" }] }, 3),
  );
  const r = Beat.create([hold]);
  r.press(1, 1);
  r.tick(1.52);
  r.tick(1.52);
  assert.equal(r.stats().bonus, 20);
  assert.equal(r.stats().gauge, 42);
  r.release(1, 1.52);
  assert.equal(r.stats().counts.MISS, 1);
  const s = Beat.create(
    Array.from({ length: 10 }, (_, i) => ({ ...tap, time: i })),
  );
  s.tick(8.5);
  assert.equal(s.stats().gauge, 0);
  s.press(1, 9.07);
  assert.equal(s.stats().score, 70);
  assert.equal(s.stats().gauge, 3);
});
