# 서광 블록 삼총사 · 서광 오락실 16번

수하물 블록, 서광 친구들, 과일 퐁당. 한 오락기에서 골라 하는 블록 게임 세 가지. 순위는 게임마다 따로다.

- 설계: `docs/superpowers/specs/2026-12-25-block-trio-design.md`
- 규칙은 `js/luggage.js`, `js/friends.js`, `js/fruit.js`(물리는 `js/circles.js`)에 있다. 난이도는 `BT.LUGGAGE_TUNE`, `BT.FRIENDS_TUNE` 숫자로 조절한다.
- 화면 전환과 조작은 `js/app.js`, 그림은 `js/scene.js`와 `js/draw-*.js`, 소리와 음악은 `js/sound.js`와 `js/music.js`, 목소리는 `js/voice.js`와 `audio/voice/`, 순위는 `js/rank.js`가 맡는다. 음악과 효과음은 모두 이 게임을 위해 새로 만든 코드 연주이고, 목소리는 Supertonic 3(Supertone, OpenRAIL-M) 기본 목소리로 만든 짧은 한국어 mp3 17개다. 곡과 소리, 목소리 설계와 라이선스는 `AUDIO.md`에 정리했다.
- 과일 퐁당의 3D(`vendor/three.min.js`, `js/draw-fruit.js`)는 그 게임을 고를 때만 받는다.
- 기기 저장 키: `blockTrio.v1.best.<게임>`, `clear.<게임>`, `settings`, `nickname`, `pending`(보관한 순위 기록), `owner`(기기 값).
- JS나 CSS를 고치면 `index.html`의 `?v=` 숫자를 올린다.

## 시험

```
node --test tests/block-trio-*.test.cjs
node tests/block-trio-bot.cjs luggage 20 mid
```

순위 서버 규칙(`tests/block-trio-rank.sql`)까지 돌리려면 저장소 밖 임시 폴더에 `@electric-sql/pglite`를 설치하고 그 폴더를 `PGLITE` 환경 변수로 알려 준다.

## 서버

아래 두 파일을 순서대로 한 번씩 적용해야 순위와 집계가 열린다. 적용 전에도 게임은 되고, 기록은 기기에만 남는다. 15번의 `20261226091000_arcade_game15.sql`이 먼저 적용되어 있어야 한다.

1. `supabase/migrations/20261227090000_block_trio_rank.sql`
2. `supabase/migrations/20261227091000_arcade_game16.sql`

난이도나 점수 공식을 바꾸면 `block_trio_private.limits`의 거절 기준도 `max` 자동 플레이로 다시 잰다. 공개 주소가 아닌 곳에서 열면 순위 서버를 부르지 않는다.
