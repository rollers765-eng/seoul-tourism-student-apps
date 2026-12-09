(function (global) {
  'use strict';

  const SQRT1_2 = Math.SQRT1_2;

  const CONFIG = {
    FIXED_STEP: 1 / 60, // 점선 궤적과 실제 눈덩이 물리 공통 고정 스텝
    ARENA_HALF_X: 10.6,
    ARENA_HALF_Z: 10.2,
    BOUNDARY_GAP: 1.05, // 대각선 경계 중립 폭
    MAX_HP: 3,
    MAX_CHARGE_TIME: 0.68, // 빠른 템포의 차징 시간 (초)
    STUN_DURATION: 1.0, // 1·2타 피격 스턴 시간 (초)
    THROW_ANIM_DURATION: 0.18, // 빠른 던지기 모션 (초)
    GRAVITY: 32.0, // 묵직하고 빠른 비행용 중력
    THROW_RELEASE_Y: 1.12,
    SNOWBALL_RADIUS: 0.23,
    CHAR_RADIUS: 0.64,
    CHAR_HIT_RADIUS: 0.78,
    CHAR_HEIGHT: 1.85,
    ALLY_THROW_DIR: { x: -SQRT1_2, z: -SQRT1_2 },
    ENEMY_THROW_DIR: { x: SQRT1_2, z: SQRT1_2 }
  };

  /**
   * 완만한 내리막 경사 (좌상단 후문 쪽이 약간 높고 우하단으로 완만하게 내려옴)
   */
  function getGroundY(x, z) {
    return -(x + z) * 0.032;
  }

  /**
   * 중앙 담장 3개 + 양 팀 대칭 복셀 눈사람 엄폐물 2개
   */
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
        style: 'brick'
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
        style: 'wood'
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
        style: 'brick'
      },
      {
        id: 'snowman-ally',
        type: 'snowman',
        team: 'ally',
        x: 4.3,
        z: 2.7,
        radius: 0.72,
        height: 1.55
      },
      {
        id: 'snowman-enemy',
        type: 'snowman',
        team: 'enemy',
        x: -4.3,
        z: -2.7,
        radius: 0.72,
        height: 1.55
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

  /**
   * 3D 눈덩이와 엄폐물(담장 OBB + 눈사람 원기둥, 실제 높이 y 비교) 충돌 검사
   */
  function checkObstacleCollision(x, y, z, radius, obstacles) {
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      const baseY = getGroundY(obs.x, obs.z);
      const topY = baseY + obs.height;
      // 눈덩이가 엄폐물 꼭대기보다 높으면 깔끔하게 넘어감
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

  /**
   * 캐릭터가 담장·눈사람 내부로 파고들지 않도록 바깥으로 밀어내기
   */
  function resolveCharacterObstacles(pos, radius, obstacles) {
    let x = pos.x;
    let z = pos.z;

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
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

  /**
   * 팀별 대각선 진영 경계 및 경기장 외곽 클램핑
   */
  function clampToTerritory(team, x, z, obstacles) {
    const margin = CONFIG.CHAR_RADIUS + 0.35;
    let cx = Math.max(-CONFIG.ARENA_HALF_X + margin, Math.min(CONFIG.ARENA_HALF_X - margin, x));
    let cz = Math.max(-CONFIG.ARENA_HALF_Z + margin, Math.min(CONFIG.ARENA_HALF_Z - margin, z));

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
    cx = Math.max(-CONFIG.ARENA_HALF_X + margin, Math.min(CONFIG.ARENA_HALF_X - margin, pushed.x));
    cz = Math.max(-CONFIG.ARENA_HALF_Z + margin, Math.min(CONFIG.ARENA_HALF_Z - margin, pushed.z));

    return { x: cx, z: cz };
  }

  /**
   * 차징(0~1)에 따른 초기 투척 속도 계산
   * - GRAVITY 32.0에 맞춰 묵직하고 빠르게 비행
   * - 짧게 누르면 담장에 막히고 길게 누르면 담장 위를 넘음
   */
  function getThrowVelocity(charge, dirX, dirZ) {
    const c = Math.max(0, Math.min(1, charge));
    const vHoriz = 8.8 + c * 13.4; // 8.8 ~ 22.2
    const vY = 3.4 + c * 12.2;     // 3.4 ~ 15.6
    return {
      vx: dirX * vHoriz,
      vy: vY,
      vz: dirZ * vHoriz
    };
  }

  /**
   * 눈덩이 1 스텝(FIXED_STEP) 공통 적분 및 충돌 판정 함수
   * computeTrajectory()와 _updateSnowballs()가 완전히 동일한 순서로 호출함
   */
  function stepSnowball(ball, dt, obstacles, characters) {
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;
    ball.vy -= CONFIG.GRAVITY * dt;
    ball.y += ball.vy * dt;

    // 1) 담장·눈사람 엄폐물 3D 높이 충돌 검사
    const hitObs = checkObstacleCollision(ball.x, ball.y, ball.z, CONFIG.SNOWBALL_RADIUS, obstacles);
    if (hitObs) {
      return { hit: 'obstacle', obstacle: hitObs, x: ball.x, y: ball.y, z: ball.z };
    }

    // 2) 상대 캐릭터 피격 검사 (실제 비행 시에만 characters 전달)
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

    // 3) 지면 착지 검사
    const groundY = getGroundY(ball.x, ball.z);
    if (ball.y <= groundY + 0.08) {
      return { hit: 'ground', x: ball.x, y: groundY + 0.08, z: ball.z };
    }

    // 4) 경기장 크게 벗어남
    if (Math.abs(ball.x) > 24 || Math.abs(ball.z) > 24) {
      return { hit: 'out', x: ball.x, y: ball.y, z: ball.z };
    }

    return null;
  }

  /**
   * 3D 점선 포물선 궤적 및 착지점 계산 (실제 눈덩이와 100% 동일한 FIXED_STEP + stepSnowball 사용)
   */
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
   * 게임 상태 및 규칙 엔진 클래스
   */
  class SnowbattleGame {
    constructor() {
      this.obstacles = createObstacles();
      this.fences = this.obstacles; // 하위 호환 참조
      this.events = [];
      this.nextSnowballId = 1;
      this.ballAccumulator = 0;
      this.reset('ready');
    }

    reset(initialPhase) {
      this.phase = initialPhase || 'playing'; // 'ready' | 'playing' | 'victory' | 'defeat'
      this.elapsedTime = 0;
      this.ballAccumulator = 0;
      this.events = [];
      this.snowballs = [];
      this.selectedAllyId = null;

      // 아군 3명 (우하단 진영) / 적군 3명 (좌상단 진영)
      this.characters = [
        this._makeChar('ally-1', 'ally', 2.2, 6.2, 'brown', 0),
        this._makeChar('ally-2', 'ally', 5.7, 4.1, 'navy', 1),
        this._makeChar('ally-3', 'ally', 7.4, 0.8, 'brown', 2),

        this._makeChar('enemy-1', 'enemy', -7.2, -0.8, 'brown', 0),
        this._makeChar('enemy-2', 'enemy', -5.7, -4.1, 'navy', 1),
        this._makeChar('enemy-3', 'enemy', -1.8, -6.2, 'brown', 2)
      ];
    }

    _makeChar(id, team, x, z, uniform, index) {
      const clamped = clampToTerritory(team, x, z, this.obstacles);
      const facing = team === 'ally'
        ? Math.atan2(CONFIG.ALLY_THROW_DIR.x, CONFIG.ALLY_THROW_DIR.z)
        : Math.atan2(CONFIG.ENEMY_THROW_DIR.x, CONFIG.ENEMY_THROW_DIR.z);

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
        state: 'idle', // 'idle' | 'charging' | 'throwing' | 'stunned' | 'ko'
        charge: 0,
        stunTimer: 0,
        throwAnimTimer: 0,
        koProgress: 0,
        walkPhase: index * 1.7,
        ai: team === 'enemy' ? {
          mode: 'move',
          timer: 0.9 + index * 0.7,
          desiredCharge: 0.5,
          throwDirX: CONFIG.ENEMY_THROW_DIR.x,
          throwDirZ: CONFIG.ENEMY_THROW_DIR.z
        } : null
      };
    }

    startMatch() {
      this.reset('playing');
      this.events.push({ type: 'match_start' });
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

    /**
     * 플레이어 입력: 아군 선택 및 차징 시작
     */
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

    /**
     * 플레이어 입력: 드래그로 아군 이동 목표 갱신
     */
    dragAllyTo(worldX, worldZ) {
      if (this.phase !== 'playing' || !this.selectedAllyId) return;
      const ch = this.getCharacter(this.selectedAllyId);
      if (!ch || ch.state !== 'charging') return;

      const clamped = clampToTerritory('ally', worldX, worldZ, this.obstacles);
      ch.targetX = clamped.x;
      ch.targetZ = clamped.z;
    }

    /**
     * 플레이어 입력: 손을 떼어 왼쪽 위로 눈덩이 투척
     */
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

    /**
     * 플레이어 입력 취소(pointercancel): 발사하지 않고 선택·차징만 초기화
     */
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

    /**
     * 현재 차징 중인 아군의 실시간 3D 포물선 궤적 반환
     */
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
        x: startX,
        y: startY,
        z: startZ
      });
    }

    /**
     * 메인 물리 & AI 업데이트
     */
    update(dt) {
      const stepDt = Math.min(dt, 0.05);

      for (let i = 0; i < this.characters.length; i++) {
        const ch = this.characters[i];
        if (ch.state === 'ko' && ch.koProgress < 1) {
          ch.koProgress = Math.min(1, ch.koProgress + stepDt * 3.1);
        }
      }

      if (this.phase !== 'playing') {
        return;
      }

      this.elapsedTime += stepDt;

      this._updateCharacters(stepDt);
      this._updateEnemyAI(stepDt);
      this._updateSnowballs(stepDt);
      this._checkWinCondition();
    }

    _updateCharacters(dt) {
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
          const speed = ch.team === 'ally' ? 15.0 : 4.7;
          const moveDist = Math.min(dist, speed * dt);
          const nx = ch.x + (dx / dist) * moveDist;
          const nz = ch.z + (dz / dist) * moveDist;
          const clamped = clampToTerritory(ch.team, nx, nz, this.obstacles);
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

      // 같은 팀 캐릭터끼리 겹침 방지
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
            const ca = clampToTerritory(a.team, a.x - ux * push, a.z - uz * push, this.obstacles);
            const cb = clampToTerritory(b.team, b.x + ux * push, b.z + uz * push, this.obstacles);
            a.x = ca.x; a.z = ca.z; a.y = getGroundY(a.x, a.z);
            b.x = cb.x; b.z = cb.z; b.y = getGroundY(b.x, b.z);
          }
        }
      }
    }

    _updateEnemyAI(dt) {
      const aliveAllies = this.characters.filter(c => c.team === 'ally' && c.state !== 'ko');
      if (aliveAllies.length === 0) return;

      for (let i = 0; i < this.characters.length; i++) {
        const enemy = this.characters[i];
        if (enemy.team !== 'enemy') continue;
        if (enemy.state === 'ko' || enemy.state === 'stunned' || enemy.state === 'throwing') continue;

        const ai = enemy.ai;
        ai.timer -= dt;

        // 날아오는 아군 눈덩이 회피
        let threat = null;
        for (let s = 0; s < this.snowballs.length; s++) {
          const b = this.snowballs[s];
          if (!b.alive || b.team !== 'ally') continue;
          const dist = Math.hypot(b.x - enemy.x, b.z - enemy.z);
          if (dist < 3.8 && b.y < enemy.y + 3.2) {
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
            enemy.x + (perpX / len) * 2.4,
            enemy.z + (perpZ / len) * 2.4,
            this.obstacles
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

            const spread = (Math.random() - 0.5) * 0.22;
            const baseAngle = Math.atan2(dz, dx) + spread;
            ai.throwDirX = Math.cos(baseAngle);
            ai.throwDirZ = Math.sin(baseAngle);

            const idealCharge = Math.max(0.30, Math.min(0.95, (dist - 3.2) / 18.0));
            ai.desiredCharge = Math.max(0.24, Math.min(0.98, idealCharge + (Math.random() - 0.5) * 0.14));

            enemy.state = 'charging';
            enemy.charge = 0;
            enemy.targetX = enemy.x;
            enemy.targetZ = enemy.z;
            enemy.facing = Math.atan2(ai.throwDirX, ai.throwDirZ);
            ai.mode = 'charging';
          }
        } else if (ai.mode === 'charging') {
          if (enemy.charge >= ai.desiredCharge) {
            this._spawnSnowball(enemy, enemy.charge, ai.throwDirX, ai.throwDirZ);
            enemy.charge = 0;
            enemy.state = 'throwing';
            enemy.throwAnimTimer = CONFIG.THROW_ANIM_DURATION;
            enemy.facing = Math.atan2(CONFIG.ENEMY_THROW_DIR.x, CONFIG.ENEMY_THROW_DIR.z);

            const randSum = -(2.3 + Math.random() * 9.5);
            const randDiff = (Math.random() - 0.5) * 14.5;
            const gx = (randSum + randDiff) * 0.5;
            const gz = (randSum - randDiff) * 0.5;
            const clamped = clampToTerritory('enemy', gx, gz, this.obstacles);
            enemy.targetX = clamped.x;
            enemy.targetZ = clamped.z;

            ai.mode = 'move';
            ai.timer = 1.25 + Math.random() * 1.35;
          }
        }
      }
    }

    /**
     * 누적기(accumulator) 기반 고정 스텝(FIXED_STEP) 눈덩이 물리 업데이트
     */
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
            this.events.push({
              type: 'hit_obstacle',
              obstacleType: res.obstacle.type,
              obstacleId: res.obstacle.id,
              x: res.x,
              y: res.y,
              z: res.z
            });
          } else if (res.hit === 'character') {
            this._applyHit(res.character, res);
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

    _applyHit(target, hitPos) {
      target.hp = Math.max(0, target.hp - 1);
      target.charge = 0;

      if (this.selectedAllyId === target.id) {
        this.selectedAllyId = null;
      }

      if (target.hp <= 0) {
        target.state = 'ko';
        target.koProgress = 0;
        target.stunTimer = 0;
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
          target.ai.timer = 0.65 + Math.random() * 0.75;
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

    _checkWinCondition() {
      const aliveAllies = this.getAliveCount('ally');
      const aliveEnemies = this.getAliveCount('enemy');

      if (aliveEnemies === 0) {
        this.phase = 'victory';
        this.selectedAllyId = null;
        this.events.push({ type: 'match_end', result: 'victory' });
      } else if (aliveAllies === 0) {
        this.phase = 'defeat';
        this.selectedAllyId = null;
        this.events.push({ type: 'match_end', result: 'defeat' });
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
