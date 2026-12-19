# DJ서광비트Gem · 서광오락실 13번

서울관광고등학교 서광오락실의 13번째 게임 **「DJ서광비트Gem」**입니다.
DJMAX RESPECT V 스타일의 **세로형(portrait) 4B / 5B / 6B + SIDE TRACK 리듬게임**으로,
모바일 터치와 PC 키보드를 모두 지원합니다.

> 개인 비영리 프로젝트이며 서울관광고등학교 공식 서비스가 아닙니다.
> **학생용 비공개 테스트용**으로 `noindex, nofollow`가 설정되어 있고, 오락실 로비(`arcade/index.html`)에는 노출되지 않습니다.

## 플레이 방법

| 모드 | 레인 키 (기본) | SIDE 키 |
|---|---|---|
| 4B | `D` `F` `J` `K` | `Shift`(좌) / `Shift`(우) |
| 5B | `D` `F` `G` `J` `K` | `Shift`(좌) / `Shift`(우) |
| 6B | `S` `D` `F` `J` `K` `L` | `Shift`(좌) / `Shift`(우) |

- 모바일: 하단 터치 패드(`L SIDE` + 레인 + `R SIDE`)를 누르거나, 세로 기어를 직접 터치해도 판정됩니다. 멀티터치 지원.
- `Esc`(모바일 ⏸): 일시정지. 재개하면 FEVER가 해제됩니다.

## 게임 규칙 (DJMAX RESPECT V 풍)

- **판정**: `MAX 100%`(±41.6ms) → `MAX 90%` → … → `MAX 10%` → `MAX 1%`(±190ms) → `BREAK`. 90% 이하부터 `FAST`/`SLOW` 표시.
- **롱노트**: 시작·끝 2회 판정. 끝을 MAX 10% 창 안에 떼면 시작 판정 유지, 일찍 떼면 BREAK, 계속 누르면 MAX 1%.
- **SIDE TRACK**: 기어 절반을 덮는 시안색 롱노트. 시작 1.2초 전 경고등이 깜빡입니다. 놓치거나 중간에 놓아도 **BREAK가 아니라 MAX 1%**(콤보 유지, 점수만 손해).
- **RATE** = 판정값 평균(100…1, BREAK 0). **SCORE** = RATE × 10,000 → **1,000,000점 만점**.
- **FEVER**: MAX 60% 이상 판정에서 게이지가 차오름 → 발동 시 콤보 배율 **×2 → ×3 → ×4 → ×5**. BREAK·일시정지 시 해제. 점수에는 영향 없음.
- **랭크**: RATE 97%↑ `S`, 90%↑ `A`, 80%↑ `B`, 그 외 `C`. BREAK 0이면 `M`(MAX COMBO), 전 판정 100%이면 `P`(PERFECT PLAY).
- **기록**: 기기(`localStorage`, 키 `dj_seogwang_gem_v1`)에 곡·모드·난이도별 베스트(RATE/SCORE/랭크/플레이 횟수)를 저장합니다.

## 내장 데모곡 (WebAudio 합성 · 외부 파일 없음)

| 제목 | BPM | 길이 | 차트 |
|---|---|---|---|
| GEM SIGNAL | 128 | 72초 | 4B NORMAL Lv.3 · 4B HARD Lv.6 · 5B NORMAL Lv.4 |
| PRISM RUSH | 150 | 78초 | 5B NORMAL Lv.4 · 5B HARD Lv.8 · 6B NORMAL Lv.5 |
| NEON CATHEDRAL | 168 | 84초 | 6B NORMAL Lv.5 · 6B HARD Lv.9 · 6B MAXIMUM Lv.12 |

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
  songs/sample-suno-chart.json  Suno 채보 예시
```

- 외부 라이브러리·CDN·폰트를 쓰지 않는 순수 HTML/CSS/JS이며, `file://`로 열어도 동작합니다.
- 테스트용 훅: `window.GEM_APP.getState()`, `window.GEM_APP.debug.{keyDown,keyUp,autoPlay,finish,hitAt}`.
