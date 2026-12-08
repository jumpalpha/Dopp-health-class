// arcade_full.js — shared shell for the full-screen arcade games (Sprite Dodge, Sprite Drops, Sprite Memory; added 2026-12).
// Gives a game: a canvas that fills the screen, the art sheet, sound, menu / pause / game-over cards, the class quiz between
// rounds (arcade_quiz.js) and leaderboard posting (arcade_post.js). Needs arcade_kit.js for ArcadeNet and the quiz card styles.
(function () {
'use strict';
const NAMES = 'bacteria basketball energy-orb germ germ-purple golden-apple good-apple good-banana good-broccoli good-carrot good-grapes good-orange good-strawberry good-water good-watermelon heart hero hero-back hero-hurt hero-run hero-wings junk-burger junk-candy junk-chips junk-cookie junk-donut junk-fries junk-soda king-junk red-cup shield soap star stress-cloud trash-can white-cell'.split(' ');
const AT = 'sprites/games-atlas.webp', TAU = Math.PI * 2;
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}html,body{height:100%}
body{background:#0a0618;color:#f4efff;font-family:Nunito,system-ui,sans-serif;overflow:hidden;overscroll-behavior:none}
#game{position:fixed;inset:0;overflow:hidden;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#game>canvas{display:block;width:100%;height:100%;touch-action:none}
.af-btns{position:absolute;z-index:5;top:10px;right:max(10px,env(safe-area-inset-right));display:none;gap:8px}.riding .af-btns{display:flex}
.af-btns button{width:44px;height:44px;border:0;border-radius:13px;background:rgba(20,10,45,.7);color:#fff;font-size:18px;font-weight:900;cursor:pointer}
.af-ov{position:absolute;z-index:6;inset:0;display:flex;overflow-y:auto;padding:14px;background:rgba(10,6,24,.5)}.af-ov.hidden{display:none}
.home #af-home{padding-top:84px}#af-quiz .ak-card{margin:auto;max-height:none}
.af-card{margin:auto;width:100%;max-width:440px;background:#1b1140;border-radius:24px;padding:20px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.5)}
.af-card h1{font:900 30px/1.1 Nunito,sans-serif;color:#ffd23f}.af-card p{color:#d9d2f2;font-size:15px;line-height:1.45;margin-top:8px}.af-card p b{color:#fff}
.af-card button{font-family:Nunito,sans-serif;cursor:pointer;border:0;color:#fff}.af-card button:focus-visible,.af-btns button:focus-visible{outline:3px solid #fff;outline-offset:2px}
.af-card .go{display:block;width:100%;margin-top:14px;padding:15px;border-radius:16px;background:#ff7a1f;color:#1d0b00;font-weight:900;font-size:21px}.af-card .go:hover{background:#ff9340}
.af-row{display:flex;gap:10px;margin-top:10px}.af-row button,.af-row a{flex:1;padding:12px;border-radius:14px;background:#33236f;color:#fff;font-weight:800;font-size:16px;text-decoration:none}
.af-score{font-weight:900;font-size:58px;line-height:1.1}.af-best{font-weight:800;color:#d9d2f2}.af-new{margin-top:10px;padding:10px;border-radius:14px;background:#ffd23f;color:#1a1030;font-weight:800}
.af-pick{display:grid;gap:10px;margin-top:12px;text-align:left}.af-pick button{display:flex;gap:12px;align-items:center;padding:10px 12px;border-radius:16px;background:#33236f;text-align:left;min-height:68px}
.af-pick button:hover{background:#46319a}.af-pick button:disabled{filter:saturate(.2) brightness(.6);cursor:default}.af-pick button.sel{box-shadow:0 0 0 3px #ffd23f}
.af-pick b{display:block;font-size:17px}.af-pick small{display:block;font-size:13.5px;line-height:1.35;color:#d9d2f2}.af-ic{flex:none;width:50px;height:50px;background-image:url(${AT});background-size:600% 600%}
html body:not(.home) .nx-bar,body:not(.home)>.top,body:not(.home) .pwa-bar{display:none!important}
@media (max-height:480px) and (min-width:560px){.af-card{max-width:600px;padding:12px 18px}.af-card h1{font-size:22px}.af-score{font-size:36px}.af-card .go{padding:10px;margin-top:8px}.af-row button,.af-row a{padding:8px}.af-pick.three{grid-template-columns:repeat(3,minmax(0,1fr))}.af-pick.three button{flex-direction:column;text-align:center;align-items:center}.home #af-home{padding-top:74px}}
@media (prefers-reduced-motion:reduce){*{animation-duration:.01ms!important}}`;
window.AF = function (cfg) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = document.querySelector('#game'), $ = s => root.querySelector(s);
  root.insertAdjacentHTML('beforeend', '<canvas aria-label="' + cfg.title + ' game"></canvas><div class="af-btns"><button data-x="mute" aria-label="Sound on or off"></button><button data-x="pause" aria-label="Pause">❚❚</button></div>' +
    '<div class="af-ov" id="af-home"></div><div class="af-ov hidden" id="af-over"></div><div class="af-ov hidden" id="af-pick"></div><div class="af-ov hidden" id="af-pause"><div class="af-card"><h1>Paused</h1><button class="go" data-x="resume">▶ Resume</button><div class="af-row"><button data-x="again">↻ Restart</button><button data-x="home">☰ Menu</button></div></div></div><div class="af-ov hidden" id="af-quiz"></div>');
  const cv = $('canvas'), c = cv.getContext('2d'), atlas = new Image(); atlas.src = AT;
  const A = { c, cv, root, state: 'home', W: 0, H: 0, store, keys: {}, TAU, muted: store.get('arcade_muted', false), best: store.get(cfg.key + '_best', 0), touch: matchMedia('(hover:none)').matches, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, headless: false };
  const resize = () => { const r = root.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5); A.W = r.width; A.H = r.height; A.dpr = d; cv.width = A.W * d; cv.height = A.H * d; cfg.resize && cfg.resize(A); }; addEventListener('resize', resize);
  // ---- art
  A.spr = (n, x, y, s, a, al) => { const i = NAMES.indexOf(n); if (i < 0 || !atlas.naturalWidth) return; if (al !== undefined) c.globalAlpha = al; if (a) { c.save(); c.translate(x, y); c.rotate(a); c.drawImage(atlas, i % 6 * 160, (i / 6 | 0) * 160, 160, 160, -s / 2, -s / 2, s, s); c.restore(); } else c.drawImage(atlas, i % 6 * 160, (i / 6 | 0) * 160, 160, 160, x - s / 2, y - s / 2, s, s); if (al !== undefined) c.globalAlpha = 1; };
  A.icon = n => { const i = NAMES.indexOf(n); return '<span class="af-ic" style="background-position:' + i % 6 * 20 + '% ' + (i / 6 | 0) * 20 + '%"></span>'; };
  A.txt = (t, x, y, s, f, al) => { c.font = '900 ' + s + 'px Nunito,system-ui,sans-serif'; c.textAlign = al || 'center'; c.lineJoin = 'round'; c.lineWidth = s * .24; c.strokeStyle = 'rgba(18,8,40,.9)'; c.strokeText(t, x, y); c.fillStyle = f || '#fff'; c.fillText(t, x, y); };
  // ---- particles and pop-up words (game coordinates)
  let parts = [], pops = []; A.shakeV = 0;
  A.puff = (x, y, n, col, sp, size) => { if (A.headless) return; for (let i = 0; i < n && parts.length < 220; i++) { const a = Math.random() * TAU, s = sp * (.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, l: .3 + Math.random() * .5, r: size * (.5 + Math.random()), c: Array.isArray(col) ? col[i % col.length] : col }); } };
  A.pop = (t, x, y, col, s) => { if (!A.headless) { pops.push({ t: 0, s: s || 20, text: t, x, y, c: col || '#ffd23f' }); if (pops.length > 40) pops.shift(); } };
  A.fx = dt => { for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .97; p.vy *= .97; } parts = parts.filter(p => p.t < p.l); for (const p of pops) p.t += dt; pops = pops.filter(p => p.t < .9); A.shakeV *= Math.exp(-dt * 9); if (A.shakeV < .3) A.shakeV = 0; };
  A.drawFx = () => { for (const p of parts) { c.globalAlpha = 1 - p.t / p.l; c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); } for (const p of pops) { c.globalAlpha = Math.min(1, (0.9 - p.t) * 3); A.txt(p.text, p.x, p.y - p.t * 46, p.s * (p.t < .1 ? .6 + p.t * 4 : 1), p.c); } c.globalAlpha = 1; };
  A.clearFx = () => { parts = []; pops = []; A.shakeV = 0; };
  // ---- sound
  let ac, master, nb, next = 0, beat = 0; const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  A.audio = () => { if (ac) { if (ac.state === 'suspended') ac.resume(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = A.muted ? 0 : 1; master.connect(ac.destination); } catch (e) { ac = null; } };
  A.tone = (f, d, type, v, to, wait) => { if (!ac || A.muted || A.headless) return; const t = ac.currentTime + (wait || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v || .07, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d); };
  A.noise = (d, v, fq, wait) => { if (!ac || A.muted || A.headless) return; if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const q = nb.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; } const t = ac.currentTime + (wait || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; f.type = 'bandpass'; f.frequency.value = fq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + d); };
  A.sfx = n => { if (n === 'win') [523, 659, 784, 1046, 1318].forEach((f, i) => A.tone(f, .3, 'triangle', .09, 0, i * .1)); else if (n === 'lose') [392, 330, 262, 196].forEach((f, i) => A.tone(f, .3, 'triangle', .08, 0, i * .14)); else if (n === 'up') [523, 784, 1046].forEach((f, i) => A.tone(f, .18, 'triangle', .07, 0, i * .07)); else if (n === 'hurt') { A.tone(200, .25, 'sawtooth', .08, 60); A.noise(.15, .15, 500); } else if (n === 'boom') { A.noise(.4, .25, 300); A.tone(120, .35, 'sine', .14, 35); } else if (n === 'tick') A.tone(700, .05, 'triangle', .04); else if (n === 'no') A.tone(220, .18, 'square', .035, 160); };
  function music() { if (!ac || A.muted || A.state !== 'play' || !cfg.music) { if (ac) next = ac.currentTime + .05; return; } const t = ac.currentTime; if (next < t - .3) next = t; while (next < t + .12) { const i = beat % 16, w = next - t, root = cfg.music.chords[(beat / 16 | 0) % 4], hz = s => 110 * Math.pow(2, s / 12); if (i % (cfg.music.kick || 4) === 0) A.tone(110, .12, 'sine', .1, 42, w); if (i % 8 === 4) A.noise(.08, .05, 1800, w); if (i % 4 !== 1) A.tone(hz(root) / 2, .14, 'triangle', .07, 0, w); if (hash(beat % 64 + cfg.key.length) > .45) A.tone(hz(root + 24 + cfg.music.scale[hash(beat % 32 + 3) * 5 | 0]), .13, 'square', .011, 0, w); beat++; next += cfg.music.step; } }
  // ---- screens
  const show = id => { ['home', 'over', 'pick', 'pause', 'quiz'].forEach(k => $('#af-' + k).classList.toggle('hidden', k !== id)); document.body.classList.toggle('riding', !id); document.body.classList.toggle('home', id === 'home'); };
  A.home = () => { A.state = 'home'; A.clearFx(); cfg.reset(); $('#af-home').innerHTML = '<div class="af-card"><h1>' + cfg.title + '</h1><p>' + cfg.sub + '</p>' + (cfg.menu ? cfg.menu() : '') + '<button class="go" data-x="play">▶ Play</button><p>' + cfg.how + '</p><p class="af-best">Best: <b>' + A.best.toLocaleString() + '</b>' + medal(A.best) + '</p><div data-pwa-install></div></div>'; show('home'); };
  const medal = s => { let m = ''; cfg.medals.forEach((v, i) => { if (s >= v) m = ' · ' + ['🥉 Bronze', '🥈 Silver', '🥇 Gold', '💎 Legend'][i]; }); return m; };
  A.start = () => { A.audio(); store.set(cfg.key + '_plays', store.get(cfg.key + '_plays', 0) + 1); A.keys = {}; A.clearFx(); cfg.reset(); show(null); A.state = 'play'; last = performance.now(); if (document.activeElement) document.activeElement.blur(); cfg.begin && cfg.begin(); };
  const again = () => { if (window.ArcadeQuiz && ArcadeQuiz.due()) { A.state = 'quiz'; show('quiz'); ArcadeQuiz.show($('#af-quiz'), window.ArcadeNet, A.start); } else A.start(); };
  A.pause = () => { if (A.state !== 'play') return; A.state = 'paused'; A.keys = {}; show('pause'); };
  A.resume = () => { if (A.state === 'paused' || A.state === 'pick') { A.state = 'play'; show(null); last = performance.now(); } };
  // A.choose(title, [{icon,name,text}], done): pauses for a pick; keys 1-3 work too
  let pickFn = null;
  A.choose = (title, sub, list, done) => { if (A.headless) { done(list[Math.random() * list.length | 0]); return; } A.state = 'pick'; A.keys = {}; const at = performance.now(); $('#af-pick').innerHTML = '<div class="af-card"><h1>' + title + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '<div class="af-pick three">' + list.map((o, i) => '<button data-i="' + i + '">' + A.icon(o.icon) + '<span><b>' + o.name + '</b><small>' + o.text + '</small></span></button>').join('') + '</div></div>'; show('pick'); pickFn = i => { if (!list[i] || performance.now() - at < 350) return; pickFn = null; A.sfx('tick'); A.resume(); done(list[i]); }; };
  A.over = (score, won, title, extra) => {
    if (A.headless) { A.state = 'over'; return; } A.state = 'over'; A.keys = {}; score = Math.min(cfg.cap, Math.round(score)); const nb_ = score > A.best; if (nb_) { A.best = score; store.set(cfg.key + '_best', score); } if (won) store.set(cfg.key + '_wins', store.get(cfg.key + '_wins', 0) + 1); A.sfx(won ? 'win' : 'lose');
    const nm = cfg.medals.findIndex(v => score < v);
    $('#af-over').innerHTML = '<div class="af-card"><h1>' + title + '</h1><div class="af-score">' + score.toLocaleString() + '</div><p class="af-best">' + (nb_ ? '🔥 New best!' : 'Best: ' + A.best.toLocaleString()) + medal(score) + (nm >= 0 ? '<br>Next medal at ' + cfg.medals[nm].toLocaleString() : '') + '</p>' + (extra || '') + '<button class="go" data-x="again">↻ Play again</button><div class="af-row"><button data-x="home">☰ Menu</button><a href="arcade.html">🎮 Arcade</a></div><p>💡 ' + cfg.facts[Math.random() * cfg.facts.length | 0] + '</p></div>';
    if (window.ArcadeQuiz) ArcadeQuiz.roundDone(); if (window.DoppArcadePost) DoppArcadePost(cfg.key, score, !!won); lockT = performance.now() + 500; show('over');
  };
  let lockT = 0;
  root.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled || b.closest('#af-quiz')) return; const x = b.dataset.x; if (b.dataset.i !== undefined && pickFn && b.closest('#af-pick')) return pickFn(+b.dataset.i);
    if (x === 'play') again(); else if (x === 'again') { if (A.state === 'paused') A.start(); else if (performance.now() > lockT) again(); } else if (x === 'home') A.home(); else if (x === 'resume') A.resume(); else if (x === 'pause') A.pause(); else if (x === 'mute') { A.muted = !A.muted; store.set('arcade_muted', A.muted); A.audio(); if (master) master.gain.value = A.muted ? 0 : 1; b.textContent = A.muted ? '🔇' : '🔊'; b.blur(); } else if (cfg.click) cfg.click(b); });
  const K = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'act', Enter: 'act' };
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyP' || e.code === 'Escape') { A.state === 'play' ? A.pause() : A.state === 'paused' && A.resume(); return; } if (A.state === 'pick' && /^(Digit|Numpad)[1-4]$/.test(e.code) && pickFn) return pickFn(+e.code.slice(-1) - 1);
    if (e.code === 'Enter' && (A.state === 'home' || A.state === 'over' || A.state === 'paused') && !(e.target.closest && e.target.closest('button,a'))) { const b = root.querySelector('.af-ov:not(.hidden) .go'); if (b) { e.preventDefault(); b.click(); } return; }
    const k = K[e.code]; if (!k || A.state !== 'play') return; e.preventDefault(); A.audio(); if (!e.repeat) { A.keys[k] = true; } cfg.key_ && cfg.key_(k, e.repeat); });
  addEventListener('keyup', e => { const k = K[e.code]; if (k) A.keys[k] = false; }); addEventListener('blur', () => { A.keys = {}; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) A.pause(); });
  ['down', 'move', 'up', 'cancel'].forEach(n => (n === 'up' || n === 'cancel' ? window : cv).addEventListener('pointer' + n, e => { if (A.state === 'play' && cfg.ptr) { if (n === 'down') { A.audio(); e.preventDefault(); } if (e.pointerType === 'touch') A.touch = true; const r = cv.getBoundingClientRect(); cfg.ptr(n === 'cancel' ? 'up' : n, e.clientX - r.left, e.clientY - r.top, e); } })); cv.addEventListener('contextmenu', e => e.preventDefault());
  let last = performance.now();
  const frame = now => { requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; music(); if (A.headless || A.state === 'paused' || A.state === 'pick') return; if (A.state === 'play') cfg.update(dt); A.fx(dt); c.setTransform(A.dpr, 0, 0, A.dpr, 0, 0); cfg.draw(c, dt); };
  $('[data-x=mute]').textContent = A.muted ? '🔇' : '🔊';
  A.go = () => { resize(); A.home(); requestAnimationFrame(frame); };
  return A;
};
})();
