# SeoulTourRacing

Open the student game at https://rollers765-eng.github.io/seoul-tourism-student-apps/str/ or serve this directory with `python -m http.server 8000`. No login or CDN is required for driving. The garage and camera preferences are stored on the current device. Public lap records use the independent str6 namespace of the arcade D1 Worker. Public score registration is restricted to the deployed Pages origin. Localhost still supports practice.

The three rush-hour landmarks and school buildings are original miniatures. The campus route, gym placement, grades and connections are stylized. All six Korean voice clips were synthesized from text; no student recordings were used. Three.js licensing is included in vendor/three.LICENSE.txt.

## v7 학생용 패독
기본 쿠페 최고속은 46.08 km/h입니다. 단축 코스의 개인·공유 기록은 v7으로 분리하며 코스 카드에서 v6 공유 기록을 조회할 수 있습니다. 설정에서 수동 줌 4단계와 속도 연동 오토줌, 음량을 선택합니다. 로컬 실행은 game 디렉터리에서 python3 -m http.server 8000 후 localhost:8000을 여세요. 온라인 순위의 쓰기 검증은 테스트 Worker와 SQLite fixture에서 실행하세요. review/v7은 Chromium 소프트웨어 WebGL 캡처입니다.
