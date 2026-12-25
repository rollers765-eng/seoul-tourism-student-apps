(function (root) {
  'use strict';
  const STEP = 1000 / 60;
  // 기기 속도와 관계없이 초당 60번 진행한다. step이 true를 돌려주면 끝난다.
  function create({step, render, countdown = 3}) {
    let state = 'idle', wait = 0, debt = 0;
    const count = () => { state = 'countdown'; wait = countdown * 1000; debt = 0; };
    return {
      get state() { return state; },
      get count() { return state === 'countdown' ? Math.ceil(wait / 1000 - 1e-9) : 0; },
      start: count,
      pause() { if (state === 'running' || state === 'countdown') state = 'paused'; },
      resume() { if (state === 'paused') count(); },
      tick(ms) {
        ms = Math.min(ms, 250);
        if (state === 'countdown') {
          wait -= ms;
          if (wait <= 0) state = 'running';
        } else if (state === 'running') {
          debt += ms;
          while (debt >= STEP - 1e-6 && state === 'running') {
            debt -= STEP;
            if (step()) state = 'done';
          }
        }
        render(state === 'running' ? Math.max(0, debt / STEP) : 1);
      },
    };
  }
  const Clock = {create};
  root.TurbClock = Clock;
  if (typeof module === 'object') module.exports = Clock;
})(globalThis);
