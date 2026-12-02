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

## 현재 등록 (2026-12-02)

| 파일 | 회사 | 반 | 원본 (Drive 파일 ID) |
| --- | --- | --- | --- |
| `T-2-1-013.png` | 빈드(Beand) | 2-1 | `1HFTq6lHae4KQc8y_YmkKn9xi1Bbyp51P` |
| `T-2-1-003.png` | Masterpiece 냉장고 | 2-1 | `131LJ5WvPdlRC87YP-eYGKhlgBMJloDEH` |
| `T-2-1-014.png` | 퍼즈(PAUSE) | 2-1 | `1Iy5oUk3IvdhEAa2szSVJJJ-aIWGLlV2h` |
| `T-2-1-011.png` | 자리탁 | 2-1 | `1XhzIw7I6uPCLAK1L4MqTl6UTiKxmO1qF` |
| `T-2-1-007.png` | Keepers | 2-1 | `17Th7Q3LGJpMk5fGUiT5RU-w6lPNkOLkZ` |
| `T-2-1-006.png` | 몽드(MONDE) | 2-1 | `1VYofPY9Y5XKWPezWth6bW8iMYagGcgHy` |
| `T-2-1-009.png` | CL오션전자 | 2-1 | `1ExPl5glLaHcmsFBxaiP5at0_WhdW-6xT` |

2-2·2-3·2-4반은 같은 코드가 공통 적용되므로, 학생이 보고서에 인포그래픽을 올리고 그 파일을 이 폴더에 `{teamId}.png`로 넣으면 자동으로 카드에 나타납니다.
