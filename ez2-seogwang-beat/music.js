"use strict";
// "우린 아직 자라는중" and a short answer, "종이 울리면". Original scores, 4/4.
// Synthesize once into PCM so playback, seeking and chart timing share a clock.
function compose(id = "gate") {
  const short = id === "bell",
    rap = id === "step";
  const rate = 24000,
    beat = 60 / (rap ? 92 : short ? 112 : 128),
    bars = rap ? 24 : short ? 16 : 32;
  const mix = new Float32Array(Math.ceil(rate * (bars * 4 * beat + 0.6)));
  const tau = 2 * Math.PI,
    sin = Math.sin,
    exp = Math.exp;
  let seed = 711;
  function sound(at, length, volume, wave) {
    const start = Math.round((0.12 + at * beat) * rate);
    for (let i = 0; i < length * rate && i + start < mix.length; i++) {
      const t = i / rate;
      mix[start + i] +=
        volume * wave(t) * Math.min(1, t * 480, (length - t) * 50);
    }
  }
  function tone(at, midi, length, v, voice) {
    const w = tau * 440 * 2 ** ((midi - 69) / 12);
    sound(at, length * beat, v, (t) => {
      const a = w * t;
      switch (voice) {
        case "bell":
          return (
            exp(-3 * t) *
            (sin(a) +
              0.48 * sin(2.006 * a) +
              0.19 * sin(4.17 * a) * exp(-3 * t))
          );
        case "bass":
          return (
            exp(-2.4 * t) * (sin(a) + 0.38 * sin(2 * a) + 0.17 * sin(3 * a))
          );
        case "keys":
          return exp(-2.8 * t) * sin(a + 0.75 * exp(-7 * t) * sin(2 * a));
        default:
          return (
            exp(-1.8 * t) *
            (sin(a + 0.09 * sin(34 * t)) +
              0.32 * sin(2.005 * a) +
              0.16 * sin(3 * a) +
              0.3 * sin(0.996 * a))
          );
      }
    });
  }
  function drum(at, kind, v = 1) {
    let last = 0;
    if (kind === 0)
      sound(
        at,
        0.37,
        0.55 * v,
        (t) => exp(-10 * t) * sin(tau * (50 * t + 2.1 * (1 - exp(-60 * t)))),
      );
    else
      sound(
        at,
        kind === 1 ? 0.24 : 0.115,
        (kind === 1 ? 0.23 : 0.086) * v,
        (t) => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          const noise = seed / 2147483648 - 1,
            high = noise - last;
          last = noise;
          return kind === 1
            ? exp(-17 * t) * (noise + 0.6 * sin(1170 * t))
            : exp(-44 * t) * high;
        },
      );
  }
  const chords = [
    [48, 55, 59, 64],
    [50, 57, 62, 66],
    [47, 54, 57, 62],
    [52, 59, 62, 67],
    [45, 52, 55, 60],
    [50, 57, 60, 66],
    [43, 50, 59, 62],
    [43, 53, 59, 64],
  ];
  // Each cell is an eighth note. Reprise moves up to the high G.
  const phrases = [
    [71, 0, 74, 76, 0, 74, 67, 0],
    [69, 0, 0, 66, 69, 0, 74, 0],
    [71, 0, 74, 78, 0, 76, 74, 0],
    [71, 0, 0, 67, 0, 64, 0, 0],
    [69, 0, 72, 76, 0, 72, 71, 0],
    [69, 0, 66, 0, 62, 66, 69, 0],
    [71, 0, 0, 74, 0, 71, 69, 0],
    [67, 0, 0, 0, 0, 62, 64, 66],
    [79, 0, 76, 74, 0, 71, 74, 0],
    [78, 0, 74, 69, 0, 74, 76, 0],
    [78, 0, 74, 71, 0, 69, 71, 74],
    [76, 0, 0, 71, 0, 67, 71, 0],
    [72, 0, 76, 79, 0, 76, 74, 0],
    [69, 0, 74, 78, 0, 81, 0, 78],
    [79, 0, 0, 74, 76, 0, 71, 0],
    [67, 0, 0, 0, 0, 0, 0, 0],
  ];
  if (rap) {
    // "웃음에서 한 걸음" · half-time keys, swung hats and syncopated sub bass.
    const harmony = [
      [50, 53, 57, 60],
      [46, 53, 57, 62],
      [48, 55, 58, 64],
      [45, 52, 55, 61],
    ];
    for (let bar = 0; bar < 24; bar++) {
      const start = bar * 4,
        chord = harmony[bar === 23 ? 0 : bar % 4];
      const kicks =
        bar === 23 ? [0] : bar % 2 ? [0, 1.5, 2.75] : [0, 0.75, 2, 2.5];
      for (const k of kicks) {
        drum(start + k, 0, 1.15);
        tone(start + k, chord[0] - 12, k === 0 ? 1.25 : 0.6, 0.31, "bass");
      }
      for (const k of [1, 3]) {
        drum(start + k, 1, 1.32);
        drum(start + k + 0.033, 1, 0.45);
      }
      for (let k = 0; k < 8; k++)
        drum(start + k / 2 + (k % 2 ? 0.044 : 0), 2, k % 2 ? 0.8 : 1.25);
      if (bar % 4 === 3) for (const k of [3.25, 3.75]) drum(start + k, 2, 1.4);
      for (const k of [0, 1.5, 3])
        chord.forEach((n, i) =>
          tone(start + k + i * 0.012, n + 12, k ? 0.5 : 1.2, 0.112, "keys"),
        );
      if (bar % 4 === 0 || bar >= 16)
        [0, 0.75, 1.5, 2.5, 3].forEach((k, i) =>
          tone(start + k, chord[[1, 2, 3, 2, 1][i]] + 12, 0.55, 0.136, "bell"),
        );
    }
  } else {
    [74, 71, 67, 69, 71, 0, 62, 67].forEach(
      (n, i) => n && tone(i, n, 3, 0.23, "bell"),
    );
    for (let b = 0; b < bars; b++) {
      const pos = b * 4,
        line = short ? (b + 4) % 8 : b % 8;
      const chord = chords[b === bars - 1 ? 6 : line];
      const chorus = !short && (b >= 24 || (b >= 8 && b < 16)),
        light = !short && b >= 16 && b < 20;
      if (!b) continue;
      const last = b === bars - 1;
      for (const k of last ? [0] : [0, 1, 2, 3]) {
        if (!light || k % 2 === 0) drum(pos + k, 0, b === 1 ? 0.6 : 1);
        if (k % 2) drum(pos + k, 1);
        drum(pos + k + 0.5, 2);
        if (chorus) drum(pos + k, 2, 0.5);
      }
      if (b % 4 === 3 && !last)
        for (const k of [3.25, 3.5, 3.75]) drum(pos + k, 1, k - 3);
      for (const k of last ? [0] : [0, 1.5, 2.5, 3.5])
        tone(
          pos + k,
          chord[0] - 12 + (k === 2.5 ? 12 : 0),
          last ? 3 : 0.72,
          0.22,
          "bass",
        );
      for (const k of last ? [0] : [0, 1.5, 3])
        chord.forEach((m, j) =>
          tone(pos + k + 0.018 * j, m, last ? 4 : 1, 0.082, "keys"),
        );
      if (b < 2) continue;
      const motif = phrases[last ? 15 : line + (chorus ? 8 : 0)];
      motif.forEach((n, j) => {
        if (!n) return;
        const t = pos + j * 0.5,
          len = last ? 3.8 : motif[j + 1] ? 0.44 : 0.9;
        tone(t, n, len, 0.157, light ? "bell" : "lead");
        tone(t + 0.75, n, len, 0.038, "keys");
        if (chorus) tone(t, n - 12, len, 0.074, "lead");
      });
    }
  }
  for (let i = 0; i < mix.length; i++)
    mix[i] =
      0.92 *
      Math.tanh(mix[i] * 1.25) *
      Math.min(1, (mix.length - i) / (rate * 0.35));
  return { rate, mix };
}
if (typeof module !== "undefined") module.exports = compose;
