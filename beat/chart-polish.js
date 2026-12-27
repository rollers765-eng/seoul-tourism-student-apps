/* 2026-12-26: conservative post-shaping correction based only on the nine
 * supplied recordings. Move outliers to nearby measured multiband attack peaks;
 * the scoring contract (lane, count, hold duration, maxUnits), source charts
 * and spin zones are unchanged. A fingerprint prevents applying stale indices.
 * No work in the render loop; apply at chart construction only. */
(function(root){
  'use strict';
  const patches={"smile|easy":["27332675",[[102,84.9571]]],"smile|normal":["6ef1b723",[[166,84.9571],[205,104.5071]]],"smile|hard":["48163f6f",[[292,84.9571],[359,104.5071]]],"dream|easy":["cfdfd4c8",[[7,12.8532]]],"dream|normal":["bd051772",[[20,12.8532],[69,36.5182]]],"dream|hard":["93f4ffc1",[[6,4.6882],[33,12.8532],[43,15.3382],[123,36.5182],[294,78.0132],[400,101.9632]]],"growing|easy":["c16b8e92",[[3,7.4657],[83,79.0757],[104,102.2757]]],"growing|normal":["8b62d1db",[[6,7.0057],[7,7.4657],[176,102.2757]]],"growing|hard":["b0b03038",[[4,5.1557],[5,5.1557],[8,7.0057],[9,7.0057],[10,7.4657],[139,42.9307],[277,78.8257],[278,78.8257],[290,82.3907],[385,102.2757]]],"way|easy":["480163ce",[[44,53.7468],[99,101.8018],[103,111.1718]]],"way|normal":["b77f784f",[[176,101.8018],[190,111.1718]]],"way|hard":["c3dff369",[[149,53.7468],[150,53.7468],[302,101.8018],[321,111.1718]]],"accounting|normal":["32993ced",[[211,118.9546]]],"accounting|hard":["9f9e9fac",[[350,118.9546]]],"one-kind-word|easy":["a541c95c",[[108,100.8281],[139,126.6981]]],"one-kind-word|normal":["b3bea565",[[182,100.8281]]],"one-kind-word|hard":["1649c01b",[[15,9.3331],[290,82.0031],[371,100.8281],[474,126.6981]]],"smokefree-a|easy":["88b6c869",[[39,38.5673],[120,107.5623]]],"smokefree-a|normal":["58b96ae5",[[59,38.5673]]],"smokefree-a|hard":["2f79f2b4",[[146,35.0823],[163,38.5673],[181,43.5073],[421,93.2623],[479,107.5623]]]};
  function fingerprint(notes){
    let h=2166136261;
    for(const n of notes)for(const v of [Math.round(n.t*10000),n.lane,Math.round(n.hold*10000)])h=Math.imul(h^v,16777619);
    return (h>>>0).toString(16);
  }
  function apply(songId,diffKey,chart){
    const patch=patches[songId+'|'+diffKey];
    if(!patch||fingerprint(chart.notes)!==patch[0])return chart;
    const notes=chart.notes.map(n=>({...n}));
    for(const [idx,time] of patch[1])notes[idx].t=time;
    return {...chart,notes};
  }
  root.BeatChartPolish=Object.freeze({apply});
})(typeof globalThis==='object'?globalThis:window);

