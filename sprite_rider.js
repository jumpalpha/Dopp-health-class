// sprite_rider.js — Sprite Rider (rebuilt 2026-12). The page is dopp_motomania.html.
// Two controls: GAS (ground: go, air: backflip) and BRAKE (ground: slow, air: frontflip). Let go in the air to level out.
// 12 tracks in 4 worlds + a Daily Track that is the same for everyone each day.
// Leaderboard score = the sum of your best score on each of the 12 tracks (2,500 max each = 30,000, the server's cap).
(function () {
'use strict';
const $ = s => document.querySelector(s);
const TAU = Math.PI * 2, CELL = 8, PIT = 1e6;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- physics numbers
const G = 1000, R = 16, WX = 30, WY = 14, SPRING = 900, DAMP = 42, INERTIA = 700, HEAD = 46;
const BIKES = [
  { name: 'Trail Pup',    need: 0,  acc: 900,  max: 880,  spin: 8.2, c: '#ff4d5e', d: '#a81e3a', note: 'Steady and friendly' },
  { name: 'Berry Blitz',  need: 5,  acc: 1080, max: 890,  spin: 8.2, c: '#a76bff', d: '#5b2bb0', note: 'Quick off the line' },
  { name: 'Flip Fox',     need: 12, acc: 930,  max: 890,  spin: 10.4, c: '#ff9f1c', d: '#b35a00', note: 'Spins way faster' },
  { name: 'Volt',         need: 20, acc: 980,  max: 960,  spin: 8.4, c: '#25c8ff', d: '#0b6fa8', note: 'Highest top speed' },
  { name: 'Phoenix',      need: 30, acc: 1120, max: 950,  spin: 10, c: '#ffd23f', d: '#e2431e', note: 'Legendary flame trail', flame: 1 }
];

// ---------------------------------------------------------------- track builder
function Builder() {
  const H = [], b = { H, y: 0, fruit: [], rings: [], boosts: [], pads: [], loops: [], bridges: [], stomps: [], junk: [], cps: [], chases: [], pits: [], signs: [] };
  const n = L => Math.max(1, Math.round(L / CELL));
  const curve = (L, f) => { const N = n(L), y0 = b.y; for (let i = 1; i <= N; i++) { b.y = y0 + f(i / N); H.push(b.y); } return b; };
  Object.defineProperty(b, 'x', { get: () => (H.length - 1) * CELL });
  H.push(0);
  const arc = (x0, y0, vx, vy, count, t0, t1) => { for (let i = 0; i < count; i++) { const t = lerp(t0, t1, count > 1 ? i / (count - 1) : .5); b.fruit.push({ x: x0 + vx * t, y: y0 + vy * t + .5 * (b.g || G) * t * t }); } };
  const pit = L => { const N = n(L), x0 = b.x; for (let i = 0; i < N; i++) H.push(PIT); b.pits.push({ x0, x1: b.x + CELL, y: b.y }); };
  Object.assign(b, {
    run: L => curve(L, () => 0),
    slope: (L, h) => curve(L, t => h * (.5 - .5 * Math.cos(Math.PI * t))),
    roll: (k, amp, len) => { const x = b.x; curve(k * len, t => -amp * (.5 - .5 * Math.cos(TAU * k * t))); for (let i = 0; i < k; i++) b.fruit.push({ x: x + (i + .5) * len, y: b.y - amp - 62 }); return b; },
    kick: (L, h) => curve(L, t => -h * t * t),
    land: (L, h) => curve(L, t => h * (1 - (1 - t) * (1 - t))),
    boost: () => { b.run(80); b.boosts.push({ x0: b.x, x1: b.x + 150 }); return b.run(230); },
    // gap jump over a pit. big: 0 small, 1 medium, 2 huge. dy > 0 lands lower.
    jump: (w, big, dy) => {
      const K = [[230, 78], [280, 135], [330, 205]][big || 0]; b.run(140); b.kick(K[0], K[1]);
      const x = b.x, y = b.y, s = 2 * K[1] / K[0], v = [740, 790, 860][big || 0], c = 1 / Math.hypot(1, s);
      arc(x, y - 44, v * c, -v * c * s, 3 + (big || 0), .2, [.62, .85, 1.1][big || 0]);
      if (big) b.rings.push({ x: x + v * c * (v * c * s / (b.g || G)), y: y - 40 - Math.pow(v * c * s, 2) / 2 / (b.g || G), r: 62 });
      b.y = y + K[1] * .55 + (dy || 0); pit(w); H.push(b.y); b.land(300, K[1] * .45 + 20); return b.run([200, 360, 560][big || 0] * b.far);
    },
    // safe jump: no pit underneath, just air time
    hop: big => { const K = [[230, 80], [290, 140], [340, 215]][big || 0]; b.run(120); b.kick(K[0], K[1]);
      const x = b.x, y = b.y, s = 2 * K[1] / K[0], v = [740, 800, 880][big || 0], c = 1 / Math.hypot(1, s); arc(x, y - 44, v * c, -v * c * s, 4, .2, .9);
      b.y = y + K[1]; H.push(b.y); b.run((480 + (big || 0) * 300) * b.far); return b; },
    // ride off a cliff: giant air
    cliff: h => { b.run(160); b.kick(200, 40); const x = b.x, y = b.y; arc(x, y - 40, 720, -250, 6, .25, 1.15); b.y += h * .55; H.push(b.y); b.land(700, h * .45 + 40); return b.run(520 * b.far); },
    loop: r => { b.boost(); b.run((r || 130) + 40); b.loops.push({ x: b.x, y: b.y, r: r || 130 }); return b.run((r || 130) + 260); },
    // springy mushroom over a wide pit
    bounce: (w, up) => { b.run(160); b.pads.push({ x0: b.x, x1: b.x + 120, y: b.y }); b.run(120); const x = b.x, y = b.y; arc(x, y - 60, 640, -980, 6, .3, 1.4);
      b.y = y - (up || 0); pit(w || 420); H.push(b.y); return b.run(1300 * Math.sqrt(b.far)); },
    bridge: L => { b.run(80); b.bridges.push({ x0: b.x + CELL, x1: b.x + Math.round(L / CELL) * CELL, y: b.y, t: [] }); const x = b.x; b.run(L); b.pits.push({ x0: x, x1: b.x, y: b.y, under: 1 }); for (let i = 1; i < 5; i++) b.fruit.push({ x: x + L * i / 5, y: b.y - 60 }); return b.run(160); },
    stomp: k => { b.run(700 * b.far); for (let i = 0; i < (k || 1); i++) { b.run(150); b.stomps.push({ x: b.x, y: b.y, ph: b.stomps.length * .9 }); b.run(330); } return b.boost(); },
    smash: (cols, rows) => { b.run(200); const x = b.x; for (let c = 0; c < cols; c++) for (let r = 0; r < rows - Math.abs(c - (cols >> 1)) * 0 ; r++) b.junk.push({ x: x + c * 50, y: b.y - 26 - r * 50, k: 4 + Math.floor(hash(b.junk.length + x) * 7) }); b.run(cols * 50 + 220); return b; },
    cp: () => { b.run(120); b.cps.push(b.x); return b.run(340); },
    chase: king => { b.chases.push({ x0: b.x, x1: Infinity, king: !!king }); return b; },
    endChase: () => { b.chases[b.chases.length - 1].x1 = b.x; return b; },
    sign: text => { b.signs.push({ x: b.x, text }); return b; },
    end: () => { b.run(500); b.finish = b.x; b.run(2600); return b; }
  });
  b.run(900);
  return b;
}

const WORLDS = [
  { name: 'Green Valley', g: 1, sky: ['#3fb8ff', '#a8e6ff', '#fff3c9'], sun: '#fff7c2', far: ['hill', '#8fd3c8', '#6cc0b0'], near: ['hill', '#57b377', '#3d9a66'], dirt: ['#a8693a', '#5e3417'], top: '#5fd35a', rim: '#b7ff8a', liquid: ['#ff5fa2', '#b3125f'], deco: 'tree', scale: [0, 4, 7, 9, 12] },
  { name: 'Candy Canyon', g: 1, sky: ['#ff6f91', '#ffb26b', '#ffe9b0'], sun: '#fff0a8', far: ['mesa', '#e98a8a', '#d46a7e'], near: ['mesa', '#b9527a', '#8f3a68'], dirt: ['#c5553f', '#6b2030'], top: '#ffd9ec', rim: '#ffffff', liquid: ['#7a4022', '#3b1b0c'], deco: 'candy', scale: [0, 3, 5, 7, 10] },
  { name: 'Neon Nights', g: 1, sky: ['#0b0730', '#3a1470', '#d0348f'], sun: '#ff7ad1', far: ['city', '#2b1763', '#1f0f4d'], near: ['city', '#170b3d', '#0d0628'], dirt: ['#241452', '#0c0524'], top: '#25e8ff', rim: '#d9fcff', liquid: ['#36ff9a', '#067a4b'], deco: 'lamp', scale: [0, 3, 7, 10, 12], night: 1 },
  { name: 'Moon Base', g: .55, sky: ['#02030f', '#0b1138', '#26336e'], sun: null, far: ['peak', '#3a4474', '#2a3360'], near: ['peak', '#59639a', '#444d82'], dirt: ['#8f97b8', '#474e74'], top: '#d5dcf7', rim: '#ffffff', liquid: ['#8d5bff', '#34127a'], deco: 'crystal', scale: [0, 2, 4, 7, 9], night: 1, moon: 1 }
];

// Each track teaches or remixes one thing.
const TRACKS = [
  { w: 0, name: 'First Flight', par: 0, make: b => b.sign('GAS').run(300).roll(2, 46, 340).sign('SMASH').smash(4, 3).sign('FLIP').hop(2).hop(2).cp().smash(5, 4).cliff(380).boost().hop(2).cp().jump(220, 1).loop(150).cliff(420) },
  { w: 0, name: 'Loop Meadow', par: 0, make: b => b.roll(2, 60, 360).loop(130).jump(260, 0).cp().cliff(420).smash(3, 5).hop(2).cp().loop(170).jump(320, 1).roll(4, 50, 300).cp().jump(300, 1, 60).boost().jump(520, 2, 80) },
  { w: 0, name: 'Donut Run!', par: 0, make: b => b.hop(1).jump(280, 0).cp().sign('RUN').chase().run(400).roll(3, 40, 360).smash(3, 3).jump(240, 0).slope(700, 260).jump(280, 1).cp().roll(2, 50, 360).loop(140).jump(300, 1).slope(600, 200).run(200).endChase().cp().boost().jump(560, 2, 120) },
  { w: 1, name: 'Mushroom Hop', par: 0, make: b => b.hop(1).sign('BOUNCE').bounce(380, 0).cp().smash(4, 4).bounce(480, 100).cliff(380).cp().jump(320, 1).bounce(480, 60).bounce(480, 60).cp().loop(160).jump(560, 2, 100) },
  { w: 1, name: 'Cookie Bridges', par: 0, make: b => b.jump(280, 0).cp().sign('BRIDGE').bridge(700).hop(1).bridge(1000).cp().jump(320, 1).cliff(450).bridge(800).jump(300, 0).cp().boost().bridge(1300).loop(150).jump(340, 1).smash(6, 4) },
  { w: 1, name: 'Soda Smashers', par: 0, make: b => b.hop(2).cp().sign('STOMP').stomp(1).jump(300, 1).cp().stomp(2).bounce(460, 60).cp().roll(3, 60, 340).stomp(2).jump(560, 2, 100).cp().bridge(900).stomp(1).jump(340, 1) },
  { w: 2, name: 'Neon Rush', par: 0, make: b => b.boost().hop(2).loop(150).loop(180).cp().boost().jump(600, 2, 60).smash(4, 5).roll(5, 46, 290).cp().cliff(600).loop(150).jump(340, 1).cp().bounce(500, 80).boost().jump(620, 2, 120).loop(200) },
  { w: 2, name: 'Rooftops', par: 0, make: b => b.jump(300, 1, -20).jump(320, 1, 40).cp().bridge(600).jump(320, 1, 60).bridge(700).cp().stomp(1).jump(340, 1).cliff(500).cp().jump(320, 1).jump(340, 1, 60).boost().jump(620, 2).cp().bounce(500, 100).bridge(1000).smash(6, 5) },
  { w: 2, name: 'King Junk', par: 0, make: b => b.hop(2).cp().stomp(1).cp().sign('RUN').chase(1).run(450).jump(280, 1).smash(3, 4).bridge(700).loop(150).jump(320, 1).cp().slope(600, 220).roll(4, 50, 320).jump(320, 1).bounce(460, 40).cliff(400).endChase().cp().boost().jump(620, 2, 140) },
  { w: 3, name: 'Low Gravity', par: 0, make: b => b.sign('MOON').hop(0).run(500).hop(1).cp().jump(500, 1).hop(2).cp().cliff(400).jump(620, 1, 60).roll(3, 60, 420).cp().boost().jump(900, 2, 80).smash(6, 6) },
  { w: 3, name: 'Crater Skip', par: 0, make: b => b.jump(500, 1).cp().bounce(700, 60).loop(190).jump(600, 1).cp().bridge(1000).jump(560, 0).cliff(600).cp().stomp(2).boost().jump(1000, 2, 100).bounce(700, 80) },
  { w: 3, name: 'Legend of Wellness', par: 0, make: b => b.hop(2).loop(160).cp().stomp(1).bridge(900).jump(600, 1).cp().sign('RUN').chase(1).run(450).jump(520, 1).loop(170).bounce(700, 60).cliff(500).bridge(900).endChase().cp().boost().jump(1000, 2, 120).smash(7, 6).loop(230) }
];
/*PARS*/const PARS = [20.9, 23.3, 22.3, 24.3, 22.6, 29.9, 28.5, 31.7, 28.7, 28.8, 31.5, 34.5];/*END*/

// Dates whose random track a computer rider could not finish cleanly (checked through 2029); they use a spare seed.
/*SPARE*/const SPARE = {"20261204":70261204,"20261228":71261228,"20270110":70270110,"20270115":72270115,"20270206":70270206,"20270215":70270215,"20270227":70270227,"20270321":70270321,"20270410":70270410,"20270422":70270422,"20270426":70270426,"20270515":70270515,"20270525":70270525,"20270612":70270612,"20270801":70270801,"20270804":70270804,"20270807":70270807,"20270919":70270919,"20271030":70271030,"20271114":70271114,"20271120":70271120,"20271122":70271122,"20271123":70271123,"20271214":70271214,"20271218":70271218,"20271228":70271228,"20271231":70271231,"20280103":70280103,"20280108":70280108,"20280110":70280110,"20280118":70280118,"20280127":70280127,"20280202":70280202,"20280208":70280208,"20280217":70280217,"20280225":70280225,"20280329":70280329,"20280405":70280405,"20280411":70280411,"20280416":70280416,"20280513":70280513,"20280525":70280525,"20280616":70280616,"20280620":70280620,"20280624":70280624,"20280629":70280629,"20280712":70280712,"20280807":70280807,"20280907":70280907,"20280924":70280924,"20280929":70280929,"20281102":70281102,"20281125":70281125,"20290102":70290102,"20290206":70290206,"20290208":70290208,"20290307":70290307,"20290406":70290406,"20290423":70290423,"20290430":70290430,"20290525":70290525,"20290609":70290609,"20290614":72290614,"20290622":70290622,"20290628":70290628,"20290630":70290630,"20290702":70290702,"20290707":70290707,"20290715":70290715,"20290808":70290808,"20290810":70290810,"20290815":70290815,"20290823":70290823,"20290825":70290825,"20290911":70290911,"20290915":70290915,"20290925":70290925,"20291003":70291003,"20291017":70291017,"20291018":70291018,"20291022":70291022,"20291023":70291023,"20291103":70291103,"20291109":70291109,"20291203":71291203,"20291212":71291212,"20291217":70291217,"20291229":71291229};/*END*/
function dailySeed() { const d = new Date(), s = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); return SPARE[s] || s; }
function dailyTrack(seed) {
  const r = rng(seed), w = Math.floor(r() * 4), moon = w === 3;
  return { w, name: 'Daily Track', daily: seed, make: b => {
    const parts = [
      () => b.roll(2 + Math.floor(r() * 3), 40 + r() * 25, 320 + r() * 80), () => b.hop(Math.floor(r() * 3)), () => b.jump((moon ? 480 : 260) + r() * 60, 1, r() * 60),
      () => b.loop(130 + r() * 60), () => b.bounce(440, r() * 80), () => b.bridge(600 + r() * 500), () => b.cliff(320 + r() * 260), () => b.smash(3 + Math.floor(r() * 4), 3 + Math.floor(r() * 3)),
      () => b.boost().jump(moon ? 850 : 540, 2, 60 + r() * 60), () => b.stomp(1)
    ];
    let last = -1;
    for (let i = 0; i < 12; i++) { let k; do k = Math.floor(r() * parts.length); while (k === last); last = k; parts[k](); if (i % 3 === 2 && i < 11) b.cp(); }
    return b;
  } };
}
function buildTrack(def) { const b = Builder(); b.g = G * WORLDS[def.w].g; b.far = 1 / WORLDS[def.w].g; def.make(b); b.end(); b.def = def; b.world = WORLDS[def.w]; b.fruit.forEach((f, i) => { f.k = 12 + i % 6; }); return b; }

// ---------------------------------------------------------------- save data
const SAVE = Object.assign({ t: {}, bike: 0, daily: {} }, store.get('sprite_rider_save', {}));
const save = () => store.set('sprite_rider_save', SAVE);
const starsTotal = () => TRACKS.reduce((s, _, i) => s + ((SAVE.t[i] || {}).stars || 0), 0);
const riderTotal = () => Math.min(30000, TRACKS.reduce((s, _, i) => s + ((SAVE.t[i] || {}).score || 0), 0));
const unlocked = i => i === 0 || !!(SAVE.t[i - 1] || {}).time;

// ---------------------------------------------------------------- game state
let T, idx = 0, state = 'home', bike, B, time, bonus, trick, fruitGot, flips, combo, comboT, cpX, crashT, crashes, doneT, cam, parts = [], pops = [], debris = [], keys = { gas: false, brake: false },
    chase, ghost, rec, recT, shake = 0, slow = 0, hintT, fx = true, countFx = 0, medalNew = null, headless = false;

const solid = (i, peek) => {
  const h = T.H[i]; if (h === undefined || h === PIT) return PIT;
  if (peek) return h;
  const x = i * CELL;
  for (const br of T.bridges) if (x >= br.x0 && x <= br.x1) { const t = br.t[Math.floor((x - br.x0) / 40)]; if (t !== undefined && time - t > .55) return PIT; }
  return h;
};
// ground height + slope under x. Cliffs and pit edges are treated as clean steps, not steep slopes.
function ground(x, out) {
  const f = x / CELL, i = Math.floor(f), u = f - i; let a = solid(i), c = solid(i + 1);
  if (a === PIT && c === PIT) { out.y = PIT; out.s = 0; return out; }
  if (a === PIT || c === PIT || Math.abs(c - a) > CELL * 2.6) { const left = u < .5; out.y = left ? a : c; const j = left ? i : i + 1, p = solid(left ? j - 1 : j + 1); out.s = out.y === PIT || p === PIT ? 0 : clamp((left ? out.y - p : p - out.y) / CELL, -1.5, 1.5); return out; }
  out.y = a + (c - a) * u; out.s = (c - a) / CELL; return out;
}
const gA = { y: 0, s: 0 }, gB = { y: 0, s: 0 };
const lastSolid = x => { let i = Math.floor(x / CELL); while (i > 0 && (T.H[i] === PIT || T.H[i] === undefined)) i--; return T.H[i] || 0; };

function place(x, v) {
  ground(x, gA);
  B = { x, y: gA.y - R - WY, vx: v || 0, vy: 0, a: 0, w: 0, air: 0, rot: 0, spin: 0, on: false, loop: null, lo: 0, pen: [0, 0], boostT: 0, peak: 0 };
  combo = 0; comboT = 0; crashT = 0; chase = null;
  T.bridges.forEach(b => { b.t = []; });
  T.chases.forEach(c => { if (x >= c.x0 - 600 && x < c.x1) { c.off = false; if (x > c.x0) startChase(c); } });
}
function startChase(c) { chase = { c, x: B.x - 620, y: lastSolid(Math.max(0, B.x - 620)), rot: 0 }; say(c.king ? 'KING JUNK IS AFTER YOU!' : 'GIANT DONUT! RIDE!', '#ff6b9a', 34); sfx('alarm'); }
function load(i, daily) {
  idx = daily ? -1 : i; T = buildTrack(daily ? dailyTrack(dailySeed()) : TRACKS[i]); bike = BIKES[SAVE.bike] || BIKES[0];
  restart();
}
function restart() {
  time = 0; bonus = 0; trick = 0; fruitGot = 0; flips = 0; crashes = 0; doneT = 0; cpX = 430; parts = []; pops = []; debris = []; rec = []; recT = 0; slow = 0; hintT = 0; keys.gas = keys.brake = false;
  T.fruit.forEach(f => { f.got = false; }); T.rings.forEach(r => { r.got = false; }); T.junk.forEach(j => { j.hit = false; }); T.chases.forEach(c => { c.off = false; c.done = false; }); T.loops.forEach(l => { l.done = false; });
  place(430, 0); cam = { x: B.x, y: B.y, z: 1, lead: .3 };
  const sv = idx < 0 ? (SAVE.daily.seed === T.def.daily ? SAVE.daily : null) : SAVE.t[idx];
  ghost = !headless && sv && sv.time ? store.get('sprite_rider_g' + (idx < 0 ? 'd' : idx), null) : null;
  if (ghost && idx < 0 && ghost.seed !== T.def.daily) ghost = null;
}
function say(text, color, size) { if (headless) return; pops.push({ text, color: color || '#ffd23f', size: size || 30, t: 0 }); if (pops.length > 4) pops.shift(); }
function award(n, text, color) { combo++; comboT = 4; const m = Math.min(5, combo), p = n * m; trick += p; say(text + '  +' + p + (m > 1 ? '  x' + m : ''), color); }
function puff(x, y, n, color, sp, size, up) { if (headless) return; for (let i = 0; i < n && parts.length < 260; i++) { const a = Math.random() * TAU, s = sp * (.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (up || 0), t: 0, l: .4 + Math.random() * .6, r: size * (.5 + Math.random()), c: Array.isArray(color) ? color[i % color.length] : color }); } }

function crash(why) {
  if (crashT > 0 || doneT) return; lastWhy = why;
  crashT = .75; crashes++; B.loop = null; sfx('crash'); shake = 16; puff(B.x, B.y, 26, ['#ffd23f', '#ff6b3d', '#fff'], 420, 7, 120);
  if (!headless) debris.push({ hero: 1, x: B.x, y: B.y - 30, vx: B.vx * .7 + 120, vy: -520, a: B.a, w: 9, t: 0 }, { bike: 1, x: B.x, y: B.y, vx: B.vx * .5, vy: -260, a: B.a, w: -7, t: 0 });
  say(why || 'WIPEOUT!', '#ff8fa3', 34);
}
function stompY(s) { const t = ((time + s.ph) % 2.6) / 2.6; return t < .5 ? 1 : t < .56 ? 1 - (t - .5) / .06 : t < .72 ? 0 : (t - .72) / .28; }   // 1 = up, 0 = slammed

function land(sl) {
  const turns = Math.floor((Math.abs(B.rot) + 1.1) / TAU), off = Math.abs(wrap(B.a - Math.atan(sl)));
  if (turns > 0) {
    flips += turns; bonus += .5 * turns;
    const nm = ['', '', 'DOUBLE ', 'TRIPLE ', 'QUAD ', 'MEGA '][Math.min(5, turns)] + (B.rot < 0 ? 'BACKFLIP' : 'FRONTFLIP');
    award([0, 60, 150, 280, 450, 600][Math.min(5, turns)], nm + '!', turns > 1 ? '#ff9f1c' : '#7CFFB2');
    B.boostT = .35 + .25 * turns; sfx('trick', turns); if (turns > 1) shake = 8;
  } else if (B.air > 1.25) award(30, 'BIG AIR!', '#8fe3ff');
  if (off < .24 && B.air > .55) { trick += 15; if (!turns) say('PERFECT LANDING', '#c8f7ff', 22); B.boostT = Math.max(B.boostT, .3); sfx('perfect'); }
  puff(B.x, B.y + 28, 10, T.world.top, 190, 6, 60); sfx('land');
}

// one physics step (1/240 s)
function step(dt) {
  if (crashT > 0) return;
  const g = T.b_g || (T.b_g = G * T.world.g), vmax = bike.max;
  const gas = keys.gas || (doneT && false), brake = keys.brake || (doneT > .4);
  // riding a loop
  if (B.loop) {
    const L = B.loop; B.lv = clamp(B.lv + ((gas ? 500 : 0) - g * .4 * Math.sin(B.lo)) * dt, 560, 1200);
    B.lo += B.lv / (L.r - 26) * dt; const r = L.r - R - WY, k = B.lo / TAU * 70;
    const px = B.x, py = B.y; B.x = L.x + k + Math.sin(B.lo) * r; B.y = L.y - L.r + Math.cos(B.lo) * r; B.a = -B.lo; B.vx = (B.x - px) / dt; B.vy = (B.y - py) / dt;
    if (B.lo >= TAU) { B.loop = null; B.a = 0; B.w = 0; B.vx = B.lv; B.vy = 0; B.y = L.y - R - WY; B.air = 0; B.rot = 0; award(50, 'LOOP!', '#ffd23f'); sfx('trick', 1); }
    return;
  }
  const ca = Math.cos(B.a), sa = Math.sin(B.a); let fx_ = 0, fy = g, tq = 0, hits = 0, sl = 0, worst = 0;
  for (let i = 0; i < 2; i++) {
    const lx = i ? WX : -WX, rx = lx * ca - WY * sa, ry = lx * sa + WY * ca, wx = B.x + rx, wy = B.y + ry;
    ground(wx, gA); B.pen[i] = 0; if (gA.y === PIT) continue;
    const inv = 1 / Math.hypot(1, gA.s), pen = R - (gA.y - wy) * inv; if (pen <= 0) continue;
    if (pen > 58) { ground(B.x - 40, gB); if (gB.y === PIT || gA.y < gB.y - 40) { crash('SPLAT!'); return; } }
    const nx = gA.s * inv, ny = -inv, vn = (B.vx - B.w * ry) * nx + (B.vy + B.w * rx) * ny, f = Math.max(0, SPRING * Math.min(pen, 22) - DAMP * vn);
    fx_ += nx * f; fy += ny * f; tq += (rx * ny - ry * nx) * f; hits++; sl += gA.s; B.pen[i] = Math.min(pen, 12); worst = Math.max(worst, pen - 13);
    for (const br of T.bridges) if (wx >= br.x0 && wx <= br.x1) { const k = Math.floor((wx - br.x0) / 40); if (br.t[k] === undefined) { br.t[k] = time; sfx('plank'); } }
  }
  if (hits) {
    sl /= hits; const inv = 1 / Math.hypot(1, sl), tx = inv, ty = sl * inv, va = B.vx * tx + B.vy * ty;
    if (!B.on && B.air > .22) land(sl);
    let a = 0;
    if (gas && va < vmax) a = bike.acc * (va < 300 ? 1.35 : 1) * (1 - Math.pow(Math.max(0, va) / vmax, 4));
    else if (brake) a = va > 20 ? -1500 : va > -220 ? -600 : 0;
    else a = -va * .16;
    if (va > vmax) a -= (va - vmax) * .55;
    if (B.boostT > 0 && va < 1150) a += 1300;
    for (const p of T.boosts) if (B.x > p.x0 && B.x < p.x1 && va < 1180) { a += 3600; if (!p.s || time - p.s > 1) { p.s = time; sfx('boost'); } B.boostT = Math.max(B.boostT, .25); }
    fx_ += tx * a; fy += ty * a;
    const d = wrap(Math.atan(sl) - B.a); tq += INERTIA * (d * 95 - B.w * 11);                // strong, friendly self-righting
    if (worst > 0) { const nx = sl * inv, ny = -inv, vn = B.vx * nx + B.vy * ny; B.x += nx * worst * .5; B.y += ny * worst * .5; if (vn < 0) { B.vx -= nx * vn * .5; B.vy -= ny * vn * .5; } }
    B.on = true; B.air = 0; B.rot = 0;
    for (const p of T.pads) if (B.x > p.x0 - 10 && B.x < p.x1 + 20) { B.vy = -1000 * Math.sqrt(T.world.g); B.vx = clamp(B.vx, 620, 880); B.y -= 6; B.on = false; B.air = .12; sfx('bounce'); p.s = time; puff(B.x, B.y + 30, 14, ['#ff8fc7', '#fff'], 260, 6, 60); B.x += B.vx * dt; B.y += B.vy * dt; return; }
    for (const L of T.loops) if (!L.done && B.x >= L.x && B.x < L.x + 60 && B.vx > 100) { L.done = true; B.loop = L; B.lo = 0; B.lv = Math.max(B.vx, 640); return; }
  } else {
    B.on = false; B.air += dt;
    if (B.air > .13) {
      const dir = (brake && !doneT ? 1 : 0) - (gas ? 1 : 0);
      if (dir) tq += INERTIA * clamp((dir * bike.spin - B.w) * 14, -46, 46);
      else { const d = wrap(clamp(Math.atan2(B.vy, Math.max(200, B.vx)), -.8, .8) - B.a); tq += INERTIA * clamp(d * 34 - B.w * 11, -70, 70); }
    }
    B.rot += B.w * dt;
  }
  if (B.boostT > 0) B.boostT -= dt;
  B.vx += fx_ * dt; B.vy += fy * dt; B.w = clamp(B.w + tq / INERTIA * dt, -14, 14);
  B.x += B.vx * dt; B.y += B.vy * dt; B.a += B.w * dt;
  if (B.x < 380) { B.x = 380; B.vx = Math.max(0, B.vx); }
  // rider's head
  const hx = B.x + Math.sin(B.a) * HEAD, hy = B.y - Math.cos(B.a) * HEAD; ground(hx, gA);
  if (gA.y !== PIT && hy + 8 > gA.y && hy < gA.y + 120) { crash('WIPEOUT!'); return; }
  if (B.y > lastSolid(B.x) + 330) { crash('SPLASH!'); puff(B.x, B.y - 40, 30, T.world.liquid[0], 380, 9, 300); return; }
  for (const s of T.stomps) if (Math.abs(B.x - s.x) < 74) { const bottom = s.y - stompY(s) * 200; if (hy < bottom && B.y + 20 > bottom - 170) { crash('SQUISHED!'); return; } }
}

// things that only need checking once per frame
function tick(dt) {
  time += doneT ? 0 : dt; hintT += dt;
  if (comboT > 0 && (comboT -= dt) <= 0) combo = 0;
  if (crashT > 0) { crashT -= dt; if (crashT <= 0) { debris = []; place(cpX, cpX > 430 ? 560 : 0); } return; }
  const ry = B.y - 24;
  for (const f of T.fruit) if (!f.got && Math.abs(f.x - B.x) < 62 && Math.hypot(f.x - B.x, f.y - ry) < 62) { f.got = true; fruitGot++; sfx('coin'); puff(f.x, f.y, 7, ['#fff6a8', '#7CFFB2'], 170, 4); }
  for (const r of T.rings) if (!r.got && Math.abs(r.x - B.x) < 30 && Math.abs(r.y - ry) < r.r + 26) { r.got = true; award(40, 'RING!', '#25e8ff'); sfx('ring'); B.vx *= 1.06; puff(r.x, r.y, 16, '#8ff6ff', 300, 5); }
  let n = 0;
  for (const j of T.junk) if (!j.hit && Math.abs(j.x - B.x) < 56 && Math.abs(j.y - ry) < 62) {
    j.hit = true; n++; trick += 5; if (!headless) { debris.push({ k: j.k, x: j.x, y: j.y, vx: B.vx * (.7 + Math.random() * .9), vy: -200 - Math.random() * 620, a: 0, w: (Math.random() - .5) * 22, t: 0 }); puff(j.x, j.y, 4, ['#ffcf5a', '#ff7aa8', '#fff'], 280, 5, 50); }
    for (const q of T.junk) if (!q.hit && Math.abs(q.x - j.x) < 10 && q.y < j.y) { q.hit = true; trick += 5; if (!headless) debris.push({ k: q.k, x: q.x, y: q.y, vx: B.vx * (.4 + Math.random() * .7), vy: -100 - Math.random() * 500, a: 0, w: (Math.random() - .5) * 18, t: 0 }); }
  }
  if (n) { sfx('smash'); shake = Math.max(shake, 7); if (!countFx) { say('JUNK SMASH!', '#ff9fd0', 26); countFx = 1.2; } }
  if (countFx > 0) countFx = Math.max(0, countFx - dt);
  for (const c of T.cps) if (B.x > c && cpX < c) { cpX = c; say('CHECKPOINT', '#8fe3ff', 22); sfx('cp'); }
  for (const c of T.chases) {
    if (!chase && !c.done && !c.off && B.x > c.x0 && B.x < c.x1) { c.off = true; startChase(c); }
    if (chase && chase.c === c && B.x > c.x1) { c.done = true; puff(chase.x, chase.y - 80, 40, ['#ff8fc7', '#ffd23f', '#fff'], 520, 10, 200); chase = null; award(80, 'ESCAPED!', '#7CFFB2'); sfx('trick', 2); shake = 12; }
  }
  if (chase) {
    const d = B.x - chase.x, v = d > 620 ? Math.max(700, B.vx * 1.04) : d > 330 ? 640 : 520; chase.x += v * dt; chase.rot += v * dt / 95; chase.y = lerp(chase.y, lastSolid(chase.x), 1 - Math.exp(-dt * 12)); shake = Math.max(shake, clamp((460 - d) / 60, 0, 5));
    if (d < 100 && Math.abs(B.y - chase.y) < 210) crash(chase.c.king ? 'THE KING GOT YOU!' : 'DONUT GOT YOU!');
  }
  if (!doneT && B.x > T.finish) finish();
  if ((recT += dt) >= 1 / 15 && !doneT && rec.length < 5400) { recT = 0; rec.push(Math.round(time * 100), Math.round(B.x), Math.round(B.y), Math.round(B.a * 50)); }
}

function starsFor(t) { const p = idx < 0 ? 0 : PARS[idx]; return !p ? 3 : t <= p * .97 ? 3 : t <= p * 1.25 ? 2 : 1; }
let result = null, lastWhy = '';
function finish() {
  const t = Math.max(1, time - bonus), st = starsFor(t);
  const score = 600 + st * 200 + Math.min(1000, Math.round(trick * .4)) + Math.round(300 * fruitGot / Math.max(1, T.fruit.length));
  doneT = .01; slow = .9; chase = null; result = { t, st, score, raw: time, trick, fruit: fruitGot, flips, crashes };
  if (headless) return;
  sfx('win'); say('FINISH!', '#ffd23f', 54); for (let i = 0; i < 5; i++) puff(B.x + i * 70, B.y - 130, 18, ['#ffd23f', '#ff5fa2', '#25e8ff', '#7CFFB2', '#fff'], 420, 7, 180);
  const key = idx < 0 ? 'd' : idx, old = idx < 0 ? (SAVE.daily.seed === T.def.daily ? SAVE.daily : {}) : (SAVE.t[idx] || {}), before = starsTotal();
  result.pb = !old.time || t < old.time; result.old = old.time; result.best = Math.max(score, old.score || 0); result.first = !old.time;
  if (result.pb) store.set('sprite_rider_g' + key, { seed: T.def.daily, d: rec });
  const nw = { time: Math.min(t, old.time || 1e9), stars: Math.max(st, old.stars || 0), score: result.best };
  if (idx < 0) SAVE.daily = Object.assign({ seed: T.def.daily }, nw); else SAVE.t[idx] = nw;
  const after = starsTotal(); medalNew = BIKES.find(b => b.need > before && b.need <= after) || null; save();
  if (idx >= 0) {
    const tot = riderTotal(); if (tot > store.get('sprite_rider_best', 0)) store.set('sprite_rider_best', tot);
    store.set('sprite_rider_wins', store.get('sprite_rider_wins', 0) + 1);
    if (window.DoppArcadePost) DoppArcadePost('sprite_rider', tot, true);
  }
  if (window.ArcadeQuiz) ArcadeQuiz.roundDone();
}

// ---------------------------------------------------------------- drawing
const cv = $('#rider'), c = cv.getContext('2d'); let W = 900, H = 500, DPR = 1, S = 1, skyG = null, skyFor = null;
function resize() { const r = cv.parentElement.getBoundingClientRect(); W = Math.max(280, r.width); H = Math.max(200, r.height); DPR = Math.min(devicePixelRatio || 1, 1.5); cv.width = W * DPR; cv.height = H * DPR; S = Math.min(W / (W < H ? 700 : 980), H / 560); skyFor = null; }
addEventListener('resize', resize);
const atlas = new Image(); atlas.src = 'sprites/rider-atlas.webp';
function spr(k, x, y, s, a) { if (!atlas.naturalWidth) return; c.save(); c.translate(x, y); if (a) c.rotate(a); c.drawImage(atlas, (k % 5) * 192, Math.floor(k / 5) * 192, 192, 192, -s / 2, -s / 2, s, s); c.restore(); }
function ridge(kind, x) {
  if (kind === 'hill') return .5 + .3 * Math.sin(x * .0041) + .2 * Math.sin(x * .0093 + 1);
  if (kind === 'mesa') { const v = .5 + .5 * Math.sin(x * .0052) * Math.cos(x * .0017 + 2); return Math.round(v * 3) / 3 * .85 + .05 * Math.sin(x * .05); }
  if (kind === 'city') return .18 + .82 * hash(Math.floor(x / 64));
  const p = x / 170, i = Math.floor(p), u = p - i; return lerp(.2 + .8 * hash(i), .2 + .8 * hash(i + 1), u) * (.8 + .2 * Math.abs(Math.sin(x * .03)));
}
function drawBack(w) {
  if (skyFor !== w) { skyG = c.createLinearGradient(0, 0, 0, H); w.sky.forEach((k, i) => skyG.addColorStop(i / 2 * .9, k)); skyFor = w; }
  c.fillStyle = skyG; c.fillRect(0, 0, W, H);
  if (w.night) { c.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { c.globalAlpha = .25 + .75 * hash(i + 9); const q = 1 + 1.6 * hash(i + 5); c.fillRect((hash(i) * W * 1.2 - cam.x * .01 % W + W * 2) % W, hash(i + 70) * H * .62, q, q); } c.globalAlpha = 1; }
  if (w.sun) { const x = W * .76, y = H * (w.night ? .4 : .2), r = H * (w.night ? .2 : .085); c.fillStyle = w.sun; c.globalAlpha = .18; c.beginPath(); c.arc(x, y, r * 1.9, 0, TAU); c.fill(); c.globalAlpha = .25; c.beginPath(); c.arc(x, y, r * 1.4, 0, TAU); c.fill(); c.globalAlpha = 1; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); if (w.night) { c.fillStyle = '#5a1b80'; for (let i = 0; i < 5; i++) c.fillRect(x - r, y + r * (.1 + i * .18), r * 2, r * (.03 + i * .017)); } }
  if (w.moon) { const x = W * .77, y = H * .24, r = H * .13; c.fillStyle = '#2f86ff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.save(); c.clip(); c.fillStyle = '#4fd07a'; [[-.4, -.3, .42], [.35, .1, .36], [-.2, .6, .3]].forEach(q => { c.beginPath(); c.ellipse(x + q[0] * r, y + q[1] * r, q[2] * r * 1.3, q[2] * r, .5, 0, TAU); c.fill(); }); c.fillStyle = 'rgba(0,0,30,.45)'; c.beginPath(); c.arc(x + r * .5, y + r * .4, r * 1.15, 0, TAU); c.rect(x + r * 2, y - r * 2, -r * 4, r * 4); c.fill('evenodd'); c.restore(); }
  if (!w.night) { c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 6; i++) { const sp = .03 + .03 * hash(i), x = ((hash(i + 3) * 1700 - cam.x * sp) % 1700 + 1700) % 1700 - 200, y = H * (.08 + .26 * hash(i + 8)), q = 16 + 16 * hash(i + 2); c.beginPath(); c.arc(x, y, q, 0, TAU); c.arc(x + q * 1.2, y - q * .4, q * 1.2, 0, TAU); c.arc(x + q * 2.5, y, q, 0, TAU); c.fill(); } }
  [[w.far, .12, .72, .3], [w.near, .28, .86, .26]].forEach(([l, p, base, amp], li) => {
    const off = cam.x * p * S, vy = clamp((cam.y0 - cam.y) * p * .12, -40, 40); c.fillStyle = l[1]; c.beginPath(); c.moveTo(0, H); const stp = l[0] === 'city' ? 4 : 12;
    for (let x = 0; x <= W + stp; x += stp) c.lineTo(x, H * (base - amp * ridge(l[0], x + off + li * 900)) + vy); c.lineTo(W, H); c.fill();
    if (l[0] === 'city') { for (let b = Math.floor((off + li * 900) / 64); b * 64 - off - li * 900 < W; b++) { const bx = b * 64 - off - li * 900, top = H * (base - amp * (.18 + .82 * hash(b))) + vy; c.fillStyle = ['#ffd23f', '#25e8ff', '#ff5fa2'][Math.floor(hash(b + 4) * 3)]; c.globalAlpha = li ? .75 : .35; for (let r = 0; r < 7; r++) for (let q = 0; q < 4; q++) if (hash(b * 31 + r * 7 + q) > .62) c.fillRect(bx + 9 + q * 13, top + 12 + r * 18, 6, 8); } c.globalAlpha = 1; }
  });
}
function deco(kind, x, y, s, h) {
  c.save(); c.translate(x, y); c.scale(s, s);
  if (kind === 'tree') { c.fillStyle = '#7a4a26'; c.fillRect(-7, -60, 14, 64); c.fillStyle = h > .5 ? '#2f9a57' : '#43b04e'; [[0, -110, 44], [-30, -78, 32], [30, -78, 32]].forEach(q => { c.beginPath(); c.arc(q[0], q[1], q[2], 0, TAU); c.fill(); }); c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(-12, -124, 20, 0, TAU); c.fill(); }
  else if (kind === 'candy') { c.fillStyle = '#fff'; c.fillRect(-5, -100, 10, 104); c.fillStyle = h > .5 ? '#ff5fa2' : '#36c6d8'; c.beginPath(); c.arc(0, -124, 38, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); for (let a = 0; a < 13; a += .4) { const r = a * 2.5; c.lineTo(Math.cos(a) * r, -124 + Math.sin(a) * r); } c.stroke(); }
  else if (kind === 'lamp') { c.fillStyle = '#3a2480'; c.fillRect(-4, -150, 8, 154); const k = h > .5 ? '#25e8ff' : '#ff5fa2'; c.fillStyle = k; c.globalAlpha = .18; c.beginPath(); c.arc(0, -156, 46, 0, TAU); c.fill(); c.globalAlpha = 1; c.beginPath(); c.arc(0, -156, 13, 0, TAU); c.fill(); }
  else { c.fillStyle = h > .5 ? '#9d7bff' : '#5fd9ff'; [[-18, 50, -.35], [0, 86, 0], [18, 56, .35]].forEach(q => { c.save(); c.translate(q[0], 4); c.rotate(q[2]); c.beginPath(); c.moveTo(-12, 0); c.lineTo(-9, -q[1]); c.lineTo(0, -q[1] - 16); c.lineTo(9, -q[1]); c.lineTo(12, 0); c.fill(); c.restore(); }); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-5, -80, 4, 76); }
  c.restore();
}
function drawWheel(x, y, rot) { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = '#17131f'; c.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = i % 2 ? R + 1.5 : R - 1.5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.strokeStyle = '#d9d6e8'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R - 6, 0, TAU); c.stroke(); c.lineWidth = 1.2; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-9 * Math.cos(i * .785), -9 * Math.sin(i * .785)); c.lineTo(9 * Math.cos(i * .785), 9 * Math.sin(i * .785)); c.stroke(); } c.restore(); }
function drawRider(x, y, a, bk, o) {
  o = o || {}; c.save(); c.translate(x, y); c.rotate(a);
  const p = o.pen || [0, 0], rot = x / R, L = (w, k, ...q) => { c.lineWidth = w; c.strokeStyle = k; c.beginPath(); q.forEach((v, i) => i % 2 ? 0 : i ? c.lineTo(v, q[i + 1]) : c.moveTo(v, q[i + 1])); c.stroke(); };
  c.lineCap = c.lineJoin = 'round';
  L(7, '#2a2438', -30, WY - p[0], -6, 2); L(6, '#c9c5dc', 30, WY - p[1], 18, -22); L(3, '#8e89a8', 34, WY - p[1], 22, -22);
  drawWheel(-WX, WY - p[0], rot); drawWheel(WX, WY - p[1], rot);
  c.fillStyle = '#3b3450'; c.beginPath(); c.roundRect(-13, -6, 24, 18, 5); c.fill(); c.fillStyle = '#8d86a8'; for (let i = 0; i < 3; i++) c.fillRect(-9, -3 + i * 5, 16, 2);
  L(6, '#b9b4cc', -4, 8, -26, 3, -42, -4);
  c.fillStyle = bk.d; c.beginPath(); c.moveTo(-46, -22); c.lineTo(-8, -12); c.lineTo(14, -2); c.lineTo(22, -18); c.lineTo(-10, -18); c.closePath(); c.fill();
  c.fillStyle = bk.c; c.beginPath(); c.moveTo(-48, -25); c.quadraticCurveTo(-24, -15, -6, -17); c.lineTo(2, -25); c.lineTo(20, -25); c.lineTo(25, -14); c.lineTo(8, -5); c.lineTo(-12, -11); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(17, -7); c.quadraticCurveTo(34, -13, 49, 1); c.lineTo(45, 4); c.quadraticCurveTo(32, -6, 17, -2); c.fill();
  c.fillStyle = '#1c1728'; c.beginPath(); c.roundRect(-34, -25, 34, 7, 3); c.fill(); L(5, '#2a2438', 18, -23, 13, -38, 8, -40);
  c.fillStyle = '#fff'; c.font = '900 10px Nunito,sans-serif'; c.textAlign = 'center'; c.fillText('1', 9, -12);
  if (!o.empty) {
    const bob = (p[0] + p[1]) * .35 + (o.lean || 0);
    spr(0, -8, -50 + bob, 66, o.tilt || 0);
    c.save(); c.translate(-8, -50 + bob); c.rotate(o.tilt || 0);                              // always wear a helmet
    c.fillStyle = bk.c; c.beginPath(); c.moveTo(-24, -4); c.bezierCurveTo(-26, -27, 18, -28, 21, -6); c.lineTo(27, -4); c.lineTo(26, 0); c.lineTo(6, -3); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(20,10,40,.55)'; c.lineWidth = 1.6; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-16, -14); c.quadraticCurveTo(-6, -22, 6, -20); c.stroke(); c.restore();
  }
  c.restore();
}
const trail = [];
function draw() {
  if (!T) return; const w = T.world; c.setTransform(DPR, 0, 0, DPR, 0, 0); if (cam.y0 === undefined) cam.y0 = cam.y; drawBack(w);
  const z = S * cam.z, ox = W * cam.lead, oy = H * (W < H ? .58 : .68), sh = CALM ? 0 : shake;
  c.save(); c.translate(ox + (Math.random() - .5) * sh, oy + (Math.random() - .5) * sh); c.scale(z, z); c.translate(-cam.x, -cam.y);
  const x0 = cam.x - ox / z - 40, x1 = cam.x + (W - ox) / z + 60, yb = cam.y + (H - oy) / z + 40, vis = (a, b) => b > x0 && a < x1;
  for (let i = Math.floor(x0 / 310); i * 310 < x1 + 200; i++) { const x = i * 310 + hash(i) * 190, k = Math.floor(x / CELL); if (x > 0 && hash(i + 40) > .25 && T.H[k] !== PIT && T.H[k] !== undefined && T.H[k + 3] !== PIT && Math.abs(T.H[k] - T.H[k + 2]) < 30 && !T.bridges.some(b => x > b.x0 - 30 && x < b.x1 + 30)) deco(w.deco, x, T.H[k] + 4, .75 + .6 * hash(i + 7), hash(i + 2)); }
  // pits
  for (const p of T.pits) if (vis(p.x0, p.x1)) { const ly = p.y + 190; c.fillStyle = w.liquid[1]; c.fillRect(p.x0 - 4, ly + 16, p.x1 - p.x0 + 8, Math.max(0, yb - ly)); c.fillStyle = w.liquid[0]; c.beginPath(); c.moveTo(p.x0 - 4, ly + 60); for (let x = p.x0 - 4; x <= p.x1 + 4; x += 12) c.lineTo(x, ly + Math.sin(x * .04 + hintT * 4) * 6); c.lineTo(p.x1 + 4, ly + 60); c.fill(); }
  // ground, one run between pits at a time
  const i0 = Math.max(0, Math.floor(x0 / CELL)), i1 = Math.min(T.H.length - 1, Math.ceil(x1 / CELL)), skip = i => { const x = i * CELL; return T.H[i] === PIT || T.bridges.some(b => x > b.x0 && x < b.x1); };
  const gr = c.createLinearGradient(0, cam.y - 100, 0, cam.y + 420); gr.addColorStop(0, w.dirt[0]); gr.addColorStop(1, w.dirt[1]);
  let s = i0;
  while (s <= i1) {
    if (skip(s)) { s++; continue; } let e = s; while (e < i1 && !skip(e + 1)) e++;
    c.beginPath(); for (let i = s; i <= e; i++) c.lineTo(i * CELL, T.H[i]); c.lineTo(e * CELL, yb); c.lineTo(s * CELL, yb); c.closePath(); c.fillStyle = gr; c.fill();
    c.lineJoin = 'round'; c.lineCap = 'butt'; c.strokeStyle = w.top; c.lineWidth = 14; c.beginPath(); for (let i = s; i <= e; i++) c.lineTo(i * CELL, T.H[i] + 7); c.stroke(); c.strokeStyle = w.rim; c.lineWidth = 3; c.beginPath(); for (let i = s; i <= e; i++) c.lineTo(i * CELL, T.H[i] + 1); c.stroke(); s = e + 1;
  }
  c.fillStyle = 'rgba(0,0,0,.13)'; for (let i = Math.floor(x0 / 90); i * 90 < x1; i++) { const x = i * 90 + hash(i + 11) * 60, k = Math.floor(x / CELL); if (k > 1 && T.H[k] !== undefined && !skip(k) && !skip(k + 4) && !skip(k - 4)) { c.beginPath(); c.ellipse(x, T.H[k] + 50 + hash(i) * 150, 8 + 14 * hash(i + 1), 6 + 7 * hash(i + 2), 0, 0, TAU); c.fill(); } }
  for (const b of T.bridges) if (vis(b.x0, b.x1)) for (let k = 0; k * 40 < b.x1 - b.x0; k++) { const t = b.t[k], dt = t === undefined ? 0 : time - t, fall = dt > .55 ? 700 * Math.pow(dt - .55, 2) : 0; if (fall > 600) continue; c.save(); c.translate(b.x0 + k * 40 + 20, b.y + 9 + fall + (dt > 0 && dt < .55 ? Math.random() * 4 : 0)); c.rotate(fall * .004); c.fillStyle = '#8a5224'; c.beginPath(); c.roundRect(-19, -8, 38, 20, 6); c.fill(); c.fillStyle = '#d99a52'; c.beginPath(); c.roundRect(-19, -9, 38, 13, 6); c.fill(); c.fillStyle = '#5b2f12'; c.fillRect(-9, -5, 5, 4); c.fillRect(6, -2, 5, 4); c.restore(); }
  for (const b of T.boosts) if (vis(b.x0, b.x1)) { const y = lastSolid(b.x0); c.fillStyle = '#231540'; c.beginPath(); c.roundRect(b.x0 - 6, y - 3, b.x1 - b.x0 + 12, 12, 5); c.fill(); for (let k = 0; k < 5; k++) { c.globalAlpha = .35 + .65 * ((hintT * 4 - k * .2) % 1 + 1) % 1; c.fillStyle = '#ffd23f'; const x = b.x0 + 8 + k * 29; c.beginPath(); c.moveTo(x, y - 14); c.lineTo(x + 14, y - 5); c.lineTo(x, y + 4); c.lineTo(x + 7, y + 4); c.lineTo(x + 22, y - 5); c.lineTo(x + 7, y - 14); c.fill(); } c.globalAlpha = 1; }
  for (const p of T.pads) if (vis(p.x0, p.x1)) { const k = p.s && time - p.s < .5 && time >= p.s ? Math.sin((time - p.s) * 25) * .4 * (1 - (time - p.s) * 2) : 0, m = (p.x0 + p.x1) / 2; c.save(); c.translate(m, p.y + 4); c.scale(1 - k * .3, 1 + k); c.fillStyle = '#ffeccb'; c.fillRect(-26, -22, 52, 24); c.fillStyle = '#ff3f7f'; c.beginPath(); c.ellipse(0, -18, 72, 28, 0, Math.PI, TAU); c.fill(); c.fillStyle = '#fff'; [[-38, -27, 8], [0, -36, 9], [38, -27, 8]].forEach(q => { c.beginPath(); c.ellipse(q[0], q[1], q[2], q[2] * .6, 0, 0, TAU); c.fill(); }); c.restore(); }
  const loopArt = (L, front) => { c.lineWidth = 16; c.strokeStyle = front ? '#ff9f1c' : '#b3591a'; c.beginPath(); front ? c.ellipse(L.x + 18, L.y - L.r, L.r + 6, L.r + 6, 0, -Math.PI / 2, Math.PI / 2) : c.ellipse(L.x + 50, L.y - L.r, L.r + 6, L.r + 6, 0, Math.PI / 2, Math.PI * 1.5); c.stroke(); c.lineWidth = 4; c.strokeStyle = front ? '#ffe08a' : '#ffb14a'; c.stroke(); if (!front) { c.lineWidth = 16; c.strokeStyle = '#d9781c'; c.beginPath(); c.moveTo(L.x + 16, L.y - L.r * 2 - 6); c.lineTo(L.x + 52, L.y - L.r * 2 - 6); c.stroke(); } };
  for (const L of T.loops) if (vis(L.x - L.r - 30, L.x + L.r + 90)) { loopArt(L, true); if (B.loop !== L || B.lo < Math.PI) loopArt(L, false); }
  const flag = (x, col, big) => { const y = lastSolid(x); c.fillStyle = '#4a3350'; c.fillRect(x - 3, y - 120, 6, 120); c.fillStyle = col; c.beginPath(); c.moveTo(x + 3, y - 120); for (let k = 0; k <= 6; k++) c.lineTo(x + 3 + k * 10, y - 120 + Math.sin(hintT * 7 - k) * k * .8); for (let k = 6; k >= 0; k--) c.lineTo(x + 3 + k * 10, y - 82 + Math.sin(hintT * 7 - k) * k * .8); c.fill(); };
  for (const q of T.cps) if (vis(q, q + 80)) flag(q, cpX >= q ? '#2ee6a6' : '#f2eefc');
  if (vis(T.finish, T.finish + 190)) { const x = T.finish, y = lastSolid(x); c.fillStyle = '#4a3350'; c.fillRect(x, y - 260, 12, 260); c.fillRect(x + 170, y - 260, 12, 260); for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? '#17131f' : '#fff'; c.fillRect(x - 5 + i * 16, y - 275 + j * 16, 16, 16); } }
  for (const f of T.fruit) if (!f.got && vis(f.x - 30, f.x + 30)) spr(f.k, f.x, f.y + Math.sin(hintT * 4 + f.x * .02) * 4, 50);
  for (const r of T.rings) if (vis(r.x - 60, r.x + 60)) { c.lineWidth = 9; c.strokeStyle = r.got ? 'rgba(255,255,255,.25)' : '#25e8ff'; c.beginPath(); c.ellipse(r.x, r.y, 22, r.r, 0, 0, TAU); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#fff'; if (!r.got) c.stroke(); }
  for (const j of T.junk) if (!j.hit && vis(j.x - 30, j.x + 30)) spr(j.k, j.x, j.y, 58);
  for (const q of T.stomps) if (vis(q.x - 120, q.x + 120)) { const u = stompY(q), y = q.y - u * 200; c.fillStyle = 'rgba(255,40,80,' + (.15 + .35 * (1 - u)) + ')'; c.beginPath(); c.ellipse(q.x, q.y + 2, 80, 9, 0, 0, TAU); c.fill(); c.fillStyle = '#5c5674'; c.fillRect(q.x - 8, y - 1000, 16, 850); spr(4, q.x, y - 84 + (u === 1 && ((time + q.ph) % 2.6) > .95 ? Math.random() * 6 - 3 : 0), 176); }
  if (ghost && !doneT) { const d = ghost.d, t = time * 100; let i = Math.min(d.length - 8, Math.floor(t / 6.67) * 4); if (i >= 0) { while (i > 0 && d[i] > t) i -= 4; while (i < d.length - 8 && d[i + 4] < t) i += 4; const u = clamp((t - d[i]) / Math.max(1, d[i + 4] - d[i]), 0, 1); if (Math.abs(d[i + 5] - d[i + 1]) < 400) { c.globalAlpha = .32; drawRider(lerp(d[i + 1], d[i + 5], u), lerp(d[i + 2], d[i + 6], u), (d[i + 3] + (d[i + 7] - d[i + 3]) * u) / 50, { c: '#fff', d: '#cfd8ff' }); c.globalAlpha = 1; } } }
  // speed trail
  if (trail.length > 1) { c.lineCap = 'round'; for (let i = 1; i < trail.length; i++) { const k = i / trail.length; c.globalAlpha = k * .6 * trail[i].p; c.strokeStyle = bike.flame ? (i % 2 ? '#ff5a1f' : '#ffd23f') : bike.c; c.lineWidth = k * (bike.flame ? 24 : 15); c.beginPath(); c.moveTo(trail[i - 1].x, trail[i - 1].y); c.lineTo(trail[i].x, trail[i].y); c.stroke(); } c.globalAlpha = 1; }
  if (crashT <= 0) {
    if (!B.loop) { const gy = lastSolid(B.x), d = gy - B.y; if (T.H[Math.floor(B.x / CELL)] !== PIT && d > 0) { c.fillStyle = 'rgba(0,0,0,' + clamp(.3 - d / 1800, .05, .3) + ')'; c.beginPath(); c.ellipse(B.x, gy + 2, 40, 6, 0, 0, TAU); c.fill(); } }
    drawRider(B.x, B.y, B.a, bike, { pen: B.pen, tilt: clamp(B.w * -.025, -.22, .22), lean: B.on ? 0 : -3 });
  }
  if (chase) { const k = chase.c.king; spr(5, chase.x, chase.y - 92, 210, chase.rot); if (k) spr(3, chase.x, chase.y - 252 + Math.sin(hintT * 14) * 5, 190); }
  for (const d of debris) d.hero ? spr(2, d.x, d.y, 70, d.a) : d.bike ? drawRider(d.x, d.y, d.a, bike, { empty: 1 }) : spr(d.k, d.x, d.y, 56, d.a);
  for (const L of T.loops) if (B.loop === L && B.lo >= Math.PI) { c.globalAlpha = 1; loopArt(L, false); drawRider(B.x, B.y, B.a, bike, { pen: [0, 0] }); }
  for (const p of parts) { c.globalAlpha = 1 - p.t / p.l; c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); } c.globalAlpha = 1;
  c.restore();
  // speed lines
  const sp = Math.hypot(B.vx, B.vy); if (sp > 920 && crashT <= 0 && !CALM && state === 'play') { c.strokeStyle = 'rgba(255,255,255,' + clamp((sp - 920) / 600, 0, .45) + ')'; c.lineWidth = 2; for (let i = 0; i < 14; i++) { const x = Math.random() * W, y = Math.random() * H, l = 60 + Math.random() * 140; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y); c.stroke(); } }
  if (state === 'play' || state === 'paused') hud();
}
function txt(t, x, y, size, fill, al) { c.font = '900 ' + size + 'px Nunito,system-ui,sans-serif'; c.textAlign = al || 'center'; c.lineJoin = 'round'; c.lineWidth = size * .24; c.strokeStyle = 'rgba(18,8,40,.9)'; c.strokeText(t, x, y); c.fillStyle = fill; c.fillText(t, x, y); }
const SIGNS = {
  GAS: () => TOUCH ? 'Hold the RIGHT side to ride!' : 'Hold  →  to ride!', SMASH: () => 'Junk food ahead. Smash it!', FLIP: () => TOUCH ? 'In the air: HOLD right to backflip, LET GO to land' : 'In the air: HOLD  →  to backflip, LET GO to land',
  RUN: () => 'Don\'t look back!', BOUNCE: () => 'Boing! Big air means big flips', BRIDGE: () => 'Cookie bridges crumble. Keep moving!', STOMP: () => TOUCH ? 'Hold LEFT to brake. Wait for the can to lift!' : 'Hold  ←  to brake. Wait for the can to lift!', MOON: () => 'Low gravity: try a double or triple flip!'
};
function hud() {
  const m = Math.min(1, W / 700), wd = Math.min(340, W * .42), p = clamp(B.x / T.finish, 0, 1); c.save(); if (W < 600) c.translate(0, 54);
  txt(Math.max(0, time - bonus).toFixed(1), W / 2, 38 * m + 8, 36 * m, '#fff');
  c.fillStyle = 'rgba(18,8,40,.6)'; c.beginPath(); c.roundRect(W / 2 - wd / 2, 54 * m + 4, wd, 10, 5); c.fill(); c.fillStyle = '#2ee6a6'; c.beginPath(); c.roundRect(W / 2 - wd / 2, 54 * m + 4, Math.max(10, wd * p), 10, 5); c.fill();
  c.fillStyle = '#fff'; T.cps.forEach(q => c.fillRect(W / 2 - wd / 2 + wd * q / T.finish - 1, 54 * m + 4, 2, 10)); spr(0, W / 2 - wd / 2 + wd * p, 54 * m + 8, 28);
  txt('🍎 ' + fruitGot + '/' + T.fruit.length, 14, 78, 17, '#fff', 'left'); txt('🌀 ' + flips, 14, 102, 17, '#7CFFB2', 'left');
  if (combo > 1) txt('FLOW x' + Math.min(5, combo), 14, 130, 22, '#ff9f1c', 'left');
  c.restore();
  pops.forEach((q, i) => { c.globalAlpha = clamp((1.5 - q.t) * 3, 0, 1); const k = q.t < .12 ? .5 + q.t / .12 * .6 : 1; c.save(); c.translate(W / 2, Math.max(H * .27, 116) + i * 36 * m); c.scale(k, k); const z = Math.min(q.size * m, W / (q.text.length * .64)); txt(q.text, 0, 0, z, q.color); c.restore(); }); c.globalAlpha = 1;
  const sg = T.signs.filter(q => B.x > q.x - 250 && B.x < q.x + 1150).pop(); if (sg) { const t = SIGNS[sg.text](); txt(t, W / 2, H * .9 - (TOUCH ? 70 : 0), Math.min(24, W / (t.length * .58)), '#fff6c9'); }
}

// ---------------------------------------------------------------- sound: engine, music, effects (all synthesized)
let ac, master, eng, muted = store.get('arcade_muted', false), nextNote = 0, beat = 0;
function audio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ac.destination);
    const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(master); o.start(); o2.start(); eng = { o, o2, f, g }; } catch (e) { ac = null; }
}
function tone(f, d, type, v, to, at) { if (!ac || muted) return; const t = at || ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d); }
let nbuf; function noise(d, v, fq, at) { if (!ac || muted) return; if (!nbuf) { nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const q = nbuf.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; } const t = at || ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nbuf; f.type = 'bandpass'; f.frequency.value = fq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + d); }
let coinN = 0, coinT = 0;
function sfx(n, k) {
  if (headless || !ac || muted) return; const now = ac.currentTime;
  if (n === 'coin') { coinN = now - coinT < .7 ? Math.min(12, coinN + 1) : 0; coinT = now; tone(660 * Math.pow(2, coinN / 12), .12, 'triangle', .08); }
  else if (n === 'trick') [0, 4, 7, 12, 16].slice(0, 3 + (k || 1)).forEach((s, i) => tone(523 * Math.pow(2, s / 12), .2, 'triangle', .08, 0, now + i * .06));
  else if (n === 'crash') { noise(.5, .3, 500); tone(200, .45, 'sawtooth', .09, 40); } else if (n === 'smash') { noise(.25, .28, 1300); tone(140, .16, 'square', .06, 60); }
  else if (n === 'land') noise(.12, .1, 300); else if (n === 'bounce') tone(180, .35, 'sine', .16, 760); else if (n === 'boost') { noise(.4, .1, 2200); tone(220, .4, 'sawtooth', .05, 900); }
  else if (n === 'ring') { tone(988, .1, 'triangle', .08); tone(1480, .25, 'triangle', .07, 0, now + .07); } else if (n === 'perfect') tone(1175, .18, 'sine', .06); else if (n === 'cp') { tone(587, .1, 'triangle', .07); tone(880, .18, 'triangle', .07, 0, now + .09); }
  else if (n === 'plank') noise(.06, .05, 800); else if (n === 'alarm') [0, .18, .36].forEach(q => tone(392, .14, 'square', .06, 311, now + q)); else if (n === 'win') [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .3, 'triangle', .09, 0, now + i * .1));
}
function sound() {
  if (!ac || !eng) return; const on = state === 'play' && crashT <= 0, sp = on ? Math.hypot(B.vx, B.vy) : 0, rev = keys.gas && on ? 1 : .55, f = 48 + sp * .085 + (B && !B.on && keys.gas ? 34 : 0), t = ac.currentTime;
  eng.o.frequency.setTargetAtTime(f, t, .06); eng.o2.frequency.setTargetAtTime(f * .502, t, .06); eng.f.frequency.setTargetAtTime(260 + sp * .7 * rev, t, .08); eng.g.gain.setTargetAtTime(on ? .03 * rev : 0, t, .08);
  if (state !== 'play' || muted) { nextNote = t + .05; return; }
  if (nextNote < t - .3) nextNote = t;
  while (nextNote < t + .12) { const w = T.world, i = beat % 16, bar = Math.floor(beat / 16) % 4, root = [0, 5, 3, 7][bar] + (w.night ? -2 : 0), hz = s => 110 * Math.pow(2, s / 12); if (i % 4 === 0) tone(120, .12, 'sine', .13, 42, nextNote); if (i % 8 === 4) noise(.1, .07, 1800, nextNote); if (i % 2) noise(.03, .025, 7000, nextNote); if (i % 4 !== 1) tone(hz(root + (i % 8 === 6 ? 12 : 0)) / 2 * (w.moon ? 1 : 1), .14, 'triangle', .085, 0, nextNote); if (hash(beat % 64 + w.g * 10 + w.scale[1]) > .42) tone(hz(root + 24 + w.scale[Math.floor(hash(beat % 32 + 3) * 5)] % 12), .13, 'square', .014, 0, nextNote); beat++; nextNote += chase ? .105 : .122; }
}

// ---------------------------------------------------------------- loop
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(.05, (now - last) / 1000); last = now; sound();
  if (state === 'paused' || !T) return;
  if (state === 'play') {
    if (slow > 0) { slow -= dt; dt *= .35; }
    if (doneT) { doneT += dt; if (doneT > 1.15) { showFinish(); return; } }
    acc += dt; while (acc >= 1 / 240) { step(1 / 240); acc -= 1 / 240; } tick(dt);
  } else if (state === 'home') { hintT += dt; B.x += 0; cam.x += dt * 60; cam.y = lerp(cam.y, lastSolid(cam.x) - 60, .02); if (cam.x > T.finish) cam.x = 300; }
  shake *= Math.exp(-dt * 9); if (shake < .3) shake = 0;
  pops.forEach(p => { p.t += dt; }); pops = pops.filter(p => p.t < 1.5);
  for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 700 * dt; } parts = parts.filter(p => p.t < p.l);
  for (const d of debris) { d.t += dt; d.vy += G * T.world.g * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.w * dt; const g = T.H[Math.floor(d.x / CELL)]; if (g !== undefined && g !== PIT && d.y > g - 22 && d.y < g + 60) { d.y = g - 22; d.vy *= -.5; d.vx *= .8; d.w *= .7; } } debris = debris.filter(d => d.t < 2.4);
  if (state === 'play') {
    const sp = Math.hypot(B.vx, B.vy), alt = clamp(lastSolid(B.x) - B.y - 60, 0, 600), k = 1 - Math.exp(-dt * 3), p = clamp((sp - 620) / 420, 0, 1);
    if (crashT <= 0) { const far = Math.abs(B.x - cam.x) > 900; const q = far ? 1 : 1 - Math.exp(-dt * 14); cam.x = lerp(cam.x, B.x, q); cam.y = lerp(cam.y, B.y + alt * .3, far ? 1 : 1 - Math.exp(-dt * 7)); trail.push({ x: B.x - Math.cos(B.a) * 38, y: B.y - Math.sin(B.a) * 38, p: Math.max(p, B.boostT > 0 ? 1 : 0) }); if (trail.length > 20) trail.shift(); } else trail.length = 0;
    cam.z = lerp(cam.z, 1 - .16 * p - .22 * Math.min(1, alt / 420), k); cam.lead = lerp(cam.lead, chase ? (W < H ? .56 : .5) : .29, k);
    if (B.on && keys.gas && sp > 80 && Math.random() < .5) puff(B.x - 34, B.y + 26, 1, T.world.dirt[0], 90, 5, 60);
  }
  draw();
}

// ---------------------------------------------------------------- input
let TOUCH = matchMedia('(hover:none)').matches || 'ontouchstart' in window && innerWidth < 900;
const KEY = { ArrowRight: 'gas', KeyD: 'gas', ArrowUp: 'gas', KeyW: 'gas', Space: 'gas', ArrowLeft: 'brake', KeyA: 'brake', ArrowDown: 'brake', KeyS: 'brake' }, held = new Set(), ptr = new Map();
function sync() { keys.gas = keys.brake = false; held.forEach(k => { keys[KEY[k]] = true; }); ptr.forEach(k => { keys[k] = true; }); $('#tg').classList.toggle('on', keys.gas); $('#tb').classList.toggle('on', keys.brake); }
const letGo = () => { held.clear(); ptr.clear(); sync(); };
addEventListener('keydown', e => {
  if (state === 'play' || state === 'paused') { if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); state === 'play' ? pause() : resume(); return; } if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && !doneT) { resume(); restart(); sync(); return; } }
  if (e.code === 'Enter' && state !== 'play' && !$('#quiz').offsetParent && !(e.target.closest && e.target.closest('button,a'))) { const b = document.querySelector('.sr-ov:not(.hidden) .go'); if (b) { e.preventDefault(); b.click(); } return; }
  if (!KEY[e.code] || state !== 'play') return; e.preventDefault(); audio(); held.add(e.code); sync();
});
addEventListener('keyup', e => { if (held.delete(e.code)) sync(); });
addEventListener('blur', letGo);
const pad = $('#pad');
pad.addEventListener('pointerdown', e => { if (state !== 'play') return; e.preventDefault(); audio(); if (e.pointerType === 'touch' && !TOUCH) { TOUCH = true; document.body.classList.add('touch'); } const r = pad.getBoundingClientRect(); ptr.set(e.pointerId, e.clientX - r.left > r.width * .42 ? 'gas' : 'brake'); sync(); });
['pointerup', 'pointercancel'].forEach(n => addEventListener(n, e => { if (ptr.delete(e.pointerId)) sync(); }));
pad.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(); });

// ---------------------------------------------------------------- screens
const FACTS = ['A good helmet is the best head protection a rider can wear. Your sprite never rides without one.', 'Balance training builds your core and helps prevent falls in every sport.', 'Water beats soda on ride day. Dehydration slows your reaction time.', 'Crashing and trying again is how brains build skill. Every retry strengthens the pathway.', 'Hills work your heart, legs and core all at once. That is real cardio.', 'Fruit gives you quick energy plus fiber, so it lasts longer than candy.', 'Tired riders crash more. Most teens need 8 to 10 hours of sleep.', 'Slow, deep breaths before a hard jump can calm your nerves. It works before tests too.'];
const show = id => { ['home', 'over', 'pause', 'quiz'].forEach(k => $('#' + k).classList.toggle('hidden', k !== id)); document.body.classList.toggle('riding', !id); document.body.classList.toggle('home', id === 'home'); requestAnimationFrame(resize); };
const starHTML = n => '<span class="st">' + [1, 2, 3].map(i => '<i class="' + (i <= n ? 'on' : '') + '">★</i>').join('') + '</span>';
function pause() { state = 'paused'; letGo(); $('#pname').textContent = T.def.name; $('#pause').classList.remove('hidden'); }
function resume() { $('#pause').classList.add('hidden'); if (state === 'paused') state = 'play'; last = performance.now(); }
function go(i, daily) { audio(); store.set('sprite_rider_plays', store.get('sprite_rider_plays', 0) + 1); load(i, daily); letGo(); trail.length = 0; show(null); state = 'play'; last = performance.now(); if (document.activeElement) document.activeElement.blur(); say(T.def.name.toUpperCase(), '#fff', 38); }
// every few finished tracks, one quick class question first (arcade_quiz.js)
function next(i, daily) { if (window.ArcadeQuiz && ArcadeQuiz.due()) { state = 'quiz'; show('quiz'); ArcadeQuiz.show($('#quiz'), window.ArcadeNet, () => go(i, daily)); } else go(i, daily); }
function home() {
  state = 'home'; letGo(); const st = starsTotal(); let cont = TRACKS.findIndex((_, i) => !(SAVE.t[i] || {}).time); const all = cont < 0; if (all) cont = Math.max(0, TRACKS.findIndex((_, i) => (SAVE.t[i] || {}).stars < 3));
  load(cont); hintT = 0; cam.x = 900; const dd = SAVE.daily.seed === dailySeed() ? SAVE.daily : null;
  $('#home').innerHTML = '<div class="sr-card wide"><div class="hd"><div><h1>Sprite Rider</h1><p>Flip. Smash. Outrun the donut.</p></div><div class="tot"><b>★ ' + st + '<small>/36</small></b><span>Score ' + riderTotal().toLocaleString() + '</span></div></div>' +
    '<button class="go" data-t="' + cont + '">▶ ' + (st ? 'Ride: ' : 'Play: ') + TRACKS[cont].name + '</button>' +
    '<button class="daily" data-d="1"><b>📅 Daily Track</b><span>' + (dd ? 'Your best today: ' + dd.time.toFixed(1) + 's. Race your friends!' : 'New every day, same for everyone. Race your friends!') + '</span></button>' +
    WORLDS.map((w, wi) => '<h2>' + w.name + '</h2><div class="grid">' + TRACKS.map((t, i) => t.w !== wi ? '' : '<button class="tk" style="background:linear-gradient(160deg,' + w.sky[0] + ',' + w.near[2] + ')" data-t="' + i + '"' + (unlocked(i) ? '' : ' disabled') + '><b>' + (unlocked(i) ? i + 1 + '. ' : '🔒 ') + t.name + '</b>' + starHTML((SAVE.t[i] || {}).stars || 0) + '<em>' + ((SAVE.t[i] || {}).time ? SAVE.t[i].time.toFixed(1) + 's' : '&nbsp;') + '</em></button>').join('') + '</div>').join('') +
    '<h2>Garage</h2><div class="grid bikes">' + BIKES.map((b, i) => '<button class="bk' + (i === SAVE.bike ? ' sel' : '') + '" data-b="' + i + '"' + (st >= b.need ? '' : ' disabled') + '><canvas width="180" height="130" data-k="' + i + '"></canvas><b>' + b.name + '</b><em>' + (st >= b.need ? b.note : '🔒 ' + b.need + ' stars') + '</em></button>').join('') + '</div>' +
    '<p class="how"><b>→ or Space</b> gas, and backflip in the air. <b>←</b> brake, and frontflip in the air. <b>Let go</b> to level out and land. <b>R</b> restart, <b>P</b> pause. On a phone, hold the right or left side of the screen. Each flip takes half a second off your time.</p><div data-pwa-install></div></div>';
  show('home'); paintBikes();
}
function paintBikes() { const keep = c_(); document.querySelectorAll('canvas[data-k]').forEach(q => keep(q)); }
function c_() { return q => { if (!atlas.naturalWidth) { atlas.addEventListener('load', paintBikes, { once: true }); return; } const k = q.getContext('2d'); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 180, 130); c.translate(90, 94); c.scale(1.35, 1.35); drawRider(0, 0, 0, BIKES[+q.dataset.k]); c.restore(); k.clearRect(0, 0, 180, 130); k.drawImage(cv, 0, 0, 180, 130, 0, 0, 180, 130); }; }
function showFinish() {
  const r = result, d = idx < 0, nx = !d && idx < 11, p = d ? 0 : PARS[idx]; state = 'over'; letGo();
  $('#over').innerHTML = '<div class="sr-card"><h1>' + T.def.name + '</h1>' + (d ? '' : '<div class="big">' + starHTML(r.st) + '</div>') + '<div class="time">' + r.t.toFixed(1) + 's</div><p class="pb">' + (r.pb ? (r.old ? '🔥 New best! ' + (r.old - r.t).toFixed(1) + 's faster' : '🏁 Track finished!') : 'Best: ' + Math.min(r.old, r.t).toFixed(1) + 's') + (!d && r.st < 3 ? '<br>' + '★'.repeat(r.st + 1) + ' at ' + (p * (r.st === 2 ? .97 : 1.25)).toFixed(1) + 's' : '') + '</p>' +
    '<div class="stats"><span>🌀 ' + r.flips + ' flips</span><span>🍎 ' + r.fruit + '/' + T.fruit.length + '</span><span>💥 ' + r.crashes + ' crashes</span></div>' +
    (d ? '' : '<p>Track score <b>' + r.score.toLocaleString() + '</b> · Rider total <b>' + riderTotal().toLocaleString() + '</b></p>') + (medalNew ? '<div class="new">🏍️ New bike unlocked: <b>' + medalNew.name + '</b>!</div>' : '') + (!d && idx === 11 && r.first ? '<div class="new">👑 You beat every track. You are the Legend of Wellness!</div>' : '') +
    '<button class="go" data-n="1">' + (nx ? 'Next track ▶' : '↻ Ride again') + '</button><div class="row"><button data-a="1">↻ Retry</button><button data-h="1">☰ Tracks</button></div><p class="fact">💡 ' + FACTS[Math.floor(Math.random() * FACTS.length)] + '</p></div>';
  show('over');
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled || b.closest('#quiz')) return; const q = b.dataset, d = idx < 0;
  if (q.t !== undefined) next(+q.t); else if (q.d) next(0, true); else if (q.b !== undefined) { SAVE.bike = +q.b; save(); bike = BIKES[SAVE.bike]; document.querySelectorAll('.bk').forEach(x => x.classList.toggle('sel', x === b)); }
  else if (q.n) next(d ? 0 : Math.min(11, idx + 1), d); else if (q.a) next(Math.max(0, idx), d); else if (q.h) home(); else if (q.r) { resume(); restart(); } else if (q.u) resume();
  else if (b.id === 'bp') { state === 'play' ? pause() : resume(); b.blur(); } else if (b.id === 'br') { if (!doneT) { restart(); } b.blur(); } else if (b.id === 'bm') { muted = !muted; store.set('arcade_muted', muted); audio(); if (master) master.gain.value = muted ? 0 : 1; b.textContent = muted ? '🔇' : '🔊'; b.blur(); }
});
$('#bm').textContent = muted ? '🔇' : '🔊'; if (TOUCH) document.body.classList.add('touch');

// ---------------------------------------------------------------- automated playtest (tools/test_sprite_rider.js)
window.__rider = {
  get B() { return B; }, get T() { return T; }, get state() { return state; }, go, home, TRACKS, SAVE, finishNow() { B.x = T.finish + 5; },
  sim(i, style, seed, bk, cp) {
    headless = true; const keepT = T, ks = state, kb = SAVE.bike; SAVE.bike = bk || 0; load(i < 0 ? 0 : i); if (i < 0) { T = buildTrack(dailyTrack(seed)); idx = -1; restart(); } if (cp !== undefined) { if (T.cps[cp] === undefined) { headless = false; T = keepT; SAVE.bike = kb; return null; } cpX = T.cps[cp]; place(cpX, 560); } const r = rng(seed || 1), where = []; let t = 0, flipT = 0, n = 0, was = 0, plan = false;
    while (t < 240 && !doneT) {
      keys.gas = B.on || !!B.loop; keys.brake = false;
      if (style === 'hold') keys.gas = true;
      const s = T.stomps.find(q => q.x > B.x - 20 && q.x - B.x < 420);
      if (s && B.on) { const eta = Math.max(0, s.x - 90 - B.x) / Math.max(250, B.vx), ks_ = time, bad = [0, .12, .25, .4, .55].some(q => { time = ks_ + eta + q; return stompY(s) < .62; }); time = ks_; if (bad && s.x - B.x > 80) { keys.gas = false; keys.brake = B.vx > 20; } }
      if (!B.on && !B.loop && (style === 'flip' || style === 'sloppy')) {
        if (B.air < .02) plan = false;
        if (!plan && B.air > .1 && B.air < .2) { let h = 0, vy = B.vy, y = B.y; const g = G * T.world.g; while (h < 4) { h += .03; vy += g * .03; y += vy * .03; const q = lastSolid(B.x + B.vx * h); if (y > q - 30 && vy > 0) break; } plan = h > TAU / bike.spin + .3; flipT = plan ? (TAU - .75 + (style === 'sloppy' ? (r() - .3) * 1.8 : 0)) : 0; }
        if (plan && Math.abs(B.rot) < flipT) keys.gas = true;
      }
      for (let k = 0; k < 4; k++) step(1 / 240); tick(1 / 60); t += 1 / 60;
      if (crashes > was) { where.push(lastWhy[0] + lastWhy[1] + Math.round(B.x) + '<' + Math.round(cpX) + 'v' + Math.round(B.vx)); was = crashes; if (++n > 25) break; }
    }
    const out = { i, done: !!doneT, time: +time.toFixed(1), adj: +(time - bonus).toFixed(1), crashes, where: where.slice(0, 8), flips, trick, fruit: fruitGot + '/' + T.fruit.length, len: T.finish, score: result && doneT ? result.score : 0 };
    headless = false; T = keepT; state = ks; SAVE.bike = kb; return out;
  }
};
resize(); home(); requestAnimationFrame(frame);
})();
