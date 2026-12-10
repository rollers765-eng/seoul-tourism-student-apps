# 왔다가게 인형뽑기 3D · 검수판 v1

서광 오락실 8번 오락기 「왔다가게 인형뽑기 3D」의 **검수용 초안**입니다.
운영 페이지(`arcade/index.html`)와 `main` 브랜치는 건드리지 않았고, 이 폴더만 추가했습니다.

- 주소(브랜치 배포 시): `/claw3d-preview/`
- 의존성: 저장소 안의 `vendor/three.min.js`(r160, 로컬) + `style.css` + `game.js`
- 외부 CDN·프레임워크·물리 라이브러리·백엔드·이미지 파일 없음. 인형과 기계는 전부 도형으로 만들고, 도감 초상화는 실행 중 WebGL로 렌더해 만듭니다.
- 사운드는 Web Audio API 합성(모터·집게·성공 차임), `[소리]` 버튼으로 끄고 켭니다.
- 도감은 `localStorage`(`sgclaw3d.v1.collection`)에만 저장합니다. 저장이 막힌 브라우저에서도 플레이는 됩니다.

## 조작

| 동작 | 방법 |
| --- | --- |
| 집게 이동 | 왼쪽 아래 조이스틱, 방향키, WASD |
| 집게 내리기 | 오른쪽 아래 버튼, 스페이스바 |
| 시점 회전 | 기계 화면(캔버스) 드래그 |
| 시점 버튼 | 앞 · 왼쪽 · 오른쪽 · 확대 (좌표·판정은 그대로) |
| 도감/도움말 | 상단 `도감`, `?` |

- 무료 5회, 시도당 조준 30초. 타이머는 첫 조작부터 시작하고, 끝나면 그 자리에서 한 번 내려갑니다.
- 판정: 집게 중심과 인형 중심의 거리(가운데면 확실, 가장자리면 상승 중 미끄러짐) + 인형 기울기·노출도. 숨은 확률로 성공률을 낮추지 않습니다.
- 성공은 인형이 배출구까지 와서 떨어졌을 때만 인정합니다.

## 검수용 디버그 훅

자동 검수/튜닝용으로 `window.__claw`를 노출합니다. 제품 동작에는 영향이 없습니다.

```js
__claw.state()            // phase, attempts, caught, timeLeft, carrying, lastResult, collection
__claw.dolls()            // 살아 있는 인형의 id, x, z, tilt, exposure, easy
__claw.chute              // 배출구 좌표
__claw.setClaw(x, z)      // 집게를 해당 좌표로 즉시 이동 (조작 없이 위치만)
__claw.drop()             // 내리기 (버튼과 동일 경로)
__claw.setTimeLeft(0.5)   // 타이머 만료 시험
__claw.startTimer()
__claw.setTimeScale(4)    // 애니메이션 배속 (기본 1, 최대 4)
__claw.setAttempts(1)     // 시도 소진 시험
__claw.view('left')       // 시점 즉시 전환
```

## 파일

- `index.html` — 화면 구조(상단 HUD, 조이스틱, 내리기, 시작/도감/결과/도움말 오버레이)
- `style.css` — 서울관광고 골드 `#f4b23c` · 브라운 `#5b3825` · 크림 `#fff8e8` 기반 UI, iPad 가로 우선 반응형
- `game.js` — Three.js 무대(왔다가게 매점, 기계, 집게), 인형 8종, 판정·상태 기계, 사운드, 도감
- `vendor/three.min.js`, `vendor/three.LICENSE.txt` — 저장소 `str/vendor` 복사본
