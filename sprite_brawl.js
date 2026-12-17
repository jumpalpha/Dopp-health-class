// sprite_brawl.js — Sprite Brawl (page: sprite_brawl.html), added 2026-12-17.
// A top-down team brawler inspired by fast mobile arena games: short 2–3 minute matches, 5 brawlers with one attack
// and a charged Super, ammo that reloads, bushes to hide in, and computer teammates/opponents.
// Modes: Vitamin Grab (3 vs 3, hold 10 vitamins for 15 seconds) and Showdown (6 brawlers, last one standing, smog closes in).
// Trophies (saved on this device) unlock brawlers. Uses arcade_full.js for menus, sound, quiz between rounds and leaderboard posts.
(function () {
'use strict';
const TAU = Math.PI * 2, R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, TS = 56, INK = '#1A1030';
const lerp = (a, b, t) => a + (b - a) * t, ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x), dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

// ---------------- brawlers ----------------
const HEROES = {
  squirt: { name: 'Squirt', role: 'Water Blaster', col: '#38BFFF', dk: '#1667b0', hp: 3200, spd: 215, range: 500, reload: 1.15, need: 3400, sRange: 560, unlock: 0, bs: 950,
    text: 'Double splash shots. Super: a Tidal Wave that knocks everyone back.', fact: 'Your brain is about 75% water. Even a little dehydration makes it harder to focus.' },
  broc: { name: 'Broc', role: 'Tank', col: '#3cc45a', dk: '#1d7a34', hp: 5600, spd: 200, range: 290, reload: 1.45, need: 3800, sRange: 330, unlock: 0, bs: 820,
    text: 'Huge health, close-range veggie blast. Super: a charge that smashes walls.', fact: 'Teens need about 2½ to 3 cups of vegetables a day. Most get less than half that.' },
  pulse: { name: 'Pulse', role: 'Speedster', col: '#ff5c8a', dk: '#b02550', hp: 3400, spd: 248, range: 400, reload: 1.0, need: 3000, sRange: 300, unlock: 30, bs: 900,
    text: 'Fastest runner, triple heart shots. Super: Adrenaline — speed boost and heals the team.', fact: 'Cardio makes your heart stronger, so it pumps more blood with every beat.' },
  melon: { name: 'Melon', role: 'Thrower', col: '#36b56f', dk: '#1a6b40', hp: 2900, spd: 205, range: 430, reload: 1.4, need: 3200, sRange: 480, unlock: 80, lob: 1,
    text: 'Lobs watermelons over walls. Super: a Mega Melon that blows walls apart.', fact: 'Watermelon is about 92% water, so it counts toward staying hydrated.' },
  zen: { name: 'Zen', role: 'Sniper + Healer', col: '#a77bff', dk: '#5a35b8', hp: 2700, spd: 205, range: 680, reload: 1.8, need: 2900, sRange: 500, unlock: 150, bs: 1350,
    text: 'Long-range sleep darts. Super: a Calm Zone that heals friends and slows enemies.', fact: 'Most teens need 8 to 10 hours of sleep. Sleep is when your body repairs muscle.' }
};
const ORDER = ['squirt', 'broc', 'pulse', 'melon', 'zen'];
const VIT = [['A', '#ff9f1c'], ['B', '#ffd23f'], ['C', '#ff5c8a'], ['D', '#38BFFF'], ['E', '#00E5A0'], ['K', '#a77bff']];
const NAMES_RED = ['Soda Pop', 'Chip', 'Fry Guy', 'Donut', 'Sugar Rush', 'Couch Potato', 'Junk Jr.', 'Greasy'];
const NAMES_BLUE = ['Ace', 'Nova', 'Kit', 'Juno', 'Rio', 'Sky', 'Max', 'Bean'];

// ---------------- maps ----------------
// Vitamin Grab maps: top half (rows 0–12, red side) + middle row; the bottom half is the top half turned around (blue side).
const GRAB_MAPS = [
  { name: 'Snack Mine', floor: ['#f6cf86', '#eec077'], wall: ['#e39a55', '#b86a2e'], top: [
    '##....***.***....##',
    '#.................#',
    '#.....R..R..R.....#',
    '#.................#',
    '#..###.......###..#',
    '#..*...........*..#',
    '#..*..##...##..*..#',
    '#**...*.....*...**#',
    '#**...*.....*...**#',
    '#.....~~...~~.....#',
    '#..##.........##..#',
    '#..**..#...#..**..#',
    '#..**..#...#..**..#'], mid: '#.......*M*.......#' },
  { name: 'Veggie Garden', floor: ['#9ad66f', '#8ccb62'], wall: ['#b3a3e0', '#7a68b5'], top: [
    '#*******...*******#',
    '#*****.......*****#',
    '#.....R..R..R.....#',
    '#.................#',
    '#...##.......##...#',
    '#.................#',
    '#***..#.....#..***#',
    '#***..#.....#..***#',
    '#.....#..*..#.....#',
    '#.........*.......#',
    '#..~~~.......~~~..#',
    '#.....**...**.....#',
    '#.....**...**.....#'], mid: '#..#....*M*....#..#' },
  { name: 'Splash Park', floor: ['#86e0d6', '#77d3c9'], wall: ['#f4efe0', '#c2b79a'], top: [
    '###....*****....###',
    '#.................#',
    '#.....R..R..R.....#',
    '#..~~.........~~..#',
    '#..~~...###...~~..#',
    '#.................#',
    '#*..##.......##..*#',
    '#**.............**#',
    '#**..~~~...~~~..**#',
    '#.................#',
    '#...#..**.**..#...#',
    '#...#..**.**..#...#',
    '#.................#'], mid: '#~~.....*M*.....~~#' }
];
// Showdown: one quarter (13×13, last row/column = the center lines), mirrored four ways into 25×25.
const SD_MAP = { name: 'Rumble Ranch', floor: ['#f2d08f', '#e8c37f'], wall: ['#d98c4f', '#a45a26'], q: [
  '.....***.....',
  '.b...***..b..',
  '..##.....##..',
  '..#..b.......',
  '*.....**..~~.',
  '**.b..**..~~.',
  '*....#...b...',
  '...b.#..***..',
  '.##.....***..',
  '.......b.....',
  '..b.##.......',
  '.....#..*....',
  '..*......b...'] };

// ---------------- state ----------------
let decals = [], M, W_, H_, grid, boxHP, units, me, shots, lobs, zones, vits, cubes, feed, T, mode, banner, ended, res, cam, mineT, lead, cd, smogStart, fields, fieldT, mouse, stick, aimStick, lastMouse, rankLeft;
const store = () => A.store;
const trophies = () => store().get('brawl_trophies', 0);
const pickHero = () => { const h = store().get('brawl_hero', 'squirt'); return HEROES[h] && trophies() >= HEROES[h].unlock ? h : 'squirt'; };
const pickMode = () => store().get('brawl_mode', 'grab');

function buildMap() {
  if (mode === 'grab') {
    M = GRAB_MAPS[(store().get('brawl_map', 0)) % GRAB_MAPS.length];
    const top = M.top, rows = top.concat([M.mid]);
    for (let r = top.length - 1; r >= 0; r--) rows.push(top[r].split('').reverse().join('').replace(/R/g, 'B'));
    rows.forEach(r => { if (r.length !== 19) throw new Error('map row ' + r); });
    grid = rows.map(r => r.split(''));
  } else {
    M = SD_MAP; const n = 25; grid = [];
    for (let r = 0; r < n; r++) { grid.push([]); for (let c = 0; c < n; c++) grid[r].push(M.q[Math.min(r, n - 1 - r)][Math.min(c, n - 1 - c)]); }
  }
  H_ = grid.length; W_ = grid[0].length; boxHP = {};
  for (let r = 0; r < H_; r++) for (let c = 0; c < W_; c++) if (grid[r][c] === 'b') boxHP[r * W_ + c] = 2600;
}
const tile = (c, r) => (r < 0 || c < 0 || r >= H_ || c >= W_) ? '#' : grid[r][c];
const solidMove = (c, r) => { const t = tile(c, r); return t === '#' || t === '~' || t === 'b'; };
const solidShot = (c, r) => { const t = tile(c, r); return t === '#' || t === 'b'; };
const tx = x => Math.floor(x / TS), ty = y => Math.floor(y / TS);
const inBush = u => tile(tx(u.x), ty(u.y)) === '*';

function lineClear(x0, y0, x1, y1, ignore) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 14);
  for (let i = 1; i < n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n), c = tx(x), r = ty(y); if (solidShot(c, r) && (ignore === undefined || ignore !== r * W_ + c)) return false; }
  return true;
}
function moveCircle(u, dx, dy) {
  const ox = u.x, oy = u.y;
  u.x += dx; u.y += dy;
  for (let k = 0; k < 2; k++) {
    const c0 = tx(u.x - u.r), c1 = tx(u.x + u.r), r0 = ty(u.y - u.r), r1 = ty(u.y + u.r);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (!solidMove(c, r)) continue;
      const px = clamp(u.x, c * TS, c * TS + TS), py = clamp(u.y, r * TS, r * TS + TS), ex = u.x - px, ey = u.y - py, d = Math.hypot(ex, ey);
      if (d < u.r) { if (d > .001) { u.x += ex / d * (u.r - d); u.y += ey / d * (u.r - d); } else { u.x = ox; u.y = oy; } }
    }
  }
}

// ---------------- units ----------------
function makeUnit(h, team, x, y, name, isMe) {
  const H = HEROES[h];
  return { h, H, team, x, y, sx: x, sy: y, r: h === 'broc' ? 25 : 22, hp: H.hp, max: H.hp, ammo: 3, cd: 0, sup: 0, alive: true, resp: 0, face: team === 'red' ? Math.PI / 2 : -Math.PI / 2,
    name, me: !!isMe, carry: 0, kos: 0, got: 0, lastCombat: -9, lastShot: -9, inv: 1.5, power: 0, fast: 0, slow: 0, dash: null, queue: null, walk: 0, vx: 0, vy: 0, hit: 0, bot: isMe ? null : newBrain() };
}
function newBrain() { return { think: R() * .3, fireT: .6 + R(), strafe: R() < .5 ? 1 : -1, strafeT: 1, goal: null, tgt: null, lane: (R() * 3 | 0) - 1, sk: skill() }; }
const skill = () => clamp(.5 + Math.min(trophies(), 300) / 300 * .42, .5, .92);
const foes = u => units.filter(o => o.alive && o.team !== u.team);
function seenBy(team, u) {
  if (u.team === team || !inBush(u) || T - u.lastShot < .7) return true;
  for (const o of units) if (o.alive && o.team === team && Math.hypot(o.x - u.x, o.y - u.y) < 130) return true;
  return false;
}
const pmul = u => 1 + .12 * u.power;

function damage(t, d, owner, kx, ky) {
  if (!t.alive || t.inv > 0) return;
  d = Math.round(d * (owner ? pmul(owner) * (mode === 'sd' ? .62 : 1) : 1));
  t.hp -= d; t.hit = .12; t.lastCombat = T;
  if (kx || ky) { t.kbx = kx; t.kby = ky; }
  if (owner) { owner.lastCombat = T; if (owner.sup < 1) owner.sup = Math.min(1, owner.sup + d / owner.H.need); }
  if (!A.headless) A.pop(d, t.x + (R() - .5) * 16, t.y - t.r - 18, t === me ? '#ff8fa3' : '#fff', 15);
  if (t.hp <= 0) die(t, owner);
}
function heal(t, n, src) {
  if (!t.alive || t.hp >= t.max) return;
  const v = Math.min(n, t.max - t.hp); t.hp += v; if (src && src.sup < 1) src.sup = Math.min(1, src.sup + v / 2 / src.H.need);
  if (!A.headless && v > 60) A.pop('+' + Math.round(v), t.x, t.y - t.r - 18, '#7dff9a', 14);
}
function die(t, owner) {
  t.alive = false; t.hp = 0; t.resp = 3.5;
  if (owner && owner !== t) owner.kos++;
  A.puff(t.x, t.y, 26, [t.H.col, '#fff', '#ffd23f'], 260, 6); zones.push({ x: t.x, y: t.y, r: 70, t: .6, full: .6, kind: 'ko', col: '#fff' }, { x: t.x, y: t.y, r: 60, t: .25, full: .25, kind: 'flash' }); decals.push({ x: t.x, y: t.y, r: 26, t: 8, col: t.H.col }); if (!A.headless) A.pop('KO!', t.x, t.y - 40, '#ffd23f', 24); A.shakeV = Math.max(A.shakeV, t === me ? 14 : 5); A.noise(.25, .12, 300);
  feed.push({ text: (owner ? owner.name : 'The smog') + '  ✖  ' + t.name, col: owner && owner.team === me.team ? '#7fd3ff' : '#ff8fa3', t: 4 });
  if (feed.length > 4) feed.shift(); if (A.headless) (window.__blog = window.__blog || []).push(Math.round(T) + 's ' + (owner ? owner.name + '(' + owner.h + ')' : 'smog') + ' > ' + t.name + '(' + t.h + ')');
  if (mode === 'grab') {
    for (let i = 0; i < t.carry; i++) dropVit(t.x, t.y, 70 + R() * 120);
    t.carry = 0;
  } else {
    const n = 1 + Math.floor(t.power / 2); for (let i = 0; i < n; i++) cubes.push({ x: t.x + (R() - .5) * 40, y: t.y + (R() - .5) * 40, age: 0 });
    const left = units.filter(o => o.alive).length; t.rank = left + 1;
    if (t === me) finish(false, false, t.rank);
    else if (left === 1 && me.alive) finish(true, false, 1);
  }
}
function dropVit(x, y, sp) { const a = R() * TAU; vits.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, k: R() * VIT.length | 0 }); }

// ---------------- attacks ----------------
function shot(u, a, o) {
  shots.push(Object.assign({ x: u.x + Math.cos(a) * (u.r - 4), y: u.y + Math.sin(a) * (u.r - 4), vx: Math.cos(a) * o.sp, vy: Math.sin(a) * o.sp, left: o.range, owner: u, team: u.team, a, hitSet: o.pierce ? new Set() : null }, o));
}
const FIRE = {
  squirt(u, a) { shot(u, a, { sp: 950, range: 500, r: 9, d: 460, kind: 'drop' }); u.queue = { t: .1, a: a + (R() - .5) * .05 }; A.tone(760, .07, 'sine', .04, 1200); },
  broc(u, a) { for (let i = -2; i <= 2; i++) shot(u, a + i * .15, { sp: 820 + R() * 60, range: 290, r: 8, d: 330, kind: 'leaf' }); A.noise(.08, .08, 700); },
  pulse(u, a) { for (let i = -1; i <= 1; i++) shot(u, a + i * .11, { sp: 900, range: 400, r: 9, d: 370, kind: 'heart' }); A.tone(880, .06, 'square', .03, 1320); },
  melon(u, a, d) { d = clamp(d || 300, 110, 430); lobs.push({ x0: u.x, y0: u.y, x1: u.x + Math.cos(a) * d, y1: u.y + Math.sin(a) * d, t: 0, dur: .7, r: 78, d: 1150, owner: u, team: u.team }); A.tone(300, .15, 'triangle', .05, 500); },
  zen(u, a) { shot(u, a, { sp: 1350, range: 680, r: 7, d: 1500, kind: 'dart' }); A.tone(1200, .1, 'sine', .04, 500); }
};
const SUPER = {
  squirt(u, a) { shot(u, a, { sp: 700, range: 560, r: 36, d: 1300, kind: 'wave', pierce: 1, kb: 420 }); A.noise(.4, .12, 500); },
  broc(u, a) { u.dash = { vx: Math.cos(a) * 1050, vy: Math.sin(a) * 1050, t: .32, hit: new Set() }; u.inv = Math.max(u.inv, .32); A.noise(.3, .14, 200); },
  pulse(u) { u.fast = 3.5; for (const o of units) if (o.alive && o.team === u.team && Math.hypot(o.x - u.x, o.y - u.y) < 300) heal(o, 1400, u); zones.push({ x: u.x, y: u.y, r: 300, t: .5, full: .5, kind: 'ring', col: '#ff5c8a' }); A.sfx('up'); },
  melon(u, a, d) { d = clamp(d || 350, 120, 480); lobs.push({ x0: u.x, y0: u.y, x1: u.x + Math.cos(a) * d, y1: u.y + Math.sin(a) * d, t: 0, dur: .9, r: 150, d: 2200, owner: u, team: u.team, big: 1 }); A.tone(200, .3, 'triangle', .07, 400); },
  zen(u, a, d) { d = clamp(d === undefined ? 0 : d, 0, 500); zones.push({ x: u.x + Math.cos(a) * d, y: u.y + Math.sin(a) * d, r: 150, t: 4.5, full: 4.5, kind: 'calm', owner: u, team: u.team }); A.tone(330, .6, 'sine', .07, 165); }
};
function tryFire(u, a, d) {
  if (!u.alive || u.ammo < 1 || u.cd > 0 || u.dash) return false;
  u.ammo -= 1; u.cd = .26; u.lastShot = T; u.face = a; u.recoil = .1; u.flash = .07; FIRE[u.h](u, a, d); return true;
}
function trySuper(u, a, d) {
  if (!u.alive || u.sup < 1 || u.dash) return false;
  u.sup = 0; u.lastShot = T; u.face = a; SUPER[u.h](u, a, d);
  if (!A.headless) A.pop('SUPER!', u.x, u.y - 50, '#ffd23f', 18);
  return true;
}
function autoTarget(u, range) {
  let best = null, bd = range * range;
  for (const o of foes(u)) { if (!seenBy(u.team, o)) continue; const d = (o.x - u.x) ** 2 + (o.y - u.y) ** 2; if (d < bd && (u.H.lob || lineClear(u.x, u.y, o.x, o.y))) { bd = d; best = o; } }
  if (!best && mode === 'sd') { for (const k in boxHP) { const c = k % W_, r = k / W_ | 0, x = c * TS + TS / 2, y = r * TS + TS / 2, d = (x - u.x) ** 2 + (y - u.y) ** 2; if (d < bd && (u.H.lob || lineClear(u.x, u.y, x, y, +k))) { bd = d; best = { x, y, box: +k }; } } }
  return best;
}
function hitBox(k, d, owner) {
  if (boxHP[k] === undefined) return;
  boxHP[k] -= d * (owner ? pmul(owner) : 1); if (owner && owner.sup < 1) owner.sup = Math.min(1, owner.sup + d / owner.H.need * .5);
  if (boxHP[k] <= 0) { delete boxHP[k]; mapDirty = true; const c = k % W_, r = k / W_ | 0; grid[r][c] = '.'; cubes.push({ x: c * TS + TS / 2, y: r * TS + TS / 2, age: 0 }); A.puff(c * TS + TS / 2, r * TS + TS / 2, 18, ['#c98a4b', '#7dff9a'], 220, 6); A.noise(.15, .1, 400); fields = {}; }
}
function breakAround(x, y, rad) {
  let any = false;
  for (let r = ty(y - rad); r <= ty(y + rad); r++) for (let c = tx(x - rad); c <= tx(x + rad); c++) {
    if (r <= 0 || c <= 0 || r >= H_ - 1 || c >= W_ - 1) continue;
    const t = tile(c, r); if (t !== '#' && t !== 'b') continue;
    if (Math.hypot(c * TS + TS / 2 - x, r * TS + TS / 2 - y) > rad + TS * .35) continue;
    if (t === 'b') hitBox(r * W_ + c, 99999); else { grid[r][c] = '.'; A.puff(c * TS + TS / 2, r * TS + TS / 2, 8, M.wall, 200, 6); }
    any = true;
  }
  if (any) { fields = {}; mapDirty = true; }
}

// ---------------- path finding (breadth-first flow fields) ----------------
function field(c, r) {
  c = clamp(c, 0, W_ - 1); r = clamp(r, 0, H_ - 1);
  const key = r * W_ + c; if (fields[key]) return fields[key];
  const D = new Int16Array(W_ * H_).fill(-1), q = [key]; D[key] = 0;
  for (let i = 0; i < q.length; i++) { const k = q[i], kc = k % W_, kr = k / W_ | 0;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nc = kc + dc, nr = kr + dr; if (nc < 0 || nr < 0 || nc >= W_ || nr >= H_) continue; const n = nr * W_ + nc; if (D[n] >= 0 || solidMove(nc, nr)) continue; D[n] = D[k] + 1; q.push(n); } }
  return (fields[key] = D);
}
function stepToward(u, gx, gy) {
  if (lineClear(u.x, u.y, gx, gy) && clearWalk(u, gx, gy)) { const d = Math.hypot(gx - u.x, gy - u.y) || 1; return [(gx - u.x) / d, (gy - u.y) / d]; }
  const D = field(tx(gx), ty(gy)), c = tx(u.x), r = ty(u.y); let best = null, bv = D[r * W_ + c] >= 0 ? D[r * W_ + c] : 9999;
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const nc = c + dc, nr = r + dr; if (nc < 0 || nr < 0 || nc >= W_ || nr >= H_) continue;
    if (dc && dr && (solidMove(c + dc, r) || solidMove(c, r + dr))) continue;
    const v = D[nr * W_ + nc]; if (v >= 0 && v < bv) { bv = v; best = [nc, nr]; }
  }
  if (!best) { const d = Math.hypot(gx - u.x, gy - u.y) || 1; return [(gx - u.x) / d, (gy - u.y) / d]; }
  const px = best[0] * TS + TS / 2, py = best[1] * TS + TS / 2, d = Math.hypot(px - u.x, py - u.y) || 1;
  return [(px - u.x) / d, (py - u.y) / d];
}
function clearWalk(u, gx, gy) { const d = Math.hypot(gx - u.x, gy - u.y), n = Math.ceil(d / 20); for (let i = 1; i <= n; i++) { const x = lerp(u.x, gx, i / n), y = lerp(u.y, gy, i / n); for (const [ox, oy] of [[u.r, 0], [-u.r, 0], [0, u.r], [0, -u.r]]) if (solidMove(tx(x + ox * .9), ty(y + oy * .9))) return false; } return true; }

// ---------------- computer brawlers ----------------
const safeHalf = () => mode !== 'sd' ? 1e9 : T < smogStart ? W_ * TS / 2 + 10 : Math.max(TS * 2.2, W_ * TS / 2 - (T - smogStart) * 3.6);
const inSafe = (x, y) => { const h = safeHalf(), c = W_ * TS / 2; return Math.abs(x - c) < h && Math.abs(y - c) < h; };
function brain(u, dt) {
  const b = u.bot, H = u.H;
  b.think -= dt; b.fireT -= dt; b.strafeT -= dt;
  if (b.strafeT <= 0) { b.strafeT = .7 + R() * 1.1; if (R() < .6) b.strafe *= -1; }
  if (b.think <= 0) {
    b.think = .18 + R() * .12;
    let tgt = null, td = mode === 'sd' ? (T < 20 ? 200 : 320 + H.range * .15) : 560 + H.range * .3;
    for (const o of foes(u)) { if (!seenBy(u.team, o)) continue; const d = dist(u, o); if (d < td && (d < 250 || H.lob || lineClear(u.x, u.y, o.x, o.y))) { td = d; tgt = o; } }
    b.tgt = tgt; b.goal = null; b.mode = tgt ? 'fight' : 'go';
    const lowHp = u.hp < u.max * (mode === 'sd' ? .45 : .33);
    if (mode === 'grab') {
      const mine = { x: 9.5 * TS, y: 13.5 * TS }, home = { x: u.sx, y: u.sy }, mineN = units.filter(o => o.team === u.team).reduce((s, o) => s + o.carry, 0), theirs = units.filter(o => o.team !== u.team).reduce((s, o) => s + o.carry, 0);
      let near = null, nd = 1e9; for (const v of vits) { const d = Math.hypot(v.x - u.x, v.y - u.y); if (d < nd) { nd = d; near = v; } }
      if ((u.carry >= 3 && lowHp) || (lead === u.team && u.carry >= 2 && (lowHp || mineN >= 10))) { b.goal = home; b.mode = tgt && dist(u, tgt) < H.range ? 'kite' : 'go'; }
      else if (lowHp && tgt) { b.goal = home; b.mode = 'kite'; }
      else if (lead && lead !== u.team && theirs >= 10) { const rich = units.filter(o => o.alive && o.team !== u.team && seenBy(u.team, o)).sort((p, q) => q.carry - p.carry)[0]; if (rich) { b.tgt = rich; b.mode = 'fight'; } else b.goal = mine; }
      else if (near && nd < (tgt ? 260 : 900)) { b.goal = near; b.mode = 'go'; }
      else if (!tgt) b.goal = { x: mine.x + b.lane * TS * 3.5, y: mine.y + (u.team === 'blue' ? 1 : -1) * TS * 1.5 };
    } else {
      const c = W_ * TS / 2;
      if (!inSafe(u.x, u.y) || (T > smogStart && !inSafe(u.x + (c - u.x) * .25, u.y + (c - u.y) * .25))) { b.goal = { x: c + (R() - .5) * 60, y: c + (R() - .5) * 60 }; if (!tgt || dist(u, tgt) > H.range) b.mode = 'go'; }
      else if (lowHp && tgt) { const a = ang(tgt, u); b.goal = { x: clamp(u.x + Math.cos(a) * 260, TS * 1.5, W_ * TS - TS * 1.5), y: clamp(u.y + Math.sin(a) * 260, TS * 1.5, H_ * TS - TS * 1.5) }; b.mode = 'kite'; }
      else if (!tgt) {
        let cb = null, cd2 = 1e9; for (const q of cubes) { const d = Math.hypot(q.x - u.x, q.y - u.y); if (d < cd2) { cd2 = d; cb = q; } }
        if (cb && cd2 < 700) b.goal = cb;
        else { let bx = null, bd = 1e9; for (const k in boxHP) { const x = (k % W_) * TS + TS / 2, y = (k / W_ | 0) * TS + TS / 2, d = Math.hypot(x - u.x, y - u.y); if (d < bd) { bd = d; bx = { x, y, box: +k }; } } if (bx && bd < 900) { b.tgt = bx; b.mode = 'fight'; } else b.goal = { x: c + Math.cos(u.id * 1.7 + T * .2) * 200, y: c + Math.sin(u.id * 1.7 + T * .2) * 200 }; }
      }
    }
  }
  // movement
  let mx = 0, my = 0; const t = b.tgt && (b.tgt.box !== undefined ? (boxHP[b.tgt.box] !== undefined ? b.tgt : null) : (b.tgt.alive ? b.tgt : null));
  if (!t && b.mode === 'fight') b.mode = 'go';
  if ((b.mode === 'go' || b.mode === 'kite') && b.goal) { const d = Math.hypot(b.goal.x - u.x, b.goal.y - u.y); if (d > 14) [mx, my] = stepToward(u, b.goal.x, b.goal.y); }
  else if (b.mode === 'fight' && t) {
    const d = dist(u, t), los = H.lob || (t.box !== undefined ? lineClear(u.x, u.y, t.x, t.y, t.box) : lineClear(u.x, u.y, t.x, t.y)), pref = H.range * (u.h === 'broc' ? .55 : u.h === 'zen' ? .8 : .68);
    if (!los || d > H.range * .95) [mx, my] = stepToward(u, t.x, t.y);
    else { const ux = (t.x - u.x) / d, uy = (t.y - u.y) / d, rad = clamp((d - pref) / 80, -1, 1); mx = ux * rad - uy * b.strafe * .85; my = uy * rad + ux * b.strafe * .85; if (t.box !== undefined) { mx *= .3; my *= .3; } }
  }
  // firing
  const ft = t || (b.mode === 'kite' && b.tgt && b.tgt.alive ? b.tgt : null);
  if (ft && b.fireT <= 0 && u.ammo >= 1) {
    const d = dist(u, ft), los = H.lob || (ft.box !== undefined ? lineClear(u.x, u.y, ft.x, ft.y, ft.box) : lineClear(u.x, u.y, ft.x, ft.y));
    if (d <= H.range * (H.lob ? 1 : .97) && los) {
      const lt = H.lob ? .7 : d / (H.bs || 900), px = ft.x + (ft.vx || 0) * lt * b.sk, py = ft.y + (ft.vy || 0) * lt * b.sk, err = (1 - b.sk) * .42 + .03;
      const a = Math.atan2(py - u.y, px - u.x) + (R() - .5) * 2 * err;
      tryFire(u, a, Math.hypot(px - u.x, py - u.y) * (1 + (R() - .5) * (1 - b.sk) * .4));
      b.fireT = (u.ammo < 1.5 ? .7 : .3) + R() * .5 * (1.3 - b.sk);
    } else b.fireT = .15;
  }
  // supers
  if (u.sup >= 1 && R() < dt * 2.5) {
    if (u.h === 'pulse') { const hurtAlly = units.some(o => o.alive && o.team === u.team && o.hp < o.max * .55 && dist(o, u) < 300); if (hurtAlly || (ft && dist(u, ft) < 400)) trySuper(u, 0); }
    else if (u.h === 'zen') { const ally = units.filter(o => o.alive && o.team === u.team && o.hp < o.max * .6 && dist(o, u) < 500)[0]; if (ally) trySuper(u, ang(u, ally), dist(u, ally)); else if (ft && ft.alive && dist(u, ft) < 500) trySuper(u, ang(u, ft), dist(u, ft)); }
    else if (ft && dist(u, ft) < u.H.sRange * .9 && (u.H.lob || u.h === 'broc' || lineClear(u.x, u.y, ft.x, ft.y))) trySuper(u, ang(u, ft), dist(u, ft));
  }
  return [mx, my];
}

// ---------------- setup ----------------
function setup() {
  mode = pickMode(); buildMap();
  units = []; shots = []; lobs = []; zones = []; vits = []; cubes = []; feed = []; fields = {}; fieldT = 0;
  decals = []; motes = []; mapDirty = true; T = 0; ended = false; res = null; banner = null; mineT = 3; lead = null; cd = 15; smogStart = 30; stick = null; aimStick = null; mouse = null; lastMouse = -9;
  const h = pickHero(), red = NAMES_RED.slice().sort(() => R() - .5), blue = NAMES_BLUE.slice().sort(() => R() - .5), rh = () => ORDER[R() * ORDER.length | 0];
  if (mode === 'grab') {
    const bs = [], rs = []; for (let r = 0; r < H_; r++) for (let c = 0; c < W_; c++) { if (grid[r][c] === 'B') bs.push([c, r]); if (grid[r][c] === 'R') rs.push([c, r]); }
    bs.sort((p, q) => Math.abs(p[0] - 9) - Math.abs(q[0] - 9));
    bs.forEach((p, i) => units.push(makeUnit(i === 0 ? h : rh(), 'blue', p[0] * TS + TS / 2, p[1] * TS + TS / 2, i === 0 ? 'You' : blue[i], i === 0)));
    rs.forEach((p, i) => units.push(makeUnit(rh(), 'red', p[0] * TS + TS / 2, p[1] * TS + TS / 2, red[i])));
  } else {
    const c = 12, sp = [];
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 2, pc = Math.round(c + Math.cos(a) * 9.5), pr = Math.round(c + Math.sin(a) * 9.5); for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const k = (pr + dr) * W_ + pc + dc; if (grid[pr + dr] && grid[pr + dr][pc + dc] !== undefined) { grid[pr + dr][pc + dc] = '.'; delete boxHP[k]; } } sp.push([pc, pr]); }
    sp.forEach((p, i) => units.push(makeUnit(i === 0 ? h : rh(), 'p' + i, p[0] * TS + TS / 2, p[1] * TS + TS / 2, i === 0 ? 'You' : red[i - 1], i === 0)));
  }
  units.forEach((u, i) => { u.id = i; });
  me = units[0]; me.r = me.h === 'broc' ? 25 : 22;
  cam = { x: me.x, y: me.y };
}
function say(text, t, col) { banner = { text, t: t || 2.4, col }; }

// ---------------- update ----------------
function update(dt) {
  if (ended) { T += dt; return; }
  T += dt; if (banner && (banner.t -= dt) <= 0) banner = null;
  fieldT -= dt; if (fieldT <= 0) { fieldT = .6; fields = {}; }
  // player input
  if (me.alive) {
    let mx = (A.keys.right ? 1 : 0) - (A.keys.left ? 1 : 0), my = (A.keys.down ? 1 : 0) - (A.keys.up ? 1 : 0);
    if (stick && Math.hypot(stick.dx, stick.dy) > 8) { mx = stick.dx; my = stick.dy; }
    me.inX = mx; me.inY = my;
    if (mouse && mouse.down && T - lastMouse < 5) { const a = Math.atan2(mouse.wy - me.y, mouse.wx - me.x); tryFire(me, a, Math.hypot(mouse.wx - me.x, mouse.wy - me.y)); }
  }
  for (const u of units) {
    if (!u.alive) {
      if (mode === 'grab') { u.resp -= dt; if (u.resp <= 0) { Object.assign(u, { alive: true, hp: u.max, hpShow: u.max, x: u.sx, y: u.sy, ammo: 3, inv: 2, dash: null, fast: 0, slow: 0, queue: null }); if (u.bot) u.bot = newBrain(); zones.push({ x: u.x, y: u.y, r: 40, t: .7, full: .7, kind: 'beam' }); } }
      continue;
    }
    u.cd -= dt; u.recoil -= dt; u.flash -= dt; u.inv -= dt; u.hit -= dt; u.fast -= dt; u.slow -= dt;
    if (u.ammo < 3) u.ammo = Math.min(3, u.ammo + dt / u.H.reload);
    if (T - u.lastCombat > 3 && u.hp < u.max) u.hp = Math.min(u.max, u.hp + u.max * .13 * dt);
    if (u.queue && (u.queue.t -= dt) <= 0) { const q = u.queue; u.queue = null; if (u.alive) shot(u, q.a, { sp: 950, range: 500, r: 9, d: 460, kind: 'drop' }); }
    let mx, my;
    if (u.bot) [mx, my] = brain(u, dt); else { mx = u.inX || 0; my = u.inY || 0; }
    const ox = u.x, oy = u.y;
    if (u.dash) {
      u.dash.t -= dt; moveCircle(u, u.dash.vx * dt, u.dash.vy * dt); breakAround(u.x + u.dash.vx * .03, u.y + u.dash.vy * .03, u.r + 6);
      for (const o of foes(u)) if (!u.dash.hit.has(o) && dist(u, o) < u.r + o.r + 8) { u.dash.hit.add(o); damage(o, 1500, u, u.dash.vx * .4, u.dash.vy * .4); }
      if (u.dash.t <= 0) u.dash = null;
    } else {
      const l = Math.hypot(mx, my);
      if (l > .05) { const sp = u.H.spd * (u.fast > 0 ? 1.55 : 1) * (u.slow > 0 ? .5 : 1) * (u.carry > 0 && mode === 'grab' ? 1 : 1); moveCircle(u, mx / l * sp * dt * Math.min(1, l > 1.5 ? 1 : l), my / l * sp * dt * Math.min(1, l > 1.5 ? 1 : l)); if (!(u.me && (mouse && mouse.down || aimStick)) && !(u.bot && u.bot.tgt && u.bot.mode === 'fight')) u.face = Math.atan2(my, mx); }
      if (u.bot && u.bot.tgt && u.bot.mode === 'fight') u.face = ang(u, u.bot.tgt);
    }
    if (u.kbx || u.kby) { moveCircle(u, u.kbx * dt, u.kby * dt); u.kbx *= Math.exp(-dt * 8); u.kby *= Math.exp(-dt * 8); if (Math.abs(u.kbx) + Math.abs(u.kby) < 10) u.kbx = u.kby = 0; }
    u.vx = (u.x - ox) / dt; u.vy = (u.y - oy) / dt; if (Math.hypot(u.vx, u.vy) > 20) { u.walk += dt; if (inBush(u) && R() < dt * 5) A.puff(u.x, u.y - 6, 2, ['#3cc45a', '#6fe08a'], 70, 3); }
    // pick ups
    if (mode === 'grab') for (const v of vits) { if (v.age > .45 && !v.got && Math.hypot(v.x - u.x, v.y - u.y) < u.r + 16) { v.got = 1; u.carry++; u.got++; if (u.me) A.tone(1180, .08, 'triangle', .05, 1600); } }
    else {
      for (const q of cubes) if (q.age > .4 && !q.got && Math.hypot(q.x - u.x, q.y - u.y) < u.r + 16) { q.got = 1; u.power++; u.max += 400; u.hp += 400; if (u.me) { A.sfx('up'); A.pop('POWER UP!', u.x, u.y - 52, '#7dff9a', 18); } }
      if (!inSafe(u.x, u.y)) { u.smogT = (u.smogT || 0) - dt; if (u.smogT <= 0) { u.smogT = .5; damage(u, 450 + (T - smogStart) * 6, null); } }
    }
    if (!u.alive && mode === 'sd' && u === me) return;
  }
  vits = vits.filter(v => !v.got); cubes = cubes.filter(q => !q.got);
  for (const v of vits) { v.age += dt; v.x += v.vx * dt; v.y += v.vy * dt; v.vx *= Math.exp(-dt * 4); v.vy *= Math.exp(-dt * 4); if (solidMove(tx(v.x), ty(v.y))) { v.x -= v.vx * dt * 2; v.y -= v.vy * dt * 2; v.vx *= -.5; v.vy *= -.5; } }
  for (const q of cubes) q.age += dt;
  // projectiles
  for (const s of shots) {
    const steps = 2; for (let k = 0; k < steps && s.left > 0; k++) {
      s.x += s.vx * dt / steps; s.y += s.vy * dt / steps; s.left -= Math.hypot(s.vx, s.vy) * dt / steps;
      const c = tx(s.x), r = ty(s.y);
      if (solidShot(c, r)) { if (tile(c, r) === 'b') hitBox(r * W_ + c, s.d, s.owner); s.left = 0; A.puff(s.x, s.y, 5, s.kind === 'leaf' ? '#7be07b' : s.kind === 'heart' ? '#ff8fb1' : '#bfe9ff', 120, 4); break; }
      for (const o of units) {
        if (!o.alive || o.team === s.team || (s.hitSet && s.hitSet.has(o))) continue;
        if (Math.hypot(o.x - s.x, o.y - s.y) < o.r + s.r) {
          const kb = s.kb ? [Math.cos(s.a) * s.kb, Math.sin(s.a) * s.kb] : [0, 0];
          damage(o, s.d, s.owner, kb[0], kb[1]); if (s.kind === 'dart') o.slow = Math.max(o.slow, .8);
          if (s.hitSet) s.hitSet.add(o); else { s.left = 0; break; }
        }
      }
    }
  }
  shots = shots.filter(s => s.left > 0);
  for (const l of lobs) {
    l.t += dt / l.dur;
    if (l.t >= 1 && !l.done) {
      l.done = 1; A.puff(l.x1, l.y1, l.big ? 50 : 22, ['#ff5c77', '#7be07b', '#fff'], l.big ? 420 : 300, l.big ? 8 : 6); A.noise(.3, l.big ? .2 : .1, 260); A.shakeV = Math.max(A.shakeV, l.big ? 12 : 3);
      zones.push({ x: l.x1, y: l.y1, r: l.r, t: .35, full: .35, kind: 'ring', col: '#ff5c77' }, { x: l.x1, y: l.y1, r: l.r * .8, t: .2, full: .2, kind: 'flash' }); decals.push({ x: l.x1, y: l.y1, r: l.r * .55, t: 7, col: '#ff5c77' }); if (decals.length > 40) decals.shift();
      for (const o of units) if (o.alive && o.team !== l.team && Math.hypot(o.x - l.x1, o.y - l.y1) < l.r + o.r * .6) damage(o, l.d, l.owner);
      if (mode === 'sd') for (const k in boxHP) { const x = (k % W_) * TS + TS / 2, y = (k / W_ | 0) * TS + TS / 2; if (Math.hypot(x - l.x1, y - l.y1) < l.r + TS * .4) hitBox(+k, l.d * .7, l.owner); }
      if (l.big) breakAround(l.x1, l.y1, l.r * .75);
    }
  }
  lobs = lobs.filter(l => !l.done);
  for (const z of zones) {
    z.t -= dt;
    if (z.kind === 'calm') for (const o of units) { if (!o.alive || Math.hypot(o.x - z.x, o.y - z.y) > z.r) continue; if (o.team === z.team) { o.calmT = (o.calmT || 0) - dt; if (o.calmT <= 0) { o.calmT = .5; heal(o, 330, z.owner); } } else o.slow = Math.max(o.slow, .3); }
  }
  zones = zones.filter(z => z.t > 0); for (const d of decals) d.t -= dt; decals = decals.filter(d => d.t > 0);
  for (const f of feed) f.t -= dt; feed = feed.filter(f => f.t > 0);
  if (mode === 'grab') grabRules(dt); else if (T > smogStart && T - dt <= smogStart) say('The junk smog is closing in!', 2.6, '#c4ff6b');
}
function grabRules(dt) {
  if ((mineT -= dt) <= 0) { mineT = 6.5; dropVit(9.5 * TS, 13.5 * TS, 90 + R() * 90); A.tone(660, .12, 'triangle', .04, 990); }
  const bN = units.filter(u => u.team === 'blue').reduce((s, u) => s + u.carry, 0), rN = units.filter(u => u.team === 'red').reduce((s, u) => s + u.carry, 0);
  const now = bN >= 10 && bN > rN ? 'blue' : rN >= 10 && rN > bN ? 'red' : null;
  if (now !== lead) { lead = now; cd = 15; if (now) say(now === 'blue' ? 'Your team has 10 — hold them!' : 'Red team has 10 — stop them!', 2.2, now === 'blue' ? '#7fd3ff' : '#ff8fa3'); }
  if (lead) { const was = Math.ceil(cd); cd -= dt; if (Math.ceil(cd) !== was && cd > 0 && cd < 6) A.tone(lead === 'blue' ? 880 : 330, .1, 'square', .04); if (cd <= 0) return finish(lead === 'blue', false); }
  if (T >= 150) { if (bN === rN) finish(false, true); else finish(bN > rN, false); }
}
function finish(won, draw, rank) {
  if (ended) return; ended = true;
  const kos = me.kos, got = me.got; let score, tro, title, extra = '';
  if (mode === 'grab') { score = (won ? 1500 : draw ? 600 : 0) + kos * 80 + got * 15; tro = won ? 8 : draw ? 0 : -4; title = won ? '🏆 Victory!' : draw ? 'Draw!' : 'Defeat'; }
  else { score = [1400, 1000, 700, 450, 250, 100][rank - 1] + kos * 150; tro = [10, 8, 5, 2, -2, -4][rank - 1]; won = rank <= 2; title = rank === 1 ? '🏆 Last one standing!' : 'You placed #' + rank; }
  res = { won, draw, rank, score, kos, got, tro };
  if (A.headless) { A.state = 'over'; return; }
  const before = trophies(), after = Math.max(0, before + tro); store().set('brawl_trophies', after);
  const unlocked = ORDER.filter(k => HEROES[k].unlock > before && HEROES[k].unlock <= after);
  extra = '<p>' + (mode === 'grab' ? '💎 Vitamins grabbed: <b>' + got + '</b> · ' : '') + '💥 KOs: <b>' + kos + '</b></p>' +
    '<p>🏆 Trophies: <b>' + after + '</b> (' + (tro >= 0 ? '+' : '') + tro + ')</p>' +
    unlocked.map(k => '<div class="af-new">🔓 New brawler unlocked: ' + HEROES[k].name + ' the ' + HEROES[k].role + '!</div>').join('') +
    '<p style="font-size:13.5px">💡 ' + me.H.fact + '</p>';
  if (mode === 'grab') store().set('brawl_map', (store().get('brawl_map', 0) + 1) % GRAB_MAPS.length);
  setTimeout(() => A.over(score, won, title, extra), 1100);
}

// ---------------- drawing (Ultra graphics, 2026-12-17) ----------------
// Static arena (floor texture, water, wall shadows) is painted once into mapCv and repainted only when a wall breaks.
// Walls, bushes, boxes and glows are cached sprites. Q (quality) drops to 0 by itself if the device can't keep up.
let mapCv = null, mapDirty = true, Q = 1, slowT = 0, fastT = 0, lastDraw = 0, motes = [], vig = null, vigKey = '';
const SPR = {};
const hsh = (a, b, i) => { const s = Math.sin(a * 127.1 + b * 311.7 + (i || 0) * 74.7) * 43758.5453; return s - Math.floor(s); };
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
  if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
}
const DECO = { 'Snack Mine': 'sand', 'Veggie Garden': 'grass', 'Splash Park': 'tile', 'Rumble Ranch': 'ranch' };
const MOTE = { sand: 'rgba(255,240,200,', grass: 'rgba(255,255,170,', tile: 'rgba(210,250,255,', ranch: 'rgba(255,230,180,' };
function canvas(w, h) { const k = document.createElement('canvas'); k.width = Math.ceil(w); k.height = Math.ceil(h); return k; }
function glow(col) {
  if (SPR['g' + col]) return SPR['g' + col];
  const k = canvas(64, 64), c = k.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, col); g.addColorStop(.35, col.replace(/[\d.]+\)$/, '0.45)')); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
  c.fillStyle = g; c.fillRect(0, 0, 64, 64); return (SPR['g' + col] = k);
}
function glowAt(c, col, x, y, s, a) { if (a !== undefined) c.globalAlpha = a; c.drawImage(glow(col), x - s / 2, y - s / 2, s, s); c.globalAlpha = 1; }

function buildMapCanvas() {
  const w = W_ * TS, h = H_ * TS, deco = DECO[M.name] || 'sand';
  mapCv = mapCv || canvas(w, h); mapCv.width = w; mapCv.height = h; const c = mapCv.getContext('2d');
  const water = (q, r) => tile(q, r) === '~';
  for (let r = 0; r < H_; r++) for (let q = 0; q < W_; q++) {
    const t = grid[r][q], X = q * TS, Y = r * TS;
    if (t === '~') {
      const g = c.createLinearGradient(0, Y, 0, Y + TS); g.addColorStop(0, '#3fb0ff'); g.addColorStop(1, '#1f72d4'); c.fillStyle = g; c.fillRect(X, Y, TS, TS);
      c.fillStyle = 'rgba(10,40,120,.25)'; if (!water(q, r - 1)) c.fillRect(X, Y, TS, 10);
      c.fillStyle = 'rgba(255,255,255,.75)';
      if (!water(q, r - 1)) c.fillRect(X, Y, TS, 4); if (!water(q, r + 1)) c.fillRect(X, Y + TS - 4, TS, 4); if (!water(q - 1, r)) c.fillRect(X, Y, 4, TS); if (!water(q + 1, r)) c.fillRect(X + TS - 4, Y, 4, TS);
      continue;
    }
    const base = M.floor[(r + q) & 1]; c.fillStyle = base; c.fillRect(X, Y, TS, TS);
    const g = c.createLinearGradient(X, Y, X + TS, Y + TS); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(0,0,0,.06)'); c.fillStyle = g; c.fillRect(X, Y, TS, TS);
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(X, Y, TS, 2); c.fillRect(X, Y, 2, TS); c.fillStyle = 'rgba(60,30,20,.08)'; c.fillRect(X, Y + TS - 2, TS, 2); c.fillRect(X + TS - 2, Y, 2, TS);
    for (let i = 0; i < 7; i++) { c.fillStyle = hsh(q, r, i) < .5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(X + hsh(q, r, i + 9) * TS, Y + hsh(q, r, i + 19) * TS, 1 + hsh(q, r, i + 29) * 2, 0, TAU); c.fill(); }
    const h0 = hsh(q, r, 50);
    if (deco === 'sand' || deco === 'ranch') {
      if (h0 < (deco === 'ranch' ? .1 : .22)) { c.fillStyle = 'rgba(120,80,50,.35)'; c.strokeStyle = 'rgba(70,40,20,.35)'; c.lineWidth = 1.5; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(X + 12 + hsh(q, r, 60 + i) * 30, Y + 12 + hsh(q, r, 70 + i) * 30, 3 + i, 2 + i * .6, hsh(q, r, i) * 3, 0, TAU); c.fill(); c.stroke(); } }
      else if (h0 > .9 && deco === 'ranch') { c.strokeStyle = 'rgba(220,170,60,.8)'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { const x = X + 10 + hsh(q, r, 80 + i) * 36, y = Y + 10 + hsh(q, r, 90 + i) * 36, a = hsh(q, r, 99 + i) * 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); c.stroke(); } }
    } else if (deco === 'grass') {
      if (h0 < .45) { c.strokeStyle = 'rgba(40,110,40,.55)'; c.lineWidth = 2; c.lineCap = 'round'; for (let k = 0; k < 2; k++) { const x = X + 8 + hsh(q, r, 61 + k) * 40, y = Y + 14 + hsh(q, r, 71 + k) * 36; for (const d of [-4, 0, 4]) { c.beginPath(); c.moveTo(x + d * .5, y); c.lineTo(x + d, y - 8 - Math.abs(d)); c.stroke(); } } }
      if (h0 > .86) { const x = X + 10 + hsh(q, r, 81) * 36, y = Y + 10 + hsh(q, r, 82) * 36; c.fillStyle = hsh(q, r, 83) < .5 ? '#fff' : '#ffd23f'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + Math.cos(i * 1.256) * 3.5, y + Math.sin(i * 1.256) * 3.5, 2.6, 0, TAU); c.fill(); } c.fillStyle = '#ff9f1c'; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); }
    } else {
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 2; c.strokeRect(X + 1, Y + 1, TS / 2 - 1, TS / 2 - 1); c.strokeRect(X + TS / 2, Y + TS / 2, TS / 2 - 1, TS / 2 - 1);
      if (h0 < .12) { c.strokeStyle = 'rgba(0,60,70,.25)'; c.beginPath(); c.moveTo(X + 10, Y + 14); c.lineTo(X + 24, Y + 26); c.lineTo(X + 22, Y + 40); c.stroke(); }
    }
  }
  // wall + bush shadows, drawn solid then laid on with one alpha so overlaps don't double up
  const sc = canvas(w, h), s = sc.getContext('2d'); s.fillStyle = '#140628';
  for (let r = 0; r < H_; r++) for (let q = 0; q < W_; q++) {
    const t = grid[r][q], X = q * TS, Y = r * TS;
    if (t === '#' || t === 'b') { s.beginPath(); s.moveTo(X + TS, Y - 10); s.lineTo(X + TS + 16, Y + 6); s.lineTo(X + TS + 16, Y + TS + 16); s.lineTo(X + 16, Y + TS + 16); s.lineTo(X, Y + TS); s.lineTo(X + TS, Y + TS); s.closePath(); s.fill(); }
    if (t === '*') { s.beginPath(); s.ellipse(X + TS / 2 + 8, Y + TS / 2 + 12, TS * .55, TS * .45, 0, 0, TAU); s.fill(); }
  }
  c.globalAlpha = .2; c.drawImage(sc, 0, 0); c.globalAlpha = 1;
  // soft dark edge round the arena
  const e = 26; for (const [x, y, ww, hh, gx0, gy0, gx1, gy1] of [[0, 0, w, e, 0, 0, 0, e], [0, h - e, w, e, 0, h, 0, h - e], [0, 0, e, h, 0, 0, e, 0], [w - e, 0, e, h, w, 0, w - e, 0]]) { const g = c.createLinearGradient(gx0, gy0, gx1, gy1); g.addColorStop(0, 'rgba(20,8,40,.35)'); g.addColorStop(1, 'rgba(20,8,40,0)'); c.fillStyle = g; c.fillRect(x, y, ww, hh); }
  mapDirty = false;
}
function wallSprite(v) {
  const key = 'w' + M.name + v; if (SPR[key]) return SPR[key];
  const k = canvas(TS + 4, TS + 16), c = k.getContext('2d'), deco = DECO[M.name] || 'sand', top = M.wall[0], side = M.wall[1];
  c.translate(2, 13); // sprite y 0 = tile top - 13
  let g = c.createLinearGradient(0, TS - 16, 0, TS); g.addColorStop(0, side); g.addColorStop(1, shade(side, -.25)); c.fillStyle = g; c.fillRect(0, TS - 17, TS, 17);
  g = c.createLinearGradient(0, -12, TS, TS - 16); g.addColorStop(0, shade(top, .22)); g.addColorStop(1, shade(top, -.08)); c.fillStyle = g; c.fillRect(0, -12, TS, TS - 4);
  c.strokeStyle = 'rgba(26,16,48,.35)'; c.lineWidth = 2;
  if (deco === 'sand' || deco === 'ranch') { for (const y of [4, 20]) { c.beginPath(); c.moveTo(3, y); c.lineTo(TS - 3, y); c.stroke(); } c.fillStyle = 'rgba(60,30,10,.45)'; for (const [x, y] of [[6, -7], [TS - 6, -7], [6, TS - 22], [TS - 6, TS - 22]]) { c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); } if (v) { c.beginPath(); c.moveTo(4, -9); c.lineTo(TS - 4, TS - 22); c.stroke(); } }
  else if (deco === 'grass') { c.beginPath(); c.moveTo(0, 9); c.lineTo(TS, 9); c.moveTo(TS * .45, -12); c.lineTo(TS * .45, 9); c.moveTo(TS * .25, 9); c.lineTo(TS * .25, TS - 16); c.moveTo(TS * .72, 9); c.lineTo(TS * .72, TS - 16); c.stroke(); if (v) { c.fillStyle = 'rgba(60,150,70,.8)'; c.beginPath(); c.arc(8, -8, 6, 0, TAU); c.arc(15, -10, 5, 0, TAU); c.fill(); } }
  else { c.strokeStyle = 'rgba(80,140,150,.35)'; c.strokeRect(5, -7, TS - 10, TS - 14); c.fillStyle = '#4fd1c5'; c.fillRect(0, TS - 20, TS, 4); if (v) { c.fillStyle = 'rgba(56,191,255,.25)'; c.fillRect(10, -2, TS - 20, 8); } }
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(2, -10, TS - 4, 3);
  c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(0, -12, TS, TS + 12); c.beginPath(); c.moveTo(0, TS - 16); c.lineTo(TS, TS - 16); c.stroke();
  return (SPR[key] = k);
}
function boxSprite() {
  if (SPR.box) return SPR.box;
  const k = canvas(TS, TS + 10), c = k.getContext('2d'); c.translate(0, 8);
  let g = c.createLinearGradient(0, -6, 0, TS); g.addColorStop(0, '#e0a463'); g.addColorStop(1, '#a8682f'); c.fillStyle = g; c.fillRect(4, -6, TS - 8, TS - 10);
  c.fillStyle = '#86501f'; c.fillRect(4, TS - 16, TS - 8, 14);
  c.strokeStyle = '#7a4518'; c.lineWidth = 5; c.beginPath(); c.moveTo(8, -2); c.lineTo(TS - 8, TS - 20); c.moveTo(TS - 8, -2); c.lineTo(8, TS - 20); c.stroke();
  c.fillStyle = '#1b6b3a'; c.beginPath(); c.arc(TS / 2, TS / 2 - 11, 12, 0, TAU); c.fill(); c.fillStyle = '#7dff9a'; c.beginPath(); c.moveTo(TS / 2 + 2, TS / 2 - 21); c.lineTo(TS / 2 - 6, TS / 2 - 9); c.lineTo(TS / 2, TS / 2 - 9); c.lineTo(TS / 2 - 3, TS / 2 - 1); c.lineTo(TS / 2 + 6, TS / 2 - 13); c.lineTo(TS / 2, TS / 2 - 13); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(6, -4, TS - 12, 3);
  c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(4, -6, TS - 8, TS + 4);
  return (SPR.box = k);
}
function bushSprite(v) {
  const key = 'b' + v; if (SPR[key]) return SPR[key];
  const S = TS + 30, k = canvas(S, S), c = k.getContext('2d'), m = S / 2, L = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + hsh(v, i, 1), d = 10 + hsh(v, i, 2) * 10; L.push([m + Math.cos(a) * d, m + Math.sin(a) * d * .85, 12 + hsh(v, i, 3) * 7]); }
  L.push([m, m - 4, 18]); L.sort((p, q) => p[1] - q[1]);
  c.fillStyle = '#0b3d1d'; for (const [x, y, r] of L) { c.beginPath(); c.arc(x, y, r + 3, 0, TAU); c.fill(); }
  for (const [x, y, r] of L) { const g = c.createRadialGradient(x - r * .4, y - r * .5, 1, x, y, r); g.addColorStop(0, '#6fe08a'); g.addColorStop(.55, '#2fa84f'); g.addColorStop(1, '#17733a'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  c.strokeStyle = 'rgba(10,60,30,.5)'; c.lineWidth = 1.5; for (const [x, y, r] of L) { c.beginPath(); c.arc(x, y + 2, r * .6, .3, Math.PI - .3); c.stroke(); }
  c.fillStyle = 'rgba(255,255,255,.35)'; for (const [x, y, r] of L.slice(-4)) { c.beginPath(); c.ellipse(x - r * .35, y - r * .45, r * .25, r * .14, -.5, 0, TAU); c.fill(); }
  if (v === 1) { c.fillStyle = '#ff5c8a'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(m - 12 + i * 12, m + 4 - (i % 2) * 8, 3.5, 0, TAU); c.fill(); } }
  return (SPR[key] = k);
}

// brawlers: every body part gets a light-from-the-top-left shading pass and a specular highlight
function drawBrawler(c, h, x, y, r, face, ring, t, o) {
  o = o || {};
  const fx = Math.cos(face), fy = Math.sin(face), hit = o.hit > 0, wk = o.walk ? Math.sin(o.walk * 22) : 0, bob = o.walk ? -Math.abs(Math.sin(o.walk * 11)) * 3 : 0;
  c.save(); if (o.alpha !== undefined) c.globalAlpha = o.alpha;
  const sg = c.createRadialGradient(x, y + r * .85, 1, x, y + r * .85, r * 1.15); sg.addColorStop(0, 'rgba(10,0,25,.45)'); sg.addColorStop(1, 'rgba(10,0,25,0)'); c.fillStyle = sg; c.beginPath(); c.ellipse(x, y + r * .85, r * 1.15, r * .45, 0, 0, TAU); c.fill();
  if (ring) { c.strokeStyle = ring; c.lineWidth = 4; c.shadowColor = ring; c.shadowBlur = Q ? 10 : 0; c.beginPath(); c.ellipse(x, y + r * .85, r * 1.15, r * .45, 0, 0, TAU); c.stroke(); c.shadowBlur = 0; }
  c.translate(x - fx * (o.recoil > 0 ? o.recoil * 40 : 0), y + bob - fy * (o.recoil > 0 ? o.recoil * 40 : 0)); c.scale(1 + wk * .05, 1 - wk * .05);
  c.lineWidth = Math.max(2.5, r * .13); c.strokeStyle = INK; c.lineJoin = 'round';
  const col = cc => hit ? shade(cc, .75) : cc;
  const part = (path, cc, lx, ly) => {
    path(); c.fillStyle = col(cc); c.fill();
    const g = c.createRadialGradient((lx || 0) - r * .45, (ly || 0) - r * .55, r * .05, lx || 0, ly || 0, r * 1.25);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.32, 'rgba(255,255,255,0)'); g.addColorStop(.7, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(25,0,50,.42)');
    path(); c.fillStyle = g; c.fill(); path(); c.stroke();
  };
  const spec = (sx, sy, a) => { c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(sx, sy, r * .13, r * .24, a || -.5, 0, TAU); c.fill(); };
  const item = () => {
    c.save(); c.rotate(face);
    const tip = h === 'zen' ? r * 1.45 : h === 'squirt' ? r * 1.35 : r * 1.0;
    if (h === 'squirt') { part(() => rr(c, r * .45, -6, r * .9, 12, 5), '#ffd23f'); part(() => { c.beginPath(); c.arc(r * .62, -10, 7, 0, TAU); }, '#38BFFF'); }
    else if (h === 'zen') { part(() => rr(c, r * .4, -5, r * 1.05, 10, 5), '#ffe8a3'); c.fillStyle = '#a77bff'; c.fillRect(r * 1.3, -5, 5, 10); }
    else if (h === 'melon') part(() => { c.beginPath(); c.arc(r * .85, 0, 10, -Math.PI / 2, Math.PI / 2); c.closePath(); }, '#ff5c77');
    else if (h === 'pulse') part(() => { c.beginPath(); c.arc(r * .82, 0, 7, 0, TAU); }, '#ffffff');
    else part(() => { c.beginPath(); c.arc(r * .85, 0, 8, 0, TAU); }, '#2b8a3e');
    if (o.flash > 0 && Q) { c.globalCompositeOperation = 'lighter'; glowAt(c, 'rgba(255,240,180,1)', tip, 0, r * 2.4); c.globalCompositeOperation = 'source-over'; }
    c.restore();
  };
  if (fy < 0) item();
  if (h === 'squirt') {
    part(() => { c.beginPath(); c.moveTo(0, -r * 1.35); c.bezierCurveTo(r * .9, -r * .4, r * 1.05, r * .2, r * .95, r * .35); c.arc(0, r * .3, r * .95, 0, Math.PI); c.bezierCurveTo(-r * 1.05, r * .2, -r * .9, -r * .4, 0, -r * 1.35); c.closePath(); }, '#38BFFF', 0, r * .1);
    spec(-r * .38, -r * .35, -.4); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(-r * .2, -r * .8, r * .07, 0, TAU); c.fill();
  } else if (h === 'broc') {
    part(() => { c.beginPath(); c.arc(0, r * .15, r * .95, 0, TAU); }, '#3cc45a', 0, r * .15);
    for (const [px, py, pr] of [[-r * .55, -r * .55, r * .45], [r * .55, -r * .55, r * .45], [0, -r * .85, r * .5]]) { part(() => { c.beginPath(); c.arc(px, py, pr, 0, TAU); }, '#2b9c45', px, py); c.fillStyle = 'rgba(15,80,35,.5)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(px + Math.cos(i * 2.1) * pr * .45, py + Math.sin(i * 2.1) * pr * .45, pr * .14, 0, TAU); c.fill(); } }
    spec(-r * .15, -r * 1.0, -.3);
  } else if (h === 'pulse') {
    part(() => { c.beginPath(); c.moveTo(0, r * 1.05); c.bezierCurveTo(-r * 1.35, r * .05, -r * 1.05, -r * 1.25, 0, -r * .5); c.bezierCurveTo(r * 1.05, -r * 1.25, r * 1.35, r * .05, 0, r * 1.05); c.closePath(); }, '#ff5c8a', 0, -r * .1);
    part(() => rr(c, -r * .95, -r * .62, r * 1.9, r * .22, r * .1), '#ffffff'); c.fillStyle = '#ff5c8a'; c.fillRect(-r * .1, -r * .6, r * .2, r * .18);
    spec(-r * .5, -r * .55, -.7);
  } else if (h === 'melon') {
    const P = () => { c.beginPath(); c.arc(0, 0, r, 0, TAU); };
    P(); c.fillStyle = col('#36b56f'); c.fill(); c.save(); P(); c.clip(); if (!hit) { c.fillStyle = '#1f7a45'; for (let i = -2; i <= 2; i++) { c.beginPath(); c.ellipse(i * r * .42, 0, r * .12, r * 1.1, 0, 0, TAU); c.fill(); } } c.restore();
    const g = c.createRadialGradient(-r * .45, -r * .55, r * .05, 0, 0, r * 1.25); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(.32, 'rgba(255,255,255,0)'); g.addColorStop(.7, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(25,0,50,.42)'); P(); c.fillStyle = g; c.fill(); P(); c.stroke();
    part(() => { c.beginPath(); c.ellipse(0, r * .1, r * .62, r * .5, 0, 0, TAU); }, '#ff6b81', 0, r * .1);
    c.fillStyle = '#2a1030'; for (const [px, py] of [[-r * .3, r * .38], [r * .3, r * .38], [0, r * .48]]) { c.beginPath(); c.ellipse(px, py, 2, 3, 0, 0, TAU); c.fill(); }
    spec(-r * .5, -r * .5, -.6);
  } else {
    part(() => { c.beginPath(); c.arc(0, r * .1, r * .98, 0, TAU); }, '#a77bff', 0, r * .1);
    part(() => { c.beginPath(); c.moveTo(-r * .9, -r * .35); c.quadraticCurveTo(-r * .2, -r * 1.5, r * .95, -r * 1.25); c.quadraticCurveTo(r * .4, -r * .75, r * .9, -r * .35); c.closePath(); }, '#5a35b8', 0, -r * .8);
    part(() => { c.beginPath(); c.arc(r * .98, -r * 1.25, r * .2, 0, TAU); }, '#ffd23f', r * .98, -r * 1.25);
    spec(-r * .5, -r * .1, -.4);
  }
  // face
  const ey = h === 'melon' ? -r * .3 : h === 'pulse' ? -r * .1 : r * .05, ex = r * .32, lx = fx * r * .12, ly = fy * r * .08;
  if (fy > -.75) {
    if (h === 'zen') { c.strokeStyle = INK; c.lineWidth = 3; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * ex + lx, ey + ly, r * .16, .2, Math.PI - .2); c.stroke(); } c.fillStyle = 'rgba(255,120,170,.45)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * r * .5 + lx, ey + r * .22 + ly, r * .12, r * .07, 0, 0, TAU); c.fill(); } }
    else {
      for (const s of [-1, 1]) {
        c.fillStyle = '#fff'; c.beginPath(); c.ellipse(s * ex + lx * .5, ey + ly * .5, r * .2, r * .25, 0, 0, TAU); c.fill(); c.lineWidth = 2.2; c.stroke();
        c.fillStyle = INK; c.beginPath(); c.arc(s * ex + lx, ey + ly, r * .1, 0, TAU); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(s * ex + lx - r * .04, ey + ly - r * .05, r * .04, 0, TAU); c.fill();
      }
      if (h === 'broc' || o.angry) { c.lineWidth = 3; c.beginPath(); c.moveTo(-ex - r * .2 + lx, ey - r * .32); c.lineTo(-ex + r * .18 + lx, ey - r * .2); c.moveTo(ex + r * .2 + lx, ey - r * .32); c.lineTo(ex - r * .18 + lx, ey - r * .2); c.stroke(); }
    }
    if (h !== 'melon') { c.lineWidth = 2.5; c.beginPath(); c.arc(lx, ey + r * .3 + ly, r * .16, .25, Math.PI - .25); c.stroke(); }
  }
  if (fy >= 0) item();
  c.restore();
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function vitamin(c, x, y, k, s, t, glowOn) {
  const [l, col] = VIT[k], b = Math.sin(t * 4 + k) * 3;
  c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(x, y + s * .95, s * .7, s * .25, 0, 0, TAU); c.fill();
  if (glowOn && Q) { c.globalCompositeOperation = 'lighter'; glowAt(c, 'rgba(255,240,200,.9)', x, y + b, s * 4, .35 + .15 * Math.sin(t * 5 + k)); c.globalCompositeOperation = 'source-over'; }
  c.save(); c.translate(x, y + b); c.strokeStyle = INK; c.lineWidth = 2.5;
  const g = c.createLinearGradient(-s, -s, s, s); g.addColorStop(0, shade(col, .45)); g.addColorStop(.5, col); g.addColorStop(1, shade(col, -.35));
  c.fillStyle = g; c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .8, -s * .2); c.lineTo(0, s); c.lineTo(-s * .8, -s * .2); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .8, -s * .2); c.lineTo(0, -s * .1); c.closePath(); c.fill();
  const sw = (t * 1.3 + k * .3) % 2.2; if (sw < 1) { c.save(); c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .8, -s * .2); c.lineTo(0, s); c.lineTo(-s * .8, -s * .2); c.closePath(); c.clip(); c.fillStyle = 'rgba(255,255,255,.6)'; c.translate(-s + sw * 2 * s, 0); c.rotate(.5); c.fillRect(-3, -s * 1.5, 6, s * 3); c.restore(); }
  c.font = '900 ' + (s * .85) + 'px Nunito,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.lineWidth = 3; c.strokeText(l, 0, s * .1); c.fillText(l, 0, s * .1); c.textBaseline = 'alphabetic'; c.restore();
}
function heart(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s); c.bezierCurveTo(x - s * 1.6, y, x - s, y - s * 1.3, x, y - s * .4); c.bezierCurveTo(x + s, y - s * 1.3, x + s * 1.6, y, x, y + s); c.fill(); c.stroke(); }
const zoomF = () => A.H > A.W * 1.1 ? clamp(Math.min(A.W / (TS * 9.5), A.H / (TS * 15)), .4, 1.3) : clamp(Math.min(A.W / (TS * 13), A.H / (TS * 11.5)), .42, 1.5);
const teamCol = u => u === me ? '#7dff6a' : u.team === me.team ? '#38BFFF' : '#FF3B5C';
const portrait = () => A.H > A.W * 1.1;
const supBtn = () => !A.touch ? { x: A.W - 70, y: A.H - 80, r: 34 } : portrait() ? { x: A.W - 82, y: A.H - 238, r: 38 } : { x: A.W - 215, y: A.H - 70, r: 40 };
const atkBtn = () => portrait() ? { x: A.W - 92, y: A.H - 118, r: 54 } : { x: A.W - 105, y: A.H - 120, r: 58 };
const SHOT_GLOW = { drop: 'rgba(120,210,255,1)', leaf: 'rgba(140,255,140,1)', heart: 'rgba(255,120,170,1)', dart: 'rgba(200,170,255,1)', wave: 'rgba(120,210,255,1)' };

function draw(c) {
  const W = A.W, H = A.H, z = zoomF(), pn = performance.now();
  // auto quality: drop effects if frames take longer than ~28 ms for 3 seconds, bring them back after 12 smooth seconds
  if (lastDraw && A.state === 'play') { const fdt = pn - lastDraw; if (fdt > 28 && fdt < 200) { slowT += fdt / 1000; fastT = 0; } else if (fdt < 20) { fastT += fdt / 1000; slowT = Math.max(0, slowT - fdt / 3000); } if (Q && slowT > 3) { Q = 0; slowT = 0; } else if (!Q && fastT > 12) { Q = 1; fastT = 0; } }
  lastDraw = pn;
  c.fillStyle = '#2a1a55'; c.fillRect(0, 0, W, H);
  if (!units) return;
  if (mapDirty || !mapCv) buildMapCanvas();
  const fol = me.alive || mode === 'grab' ? me : units.find(u => u.alive) || me;
  let gx = fol.x, gy = fol.y; if (A.state === 'home') { gx = W_ * TS / 2 + Math.cos(pn / 4000) * 180; gy = H_ * TS / 2 + Math.sin(pn / 5000) * 300; }
  if (aimStick && me.alive) { gx += Math.cos(aimStick.a) * 60; gy += Math.sin(aimStick.a) * 60; }
  cam.x += (gx - cam.x) * .12; cam.y += (gy - cam.y) * .12;
  const hw = W / 2 / z, hh = H / 2 / z, mw = W_ * TS, mh = H_ * TS;
  cam.x = mw < hw * 2 ? mw / 2 : clamp(cam.x, hw - TS, mw - hw + TS); cam.y = mh < hh * 2 ? mh / 2 : clamp(cam.y, hh - TS * 1.5, mh - hh + TS);
  const sh = A.calm ? 0 : A.shakeV;
  c.save(); c.translate(W / 2 + (R() - .5) * sh, H / 2 + (R() - .5) * sh); c.scale(z, z); c.translate(-cam.x, -cam.y);
  const x0 = cam.x - hw - TS, x1 = cam.x + hw + TS, y0 = cam.y - hh - TS * 2, y1 = cam.y + hh + TS;
  const c0 = Math.max(0, tx(x0)), c1 = Math.min(W_ - 1, tx(x1)), r0 = Math.max(0, ty(y0)), r1 = Math.min(H_ - 1, ty(y1)), now = pn / 1000;
  // beyond the arena: dark hedge
  c.fillStyle = shade(M.wall[1], -.45); c.fillRect(x0 - TS, y0 - TS, x1 - x0 + TS * 2, y1 - y0 + TS * 2);
  c.drawImage(mapCv, 0, 0);
  // water shimmer
  for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) if (grid[r][q] === '~') {
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 2.5; c.lineCap = 'round';
    for (let i = 0; i < 2; i++) { const yy = r * TS + 18 + i * 20, ph = now * 2.4 + q * 1.3 + r + i * 2; c.beginPath(); c.moveTo(q * TS + 8 + Math.sin(ph) * 6, yy); c.quadraticCurveTo(q * TS + 20 + Math.sin(ph) * 6, yy - 5, q * TS + 32 + Math.sin(ph) * 6, yy); c.stroke(); }
    if (Q && hsh(q, r, Math.floor(now * 1.5)) > .82) { c.fillStyle = 'rgba(255,255,255,.8)'; const sx = q * TS + 10 + hsh(q, r, 3) * 36, sy = r * TS + 10 + hsh(r, q, 4) * 36; c.beginPath(); c.arc(sx, sy, 2, 0, TAU); c.fill(); }
  }
  // decals (juice splats and scuffs)
  for (const d of decals) { c.globalAlpha = Math.min(1, d.t / 2) * .55; c.fillStyle = d.col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, rr_ = d.r * (.7 + hsh(d.x, d.y, i) * .5); c.lineTo(d.x + Math.cos(a) * rr_, d.y + Math.sin(a) * rr_ * .8); } c.closePath(); c.fill(); c.globalAlpha = 1; }
  // spawn pads and the vitamin mine
  if (mode === 'grab') {
    for (const u of units) { const bl = u.team === 'blue', g = c.createRadialGradient(u.sx, u.sy, 4, u.sx, u.sy, 32); g.addColorStop(0, bl ? 'rgba(56,191,255,.55)' : 'rgba(255,59,92,.55)'); g.addColorStop(1, bl ? 'rgba(56,191,255,.15)' : 'rgba(255,59,92,.15)'); c.fillStyle = g; c.strokeStyle = bl ? '#38BFFF' : '#FF3B5C'; c.lineWidth = 3; c.beginPath(); c.arc(u.sx, u.sy, 30, 0, TAU); c.fill(); c.setLineDash([8, 6]); c.lineDashOffset = now * 12; c.stroke(); c.setLineDash([]); }
    const mx = 9.5 * TS, my = 13.5 * TS, k = 1 - mineT / 6.5;
    const sg = c.createRadialGradient(mx, my, 10, mx, my, 48); sg.addColorStop(0, '#8a6a46'); sg.addColorStop(1, '#4d331b'); c.fillStyle = sg; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(mx, my, 38, 0, TAU); c.fill(); c.stroke();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.fillStyle = i % 2 ? '#a7865c' : '#7b5a36'; c.beginPath(); c.arc(mx + Math.cos(a) * 30, my + Math.sin(a) * 30, 6, 0, TAU); c.fill(); }
    c.fillStyle = '#1c0f08'; c.beginPath(); c.arc(mx, my, 22, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter'; glowAt(c, 'rgba(180,130,255,1)', mx, my, 70 + k * 50, .5 + .4 * Math.sin(now * 3)); c.globalCompositeOperation = 'source-over';
    c.save(); c.translate(mx, my); c.rotate(now * .8); c.fillStyle = '#c7a6ff'; c.strokeStyle = INK; c.lineWidth = 2; const s = 9 + k * 6; c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .7, 0); c.lineTo(0, s); c.lineTo(-s * .7, 0); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  // ground effects
  for (const zz of zones) {
    const k = zz.t / zz.full;
    if (zz.kind === 'calm') { const g = c.createRadialGradient(zz.x, zz.y, 10, zz.x, zz.y, zz.r); g.addColorStop(0, 'rgba(167,123,255,.12)'); g.addColorStop(.8, 'rgba(167,123,255,.28)'); g.addColorStop(1, 'rgba(200,170,255,.5)'); c.fillStyle = g; c.strokeStyle = 'rgba(220,200,255,.9)'; c.lineWidth = 4; c.beginPath(); c.arc(zz.x, zz.y, zz.r, 0, TAU); c.fill(); c.setLineDash([12, 10]); c.lineDashOffset = -now * 30; c.stroke(); c.setLineDash([]); A.txt('z', zz.x - 30 + Math.sin(now * 2) * 8, zz.y - 20 - (now * 30 % 40), 22, '#e3d4ff'); A.txt('Z', zz.x + 26, zz.y + 10 - ((now * 30 + 20) % 40), 28, '#e3d4ff'); }
    else if (zz.kind === 'beam') { const g = c.createLinearGradient(zz.x - 30, 0, zz.x + 30, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(200,240,255,' + k * .8 + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(zz.x - 30, zz.y - 260, 60, 280); c.strokeStyle = 'rgba(160,230,255,' + k + ')'; c.lineWidth = 4; c.beginPath(); c.ellipse(zz.x, zz.y + 18, 40 * (1.4 - k * .4), 14 * (1.4 - k * .4), 0, 0, TAU); c.stroke(); }
    else if (zz.kind === 'flash') { c.globalCompositeOperation = 'lighter'; glowAt(c, 'rgba(255,235,200,1)', zz.x, zz.y, zz.r * 2.6, k); c.globalCompositeOperation = 'source-over'; }
    else { c.strokeStyle = zz.col; c.globalAlpha = k; c.lineWidth = 12 * k + 2; c.beginPath(); c.arc(zz.x, zz.y, zz.r * (1.05 - k * .5), 0, TAU); c.stroke(); if (zz.kind === 'ko') { c.lineWidth = 3; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + zz.x, d0 = zz.r * (1 - k) * .6, d1 = d0 + 26 * k; c.beginPath(); c.moveTo(zz.x + Math.cos(a) * d0, zz.y + Math.sin(a) * d0); c.lineTo(zz.x + Math.cos(a) * d1, zz.y + Math.sin(a) * d1); c.stroke(); } } c.globalAlpha = 1; }
  }
  for (const l of lobs) { const mine = l.team === me.team, k = Math.min(1, l.t); c.strokeStyle = mine ? 'rgba(56,191,255,.9)' : 'rgba(255,59,92,.95)'; c.fillStyle = mine ? 'rgba(56,191,255,.14)' : 'rgba(255,59,92,.2)'; c.lineWidth = 3; c.beginPath(); c.arc(l.x1, l.y1, l.r, 0, TAU); c.fill(); c.stroke(); c.fillStyle = mine ? 'rgba(56,191,255,.25)' : 'rgba(255,59,92,.3)'; c.beginPath(); c.arc(l.x1, l.y1, l.r * k, 0, TAU); c.fill();
    c.fillStyle = 'rgba(10,0,25,' + (.15 + k * .25) + ')'; c.beginPath(); c.ellipse(lerp(l.x0, l.x1, k), lerp(l.y0, l.y1, k), (l.big ? 30 : 18) * (.6 + k * .4), (l.big ? 12 : 7) * (.6 + k * .4), 0, 0, TAU); c.fill(); }
  for (const v of vits) vitamin(c, v.x, v.y, v.k, 14, now, true);
  for (const q of cubes) { const b = Math.sin(now * 4 + q.x) * 3; c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(q.x, q.y + 15, 14, 5, 0, 0, TAU); c.fill(); if (Q) { c.globalCompositeOperation = 'lighter'; glowAt(c, 'rgba(120,255,160,1)', q.x, q.y + b, 70, .45); c.globalCompositeOperation = 'source-over'; } const g = c.createLinearGradient(q.x - 13, q.y - 13, q.x + 13, q.y + 13); g.addColorStop(0, '#9dffc0'); g.addColorStop(1, '#1fa85a'); c.fillStyle = g; c.strokeStyle = INK; c.lineWidth = 3; rr(c, q.x - 13, q.y - 13 + b, 26, 26, 6); c.fill(); c.stroke(); A.txt('⚡', q.x, q.y + 7 + b, 16, '#fff'); }
  // walls, boxes and brawlers, back to front
  const list = [];
  for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) { const t = grid[r][q]; if (t === '#' || t === 'b') list.push({ y: r * TS + TS, w: t, q, r }); }
  for (const u of units) if (u.alive) list.push({ y: u.y + u.r * .4, u });
  list.sort((p, q) => p.y - q.y);
  for (const it of list) {
    if (it.w) { const X = it.q * TS, Y = it.r * TS;
      if (it.w === '#') c.drawImage(wallSprite(hsh(it.q, it.r, 7) < .25 ? 1 : 0), X - 2, Y - 13);
      else { const hp = boxHP[it.r * W_ + it.q], hk = hp < 2600 ? (Math.sin(now * 40) * (1 - hp / 2600) * 2) : 0; c.drawImage(boxSprite(), X + hk, Y - 8); if (hp < 2600) { c.fillStyle = INK; rr(c, X + 6, Y - 20, TS - 12, 8, 4); c.fill(); c.fillStyle = '#7dff9a'; rr(c, X + 7, Y - 19, (TS - 14) * hp / 2600, 6, 3); c.fill(); } }
    } else { const u = it.u; if (!seenBy(me.team, u)) continue;
      const hidden = inBush(u) && T - u.lastShot >= .7;
      if (u.sup >= 1 && Q) { c.globalCompositeOperation = 'lighter'; glowAt(c, 'rgba(255,210,63,1)', u.x, u.y, u.r * 4.2, .35 + .2 * Math.sin(now * 8)); c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(255,230,120,.9)'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = now * 3 + i * 2.1; c.beginPath(); c.arc(u.x, u.y, u.r + 12, a, a + .7); c.stroke(); } }
      else if (u.sup >= 1) { c.strokeStyle = 'rgba(255,210,63,' + (.5 + .4 * Math.sin(now * 8)) + ')'; c.lineWidth = 4; c.beginPath(); c.arc(u.x, u.y, u.r + 10, 0, TAU); c.stroke(); }
      if (u.inv > 0 && T > 1) { const g = c.createRadialGradient(u.x, u.y, u.r * .5, u.x, u.y, u.r + 14); g.addColorStop(0, 'rgba(160,220,255,0)'); g.addColorStop(1, 'rgba(160,220,255,.45)'); c.fillStyle = g; c.beginPath(); c.arc(u.x, u.y, u.r + 14, 0, TAU); c.fill(); }
      if (u.fast > 0) A.puff(u.x, u.y + u.r * .7, 1, 'rgba(255,140,180,.7)', 30, 4);
      drawBrawler(c, u.h, u.x, u.y, u.r * 1.18, u.face, teamCol(u), now, { walk: Math.hypot(u.vx, u.vy) > 20 ? u.walk : 0, hit: u.hit, alpha: hidden ? .55 : 1, angry: u.team !== me.team, recoil: u.recoil, flash: u.flash });
      if (u.slow > 0) A.txt('💤', u.x + u.r, u.y - u.r, 14);
    }
  }
  // projectiles: glow, trail, body
  for (const s of shots) {
    if (Q) { s.tr = s.tr || []; s.tr.push(s.x, s.y); if (s.tr.length > 12) s.tr.splice(0, 2); }
    const gc = SHOT_GLOW[s.kind] || 'rgba(255,255,255,1)';
    if (Q && s.tr && s.tr.length > 3 && s.kind !== 'wave') { c.lineCap = 'round'; for (let i = 2; i < s.tr.length; i += 2) { const k = i / s.tr.length; c.strokeStyle = gc.replace(/[\d.]+\)$/, (k * .55).toFixed(2) + ')'); c.lineWidth = s.r * 1.6 * k; c.beginPath(); c.moveTo(s.tr[i - 2], s.tr[i - 1]); c.lineTo(s.tr[i], s.tr[i + 1]); c.stroke(); } }
    if (Q) { c.globalCompositeOperation = 'lighter'; glowAt(c, gc, s.x, s.y, s.kind === 'wave' ? 150 : s.r * 5, .55); c.globalCompositeOperation = 'source-over'; }
    c.strokeStyle = INK; c.lineWidth = 2.5;
    if (s.kind === 'wave') { c.save(); c.translate(s.x, s.y); c.rotate(s.a); const g = c.createLinearGradient(-60, 0, 30, 0); g.addColorStop(0, 'rgba(40,140,255,.2)'); g.addColorStop(1, 'rgba(140,220,255,.95)'); c.fillStyle = g; c.beginPath(); c.arc(-20, 0, 48, -1.15, 1.15); c.arc(-36, 0, 34, 1.15, -1.15, true); c.closePath(); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(-20, 0, 48, -1.1, 1.1); c.stroke(); c.restore(); if (Q && R() < .6) A.puff(s.x, s.y, 1, ['#bfe9ff', '#fff'], 90, 4); }
    else if (s.kind === 'drop') { const g = c.createRadialGradient(s.x - 3, s.y - 3, 1, s.x, s.y, s.r); g.addColorStop(0, '#ffffff'); g.addColorStop(.4, '#9adfff'); g.addColorStop(1, '#2a8fe0'); c.fillStyle = g; c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.fill(); c.stroke(); }
    else if (s.kind === 'leaf') { c.fillStyle = '#5ad06b'; c.beginPath(); c.ellipse(s.x, s.y, s.r + 2, s.r - 2, s.a, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = 'rgba(20,90,40,.8)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(s.x - Math.cos(s.a) * 7, s.y - Math.sin(s.a) * 7); c.lineTo(s.x + Math.cos(s.a) * 7, s.y + Math.sin(s.a) * 7); c.stroke(); }
    else if (s.kind === 'heart') { c.fillStyle = '#ff7aa8'; heart(c, s.x, s.y, 7.5); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(s.x - 3, s.y - 2, 2, 0, TAU); c.fill(); }
    else if (s.kind === 'dart') { c.save(); c.translate(s.x, s.y); c.rotate(s.a); c.fillStyle = '#e3d4ff'; c.beginPath(); c.moveTo(15, 0); c.lineTo(-12, -5); c.lineTo(-8, 0); c.lineTo(-12, 5); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#ffd23f'; c.fillRect(-14, -2, 6, 4); c.restore(); }
  }
  // bushes on top (see-through near your team), swaying
  for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) if (grid[r][q] === '*') {
    const X = q * TS + TS / 2, Y = r * TS + TS / 2, near = units.some(u => u.alive && u.team === me.team && Math.abs(u.x - X) < TS * 1.1 && Math.abs(u.y - Y) < TS * 1.1);
    const inside = units.some(u => u.alive && Math.abs(u.x - X) < TS * .6 && Math.abs(u.y - Y) < TS * .6 && Math.hypot(u.vx, u.vy) > 20), sw = Math.sin(now * 1.6 + q * .7 + r) * .05 + (inside ? Math.sin(now * 25) * .06 : 0);
    const sp = bushSprite(hsh(q, r, 5) < .2 ? 1 : 0), S = sp.width;
    c.globalAlpha = near ? .42 : 1; c.save(); c.translate(X, Y + S / 2 - 8); c.transform(1, 0, sw, 1, 0, 0); c.drawImage(sp, -S / 2, -S + 8); c.restore(); c.globalAlpha = 1;
  }
  // lobbed melons in the air
  for (const l of lobs) { const k = Math.min(1, l.t), x = lerp(l.x0, l.x1, k), y = lerp(l.y0, l.y1, k) - Math.sin(k * Math.PI) * (l.big ? 150 : 100), s = l.big ? 26 : 15; c.save(); c.translate(x, y); c.rotate(k * 9);
    const g = c.createRadialGradient(-s * .4, -s * .4, 1, 0, 0, s * 1.3); g.addColorStop(0, '#8af0b0'); g.addColorStop(.5, '#36b56f'); g.addColorStop(1, '#1a6b40'); c.fillStyle = g; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, s * 1.2, s, 0, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = '#1f7a45'; c.lineWidth = s / 5; c.beginPath(); c.moveTo(-s * .6, -s * .7); c.quadraticCurveTo(0, 0, -s * .6, s * .7); c.moveTo(s * .3, -s * .9); c.quadraticCurveTo(s * .7, 0, s * .3, s * .9); c.stroke(); c.restore(); }
  // smog
  if (mode === 'sd' && T > smogStart - 3) {
    const h = safeHalf(), cx = mw / 2;
    if (T > smogStart) {
      c.fillStyle = 'rgba(110,160,50,.42)'; c.fillRect(-TS * 8, -TS * 8, mw + TS * 16, cx - h + TS * 8); c.fillRect(-TS * 8, cx + h, mw + TS * 16, mh); c.fillRect(-TS * 8, cx - h, cx - h + TS * 8, h * 2); c.fillRect(cx + h, cx - h, mw, h * 2);
      if (Q) for (let i = 0; i < 28; i++) { const side = i % 4, f = hsh(i, 1, 2) + now * .03 * (i % 2 ? 1 : -1), p = ((f % 1) + 1) % 1, along = -h + p * h * 2, off = h + 10 + Math.sin(now * .8 + i) * 14; const px = side === 0 ? cx + along : side === 1 ? cx + off : side === 2 ? cx - along : cx - off, py = side === 0 ? cx - off : side === 1 ? cx + along : side === 2 ? cx + off : cx - along; glowAt(c, 'rgba(150,200,70,.9)', px, py, 140, .55); }
      c.strokeStyle = 'rgba(210,255,130,.85)'; c.lineWidth = 4; c.setLineDash([16, 12]); c.lineDashOffset = now * 40; c.strokeRect(cx - h, cx - h, h * 2, h * 2); c.setLineDash([]);
    } else { c.strokeStyle = 'rgba(200,255,120,' + (.4 + .4 * Math.sin(now * 8)) + ')'; c.lineWidth = 4; c.strokeRect(TS * .2, TS * .2, mw - TS * .4, mh - TS * .4); }
  }
  // drifting dust / pollen / spray
  if (Q && A.state !== 'home') {
    const mc = MOTE[DECO[M.name] || 'sand'];
    while (motes.length < 34) motes.push({ x: x0 + R() * (x1 - x0), y: y0 + R() * (y1 - y0), s: 1 + R() * 2.5, p: R() * 9, v: 6 + R() * 12 });
    for (const m of motes) { m.x += Math.sin(now * .5 + m.p) * .25; m.y -= m.v / 60; if (m.x < x0 || m.x > x1 || m.y < y0 || m.y > y1) { m.x = x0 + R() * (x1 - x0); m.y = y1 - 4; } c.fillStyle = mc + (.35 + .3 * Math.sin(now * 2 + m.p)) + ')'; c.beginPath(); c.arc(m.x, m.y, m.s, 0, TAU); c.fill(); }
  }
  // aim guide
  if (me.alive && A.state === 'play') {
    let a = null, d = null, sup = false;
    if (aimStick && aimStick.len > 18) { a = aimStick.a; d = aimStick.k; sup = aimStick.sup; }
    else if (mouse && T - lastMouse < 3 && !A.touch) { a = Math.atan2(mouse.wy - me.y, mouse.wx - me.x); d = Math.hypot(mouse.wx - me.x, mouse.wy - me.y); sup = mouse.sup; }
    if (a !== null) aimGuide(c, me, a, d, sup);
  }
  A.drawFx();
  // name tags and health bars (white "lost health" bar trails behind)
  for (const u of units) {
    if (!u.alive || !seenBy(me.team, u)) continue;
    u.hpShow = u.hpShow === undefined || u.hpShow < u.hp ? u.hp : u.hpShow - Math.max(u.max * .5 / 60, (u.hpShow - u.hp) * .06);
    const w = 60, y = u.y - u.r - (u.h === 'squirt' || u.h === 'zen' ? 38 : 30), col = teamCol(u);
    c.fillStyle = INK; rr(c, u.x - w / 2 - 2, y - 2, w + 4, 13, 6); c.fill();
    c.fillStyle = 'rgba(255,255,255,.85)'; rr(c, u.x - w / 2, y, w * clamp(u.hpShow / u.max, 0, 1), 9, 4.5); c.fill();
    const g = c.createLinearGradient(0, y, 0, y + 9); g.addColorStop(0, shade(col, .35)); g.addColorStop(1, shade(col, -.15)); c.fillStyle = g; rr(c, u.x - w / 2, y, Math.max(4, w * clamp(u.hp / u.max, 0, 1)), 9, 4.5); c.fill();
    c.font = '900 11px Nunito,sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = INK; c.strokeText(Math.ceil(u.hp), u.x, y + 9); c.fillStyle = '#fff'; c.fillText(Math.ceil(u.hp), u.x, y + 9);
    A.txt(u.name + (u.power ? ' ⚡' + u.power : ''), u.x, y - 6, 12, u === me ? '#fff' : col);
    if (u === me) { for (let i = 0; i < 3; i++) { const f = clamp(u.ammo - i, 0, 1); c.fillStyle = INK; rr(c, u.x - 30 + i * 20.5, y + 14, 19, 8, 3); c.fill(); c.fillStyle = f >= 1 ? '#ff9f1c' : 'rgba(255,159,28,.45)'; if (f > .05) { rr(c, u.x - 29 + i * 20.5, y + 15, 17 * f, 6, 2.5); c.fill(); } } }
    if (mode === 'grab' && u.carry) { vitamin(c, u.x - 12, y - 30, 4, 9, now, false); A.txt('' + u.carry, u.x + 6, y - 22, 16, '#fff', 'left'); }
  }
  c.restore();
  // post: vignette and low-health warning
  const vk = W + 'x' + H; if (vigKey !== vk) { vigKey = vk; vig = canvas(W, H); const v = vig.getContext('2d'), g = v.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .62); g.addColorStop(0, 'rgba(15,5,35,0)'); g.addColorStop(1, 'rgba(15,5,35,.38)'); v.fillStyle = g; v.fillRect(0, 0, W, H); }
  c.drawImage(vig, 0, 0);
  if (A.state === 'play' && me.alive && me.hp < me.max * .35) { const p = .25 + .2 * Math.sin(now * 6), g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.hypot(W, H) * .6); g.addColorStop(0, 'rgba(255,0,40,0)'); g.addColorStop(1, 'rgba(255,0,40,' + p + ')'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  if (A.state === 'home') return;
  hud(c, W, H, now);
}
function aimGuide(c, u, a, d, sup) {
  const H = u.H, col = sup ? 'rgba(255,210,63,.42)' : 'rgba(255,255,255,.32)', rng = sup ? H.sRange : H.range;
  c.save(); c.fillStyle = col;
  if (H.lob || (sup && u.h === 'zen')) { const dd = clamp(d === null ? rng * .7 : d, sup && u.h === 'zen' ? 0 : 110, rng), x = u.x + Math.cos(a) * dd, y = u.y + Math.sin(a) * dd, rad = sup ? 150 : 78;
    c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill(); c.strokeStyle = col; c.lineWidth = 4; c.setLineDash([10, 10]); c.beginPath(); c.moveTo(u.x, u.y); c.quadraticCurveTo((u.x + x) / 2, (u.y + y) / 2 - 90, x, y); c.stroke(); c.setLineDash([]); }
  else if (sup && u.h === 'pulse') { c.beginPath(); c.arc(u.x, u.y, 300, 0, TAU); c.fill(); }
  else { c.translate(u.x, u.y); c.rotate(a); const wd = u.h === 'broc' && !sup ? null : sup && u.h === 'squirt' ? 70 : sup ? u.r * 2 : 22;
    if (wd === null) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, rng, -.32, .32); c.closePath(); c.fill(); }
    else if (u.h === 'pulse' && !sup) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, rng, -.13, .13); c.closePath(); c.fill(); }
    else { rr(c, 0, -wd / 2, rng, wd, wd / 2); c.fill(); } }
  c.restore();
}
function panel(c, x, y, w, h, r, top, bot) { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; rr(c, x, y, w, h, r); c.fill(); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 1.5; rr(c, x + 1, y + 1, w - 2, h - 2, r); c.stroke(); }
function hud(c, W, H, now) {
  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  if (mode === 'grab') {
    const bN = units.filter(u => u.team === 'blue').reduce((s, u) => s + u.carry, 0), rN = units.filter(u => u.team === 'red').reduce((s, u) => s + u.carry, 0), pw = 260, px = W / 2 - pw / 2;
    c.save(); if (W < 560) c.translate(0, 54);
    panel(c, px, 8, pw, 46, 16, 'rgba(40,24,80,.9)', 'rgba(16,8,36,.9)');
    panel(c, px + 6, 14, 80, 34, 12, '#5fd0ff', '#1d86d6'); panel(c, px + pw - 86, 14, 80, 34, 12, '#ff6b85', '#c4203f');
    vitamin(c, px + 28, 30, 4, 10, now, false); A.txt('' + bN, px + 62, 41, 24); vitamin(c, px + pw - 64, 30, 2, 10, now, false); A.txt('' + rN, px + pw - 30, 41, 24);
    A.txt(clock(Math.max(0, 150 - T)), W / 2, 40, 22, T > 120 ? '#ff8fa3' : '#fff');
    for (const [n, x0, col, dir] of [[bN, px + 6, '#38BFFF', 1], [rN, px + pw - 6, '#FF3B5C', -1]]) for (let i = 0; i < 10; i++) { c.fillStyle = i < n ? col : 'rgba(255,255,255,.15)'; c.fillRect(x0 + dir * i * 8 - (dir < 0 ? 6 : 0), 58, 6, 5); }
    if (lead) { const col = lead === me.team ? '#7fd3ff' : '#ff8fa3', s = 1 + (cd % 1) * .25; A.txt('' + Math.max(0, Math.ceil(cd)), W / 2, 112, 48 * s, col); A.txt(lead === me.team ? 'Your team wins in…' : 'Red team wins in…', W / 2, 136, 16, col); }
    c.restore();
  } else {
    c.save(); if (W < 560) c.translate(0, 54);
    const left = units.filter(u => u.alive).length; panel(c, W / 2 - 110, 8, 220, 44, 16, 'rgba(40,24,80,.9)', 'rgba(16,8,36,.9)');
    A.txt('🥊 ' + left + ' left', W / 2 - 40, 38, 20); A.txt('⚡ ' + me.power, W / 2 + 60, 38, 20, '#7dff9a');
    if (T < smogStart) A.txt('Smog in ' + Math.ceil(smogStart - T), W / 2, 76, 15, '#c4ff6b');
    c.restore();
  }
  feed.forEach((f, i) => { c.globalAlpha = Math.min(1, f.t); A.txt(f.text, 12, H * .32 + i * 22, 13, f.col, 'left'); c.globalAlpha = 1; });
  if (banner) A.txt(banner.text, W / 2, H * .3, Math.min(26, W / banner.text.length / .55), banner.col || '#ffd23f');
  if (!me.alive && mode === 'grab') A.txt('Respawning in ' + Math.ceil(me.resp), W / 2, H / 2, 28, '#fff');
  const sb = supBtn(); panel(c, sb.x - sb.r, sb.y - sb.r, sb.r * 2, sb.r * 2, sb.r, 'rgba(60,36,110,.85)', 'rgba(16,8,36,.85)');
  c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 7; c.beginPath(); c.arc(sb.x, sb.y, sb.r - 4, 0, TAU); c.stroke();
  c.strokeStyle = me.sup >= 1 ? '#ffd23f' : 'rgba(255,210,63,.75)'; c.beginPath(); c.arc(sb.x, sb.y, sb.r - 4, -Math.PI / 2, -Math.PI / 2 + TAU * me.sup); c.stroke();
  if (me.sup >= 1) { c.globalCompositeOperation = 'lighter'; glowAt(c, 'rgba(255,210,63,1)', sb.x, sb.y, sb.r * 3.4, .45 + .25 * Math.sin(now * 7)); c.globalCompositeOperation = 'source-over'; }
  A.txt('★', sb.x, sb.y + 9, 26, me.sup >= 1 ? '#fff' : 'rgba(255,255,255,.5)'); A.txt(A.touch ? 'SUPER' : 'SUPER (E)', sb.x, sb.y + sb.r + 16, 11, '#ffd23f');
  if (A.touch) {
    const ab = atkBtn(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.fillStyle = 'rgba(255,90,90,.18)'; c.beginPath(); c.arc(ab.x, ab.y, ab.r, 0, TAU); c.fill(); c.stroke(); A.txt('🎯', ab.x, ab.y + 9, 26);
    if (aimStick) { const o = aimStick.sup ? sb : { x: aimStick.x, y: aimStick.y }; c.fillStyle = aimStick.sup ? 'rgba(255,210,63,.5)' : 'rgba(255,90,90,.5)'; c.beginPath(); c.arc(o.x + Math.cos(aimStick.a) * Math.min(aimStick.len, 50), o.y + Math.sin(aimStick.a) * Math.min(aimStick.len, 50), 24, 0, TAU); c.fill(); }
    if (stick) { c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 3; c.beginPath(); c.arc(stick.x, stick.y, 50, 0, TAU); c.stroke(); const d = Math.hypot(stick.dx, stick.dy), k = Math.min(1, 50 / (d || 1)); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(stick.x + stick.dx * k, stick.y + stick.dy * k, 22, 0, TAU); c.fill(); }
    else if (T < 8) A.txt('Drag here to move', W * .22, H - 60, 15, 'rgba(255,255,255,.7)');
  } else if (T < 9) A.txt('WASD move · Click to shoot · E or right-click for Super · Space auto-aims', W / 2, H - 24, 14, 'rgba(255,255,255,.85)');
}

// ---------------- input ----------------
function toWorld(x, y) { const z = zoomF(); return { wx: cam.x + (x - A.W / 2) / z, wy: cam.y + (y - A.H / 2) / z }; }
function fireAuto(sup) { const H = me.H, t = autoTarget(me, (sup ? H.sRange : H.range) * 1.05); const a = t ? ang(me, t) : me.face, d = t ? dist(me, t) : (sup ? H.sRange : H.range) * .7; if (sup) { if (me.h === 'zen' && !t) trySuper(me, a, 0); else trySuper(me, a, d); } else tryFire(me, a, d); }
function ptr(n, x, y, e) {
  const mouseLike = e.pointerType === 'mouse';
  if (mouseLike) {
    const w = toWorld(x, y); mouse = Object.assign(mouse || {}, w); lastMouse = T;
    if (n === 'down') { const sb = supBtn(); if (e.button === 2 || Math.hypot(x - sb.x, y - sb.y) < sb.r) { mouse.sup = true; if (Math.hypot(x - sb.x, y - sb.y) < sb.r) fireAuto(true); else trySuper(me, Math.atan2(w.wy - me.y, w.wx - me.x), Math.hypot(w.wx - me.x, w.wy - me.y)); } else { mouse.down = true; mouse.sup = false; } }
    if (n === 'up') { mouse.down = false; mouse.sup = false; }
    return;
  }
  A.touch = true;
  if (n === 'down') {
    const sb = supBtn(), ab = atkBtn();
    if (Math.hypot(x - sb.x, y - sb.y) < sb.r + 14) aimStick = { id: e.pointerId, x: sb.x, y: sb.y, sup: true, len: 0, a: me.face, k: null };
    else if (x > A.W * .5 || Math.hypot(x - ab.x, y - ab.y) < ab.r + 20) aimStick = { id: e.pointerId, x, y, sup: false, len: 0, a: me.face, k: null };
    else stick = { id: e.pointerId, x, y, dx: 0, dy: 0 };
    return;
  }
  if (stick && e.pointerId === stick.id) {
    if (n === 'up') stick = null;
    else { stick.dx = x - stick.x; stick.dy = y - stick.y; const d = Math.hypot(stick.dx, stick.dy); if (d > 60) { stick.x += stick.dx * (1 - 60 / d); stick.y += stick.dy * (1 - 60 / d); stick.dx = x - stick.x; stick.dy = y - stick.y; } }
  } else if (aimStick && e.pointerId === aimStick.id) {
    const dx = x - aimStick.x, dy = y - aimStick.y; aimStick.len = Math.hypot(dx, dy);
    if (aimStick.len > 6) aimStick.a = Math.atan2(dy, dx);
    const rng = aimStick.sup ? me.H.sRange : me.H.range; aimStick.k = clamp(aimStick.len / 70, 0, 1) * rng;
    if (n === 'up') { const s = aimStick; aimStick = null; if (s.len < 18) fireAuto(s.sup); else if (s.sup) trySuper(me, s.a, s.k); else tryFire(me, s.a, s.k); }
  }
}
addEventListener('keydown', e => { if (A.state !== 'play' || e.repeat) return; if (e.code === 'KeyE' || e.code === 'KeyQ' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { if (mouse && T - lastMouse < 4 && !A.touch) trySuper(me, Math.atan2(mouse.wy - me.y, mouse.wx - me.x), Math.hypot(mouse.wx - me.x, mouse.wy - me.y)); else fireAuto(true); } });

// ---------------- menu ----------------
const portraits = {};
function portraitImg(h) {
  if (portraits[h]) return portraits[h];
  const cv = document.createElement('canvas'); cv.width = cv.height = 120; const c = cv.getContext('2d');
  drawBrawler(c, h, 60, 64, 34, Math.PI / 2, null, 0, {}); return (portraits[h] = cv.toDataURL());
}
const MENU_CSS = '.bw-modes{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.bw-modes button{padding:10px;border-radius:14px;background:#33236f;color:#fff;font-weight:900;font-size:15px;line-height:1.2}.bw-modes button small{display:block;font-weight:700;font-size:12px;color:#d9d2f2}.bw-modes button.sel,.bw-team button.sel{box-shadow:0 0 0 3px #ffd23f;background:#46319a}' +
  '.bw-team{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-top:10px}.bw-team button{padding:4px 2px 6px;border-radius:14px;background:#33236f;color:#fff;font-weight:900;font-size:12px}.bw-team img{width:100%;max-width:64px;display:block;margin:0 auto}.bw-team button:disabled{filter:grayscale(1) brightness(.55);cursor:default}' +
  '.bw-info{margin-top:8px;padding:10px;border-radius:14px;background:rgba(255,255,255,.06);font-size:13.5px;text-align:left;color:#d9d2f2}.bw-info b{color:#ffd23f}.bw-tro{font-weight:900;color:#ffd23f;margin-top:6px}';
function menu() {
  if (!document.getElementById('bw-css')) { const s = document.createElement('style'); s.id = 'bw-css'; s.textContent = MENU_CSS; document.head.appendChild(s); }
  const tr = trophies(), h = pickHero(), m = pickMode(), H = HEROES[h];
  return '<div class="bw-tro">🏆 ' + tr + ' trophies</div>' +
    '<div class="bw-modes"><button data-m="grab" class="' + (m === 'grab' ? 'sel' : '') + '">💎 Vitamin Grab<small>3 vs 3 · grab 10 and hold</small></button><button data-m="sd" class="' + (m === 'sd' ? 'sel' : '') + '">🥊 Showdown<small>6 brawlers · last one standing</small></button></div>' +
    '<div class="bw-team">' + ORDER.map(k => { const q = HEROES[k], ok = tr >= q.unlock; return '<button data-h="' + k + '"' + (ok ? '' : ' disabled') + ' class="' + (k === h ? 'sel' : '') + '"><img alt="" src="' + portraitImg(k) + '">' + (ok ? q.name : '🔒 ' + q.unlock + '🏆') + '</button>'; }).join('') + '</div>' +
    '<div class="bw-info"><b>' + H.name + ' · ' + H.role + '</b><br>' + H.text + '</div>';
}
function click(b) {
  if (b.dataset.m) { store().set('brawl_mode', b.dataset.m); A.home(); }
  else if (b.dataset.h) { store().set('brawl_hero', b.dataset.h); A.home(); }
}

// ---------------- the game shell ----------------
const A = AF({
  key: 'sprite_brawl', title: 'Sprite Brawl', cap: 5000, medals: [500, 1100, 1700, 2400],
  sub: 'Fast 3-minute brawls with healthy-habit heroes. Win to earn trophies and unlock new brawlers.',
  how: '<b>Move:</b> WASD / arrows or drag on the left. <b>Shoot:</b> click, or drag the 🎯 on the right (tap it to auto-aim). <b>Super:</b> fill the ★ by hitting enemies, then press <b>E</b> or the ★. Hide in bushes!',
  facts: ['Teamwork matters in health too: people with strong friendships tend to live longer.', 'Vitamin C helps your body heal cuts and fight off colds.', 'Vitamin D comes from sunlight and helps build strong bones.', 'Short, intense bursts of exercise still count toward your 60 active minutes a day.', 'Taking a break and breathing slowly calms your body after stress, like regen in a bush.'],
  music: { chords: [0, 5, 3, 7], scale: [0, 2, 4, 7, 9], step: .125, kick: 4 },
  menu, click, ptr, update, draw,
  reset() { setup(); },
  begin() { say(mode === 'grab' ? 'Vitamin Grab! Collect 10 and hold them for 15 seconds' : 'Showdown! Break boxes for power, be the last one standing', 3.2); },
  key_(k) { if (k === 'act') fireAuto(false); }
});

// ---------------- test hook: computer vs computer ----------------
window.__brawl = { A, drawBrawler, get s() { return { T, mode, units: units.map(u => ({ x: Math.round(u.x), y: Math.round(u.y), ammo: +u.ammo.toFixed(2), h: u.h, team: u.team, hp: Math.round(u.hp), carry: u.carry, kos: u.kos, alive: u.alive, power: u.power })), res }; },
  fast(n) { me.bot = me.bot || newBrain(); for (let i = 0; i < n && !ended; i++) update(1 / 30); return ended; },
  sim(m, hero) { A.headless = true; A.store.set('brawl_mode', m || 'grab'); if (hero) A.store.set('brawl_hero', hero); setup(); me.bot = newBrain(); A.state = 'play'; let t = 0; while (!ended && t < 200) { update(1 / 30); t += 1 / 30; } A.headless = false; A.state = 'home'; return Object.assign({ T: Math.round(T), hero: me.h }, res || { timeout: 1 }); } };
A.go();
})();
