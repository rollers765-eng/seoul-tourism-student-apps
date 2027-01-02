# 서울투어레이싱; 남산까지 달려 (18번, 시험판)

학교 앞 은천로에서 남산까지 6.5km를 달리는 3D 경주. 아직 학생용으로 열지 않았다. 이어서 고칠 때는 `docs/namsan-run-handover.md`를 먼저 읽는다.

- `js/map.js` 길·건물·땅 자료(tools/build_map.py), `js/course.js` 길 셈과 명소, `js/city.js` `js/build.js` 도시, `js/sky.js` 오후→노을→밤
- `js/garage.js` 차 스무 대의 이름과 성능, `js/cars.js` 차 그리기, `cars/*-s.bin` 가벼운 것, `cars/*-l.bin` 자세한 것(고른 차만)
- `js/ghost.js` 유령차, `js/rewind.js` 되감기, `js/spots.js` 명소 도장, `js/app.js` 화면
- `js/ways.js` 갈림길 셋의 거리와 안내판. 길의 모양과 놓인 것은 `js/course.js`의 WAYS에 적는다
- `js/lib/` 17번 서광 랠리에서 가져와 다듬은 것(주행, 소리, 먼지, 불꽃)
- 시험: `node tools/test.cjs`, 완주 시간: `node tools/pace.cjs`, 길잡이 유령차: `node tools/guide.cjs`, 브라우저 점검 도구: `tools/measure.js`
- 차 줄이기: `node tools/pack-cars.cjs <서라벌 GP의 cars> cars <이름…>`. 로고 자리는 `tools/logos.json`
- 맵 셋: 남산까지(`js/map.js`), 공항까지(`js/airmap.js` `js/air.js` `js/journey.js` `js/airguide.js`), 한강을 달려(`js/hanmap.js` `js/hangang.js` `js/hanguide.js`). 공항과 한강은 `js/air.js`가 달리는 둘레만 지었다 지운다

기록은 기기에만 남는다(`namsan-run-v1`, `namsan-run-ghost-v1`). 이름, 학번, 별명을 묻지 않고 서버도 부르지 않는다.
서라벌 GP의 서버, 방, 순위 주소는 코드에 없다. 그 게임은 출처 화면에 주소만 적었다.

학생용에 올리기 전에: 실제 차를 본뜬 모델을 그대로 둘지 선생님께 여쭙는다.

명소 설명의 근거는 `tools/README.md`.
