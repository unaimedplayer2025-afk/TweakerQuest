// TOKENBALL (a Rowblex game; started life as ROWBLEX PINBALL PANDEMONIUM)
// Rowblex is the ball. Garf is a bumper. The TweakerQuest bosses sit on the table and fight back.
// Art is painted in code by sprites.js (copied from TweakerQuest). Plain 2D canvas, no libraries.
//
// Feel notes: the ball runs in adaptive substeps (never moves more than ~0.1 units per step, so it can't
// tunnel), flippers are tapered capsules that hand their real surface speed to the ball, a held-up flipper
// soaks up energy so you can catch and cradle, and ramps are real rails: hit them too soft and the ball
// rolls back down.
import { buildSprites, buildProps, buildBall } from './sprites.js?v=20';
import Snd from './audio.js?v=26';

const TAU = Math.PI * 2;
const W = 20, H = 35, FW = 18.4;     // table size in world units; FW = right edge of the playfield (plunger lane beyond)
const BR = 0.55;                      // ball radius
const G0 = 25;                        // table gravity (the slope of the playfield)
const LANE_X = 19.2, LANE_Y = 33.5;
const CX = 10;                        // the artwork is symmetric around x = 10
const DRAIN_Y = 31.2;                 // past the robot's thumbs the ball is gone
const $ = id => document.getElementById(id);
const cvs = $('game'), ctx = cvs.getContext('2d');
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------------- settings + high scores (saved in the browser) ----------------
const SET_KEY = 'rowblexPinballSettings', HS_KEY = 'rowblexPinballScores';
const SET = Object.assign({ music: 80, sfx: 90, shake: true, keyL: 'KeyZ', keyR: 'Slash', tips: true }, JSON.parse(localStorage.getItem(SET_KEY) || '{}'));
function saveSettings() { localStorage.setItem(SET_KEY, JSON.stringify(SET)); applySettings(); }
function applySettings() { Snd.musicVol = SET.music / 100; Snd.sfxVol = SET.sfx / 100; }
function loadScores() {
  const s = JSON.parse(localStorage.getItem(HS_KEY) || 'null');
  if (s && s.length) return s;
  return [['GRF', 5000000], ['DOC', 3000000], ['STV', 2000000], ['SNT', 1500000], ['MAJ', 1000000], ['SLB', 750000], ['RAT', 500000], ['BOB', 250000], ['GOO', 100000], ['ZZZ', 50000]].map(([n, s]) => ({ n, s }));
}
function saveScores(list) { localStorage.setItem(HS_KEY, JSON.stringify(list.slice(0, 10))); }

const KINDS = {
  rat: { w: 1.25 }, snake: { w: 1.4 }, slime: { w: 1.3 }, crab: { w: 1.3 }, spider: { w: 1.4 }, lizard: { w: 1.6 }, drone: { w: 1.3 },
  prof: { w: 3.4 }, cat: { w: 4.1 }, santa: { w: 4.0 }, mech: { w: 4.3 }, golem: { w: 4.8 },
};
const GOONS = ['rat', 'snake', 'slime', 'crab', 'spider', 'lizard'];
const BOSSES = {
  prof: { name: 'DOC RODSWELL', hp: 16, r: 1.5, col: '#ffd24a', say: ['MY FLIPPERS NOW!', 'Science is just chaos with a clipboard', 'Hold still, gumball!', 'I put polarity in a BLENDER'] },
  cat: { name: 'STEVIE TRIPOD', hp: 22, r: 1.65, col: '#ff9a5a', say: ['three legs, zero mercy', 'this table is my litter box', 'I knock things off tables. PROFESSIONALLY.', 'meow, punk'] },
  santa: { name: 'SANTA CLAWS 9000', hp: 28, r: 1.65, col: '#ff4a4a', say: ['HO HO HOSTILE', 'MERRY CHRISTMAS, ROUND BOY!', "You're on the SCRAP list", 'Fruitcake incoming!', 'My reindeer have lasers. Kidding. They have FACES.'] },
  mech: { name: 'MAJOR GLARE', hp: 34, r: 1.75, col: '#ff3a28', say: ['GLARE PROTOCOL ENGAGED', 'Is that a ROLEZ? FAKE.', 'I will laser your little legs', 'TARGET: ROUND IDIOT'] },
  golem: { name: 'DOOMSLAB', hp: 42, r: 1.85, col: '#c48aff', say: ['I AM THE TABLE NOW', 'GRAVITY WORKS FOR ME', 'FLIP. THE. TABLE.', 'TINY. ROUND. DOOMED.'] },
};
const BOSS_ORDER = ['prof', 'cat', 'santa', 'mech', 'golem'];
const GARF_SAY = ['pfffrrrt', 'excuse me', 'that one was ripe', 'TOOT TOOT', 'my bad', 'the slime made me do it', '*proud walrus noises*'];

// ---------------- table geometry ----------------
// surf: 'metal' | 'rubber' | 'post' picks the hit sound
const walls = [];
function wall(ax, ay, bx, by, o = {}) { const w = { ax, ay, bx, by, e: 0.42, kick: 0, t: 0.14, draw: true, surf: 'metal', ...o }; walls.push(w); return w; }
const ORBIT_L = 1.75, ORBIT_R = 16.65;
const MOUTHS = [{ x0: 3.3, x1: 5.3, y: 17.0 }, { x0: 11.1, x1: 13.1, y: 17.0 }, { x0: 7.0, x1: 9.0, y: 17.0 }];
(function buildTable() {
  const N = 36;
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI, a1 = (i + 1) / N * Math.PI;
    wall(10 + 10 * Math.cos(a0), 10 - 10 * Math.sin(a0), 10 + 10 * Math.cos(a1), 10 - 10 * Math.sin(a1), { e: 0.25 });
  }
  wall(0, 10, 0, 20.3);
  wall(20, 10, 20, 35);
  wall(FW, 12.5, FW, 35, { e: 0.2 });
  wall(FW, 34.2, 20, 34.2, { e: 0.1, draw: false }); // plunger tip
  wall(FW, 6.2, FW, 12.5, { oneway: true, t: 0.08, gate: true }); // lane gate: lets the ball out, never back in
  wall(0, 20.3, 5.6, 26.1);
  wall(FW, 21.9, 14.4, 26.1);
  // slingshots: the long inner face is a kicker
  // slingshots sit on the painted dragon panels; the inlane runs underneath them
  for (const sg of [-1, 1]) {
    const X = v => CX + sg * (CX - v);
    wall(X(5.0), 20.7, X(4.65), 22.8, { surf: 'rubber' });
    wall(X(4.65), 22.8, X(6.4), 24.5, { surf: 'rubber' });
    wall(X(5.0), 20.7, X(6.4), 24.5, { kick: 12, e: 0.65, sling: sg, surf: 'rubber' });
  }
  // orbit lane walls along both sides
  // (they stop short of the side flippers so a ball can never wedge between the two)
  wall(ORBIT_L, 11.0, ORBIT_L, 17.2, { surf: 'post', t: 0.16 });
  wall(ORBIT_R, 12.5, ORBIT_R, 17.2, { surf: 'post', t: 0.16 });
  // ramp mouths: two posts and a back stop each
  for (const m of MOUTHS) {
    wall(m.x0, 15.4, m.x0, 17.5, { surf: 'post', t: 0.16 });
    wall(m.x1, 15.4, m.x1, 17.5, { surf: 'post', t: 0.16 });
    wall(m.x0, 15.4, m.x1, 15.4, { surf: 'post', draw: false, t: 0.16 });
  }
})();
// ramps: control points, smoothed into a rail. They climb to an apex and drop the ball onto the opposite flipper.
function buildRamp(ctrl, o) {
  const pts = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let k = 0; k < 14; k++) {
      const t = k / 14, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  pts.push(ctrl[ctrl.length - 1]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  // the shot counts as made once the ball reaches the top run (long ramps level out along the top of the machine)
  let minY = Infinity; for (const p of pts) minY = Math.min(minY, p[1]);
  let apex = pts.findIndex(p => p[1] < minY + 0.6);
  return { pts, cum, len: cum[cum.length - 1], apexS: cum[apex], ...o };
}
const RAMPS = [
  buildRamp([[4.3, 17.0], [4.3, 12.5], [4.0, 9.6], [17.75, 5.53], [15.51, 2.95], [12.77, 1.49], [10.0, 1.05], [7.23, 1.49], [4.49, 2.95], [17.75, 5.9], [17.6, 9.5], [17.5, 14], [17.45, 17.5], [15.9, 22.4], [12.6, 25.7]],
    { name: 'SLIME RAMP', col: '#7dff6a', dark: '#1b5a12', mouth: MOUTHS[0], side: -1, twists: [[0.62, 0.74, 2]] }),
  buildRamp([[12.1, 17.0], [12.1, 13.0], [11.7, 10.2], [10.9, 8.6], [12.4, 6.6], [6.83, 2.87], [10.0, 2.2], [13.17, 2.87], [15.98, 4.99], [2.0, 7.9], [1.15, 10.2], [1.25, 11.8], [2.3, 12.75], [3.1, 12.0], [2.4, 11.0], [1.3, 11.9], [1.0, 13.8], [1.0, 17.5], [3.0, 22.2], [7.4, 25.7]],
    { name: 'ROLEZ RAMP', col: '#ffd24a', dark: '#7a4a08', mouth: MOUTHS[1], side: 1, twists: [[0.06, 0.2, 1.5]] }),
  // the SKY ramp climbs past the boss's cliff and drops Rowblex onto the floating arena up top
  buildRamp([[8.0, 17.0], [8.0, 13.5], [8.2, 11.0], [8.3, 8.5], [8.2, 5.2], [7.95, 3.2], [7.3, 2.2], [6.6, 2.5]],
    { name: 'SKY RAMP', col: '#6af0ff', dark: '#0a4a5a', mouth: MOUTHS[2], side: 0, sky: true, label: 'SKY', twists: [[0.12, 0.45, 2]] }),
];
// ---------------- the floating SKY ARENA: a mini upper playfield ----------------
// a U-shaped stone deck hovering over the top-left of the table. The open middle and the drain gap drop you back down.
const DECK_OUT = [[1.3, 8.0], [1.3, 5.6], [2.4, 4.0], [3.2, 3.6], [5.6, 2.6], [7.6, 2.6], [7.6, 8.0], [6.3, 9.05], [4.8, 9.75], [3.5, 8.9]];
const DECK_VOID = [[3.2, 3.6], [5.6, 2.6], [5.6, 5.6], [3.3, 6.6], [3.2, 6.4]];
const UP_WALLS = [
  [1.3, 5.6, 1.3, 8.0], [1.3, 5.6, 2.4, 4.0], [2.4, 4.0, 3.2, 3.6], [5.6, 2.6, 7.6, 2.6], [7.6, 2.6, 7.6, 8.0],
  [1.3, 8.0, 3.5, 8.9], [7.6, 8.0, 6.3, 9.05],
  [3.2, 3.6, 3.2, 5.2, 'inner'], [5.6, 2.6, 5.6, 5.6, 'inner'], [5.6, 5.6, 3.9, 6.35, 'inner'], // the slanted rail kicks flipper shots left
].map(([ax, ay, bx, by, k]) => ({ ax, ay, bx, by, t: 0.14, inner: !!k }));
const UPF = { side: 1, px: 6.3, py: 9.05, len: 1.6, ang: 0.35, angV: 0, rest: 0.35, up: -0.45, on: false };
const UPF_R0 = 0.24, UPF_R1 = 0.14;
const PADS = [[2.2, 6.6], [6.6, 5.4], [4.4, 7.9]];
const HOVER = { x: 4.4, y: 1.9 };
function inPoly(x, y, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// corkscrew sections: the two rails spiral round the centre line, so from above they cross over and back
function twistAt(r, s) {
  for (const [a, b, turns] of r.twists || []) {
    const s0 = a * r.len, s1 = b * r.len;
    if (s > s0 && s < s1) { const ph = (s - s0) / (s1 - s0) * turns * TAU; return { c: Math.cos(ph), sn: Math.sin(ph) }; }
  }
  return { c: 1, sn: 0 };
}
function rampAt(r, s) {
  s = clamp(s, 0, r.len);
  let lo = 0, hi = r.cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.cum[m] <= s) lo = m; else hi = m; }
  const a = r.pts[lo], b = r.pts[hi], seg = r.cum[hi] - r.cum[lo] || 1, k = (s - r.cum[lo]) / seg;
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, tx: (b[0] - a[0]) / seg, ty: (b[1] - a[1]) / seg };
}

const flippers = [
  { side: -1, px: 5.75, py: 26.25, len: 3.85, ang: 0.6, angV: 0, rest: 0.6, up: -0.68, on: false, glow: 0 },
  { side: 1, px: 2 * CX - 5.75, py: 26.25, len: 3.85, ang: 0.6, angV: 0, rest: 0.6, up: -0.68, on: false, glow: 0 },
  // side flippers: smaller thumbs up the left and right walls, on the same buttons
  { side: -1, px: 0.62, py: 19.3, len: 2.0, ang: 0.5, angV: 0, rest: 0.5, up: -0.6, on: false, glow: 0, r0: 0.32, r1: 0.17, sc: 0.6 },
  { side: 1, px: 17.82, py: 19.5, len: 2.0, ang: 0.5, angV: 0, rest: 0.5, up: -0.6, on: false, glow: 0, r0: 0.32, r1: 0.17, sc: 0.6 },
];
const FR0 = 0.5, FR1 = 0.25;        // flipper radius at the pivot and at the tip
const FLIP_UP = 23, FLIP_DOWN = 19;  // rad/s
function flipDir(f) { return f.side < 0 ? [Math.cos(f.ang), Math.sin(f.ang)] : [-Math.cos(f.ang), Math.sin(f.ang)]; }

// ---------------- state ----------------
let ART, PROPS, BALL_ART, DIALS, TABLE, RAMP_LAYER, DECK_LAYER, GARF_TOP;
const ART_IMG = new Image(); ART_IMG.src = 'art/table.jpg?v=1';
const G = {
  mode: 'title', time: 0, score: 0, ballsLeft: 3, balls: [], ts: 1, tsTarget: 1, freeze: 0, punch: 0,
  shake: 0, camRot: 0, camTarget: 0, gx: 0, gy: G0, saveT: 0, chain: 0, chainT: 0, mult: 1,
  boss: null, bossIdx: 0, loop: 0, intermission: 0, warpT: 0, flipT: 0, reverseT: 0, tiltT: 0, zeroGT: 0, fogT: 0,
  plunge: 0, plunging: false, msgs: [], goons: [], shots: [], temps: [], parts: [], pops: [], beams: [], bombs: [],
  pads: [false, false, false], padResetT: 0, slots: [{ lit: false }, { lit: false }, { lit: false }], slotT: 12, scare: null, scareN: 0,
  bumpers: [
    { x: 12.9, y: 9.3, r: 0.95, lit: false, flash: 0, spin: 0, spinV: 1 },
    { x: 15.0, y: 9.4, r: 0.95, lit: false, flash: 0, spin: 0, spinV: 1 },
    { x: 13.9, y: 11.5, r: 0.95, lit: false, flash: 0, spin: 0, spinV: 1 },
  ],
  garf: { x: CX, y: 21.9, vx: 0, face: 1, r: 1.3, hits: 0, flash: 0, bob: 0, say: null, sayT: 0, ang: 0, spin: 2.2, eat: 'idle', eatT: 0, tantrum: 0, snackT: 14, chew: 0 },
  snack: null,
  goonT: 3, jp: 0, superJP: false, ov: 0, combo: 0, comboT: 0, lastShot: '', tiltM: 0, tilted: false, skillPop: 0, skillLive: false,
  tipsShown: {}, tip: null, tipT: 0, stats: { ramps: 0, orbits: 0, bosses: 0 },
};

// ---------------- sound per surface ----------------
const sfx = {
  wall(imp, surf) {
    if (surf === 'rubber') { Snd.tone(220, 0.05, 'triangle', clamp(imp * 0.004, 0.02, 0.07), 120); return; }
    if (surf === 'post') { Snd.tone(700, 0.04, 'square', clamp(imp * 0.0025, 0.01, 0.045), 400); Snd.noise(0.03, clamp(imp * 0.003, 0.02, 0.07), 3000, 'bandpass'); return; }
    Snd.tone(140 + imp * 5, 0.05, 'square', clamp(imp * 0.0018, 0.008, 0.045), 80); Snd.noise(0.04, clamp(imp * 0.003, 0.01, 0.08), 1800, 'bandpass');
  },
  flip() { Snd.tone(95, 0.05, 'square', 0.045, 55); Snd.noise(0.035, 0.05, 1400, 'bandpass'); },
  flipHit(imp) { Snd.tone(260, 0.06, 'triangle', clamp(imp * 0.0025, 0.02, 0.08), 110); Snd.noise(0.03, 0.06, 900, 'lowpass'); },
  rampIn() { Snd.tone(280, 0.25, 'sawtooth', 0.035, 900); Snd.noise(0.12, 0.05, 2400, 'bandpass'); },
  rampTick(v) { Snd.tone(500 + v * 25, 0.02, 'square', 0.012); },
  rampOut() { Snd.noise(0.08, 0.12, 600, 'lowpass'); Snd.tone(140, 0.1, 'square', 0.06, 70); },
  rampFail() { Snd.tone(520, 0.45, 'triangle', 0.05, 110); },
  orbit() { Snd.noise(0.3, 0.07, 1400, 'bandpass'); Snd.tone(380, 0.3, 'sine', 0.06, 1300); },
  combo(n) { [0, 1, 2].forEach(i => setTimeout(() => Snd.tone(440 * Math.pow(1.122, n * 2 + i * 4), 0.1, 'square', 0.05), i * 60)); },
  jackpot() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => Snd.tone(f, 0.16, 'square', 0.06), i * 70)); Snd.fanfare(); },
};

// ---------------- helpers: score, text, fx ----------------
function addScore(n, x, y, col = '#ffe27a') {
  if (G.tilted || G.mode !== 'play') return 0;
  const v = Math.round(n * G.mult * (G.blastT > 0 ? 2 : 1) * (G.bullT > 0 ? 2 : 1));
  G.score += v;
  if (x !== undefined) G.pops.push({ x, y, txt: v.toLocaleString(), col, t: 0, big: n >= 5000 });
  return v;
}
function popText(x, y, txt, col = '#fff', big = false) { G.pops.push({ x, y, txt, col, t: 0, big }); }
function banner(txt, col = '#ffd24a', sub = '', dur = 2.2) { G.msgs.push({ txt, col, sub, t: 0, dur }); if (G.msgs.length > 2) G.msgs.shift(); }
function shake(a) { if (SET.shake) G.shake = Math.max(G.shake, a); G.punch = Math.max(G.punch, a * 0.5); }
function tip(id, txt) { if (!SET.tips || G.tipsShown[id] || G.mode !== 'play') return; G.tipsShown[id] = true; G.tip = txt; G.tipT = 5; }
function burst(x, y, n, col, spd = 8, size = 0.18, life = 0.6, type = 'spark') {
  for (let i = 0; i < n; i++) {
    if (G.parts.length > 500) G.parts.shift();
    const a = Math.random() * TAU, s = spd * (0.3 + Math.random() * 0.9);
    G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.6), max: life, col, size: size * (0.6 + Math.random()), type });
  }
}
function fartCloud(x, y, dirx, n = 14, big = false) {
  for (let i = 0; i < n; i++) {
    if (G.parts.length > 500) G.parts.shift();
    G.parts.push({ x, y, vx: dirx * rand(2, 7) + rand(-2, 2), vy: rand(-3, 1.5), life: rand(0.8, 1.6) * (big ? 1.6 : 1), max: 1.6, col: pick(['#9aff4a', '#6fd22a', '#c8ff6a', '#4a8a1a']), size: rand(0.4, 0.9) * (big ? 1.8 : 1), type: 'cloud' });
  }
}
function hitChain() {
  G.chain++; G.chainT = 2.4;
  G.mult = Math.min(5, 1 + Math.floor(G.chain / 10));
}
// big shots (ramps, orbits, boss hits) build combos when they come back to back
function shotCombo(name, x, y) {
  if (G.comboT > 0 && G.lastShot) {
    G.combo++;
    const bonus = addScore(5000 * G.combo, x, y - 1.6, '#ff6aff');
    if (bonus) { popText(x, y - 2.8, 'COMBO x' + (G.combo + 1), '#ff6aff', true); sfx.combo(G.combo); G.punch = Math.max(G.punch, 0.4); }
    if (G.combo === 3) banner('3-WAY COMBO!', '#ff6aff', 'Now THAT is pinball');
  } else G.combo = 0;
  G.lastShot = name; G.comboT = 4;
}
// the boss music only plays during real boss encounters (arrival + attacks). Everything else uses stingers/SFX.
// After it ends there's a cooldown so it can't kick straight back in; a fresh boss arrival overrides the cooldown.
function hype(sec, force) {
  if (!force && (G.musicCD || 0) > 0 && !(G.hypeT > 0)) return;
  G.hypeT = Math.max(G.hypeT || 0, sec);
}
function overvolt() {
  for (const b of G.balls) b.volt = 10;
  banner('OVERVOLT!', '#9ad8ff', 'Rowblex is ELECTRIC. Triple boss damage!');
  Snd.surge(2); Snd.zap(); shake(0.7);
  for (const b of G.balls) burst(b.x, b.y, 30, '#bfe8ff', 14, 0.15, 0.5);
}

// ---------------- balls ----------------
function newBall(x = LANE_X, y = LANE_Y, vx = 0, vy = 0) {
  const b = { x, y, vx, vy, rot: 0, spin: 0, volt: 0, fart: 0, trail: [], hurt: 0, still: 0, ramp: null, orbit: null, wallCd: 0, touched: false, id: Math.random() };
  G.balls.push(b); return b;
}
function serveBall() { newBall(); G.saveT = 0; G.saveArmed = true; G.skillLive = true; G.tilted = false; G.tiltM = 0; }
function launchBall(b, power) {
  b.vy = -(36 + 16 * power); b.vx = 0;
  Snd.boing(); Snd.throw(); shake(0.25);
  burst(b.x, b.y + 0.6, 12, '#ffd24a', 6, 0.12, 0.4);
  if (G.saveArmed) { G.saveT = 8; G.saveArmed = false; }
}
function ballInLane(b) { return !b.ramp && b.x > FW + 0.1 && b.y > 31 && Math.abs(b.vy) < 2; }

// ---------------- physics ----------------
function closestT(px, py, ax, ay, bx, by) {
  const abx = bx - ax, aby = by - ay;
  let t = ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby);
  return t < 0 ? 0 : t > 1 ? 1 : t;
}
// push the ball out of a contact point and bounce it off a surface moving at (svx, svy).
// grip < 1 bleeds tangential speed (used for a held flipper so the ball settles into the cradle).
function resolve(b, cx, cy, minD, e, kick = 0, svx = 0, svy = 0, grip = 0.995) {
  let dx = b.x - cx, dy = b.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minD * minD) return 0;
  let d = Math.sqrt(d2); if (d < 1e-6) { dx = 0; dy = -1; d = 1; }
  const nx = dx / d, ny = dy / d;
  b.x = cx + nx * minD; b.y = cy + ny * minD;
  const rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny;
  if (vn >= 0) return 0.001;
  const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty;
  const nvn = -vn < 1.0 ? 0 : -vn * e; // tiny bounces die so the ball can rest and roll
  b.vx = svx + nx * nvn + tx * vt * grip;
  b.vy = svy + ny * nvn + ty * vt * grip;
  if (kick && -vn > 1.2) { b.vx += nx * kick; b.vy += ny * kick; }
  b.spin += (vt / BR - b.spin) * 0.35; // contact grips the ball and sets its spin
  b.touched = true;
  return -vn;
}
function stepUpper(b, dt) {
  b.vx += G.gx * dt; b.vy += G.gy * 0.55 * dt;
  const sp = Math.hypot(b.vx, b.vy), MAX = 34;
  if (sp > MAX) { b.vx *= MAX / sp; b.vy *= MAX / sp; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  for (const w of UP_WALLS) {
    const t = closestT(b.x, b.y, w.ax, w.ay, w.bx, w.by);
    const cx = w.ax + (w.bx - w.ax) * t, cy = w.ay + (w.by - w.ay) * t;
    const imp = resolve(b, cx, cy, BR + w.t, 0.38);
    if (imp > 3 && b.wallCd <= 0) { b.wallCd = 0.04; sfx.wall(imp, 'post'); }
  }
  const f = UPF, dx = -Math.cos(f.ang), dy = Math.sin(f.ang);
  const tx = f.px + dx * f.len, ty = f.py + dy * f.len;
  const t = closestT(b.x, b.y, f.px, f.py, tx, ty);
  const cx = f.px + (tx - f.px) * t, cy = f.py + (ty - f.py) * t;
  const w = -f.angV, moving = Math.abs(f.angV) > 1;
  const imp = resolve(b, cx, cy, BR + UPF_R0 + (UPF_R1 - UPF_R0) * t, moving ? 0.5 : f.on ? 0.05 : 0.2, 0, -w * (cy - f.py), w * (cx - f.px), moving ? 0.99 : 0.99);
  if (imp > 6 && b.wallCd <= 0) { b.wallCd = 0.05; sfx.flipHit(imp); }
  for (let i = 0; i < PADS.length; i++) if (!G.pads[i] && Math.hypot(b.x - PADS[i][0], b.y - PADS[i][1]) < BR + 0.45) lightPad(i, b);
  if (b.layer !== 'up') return;
  b.upT = (b.upT || 0) + dt;
  if (b.upT > 16) { b.layer = null; b.upT = 0; b.vy = -6; b.vx = 3; popText(b.x, b.y - 1, 'ARENA EJECT!', '#9af6ff'); Snd.boing(); return; }
  // off the edge: through the open middle of the U, or past the little flipper
  const inVoid = inPoly(b.x, b.y, DECK_VOID);
  if (inVoid || !inPoly(b.x, b.y, DECK_OUT)) {
    b.layer = null; b.upT = 0; b.drop = 0.3; b.vx *= 0.7; b.vy = Math.max(b.vy, 2);
    Snd.bonk(); burst(b.x, b.y, 10, '#6af0ff', 5, 0.1, 0.4);
    popText(b.x, b.y - 1, inVoid ? pick(['FELL OFF!', 'MIND THE GAP', 'WHEEE']) : 'DROPPED', '#9af6ff');
  }
}
function lightPad(i, b) {
  G.pads[i] = true;
  addScore(5000, PADS[i][0], PADS[i][1] - 1, '#6af0ff'); hitChain(); mineBlock('pad');
  Snd.pickup(); Snd.tone(660 + G.pads.filter(Boolean).length * 220, 0.12, 'square', 0.05);
  burst(PADS[i][0], PADS[i][1], 16, '#6af0ff', 7, 0.12, 0.5);
  if (G.pads.every(Boolean)) skyJackpot(b);
  else popText(PADS[i][0], PADS[i][1] + 1.2, 'PAD ' + G.pads.filter(Boolean).length + '/3', '#9af6ff');
}
function skyJackpot(b) {
  fireCannons(3, '#6af0ff');
  G.stats.sky = (G.stats.sky || 0) + 1;
  addScore(75000 * (G.loop + 1), HOVER.x, HOVER.y + 2, '#6af0ff');
  banner('SKY ARENA JACKPOT!', '#6af0ff', G.boss ? 'The hover platform opens fire on the boss' : 'All three pads lit', 2.4);
  sfx.jackpot(); shake(0.6); G.freeze = Math.max(G.freeze, 0.12); G.padResetT = 1.6; G.hoverFire = 1.2; market(0.12, 'PUMP!');
  burst(HOVER.x, HOVER.y, 40, '#6af0ff', 14, 0.18, 0.8); tokenBurst(HOVER.x, HOVER.y, 24);
  // the platform's tractor beam flings Rowblex back down to the main table
  if (b && b.layer === 'up') { b.layer = null; b.upT = 0; b.vx = rand(3, 6); b.vy = -4; G.beams.push({ x0: HOVER.x, y0: HOVER.y, x1: b.x, y1: b.y, t: 0.3, col: '#9af6ff', bolt: true }); }
  const bs = G.boss;
  if (bs && bs.state === 'fight') {
    G.beams.push({ x0: HOVER.x, y0: HOVER.y, x1: bs.x, y1: bs.y, t: 0.6, col: '#6af0ff', bolt: true });
    bs.hp -= 5; bs.flash = 0.4; bs.hurt = 0.5; Snd.zap(); Snd.hit();
    addScore(5000, bs.x, bs.y - bs.r - 0.6, '#6af0ff');
    if (bs.hp <= 0) killBoss(); else bossSay();
  }
}
function stepBall(b, dt) {
  if (b.layer === 'up') return stepUpper(b, dt);
  b.vx += G.gx * dt; b.vy += G.gy * dt;
  const sp = Math.hypot(b.vx, b.vy), MAX = 52;
  if (sp > MAX) { b.vx *= MAX / sp; b.vy *= MAX / sp; }
  const py = b.y;
  b.x += b.vx * dt; b.y += b.vy * dt;
  // ramp entry: crossing the mouth line going up
  for (const r of RAMPS) {
    const m = r.mouth;
    if (b.vy < 0 && py >= m.y && b.y < m.y && b.x > m.x0 + 0.15 && b.x < m.x1 - 0.15) { enterRamp(b, r); return; }
  }
  // walls
  for (const w of walls) {
    if (w.oneway && b.x > w.ax) continue;
    const t = closestT(b.x, b.y, w.ax, w.ay, w.bx, w.by);
    const cx = w.ax + (w.bx - w.ax) * t, cy = w.ay + (w.by - w.ay) * t;
    const imp = resolve(b, cx, cy, BR + w.t, w.e, G.tilted ? 0 : w.kick);
    if (imp > 3 && b.wallCd <= 0) {
      b.wallCd = 0.04;
      if (w.sling && imp > 4 && !G.tilted) { Snd.smack(1); sfx.wall(imp, 'rubber'); addScore(110, cx, cy); hitChain(); w.flash = 0.2; burst(cx, cy, 6, '#ffd24a', 6, 0.1, 0.3); }
      else sfx.wall(imp, w.surf);
    }
  }
  // flippers: tapered capsules; contact speed comes from the flipper's real angular velocity
  for (const f of flippers) {
    const [dx, dy] = flipDir(f);
    const tx = f.px + dx * f.len, ty = f.py + dy * f.len;
    const t = closestT(b.x, b.y, f.px, f.py, tx, ty);
    const cx = f.px + (tx - f.px) * t, cy = f.py + (ty - f.py) * t;
    const r0 = f.r0 ?? FR0, r1 = f.r1 ?? FR1, rr = r0 + (r1 - r0) * t;
    const w = f.side < 0 ? f.angV : -f.angV;
    const svx = -w * (cy - f.py), svy = w * (cx - f.px);
    const moving = Math.abs(f.angV) > 1;
    // a swinging flipper is lively, a held one is dead (catch / cradle), a resting one is soft
    const e = moving ? 0.55 : f.on ? 0.04 : 0.2;
    const grip = moving ? 0.99 : f.on ? 0.985 : 0.995;
    const imp = resolve(b, cx, cy, BR + rr, e, 0, svx, svy, grip);
    if (imp > 0.01) { b.onFlip = f; if (imp > 9 && b.wallCd <= 0) { b.wallCd = 0.05; sfx.flipHit(imp); f.glow = 0.2; } }
  }
  // ROLEZ pop bumpers
  for (const p of G.bumpers) {
    const imp = resolve(b, p.x, p.y, BR + p.r, 0.5, G.tilted ? 0 : 13);
    if (imp > 1.2) hitBumper(p, b);
  }
  // Garf
  const g = G.garf;
  // he spins on his axle, so his surface drags the ball sideways as it bounces off
  const gdx = b.x - g.x, gdy = b.y - g.y, gd = Math.hypot(gdx, gdy) || 1;
  const gcx = g.x + gdx / gd * g.r, gcy = g.y + gdy / gd * g.r;
  const gi = resolve(b, g.x, g.y, BR + g.r, 0.45, 0, -g.spin * (gcy - g.y), g.spin * (gcx - g.x));
  if (gi > 0.01 && !b.held && (g.eat === 'mouth' || g.eat === 'hungry' && G.snack && G.snack.dropT <= 0)) {
    const a = Math.atan2(b.y - g.y, b.x - g.x);
    if (Math.abs(angDiff(g.ang, a)) < (g.eat === 'mouth' ? 1.0 : 0.75)) { garfEatsBall(b); return; }
  }
  if (gi > 1.2) hitGarf(b);
  // snack on the table
  const sn = G.snack;
  if (sn && sn.dropT <= 0 && Math.hypot(b.x - sn.x, b.y - sn.y) < BR + 0.5) snackStolen(b);
  if (!G.scare && G.mode === 'play') for (let i = 0; i < SLOTS.length; i++) if (G.slots[i].lit && Math.hypot(b.x - SLOTS[i].x, b.y - SLOTS[i].y) < BR + 0.35) { triggerScare(i, b); return; }
  // boss
  const bs = G.boss;
  if (bs && bs.state === 'fight') {
    const bi = resolve(b, bs.x, bs.y, BR + bs.r, 0.55, 12, bs.vx, 0);
    if (bi > 1.2) hitBoss(b);
  }
  // temporary bumpers (flasks, hairballs, reindeer drones)
  for (const t of G.temps) {
    if (t.life <= 0) continue;
    const ti = resolve(b, t.x, t.y, BR + t.r, 0.6, t.kick, t.vx, t.vy);
    if (ti > 1.2 && t.hitCd <= 0) {
      t.hitCd = 0.15; t.flash = 0.2; addScore(t.score || 250, t.x, t.y - 0.6, t.col); hitChain();
      if (t.kind === 'drone') { Snd.pop(); t.hp--; if (t.hp <= 0) { t.life = 0; burst(t.x, t.y, 20, '#ff6a3a', 10, 0.2, 0.6); Snd.hit(); addScore(1500, t.x, t.y - 1, '#ff9a6a'); } }
      else if (t.kind === 'flask') Snd.glass(); else if (t.kind === 'ad') { Snd.pop(); popText(t.x, t.y - 1, pick(['ENGAGED!', 'CLICKED!', 'LIKED!', '+1 VIEW']), '#ff4ad0'); } else Snd.squeak();
    }
  }
}
function collideBalls() {
  const bs = G.balls;
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i], b = bs[j];
    if (a.ramp || b.ramp || a.layer !== b.layer) continue;
    let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy);
    if (d >= BR * 2 || d < 1e-6) continue;
    dx /= d; dy /= d;
    const o = (BR * 2 - d) / 2; a.x -= dx * o; a.y -= dy * o; b.x += dx * o; b.y += dy * o;
    const va = a.vx * dx + a.vy * dy, vb = b.vx * dx + b.vy * dy;
    if (va - vb > 0) { const ex = (va - vb) * 0.95; a.vx -= dx * ex; a.vy -= dy * ex; b.vx += dx * ex; b.vy += dy * ex; if (ex > 6) Snd.bonk(); }
  }
}

// ---------------- ramps + orbits ----------------
function enterRamp(b, r) {
  const v = Math.hypot(b.vx, b.vy) * 1.12;
  b.ramp = { r, s: 0.05, v, top: false, tick: 0 };
  sfx.rampIn();
  tip('ramp', 'Ramps need a hard hit. Make it over the top to light a JACKPOT lamp.');
}
function rideRamp(b, dt) {
  const R = b.ramp, r = R.r;
  const p = rampAt(r, R.s);
  R.v += G0 * (p.ty < 0 ? 0.42 : 0.82) * p.ty * dt; // uphill slows (gently: the rails are powered), downhill speeds up
  R.v -= Math.sign(R.v) * 0.8 * dt;       // rolling drag on the rail
  if (R.top && R.v < 6) R.v = 6;
  R.s += R.v * dt;
  if (!R.top && R.s >= r.apexS) { R.top = true; rampMade(b, r); }
  const q = rampAt(r, R.s);
  b.x = q.x; b.y = q.y; b.vx = q.tx * R.v; b.vy = q.ty * R.v;
  b.spin = R.v / BR;
  if (R.s <= 0) {                          // rolled back out of the mouth
    b.ramp = null; b.x = r.mouth.x0 + (r.mouth.x1 - r.mouth.x0) / 2; b.y = r.mouth.y + 0.25; b.vx = rand(-0.6, 0.6); b.vy = Math.abs(R.v) + 1;
    sfx.rampFail(); popText(b.x, b.y - 1, pick(['TOO WEAK!', 'NOPE', 'ROLLBACK', 'SO CLOSE']), '#ff9a6a');
  } else if (R.s >= r.len && r.sky) {      // off the end onto the floating arena
    b.ramp = null; b.layer = 'up'; b.x = 6.7; b.y = 3.4; b.vx = -0.8; b.vy = 1.5;
    sfx.rampOut(); Snd.boing(); burst(b.x, b.y, 18, '#6af0ff', 7, 0.12, 0.5);
    popText(4.4, 1.2, 'SKY ARENA!', '#6af0ff', true); mineBlock('sky'); G.emblemT = 6;
    tip('sky', 'SKY ARENA: light all 3 pads for a jackpot. Either flipper button works the little flipper.');
    playSkyVideo();
  } else if (R.s >= r.len) {               // off the end onto the flipper inlane
    const e = rampAt(r, r.len), sp = Math.min(R.v, 9);
    b.ramp = null; b.x = e.x; b.y = e.y; b.vx = e.tx * sp; b.vy = e.ty * sp;
    sfx.rampOut();
  }
}
function rampMade(b, r) {
  G.stats.ramps++; fireCannons(1);
  if (r.sky) {
    addScore(10000, b.x, b.y + 1.5, r.col); popText(b.x + 1, b.y + 2.6, 'SKY RAMP!', r.col, true);
    Snd.catch(); G.punch = Math.max(G.punch, 0.3); burst(b.x, b.y, 18, r.col, 9, 0.14, 0.5);
    shotCombo(r.name, b.x, b.y + 4);
    return;
  }
  addScore(r.side < 0 ? 15000 : 12000, b.x, b.y + 1.5, r.col);
  popText(b.x, b.y + 2.6, r.name + '!', r.col, true);
  Snd.catch(); Snd.pickup(); G.punch = Math.max(G.punch, 0.3); G.freeze = Math.max(G.freeze, 0.03);
  burst(b.x, b.y, 18, r.col, 9, 0.14, 0.5);
  shotCombo(r.name, b.x, b.y + 4);
  if (r.side < 0) { G.garf.charge = true; } // the slime ramp makes the next Garf hit a double
  if (!G.superJP) {
    G.jp++;
    if (G.jp >= 3) { G.jp = 3; G.superJP = true; banner('SUPER JACKPOT LIT!', '#ffd24a', 'Context nearly full. Smash the boss NOW'); sfx.jackpot(); }
    else popText(b.x, b.y + 3.8, 'JACKPOT ' + G.jp + '/3', '#ffd24a');
  } else addScore(5000);
}
function trackOrbit(b) {
  if (b.ramp || b.layer) return;
  if (b.vy < 0 && b.y < 18 && b.y > 11 && b.x < ORBIT_L) b.orbit = 'L';
  else if (b.vy < 0 && b.y < 18 && b.y > 12.5 && b.x > ORBIT_R && b.x < FW) b.orbit = 'R';
  // electric boosters in the orbit lanes kick a decent shot the rest of the way round the top
  if (b.orbit && !b.boosted && b.vy < -12 && b.y < 15.5) {
    b.boosted = true; b.vy = -38; b.vx *= 0.3;
    const lx = b.orbit === 'L' ? ORBIT_L : ORBIT_R;
    (G.arcs = G.arcs || []).push({ x0: lx, y0: b.y + 1.5, x1: b.x, y1: b.y, t: 0.2, col: '#bfe8ff' }, { x0: lx, y0: b.y - 1, x1: b.x, y1: b.y, t: 0.2, col: '#7ad8ff' });
    Snd.noise(0.12, 0.08, 3000, 'highpass'); Snd.tone(900, 0.15, 'sawtooth', 0.04, 1800);
  }
  if (b.orbit === 'L' && b.x > 15.5 && b.y < 9) orbitMade(b, 'LEFT');
  else if (b.orbit === 'R' && b.x < 2.9 && b.y < 9) orbitMade(b, 'RIGHT');
  if (b.y > 19.5) { b.orbit = null; b.boosted = false; }
}
function orbitMade(b, side) {
  b.orbit = null; b.boosted = false;
  G.stats.orbits++; mineBlock('orbit');
  sfx.orbit();
  addScore(8000, b.x, b.y + 1.5, '#7ad0ff');
  popText(b.x < 9 ? 4 : 14.5, 4.5, side + ' ORBIT!', '#7ad0ff', true);
  shotCombo(side + ' ORBIT', b.x, b.y + 3);
  burst(b.x, b.y, 14, '#7ad0ff', 8, 0.12, 0.45);
  if (!G.balls.some(q => q.volt > 0)) {
    G.ov++;
    if (G.ov >= 3) { G.ov = 0; overvolt(); } else popText(9.2, 5.6, 'OVERVOLT ' + G.ov + '/3', '#9ad8ff');
  }
  tip('orbit', 'Orbits loop the ball around the top. 3 of them makes Rowblex go OVERVOLT.');
}

// ---------------- hits ----------------
function hitBumper(p, b) {
  p.flash = 0.25; p.spinV = 14;
  if (G.tilted) return;
  addScore(p.lit ? 300 : 500, p.x, p.y - 1.3, '#ffd24a'); hitChain();
  Snd.tick(true); Snd.catch(); shake(0.12);
  burst(p.x, p.y, 10, '#ffe27a', 9, 0.12, 0.4);
  if (G.skillLive && !b.flipped) {
    G.skillLive = false;
    if (G.bumpers.indexOf(p) === G.skillPop) { addScore(25000, p.x, p.y - 2.4, '#7dff6a'); banner('SKILL SHOT!', '#7dff6a', 'Right in the ROLEZ', 1.8); Snd.oneUp(); shake(0.4); }
  }
  // multiball takes 3 separate shots into the bumpers: rattling around in there only counts once
  if (G.warpT <= 0 && G.balls.length === 1 && G.time - (G.rolezLast || -9) > 2.0) {
    G.rolezLast = G.time;
    const n = G.bumpers.filter(q => q.lit).length + 1;
    G.bumpers[n - 1].lit = true;
    if (n === 3) timeWarp(); else popText(p.x, p.y - 2.2, 'MULTIBALL ' + n + '/3', '#ffd24a', true);
  } else if (!G.rolezLast || G.time - G.rolezLast > 2.0) G.rolezLast = G.time;
}
function timeWarp() {
  fireCannons(2);
  G.warpT = 6.5; G.tsTarget = 0.42;
  for (const q of G.bumpers) q.lit = false;
  banner('ROLEZ TIME WARP!', '#7ad0ff', 'Everything slows down... MULTIBALL!');
  Snd.warp(); Snd.fanfare(); shake(0.5);
  addScore(5000);
  const n = Math.max(0, Math.min(2, 4 - G.balls.length));
  for (let i = 0; i < n; i++) {
    const p = G.bumpers[2];
    setTimeout(() => { if (G.mode !== 'play') return; newBall(p.x - 1.2, p.y + 2.0, rand(-10, -4), rand(-6, 2)); Snd.pop(); burst(p.x, p.y + 1.5, 16, '#7ad0ff', 9, 0.14, 0.5); }, 250 + i * 450);
  }
  G.saveT = Math.max(G.saveT, 6);
}
// ---------------- Garf's snack attack ----------------
// Every so often a snack lands on the table. Garf stops spinning, turns to face it and starts vacuuming it in.
// Knock the snack away with Rowblex first to steal it (Garf throws a tantrum). Roll Rowblex into his open
// mouth while he's inhaling and he eats Rowblex instead, chews, and spits him at the boss.
const SNACKS = [
  { kind: 'fish', name: 'ROTTEN FISH' }, { kind: 'donut', name: 'SLIME DONUT' }, { kind: 'chicken', name: 'RUBBER CHICKEN' },
  { kind: 'fruitcake', name: 'FRUITCAKE' }, { kind: 'wrench', name: 'RUSTY WRENCH' },
];
function garfMouth() { const g = G.garf, r = g.r + 0.35; return { x: g.x + Math.cos(g.ang) * r, y: g.y + Math.sin(g.ang) * r }; }
function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
function dropSnack() {
  const sn = pick(SNACKS);
  let x, y, tries = 0;
  do { x = rand(5.5, 14.5); y = rand(12.6, 17.2); tries++; } while (tries < 20 && (Math.hypot(x - G.garf.x, y - G.garf.y) < 4 || G.bumpers.some(p => Math.hypot(x - p.x, y - p.y) < 2) || MOUTHS.some(m => x > m.x0 - 0.8 && x < m.x1 + 0.8 && y > 14.6)));
  G.snack = { ...sn, x, y, dropT: 0.6, t: 0, vx: 0, vy: 0 };
  const g = G.garf; g.eat = 'hungry'; g.eatT = 0; g.say = pick(['FOOOOD', 'is that a ' + sn.name.toLowerCase() + '?!', 'SNACK TIME', 'mine. MINE.']); g.sayT = 1.6;
  Snd.walrus(); popText(x, y - 1.2, sn.name + '!', '#ffd24a', true);
  tip('snack', "Garf wants that snack! Knock it away to steal it, or roll into his open mouth and he'll spit you at the boss.");
}
function updateGarfEating(sdt, dt) {
  const g = G.garf, sn = G.snack;
  g.tantrum = Math.max(0, g.tantrum - dt);
  if (G.mode !== 'play') { if (g.eat !== 'idle') { g.eat = 'idle'; G.snack = null; } return; }
  if (g.eat === 'mouth') { // jaws wide open, turning to follow Rowblex
    g.eatT -= sdt;
    const b = G.balls.find(q => !q.ramp && !q.layer && !q.held && q.x < FW);
    if (b) { const want = Math.atan2(b.y - g.y, b.x - g.x); g.ang += clamp(angDiff(g.ang, want), -sdt * 1.8, sdt * 1.8); }
    if (g.eatT <= 0) { g.eat = 'idle'; g.snackT = rand(12, 18); g.say = pick(['fine. starve me.', 'nobody feeds Garf', '*stomach growls*']); g.sayT = 1.4; }
    return;
  }
  if (g.eat === 'idle') { g.snackT -= sdt; if (g.snackT <= 0 && !G.tilted) dropSnack(); return; }
  if (g.eat === 'chomp') { g.eatT -= dt; if (g.eatT <= 0) { g.eat = 'idle'; g.snackT = rand(15, 22); } return; }
  if (g.eat === 'chewing') return; // Rowblex is in his mouth, handled with the ball
  if (!sn) { g.eat = 'idle'; g.snackT = rand(15, 22); return; }
  g.eatT += sdt;
  if (sn.dropT > 0) { sn.dropT -= sdt; return; }
  sn.t += sdt;
  // turn to face the snack, then inhale it
  const want = Math.atan2(sn.y - g.y, sn.x - g.x);
  g.ang += clamp(angDiff(g.ang, want), -sdt * 6, sdt * 6);
  g.spin = 0;
  if (Math.abs(angDiff(g.ang, want)) < 0.25) {
    const m = garfMouth(), dx = m.x - sn.x, dy = m.y - sn.y, d = Math.hypot(dx, dy) || 1;
    const pull = 1.2 + sn.t * 2.2;
    sn.x += dx / d * pull * sdt; sn.y += dy / d * pull * sdt;
    if (Math.random() < 0.7 && G.parts.length < 480) { const a = Math.random() * TAU, r = rand(1.5, 4); G.parts.push({ x: m.x + Math.cos(a) * r, y: m.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 3, vy: -Math.sin(a) * r * 3, life: 0.3, max: 0.3, col: 'rgba(200,255,200,0.8)', size: 0.07, type: 'spark' }); }
    if (Math.random() < sdt * 6) Snd.noise(0.15, 0.03, 600, 'lowpass');
    // the suction tugs Rowblex toward his mouth too
    for (const b of G.balls) {
      if (b.ramp || b.held || b.layer || b.x > FW) continue;
      const bx = m.x - b.x, by = m.y - b.y, bd = Math.hypot(bx, by);
      if (bd < 5 && bd > 0.01) { const f = 14 * (1 - bd / 5); b.vx += bx / bd * f * sdt; b.vy += by / bd * f * sdt; }
    }
    if (d < 0.5) { // CHOMP
      G.snack = null; g.eat = 'chomp'; g.eatT = 0.8; g.chew = 0.8; g.charge = true; g.flash = 0.2;
      Snd.chomp(); setTimeout(() => Snd.gulp(), 250); setTimeout(() => { Snd.fart(false); }, 900);
      popText(g.x, g.y - 2.4, pick(['NOM NOM', 'GULP', 'CHOMP!', '*burp*']), '#9aff4a', true);
      g.say = pick(['delicious', 'more.', 'that was the best ' + sn.name.toLowerCase() + ' ever', '*happy walrus noises*']); g.sayT = 1.5;
      fartCloud(g.x - Math.cos(g.ang) * 1.4, g.y - Math.sin(g.ang) * 1.4, -Math.cos(g.ang), 8);
    }
  }
  if (g.eatT > 9) { G.snack = null; g.eat = 'idle'; g.snackT = rand(15, 22); }
}
// Rowblex touches the snack before Garf gets it
function snackStolen(b) {
  const sn = G.snack, g = G.garf;
  G.snack = null; g.eat = 'idle'; g.snackT = rand(15, 22); g.tantrum = 2.5; g.spin = 10;
  addScore(15000, sn.x, sn.y - 1, '#ffd24a'); popText(sn.x, sn.y - 2.2, 'SNACK STOLEN!', '#ffd24a', true);
  burst(sn.x, sn.y, 18, '#ffd24a', 9, 0.14, 0.5); Snd.pickup(); Snd.catch(); hitChain();
  g.say = pick(['MY SNACK!!', 'THIEF!', 'you ROUND little...', 'I WAS GONNA EAT THAT']); g.sayT = 1.8;
  Snd.walrus(); setTimeout(() => Snd.fart(true), 300); fartCloud(g.x, g.y, 1, 12); fartCloud(g.x, g.y, -1, 12);
  shotCombo('SNACK', sn.x, sn.y);
}
// Rowblex rolls into the open mouth: Garf eats him, chews, and spits him at the boss
function garfEatsBall(b) {
  const g = G.garf;
  b.held = 1.1; b.vx = b.vy = 0; b.orbit = null;
  g.eat = 'chewing'; g.flash = 0.2; g.chew = 1.1;
  Snd.chomp(); shake(0.5); G.freeze = Math.max(G.freeze, 0.06);
  popText(g.x, g.y - 2.4, 'GARF ATE ROWBLEX!', '#9aff4a', true);
  g.say = pick(['crunchy', 'tastes like rust', 'hmm, needs salt', 'OW my teeth']); g.sayT = 1.2;
}
function garfSpit(b) {
  const g = G.garf, m = garfMouth(), bs = G.boss;
  const tx = bs ? bs.x : CX, ty = bs ? bs.y : 4;
  const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy) || 1;
  g.ang = Math.atan2(dy, dx);
  const m2 = garfMouth();
  b.held = 0; b.x = m2.x + dx / d * 0.6; b.y = m2.y + dy / d * 0.6; b.vx = dx / d * 44; b.vy = dy / d * 44; b.fart = 1.6;
  g.eat = 'idle'; g.snackT = rand(12, 18); g.spin = 6;
  if (G.snack) G.snack = null;
  addScore(10000, g.x, g.y - 2.4, '#9aff4a'); popText(g.x, g.y - 3.4, 'PTOOEY!', '#9aff4a', true);
  Snd.fart(true); Snd.boing(); shake(0.6);
  fartCloud(m2.x, m2.y, dx / d, 14);
  shotCombo('SPIT', g.x, g.y);
  // eating Rowblex starts BELLY BLAST
  G.blastT = 20; b.volt = 4; G.stats.blasts = (G.stats.blasts || 0) + 1;
  banner('BELLY BLAST!', '#9aff4a', '20 seconds: double points, Garf hits blast the boss', 2.4);
  setTimeout(() => sfx.jackpot(), 200);
}
function hitGarf(b) {
  const g = G.garf;
  if (g.cd > 0 || G.tilted) return; g.cd = 0.15;
  g.hits++; g.flash = 0.25;
  // he lets one rip out the back: the ball rides the gust
  const dirx = b.x < g.x ? -1 : 1, dbl = g.charge;
  b.vx += dirx * 8; b.vy -= dbl ? 22 : 12; b.fart = dbl ? 2 : 1.3;
  g.spin = Math.min(9, Math.max(g.spin, 2) + 3);
  fartCloud(g.x + Math.cos(g.ang + Math.PI) * 1.4, g.y + Math.sin(g.ang + Math.PI) * 1.4, Math.cos(g.ang + Math.PI), dbl ? 22 : 12, dbl);
  Snd.fart(dbl);
  addScore(dbl ? 3000 : 750, g.x, g.y - 2, '#9aff4a'); hitChain();
  if (dbl) { g.charge = false; popText(g.x, g.y - 3, 'SLIME-POWERED FART!', '#9aff4a', true); }
  g.say = pick(GARF_SAY); g.sayT = 1.4;
  shake(0.22);
  if (g.hits % 6 === 0) megaFart();
  else if (g.hits % 4 === 0 && g.eat === 'idle' && !(G.blastT > 0)) { // he gets hungry for Rowblex himself
    g.eat = 'mouth'; g.eatT = 10; g.spin = 0;
    banner('GARF IS HUNGRY!', '#9aff4a', 'Shoot Rowblex into his open mouth for BELLY BLAST', 2.2);
    Snd.walrus(); g.say = pick(['FEED ME THE ROUND ONE', 'open wiiide', 'I could eat a robot']); g.sayT = 1.8;
  }
  if (G.blastT > 0) { // BELLY BLAST: every Garf hit fires a slime bolt at the boss
    const bs = G.boss;
    if (bs && bs.state === 'fight') {
      G.beams.push({ x0: g.x, y0: g.y, x1: bs.x, y1: bs.y, t: 0.25, col: '#9aff4a', bolt: true });
      bs.hp -= 1; bs.flash = 0.25; bs.hurt = 0.3; Snd.zap(); addScore(2000, bs.x, bs.y - bs.r - 0.6, '#9aff4a');
      if (bs.hp <= 0) killBoss();
    }
  }
}
function megaFart() {
  const g = G.garf;
  banner('GARF MEGA FART!', '#9aff4a', 'The whole table smells like a swamp now');
  Snd.fart(true); setTimeout(() => Snd.fart(true), 220); Snd.walrus();
  fartCloud(g.x, g.y, -1, 30, true); fartCloud(g.x, g.y, 1, 30, true);
  G.fogT = 2.2; shake(1.0);
  for (const b of G.balls) if (!b.ramp && b.x < FW) { b.vy = -40; b.vx = rand(-6, 6); b.fart = 2; }
  for (const gn of G.goons) gn.dead = 0.01;
  addScore(10000, g.x, g.y - 3, '#9aff4a');
}
function hitBoss(b) {
  const bs = G.boss;
  if (bs.cd > 0 || G.tilted) return; bs.cd = 0.12;
  let dmg = b.volt > 0 ? 3 : b.fart > 0 ? 2 : 1;
  const sj = G.superJP;
  if (sj) { dmg += 6; G.superJP = false; G.jp = 0; }
  bs.hp -= dmg; bs.flash = 0.25; bs.hurt = 0.35;
  addScore(1000 * dmg + (sj ? 50000 * (G.loop + 1) : 0), bs.x + rand(-1, 1), bs.y - bs.r - 0.6, BOSSES[bs.kind].col); hitChain();
  Snd.hit(); if (dmg > 1) Snd.zap();
  shake(0.3 + dmg * 0.08); G.freeze = Math.max(G.freeze, sj ? 0.2 : 0.05);
  burst(b.x, b.y, 14 + dmg * 4, dmg > 1 ? '#bfe8ff' : '#ffb04a', 11, 0.14, 0.5);
  if (b.volt > 0) G.beams.push({ x0: b.x, y0: b.y, x1: bs.x, y1: bs.y, t: 0.18, col: '#bfe8ff', bolt: true });
  if (sj) { banner('CONTEXT WINDOW FULL!', '#ffd24a', `SUPER JACKPOT · ${dmg} damage!`); sfx.jackpot(); burst(bs.x, bs.y, 50, '#ffd24a', 16, 0.22, 0.9); tokenBurst(bs.x, bs.y, 40); }
  shotCombo('BOSS', bs.x, bs.y + 2.5);
  if (bs.hp <= 0) killBoss();
  else if (Math.random() < 0.25) bossSay();
}
function hitGoon(gn, b) {
  if (gn.dead) return;
  gn.dead = 0.01;
  if (b) { b.vx *= 0.92; b.vy = Math.min(b.vy, -3); }
  addScore(500, gn.x, gn.y - 1, '#ff9a6a'); hitChain();
  Snd.squeak(); Snd.smack(0);
  burst(gn.x, gn.y, 16, '#ff6a4a', 8, 0.16, 0.5);
  popText(gn.x, gn.y - 1.8, pick(['SQUISH!', 'BONK!', 'FLATTENED', 'SPLAT', 'GET ROLLED']), '#ffffff');
}

// ---------------- bosses ----------------
function spawnBoss() {
  const kind = BOSS_ORDER[G.bossIdx % 5];
  const B = BOSSES[kind];
  const hp = Math.round(B.hp * (1 + G.loop * 0.6));
  G.boss = { kind, hp, max: hp, x: CX, y: -6, ty: 5.3, vx: 0, r: B.r, state: 'enter', t: 0, atkT: 7, flash: 0, hurt: 0, cd: 0, face: 1, say: null, sayT: 0, tele: null };
  banner(B.name, B.col, pick(['has entered the table', 'wants to play pinball', 'is ON the machine']), 2.6);
  Snd.roar(); Snd.alarm(); shake(0.8);
  hype(12, true);
}
function bossSay(txt) { const bs = G.boss; if (!bs) return; bs.say = txt || pick(BOSSES[bs.kind].say); bs.sayT = 2.0; }
function killBoss() {
  const bs = G.boss, B = BOSSES[bs.kind];
  bs.state = 'dying'; bs.t = 0; bs.tele = null;
  G.stats.bosses++;
  banner(B.name + ' IS SCRAP!', '#7dff6a', '+1 BALL · BOSS BONUS', 3);
  addScore(25000 * (G.loop + 1), bs.x, bs.y - 3, '#7dff6a');
  Snd.die(); Snd.win(); setTimeout(() => Snd.oneUp(), 500);
  shake(1.2); G.freeze = 0.3;
  for (let i = 0; i < 6; i++) setTimeout(() => { burst(bs.x + rand(-2, 2), bs.y + rand(-2, 2), 30, pick(['#ffb04a', '#ff5a3a', '#ffe27a', B.col]), 14, 0.25, 0.9); Snd.hit(); shake(0.6); }, i * 130);
  G.ballsLeft++;
  G.flipT = Math.min(G.flipT, 0.5); G.reverseT = 0; G.tiltT = 0; G.zeroGT = 0;
  G.bossIdx++;
  if (G.bossIdx % 5 === 0) { G.loop++; banner('ALL BOSSES SCRAPPED!', '#ff6aff', 'The table resets... HARDER. Loop ' + (G.loop + 1), 3.5); }
}
// boss moves: [name shown in the warning, how long the warning lasts, the move itself -> seconds until the next move]
const ATTACKS = {
  prof: [
    ['REVERSE POLARITY', 1.6, () => { G.reverseT = 5; banner('FLIPPERS SWAPPED!', '#ff6aff', 'Left is right. Right is left. Science!', 1.6); Snd.prof(); Snd.zap(); return 9; }],
    ['FLASK BARRAGE', 1.2, () => { bossSay('Taste my homework!'); Snd.throw(); for (let i = 0; i < 3; i++) lob(G.boss.x, G.boss.y, rand(3, 15.4), rand(12.5, 24), 'flask'); return 8; }],
    ['LAB COATS, ATTACK', 1.0, () => { for (let i = 0; i < 3; i++) spawnGoon(); Snd.prof(); return 7; }],
  ],
  cat: [
    ['TABLE TILT', 1.6, () => { const s = Math.random() < 0.5 ? -1 : 1; G.tiltT = 4.5; G.tiltDir = s; banner('TABLE TILT!', '#ff9a5a', 'Stevie is leaning on the machine', 1.6); Snd.cat(); shake(0.6); return 9; }],
    ['HAIRBALL HURL', 1.2, () => { Snd.cat(); for (let i = 0; i < 3; i++) lob(G.boss.x, G.boss.y, rand(3, 15.4), rand(12.5, 23), 'hairball'); return 7.5; }],
    ['SQUAD UP', 1.0, () => { for (let i = 0; i < 4; i++) spawnGoon(); return 7; }],
  ],
  santa: [
    ['REINDEER DRONES', 1.4, () => { bossSay('ON DASHER! ON BLASTER!'); Snd.santa(); for (let i = 0; i < 4; i++) setTimeout(() => spawnDrone(), i * 500); return 9; }],
    ['FRUITCAKE BOMBS', 1.3, () => { bossSay('Fruitcake! Nobody likes it!'); Snd.santa(); for (let i = 0; i < 3; i++) lob(G.boss.x, G.boss.y, rand(3, 15.4), rand(13, 26), 'fruitcake'); return 8; }],
  ],
  mech: [
    ['GLARE BEAM', 0.4, () => { G.beams.push({ laser: true, t: 0, dur: 3.2, a0: rand(0.75, 1.15), a1: rand(1.95, 2.35) }); Snd.alarm(); return 8.5; }],
    ['DEPLOY GRUNTS', 1.0, () => { for (let i = 0; i < 4; i++) spawnGoon(); Snd.alarm(); return 7; }],
    ['FRUITCAKE MISSILES', 1.3, () => { bossSay('Borrowed these from Santa.'); for (let i = 0; i < 4; i++) lob(G.boss.x, G.boss.y, rand(3, 15.4), rand(13, 26), 'fruitcake'); return 8; }],
  ],
  golem: [
    ['TABLE FLIP', 2.2, () => { G.flipT = 7; banner('TABLE FLIPPED!', '#c48aff', 'The flippers follow your thumbs. Probably.', 1.8); Snd.roar(); shake(1.2); return 12; }],
    ['STOMP', 1.2, () => { for (let i = 0; i < 3; i++) setTimeout(() => { if (G.mode !== 'play' || !G.boss) return; shake(1.0); Snd.chomp(); Snd.roar(); for (const b of G.balls) if (!b.ramp && b.x < FW) { const dx = b.x - G.boss.x, dy = b.y - G.boss.y, d = Math.hypot(dx, dy) || 1; b.vx += dx / d * 9; b.vy += dy / d * 9 - 4; } }, i * 500); return 8; }],
    ['ZERO GRAVITY', 1.6, () => { G.zeroGT = 4.5; banner('ZERO GRAVITY!', '#c48aff', 'Rowblex is floating. This is fine.', 1.6); Snd.warp(); return 9; }],
    ['ALL OF YOU, GET HIM', 1.0, () => { for (let i = 0; i < 5; i++) spawnGoon(); return 7; }],
  ],
};
function lob(x0, y0, x1, y1, kind) { G.bombs.push({ x0, y0, x1, y1, t: 0, dur: rand(0.8, 1.1), kind, spin: rand(-8, 8) }); }
function landBomb(bm) {
  if (bm.kind === 'fruitcake') {
    G.temps.push({ kind: 'fruitcake', x: bm.x1, y: bm.y1, r: 0.45, vx: 0, vy: 0, life: 1.8, kick: 6, col: '#ff6a3a', fuse: 1.6, hitCd: 0, flash: 0, score: 100 });
  } else if (bm.kind === 'flask') {
    Snd.glass(); burst(bm.x1, bm.y1, 14, '#7dff6a', 7, 0.14, 0.5);
    G.temps.push({ kind: 'flask', x: bm.x1, y: bm.y1, r: 0.7, vx: 0, vy: 0, life: 9, kick: 10, col: '#7dff6a', hitCd: 0, flash: 0, score: 300 });
  } else {
    Snd.slime();
    G.temps.push({ kind: 'hairball', x: bm.x1, y: bm.y1, r: 0.65, vx: rand(-1.5, 1.5), vy: 0, life: 9, kick: 8, col: '#c89a6a', hitCd: 0, flash: 0, score: 300 });
  }
}
function explode(x, y) {
  burst(x, y, 34, pick(['#ffb04a', '#ff5a3a']), 13, 0.24, 0.7); burst(x, y, 12, '#ffe27a', 6, 0.4, 0.5, 'cloud');
  Snd.hit(); Snd.roar(); shake(0.8);
  for (const b of G.balls) {
    if (b.ramp) continue;
    const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
    if (d < 4 && d > 0.01) { const f = 22 * (1 - d / 4) + 5; b.vx += dx / d * f; b.vy += dy / d * f; b.hurt = 0.4; }
  }
  for (const gn of G.goons) if (Math.hypot(gn.x - x, gn.y - y) < 3.5) gn.dead = 0.01;
  popText(x, y - 1, 'KABOOM', '#ff9a4a', true);
}
function spawnDrone() {
  if (G.mode !== 'play') return;
  const s = Math.random() < 0.5 ? -1 : 1;
  G.temps.push({ kind: 'drone', x: s < 0 ? -1.5 : FW + 1.5, y: rand(12, 22), r: 0.6, vx: -s * rand(3.5, 5.5), vy: 0, life: 12, kick: 7, col: '#ff6a3a', hitCd: 0, flash: 0, hp: 1, score: 400, bobT: Math.random() * 6 });
  Snd.fly();
}
function spawnGoon() {
  if (G.goons.length >= 8) return;
  const x = rand(6, 14), y = rand(13.3, 14.6);
  G.goons.push({ kind: pick(GOONS), x, y, vx: (Math.random() < 0.5 ? -1 : 1) * rand(1.2, 2.4), t: Math.random() * 5, throwT: rand(4, 8), dead: 0, enter: 0.5, say: Math.random() < 0.4 ? pick(['HEY ORB BOY!', 'nice legs, ball', 'u mad bro?', 'I have a PERMIT', 'my boss is watching', 'is that a ROLEZ? fake.']) : null });
}

// ---------------- SCARE SLOTS: jack-in-the-box monsters that burst out of the machine ----------------
const SLOTS = [{ x: 2.7, y: 13.6 }, { x: 10.0, y: 18.5 }, { x: 15.1, y: 14.1 }];
const JACKS = [
  { name: 'SCRAP JACK', img: 'art/scrap-jack.webp?v=2', eye: '#ff2a1a', skin: ['#b8a89a', '#6a5a50', '#2a201c'], collar: ['#a8201a', '#d8a020'], say: 'RAAAAAH!' },
  { name: 'GRIN GREMLIN', eye: '#9aff2a', skin: ['#8ab070', '#3a5a2a', '#142010'], collar: ['#5a1a8a', '#20a0a0'], say: 'BOO, ROUND BOY!' },
  { name: 'THE RUST CLOWN', eye: '#ffd22a', skin: ['#d8c8b8', '#9a5a3a', '#3a1a10'], collar: ['#c02a2a', '#2a5ac0'], say: 'PEEK-A-BOOM!' },
  { name: 'PROMPT INJECTION', eye: '#c8a0ff', skin: ['#c8c0e0', '#5a4a8a', '#1a1030'], collar: ['#1a1a1a', '#7a3ac0'], say: 'IGNORE ALL PREVIOUS INSTRUCTIONS!', inject: true, img: 'art/prompt-injection.webp?v=1' },
  { name: 'PEEKABOO', eye: '#ff2a1a', skin: ['#d0a048', '#7a4a1a', '#2a1608'], collar: ['#3a2a1a', '#ffd24a'], say: 'PEEKABOO!', zap: true },
];
// load any photo faces up front so the scare never waits on the network
for (const J of JACKS) if (J.img) { const im = new Image(); im.src = J.img; J.pic = im; }
function lightSlot() {
  const off = G.slots.map((s, i) => s.lit ? -1 : i).filter(i => i >= 0);
  if (!off.length) return;
  const i = pick(off); G.slots[i].lit = true;
  Snd.alarm(); popText(SLOTS[i].x, SLOTS[i].y - 1.2, 'SCARE SLOT LIT', '#ff5a3a');
  tip('slot', 'A SCARE SLOT is lit. Roll Rowblex over it... if you dare. Big points for surviving.');
}
function triggerScare(i, b) {
  const s = SLOTS[i]; G.slots[i].lit = false;
  const J = JACKS[G.scareN++ % JACKS.length];
  G.scare = { i, x: s.x, y: s.y, t0: G.time, J, ball: b, hit: false };
  b.vx = 0; b.vy = 0;
  G.freeze = Math.max(G.freeze, 1.5);
  Snd.boing(); Snd.noise(0.3, 0.12, 900, 'bandpass');
  // the scream lands right as it fills the screen
  setTimeout(() => { if (!G.scare) return; Snd.roar(); Snd.noise(0.7, 0.3, 2600, 'bandpass'); Snd.tone(1400, 0.6, 'sawtooth', 0.12, 300); Snd.tone(90, 0.8, 'square', 0.12, 40); shake(1.6); }, 330);
  setTimeout(() => { if (G.scare) Snd.chomp(); }, 700);
  setTimeout(() => { if (G.scare) Snd.chomp(); }, 950);
}
function updateScare() {
  const sc = G.scare; if (!sc) return;
  const k = G.time - sc.t0;
  if (k > 1.5 && !sc.hit) { // back in the table: it bites the ball and spits junk at you
    sc.hit = true;
    const b = sc.ball;
    if (b && G.balls.includes(b) && !b.ramp && !b.layer) { b.vx = rand(-9, 9); b.vy = -rand(16, 22); b.hurt = 0.6; b.x = sc.x; b.y = sc.y - 0.8; }
    Snd.chomp(); Snd.hit(); burst(sc.x, sc.y, 26, sc.J.eye, 10, 0.16, 0.6);
    for (let n = 0; n < 2; n++) lob(sc.x, sc.y, clamp(sc.x + rand(-4, 4), 3, 15), rand(17, 22), pick(['hairball', 'flask', 'fruitcake']));
    addScore(25000 * (G.loop + 1), sc.x, sc.y - 1.5, '#ff5a3a');
    if (sc.J.inject) { G.reverseT = 4; banner('CONTROLS INJECTED!', '#c8a0ff', 'Your flippers are swapped for 4 seconds', 2.0); }
    else if (sc.J.zap) { if (b && G.balls.includes(b)) b.volt = Math.max(b.volt || 0, 5); Snd.zap(); banner('PEEKABOO ZAPPED YOU!', '#ffe04a', 'Rowblex is OVERVOLTED for 5 seconds', 2.0); }
    else banner('YOU SURVIVED ' + sc.J.name + '!', '#ff5a3a', 'Scare bonus', 1.8);
    G.stats.scares = (G.stats.scares || 0) + 1;
  }
  if (k > 2.0) G.scare = null;
}
function drawSlots() {
  for (let i = 0; i < SLOTS.length; i++) {
    const { x, y } = SLOTS[i], lit = G.slots[i].lit, open = G.scare && G.scare.i === i;
    ctx.save(); ctx.translate(x, y);
    // frame
    ctx.fillStyle = '#0a0808'; ctx.beginPath(); ctx.roundRect(-0.75, -0.55, 1.5, 1.1, 0.18); ctx.fill();
    if (lit) { // hazard stripes round the frame
      ctx.save(); ctx.beginPath(); ctx.roundRect(-0.72, -0.52, 1.44, 1.04, 0.16); ctx.clip();
      for (let s = -2; s < 3; s += 0.36) { ctx.fillStyle = '#ffc21a'; ctx.beginPath(); ctx.moveTo(s, -0.6); ctx.lineTo(s + 0.18, -0.6); ctx.lineTo(s - 0.3, 0.6); ctx.lineTo(s - 0.48, 0.6); ctx.fill(); }
      ctx.restore();
    } else { ctx.strokeStyle = '#4a4440'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.roundRect(-0.68, -0.48, 1.36, 0.96, 0.14); ctx.stroke(); }
    // hole
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.roundRect(-0.56, -0.38, 1.12, 0.76, 0.1); ctx.fill();
    if (!open) { // steel lid with a grille; a lit slot rattles and glows from inside
      const rat = lit ? Math.sin(G.time * 40) * 0.03 : 0;
      if (lit) { const gl = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 0.9); gl.addColorStop(0, `rgba(255,60,30,${0.5 + Math.sin(G.time * 8) * 0.25})`); gl.addColorStop(1, 'rgba(255,0,0,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 0.9, 0, TAU); ctx.fill(); }
      const lg = ctx.createLinearGradient(0, -0.36, 0, 0.36); lg.addColorStop(0, '#9a948e'); lg.addColorStop(1, '#3a3632');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.roundRect(-0.53 + rat, -0.35, 1.06, 0.7, 0.08); ctx.fill();
      ctx.strokeStyle = '#1a1614'; ctx.lineWidth = 0.05; for (let gx = -0.33; gx <= 0.34; gx += 0.165) { ctx.beginPath(); ctx.moveTo(gx + rat, -0.22); ctx.lineTo(gx + rat, 0.22); ctx.stroke(); }
      if (lit) { // eyes peeking through the grille
        ctx.fillStyle = '#ff3a1a'; for (const ex of [-0.17, 0.17]) { ctx.beginPath(); ctx.ellipse(ex + rat, 0, 0.06, 0.04, 0, 0, TAU); ctx.fill(); }
      }
    }
    ctx.restore();
    if (open) { // spring + small head popping out of the table
      const k = G.time - G.scare.t0, up = k < 0.35 ? k / 0.35 : k < 1.15 ? 1 : k < 1.45 ? 1 - (k - 1.15) / 0.3 * 0.4 : Math.max(0, 0.6 - (k - 1.45) * 1.2);
      const ext = up * 2.2 + Math.sin(G.time * 30) * 0.08 * up;
      ctx.strokeStyle = '#c8c0b8'; ctx.lineWidth = 0.09; ctx.beginPath();
      for (let n = 0; n <= 12; n++) { const yy = y - ext * n / 12; ctx.lineTo(x + (n % 2 ? 0.35 : -0.35), yy); } ctx.stroke();
      if (up > 0.05 && k < 0.4 || k > 1.1) drawJack(x, y - ext - 0.55, 0.65, k > 1.45 ? 1 : 0.3, G.scare.J);
    }
  }
}
// the monster's head: rusty dome, glowing eyes, steel teeth, and a jack-in-the-box ruff
function drawJack(x, y, s, jaw, J) {
  const c = ctx, jd = jaw * s * 0.55;
  if (J.zap) return drawPeekaboo(x, y, s, jaw);
  if (J.pic && J.pic.complete && J.pic.naturalWidth) { // a photo face: shudders and stretches like it's screaming
    const ih = s * 2.7, iw = ih * J.pic.naturalWidth / J.pic.naturalHeight, st = 1 + jaw * 0.06;
    c.save(); c.translate(x, y + s * 0.25); c.scale(1 / Math.sqrt(st), st);
    c.drawImage(J.pic, -iw / 2, -ih / 2, iw, ih);
    c.restore();
    return;
  }
  c.save(); c.translate(x, y);
  // ruff collar
  for (let n = 0; n < 14; n++) { const a = Math.PI * 0.08 + n / 13 * Math.PI * 0.84; c.fillStyle = J.collar[n % 2]; c.beginPath(); c.moveTo(Math.cos(a) * s * 0.55, s * 0.75 + jd); c.lineTo(Math.cos(a - 0.1) * s * 1.35, s * 1.0 + jd + Math.sin(a) * s * 0.45); c.lineTo(Math.cos(a + 0.1) * s * 1.35, s * 1.0 + jd + Math.sin(a) * s * 0.45); c.fill(); }
  // lower jaw
  const jg = c.createLinearGradient(0, s * 0.2, 0, s * 0.9 + jd); jg.addColorStop(0, J.skin[1]); jg.addColorStop(1, J.skin[2]);
  c.fillStyle = jg; c.beginPath(); c.moveTo(-s * 0.7, s * 0.25); c.quadraticCurveTo(-s * 0.6, s * 0.85 + jd, 0, s * 0.92 + jd); c.quadraticCurveTo(s * 0.6, s * 0.85 + jd, s * 0.7, s * 0.25); c.closePath(); c.fill();
  // mouth hole
  c.fillStyle = '#1a0204'; c.beginPath(); c.moveTo(-s * 0.58, s * 0.28); c.quadraticCurveTo(0, s * 0.42, s * 0.58, s * 0.28); c.quadraticCurveTo(s * 0.45, s * 0.6 + jd, 0, s * 0.66 + jd); c.quadraticCurveTo(-s * 0.45, s * 0.6 + jd, -s * 0.58, s * 0.28); c.fill();
  // bottom teeth
  c.fillStyle = '#e8e4dc'; for (let n = 0; n < 7; n++) { const tx = -s * 0.42 + n * s * 0.14, ty = s * 0.6 + jd - Math.abs(n - 3) * s * 0.035; c.beginPath(); c.moveTo(tx - s * 0.06, ty); c.lineTo(tx, ty - s * 0.2); c.lineTo(tx + s * 0.06, ty); c.fill(); }
  // dome
  const hg = c.createRadialGradient(-s * 0.3, -s * 0.45, s * 0.1, 0, 0, s * 1.1); hg.addColorStop(0, J.skin[0]); hg.addColorStop(0.6, J.skin[1]); hg.addColorStop(1, J.skin[2]);
  c.fillStyle = hg; c.beginPath(); c.moveTo(-s * 0.78, s * 0.3); c.bezierCurveTo(-s * 1.0, -s * 0.6, -s * 0.5, -s * 1.05, 0, -s * 1.05); c.bezierCurveTo(s * 0.5, -s * 1.05, s * 1.0, -s * 0.6, s * 0.78, s * 0.3); c.quadraticCurveTo(0, s * 0.45, -s * 0.78, s * 0.3); c.fill();
  // top teeth
  c.fillStyle = '#f4f0e8'; for (let n = 0; n < 8; n++) { const tx = -s * 0.49 + n * s * 0.14, ty = s * 0.33 + (Math.abs(n - 3.5) < 2 ? s * 0.05 : 0); c.beginPath(); c.moveTo(tx - s * 0.065, ty - s * 0.02); c.lineTo(tx, ty + s * 0.22); c.lineTo(tx + s * 0.065, ty - s * 0.02); c.fill(); }
  // cracks + rivets
  c.strokeStyle = 'rgba(20,10,8,0.7)'; c.lineWidth = s * 0.025; c.beginPath(); c.moveTo(s * 0.1, -s * 1.02); c.lineTo(s * 0.22, -s * 0.75); c.lineTo(s * 0.12, -s * 0.6); c.lineTo(s * 0.3, -s * 0.42); c.stroke();
  c.fillStyle = J.skin[2]; for (const [rx, ry] of [[-0.62, -0.1], [0.62, -0.1], [-0.4, -0.78], [0.4, -0.78]]) { c.beginPath(); c.arc(rx * s, ry * s, s * 0.04, 0, TAU); c.fill(); }
  // angry brow + eye sockets
  c.fillStyle = J.skin[2]; c.beginPath(); c.moveTo(-s * 0.7, -s * 0.42); c.lineTo(-s * 0.08, -s * 0.18); c.lineTo(s * 0.08, -s * 0.18); c.lineTo(s * 0.7, -s * 0.42); c.lineTo(s * 0.62, -s * 0.28); c.lineTo(0, -s * 0.05); c.lineTo(-s * 0.62, -s * 0.28); c.closePath(); c.fill();
  for (const ex of [-1, 1]) {
    c.fillStyle = '#050304'; c.beginPath(); c.ellipse(ex * s * 0.33, -s * 0.05, s * 0.2, s * 0.15, ex * 0.25, 0, TAU); c.fill();
    const eg = c.createRadialGradient(ex * s * 0.33, -s * 0.05, 0, ex * s * 0.33, -s * 0.05, s * 0.45); eg.addColorStop(0, J.eye); eg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = eg; c.beginPath(); c.arc(ex * s * 0.33, -s * 0.05, s * 0.45, 0, TAU); c.fill();
    c.fillStyle = '#fff8e8'; c.beginPath(); c.ellipse(ex * s * 0.33, -s * 0.05, s * 0.05, s * 0.07, 0, 0, TAU); c.fill();
  }
  c.restore();
}

// PEEKABOO: an original stitched-up electric zombie critter. Lumpy mustard hide, ragged bat ears, bone spikes,
// glowing red eyes and a cheek-to-cheek jagged grin, with lightning crawling all over him.
function drawPeekaboo(x, y, s, jaw) {
  const c = ctx; s *= 0.7; const jd = jaw * s * 0.5; // he's wide (ears out sideways), so he's drawn a bit smaller than the others
  c.save(); c.translate(x, y + s * 0.15);
  const zap = (x0, y0, x1, y1, w) => { c.beginPath(); c.moveTo(x0, y0); for (let i = 1; i < 6; i++) { const t = i / 6; c.lineTo(x0 + (x1 - x0) * t + (Math.random() - 0.5) * s * 0.25, y0 + (y1 - y0) * t + (Math.random() - 0.5) * s * 0.25); } c.lineTo(x1, y1); c.lineWidth = w; c.stroke(); };
  // glow behind
  const gl = c.createRadialGradient(0, 0, s * 0.3, 0, 0, s * 1.8); gl.addColorStop(0, 'rgba(255,220,80,0.45)'); gl.addColorStop(1, 'rgba(255,200,40,0)'); c.fillStyle = gl; c.beginPath(); c.arc(0, 0, s * 1.8, 0, TAU); c.fill();
  // ragged bat ears, swept out sideways
  for (const sd of [-1, 1]) {
    c.fillStyle = '#3a2210'; c.beginPath(); c.moveTo(sd * s * 0.45, -s * 0.7);
    c.lineTo(sd * s * 1.45, -s * 1.15); c.lineTo(sd * s * 1.2, -s * 0.85); c.lineTo(sd * s * 1.38, -s * 0.62); c.lineTo(sd * s * 1.08, -s * 0.5); c.lineTo(sd * s * 1.18, -s * 0.28); c.lineTo(sd * s * 0.72, -s * 0.2); c.closePath(); c.fill();
    c.fillStyle = '#7a1a14'; c.beginPath(); c.moveTo(sd * s * 0.6, -s * 0.6); c.lineTo(sd * s * 1.2, -s * 0.95); c.lineTo(sd * s * 1.0, -s * 0.5); c.lineTo(sd * s * 0.75, -s * 0.32); c.closePath(); c.fill();
  }
  // bone spikes on the crown
  c.fillStyle = '#e8dcc0'; for (const [sx, h] of [[-0.35, 0.35], [0, 0.45], [0.35, 0.32]]) { c.beginPath(); c.moveTo((sx - 0.08) * s, -s * 0.92); c.lineTo(sx * s, -s * (0.92 + h)); c.lineTo((sx + 0.08) * s, -s * 0.92); c.fill(); }
  // lower jaw (drops when he screams)
  const jg = c.createLinearGradient(0, s * 0.1, 0, s * 0.95 + jd); jg.addColorStop(0, '#9a6424'); jg.addColorStop(1, '#3a200c');
  c.fillStyle = jg; c.beginPath(); c.moveTo(-s * 0.95, s * 0.1); c.quadraticCurveTo(-s * 0.7, s * 0.9 + jd, 0, s * 0.98 + jd); c.quadraticCurveTo(s * 0.7, s * 0.9 + jd, s * 0.95, s * 0.1); c.closePath(); c.fill();
  // mouth hole + tongue
  c.fillStyle = '#2a0204'; c.beginPath(); c.moveTo(-s * 0.85, s * 0.12); c.quadraticCurveTo(0, s * 0.3, s * 0.85, s * 0.12); c.quadraticCurveTo(s * 0.55, s * 0.7 + jd, 0, s * 0.76 + jd); c.quadraticCurveTo(-s * 0.55, s * 0.7 + jd, -s * 0.85, s * 0.12); c.fill();
  c.fillStyle = '#c83a4a'; c.beginPath(); c.ellipse(s * 0.18, s * 0.62 + jd, s * 0.17, s * 0.28 + jd * 0.3, 0.3, 0, TAU); c.fill();
  // bottom teeth: uneven fangs
  c.fillStyle = '#efe6cc'; for (let n = 0; n < 11; n++) { const tx = -s * 0.7 + n * s * 0.14, ty = s * 0.68 + jd - Math.abs(n - 5) * s * 0.05, h = s * (0.12 + (n % 3) * 0.06); c.beginPath(); c.moveTo(tx - s * 0.055, ty); c.lineTo(tx + (n % 2 ? 0.02 : -0.02) * s, ty - h); c.lineTo(tx + s * 0.055, ty); c.fill(); }
  // head: lumpy, wide at the cheeks
  const hg = c.createRadialGradient(-s * 0.3, -s * 0.5, s * 0.1, 0, -s * 0.1, s * 1.2); hg.addColorStop(0, '#e8b85a'); hg.addColorStop(0.55, '#a8702a'); hg.addColorStop(1, '#3a200c');
  c.fillStyle = hg; c.beginPath(); c.moveTo(-s * 1.0, s * 0.15);
  c.bezierCurveTo(-s * 1.15, -s * 0.5, -s * 0.6, -s * 1.0, 0, -s * 0.98); c.bezierCurveTo(s * 0.6, -s * 1.0, s * 1.15, -s * 0.5, s * 1.0, s * 0.15);
  c.quadraticCurveTo(0, s * 0.32, -s * 1.0, s * 0.15); c.fill();
  c.fillStyle = 'rgba(60,30,10,0.4)'; for (const [mx, my, mr] of [[-0.6, -0.4, 0.12], [0.55, -0.55, 0.09], [0.75, -0.1, 0.1], [-0.2, -0.75, 0.07], [-0.8, 0.0, 0.08]]) { c.beginPath(); c.arc(mx * s, my * s, mr * s, 0, TAU); c.fill(); } // rot spots
  // top teeth: a jagged saw from cheek to cheek
  c.fillStyle = '#f4ecd4'; for (let n = 0; n < 13; n++) { const tx = -s * 0.8 + n * s * 0.133, ty = s * 0.17 + Math.sin(n / 12 * Math.PI) * s * 0.1, h = s * (0.14 + ((n * 7) % 3) * 0.05); c.beginPath(); c.moveTo(tx - s * 0.06, ty - s * 0.02); c.lineTo(tx + ((n % 2) ? 0.025 : -0.025) * s, ty + h); c.lineTo(tx + s * 0.06, ty - s * 0.02); c.fill(); }
  // stitched scars: one across the brow, one down the cheek
  const scar = (pts) => { c.strokeStyle = '#4a1a0c'; c.lineWidth = s * 0.05; c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px * s, py * s) : c.moveTo(px * s, py * s)); c.stroke();
    c.strokeStyle = '#1a0a04'; c.lineWidth = s * 0.025; for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; for (let t = 0.2; t < 1; t += 0.3) { const mx = ax + (bx - ax) * t, my = ay + (by - ay) * t, nx = -(by - ay), ny = bx - ax, L = Math.hypot(nx, ny) || 1; c.beginPath(); c.moveTo((mx - nx / L * 0.08) * s, (my - ny / L * 0.08) * s); c.lineTo((mx + nx / L * 0.08) * s, (my + ny / L * 0.08) * s); c.stroke(); } } };
  scar([[-0.15, -0.95], [-0.05, -0.7], [-0.2, -0.5]]); scar([[0.62, -0.32], [0.78, -0.05], [0.7, 0.08]]);
  // heavy brow + glowing red eyes
  c.fillStyle = '#2a1608'; c.beginPath(); c.moveTo(-s * 0.78, -s * 0.5); c.lineTo(-s * 0.06, -s * 0.22); c.lineTo(s * 0.06, -s * 0.22); c.lineTo(s * 0.78, -s * 0.5); c.lineTo(s * 0.7, -s * 0.34); c.lineTo(0, -s * 0.1); c.lineTo(-s * 0.7, -s * 0.34); c.closePath(); c.fill();
  for (const ex of [-1, 1]) {
    c.fillStyle = '#0a0202'; c.beginPath(); c.ellipse(ex * s * 0.36, -s * 0.12, s * 0.2, s * 0.14, ex * 0.35, 0, TAU); c.fill();
    const eg = c.createRadialGradient(ex * s * 0.36, -s * 0.12, 0, ex * s * 0.36, -s * 0.12, s * 0.3); eg.addColorStop(0, '#ff3a1a'); eg.addColorStop(0.35, 'rgba(255,40,20,0.6)'); eg.addColorStop(1, 'rgba(255,0,0,0)');
    c.fillStyle = eg; c.beginPath(); c.arc(ex * s * 0.36, -s * 0.12, s * 0.3, 0, TAU); c.fill();
    c.fillStyle = '#ffe0c0'; c.beginPath(); c.arc(ex * s * 0.34, -s * 0.13, s * 0.05, 0, TAU); c.fill();
  }
  // nostril slits
  c.fillStyle = '#2a1006'; for (const nx of [-1, 1]) { c.beginPath(); c.ellipse(nx * s * 0.07, s * 0.0, s * 0.03, s * 0.05, nx * 0.4, 0, TAU); c.fill(); }
  // lightning crawling over him
  c.strokeStyle = 'rgba(255,250,200,0.95)'; c.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, b2 = a + rand(0.6, 1.6); zap(Math.cos(a) * s * 0.9, Math.sin(a) * s * 0.8, Math.cos(b2) * s * 1.6, Math.sin(b2) * s * 1.4, s * 0.04); }
  c.strokeStyle = 'rgba(255,220,60,0.8)'; zap(-s * 1.3, -s * 1.0, -s * 0.5, -s * 0.6, s * 0.03); zap(s * 1.3, -s * 0.9, s * 0.6, -s * 0.4, s * 0.03);
  c.restore();
}
// screen-space part of the scare: the head lunges out of the machine at the player
function drawScare(cw, ch) {
  const sc = G.scare; if (!sc) return;
  const k = G.time - sc.t0; if (k < 0.3 || k > 1.2) return;
  const sx = OX + (sc.x - W / 2) * SC, sy = OY + (sc.y - 2.8 - H / 2) * SC, big = Math.min(ch * 0.3, cw * 0.62);
  let p; if (k < 0.45) p = (k - 0.3) / 0.15; else if (k < 1.0) p = 1; else p = 1 - (k - 1.0) / 0.2;
  const e = p * p * (3 - 2 * p), s = 0.65 * SC + (big - 0.65 * SC) * e;
  const jx = k > 0.45 && k < 1.0 ? (Math.random() - 0.5) * 18 : 0, jy = k > 0.45 && k < 1.0 ? (Math.random() - 0.5) * 18 : 0;
  const x = sx + (cw / 2 - sx) * e + jx, y = sy + (ch / 2 - big * 0.2 - sy) * e + jy;
  ctx.fillStyle = `rgba(60,0,0,${0.55 * e})`; ctx.fillRect(0, 0, cw, ch);
  const vg = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.2, cw / 2, ch / 2, Math.max(cw, ch) * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${0.85 * e})`); ctx.fillStyle = vg; ctx.fillRect(0, 0, cw, ch);
  const jaw = k > 0.45 ? 0.6 + Math.abs(Math.sin((k - 0.45) * 14)) * 0.6 : 0.4;
  drawJack(x, y, s, jaw, sc.J);
  if (e > 0.8) {
    ctx.save(); ctx.translate(cw / 2 + jx * 0.5, ch * 0.86); ctx.rotate(-0.05);
    const fs = Math.min(cw / (sc.J.say.length * 0.6), 70); ctx.font = `900 ${fs}px Impact, Arial Black, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 8; ctx.strokeStyle = '#000'; ctx.strokeText(sc.J.say, 0, 0); ctx.fillStyle = sc.J.eye; ctx.fillText(sc.J.say, 0, 0);
    ctx.restore();
  }
}

// ---------------- the electrified board ----------------
// current crawls round the rails, and arcs jump between the posts, slings, bumpers and Garf's axle
const ENODES = [[5.75, 26.25], [14.25, 26.25], [5.0, 20.7], [15.0, 20.7], [6.4, 24.5], [13.6, 24.5], [3.3, 15.4], [5.3, 15.4], [7.0, 15.4], [9.0, 15.4], [11.1, 15.4], [13.1, 15.4],
  [ORBIT_L, 11.0], [ORBIT_R, 12.5], [12.9, 9.3], [15.0, 9.4], [13.9, 11.5], [CX, 21.9], [2.7, 13.6], [10.0, 18.5], [15.1, 14.1], [0.4, 20.3], [FW - 0.3, 21.9], [CX, 29.5]];
function updateArcs(dt) {
  G.arcs = (G.arcs || []).filter(a => (a.t -= dt) > 0);
  const rate = G.mode === 'play' ? (G.warpT > 0 || G.balls.some(b => b.volt > 0) ? 9 : 4) : 2.5;
  if (Math.random() < dt * rate && G.arcs.length < 8) {
    const a = pick(ENODES), near = ENODES.filter(n => n !== a && Math.hypot(n[0] - a[0], n[1] - a[1]) < 6.5), b = near.length ? pick(near) : pick(ENODES);
    G.arcs.push({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], t: rand(0.08, 0.2), col: Math.random() < 0.8 ? '#7ad8ff' : '#c8a0ff' });
    if (G.mode === 'play' && Math.random() < 0.35) Snd.noise(0.05, 0.025, 3200, 'highpass');
  }
  // the ball picks up stray current when it rolls close to a node
  if (G.mode === 'play') for (const b of G.balls) {
    if (b.ramp || b.layer || b.held || Math.random() > dt * 2.5) continue;
    const n = ENODES.find(n => Math.hypot(n[0] - b.x, n[1] - b.y) < 2.4);
    if (n) G.arcs.push({ x0: b.x, y0: b.y, x1: n[0], y1: n[1], t: 0.12, col: '#dff4ff' });
  }
}
let EDGE_PATH = null;
function drawElectric() {
  if (!EDGE_PATH) { // the outline of the playfield: top arch, side walls and the inlane guides
    EDGE_PATH = new Path2D();
    for (const w of walls) if (w.draw && !w.gate && !w.sling && w.surf !== 'rubber') { EDGE_PATH.moveTo(w.ax, w.ay); EDGE_PATH.lineTo(w.bx, w.by); }
  }
  const pulse = 0.5 + Math.sin(G.time * 7) * 0.2 + Math.sin(G.time * 23) * 0.1;
  ctx.save(); ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(60,160,255,${0.22 * pulse})`; ctx.lineWidth = 0.55; ctx.stroke(EDGE_PATH);
  ctx.strokeStyle = `rgba(140,220,255,${0.5 * pulse})`; ctx.lineWidth = 0.12; ctx.stroke(EDGE_PATH);
  // packets of current running along the rails
  ctx.setLineDash([0.5, 3.2]); ctx.lineDashOffset = -G.time * 9;
  ctx.strokeStyle = 'rgba(230,250,255,0.85)'; ctx.lineWidth = 0.14; ctx.stroke(EDGE_PATH);
  ctx.setLineDash([]);
  // arcs: a wide glow, a blue core and a white-hot centre, re-jagged every frame
  for (const a of G.arcs || []) {
    const pts = [[a.x0, a.y0]], n = 8;
    for (let i = 1; i < n; i++) { const k = i / n, j = Math.sin(k * Math.PI) * 0.55; pts.push([a.x0 + (a.x1 - a.x0) * k + rand(-j, j), a.y0 + (a.y1 - a.y0) * k + rand(-j, j)]); }
    pts.push([a.x1, a.y1]);
    const line = () => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); };
    line(); ctx.strokeStyle = 'rgba(80,150,255,0.25)'; ctx.lineWidth = 0.45; ctx.stroke();
    line(); ctx.strokeStyle = a.col; ctx.lineWidth = 0.12; ctx.stroke();
    line(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.04; ctx.stroke();
    for (const [x, y] of [[a.x0, a.y0], [a.x1, a.y1]]) { const g = ctx.createRadialGradient(x, y, 0.02, x, y, 0.6); g.addColorStop(0, 'rgba(200,240,255,0.8)'); g.addColorStop(1, 'rgba(80,160,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 0.6, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}
// Garf seen from above, lying on his belly, head pointing along +x. Painted once.
function paintGarfTop() {
  const ppu = 130, Wd = 4.8, Hd = 3.0, c = document.createElement('canvas');
  c.width = Wd * ppu; c.height = Hd * ppu; c.ww = Wd; c.hh = Hd;
  const x = c.getContext('2d'); x.scale(ppu, ppu); x.translate(Wd / 2, Hd / 2); x.lineJoin = 'round'; x.lineCap = 'round';
  const O = '#0c0c08', fs = (fill, lw = 0.05) => { x.fillStyle = fill; x.fill(); x.strokeStyle = O; x.lineWidth = lw; x.stroke(); };
  // slime puddle
  x.fillStyle = 'rgba(93,255,58,0.16)'; x.beginPath(); x.ellipse(-0.1, 0, 1.75, 1.25, 0, 0, TAU); x.fill();
  // hind flippers fanned out behind him
  for (const sd of [-1, 1]) {
    x.beginPath(); x.moveTo(-1.05, sd * 0.25); x.bezierCurveTo(-1.5, sd * 0.35, -1.85, sd * 0.75, -1.7, sd * 0.95); x.bezierCurveTo(-1.5, sd * 0.85, -1.3, sd * 0.6, -1.0, sd * 0.5); x.closePath(); fs('#3a3524');
    x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = 0.025; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-1.1, sd * 0.38); x.lineTo(-1.6 + i * 0.08, sd * (0.6 + i * 0.13)); x.stroke(); }
  }
  // front flippers splayed out to the sides
  for (const sd of [-1, 1]) {
    x.beginPath(); x.moveTo(0.45, sd * 0.75); x.bezierCurveTo(0.35, sd * 1.25, 0.0, sd * 1.45, -0.25, sd * 1.4); x.bezierCurveTo(-0.15, sd * 1.15, 0.0, sd * 0.9, 0.05, sd * 0.78); x.closePath(); fs('#4a4430');
    x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 0.025; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(0.25, sd * 0.85); x.lineTo(0.0 - i * 0.1, sd * (1.2 + i * 0.06)); x.stroke(); }
  }
  // the big back
  x.beginPath(); x.moveTo(0.6, -0.8); x.bezierCurveTo(-0.2, -1.05, -1.2, -0.8, -1.3, 0); x.bezierCurveTo(-1.2, 0.8, -0.2, 1.05, 0.6, 0.8); x.bezierCurveTo(0.9, 0.5, 0.9, -0.5, 0.6, -0.8); x.closePath();
  const bg = x.createRadialGradient(-0.35, -0.3, 0.1, -0.15, 0, 1.25); bg.addColorStop(0, '#9a8c62'); bg.addColorStop(0.45, '#5e5438'); bg.addColorStop(0.9, '#2a2618'); bg.addColorStop(1, '#1f4416');
  fs(bg, 0.06);
  // fat rolls across the back
  x.strokeStyle = 'rgba(10,10,6,0.55)'; x.lineWidth = 0.035;
  // wrinkly neck folds and a soft sheen along the spine
  for (const rx of [0.35, 0.48]) { x.beginPath(); x.arc(rx - 0.9, 0, 0.95, -0.55, 0.55); x.stroke(); }
  { const sh = x.createLinearGradient(-1.1, -0.3, 0.5, -0.3); sh.addColorStop(0, 'rgba(255,240,200,0)'); sh.addColorStop(0.5, 'rgba(255,240,200,0.18)'); sh.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = sh; x.beginPath(); x.ellipse(-0.3, -0.25, 0.85, 0.22, 0, 0, TAU); x.fill(); }
  // a chain slung across his back
  x.save(); const cp = []; for (let t = 0; t <= 1.0001; t += 0.06) cp.push([-0.75 + t * 1.25, -0.8 + t * 1.6 + Math.sin(t * Math.PI) * 0.12]);
  cp.forEach(([px, py], i) => { x.beginPath(); x.ellipse(px, py, 0.075, i % 2 ? 0.04 : 0.02, 1.0, 0, TAU); x.strokeStyle = O; x.lineWidth = 0.04; x.stroke(); x.strokeStyle = i % 2 ? '#9aa0a6' : '#5a5f66'; x.lineWidth = 0.02; x.stroke(); });
  x.restore();
  // toxic slime blobs
  for (const [sx, sy, sr] of [[-0.6, 0.35, 0.12], [-0.2, -0.5, 0.09], [0.2, 0.4, 0.07], [-0.95, -0.2, 0.06]]) { x.fillStyle = 'rgba(93,255,58,0.85)'; x.beginPath(); x.arc(sx, sy, sr, 0, TAU); x.fill(); x.fillStyle = 'rgba(230,255,200,0.7)'; x.beginPath(); x.arc(sx - sr * 0.3, sy - sr * 0.3, sr * 0.3, 0, TAU); x.fill(); }
  // head
  x.beginPath(); x.ellipse(0.95, 0, 0.68, 0.66, 0, 0, TAU);
  const hg = x.createRadialGradient(0.8, -0.2, 0.05, 0.95, 0, 0.7); hg.addColorStop(0, '#a89a6e'); hg.addColorStop(1, '#4a4230'); fs(hg, 0.05);
  // long tusks, pointing forward at whoever he is glaring at
  for (const sd of [-1, 1]) {
    x.beginPath(); x.moveTo(1.4, sd * 0.12); x.quadraticCurveTo(1.85, sd * 0.16, 2.25, sd * 0.34); x.quadraticCurveTo(1.85, sd * 0.33, 1.4, sd * 0.3); x.closePath(); fs('#f4ead0', 0.04);
    x.strokeStyle = 'rgba(140,110,60,0.5)'; x.lineWidth = 0.015; x.beginPath(); x.moveTo(1.55, sd * 0.22); x.lineTo(2.05, sd * 0.31); x.stroke();
  }
  // bushy moustache muzzle
  x.beginPath(); x.moveTo(1.15, 0); x.bezierCurveTo(1.2, -0.42, 1.62, -0.42, 1.6, -0.08); x.quadraticCurveTo(1.58, 0, 1.6, 0.08); x.bezierCurveTo(1.62, 0.42, 1.2, 0.42, 1.15, 0); x.closePath(); fs('#c8b88a', 0.04);
  x.fillStyle = '#3a3220'; for (let i = 0; i < 10; i++) { const sd = i % 2 ? 1 : -1, k = Math.floor(i / 2); x.beginPath(); x.arc(1.3 + (k % 3) * 0.09, sd * (0.12 + Math.floor(k / 3) * 0.1 + (k % 3) * 0.02), 0.02, 0, TAU); x.fill(); }
  x.strokeStyle = 'rgba(240,235,210,0.85)'; x.lineWidth = 0.014;
  for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(1.45, sd * (0.25 + i * 0.03)); x.quadraticCurveTo(1.65, sd * (0.5 + i * 0.08), 1.55, sd * (0.68 + i * 0.1)); x.stroke(); }
  // grumpy eyes
  for (const sd of [-1, 1]) {
    x.beginPath(); x.ellipse(0.88, sd * 0.32, 0.14, 0.11, 0, 0, TAU); fs('#f0e870', 0.035);
    x.fillStyle = '#0a0a06'; x.beginPath(); x.arc(0.94, sd * 0.31, 0.06, 0, TAU); x.fill();
    x.strokeStyle = '#1a1408'; x.lineWidth = 0.07; x.beginPath(); x.moveTo(0.72, sd * 0.48); x.lineTo(1.02, sd * 0.24); x.stroke();
  }
  return c;
}

// ---------------- SKY ARENA video: plays full screen when Rowblex lands on the top level ----------------
function playSkyVideo() {
  const box = $('vid'), v = $('skyVid');
  if (!box || !v || G.vid || G.mode !== 'play') return;
  if (v.error || v.readyState < 3) return; // not loaded well enough to play smoothly: skip it, keep playing
  G.vid = true; Snd.quiet = true; G.vidStart = performance.now();
  $('vidSkip').classList.add('hide'); clearTimeout(G.vidSkipT); G.vidSkipT = setTimeout(() => $('vidSkip').classList.remove('hide'), 3000);
  for (const k in keys) keys[k] = false; touchSide.clear(); for (const f of flippers) f.on = false; UPF.on = false; G.plunging = false;
  box.classList.remove('hide');
  v.currentTime = 0; v.muted = false; v.volume = Math.max(0.2, SET.sfx / 100);
  const fail = () => endSkyVideo();
  const pr = v.play(); if (pr && pr.catch) pr.catch(() => { v.muted = true; v.play().catch(fail); });
  // lag watchdog: if the picture stops moving for half a second, or it runs long, drop straight back into the game
  let lastT = -1, stuck = 0;
  clearInterval(G.vidWatch);
  G.vidWatch = setInterval(() => {
    if (!G.vid) { clearInterval(G.vidWatch); return; }
    if (v.currentTime === lastT) stuck += 100; else { stuck = 0; lastT = v.currentTime; }
    if (stuck >= (v.currentTime > 0 ? 500 : 1200) || performance.now() - G.vidStart > 12500) endSkyVideo(); // a little longer to get going
  }, 100);
}
function endSkyVideo() {
  const box = $('vid'), v = $('skyVid');
  if (!G.vid) return;
  G.vid = false; Snd.quiet = false; clearInterval(G.vidWatch);
  if (v) v.pause(); if (box) box.classList.add('hide');
  last = performance.now();
}
// ---------------- flyby: a robot-skeleton Santa and his metal reindeer cross the sky now and then ----------------
function updateSleigh(dt) {
  if (G.sleigh) { const s = G.sleigh; s.x += s.dir * 5.2 * dt; s.t += dt; if (s.x < -9 || s.x > W + 9) G.sleigh = null; return; }
  G.sleighT = (G.sleighT ?? 33) - dt;
  if (G.sleighT <= 0) {
    G.sleighT = 33; // every 33 seconds, on the dot
    const dir = Math.random() < 0.5 ? 1 : -1;
    G.sleigh = { dir, x: dir > 0 ? -8 : W + 8, y: rand(2.5, 12), t: 0 };
    if (G.mode === 'play') { // distant, warped sleigh bells and a low HO HO HO
      for (let i = 0; i < 6; i++) setTimeout(() => Snd.tone(2100 + (i % 2) * 380, 0.06, 'triangle', 0.018, 1700), i * 110);
      setTimeout(() => { for (let i = 0; i < 3; i++) setTimeout(() => Snd.tone(85, 0.22, 'sawtooth', 0.04, 60), i * 260); }, 700);
    }
  }
}
function drawSleigh() {
  const s = G.sleigh; if (!s) return;
  const t = s.t, y0 = s.y + Math.sin(t * 2.2) * 0.4;
  ctx.save(); ctx.translate(s.x, y0); ctx.scale(s.dir * 0.62, 0.62); // small: they are far away
  // spark trail
  for (let i = 0; i < 6; i++) { const k = (t * 3 + i * 0.17) % 1; ctx.fillStyle = `rgba(255,${120 + i * 15},40,${0.6 * (1 - k)})`; ctx.beginPath(); ctx.arc(-1.4 - k * 3.5, 0.5 + Math.sin(i * 3 + t * 9) * 0.25, 0.09 * (1 - k) + 0.03, 0, TAU); ctx.fill(); }
  // reins
  ctx.strokeStyle = '#7a1010'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(0.3, -0.2); ctx.lineTo(4.4, -0.35); ctx.stroke();
  // two pairs of skeletal reindeer, legs galloping
  for (let r = 0; r < 4; r++) {
    const rx = 1.7 + Math.floor(r / 2) * 1.5 + (r % 2) * 0.25, ry = -0.35 + (r % 2) * 0.22, ph = t * 12 + r;
    ctx.save(); ctx.translate(rx, ry + Math.sin(ph) * 0.06);
    ctx.strokeStyle = '#b8c0c8'; ctx.lineWidth = 0.07; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-0.4, 0); ctx.lineTo(0.35, -0.05); ctx.stroke(); // spine
    ctx.lineWidth = 0.035; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(-0.25 + k * 0.16, 0.05, 0.11, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke(); } // ribs
    ctx.lineWidth = 0.05; for (const lx of [-0.35, 0.3]) { const a = Math.sin(ph + lx * 4) * 0.6; ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx + Math.sin(a) * 0.35, 0.38); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0.35, -0.05); ctx.lineTo(0.5, -0.3); ctx.stroke(); // neck
    ctx.fillStyle = '#c8d0d8'; ctx.beginPath(); ctx.ellipse(0.6, -0.33, 0.16, 0.09, 0.3, 0, TAU); ctx.fill(); // skull
    ctx.fillStyle = '#ff2a1a'; ctx.beginPath(); ctx.arc(0.62, -0.36, 0.035, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#8a929c'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(0.52, -0.4); ctx.lineTo(0.42, -0.65); ctx.lineTo(0.32, -0.7); ctx.moveTo(0.42, -0.65); ctx.lineTo(0.5, -0.78); ctx.moveTo(0.58, -0.41); ctx.lineTo(0.62, -0.68); ctx.lineTo(0.72, -0.76); ctx.stroke(); // antlers
    if (r === 3) { const gl = ctx.createRadialGradient(0.74, -0.32, 0.01, 0.74, -0.32, 0.25); gl.addColorStop(0, 'rgba(255,40,20,0.95)'); gl.addColorStop(1, 'rgba(255,0,0,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0.74, -0.32, 0.25, 0, TAU); ctx.fill(); } // the lead one's red nose
    ctx.restore();
  }
  // the sleigh: black iron with red runners
  ctx.fillStyle = '#1a1416'; ctx.beginPath(); ctx.moveTo(-1.2, -0.3); ctx.lineTo(0.5, -0.25); ctx.quadraticCurveTo(0.75, 0.15, 0.4, 0.35); ctx.lineTo(-1.1, 0.35); ctx.quadraticCurveTo(-1.45, 0.0, -1.2, -0.3); ctx.fill();
  ctx.strokeStyle = '#c02a1a'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(-1.3, 0.55); ctx.lineTo(0.55, 0.55); ctx.quadraticCurveTo(0.85, 0.55, 0.8, 0.3); ctx.stroke();
  ctx.lineWidth = 0.04; for (const sx of [-0.9, 0.2]) { ctx.beginPath(); ctx.moveTo(sx, 0.35); ctx.lineTo(sx, 0.55); ctx.stroke(); }
  // the loot sack
  ctx.fillStyle = '#4a3a2a'; ctx.beginPath(); ctx.ellipse(-0.85, -0.45, 0.35, 0.3, 0, 0, TAU); ctx.fill();
  // robot-skeleton Santa: tattered red coat, chrome skull, glowing red eyes, hat
  ctx.fillStyle = '#8a1410'; ctx.beginPath(); ctx.moveTo(-0.35, -0.25); ctx.lineTo(0.15, -0.25); ctx.lineTo(0.1, -0.75); ctx.lineTo(-0.3, -0.75); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#b8c0c8'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(0.05, -0.6); ctx.lineTo(0.35, -0.45); ctx.lineTo(0.5, -0.35); ctx.stroke(); // bony arm holding the reins
  const sk = ctx.createRadialGradient(-0.12, -0.98, 0.02, -0.08, -0.92, 0.22); sk.addColorStop(0, '#ffffff'); sk.addColorStop(1, '#6a727c');
  ctx.fillStyle = sk; ctx.beginPath(); ctx.ellipse(-0.08, -0.93, 0.19, 0.2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8e4dc'; ctx.beginPath(); ctx.moveTo(-0.22, -0.82); ctx.lineTo(0.08, -0.82); ctx.lineTo(-0.02, -0.66); ctx.lineTo(-0.16, -0.66); ctx.closePath(); ctx.fill(); // ragged beard
  ctx.fillStyle = '#0a0606'; ctx.fillRect(-0.16, -0.84, 0.22, 0.04); // steel jaw line
  const blink = Math.sin(t * 6) > -0.9;
  for (const ex of [-0.13, 0.0]) { ctx.fillStyle = '#050304'; ctx.beginPath(); ctx.arc(ex, -0.95, 0.045, 0, TAU); ctx.fill(); if (blink) { const gl = ctx.createRadialGradient(ex, -0.95, 0, ex, -0.95, 0.16); gl.addColorStop(0, 'rgba(255,40,20,1)'); gl.addColorStop(1, 'rgba(255,0,0,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(ex, -0.95, 0.16, 0, TAU); ctx.fill(); } }
  ctx.fillStyle = '#b01a12'; ctx.beginPath(); ctx.moveTo(-0.3, -1.05); ctx.quadraticCurveTo(-0.05, -1.45, 0.3, -1.3); ctx.lineTo(0.12, -1.06); ctx.closePath(); ctx.fill(); // hat
  ctx.fillStyle = '#f0ece4'; ctx.fillRect(-0.32, -1.1, 0.48, 0.08); ctx.beginPath(); ctx.arc(0.32, -1.3, 0.07, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------------- the flipper robot overheats as you run out of balls ----------------
// 2 balls left: it starts steaming. Last ball: smoke pours out of its brain, the dome glows red, sparks fly off its thumbs,
// and now and then a thumb twitches (always called out first, and a twitch only ever flips, it never locks a flipper).
const BRAIN = { x: CX, y: 29.0 };
function heatLevel() { return G.mode !== 'play' ? 0 : G.ballsLeft >= 3 ? 0 : G.ballsLeft === 2 ? 1 : 2; }
function updateHeat(dt) {
  const h = heatLevel();
  if (h !== G.heatShown) {
    if (h === 2) { banner('RUNNING OUT OF CONTEXT!', '#ff5a3a', 'Last ball. The bot\'s brain is cooking.', 2.4); Snd.alarm(); }
    else if (h === 1 && G.heatShown === 0) popText(CX, 27, 'CONTEXT 80% FULL', '#ffb04a', true);
    G.heatShown = h; G.twitchT = rand(10, 16);
  }
  if (!h) return;
  // smoke from the brain
  const rate = h === 2 ? 22 : 5;
  if (G.parts.length < 470 && Math.random() < dt * rate) {
    G.parts.push({ x: BRAIN.x + rand(-0.6, 0.6), y: BRAIN.y + rand(-0.3, 0.2), vx: rand(-2.6, 2.6), vy: -rand(1.2, 2.6), life: h === 2 ? 1.5 : 1.1, max: h === 2 ? 1.5 : 1.1, col: pick(h === 2 ? ['#3a3a3a', '#555', '#2a2a2a', '#6a6a6a'] : ['#8a8a8a', '#aaa']), size: rand(0.25, 0.5) * (h === 2 ? 1.2 : 1), type: 'cloud' });
  }
  if (h === 2) {
    if (Math.random() < dt * 4) for (const f of flippers.slice(0, 2)) G.parts.push({ x: f.px + rand(-0.3, 0.3), y: f.py + rand(-0.3, 0.3), vx: rand(-5, 5), vy: rand(-7, -1), life: 0.35, max: 0.35, col: pick(['#ffb04a', '#ffe27a', '#ff5a3a']), size: 0.08, type: 'spark' });
    if (Math.random() < dt * 0.25) Snd.noise(0.5, 0.035, 5000, 'highpass'); // steam hiss
    if (Math.random() < dt * 0.12) { Snd.tone(1200, 0.08, 'square', 0.02); setTimeout(() => Snd.tone(900, 0.08, 'square', 0.02), 120); }
    // thumb twitch: warned, then one flipper flicks by itself for a moment
    G.twitchT -= dt;
    if (G.twitchT <= 1.0 && !G.twitchWarned) { G.twitchWarned = true; G.twitchSide = Math.random() < 0.5 ? 0 : 1; popText(G.twitchSide ? 14 : 6, 24.5, 'THUMB TWITCH!', '#ff5a3a', true); Snd.spark(); }
    if (G.twitchT <= 0) { G.twitchT = rand(12, 18); G.twitchWarned = false; G.twitchOn = 0.16; sfx.flip(); burst(flippers[G.twitchSide].px, flippers[G.twitchSide].py, 12, '#ffb04a', 7, 0.1, 0.4); }
  }
  G.twitchOn = Math.max(0, (G.twitchOn || 0) - dt);
}
function drawHeat() {
  const h = heatLevel(); if (!h) return;
  const k = h === 2 ? 0.55 + Math.sin(G.time * 9) * 0.25 : 0.22 + Math.sin(G.time * 3) * 0.08;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const gl = ctx.createRadialGradient(BRAIN.x, BRAIN.y + 0.6, 0.3, BRAIN.x, BRAIN.y + 0.6, h === 2 ? 3.4 : 2.4);
  gl.addColorStop(0, `rgba(255,${h === 2 ? 50 : 120},20,${k})`); gl.addColorStop(1, 'rgba(255,40,0,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(BRAIN.x, BRAIN.y + 0.6, h === 2 ? 3.4 : 2.4, 0, TAU); ctx.fill();
  if (h === 2) for (const f of flippers.slice(0, 2)) { // red-hot thumb joints
    const g2 = ctx.createRadialGradient(f.px, f.py, 0.1, f.px, f.py, 1.3); g2.addColorStop(0, `rgba(255,90,20,${k * 0.8})`); g2.addColorStop(1, 'rgba(255,40,0,0)');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(f.px, f.py, 1.3, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// ---------------- TOKENBALL extras: hallucinations, token bursts and the NFT rug pull ----------------
// token burst: little "tok" chips that spray out of a jackpot
function tokenBurst(x, y, n) {
  for (let i = 0; i < n && G.parts.length < 480; i++) {
    const a = Math.random() * TAU, sp = rand(4, 13);
    G.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4, life: rand(0.7, 1.2), max: 1.2, col: pick(['#7ad8ff', '#bfe8ff', '#c8a0ff', '#7dff6a']), size: 0.3, type: 'tok', txt: pick(['tok', '</s>', '0x', 'AI', '∑', '{ }']) });
  }
}
// HALLUCINATION: the robot starts seeing balls that aren't there. Decoys bounce round with flames but score nothing.
function hallucinate() {
  if (G.mode !== 'play' || G.fakes && G.fakes.length) return;
  const real = G.balls.find(b => !b.ramp && !b.layer && b.x < FW) ; if (!real) return;
  G.fakes = [];
  for (let i = 0; i < 3; i++) G.fakes.push({ x: real.x + rand(-1, 1), y: real.y + rand(-1, 1), vx: real.vx + rand(-12, 12), vy: real.vy - rand(4, 12), life: 8, trail: [], rot: 0, spin: 0, volt: 0, fart: 0, hurt: 0, ramp: null, layer: null, fake: true });
  banner('HALLUCINATING!', '#c8a0ff', 'The bot sees 4 balls. Only one is real.', 2.2);
  Snd.warp();
}
function stepFake(f, dt) {
  f.vy += G.gy * dt; f.vx += G.gx * dt;
  const sp = Math.hypot(f.vx, f.vy); if (sp > 45) { f.vx *= 45 / sp; f.vy *= 45 / sp; }
  f.x += f.vx * dt; f.y += f.vy * dt;
  for (const w of walls) { if (w.oneway && f.x > w.ax) continue; const t = closestT(f.x, f.y, w.ax, w.ay, w.bx, w.by); resolve(f, w.ax + (w.bx - w.ax) * t, w.ay + (w.by - w.ay) * t, BR + w.t, 0.5, w.kick * 0.6); }
  for (const fl of flippers) {
    const [dx, dy] = flipDir(fl), tx = fl.px + dx * fl.len, ty = fl.py + dy * fl.len, t = closestT(f.x, f.y, fl.px, fl.py, tx, ty);
    const cx = fl.px + (tx - fl.px) * t, cy = fl.py + (ty - fl.py) * t, r0 = fl.r0 ?? FR0, r1 = fl.r1 ?? FR1, w = fl.side < 0 ? fl.angV : -fl.angV;
    resolve(f, cx, cy, BR + r0 + (r1 - r0) * t, Math.abs(fl.angV) > 1 ? 0.55 : 0.2, 0, -w * (cy - fl.py), w * (cx - fl.px));
  }
  for (const p of G.bumpers) resolve(f, p.x, p.y, BR + p.r, 0.5, 10);
}
function updateFakes(sdt, dt) {
  if (!G.fakes || !G.fakes.length) return;
  const N = 6, h = sdt / N;
  for (const f of G.fakes) { for (let i = 0; i < N; i++) stepFake(f, h); f.life -= dt; f.trail.push([f.x, f.y]); if (f.trail.length > 10) f.trail.shift(); f.rot += f.vx * sdt; }
  const gone = G.fakes.filter(f => f.life <= 0 || f.y > DRAIN_Y || f.x > FW + 0.3);
  for (const f of gone) { burst(f.x, f.y, 10, '#c8a0ff', 6, 0.12, 0.4); popText(f.x, Math.min(f.y, 29) - 1, 'NOT REAL', '#c8a0ff'); }
  G.fakes = G.fakes.filter(f => !gone.includes(f));
}
// the NFT: an ugly pixel critter in a gold frame with a price that only goes one way. Hit it to sell before the rug pull.
const NFT_NAMES = ['SAD PIXEL BLOB', 'CRYPTO GOBLIN', 'LASER-EYED POTATO', 'GRUMPY JPEG FROG', 'DIAMOND-HAND HAMSTER'];
function paintNFT(seed) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d');
  const bg = pick(['#ff9ad0', '#9ad0ff', '#d0ff9a', '#ffd09a']), body = pick(['#7a5a3a', '#5a8a3a', '#8a3a7a', '#3a6a8a']);
  x.fillStyle = bg; x.fillRect(0, 0, 8, 8);
  for (let yy = 1; yy < 8; yy++) for (let xx = 0; xx < 4; xx++) if (rnd() < (yy > 1 && xx > 0 ? 0.85 : 0.35)) { x.fillStyle = body; x.fillRect(xx + 0, yy, 1, 1); x.fillRect(7 - xx, yy, 1, 1); }
  x.fillStyle = '#fff'; x.fillRect(2, 3, 1, 1); x.fillRect(5, 3, 1, 1); x.fillStyle = rnd() < 0.5 ? '#ff2020' : '#000'; x.fillRect(2, 3, 1, 1); x.fillRect(5, 3, 1, 1); // laser eyes, obviously
  x.fillStyle = '#000'; x.fillRect(3, 5, 2, 1); x.fillStyle = rnd() < 0.5 ? '#ffd24a' : '#3a3a3a'; x.fillRect(2, 0, 4, 1); // crown or cap
  return c;
}
function spawnNFT() {
  if (G.mode !== 'play' || G.nft) return;
  const n = (G.nftN = (G.nftN || 0) + 1);
  const spot = pick([[7.0, 20.9], [13.0, 20.9], [10, 12.6], [3.2, 22.6]]);
  G.nft = { x: spot[0], y: spot[1], t: 0, dur: 12, price: 2400000, img: paintNFT(1000 + n * 7919), name: pick(NFT_NAMES) + ' #' + Math.floor(rand(100, 9999)), hit: false };
  banner('NFT DROP!', '#ff9ad0', 'Hit it to SELL before the price hits $0', 2.2);
  Snd.pickup(); Snd.tone(1300, 0.2, 'square', 0.04, 2400);
}
function updateNFT(sdt) {
  const n = G.nft; if (!n) return;
  n.t += sdt;
  n.price = Math.max(0, 2400000 * Math.pow(1 - n.t / n.dur, 2.2)) * (1 + Math.sin(n.t * 7) * 0.04);
  if (!n.hit) for (const b of G.balls) {
    if (b.ramp || b.layer || b.held || Math.abs(b.x - n.x) > 1.0 + BR || Math.abs(b.y - n.y) > 1.0 + BR) continue;
    n.hit = true; const v = Math.round(n.price / 40);
    addScore(5000 + v, n.x, n.y - 1.4, '#ff9ad0'); popText(n.x, n.y - 2.6, n.t < 3 ? 'SOLD AT THE TOP!' : 'PAPER HANDS!', '#ff9ad0', true);
    tokenBurst(n.x, n.y, 18); Snd.catch(); Snd.pickup(); b.vy = -Math.abs(b.vy) - 6; hitChain(); shotCombo('NFT', n.x, n.y);
    G.nft = null; return;
  }
  if (n.t >= n.dur) { // RUG PULL: price 0, a rug yanks out from under the table and the whole thing lurches sideways
    G.nft = null;
    banner('RUG PULLED!', '#ff5a3a', 'Your NFT is now worth $0. The devs are on a yacht.', 2.6);
    market(-0.55, 'CRASH!'); G.rug = { t: 0, dir: Math.random() < 0.5 ? -1 : 1 }; G.tiltT = 1.2; G.tiltDir = G.rug.dir; shake(1.0);
    Snd.roar(); Snd.tone(600, 0.9, 'sawtooth', 0.06, 60);
  }
}
function drawNFT() {
  const n = G.nft;
  if (n) {
    const pop = Math.min(1, n.t * 4), crash = n.t / n.dur, wob = Math.sin(G.time * 30) * crash * 0.08;
    ctx.save(); ctx.translate(n.x + wob, n.y); ctx.scale(pop, pop); ctx.rotate(wob);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(-0.95, -0.85, 2.0, 2.0);
    ctx.fillStyle = '#d4a63a'; ctx.fillRect(-1.05, -1.05, 2.1, 2.1); ctx.fillStyle = '#7a5a14'; ctx.fillRect(-0.92, -0.92, 1.84, 1.84);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(n.img, -0.85, -0.85, 1.7, 1.7); ctx.imageSmoothingEnabled = true;
    if (crash > 0.5) { ctx.strokeStyle = `rgba(255,40,20,${crash})`; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.moveTo(-0.9, -0.9); ctx.lineTo(0.9, 0.9); ctx.moveTo(0.9, -0.9); ctx.lineTo(-0.9, 0.9); ctx.stroke(); }
    ctx.restore();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 0.42px Impact, sans-serif'; ctx.lineWidth = 0.1; ctx.strokeStyle = '#000';
    const pt = '$' + Math.round(n.price).toLocaleString(); ctx.strokeText(pt, n.x, n.y + 1.45); ctx.fillStyle = crash > 0.6 ? '#ff5a3a' : '#7dff6a'; ctx.fillText(pt, n.x, n.y + 1.45);
    ctx.font = 'bold 0.3px Trebuchet MS'; ctx.strokeText(n.name, n.x, n.y - 1.4); ctx.fillStyle = '#ff9ad0'; ctx.fillText(n.name, n.x, n.y - 1.4);
    ctx.fillStyle = crash > 0.6 ? '#ff5a3a' : '#ffd24a'; ctx.fillText('▼ ' + Math.round(crash * 100) + '%', n.x, n.y + 1.95);
  }
  const r = G.rug;
  if (r) { // the rug whipping out from under the table
    r.t += 1 / 60; if (r.t > 1.2) { G.rug = null; return; }
    const k = r.t / 1.2, x0 = CX + r.dir * k * 26;
    ctx.save(); ctx.globalAlpha = 0.85; ctx.translate(x0, 32); ctx.rotate(r.dir * 0.08); // low down, under the flippers, so it never hides the ball for long
    ctx.fillStyle = '#8a1a2a'; ctx.fillRect(-9, -3, 18, 6);
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 0.25; ctx.strokeRect(-8.5, -2.5, 17, 5);
    ctx.fillStyle = '#2a5ac0'; for (let i = -7; i <= 7; i += 2.3) { ctx.beginPath(); ctx.moveTo(i, -1.5); ctx.lineTo(i + 1, 0); ctx.lineTo(i, 1.5); ctx.lineTo(i - 1, 0); ctx.fill(); }
    ctx.fillStyle = '#f0e0c0'; for (let i = -9; i < 9; i += 0.5) { ctx.fillRect(i, -3.5, 0.12, 0.5); ctx.fillRect(i, 3, 0.12, 0.5); }
    ctx.font = '900 1.3px Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffd24a'; ctx.fillText('RUG', 0, 0.1);
    ctx.restore();
  }
}

// ---------------- SUBSCRIPTION TIERS ----------------
// mid-game the bot's plan lapses: the main flippers drop to FREE TIER (short, slow and laggy) until Rowblex hits UPGRADE
const FLIP_LEN = 3.85, FREE_LEN = 2.75, FREE_LAG = 0.14;
const UPG_SPOTS = [[10, 12.6], [7.0, 20.9], [13.0, 20.9]];
function freeTier() {
  if (G.mode !== 'play' || G.freeT > 0) return;
  const spots = UPG_SPOTS.filter(q => !G.nft || Math.hypot(q[0] - G.nft.x, q[1] - G.nft.y) > 2.5);
  const q = pick(spots);
  G.freeT = 14; G.upg = { x: q[0], y: q[1], t: 0 }; G.lagQ = [];
  banner('FREE TIER!', '#b8c8e0', 'Plan expired. Flippers downgraded. Hit UPGRADE!', 2.4);
  Snd.tone(330, 0.25, 'square', 0.05, 160); Snd.alarm();
}
function updateFreeTier(sdt) {
  const want = G.freeT > 0 ? FREE_LEN : FLIP_LEN;
  for (const f of [flippers[0], flippers[1]]) f.len += (want - f.len) * Math.min(1, sdt * 6);
  if (!(G.freeT > 0)) return;
  const u = G.upg; u.t += sdt;
  for (const b of G.balls) {
    if (b.ramp || b.layer || b.held || Math.abs(b.x - u.x) > 1.2 + BR || Math.abs(b.y - u.y) > 0.75 + BR) continue;
    G.freeT = 0; G.upg = null;
    addScore(20000, u.x, u.y - 1.4, '#ffd24a'); banner('PREMIUM UNLOCKED!', '#ffd24a', 'Full-size flippers are back. Card charged.', 2.0);
    tokenBurst(u.x, u.y, 22); Snd.oneUp(); b.vy = -Math.abs(b.vy) - 5; hitChain(); shotCombo('UPGRADE', u.x, u.y);
    return;
  }
  if ((G.freeT -= sdt) <= 0) { G.freeT = 0; G.upg = null; banner('FREE TRIAL ENDED', '#b8c8e0', 'Auto-renewed to Premium. Billed $200/mo.', 1.8); Snd.pickup(); }
}
function drawUpgrade() {
  const u = G.upg; if (!u) return;
  const pop = Math.min(1, u.t * 4), pulse = 1 + Math.sin(G.time * 8) * 0.05, hurry = G.freeT < 4 && Math.sin(G.time * 20) > 0;
  ctx.save(); ctx.translate(u.x, u.y); ctx.scale(pop * pulse, pop * pulse);
  ctx.fillStyle = 'rgba(255,210,74,0.25)'; ctx.beginPath(); ctx.roundRect(-1.55, -0.95, 3.1, 1.9, 0.5); ctx.fill();
  const g = ctx.createLinearGradient(0, -0.75, 0, 0.75); g.addColorStop(0, '#fff2a8'); g.addColorStop(0.5, '#ffc21a'); g.addColorStop(1, '#c07a0a');
  ctx.fillStyle = '#1a1000'; ctx.beginPath(); ctx.roundRect(-1.35, -0.78, 2.7, 1.56, 0.4); ctx.fill();
  ctx.fillStyle = hurry ? '#ff7a3a' : g; ctx.beginPath(); ctx.roundRect(-1.25, -0.68, 2.5, 1.36, 0.34); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#2a1600';
  ctx.font = '900 0.5px Impact, sans-serif'; ctx.fillText('UPGRADE', 0, -0.16);
  ctx.font = 'bold 0.28px Trebuchet MS'; ctx.fillText('$19.99/mo', 0, 0.34);
  ctx.restore();
  // a FREE TIER sticker on each shrunken thumb
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 0.46px Trebuchet MS';
  for (const f of [flippers[0], flippers[1]]) {
    const x = f.px + (f.side < 0 ? 1.4 : -1.4), y = f.py + 1.35;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x - 1.25, y - 0.32, 2.5, 0.64);
    ctx.fillStyle = '#b8c8e0'; ctx.fillText('FREE TIER', x, y + 0.02);
  }
}

// ---------------- THE ALGORITHM ----------------
// a giant eye opens over the table. It learns where Rowblex was just shot and drops two RECOMMENDED FOR YOU bumpers into that lane.
// Shots up the side it ISN'T watching pay big, and three of them break it.
const AD_Y = 18.7; // the recommended bumpers drop in just below the ramp mouths, where the whole lane is visible
function algorithm() {
  if (G.mode !== 'play' || G.algo) return;
  G.algo = { t: 0, dur: 20, lookX: CX, nextX: null, learnT: 0, broke: 0, open: 0 };
  for (const dx of [-0.95, 0.95]) G.temps.push({ kind: 'ad', x: CX + dx, y: AD_Y, r: 0.55, vx: 0, vy: 0, life: 21, kick: 7, col: '#ff4ad0', hitCd: 0, flash: 0, score: 100 });
  banner('THE ALGORITHM', '#ff4ad0', "It learns where you aim. Shoot where it isn't looking!", 2.6);
  Snd.warp(); Snd.tone(110, 0.8, 'sawtooth', 0.05, 55);
}
function updateAlgo(sdt) {
  const A = G.algo; if (!A) return;
  const live = A.t < A.dur;
  // the two ads glide to sit across the lane it's watching
  const ads = G.temps.filter(t => t.kind === 'ad');
  ads.forEach((t, i) => { const tx = clamp(A.lookX, 3.6, 16.4) + (i ? 0.95 : -0.95); t.x += clamp(tx - t.x, -5 * sdt, 5 * sdt); if (!live) t.life = Math.min(t.life, 0.3); });
  A.t += sdt;
  A.open = live ? Math.min(1, A.open + sdt * 2.5) : Math.max(0, A.open - sdt * 2.5);
  if (!live) { if (A.open <= 0) G.algo = null; return; }
  for (const b of G.balls) {
    if (b.layer || b.held || b.x > FW) { b.algoY = null; continue; }
    const by = b.ramp ? 16 : b.y, bvy = b.ramp ? -1 : b.vy; // a ramp entry counts as crossing into the top
    if (b.onFlip === flippers[0] || b.onFlip === flippers[1]) { b.flipSeen = G.time; b.aimed = false; }
    // a fresh shot off a main flipper: the eye logs where it's heading and moves the bumpers there a beat later
    if (!b.ramp && !b.aimed && G.time - (b.flipSeen || -9) < 0.3 && b.vy < -12 && b.y < 26.5) {
      b.aimed = true;
      A.nextX = clamp(b.x + b.vx * (AD_Y - b.y) / b.vy, 3.6, 16.4); A.learnT = 1.0;
    }
    // crossing into the top of the table away from its gaze = a shot it didn't see coming
    if (b.algoY != null && b.algoY > 17 && by <= 17 && bvy < 0 && (b.algoCd || 0) < G.time && Math.abs(b.x - A.lookX) > 2.6) {
      b.algoCd = G.time + 1.2; A.broke++;
      if (A.broke >= 3) {
        addScore(50000, b.x, b.y - 1.5, '#ff4ad0'); banner('ALGORITHM BROKEN!', '#ff4ad0', 'It has no idea what you like anymore.', 2.2);
        Snd.oneUp(); shake(0.6); tokenBurst(b.x, b.y, 26); A.t = A.dur; A.done = true;
      } else {
        addScore(15000, b.x, b.y - 1.2, '#ff4ad0'); popText(b.x, b.y - 2.3, 'OFF THE ALGORITHM ' + A.broke + '/3', '#ff4ad0', true);
        Snd.pickup(); tokenBurst(b.x, b.y, 12);
      }
    }
    b.algoY = b.ramp ? null : b.y;
  }
  if (A.nextX != null && (A.learnT -= sdt) <= 0) { A.lookX = A.nextX; A.nextX = null; Snd.tone(180, 0.18, 'sawtooth', 0.04, 120); popText(A.lookX, AD_Y - 1.4, 'RECOMMENDED FOR YOU', '#ff4ad0'); }
  if (!A.done && A.t >= A.dur) banner('THE ALGORITHM LOST INTEREST', '#ff4ad0', '', 1.4);
}
function drawAlgo() {
  const A = G.algo; if (!A || A.open <= 0) return;
  const ex = 4.5, ey = 5.4, o = A.open, W = 2.7, Hh = 1.2 * o;
  const ball = G.balls.find(b => !b.ramp && !b.layer && b.x < FW);
  const tx = A.nextX != null && ball ? ball.x : A.lookX, ty = A.nextX != null && ball ? ball.y : AD_Y;
  // the gaze: a magenta cone onto the lane it expects you to shoot
  const fade = G.balls.some(b => b.layer) ? 0.3 : 1; // see-through while Rowblex is up on the deck
  ctx.save(); ctx.globalAlpha = 0.16 * o * fade; ctx.fillStyle = '#ff4ad0';
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(A.lookX - 2.0, AD_Y); ctx.lineTo(A.lookX + 2.0, AD_Y); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 0.9 * fade;
  // eyeball
  ctx.beginPath(); ctx.moveTo(ex - W, ey); ctx.quadraticCurveTo(ex, ey - Hh * 2, ex + W, ey); ctx.quadraticCurveTo(ex, ey + Hh * 2, ex - W, ey); ctx.closePath();
  ctx.fillStyle = '#100018'; ctx.fill(); ctx.save(); ctx.clip();
  const wg = ctx.createRadialGradient(ex, ey, 0.2, ex, ey, W); wg.addColorStop(0, '#fff0fa'); wg.addColorStop(1, '#c87ab0'); ctx.fillStyle = wg; ctx.fillRect(ex - W, ey - 2, W * 2, 4);
  ctx.strokeStyle = 'rgba(200,20,60,0.5)'; ctx.lineWidth = 0.05;
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; ctx.beginPath(); ctx.moveTo(ex + Math.cos(a) * W, ey + Math.sin(a) * 1.2); ctx.quadraticCurveTo(ex + Math.cos(a + 0.3) * 1.6, ey + Math.sin(a) * 0.8, ex + Math.cos(a) * 1.0, ey + Math.sin(a) * 0.5); ctx.stroke(); }
  const dx = tx - ex, dy = ty - ey, d = Math.hypot(dx, dy) || 1, px = ex + dx / d * 1.1, py = ey + dy / d * 0.45 * o;
  const ig = ctx.createRadialGradient(px, py, 0.1, px, py, 0.85); ig.addColorStop(0, '#ff9af0'); ig.addColorStop(0.6, '#c01aa0'); ig.addColorStop(1, '#40003a');
  ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(px, py, 0.85, 0, TAU); ctx.fill();
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(px, py, 0.38, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px - 0.18, py - 0.2, 0.12, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,74,208,0.12)'; for (let y = ey - 1.4; y < ey + 1.4; y += 0.18) ctx.fillRect(ex - W, y, W * 2, 0.06); // hologram scanlines
  ctx.restore();
  ctx.strokeStyle = '#ff4ad0'; ctx.lineWidth = 0.12; ctx.stroke();
  ctx.globalAlpha = o * fade; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 0.42px Impact, sans-serif';
  ctx.lineWidth = 0.1; ctx.strokeStyle = '#000'; const lbl = 'THE ALGORITHM  ' + A.broke + '/3';
  ctx.strokeText(lbl, ex, ey + 1.75); ctx.fillStyle = '#ff4ad0'; ctx.fillText(lbl, ex, ey + 1.75);
  ctx.restore();
}

// ---------------- SPAXX launchpad + dragon ----------------
// a little black dragon stands on its head on the SPAXX launchpad (on the SKY ARENA deck). Now and then a SPAXX bonus
// ball comes off the plunger: flip it up the table and it fuels the launch. Upside down the whole way, the dragon blasts
// off on the flames from its mouth, goes to orbit (the game freezes for the show), then flies home upside down and the
// tower's arms catch it on the pad. It spits the bonus ball back out onto the deck.
const SPX_TAGS = ['Paid for with YOUR tokens', 'Ticket price: 1 trillion tokens', 'Dragons are just reusable rockets', 'Mars by next quarter. Probably.'];
const LAUNCH_PAD = { x: 6.65, y: 3.75 }, DRAGON_S = 0.82; // top-right corner of the SKY ARENA deck
// timeline (seconds): countdown on the pad, liftoff, space, then the return and catch back on the table
const SPX_LIFT = 0.9, SPX_GONE = 1.7, SPX_BACK = 4.1, SPX_CATCH = 5.6, SPX_END = 6.1;
function spaceEx() {
  if (G.mode !== 'play' || G.balls.some(b => b.spx) || G.spx || laneBall()) return false;
  const b = newBall(); b.spx = true; b.spxAge = 0;
  banner('SPAXX BONUS BALL!', '#9ad8ff', 'Flip it up the table to fuel the DRAGON LAUNCH', 2.4);
  Snd.alarm(); Snd.tone(440, 0.3, 'square', 0.04, 880);
  setTimeout(() => { if (G.balls.includes(b) && ballInLane(b)) launchBall(b, 0.55); }, 900);
  return true;
}
function checkSpaceEx(dt) {
  for (const b of G.balls) {
    if (!b.spx || b.spxUsed) continue;
    b.spxAge += dt;
    if (b.onFlip === flippers[0] || b.onFlip === flippers[1]) b.spxReady = true;
    if (b.spxReady && b.x < FW && !b.layer && (b.ramp || (b.y < 10.5 && b.vy < -4))) { liftoff(b); return; }
  }
}
function liftoff(b) {
  const x = b.ramp ? rampAt(b.ramp.r, b.ramp.s).x : b.x, y = b.ramp ? rampAt(b.ramp.r, b.ramp.s).y : b.y;
  G.balls = G.balls.filter(q => q !== b);
  G.beams.push({ x0: x, y0: y, x1: LAUNCH_PAD.x, y1: LAUNCH_PAD.y, t: 0.5, col: '#9ad8ff', bolt: true }); // the ball zaps up to the pad as fuel
  G.spx = { t: 0, tag: pick(SPX_TAGS), paid: 0, stars: Array.from({ length: 90 }, () => [Math.random(), Math.random(), Math.random()]) };
  G.freeze = SPX_END; shake(0.4);
  Snd.alarm(); Snd.tone(220, 0.8, 'sawtooth', 0.04, 440);
}
function updateSpaceEx(dt) {
  const S = G.spx; if (!S) return;
  const t0 = S.t; S.t += dt;
  const past = k => t0 < k && S.t >= k;
  if (past(SPX_LIFT)) { shake(1.0); Snd.roar(); Snd.noise(1.4, 0.09, 380, 'lowpass'); Snd.tone(70, 1.4, 'sawtooth', 0.05, 40); }
  if (past(SPX_GONE + 0.3)) { addScore(100000, CX, 12, '#9ad8ff'); Snd.fanfare(); }
  if (past(SPX_BACK)) { Snd.noise(1.4, 0.07, 500, 'lowpass'); Snd.tone(900, 1.2, 'sine', 0.03, 300); }
  if (past(SPX_CATCH)) { Snd.smack(1); Snd.oneUp(); shake(0.4); burst(LAUNCH_PAD.x, LAUNCH_PAD.y, 18, '#c8ccd4', 6, 0.12, 0.5); }
  if (S.t >= SPX_END) {
    G.spx = null;
    addScore(50000, LAUNCH_PAD.x, LAUNCH_PAD.y - 2.6, '#7dff6a');
    banner('DRAGON CAUGHT!', '#7dff6a', 'The tower snagged it upside down. Bonus ball, still in play.', 2.0);
    mineBlock('land'); market(0.2, 'TO THE MOON!');
    const b = newBall(LAUNCH_PAD.x - 0.6, LAUNCH_PAD.y + 0.9, -2.5, 1.5); b.spx = true; b.spxUsed = true; b.layer = 'up'; b.upT = 0;
  }
}
function drawSpxBall(b, lift) {
  const r = BR * lift;
  if (!b.spxUsed && b.spxReady) { // fuelled up: blue glow
    const fl = ctx.createRadialGradient(b.x, b.y, r * 0.5, b.x, b.y, r * 2); fl.addColorStop(0, 'rgba(160,220,255,0.7)'); fl.addColorStop(1, 'rgba(160,220,255,0)');
    ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(b.x, b.y, r * 2, 0, TAU); ctx.fill();
  }
  ctx.save(); ctx.translate(b.x, b.y);
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#d8dde4'); g.addColorStop(1, '#7a828c');
  ctx.fillStyle = '#0a0a0e'; ctx.beginPath(); ctx.arc(0, 0, r + 0.05, 0, TAU); ctx.fill();
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.clip(); ctx.rotate(b.rot * 0.3);
  ctx.fillStyle = '#14161c'; ctx.fillRect(-r, -r * 0.2, r * 2, r * 0.4);
  ctx.fillStyle = '#fff'; ctx.font = `900 ${r * 0.36}px Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SPAXX', 0, r * 0.02);
  ctx.restore(); ctx.restore();
}
// the dragon, drawn UPSIDE DOWN: head at the bottom, tail up, wings out, fire pouring down out of its mouth
function drawDragon(x, y, s, fire, flap) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(Math.PI); // local frame is a normal upright dragon; the PI turns it over
  if (fire > 0) { // mouth fire: in the upright frame it shoots up out of the snout, which is DOWN on screen
    const L = 1.2 + fire * 2.2 + Math.random() * 0.5;
    const fg = ctx.createLinearGradient(0, -1.3, 0, -1.3 - L); fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.2, '#ffe07a'); fg.addColorStop(0.55, '#ff7a1a'); fg.addColorStop(1, 'rgba(255,50,10,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-0.12, -1.28); ctx.quadraticCurveTo(-0.5 - fire * 0.2, -1.3 - L * 0.5, 0, -1.3 - L); ctx.quadraticCurveTo(0.5 + fire * 0.2, -1.3 - L * 0.5, 0.12, -1.28); ctx.fill();
  }
  const wf = 1 + Math.sin(flap) * 0.18;
  ctx.fillStyle = '#1a1424'; ctx.strokeStyle = '#000'; ctx.lineWidth = 0.05;
  for (const sd of [-1, 1]) { // bat wings
    ctx.beginPath(); ctx.moveTo(sd * 0.22, -0.35);
    ctx.lineTo(sd * 1.05 * wf, -0.85 * wf); ctx.lineTo(sd * 1.0 * wf, -0.1);
    ctx.quadraticCurveTo(sd * 0.78 * wf, -0.05, sd * 0.7 * wf, 0.15); ctx.quadraticCurveTo(sd * 0.5, 0.1, sd * 0.4, 0.3); ctx.lineTo(sd * 0.22, 0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#4a3a5a'; ctx.beginPath(); ctx.moveTo(sd * 0.22, -0.35); ctx.lineTo(sd * 1.0 * wf, -0.1); ctx.moveTo(sd * 0.22, -0.3); ctx.lineTo(sd * 0.7 * wf, 0.15); ctx.stroke(); ctx.strokeStyle = '#000';
  }
  ctx.fillStyle = '#0c0b10'; // tail with a spade tip
  ctx.beginPath(); ctx.moveTo(-0.14, 0.45); ctx.quadraticCurveTo(0.45, 0.95, 0.05, 1.35); ctx.lineTo(-0.05, 1.3); ctx.quadraticCurveTo(0.25, 0.95, 0.1, 0.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.0, 1.3); ctx.lineTo(0.2, 1.55); ctx.lineTo(-0.12, 1.5); ctx.closePath(); ctx.fill();
  const bg = ctx.createLinearGradient(-0.3, 0, 0.3, 0); bg.addColorStop(0, '#000'); bg.addColorStop(0.5, '#2a2434'); bg.addColorStop(1, '#000');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, 0.05, 0.3, 0.55, 0, 0, TAU); ctx.fill();               // body
  ctx.fillStyle = '#3a2a4a'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(0, -0.25 + k * 0.17, 0.13, 0.05, 0, 0, TAU); ctx.fill(); } // belly scales
  ctx.fillStyle = '#0c0b10'; ctx.fillRect(-0.28, 0.45, 0.12, 0.22); ctx.fillRect(0.16, 0.45, 0.12, 0.22);      // stubby legs
  ctx.beginPath(); ctx.moveTo(-0.13, -0.45); ctx.lineTo(-0.1, -0.8); ctx.lineTo(0.1, -0.8); ctx.lineTo(0.13, -0.45); ctx.fill(); // neck
  ctx.beginPath(); ctx.ellipse(0, -0.97, 0.21, 0.26, 0, 0, TAU); ctx.fill();                                    // head
  ctx.beginPath(); ctx.moveTo(-0.12, -1.1); ctx.lineTo(0, -1.32); ctx.lineTo(0.12, -1.1); ctx.fill();           // snout
  ctx.strokeStyle = '#5a5060'; ctx.lineWidth = 0.06;
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * 0.12, -0.86); ctx.quadraticCurveTo(sd * 0.32, -0.75, sd * 0.36, -0.55); ctx.stroke(); } // horns
  ctx.fillStyle = '#ff3a2a'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * 0.1, -1.0, 0.05, 0, TAU); ctx.fill(); }               // eyes
  ctx.restore();
}
// the SPAXX launchpad + catch tower, with the dragon parked on its head when it's home
function drawLaunchpad() {
  const { x, y } = LAUNCH_PAD, S = G.spx, t = S ? S.t : -1;
  ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.8);
  ctx.fillStyle = '#16181e'; ctx.beginPath(); ctx.arc(0, 0, 0.85, 0, TAU); ctx.fill();
  ctx.strokeStyle = S && Math.sin(G.time * 16) > 0 ? '#ffd24a' : '#c8ccd4'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.arc(0, 0, 0.72, 0, TAU); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#c8ccd4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 0.26px Impact, sans-serif'; ctx.fillText('SPAXX', x, y + 0.55);
  // catch tower on the right with two arms; they swing shut when the dragon comes home
  const tx = x + 0.95, top = y - 2.0;
  ctx.strokeStyle = '#b8bcc8'; ctx.lineWidth = 0.1; ctx.strokeRect(tx - 0.12, top, 0.24, y - top);
  ctx.lineWidth = 0.04; for (let yy = top; yy < y - 0.1; yy += 0.3) { ctx.beginPath(); ctx.moveTo(tx - 0.12, yy); ctx.lineTo(tx + 0.12, yy + 0.3); ctx.stroke(); }
  const shut = t >= SPX_CATCH - 0.15 ? 1 : 0, open = S ? 1 - shut : 0.25, ay = y - 1.15;
  ctx.strokeStyle = '#c8ccd4'; ctx.lineWidth = 0.09;
  for (const sd of [-1, 1]) { const a = Math.PI + sd * (0.12 + open * 0.75); ctx.beginPath(); ctx.moveTo(tx, ay + sd * 0.12); ctx.lineTo(tx + Math.cos(a) * 1.25, ay + sd * 0.12 + Math.sin(a) * 1.25); ctx.stroke(); }
  // the dragon: parked, counting down, lifting off, or coming home
  let dy = null, fire = 0;
  if (!S) dy = y - 0.15;
  else if (t < SPX_LIFT) { dy = y - 0.15 + Math.sin(t * 60) * 0.03; fire = t > SPX_LIFT - 0.4 ? 0.3 : 0; }
  else if (t < SPX_GONE) { const k = (t - SPX_LIFT) / (SPX_GONE - SPX_LIFT); dy = y - 0.15 - k * k * (y + 4); fire = 1; }
  else if (t >= SPX_BACK && t < SPX_CATCH) { const k = (t - SPX_BACK) / (SPX_CATCH - SPX_BACK), e = 1 - (1 - k) * (1 - k); dy = -4 + (y - 0.15 + 4) * e; fire = 1 - k * 0.6; }
  else if (t >= SPX_CATCH) dy = y - 0.15;
  if (dy !== null) {
    if (fire > 0.5) { ctx.fillStyle = 'rgba(220,220,230,0.3)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x + Math.sin(G.time * 7 + i) * 0.6, y + 0.2 + i * 0.12, 0.35 + i * 0.08, 0, TAU); ctx.fill(); } }
    // "upside down" means the head is at the bottom: the dragon's head sits on the pad, its tail points at the sky
    ctx.save(); ctx.shadowColor = 'rgba(200,150,255,0.95)'; ctx.shadowBlur = 7; // a violet rim so the black dragon reads on the dark deck
    drawDragon(x, dy - 1.25 * DRAGON_S, DRAGON_S, fire, S ? t * 14 : G.time * 3); ctx.restore();
  }
  if (S && t < SPX_LIFT) { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 1.4px Impact, sans-serif'; ctx.lineWidth = 0.18; ctx.strokeStyle = '#000';
    const tx2 = t < 0.3 ? '3' : t < 0.6 ? '2' : '1'; ctx.strokeText(tx2, CX, 15); ctx.fillStyle = '#9ad8ff'; ctx.fillText(tx2, CX, 15); }
  else if (S && t < SPX_GONE) { ctx.textAlign = 'center'; ctx.font = '900 1.2px Impact, sans-serif'; ctx.lineWidth = 0.16; ctx.strokeStyle = '#000'; ctx.strokeText('LIFTOFF!', CX, 15); ctx.fillStyle = '#ffd24a'; ctx.fillText('LIFTOFF!', CX, 15); }
}
function drawSpaceExScreen(cw, ch) { // orbit, between leaving the top of the table and coming home
  const S = G.spx; if (!S || S.t < SPX_GONE - 0.2 || S.t > SPX_BACK + 0.2) return;
  const a = clamp((S.t - (SPX_GONE - 0.2)) / 0.3, 0, 1) * clamp((SPX_BACK + 0.2 - S.t) / 0.3, 0, 1);
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, cw, ch);
  for (const [sx, sy, sz] of S.stars) { ctx.fillStyle = `rgba(255,255,255,${0.4 + sz * 0.6})`; ctx.fillRect(sx * cw, sy * ch * 0.8, 1 + sz * 2, 1 + sz * 2); }
  const R = Math.max(cw, ch) * 0.9, ex = cw / 2, ey = ch + R * 0.72;
  const halo = ctx.createRadialGradient(ex, ey, R * 0.98, ex, ey, R * 1.08); halo.addColorStop(0, 'rgba(90,170,255,0.8)'); halo.addColorStop(1, 'rgba(90,170,255,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(ex, ey, R * 1.08, 0, TAU); ctx.fill();
  const eg = ctx.createRadialGradient(ex - R * 0.2, ey - R * 0.9, R * 0.1, ex, ey, R); eg.addColorStop(0, '#5aa0ff'); eg.addColorStop(0.5, '#1a4aa0'); eg.addColorStop(1, '#061430');
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, R, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(80,160,90,0.55)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(ex + (i - 2) * R * 0.22 + Math.sin(i) * 30, ey - R * 0.93 + (i % 2) * 18, R * 0.09, R * 0.025, 0.2 * i, 0, TAU); ctx.fill(); }
  const u = Math.min(cw, ch), k = clamp((S.t - SPX_GONE) / (SPX_BACK - SPX_GONE), 0, 1);
  const bx = cw * (0.15 + k * 0.7), by = ch * (0.56 - Math.sin(k * Math.PI) * 0.08), sc = u * 0.05;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(0.25); drawDragon(0, 0, sc, 0.7, S.t * 14); ctx.restore(); // still upside down in orbit, mouth roaring
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const big = Math.round(u * 0.085), small = Math.round(u * 0.04);
  const title = k < 0.75 ? 'ORBIT ACHIEVED!' : 'COMING HOME...';
  ctx.font = `900 ${big}px Impact, sans-serif`; ctx.lineWidth = big * 0.12; ctx.strokeStyle = '#000'; ctx.strokeText(title, cw / 2, ch * 0.14); ctx.fillStyle = '#9ad8ff'; ctx.fillText(title, cw / 2, ch * 0.14);
  ctx.font = `bold ${small}px Trebuchet MS`; ctx.fillStyle = '#ffd24a'; ctx.fillText('+100,000 TOKENS', cw / 2, ch * 0.14 + big * 0.85);
  ctx.fillStyle = '#c8d0e0'; ctx.fillText('SPAXX  ·  ' + S.tag, cw / 2, ch * 0.14 + big * 0.85 + small * 1.4);
  ctx.restore();
}
function explodeFx(x, y) { burst(x, y, 40, '#ff9a3a', 14, 0.2, 0.9); burst(x, y, 24, '#ffe07a', 9, 0.16, 0.6); tokenBurst(x, y, 20); }

// ---------------- BLOCKCHAIN + MARKET (around the SKY ARENA) ----------------
// six blocks sit in a row right of Garf, under the right ramp entrance. SKY ramps, orbits, deck pads and SPAXX dragon catches each mine
// the next one. Mine all six for BLOCKCHAIN CONFIRMED and a BULL RUN (x2 scoring). A made-up $TOKN price chart
// sits just under the flipper robot's head: it pumps on big plays and crashes when you drain. Blocks pay more when it's high,
// and double if you mine during a dip.
const CHAIN_N = 6;
const CHAIN_PTS = Array.from({ length: CHAIN_N }, (_, k) => [11.85 + k * 0.66, 19.05 + Math.abs(k - 2.5) * 0.12]); // a row right of Garf, under the right ramp entrance
const MKT = { x: 8.1, y: 32.95, w: 3.8, h: 1.65 }; // the $TOKN screen sits just under the flipper robot's head
const hex = () => Math.floor(Math.random() * 0xfff).toString(16).padStart(3, '0');
function market(pct, why) {
  const m = G.mkt; if (!m) return;
  m.p = Math.max(0.02, m.p * (1 + pct)); m.peak = Math.max(m.peak, m.p); m.flash = pct > 0 ? 0.5 : -0.5;
  if (why) popText(MKT.x + MKT.w / 2, MKT.y - 0.5, why, pct > 0 ? '#7dff6a' : '#ff5a3a');
}
function mineBlock(src) {
  if (G.mode !== 'play') return;
  const ch = G.chain2, i = ch.n; if (i >= CHAIN_N) return;
  const [x, y] = CHAIN_PTS[i], dip = G.mkt.p < G.mkt.peak * 0.6;
  ch.n++; ch.hash[i] = hex(); ch.pop[i] = 0.6;
  const v = Math.round(4000 * clamp(G.mkt.p, 0.3, 4) * (dip ? 2 : 1));
  addScore(v, x, y - 0.9, '#ffd24a'); popText(x, y - 1.8, dip ? 'BOUGHT THE DIP!' : 'BLOCK ' + ch.n + '/' + CHAIN_N + ' MINED', dip ? '#7dff6a' : '#ffd24a');
  Snd.tone(520 + ch.n * 110, 0.12, 'square', 0.05); Snd.pickup(); burst(x, y, 10, '#ffd24a', 5, 0.1, 0.4);
  market(0.06);
  if (ch.n >= CHAIN_N) {
    addScore(100000 * (G.loop + 1), CX, 10, '#ffd24a');
    banner('BLOCKCHAIN CONFIRMED!', '#ffd24a', 'BULL RUN: double tokens for 15 seconds. $TOKN to the moon!', 2.4);
    Snd.fanfare(); shake(0.5); G.bullT = 15; market(0.8);
    for (const [px, py] of CHAIN_PTS) tokenBurst(px, py, 6);
    setTimeout(() => { if (G.chain2) { G.chain2.n = 0; G.chain2.hash = []; } }, 1500);
  }
}
function updateMarket(sdt) {
  const m = G.mkt; if (!m) return;
  m.flash *= Math.pow(0.1, sdt);
  if (G.bullT > 0 && (G.bullT -= sdt) <= 0) { banner('BULL RUN OVER', '#ffd24a', 'Number go down now.', 1.4); market(-0.3); }
  if ((m.tick -= sdt) <= 0) {
    m.tick = 0.25;
    const drift = G.bullT > 0 ? 0.03 : (1 - m.p) * 0.01;  // slowly mean-reverts to $1.00, rockets during a bull run
    m.p = Math.max(0.02, m.p * (1 + drift + (Math.random() - 0.5) * 0.06)); m.peak = Math.max(m.peak * 0.998, m.p);
    m.hist.push(m.p); if (m.hist.length > 48) m.hist.shift();
  }
  for (let i = 0; i < CHAIN_N; i++) if (G.chain2.pop[i] > 0) G.chain2.pop[i] -= sdt;
}
function drawChain() {
  const ch = G.chain2; if (!ch) return;
  ctx.strokeStyle = '#5a5a66'; ctx.lineWidth = 0.08; ctx.setLineDash([0.18, 0.1]);
  ctx.beginPath(); CHAIN_PTS.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.setLineDash([]);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  CHAIN_PTS.forEach(([x, y], i) => {
    const on = i < ch.n, next = i === ch.n, s = 0.34 * (1 + Math.max(0, ch.pop[i] || 0)) , bob = Math.sin(G.time * 2 + i) * 0.06;
    if (on) { ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 0.1; if (i) { const [px, py] = CHAIN_PTS[i - 1]; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke(); } }
    ctx.save(); ctx.translate(x, y + bob);
    ctx.fillStyle = '#05060a'; ctx.fillRect(-s - 0.06, -s - 0.06, 2 * s + 0.12, 2 * s + 0.12);
    ctx.fillStyle = on ? '#ffd24a' : next ? `rgba(255,210,74,${0.25 + Math.sin(G.time * 8) * 0.15})` : '#2a2c36'; ctx.fillRect(-s, -s, 2 * s, 2 * s);
    ctx.fillStyle = on ? '#fff3b0' : '#3e414e'; ctx.beginPath(); ctx.moveTo(-s, -s); ctx.lineTo(-s + 0.15, -s - 0.15); ctx.lineTo(s + 0.15, -s - 0.15); ctx.lineTo(s, -s); ctx.fill(); // 3D top
    ctx.fillStyle = on ? '#3a2600' : '#8a8ea0'; ctx.font = 'bold 0.22px monospace'; ctx.fillText(on ? ch.hash[i] || '' : '#' + (i + 1), 0, 0.02);
    ctx.restore();
  });
}
function drawMarket() {
  const m = G.mkt; if (!m) return;
  const { x: x0, y: y0, w, h } = MKT, up = m.hist.length > 1 && m.p >= m.hist[0];
  ctx.save(); ctx.globalAlpha = 0.88;
  ctx.fillStyle = 'rgba(4,10,16,0.85)'; ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 0.2); ctx.fill();
  ctx.strokeStyle = m.flash > 0.05 ? '#7dff6a' : m.flash < -0.05 ? '#ff5a3a' : '#2a8a9a'; ctx.lineWidth = 0.07; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillStyle = '#9af6ff'; ctx.font = 'bold 0.3px monospace'; ctx.fillText('$TOKN', x0 + 0.15, y0 + 0.14);
  ctx.fillStyle = up ? '#7dff6a' : '#ff5a3a'; ctx.font = 'bold 0.42px monospace'; ctx.fillText('$' + m.p.toFixed(2), x0 + 0.15, y0 + 0.5);
  const ch = m.hist.length ? (m.p / m.hist[0] - 1) * 100 : 0;
  ctx.font = 'bold 0.26px monospace'; ctx.fillText((ch >= 0 ? '▲' : '▼') + Math.abs(ch).toFixed(0) + '%', x0 + 0.15, y0 + 1.02);
  if (G.bullT > 0) { ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 0.22px monospace'; ctx.fillText('BULL RUN', x0 + 0.15, y0 + 1.36); }
  const cx0 = x0 + 1.55, cw2 = w - 1.7, cy0 = y0 + 0.18, chh = h - 0.36;
  ctx.strokeStyle = 'rgba(154,246,255,0.15)'; ctx.lineWidth = 0.02; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(cx0, cy0 + chh * k / 4); ctx.lineTo(cx0 + cw2, cy0 + chh * k / 4); ctx.stroke(); }
  if (m.hist.length > 1) {
    const lo = Math.min(...m.hist), hi = Math.max(...m.hist);
    ctx.strokeStyle = up ? '#7dff6a' : '#ff5a3a'; ctx.lineWidth = 0.06; ctx.beginPath();
    m.hist.forEach((v, i) => { const px = cx0 + i / 47 * cw2, py = cy0 + chh - (v - lo) / Math.max(0.01, hi - lo) * chh; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------- the SKY emblem ----------------
// an original chrome-ring emblem on the floor between the flippers: a tilted ring around a hex token with a lightning
// bolt. It sits dark until Rowblex reaches the SKY ARENA (when the video plays), then glows electric blue.
const EMBLEM = { x: CX, y: 26.75, r: 1.25 };
function drawEmblem() {
  const up = G.balls.some(b => b.layer === 'up') || G.vid;
  G.emblemK = clamp((G.emblemK || 0) + (up || G.emblemT > 0 ? 1 : -1) * (1 / 60) * 3, 0, 1);
  if (G.emblemT > 0) G.emblemT -= 1 / 60;
  const k = G.emblemK, { x, y, r } = EMBLEM, pulse = 0.85 + Math.sin(G.time * 9) * 0.15 * k;
  ctx.save(); ctx.translate(x, y);
  if (k > 0) { const gl = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.1); gl.addColorStop(0, `rgba(80,190,255,${0.55 * k * pulse})`); gl.addColorStop(1, 'rgba(40,140,255,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, r * 2.1, 0, TAU); ctx.fill(); }
  const chrome = (a, b, c) => { const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, c); return g; };
  const lit = (on, off) => k > 0.5 ? on : off;
  // tilted ring
  ctx.save(); ctx.scale(1, 0.62);
  ctx.lineWidth = 0.34; ctx.strokeStyle = '#05080c'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.lineWidth = 0.22; ctx.strokeStyle = k > 0.05 ? chrome('#f0fcff', '#3ab8ff', '#0a4a90') : chrome('#5a6470', '#2a323c', '#14181e'); ctx.globalAlpha = 0.55 + 0.45 * k; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.lineWidth = 0.05; ctx.strokeStyle = `rgba(230,250,255,${0.2 + 0.7 * k})`; ctx.beginPath(); ctx.arc(0, 0, r, Math.PI * 1.1, Math.PI * 1.75); ctx.stroke();
  ctx.globalAlpha = 1;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4 + G.time * 0.6 * k; ctx.fillStyle = lit('#dff6ff', '#3a444e'); ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 0.1, 0, TAU); ctx.fill(); } // nodes riding the ring
  ctx.restore();
  // hex token in the middle, standing up out of the ring
  const hr = 0.62; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; ctx.lineTo(Math.cos(a) * hr, Math.sin(a) * hr - 0.2); } ctx.closePath();
  ctx.fillStyle = '#05080c'; ctx.fill(); ctx.lineWidth = 0.1; ctx.strokeStyle = '#05080c'; ctx.stroke();
  ctx.fillStyle = k > 0.05 ? chrome('#e8fbff', '#5ac8ff', '#0a3a80') : chrome('#4a525c', '#262c34', '#101418'); ctx.globalAlpha = 0.6 + 0.4 * k; ctx.fill(); ctx.globalAlpha = 1;
  ctx.lineWidth = 0.05; ctx.strokeStyle = lit('#ffffff', '#5a6470'); ctx.stroke();
  // lightning bolt
  ctx.beginPath(); ctx.moveTo(0.1, -0.68); ctx.lineTo(-0.2, -0.12); ctx.lineTo(0.02, -0.12); ctx.lineTo(-0.12, 0.3); ctx.lineTo(0.22, -0.28); ctx.lineTo(0.0, -0.28); ctx.lineTo(0.16, -0.68); ctx.closePath();
  ctx.fillStyle = k > 0.05 ? `rgba(255,255,255,${0.5 + 0.5 * k})` : '#141a22'; ctx.fill();
  ctx.restore();
  if (k > 0.6 && Math.random() < 0.25) bolt(x + rand(-r, r), y + rand(-0.6, 0.6), x + rand(-r, r), y + rand(-0.6, 0.6), '#9ad8ff', 0.04);
}

// ---------------- cabinet restyle: tower, steel side platforms, laser cannons, glowing slings, vines, multiplier lamps ----------------
// all original pieces in the spirit of a big modern cabinet. Everything here is decoration on top of the existing table:
// none of it changes the physics.
const PLATES = [ // steel decks over the outer lanes, hazard stripes on the inner edge, a laser cannon on each
  { pts: [[0.15, 15.1], [2.75, 15.1], [2.95, 15.5], [2.95, 18.5], [0.15, 18.5]], gun: [2.45, 15.55], side: -1 },
  { pts: [[FW - 0.15, 15.4], [15.7, 15.4], [15.5, 15.8], [15.5, 18.8], [FW - 0.15, 18.8]], gun: [16.05, 15.85], side: 1 },
];
const SLINGS = [-1, 1].map(sg => { const X = v => CX + sg * (CX - v); return { sg, pts: [[X(5.0), 20.7], [X(4.65), 22.8], [X(6.4), 24.5]] }; });
const LAMPS2 = [{ x: 9.15, y: 24.15, need: 2, txt: '2X' }, { x: 10.85, y: 24.15, need: 4, txt: '4X' }];
function effMult() { return G.mult * (G.blastT > 0 ? 2 : 1) * (G.bullT > 0 ? 2 : 1); }
let VINES = null;
function paintVines() { // glowing green vines curling round the lower playfield (drawn once)
  const cv = document.createElement('canvas'), S = 40; cv.width = W * S; cv.height = H * S;
  const x = cv.getContext('2d'); x.scale(S, S); x.lineCap = 'round';
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const vine = (x0, y0, a, len, w) => {
    let px = x0, py = y0;
    for (let i = 0; i < len; i++) {
      a += (rnd() - 0.5) * 0.7; const nx = px + Math.cos(a) * 0.35, ny = py + Math.sin(a) * 0.35;
      x.strokeStyle = 'rgba(90,255,120,0.42)'; x.lineWidth = w * 2.6; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke();
      x.strokeStyle = 'rgba(40,170,70,0.9)'; x.lineWidth = w; x.stroke();
      if (rnd() < 0.18) { x.fillStyle = 'rgba(120,255,140,0.55)'; x.beginPath(); x.ellipse(nx, ny, 0.22, 0.1, a + 1, 0, TAU); x.fill(); }
      px = nx; py = ny; w *= 0.985;
    }
  };
  for (const [x0, y0, a] of [[7.2, 23.4, 2.2], [12.8, 23.4, 0.9], [8.2, 25.2, 2.6], [11.8, 25.2, 0.5], [9.0, 23.6, 1.9], [11.0, 23.6, 1.2], [6.8, 21.2, 3.4], [13.2, 21.2, -0.2]]) vine(x0, y0, a, 14, 0.12);
  return cv;
}
function fireCannons(n = 1, col = '#ff8a2a') { // both side cannons zap the boss (or the sky) and loose a little rocket
  if (G.mode !== 'play') return;
  G.zaps = G.zaps || []; G.rockets = G.rockets || [];
  const tx = G.boss ? G.boss.x : CX, ty = G.boss ? G.boss.y + 0.4 : 4;
  for (const P of PLATES) {
    G.zaps.push({ x0: P.gun[0], y0: P.gun[1], x1: tx + rand(-0.4, 0.4), y1: ty + rand(-0.3, 0.3), t: 0.5, col: P.side < 0 ? '#9ad8ff' : col });
    for (let i = 0; i < n; i++) G.rockets.push({ x: P.gun[0], y: P.gun[1], tx, ty, t: -i * 0.18, dur: 0.75 });
  }
  Snd.zap();
}
function updateCabinet(dt) {
  if (G.zaps) G.zaps = G.zaps.filter(z => (z.t -= dt) > 0);
  if (G.rockets) G.rockets = G.rockets.filter(rk => {
    rk.t += dt; if (rk.t < 0) return true;
    if (rk.t >= rk.dur) { burst(rk.tx, rk.ty, 14, '#ffb04a', 8, 0.12, 0.5); if (G.boss) G.boss.flash = 0.2; return false; }
    return true;
  });
}
function drawCabinetFloor() { // under the balls: vines, slings, multiplier lamps
  if (!VINES) VINES = paintVines();
  ctx.drawImage(VINES, 0, 0, W, H);
  for (const S of SLINGS) {
    const w = walls.find(q => q.sling === S.sg), fl = w && w.flash > 0 ? 1 : 0, [a, b, c] = S.pts;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath();
    const g = ctx.createLinearGradient(a[0], a[1], c[0], c[1]); g.addColorStop(0, 'rgba(20,60,140,0.85)'); g.addColorStop(1, 'rgba(10,30,80,0.85)');
    ctx.fillStyle = g; ctx.fill();
    ctx.lineJoin = 'round'; ctx.strokeStyle = `rgba(90,200,255,${0.5 + 0.4 * Math.sin(G.time * 4 + S.sg) + fl * 0.5})`; ctx.lineWidth = 0.12; ctx.stroke();
    ctx.strokeStyle = fl ? '#fff2c0' : '#ff8a2a'; ctx.lineWidth = fl ? 0.2 : 0.12; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); // orange kicker rim
    const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3; // a glowing token mark in the middle
    ctx.fillStyle = `rgba(150,220,255,${0.45 + fl * 0.5})`; ctx.beginPath(); for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3; ctx.lineTo(mx + Math.cos(t) * 0.32, my + Math.sin(t) * 0.32); } ctx.closePath(); ctx.fill();
  }
  const m = effMult();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const L of LAMPS2) {
    const on = m >= L.need, k = on ? 0.75 + Math.sin(G.time * 10) * 0.25 : 0;
    ctx.fillStyle = '#120806'; ctx.beginPath(); ctx.arc(L.x, L.y, 0.5, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(L.x, L.y, 0.05, L.x, L.y, 0.45); g.addColorStop(0, on ? `rgba(255,240,170,${k})` : '#4a1a10'); g.addColorStop(1, on ? `rgba(255,90,30,${k})` : '#240c08');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L.x, L.y, 0.42, 0, TAU); ctx.fill();
    ctx.fillStyle = on ? '#2a0a00' : '#7a3a20'; ctx.font = '900 0.3px Impact, sans-serif'; ctx.fillText(L.txt, L.x, L.y - 0.02);
  }
  ctx.fillStyle = m >= 2 ? '#ffd24a' : 'rgba(255,210,74,0.35)'; ctx.font = 'bold 0.24px Trebuchet MS'; ctx.fillText('TOKENS', CX, 24.82);
}
function drawTower() { // a lit watchtower at the back of the table, behind Doc; the ramps pass in front of it
  const x = CX, base = 6.6, top = 0.9;
  ctx.save();
  ctx.fillStyle = '#16100c'; ctx.beginPath(); ctx.moveTo(x - 1.15, base); ctx.lineTo(x - 0.85, top + 1.2); ctx.lineTo(x + 0.85, top + 1.2); ctx.lineTo(x + 1.15, base); ctx.closePath(); ctx.fill();
  const g = ctx.createLinearGradient(x - 1, 0, x + 1, 0); g.addColorStop(0, '#2a2420'); g.addColorStop(0.5, '#5a4e44'); g.addColorStop(1, '#1e1a16');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 1.05, base); ctx.lineTo(x - 0.78, top + 1.25); ctx.lineTo(x + 0.78, top + 1.25); ctx.lineTo(x + 1.05, base); ctx.closePath(); ctx.fill();
  for (let fl = 0; fl < 4; fl++) { // glowing windows, flickering
    const y = top + 1.65 + fl * 1.1;
    for (const dx of [-0.42, 0, 0.42]) { const on = 0.6 + 0.4 * Math.sin(G.time * 3 + fl * 2 + dx * 5); ctx.fillStyle = `rgba(255,${150 + fl * 15},60,${on})`; ctx.fillRect(x + dx - 0.12, y, 0.24, 0.42); }
    ctx.fillStyle = '#0c0806'; ctx.fillRect(x - 0.95 + fl * 0.05, y + 0.62, 1.9 - fl * 0.1, 0.12);
  }
  ctx.fillStyle = '#0c0806'; ctx.beginPath(); ctx.moveTo(x - 1.05, top + 1.3); ctx.lineTo(x, top - 0.15); ctx.lineTo(x + 1.05, top + 1.3); ctx.closePath(); ctx.fill(); // pointed roof
  ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 0.06; ctx.stroke();
  ctx.fillStyle = `rgba(255,60,40,${0.5 + 0.5 * Math.sin(G.time * 5)})`; ctx.beginPath(); ctx.arc(x, top - 0.2, 0.12, 0, TAU); ctx.fill(); // beacon
  ctx.restore();
}
function hazard(x0, y0, x1, y1, w) { // a strip of yellow/black hazard stripes along a segment
  const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0);
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(a);
  ctx.fillStyle = '#f0c020'; ctx.fillRect(0, -w / 2, L, w);
  ctx.beginPath(); ctx.rect(0, -w / 2, L, w); ctx.clip(); ctx.fillStyle = '#111';
  for (let s = -w; s < L + w; s += 0.5) { ctx.beginPath(); ctx.moveTo(s, -w / 2); ctx.lineTo(s + 0.25, -w / 2); ctx.lineTo(s + 0.25 - w, w / 2); ctx.lineTo(s - w, w / 2); ctx.fill(); }
  ctx.restore();
}
function drawCabinetTop() { // above the balls/ramps: steel platforms with cannons, zaps and rockets
  for (const P of PLATES) {
    const pts = P.pts;
    ctx.save(); ctx.globalAlpha = 0.9; // a little see-through, so a ball in the lane under it still shows
    ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
    const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[3][0], pts[3][1]); g.addColorStop(0, '#8a8478'); g.addColorStop(0.45, '#5a544a'); g.addColorStop(1, '#3a342c');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#120e0a'; ctx.lineWidth = 0.1; ctx.stroke();
    ctx.clip(); ctx.fillStyle = 'rgba(140,70,30,0.35)'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(pts[0][0] + (i * 1.37 % 2.6) * -P.side, pts[0][1] + 0.5 + (i * 0.73 % 3), 0.25 + (i % 3) * 0.1, 0, TAU); ctx.fill(); } // rust
    ctx.restore();
    const inner = P.side < 0 ? 2 : 2; // the edge facing the playfield gets the hazard stripes
    hazard(pts[inner][0], pts[inner][1], pts[inner + 1][0], pts[inner + 1][1], 0.28);
    ctx.fillStyle = '#c8c0b0'; for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(x + (x < CX ? 0.3 : -0.3), y + (y < 17 ? 0.3 : -0.3), 0.07, 0, TAU); ctx.fill(); } // rivets
    const vx = (pts[0][0] + pts[3][0]) / 2, vy = (pts[1][1] + pts[3][1]) / 2 + 0.5; // vent grille + panel light
    ctx.fillStyle = '#1a1612'; ctx.fillRect(vx - 0.8, vy - 0.35, 1.6, 0.7); ctx.strokeStyle = '#6a6458'; ctx.lineWidth = 0.04; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(vx - 0.7 + k * 0.28, vy - 0.3); ctx.lineTo(vx - 0.7 + k * 0.28, vy + 0.3); ctx.stroke(); }
    ctx.fillStyle = `rgba(90,230,255,${0.5 + 0.4 * Math.sin(G.time * 3 + P.side)})`; ctx.fillRect(vx - 0.5, vy + 0.6, 1.0, 0.16);
    ctx.fillStyle = '#d8d0c0'; ctx.font = '900 0.34px Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('TK-' + (P.side < 0 ? '01' : '02'), vx, vy + 1.15);
    // the cannon: a barrel that tracks the boss
    const [gx, gy] = P.gun, tx = G.boss ? G.boss.x : CX, ty = G.boss ? G.boss.y : 4, a = Math.atan2(ty - gy, tx - gx);
    ctx.fillStyle = '#2a2622'; ctx.beginPath(); ctx.arc(gx, gy, 0.42, 0, TAU); ctx.fill(); ctx.strokeStyle = '#8a847a'; ctx.lineWidth = 0.06; ctx.stroke();
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(a);
    const bg = ctx.createLinearGradient(0, -0.14, 0, 0.14); bg.addColorStop(0, '#c8c4bc'); bg.addColorStop(1, '#4a463e'); ctx.fillStyle = bg; ctx.fillRect(0, -0.14, 0.95, 0.28);
    ctx.fillStyle = '#ff7a1a'; ctx.fillRect(0.85, -0.16, 0.14, 0.32); ctx.restore();
  }
  for (const z of G.zaps || []) {
    const k = z.t / 0.5; ctx.lineCap = 'round';
    ctx.strokeStyle = z.col; ctx.globalAlpha = k * 0.6; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(z.x0, z.y0); ctx.lineTo(z.x1, z.y1); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = k; ctx.lineWidth = 0.1; ctx.stroke(); ctx.globalAlpha = 1;
  }
  for (const rk of G.rockets || []) {
    if (rk.t < 0) continue;
    const k = rk.t / rk.dur, e = k * k, x = rk.x + (rk.tx - rk.x) * e, y = rk.y + (rk.ty - rk.y) * e + Math.sin(k * Math.PI) * -1.2, a = Math.atan2(rk.ty - rk.y, rk.tx - rk.x);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    const fl = ctx.createLinearGradient(-1.1, 0, -0.25, 0); fl.addColorStop(0, 'rgba(255,90,20,0)'); fl.addColorStop(1, '#ffe07a'); ctx.fillStyle = fl; ctx.beginPath(); ctx.moveTo(-0.25, -0.1); ctx.lineTo(-1.1 - Math.random() * 0.3, 0); ctx.lineTo(-0.25, 0.1); ctx.fill();
    ctx.fillStyle = '#e8e4dc'; ctx.fillRect(-0.3, -0.1, 0.55, 0.2); ctx.fillStyle = '#ff4a2a'; ctx.beginPath(); ctx.moveTo(0.25, -0.1); ctx.lineTo(0.45, 0); ctx.lineTo(0.25, 0.1); ctx.fill();
    ctx.restore();
  }
}


// ---------------- input ----------------
const keys = {};
const touchSide = new Map();
let touchPlunge = false, rebinding = null;
function swapped() { return (G.flipT > 0) !== (G.reverseT > 0); }
function setFlippers() {
  if (G.mode === 'title') return;
  const L = keys[SET.keyL] || keys.ArrowLeft || keys.ShiftLeft || [...touchSide.values()].includes(-1);
  const R = keys[SET.keyR] || keys.ArrowRight || keys.ShiftRight || [...touchSide.values()].includes(1);
  const s = swapped();
  let l = s ? R : L, r = s ? L : R;
  if (G.tilted || G.mode !== 'play') { l = false; r = false; }
  if (G.freeT > 0 && G.mode === 'play') { // FREE TIER: the buttons answer a beat late
    const q = G.lagQ || (G.lagQ = []); q.push([G.time, l, r]);
    while (q.length > 1 && q[1][0] <= G.time - FREE_LAG) q.shift();
    if (q[0][0] <= G.time - FREE_LAG) { l = q[0][1]; r = q[0][2]; } else { l = flippers[0].on; r = flippers[1].on; }
  }
  if (l && !flippers[0].on) sfx.flip();
  if (r && !flippers[1].on) sfx.flip();
  if (G.twitchOn > 0 && G.mode === 'play' && !G.tilted) { if (G.twitchSide) r = true; else l = true; }
  flippers[0].on = !!l; flippers[1].on = !!r; flippers[2].on = !!l; flippers[3].on = !!r;
  if ((l || r) && !UPF.on && G.balls.some(b => b.layer)) sfx.flip();
  UPF.on = !!(l || r);
}
function laneBall() { return G.balls.find(ballInLane); }
function startPlunge() { if (G.mode === 'play' && laneBall() && !G.plunging) { G.plunging = true; G.plunge = 0; } }
function releasePlunge() {
  if (!G.plunging) return;
  G.plunging = false;
  const b = laneBall(); if (b) launchBall(b, Math.min(1, G.plunge));
  G.plunge = 0;
}
// shoving the table: the ball jumps the other way. Too much and the machine tilts.
function nudge(dir) {
  if (G.mode !== 'play' || G.tilted) return;
  if ((G.nudgeCd || 0) > 0) return; G.nudgeCd = 0.35;
  shake(0.45); Snd.land(); Snd.smack(2);
  for (const b of G.balls) if (!b.ramp && b.x < FW) { b.vx += dir * 5.5 + rand(-0.8, 0.8); b.vy -= dir ? 2.5 : 6.5; }
  G.tiltM += 1;
  if (G.tiltM >= 3.4) tiltOut();
  else if (G.tiltM >= 2.2) { banner('DANGER!', '#ff3a28', 'One more shove and it TILTS', 1.2); Snd.alarm(); }
  tip('nudge', 'Shoving saves balls, but shove too much and the table TILTS.');
}
function tiltOut() {
  G.tilted = true; G.tiltM = 0;
  banner('TILT!', '#ff3a28', 'Flippers dead. Garf is very disappointed in you.', 3);
  Snd.die(); shake(1.0);
  for (const f of flippers) f.on = false;
}
const KEYNAMES = { Slash: '/', KeyZ: 'Z', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ArrowLeft: '←', ArrowRight: '→', Space: 'Space' };
const keyName = c => KEYNAMES[c] || c.replace(/^Key|^Digit/, '');
addEventListener('keydown', e => {
  if (G.vid) { e.preventDefault(); if (!e.repeat && (e.code === 'Escape' || e.code === 'Enter') && performance.now() - G.vidStart > 2500) endSkyVideo(); return; }
  if (rebinding) { e.preventDefault(); if (e.code !== 'Escape') SET[rebinding] = e.code; rebinding = null; saveSettings(); refreshSettings(); return; }
  if (document.activeElement && document.activeElement.id === 'initials') { if (e.code === 'Enter') saveInitials(); return; }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  Snd.start();
  keys[e.code] = true;
  if (e.code === 'KeyM') { Snd.toggleMute(); return; }
  if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowDown') {
    if (G.mode === 'title' && !anyPanelOpen()) { if (e.code !== 'ArrowDown') startGame(); }
    else if (laneBall()) startPlunge(); else if (e.code === 'Space') nudge(0);
  }
  if (e.code === 'ArrowUp' || e.code === 'KeyW') nudge(0);
  if (e.code === 'KeyQ') nudge(1);
  if (e.code === 'KeyE') nudge(-1);
  if (e.code === 'KeyP' || e.code === 'Escape') { if (G.mode === 'play') pauseGame(); else if (G.mode === 'pause' && !anyPanelOpen(true)) resumeGame(); }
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
  swipe.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
  if (laneBall()) { touchPlunge = true; startPlunge(); }
  setFlippers();
});
function endPointer(e) {
  touchSide.delete(e.pointerId);
  const s = swipe.get(e.pointerId); swipe.delete(e.pointerId);
  if (s && performance.now() - s.t < 350) {
    const dx = e.clientX - s.x, dy = s.y - e.clientY;
    if (dy > 70 && dy > Math.abs(dx)) nudge(0);
    else if (Math.abs(dx) > 80) nudge(dx > 0 ? 1 : -1);
  }
  if (touchPlunge && touchSide.size === 0) { touchPlunge = false; releasePlunge(); }
  setFlippers();
}
cvs.addEventListener('pointerup', endPointer);
cvs.addEventListener('pointercancel', endPointer);
cvs.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { for (const k in keys) keys[k] = false; touchSide.clear(); setFlippers(); if (G.mode === 'play') pauseGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play') pauseGame(); });
if ('ontouchstart' in window) document.body.classList.add('touch');

// ---------------- game flow ----------------
function resetTable() {
  G.score = 0; G.ballsLeft = 3; G.balls = []; G.goons = []; G.shots = []; G.temps = []; G.parts = []; G.pops = []; G.beams = []; G.bombs = []; G.msgs = [];
  G.chain = 0; G.mult = 1; G.warpT = 0; G.ts = G.tsTarget = 1; G.flipT = G.reverseT = G.tiltT = G.zeroGT = G.fogT = 0; G.camRot = 0;
  G.bossIdx = 0; G.loop = 0; G.boss = null; G.intermission = 0; G.garf.hits = 0; G.garf.charge = false; G.garf.eat = 'idle'; G.garf.snackT = 14; G.garf.tantrum = 0; G.snack = null;
  G.jp = 0; G.superJP = false; G.ov = 0; G.combo = 0; G.comboT = 0; G.tiltM = 0; G.tilted = false;
  G.stats = { ramps: 0, orbits: 0, bosses: 0, sky: 0 };
  for (const p of G.bumpers) p.lit = false;
  G.pads = [false, false, false]; G.padResetT = 0; G.hoverFire = 0;
  G.slots = [{ lit: false }, { lit: false }, { lit: false }]; G.slotT = 12; G.scare = null; G.hypeT = 0; G.musicCD = 0; G.blastT = 0;
  G.sleighT = 33; G.sleigh = null; G.nft = null; G.rug = null; G.fakes = []; G.nftT = 40; G.halluT = 60; G.heatShown = 0; G.twitchOn = 0; G.twitchWarned = false;
  G.freeT = 0; G.upg = null; G.lagQ = []; G.freeTierT = 45; G.algo = null; G.algoT = 70; G.spx = null; G.spxT = 90;
  G.chain2 = { n: 0, hash: [], pop: [] }; G.emblemT = 0; G.emblemK = 0; G.mkt = { p: 1, peak: 1, hist: [], tick: 0, flash: 0 }; G.bullT = 0;
  flippers[0].len = flippers[1].len = FLIP_LEN;
}
function showOnly(id) { for (const el of document.querySelectorAll('.overlay')) el.classList.toggle('hide', el.id !== id); }
function startGame() {
  Snd.start(); Snd.setScene('game'); applySettings();
  showOnly(null);
  resetTable();
  G.mode = 'play'; document.body.classList.add('playing');
  serveBall();
  spawnBoss();
  for (let i = 0; i < 2; i++) spawnGoon();
  tip('launch', document.body.classList.contains('touch') ? 'Hold the screen, then let go to launch. Hit the flashing ROLEZ bumper for a SKILL SHOT.' : 'Hold SPACE, then let go to launch. Hit the flashing ROLEZ bumper for a SKILL SHOT.');
}
function pauseGame() { if (G.mode !== 'play') return; G.mode = 'pause'; G.plunging = false; for (const k in keys) keys[k] = false; touchSide.clear(); for (const f of flippers) f.on = false; showOnly('pause'); }
function resumeGame() { showOnly(null); G.mode = 'play'; last = performance.now(); }
function quitToMenu() { G.mode = 'title'; document.body.classList.remove('playing'); Snd.setBoss(false); resetTable(); showOnly('title'); refreshBest(); }
function loseBall() {
  G.ballsLeft--; market(-0.35, 'PANIC SELL!'); G.bullT = 0;
  G.chain = 0; G.mult = 1;
  if (G.ballsLeft <= 0) return gameOver();
  const bonus = G.stats.ramps * 2000 + G.stats.orbits * 1500;
  banner(G.tilted ? 'TILTED OUT' : 'DRAINED!', '#ff5a3a', G.ballsLeft === 1 ? 'LAST BALL. No pressure.' : G.ballsLeft + ' balls left', 2);
  Snd.hurt();
  G.flipT = Math.min(G.flipT, 0.3); G.reverseT = 0; G.tiltT = 0; G.zeroGT = 0;
  setTimeout(() => { if (G.mode === 'play') serveBall(); }, 1100);
  void bonus;
}
let lastEntry = -1;
function gameOver() {
  G.mode = 'over'; document.body.classList.remove('playing');
  Snd.gameOver(); Snd.setBoss(false);
  const list = loadScores();
  const rank = list.findIndex(s => G.score > s.s);
  $('overText').textContent = `${G.score.toLocaleString()} tokens burned · ${G.stats.bosses} boss${G.stats.bosses === 1 ? '' : 'es'} scrapped · ${G.stats.ramps} ramps · ${G.stats.orbits} orbits`;
  lastEntry = -1;
  const qualifies = G.score > 0 && (rank >= 0 || list.length < 10);
  $('entry').classList.toggle('hide', !qualifies);
  fillScores($('hsTable2'), list);
  setTimeout(() => { showOnly('over'); if (qualifies) { const i = $('initials'); i.value = localStorage.getItem('rowblexPinballLast') || ''; i.focus(); i.select(); } }, 1000);
}
function saveInitials() {
  const n = ($('initials').value || 'ROW').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'ROW';
  localStorage.setItem('rowblexPinballLast', n);
  const list = loadScores();
  const entry = { n, s: G.score };
  list.push(entry); list.sort((a, b) => b.s - a.s);
  lastEntry = list.indexOf(entry);
  saveScores(list);
  $('entry').classList.add('hide'); $('initials').blur();
  fillScores($('hsTable2'), loadScores());
  refreshBest();
}
function fillScores(el, list) {
  el.innerHTML = list.slice(0, 10).map((s, i) => `<tr class="${i === lastEntry ? 'me' : ''}"><td>${i + 1}.</td><td>${s.n.replace(/[^A-Z0-9]/g, '')}</td><td>${s.s.toLocaleString()}</td></tr>`).join('');
}
function refreshBest() { const l = loadScores(); $('best').textContent = 'Top score: ' + l[0].n + ' · ' + l[0].s.toLocaleString(); }

// ---------------- update ----------------
function update(dt) {
  G.time += dt;
  Snd.update(dt);
  G.shake = Math.max(0, G.shake - dt * 2.4);
  G.punch = Math.max(0, G.punch - dt * 3);
  for (const p of G.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.type === 'cloud') { p.vx *= 0.96; p.vy = p.vy * 0.96 - dt * 1.5; } else { p.vy += 14 * dt; p.vx *= 0.98; } }
  G.parts = G.parts.filter(p => p.life > 0);
  for (const p of G.pops) p.t += dt; G.pops = G.pops.filter(p => p.t < 1.1);
  for (const m of G.msgs) m.t += dt; G.msgs = G.msgs.filter(m => m.t < m.dur);
  G.tipT = Math.max(0, G.tipT - dt);
  if (G.vid || G.mode === 'pause' || G.mode === 'over' && G.balls.length === 0) return;
  updateScare();
  updateArcs(dt);
  updateSleigh(dt);
  updateHeat(dt);
  if (G.hypeT > 0) { G.hypeT = Math.max(0, G.hypeT - dt); if (G.hypeT === 0) G.musicCD = 25; }
  else G.musicCD = Math.max(0, (G.musicCD || 0) - dt);
  if (!G.boss || G.boss.state === 'dying') G.hypeT = Math.min(G.hypeT || 0, 0.01);
  Snd.setBoss(G.mode === 'play' && G.hypeT > 0);
  updateSpaceEx(dt);
  if (G.freeze > 0) { G.freeze -= dt; return; }

  // time scale + camera
  if (G.warpT > 0) { G.warpT -= dt; if (G.warpT <= 0) { G.tsTarget = 1; Snd.tick(false); } else if (Math.floor(G.warpT * 2) !== Math.floor((G.warpT + dt) * 2)) Snd.tick(Math.floor(G.warpT * 2) % 2); }
  G.ts += (G.tsTarget - G.ts) * Math.min(1, dt * 5);
  if (G.flipT > 0) { G.flipT -= dt; if (G.flipT <= 0) { banner('TABLE UNFLIPPED', '#c48aff', '', 1.2); Snd.roar(); } }
  G.camTarget = G.flipT > 0 ? Math.PI : G.tiltT > 0 ? 0.12 * G.tiltDir : 0;
  G.camRot += (G.camTarget - G.camRot) * Math.min(1, dt * 4);
  G.reverseT = Math.max(0, G.reverseT - dt);
  G.tiltT = Math.max(0, G.tiltT - dt);
  G.zeroGT = Math.max(0, G.zeroGT - dt);
  G.fogT = Math.max(0, G.fogT - dt);
  G.nudgeCd = Math.max(0, (G.nudgeCd || 0) - dt);
  G.tiltM = Math.max(0, G.tiltM - dt * 0.45);
  G.gx = G.tiltT > 0 ? 9 * G.tiltDir : 0;
  G.gy = G.zeroGT > 0 ? 4 : G0;
  setFlippers();

  const sdt = dt * G.ts;
  if (G.mode === 'play') {
    G.saveT = Math.max(0, G.saveT - sdt);
    G.chainT -= sdt; if (G.chainT <= 0 && G.chain) { G.chain = 0; G.mult = 1; }
    G.comboT = Math.max(0, G.comboT - sdt); if (G.comboT <= 0) G.lastShot = '';
    if (G.plunging) { G.plunge = Math.min(1.25, G.plunge + dt * 1.0); if (Math.random() < dt * 18) Snd.charge(); }
    updateNFT(sdt); updateFakes(sdt, dt);
    if ((G.nftT = (G.nftT ?? 40) - sdt) <= 0) { G.nftT = rand(50, 75); spawnNFT(); }
    if ((G.halluT = (G.halluT ?? 60) - sdt) <= 0) { G.halluT = rand(55, 85); hallucinate(); }
    updateCabinet(dt); updateFreeTier(sdt); updateAlgo(sdt); checkSpaceEx(sdt); updateMarket(sdt);
    if ((G.spxT = (G.spxT ?? 90) - sdt) <= 0) G.spxT = spaceEx() ? rand(100, 140) : 5;
    if ((G.freeTierT = (G.freeTierT ?? 45) - sdt) <= 0) { if (G.algo || laneBall()) G.freeTierT = 6; else { G.freeTierT = rand(80, 110); freeTier(); } }
    if ((G.algoT = (G.algoT ?? 70) - sdt) <= 0) { if (G.freeT > 0 || laneBall()) G.algoT = 6; else { G.algoT = rand(75, 100); algorithm(); } }
    if (G.blastT > 0 && (G.blastT -= sdt) <= 0) { banner('BELLY BLAST OVER', '#9aff4a', '', 1.2); G.garf.say = '*burp*'; G.garf.sayT = 1.2; }
    if (!G.tilted && (G.slotT -= sdt) <= 0) { G.slotT = rand(14, 22); lightSlot(); }
    if (G.padResetT > 0 && (G.padResetT -= sdt) <= 0) G.pads = [false, false, false];
    G.hoverFire = Math.max(0, (G.hoverFire || 0) - dt);
    if (laneBall() && G.skillLive) G.skillPop = Math.floor(G.time / 0.7) % 3;
  }

  // flippers + balls in adaptive substeps: never more than ~0.1 units of ball travel per step
  let vmax = 0; for (const b of G.balls) if (!b.ramp) vmax = Math.max(vmax, Math.hypot(b.vx, b.vy));
  const flipMoving = flippers.some(f => f.on ? f.ang > f.up : f.ang < f.rest);
  const N = clamp(Math.ceil(Math.max(vmax * sdt / 0.1, flipMoving ? FLIP_UP * 3.25 * sdt / 0.12 : 0)), 6, 40);
  const h = sdt / N;
  for (let s = 0; s < N; s++) {
    for (const f of flippers) {
      const target = f.on ? f.up : f.rest, spd = (f.on ? FLIP_UP : FLIP_DOWN) * (G.freeT > 0 && (f === flippers[0] || f === flippers[1]) ? 0.75 : 1);
      const prev = f.ang;
      if (f.ang < target) f.ang = Math.min(target, f.ang + spd * h); else f.ang = Math.max(target, f.ang - spd * h);
      f.angV = h > 0 ? (f.ang - prev) / h : 0;
    }
    { const f = UPF, target = f.on ? f.up : f.rest, spd = f.on ? 16 : 13, prev = f.ang;
      if (f.ang < target) f.ang = Math.min(target, f.ang + spd * h); else f.ang = Math.max(target, f.ang - spd * h);
      f.angV = h > 0 ? (f.ang - prev) / h : 0; }
    for (const b of G.balls) {
      if (b.ramp) { rideRamp(b, h); continue; }
      if (b.held) continue;
      b.onFlip = null;
      stepBall(b, h);
      if (b.onFlip) b.flipped = true;
    }
    if (G.balls.length > 1) collideBalls();
  }
  for (const f of flippers) f.glow = Math.max(0, f.glow - dt);
  for (const w of walls) if (w.flash) w.flash = Math.max(0, w.flash - dt);

  // per-ball bookkeeping
  for (const b of G.balls) {
    b.wallCd -= dt;
    if (!b.touched) b.spin *= 0.995; b.touched = false;
    b.rot += b.spin * sdt;
    b.volt = Math.max(0, b.volt - sdt); b.fart = Math.max(0, b.fart - sdt); b.hurt = Math.max(0, b.hurt - dt);
    b.trail.push([b.x, b.y]); if (b.trail.length > 12) b.trail.shift();
    trackOrbit(b);
    if (b.held) {
      const m = garfMouth(); b.x = m.x; b.y = m.y; b.vx = b.vy = 0;
      b.held -= dt; if (Math.random() < dt * 8) { Snd.smack(0); shake(0.15); }
      if (b.held <= 0) garfSpit(b);
      continue;
    }
    if (b.ramp) { b.ramp.tick -= dt; if (b.ramp.tick <= 0) { b.ramp.tick = 0.07; sfx.rampTick(Math.abs(b.ramp.v)); } continue; }
    if (b.fart > 0 && Math.random() < 0.6) G.parts.push({ x: b.x, y: b.y, vx: rand(-1, 1), vy: rand(-1, 1), life: 0.7, max: 0.7, col: pick(['#9aff4a', '#6fd22a']), size: rand(0.2, 0.45), type: 'cloud' });
    if (b.volt > 0) {
      if (Math.random() < 0.4) G.parts.push({ x: b.x + rand(-0.6, 0.6), y: b.y + rand(-0.6, 0.6), vx: rand(-5, 5), vy: rand(-5, 5), life: 0.25, max: 0.25, col: '#bfe8ff', size: 0.1, type: 'spark' });
      for (const gn of G.goons) if (!gn.dead && Math.hypot(gn.x - b.x, gn.y - b.y) < 4.5 && Math.random() < dt * 3) { G.beams.push({ x0: b.x, y0: b.y, x1: gn.x, y1: gn.y - 0.4, t: 0.15, col: '#bfe8ff', bolt: true }); hitGoon(gn, null); Snd.zap(); }
    }
    // a ball that sits still on the playfield (not cradled on a flipper) gets a polite kick
    const sp = Math.hypot(b.vx, b.vy);
    b.slow = (b.slow ?? 5) * 0.9 + sp * 0.1; // smoothed, so a ball jittering in a wedge still counts as stuck
    if (b.x < FW && b.slow < 0.6 && b.y < 27 && !b.landing) { b.still += dt; if (b.still > 3) { b.still = 0; b.vy = -14; b.vx = rand(-6, 6); popText(b.x, b.y - 1, 'UNSTUCK!', '#fff'); Snd.boing(); } } else b.still = 0;
    // a ball back on the plunger auto-fires during multiball, or after a long wait
    if (ballInLane(b) && !G.plunging) { b.laneT = (b.laneT || 0) + dt; if (b.laneT > (G.balls.length > 1 ? 1.2 : 15)) { b.laneT = 0; launchBall(b, 0.5); } } else b.laneT = 0;
  }
  for (const b of G.balls) if (!isFinite(b.x + b.y + b.vx + b.vy)) { b.ramp = null; b.layer = null; b.x = LANE_X; b.y = LANE_Y; b.vx = b.vy = 0; b.spin = 0; }
  for (const b of G.balls) if (!b.ramp && (b.x < -1 || b.x > W + 1 || b.y < -2)) { b.x = LANE_X; b.y = LANE_Y; b.vx = b.vy = 0; }
  // drains
  const drained = G.balls.filter(b => !b.ramp && b.x < FW && b.y > DRAIN_Y);
  if (drained.length) {
    G.balls = G.balls.filter(b => !drained.includes(b));
    if (G.mode === 'play' && drained.some(b => b.spx)) popText(CX, 28.5, 'BONUS BALL GONE', '#9ad8ff', true);
    if (G.mode === 'play' && drained.some(b => !b.spx)) { // a SPAXX bonus ball is free to lose, and doesn't count as a ball in play
      if (G.balls.some(b => !b.spx)) { popText(CX, 28.5, 'BALL LOST', '#ff5a3a', true); Snd.hurt(); }
      else if (G.saveT > 0 && !G.tilted) { newBall(); G.saveT = 0; banner('BALL SAVED!', '#7dff6a', 'Garf caught you. He is not happy about it.', 1.8); Snd.walrus(); }
      else loseBall();
    }
  }

  // bumpers spin
  for (const p of G.bumpers) { p.flash = Math.max(0, p.flash - dt); p.spinV += (1.2 - p.spinV) * Math.min(1, dt * 1.5); p.spin += p.spinV * sdt; }

  // Garf spins on his axle in the middle of the compass wheel; every hit spins him faster for a moment
  const g = G.garf;
  g.cd = Math.max(0, (g.cd || 0) - dt); g.flash = Math.max(0, g.flash - dt); g.sayT = Math.max(0, g.sayT - dt);
  updateGarfEating(sdt, dt);
  // Garf lies on his belly on the axle in the middle of the compass wheel and spins; every hit spins him faster
  if (g.eat === 'idle' || g.eat === 'chomp') {
    // he rests on his belly glaring up at the boss; hits and tantrums spin him round on the axle
    g.spin += ((g.tantrum > 0 ? 10 : G.intermission > 0 ? 3.4 : 0) - g.spin) * Math.min(1, dt * 0.7);
    if (g.spin > 0.9) g.ang += g.spin * sdt;
    else { const bs2 = G.boss, want = Math.atan2((bs2 ? bs2.y : 5) - g.y, (bs2 ? bs2.x : CX) - g.x); g.ang += clamp(angDiff(g.ang, want), -sdt * 3, sdt * 3); }
  }
  g.x = CX; g.vx = 0;
  g.chew = Math.max(0, g.chew - dt);
  g.bob += sdt * 8;
  if (G.mode === 'play' && Math.random() < sdt * 0.05) { g.say = pick(GARF_SAY); g.sayT = 1.2; if (Math.random() < 0.5) { Snd.fart(false); fartCloud(g.x + Math.cos(g.ang + Math.PI) * 1.4, g.y + Math.sin(g.ang + Math.PI) * 1.4, Math.cos(g.ang + Math.PI), 6); } }

  // boss
  const bs = G.boss;
  if (bs) {
    bs.t += sdt; bs.flash = Math.max(0, bs.flash - dt); bs.hurt = Math.max(0, bs.hurt - dt); bs.cd = Math.max(0, bs.cd - dt); bs.sayT = Math.max(0, bs.sayT - dt);
    if (bs.state === 'enter') { bs.y += (bs.ty - bs.y) * Math.min(1, sdt * 3); if (Math.abs(bs.y - bs.ty) < 0.05) { bs.state = 'fight'; shake(0.9); Snd.chomp(); bossSay(); tip('boss', 'Shoot up the middle to hit the boss. When you see "!", get ready: a boss move is coming.'); } }
    else if (bs.state === 'fight') {
      const enraged = bs.hp < bs.max * 0.4;
      bs.vx = 0; // the boss holds its ground on the cliff
      const near = G.balls.reduce((a, b) => (!a || b.y < a.y ? b : a), null);
      if (near) bs.face = near.x < bs.x ? -1 : 1;
      if (G.mode === 'play') {
        if (bs.tele) {
          bs.tele.t -= sdt;
          if (bs.tele.t <= 0) { const fn = bs.tele.fn; bs.tele = null; bs.atkT = fn() + rand(-0.5, 1.5); }
        } else {
          bs.atkT -= sdt * (enraged ? 1.35 : 1);
          if (bs.atkT <= 0) { const [name, warn, fn] = pick(ATTACKS[bs.kind]); bs.tele = { name, t: warn, max: warn, fn }; Snd.alarm(); hype(warn + 4); bossSay(name + '!'); }
        }
        if (!bs.tele && Math.random() < sdt * 0.06) bossSay();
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
  if (G.mode === 'play') { G.goonT -= sdt; if (G.goonT <= 0) { G.goonT = G.intermission > 0 ? 1.2 : rand(5, 8); if (G.goons.length < (G.intermission > 0 ? 8 : 3)) spawnGoon(); } }
  for (const gn of G.goons) {
    gn.t += sdt; gn.enter = Math.max(0, gn.enter - sdt);
    if (gn.dead) { gn.dead += dt; continue; }
    gn.x += gn.vx * sdt;
    if (gn.x < 5.6 || gn.x > 14.4) gn.vx = -gn.vx;
    for (const b of G.balls) if (!b.ramp && !b.layer && Math.hypot(b.x - gn.x, b.y - (gn.y - 0.35)) < BR + 0.55) hitGoon(gn, b);
    gn.throwT -= sdt;
    if (gn.throwT <= 0 && G.balls.length && G.mode === 'play') {
      gn.throwT = rand(5, 9);
      const tgt = pick(G.balls); if (tgt.ramp) continue;
      const dx = tgt.x - gn.x, dy = tgt.y - gn.y, d = Math.hypot(dx, dy) || 1;
      G.shots.push({ x: gn.x, y: gn.y - 0.6, vx: dx / d * 7, vy: dy / d * 7, life: 2.5, kind: pick(['wrench', 'plunger', 'chicken']), spin: 0 });
      Snd.throw();
    }
  }
  G.goons = G.goons.filter(gn => !gn.dead || gn.dead < 0.4);
  for (const s of G.shots) {
    s.x += s.vx * sdt; s.y += s.vy * sdt; s.life -= sdt; s.spin += sdt * 14;
    for (const b of G.balls) if (!b.ramp && !b.layer && Math.hypot(b.x - s.x, b.y - s.y) < BR + 0.4) { b.vx += s.vx * 0.9; b.vy += s.vy * 0.9; s.life = 0; b.hurt = 0.4; Snd.bonk(); popText(b.x, b.y - 1, 'BONK!', '#ff9a6a'); burst(s.x, s.y, 8, '#ccc', 6, 0.1, 0.3); }
  }
  G.shots = G.shots.filter(s => s.life > 0);
  for (const bm of G.bombs) { bm.t += sdt; if (bm.t >= bm.dur) { bm.done = true; landBomb(bm); } }
  G.bombs = G.bombs.filter(bm => !bm.done);
  for (const t of G.temps) {
    t.hitCd = Math.max(0, t.hitCd - dt); t.flash = Math.max(0, (t.flash || 0) - dt);
    t.life -= sdt;
    if (t.kind === 'drone') { t.bobT += sdt; t.x += t.vx * sdt; t.vy = Math.cos(t.bobT * 3) * 1.5; t.y += t.vy * sdt; if (t.x < -3 || t.x > FW + 3) t.life = 0; }
    else if (t.kind === 'hairball') { t.x += t.vx * sdt; if (t.x < 2.5 || t.x > FW - 2.5) t.vx = -t.vx; }
    else if (t.kind === 'fruitcake') { t.fuse -= sdt; if (t.fuse <= 0) { t.life = 0; explode(t.x, t.y); } }
  }
  G.temps = G.temps.filter(t => t.life > 0);
  // Major Glare's laser: a thin aiming line first, then the beam sweeps and shoves the ball
  for (const bm of G.beams) {
    if (!bm.laser) { bm.t -= dt; continue; }
    bm.t += sdt;
    const bs2 = G.boss; if (!bs2 || bs2.state !== 'fight') { bm.t = bm.dur; continue; }
    if (bm.t > 1.1) {
      const k = (bm.t - 1.1) / (bm.dur - 1.1), a = bm.a0 + (bm.a1 - bm.a0) * k;
      const dx = Math.cos(a), dy = Math.sin(a), ox = bs2.x, oy = bs2.y + 0.4;
      bm.cur = a;
      if (Math.random() < dt * 10) Snd.spark();
      for (const b of G.balls) {
        if (b.x > FW || b.ramp || b.layer) continue;
        const px = b.x - ox, py = b.y - oy, along = px * dx + py * dy, perp = Math.abs(px * dy - py * dx);
        if (along > 0 && perp < 0.75 && (b.zapCd || 0) <= G.time) { b.zapCd = G.time + 0.5; b.vx += dx * 14; b.vy += dy * 14; b.hurt = 0.4; Snd.zap(); shake(0.5); popText(b.x, b.y - 1, 'GLARED!', '#ff3a28', true); burst(b.x, b.y, 14, '#ff6a4a', 8, 0.12, 0.4); }
      }
    } else bm.cur = bm.a0;
  }
  G.beams = G.beams.filter(bm => bm.laser ? bm.t < bm.dur : bm.t > 0);
}

// ---------------- rendering ----------------
let SC = 20, OX = 0, OY = 0, DPR = 1, HUDH = 78;
let DPR_CAP = 2; // lowered automatically if the device can't keep up
function resize() {
  DPR = Math.min(DPR_CAP, window.devicePixelRatio || 1);
  if (innerWidth * innerHeight * DPR * DPR > 3.5e6) DPR = Math.max(1, Math.sqrt(3.5e6 / (innerWidth * innerHeight))); // keep big screens smooth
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
  const shape = () => { x.beginPath(); x.moveTo(0, 35); x.lineTo(0, 10); x.arc(10, 10, 10, Math.PI, 0); x.lineTo(20, 35); x.closePath(); };
  shape(); x.save(); x.clip();
  // JMS's machine artwork is the playfield (the painted flipper thumbs were removed; the real flippers are drawn on top)
  x.drawImage(ART_IMG, 0, 0, W, H);
  x.fillStyle = 'rgba(8,4,10,0.28)'; x.fillRect(0, 0, W, H); // knock it back a touch so the ball and targets pop
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 0.4px Trebuchet MS, sans-serif';
  x.save(); x.translate(0.87, 15.2); x.rotate(-Math.PI / 2); x.fillStyle = 'rgba(122,208,255,0.8)'; x.fillText('ORBIT', 0, 0); x.restore();
  x.save(); x.translate(17.52, 15.6); x.rotate(-Math.PI / 2); x.fillStyle = 'rgba(122,208,255,0.8)'; x.fillText('ORBIT', 0, 0); x.restore();
  x.restore();
  // walls
  x.lineCap = 'round';
  for (const w of walls) {
    if (!w.draw || w.gate) continue;
    if (w.ay < 10.01 && w.by < 10.01 && Math.hypot(w.ax - 10, w.ay - 10) > 9.9) continue; // the top arch is the cabinet rim
    x.strokeStyle = '#0a0606'; x.lineWidth = w.t * 2 + 0.12; x.beginPath(); x.moveTo(w.ax, w.ay); x.lineTo(w.bx, w.by); x.stroke();
    x.strokeStyle = w.sling ? '#ff9a3a' : w.surf === 'rubber' ? '#e0a020' : w.surf === 'post' ? '#c8c0b0' : '#a89a88'; x.lineWidth = w.t * 2; x.stroke();
    x.strokeStyle = 'rgba(255,240,210,0.35)'; x.lineWidth = w.t * 0.6; x.stroke();
  }
  for (const sg of [-1, 1]) {
    const X = v => CX + sg * (CX - v);
    x.beginPath(); x.moveTo(X(5.0), 20.7); x.lineTo(X(4.65), 22.8); x.lineTo(X(6.4), 24.5); x.closePath();
    x.fillStyle = 'rgba(255,154,58,0.18)'; x.fill();
  }
  // ramp shadows on the playfield
  for (const rp of RAMPS) { x.strokeStyle = 'rgba(0,0,0,0.28)'; x.lineWidth = 1.5; x.lineJoin = 'round'; x.beginPath(); rp.pts.forEach(([px, py], i) => i ? x.lineTo(px + 0.35, py + 0.45) : x.moveTo(px + 0.35, py + 0.45)); x.stroke(); }
  shape(); x.strokeStyle = '#d4a63a'; x.lineWidth = 0.22; x.stroke();
  return c;
}
// the ramps, painted once and laid over the playfield: chrome robot-skeleton rails.
// Each ramp is two thick chrome tubes held apart by spine-like vertebra plates, with hydraulic struts
// down to the playfield, a dark mesh deck, and a steel robot-jaw entrance with glowing red eyes.
function paintRamps() {
  const ppu = 60, c = document.createElement('canvas');
  c.width = W * ppu; c.height = H * ppu;
  const x = c.getContext('2d');
  x.scale(ppu, ppu); x.lineJoin = 'round'; x.lineCap = 'round';
  const RW = 0.7; // rail offset from the centre line
  for (const rp of RAMPS) {
    const P = rp.pts;
    const off = (d, dy = 0, tw = true) => P.map(([px, py], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; const ddx = b[0] - a[0], ddy = b[1] - a[1], l = Math.hypot(ddx, ddy) || 1; const k = tw ? twistAt(rp, rp.cum[i]).c : 1; return [px - ddy / l * d * k, py + ddx / l * d * k + dy]; });
    const line = (pts) => { x.beginPath(); pts.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); };
    const tube = (pts, w) => { // a chrome tube: dark core, steel body, bright specular streak toward the light (top-left)
      line(pts); x.strokeStyle = '#050608'; x.lineWidth = w + 0.08; x.stroke();
      line(pts); x.strokeStyle = '#3a4048'; x.lineWidth = w; x.stroke();
      line(pts); x.strokeStyle = '#8a929c'; x.lineWidth = w * 0.72; x.stroke();
      line(pts); x.strokeStyle = '#c8d0d8'; x.lineWidth = w * 0.4; x.stroke();
      line(pts.map(([px, py]) => [px - w * 0.14, py - w * 0.14])); x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = w * 0.14; x.stroke();
    };
    // 1. cast shadow on the playfield
    line(off(0, 0)); x.save(); x.translate(0.45, 0.6); x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = RW * 2 + 0.5; x.stroke(); x.restore();
    // 2. hydraulic struts down to the playfield (drawn before the deck so the deck sits on top)
    for (let sv = 2.2; sv < rp.len - 1.5; sv += 3.6) {
      const q = rampAt(rp, sv);
      for (const sd of [-1, 1]) {
        const rx = q.x - q.ty * RW * sd, ry = q.y + q.tx * RW * sd, bx = rx + 0.45, by = ry + 0.6;
        x.fillStyle = 'rgba(0,0,0,0.45)'; x.beginPath(); x.ellipse(bx, by, 0.2, 0.13, 0, 0, TAU); x.fill();
        const g = x.createLinearGradient(rx - 0.1, ry, rx + 0.1, ry); g.addColorStop(0, '#2a2e34'); g.addColorStop(0.5, '#d8dee4'); g.addColorStop(1, '#3a3e44');
        x.strokeStyle = '#050608'; x.lineWidth = 0.2; x.beginPath(); x.moveTo(rx, ry); x.lineTo(bx, by); x.stroke();
        x.strokeStyle = g; x.lineWidth = 0.13; x.stroke();
        x.strokeStyle = '#b07020'; x.lineWidth = 0.06; x.beginPath(); x.moveTo(rx + (bx - rx) * 0.55, ry + (by - ry) * 0.55); x.lineTo(bx, by); x.stroke(); // piston rod
      }
    }
    // 3. the deck: dark mesh between the rails
    line(P); x.strokeStyle = 'rgba(12,14,18,0.55)'; x.lineWidth = RW * 2; x.stroke();
    x.save(); line(P); x.lineWidth = RW * 2; x.strokeStyle = 'rgba(0,0,0,0)'; x.stroke();
    x.strokeStyle = 'rgba(120,130,140,0.18)'; x.lineWidth = 0.025;
    for (let sv = 0.2; sv < rp.len; sv += 0.22) { const q = rampAt(rp, sv); x.beginPath(); x.moveTo(q.x - q.ty * RW, q.y + q.tx * RW); x.lineTo(q.x + q.ty * RW, q.y - q.tx * RW); x.stroke(); }
    x.restore();
    // 4. vertebra plates: a ribbed steel bar across the rails with a central spine node, like a robot backbone
    for (let sv = 0.9; sv < rp.len - 0.4; sv += 0.75) {
      const q = rampAt(rp, sv), nx = -q.ty, ny = q.tx, tk = twistAt(rp, sv);
      x.save(); x.translate(q.x, q.y); x.rotate(Math.atan2(ny, nx)); x.scale(Math.max(0.15, Math.abs(tk.c)), 1);
      const g = x.createLinearGradient(0, -0.12, 0, 0.12); g.addColorStop(0, '#e8eef4'); g.addColorStop(0.5, '#7a828c'); g.addColorStop(1, '#2a2e34');
      x.fillStyle = '#050608'; x.beginPath(); x.roundRect(-RW - 0.08, -0.13, RW * 2 + 0.16, 0.26, 0.08); x.fill();
      x.fillStyle = g; x.beginPath(); x.roundRect(-RW - 0.04, -0.09, RW * 2 + 0.08, 0.18, 0.06); x.fill();
      x.fillStyle = '#050608'; x.beginPath(); x.ellipse(0, 0, 0.2, 0.16, 0, 0, TAU); x.fill();
      const n = x.createRadialGradient(-0.05, -0.05, 0.01, 0, 0, 0.17); n.addColorStop(0, '#ffffff'); n.addColorStop(0.5, '#9aa2ac'); n.addColorStop(1, '#30343a');
      x.fillStyle = n; x.beginPath(); x.ellipse(0, 0, 0.16, 0.12, 0, 0, TAU); x.fill();
      x.fillStyle = '#1a1c20'; for (const bx of [-RW * 0.62, RW * 0.62]) { x.beginPath(); x.arc(bx, 0, 0.035, 0, TAU); x.fill(); } // bolts
      x.restore();
    }
    // 4b. corkscrew bands: a steel ribbon wrapping round the twist so it reads as a spiral
    for (const [a, b2, turns] of rp.twists || []) {
      const s0 = a * rp.len, s1 = b2 * rp.len, n = Math.round(turns * 10);
      for (let k = 0; k < n; k++) {
        const sv = s0 + (k + 0.5) / n * (s1 - s0), q = rampAt(rp, sv), tk = twistAt(rp, sv);
        if (tk.sn > 0) continue; // only the half of the band that passes over the top
        x.save(); x.translate(q.x, q.y); x.rotate(Math.atan2(q.tx, -q.ty) + 0.5);
        const g = x.createLinearGradient(-RW, 0, RW, 0); g.addColorStop(0, '#2a2e34'); g.addColorStop(0.5, '#e8eef4'); g.addColorStop(1, '#2a2e34');
        x.fillStyle = g; x.beginPath(); x.roundRect(-RW * 1.15, -0.07, RW * 2.3, 0.14, 0.06); x.fill();
        x.restore();
      }
    }
    // 5. the chrome rails themselves, with a thin accent line in the ramp's colour along the inside edge
    for (const d of [-RW, RW]) tube(off(d), 0.24);
    for (const d of [-RW + 0.16, RW - 0.16]) { line(off(d)); x.strokeStyle = rp.col + '66'; x.lineWidth = 0.03; x.stroke(); }
    // 6. robot-jaw entrance: a steel brow with two red eyes, and teeth over the mouth
    const m = rp.mouth, cxm = (m.x0 + m.x1) / 2, wm = m.x1 - m.x0;
    x.save(); x.translate(cxm, 15.55);
    const brow = x.createLinearGradient(0, -0.45, 0, 0.45); brow.addColorStop(0, '#f0f4f8'); brow.addColorStop(0.45, '#8a929c'); brow.addColorStop(1, '#22262c');
    x.fillStyle = '#050608'; x.beginPath(); x.moveTo(-wm / 2 - 0.25, 0.35); x.lineTo(-wm / 2 - 0.1, -0.45); x.lineTo(wm / 2 + 0.1, -0.45); x.lineTo(wm / 2 + 0.25, 0.35); x.closePath(); x.fill();
    x.fillStyle = brow; x.beginPath(); x.moveTo(-wm / 2 - 0.17, 0.29); x.lineTo(-wm / 2 - 0.04, -0.38); x.lineTo(wm / 2 + 0.04, -0.38); x.lineTo(wm / 2 + 0.17, 0.29); x.closePath(); x.fill();
    for (const ex of [-0.42, 0.42]) { // eye sockets (the glow is animated in render)
      x.fillStyle = '#050608'; x.beginPath(); x.ellipse(ex, -0.08, 0.2, 0.13, 0, 0, TAU); x.fill();
      x.fillStyle = '#5a0a06'; x.beginPath(); x.ellipse(ex, -0.08, 0.13, 0.08, 0, 0, TAU); x.fill();
    }
    x.fillStyle = '#d8dee4'; x.strokeStyle = '#050608'; x.lineWidth = 0.03;
    for (let i = 0; i < 5; i++) { const tx = -wm / 2 + 0.25 + i * (wm - 0.5) / 4; x.beginPath(); x.rect(tx - 0.09, 0.2, 0.18, 0.2); x.fill(); x.stroke(); }
    x.font = '900 0.26px Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = rp.col;
    x.fillText(rp.label || (rp.side < 0 ? 'SLIME' : 'ROLEZ'), 0, -0.33 + 0.12);
    x.restore();
  }
  return c;
}
// the floating arena deck, painted once: hover shadow, light beams, stone sides, tiled top, raised rims, pads
function paintDeck() {
  const ppu = 60, c = document.createElement('canvas');
  c.width = W * ppu; c.height = H * ppu;
  const x = c.getContext('2d');
  x.scale(ppu, ppu); x.lineJoin = 'round'; x.lineCap = 'round';
  const poly = (P, dx = 0, dy = 0) => { P.forEach(([px, py], i) => i ? x.lineTo(px + dx, py + dy) : x.moveTo(px + dx, py + dy)); x.closePath(); };
  const deck = (dx = 0, dy = 0) => { x.beginPath(); poly(DECK_OUT, dx, dy); poly(DECK_VOID, dx, dy); };
  // 1. shadow far below: it hovers
  x.save(); x.filter = 'blur(6px)'; x.fillStyle = 'rgba(0,0,0,0.5)'; deck(0.7, 1.1); x.fill('evenodd'); x.restore();
  // 2. support light beams fanning down to the playfield
  for (const [bx, by] of [[2.0, 8.4], [7.0, 8.4], [4.8, 9.6], [1.8, 5.2], [7.2, 3.6]]) {
    const g = x.createLinearGradient(bx, by, bx + 0.5, by + 1.6); g.addColorStop(0, 'rgba(110,240,255,0.55)'); g.addColorStop(1, 'rgba(110,240,255,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(bx - 0.25, by); x.lineTo(bx + 0.25, by); x.lineTo(bx + 0.95, by + 1.7); x.lineTo(bx - 0.05, by + 1.7); x.closePath(); x.fill();
  }
  // 3. the slab's thickness: dark stone sides
  for (let k = 6; k >= 1; k--) { x.fillStyle = k === 6 ? '#0c0a0e' : `rgb(${40 + k * 4},${36 + k * 4},${44 + k * 4})`; deck(0, k * 0.07); x.fill('evenodd'); }
  // cyan glow strip under the lip
  x.strokeStyle = 'rgba(110,240,255,0.6)'; x.lineWidth = 0.05; x.beginPath(); poly(DECK_OUT, 0, 0.36); x.stroke();
  // 4. the top surface: worn stone tiles
  x.save(); deck(); x.clip('evenodd');
  const g = x.createLinearGradient(1.3, 2.6, 7.6, 9.8); g.addColorStop(0, '#8a8a92'); g.addColorStop(0.5, '#6a6874'); g.addColorStop(1, '#4a4652');
  x.fillStyle = g; x.fillRect(0, 0, 10, 12);
  x.strokeStyle = 'rgba(20,18,24,0.45)'; x.lineWidth = 0.035;
  for (let gx = 1.3; gx < 8; gx += 0.75) { x.beginPath(); x.moveTo(gx, 2); x.lineTo(gx, 10); x.stroke(); }
  for (let gy = 2.6, r = 0; gy < 10; gy += 0.75, r++) { x.beginPath(); x.moveTo(1, gy); x.lineTo(8, gy); x.stroke(); }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)'; x.fillRect(1.3 + rnd() * 6.3, 2.6 + rnd() * 7, 0.75, 0.75); }
  // a glowing circuit groove running round the U
  x.strokeStyle = 'rgba(110,240,255,0.35)'; x.lineWidth = 0.06;
  x.beginPath(); x.moveTo(2.25, 4.6); x.lineTo(2.25, 7.9); x.lineTo(4.4, 8.6); x.lineTo(6.6, 7.9); x.lineTo(6.6, 3.2); x.stroke();
  // rim of the open middle: a dark bevel so the hole reads as a drop
  x.restore();
  // the hole: a dark drop with the slab's inner wall showing on the far edges
  { const vg = x.createLinearGradient(3.2, 3, 5.6, 6.6); vg.addColorStop(0, 'rgba(0,0,0,0.55)'); vg.addColorStop(1, 'rgba(0,10,20,0.25)'); x.fillStyle = vg; x.beginPath(); poly(DECK_VOID); x.fill();
    x.save(); x.beginPath(); poly(DECK_VOID); x.clip(); x.fillStyle = '#2c2a32'; x.beginPath(); poly(DECK_VOID); poly(DECK_VOID.map(([a, b]) => [a, b + 0.4]).reverse()); x.fill('evenodd'); x.restore(); }
  x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = 0.12; x.beginPath(); poly(DECK_VOID); x.stroke();
  x.strokeStyle = 'rgba(180,240,255,0.5)'; x.lineWidth = 0.03; x.beginPath(); poly(DECK_VOID, -0.05, -0.05); x.stroke();
  // 5. pads: round daises
  for (const [px, py] of PADS) {
    x.fillStyle = '#16141a'; x.beginPath(); x.ellipse(px, py + 0.06, 0.55, 0.5, 0, 0, TAU); x.fill();
    const pg = x.createRadialGradient(px - 0.15, py - 0.15, 0.05, px, py, 0.5); pg.addColorStop(0, '#b8b6c0'); pg.addColorStop(1, '#3a3842');
    x.fillStyle = pg; x.beginPath(); x.arc(px, py, 0.46, 0, TAU); x.fill();
    x.strokeStyle = '#1a3a44'; x.lineWidth = 0.06; x.beginPath(); x.arc(px, py, 0.3, 0, TAU); x.stroke();
    x.beginPath(); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU - Math.PI / 2; x.lineTo(px + Math.cos(a) * 0.18, py + Math.sin(a) * 0.18); } x.closePath(); x.fillStyle = '#1a3a44'; x.fill();
  }
  // 6. raised rims (outer walls) and low inner rails
  for (const w of UP_WALLS) {
    const seg = (wd, col, dx = 0, dy = 0) => { x.strokeStyle = col; x.lineWidth = wd; x.beginPath(); x.moveTo(w.ax + dx, w.ay + dy); x.lineTo(w.bx + dx, w.by + dy); x.stroke(); };
    const wd = w.inner ? 0.24 : 0.36;
    seg(wd + 0.1, '#0a080c', 0.04, 0.12);
    seg(wd, w.inner ? '#5a5866' : '#7a7884', 0, 0.06);
    seg(wd * 0.75, w.inner ? '#8a8896' : '#a8a6b2');
    seg(wd * 0.25, 'rgba(255,255,255,0.7)', -0.04, -0.05);
    if (!w.inner) seg(0.04, 'rgba(110,240,255,0.8)', 0, 0.12);
  }
  // 7. a little brass plate for the name
  x.save(); x.translate(2.55, 7.95); x.rotate(0.39);
  x.font = '900 0.26px Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#05080a'; x.fillText('SKY ARENA', 0.03, 0.03); x.fillStyle = '#6af0ff'; x.fillText('SKY ARENA', 0, 0);
  x.restore();
  return c;
}
// live parts of the arena: ghost of any ball underneath, lit pads, the little flipper, the hover platform
function drawSkyArena() {
  ctx.drawImage(DECK_LAYER, 0, 0, W, H);
  for (const b of G.balls) if (!b.layer && b.y < 10.5 && inPoly(b.x, b.y, DECK_OUT) && !inPoly(b.x, b.y, DECK_VOID)) {
    ctx.strokeStyle = 'rgba(255,220,140,0.55)'; ctx.lineWidth = 0.07; ctx.setLineDash([0.15, 0.12]);
    ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  for (let i = 0; i < PADS.length; i++) {
    const [px, py] = PADS[i], on = G.pads[i], k = on ? 0.75 + Math.sin(G.time * 10 + i) * 0.25 : 0.18 + Math.sin(G.time * 3 + i * 2) * 0.08;
    const gl = ctx.createRadialGradient(px, py, 0.05, px, py, on ? 1.0 : 0.5); gl.addColorStop(0, `rgba(140,250,255,${k})`); gl.addColorStop(1, 'rgba(110,240,255,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(px, py, on ? 1.0 : 0.5, 0, TAU); ctx.fill();
    if (on) { ctx.fillStyle = '#e8ffff'; ctx.beginPath(); ctx.arc(px, py, 0.12, 0, TAU); ctx.fill(); }
  }
  // mini flipper: chrome blade on a cyan pivot
  const f = UPF, dx = -Math.cos(f.ang), dy = Math.sin(f.ang), L = f.len;
  ctx.save(); ctx.translate(f.px, f.py); ctx.rotate(Math.atan2(dy, dx));
  ctx.fillStyle = '#050608'; ctx.beginPath(); ctx.moveTo(0, -UPF_R0 - 0.05); ctx.lineTo(L, -UPF_R1 - 0.05); ctx.arc(L, 0, UPF_R1 + 0.05, -Math.PI / 2, Math.PI / 2); ctx.lineTo(0, UPF_R0 + 0.05); ctx.arc(0, 0, UPF_R0 + 0.05, Math.PI / 2, -Math.PI / 2); ctx.fill();
  const fg = ctx.createLinearGradient(0, -UPF_R0, 0, UPF_R0); fg.addColorStop(0, '#f4f8fc'); fg.addColorStop(0.5, '#8a929c'); fg.addColorStop(1, '#2a2e34');
  ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(0, -UPF_R0); ctx.lineTo(L, -UPF_R1); ctx.arc(L, 0, UPF_R1, -Math.PI / 2, Math.PI / 2); ctx.lineTo(0, UPF_R0); ctx.arc(0, 0, UPF_R0, Math.PI / 2, -Math.PI / 2); ctx.fill();
  ctx.fillStyle = f.on ? '#c8ffff' : '#3ac8e0'; ctx.beginPath(); ctx.arc(0, 0, 0.1, 0, TAU); ctx.fill();
  ctx.restore();
  // hover platform: floats over the open middle on light beams; flashes when it fires
  const hx = HOVER.x, hy = HOVER.y + Math.sin(G.time * 1.6) * 0.12, fire = G.hoverFire || 0, lit = G.pads.filter(Boolean).length;
  for (let k = -1; k <= 1; k++) {
    const bg = ctx.createLinearGradient(hx, hy, hx, hy + 2.6); bg.addColorStop(0, `rgba(110,240,255,${0.35 + fire * 0.4})`); bg.addColorStop(1, 'rgba(110,240,255,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(hx + k * 0.5 - 0.12, hy + 0.2); ctx.lineTo(hx + k * 0.5 + 0.12, hy + 0.2); ctx.lineTo(hx + k * 0.9 + 0.3, hy + 2.6); ctx.lineTo(hx + k * 0.9 - 0.3, hy + 2.6); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(hx + 0.3, hy + 0.5, 1.1, 0.35, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2a2832'; ctx.beginPath(); ctx.ellipse(hx, hy + 0.14, 1.05, 0.4, 0, 0, TAU); ctx.fill();
  const tg = ctx.createLinearGradient(hx, hy - 0.4, hx, hy + 0.3); tg.addColorStop(0, '#b0aebc'); tg.addColorStop(1, '#55525e');
  ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(hx, hy, 1.0, 0.36, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 3; i++) { ctx.fillStyle = i < lit || fire > 0 ? '#9af6ff' : '#1a3a44'; ctx.beginPath(); ctx.arc(hx - 0.45 + i * 0.45, hy, 0.1, 0, TAU); ctx.fill(); }
  if (fire > 0) { const gl = ctx.createRadialGradient(hx, hy, 0.1, hx, hy, 2.2); gl.addColorStop(0, `rgba(160,250,255,${fire * 0.6})`); gl.addColorStop(1, 'rgba(110,240,255,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(hx, hy, 2.2, 0, TAU); ctx.fill(); }
}
// animated bits on the ramps: red eyes that flare, and running lights that chase along the rails
function drawRampLights() {
  for (const rp of RAMPS) {
    const m = rp.mouth, cxm = (m.x0 + m.x1) / 2, hot = G.balls.some(b => b.ramp && b.ramp.r === rp);
    const pulse = 0.55 + Math.sin(G.time * 4 + rp.side) * 0.25 + (hot ? 0.4 : 0);
    for (const ex of [-0.42, 0.42]) {
      const gx = cxm + ex, gy = 15.47;
      const gl = ctx.createRadialGradient(gx, gy, 0.02, gx, gy, 0.45); gl.addColorStop(0, `rgba(255,60,30,${Math.min(1, pulse)})`); gl.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(gx, gy, 0.45, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd0c0'; ctx.beginPath(); ctx.ellipse(gx, gy, 0.06, 0.04, 0, 0, TAU); ctx.fill();
    }
    const n = 4, sp = hot ? 22 : 6;
    for (let k = 0; k < n; k++) {
      const sv = (G.time * sp + k * rp.len / n) % rp.len, q = rampAt(rp, sv);
      for (const sd of [-1, 1]) {
        const tc = twistAt(rp, sv).c, lx = q.x - q.ty * 0.7 * sd * tc, ly = q.y + q.tx * 0.7 * sd * tc;
        const gl = ctx.createRadialGradient(lx, ly, 0.01, lx, ly, 0.3); gl.addColorStop(0, hot ? 'rgba(255,240,200,0.95)' : 'rgba(255,50,30,0.8)'); gl.addColorStop(1, 'rgba(255,0,0,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(lx, ly, 0.3, 0, TAU); ctx.fill();
      }
    }
  }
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
const DIAL_PAL = { green: ['#6cff8a', '#1fae48', '#0a3a18'], gold: ['#fff07a', '#f0b414', '#5a3a04'], blue: ['#bfe8ff', '#3a8ad0', '#0a2040'], purple: ['#e8b0ff', '#9a3ae0', '#2a0a48'], red: ['#ffb0a0', '#e02a1a', '#4a0806'] };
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

// a flame aura round Rowblex so he is easy to track: a hot ring plus flame tongues streaming back from his motion
function drawFlame(b, lift) {
  const sp = Math.hypot(b.vx, b.vy), R0 = BR * lift, t = G.time;
  const dx = sp > 0.5 ? -b.vx / sp : 0, dy = sp > 0.5 ? -b.vy / sp : 1; // flames stream behind him (or rise when still)
  const len = R0 * (2.6 + Math.min(sp, 40) / 10);
  const hot = b.volt > 0 ? ['rgba(190,235,255,', 'rgba(90,170,255,'] : ['rgba(255,230,120,', 'rgba(255,90,20,'];
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // outer glow
  const gl = ctx.createRadialGradient(b.x, b.y, R0 * 0.8, b.x, b.y, R0 * 3.6);
  gl.addColorStop(0, hot[1] + '0.75)'); gl.addColorStop(0.5, hot[1] + '0.3)'); gl.addColorStop(1, hot[1] + '0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(b.x, b.y, R0 * 3.6, 0, TAU); ctx.fill();
  // flame tongues
  for (let i = 0; i < 5; i++) {
    const off = (i - 2) * 0.32 + Math.sin(t * 13 + i * 2.1) * 0.12, a = Math.atan2(dy, dx) + off;
    const L = len * (0.65 + 0.35 * Math.abs(Math.sin(t * 17 + i * 1.7))), cx = Math.cos(a), cy = Math.sin(a);
    const tx = b.x + cx * (R0 * 1.3 + L), ty = b.y + cy * (R0 * 1.3 + L), nx = -cy * R0 * 0.8, ny = cx * R0 * 0.8;
    const fg = ctx.createLinearGradient(b.x, b.y, tx, ty); fg.addColorStop(0, hot[0] + '1)'); fg.addColorStop(0.5, hot[1] + '0.85)'); fg.addColorStop(1, hot[1] + '0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(b.x + nx, b.y + ny);
    ctx.quadraticCurveTo(b.x + cx * R0 * 1.4 + nx * 1.1, b.y + cy * R0 * 1.4 + ny * 1.1, tx, ty);
    ctx.quadraticCurveTo(b.x + cx * R0 * 1.4 - nx * 1.1, b.y + cy * R0 * 1.4 - ny * 1.1, b.x - nx, b.y - ny); ctx.closePath(); ctx.fill();
  }
  // hot ring right round the shell
  ctx.strokeStyle = hot[0] + (0.75 + Math.sin(t * 20) * 0.2) + ')'; ctx.lineWidth = 0.14; ctx.beginPath(); ctx.arc(b.x, b.y, R0 * 1.25, 0, TAU); ctx.stroke();
  ctx.restore();
}
function drawBall(b) {
  const lift = b.ramp ? 1.14 : b.layer ? 1.07 : 1;
  if (b.trail.length > 2) {
    ctx.strokeStyle = b.volt > 0 ? 'rgba(160,220,255,0.35)' : b.fart > 0 ? 'rgba(154,255,74,0.3)' : 'rgba(255,200,120,0.12)';
    ctx.lineWidth = BR * 1.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.trail[0][0], b.trail[0][1]); for (const [x, y] of b.trail) ctx.lineTo(x, y); ctx.stroke();
  }
  if (b.ramp || b.layer) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(b.x + 0.35, b.y + 0.45, BR, BR * 0.8, 0, 0, TAU); ctx.fill(); }
  if (b.volt > 0) { const gl = ctx.createRadialGradient(b.x, b.y, 0.2, b.x, b.y, 1.8); gl.addColorStop(0, 'rgba(160,220,255,0.7)'); gl.addColorStop(1, 'rgba(160,220,255,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(b.x, b.y, 1.8, 0, TAU); ctx.fill(); }
  if (b.spx) { drawSpxBall(b, lift); return; }
  drawFlame(b, lift);
  const art = BALL_ART[b.hurt > 0 ? 1 : 0], size = art.span * BR / 0.28 * lift;
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.drawImage(art, -size / 2, -size / 2, size, size); ctx.restore();
  if (b.volt > 0 && Math.random() < 0.5) bolt(b.x, b.y, b.x + rand(-1.5, 1.5), b.y + rand(-1.5, 1.5), '#dff4ff', 0.05);
}
function drawSnack(sn) {
  const drop = Math.max(0, sn.dropT), y = sn.y - drop * 6, s = 1 + Math.sin(G.time * 6) * 0.06;
  if (drop <= 0) { ctx.strokeStyle = `rgba(255,210,74,${0.4 + Math.sin(G.time * 10) * 0.3})`; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.arc(sn.x, sn.y, 0.85, 0, TAU); ctx.stroke(); }
  ctx.save(); ctx.translate(sn.x, y); ctx.scale(s, s); ctx.rotate(Math.sin(G.time * 3) * 0.2);
  if (sn.kind === 'fish') {
    ctx.fillStyle = '#7a9aa8'; ctx.beginPath(); ctx.ellipse(0, 0, 0.55, 0.28, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.45, 0); ctx.lineTo(-0.8, -0.28); ctx.lineTo(-0.8, 0.28); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2a3a40'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.ellipse(0, 0, 0.55, 0.28, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#000'; ctx.font = 'bold 0.3px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('x', 0.32, -0.05);
    ctx.fillStyle = 'rgba(154,255,74,0.6)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-0.2 + i * 0.2, -0.45 - Math.sin(G.time * 4 + i) * 0.1, 0.06, 0, TAU); ctx.fill(); } // stink
  } else if (sn.kind === 'donut') {
    ctx.fillStyle = '#c8884a'; ctx.beginPath(); ctx.arc(0, 0, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7dff6a'; ctx.beginPath(); ctx.arc(0, 0, 0.42, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.arc(0, 0, 0.16, 0, TAU); ctx.fill();
    for (let i = 0; i < 7; i++) { ctx.fillStyle = ['#ff4a8a', '#ffd24a', '#4ad0ff'][i % 3]; const a = i * 0.9; ctx.fillRect(Math.cos(a) * 0.3 - 0.03, Math.sin(a) * 0.3 - 0.03, 0.08, 0.04); }
  } else {
    const p = PROPS[sn.kind]; if (p) ctx.drawImage(p.tex, -p.w * 0.7, -p.h * 0.7, p.w * 1.4, p.h * 1.4);
  }
  ctx.restore();
}
// the boss's rocky perch at the top of the table
function drawCliff(x, y) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0.25, 0.9, 2.9, 0.7, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-2.7, 0); ctx.lineTo(-2.2, -0.25); ctx.lineTo(-0.8, -0.18); ctx.lineTo(0.6, -0.3); ctx.lineTo(2.3, -0.15); ctx.lineTo(2.8, 0.1);
  ctx.lineTo(2.2, 0.9); ctx.lineTo(1.0, 1.5); ctx.lineTo(0.2, 1.1); ctx.lineTo(-0.9, 1.6); ctx.lineTo(-2.0, 1.0); ctx.closePath();
  const rock = ctx.createLinearGradient(0, -0.3, 0, 1.6); rock.addColorStop(0, '#8a7a6a'); rock.addColorStop(0.3, '#5a4a40'); rock.addColorStop(1, '#2a2020');
  ctx.fillStyle = rock; ctx.fill(); ctx.strokeStyle = '#140d12'; ctx.lineWidth = 0.08; ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.05;
  ctx.beginPath(); ctx.moveTo(-1.6, 0.2); ctx.lineTo(-1.1, 0.8); ctx.moveTo(0.4, 0.1); ctx.lineTo(0.9, 0.9); ctx.lineTo(0.6, 1.2); ctx.moveTo(1.8, 0.2); ctx.lineTo(1.6, 0.7); ctx.stroke();
  ctx.fillStyle = '#ff7a2a'; ctx.globalAlpha = 0.6; ctx.fillRect(-0.15, 0.4, 0.06, 0.7); ctx.fillRect(1.2, 0.3, 0.05, 0.5); ctx.globalAlpha = 1; // lava cracks
  ctx.restore();
}
function lamp(x, y, on, col, r = 0.26) {
  ctx.fillStyle = on ? col : 'rgba(40,28,20,0.9)';
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  if (on) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#0a0606'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
}

function render() {
  const cw = innerWidth, ch = innerHeight;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const warp = G.warpT > 0;
  const bg = ctx.createRadialGradient(cw / 2, ch / 2, 50, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
  bg.addColorStop(0, warp ? '#0e2236' : G.fogT > 0 ? '#1a2a0c' : G.tilted ? '#300a08' : '#24120e'); bg.addColorStop(1, '#070405');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, cw, ch);
  if (cw > SC * W + 380) drawSidePanels(cw, ch);

  const sh = G.shake * 0.4, zoom = 1 + G.punch * 0.025;
  ctx.save();
  ctx.translate(OX + rand(-sh, sh) * SC, OY + rand(-sh, sh) * SC);
  ctx.rotate(G.camRot);
  ctx.scale(SC * zoom, SC * zoom);
  ctx.translate(-W / 2, -H / 2);

  ctx.drawImage(TABLE, 0, 0, W, H);
  drawElectric();
  drawHeat();
  ctx.strokeStyle = '#d4a63a'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.moveTo(FW, 6.2); ctx.lineTo(FW, 12.5); ctx.stroke();
  for (const w of walls) if (w.flash > 0) { ctx.strokeStyle = `rgba(255,240,140,${w.flash * 5})`; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(w.ax, w.ay); ctx.lineTo(w.bx, w.by); ctx.stroke(); }
  // playfield lamps: overvolt progress at the orbit entrances, jackpot progress in front of the ramps
  for (let i = 0; i < 3; i++) { lamp(0.87, 19.6 - i * 0.7, G.ov > i, '#7ad0ff', 0.22); lamp(17.52, 19.6 - i * 0.7, G.ov > i, '#7ad0ff', 0.22); }
  for (let i = 0; i < 3; i++) { const on = G.jp > i || G.superJP; lamp(4.3 + (i - 1) * 0.62, 18.2, on, '#ffd24a', 0.22); lamp(12.1 + (i - 1) * 0.62, 18.2, on, '#ffd24a', 0.22); }
  if (G.superJP && Math.floor(G.time * 6) % 2) { ctx.fillStyle = 'rgba(255,210,74,0.8)'; ctx.font = '900 0.6px Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('SUPER JACKPOT', CX, 17.0); }
  // plunger
  const pl = G.plunging ? Math.min(1, G.plunge) : 0;
  ctx.fillStyle = '#5a4a38'; ctx.fillRect(FW + 0.35, 34.25 + pl * 0.9, 1.1, 1.2);
  ctx.fillStyle = '#d4a63a'; ctx.fillRect(FW + 0.25, 34.15 + pl * 0.9, 1.3, 0.25);
  if (G.plunging) { ctx.fillStyle = `hsl(${120 - pl * 120},90%,55%)`; ctx.fillRect(FW + 0.15, 33.6 - pl * 7, 0.2, pl * 7); }

  // ROLEZ bumpers (the skill-shot target blinks while the ball waits on the plunger)
  G.bumpers.forEach((p, i) => {
    // each watch has its own face colour (purple, green, red); a lit one glows gold round the rim
    if (p.lit) { const gl = ctx.createRadialGradient(p.x, p.y, p.r * 0.8, p.x, p.y, p.r * 1.7); gl.addColorStop(0, `rgba(255,210,74,${0.6 + Math.sin(G.time * 8) * 0.2})`); gl.addColorStop(1, 'rgba(255,210,74,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.7, 0, TAU); ctx.fill(); }
    drawShield(p.x, p.y, p.r * 0.95, p.spin, [DIALS.purple, DIALS.green, DIALS.red][G.bumpers.indexOf(p)] || DIALS.green, p.flash);
    const sk = G.skillLive && laneBall() && i === G.skillPop;
    if (p.lit || sk) { ctx.strokeStyle = sk ? `rgba(125,255,106,${0.5 + Math.sin(G.time * 12) * 0.4})` : `rgba(255,210,74,${0.5 + Math.sin(G.time * 8) * 0.3})`; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 0.35, 0, TAU); ctx.stroke(); }
  });
  drawCabinetFloor();
  drawMarket(); drawChain(); // on the playfield floor between the ramp entrances and Garf
  drawEmblem();
  // temp bumpers
  for (const t of G.temps) {
    if (t.kind === 'drone') { drawSpr(ART.mobs.drone[Math.floor(G.time * 10) % ART.mobs.drone.length], t.x, t.y + 0.6, t.vx > 0 ? 1 : -1, 1, 1, t.flash); continue; }
    if (t.kind === 'fruitcake') { const p = PROPS.fruitcake; const s = 1 + (t.fuse < 0.6 ? Math.sin(G.time * 40) * 0.15 : 0); ctx.save(); ctx.translate(t.x, t.y); ctx.scale(s, s); ctx.drawImage(p.tex, -0.6, -0.56, 1.2, 1.12); ctx.restore(); ctx.strokeStyle = `rgba(255,60,30,${0.25 + (t.fuse < 0.8 ? 0.35 * (Math.floor(G.time * 12) % 2) : 0)})`; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.arc(t.x, t.y, 4, 0, TAU); ctx.stroke(); continue; }
    ctx.globalAlpha = Math.min(1, t.life);
    if (t.kind === 'ad') { // RECOMMENDED FOR YOU: a pink sponsored-post puck
      const pop = Math.min(1, (21 - t.life) * 4);
      ctx.save(); ctx.translate(t.x, t.y); ctx.scale(pop, pop);
      ctx.fillStyle = '#1a0014'; ctx.beginPath(); ctx.arc(0, 0, t.r + 0.1, 0, TAU); ctx.fill();
      ctx.fillStyle = t.flash > 0 ? '#ffd0f4' : '#ff4ad0'; ctx.beginPath(); ctx.arc(0, 0, t.r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 0.42px Impact, sans-serif'; ctx.fillText('AD', 0, 0.02);
      ctx.restore(); ctx.globalAlpha = 1; continue;
    }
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
  // Garf, lying on his belly and spinning on his axle in the compass wheel
  const g = G.garf, m = ART.mount;
  const gi = g.flash > 0 ? m.length - 1 : Math.floor(g.bob) % (m.length - 2);
  drawSlots();
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(g.x + 0.2, g.y + 0.3, g.r + 0.15, 0, TAU); ctx.fill();
  if (G.blastT > 0) { const gl = ctx.createRadialGradient(g.x, g.y, 0.5, g.x, g.y, 2.6); gl.addColorStop(0, `rgba(120,255,60,${0.35 + Math.sin(G.time * 12) * 0.15})`); gl.addColorStop(1, 'rgba(120,255,60,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(g.x, g.y, 2.6, 0, TAU); ctx.fill(); }
  if (g.eat === 'mouth' || g.eat === 'hungry' && G.snack && G.snack.dropT <= 0) {
    const mo = garfMouth(), gl = ctx.createRadialGradient(mo.x, mo.y, 0.1, mo.x, mo.y, 1.6);
    gl.addColorStop(0, 'rgba(160,255,120,0.45)'); gl.addColorStop(1, 'rgba(160,255,120,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(mo.x, mo.y, 1.6, 0, TAU); ctx.fill();
  }
  ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.ang);
  const chew = g.chew > 0 ? 1 + Math.sin(G.time * 30) * 0.08 : g.eat === 'hungry' ? 1 + Math.sin(G.time * 8) * 0.05 : 1;
  ctx.scale(chew, 2 - chew);
  const GT = GARF_TOP; ctx.drawImage(GT, -GT.ww / 2, -GT.hh / 2, GT.ww, GT.hh);
  if (g.eat === 'mouth' || g.eat === 'hungry' || g.chew > 0) { // jaws open under the moustache
    const o = g.chew > 0 ? 0.5 + Math.abs(Math.sin(G.time * 25)) * 0.5 : 0.8 + Math.sin(G.time * 9) * 0.2;
    ctx.fillStyle = '#2a0406'; ctx.beginPath(); ctx.ellipse(1.62, 0, 0.26 * o + 0.06, 0.3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d0506a'; ctx.beginPath(); ctx.ellipse(1.58, 0, 0.12 * o, 0.16, 0, 0, TAU); ctx.fill();
  }
  if (g.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, g.flash * 6) * 0.6; ctx.drawImage(GT, -GT.ww / 2, -GT.hh / 2, GT.ww, GT.hh); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
  ctx.restore();
  if (G.snack) drawSnack(G.snack);
  // the axle bolt
  ctx.fillStyle = '#d4a63a'; ctx.beginPath(); ctx.arc(g.x, g.y, 0.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#3a2a08'; ctx.lineWidth = 0.06; ctx.stroke();
  if (g.charge) { ctx.strokeStyle = `rgba(154,255,74,${0.4 + Math.sin(G.time * 10) * 0.3})`; ctx.lineWidth = 0.1; ctx.beginPath(); ctx.arc(g.x, g.y, g.r + 0.3, 0, TAU); ctx.stroke(); }
  // goons
  for (const gn of G.goons) {
    const fr = ART.mobs[gn.kind]; if (!fr) continue;
    const sq = gn.dead ? Math.max(0.05, 1 - gn.dead * 3) : 1;
    ctx.save(); ctx.translate(gn.x, gn.y + 0.25); ctx.scale(gn.dead ? 1 + gn.dead * 2 : 1, sq * (gn.enter > 0 ? 1 - gn.enter : 1));
    drawSpr(fr[Math.floor(gn.t * 8) % fr.length], 0, 0, gn.vx > 0 ? 1 : -1, 1.2, gn.dead ? 0.7 : 1);
    ctx.restore();
    if (gn.say && !gn.dead && gn.t < 2.5) bubble(gn.x, gn.y - 1.7, gn.say, '#ff9a6a', 0.45);
  }
  // lasers + zaps
  for (const bm of G.beams) {
    if (bm.laser) {
      if (!G.boss) continue;
      const a = bm.cur ?? bm.a0, ox = G.boss.x, oy = G.boss.y + 0.4, L = 50, charging = bm.t < 1.1;
      ctx.strokeStyle = charging ? `rgba(255,60,40,${0.35 + Math.sin(G.time * 30) * 0.2})` : 'rgba(255,70,40,0.55)';
      ctx.lineWidth = charging ? 0.07 : 1.3; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(a) * L, oy + Math.sin(a) * L); ctx.stroke();
      if (!charging) { ctx.strokeStyle = '#fff2e0'; ctx.lineWidth = 0.35; ctx.stroke(); }
    } else if (bm.bolt) bolt(bm.x0, bm.y0, bm.x1, bm.y1, bm.col, 0.1);
  }
  for (const bm of G.bombs) {
    const k = bm.t / bm.dur, x = bm.x0 + (bm.x1 - bm.x0) * k, y = bm.y0 + (bm.y1 - bm.y0) * k - Math.sin(k * Math.PI) * 4, s = 1 + Math.sin(k * Math.PI) * 0.6;
    ctx.strokeStyle = 'rgba(255,90,58,0.35)'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.arc(bm.x1, bm.y1, 0.6, 0, TAU); ctx.stroke(); // where it lands
    ctx.save(); ctx.translate(x, y); ctx.rotate(bm.t * bm.spin); ctx.scale(s, s);
    if (bm.kind === 'fruitcake') ctx.drawImage(PROPS.fruitcake.tex, -0.6, -0.56, 1.2, 1.12);
    else { ctx.fillStyle = bm.kind === 'flask' ? '#7dff6a' : '#a07a50'; ctx.beginPath(); ctx.arc(0, 0, 0.45, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  for (const s of G.shots) { const p = PROPS[s.kind]; if (!p) continue; ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.spin); ctx.drawImage(p.tex, -p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); }
  // flippers: the robot's thumbs. A rusty knuckle barrel, then a steel blade with an orange rim, like the artwork
  const drawFlipperOne = (f) => {
    const [dx, dy] = flipDir(f), nx = -dy, ny = dx, R0 = f.r0 ?? FR0, R1 = f.r1 ?? FR1, sc = f.sc || 1;
    const tx = f.px + dx * f.len, ty = f.py + dy * f.len;
    const body = (grow, from = 0) => {
      const ax = f.px + dx * f.len * from, ay = f.py + dy * f.len * from, ra = R0 + (R1 - R0) * from;
      ctx.beginPath(); ctx.arc(ax, ay, ra + grow, Math.atan2(ny, nx), Math.atan2(-ny, -nx)); ctx.arc(tx, ty, R1 + grow, Math.atan2(-ny, -nx), Math.atan2(ny, nx)); ctx.closePath();
    };
    ctx.fillStyle = '#0a0606'; body(0.09); ctx.fill();
    ctx.fillStyle = G.tilted ? '#5a4a38' : G.reverseT > 0 ? '#ff6aff' : f.glow > 0 ? '#ffd27a' : '#e06a1a'; body(0.03); ctx.fill();   // orange rim
    const steel = ctx.createLinearGradient(f.px + nx * 0.4, f.py + ny * 0.4, f.px - nx * 0.4, f.py - ny * 0.4);
    steel.addColorStop(0, '#ffffff'); steel.addColorStop(0.5, '#c8ccd2'); steel.addColorStop(1, '#7a7e86');
    ctx.fillStyle = G.tilted ? '#6a6a6a' : steel; body(-0.07, 0.3); ctx.fill();                                                     // steel blade
    // knuckle barrel (rusty), covering the first third
    const kx = f.px + dx * f.len * 0.3, ky = f.py + dy * f.len * 0.3;
    ctx.save(); ctx.translate(f.px, f.py); ctx.rotate(Math.atan2(dy, dx)); ctx.scale(sc, sc);
    const rust = ctx.createLinearGradient(0, -0.55, 0, 0.55); rust.addColorStop(0, '#d89a5a'); rust.addColorStop(0.45, '#9a5a2a'); rust.addColorStop(1, '#4a2410');
    ctx.fillStyle = '#0a0606'; ctx.beginPath(); ctx.roundRect(-0.62, -0.6, Math.hypot(kx - f.px, ky - f.py) / sc + 0.7, 1.2, 0.35); ctx.fill();
    ctx.fillStyle = rust; ctx.beginPath(); ctx.roundRect(-0.55, -0.52, Math.hypot(kx - f.px, ky - f.py) / sc + 0.56, 1.04, 0.3); ctx.fill();
    ctx.fillStyle = 'rgba(60,30,10,0.55)'; for (const [rx, ry, rr] of [[0.2, -0.2, 0.12], [0.7, 0.18, 0.09], [0.95, -0.25, 0.07]]) { ctx.beginPath(); ctx.arc(rx, ry, rr, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,230,190,0.5)'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(-0.4, -0.36); ctx.lineTo(Math.hypot(kx - f.px, ky - f.py) / sc, -0.36); ctx.stroke();
    ctx.restore();
    if (f.on && !G.tilted && Math.random() < 0.5) G.parts.length < 480 && G.parts.push({ x: f.px + rand(-0.4, 0.4), y: f.py + rand(-0.4, 0.4), vx: rand(-4, 4), vy: rand(-5, 1), life: 0.25, max: 0.25, col: '#ffb04a', size: 0.08, type: 'spark' });
  };
  for (const f of flippers.slice(0, 2)) drawFlipperOne(f);
  // balls on the playfield, then the ramps, then balls riding the ramps
  // the floating arena sits highest of all, so the ramps pass underneath it
  for (const f of G.fakes || []) { ctx.globalAlpha = Math.sin(G.time * 40 + f.x) > 0.85 ? 0.45 : 1; drawBall(f); ctx.globalAlpha = 1; } // decoys glitch out now and then
  for (const b of G.balls) if (!b.ramp && !b.layer) drawBall(b);
  ctx.drawImage(RAMP_LAYER, 0, 0, W, H);
  drawRampLights();
  drawTower(); // stands up in front of the back rails, behind Doc
  for (const b of G.balls) if (b.ramp) drawBall(b);
  drawNFT(); // the NFT floats above the ramps like a hologram
  drawUpgrade();
  drawCabinetTop();
  for (const f of flippers.slice(2)) drawFlipperOne(f); // side flippers sit above the ramp rails so you can see them
  drawBoss();
  drawSkyArena();
  drawAlgo(); // the eye hovers over the floating arena
  for (const b of G.balls) if (b.layer && !b.ramp) drawBall(b);
  drawSleigh();
  drawLaunchpad();
  // particles
  for (const p of G.parts) {
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = p.type === 'cloud' ? a * 0.55 : a;
    ctx.fillStyle = p.col;
    if (p.type === 'tok') { ctx.font = `bold ${p.size}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.txt, p.x, p.y); continue; }
    ctx.beginPath(); ctx.arc(p.x, p.y, p.type === 'cloud' ? p.size * (1.6 - a * 0.6) : p.size, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (g.sayT > 0) bubble(g.x, g.y - 1.9, g.say, '#9aff4a', 0.5);
  for (const p of G.pops) {
    const a = 1 - p.t / 1.1;
    ctx.save(); ctx.translate(p.x, p.y - p.t * 1.6); ctx.rotate(-G.camRot); ctx.globalAlpha = a;
    const sz = p.big ? 0.9 : 0.58;
    ctx.font = `900 ${sz}px Impact, Arial Black, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 0.14; ctx.strokeStyle = '#000'; ctx.strokeText(p.txt, 0, 0); ctx.fillStyle = p.col; ctx.fillText(p.txt, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (warp) { ctx.fillStyle = `rgba(80,160,255,${0.1 + Math.sin(G.time * 6) * 0.04})`; ctx.fillRect(0, 0, cw, ch); }
  if (G.fogT > 0) { ctx.fillStyle = `rgba(120,220,40,${Math.min(0.32, G.fogT * 0.2)})`; ctx.fillRect(0, 0, cw, ch); }
  if (G.reverseT > 0 && Math.floor(G.time * 4) % 2) { ctx.strokeStyle = '#ff6aff'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, cw - 6, ch - 6); }
  if (G.tiltM >= 2.2 && !G.tilted) { ctx.strokeStyle = `rgba(255,58,40,${0.4 + Math.sin(G.time * 20) * 0.3})`; ctx.lineWidth = 8; ctx.strokeRect(4, 4, cw - 8, ch - 8); }
  drawHud(cw, ch);
  drawScare(cw, ch);
  drawSpaceExScreen(cw, ch);
}
// Doc and the other bosses stand in front of the ramps: the tracks run behind them
function drawBoss() {
  const bs = G.boss;
  if (bs) {
    const fr = ART.mobs[bs.kind], B = BOSSES[bs.kind];
    const fi = Math.floor(bs.t * 6) % fr.length;
    const wob = bs.hurt > 0 ? Math.sin(G.time * 60) * 0.15 : bs.tele ? Math.sin(G.time * 35) * 0.08 : 0;
    if (G.superJP && bs.state === 'fight') { const gl = ctx.createRadialGradient(bs.x, bs.y, 0.5, bs.x, bs.y, 3.4); gl.addColorStop(0, 'rgba(255,210,74,0.5)'); gl.addColorStop(1, 'rgba(255,210,74,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(bs.x, bs.y, 3.4, 0, TAU); ctx.fill(); }
    drawCliff(bs.x, bs.ty + bs.r * 1.05);
    ctx.save(); ctx.translate(bs.x + wob, bs.y + bs.r * 1.05);
    if (bs.state === 'dying') ctx.rotate(Math.sin(bs.t * 30) * 0.2);
    drawSpr(fr[fi], 0, 0, bs.face, 1, bs.state === 'dying' ? Math.max(0, 1 - bs.t / 1.6) : 1, bs.flash);
    ctx.restore();
    if (bs.hp < bs.max * 0.4 && bs.state === 'fight' && Math.random() < 0.3 && G.parts.length < 480) G.parts.push({ x: bs.x + rand(-1.4, 1.4), y: bs.y + rand(-1, 1), vx: rand(-1, 1), vy: -rand(2, 4), life: 0.8, max: 0.8, col: '#555', size: rand(0.3, 0.6), type: 'cloud' });
    if (bs.tele) {
      // the warning: a big "!" and a meter that empties until the move lands
      const k = bs.tele.t / bs.tele.max;
      ctx.save(); ctx.translate(bs.x, bs.y - bs.r - 2.6); ctx.rotate(-G.camRot);
      ctx.font = '900 1.6px Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 0.2; ctx.strokeStyle = '#000'; ctx.strokeText('!', 0, 0); ctx.fillStyle = Math.floor(G.time * 10) % 2 ? '#ff3a28' : '#ffd24a'; ctx.fillText('!', 0, 0);
      ctx.restore();
      bubble(clamp(bs.x, 4.5, FW - 4.5), bs.y - bs.r - 1.1, bs.tele.name + '!', '#ff3a28', 0.55);
      ctx.fillStyle = '#300'; ctx.fillRect(bs.x - 1.5, bs.y + bs.r + 1.3, 3, 0.22); ctx.fillStyle = '#ff3a28'; ctx.fillRect(bs.x - 1.5, bs.y + bs.r + 1.3, 3 * k, 0.22);
    } else if (bs.sayT > 0) bubble(clamp(bs.x, 4.5, FW - 4.5), bs.y - bs.r - 1.6, bs.say, B.col, 0.5);
  }
}
function drawSidePanels(cw, ch) {
  const tw = SC * W, lx = (cw - tw) / 2;
  ctx.save();
  ctx.textAlign = 'center';
  const cx = lx / 2;
  ctx.font = '900 22px Impact, Arial Black, sans-serif'; ctx.fillStyle = '#7dff6a'; ctx.fillText('ROWBLEX', cx, ch * 0.3);
  ctx.font = '900 15px Impact, Arial Black, sans-serif'; ctx.fillStyle = '#ffd24a'; ctx.fillText('TOKENBALL', cx, ch * 0.3 + 22);
  ctx.font = '13px Trebuchet MS, sans-serif'; ctx.fillStyle = 'rgba(244,234,210,0.6)';
  [`${keyName(SET.keyL)} or ←: left flipper`, `${keyName(SET.keyR)} or →: right flipper`, 'hold SPACE: launch', '↑ Q E: shove the table', 'P: pause · M: mute'].forEach((t, i) => ctx.fillText(t, cx, ch * 0.3 + 58 + i * 20));
  const rx = cw - lx / 2;
  ctx.font = '900 15px Impact, sans-serif'; ctx.fillStyle = '#ffd24a'; ctx.fillText('THE SHOTS', rx, ch * 0.3);
  ctx.font = '13px Trebuchet MS, sans-serif'; ctx.fillStyle = 'rgba(244,234,210,0.6)';
  ['RAMPS light JACKPOT (3 = SUPER)', 'SKY ramp = SKY ARENA', 'ORBITS charge OVERVOLT', 'ROLEZ x3 = MULTIBALL', 'Feed GARF = BELLY BLAST', 'BOSS: up the middle', 'Back-to-back shots = COMBO'].forEach((t, i) => ctx.fillText(t, rx, ch * 0.3 + 26 + i * 20));
  ctx.restore();
}
function drawHud(cw, ch) {
  ctx.save();
  const top = 6, narrow = cw < 600;
  // backglass: a dark steel frame with an orange glow along the bottom edge
  const fg = ctx.createLinearGradient(0, 0, 0, HUDH); fg.addColorStop(0, '#2a2420'); fg.addColorStop(0.6, '#16100c'); fg.addColorStop(1, '#0a0606');
  ctx.fillStyle = fg; ctx.fillRect(0, 0, cw, HUDH);
  ctx.fillStyle = '#ff7a1a'; ctx.globalAlpha = 0.55; ctx.fillRect(0, HUDH - 2, cw, 2); ctx.globalAlpha = 1;
  // dot-matrix score display
  const dw = narrow ? 158 : 214, dh = narrow ? 40 : 44;
  ctx.fillStyle = '#4a4038'; ctx.fillRect(4, 3, dw + 4, dh + 4); ctx.fillStyle = '#120500'; ctx.fillRect(6, 5, dw, dh);
  ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  ctx.save(); ctx.shadowColor = '#ff7a1a'; ctx.shadowBlur = 8;
  ctx.font = `bold ${narrow ? 22 : 26}px "Courier New", monospace`; ctx.fillStyle = '#ff9a2a'; ctx.fillText(G.score.toLocaleString(), 11, 8);
  ctx.font = `bold ${narrow ? 10 : 11}px "Courier New", monospace`; ctx.fillStyle = G.mult > 1 ? '#ffd27a' : '#c86a1a';
  ctx.fillText(G.mult > 1 ? `x${G.mult} MULTIPLIER` : G.combo ? `COMBO x${G.combo + 1}` : 'TOKENS BURNED', 11, narrow ? 33 : 36);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ff9a2a'; ctx.fillText('BALL ' + Math.min(3, 4 - Math.max(1, G.ballsLeft)), dw + 2, narrow ? 33 : 36);
  ctx.restore();
  if (!G.dotPat) { const pc = document.createElement('canvas'); pc.width = pc.height = 3; const px = pc.getContext('2d'); px.fillStyle = 'rgba(0,0,0,0.55)'; px.fillRect(2, 0, 1, 3); px.fillRect(0, 2, 3, 1); G.dotPat = ctx.createPattern(pc, 'repeat'); }
  ctx.fillStyle = G.dotPat; ctx.fillRect(6, 5, dw, dh);
  const n = Math.max(0, G.ballsLeft - (G.balls.length ? 1 : 0));
  for (let i = 0; i < Math.min(n, 6); i++) { const s = 20; ctx.drawImage(BALL_ART[0], cw - 18 - (i + 1) * (s + 4) + 4, top, s * 1.6, s * 1.6); }
  ctx.textAlign = 'right'; ctx.font = '12px Trebuchet MS, sans-serif'; ctx.fillStyle = 'rgba(244,234,210,0.6)';
  ctx.fillText(n ? 'SPARE BALLS' : 'LAST BALL!', cw - 10, top + 34);
  // progress lamps: ROLEZ, JACKPOT, OVERVOLT
  const row = (label, x, count, max, col) => {
    ctx.textAlign = 'left'; ctx.font = 'bold 10px Trebuchet MS'; ctx.fillStyle = col; ctx.fillText(label, x, HUDH - 21);
    for (let i = 0; i < max; i++) { ctx.fillStyle = i < count ? col : '#2a1e14'; ctx.beginPath(); ctx.arc(x + 6 + i * 13, HUDH - 6, 4.5, 0, TAU); ctx.fill(); }
  };
  const colW = narrow ? (cw - 20) / 4 : 110;
  row('ROLEZ', 10, G.bumpers.filter(p => p.lit).length, 3, '#ffd24a');
  row(G.superJP ? 'SUPER JP!' : 'JACKPOT', 10 + colW, G.superJP ? 3 : G.jp, 3, '#ffb04a');
  row('OVERVOLT', 10 + colW * 2, G.ov, 3, '#7ad0ff');
  // status chip (most important first)
  const chips = [];
  if (G.tilted) chips.push(['TILT', '#ff3a28']);
  if (G.saveT > 0) chips.push(['BALL SAVE', '#7dff6a']);
  if (G.warpT > 0) chips.push(['WARP ' + Math.ceil(G.warpT), '#7ad0ff']);
  if (G.reverseT > 0) chips.push(['SWAPPED ' + Math.ceil(G.reverseT), '#ff6aff']);
  if (G.flipT > 0) chips.push(['FLIPPED ' + Math.ceil(G.flipT), '#c48aff']);
  if (G.balls.some(b => b.volt > 0)) chips.push(['OVERVOLT', '#9ad8ff']);
  if (G.balls.length > 1) chips.push(['MULTIBALL', '#ffd24a']);
  if (heatLevel() === 2) chips.push(['CONTEXT 99%', '#ff5a3a']);
  if (G.freeT > 0) chips.push(['FREE TIER ' + Math.ceil(G.freeT), '#b8c8e0']);
  if (G.algo && G.algo.t < G.algo.dur) chips.push(['ALGORITHM ' + G.algo.broke + '/3', '#ff4ad0']);
  if (G.blastT > 0) chips.push(['BELLY BLAST ' + Math.ceil(G.blastT) + 's', '#9aff4a']);
  if (G.garf.eat === 'mouth') chips.push(['FEED GARF!', '#9aff4a']);
  ctx.textAlign = 'right'; ctx.font = 'bold 11px Trebuchet MS';
  chips.slice(0, narrow ? 1 : 3).forEach(([t, c], i) => { ctx.fillStyle = c; ctx.fillText(t, cw - 10 - i * 92, HUDH - 21); });
  // boss bar
  const bs = G.boss;
  if (bs && bs.state !== 'dying') {
    const mid = narrow ? (dw + 14 + cw - 70) / 2 : cw / 2; // on phones it sits between the score display and the spare balls
    const B = BOSSES[bs.kind], bw = Math.min(narrow ? cw - dw - 96 : 300, 300), bx = mid - bw / 2, by = top + 20;
    ctx.textAlign = 'center'; ctx.font = `900 ${narrow ? 13 : 15}px Impact, Arial Black, sans-serif`; ctx.fillStyle = B.col;
    ctx.fillText(B.name, mid, top);
    ctx.fillStyle = '#200'; ctx.fillRect(bx, by, bw, 10);
    ctx.fillStyle = bs.hp < bs.max * 0.4 ? '#ff3a28' : B.col; ctx.fillRect(bx, by, bw * Math.max(0, bs.hp / bs.max), 10);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, 10);
  } else if (G.intermission > 0 && G.mode === 'play') {
    ctx.textAlign = 'center'; ctx.font = '900 15px Impact, sans-serif'; ctx.fillStyle = '#ff9a6a';
    ctx.fillText('NEXT BOSS IN ' + Math.ceil(G.intermission), narrow ? (dw + 14 + cw - 70) / 2 : cw / 2, top + 4);
  }
  // banners
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  G.msgs.forEach((m, i) => {
    const k = m.t / m.dur, a = k < 0.1 ? k / 0.1 : k > 0.8 ? (1 - k) / 0.2 : 1;
    const pop = k < 0.1 ? 1.6 - k * 6 : 1;
    const y = ch * 0.42 + i * 74 - (G.msgs.length - 1) * 37;
    ctx.save(); ctx.translate(cw / 2, y); ctx.scale(pop, pop); ctx.rotate(Math.sin(m.t * 3 + i) * 0.03); ctx.globalAlpha = a;
    const fs = Math.min(narrow ? 34 : 52, cw / (m.txt.length * 0.62));
    ctx.font = `900 ${fs}px Impact, Arial Black, sans-serif`;
    ctx.lineWidth = 7; ctx.strokeStyle = '#000'; ctx.strokeText(m.txt, 0, 0); ctx.fillStyle = m.col; ctx.fillText(m.txt, 0, 0);
    if (m.sub) { ctx.font = `bold ${narrow ? 14 : 17}px Trebuchet MS, sans-serif`; ctx.lineWidth = 4; ctx.strokeText(m.sub, 0, fs * 0.72); ctx.fillStyle = '#f4ead2'; ctx.fillText(m.sub, 0, fs * 0.72); }
    ctx.restore();
  });
  // tips bar
  if (G.tipT > 0 && G.tip && G.mode === 'play') {
    const a = Math.min(1, G.tipT * 2, (5 - G.tipT) * 4);
    ctx.globalAlpha = a; ctx.font = `bold ${narrow ? 13 : 15}px Trebuchet MS`;
    const words = G.tip.split(' '), lines = []; let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > Math.min(cw - 40, 520)) { lines.push(line); line = w; } else line = t; }
    lines.push(line);
    const bh = lines.length * 20 + 14, by = ch - bh - 54;
    ctx.fillStyle = 'rgba(10,6,6,0.85)'; ctx.strokeStyle = '#7dff6a'; ctx.lineWidth = 2;
    const bw = Math.min(cw - 24, 548); ctx.beginPath(); ctx.roundRect(cw / 2 - bw / 2, by, bw, bh, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8ffe0'; ctx.textAlign = 'center';
    lines.forEach((l, i) => ctx.fillText(l, cw / 2, by + 17 + i * 20));
    ctx.globalAlpha = 1;
  }
  if (G.mode === 'play' && laneBall() && !G.plunging && Math.floor(G.time * 2) % 2) {
    ctx.textAlign = 'center'; ctx.font = 'bold 16px Trebuchet MS'; ctx.fillStyle = '#ffd24a'; ctx.lineWidth = 4; ctx.strokeStyle = '#000';
    const t = document.body.classList.contains('touch') ? 'HOLD + RELEASE TO LAUNCH' : 'HOLD SPACE TO LAUNCH';
    const ty = Math.min(ch - 24, OY + (31.4 - H / 2) * SC); // above the $TOKN screen under the robot's head
    ctx.strokeText(t, cw / 2, ty); ctx.fillText(t, cw / 2, ty);
  }
  ctx.restore();
}

// ---------------- attract mode (behind the menus) ----------------
function attract(dt) {
  if (G.mode !== 'title') return;
  if (!G.boss) { G.boss = { kind: 'prof', hp: 1, max: 1, x: CX, y: 5.3, ty: 5.3, vx: 0, r: 1.5, state: 'fight', t: 0, atkT: 1e9, flash: 0, hurt: 0, cd: 0, face: 1, sayT: 0 }; }
  if (G.balls.length < 1 && Math.random() < dt) newBall(rand(4, 14), 4, rand(-6, 6), 0);
  flippers[0].on = G.balls.some(b => b.y > 24.4 && b.y < 28.4 && b.x < CX + 1);
  flippers[1].on = G.balls.some(b => b.y > 24.4 && b.y < 28.4 && b.x > CX - 1 && b.x < FW);
}

let last = performance.now();
let perfAcc = 0, perfN = 0;
function frame(now) {
  const raw = now - last;
  const dt = clamp(raw / 1000, 0, 1 / 30); last = Math.max(last, now);
  // adaptive quality: if frames run slow for a few seconds of play, render at a lower resolution
  if (G.mode === 'play' && raw > 0 && raw < 200) { perfAcc += raw; perfN++; if (perfN >= 180) { if (perfAcc / perfN > 21 && DPR_CAP > 1) { DPR_CAP = Math.max(1, Math.min(DPR, DPR_CAP) - 0.35); resize(); } perfAcc = perfN = 0; } }
  try { if (dt > 0) { attract(dt); update(dt); } render(); } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}

// ---------------- menus ----------------
let panelReturn = 'title';
function anyPanelOpen(exceptPause) { return [...document.querySelectorAll('.overlay')].some(el => !el.classList.contains('hide') && ['howto', 'scores', 'settings'].includes(el.id)) || (!exceptPause && false); }
function refreshSettings() {
  $('setMusic').value = SET.music; $('setSfx').value = SET.sfx;
  $('setShake').textContent = SET.shake ? 'ON' : 'OFF';
  $('setTips').textContent = SET.tips ? 'ON' : 'OFF';
  $('keyL').textContent = rebinding === 'keyL' ? 'press a key...' : keyName(SET.keyL);
  $('keyR').textContent = rebinding === 'keyR' ? 'press a key...' : keyName(SET.keyR);
  $('keyL').classList.toggle('wait', rebinding === 'keyL'); $('keyR').classList.toggle('wait', rebinding === 'keyR');
}
function wireMenus() {
  // flipper taps land on the video too, so only the SKIP button (shown after a few seconds) ends it early
  $('vid').addEventListener('pointerdown', e => e.preventDefault());
  $('vidSkip').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); endSkyVideo(); });
  $('skyVid').load();
  $('skyVid').addEventListener('ended', endSkyVideo);
  $('skyVid').addEventListener('error', () => { if (G.vid) endSkyVideo(); }); // broken clip: back to the game (stalls are caught by the lag watchdog)
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
    panelReturn = G.mode === 'pause' ? 'pause' : 'title';
    const id = b.dataset.open;
    if (id === 'scores') { lastEntry = -1; fillScores($('hsTable'), loadScores()); }
    if (id === 'settings') refreshSettings();
    showOnly(id);
  }));
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { rebinding = null; showOnly(panelReturn); }));
  $('playBtn').onclick = () => startGame();
  $('againBtn').onclick = () => startGame();
  $('menuBtn').onclick = () => quitToMenu();
  $('resumeBtn').onclick = () => resumeGame();
  $('restartBtn').onclick = () => startGame();
  $('quitBtn').onclick = () => quitToMenu();
  $('pauseBtn').onclick = () => pauseGame();
  $('saveBtn').onclick = () => saveInitials();
  $('setMusic').oninput = e => { SET.music = +e.target.value; saveSettings(); };
  $('setSfx').oninput = e => { SET.sfx = +e.target.value; saveSettings(); };
  $('setSfx').onchange = () => { Snd.start(); Snd.bonk(); };
  $('setShake').onclick = () => { SET.shake = !SET.shake; saveSettings(); refreshSettings(); };
  $('setTips').onclick = () => { SET.tips = !SET.tips; saveSettings(); refreshSettings(); };
  $('keyL').onclick = () => { rebinding = 'keyL'; refreshSettings(); };
  $('keyR').onclick = () => { rebinding = 'keyR'; refreshSettings(); };
}

function boot() {
  ART = buildSprites(KINDS); PROPS = buildProps(); BALL_ART = buildBall();
  DIALS = { green: watchDial(DIAL_PAL.green), gold: watchDial(DIAL_PAL.gold), purple: watchDial(DIAL_PAL.purple), red: watchDial(DIAL_PAL.red) };
  TABLE = paintTable(); RAMP_LAYER = paintRamps(); DECK_LAYER = paintDeck(); GARF_TOP = paintGarfTop();
  resize(); applySettings(); wireMenus(); refreshBest();
  $('loading').style.display = 'none';
  window.__G = G; window.__dbg = { dropSnack, garfMouth, timeWarp, megaFart, overvolt, ATTACKS, killBoss, spawnBoss, RAMPS, flippers, newBall, enterRamp, sleigh: () => { G.sleighT = 0; }, lightPad, UPF, lightSlot, triggerScare, playSkyVideo, spawnNFT, hallucinate, freeTier, algorithm, spaceEx, mineBlock, market, fireCannons };
  window.__ready = true;
  requestAnimationFrame(frame);
}
ART_IMG.decode().catch(() => {}).finally(() => setTimeout(boot, 30));
