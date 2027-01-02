# 명소 설명의 근거 (2027-01-02 확인)

- 한강대교 1917년, 처음 걸어서 건넌 다리: https://mediahub.seoul.go.kr/archives/2005902
- 옛 서울역 1925년, 문화역서울284: https://mediahub.seoul.go.kr/archives/2018992
- 남산서울타워 탑 높이 236.7m: https://encykorea.aks.ac.kr/Article/E0028071
- 숭례문 1398년, 용산역 1900년: 국가유산청과 백과 자료로 확인(만들 때 읽음)
- 지도: Overture Maps 2026-12-16.0(ODbL), 땅 높이: Terrain Tiles(Mapzen, SRTM)
- 학교 앞에서 상도동까지(1700m 앞)의 집 높이: 지도 자료에 층수나 높이가 적힌 건물과 아파트는 그대로 두고, 적히지 않은 집 2,500여 채는 제 터 크기로만 다시 어림했다(`floors.py 1`, build_map.py 뒤에 한 번 돌린다). 전에는 옆 아파트 높이에 끌려가 실제보다 높았다
- 한강대교부터 남산까지의 집 높이도 같은 방법으로 다시 어림했다(`floors.py 2`). 용산과 서울역 둘레의 큰 터는 사무 건물로 보고 몇 층 높였다
- 한강대교에서 남산타워가 보이도록, 그 사이에 선 높은 건물 여덟 채는 실제보다 낮췄다(`node tools/sight.cjs`, floors.py 뒤에 한 번)
- 먼 산줄기와 지도 자료 바깥의 집은 어림해 그렸다(js/vista.js)
- 갈림길(2027-01-02): 「후암동 언덕길」은 지도에 있는 두텁바위로, 후암로, 소월로2길을 이었다. 굽이를 조금 더 주고, 가파른 오르막은 15%까지로 눕혔다. 「아파트 단지 안길」과 「남산 숲길」은 놀이를 위해 지어낸 길이다. 후암동 길가의 낮은 집은 `ways.py`로 더했다
- 길마다의 시간: 차 다섯 대로 재면(자동 운전) 단지 큰길 13.4초와 지름길 12.2초, 후암동 36.4초와 33.7초, 숲길 12.9초와 12.2초. 세운 차나 바위에 한 번 부딪히면 14.5초, 36.5초, 15.9초쯤이다

# 공항까지 달려 (2027-01-02 확인)

- 보라매공원, 옛 공군사관학교 자리, 1986년: https://mediahub.seoul.go.kr/archives/2001562
- 여의도공원의 둥근 기구, 최대 130m: https://mediahub.seoul.go.kr/archives/2011584
- 국회의사당 1975년, 기둥 24개: https://encykorea.aks.ac.kr/Article/E0006572
- 선유도, 1978~2000년 정수장, 2002년 공원: https://mediahub.seoul.go.kr/archives/2018093
- 하늘공원, 난지도 매립지: https://mediahub.seoul.go.kr/archives/2002175
- 방화대교 2,559m, 비행기 이착륙을 본뜬 아치: https://encykorea.aks.ac.kr/Article/E0068076
- 김포공항 1958년 국제공항: https://encykorea.aks.ac.kr/Article/E0004547
- 공항철도 2010년 전 구간 개통: https://encykorea.aks.ac.kr/Article/E0081076
- 영종대교 2000년 완공, 4,420m: https://encykorea.aks.ac.kr/Article/E0068289
- 인천국제공항 2001년 3월 29일: https://encykorea.aks.ac.kr/Article/E0068377
- 길: 실제 68km 가운데 열두 조각을 골라 줄여 이었다. 김포공항 둘레의 오른쪽으로 도는 굽이와 여의대방 지하차도의 앞쪽은 놀이를 위해 바꾸었다(tools/build_airport.py)

# 한강을 달려 (2027-01-02 확인)

- 달빛무지개분수, 양쪽 1,140m, 2008년 기네스: https://hangang.seoul.go.kr/www/contents/856.do?mid=849
- 삼성동 전시장, 1979년 3월 개관: https://www.coex.co.kr/about/history/
- 지하 광장의 책벽, 물고기 굴, 주차장은 지어낸 곳이다. 도장에도 그렇게 적었다
- 잠실 주경기장, 1984년 9월 29일 준공, 조선백자의 곡선: https://www.sidae.com/article/2025092513292336306
- 잠실의 높은 탑, 123층 555m, 2017년 4월 3일: https://www.sidae.com/article/2025040107431241735 (상표 이름은 게임에 쓰지 않는다)
- 석촌호수, 송파강의 일부: https://m.seoul.co.kr/news/2020/07/28/20200728022008
- 잠실대교 1972년 7월, 1,280m: https://encykorea.aks.ac.kr/Article/E0048183
- 뚝섬의 목마장과 나루: https://encykorea.aks.ac.kr/Article/E0017219
- 흥인지문 1869년 개축, 옹성: https://encykorea.aks.ac.kr/Article/E0028089
- 광화문 월대 2023년 복원: https://mediahub.seoul.go.kr/archives/2014810
- 남산둘레길 약 7.5km: https://mediahub.seoul.go.kr/archives/930081 (게임의 찻길은 둘레를 본뜬 것이고, 실제 둘레길은 걷는 길이다)
- 월드컵경기장 지붕, 마포나루의 황포 돛대: https://sisul.or.kr/open_content/worldcup/introduce/history.jsp
- 길: 실제 69km 가운데 이름난 조각을 골라 21.8km로 줄여 이었다(tools/build_hangang.py, hangang_lay.py, hangang_join.py). 코엑스 둘레의 지하 길과 광화문 앞 되돌기, 석촌호수 뒤의 밑으로 지나는 길은 놀이를 위해 새로 그렸다
