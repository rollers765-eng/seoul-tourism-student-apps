# DJ서광비트Gem · 서광오락실 13번

서울관광고등학교 서광오락실의 13번째 게임 **「DJ서광비트Gem」**입니다.
DJMAX RESPECT V 스타일의 **세로형(portrait) 4B / 5B / 6B + SIDE TRACK 리듬게임**으로,
모바일 터치와 PC 키보드를 모두 지원합니다.

> 개인 비영리 프로젝트이며 서울관광고등학교 공식 서비스가 아닙니다.
> **학생용 비공개 테스트용**으로 `noindex, nofollow`가 설정되어 있습니다. 오락실 로비(`arcade/index.html`)에는 "출시예정" 티저 카드만 보이고, 게임으로 가는 링크는 없습니다.

## 플레이 방법

| 모드 | 레인 키 (기본) | 왼쪽 SIDE | 오른쪽 SIDE |
|---|---|---|---|
| 4B | `D` `F` `J` `K` | `D`+`F` | `J`+`K` |
| 5B | `D` `F` `G` `J` `K` | `D`+`F` | `J`+`K` |
| 6B | `S` `D` `F` `J` `K` `L` | `S`+`D` | `K`+`L` |

- **SIDE(키보드)**: 표시된 쪽 끝 두 키를 함께 눌러 유지합니다. 한 키를 먼저 누르고 있다가 다른 키를 판정 타이밍에 눌러도 됩니다(순서·간격 제한 없음). 두 키를 모두 떼면 SIDE를 놓은 것으로 봅니다.
- **모바일**: 하단 레인 패드를 누르거나 세로 기어를 직접 터치해도 판정됩니다. 멀티터치 지원. 패드 폭은 기어 폭에 맞춰져 있습니다.
- **SIDE 쉬운 입력(터치, 기본 ON)**: SIDE가 내려올 때 그쪽 끝 두 칸(기어의 파란 SIDE 바 영역) 중 **한 칸만** 눌러 유지해도 인정됩니다. 설정에서 끄면 두 손가락으로 두 칸을 함께 눌러야 합니다.
- **판정 기준점**: 탭 노트·롱노트 머리·SIDE 머리 모두 노트의 **세로 가운데**가 판정선에 닿을 때가 MAX 100%입니다.
- `Esc`(모바일 ⏸): 일시정지. 재개하면 FEVER가 해제됩니다.
- **판정 보정 도우미**: 결과 화면에 이번 판 평균 타이밍(ms, FAST/SLOW 방향)이 나오고, 평균이 15ms 이상 어긋나고 20타 이상 쳤으면 `오프셋 ±Nms 적용` 버튼으로 판정 오프셋을 바로 맞출 수 있습니다.
- **움직임 줄이기**: 기기의 '동작 줄이기' 설정이나 게임 설정의 `움직임 줄이기`를 켜면 배경 회전·반짝임이 멈춥니다.

## 게임 규칙 (DJMAX RESPECT V 풍)

- **판정**: `MAX 100%`(±41.6ms) → `MAX 90%` → … → `MAX 10%` → `MAX 1%`(±190ms) → `BREAK`. 90% 이하부터 `FAST`/`SLOW` 표시.
- **롱노트**: 시작·끝 2회 판정. 끝을 MAX 10% 창 안에 떼면 시작 판정 유지, 일찍 떼면 BREAK, 계속 누르면 MAX 1%.
- **SIDE TRACK**: 기어 절반을 덮는 시안색 롱노트. 시작 1.2초 전 경고등이 깜빡입니다. 놓치거나 중간에 놓아도 **BREAK가 아니라 MAX 1%**(콤보 유지, 점수만 손해).
- **RATE** = 판정값 평균(100…1, BREAK 0). **SCORE** = RATE × 10,000 → **1,000,000점 만점**. 플레이 중 HUD의 SCORE는 0에서 쌓여 올라가 곡이 끝나면 결과 SCORE와 같아집니다.
- **FEVER**: MAX 60% 이상 판정에서 게이지가 차오름 → 발동 시 콤보 배율 **×2 → ×3 → ×4 → ×5**. BREAK·일시정지 시 해제. 점수에는 영향 없음.
- **랭크**: RATE 97%↑ `S`, 90%↑ `A`, 80%↑ `B`, 그 외 `C`. BREAK 0이면 `M`(MAX COMBO), 전 판정 100%이면 `P`(PERFECT PLAY).
- **기록**: 기기(`localStorage`, 키 `dj_seogwang_gem_v1`)에 곡·모드·난이도별 베스트(RATE/SCORE/랭크/플레이 횟수)를 저장합니다. 기록은 쌓이기만 하고 지우거나 합치지 않습니다.
  - 저장값을 읽지 못하면 원문을 `dj_seogwang_gem_v1_backup_<시각>`에 먼저 복사하고, 복사에 실패하면 그 세션은 저장하지 않습니다. 모르는 필드는 저장할 때 그대로 둡니다.
  - SIDE 채보 규칙이 바뀌기 전 기록(키 끝에 `|pair1`이 없는 기록)은 그대로 남겨 두고, 로비에는 옛 기록과 새 기록 중 높은 쪽을 "이전 채보" 표시와 함께 보여 줍니다. 플레이 횟수는 둘을 더해 보여 줍니다. 새 판은 새 키에만 저장합니다.

## 내장 데모곡 (WebAudio 합성 · 외부 파일 없음)

| 제목 | BPM | 길이 | 차트 |
|---|---|---|---|
| GEM SIGNAL | 128 | 72초 | 4B NORMAL Lv.3 · 4B HARD Lv.6 · 5B NORMAL Lv.4 |
| PRISM RUSH | 150 | 78초 | 5B NORMAL Lv.4 · 5B HARD Lv.8 · 6B NORMAL Lv.5 |
| NEON CATHEDRAL | 168 | 84초 | 6B NORMAL Lv.5 · 6B HARD Lv.9 · 6B MAXIMUM Lv.12 |

## 추가 패키지 곡

| 제목 | 실측 BPM | 길이 | 채보 | 파일 |
|---|---:|---:|---|---:|
| 오늘의 한 잔, 오늘의 미소 | 113.4 (112.47–114.36) | 2:15.552 | 4B·5B·6B NORMAL/HARD/MAXIMUM | MP3 192 kbps · 3,253,992 bytes |
| 여행의 첫인사 | 186.4 (184.7–187.5) | 2:14.997 | 4B·5B·6B NORMAL/HARD/MAXIMUM | MP3 192 kbps · 3,247,102 bytes |

원본 음원의 구간별 박자 변화와 온셋을 분석해 절대 초 단위로 기록합니다. 표의 BPM은 표시용이며, 노트 시각은 실측 템포 및 위상을 반영합니다. 두 곡은 각 모드의 NORMAL 채보를 유지해 상위 난도를 확장하고, SIDE 2개 구간 및 롱노트를 포함해 동시 최대 두 손가락으로 연주할 수 있습니다.

## Suno AI 곡 추가 방법 (확장성)

1. **Suno에서 곡 받기** — Suno AI에서 만든 곡을 MP3(또는 WAV)로 내려받습니다.
2. **게임에 불러오기** — 로비의 `🎧 커스텀 곡` →
   - `오디오 파일`에 MP3를 고르고, 제목·아티스트·BPM을 입력합니다(파일명에 `128bpm`이 있으면 자동 인식).
   - `자동 채보 생성`을 누르면 오디오의 에너지 온셋을 분석해 **4B/5B/6B × NORMAL/HARD** 차트를 자동으로 만듭니다.
   - 이미 만든 채보 JSON이 있으면 `채보 JSON`에 함께 올리면 그 채보를 그대로 사용합니다.
3. **플레이 & 내보내기** — `이 곡 플레이`로 로비에 추가되어 바로 플레이할 수 있습니다. `채보 JSON 내보내기`로 채보를 파일로 저장해 다른 기기·친구와 공유할 수 있습니다.

> 커스텀 곡(오디오 버퍼)은 브라우저 메모리에만 유지되므로 새로고침하면 다시 불러와야 합니다. 채보 JSON은 저장해 두면 언제든 다시 올려서 쓸 수 있습니다.

### 채보 JSON 스키마 `dj-seogwang-gem.chart.v1`

```json
{
  "schema": "dj-seogwang-gem.chart.v1",
  "song": {
    "id": "suno-song-001", "title": "My Suno Song", "artist": "Suno AI",
    "bpm": 140, "durationSec": 92.5, "audio": "songs/my-song.mp3",
    "offsetMs": 0, "hue": "#b36bff"
  },
  "charts": [
    {
      "mode": "4B", "difficulty": "NORMAL", "level": 4,
      "notes": [
        { "t": 1.875, "lane": 0 },
        { "t": 3.75, "lane": 2, "hold": 0.9375 },
        { "t": 5.625, "side": "L", "hold": 1.875 }
      ]
    }
  ]
}
```

- `t`: 곡 시작 기준 초(소수). `beat`를 쓰면 `t = beat × 60 / bpm`으로 환산됩니다.
- `lane`: 0부터 시작(4B 0~3, 5B 0~4, 6B 0~5). `hold`: 초 단위 길이(생략하면 일반 노트).
- `side`: `"L"` 또는 `"R"`(이때 `lane` 없이 `hold` 필수). 사이드가 지나는 동안 같은 절반 레인에는 일반 노트를 두지 마세요.
- 예시 파일: [`songs/sample-suno-chart.json`](songs/sample-suno-chart.json)

## 파일 구조

```
dj-seogwang-gem/
  index.html   화면 마크업 · noindex
  style.css    보석(Gem) 네온 글라스 테마 · 반응형
  js/charts.js 곡 카탈로그 · 데모 채보 생성기 · Suno JSON 검증
  js/audio.js  WebAudio 데모곡 신시사이저 · 커스텀 오디오 · SFX · 온셋 검출
  js/game.js   상태기계 · 입력 · 판정 · FEVER · 캔버스 렌더 · 결과/설정/커스텀 곡
  bga.css      곡별 배경 연출(BGA) 레이어·가사 안전영역 (BGA 켤 때만 표시)
  js/bga.js    공통 BGA 엔진 — raw 오디오 시각 동기화 · Canvas 레이어 · 크로스페이드 · 30fps 상한(저사양 14fps 완화)
  js/bga-scenes.js  시범곡 2곡(먼저 인사해·첫차보다 빠른 발걸음) 잠정 컷 타임라인 · 검수 전 가사 빈 상태
  songs/sample-suno-chart.json  Suno 채보 예시
```

### BGA(배경 연출) — 1차 시범 2곡

- 「먼저 인사해」(`first-greeting-b`)·「첫차보다 빠른 발걸음」(`first-train-a`)만 곡별 배경 연출이 있습니다. 나머지 곡·커스텀 곡은 기존 배경(`#bg-canvas`)으로 동작합니다.
- 컷 경계는 BPM 마디·구간 기준의 **잠정 타임라인**(A/B/C/D)이고, 원본 가사를 대조하기 전이라 `lyricsVerified:false`·`lyrics:[]`로 **가사는 표시하지 않습니다**(비주얼만). 가사 큐 `{start,end,text}`를 검수해 넣을 때만 표시됩니다.
- 설정의 `곡별 배경 연출 (BGA)`·`검수된 가사 표시`로 각각 켜고 끌 수 있고, 배경 밝기·움직임 줄이기가 함께 반영됩니다. BGA는 `pointer-events:none`이라 터치·판정 입력에 관여하지 않습니다.
- 시각 동기화는 판정 오프셋을 뺀 `transport.time()`이 아니라 **raw 오디오 재생 시각**(`transport.time() + (song.offsetMs + effectiveOffset)/1000`)을 씁니다.

- 외부 라이브러리·CDN·폰트를 쓰지 않는 순수 HTML/CSS/JS이며, `file://`로 열어도 동작합니다.
- 테스트용 훅: `window.GEM_APP.getState()`는 항상 있습니다. `GEM_APP.debug`(keyDown·keyUp·autoPlay·complete·finish·hitAt)와 `_internal`은 주소에 `?debug=1`을 붙이거나 테스트가 `window.GEM_DEBUG = true`를 먼저 넣었을 때만 생기며, 디버그 훅을 쓴 판은 기록으로 저장하지 않습니다.
- 테스트: 저장소 루트에서 `node --test dj-seogwang-gem/tests/*.cjs`.
