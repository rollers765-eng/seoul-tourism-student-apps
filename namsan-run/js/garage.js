/* 차고: 스무 대. 이름은 모두 우리가 지었고 회사 이름과 로고는 쓰지 않는다. 원작자는 credits.js
   top 최고 속도(m/s), accel 힘, grip 접지력, engine 엔진 소리(motor.js, 차마다 하나), group 차고에서 묶는 갈래 */
(function(root,CARS){if(typeof module==='object')module.exports=CARS;else root.NamsanGarage=CARS;})(typeof globalThis==='object'?globalThis:this,[
 {id:'meteor',file:'nvision',engine:'cell',name:'은빛 유성',kind:'수소 쿠페',color:'#c3ccd4',accent:'#7fd6ff',top:51.3,accel:10.6,grip:1.02,note:'낮고 넓게 깔린 미래의 쿠페. 곧은 길에서 시원하다.'},
 {id:'block',file:'ioniq5',engine:'spark',name:'네모 번개',kind:'전기 해치백',color:'#4f6f8f',accent:'#62e0d2',top:49.6,accel:11.1,grip:1.02,note:'소리 없이 툭 튀어 나간다. 어디서든 고르다.'},
 {id:'retro',file:'pony',engine:'retro',name:'추억의 꽁지차',kind:'옛날 승용차',color:'#e8b82e',accent:'#3a7d4f',top:47.8,accel:11.1,grip:1.03,note:'할아버지의 첫 차 같은 모습. 가벼워서 잘 돈다.'},
 {id:'lunch',file:'ray',engine:'three',name:'네모 도시락',kind:'작은 상자차',color:'#8fd0c5',accent:'#fff1c9',top:47.6,accel:11.4,grip:1.025,note:'작지만 출발이 가장 빠르다. 골목길의 주인공.'},
 {id:'sprout',file:'sportage',engine:'turbo4',name:'새싹 SUV',kind:'날렵한 SUV',color:'#7fa65a',accent:'#7bd36b',top:48.6,accel:11.2,grip:1.02,note:'높은 자리에서 길이 잘 보인다. 처음 달리는 사람에게 알맞다.'},
 {id:'brand',file:'camaro19',seal:1,engine:'muscle',name:'불도장',kind:'머슬카',color:'#f2a81d',accent:'#ff5a2e',top:51.2,accel:10.6,grip:1.01,note:'커다란 엔진이 으르렁댄다. 한강대교에서 가장 신난다.'},
 {id:'swallow',file:'corvette7',engine:'vette',name:'남산 제비',kind:'두 자리 스포츠카',color:'#1e5fc0',accent:'#ffffff',top:51.4,accel:10.5,grip:1.03,note:'낮게 날아 굽이를 스친다. 부딪히면 아깝다.'},
 {id:'moon',file:'eqe',engine:'hush',name:'달빛 세단',kind:'전기 세단',color:'#2a3550',accent:'#cfe0ff',top:50.4,accel:10.8,grip:1.02,note:'물방울처럼 둥근 몸. 바람 소리만 남긴다.'},
 {id:'sugar',file:'g63',engine:'block8',name:'각설탕',kind:'각진 SUV',color:'#e9e6df',accent:'#c49a5a',top:48.8,accel:11.1,grip:1.0,note:'모서리가 반듯한 상자. 언덕을 겁내지 않는다.'},
 {id:'storm',file:'bmwxm',engine:'six',name:'먹구름',kind:'큰 스포츠 SUV',color:'#39424a',accent:'#d6e34a',top:50.2,accel:10.8,grip:1.01,note:'큰 몸에 센 힘. 뒤에서 오면 비켜 주고 싶어진다.'},
 {id:'cabin',file:'landy',engine:'clatter',name:'산장 탐험대',kind:'옛날 오프로더',color:'#5d7a4d',accent:'#f2e6c4',top:47.7,accel:11.2,grip:1.01,note:'지붕에 짐을 싣고 산길을 오르던 차. 느긋하지만 꾸준하다.'},
 {id:'cloud',file:'santafecm',engine:'v6',name:'흰 구름',kind:'가족 SUV',color:'#e6e6e2',accent:'#8fb7d6',top:48.9,accel:11.1,grip:1.02,note:'온 가족을 태우고 여행 가던 차. 편안하고 고르다.'},
 {id:'eclipse',file:'r8',engine:'ten',name:'그믐달',kind:'낮은 스포츠카',color:'#5b626b',accent:'#9fd0ff',top:51.5,accel:10.5,grip:1.03,note:'땅에 붙은 듯 낮다. 밤의 소월로에서 가장 멋지다.'},
 {id:'garnet',file:'sf90',engine:'race8',name:'붉은 석류',kind:'가운데 엔진 경주차',color:'#b8141d',accent:'#f4e7c8',top:51.4,accel:10.6,grip:1.035,note:'등 뒤에서 엔진이 운다. 굽이를 칼처럼 베고 나간다.'},
 {id:'pebble',file:'p356',engine:'flat',name:'조약돌',kind:'옛날 쿠페',color:'#a9cfd6',accent:'#ffffff',top:48.3,accel:11.1,grip:1.045,note:'강가의 돌처럼 매끈하다. 작고 야무지게 돈다.'},
 {id:'midnight',file:'granturismo',engine:'opera',name:'밤바다',kind:'큰 쿠페',color:'#1d2f6f',accent:'#d8b46a',top:51.1,accel:10.6,grip:1.02,note:'긴 앞코가 파도를 가르듯 나간다. 곧은 길의 신사.'},
 {id:'cab',file:'taxi',engine:'gas4',name:'꽃담 택시',kind:'서울 택시',color:'#e07b1a',accent:'#ffe9b8',top:49.2,accel:10.9,grip:1.025,note:'골목길을 다 아는 서울 택시. 지름길은 없지만 눈치가 빠르다.'},
 {id:'sky',file:'skybus',engine:'bus',name:'서울투어 2층',kind:'2층 버스',color:'#c81f2a',accent:'#f4ead2',top:47.6,accel:11.2,grip:1.0,long:1.15,note:'지붕이 열린 2층에 앉으면 남산이 먼저 보인다. 크지만 얌전하지는 않다.'},
 {id:'blue',file:'citybus',engine:'cng',name:'파란 시내버스',kind:'18번 시내버스',color:'#3f86d8',accent:'#ffffff',top:47.8,accel:11.2,grip:1.005,long:1.45,note:'정류장마다 서던 파란 버스. 오늘은 남산까지 바로 간다.'},
 {id:'ridge',file:'galloper',engine:'diesel',name:'능선 길잡이',kind:'각진 SUV',color:'#7a8b94',accent:'#f2e6c4',top:48.2,accel:11.1,grip:1.01,note:'등에 바퀴를 하나 더 멘 차. 언덕길에서 든든하다.'}
].map((c,i)=>({rough:1,body:'car',second:'#f4f1e6',dept:c.kind,no:i+1,...c})));
