/* 규칙의 상태를 읽어 3D로 그린다. 상태를 바꾸지 않는다. */
(function (root) {
  'use strict';
  const T = root.THREE, RAD = Math.PI / 180, STOP_Z = -2.35;
  const ease = u => u * u * (3 - 2 * u), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function create(canvas, venue, {calm = false} = {}) {
    let renderer;
    try { renderer = new T.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'}); }
    catch { return {supported: false, draw() {}, resize() {}, dispose() {}, restart() {}}; }
    renderer.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 1, .1, 60);
    scene.background = new T.Color(0xf6dfc4); scene.fog = new T.Fog(0xf6dfc4, 13, 34);
    scene.add(new T.HemisphereLight(0xfff7e8, 0x7b8fa5, 2.1));
    const sun = new T.DirectionalLight(0xfff0d5, 2.1); sun.position.set(-3, 6, 5); scene.add(sun);
    const world = Props.room(venue.id), tray = Props.tray(), rig = new T.Group();
    scene.add(world, rig); rig.add(tray);
    const glow = new T.Mesh(new T.TorusGeometry(.225, .022, 8, 32), new T.MeshBasicMaterial({color: 0xffe35a})); glow.rotation.x = Math.PI / 2;
    const glows = [glow, glow.clone(), glow.clone(), glow.clone()]; tray.add(...glows);

    let cups = new Map(), guests = [], loose = [], lastWalker = null, index = 0, roll = 0, bob = 0, shown = null;
    const drops = Array.from({length: 60}, () => { const m = Props.blob(Props.mat(0x7fd0f5, .3), 0, -9, 0, .04); m.visible = false; scene.add(m); return {m, v: new T.Vector3(), life: 0}; });
    let nextDrop = 0;
    function splash(at, color, n, power) {
      for (let i = 0; i < n; i++) {
        const d = drops[nextDrop++ % drops.length]; d.m.material = Props.mat(color, .3); d.m.visible = true; d.life = .9; d.m.position.copy(at);
        d.m.scale.setScalar(.022 + Math.random() * .035); d.v.set((Math.random() - .5) * power, 1 + Math.random() * power, (Math.random() - .5) * power);
      }
    }
    const COLORS = {water: 0x7fd0f5, coffee: 0x6b3d24, juice: 0xff9d2e};
    const at = new T.Vector3();

    function restart() {
      for (const {g} of guests) world.remove(g);
      for (const g of cups.values()) tray.remove(g);
      for (const l of loose) l.g.parent?.remove(l.g);
      cups = new Map(); guests = []; loose = []; lastWalker = null; index = 0; roll = 0; shown = null;
      for (const d of drops) { d.m.visible = false; d.life = 0; }
    }
    function resize() {
      const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
      renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // 세로 화면에서는 쟁반이 폭의 약 70%가 되게 거리를 맞춘다.
      const far = clamp(2.2 / (2 * Math.tan(25 * RAD) * camera.aspect * .72), 4.7, 7.4);
      camera.position.set(0, far * Math.sin(27 * RAD), far * Math.cos(27 * RAD));
      camera.updateProjectionMatrix();
    }
    function seat(round) {
      if (round.walker === lastWalker) return;
      lastWalker = round.walker; index++;
      const g = Props.guest(round.walker.guest.id), side = index % 2 ? 1 : -1, {row, seatX, seatY} = world.userData;
      g.position.set(side * seatX, seatY, -index * row + .1); g.rotation.y = -side * .35; world.add(g);
      guests.push({g, side, mood: 0, joy: 0, lean: 0});
      if (guests.length > 3) world.remove(guests.shift().g);
      shown = guests.at(-1);
    }
    function react(events, round) {
      for (const e of events) {
        if (e.type === 'deliver') {
          const cup = cups.get(e.id);
          if (cup) { cup.getWorldPosition(at); cups.delete(e.id); scene.attach(cup); loose.push({g: cup, served: true, from: at.clone(), to: shown, life: 0}); }
          if (shown) shown.joy = 1.4;
        } else if (e.type === 'pass') { if (shown) shown.mood = -1; }
        else if (e.type === 'spill') {
          const cup = cups.get(e.id), it = round.tray.items.find(i => i.id === e.id);
          if (cup) {
            cups.delete(e.id); scene.attach(cup); cup.userData.shade.visible = false; cup.getWorldPosition(at); splash(at.setY(at.y + .3), COLORS[e.kind], 16, 2.6);
            loose.push({g: cup, v: new T.Vector3((it?.vx || 0) * 1.3 + Math.sign(it?.x || 0) * .6, 1.2, (it?.vz || 0) * 1.3 + .3), spin: new T.Vector3((it?.vz || 0) * 5 + 2, 0, -(it?.vx || 1) * 5), life: 0});
          }
        } else if (e.type === 'overflow' && Math.random() < .35) {
          const cup = cups.get(e.id), it = round.tray.items.find(i => i.id === e.id);
          if (cup) { cup.getWorldPosition(at); splash(at.setY(at.y + .4), COLORS[it.kind], 1, 1.3); }
        }
      }
    }
    function draw(round, events, dt) {
      seat(round);
      tray.rotation.set(round.tray.tz * RAD, 0, -round.tray.tx * RAD);
      const wanted = round.walker.guest.kind; let g = 0;
      for (const ring of glows) ring.visible = false;
      for (const it of round.tray.items) {
        if (it.state !== 'on') continue;
        let cup = cups.get(it.id);
        if (!cup) { cup = Props.item(it.kind); cup.userData.born = 0; cups.set(it.id, cup); tray.add(cup); }
        cup.userData.born = Math.min(1, cup.userData.born + dt * 5);
        cup.position.set(it.x, (1 - ease(cup.userData.born)) * .5, it.z);
        const {liquid, body, level} = cup.userData;
        liquid.position.y = level(it.fill); liquid.rotation.set(-it.slosh.z * .75, 0, it.slosh.x * .75);
        body.rotation.set(clamp(it.vz * .1, -.16, .16), 0, clamp(-it.vx * .1, -.16, .16));
        if (it.kind === wanted) { const ring = glows[g++]; ring.visible = true; ring.position.set(it.x, .02, it.z); ring.scale.setScalar(1 + Math.sin(performance.now() / 160) * .05); }
      }
      react(events, round);
      const w = round.walker, u = w.mode === 'walk' ? ease(clamp(1 - w.left / 2, 0, 1)) : 1;
      world.position.z = world.userData.row * (index - 1 + u) + STOP_Z;
      bob = w.mode === 'walk' && !round.done ? bob + dt * 9 : bob;
      rig.position.y = w.mode === 'walk' && !calm ? Math.abs(Math.sin(bob)) * .025 : 0;
      for (const n of guests) {
        n.joy = Math.max(0, n.joy - dt);
        n.g.position.y = world.userData.seatY + (n.joy ? Math.abs(Math.sin(n.joy * 9)) * .16 : 0);
        // 차례가 오면 통로 쪽으로 몸을 내밀고, 지나가면 다시 들어간다.
        const out = n === shown && !round.done ? 1 : 0; n.lean += (out - n.lean) * Math.min(1, dt * 5);
        n.g.position.x = n.side * (world.userData.seatX - .5 * n.lean); n.g.rotation.z = n.side * .1 * n.lean;
        n.g.userData.head.rotation.set(n.mood < 0 ? .35 : 0, n.mood < 0 ? n.side * .5 : 0, n.joy ? Math.sin(n.joy * 10) * .15 : 0);
      }
      for (const l of loose) {
        l.life += dt;
        if (l.served) {
          const k = Math.min(1, l.life / .35), to = l.to.g.getWorldPosition(at); to.y += .75; to.z += .45;
          l.g.position.lerpVectors(l.from, to, ease(k)); l.g.position.y += Math.sin(k * Math.PI) * .5; l.g.rotation.set(0, 0, 0);
          if (l.life > .9) l.g.visible = false;
        } else {
          l.v.y -= 7 * dt; l.g.position.addScaledVector(l.v, dt);
          l.g.rotation.x += l.spin.x * dt; l.g.rotation.z += l.spin.z * dt;
        }
      }
      loose = loose.filter(l => { const keep = l.life < 2.2; if (!keep) scene.remove(l.g); return keep; });
      for (const d of drops) if (d.life > 0) { d.life -= dt; d.v.y -= 6 * dt; d.m.position.addScaledVector(d.v, dt); if (d.life <= 0) d.m.visible = false; }
      // 기체가 기우는 느낌. 최대 3도, 흔들림 줄이기에서는 0도.
      const goal = calm ? 0 : clamp(round.force.x * 1.25, -3, 3);
      roll += (goal - roll) * Math.min(1, dt * 5);
      camera.up.set(Math.sin(roll * RAD), Math.cos(roll * RAD), 0);
      camera.lookAt(0, .42, -.55 - (camera.aspect > 1 ? .2 : 0));
      renderer.render(scene, camera);
      if (!shown) return null;
      shown.g.getWorldPosition(at); at.y += 1.75; at.project(camera);
      return {x: (at.x + 1) / 2 * canvas.clientWidth, y: (1 - at.y) / 2 * canvas.clientHeight};
    }
    resize();
    return {supported: true, draw, resize, restart, info: renderer.info, setCalm(on) { calm = on; }, dispose() { renderer.dispose(); }};
  }
  root.TurbScene = {create};
})(globalThis);
