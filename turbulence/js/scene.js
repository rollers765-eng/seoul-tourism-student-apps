/* 규칙의 상태를 읽어 3D로 그린다. 상태를 바꾸지 않는다. */
(function (root) {
  'use strict';
  const T = root.THREE, RAD = Math.PI / 180, STOP_Z = -2.35;
  const ease = u => u * u * (3 - 2 * u), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function create(canvas, venue, {calm = false} = {}) {
    let renderer;
    try { renderer = new T.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'}); }
    catch { return {supported: false, setVenue() {}, draw() {}, resize() {}, dispose() {}, restart() {}}; }
    renderer.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 1, .1, 60);
    scene.background = new T.Color(); scene.fog = new T.Fog(0xffffff, 13, 34);
    const air = new T.HemisphereLight(0xfff7e8, 0x7b8fa5, 2.1); scene.add(air);
    const sun = new T.DirectionalLight(0xfff0d5, 2.1); sun.position.set(-3, 6, 5); scene.add(sun);
    const rig = new T.Group(), beam = new T.SpotLight(0xfff2cf, 0, 9, .42, .55, 0); scene.add(rig, beam, beam.target); beam.position.set(0, 5.5, 1.6); beam.target.position.set(0, 0, -.2);
    const night = new T.Color(0x0d0a18), day = new T.Color(); let world = null, tray = null, dim = 0;
    const glow = new T.Mesh(new T.TorusGeometry(.225, .022, 8, 32), new T.MeshBasicMaterial({color: 0xffe35a})); glow.rotation.x = Math.PI / 2;
    const glows = [glow, glow.clone(), glow.clone(), glow.clone()];

    let cups = new Map(), guests = [], loose = [], lastWalker = null, index = 0, roll = 0, bob = 0, jump = 0, shown = null;
    const drops = Array.from({length: 60}, () => { const m = Props.blob(Props.mat(0x7fd0f5, .3), 0, -9, 0, .04); m.visible = false; scene.add(m); return {m, v: new T.Vector3(), life: 0}; });
    let nextDrop = 0;
    function splash(at, color, n, power) {
      for (let i = 0; i < n; i++) {
        const d = drops[nextDrop++ % drops.length]; d.m.material = Props.mat(color, .3); d.m.visible = true; d.life = .9; d.m.position.copy(at);
        d.m.scale.setScalar(.022 + Math.random() * .035); d.v.set((Math.random() - .5) * power, 1 + Math.random() * power, (Math.random() - .5) * power);
      }
    }
    const at = new T.Vector3();

    function setVenue(next) {
      if (world) { restart(); scene.remove(world); rig.remove(tray); }
      venue = next; world = Props.room(venue.id); tray = Props.tray(venue.id); tray.add(...glows); scene.add(world); rig.add(tray); day.setHex(world.userData.sky); dim = 0;
    }
    function restart() {
      for (const {g} of guests) world.remove(g);
      for (const g of cups.values()) tray.remove(g);
      for (const l of loose) l.g.parent?.remove(l.g);
      cups = new Map(); guests = []; loose = []; lastWalker = null; index = 0; roll = bob = jump = dim = 0; shown = null;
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
      if (round.walker.no === lastWalker) return;
      lastWalker = index = round.walker.no;
      const g = Props.guest(venue.guests.find(v => v.id === round.walker.guest.id)), side = index % 2 ? 1 : -1, {row, seatX, seatY} = world.userData;
      g.position.set(side * seatX, seatY, -index * row + .1); g.rotation.y = -side * .35; world.add(g);
      guests.push({g, side, mood: 0, joy: 0, lean: 0});
      if (guests.length > 3) world.remove(guests.shift().g);
      shown = guests[guests.length - 1];
    }
    function react(events, round) {
      for (const e of events) {
        if (e.type === 'deliver') {
          const cup = cups.get(e.id);
          if (cup && shown) { cup.userData.shade.visible = false; cup.getWorldPosition(at); cups.delete(e.id); scene.attach(cup); loose.push({g: cup, served: true, from: at.clone(), to: shown, life: 0}); }
          if (shown) shown.joy = 1.4;
        } else if (e.type === 'pass') { if (shown) shown.mood = -1; }
        else if (e.type === 'spill') {
          const cup = cups.get(e.id), it = round.tray.items.find(i => i.id === e.id);
          if (cup) {
            cups.delete(e.id); scene.attach(cup); cup.userData.shade.visible = false; cup.getWorldPosition(at); splash(at.setY(at.y + .3), Props.color(e.kind), 16, 2.6);
            loose.push({g: cup, v: new T.Vector3((it?.vx || 0) * 1.3 + Math.sign(it?.x || 0) * .6, 1.2, (it?.vz || 0) * 1.3 + .3), spin: new T.Vector3((it?.vz || 0) * 5 + 2, 0, -(it?.vx || 1) * 5), life: 0});
          }
        } else if (e.type === 'overflow' && Math.random() < .35) {
          const cup = cups.get(e.id), it = round.tray.items.find(i => i.id === e.id);
          if (cup && it) { cup.getWorldPosition(at); splash(at.setY(at.y + .4), Props.color(it.kind), 1, 1.3); }
        }
      }
    }
    function draw(round, events, dt) {
      // 전달·지나침 이벤트는 walk()가 번호를 올리기 전 손님에게 속한다.
      react(events, round);
      seat(round);
      tray.rotation.set(round.tray.tz * RAD, 0, -round.tray.tx * RAD);
      const wanted = round.walker.guest.kind; let g = 0;
      for (const ring of glows) ring.visible = false;
      for (const it of round.tray.items) {
        if (it.state !== 'on') continue;
        let cup = cups.get(it.id);
        if (!cup) { cup = Props.item(it.kind); cup.userData.born = round.t === 0 ? 1 : 0; cups.set(it.id, cup); tray.add(cup); }
        cup.userData.born = Math.min(1, cup.userData.born + dt * 5);
        cup.position.set(it.x, (1 - ease(cup.userData.born)) * .5, it.z);
        const {liquid, body, level} = cup.userData;
        liquid.position.y = level(it.fill); liquid.rotation.set(-it.slosh.z * .75, 0, it.slosh.x * .75);
        body.rotation.set(clamp(it.vz * .1, -.16, .16), 0, clamp(-it.vx * .1, -.16, .16));
        if (it.kind === wanted) { const ring = glows[g++]; ring.visible = true; ring.position.set(it.x, .02, it.z); ring.scale.setScalar(calm ? 1 : 1 + Math.sin(performance.now() / 160) * .05); }
      }
      const w = round.walker, u = w.mode === 'walk' ? ease(clamp(1 - w.left / 2, 0, 1)) : 1;
      world.position.z = world.userData.row * (index - 1 + u) + STOP_Z;
      bob = w.mode === 'walk' && !round.done ? bob + dt * 9 : bob;
      rig.position.y = w.mode === 'walk' && !calm ? Math.abs(Math.sin(bob)) * .025 : 0;
      // 덜컹임은 쟁반이 튀는 것으로, 조명이 꺼지면 쟁반만 밝게 보인다.
      jump += ((round.force.jolt ? .09 : 0) - jump) * Math.min(1, dt * 22); if (!calm) rig.position.y += jump;
      dim += ((round.dark > 0 ? 1 : 0) - dim) * Math.min(1, dt * 5);
      air.intensity = 2.1 - 1.85 * dim; sun.intensity = 2.1 - 2 * dim; beam.intensity = 5 * dim; scene.background.lerpColors(day, night, dim); scene.fog.color.copy(scene.background);
      for (const n of guests) {
        n.joy = Math.max(0, n.joy - dt);
        n.g.position.y = world.userData.seatY + (n.joy && !calm ? Math.abs(Math.sin(n.joy * 9)) * .16 : 0);
        // 차례가 오면 통로 쪽으로 몸을 내밀고, 지나가면 다시 들어간다.
        const out = n === shown && !round.done ? 1 : 0; n.lean += (out - n.lean) * Math.min(1, dt * 5);
        n.g.position.x = n.side * (world.userData.seatX - .5 * n.lean); n.g.rotation.z = n.side * .1 * n.lean;
        n.g.userData.head.rotation.set(n.mood < 0 ? .35 : 0, n.mood < 0 ? n.side * .5 : 0, n.joy && !calm ? Math.sin(n.joy * 10) * .15 : 0);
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
    // 도감에 넣을 손님 얼굴. 같은 화면판에 작게 그려 옮기고, 한 번 그린 것은 다시 쓴다.
    const faces = new Map();
    // 만나지 않은 손님은 3D 렌더링과 픽셀 복사 없이 같은 실루엣을 쓴다.
    const hiddenFaces = new Map();
    function silhouette(id) {
      if (hiddenFaces.has(id)) return hiddenFaces.get(id);
      const pic = document.createElement('canvas'); pic.width = pic.height = 112;
      const c = pic.getContext('2d');
      c.fillStyle = '#e3efec'; c.fillRect(0, 0, 112, 112);
      c.fillStyle = '#577787';
      for (const [x, y, r] of [[28, 32, 15], [84, 32, 15], [56, 60, 39]]) {
        c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fill();
      }
      c.font = '800 54px system-ui'; c.textAlign = 'center'; c.fillStyle = '#fff8ea'; c.fillText('?', 56, 79);
      hiddenFaces.set(id, pic); return pic;
    }
    function portraits(list) {
      const todo = list.filter(g => g.met && !faces.has(g.id));
      if (todo.length) {
        const studio = new T.Scene(), eye = new T.PerspectiveCamera(30, 1, .1, 20); studio.background = new T.Color(0xd6eeee); studio.add(new T.HemisphereLight(0xfff7e8, 0x7b8fa5, 2.1)); const key = new T.DirectionalLight(0xfff0d5, 2.1); key.position.set(-3, 6, 5); studio.add(key);
        renderer.setPixelRatio(1); renderer.setSize(112, 112, false);
        for (const g of todo) {
          const model = Props.guest(g), box = new T.Box3().setFromObject(model.userData.head), c = box.getCenter(new T.Vector3()), r = Math.max(box.max.x - box.min.x, box.max.y - box.min.y);
          studio.add(model); eye.position.set(c.x, c.y, c.z + r * 2.15); eye.lookAt(c); renderer.render(studio, eye); studio.remove(model);
          const pic = document.createElement('canvas'); pic.width = pic.height = 112; pic.getContext('2d').drawImage(canvas, 0, 0); faces.set(g.id, pic);
        }
        resize();
      }
      return new Map(list.map(g => [g.id, g.met ? faces.get(g.id) : silhouette(g.id)]));
    }
    setVenue(venue); resize();
    return {supported: true, portraits, setVenue, draw, resize, restart, info: renderer.info, setCalm(on) { calm = on; }, dispose() { renderer.dispose(); }};
  }
  root.TurbScene = {create};
})(globalThis);
