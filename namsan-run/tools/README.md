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
