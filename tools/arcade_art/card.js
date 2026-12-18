const { chromium } = require('playwright'); const { img, S, H } = require('./heroes.js');
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1254, height: 1254 } });
 const sh = 'filter:drop-shadow(0 26px 22px rgba(20,0,40,.45))';
 const spark = (x, y, r, c) => `<path transform="translate(${x} ${y}) scale(${r})" d="M0 -1Q.12 -.12 1 0Q.12 .12 0 1Q-.12 .12 -1 0Q-.12 -.12 0 -1Z" fill="${c}"/>`;
 const svg = `<g style="${sh}">${img(S + 'star.png', 30, -20, 1194, 1194)}</g>
  <g style="${sh}">${img('g/shoe_r.png', 640, 985, 330, 264)}<g transform="translate(1254 0) scale(-1 1)">${img('g/shoe_r.png', 640, 985, 330, 264)}</g></g>
  <g style="${sh}"><g transform="translate(172 130) scale(.73)">${H.squirt()}</g></g>
  <g style="${sh}"><g transform="translate(262 760) rotate(-112) scale(1 -1)">${img('g/glove_r.png', -235, -235, 470, 470)}</g></g>
  <g style="${sh}"><g transform="translate(1015 720) rotate(-40)">${img('g/glove_r.png', -270, -270, 540, 540)}</g></g>
  ${spark(1130, 330, 95, '#fff')}${spark(1190, 480, 44, '#fff6c2')}${spark(1010, 250, 40, '#fff6c2')}${spark(150, 300, 60, '#fff')}`;
 await p.setContent(`<body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="1254" height="1254" viewBox="0 0 1254 1254">${svg}</svg>`); await p.waitForTimeout(600); await p.screenshot({ path: 'out/card.png', omitBackground: true }); await b.close(); })();
