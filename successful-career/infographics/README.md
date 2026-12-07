# 상장 회사 인포그래픽 (invest.html 카드 상단 썸네일·전체보기용)

이 폴더의 PNG는 「1억으로 투자하기」(`../invest.html`)의 **학생 투자 카드 상단 커버**에 자동으로 붙습니다.
파일 이름은 **팀 ID**로 맞춰 주세요. `report_url`의 `teamId=` 값과 같습니다. (로고 폴더 `../logos/`와 같은 규칙)

## 동작 방식

1. 서버 응답에 `infographic_url`(https)이 있으면 그 주소를 먼저 사용합니다.
2. 없으면 `report_url`의 `teamId`로 `infographics/{teamId}.png`를 찾습니다.
3. 파일이 있으면 카드 커버(높이는 일반 카드 커버의 **50%**)에 `object-fit: cover`로 **일부만 잘린 미리보기**가 나오고, 오른쪽 아래에 `🔍 두 번 탭해 크게 보기` 배지가 뜹니다.
4. 커버를 **두 번 클릭(모바일은 350ms 이내 두 번 탭)**하면 화면 가운데에 인포그래픽 **전체보기 모달**이 열립니다. 닫기는 배경 클릭·✕ 버튼·Esc.
5. 파일이 없거나 404면 기존처럼 **그라데이션 + 회사명 첫 글자** 커버로 깔끔하게 돌아갑니다. (실패한 주소는 페이지가 기억해 폴링마다 다시 요청하지 않습니다.)
6. 새로고침하면 바로 반영됩니다. (별도 빌드 없음)

## 규칙

- 세로로 긴 인포그래픽(3:4 등)을 권장합니다. 썸네일에서는 위쪽 22% 지점을 중심으로 가로로 잘려 보입니다.
- 원본 비율은 그대로 두고, 최대 폭 1400px·PNG(256색)로 저장합니다. (사진 원본은 `output/`·`scratch/`에 보관)
- 파일을 넣을 때 팀 ID 형식(`T-2-1-013`)을 꼭 지켜 주세요. 형식이 다르면 보안상 무시됩니다.

## 현재 등록 (2026-12-07, 상장 팀 46팀 중 44팀)

출처는 ① 해당 반 패들렛 게시물(2026-12-07 라이브 기준) → ② 패들렛에 없으면 보고서 웹앱 `파일` 탭 첨부 이미지 순으로 골랐습니다.
원본: `work/infographics-2026-12-07/`(패들렛 원본·Drive 원본·변환본).

| 파일 | 회사 | 반 | 원본 |
| --- | --- | --- | --- |
| `T-2-1-005.png` | Sugar Therapy | 2-1 | 패들렛 [20111 송은교](https://padlet.com/rollers765/2-1-s025u3i9xbp2ww6uc0wh/wish/LNV1Q7Ko3X9JQmq3) |
| `T-2-1-006.png` | 몽드 | 2-1 | 패들렛 [20120 황예림](https://padlet.com/rollers765/2-1-s025u3i9xbp2ww6uc0wh/wish/do3MQJdLqnn5W15w) |
| `T-2-1-007.png` | Keepers | 2-1 | 패들렛 [이송주](https://padlet.com/rollers765/2-1-s025u3i9xbp2ww6uc0wh/wish/4b3zaM6ODyklQ2j7) |
| `T-2-1-008.png` | 오렌지 클럽 | 2-1 | 패들렛 [20102 김민경](https://padlet.com/rollers765/2-1-s025u3i9xbp2ww6uc0wh/wish/dMA1W8Kl3d9vZ4OV) |
| `T-2-1-009.png` | CL오션전자 | 2-1 | 패들렛 [이민하](https://padlet.com/rollers765/2-1-s025u3i9xbp2ww6uc0wh/wish/LNV1Q7Ko3VzNQmq3) |
| `T-2-1-010.png` | 약속시간 | 2-1 | 패들렛 [다지](https://padlet.com/rollers765/2-1-s025u3i9xbp2ww6uc0wh/wish/e9YpQNXOPNk8WxjM) |
| `T-2-1-013.png` | 빈드(Beand) | 2-1 | 패들렛 [김현](https://padlet.com/rollers765/2-1-s025u3i9xbp2ww6uc0wh/wish/zV61Q6EonbAAaO98) |
| `T-2-1-014.png` | 퍼즈(PAUSE) | 2-1 | 패들렛 [이보미.김소연](https://padlet.com/rollers765/2-1-s025u3i9xbp2ww6uc0wh/wish/MxrmZYwPpdY8aGOq) |
| `T-2-1-016.png` | 로컬스테이 키친 | 2-1 | 패들렛 [20112 이리안](https://padlet.com/rollers765/2-1-s025u3i9xbp2ww6uc0wh/wish/e9YpQNXOP7PRWxjM) |
| `T-2-2-002.png` | 담소오븐 | 2-2 | 패들렛 [비온뒤햇살](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/KxJvagRwJqPlWAg0) |
| `T-2-2-003.png` | 도란도란 카폐 | 2-2 | 패들렛 [박민솔](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/MbejW1K8oK8wQNkG) |
| `T-2-2-004.png` | 떡두꺼비 | 2-2 | 패들렛 [구름샘물](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/lDK1ZRAvxLbMQJ9z) |
| `T-2-2-005.png` | JHcompany | 2-2 | 패들렛 [20216이지훈](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/lkROZP9yzpK3WjMg) |
| `T-2-2-006.png` | 메뉴 픽 | 2-2 | 패들렛 [달숲길](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/YDgnZeRwNjqBWwrA) |
| `T-2-2-007.png` | 가람 | 2-2 | 패들렛 [달빛흐르는들](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/v3w8ZwxKbgwEWN52) |
| `T-2-2-008.png` | 카페 인 필드 | 2-2 | 패들렛 [맑은샘터](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/dMA1W8Kvl8jvZ4OV) |
| `T-2-2-009.png` | 니가 먹을 빵 | 2-2 | 패들렛 [콩순이](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/kxodWG5dYO3DQgP7) |
| `T-2-2-010.png` | 레드플레이스 | 2-2 | 패들렛 [숲속봄바람](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/mDRxWBKxX54yajb1) |
| `T-2-2-011.png` | DJT house | 2-2 | 패들렛 [20211 손하음](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/zV61Q6EyeqK1aO98) |
| `T-2-2-014.png` | 마음 온도 180도 | 2-2 | 패들렛 [하헌재](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/AL83Wzv31NvKW0Pg) |
| `T-2-2-015.png` | 소복소복 | 2-2 | 패들렛 [햇살너울](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/LNV1Q7K5oVMjQmq3) |
| `T-2-2-017.png` | 민주주의세상 | 2-2 | 패들렛 [달빛마중](https://padlet.com/rollers765/2-2-s025u3pff6dfqy36trzl/wish/x5A7arRp8vA5awr6) |
| `T-2-2-018.png` | SB company | 2-2 | 보고서 시트 `1opLWb16fYcgua6cgbmFNK1jXGuW8jIiu` |
| `T-2-3-004.png` | 더파 | 2-3 | 패들렛 [더파](https://padlet.com/rollers765/2-3-s025u3q47crwwlui8nd3/wish/BJkrQA17VJB4QEge) |
| `T-2-3-005.png` | 일정콕 | 2-3 | 보고서 시트 `1guaXqgRcAmkguBU1S26c2i3DMxLuvBo-` |
| `T-2-3-007.png` | 버디웨이 (BUDDYWAY) | 2-3 | 패들렛 [봄햇빛나루](https://padlet.com/rollers765/2-3-s025u3q47crwwlui8nd3/wish/4b3zaM69dp0rQ2j7) |
| `T-2-3-010.png` | 이로움 | 2-3 | 패들렛 [이로움](https://padlet.com/rollers765/2-3-s025u3q47crwwlui8nd3/wish/R7dXadKkjlx1W6bl) |
| `T-2-3-011.png` | 짐프리 | 2-3 | 보고서 시트 `1WIu_i-iBluqBTDxMNPdd1SsSLCc6xEk1` |
| `T-2-3-012.png` | SOP | 2-3 | 패들렛 [20313](https://padlet.com/rollers765/2-3-s025u3q47crwwlui8nd3/wish/KxJvagRwgAYlWAg0) |
| `T-2-3-013.png` | Queen Girl | 2-3 | 보고서 시트 `1IKUb8s6BUN6zbDw0N7yNsNGp9LsIW7jZ` |
| `T-2-3-014.png` | K-틴즈 트립 (K-Teens Trip) | 2-3 | 패들렛 [가을볕산책](https://padlet.com/rollers765/2-3-s025u3q47crwwlui8nd3/wish/MbejW1K8Rg73QNkG) |
| `T-2-3-015.png` | 시크릿 트립(Secret trip) | 2-3 | 패들렛 [시크릿 트립](https://padlet.com/rollers765/2-3-s025u3q47crwwlui8nd3/wish/j40PQD75JdVXavXB) |
| `T-2-4-002.png` | 내인생한컷 | 2-4 | 보고서 시트 `1VaUB6scHm_DHpFys8bkzt4rZ9hmud57y` |
| `T-2-4-003.png` | ㅋㅋ | 2-4 | 패들렛 [20415 전흠강](https://padlet.com/rollers765/2-4-s025u3rv0rpi43oh4o1m/wish/wKmOZ5Kx39qrazMA) |
| `T-2-4-005.png` | 시점 | 2-4 | 보고서 시트 `1M_5pONZismpgcOPzB-sh6zMUJI3QyU-K` |
| `T-2-4-006.png` | Star | 2-4 | 패들렛 [바람꽃여울](https://padlet.com/rollers765/2-4-s025u3rv0rpi43oh4o1m/wish/v3w8ZwxKjplgWN52) |
| `T-2-4-007.png` | 무드인티 [mood in tea] | 2-4 | 보고서 시트 `1JzfwuTXi73I4nv60zWPNtND9nrKfNfIV` |
| `T-2-4-008.png` | 램덤다이스 | 2-4 | 패들렛 [꽃그림자](https://padlet.com/rollers765/2-4-s025u3rv0rpi43oh4o1m/wish/zV61Q6EygxAAaO98) |
| `T-2-4-009.png` | ONDA(on-demand) | 2-4 | 패들렛 [20413 은이재](https://padlet.com/rollers765/2-4-s025u3rv0rpi43oh4o1m/wish/zV61Q6Ey5KMGaO98) |
| `T-2-4-010.png` | BSD(Bluetooth showerhead) | 2-4 | 패들렛 [최민규](https://padlet.com/rollers765/2-4-s025u3rv0rpi43oh4o1m/wish/9kmlZV2P9ognZpgV) |
| `T-2-4-011.png` | TINY TRIP | 2-4 | 패들렛 [20403 길준수](https://padlet.com/rollers765/2-4-s025u3rv0rpi43oh4o1m/wish/E1P8aXrXAAV5ZwA9) |
| `T-2-4-012.png` | 프레임인 | 2-4 | 패들렛 [20408 박은빈](https://padlet.com/rollers765/2-4-s025u3rv0rpi43oh4o1m/wish/jpoxajRpVxk4abPE) |
| `T-2-4-013.png` | 레드빅 딜러 | 2-4 | 패들렛 [강민기](https://padlet.com/rollers765/2-4-s025u3rv0rpi43oh4o1m/wish/MbejW1K8kd0AQNkG) |
| `T-2-4-014.png` | 한입배송 | 2-4 | 패들렛 [정명현](https://padlet.com/rollers765/2-4-s025u3rv0rpi43oh4o1m/wish/4b3zaM69ojxkQ2j7) |

### 인포그래픽 미제출 (상장 팀)

| 팀 ID | 회사 | 반 | 상황 |
| --- | --- | --- | --- |
| `T-2-4-001` | 골목소리 | 2-4 | 20400 이순환(교사 확인용 모둠). 패들렛 게시물 없음, `파일` 탭 첨부도 전부 삭제됨 |
| `T-2-4-004` | 모아(MOA) | 2-4 | 패들렛 게시물 없음. `파일` 탭에는 로고 스케치와 옷차림 예시 이미지(`IMG_0900`)만 있고 인포그래픽 없음 |

### 참고 (상장 목록에 없는 파일)

- `T-2-1-003.png`(Masterpiece 냉장고), `T-2-1-011.png`(자리탁ZR) — 2026-12-02 등록본. 현재 `invest_board` 2-1반 상장 9팀에는 없지만 지난 등록분이라 파일은 그대로 두었습니다. 다시 상장되면 자동으로 표시됩니다.

2-2·2-3·2-4반도 같은 코드가 공통 적용되므로, 학생이 보고서에 인포그래픽을 올리고 그 파일을 이 폴더에 `{teamId}.png`로 넣으면 자동으로 카드에 나타납니다.
