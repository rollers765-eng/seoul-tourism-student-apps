# 난기류 서비스 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 쟁반을 기울여 흔들리는 기내, 카페, 연회장에서 음료를 나르는 75초 3D 게임을 서광 오락실 15번으로 만든다.

**Architecture:** 화면 없이 도는 규칙(`rules.js`)이 60Hz 고정 간격으로 상태와 사건을 만들고, 3D 화면, 소리, 순위는 그 결과만 읽는다. 세 무대는 같은 규칙에 다른 값(`venues.js`)을 넣어 만든다. 순위는 기존 게임과 같은 Supabase 함수 호출 방식이다.

**Tech Stack:** 빌드 없는 HTML/CSS/JavaScript, Three.js(`skyrun/vendor/three.min.js` 복사), Node 24 `node:test`, Supabase Postgres.

**Spec:** `docs/superpowers/specs/2026-12-25-turbulence-service-design.md`

## Global Constraints

- 한 판 75초. 구간은 0~20, 20~50, 50~75초이고 새 쟁반은 2, 3, 4잔이다.
- 쟁반 최대 18도, 손을 떼면 0.4초에 수평 복귀. 흔들림 예고 1.5초.
- 손님 사이 2초, 대기 최대 4초(급한 손님 2.5초), 음료가 1초 거의 멈추면 전달.
- 점수 `(100 + 남은 양 0~50) x 연속 배율(1부터 0.25씩, 최대 3) x 구간 배율(마지막 2)`. 한 판 최대 25건, 22,500점.
- 카메라 기울임 최대 3도, 흔들림 줄이기에서는 0도.
- 첫 화면까지 2MB 이하, 무대 음악은 선택 뒤 로드, 학생 휴대폰에서 초당 30장 이상.
- 외부 주소에서 코드, 글꼴, 그림, 소리를 불러오지 않는다. 실제 항공사, 상표, 실제 인물을 쓰지 않는다.
- 유료 뽑기, 심야 한정 보상, 접속 강요를 넣지 않는다.
- 저장 키는 `turbulence.v1.`로 시작한다. 모든 JS는 브라우저 전역과 `module.exports`를 함께 지원한다.
- push, 서버 SQL 적용, 학생 공개는 각각 선생님 승인을 받은 뒤에만 한다.

## Review Focus

1. 드래그 중 두 번째 손가락이 닿거나 터치가 취소됨 → 쟁반이 튀거나 기울어진 채 굳지 않는다. (Task 3)
2. 전달 직전에 화면을 벗어남 → 멈췄다가 3초 뒤 같은 상태로 이어진다. (Task 4)
3. 와이파이가 느려 시작 확인이 늦게 옴 → 정상적으로 끝낸 판이 부정 기록으로 거절되지 않는다. (Task 9)
4. 일요일 밤에 시작해 월요일에 등록하거나 주중에 학과를 바꿈 → 제출 시각의 주에 들어가고 그 주 학과는 유지된다. (Task 8)
5. 브라우저가 저장을 막음 → 오류 없이 끝까지 할 수 있다. (Task 7)

## 파일 구성

| 파일 | 맡는 일 |
|---|---|
| `turbulence/index.html`, `style.css` | 화면 뼈대와 모양 |
| `turbulence/js/venues.js` | 세 무대의 흔들림, 메뉴, 손님 자료 |
| `turbulence/js/rules.js` | 쟁반, 음료, 걷기, 점수. DOM과 Three.js를 쓰지 않음 |
| `turbulence/js/input.js` | 터치, 마우스, 키보드를 -1~1 값으로 변환 |
| `turbulence/js/clock.js` | 고정 간격, 일시정지, 재개 카운트다운 |
| `turbulence/js/scene.js`, `props.js` | 3D 장면과 카메라 / 음료, 손님, 소품 모형 |
| `turbulence/js/replay.js` | 쏟은 순간 기록과 재생 |
| `turbulence/js/progress.js` | 도감, 등급, 기기 최고 기록 |
| `turbulence/js/audio.js` | 음악과 효과음 |
| `turbulence/js/rank.js` | 별명, 학과, 시작 확인, 전송과 재시도 |
| `turbulence/js/game.js` | 화면 전환과 위 부분의 연결 |
| `tests/turbulence-*.test.cjs` | 자동 시험 |

각 Task 끝에는 `node --test tests/turbulence-*.test.cjs`가 모두 통과해야 하며, 해당 파일만 `git add --`로 골라 커밋한다.

---

### Task 1: 쟁반과 음료의 움직임

**Files:** Create `turbulence/js/venues.js`, `turbulence/js/rules.js` · Test `tests/turbulence-physics.test.cjs`

**Interfaces (Produces):**
- `Venues.cabin` : `{id, name, dept, noise, items, guests, special}`. 이 Task에서는 기내만 만든다.
- `items[kind]` : `{name, slip, weight, topple, slosh}` 모두 0~1
- `Rules.DT = 1/60`, `Rules.MAX_TILT = 18`
- `Rules.createTray(kinds: string[], venue) -> Tray`, `Tray = {tx, tz, items: Item[]}`. `tx`, `tz`는 도 단위
- `Item = {id, kind, x, z, vx, vz, slosh, fill, state}`, `state`는 `'on' | 'fallen'`
- `Rules.stepTray(tray, input: {x, z, active}, force: {x, z, jolt}, venue) -> Event[]`
- Event: `{type:'spill', id, kind}`, `{type:'overflow', id, amount}`

- [ ] **Step 1:** `git sparse-checkout set turbulence arcade docs tests supabase assets skyrun claw3d bungeoppang`로 필요한 폴더를 받는다. `git fetch` 뒤 `origin/main`이 앞서 있으면 이 브랜치에 병합한다.
- [ ] **Step 2: 실패하는 시험 작성.** `run(sec, input, force)`는 `stepTray`를 `sec*60`번 부르는 시험용 함수다.

```js
test('평평하고 흔들림이 없으면 5초 뒤에도 제자리', () => {
  const t = tray(['water','coffee']); const before = t.items.map(i => [i.x, i.z]);
  run(t, 5, {x:0,z:0,active:false}, still);
  t.items.forEach((i, n) => assert.ok(Math.hypot(i.x-before[n][0], i.z-before[n][1]) < 0.02));
});
test('끝까지 기울이면 3초 안에 쏟고 spill은 잔마다 한 번', () => {
  const t = tray(['water']); const ev = run(t, 3, {x:1,z:0,active:true}, still);
  assert.equal(ev.filter(e => e.type === 'spill').length, 1);
  assert.equal(t.items[0].state, 'fallen');
});
test('흔들림의 반대로 기울이면 버틴다', () => {
  const force = {x:1.6,z:0,jolt:0};
  assert.equal(spills(run(tray(['juice']), 2, {x:0,z:0,active:true}, force)), 1);
  assert.equal(spills(run(tray(['juice']), 2, {x:-1.6/3,z:0,active:true}, force)), 0);
});
test('기울기는 18도를 넘지 않고 손을 떼면 0.4초에 0.5도 아래', () => {
  const t = tray([]); run(t, 1, {x:9,z:0,active:true}, still); assert.ok(t.tx <= 18 && t.tx > 17);
  run(t, 0.4, {x:0,z:0,active:false}, still); assert.ok(Math.abs(t.tx) < 0.5);
});
test('같은 입력은 언제나 같은 결과', () => assert.deepEqual(scripted(), scripted()));
test('음료끼리 겹치지 않는다', () => { /* 4잔을 한쪽으로 1초 민 뒤 모든 쌍의 중심 거리 >= 0.26 */ });
```

- [ ] **Step 3:** `node --test tests/turbulence-physics.test.cjs` → 모듈이 없어 FAIL.
- [ ] **Step 4: 구현.** 쟁반은 가로 -1~1, 세로 -0.65~0.65 단위. 음료 반지름 0.14. 가속도 = `3.0 x sin(기울기)/sin(18도) + force`. 정지 한계 = `0.25 + 0.35 x (1 - slip)`, 속도 감쇠 1.2/초. 넘어짐 한계 = `3.6 - 1.4 x topple`을 0.15초 넘게 초과할 때. 출렁임은 감쇠 진동으로 두고 0.7을 넘은 만큼 `fill`을 줄인다. 중심이 쟁반 밖이면 `fallen`. `weight`가 클수록 충돌할 때 덜 밀리고 기울기 반응이 느리다. `jolt`가 있으면 그 순간 정지 한계를 0으로, 미끄러짐을 `1 + 기울기/9`배로 한다. 처음 자리는 서로 0.4 이상 떨어뜨린다.
- [ ] **Step 5:** 같은 명령 → 모두 PASS. 커밋 `feat(turbulence): 쟁반과 음료 움직임`.

### Task 2: 한 판의 진행과 점수

**Files:** Modify `rules.js`, `venues.js` · Test `tests/turbulence-round.test.cjs`

**Interfaces:**
- Consumes: Task 1의 `createTray`, `stepTray`
- Produces: `Rules.createRound({venue, seed: number, practice?: boolean}) -> Round`, `Rules.step(round, input) -> Event[]`, `Rules.points(fill, streak, phase) -> number`
- `Round = {t, phase: 0|1|2, score, streak, bestStreak, delivered, spilled, tray, walker, cue, force, met: string[], done}`
- `walker = {mode: 'walk'|'serve', left, settled, guest: {id, kind, urgent}}`
- `cue = null | {dir: 'left'|'right'|'front'|'back'|'jolt', left}`
- 추가 Event: `cue`, `deliver {guest, kind, points}`, `pass {guest}`, `refill`, `phase`, `end`

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('점수 계산', () => {
  assert.equal(Rules.points(1, 0, 0), 150);
  assert.equal(Rules.points(0, 0, 0), 100);
  assert.equal(Rules.points(1, 4, 0), 300);
  assert.equal(Rules.points(1, 99, 2), 900);
});
test('75초에 한 번만 끝나고 그 뒤에는 변하지 않는다', ...);   // end 1회, t === 75, 이후 step은 []
test('구간은 20초와 50초에 바뀌고 새 쟁반은 2, 3, 4잔', ...);
test('구간이 바뀌어도 들고 있던 쟁반은 그대로', ...);
test('주문은 항상 쟁반에 남은 메뉴', ...);                   // 시드 1~200, 매 serve 시작에서 검사
test('주문한 음료를 쏟으면 남은 메뉴로 주문이 바뀌고, 비면 1초 안에 채운다', ...);
test('주문한 음료 속도가 0.04 미만으로 1초 이어지면 전달', ...);
test('흔들리는 동안에도 반대로 기울이면 전달된다', ...);
test('4초, 급한 손님은 2.5초를 넘기면 pass와 연속 0', ...);
test('쏟으면 연속 0, 넘치면 연속 유지', ...);
test('모든 흔들림은 1.5초 전에 cue가 먼저 나온다', ...);      // 시드 1~200
test('어떤 판도 25건과 22500점을 넘지 않는다', ...);          // 움직임을 멈춘 이상적 입력, 시드 1~200
test('연습은 10초, 점수와 도감에 남지 않는다', ...);
```

이 문서의 시험에서 `...`은 제목의 조건을 그대로 `assert`로 확인하는 짧은 본문이다. 수치는 제목에 있는 값을 쓴다.

- [ ] **Step 2:** `node --test tests/turbulence-round.test.cjs` → FAIL.
- [ ] **Step 3: 구현.** 난수는 `seed`로 만든 mulberry32만 쓴다. 흔들림 세기는 구간별 0.8, 1.6, 2.4이고 간격은 6초, 4.5초, 3초다. 급한 손님은 1구간 0%, 이후 25%. 드문 손님은 각 5%. 특별 상황은 35~45초 사이에 한 번. 점수는 정수로 반올림한 뒤 더한다. 배율은 전달 전 연속 수로 계산한다.
- [ ] **Step 4:** 전체 시험 PASS. 커밋 `feat(turbulence): 75초 진행과 점수`.

### Task 3: 조작

**Files:** Create `turbulence/js/input.js` · Test `tests/turbulence-input.test.cjs`

**Interfaces (Produces):** `Input.create(el, {reach = 110}) -> {read(): {x, z, active}, reset(), destroy()}`. 끌기 거리 110px이 최대 기울기다.

- [ ] **Step 1: 실패하는 시험 작성** (가짜 `el`에 pointer 사건을 보냄)

```js
test('누른 자리가 기준점', ...);               // (300,500)에서 누르기만 하면 x=0, 355로 밀면 x=0.5
test('대각선으로 밀어도 길이는 1 이하', ...);
test('두 번째 손가락은 무시한다', ...);         // 첫 손가락 값이 그대로
test('pointercancel, lostpointercapture, blur에서 active=false, x=z=0', ...);
test('방향키 두 개는 대각선, 떼면 0', ...);
```

- [ ] **Step 2:** 실행 → FAIL. **Step 3:** Pointer Events와 `setPointerCapture`로 구현. **Step 4:** PASS, 커밋 `feat(turbulence): 드래그와 키보드 조작`.

### Task 4: 기내 손맛 시험판

**Files:** Create `turbulence/index.html`, `style.css`, `js/clock.js`, `js/scene.js`, `js/props.js`, `js/game.js`, `turbulence/vendor/three.min.js`, `three.LICENSE.txt` · Test `tests/turbulence-clock.test.cjs`

**Interfaces:**
- Consumes: Task 1~3 전부
- Produces: `Clock.create({step, render, countdown = 3}) -> {start(), pause(), resume(), tick(ms), state}`, `state`는 `'idle'|'countdown'|'running'|'paused'|'done'`
- `Scene.create(canvas, venue, {calm: boolean}) -> {draw(round, alpha), resize(), dispose(), supported}`
- `Props.item(kind)`, `Props.guest(id)`, `Props.room(venueId)` → `THREE.Object3D`

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('초당 30, 60, 120장에서 75초 뒤 step 횟수가 4500±1로 같다', ...);
test('한 번에 2초가 밀려도 0.25초만 따라간다', ...);
test('숨겨지면 paused, 보이면 3초 카운트 뒤 이어지고 그동안 step은 0회', ...);
```

- [ ] **Step 2:** FAIL 확인 후 `clock.js` 구현, PASS.
- [ ] **Step 3:** 기내 장면을 만든다. 통로, 좌석, 창문, 쟁반(화면 폭 70%), 세 메뉴, 임시 손님 2종, 예고 화살표와 글, 시간과 점수, 다시 하기 버튼. 카메라 기울임은 최대 3도, `prefers-reduced-motion`이면 0도. 화면 비율 상한 `devicePixelRatio` 2. 음료의 출렁임은 액체 윗면의 기울기로 보인다.
- [ ] **Step 4:** WebGL이 없으면 "이 기기에서는 3D 화면을 열 수 없어요"와 오락실 링크를 보인다.
- [ ] **Step 5:** 내장 브라우저에서 375x812, 768x1024, 1024x768로 한 판씩 하고 콘솔 오류 0건과 화면 잘림 없음을 확인한다. 로컬 서버 설정 파일은 커밋하지 않는다.
- [ ] **Step 6:** 커밋 `feat(turbulence): 기내 손맛 시험판`.
- [ ] **Step 7: 멈춤. 선생님 확인.** 직접 해 보시게 하고 기울기 속도, 미끄러짐, 난이도 의견을 받는다. 휴대폰 확인을 원하시면 `turbulence-preview/` 공개 승인을 따로 받는다. 손맛 승인 전에는 Task 5로 가지 않는다. 바뀐 수치는 시험에도 반영한다.

### Task 5: 카페와 연회장

**Files:** Modify `venues.js`, `props.js`, `scene.js` · Test `tests/turbulence-venues.test.cjs`

**Interfaces (Produces):** `Venues.cafe`, `Venues.banquet`, `Venues.list = [cabin, cafe, banquet]`

| 무대 | 흔들림 | 메뉴 | 특별 상황 |
|---|---|---|---|
| cabin | 지속 1.6~2.4초, 좌우와 앞뒤 | water, coffee, juice | 기장 안내 뒤 급강하 |
| cafe | 지속 0.5~0.8초, 좌우 반전이 연달아 | latte, boba, bingsu | 급한 손님 셋이 연달아. 걷는 2초는 유지 |
| banquet | 0.25초 덜컹임, 예고 `jolt` | soup, steak, dessert | 4초간 어두워지고 쟁반만 밝음 |

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('무대마다 메뉴 3종, 손님 8명, 드문 손님 2명, 전체 손님 id 24개가 서로 다름', ...);
test('무대와 학과 연결', ...);        // cabin 관광서비스과, cafe 카페경영과, banquet 외식조리과
test('흔들림 지속 시간이 표의 범위 안', ...);
test('세 무대 모두 25건, 22500점 이하', ...);
test('자동 연습 상대의 평균 점수 차이가 20% 안', ...);
// 연습 상대: 0.2초 늦게 보고 음료를 가운데로 되돌리는 입력. 무대마다 시드 1~100
// (최고 평균 - 최저 평균) / 최고 평균 <= 0.20
```

- [ ] **Step 2:** FAIL 확인. **Step 3:** 값, 모형, 배경, 손님 24명의 생김새와 한 줄 대사를 구현한다. "교장 선생님"은 가상의 동물 캐릭터로 만든다.
- [ ] **Step 4:** 시험 PASS, 세 무대를 브라우저에서 한 판씩 확인. 커밋 `feat(turbulence): 카페와 연회장`.

### Task 6: 제목, 연습, 결과, 다시 보기

**Files:** Create `turbulence/js/replay.js` · Modify `index.html`, `style.css`, `game.js`, `scene.js` · Test `tests/turbulence-replay.test.cjs`

**Interfaces (Produces):** `Replay.create() -> {push(round, events), best(): Frame[]}`. 쏟은 수가 가장 많은 1초 구간의 앞뒤 2초를 초당 30장으로 돌려주고, 쏟지 않았으면 `[]`다.

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('가장 많이 쏟은 순간의 앞뒤 2초', ...);       // t=10에 1잔, t=40에 3잔 → 38~42초
test('시작과 끝에서 쏟아도 범위를 벗어나지 않는다', ...);
test('쏟지 않으면 빈 배열', ...);
```

- [ ] **Step 2:** FAIL → 구현 → PASS.
- [ ] **Step 3:** 화면 흐름을 잇는다: 제목 → 무대와 학과 → 첫 판만 10초 연습 → 75초 → 다시 보기(0.4배속, 건너뛰기) → 결과(점수, 전달, 최고 연속, 쏟은 수, 새 손님) → 다시 하기 한 번으로 재시작. 쏟지 않으면 "완벽한 서비스" 연출. 무대 이름 아래에 각각 "난기류", "손님 난기류", "만찬 난기류".
- [ ] **Step 4:** 키보드만으로 모든 버튼을 쓸 수 있고 버튼 높이가 44px 이상인지 브라우저에서 확인. 커밋 `feat(turbulence): 화면 흐름과 다시 보기`.

### Task 7: 도감, 등급, 소리

**Files:** Create `turbulence/js/progress.js`, `js/audio.js`, `turbulence/audio/`, `turbulence/audio/CREDITS.md` · Modify `game.js`, `index.html` · Test `tests/turbulence-progress.test.cjs`

**Interfaces (Produces):**
- `Progress.create(storage) -> {finish(venueId, round) -> {newGuests, rankUp, isBest}, grade(), book(), best(venueId), settings}`
- `Audio.create() -> {unlock(), venue(id), play(name), setMusic(on), setSfx(on)}`

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('등급 경계 0, 30, 120, 300', ...);   // 29 실습생, 30 정식 직원, 120 매니저, 300 전설의 매니저
test('전달한 손님만 도감에 한 번 등록', ...);
test('storage가 예외를 던지거나 값이 깨져도 게임과 결과가 정상', ...);
```

- [ ] **Step 2:** FAIL → 구현 → PASS.
- [ ] **Step 3:** 효과음은 Web Audio로 만든다. 음악은 저장소에 이미 있고 이용 허락이 적힌 곡만 무대별로 고르며 출처를 `CREDITS.md`에 쓴다. 맞는 곡이 없으면 Web Audio로 짧은 반복 음악을 만든다. 첫 터치 전에는 소리를 내지 않고, 음악 파일은 무대를 고른 뒤 받는다.
- [ ] **Step 4:** 소리 끔, 새로고침 후 설정 유지 확인. 커밋 `feat(turbulence): 도감, 등급, 소리`.

### Task 8: 순위 서버

**Files:** Create `supabase/migrations/20261226090000_turbulence_rank.sql` · Test `tests/turbulence-rank.sql`, `tests/turbulence-rank-sql.test.cjs`

**Interfaces (Produces, 모두 `jsonb` 반환):**
- `turbulence_start(p_owner text, p_venue text)` → `{ok, ticket}`
- `turbulence_submit(p_owner text, p_ticket uuid, p_nickname text, p_dept text, p_score int, p_delivered int)` → `{ok, nickname, dept, best, place}` 또는 `{ok:false, reason}`. `reason`은 `invalid_round | too_early | nickname_invalid | nickname_in_use`
- `turbulence_board(p_venue text)` → `[{place, nickname, dept, score}]` 최대 20명
- `turbulence_depts()` → `[{dept, total, venues:{cabin, cafe, banquet}}]` 항상 3개

- [ ] **Step 1: 실패하는 SQL 시험 작성** (`tests/arcade-score-caps.sql`의 `ok`, `tk` 방식을 따름)

| 상황 | 기대 |
|---|---|
| 발급 뒤 74초 / 75초 | `too_early` / 성공 |
| 발급 뒤 30분 1초, 남의 ticket, 없는 무대 | `invalid_round` |
| 22,501점, 26건, `점수 > 전달 x 900`, `점수 < 전달 x 100`, 0점 | `invalid_round` |
| 같은 ticket 두 번 | 같은 성공 응답, 기록은 1건 |
| 앞 판이 전송되기 전에 새 판 시작 | 두 ticket 모두 등록 가능 |
| 1글자, 숫자 4개 연속, 금칙어, 남이 쓰는 별명 | `nickname_invalid` 세 건, `nickname_in_use` |
| 주중에 다른 학과로 제출 | 응답과 순위는 그 주 첫 학과 |
| 일요일 23:59 발급, 월요일 00:01(KST) 제출 | 월요일이 시작한 주에 저장 |
| 한 학과 상위 5명 1000점 / 1명 1000점 | 평균 1000 / 200 |
| anon이 표를 직접 조회 | 권한 없음 |

- [ ] **Step 2: 구현.** `turbulence_private` 스키마에 `tickets(ticket pk, owner_hash, venue, started_at, used)`, `players(owner_hash pk, nickname, nickname_key unique)`, `weekly_dept(week, owner_hash, dept)`, `scores(week, venue, owner_hash, score, delivered, updated_at)`를 둔다. RLS를 켜고 모든 직접 권한을 회수한다. 함수는 `security definer set search_path=''`. 시각 비교는 내부 함수 `turbulence_private.submit_at(..., p_now timestamptz)`에 두고 공개 함수가 `clock_timestamp()`를 넘긴다. 주는 `date_trunc('week', p_now at time zone 'Asia/Seoul')::date`. 한 기기의 미사용 ticket은 최대 10개, 30분이 지난 것은 시작할 때 지운다.
- [ ] **Step 3:** 이 PC에는 Postgres가 없으므로 임시 폴더에 `@electric-sql/pglite`를 설치해 `extensions` 스키마의 pgcrypto와 `anon`, `authenticated` 역할을 만든 뒤 migration과 SQL 시험을 실행한다. 저장소에는 설치물을 넣지 않는다. 모두 `ok`면 통과.
- [ ] **Step 4:** `turbulence-rank-sql.test.cjs`는 권한 회수, 상한값, 공개 함수 4개를 글자로 검사한다. PASS 후 커밋 `feat(turbulence): 주간 순위 서버 정의`. **서버에는 적용하지 않는다.**

### Task 9: 순위 화면과 전송

**Files:** Create `turbulence/js/rank.js` · Modify `game.js`, `index.html`, `style.css` · Test `tests/turbulence-rank.test.cjs`

**Interfaces:**
- Consumes: Task 8의 함수 4개
- Produces: `Rank.create({rpc, storage, now}) -> {begin(venueId) -> Run, submit(run, {nickname, dept, score, delivered}), flush(), board(venueId), depts()}`
- `Run = {venue, ticket: Promise<string|null>, ticketAt: number|null}`

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('ticket이 늦게 와도 받은 때부터 75초를 채운 뒤 보낸다', ...);  // 8초 늦음 → 끝난 뒤 8초 대기, 거절 0
test('ticket이 없으면 기기 기록으로만 남고 안내한다', ...);
test('끊기면 보관하고 다시 연결되면 한 번만 보낸다', ...);
test('30분이 지난 보관 기록은 보내지 않고 지운다', ...);
test('nickname_in_use는 기록을 지키고 별명만 다시 받는다', ...);
test('숫자 4개 연속과 금칙어 별명은 보내기 전에 막는다', ...);     // 금칙어는 claw3d/rank.js의 BANNED와 같음
test('순위의 별명은 textContent로만 표시', ...);
```

- [ ] **Step 2:** FAIL → 구현 → PASS. 주소와 공개 키는 `skyrun/solo-rank.js`와 같은 값, 제한 시간 7.5초.
- [ ] **Step 3:** 결과 화면에 별명과 학과 등록을 붙인다. 안내 문구: `별명, 학과, 점수가 순위판에 공개돼요. 실명과 학번은 쓰지 마세요.` 무대별 순위와 학과 대항 화면을 만든다. 등록하지 않아도 다시 하기가 바로 보인다. 커밋 `feat(turbulence): 순위 등록과 학과 대항`.

### Task 10: 오락실 15번 등록

**Files:**
- Create: `supabase/migrations/20261226091000_arcade_game15.sql`, `turbulence/README.md`, `arcade/art/arcade-turbulence.webp`
- Modify: `arcade/index.html`, `arcade/popularity.js`, `arcade/popularity.test.cjs`, `arcade/gem-release.test.cjs`, `docs/student-usage-routes.json`, `tests/sths-usage.test.cjs`
- Test: `tests/turbulence-arcade.test.cjs`

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('15번 카드와 NEW', ...);         // id="turbulence-service", href="../turbulence/", data-new="15"
test('인기 집계에 [15,"turbulence-service"]', ...);
test('1~14번 카드와 링크가 그대로 있다', ...);
test('이용 집계 arcade-15가 페이지, 경로표, SQL에 모두 있다', ...);
test('외부 주소를 불러오지 않는다', ...);
test('첫 화면 파일 합계가 2MB 이하', ...);
```

- [ ] **Step 2:** 카드는 14번 카드의 구조를 따른다. SQL은 `20261221223000_arcade_popularity_game14.sql`과 `20261223143000_sths_usage_aggregate.sql`의 최신 정의를 바탕으로 집계 상한을 15로, 이용 경로 허용 목록을 `arcade-15`까지 넓힌다. 기존 숫자는 지우지 않는다. 기존 시험은 NEW가 13번이라는 부분과 허용 목록을 읽는 파일만 고친다.
- [ ] **Step 3:** `node --test arcade/*.test.cjs tests/sths-usage.test.cjs tests/turbulence-*.test.cjs`. `sths-usage`는 모든 공개 페이지를 읽으므로 먼저 `git sparse-checkout disable`로 전체를 받는다. 고치기 전 `origin/main`에서도 실패하던 시험은 따로 적는다.
- [ ] **Step 4:** 커밋 `feat(arcade): 15번 난기류 서비스 등록`.

### Task 11: 최종 점검과 공개

- [ ] **Step 1:** 내장 브라우저에서 세 무대를 375x812, 768x1024, 1024x768, PC 크기로 확인한다. 소리 끔, 흔들림 줄이기, 화면 이탈, 연결 끊김도 확인하고 콘솔 오류 0건이어야 한다.
- [ ] **Step 2:** CPU를 4배 느리게 한 상태에서 마지막 구간이 초당 30장 이상인지 잰다. 이것은 추정이므로 실제 학생 휴대폰 확인을 선생님께 요청한다.
- [ ] **Step 3:** 처음 하는 사람 3명 이상에게 부탁해 첫 판 3건 이상 전달을 확인한다. 안 되면 첫 구간을 쉽게 고친다.
- [ ] **Step 4: 승인받고** SQL 두 개를 서버에 적용한 뒤 시험용 별명으로 등록, 순위, 중복 차단을 확인하고 시험 기록을 지운다.
- [ ] **Step 5: 승인받고** push와 PR을 만든다. 병합과 학생 공개는 선생님이 결정한다. 공개 뒤 실제 주소에서 한 판과 순위 등록을 확인한다.
