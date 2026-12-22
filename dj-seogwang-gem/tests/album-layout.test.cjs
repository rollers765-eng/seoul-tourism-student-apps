const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../album-select.css'), 'utf8');
test('album controls share a two-column row while duplicate detail is hidden', () => {
  assert.match(html, /class="detail-head" hidden/);
  const row = html.match(/<div class="album-control-row[^"]*">([\s\S]*?)<\/div>/)[1];
  assert.match(row, /id="btn-preview"[\s\S]*id="btn-sync-cal"[\s\S]*id="btn-sync-clear" hidden[\s\S]*id="sync-session-status"/);
  assert.match(css, /\.screen-lobby \.album-control-row\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /#btn-sync-cal\{[^}]*min-height:44px/);
});
test('portrait album list grows and separate PLAY button does not overlay difficulty controls', () => {
  assert.match(css, /\.screen-lobby \.sc-gem\{flex-basis:56px;height:56px/);
  assert.match(css, /\.screen-lobby \.song-list-section\{flex:1 1 44%;max-height:none\}/);
  assert.match(html, /class="detail-controls"[\s\S]*class="diff-tabs"[\s\S]*class="play-hint"[\s\S]*<\/div>\s*<div class="detail-cta">/);
  assert.match(css, /\.screen-lobby \.detail-cta\{position:static;flex:none/);
  assert.match(html, /name="robots" content="noindex, nofollow"/);
});
