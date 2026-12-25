/* 3D 모형. 모두 코드로 만들며 외부 그림이나 상표를 쓰지 않는다. */
(function (root) {
  'use strict';
  const T = root.THREE, cache = new Map();
  const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
  const mat = (color, rough = .75) => once('m' + color + rough, () => new T.MeshStandardMaterial({color, roughness: rough}));
  const glass = (color, opacity) => once('g' + color + opacity, () => new T.MeshStandardMaterial({color, roughness: .15, transparent: true, opacity, depthWrite: false}));
  const ball = once('ball', () => new T.SphereGeometry(1, 20, 14));
  const mesh = (geometry, material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); return m; };
  const blob = (material, x, y, z, sx, sy = sx, sz = sx) => { const m = mesh(ball, material, x, y, z); m.scale.set(sx, sy, sz); return m; };
  const tube = (top, bottom, h, seg = 22, open = false) => once(['t', top, bottom, h, seg, open].join(), () => new T.CylinderGeometry(top, bottom, h, seg, 1, open));

  // 모서리가 둥근 상자. 바닥 가운데가 원점이다.
  function soft(w, h, d, r = .08) {
    return once(['s', w, h, d, r].join(), () => {
      const s = new T.Shape(), x = w / 2 - r, y = h / 2 - r, c = Math.min(r, x, y);
      s.moveTo(-x + c, -y); s.lineTo(x - c, -y); s.quadraticCurveTo(x, -y, x, -y + c); s.lineTo(x, y - c);
      s.quadraticCurveTo(x, y, x - c, y); s.lineTo(-x + c, y); s.quadraticCurveTo(-x, y, -x, y - c); s.lineTo(-x, -y + c); s.quadraticCurveTo(-x, -y, -x + c, -y);
      const g = new T.ExtrudeGeometry(s, {depth: d - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 3});
      g.translate(0, h / 2, -d / 2 + r); return g;
    });
  }

  const MENU = {
    water: {liquid: 0x7fd0f5, height: .4, top: .165, bottom: .125},
    juice: {liquid: 0xff9d2e, height: .46, top: .165, bottom: .12},
    coffee: {liquid: 0x5b321d, height: .27, top: .175, bottom: .12},
  };
  // 음료. userData.liquid를 기울이고 높이를 바꿔 출렁임을 보인다.
  function item(kind) {
    const m = MENU[kind], g = new T.Group(), body = new T.Group();
    g.add(body);
    const shade = mesh(once('disc', () => new T.CircleGeometry(.2, 24)), once('shade', () => new T.MeshBasicMaterial({color: 0x0b1430, transparent: true, opacity: .32, depthWrite: false})), 0, .006, 0);
    shade.rotation.x = -Math.PI / 2; g.add(shade);
    const liquid = new T.Group();
    if (kind === 'coffee') {
      body.add(mesh(tube(m.top, m.bottom, m.height, 24, true), once('cup', () => new T.MeshStandardMaterial({color: 0xfffaf0, roughness: .4, side: T.DoubleSide})), 0, m.height / 2 + .03, 0));
      body.add(mesh(tube(.2, .15, .035), mat(0xf27d6b, .5), 0, .025, 0));
      const handle = mesh(once('handle', () => new T.TorusGeometry(.065, .02, 8, 16)), mat(0xfffaf0, .4), .19, .17, 0); body.add(handle);
      liquid.add(mesh(tube(.155, .15, .012), mat(m.liquid, .3)));
      liquid.add(mesh(tube(.07, .07, .016), mat(0xd9a679, .5)));
    } else {
      liquid.add(mesh(tube(.15, .115, .3), once('l' + kind, () => new T.MeshStandardMaterial({color: m.liquid, roughness: .2, transparent: kind === 'water', opacity: .8})), 0, -.15, 0));
      body.add(mesh(tube(m.top, m.bottom, m.height), glass(0xe4f8ff, .3), 0, m.height / 2 + .01, 0));
      body.add(mesh(once('lip', () => new T.TorusGeometry(.163, .009, 6, 28)), mat(0xffffff, .3), 0, m.height + .01, 0)).children.at(-1).rotation.x = Math.PI / 2;
      if (kind === 'juice') {
        const straw = mesh(tube(.017, .017, .52, 8), mat(0xfff3d8), .05, .36, 0); straw.rotation.z = -.22; body.add(straw);
        const slice = mesh(tube(.09, .09, .02, 20), mat(0xffc65c), -.14, .46, 0); slice.rotation.x = Math.PI / 2; body.add(slice);
      } else for (const [x, z, a] of [[-.05, .03, .4], [.055, -.03, .9]]) {
        const ice = mesh(soft(.085, .085, .085, .015), glass(0xffffff, .65), x, -.06, z); ice.rotation.set(a, a, 0); liquid.add(ice);
      }
    }
    body.add(liquid);
    g.userData = {body, liquid, shade, level: fill => (kind === 'coffee' ? .1 + .15 * fill : .06 + (m.height - .1) * fill)};
    return g;
  }

  const LOOKS = {
    traveler: {fur: 0xfff1e0, cloth: 0xf27d6b, ears: 'long', extra: 'camera'},
    sleeper: {fur: 0xb98256, cloth: 0x5f86c9, ears: 'round', extra: 'pillow'},
  };
  function guest(id) {
    const look = LOOKS[id], g = new T.Group(), fur = mat(look.fur), dark = mat(0x33252a, .4), cloth = mat(look.cloth);
    g.add(blob(cloth, 0, .32, 0, .36, .42, .3));
    const head = new T.Group(); head.position.y = 1; g.add(head);
    head.add(blob(fur, 0, 0, 0, .44, .4, .4));
    for (const s of [-1, 1]) {
      if (look.ears === 'long') {
        const ear = blob(fur, s * .17, .52, 0, .095, .32, .07); ear.rotation.z = -s * .16; head.add(ear);
        const inner = blob(mat(0xffb9b4), s * .17, .52, .05, .05, .22, .04); inner.rotation.z = -s * .16; head.add(inner);
      } else { head.add(blob(fur, s * .32, .3, 0, .15)); head.add(blob(mat(0xe6bc91), s * .32, .3, .08, .09, .09, .08)); }
      const eye = blob(dark, s * .16, .03, .37, .05, look.extra === 'pillow' ? .014 : .062, .03); head.add(eye);
      head.add(blob(mat(0xffa79b), s * .27, -.1, .31, .065, .042, .03));
      const arm = blob(cloth, s * .36, .45, .12, .1, .22, .1); arm.rotation.z = s * .5; g.add(arm);
    }
    head.add(blob(mat(0xfff8ee), 0, -.1, .35, .14, .1, .08)); head.add(blob(dark, 0, -.06, .43, .036, .026, .02));
    if (look.extra === 'camera') { g.add(mesh(soft(.26, .18, .12, .03), mat(0x394a63), 0, .4, .3)); g.add(blob(mat(0xbfe6f5, .2), 0, .49, .38, .06, .06, .03)); }
    else { const pillow = mesh(once('pillow', () => new T.TorusGeometry(.27, .1, 10, 20, 4.9)), mat(0xf6cf67), 0, .69, 0); pillow.rotation.set(Math.PI / 2, 0, -.9); g.add(pillow); }
    g.userData = {head};
    return g;
  }

  // 승무원의 장갑 낀 손과 쟁반
  function tray() {
    const g = new T.Group();
    g.add(mesh(soft(2.2, .07, 1.52, .035), mat(0xf4b860, .4), 0, -.085, 0));
    g.add(mesh(soft(2.08, .05, 1.4, .025), mat(0x274b6d, .85), 0, -.055, 0));
    for (const s of [-1, 1]) {
      g.add(blob(mat(0xffffff, .6), s * .93, -.13, .74, .2, .12, .17));
      const thumb = blob(mat(0xffffff, .6), s * .84, .01, .68, .065, .055, .14); g.add(thumb);
      const sleeve = mesh(tube(.17, .22, .9, 16), mat(0x1f5f6b), s * 1.1, -.42, 1.15); sleeve.rotation.set(-1.05, 0, s * .25); g.add(sleeve);
      const cuff = mesh(tube(.185, .185, .09, 16), mat(0xf4b860, .4), s * 1, -.24, .87); cuff.rotation.copy(sleeve.rotation); g.add(cuff);
    }
    return g;
  }

  const ROW = 3, ROWS = 36;
  // 긴 기내를 통째로 만들고 그룹만 움직인다. 같은 모양은 한 번에 그린다.
  function room() {
    const g = new T.Group(), length = ROW * ROWS, mid = -length / 2 + 8, spot = new T.Object3D(), tint = new T.Color();
    const copies = (geometry, color, list) => {
      const m = new T.InstancedMesh(geometry, mat(color), list.length);
      list.forEach((p, i) => { spot.position.set(p[0], p[1], p[2]); spot.rotation.set(p[3] || 0, 0, 0); spot.scale.setScalar(p[4] || 1); spot.updateMatrix(); m.setMatrixAt(i, spot.matrix); if (p[5]) m.setColorAt(i, tint.setHex(p[5])); });
      m.frustumCulled = false; g.add(m); return m;
    };
    const plane = (w, h, color, x, y, rx, ry) => { const m = mesh(new T.PlaneGeometry(w, h), mat(color, 1), x, y, mid); m.rotation.set(rx, ry, 0); g.add(m); };
    plane(8.4, length, 0x5d7f95, 0, -1.25, -Math.PI / 2, 0);
    plane(1.75, length, 0xe9a08b, 0, -1.24, -Math.PI / 2, 0);
    const wall = (x, turn) => { const m = mesh(new T.PlaneGeometry(length, 5.2), mat(0xfdf3e3, 1), x, 1.3, mid); m.rotation.y = turn; g.add(m); };
    wall(-4.1, Math.PI / 2); wall(4.1, -Math.PI / 2);
    const ceiling = mesh(new T.PlaneGeometry(8.4, length), mat(0xfff9ee, 1), 0, 3.9, mid); ceiling.rotation.x = Math.PI / 2; g.add(ceiling);
    for (const s of [-1, 1]) {
      g.add(mesh(new T.BoxGeometry(1.7, .8, length), mat(0xf3e4cd), s * 3.2, 3.1, mid));
      g.add(mesh(new T.BoxGeometry(.06, .05, length), new T.MeshBasicMaterial({color: 0xfff0b8}), s * 2.33, 2.72, mid));
      g.add(mesh(new T.BoxGeometry(.07, .03, length), new T.MeshBasicMaterial({color: 0xffd98a}), s * .92, -1.22, mid));
    }
    const back = [], base = [], rest = [], panes = [], frames = [], bodies = [], heads = [], ears = [];
    const furs = [0xf2d1a8, 0xa9774f, 0xd9dde3, 0xf5efe4, 0xe59f62, 0x8d99a8], clothes = [0xf5b84f, 0x72b8a5, 0xe67f76, 0x7f8fd0, 0xf3e6cf];
    for (let r = -2; r < ROWS - 3; r++) {
      const z = -r * ROW;
      for (const s of [-1, 1]) {
        for (const x of [1.72, 2.95]) {
          back.push([s * x, -.75, z - .62, -.1]); base.push([s * x, -.95, z, 0]); rest.push([s * x, .7, z - .74, -.1]);
          const guestSeat = x === 1.72 && s === (Math.abs(r) % 2 ? 1 : -1);
          const n = Math.abs(r * 7 + (s > 0 ? 3 : 0) + (x > 2 ? 5 : 0));
          if (!guestSeat && n % 4) {
            const fur = furs[n % furs.length];
            bodies.push([s * x, -.1, z - .1, 0, .36, clothes[n % clothes.length]]); heads.push([s * x, .52, z - .12, 0, .34, fur]);
            ears.push([s * x - .23, .8, z - .12, 0, .12, fur], [s * x + .23, .8, z - .12, 0, .12, fur]);
          }
        }
        frames.push([s * 4.04, 1.35, z]); panes.push([s * 4.0, 1.35, z]);
      }
    }
    copies(soft(1.1, 1.5, .3, .1), 0x2f8f93, back); copies(soft(1.1, .42, 1.05, .1), 0x257579, base); copies(soft(.72, .3, .16, .06), 0xfff4e0, rest);
    copies(ball, 0xffffff, bodies); copies(ball, 0xffffff, heads); copies(ball, 0xffffff, ears);
    copies(once('frame', () => { const c = new T.CylinderGeometry(.56, .56, .06, 24); c.rotateZ(Math.PI / 2); c.scale(1, 1.3, .85); return c; }), 0xe5d6c0, frames);
    const pane = copies(once('pane', () => { const c = new T.CylinderGeometry(.44, .44, .06, 24); c.rotateZ(Math.PI / 2); c.scale(1, 1.3, .85); return c; }), 0x9adcf7, panes);
    pane.material = new T.MeshBasicMaterial({color: 0x9adcf7});
    g.userData = {row: ROW, seatX: 1.68, seatY: -.35};
    return g;
  }
  root.Props = {item, guest, tray, room, blob, mat};
})(globalThis);
