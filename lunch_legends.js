// lunch_legends.js — Lunch Line Legends (page: lunch_legends.html), added 2026-12-18.
// An original real-time lane battle: real foods vs the junk food gang on three lunch lines. Play food cards with energy, hold the garden
// plot in the middle of each line (faster energy, deploy farther forward), and play all five food groups to fill the plate for a
// Balanced Plate power-up. 12 rivals in 4 places, a Daily Special, 16 cards to win and power up. Landscape plays left to right, phones bottom to top.
// Uses arcade_full.js for menus, sound, the quiz between rounds and leaderboard posts. Progress is saved on this device (lunch_* keys).
(function () {
'use strict';
const TAU = Math.PI * 2, R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, pick = a => a[R() * a.length | 0];
const ART = {"apple":[0,0,200,200],"banana":[200,0,200,200],"carrot":[400,0,200,200],"grapes":[600,0,200,200],"orange":[800,0,200,200],"strawberry":[1000,0,200,200],"broc":[1200,0,200,200],"melon":[0,200,200,200],"toast":[200,200,200,200],"popcorn":[400,200,200,200],"egg":[600,200,200,200],"bean":[800,200,200,200],"salmon":[1000,200,200,200],"milk":[1200,200,200,200],"cheese":[0,400,200,200],"squirt":[200,400,200,200],"burger":[400,400,200,200],"candy":[600,400,200,200],"chips":[800,400,200,200],"cookie":[1000,400,200,200],"donut":[1200,400,200,200],"fries":[0,600,200,200],"soda":[200,600,200,200],"king":[400,600,200,200],"cloud":[600,600,200,200],"fridge":[0,804,197,320],"vending":[200,804,189,320],"blender":[392,804,177,250],"gumball":[572,804,147,250],"lolly":[722,804,117,230],"plot":[842,804,230,192],"table":[1075,804,250,180],"weights":[0,1127,200,127],"hedge":[203,1127,230,114],"bomb":[436,1127,83,90],"shoe_r":[522,1127,70,53],"shoe_b":[595,1127,70,53]};
const ATL = new Image(), FLR = new Image(); let artReady = false;
const spr = (c, k, x, y, w, h) => { const q = ART[k]; if (artReady) c.drawImage(ATL, q[0], q[1], q[2], q[3], x, y, w, h === undefined ? w * q[3] / q[2] : h); };
const icon = (k, s) => { const q = ART[k], z = s / 200; return '<i class="ll-i" style="width:' + s + 'px;height:' + s + 'px;background-size:' + 1400 * z + 'px ' + 1254 * z + 'px;background-position:-' + q[0] * z + 'px -' + q[1] * z + 'px"></i>'; };

// ---------------- food groups and cards ----------------
const GROUPS = { fruit: ['Fruit', '#ff5c6e', '#b3203a'], veg: ['Veggie', '#4fcf58', '#1d7a34'], grain: ['Grain', '#ffab3d', '#b8620c'], protein: ['Protein', '#b07bff', '#5d31b0'], dairy: ['Dairy', '#4fb4ff', '#1c62b8'], drink: ['Drink', '#37dbe0', '#0d7f94'] };
const GK = ['fruit', 'veg', 'grain', 'protein', 'dairy'];
// hp, dmg per hit, rate = seconds between hits, rng = reach, spd = field units a second (the field is 1000 long), z = drawn size
const CARDS = {
  apple: { g: 'fruit', n: 'Apple', cost: 3, hp: 680, dmg: 105, rate: .9, rng: 34, spd: 62, z: 1, t: 'Steady fighter. Good on attack and defense.', f: 'The skin of an apple holds a lot of its fiber, so eat it with the peel on.' },
  banana: { g: 'fruit', n: 'Banana', cost: 3, hp: 310, dmg: 66, rate: 1.25, rng: 200, spd: 52, z: 1, shot: 'boom', t: 'Throws a boomerang peel that hits everyone in its path.', f: 'Bananas give you potassium, which helps your muscles and heartbeat work.' },
  strawberry: { g: 'fruit', n: 'Strawberry', cost: 2, hp: 270, dmg: 88, rate: .75, rng: 32, spd: 112, z: .82, t: 'Super fast and cheap. Great for grabbing garden plots.', f: 'A cup of strawberries has more than a full day of vitamin C.' },
  grapes: { g: 'fruit', n: 'Grape Gang', cost: 3, num: 5, hp: 125, dmg: 40, rate: .8, rng: 30, spd: 76, z: .6, t: 'Five little fighters. Weak to splash hits.', f: 'Grapes are mostly water, so they help you stay hydrated.' },
  orange: { g: 'fruit', n: 'Orange', cost: 4, hp: 420, dmg: 82, rate: 1.4, rng: 185, spd: 46, z: 1, shot: 'juice', area: 70, t: 'Splashes juice on groups from far away.', f: 'Eating a whole orange gives you fiber that orange juice mostly leaves out.' },
  melon: { g: 'fruit', n: 'Melon', cost: 5, hp: 1900, dmg: 110, rate: 1.4, rng: 38, spd: 38, z: 1.3, burst: 150, t: 'Huge health. Bursts with seeds when it falls.', f: 'Watermelon is about 92% water.' },
  broc: { g: 'veg', n: 'Broc', cost: 4, hp: 1250, dmg: 84, rate: 1.1, rng: 36, spd: 48, z: 1.15, t: 'Tough tank. Put it in front of your shooters.', f: 'Most teens need about 2½ to 4 cups of vegetables a day.' },
  carrot: { g: 'veg', n: 'Carrot', cost: 4, hp: 640, dmg: 118, rate: 1, rng: 36, spd: 64, z: 1.05, charge: 1, t: 'Runs faster and faster. Its first hit does triple damage.', f: 'Your body turns the orange color in carrots into vitamin A, which your eyes need.' },
  toast: { g: 'grain', n: 'Toast Wall', cost: 2, hp: 1050, dmg: 0, rate: 1, rng: 0, spd: 0, z: 1.1, wall: 22, t: 'Stands still and blocks the line for 22 seconds.', f: 'Try to make at least half the grains you eat whole grains.' },
  popcorn: { g: 'grain', n: 'Popcorn', cost: 3, hp: 320, dmg: 46, rate: .6, rng: 150, spd: 54, z: .95, shot: 'kernel', pop: 130, t: 'Pops when it lands, then fires quick kernels.', f: 'Plain popcorn is a whole grain.' },
  bean: { g: 'protein', n: 'Bean Team', cost: 3, num: 3, hp: 250, dmg: 60, rate: .85, rng: 32, spd: 66, z: .74, t: 'Three tough little teammates.', f: 'Beans give you both protein and fiber.' },
  egg: { g: 'protein', n: 'Egg Roller', cost: 3, hp: 420, dmg: 330, rate: 1, rng: 30, spd: 96, z: .95, boom: 85, t: 'Rolls in and cracks for big splash damage.', f: 'Eggs are a complete protein, with all the amino acids your body must get from food.' },
  salmon: { g: 'protein', n: 'Salmon', cost: 5, hp: 900, dmg: 190, rate: 1, rng: 40, spd: 78, z: 1.2, leap: 1, t: 'Leaps over the first enemy it meets and hits hard.', f: 'Salmon has omega-3 fats, which are good for your heart and brain.' },
  milk: { g: 'dairy', n: 'Milk Medic', cost: 4, hp: 560, dmg: 30, rate: 1, rng: 150, spd: 50, z: 1.02, shot: 'milk', heal: 55, t: 'Heals teammates around it. Keep it behind a tank.', f: 'Milk has calcium, and you build most of your bone strength before your 20s.' },
  cheese: { g: 'dairy', n: 'Big Cheese', cost: 4, hp: 980, dmg: 96, rate: 1.3, rng: 38, spd: 52, z: 1.12, knock: 55, t: 'Every hit shoves enemies backward.', f: 'Cheese has protein and calcium, but it can be salty, so watch the portion.' },
  squirt: { g: 'drink', n: 'Water Wave', cost: 3, spell: 1, dmg: 170, t: 'Washes a whole line: hurts enemies and pushes them back.', f: 'Water is the best everyday drink. It has no sugar and your whole body runs on it.' }
};
const JUNK = {
  candy: { n: 'Candy', cost: 2, num: 3, hp: 135, dmg: 42, rate: .8, rng: 30, spd: 84, z: .66 },
  chips: { n: 'Chips', cost: 3, hp: 620, dmg: 98, rate: .9, rng: 34, spd: 62, z: 1 },
  soda: { n: 'Soda', cost: 3, hp: 320, dmg: 72, rate: 1.15, rng: 190, spd: 52, z: .98, shot: 'fizz' },
  donut: { n: 'Donut', cost: 3, hp: 540, dmg: 110, rate: 1, rng: 34, spd: 76, z: 1, charge: 1 },
  cookie: { n: 'Cookie', cost: 4, hp: 820, dmg: 92, rate: 1, rng: 34, spd: 56, z: 1.05, split: 2 },
  crumb: { n: 'Crumb', art: 'cookie', cost: 1, hp: 210, dmg: 45, rate: .8, rng: 30, spd: 78, z: .6 },
  fries: { n: 'Fries', cost: 4, hp: 400, dmg: 80, rate: 1.4, rng: 190, spd: 46, z: 1.02, shot: 'fry', area: 65 },
  burger: { n: 'Burger', cost: 5, hp: 1750, dmg: 112, rate: 1.4, rng: 38, spd: 38, z: 1.3 },
  cloud: { n: 'Stress Cloud', cost: 4, hp: 560, dmg: 48, rate: 1, rng: 160, spd: 50, z: 1.1, shot: 'bolt', slow: 1 },
  king: { n: 'King Junk', cost: 9, hp: 3600, dmg: 190, rate: 1.6, rng: 46, spd: 30, z: 1.9, area: 60, boss: 1 }
};
const PLACES = [['Garden', 0], ['Cafeteria', 1], ['Gym', 2], ['Candy Night', 3]];
// pow = rival health and damage, en = rival energy speed, iq = how well it picks lanes, win = card you earn
const STAGES = [
  { n: 'Candy Crew', p: 0, cast: ['candy', 'chips'], pow: 0.78, en: 0.6, iq: .1, win: 'strawberry' },
  { n: 'Fizz Squad', p: 0, cast: ['candy', 'chips', 'soda'], pow: 0.86, en: 0.68, iq: .2, win: 'carrot' },
  { n: 'Donut Dash', p: 0, cast: ['candy', 'donut', 'soda'], pow: 0.94, en: 0.76, iq: .3, win: 'popcorn' },
  { n: 'King Junk Jr.', p: 1, cast: ['candy', 'chips', 'soda'], pow: 0.92, en: 0.74, iq: .4, boss: .5, win: 'grapes' },
  { n: 'Burger Bunch', p: 1, cast: ['candy', 'burger', 'soda', 'chips'], pow: 1.04, en: 0.88, iq: .45, win: 'egg' },
  { n: 'Cookie Crumblers', p: 1, cast: ['cookie', 'candy', 'soda', 'donut'], pow: 1.07, en: 0.92, iq: .5, win: 'orange' },
  { n: 'Fry Force', p: 2, cast: ['fries', 'chips', 'burger', 'candy'], pow: 1.07, en: 0.92, iq: .6, win: 'cheese' },
  { n: 'Coach King', p: 2, cast: ['donut', 'chips', 'fries', 'candy'], pow: 1.05, en: 0.9, iq: .65, boss: .75, win: 'melon' },
  { n: 'Stress Storm', p: 2, cast: ['cloud', 'cookie', 'candy', 'donut'], pow: 1.13, en: 0.98, iq: .75, win: 'salmon' },
  { n: 'Midnight Munchers', p: 3, cast: ['burger', 'cloud', 'soda', 'cookie', 'candy'], pow: 1.13, en: 1.0, iq: .85 },
  { n: 'Sugar Rushers', p: 3, cast: ['donut', 'cookie', 'fries', 'candy', 'cloud'], pow: 1.16, en: 1.02, iq: .95 },
  { n: 'King Junk', p: 3, cast: ['burger', 'fries', 'cloud', 'donut', 'candy'], pow: 1.17, en: 1.02, iq: 1, boss: 1.15 }
];
const START = ['apple', 'banana', 'broc', 'toast', 'bean', 'milk', 'squirt'], DECK = 7, MAXLV = 5, TIME = 150, OVER = 45;

// ---------------- saved progress ----------------
const get = (k, d) => A.store.get('lunch_' + k, d), put = (k, v) => { if (!A.headless) A.store.set('lunch_' + k, v); };
const day = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const stars = () => get('stars', {}), scores = () => get('scores', {}), beat = () => { const s = stars(); let n = 0; while (n < 12 && s[n]) n++; return n; };
const owned = () => START.concat(STAGES.filter((s, i) => s.win && stars()[i]).map(s => s.win));
const deck = () => { const o = owned(), d = get('deck', START).filter(k => o.includes(k)); return d.length === DECK ? d : START.slice(); };
const level = k => get('lv', {})[k] || 1, upCost = l => 60 * l, total = () => Object.values(scores()).reduce((a, b) => a + b, 0);
const chosen = () => { const c = get('stage', 0); return c === 'daily' ? c : clamp(c, 0, Math.min(11, beat())); };
function daily() { let s = day(); const rn = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647, all = ['chips', 'soda', 'donut', 'cookie', 'fries', 'burger', 'cloud']; for (let i = 0; i < 6; i++) rn(); const cast = ['candy']; while (cast.length < 4) { const k = all[rn() * all.length | 0]; if (!cast.includes(k)) cast.push(k); } const b = beat(); return { n: 'Daily Special', p: rn() * 4 | 0, cast, pow: .8 + b * .035, en: .68 + b * .03, iq: .35 + b * .05, daily: 1 }; }

// ---------------- battle state ----------------
let S, T, left, sudden, units, shots, fx, sides, plots, plate, boost, hand, queue, sel, selLane, drag, banner, ended, demo = true, bossIn, demoT = 0, played, tip, mvp, hover, pend, stat;
const tower = (team, lane, u, hp) => ({ tw: 1, team, lane, u, hp, max: hp, cd: 0, hit: 0, core: lane < 0, rng: lane < 0 ? 170 : 205, dmg: lane < 0 ? 92 : 62, rate: lane < 0 ? .9 : 1, v: lane < 0 ? 1.5 : lane + .5 });
function setup() {
  S = demo ? Object.assign({}, STAGES[Math.min(11, beat())], { pow: 1, en: 1, iq: .6, boss: 0 }) : chosen() === 'daily' ? daily() : STAGES[chosen()];
  T = 0; left = TIME; sudden = false; units = []; shots = []; fx = []; ended = null; banner = null; boost = [0, 0]; bossIn = false; played = 0; mvp = {}; pend = []; stat = { plates: 0, kos: 0 }; sel = -1; selLane = 1; drag = null; hover = null; plate = {}; tip = !demo && !get('tut', 0) ? 1 : 0;
  const mk = (team, u0, u1, k) => ({ team, en: team ? 3 : 5, posts: [0, 1, 2].map(l => tower(team, l, u1, 2300 * k)), core: tower(team, -1, u0, 4400 * k), think: 2 });
  sides = [mk(0, 35, 165, 1), mk(1, 965, 835, S.pow)]; plots = [0, 1, 2].map(() => ({ own: -1, cap: 0 }));
  queue = deck().slice().sort(() => R() - .5); hand = queue.splice(0, 4).map(k => ({ k, t: 0 })); if (tip) { const i = hand.findIndex(h => h.k === 'apple'); if (i < 0) { queue.push(hand[0].k); queue.splice(queue.indexOf('apple'), 1); hand[0].k = 'apple'; } }
  bg = null;
}
const pw = k => 1 + .09 * (level(k) - 1);
function spawn(team, k, lane, u, mul, off) {
  const d = team ? JUNK[k] : CARDS[k], m = mul || 1;
  units.push({ k, d, team, lane, u: u, v: lane + .5 + (off || (R() - .5) * .28), hp: d.hp * m, max: d.hp * m, dmg: d.dmg * m, m, cd: .2, dep: .7, hit: 0, sw: 0, walk: R() * 6, slow: 0, run: 0, leapt: 0, jump: 0, life: d.wall || 0, home: lane + .5 });
}
const reach = (team, lane) => plots[lane].own === team ? 500 : 340;
const lives = team => units.filter(o => o.team === team && o.hp > 0);
function play(team, k, lane, at) {
  const s = sides[team], d = (team ? JUNK : CARDS)[k]; if (!d || s.en < d.cost) return false; s.en -= d.cost;
  const far = reach(team, lane), prog = clamp(at === undefined ? far - 60 : at, 90, far), u = team ? 1000 - prog : prog, m = team ? S.pow : pw(k);
  if (d.spell) { fx.push({ k: 'wave', lane, u: 0, t: 0, l: 1.1, dmg: d.dmg * m, hit: new Set() }); A.sfx('up'); A.noise(.8, .12, 900); }
  else { const n = d.num || 1; for (let i = 0; i < n; i++) spawn(team, k, lane, u + (team ? 1 : -1) * (i / 2 | 0) * 30, m, n > 1 ? (i % 2 ? .2 : -.2) * (i === n - 1 && n % 2 ? 0 : 1) + .001 : 0); fx.push({ k: 'land', u, v: lane + .5, t: 0, l: .5, c: team ? '#ff5c6e' : '#7dffb8' }); A.tone(team ? 150 : 210, .16, 'triangle', team ? .04 : .08, 70, .55); if (d.pop) pend.push({ t: .7, f: () => blast(team, lane, u, d.pop * m, 90, '#fff0c0') }); }
  if (!team && d.g !== 'drink') { plate[d.g] = 1; if (GK.every(g => plate[g])) { plate = {}; boost[0] = 7; s.en = Math.min(10, s.en + 2); stat.plates++; lives(0).forEach(o => { o.hp = Math.min(o.max, o.hp + o.max * .35); }); say('Balanced Plate!', 'Everyone heals and powers up', '#ffd23f'); A.sfx('win'); fx.push({ k: 'plate', t: 0, l: 1 }); } }
  return true;
}
const say = (a, b, c) => { if (!A.headless) banner = { a, b, c: c || '#fff', t: 0 }; };
function hurt(t, d, from) {
  if (t.hp <= 0) return; t.hp -= d; t.hit = .14;
  if (from && from.team === 0 && from.k) mvp[from.k] = (mvp[from.k] || 0) + Math.min(d, d + t.hp);
  if (t.hp > 0) return; t.hp = 0; const p = A.headless ? [0, 0] : pos(t.u, t.v);
  if (t.tw) { A.shakeV = 14; A.sfx('boom'); A.puff(p[0], p[1] - Z * .5, 34, t.team ? ['#ff4f86', '#ffd23f', '#38bfff', '#fff'] : ['#35cfa0', '#fff', '#8d4dff'], 260, 7);
    if (t.core) finish(t.team === 1); else { say(t.team ? 'Gumball machine down!' : 'You lost a blender!', t.team ? 'Keep pushing that line' : 'Defend the fridge on that line', t.team ? '#7dffb8' : '#ff8fa3'); if (sudden) finish(t.team === 1); } return; }
  if (t.team) stat.kos++; A.puff(p[0], p[1] - Z * .3, 12, t.team ? ['#ff8fb8', '#fff'] : ['#9effc0', '#fff'], 150, 5); A.noise(.1, .06, 900);
  if (t.d.burst) blast(t.team, t.lane, t.u, t.d.burst * t.m, 100, '#ff5c6e'); if (t.d.split) for (let i = 0; i < t.d.split; i++) spawn(t.team, 'crumb', t.lane, t.u + (i ? 18 : -18), t.m, i ? .2 : -.2);
}
function blast(team, lane, u, d, r, col, from) { for (const o of units) if (o.team !== team && o.hp > 0 && o.lane === lane && Math.abs(o.u - u) < r) hurt(o, d, from); for (const t of towers(1 - team)) if ((t.core || t.lane === lane) && Math.abs(t.u - u) < r) hurt(t, d * .8, from); fx.push({ k: 'boom', u, v: lane + .5, t: 0, l: .45, r, c: col }); A.noise(.2, .1, 500); }
const towers = team => sides[team].posts.concat(sides[team].core).filter(t => t.hp > 0);
const canHit = (o, t) => t.core ? !sides[t.team].posts[o.lane].hp : t.lane === o.lane;
function target(o) { // nearest enemy on this line, ahead or just behind
  let best = null, bd = 1e9; const f = o.team ? -1 : 1;
  for (const t of units) if (t.team !== o.team && t.hp > 0 && t.lane === o.lane && !t.jump) { const d = (t.u - o.u) * f; if (d > -45 && Math.abs(d) < bd) { bd = Math.abs(d); best = t; } }
  for (const t of towers(1 - o.team)) if (canHit(o, t)) { const d = Math.max(0, (t.u - o.u) * f - 28); if (d < bd) { bd = d; best = t; } }
  return [best, bd];
}
function strike(o, t) {
  let d = o.dmg * (boost[o.team] > 0 ? 1.3 : 1); if (o.d.charge && o.run > 1.2) { d *= 3; A.shakeV = Math.max(A.shakeV, 4); if (!A.headless) { const p = pos(t.u, t.v); A.pop('CRUNCH!', p[0], p[1] - Z, '#ffd23f', 20); } } o.run = 0; o.sw = .22;
  if (o.d.boom) { blast(o.team, o.lane, o.u, d, o.d.boom, '#ffe08a', o); o.hp = 0; return; }
  if (o.d.shot) { shots.push({ k: o.d.shot, team: o.team, lane: o.lane, u: o.u, v: o.v, t, d, from: o, area: o.d.area || 0, s: 0, u0: o.u, hit: new Set(), slow: o.d.slow }); A.tone(o.team ? 300 : 420, .07, 'triangle', .02, 200); return; }
  if (o.d.area) blast(o.team, o.lane, t.u, d, o.d.area, '#ffd23f', o); else hurt(t, d, o); A.noise(.05, .03, 1500);
  if (o.d.knock && !t.tw && !t.d.boss) { t.u = clamp(t.u + (o.team ? -1 : 1) * o.d.knock, 60, 940); t.run = 0; }
}
function stepUnits(dt) {
  for (const o of units) {
    if (o.hp <= 0) continue; o.hit -= dt; o.sw -= dt; o.slow -= dt; if (o.dep > 0) { o.dep -= dt; continue; }
    if (o.life && (o.life -= dt) <= 0) { o.hp = 0; continue; }
    const f = o.team ? -1 : 1, pwUp = boost[o.team] > 0; o.cd -= dt * (o.slow > 0 ? .6 : 1) * (pwUp ? 1.15 : 1);
    if (o.d.heal && (o.ht = (o.ht || 0) + dt) > 1) { o.ht = 0; let w = null; for (const q of units) if (q.team === o.team && q.hp > 0 && q.hp < q.max && q.lane === o.lane && Math.abs(q.u - o.u) < 170 && (!w || q.hp / q.max < w.hp / w.max)) w = q; if (w) { w.hp = Math.min(w.max, w.hp + o.d.heal * o.m * 1.4); fx.push({ k: 'heal', u: w.u, v: w.v, t: 0, l: .6 }); } }
    if (o.jump > 0) { o.jump -= dt; o.u = clamp(o.u + f * 260 * dt, 40, 960); continue; }
    const [t, d] = target(o); if (!t) continue;
    if (o.d.leap && !o.leapt && !t.tw && d < 90) { o.leapt = 1; o.jump = .65; A.tone(300, .3, 'sine', .05, 800); continue; }
    if (d <= o.d.rng) { if (o.cd <= 0 && o.dmg) { o.cd = o.d.rate; strike(o, t); } }
    else if (o.d.spd) { o.run += dt; const s = o.d.spd * (o.slow > 0 ? .55 : 1) * (pwUp ? 1.3 : 1) * (o.d.charge ? clamp(.8 + o.run * .4, .8, 1.7) : 1); o.u += f * s * dt; o.walk += s * dt * .16; }
    if (t.core) o.v = lerp(o.v, 1.5 + (o.home - 1.5) * .45, dt * 1.6);
  }
  // keep teammates from standing inside each other
  for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) { const a = units[i], b = units[j]; if (a.lane !== b.lane || a.team !== b.team) continue; const du = (b.u - a.u) / 34, dv = (b.v - a.v) / .26, q = Math.hypot(du, dv); if (q < 1) { const p = (1 - q) * dt * 2, s = dv < 0 ? -1 : 1; a.v = clamp(a.v - s * p * .2, a.lane + .22, a.lane + .78); b.v = clamp(b.v + s * p * .2, b.lane + .22, b.lane + .78); } }
}
function stepShots(dt) {
  for (const s of shots) {
    s.s += dt; const f = s.team ? -1 : 1;
    if (s.k === 'boom') { const q = s.s / 1.1; s.u = s.u0 + f * Math.sin(Math.min(1, q) * Math.PI) * 235; for (const o of units) if (o.team !== s.team && o.hp > 0 && o.lane === s.lane && Math.abs(o.u - s.u) < 26 && !s.hit.has(o)) { s.hit.add(o); hurt(o, s.d, s.from); } for (const t of towers(1 - s.team)) if ((t.core || t.lane === s.lane) && Math.abs(t.u - s.u) < 40 && !s.hit.has(t)) { s.hit.add(t); hurt(t, s.d, s.from); } if (q >= 1) s.dead = 1; continue; }
    const du = s.t.u - s.u, dv = s.t.v - s.v, st = 430 * dt; if (Math.abs(du) <= st + 8) { s.dead = 1; if (s.area) blast(s.team, s.lane, s.t.u, s.d, s.area, s.k === 'fry' ? '#ffd23f' : '#ffab3d', s.from); else { hurt(s.t, s.d, s.from); if (s.slow) s.t.slow = 2; } } else { s.u += Math.sign(du) * st; s.v += dv * Math.min(1, st / Math.abs(du)); }
  }
  shots = shots.filter(s => !s.dead);
}
function stepTowers(dt) {
  for (const sd of sides) for (const t of sd.posts.concat(sd.core)) {
    t.hit -= dt; if (t.hp <= 0) continue; t.cd -= dt; if (t.cd > 0) continue; let best = null, bd = t.rng;
    for (const o of units) if (o.team !== t.team && o.hp > 0 && o.dep <= 0 && (t.core || o.lane === t.lane)) { const d = Math.abs(o.u - t.u); if (d < bd) { bd = d; best = o; } }
    if (best) { t.cd = t.rate; shots.push({ k: t.team ? 'gum' : 'smoothie', team: t.team, lane: best.lane, u: t.u, v: t.v, t: best, d: t.dmg * (t.team ? S.pow : 1), s: 0, up: 1, from: t, u0: t.u, hit: new Set() }); }
  }
}
// ---------------- computer player (runs the junk gang, and the demo / test player) ----------------
function brain(team, iq, cast, dt) {
  const s = sides[team]; s.think -= dt; if (s.think > 0) return; s.think = lerp(1.7, .55, iq) * (.7 + R() * .6);
  const D = team ? JUNK : CARDS, prog = o => o.team ? 1000 - o.u : o.u;
  const heat = [0, 1, 2].map(l => { let n = 0; for (const o of units) if (o.lane === l && o.hp > 0) { const w = (o.hp / 900 + o.dmg / o.d.rate / 130) || 0; n += o.team === team ? -w : w * (prog(o) > 480 ? 1.5 : .7); } return n; });
  let lane, def = false; const worst = heat.indexOf(Math.max(...heat));
  if (heat[worst] > .9 && R() < .45 + iq * .55) { lane = worst; def = true; }
  else { if (s.en < lerp(5, 8, iq) && R() < .8) return; const foe = sides[1 - team]; lane = R() < iq ? [0, 1, 2].sort((a, b) => (foe.posts[a].hp + (plots[a].own === team ? -300 : 0)) - (foe.posts[b].hp + (plots[b].own === team ? -300 : 0)))[0] : R() * 3 | 0; if (s.lane !== undefined && R() < .6 * iq) lane = s.lane; }
  const can = cast.filter(k => D[k].cost <= s.en && !(D[k].spell && heat[lane] < 1.6) && !(D[k].wall && !def)); if (!can.length) return;
  let k = pick(can); if (iq > .3 && !def) k = can.sort((a, b) => D[b].cost - D[a].cost)[R() * Math.min(2, can.length) | 0];
  if (!team && R() < iq) { const need = can.filter(q => D[q].g !== 'drink' && !plate[D[q].g]); if (need.length) k = pick(need); }
  s.lane = lane; const u = def ? 120 + R() * 120 : undefined; if (team) play(1, k, lane, u); else { const i = hand.findIndex(h => h.k === k); if (i >= 0) use(i, lane, u); }
}
function use(i, lane, at) { const h = hand[i]; if (!h || ended) return false; if (!play(0, h.k, lane, at)) { if (!A.headless && !demo) { A.sfx('no'); say('Need more energy', '', '#ffd23f'); banner.t = .9; } return false; } queue.push(h.k); hand[i] = { k: queue.shift(), t: 0 }; played++; return true; }

function update(dt) {
  if (ended) { ended.t += dt; stepFx(dt); if (ended.t > (A.headless ? 0 : 1.9) && !ended.done) { ended.done = 1; if (!demo) results(); } return; }
  T += dt; left -= dt; boost[0] -= dt; for (const h of hand) h.t += dt; const late = left < 60 || sudden;
  if (late && !S.lateSaid && !demo && T > 5) { S = Object.assign({}, S, { lateSaid: 1 }); say('Double energy!', 'Last minute', '#7dffb8'); A.sfx('up'); }
  for (const s of sides) { const own = plots.filter(p => p.own === s.team).length; s.rate = (s.team ? S.en : 1) * (late ? 2 : 1) * (1 + .14 * own) / 2.5; s.en = Math.min(10, s.en + s.rate * dt); }
  plots.forEach((p, l) => { const n = [0, 1].map(t => units.some(o => o.team === t && o.lane === l && o.hp > 0 && o.dep <= 0 && Math.abs(o.u - 500) < 75)); if (n[0] !== n[1]) { const t = n[0] ? 1 : -1; p.cap = clamp(p.cap + t * dt / 1.4, -1, 1); const w = p.cap >= 1 ? 0 : p.cap <= -1 ? 1 : p.own; if (w !== p.own) { p.own = w; if (!A.headless && !demo) { const q = pos(500, l + .5); A.pop(w ? 'Plot lost' : 'Garden plot! +energy', q[0], q[1] - Z * .7, w ? '#ff8fa3' : '#7dffb8', 17); A.sfx(w ? 'hurt' : 'up'); } } } });
  if (S.boss && !bossIn && T > 50) { bossIn = true; spawn(1, 'king', 1, 905, S.boss); say(S.n + ' joins the fight!', 'Gang up on the boss', '#ff8fa3'); A.sfx('boom'); A.shakeV = 12; }
  for (const p of pend) { p.t -= dt; if (p.t <= 0) p.f(); } pend = pend.filter(p => p.t > 0);
  brain(1, S.iq, S.cast, dt); if (demo || auto !== null) brain(0, auto === null ? .6 : auto, hand.map(h => h.k), dt);
  stepUnits(dt); stepShots(dt); stepTowers(dt); stepFx(dt); units = units.filter(o => o.hp > 0);
  if (tip && !A.headless) { if (tip === 1 && played) { tip = 2; tipT = 0; } tipT += dt; if (tip === 2 && tipT > 9) { tip = 3; tipT = 0; } if (tip === 3 && tipT > 12) { tip = 0; put('tut', 1); } }
  if (left <= 0 && !ended) { const n = sides.map(s => s.posts.filter(p => p.hp > 0).length); if (n[0] !== n[1]) finish(n[0] > n[1]); else if (!sudden) { sudden = true; left = OVER; say('Last Bell!', 'Next machine to fall decides it', '#ffd23f'); A.sfx('up'); } else { const h = sides.map(s => s.posts.concat(s.core).reduce((a, p) => a + p.hp / p.max, 0)); finish(h[0] >= h[1]); } }
}
let auto = null, tipT = 0;
function stepFx(dt) { for (const e of fx) { e.t += dt; if (e.k === 'wave') { e.u = 60 + e.t / e.l * 860; for (const o of units) if (o.team === 1 && o.lane === e.lane && o.hp > 0 && !e.hit.has(o) && Math.abs(o.u - e.u) < 60) { e.hit.add(o); hurt(o, e.dmg, { team: 0, k: 'squirt' }); if (!o.d.boss) { o.u = Math.min(930, o.u + 110); o.run = 0; } } } } fx = fx.filter(e => e.t < e.l); if (banner && (banner.t += dt) > 2.1) banner = null; }
function finish(won) { if (ended) return; ended = { won, t: 0 }; banner = null; say(won ? 'Lunch is served!' : 'Lunch is over', '', won ? '#ffd23f' : '#ff8fa3'); if (demo) ended.t = -1; }
function results() {
  const won = ended.won, up = sides[0].posts.filter(p => p.hp > 0).length, st = won ? Math.max(1, up) : 0, id = chosen(), dl = id === 'daily';
  const pts = won ? 300 + st * 100 + Math.round(clamp(left, 0, TIME) / TIME * 200 * (sudden ? 0 : 1)) : Math.min(150, (3 - sides[1].posts.filter(p => p.hp > 0).length) * 50);
  if (A.headless) { ended.res = { won, st, pts, T: Math.round(T), plates: stat.plates }; A.state = 'over'; return; }
  const sc = scores(), ss = stars(), first = won && !dl && !ss[id]; let coin = won ? 40 + (dl ? 40 : id * 8) + st * 5 : 20 + stat.kos; const win1 = dl && won && get('dailyWon', 0) !== day(); if (win1) { coin += 100; put('dailyWon', day()); }
  sc[id] = Math.max(sc[id] || 0, pts); ss[id] = Math.max(ss[id] || 0, st); put('scores', sc); put('stars', ss); put('coins', get('coins', 0) + coin);
  const w = first && STAGES[id].win, best = Object.keys(mvp).sort((a, b) => mvp[b] - mvp[a])[0]; if (first && id < 11) put('stage', id + 1); if (w) put('fresh', w);
  const ex = '<div class="ll-res"><span class="ll-st">' + '★'.repeat(st) + '<u>' + '★'.repeat(3 - st) + '</u></span><span>🪙 +' + coin + (win1 ? ' (daily bonus)' : '') + '</span></div>' + (w ? '<div class="ll-new">' + icon(w, 74) + '<span><b>New card: ' + CARDS[w].n + '</b>' + CARDS[w].t + '</span></div>' : best ? '<div class="ll-new dim">' + icon(best, 60) + '<span><b>Star player: ' + CARDS[best].n + '</b>' + CARDS[best].f + '</span></div>' : '') + (won ? '' : '<p>Try a tank in front of a shooter, and spend coins to power up cards in <b>My cards</b>.</p>');
  A.over(total(), won, won ? (id === 11 && first ? 'You beat King Junk!' : 'You win!') : 'So close!', ex);
  if (first && id < 11) A.root.querySelector('#af-over .go').textContent = '▶ Next rival: ' + STAGES[id + 1].n;
}

// ---------------- screen layout ----------------
let bg = null, port = false, F = {}, su = 1, sv = 1, Z = 60, tray = {}, low = false, slowN = 0;
function layout() {
  const W = A.W, H = A.H; port = H > W * 1.05; const th = port ? clamp(H * .2, 132, 172) : clamp(H * .24, 104, 136); tray = { y: H - th, h: th }; const top = port ? 58 : 46;
  if (port) { const h = tray.y - top - 84; su = h / 1000; sv = Math.min((W - 16) / 3, h * .27); F = { x: (W - sv * 3) / 2, y: top + 72, w: sv * 3, h }; }
  else { const h = tray.y - top - 16; sv = Math.min(h / 3, 190); su = Math.min((W - 24) / 1000, sv * 3 * 2.6 / 1000); F = { w: su * 1000, h: sv * 3 }; F.x = (W - F.w) / 2; F.y = top + (h - F.h) / 2 + 8; }
  Z = Math.min(sv * .58, su * 96, 96); Z = Math.max(Z, 34);
  const n = 4, cw = Math.min(port ? (W - 92) / n - 7 : th * .74, 108), ch = Math.min(th - 34, cw * 1.28), wT = cw * n + 8 * (n - 1), px = port ? 78 : Math.max(W / 2 - wT / 2, th + 14); tray.cards = [0, 1, 2, 3].map(i => ({ x: px + i * (cw + 8), y: tray.y + 26, w: cw, h: ch })); tray.bar = { x: px, y: tray.y + 7, w: wT, h: 13 };
  const pr = port ? 32 : th * .4; tray.plate = { x: port ? 40 : px - pr - 18, y: tray.y + (port ? 50 : th * .52), r: pr }; tray.next = port ? { x: 18, y: tray.y + 92, s: 44 } : { x: px + wT + 14, y: tray.y + 34, s: Math.min(64, th * .5) };
}
const pos = (u, v) => port ? [F.x + v * sv, F.y + (1000 - u) * su] : [F.x + u * su, F.y + v * sv];
const cnv = (w, h) => { const v = document.createElement('canvas'); v.width = Math.max(1, w); v.height = Math.max(1, h); return v; };
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
function tex(c, i, s, rot) { const t = cnv(s, s), q = t.getContext('2d'); if (rot) { q.translate(s, 0); q.rotate(Math.PI / 2); } q.drawImage(FLR, i * 384, 0, 384, 384, 0, 0, s, s); return c.createPattern(t, 'repeat'); }
function paintBg() {
  const d = A.dpr; bg = cnv(A.W * d, A.H * d); const c = bg.getContext('2d'); c.scale(d, d); const p = PLACES[S.p][1], s = Math.round(Z * 4.4); c.fillStyle = '#443'; c.fillRect(0, 0, A.W, A.H); if (!artReady) { bg = null; return; }
  c.fillStyle = tex(c, p, s); c.fillRect(0, 0, A.W, A.H);
  if (p === 1) { c.fillStyle = 'rgba(40,120,130,.16)'; c.fillRect(0, 0, A.W, A.H); } if (p === 2) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 5; const m = pos(500, 1.5); c.beginPath(); c.arc(m[0], m[1], sv * 1.2, 0, TAU); c.stroke(); } if (p === 3) for (let i = 0; i < 70; i++) { c.fillStyle = ['#ff9ad5', '#8fe9ff', '#ffe27a'][i % 3]; c.globalAlpha = .35; c.beginPath(); c.arc(R() * A.W, R() * A.H, 1 + R() * 3, 0, TAU); c.fill(); } c.globalAlpha = 1;
  // the three lunch lines
  for (let l = 0; l < 3; l++) { const a = pos(port ? 930 : 70, l + .12), b = pos(port ? 70 : 930, l + .88), x = a[0], y = a[1], w = b[0] - a[0], h = b[1] - a[1], r = Z * .35;
    c.save(); c.shadowColor = 'rgba(20,0,40,.55)'; c.shadowBlur = 14; c.shadowOffsetY = 5; c.fillStyle = p === 3 ? '#7a4fc8' : '#b98a4c'; rr(c, x, y, w, h, r); c.fill(); c.restore();
    c.save(); rr(c, x + 3, y + 3, w - 6, h - 6, r - 3); c.clip(); c.fillStyle = tex(c, 4, Math.round(Z * 2.8), port); c.fillRect(x, y, w, h); if (p === 3) { c.globalCompositeOperation = 'multiply'; c.fillStyle = '#c79bff'; c.fillRect(x, y, w, h); c.globalCompositeOperation = 'source-over'; } if (p === 1) { c.globalCompositeOperation = 'multiply'; c.fillStyle = '#ffd9c0'; c.fillRect(x, y, w, h); c.globalCompositeOperation = 'source-over'; }
    const g = port ? c.createLinearGradient(0, y + h, 0, y) : c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, 'rgba(30,220,150,.34)'); g.addColorStop(.36, 'rgba(30,220,150,0)'); g.addColorStop(.64, 'rgba(255,60,110,0)'); g.addColorStop(1, 'rgba(255,60,110,.36)'); c.fillStyle = g; c.fillRect(x, y, w, h); c.restore(); }
  const prop = (k, x, y, w) => { c.fillStyle = 'rgba(20,0,40,.28)'; c.beginPath(); c.ellipse(x, y, w * .5, w * .16, 0, 0, TAU); c.fill(); spr(c, k, x - w / 2, y - w * ART[k][3] / ART[k][2] + w * .08, w); };
  const K = [['hedge'], ['table'], ['weights', 'weights'], ['lolly']][p], wd = Z * (p === 3 ? .75 : 1.5);
  if (port) for (let i = 0; i < 7; i++) for (const sx of [-1, 1]) { const x = sx < 0 ? F.x - wd * .3 : F.x + F.w + wd * .3; if (p !== 1 || i % 2) prop(K[0], x, F.y + (i + .6) * F.h / 7, wd); }
  else { for (let i = 0; i < 8; i++) prop(K[0], F.x + (i + .5) * F.w / 8, F.y + Z * .02, wd * .85); for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) { const x = sx < 0 ? F.x - wd * .9 : F.x + F.w + wd * .9; if (x > -wd && x < A.W + wd) prop(K[0], x, F.y + (i + .5) * F.h / 5 + 10, wd); } }
  const v = c.createRadialGradient(A.W / 2, A.H * .42, Math.min(A.W, A.H) * .45, A.W / 2, A.H * .42, Math.max(A.W, A.H) * .72); v.addColorStop(0, 'rgba(15,0,40,0)'); v.addColorStop(1, 'rgba(15,0,40,.6)'); c.fillStyle = v; c.fillRect(0, 0, A.W, A.H);
}
const shade = (c, x, y, w) => { c.fillStyle = 'rgba(25,5,45,.34)'; c.beginPath(); c.ellipse(x, y, w, w * .36, 0, 0, TAU); c.fill(); };
const hpBar = (c, x, y, w, f, team, h) => { h = h || 6; c.fillStyle = 'rgba(15,5,30,.85)'; rr(c, x - w / 2 - 1.5, y - 1.5, w + 3, h + 3, 4); c.fill(); c.fillStyle = team ? '#ff4f6e' : '#3fe08a'; rr(c, x - w / 2, y, Math.max(2, w * f), h, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - w / 2 + 1, y + 1, Math.max(0, w * f - 2), h * .3); };
function drawTower(c, t) {
  const k = t.core ? t.team ? 'vending' : 'fridge' : t.team ? 'gumball' : 'blender', p = pos(t.u, t.v), w = Z * (t.core ? port ? 1.08 : 1.42 : 1.06), h = w * ART[k][3] / ART[k][2], y = p[1] + (port ? Z * (t.core && !t.team ? .72 : .34) : Z * .42);
  if (t.hp <= 0) { shade(c, p[0], y, w * .45); c.fillStyle = t.team ? '#ff9ad0' : '#8fe8c4'; for (let i = 0; i < 9; i++) { const a = i * 2.4; c.globalAlpha = .9; c.beginPath(); c.arc(p[0] + Math.cos(a) * w * .06 * i * .7, y - 4 + Math.sin(a) * w * .02 * i, w * .06, 0, TAU); c.fill(); } c.globalAlpha = 1; return; }
  shade(c, p[0], y, w * .58); const j = t.hit > 0 ? Math.sin(T * 90) * 3 : 0, b = t.cd > t.rate - .14 ? 1.06 : 1, f = t.hp / t.max; c.save(); c.translate(p[0] + j, y); c.scale(2 - b, b); if (t.hit > 0 && !low) c.filter = 'brightness(1.5)'; spr(c, k, -w / 2, -h + w * .07, w, h); c.restore();
  if (f < .5 && !low) for (let i = 0; i < 2; i++) { const q = (T * .7 + i * .5) % 1; c.globalAlpha = (1 - q) * .5; c.fillStyle = '#ded6ee'; c.beginPath(); c.arc(p[0] + Math.sin(q * 6 + i) * 8, y - h * .8 - q * 34, 5 + q * 9, 0, TAU); c.fill(); } c.globalAlpha = 1;
  hpBar(c, p[0], y - h - 5, w * (t.core ? 1 : .86), f, t.team, 7); if (t.core || !low) A.txt(Math.ceil(t.hp), p[0], y - h - 9, t.core ? 13 : 11, '#fff');
}
function drawUnit(c, o) {
  const d = o.d, s = Z * d.z * 1.08, p = pos(o.u, o.v), f = port ? (o.team ? 1 : -1) : 1, jump = o.jump > 0 ? Math.sin((.65 - o.jump) / .65 * Math.PI) * Z * 1.1 : 0; let drop = o.dep > 0 ? Math.max(0, o.dep - .2) * Z * 4 : 0; const y = p[1] + Z * .28, mv = d.spd && o.sw <= 0 && o.dep <= 0, st = Math.sin(o.walk * 2.2), bob = d.wall ? 0 : Math.abs(Math.cos(o.walk * 2.2)) * s * .055, lunge = o.sw > 0 ? Math.sin(o.sw / .22 * Math.PI) * Z * .2 : 0;
  shade(c, p[0], y, s * .4 * (jump || drop ? .7 : 1)); if (!drop) { c.strokeStyle = o.team ? 'rgba(255,70,110,.85)' : 'rgba(60,240,160,.85)'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(p[0], y, s * .42, s * .15, 0, 0, TAU); c.stroke(); }
  if (boost[o.team] > 0 && !low) { c.globalAlpha = .4 + Math.sin(T * 12) * .15; c.fillStyle = '#ffd23f'; c.beginPath(); c.ellipse(p[0], y, s * .5, s * .2, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }
  const dir = o.team ? -1 : 1, x = p[0] + (port ? 0 : dir * lunge), yy = y - jump - drop - (port ? dir * lunge : 0), leg = !d.wall && !(d.boom && mv) && s > 26;
  if (leg) for (const q of [-1, 1]) { const sw = mv ? st * q : 0, w = s * .25; c.save(); c.translate(x + q * s * .15 + (port ? 0 : sw * s * .1 * dir), yy - Math.max(0, sw) * s * .1); if (dir < 0) c.scale(-1, 1); spr(c, o.team ? 'shoe_r' : 'shoe_b', -w / 2, -w * .72, w); c.restore(); }
  c.save(); c.translate(x, yy - (leg ? s * .12 : 0) - bob); let rot = mv ? st * .07 : 0; if (o.sw > 0) rot = dir * .22 * Math.sin(o.sw / .22 * Math.PI) * (port ? .6 : 1); const sq = o.dep > 0 && o.dep < .2 ? 1 - o.dep : o.hit > 0 ? .93 : 1;
  if (d.boom && mv) { c.translate(0, -s * .47); c.rotate(o.walk * .9 * dir); c.translate(0, s * .47); } else c.rotate(rot + (d.charge && o.run > 1.2 ? dir * .16 : 0)); c.scale((2 - sq) * (dir < 0 && !port && !o.team ? -1 : 1), sq); if (o.hit > 0 && !low) c.filter = 'brightness(1.55)'; else if (o.slow > 0 && !low) c.filter = 'saturate(.5) hue-rotate(40deg)';
  if (o.k === 'salmon' && !port) c.scale(-1, 1); spr(c, d.art || o.k, -s / 2, -s, s, s); c.restore();
  if (d.charge && o.run > 1.2 && !low && R() < .4) A.puff(p[0], y, 1, '#fff3d0', 30, 4);
  if (o.hp < o.max || d.boss) hpBar(c, p[0], yy - s * 1.14 - bob, Math.max(24, s * .62), o.hp / o.max, o.team, d.boss ? 8 : 5); if (d.boss) A.txt('King Junk', p[0], yy - s * 1.2, 14, '#ffd23f');
}
const SHOT = { juice: '#ff9f1c', kernel: '#fff0c0', milk: '#ffffff', fizz: '#c2532a', fry: '#ffd23f', bolt: '#ffe94a', gum: '#ff5fa8', smoothie: '#8d5bff' };
function drawShot(c, s) {
  const p = pos(s.u, s.v), q = s.up ? Z * .8 : Z * .4, y = p[1] - q + Math.min(1, s.s * 2) * Z * .25;
  if (s.k === 'boom') { c.save(); c.translate(p[0], p[1] - Z * .35); c.rotate(s.s * 16); spr(c, 'banana', -Z * .3, -Z * .3, Z * .6, Z * .6); c.restore(); return; }
  c.save(); c.translate(p[0], y); if (s.k === 'fry') { c.rotate(s.s * 14); c.fillStyle = '#b87a10'; rr(c, -11, -4, 22, 8, 2); c.fill(); c.fillStyle = '#ffd957'; rr(c, -10, -3.5, 20, 5, 2); c.fill(); } else { const r = Z * (s.up ? .12 : .1) + 2, col = SHOT[s.k] || '#fff'; if (!low) { c.globalAlpha = .3; c.fillStyle = col; c.beginPath(); c.arc(0, 0, r * 1.9, 0, TAU); c.fill(); c.globalAlpha = 1; } c.fillStyle = '#1a1030'; c.beginPath(); c.arc(0, 0, r + 1.5, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(-r * .3, -r * .35, r * .32, 0, TAU); c.fill(); } c.restore();
}
function drawFx(c, e) {
  const q = e.t / e.l; if (e.k === 'plate') { const p = [A.W / 2, F.y + F.h / 2]; GK.forEach((g, i) => { c.globalAlpha = (1 - q) * .5; c.fillStyle = GROUPS[g][1]; c.beginPath(); c.moveTo(p[0], p[1]); c.arc(p[0], p[1], q * Math.max(F.w, F.h) * .6, i / 5 * TAU + q, (i + 1) / 5 * TAU + q); c.fill(); }); c.globalAlpha = 1; return; }
  if (e.k === 'wave') { for (let i = 0; i < 5; i++) { const p = pos(e.u - i * 13, e.lane + .5), w = sv * .4 * (1 - i * .1); c.globalAlpha = .75 - i * .13; c.fillStyle = ['#e8fbff', '#8fe6ff', '#38bfff', '#1f9ef0', '#1480d8'][i]; c.beginPath(); port ? c.ellipse(p[0], p[1], w, Z * .3, 0, 0, TAU) : c.ellipse(p[0], p[1], Z * .3, w, 0, 0, TAU); c.fill(); } c.globalAlpha = 1; const p = pos(e.u, e.lane + .5); spr(c, 'squirt', p[0] - Z * .55, p[1] - Z * .85 + Math.sin(e.t * 14) * 4, Z * 1.1); return; }
  const p = pos(e.u, e.v); c.globalAlpha = 1 - q;
  if (e.k === 'land') { c.strokeStyle = e.c; c.lineWidth = 4; c.beginPath(); c.ellipse(p[0], p[1] + Z * .28, Z * (.2 + q * .8), Z * (.08 + q * .32), 0, 0, TAU); c.stroke(); }
  if (e.k === 'boom') { const r = e.r * su; c.fillStyle = e.c; c.globalAlpha = (1 - q) * .6; c.beginPath(); c.arc(p[0], p[1], r * (.4 + q * .7), 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 4 * (1 - q) + 1; c.stroke(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.fillStyle = i % 2 ? '#fff' : e.c; c.beginPath(); c.arc(p[0] + Math.cos(a) * r * (.3 + q), p[1] + Math.sin(a) * r * (.3 + q) * .7, 6 * (1 - q), 0, TAU); c.fill(); } }
  if (e.k === 'heal') { c.fillStyle = '#7dff9a'; for (const i of [-1, 0, 1]) { const x = p[0] + i * 12, y = p[1] - Z * .5 - q * 26 - (i ? 0 : 8); c.fillRect(x - 5, y - 1.5, 10, 3); c.fillRect(x - 1.5, y - 5, 3, 10); } } c.globalAlpha = 1;
}
function drawPlots(c) {
  plots.forEach((p, l) => { const q = pos(500, l + .5), w = Math.min(Z * 1.5, sv * .9), h = w * 192 / 230; c.save(); if (p.own >= 0) { c.globalAlpha = .35 + Math.sin(T * 3) * .1; c.fillStyle = p.own ? '#ff4f6e' : '#3fe08a'; c.beginPath(); c.ellipse(q[0], q[1], w * .6, h * .6, 0, 0, TAU); c.fill(); c.globalAlpha = 1; } spr(c, 'plot', q[0] - w / 2, q[1] - h / 2, w, h); c.lineWidth = 5; c.strokeStyle = 'rgba(15,5,30,.5)'; c.beginPath(); c.ellipse(q[0], q[1], w * .52, h * .52, 0, 0, TAU); c.stroke(); if (p.cap) { c.strokeStyle = p.cap > 0 ? '#3fe08a' : '#ff4f6e'; c.beginPath(); c.ellipse(q[0], q[1], w * .52, h * .52, 0, -Math.PI / 2, -Math.PI / 2 + TAU * Math.abs(p.cap)); c.stroke(); } c.restore(); });
}
const laneAt = (x, y) => { const v = port ? (x - F.x) / sv : (y - F.y) / sv, u = port ? 1000 - (y - F.y) / su : (x - F.x) / su; return { lane: clamp(Math.floor(v), 0, 2), u, on: y < tray.y - 4 && y > F.y - 30 }; };
function drawAim(c) {
  if (demo || sel < 0 || ended || !hand[sel]) return; const d = CARDS[hand[sel].k], ok = sides[0].en >= d.cost, hv = drag && drag.moved ? laneAt(drag.x, drag.y) : hover;
  for (let l = 0; l < 3; l++) { const far = d.spell ? 930 : reach(0, l), a = pos(port ? far : 75, l + .13), b = pos(port ? 75 : far, l + .87), on = hv && hv.on ? hv.lane === l : selLane === l; c.globalAlpha = on ? .42 : .2 + Math.sin(T * 5) * .05; c.fillStyle = ok ? '#4dffa8' : '#ffd23f'; rr(c, a[0], a[1], b[0] - a[0], b[1] - a[1], 12); c.fill(); c.globalAlpha = 1; c.lineWidth = on ? 4 : 2; c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.5)'; c.stroke(); }
  if (hv && hv.on && !d.spell) { const u = clamp(hv.u, 90, reach(0, hv.lane)), p = pos(u, hv.lane + .5); c.globalAlpha = .7; spr(c, hand[sel].k, p[0] - Z * .5, p[1] - Z * .72, Z); c.globalAlpha = 1; }
}
function drawCard(c, h, r, i) {
  const d = CARDS[h.k], g = GROUPS[d.g], en = sides[0].en, ok = en >= d.cost, on = sel === i, q = Math.min(1, h.t / .3), y = r.y - (on ? 5 : 0) + (1 - q) * 40; c.save(); c.globalAlpha = q; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = low ? 0 : 10; c.shadowOffsetY = 4; const gr = c.createLinearGradient(0, y, 0, y + r.h); gr.addColorStop(0, g[1]); gr.addColorStop(1, g[2]); c.fillStyle = gr; rr(c, r.x, y, r.w, r.h, 12); c.fill(); c.shadowColor = 'transparent'; c.lineWidth = on ? 4 : 2.5; c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.55)'; c.stroke();
  const s = Math.min(r.w * .92, r.h - 17); c.save(); rr(c, r.x, y, r.w, r.h, 12); c.clip(); c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.ellipse(r.x + r.w / 2, y + r.h * .3, r.w * .55, r.h * .34, 0, 0, TAU); c.fill(); if (!ok) c.filter = low ? 'none' : 'saturate(.35)'; spr(c, h.k, r.x + r.w / 2 - s / 2 + (r.h < 80 ? 8 : 0), y + 2, s, s); c.filter = 'none'; c.fillStyle = 'rgba(20,8,40,.72)'; c.fillRect(r.x, y + r.h - 20, r.w, 20); if (!ok) { c.fillStyle = 'rgba(20,8,40,.5)'; const k = 1 - clamp(en / d.cost, 0, 1); c.fillRect(r.x, y, r.w, (r.h - 20) * k); } c.restore();
  let fs = 13; c.font = '800 13px Nunito,sans-serif'; const tw = c.measureText(d.n).width; if (tw > r.w - 8) fs = 13 * (r.w - 8) / tw; c.font = '800 ' + fs + 'px Nunito,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(d.n, r.x + r.w / 2, y + r.h - 6);
  c.fillStyle = '#1a1030'; c.beginPath(); c.arc(r.x + 13, y + 13, 14, 0, TAU); c.fill(); c.fillStyle = ok ? '#ffd23f' : '#b8a878'; c.beginPath(); c.arc(r.x + 13, y + 13, 11.5, 0, TAU); c.fill(); c.fillStyle = '#1a1030'; c.font = '900 16px Nunito,sans-serif'; c.fillText(d.cost, r.x + 13, y + 18.5); c.restore();
}
function drawHud(c) {
  const s = sides[0], g = c.createLinearGradient(0, tray.y, 0, A.H); g.addColorStop(0, '#39257e'); g.addColorStop(1, '#170c3c'); c.fillStyle = g; c.fillRect(0, tray.y, A.W, tray.h + 2); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, tray.y, A.W, 2);
  const b = tray.bar; c.fillStyle = '#12082e'; rr(c, b.x - 2, b.y - 2, b.w + 4, b.h + 4, 9); c.fill(); const w = b.w / 10; for (let i = 0; i < 10; i++) { const f = clamp(s.en - i, 0, 1); if (f <= 0) break; c.fillStyle = f === 1 ? '#ffd23f' : '#a8842a'; rr(c, b.x + i * w + 1, b.y, Math.max(2, (w - 2) * f), b.h, 4); c.fill(); if (f === 1) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(b.x + i * w + 4, b.y + 2, w - 8, 3); } } 
  hand.forEach((h, i) => drawCard(c, h, tray.cards[i], i)); A.txt('⚡' + Math.floor(s.en), b.x + b.w - 18, b.y + 13, 17, '#fff');
  // the plate: one wedge for each food group
  const p = tray.plate; c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(p.x, p.y + 3, p.r + 2, 0, TAU); c.fill(); c.fillStyle = '#f7f4ff'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); GK.forEach((k, i) => { c.fillStyle = plate[k] ? GROUPS[k][1] : '#cfc8e4'; c.beginPath(); c.moveTo(p.x, p.y); c.arc(p.x, p.y, p.r * .82, i / 5 * TAU - Math.PI / 2 + .04, (i + 1) / 5 * TAU - Math.PI / 2 - .04); c.fill(); const a = (i + .5) / 5 * TAU - Math.PI / 2; c.font = '900 ' + p.r * .3 + 'px Nunito,sans-serif'; c.textAlign = 'center'; c.fillStyle = plate[k] ? '#fff' : '#7a7196'; c.fillText(plate[k] ? '✓' : GROUPS[k][0][0], p.x + Math.cos(a) * p.r * .52, p.y + Math.sin(a) * p.r * .52 + p.r * .1); }); if (boost[0] > 0) { c.strokeStyle = '#ffd23f'; c.lineWidth = 5; c.beginPath(); c.arc(p.x, p.y, p.r, -Math.PI / 2, -Math.PI / 2 + TAU * boost[0] / 7); c.stroke(); }
  const n = tray.next; c.fillStyle = 'rgba(255,255,255,.1)'; rr(c, n.x, n.y, n.s, n.s, 10); c.fill(); if (queue[0]) spr(c, queue[0], n.x + 3, n.y + 3, n.s - 6); A.txt('Next', n.x + n.s / 2, n.y - (port ? -n.s - 11 : 5), 12, '#d9d2f2');
  // top: time and machines
  const x = port ? 12 : A.W / 2, al = port ? 'left' : 'center', t = Math.max(0, Math.ceil(left)); c.fillStyle = 'rgba(20,10,45,.75)'; rr(c, port ? 8 : x - 128, 7, port ? A.W - 124 : 256, 38, 14); c.fill(); const up = k => sides[k].posts.filter(q => q.hp > 0).length, cx = port ? 8 + (A.W - 124) / 2 : x;
  A.txt((t / 60 | 0) + ':' + String(t % 60).padStart(2, '0'), cx, 33, 21, left < 15 || sudden ? '#ff8fa3' : '#fff'); spr(c, 'blender', cx - (port ? 82 : 108), 12, 20); A.txt(up(0), cx - (port ? 50 : 72), 33, 19, '#7dffb8'); spr(c, 'gumball', cx + (port ? 62 : 88), 12, 17); A.txt(up(1), cx + (port ? 50 : 72), 33, 19, '#ff8fa3');
}
function drawTips(c) {
  if (demo || !tip || ended) return; const msg = tip === 1 ? [sel < 0 ? 'Tap a food card' : 'Now tap a line to send it in', ''] : tip === 2 ? ['Stand on the garden plots', 'Each one gives you faster energy'] : ['Play all 5 food groups', 'Fill the plate to power up your team'], y = F.y + F.h * (port ? .3 : .2), w = Math.min(A.W - 30, 350); c.fillStyle = 'rgba(20,10,45,.86)'; rr(c, A.W / 2 - w / 2, y, w, msg[1] ? 62 : 44, 16); c.fill(); c.lineWidth = 2; c.strokeStyle = '#ffd23f'; c.stroke(); A.txt(msg[0], A.W / 2, y + 29, 19, '#ffd23f'); if (msg[1]) A.txt(msg[1], A.W / 2, y + 51, 14.5, '#fff');
  const b = Math.abs(Math.sin(T * 4)) * 10; let q = tip === 1 ? sel < 0 ? tray.cards[Math.max(0, hand.findIndex(h => CARDS[h.k].cost <= sides[0].en && !CARDS[h.k].spell))] : null : null; q = q ? [q.x + q.w / 2, q.y - 12] : tip === 1 ? pos(250, 1.5) : tip === 2 ? [pos(500, .5)[0], pos(500, .5)[1] - Z * .5] : [tray.plate.x, tray.plate.y - tray.plate.r - 4]; c.fillStyle = '#ffd23f'; c.strokeStyle = '#1a1030'; c.lineWidth = 4; c.beginPath(); c.moveTo(q[0], q[1] - b); c.lineTo(q[0] - 15, q[1] - 22 - b); c.lineTo(q[0] + 15, q[1] - 22 - b); c.closePath(); c.stroke(); c.fill();
}
function draw(c, dt) {
  if (A.state === 'home') { update(Math.min(.04, dt)); if (ended && ended.t > 1) A.state === 'home' && setup(); } if (A.state === 'play') { if (dt > .03) slowN++; else if (slowN > 0) slowN -= .5; if (slowN > 70) low = true; }
  if (!bg) paintBg(); c.save(); if (A.shakeV && !A.calm) c.translate((R() - .5) * A.shakeV, (R() - .5) * A.shakeV); if (bg) c.drawImage(bg, 0, 0, A.W, A.H); else { c.fillStyle = '#1b1140'; c.fillRect(0, 0, A.W, A.H); }
  drawPlots(c); drawAim(c); const all = []; for (const s of sides) for (const t of s.posts.concat(s.core)) all.push([pos(t.u, t.v)[1] + (port ? 0 : Z * .1), t]); for (const o of units) all.push([pos(o.u, o.v)[1], o]); all.sort((a, b) => a[0] - b[0]); for (const [, o] of all) o.tw ? drawTower(c, o) : drawUnit(c, o);
  for (const s of shots) drawShot(c, s); for (const e of fx) drawFx(c, e); A.drawFx(); c.restore();
  if (A.state !== 'home') { drawHud(c); if (drag && drag.moved && sel >= 0 && !laneAt(drag.x, drag.y).on) spr(c, hand[sel].k, drag.x - 35, drag.y - 45, 70); drawTips(c); }
  if (banner && !demo) { const q = banner.t, s = q < .2 ? .6 + q * 2 : 1; c.globalAlpha = Math.min(1, (2.1 - q) * 3); const y = F.y + F.h * .44, m = Math.min(36, A.W / 13); A.txt(banner.a, A.W / 2, y, m * s, banner.c); if (banner.b) A.txt(banner.b, A.W / 2, y + m * .8, m * .5, '#fff'); c.globalAlpha = 1; }
}
// ---------------- controls: tap a card then a line, or drag the card onto the field; keys 1–4, arrows, Space ----------------
function ptr(n, x, y, e) {
  if (ended) return; const i = tray.cards.findIndex(r => x >= r.x - 4 && x <= r.x + r.w + 4 && y >= r.y - 12 && y <= r.y + r.h + 4);
  if (n === 'down') { if (i >= 0) { drag = { x, y, x0: x, y0: y, was: sel === i, moved: false }; sel = i; A.sfx('tick'); } else if (sel >= 0) { const q = laneAt(x, y); if (q.on) { selLane = q.lane; if (use(sel, q.lane, q.u)) sel = -1; } } }
  else if (n === 'move') { if (drag) { drag.x = x; drag.y = y; if (Math.hypot(x - drag.x0, y - drag.y0) > 14) drag.moved = true; } hover = e.pointerType === 'touch' ? null : laneAt(x, y); }
  else if (n === 'up' && drag) { const d = drag; drag = null; if (d.moved) { const q = laneAt(x, y); if (q.on && use(sel, q.lane, q.u)) sel = -1; } else if (d.was) sel = -1; }
}
function key(k) { const a = port ? ['left', 'right'] : ['up', 'down']; hover = null; if (k === a[0]) selLane = Math.max(0, selLane - 1); else if (k === a[1]) selLane = Math.min(2, selLane + 1); else if (k === 'act' && sel >= 0 && use(sel, selLane)) sel = -1; }
addEventListener('keydown', e => { if (A.state === 'play' && !e.repeat && /^(Digit|Numpad)[1-4]$/.test(e.code)) { const i = +e.code.slice(-1) - 1; hover = null; sel = sel === i ? -1 : i; A.sfx('tick'); } });

// ---------------- menu ----------------
const CSS = '#af-home .af-card{max-width:600px;padding:16px 20px}.ll-i{display:inline-block;flex:none;background-image:url(sprites/lunch-atlas.webp);background-repeat:no-repeat}.ll-top{display:flex;justify-content:space-between;font-weight:900;color:#ffd23f;margin-top:8px;font-size:15px}.ll-map{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-top:8px}.ll-map button{padding:5px 2px;border-radius:13px;font-weight:900;font-size:17px;line-height:1.1;min-height:48px;border:2px solid transparent!important}.ll-map small{display:block;font-size:12px;letter-spacing:1px;color:#ffd23f}.ll-map u,.ll-st u{text-decoration:none;color:rgba(255,255,255,.22)}.ll-map button:disabled{opacity:.4;cursor:default}.ll-map .sel{border-color:#ffd23f!important;box-shadow:0 0 14px rgba(255,210,63,.5)}.p0{background:#2c8a45}.p1{background:#1f7f95}.p2{background:#b5672a}.p3{background:#7a3fc0}.ll-foe{display:flex;align-items:center;gap:10px;margin-top:8px;padding:8px 12px;border-radius:16px;background:rgba(255,255,255,.07);text-align:left}.ll-foe>span:first-child{flex:1;font-size:13.5px;color:#d9d2f2;line-height:1.3}.ll-foe b{display:block;color:#fff;font-size:17px}.ll-foe em{font-style:normal;display:flex;flex-wrap:nowrap}.ll-foe em .ll-i+.ll-i{margin-left:-9px}.ll-deck{display:flex;justify-content:center;gap:3px;margin-top:8px}.ll-tools{display:flex;gap:8px;margin-top:8px}.ll-tools button{flex:1;padding:10px;border-radius:13px;background:#33236f;font-weight:800;font-size:15px}.ll-tools .sel{box-shadow:0 0 0 3px #ffd23f}#af-home .go{margin-top:10px;padding:12px}#af-home .af-card>p{font-size:13.5px;margin-top:6px}' +
  '.ll-all{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin-top:8px}.ll-all button{position:relative;padding:2px 0 4px;border-radius:12px;font-weight:800;font-size:11.5px;border:2px solid transparent!important}.ll-all button.in{border-color:#fff!important}.ll-all button.on{box-shadow:0 0 0 3px #ffd23f}.ll-all button:disabled{filter:grayscale(1) brightness(.5);cursor:default}.ll-all .lv{position:absolute;top:3px;right:5px;font-size:11px;text-shadow:0 1px 2px #000}.ll-info{display:flex;gap:12px;align-items:center;text-align:left;margin-top:8px;padding:10px;border-radius:16px;background:rgba(255,255,255,.07);font-size:13.5px;line-height:1.35;color:#d9d2f2}.ll-info b{color:#fff;font-size:17px}.ll-info i+div{flex:1}.ll-info .fx{color:#9ff0c4}.ll-warn{color:#ffd23f!important;font-weight:800}.ll-res{display:flex;justify-content:center;gap:18px;margin-top:8px;font-weight:900;font-size:20px;color:#ffd23f}.ll-new{display:flex;gap:12px;align-items:center;text-align:left;margin-top:10px;padding:8px 12px;border-radius:16px;background:linear-gradient(120deg,#7a3fc0,#2c8a75);font-size:14px;line-height:1.35}.ll-new.dim{background:rgba(255,255,255,.07)}.ll-new b{display:block;font-size:17px;color:#ffd23f}' +
  '@media(max-width:520px){.ll-all{grid-template-columns:repeat(4,1fr)}}@media(max-height:480px) and (min-width:560px){.ll-map button{min-height:36px;font-size:14px}#af-home .af-card{max-width:680px}.ll-deck,.ll-foe small{display:none}}';
let view = 'map', cur = 'apple';
function menu() {
  if (!document.getElementById('ll-css')) { const s = document.createElement('style'); s.id = 'll-css'; s.textContent = CSS; document.head.appendChild(s); }
  const st = stars(), b = beat(), id = chosen(), L = id === 'daily' ? daily() : STAGES[id], d = deck(), o = owned(), coins = get('coins', 0), n = Object.keys(st).reduce((a, k) => a + (k === 'daily' ? 0 : st[k]), 0);
  const top = '<div class="ll-top"><span>★ ' + n + ' / 36</span><span>🪙 ' + coins + '</span></div>';
  if (view === 'cards') { const k = cur, q = CARDS[k], g = GROUPS[q.g], own = o.includes(k), l = level(k), inD = d.includes(k), miss = GK.filter(x => !d.some(y => CARDS[y].g === x)), won = STAGES.findIndex(s => s.win === k), dr = draft || d;
    return top + '<div class="ll-all">' + Object.keys(CARDS).map(x => '<button data-c="' + x + '" style="background:linear-gradient(' + GROUPS[CARDS[x].g][1] + ',' + GROUPS[CARDS[x].g][2] + ')" class="' + (dr.includes(x) ? 'in ' : '') + (x === k ? 'on' : '') + '">' + (o.includes(x) ? '' : '<span style="position:absolute;inset:0;border-radius:10px;background:rgba(15,6,35,.72);z-index:1;display:grid;place-items:center">🔒</span>') + icon(x, 46) + '<span class="lv">' + (level(x) > 1 ? 'Lv ' + level(x) : '') + '</span><br>' + CARDS[x].n + '</button>').join('') + '</div>' +
      '<div class="ll-info">' + icon(k, 76) + '<div><b>' + q.n + '</b> · <span style="color:' + g[1] + '">' + g[0] + '</span> · ⚡' + q.cost + ' · Level ' + l + '<br>' + q.t + '<br><span class="fx">💡 ' + q.f + '</span></div></div>' +
      (own ? '<div class="ll-tools"><button data-d="' + k + '">' + (dr.includes(k) ? '− Take out of deck' : '+ Put in deck') + '</button><button data-u="' + k + '"' + (l >= MAXLV || coins < upCost(l) ? ' disabled style="opacity:.5"' : ' style="background:#1f8a55"') + '>' + (l >= MAXLV ? 'Max level' : '⬆ Power up · 🪙 ' + upCost(l)) + '</button></div>' : '<p>Beat <b>' + STAGES[won].n + '</b> (stage ' + (won + 1) + ') to win this card.</p>') +
      '<p class="' + (dr.length !== DECK || miss.length ? 'll-warn' : '') + '">' + (dr.length !== DECK ? 'Your deck has ' + dr.length + ' of ' + DECK + ' cards. ' + (dr.length < DECK ? 'Add ' + (DECK - dr.length) + ' more to use it.' : '') : miss.length ? 'No ' + miss.map(x => GROUPS[x][0].toLowerCase()).join(' or ') + ' card, so you can\'t make a Balanced Plate.' : 'Deck ready. Cards with a white edge are in it.') + '</p><div class="ll-tools"><button data-v="map">← Back to the map</button></div>'; }
  const done = get('dailyWon', 0) === day();
  return top + '<div class="ll-map">' + STAGES.map((s, i) => '<button data-s="' + i + '" class="p' + s.p + (id === i ? ' sel' : '') + '"' + (i > b ? ' disabled aria-label="Stage ' + (i + 1) + ' locked"' : '') + '>' + (i > b ? '🔒' : (s.boss ? '👑' : '') + (i + 1)) + '<small>' + '★'.repeat(st[i] || 0) + '<u>' + '★'.repeat(3 - (st[i] || 0)) + '</u></small></button>').join('') + '</div>' +
    '<div class="ll-foe"><span><b>' + L.n + '</b>' + PLACES[L.p][0] + (L.daily ? ' · ' + (done ? 'Bonus won. New one tomorrow' : 'First win: 🪙 +100') : L.win && !st[id] ? ' · Win the <b style="display:inline;font-size:14px;color:#ffd23f">' + CARDS[L.win].n + '</b> card' : '') + '</span><em>' + L.cast.slice(0, 4).concat(L.boss ? 'king' : []).map(k => icon(k, 44)).join('') + '</em></div>' +
    '<div class="ll-deck">' + d.map(k => icon(k, 42)).join('') + '</div><div class="ll-tools"><button data-v="cards">🃏 My cards' + (get('fresh', 0) ? ' · New!' : d.some(k => level(k) < MAXLV && coins >= upCost(level(k))) ? ' · ⬆' : '') + '</button><button data-s="daily" class="' + (id === 'daily' ? 'sel' : '') + '">📅 Daily Special' + (done ? ' ✓' : '') + '</button></div>';
}
let draft = null;
function click(b) {
  const D = b.dataset; if (D.s !== undefined) { put('stage', D.s === 'daily' ? D.s : +D.s); bg = null; } else if (D.v) { view = D.v; draft = null; if (get('fresh', 0)) { cur = get('fresh', 0); put('fresh', 0); } } else if (D.c) cur = D.c;
  else if (D.d) { draft = (draft || deck()).slice(); const i = draft.indexOf(D.d); if (i >= 0) draft.splice(i, 1); else if (draft.length < DECK) draft.push(D.d); else { A.sfx('no'); return alertFull(); } if (draft.length === DECK) { put('deck', draft); draft = null; } }
  else if (D.u) { const l = level(D.u), c = get('coins', 0); if (l < MAXLV && c >= upCost(l)) { put('coins', c - upCost(l)); const v = get('lv', {}); v[D.u] = l + 1; put('lv', v); A.audio(); A.sfx('up'); } } else return;
  const y = A.root.querySelector('#af-home').scrollTop; A.home(); A.root.querySelector('#af-home').scrollTop = y;
}
const alertFull = () => { const p = [...A.root.querySelectorAll('#af-home p')].find(q => /deck/i.test(q.textContent)); if (p) { p.className = 'll-warn'; p.textContent = 'Your deck is full. Take a card out first.'; } };

// ---------------- the game shell ----------------
const A = AF({
  key: 'lunch_legends', title: 'Lunch Line Legends', cap: 10000, medals: [1200, 3000, 5200, 8000],
  sub: 'Lead real food against the junk food gang.', how: 'Tap a card, then a line (or drag it there). Keys: <b>1–4</b>, arrows, Space. Knock out the vending machine!',
  facts: Object.values(CARDS).map(q => q.f).concat('A balanced plate has fruits, vegetables, grains, protein and dairy. Fill half of it with fruits and veggies.'),
  music: { chords: [3, 8, 1, 10], scale: [0, 3, 5, 7, 10], step: .135, kick: 4 }, menu, click, ptr, update, draw, key_: key,
  resize() { layout(); bg = null; }, reset() { demo = true; setup(); if (A.W) layout(); }, begin() { demo = false; view = 'map'; draft = null; setup(); if (!tip) say(S.n, 'Knock out the vending machine!', '#ffd23f'); }
});
// ---------------- test hook: computer vs computer (sk = player skill 0–1, lv = card level) ----------------
window.__lunch = { A, CARDS, STAGES, get s() { return { T, left, units, sides, plots, hand, ended, demo, plate, low }; }, set(o) { if (o.auto !== undefined) auto = o.auto; if (o.sel !== undefined) sel = o.sel; }, fast(n) { const h = A.headless; A.headless = true; for (let i = 0; i < n && !ended; i++) update(1 / 30); A.headless = h; },
  sim(stage, sk, lv, dk) { const g = A.store.get; A.store.get = (k, d) => k === 'lunch_stage' ? stage : k === 'lunch_stars' ? Object.fromEntries([...Array(stage).keys()].map(i => [i, 1])) : k === 'lunch_lv' ? Object.fromEntries(Object.keys(CARDS).map(c => [c, lv || 1])) : k === 'lunch_deck' && dk ? dk : g.call(A.store, k, d); A.headless = true; demo = false; setup(); auto = sk; A.state = 'play'; let t = 0; while (!(ended && ended.res) && t < 260) { update(1 / 30); t += 1 / 30; } const r = ended && ended.res; A.headless = false; auto = null; A.store.get = g; return r || { timeout: 1 }; } };
A.go();
let nl = 0; const ok = () => { if (++nl < 2) return; artReady = true; bg = null; }; ATL.onload = FLR.onload = ok; ATL.src = 'sprites/lunch-atlas.webp'; FLR.src = 'sprites/lunch-floors.webp';
})();
