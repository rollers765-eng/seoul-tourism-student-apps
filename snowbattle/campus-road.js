(function (global) {
  'use strict';

  const d = Math.SQRT1_2;
  const uStart = -17.1, uEnd = 17.8;
  const gateA = (-10.4 - 10.1) * d;
  const gateB = (10.8 + 10.4) * d;
  const vA = (-10.4 + 10.1) * d;
  const vB = (10.8 - 10.4) * d;
  function smoothstep(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  }

  function center(u) {
    const t = (u - gateA) / (gateB - gateA);
    const s = Math.max(0, Math.min(1, t));
    return vA + (vB - vA) * t + .52 * Math.sin(2 * Math.PI * s) * Math.sin(Math.PI * s);
  }


  function roadCenterNear(x, z) {
    const u = (x + z) * d;
    const v = center(u);
    return {x:(u+v)*d, z:(u-v)*d};
  }

  function buildRoad(THREE, scene, getGroundY) {
    const root = new THREE.Group();
    root.name = 'school-uphill-road';
    const halfLane = 1.67;
    const roadY = .018, deckY = .072;
    let seed = 2387;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    function innerDeck(u) {
      // Keep the sidewalk outside both pairs of brick gate pillars.
      const gateDistance = Math.min(Math.abs(u - gateA), Math.abs(u - gateB));
      return 1.82 + 1.42 * (1 - smoothstep((gateDistance - .66) / 2.65));
    }

    function point(u, v, rise) {
      const lateral = center(u) + v;
      const x = (u + lateral) * d;
      const z = (u - lateral) * d;
      return [x, getGroundY(x, z) + rise, z];
    }

    function batch(name) {
      const xyz = [], colors = [];
      const parsedColor = new THREE.Color();
      function tri(a, b, c, color) {
        parsedColor.setHex(color);
        xyz.push(...a, ...b, ...c);
        for (let i = 0; i < 3; i++) colors.push(parsedColor.r, parsedColor.g, parsedColor.b);
      }
      function quad(a, b, c, e, color) {
        tri(a, b, c, color);
        tri(a, c, e, color);
      }
      function top(u0, u1, l0, l1, r0, r1, rise, color) {
        quad(point(u0, l0, rise), point(u1, l1, rise), point(u1, r1, rise), point(u0, r0, rise), color);
      }
      function edge(u0, u1, v0, v1, minY, maxY, color) {
        quad(point(u0, v0, minY), point(u1, v1, minY), point(u1, v1, maxY), point(u0, v0, maxY), color);
      }
      function finish() {
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
        geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geom.computeVertexNormals();
        const mesh = new THREE.Mesh(geom, new THREE.MeshLambertMaterial({
          vertexColors: true, side: THREE.DoubleSide
        }));
        mesh.name = name;
        mesh.receiveShadow = true;
        root.add(mesh);
      }
      return {top, edge, finish};
    }

    const asphalt = batch('school-asphalt');
    const marks = batch('school-asphalt-edgemarks');
    const snow = batch('school-road-snow');
    const centerline = batch('school-road-centerline');
    const curbs = batch('school-sidewalk-curb');
    const planks = batch('school-wooden-decks');
    const grain = batch('school-wood-grain');
    const boards = [0x93603d, 0xad754d, 0xb47d52, 0xa66f49, 0xbd845b, 0x9d6744];

    for (let k = 0; k < 96; k++) {
      const a = uStart + (uEnd - uStart) * k / 96;
      const b = uStart + (uEnd - uStart) * (k + 1) / 96;
      asphalt.top(a, b, -halfLane, -halfLane, halfLane, halfLane, roadY, 0x303742);
      for (const side of [-1, 1]) {
        const l = Math.min(side * 1.48, side * 1.535);
        const r = Math.max(side * 1.48, side * 1.535);
        marks.top(a,b,l,l,r,r,roadY+.003,0xbec4cb);
        const c0 = side * halfLane, c1 = side * (halfLane + .15);
        curbs.top(a,b,Math.min(c0,c1),Math.min(c0,c1),Math.max(c0,c1),Math.max(c0,c1),deckY,0xc5c4bc);
        curbs.edge(a,b,c0,c0,roadY,deckY,0x939ba2);
      }
    }

    // Small patches keep the black surface from looking like a flat blue slab.
    for (let k = 0; k < 240; k++) {
      const u = uStart + .14 + rand() * (uEnd - uStart - .28);
      const v = (rand() - .5) * 2.78;
      const w = .018 + rand() * .05;
      marks.top(u, u+.05+rand()*.075, v, v+.012, v+w, v+w+.012,
        roadY+.002, rand() < .53 ? 0x3e4651 : 0x242a32);
    }

    // Plowed edges and a low central ridge leave two charcoal tracks in the snow.
    const left = u => -.97 + .15*Math.sin(u*1.05) + .075*Math.cos(u*3.1);
    const right = u => .91 + .17*Math.sin(u*.89+.9) + .08*Math.cos(u*2.6);
    const middle = u => .24 + .09*Math.sin(u*.92) + .05*Math.cos(u*2.1);
    for (let k=0;k<136;k++) {
      const a=uStart+(uEnd-uStart)*k/136, b=uStart+(uEnd-uStart)*(k+1)/136;
      snow.top(a,b,-halfLane,-halfLane,left(a),left(b),roadY+.007,0xe5edf6);
      snow.top(a,b,right(a),right(b),halfLane,halfLane,roadY+.007,0xe8f0fa);
      snow.top(a,b,-middle(a),-middle(b),middle(a)*.78,middle(b)*.78,roadY+.007,0xd9e5f1);
    }
    for(let i=0;i<185;i++) {
      const u=uStart+.35+rand()*(uEnd-uStart-.7);
      const v=[left(u)+.10,right(u)-.12,-middle(u)-.04,middle(u)*.78+.03][i%4] + (rand()-.5)*.13;
      const width=.02+rand()*.085;
      snow.top(u,u+.04+rand()*.27,v,v+.011,v+width,v+width+.011,
        roadY+.009,rand()<.5?0xc1d1e1:0xf4f8ff);
    }
    for (let u=uStart+.42;u<uEnd-.95;u+=1.54) {
      // Leave space at the blue, cross-road team boundary.
      if (u < .62 && u+.86 > -.62) continue;
      centerline.top(u,u+.86,-.058,-.058,.058,.058,roadY+.013,0xe9b949);
    }

    const n = 114;
    for (let k = 0; k < n; k++) {
      const rawA = uStart + (uEnd - uStart) * k / n;
      const rawB = uStart + (uEnd - uStart) * (k + 1) / n;
      const a = rawA + .018, b = rawB - .018;
      {
        const side = 1; // Right-hand sidewalk when looking uphill.
        const ai = side * innerDeck(a), bi = side * innerDeck(b);
        const ao = ai + side * 1.16, bo = bi + side * 1.16;
        const fa = side * innerDeck(rawA), fb = side * innerDeck(rawB);
        const ga = fa + side * 1.16, gb = fb + side * 1.16;
        const la = Math.min(ai,ao), ra = Math.max(ai,ao);
        const lb = Math.min(bi,bo), rb = Math.max(bi,bo);
        planks.top(rawA,rawB,Math.min(fa,ga),Math.min(fb,gb),Math.max(fa,ga),Math.max(fb,gb),deckY-.02,0x563728);
        planks.edge(rawA,rawB,fa,fb,0,deckY-.02,0x755239);
        planks.edge(rawA,rawB,ga,gb,0,deckY-.02,0x755239);
        planks.top(a,b,la,lb,ra,rb,deckY,boards[Math.floor(rand()*boards.length)]);
        const g = a + .08 + rand()*.075;
        const gl = Math.min(side*innerDeck(g), side*(innerDeck(g)+1.16));
        const gr = Math.max(side*innerDeck(g), side*(innerDeck(g)+1.16));
        const jitter = .08 + rand()*.31;
        grain.top(g,g+.017,gl+jitter,gl+jitter,gr-.12,gr-.12,deckY+.002,0x9b6748);
      }
    }

    [asphalt, marks, curbs, planks, grain, snow, centerline].forEach(layer => layer.finish());
    scene.add(root);
    return root;
  }

  global.SnowbattleCampus = Object.freeze({buildRoad, roadCenterNear});
})(window);
