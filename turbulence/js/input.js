(function (root) {
  'use strict';
  const KEYS = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
  // 누른 자리에서 민 만큼 -1~1. 첫 손가락만 따라간다.
  function create(el, {reach = 110, win = root, keysOn = () => true} = {}) {
    let finger = null;
    const keys = new Set(), bound = [];
    const on = (target, type, fn) => { target.addEventListener(type, fn); bound.push([target, type, fn]); };
    const drop = e => { if (finger?.id === e.pointerId) finger = null; };
    const reset = () => { finger = null; keys.clear(); };
    on(el, 'pointerdown', e => {
      if (!keysOn() || finger || e.button > 0) return;
      finger = {id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, z: 0};
      try { el.setPointerCapture(e.pointerId); } catch {}
    });
    on(el, 'pointermove', e => {
      if (finger?.id !== e.pointerId) return;
      finger.x = (e.clientX - finger.x0) / reach; finger.z = (e.clientY - finger.y0) / reach;
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(el, type, drop);
    on(win, 'blur', reset);
    on(win, 'keydown', e => { if (KEYS[e.key] && keysOn()) { keys.add(e.key); e.preventDefault(); } });
    on(win, 'keyup', e => keys.delete(e.key));
    function read() {
      let x = 0, z = 0;
      if (finger) ({x, z} = finger);
      else for (const key of keys) { x += KEYS[key][0] * .6; z += KEYS[key][1] * .6; }
      const length = Math.hypot(x, z);
      if (length > 1) { x /= length; z /= length; }
      return {x, z, active: Boolean(finger || keys.size)};
    }
    return {read, reset, destroy() { reset(); for (const [t, type, fn] of bound) t.removeEventListener(type, fn); }};
  }
  const Input = {create};
  root.TurbInput = Input;
  if (typeof module === 'object') module.exports = Input;
})(globalThis);
