"use strict";
const $ = (id) => document.getElementById(id);
const keys = ["Space", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK"];
const labels = ["SPACE", "S", "D", "F", "J", "K"];
const sections = Array.from(document.querySelectorAll("section"));
const pads = Array.from($("keys").children);
const pointers = new Map(),
  pressed = new Map(),
  buffers = new Map();
const lesson = {
  id: "lesson",
  title: "첫 실습",
  bpm: 112,
  offset: 0.12,
  charts: {
    easy: [
      { time: 1.19, lane: 1, type: "tap" },
      { time: 2.26, lane: 3, type: "tap" },
      { time: 3.33, lane: 4, type: "hold", duration: 1.07 },
      { time: 5.48, lane: 0, type: "scratch" },
      { time: 6.55, lane: 2, type: "tap" },
      { time: 6.55, lane: 5, type: "tap" },
      { time: 7.62, lane: 3, type: "hold", duration: 1.07 },
      { time: 8.16, lane: 0, type: "scratch" },
    ],
  },
};
lesson.version = 1;
lesson.charts.normal = lesson.charts.easy;
let page = "home",
  mode = "easy",
  song = songs[0],
  ctx,
  gain,
  musicBus,
  fxBus,
  source,
  origin,
  run,
  active = false,
  frozen = 0;
let token = 0,
  raf,
  timeout,
  lastGrade = -5,
  calStart,
  samples,
  sampleBeats,
  calTimer;
const effects = new Set();
const recordCache = new Map();
function warn(message) {
  $("message").textContent = message;
  $("message").hidden = false;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($("message").hidden = true), 4500);
}
function read(key) {
  try {
    return localStorage.getItem("sg11." + key) || recordCache.get(key);
  } catch {
    return recordCache.get(key);
  }
}
function save(key, value) {
  recordCache.set(key, value);
  try {
    localStorage.setItem("sg11." + key, value);
    return true;
  } catch {
    return false;
  }
}
function selected() {
  return songs[+$("tracks").value] || songs[0];
}
function recordKey(s, d) {
  let hash = 0;
  for (const ch of JSON.stringify(s.charts[d]))
    hash = (Math.imul(31, hash) + ch.charCodeAt(0)) | 0;
  return "v2." + s.id + "." + d + "." + hash;
}
function best(s, d) {
  return +read(recordKey(s, d)) || 0;
}
function clearControls() {
  const captured = [...pointers.keys()];
  pointers.clear();
  pressed.clear();
  for (const id of captured)
    if ($("board").hasPointerCapture(id)) $("board").releasePointerCapture(id);
  for (const p of pads) p.classList.remove("beat-lit");
}
function silence() {
  active = false;
  cancelAnimationFrame(raf);
  clearInterval(calTimer);
  if (source) {
    source.onended = null;
    source.stop();
    source = null;
  }
  for (const osc of effects) {
    osc.stop();
  }
  effects.clear();
  $("listen").textContent = "▷ 미리 듣기";
}
function show(id) {
  token++;
  silence();
  clearControls();
  $("preview").pause();
  $("message").hidden = true;

  page = id;
  for (const el of sections) el.hidden = el.id !== id;
  $(id).scrollTop = 0;
  if (id === "select") refresh();
}
async function unlock() {
  if (!ctx || ctx.state === "closed") {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    gain = ctx.createGain();
    gain.gain.value = +$("volume").value / 100;
    gain.connect(ctx.destination);
    musicBus = ctx.createGain();
    fxBus = ctx.createGain();
    musicBus.connect(gain);
    fxBus.connect(gain);
    syncToggles();
    ctx.onstatechange = () => {
      if (active && ctx.state !== "running") pauseGame();
    };
  }
  await Promise.race([
    ctx.resume(),
    new Promise((_, reject) =>
      setTimeout(() => reject(Error("소리 시작 시간 초과")), 3000),
    ),
  ]);
  if (ctx.state !== "running") throw Error("소리를 시작할 수 없어요.");
}
function ping(at, freq = 870, vol = 0.17, scratch = false) {
  const osc = ctx.createOscillator(),
    env = ctx.createGain();
  osc.type = scratch ? "triangle" : "sine";
  osc.frequency.setValueAtTime(freq, at);
  if (scratch) osc.frequency.exponentialRampToValueAtTime(125, at + 0.115);
  env.gain.setValueAtTime(vol, at);
  env.gain.exponentialRampToValueAtTime(0.0001, at + (scratch ? 0.16 : 0.095));
  osc.connect(env).connect(freq === 1000 ? gain : fxBus);
  effects.add(osc);
  osc.onended = () => effects.delete(osc);
  osc.start(at);
  osc.stop(at + 0.18);
}
async function decode(data) {
  const raw = Uint8Array.from(atob(data.split(",")[1]), (x) => x.charCodeAt(0));
  return ctx.decodeAudioData(raw.buffer);
}
async function buffer(s) {
  if (s === lesson) return buffer(songs[1]);
  if (!buffers.has(s)) {
    if (s.audio) buffers.set(s, await decode(s.audio));
    else {
      if (!document.body.dataset.offline && location.protocol !== "file:") {
        try {
          const response = await fetch(s.file);
          if (!response.ok) throw Error("audio");
          const track = await ctx.decodeAudioData(await response.arrayBuffer());
          if (Math.abs(track.duration - s.seconds) > 0.7)
            throw Error("duration");
          buffers.set(s, track);
          return track;
        } catch {
          warn("MP3를 읽지 못해 같은 악보를 직접 합성합니다.");
        }
      }
      const { rate, mix } = compose(s.id);
      const buf = ctx.createBuffer(1, mix.length, rate);
      buf.getChannelData(0).set(mix);
      buffers.set(s, buf);
    }
  }
  return buffers.get(s);
}
function play(buf, at, offset, length) {
  source = ctx.createBufferSource();
  source.buffer = buf;
  source.connect(musicBus);
  source.start(at, offset, length);
}
function addSong(s) {
  songs.push(s);
  populate(songs.length - 1);
}
function populate(index = 0) {
  $("tracks").replaceChildren(
    ...songs.map(
      (s, i) => new Option(String(i + 1).padStart(2, "0") + "　" + s.title, i),
    ),
  );
  $("tracks").value = String(index);
}
function refresh() {
  const s = selected();
  $("arrange").textContent = s.audio
    ? "추가한 곡"
    : s.id === "bell"
      ? "자체 대체 연주곡 · Suno 원본 미탑재"
      : "직접 제작한 연주곡 · 화면 가사";
  $("words").hidden = !s.lyrics?.length;
  $("detail").textContent = [s.genre, s.theme].filter(Boolean).join(" · ");
  renderCards();
  $("cover").src =
    s.cover ||
    (s.id === "gate"
      ? "growing.svg"
      : s.id === "step"
        ? "step.svg"
        : "sunset.svg");
  $("cover").style.filter = s.id === "bell" ? "hue-rotate(56deg)" : "";
  $("print").textContent = s.cover ? "" : s.title;
  $("info").textContent = s.bpm + " BPM · " + Math.round(s.seconds) + "초";
  for (const d of ["easy", "normal"]) {
    $(d).textContent =
      (d === "easy" ? "쉬움" : "보통") + " · " + s.charts[d].length + "개";
    $(d).setAttribute("aria-pressed", d === mode);
  }
  $("record").textContent =
    "개인 최고　" + best(s, mode).toLocaleString() + " 점";
}
function renderCards() {
  $("cards").replaceChildren(
    ...songs.map((track, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = i + 1 + "　" + track.title;
      b.setAttribute("aria-pressed", track === selected());
      b.onclick = () => {
        $("tracks").value = String(i);
        $("tracks").onchange();
      };
      return b;
    }),
  );
}
$("words").onclick = () => {
  const s = selected();
  show("lyrics");
  $("songTitle").textContent = s.title;
  $("lines").replaceChildren();
  for (const line of s.lyrics) {
    if (line.section) {
      const h = document.createElement("h3");
      h.textContent = line.section;
      $("lines").append(h);
    }
    const l = document.createElement("p");
    l.textContent = line.t.toFixed(1) + "s　" + line.text;
    $("lines").append(l);
  }
};
const toggles = {
  music: read("music") !== "0",
  sfx: read("sfx") !== "0",
  shake: read("shake") === "1",
};
function syncToggles() {
  if (musicBus) {
    musicBus.gain.value = +toggles.music;
    fxBus.gain.value = +toggles.sfx;
  }
  for (const b of document.querySelectorAll("[data-option]")) {
    const key = b.dataset.option;
    b.textContent =
      { music: "음악", sfx: "효과음", shake: "흔들림" }[key] +
      (toggles[key] ? " 켬" : " 끔");
    b.setAttribute("aria-pressed", toggles[key]);
  }
}
for (const b of document.querySelectorAll("[data-option]"))
  b.onclick = () => {
    const key = b.dataset.option;
    toggles[key] = !toggles[key];
    save(key, toggles[key] ? "1" : "0");
    syncToggles();
  };
syncToggles();
populate();
$("tracks").onchange = () => {
  token++;
  silence();
  refresh();
};
for (const d of ["easy", "normal"])
  $(d).onclick = () => {
    mode = d;
    refresh();
  };
for (const id of ["speed", "volume", "sync"]) {
  const el = $(id);
  el.value = read(id) ?? el.value;
  el.oninput = () => {
    el.nextElementSibling.value =
      id === "speed"
        ? "×" + el.value
        : id === "sync"
          ? (+el.value > 0 ? "+" : "") + el.value + "ms"
          : el.value + "%";
    if (gain) gain.gain.value = +$("volume").value / 100;
    save(id, el.value);
  };
  el.oninput();
}
$("choose").onclick = () => show("select");
$("tools").onclick = () => show("editor");
for (const el of document.querySelectorAll(".beat-pick"))
  el.onclick = () => show("select");
for (const el of document.querySelectorAll(".beat-back"))
  el.onclick = () => show("home");
$("listen").onclick = async () => {
  if (!toggles.music || !$("volume").valueAsNumber)
    return warn("음악을 켜고 음량을 확인하세요.");
  const mine = ++token;
  if (source) {
    silence();
    return;
  }
  try {
    await unlock();
    const buf = await buffer(selected());
    if (mine !== token) return;
    play(buf, ctx.currentTime, 0, Math.min(12, buf.duration));
    $("listen").textContent = "■ 정지";
    source.onended = () => {
      source = null;
      $("listen").textContent = "▷ 미리 듣기";
    };
  } catch {
    if (mine === token) {
      silence();
      warn("음원과 소리 설정을 확인하고 다시 눌러 주세요.");
    }
  }
};
$("cal").onclick = async () => {
  if (!$("volume").valueAsNumber)
    return warn("음량을 올린 뒤 다시 시도하세요.");
  show("calibration");
  $("apply").disabled = true;
  $("suggest").textContent = "소리를 기다리세요";
  const mine = token;
  calStart = null;
  try {
    await unlock();
    if (mine !== token) return;
    samples = [];
    sampleBeats = new Set();
    calStart = ctx.currentTime + 0.65;
    let next = calStart;
    function schedule() {
      while (next < ctx.currentTime + 0.8) {
        ping(next, 1000, 0.44);
        next += 0.6;
      }
    }
    schedule();
    calTimer = setInterval(schedule, 125);
  } catch {
    if (mine === token) {
      show("select");
      warn("소리를 켜고 다시 시도해 주세요.");
    }
  }
};
function tapSync() {
  if (!calStart) return;
  const t = ctx.currentTime - calStart,
    num = Math.round(t / 0.6);
  if (num < 0 || sampleBeats.has(num)) return;
  sampleBeats.add(num);
  samples.push((t - num * 0.6) * 1000);
  if (samples.length > 9) samples.shift();
  const median = [...samples].sort((a, b) => a - b)[
    Math.floor(samples.length / 2)
  ];
  $("apply").value = Math.max(-200, Math.min(200, 5 * Math.round(median / 5)));
  $("suggest").textContent =
    samples.length + "회 · 추천 " + $("apply").value + " ms";
  $("apply").disabled = samples.length < 5;
}
$("pad").onpointerdown = tapSync;
$("apply").onclick = () => {
  $("sync").value = $("apply").value;
  $("sync").oninput();
  show("select");
};
const raw = () => ctx.currentTime - origin;
const clock = () => Beat.time(raw(), +$("sync").value);
const orientation = matchMedia("(orientation: portrait)");
orientation.addEventListener?.("change", interrupt);
const difficulty = () => (song === lesson ? "easy" : mode);
const lengthSec = () => (song === lesson ? 9.25 : buffers.get(song).duration);
const korean = { PERFECT: "완벽", GREAT: "좋아", GOOD: "아쉬워", MISS: "MISS" };
function feedback(grade, n) {
  lastGrade = clock();
  $("judge").textContent = korean[grade];
  if (
    toggles.shake &&
    grade === "MISS" &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    $("board").animate?.(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(3px)" },
        { transform: "translateX(-3px)" },
        { transform: "translateX(0)" },
      ],
      135,
    );
  $("judge").style.color =
    grade === "MISS" ? "#ff948d" : grade === "PERFECT" ? "#ffeb87" : "#74ffef";
  if (grade !== "MISS")
    ping(ctx.currentTime, 480 + n.lane * 66, 0.075, !n.lane);
}
async function start(s, resuming = false) {
  show("stage");
  song = s;
  $("paused").hidden = true;
  $("now").textContent =
    s.title + " · " + (difficulty() === "easy" ? "쉬움" : "보통");
  $("count").textContent = "♪";
  $("hint").textContent = "소리 준비 중";
  $("judge").textContent = "";
  $("cheer").textContent = "";
  if (!resuming) {
    run = Beat.create(s.charts[difficulty()], feedback);
    frozen = 0;
    lastGrade = -5;
    $("score").textContent = "0000000";
    $("combo").textContent = "0 COMBO";
    $("elapsed").value = 0;
    $("lane").width = 1;
  }

  const mine = token;
  try {
    await unlock();
    if (mine !== token) return;
    const buf = await buffer(s);
    if (mine !== token) return;
    Beat.validate(s, buf.duration);
    if (document.hidden || ctx.state !== "running")
      throw Error("화면과 오디오를 확인하세요.");
    const startAt = ctx.currentTime + (s === lesson ? 1.5 : 2.1);
    origin = startAt - frozen;
    if (frozen < lengthSec()) play(buf, startAt, frozen, lengthSec() - frozen);
    const gap = (startAt - ctx.currentTime) / 3;
    for (let i = 1; i <= 3; i++)
      ping(Math.max(ctx.currentTime, startAt - i * gap), i === 1 ? 900 : 670);
    active = true;
    resizeCanvas();
    frame();
  } catch (e) {
    if (mine !== token) return;
    show("select");
    warn(
      "시작 실패 · " +
        e.message +
        " 음원이나 소리를 확인하고 다시 눌러 주세요.",
    );
  }
}
$("learn").onclick = () => start(lesson);
$("start").onclick = () => start(selected());
$("resume").onclick = () => start(song, true);
$("retry").onclick = $("restart").onclick = () => start(song);
function pauseGame() {
  if (page !== "stage" || !$("paused").hidden) return;
  token++;
  if (active) {
    frozen = Math.max(frozen, raw());
    run.pause(Beat.time(frozen, +$("sync").value));
  }
  silence();
  clearControls();
  $("paused").hidden = false;
  $("resumeHelp").textContent = run.notes.some((n) => n.state === "held")
    ? "카운트가 끝날 때 긴 건반을 다시 눌러요."
    : "다시 세 박자를 세고 이어져요.";
}
$("pause").onclick = pauseGame;
function interrupt() {
  if (page === "stage") pauseGame();
  else if (page === "calibration") show("select");
  else {
    token++;
    silence();
    $("preview").pause();
  }
}
addEventListener("blur", interrupt);
addEventListener("pagehide", interrupt);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) interrupt();
});
addEventListener("orientationchange", interrupt);
addEventListener("resize", () => {
  if (page !== "stage") return;

  resizeCanvas();
});
function results() {
  const { score, accuracy, counts, peak, rank, bonus } = run.stats(),
    d = difficulty(),
    old = best(song, d);
  show("result");
  $("summary").textContent =
    song.title + "　/　" + (d === "easy" ? "쉬움" : "보통");
  $("points").textContent = rank + "　" + score.toLocaleString() + " 점";
  $("holdBonus").textContent = "롱노트 보너스 +" + bonus + "점 포함";
  $("grades").replaceChildren(
    ...Object.entries({
      ...counts,
      정확도: accuracy.toFixed(2) + "%",
      "최대 콤보": peak,
    }).map(([name, n]) => {
      const line = document.createElement("div");
      line.textContent = (korean[name] || name) + "　" + n;
      return line;
    }),
  );
  const stored = score <= old || save(recordKey(song, d), score);
  $("best").textContent =
    (score > old ? "새 기록!　" : "") +
    "개인 최고 " +
    Math.max(score, old).toLocaleString() +
    " 점" +
    (stored ? "" : " · 이번 창에서만 유지");
  document.querySelector("#result .beat-pick").textContent =
    song === lesson ? "곡 선택으로" : "다른 곡";
}
const canvas = $("lane"),
  g = canvas.getContext("2d");
let w, h, unit;
function resizeCanvas() {
  const scale = Math.min(2, devicePixelRatio);
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  canvas.width = w * scale;
  canvas.height = h * scale;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  unit = w / 6.55;
}
function paint(t) {
  g.clearRect(0, 0, w, h);
  const travel = 3.3 / +$("speed").value,
    rate = h / travel;
  const pulse = 1 - ((((((t - song.offset) * song.bpm) / 60) % 1) + 1) % 1);
  for (let l = 0; l < 6; l++) {
    const x = l ? (l + 0.55) * unit : 0,
      width = l ? unit : 1.55 * unit;
    g.fillStyle = pressed.has(l)
      ? "#fff4"
      : l === 0
        ? "#f362792b"
        : l % 2
          ? "#fff1"
          : "#4ecdeb12";
    g.fillRect(x, 0, width, h);
    g.fillStyle = "#ffffff33";
    g.fillRect(x, 0, 1, h);
  }
  g.fillStyle = "#ffffff22";
  for (
    let y = h - (pulse * rate * 60) / song.bpm;
    y >= 0;
    y -= (rate * 60) / song.bpm
  )
    g.fillRect(0, y, w, 1);
  g.fillStyle = "rgba(255,226,107," + (0.14 + pulse * 0.24) + ")";
  g.fillRect(0, h - 9, w, 9);
  for (let i = run.first; i < run.notes.length; i++) {
    const n = run.notes[i];
    if (n.time > t + travel + 0.15) break;
    if (n.state === "done") continue;
    const l = n.lane,
      x = (l ? (l + 0.55) * unit : 0) + 4,
      width = (l ? unit : unit * 1.55) - 8;
    const y = h - (n.time - t) * rate,
      size = Math.max(12, Math.min(24, h * 0.052));
    if (n.duration) {
      g.fillStyle = n.state === "held" ? "#fff1a4" : "#d9a32dbb";
      g.fillRect(x + 4, y - rate * n.duration, width - 8, rate * n.duration);
      g.fillStyle = "#fff0a3";
      g.fillRect(x, y - rate * n.duration, width, 5);
    }
    const top = Math.min(h - size, y - size / 2);
    g.fillStyle = n.duration
      ? "#ffcd4e"
      : !l
        ? "#ff7f85"
        : l % 2
          ? "#eee6ff"
          : "#61ede5";
    g.fillRect(x, top, width, size);
    g.fillStyle = "#fff";
    g.fillRect(x, top, width, 3);
    if (!l || n.duration) {
      g.font = "bold " + (size - 2) + "px sans-serif";
      g.textAlign = "center";
      g.fillStyle = "#321b40";
      g.fillText(l ? "HOLD" : "↔ ↔", x + width / 2, top + size * 0.84);
    }
  }
}
function frame() {
  if (!active) return;
  const t = clock(),
    r = raw(),
    wait = frozen - r;
  run.tick(t);
  if (r > lengthSec() + 0.42) return results();
  const { score, combo, gauge } = run.stats();
  $("meter").value = gauge;
  $("energy").textContent = gauge + "%";
  const idx = song.lyrics?.findIndex((line) => line.t > t);
  const line = song.lyrics?.[idx === -1 ? song.lyrics.length - 1 : idx - 1];
  $("lyric").textContent = line?.text || "";
  $("elapsed").value = Math.max(0, r / lengthSec());
  $("score").textContent = String(score).padStart(7, "0");
  $("combo").textContent = combo + " COMBO";
  $("cheer").textContent =
    combo >= 10 ? "★ " + Math.floor(combo / 10) * 10 + "!" : "";
  $("count").textContent =
    wait > 0
      ? Math.min(3, Math.ceil(wait / (song === lesson ? 0.5 : 0.7)))
      : "";
  $("hint").textContent =
    song === lesson
      ? t < 2.6
        ? "선에 닿을 때 S → F 톡!"
        : t < 4.85
          ? "J를 끝까지 꾹"
          : t < 6
            ? "왼쪽 판을 밀어요 · SPACE"
            : t < 7
              ? "D와 K를 동시에"
              : "F를 누르며 판을 밀어요"
      : wait > 0
        ? "왼쪽 판은 탭·밀기 · 긴 막대는 꾹"
        : "";
  if (run.notes.some((n) => n.state === "held"))
    $("hint").textContent = "꾹!　끝까지 누르세요";
  $("judge").style.opacity = Math.max(
    0,
    Math.min(1, (lastGrade + 0.42 - t) * 7),
  );
  paint(t);
  raf = requestAnimationFrame(frame);
}
function input(id, l) {
  if (!active || pressed.has(l)) return;
  pressed.set(l, id);
  pads[l].classList.add("beat-lit");
  if (l || typeof id === "string") run.press(l, clock());
}
function lift(id) {
  for (const [l, owner] of pressed)
    if (id === owner) {
      pressed.delete(l);
      pads[l].classList.remove("beat-lit");
      if (active && l) run.release(l, clock());
    }
}
const board = $("board");
board.onpointerdown = (e) => {
  if (!active || e.button !== 0) return;
  e.preventDefault();
  const l = pads.findIndex((p) => {
    const b = p.getBoundingClientRect();
    return e.clientX >= b.left && e.clientX < b.right;
  });
  if (l < 0 || pressed.has(l)) return;
  if (e.isTrusted) board.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, {
    lane: l,
    x: e.clientX,
    y: e.clientY,
    last: -Infinity,
    started: clock(),
    moved: false,
  });
  input(e.pointerId, l);
};
board.onpointermove = (e) => {
  const p = pointers.get(e.pointerId);
  if (
    active &&
    p?.lane === 0 &&
    Beat.stroke(p, e.clientX, e.clientY, clock())
  ) {
    p.moved = true;
    run.press(0, clock());
    $("vinyl").firstElementChild.style.transform =
      "rotate(" + (e.clientY + e.clientX) * 2 + "deg)";
  }
};
board.onpointerup =
  board.onpointercancel =
  board.onlostpointercapture =
    (e) => {
      const p = pointers.get(e.pointerId);
      // Tap is resolved on lift only if this gesture never crossed the drag threshold.
      if (
        active &&
        e.type === "pointerup" &&
        e.pointerType === "touch" &&
        p?.lane === 0 &&
        !p.moved &&
        clock() - p.started <= 0.19
      ) {
        run.press(0, clock());
      }
      if (pointers.delete(e.pointerId)) lift(e.pointerId);
    };
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const l = keys.indexOf(e.code);
  if (page === "stage" && active && (l >= 0 || e.code === "Escape")) {
    e.preventDefault();
    if (e.repeat) return;
    if (l < 0) pauseGame();
    else input(e.code, l);
  } else if (page === "calibration" && l === 0) {
    e.preventDefault();
    if (!e.repeat) tapSync();
  } else if (page === "editor" && l >= 0 && !e.repeat) recordNote(e, l);
});
addEventListener("keyup", (e) => lift(e.code));
