// TweakerQuest original sprite art, painted at load time on canvas (no external images).
// Every sprite faces RIGHT. Units match the game's world units; origin is bottom-centre, y up.
import * as THREE from 'three';

const O = '#140d12';          // outline
const LW = 0.045;              // outline width (world units)

function sprite(w, h, ppu, draw, frames = 1) {
  const out = [];
  for (let f = 0; f < frames; f++) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * ppu); c.height = Math.round(h * ppu);
    const ctx = c.getContext('2d');
    ctx.setTransform(ppu, 0, 0, -ppu, c.width / 2, c.height);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    draw(ctx, f / frames, f, { w, h });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    out.push(t);
  }
  return out;
}

// ---------- drawing helpers ----------
const TAU = Math.PI * 2;
function path(ctx, pts, close = true) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) ctx.quadraticCurveTo(p[0], p[1], p[2], p[3]); else ctx.lineTo(p[0], p[1]); } if (close) ctx.closePath(); }
function fillStroke(ctx, fill, lw = LW) { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = lw; ctx.stroke(); }
function ell(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, TAU); }
function lin(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
function rad(ctx, x, y, r, stops) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
// Lit body blob: gradient from light (top-left) to dark (bottom-right).
function body(ctx, x, y, rx, ry, light, mid, dark, rot = 0) {
  ell(ctx, x, y, rx, ry, rot);
  fillStroke(ctx, lin(ctx, x - rx * 0.6, y + ry, x + rx * 0.5, y - ry, [[0, light], [0.5, mid], [1, dark]]));
}
function glow(ctx, x, y, r, color, a = 0.9) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rad(ctx, x, y, r, [[0, `rgba(${color},${a})`], [0.4, `rgba(${color},${a * 0.35})`], [1, `rgba(${color},0)`]]);
  ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}
function eye(ctx, x, y, r, iris = '#ff3b2a', glowRGB = '255,60,40') {
  ell(ctx, x, y, r, r); fillStroke(ctx, '#1a0e10', LW * 0.7);
  ell(ctx, x + r * 0.15, y, r * 0.6, r * 0.6); ctx.fillStyle = iris; ctx.fill();
  ell(ctx, x + r * 0.3, y + r * 0.25, r * 0.2, r * 0.2); ctx.fillStyle = '#fff'; ctx.fill();
  glow(ctx, x, y, r * 3, glowRGB, 0.6);
}
function limb(ctx, pts, w, color) {
  path(ctx, pts, false);
  ctx.strokeStyle = O; ctx.lineWidth = w + LW * 2; ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
}
function rivets(ctx, pts, r = 0.025, c = '#d8c08a') { ctx.fillStyle = c; pts.forEach(([x, y]) => { ell(ctx, x, y, r, r); ctx.fill(); }); }
function shine(ctx, x, y, rx, ry, a = 0.35, rot = 0) { ell(ctx, x, y, rx, ry, rot); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fill(); }
function shadowFoot(ctx, w) { ell(ctx, 0, 0.03, w, 0.05); ctx.fillStyle = 'rgba(0,0,0,0.0)'; ctx.fill(); }
const sw = (p, a = 1) => Math.sin(p * TAU) * a;

// ---------- the hero: an orb robot with one big red eye and spindly claw arms ----------
// pose: 0 idle, 1 idle-breathe, 2 throw (arm thrust forward), 3 hit (recoil)
function drawRider(ctx, pose = 0, stand = false, stride = 0) {
  const metal = '#4a3c2c', metalD = '#2a2018';
  const hit = pose === 3, br = pose === 1 ? 0.012 : 0;
  const cy = 0.7 + br, R = 0.27;
  ctx.save();
  // spindly mechanical limb: thin dark outline, then the metal strut
  const limb = (pts, w, c) => {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = O; ctx.lineWidth = w + 0.022; ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke();
  };
  if (hit) { ctx.translate(-0.02, 0); ctx.rotate(0.1); }
  // claw helper: a little three-pronged grabber
  const claw = (x, y, ang, open = 0.5, c = metal) => {
    ell(ctx, x, y, 0.035, 0.035); fillStroke(ctx, c, LW * 0.5);
    for (let i = -1; i <= 1; i++) {
      const a = ang + i * open;
      const mx = x + Math.cos(a) * 0.05, my = y + Math.sin(a) * 0.05;
      limb([[x, y], [mx, my], [mx + Math.cos(a + i * 0.6) * 0.04, my + Math.sin(a + i * 0.6) * 0.04]], 0.016, c);
    }
  };
  // legs: thin pistons with bird-like feet
  const foot = (x, y, c) => { ctx.strokeStyle = O; ctx.lineWidth = 0.03; for (const dx of [-0.06, 0, 0.07]) { ctx.beginPath(); ctx.moveTo(x, y + 0.02); ctx.lineTo(x + dx, y - 0.01); ctx.stroke(); } ctx.strokeStyle = c; ctx.lineWidth = 0.014; for (const dx of [-0.06, 0, 0.07]) { ctx.beginPath(); ctx.moveTo(x, y + 0.02); ctx.lineTo(x + dx, y - 0.01); ctx.stroke(); } };
  if (stand) {
    const s = stride * 0.07;
    limb([[-0.08, cy - 0.24], [-0.1 - s, 0.22], [-0.1 - s * 1.5, 0.04]], 0.03, metalD); foot(-0.1 - s * 1.5, 0.02, metalD);
    ell(ctx, -0.1 - s, 0.22, 0.03, 0.03); fillStroke(ctx, metalD, LW * 0.4);
    limb([[0.1, cy - 0.24], [0.12 + s, 0.22], [0.12 + s * 1.5, 0.04]], 0.032, metal); foot(0.12 + s * 1.5, 0.02, metal);
    ell(ctx, 0.12 + s, 0.22, 0.032, 0.032); fillStroke(ctx, metal, LW * 0.4);
  } else {
    // straddling the saddle
    limb([[0.08, cy - 0.24], [0.2, 0.28], [0.14, 0.06]], 0.032, metal); foot(0.14, 0.04, metal);
    ell(ctx, 0.2, 0.28, 0.032, 0.032); fillStroke(ctx, metal, LW * 0.4);
  }
  // far arm (behind the orb)
  const farArm = hit ? [[-0.24, cy - 0.06], [-0.34, cy + 0.08], [-0.36, cy + 0.22]] : [[-0.24, cy - 0.06], [-0.34, cy - 0.22], [-0.3, cy - 0.38 + br]];
  limb(farArm, 0.026, metalD); claw(farArm[2][0], farArm[2][1], hit ? 1.6 : -1.5, 0.5, metalD);
  // the orb
  ell(ctx, 0.02, cy, R, R); fillStroke(ctx, rad(ctx, -0.07, cy + 0.12, R * 1.25, [[0, '#5d7a5c'], [0.45, '#2c3f2e'], [1, '#0d150f']]));
  // panel seams and a top hatch
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 0.012;
  ctx.beginPath(); ctx.ellipse(0.02, cy, R, R * 0.28, 0, Math.PI, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.05, cy + R - 0.01); ctx.lineTo(-0.06, cy + 0.12); ctx.moveTo(0.11, cy + R - 0.02); ctx.lineTo(0.12, cy + 0.12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.04, cy - R + 0.01); ctx.lineTo(-0.02, cy - 0.12); ctx.moveTo(0.12, cy - R + 0.03); ctx.lineTo(0.1, cy - 0.12); ctx.stroke();
  // scuffs
  ctx.fillStyle = 'rgba(160,170,140,0.25)'; [[-0.14, cy + 0.14], [0.18, cy - 0.16], [-0.2, cy - 0.08]].forEach(([x, y]) => { ell(ctx, x, y, 0.012, 0.006); ctx.fill(); });
  // bolt spikes
  for (const a of [1.75, 2.2, 2.65, 1.2, 0.7, 3.4]) {
    const x0 = 0.02 + Math.cos(a) * R, y0 = cy + Math.sin(a) * R, x1 = 0.02 + Math.cos(a) * (R + 0.06), y1 = cy + Math.sin(a) * (R + 0.06);
    ctx.strokeStyle = O; ctx.lineWidth = 0.022; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 0.01; ctx.stroke();
    ell(ctx, x1, y1, 0.016, 0.016); ctx.fillStyle = '#7a6a50'; ctx.fill();
  }
  shine(ctx, -0.1, cy + 0.15, 0.08, 0.04, 0.22, 0.5);
  // eye socket, ringed housing, and the big red eye (shifted toward facing side)
  const ex = 0.1;
  ell(ctx, ex, cy, 0.135, 0.13); fillStroke(ctx, '#140f0c');
  ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 0.014; ctx.beginPath(); ctx.ellipse(ex, cy, 0.115, 0.11, 0, 0, TAU); ctx.stroke();
  glow(ctx, ex, cy, 0.34, '255,40,30', hit ? 0.3 : 0.7);
  ell(ctx, ex, cy, 0.092, 0.09); ctx.fillStyle = hit ? '#5a0c08' : rad(ctx, ex - 0.02, cy + 0.02, 0.1, [[0, '#ffd8c8'], [0.25, '#ff4a32'], [0.75, '#c8100a'], [1, '#5a0404']]); ctx.fill();
  if (!hit) { ell(ctx, ex - 0.025, cy + 0.03, 0.02, 0.015); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill(); }
  // small amber side lamps
  ell(ctx, -0.07, cy + 0.01, 0.026, 0.026); fillStroke(ctx, '#ffb040', LW * 0.4); glow(ctx, -0.07, cy + 0.01, 0.07, '255,180,60', 0.7);
  ell(ctx, 0.27, cy + 0.01, 0.018, 0.022); fillStroke(ctx, '#ffb040', LW * 0.4);
  // shoulder knob + near arm
  ell(ctx, 0.25, cy - 0.04, 0.05, 0.05); fillStroke(ctx, '#2c3f2e', LW * 0.6);
  const nearArm = hit ? [[0.25, cy - 0.04], [0.36, cy + 0.08], [0.38, cy + 0.22]]
    : pose === 2 ? [[0.25, cy - 0.04], [0.33, cy - 0.06], [0.38, cy - 0.06]]
    : [[0.25, cy - 0.04], [0.33, cy - 0.2], [0.3, cy - 0.38 + br]];
  limb(nearArm, 0.03, metal);
  ell(ctx, nearArm[1][0], nearArm[1][1], 0.026, 0.026); fillStroke(ctx, metal, LW * 0.4);
  claw(nearArm[2][0], nearArm[2][1], pose === 2 ? 0 : hit ? 1.6 : -1.5, pose === 2 ? 0.7 : 0.5);
  ctx.restore();
}

// ---------- the mount: "Brine", a chained walrus that drips toxic slime ----------
// mode: 'walk' (p = gait phase), 'air' (front flippers swept back), 'hurt'
const SLIME = '#5dff3a';
function chainLinks(ctx, pts, size = 0.035) {
  // links along a polyline of quadratic points [[x,y],[cx,cy,x,y],...]
  const samples = [];
  let prev = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const q = pts[i];
    const [cx, cy, x, y] = q.length === 4 ? q : [(prev[0] + q[0]) / 2, (prev[1] + q[1]) / 2, q[0], q[1]];
    for (let t = 0; t < 1; t += 0.02) {
      const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
      samples.push([a * prev[0] + b * cx + c * x, a * prev[1] + b * cy + c * y]);
    }
    prev = [x, y];
  }
  let acc = 0, k = 0;
  for (let i = 1; i < samples.length; i++) {
    const [x0, y0] = samples[i - 1], [x1, y1] = samples[i];
    acc += Math.hypot(x1 - x0, y1 - y0);
    if (acc >= size * 1.5) {
      acc = 0; k++;
      const ang = Math.atan2(y1 - y0, x1 - x0);
      ell(ctx, x1, y1, size, size * (k % 2 ? 0.55 : 0.25), ang);
      ctx.strokeStyle = '#0a0a0c'; ctx.lineWidth = 0.032; ctx.stroke();
      ctx.strokeStyle = k % 2 ? '#8a8f94' : '#5a5f66'; ctx.lineWidth = 0.016; ctx.stroke();
    }
  }
}
function drip(ctx, x, y, len, w = 0.022) {
  ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w * 0.4, y - len * 0.6, x, y - len);
  ctx.quadraticCurveTo(x + w * 0.4, y - len * 0.6, x + w, y); ctx.closePath();
  ctx.fillStyle = 'rgba(93,255,58,0.9)'; ctx.fill();
  ell(ctx, x, y - len - w * 0.6, w * 1.1, w * 1.3); ctx.fill();
  ell(ctx, x - w * 0.3, y - len * 0.4, w * 0.25, len * 0.18); ctx.fillStyle = 'rgba(230,255,200,0.7)'; ctx.fill();
}
function drawMount(ctx, p, f, mode = 'walk') {
  const air = mode === 'air', hurt = mode === 'hurt';
  const g = air || hurt ? 0 : Math.sin(p * TAU);           // gait wave
  const lift = air ? 0.08 : Math.max(0, g) * 0.05;
  const hide = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, [[0, '#55503a'], [0.4, '#2e2c1e'], [0.85, '#14140b'], [1, '#1f4416']]);
  ctx.save();
  if (hurt) { ctx.translate(-0.05, 0); }
  // slime puddle glow underfoot
  if (!air) { ell(ctx, 0.2, 0.03, 0.9, 0.05); ctx.fillStyle = 'rgba(93,255,58,0.18)'; ctx.fill(); }
  // hind flippers (fanned, trailing)
  ctx.save(); ctx.translate(-0.98, 0.16 + lift * 0.5); ctx.rotate(air ? 0.35 : -0.1 + g * 0.12);
  path(ctx, [[0.1, 0.06], [-0.18, 0.12, -0.32, 0.02], [-0.3, -0.04], [-0.36, -0.1], [-0.1, -0.12, 0.1, -0.04]]); fillStroke(ctx, '#17180f');
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.012; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0.05, 0); ctx.lineTo(-0.28, 0.06 - i * 0.07); ctx.stroke(); }
  ctx.restore();
  // far front flipper
  if (!air) {
    const s = -g * 0.12;
    path(ctx, [[0.32, 0.5], [0.3 + s, 0.25], [0.24 + s, 0.04 + Math.max(0, -g) * 0.05], [0.52 + s, 0.0 + Math.max(0, -g) * 0.05], [0.5 + s, 0.1], [0.46, 0.5]]); fillStroke(ctx, '#0f100a');
  }
  // body
  ctx.save(); ctx.translate(0, lift); ctx.scale(1, hurt ? 0.94 : 1 + g * 0.02);
  path(ctx, [[-1.0, 0.12], [-0.9, 0.36, -0.62, 0.62], [-0.3, 0.9, 0.1, 0.97], [0.42, 1.04, 0.62, 1.04], [0.9, 0.9, 0.86, 0.5], [0.8, 0.16, 0.5, 0.1], [-0.3, 0.04, -1.0, 0.12]]);
  fillStroke(ctx, hide(-0.2, 1.0, 0.0, 0.08));
  // blubber folds / wrinkles
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 0.016;
  [[-0.55, 0.78, -0.62, 0.3], [-0.28, 0.92, -0.34, 0.18], [0.0, 0.96, -0.04, 0.14], [0.3, 0.96, 0.28, 0.18]].forEach(([x0, y0, x1, y1]) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 - 0.06, (y0 + y1) / 2, x1, y1); ctx.stroke(); });
  ctx.strokeStyle = 'rgba(120,130,90,0.25)'; ctx.lineWidth = 0.01;
  for (let i = 0; i < 18; i++) { const x = -0.8 + (i * 0.37) % 1.5, y = 0.3 + ((i * 0.23) % 0.6); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.05, y + 0.012); ctx.stroke(); }
  shine(ctx, -0.15, 0.9, 0.42, 0.05, 0.1, 0.04);
  // toxic rim light along the belly
  ctx.save(); path(ctx, [[-1.0, 0.12], [-0.9, 0.36, -0.62, 0.62], [-0.3, 0.9, 0.1, 0.97], [0.42, 1.04, 0.62, 1.04], [0.9, 0.9, 0.86, 0.5], [0.8, 0.16, 0.5, 0.1], [-0.3, 0.04, -1.0, 0.12]]); ctx.clip();
  ell(ctx, -0.1, 0.06, 0.95, 0.14); ctx.fillStyle = 'rgba(93,255,58,0.22)'; ctx.fill(); ctx.restore();
  // chains wrapped around the body
  chainLinks(ctx, [[-0.4, 0.82], [-0.3, 0.4, -0.1, 0.07]], 0.045);
  chainLinks(ctx, [[0.55, 1.03], [0.3, 0.62, 0.0, 0.58], [-0.45, 0.52, -0.9, 0.3]], 0.045);
  // saddle strapped on the back
  path(ctx, [[-0.02, 0.98], [0.02, 1.07], [0.3, 1.07], [0.34, 0.98], [0.28, 0.92], [0.02, 0.92]]); fillStroke(ctx, lin(ctx, 0, 1.07, 0, 0.92, [[0, '#4a3a2a'], [1, '#22180f']]));
  rivets(ctx, [[0.04, 0.98], [0.3, 0.98]], 0.02, '#9aa0a8');
  // slime oozing from under the chains
  drip(ctx, -0.25, 0.14, 0.06 + (f % 2) * 0.03); drip(ctx, 0.18, 0.13, 0.08 + ((f + 1) % 2) * 0.03, 0.018);
  // head
  ctx.save(); ctx.translate(hurt ? -0.04 : 0, (air ? 0.04 : g * 0.015)); if (hurt) ctx.rotate(0.12);
  ell(ctx, 0.76, 0.9, 0.34, 0.31); fillStroke(ctx, hide(0.7, 1.12, 0.8, 0.6));
  // leather harness across the head with an iron ring
  ctx.strokeStyle = O; ctx.lineWidth = 0.075; ctx.beginPath(); ctx.moveTo(0.58, 1.04); ctx.quadraticCurveTo(0.72, 0.9, 0.7, 0.62); ctx.stroke();
  ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 0.05; ctx.stroke();
  ell(ctx, 0.68, 0.78, 0.045, 0.045); ctx.strokeStyle = '#0a0a0c'; ctx.lineWidth = 0.03; ctx.stroke(); ctx.strokeStyle = '#8a8f94'; ctx.lineWidth = 0.014; ctx.stroke();
  // eye: small, orange, wary
  ell(ctx, 0.84, 1.02, 0.04, hurt ? 0.008 : 0.03); fillStroke(ctx, '#ff9a1a', LW * 0.5);
  if (!hurt) { ell(ctx, 0.85, 1.02, 0.014, 0.022); ctx.fillStyle = '#000'; ctx.fill(); }
  ctx.strokeStyle = O; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(0.78, 1.07); ctx.lineTo(0.9, 1.05); ctx.stroke();
  // tusks: long ivory, angled down and slightly forward
  const tusk = (x, y, ex, ey, wd, c0, c1) => { path(ctx, [[x - wd, y], [x - wd * 0.6 + (ex - x) * 0.4, y + (ey - y) * 0.55, ex, ey], [x + wd * 0.6 + (ex - x) * 0.5, y + (ey - y) * 0.5, x + wd, y]]); fillStroke(ctx, lin(ctx, x, y, ex, ey, [[0, c0], [1, c1]]), LW * 0.7); };
  tusk(0.88, 0.64, 0.92, 0.04, 0.042, '#bdb59a', '#e8e0c8');
  // muzzle: big bristly whisker pad
  ell(ctx, 1.02, 0.74, 0.21, 0.17); fillStroke(ctx, hide(1.0, 0.88, 1.0, 0.6));
  ell(ctx, 1.13, 0.8, 0.04, 0.03); ctx.fillStyle = '#050505'; ctx.fill(); // nose
  ctx.fillStyle = '#0a0a06'; for (let i = 0; i < 16; i++) { const a = -1.2 + i * 0.15; ell(ctx, 1.0 + Math.cos(a) * 0.11, 0.72 + Math.sin(a) * 0.08, 0.01, 0.01); ctx.fill(); }
  ctx.strokeStyle = '#ddd8c8'; ctx.lineWidth = 0.008;
  for (let i = 0; i < 9; i++) { const y = 0.66 + i * 0.016; ctx.beginPath(); ctx.moveTo(1.08, y + 0.02); ctx.lineTo(1.26 + (i % 3) * 0.02, y - 0.03 + (i % 2) * 0.02); ctx.stroke(); }
  // mouth gash with slime pouring out
  ctx.strokeStyle = O; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(0.9, 0.62); ctx.quadraticCurveTo(1.0, 0.6, 1.1, 0.63); ctx.stroke();
  glow(ctx, 0.98, 0.58, 0.22, '93,255,58', 0.55);
  // near tusk
  tusk(1.0, 0.62, 1.06, -0.0, 0.05, '#d6ceb2', '#fff8e4');
  drip(ctx, 0.99, 0.6, 0.22 + (f % 4) * 0.05, 0.02);
  drip(ctx, 1.06, 0.62, 0.1 + ((f + 2) % 4) * 0.04, 0.016);
  ctx.restore();
  ctx.restore(); // body
  // near front flipper
  if (!air) {
    const s = g * 0.14, up = Math.max(0, g) * 0.06;
    path(ctx, [[0.42, 0.62], [0.44 + s, 0.3], [0.36 + s, 0.04 + up], [0.66 + s, 0.0 + up], [0.64 + s, 0.12 + up], [0.62, 0.6]]); fillStroke(ctx, hide(0.5, 0.6, 0.5, 0.0));
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.012; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0.5 + s, 0.2); ctx.lineTo(0.42 + s + i * 0.09, 0.03 + up); ctx.stroke(); }
    drip(ctx, 0.62 + s, 0.1 + up, 0.05, 0.014);
  }
  if (hurt) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(255,60,60,0.35)'; ctx.fillRect(-1.3, 0, 2.6, 1.8); }
  ctx.restore();
}

// Big fore-flipper, flapped like a wing when the walrus takes to the air.
// Shoulder sits near the RIGHT edge (the game pivots the flap there).
function drawWing(ctx, w, h) {
  const S = [w / 2 - 0.1, -0.02];
  path(ctx, [[S[0], S[1] + 0.12], [S[0] - 0.4, 0.26, -0.2, 0.3], [-w / 2 + 0.05, 0.34], [-w / 2 + 0.02, 0.2], [-w / 2 + 0.1, 0.06], [-w / 2 + 0.06, -0.06], [-0.3, -0.16, S[0], S[1] - 0.1]]);
  fillStroke(ctx, lin(ctx, S[0], 0.2, -w / 2, -0.1, [[0, '#2c2c1e'], [0.6, '#17180f'], [1, '#0c0d07']]));
  ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 0.016;
  [0.26, 0.14, 0.0].forEach(y => { ctx.beginPath(); ctx.moveTo(S[0] - 0.1, 0.02); ctx.quadraticCurveTo(-0.1, y + 0.06, -w / 2 + 0.1, y); ctx.stroke(); });
  ell(ctx, -0.05, 0.2, 0.4, 0.04); ctx.fillStyle = 'rgba(120,140,90,0.18)'; ctx.fill();
  drip(ctx, -0.25, -0.1, 0.12, 0.018); drip(ctx, -w / 2 + 0.12, 0.04, 0.08, 0.015);
  ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ell(ctx, 0, -0.1, w / 2, 0.08); ctx.fillStyle = 'rgba(93,255,58,0.25)'; ctx.fill(); ctx.restore();
}

// ---------- enemies ----------
const E = {};
// Rust Rat: a sewer rat with a cog for a tail
E.rat = (ctx, p, f, { w, h }, fat) => {
  const s = fat ? 1.12 : 1; const b = sw(p, 0.03);
  ctx.save(); ctx.scale(s, s);
  // tail with cog
  limb(ctx, [[-0.3, 0.25], [-0.48, 0.32 + b, -0.5, 0.48]], 0.04, '#b07a6a');
  ctx.save(); ctx.translate(-0.5, 0.5); ctx.rotate(p * TAU);
  ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r = i % 2 ? 0.05 : 0.075; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); fillStroke(ctx, '#b88a3a', LW * 0.6); ctx.restore();
  // legs
  const lg = (x, ph, c) => limb(ctx, [[x, 0.18], [x + sw(p + ph, 0.06), 0.03]], 0.05, c);
  lg(-0.18, 0.5, '#5a4038'); lg(0.14, 0, '#5a4038');
  // body
  body(ctx, -0.02, 0.28 + b, fat ? 0.36 : 0.3, fat ? 0.25 : 0.19, '#a08070', '#6a4c42', '#3a2622');
  // patchy fur
  ctx.strokeStyle = '#3a2622'; ctx.lineWidth = 0.015; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-0.2 + i * 0.08, 0.42 + b); ctx.lineTo(-0.23 + i * 0.08, 0.36 + b); ctx.stroke(); }
  lg(-0.1, 0, '#7a5a50'); lg(0.2, 0.5, '#7a5a50');
  // head
  path(ctx, [[0.14, 0.36 + b], [0.32, 0.42 + b, 0.48, 0.3 + b], [0.5, 0.26 + b], [0.3, 0.2 + b], [0.14, 0.22 + b]]); fillStroke(ctx, lin(ctx, 0.2, 0.42, 0.4, 0.2, [[0, '#a08070'], [1, '#5a4038']]));
  ell(ctx, 0.5, 0.27 + b, 0.025, 0.022); ctx.fillStyle = '#e07080'; ctx.fill();
  ell(ctx, 0.18, 0.44 + b, 0.07, 0.08); fillStroke(ctx, '#c08a8a'); // ear
  eye(ctx, 0.33, 0.33 + b, 0.035);
  ctx.fillStyle = '#f0e8c8'; path(ctx, [[0.42, 0.22 + b], [0.44, 0.17 + b], [0.46, 0.22 + b]]); ctx.fill();
  if (fat) { // tin can helmet
    path(ctx, [[0.12, 0.42 + b], [0.12, 0.56 + b], [0.36, 0.56 + b], [0.36, 0.4 + b]]); fillStroke(ctx, lin(ctx, 0.12, 0, 0.36, 0, [[0, '#d0d4dc'], [0.5, '#8a8e98'], [1, '#5a5e68']]));
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.012; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0.12, 0.45 + i * 0.04 + b); ctx.lineTo(0.36, 0.45 + i * 0.04 + b); ctx.stroke(); }
  }
  ctx.restore();
};
E['fat-rat'] = (ctx, p, f, d) => E.rat(ctx, p, f, d, true);
// Buzz swarm: five tiny propeller drones
E.mosquito = (ctx, p) => {
  const pts = [[-0.3, 0.9], [0.15, 1.05], [0.3, 0.6], [-0.1, 0.45], [-0.4, 0.3]];
  pts.forEach(([x, y], i) => {
    const ox = sw(p + i * 0.21, 0.06), oy = sw(p * 2 + i * 0.37, 0.05); x += ox; y += oy;
    ell(ctx, x, y, 0.13, 0.08); fillStroke(ctx, lin(ctx, x, y + 0.08, x, y - 0.08, [[0, '#b8bcc8'], [1, '#4a4e5a']]), LW * 0.7);
    eye(ctx, x + 0.08, y, 0.025);
    ctx.strokeStyle = O; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(x - 0.02, y + 0.08); ctx.lineTo(x - 0.02, y + 0.13); ctx.stroke();
    const pw = 0.12 * Math.abs(Math.cos((p * 4 + i * 0.3) * TAU)) + 0.03;
    ell(ctx, x - 0.02, y + 0.14, pw, 0.018); ctx.fillStyle = 'rgba(220,230,240,0.7)'; ctx.fill();
    ctx.strokeStyle = O; ctx.lineWidth = 0.015; ctx.beginPath(); ctx.moveTo(x + 0.11, y - 0.02); ctx.lineTo(x + 0.2, y - 0.05); ctx.stroke(); // stinger
  });
};
// Cable Snake: a thick power cable with a plug head
E.snake = (ctx, p) => {
  const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([-0.48 + t * 0.78, 0.1 + Math.max(0, t - 0.6) * 1.3 + Math.sin(t * 9 - p * TAU) * 0.05 * (1 - t * 0.5)]); }
  path(ctx, pts, false); ctx.strokeStyle = O; ctx.lineWidth = 0.17; ctx.stroke(); ctx.strokeStyle = '#2a6a3a'; ctx.lineWidth = 0.12; ctx.stroke();
  ctx.strokeStyle = '#e0c040'; ctx.lineWidth = 0.025; ctx.setLineDash([0.04, 0.07]); ctx.stroke(); ctx.setLineDash([]);
  const [hx, hy] = pts[12];
  path(ctx, [[hx - 0.05, hy - 0.1], [hx + 0.2, hy - 0.08], [hx + 0.22, hy + 0.1], [hx - 0.05, hy + 0.12]]); fillStroke(ctx, lin(ctx, hx, hy + 0.12, hx, hy - 0.1, [[0, '#4a4e58'], [1, '#22242a']]));
  ctx.fillStyle = '#d8c070'; ctx.fillRect(hx + 0.21, hy + 0.02, 0.1, 0.03); ctx.fillRect(hx + 0.21, hy - 0.06, 0.1, 0.03); // prongs
  eye(ctx, hx + 0.08, hy + 0.04, 0.035, '#40ff80', '60,255,120');
  glow(ctx, hx + 0.3, hy - 0.01, 0.12, '255,240,120', 0.6 + sw(p * 3, 0.3));
};
// Red-Eye Crawler: a spider robot
E.spider = (ctx, p) => {
  for (let i = 0; i < 4; i++) { const ph = i * 0.25, x = -0.35 + i * 0.22, s = sw(p + ph, 0.06), lift = Math.max(0, sw(p + ph + 0.25, 0.06));
    limb(ctx, [[x * 0.4, 0.42], [x + s * 0.5 - 0.05, 0.72], [x * 1.25 + s, 0.02 + lift]], 0.05, i % 2 ? '#3a3c46' : '#2a2c34'); }
  body(ctx, -0.12, 0.48, 0.3, 0.22, '#6a6e7a', '#3a3c46', '#18181e');
  body(ctx, 0.22, 0.44, 0.18, 0.16, '#7a7e8a', '#44464e', '#1a1a20');
  rivets(ctx, [[-0.25, 0.55], [-0.12, 0.6], [0.0, 0.56]], 0.022, '#a0a4b0');
  eye(ctx, 0.3, 0.46, 0.07); eye(ctx, 0.2, 0.52, 0.035);
  shine(ctx, -0.2, 0.6, 0.12, 0.04, 0.25, 0.2);
  // red warning stripe
  ctx.fillStyle = '#c02a20'; ctx.fillRect(-0.36, 0.42, 0.42, 0.04);
};
// Berserk Boiler: a beetle with a steam boiler shell
E.beetle = (ctx, p) => {
  for (let i = 0; i < 3; i++) { const x = -0.28 + i * 0.26, s = sw(p + i * 0.33, 0.07); limb(ctx, [[x, 0.42], [x + 0.08 + s, 0.22], [x + s, 0.02]], 0.06, '#2a1e16'); }
  path(ctx, [[-0.55, 0.38], [-0.58, 0.98, 0.0, 1.22], [0.5, 1.12, 0.5, 0.42], [0.3, 0.3], [-0.4, 0.3]]);
  fillStroke(ctx, lin(ctx, -0.4, 1.1, 0.4, 0.3, [[0, '#d88a40'], [0.5, '#9a4a20'], [1, '#4a1e10']]));
  ctx.strokeStyle = 'rgba(40,16,8,0.7)'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(-0.05, 1.18); ctx.quadraticCurveTo(-0.1, 0.7, -0.05, 0.32); ctx.stroke();
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-0.52, 0.5 + k * 0.2); ctx.quadraticCurveTo(0, 0.56 + k * 0.22, 0.48, 0.5 + k * 0.2); ctx.stroke(); }
  rivets(ctx, [[-0.4, 0.55], [-0.2, 0.6], [0.2, 0.6], [0.38, 0.55], [-0.3, 0.8], [0.25, 0.85]], 0.03, '#f0c070');
  // pressure gauge
  ell(ctx, 0.2, 0.92, 0.09, 0.09); fillStroke(ctx, '#e8e0c8', LW * 0.7);
  ctx.strokeStyle = '#c02020'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(0.2, 0.92); ctx.lineTo(0.2 + Math.cos(1 + p * 4) * 0.07, 0.92 + Math.sin(1 + p * 4) * 0.07); ctx.stroke();
  // chimney + steam
  ctx.fillStyle = '#3a2a22'; ctx.fillRect(-0.32, 1.02, 0.1, 0.2); ctx.strokeStyle = O; ctx.lineWidth = LW; ctx.strokeRect(-0.32, 1.02, 0.1, 0.2);
  for (let k = 0; k < 3; k++) { const t = (p + k / 3) % 1; ell(ctx, -0.27 - t * 0.12, 1.28 + t * 0.35, 0.05 + t * 0.07, 0.05 + t * 0.06); ctx.fillStyle = `rgba(230,230,230,${0.6 * (1 - t)})`; ctx.fill(); }
  // head with horn
  path(ctx, [[0.42, 0.36], [0.62, 0.42, 0.68, 0.6], [0.72, 0.84], [0.58, 0.62], [0.5, 0.62], [0.42, 0.56]]); fillStroke(ctx, '#3a2016');
  eye(ctx, 0.56, 0.5, 0.045);
};
// Peeper Orb: a hovering sphere bot with one big red eye
E.eyeball = (ctx, p) => {
  const b = sw(p, 0.03);
  ctx.translate(0, b);
  // dangling arms
  limb(ctx, [[-0.3, 0.45], [-0.4, 0.25], [-0.32, 0.08]], 0.035, '#5a4a3a'); limb(ctx, [[0.3, 0.45], [0.42, 0.25], [0.36, 0.08]], 0.035, '#5a4a3a');
  ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 0.02; [[-0.32, 0.08], [0.36, 0.08]].forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 0.05, y - 0.06); ctx.moveTo(x, y); ctx.lineTo(x + 0.05, y - 0.06); ctx.stroke(); });
  body(ctx, 0, 0.58, 0.38, 0.38, '#a070d0', '#5a2e86', '#1c0c30'); // purple, so it never reads as the green hero
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.014; ctx.beginPath(); ctx.moveTo(-0.38, 0.58); ctx.lineTo(0.38, 0.58); ctx.moveTo(0, 0.96); ctx.lineTo(0, 0.2); ctx.stroke();
  // spikes / bolts
  for (let i = 0; i < 6; i++) { const a = 0.4 + i * 0.45; const x = Math.cos(a) * 0.38, y = 0.58 + Math.sin(a) * 0.38; limb(ctx, [[x, y], [x * 1.25, 0.58 + (y - 0.58) * 1.25]], 0.025, '#7a6a52'); }
  // eye housing
  ell(ctx, 0.08, 0.58, 0.2, 0.2); fillStroke(ctx, '#1a1614');
  ell(ctx, 0.08, 0.58, 0.15, 0.15); ctx.fillStyle = rad(ctx, 0.06, 0.62, 0.15, [[0, '#ffd0c0'], [0.3, '#ff3a2a'], [1, '#6a0808']]); ctx.fill();
  glow(ctx, 0.08, 0.58, 0.5, '255,50,40', 0.55 + sw(p * 2, 0.2));
  ell(ctx, -0.2, 0.62, 0.035, 0.035); ctx.fillStyle = '#ffb040'; ctx.fill(); glow(ctx, -0.2, 0.62, 0.1, '255,180,60', 0.7);
  ell(ctx, 0.34, 0.62, 0.03, 0.03); ctx.fillStyle = '#ffb040'; ctx.fill();
  // rotor on top
  ctx.fillStyle = '#3a3a3a'; ctx.fillRect(-0.02, 0.96, 0.04, 0.08);
  const pw = 0.3 * Math.abs(Math.cos(p * 3 * TAU)) + 0.05; ell(ctx, 0, 1.05, pw, 0.025); ctx.fillStyle = 'rgba(200,210,220,0.8)'; ctx.fill();
  shine(ctx, -0.14, 0.82, 0.12, 0.06, 0.2, 0.5);
};
// Tin Tick: armored bug
E.bug = (ctx, p) => {
  for (let i = 0; i < 3; i++) { const x = -0.22 + i * 0.2, s = sw(p + i * 0.33, 0.06); limb(ctx, [[x, 0.3], [x + 0.06 + s, 0.16], [x + s, 0.02]], 0.045, '#1a2226'); }
  path(ctx, [[-0.45, 0.28], [-0.5, 0.95, 0.05, 1.2], [0.45, 0.95, 0.4, 0.28]]); fillStroke(ctx, lin(ctx, -0.4, 1.1, 0.4, 0.3, [[0, '#9ab8c0'], [0.5, '#4a6a76'], [1, '#1a2a32']]));
  for (let k = 0; k < 3; k++) { ctx.strokeStyle = 'rgba(10,20,26,0.8)'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(-0.46, 0.45 + k * 0.22); ctx.quadraticCurveTo(0, 0.55 + k * 0.24, 0.42, 0.45 + k * 0.22); ctx.stroke(); }
  rivets(ctx, [[-0.3, 0.55], [0, 0.6], [0.28, 0.55], [-0.15, 0.82], [0.15, 0.82]], 0.025, '#d0e0e8');
  shine(ctx, -0.18, 0.95, 0.14, 0.05, 0.3, 0.6);
  path(ctx, [[0.36, 0.3], [0.6, 0.34, 0.62, 0.5], [0.4, 0.58]]); fillStroke(ctx, '#2a3a42');
  eye(ctx, 0.5, 0.44, 0.04, '#ffe040', '255,230,60');
  limb(ctx, [[0.55, 0.55], [0.7, 0.75, 0.62, 0.88]], 0.015, O);
};
// Mantis Unit
E.insectoid = (ctx, p) => {
  const s = sw(p, 0.05);
  limb(ctx, [[-0.08, 0.7], [-0.2 + s, 0.38], [-0.12 + s, 0.02]], 0.06, '#2a3a1e'); limb(ctx, [[0.06, 0.7], [0.18 - s, 0.38], [0.1 - s, 0.02]], 0.06, '#3a5228');
  path(ctx, [[-0.16, 0.66], [-0.22, 1.1, -0.06, 1.42], [0.14, 1.42], [0.16, 1.0, 0.12, 0.66]]); fillStroke(ctx, lin(ctx, -0.2, 1.4, 0.2, 0.7, [[0, '#9ad060'], [0.5, '#5a8a32'], [1, '#2a4218']]));
  path(ctx, [[-0.16, 0.7], [-0.4, 0.62, -0.42, 0.85], [-0.2, 1.0]]); fillStroke(ctx, 'rgba(160,220,200,0.45)'); // wing
  // scythe arms
  limb(ctx, [[0.1, 1.3], [0.32, 1.18], [0.3, 1.42]], 0.05, '#5a8a32');
  path(ctx, [[0.3, 1.42], [0.5, 1.5, 0.56, 1.3], [0.42, 1.4, 0.32, 1.36]]); fillStroke(ctx, '#d8e0e8', LW * 0.7);
  path(ctx, [[0.0, 1.38], [0.1, 1.62, 0.3, 1.66], [0.36, 1.56], [0.24, 1.42], [0.06, 1.36]]); fillStroke(ctx, '#7ab048');
  eye(ctx, 0.22, 1.56, 0.05, '#ff8020', '255,140,40');
  limb(ctx, [[0.14, 1.64], [0.1, 1.82, -0.04, 1.86]], 0.014, O);
};
// Grease Slime
E.slime = (ctx, p) => {
  const sq = sw(p, 0.06);
  path(ctx, [[-0.55, 0.02], [-0.6, 0.5 + sq, -0.1, 0.78 + sq], [0.4, 0.86 + sq, 0.55, 0.3], [0.62, 0.02]]);
  fillStroke(ctx, lin(ctx, -0.3, 0.8, 0.3, 0.0, [[0, '#6a5a8a'], [0.5, '#3a2e52'], [1, '#18122a']]));
  // rainbow oil sheen
  ell(ctx, -0.05, 0.5 + sq, 0.28, 0.1, -0.2); ctx.fillStyle = lin(ctx, -0.3, 0, 0.25, 0, [[0, 'rgba(255,80,200,0.35)'], [0.5, 'rgba(80,255,200,0.35)'], [1, 'rgba(255,220,80,0.35)']]); ctx.fill();
  // junk inside
  ctx.save(); ctx.translate(-0.2, 0.25); ctx.rotate(0.6); ctx.fillStyle = 'rgba(200,180,120,0.6)'; ctx.fillRect(-0.06, -0.015, 0.12, 0.03); ctx.restore();
  ell(ctx, 0.22, 0.2, 0.04, 0.04); ctx.strokeStyle = 'rgba(200,200,210,0.6)'; ctx.lineWidth = 0.015; ctx.stroke();
  eye(ctx, 0.12, 0.55 + sq, 0.07, '#ffffff', '255,255,200'); eye(ctx, 0.32, 0.5 + sq, 0.05, '#ffffff', '255,255,200');
  ctx.strokeStyle = O; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(0.14, 0.36 + sq); ctx.quadraticCurveTo(0.24, 0.3 + sq, 0.34, 0.37 + sq); ctx.stroke();
  shine(ctx, -0.25, 0.62 + sq, 0.1, 0.05, 0.4, 0.4);
  for (let i = 0; i < 3; i++) { const t = (p + i / 3) % 1; ell(ctx, -0.4 + i * 0.4, 0.02 - t * 0.0, 0.05, 0.02); ctx.fillStyle = 'rgba(30,20,50,0.8)'; ctx.fill(); }
};
// Hot Head: a little furnace imp with a flame for hair
E.demon = (ctx, p) => {
  const s = sw(p, 0.06);
  limb(ctx, [[-0.12, 0.36], [-0.18 + s, 0.18], [-0.1 + s, 0.02]], 0.08, '#5a1a12'); limb(ctx, [[0.12, 0.36], [0.18 - s, 0.18], [0.12 - s, 0.02]], 0.08, '#7a2418');
  // flame hair
  for (let k = 0; k < 5; k++) { const x = -0.2 + k * 0.1, hgt = 0.3 + ((k * 37) % 5) * 0.04 + sw(p * 2 + k * 0.2, 0.06);
    path(ctx, [[x - 0.08, 0.95], [x - 0.04, 0.95 + hgt * 0.6, x + 0.02, 0.95 + hgt], [x + 0.06, 0.95 + hgt * 0.5, x + 0.08, 0.95]]); ctx.fillStyle = k % 2 ? '#ffb020' : '#ff6020'; ctx.fill(); }
  glow(ctx, 0, 1.15, 0.45, '255,140,40', 0.5);
  body(ctx, 0, 0.62, 0.34, 0.34, '#e05a3a', '#9a2a1a', '#4a0e08');
  // grate mouth
  path(ctx, [[0.0, 0.42], [0.3, 0.44], [0.28, 0.6], [0.02, 0.58]]); fillStroke(ctx, '#2a0a06');
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,170,40,0.85)'; for (let i = 0; i < 4; i++) ctx.fillRect(0.04 + i * 0.065, 0.46, 0.03, 0.1); ctx.restore();
  eye(ctx, 0.1, 0.76, 0.05, '#ffe060', '255,220,80'); eye(ctx, 0.26, 0.74, 0.045, '#ffe060', '255,220,80');
  path(ctx, [[-0.24, 0.86], [-0.36, 1.06], [-0.16, 0.92]]); fillStroke(ctx, '#2a1a14'); path(ctx, [[0.22, 0.92], [0.3, 1.1], [0.32, 0.88]]); fillStroke(ctx, '#2a1a14');
  limb(ctx, [[0.25, 0.55], [0.44, 0.48 + s]], 0.06, '#9a2a1a');
};
// Crystal Lurker: a plant beast with crystal growths
E.plant = (ctx, p) => {
  const s = sw(p, 0.04);
  for (let i = 0; i < 4; i++) { const x = -0.4 + i * 0.26; limb(ctx, [[x, 0.25], [x - 0.08, 0.1], [x - 0.12 + s, 0.02]], 0.05, '#3a2a1a'); }
  path(ctx, [[-0.6, 0.15], [-0.7, 0.9, -0.2, 1.2], [0.4, 1.3, 0.6, 0.7], [0.62, 0.15]]); fillStroke(ctx, lin(ctx, -0.5, 1.2, 0.5, 0.1, [[0, '#4a7a4a'], [0.5, '#2a4a32'], [1, '#12201a']]));
  const cr = (x, y, hh, a, c1, c2) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); path(ctx, [[-0.06, 0], [-0.06, hh * 0.8], [0, hh], [0.06, hh * 0.8], [0.06, 0]]); fillStroke(ctx, lin(ctx, -0.06, 0, 0.06, 0, [[0, c2], [0.5, c1], [1, c2]]), LW * 0.6); ctx.restore(); glow(ctx, x, y + hh * 0.5, hh * 0.8, '120,240,255', 0.35); };
  cr(-0.3, 1.0, 0.4, 0.3, '#b0ffff', '#2a8aa0'); cr(-0.1, 1.15, 0.5, 0.05, '#b0ffff', '#2a8aa0'); cr(0.15, 1.12, 0.38, -0.3, '#e0b0ff', '#6a3aa0'); cr(0.35, 0.95, 0.3, -0.6, '#b0ffff', '#2a8aa0');
  // maw
  path(ctx, [[0.2, 0.3], [0.62, 0.36, 0.7, 0.62], [0.5, 0.7], [0.3, 0.58 + s]]); fillStroke(ctx, '#3a0e18');
  ctx.fillStyle = '#e8f0d8'; for (let i = 0; i < 4; i++) { const x = 0.32 + i * 0.09; path(ctx, [[x, 0.62 + s * 0.5], [x + 0.03, 0.52], [x + 0.06, 0.62 + s * 0.5]]); ctx.fill(); }
  eye(ctx, 0.2, 0.82, 0.06, '#80ffe0', '100,255,220'); eye(ctx, 0.0, 0.88, 0.045, '#80ffe0', '100,255,220');
};
// Twin Hoses: two pressurised hose-serpents rising from a tank
E.serpents = (ctx, p) => {
  path(ctx, [[-0.4, 0.0], [-0.42, 0.42], [0.36, 0.42], [0.38, 0.0]]); fillStroke(ctx, lin(ctx, -0.4, 0, 0.4, 0, [[0, '#8a8e98'], [0.5, '#4a4e58'], [1, '#22242a']]));
  ctx.fillStyle = '#e0c040'; ctx.fillRect(-0.4, 0.18, 0.78, 0.06); ctx.fillStyle = O; for (let i = 0; i < 6; i++) ctx.fillRect(-0.36 + i * 0.13, 0.18, 0.05, 0.06);
  const hose = (x0, ph, col, hx) => {
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([x0 + Math.sin(t * 5 + (p + ph) * TAU) * 0.12 * t + t * (hx - x0), 0.4 + t * 1.25]); }
    path(ctx, pts, false); ctx.strokeStyle = O; ctx.lineWidth = 0.16; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 0.11; ctx.stroke();
    const [x, y] = pts[10];
    path(ctx, [[x - 0.08, y - 0.06], [x + 0.18, y - 0.04], [x + 0.22, y + 0.06], [x - 0.06, y + 0.1]]); fillStroke(ctx, '#c9a050');
    eye(ctx, x + 0.04, y + 0.03, 0.035, '#ff4030');
    for (let k = 0; k < 2; k++) { const t = (p * 2 + k / 2 + ph) % 1; ell(ctx, x + 0.25 + t * 0.2, y + t * 0.05, 0.03 + t * 0.05, 0.02 + t * 0.03); ctx.fillStyle = `rgba(180,230,255,${0.7 * (1 - t)})`; ctx.fill(); }
  };
  hose(-0.15, 0, '#a03a2a', -0.05); hose(0.12, 0.5, '#2a6a8a', 0.22);
};
// Void Bat: a big ragged bat with a starfield in its wings
E.horror = (ctx, p, f, { w, h }) => {
  const flap = Math.sin(p * TAU);
  const wing = (dir) => {
    const tipY = 0.9 + flap * 0.65, midY = 0.95 + flap * 0.3;
    path(ctx, [[0, 1.0], [dir * 0.5, midY + 0.25], [dir * 1.12, tipY], [dir * 0.95, tipY - 0.3], [dir * 0.78, midY - 0.25], [dir * 0.55, midY - 0.15], [dir * 0.35, 0.72], [0, 0.82]]);
    fillStroke(ctx, lin(ctx, 0, 1.2, dir * 1.1, 0.4, [[0, '#3a2a5a'], [1, '#100a20']]));
    ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(220,220,255,0.8)'; for (let i = 0; i < 10; i++) { const sx = dir * (0.15 + ((i * 53) % 90) / 100), sy = 0.6 + ((i * 29) % 70) / 100; ctx.fillRect(sx, sy, 0.018, 0.018); } ctx.restore();
    limb(ctx, [[0, 1.0], [dir * 0.5, midY + 0.25], [dir * 1.12, tipY]], 0.03, '#5a4a7a');
  };
  wing(-1); wing(1);
  body(ctx, 0.05, 0.85, 0.28, 0.32, '#5a4a7a', '#2a1e44', '#0e0818');
  path(ctx, [[-0.08, 1.1], [-0.16, 1.4], [0.02, 1.16]]); fillStroke(ctx, '#2a1e44'); path(ctx, [[0.12, 1.12], [0.2, 1.42], [0.26, 1.1]]); fillStroke(ctx, '#2a1e44');
  eye(ctx, 0.04, 0.95, 0.05, '#c080ff', '190,120,255'); eye(ctx, 0.2, 0.94, 0.05, '#c080ff', '190,120,255');
  ctx.fillStyle = '#f0e8ff'; path(ctx, [[0.06, 0.74], [0.08, 0.66], [0.11, 0.74]]); ctx.fill(); path(ctx, [[0.16, 0.74], [0.18, 0.66], [0.21, 0.74]]); ctx.fill();
  limb(ctx, [[-0.05, 0.56], [-0.1, 0.4]], 0.04, '#2a1e44'); limb(ctx, [[0.15, 0.56], [0.2, 0.4]], 0.04, '#2a1e44');
};
// Moss Drake: a heavy ground dragon overgrown with moss and lichen
E['green-drake'] = (ctx, p) => {
  const s = sw(p, 0.08);
  limb(ctx, [[-0.6, 0.6], [-0.82, 0.7 + s * 0.3, -0.96, 0.5]], 0.14, '#2a4a2a');
  limb(ctx, [[-0.38, 0.5], [-0.42 + s, 0.25], [-0.36 + s, 0.02]], 0.15, '#1e3a20'); limb(ctx, [[0.3, 0.5], [0.36 - s, 0.25], [0.3 - s, 0.02]], 0.15, '#1e3a20');
  body(ctx, -0.1, 0.72, 0.6, 0.38, '#7a9a5a', '#3a5a32', '#16261a');
  for (let i = 0; i < 5; i++) { const x = -0.5 + i * 0.22; path(ctx, [[x, 1.04 - Math.abs(i - 2) * 0.03], [x + 0.08, 1.22 - Math.abs(i - 2) * 0.04], [x + 0.14, 1.04 - Math.abs(i - 2) * 0.03]]); fillStroke(ctx, '#c9a050', LW * 0.6); }
  ctx.fillStyle = 'rgba(160,210,90,0.6)'; for (let i = 0; i < 14; i++) { ell(ctx, -0.55 + ((i * 41) % 100) / 90, 0.8 + ((i * 23) % 30) / 100, 0.04, 0.025); ctx.fill(); }
  limb(ctx, [[-0.25, 0.48], [-0.2 - s, 0.25], [-0.26 - s, 0.02]], 0.15, '#2e5030'); limb(ctx, [[0.18, 0.48], [0.24 + s, 0.25], [0.2 + s, 0.02]], 0.15, '#2e5030');
  path(ctx, [[0.4, 0.9], [0.62, 1.2, 0.85, 1.18], [0.98, 1.06], [0.96, 0.9], [0.7, 0.82], [0.5, 0.64]]); fillStroke(ctx, lin(ctx, 0.5, 1.2, 0.9, 0.7, [[0, '#7a9a5a'], [1, '#2a4a2a']]));
  path(ctx, [[0.7, 0.88], [0.98, 0.9], [0.94, 0.8], [0.72, 0.8]]); fillStroke(ctx, '#1e3a20');
  eye(ctx, 0.8, 1.06, 0.045, '#ffe040', '255,230,60');
  path(ctx, [[0.68, 1.14], [0.6, 1.36], [0.76, 1.18]]); fillStroke(ctx, '#d8c8a0', LW * 0.6);
};
// Kite Wyrmling: a small flying dragon built from a kite and a lizard
E['pink-drake'] = (ctx, p) => {
  const flap = Math.sin(p * TAU);
  path(ctx, [[-0.2, 0.62], [-0.55, 0.62 + flap * 0.4 + 0.1], [-0.25, 0.5]]); fillStroke(ctx, '#7a2a5a');
  limb(ctx, [[-0.3, 0.5], [-0.6, 0.48, -0.8, 0.6 + sw(p, 0.05)]], 0.05, '#c04a7a');
  ctx.strokeStyle = '#f0d060'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(-0.8, 0.6 + sw(p, 0.05)); ctx.lineTo(-0.85, 0.48); ctx.stroke();
  [-0.85, -0.83].forEach((x, i) => { path(ctx, [[x, 0.5 - i * 0.08], [x + 0.04, 0.44 - i * 0.08], [x - 0.04, 0.44 - i * 0.08]]); ctx.fillStyle = '#ffd040'; ctx.fill(); });
  body(ctx, -0.05, 0.52, 0.32, 0.16, '#f08ab0', '#c04a7a', '#5a1a3a');
  path(ctx, [[-0.05, 0.62], [0.25, 0.62 + flap * 0.45 + 0.25], [0.45, 0.62 + flap * 0.3 + 0.1], [0.15, 0.56]]); fillStroke(ctx, lin(ctx, 0, 0.6, 0.4, 0.9, [[0, '#ffd060'], [1, '#e05a3a']]));
  limb(ctx, [[-0.05, 0.62], [0.45, 0.62 + flap * 0.3 + 0.1]], 0.02, '#5a3a20');
  path(ctx, [[0.22, 0.56], [0.42, 0.66, 0.6, 0.6], [0.62, 0.52], [0.4, 0.46], [0.25, 0.46]]); fillStroke(ctx, '#e06a9a');
  eye(ctx, 0.46, 0.58, 0.035, '#40e0ff', '80,220,255');
  limb(ctx, [[-0.1, 0.38], [-0.12, 0.26]], 0.04, '#7a2a5a'); limb(ctx, [[0.12, 0.38], [0.12, 0.26]], 0.04, '#7a2a5a');
};
// Spark Lizard: low, fast, crackling with electricity
E.lizard = (ctx, p, f) => {
  const s = sw(p, 0.08);
  limb(ctx, [[-0.35, 0.22], [-0.6, 0.24 + s * 0.5, -0.78, 0.12]], 0.06, '#2a5a8a');
  for (const [x, ph, c] of [[-0.2, 0.5, '#1a3a5a'], [0.2, 0, '#1a3a5a']]) limb(ctx, [[x, 0.18], [x + 0.1 + sw(p + ph, 0.08), 0.12], [x + sw(p + ph, 0.1), 0.02]], 0.05, c);
  body(ctx, 0, 0.24, 0.42, 0.13, '#6ab0e0', '#2a6aa0', '#0e2a48');
  for (let i = 0; i < 6; i++) { const x = -0.3 + i * 0.12; path(ctx, [[x, 0.34], [x + 0.04, 0.44], [x + 0.08, 0.34]]); ctx.fillStyle = '#ffe040'; ctx.fill(); }
  for (const [x, ph, c] of [[-0.1, 0, '#3a7ab0'], [0.3, 0.5, '#3a7ab0']]) limb(ctx, [[x, 0.18], [x + 0.1 + sw(p + ph, 0.08), 0.12], [x + sw(p + ph, 0.1), 0.02]], 0.05, c);
  path(ctx, [[0.32, 0.3], [0.5, 0.34, 0.66, 0.24], [0.68, 0.18], [0.45, 0.14], [0.32, 0.16]]); fillStroke(ctx, '#4a8ac0');
  eye(ctx, 0.5, 0.26, 0.03, '#ffffff', '200,240,255');
  // electric arcs
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(180,240,255,0.9)'; ctx.lineWidth = 0.015;
  for (let k = 0; k < 3; k++) { let x = -0.3 + k * 0.25, y = 0.42; ctx.beginPath(); ctx.moveTo(x, y); for (let j = 0; j < 4; j++) { x += 0.04; y += ((j + k + f) % 2 ? 0.05 : -0.05); ctx.lineTo(x, y); } ctx.stroke(); }
  ctx.restore(); glow(ctx, 0, 0.4, 0.35, '120,200,255', 0.35);
};
// Dock Crab: a crab wearing a barnacled bucket, with tentacle legs
E.crab = (ctx, p) => {
  for (let i = 0; i < 4; i++) { const x = -0.36 + i * 0.24, s = sw(p + i * 0.25, 0.06); limb(ctx, [[x * 0.6, 0.3], [x + s * 0.5, 0.18, x * 1.15 + s, 0.02]], 0.05, '#8a3a4a'); }
  body(ctx, 0, 0.42, 0.42, 0.24, '#e07050', '#a03a28', '#4a140c');
  rivets(ctx, [[-0.2, 0.5], [-0.1, 0.56], [0.12, 0.54], [0.25, 0.48]], 0.03, '#e8e0c8');
  // bucket hat
  path(ctx, [[-0.2, 0.6], [-0.16, 0.86], [0.18, 0.86], [0.22, 0.6]]); fillStroke(ctx, lin(ctx, -0.2, 0, 0.2, 0, [[0, '#8aa0a8'], [1, '#3a4a52']]));
  ctx.strokeStyle = O; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.arc(0.02, 0.84, 0.16, 0.2, Math.PI - 0.2); ctx.stroke();
  limb(ctx, [[0.05, 0.6], [0.08, 0.72]], 0.02, O); limb(ctx, [[0.2, 0.58], [0.26, 0.72]], 0.02, O);
  eye(ctx, 0.08, 0.74, 0.04, '#ffe060', '255,230,90'); eye(ctx, 0.26, 0.74, 0.04, '#ffe060', '255,230,90');
  const clawA = sw(p * 2, 0.15);
  ctx.save(); ctx.translate(0.42, 0.42); ctx.rotate(0.3 + clawA);
  path(ctx, [[0, 0], [0.22, 0.12, 0.26, -0.02], [0.12, 0.0], [0.24, -0.08, 0.02, -0.08]]); fillStroke(ctx, '#e07050'); ctx.restore();
};
// MECHA-CLAUS (stage 1 boss): a towering cyborg Santa. Half the face is torn away to a steel skull
// with a red targeting eye; one arm is a hydraulic limb gripping a candy-cane cannon at the hip.
E.santa = (ctx, p, f) => {
  ctx.translate(-0.1, 0);
  const b = sw(p, 0.03), step = sw(p, 0.06);
  const red = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, [[0, '#e0362c'], [0.5, '#a5161a'], [1, '#4a0608']]);
  const steel = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, [[0, '#d8dde2'], [0.5, '#7a8088'], [1, '#2a2e34']]);
  const fur = '#f2efe6';
  // the sack, slung over the far shoulder (behind everything)
  path(ctx, [[-0.45, 1.85], [-1.05, 2.05, -1.02, 1.5], [-1.0, 0.95, -0.55, 0.95], [-0.38, 1.2, -0.45, 1.85]]);
  fillStroke(ctx, lin(ctx, -1, 2, -0.5, 1, [[0, '#8a6a44'], [1, '#3e2c18']]));
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.02; [[-0.9, 1.7, -0.6, 1.2], [-0.8, 1.9, -0.55, 1.5]].forEach(([a, c, d, e]) => { ctx.beginPath(); ctx.moveTo(a, c); ctx.quadraticCurveTo(-0.85, 1.4, d, e); ctx.stroke(); });
  // a glowing present poking out of the sack's mouth
  path(ctx, [[-0.62, 1.86], [-0.42, 1.86], [-0.42, 2.04], [-0.62, 2.04]]); fillStroke(ctx, '#2f8a3a', LW * 0.6);
  ctx.fillStyle = '#e8c040'; ctx.fillRect(-0.535, 1.86, 0.03, 0.18);
  glow(ctx, -0.52, 1.95, 0.18, '255,90,40', 0.5);
  // legs + boots
  const leg = (x, s, col) => {
    limb(ctx, [[x, 0.85], [x + s, 0.45], [x + s * 1.2, 0.18]], 0.24, col);
    path(ctx, [[x + s * 1.2 - 0.16, 0.0], [x + s * 1.2 + 0.26, 0.0], [x + s * 1.2 + 0.24, 0.12], [x + s * 1.2 + 0.08, 0.26], [x + s * 1.2 - 0.14, 0.26]]); fillStroke(ctx, '#141012');
    ctx.fillStyle = fur; ctx.fillRect(x + s * 1.2 - 0.15, 0.24, 0.3, 0.06);
  };
  leg(-0.22, -step, '#6a0c10');
  leg(0.22, step, red(0, 0.9, 0, 0.2));
  // exposed knee servo on the near leg
  ell(ctx, 0.22 + step * 0.5, 0.5, 0.09, 0.08); fillStroke(ctx, steel(0.2, 0.58, 0.3, 0.42), LW * 0.6);
  ctx.translate(0, b);
  // coat body
  path(ctx, [[-0.68, 0.85], [-0.9, 1.4, -0.6, 1.88], [0.0, 2.02], [0.6, 1.88, 0.86, 1.4], [0.7, 0.85]]);
  fillStroke(ctx, red(-0.3, 1.9, 0.4, 0.85));
  // fur hem + centre seam
  path(ctx, [[-0.72, 0.8], [0.74, 0.8], [0.76, 0.96], [-0.74, 0.96]]); fillStroke(ctx, fur, LW * 0.7);
  ctx.fillStyle = fur; ctx.fillRect(0.02, 0.96, 0.12, 0.9);
  // belt and buckle
  ctx.fillStyle = '#141012'; ctx.fillRect(-0.82, 1.18, 1.66, 0.16);
  path(ctx, [[-0.04, 1.14], [0.22, 1.14], [0.22, 1.38], [-0.04, 1.38]]); fillStroke(ctx, '#e8c040', LW * 0.6);
  ctx.fillStyle = '#141012'; ctx.fillRect(0.03, 1.2, 0.12, 0.12);
  // rip in the coat showing ribcage plating
  path(ctx, [[-0.5, 1.45], [-0.36, 1.62], [-0.28, 1.5], [-0.16, 1.66], [-0.1, 1.44], [-0.24, 1.4], [-0.36, 1.48]]);
  fillStroke(ctx, steel(-0.4, 1.66, -0.2, 1.4), LW * 0.6);
  ctx.strokeStyle = '#2a2e34'; ctx.lineWidth = 0.014; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-0.44 + i * 0.1, 1.46); ctx.lineTo(-0.38 + i * 0.1, 1.6); ctx.stroke(); }
  glow(ctx, -0.3, 1.52, 0.2, '255,50,30', 0.35 + sw(p * 2, 0.15));
  // far arm (gloved) gripping the sack's neck
  limb(ctx, [[-0.55, 1.78], [-0.72, 1.62], [-0.62, 1.86]], 0.17, '#7a0e12');
  ell(ctx, -0.6, 1.88, 0.1, 0.09); fillStroke(ctx, '#141012');
  // beard: big, white, a bit singed
  path(ctx, [[-0.32, 2.1], [-0.42, 1.8, -0.2, 1.52], [0.02, 1.4], [0.3, 1.52, 0.5, 1.82], [0.46, 2.1]]);
  fillStroke(ctx, lin(ctx, 0, 2.1, 0, 1.4, [[0, '#ffffff'], [0.7, '#d8d4c8'], [1, '#8a8478']]));
  ctx.strokeStyle = 'rgba(120,110,100,0.5)'; ctx.lineWidth = 0.012; for (let i = 0; i < 6; i++) { const x = -0.22 + i * 0.12; ctx.beginPath(); ctx.moveTo(x, 2.0); ctx.quadraticCurveTo(x + 0.02, 1.75, x - 0.02 + i * 0.01, 1.55); ctx.stroke(); }
  // head: flesh on the left half, steel skull on the right (facing side)
  ell(ctx, 0.08, 2.24, 0.36, 0.34); fillStroke(ctx, lin(ctx, -0.2, 2.5, 0.3, 2.0, [[0, '#e8bfa4'], [1, '#9a6650']]));
  ctx.save(); ell(ctx, 0.08, 2.24, 0.36, 0.34); ctx.clip();
  path(ctx, [[0.06, 2.62], [0.12, 2.48], [0.04, 2.38], [0.14, 2.28], [0.06, 2.16], [0.16, 2.06], [0.1, 1.9], [0.6, 1.9], [0.6, 2.62]]);
  fillStroke(ctx, steel(0.1, 2.55, 0.45, 1.95), LW * 0.8);
  rivets(ctx, [[0.36, 2.44], [0.4, 2.1], [0.24, 2.0]], 0.02, '#4a4e56');
  // jaw pistons where the cheek used to be
  ctx.strokeStyle = '#2a2e34'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(0.22, 2.08); ctx.lineTo(0.36, 1.96); ctx.moveTo(0.3, 2.12); ctx.lineTo(0.42, 2.0); ctx.stroke();
  ctx.restore();
  // torn skin edge (raw red rim)
  ctx.strokeStyle = '#7a1a14'; ctx.lineWidth = 0.025;
  ctx.beginPath(); ctx.moveTo(0.06, 2.6); ctx.lineTo(0.12, 2.48); ctx.lineTo(0.04, 2.38); ctx.lineTo(0.14, 2.28); ctx.lineTo(0.06, 2.16); ctx.lineTo(0.16, 2.06); ctx.lineTo(0.1, 1.92); ctx.stroke();
  // flesh eye: angry, narrowed
  ell(ctx, -0.07, 2.28, 0.05, 0.03); ctx.fillStyle = '#fff'; ctx.fill(); ell(ctx, -0.06, 2.28, 0.02, 0.02); ctx.fillStyle = '#222'; ctx.fill();
  ctx.strokeStyle = '#e8e4da'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.16, 2.37); ctx.lineTo(0.0, 2.32); ctx.stroke();
  // steel eye socket with the red targeting eye
  ell(ctx, 0.26, 2.28, 0.095, 0.09); ctx.fillStyle = '#0a0a0c'; ctx.fill();
  glow(ctx, 0.26, 2.28, 0.6, '255,30,20', 0.75 + sw(p * 2, 0.2));
  ell(ctx, 0.26, 2.28, 0.065, 0.065); ctx.fillStyle = rad(ctx, 0.25, 2.29, 0.065, [[0, '#ffe0d0'], [0.35, '#ff3020'], [1, '#900000']]); ctx.fill();
  // nose and moustache over the seam
  ell(ctx, 0.1, 2.18, 0.06, 0.05); fillStroke(ctx, '#d87a6a', LW * 0.5);
  path(ctx, [[-0.2, 2.1], [-0.08, 2.18, 0.1, 2.12], [0.28, 2.18, 0.38, 2.08], [0.2, 2.06, 0.1, 2.08], [-0.06, 2.04, -0.2, 2.1]]); fillStroke(ctx, '#f6f4ee', LW * 0.6);
  // steel teeth bared where the lip is torn away
  ctx.fillStyle = '#0a0a0c'; ctx.fillRect(0.14, 1.99, 0.24, 0.07);
  ctx.fillStyle = '#d8dde2'; for (let i = 0; i < 5; i++) ctx.fillRect(0.15 + i * 0.047, 2.0, 0.034, 0.05);
  // soot and scorch marks on the beard
  ctx.fillStyle = 'rgba(40,30,30,0.35)'; [[0.3, 1.7, 0.08], [-0.2, 1.62, 0.06], [0.05, 1.5, 0.05]].forEach(([x, y, r]) => { ell(ctx, x, y, r, r * 0.7); ctx.fill(); });
  // hat with a drooping, scorched pom-pom
  path(ctx, [[-0.3, 2.44], [-0.2, 2.74, 0.02, 2.82], [-0.3, 2.86, -0.5, 2.62], [-0.34, 2.72, -0.18, 2.6], [0.24, 2.58, 0.46, 2.44]]);
  fillStroke(ctx, red(-0.2, 2.8, 0.2, 2.44));
  path(ctx, [[-0.34, 2.38], [0.48, 2.38], [0.48, 2.5], [-0.34, 2.5]]); fillStroke(ctx, fur, LW * 0.6);
  ell(ctx, -0.52, 2.58, 0.09, 0.09); fillStroke(ctx, '#d8d0c0', LW * 0.6);
  // hydraulic near arm holding the candy-cane cannon at hip height, barrel pointing forward
  limb(ctx, [[0.56, 1.72], [0.8, 1.24], [0.72, 0.72]], 0.13, '#5a6068');
  ctx.strokeStyle = '#c8cdd2'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(0.6, 1.62); ctx.lineTo(0.78, 1.22); ctx.stroke();
  ell(ctx, 0.8, 1.24, 0.08, 0.08); fillStroke(ctx, steel(0.74, 1.4, 0.82, 1.28), LW * 0.5);
  // the cannon: a thick striped candy cane, hook curling back up behind the hand
  const cy = 0.62;
  ctx.save(); ctx.translate(0.6, cy);
  path(ctx, [[0, -0.09], [0.62, -0.09], [0.62, 0.09], [0, 0.09]]); fillStroke(ctx, '#f8f4ee', LW * 0.7);
  ctx.save(); path(ctx, [[0, -0.09], [0.62, -0.09], [0.62, 0.09], [0, 0.09]]); ctx.clip();
  ctx.fillStyle = '#d0181c'; for (let i = -2; i < 8; i++) { path(ctx, [[i * 0.1, -0.1], [i * 0.1 + 0.05, -0.1], [i * 0.1 + 0.11, 0.1], [i * 0.1 + 0.06, 0.1]]); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = O; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.arc(-0.02, 0.16, 0.16, -Math.PI / 2, Math.PI * 0.7, true); ctx.stroke();
  ctx.strokeStyle = '#f8f4ee'; ctx.lineWidth = 0.14; ctx.stroke();
  ctx.strokeStyle = '#d0181c'; ctx.lineWidth = 0.05; ctx.setLineDash([0.06, 0.06]); ctx.stroke(); ctx.setLineDash([]);
  // muzzle
  path(ctx, [[0.6, -0.12], [0.72, -0.12], [0.72, 0.12], [0.6, 0.12]]); fillStroke(ctx, steel(0.6, 0.12, 0.72, -0.12), LW * 0.6);
  glow(ctx, 0.74, 0, 0.16, '255,60,60', 0.5 + sw(p * 2, 0.2));
  ctx.restore();
  // steel claw-hand wrapped round the grip
  ell(ctx, 0.72, 0.68, 0.1, 0.09); fillStroke(ctx, steel(0.68, 0.76, 0.78, 0.6), LW * 0.6);
};
// SGT. WHISKERS-9 (stage 2 boss): a cyborg alley cat on four legs. A red headband is pulled down over
// its eyes, its tails flapping behind; the fur is torn away to steel at the jaw, shoulder and hind leg.
// A fish-pill launcher is bolted to its back.
E.cat = (ctx, p, f) => {
  ctx.translate(-0.1, 0);
  const b = sw(p, 0.025), step = sw(p, 0.07);
  const fur = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, [[0, '#c8a070'], [0.5, '#8a6440'], [1, '#3e2a18']]);
  const steel = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, [[0, '#dfe3e8'], [0.5, '#80868e'], [1, '#2a2e34']]);
  // tail: a segmented steel tail with a tuft
  ctx.save();
  const tw = sw(p, 0.12);
  ctx.strokeStyle = O; ctx.lineWidth = 0.16; ctx.beginPath(); ctx.moveTo(-0.95, 0.9); ctx.quadraticCurveTo(-1.35, 1.1 + tw, -1.2, 1.6 + tw); ctx.stroke();
  ctx.strokeStyle = '#80868e'; ctx.lineWidth = 0.1; ctx.stroke();
  ctx.strokeStyle = '#2a2e34'; ctx.lineWidth = 0.1; ctx.setLineDash([0.02, 0.08]); ctx.stroke(); ctx.setLineDash([]);
  ell(ctx, -1.2, 1.64 + tw, 0.1, 0.12); fillStroke(ctx, '#8a6440', LW * 0.6);
  ctx.restore();
  // far legs
  const leg = (x, s, col, front) => {
    const kx = x + s + (front ? 0.06 : -0.08);
    limb(ctx, [[x, 0.8], [kx, 0.4], [x + s * 1.3, 0.1]], 0.2, col);
    ell(ctx, x + s * 1.3 + 0.06, 0.06, 0.15, 0.07); fillStroke(ctx, col, LW * 0.7);
    // claws
    ctx.fillStyle = '#e8e4da'; for (let i = 0; i < 3; i++) { path(ctx, [[x + s * 1.3 + 0.1 + i * 0.05, 0.02], [x + s * 1.3 + 0.16 + i * 0.05, -0.02], [x + s * 1.3 + 0.13 + i * 0.05, 0.04]]); ctx.fill(); }
  };
  leg(-0.6, step, '#4a3220', false); leg(0.55, -step, '#4a3220', true);
  ctx.translate(0, b);
  // body: long, muscular, low
  path(ctx, [[-0.98, 0.7], [-1.05, 1.15, -0.7, 1.28], [0.0, 1.32, 0.55, 1.3], [0.85, 1.2, 0.9, 0.85], [0.7, 0.5, 0.2, 0.52], [-0.5, 0.48, -0.98, 0.7]]);
  fillStroke(ctx, fur(-0.2, 1.3, 0, 0.5));
  // tabby stripes
  ctx.strokeStyle = 'rgba(40,24,12,0.55)'; ctx.lineWidth = 0.05;
  for (let i = 0; i < 5; i++) { const x = -0.75 + i * 0.28; ctx.beginPath(); ctx.moveTo(x, 1.27); ctx.quadraticCurveTo(x + 0.08, 1.0, x - 0.02, 0.82); ctx.stroke(); }
  // belly fur
  path(ctx, [[-0.6, 0.56], [0.0, 0.5, 0.55, 0.56], [0.3, 0.7, -0.1, 0.68]]); fillStroke(ctx, '#e8d8bc', LW * 0.5);
  // torn hip: steel thigh piston
  path(ctx, [[-0.82, 0.62], [-0.7, 0.98], [-0.52, 0.86], [-0.46, 1.02], [-0.36, 0.66]]); fillStroke(ctx, steel(-0.7, 1.0, -0.4, 0.6), LW * 0.6);
  ctx.strokeStyle = '#2a2e34'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(-0.66, 0.9); ctx.lineTo(-0.5, 0.7); ctx.stroke();
  rivets(ctx, [[-0.7, 0.72], [-0.42, 0.8]], 0.02, '#3a3e44');
  // fish-pill launcher bolted to the back: a drum magazine and a stubby barrel pointing forward
  path(ctx, [[-0.35, 1.28], [-0.32, 1.42], [0.2, 1.42], [0.24, 1.28]]); fillStroke(ctx, '#3a3e44', LW * 0.6);
  ell(ctx, -0.2, 1.58, 0.2, 0.18); fillStroke(ctx, steel(-0.3, 1.74, -0.1, 1.42));
  ctx.fillStyle = '#ff8a2a'; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + p * TAU; ell(ctx, -0.2 + Math.cos(a) * 0.1, 1.58 + Math.sin(a) * 0.09, 0.03, 0.03); ctx.fill(); }
  path(ctx, [[-0.05, 1.5], [0.42, 1.5], [0.42, 1.64], [-0.05, 1.64]]); fillStroke(ctx, steel(0, 1.64, 0, 1.5), LW * 0.6);
  path(ctx, [[0.42, 1.47], [0.5, 1.47], [0.5, 1.67], [0.42, 1.67]]); fillStroke(ctx, '#2a2e34', LW * 0.5);
  // near legs
  leg(-0.42, -step, fur(0, 0.8, 0, 0.1), false); leg(0.68, step, fur(0, 0.8, 0, 0.1), true);
  // shoulder: torn to steel
  path(ctx, [[0.5, 1.1], [0.62, 1.24], [0.78, 1.16], [0.8, 0.92], [0.64, 0.86]]); fillStroke(ctx, steel(0.6, 1.24, 0.8, 0.86), LW * 0.6);
  rivets(ctx, [[0.66, 1.1], [0.72, 0.96]], 0.02, '#3a3e44');
  // head (drawn big: the headband is the star)
  ctx.save(); ctx.translate(0.95, 1.25); ctx.scale(1.3, 1.3); ctx.translate(-0.95, -1.25);
  ell(ctx, 1.02, 1.38, 0.36, 0.32); fillStroke(ctx, fur(1.0, 1.7, 1.0, 1.06));
  // ears (one is bent steel)
  path(ctx, [[0.78, 1.6], [0.8, 1.9], [0.98, 1.68]]); fillStroke(ctx, '#8a6440');
  path(ctx, [[0.83, 1.64], [0.84, 1.82], [0.94, 1.68]]); ctx.fillStyle = '#d88a7a'; ctx.fill();
  path(ctx, [[1.06, 1.68], [1.2, 1.92], [1.28, 1.6]]); fillStroke(ctx, steel(1.1, 1.9, 1.3, 1.6), LW * 0.7);
  // muzzle with a torn steel jaw
  ell(ctx, 1.3, 1.24, 0.17, 0.13); fillStroke(ctx, '#e8d8bc', LW * 0.7);
  path(ctx, [[1.12, 1.18], [1.42, 1.14], [1.4, 1.06], [1.16, 1.04]]); fillStroke(ctx, steel(1.2, 1.18, 1.3, 1.04), LW * 0.6);
  ctx.fillStyle = '#f2f0ea'; for (let i = 0; i < 4; i++) { const x = 1.2 + i * 0.05; path(ctx, [[x, 1.16], [x + 0.02, 1.1], [x + 0.04, 1.16]]); ctx.fill(); }
  ell(ctx, 1.44, 1.3, 0.04, 0.03); ctx.fillStyle = '#d06070'; ctx.fill(); // nose
  // wire whiskers
  ctx.strokeStyle = '#c8cdd2'; ctx.lineWidth = 0.012;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(1.36, 1.24 - i * 0.03); ctx.lineTo(1.62, 1.3 - i * 0.07); ctx.stroke(); }
  // the headband: red, pulled down over the eyes, knot and tails streaming behind the head
  path(ctx, [[0.68, 1.36], [0.72, 1.52], [1.36, 1.5], [1.38, 1.34]]); fillStroke(ctx, lin(ctx, 0, 1.52, 0, 1.34, [[0, '#ff3a2a'], [1, '#a8100c']]), LW * 0.7);
  ctx.strokeStyle = 'rgba(80,0,0,0.5)'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(0.72, 1.44); ctx.lineTo(1.37, 1.42); ctx.stroke();
  glow(ctx, 1.2, 1.43, 0.3, '255,40,30', 0.7 + sw(p * 2, 0.2)); // the eye-laser glowing through
  ell(ctx, 0.68, 1.44, 0.06, 0.06); fillStroke(ctx, '#c41a14', LW * 0.6);
  const flap = sw(p, 0.06);
  path(ctx, [[0.66, 1.46], [0.4, 1.56 + flap, 0.18, 1.5 + flap], [0.24, 1.42 + flap], [0.44, 1.46 + flap, 0.64, 1.4]]); fillStroke(ctx, '#d42418', LW * 0.6);
  path(ctx, [[0.66, 1.42], [0.44, 1.36 - flap, 0.26, 1.24 - flap], [0.34, 1.2 - flap], [0.5, 1.3 - flap, 0.66, 1.38]]); fillStroke(ctx, '#b81a12', LW * 0.6);
  // scar
  ctx.strokeStyle = '#5a2a1a'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(0.95, 1.66); ctx.lineTo(1.05, 1.52); ctx.moveTo(0.96, 1.6); ctx.lineTo(1.02, 1.62); ctx.stroke();
  ctx.restore();
};
// THE RUST COLOSSUS (stage 4 boss): a giant, rusted war-mech built around an orb like the hero's own,
// one red eye, spider-claw arms on its back, a plasma cannon crackling purple and a spinning energy shield.
E.mech = (ctx, p, f) => {
  ctx.translate(-0.1, 0);
  const b = sw(p, 0.025), step = sw(p, 0.05);
  const iron = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, [[0, '#6a6660'], [0.45, '#3a3632'], [1, '#141210']]);
  const rust = (pts) => { ctx.fillStyle = 'rgba(150,70,30,0.55)'; pts.forEach(([x, y, r]) => { ell(ctx, x, y, r, r * 0.7, x * 3); ctx.fill(); }); };
  // the energy shield on the far arm, spinning behind the body
  ctx.save(); ctx.translate(-0.88, 1.55);
  glow(ctx, 0, 0, 1.0, '170,60,255', 0.85);
  ell(ctx, 0, 0, 0.72, 0.72); fillStroke(ctx, rad(ctx, 0, 0, 0.72, [[0, '#6a4a8a'], [0.6, '#3a2456'], [1, '#160a24']]));
  ctx.rotate(p * TAU);
  for (let r = 0.18; r < 0.7; r += 0.13) { ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(225,160,255,0.95)'; ctx.lineWidth = 0.045;
  for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(0, 0, 0.4 + k * 0.09, k * 1.6, k * 1.6 + 2.2); ctx.stroke(); }
  ell(ctx, 0, 0, 0.1, 0.1); ctx.fillStyle = '#1a1620'; ctx.fill();
  ctx.restore();
  // far leg
  limb(ctx, [[-0.35, 1.2], [-0.45 - step, 0.6], [-0.4 - step * 1.4, 0.15]], 0.34, '#24201c');
  path(ctx, [[-0.7 - step * 1.4, 0], [-0.1 - step * 1.4, 0], [-0.15 - step * 1.4, 0.2], [-0.62 - step * 1.4, 0.22]]); fillStroke(ctx, '#1a1614');
  // spider-claw arms rising from the back
  const claw = (x0, y0, x1, y1, x2, y2) => { limb(ctx, [[x0, y0], [x1, y1], [x2, y2]], 0.07, '#3a3632'); ctx.strokeStyle = O; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 + 0.1, y2 - 0.14); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 0.1, y2 - 0.12); ctx.stroke(); };
  claw(-0.5, 2.5, -0.9, 3.0 + b, -1.15, 2.75 + b);
  claw(0.45, 2.6, 0.75, 3.05 + b, 1.0, 2.8 + b);
  ctx.translate(0, b);
  // hips + near leg (big armoured piston leg)
  path(ctx, [[-0.5, 1.15], [0.55, 1.15], [0.45, 1.4], [-0.45, 1.4]]); fillStroke(ctx, iron(0, 1.4, 0, 1.15));
  limb(ctx, [[0.3, 1.2], [0.38 + step, 0.62], [0.35 + step * 1.4, 0.15]], 0.38, '#3a3632');
  ell(ctx, 0.38 + step, 0.64, 0.2, 0.18); fillStroke(ctx, iron(0.3, 0.8, 0.45, 0.5));
  path(ctx, [[0.05 + step * 1.4, 0], [0.75 + step * 1.4, 0], [0.7 + step * 1.4, 0.24], [0.12 + step * 1.4, 0.26]]); fillStroke(ctx, iron(0.4, 0.26, 0.4, 0));
  rust([[0.42 + step, 0.4, 0.06], [0.3 + step, 0.9, 0.05]]);
  // the orb body
  const cy = 2.0, R = 0.88;
  ell(ctx, 0, cy, R, R); fillStroke(ctx, rad(ctx, -0.3, cy + 0.4, R * 1.3, [[0, '#7a766e'], [0.4, '#3e3a36'], [1, '#100e0c']]));
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.025;
  ctx.beginPath(); ctx.ellipse(0, cy, R, R * 0.25, 0, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.2, cy + R - 0.02); ctx.lineTo(-0.25, cy + 0.25); ctx.moveTo(0.25, cy + R - 0.02); ctx.lineTo(0.3, cy + 0.25); ctx.moveTo(-0.3, cy - 0.25); ctx.lineTo(-0.3, cy - R + 0.05); ctx.moveTo(0.3, cy - 0.25); ctx.lineTo(0.3, cy - R + 0.05); ctx.stroke();
  rust([[-0.5, cy + 0.4, 0.09], [0.55, cy + 0.55, 0.07], [-0.6, cy - 0.3, 0.08], [0.2, cy + 0.7, 0.05], [0.6, cy - 0.5, 0.06], [-0.2, cy - 0.6, 0.07]]);
  shine(ctx, -0.35, cy + 0.5, 0.25, 0.1, 0.16, 0.5);
  // antennae
  limb(ctx, [[-0.3, cy + R - 0.05], [-0.34, cy + R + 0.2]], 0.03, '#2a2622'); limb(ctx, [[0.25, cy + R - 0.04], [0.28, cy + R + 0.22]], 0.03, '#2a2622');
  // shoulder pauldron (near)
  ell(ctx, 0.72, cy - 0.1, 0.34, 0.32); fillStroke(ctx, iron(0.6, cy + 0.2, 0.85, cy - 0.4));
  rust([[0.78, cy - 0.05, 0.07]]);
  // the eye: housing, red core, amber side lamps
  const ex = 0.32, ey = cy + 0.05;
  ell(ctx, ex, ey, 0.34, 0.33); fillStroke(ctx, '#1a1614');
  ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.ellipse(ex, ey, 0.28, 0.27, 0, 0, TAU); ctx.stroke();
  glow(ctx, ex, ey, 0.9, '255,30,20', 0.7 + sw(p * 2, 0.15));
  ell(ctx, ex, ey, 0.22, 0.21); ctx.fillStyle = rad(ctx, ex - 0.04, ey + 0.04, 0.22, [[0, '#ffe8d8'], [0.25, '#ff4030'], [0.75, '#c00c06'], [1, '#400000']]); ctx.fill();
  ell(ctx, ex - 0.06, ey + 0.07, 0.05, 0.035); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  for (const lx of [-0.15, 0.74]) { ell(ctx, lx, ey, 0.06, 0.06); fillStroke(ctx, '#ffb040', LW * 0.5); glow(ctx, lx, ey, 0.16, '255,170,60', 0.8); }
  // the plasma cannon, held low and pointing forward-down
  ctx.save(); ctx.translate(0.55, 1.45); ctx.rotate(-0.32);
  path(ctx, [[-0.3, -0.2], [1.05, -0.2], [1.05, 0.2], [-0.3, 0.2]]); fillStroke(ctx, iron(0, 0.2, 0, -0.2));
  for (let i = 0; i < 4; i++) { const x = -0.15 + i * 0.27; path(ctx, [[x, -0.16], [x + 0.18, -0.16], [x + 0.18, 0.16], [x, 0.16]]); ctx.fillStyle = 'rgba(80,140,255,0.85)'; ctx.fill(); glow(ctx, x + 0.09, 0, 0.2, '100,150,255', 0.4); }
  ctx.strokeStyle = 'rgba(210,140,255,0.9)'; ctx.lineWidth = 0.018;
  ctx.beginPath(); for (let i = 0; i <= 10; i++) { const x = -0.25 + i * 0.13, y = ((i * 37 + f * 13) % 7 - 3) * 0.04; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
  path(ctx, [[1.05, -0.24], [1.25, -0.24], [1.25, 0.24], [1.05, 0.24]]); fillStroke(ctx, iron(1.1, 0.24, 1.2, -0.24), LW * 0.6);
  glow(ctx, 1.3, 0, 0.42, '190,80,255', 0.8 + sw(p * 2, 0.15));
  ell(ctx, 1.27, 0, 0.06, 0.14); ctx.fillStyle = '#f0d0ff'; ctx.fill();
  ctx.restore();
  // near arm gripping the cannon
  limb(ctx, [[0.72, cy - 0.25], [0.95, 1.45], [0.75, 1.35]], 0.2, '#2e2a26');
  ell(ctx, 0.78, 1.35, 0.14, 0.13); fillStroke(ctx, iron(0.7, 1.45, 0.85, 1.25));
};
// Reindeer drone: a robot reindeer head on a rotor, red nose lamp
E.drone = (ctx, p) => {
  const b = sw(p, 0.03); ctx.translate(0, b);
  // rotor
  ctx.fillStyle = '#2a2e34'; ctx.fillRect(-0.02, 0.86, 0.04, 0.1);
  const pw = 0.42 * Math.abs(Math.cos(p * 3 * TAU)) + 0.06; ell(ctx, 0, 0.97, pw, 0.03); ctx.fillStyle = 'rgba(210,220,230,0.8)'; ctx.fill();
  // antlers (bent steel)
  ctx.strokeStyle = O; ctx.lineWidth = 0.06;
  const antler = (s) => { ctx.beginPath(); ctx.moveTo(-0.06 * s, 0.72); ctx.lineTo(-0.18 * s, 0.9); ctx.lineTo(-0.3 * s, 0.94); ctx.moveTo(-0.18 * s, 0.9); ctx.lineTo(-0.16 * s, 1.02); ctx.stroke(); };
  antler(1); antler(-1);
  ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 0.03; antler(1); antler(-1);
  // head
  path(ctx, [[-0.26, 0.5], [-0.28, 0.76, -0.04, 0.82], [0.22, 0.8, 0.34, 0.62], [0.48, 0.5], [0.46, 0.38], [0.2, 0.32], [-0.2, 0.34]]);
  fillStroke(ctx, lin(ctx, 0, 0.82, 0, 0.32, [[0, '#9a7a54'], [1, '#4a3420']]));
  // steel jaw plate + rivets
  path(ctx, [[0.0, 0.42], [0.44, 0.42], [0.42, 0.34], [0.04, 0.32]]); fillStroke(ctx, '#7a8088', LW * 0.5);
  rivets(ctx, [[0.1, 0.38], [0.3, 0.38]], 0.018, '#c8cdd2');
  // ear
  path(ctx, [[-0.16, 0.7], [-0.32, 0.78], [-0.18, 0.62]]); fillStroke(ctx, '#6a4c30', LW * 0.5);
  // red visor eye and glowing nose
  ell(ctx, 0.12, 0.62, 0.05, 0.035); ctx.fillStyle = '#ff2a1a'; ctx.fill(); glow(ctx, 0.12, 0.62, 0.12, '255,40,30', 0.7);
  ell(ctx, 0.48, 0.46, 0.06, 0.06); fillStroke(ctx, '#ff3a2a', LW * 0.5); glow(ctx, 0.48, 0.46, 0.22, '255,50,40', 0.8 + sw(p * 2, 0.15));
  // jingle bell hanging below
  limb(ctx, [[0.05, 0.32], [0.05, 0.2]], 0.015, '#2a2e34');
  ell(ctx, 0.05, 0.15, 0.06, 0.06); fillStroke(ctx, '#e8c040', LW * 0.5);
};
// THE JUNK WYRM (boss): a scrap-metal dragon with a furnace heart
E['fire-drake'] = (ctx, p, f, { w, h }) => {
  const flap = Math.sin(p * TAU);
  const plate = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, [[0, '#7a6a5a'], [0.45, '#4a3a32'], [1, '#1a1210']]);
  // far wing
  const wing = (dir, dark) => {
    const tip = [dir * -1.95, 2.9 + flap * 0.85], mid = [dir * -1.1, 3.2 + flap * 0.4];
    path(ctx, [[-0.2, 2.2], [mid[0], mid[1]], [tip[0], tip[1]], [tip[0] + 0.1, tip[1] - 0.7], [dir * -1.5, 2.0 + flap * 0.4], [dir * -1.0, 1.9 + flap * 0.2], [dir * -0.6, 1.7], [0.0, 1.8]]);
    fillStroke(ctx, lin(ctx, 0, 3, -1.8, 1.8, dark ? [[0, '#3a2a26'], [1, '#160e0c']] : [[0, '#6a4a3a'], [1, '#2a1a14']]), 0.06);
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.03;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-0.2 - i * 0.3, 1.6); ctx.lineTo(-0.2 - i * 0.3 + 0.2, 3.6); ctx.stroke(); }
    ctx.fillStyle = 'rgba(200,140,80,0.5)'; for (let i = 0; i < 18; i++) { ell(ctx, -0.3 - ((i * 37) % 160) / 100, 1.9 + ((i * 53) % 130) / 100, 0.025, 0.025); ctx.fill(); }
    ctx.restore();
    limb(ctx, [[-0.2, 2.2], mid, tip], 0.1, dark ? '#4a3a32' : '#8a7a6a');
  };
  wing(1, true);
  // tail of chain links
  for (let i = 0; i < 9; i++) { const t = i / 8, x = -0.7 - t * 1.4, y = 1.0 - t * 0.5 + Math.sin(t * 4 + p * TAU) * 0.15; ell(ctx, x, y, 0.13 - t * 0.05, 0.09 - t * 0.03, 0.3); ctx.strokeStyle = O; ctx.lineWidth = 0.09; ctx.stroke(); ctx.strokeStyle = '#8a7a6a'; ctx.lineWidth = 0.05; ctx.stroke(); }
  path(ctx, [[-2.15, 0.45], [-2.4, 0.6], [-2.3, 0.3], [-2.0, 0.38]]); fillStroke(ctx, '#c9a050');
  // hind legs
  limb(ctx, [[-0.5, 1.0], [-0.3, 0.6], [-0.5, 0.2]], 0.24, '#2a1e1a'); limb(ctx, [[0.4, 1.0], [0.62, 0.6], [0.45, 0.2]], 0.24, '#3a2a24');
  // body: riveted boiler
  path(ctx, [[-0.95, 1.2], [-1.0, 2.1, -0.2, 2.35], [0.6, 2.4, 0.95, 1.9], [1.05, 1.2, 0.6, 0.85], [-0.3, 0.75, -0.95, 1.2]]);
  fillStroke(ctx, plate(-0.6, 2.4, 0.6, 0.8), 0.06);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.03; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-0.9 + i * 0.5, 0.9); ctx.quadraticCurveTo(-0.7 + i * 0.5, 1.6, -0.85 + i * 0.5, 2.3); ctx.stroke(); }
  rivets(ctx, [[-0.6, 1.9], [-0.2, 2.1], [0.3, 2.1], [0.7, 1.8], [-0.7, 1.3], [0.85, 1.3]], 0.04, '#c0a070');
  // furnace heart
  ell(ctx, 0.15, 1.35, 0.42, 0.36); fillStroke(ctx, '#1a0e0a', 0.06);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ell(ctx, 0.15, 1.35, 0.34, 0.28); ctx.fillStyle = rad(ctx, 0.15, 1.35, 0.34, [[0, `rgba(255,240,180,${0.95})`], [0.4, 'rgba(255,140,40,0.9)'], [1, 'rgba(160,30,10,0.8)']]); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#1a0e0a'; for (let i = 0; i < 5; i++) ctx.fillRect(-0.17 + i * 0.14, 1.08, 0.05, 0.55);
  glow(ctx, 0.15, 1.35, 1.1, '255,120,30', 0.5 + sw(p * 2, 0.15));
  // pipes / exhaust stacks on the back
  for (let i = 0; i < 3; i++) { const x = -0.6 + i * 0.32; ctx.fillStyle = '#3a2e28'; ctx.fillRect(x, 2.2, 0.14, 0.35 + i * 0.08); ctx.strokeStyle = O; ctx.lineWidth = 0.05; ctx.strokeRect(x, 2.2, 0.14, 0.35 + i * 0.08);
    const t = (p + i / 3) % 1; ell(ctx, x + 0.07 - t * 0.2, 2.65 + i * 0.08 + t * 0.5, 0.08 + t * 0.12, 0.07 + t * 0.1); ctx.fillStyle = `rgba(60,50,50,${0.7 * (1 - t)})`; ctx.fill(); }
  // front legs
  limb(ctx, [[0.6, 1.1], [0.9, 0.7], [0.75, 0.25]], 0.22, '#4a3a32');
  path(ctx, [[0.6, 0.15], [1.0, 0.15], [1.05, 0.3], [0.65, 0.32]]); fillStroke(ctx, '#c9a050', 0.05);
  // neck (stacked rings)
  for (let i = 0; i < 6; i++) { const t = i / 5; const x = 0.8 + t * 0.75, y = 1.9 + Math.sin(t * 2.2) * 0.8; ell(ctx, x, y, 0.26 - t * 0.04, 0.22 - t * 0.03); fillStroke(ctx, plate(x, y + 0.2, x, y - 0.2), 0.05); }
  // head
  const hx = 1.55, hy = 2.65, jaw = 0.08 + Math.max(0, sw(p * 2, 0.08));
  path(ctx, [[hx - 0.3, hy + 0.2], [hx + 0.2, hy + 0.42, hx + 0.65, hy + 0.15], [hx + 0.72, hy - 0.02], [hx + 0.3, hy - 0.06], [hx - 0.25, hy - 0.15]]); fillStroke(ctx, plate(hx, hy + 0.4, hx, hy - 0.15), 0.06);
  path(ctx, [[hx - 0.2, hy - 0.12], [hx + 0.62, hy - 0.08 - jaw], [hx + 0.58, hy - 0.22 - jaw], [hx - 0.1, hy - 0.3]]); fillStroke(ctx, '#2a1e1a', 0.06);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; path(ctx, [[hx, hy - 0.1], [hx + 0.6, hy - 0.06], [hx + 0.58, hy - 0.08 - jaw], [hx, hy - 0.2]]); ctx.fillStyle = 'rgba(255,150,40,0.8)'; ctx.fill(); ctx.restore();
  ctx.fillStyle = '#e8e0d0'; for (let i = 0; i < 6; i++) { const x = hx + i * 0.1; path(ctx, [[x, hy - 0.06], [x + 0.03, hy - 0.16], [x + 0.06, hy - 0.06]]); ctx.fill(); }
  // horns made of bent rebar
  limb(ctx, [[hx - 0.15, hy + 0.3], [hx - 0.45, hy + 0.7, hx - 0.7, hy + 0.65]], 0.07, '#8a5a3a');
  limb(ctx, [[hx + 0.05, hy + 0.35], [hx - 0.1, hy + 0.75, hx - 0.3, hy + 0.85]], 0.06, '#7a4a2a');
  // eyes
  eye(ctx, hx + 0.25, hy + 0.17, 0.08, '#ffe040', '255,200,60');
  glow(ctx, hx + 0.25, hy + 0.17, 0.4, '255,200,60', 0.5);
  rivets(ctx, [[hx - 0.1, hy + 0.12], [hx + 0.45, hy + 0.18]], 0.035, '#c0a070');
  // near wing on top
  wing(1, false);
};

// Returns { mobs: {key: [frames]}, dims: {key: {w,h}}, rider, mount: [frames], wing }
export function buildSprites(KINDS) {
  const mobs = {}, dims = {};
  for (const [key, k] of Object.entries(KINDS)) {
    const fn = E[key]; if (!fn) continue;
    const auth = AUTHOR[key] || { w: 1.2, h: 1.2 };
    const sc = k.w / auth.w, pad = 1.06;
    const W = auth.w * sc * pad, H = auth.h * sc * pad;
    dims[key] = { w: W, h: H };
    mobs[key] = sprite(W, H, key === 'fire-drake' || key === 'santa' || key === 'cat' || key === 'mech' ? 90 : 130, (ctx, p, f, d) => {
      ctx.translate(0, auth.h * sc * (pad - 1) / 2);
      ctx.scale(sc, sc);
      fn(ctx, p, f, d);
    }, 4);
  }
  // rider frames: idle, idle-breathe, throw, hit
  const rider = [0, 1, 2, 3].map(pose => sprite(0.8, 1.16, 260, (ctx) => { ctx.translate(-0.03, 0); drawRider(ctx, pose); })[0]);
  // mount frames: 4 walk, air, hurt
  const mount = [];
  for (let i = 0; i < 4; i++) mount.push(sprite(2.6, 1.76, 150, (ctx) => { ctx.translate(-0.02, 0); drawMount(ctx, i / 4, i, 'walk'); })[0]);
  mount.push(sprite(2.6, 1.76, 150, (ctx) => { ctx.translate(-0.02, 0); drawMount(ctx, 0, 0, 'air'); })[0]);
  mount.push(sprite(2.6, 1.76, 150, (ctx) => { ctx.translate(-0.02, 0); drawMount(ctx, 0, 1, 'hurt'); })[0]);
  const wing = sprite(1.3, 0.8, 160, (ctx, p, f, d) => { ctx.translate(0, d.h / 2); drawWing(ctx, d.w, d.h); })[0];
  // on-foot frames: idle, idle-breathe, walk A, walk B, attack, hit
  const stand = [[0, 0], [1, 0], [0, 1], [0, -1], [2, 0], [3, 0]].map(([pose, st]) => sprite(0.8, 1.16, 260, (ctx) => { ctx.translate(-0.03, 0); drawRider(ctx, pose, true, st); })[0]);
  return { mobs, dims, rider: rider[0], riderFrames: rider, standFrames: stand, mount, wing };
}
// Authoring box (units) each enemy drawing was designed in.
const AUTHOR = {
  rat: { w: 1.15, h: 0.6 }, 'fat-rat': { w: 1.3, h: 0.68 }, mosquito: { w: 1.1, h: 1.25 }, snake: { w: 1.3, h: 0.85 },
  spider: { w: 1.1, h: 0.8 }, beetle: { w: 1.5, h: 1.65 }, eyeball: { w: 1.0, h: 1.1 }, bug: { w: 1.45, h: 1.22 },
  insectoid: { w: 1.2, h: 1.9 }, slime: { w: 1.3, h: 0.95 }, demon: { w: 0.95, h: 1.45 }, plant: { w: 1.45, h: 1.7 },
  serpents: { w: 1.5, h: 1.8 }, horror: { w: 2.35, h: 1.6 }, 'green-drake': { w: 2.1, h: 1.4 }, 'pink-drake': { w: 1.8, h: 1.35 },
  lizard: { w: 1.6, h: 0.5 }, crab: { w: 1.3, h: 0.9 }, 'fire-drake': { w: 4.9, h: 3.9 },
  santa: { w: 2.6, h: 2.95 }, cat: { w: 3.4, h: 2.3 }, mech: { w: 3.8, h: 3.35 }, drone: { w: 1.1, h: 1.08 },
};
