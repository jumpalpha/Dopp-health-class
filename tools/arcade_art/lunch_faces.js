// Faces for the Lunch Line Legends foods (same painted style as heroes.js). Run after lunch_assets.py + lunch_grade.py.
const { chromium } = require('playwright'); const { eye, brow, smile, grin, blush, img, S, H } = require('./heroes.js');
const N = 1254, GR = ['#a8ff9a', '#2fb84a', '#0b5a1e'], BR = ['#ffc58a', '#a8592a', '#4a1f0a'], BL = ['#8fe9ff', '#1f8fe8', '#0a3a86'], PU = ['#e6b3ff', '#9443e0', '#3f1080'], RD = ['#ffb0b0', '#d8334c', '#6e0a1e'];
// face(cx, cy, size, iris, mood, browcolour): two eyes, brows, mouth, cheeks
const face = (x, y, k, ir, mood, bc, o = {}) => `<g transform="translate(${x} ${y}) rotate(${o.r || 0}) scale(${k})">` + eye(-165, 0, 250, false, ir) + eye(165, 0, 250, true, ir) +
  brow(-185, mood ? -150 : -178, 105, false, mood ? 22 : 4, bc) + brow(185, mood ? -150 : -178, 105, true, mood ? 22 : 4, bc) + (mood ? grin(0, 175, 115, 78) : smile(0, 160, 125, 92)) + blush(-285, 135, 52) + blush(285, 135, 52) + '</g>';
const g = n => img('g/' + n + '.png', 0, 0, N, N), s = n => img(S + 'good-' + n + '.png', 0, 0, N, N);
const F = {
  apple: s('apple') + face(615, 690, 1.0, RD, 1, '#4a0612'), banana: s('banana') + face(735, 770, .66, BR, 0, '#5a3a06', { r: -42 }), carrot: s('carrot') + face(520, 700, .68, GR, 1, '#6a2500', { r: 40 }),
  grapes: s('grapes') + face(610, 660, .86, PU, 0, '#2b0a52'), orange: s('orange') + face(590, 720, 1.05, BR, 0, '#7a3400'), strawberry: s('strawberry') + face(620, 690, .95, GR, 1, '#5a0414'),
  broc: H.broc(), melon: H.melon(), squirt: H.squirt(),
  toast: g('toast') + face(565, 660, 1.0, BR, 1, '#5c2c08'), popcorn: g('popcorn') + face(610, 640, .95, BL, 0, '#8a6212'), egg: g('egg') + face(600, 690, .92, BR, 1, '#6b3d1a'), bean: g('bean') + face(560, 590, .62, RD, 0, '#3d0509', { r: -6 }),
  salmon: g('salmon') + face(470, 600, .58, BL, 1, '#7a1408'), milk: g('milk') + face(585, 735, .74, BL, 0, '#123a78'), cheese: g('cheese') + face(560, 680, .72, BR, 1, '#8a4b04') };
module.exports = { F };
if (require.main === module) (async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 640, height: 640 } });
  for (const k in F) { await p.setContent(`<body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 1254 1254">${F[k]}</svg>`); await p.waitForTimeout(350); await p.screenshot({ path: 'out/l_' + k + '.png', omitBackground: true }); }
  await b.close(); })();
