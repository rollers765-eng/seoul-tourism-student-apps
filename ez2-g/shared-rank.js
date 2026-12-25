"use strict";
const Ez2SharedRank = (() => {
  const published = new Set(["growing-idol","growing-band","this-is-the-way","bell","stand-g","first-smile","no-dam-no-smoke","dream-checkpoint"]);
  const grades = ["PERFECT","VERY_GOOD","GOOD","COOL","BAD","MISS"];
  function makeNickname(value) {
    return "서광DJ-" + (value % 2176782336).toString(36).toUpperCase().padStart(6,"0");
  }
  function validNickname(value) {
    const n = value.trim().normalize("NFC").replace(/ +/g," ");
    return /^[가-힣A-Za-z0-9 _-]{2,16}$/.test(n) && /[가-힣A-Za-z]/.test(n) && !/[0-9]{5}/.test(n) ? n : null;
  }
  function packRun({song,runId,difficulty,counts,bonus,combo}) {
    if (!runId || !song.sunoVocal || !published.has(song.baseId || song.id) ||
        !["easy","normal"].includes(difficulty) || !counts) return null;
    return {p_run:runId,p_chart:song.id,p_mode:difficulty,p_counts:grades.map(k=>counts[k] || 0),p_bonus:bonus,p_combo:combo};
  }
  return {makeNickname,validNickname,packRun,published};
})();
if (typeof module !== "undefined") module.exports = Ez2SharedRank;
