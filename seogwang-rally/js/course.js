/* 코스별 길, 지형, 건물 자리. 화면을 모르는 순수 계산. 단위 m, -z가 북쪽. */
(function(root,make){const M=make();if(typeof module==='object')module.exports=M;else root.RallyCourse=M;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const MARGIN=4,STEP=2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
// 1코스 「등교 랠리」. x, z, 길 반폭, 노면, 구간 이름
const ROUTE=[
 [372,268,8,'road','은천로'],[318,240,8,'road','은천로'],[272,212,8,'road','은천로'],[232,190,7.5,'road','정문'],[176,176,7.5,'road','정문'],
 [110,176,7.5,'brick','사랑관'],[40,171,7.5,'brick','사랑관'],[-36,173,7.5,'brick','사랑관'],[-94,158,7.5,'brick','사랑관'],[-118,114,7.5,'road','사랑관'],[-98,74,7.5,'road','소망관'],
 [-48,64,7.5,'road','소망관'],[24,66,7.5,'road','소망관'],[82,60,7.5,'road','소망관'],[108,24,7.5,'road','소망관'],[96,-22,8,'road','소망관'],
 [62,-62,11,'dirt','운동장'],[4,-82,12,'dirt','운동장'],[-62,-86,12,'dirt','운동장'],[-102,-126,12,'dirt','운동장'],[-64,-168,12,'dirt','운동장'],[4,-172,12,'dirt','운동장'],
 [74,-170,9,'dirt','체육관'],[150,-178,7.5,'road','체육관'],[210,-190,7.5,'road','체육관'],[238,-222,7.5,'road','체육관'],[214,-256,7.5,'road','체육관'],
 [150,-264,7.5,'brick','믿음관'],[70,-256,7.5,'brick','믿음관'],[-30,-262,7.5,'brick','믿음관'],[-104,-266,7.5,'brick','믿음관'],[-140,-304,8,'dirt','믿음관'],[-114,-344,8,'dirt','믿음관'],
 [-58,-353,7.5,'brick','급식실'],[-4,-353,8,'brick','급식실'],[62,-351,8,'brick','급식실'],[122,-347,8,'brick','급식실']];
const BUILDINGS=[
 {id:'sarang',name:'사랑관',x:-4.5,z:114,w:108,d:30,h:16},{id:'somang',name:'소망관',x:-4.5,z:18,w:104,d:24,h:18},
 {id:'gym',name:'이루어짐 체육관',x:166,z:-114,w:44,d:62,h:20},{id:'faith',name:'믿음관',x:-33,z:-308,w:62,d:26,h:16},
 {id:'dining',name:'급식실',x:-4,z:-393,w:64,d:28,h:13},{id:'guam',name:'구암관',x:-182,z:176,w:42,d:26,h:12}];
const base=(x,z)=>4*smooth((330-x)/200)+5*smooth((150-z)/110)+4*smooth((20-z)/70)+34*smooth((-185-z)/170);
const bell=(x,z,cx,cz,sx,sz,h)=>h*Math.exp(-(((x-cx)/sx)**2+((z-cz)/sz)**2));
// 학교 밖: 북쪽은 국사봉 능선, 남쪽은 은천로 쪽으로 낮아지는 비탈
function wild(x,z){
 const out=smooth((Math.max(Math.abs(x-40)-230,z-230,-z-405))/130);
 const hills=bell(x,z,-60,-640,260,150,70)+bell(x,z,300,-560,190,150,52)+bell(x,z,-420,-330,150,240,48)+bell(x,z,470,-190,110,160,22);
 return base(x,z)+hills+out*(Math.sin(x*.021+z*.013)*3+Math.cos(z*.027-x*.011)*3)-16*smooth((z-255)/210);
}
/* 2코스 「골목 랠리」: 은천로에서 언덕 골목을 돌아 내려오는 고리 길. 골목과 가게는 모두 가상이다. */
const ALLEY=[
 [186,148,8,'road','은천로'],[130,153,8,'road','은천로'],[60,151,8,'road','은천로'],[-20,147,8,'road','은천로'],[-96,151,8,'road','은천로'],[-146,134,7,'road','시장 골목'],
 [-160,88,6.4,'brick','시장 골목'],[-151,40,6.4,'brick','시장 골목'],[-157,-8,6.4,'brick','시장 골목'],[-130,-40,6.2,'cement','빌라 골목'],[-84,-32,6,'cement','빌라 골목'],
 [-66,10,6,'cement','빌라 골목'],[-56,50,6.2,'cement','빌라 골목'],[-16,58,6.2,'cement','고갯길'],[-2,12,6,'cement','고갯길'],[-8,-42,6,'cement','고갯길'],[12,-88,6.4,'cement','고갯길'],
 [58,-104,7,'brick','후문'],[108,-96,7,'brick','후문'],[146,-66,6.6,'brick','후문'],[150,-18,6.2,'cement','내리막 골목'],[112,18,6,'cement','내리막 골목'],
 [106,62,6,'cement','내리막 골목'],[150,84,6.2,'cement','내리막 골목'],[204,90,6.6,'road','내리막 골목'],[222,122,7.4,'road','은천로']];
const slope2=(x,z)=>25*smooth((118-z)/205)+2.5*smooth((x+40)/220);
function wild2(x,z){
 const out=smooth((Math.max(Math.abs(x-30)-250,z-210,-z-150))/140);
 return slope2(x,z)+bell(x,z,40,-420,300,150,62)+bell(x,z,-420,-240,150,200,40)+bell(x,z,470,-200,130,190,34)+out*(Math.sin(x*.021+z*.013)*2.5+Math.cos(z*.027-x*.011)*2.5)-10*smooth((z-200)/220);
}
/* 3코스 「서울 그랑프리」: 한강 북쪽에서 다리를 건너 도심, 터널, 언덕 골목을 지나 1코스의 학교로 들어간다. 다리와 도심은 모두 가상이다. */
const GRAND=[
 [40,-1552,9,'road','한강공원'],[130,-1560,9,'road','한강공원'],[220,-1548,9,'road','한강공원'],[320,-1562,9,'road','한강공원'],[430,-1558,9,'road','한강공원'],[530,-1552,9,'road','한강공원'],[590,-1520,9,'road','한강공원'],
 [606,-1455,9,'road','서광대교'],[607,-1380,9,'road','서광대교'],[607,-1300,9,'road','서광대교'],[607,-1220,9,'road','서광대교'],[606,-1150,9,'road','도심'],
 [604,-1070,9,'road','도심'],[612,-1000,9,'road','도심'],[660,-952,9,'road','도심'],[735,-945,9,'road','도심'],[805,-940,9,'road','도심'],[852,-896,9,'road','도심'],[856,-826,9,'road','도심'],
 [842,-756,9,'road','도심'],[788,-716,9,'road','도심'],[712,-712,9,'road','도심'],[640,-698,9,'road','도심'],[602,-646,9,'road','도심'],[614,-580,9,'road','도심'],[668,-540,9,'road','도심'],[742,-536,9,'road','도심'],[812,-528,9,'road','도심'],
 [858,-486,8.6,'road','도심'],[868,-424,8.4,'road','서광터널'],[866,-352,8.4,'road','서광터널'],[860,-284,8,'road','서광터널'],
 [840,-226,6.8,'cement','빌라 골목'],[786,-204,6.4,'cement','빌라 골목'],[728,-206,6.4,'cement','빌라 골목'],[684,-170,6.4,'cement','빌라 골목'],[690,-116,6.4,'cement','고갯길'],[740,-84,6.4,'brick','고갯길'],
 [792,-52,6.4,'brick','고갯길'],[796,4,6.4,'cement','고갯길'],[748,38,6.4,'cement','내리막 골목'],[684,34,6.4,'cement','내리막 골목'],[634,62,6.4,'cement','내리막 골목'],[624,120,6.6,'cement','내리막 골목'],
 [616,182,7.4,'road','은천로'],[568,230,8,'road','은천로'],[500,252,8,'road','은천로'],[436,268,8,'road','은천로'],...ROUTE];
const RIVER=[-1492,-1176]; // 강의 북쪽·남쪽 물가 z
const cityland=(x,z)=>3+24*Math.exp(-(((x-742)/105)**2+((z+72)/125)**2));
const cityside=(x,z)=>Math.max(smooth((x-410)/140),smooth((-700-z)/240));
const ground3=(x,z)=>mix(base(x,z),cityland(x,z),cityside(x,z))+8*Math.exp(-(((z+1334)/112)**2));
function wild3(x,z){
 const river=17*smooth((z-RIVER[0])/24)*smooth((RIVER[1]-z)/24),tunnel=25*smooth((250-Math.abs(x-880))/110)*smooth((-262-z)/16)*smooth((z+452)/16);
 const c=cityland(x,z)-river+tunnel+bell(x,z,1080,-60,120,240,40)+bell(x,z,330,-1000,170,120,30)+40*smooth((-1720-z)/260)+Math.sin(x*.021+z*.013)*.5*smooth((x-960)/60);
 return mix(wild(x,z),c,cityside(x,z));
}
/* 보너스 「꿈결 초원」: 점심시간에 꾼 꿈속 들판. 꽃바다, 풍차 언덕, 버섯 숲을 돌아 호수 위 무지개 다리와 별빛 여울을 건넌다 */
const MEADOW=[
 [-226,206,9,'dirt','꽃바다'],[-150,212,9,'dirt','꽃바다'],[-70,206,9,'dirt','꽃바다'],[10,210,9,'dirt','꽃바다'],[92,202,9,'dirt','꽃바다'],[164,180,9,'dirt','풍차 언덕'],
 [204,126,8.5,'dirt','풍차 언덕'],[186,62,8.5,'dirt','풍차 언덕'],[206,2,8.5,'dirt','풍차 언덕'],[266,-40,8.5,'dirt','풍차 언덕'],[282,-108,8.5,'dirt','버섯 숲'],[236,-160,8.5,'dirt','버섯 숲'],
 [168,-150,8.5,'dirt','버섯 숲'],[112,-178,8.5,'dirt','버섯 숲'],[74,-234,8.5,'dirt','버섯 숲'],[8,-262,8.8,'dirt','버섯 숲'],[-60,-248,9,'road','무지개 다리'],
 [-116,-204,9,'road','무지개 다리'],[-162,-148,9,'road','무지개 다리'],[-206,-92,9,'road','무지개 다리'],[-240,-32,9,'dirt','별빛 여울'],[-222,34,9,'dirt','별빛 여울'],[-252,92,9,'dirt','별빛 여울'],[-276,156,9,'dirt','꽃바다']];
const LAKE=[-138,-172,128,-5]; // 호수 가운데 x, z, 반지름, 물 높이
const field=(x,z)=>4+bell(x,z,232,10,120,120,24)+bell(x,z,150,-240,130,90,7)+bell(x,z,-150,120,150,90,-2);
const brook=(x,z)=>-2.4*Math.exp(-(((z-22)/15)**2))*smooth((120-Math.abs(x+236))/40); // 별빛 여울: 길을 가로지르는 얕은 물길
const field4=(x,z)=>field(x,z)+bell(x,z,-138,-172,74,74,12)+brook(x,z);
function wild4(x,z){
 const far=smooth((Math.hypot(x-10,z+20)-330)/190),lake=(field(x,z)-LAKE[3]+7)*smooth((LAKE[2]+14-Math.hypot(x-LAKE[0],z-LAKE[1]))/34);
 return field(x,z)-lake+brook(x,z)+bell(x,z,20,20,90,80,9)+Math.sin(x*.031+z*.017)*1.3+Math.cos(z*.037-x*.013)*1.3+far*(30+16*Math.sin(x*.012+1)*Math.cos(z*.011)+7*Math.sin(x*.027-z*.021));
}
/* 4코스 「구름 공항」: 구름 위에 뜬 공항을 한 바퀴 둘러본다. 넓은 활주로와 주차장, 좁은 수하물 처리장과 비행기 사이를 번갈아 지난다.
   분위기는 인천공항에서 따왔지만 이름, 비행기, 간판은 모두 지어낸 것이다 */
const SKYPORT=[
 [-175,262,14,'road','활주로'],[-92,264,14,'road','활주로'],[-9,264,14,'road','활주로'],[74,264,14,'road','활주로'],[156,262,14,'road','활주로'],
 [236,252,11,'road','유도로'],[287,214,8.5,'road','유도로'],[276,164,8,'road','유도로'],
 [228,146,8,'cement','계류장'],[175,162,8,'cement','계류장'],[105,118,7.5,'cement','계류장'],[35,162,7.5,'cement','계류장'],[-35,118,7.5,'cement','계류장'],[-105,158,8,'cement','계류장'],
 [-171,146,7,'cement','수하물 처리장'],[-208,96,6.4,'cement','수하물 처리장'],[-190,48,6.4,'cement','수하물 처리장'],[-208,0,6.4,'cement','수하물 처리장'],[-178,-42,6.8,'cement','수하물 처리장'],
 [-120,-52,9.5,'brick','출발층'],[-46,-46,9.5,'brick','출발층'],[28,-46,9.5,'brick','출발층'],[101,-54,10,'brick','출발층'],
 [171,-50,13,'road','주차장'],[236,-66,13,'road','주차장'],[276,-116,12,'road','주차장'],[267,-178,9,'dirt','구름 언덕'],[213,-214,9,'dirt','구름 언덕'],[149,-200,9,'dirt','구름 언덕'],
 [83,-220,9,'road','하늘 대교'],[9,-236,9,'road','하늘 대교'],[-64,-236,9,'road','하늘 대교'],[-138,-222,9,'road','하늘 대교'],
 [-221,-190,9,'road','공항로'],[-276,-140,8.5,'road','공항로'],[-291,-92,8.5,'road','공항로'],[-292,-30,8.5,'road','지하차도'],[-292,30,8.5,'road','지하차도'],[-291,92,8.5,'road','공항로'],[-287,150,9,'road','공항로'],[-267,214,11,'road','공항로'],[-226,250,13,'road','활주로']];
const upland=(x,z)=>40+bell(x,z,235,-205,95,70,13)+bell(x,z,-18,-48,120,26,3),ground5=(x,z)=>upland(x,z)-bell(x,z,-292,0,60,150,11.5);
// 섬 밖과 다리 밑은 구름바다다. 지하차도 위로는 땅이 그대로 이어진다
const isle=(x,z)=>1-Math.max(smooth((Math.hypot((x+4)/400,(z-25)/340)-1)/.12),smooth((132-Math.abs(x+28))/30)*smooth((-150-z)/26));
const wild5=(x,z)=>mix(4+Math.sin(x*.023+z*.011)*3+Math.cos(z*.031-x*.013)*3,upland(x,z),isle(x,z));
/* 5코스 「왔다가게」: 장난감만큼 작아진 차로 학교 매점 안을 달린다. 과자와 음료 이름은 모두 지어낸 것이다 */
const STORE=[[-150,212,13,'brick','매점 앞 줄'],[-70,216,13,'brick','매점 앞 줄'],[10,216,13,'brick','매점 앞 줄'],[90,212,12,'brick','매점 앞 줄'],
[166,188,9,'cement','과자 진열대'],[194,136,7,'cement','과자 진열대'],[166,88,6.6,'cement','과자 진열대'],[192,38,6.6,'cement','과자 진열대'],[232,-4,7.4,'cement','과자 진열대'],
[258,-58,9,'dirt','아이스크림 냉동고'],[236,-116,10.5,'dirt','아이스크림 냉동고'],[178,-146,10.5,'dirt','아이스크림 냉동고'],
[118,-122,8.4,'road','젤리 고개'],[95,-66,8.5,'road','젤리 고개'],[53,-18,10.5,'road','젤리 고개'],[8,-54,8.5,'road','젤리 고개'],[-4,-114,8.4,'road','젤리 고개'],[-40,-162,8.6,'road','젤리 고개'],
[-100,-176,9,'road','빨대 다리'],[-166,-166,9,'road','빨대 다리'],[-226,-134,9,'road','빨대 다리'],
[-262,-80,9,'cement','컵라면 온천'],[-244,-22,9,'cement','컵라면 온천'],[-190,8,9,'cement','컵라면 온천'],
[-128,-6,12,'road','계산대 광장'],[-72,28,13.5,'road','계산대 광장'],[-78,86,13.5,'road','계산대 광장'],[-134,108,11,'road','계산대 광장'],
[-196,98,8.5,'road','영수증 터널'],[-252,118,8.5,'road','영수증 터널'],[-268,172,9,'road','영수증 터널'],[-222,208,11,'brick','매점 앞 줄']];
const shelf=(x,z)=>30+bell(x,z,52,-70,80,90,24)-bell(x,z,-250,-50,60,60,4);
// 콜라 강: 빨대 다리 밑을 가로질러 안쪽 웅덩이에서 끝난다
const cola=(x,z)=>13*smooth((48-Math.abs((z+164)*.316-(x+163)*.95))/18)*smooth((64-(x+163)*.316-(z+164)*.95)/26);
/* 6코스 「제주 바람길」: 북쪽 바닷가에서 돌담 마을, 삼나무 숲, 오름을 지나 남쪽 절벽 해안으로 내려와 일출봉을 보며 끝난다.
   제주에서 따온 풍경을 6km로 줄여 이은 가상의 랠리 전용 도로다. 여섯째 값은 길의 높이 */
const JEJU=[
 [-860,-862,5.8,'road','바람의 출발선',10],[-770,-864,5.8,'road','바람의 출발선',10],[-680,-862,5.8,'road','바람의 출발선',10],[-600,-866,5.8,'road','바람의 출발선',9],
 [-510,-880,5.2,'dirt','모래 해변길',7],[-420,-888,5.2,'dirt','모래 해변길',6],[-335,-884,5.2,'dirt','모래 해변길',6],[-270,-880,5.2,'dirt','모래 해변길',7],
 [-215,-874,4.3,'cement','검은 돌담길',8],[-125,-868,4.3,'brick','검은 돌담길',10],[-45,-836,4.3,'brick','검은 돌담길',12],[26,-800,4.3,'brick','검은 돌담길',14],[84,-744,4.3,'road','검은 돌담길',15],[102,-676,4.3,'brick','검은 돌담길',17],[62,-620,4.3,'brick','검은 돌담길',18],
 [94,-564,4.3,'cement','귤나무밭 길',20],[160,-538,4.3,'cement','귤나무밭 길',22],[192,-478,4.3,'cement','귤나무밭 길',24],[152,-424,4.3,'cement','귤나무밭 길',26],[84,-408,4.3,'cement','귤나무밭 길',29],[36,-362,4.3,'cement','귤나무밭 길',31],[-16,-318,4.3,'cement','귤나무밭 길',33],
 [-80,-304,4.7,'dirt','삼나무 터널',35],[-126,-352,4.7,'dirt','삼나무 터널',37],[-196,-334,4.7,'dirt','삼나무 터널',39],[-256,-370,4.7,'dirt','삼나무 터널',41],[-316,-326,4.7,'dirt','삼나무 터널',43],[-306,-252,4.7,'dirt','삼나무 터널',45],[-238,-214,4.7,'dirt','삼나무 터널',47],[-168,-188,4.7,'dirt','삼나무 터널',49],[-150,-116,4.7,'dirt','삼나무 터널',51],[-206,-66,4.7,'dirt','삼나무 터널',53],[-272,-94,4.7,'dirt','삼나무 터널',55],[-332,-116,4.7,'dirt','삼나무 터널',58],[-384,-166,4.7,'dirt','삼나무 터널',62],
 [-446,-206,4.8,'dirt','한라산 눈길',66],[-520,-216,4.8,'dirt','한라산 눈길',71],[-600,-212,4.8,'dirt','한라산 눈길',77],[-658,-213,4.8,'dirt','한라산 눈길',81],[-688,-202,4.8,'dirt','한라산 눈길',83],[-700,-180,4.8,'dirt','한라산 눈길',85],[-688,-158,4.8,'dirt','한라산 눈길',87],[-658,-147,4.8,'dirt','한라산 눈길',89],[-590,-151,4.8,'dirt','한라산 눈길',94],[-528,-149,4.8,'dirt','한라산 눈길',99],[-498,-139,4.8,'dirt','한라산 눈길',101],[-487,-116,4.8,'dirt','한라산 눈길',103],[-498,-93,4.8,'dirt','한라산 눈길',105],[-528,-83,4.8,'dirt','한라산 눈길',107],[-590,-87,4.8,'dirt','한라산 눈길',112],[-658,-83,4.8,'dirt','한라산 눈길',117],[-688,-72,4.8,'dirt','한라산 눈길',119],[-700,-50,4.8,'dirt','한라산 눈길',121],[-688,-28,4.8,'dirt','한라산 눈길',123],[-658,-17,4.8,'dirt','한라산 눈길',125],[-590,-21,4.8,'dirt','한라산 눈길',130],[-520,-15,4.8,'dirt','한라산 눈길',135],[-468,0,4.8,'dirt','한라산 눈길',138],
 [-444,40,4.8,'dirt','바람의 오름',137],[-452,114,4.8,'dirt','바람의 오름',134],[-414,172,4.8,'dirt','바람의 오름',131],[-346,190,4.8,'road','바람의 오름',128],[-276,176,4.8,'road','바람의 오름',125],[-206,164,4.8,'road','바람의 오름',122],[-146,180,4.8,'road','바람의 오름',119],[-124,228,4.8,'road','바람의 오름',116],[-160,270,4.8,'road','바람의 오름',113],[-230,274,4.8,'road','바람의 오름',110],[-300,278,4.8,'road','바람의 오름',107],[-342,314,4.8,'road','바람의 오름',104],[-326,362,4.8,'road','바람의 오름',101],[-264,382,4.8,'road','바람의 오름',99],[-190,370,4.8,'road','바람의 오름',98],[-112,366,4.8,'road','바람의 오름',93],
 [-32,372,4.8,'road','하늘 폭포길',86],[46,360,4.8,'road','하늘 폭포길',80],[112,298,4.8,'road','하늘 폭포길',73],[200,280,4.8,'road','하늘 폭포길',66],[268,330,4.8,'road','하늘 폭포길',59],
 [338,382,4.9,'cement','검은 바위 해안',51],[430,382,4.9,'cement','검은 바위 해안',44],[502,352,4.9,'cement','검은 바위 해안',38],[578,322,4.9,'road','검은 바위 해안',32],[652,336,4.9,'road','검은 바위 해안',27],[732,380,4.9,'road','검은 바위 해안',22],[812,350,4.9,'road','검은 바위 해안',18],[862,288,4.9,'road','검은 바위 해안',15],
 [880,208,5,'brick','현무암 해안도로',11],[874,128,5,'brick','현무암 해안도로',8],[874,44,5,'brick','현무암 해안도로',8],[882,-38,5,'brick','현무암 해안도로',8],
 [886,-124,5.6,'road','일출봉 앞길',9],[882,-212,5.6,'road','일출봉 앞길',10],[880,-300,5.6,'road','일출봉 앞길',11],[880,-390,5.6,'road','일출봉 앞길',12],[880,-480,5.6,'road','일출봉 앞길',12],[880,-560,5.6,'road','일출봉 앞길',12],[880,-630,5.6,'road','일출봉 앞길',12]];
// 길가 높이를 거리로 섞어 펴면 산비탈이 된다. 가까운 길일수록 크게 친다
const jejuland=(x,z)=>{let s=0,n=0;for(const p of JEJU){const w=1/(1+((p[0]-x)**2+(p[1]-z)**2)/3200)**3;s+=w*p[5];n+=w;}return s/n;};
// 바다까지의 거리. 양수면 바다. 북쪽은 모래밭, 남쪽은 절벽, 동쪽은 검은 바위. 남쪽은 만이 파이고 그 건너에 주상절리 곶이 나와, 달리면서 절벽과 바다가 앞에 보인다
const shore=(x,z)=>{// neck: 일출봉으로 이어지는 땅
 const n=-z-918-8*Math.sin(x*.013)-5*Math.sin(x*.031+1),e=x-922-7*Math.sin(z*.017)+15*smooth((z+110)/60)*smooth((270-z)/60),s=z-424-900*smooth((330-x)/330)-8*Math.sin(x*.027)+60*Math.exp(-(((x-575)/75)**2))+40*Math.exp(-(((x-655)/34)**2))-140*Math.exp(-(((x-735)/56)**2)),neck=Math.abs(x-900)<140?smooth((140-Math.abs(x-900))/90)*smooth((z+960)/40)*60:0;return Math.max(n-neck,e,s);};
const OREUM=[[-690,120,130,120,78],[-560,420,130,120,66],[-60,40,95,85,36],[-10,535,140,80,38],[150,150,92,80,38],[360,170,100,80,34],[560,120,110,95,42],[-620,-390,150,100,34],[-430,-520,120,95,34],[380,-260,130,100,38],[620,-240,110,100,34],[430,-620,120,80,26],[-240,580,180,95,58],[736,488,56,54,36]];
// 하늘 폭포: 물이 떨어지는 자리, 절벽이 보는 쪽, 웅덩이 바닥 높이
const FALLS={x:172,z:222,fx:-.6,fz:.8,y:68,top:40};
function wild6(x,z){
 let h;const s=shore(x,z),far=smooth((-x-650)/260)*30+smooth((z-470)/200)*26*(1-smooth((x-420)/120)),land=jejuland(x,z)+OREUM.reduce((a,o)=>a+bell(x,z,...o),0)+far+Math.sin(x*.031+z*.017)*1.1+Math.cos(z*.037-x*.013)*1.1,cliff=z>250?14:34;h=land;
 const u=(x-FALLS.x)*FALLS.fx+(z-FALLS.z)*FALLS.fz,v=(x-FALLS.x)*FALLS.fz-(z-FALLS.z)*FALLS.fx,side=1-smooth((Math.abs(v)-46)/26);
 const top=mix(h,Math.max(h,FALLS.y+FALLS.top),side*(1-smooth((-u-30)/60))),bowl=mix(h,FALLS.y-1.5,side*(1-smooth((u-55)/50)));if(side>0)h=mix(top,bowl,smooth((u+12)/6));
 if(z>250)h*=1-.5*smooth((s+44)/26)*smooth((x-400)/60); // 만 쪽으로 낮아져 길에서 물이 내려다보인다
 return mix(h,-7,smooth((s+cliff)/cliff*.8))-6*smooth(s/90);
}
const DEFS=[
 {id:'school',name:'등교 랠리',pace:[64.7, 60.7, 57.2, 55.3, 52.6, 50.7, 48.9, 46.5, 44.4],route:ROUTE,margin:MARGIN,passes:70,ground:base,wild,buildings:BUILDINGS,humps:[[8,172,1.5,10],[20,-259,1.7,10]],start:92,show:101,laps:1,finishAt:[-4,-353],goal:'급식실',cheer:/정문|운동장|급식실/,shown:'정문 → 운동장 → 급식실'},
 {id:'alley',name:'골목 랠리',route:ALLEY,margin:1.6,passes:42,ground:slope2,wild:wild2,buildings:[{id:'back',name:'후문 교사',x:76,z:-150,w:92,d:24,h:16}],humps:[[-5,-30,1.1,9],[150,-30,1.2,9]],start:88,show:97,laps:2,pace:[99.1, 93.5, 88.7, 84.6, 81.4, 78.5, 75.6, 71.8, 68.6],goal:'결승선',cheer:/은천로|시장|후문/,shown:'은천로 → 시장 → 후문 · 2바퀴'},
 {id:'grand',name:'서울 그랑프리',pace:[161.4, 151.2, 142.9, 136.5, 130, 125.1, 120.2, 114.2, 109],route:GRAND,margin:2.4,passes:60,ground:ground3,wild:wild3,free:/서광대교|서광터널/,buildings:BUILDINGS,humps:[[606,-1158,1.3,11],[720,-712,1,9],[770,-68,1.2,9],[8,172,1.5,10],[20,-259,1.7,10]],start:92,show:101,laps:1,finishAt:[-4,-353],goal:'급식실',cheer:/한강공원|도심|정문|운동장|급식실/,shown:'한강 → 도심 → 골목 → 학교'},
 {id:'meadow',name:'꿈결 초원',bonus:true,pace:[116, 109, 103.7, 99.2, 95.3, 92.1, 88.8, 84.9, 81.4],route:MEADOW,margin:3,passes:46,ground:field4,wild:wild4,free:/무지개 다리/,ford:1.95,buildings:[],humps:[[196,92,1.4,9],[240,-24,1.5,10],[130,-166,1.2,9],[-262,122,1.3,9]],start:88,show:97,laps:2,goal:'결승선',cheer:/꽃바다|풍차|무지개/,shown:'꽃바다 → 풍차 언덕 → 무지개 다리 · 2바퀴'},
 // local: 온라인 순위가 아직 없어 기록을 기기에만 남긴다. cloud: 흙길 자리가 구름길이다
 {id:'skyport',name:'구름 공항',cloud:true,rival:{ref:3,k:.002,up:1.18,down:.86},pace:[172.7, 162, 153.3, 146.4, 139.9, 134.7, 129.6, 123.5, 118],route:SKYPORT,margin:3,passes:44,ground:ground5,wild:wild5,free:/하늘 대교|지하차도/,buildings:[{id:'hall',name:'터미널',x:30,z:38,w:262,d:68,h:22},{id:'tower',name:'관제탑',x:222,z:204,w:20,d:20,h:58}],humps:[[213,-214,1.6,9],[9,-236,1.5,12],[-288,140,1.3,9],[196,-54,1.4,9]],start:88,show:97,laps:2,goal:'결승선',cheer:/활주로|계류장|출발층/,shown:'활주로 → 계류장 → 하늘 대교 · 2바퀴'},
 {id:'store',name:'왔다가게',cloud:true,rival:{ref:3,k:.002,up:1.18,down:.86},pace:[144.5, 135.3, 128.1, 123, 118.2, 113.9, 110.3, 105.6, 101.3],route:STORE,margin:3,passes:44,ground:shelf,wild:(x,z)=>shelf(x,z)-cola(x,z),free:/빨대 다리/,ford:26.6,buildings:[{id:'shop',name:'매점',x:28,z:142,w:104,d:34,h:44}],humps:[[236,-116,1.55,6.8],[92,-66,1.5,9],[-166,-166,1.5,12],[-226,205,1.2,9]],start:88,show:97,laps:2,goal:'결승선',cheer:/매점 앞 줄|젤리|계산대/,shown:'과자 진열대 → 젤리 고개 → 빨대 다리 · 2바퀴'},
 // scoria: 흙길 자리가 붉은 화산송이 길이다. skins: 그 가운데 모래길과 눈길인 구간
 {id:'jeju',name:'제주 바람길',scoria:true,skins:{'모래 해변길':'sand','한라산 눈길':'snow'},rival:{ref:3,k:.002,up:1.18,down:.86},pace:[210.8, 196.9, 185.3, 175.6, 167.4, 160.4, 154.3, 146.7, 140.2],route:JEJU,margin:1.5,skirt:8,skirts:{'한라산 눈길':25},passes:34,level:500,ground:jejuland,wild:wild6,buildings:[],humps:[[-444,40,1.2,11],[-226,376,1.4,12]],start:92,show:101,laps:1,finishAt:[880,-385],goal:'일출봉',cheer:/출발선|돌담길|귤나무밭|일출봉/,shown:'해변 → 한라산 눈길 → 일출봉'}];
function makeCourse(which=0){
 const D=DEFS[which],loop=D.laps>1,route=D.route,R=route.length,pick=i=>loop?route[(i+R)%R]:route[clamp(i,0,R-1)];
 const cat=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
 const raw=[];
 for(let i=0;i<(loop?R:R-1);i++){const p=[pick(i-1),pick(i),pick(i+1),pick(i+2)];
  for(let k=0;k<40;k++){const t=k/40;raw.push([cat(p[0][0],p[1][0],p[2][0],p[3][0],t),cat(p[0][1],p[1][1],p[2][1],p[3][1],t),mix(p[1][2],p[2][2],smooth(t)),t<.5?p[1]:p[2]]);}}
 // 굽이가 꺾이지 않게 고르게 나눈 뒤 부드럽게 다듬는다. 고리 길은 끝과 처음이 정확히 만나게 간격을 맞춘다
 const even=list=>{const l0=loop?[...list,list[0]]:list,len=l0.slice(1).reduce((s,b,i)=>s+Math.hypot(b[0]-l0[i][0],b[1]-l0[i][1]),0),step=loop?len/Math.round(len/STEP):STEP,out=[];let d=0,next=0;
  for(let i=1;i<l0.length;i++){const a=l0[i-1],b=l0[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(next<=d+l&&!(loop&&next>len-step/2)){const t=(next-d)/l;out.push([mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t),b[3]]);next+=step;}d+=l;}return out;};
 let line=even(raw);const wrap=(l,i)=>loop?l[(i+l.length)%l.length]:l[clamp(i,0,l.length-1)];
 for(let k=0;k<D.passes;k++)line=line.map((p,i)=>loop||(i&&i<line.length-1)?[(wrap(line,i-1)[0]+2*p[0]+wrap(line,i+1)[0])/4,(wrap(line,i-1)[1]+2*p[1]+wrap(line,i+1)[1])/4,p[2],p[3]]:p);
 const one=even(line).map((p,i)=>({x:p[0],z:p[1],d:i*STEP,half:p[2],surface:p[3][3],name:p[3][4]})),L=one.length,W=(i,k=0)=>wrap(one,i+k);
 // 고리에서는 이웃 번호의 차이로 거리를 잰다
 const gap=(i,a,b)=>loop?(b-a)*STEP:W(i,b).d-W(i,a).d;
 one.forEach((p,i)=>{const a=W(i,-1),b=W(i,1),l=Math.hypot(b.x-a.x,b.z-a.z);p.tx=(b.x-a.x)/l;p.tz=(b.z-a.z)/l;});
 const where=(x,z)=>one.reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<Math.hypot(b.x-x,b.z-z)?a:b).d;
 const humps=D.humps.map(([x,z,h,w])=>[where(x,z),h,w]);
 one.forEach(p=>{p.h=D.ground(p.x,p.z);});
 // level: 먼 길의 오르내림을 고르게 편다
 for(let k=0;k<(D.level||0);k++){const h=one.map((p,i)=>(W(i,-1).h+2*p.h+W(i,1).h)/4);one.forEach((p,i)=>p.h=h[i]);}
 one.forEach(p=>{p.h+=humps.reduce((s,[c,h,w])=>s+h*Math.exp(-(((p.d-c)/w)**2)),0);});
 for(let k=0;k<2;k++){const h=one.map((p,i)=>(W(i,-1).h+2*p.h+W(i,1).h)/4);one.forEach((p,i)=>p.h=h[i]);}
 one.forEach((p,i)=>{const a=W(i,-1),b=W(i,1);p.slope=(b.h-a.h)/gap(i,-1,1);
  const u=W(i,-3),v=W(i,3);p.curve=-(Math.atan2(u.tz*v.tx-u.tx*v.tz,u.tx*v.tx+u.tz*v.tz))/gap(i,-3,3);}); // 오른쪽 굽이가 양수
 // 여러 바퀴는 길을 이어 편 한 줄로 다룬다. 그림은 한 바퀴(track)만 그린다
 const lap=L*STEP,total=loop?Math.ceil((D.start+lap*D.laps+90)/STEP):L-1;
 const path=loop?Array.from({length:total+1},(_,i)=>({...one[i%L],d:i*STEP})):one,track=loop?path.slice(0,L+1):path;
 const n=path.length,length=(n-1)*STEP,seen=track.length-1;
 const at=q=>{const f=clamp(q/STEP,0,n-1),i=Math.min(n-2,Math.floor(f)),t=f-i,a=path[i],b=path[i+1],m=k=>mix(a[k],b[k],t),tx=m('tx'),tz=m('tz'),l=Math.hypot(tx,tz);
  return {x:m('x'),z:m('z'),h:m('h'),d:clamp(q,0,length),tx:tx/l,tz:tz/l,half:m('half'),slope:m('slope'),curve:m('curve'),surface:(t<.5?a:b).surface,name:(t<.5?a:b).name};};
 // at(q).surface만 가볍게 묻는다. 표본을 고르는 규칙이 at과 같아야 한다
 const surfaceAt=q=>{const f=clamp(q/STEP,0,n-1),i=Math.min(n-2,Math.floor(f));return path[f-i<.5?i:i+1].surface;};
 function nearest(x,z,hint){
  let lo=0,hi=seen,stride=6;if(hint!==undefined){lo=Math.max(0,hint-14);hi=Math.min(n-1,hint+14);stride=1;}
  let best=lo,bd=Infinity;const scan=(a,b,s)=>{for(let i=a;i<=b;i+=s){const p=path[i],q=(p.x-x)**2+(p.z-z)**2;if(q<bd){bd=q;best=i;}}};
  scan(lo,hi,stride);if(stride>1)scan(Math.max(0,best-stride),Math.min(seen,best+stride),1);
  let i=Math.min(best,n-2),t=0;const proj=k=>{const a=path[k],b=path[k+1],dx=b.x-a.x,dz=b.z-a.z;return ((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz);};
  t=proj(i);if(t<0&&i>0){i--;t=proj(i);}t=clamp(t,0,1);
  const a=path[i],b=path[i+1],cx=mix(a.x,b.x,t),cz=mix(a.z,b.z,t),tx=mix(a.tx,b.tx,t),tz=mix(a.tz,b.tz,t);
  return {i:best,d:mix(a.d,b.d,t),dist:Math.hypot(x-cx,z-cz),offset:-(x-cx)*tz+(z-cz)*tx};
 }
 const pads=D.buildings.map(b=>({...b,y:D.ground(b.x,b.z)}));
 // q는 힌트 없이 구한 nearest(x,z). 이미 구했으면 넘겨 다시 찾지 않는다
 function height(x,z,q=nearest(x,z)){
  let h=D.wild(x,z);
  for(const b of pads){const e=Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w/2-3),Math.max(0,Math.abs(z-b.z)-b.d/2-3));if(e<9)h=mix(b.y,h,smooth(e/9));}
  const p=at(q.d),e=q.dist-p.half-D.margin;
  if(D.free&&D.free.test(p.name))return h; // 다리 밑 물과 터널 위 산은 길을 따라가지 않는다
  const k=D.skirts&&D.skirts[p.name]||D.skirt||14;return e<k?mix(p.h,h,smooth(e/k)):h;
 }
 // 카메라가 서는 바닥: 터널 안에서는 산이 아니라 길 높이
 const floor=(x,z)=>{const q=nearest(x,z);if(D.free){const p=at(q.d);if(D.free.test(p.name))return p.h;}return height(x,z,q);};
 return {id:D.id,index:which,floor,pace:D.pace,rival:D.rival,bonus:!!D.bonus,ford:D.ford,local:!!D.local,cloud:!!D.cloud,scoria:!!D.scoria,skins:D.skins,name:D.name,goal:D.goal,cheer:D.cheer,margin:D.margin,laps:D.laps,lap:loop?lap:length,path,track,length,start:D.start,show:D.show,finish:loop?D.start+lap*D.laps:where(...D.finishAt),buildings:pads,at,surfaceAt,nearest,height,wild:D.wild,roadHeight:q=>at(q).h};
}
return {makeCourse,DEFS,isle,shore,OREUM,FALLS,RIVER,LAKE,MARGIN,STEP,smooth,clamp,mix};
});
