(function(global){
  'use strict';

  let ctx = null;
  let musicBus = null;
  let sfxBus = null;
  let loop = null;
  let cookingTimer = null;
  let resumePromise = null;
  let resumeGeneration = 0;
  let playing = false;
  let titlePlaying = false;
  let music = true;
  let sound = true;
  let beat = 0;
  let musicNodes = [];
  let cookingNodes = [];
  let sfxNodes = [];
  let cooking = { count: 0, heat: 0 };
  let unlockBound = false;
  let musicGeneration = 0;
  let selectedTrack = 0;
  let activeTrack = -1;

  const root = global.document;
  const AudioContextCtor = global.AudioContext || global.webkitAudioContext;
  const MUSIC_VOLUME = 0.34;
  const TRACK_PATHS = [
    'assets/audio/Dentaneosuchus-Hunt.mp3',
    'assets/audio/Morning.mp3',
    'assets/audio/Sergios-Magic-Dustbin.mp3',
    'assets/audio/Evening.mp3'
  ];
  const SFX_PATHS = {
    pour: 'assets/audio/sfx-batter-pour.mp3',
    sizzle: 'assets/audio/sfx-grill-sizzle.mp3',
    fill: 'assets/audio/sfx-filling.mp3',
    flip: 'assets/audio/sfx-flip.mp3',
    place: 'assets/audio/sfx-place-tray.mp3',
    sale: 'assets/audio/sfx-sale.mp3',
    love: 'assets/audio/voice-happy.mp3',
    thanks: 'assets/audio/voice-thanks.mp3'
  };
  const SFX_LEVELS = { pour: 0.75, sizzle: 0.16, fill: 0.78, flip: 0.78, place: 0.78, sale: 0.78, love: 0.9, thanks: 0.9 };

  // 2026-12-22 배경음악 4곡(약 16MB)을 시작부터 다 받으면 그림이 늦게 떠서, 음악은 메타데이터만 먼저 받고 재생할 때 받는다.
  function createAudio(src, looped, preload){
    if(typeof global.Audio !== 'function') return null;
    try{
      const element = new global.Audio(src);
      element.preload = preload || 'auto';
      element.loop = !!looped;
      element.playsInline = true;
      element.volume = 1;
      return element;
    }catch(ignore){ return null; }
  }
  const musicElements = TRACK_PATHS.map(function(src){ return createAudio(src, true, 'metadata'); });
  const sfxElements = Object.keys(SFX_PATHS).reduce(function(out, key){
    out[key] = createAudio(SFX_PATHS[key], key === 'sizzle');
    return out;
  }, Object.create(null));
  const musicMediaNodes = [];
  const sfxMediaNodes = Object.create(null);

  function now(){ return ctx ? ctx.currentTime : 0; }
  function visible(){ return !root || !root.hidden; }
  function running(){ return !!ctx && ctx.state === 'running'; }
  function hasFileMusic(){ return musicElements.length === TRACK_PATHS.length && musicElements.every(Boolean); }
  function hasFileSfx(name){ return !!sfxElements[name]; }
  function mediaNode(element, bus, initialGain){
    if(!element || !ctx || !bus || typeof ctx.createMediaElementSource !== 'function') return null;
    if(element.__bungeoAudioNode) return element.__bungeoAudioNode;
    try{
      const source = ctx.createMediaElementSource(element);
      const gain = ctx.createGain();
      gain.gain.value = initialGain;
      source.connect(gain).connect(bus);
      const node = { source: source, gain: gain, element: element };
      element.__bungeoAudioNode = node;
      // Before the graph exists, fallback muting can set element.volume to 0.
      // Restore it once wired; the gain node and bus now control loudness.
      element.volume = 1;
      return node;
    }catch(ignore){ return null; }
  }
  function wireMediaElements(){
    if(!ctx || !musicBus || !sfxBus) return;
    musicElements.forEach(function(element, index){
      if(!element) return;
      musicMediaNodes[index] = mediaNode(element, musicBus, 0);
    });
    Object.keys(sfxElements).forEach(function(key){
      const element = sfxElements[key];
      if(!element) return;
      sfxMediaNodes[key] = mediaNode(element, sfxBus, SFX_LEVELS[key] || 1);
    });
  }
  function connectBuses(){
    if(!ctx) return;
    if(!musicBus){
      musicBus = ctx.createGain();
      musicBus.gain.value = 0;
      musicBus.connect(ctx.destination);
    }
    if(!sfxBus){
      sfxBus = ctx.createGain();
      sfxBus.gain.value = sound ? 1 : 0;
      sfxBus.connect(ctx.destination);
    }
    wireMediaElements();
  }
  function setBusGain(bus, value){
    if(!bus || !ctx) return;
    try { bus.gain.cancelScheduledValues(now()); bus.gain.setValueAtTime(value, now()); }
    catch(ignore) { try { bus.gain.value = value; } catch(ignore2) {} }
  }
  function musicAllowed(){ return (playing || titlePlaying) && music && visible() && (running() || hasFileMusic()); }
  function disconnectNode(item){
    if(!item) return;
    try { (item.source || item.osc).disconnect(); } catch(ignore) {}
    try { if(item.filter) item.filter.disconnect(); } catch(ignore2) {}
    try { item.gain.disconnect(); } catch(ignore3) {}
  }
  function removeNode(item){
    if(!item || !item.list) return;
    const list = item.list, index = list.indexOf(item);
    if(index !== -1) list.splice(index, 1);
    if(item.endedHandler){
      const source = item.source || item.osc;
      try {
        if(source && typeof source.removeEventListener === 'function') source.removeEventListener('ended', item.endedHandler);
        else if(source && source.onended === item.endedHandler) source.onended = null;
      } catch(ignore) {}
      item.endedHandler = null;
    }
    item.list = null;
  }
  function stopNode(item){
    if(!item) return;
    try { (item.source || item.osc).stop(Math.max(now(), item.stopAt || now())); } catch(ignore) {}
    removeNode(item);
    disconnectNode(item);
  }
  function stopNodes(nodes){
    nodes.slice().forEach(stopNode);
    nodes.length = 0;
  }
  function rampMediaGain(node, value, duration){
    if(!node || !node.gain || !ctx) return false;
    const param = node.gain.gain;
    try{
      param.cancelScheduledValues(now());
      param.setValueAtTime(param.value, now());
      if(duration > 0 && typeof param.linearRampToValueAtTime === 'function') param.linearRampToValueAtTime(value, now() + duration);
      else param.setValueAtTime(value, now());
      return true;
    }catch(ignore){ return false; }
  }
  function setTrackGain(index, value, duration){
    const element = musicElements[index];
    if(!element) return;
    const node = musicMediaNodes[index] || element.__bungeoAudioNode;
    if(node && rampMediaGain(node, value, duration || 0)) return;
    try { element.volume = Math.max(0, Math.min(1, value * MUSIC_VOLUME)); } catch(ignore) {}
  }
  function setSfxGain(name, value){
    const element = sfxElements[name];
    if(!element) return;
    const level = sound ? Math.max(0, Math.min(1, value)) : 0;
    const node = sfxMediaNodes[name] || element.__bungeoAudioNode;
    if(node){ rampMediaGain(node, level, 0); return; }
    try { element.volume = level; } catch(ignore) {}
  }
  function safePlay(element){
    if(!element || typeof element.play !== 'function') return false;
    try{
      const result = element.play();
      if(result && typeof result.catch === 'function') result.catch(function(){});
      return true;
    }catch(ignore){ return false; }
  }
  function stopFileMusic(){
    musicElements.forEach(function(element, index){
      if(!element) return;
      try { element.pause(); } catch(ignore) {}
      setTrackGain(index, 0, 0);
    });
    setBusGain(musicBus, 0);
  }
  function playFileMusic(){
    if(!hasFileMusic()) return false;
    const index = Math.max(0, Math.min(TRACK_PATHS.length - 1, selectedTrack));
    const next = musicElements[index];
    if(!next) return false;
    setBusGain(musicBus, MUSIC_VOLUME);
    if(activeTrack !== index){
      const previous = activeTrack;
      if(previous >= 0 && previous !== index){
        setTrackGain(previous, 0, 0.65);
        const old = musicElements[previous];
        global.setTimeout(function(){
          if(activeTrack !== previous && old){ try { old.pause(); old.currentTime = 0; } catch(ignore) {} }
        }, 700);
      }
      activeTrack = index;
      try { next.currentTime = 0; next.loop = true; } catch(ignore) {}
      setTrackGain(index, 0, 0);
      safePlay(next);
      setTrackGain(index, 1, 0.7);
    }else if(next.paused){
      try { next.loop = true; } catch(ignore) {}
      setTrackGain(index, 0, 0);
      safePlay(next);
      setTrackGain(index, 1, 0.7);
    }else{
      setTrackGain(index, 1, 0);
    }
    return true;
  }
  function closeMusic(){
    musicGeneration++;
    if(loop !== null){ global.clearInterval(loop); loop = null; }
    stopNodes(musicNodes);
    stopFileMusic();
  }
  function resume(fromGesture){
    if(!ctx || running() || typeof ctx.resume !== 'function') return running();
    // An autoplay-blocked resume may stay pending indefinitely. A real user
    // gesture must be allowed to retry it while transient activation is live.
    if(resumePromise && !fromGesture) return false;
    const generation = ++resumeGeneration;
    try{
      const result = ctx.resume();
      if(result && typeof result.then === 'function'){
        const pending = Promise.resolve(result);
        resumePromise = pending;
        pending.then(function(){
          if(resumePromise !== pending || resumeGeneration !== generation) return;
          resumePromise = null;
          if(!visible()) return;
          if(running() && musicAllowed()) syncMusic();
          if(running() && playing && sound && cooking.count) startCooking();
        }, function(){
          if(resumePromise === pending && resumeGeneration === generation) resumePromise = null;
        });
      }else if(running()){
        if(musicAllowed()) syncMusic();
      }
    }catch(ignore){ if(resumeGeneration === generation) resumePromise = null; }
    return running();
  }
  function unlock(fromGesture){
    if(!AudioContextCtor) return false;
    try{
      const created = !ctx;
      const wasRunning = running();
      if(created) ctx = new AudioContextCtor();
      connectBuses();
      if(!running()) resume(fromGesture === true);
      if((created || !wasRunning) && running()){
        if(musicAllowed()) syncMusic();
        if(playing && sound && visible() && cooking.count) startCooking();
      }
      return true;
    }catch(ignore){
      ctx = null; musicBus = null; sfxBus = null; resumePromise = null; resumeGeneration++;
      return false;
    }
  }
  function bindGestureUnlock(){
    if(unlockBound || !root || !root.addEventListener) return;
    unlockBound = true;
    const removeGestureListeners = function(){
      root.removeEventListener('pointerdown', onGesture);
      root.removeEventListener('touchstart', onGesture);
      root.removeEventListener('keydown', onGesture);
      unlockBound = false;
    };
    const onGesture = function(){
      unlock(true);
      if(musicAllowed() && (running() || hasFileMusic())) syncMusic();
      if(running() || !AudioContextCtor) removeGestureListeners();
      else if(resumePromise) resumePromise.then(function(){
        if(running()) removeGestureListeners();
      }, function(){});
    };
    root.addEventListener('pointerdown', onGesture, { passive: true });
    root.addEventListener('touchstart', onGesture, { passive: true });
    root.addEventListener('keydown', onGesture, { passive: true });
  }
  function envelope(gain, start, end, volume, attack){
    gain.gain.cancelScheduledValues(start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
  }
  function addNode(item, list){
    if(!item) return null;
    item.list = list;
    const source = item.source || item.osc;
    if(source){
      item.endedHandler = function(){ removeNode(item); disconnectNode(item); };
      try{
        if(typeof source.addEventListener === 'function') source.addEventListener('ended', item.endedHandler);
        else source.onended = item.endedHandler;
      }catch(ignore){ item.endedHandler = null; }
    }
    list.push(item);
    return item;
  }
  function note(hz, delay, length, volume, wave, bend, bus, list){
    if(!ctx || !running() || !visible() || !bus || !hz || length <= 0) return null;
    const start = now() + Math.max(0, delay || 0);
    const end = start + length;
    let osc, gain;
    try{
      osc = ctx.createOscillator(); gain = ctx.createGain();
      osc.type = wave || 'sine';
      osc.frequency.setValueAtTime(Math.max(1, hz), start);
      if(bend && bend !== 1) osc.frequency.exponentialRampToValueAtTime(Math.max(1, hz * bend), end);
      envelope(gain, start, end, volume || 0.03, Math.min(0.02, length / 4));
      osc.connect(gain).connect(bus); osc.start(start); osc.stop(end + 0.025);
      return addNode({ osc: osc, gain: gain, stopAt: end + 0.025 }, list || sfxNodes);
    }catch(ignore){
      if(osc) try { osc.disconnect(); } catch(ignore2) {}
      if(gain) try { gain.disconnect(); } catch(ignore3) {}
      return null;
    }
  }
  function noiseBurst(delay, length, volume, heat, bus, list){
    if(!ctx || !running() || !visible() || !bus) return null;
    const start = now() + Math.max(0, delay || 0), end = start + length;
    let source, gain, filter;
    try{
      if(typeof ctx.createBuffer !== 'function' || typeof ctx.createBufferSource !== 'function' || typeof ctx.createBiquadFilter !== 'function') return null;
      const rate = ctx.sampleRate || 22050;
      const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(rate * length)), rate);
      const data = buffer.getChannelData(0);
      for(let i = 0; i < data.length; i++){
        const white = Math.random() * 2 - 1;
        data[i] = white * (0.65 + Math.random() * 0.35);
      }
      source = ctx.createBufferSource(); filter = ctx.createBiquadFilter(); gain = ctx.createGain();
      source.buffer = buffer; filter.type = 'bandpass';
      filter.frequency.setValueAtTime(650 + heat * 220 + Math.random() * 500, start);
      filter.Q.setValueAtTime(0.7 + Math.random() * 1.8, start);
      envelope(gain, start, end, volume, Math.min(0.008, length / 5));
      source.connect(filter).connect(gain).connect(bus); source.start(start); source.stop(end + 0.01);
      return addNode({ source: source, filter: filter, gain: gain, stopAt: end + 0.01 }, list);
    }catch(ignore){
      if(source) try { source.disconnect(); } catch(ignore2) {}
      if(filter) try { filter.disconnect(); } catch(ignore3) {}
      if(gain) try { gain.disconnect(); } catch(ignore4) {}
      return null;
    }
  }
  function effect(notes, wave, bend){
    return function(){
      if(!sound || !visible() || !unlock() || !running()) return;
      notes.forEach(function(hz, i){ note(hz, i * 0.075, 0.24, 0.065, wave, bend, sfxBus, sfxNodes); });
    };
  }
  function playAsset(name, looped){
    const element = sfxElements[name];
    if(!element || !sound || !visible()) return false;
    unlock();
    try{
      if(looped){
        element.loop = true;
        if(!element.paused) return true;
      }else{
        element.loop = false;
        element.currentTime = 0;
      }
    }catch(ignore){}
    setSfxGain(name, name === 'sizzle' ? Math.min(0.28, 0.08 + cooking.count * 0.035 + cooking.heat * 0.018) : (SFX_LEVELS[name] || 0.8));
    return safePlay(element);
  }
  function fileOrEffect(name, fallback){
    return function(){ if(!playAsset(name, false)) fallback(); };
  }
  function musicStep(){
    if(!musicAllowed()) return;
    const progression = [[196,247,294,370],[175,220,262,330],[147,185,220,294],[165,208,247,330]];
    const melody = [392,494,587,659,587,494,440,523,659,784,659,523,440,523,587,0];
    const i = beat++ % 16, chord = progression[Math.floor(i / 4)], generation = musicGeneration;
    chord.forEach(function(hz, index){ if(index === 0 || i % 2 === index % 2) note(hz, 0, 0.52, index === 0 ? 0.021 : 0.012, 'triangle', 1, musicBus, musicNodes); });
    if(melody[i]) note(melody[i], 0.01, 0.30, 0.026, 'sine', i % 4 === 3 ? 1.015 : 1, musicBus, musicNodes);
    if(i % 4 === 0) note(chord[0] / 2, 0, 0.82, 0.028, 'triangle', 1, musicBus, musicNodes);
    if(generation !== musicGeneration) closeMusic();
  }
  function syncMusic(){
    if(!musicAllowed()){ closeMusic(); return; }
    if(hasFileMusic()){
      if(loop !== null){ global.clearInterval(loop); loop = null; }
      stopNodes(musicNodes);
      playFileMusic();
      return;
    }
    if(loop !== null) return;
    setBusGain(musicBus, 1);
    loop = global.setInterval(musicStep, 300);
    musicStep();
  }
  function cookingStep(){
    cookingNodes = cookingNodes.filter(function(item){ return item && item.stopAt > now(); });
    if(!ctx || !running() || !playing || !sound || !visible() || !cooking.count) return;
    const count = Math.min(6, cooking.count), heat = cooking.heat;
    for(let i = 0; i < count && cookingNodes.length < 24; i++){
      const length = 0.045 + Math.random() * 0.095;
      const volume = 0.018 + heat * 0.009 + Math.random() * 0.012;
      const item = noiseBurst(Math.random() * 0.035, length, volume, heat, sfxBus, cookingNodes);
      if(!item) note(260 + heat * 140 + Math.random() * 900, 0, length, volume * 0.7, 'triangle', 0.82 + Math.random() * 0.3, sfxBus, cookingNodes);
    }
  }
  function scheduleCooking(){
    if(cookingTimer !== null) global.clearTimeout(cookingTimer);
    cookingTimer = null;
    if(ctx && running() && playing && sound && visible() && cooking.count){
      cookingTimer = global.setTimeout(function(){ cookingTimer = null; cookingStep(); scheduleCooking(); }, 160);
    }
  }
  function stopCooking(){
    if(cookingTimer !== null){ global.clearTimeout(cookingTimer); cookingTimer = null; }
    stopNodes(cookingNodes);
    const sizzle = sfxElements.sizzle;
    if(sizzle){ try { sizzle.pause(); sizzle.currentTime = 0; } catch(ignore) {} }
  }
  function startCooking(){
    if(!playing || !sound || !visible() || !cooking.count){ stopCooking(); return; }
    if(hasFileSfx('sizzle')){
      if(!sfxElements.sizzle.paused) return;
      if(playAsset('sizzle', true)) return;
    }
    if(!ctx || !running()){ unlock(); if(!running()) return; }
    if(cookingTimer !== null) return;
    scheduleCooking();
  }
  function restartCooking(){ if(cooking.count && playing && sound && visible() && (running() || hasFileSfx('sizzle'))) startCooking(); else stopCooking(); }
  function setCooking(count, heat){
    const nextCount = Math.max(0, Math.min(6, Math.floor(Number(count) || 0)));
    const nextHeat = Math.max(0, Math.min(3, Math.floor(Number(heat) || 0)));
    if(nextCount === cooking.count && nextHeat === cooking.heat) return;
    cooking.count = nextCount; cooking.heat = nextHeat;
    if(hasFileSfx('sizzle')) setSfxGain('sizzle', Math.min(0.28, 0.08 + nextCount * 0.035 + nextHeat * 0.018));
    if(!nextCount || !playing || !sound || !visible()) stopCooking();
    else { unlock(); restartCooking(); }
  }
  function setTrack(index){
    const next = Math.max(0, Math.min(TRACK_PATHS.length - 1, Math.floor(Number(index) || 0)));
    if(next === selectedTrack) return;
    selectedTrack = next;
    if(musicAllowed()) syncMusic();
  }
  function stopAssetSfx(){
    Object.keys(sfxElements).forEach(function(key){
      const element = sfxElements[key];
      if(!element) return;
      try { element.pause(); element.currentTime = 0; } catch(ignore) {}
    });
  }
  function configure(options){
    options = options || {};
    if(typeof options.music === 'boolean') music = options.music;
    if(typeof options.sound === 'boolean') sound = options.sound;
    if(ctx){ connectBuses(); setBusGain(sfxBus, sound ? 1 : 0); }
    if(!music || !playing || !visible()) closeMusic(); else if(running() || hasFileMusic()) syncMusic();
    if(!sound){ stopCooking(); stopNodes(sfxNodes); stopAssetSfx(); }
    else if(playing && cooking.count && visible() && (running() || hasFileSfx('sizzle'))) restartCooking();
  }

  if(root && root.addEventListener){
    document.addEventListener('visibilitychange', function(){
      if(root.hidden){
        closeMusic(); stopCooking(); stopNodes(sfxNodes); stopAssetSfx();
        resumePromise = null;
        resumeGeneration++;
        if(ctx && typeof ctx.suspend === 'function'){
          try { const result = ctx.suspend(); if(result && result.catch) result.catch(function(){}); } catch(ignore) {}
        }
      }else{
        closeMusic(); stopCooking(); stopNodes(sfxNodes); stopAssetSfx();
        if(ctx) resume();
        playing = false;
      }
    });
  }

  bindGestureUnlock();
  global.BungeoAudio = {
    unlock: unlock,
    startTitle: function(){ titlePlaying = true; playing = false; setTrack(0); unlock(); if(running() || hasFileMusic()) syncMusic(); },
    start: function(){ titlePlaying = false; playing = true; unlock(); if(running() || hasFileMusic()){ syncMusic(); restartCooking(); } },
    stop: function(){ playing = false; titlePlaying = false; closeMusic(); stopCooking(); stopNodes(sfxNodes); stopAssetSfx(); },
    configure: configure,
    setCooking: setCooking,
    setTrack: setTrack,
    click: effect([560]),
    pour: fileOrEffect('pour', effect([310,390,440], 'sine', 1.6)),
    fill: fileOrEffect('fill', effect([200,320], 'triangle', 1.3)),
    flip: fileOrEffect('flip', effect([250], 'triangle', 3)),
    ready: effect([660,880]),
    perfect: effect([784,988,1175,1568], 'sine', 1.03),
    burn: effect([190,130], 'sawtooth', 0.6),
    collect: fileOrEffect('place', effect([523,784])),
    serve: effect([784,988,1318]),
    sale: fileOrEffect('sale', effect([523,784,1047])),
    love: fileOrEffect('love', effect([784,988,1318])),
    thanks: fileOrEffect('thanks', effect([660,784,988])),
    combo: effect([1047,1568]), fever: effect([523,659,784,1047,1318]), leave: effect([350,262,196]),
    buy: effect([659,988,1318]), trash: effect([170], 'triangle', 0.4), win: effect([392,523,659,784,1047]),
    lose: effect([440,392,330,220])
  };
})(window);
