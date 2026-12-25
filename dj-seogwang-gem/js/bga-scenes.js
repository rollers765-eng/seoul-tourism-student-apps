// 컷 경계는 음원 기준 초. 원문 및 싱크 검수 후에만 {start,end,text}를 등록한다.
(function (root) {
  'use strict';
  const scenes = {
    'chef-rap': {
      bpm:200, beatsPerBar:4, durationSec:123.008, hue:'#ff9c53',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'culinary', cuts:[
        {id:'A',start:0,end:10,middle:'#4a2b34',sky:['#141326','#43252a']},
        {id:'B',start:10,end:42.9,middle:'#5a3432',sky:['#1c1830','#573026']},
        {id:'C',start:42.9,end:63,middle:'#74322a',sky:['#201430','#4a2426']},
        {id:'D',start:63,end:81.2,middle:'#3d4a52',sky:['#152036','#33303f']},
        {id:'E',start:81.2,end:101.6,middle:'#8a3d26',sky:['#2a1526','#4a2b34']},
        {id:'F',start:101.6,end:123.008,middle:'#5e3a30',sky:['#17142a','#4e2c26']}
      ]
    },
    'dream-checkpoint': {
      bpm:187.5, beatsPerBar:4, durationSec:191.808, hue:'#b36bff',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'dream', cuts:[
        {id:'A',start:0,end:20.9,middle:'#3f4a8a',sky:['#181d4a','#a86a78']},
        {id:'B',start:20.9,end:51.9,middle:'#5c5a96',sky:['#273066','#b58a86']},
        {id:'C',start:51.9,end:82.2,middle:'#4a4a9c',sky:['#1d2260','#7f79b8']},
        {id:'D',start:82.2,end:113.5,middle:'#4a4468',sky:['#2a2a56','#3a3254']},
        {id:'E',start:113.5,end:136,middle:'#3c3a8c',sky:['#141a48','#8a5a98']},
        {id:'F',start:136,end:146.8,middle:'#26275c',sky:['#0f1236','#34305e']},
        {id:'G',start:146.8,end:170.5,middle:'#a0587a',sky:['#3a2a6e','#d99a5c']},
        {id:'H',start:170.5,end:191.808,middle:'#96607e',sky:['#32306e','#dca068']}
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
        {id:'A',start:0,end:13.0,middle:'#40304c',sky:['#2c2846','#1c142e']},
        {id:'B',start:13.0,end:41.4,middle:'#40304c',sky:['#2c2846','#1c142e']},
        {id:'C',start:41.4,end:70.5,middle:'#6a4450',sky:['#3a3050','#1c142e']},
        {id:'D',start:70.5,end:78.5,middle:'#4a2f56',sky:['#1c1836','#2a1c3c']},
        {id:'E',start:78.5,end:97.8,middle:'#96566a',sky:['#3a2c5e','#d0925c']},
        {id:'F',start:97.8,end:125.4,middle:'#a05a5c',sky:['#3a2c5a','#2c1a32']},
        {id:'G',start:125.4,end:129.472,middle:'#5a3a5e',sky:['#1e1a3c','#3a2440']}
      ]
    },
    'smokefree-a': {
      bpm:173, beatsPerBar:4, durationSec:129.493, hue:'#55d5ca',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'smokefree', cuts:[
        {id:'A',start:0,end:8.6,middle:'#3f6a74',sky:['#1c2a40','#22404c']},
        {id:'B',start:8.6,end:40.9,middle:'#2f6a80',sky:['#173050','#7fb0a0']},
        {id:'C',start:40.9,end:65.0,middle:'#1f6a78',sky:['#102a4c','#5fae9a']},
        {id:'D',start:65.0,end:72.0,middle:'#1c5058',sky:['#0c2036','#12303a']},
        {id:'E',start:72.0,end:90.8,middle:'#2f7a74',sky:['#16344e','#a8b88a']},
        {id:'F',start:90.8,end:124.0,middle:'#2f8a8a',sky:['#123a5c','#b8c890']},
        {id:'G',start:124.0,end:129.493,middle:'#5a8a8a',sky:['#1c3a5c','#d0c08a']}
      ]
    },
    'today-cup-smile': {
      bpm:113.4, beatsPerBar:4, durationSec:135.552, hue:'#66dcc2',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'coffee', cuts:[
        {id:'A',start:0,end:20.8,middle:'#6a3e34',sky:['#3a2434','#2c1a28']},
        {id:'B',start:20.8,end:46.8,middle:'#6a3e34',sky:['#3a2434','#2c1a28']},
        {id:'C',start:46.8,end:80.8,middle:'#8a4e36',sky:['#4a2a34','#2c1a28']},
        {id:'D',start:80.8,end:98.8,middle:'#5a3530',sky:['#4a2c34','#6a3e30']},
        {id:'E',start:98.8,end:131.4,middle:'#5a5a4c',sky:['#2a3a48','#2c1a28']},
        {id:'G',start:131.4,end:135.552,middle:'#5a3434',sky:['#2c2038','#2c1a28']}
      ]
    },
    'first-travel': {
      bpm:186.4, beatsPerBar:4, durationSec:134.997, hue:'#4ac7ef',
      timeline:'provisional', lyricsVerified:false, lyrics:[],
      theme:'travel', cuts:[
        {id:'A',start:0,end:12.4,middle:'#5a5a94',sky:['#1a2558','#141832']},
        {id:'B',start:12.4,end:40.4,middle:'#7a8ac0',sky:['#23438a','#141832']},
        {id:'C',start:40.4,end:63.6,middle:'#3f80b8',sky:['#153a80','#10284c']},
        {id:'D',start:63.6,end:105.4,middle:'#96587a',sky:['#33306c','#2a1c3c']},
        {id:'E',start:105.4,end:129.4,middle:'#8a5488',sky:['#2a2c70','#e0a068']},
        {id:'F',start:129.4,end:134.997,middle:'#5a4080',sky:['#141a48','#101836']}
      ]
    }
  };
  root.GEM_BGA_SCENES = scenes;
  if (typeof module !== 'undefined') module.exports = scenes;
})(typeof window === 'undefined' ? globalThis : window);
