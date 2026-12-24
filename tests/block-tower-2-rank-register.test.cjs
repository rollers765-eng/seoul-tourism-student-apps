// Runs the real weekly-rank.js against a small in-memory page and ranking server.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const source = fs.readFileSync(path.join(__dirname, '../block-tower-2/weekly-rank.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../block-tower-2/index.html'), 'utf8');
const STORE = 'seogwang.arcade.blockTower2.rank.v1';
const settle = () => new Promise(resolve => setTimeout(resolve, 15));

// Same outcomes as bt2_weekly_submit: one record per participant number, higher scores only.
function makeServer({claim = true} = {}) {
  const rounds = new Map(), scores = new Map();
  const server = {rounds, scores, claim, down: null, serial: 0,
    board: () => [...scores.values()].sort((a, b) => b.score - a.score).map(r => r.nickname + ':' + r.score)};
  server.handle = body => {
    if (!body) return [200, {week: '2026-12-21', closes: '2026-12-27T15:00:00.000Z', entries: [...scores.values()].sort((a, b) => b.score - a.score)}];
    if (body.action === 'round') {
      const id = '00000000-0000-4000-8000-' + String(++server.serial).padStart(12, '0');
      rounds.set(id, {player: body.player});
      return [200, {round_id: id, seed: server.serial}];
    }
    const round = rounds.get(body.round_id);
    const mine = round && !round.used && round.player === body.player;
    if (body.action === 'claim') {
      if (!server.claim) return [400, {error: '지원하지 않는 요청이에요.'}];
      if (!mine) return [200, {claimed: false, reason: 'round'}];
      round.player = body.new_player;
      return [200, {claimed: true}];
    }
    if (!mine) return [200, {eligible: false, saved: false, reason: 'round', message: 'round'}];
    if (round.expired) return [200, {eligible: false, saved: false, reason: 'expired', message: 'expired'}];
    const score = body.trace[0], own = scores.get(body.player);
    if (own && own.score >= score) return [200, {eligible: false, saved: false, reason: 'personal', score, message: 'personal'}];
    if (body.action === 'check') return [200, {eligible: true, score, rank: 1, nickname: own ? own.nickname : null}];
    scores.set(body.player, {nickname: body.nickname, score});
    round.used = true;
    return [200, {saved: true, message: 'saved'}];
  };
  return server;
}

function openPage(server, storage = new Map()) {
  const elements = new Map();
  const doc = {activeElement: null, createElement: () => element()};
  function element() {
    const listeners = {};
    return {
      hidden: false, value: '', checked: false, disabled: false, textContent: '', children: [], scrolls: 0,
      addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
      fire(type) { const event = {preventDefault() {}}; (listeners[type] || []).forEach(fn => fn(event)); if (type === 'click') this.onclick?.(event); },
      append(...nodes) { this.children.push(...nodes); }, replaceChildren() { this.children = []; }, remove() {},
      setAttribute() {}, focus() { doc.activeElement = this; }, scrollIntoView() { this.scrolls++; },
    };
  }
  doc.getElementById = id => {
    if (!elements.has(id)) { const el = element(); el.hidden = new RegExp(`id="${id}"[^>]*\\shidden`).test(html); elements.set(id, el); }
    return elements.get(id);
  };
  const window = {dispatchEvent() {}};
  vm.runInNewContext(source, {
    window, document: doc, console, URLSearchParams, AbortController, setTimeout, clearTimeout, TypeError, SyntaxError, Uint8Array,
    crypto: globalThis.crypto, location: {search: ''}, CustomEvent: class {}, requestAnimationFrame() {},
    localStorage: {getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value)},
    fetch: async (url, options) => {
      const body = options.body ? JSON.parse(options.body) : null;
      if (server.slow && body && server.slow === body.action) await new Promise(resolve => setTimeout(resolve, server.slowMs));
      if (server.down && body && server.down === body.action) throw new TypeError('offline');
      const [status, reply] = server.handle(body);
      return {ok: status < 400, status, json: async () => JSON.parse(JSON.stringify(reply))};
    },
  });
  const $ = doc.getElementById, api = window.BT2WeeklyRank;
  return {$, api, doc, storage,
    async round(score) {
      const round = await api.begin();
      await api.finish(Object.assign(round, {score, floors: 1}), [score], 1000, 'lives');
      await settle();
      return round;
    },
    async submit(nickname) {
      if (nickname !== undefined) { $('bt2RankNick').value = nickname; $('bt2RankNick').fire('input'); }
      $('bt2RankAttest').checked = true;
      $('bt2RankForm').fire('submit');
      await settle();
    },
    async click(id) { $(id).fire('click'); await settle(); },
  };
}

test('skipping registration once keeps the higher round', async () => {
  const server = makeServer(), page = openPage(server);
  await page.round(600);
  await page.round(300);
  assert.match(page.$('bt2RankPickText').textContent, /600점/);
  await page.submit('블록별17');
  assert.deepEqual(server.board(), ['블록별17:600']);
});

test('the student can choose the round just played instead', async () => {
  const server = makeServer(), page = openPage(server);
  await page.round(600);
  await page.round(300);
  await page.click('bt2RankSwap');
  await page.submit('블록별17');
  assert.deepEqual(server.board(), ['블록별17:300']);
});

test('an expired higher round gives way to the next one, and a failed check loses nothing', async () => {
  const server = makeServer(), page = openPage(server);
  const first = await page.round(900);
  server.rounds.get(first.round_id).expired = true;
  server.down = 'check';
  await page.round(600);
  assert.equal(page.$('bt2RankRetry').hidden, false);
  await page.click('bt2RankRefresh');
  assert.equal(page.$('bt2RankRetry').hidden, false, 'refreshing the board keeps the retry button');
  server.down = null;
  await page.round(300);
  await page.submit('블록별17');
  assert.deepEqual(server.board(), ['블록별17:600']);
});

for (const claim of [true, false]) {
  const label = claim ? 'server with claim' : 'current server';
  test(`a second student never replaces the first one's record (${label})`, async () => {
    const server = makeServer({claim}), page = openPage(server);
    await page.round(8000);
    await page.submit('첫학생11');
    await page.round(9000);
    await page.click('bt2RankChangeNick');
    await page.submit('둘째학생22');
    assert.deepEqual(server.board(), ['첫학생11:8000'], 'nothing is saved before the student answers');
    await page.click('bt2RankOther');
    assert.deepEqual(server.board(), claim ? ['둘째학생22:9000', '첫학생11:8000'] : ['첫학생11:8000']);
    await page.round(9500);
    assert.equal(page.$('bt2RankNick').value, '둘째학생22');
    await page.submit();
    assert.deepEqual(server.board(), ['둘째학생22:9500', '첫학생11:8000']);
  });

  test(`a second student with a lower score is not refused (${label})`, async () => {
    const server = makeServer({claim}), page = openPage(server);
    await page.round(8000);
    await page.submit('첫학생11');
    await page.round(6000);
    assert.equal(page.$('bt2RankForm').hidden, true);
    assert.equal(page.$('bt2RankWho').hidden, false);
    await page.click('bt2RankOther');
    await page.submit('둘째학생22');
    if (!claim) { await page.round(6000); await page.submit(); }
    assert.deepEqual(server.board(), ['첫학생11:8000', '둘째학생22:6000']);
  });
}

test('handing over before a round works on the current server and survives a reload', async () => {
  const server = makeServer({claim: false}), page = openPage(server);
  await page.round(8000);
  await page.submit('첫학생11');
  await page.click('bt2NextFriend');
  await page.round(6000);
  assert.equal(page.$('bt2RankNick').value, '');
  await page.submit('둘째학생22');
  assert.deepEqual(server.board(), ['첫학생11:8000', '둘째학생22:6000']);
  const saved = JSON.parse(page.storage.get(STORE));
  assert.equal(saved.nickname, '둘째학생22');
  assert.deepEqual(saved.others.map(o => o.nickname), ['첫학생11']);
  const again = openPage(server, page.storage);
  await again.round(7000);
  await again.submit();
  assert.deepEqual(server.board(), ['첫학생11:8000', '둘째학생22:7000']);
});

test('a returning student keeps one record, and renaming keeps the same number', async () => {
  const server = makeServer(), page = openPage(server);
  await page.round(1000);
  await page.submit('첫학생11');
  await page.click('bt2NextFriend');
  await page.round(2000);
  await page.submit('둘째학생22');
  await page.round(3000);
  await page.submit('첫학생11');
  assert.deepEqual(server.board(), ['첫학생11:3000', '둘째학생22:2000']);
  await page.round(4000);
  await page.submit('새별명33');
  await page.click('bt2RankSame');
  assert.deepEqual(server.board(), ['새별명33:4000', '둘째학생22:2000']);
});

test('installs from before this change keep their number and nickname', async () => {
  const player = '11111111-1111-4111-8111-111111111111';
  const storage = new Map([[STORE, JSON.stringify({player, nickname: '블록별17', consent: true})]]);
  const server = makeServer(), page = openPage(server, storage);
  await page.round(500);
  assert.equal(page.$('bt2RankNick').value, '블록별17');
  assert.equal(page.$('bt2RankAttest').checked, true);
  await page.submit();
  assert.deepEqual([...server.scores.keys()], [player]);
});

test('a late answer does not move the screen or the focus once a new round has started', async () => {
  const server = makeServer(), page = openPage(server);
  const round = await page.api.begin();
  const job = page.api.finish(Object.assign(round, {score: 600, floors: 1}), [600], 1000, 'lives');
  page.api.play(true);
  await job;
  assert.equal(page.doc.activeElement, null);
  assert.equal(page.$('bt2Rank').scrolls, 0);
});

test('a ranking server that wakes up late still ranks the round, after the play time has passed on its clock', async () => {
  const server = makeServer(), page = openPage(server);
  server.slow = 'round'; server.slowMs = 2700;
  let late;
  const arrived = new Promise(resolve => { late = resolve; });
  assert.equal(await page.api.begin(late), false);
  const round = await arrived;
  assert.ok(round.round_id && round.since > 0);
  const asked = Date.now(); let checkedAt = 0; const handle = server.handle;
  server.handle = body => { if (body?.action === 'check') checkedAt = Date.now(); return handle(body); };
  await page.api.finish(Object.assign(round, {score: 900, floors: 1}), [900], 400, 'lives');
  assert.ok(checkedAt >= round.since + 395, 'asked too early: ' + (checkedAt - asked));
  await page.submit('별빛탑77');
  assert.deepEqual(server.board(), ['별빛탑77:900']);
});

test('with a quick answer nothing waits, and an unreachable server tells the page', async () => {
  const server = makeServer(), page = openPage(server);
  const round = await page.api.begin(() => assert.fail('not late'));
  assert.ok(round.round_id && !round.since);
  server.down = 'round';
  assert.equal(await page.api.begin(() => assert.fail('not late')), null);
});
