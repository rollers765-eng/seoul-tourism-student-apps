// 눈썰매 그리기: 썰매 뒤에서 앞을 보는 입체 시점.
(function (root) {
  'use strict';
  const R = root.MoaRide;
  const W = 400;
  const TRACK = 1.55; // 길 반 너비(세계 단위)
  const UNIT = 118; // 세계 단위 1의 화면 픽셀(썰매 위치)

  // opts: { canvas, cards, onCard(card|null), onScore(score, coins), onEvent(name), onPace(배속) }. { steer, stop }을 돌려준다.
  function start(opts) {
    const cv = opts.canvas;
    const g = cv.getContext('2d');
    const H = (cv.height = Math.round((W * (cv.clientHeight || 520)) / (cv.clientWidth || W)));
    const calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ride = R.newRide(opts.cards);
    let frame = 0, last = null, time = 0, flash = '길을 골라 문을 통과해!', flashTime = 2.2, flashColor = '#1d3b66';
    let lean = 0, shake = 0;
    const spray = [];
    let party = 0; // 결승선을 통과한 뒤 흐른 시간
    let crossed = false;

    let horizon = R.project(0, W, H).horizon;
    // 세계 좌표(wx, 거리 z)를 화면으로
    let land = R.terrain(0);
    const at = (wx, z) => {
      const p = R.project(z, W, H, land.slope);
      const k = Math.min(1.5, Math.max(0, z) / 100);
      return {
        x: W / 2 + (wx - ride.x * 0.28) * UNIT * p.scale + land.bend * k * k * 135,
        y: p.y,
        s: p.scale,
      };
    };
    // 길을 여러 토막으로 이어야 굽은 모양이 보인다.
    const DEPTHS = [400, 150, 120, 95, 72, 52, 36, 23, 13, 5, -6];
    const ribbon = (left, right, color) => {
      const a = DEPTHS.map((z) => at(left, z)), b = DEPTHS.map((z) => at(right, z)).reverse();
      poly(a.concat(b).map((p) => [p.x, p.y]), color);
    };
    const poly = (points, color) => {
      g.fillStyle = color;
      g.beginPath();
      points.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.closePath();
      g.fill();
    };
    const circle = (x, y, r, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    const oval = (x, y, rx, ry, color, angle) => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(x, y, rx, ry, angle || 0, 0, Math.PI * 2);
      g.fill();
    };

    function sky() {
      const back = g.createLinearGradient(0, 0, 0, horizon);
      back.addColorStop(0, '#2f86e8');
      back.addColorStop(1, '#bfe6ff');
      g.fillStyle = back;
      g.fillRect(0, 0, W, horizon + 2);
      circle(318, horizon * 0.3, 26, '#fff6b8');
      circle(318, horizon * 0.3, 17, '#ffe45c');
      const shift = -ride.x * 8 - land.bend * 34;
      [[-40, 110, 150], [90, 150, 170], [240, 125, 180], [350, 95, 150]].forEach(([x, h, w]) => {
        const left = x + shift, top = horizon - h;
        poly([[left, horizon], [left + w / 2, top], [left + w, horizon]], '#6d9fd6');
        poly([[left + w / 2, top], [left + w, horizon], [left + w * 0.6, horizon]], '#5a89c2');
        poly([[left + w / 2, top], [left + w * 0.68, top + h * 0.36], [left + w * 0.57, top + h * 0.3], [left + w * 0.5, top + h * 0.42], [left + w * 0.42, top + h * 0.29], [left + w * 0.32, top + h * 0.36]], '#fff');
      });
    }

    function ground() {
      const snow = g.createLinearGradient(0, horizon, 0, H);
      snow.addColorStop(0, '#cfe8fb');
      snow.addColorStop(1, '#f7fcff');
      g.fillStyle = snow;
      g.fillRect(0, horizon, W, H - horizon);
      const ice = g.createLinearGradient(0, horizon, 0, H);
      ice.addColorStop(0, '#a9d6f7');
      ice.addColorStop(1, '#e4f4ff');
      ribbon(-TRACK, TRACK, ice);
      // 흘러오는 눈 줄무늬
      const offset = ride.distance % 12;
      for (let z = 96 - offset; z > -4; z -= 12) {
        const a = at(-TRACK, z), b = at(TRACK, z), c = at(TRACK, z - 4), d = at(-TRACK, z - 4);
        poly([[a.x, a.y], [b.x, b.y], [c.x, c.y], [d.x, d.y]], z > 55 ? '#c4e3fa' : '#d9eefd'); // 비치지 않는 불투명한 얼음 무늬
      }
      // 가운데 점선과 양쪽 둑
      for (let z = 96 - (ride.distance % 8); z > -4; z -= 8) {
        const a = at(-0.03, z), b = at(0.03, z), c = at(0.03, z - 3.5), d = at(-0.03, z - 3.5);
        poly([[a.x, a.y], [b.x, b.y], [c.x, c.y], [d.x, d.y]], '#7fb6e6');
      }
      ribbon(-TRACK - 0.35, -TRACK, '#fff');
      ribbon(TRACK, TRACK + 0.35, '#fff');
    }

    function pine(x, y, s) {
      const h = 150 * s, w = 78 * s;
      oval(x, y, w * 0.55, 9 * s, 'rgba(60,110,160,.22)');
      g.fillStyle = '#7a4a2d';
      g.fillRect(x - 6 * s, y - 18 * s, 12 * s, 18 * s);
      [0, 1, 2].forEach((i) => {
        const base = y - 14 * s - i * h * 0.24, half = (w / 2) * (1 - i * 0.2), top = base - h * 0.42;
        poly([[x - half, base], [x, top], [x + half, base]], '#1f7a5c');
        poly([[x, top], [x + half, base], [x + half * 0.15, base]], '#186449');
        poly([[x - half * 0.42, top + h * 0.17], [x, top], [x + half * 0.42, top + h * 0.17], [x + half * 0.12, top + h * 0.13], [x - half * 0.1, top + h * 0.19]], '#fff');
      });
    }

    function pole(x, y, s, side) {
      g.fillStyle = '#8a5a36';
      g.fillRect(x - 2.5 * s, y - 46 * s, 5 * s, 46 * s);
      poly([[x, y - 46 * s], [x + side * 24 * s, y - 38 * s], [x, y - 30 * s]], side < 0 ? '#3f7fe0' : '#f4713e');
    }

    function scenery() {
      const items = [];
      for (let k = 7; k >= 0; k--) {
        const z = k * 15 - (ride.distance % 15);
        const row = Math.floor(ride.distance / 15) + k;
        [-1, 1].forEach((side) => {
          const far = TRACK + 0.9 + ((row * 7 + (side > 0 ? 3 : 0)) % 5) * 0.24;
          items.push([z + 6, () => { const p = at(side * far, z + 6); pine(p.x, p.y, p.s); }]);
          items.push([z, () => { const p = at(side * (TRACK + 0.16), z); pole(p.x, p.y, p.s, side); }]);
        });
      }
      ride.coins.forEach((c) => items.push([c.z, () => coin(c)]));
      if (!ride.finished) items.push([ride.gateZ, gate]);
      else if (ride.goalZ > 0) items.push([ride.goalZ, goalBanner]);
      items.sort((a, b) => b[0] - a[0]).forEach((item) => item[1]());
    }

    function coin(c) {
      const p = at(c.lane ? 0.72 : -0.72, c.z);
      const r = 17 * p.s, turn = Math.abs(Math.cos(time * 4 + c.z * 0.2)) * 0.8 + 0.2;
      oval(p.x, p.y - 26 * p.s, r * turn, r, '#e89a12');
      oval(p.x, p.y - 26 * p.s, r * turn * 0.72, r * 0.72, '#ffd43b');
    }

    function gate() {
      [['차변', '#2f6fd8', '#8fc0ff', -0.78], ['대변', '#e65a23', '#ffb48f', 0.78]].forEach(([label, color, glow, wx]) => {
        const p = at(wx, ride.gateZ), half = 82 * p.s, tall = 128 * p.s;
        g.globalAlpha = 0.28;
        g.fillStyle = glow;
        g.fillRect(p.x - half, p.y - tall, half * 2, tall);
        g.globalAlpha = 1;
        g.fillStyle = color;
        g.fillRect(p.x - half - 6 * p.s, p.y - tall, 13 * p.s, tall);
        g.fillRect(p.x + half - 7 * p.s, p.y - tall, 13 * p.s, tall);
        g.fillRect(p.x - half - 8 * p.s, p.y - tall - 40 * p.s, half * 2 + 16 * p.s, 46 * p.s);
        g.fillStyle = '#fff';
        g.fillRect(p.x - half - 8 * p.s, p.y - tall - 46 * p.s, half * 2 + 16 * p.s, 8 * p.s);
        g.font = `900 ${Math.max(9, 34 * p.s)}px system-ui`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(label, p.x, p.y - tall - 16 * p.s);
      });
    }

    // 결승선: 두 기둥 사이 GOAL 현수막과 바닥의 바둑판 줄
    function goalBanner() {
      const z = ride.goalZ;
      const p = at(0, z), s = p.s, half = 190 * s, tall = 190 * s;
      for (let i = 0; i < 16; i++) {
        for (let j = 0; j < 2; j++) {
          g.fillStyle = (i + j) % 2 ? '#222' : '#fff';
          g.fillRect(p.x - half + (i * half) / 8, p.y - 8 * s + j * 8 * s, half / 8 + 1, 8 * s + 1);
        }
      }
      [-1, 1].forEach((side) => {
        g.fillStyle = '#e23b3f';
        g.fillRect(p.x + side * half - 8 * s, p.y - tall, 16 * s, tall);
        circle(p.x + side * half, p.y - tall - 8 * s, 14 * s, '#ffd43b');
      });
      g.fillStyle = '#ffd43b';
      g.fillRect(p.x - half, p.y - tall, half * 2, 62 * s);
      g.fillStyle = '#e23b3f';
      g.fillRect(p.x - half, p.y - tall, half * 2, 8 * s);
      g.fillRect(p.x - half, p.y - tall + 54 * s, half * 2, 8 * s);
      g.font = `900 ${Math.max(10, 48 * s)}px system-ui`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#1d2b6b';
      g.fillText('★ GOAL ★', p.x, p.y - tall + 32 * s);
    }

    // 길가에서 폴짝폴짝 뛰며 환호하는 눈사람 친구들
    function crowd() {
      const rise = Math.min(1, party * 2.5);
      [[34, 0.62, '#e23b3f', '와아!'], [366, 0.62, '#2f6fd8', '최고!'], [70, 0.75, '#2fa36b', '축하해!'], [330, 0.75, '#f08a2b', '와아!']].forEach(([x, depth, hat, word], i) => {
        const jump = calm ? 0 : Math.abs(Math.sin(party * 7 + i * 1.7)) * 20;
        const y = H * depth + (1 - rise) * 120 - jump;
        oval(x, H * depth + 22, 24, 6, 'rgba(50,100,160,.22)');
        circle(x, y, 22, '#fff');
        circle(x, y - 31, 16, '#fff');
        g.strokeStyle = '#8a5a36';
        g.lineWidth = 4;
        g.lineCap = 'round';
        [-1, 1].forEach((side) => {
          g.beginPath();
          g.moveTo(x + side * 18, y - 6);
          g.lineTo(x + side * 30, y - 30 - jump * 0.4);
          g.stroke();
        });
        g.fillStyle = hat;
        g.fillRect(x - 17, y - 47, 34, 7);
        g.fillRect(x - 11, y - 60, 22, 14);
        circle(x - 5, y - 33, 2.4, '#333');
        circle(x + 5, y - 33, 2.4, '#333');
        oval(x, y - 24, 5, 4, '#e8504f');
        if (Math.floor(party * 2 + i) % 3 !== 0) {
          g.font = '900 17px system-ui';
          g.textAlign = 'center';
          g.lineWidth = 5;
          g.strokeStyle = '#fff';
          g.strokeText(word, x + (x < W / 2 ? 14 : -14), y - 76);
          g.fillStyle = hat;
          g.fillText(word, x + (x < W / 2 ? 14 : -14), y - 76);
        }
      });
    }

    function cheerText() {
      const grow = Math.min(1, party * 3);
      const beat = calm ? 1 : 1 + Math.sin(party * 9) * 0.06;
      g.save();
      g.translate(W / 2, horizon * 0.66);
      g.scale(grow * beat, grow * beat);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.font = '900 78px system-ui';
      g.lineWidth = 14;
      g.strokeStyle = '#1d2b6b';
      g.strokeText('GOAL!', 0, 0);
      g.fillStyle = '#ffd43b';
      g.fillText('GOAL!', 0, 0);
      g.font = '900 24px system-ui';
      g.lineWidth = 7;
      g.strokeStyle = '#fff';
      g.strokeText('완주 성공! 👏👏👏', 0, 58);
      g.fillStyle = '#c2362c';
      g.fillText('완주 성공! 👏👏👏', 0, 58);
      g.restore();
    }

    // 빨간 썰매를 탄 모아의 뒷모습
    function grooves(p) {
      const sway = lean * 70;
      g.lineCap = 'round';
      [-1, 1].forEach((side) => {
        [['#8fc4ec', 11], ['#ffffff', 4]].forEach(([color, width], i) => {
          g.strokeStyle = color;
          g.lineWidth = width;
          g.beginPath();
          g.moveTo(p.x + side * 38 + i * side * 7, p.y + 24);
          g.quadraticCurveTo(p.x + side * 44 - sway * 0.4, (p.y + H) / 2, p.x + side * 56 - sway + i * side * 9, H + 12);
          g.stroke();
        });
      });
    }

    function rider(dt) {
      const p = at(ride.x * 0.72, 0);
      if (!ride.finished) grooves(p);
      // 결승선을 통과하면 신나서 폴짝 뛴다.
      const bob = crossed && !calm ? -Math.abs(Math.sin(party * 6)) * 26 : Math.sin(time * 14) * 1.6;
      g.save();
      g.translate(p.x, p.y + bob);
      g.rotate(lean * 0.16 + (calm ? 0 : land.bend * 0.1));
      g.scale(0.9, 0.9);
      oval(0, 22, 66, 14, 'rgba(50,100,160,.28)');
      // 썰매
      g.strokeStyle = '#c9d6e6';
      g.lineWidth = 7;
      g.lineCap = 'round';
      [-1, 1].forEach((side) => {
        g.beginPath();
        g.moveTo(side * 38, 24);
        g.quadraticCurveTo(side * 52, -6, side * 34, -34);
        g.stroke();
      });
      poly([[-56, -6], [56, -6], [46, 22], [-46, 22]], '#e23b3f');
      poly([[-56, -6], [56, -6], [50, 2], [-50, 2]], '#ff6b66');
      poly([[-46, 22], [46, 22], [40, 30], [-40, 30]], '#a9232c');
      // 몸
      oval(0, -36, 37, 38, '#9fd9ab');
      oval(-9, -45, 21, 22, '#bceac3');
      // 장갑 낀 손
      [-1, 1].forEach((side) => {
        oval(side * 40, -24, 12, 15, '#9fd9ab', side * 0.6);
        oval(side * 49, -12, 12, 13, '#d8414b', side * 0.5);
        oval(side * 45, -22, 9, 5, '#fff3e6', side * 0.5);
      });
      // 휘날리는 목도리
      const wave = Math.sin(time * 10) * 7;
      g.strokeStyle = '#ffb02e';
      g.lineWidth = 13;
      g.beginPath();
      g.moveTo(-26, -52);
      g.quadraticCurveTo(0, -42, 26, -52);
      g.stroke();
      g.beginPath();
      g.moveTo(16, -48);
      g.quadraticCurveTo(46 - lean * 10, -30 + wave, 66 - lean * 22, -44 - wave);
      g.stroke();
      // 머리와 털모자
      oval(0, -76, 31, 28, '#a9dfb3');
      g.fillStyle = '#dd3f4a';
      g.beginPath();
      g.ellipse(0, -80, 34, 33, 0, Math.PI, 0);
      g.fill();
      g.fillStyle = '#fff6ea';
      g.fillRect(-35, -84, 70, 12);
      g.strokeStyle = '#e3d2bf';
      g.lineWidth = 2;
      for (let x = -28; x <= 28; x += 8) { g.beginPath(); g.moveTo(x, -83); g.lineTo(x, -73); g.stroke(); }
      circle(-5, -115, 11, '#fff');
      oval(12, -120, 12, 6, '#86cf94', -0.7);
      oval(24, -112, 9, 5, '#9bdaa6', 0.4);
      // 노란 별 장식
      g.fillStyle = '#ffd43b';
      g.font = '22px system-ui';
      g.textAlign = 'center';
      g.fillText('★', 27, -86);
      g.restore();

      if (!ride.finished) {
        R.snowSpray({ speed: ride.speed, lean, calm, dt }, Math.random)
          .forEach((s) => spray.push(Object.assign(s, { x: p.x + s.dx, y: p.y + s.dy, turn: Math.random() * 6 })));
        if (spray.length > 240) spray.splice(0, spray.length - 240);
      }
    }

    function effects(dt) {
      for (let i = spray.length - 1; i >= 0; i--) {
        const s = spray[i];
        s.life -= dt;
        if (s.life <= 0) { spray.splice(i, 1); continue; }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 520 * dt;
        g.globalAlpha = Math.min(1, s.life * 3);
        if (!s.chunk) { circle(s.x, s.y, s.r, '#fff'); continue; }
        // 각진 얼음조각
        s.turn += dt * 11;
        const c = Math.cos(s.turn) * s.r, d = Math.sin(s.turn) * s.r;
        poly([[s.x + c, s.y + d], [s.x - d * 0.7, s.y + c * 0.7], [s.x - c, s.y - d], [s.x + d * 0.7, s.y - c * 0.7]], '#bfe4ff');
        circle(s.x - d * 0.2, s.y - Math.abs(c) * 0.2, s.r * 0.3, '#fff');
      }
      g.globalAlpha = 1;
      if ((ride.boost > 0 || (!ride.finished && land.slope > 0.7)) && !calm) { // 부스터나 가파른 내리막의 속도선
        g.strokeStyle = 'rgba(255,255,255,.85)';
        g.lineWidth = 3;
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + time, from = 150 + ((time * 500 + i * 47) % 90);
          g.beginPath();
          g.moveTo(W / 2 + Math.cos(a) * from, H * 0.55 + Math.sin(a) * from);
          g.lineTo(W / 2 + Math.cos(a) * (from + 60), H * 0.55 + Math.sin(a) * (from + 60));
          g.stroke();
        }
      }
      if (flashTime > 0) {
        flashTime -= dt;
        g.font = '900 24px system-ui';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 6;
        g.strokeStyle = '#fff';
        g.strokeText(flash, W / 2, horizon * 0.62);
        g.fillStyle = flashColor;
        g.fillText(flash, W / 2, horizon * 0.62);
      }
    }

    function meters() {
      const seconds = (ride.lap === null ? ride.time : ride.lap).toFixed(1);
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(20,40,100,.62)';
      g.fillRect(8, 8, 108, 30);
      g.fillRect(W - 134, 8, 126, 30);
      g.fillStyle = '#fff';
      g.font = '900 17px system-ui';
      g.textAlign = 'left';
      g.fillText('⏱ ' + seconds + '초', 16, 24);
      g.font = '800 12px system-ui';
      g.fillText('속도', W - 126, 24);
      const fill = Math.max(0.05, Math.min(1, (ride.speed - 10) / 28));
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.fillRect(W - 96, 18, 80, 12);
      g.fillStyle = ride.boost > 0 ? '#ffd43b' : fill > 0.4 ? '#7ff0cf' : '#bfe0ff';
      g.fillRect(W - 96, 18, 80 * fill, 12);
      const word = ride.finished ? '' : land.slope < -0.25 ? '⛰ 오르막 영차!' : land.slope > 0.55 ? '⛷ 내리막 쌩쌩!' : '';
      if (!word) return;
      g.font = '900 17px system-ui';
      g.textAlign = 'center';
      g.lineWidth = 5;
      g.strokeStyle = '#fff';
      g.strokeText(word, W / 2, 58);
      g.fillStyle = land.slope < 0 ? '#9a4a12' : '#12648f';
      g.fillText(word, W / 2, 58);
    }

    function draw(dt) {
      land = R.terrain(ride.distance);
      horizon = R.project(0, W, H, land.slope).horizon;
      g.save();
      if (shake > 0 && !calm) g.translate((Math.random() - 0.5) * 12 * shake, (Math.random() - 0.5) * 8 * shake);
      sky();
      ground();
      scenery();
      if (crossed) crowd();
      rider(dt);
      effects(dt);
      if (crossed) cheerText();
      meters();
      g.restore();
    }

    function tick(now) {
      const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
      last = now;
      time += dt;
      shake = Math.max(0, shake - dt * 2.5);
      if (crossed) party += dt;
      const out = R.stepRide(ride, dt);
      lean = (ride.lane ? 1 : -1) - out.ride.x;
      lean *= 0.5;
      ride = out.ride;
      if (opts.onPace) opts.onPace(ride.speed / R.START_SPEED);
      out.events.forEach((e) => {
        if (e === 'goal') opts.onScore(ride.score, ride.got, ride.points);
        if (opts.onEvent) opts.onEvent(e, ride);
        if (e === 'goal') { crossed = true; flashTime = 0; }
        if (e === 'right') { flash = '쌩! 정답이야 ❄'; flashColor = '#1c7a4c'; flashTime = 1.6; opts.onCard(ride.cards[ride.index] || null); }
        if (e === 'wrong') {
          flash = ride.cards[ride.index].side ? '이 카드는 대변! 다시' : '이 카드는 차변! 다시';
          flashColor = '#c2362c'; flashTime = 2; shake = 1; // 틀리면 속도도 줄어든다.
        }
        if (e === 'right' || e === 'coin') opts.onScore(ride.score, ride.got, ride.points);
      });
      draw(dt);
      frame = requestAnimationFrame(tick);
    }

    const steer = (side) => {
      if (side !== ride.lane && !ride.finished && opts.onEvent) opts.onEvent('turn');
      ride = Object.assign({}, ride, { lane: side });
    };
    const key = (e) => {
      if (e.key === 'ArrowLeft') steer(0);
      if (e.key === 'ArrowRight') steer(1);
    };
    document.addEventListener('keydown', key);
    cv.addEventListener('pointerdown', (e) => steer(e.offsetX > cv.clientWidth / 2 ? 1 : 0));
    opts.onCard(opts.cards[0] || null);
    frame = requestAnimationFrame(tick);

    return {
      steer,
      stop() { cancelAnimationFrame(frame); document.removeEventListener('keydown', key); },
    };
  }

  root.MoaSled = { start };
})(this);
