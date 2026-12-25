/* 3D 모형. 모두 코드로 만들며 외부 그림이나 상표를 쓰지 않는다. */
(function (root) {
  'use strict';
  if (!root.THREE) return;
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
    latte: {liquid: 0xc99a6b, height: .42, top: .165, bottom: .13},
    boba: {liquid: 0xd2a679, height: .46, top: .165, bottom: .125},
    bingsu: {liquid: 0xf6fbff}, soup: {liquid: 0xf0933c}, steak: {liquid: 0x8a4a2c}, dessert: {liquid: 0xf6b3bd},
  };
  const plate = (r, color = 0xfffdf7) => { const g = new T.Group(); g.add(mesh(tube(r, r * .72, .035, 28), mat(color, .35), 0, .025, 0)); g.add(mesh(tube(r * .74, r * .74, .012, 24), mat(0xeee7da, .5), 0, .044, 0)); return g; };
  // 그릇에 담긴 메뉴. 출렁이는 부분만 liquid에 넣는다.
  const DISHES = {
    bingsu(body, top) {
      body.add(mesh(tube(.2, .1, .17, 24), glass(0xbfe9f2, .55), 0, .1, 0)); body.add(mesh(tube(.1, .12, .03), mat(0xdff3f6, .3), 0, .015, 0));
      top.add(blob(mat(0xf8fcff, .9), 0, 0, 0, .185, .16, .185));
      for (let i = 0; i < 7; i++) top.add(blob(mat(0x6d2f35), Math.cos(i * .9) * .1, .115, Math.sin(i * .9) * .1, .032));
      top.add(blob(mat(0xe8433f, .4), 0, .19, 0, .06, .07, .06)); const leaf = blob(mat(0x5aa152), .01, .255, 0, .045, .012, .03); top.add(leaf);
      return () => .19;
    },
    soup(body, top) {
      body.add(plate(.2, 0xd5e4ee));
      body.add(mesh(once('bowl', () => new T.CylinderGeometry(.19, .11, .16, 26, 1, true)), once('bowlm', () => new T.MeshStandardMaterial({color: 0xfffdf7, roughness: .35, side: T.DoubleSide})), 0, .13, 0));
      top.add(mesh(tube(.172, .165, .012, 24), mat(0xf0933c, .3))); top.add(mesh(tube(.05, .05, .016, 16), mat(0xfff3dc), .03, 0, -.02));
      for (const [x, z] of [[-.07, .05], [.08, .06], [-.03, -.09]]) top.add(blob(mat(0x5e9b4a), x, .01, z, .02, .008, .014));
      return fill => .1 + .09 * fill;
    },
    steak(body, top) {
      body.add(plate(.225));
      const meat = mesh(soft(.23, .065, .17, .03), mat(0x7a3d25, .6), -.03, 0, .02); meat.rotation.y = .35; top.add(meat);
      for (const x of [-.09, -.03, .03]) { const line = mesh(soft(.014, .008, .15, .003), mat(0x3f1d12), x, .064, .02); line.rotation.y = .75; top.add(line); }
      top.add(blob(mat(0xffe28a, .4), -.03, .085, .02, .035, .018, .03));
      for (const [x, z, c] of [[.12, -.07, 0x5e9b4a], [.15, -.01, 0x5e9b4a], [.07, -.12, 0xf08a3a], [0, -.13, 0xf08a3a]]) top.add(blob(mat(c), x, .035, z, .035));
      return () => .05;
    },
    dessert(body, top) {
      for (const [r, y] of [[.2, 0], [.15, .2], [.1, .38]]) { const p = plate(r); p.position.y = y; body.add(p); }
      body.add(mesh(tube(.014, .014, .52, 8), mat(0xe3b04b, .3), 0, .27, 0)); body.add(blob(mat(0xe3b04b, .3), 0, .55, 0, .03));
      const sweets = [0xf6b3bd, 0xb8dca4, 0xfff0c4, 0x8a5136, 0xd9b8ec];
      for (const [r, y, n] of [[.135, .08, 6], [.095, .28, 5], [.055, .455, 3]]) for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + y * 5, x = Math.cos(a) * r, z = Math.sin(a) * r;
        top.add(mesh(tube(.04, .042, .05, 12), mat(sweets[(i + n) % 5], .6), x, y, z)); if (i % 2) top.add(blob(mat(0xe8433f, .4), x, y + .035, z, .016));
      }
      return () => 0;
    },
  };
  // 음료. userData.liquid를 기울이고 높이를 바꿔 출렁임을 보인다.
  function item(kind) {
    const m = MENU[kind], g = new T.Group(), body = new T.Group();
    g.add(body);
    const shade = mesh(once('disc', () => new T.CircleGeometry(.2, 24)), once('shade', () => new T.MeshBasicMaterial({color: 0x0b1430, transparent: true, opacity: .32, depthWrite: false})), 0, .006, 0);
    shade.rotation.x = -Math.PI / 2; g.add(shade);
    const liquid = new T.Group();
    let level = fill => (kind === 'coffee' ? .1 + .15 * fill : .06 + (m.height - .1) * fill);
    if (DISHES[kind]) level = DISHES[kind](body, liquid);
    else if (kind === 'coffee') {
      body.add(mesh(tube(m.top, m.bottom, m.height, 24, true), once('cup', () => new T.MeshStandardMaterial({color: 0xfffaf0, roughness: .4, side: T.DoubleSide})), 0, m.height / 2 + .03, 0));
      body.add(mesh(tube(.2, .15, .035), mat(0xf27d6b, .5), 0, .025, 0));
      const handle = mesh(once('handle', () => new T.TorusGeometry(.065, .02, 8, 16)), mat(0xfffaf0, .4), .19, .17, 0); body.add(handle);
      liquid.add(mesh(tube(.155, .15, .012), mat(m.liquid, .3)));
      liquid.add(mesh(tube(.07, .07, .016), mat(0xd9a679, .5)));
    } else {
      liquid.add(mesh(tube(.15, .115, .3), once('l' + kind, () => new T.MeshStandardMaterial({color: m.liquid, roughness: .2, transparent: kind === 'water', opacity: .8})), 0, -.15, 0));
      body.add(mesh(tube(m.top, m.bottom, m.height), glass(0xe4f8ff, .3), 0, m.height / 2 + .01, 0));
      const lip = mesh(once('lip', () => new T.TorusGeometry(.163, .009, 6, 28)), mat(0xffffff, .3), 0, m.height + .01, 0); lip.rotation.x = Math.PI / 2; body.add(lip);
      if (kind === 'juice') {
        const straw = mesh(tube(.017, .017, .52, 8), mat(0xfff3d8), .05, .36, 0); straw.rotation.z = -.22; body.add(straw);
        const slice = mesh(tube(.09, .09, .02, 20), mat(0xffc65c), -.14, .46, 0); slice.rotation.x = Math.PI / 2; body.add(slice);
      } else if (kind === 'latte') {
        liquid.add(mesh(tube(.152, .148, .07), mat(0xfff4e2, .8), 0, .015, 0)); liquid.add(mesh(tube(.06, .06, .012, 5), mat(0xb07a4b), 0, .054, 0));
        body.add(mesh(tube(.185, .15, .03), mat(0xb98556), 0, .015, 0));
      } else if (kind === 'boba') {
        for (let i = 0; i < 9; i++) body.add(blob(mat(0x2f1c18, .3), Math.cos(i * 2.4) * (.02 + i * .006), .05 + (i % 3) * .035, Math.sin(i * 2.4) * (.02 + i * .006), .025));
        const straw = mesh(tube(.03, .03, .56, 10), mat(0xf27d6b), .03, .42, 0); straw.rotation.z = -.14; body.add(straw);
        const lid = blob(glass(0xffffff, .35), 0, .465, 0, .16, .08, .16); body.add(lid);
      } else for (const [x, z, a] of [[-.05, .03, .4], [.055, -.03, .9]]) {
        const ice = mesh(soft(.085, .085, .085, .015), glass(0xffffff, .65), x, -.06, z); ice.rotation.set(a, a, 0); liquid.add(ice);
      }
    }
    body.add(liquid);
    g.userData = {body, liquid, shade, level};
    return g;
  }

  function ears(kind, fur, look, head) {
    const add = (material, x, y, z, a, b, c, turn = 0) => { const m = blob(material, x, y, z, a, b, c); m.rotation.z = turn; head.add(m); return m; };
    const cone = (r, h, seg = 4) => once('cone' + r + h + seg, () => new T.ConeGeometry(r, h, seg));
    const pink = mat(0xffb9b4);
    for (const s of [-1, 1]) {
      if (kind === 'long') { add(fur, s * .17, .52, 0, .095, .32, .07, -s * .16); add(pink, s * .17, .52, .05, .05, .22, .04, -s * .16); }
      else if (kind === 'round' || kind === 'panda') { const c = kind === 'panda' ? mat(0x2d2a30) : fur; add(c, s * .32, .3, 0, .15, .15, .15); if (kind === 'round') add(mat(0xf3cdaa), s * .32, .3, .08, .09, .09, .08); else add(c, s * .16, .02, .34, .1, .12, .05, s * .4); }
      else if (kind === 'big') { add(fur, s * .43, .17, 0, .22, .22, .1); add(mat(0xf1dfe0), s * .43, .16, .06, .14, .14, .06); }
      else if (kind === 'flop') add(fur, s * .4, .08, .02, .1, .25, .13, s * .28);
      else if (kind === 'point') { const e = mesh(cone(.17, .32), fur, s * .24, .42, 0); e.rotation.set(0, Math.PI / 4, -s * .22); head.add(e); const i = mesh(cone(.09, .19), pink, s * .235, .39, .075); i.rotation.copy(e.rotation); head.add(i); }
      else if (kind === 'tuft') { const e = mesh(cone(.09, .28, 8), fur, s * .25, .4, .05); e.rotation.z = -s * .5; head.add(e); add(mat(0xf6e6c8), s * .16, .03, .27, .15, .16, .11); }
      else if (kind === 'wool') add(fur, s * .43, .02, 0, .15, .07, .09, -s * .4);
      else if (kind === 'antler') {
        add(fur, s * .4, .16, 0, .15, .07, .06, s * .3); const horn = mat(0x8a5f3d);
        const stem = mesh(tube(.025, .032, .36, 8), horn, s * .2, .5, 0); stem.rotation.z = -s * .35; head.add(stem);
        const twig = mesh(tube(.02, .024, .18, 8), horn, s * .3, .54, 0); twig.rotation.z = -s * 1.1; head.add(twig);
      }
    }
    if (kind === 'wool') for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI; add(mat(0xffffff), Math.cos(a) * .34, .14 + Math.sin(a) * .27, .06, .14, .13, .16); }
    if (kind === 'mane') for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; add(mat(0xb5672d), Math.cos(a) * .42, Math.sin(a) * .4, -.08, .17, .17, .16); }
    if (kind === 'spikes') for (let i = 0; i < 4; i++) { const e = mesh(cone(.12, .28, 6), mat(0xf4c94f), 0, .47 - i * .06, .16 - i * .18); e.rotation.x = -.2 - i * .4; head.add(e); }
  }
  const EXTRAS = {
    none() {},
    camera(g) { g.add(mesh(soft(.26, .18, .12, .03), mat(0x394a63), 0, .4, .3)); g.add(blob(mat(0xbfe6f5, .2), 0, .49, .38, .06, .06, .03)); },
    pillow(g) { const p = mesh(once('pillow', () => new T.TorusGeometry(.27, .1, 10, 20, 4.9)), mat(0xf6cf67), 0, .69, 0); p.rotation.set(Math.PI / 2, 0, -.9); g.add(p); },
    scarf(g) { const p = mesh(once('scarf', () => new T.TorusGeometry(.25, .075, 10, 22)), mat(0xe5674f), 0, .68, 0); p.rotation.x = Math.PI / 2; g.add(p); const tail = blob(mat(0xe5674f), .12, .5, .29, .07, .18, .04); tail.rotation.z = .15; g.add(tail); },
    cap(g, head, color = 0xe5563f) { const c = blob(mat(color), 0, .25, 0, .36, .22, .35); head.add(c); head.add(blob(mat(color), 0, .22, .36, .22, .03, .16)); },
    pilot(g, head) { head.add(mesh(tube(.4, .33, .15, 24), mat(0x22314f), 0, .4, 0)); head.add(mesh(tube(.335, .335, .07, 24), mat(0xf4c14f, .35), 0, .31, 0)); head.add(blob(mat(0x141d30, .3), 0, .28, .33, .2, .025, .1)); head.add(blob(mat(0xf4c14f, .3), 0, .41, .36, .05, .05, .02)); },
    lens(head, x, material) { const r = mesh(once('lens', () => new T.TorusGeometry(.105, .016, 8, 24)), material, x, .03, .41); head.add(r); },
    glasses(g, head) { for (const s of [-1, 1]) EXTRAS.lens(head, s * .16, mat(0x33303a, .4)); head.add(mesh(soft(.1, .018, .018, .005), mat(0x33303a, .4), 0, .03, .43)); },
    monocle(g, head) { EXTRAS.lens(head, .16, mat(0xe3b04b, .3)); const c = mesh(tube(.006, .006, .3, 6), mat(0xe3b04b, .3), .27, -.13, .38); head.add(c); },
    shades(g, head) { for (const s of [-1, 1]) head.add(blob(mat(0x17171d, .2), s * .16, .03, .38, .125, .09, .045)); head.add(mesh(soft(.2, .025, .03, .008), mat(0x17171d, .2), 0, .05, .41)); },
    headphones(g, head) { const b = mesh(once('band', () => new T.TorusGeometry(.43, .03, 8, 24, Math.PI)), mat(0x2f3f5c, .4), 0, .04, 0); head.add(b); for (const s of [-1, 1]) head.add(blob(mat(0xf2b431, .4), s * .44, .02, 0, .07, .13, .12)); },
    headband(g, head) { const b = mesh(once('hband', () => new T.CylinderGeometry(.385, .42, .09, 26, 1, true)), mat(0xe5563f), 0, .2, 0); head.add(b); },
    book(g) { const b = mesh(soft(.4, .28, .06, .015), mat(0x3f7f6d), 0, .26, .42); b.rotation.x = -.35; g.add(b); const p = mesh(soft(.35, .23, .02, .006), mat(0xfffaf0), 0, .3, .38); p.rotation.x = -.35; g.add(p); },
    flower(g) { g.add(mesh(tube(.02, .02, .26, 6), mat(0x5e9b4a), .16, .42, .34)); for (const [x, y, c] of [[.16, .6, 0xf27d6b], [.08, .55, 0xffd55c], [.24, .55, 0xf6b3bd]]) { g.add(blob(mat(c), x, y, .36, .065)); g.add(blob(mat(0xfff8d8), x, y, .42, .025)); } },
    gradcap(g, head) { head.add(mesh(tube(.27, .29, .14, 20), mat(0x22283a), 0, .36, 0)); const t = mesh(soft(.64, .035, .64, .012), mat(0x22283a), 0, .43, 0); t.rotation.y = .5; head.add(t); head.add(mesh(tube(.012, .012, .24, 6), mat(0xf4c14f), .3, .34, .16)); head.add(blob(mat(0xf4c14f), .3, .22, .16, .035, .05, .035)); },
    bowtie(g) { for (const s of [-1, 1]) { const b = mesh(once('tie', () => new T.ConeGeometry(.09, .16, 4)), mat(0xd3423f), s * .085, .62, .27); b.rotation.z = s * Math.PI / 2; g.add(b); } g.add(blob(mat(0xa82f30), 0, .62, .29, .035)); },
    chef(g, head) { head.add(mesh(tube(.27, .25, .17, 22), mat(0xffffff), 0, .4, 0)); for (const [x, z] of [[0, 0], [-.17, .05], [.17, .05], [0, .16], [0, -.15]]) head.add(blob(mat(0xffffff), x, .54, z, .16, .13, .16)); },
    medal(g) { for (const s of [-1, 1]) { const r = mesh(soft(.05, .26, .02, .006), mat(0x3f74c4), s * .07, .46, .3); r.rotation.z = s * .3; g.add(r); } g.add(blob(mat(0xf4c14f, .25), 0, .42, .33, .085, .085, .025)); },
    crown(g, head) { head.add(mesh(tube(.2, .19, .09, 20), mat(0xf4c14f, .25), 0, .42, 0)); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const p = mesh(once('spire', () => new T.ConeGeometry(.045, .13, 6)), mat(0xf4c14f, .25), Math.sin(a) * .17, .52, Math.cos(a) * .17); head.add(p); } head.add(blob(mat(0xe8433f, .2), 0, .42, .2, .035)); },
  };
  function guest({look}) {
    const g = new T.Group(), fur = mat(look.fur), dark = mat(0x33252a, .4), cloth = mat(look.cloth);
    g.add(blob(cloth, 0, .32, 0, .36, .42, .3));
    const head = new T.Group(); head.position.y = 1; g.add(head);
    head.add(blob(fur, 0, 0, 0, .44, .4, .4));
    if (look.beak && look.ears === 'none') head.add(blob(mat(0xfffaf2), 0, -.05, .1, .34, .32, .32));
    ears(look.ears, fur, look, head);
    for (const s of [-1, 1]) {
      head.add(blob(look.ears === 'panda' ? mat(0xffffff, .3) : dark, s * .16, .03, .37 + (look.ears === 'panda' ? .02 : 0), .05, look.shut ? .014 : .062, .03));
      if (!look.shut && look.extra !== 'shades') head.add(blob(mat(look.ears === 'panda' ? 0x302431 : 0xffffff), s * .16 - .012, .05, look.ears === 'panda' ? .42 : .399, .016));
      head.add(blob(mat(0xffa79b), s * .27, -.1, .31, .065, .042, .03));
      const arm = blob(cloth, s * .36, .45, .12, .1, .22, .1); arm.rotation.z = s * .5; g.add(arm);
    }
    if (look.beak) { const b = mesh(once('beak', () => new T.ConeGeometry(.075, .17, 10)), mat(0xf6a33a, .5), 0, -.07, .46); b.rotation.x = Math.PI / 2; head.add(b); }
    else { head.add(blob(mat(0xfff8ee), 0, -.1, .35, .14, .1, .08)); head.add(blob(dark, 0, -.06, .43, .036, .026, .02)); }
    if (!look.beak) {
      const smile = mesh(once('smile', () => new T.TorusGeometry(.044, .009, 6, 12, Math.PI * .8)), dark, 0, -.094, .43);
      smile.rotation.z = Math.PI * 1.1; head.add(smile);
    }
    EXTRAS[look.extra](g, head);
    g.userData = {head};
    return g;
  }

  // 승무원의 장갑 낀 손과 쟁반
  const HANDS = {cabin: [0x1f5f6b, 0xf4b860, 0x274b6d], cafe: [0xfff4e2, 0x9a6238, 0xc98f58], banquet: [0x22252f, 0xdfe4ea, 0x8f9db0]};
  function tray(id) {
    const [cloth, rim, top] = HANDS[id];
    const g = new T.Group();
    g.add(mesh(soft(2.2, .07, 1.52, .035), mat(rim, .4), 0, -.085, 0));
    g.add(mesh(soft(2.08, .05, 1.4, .025), mat(top, .85), 0, -.055, 0));
    for (const s of [-1, 1]) {
      g.add(blob(mat(0xffffff, .6), s * .93, -.13, .74, .2, .12, .17));
      const thumb = blob(mat(0xffffff, .6), s * .84, .01, .68, .065, .055, .14); g.add(thumb);
      const sleeve = mesh(tube(.17, .22, .9, 16), mat(cloth), s * 1.1, -.42, 1.15); sleeve.rotation.set(-1.05, 0, s * .25); g.add(sleeve);
      const cuff = mesh(tube(.185, .185, .09, 16), mat(id === 'cafe' ? 0x3f7f6d : rim, .4), s * 1, -.24, .87); cuff.rotation.copy(sleeve.rotation); g.add(cuff);
    }
    return g;
  }

  const ROW = 3, ROWS = 36, LENGTH = ROW * ROWS, MID = -LENGTH / 2 + 8;
  const FURS = [0xf2d1a8, 0xa9774f, 0xd9dde3, 0xf5efe4, 0xe59f62, 0x8d99a8], CLOTHES = [0xf5b84f, 0x72b8a5, 0xe67f76, 0x7f8fd0, 0xf3e6cf];
  // 긴 공간을 통째로 만들고 그룹만 움직인다. 같은 모양은 한 번에 그린다.
  function hall(colors, half, high) {
    const g = new T.Group(), spot = new T.Object3D(), tint = new T.Color(), crowd = {bodies: [], heads: [], ears: []};
    const flat = (w, h, material, x, y, z, rx, ry = 0) => { const m = mesh(new T.PlaneGeometry(w, h), material, x, y, z); m.rotation.set(rx, ry, 0); g.add(m); return m; };
    flat(half * 2, LENGTH, mat(colors.floor, 1), 0, -1.25, MID, -Math.PI / 2);
    flat(1.75, LENGTH, mat(colors.aisle, 1), 0, -1.24, MID, -Math.PI / 2);
    flat(half * 2, LENGTH, mat(colors.ceiling, 1), 0, high, MID, Math.PI / 2);
    for (const s of [-1, 1]) {
      flat(LENGTH, high + 1.3, mat(colors.wall, 1), s * half, (high - 1.3) / 2, MID, 0, -s * Math.PI / 2);
      g.add(mesh(new T.BoxGeometry(.07, .03, LENGTH), new T.MeshBasicMaterial({color: colors.line}), s * .92, -1.22, MID));
    }
    const tools = {
      g, line: (w, h, material, x, y) => g.add(mesh(new T.BoxGeometry(w, h, LENGTH), material, x, y, MID)),
      // p = [x, y, z, 앞뒤 기울기, 크기, 색]
      copies(geometry, material, list) {
        const m = new T.InstancedMesh(geometry, typeof material === 'number' ? mat(material) : material, list.length);
        list.forEach((p, i) => { spot.position.set(p[0], p[1], p[2]); spot.rotation.set(p[3] || 0, 0, 0); spot.scale.setScalar(p[4] || 1); spot.updateMatrix(); m.setMatrixAt(i, spot.matrix); if (p[5]) m.setColorAt(i, tint.setHex(p[5])); });
        m.frustumCulled = false; g.add(m); return m;
      },
      sit(x, y, z, n) {
        const fur = FURS[n % FURS.length];
        crowd.bodies.push([x, y, z, 0, .36, CLOTHES[n % CLOTHES.length]]); crowd.heads.push([x, y + .62, z - .02, 0, .34, fur]);
        crowd.ears.push([x - .23, y + .9, z - .02, 0, .12, fur], [x + .23, y + .9, z - .02, 0, .12, fur]);
      },
      each(see) { for (let r = -2; r < ROWS - 3; r++) for (const s of [-1, 1]) see(-r * ROW, s, r, s === (Math.abs(r) % 2 ? 1 : -1), Math.abs(r * 7 + (s > 0 ? 3 : 0))); },
      done(look) { for (const list of Object.values(crowd)) tools.copies(ball, 0xffffff, list); g.userData = {row: ROW, ...look}; return g; },
    };
    return tools;
  }
  const lamp = color => new T.MeshBasicMaterial({color});
  const pill = r => once('pill' + r, () => { const c = new T.CylinderGeometry(r, r, .06, 24); c.rotateZ(Math.PI / 2); c.scale(1, 1.3, .85); return c; });

  const ROOMS = {
    cabin() {
      const h = hall({floor: 0x5d7f95, aisle: 0xe9a08b, ceiling: 0xfff9ee, wall: 0xfdf3e3, line: 0xffd98a}, 4.1, 3.9), back = [], base = [], rest = [], panes = [];
      for (const s of [-1, 1]) { h.line(1.7, .8, mat(0xf3e4cd), s * 3.2, 3.1); h.line(.06, .05, lamp(0xfff0b8), s * 2.33, 2.72); }
      h.each((z, s, r, mine, n) => {
        for (const x of [1.72, 2.95]) {
          back.push([s * x, -.75, z - .62, -.1]); base.push([s * x, -.95, z]); rest.push([s * x, .7, z - .74, -.1]);
          const k = n + (x > 2 ? 5 : 0); if (!(mine && x < 2) && k % 4) h.sit(s * x, -.1, z - .1, k);
        }
        panes.push([s * 4.04, 1.35, z]);
      });
      h.copies(soft(1.1, 1.5, .3, .1), 0x2f8f93, back); h.copies(soft(1.1, .42, 1.05, .1), 0x257579, base); h.copies(soft(.72, .3, .16, .06), 0xfff4e0, rest);
      h.copies(pill(.56), 0xe5d6c0, panes); h.copies(pill(.44), lamp(0x9adcf7), panes.map(p => [p[0] * .99, p[1], p[2]]));
      return h.done({seatX: 1.68, seatY: -.35, sky: 0xf6dfc4});
    },
    cafe() {
      const h = hall({floor: 0xcf9a68, aisle: 0xf0d3a4, ceiling: 0xfff8ea, wall: 0xa9cfc0, line: 0xfff1d2}, 4.6, 4.1), stools = [], tops = [], legs = [], mugs = [], pots = [], leaves = [], glassy = [], frames = [], cords = [], shades = [], bulbs = [];
      for (const s of [-1, 1]) { h.line(.1, 1, mat(0x7d5236), s * 4.55, -.75); h.line(.14, .08, mat(0xfff4e2), s * 4.52, -.22); h.line(.12, .12, mat(0x7d5236), s * 2.35, 3.95); }
      h.each((z, s, r, mine, n) => {
        stools.push([s * 1.68, -.85, z + .1], [s * 3.5, -.85, z - .1]); tops.push([s * 2.62, -.32, z]); legs.push([s * 2.62, -.8, z]);
        mugs.push([s * 2.45, -.22, z + .14, 0, 1, [0xf27d6b, 0xffd55c, 0xffffff][n % 3]]);
        if (!mine && n % 3) h.sit(s * 1.75, -.05, z + .05, n); if (n % 4) h.sit(s * 3.5, -.05, z - .1, n + 2);
        frames.push([s * 4.56, 1.35, z]); for (const d of [-.62, .62]) glassy.push([s * 4.5, 1.35, z + d]);
        if (r % 2) { pots.push([s * 4.05, -1.02, z + 1.5]); for (let i = 0; i < 5; i++) leaves.push([s * 4.05 + Math.cos(i * 1.3) * .2, -.45 + (i % 3) * .22, z + 1.5 + Math.sin(i * 1.3) * .2, i, .26, i % 2 ? 0x4f9a5f : 0x6cb56e]); }
        cords.push([s * 2.35, 3.35, z]); shades.push([s * 2.35, 2.78, z]); bulbs.push([s * 2.35, 2.62, z]);
      });
      h.copies(tube(.3, .24, .8, 18), 0xe9826b, stools); h.copies(tube(.62, .6, .07, 28), 0xfff6e6, tops); h.copies(tube(.06, .16, .9, 12), 0x5b4334, legs); h.copies(tube(.09, .07, .15, 14), 0xffffff, mugs);
      h.copies(tube(.26, .18, .46, 16), 0xf4efe4, pots); h.copies(ball, 0xffffff, leaves);
      h.copies(once('wframe', () => new T.BoxGeometry(.06, 2.35, 2.62)), 0xfff4e2, frames); h.copies(once('wglass', () => new T.BoxGeometry(.06, 2.1, 1.12)), lamp(0xbfe8f3), glassy);
      h.copies(tube(.012, .012, 1.1, 6), 0x3c3029, cords); h.copies(once('shade2', () => new T.ConeGeometry(.42, .34, 24, 1, true)), once('shademat', () => new T.MeshStandardMaterial({color: 0xf2b431, roughness: .6, side: T.DoubleSide})), shades); h.copies(ball, lamp(0xfff3c4), bulbs.map(p => [...p, 0, .13]));
      return h.done({seatX: 1.68, seatY: -.35, sky: 0xe6efdc});
    },
    banquet() {
      const h = hall({floor: 0x5b2f4c, aisle: 0xb8384a, ceiling: 0x6b4460, wall: 0x7d3a55, line: 0xf0c566}, 4.6, 4.6), chairs = [], seats = [], cloths = [], tops = [], vases = [], blooms = [], pillars = [], caps = [], drapes = [], rings = [], candles = [], stars = [];
      for (const s of [-1, 1]) { h.line(.12, .9, mat(0x5a2840), s * 4.55, -.8); h.line(.16, .07, mat(0xe3b04b, .3), s * 4.52, -.32); h.line(.2, .16, mat(0xe3b04b, .3), s * 4.5, 4.3); }
      h.each((z, s, r, mine, n) => {
        chairs.push([s * 1.72, -.72, z - .34, -.06], [s * 3.72, -.72, z - .4, -.06]); seats.push([s * 1.72, -.75, z + .05], [s * 3.72, -.75, z - .05]);
        cloths.push([s * 2.72, -.8, z]); tops.push([s * 2.72, -.31, z]); vases.push([s * 2.72, -.16, z]);
        for (let i = 0; i < 4; i++) blooms.push([s * 2.72 + Math.cos(i * 1.6) * .1, .04 + (i % 2) * .08, z + Math.sin(i * 1.6) * .1, 0, .1, [0xffffff, 0xf6b3bd, 0xffe28a, 0xf27d6b][(n + i) % 4]]);
        if (!mine && n % 3) h.sit(s * 1.75, -.05, z + .05, n); if (n % 5) h.sit(s * 3.72, -.05, z - .05, n + 1);
        pillars.push([s * 4.4, 1.65, z + 1.5]); caps.push([s * 4.4, 4.05, z + 1.5], [s * 4.4, -.85, z + 1.5]);
        for (const d of [-.9, -.55, .55, .9]) drapes.push([s * 4.5, 1.7, z + d]);
        if (s > 0 && r % 2) { rings.push([0, 4.25, z]); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; candles.push([Math.cos(a) * .95, 4.36, z + Math.sin(a) * .95, 0, .085]); stars.push([Math.cos(a) * .55, 4.05 + (i % 2) * .14, z + Math.sin(a) * .55, 0, .055]); } }
      });
      h.copies(soft(.74, 1.05, .1, .05), 0xe3b04b, chairs); h.copies(soft(.72, .3, .7, .08), 0xf6ead9, seats);
      h.copies(tube(.74, .86, .95, 28), 0xfffaf2, cloths); h.copies(tube(.75, .75, .04, 28), 0xffffff, tops); h.copies(tube(.05, .08, .26, 14), 0xe3b04b, vases); h.copies(ball, 0xffffff, blooms);
      h.copies(tube(.2, .22, 4.8, 18), 0xf3e2c8, pillars); h.copies(once('cap', () => new T.BoxGeometry(.56, .22, .56)), 0xe3b04b, caps); h.copies(tube(.17, .22, 3.6, 10), 0xb8384a, drapes);
      const hoop = once('hoop', () => { const c = new T.TorusGeometry(.95, .05, 8, 36); c.rotateX(Math.PI / 2); return c; });
      h.copies(hoop, 0xe3b04b, rings); h.copies(ball, lamp(0xfff0b8), candles); h.copies(ball, lamp(0xffffff), stars);
      return h.done({seatX: 1.68, seatY: -.35, sky: 0x8a5a68});
    },
  };
  // 한 번 만든 공간은 다시 쓴다.
  const room = id => once('room' + id, ROOMS[id]);
  const color = kind => MENU[kind].liquid;
  root.Props = {item, guest, tray, room, blob, mat, color};
})(globalThis);
