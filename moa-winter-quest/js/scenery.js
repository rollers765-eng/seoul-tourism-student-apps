// 겨울 풍경 그림: 눈 쌓인 산, 눈 덮인 나무, 눈사람. 파일 없이 SVG로 그린다.
(function (root) {
  'use strict';
  const open = (w, h, align) => `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="xMidY${align} slice" aria-hidden="true">`;
  const poly = (points, fill, extra) => `<polygon points="${points.map((p) => p.join(',')).join(' ')}" fill="${fill}"${extra || ''}/>`;
  const circle = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

  // 산 하나: 몸통, 그늘, 톱니 모양 눈 모자
  function mountain(x, base, width, height, fill, shade) {
    const top = [x + width / 2, base - height];
    const at = (rx, ry) => [Math.round(x + width * rx), Math.round(base - height * ry)];
    return poly([[x, base], top, [x + width, base]], fill, ' class="peak"') +
      poly([top, [x + width, base], at(0.62, 0)], shade) +
      poly([top, at(0.68, 0.64), at(0.6, 0.69), at(0.53, 0.58), at(0.45, 0.7), at(0.38, 0.63), at(0.32, 0.64)], '#fff', ' class="cap"');
  }

  const mountains = () => open(430, 220, 'Max') +
    mountain(-70, 220, 250, 150, '#7fa6e8', '#6a90d6') +
    mountain(230, 220, 270, 165, '#7fa6e8', '#6a90d6') +
    mountain(70, 220, 280, 200, '#94bbf2', '#7ba4e4') +
    '<path d="M0 205q60-30 130-8t140-6 160 4v25H0z" fill="#dbeafc"/>' +
    '</svg>';

  // 층층이 눈이 얹힌 나무
  function pine(x, y, s) {
    const part = [0, 1, 2].map((i) => {
      const base = y - 8 * s - i * 17 * s, half = (24 - i * 5) * s, top = base - 27 * s;
      return poly([[x - half, base], [x, top], [x + half, base]], i % 2 ? '#2f8a6c' : '#26775d') +
        `<path d="M${x} ${top}l${half * 0.55} ${14 * s}q${-half * 0.18} ${-4 * s} ${-half * 0.32} ${1 * s}q${-half * 0.22} ${-6 * s} ${-half * 0.46} 0q${-half * 0.16} ${-5 * s} ${-half * 0.32} ${-1 * s}z" fill="#fff"/>`;
    }).join('');
    return `<g class="pine"><rect x="${x - 4 * s}" y="${y - 10 * s}" width="${8 * s}" height="${12 * s}" fill="#7a4a2d"/>${part}</g>`;
  }

  function snowman(x, y) {
    return '<g class="snowman">' +
      `<ellipse cx="${x}" cy="${y + 2}" rx="26" ry="5" fill="#b9d3ee"/>` +
      circle(x, y - 16, 19, '#fff') + circle(x, y - 44, 13, '#fff') +
      `<path d="M${x - 12} ${y - 33}q12 7 24 0v6q-12 7-24 0z" fill="#e2434b"/>` +
      `<path d="M${x - 12} ${y - 53}q0-18 12-18t12 18z" fill="#c9253a"/>` +
      `<rect x="${x - 15}" y="${y - 57}" width="30" height="7" rx="3" fill="#fff3e2"/>` + circle(x, y - 72, 5, '#fff3e2') +
      circle(x - 5, y - 46, 2, '#333') + circle(x + 5, y - 46, 2, '#333') +
      `<path d="M${x} ${y - 43}l13 3-13 3z" fill="#f58b2e"/>` +
      circle(x, y - 20, 2.2, '#2b3a67') + circle(x, y - 12, 2.2, '#2b3a67') +
      `<path d="M${x - 17} ${y - 22}l-17-12m8 6l-7 1M${x + 17} ${y - 22}l17-12m-8 6l7 1" stroke="#8a5a36" stroke-width="3" stroke-linecap="round" fill="none"/>` +
      '</g>';
  }

  const village = () => open(430, 130, 'Max') +
    '<path d="M0 74q80-34 170-12t150-14 110 6v76H0z" fill="#dcecff"/>' +
    pine(34, 92, 1.1) + pine(74, 104, 0.72) + pine(352, 84, 0.8) + pine(396, 100, 1.2) +
    '<path d="M0 100q90-20 200-4t230-10v44H0z" fill="#fff"/>' +
    pine(128, 108, 0.5) + snowman(300, 112) +
    '</svg>';

  const api = { mountains, village };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaScenery = api;
})(this);
