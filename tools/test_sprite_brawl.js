// Computer-vs-computer matches for Sprite Brawl (every mode and brawler). Serve the repo on port 8123 first, then: node tools/test_sprite_brawl.js
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1366, height: 660 } });
 p.on('pageerror', e => console.log('PAGE ERROR', e.message, (e.stack||'').split('\n').slice(1,3).join(' | ')));
 await p.goto('http://localhost:8123/sprite_brawl.html', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__brawl);
 for (const m of ['grab','sd']) for (const h of ['squirt','broc','pulse','melon','zen']) { const r=[]; for (let i=0;i<6;i++) r.push(await p.evaluate(([m,h]) => __brawl.sim(m,h), [m,h]));
   console.log(m,h, r.map(q => (q.timeout?'TO':q.won?'W':q.draw?'D':'L')+(q.rank||'')+'@'+q.T+' k'+q.kos+' g'+(q.got||0)).join(' ')); }
 await b.close(); })();
