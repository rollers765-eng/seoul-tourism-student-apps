(function (global) {
  'use strict';

  const SQRT1_2 = Math.SQRT1_2;

  const CONFIG = {
    FIXED_STEP: 1 / 60,
    MAX_ROUNDS: 3,
    ROUND_TIME_LIMIT: 60, // 라운드당 제한시간 60초
    ARENA_HALF_X: 10.6,
    ARENA_HALF_Z: 10.2,
    PORTRAIT_INSET: 1.8,
    BOUNDARY_GAP: 1.05,
    MAX_HP: 3,
    SNOWMAN_MAX_HP: 3,
    MAX_CHARGE_TIME: 0.68,
    STUN_DURATION: 1.0,
    THROW_ANIM_DURATION: 0.18,
    GRAVITY: 32.0,
    THROW_RELEASE_Y: 1.12,
    SNOWBALL_RADIUS: 0.23,
    CHAR_RADIUS: 0.64,
    CHAR_HIT_RADIUS: 0.78,
    CHAR_HEIGHT: 1.85,
    SCORE_HIT: 100,
    SCORE_SNOWMAN_BREAK: 150,
    SCORE_KO: 300,
    SCORE_ROUND_WIN: 500,
    SCORE_PER_SEC: 25,
    SCORE_PER_ALIVE_ALLY: 200,
    ALLY_THROW_DIR: { x: -SQRT1_2, z: -SQRT1_2 },
    ENEMY_THROW_DIR: { x: SQRT1_2, z: SQRT1_2 }
  };

  function getGroundY(x, z) {
    return -(x + z) * 0.032;
  }

  function createObstacles() {
    const diagAngle = Math.PI / 4;
    return [
      {
        id: 'fence-left',
        type: 'fence',
        x: -3.7,
        z: 3.4,
        width: 3.3,
        depth: 0.76,
        height: 1.64,
        ry: diagAngle,
        style: 'brick',
        destroyed: false
      },
      {
        id: 'fence-center',
        type: 'fence',
        x: 0.0,
        z: 0.0,
        width: 2.7,
        depth: 0.72,
        height: 1.56,
        ry: diagAngle,
        style: 'wood',
        destroyed: false
      },
      {
        id: 'fence-right',
        type: 'fence',
        x: 3.7,
        z: -3.4,
        width: 3.3,
        depth: 0.76,
        height: 1.64,
        ry: diagAngle,
        style: 'brick',
        destroyed: false
      },
      {
        id: 'snowman-ally',
        type: 'snowman',
        team: 'ally',
        x: 4.3,
        z: 2.7,
        radius: 0.72,
        height: 1.55,
        hp: CONFIG.SNOWMAN_MAX_HP,
        maxHp: CONFIG.SNOWMAN_MAX_HP,
        destroyed: false,
        hitShakeTimer: 0
      },
      {
        id: 'snowman-enemy',
        type: 'snowman',
        team: 'enemy',
        x: -4.3,
        z: -2.7,
        radius: 0.72,
        height: 1.55,
        hp: CONFIG.SNOWMAN_MAX_HP,
        maxHp: CONFIG.SNOWMAN_MAX_HP,
        destroyed: false,
        hitShakeTimer: 0
      }
    ];
  }

  function worldToFenceLocal(px, pz, fence) {
    const dx = px - fence.x;
    const dz = pz - fence.z;
    const c = Math.cos(fence.ry);
    const s = Math.sin(fence.ry);
    return {
      lx: dx * c - dz * s,
      lz: dx * s + dz * c
    };
  }

  function fenceLocalToWorld(lx, lz, fence) {
    const c = Math.cos(fence.ry);
    const s = Math.sin(fence.ry);
    return {
      x: fence.x + lx * c + lz * s,
      z: fence.z - lx * s + lz * c
    };
  }

  function checkObstacleCollision(x, y, z, radius, obstacles) {
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.destroyed) continue;

      const baseY = getGroundY(obs.x, obs.z);
      const topY = baseY + obs.height;
      if (y - radius > topY) continue;

      if (obs.type === 'snowman') {
        const dist = Math.hypot(x - obs.x, z - obs.z);
        if (dist <= obs.radius + radius) {
          return obs;
        }
      } else {
        const local = worldToFenceLocal(x, z, obs);
        const halfW = obs.width * 0.5 + radius;
        const halfD = obs.depth * 0.5 + radius;
        if (Math.abs(local.lx) <= halfW && Math.abs(local.lz) <= halfD) {
          return obs;
        }
      }
    }
    return null;
  }

  function resolveCharacterObstacles(pos, radius, obstacles) {
    let x = pos.x;
    let z = pos.z;

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.destroyed) continue;

      if (obs.type === 'snowman') {
        const dx = x - obs.x;
        const dz = z - obs.z;
        const dist = Math.hypot(dx, dz);
        const minDist = obs.radius + radius;
        if (dist < minDist) {
          if (dist < 0.0001) {
            x = obs.x + minDist;
          } else {
            x = obs.x + (dx / dist) * minDist;
            z = obs.z + (dz / dist) * minDist;
          }
        }
      } else {
        const local = worldToFenceLocal(x, z, obs);
        const halfW = obs.width * 0.5 + radius;
        const halfD = obs.depth * 0.5 + radius;

        if (Math.abs(local.lx) < halfW && Math.abs(local.lz) < halfD) {
          const penX = halfW - Math.abs(local.lx);
          const penZ = halfD - Math.abs(local.lz);
          let newLx = local.lx;
          let newLz = local.lz;
          if (penX < penZ) {
            newLx = local.lx >= 0 ? halfW : -halfW;
          } else {
            newLz = local.lz >= 0 ? halfD : -halfD;
          }
          const world = fenceLocalToWorld(newLx, newLz, obs);
          x = world.x;
          z = world.z;
        }
      }
    }
    return { x, z };
  }

  function clampToTerritory(team, x, z, obstacles, isPortrait) {
    const baseMargin = CONFIG.CHAR_RADIUS + 0.35;
    const xMargin = isPortrait ? baseMargin + CONFIG.PORTRAIT_INSET : baseMargin;
    const zMargin = baseMargin;

    let cx = Math.max(-CONFIG.ARENA_HALF_X + xMargin, Math.min(CONFIG.ARENA_HALF_X - xMargin, x));
    let cz = Math.max(-CONFIG.ARENA_HALF_Z + zMargin, Math.min(CONFIG.ARENA_HALF_Z - zMargin, z));

    const maxDiagSpan = isPortrait ? 10.6 : 16.4;
    const diffXZ = cx - cz;
    if (Math.abs(diffXZ) > maxDiagSpan) {
      const excess = (Math.abs(diffXZ) - maxDiagSpan) * 0.5 * Math.sign(diffXZ);
      cx -= excess;
      cz += excess;
    }

    const sum = cx + cz;
    if (team === 'ally') {
      const minSum = CONFIG.BOUNDARY_GAP + CONFIG.CHAR_RADIUS;
      if (sum < minSum) {
        const diff = (minSum - sum) * 0.5;
        cx += diff;
        cz += diff;
      }
    } else {
      const maxSum = -(CONFIG.BOUNDARY_GAP + CONFIG.CHAR_RADIUS);
      if (sum > maxSum) {
        const diff = (sum - maxSum) * 0.5;
        cx -= diff;
        cz -= diff;
      }
    }

    const pushed = resolveCharacterObstacles({ x: cx, z: cz }, CONFIG.CHAR_RADIUS, obstacles);
    cx = Math.max(-CONFIG.ARENA_HALF_X + xMargin, Math.min(CONFIG.ARENA_HALF_X - xMargin, pushed.x));
    cz = Math.max(-CONFIG.ARENA_HALF_Z + zMargin, Math.min(CONFIG.ARENA_HALF_Z - zMargin, pushed.z));

    return { x: cx, z: cz };
  }

  function getThrowVelocity(charge, dirX, dirZ) {
    const c = Math.max(0, Math.min(1, charge));
    const vHoriz = 8.8 + c * 13.4;
    const vY = 3.4 + c * 12.2;
    return {
      vx: dirX * vHoriz,
      vy: vY,
      vz: dirZ * vHoriz
    };
  }

  function stepSnowball(ball, dt, obstacles, characters) {
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;
    ball.vy -= CONFIG.GRAVITY * dt;
    ball.y += ball.vy * dt;

    const hitObs = checkObstacleCollision(ball.x, ball.y, ball.z, CONFIG.SNOWBALL_RADIUS, obstacles);
    if (hitObs) {
      return { hit: 'obstacle', obstacle: hitObs, x: ball.x, y: ball.y, z: ball.z };
    }

    if (characters) {
      for (let c = 0; c < characters.length; c++) {
        const ch = characters[c];
        if (ch.team === ball.team || ch.state === 'ko') continue;

        const distXZ = Math.hypot(ball.x - ch.x, ball.z - ch.z);
        const charBottom = ch.y;
        const charTop = ch.y + CONFIG.CHAR_HEIGHT;
        if (distXZ <= CONFIG.CHAR_HIT_RADIUS + CONFIG.SNOWBALL_RADIUS &&
            ball.y >= charBottom - 0.1 && ball.y <= charTop + 0.25) {
          return { hit: 'character', character: ch, x: ball.x, y: ball.y, z: ball.z };
        }
      }
    }

    const groundY = getGroundY(ball.x, ball.z);
    if (ball.y <= groundY + 0.08) {
      return { hit: 'ground', x: ball.x, y: groundY + 0.08, z: ball.z };
    }

    if (Math.abs(ball.x) > 24 || Math.abs(ball.z) > 24) {
      return { hit: 'out', x: ball.x, y: ball.y, z: ball.z };
    }

    return null;
  }

  function computeTrajectory(startX, startZ, charge, dirX, dirZ, obstacles) {
    const vel = getThrowVelocity(charge, dirX, dirZ);
    const simBall = {
      x: startX + dirX * 0.45,
      y: getGroundY(startX, startZ) + CONFIG.THROW_RELEASE_Y,
      z: startZ + dirZ * 0.45,
      vx: vel.vx,
      vy: vel.vy,
      vz: vel.vz
    };

    const points = [{ x: simBall.x, y: simBall.y, z: simBall.z }];
    const maxSteps = 180;
    let hitObstacle = false;
    let landing = { x: simBall.x, y: getGroundY(simBall.x, simBall.z), z: simBall.z };

    for (let i = 0; i < maxSteps; i++) {
      const res = stepSnowball(simBall, CONFIG.FIXED_STEP, obstacles, null);
      if (res) {
        if (res.hit === 'obstacle') {
          hitObstacle = true;
          landing = { x: res.x, y: res.y, z: res.z };
          points.push({ x: res.x, y: res.y, z: res.z });
        } else if (res.hit === 'ground') {
          landing = { x: res.x, y: getGroundY(res.x, res.z), z: res.z };
          points.push({ x: res.x, y: res.y, z: res.z });
        } else {
          landing = { x: res.x, y: getGroundY(res.x, res.z), z: res.z };
        }
        break;
      }
      points.push({ x: simBall.x, y: simBall.y, z: simBall.z });
    }

    return { points, landing, hitObstacle };
  }

  /**
   * 게임 상태 및 3라운드 규칙 엔진 (라운드별 AI 난이도 + 60초 보너스 점수제)
   */
  class SnowbattleGame {
    constructor() {
      this.obstacles = createObstacles();
      this.fences = this.obstacles;
      this.events = [];
      this.nextSnowballId = 1;
      this.ballAccumulator = 0;
      this.isPortrait = false;

      this.round = 1;
      this.maxRounds = CONFIG.MAX_ROUNDS;
      this.allyWins = 0;
      this.enemyWins = 0;
      this.score = 0;
      this.timeLeft = CONFIG.ROUND_TIME_LIMIT;

      this.resetRound('ready');
    }

    /**
     * 라운드별 적 AI 난이도 프로파일
     * - 1라운드: 기본
     * - 2라운드: 이동속도/투척빈도 +15%, 차징 정밀도 향상
     * - 3라운드: 이동속도/투척빈도 +30%, 회피 및 이동 빈도 강화
     */
    _getAiProfile() {
      if (this.round >= 3) {
        return {
          moveSpeed: 4.7 * 1.30,
          cooldownMin: 1.25 / 1.30,
          cooldownRange: 1.15 / 1.30,
          spread: 0.08,
          chargeError: 0.05,
          dodgeRadius: 5.0,
          dodgeStep: 2.85,
          repositionChance: 0.65
        };
      }
      if (this.round === 2) {
        return {
          moveSpeed: 4.7 * 1.15,
          cooldownMin: 1.25 / 1.15,
          cooldownRange: 1.25 / 1.15,
          spread: 0.14,
          chargeError: 0.09,
          dodgeRadius: 4.3,
          dodgeStep: 2.6,
          repositionChance: 0.35
        };
      }
      return {
        moveSpeed: 4.7,
        cooldownMin: 1.25,
        cooldownRange: 1.35,
        spread: 0.22,
        chargeError: 0.14,
        dodgeRadius: 3.8,
        dodgeStep: 2.4,
        repositionChance: 0.15
      };
    }

    setPortraitBounds(isPortrait) {
      this.isPortrait = Boolean(isPortrait);
      if (!this.characters) return;
      for (let i = 0; i < this.characters.length; i++) {
        const ch = this.characters[i];
        const c = clampToTerritory(ch.team, ch.x, ch.z, this.obstacles, this.isPortrait);
        ch.x = c.x;
        ch.z = c.z;
        ch.y = getGroundY(ch.x, ch.z);
        const tc = clampToTerritory(ch.team, ch.targetX, ch.targetZ, this.obstacles, this.isPortrait);
        ch.targetX = tc.x;
        ch.targetZ = tc.z;
      }
    }

    _resetSnowmen() {
      for (let i = 0; i < this.obstacles.length; i++) {
        const obs = this.obstacles[i];
        if (obs.type === 'snowman') {
          obs.hp = CONFIG.SNOWMAN_MAX_HP;
          obs.maxHp = CONFIG.SNOWMAN_MAX_HP;
          obs.destroyed = false;
          obs.hitShakeTimer = 0;
        }
      }
    }

    resetRound(initialPhase) {
      this.phase = initialPhase || 'playing';
      this.elapsedTime = 0;
      this.timeLeft = CONFIG.ROUND_TIME_LIMIT;
      this.ballAccumulator = 0;
      this.events = [];
      this.snowballs = [];
      this.selectedAllyId = null;

      this._resetSnowmen();

      this.characters = [
        this._makeChar('ally-1', 'ally', 2.2, 6.0, 'brown', 0),
        this._makeChar('ally-2', 'ally', 5.5, 4.1, 'navy', 1),
        this._makeChar('ally-3', 'ally', 6.8, 1.0, 'brown', 2),

        this._makeChar('enemy-1', 'enemy', -6.8, -1.0, 'brown', 0),
        this._makeChar('enemy-2', 'enemy', -5.5, -4.1, 'navy', 1),
        this._makeChar('enemy-3', 'enemy', -2.2, -6.0, 'brown', 2)
      ];
    }

    startMatch() {
      this.round = 1;
      this.allyWins = 0;
      this.enemyWins = 0;
      this.score = 0;
      this.resetRound('playing');
      this.events.push({ type: 'match_start', round: this.round, score: this.score });
    }

    startNextRound() {
      if (this.round >= this.maxRounds) {
        this.startMatch();
        return;
      }
      this.round += 1;
      this.resetRound('playing');
      this.events.push({ type: 'round_start', round: this.round, score: this.score });
    }

    _makeChar(id, team, x, z, uniform, index) {
      const clamped = clampToTerritory(team, x, z, this.obstacles, this.isPortrait);
      const facing = team === 'ally'
        ? Math.atan2(CONFIG.ALLY_THROW_DIR.x, CONFIG.ALLY_THROW_DIR.z)
        : Math.atan2(CONFIG.ENEMY_THROW_DIR.x, CONFIG.ENEMY_THROW_DIR.z);

      const aiProf = this._getAiProfile();

      return {
        id,
        team,
        uniform,
        x: clamped.x,
        y: getGroundY(clamped.x, clamped.z),
        z: clamped.z,
        targetX: clamped.x,
        targetZ: clamped.z,
        vx: 0,
        vz: 0,
        facing,
        hp: CONFIG.MAX_HP,
        maxHp: CONFIG.MAX_HP,
        state: 'idle',
        charge: 0,
        stunTimer: 0,
        throwAnimTimer: 0,
        koProgress: 0,
        walkPhase: index * 1.7,
        ai: team === 'enemy' ? {
          mode: 'move',
          timer: Math.max(0.45, (0.9 + index * 0.65) * (aiProf.cooldownMin / 1.25)),
          desiredCharge: 0.5,
          throwDirX: CONFIG.ENEMY_THROW_DIR.x,
          throwDirZ: CONFIG.ENEMY_THROW_DIR.z
        } : null
      };
    }

    getCharacter(id) {
      for (let i = 0; i < this.characters.length; i++) {
        if (this.characters[i].id === id) return this.characters[i];
      }
      return null;
    }

    getAliveCount(team) {
      let count = 0;
      for (let i = 0; i < this.characters.length; i++) {
        const c = this.characters[i];
        if (c.team === team && c.state !== 'ko') count++;
      }
      return count;
    }

    getTotalHp(team) {
      let sum = 0;
      for (let i = 0; i < this.characters.length; i++) {
        const c = this.characters[i];
        if (c.team === team && c.state !== 'ko') sum += c.hp;
      }
      return sum;
    }

    beginAllyDrag(charId) {
      if (this.phase !== 'playing') return false;
      const ch = this.getCharacter(charId);
      if (!ch || ch.team !== 'ally') return false;
      if (ch.state === 'stunned' || ch.state === 'ko') return false;

      this.selectedAllyId = ch.id;
      ch.state = 'charging';
      ch.charge = 0;
      ch.targetX = ch.x;
      ch.targetZ = ch.z;
      return true;
    }

    dragAllyTo(worldX, worldZ) {
      if (this.phase !== 'playing' || !this.selectedAllyId) return;
      const ch = this.getCharacter(this.selectedAllyId);
      if (!ch || ch.state !== 'charging') return;

      const clamped = clampToTerritory('ally', worldX, worldZ, this.obstacles, this.isPortrait);
      ch.targetX = clamped.x;
      ch.targetZ = clamped.z;
    }

    releaseAllyDrag() {
      if (!this.selectedAllyId) return false;
      const ch = this.getCharacter(this.selectedAllyId);
      this.selectedAllyId = null;

      if (!ch || this.phase !== 'playing' || ch.state !== 'charging') return false;

      const chargeAmount = ch.charge;
      this._spawnSnowball(ch, chargeAmount, CONFIG.ALLY_THROW_DIR.x, CONFIG.ALLY_THROW_DIR.z);
      ch.charge = 0;
      ch.state = 'throwing';
      ch.throwAnimTimer = CONFIG.THROW_ANIM_DURATION;
      return true;
    }

    cancelAllyDrag() {
      if (!this.selectedAllyId) return false;
      const ch = this.getCharacter(this.selectedAllyId);
      this.selectedAllyId = null;

      if (ch && ch.state === 'charging') {
        ch.charge = 0;
        ch.state = 'idle';
        ch.targetX = ch.x;
        ch.targetZ = ch.z;
      }
      return true;
    }

    getSelectedTrajectory() {
      if (this.phase !== 'playing' || !this.selectedAllyId) return null;
      const ch = this.getCharacter(this.selectedAllyId);
      if (!ch || ch.state !== 'charging') return null;

      return computeTrajectory(
        ch.x,
        ch.z,
        ch.charge,
        CONFIG.ALLY_THROW_DIR.x,
        CONFIG.ALLY_THROW_DIR.z,
        this.obstacles
      );
    }

    _spawnSnowball(shooter, charge, dirX, dirZ) {
      const vel = getThrowVelocity(charge, dirX, dirZ);
      const startX = shooter.x + dirX * 0.45;
      const startZ = shooter.z + dirZ * 0.45;
      const startY = getGroundY(shooter.x, shooter.z) + CONFIG.THROW_RELEASE_Y;

      const ball = {
        id: this.nextSnowballId++,
        team: shooter.team,
        shooterId: shooter.id,
        x: startX,
        y: startY,
        z: startZ,
        vx: vel.vx,
        vy: vel.vy,
        vz: vel.vz,
        alive: true
      };
      this.snowballs.push(ball);

      this.events.push({
        type: 'throw',
        team: shooter.team,
        charge,
        x: startX,
        y: startY,
        z: startZ
      });
    }

    update(dt) {
      const stepDt = Math.min(dt, 0.05);

      for (let i = 0; i < this.characters.length; i++) {
        const ch = this.characters[i];
        if (ch.state === 'ko' && ch.koProgress < 1) {
          ch.koProgress = Math.min(1, ch.koProgress + stepDt * 3.1);
        }
      }

      for (let i = 0; i < this.obstacles.length; i++) {
        const obs = this.obstacles[i];
        if (obs.type === 'snowman' && obs.hitShakeTimer > 0) {
          obs.hitShakeTimer = Math.max(0, obs.hitShakeTimer - stepDt);
        }
      }

      if (this.phase !== 'playing') {
        return;
      }

      this.elapsedTime += stepDt;
      this.timeLeft = Math.max(0, this.timeLeft - stepDt);

      this._updateCharacters(stepDt);
      this._updateEnemyAI(stepDt);
      this._updateSnowballs(stepDt);
      this._checkWinCondition();
    }

    _updateCharacters(dt) {
      const aiProf = this._getAiProfile();

      for (let i = 0; i < this.characters.length; i++) {
        const ch = this.characters[i];
        if (ch.state === 'ko') continue;

        if (ch.state === 'stunned') {
          ch.stunTimer -= dt;
          ch.vx = 0;
          ch.vz = 0;
          if (ch.stunTimer <= 0) {
            ch.stunTimer = 0;
            ch.state = 'idle';
          }
          continue;
        }

        if (ch.state === 'throwing') {
          ch.throwAnimTimer -= dt;
          if (ch.throwAnimTimer <= 0) {
            ch.throwAnimTimer = 0;
            ch.state = 'idle';
          }
        }

        if (ch.state === 'charging') {
          ch.charge = Math.min(1, ch.charge + dt / CONFIG.MAX_CHARGE_TIME);
        }

        const dx = ch.targetX - ch.x;
        const dz = ch.targetZ - ch.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.02) {
          const speed = ch.team === 'ally' ? 15.0 : aiProf.moveSpeed;
          const moveDist = Math.min(dist, speed * dt);
          const nx = ch.x + (dx / dist) * moveDist;
          const nz = ch.z + (dz / dist) * moveDist;
          const clamped = clampToTerritory(ch.team, nx, nz, this.obstacles, this.isPortrait);
          ch.vx = (clamped.x - ch.x) / dt;
          ch.vz = (clamped.z - ch.z) / dt;
          ch.x = clamped.x;
          ch.z = clamped.z;
          ch.walkPhase += moveDist * 4.8;
        } else {
          ch.vx = 0;
          ch.vz = 0;
        }

        ch.y = getGroundY(ch.x, ch.z);
      }

      for (let i = 0; i < this.characters.length; i++) {
        const a = this.characters[i];
        if (a.state === 'ko') continue;
        for (let j = i + 1; j < this.characters.length; j++) {
          const b = this.characters[j];
          if (b.state === 'ko' || a.team !== b.team) continue;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dz);
          const minDist = CONFIG.CHAR_RADIUS * 2.05;
          if (d > 0.001 && d < minDist) {
            const push = (minDist - d) * 0.35;
            const ux = dx / d;
            const uz = dz / d;
            const ca = clampToTerritory(a.team, a.x - ux * push, a.z - uz * push, this.obstacles, this.isPortrait);
            const cb = clampToTerritory(b.team, b.x + ux * push, b.z + uz * push, this.obstacles, this.isPortrait);
            a.x = ca.x; a.z = ca.z; a.y = getGroundY(a.x, a.z);
            b.x = cb.x; b.z = cb.z; b.y = getGroundY(b.x, b.z);
          }
        }
      }
    }

    _updateEnemyAI(dt) {
      const aliveAllies = this.characters.filter(c => c.team === 'ally' && c.state !== 'ko');
      if (aliveAllies.length === 0) return;

      const aiProf = this._getAiProfile();

      for (let i = 0; i < this.characters.length; i++) {
        const enemy = this.characters[i];
        if (enemy.team !== 'enemy') continue;
        if (enemy.state === 'ko' || enemy.state === 'stunned' || enemy.state === 'throwing') continue;

        const ai = enemy.ai;
        ai.timer -= dt;

        // 날아오는 아군 눈덩이 감지 및 회피
        let threat = null;
        for (let s = 0; s < this.snowballs.length; s++) {
          const b = this.snowballs[s];
          if (!b.alive || b.team !== 'ally') continue;
          const dist = Math.hypot(b.x - enemy.x, b.z - enemy.z);
          if (dist < aiProf.dodgeRadius && b.y < enemy.y + 3.4) {
            threat = b;
            break;
          }
        }

        if (threat && ai.mode !== 'charging') {
          const perpX = -threat.vz;
          const perpZ = threat.vx;
          const len = Math.hypot(perpX, perpZ) || 1;
          const dodge = clampToTerritory(
            'enemy',
            enemy.x + (perpX / len) * aiProf.dodgeStep,
            enemy.z + (perpZ / len) * aiProf.dodgeStep,
            this.obstacles,
            this.isPortrait
          );
          enemy.targetX = dodge.x;
          enemy.targetZ = dodge.z;
        }

        if (ai.mode === 'move') {
          if (ai.timer <= 0) {
            const target = aliveAllies[Math.floor(Math.random() * aliveAllies.length)];
            const dx = target.x - enemy.x;
            const dz = target.z - enemy.z;
            const dist = Math.hypot(dx, dz) || 1;

            const spread = (Math.random() - 0.5) * aiProf.spread;
            const baseAngle = Math.atan2(dz, dx) + spread;
            ai.throwDirX = Math.cos(baseAngle);
            ai.throwDirZ = Math.sin(baseAngle);

            const idealCharge = Math.max(0.30, Math.min(0.95, (dist - 3.2) / 18.0));
            ai.desiredCharge = Math.max(0.24, Math.min(0.98, idealCharge + (Math.random() - 0.5) * aiProf.chargeError));

            enemy.state = 'charging';
            enemy.charge = 0;
            enemy.targetX = enemy.x;
            enemy.targetZ = enemy.z;
            enemy.facing = Math.atan2(ai.throwDirX, ai.throwDirZ);
            ai.mode = 'charging';
          } else if (Math.hypot(enemy.targetX - enemy.x, enemy.targetZ - enemy.z) < 0.25 && Math.random() < aiProf.repositionChance * dt) {
            // 3라운드 등에서 대기 중에도 적극적으로 위치 이동
            const randSum = -(2.3 + Math.random() * 8.8);
            const randDiff = (Math.random() - 0.5) * (this.isPortrait ? 9.5 : 14.0);
            const gx = (randSum + randDiff) * 0.5;
            const gz = (randSum - randDiff) * 0.5;
            const clamped = clampToTerritory('enemy', gx, gz, this.obstacles, this.isPortrait);
            enemy.targetX = clamped.x;
            enemy.targetZ = clamped.z;
          }
        } else if (ai.mode === 'charging') {
          if (enemy.charge >= ai.desiredCharge) {
            this._spawnSnowball(enemy, enemy.charge, ai.throwDirX, ai.throwDirZ);
            enemy.charge = 0;
            enemy.state = 'throwing';
            enemy.throwAnimTimer = CONFIG.THROW_ANIM_DURATION;
            enemy.facing = Math.atan2(CONFIG.ENEMY_THROW_DIR.x, CONFIG.ENEMY_THROW_DIR.z);

            const randSum = -(2.3 + Math.random() * 9.0);
            const randDiff = (Math.random() - 0.5) * (this.isPortrait ? 9.5 : 14.0);
            const gx = (randSum + randDiff) * 0.5;
            const gz = (randSum - randDiff) * 0.5;
            const clamped = clampToTerritory('enemy', gx, gz, this.obstacles, this.isPortrait);
            enemy.targetX = clamped.x;
            enemy.targetZ = clamped.z;

            ai.mode = 'move';
            ai.timer = aiProf.cooldownMin + Math.random() * aiProf.cooldownRange;
          }
        }
      }
    }

    _updateSnowballs(dt) {
      this.ballAccumulator += dt;
      while (this.ballAccumulator >= CONFIG.FIXED_STEP) {
        this.ballAccumulator -= CONFIG.FIXED_STEP;
        this._stepAllSnowballs(CONFIG.FIXED_STEP);
      }
    }

    _stepAllSnowballs(fixedDt) {
      for (let i = this.snowballs.length - 1; i >= 0; i--) {
        const b = this.snowballs[i];
        if (!b.alive) {
          this.snowballs.splice(i, 1);
          continue;
        }

        const res = stepSnowball(b, fixedDt, this.obstacles, this.characters);
        if (res) {
          b.alive = false;
          if (res.hit === 'obstacle') {
            this._handleObstacleHit(res.obstacle, res, b.team);
          } else if (res.hit === 'character') {
            this._applyHit(res.character, res, b.team);
          } else if (res.hit === 'ground') {
            this.events.push({
              type: 'hit_ground',
              x: res.x,
              y: res.y,
              z: res.z
            });
          }
          this.snowballs.splice(i, 1);
        }
      }
    }

    _handleObstacleHit(obs, hitPos, shooterTeam) {
      if (obs.type === 'snowman' && !obs.destroyed) {
        obs.hp = Math.max(0, obs.hp - 1);
        obs.hitShakeTimer = 0.28;
        if (obs.hp <= 0) {
          obs.destroyed = true;
          if (shooterTeam === 'ally') {
            this.score += CONFIG.SCORE_SNOWMAN_BREAK;
          }
          this.events.push({
            type: 'snowman_break',
            obstacleId: obs.id,
            shooterTeam,
            x: obs.x,
            y: getGroundY(obs.x, obs.z) + 0.8,
            z: obs.z
          });
        } else {
          this.events.push({
            type: 'hit_obstacle',
            obstacleType: 'snowman',
            obstacleId: obs.id,
            hpLeft: obs.hp,
            x: hitPos.x,
            y: hitPos.y,
            z: hitPos.z
          });
        }
      } else {
        this.events.push({
          type: 'hit_obstacle',
          obstacleType: obs.type,
          obstacleId: obs.id,
          x: hitPos.x,
          y: hitPos.y,
          z: hitPos.z
        });
      }
    }

    _applyHit(target, hitPos, shooterTeam) {
      target.hp = Math.max(0, target.hp - 1);
      target.charge = 0;

      if (shooterTeam === 'ally' && target.team === 'enemy') {
        this.score += CONFIG.SCORE_HIT;
      }

      if (this.selectedAllyId === target.id) {
        this.selectedAllyId = null;
      }

      if (target.hp <= 0) {
        target.state = 'ko';
        target.koProgress = 0;
        target.stunTimer = 0;
        if (shooterTeam === 'ally' && target.team === 'enemy') {
          this.score += CONFIG.SCORE_KO;
        }
        this.events.push({
          type: 'char_ko',
          charId: target.id,
          team: target.team,
          x: target.x,
          y: target.y + 1.0,
          z: target.z
        });
      } else {
        target.state = 'stunned';
        target.stunTimer = CONFIG.STUN_DURATION;
        if (target.ai) {
          target.ai.mode = 'move';
          target.ai.timer = 0.6 + Math.random() * 0.7;
        }
        this.events.push({
          type: 'char_hit',
          charId: target.id,
          team: target.team,
          hpLeft: target.hp,
          x: hitPos.x,
          y: hitPos.y,
          z: hitPos.z
        });
      }
    }

    _finishRound(result, byTimeOver) {
      this.phase = result;
      this.selectedAllyId = null;

      let roundBonus = null;
      if (result === 'victory') {
        this.allyWins += 1;
        const remainSec = Math.ceil(this.timeLeft);
        const aliveAllies = this.getAliveCount('ally');
        const timeBonus = remainSec * CONFIG.SCORE_PER_SEC;
        const allyBonus = aliveAllies * CONFIG.SCORE_PER_ALIVE_ALLY;
        const winBonus = CONFIG.SCORE_ROUND_WIN;
        const totalBonus = timeBonus + allyBonus + winBonus;
        this.score += totalBonus;
        roundBonus = {
          remainSec,
          aliveAllies,
          timeBonus,
          allyBonus,
          winBonus,
          totalBonus
        };
      } else {
        this.enemyWins += 1;
      }

      this.events.push({
        type: 'match_end',
        result,
        byTimeOver: Boolean(byTimeOver),
        round: this.round,
        maxRounds: this.maxRounds,
        allyWins: this.allyWins,
        enemyWins: this.enemyWins,
        score: this.score,
        timeLeft: this.timeLeft,
        roundBonus,
        isFinalRound: this.round >= this.maxRounds
      });
    }

    _checkWinCondition() {
      const aliveAllies = this.getAliveCount('ally');
      const aliveEnemies = this.getAliveCount('enemy');

      if (aliveEnemies === 0) {
        this._finishRound('victory', false);
        return;
      }
      if (aliveAllies === 0) {
        this._finishRound('defeat', false);
        return;
      }

      // 60초 타임오버 판정: 남은 인원 많은 쪽 -> 동률이면 남은 HP 합 높은 쪽
      if (this.timeLeft <= 0) {
        if (aliveAllies > aliveEnemies) {
          this._finishRound('victory', true);
        } else if (aliveEnemies > aliveAllies) {
          this._finishRound('defeat', true);
        } else {
          const allyHp = this.getTotalHp('ally');
          const enemyHp = this.getTotalHp('enemy');
          this._finishRound(allyHp >= enemyHp ? 'victory' : 'defeat', true);
        }
      }
    }

    consumeEvents() {
      if (this.events.length === 0) return [];
      const copy = this.events.slice();
      this.events.length = 0;
      return copy;
    }
  }

  global.SnowbattleRules = {
    CONFIG,
    getGroundY,
    stepSnowball,
    computeTrajectory,
    SnowbattleGame
  };
})(window);