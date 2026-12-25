'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');

test('index.html keeps noindex and original module scripts while loading BGA before game.js', () => {
  const html = read('index.html');
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  for (const file of ['songs/first-greeting-b.js', 'songs/first-train-a.js', 'songs/one-kind-word-b.js', 'songs/smokefree-a.js', 'songs/today-cup-smile.js', 'songs/first-travel.js', 'songs/dream-checkpoint.js', 'songs/chef-rap.js', 'js/charts.js', 'js/audio.js', 'js/album-select.js', 'js/sync-calibration.js']) {
    const re = new RegExp('<script src="' + file.replace(/[.]/g, '\\.') + '\\?v=[\\w.-]+" defer><\\/script>');
    assert.match(html, re, file);
  }
  const order = ['bga.css', 'js/bga-scenes.js', 'js/bga.js', 'js/game.js'].map(s => html.indexOf(s));
  assert.ok(order.every(i => i > 0));
  assert.ok(html.indexOf('js/sync-calibration.js') < html.indexOf('js/bga-scenes.js'));
  assert.ok(html.indexOf('js/bga.js') < html.indexOf('js/game.js'));
  assert.match(html, /<canvas id="bga-canvas" aria-hidden="true" hidden><\/canvas>/);
  assert.match(html, /<div id="bga-lyrics" hidden><\/div>/);
  assert.match(html, /id="set-bga" type="checkbox" checked/);
  assert.match(html, /id="set-lyrics" type="checkbox" checked/);
  assert.ok(html.indexOf('id="bga-canvas"') < html.indexOf('class="play-stage"'));
});

test('bga.css keeps layers out of pointer input, overlays the full play screen and lifts the touch pad', () => {
  const css = read('bga.css');
  assert.match(css, /#bga-canvas, #bga-lyrics \{[^}]*pointer-events:none/);
  assert.match(css, /#bga-canvas \{[^}]*position:absolute;[^}]*inset:0;[^}]*width:100%;[^}]*height:100%;[^}]*z-index:0;/);
  assert.doesNotMatch(css, /11vh|max-width:599px/, '모바일 상단 띠 규칙은 제거됐다');
  assert.match(css, /\.screen-play > :is\([^)]*\.touch-pad\)[^{]*\{[^}]*z-index:1/);
  assert.match(css, /#bga-canvas:not\(\[hidden\]\) ~ \.play-stage \.gear-stage \{[^}]*background:var\(--gear-glass\)/);
  assert.match(css, /#bga-canvas:not\(\[hidden\]\) ~ \.play-stage \.play-side-panel/);
  assert.ok(!/mp4|<video/i.test(css));
});

test('game.js wires BGA settings, lifecycle and raw clock without touching scoring', () => {
  const js = read('js/game.js');
  assert.ok(js.includes('bgaOn: true, lyricsOn: true,'));
  for (const needle of ["setCheck('#set-bga', settings.bgaOn)", "bindCheck('#set-bga', 'bgaOn')", "bindCheck('#set-lyrics', 'lyricsOn')", 'window.GEM_BGA.rawTime(transport.time(), song, effectiveOffset())', 'bga.pause()', 'bga.resume()', 'bga.stop()', 'bga: bga ? bga.state() : null']) assert.ok(js.includes(needle), needle);
  assert.ok(js.includes('var now = play.transport ? play.transport.time() : 0;'), '판정 시각은 기존 transport.time()을 그대로 쓴다');
  assert.ok(!/<video/i.test(js));
});

test('all scenes avoid invented lyrics and use original vector sources only', () => {
  const scenes = read('js/bga-scenes.js');
  const bga = read('js/bga.js');
  assert.equal((scenes.match(/lyricsVerified:false/g) || []).length, 8);
  assert.equal((scenes.match(/lyrics:\[\]/g) || []).length, 8);
  assert.ok(!/\.mp3|\.mp4|\.webp|<img|new Image/.test(bga + scenes));
  for (const id of ['first-greeting-b', 'first-train-a', 'one-kind-word-b', 'smokefree-a', 'today-cup-smile', 'first-travel', 'chef-rap', 'dream-checkpoint']) assert.ok(scenes.includes("'" + id + "'"));
});
