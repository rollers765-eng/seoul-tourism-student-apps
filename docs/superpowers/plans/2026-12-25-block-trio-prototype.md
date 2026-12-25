# 서광 블록 삼총사 손맛 시험판 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 선생님이 휴대폰으로 세 게임을 직접 해 보고 손맛과 난이도를 판단할 수 있는 시험판을 만든다.

**Architecture:** 게임마다 화면을 모르는 규칙 모듈(고정 60Hz `step()`)과 그림 모듈을 나눈다. 규칙은 일어난 일을 `events` 배열에 쌓고, `app.js`가 그것을 소리와 그림에 나눠 준다. Three.js와 Matter.js는 과일 퐁당을 고른 뒤에만 받는다.

**Tech Stack:** 빌드 없는 HTML/CSS/JS, Canvas 2D, Three.js(`turbulence/vendor`의 것), Matter.js 0.20.0, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-25-block-trio-design.md`

**범위:** 설계안 13장 1번만 다룬다. 2~5번(난이도 확정, 완성 그림과 음악, 순위, 오락실 등록)은 선생님이 시험판을 해 보신 뒤 별도 계획으로 쓴다.

## Global Constraints

- 폴더 `block-trio/`, 시험은 `tests/block-trio-*.test.cjs`.
- 사용자에게 보이는 글과 파일 어디에도 "테트리스"를 쓰지 않는다.
- 규칙은 초당 60번 고정 간격. 규칙 모듈은 DOM을 쓰지 않는다.
- 첫 화면은 500KB 이하. 라이브러리는 과일 퐁당을 고른 뒤 받는다.
- 누르는 곳 44px 이상. `arcade/arcade-touch.js` 사용. 흔들림 줄이기 설정을 따른다.
- 오래된 브라우저용으로 `.at()`, `findLast`, `toSorted`, `structuredClone`을 쓰지 않는다.
- GitHub에 올리지 않고, 기존 게임 파일을 고치지 않는다.

## Review Focus

1. 블록이 바닥에 굳는 순간에도 손가락을 끌고 있음 → 다음 블록이 멋대로 떨어지지 않아야 한다. (Task 1)
2. 두 번째 손가락이 화면에 닿음 → 첫 손가락 조작이 그대로 이어져야 한다. (Task 5)
3. 전화가 오거나 탭을 바꿈 → 멈추고, 돌아오면 3초 뒤 이어 간다. 밀린 시간이 한꺼번에 흐르지 않는다. (Task 5)
4. 벽 바로 옆에서 큰 과일로 합쳐짐 → 그릇 밖으로 나가지 않아야 한다. (Task 4)
5. 저장소를 막은 브라우저 → 최고점 저장만 안 되고 게임은 된다. (Task 5)

---

### Task 1: 공용 조작과 난수

**Files:** Create `block-trio/js/core.js`, Test `tests/block-trio-core.test.cjs`

**Interfaces — Produces:** `BT.rng(seed) -> () => [0,1)`, `BT.shuffle(array, rand) -> array`, `BT.gesture({cell, onMove(dir), onTap(), onSoft(), onDrop()}) -> {down(x,y,t), move(x,y,t), up(x,y,t), cancel(), locked()}`. 브라우저에서는 `window.BT`, Node에서는 `module.exports`.

- [ ] 실패하는 시험: 한 칸 너비(30px)의 3배를 오른쪽으로 끌면 `onMove(1)` 3번 / 옆으로 끌던 손가락이 아래로 가도 `onSoft` 0번 / 250ms 안의 10px 미만 접촉은 탭 1번, 400ms는 0번 / 80ms에 90px 아래로 쓸고 떼면 `onDrop` 1번 / 천천히 90px 내리면 `onSoft` 3번, `onDrop` 0번 / 아래로 끄는 중 `locked()`가 불리면 이후 `onSoft`와 `onDrop` 0번.
- [ ] 실패 확인 → 구현(방향은 10px에서 고정, 쓸기는 마지막 100ms 속도 0.8px/ms 이상) → 통과 → 커밋

### Task 2: 수하물 블록 규칙

**Files:** Create `block-trio/js/luggage.js`, Test `tests/block-trio-luggage.test.cjs`

**Interfaces — Produces:** `BT.Luggage(rand)` → `{W:9, H:16, TOP:2, grid, piece{k,cells,x,y,id,gold}, next, held, score, lines, flight, cleared, over, events, step(), move(dx), rotate(), soft(), drop(), hold(), ghostY(), fallMs()}`. 격자는 위쪽 숨은 2줄을 포함해 18줄이다.

- [ ] 실패하는 시험: 7개마다 종류가 모두 다름 / 1, 2, 3, 4줄 = 100, 300, 500, 800 / 금색 줄 2배 / 두 번째 연속 줄에 +100(50x2) / 10줄에 2편, 떨어지는 시간 680ms / 벽에 붙은 세로 막대가 비켜 돎 / 바닥 0.5초 뒤 굳고, 계속 움직여도 15번 뒤에는 굳음 / 보관은 블록마다 한 번 / 50줄에 `cleared` / 막히면 `over`.
- [ ] 실패 확인 → 구현 → 통과 → 커밋

### Task 3: 서광 친구들 규칙

**Files:** Create `block-trio/js/friends.js`, Test `tests/block-trio-friends.test.cjs`

**Interfaces — Produces:** `BT.Friends(rand)` → `{W:7, H:12, TOP:3, grid, trio{cells[3], x, y}, next, score, popped, level, kinds, chain, phase:'fall'|'pop', popping, cleared, over, events, step(), move(dx), rotate(), soft(), drop(), ghostY(), fallMs()}`. 칸 값은 `{id, k, type:'doll'|'sleep'|'gold'}`. `trio.y`는 맨 아래 인형의 줄이다.

- [ ] 실패하는 시험: 셋이 같은 묶음 없음 / 탭하면 맨 아래가 맨 위로 / ㄱ자 3개는 터지고 대각선은 안 터짐 / 2연쇄 배율 2 / 6개 무리 뒤 가장 아래, 가장 왼쪽에 황금 교표 / 황금 교표는 새 묶음이 닿을 때만 그 종류를 모두 터뜨림 / 잠든 인형은 옆이 터지면 깨어남 / 4단계부터 묶음 10개마다 한 줄 상승 / 150개에 `cleared` / 판 위로 남으면 `over`.
- [ ] 실패 확인 → 구현 → 통과 → 커밋

### Task 4: 과일 퐁당 규칙과 물리

**Files:** Create `block-trio/js/fruit.js`, `block-trio/vendor/matter.min.js`(+ `LICENSE-matter.txt`), Test `tests/block-trio-fruit.test.cjs`

**Interfaces — Produces:** `BT.Fruit(Matter, rand)` → `{W:400, H:500, fruits[{id, level, r, body}], aimX, current, next, ready, score, shakes, shaking, danger(0~1), cleared, over, events, step(), aim(x), release(), shake()}`, `BT.FRUITS`(10개, `{name, r}`). y=0이 그릇 입구, y=500이 바닥이다.

- [ ] 실패하는 시험: 같은 과일 둘은 다음 단계 하나로, 점수 n(n+1)x5 / 셋이 닿으면 하나만 합쳐짐 / 수박 둘은 사라지고 1,000점 / 벽 옆에서 합쳐져도 그릇 안 / 0.5초 안에는 다시 못 놓음 / 넘침 2초에 `over`, 1.9초에는 아님 / 멜론마다 흔들기 +1, 최대 2 / 60개를 쌓고 10초 뒤 평균 속도 0.05 미만, 겹침이 작은 반지름의 5% 이하.
- [ ] 실패 확인 → 구현(합칠 때 6틱에 걸쳐 커지게 해 주변이 튀지 않게 함) → 통과 → 커밋

### Task 5: 화면, 소리, 연결

**Files:** Create `block-trio/index.html`, `style.css`, `js/draw-luggage.js`, `js/draw-friends.js`, `js/draw-fruit.js`, `js/sound.js`, `js/app.js`, `vendor/three.min.js`; Test `tests/block-trio-page.test.cjs`

**Interfaces — Produces:** 그림 모듈은 모두 `{resize(w,h,dpr), draw(game, dt), event(e), cell, dispose()}`를 돌려준다. 과일은 `toWorldX(clientX)`를 더한다. `BT.clock(step)` → `{tick(ms), reset()}`은 한 번에 최대 100ms만 흘린다.

- [ ] 실패하는 시험: `BT.clock`에 60초를 한꺼번에 넣어도 6틱 / 첫 화면 HTML에 three, matter 태그 없음 / 첫 화면 파일 합 500KB 이하 / "테트리스", "tetris" 없음 / 금지한 새 문법 없음 / `localStorage` 접근이 모두 try 안.
- [ ] 실패 확인 → 구현 → 통과 → 커밋

### Task 6: 자동 플레이와 실제 화면 확인

**Files:** Create `tests/block-trio-bot.cjs`

- [ ] `node tests/block-trio-bot.cjs luggage|friends|fruit <판 수>`가 중간 시간, 클리어 비율, 최고 점수를 출력한다. 보통 실력은 가장 좋은 자리 대신 가끔 두세 번째 자리를 고르는 방식으로 흉내 낸다.
- [ ] 끝나지 않는 판이 있거나 중간값이 2~6분을 크게 벗어나면 속도와 비율만 조정한다. 최종 200판 점검은 다음 계획에서 한다.
- [ ] 브라우저에서 375x812, 812x375, 768x1024, 1024x768로 세 게임을 실제로 조작해 확인한다.
- [ ] 비공개 링크로 선생님께 전달한다.
