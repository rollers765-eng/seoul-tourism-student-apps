// 컷 경계는 음원 기준 초. 원문 및 싱크 검수 후에만 {start,end,text}를 등록한다.
(function (root) {
  'use strict';
  const scenes = {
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
    },
    'gem-signal': {
      bpm:128, beatsPerBar:4, durationSec:72, hue:'#b36bff', hue2:'#38e8ff',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'signal', cuts:[
        {id:'A',start:0,end:15.0,middle:'#21164c',sky:['#090824','#422475']},
        {id:'B',start:15.0,end:30.0,middle:'#302565',sky:['#101232','#19567c']},
        {id:'C',start:30.0,end:45.0,middle:'#472080',sky:['#100934','#304380']},
        {id:'D',start:45.0,end:60.0,middle:'#562691',sky:['#14123c','#0788a7']},
        {id:'E',start:60.0,end:72.0,middle:'#30205d',sky:['#090b26','#224772']}
      ]
    },
    'prism-rush': {
      bpm:150, beatsPerBar:4, durationSec:78, hue:'#47c7ff', hue2:'#ff4fd8',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'prism', cuts:[
        {id:'A',start:0,end:12.8,middle:'#202150',sky:['#090f2e','#293671']},
        {id:'B',start:12.8,end:25.6,middle:'#133473',sky:['#081435','#762974']},
        {id:'C',start:25.6,end:38.4,middle:'#452378',sky:['#191343','#176098']},
        {id:'D',start:38.4,end:51.2,middle:'#223482',sky:['#100f3b','#8c2d81']},
        {id:'E',start:51.2,end:64.0,middle:'#63328c',sky:['#151243','#087bb1']},
        {id:'F',start:64.0,end:78.0,middle:'#282653',sky:['#090d28','#244369']}
      ]
    },
    'neon-cathedral': {
      bpm:168, beatsPerBar:4, durationSec:84, hue:'#ff4f7b', hue2:'#ffd166',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'cathedral', cuts:[
        {id:'A',start:0,end:11.43,middle:'#471534',sky:['#190c28','#942e48']},
        {id:'B',start:11.43,end:22.86,middle:'#662142',sky:['#220f2e','#bb5538']},
        {id:'C',start:22.86,end:34.29,middle:'#63265d',sky:['#1d123b','#ad494b']},
        {id:'D',start:34.29,end:45.71,middle:'#511833',sky:['#1a0b24','#9e333a']},
        {id:'E',start:45.71,end:57.14,middle:'#8a3048',sky:['#2d1236','#d47a46']},
        {id:'F',start:57.14,end:68.57,middle:'#a72656',sky:['#391138','#f18d48']},
        {id:'G',start:68.57,end:84.0,middle:'#491b3c',sky:['#170d26','#7d343b']}
      ]
    }
  };
  root.GEM_BGA_SCENES = scenes;
  if (typeof module !== 'undefined') module.exports = scenes;
})(typeof window === 'undefined' ? globalThis : window);
