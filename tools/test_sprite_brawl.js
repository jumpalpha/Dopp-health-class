// Measures Sprite Brawl's difficulty: win rates for a beginner and an average player at different trophy levels.
// Serve the repo on port 8123 first, then: node tools/test_sprite_brawl.js
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch(); await Promise.all(['sprite_brawl.html'].map(async f=>{const p=await b.newPage();p.on('pageerror',e=>console.log(f,'ERR',e.message,(e.stack||'').split('\n')[1]));await p.goto('http://localhost:8123/'+f,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__brawl);
 for(const sk of [.1,.6])for(const tro of [0,60,150,400])for(const m of ['grab','sd']){const N=m=='grab'?60:20;let w=0,top3=0,k=0,T=0,to=0;for(let i=0;i<N;i++){const r=await p.evaluate(([m,h,s,t])=>__brawl.sim(m,h,s,t),[m,['squirt','broc','pulse','melon','zen'][i%5],sk,tro]);if(r.timeout)to++;if(m=='grab'?r.won:r.rank===1)w++;if(r.rank<=3)top3++;k+=r.kos||0;T+=r.T;}
 console.log(f.padEnd(18),sk<.3?'beginner':'average ',String(tro).padStart(3)+' trophies',m,'win '+Math.round(w/N*100)+'%',m=='sd'?'top3 '+Math.round(top3/N*100)+'%':'','KOs '+(k/N).toFixed(1),'len '+Math.round(T/N)+'s',to?'TIMEOUT '+to:'');}}));await b.close();})();
