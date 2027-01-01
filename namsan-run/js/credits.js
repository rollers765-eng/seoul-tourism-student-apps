/* 만든 자료의 출처 */
(function(root){
'use strict';
const S='https://sketchfab.com/3d-models/',CARS=[
 ['은빛 유성','Vishnushankar Sajan','a9a33f9180eb45d8a8cf96557aea05bb'],['네모 번개','andikapratamaw','675e78311e8440d88714bd212cb7a8fb'],['추억의 꽁지차','ANdrewsss','04b1bede9039489eb7a8695e33e9e35a'],['밤마실 세단','devPilot','d677a6fb59e440a59e040a52e7585476'],['네모 도시락','karaman.arman','7287b8a91bf747be8869714c114b0a42'],['새싹 SUV','karaman.arman','98a84407998a4bc6b4dee912b289f15b'],['불도장','IsaacOldton','88092013ed914de09b58dde1b39cbc16'],['남산 제비','Martin Trafas','2b509d1bce104224b147c81757f6f43a'],['과수원 트럭','ROH3D','679354c151984747bb74310ec5af8995'],['달빛 세단','Emre Çınar','43643cf5bc26471083d66d0d3b85de4f'],['각설탕','pranav27','fa70ea228e5749c2b4951a895385b055'],['골목 대장','Martin Trafas','ac3c7013434e403e8faff87948caf422'],['달걀 한 알','PapaX007','9cc125175db746c9b5187d04c6ad52d1'],['먹구름','Nazh Design','2ca46250349c41b68fd1462ca4c6375b'],['산장 탐험대','degyuser','ca40a4552d884ad1a54cdff9b9ad25c0']];
const A=(to,href,text)=>{const a=document.createElement('a');a.href=href;a.textContent=text;a.target='_blank';a.rel='noopener noreferrer';to.append(a);return a;},P=(to,tag,text)=>{const e=document.createElement(tag);e.textContent=text;to.append(e);return e;};
function fill(to){P(to,'h3','참고한 게임');let p=P(to,'p','다른 학교 선생님이 만드신 「서라벌 GP」의 차 파일과 차 칠하는 방법을 허락받아 썼어요. ');A(p,'https://pse915.github.io/tile-battle/games/seorabeol-gp/','pse915.github.io/tile-battle/games/seorabeol-gp');
 P(to,'h3','차 모델');p=P(to,'p','스케치팹의 공개 모델이에요. 모두 ');A(p,'https://creativecommons.org/licenses/by/4.0/deed.ko','CC BY 4.0');p.append('이고, 휴대폰에 맞게 줄이고 로고와 글자를 지우고 색과 일부 바퀴를 바꿨어요. 이름은 게임 안에서만 쓰는 이름이에요.');const ul=P(to,'ul','');for(const [n,by,id] of CARS){const li=P(ul,'li','');A(li,S+id,n);li.append(' · '+by);}
 P(to,'h3','지도와 땅');p=P(to,'p','길과 건물 자리: ');A(p,'https://www.openstreetmap.org/copyright','© OpenStreetMap contributors');p.append(', ');A(p,'https://docs.overturemaps.org/attribution/','Overture Maps Foundation');p.append(' (ODbL). 땅 높이: ');A(p,'https://github.com/tilezen/joerd/blob/master/docs/attribution.md','Terrain Tiles');p.append(' (Mapzen, SRTM 자료는 미국 지질조사국).');
 P(to,'p','건물의 겉모습과 가게 이름은 지어낸 것이라 실제와 달라요.');P(to,'h3','프로그램');P(to,'p','three.js r160, meshoptimizer (MIT). 하늘, 건물, 나무, 소리는 코드로 그리고 만들었어요.');}
root.NamsanCredits={fill,CARS};
})(globalThis);
