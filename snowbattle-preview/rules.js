(function (global) {
  'use strict';

  const SQRT1_2 = Math.SQRT1_2;

  const CONFIG = {
    ARENA_HALF_X: 10.6,
    ARENA_HALF_Z: 10.2,
    BOUNDARY_GAP: 1.05, // 대각선 경계 중립 폭 (x + z >= 1.05 아군, x + z <= -1.05 적군)
    MAX_HP: 3,
    MAX_CHARGE_TIME: 1.1, // 최대 차징 시간 (초)
    STUN_DURATION: 1.0, // 1·2타 피격 스턴 시간 (초)
    THROW_ANIM_DURATION: 0.28,
    GRAVITY: 20.0,
    THROW_RELEASE_Y: 1.12, // 손에서 눈덩이가 떠나는 높이
    SNOWBALL_RADIUS: 0.23,
    CHAR_RADIUS: 0.64,
    CHAR_HIT_RADIUS: 0.78, // 판정이 답답하지 않도록 넉넉한 피격 반경
    CHAR_HEIGHT: 1.85,
    ALLY_THROW_DIR: { x: -SQRT1_2, z: -SQRT1_2 }, // 왼쪽 위 대각선
    ENEMY_THROW_DIR: { x: SQRT1_2, z: SQRT1_2 }
  };

  /**
   * 완만한 내리막 경사 (좌상단 후문 쪽이 약간 높고 우하단으로 완만하게 내려옴)
   */
  function getGroundY(x, z) {
    return -(x + z) * 0.032;
  }

  /**
   * 눈이 쌓인 붉은 벽돌 / 목재 담장 3개 (대각선 경계 부근 배치)
   * 실제 3D 박스 높이(height)와 눈덩이 높이(y)를 그대로 비교해 충돌 판정
   */
  function createFences() {
    const diagAngle = Math.PI / 4; // x + z = 0 경계선에 평행
    return [
      {
        id: 'fence-left',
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
        x: 3.7,
        z: -3.4,
        width: 3.3,
        depth: 0.76,
        height: 1.64,
        ry: diagAngle,
        style: 'brick'
      }
    ];
  }

  /**
   * 월드 좌표(px, pz)를 담장 로컬 좌표계로 변환 (Three.js Y축 회전과 일치)
   */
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
   * 3D 눈덩이와 담장(OBB + 실제 높이 y) 충돌 검사
   */
  function checkFenceCollision(x, y, z, radius, fences) {
    for (let i = 0; i < fences.length; i++) {
      const f = fences[i];
      const baseY = getGroundY(f.x, f.z);
      const topY = baseY + f.height;
      // 눈덩이가 담장 꼭대기보다 높으면 담장 위를 깔끔하게 넘어감
      if (y - radius > topY) continue;

      const local = worldToFenceLocal(x, z, f);
      const halfW = f.width * 0.5 + radius;
      const halfD = f.depth * 0.5 + radius;
      if (Math.abs(local.lx) <= halfW && Math.abs(local.lz) <= halfD) {
        return f;
      }
    }
    return null;
  }

  /**
   * 캐릭터가 담장 내부로 파고들지 않도록 OBB 바깥으로 밀어내기
   */
  function resolveCharacterFences(pos, radius, fences) {
    let x = pos.x;
    let z = pos.z;
    for (let i = 0; i < fences.length; i++) {
      const f = fences[i];
      const local = worldToFenceLocal(x, z, f);
      const halfW = f.width * 0.5 + radius;
      const halfD = f.depth * 0.5 + radius;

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
        const world = fenceLocalToWorld(newLx, newLz, f);
        x = world.x;
        z = world.z;
      }
    }
    return { x, z };
  }

  /**
   * 팀별 대각선 진영 경계 및 경기장 외곽 클램핑
   */
  function clampToTerritory(team, x, z, fences) {
    const margin = CONFIG.CHAR_RADIUS + 0.35;
    let cx = Math.max(-CONFIG.ARENA_HALF_X + margin, Math.min(CONFIG.ARENA_HALF_X - margin, x));
    let cz = Math.max(-CONFIG.ARENA_HALF_Z + margin, Math.min(CONFIG.ARENA_HALF_Z - margin, z));

    // 대각선 경계 (x + z)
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

    // 담장 충돌 해소
    const pushed = resolveCharacterFences({ x: cx, z: cz }, CONFIG.CHAR_RADIUS, fences);
    cx = Math.max(-CONFIG.ARENA_HALF_X + margin, Math.min(CONFIG.ARENA_HALF_X - margin, pushed.x));
    cz = Math.max(-CONFIG.ARENA_HALF_Z + margin, Math.min(CONFIG.ARENA_HALF_Z - margin, pushed.z));

    return { x: cx, z: cz };
  }

  /**
   * 차징(0~1)에 따른 초기 투척 속도 계산
   * - charge=0: 낮고 짧은 포물선 (담장 앞에서는 담장에 막힘)
   * - charge=1: 높고 긴 포물선 (담장 위를 넘어가 상대 후방까지 도달)
   */
  function getThrowVelocity(charge, dirX, dirZ) {
    const c = Math.max(0, Math.min(1, charge));
    const vHoriz = 6.8 + c * 10.6; // 6.8 ~ 17.4
    const vY = 2.6 + c * 9.8;      // 2.6 ~ 12.4
    return {
      vx: dirX * vHoriz,
      vy: vY,
      vz: dirZ * vHoriz
    };
  }

  /**
   * 3D 점선 포물선 궤적 및 착지점 계산 (실제 눈덩이 물리와 100% 동일)
   */
  function computeTrajectory(startX, startZ, charge, dirX, dirZ, fences) {
    const vel = getThrowVelocity(charge, dirX, dirZ);
    const points = [];
    let x = startX + dirX * 0.45;
    let z = startZ + dirZ * 0.45;
    let y = getGroundY(startX, startZ) + CONFIG.THROW_RELEASE_Y;
    let vy = vel.vy;

    const dt = 0.024;
    const maxSteps = 90;
    let hitFence = false;
    let landing = { x, y: getGroundY(x, z), z };

    points.push({ x, y, z });

    for (let i = 0; i < maxSteps; i++) {
      x += vel.vx * dt;
      z += vel.vz * dt;
      vy -= CONFIG.GRAVITY * dt;
      y += vy * dt;

      if (checkFenceCollision(x, y, z, CONFIG.SNOWBALL_RADIUS, fences)) {
        hitFence = true;
        landing = { x, y, z };
        points.push({ x, y, z });
        break;
      }

      const groundY = getGroundY(x, z);
      if (y <= groundY + 0.05) {
        landing = { x, y: groundY, z };
        points.push({ x, y: groundY + 0.05, z });
        break;
      }

      points.push({ x, y, z });
    }

    return { points, landing, hitFence };
  }

  /**
   * 게임 상태 및 규칙 엔진 클래스
   */
  class SnowbattleGame {
    constructor() {
      this.fences = createFences();
      this.events = [];
      this.nextSnowballId = 1;
      this.reset('ready');
    }

    reset(initialPhase) {
      this.phase = initialPhase || 'playing'; // 'ready' | 'playing' | 'victory' | 'defeat'
      this.elapsedTime = 0;
      this.events = [];
      this.snowballs = [];
      this.selectedAllyId = null;

      // 아군 3명 (우하단 진영, 빨강 목도리)
      // 적군 3명 (좌상단 진영, 파랑 목도리)
      this.characters = [
        this._makeChar('ally-1', 'ally', 2.2, 6.2, 'brown', 0),
        this._makeChar('ally-2', 'ally', 5.2, 3.6, 'navy', 1),
        this._makeChar('ally-3', 'ally', 7.4, 0.8, 'brown', 2),

        this._makeChar('enemy-1', 'enemy', -7.2, -0.8, 'brown', 0),
        this._makeChar('enemy-2', 'enemy', -4.8, -3.8, 'navy', 1),
        this._makeChar('enemy-3', 'enemy', -1.8, -6.2, 'brown', 2)
      ];
    }

    _makeChar(id, team, x, z, uniform, index) {
      const clamped = clampToTerritory(team, x, z, this.fences);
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
        // 적 AI 전용 상태
        ai: team === 'enemy' ? {
          mode: 'move',
          timer: 0.9 + index * 0.75,
          goalX: clamped.x,
          goalZ: clamped.z,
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

      const clamped = clampToTerritory('ally', worldX, worldZ, this.fences);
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
        this.fences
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

      // KO 쓰러짐 애니메이션은 승패 확정 후에도 자연스럽게 마무리
      for (let i = 0; i < this.characters.length; i++) {
        const ch = this.characters[i];
        if (ch.state === 'ko' && ch.koProgress < 1) {
          ch.koProgress = Math.min(1, ch.koProgress + stepDt * 2.9);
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

        // 스턴 상태 처리 (1.0초간 이동/투척 불가)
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

        // 던지기 후속 모션
        if (ch.state === 'throwing') {
          ch.throwAnimTimer -= dt;
          if (ch.throwAnimTimer <= 0) {
            ch.throwAnimTimer = 0;
            ch.state = 'idle';
          }
        }

        // 차징 누적 (0 ~ 1.1초)
        if (ch.state === 'charging') {
          ch.charge = Math.min(1, ch.charge + dt / CONFIG.MAX_CHARGE_TIME);
        }

        // 목표 위치로 부드럽게 이동
        const dx = ch.targetX - ch.x;
        const dz = ch.targetZ - ch.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.02) {
          const speed = ch.team === 'ally' ? 14.5 : 4.6;
          const moveDist = Math.min(dist, speed * dt);
          const nx = ch.x + (dx / dist) * moveDist;
          const nz = ch.z + (dz / dist) * moveDist;
          const clamped = clampToTerritory(ch.team, nx, nz, this.fences);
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

      // 같은 팀 캐릭터끼리 과하게 겹치지 않도록 가볍게 밀어냄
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
            const ca = clampToTerritory(a.team, a.x - ux * push, a.z - uz * push, this.fences);
            const cb = clampToTerritory(b.team, b.x + ux * push, b.z + uz * push, this.fences);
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

        // 날아오는 아군 눈덩이가 가까우면 회피 시도
        let threat = null;
        for (let s = 0; s < this.snowballs.length; s++) {
          const b = this.snowballs[s];
          if (!b.alive || b.team !== 'ally') continue;
          const dist = Math.hypot(b.x - enemy.x, b.z - enemy.z);
          if (dist < 3.6 && b.y < enemy.y + 3.2) {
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
            this.fences
          );
          enemy.targetX = dodge.x;
          enemy.targetZ = dodge.z;
        }

        if (ai.mode === 'move') {
          if (ai.timer <= 0) {
            // 목표 아군 선택 후 조준 및 차징 시작
            const target = aliveAllies[Math.floor(Math.random() * aliveAllies.length)];
            const dx = target.x - enemy.x;
            const dz = target.z - enemy.z;
            const dist = Math.hypot(dx, dz) || 1;

            // 약간의 오차를 둔 대각선 방향 조준
            const spread = (Math.random() - 0.5) * 0.22;
            const baseAngle = Math.atan2(dz, dx) + spread;
            ai.throwDirX = Math.cos(baseAngle);
            ai.throwDirZ = Math.sin(baseAngle);

            // 거리에 맞는 적절한 차징량 계산 (담장을 넘길 수 있도록 최소 0.36 이상 확보)
            const idealCharge = Math.max(0.32, Math.min(0.95, (dist - 3.6) / 17.5));
            ai.desiredCharge = Math.max(0.25, Math.min(0.98, idealCharge + (Math.random() - 0.5) * 0.14));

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

            // 다음 이동 위치 지정 (적 진영 내부)
            const randSum = -(2.3 + Math.random() * 9.5); // x + z
            const randDiff = (Math.random() - 0.5) * 14.5; // x - z
            const gx = (randSum + randDiff) * 0.5;
            const gz = (randSum - randDiff) * 0.5;
            const clamped = clampToTerritory('enemy', gx, gz, this.fences);
            enemy.targetX = clamped.x;
            enemy.targetZ = clamped.z;

            ai.mode = 'move';
            ai.timer = 1.35 + Math.random() * 1.45;
          }
        }
      }
    }

    _updateSnowballs(dt) {
      // 빠른 눈덩이 터널링 방지를 위해 2회 서브스텝
      const subSteps = 2;
      const subDt = dt / subSteps;

      for (let i = this.snowballs.length - 1; i >= 0; i--) {
        const b = this.snowballs[i];
        if (!b.alive) {
          this.snowballs.splice(i, 1);
          continue;
        }

        for (let s = 0; s < subSteps; s++) {
          b.x += b.vx * subDt;
          b.z += b.vz * subDt;
          b.vy -= CONFIG.GRAVITY * subDt;
          b.y += b.vy * subDt;

          // 1) 담장 3D 박스 높이 충돌 검사
          const hitFence = checkFenceCollision(b.x, b.y, b.z, CONFIG.SNOWBALL_RADIUS, this.fences);
          if (hitFence) {
            b.alive = false;
            this.events.push({
              type: 'hit_fence',
              x: b.x,
              y: b.y,
              z: b.z,
              fenceId: hitFence.id
            });
            break;
          }

          // 2) 상대 캐릭터 피격 검사
          let hitChar = null;
          for (let c = 0; c < this.characters.length; c++) {
            const ch = this.characters[c];
            if (ch.team === b.team || ch.state === 'ko') continue;

            const distXZ = Math.hypot(b.x - ch.x, b.z - ch.z);
            const charBottom = ch.y;
            const charTop = ch.y + CONFIG.CHAR_HEIGHT;
            if (distXZ <= CONFIG.CHAR_HIT_RADIUS + CONFIG.SNOWBALL_RADIUS &&
                b.y >= charBottom - 0.1 && b.y <= charTop + 0.25) {
              hitChar = ch;
              break;
            }
          }

          if (hitChar) {
            b.alive = false;
            this._applyHit(hitChar, b);
            break;
          }

          // 3) 지면 착지 검사
          const groundY = getGroundY(b.x, b.z);
          if (b.y <= groundY + 0.08) {
            b.alive = false;
            this.events.push({
              type: 'hit_ground',
              x: b.x,
              y: groundY + 0.08,
              z: b.z
            });
            break;
          }

          // 4) 경기장 크게 벗어남
          if (Math.abs(b.x) > 24 || Math.abs(b.z) > 24) {
            b.alive = false;
            break;
          }
        }

        if (!b.alive) {
          this.snowballs.splice(i, 1);
        }
      }
    }

    _applyHit(target, ball) {
      target.hp = Math.max(0, target.hp - 1);
      target.charge = 0;

      // 드래그 중이던 아군이 피격되면 즉시 드래그 해제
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
          target.ai.timer = 0.7 + Math.random() * 0.8;
        }
        this.events.push({
          type: 'char_hit',
          charId: target.id,
          team: target.team,
          hpLeft: target.hp,
          x: ball.x,
          y: ball.y,
          z: ball.z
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
    computeTrajectory,
    SnowbattleGame
  };
})(window);
