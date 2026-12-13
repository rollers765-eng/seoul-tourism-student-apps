"use strict";
let editing = { easy: [], normal: [] },
  audioData = "",
  imageData = "",
  editId = "",
  recording = false;
const preview = $("preview"),
  report = (msg) => ($("report").textContent = msg);
const current = () => editing[$("mode").value];
function sortNotes(list) {
  list.sort((a, b) => a.time - b.time);
  return list;
}
function drawList(index = -1) {
  $("notes").replaceChildren(
    ...current().map(
      (n, i) =>
        new Option(
          i +
            1 +
            "　" +
            n.time.toFixed(3) +
            " s　" +
            labels[n.lane] +
            "　" +
            n.type +
            (n.duration ? "　" + n.duration + " s" : ""),
          i,
        ),
    ),
  );
  $("notes").selectedIndex = index;
  $("edit").disabled = $("remove").disabled = index < 0;
  report(
    "쉬움 " + editing.easy.length + "개 · 보통 " + editing.normal.length + "개",
  );
}
function loadData(file, limit) {
  if (!file || file.size > limit) throw Error("파일 크기를 확인하세요.");
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => no(Error("파일 읽기 실패"));
    r.readAsDataURL(file);
  });
}
function picture(data) {
  return new Promise((ok, no) => {
    const img = new Image();
    img.onload = () =>
      img.width * img.height <= 16000000
        ? ok()
        : no(Error("커버가 너무 커요."));
    img.onerror = () => no(Error("이미지를 다시 선택하세요."));
    img.src = data;
  });
}
function setArt(data) {
  imageData = data;
  $("thumb").src = data;
  $("thumb").hidden = false;
}
function setMusic(data) {
  audioData = data;
  preview.src = data;
  preview.load();
}
function guarded(fn) {
  return async (e) => {
    try {
      await fn(e);
    } catch (err) {
      report(err.message);
      warn(err.message);
    }
  };
}
$("soundfile").onchange = guarded(async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  await unlock();
  const data = (await loadData(f, 20000000))
    .replace("data:audio/vnd.wave;", "data:audio/wav;")
    .replace("data:audio/wave;", "data:audio/wav;");
  if (!/^data:audio\/(mpeg|mp3|wav|x-wav|ogg|mp4);base64,/.test(data))
    throw Error("MP3 또는 WAV 파일을 선택하세요.");
  await decode(data).catch(() => {
    throw Error("음원을 읽지 못했어요. 다른 파일로 시도하세요.");
  });
  setMusic(data);
  editId = "";
  $("title").value = f.name.replace(/\.[^.]+$/, "").slice(0, 60);
  report("음원을 교체했어요. 기존 채보와 시각을 확인하세요.");
});
$("artfile").onchange = guarded(async (e) => {
  if (!e.target.files[0]) return;
  const data = await loadData(e.target.files[0], 3000000);
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(data))
    throw Error("PNG, JPG, WebP만 지원합니다.");
  await picture(data);
  setArt(data);
});
$("mode").onchange = () => drawList();
$("draft").onclick = guarded(() => {
  const bpm = $("bpm").valueAsNumber,
    offset = $("offset").valueAsNumber;
  if (current().length)
    throw Error("기존 노트는 유지했어요. 비어 있는 난이도에서 사용하세요.");
  if (!(
    bpm >= 40 &&
    bpm <= 300 &&
    offset >= 0 &&
    offset < preview.duration &&
    preview.duration <= 420
  ))
    throw Error("음원, BPM, 첫 박을 확인하세요.");
  const step = (60 / bpm) * ($("mode").value === "easy" ? 2 : 1);
  const pattern = [1, 3, 4, 0, 2, 5, 3, 4];
  for (let i = 0; offset + i * step < preview.duration; i++) {
    const lane = pattern[i % 8];
    current().push({
      time: +(offset + i * step).toFixed(4),
      lane,
      type: lane ? "tap" : "scratch",
    });
  }
  drawList();
});
$("notes").onchange = () => {
  const n = current()[$("notes").selectedIndex];
  if (!n) return;
  $("time").value = n.time;
  $("track").value = n.lane;
  $("type").value = n.type;
  $("length").value = n.duration || 0.5;
  $("edit").disabled = $("remove").disabled = false;
};
$("stamp").onclick = () => ($("time").value = preview.currentTime.toFixed(3));
$("track").onchange = () => {
  if (+$("track").value === 0) $("type").value = "scratch";
  else if ($("type").value === "scratch") $("type").value = "tap";
};
$("type").onchange = () => {
  if ($("type").value === "scratch") $("track").value = "0";
  else if ($("track").value === "0") $("track").value = "1";
};
function change(replace) {
  const n = {
    time: $("time").valueAsNumber,
    lane: +$("track").value,
    type: $("type").value,
  };
  if (n.type === "hold") n.duration = $("length").valueAsNumber;
  if (
    !Number.isFinite(n.time) ||
    n.time < 0 ||
    (n.type === "hold" && !(n.duration >= 0.2))
  )
    return warn("시각과 롱 길이를 확인하세요.");
  if (replace) current().splice($("notes").selectedIndex, 1);
  current().push(n);
  sortNotes(current());
  drawList();
}
$("add").onclick = () => change(false);
$("edit").onclick = () => change(true);
$("remove").onclick = () => {
  current().splice($("notes").selectedIndex, 1);
  drawList();
};
function stopRecord() {
  if (recording) {
    recording = false;
    $("rec").textContent = "녹음 시작";
    drawList();
  }
}
preview.onpause = preview.onended = stopRecord;
$("rec").onclick = guarded(async () => {
  if (recording) {
    preview.pause();
    stopRecord();
    return;
  }
  if (!audioData) throw Error("음원을 먼저 불러오세요.");
  await preview.play();
  recording = true;
  $("rec").textContent = "녹음 정지";
  $("rec").blur();
});
function recordNote(e, lane) {
  if (!recording || preview.paused || e.target.closest("input,select,textarea"))
    return;
  e.preventDefault();
  current().push({
    time: +preview.currentTime.toFixed(3),
    lane,
    type: lane ? "tap" : "scratch",
  });
  sortNotes(current());
  report(
    current().length +
      "개 · " +
      labels[lane] +
      "　" +
      preview.currentTime.toFixed(3) +
      " s",
  );
}
async function check(pack) {
  Beat.media(pack);
  await picture(pack.cover);
  const buf = await decode(pack.audio).catch(() => {
    throw Error("팩의 음원을 읽지 못했어요.");
  });
  Beat.validate(pack, buf.duration);
  return buf;
}
async function build() {
  preview.pause();
  stopRecord();
  if (!audioData || !imageData) throw Error("음원과 커버가 모두 필요해요.");
  await unlock();
  if (!editId) editId = "local-" + Date.now().toString(36);
  const pack = {
    version: 1,
    id: editId,
    title: $("title").value.trim(),
    genre: $("genre").value,
    theme: $("theme").value,
    lyrics: $("lyricEdit")
      .value.split("\n")
      .filter((x) => x.trim())
      .map((line, i) => {
        const [sec, section, ...words] = line.split("|").map((x) => x.trim());
        if (!sec || !words.join("").trim())
          throw Error(i + 1 + "번째 가사에 초 | 구간 | 가사를 입력하세요.");
        return { t: Number(sec), section, text: words.join("|") };
      }),
    bpm: $("bpm").valueAsNumber,
    offset: $("offset").valueAsNumber,
    charts: JSON.parse(JSON.stringify(editing)),
    cover: imageData,
    audio: audioData,
  };
  const buf = await check(pack);
  report("검사 통과 · " + pack.title + " · " + buf.duration.toFixed(2) + "초");
  return { pack, buf };
}
$("verify").onclick = guarded(build);
$("export").onclick = guarded(async () => {
  const { pack } = await build();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(Beat.pack(pack))], { type: "application/json" }),
  );
  a.download = pack.id + ".json";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
});
$("register").onclick = guarded(async () => {
  const { pack, buf } = await build();
  buffers.set(pack, buf);
  pack.seconds = buf.duration;
  addSong(pack);
  show("select");
});
$("packfile").onchange = guarded(async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 34000000) throw Error("곡 팩이 너무 커요.");
  await unlock();
  const pack = Beat.unpack(JSON.parse(await file.text()));
  await check(pack);
  preview.pause();
  stopRecord();
  $("lyricEdit").value = (pack.lyrics || [])
    .map((x) => x.t + " | " + (x.section || "") + " | " + x.text)
    .join("\n");
  $("genre").value = pack.genre || "";
  $("theme").value = pack.theme || "";
  editId = pack.id;
  editing = pack.charts;
  setMusic(pack.audio);
  setArt(pack.cover);
  for (const k of ["title", "bpm", "offset"]) $(k).value = pack[k];
  drawList();
  warn("음원과 두 채보를 열었어요.");
});
// Deployed packs are inert data. Decode on the first visit to song selection.
let loaded = false;
async function catalog() {
  if (loaded || location.protocol === "file:" || document.body.dataset.offline)
    return;
  loaded = true;
  try {
    await unlock();
    const res = await fetch("catalog.json", { cache: "no-cache" });
    if (!res.ok) throw Error();
    const paths = await res.json();
    if (!Array.isArray(paths)) throw Error();
    if (!paths.length) return;
    for (const path of paths) {
      try {
        if (typeof path !== "string" || !/^packs\/[a-z0-9-]+\.json$/.test(path))
          throw Error();
        const response = await fetch(path);
        if (!response.ok) throw Error();
        const pack = Beat.unpack(await response.json());
        const buf = await check(pack);
        if (songs.some((s) => s.id === pack.id)) throw Error();
        pack.seconds = buf.duration;
        $("tracks").add(
          new Option(
            String(songs.length + 1).padStart(2, "0") + "　" + pack.title,
            songs.length,
          ),
        );
        songs.push(pack);
        renderCards();
      } catch {
        warn("추가 곡을 건너뛰었어요. 곡 팩을 확인하세요.");
      }
    }
  } catch {
    loaded = false;
    warn("추가 곡 목록을 읽지 못했어요. 기본곡은 사용할 수 있어요.");
  }
}
$("choose").addEventListener("click", catalog);

$("lineStamp").onclick = () => {
  const el = $("lyricEdit");
  el.value += (el.value ? "\n" : "") + preview.currentTime.toFixed(3) + " | | ";
  el.focus();
  el.setSelectionRange(el.value.length, el.value.length);
};
