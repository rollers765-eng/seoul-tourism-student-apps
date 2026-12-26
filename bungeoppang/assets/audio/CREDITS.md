# 붕어빵 타이쿤 오디오 에셋·출처

## 배경음악 — Kevin MacLeod (Incompetech)

네 곡의 MP3 원본은 각 Incompetech 공식 곡 페이지에서 내려받았으며, 음악 파일 자체는 편집하지 않았습니다. 게임은 타이틀 화면에서 첫 곡을 재생하고, 플레이 중 일차에 따라 나머지 세 곡을 사용합니다.

각 곡의 표기 문구는 Incompetech 공식 페이지의 Attribution Code를 따릅니다. 네 곡 모두 Creative Commons Attribution 4.0 International(CC BY 4.0) 라이선스입니다.

| 게임 배치 | 로컬 파일 | 곡·작곡자·공식 페이지 정보 |
| --- | --- | --- |
| 타이틀 화면 — 게임 시작 전 | `Dentaneosuchus-Hunt.mp3` | **“Dentaneosuchus Hunt” Kevin MacLeod (incompetech.com)**. 4:07, 114 bpm, ISRC USUAN2500003. [공식 곡 페이지](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN2500003) |
| 1~3일차 | `Morning.mp3` | **“Morning” Kevin MacLeod (incompetech.com)**. 2:33, 60 bpm, ISRC USUAN2300003. [공식 곡 페이지](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN2300003) |
| 4~7일차 | `Sergios-Magic-Dustbin.mp3` | **“Sergio's Magic Dustbin” Kevin MacLeod (incompetech.com)**. 2:31, 204 bpm, ISRC USUAN2300012. [공식 곡 페이지](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN2300012) |
| 8일차 이후 | `Evening.mp3` | **“Evening” Kevin MacLeod (incompetech.com)**. 3:06, 101 bpm, ISRC USUAN2300002. [공식 곡 페이지](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN2300002) |

각 곡의 전체 라이선스 표기:

> “곡 제목” Kevin MacLeod (incompetech.com)<br>
> Licensed under Creative Commons: By Attribution 4.0 License<br>
> https://creativecommons.org/licenses/by/4.0/

[CC BY 4.0 라이선스 본문](https://creativecommons.org/licenses/by/4.0/)

## 게임 효과음·손님 음성

다음 에셋은 이 게임용으로 생성한 로컬 오디오입니다. 외부 음원 URL을 호출하지 않습니다.

| 게임 동작 | 파일 |
| --- | --- |
| 반죽 붓기 | `sfx-batter-pour.mp3` |
| 철판에서 굽기(반복 재생) | `sfx-grill-sizzle.mp3` |
| 속 넣기 | `sfx-filling.mp3` |
| 철판 뒤집기 | `sfx-flip.mp3` |
| 완성된 붕어빵을 트레이에 놓기 | `sfx-place-tray.mp3` |
| 판매 대금 받기 | `sfx-sale.mp3` |
| 만족한 손님 음성 “사랑합니다” | `voice-happy.mp3` (WAV 원본도 보관) |
| 보통 만족 손님 음성 “감사합니다” | `voice-thanks.mp3` (WAV 원본도 보관) |

손님이 불만족해 떠날 때에는 대사 음성을 재생하지 않습니다. 만족도 음성은 원본 WAV에서 MP3로 변환했으며, 두 문구는 WAV 음성 인식으로 확인했습니다.

## 손님 맞이 인사·주문 음성 — 기기 음성 합성 (2026-12-24)

손님이 오면 가게 주인이 “사랑합니다. 무엇을 드릴까요?” 하고 맞이하고, 손님이 “팥 붕어빵 두 개 주세요.”처럼 주문을 말합니다. 이 음성은 녹음 파일이 아니라 학생 기기(휴대폰·PC 브라우저)에 들어 있는 한국어 음성 합성(**Web Speech API**, `speechSynthesis`)으로 그때그때 읽습니다(`js/voice.js`).

- 게임에 음성 파일을 넣지 않고 외부 음성 서버도 부르지 않습니다. 목소리는 기기마다 다릅니다(안드로이드는 대개 Google 한국어, 아이폰은 Yuna 등). 기기 제조사·브라우저가 제공하는 기능이라 따로 라이선스 표기가 필요한 파일은 없습니다.
- 한국어 목소리가 없는 기기, 음성 기능이 없는 브라우저, 설정에서 효과음이나 “손님 목소리”를 끈 경우에는 소리 없이 말풍선만 보입니다.
- 손님 종류(아이·학생·어르신 등)에 따라 목소리 높낮이와 빠르기만 조금 바꿉니다. 2026-12-25부터는 높낮이를 크게 비틀지 않고(0.88~1.22배), 기기에 자연스러운 한국어 목소리(Natural·Online·Enhanced 등)가 여럿이면 손님마다 다른 목소리를 나눠 씁니다. 가게 주인과 특별 손님은 늘 같은 목소리입니다.
- 특별 손님은 실제 선생님을 본뜬 인물이지만, 그분들의 목소리를 녹음하거나 흉내 내지 않습니다. 특별 손님은 가게 기본 목소리 그대로 말합니다.
- 손님이 몰려 앞 손님 말이 밀려 있으면 다음 손님은 말하지 않고, 일시정지·장사 마감·다른 화면으로 넘어가면 말을 멈춥니다.
- 아이폰은 무음 스위치를 켜면 음성 합성도 들리지 않을 수 있습니다.

## 장사 마감 멜로디 — 클로드 듀엣 창작 (2026-12-25)

| 게임 배치 | 로컬 파일 | 출처 |
| --- | --- | --- |
| 하루 장사가 끝난 화면(성공·마감 모두) | `closing-melody.mp3` (14초, 80kbps) | 이 게임을 위해 새로 지은 곡. 만든 코드 `closing-melody.make.py`(파이썬 숫자 계산으로 소리를 직접 만듦, 외부 음원·샘플 없음) |

- 선생님 요청은 「수고했어 오늘도」처럼 위로가 되는 마무리였지만, 그 노래는 저작권이 있는 곡이라 가락·박자·화음을 본뜨지 않고 바장조 3/4박자 자장가 느낌으로 새로 지었습니다.
- 배경음을 끈 학생에게는 들리지 않고, 다음 날을 시작하거나 타이틀로 가면 멈춥니다.

## 손님 목소리 파일 — AI 음성 합성 Supertonic 3 (2026-12-26)

**손님 목소리는 AI로 만들었어요.** 게임 설정의 손님 목소리 버튼 아래에도 같은 내용을 적어 두었습니다.

| 파일 | 내용 |
| --- | --- |
| `../voice/greet.mp3` | 가게 주인 인사 “사랑합니다. 무엇을 드릴까요?” |
| `../voice/v{손님}-{맛}-{개수}.mp3` | 손님 13종 × 맛 4가지 × 1~4개 주문 |
| `../voice/vip{특별손님}-{맛}.mp3` | 특별 손님 5명 × 맛 4가지 “○○ 붕어빵 다섯 개 부탁드려요.” |
| `../voice/lines.tsv` | 파일별 문장 목록 |
| `../voice/make_voices.py` | 만든 코드(목소리 배정·빠르기) |

- 모델: **Supertonic 3** (Supertone Inc., https://huggingface.co/Supertone/supertonic-3), 모델 라이선스 **OpenRAIL-M**. 실행 도구 `supertonic` 파이썬 패키지 1.3.1(MIT).
- 라이선스에 따라 만든 음성에 대한 권리는 Supertone이 주장하지 않으며, 사용 제한 (e)항에 따라 기계로 만든 음성임을 게임 안에 밝힙니다. 다른 사람을 흉내 내는 데 쓰지 않습니다(제한 (g)항).
- 모델에 들어 있는 기본 목소리 10종(F1~F5, M1~M5)만 썼고, 녹음으로 목소리를 복제하는 기능은 쓰지 않았습니다. 특별 손님은 실제 선생님을 본뜬 인물이지만 그분들의 목소리를 녹음하거나 흉내 내지 않았고, 일반 기본 목소리로 말합니다.
- 파일을 못 받는 기기에서는 위의 기기 음성 합성(Web Speech API)으로 같은 말을 하고, 효과음이나 손님 목소리를 끄면 아무 소리도 나지 않습니다.
