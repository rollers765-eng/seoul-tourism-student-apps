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
  for (const src of ['songs/first-greeting-b.js?v=dot1222b', 'songs/first-train-a.js?v=dot1222train', 'songs/one-kind-word-b.js?v=dot1222kindword', 'songs/smokefree-a.js?v=dot1222smokefree', 'songs/today-cup-smile.js?v=dot1222cupalign', 'songs/first-travel.js?v=dot1222travel', 'js/charts.js?v=dot1222travel', 'js/audio.js?v=cue-audio-20261220b', 'js/album-select.js?v=dot1222travel', 'js/sync-calibration.js?v=dot1222sync']) assert.ok(html.includes(src), src);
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

test('bga.css keeps layers out of pointer input and provides mobile band + readable panels', () => {
  const css = read('bga.css');
  assert.match(css, /#bga-canvas, #bga-lyrics \{[^}]*pointer-events:none/);
  assert.match(css, /@media \(max-width:599px\)/);
  assert.match(css, /height:min\(11vh,96px\)/);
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

test('pilot scenes avoid invented lyrics and use original vector sources only', () => {
  const scenes = read('js/bga-scenes.js');
  const bga = read('js/bga.js');
  assert.equal((scenes.match(/lyricsVerified:false/g) || []).length, 2);
  assert.equal((scenes.match(/lyrics:\[\]/g) || []).length, 2);
  assert.ok(!/\.mp3|\.mp4|\.webp|<img|new Image/.test(bga + scenes));
  for (const id of ['first-greeting-b', 'first-train-a']) assert.ok(scenes.includes("'" + id + "'"));
});
