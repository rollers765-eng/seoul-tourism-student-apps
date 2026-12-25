// 컷 경계는 음원 기준 초. 원문 및 싱크 검수 후에만 {start,end,text}를 등록한다.
(function (root) {
  'use strict';
  const scenes = {
    'chef-rap': {
      bpm:200, beatsPerBar:4, durationSec:123.008, hue:'#ff9c53',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'culinary', cuts:[
        {id:'A',start:0,end:12,middle:'#f5af70',sky:['#193748','#e7bfa2']},
        {id:'B',start:12,end:42,middle:'#ffc075',sky:['#603545','#f5e9c7']},
        {id:'C',start:42,end:90,middle:'#ff9850',sky:['#1f4252','#ffc29a']},
        {id:'D',start:90,end:123.008,middle:'#ffd177',sky:['#833d29','#fff2c7']}
      ]
    },
    'dream-checkpoint': {
      bpm:187.5, beatsPerBar:4, durationSec:191.808, hue:'#b36bff',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'dream', cuts:[
        {id:'A',start:0,end:48,middle:'#82e4ff',sky:['#283e8e','#ffe8a6']},
        {id:'B',start:48,end:88,middle:'#bda7ff',sky:['#4b2897','#ffe8b1']},
        {id:'C',start:88,end:148,middle:'#79c8ff',sky:['#18336a','#c8a8ff']},
        {id:'D',start:148,end:191.808,middle:'#ffc96e',sky:['#8b53cf','#fff2bd']}
      ]
    },
    'first-greeting-b': {
      bpm:155.5, beatsPerBar:4, durationSec:122.325, hue:'#38e8ff',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'school', cuts:[
        {id:'A',start:0,end:12.3,middle:'#8adafb',sky:['#58b5eb','#ffedb0']},
        {id:'B',start:12.3,end:49.4,middle:'#a3efd0',sky:['#56cbc7','#fff3bb']},
        {id:'C',start:49.4,end:86.4,middle:'#abccff',sky:['#77bdea','#b4fbdc']},
        {id:'D',start:86.4,end:122.325,middle:'#ffd591',sky:['#68d7ef','#ffde81']}
      ]
    },
    'first-train-a': {
      bpm:189.6, beatsPerBar:3, durationSec:125.269, hue:'#ffd166',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'train', bridge:[83.5,91.1], cuts:[
        {id:'A',start:0,end:7.6,middle:'#303769',sky:['#101537','#6c5385']},
        {id:'B',start:7.6,end:45.6,middle:'#935586',sky:['#1d2858','#ec7873']},
        {id:'C',start:45.6,end:83.5,middle:'#ec6e54',sky:['#534480','#ff963f']},
        {id:'D',start:83.5,end:125.269,middle:'#ffac57',sky:['#e46457','#ffe295']}
      ]
    },
    'one-kind-word-b': {
      bpm:136.9, beatsPerBar:4, durationSec:129.472, hue:'#ee81d7',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'kindword', cuts:[
        {id:'A',start:0,end:13.0,middle:'#48457a',sky:['#181837','#997897']},
        {id:'B',start:13.0,end:41.41,middle:'#8198c8',sky:['#365883','#d1a5d4']},
        {id:'C',start:41.41,end:70.5,middle:'#82baca',sky:['#437ea5','#ffd798']},
        {id:'D',start:70.5,end:78.5,middle:'#352b58',sky:['#12132d','#62416d']},
        {id:'E',start:78.5,end:101.0,middle:'#dd797a',sky:['#52487c','#ffc77c']},
        {id:'F',start:101.0,end:126.5,middle:'#ec875e',sky:['#734477','#ffdf90']},
        {id:'G',start:126.5,end:129.472,middle:'#99516c',sky:['#392d57','#d98a65']}
      ]
    },
    'smokefree-a': {
      bpm:173, beatsPerBar:4, durationSec:129.493, hue:'#55d5ca',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'smokefree', cuts:[
        {id:'A',start:0,end:8.0,middle:'#58546b',sky:['#242235','#77798a']},
        {id:'B',start:8.0,end:40.1,middle:'#286073',sky:['#1a2141','#65bca9']},
        {id:'C',start:40.1,end:65.0,middle:'#126070',sky:['#131d3c','#44cdb5']},
        {id:'D',start:65.0,end:72.0,middle:'#10313d',sky:['#071625','#16515a']},
        {id:'E',start:72.0,end:92.0,middle:'#176568',sky:['#152546','#62db94']},
        {id:'F',start:92.0,end:126.5,middle:'#107d89',sky:['#102145','#64f6be']},
        {id:'G',start:126.5,end:129.493,middle:'#255368',sky:['#142039','#468b8e']}
      ]
    },
    'today-cup-smile': {
      bpm:113.4, beatsPerBar:4, durationSec:135.552, hue:'#66dcc2',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'coffee', cuts:[
        {id:'A',start:0,end:13.0,middle:'#976550',sky:['#443044','#f6c888']},
        {id:'B',start:13.0,end:43.2,middle:'#54978a',sky:['#25424b','#f4d7a0']},
        {id:'C',start:43.2,end:81.0,middle:'#b87753',sky:['#653c39','#ffd496']},
        {id:'D',start:81.0,end:96.0,middle:'#91533b',sky:['#372337','#d8a675']},
        {id:'E',start:96.0,end:108.0,middle:'#94b8a1',sky:['#365052','#ffda9b']},
        {id:'F',start:108.0,end:131.0,middle:'#82d2b1',sky:['#217779','#ffe0a9']},
        {id:'G',start:131.0,end:135.552,middle:'#976450',sky:['#453046','#c29b76']}
      ]
    },
    'first-travel': {
      bpm:186.4, beatsPerBar:4, durationSec:134.997, hue:'#4ac7ef',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'travel', cuts:[
        {id:'A',start:0,end:12.0,middle:'#385baf',sky:['#101b52','#f49479']},
        {id:'B',start:12.0,end:37.93,middle:'#658fd5',sky:['#23438d','#ffd080']},
        {id:'C',start:37.93,end:72.0,middle:'#409edd',sky:['#104398','#a2dbef']},
        {id:'D',start:72.0,end:98.94,middle:'#d77169',sky:['#423978','#ffc374']},
        {id:'E',start:98.94,end:127.0,middle:'#e88458',sky:['#53428f','#ffda83']},
        {id:'F',start:127.0,end:134.997,middle:'#6d4982',sky:['#191d50','#e48162']}
      ]
    }
  };
  root.GEM_BGA_SCENES = scenes;
  if (typeof module !== 'undefined') module.exports = scenes;
})(typeof window === 'undefined' ? globalThis : window);
