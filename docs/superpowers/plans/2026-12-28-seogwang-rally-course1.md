# 서광 랠리 1코스 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 정문에서 급식실까지 달리는 1코스를 PC와 휴대폰에서 완주할 수 있게 만든다.

**Architecture:** 코스·물리·경주 규칙은 DOM과 Three.js를 모르는 순수 모듈로 두고 Node에서 시험한다. 그래픽 모듈은 그 결과를 읽어 그리기만 한다. 모든 모양·질감·소리는 코드로 만든다.

**Tech Stack:** 일반 `<script>`(UMD), 저장소의 `three.min.js`, WebAudio, `node --test`

**Spec:** `docs/superpowers/specs/2026-12-28-seogwang-rally-design.md`

## Global Constraints

- 원본 「대자연 랠리」의 소스는 읽거나 복사하지 않는다. 이름·차·코스도 쓰지 않는다.
- 이미지·모델·음원 파일과 외부 접속 없음. 게임 코드는 압축 전 약 300KB 이하.
- 단위는 미터와 초. +x 동쪽, -z 북쪽. 북쪽이 오르막.
- 기록은 `localStorage`에만 둔다. 저장이 막혀도 게임은 돌아간다.
- 푸시, 배포, 랭킹, 오락실 등록은 하지 않는다.

## Review Focus

- 탭을 벗어났다 돌아옴: 긴 프레임에도 차가 순간 이동하지 않고 자동으로 일시정지된다.
- 역주행하거나 출발선 뒤로 감: 완주로 처리되지 않는다.
- 울타리에 정면으로 박음: 끼지 않고 후진하거나 R로 빠져나온다.
- 저장 공간이 막힌 브라우저: 시작과 완주가 된다.
- 휴대폰에서 두 손가락을 함께 씀: 조향하면서 드리프트와 부스트가 된다.

---

### Task 1: 코스와 지형

**Files:** Create `seogwang-rally/js/course.js` · Test `tests/seogwang-rally-core.test.cjs`

**Interfaces:** Produces `RallyCourse`:
- `makeCourse() -> {path, length, finish, start, buildings, zones}`; `path[i] = {x,z,h,d,tx,tz,half,surface,name,curve}`
- `course.at(d)`, `course.nearest(x,z,hint) -> {d,offset,i,dist}`, `course.height(x,z)`, `course.roadHeight(d)`
- `buildings[i] = {id,name,x,z,w,d,h}`; `offset`은 진행 방향 오른쪽이 양수

- [ ] 시험: 길이 1700~2200m, 결승 높이 − 정문 높이 40~55m, 경사 절댓값 0.32 이하, 구간 이름 순서가 정문·사랑관·소망관·운동장·체육관·믿음관·급식실
- [ ] 시험: 모든 path 점에서 건물 사각형까지 거리 > `half + 5`
- [ ] 실패 확인 → 구현 → `node --test tests/seogwang-rally-core.test.cjs` 통과 → 커밋

### Task 2: 물리와 AI

**Files:** Create `seogwang-rally/js/physics.js` · Test 같은 파일

**Interfaces:** Consumes `course`. Produces `RallyPhysics`:
- `CARS[8] = {id,name,dept,body,color,accent,top,accel,grip,rough,note}`
- `makeCar(spec, course, d, offset)`, `step(car, input, course, dt)`, `collide(cars)`, `reset(car, course)`
- `input = {steer:-1..1 (오른쪽 +), throttle, brake, hand, boost}`
- `aiInput(car, course, skill, cars) -> input`

- [ ] 시험: 가속하면 앞으로 감 / 오른쪽 조향이 오른쪽으로 감 / 핸드브레이크가 미끄럼각과 부스트를 늘림 / 무작위 입력 60초 동안 울타리 밖으로 안 나감, NaN 없음 / 정면 충돌 뒤 후진으로 10m 이상 벗어남
- [ ] 시험: AI가 세 난이도 모두 완주, 보통 60~80초, 어려움이 쉬움보다 빠름
- [ ] 실패 확인 → 구현 → 통과 → 커밋

### Task 3: 경주 규칙

**Files:** Create `seogwang-rally/js/race.js` · Test 같은 파일

**Interfaces:** Produces `RallyRace.makeRace({course, carIndex, mode:'race'|'time', level:0|1|2}) -> race`; `race.update(input, dt)`(고정 1/120초, 한 번에 최대 0.1초), `race.phase` = `count|race|done`, `race.time`, `race.cars`, `race.player`, `race.rank()`, `race.results()`, `race.wrongWay`

- [ ] 시험: 카운트다운 중 안 움직임 / 결승을 앞으로 통과해야 완주 / 출발선 뒤로 가도 완주 아님 / `update(input, 30)`은 0.1초만 진행 / 타임어택은 1대, 레이스는 8대
- [ ] 실패 확인 → 구현 → 통과 → 커밋

### Task 4: 그래픽

**Files:** Create `seogwang-rally/vendor/three.min.js`(+LICENSE), `js/kit.js`(도형 병합·질감), `js/world.js`(지형·길·하늘·나무·마을), `js/school.js`(건물·정문·관중·결승), `js/carmodel.js`, `js/fx.js`(후처리·먼지·꽃잎·바퀴 자국)

**Interfaces:** `RallyWorld.build(scene, course, quality)`, `RallySchool.build(scene, course, quality)`, `RallyCar.build(spec) -> {group, wheels[4], update(car,dt)}`, `RallyFx.make(renderer, quality)`

- [ ] 구현 후 브라우저에서 구간별 화면을 확인하고 콘솔 오류 0건 → 커밋

### Task 5: 화면·입력·소리

**Files:** Create `seogwang-rally/index.html`, `style.css`, `js/audio.js`, `js/app.js`, `README.md` · Test `tests/seogwang-rally-page.test.cjs`

- [ ] 시험: 외부 주소 없음, 이미지·음원 파일 없음, 게임 코드 합계 300KB 이하, 참조한 스크립트가 모두 있음
- [ ] 첫 화면, HUD, 일시정지, 결과, 키보드, 멀티터치, 저장 실패 대비, 탭 전환 시 일시정지
- [ ] 1280×800과 844×390에서 첫 화면·주행·결과 확인 → 커밋
