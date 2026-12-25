/* 「과일 퐁당」 3D 그림. 규칙의 위치(한 평면)를 그대로 옮겨 그린다. 1칸 = 규칙의 100. */
(function (BT) {
  'use strict';
  const U = 1 / 100, TAU = Math.PI * 2;
  BT.drawFruit = canvas => {
    const T = window.THREE, renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: true, powerPreference: 'high-performance'}); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 100), v = {}, {W, H, CORNER} = BT.BOWL, X = x => (x - W / 2) * U, Y = y => (H - y) * U; let calm = false, quality = 2, slow = 0, seen = 0, zoom = 0, base = null;
    v.calm = b => calm = b;
    const tex = (w, h, paint) => { const s = document.createElement('canvas'); s.width = w; s.height = h; paint(s.getContext('2d'), w, h); const t = new T.CanvasTexture(s); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
    // 카페 배경은 뒤에 깔린 그림(scene.js)이 맡고, 여기서는 식탁부터 그린다.
    scene.add(new T.HemisphereLight('#fffaf0', '#d99a72', 2.1)); const sun = new T.DirectionalLight('#fff3dc', 2.9); sun.position.set(-3.2, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, {left: -4, right: 4, top: 7, bottom: -2, near: 1, far: 22}); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun); const rim = new T.DirectionalLight('#bfe9ff', 1.2); rim.position.set(5, 4, -4); scene.add(rim);
    const table = new T.Mesh(new T.CylinderGeometry(4.6, 4.6, .3, 48), new T.MeshStandardMaterial({color: '#c98558', roughness: .75})); table.position.y = -.48; table.receiveShadow = true; scene.add(table);
    const plate = new T.Mesh(new T.CylinderGeometry(2.75, 2.35, .16, 48), new T.MeshStandardMaterial({color: '#fffdf8', roughness: .35})); plate.position.y = -.25; plate.receiveShadow = true; scene.add(plate);
    const ring = new T.Mesh(new T.TorusGeometry(2.5, .035, 8, 64), new T.MeshStandardMaterial({color: '#ef7a66', roughness: .4})); ring.rotation.x = Math.PI / 2; ring.position.y = -.17; scene.add(ring);
    const steel = new T.MeshStandardMaterial({color: '#e9eef2', roughness: .22, metalness: .35}); for (const s of [-1, 1]) { const head = new T.Mesh(new T.SphereGeometry(1, 20, 12), steel), grip = new T.Mesh(new T.CylinderGeometry(.05, .07, 1.5, 10), steel); head.scale.set(.25, .06, .36); head.position.set(s * 3.15, -.28, .7); grip.rotation.x = Math.PI / 2; grip.position.set(s * 3.15, -.28, 1.7); head.castShadow = grip.castShadow = true; scene.add(head, grip); }
    // 유리 그릇: 안쪽 벽이 규칙의 벽과 정확히 맞는다.
    const bowl = new T.Group(); scene.add(bowl);
    const profile = (gap, top) => { const s = new T.Shape(), a = W / 2 * U + gap, b = -gap, r = (CORNER * U) + gap; s.moveTo(-a, top); s.lineTo(-a, b + r); s.absarc(-a + r, b + r, r, Math.PI, Math.PI * 1.5, false); s.lineTo(a - r, b); s.absarc(a - r, b + r, r, -Math.PI / 2, 0, false); s.lineTo(a, top); return s; };
    const DEPTH = 2.3, glass = new T.MeshPhysicalMaterial({color: '#cfeef2', transparent: true, opacity: .34, roughness: .08, metalness: 0, clearcoat: 1, side: T.DoubleSide, depthWrite: false});
    const rimY = H * U, outer = profile(.13, rimY), inner = profile(.01, rimY).getPoints(16).reverse(); inner.forEach(p => outer.lineTo(p.x, p.y)); outer.closePath();
    const shell = new T.Mesh(new T.ExtrudeGeometry(outer, {depth: DEPTH, bevelEnabled: false, curveSegments: 16}), glass); shell.position.z = -DEPTH / 2; bowl.add(shell);
    const back = new T.Mesh(new T.ShapeGeometry(profile(.01, rimY), 16), new T.MeshStandardMaterial({color: '#e9f8f6', transparent: true, opacity: .62, roughness: .5, side: T.DoubleSide})); back.position.z = -DEPTH / 2; back.receiveShadow = true; bowl.add(back);
    const front = new T.Mesh(new T.ShapeGeometry(profile(.01, rimY), 16), new T.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .05, depthWrite: false})); front.position.z = DEPTH / 2; front.renderOrder = 5; bowl.add(front);
    const shine = new T.Mesh(new T.PlaneGeometry(.12, 3.1), new T.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .38, depthWrite: false})); shine.position.set(-1.72, 3, DEPTH / 2 + .02); shine.renderOrder = 6; bowl.add(shine);
    const lip = new T.MeshStandardMaterial({color: '#f3fdff', roughness: .15}); for (const s of [-1, 1]) { const m = new T.Mesh(new T.BoxGeometry(.2, .09, DEPTH + .08), lip); m.position.set(s * (W / 2 * U + .07), rimY, 0); bowl.add(m); }
    const lineMat = new T.LineDashedMaterial({color: '#e5484d', dashSize: .14, gapSize: .1, transparent: true, opacity: .5}), line = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-W / 2 * U, rimY, 1.2), new T.Vector3(W / 2 * U, rimY, 1.2)]), lineMat); line.computeLineDistances(); scene.add(line);
    const guide = new T.Mesh(new T.PlaneGeometry(.045, 1), new T.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .55, depthWrite: false})); guide.renderOrder = 4; scene.add(guide);
    // 과일 무늬
    const speck = (c, w, h, n, col, a, b) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(Math.random() * w, Math.random() * h, a + Math.random() * b, 0, TAU); c.fill(); } }, flat = (a, b, more) => tex(512, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h); more && more(c, w, h); });
    const SKIN = [
      {map: flat('#5a6fc4', '#35408f', (c, w, h) => speck(c, w, h, 80, 'rgba(190,205,255,.18)', 6, 14)), rough: .6, top: 'crown'},
      {map: flat('#e8243f', '#a80d2c'), rough: .16, top: 'cherry'},
      {map: flat('#f5414a', '#e02b3b', (c, w, h) => { for (let y = 26; y < h - 10; y += 26) for (let x = (y / 26 % 2) * 18; x < w; x += 36) { c.fillStyle = '#ffdf83'; c.beginPath(); c.ellipse(x, y, 3.4, 5.2, 0, 0, TAU); c.fill(); } }), rough: .38, top: 'leaf'},
      {map: flat('#a04ab8', '#6b2585', (c, w, h) => { const g = c.createLinearGradient(236, 0, 276, 0); g.addColorStop(0, 'transparent'); g.addColorStop(.5, 'rgba(60,10,80,.6)'); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(236, 0, 40, h); }), rough: .28, top: 'stem'},
      {map: flat('#ffa62e', '#f98a12', (c, w, h) => speck(c, w, h, 900, 'rgba(200,90,0,.24)', .8, 1.2)), rough: .5, top: 'nub'},
      {map: flat('#e2323a', '#c9242c', (c, w, h) => { for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(255,205,110,.2)'; c.fillRect(Math.random() * w, Math.random() * h * .6, 2 + Math.random() * 3, 30 + Math.random() * 60); } }), rough: .22, top: 'apple'},
      {map: flat('#d5d86a', '#b9c94c', (c, w, h) => speck(c, w, h, 500, 'rgba(120,110,30,.35)', .7, 1.1)), rough: .5, top: 'stem'},
      {map: flat('#ffd61f', '#fbbf0c', (c, w, h) => { c.fillStyle = '#fff7da'; for (let i = 0; i < 10; i++) c.fillRect(i * w / 10 + 18, 0, 11, h); }), rough: .34, top: 'nub'},
      {map: flat('#a8cf83', '#93c06d', (c, w, h) => { c.strokeStyle = 'rgba(246,248,218,.75)'; c.lineWidth = 2.2; for (let i = 0; i < 260; i++) { let x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 4; j++) c.lineTo(x += (Math.random() - .5) * 42, y += (Math.random() - .5) * 34); c.stroke(); } }), rough: .62, top: 'vine'},
      {map: flat('#3fae4c', '#2f9640', (c, w, h) => { c.fillStyle = '#14592a'; for (let i = 0; i < 9; i++) { const x = (i + .5) * w / 9; c.beginPath(); c.moveTo(x - 7, 0); for (let y = 0; y <= h; y += 12) c.lineTo(x - 9 + Math.sin(y * .22 + i) * 6 - Math.random() * 4, y); for (let y = h; y >= 0; y -= 12) c.lineTo(x + 9 + Math.sin(y * .25 + i * 2) * 6 + Math.random() * 4, y); c.fill(); } }), rough: .3, top: 'vine'},
    ];
    const ball = new T.SphereGeometry(1, 40, 28), stemMat = new T.MeshStandardMaterial({color: '#6b4524', roughness: .8}), green = new T.MeshStandardMaterial({color: '#4f9a37', roughness: .7, side: T.DoubleSide}), dark = new T.MeshStandardMaterial({color: '#2b356f', roughness: .8});
    const mats = SKIN.map(s => new T.MeshPhysicalMaterial({map: s.map, roughness: s.rough, clearcoat: s.rough < .4 ? .7 : .15, clearcoatRoughness: .25}));
    const leafGeo = new T.SphereGeometry(1, 10, 6), stick = new T.CylinderGeometry(.035, .05, 1, 8);
    const crown = new T.TorusGeometry(.24, .09, 8, 10);
    function build(level) {
      const s = SKIN[level - 1], root = new T.Group(), tilt = new T.Group(); root.add(tilt); const body = new T.Mesh(ball, mats[level - 1]); body.castShadow = body.receiveShadow = true; tilt.add(body);
      const stem = (len, w = 1, m = stemMat) => { const q = new T.Mesh(stick, m); q.scale.set(w, len, w); q.position.y = .93 + len / 2; q.rotation.z = -.16; tilt.add(q); }, leaf = (a, size, y = .97) => { const q = new T.Mesh(leafGeo, green); q.scale.set(size, size * .13, size * .42); q.position.set(Math.cos(a) * size * .75, y, Math.sin(a) * size * .75); q.rotation.y = -a; tilt.add(q); };
      if (s.top === 'crown') { const q = new T.Mesh(crown, dark); q.rotation.x = Math.PI / 2; q.position.y = .95; tilt.add(q); }
      if (s.top === 'cherry') { stem(.5, .9, green); leaf(.3, .32, 1.1); } if (s.top === 'leaf') for (let i = 0; i < 6; i++) leaf(i / 6 * TAU, .4, .93); if (s.top === 'stem') stem(.24, 1.4); if (s.top === 'nub') { const q = new T.Mesh(leafGeo, green); q.scale.set(.13, .06, .13); q.position.y = 1; tilt.add(q); }
      if (s.top === 'apple') { stem(.26, 1.3); leaf(.4, .3, 1.08); } if (s.top === 'vine') { stem(.16, 1.8, green); }
      tilt.rotation.set(.42 + Math.random() * .35, Math.random() * TAU, 0, 'XYZ'); return root;
    }
    // 다음 과일 그림: 같은 모형을 한 번씩 찍어 둔다.
    v.icons = (() => { const rt = document.createElement('canvas'); rt.width = rt.height = 112; const r2 = new T.WebGLRenderer({canvas: rt, alpha: true, antialias: true, preserveDrawingBuffer: true}); const s2 = new T.Scene(), c2 = new T.OrthographicCamera(-1.3, 1.3, 1.45, -1.15, .1, 10); c2.position.z = 5; s2.add(new T.HemisphereLight('#fff', '#e0a880', 2.6)); const l = new T.DirectionalLight('#fff', 2.4); l.position.set(-2, 4, 5); s2.add(l); const out = SKIN.slice(0, 4).map((_, i) => { const m = build(i + 1); m.children[0].rotation.set(.45, -1.2, 0); s2.add(m); r2.render(s2, c2); s2.remove(m); return rt.toDataURL(); }); r2.dispose(); r2.forceContextLoss && r2.forceContextLoss(); return out; })();
    const meshes = new Map(); let held = null, bits = [], swing = 0; const dropGeo = new T.SphereGeometry(1, 8, 6);
    v.resize = (w, h, d) => {
      renderer.setPixelRatio(Math.min(d, quality > 1 ? 2 : quality ? 1.4 : 1)); renderer.setSize(w, h, false); cam.aspect = w / h; const tall = H * U + 1.75, wide = W * U + .55, fov = cam.fov * Math.PI / 360, dist = Math.max(tall / 2 / Math.tan(fov), wide / 2 / Math.tan(fov) / cam.aspect) + 1.15;
      base = {y: H * U / 2 + .52, dist, w, h, d}; cam.position.set(0, base.y + dist * .15, dist * .99); cam.lookAt(0, base.y, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    };
    const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 0, 1), 0), hit = new T.Vector3();
    v.toWorldX = clientX => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((clientX - b.left) / b.width * 2 - 1, .5), cam); return ray.ray.intersectPlane(plane, hit) ? hit.x / U + W / 2 : W / 2; };
    v.toScreen = (x, y) => { const p = new T.Vector3(X(x), Y(y), 0).project(cam); return [(p.x + 1) / 2 * base.w, (1 - p.y) / 2 * base.h]; };
    v.event = e => {
      if (e.type === 'merge' || e.type === 'vanish') { const col = ['#5a6fc4', '#e8243f', '#f5414a', '#a04ab8', '#ffa62e', '#e2323a', '#d5d86a', '#ffd61f', '#a8cf83', '#ff5964'][(e.level || 10) - 1], n = calm ? 5 : 9 + (e.level || 10); for (let i = 0; i < n; i++) { const m = new T.Mesh(dropGeo, new T.MeshBasicMaterial({color: i % 3 ? col : '#fffbe8', transparent: true})), a = Math.random() * TAU, s = 1.2 + Math.random() * 2.6; m.scale.setScalar(.03 + Math.random() * .05); m.position.set(X(e.x), Y(e.y), .7); scene.add(m); bits.push({m, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1, t: 1}); } if (!calm && (e.level || 10) > 6) zoom = 1; }
      if (e.type === 'drop' && held) { scene.remove(held.m); held = null; }
    };
    v.draw = (g, dt) => {
      const live = new Set(), k = dt / 1000;
      for (const f of g.fruits) { live.add(f.id); let m = meshes.get(f.id); if (!m) { m = build(f.level); m.userData.s = f.grow ? .5 : 1; scene.add(m); meshes.set(f.id, m); } m.userData.s += (1 - m.userData.s) * Math.min(1, k * 16); const s = f.r * U * (.4 + .6 * m.userData.s) / 1 * (f.grow ? 1 : 1); m.scale.setScalar(s); m.position.set(X(f.x), Y(f.y), 0); m.rotation.z = -f.a; }
      for (const [id, m] of meshes) if (!live.has(id)) { scene.remove(m); meshes.delete(id); }
      if (!g.over) { if (!held || held.level !== g.current) { if (held) scene.remove(held.m); held = {level: g.current, m: build(g.current), s: 0}; scene.add(held.m); } const r = BT.FRUITS[g.current - 1].r; held.s += ((g.ready ? .45 : 1) - held.s) * Math.min(1, k * 14); held.m.scale.setScalar(r * U * held.s); held.m.position.set(X(g.aimX), Y(-r - 26), 0);
        let stop = H - r; for (const f of g.fruits) { const dx = f.x - g.aimX, sum = f.r + r; if (Math.abs(dx) < sum) stop = Math.min(stop, f.y - Math.sqrt(sum * sum - dx * dx)); } const y0 = Y(-26 + 6), y1 = Y(Math.max(stop, 0)); guide.visible = !g.ready && y0 > y1; guide.scale.y = Math.max(.01, y0 - y1); guide.position.set(X(g.aimX), (y0 + y1) / 2, .02); } else { guide.visible = false; if (held) { scene.remove(held.m); held = null; } }
      swing += k * 40; bowl.position.x = g.shaking && !calm ? Math.sin(swing) * .07 : bowl.position.x * .7;
      lineMat.opacity = g.danger ? (calm ? 1 : .78 + .22 * Math.sin(swing * .2)) : .55; lineMat.color.set(g.danger ? '#ff1f2d' : '#e5484d');
      bits = bits.filter(b => { b.t -= k / .4; if (b.t <= 0) { scene.remove(b.m); b.m.material.dispose(); return false; } b.vy -= 9 * k; b.m.position.x += b.vx * k; b.m.position.y += b.vy * k; b.m.material.opacity = b.t; return true; });
      if (base) { zoom = Math.max(0, zoom - k / .35); const z = 1 - Math.sin(zoom * Math.PI) * .018; cam.position.set(0, base.y + base.dist * .15 * z, base.dist * .99 * z); }
      renderer.render(scene, cam);
      // 느린 기기는 해상도와 그림자를 단계로 낮춘다.
      if (++seen > 20 && dt > 0 && !document.hidden) { slow = slow ? slow * .95 + Math.min(dt, 120) * .05 : dt; if (seen > 60 && slow > 27 && quality > 0) { quality--; seen = 0; slow = 0; sun.shadow.mapSize.set(512, 512); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } if (!quality) sun.castShadow = false; if (base) v.resize(base.w, base.h, base.d); } }
    };
    v.reset = () => {
      for (const b of bits) { scene.remove(b.m); b.m.material.dispose(); }
      bits = []; zoom = swing = bowl.position.x = 0;
      for (const m of meshes.values()) scene.remove(m); meshes.clear(); if (held) { scene.remove(held.m); held = null; } };
    v.quality = () => quality;
    v.dispose = () => {
      v.reset();
      const resources = new Set([ball, crown, leafGeo, stick, dropGeo, stemMat, green, dark, ...mats]);
      scene.traverse(o => { if (o.geometry) resources.add(o.geometry); if (o.material) resources.add(o.material); });
      for (const r of resources) { if (r.map) r.map.dispose(); r.dispose(); }
      sun.shadow.dispose(); renderer.dispose();
    };
    return v;
  };
})(window.BT);
