const test = require('node:test'), assert = require('node:assert/strict');
const Input = require('../turbulence/js/input.js');
function setup() {
  const el = new EventTarget(), win = new EventTarget();
  el.setPointerCapture = () => {};
  const send = (target, type, props = {}) => target.dispatchEvent(Object.assign(new Event(type, {cancelable: true}), props));
  return {el, win, send, input: Input.create(el, {reach: 110, win}),
    p: (type, id, x, y) => send(el, type, {pointerId: id, clientX: x, clientY: y, button: 0})};
}
test('누른 자리가 기준점', () => {
  const {p, input} = setup();
  p('pointerdown', 1, 300, 500); assert.deepEqual(input.read(), {x: 0, z: 0, active: true});
  p('pointermove', 1, 355, 500); assert.deepEqual(input.read(), {x: .5, z: 0, active: true});
  p('pointermove', 1, 300, 555); assert.deepEqual(input.read(), {x: 0, z: .5, active: true});
});
test('대각선으로 밀어도 길이는 1 이하', () => {
  const {p, input} = setup();
  p('pointerdown', 1, 0, 0); p('pointermove', 1, 400, 400);
  const {x, z} = input.read(); assert.ok(Math.abs(Math.hypot(x, z) - 1) < 1e-9);
});
test('두 번째 손가락은 무시한다', () => {
  const {p, input} = setup();
  p('pointerdown', 1, 100, 100); p('pointermove', 1, 155, 100);
  p('pointerdown', 2, 300, 300); p('pointermove', 2, 10, 10);
  assert.deepEqual(input.read(), {x: .5, z: 0, active: true});
  p('pointerup', 2, 10, 10); assert.equal(input.read().active, true);
  p('pointerup', 1, 155, 100); assert.deepEqual(input.read(), {x: 0, z: 0, active: false});
});
for (const type of ['pointercancel', 'lostpointercapture']) test(type + '이면 수평으로', () => {
  const {p, input} = setup();
  p('pointerdown', 1, 0, 0); p('pointermove', 1, 90, 0); p(type, 1, 90, 0);
  assert.deepEqual(input.read(), {x: 0, z: 0, active: false});
});
test('창이 초점을 잃으면 끌기와 키가 모두 풀린다', () => {
  const {p, send, win, input} = setup();
  p('pointerdown', 1, 0, 0); p('pointermove', 1, 90, 0); send(win, 'keydown', {key: 'ArrowLeft'}); send(win, 'blur');
  assert.deepEqual(input.read(), {x: 0, z: 0, active: false});
});
test('방향키 두 개는 대각선, 떼면 0', () => {
  const {send, win, input} = setup();
  send(win, 'keydown', {key: 'ArrowLeft'}); send(win, 'keydown', {key: 'ArrowDown'});
  const {x, z, active} = input.read();
  assert.ok(active && x < 0 && z > 0 && Math.hypot(x, z) <= 1);
  send(win, 'keyup', {key: 'ArrowLeft'}); send(win, 'keyup', {key: 'ArrowDown'});
  assert.deepEqual(input.read(), {x: 0, z: 0, active: false});
});
test('destroy 뒤에는 반응하지 않는다', () => {
  const {p, input} = setup(); input.destroy(); p('pointerdown', 1, 0, 0);
  assert.equal(input.read().active, false);
});
test('게임 중이 아니면 방향키를 가로채지 않는다', () => {
  let playing = false; const el = new EventTarget(), win = new EventTarget(), input = Input.create(el, {win, keysOn: () => playing});
  const key = () => { const e = Object.assign(new Event('keydown', {cancelable: true}), {key: 'ArrowLeft'}); win.dispatchEvent(e); return e.defaultPrevented; };
  assert.equal(key(), false); assert.equal(input.read().active, false); playing = true; assert.equal(key(), true); assert.equal(input.read().active, true);
});
test('일시정지 중 배경을 누른 채 이어도 쟁반이 기울지 않는다', () => {
  const el = new EventTarget(), win = new EventTarget(); let playing = false;
  const input = Input.create(el, {win, keysOn: () => playing});
  el.dispatchEvent(Object.assign(new Event('pointerdown'), {pointerId: 1, clientX: 0, clientY: 0}));
  playing = true;
  el.dispatchEvent(Object.assign(new Event('pointermove'), {pointerId: 1, clientX: 90, clientY: 0}));
  assert.equal(input.read().active, false);
});
