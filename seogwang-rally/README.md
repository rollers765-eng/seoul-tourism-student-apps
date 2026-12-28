# 서광 랠리

서울관광고 정문에서 급식실까지 달리는 3D 랠리 게임. 지금은 1코스 「등교 랠리」만 달릴 수 있고, 골목 랠리와 서울 그랑프리는 준비 중이다. 오락실 등록과 랭킹은 아직 없다.

- 열기: 저장소 루트에서 정적 서버를 켜고 `/seogwang-rally/`
- 시험: `node --test tests/seogwang-rally-core.test.cjs tests/seogwang-rally-page.test.cjs`
- 설계: `docs/superpowers/specs/2026-12-28-seogwang-rally-design.md`

모양·질감·소리는 모두 코드로 만든다. 이미지·음원·모델 파일과 외부 접속은 없다. Three.js r160 라이선스는 `vendor/three.LICENSE.txt`.

| 파일 | 하는 일 |
|---|---|
| `js/course.js` | 길, 높이, 건물 자리. 길을 바꾸려면 `ROUTE`를 고친다 |
| `js/physics.js` `js/race.js` | 차의 움직임, AI, 순위와 완주 |
| `js/world.js` `js/school.js` `js/carmodel.js` | 자연과 동네, 학교, 차 |
| `js/fx.js` `js/audio.js` `js/app.js` | 효과, 소리, 화면과 입력 |

기록은 기기의 `localStorage`(`seogwang-rally-v1`)에만 남는다. 건물 배치는 STR의 학교 배치를 바탕으로 간격을 넓힌 것이라 실제와 다를 수 있다. 차와 가게, 집은 모두 가상이다.
