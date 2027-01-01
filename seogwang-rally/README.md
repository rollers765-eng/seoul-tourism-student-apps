# 서광 랠리

서울관광고와 동네를 달리는 3D 랠리 게임. 1코스 「등교 랠리」(정문 → 운동장 → 급식실), 2코스 「골목 랠리」(은천로 → 시장 → 후문, 두 바퀴), 3코스 「서울 그랑프리」(한강 → 도심 → 골목 → 학교, 밤), 4코스 「구름 공항」(활주로 → 계류장 → 출발층 → 하늘 대교 → 지하차도, 두 바퀴), 5코스 「왔다가게」(매점 앞 줄 → 과자 진열대 → 젤리 고개 → 빨대 다리 → 컵라면 온천 → 영수증 터널, 두 바퀴), 6코스 「제주 바람길」(모래 해변 → 돌담길 → 귤나무밭 → 삼나무 숲 → 한라산 눈길 → 오름 → 폭포 → 바위 해안 → 현무암 해안도로 → 일출봉, 6.4km), 보너스 「꿈결 초원」(꽃바다 → 풍차 언덕 → 버섯 숲 → 무지개 다리 → 별빛 여울, 두 바퀴)을 달린다. 오락실 17번 오락기다.

- 열기: 저장소 루트에서 정적 서버를 켜고 `/seogwang-rally/`
- 시험: `node --test tests/seogwang-rally-core.test.cjs tests/seogwang-rally-page.test.cjs tests/seogwang-rally-rank.test.cjs tests/seogwang-rally-props.test.cjs tests/seogwang-rally-arcade.test.cjs`. 순위 서버 규칙(`tests/seogwang-rally-rank.sql`)까지 돌리려면 `@electric-sql/pglite`가 있는 폴더를 `PGLITE` 환경 변수로 준다
- 설계: `docs/superpowers/specs/2026-12-28-seogwang-rally-design.md`

모양·질감·소리는 모두 코드로 만든다. 코스 고르기 사진(`shots/`) 말고는 이미지·음원·모델 파일이 없고, 외부 접속은 공개 주소에서 여는 순위 서버(`js/rank.js`) 하나뿐이다. Three.js r160 라이선스는 `vendor/three.LICENSE.txt`.

| 파일 | 하는 일 |
|---|---|
| `js/course.js` | 길, 높이, 건물 자리, 코스별 설정(`DEFS`). 1코스 길은 `ROUTE`, 2코스 길은 `ALLEY`, 3코스 길은 `GRAND`, 보너스 길은 `MEADOW`(`ford`는 여울의 물 높이). 상대 차의 배율별 완주 시간은 `pace`(상대는 내 최고 기록에 맞춰 달린다) |
| `js/gp.js` | 그랑프리 규칙(시즌 1: 1~3코스, 시즌 2: 4~6코스): 점수, 동점 처리, 명단, 저장값 검사. 기기에만 남긴다(`seogwang-rally-v1`의 `gp`) |
| `js/physics.js` `js/race.js` | 차 12대의 성능과 움직임, AI, 순위와 완주, 바퀴별 기록(`race.laps`) |
| `js/world.js` `js/school.js` `js/carmodel.js` | 자연과 동네, 학교, 차 12대의 모양(형태 12가지) |
| `js/carform.js` | 차체 한 면 만들기: 앞뒤로 자른 단면을 매끈하게 잇고 유리·기둥·지붕을 고리로 짠다. 차마다의 숫자는 `TYPES`의 `form` |
| `js/carnew.js` `js/carkeep.js` | 새 차 다섯 대, 처음부터 있던 여섯 대의 비율과 장식(`TYPES`·`PAINT`·`EXTRA`). 상대 차는 `build(spec,{lite:true})`로 가볍게 만든다 |
| `js/boost.js` | 부스터 불꽃과 주변 번짐. 세기는 `POWER`(지금 모두 0.7), 1을 0으로 바꾸면 `ON`의 그것만 꺼진다 |
| `js/crash.js` | 부딪힌 재질대로 튀는 조각. 울타리 이름마다 재질은 `STUFF`, 조각 모양은 `BITS` |
| `js/alley.js` | 2코스 골목 동네: 집·가게·시장·후문 |
| `js/grand.js` | 3코스 밤 풍경: 한강, 다리, 도심, 터널. 골목과 학교는 위 파일의 함수를 함께 쓴다 |
| `js/glow.js` | 3코스 밤 장식: 다리의 빛 고리, 유람선, 빛섬, 전망탑, 성문, 청사초롱, 터널 별빛, 골목 등불 |
| `js/meadow.js` | 보너스 풍경: 꽃밭, 풍차와 바람개비, 버섯 숲, 떠 있는 섬, 하늘 고래, 무지개 다리, 꿈속 급식실 |
| `js/skyport.js` | 4코스 「구름 공항」 풍경: 활주로, 계류장과 비행기, 수하물 처리장, 출발층과 육교, 주차장, 구름 언덕, 하늘 대교, 지하차도, 여행객, 안내방송 문장. |
| `js/store.js` | 5코스 「왔다가게」 풍경: 매점 컨테이너와 줄 선 학생, 과자 봉지, 소프트콘, 젤리 곰, 콜라 강과 빨대 다리, 컵라면, 계산기와 동전, 영수증 터널, 안내 말과 소리 차례. |
| `js/jeju.js` | 6코스 「제주 바람길」 풍경: 바다와 풍력발전기, 돌담과 돌하르방과 초가, 감귤밭, 삼나무 숲, 억새 오름과 조랑말, 폭포, 주상절리와 외돌개, 일출봉, 구간 안내 말. 제주에서 따온 가상의 전용 도로다. |
| `js/props.js` | 굽이마다 놓인 라바콘·안전판·드럼통의 자리와 움직임. 차의 기록에는 영향을 주지 않는다 |
| `js/party.js` | 도착 연출: 꽃가루와 체크기 |
| `js/fx.js` `js/audio.js` `js/app.js` | 효과(먼지·돌·물·바퀴자국), 소리(엔진 성격은 `audio.js`의 `ENGINES`), 화면과 입력. 노면별 효과는 `app.js`의 `GROUND` |
| `js/shine.js` | 화면 효과: 젖은 길에 비치는 모습, 전조등 빛줄기, 길과 울타리의 번짐. 느리면 `app.js`가 줄이고 설정에서 끈다 |
| `js/rank.js` | 타임어택 누적 순위와 베스트랩 5: 출발 확인, 전송, 보관과 재전송. 길이나 운전감을 바꾸면 `COURSES`와 서버의 `limits` 판 번호를 함께 올린다 |

기록은 기기의 `localStorage`(`seogwang-rally-v1`)에 남는다. 타임어택 기록은 학생이 고르면 순위에도 올린다(`docs/superpowers/specs/2026-12-29-seogwang-rally-rank-design.md`). 서버 파일 `supabase/migrations/20261229150000_seogwang_rally_rank.sql`은 2026-12-29에, 꿈결 초원을 더하고 하한을 고치는 `20261229210000_seogwang_rally_meadow.sql`과 새 차 6대와 베스트랩 5를 더하는 `20261229230000_seogwang_rally_laps.sql`, 누적 순위로 바꾸는 `20261231090000_seogwang_rally_alltime.sql`, 17번 집계를 더하는 `20261231091000_arcade_game17.sql`은 2026-12-30에 차례로 적용했다. 공개 주소가 아닌 곳에서는 서버에 연결하지 않아 순위 화면이 "불러오지 못했어요"로 나온다. 순위용 값은 `seogwang-rally-rank-v1`에 따로 둔다. 1코스는 `race0~2`·`time`, 2코스는 앞에 `c2:`, 3코스는 `c3:`, 보너스는 `c4:`가 붙는다. 건물 배치는 STR의 학교 배치를 바탕으로 간격을 넓힌 것이라 실제와 다를 수 있다. 차, 가게, 집, 다리, 도심, 터널은 모두 가상이다.

메인 화면은 `js/garage.js`의 정비소이고, 코스 칸(`js/picker.js`)을 좌우로 밀어 코스를 고른다. 코스 칸은 `shots/`의 코스 사진 28장과 서버의 베스트랩 5를 보여 준다.
