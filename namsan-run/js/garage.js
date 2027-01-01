/* 차고: 열여섯 대. 이름은 모두 우리가 지었고 회사 이름과 로고는 쓰지 않는다. 원작자는 credits.js
   top 최고 속도(m/s), accel 힘, grip 접지력, engine 엔진 소리(audio.js), group 차고에서 묶는 갈래 */
(function(root,CARS){if(typeof module==='object')module.exports=CARS;else root.NamsanGarage=CARS;})(typeof globalThis==='object'?globalThis:this,[
 {id:'meteor',file:'nvision',engine:'evgt',name:'은빛 유성',kind:'수소 쿠페',color:'#c3ccd4',accent:'#7fd6ff',top:51.3,accel:10.6,grip:1.02,note:'낮고 넓게 깔린 미래의 쿠페. 곧은 길에서 시원하다.'},
 {id:'block',file:'ioniq5',engine:'ev',name:'네모 번개',kind:'전기 해치백',color:'#4f6f8f',accent:'#62e0d2',top:49.6,accel:11.1,grip:1.02,note:'소리 없이 툭 튀어 나간다. 어디서든 고르다.'},
 {id:'retro',file:'pony',engine:'four',name:'추억의 꽁지차',kind:'옛날 승용차',color:'#e8b82e',accent:'#3a7d4f',top:47.8,accel:11.1,grip:1.03,note:'할아버지의 첫 차 같은 모습. 가벼워서 잘 돈다.'},
 {id:'sting',file:'stinger33',engine:'six',name:'밤마실 GT',kind:'네 문 스포츠카',color:'#b3261e',accent:'#ffcf4d',top:50.9,accel:10.6,grip:1.02,note:'긴 허리로 매끈하게 미끄러진다. 드리프트가 쉽다.'},
 {id:'lunch',file:'ray',engine:'mini',name:'네모 도시락',kind:'작은 상자차',color:'#8fd0c5',accent:'#fff1c9',top:47.6,accel:11.4,grip:1.025,note:'작지만 출발이 가장 빠르다. 골목길의 주인공.'},
 {id:'sprout',file:'ev3',engine:'ev',name:'새싹 전기차',kind:'작은 전기 SUV',color:'#f0f1ec',accent:'#7bd36b',top:48.6,accel:11.2,grip:1.02,note:'조용하고 꾸준하다. 처음 달리는 사람에게 알맞다.'},
 {id:'brand',file:'camaro19',engine:'v8',name:'불도장',kind:'머슬카',color:'#f2a81d',accent:'#ff5a2e',top:51.2,accel:10.6,grip:1.01,note:'커다란 엔진이 으르렁댄다. 한강대교에서 가장 신난다.'},
 {id:'swallow',file:'corvette7',engine:'v8',name:'남산 제비',kind:'두 자리 스포츠카',color:'#1e5fc0',accent:'#ffffff',top:51.4,accel:10.5,grip:1.03,note:'낮게 날아 굽이를 스친다. 부딪히면 아깝다.'},
 {id:'farm',file:'c10',engine:'diesel',name:'과수원 트럭',kind:'옛날 짐차',color:'#3f9c8f',accent:'#f4e7c8',top:47.9,accel:11.1,grip:1.0,note:'짐칸에 사과를 싣던 트럭. 묵직하게 밀고 나간다.'},
 {id:'moon',file:'eqe',engine:'evgt',name:'달빛 세단',kind:'전기 세단',color:'#2a3550',accent:'#cfe0ff',top:50.4,accel:10.8,grip:1.02,note:'물방울처럼 둥근 몸. 바람 소리만 남긴다.'},
 {id:'sugar',file:'g63',engine:'v8',name:'각설탕',kind:'각진 SUV',color:'#e9e6df',accent:'#c49a5a',top:48.8,accel:11.1,grip:1.0,note:'모서리가 반듯한 상자. 언덕을 겁내지 않는다.'},
 {id:'alley',file:'e30',engine:'four',name:'골목 대장',kind:'옛날 스포츠 세단',color:'#c8362b',accent:'#ffffff',top:49.4,accel:10.8,grip:1.04,note:'작고 단단해 굽은 길에서 가장 잘 붙는다.'},
 {id:'egg',file:'isetta',engine:'mini',name:'달걀 한 알',kind:'꼬마차',color:'#9fc6a8',accent:'#e5533d',top:47.4,accel:11.5,grip:1.035,note:'앞으로 문이 열리는 꼬마차. 작아서 빈틈을 잘 판다.'},
 {id:'storm',file:'bmwxm',engine:'six',name:'먹구름',kind:'큰 스포츠 SUV',color:'#39424a',accent:'#d6e34a',top:50.2,accel:10.8,grip:1.01,note:'큰 몸에 센 힘. 뒤에서 오면 비켜 주고 싶어진다.'},
 {id:'cabin',file:'landy',engine:'diesel',name:'산장 탐험대',kind:'옛날 오프로더',color:'#5d7a4d',accent:'#f2e6c4',top:47.7,accel:11.2,grip:1.01,note:'지붕에 짐을 싣고 산길을 오르던 차. 느긋하지만 꾸준하다.'},
 {id:'breeze',file:'rrsport',engine:'six',name:'강바람',kind:'매끈한 SUV',color:'#7c8f9c',accent:'#e8d9b0',top:49.8,accel:10.9,grip:1.015,note:'높은 자리에서 한강을 내려다보며 달린다.'}
].map((c,i)=>({rough:1,body:'car',second:'#f4f1e6',dept:c.kind,no:i+1,...c})));
