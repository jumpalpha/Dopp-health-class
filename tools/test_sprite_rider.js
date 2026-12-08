// Plays every Sprite Rider track with computer riders. Serve the repo on port 8123 first, then: node tools/test_sprite_rider.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }), p = await b.newPage();
  p.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await p.goto('http://localhost:8123/dopp_motomania.html', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__rider);
  for (const style of ['safe', 'flip', 'sloppy']) for (let i = 0; i < 12; i++) console.log(style, JSON.stringify(await p.evaluate(([i, s]) => __rider.sim(i, s, 5), [i, style])));
  const bad = await p.evaluate(() => { const o = []; for (let s = 0; s < 150; s++) { const r = __rider.sim(-1, 'safe', 20261208 + s); if (!r.done || r.crashes > 2) o.push([20261208 + s, r.crashes, r.done, r.where, r.len]); } return o; });
  console.log('daily seeds with trouble:', bad.length, JSON.stringify(bad.slice(0, 8)));
  await b.close();
})();
