# SeoulTourRacing (STR)

학생용 게임은 https://rollers765-eng.github.io/seoul-tourism-student-apps/str/ 에서 열고, 오락실 입구는 `../arcade/` 3번 카드다. 로컬 확인은 이 폴더에서 `python3 -m http.server 8000` 후 `http://localhost:8000` (로그인·CDN 불필요). 차고·카메라·음량 설정은 그 기기에만 저장된다.

## 공개 랩타임 등록 (2026-12 기준 실제 구성)

- 공개 순위는 Supabase Edge Function **`str-rank-v3`** 와 RPC **`str_rank_v3_snapshot` / `str_rank_v3_board` / `str_rank_v3_teams`** 를 쓴다. 시즌 키는 **`-v8c`**(코스별 누적 최고 랩, 무기한)이며, 이전 시즌 `-v7`·`v6`는 차고의 '시즌' 선택에서 조회만 한다.
- 등록 흐름: `start`(run 발급) → 3랩을 12분할로 나눈 `gate` 누적 전송 → `submit(nickname, splits)` 서버 구간 검증. 서버가 확정하는 기록은 `verifiedMs = min(3랩)`이다.
- `409`는 주행 확인 시간 만료다. 결과 화면이 [새 레이스 시작]으로 복구를 안내한다.
- 레거시 `str6` API(`/api/str6/*`)는 v3를 쓸 수 없는 환경의 읽기 폴백으로만 남아 있다. 새 기록은 v3로만 등록된다.
- 랭킹 서버는 배포 Pages 오리진에만 쓰기를 허용한다. localhost에서는 주행·연습만 된다.

## 2026-12-17 1차 개선 (네온 + 피클)

- 결과 화면 별명 입력칸이 모바일에서 눌리지 않던 문제(`pointer-events`)를 수리하고, 세로에서 결과·입력창을 가리던 회전 오버레이를 주행(count/race) 중에만 띄운다.
- 주행 중 TOP 3 패널은 기본 접힘(펼친 상태는 기억), 줌·일시정지 터치 타깃 44px, 결과 카드 3줄(1위까지·다음 메달까지·내 순위)과 [도전장 복사].
- 차고: 공개 등록 켜짐/꺼짐 배지, 저장 차단(시크릿·인앱) 배너와 sessionStorage 폴백, 학과 1위·본관 1위·내 최고 한 줄 요약.
- `medalTargets`·3랩·12분할·`Config`/`Car`/`Track` 물리 상수는 그대로 둔다(서버 검증과 한 몸).

랩 완료 배너·완주 0.8초 슬로우는 `prefers-reduced-motion` 또는 차고의 '흔들림 끄기'에서 생략된다. Three.js 라이선스는 `vendor/three.LICENSE.txt`, 캐럴 BGM 3곡은 Kevin MacLeod(incompetech.com) CC BY 4.0 이다.
