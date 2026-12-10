(function (global) {
  'use strict';

  function equipmentGeometry(THREE, boxes) {
    const position = [], normals = [], colors = [];
    boxes.forEach(([w, h, d, x, y, z, shade]) => {
      const box = new THREE.BoxGeometry(w, h, d);
      const bare = box.toNonIndexed();
      bare.translate(x, y, z);
      position.push(...bare.attributes.position.array);
      normals.push(...bare.attributes.normal.array);
      for (let i = 0; i < bare.attributes.position.count; i++) colors.push(shade, shade, shade);
      bare.dispose();
      box.dispose();
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return geometry;
  }

  function create(THREE, scene, getGroundY, { reducedMotion = false } = {}) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const layout = {
      earmuffs: [
        [.67,.065,.14,0,.225,0,.74],
        [.08,.27,.14,-.295,.10,0,.78],
        [.08,.27,.14,.295,.10,0,.78],
        [.14,.24,.26,-.31,-.03,0,1],
        [.14,.24,.26,.31,-.03,0,1]
      ],
      scarf: [
        [.70,.13,.47,0,0,0,1],
        [.19,.08,.47,.18,-.006,-.37,.93],
        [.19,.065,.055,.18,-.003,-.598,.67]
      ],
      shoe: [
        [.31,.107,.42,0,-.017,0,.68],
        [.29,.13,.38,0,.019,.015,1],
        [.255,.053,.17,0,.082,-.041,.84]
      ]
    };
    function makePool(kind, capacity) {
      const mesh = new THREE.InstancedMesh(equipmentGeometry(THREE, layout[kind]), mat, capacity);
      mesh.name = 'ko-gear-' + kind;
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, new THREE.Color(0xffffff));
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
      return {
        mesh, capacity,
        slots: Array.from({ length: capacity }, () => ({
          live: false, resting: false, bounced: false, age: 0,
          p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(),
          rest: new THREE.Quaternion(), shown: new THREE.Quaternion(),
          spin: new THREE.Vector3(), angle: 0, color: new THREE.Color()
        }))
      };
    }

    const pools = { scarf: makePool('scarf', 10), shoe: makePool('shoe', 20), earmuffs: makePool('earmuffs', 10) };
    const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    const normal = new THREE.Vector3(), surface = new THREE.Quaternion();

    function restPose(piece, yaw) {
      const { x, z } = piece.p, d = .12;
      const dx = (getGroundY(x + d, z) - getGroundY(x - d, z)) / (2 * d);
      const dz = (getGroundY(x, z + d) - getGroundY(x, z - d)) / (2 * d);
      normal.set(-dx, 1, -dz).normalize();
      surface.setFromUnitVectors(up, normal);
      piece.rest.setFromAxisAngle(up, yaw).premultiply(surface);
    }

    function upload(writeColors = true) {
      for (const { mesh, slots } of Object.values(pools)) {
        let i = 0;
        for (const part of slots) if (part.live) {
          matrix.compose(part.p, part.shown, one);
          mesh.setMatrixAt(i, matrix);
          if (writeColors) mesh.setColorAt(i, part.color);
          i++;
        }
        mesh.count = i;
        mesh.visible = i > 0;
        if (i) {
          mesh.instanceMatrix.updateRange.count = i * 16;
          mesh.instanceMatrix.needsUpdate = true;
          if (writeColors) {
            mesh.instanceColor.updateRange.count = i * 3;
            mesh.instanceColor.needsUpdate = true;
          }
        }
      }
    }

    function spawn(parts, { x = 0, z = 1 } = {}) {
      const len = Math.hypot(x, z);
      if (len > .001) { x /= len; z /= len; }
      else { x = 0; z = 1; }
      let shoeSide = -1;
      for (const { kind, position, quaternion, color } of parts) {
        const pool = pools[kind];
        if (!pool) continue;
        let piece = pool.slots.find(p => !p.live);
        if (!piece) piece = pool.slots.reduce((a, b) => a.age >= b.age ? a : b);
        const scarf = kind === 'scarf';
        const muffs = kind === 'earmuffs';
        const side = muffs ? -.8 : scarf ? .43 : shoeSide;
        if (kind === 'shoe') shoeSide = -shoeSide;
        piece.live = true;
        piece.resting = reducedMotion;
        piece.bounced = false;
        piece.age = 0;
        piece.angle = 0;
        piece.color.setHex(color);
        piece.p.copy(position);
        piece.q.copy(quaternion);
        piece.shown.copy(quaternion);
        piece.spin.set(.8, .37, side * .47).normalize();
        const speed = muffs ? 1.20 : scarf ? 1.45 : 1.88, spread = muffs ? 1.3 : scarf ? .55 : 1.02;
        piece.v.set(x * speed - z * side * spread, muffs ? 2.65 : scarf ? 2.35 : 2.6, z * speed + x * side * spread);
        if (reducedMotion) {
          piece.p.x += piece.v.x * .22;
          piece.p.z += piece.v.z * .22;
          piece.p.y = getGroundY(piece.p.x, piece.p.z) + .08;
          restPose(piece, Math.atan2(x, z) + side * .6);
          piece.shown.copy(piece.rest);
        }
      }
      upload();
    }

    function update(dt) {
      if (!(dt > 0)) return;
      const step = Math.min(dt, .05);
      let dirty = false, compact = false;
      for (const { slots } of Object.values(pools)) {
        for (const piece of slots) {
          if (!piece.live) continue;
          piece.age += step;
          if (piece.age > 3.4) { piece.live = false; dirty = compact = true; continue; }
          if (!piece.resting) {
            piece.v.y -= step * 10.8;
            piece.p.addScaledVector(piece.v, step);
            piece.angle += step * 5.7;
            rotation.setFromAxisAngle(piece.spin, piece.angle);
            piece.shown.copy(piece.q).multiply(rotation);
            const floor = getGroundY(piece.p.x, piece.p.z) + .08;
            if (piece.p.y < floor && piece.v.y < 0) {
              piece.p.y = floor;
              if (!piece.bounced) {
                piece.bounced = true;
                piece.v.y = Math.max(.6, Math.min(1.02, -piece.v.y * .24));
                piece.v.x *= .43;
                piece.v.z *= .43;
              } else {
                piece.resting = true;
                restPose(piece, Math.atan2(piece.v.x, piece.v.z) + piece.spin.z);
              }
            }
            dirty = true;
          } else if (1 - Math.abs(piece.shown.dot(piece.rest)) > .0001) {
            piece.shown.slerp(piece.rest, Math.min(1, step * 16));
            dirty = true;
          }
        }
      }
      if (dirty) upload(compact);
    }

    function clear() {
      for (const { slots } of Object.values(pools)) slots.forEach(p => { p.live = false; });
      upload();
    }

    function makeEarmuffs(color) {
      return new THREE.Mesh(pools.earmuffs.mesh.geometry.clone(),
        new THREE.MeshLambertMaterial({ color, vertexColors: true }));
    }

    return { spawn, update, clear, makeEarmuffs };
  }

  global.SnowbattleGear = Object.freeze({ create });
})(window);
