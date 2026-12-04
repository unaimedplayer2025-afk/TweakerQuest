// ROLEZ RUMBLE: a roguelike arena brawler starring Rowblex (the rusty orb robot) and Garf (the chained walrus).
// Character and enemy art is painted in code by sprites.js (shared with TweakerQuest). Plain 2D canvas, no libraries.
import { buildSprites, buildProps } from './sprites.js';
import Snd from './audio.js';

const TAU = Math.PI * 2;
const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- data
const ARENA = { w: 36, h: 24 }; // world units; x -18..18, y -12..12 (y grows downward)
const HX = ARENA.w / 2, HY = ARENA.h / 2;

// enemy roster. w = drawn width in world units. ai: chase | fly | peeper | lobber | drone | bot
const KINDS = {
  rat:          { w: 1.15, hp: 16, dmg: 8,  spd: 2.3, ai: 'chase', gear: 1, name: 'Rust Rat', weapon: 'wrench' },
  'fat-rat':    { w: 1.4,  hp: 34, dmg: 10, spd: 1.7, ai: 'chase', gear: 2, name: 'Chonk Rat', weapon: 'wrench' },
  mosquito:     { w: 1.1,  hp: 10, dmg: 6,  spd: 3.4, ai: 'fly',   gear: 1, name: 'Buzz Swarm' },
  snake:        { w: 1.3,  hp: 24, dmg: 10, spd: 2.7, ai: 'chase', gear: 1, name: 'Cable Snake', weapon: 'plunger' },
  spider:       { w: 1.4,  hp: 34, dmg: 12, spd: 2.5, ai: 'chase', gear: 2, name: 'Red-Eye Crawler', weapon: 'chicken' },
  beetle:       { w: 1.5,  hp: 60, dmg: 14, spd: 1.6, ai: 'chase', gear: 3, name: 'Berserk Boiler', weapon: 'fruitcake' },
  eyeball:      { w: 1.1,  hp: 22, dmg: 10, spd: 2.0, ai: 'peeper', gear: 2, name: 'Purple Peeper' },
  bug:          { w: 1.35, hp: 32, dmg: 12, spd: 2.0, ai: 'chase', gear: 2, name: 'Tin Tick', weapon: 'fruitcake' },
  insectoid:    { w: 1.2,  hp: 42, dmg: 13, spd: 2.6, ai: 'chase', gear: 2, name: 'Mantis Unit', weapon: 'chicken' },
  slime:        { w: 1.3,  hp: 26, dmg: 9,  spd: 1.6, ai: 'chase', gear: 1, name: 'Grease Slime', weapon: 'plunger' },
  demon:        { w: 1.0,  hp: 50, dmg: 16, spd: 2.2, ai: 'lobber', gear: 3, name: 'Hot Head' },
  plant:        { w: 1.5,  hp: 56, dmg: 14, spd: 1.2, ai: 'lobber', gear: 3, name: 'Crystal Lurker' },
  serpents:     { w: 1.45, hp: 50, dmg: 15, spd: 2.2, ai: 'chase', gear: 3, name: 'Twin Hoses', weapon: 'plunger' },
  horror:       { w: 2.2,  hp: 90, dmg: 18, spd: 2.2, ai: 'fly',   gear: 5, name: 'Void Bat' },
  'pink-drake': { w: 1.7,  hp: 40, dmg: 13, spd: 3.0, ai: 'fly',   gear: 2, name: 'Kite Wyrmling' },
  lizard:       { w: 1.6,  hp: 26, dmg: 11, spd: 3.2, ai: 'chase', gear: 1, name: 'Spark Lizard', weapon: 'chicken' },
  crab:         { w: 1.3,  hp: 30, dmg: 11, spd: 2.1, ai: 'chase', gear: 2, name: 'Dock Crab', weapon: 'wrench' },
  drone:        { w: 1.0,  hp: 12, dmg: 10, spd: 5.0, ai: 'drone', gear: 0, name: 'Reindeer Drone' },
  // bosses
  prof:  { w: 3.4, hp: 950,  dmg: 16, spd: 1.8, ai: 'boss', gear: 30, name: 'DOC RODSWELL', boss: true },
  cat:   { w: 4.2, hp: 1300, dmg: 18, spd: 2.0, ai: 'boss', gear: 35, name: 'STEVIE TRIPOD', boss: true },
  santa: { w: 4.1, hp: 1700, dmg: 18, spd: 1.6, ai: 'boss', gear: 40, name: 'SANTA CLAWS 9000', boss: true },
  mech:  { w: 4.4, hp: 2100, dmg: 20, spd: 1.4, ai: 'boss', gear: 45, name: 'MAJOR GLARE', boss: true },
  golem: { w: 5.2, hp: 3000, dmg: 22, spd: 1.3, ai: 'boss', gear: 80, name: 'DOOMSLAB', boss: true },
};
const BOSS_ORDER = ['prof', 'cat', 'santa', 'mech', 'golem'];
const POOL = [ // [from wave, kind, weight]
  [1, 'rat', 5], [1, 'slime', 4], [1, 'mosquito', 3], [2, 'snake', 3], [2, 'crab', 3], [3, 'eyeball', 2], [3, 'lizard', 3],
  [4, 'spider', 3], [4, 'bug', 3], [6, 'beetle', 2], [6, 'fat-rat', 3], [7, 'pink-drake', 2], [8, 'insectoid', 3], [8, 'demon', 2],
  [11, 'plant', 2], [11, 'serpents', 2], [13, 'horror', 1],
];
const WAVE_NAMES = ['Rats With Opinions', 'The Grease Rush', 'Unpaid Interns', 'Bug Season', 'BOSS', 'Ankle Biters Union', 'Everybody Brought Snacks',
  'Casual Friday', 'The Regift Brigade', 'BOSS', 'Overtime', 'Mandatory Fun', 'The Bat Signal', 'Rush Hour', 'BOSS', 'No Refunds',
  'Customer Service Hold Music', 'Somebody Call Kevin', 'Nap Time Is Cancelled', 'BOSS', 'The Group Chat', 'Final Final Wave v2', 'Leftovers', 'Return Policy', 'BOSS'];

const TAUNTS = ['HEY! ORB BOY!', 'nice walrus. LOSER.', 'you look like a gumball', 'I have a PERMIT for this', 'u mad bro?', 'is that a ROLEZ? fake.',
  'my boss is watching, act tough', 'I do my own stunts', 'GET HIM!', 'wait, which one is the hero?', 'I\'m on my lunch break', 'is the walrus single?'];
const WEAPON_SAY = {
  wrench: ['RIGHTY TIGHTY!', 'catch!', 'lefty... loosey?'], plunger: ['unclog THIS', 'PLUNGER TIME', 'it\'s clean. mostly.'],
  fruitcake: ['FRUITCAKE!! (armed)', 'grandma\'s recipe!', 'regifted 40 times'], chicken: ['BAWK BAWK, BABY', 'meet Gerald', 'Gerald hungers'],
};
const PHONE = ['brb doomscrolling', 'new phone who dis', 'lol omg Kevin', 'ugh, 2% battery'];
const DEATH = ['WORTH IT!', 'tell my mom...', 'I REGRET NOTHIIING', 'yeet...', 'not the face!', 'that\'s fair', 'unsubscribe'];
const CLOCKOUT = ['CLOCK OUT!', 'shift\'s over!', 'I\'m not paid enough', 'see ya, nerd', 'union break!'];
const GARF_FART = ['*PFFRRT*', '*brrrapp*', 'excuse Garf', '*toot*'];

// upgrades. lv() returns the current stack count; apply() mutates the player.
const UPGRADES = [
  { id: 'bezel', ico: '💎', nm: 'Diamond Bezel', ds: '+1 ROLEZ blade thrown every volley.', fl: 'More bling, more sting.', max: 5, apply: p => p.blades++ },
  { id: 'snooze', ico: '⏰', nm: 'Snooze Button', ds: 'Time Warp lasts 1.5s longer and recharges 2s faster.', fl: 'Five more minutes...', max: 4, apply: p => { p.warpDur += 1.5; p.warpCd = Math.max(6, p.warpCd - 2); } },
  { id: 'crown', ico: '👑', nm: 'Quick-Set Crown', ds: 'Throw the ROLEZ 20% more often.', fl: 'Wind it up. Way up.', max: 5, apply: p => { p.throwCd *= 0.8; } },
  { id: 'gold', ico: '🪙', nm: 'Solid Gold Plating', ds: '+30% blade damage.', fl: 'Heavier. Shinier. Ouchier.', max: 6, apply: p => { p.dmg *= 1.3; } },
  { id: 'chain', ico: '⛓️', nm: 'Extra-Long Chain', ds: '+25% throw range and blade speed.', fl: 'Found it in Garf\'s chains.', max: 4, apply: p => { p.range *= 1.25; p.shieldSpd *= 1.15; } },
  { id: 'sapphire', ico: '🔷', nm: 'Sapphire Crystal', ds: '+25 max health, and heal fully.', fl: 'Scratch-resistant. Walrus-resistant.', max: 5, apply: p => { p.maxHp += 25; p.hp = p.maxHp; } },
  { id: 'overvolt', ico: '⚡', nm: 'OVERVOLT Coil', ds: 'Every 3rd blade hit sparks lightning that jumps to nearby enemies.', fl: 'Not covered by the warranty.', max: 4, apply: p => p.overvolt++ },
  { id: 'burrito', ico: '🌯', nm: 'Bean Burrito Diet', ds: 'Garf farts a toxic cloud every few seconds. Bigger with every pick.', fl: 'You were warned.', max: 4, apply: p => p.burrito++ },
  { id: 'blubber', ico: '🦭', nm: 'Turbo Blubber', ds: '+12% movement speed.', fl: 'Aerodynamic jiggle.', max: 4, apply: p => { p.spd *= 1.12; } },
  { id: 'saddle', ico: '🧈', nm: 'Slime Saddle', ds: 'Belly slide recharges 30% faster and hits twice as hard.', fl: 'Slippery when wet. Always wet.', max: 3, apply: p => { p.slideCd *= 0.7; p.slideDmg *= 2; } },
  { id: 'second', ico: '🕐', nm: 'Spinning Second Hand', ds: 'A giant watch hand orbits you, slicing anything it touches. +1 per pick.', fl: 'Tick. Tock. Chop.', max: 4, apply: p => p.hands++ },
  { id: 'cuckoo', ico: '🐦', nm: 'Cuckoo Alarm', ds: 'Every 5s, angry cuckoo birds launch at enemies and explode.', fl: 'CUCKOO! CUCKOO! BOOM!', max: 4, apply: p => p.cuckoo++ },
  { id: 'warranty', ico: '📜', nm: 'Lifetime Warranty', ds: 'Heal 1 health for every enemy you defeat.', fl: 'Terms and conditions apply.', max: 3, apply: p => p.leech++ },
  { id: 'magnet', ico: '🧲', nm: 'Magnetic Clasp', ds: 'Grab gears and snacks from 60% farther away.', fl: 'Attracts gears. And trouble.', max: 3, apply: p => { p.magnet *= 1.6; } },
  { id: 'water', ico: '💧', nm: 'Water Resistant (ish)', ds: 'Take 15% less damage.', fl: 'Tested to 100m. Allegedly.', max: 3, apply: p => { p.armor *= 0.85; } },
  { id: 'knockoff', ico: '🎭', nm: 'Knockoff ROLEZ', ds: '+60% blade damage, but −20 max health.', fl: 'Bought it from a guy in an alley.', max: 2, cursed: true, apply: p => { p.dmg *= 1.6; p.maxHp = Math.max(30, p.maxHp - 20); p.hp = Math.min(p.hp, p.maxHp); } },
  { id: 'snack', ico: '🐟', nm: 'Fish Snack', ds: 'Heal 50% right now. Garf says thanks.', fl: 'It\'s been in his chains for a while.', max: 99, apply: p => { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.5); } },
];

// ---------------------------------------------------------------- canvas & art
const cvs = $('game'), ctx = cvs.getContext('2d');
let W = 0, H = 0, DPR = 1, S = 40; // S = pixels per world unit
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
  S = Math.min(W / 19, H / (H < 500 ? 9.5 : 11.5));
}
addEventListener('resize', resize); resize();

let ART = null, PROPS = null, DIALS = null, FLOOR = null;
const DIAL_PAL = { green: ['#6cff8a', '#1fae48', '#0a3a18'], amber: ['#fff07a', '#f0b414', '#5a3a04'], red: ['#ff8a7a', '#ff2a18', '#4a0404'] };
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
    if (h === 3) continue;
    x.save(); x.rotate(h / 12 * TAU); x.fillStyle = gold; x.strokeStyle = '#3a2a08'; x.lineWidth = 3;
    if (h === 0) { x.beginPath(); x.moveTo(-30, -m + 30); x.lineTo(30, -m + 30); x.lineTo(0, -m + 100); x.closePath(); x.fill(); x.stroke(); }
    else if (h % 3 === 0) { x.fillRect(-18, -m + 30, 36, 86); x.strokeRect(-18, -m + 30, 36, 86); }
    else { x.beginPath(); x.arc(0, -m + 58, 22, 0, TAU); x.fill(); x.stroke(); }
    x.restore();
  }
  x.fillStyle = '#f6f1e2'; x.strokeStyle = '#d4a63a'; x.lineWidth = 6; x.fillRect(m - 140, -34, 90, 68); x.strokeRect(m - 140, -34, 90, 68);
  x.fillStyle = '#111'; x.font = 'bold 56px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('13', m - 95, 3);
  x.fillStyle = '#f2e6c0'; x.font = 'bold 64px Georgia, serif'; x.fillText('ROLEZ', 0, -m + 180);
  x.font = 'italic 28px Georgia, serif'; x.fillText('Oyster Slimepetual', 0, -m + 222);
  x.font = 'bold 24px Georgia, serif'; x.fillText('OFFICIALLY RUSTIFIED', 0, m - 130);
  const out = document.createElement('canvas'); out.width = out.height = 160;
  out.getContext('2d').drawImage(c, 0, 0, 160, 160);
  return out;
}

// the arena floor, painted once: rusty iron plates, moss, cracks, a glowing rune ring and a riveted rim
function paintFloor() {
  const PPU = 36, M = 3; // margin units
  const c = document.createElement('canvas');
  c.width = (ARENA.w + M * 2) * PPU; c.height = (ARENA.h + M * 2) * PPU;
  const x = c.getContext('2d');
  x.setTransform(PPU, 0, 0, PPU, (HX + M) * PPU, (HY + M) * PPU);
  let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // outer pit
  x.fillStyle = '#1a0d08'; x.fillRect(-HX - M, -HY - M, ARENA.w + M * 2, ARENA.h + M * 2);
  // floor plates
  for (let gx = -HX; gx < HX; gx += 2) for (let gy = -HY; gy < HY; gy += 2) {
    const v = r();
    x.fillStyle = `hsl(${18 + v * 14}, ${22 + v * 18}%, ${17 + v * 8}%)`;
    x.fillRect(gx + 0.04, gy + 0.04, 1.92, 1.92);
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(gx + 0.04, gy + 1.8, 1.92, 0.16);
    x.fillStyle = 'rgba(255,220,170,0.06)'; x.fillRect(gx + 0.04, gy + 0.04, 1.92, 0.1);
    x.fillStyle = 'rgba(200,170,120,0.35)';
    for (const [ox, oy] of [[0.2, 0.2], [1.8, 0.2], [0.2, 1.8], [1.8, 1.8]]) { x.beginPath(); x.arc(gx + ox, gy + oy, 0.06, 0, TAU); x.fill(); }
  }
  // rust stains and moss
  for (let i = 0; i < 160; i++) {
    const px = rand(-HX, HX), py = rand(-HY, HY), rr = rand(0.3, 1.6);
    const g = x.createRadialGradient(px, py, 0, px, py, rr);
    const moss = r() < 0.35;
    g.addColorStop(0, moss ? 'rgba(70,110,40,0.35)' : 'rgba(140,60,20,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rr, 0, TAU); x.fill();
  }
  // cracks
  x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 0.05;
  for (let i = 0; i < 40; i++) {
    let px = rand(-HX, HX), py = rand(-HY, HY); x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 5; k++) { px += rand(-0.8, 0.8); py += rand(-0.8, 0.8); x.lineTo(px, py); }
    x.stroke();
  }
  // rune ring
  x.strokeStyle = 'rgba(255,120,40,0.35)'; x.lineWidth = 0.12;
  x.beginPath(); x.arc(0, 0, 6, 0, TAU); x.stroke(); x.beginPath(); x.arc(0, 0, 5.2, 0, TAU); x.stroke();
  x.fillStyle = 'rgba(255,140,50,0.45)'; x.font = 'bold 0.7px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const runes = 'ᚱᛟᛚᛖᛉᚷᚨᚱᚠᛏᛁᚲᛏᛟᚲ';
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; x.save(); x.translate(Math.cos(a) * 5.6, Math.sin(a) * 5.6); x.rotate(a + Math.PI / 2); x.fillText(runes[i % runes.length], 0, 0); x.restore(); }
  // rim: riveted iron wall with hazard stripes
  const rim = 0.7;
  x.fillStyle = '#2c241e'; x.fillRect(-HX - rim, -HY - rim, ARENA.w + rim * 2, rim); x.fillRect(-HX - rim, HY, ARENA.w + rim * 2, rim);
  x.fillRect(-HX - rim, -HY, rim, ARENA.h); x.fillRect(HX, -HY, rim, ARENA.h);
  x.save(); x.beginPath(); x.rect(-HX - rim, -HY - rim, ARENA.w + rim * 2, ARENA.h + rim * 2); x.rect(-HX - 0.25, -HY - 0.25, ARENA.w + 0.5, ARENA.h + 0.5); x.clip('evenodd');
  for (let i = -80; i < 80; i += 1.0) { x.fillStyle = 'rgba(240,180,20,0.5)'; x.beginPath(); x.moveTo(i, -HY - 1); x.lineTo(i + 0.5, -HY - 1); x.lineTo(i + 0.5 + 30, HY + 30); x.lineTo(i + 30, HY + 30); x.fill(); }
  x.restore();
  x.strokeStyle = '#0c0806'; x.lineWidth = 0.12; x.strokeRect(-HX, -HY, ARENA.w, ARENA.h); x.strokeRect(-HX - rim, -HY - rim, ARENA.w + rim * 2, ARENA.h + rim * 2);
  x.fillStyle = '#c8a870';
  for (let i = -HX; i <= HX; i += 1.5) { for (const yy of [-HY - rim / 2, HY + rim / 2]) { x.beginPath(); x.arc(i, yy, 0.08, 0, TAU); x.fill(); } }
  for (let i = -HY; i <= HY; i += 1.5) { for (const xx of [-HX - rim / 2, HX + rim / 2]) { x.beginPath(); x.arc(xx, i, 0.08, 0, TAU); x.fill(); } }
  return { c, PPU, M };
}

// ---------------------------------------------------------------- state
const G = { mode: 'loading', wave: 0, waveT: 0, waveLen: 30, spawnT: 0, score: 0, gears: 0, kills: 0, time: 0, warpT: 0, shake: 0,
  camX: 0, camY: 0, boss: null, between: 0, rerollCost: 10, taken: {}, loop: 0, hitStop: 0 };
let P = null;
let enemies = [], shields = [], eShots = [], lobs = [], rings = [], lasers = [], marks = [], puddles = [], pickups = [], clouds = [],
  parts = [], texts = [], bolts = [], birds = [], timers = [];

function newPlayer() {
  return { x: 0, y: 2, vx: 0, vy: 0, face: 1, hp: 100, maxHp: 100, spd: 5.4, inv: 0, hurtT: 0, bob: 0,
    slideT: 0, slideCdT: 0, slideCd: 2.4, slideDmg: 22, sdx: 1, sdy: 0, slideHit: new Set(),
    idleT: 0, fartT: 0, throwT: 0.5, throwCd: 0.8, throwAnim: 0, blades: 1, dmg: 14, range: 6.5, shieldSpd: 13,
    warpCdT: 0, warpCd: 14, warpDur: 3, overvolt: 0, ovCount: 0, burrito: 0, burritoT: 3, hands: 0, cuckoo: 0, cuckooT: 2,
    leech: 0, magnet: 2.4, armor: 1, pull: null, tier: 'green' };
}

// ---------------------------------------------------------------- helpers
function say(ent, text, t = 1.6) { ent.say = text; ent.sayT = t; }
function popText(x, y, text, color = '#fff', size = 0.42, life = 0.8) { texts.push({ x, y, text, color, size, life, max: life, vy: -1.3 }); }
function burst(x, y, color, n = 10, spd = 4, life = 0.5, size = 0.12) {
  for (let i = 0; i < n; i++) { const a = rand(0, TAU), s = rand(0.3, 1) * spd; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.5, 1) * life, max: life, color, size: size * rand(0.6, 1.4) }); }
}
function after(t, fn) { timers.push({ t, fn }); }
function banner(a, b, t = 2.2) {
  $('b1').textContent = a; $('b2').textContent = b || '';
  $('banner').style.opacity = 1; clearTimeout(banner._t); banner._t = setTimeout(() => { $('banner').style.opacity = 0; }, t * 1000);
}
const slowF = () => (G.warpT > 0 ? 0.25 : 1);
const sliding = () => P.slideT > 0;
function inArena(o, pad = 0.6) { o.x = clamp(o.x, -HX + pad, HX - pad); o.y = clamp(o.y, -HY + pad, HY - pad); }
function dialTier() { const f = P.hp / P.maxHp; return f > 0.6 ? 'green' : f > 0.3 ? 'amber' : 'red'; }

function hurtPlayer(d, x, y) {
  if (G.mode !== 'play' || P.inv > 0 || sliding()) return false;
  d = Math.round(d * P.armor * (G.wave <= 3 ? 0.7 : 0.85) * (1 + G.loop * 0.25));
  P.hp -= d; P.inv = 0.9; P.hurtT = 0.5; G.shake = Math.max(G.shake, 0.6);
  popText(P.x, P.y - 2.2, '-' + d, '#ff6a5a', 0.5);
  if (x !== undefined) { const a = Math.atan2(P.y - y, P.x - x); P.vx += Math.cos(a) * 6; P.vy += Math.sin(a) * 6; }
  Snd.hurt();
  if (P.hp <= 0) { P.hp = 0; gameOver(); }
  return true;
}

// ---------------------------------------------------------------- spawning
function spawnEnemy(kind, x, y, opts = {}) {
  const k = KINDS[kind];
  if (x === undefined) {
    // somewhere near the arena edge, not right on top of the player
    for (let i = 0; i < 20; i++) {
      const side = (Math.random() * 4) | 0;
      x = side < 2 ? rand(-HX + 1, HX - 1) : (side === 2 ? -HX + 1 : HX - 1);
      y = side >= 2 ? rand(-HY + 1, HY - 1) : (side === 0 ? -HY + 1 : HY - 1);
      if (Math.random() < 0.4) { const a = rand(0, TAU), d = rand(9, 12); x = P.x + Math.cos(a) * d; y = P.y + Math.sin(a) * d; }
      x = clamp(x, -HX + 1, HX - 1); y = clamp(y, -HY + 1, HY - 1);
      if (dist2(x, y, P.x, P.y) > 49) break;
    }
  }
  const sc = 1 + (G.wave - 1) * 0.11 + G.loop * 1.5;
  const hp = Math.round(k.hp * (k.boss ? 1 + G.loop * 1.2 : sc));
  const e = { kind, k, x, y, hp, max: hp, r: k.w * 0.32, face: 1, t: rand(0, 4), flash: 0, kvx: 0, kvy: 0, spawnT: 0.35,
    act: rand(2, 6), state: 'go', stateT: 0, say: null, sayT: 0, zig: rand(0, TAU), boss: !!k.boss, hitBy: new Map(), ...opts };
  enemies.push(e);
  return e;
}
function waveKinds() { return POOL.filter(p => p[0] <= G.wave); }
function spawnFromPool() {
  const pool = waveKinds(); const tot = pool.reduce((a, p) => a + p[2], 0);
  let r = Math.random() * tot; for (const p of pool) { r -= p[2]; if (r <= 0) return spawnEnemy(p[1]); }
  return spawnEnemy('rat');
}

function startWave() {
  G.wave++; G.mode = 'play';
  const bossWave = G.wave % 5 === 0;
  G.waveLen = bossWave ? 0 : Math.min(45, 24 + G.wave * 1.2);
  G.waveT = 0; G.spawnT = 0.5; G.between = 0;
  const nm = WAVE_NAMES[(G.wave - 1) % WAVE_NAMES.length];
  if (bossWave) {
    const key = BOSS_ORDER[((G.wave / 5) - 1) % 5];
    const side = P.x > 0 ? -1 : 1;
    const b = spawnEnemy(key, clamp(P.x + side * 6.5, -HX + 3, HX - 3), clamp(P.y + 1.5, -HY + 4, HY - 2));
    b.spawnT = 1.2; b.atkT = 2.5; b.atkI = 0; G.boss = b;
    b.state = 'intro';
    banner('⚠ ' + KINDS[key].name + ' ⚠', BOSS_INFO[key].tag, 2.6);
    after(0.8, () => say(b, BOSS_INFO[key].intro, 2.4));
    Snd.roar(); Snd.setBoss(true);
    $('bossBox').style.display = 'block'; $('bossName').textContent = KINDS[key].name;
  } else {
    banner('WAVE ' + G.wave, '"' + nm + '"', 2);
    Snd.fanfare(); Snd.setBoss(false);
  }
  $('waveTxt').textContent = 'WAVE ' + G.wave + (G.loop ? ' +' + G.loop : '');
}

function endWave() {
  G.mode = 'clear'; G.between = 1.6;
  for (const e of enemies) {
    if (e.boss) continue;
    if (Math.random() < 0.35) say(e, pick(CLOCKOUT), 1.2);
    after(rand(0.2, 0.9), () => killEnemy(e, true));
  }
  eShots.length = 0; lobs.length = 0; rings.length = 0; lasers.length = 0; marks.length = 0;
  Snd.win();
  banner(G.boss ? 'BOSS DOWN!' : 'WAVE CLEAR!', G.boss ? pick(['Garf is not impressed.', 'Rowblex checks his watch.', 'That\'s going on the fridge.']) : pick(['Everybody clocked out.', 'Overtime denied.', 'Garf burps.']), 1.6);
  G.boss = null; $('bossBox').style.display = 'none'; Snd.setBoss(false);
}

// ---------------------------------------------------------------- upgrades
function upgradeChoices() {
  const lv = (u) => G.taken[u.id] || 0;
  const avail = UPGRADES.filter(u => lv(u) < u.max && u.id !== 'snack');
  const out = [];
  while (out.length < 3 && avail.length) {
    // weighted: cursed ones are rarer
    const i = (Math.random() * avail.length) | 0;
    if (avail[i].cursed && Math.random() < 0.6) continue;
    out.push(avail.splice(i, 1)[0]);
  }
  if (P.hp < P.maxHp * 0.45 && Math.random() < 0.7) out[out.length - 1] = UPGRADES.find(u => u.id === 'snack');
  return out;
}
let choices = [], selIdx = 0;
function showPick() {
  G.mode = 'pick';
  choices = upgradeChoices(); selIdx = 0;
  const box = $('cards'); box.innerHTML = '';
  choices.forEach((u, i) => {
    const d = document.createElement('div'); d.className = 'card' + (u.cursed ? ' cursed' : '') + (i === 0 ? ' sel' : '');
    const lv = G.taken[u.id] || 0;
    d.innerHTML = `<div class="ico">${u.ico}</div><div class="nm">${u.nm}</div><div class="ds">${u.ds}</div><div class="fl">${u.fl}</div>` +
      (u.max < 99 ? `<div class="lv">${lv ? 'Level ' + lv + ' → ' + (lv + 1) : 'NEW'}</div>` : '') + `<div class="lv" style="opacity:.5">[${i + 1}]</div>`;
    d.addEventListener('click', () => choose(i));
    box.appendChild(d);
  });
  $('pickTitle').textContent = (G.wave % 5 === 0 ? 'BOSS DOWN!' : 'WAVE ' + G.wave + ' CLEAR!') + ' PICK ONE';
  $('reroll').textContent = `🎲 Reroll (${G.rerollCost} ⚙)`; $('reroll').disabled = G.gears < G.rerollCost;
  $('pick').classList.add('on');
}
function choose(i) {
  if (G.mode !== 'pick') return;
  const u = choices[i]; if (!u) return;
  u.apply(P); G.taken[u.id] = (G.taken[u.id] || 0) + 1;
  Snd.pickup(); Snd.win();
  $('pick').classList.remove('on');
  P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.1);
  popText(P.x, P.y - 2.4, u.nm.toUpperCase() + '!', '#ffd76a', 0.55, 1.4);
  if (G.wave === 25) { G.loop++; banner('YOU BEAT DOOMSLAB!', 'Endless mode: everything is angrier now.', 3); }
  G.mode = 'play'; G.between = -1;
  after(0.6, startWave);
  G.mode = 'clear';
}
$('reroll').addEventListener('click', () => {
  if (G.gears < G.rerollCost || G.mode !== 'pick') return;
  G.gears -= G.rerollCost; G.rerollCost += 10; Snd.squeak();
  $('pick').classList.remove('on'); showPick();
});
function takenIcons() { return Object.entries(G.taken).map(([id, n]) => { const u = UPGRADES.find(q => q.id === id); return u.ico + (n > 1 ? '×' + n : ''); }).join('  '); }

// ---------------------------------------------------------------- bosses
// attack primitives
function fan(x, y, ang, n, spread, speed, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = ang + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
    eShots.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: o.r || 0.25, dmg: o.dmg || 12, life: o.life || 4, color: o.color || '#ff5a3a', look: o.look, ang: a, spin: 0 });
  }
}
function ringWave(x, y, o = {}) { rings.push({ x, y, r: 0.4, speed: o.speed || 7, max: o.max || 12, dmg: o.dmg || 16, color: o.color || '#ffb040', hit: false }); G.shake = Math.max(G.shake, 0.8); Snd.land(); }
function lob(x, y, tx, ty, o = {}) { lobs.push({ x0: x, y0: y, tx, ty, t: 0, T: o.T || 1.0, h: o.h || 3, look: o.look || 'cake', radius: o.radius || 1.4, dmg: o.dmg || 15, puddle: o.puddle, spin: rand(0, TAU) }); }
function laser(x, y, ang, o = {}) { lasers.push({ x, y, ang, tele: o.tele ?? 0.8, dur: o.dur || 0.5, t: 0, dmg: o.dmg || 18, sweep: o.sweep || 0, src: o.src, colors: o.colors || ['#ff3a2a'], len: 40, hitT: 0, w: o.w || 0.45 }); }
function mark(x, y, o = {}) { marks.push({ x, y, r: o.r || 1.1, tele: o.tele || 0.9, t: 0, dmg: o.dmg || 16, color: o.color || '#7ad0ff' }); }
function angTo(e) { return Math.atan2(P.y - e.y, P.x - e.x); }
function bossCenter(b) { return [b.x, b.y - b.k.w * 0.35]; }

const BOSS_INFO = {
  prof: { tag: 'Safety third.', intro: 'SAFETY THIRD, SPECIMEN!', attacks: [
    (b) => { say(b, 'SCIENCE!!'); for (let i = 0; i < 3; i++) after(i * 0.25, () => { const [cx, cy] = bossCenter(b); lob(cx, cy, P.x + rand(-2, 2), P.y + rand(-2, 2), { look: 'flask', puddle: 4, radius: 1.3, dmg: 10 }); Snd.throw(); }); return 1.6; },
    (b) => { say(b, 'COME HERE, SPECIMEN!'); const [cx, cy] = bossCenter(b); const a = angTo(b);
      laser(cx, cy, a, { tele: 0.75, dur: 0.25, dmg: 10, colors: ['#c8ccd0'], w: 0.5, hook: true }); lasers[lasers.length - 1].hook = b; return 1.6; },
    (b) => { say(b, 'TIME SKIP!'); b.fade = 0.5; after(0.5, () => { b.x = clamp(P.x - P.face * 4, -HX + 2, HX - 2); b.y = clamp(P.y + rand(-1, 1), -HY + 2, HY - 2); Snd.zap(); });
      for (let i = 0; i < 3; i++) after(0.6 + i * 0.3, () => mark(P.x + rand(-1.2, 1.2), P.y + rand(-1.2, 1.2), { tele: 0.8 })); return 2.2; },
    (b) => { say(b, 'LAB EXPERIMENTS, ATTACK!'); for (let i = 0; i < 4 + G.loop * 2; i++) after(i * 0.15, () => spawnEnemy(pick(['slime', 'rat', 'eyeball']), b.x + rand(-2, 2), b.y + rand(0.5, 2), { minion: true })); Snd.prof(); return 1.4; },
    (b) => { say(b, 'HOOK CHOP!'); b.dash = { tx: P.x, ty: P.y, t: 0.6, tele: 0.45 }; after(1.05, () => ringWave(b.x, b.y, { max: 4, dmg: 18, color: '#ffe45a' })); return 1.8; },
  ] },
  cat: { tag: 'Three legs. Zero chill.', intro: 'MEOW. (THREATENING)', attacks: [
    (b) => { say(b, 'FISH PILLS! TAKE YOUR MEDS!'); for (let i = 0; i < 3; i++) after(i * 0.35, () => { const [cx, cy] = bossCenter(b); fan(cx, cy, angTo(b), 7, 1.1, 7, { look: 'fish', r: 0.28, dmg: 12 }); Snd.throw(); }); return 1.8; },
    (b) => { say(b, 'POUNCE!'); const tx = P.x, ty = P.y; mark(tx, ty, { r: 1.8, tele: 0.9, dmg: 0, color: '#ff5a3a' }); b.jump = { x0: b.x, y0: b.y, tx, ty, t: 0, T: 0.9 };
      after(0.9, () => ringWave(tx, ty, { dmg: 18, max: 9 })); return 2.0; },
    (b) => { say(b, '*HACK* *HACK* HAIRBALL!'); for (let i = 0; i < 2 + G.loop; i++) after(i * 0.3, () => { const [cx, cy] = bossCenter(b); lob(cx, cy, P.x + rand(-1.5, 1.5), P.y + rand(-1.5, 1.5), { look: 'hairball', radius: 2.0, dmg: 18, T: 1.1 }); }); return 1.8; },
    (b) => { say(b, 'HEADBAND LASER. PEW.'); const [cx, cy] = bossCenter(b); laser(cx, cy - 0.6, angTo(b), { tele: 0.9, dur: 0.6, dmg: 18, src: b, srcDy: -0.6 }); return 1.9; },
  ] },
  santa: { tag: 'He knows when you\'ve been naughty.', intro: 'HO HO HO! MERRY CHRISTMAS, ORB BOY!', attacks: [
    (b) => { say(b, pick(['PRESENTS! (EXPLOSIVE)', 'MERRY CHRISTMAS! THEY EXPLODE!'])); for (let i = 0; i < 5; i++) after(i * 0.18, () => { const [cx, cy] = bossCenter(b); lob(cx, cy, P.x + rand(-3, 3), P.y + rand(-3, 3), { look: 'gift', radius: 1.5, dmg: 15 }); Snd.throw(); }); return 2.0; },
    (b) => { say(b, 'CANDY-CANE LASER!'); const [cx, cy] = bossCenter(b); const a = angTo(b) - 1.0; laser(cx, cy, a, { tele: 0.7, dur: 1.6, dmg: 16, sweep: 1.25, colors: ['#ff3a2a', '#ffffff'], src: b }); return 2.8; },
    (b) => { say(b, 'SACK SLAM!'); const tx = P.x, ty = P.y; mark(tx, ty, { r: 2, tele: 1.0, dmg: 0, color: '#ff5a3a' }); b.jump = { x0: b.x, y0: b.y, tx, ty, t: 0, T: 1.0 };
      after(1.0, () => { ringWave(tx, ty, { dmg: 18 }); after(0.35, () => ringWave(tx, ty, { dmg: 18, speed: 5 })); }); return 2.3; },
    (b) => { say(b, 'ON DASHER! ON DRONER!'); for (let i = 0; i < 4 + G.loop * 2; i++) after(i * 0.2, () => spawnEnemy('drone', b.x + rand(-2, 2), b.y - 1, { minion: true })); return 1.6; },
  ] },
  mech: { tag: 'Formerly Sir Shields-a-Lot.', intro: 'TARGET ACQUIRED. TARGET IS... ROUND.', attacks: [
    (b) => { say(b, 'EYE LASER ENGAGED.'); for (let i = 0; i < 3; i++) after(i * 0.75, () => { const [cx, cy] = bossCenter(b); laser(cx, cy - 0.4, angTo(b), { tele: 0.6, dur: 0.35, dmg: 18, src: b, srcDy: -0.4 }); }); return 2.6; },
    (b) => { say(b, 'SHIELD THROW!'); const [cx, cy] = bossCenter(b); const a = angTo(b);
      eShots.push({ x: cx, y: cy, vx: Math.cos(a) * 10, vy: Math.sin(a) * 10, r: 0.7, dmg: 20, life: 3, look: 'eshield', boom: b, boomT: 0.9, spin: 0 }); Snd.throw(); return 2.2; },
    (b) => { say(b, 'STOMP. STOMP. STOMP.'); for (let i = 0; i < 3; i++) after(i * 0.55, () => ringWave(b.x, b.y, { dmg: 16, color: '#b080ff' })); return 2.2; },
    (b) => { say(b, 'LIGHTNING VOLLEY.'); for (let i = 0; i < 2 + G.loop; i++) after(i * 0.45, () => { const [cx, cy] = bossCenter(b); fan(cx, cy, angTo(b), 9, 1.6, 6.5, { color: '#c070ff', r: 0.3, dmg: 13 }); Snd.zap(); }); return 1.8; },
  ] },
  golem: { tag: 'The final boss. Probably.', intro: 'I AM DOOMSLAB. I HAVE A SLAB. OF DOOM.', attacks: [
    (b) => { say(b, 'RELEASE THE HIVE.'); for (let i = 0; i < 6 + G.loop * 2; i++) after(i * 0.12, () => spawnEnemy('bot', b.x + rand(-2.5, 2.5), b.y + rand(-0.5, 1), { minion: true })); return 1.6; },
    (b) => { say(b, 'SLAB. SLAM.'); ringWave(b.x, b.y, { dmg: 20 }); after(0.4, () => ringWave(b.x, b.y, { dmg: 20, speed: 5 }));
      for (let i = 0; i < 4; i++) after(0.2 + i * 0.15, () => lob(b.x, b.y - 3, P.x + rand(-3, 3), P.y + rand(-3, 3), { look: 'rock', radius: 1.3, dmg: 15 })); return 2.2; },
    (b) => { say(b, 'DOOM BEAMS.'); const [cx, cy] = bossCenter(b); const a = angTo(b);
      laser(cx, cy, a - 0.9, { tele: 0.8, dur: 1.4, dmg: 18, sweep: 0.9, src: b, colors: ['#ff3a2a', '#ffa020'] });
      laser(cx, cy, a + 0.9, { tele: 0.8, dur: 1.4, dmg: 18, sweep: -0.9, src: b, colors: ['#ff3a2a', '#ffa020'] }); return 2.6; },
    (b) => { say(b, 'EVERYBODY DUCK.'); for (let i = 0; i < 2 + G.loop; i++) after(i * 0.5, () => { const [cx, cy] = bossCenter(b); fan(cx, cy, i * 0.2, 18, TAU * (17 / 18), 5.5, { color: '#ff7020', r: 0.3, dmg: 14 }); Snd.zap(); }); return 1.8; },
    (b) => { say(b, 'COME HERE.'); b.dash = { tx: P.x, ty: P.y, t: 0.7, tele: 0.6 }; after(1.3, () => ringWave(b.x, b.y, { max: 6, dmg: 20 })); return 2.0; },
  ] },
};

// tiny spider bots from Doomslab's chest hive, drawn from PROPS
KINDS.bot = { w: 0.75, hp: 14, dmg: 8, spd: 3.6, ai: 'chase', gear: 0, name: 'Spider Bot' };

function updateBoss(b, dt) {
  const info = BOSS_INFO[b.kind];
  if (b.state === 'intro') { b.stateT += dt; if (b.stateT > 2) { b.state = 'go'; } return; }
  // drift toward a comfortable distance from the player
  if (b.jump) {
    const j = b.jump; j.t += dt; const f = Math.min(1, j.t / j.T);
    b.x = lerp(j.x0, j.tx, f); b.y = lerp(j.y0, j.ty, f); b.hop = Math.sin(f * Math.PI) * 4;
    if (f >= 1) { b.jump = null; b.hop = 0; }
    return;
  }
  if (b.dash) {
    const d = b.dash;
    if (d.tele > 0) { d.tele -= dt; b.flash = 0.1; return; }
    d.t -= dt; const a = Math.atan2(d.ty - b.y, d.tx - b.x), s = 13;
    if (dist2(b.x, b.y, d.tx, d.ty) > 0.2) { b.x += Math.cos(a) * s * dt; b.y += Math.sin(a) * s * dt; }
    if (d.t <= 0) b.dash = null;
    return;
  }
  const d = Math.sqrt(dist2(b.x, b.y, P.x, P.y)), want = 5.5, a = angTo(b);
  const mv = (d > want + 1 ? 1 : d < want - 1.5 ? -0.6 : 0) * b.k.spd;
  b.x += Math.cos(a) * mv * dt; b.y += Math.sin(a) * mv * dt;
  b.atkT -= dt;
  if (b.atkT <= 0) {
    const fn = info.attacks[b.atkI % info.attacks.length];
    b.atkI += Math.random() < 0.3 ? 2 : 1;
    const dur = fn(b);
    const rage = b.hp < b.max * 0.5;
    if (rage && !b.raged) { b.raged = true; say(b, pick(['NOW I\'M MAD.', 'OK, NO MORE MR. NICE BOSS.', 'THAT WAS MY GOOD SIDE!']), 2); Snd.roar(); }
    b.atkT = dur + (rage ? 0.5 : 1.1) - G.loop * 0.2;
  }
}

// ---------------------------------------------------------------- update
const keys = new Set();
const input = { x: 0, y: 0, slide: false, warp: false };
function readInput() {
  let x = 0, y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x--;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x++;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y--;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y++;
  if (touch.active) { x = touch.dx; y = touch.dy; }
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  input.x = x; input.y = y;
}

function nearestEnemy(x, y, maxD, exclude) {
  let best = null, bd = maxD * maxD;
  for (const e of enemies) { if (e.dead || e.spawnT > 0.2 || (exclude && exclude.has(e))) continue; const d = dist2(x, y, e.x, e.y - e.r); if (d < bd) { bd = d; best = e; } }
  return best;
}

function damageEnemy(e, d, src, kx = 0, ky = 0) {
  if (e.dead) return;
  e.hp -= d; e.flash = 0.12;
  popText(e.x + rand(-0.3, 0.3), e.y - e.k.w * 0.8, Math.round(d), src === 'volt' ? '#9ff' : src === 'slide' ? '#9f6' : '#fff', d > 40 ? 0.55 : 0.38, 0.6);
  if (!e.boss) { e.kvx += kx; e.kvy += ky; }
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e, quiet) {
  if (e.dead) return; e.dead = true;
  const ec = e.k.w * 0.4;
  burst(e.x, e.y - ec, '#ffd76a', quiet ? 6 : 12, 5, 0.5); burst(e.x, e.y - ec, '#5dff3a', 5, 3, 0.6);
  if (!quiet) { G.kills++; G.score += Math.round(e.max * (1 + G.loop)); if (P.leech) P.hp = Math.min(P.maxHp, P.hp + P.leech); }
  if (!quiet && Math.random() < 0.18) say(e, pick(DEATH), 1);
  const n = e.k.gear; for (let i = 0; i < n; i++) pickups.push({ x: e.x + rand(-0.4, 0.4), y: e.y + rand(-0.3, 0.3), vx: rand(-2, 2), vy: rand(-2, 2), type: 'gear', t: 0 });
  if (!quiet && !e.boss && Math.random() < 0.035) pickups.push({ x: e.x, y: e.y, vx: 0, vy: 0, type: 'fish', t: 0 });
  Snd.hit();
  if (e.boss) {
    G.shake = 2; Snd.die(); Snd.roar();
    for (let i = 0; i < 6; i++) after(i * 0.15, () => burst(e.x + rand(-1.5, 1.5), e.y - rand(0, 3), pick(['#ffd76a', '#ff7a3a', '#fff']), 20, 7, 0.8, 0.18));
    say(e, e.kind === 'santa' ? 'MERRY CHRISTMAS TO ALL... AND TO ALL... A GOOD FIGHT!' : pick(['I\'LL BE BACK... NEXT LOOP!', 'TELL MY ROOMBA I LOVED IT', 'THIS WAS A RENTAL!']), 2.5);
    G.score += 5000 * (1 + G.loop);
    for (const m of enemies) if (m.minion) after(rand(0.1, 0.6), () => killEnemy(m, true));
    e.deathT = 1.4; e.dead = false; e.dying = true; // stays on screen for a moment
    after(1.4, () => { e.dead = true; endWave(); });
  }
}

function throwVolley(target) {
  const a0 = Math.atan2(target.y - target.r - (P.y - 1.2), target.x - P.x);
  const n = P.blades;
  for (let i = 0; i < n; i++) {
    const a = a0 + (n > 1 ? (i - (n - 1) / 2) * 0.32 : 0);
    shields.push({ x: P.x, y: P.y - 1.2, dx: Math.cos(a), dy: Math.sin(a), trav: 0, back: false, hit: new Set(), spin: rand(0, TAU), big: 1, dmg: P.dmg, life: 4 });
  }
  P.throwAnim = 0.25;
  Snd.throw();
}

function timeWarp() {
  if (P.warpCdT > 0 || G.mode !== 'play') return;
  P.warpCdT = P.warpCd + P.warpDur; G.warpT = P.warpDur;
  const t = nearestEnemy(P.x, P.y, 30);
  const a = t ? Math.atan2(t.y - t.r - (P.y - 1.2), t.x - P.x) : (P.face > 0 ? 0 : Math.PI);
  shields.push({ x: P.x, y: P.y - 1.2, dx: Math.cos(a), dy: Math.sin(a), trav: 0, back: false, hit: new Set(), spin: 0, big: 1.7, dmg: P.dmg * 3, life: 5, charged: true });
  Snd.warp(); Snd.throw();
  popText(P.x, P.y - 2.6, 'TIME WARP!', '#7ad0ff', 0.6, 1.2);
  G.shake = 0.6;
}

function startSlide() {
  if (P.slideCdT > 0 || sliding() || G.mode !== 'play') return;
  let dx = input.x, dy = input.y; if (!dx && !dy) { dx = P.face; dy = 0; }
  const m = Math.hypot(dx, dy); P.sdx = dx / m; P.sdy = dy / m;
  P.slideT = 0.42; P.slideCdT = P.slideCd; P.slideHit = new Set(); P.idleT = 0;
  Snd.slime(); Snd.dash();
  if (Math.random() < 0.3) popText(P.x, P.y - 2.2, pick(['WHEEEE!', 'BELLY SLIDE!', 'SLIPPY!']), '#9f6', 0.45);
}

function fart(big, auto) {
  const r = big ? 1.6 + P.burrito * 0.35 : 1.2;
  clouds.push({ x: P.x - P.face * 1.2, y: P.y - 0.3, r, life: big ? 2.6 : 1.8, max: big ? 2.6 : 1.8, tick: 0, dmg: big ? 6 + P.burrito * 4 : 6 });
  Snd.fart(big);
  if (!auto || Math.random() < 0.25) popText(P.x - P.face * 1.4, P.y - 1.6, pick(GARF_FART), '#9f6', 0.42, 1);
}

function update(dt) {
  G.time += dt;
  Snd.update(dt);
  if (G.mode === 'title' || G.mode === 'loading') { updateTitle(dt); return; }
  if (G.mode === 'pick' || G.mode === 'pause' || G.mode === 'over') { updateFx(dt * (G.mode === 'over' ? 1 : 0)); return; }
  readInput();
  const sf = slowF(), edt = dt * sf;
  if (G.warpT > 0) { G.warpT -= dt; if (Math.floor(G.warpT * 2) !== Math.floor((G.warpT + dt) * 2)) Snd.tick(Math.floor(G.warpT * 2) % 2); }

  // timers run on enemy time (they're mostly boss attack follow-ups)
  for (let i = timers.length - 1; i >= 0; i--) { const t = timers[i]; t.t -= (G.mode === 'clear' ? dt : edt); if (t.t <= 0) { timers.splice(i, 1); t.fn(); } }

  // ---- player
  if (P.hp > 0) {
    if (keys.has('Space') || input.slide) { startSlide(); input.slide = false; }
    if (input.warp) { timeWarp(); input.warp = false; }
    P.inv = Math.max(0, P.inv - dt); P.hurtT = Math.max(0, P.hurtT - dt);
    P.slideCdT = Math.max(0, P.slideCdT - dt); P.warpCdT = Math.max(0, P.warpCdT - dt); P.throwAnim = Math.max(0, P.throwAnim - dt);
    let tvx, tvy;
    if (sliding()) {
      P.slideT -= dt; const s = P.spd * 2.7; tvx = P.sdx * s; tvy = P.sdy * s;
      if (Math.random() < 0.8) parts.push({ x: P.x - P.sdx * 0.8 + rand(-0.3, 0.3), y: P.y + rand(-0.1, 0.2), vx: 0, vy: 0, life: 0.6, max: 0.6, color: '#5dff3a', size: 0.14 });
      for (const e of enemies) {
        if (e.dead || P.slideHit.has(e) || e.spawnT > 0) continue;
        if (dist2(P.x, P.y - 0.4, e.x, e.y - e.r * 0.5) < (1.1 + e.r) ** 2) { P.slideHit.add(e); damageEnemy(e, P.slideDmg * (e.boss ? 0.6 : 1), 'slide', P.sdx * 6, P.sdy * 6); Snd.bonk(); }
      }
      P.vx = tvx; P.vy = tvy;
    } else {
      tvx = input.x * P.spd; tvy = input.y * P.spd;
      const k = 1 - Math.exp(-dt * 14); P.vx += (tvx - P.vx) * k; P.vy += (tvy - P.vy) * k;
    }
    if (P.pull) { const pl = P.pull; pl.t -= dt; const a = Math.atan2(pl.y - P.y, pl.x - P.x); P.vx = Math.cos(a) * 14; P.vy = Math.sin(a) * 14; if (pl.t <= 0 || dist2(P.x, P.y, pl.x, pl.y) < 6) P.pull = null; }
    P.x += P.vx * dt; P.y += P.vy * dt; inArena(P, 1.2);
    const spd = Math.hypot(P.vx, P.vy);
    if (Math.abs(P.vx) > 0.3) P.face = P.vx > 0 ? 1 : -1;
    P.bob += spd * dt * 2.2;
    // idle fart, Garf's signature move
    if (spd < 0.3 && !sliding()) { P.idleT += dt; if (P.idleT > 3) { P.idleT = 0.5; fart(Math.random() < 0.3); } } else P.idleT = 0;
    if (P.burrito) { P.burritoT -= dt; if (P.burritoT <= 0) { P.burritoT = Math.max(2, 5 - P.burrito * 0.7); fart(true, true); } }
    // auto-throw the ROLEZ
    P.throwT -= dt;
    if (P.throwT <= 0) { const t = nearestEnemy(P.x, P.y - 1, P.range * 1.15); if (t) { throwVolley(t); P.throwT = P.throwCd; } else P.throwT = 0.1; }
    // cuckoo birds
    if (P.cuckoo) { P.cuckooT -= dt; if (P.cuckooT <= 0 && enemies.length) { P.cuckooT = 5; for (let i = 0; i < P.cuckoo * 2; i++) after(i * 0.08, () => { if (P.hp > 0) birds.push({ x: P.x, y: P.y - 2, vx: rand(-4, 4), vy: rand(-6, -2), t: 0, target: null }); }); Snd.squeak(); popText(P.x, P.y - 2.8, 'CUCKOO!', '#ffd76a', 0.45); } }
    const tier = dialTier();
    if (tier !== P.tier) {
      const worse = ['green', 'amber', 'red'].indexOf(tier) > ['green', 'amber', 'red'].indexOf(P.tier);
      P.tier = tier;
      popText(P.x, P.y - 3, tier === 'green' ? 'ROLEZ: ALL GREEN' : tier === 'amber' ? 'ROLEZ: AMBER WARNING' : 'ROLEZ: RED ALERT!', tier === 'green' ? '#6cff8a' : tier === 'amber' ? '#ffc21a' : '#ff3a28', 0.5, 1.4);
      if (worse) Snd.bonk();
    }
  }

  // ---- shields
  for (let i = shields.length - 1; i >= 0; i--) {
    const s = shields[i]; s.spin += dt * 18; s.life -= dt;
    const spd = P.shieldSpd * (s.charged ? 1.1 : 1);
    if (!s.back) {
      s.x += s.dx * spd * dt; s.y += s.dy * spd * dt; s.trav += spd * dt;
      if (s.trav > P.range * (s.charged ? 1.4 : 1) || Math.abs(s.x) > HX + 1 || Math.abs(s.y) > HY + 1) { s.back = true; s.hit = new Set(); }
    } else {
      const tx = P.x, ty = P.y - 1.2, a = Math.atan2(ty - s.y, tx - s.x);
      s.x += Math.cos(a) * spd * 1.25 * dt; s.y += Math.sin(a) * spd * 1.25 * dt;
      if (dist2(s.x, s.y, tx, ty) < 0.6 || s.life < 0) { shields.splice(i, 1); continue; }
    }
    const R = 0.42 * s.big;
    for (const e of enemies) {
      if (e.dead || e.dying || s.hit.has(e) || e.spawnT > 0.15) continue;
      const ey = e.y - e.k.w * (e.boss ? 0.35 : 0.3) - (e.hop || 0);
      if (dist2(s.x, s.y, e.x, ey) < (R + e.r) ** 2) {
        s.hit.add(e);
        damageEnemy(e, s.dmg * rand(0.9, 1.1), 'blade', s.dx * 3, s.dy * 3);
        burst(s.x, s.y, '#fff3b0', 4, 4, 0.25, 0.08);
        if (P.overvolt) { P.ovCount++; if (P.ovCount % 3 === 0) overvolt(e); }
      }
    }
  }

  // ---- orbiting second hands
  if (P.hands) {
    for (let h = 0; h < P.hands; h++) {
      const a = G.time * 3.2 + h * TAU / P.hands;
      for (const e of enemies) {
        if (e.dead || e.dying || e.spawnT > 0) continue;
        const last = e.hitBy.get('hand' + h) || -9; if (G.time - last < 0.45) continue;
        // distance from enemy to the hand segment
        const ex = e.x - P.x, ey = (e.y - e.r) - (P.y - 0.8);
        const along = ex * Math.cos(a) + ey * Math.sin(a), perp = Math.abs(-ex * Math.sin(a) + ey * Math.cos(a));
        if (along > 0.6 && along < 3.2 + e.r && perp < 0.35 + e.r) { e.hitBy.set('hand' + h, G.time); damageEnemy(e, P.dmg * 0.7, 'blade', Math.cos(a) * 2, Math.sin(a) * 2); }
      }
    }
  }

  // ---- fart clouds
  for (let i = clouds.length - 1; i >= 0; i--) {
    const c = clouds[i]; c.life -= dt; c.tick -= dt;
    if (c.tick <= 0) { c.tick = 0.4; for (const e of enemies) if (!e.dead && !e.dying && dist2(c.x, c.y, e.x, e.y) < (c.r + e.r) ** 2) { damageEnemy(e, c.dmg, 'slide'); if (!e.boss && Math.random() < 0.05) say(e, pick(['EWWW!', 'what IS that', 'my EYES', '*cough*']), 1); } }
    if (c.life <= 0) clouds.splice(i, 1);
  }

  // ---- cuckoo birds
  for (let i = birds.length - 1; i >= 0; i--) {
    const b = birds[i]; b.t += dt;
    if (!b.target || b.target.dead) b.target = nearestEnemy(b.x, b.y, 30);
    if (b.t > 0.3 && b.target) { const tx = b.target.x, ty = b.target.y - b.target.r, a = Math.atan2(ty - b.y, tx - b.x); b.vx += Math.cos(a) * 40 * dt; b.vy += Math.sin(a) * 40 * dt; const m = Math.hypot(b.vx, b.vy); if (m > 11) { b.vx *= 11 / m; b.vy *= 11 / m; } }
    else b.vy += 6 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    let boom = b.t > 4;
    if (b.target && dist2(b.x, b.y, b.target.x, b.target.y - b.target.r) < (0.4 + b.target.r) ** 2) boom = true;
    if (boom) { birds.splice(i, 1); burst(b.x, b.y, '#ffb040', 12, 5, 0.4); Snd.bonk(); for (const e of enemies) if (!e.dead && dist2(b.x, b.y, e.x, e.y - e.r) < 1.6 ** 2) damageEnemy(e, 18 + P.dmg * 0.3, 'blade'); }
  }

  // ---- enemies
  if (G.mode === 'play' && !G.boss && G.waveLen) {
    G.waveT += dt;
    G.spawnT -= dt;
    const cap = Math.min(110, 18 + G.wave * 5);
    if (G.spawnT <= 0 && enemies.length < cap && G.waveT < G.waveLen - 1.5) {
      const rate = 0.55 + G.wave * 0.27;
      G.spawnT = 1 / rate;
      const group = Math.random() < 0.15 ? 3 + ((G.wave / 3) | 0) : 1;
      for (let i = 0; i < group; i++) spawnFromPool();
    }
    if (G.waveT >= G.waveLen) endWave();
  }
  if (G.mode === 'play' && G.boss && !G.boss.dying) {
    G.spawnT -= dt;
    if (G.spawnT <= 0 && enemies.length < 14 + G.wave) { G.spawnT = 2.2; spawnFromPool(); }
  }

  for (const e of enemies) {
    if (e.dead) continue;
    e.t += edt; e.flash = Math.max(0, e.flash - dt); e.sayT -= dt;
    if (e.spawnT > 0) { e.spawnT -= dt; continue; }
    if (e.dying) continue;
    if (e.fade > 0) e.fade -= edt;
    const dx = P.x - e.x, dy = (P.y - 0.2) - e.y, d = Math.hypot(dx, dy) || 1;
    e.face = dx > 0 ? 1 : -1;
    // knockback decay
    e.x += e.kvx * dt; e.y += e.kvy * dt; e.kvx *= Math.exp(-dt * 8); e.kvy *= Math.exp(-dt * 8);
    const spd = e.k.spd * edt;
    if (e.boss) updateBoss(e, edt);
    else if (e.state === 'phone') { e.stateT -= edt; if (e.stateT <= 0) { e.state = 'go'; say(e, pick(['oh wait, FIGHT', 'ok ok I\'m back', 'where was I']), 1); } }
    else {
      switch (e.k.ai) {
        case 'chase': case 'drone': default: {
          const wob = Math.sin(e.t * 2 + e.zig) * 0.35;
          const ax = dx / d, ay = dy / d;
          e.x += (ax - ay * wob) * spd; e.y += (ay + ax * wob) * spd;
          break;
        }
        case 'fly': {
          e.zig += edt * 3;
          e.x += (dx / d + Math.cos(e.zig) * 0.8) * spd; e.y += (dy / d + Math.sin(e.zig * 1.3) * 0.8) * spd;
          break;
        }
        case 'peeper': case 'lobber': {
          const want = e.k.ai === 'peeper' ? 6 : 5.5, m = d > want + 0.5 ? 1 : d < want - 1 ? -1 : 0;
          e.zig += edt;
          e.x += (dx / d * m - dy / d * 0.4 * Math.sin(e.zig)) * spd; e.y += (dy / d * m + dx / d * 0.4 * Math.sin(e.zig)) * spd;
          break;
        }
      }
      // ranged antics
      e.act -= edt;
      if (e.act <= 0) {
        e.act = rand(3.5, 7);
        const near = d < 9;
        if (e.k.ai === 'peeper' && near) {
          say(e, 'PEW PEW!', 1.2);
          const a = Math.atan2(P.y - 0.8 - (e.y - 0.6), P.x - e.x), ex = e.x, ey = e.y - 0.6;
          laser(ex, ey, a, { tele: 0.75, dur: 0.3, dmg: e.k.dmg, w: 0.35 }); lasers[lasers.length - 1].src = e; lasers[lasers.length - 1].srcDy = -0.6;
        } else if (e.k.ai === 'lobber' && near) {
          say(e, pick(WEAPON_SAY.fruitcake), 1.2);
          lob(e.x, e.y - 1, P.x + rand(-1, 1), P.y + rand(-1, 1), { look: 'cake', radius: 1.3, dmg: e.k.dmg });
        } else if (e.k.weapon && near && Math.random() < 0.6 && G.wave >= 3) {
          const w = e.k.weapon; if (Math.random() < 0.5) say(e, pick(WEAPON_SAY[w]), 1.2);
          if (w === 'fruitcake') lob(e.x, e.y - 0.6, P.x, P.y, { look: 'cake', radius: 1.2, dmg: e.k.dmg });
          else { const a = Math.atan2(P.y - 0.8 - (e.y - 0.5), P.x - e.x); eShots.push({ x: e.x, y: e.y - 0.5, vx: Math.cos(a) * 6.5, vy: Math.sin(a) * 6.5, r: 0.3, dmg: e.k.dmg, life: 3, look: w, ang: a, spin: 0 }); if (w === 'chicken') Snd.squeak(); }
        } else if (Math.random() < 0.12 && d > 6 && e.k.ai === 'chase') {
          e.state = 'phone'; e.stateT = 1.6; say(e, pick(PHONE), 1.6);
        } else if (Math.random() < 0.25) say(e, pick(TAUNTS), 1.5);
      }
    }
    inArena(e, 0.5);
    // contact damage
    if (!e.dying && d < e.r + 0.85 && (e.fade || 0) <= 0) {
      if (hurtPlayer(e.k.dmg, e.x, e.y)) { if (e.k.ai === 'drone' || e.kind === 'bot') killEnemy(e, true); else if (!e.boss) { e.kvx -= dx / d * 4; e.kvy -= dy / d * 4; } }
    }
  }
  // separation (cheap pairwise for non-bosses)
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i]; if (a.dead || a.boss) continue;
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j]; if (b.dead || b.boss) continue;
      const rr = a.r + b.r, dx = b.x - a.x, dy = b.y - a.y, dd = dx * dx + dy * dy;
      if (dd < rr * rr && dd > 0.0001) { const d = Math.sqrt(dd), push = (rr - d) * 0.5; a.x -= dx / d * push; a.y -= dy / d * push; b.x += dx / d * push; b.y += dy / d * push; }
    }
  }
  enemies = enemies.filter(e => !e.dead || e.sayT > 0);
  for (const e of enemies) if (e.dead) e.sayT -= dt; // let death quips linger

  // ---- enemy shots
  for (let i = eShots.length - 1; i >= 0; i--) {
    const s = eShots[i]; s.life -= edt; s.spin += edt * 10;
    if (s.boom) { s.boomT -= edt; if (s.boomT <= 0) { const [cx, cy] = bossCenter(s.boom); const a = Math.atan2(cy - s.y, cx - s.x); s.vx = Math.cos(a) * 11; s.vy = Math.sin(a) * 11; if (dist2(s.x, s.y, cx, cy) < 1) s.life = 0; } }
    s.x += s.vx * edt; s.y += s.vy * edt;
    if (dist2(s.x, s.y, P.x, P.y - 0.8) < (s.r + 0.75) ** 2) { if (hurtPlayer(s.dmg, s.x, s.y) && !s.boom) s.life = 0; }
    if (s.life <= 0 || Math.abs(s.x) > HX + 3 || Math.abs(s.y) > HY + 3) eShots.splice(i, 1);
  }
  // ---- lobs
  for (let i = lobs.length - 1; i >= 0; i--) {
    const l = lobs[i]; l.t += edt; l.spin += edt * 6;
    if (l.t >= l.T) {
      lobs.splice(i, 1);
      if (l.puddle) { puddles.push({ x: l.tx, y: l.ty, r: l.radius, life: l.puddle, max: l.puddle, tick: 0, dmg: l.dmg }); Snd.glass(); burst(l.tx, l.ty, '#5dff3a', 12, 4, 0.5); }
      else { burst(l.tx, l.ty, '#ffb040', 18, 6, 0.5, 0.16); burst(l.tx, l.ty, '#fff', 6, 3, 0.3); Snd.hit(); G.shake = Math.max(G.shake, 0.4); if (dist2(l.tx, l.ty, P.x, P.y) < (l.radius + 0.5) ** 2) hurtPlayer(l.dmg, l.tx, l.ty); }
    }
  }
  for (let i = puddles.length - 1; i >= 0; i--) {
    const p = puddles[i]; p.life -= edt; p.tick -= edt;
    if (p.tick <= 0 && dist2(p.x, p.y, P.x, P.y) < (p.r + 0.4) ** 2) { p.tick = 0.5; hurtPlayer(p.dmg, p.x, p.y); }
    if (p.life <= 0) puddles.splice(i, 1);
  }
  // ---- rings
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i]; r.r += r.speed * edt;
    const d = Math.sqrt(dist2(r.x, r.y, P.x, P.y));
    if (!r.hit && Math.abs(d - r.r) < 0.45) { if (hurtPlayer(r.dmg, r.x, r.y)) r.hit = true; }
    if (r.r > r.max) rings.splice(i, 1);
  }
  // ---- lasers
  for (let i = lasers.length - 1; i >= 0; i--) {
    const L = lasers[i]; L.t += edt; L.hitT -= edt;
    if (L.src && !L.src.dead) { if (L.src.boss) { const [cx, cy] = bossCenter(L.src); L.x = cx; L.y = cy + (L.srcDy || 0); } else { L.x = L.src.x; L.y = L.src.y + (L.srcDy || 0); } }
    else if (L.src && L.src.dead && L.t < L.tele) { lasers.splice(i, 1); continue; }
    if (L.t > L.tele) {
      L.ang += L.sweep * edt;
      const ex = P.x - L.x, ey = P.y - 0.8 - L.y, ca = Math.cos(L.ang), sa = Math.sin(L.ang);
      const along = ex * ca + ey * sa, perp = Math.abs(-ex * sa + ey * ca);
      if (along > 0 && perp < L.w + 0.45 && L.hitT <= 0) {
        if (hurtPlayer(L.dmg, P.x - ca, P.y - sa)) { L.hitT = 0.5; if (L.hook && !L.hook.dead) { P.pull = { x: L.hook.x + Math.cos(L.ang) * 2.5, y: L.hook.y + 0.3 + Math.sin(L.ang) * 2.5, t: 0.5 }; } }
      }
      if (!L.fired) { L.fired = true; L.hook ? Snd.throw() : Snd.zap(); }
    }
    if (L.t > L.tele + L.dur) lasers.splice(i, 1);
  }
  // ---- zap marks
  for (let i = marks.length - 1; i >= 0; i--) {
    const m = marks[i]; m.t += edt;
    if (m.t >= m.tele) { marks.splice(i, 1); if (m.dmg) { bolts.push({ pts: zig(m.x, m.y - 8, m.x, m.y, 8), life: 0.25, color: m.color }); burst(m.x, m.y, m.color, 10, 4, 0.4); Snd.zap(); if (dist2(m.x, m.y, P.x, P.y) < (m.r + 0.4) ** 2) hurtPlayer(m.dmg, m.x, m.y); } }
  }

  // ---- pickups
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i]; p.t += dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-dt * 5); p.vy *= Math.exp(-dt * 5);
    const d2 = dist2(p.x, p.y, P.x, P.y - 0.5);
    const vac = G.mode === 'clear' && p.type === 'gear';
    if (d2 < P.magnet ** 2 || vac || p.mag) { p.mag = true; const a = Math.atan2(P.y - 0.5 - p.y, P.x - p.x), s = 12 + p.t * 4; p.x += Math.cos(a) * s * dt; p.y += Math.sin(a) * s * dt; }
    if (d2 < 0.8) {
      pickups.splice(i, 1);
      if (p.type === 'gear') { G.gears++; G.score += 10; if (Math.random() < 0.5) Snd.tone(1300 + Math.random() * 300, 0.05, 'square', 0.025, 1800); }
      else { P.hp = Math.min(P.maxHp, P.hp + 20); popText(P.x, P.y - 2.4, '+20 FISH!', '#6cff8a', 0.5); Snd.gulp(); }
    } else if (p.t > 25 && !vac) pickups.splice(i, 1);
  }

  // between waves
  if (G.mode === 'clear' && G.between > 0) {
    G.between -= dt;
    if (G.between <= 0 && !enemies.some(e => !e.dead && !e.dying)) { G.between = 0; showPick(); }
    else if (G.between <= 0) G.between = 0.2;
  }

  updateFx(dt);
  // camera
  const lead = 0.12;
  let tx = P.x + P.vx * lead, ty = P.y - 1 + P.vy * lead;
  if (G.boss && !G.boss.dead) { tx = lerp(tx, G.boss.x, 0.3); ty = lerp(ty, G.boss.y - 1.5, 0.3); }
  G.camX += (tx - G.camX) * Math.min(1, dt * 5);
  G.camY += (ty - G.camY) * Math.min(1, dt * 5);
  G.shake = Math.max(0, G.shake - dt * 3);
}

function overvolt(src) {
  const hit = new Set([src]); let from = src;
  const n = 1 + P.overvolt * 2;
  for (let i = 0; i < n; i++) {
    const t = nearestEnemy(from.x, from.y, 4.5, hit); if (!t) break;
    hit.add(t);
    bolts.push({ pts: zig(from.x, from.y - from.r, t.x, t.y - t.r, 6), life: 0.22, color: '#9ff' });
    damageEnemy(t, P.dmg * 0.7, 'volt'); from = t;
  }
  Snd.zap();
}
function zig(x0, y0, x1, y1, n) { const pts = [[x0, y0]]; for (let i = 1; i < n; i++) { const f = i / n; pts.push([lerp(x0, x1, f) + rand(-0.3, 0.3), lerp(y0, y1, f) + rand(-0.3, 0.3)]); } pts.push([x1, y1]); return pts; }

function updateFx(dt) {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-dt * 4); p.vy *= Math.exp(-dt * 4); if (p.life <= 0) parts.splice(i, 1); }
  for (let i = texts.length - 1; i >= 0; i--) { const t = texts[i]; t.life -= dt; t.y += t.vy * dt; t.vy *= Math.exp(-dt * 3); if (t.life <= 0) texts.splice(i, 1); }
  for (let i = bolts.length - 1; i >= 0; i--) { bolts[i].life -= dt; if (bolts[i].life <= 0) bolts.splice(i, 1); }
}

let titleT = 0;
function updateTitle(dt) { titleT += dt; }

// ---------------------------------------------------------------- draw
function drawSpr(c, x, y, face = 1, scale = 1, alpha = 1, flash = 0) {
  if (!c) return;
  const w = c.ww * scale, h = c.hh * scale;
  ctx.save(); ctx.translate(x, y); if (face < 0) ctx.scale(-1, 1);
  ctx.globalAlpha = alpha;
  ctx.drawImage(c, -w / 2, -h, w, h);
  if (flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, flash * 6) * 0.6 * alpha; ctx.drawImage(c, -w / 2, -h, w, h); }
  ctx.restore();
}
function shadow(x, y, rx, a = 0.35) { ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.32, 0, 0, TAU); ctx.fill(); }

function drawShield(x, y, R, spin, tier, glow = 0) {
  ctx.save(); ctx.translate(x, y);
  if (glow) { const g = ctx.createRadialGradient(0, 0, R * 0.5, 0, 0, R * 2); g.addColorStop(0, 'rgba(122,208,255,0.5)'); g.addColorStop(1, 'rgba(122,208,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 2, 0, TAU); ctx.fill(); }
  // hooked blades
  ctx.save(); ctx.rotate(spin);
  for (let i = 0; i < 5; i++) {
    ctx.rotate(TAU / 5);
    ctx.beginPath(); ctx.moveTo(-R * 0.25, -R * 0.9); ctx.quadraticCurveTo(R * 0.5, -R * 1.25, R * 0.75, -R * 1.5); ctx.quadraticCurveTo(R * 0.55, -R * 1.05, R * 0.35, -R * 0.85); ctx.closePath();
    ctx.fillStyle = '#d8dce2'; ctx.fill(); ctx.strokeStyle = '#2a2a30'; ctx.lineWidth = R * 0.07; ctx.stroke();
  }
  // fluted bezel
  ctx.strokeStyle = '#e0b44a'; ctx.lineWidth = R * 0.24; ctx.beginPath(); ctx.arc(0, 0, R * 0.92, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#8a6414'; ctx.lineWidth = R * 0.05;
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82); ctx.lineTo(Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02); ctx.stroke(); }
  ctx.restore();
  // dial (stays upright) + hands that keep real time
  const d = DIALS[tier]; ctx.drawImage(d, -R * 0.8, -R * 0.8, R * 1.6, R * 1.6);
  const now = new Date(), sec = now.getSeconds(), min = now.getMinutes() + sec / 60, hr = (now.getHours() % 12) + min / 60;
  const hand = (a, len, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * len, -Math.cos(a) * len); ctx.stroke(); };
  ctx.lineCap = 'round';
  hand(hr / 12 * TAU, R * 0.4, R * 0.09, '#f0d070'); hand(min / 60 * TAU, R * 0.6, R * 0.07, '#f0d070'); hand(sec / 60 * TAU, R * 0.68, R * 0.03, '#ff3a20');
  ctx.restore();
}

function drawPlayer() {
  const m = ART.mount, rf = ART.riderFrames;
  const spd = Math.hypot(P.vx, P.vy);
  const blink = P.inv > 0 && !sliding() ? (Math.floor(G.time * 20) % 2 ? 0.45 : 1) : 1;
  shadow(P.x, P.y, 1.15);
  ctx.save(); ctx.translate(P.x, P.y);
  if (sliding()) { ctx.rotate(P.face * 0.12); ctx.translate(0, 0.18); ctx.scale(1.08, 0.86); }
  let mi = 0; const NW = m.length - 2;
  if (P.hurtT > 0.25) mi = NW + 1; else if (sliding()) mi = NW; else if (spd > 0.4) mi = Math.floor(P.bob * 1.2) % NW;
  const bounce = !sliding() && spd > 0.4 ? Math.abs(Math.sin(P.bob * 1.9)) * 0.06 : 0;
  drawSpr(m[mi], 0, -bounce, P.face, 1, blink);
  let ri = Math.floor(G.time * 2.2) % 2;
  if (P.hurtT > 0.25) ri = 3; else if (P.throwAnim > 0) ri = 2;
  drawSpr(rf[ri], P.face * 0.14, -1.0 - bounce, P.face, 1, blink);
  // the ROLEZ rides in the rear hand when it's home
  if (!shields.some(s => !s.charged)) drawShield(-P.face * 0.28, -1.45 - bounce, 0.2, G.time * 2, P.tier);
  ctx.restore();
  // orbiting second hands
  for (let h = 0; h < P.hands; h++) {
    const a = G.time * 3.2 + h * TAU / P.hands, cx = P.x, cy = P.y - 0.8;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
    ctx.fillStyle = 'rgba(255,210,90,0.18)'; ctx.beginPath(); ctx.moveTo(0.6, -0.45); ctx.lineTo(3.3, -0.12); ctx.lineTo(3.3, 0.12); ctx.lineTo(0.6, 0.45); ctx.fill();
    ctx.fillStyle = '#e0b44a'; ctx.strokeStyle = '#3a2a08'; ctx.lineWidth = 0.04;
    ctx.beginPath(); ctx.moveTo(0.5, -0.1); ctx.lineTo(3.2, -0.03); ctx.lineTo(3.45, 0); ctx.lineTo(3.2, 0.03); ctx.lineTo(0.5, 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff3a20'; ctx.beginPath(); ctx.arc(2.6, 0, 0.12, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function enemyFrames(e) { return e.kind === 'bot' ? PROPS.bot.frames : ART.mobs[e.kind]; }

function drawEnemy(e) {
  const fr = enemyFrames(e); if (!fr) return;
  const n = Math.min(4, fr.length), f = fr[Math.floor(e.t * (e.k.ai === 'fly' ? 12 : 7)) % n];
  const sc = e.kind === 'bot' ? 1.5 : 1;
  let alpha = 1, scale = sc;
  if (e.spawnT > 0) { const s = 1 - e.spawnT / (e.boss ? 1.2 : 0.35); scale = sc * Math.max(0.05, s); alpha = Math.max(0, s); }
  if (e.fade > 0) alpha = 0.2 + Math.abs(Math.sin(e.t * 30)) * 0.3;
  if (e.dying) { alpha = Math.max(0, e.deathT / 1.4); e.deathT -= 1 / 60; }
  if (e.dead) return;
  const fly = e.k.ai === 'fly' || e.k.ai === 'drone' || e.kind === 'eyeball';
  const lift = fly ? 0.8 + Math.sin(e.t * 4) * 0.15 : 0;
  shadow(e.x, e.y, e.k.w * 0.38, fly ? 0.2 : 0.32);
  const hop = e.hop || 0;
  if (e.state === 'phone') { ctx.fillStyle = '#9cf'; ctx.fillRect(e.x + e.face * 0.3 - 0.08, e.y - e.k.w * 0.7 - 0.1, 0.16, 0.24); }
  drawSpr(f, e.x, e.y - lift - hop, e.face, scale, alpha, e.flash);
  if (e.dash && e.dash.tele > 0) { ctx.strokeStyle = 'rgba(255,60,40,0.6)'; ctx.lineWidth = 0.1; ctx.setLineDash([0.3, 0.2]); ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.dash.tx, e.dash.ty); ctx.stroke(); ctx.setLineDash([]); }
  // small health bar for tough regular enemies
  if (!e.boss && e.hp < e.max && e.max > 30) { const w = e.k.w * 0.6; ctx.fillStyle = '#000a'; ctx.fillRect(e.x - w / 2, e.y + 0.15, w, 0.1); ctx.fillStyle = '#ff5a3a'; ctx.fillRect(e.x - w / 2, e.y + 0.15, w * Math.max(0, e.hp / e.max), 0.1); }
}

function bubble(x, y, text, big) {
  const fs = big ? 0.42 : 0.32;
  ctx.font = `bold ${fs}px "Trebuchet MS", sans-serif`;
  const w = ctx.measureText(text).width + 0.4, h = fs + 0.28;
  x = clamp(x, G.camX - W / S / 2 + w / 2 + 0.2, G.camX + W / S / 2 - w / 2 - 0.2);
  ctx.fillStyle = big ? '#fff2c8' : '#fff'; ctx.strokeStyle = '#140d12'; ctx.lineWidth = 0.05;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h, w, h, 0.15); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 0.12, y - 0.02); ctx.lineTo(x, y + 0.2); ctx.lineTo(x + 0.12, y - 0.02); ctx.fill();
  ctx.fillStyle = big ? '#7a1a08' : '#140d12'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - h / 2 + 0.01);
}

function drawLook(look, x, y, ang, spin, r) {
  ctx.save(); ctx.translate(x, y);
  const P2 = PROPS;
  if (look === 'fish') {
    ctx.rotate(ang); ctx.fillStyle = '#ff9a3a'; ctx.strokeStyle = '#140d12'; ctx.lineWidth = 0.04;
    ctx.beginPath(); ctx.ellipse(0, 0, 0.3, 0.15, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.25, 0); ctx.lineTo(-0.45, -0.15); ctx.lineTo(-0.45, 0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(-0.05, -0.15, 0.08, 0.3);
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0.17, -0.04, 0.04, 0, TAU); ctx.fill();
  } else if (look === 'eshield') {
    ctx.rotate(spin * 2);
    const g = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 0.9); g.addColorStop(0, '#f0d0ff'); g.addColorStop(0.5, '#a040ff'); g.addColorStop(1, 'rgba(120,40,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 0.9, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a3036'; ctx.lineWidth = 0.14; ctx.beginPath(); ctx.arc(0, 0, 0.55, 0, TAU); ctx.stroke();
    for (let i = 0; i < 6; i++) { ctx.rotate(TAU / 6); ctx.fillStyle = '#8a8490'; ctx.fillRect(0.5, -0.06, 0.25, 0.12); }
  } else if (P2[look] || look === 'cake') {
    const pr = P2[look === 'cake' ? 'fruitcake' : look];
    ctx.rotate(look === 'cake' || look === 'flask' ? spin * 0.4 : spin);
    const tex = pr.tex; ctx.drawImage(tex, -pr.w / 2 * 1.3, -pr.h / 2 * 1.3, pr.w * 1.3, pr.h * 1.3);
  } else if (look === 'gift') {
    ctx.rotate(spin * 0.5); ctx.fillStyle = '#d02030'; ctx.strokeStyle = '#140d12'; ctx.lineWidth = 0.04; ctx.fillRect(-0.28, -0.28, 0.56, 0.56); ctx.strokeRect(-0.28, -0.28, 0.56, 0.56);
    ctx.fillStyle = '#ffd76a'; ctx.fillRect(-0.06, -0.28, 0.12, 0.56); ctx.fillRect(-0.28, -0.06, 0.56, 0.12);
  } else if (look === 'hairball') {
    ctx.fillStyle = '#8a6a4a'; ctx.beginPath(); ctx.arc(0, 0, 0.35, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5a3a2a'; ctx.lineWidth = 0.05; for (let i = 0; i < 8; i++) { const a = spin + i; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 0.2, Math.sin(a) * 0.2); ctx.lineTo(Math.cos(a + 0.5) * 0.42, Math.sin(a + 0.5) * 0.42); ctx.stroke(); }
  } else if (look === 'rock') {
    ctx.rotate(spin); ctx.fillStyle = '#4a443f'; ctx.strokeStyle = '#121010'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.35, -0.1); ctx.lineTo(-0.1, -0.38); ctx.lineTo(0.3, -0.25); ctx.lineTo(0.38, 0.15); ctx.lineTo(0, 0.35); ctx.lineTo(-0.3, 0.22); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2); g.addColorStop(0, '#fff'); g.addColorStop(0.35, look || '#ff5a3a'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 2, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawLaser(L) {
  const ca = Math.cos(L.ang), sa = Math.sin(L.ang);
  if (L.t < L.tele) {
    const blink = Math.floor(L.t * 14) % 2;
    ctx.strokeStyle = blink ? 'rgba(255,40,30,0.85)' : 'rgba(255,40,30,0.35)'; ctx.lineWidth = 0.06;
    ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(L.x + ca * L.len, L.y + sa * L.len); ctx.stroke();
    if (L.hook) { ctx.strokeStyle = 'rgba(200,200,210,0.6)'; ctx.setLineDash([0.2, 0.2]); ctx.stroke(); ctx.setLineDash([]); }
    return;
  }
  if (L.hook) { // a chain with a hook on the end
    const len = Math.min(L.len, 12) * Math.min(1, (L.t - L.tele) / 0.12);
    ctx.strokeStyle = '#8a9098'; ctx.lineWidth = 0.1; ctx.setLineDash([0.15, 0.08]); ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(L.x + ca * len, L.y + sa * len); ctx.stroke(); ctx.setLineDash([]);
    if (PROPS.hook) { ctx.save(); ctx.translate(L.x + ca * len, L.y + sa * len); ctx.rotate(L.ang); ctx.drawImage(PROPS.hook.tex, -0.4, -0.35, 0.8, 0.7); ctx.restore(); }
    return;
  }
  // laser dots racing along the line
  const off = ((L.t * 14) % 0.4);
  for (let d = off; d < L.len; d += 0.4) {
    const x = L.x + ca * d, y = L.y + sa * d, c = L.colors[Math.floor(d / 0.4) % L.colors.length];
    ctx.fillStyle = c; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(x, y, L.w * 0.75, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, L.w * 0.35, 0, TAU); ctx.fill();
  }
}

function drawFloor() {
  const f = FLOOR; ctx.drawImage(f.c, -HX - f.M, -HY - f.M, ARENA.w + f.M * 2, ARENA.h + f.M * 2);
}

function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // background: a hot rusty glow
  const bg = ctx.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H / 2, Math.max(W, H));
  bg.addColorStop(0, '#3a1a0c'); bg.addColorStop(1, '#0c0605'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  if (!FLOOR) return;
  const title = G.mode === 'title';
  let cx = G.camX, cy = G.camY;
  if (title) { cx = Math.sin(titleT * 0.15) * 3; cy = 0; }
  const sh = G.shake > 0 ? G.shake * 0.25 : 0;
  ctx.translate(W / 2, H / 2); ctx.scale(S, S);
  ctx.translate(-cx + rand(-sh, sh), -cy + rand(-sh, sh));
  drawFloor();
  if (title) { drawTitleScene(); return; }

  // ground-level effects
  for (const p of puddles) { const a = Math.min(1, p.life) * 0.7; const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, `rgba(93,255,58,${a})`); g.addColorStop(1, 'rgba(40,140,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.6, 0, 0, TAU); ctx.fill(); }
  for (const m of marks) { const f = m.t / m.tele; ctx.strokeStyle = m.color; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(m.t * 20); ctx.lineWidth = 0.08; ctx.beginPath(); ctx.ellipse(m.x, m.y, m.r, m.r * 0.55, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 0.25; ctx.fillStyle = m.color; ctx.beginPath(); ctx.ellipse(m.x, m.y, m.r * f, m.r * 0.55 * f, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  for (const l of lobs) { const f = l.t / l.T; ctx.strokeStyle = 'rgba(255,80,40,0.7)'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.ellipse(l.tx, l.ty, l.radius, l.radius * 0.55, 0, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(255,80,40,0.18)'; ctx.beginPath(); ctx.ellipse(l.tx, l.ty, l.radius * f, l.radius * 0.55 * f, 0, 0, TAU); ctx.fill(); }
  for (const r of rings) { ctx.strokeStyle = r.color; ctx.globalAlpha = Math.max(0, 1 - r.r / r.max); ctx.lineWidth = 0.35; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.6, 0, 0, TAU); ctx.stroke(); ctx.lineWidth = 0.1; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.globalAlpha = 1; }
  for (const c of clouds) {
    const a = Math.min(1, c.life / 0.6) * 0.55;
    for (let i = 0; i < 6; i++) { const ang = i + G.time * 0.6, rr = c.r * (0.45 + 0.15 * Math.sin(G.time * 3 + i)); ctx.fillStyle = `rgba(${120 + i * 8},${200 - i * 6},60,${a * 0.6})`; ctx.beginPath(); ctx.arc(c.x + Math.cos(ang) * c.r * 0.45, c.y - 0.4 + Math.sin(ang) * c.r * 0.3, rr, 0, TAU); ctx.fill(); }
  }
  // gears and snacks
  for (const p of pickups) {
    const bob = Math.sin(p.t * 6) * 0.06;
    if (p.type === 'gear') { ctx.save(); ctx.translate(p.x, p.y - 0.15 + bob); ctx.rotate(p.t * 3); ctx.fillStyle = '#ffd76a'; ctx.strokeStyle = '#6a4a08'; ctx.lineWidth = 0.03; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, rr = i % 2 ? 0.13 : 0.18; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#6a4a08'; ctx.beginPath(); ctx.arc(0, 0, 0.05, 0, TAU); ctx.fill(); ctx.restore(); }
    else { ctx.save(); ctx.translate(p.x, p.y - 0.25 + bob); ctx.font = '0.6px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🐟', 0, 0); ctx.restore(); }
  }
  // y-sorted actors
  const actors = [];
  for (const e of enemies) if (!e.dead) actors.push({ y: e.y, f: () => drawEnemy(e) });
  if (P.hp > 0 || G.mode !== 'over') actors.push({ y: P.y, f: drawPlayer });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.f();
  // projectiles
  for (const l of lobs) { const f = l.t / l.T, x = lerp(l.x0, l.tx, f), y = lerp(l.y0, l.ty, f) - Math.sin(f * Math.PI) * l.h; shadow(lerp(l.x0, l.tx, f), lerp(l.y0, l.ty, f), 0.25, 0.25); drawLook(l.look, x, y, 0, l.spin, 0.3); }
  for (const s of eShots) drawLook(s.look || s.color, s.x, s.y, s.ang || 0, s.spin, s.r);
  for (const L of lasers) drawLaser(L);
  for (const s of shields) { if (P.overvolt) { ctx.strokeStyle = 'rgba(150,255,255,0.4)'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.arc(s.x, s.y, 0.5 * s.big, 0, TAU); ctx.stroke(); } drawShield(s.x, s.y, 0.36 * s.big, s.spin, P.tier, s.charged ? 1 : 0); }
  // faint chain from Rowblex to each flying blade
  ctx.strokeStyle = 'rgba(200,190,170,0.35)'; ctx.lineWidth = 0.04; ctx.setLineDash([0.12, 0.08]);
  for (const s of shields) { ctx.beginPath(); ctx.moveTo(P.x - P.face * 0.2, P.y - 1.4); ctx.lineTo(s.x, s.y); ctx.stroke(); }
  ctx.setLineDash([]);
  for (const b of birds) { ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.vx < 0 ? -1 : 1, 1); ctx.fillStyle = '#8a5a2a'; ctx.strokeStyle = '#140d12'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.ellipse(0, 0, 0.22, 0.14, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffb030'; ctx.beginPath(); ctx.moveTo(0.2, -0.03); ctx.lineTo(0.34, 0); ctx.lineTo(0.2, 0.04); ctx.fill(); ctx.fillStyle = '#a8784a'; ctx.beginPath(); ctx.ellipse(-0.04, -0.06 + Math.sin(b.t * 30) * 0.05, 0.12, 0.06, -0.4, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0.1, -0.04, 0.04, 0, TAU); ctx.fill(); ctx.restore(); }
  for (const b of bolts) { ctx.strokeStyle = b.color; ctx.lineWidth = 0.08; ctx.globalAlpha = Math.min(1, b.life * 6); ctx.beginPath(); b.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.03; ctx.stroke(); ctx.globalAlpha = 1; }
  for (const p of parts) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
  ctx.globalAlpha = 1;
  // floating text
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const t of texts) { ctx.globalAlpha = Math.min(1, t.life / t.max * 2); ctx.font = `900 ${t.size}px Impact, "Arial Black", sans-serif`; ctx.lineWidth = t.size * 0.18; ctx.strokeStyle = '#000'; ctx.strokeText(t.text, t.x, t.y); ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y); }
  ctx.globalAlpha = 1;
  for (const e of enemies) if (e.say && e.sayT > 0) bubble(e.x, e.y - e.k.w * (e.boss ? 0.95 : 0.85) - (e.hop || 0) - 0.1, e.say, e.boss);
  // time warp tint
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.warpT > 0) { const a = Math.min(1, G.warpT * 2, (P.warpDur - G.warpT + 0.3) * 3) * 0.22; ctx.fillStyle = `rgba(60,140,255,${a})`; ctx.fillRect(0, 0, W, H); }
  if (P.hp > 0 && P.hp / P.maxHp < 0.3) { const a = 0.15 + Math.sin(G.time * 6) * 0.08; const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(255,20,10,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
}

function drawTitleScene() {
  // Garf and Rowblex strutting in the middle with some goons circling
  const t = titleT;
  const x = Math.sin(t * 0.15) * 3, y = 2.3;
  ctx.save(); ctx.translate(x, y); ctx.scale(1.6, 1.6);
  shadow(0, 0, 1.15);
  const m = ART.mount, i = Math.floor(t * 8) % (m.length - 2);
  drawSpr(m[i], 0, -Math.abs(Math.sin(t * 8)) * 0.05, 1);
  drawSpr(ART.riderFrames[Math.floor(t * 2.2) % 2], 0.14, -1.0, 1);
  drawShield(-0.28, -1.45, 0.2, t * 2, 'green');
  ctx.restore();
  const goons = ['rat', 'slime', 'eyeball', 'crab', 'spider', 'snake'];
  goons.forEach((k, j) => {
    const a = t * 0.4 + j / goons.length * TAU, gx = x + Math.cos(a) * 7, gy = y + Math.sin(a) * 3.2;
    shadow(gx, gy, 0.5); drawSpr(ART.mobs[k][Math.floor(t * 7 + j) % 4], gx, gy - (k === 'eyeball' ? 0.8 : 0), Math.cos(a + Math.PI / 2) > 0 ? 1 : -1);
  });
}

// ---------------------------------------------------------------- HUD
let hudT = 0;
function hud(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = 0.08;
  if (!P) return;
  const f = P.hp / P.maxHp, tier = P.tier, pal = DIAL_PAL[tier];
  $('hpFill').style.width = (f * 100) + '%';
  $('hpFill').style.background = `linear-gradient(${pal[0]}, ${pal[1]})`;
  $('dial').style.background = `radial-gradient(circle at 35% 30%, ${pal[0]}, ${pal[1]} 55%, ${pal[2]})`;
  $('hpTxt').textContent = (tier === 'green' ? 'ROLEZ: ALL GREEN' : tier === 'amber' ? 'ROLEZ: AMBER WARNING' : 'ROLEZ: RED ALERT!') + '  ' + Math.ceil(P.hp) + '/' + P.maxHp;
  $('gears').textContent = '⚙ ' + G.gears;
  $('score').textContent = 'SCORE ' + G.score.toLocaleString();
  $('waveFill').style.width = (G.boss ? 100 : G.waveLen ? Math.min(100, G.waveT / G.waveLen * 100) : 0) + '%';
  if (G.boss) $('bossFill').style.width = Math.max(0, G.boss.hp / G.boss.max * 100) + '%';
  const w = G.warpT > 0 ? 'TIME WARP: ACTIVE' : P.warpCdT > 0 ? 'TIME WARP: ' + Math.ceil(P.warpCdT) + 's' : 'TIME WARP: READY (T)';
  $('warpBox').textContent = w; $('warpBox').style.color = P.warpCdT > 0 && G.warpT <= 0 ? '#889' : '#9fe0ff';
  $('bWarp').classList.toggle('off', P.warpCdT > 0);
  $('bSlide').classList.toggle('off', P.slideCdT > 0);
  $('bWarp').innerHTML = P.warpCdT > 0 && G.warpT <= 0 ? Math.ceil(P.warpCdT) + 's' : 'TIME<br>WARP';
}

// ---------------------------------------------------------------- flow
function resetRun() {
  P = newPlayer();
  enemies = []; shields = []; eShots = []; lobs = []; rings = []; lasers = []; marks = []; puddles = []; pickups = []; clouds = []; parts = []; texts = []; bolts = []; birds = []; timers = [];
  Object.assign(G, { wave: 0, score: 0, gears: 0, kills: 0, warpT: 0, shake: 0, camX: 0, camY: 1, boss: null, between: 0, rerollCost: 10, taken: {}, loop: 0 });
  $('bossBox').style.display = 'none';
}
function startGame() {
  Snd.start(); Snd.setScene('game');
  resetRun();
  ['title', 'over', 'pause', 'pick'].forEach(id => $(id).classList.remove('on'));
  document.body.classList.add('playing');
  G.mode = 'clear';
  after(0.4, startWave);
  setTimeout(() => popText(P.x, P.y - 2.6, pick(['LET\'S RUMBLE!', 'Garf is hungry.', 'Time to tick some boxes.']), '#ffd76a', 0.55, 1.6), 300);
}
function gameOver() {
  G.mode = 'over'; Snd.die(); Snd.setBoss(false);
  burst(P.x, P.y - 1, '#ffd76a', 30, 7, 1, 0.2); burst(P.x, P.y - 1, '#5dff3a', 20, 5, 1);
  const best = JSON.parse(localStorage.getItem('rolezRumbleBest') || '{"wave":0,"score":0}');
  const nb = G.score > best.score;
  if (nb) localStorage.setItem('rolezRumbleBest', JSON.stringify({ wave: G.wave, score: G.score }));
  setTimeout(() => {
    $('overTitle').textContent = pick(['TIME\'S UP', 'ROLEZ STOPPED TICKING', 'GARF NEEDS A NAP', 'WARRANTY VOID']);
    $('overSub').textContent = nb ? '🏆 NEW BEST! 🏆' : 'Best: wave ' + best.wave + ' · ' + best.score.toLocaleString();
    $('overStats').innerHTML = `Reached <b>wave ${G.wave}</b> · ${G.kills} goons bonked · score <b>${G.score.toLocaleString()}</b>`;
    $('taken').textContent = takenIcons();
    $('over').classList.add('on');
  }, 1200);
}
function pauseToggle() {
  if (G.mode === 'play' || G.mode === 'clear') { G.prevMode = G.mode; G.mode = 'pause'; $('pTaken').textContent = takenIcons(); $('pause').classList.add('on'); }
  else if (G.mode === 'pause') { G.mode = G.prevMode || 'play'; $('pause').classList.remove('on'); }
}

// ---------------------------------------------------------------- input wiring
addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  Snd.start();
  if (G.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) { startGame(); return; }
  if (G.mode === 'over' && e.code === 'Enter') { startGame(); return; }
  if (G.mode === 'pick') {
    if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') choose(+e.code.slice(5) - 1);
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') selIdx = (selIdx + choices.length - 1) % choices.length;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') selIdx = (selIdx + 1) % choices.length;
    if (e.code === 'Enter') choose(selIdx);
    document.querySelectorAll('.card').forEach((c, i) => c.classList.toggle('sel', i === selIdx));
    return;
  }
  if (e.code === 'KeyT' || e.code === 'KeyE') input.warp = true;
  if (e.code === 'KeyM') { const m = Snd.toggleMute(); $('muteBtn').textContent = m ? '🔇' : '🔊'; }
  if (e.code === 'KeyP' || e.code === 'Escape') pauseToggle();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); if (G.mode === 'play') pauseToggle(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play') pauseToggle(); });
$('startBtn').addEventListener('click', startGame);
$('againBtn').addEventListener('click', startGame);
$('resumeBtn').addEventListener('click', pauseToggle);
$('pauseBtn').addEventListener('click', pauseToggle);
$('muteBtn').addEventListener('click', () => { const m = Snd.toggleMute(); $('muteBtn').textContent = m ? '🔇' : '🔊'; });

// touch: a floating thumb stick anywhere on the left 60% of the screen, buttons on the right
const touch = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) { document.body.classList.add('touch'); $('ctlHelp').textContent = 'Left thumb: move · BELLY SLIDE: dodge & plow through · TIME WARP: slow everything down'; }
function btn(id, fn) {
  const el = $(id);
  el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); Snd.start(); el.classList.add('down'); fn(); }, { passive: false });
  el.addEventListener('touchend', (e) => { e.preventDefault(); el.classList.remove('down'); }, { passive: false });
}
btn('bSlide', () => { input.slide = true; });
btn('bWarp', () => { input.warp = true; });
cvs.addEventListener('touchstart', (e) => {
  e.preventDefault(); Snd.start();
  for (const t of e.changedTouches) {
    if (touch.id === null && t.clientX < W * 0.6) {
      touch.id = t.identifier; touch.active = true; touch.ox = t.clientX; touch.oy = t.clientY; touch.dx = touch.dy = 0;
      const s = $('stick'); s.style.display = 'block'; s.style.left = t.clientX + 'px'; s.style.top = t.clientY + 'px'; $('knob').style.transform = '';
    }
  }
}, { passive: false });
cvs.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) if (t.identifier === touch.id) {
    let dx = t.clientX - touch.ox, dy = t.clientY - touch.oy; const m = Math.hypot(dx, dy), R = 50;
    if (m > R) { dx *= R / m; dy *= R / m; }
    touch.dx = dx / R; touch.dy = dy / R;
    if (Math.hypot(touch.dx, touch.dy) < 0.15) touch.dx = touch.dy = 0;
    $('knob').style.transform = `translate(${dx}px, ${dy}px)`;
  }
}, { passive: false });
const endTouch = (e) => { for (const t of e.changedTouches) if (t.identifier === touch.id) { touch.id = null; touch.active = false; touch.dx = touch.dy = 0; $('stick').style.display = 'none'; } };
cvs.addEventListener('touchend', endTouch); cvs.addEventListener('touchcancel', endTouch);

// ---------------------------------------------------------------- boot & loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try { update(dt); render(); hud(dt); } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
function boot() {
  const art = buildSprites(KINDS);
  ART = art; PROPS = buildProps();
  DIALS = { green: watchDial(DIAL_PAL.green), amber: watchDial(DIAL_PAL.amber), red: watchDial(DIAL_PAL.red) };
  FLOOR = paintFloor();
  P = newPlayer();
  const best = JSON.parse(localStorage.getItem('rolezRumbleBest') || 'null');
  if (best) $('best').textContent = `Your best: wave ${best.wave} · ${best.score.toLocaleString()} points`;
  G.mode = 'title';
  $('loading').style.display = 'none';
  window.__ready = true;
  requestAnimationFrame(frame);
}
setTimeout(boot, 30);

// debug hooks for automated play tests
window.__dbg = {
  snapshot: () => ({ mode: G.mode, wave: G.wave, hp: P && P.hp, enemies: enemies.length, score: G.score, boss: G.boss && G.boss.kind, taken: G.taken }),
  godMode: () => { P.maxHp = P.hp = 99999; },
  skipTo: (w) => { G.wave = w - 1; enemies.forEach(e => e.dead = true); enemies = []; G.mode = 'clear'; G.boss = null; startWave(); },
  power: () => { P.blades = 4; P.dmg = 60; P.hands = 2; P.overvolt = 2; P.burrito = 2; P.cuckoo = 1; },
  enemies: () => enemies.filter(e => !e.dead).map(e => ({ x: e.x, y: e.y })),
  G, get P() { return P; },
};
