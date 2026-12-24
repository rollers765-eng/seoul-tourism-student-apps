(function (global) {
  'use strict';

  const SQRT1_2 = Math.SQRT1_2;

  const CONFIG = {
    FIXED_STEP: 1 / 60,
    MAX_ROUNDS: 5,
    ROUND_TIME_LIMIT: 60, // 단계당 제한시간 60초
    ARENA_HALF_X: 10.6,
    ARENA_HALF_Z: 10.2,
    PORTRAIT_INSET: 1.8,
    BOUNDARY_GAP: 1.05,
    MAX_HP: 3,
    SNOWMAN_MAX_HP: 3,
    MAX_CHARGE_TIME: 0.68,
    ALLY_CLOSE_POWER: 0.28,
    ALLY_FULL_HOLD_TIME: 0.75,
    ALLY_CLOSE_RANGE: 6.3,
    ALLY_FULL_RANGE: 21.9,
    FLURRY_CHANCE: 0.10, // 본 경기에서만. 조작 연습에서는 눈덩이가 흩어지지 않는다
    KO_FALL_DURATION: 0.34,
    KO_SIT_DELAY: 2.0,
    KO_SIT_TRANSITION: 0.65,
    STUN_DURATION: 1.0,
    THROW_ANIM_DURATION: 0.18,
    HIT_RECOIL_DURATION: 0.24,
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

  // 단계별 팀 인원 및 직접 조작 아군 수
  const STAGE_ROSTER = {
    1: { teamSize: 1, manualAllies: 1 },
    2: { teamSize: 2, manualAllies: 2 },
    3: { teamSize: 3, manualAllies: 2 },
    4: { teamSize: 4, manualAllies: 2 },
    5: { teamSize: 5, manualAllies: 2 }
  };

  // 아군/적군 최대 5명 스폰 슬롯
  const ALLY_SPAWNS = [
    { x: 4.9, z: 4.5, uniform: 'brown' },
    { x: 2.3, z: 6.4, uniform: 'navy' },
    { x: 6.8, z: 1.7, uniform: 'brown' },
    { x: 6.6, z: 6.2, uniform: 'navy' },
    { x: 3.4, z: 3.3, uniform: 'brown' }
  ];

  const ENEMY_SPAWNS = [
    { x: -4.9, z: -4.5, uniform: 'brown' },
    { x: -2.3, z: -6.4, uniform: 'navy' },
    { x: -6.8, z: -1.7, uniform: 'brown' },
    { x: -6.6, z: -6.2, uniform: 'navy' },
    { x: -3.4, z: -3.3, uniform: 'brown' }
  ];

  function getGroundY(x, z) {
    return -(x + z) * 0.036;
  }

  function createObstacles() {
    const diagAngle = Math.PI / 4;
    return [
      // 좌/우 외곽 벽돌 담장
      {
        id: 'fence-left',
        type: 'fence',
        x: -5.2,
        z: 4.9,
        width: 3.0,
        depth: 0.76,
        height: 1.62,
        ry: diagAngle,
        style: 'brick',
        destroyed: false
      },
      {
        id: 'fence-right',
        type: 'fence',
        x: 5.2,
        z: -4.9,
        width: 3.0,
        depth: 0.76,
        height: 1.62,
        ry: diagAngle,
        style: 'brick',
        destroyed: false
      },
      // 중앙 경계선 주변 중간 엄폐물 3종 (중앙 눈사람 1 + 화단/눈더미 바리케이드 2)
      {
        id: 'snowman-center',
        type: 'snowman',
        team: 'neutral',
        x: 1.02,
        z: -1.02,
        radius: 0.78,
        height: 1.62,
        hp: CONFIG.SNOWMAN_MAX_HP,
        maxHp: CONFIG.SNOWMAN_MAX_HP,
        destroyed: false,
        hitShakeTimer: 0
      },
      {
        id: 'barricade-flowerbed',
        type: 'barricade',
        x: -2.35,
        z: 2.15,
        width: 2.2,
        depth: 0.84,
        height: 1.38,
        ry: diagAngle,
        style: 'flowerbed',
        destroyed: false
      },
      {
        id: 'barricade-snowmound',
        type: 'barricade',
        x: 2.35,
        z: -2.15,
        width: 2.2,
        depth: 0.84,
        height: 1.36,
        ry: diagAngle,
        style: 'snowmound',
        destroyed: false
      },
      // 진영별 눈사람 엄폐물
      {
        id: 'snowman-ally',
        type: 'snowman',
        team: 'ally',
        x: 4.8,
        z: 2.9,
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
        x: -4.8,
        z: -2.9,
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

  function getManualThrowVelocity(charge, dirX, dirZ) {
    const q = Math.max(0, Math.min(1, charge));
    const range = CONFIG.ALLY_CLOSE_RANGE + q * (CONFIG.ALLY_FULL_RANGE - CONFIG.ALLY_CLOSE_RANGE);
    const step = CONFIG.FIXED_STEP;
    const frames = Math.round(27 + 31 * q);
    const crossing = (frames - 0.35) * step;
    const launchHeight = CONFIG.THROW_RELEASE_Y - 0.08 - getGroundY(dirX * 0.45, dirZ * 0.45);
    const horizontal = (range - 0.45) / (frames * step);
    // Choose a velocity whose first ground contact occurs on the selected fixed step.
    const vy = getGroundY(dirX, dirZ) * horizontal +
      CONFIG.GRAVITY * (crossing + step) * 0.5 - launchHeight / crossing;
    return { vx: dirX * horizontal, vy, vz: dirZ * horizontal };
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

  function computeTrajectory(startX, startZ, charge, dirX, dirZ, obstacles, manual = false, characters = null) {
    const vel = (manual ? getManualThrowVelocity : getThrowVelocity)(charge, dirX, dirZ);
    const simBall = {
      team: 'ally',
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
    let hitCharacter = null;
    let landing = { x: simBall.x, y: getGroundY(simBall.x, simBall.z), z: simBall.z };

    for (let i = 0; i < maxSteps; i++) {
      const res = stepSnowball(simBall, CONFIG.FIXED_STEP, obstacles, characters);
      if (res) {
        if (res.hit === 'obstacle') {
          hitObstacle = true;
          landing = { x: res.x, y: res.y, z: res.z };
          points.push({ x: res.x, y: res.y, z: res.z });
        } else if (res.hit === 'character') {
          hitCharacter = res.character.id;
          landing = { x: res.x, y: res.y, z: res.z };
          points.push(landing);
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

    return { points, landing, hitObstacle, hitCharacter };
  }

  /**
   * 게임 상태 및 5단계 규칙 엔진 (아군 AI 지원 · 난이도 곡선 · 피격 반동 · 완충 알림)
   */
  class SnowbattleGame {
    constructor(roll = Math.random) {
      this.roll = roll;
      this.obstacles = createObstacles();
      this.fences = this.obstacles;
      this.events = [];
      this.nextSnowballId = 1;
      this.ballAccumulator = 0;
      this.isPortrait = false;

      this.storyStage = 0;
      this.teamGrades = {ally:1,enemy:1};
      this.round = 1;
      this.maxRounds = CONFIG.MAX_ROUNDS;
      this.allyWins = 0;
      this.enemyWins = 0;
      this.score = 0;
      this.roundStartScore = 0;
      this.timeLeft = CONFIG.ROUND_TIME_LIMIT;

      this.resetRound('ready');
    }

    getStageConfig() {
      return this.storyStage ? STAGE_ROSTER[5] : (STAGE_ROSTER[this.round] || STAGE_ROSTER[1]);
    }

    setTeamGrades(ally, enemy) {
      const normalize = n => Number.isInteger(n) && n >= 1 && n <= 3 ? n : 1;
      this.teamGrades = {ally:normalize(ally),enemy:normalize(enemy)};
    }

    _getEnemyAiProfile() {
      const strength = this.storyStage ? 2 + this.storyStage - 1 : this.round;
      const profile = this._enemyProfile(strength);
      const grade = this.teamGrades.enemy - 1;
      if (strength >= 3) {
        profile.cooldownMin *= .93;
        profile.spread *= .90;
        profile.repositionChance = Math.min(.73, profile.repositionChance+.035);
      }
      profile.cooldownMin *= 1-grade*.025;
      profile.chargeError *= 1-grade*.055;
      profile.moveSpeed *= 1+grade*.02;
      return profile;
    }

    _enemyProfile(strength) {
      switch (strength) {
        case 1:
          return {
            moveSpeed: 2.60,
            cooldownMin: 3.65,
            cooldownRange: 1.80,
            chargeError: 0.29,
            dodgeRadius: 2.2,
            dodgeStep: 1.10,
            dodgeChance: 0.27,
            repositionChance: 0.05
          };
        case 2:
          return {
            moveSpeed: 3.7,
            cooldownMin: 1.9,
            cooldownRange: 1.5,
            chargeError: 0.19,
            dodgeRadius: 3.0,
            dodgeStep: 1.85,
            repositionChance: 0.14
          };
        case 3:
          return {
            moveSpeed: 4.45,
            cooldownMin: 1.5,
            cooldownRange: 1.3,
            chargeError: 0.14,
            dodgeRadius: 3.8,
            dodgeStep: 2.3,
            repositionChance: 0.28
          };
        case 4:
          return {
            moveSpeed: 5.25,
            cooldownMin: 1.18,
            cooldownRange: 1.05,
            chargeError: 0.09,
            dodgeRadius: 4.4,
            dodgeStep: 2.6,
            repositionChance: 0.45
          };
        default:
          return {
            moveSpeed: 4.7 * 1.30,
            cooldownMin: 1.25 / 1.30,
            cooldownRange: 1.15 / 1.30,
            chargeError: 0.05,
            dodgeRadius: 5.0,
            dodgeStep: 2.85,
            repositionChance: 0.65
          };
      }
    }

    _getAllyAiProfile() {
      const grade = this.teamGrades.ally - 1;
      return {
        moveSpeed: 4.8 * (1+grade*.02),
        cooldownMin: 1.2 * (1-grade*.025),
        cooldownRange: 1.05,
        chargeError: 0.09,
        dodgeRadius: 4.1,
        dodgeStep: 2.35,
        repositionChance: 0.32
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

    resetRound(initialPhase, keepSkill = false) {
      this.phase = initialPhase || 'playing';
      if (!keepSkill) {
        this.roundSkill = this.phase === 'playing' ? (this.roll() < 0.5 ? 'move' : 'burst') : null;
      }
      this.skillUsed = false;
      this.pendingBurst = null;
      this.elapsedTime = 0;
      this.timeLeft = CONFIG.ROUND_TIME_LIMIT;
      this.ballAccumulator = 0;
      this.events = [];
      this.snowballs = [];
      this.selectedAllyId = null;

      this._resetSnowmen();

      this.practice = false;
      const stageCfg = this.getStageConfig();
      const chars = [];

      for (let i = 0; i < stageCfg.teamSize; i++) {
        const sp = ALLY_SPAWNS[i];
        const isAi = i >= stageCfg.manualAllies;
        chars.push(this._makeChar('ally-' + (i + 1), 'ally', sp.x, sp.z, sp.uniform, i, isAi));
      }

      for (let i = 0; i < stageCfg.teamSize; i++) {
        const sp = ENEMY_SPAWNS[i];
        chars.push(this._makeChar('enemy-' + (i + 1), 'enemy', sp.x, sp.z, sp.uniform, i, true));
      }

      this.characters = chars;
    }

    startMatch() {
      this.round = 1;
      this.allyWins = 0;
      this.enemyWins = 0;
      this.score = 0;
      this.roundStartScore = 0;
      this.resetRound('playing');
      this.events.push({ type: 'match_start', round: this.round, score: this.score });
    }

    startNextRound() {
      if (this.round >= this.maxRounds) {
        this.startMatch();
        return;
      }
      this.round += 1;
      this.roundStartScore = this.score;
      this.resetRound('playing');
      this.events.push({ type: 'round_start', round: this.round, score: this.score });
    }

    retryCurrentRound() {
      this.score = this.roundStartScore;
      this.resetRound('playing', true);
      this.events.push({ type: 'round_retry', round: this.round, score: this.score });
    }

    _makeChar(id, team, x, z, uniform, index, isAi) {
      const clamped = clampToTerritory(team, x, z, this.obstacles, this.isPortrait);
      const baseDir = team === 'ally' ? CONFIG.ALLY_THROW_DIR : CONFIG.ENEMY_THROW_DIR;
      const facing = Math.atan2(baseDir.x, baseDir.z);
      const aiProf = team === 'enemy' ? this._getEnemyAiProfile() : this._getAllyAiProfile();

      return {
        id,
        team,
        isAi: Boolean(isAi),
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
        fullChargeNotified: false,
        stunTimer: 0,
        throwAnimTimer: 0,
        hitRecoil: 0,
        hitRecoilDirX: 0,
        hitRecoilDirZ: 0,
        koProgress: 0,
        koElapsed: 0,
        walkPhase: index * 1.7,
        ai: isAi ? {
          mode: 'move',
          timer: Math.max(0.55, (0.9 + index * 0.55) * (aiProf.cooldownMin / 1.25)),
          desiredCharge: 0.5,
          lastDodgeBallId: null,
          lastOpponentId: null,
          recovering: false,
          liningUp: false
        } : null
      };
    }

    getCharacter(id) {
      for (let i = 0; i < this.characters.length; i++) {
        if (this.characters[i].id === id) return this.characters[i];
      }
      return null;
    }

    getTeamSize(team) {
      let count = 0;
      for (let i = 0; i < this.characters.length; i++) {
        if (this.characters[i].team === team) count++;
      }
      return count;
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
      ch.fullChargeNotified = false;
      ch.moveShotFired = false;
      ch.targetX = ch.x;
      ch.targetZ = ch.z;
      const dir = CONFIG.ALLY_THROW_DIR;
      ch.facing = Math.atan2(dir.x, dir.z);

      if (ch.ai) {
        ch.ai.mode = 'move';
        ch.ai.timer = 0.9;
      }
      return true;
    }

    moveAllyWithKeys(charId, dx, dz) {
      const ch = this.getCharacter(charId);
      if (this.phase !== 'playing' || !ch || ch.team !== 'ally' ||
          ch.state === 'ko' || ch.state === 'stunned') return;
      const p = clampToTerritory('ally',ch.x+dx,ch.z+dz,this.obstacles,this.isPortrait);
      ch.targetX=p.x;
      ch.targetZ=p.z;
    }

    dragAllyTo(worldX, worldZ) {
      if (this.phase !== 'playing' || !this.selectedAllyId) return;
      const ch = this.getCharacter(this.selectedAllyId);
      if (!ch || ch.state !== 'charging') return;

      const clamped = clampToTerritory('ally', worldX, worldZ, this.obstacles, this.isPortrait);
      ch.targetX = clamped.x;
      ch.targetZ = clamped.z;
    }

    canUseThrowSkill() {
      const ch = this.getCharacter(this.selectedAllyId);
      return this.phase === 'playing' && !this.skillUsed && this.roundSkill !== null &&
        ch?.state === 'charging';
    }

    useThrowSkill() {
      if (!this.canUseThrowSkill()) return false;
      const ch = this.getCharacter(this.selectedAllyId);
      const charge = ch.charge;
      this.skillUsed = true;
      if (this.roundSkill === 'move') {
        this._throwManual(ch, charge);
        ch.charge = 0;
        ch.fullChargeNotified = false;
        ch.moveShotFired = true;
        ch.throwAnimTimer = CONFIG.THROW_ANIM_DURATION;
      } else {
        this.releaseAllyDrag();
        this.pendingBurst = { id: ch.id, charge, remaining: 0.16 };
      }
      return true;
    }

    _throwManual(ch, charge) {
      const dir = CONFIG.ALLY_THROW_DIR;
      ch.facing = Math.atan2(dir.x, dir.z);
      this._spawnSnowball(ch, charge, dir.x, dir.z, true);
    }

    releaseAllyDrag() {
      if (!this.selectedAllyId) return false;
      const ch = this.getCharacter(this.selectedAllyId);
      this.selectedAllyId = null;

      if (!ch || this.phase !== 'playing' || ch.state !== 'charging') return false;

      if (ch.moveShotFired && ch.charge < 0.16) {
        ch.state = 'throwing';
        ch.charge = 0;
        return false;
      }
      this._throwManual(ch, ch.charge);
      ch.charge = 0;
      ch.fullChargeNotified = false;
      ch.state = 'throwing';
      ch.throwAnimTimer = CONFIG.THROW_ANIM_DURATION;
      if (ch.ai) {
        ch.ai.mode = 'move';
        ch.ai.timer = 1.05;
      }
      return true;
    }

    cancelAllyDrag() {
      if (!this.selectedAllyId) return false;
      const ch = this.getCharacter(this.selectedAllyId);
      this.selectedAllyId = null;

      if (ch && ch.state === 'charging') {
        ch.charge = 0;
        ch.fullChargeNotified = false;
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

      const dir = CONFIG.ALLY_THROW_DIR;
      return computeTrajectory(ch.x,ch.z,ch.charge,dir.x,dir.z,this.obstacles,true,this.characters);
    }

    _spawnSnowball(shooter, charge, dirX, dirZ, manual = false) {
      const vel = (manual ? getManualThrowVelocity : getThrowVelocity)(charge, dirX, dirZ);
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
        tempo: 1 + (this.teamGrades[shooter.team]-1)*.025,
        extraStep: 0,
        flurryIn: manual && !this.practice && this.roll() < CONFIG.FLURRY_CHANCE ? 0.19 : null,
        alive: true
      };
      this.snowballs.push(ball);

      this.events.push({
        type: 'throw',
        team: shooter.team,
        charge: manual ? CONFIG.ALLY_CLOSE_POWER + (1 - CONFIG.ALLY_CLOSE_POWER) * charge : charge,
        x: startX,
        y: startY,
        z: startZ
      });
    }

    update(dt) {
      const stepDt = Math.min(dt, 0.05);

      for (let i = 0; i < this.characters.length; i++) {
        const ch = this.characters[i];
        if (ch.state === 'ko') {
          ch.koElapsed += stepDt;
          ch.koProgress = Math.min(1, ch.koElapsed / CONFIG.KO_FALL_DURATION);
        }
        if (ch.hitRecoil > 0) {
          ch.hitRecoil = Math.max(0, ch.hitRecoil - stepDt / CONFIG.HIT_RECOIL_DURATION);
        }
      }

      for (let i = 0; i < this.obstacles.length; i++) {
        const obs = this.obstacles[i];
        if (obs.type === 'snowman' && obs.hitShakeTimer > 0) {
          obs.hitShakeTimer = Math.max(0, obs.hitShakeTimer - stepDt);
        }
      }

      if (this.phase !== 'playing') {
        this._dropSnowballs(stepDt);
        return;
      }

      if (this.practice) {
        this._updateCharacters(stepDt);
        this._updateSnowballs(stepDt);
        return;
      }
      this.elapsedTime += stepDt;
      this.timeLeft = Math.max(0, this.timeLeft - stepDt);

      this._updateCharacters(stepDt);
      this._updateAllAI(stepDt);
      this._updateSnowballs(stepDt);
      const burst = this.pendingBurst;
      if (burst && (burst.remaining -= stepDt) <= 0) {
        this.pendingBurst = null;
        const ch = this.getCharacter(burst.id);
        if (ch && ch.state !== 'ko' && ch.state !== 'stunned') {
          this._throwManual(ch, burst.charge);
          ch.throwAnimTimer = CONFIG.THROW_ANIM_DURATION;
        }
      }
      this._checkWinCondition();
    }

    _updateCharacters(dt) {
      const enemyAiProf = this._getEnemyAiProfile();
      const allyAiProf = this._getAllyAiProfile();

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
          const maxTime = ch.id === this.selectedAllyId
            ? CONFIG.ALLY_FULL_HOLD_TIME : CONFIG.MAX_CHARGE_TIME;
          ch.charge = Math.min(1, ch.charge + dt / maxTime);
          if (ch.id === this.selectedAllyId && ch.charge >= 1 && !ch.fullChargeNotified) {
            ch.fullChargeNotified = true;
            this.events.push({
              type: 'charge_full',
              charId: ch.id,
              x: ch.x,
              y: ch.y + 1.15,
              z: ch.z
            });
          }
        }

        const dx = ch.targetX - ch.x;
        const dz = ch.targetZ - ch.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.02) {
          const isUserControlled = ch.id === this.selectedAllyId || (ch.team === 'ally' && !ch.isAi);
          const speed = isUserControlled
            ? 15.0
            : (ch.team === 'enemy' ? enemyAiProf.moveSpeed : allyAiProf.moveSpeed);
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

      // 같은 팀 캐릭터 간 겹침 방지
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

    _aiPathClear(ch, point) {
      const steps = Math.max(1, Math.ceil(Math.hypot(point.x-ch.x,point.z-ch.z)/0.6));
      for (let i=1;i<=steps;i++) {
        const x=ch.x+(point.x-ch.x)*i/steps;
        const z=ch.z+(point.z-ch.z)*i/steps;
        const p=clampToTerritory(ch.team,x,z,this.obstacles,this.isPortrait);
        if (Math.hypot(p.x-x,p.z-z)>.16) return false;
      }
      return true;
    }

    _pickAiLane(ch, opponent, returning) {
      const sign = ch.team === 'ally' ? 1 : -1;
      // x-z is the lane across the diagonal; x+z is depth in each half.
      const spread = this.isPortrait ? 4.8 : 6.6;
      const desired = opponent ? Math.max(-spread,Math.min(spread,opponent.x-opponent.z)) : 0;
      const side = (Number(ch.id.split('-')[1])%2 ? 1 : -1);
      const lanes = [desired,desired+side*1.6,desired-side*1.6,0,side*3.6,-side*3.6,side*spread,-side*spread];
      let best = null, bestCost = Infinity;
      for (const depth of (returning ? [5.8,8.2,3.8] : [7.8,5.6,9.6])) {
        for (const lane of lanes) {
          const d=Math.max(-spread,Math.min(spread,lane));
          const p=clampToTerritory(ch.team,(sign*depth+d)*.5,(sign*depth-d)*.5,this.obstacles,this.isPortrait);
          if (!this._aiPathClear(ch,p)) continue;
          const crowd = this.characters.reduce((cost,c)=>{
            if(c===ch || c.team!==ch.team || c.state==='ko') return cost;
            return cost+Math.max(0,2-Math.min(Math.hypot(c.x-p.x,c.z-p.z),Math.hypot(c.targetX-p.x,c.targetZ-p.z)))*2.6;
          },0);
          const cost=Math.abs(p.x-p.z-desired)*1.3+crowd+Math.hypot(p.x-ch.x,p.z-ch.z)*.22
            +Math.abs(depth-6.8)*.18;
          if(cost<bestCost){bestCost=cost;best=p;}
        }
      }
      if(best) return best;
      // If a fence blocks the direct route, take a safe short step around it.
      const recovery = [];
      for(const dx of [-1,0,1]) for(const dz of [-1,0,1]){
        if(!dx&&!dz) continue;
        const p=clampToTerritory(ch.team,ch.x+dx*1.6,ch.z+dz*1.6,this.obstacles,this.isPortrait);
        if(this._aiPathClear(ch,p) && Math.hypot(p.x-ch.x,p.z-ch.z)>.3) recovery.push(p);
      }
      recovery.sort((a,b)=>Math.abs(a.x+a.z-sign*6)-Math.abs(b.x+b.z-sign*6));
      return recovery[0]||{x:ch.x,z:ch.z};
    }

    _updateAllAI(dt) {
      const aliveAllies = this.characters.filter(c => c.team === 'ally' && c.state !== 'ko');
      const aliveEnemies = this.characters.filter(c => c.team === 'enemy' && c.state !== 'ko');
      if (aliveAllies.length === 0 || aliveEnemies.length === 0) return;

      const enemyAiProf = this._getEnemyAiProfile();
      const allyAiProf = this._getAllyAiProfile();

      for (let i = 0; i < this.characters.length; i++) {
        const ch = this.characters[i];
        if (!ch.isAi || !ch.ai) continue;
        if (ch.id === this.selectedAllyId) continue;
        if (ch.state === 'ko' || ch.state === 'stunned' || ch.state === 'throwing') continue;

        const isEnemy = ch.team === 'enemy';
        const aiProf = isEnemy ? enemyAiProf : allyAiProf;
        const opponents = isEnemy ? aliveAllies : aliveEnemies;
        const baseDir = isEnemy ? CONFIG.ENEMY_THROW_DIR : CONFIG.ALLY_THROW_DIR;
        const ai = ch.ai;

        ai.timer -= dt;

        let threat = null;
        for (let s = 0; s < this.snowballs.length; s++) {
          const b = this.snowballs[s];
          if (!b.alive || b.team === ch.team) continue;
          const dist = Math.hypot(b.x - ch.x, b.z - ch.z);
          if (dist < aiProf.dodgeRadius && b.y < ch.y + 3.4) {
            threat = b;
            break;
          }
        }

        let dodge = Boolean(threat);
        if (threat && aiProf.dodgeChance !== undefined) {
          dodge = false;
          if (ai.mode !== 'charging' && ai.lastDodgeBallId !== threat.id) {
            ai.lastDodgeBallId = threat.id;
            dodge = Math.random() < aiProf.dodgeChance;
          }
        }
        if (dodge && ai.mode === 'move' && !ai.recovering && ai.lastEvadedBall!==threat.id) {
          const len=Math.hypot(threat.vx,threat.vz)||1;
          const duck=[1,-1].map(side=>clampToTerritory(ch.team,
            ch.x-side*threat.vz/len*aiProf.dodgeStep,
            ch.z+side*threat.vx/len*aiProf.dodgeStep,this.obstacles,this.isPortrait))
            .filter(p=>this._aiPathClear(ch,p)&&Math.hypot(p.x-ch.x,p.z-ch.z)>.35)
            .sort((a,b)=>Math.abs(a.x+a.z)+Math.abs(a.x-a.z)*.35-Math.abs(b.x+b.z)-Math.abs(b.x-b.z)*.35);
          ai.lastEvadedBall=threat.id;
          if(duck.length){
            ch.targetX=duck[0].x;ch.targetZ=duck[0].z;
            ai.recovering=true;ai.liningUp=false;ai.timer=Math.min(.75,Math.max(.45,ai.timer));
            continue;
          }
        }

        if (ai.mode === 'move') {
          const target = opponents.find(c=>c.id===ai.lastOpponentId) ||
            opponents.reduce((a,b)=>Math.abs(a.x-a.z-ch.x+ch.z)<Math.abs(b.x-b.z-ch.x+ch.z)?a:b);
          const goalGap=Math.hypot(ch.targetX-ch.x,ch.targetZ-ch.z);
          const edge=Math.abs(ch.x+ch.z)>11.4||Math.abs(ch.x-ch.z)>(this.isPortrait?7.4:9.3);
          if (ai.recovering && ai.timer>0 && goalGap>.35) continue;
          if (ai.recovering || (edge && !ai.liningUp) || (ai.timer<=0 && !ai.liningUp)) {
            const p=this._pickAiLane(ch,target,ai.recovering||edge);
            ch.targetX=p.x;ch.targetZ=p.z;
            ai.recovering=false;ai.liningUp=true;ai.lastOpponentId=target.id;
            ai.timer=Math.min(1.9,Math.hypot(p.x-ch.x,p.z-ch.z)/aiProf.moveSpeed+.25);
            continue;
          }
          if (ai.liningUp && (goalGap<.32 || ai.timer<=0)) {
            const dist=Math.max(0,(target.x-ch.x)*baseDir.x+(target.z-ch.z)*baseDir.z);
            const idealCharge=Math.max(.30,Math.min(.95,(dist-3.2)/18.0));
            ai.desiredCharge=Math.max(.24,Math.min(.98,idealCharge+(Math.random()-.5)*aiProf.chargeError));
            ch.state='charging';ch.charge=0;ch.targetX=ch.x;ch.targetZ=ch.z;
            ch.facing=Math.atan2(baseDir.x,baseDir.z);
            ai.mode='charging';ai.liningUp=false;
          }
        } else if (ai.mode === 'charging') {
          if (ch.charge >= ai.desiredCharge) {
            this._spawnSnowball(ch, ch.charge, baseDir.x, baseDir.z);
            ch.charge = 0;
            ch.state = 'throwing';
            ch.throwAnimTimer = CONFIG.THROW_ANIM_DURATION;
            ch.facing = Math.atan2(baseDir.x, baseDir.z);

            ai.lastOpponentId = null;
            const nextPt = this._pickAiLane(ch, null, true);
            ch.targetX = nextPt.x;
            ch.targetZ = nextPt.z;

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

    // 승부가 난 뒤 날아가던 눈덩이는 판정 없이 땅까지 떨어뜨린다(공중에 멈춰 보이지 않게).
    _dropSnowballs(dt) {
      if (!this.snowballs.length) return;
      this.ballAccumulator += dt;
      while (this.ballAccumulator >= CONFIG.FIXED_STEP) {
        this.ballAccumulator -= CONFIG.FIXED_STEP;
        this.snowballs = this.snowballs.filter(b => {
          const res = b.alive && stepSnowball(b, CONFIG.FIXED_STEP, this.obstacles, []);
          if (res) this.events.push({ type: 'hit_ground', x: res.x, y: res.y, z: res.z });
          return b.alive && !res;
        });
      }
    }

    _stepAllSnowballs(fixedDt) {
      for (let i = this.snowballs.length - 1; i >= 0; i--) {
        const b = this.snowballs[i];
        if (!b.alive) {
          this.snowballs.splice(i, 1);
          continue;
        }

        let res = stepSnowball(b, fixedDt, this.obstacles, this.characters);
        // Older teams cover the same trajectory in slightly less time. Extra
        // fixed steps preserve the preview, collision sampling and throw range.
        b.extraStep = (b.extraStep || 0) + ((b.tempo || 1)-1);
        if (!res && b.extraStep >= 1 - 1e-9) {
          b.extraStep -= 1;
          res = stepSnowball(b, fixedDt, this.obstacles, this.characters);
        }
        if (b.flurryIn !== null && ((b.flurryIn -= fixedDt) <= 0 || res)) {
          this.events.push({ type: 'snowball_flurry', x: b.x, y: b.y, z: b.z });
          this.snowballs.splice(i, 1);
          continue;
        }
        if (res) {
          b.alive = false;
          if (res.hit === 'obstacle') {
            this._handleObstacleHit(res.obstacle, res, b.team);
          } else if (res.hit === 'character') {
            this._applyHit(res.character, res, b.team, b.vx, b.vz);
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
          if (shooterTeam === 'ally' && !this.practice) {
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

    _applyHit(target, hitPos, shooterTeam, ballVx, ballVz) {
      if (this.practice) {
        // 연습에서는 체력·점수는 그대로 두고, 맞았다는 반응만 보여 준다.
        target.hitRecoil = 1.0;
        this.events.push({ type: 'char_hit', charId: target.id, team: target.team, hpLeft: target.hp, practice: true, x: target.x, y: target.y + 0.9, z: target.z });
        return;
      }
      target.hp = Math.max(0, target.hp - 1);
      target.charge = 0;
      target.fullChargeNotified = false;

      // 피격 반동(hitRecoil): 눈덩이 진행 방향으로 살짝 밀림
      const spd = Math.hypot(ballVx || 0, ballVz || 0);
      const fallbackDir = shooterTeam === 'ally' ? CONFIG.ALLY_THROW_DIR : CONFIG.ENEMY_THROW_DIR;
      const rdx = spd > 0.01 ? ballVx / spd : fallbackDir.x;
      const rdz = spd > 0.01 ? ballVz / spd : fallbackDir.z;
      target.hitRecoil = 1.0;
      target.hitRecoilDirX = rdx;
      target.hitRecoilDirZ = rdz;

      const pushed = clampToTerritory(
        target.team,
        target.x + rdx * 0.42,
        target.z + rdz * 0.42,
        this.obstacles,
        this.isPortrait
      );
      target.x = pushed.x;
      target.z = pushed.z;
      target.y = getGroundY(target.x, target.z);
      target.targetX = pushed.x;
      target.targetZ = pushed.z;

      if (shooterTeam === 'ally' && target.team === 'enemy') {
        this.score += CONFIG.SCORE_HIT;
      }

      if (this.selectedAllyId === target.id) {
        this.selectedAllyId = null;
      }

      if (target.hp <= 0) {
        target.state = 'ko';
        target.koProgress = 0;
        target.koElapsed = 0;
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

      const stageCfg = this.getStageConfig();
      const canAdvance = result === 'victory' && this.round < this.maxRounds;
      const isFinalClear = result === 'victory' && this.round >= this.maxRounds;

      this.events.push({
        type: 'match_end',
        result,
        byTimeOver: Boolean(byTimeOver),
        round: this.round,
        maxRounds: this.maxRounds,
        teamSize: stageCfg.teamSize,
        allyWins: this.allyWins,
        enemyWins: this.enemyWins,
        score: this.score,
        timeLeft: this.timeLeft,
        roundBonus,
        canAdvance,
        isFinalClear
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
