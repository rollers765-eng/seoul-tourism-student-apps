# 난기류 서비스 · 서광 오락실 15번

흔들리는 기내, 카페, 연회장에서 쟁반을 기울여 메뉴를 쏟지 않고 나르는 75초 3D 게임.

- 설계: `docs/superpowers/specs/2026-12-25-turbulence-service-design.md`
- 규칙은 `js/rules.js`, 무대별 값과 손님은 `js/venues.js`에 있다. 난이도는 대부분 `venues.js`의 `sway` 숫자로 조절한다.
- 화면 전환은 `js/game.js`, 3D는 `js/scene.js`와 `js/props.js`, 다시 보기는 `js/replay.js`, 도감과 등급은 `js/progress.js`, 소리는 `js/audio.js`, 순위는 `js/rank.js`가 맡는다.
- 별명과 학과를 한 번 정하면 다음 판부터 본게임이 끝날 때 기록이 저절로 올라간다. 연습과 0점 판은 올리지 않는다. 바꾼 별명은 다음 판부터 쓴다.
- 기기 저장 키: `turbulence.v1.progress`(기록, 설정), `turbulence.v1.pending`(보관한 순위 기록), `turbulence.v1.owner`(기기 값).
- JS나 CSS를 고치면 `index.html`의 `?v=` 숫자를 올린다.
- 음악 출처: `audio/CREDITS.md`

## 시험

```
node --test tests/turbulence-*.test.cjs
```

순위 서버 규칙(`tests/turbulence-rank.sql`)까지 돌리려면 저장소 밖 임시 폴더에 `@electric-sql/pglite`를 설치하고 그 폴더를 `PGLITE` 환경 변수로 알려 준다.

## 서버

아래 세 파일을 순서대로 한 번씩 적용해야 순위와 집계가 열린다. 적용 전에도 게임은 되고, 기록은 기기에만 남는다.

1. `supabase/migrations/20261226090000_turbulence_rank.sql`
2. `supabase/migrations/20261226091000_arcade_game15.sql`
3. `supabase/migrations/20261229150000_turbulence_alltime.sql` (주간 순위를 누적 순위로)

공개 주소가 아닌 곳에서 열면 순위 서버를 부르지 않는다.
