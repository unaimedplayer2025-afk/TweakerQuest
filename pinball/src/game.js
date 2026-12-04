// ROWBLEX PINBALL PANDEMONIUM
// Rowblex is the ball. Garf is a bumper. The TweakerQuest bosses sit on the table and fight back.
// Art is painted in code by sprites.js (copied from TweakerQuest). Plain 2D canvas, no libraries.
import { buildSprites, buildProps, buildBall } from './sprites.js';
import Snd from './audio.js';

const TAU = Math.PI * 2;
const W = 20, H = 35, FW = 18.4;     // table size in world units; FW = right edge of the playfield (plunger lane beyond)
const BR = 0.55;                      // ball radius
const G0 = 24;                        // table gravity
const LANE_X = 19.2, LANE_Y = 33.5;
const $ = id => document.getElementById(id);
const cvs = $('game'), ctx = cvs.getContext('2d');
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

const KINDS = {
  rat: { w: 1.25 }, snake: { w: 1.4 }, slime: { w: 1.3 }, crab: { w: 1.3 }, spider: { w: 1.4 }, lizard: { w: 1.6 }, drone: { w: 1.3 },
  prof: { w: 3.6 }, cat: { w: 4.4 }, santa: { w: 4.3 }, mech: { w: 4.6 }, golem: { w: 5.2 },
};
const GOONS = ['rat', 'snake', 'slime', 'crab', 'spider', 'lizard'];
const BOSSES = {
  prof: { name: 'DOC RODSWELL', hp: 18, r: 1.6, col: '#ffd24a', say: ['MY FLIPPERS NOW!', 'Science is just chaos with a clipboard', 'Hold still, gumball!', 'I put polarity in a BLENDER'] },
  cat: { name: 'STEVIE TRIPOD', hp: 24, r: 1.8, col: '#ff9a5a', say: ['three legs, zero mercy', 'this table is my litter box', 'I knock things off tables. PROFESSIONALLY.', 'meow, punk'] },
  santa: { name: 'SANTA CLAWS 9000', hp: 30, r: 1.8, col: '#ff4a4a', say: ['HO HO HOSTILE', 'MERRY CHRISTMAS, ROUND BOY!', "You're on the SCRAP list", 'Fruitcake incoming!', 'My reindeer have lasers. Kidding. They have FACES.'] },
  mech: { name: 'MAJOR GLARE', hp: 36, r: 1.9, col: '#ff3a28', say: ['GLARE PROTOCOL ENGAGED', 'Is that a ROLEZ? FAKE.', 'I will laser your little legs', 'TARGET: ROUND IDIOT'] },
  golem: { name: 'DOOMSLAB', hp: 46, r: 2.1, col: '#c48aff', say: ['I AM THE TABLE NOW', 'GRAVITY WORKS FOR ME', 'FLIP. THE. TABLE.', 'TINY. ROUND. DOOMED.'] },
};
const BOSS_ORDER = ['prof', 'cat', 'santa', 'mech', 'golem'];
const GARF_SAY = ['pfffrrrt', 'excuse me', 'that one was ripe', 'TOOT TOOT', 'my bad', 'the slime made me do it', '*proud walrus noises*'];

// ---------------- table geometry ----------------
const walls = []; // { ax, ay, bx, by, e, kick, t (thickness), oneway, draw, sling }
function wall(ax, ay, bx, by, o = {}) { const w = { ax, ay, bx, by, e: 0.45, kick: 0, t: 0.14, draw: true, ...o }; walls.push(w); return w; }
(function buildTable() {
  const N = 30;
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI, a1 = (i + 1) / N * Math.PI;
    wall(10 + 10 * Math.cos(a0), 10 - 10 * Math.sin(a0), 10 + 10 * Math.cos(a1), 10 - 10 * Math.sin(a1), { e: 0.3 });
  }
  wall(0, 10, 0, 24.5);
  wall(20, 10, 20, 35);
  wall(FW, 12.5, FW, 35, { e: 0.2 });
  wall(FW, 34.2, 20, 34.2, { e: 0.1, draw: false }); // plunger tip
  wall(FW, 6.2, FW, 12.5, { oneway: true, t: 0.08, gate: true }); // lane gate: lets the ball out, never back in
  wall(0, 24.5, 5.0, 29.6);
  wall(FW, 24.5, FW - 5.0, 29.6);
  // slingshots: the long inner face kicks
  wall(1.0, 20.5, 1.0, 25.52);
  wall(1.0, 20.5, 4.0, 28.58, { kick: 13, e: 0.6, sling: -1 });
  wall(FW - 1.0, 20.5, FW - 1.0, 25.52);
  wall(FW - 1.0, 20.5, FW - 4.0, 28.58, { kick: 13, e: 0.6, sling: 1 });
  // little top guides that split the upper lanes
  wall(6.2, 1.6, 6.2, 3.4, { e: 0.5 });
  wall(12.2, 1.6, 12.2, 3.4, { e: 0.5 });
})();
const flippers = [
  { side: -1, px: 5.2, py: 29.8, len: 3.25, ang: 0.5, angV: 0, rest: 0.5, up: -0.5, on: false, glow: 0 },
  { side: 1, px: FW - 5.2, py: 29.8, len: 3.25, ang: 0.5, angV: 0, rest: 0.5, up: -0.5, on: false, glow: 0 },
];
const FLIP_R = 0.36;
function flipDir(f) { return f.side < 0 ? [Math.cos(f.ang), Math.sin(f.ang)] : [-Math.cos(f.ang), Math.sin(f.ang)]; }

// ---------------- state ----------------
let ART, PROPS, BALL_ART, DIALS, TABLE;
const G = {
  mode: 'title', time: 0, score: 0, best: 0, ballsLeft: 3, balls: [], ts: 1, tsTarget: 1, freeze: 0,
  shake: 0, camRot: 0, camTarget: 0, gx: 0, gy: G0, saveT: 0, chain: 0, chainT: 0, mult: 1,
  boss: null, bossIdx: 0, loop: 0, intermission: 0, warpT: 0, flipT: 0, reverseT: 0, tiltT: 0, zeroGT: 0, fogT: 0,
  plunge: 0, plunging: false, msgs: [], goons: [], shots: [], temps: [], parts: [], pops: [], beams: [], bombs: [],
  bumpers: [
    { x: 5.0, y: 10.6, r: 1.15, lit: false, flash: 0, spin: 0, spinV: 1 },
    { x: FW - 5.0, y: 10.6, r: 1.15, lit: false, flash: 0, spin: 0, spinV: 1 },
    { x: FW / 2, y: 14.0, r: 1.15, lit: false, flash: 0, spin: 0, spinV: 1 },
  ],
  garf: { x: FW / 2, y: 19.6, vx: 2.4, face: 1, r: 1.3, hits: 0, flash: 0, bob: 0, say: null, sayT: 0, slideT: 0 },
  goonT: 3, stuckT: 0, nudges: [], ballSaveMsg: 0,
};

// ---------------- helpers: score, text, fx ----------------
function addScore(n, x, y, col = '#ffe27a') {
  const v = Math.round(n * G.mult);
  G.score += v;
  if (x !== undefined) G.pops.push({ x, y, txt: v.toLocaleString(), col, t: 0, big: n >= 5000 });
  return v;
}
function popText(x, y, txt, col = '#fff', big = false) { G.pops.push({ x, y, txt, col, t: 0, big }); }
function banner(txt, col = '#ffd24a', sub = '', dur = 2.2) { G.msgs.push({ txt, col, sub, t: 0, dur }); if (G.msgs.length > 2) G.msgs.shift(); }
function shake(a) { G.shake = Math.max(G.shake, a); }
function burst(x, y, n, col, spd = 8, size = 0.18, life = 0.6, type = 'spark') {
  for (let i = 0; i < n; i++) {
    if (G.parts.length > 600) G.parts.shift();
    const a = Math.random() * TAU, s = spd * (0.3 + Math.random() * 0.9);
    G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.6), max: life, col, size: size * (0.6 + Math.random()), type });
  }
}
function fartCloud(x, y, dirx, n = 14, big = false) {
  for (let i = 0; i < n; i++) {
    G.parts.push({ x, y, vx: dirx * rand(2, 7) + rand(-2, 2), vy: rand(-3, 1.5), life: rand(0.8, 1.6) * (big ? 1.6 : 1), max: 1.6, col: pick(['#9aff4a', '#6fd22a', '#c8ff6a', '#4a8a1a']), size: rand(0.4, 0.9) * (big ? 1.8 : 1), type: 'cloud' });
  }
}
function hitChain(x, y) {
  G.chain++; G.chainT = 2.4;
  G.mult = 1 + Math.floor(G.chain / 5);
  if (G.chain === 10 || G.chain === 25 || G.chain === 50) overvolt();
  else if (G.chain % 5 === 0) popText(x, y - 1, 'CHAIN x' + G.chain, '#9ad8ff', true);
}
function overvolt() {
  for (const b of G.balls) b.volt = 9;
  banner('OVERVOLT!', '#9ad8ff', 'Rowblex is ELECTRIC. Triple boss damage!');
  Snd.surge(2); Snd.zap(); shake(0.7);
  for (const b of G.balls) burst(b.x, b.y, 30, '#bfe8ff', 14, 0.15, 0.5);
}

// ---------------- balls ----------------
function newBall(x = LANE_X, y = LANE_Y, vx = 0, vy = 0) {
  const b = { x, y, vx, vy, rot: 0, rotV: 0, volt: 0, fart: 0, trail: [], hurt: 0, still: 0, id: Math.random() };
  G.balls.push(b); return b;
}
function serveBall() { newBall(); G.saveT = 0; G.saveArmed = true; }
function launchBall(b, power) {
  b.vy = -(37 + 15 * power); b.vx = 0;
  Snd.boing(); Snd.throw(); shake(0.25);
  burst(b.x, b.y + 0.6, 12, '#ffd24a', 6, 0.12, 0.4);
  if (G.saveArmed) { G.saveT = 7; G.saveArmed = false; }
}
function ballInLane(b) { return b.x > FW + 0.1 && b.y > 31 && Math.abs(b.vy) < 2; }

// ---------------- physics ----------------
function closest(px, py, ax, ay, bx, by) {
  const abx = bx - ax, aby = by - ay;
  let t = ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return [ax + abx * t, ay + aby * t];
}
// push ball out of a contact point and bounce it; returns impact speed (0 = no contact)
function resolve(b, cx, cy, minD, e, kick = 0, svx = 0, svy = 0) {
  let dx = b.x - cx, dy = b.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minD * minD) return 0;
  let d = Math.sqrt(d2); if (d < 1e-6) { dx = 0; dy = -1; d = 1; }
  const nx = dx / d, ny = dy / d;
  b.x = cx + nx * minD; b.y = cy + ny * minD;
  const rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny;
  if (vn >= 0) return 0.001;
  const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty;
  b.vx = svx + nx * (-vn * e) + tx * vt * 0.99;
  b.vy = svy + ny * (-vn * e) + ty * vt * 0.99;
  if (kick && -vn > 1.2) { b.vx += nx * kick; b.vy += ny * kick; }
  return -vn;
}
function stepBall(b, dt) {
  b.vx += G.gx * dt; b.vy += G.gy * dt;
  const sp = Math.hypot(b.vx, b.vy), MAX = 58;
  if (sp > MAX) { b.vx *= MAX / sp; b.vy *= MAX / sp; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  // walls
  for (const w of walls) {
    if (w.oneway && b.x > w.ax) continue;
    const [cx, cy] = closest(b.x, b.y, w.ax, w.ay, w.bx, w.by);
    const imp = resolve(b, cx, cy, BR + w.t, w.e, w.kick);
    if (imp > 4) {
      if (w.sling) { Snd.smack(1); addScore(110, cx, cy); hitChain(cx, cy); w.flash = 0.2; burst(cx, cy, 6, '#ffd24a', 6, 0.1, 0.3); }
      else if (imp > 12) Snd.land();
    }
  }
  // flippers
  for (const f of flippers) {
    const [dx, dy] = flipDir(f);
    const tx = f.px + dx * f.len, ty = f.py + dy * f.len;
    const [cx, cy] = closest(b.x, b.y, f.px, f.py, tx, ty);
    const w = f.side < 0 ? f.angV : -f.angV;
    const svx = -w * (cy - f.py), svy = w * (cx - f.px);
    const imp = resolve(b, cx, cy, BR + FLIP_R, 0.28, 0, svx, svy);
    if (imp > 14) { Snd.bonk(); f.glow = 0.25; }
  }
  // ROLEZ bumpers
  for (const p of G.bumpers) {
    const imp = resolve(b, p.x, p.y, BR + p.r, 0.5, 14);
    if (imp > 1.2) hitBumper(p, b);
  }
  // Garf
  const g = G.garf;
  const gi = resolve(b, g.x, g.y, BR + g.r, 0.4, 0, g.vx, 0);
  if (gi > 1.2) hitGarf(b);
  // boss
  const bs = G.boss;
  if (bs && bs.state === 'fight') {
    const bi = resolve(b, bs.x, bs.y, BR + bs.r, 0.55, 15, bs.vx, 0);
    if (bi > 1.2) hitBoss(b);
  }
  // temporary bumpers (flasks, hairballs, reindeer drones)
  for (const t of G.temps) {
    if (t.life <= 0) continue;
    const ti = resolve(b, t.x, t.y, BR + t.r, 0.6, t.kick, t.vx, t.vy);
    if (ti > 1.2 && t.hitCd <= 0) {
      t.hitCd = 0.15; t.flash = 0.2; addScore(t.score || 250, t.x, t.y - 0.6, t.col); hitChain(t.x, t.y);
      if (t.kind === 'drone') { Snd.pop(); t.hp--; if (t.hp <= 0) { t.life = 0; burst(t.x, t.y, 20, '#ff6a3a', 10, 0.2, 0.6); Snd.hit(); addScore(1500, t.x, t.y - 1, '#ff9a6a'); } }
      else if (t.kind === 'flask') { Snd.glass(); } else Snd.squeak();
    }
  }
}
function collideBalls() {
  const bs = G.balls;
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i], b = bs[j];
    let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy);
    if (d >= BR * 2 || d < 1e-6) continue;
    dx /= d; dy /= d;
    const o = (BR * 2 - d) / 2; a.x -= dx * o; a.y -= dy * o; b.x += dx * o; b.y += dy * o;
    const va = a.vx * dx + a.vy * dy, vb = b.vx * dx + b.vy * dy;
    if (va - vb > 0) { const ex = (va - vb) * 0.95; a.vx -= dx * ex; a.vy -= dy * ex; b.vx += dx * ex; b.vy += dy * ex; if (ex > 6) Snd.bonk(); }
  }
}

// ---------------- hits ----------------
function hitBumper(p, b) {
  p.flash = 0.25; p.spinV = 14;
  addScore(p.lit ? 300 : 500, p.x, p.y - 1.4, '#ffd24a'); hitChain(p.x, p.y);
  Snd.tick(true); Snd.catch(); shake(0.15);
  burst(p.x, p.y, 10, '#ffe27a', 9, 0.12, 0.4);
  if (!p.lit) {
    p.lit = true;
    const n = G.bumpers.filter(q => q.lit).length;
    if (n === 3 && G.warpT > 0) { for (const q of G.bumpers) q.lit = false; addScore(5000, p.x, p.y - 2.2, '#7ad0ff'); popText(p.x, p.y - 3, 'WARP BONUS', '#7ad0ff', true); }
    else if (n === 3) timeWarp(); else popText(p.x, p.y - 2.2, 'ROLEZ ' + n + '/3', '#ffd24a', true);
  }
}
function timeWarp() {
  G.warpT = 6.5; G.tsTarget = 0.42;
  for (const q of G.bumpers) q.lit = false;
  banner('ROLEZ TIME WARP!', '#7ad0ff', 'Everything slows down... MULTIBALL!');
  Snd.warp(); Snd.fanfare(); shake(0.5);
  addScore(5000);
  const n = Math.max(0, Math.min(2, 4 - G.balls.length));
  for (let i = 0; i < n; i++) {
    const p = G.bumpers[2];
    setTimeout(() => { if (G.mode !== 'play') return; newBall(p.x + rand(-1, 1), p.y - 2.2, rand(-12, 12), rand(-14, -6)); Snd.pop(); burst(p.x, p.y - 2, 16, '#7ad0ff', 9, 0.14, 0.5); }, 250 + i * 450);
  }
}
function hitGarf(b) {
  const g = G.garf;
  if (g.cd > 0) return; g.cd = 0.12;
  g.hits++; g.flash = 0.25;
  // he lets one rip out the back: the ball rides the gust
  const dirx = b.x < g.x ? -1 : 1;
  b.vx += dirx * 10; b.vy -= 13; b.fart = 1.4;
  fartCloud(g.x - g.face * 1.4, g.y + 0.2, -g.face, 12);
  Snd.fart(false);
  addScore(750, g.x, g.y - 2, '#9aff4a'); hitChain(g.x, g.y);
  g.say = pick(GARF_SAY); g.sayT = 1.4;
  shake(0.25);
  if (g.hits % 6 === 0) megaFart();
}
function megaFart() {
  const g = G.garf;
  banner('GARF MEGA FART!', '#9aff4a', 'The whole table smells like a swamp now');
  Snd.fart(true); setTimeout(() => Snd.fart(true), 220); Snd.walrus();
  fartCloud(g.x, g.y, -1, 30, true); fartCloud(g.x, g.y, 1, 30, true);
  G.fogT = 2.2; shake(1.0);
  for (const b of G.balls) { if (b.x < FW) { b.vy = -42; b.vx = rand(-8, 8); b.fart = 2; } }
  for (const gn of G.goons) gn.dead = 0.01;
  addScore(10000, g.x, g.y - 3, '#9aff4a');
}
function hitBoss(b) {
  const bs = G.boss;
  if (bs.cd > 0) return; bs.cd = 0.12;
  const dmg = b.volt > 0 ? 3 : b.fart > 0 ? 2 : 1;
  bs.hp -= dmg; bs.flash = 0.25; bs.hurt = 0.35;
  addScore(1000 * dmg, bs.x + rand(-1, 1), bs.y - bs.r - 0.6, BOSSES[bs.kind].col); hitChain(bs.x, bs.y);
  Snd.hit(); if (dmg > 1) Snd.zap();
  shake(0.35 + dmg * 0.1); G.freeze = 0.045;
  burst(b.x, b.y, 14, dmg > 1 ? '#bfe8ff' : '#ffb04a', 11, 0.14, 0.5);
  if (b.volt > 0) G.beams.push({ x0: b.x, y0: b.y, x1: bs.x, y1: bs.y, t: 0.18, col: '#bfe8ff', bolt: true });
  if (bs.hp <= 0) killBoss();
  else if (Math.random() < 0.25) bossSay();
}
function hitGoon(gn, b) {
  if (gn.dead) return;
  gn.dead = 0.01;
  b.vx *= 0.9; b.vy = Math.min(b.vy, -4);
  addScore(500, gn.x, gn.y - 1, '#ff9a6a'); hitChain(gn.x, gn.y);
  Snd.squeak(); Snd.smack(0);
  burst(gn.x, gn.y, 16, '#ff6a4a', 8, 0.16, 0.5);
  popText(gn.x, gn.y - 1.8, pick(['SQUISH!', 'BONK!', 'FLATTENED', 'SPLAT', 'GET ROLLED']), '#ffffff');
}

// ---------------- bosses ----------------
function spawnBoss() {
  const kind = BOSS_ORDER[G.bossIdx % 5];
  const B = BOSSES[kind];
  const hp = Math.round(B.hp * (1 + G.loop * 0.6));
  G.boss = { kind, hp, max: hp, x: FW / 2, y: -6, ty: 6.3, vx: 0, r: B.r, state: 'enter', t: 0, atkT: 5, flash: 0, hurt: 0, cd: 0, face: 1, say: null, sayT: 0, attack: null, attackT: 0 };
  banner(B.name, B.col, pick(['has entered the table', 'wants to play pinball', 'is ON the machine']), 2.6);
  Snd.roar(); Snd.alarm(); shake(0.8);
  Snd.setBoss(true);
}
function bossSay(txt) { const bs = G.boss; if (!bs) return; bs.say = txt || pick(BOSSES[bs.kind].say); bs.sayT = 2.0; }
function killBoss() {
  const bs = G.boss, B = BOSSES[bs.kind];
  bs.state = 'dying'; bs.t = 0;
  banner(B.name + ' IS SCRAP!', '#7dff6a', '+1 BALL · JACKPOT!', 3);
  addScore(25000 * (G.loop + 1), bs.x, bs.y - 3, '#7dff6a');
  Snd.die(); Snd.win(); setTimeout(() => Snd.oneUp(), 500);
  shake(1.2); G.freeze = 0.25;
  for (let i = 0; i < 6; i++) setTimeout(() => { burst(bs.x + rand(-2, 2), bs.y + rand(-2, 2), 30, pick(['#ffb04a', '#ff5a3a', '#ffe27a', B.col]), 14, 0.25, 0.9); Snd.hit(); shake(0.6); }, i * 130);
  G.ballsLeft++;
  // end any boss mischief
  G.flipT = Math.min(G.flipT, 0.5); G.reverseT = 0; G.tiltT = 0; G.zeroGT = 0;
  G.bossIdx++;
  if (G.bossIdx % 5 === 0) { G.loop++; banner('ALL BOSSES SCRAPPED!', '#ff6aff', 'The table resets... HARDER. Loop ' + (G.loop + 1), 3.5); }
}
// boss attacks: each returns how long until the next one
const ATTACKS = {
  prof: [
    () => { G.reverseT = 5.5; banner('REVERSE POLARITY!', '#ffd24a', 'Your flippers are swapped!'); bossSay('I rewired your flippers. You are welcome.'); Snd.prof(); Snd.zap(); return 7; },
    () => { bossSay('Taste my homework!'); Snd.throw(); for (let i = 0; i < 3; i++) lob(G.boss.x, G.boss.y, rand(2.5, 15.5), rand(13, 24), 'flask'); return 6; },
    () => { bossSay('MINIONS! Lab coats ON!'); for (let i = 0; i < 3; i++) spawnGoon(); Snd.prof(); return 5; },
  ],
  cat: [
    () => { const s = Math.random() < 0.5 ? -1 : 1; G.tiltT = 4.5; G.tiltDir = s; banner('TABLE TILT!', '#ff9a5a', 'Stevie is leaning on the machine'); bossSay('*pushes table off counter*'); Snd.cat(); shake(0.6); return 7; },
    () => { bossSay('hhhkk... HAIRBALL'); Snd.cat(); for (let i = 0; i < 3; i++) lob(G.boss.x, G.boss.y, rand(2.5, 15.5), rand(12, 22), 'hairball'); return 5.5; },
    () => { bossSay('Squad, get in here'); for (let i = 0; i < 4; i++) spawnGoon(); return 5; },
  ],
  santa: [
    () => { bossSay('ON DASHER! ON BLASTER!'); Snd.santa(); banner('REINDEER DRONES!', '#ff4a4a', 'Smack them out of the sky'); for (let i = 0; i < 4; i++) setTimeout(() => spawnDrone(), i * 500); return 7; },
    () => { bossSay('Fruitcake! Nobody likes it!'); Snd.santa(); for (let i = 0; i < 3; i++) lob(G.boss.x, G.boss.y, rand(2.5, 15.5), rand(14, 26), 'fruitcake'); return 6; },
  ],
  mech: [
    () => { bossSay('GLARE BEAM. CHARGING.'); G.beams.push({ laser: true, t: 0, dur: 3.0, a0: rand(0.7, 1.2), a1: rand(1.9, 2.4) }); Snd.alarm(); return 6.5; },
    () => { bossSay('DEPLOY THE GRUNTS'); for (let i = 0; i < 4; i++) spawnGoon(); Snd.alarm(); return 5; },
    () => { bossSay('Fruitcake missiles. Borrowed from Santa.'); for (let i = 0; i < 4; i++) lob(G.boss.x, G.boss.y, rand(2.5, 15.5), rand(14, 26), 'fruitcake'); return 6; },
  ],
  golem: [
    () => { G.flipT = 7; banner('TABLE FLIP!', '#c48aff', 'Doomslab flipped the whole machine'); bossSay('FLIP. THE. TABLE.'); Snd.roar(); shake(1.2); return 10; },
    () => { bossSay('STOMP STOMP STOMP'); for (let i = 0; i < 3; i++) setTimeout(() => { if (G.mode !== 'play') return; shake(1.1); Snd.chomp(); Snd.roar(); for (const b of G.balls) if (b.x < FW) { b.vx += rand(-14, 14); b.vy += rand(-18, -6); } burst(rand(2, 16), rand(5, 28), 20, '#c48aff', 10, 0.2, 0.6); }, i * 500); return 6; },
    () => { G.zeroGT = 4.5; banner('ZERO GRAVITY!', '#c48aff', 'Rowblex is floating. This is fine.'); bossSay('GRAVITY WORKS FOR ME'); Snd.warp(); return 7.5; },
    () => { bossSay('ALL OF YOU. GET HIM.'); for (let i = 0; i < 5; i++) spawnGoon(); return 5; },
  ],
};
function lob(x0, y0, x1, y1, kind) { G.bombs.push({ x0, y0, x1, y1, t: 0, dur: rand(0.7, 1.1), kind, spin: rand(-8, 8) }); }
function landBomb(bm) {
  if (bm.kind === 'fruitcake') {
    G.temps.push({ kind: 'fruitcake', x: bm.x1, y: bm.y1, r: 0.45, vx: 0, vy: 0, life: 1.6, kick: 6, col: '#ff6a3a', fuse: 1.4, hitCd: 0, flash: 0, score: 100 });
  } else if (bm.kind === 'flask') {
    Snd.glass(); burst(bm.x1, bm.y1, 14, '#7dff6a', 7, 0.14, 0.5);
    G.temps.push({ kind: 'flask', x: bm.x1, y: bm.y1, r: 0.75, vx: 0, vy: 0, life: 9, kick: 11, col: '#7dff6a', hitCd: 0, flash: 0, score: 300 });
  } else {
    Snd.slime();
    G.temps.push({ kind: 'hairball', x: bm.x1, y: bm.y1, r: 0.7, vx: rand(-1.5, 1.5), vy: 0, life: 9, kick: 9, col: '#c89a6a', hitCd: 0, flash: 0, score: 300 });
  }
}
function explode(x, y) {
  burst(x, y, 34, pick(['#ffb04a', '#ff5a3a']), 13, 0.24, 0.7); burst(x, y, 12, '#ffe27a', 6, 0.4, 0.5, 'cloud');
  Snd.hit(); Snd.roar(); shake(0.8);
  for (const b of G.balls) {
    const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
    if (d < 4.2 && d > 0.01) { const f = 26 * (1 - d / 4.2) + 6; b.vx += dx / d * f; b.vy += dy / d * f; b.hurt = 0.4; }
  }
  for (const gn of G.goons) if (Math.hypot(gn.x - x, gn.y - y) < 3.5) gn.dead = 0.01;
  popText(x, y - 1, 'KABOOM', '#ff9a4a', true);
}
function spawnDrone() {
  if (G.mode !== 'play') return;
  const s = Math.random() < 0.5 ? -1 : 1;
  G.temps.push({ kind: 'drone', x: s < 0 ? -1.5 : FW + 1.5, y: rand(11, 22), r: 0.65, vx: -s * rand(3.5, 6), vy: 0, life: 12, kick: 8, col: '#ff6a3a', hitCd: 0, flash: 0, hp: 1, score: 400, bobT: Math.random() * 6 });
  Snd.fly();
}
function spawnGoon() {
  if (G.goons.length >= 9) return;
  const x = rand(2.5, FW - 2.5), y = rand(15.5, 24.5);
  G.goons.push({ kind: pick(GOONS), x, y, vx: (Math.random() < 0.5 ? -1 : 1) * rand(1.2, 2.6), t: Math.random() * 5, throwT: rand(2.5, 6), dead: 0, enter: 0.5, say: Math.random() < 0.4 ? pick(['HEY ORB BOY!', 'nice legs, ball', 'u mad bro?', 'I have a PERMIT', 'my boss is watching', 'is that a ROLEZ? fake.']) : null });
}

// ---------------- input ----------------
const keys = {};
const touchSide = new Map();
let touchPlunge = false;
function swapped() { return (G.flipT > 0) !== (G.reverseT > 0); }
function setFlippers() {
  const L = keys.ArrowLeft || keys.KeyZ || keys.KeyA || keys.ShiftLeft || [...touchSide.values()].includes(-1);
  const R = keys.ArrowRight || keys.Slash || keys.KeyD || keys.ShiftRight || [...touchSide.values()].includes(1);
  const s = swapped();
  const l = s ? R : L, r = s ? L : R;
  if (G.mode === 'play') {
    if (l && !flippers[0].on) Snd.dash();
    if (r && !flippers[1].on) Snd.dash();
  }
  flippers[0].on = !!l; flippers[1].on = !!r;
}
function laneBall() { return G.balls.find(ballInLane); }
function startPlunge() { if (G.mode === 'play' && laneBall() && !G.plunging) { G.plunging = true; G.plunge = 0; } }
function releasePlunge() {
  if (!G.plunging) return;
  G.plunging = false;
  const b = laneBall(); if (b) launchBall(b, Math.min(1, G.plunge));
  G.plunge = 0;
}
function nudge() {
  if (G.mode !== 'play') return;
  const now = G.time;
  if (G.nudgeCd > 0) return; G.nudgeCd = 0.5;
  shake(0.6); Snd.land(); Snd.smack(2);
  for (const b of G.balls) if (b.x < FW) { b.vx += rand(-6, 6); b.vy -= rand(7, 11); }
  G.nudges = G.nudges.filter(t => now - t < 5); G.nudges.push(now);
  if (G.nudges.length >= 4) { G.nudges = []; banner('TILT? NAH.', '#ff6aff', 'This machine has no rules. Garf farts in protest.'); megaFart(); }
}
addEventListener('keydown', e => {
  if (e.repeat) { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); return; }
  Snd.start();
  keys[e.code] = true;
  if (e.code === 'KeyM') { Snd.toggleMute(); return; }
  if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowDown') {
    if (G.mode === 'title' || G.mode === 'over') { if (e.code !== 'ArrowDown') startGame(); }
    else if (laneBall()) startPlunge(); else if (e.code === 'Space') nudge();
  }
  if (e.code === 'ArrowUp' || e.code === 'KeyW') nudge();
  if (e.code === 'KeyP' || e.code === 'Escape') { if (G.mode === 'play') G.mode = 'pause'; else if (G.mode === 'pause') G.mode = 'play'; }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  setFlippers();
});
addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowDown') releasePlunge();
  setFlippers();
});
const swipe = new Map();
cvs.addEventListener('pointerdown', e => {
  Snd.start();
  if (e.pointerType === 'touch') document.body.classList.add('touch');
  if (G.mode !== 'play') return;
  e.preventDefault();
  touchSide.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1);
  swipe.set(e.pointerId, { y: e.clientY, t: performance.now() });
  if (laneBall()) { touchPlunge = true; startPlunge(); }
  setFlippers();
});
function endPointer(e) {
  touchSide.delete(e.pointerId);
  const s = swipe.get(e.pointerId); swipe.delete(e.pointerId);
  if (s && s.y - e.clientY > 70 && performance.now() - s.t < 400) nudge();
  if (touchPlunge && touchSide.size === 0) { touchPlunge = false; releasePlunge(); }
  setFlippers();
}
cvs.addEventListener('pointerup', endPointer);
cvs.addEventListener('pointercancel', endPointer);
cvs.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { for (const k in keys) keys[k] = false; touchSide.clear(); setFlippers(); });
if ('ontouchstart' in window) document.body.classList.add('touch');

// ---------------- game flow ----------------
function resetTable() {
  G.score = 0; G.ballsLeft = 3; G.balls = []; G.goons = []; G.shots = []; G.temps = []; G.parts = []; G.pops = []; G.beams = []; G.bombs = []; G.msgs = [];
  G.chain = 0; G.mult = 1; G.warpT = 0; G.ts = G.tsTarget = 1; G.flipT = G.reverseT = G.tiltT = G.zeroGT = G.fogT = 0; G.camRot = 0;
  G.bossIdx = 0; G.loop = 0; G.boss = null; G.intermission = 0; G.garf.hits = 0;
  for (const p of G.bumpers) p.lit = false;
}
function startGame() {
  Snd.start(); Snd.setScene('game');
  $('title').classList.add('hide'); $('over').classList.add('hide');
  resetTable();
  G.mode = 'play';
  serveBall();
  spawnBoss();
  banner('ROWBLEX PINBALL', '#7dff6a', document.body.classList.contains('touch') ? 'Hold the screen, then let go to launch!' : 'Hold SPACE, then let go to launch!', 3);
  for (let i = 0; i < 2; i++) spawnGoon();
}
function loseBall() {
  G.ballsLeft--;
  G.chain = 0; G.mult = 1;
  for (const b of G.balls) b.volt = 0;
  if (G.ballsLeft <= 0) return gameOver();
  banner('DRAINED!', '#ff5a3a', G.ballsLeft === 1 ? 'LAST BALL. No pressure.' : G.ballsLeft + ' balls left', 2);
  Snd.hurt(); Snd.gameOver ? null : null;
  G.flipT = Math.min(G.flipT, 0.3); G.reverseT = 0; G.tiltT = 0; G.zeroGT = 0;
  setTimeout(() => { if (G.mode === 'play') serveBall(); }, 900);
}
function gameOver() {
  G.mode = 'over';
  Snd.gameOver(); Snd.setBoss(false);
  const best = Math.max(G.score, +(localStorage.getItem('rowblexPinballBest') || 0));
  localStorage.setItem('rowblexPinballBest', best);
  const bossesBeaten = G.bossIdx;
  $('overText').textContent = `Score ${G.score.toLocaleString()} · ${bossesBeaten} boss${bossesBeaten === 1 ? '' : 'es'} scrapped`;
  $('best2').textContent = 'Best: ' + best.toLocaleString();
  $('best').textContent = 'Best: ' + best.toLocaleString();
  setTimeout(() => $('over').classList.remove('hide'), 900);
}

// ---------------- update ----------------
function update(dt) {
  G.time += dt;
  Snd.update(dt);
  // fx always tick
  G.shake = Math.max(0, G.shake - dt * 2.2);
  for (const p of G.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.type === 'cloud') { p.vx *= 0.96; p.vy = p.vy * 0.96 - dt * 1.5; } else { p.vy += 14 * dt; p.vx *= 0.98; } }
  G.parts = G.parts.filter(p => p.life > 0);
  for (const p of G.pops) p.t += dt; G.pops = G.pops.filter(p => p.t < 1.1);
  for (const m of G.msgs) m.t += dt; G.msgs = G.msgs.filter(m => m.t < m.dur);
  if (G.mode === 'pause') return;
  if (G.freeze > 0) { G.freeze -= dt; return; }

  // time scale + camera
  if (G.warpT > 0) { G.warpT -= dt; if (G.warpT <= 0) { G.tsTarget = 1; Snd.tick(false); } else if (Math.floor(G.warpT * 2) !== Math.floor((G.warpT + dt) * 2)) Snd.tick(Math.floor(G.warpT * 2) % 2); }
  G.ts += (G.tsTarget - G.ts) * Math.min(1, dt * 5);
  if (G.flipT > 0) { G.flipT -= dt; if (G.flipT <= 0) { banner('TABLE UNFLIPPED', '#c48aff', '', 1.2); Snd.roar(); } }
  G.camTarget = G.flipT > 0 ? Math.PI : G.tiltT > 0 ? 0.13 * G.tiltDir : 0;
  G.camRot += (G.camTarget - G.camRot) * Math.min(1, dt * 4);
  G.reverseT = Math.max(0, G.reverseT - dt);
  G.tiltT = Math.max(0, G.tiltT - dt);
  G.zeroGT = Math.max(0, G.zeroGT - dt);
  G.fogT = Math.max(0, G.fogT - dt);
  G.nudgeCd = Math.max(0, (G.nudgeCd || 0) - dt);
  G.gx = G.tiltT > 0 ? 11 * G.tiltDir : 0;
  G.gy = G.zeroGT > 0 ? 3 : G0;
  setFlippers();

  const sdt = dt * G.ts;
  if (G.mode === 'play') {
    G.saveT = Math.max(0, G.saveT - sdt);
    G.chainT -= sdt; if (G.chainT <= 0 && G.chain) { G.chain = 0; G.mult = 1; }
    if (G.plunging) { G.plunge = Math.min(1.25, G.plunge + dt * 1.1); if (Math.random() < dt * 20) Snd.charge(); }
  }

  // flippers + balls, in substeps
  const N = 10, h = sdt / N;
  for (let s = 0; s < N; s++) {
    for (const f of flippers) {
      const target = f.on ? f.up : f.rest, spd = f.on ? 34 : 20;
      const prev = f.ang;
      if (f.ang < target) f.ang = Math.min(target, f.ang + spd * h); else f.ang = Math.max(target, f.ang - spd * h);
      f.angV = (f.ang - prev) / h;
    }
    for (const b of G.balls) stepBall(b, h);
    if (G.balls.length > 1) collideBalls();
  }
  for (const f of flippers) f.glow = Math.max(0, f.glow - dt);
  for (const w of walls) if (w.flash) w.flash = Math.max(0, w.flash - dt);

  // per-ball bookkeeping
  for (const b of G.balls) {
    b.rotV = b.vx / BR * 0.9; b.rot += b.rotV * sdt;
    b.volt = Math.max(0, b.volt - sdt); b.fart = Math.max(0, b.fart - sdt); b.hurt = Math.max(0, b.hurt - dt);
    b.trail.push([b.x, b.y]); if (b.trail.length > 12) b.trail.shift();
    if (b.fart > 0 && Math.random() < 0.6) G.parts.push({ x: b.x, y: b.y, vx: rand(-1, 1), vy: rand(-1, 1), life: 0.7, max: 0.7, col: pick(['#9aff4a', '#6fd22a']), size: rand(0.2, 0.45), type: 'cloud' });
    if (b.volt > 0) {
      if (Math.random() < 0.4) G.parts.push({ x: b.x + rand(-0.6, 0.6), y: b.y + rand(-0.6, 0.6), vx: rand(-5, 5), vy: rand(-5, 5), life: 0.25, max: 0.25, col: '#bfe8ff', size: 0.1, type: 'spark' });
      for (const gn of G.goons) if (!gn.dead && Math.hypot(gn.x - b.x, gn.y - b.y) < 4.5 && Math.random() < dt * 3) { G.beams.push({ x0: b.x, y0: b.y, x1: gn.x, y1: gn.y - 0.4, t: 0.15, col: '#bfe8ff', bolt: true }); hitGoon(gn, { vx: b.vx, vy: b.vy }); Snd.zap(); }
    }
    // stuck ball rescue
    const sp = Math.hypot(b.vx, b.vy);
    if (b.x < FW && sp < 0.6 && b.y < 28) { b.still += dt; if (b.still > 2.5) { b.still = 0; b.vy = -18; b.vx = rand(-8, 8); popText(b.x, b.y - 1, 'UNSTUCK!', '#fff'); Snd.boing(); } } else b.still = 0;
    // a ball that rolls back down the lane rests on the plunger again; if no one launches it soon, auto-fire
    if (ballInLane(b) && !G.plunging) { b.laneT = (b.laneT || 0) + dt; if (b.laneT > (G.balls.length > 1 ? 1.2 : 12)) { b.laneT = 0; launchBall(b, 0.6); } } else b.laneT = 0;
  }
  // anything that tunnels out of the cabinet goes back on the plunger
  for (const b of G.balls) if (b.x < -1 || b.x > W + 1 || b.y < -2) { b.x = LANE_X; b.y = LANE_Y; b.vx = b.vy = 0; }
  // drains
  const drained = G.balls.filter(b => b.y > H + 1.2);
  if (drained.length) {
    G.balls = G.balls.filter(b => b.y <= H + 1.2);
    if (G.mode === 'play') {
      if (G.balls.length > 0) { popText(FW / 2, 32, 'BALL LOST', '#ff5a3a', true); Snd.hurt(); }
      else {
        if (G.saveT > 0) { newBall(); G.saveT = 0; banner('BALL SAVED!', '#7dff6a', 'Garf caught you. He is not happy about it.', 1.8); Snd.walrus(); }
        else { loseBall(); }
      }
    }
  }

  // bumpers spin
  for (const p of G.bumpers) { p.flash = Math.max(0, p.flash - dt); p.spinV += (1.2 - p.spinV) * Math.min(1, dt * 1.5); p.spin += p.spinV * sdt; }

  // Garf patrols the middle, sometimes belly-sliding at speed
  const g = G.garf;
  g.cd = Math.max(0, (g.cd || 0) - dt); g.flash = Math.max(0, g.flash - dt); g.sayT = Math.max(0, g.sayT - dt);
  g.slideT = Math.max(0, g.slideT - sdt);
  if (G.mode === 'play' && g.slideT <= 0 && Math.random() < sdt * 0.12) { g.slideT = 1.6; Snd.slime(); popText(g.x, g.y - 2.2, 'BELLY SLIDE!', '#9aff4a'); }
  const gs = (g.slideT > 0 ? 9 : 2.4) * (G.intermission > 0 ? 1.4 : 1);
  g.vx = Math.sign(g.vx || 1) * gs;
  g.x += g.vx * sdt;
  if (g.x < 3.2) { g.x = 3.2; g.vx = Math.abs(g.vx); } if (g.x > FW - 3.2) { g.x = FW - 3.2; g.vx = -Math.abs(g.vx); }
  g.face = g.vx > 0 ? 1 : -1; g.bob += sdt * (g.slideT > 0 ? 3 : 8);
  if (G.mode === 'play' && Math.random() < sdt * 0.06) { g.say = pick(GARF_SAY); g.sayT = 1.2; if (Math.random() < 0.5) { Snd.fart(false); fartCloud(g.x - g.face * 1.4, g.y + 0.2, -g.face, 6); } }

  // boss
  const bs = G.boss;
  if (bs) {
    bs.t += sdt; bs.flash = Math.max(0, bs.flash - dt); bs.hurt = Math.max(0, bs.hurt - dt); bs.cd = Math.max(0, bs.cd - dt); bs.sayT = Math.max(0, bs.sayT - dt);
    if (bs.state === 'enter') { bs.y += (bs.ty - bs.y) * Math.min(1, sdt * 3); if (Math.abs(bs.y - bs.ty) < 0.05) { bs.state = 'fight'; shake(0.9); Snd.chomp(); bossSay(); } }
    else if (bs.state === 'fight') {
      const enraged = bs.hp < bs.max * 0.4;
      const tx = FW / 2 + Math.sin(bs.t * (enraged ? 0.9 : 0.55)) * 3.2;
      bs.vx = (tx - bs.x) / Math.max(sdt, 1e-4) * 0; bs.vx = (tx - bs.x) * 2; bs.x += bs.vx * sdt;
      const near = G.balls.reduce((a, b) => (!a || b.y < a.y ? b : a), null);
      if (near) bs.face = near.x < bs.x ? -1 : 1;
      if (G.mode === 'play') {
        bs.atkT -= sdt * (enraged ? 1.5 : 1);
        if (bs.atkT <= 0) { bs.atkT = pick(ATTACKS[bs.kind])() + rand(-0.5, 1.5); }
        if (Math.random() < sdt * 0.08) bossSay();
      }
    } else if (bs.state === 'dying') {
      bs.y -= sdt * 4; bs.x += Math.sin(bs.t * 40) * 0.15;
      if (bs.t > 1.6) { G.boss = null; Snd.setBoss(false); G.intermission = 12; banner('GOON PARTY!', '#ff9a6a', 'Smash the goons before the next boss shows up', 2.4); for (let i = 0; i < 6; i++) spawnGoon(); }
    }
  } else if (G.mode === 'play' && G.intermission > 0) {
    G.intermission -= sdt;
    if (G.intermission <= 0) spawnBoss();
  }

  // goons
  if (G.mode === 'play') { G.goonT -= sdt; if (G.goonT <= 0) { G.goonT = G.intermission > 0 ? 1.2 : rand(4, 7); if (G.goons.length < (G.intermission > 0 ? 9 : 4)) spawnGoon(); } }
  for (const gn of G.goons) {
    gn.t += sdt; gn.enter = Math.max(0, gn.enter - sdt);
    if (gn.dead) { gn.dead += dt; continue; }
    gn.x += gn.vx * sdt;
    if (gn.x < 2.2 || gn.x > FW - 2.2) gn.vx = -gn.vx;
    for (const b of G.balls) if (Math.hypot(b.x - gn.x, b.y - (gn.y - 0.35)) < BR + 0.55) hitGoon(gn, b);
    gn.throwT -= sdt;
    if (gn.throwT <= 0 && G.balls.length && G.mode === 'play') {
      gn.throwT = rand(4, 8);
      const tgt = pick(G.balls); const dx = tgt.x - gn.x, dy = tgt.y - gn.y, d = Math.hypot(dx, dy) || 1;
      G.shots.push({ x: gn.x, y: gn.y - 0.6, vx: dx / d * 9, vy: dy / d * 9, life: 2.5, kind: pick(['wrench', 'plunger', 'chicken']), spin: 0 });
      Snd.throw();
    }
  }
  G.goons = G.goons.filter(gn => !gn.dead || gn.dead < 0.4);
  // goon projectiles knock the ball around
  for (const s of G.shots) {
    s.x += s.vx * sdt; s.y += s.vy * sdt; s.life -= sdt; s.spin += sdt * 14;
    for (const b of G.balls) if (Math.hypot(b.x - s.x, b.y - s.y) < BR + 0.4) { b.vx += s.vx * 1.2; b.vy += s.vy * 1.2; s.life = 0; b.hurt = 0.4; Snd.bonk(); popText(b.x, b.y - 1, 'BONK!', '#ff9a6a'); burst(s.x, s.y, 8, '#ccc', 6, 0.1, 0.3); }
  }
  G.shots = G.shots.filter(s => s.life > 0);
  // lobbed boss junk
  for (const bm of G.bombs) { bm.t += sdt; if (bm.t >= bm.dur) { bm.done = true; landBomb(bm); } }
  G.bombs = G.bombs.filter(bm => !bm.done);
  for (const t of G.temps) {
    t.hitCd = Math.max(0, t.hitCd - dt); t.flash = Math.max(0, (t.flash || 0) - dt);
    t.life -= sdt;
    if (t.kind === 'drone') { t.bobT += sdt; t.x += t.vx * sdt; t.vy = Math.cos(t.bobT * 3) * 1.5; t.y += t.vy * sdt; if (t.x < -3 || t.x > FW + 3) t.life = 0; }
    else if (t.kind === 'hairball') { t.x += t.vx * sdt; if (t.x < 2 || t.x > FW - 2) t.vx = -t.vx; }
    else if (t.kind === 'fruitcake') { t.fuse -= sdt; if (t.fuse <= 0) { t.life = 0; explode(t.x, t.y); } }
  }
  G.temps = G.temps.filter(t => t.life > 0);
  // beams: zaps fade, Major Glare's laser sweeps and shoves the ball toward the drain
  for (const bm of G.beams) {
    if (!bm.laser) { bm.t -= dt; continue; }
    bm.t += sdt;
    const bs2 = G.boss; if (!bs2 || bs2.state !== 'fight') { bm.t = bm.dur; continue; }
    if (bm.t > 0.9) {
      const k = (bm.t - 0.9) / (bm.dur - 0.9), a = bm.a0 + (bm.a1 - bm.a0) * k;
      const dx = Math.cos(a), dy = Math.sin(a), ox = bs2.x, oy = bs2.y + 0.4;
      bm.cur = a;
      if (Math.random() < dt * 10) Snd.spark();
      for (const b of G.balls) {
        if (b.x > FW) continue;
        const px = b.x - ox, py = b.y - oy, along = px * dx + py * dy, perp = Math.abs(px * dy - py * dx);
        if (along > 0 && perp < 0.75 && (b.zapCd || 0) <= G.time) { b.zapCd = G.time + 0.4; b.vx += dx * 18; b.vy += dy * 18; b.hurt = 0.4; Snd.zap(); shake(0.5); popText(b.x, b.y - 1, 'GLARED!', '#ff3a28', true); burst(b.x, b.y, 14, '#ff6a4a', 8, 0.12, 0.4); }
      }
    } else bm.cur = bm.a0;
  }
  G.beams = G.beams.filter(bm => bm.laser ? bm.t < bm.dur : bm.t > 0);
}

// ---------------- rendering ----------------
let SC = 20, OX = 0, OY = 0, DPR = 1, HUDH = 70;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cvs.width = Math.round(innerWidth * DPR); cvs.height = Math.round(innerHeight * DPR);
  HUDH = 78;
  const availH = innerHeight - HUDH - 8, availW = innerWidth - 8;
  SC = Math.min(availW / W, availH / H);
  OX = innerWidth / 2; OY = HUDH + availH / 2 + 4;
}
addEventListener('resize', resize);

function paintTable() {
  const ppu = 44, c = document.createElement('canvas');
  c.width = W * ppu; c.height = H * ppu;
  const x = c.getContext('2d');
  x.scale(ppu, ppu);
  // cabinet shape clip
  const shape = () => { x.beginPath(); x.moveTo(0, 35); x.lineTo(0, 10); x.arc(10, 10, 10, Math.PI, 0); x.lineTo(20, 35); x.closePath(); };
  shape(); x.save(); x.clip();
  const bg = x.createLinearGradient(0, 0, 0, 35); bg.addColorStop(0, '#2a1612'); bg.addColorStop(0.5, '#1c100c'); bg.addColorStop(1, '#120a08');
  x.fillStyle = bg; x.fillRect(0, 0, 20, 35);
  // riveted rusty plates
  x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 0.05;
  for (let yy = 0; yy < 35; yy += 4.4) { x.beginPath(); x.moveTo(0, yy); x.lineTo(20, yy); x.stroke(); }
  for (let yy = 0; yy < 35; yy += 4.4) for (let xx = (yy / 4.4) % 2 ? 0 : 2.5; xx < 20; xx += 5) { x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx, yy + 4.4); x.stroke(); }
  x.fillStyle = 'rgba(200,170,120,0.25)';
  for (let yy = 0.3; yy < 35; yy += 4.4) for (let xx = 0.3; xx < 20; xx += 1.25) { x.beginPath(); x.arc(xx, yy, 0.06, 0, TAU); x.fill(); }
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${120 + r() * 60 | 0},${60 + r() * 30 | 0},${20 + r() * 20 | 0},${0.05 + r() * 0.12})`; x.beginPath(); x.ellipse(r() * 20, r() * 35, 0.2 + r() * 1.4, 0.1 + r() * 0.7, r() * 3, 0, TAU); x.fill(); }
  // big painted decals
  x.save(); x.translate(FW / 2, 24.2); x.rotate(-0.06);
  x.font = '900 2.3px Impact, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(93,255,58,0.10)'; x.fillText('ROWBLEX', 0, 0);
  x.font = '900 0.9px Impact, Arial Black, sans-serif'; x.fillStyle = 'rgba(255,210,74,0.12)'; x.fillText('PINBALL PANDEMONIUM', 0, 1.6);
  x.restore();
  // Garf's slime track
  x.strokeStyle = 'rgba(93,255,58,0.13)'; x.lineWidth = 0.5; x.setLineDash([0.5, 0.4]);
  x.beginPath(); x.moveTo(2.4, 20.9); x.lineTo(FW - 2.4, 20.9); x.stroke(); x.setLineDash([]);
  x.font = 'bold 0.5px Trebuchet MS, sans-serif'; x.fillStyle = 'rgba(154,255,74,0.35)'; x.textAlign = 'center';
  x.fillText('CAUTION: WALRUS CROSSING', FW / 2, 21.9);
  // lane arrows and inserts
  const arrow = (ax, ay, rot, col) => { x.save(); x.translate(ax, ay); x.rotate(rot); x.fillStyle = col; x.beginPath(); x.moveTo(0, -0.5); x.lineTo(0.4, 0.3); x.lineTo(-0.4, 0.3); x.closePath(); x.fill(); x.restore(); };
  for (let i = 0; i < 4; i++) arrow(LANE_X, 31 - i * 2.2, 0, `rgba(255,210,74,${0.15 + i * 0.07})`);
  arrow(5.2, 26.8, -0.6, 'rgba(255,90,58,0.3)'); arrow(FW - 5.2, 26.8, 0.6, 'rgba(255,90,58,0.3)');
  x.font = 'bold 0.42px Trebuchet MS, sans-serif'; x.fillStyle = 'rgba(255,210,74,0.45)';
  x.save(); x.translate(LANE_X, 22); x.rotate(-Math.PI / 2); x.fillText('INSERT ROBOT', 0, 0); x.restore();
  x.fillStyle = 'rgba(255,90,58,0.4)'; x.fillText('DRAIN OF SHAME', FW / 2, 34.4);
  // top lanes
  x.font = 'bold 0.55px Impact, sans-serif'; x.fillStyle = 'rgba(122,208,255,0.35)';
  x.fillText('TICK', 4.4, 3.2); x.fillText('TOCK', FW / 2, 2.6); x.fillText('ROLEZ', 14.0, 3.2);
  x.restore();
  // walls
  x.lineCap = 'round';
  for (const w of walls) {
    if (!w.draw || w.gate) continue;
    x.strokeStyle = '#0a0606'; x.lineWidth = w.t * 2 + 0.12; x.beginPath(); x.moveTo(w.ax, w.ay); x.lineTo(w.bx, w.by); x.stroke();
    x.strokeStyle = w.sling ? '#e0a020' : '#8a7a68'; x.lineWidth = w.t * 2; x.stroke();
    x.strokeStyle = 'rgba(255,240,210,0.35)'; x.lineWidth = w.t * 0.6; x.stroke();
  }
  // slingshot bodies
  for (const sgn of [1, -1]) {
    const m = v => sgn > 0 ? v : FW - v;
    x.beginPath(); x.moveTo(m(1.0), 20.5); x.lineTo(m(1.0), 25.52); x.lineTo(m(4.0), 28.58); x.closePath();
    x.fillStyle = 'rgba(224,160,32,0.25)'; x.fill();
  }
  // cabinet rim
  shape(); x.strokeStyle = '#d4a63a'; x.lineWidth = 0.22; x.stroke();
  return c;
}

function drawSpr(c, x, y, face = 1, scale = 1, alpha = 1, flash = 0) {
  if (!c) return;
  const w = c.ww * scale, h = c.hh * scale;
  ctx.save(); ctx.translate(x, y); if (face < 0) ctx.scale(-1, 1);
  ctx.globalAlpha = alpha;
  ctx.drawImage(c, -w / 2, -h, w, h);
  if (flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, flash * 6) * 0.6 * alpha; ctx.drawImage(c, -w / 2, -h, w, h); }
  ctx.restore();
}
const DIAL_PAL = { green: ['#6cff8a', '#1fae48', '#0a3a18'], gold: ['#fff07a', '#f0b414', '#5a3a04'], blue: ['#bfe8ff', '#3a8ad0', '#0a2040'] };
function watchDial(pal) {
  const S2 = 512, c = document.createElement('canvas'); c.width = c.height = S2;
  const x = c.getContext('2d'), m = S2 / 2;
  x.translate(m, m);
  const g = x.createRadialGradient(-40, -60, 10, 0, 0, m);
  g.addColorStop(0, pal[0]); g.addColorStop(0.55, pal[1]); g.addColorStop(1, pal[2]);
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, m, 0, TAU); x.fill();
  for (let i = 0; i < 180; i++) { x.rotate(Math.PI / 90); x.strokeStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 20); x.lineTo(0, m); x.stroke(); }
  const gold = x.createLinearGradient(0, -m, 0, m); gold.addColorStop(0, '#fff1b0'); gold.addColorStop(0.5, '#d4a63a'); gold.addColorStop(1, '#8a6414');
  for (let h = 0; h < 12; h++) {
    x.save(); x.rotate(h / 12 * TAU); x.fillStyle = gold; x.strokeStyle = '#3a2a08'; x.lineWidth = 3;
    if (h === 0) { x.beginPath(); x.moveTo(-30, -m + 30); x.lineTo(30, -m + 30); x.lineTo(0, -m + 100); x.closePath(); x.fill(); x.stroke(); }
    else if (h % 3 === 0) { x.fillRect(-18, -m + 30, 36, 86); x.strokeRect(-18, -m + 30, 36, 86); }
    else { x.beginPath(); x.arc(0, -m + 58, 22, 0, TAU); x.fill(); x.stroke(); }
    x.restore();
  }
  x.fillStyle = '#f2e6c0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 76px Georgia, serif'; x.fillText('ROLEZ', 0, -m + 190);
  x.font = 'italic 30px Georgia, serif'; x.fillText('Oyster Slimepetual', 0, -m + 236);
  const out = document.createElement('canvas'); out.width = out.height = 160;
  out.getContext('2d').drawImage(c, 0, 0, 160, 160);
  return out;
}
function drawShield(x, y, R, spin, dial, flash = 0) {
  ctx.save(); ctx.translate(x, y);
  if (flash > 0) { const g = ctx.createRadialGradient(0, 0, R * 0.5, 0, 0, R * 2.2); g.addColorStop(0, `rgba(255,230,120,${flash * 2.4})`); g.addColorStop(1, 'rgba(255,230,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 2.2, 0, TAU); ctx.fill(); }
  ctx.save(); ctx.rotate(spin);
  for (let i = 0; i < 5; i++) {
    ctx.rotate(TAU / 5);
    ctx.beginPath(); ctx.moveTo(-R * 0.25, -R * 0.9); ctx.quadraticCurveTo(R * 0.5, -R * 1.25, R * 0.75, -R * 1.5); ctx.quadraticCurveTo(R * 0.55, -R * 1.05, R * 0.35, -R * 0.85); ctx.closePath();
    ctx.fillStyle = '#d8dce2'; ctx.fill(); ctx.strokeStyle = '#2a2a30'; ctx.lineWidth = R * 0.07; ctx.stroke();
  }
  ctx.strokeStyle = '#e0b44a'; ctx.lineWidth = R * 0.24; ctx.beginPath(); ctx.arc(0, 0, R * 0.92, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#8a6414'; ctx.lineWidth = R * 0.05;
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82); ctx.lineTo(Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02); ctx.stroke(); }
  ctx.restore();
  ctx.drawImage(dial, -R * 0.8, -R * 0.8, R * 1.6, R * 1.6);
  const now = new Date(), sec = now.getSeconds() + now.getMilliseconds() / 1000, min = now.getMinutes() + sec / 60, hr = (now.getHours() % 12) + min / 60;
  const hand = (a, len, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * len, -Math.cos(a) * len); ctx.stroke(); };
  ctx.lineCap = 'round';
  const warp = G.warpT > 0 ? G.time * 6 : 0;
  hand(hr / 12 * TAU - warp * 0.3, R * 0.4, R * 0.09, '#f0d070'); hand(min / 60 * TAU - warp, R * 0.6, R * 0.07, '#f0d070'); hand(sec / 60 * TAU - warp * 4, R * 0.68, R * 0.03, '#ff3a20');
  ctx.restore();
}
function bubble(x, y, txt, col = '#fff', size = 0.62) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-G.camRot);
  ctx.font = `bold ${size}px Trebuchet MS, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(txt).width + 0.6, h = size + 0.4;
  ctx.fillStyle = 'rgba(10,6,6,0.82)'; ctx.strokeStyle = col; ctx.lineWidth = 0.06;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 0.25); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.fillText(txt, 0, 0.02);
  ctx.restore();
}
function bolt(x0, y0, x1, y1, col, w = 0.08) {
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0);
  const n = 7; for (let i = 1; i < n; i++) { const k = i / n; ctx.lineTo(x0 + (x1 - x0) * k + rand(-0.35, 0.35), y0 + (y1 - y0) * k + rand(-0.35, 0.35)); }
  ctx.lineTo(x1, y1); ctx.stroke();
}

function render() {
  const cw = innerWidth, ch = innerHeight;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // backdrop
  const bg = ctx.createRadialGradient(cw / 2, ch / 2, 50, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
  const warp = G.warpT > 0;
  bg.addColorStop(0, warp ? '#0e2236' : G.fogT > 0 ? '#1a2a0c' : '#24120e'); bg.addColorStop(1, '#070405');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, cw, ch);
  if (cw > SC * W + 380) drawSidePanels(cw, ch);

  // world transform
  const sh = G.shake * 0.45;
  ctx.save();
  ctx.translate(OX + rand(-sh, sh) * SC, OY + rand(-sh, sh) * SC);
  ctx.rotate(G.camRot);
  ctx.scale(SC, SC);
  ctx.translate(-W / 2, -H / 2);

  ctx.drawImage(TABLE, 0, 0, W, H);
  // lane gate
  ctx.strokeStyle = '#d4a63a'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.moveTo(FW, 6.2); ctx.lineTo(FW, 12.5); ctx.stroke();
  // sling flashes
  for (const w of walls) if (w.flash > 0) { ctx.strokeStyle = `rgba(255,240,140,${w.flash * 5})`; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(w.ax, w.ay); ctx.lineTo(w.bx, w.by); ctx.stroke(); }
  // plunger
  const pl = G.plunging ? Math.min(1, G.plunge) : 0;
  ctx.fillStyle = '#5a4a38'; ctx.fillRect(FW + 0.35, 34.25 + pl * 0.9, 1.1, 1.2);
  ctx.fillStyle = '#d4a63a'; ctx.fillRect(FW + 0.25, 34.15 + pl * 0.9, 1.3, 0.25);
  if (G.plunging) { ctx.fillStyle = `hsl(${120 - pl * 120},90%,55%)`; ctx.fillRect(FW + 0.15, 33.6 - pl * 7, 0.2, pl * 7); }

  // ROLEZ bumpers
  for (const p of G.bumpers) {
    drawShield(p.x, p.y, p.r * 0.95, p.spin, p.lit ? DIALS.gold : DIALS.green, p.flash);
    if (p.lit) { ctx.strokeStyle = `rgba(255,210,74,${0.5 + Math.sin(G.time * 8) * 0.3})`; ctx.lineWidth = 0.1; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 0.35, 0, TAU); ctx.stroke(); }
  }
  // temp bumpers
  for (const t of G.temps) {
    if (t.kind === 'drone') { drawSpr(ART.mobs.drone[Math.floor(G.time * 10) % ART.mobs.drone.length], t.x, t.y + 0.6, t.vx > 0 ? 1 : -1, 1, 1, t.flash); continue; }
    if (t.kind === 'fruitcake') { const p = PROPS.fruitcake; const s = 1 + (t.fuse < 0.6 ? Math.sin(G.time * 40) * 0.15 : 0); ctx.save(); ctx.translate(t.x, t.y); ctx.scale(s, s); ctx.drawImage(p.tex, -0.6, -0.56, 1.2, 1.12); ctx.restore(); if (t.fuse < 0.8 && Math.floor(G.time * 12) % 2) { ctx.fillStyle = 'rgba(255,60,30,0.35)'; ctx.beginPath(); ctx.arc(t.x, t.y, 4.2, 0, TAU); ctx.fill(); } continue; }
    const a = Math.min(1, t.life);
    ctx.globalAlpha = a;
    if (t.kind === 'flask') {
      ctx.fillStyle = '#2a5a1a'; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, TAU); ctx.fill();
      ctx.fillStyle = t.flash > 0 ? '#eaffc0' : '#7dff6a'; ctx.beginPath(); ctx.arc(t.x, t.y + 0.1, t.r * 0.78, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = '#d8ffd0'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#c8b090'; ctx.fillRect(t.x - 0.18, t.y - t.r - 0.35, 0.36, 0.4);
    } else {
      ctx.fillStyle = t.flash > 0 ? '#ffe0c0' : '#a07a50'; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 0.05; for (let i = 0; i < 9; i++) { const an = i * 0.7 + t.life; ctx.beginPath(); ctx.arc(t.x, t.y, t.r * (0.4 + (i % 3) * 0.2), an, an + 1.5); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }
  // Garf
  const g = G.garf, m = ART.mount;
  const gi = g.flash > 0 ? m.length - 1 : g.slideT > 0 ? m.length - 2 : Math.floor(g.bob) % (m.length - 2);
  const gsx = 1.75;
  ctx.save(); ctx.translate(g.x, g.y + 1.05);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 0, 1.6, 0.4, 0, 0, TAU); ctx.fill();
  drawSpr(m[gi], 0, 0, g.face, gsx, 1, g.flash);
  ctx.restore();
  // goons
  for (const gn of G.goons) {
    const fr = ART.mobs[gn.kind]; if (!fr) continue;
    const sq = gn.dead ? Math.max(0.05, 1 - gn.dead * 3) : 1;
    ctx.save(); ctx.translate(gn.x, gn.y + 0.25); ctx.scale(gn.dead ? 1 + gn.dead * 2 : 1, sq * (gn.enter > 0 ? 1 - gn.enter : 1));
    drawSpr(fr[Math.floor(gn.t * 8) % fr.length], 0, 0, gn.vx > 0 ? 1 : -1, 1.25, gn.dead ? 0.7 : 1);
    ctx.restore();
    if (gn.say && !gn.dead && gn.t < 2.5) bubble(gn.x, gn.y - 1.7, gn.say, '#ff9a6a', 0.45);
  }
  // boss
  const bs = G.boss;
  if (bs) {
    const fr = ART.mobs[bs.kind], B = BOSSES[bs.kind];
    const fi = Math.floor(bs.t * 6) % fr.length;
    const wob = bs.hurt > 0 ? Math.sin(G.time * 60) * 0.15 : 0;
    ctx.save(); ctx.translate(bs.x + wob, bs.y + bs.r * 1.05);
    if (bs.state === 'dying') ctx.rotate(Math.sin(bs.t * 30) * 0.2);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(0, 0, bs.r * 1.1, 0.35, 0, 0, TAU); ctx.fill();
    drawSpr(fr[fi], 0, 0, bs.face, 1, bs.state === 'dying' ? Math.max(0, 1 - bs.t / 1.6) : 1, bs.flash);
    ctx.restore();
    if (bs.hp < bs.max * 0.4 && bs.state === 'fight' && Math.random() < 0.3) G.parts.push({ x: bs.x + rand(-1.4, 1.4), y: bs.y + rand(-1, 1), vx: rand(-1, 1), vy: -rand(2, 4), life: 0.8, max: 0.8, col: '#555', size: rand(0.3, 0.6), type: 'cloud' });
    if (bs.sayT > 0) bubble(clamp(bs.x, 4, FW - 4), bs.y - bs.r - 1.9, bs.say, B.col, 0.55);
  }
  // lasers
  for (const bm of G.beams) {
    if (bm.laser) {
      if (!G.boss) continue;
      const a = bm.cur ?? bm.a0, ox = G.boss.x, oy = G.boss.y + 0.4, L = 50;
      const charging = bm.t < 0.9;
      ctx.strokeStyle = charging ? `rgba(255,60,40,${0.3 + Math.sin(G.time * 30) * 0.2})` : 'rgba(255,70,40,0.55)';
      ctx.lineWidth = charging ? 0.06 : 1.3; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(a) * L, oy + Math.sin(a) * L); ctx.stroke();
      if (!charging) { ctx.strokeStyle = '#fff2e0'; ctx.lineWidth = 0.35; ctx.stroke(); }
    } else if (bm.bolt) { bolt(bm.x0, bm.y0, bm.x1, bm.y1, bm.col, 0.1); }
  }
  // lobbed junk in flight
  for (const bm of G.bombs) {
    const k = bm.t / bm.dur, x = bm.x0 + (bm.x1 - bm.x0) * k, y = bm.y0 + (bm.y1 - bm.y0) * k - Math.sin(k * Math.PI) * 4, s = 1 + Math.sin(k * Math.PI) * 0.6;
    ctx.save(); ctx.translate(x, y); ctx.rotate(bm.t * bm.spin); ctx.scale(s, s);
    if (bm.kind === 'fruitcake') ctx.drawImage(PROPS.fruitcake.tex, -0.6, -0.56, 1.2, 1.12);
    else { ctx.fillStyle = bm.kind === 'flask' ? '#7dff6a' : '#a07a50'; ctx.beginPath(); ctx.arc(0, 0, 0.45, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  // goon projectiles
  for (const s of G.shots) { const p = PROPS[s.kind]; if (!p) continue; ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.spin); ctx.drawImage(p.tex, -p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); }
  // flippers
  for (const f of flippers) {
    const [dx, dy] = flipDir(f);
    const tx = f.px + dx * f.len, ty = f.py + dy * f.len;
    const hot = (f.side < 0 ? G.reverseT : G.reverseT) > 0;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0a0606'; ctx.lineWidth = FLIP_R * 2 + 0.16; ctx.beginPath(); ctx.moveTo(f.px, f.py); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = hot ? '#ff6aff' : f.glow > 0 ? '#fff0a0' : '#e0a020'; ctx.lineWidth = FLIP_R * 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.moveTo(f.px + dx * 0.2 - dy * 0.15, f.py + dy * 0.2 + dx * 0.12 * f.side); ctx.lineTo(tx - dy * 0.1, ty); ctx.stroke();
    ctx.fillStyle = '#5a4a38'; ctx.beginPath(); ctx.arc(f.px, f.py, 0.2, 0, TAU); ctx.fill();
    // flipper faces: little red eye like Rowblex's
    ctx.fillStyle = '#ff3a20'; ctx.beginPath(); ctx.arc(f.px + dx * 0.9, f.py + dy * 0.9, 0.12, 0, TAU); ctx.fill();
  }
  // balls
  for (const b of G.balls) {
    if (b.trail.length > 2) {
      ctx.strokeStyle = b.volt > 0 ? 'rgba(160,220,255,0.35)' : b.fart > 0 ? 'rgba(154,255,74,0.3)' : 'rgba(255,200,120,0.12)';
      ctx.lineWidth = BR * 1.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.trail[0][0], b.trail[0][1]); for (const [x, y] of b.trail) ctx.lineTo(x, y); ctx.stroke();
    }
    if (b.volt > 0) { const gl = ctx.createRadialGradient(b.x, b.y, 0.2, b.x, b.y, 1.8); gl.addColorStop(0, 'rgba(160,220,255,0.7)'); gl.addColorStop(1, 'rgba(160,220,255,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(b.x, b.y, 1.8, 0, TAU); ctx.fill(); }
    const art = BALL_ART[b.hurt > 0 ? 1 : 0], size = art.span * BR / 0.28;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.drawImage(art, -size / 2, -size / 2, size, size); ctx.restore();
    if (b.volt > 0 && Math.random() < 0.5) bolt(b.x, b.y, b.x + rand(-1.5, 1.5), b.y + rand(-1.5, 1.5), '#dff4ff', 0.05);
  }
  // particles
  for (const p of G.parts) {
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = p.type === 'cloud' ? a * 0.55 : a;
    ctx.fillStyle = p.col;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.type === 'cloud' ? p.size * (1.6 - a * 0.6) : p.size, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Garf's speech
  if (g.sayT > 0) bubble(g.x, g.y - 1.9, g.say, '#9aff4a', 0.5);
  // pops
  for (const p of G.pops) {
    const a = 1 - p.t / 1.1;
    ctx.save(); ctx.translate(p.x, p.y - p.t * 1.6); ctx.rotate(-G.camRot); ctx.globalAlpha = a;
    const sz = p.big ? 0.95 : 0.6;
    ctx.font = `900 ${sz}px Impact, Arial Black, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 0.14; ctx.strokeStyle = '#000'; ctx.strokeText(p.txt, 0, 0); ctx.fillStyle = p.col; ctx.fillText(p.txt, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // full-screen tints
  if (warp) { ctx.fillStyle = `rgba(80,160,255,${0.1 + Math.sin(G.time * 6) * 0.04})`; ctx.fillRect(0, 0, cw, ch); }
  if (G.fogT > 0) { ctx.fillStyle = `rgba(120,220,40,${Math.min(0.35, G.fogT * 0.2)})`; ctx.fillRect(0, 0, cw, ch); }
  if (G.reverseT > 0 && Math.floor(G.time * 4) % 2) { ctx.strokeStyle = '#ff6aff'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, cw - 6, ch - 6); }
  drawHud(cw, ch);
}
function drawSidePanels(cw, ch) {
  const tw = SC * W, lx = (cw - tw) / 2;
  ctx.save();
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(244,234,210,0.55)';
  const cx = lx / 2;
  ctx.font = '900 22px Impact, Arial Black, sans-serif'; ctx.fillStyle = '#7dff6a'; ctx.fillText('ROWBLEX', cx, ch * 0.3);
  ctx.font = '900 15px Impact, Arial Black, sans-serif'; ctx.fillStyle = '#ffd24a'; ctx.fillText('PINBALL PANDEMONIUM', cx, ch * 0.3 + 22);
  ctx.font = '13px Trebuchet MS, sans-serif'; ctx.fillStyle = 'rgba(244,234,210,0.6)';
  ['← or Z: left flipper', '→ or /: right flipper', 'hold SPACE: launch', '↑: shove the table', 'P: pause · M: mute'].forEach((t, i) => ctx.fillText(t, cx, ch * 0.3 + 58 + i * 20));
  const rx = cw - lx / 2;
  ctx.font = '900 15px Impact, sans-serif'; ctx.fillStyle = '#ffd24a'; ctx.fillText('HOW TO WIN', rx, ch * 0.3);
  ctx.font = '13px Trebuchet MS, sans-serif'; ctx.fillStyle = 'rgba(244,234,210,0.6)';
  ['Smash the boss until it breaks', 'Light 3 ROLEZ = TIME WARP', 'Hit Garf = FART BOOST', '6 Garf hits = MEGA FART', 'Chain 10 hits = OVERVOLT', 'Squish goons for points'].forEach((t, i) => ctx.fillText(t, rx, ch * 0.3 + 26 + i * 20));
  ctx.restore();
}
function drawHud(cw, ch) {
  ctx.save();
  const top = 6, narrow = cw < 600;
  ctx.fillStyle = 'rgba(8,4,4,0.6)'; ctx.fillRect(0, 0, cw, HUDH);
  ctx.textBaseline = 'top';
  // score
  ctx.textAlign = 'left'; ctx.font = `900 ${narrow ? 22 : 26}px Impact, Arial Black, sans-serif`; ctx.fillStyle = '#ffe27a';
  ctx.fillText(G.score.toLocaleString(), 10, top);
  ctx.font = '12px Trebuchet MS, sans-serif'; ctx.fillStyle = G.mult > 1 ? '#9ad8ff' : 'rgba(244,234,210,0.6)';
  ctx.fillText(G.mult > 1 ? (narrow ? `x${G.mult} · chain ${G.chain}` : `x${G.mult} MULTIPLIER · chain ${G.chain}`) : G.chain ? `chain ${G.chain}` : 'SCORE', 10, top + (narrow ? 26 : 30));
  // balls left (little Rowblexes)
  const n = Math.max(0, G.ballsLeft - (G.balls.length ? 1 : 0));
  for (let i = 0; i < Math.min(n, 6); i++) { const s = 20; ctx.drawImage(BALL_ART[0], cw - 18 - (i + 1) * (s + 4) + 4, top, s * 1.6, s * 1.6); }
  ctx.textAlign = 'right'; ctx.font = '12px Trebuchet MS, sans-serif'; ctx.fillStyle = 'rgba(244,234,210,0.6)';
  ctx.fillText(n ? 'SPARE BALLS' : 'LAST BALL!', cw - 10, top + 34);
  // ROLEZ lights
  ctx.textAlign = 'left';
  const lx = 10, ly = HUDH - 18;
  ctx.font = 'bold 11px Trebuchet MS'; ctx.fillStyle = '#ffd24a'; ctx.fillText('ROLEZ', lx, ly + 1);
  G.bumpers.forEach((p, i) => { ctx.fillStyle = p.lit ? '#ffd24a' : '#3a2a10'; ctx.beginPath(); ctx.arc(lx + 50 + i * 15, ly + 7, 5, 0, TAU); ctx.fill(); });
  // boss bar
  const bs = G.boss;
  if (bs && bs.state !== 'dying') {
    const B = BOSSES[bs.kind], bw = Math.min(narrow ? cw * 0.4 : 300, 300), bx = cw / 2 - bw / 2, by = top + 20;
    ctx.textAlign = 'center'; ctx.font = `900 ${narrow ? 13 : 15}px Impact, Arial Black, sans-serif`; ctx.fillStyle = B.col;
    ctx.fillText(B.name, cw / 2, top);
    ctx.fillStyle = '#200'; ctx.fillRect(bx, by, bw, 10);
    ctx.fillStyle = bs.hp < bs.max * 0.4 ? '#ff3a28' : B.col; ctx.fillRect(bx, by, bw * Math.max(0, bs.hp / bs.max), 10);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, 10);
  } else if (G.intermission > 0 && G.mode === 'play') {
    ctx.textAlign = 'center'; ctx.font = '900 15px Impact, sans-serif'; ctx.fillStyle = '#ff9a6a';
    ctx.fillText('NEXT BOSS IN ' + Math.ceil(G.intermission), cw / 2, top + 4);
  }
  // status chips
  const chips = [];
  if (G.saveT > 0) chips.push(['BALL SAVE', '#7dff6a']);
  if (G.warpT > 0) chips.push(['TIME WARP ' + Math.ceil(G.warpT), '#7ad0ff']);
  if (G.reverseT > 0) chips.push(['REVERSED ' + Math.ceil(G.reverseT), '#ff6aff']);
  if (G.flipT > 0) chips.push(['FLIPPED ' + Math.ceil(G.flipT), '#c48aff']);
  if (G.tiltT > 0) chips.push(['TILTED', '#ff9a5a']);
  if (G.zeroGT > 0) chips.push(['ZERO-G', '#c48aff']);
  if (G.balls.some(b => b.volt > 0)) chips.push(['OVERVOLT', '#9ad8ff']);
  if (G.balls.length > 1) chips.push(['MULTIBALL x' + G.balls.length, '#ffd24a']);
  ctx.textAlign = 'center'; ctx.font = `bold ${narrow ? 10 : 11}px Trebuchet MS`;
  const shown = chips.slice(0, narrow ? 3 : 6), x0 = 112, step = Math.min(110, (cw - x0 - 8) / Math.max(1, shown.length));
  shown.forEach(([t, c], i) => { ctx.fillStyle = c; ctx.fillText(t, x0 + step * (i + 0.5), HUDH - 16); });
  // banners
  ctx.textBaseline = 'middle';
  G.msgs.forEach((m, i) => {
    const k = m.t / m.dur, a = k < 0.1 ? k / 0.1 : k > 0.8 ? (1 - k) / 0.2 : 1;
    const pop = k < 0.1 ? 1.6 - k * 6 : 1;
    const y = ch * 0.4 + i * 70 - (G.msgs.length - 1) * 35;
    ctx.save(); ctx.translate(cw / 2, y); ctx.scale(pop, pop); ctx.rotate(Math.sin(m.t * 3 + i) * 0.03); ctx.globalAlpha = a;
    const fs = Math.min(narrow ? 36 : 54, cw / (m.txt.length * 0.62));
    ctx.font = `900 ${fs}px Impact, Arial Black, sans-serif`;
    ctx.lineWidth = 7; ctx.strokeStyle = '#000'; ctx.strokeText(m.txt, 0, 0); ctx.fillStyle = m.col; ctx.fillText(m.txt, 0, 0);
    if (m.sub) { ctx.font = `bold ${narrow ? 14 : 17}px Trebuchet MS, sans-serif`; ctx.lineWidth = 4; ctx.strokeText(m.sub, 0, fs * 0.72); ctx.fillStyle = '#f4ead2'; ctx.fillText(m.sub, 0, fs * 0.72); }
    ctx.restore();
  });
  // launch hint
  if (G.mode === 'play' && laneBall() && !G.plunging && Math.floor(G.time * 2) % 2) {
    ctx.textAlign = 'center'; ctx.font = 'bold 16px Trebuchet MS'; ctx.fillStyle = '#ffd24a'; ctx.lineWidth = 4; ctx.strokeStyle = '#000';
    const t = document.body.classList.contains('touch') ? 'HOLD + RELEASE TO LAUNCH' : 'HOLD SPACE TO LAUNCH';
    ctx.strokeText(t, cw / 2, ch - 24); ctx.fillText(t, cw / 2, ch - 24);
  }
  if (G.mode === 'pause') { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, cw, ch); ctx.textAlign = 'center'; ctx.font = '900 48px Impact'; ctx.fillStyle = '#ffd24a'; ctx.fillText('PAUSED', cw / 2, ch / 2); }
  ctx.restore();
}

// ---------------- attract mode (behind the title screen) ----------------
function attract(dt) {
  if (G.mode !== 'title') return;
  if (!G.boss) { G.boss = { kind: 'prof', hp: 1, max: 1, x: FW / 2, y: 6.3, ty: 6.3, vx: 0, r: 1.6, state: 'fight', t: 0, atkT: 999, flash: 0, hurt: 0, cd: 0, face: 1, sayT: 0 }; }
  if (G.balls.length < 2 && Math.random() < dt) newBall(rand(4, 14), 2.5, rand(-6, 6), 0);
  // the flippers flap on their own
  flippers[0].on = G.balls.some(b => b.y > 27 && b.x < FW / 2 + 1); flippers[1].on = G.balls.some(b => b.y > 27 && b.x > FW / 2 - 1);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
  try { attract(dt); update(dt); render(); } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
function boot() {
  ART = buildSprites(KINDS); PROPS = buildProps(); BALL_ART = buildBall();
  DIALS = { green: watchDial(DIAL_PAL.green), gold: watchDial(DIAL_PAL.gold) };
  TABLE = paintTable();
  resize();
  const best = +(localStorage.getItem('rowblexPinballBest') || 0);
  if (best) $('best').textContent = 'Best: ' + best.toLocaleString();
  $('playBtn').onclick = () => startGame();
  $('againBtn').onclick = () => startGame();
  $('loading').style.display = 'none';
  window.__G = G; window.__dbg = { timeWarp, megaFart, overvolt, ATTACKS, killBoss, spawnBoss }; window.__ready = true;
  requestAnimationFrame(frame);
}
setTimeout(boot, 30);
