"use strict";
const $ = (id) => document.getElementById(id);
const defaultKeys = ["Space", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "ShiftRight"];
let usePedal = true;
const keys=defaultKeys.slice();
let previewEnabled=true,previewTimer=0,previewJob=null;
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
  analyser, bins, previousBass=0, kickGlow=0,
  fxBus,
  keyClickBuffer, kickBuffer,
  scratchBuffers,
  voiceBank = new Map(),
  voiceLoading,
  missBus,
  speaking,
  source,
  origin,
  run,
  active = false,
  frozen = 0;
let rankingRunId = null;
let countIn = null, countView = null;
let token = 0,
  raf,
  timeout,
  lastGrade = -5,
  calStart,
  samples,
  sampleBeats,
  calTimer;
const effects = new Set();
const djCues = DJAudio.cues();
const recordCache = new Map();
const hitFlashes = new Map();
// Early/Late 표시용: 입력 시각과 노트 시각의 차이만 프론트에서 모은다(판정·점수 무관).
const pressTiming = new WeakMap();
let timingSum = 0, timingCount = 0, pedalHintShown = false;
const motionReduced = matchMedia("(prefers-reduced-motion: reduce)");
let wheelAngle = 0;
function spinWheel(delta) {
  if (motionReduced.matches) return;
  wheelAngle += delta;
  $("vinyl").firstElementChild.style.transform = "rotate(" + wheelAngle + "deg)";
}
function hideMessage() {
  $("message").hidden = true;
  $("message").style.top = "";
  $("message").style.bottom = "";
}
// 플레이 중 안내 메시지(페달 첫 MISS 등)는 노트가 들어오는 레인 상단과 판정 시야를 가리지 않도록
// 레인 바로 위(스카이 띠)에 맞춰 붙인다.
function placeStageMessage() {
  const msg = $("message"), lane = $("lane"), stage = $("stage"), board = $("board");
  if (!msg) return;
  const reset = () => { msg.style.top = ""; msg.style.bottom = ""; msg.style.left = ""; msg.style.maxWidth = ""; };
  if (msg.hidden || !lane || !stage || stage.hidden) { reset(); return; }
  const laneTop = lane.getBoundingClientRect().top;
  if (laneTop > 0) { msg.style.top = "auto"; msg.style.bottom = Math.max(4, innerHeight - laneTop + 6) + "px"; }
  if (board) {
    const b = board.getBoundingClientRect();
    // 가로(옆에 정보 패널)에서는 레인 보드 폭 안에서 가운데 정렬해 상단 버튼·정보 패널을 가리지 않는다.
    if (b.width > 0 && b.width < innerWidth - 40) {
      msg.style.left = b.left + b.width / 2 + "px";
      msg.style.maxWidth = Math.max(180, b.width - 14) + "px";
    } else { msg.style.left = ""; msg.style.maxWidth = ""; }
  }
}
function warn(message) {
  $("message").textContent = message;
  $("message").hidden = false;
  placeStageMessage();
  clearTimeout(timeout);
  timeout = setTimeout(hideMessage, 4500);
}
function read(key) {
  try {
    return localStorage.getItem("ez2g-preview." + key) || recordCache.get(key);
  } catch {
    return recordCache.get(key);
  }
}
function save(key, value) {
  recordCache.set(key, value);
  try {
    localStorage.setItem("ez2g-preview." + key, value);
    return true;
  } catch {
    return false;
  }
}
function selected() {
  const base = songs[+$("tracks").value] || songs[0];
  const chart=(usePedal&&bassPedalSongs.get(base.id))||base;
  return extraLevels.get(chart)||chart;
}
function recordKey(s, d) {
  let hash = 0;
  for (const ch of JSON.stringify(s.charts[d]))
    hash = (Math.imul(31, hash) + ch.charCodeAt(0)) | 0;
  return "v2." + s.id + "." + d + "." + hash;
}
function best(s, d) {
  const key=recordKey(s,d);
  let score=+read(key)||0;
  if(d==="hard"||d==="expert")try {
    score=Math.max(score,+localStorage.getItem("ez2g-preview.trial.v1."+key.replace(/^v2\./,"practice3."))||0);
  }catch{}
  return score;
}
// 로비(arcade/) 「내 최고」 요약. 채보가 바뀌면 기록 키의 해시도 바뀌므로
// 현재 채보의 키만 골라 최고점을 다시 적는다(옛 해시 키의 기록은 세지 않음).
const lobbyBestKey="ez2g-preview.lobby-best";
function lobbyRecordKeys() {
  const keys=[];
  const add=(chart)=>{
    if(!chart||chart.pending)return;
    for(const d of Object.keys(chart.charts)){
      const key=recordKey(chart,d);
      keys.push("ez2g-preview."+key);
      keys.push("ez2g-preview.trial.v1."+key.replace(/^v2\./,"practice3."));
    }
  };
  for(const base of songs){
    if(base.pending)continue;
    add(extraLevels.get(base)||base);
    const pedal=bassPedalSongs.get(base.id);
    if(pedal)add(extraLevels.get(pedal)||pedal);
  }
  return keys;
}
function syncLobbyBest() {
  let top=0;
  for(const key of lobbyRecordKeys())try{
    const v=Number(localStorage.getItem(key));
    if(Number.isFinite(v)&&v>top)top=v;
  }catch{}
  try{localStorage.setItem(lobbyBestKey,String(Math.round(top)));}catch{}
  return top;
}
// 새 기록 하나로 채보 56개를 다시 계산하지 않도록 요약값만 올린다.
function raiseLobbyBest(score) {
  try{
    if(score>(Number(localStorage.getItem(lobbyBestKey))||0))localStorage.setItem(lobbyBestKey,String(Math.round(score)));
  }catch{}
}
function clearControls() {
  const captured = [...pointers.keys()];
  pointers.clear();
  pressed.clear();
  for (const id of captured)
    if ($("board").hasPointerCapture(id)) $("board").releasePointerCapture(id);
  for (const p of pads) p.classList.remove("beat-lit","beat-sustain");
  holdLights=0;
}
let holdVoice=null;
function speakCleanHold(){
  const voice=globalThis.speechSynthesis;
  if(!toggles.sfx||holdVoice||!voice||typeof SpeechSynthesisUtterance!=="function")return false;
  try{
    const cue=new SpeechSynthesisUtterance("멋진데?");
    cue.lang="ko-KR";cue.rate=1.12;cue.pitch=1.09;cue.volume=.75;
    const korean=voice.getVoices().find(v=>/^ko(?:-|_|$)/i.test(v.lang));
    if(korean)cue.voice=korean;
    cue.onend=cue.onerror=()=>{if(holdVoice===cue)holdVoice=null;};
    holdVoice=cue;voice.speak(cue);return true;
  }catch{holdVoice=null;return false;}
}
function silence() {
  clearTimeout(previewTimer);previewTimer=0;
  if(holdVoice){holdVoice=null;globalThis.speechSynthesis?.cancel();}
  active = false;
  countView?.hide();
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
  speaking = null;
  lastScratch = wheelSparkAt = -Infinity;
  $("vinyl").style.removeProperty("--scratch-glow");
  syncPreviewButton();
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
  if (id === "select") { refresh(); void requestAlbumPreview(); }
}
async function unlock() {
  if (!ctx || ctx.state === "closed") {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    gain = ctx.createGain();
    gain.gain.value = +$("volume").value / 100;
    gain.connect(ctx.destination);
    musicBus = ctx.createGain();
    fxBus = ctx.createGain();
    keyClickBuffer = makeKeyClick(ctx);
    kickBuffer = makePedalKick(ctx);
    scratchBuffers = [DJAudio.scratch(ctx,false),DJAudio.scratch(ctx,true)];
    voiceBank = new Map();
    voiceLoading = null;
    musicBus.connect(gain);
    analyser=ctx.createAnalyser();analyser.fftSize=512;analyser.smoothingTimeConstant=.42;
    bins=new Uint8Array(analyser.frequencyBinCount);
    musicBus.connect(analyser);
    fxBus.connect(gain);
    // Every miss can play without cutting off the prior school's greeting.
    missBus=ctx.createDynamicsCompressor();
    missBus.threshold.value=-14; missBus.knee.value=5;
    missBus.ratio.value=8; missBus.attack.value=.003; missBus.release.value=.09;
    missBus.connect(fxBus);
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
function ping(at, freq = 870, vol = 0.095) {
  const osc = ctx.createOscillator(),
    env = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, at);
  env.gain.setValueAtTime(vol, at);
  env.gain.exponentialRampToValueAtTime(0.0001, at + 0.095);
  osc.connect(env).connect(freq === 1000 ? gain : fxBus);
  effects.add(osc);
  osc.onended = () => effects.delete(osc);
  osc.start(at);
  osc.stop(at + 0.18);
}
// A dry switch snap over a short, warmer bottom-out; no melodic tone.
function makeKeyClick(audioCtx) {
  const rate = audioCtx.sampleRate, buf = audioCtx.createBuffer(1, Math.ceil(rate*.047), rate);
  const data = buf.getChannelData(0);
  let prev=0, seed=0x3528cfa1;
  for (let i=0;i<data.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const noise=seed/0x80000000-1,t=i/rate, d=Math.max(0,t-.0027);
    const attack=Math.min(1,t/.00055), tail=Math.min(1,(data.length-1-i)/(.006*rate));
    const snap=(noise-.60*prev)*.65*Math.exp(-t/.0039);
    const body=t<.0027?0:Math.sin(2*Math.PI*(595*d-3900*d*d))*.51*Math.exp(-d/.009);
    data[i]=Math.tanh((snap+body)*1.36)*attack*tail;
    prev=noise;
  }
  return buf;
}
function makePedalKick(audioCtx) {
  const rate=audioCtx.sampleRate, buffer=audioCtx.createBuffer(1,Math.ceil(rate*.19),rate);
  const pcm=buffer.getChannelData(0);
  for (let i=0;i<pcm.length;i++) {
    const t=i/rate;
    const phase=2*Math.PI*(55*t+2.4*(1-Math.exp(-t/.022)));
    const thump=Math.exp(-t/.054)*(Math.sin(phase)+.24*Math.sin(2*phase));
    const click=.36*Math.exp(-t/.004)*Math.sin(2*Math.PI*1480*t);
    pcm[i]=.88*Math.tanh(1.65*(thump+click))*Math.min(1,t/.001,(pcm.length-1-i)/(rate*.012));
  }
  return buffer;
}
let lastKick=null;
function pedalKick() {
  if (!toggles.sfx || ctx?.state!=="running") return;
  if (lastKick && effects.has(lastKick)) lastKick.stop();
  lastKick=playFx(kickBuffer,.83);
}
function keyTick(lane) {
  if (!toggles.sfx || !ctx || ctx.state !== "running" || !keyClickBuffer) return;
  const node = ctx.createBufferSource(), level = ctx.createGain();
  node.buffer = keyClickBuffer;
  node.playbackRate.value = lane === 6 ? .88 : .975 + lane*.011;
  level.gain.value = lane === 6 ? .49 : .55;
  node.connect(level).connect(fxBus);
  effects.add(node);
  node.onended = () => {
    effects.delete(node);
    node.disconnect();
    level.disconnect();
  };
  node.start(ctx.currentTime);
}
let lastScratch = -Infinity, wheelSparkAt=-Infinity;
function playFx(buffer,volume,rate=1,destination=fxBus){
  if(!buffer || !toggles.sfx || ctx?.state!=="running")return null;
  const node=ctx.createBufferSource(),trim=ctx.createGain();
  node.buffer=buffer;node.playbackRate.value=rate;trim.gain.value=volume;
  node.connect(trim).connect(destination);effects.add(node);
  node.onended=()=>{
    effects.delete(node);
    if(speaking===node)speaking=null;
    node.disconnect();trim.disconnect();
  };
  node.start(ctx.currentTime);return node;
}
function scratchWheel(reverse=false,drag=false,at=null,spinning=false){
  if(spinning && at!==null && at-wheelSparkAt>=.058)wheelSparkAt=at;
  if(!toggles.sfx || ctx?.state!=="running" || ctx.currentTime-lastScratch<.058)return false;
  const n=playFx(scratchBuffers[+reverse],spinning?.78:drag?.45:.58,spinning?(reverse?.94:1.13):drag?1.07:1);
  if(n)lastScratch=ctx.currentTime;
  return !!n;
}
function preloadDJ(){
  if(voiceLoading)return voiceLoading;
  const audio=ctx,bank=voiceBank;
  voiceLoading=Promise.all(DJAudio.keys.map(async key=>{
    try{
      const res=await fetch("dj/"+key+".mp3");
      if(!res.ok)return false;
      bank.set(key,await audio.decodeAudioData(await res.arrayBuffer()));
      return true;
    }catch{return false}
  })).then(ok=>{if(ok.includes(false)&&audio===ctx)voiceLoading=null;});
  return voiceLoading;
}
function announceDJ(key,miss=false){
  const clip=voiceBank.get(key);
  if(!clip || !toggles.sfx || ctx?.state!=="running")return false;
  if(miss)return !!playFx(clip,.42,1.24,missBus);
  if(speaking)speaking.stop();
  speaking=playFx(clip,key==="encourage"?.56:.68);
  return !!speaking;
}
async function decode(data) {
  const raw = Uint8Array.from(atob(data.split(",")[1]), (x) => x.charCodeAt(0));
  return ctx.decodeAudioData(raw.buffer);
}
// A failed first request does not mean the song has been removed.
// A slow download may continue as long as bytes keep arriving; only a stalled one is retried.
async function fetchTrackBytes(file,stop){
  const TRACK_STALL_MS=10000;
  let notFound=0;
  for(let i=0;i<2&&!stop?.aborted;i++){
    const controller=new AbortController(),cancel=()=>controller.abort();
    stop?.addEventListener("abort",cancel);
    let timer;
    const alive=()=>{clearTimeout(timer);timer=setTimeout(()=>controller.abort(),TRACK_STALL_MS);};
    try{
      alive();
      const response=await fetch(file,{cache:i?"reload":"default",signal:controller.signal});
      if(response.ok)return await readTrackBody(response,file,alive);
      if(response.status===404||response.status===410)notFound++;
    }catch{}finally{clearTimeout(timer);stop?.removeEventListener("abort",cancel);}
    if(!i&&!stop?.aborted)await new Promise(resolve=>setTimeout(resolve,420));
  }
  throw Error(notFound===2?"음원 파일 주소를 찾지 못했어요.":"음원 연결이 잠시 끊겼어요.");
}
async function readTrackBody(response,file,alive){
  if(!response.body?.getReader)return response.arrayBuffer();
  const total=+response.headers.get("content-length")||0,reader=response.body.getReader(),parts=[];
  let size=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    alive();parts.push(value);size+=value.length;
    showTrackProgress(file,size,total);
  }
  const bytes=new Uint8Array(size);
  let at=0;
  for(const part of parts){bytes.set(part,at);at+=part.length;}
  return bytes.buffer;
}
function showTrackProgress(file,size,total){
  const current=song===lesson?releaseLessonAudio:song;
  if(page!=="stage"||active||current?.file!==file)return;
  $("hint").textContent="음원 받는 중 "+(total>=size?Math.floor(size/total*100)+"%":(size/1048576).toFixed(1)+"MB");
}
const bufferJobs=new Map();
// Chart variants that use the same MP3 should not download or decode it twice.
const trackCacheKey=s=>s.file&&!s.audio?"file:"+s.file:s;
// 곡을 넘기거나 연주를 시작하면, 앞 곡의 받던 음원이 회선을 나눠 쓰지 않게 그만 받는다.
const trackLoads=new Map();
function dropTrackLoads(keep=null){
  const key=keep&&trackCacheKey(keep===lesson?releaseLessonAudio:keep);
  for(const [k,stop] of trackLoads)if(k!==key){trackLoads.delete(k);bufferJobs.delete(k);stop.abort();}
}
async function buffer(s) {
  if(s===lesson)return buffer(releaseLessonAudio);
  const key=trackCacheKey(s);
  let track=buffers.get(key);
  if(!track){
    let job=bufferJobs.get(key);
    if(!job){
      const stop=new AbortController();
      if(!s.audio)trackLoads.set(key,stop);
      job=(async()=>s.audio
        ?decode(s.audio)
        :ctx.decodeAudioData(await fetchTrackBytes(s.file,stop.signal)))()
        .finally(()=>{
          if(bufferJobs.get(key)===job)bufferJobs.delete(key);
          if(trackLoads.get(key)===stop)trackLoads.delete(key);
        });
      bufferJobs.set(key,job);
    }
    track=await job;
  }
  if(!s.audio&&Math.abs(track.duration-s.seconds)>.7)throw Error("음원 길이를 확인하세요.");
  buffers.delete(key);
  buffers.set(key,track);
  const playing=page==="stage"?trackCacheKey(song===lesson?releaseLessonAudio:song):null;
  for(const old of buffers.keys()){
    if(buffers.size<=2)break;
    if(old===key||old===playing)continue;
    buffers.delete(old);
  }
  return track;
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
      (s, i) => new Option(String(i + 1).padStart(2, "0") + "　" + s.title + (s.pending ? " · 미출시 트랙" : ""), i),
    ),
  );
  $("tracks").value = String(index);
}
const arrangedCache=new WeakMap();
function arrangedNotes(s,d,zone){
  const raw=s.charts[d]||[];
  let byDiff=arrangedCache.get(s);
  if(!byDiff){byDiff=new Map();arrangedCache.set(s,byDiff)}
  const current=byDiff.get(d);
  if(current&&current.raw===raw&&current.start===zone?.start&&current.end===zone?.end)return current.notes;
  const notes=G12MobileChart.arrange(s,raw,zone,d);
  byDiff.set(d,{raw,start:zone?.start,end:zone?.end,notes});
  return notes;
}
function refresh() {
  const s = selected();
  document.querySelector(".beat-settings").scrollTop = 0;
  if(!s.pending&&!s.charts[mode])mode="normal";
  $("arrange").textContent = String(Number($("tracks").value)+1).padStart(2,"0")+" · "+(s.id.startsWith("growing-idol") ? "타이틀곡 · " : s.id.startsWith("growing-band") ? "보너스 트랙 · " : "") + takeLabel(s);
  togglePanel("words", "lines", false);
  togglePanel("soundOptions", "soundPanel", false);
  $("words").hidden = !(s.lyrics?.length || s.lyricDraft?.length);
  $("detail").textContent = [s.genre, s.theme].filter(Boolean).join(" · ");
  renderCards();
  $("titleTrack").textContent = s.title;
  const pedalMode = $("pedalMode");
  pedalMode.hidden = !bassPedalSongs.has(s.baseId || s.id);
  pedalMode.textContent = s.pedal ? "페달 채보 · 오른쪽 Shift" : "기본 채보 · 페달 끔";
  pedalMode.setAttribute("aria-pressed", !!s.pedal);
  $("info").textContent = s.pending ? "미출시 트랙 · 음원 준비 중" : s.bpm + " BPM · " + Math.round(s.seconds) + "초";
  $("start").disabled = $("listen").disabled = Boolean(s.pending);
  $("start").textContent = s.pending ? "미출시 트랙" : "연주 시작 ▶";
  for (const d of Object.keys(levelNames)) {
    const count = document.createElement("small");
    $(d).hidden=!s.pending&&!s.charts[d];
    const spin=G12MobileChart.zone(s);
    count.textContent=s.pending?"미출시 트랙":"노트 "+arrangedNotes(s,d,spin).length+"개"+(s.localRanking||d==="hard"||d==="expert"?" · 기기 기록":"");
    $(d).disabled = Boolean(s.pending);
    $(d).replaceChildren(levelNames[d],count);
    if (d === "easy" && !s.pending && s.charts.easy) {
      const easyBest = best(s, "easy");
      const line = document.createElement("small");
      line.className = "beat-easy-best";
      line.textContent = easyBest > 0 ? "최고 " + easyBest.toLocaleString("ko-KR") + "점" : "최고 —";
      line.title = easyBest > 0 ? "이 기기의 쉬움 최고 점수" : "쉬움 개인 기록 없음";
      $(d).append(line);
    }
    $(d).setAttribute("aria-pressed", d === mode);
  }
  const high = s.pending ? 0 : best(s, mode);
  $("record").textContent = s.pending ? "미출시 트랙" :
    high ? "개인 최고　" + high.toLocaleString() + " 점" : "개인 기록 없음";
}
$("pedalMode").onclick = () => { usePedal = !usePedal; save("pedal-mode", usePedal?"1":"0"); refresh(); };
function pickTrack(i) {
  $("tracks").value = String(((i % songs.length) + songs.length) % songs.length);
  $("tracks").onchange();
}
function renderCards() {
  const cards = $("cards");
  const pos = +$("tracks").value;
  if (cards.childElementCount !== songs.length) {
    cards.replaceChildren(...songs.map(albumFlow.make));
  }
  [...cards.children].forEach((b, i) => {
    b.setAttribute("aria-pressed", i === pos);
    b.tabIndex = i === pos ? 0 : -1;
  });
  const current = cards.children[pos];
  $("jacket").src = albumFlow.cover(songs[pos]);
  if (cards.contains(document.activeElement)) current.focus({preventScroll:true});
  albumFlow.select(pos);
  $("order").textContent =
    String(pos + 1).padStart(2, "0") + "　/　" + songs.length;
  $("tracks").hidden = true;
}
// Some touch browsers suppress the synthetic click immediately after a swipe.
for (const [id, delta] of [
  ["prev", -1],
  ["next", 1],
]) {
  const arrow = $(id);
  const step = () => pickTrack(+$("tracks").value + delta);
  let handled = -Infinity;
  arrow.onpointerup = (e) => {
    if (e.pointerType !== "touch" || !e.isPrimary) return;
    const r = arrow.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      return;
    handled = e.timeStamp;
    step();
  };
  arrow.onclick = (e) => {
    if (!e.detail || e.timeStamp - handled > 500) step();
  };
}
$("words").onclick = () => {
  const s = selected();
  togglePanel("soundOptions", "soundPanel", false);
  togglePanel("words", "lines", $("lines").hidden);
  if ($("lines").hidden) return;
  $("lines").replaceChildren();
  for (const line of s.lyricDraft ?? s.lyrics ?? []) {
    if (line.section) {
      const h = document.createElement("h3");
      h.textContent = line.section;
      $("lines").append(h);
    }
    const l = document.createElement("p");
    l.textContent = Number.isFinite(line.t) ? line.t.toFixed(1) + "s　" + line.text : line.text;
    $("lines").append(l);
  }
};
function takeLabel(s) {
  if (s.pending) return "미출시 트랙";
  if (s.releaseAudio) return "정식 음원 · " + s.edition;
  if (s.sunoVocal) return "Suno 보컬 · " + (s.edition || "B 버전");
  return s.audio && !s.testTake
    ? "불러온 음원"
    : "테스트용 반주 · 정식 보컬 준비 중";
}
function togglePanel(button, id, open) {
  $(id).hidden = !open;
  $(button).setAttribute("aria-expanded", open);
  $(button).textContent =
    (open ? "▾ " : "▸ ") + (id === "lines" ? "가사 보기" : "소리·효과");
  if (open)
    requestAnimationFrame(() => $(id).scrollIntoView({ block: "nearest" }));
}
$("soundOptions").onclick = () => {
  togglePanel("words", "lines", false);
  togglePanel("soundOptions", "soundPanel", $("soundPanel").hidden);
};
function scores(bySong) {
  $("songScores").setAttribute("aria-pressed", bySong);
  $("sumScores").setAttribute("aria-pressed", !bySong);
  // 건반만·페달 채보 가운데 더 높은 기록을 보여 준다. 저장된 기록은 그대로 둔다.
  const rows=songs.filter(s=>!s.pending).map(base=>{
    const charts=[base,bassPedalSongs.get(base.id)].filter(Boolean).map(s=>extraLevels.get(s)||s);
    const levels=[...new Set(charts.flatMap(s=>Object.keys(s.charts)))];
    return {title:base.title,levels:levels.map(d=>[d,Math.max(...charts.filter(s=>s.charts[d]).map(s=>best(s,d)))])};
  });
  $("myScores").replaceChildren();
  if(!bySong){
    const total=rows.reduce((sum,s)=>sum+s.levels.reduce((n,[,score])=>n+score,0),0);
    const p=document.createElement("p");
    p.textContent="곡별·난이도별 최고 합계　"+total.toLocaleString()+"점";
    $("myScores").append(p);return;
  }
  for(const s of rows){
    const p=document.createElement("p");
    p.textContent=s.title+"　"+s.levels.map(([d,score])=>levelNames[d]+" "+score).join("　");
    $("myScores").append(p);
  }
}
$("history").onclick = () => {
  show("records");
  scores(false);
};
$("songScores").onclick = () => scores(true);
$("sumScores").onclick = () => scores(false);
const toggles = {
  music: read("music") !== "0",
  sfx: read("sfx") !== "0",
  shake: read("shake") === "1",
};
function syncToggles() {
  if (musicBus) {
    // Leave headroom for the MP3 (0 dBTP) and simultaneous key transients.
    musicBus.gain.setTargetAtTime(toggles.music ? .80*$("musicLevel").value/100 : 0,ctx.currentTime,.006);
    fxBus.gain.setTargetAtTime(toggles.sfx ? $("fxLevel").value/100 : 0,ctx.currentTime,.006);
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
    renderHeadphonePreset();
    if(key==="music"&&page==="select"){token++;silence();if(toggles.music)void requestAlbumPreview();}
  };
syncToggles();
previewEnabled=read("album-preview")!=="0";
syncPreviewButton();
usePedal = read("pedal-mode") !== "0";
populate();
syncLobbyBest();
$("tracks").onchange = () => {
  token++;
  silence();
  refresh();
  if(page==="select"&&previewEnabled)void requestAlbumPreview();
};
for (const d of Object.keys(levelNames))
  $(d).onclick = () => {
    mode = d;
    refresh();
  };
const HEADPHONE_SYNC = 150;
for (const id of ["speed", "volume", "sync", "musicLevel", "fxLevel"]) {
  const el = $(id);
  el.value = read(id) ?? el.value;
  el.oninput = () => {
    el.nextElementSibling.value =
      id === "speed"
        ? "×" + el.value
        : id === "sync"
          ? (+el.value > 0 ? "+" : "") + el.value + "ms"
          : el.value + "%";
    if (id === "speed") $("pausedSpeed").textContent = "노트 속도 ×" + el.value;
    if (gain && id === "volume") gain.gain.setTargetAtTime(el.value/100,ctx.currentTime,.006);
    if (id.endsWith("Level")) syncToggles();
    save(id, el.value);
    if (id === "sync") renderHeadphonePreset();
  };
  el.oninput();
}
/* 🎧 블루투스 이어폰 프리셋: 싱크 +150ms와 효과음 끄기를 한 번에 */
function renderHeadphonePreset() {
  const btn = $("btPreset");
  if (!btn) return;
  const on = +$("sync").value === HEADPHONE_SYNC && !toggles.sfx;
  btn.setAttribute("aria-pressed", String(on));
  $("btPresetState").textContent = on ? "+150ms 적용됨" : "+150ms · 효과음 끄기";
}
function setHeadphonePreset(on) {
  $("sync").value = on ? HEADPHONE_SYNC : 0;
  $("sync").oninput();
  toggles.sfx = !on;
  save("sfx", toggles.sfx ? "1" : "0");
  syncToggles();
  renderHeadphonePreset();
  warn(
    on
      ? "🎧 싱크 +150ms · 효과음 꺼짐. 그래도 늦으면 싱크를 +200~300ms까지 올려 보세요."
      : "싱크 0ms · 효과음 켜짐으로 되돌렸어요."
  );
}
$("btPreset").onclick = () =>
  setHeadphonePreset($("btPreset").getAttribute("aria-pressed") !== "true");
$("btReset").onclick = () => setHeadphonePreset(false);
renderHeadphonePreset();
$("keySample").onclick = async () => {
  const status=$("keySampleStatus");
  if(!toggles.sfx || +$("fxLevel").value===0 || +$("volume").value===0){
    status.textContent="효과음과 음량을 켠 뒤 눌러 주세요."; return;
  }
  try {
    await unlock();
    if(ctx.state!=="running") throw Error("Audio suspended");
    keyTick(3);
    status.textContent="연주 건반과 같은 소리예요.";
  } catch {
    status.textContent="소리를 재생하지 못했어요. 다시 눌러 주세요.";
  }
};
let djSampleIndex=0;
async function previewEffect(voice){
  const status=$("keySampleStatus");
  if(!toggles.sfx || +$("fxLevel").value===0 || +$("volume").value===0){
    status.textContent="효과음과 음량을 켠 뒤 눌러 주세요.";return;
  }
  try{
    await unlock();
    if(voice==="kick"){pedalKick();status.textContent="드럼 페달 킥";return;}
    if(!voice){
      scratchWheel(false);
      status.textContent="턴테이블 스크래치";
      return;
    }
    await preloadDJ();
    if(page!=="select" || $("soundPanel").hidden)return;
    const cue=DJAudio.keys[djSampleIndex%DJAudio.keys.length];
    if(!announceDJ(cue))throw Error("음성 로드 실패");
    djSampleIndex++;
    status.textContent=DJAudio.labels[cue];
  }catch{
    status.textContent="소리를 재생하지 못했어요. 다시 눌러 주세요.";
  }
}
$("kickSample").onclick=()=>previewEffect("kick");
$("scratchSample").onclick=()=>previewEffect(false);
$("djSample").onclick=()=>previewEffect(true);
function adjust(el, steps) {
  el.stepUp(+steps);
  el.oninput();
}
for (const b of document.querySelectorAll("[data-step]"))
  b.onclick = () =>
    adjust(b.parentElement.querySelector("input"), b.dataset.step);
for (const b of document.querySelectorAll("[data-speed]"))
  b.onclick = () => adjust($("speed"), b.dataset.speed);
$("choose").onclick = () => show("select");
$("tools").onclick = () => show("editor");
for (const el of document.querySelectorAll(".beat-pick"))
  el.onclick = () => show("select");
for (const el of document.querySelectorAll(".beat-back"))
  el.onclick = () => show("home");
function syncPreviewButton(){
  $("listen").setAttribute("aria-pressed",String(previewEnabled));
  $("listen").textContent=previewEnabled ? "■ 미리듣기 끄기" : "▷ 미리듣기 켜기";
}
async function requestAlbumPreview(wait=220){
  if(page!=="select"||!previewEnabled||document.hidden||!toggles.music||selected().pending)return;
  const mine=token;
  try{await unlock();if(mine===token&&page==="select"&&previewEnabled&&!document.hidden&&toggles.music)scheduleAlbumPreview(wait);}catch{/* A browser may require another user gesture; keep the preference. */}
}
function scheduleAlbumPreview(wait=220){
  clearTimeout(previewTimer);
  const mine=++token,s=selected();
  if(s.pending)return;
  dropTrackLoads(s);
  previewTimer=setTimeout(async()=>{
    clearTimeout(previewTimer);previewTimer=0;
    try{
      while(previewJob)await previewJob.catch(()=>{});
      if(mine!==token||page!=="select"||!previewEnabled||document.hidden||!toggles.music)return;
      const job=previewJob=buffer(s);
      let buf;
      try{buf=await job;}finally{if(previewJob===job)previewJob=null;}
      if(mine!==token||page!=="select"||!previewEnabled||document.hidden||ctx.state!=="running"||!toggles.music)return;
      const length=Math.min(60,buf.duration);
      const chorus=s.lyrics?.find(line=>/후렴|chorus/i.test(line.section||""))?.t ?? s.seconds*.25;
      const start=Math.max(0,Math.min(chorus-2,buf.duration-length));
      play(buf,ctx.currentTime,start,length);
      const node=source;
      node.onended=()=>{if(node===source)source=null;};
    }catch{if(mine===token)warn("미리듣기를 불러오지 못했어요. 다시 시도해 주세요.");}
  },wait);
}
$("listen").onclick=async()=>{
  previewEnabled=!previewEnabled;save("album-preview", previewEnabled ? "1" : "0");
  token++;silence();
  if(!previewEnabled){dropTrackLoads();return;}
  if(!toggles.music||!$("musicLevel").valueAsNumber||!$("volume").valueAsNumber)
    return warn("음악을 켜고 음량을 확인하세요.");
  await requestAlbumPreview(0);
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
  $("apply").value = Math.max(-400, Math.min(400, 5 * Math.round(median / 5)));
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
// 곡마다 잰 [한 박(초), 첫 박(초)]. 시작 전 드럼스틱 네 박자를 노래에 맞추는 데만 쓴다(채보·판정과 무관).
const songBeats = {
  "growing-idol": [.4407, .4], "this-is-the-way": [.606, .494], bell: [.441, .455], "first-smile": [.4622, .298],
  "no-dam-no-smoke": [.6171, .53], "growing-band": [.4496, .221], "stand-g": [.5436, .642], "dream-checkpoint": [.321, .159],
};
function countInPlan(s) {
  const beat = 60 / s.bpm, first = s.offset > 0 ? s.offset : 0;
  const known = songBeats[s.baseId || (s === pedalSong ? "this-is-the-way" : s.id)];
  // 불러온 곡은 적어 둔 첫 박을 쓰되, 전주가 긴 곡은 맨 앞 박으로 당긴다.
  return COUNT_IN.plan(...(known || [beat, first > 1.2 ? first % beat : first]));
}
const clock = (eventTs) => {
  const age=performance.now()-eventTs;
  return Beat.time(raw()-(eventTs>0&&age>=0&&age<=250?age/1000:0), +$("sync").value);
};
const difficulty = () => (song === lesson ? "easy" : mode);
const lengthSec = () => (song === lesson ? 9.25 : buffers.get(trackCacheKey(song)).duration);
const gradeLabels = { PERFECT: "Perfect", VERY_GOOD: "Very Good", GOOD: "Good", COOL: "Cool", BAD: "Bad", MISS: "Miss" };
const countLabels = [...$("counts").querySelectorAll("[data-count]")];
const comboMilestones = new Set([10, 25, 50, 100, 150, 200, 250, 300]);
let milestoneUntil = -Infinity;
let prevComboShown=0, holdJudgeUntil=-Infinity, wheelEndShown=false;
function resetComboEffects() {
  delete $("board").dataset.comboTier;
  $("cheer").hidden = true;
  $("cheer").textContent = "";
  $("cheer").getAnimations().forEach(a => a.cancel());
  milestoneUntil = -Infinity;
}
function feedback(grade, n, cleanTail) {
  lastGrade = clock();
  const j = $("judge");
  j.dataset.grade = grade;
  const deltaMs = pressTiming.get(n);
  if (grade !== "MISS" && deltaMs !== undefined) { timingSum += deltaMs; timingCount++; }
  // 롱노트는 시작 오차를 평균에만 반영하고, 판정 순간에는 일반 노트만 화살표로 보여준다.
  $("judge-timing").textContent =
    grade !== "MISS" && !n.duration && deltaMs !== undefined && Math.abs(deltaMs) > 12
      ? (deltaMs < 0 ? "◀ EARLY " + -deltaMs + "ms" : "LATE " + deltaMs + "ms ▶")
      : "";
  j.dataset.timing = grade !== "MISS" && !n.duration && deltaMs !== undefined ? deltaMs : "";
  if (grade === "MISS" && n.lane === 6 && song.pedal && !pedalHintShown) {
    pedalHintShown = true;
    warn("🦶 페달 노트는 맨 오른쪽 페달 패드(키보드 " + keyName(keys[6]) + ")로 밟아요. 어려우면 곡 선택에서 페달을 끌 수 있어요.");
  }
  if (grade !== "MISS" && n.lane === 6) {
    const pad = $("pedalPad");
    pad.classList.remove("beat-pedal-hit"); void pad.offsetWidth; pad.classList.add("beat-pedal-hit");
  }
  $("judge-hold").textContent = cleanTail ? "멋진데?" : n.duration && grade !== "MISS" ? "롱노트 성공!" : grade !== "MISS" && n.lane === 6 ? "페달 킥!" : "";
  $("judge-word").textContent = grade === "PERFECT" ? "PERFECT!" : gradeLabels[grade];
  const combo = run.stats().combo;
  const look = comboLook(combo);
  const cue = djCues.next(grade,combo);
  const voiced = (cleanTail && speakCleanHold()) || (cue ? announceDJ(cue,grade==="MISS") : false);
  const streak = $("judge-combo");
  streak.textContent = combo > 1 ? combo + " COMBO" : "";
  // #judge is hidden in CSS; the canvas reads this text and draws it. DOM
  // animations on the hidden node have no visual effect, so none are created.
  if (grade === "MISS") {
    hitFlashes.clear();
    resetComboEffects();
  } else {
    $("board").dataset.comboTier = look.tier;
    if (impactStrength[grade]) {
      // A single event at judgment, never on keydown or per hold tick.
      hitFlashes.delete(n.lane);
      hitFlashes.set(n.lane, { at:lastGrade, grade, release:!!n.duration });
      if (navigator.maxTouchPoints && hitFlashes.size>3)
        hitFlashes.delete(hitFlashes.keys().next().value);
    } else hitFlashes.delete(n.lane);
    if (cue || comboMilestones.has(combo)) {
      if (toggles.sfx && !voiced) ping(ctx.currentTime+.036, 880 + 110*look.tier, .028);
      const cheer = $("cheer");
      cheer.textContent = "✦  " + combo + " COMBO" + (cue ? " · " + DJAudio.labels[cue] : "  ✦");
      cheer.hidden = false;
      milestoneUntil = lastGrade + .98;
      cheer.getAnimations().forEach(a => a.cancel());
      if (!motionReduced.matches)
        cheer.animate([{scale:".88",opacity:".2"}, {scale:"1.05",opacity:1,offset:.26},
          {scale:"1",opacity:1,offset:.77}, {scale:"1",opacity:0}], {duration:980,easing:"ease-out"});
    }
  }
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
  if (grade !== "MISS" && n.duration && toggles.sfx) ping(ctx.currentTime,660,.023);
  holdJudgeUntil = n.duration ? lastGrade + .95 : -Infinity; // 롱노트 종료 판정은 한 번, 충분히 보이게 · 새 일반 판정은 기존 연장을 취소
}
let wheelZone=null;
function wheelTick(t) {
  const before = wheelZone ? wheelZone.count : 0;
  const hit = G12MobileChart.award(wheelZone,t,at=>run.awardSpin(at));
  if (hit && wheelZone && wheelZone.count > before) {
    const cheer = $("cheer");
    cheer.textContent = wheelZone.count >= 4 ? "🌀 스핀 완료! 4/4" : "🌀 스핀 " + wheelZone.count + "/4";
    cheer.hidden = false;
    milestoneUntil = clock() + .98;
    cheer.getAnimations().forEach(a => a.cancel());
    if (!motionReduced.matches)
      cheer.animate([{scale:".88",opacity:".2"}, {scale:"1.05",opacity:1,offset:.26},
        {scale:"1",opacity:1,offset:.77}, {scale:"1",opacity:0}], {duration:980,easing:"ease-out"});
  }
  return hit;
}
async function start(s, resuming = false) {
  if (s.pending) return;
  dropTrackLoads(s);
  show("stage");
  song = s;
  const sceneId = s.baseId || (s === pedalSong ? "this-is-the-way" : s.id);
  $("stage").dataset.scene = stageArt[sceneId] ? sceneId : "";
  $("sleeve").src = s.releaseAudio
    ? albumFlow.cover(s)
    : (stageArt[sceneId] || albumFlow.cover(s));
  $("take").textContent = takeLabel(s);
  $("finish").textContent = takeLabel(s);
  $("verse").textContent = "";
  $("paused").hidden = true;
  $("now").textContent = s.title;
  $("pedalPad").title = s.pedal ? "페달 노트 · "+keyName(keys[6]) : "이 채보에는 페달 노트가 없어요";
  $("run-meta").textContent = [s.pedal ? "페달" : "", levelNames[difficulty()], "BPM " + s.bpm, s.genre].filter(Boolean).join(" · ");
  $("lyric").textContent = $("coming").textContent = "";
  $("count").textContent = "♪";
  $("hint").textContent = "소리 준비 중";
  for (const id of ["judge-word","judge-combo","judge-hold"]) $(id).textContent = "";
  $("judge").style.opacity = "0";
  hudJudgeOp = -1;
  hitFlashes.clear();
  resetComboEffects();
  if (resuming) $("board").dataset.comboTier = comboLook(run.stats().combo).tier;
  if (!resuming) {
    djCues.reset();
    lighting.resetBudget();
    wheelZone=G12MobileChart.zone(s);
    const diff=difficulty();
    const chart=arrangedNotes(s,diff,wheelZone);
    run=Beat.create(chart,feedback,30/s.bpm);
    run.wheelZone=wheelZone;
    rankingRunId = crypto.randomUUID?.() || null;
    timingSum = 0; timingCount = 0;
    $("judge-timing").textContent = ""; $("judge").dataset.timing = "";
    frozen = 0;
    lastGrade = -5;
    prevComboShown=0; holdJudgeUntil=-Infinity; wheelEndShown=false;
    resetStageHud(run.stats());
    $("lane").width = 1;
  }

  const mine = token;
  try {
    await unlock();
    if (mine !== token) return;
    void preloadDJ();
    const buf = await buffer(s);
    if (mine !== token) return;
    Beat.validate(s, buf.duration);
    if (document.hidden || ctx.state !== "running")
      throw Error("화면과 오디오를 확인하세요.");
    // 곡 앞에서는 드럼스틱으로 네 박자를, 하던 곡을 이어 할 때는 전처럼 세 박자를 센다.
    countIn = frozen === 0 ? countInPlan(s) : null;
    const startAt = ctx.currentTime + (countIn ? .1 + countIn.lead : s === lesson ? 1.5 : 2.1);
    origin = startAt - frozen;
    if (frozen < lengthSec()) play(buf, startAt, frozen, lengthSec() - frozen);
    if (countIn) for (const node of COUNT_IN.schedule(ctx, toggles.music ? musicBus : fxBus, startAt, countIn)) {
      effects.add(node);
      node.onended = () => effects.delete(node);
    }
    const gap = (startAt - ctx.currentTime) / 3;
    if (!countIn) for (let i = 1; i <= 3; i++)
      ping(Math.max(ctx.currentTime, startAt - i * gap), i === 1 ? 900 : 670);
    active = true;
    resizeCanvas();
    frame();
  } catch (e) {
    if (mine !== token) return;
    // 이어 하기가 막혀도 하던 판은 버리지 않고 일시정지로 돌려놓는다.
    if (resuming) {
      pauseGame();
      warn("아직 이어 할 수 없어요. 「계속하기」를 다시 눌러 주세요. (" + e.message + ")");
      return;
    }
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
    : frozen === 0 ? "처음부터 네 박자를 세고 시작해요." : "다시 세 박자를 세고 이어져요.";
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
// An address bar or native gesture tip can briefly move focus without hiding the
// mobile page. The visibility event is the reliable background signal there.
addEventListener("blur", () => {
  if(page!=="stage"||document.hidden||!(navigator.maxTouchPoints>0||matchMedia("(pointer: coarse)").matches))interrupt();
});
addEventListener("pagehide", interrupt);
function resumeAlbumPreview(){if(page==="select"&&previewEnabled&&!source&&!previewTimer&&!document.hidden&&document.hasFocus())void requestAlbumPreview();}
document.addEventListener("visibilitychange", () => {
  if(document.hidden)interrupt();else resumeAlbumPreview();
});
addEventListener("focus",resumeAlbumPreview);
addEventListener("orientationchange", interrupt);
let sizeFrame=0;
function queueStageResize(){
  if(page!=="stage"||sizeFrame)return;
  sizeFrame=requestAnimationFrame(()=>{sizeFrame=0;if(page==="stage"){resizeCanvas();placeStageMessage();}});
}
addEventListener("resize",queueStageResize);
// Observe actual board geometry, not every address-bar/visual-viewport scroll.
if(typeof ResizeObserver==="function")new ResizeObserver(queueStageResize).observe($("board"));
function results() {
  const { score, accuracy, counts, peak, rank, bonus, spinBonus, rankPeak } = run.stats(),
    d = difficulty(),
    old = best(song, d);
  show("result");
  // S등급 컷은 엔진 rank 기준(노트당 평균 95점)과 같은 값으로 남은 점수만 환산해 보여준다.
  const notePoints = score - bonus, totalNotes = Math.max(1, run.notes.length);
  const sGap = Math.max(0, Math.ceil(95 * totalNotes - notePoints));
  // 낮은 판정부터 PERFECT로 바꿨을 때 S등급에 필요한 최소 개수
  let sNeed = 0, sLeft = sGap;
  for (const [name, gain] of [["MISS",100],["BAD",60],["COOL",45],["GOOD",30],["VERY_GOOD",15]]) {
    const n = Math.min(counts[name], Math.ceil(Math.max(0, sLeft) / gain));
    sNeed += n; sLeft -= n * gain;
  }
  $("summary").textContent =
    song.title + "　/　" + levelNames[d] +
    (rank === "S" ? " · S등급 달성!" : sGap <= 0 ? " · S등급까지 1점도 안 남았어요!" : " · S등급까지 " + sGap.toLocaleString() + "점(PERFECT로 바꿔야 할 판정 적어도 " + sNeed + "개)");
  const bar = $("scoreBar"), holdPts = bonus - spinBonus;
  bar.replaceChildren(...[["sb-note", notePoints], ["sb-hold", holdPts], ["sb-spin", spinBonus]]
    .filter(([, v]) => v > 0)
    .map(([cls, v]) => { const seg = document.createElement("i"); seg.className = cls; seg.style.flexGrow = v; return seg; }));
  bar.setAttribute("aria-label",
    "점수 구성: 일반 " + notePoints.toLocaleString() + "점, 롱노트 틱 " + holdPts.toLocaleString() +
    "점, 스핀 " + spinBonus.toLocaleString() + "점");
  const badge = document.createElement("span");
  badge.textContent = rank;
  $("points").replaceChildren(badge, score.toLocaleString() + " 점");
  if (!motionReduced.matches) {
    $("points").animate([{opacity:0,scale:".8"},{opacity:1,scale:"1.075",offset:.58},{scale:"1"}], {duration:640,easing:"ease-out"});
    $("result-sparks").animate([{opacity:0,scale:".66"},{opacity:.75,offset:.3},{opacity:0,scale:"1.15"}], {duration:1060,easing:"ease-out"});
  }
  $("holdBonus").textContent = "롱노트 +" + (bonus-spinBonus) + "점 · 휠 보너스 +" + spinBonus + "점"+(song.localRanking||d==="hard"||d==="expert"?" · 기기 기록만 저장":"");
  $("grades").replaceChildren(
    ...Object.entries({
      ...counts,
      정확도: accuracy.toFixed(2) + "%",
      "최대 콤보": peak,
    }).map(([name, n]) => {
      const line = document.createElement("div");
      const value = document.createElement("b");
      value.textContent = n;
      line.append(gradeLabels[name] || name, value);
      return line;
    }),
  );
  if (!motionReduced.matches)
    [...$("grades").children].forEach((el,i)=>el.animate([{opacity:.2,transform:"translateY(7px)"},{opacity:1,transform:"translateY(0)"}],{duration:340,delay:i*40,fill:"backwards"}));
  const stored = score <= old || save(recordKey(song, d), score);
  if (score > old && song !== lesson) raiseLobbyBest(score);
  const avgMs = timingCount >= 8 ? Math.round(timingSum / timingCount) : null;
  const timingText = avgMs === null ? ""
    : Math.abs(avgMs) >= 15
      ? " · 평균 " + (avgMs < 0 ? "−" + -avgMs : "+" + avgMs) + "ms " + (avgMs < 0 ? "빠름" : "느림") + " → 싱크 보정 추천"
      : " · 평균 " + (avgMs < 0 ? "−" + -avgMs : "+" + avgMs) + "ms · 박자 안정적";
  $("best").textContent =
    (old > 0 && score > old ? "내 최고 +" + (score - old).toLocaleString() + "점 경신!　"
      : old === 0 && score > 0 ? "첫 기록 등록!　"
      : old > score ? "내 최고까지 −" + (old - score).toLocaleString() + "점　" : "") +
    "개인 최고 " +
    Math.max(score, old).toLocaleString() +
    " 점" +
    timingText +
    (stored ? "" : " · 이번 창에서만 유지");
  document.querySelector("#result .beat-pick").textContent =
    song === lesson ? "곡 선택으로" : "다른 곡";
  document.dispatchEvent(new CustomEvent("ez2g:result", {detail:{
    song, difficulty:d, score, counts:{...counts}, bonus:bonus-spinBonus, combo:rankPeak, runId:rankingRunId,
  }}));
}
const canvas = $("lane"),
  g = canvas.getContext("2d");
let w, h;
let padBounds=[];
function cachePadBounds(){
  padBounds=pads.map(p=>{const b=p.getBoundingClientRect();return [b.left,b.right]});
  // 노트가 떨어지는 줄을 실제 버튼 줄과 맞춘다.
  setLaneEdges(padBounds,canvas.getBoundingClientRect());
}
function resizeCanvas() {
  cachePadBounds();
  lighting.resize();
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  const compact=w<550||matchMedia("(pointer: coarse)").matches;
  const scale=Math.min(navigator.hardwareConcurrency<=4?1.125:compact?1.25:1.75,devicePixelRatio);
  const pxW=Math.floor(w*scale),pxH=Math.floor(h*scale);
  if(canvas.width!==pxW)canvas.width=pxW;
  if(canvas.height!==pxH)canvas.height=pxH;
  if (w && h) g.setTransform(canvas.width/w, 0, 0, canvas.height/h, 0, 0);
}
let holdLights=0;
const holdPulses=new Float32Array(pads.length);
function updateHoldLights(t){
  let next=0;
  holdPulses.fill(0);
  for(let i=run.first;i<run.notes.length;i++){
    const n=run.notes[i];
    if(n.time>t+.14)break;
    if(n.state==="held"&&run.down.has(n.lane)){
      next|=1<<n.lane;
      const age=Math.max(0,t-(n.lastComboAt??n.time));
      holdPulses[n.lane]=Math.max(0,1-age/.19)**1.65;
    }
  }
  if(next!==holdLights){
    for(let i=0;i<pads.length;i++)
      if((next^holdLights)&(1<<i))pads[i].classList.toggle("beat-sustain",!!(next&(1<<i)));
    holdLights=next;
  }
  return next;
}
function readMusicKick(){
  if(!analyser||!bins||motionReduced.matches)return 0;
  analyser.getByteFrequencyData(bins);
  const bass=Math.max(bins[1],bins[2],bins[3])/255;
  const edge=Math.max(0,bass-previousBass);
  previousBass+=(bass-previousBass)*.21;
  kickGlow=Math.max(kickGlow*.80,Math.min(1,edge*5.1));
  return kickGlow;
}
// Avoid replacing unchanged text nodes on every animation frame.
const hudEls = Object.create(null);
function writeHud(id, value) {
  const el = hudEls[id] || (hudEls[id] = $(id)), text = String(value);
  if (el.textContent !== text) el.textContent = text;
}
let renderedScore=-1;
// Quantized last-written values so per-frame decoration updates do not touch
// the DOM (style recalc / layout) on every frame.
let hudPower=-99, hudSweep=-999, hudRotate=-999, hudJudgeOp=-1, hudFill=-1, hudProgress=-1;
function resetStageHud({gauge, peak, counts}) {
  // Reset before the audio loads; resume keeps the same song's HUD.
  hudPower = -99;
  hudSweep = hudRotate = -999;
  hudFill = hudProgress = -1;
  renderedScore = -1;
  $("sky").style.removeProperty("--power");
  $("stage-fan").style.removeProperty("--sweep");
  $("vinyl").firstElementChild.style.rotate = "0deg";
  $("lyric").style.setProperty("--fill", "0%");
  $("elapsed").value = 0;
  $("meter").value = gauge;
  writeHud("score", "0000000");
  writeHud("combo", "0 COMBO");
  writeHud("energy", gauge + "%");
  writeHud("pk", "최대 " + peak);
  writeHud("miss-total", "MISS " + counts.MISS);
  for (const label of countLabels)
    label.lastElementChild.textContent = String(counts[label.dataset.count]);
}
function frame(stamp) {
  if (!active) return;
  lighting.observeFrame(stamp);
  const r = raw(),
    t = Beat.time(r, +$("sync").value),
    wait = frozen - r;
  run.tick(t);
  const sustained=updateHoldLights(t);
  if (r > lengthSec() + 0.42) return results();
  const { score, combo, gauge, peak, counts } = run.stats();
  // 롱노트 틱(반박마다 콤보 증가)에 판정 표시를 새로 제시한다. 점수·콤보 산식은 엔진 그대로.
  if (combo > prevComboShown && sustained && lastGrade < t - .05) {
    for (let i = run.first; i < run.notes.length; i++) {
      const hn = run.notes[i];
      if (hn.time > t + .14) break;
      if (hn.state === "held" && run.down.has(hn.lane)) {
        lastGrade = t; holdJudgeUntil = t + .5;
        const j = $("judge"); j.dataset.grade = hn.grade || "PERFECT";
        $("judge-word").textContent = hn.grade === "PERFECT" ? "PERFECT!" : gradeLabels[hn.grade] || "Perfect";
        $("judge-hold").textContent = "롱노트 틱 " + (hn.comboTicks || 0);
        $("judge-combo").textContent = combo > 1 ? combo + " COMBO" : "";
        j.dataset.timing = ""; $("judge-timing").textContent = "";
        hitFlashes.set(hn.lane, { at: t, grade: hn.grade || "PERFECT", release: true });
        break;
      }
    }
  }
  prevComboShown = combo;
  // 스크래치(휠) 롱 구간 종료 판정을 한 번 제시한다(표시만, 점수 무변경).
  if (wheelZone && !wheelEndShown && t >= wheelZone.end) {
    wheelEndShown = true;
    lastGrade = t; holdJudgeUntil = t + .95;
    const j = $("judge");
    j.dataset.grade = wheelZone.count >= 4 ? "PERFECT" : wheelZone.count >= 2 ? "GOOD" : "MISS";
    $("judge-word").textContent = wheelZone.count >= 4 ? "PERFECT!" : wheelZone.count >= 2 ? "Good" : "Miss";
    $("judge-hold").textContent = "스핀 종료 " + wheelZone.count + "/4";
    $("judge-combo").textContent = combo > 1 ? combo + " COMBO" : "";
    j.dataset.timing = ""; $("judge-timing").textContent = "";
  }
  const { phase } = beatFrame(song, t);
  const power = Math.round((0.34 + .065 * comboLook(combo).tier +
      (motionReduced.matches ? 0 : .14 * Math.cos(phase * Math.PI * 2))) * 25) / 25;
  if (power !== hudPower) { hudPower = power; $("sky").style.setProperty("--power", power); }
  const rotate = motionReduced.matches ? 0 : Math.round(Math.max(0,r)*96/6)*6;
  if (rotate !== hudRotate) { hudRotate = rotate; $("vinyl").firstElementChild.style.rotate = rotate + "deg"; }
  writeHud("pk", "최대 " + peak);
  writeHud("miss-total", "MISS " + counts.MISS);
  const sweep = motionReduced.matches ? 0 : Math.round(Math.sin(t*.93)*12)*2;
  if (sweep !== hudSweep) { hudSweep = sweep; $("stage-fan").style.setProperty("--sweep", sweep + "deg"); }
  for (const label of countLabels) {
    const el = label.lastElementChild;
    const value = String(counts[label.dataset.count]);
    if (el.textContent !== value) el.textContent = value;
  }
  if ($("meter").value !== gauge) $("meter").value = gauge;
  writeHud("energy", gauge + "%");
  const idx = song.lyrics?.findIndex((line) => line.t > t);
  const line = song.lyrics?.[idx === -1 ? song.lyrics.length - 1 : idx - 1];
  const next = song.lyrics?.[idx];
  const current =
    line?.text || (song === lesson ? "노란 선에 맞춰요" : song.title);
  if ($("lyric").textContent !== current) {
    $("lyric").textContent = current;
    hudFill = -1;
    const verse = song.lyrics
      ?.slice(0, idx === -1 ? undefined : idx)
      .reverse()
      .find((x) => x.section)?.section;
    $("verse").textContent =
      (song.sunoVocal || (song.audio && !song.testTake) ? "" : "테스트용　") + (verse || "INTRO");
  }
  const percent = line
    ? Math.max(
        0,
        Math.min(
          1,
          (t - line.t) / Math.max(0.1, (next?.t ?? lengthSec()) - line.t),
        ),
      ) * 100
    : 0;
  const pct = Math.round(percent), lyricEl = $("lyric");
  if (hudFill < 0 || Math.abs(pct - hudFill) >= 3) { hudFill = pct; lyricEl.style.setProperty("--fill", pct + "%"); }
  writeHud("coming", next ? "다음  ·  " + next.text : "");
  const progress=$("elapsed"), nextProgress=Math.max(0,Math.min(1,r/lengthSec()));
  if(Math.abs(nextProgress-hudProgress)>=.006){hudProgress=nextProgress;progress.value=nextProgress;}
  if(score!==renderedScore){renderedScore=score;writeHud("score", score.toLocaleString("ko-KR"));}
  writeHud("combo", combo + " COMBO");
  if (t >= milestoneUntil && !$("cheer").hidden) $("cheer").hidden = true;
  if (countIn) {
    (countView ??= COUNT_IN.view($("board"), "준비")).show(countIn, t, motionReduced.matches);
    if (t >= countIn.first) countIn = null;
  }
  writeHud("count", wait > 0 && frozen > 0
      ? Math.min(3, Math.ceil(wait / (song === lesson ? 0.5 : 0.7)))
      : "");
  let hint =
    song === lesson
      ? t < 2.6
        ? "선에 닿을 때 "+keyName(keys[1])+" → "+keyName(keys[3])+" 톡!"
        : t < 4.85
          ? keyName(keys[4])+" 키를 끝까지 꾹"
          : t < 6
            ? "왼쪽 판을 밀어요 · "+keyName(keys[0])
            : t < 7
              ? "D와 K를 동시에"
              : "F를 누르며 판을 밀어요"
      : wait > 0
        ? (song.pedal ? "맨 오른쪽 페달 · 키보드 "+keyName(keys[6]) : "왼쪽 판은 탭·밀기 · 긴 막대는 꾹")
        : "";
  if (sustained)
    hint = "꾹!　끝까지 누르세요";
  if (wheelZone) {
    if (t>=wheelZone.start&&t<wheelZone.end) hint="스핀~~~ "+wheelZone.count+"/4 · 판을 문지르거나 Space 연타";
    else if (t>=wheelZone.start-.85&&t<wheelZone.start) hint="스핀~~~ 곧 시작 · 왼쪽 휠";
    else if (t>=wheelZone.end&&t<wheelZone.end+.55) hint="스핀~~~ 끝 · "+wheelZone.count+"/4";
  }
  writeHud("hint", hint);
  const judgeEl = $("judge");
  const judgeOpacity = Math.round(Math.max(0, Math.min(1, (Math.max(lastGrade + 0.42, holdJudgeUntil) - t) * 7)) * 20) / 20;
  if (judgeOpacity !== hudJudgeOp) { hudJudgeOp = judgeOpacity; judgeEl.style.opacity = judgeOpacity; }
  const contact=G12Festival.wheelContact(wheelZone,t,pressed);
  const wheelPulse=contact&&!motionReduced.matches?Math.max(0,1-(t-wheelSparkAt)/.25):0;
  const glow=contact?"1":"0", disc=$("vinyl");
  if((disc.style.getPropertyValue("--scratch-glow")||"0")!==glow)disc.style.setProperty("--scratch-glow",glow);
  paint(t, run, song, w, h, g, pressed, +$("speed").value, hitFlashes, motionReduced.matches, Math.max(frozen,r), readMusicKick(), sustained, holdPulses, Math.min(1,wheelPulse));
  raf = requestAnimationFrame(frame);
}
const allowedCodes=["Space","ShiftLeft","ShiftRight",..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(k=>"Key"+k),..."0123456789".split("").map(k=>"Digit"+k),..."0123456789".split("").map(k=>"Numpad"+k), "Comma","Period","Slash","Semicolon","Quote","BracketLeft","BracketRight","Minus","Equal"];
const keyName=code=>({Space:"SPACE",ShiftLeft:"왼쪽 Shift",ShiftRight:"오른쪽 Shift",Comma:",",Period:".",Slash:"/",Semicolon:";",Quote:"'",BracketLeft:"[",BracketRight:"]",Minus:"-",Equal:"="}[code]||code.replace(/^(Key|Digit)/,"").replace(/^Numpad/,"숫자패드 "));
const keyRoles=["휠","건반 1","건반 2","건반 3","건반 4","건반 5","페달"];
function validKeys(list){return Array.isArray(list)&&list.length===7&&new Set(list).size===7&&list.every(code=>allowedCodes.includes(code));}
function paintKeys(){
  $("gameKeySummary").textContent=keys.map(keyName).join(" · ");
  $("stageKeySummary").textContent=keys.map(keyName).join(" · ");
  pads.forEach((pad,i)=>{const badge=pad.querySelector(".beat-pc, .cap");if(badge)badge.textContent=(i===0?"↔ ":"")+keyName(keys[i]);});
  $("pedalPad").setAttribute("aria-label","페달 · "+keyName(keys[6]));
  $("keyFields").querySelectorAll("select").forEach((field,i)=>field.value=keys[i]);
}
function initKeySettings(){
  try{const saved=JSON.parse(read("key-map-v1")||"null");if(validKeys(saved))keys.splice(0,7,...saved);}catch{}
  $("keyFields").replaceChildren(...keyRoles.map((role,i)=>{
    const label=document.createElement("label"),field=document.createElement("select");
    label.append(role+" ",field);
    field.replaceChildren(...allowedCodes.map(code=>new Option(keyName(code),code)));
    field.onchange=()=>{
      const proposed=keys.slice();proposed[i]=field.value;
      if(!validKeys(proposed)){$("keyStatus").textContent="이미 사용 중인 키예요. 다른 키를 선택해 주세요.";paintKeys();return;}
      keys.splice(0,7,...proposed);paintKeys();$("keyStatus").textContent=save("key-map-v1",JSON.stringify(keys))?"키 설정을 저장했어요.":"이번 접속에서만 적용됐어요.";
    };
    return label;
  }));
  $("keysReset").onclick=()=>{keys.splice(0,7,...defaultKeys);paintKeys();save("key-map-v1",JSON.stringify(keys));$("keyStatus").textContent="기본 키로 되돌렸어요.";};
  paintKeys();
}
initKeySettings();
function input(id,l,eventTs) {
  if(!active)return;
  const owners=pressed.get(l);
  if(owners){owners.add(id);return;}
  pressed.set(l,new Set([id]));
  const t=clock(eventTs);
  pads[l].classList.add("beat-lit");
  if(l===0){
    const spinning=!!wheelZone&&t>=wheelZone.start&&t<wheelZone.end;
    spinWheel(105);scratchWheel(false,false,t,spinning);
    if(typeof id==="string"?wheelTick(t):wheelZone&&t>=wheelZone.start&&t<wheelZone.end)return;
  }else if(l===6)pedalKick();
  else keyTick(l);
  if(l!==6||song.pedal){
    let cand=null,candDiff=Infinity;
    for(let i=run.first||0;i<(run.notes?.length||0)&&run.notes[i].time<=t+.135;i++){
      const n=run.notes[i];
      if(n.lane!==l||n.state!=="new")continue;
      const d=Math.abs(n.time-t);
      if(d<=.135&&d<candDiff){candDiff=d;cand=n;}
    }
    if(cand)pressTiming.set(cand,Math.round((t-cand.time)*1000));
    run.press(l,t);
  }
}
function lift(id,eventTs) {
  for(const [l,owners] of pressed){
    if(!owners.delete(id))continue;
    if(owners.size)return;
    pressed.delete(l);
    pads[l].classList.remove("beat-lit","beat-sustain");
    holdLights&=~(1<<l);
    if(active&&l&&(l!==6||song.pedal))run.release(l,clock(eventTs));
    return;
  }
}
const board=$("board");
board.onpointerdown=(e)=>{
  if(!active||e.button!==0)return;
  e.preventDefault();
  let l=padBounds.findIndex(([left,right])=>e.clientX>=left&&e.clientX<right);
  if(l<0&&!padBounds.length){cachePadBounds();l=padBounds.findIndex(([left,right])=>e.clientX>=left&&e.clientX<right)}
  if(l<0)return;
  if(e.isTrusted){try{board.setPointerCapture(e.pointerId)}catch{}}
  const ownWheel=l===0&&!pressed.has(0);
  pointers.set(e.pointerId,{lane:l,x:e.clientX,y:e.clientY,last:clock(e.timeStamp),ownWheel});
  input(e.pointerId,l,e.timeStamp);
};
board.onpointermove=(e)=>{
  const p=pointers.get(e.pointerId);
  if(!active||!p?.ownWheel)return;
  const t=clock(e.timeStamp);
  const reverse=Math.abs(e.clientX-p.x)>=Math.abs(e.clientY-p.y)?e.clientX<p.x:e.clientY<p.y;
  if(Beat.stroke(p,e.clientX,e.clientY,t)){
    const spinning=wheelTick(t);
    if(!spinning)run.press(0,t);
    spinWheel(reverse?-55:55);scratchWheel(reverse,true,t,spinning);
  }
};
board.onpointerup=board.onpointercancel=board.onlostpointercapture=(e)=>{
  if(pointers.delete(e.pointerId))lift(e.pointerId,e.timeStamp);
};
addEventListener("keydown", (e) => {
  if(e.target instanceof Element && e.target.closest("input, select, textarea, [contenteditable=true]")) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const l = keys.indexOf(e.code);
  const direction = { ArrowUp: 1, ArrowDown: -1 }[e.code];
  if (
    (page === "home" || page === "select") &&
    !e.target.matches("input, select, textarea")
  ) {
    if (e.code === "Enter" && !e.target.matches("button")) {
      e.preventDefault();
      if (!e.repeat) $(page === "home" ? "choose" : "start").click();
    } else if (page === "select" && direction) {
      e.preventDefault();
      pickTrack(+$("tracks").value - direction);
    } else if (
      page === "select" &&
      ["ArrowLeft", "ArrowRight"].includes(e.code)
    ) {
      e.preventDefault();
      if ($("cards").contains(e.target)) pickTrack(+$("tracks").value + (e.code === "ArrowLeft" ? -1 : 1));
      else {
        const levels=Object.keys(levelNames).filter(d=>!$(d).hidden&&!$(d).disabled);
        const step=e.code==="ArrowLeft"?-1:1;
        if(levels.length)$(levels[Math.max(0,Math.min(levels.length-1,levels.indexOf(mode)+step))]).click();
      }
    }
  } else if (page === "stage" && active && direction) {
    e.preventDefault();
    if (!e.repeat) {
      adjust($("speed"), direction);
      warn($("pausedSpeed").textContent);
      clearTimeout(timeout);
      timeout = setTimeout(hideMessage, 700);
    }
  } else if (page === "stage" && active && (l >= 0 || e.code === "Escape")) {
    e.preventDefault();
    if (e.repeat) {
      if(l===0){const t=clock(e.timeStamp);if(wheelTick(t)&&t-wheelSparkAt>=.058){spinWheel(65);scratchWheel(false,false,t,true);}}
      return;
    }
    if (l < 0) pauseGame();
    else input(e.code,l,e.timeStamp);
  } else if (page === "calibration" && l === 0) {
    e.preventDefault();
    if (!e.repeat) tapSync();
  } else if (page === "editor" && l >= 0 && l < 6 && !e.repeat) recordNote(e, l);
});
addEventListener("keyup", (e) => lift(e.code,e.timeStamp));
