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
    }
  };
  root.GEM_BGA_SCENES = scenes;
  if (typeof module !== 'undefined') module.exports = scenes;
})(typeof window === 'undefined' ? globalThis : window);
