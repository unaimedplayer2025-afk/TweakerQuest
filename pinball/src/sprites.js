// TweakerQuest original sprite art, painted at load time on canvas (no external images).
// Every sprite faces RIGHT. Units match the game's world units; origin is bottom-centre, y up.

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
    c.ww = w; c.hh = h; // world size, for drawImage
    out.push(c);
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

// ---------- detail helpers: seeded noise for rust, grime and scratches (same look on every frame) ----------
function rng(seed) { let s = (seed * 9301 + 49297) % 233280 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function grime(ctx, cx, cy, rx, ry, n, seed, cols) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r());
    const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
    const sz = 0.004 + r() * r() * 0.03;
    ctx.fillStyle = cols[(r() * cols.length) | 0];
    ell(ctx, x, y, sz * (1 + r()), sz, r() * 3); ctx.fill();
  }
}
function scratches(ctx, cx, cy, rx, ry, n, seed, col = 'rgba(220,225,210,0.35)') {
  const r = rng(seed); ctx.strokeStyle = col; ctx.lineWidth = 0.005;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 0.9;
    const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d, l = 0.02 + r() * 0.06, an = r() * 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); ctx.stroke();
  }
}

// ---------- orb robots: the hero (green) and its purple look-alikes share one detailed body ----------
const ORB_PAL = {
  green: { hi: '#6f9c6c', mid: '#2a4a32', dark: '#08120b', grime: 55, rust: ['rgba(110,70,35,0.4)', 'rgba(20,30,20,0.4)', 'rgba(140,90,45,0.3)'], metal: '#5a4a38', metalD: '#2e2419' },
  purple: { hi: '#c49ae6', mid: '#5c2e86', dark: '#150822', grime: 80, rust: ['rgba(90,40,70,0.5)', 'rgba(40,20,40,0.45)', 'rgba(160,110,60,0.3)'], metal: '#5a4a44', metalD: '#2e2420' },
};
// pose: 0 idle, 1 breathe, 2 attack (near claw thrust forward), 3 hit
// legs: 'seat' (straddling a saddle), 'stand' (stride -1..1), 'hang' (dangling while hovering)
function drawOrbBot(ctx, { pose = 0, legs = 'stand', stride = 0, pal = ORB_PAL.green, seed = 7, R = 0.28, arms = true } = {}) {
  const hit = pose === 3, br = pose === 1 ? 0.01 : 0;
  const cy = (legs === 'seat' ? 0.7 : legs === 'stand' ? 0.6 : 0.74) + br; // short stubby legs on the hero
  const cx = 0.02;
  const O2 = '#0a0807';
  ctx.save();
  if (hit) { ctx.translate(-0.02, 0); ctx.rotate(0.09); }
  // a metal strut: dark outline, body, then a thin highlight so it reads as a rod
  const strut = (pts, w, c, hiA = 0.35) => {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = O2; ctx.lineWidth = w + 0.02; ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke();
    ctx.strokeStyle = `rgba(255,240,210,${hiA})`; ctx.lineWidth = w * 0.28; ctx.stroke();
  };
  const joint = (x, y, r, c) => { ell(ctx, x, y, r, r); ctx.fillStyle = O2; ctx.fill(); ell(ctx, x, y, r * 0.78, r * 0.78); ctx.fillStyle = rad(ctx, x - r * 0.3, y + r * 0.3, r, [[0, '#a89070'], [0.5, c], [1, '#1a120c']]); ctx.fill(); };
  // gripping claw: palm block + three hooked fingers
  const claw = (x, y, ang, open, c) => {
    for (let i = -1; i <= 1; i++) {
      const a = ang + i * open;
      const m1 = [x + Math.cos(a) * 0.045, y + Math.sin(a) * 0.045];
      const tip = [m1[0] + Math.cos(a + i * 0.7 - 0.25) * 0.045, m1[1] + Math.sin(a + i * 0.7 - 0.25) * 0.045];
      strut([[x, y], m1, tip], 0.014, c, 0.25);
    }
    joint(x, y, 0.03, c);
  };
  // bird-like foot: three toes forward, one back
  const foot = (x, y, c) => { for (const [dx, dy] of [[0.07, -0.02], [0.035, -0.025], [0.0, -0.02], [-0.05, -0.015]]) strut([[x, y], [x + dx, y + dy]], 0.012, c, 0.2); joint(x, y, 0.022, c); };
  const leg = (hip, knee, ank, c, w) => { strut([hip, knee], w, c); strut([knee, ank], w * 0.85, c); joint(knee[0], knee[1], w * 0.9, c); foot(ank[0], ank[1], c); };
  // far limbs first
  if (legs === 'stand') {
    const s = stride * 0.07;
    leg([cx - 0.08, cy - R * 0.85], [cx - 0.11 - s, 0.17], [cx - 0.1 - s * 1.3, 0.03], pal.metalD, 0.026);
  } else if (legs === 'hang') {
    const s = stride * 0.03;
    leg([cx - 0.08, cy - R * 0.85], [cx - 0.13, cy - R - 0.12 + s], [cx - 0.1, cy - R - 0.27 + s], pal.metalD, 0.022);
  }
  if (arms) {
  const farArm = hit ? [[cx - R * 0.95, cy - 0.02], [cx - R - 0.1, cy + 0.12], [cx - R - 0.08, cy + 0.26]] : [[cx - R * 0.95, cy - 0.02], [cx - R - 0.08, cy - 0.17], [cx - R - 0.03, cy - 0.33 + br]];
  strut(farArm.slice(0, 2), 0.024, pal.metalD); strut(farArm.slice(1), 0.03, pal.metalD);
  joint(farArm[1][0], farArm[1][1], 0.025, pal.metalD);
  claw(farArm[2][0], farArm[2][1], hit ? 1.6 : -1.5, 0.5, pal.metalD);
  // shoulder socket (far side)
  ell(ctx, cx - R * 0.96, cy - 0.01, 0.045, 0.06); ctx.fillStyle = O2; ctx.fill();
  }
  // ---- the orb ----
  ell(ctx, cx, cy, R, R); ctx.fillStyle = O2; ctx.fill();
  ell(ctx, cx, cy, R - 0.012, R - 0.012);
  ctx.fillStyle = rad(ctx, cx - R * 0.35, cy + R * 0.45, R * 1.45, [[0, pal.hi], [0.38, pal.mid], [0.85, pal.dark], [1, '#000']]); ctx.fill();
  ctx.save(); ell(ctx, cx, cy, R - 0.012, R - 0.012); ctx.clip();
  // rim light from below-right
  ell(ctx, cx + R * 0.55, cy - R * 0.6, R * 0.7, R * 0.45); ctx.fillStyle = 'rgba(255,190,120,0.12)'; ctx.fill();
  // panel seams: equator band, vertical gores and a top hatch
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.009;
  ctx.beginPath(); ctx.ellipse(cx, cy - R * 0.08, R, R * 0.22, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.005; ctx.beginPath(); ctx.ellipse(cx, cy - R * 0.08 + 0.008, R, R * 0.22, 0, Math.PI, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.009;
  for (const gx of [-0.62, -0.18, 0.62]) { ctx.beginPath(); ctx.moveTo(cx + gx * R, cy + R * 0.98); ctx.quadraticCurveTo(cx + gx * R * 1.15, cy, cx + gx * R, cy - R * 0.98); ctx.stroke(); }
  path(ctx, [[cx - R * 0.35, cy + R * 0.95], [cx - R * 0.38, cy + R * 0.62], [cx + R * 0.32, cy + R * 0.62], [cx + R * 0.3, cy + R * 0.95]], false); ctx.stroke();
  // rust, grime, scratches
  grime(ctx, cx, cy, R, R, pal.grime || 80, seed, pal.rust);
  scratches(ctx, cx, cy, R, R, 26, seed + 3);
  // drip stains under the seams
  ctx.fillStyle = 'rgba(70,40,20,0.35)'; for (const sx of [-0.5, 0.15, 0.7]) { ctx.fillRect(cx + sx * R - 0.006, cy - R * 0.08 - 0.12, 0.012, 0.11); }
  ctx.restore();
  // specular highlight
  ell(ctx, cx - R * 0.42, cy + R * 0.5, R * 0.3, R * 0.13, 0.5); ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
  ell(ctx, cx - R * 0.5, cy + R * 0.55, R * 0.12, R * 0.05, 0.5); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
  // nails / bolt spikes with caps
  for (const a of [1.95, 2.35, 2.75, 1.35, 0.95, 3.25, 0.35]) {
    const x0 = cx + Math.cos(a) * R, y0 = cy + Math.sin(a) * R, x1 = cx + Math.cos(a) * (R + 0.055), y1 = cy + Math.sin(a) * (R + 0.055);
    strut([[x0, y0], [x1, y1]], 0.008, '#8a7a60', 0.3);
    ell(ctx, x1, y1, 0.016, 0.01, a + Math.PI / 2); ctx.fillStyle = '#6a5a44'; ctx.fill(); ctx.strokeStyle = O2; ctx.lineWidth = 0.006; ctx.stroke();
  }
  // ---- eye assembly (shifted toward the facing side for a 3/4 view) ----
  const ex = cx + R * 0.3, ey = cy - R * 0.02, ER = R * 0.46;
  ell(ctx, ex, ey, ER * 1.12, ER * 1.08); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill(); // recess shadow
  ell(ctx, ex, ey, ER, ER * 0.97); ctx.fillStyle = rad(ctx, ex - ER * 0.2, ey + ER * 0.3, ER, [[0, '#3a3028'], [1, '#0c0907']]); ctx.fill();
  // grille ring
  ctx.strokeStyle = 'rgba(160,120,80,0.6)'; ctx.lineWidth = 0.005;
  for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; ctx.beginPath(); ctx.moveTo(ex + Math.cos(a) * ER * 0.78, ey + Math.sin(a) * ER * 0.76); ctx.lineTo(ex + Math.cos(a) * ER * 0.92, ey + Math.sin(a) * ER * 0.9); ctx.stroke(); }
  ctx.strokeStyle = '#5a4430'; ctx.lineWidth = 0.008; ctx.beginPath(); ctx.ellipse(ex, ey, ER * 0.95, ER * 0.93, 0, 0, TAU); ctx.stroke();
  glow(ctx, ex, ey, ER * 1.9, '255,40,25', hit ? 0.2 : 0.6);
  const lens = ER * 0.7;
  ell(ctx, ex, ey, lens, lens * 0.98); ctx.fillStyle = hit ? '#4a0a06' : rad(ctx, ex - lens * 0.25, ey + lens * 0.25, lens * 1.1, [[0, '#fff2e8'], [0.12, '#ffb090'], [0.35, '#ff3a20'], [0.8, '#a80804'], [1, '#3a0000']]); ctx.fill();
  if (!hit) {
    ell(ctx, ex - lens * 0.35, ey + lens * 0.4, lens * 0.22, lens * 0.14, -0.4); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,180,0.35)'; ctx.lineWidth = 0.004; ctx.beginPath(); ctx.arc(ex, ey, lens * 0.55, 0, TAU); ctx.stroke();
  }
  // amber side lamps in little housings
  for (const [lx, lr] of [[ex - ER * 1.55, 0.03], [ex + ER * 1.35, 0.022]]) {
    ell(ctx, lx, ey, lr * 1.5, lr * 1.5); ctx.fillStyle = '#100c08'; ctx.fill();
    glow(ctx, lx, ey, lr * 4, '255,170,60', 0.8);
    ell(ctx, lx, ey, lr, lr); ctx.fillStyle = rad(ctx, lx - lr * 0.3, ey + lr * 0.3, lr, [[0, '#fff0c0'], [0.5, '#ffb040'], [1, '#a05010']]); ctx.fill();
  }
  if (arms) {
  // near shoulder socket + arm
  ell(ctx, cx + R * 0.93, cy - 0.03, 0.05, 0.065); ctx.fillStyle = O2; ctx.fill();
  joint(cx + R * 0.95, cy - 0.03, 0.04, pal.metal);
  const nearArm = hit ? [[cx + R * 0.95, cy - 0.03], [cx + R + 0.1, cy + 0.1], [cx + R + 0.11, cy + 0.24]]
    : pose === 2 ? [[cx + R * 0.95, cy - 0.03], [cx + R + 0.06, cy - 0.06], [cx + R + 0.14, cy - 0.06]]
    : [[cx + R * 0.95, cy - 0.03], [cx + R + 0.06, cy - 0.19], [cx + R + 0.03, cy - 0.35 + br]];
  strut(nearArm.slice(0, 2), 0.026, pal.metal);
  strut(nearArm.slice(1), 0.034, pal.metal);
  // forearm piston detail
  const fm = [(nearArm[1][0] + nearArm[2][0]) / 2, (nearArm[1][1] + nearArm[2][1]) / 2];
  ell(ctx, fm[0], fm[1], 0.022, 0.022); ctx.fillStyle = '#7a6a52'; ctx.fill();
  joint(nearArm[1][0], nearArm[1][1], 0.028, pal.metal);
  claw(nearArm[2][0], nearArm[2][1], pose === 2 ? 0 : hit ? 1.6 : -1.5, pose === 2 ? 0.75 : 0.5, pal.metal);
  }
  // near leg
  if (legs === 'stand') {
    const s = stride * 0.07;
    leg([cx + 0.09, cy - R * 0.85], [cx + 0.12 + s, 0.17], [cx + 0.11 + s * 1.3, 0.03], pal.metal, 0.028);
  } else if (legs === 'seat') {
    leg([cx + 0.08, cy - R * 0.85], [cx + 0.17, 0.36], [cx + 0.13, 0.23], pal.metal, 0.028);
  } else if (legs !== 'none') {
    const s = stride * 0.03;
    leg([cx + 0.09, cy - R * 0.85], [cx + 0.14, cy - R - 0.12 - s], [cx + 0.12, cy - R - 0.27 - s], pal.metal, 0.024);
  }
  ctx.restore();
}
function drawRider(ctx, pose = 0, stand = false, stride = 0) {
  drawOrbBot(ctx, { pose, legs: stand ? 'stand' : 'seat', stride, pal: ORB_PAL.green, seed: 11 });
}

// ---------- the mount: "Garf", a chained walrus that drips toxic slime ----------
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
      ctx.strokeStyle = k % 2 ? '#8a8f94' : '#5a5f66'; ctx.lineWidth = 0.018; ctx.stroke();
      if (k % 2) { ctx.strokeStyle = 'rgba(230,240,245,0.55)'; ctx.lineWidth = 0.006; ctx.beginPath(); ctx.ellipse(x1, y1, size * 0.9, size * 0.45, ang, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke(); }
      else if (k % 3 === 0) { ctx.fillStyle = 'rgba(140,80,40,0.5)'; ell(ctx, x1, y1, size * 0.3, size * 0.2); ctx.fill(); }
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
  ctx.beginPath(); ctx.moveTo(0.1, 0.06); ctx.bezierCurveTo(-0.08, 0.16, -0.3, 0.12, -0.38, 0.02); ctx.bezierCurveTo(-0.42, -0.06, -0.36, -0.14, -0.26, -0.12); ctx.bezierCurveTo(-0.12, -0.12, 0.04, -0.08, 0.1, -0.03); ctx.closePath(); fillStroke(ctx, '#17180f');
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.012; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0.05, 0); ctx.lineTo(-0.28, 0.06 - i * 0.07); ctx.stroke(); }
  ctx.restore();
  // far front flipper
  if (!air) {
    const s = -g * 0.12;
    const u = Math.max(0, -g) * 0.05;
    ctx.beginPath(); ctx.moveTo(0.3, 0.5); ctx.bezierCurveTo(0.26 + s, 0.34, 0.24 + s, 0.16, 0.24 + s, 0.07 + u); ctx.bezierCurveTo(0.26 + s, 0.0 + u, 0.5 + s, -0.01 + u, 0.55 + s, 0.04 + u); ctx.bezierCurveTo(0.58 + s, 0.1 + u, 0.5 + s, 0.16, 0.5 + s * 0.6, 0.26); ctx.bezierCurveTo(0.48, 0.38, 0.48, 0.46, 0.47, 0.5); ctx.closePath(); fillStroke(ctx, '#0f100a');
  }
  // body: a plump, rounded blubber blob with a sagging belly (no hard corners)
  ctx.save(); ctx.translate(0, lift); ctx.scale(1, hurt ? 0.94 : 1 + g * 0.02);
  const blob = () => {
    ctx.beginPath(); ctx.moveTo(-0.98, 0.2);
    ctx.bezierCurveTo(-1.02, 0.42, -0.86, 0.66, -0.56, 0.82);   // round rump
    ctx.bezierCurveTo(-0.28, 0.97, 0.12, 1.06, 0.46, 1.07);     // back hump
    ctx.bezierCurveTo(0.8, 1.08, 0.98, 0.86, 0.95, 0.56);       // shoulders into a fat neck roll
    ctx.bezierCurveTo(0.93, 0.26, 0.78, 0.08, 0.52, 0.06);      // chest
    ctx.bezierCurveTo(0.2, 0.0, -0.2, -0.02, -0.5, 0.04);       // belly sags to the ground
    ctx.bezierCurveTo(-0.76, 0.08, -0.92, 0.1, -0.98, 0.2);
    ctx.closePath();
  };
  blob();
  fillStroke(ctx, rad(ctx, -0.05, 0.86, 1.15, [[0, '#5e5a40'], [0.35, '#3a3826'], [0.7, '#1c1c10'], [1, '#14140b']]));
  // soft belly underside: lighter, wet, with a toxic tint
  ctx.save(); blob(); ctx.clip();
  ell(ctx, -0.05, 0.08, 0.92, 0.2); ctx.fillStyle = 'rgba(70,90,40,0.35)'; ctx.fill();
  // volume: a dark core shadow low on the flank and a broad highlight on the hump
  ell(ctx, 0.0, 0.3, 0.8, 0.22); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fill();
  ell(ctx, -0.05, 0.88, 0.6, 0.14); ctx.fillStyle = 'rgba(200,210,160,0.08)'; ctx.fill();
  ctx.restore();
  // blubber folds / wrinkles
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 0.016;
  ctx.save(); blob(); ctx.clip();
  [[-0.6, 0.8, -0.66, 0.14], [-0.3, 0.95, -0.36, 0.04], [0.02, 1.02, -0.02, 0.0], [0.34, 1.05, 0.3, 0.03], [0.66, 1.02, 0.68, 0.08]].forEach(([x0, y0, x1, y1]) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 - 0.14, (y0 + y1) / 2, x1, y1); ctx.stroke(); });
  ctx.restore();
  ctx.strokeStyle = 'rgba(120,130,90,0.25)'; ctx.lineWidth = 0.01;
  for (let i = 0; i < 18; i++) { const x = -0.8 + (i * 0.37) % 1.5, y = 0.3 + ((i * 0.23) % 0.6); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.05, y + 0.012); ctx.stroke(); }
  shine(ctx, -0.15, 0.9, 0.42, 0.05, 0.1, 0.04);
  // toxic rim light along the belly
  ctx.save(); blob(); ctx.clip();
  ell(ctx, -0.1, 0.06, 0.95, 0.14); ctx.fillStyle = 'rgba(93,255,58,0.22)'; ctx.fill(); ctx.restore();
  // a combat knife tucked under the body chains, handle up, blade down along the flank
  ctx.save(); ctx.translate(-0.22, 0.6); ctx.rotate(-0.42);
  path(ctx, [[-0.035, 0.0], [0.035, 0.0], [0.03, -0.3], [0.0, -0.4], [-0.03, -0.3]]); fillStroke(ctx, lin(ctx, -0.03, 0, 0.03, -0.3, [[0, '#f0f4f8'], [0.5, '#9aa2ac'], [1, '#4a5058']]), LW * 0.6);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.008; ctx.beginPath(); ctx.moveTo(-0.012, -0.02); ctx.lineTo(-0.008, -0.32); ctx.stroke();
  ctx.strokeStyle = 'rgba(30,34,40,0.6)'; ctx.lineWidth = 0.006; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(0.03, -0.03 - i * 0.04); ctx.lineTo(0.015, -0.05 - i * 0.04); ctx.stroke(); } // serrated spine
  path(ctx, [[-0.075, 0.0], [0.075, 0.0], [0.07, 0.03], [-0.07, 0.03]]); fillStroke(ctx, '#3a3e44', LW * 0.5); // guard
  path(ctx, [[-0.03, 0.03], [0.03, 0.03], [0.032, 0.2], [-0.032, 0.2]]); fillStroke(ctx, lin(ctx, -0.03, 0.2, 0.03, 0.03, [[0, '#6a4424'], [1, '#2e1c0e']]), LW * 0.5);
  ctx.strokeStyle = '#1a1008'; ctx.lineWidth = 0.008; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-0.03, 0.05 + i * 0.03); ctx.lineTo(0.03, 0.065 + i * 0.03); ctx.stroke(); } // grip wrap
  ell(ctx, 0, 0.215, 0.04, 0.025); fillStroke(ctx, '#8a9098', LW * 0.5); // pommel
  ctx.restore();
  // chains wrapped around the body
  chainLinks(ctx, [[-0.4, 0.82], [-0.3, 0.4, -0.1, 0.07]], 0.045);
  chainLinks(ctx, [[0.55, 1.03], [0.3, 0.62, 0.0, 0.58], [-0.45, 0.52, -0.9, 0.3]], 0.045);
  chainLinks(ctx, [[0.42, 1.04], [0.36, 0.6, 0.5, 0.12]], 0.045);
  chainLinks(ctx, [[0.62, 1.0], [0.72, 0.5, 0.62, 0.14]], 0.045);
  chainLinks(ctx, [[-0.7, 0.55], [-0.5, 0.3, -0.62, 0.1]], 0.04);
  // padlock hanging where the chains cross
  ctx.save(); ctx.translate(0.42, 0.45 + g * 0.01); ctx.rotate(0.15 + g * 0.08);
  ctx.strokeStyle = '#0a0a0c'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.arc(0, 0.02, 0.04, Math.PI, 0); ctx.stroke(); ctx.strokeStyle = '#8a8f94'; ctx.lineWidth = 0.014; ctx.stroke();
  path(ctx, [[-0.06, 0.02], [0.06, 0.02], [0.06, -0.08], [-0.06, -0.08]]); fillStroke(ctx, lin(ctx, -0.06, 0, 0.06, -0.08, [[0, '#8a7040'], [0.5, '#5a4420'], [1, '#2a1e0c']]), LW * 0.6);
  ell(ctx, 0, -0.03, 0.012, 0.016); ctx.fillStyle = '#0a0806'; ctx.fill(); ctx.fillRect(-0.004, -0.06, 0.008, 0.03);
  ctx.restore();
  // wet sheen streaks from the rain
  ctx.save(); blob(); ctx.clip();
  ctx.strokeStyle = 'rgba(200,230,200,0.22)'; ctx.lineWidth = 0.014; ctx.lineCap = 'round';
  [[-0.7, 0.62, -0.45, 0.82], [-0.35, 0.86, -0.05, 0.95], [0.05, 0.93, 0.3, 1.0], [-0.85, 0.36, -0.75, 0.5]].forEach(([a, b, c, d]) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo((a + c) / 2, (b + d) / 2 + 0.04, c, d); ctx.stroke(); });
  ctx.lineCap = 'butt'; ctx.restore();
  // saddle strapped on the back
  ctx.beginPath(); ctx.moveTo(-0.04, 1.0); ctx.bezierCurveTo(-0.02, 1.13, 0.12, 1.1, 0.17, 1.08); ctx.bezierCurveTo(0.24, 1.1, 0.36, 1.14, 0.38, 1.03); ctx.bezierCurveTo(0.36, 0.96, 0.02, 0.94, -0.04, 1.0); ctx.closePath();
  fillStroke(ctx, lin(ctx, 0, 1.12, 0, 0.95, [[0, '#5a4632'], [1, '#22180f']]));
  ctx.strokeStyle = 'rgba(255,230,190,0.18)'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(0.02, 1.07); ctx.quadraticCurveTo(0.12, 1.1, 0.16, 1.07); ctx.stroke();
  rivets(ctx, [[0.03, 1.0], [0.32, 1.01]], 0.02, '#9aa0a8');
  // slime oozing from under the chains
  drip(ctx, -0.25, 0.14, 0.06 + (f % 2) * 0.03); drip(ctx, 0.18, 0.13, 0.08 + ((f + 1) % 2) * 0.03, 0.018);
  // head
  ctx.save(); ctx.translate(hurt ? -0.04 : 0, (air ? 0.04 : g * 0.015)); if (hurt) ctx.rotate(0.12);
  ctx.translate(0.75 - 0.06, 0.5); ctx.scale(1.15, 1.15); ctx.translate(-0.75, -0.5);
  ell(ctx, 0.76, 0.9, 0.34, 0.31); fillStroke(ctx, hide(0.7, 1.12, 0.8, 0.6));
  // battle helmet: a dented iron dome with a riveted brim and a stubby spike (the chains wrap over it)
  ctx.save(); ctx.translate(0.75, 1.08); ctx.rotate(-0.12);
  ctx.beginPath(); ctx.moveTo(-0.32, 0.0); ctx.bezierCurveTo(-0.32, 0.22, -0.16, 0.32, 0.0, 0.32); ctx.bezierCurveTo(0.18, 0.32, 0.32, 0.2, 0.31, 0.0); ctx.closePath();
  fillStroke(ctx, rad(ctx, -0.08, 0.2, 0.42, [[0, '#b8bec6'], [0.35, '#6e747c'], [0.8, '#2e3238'], [1, '#16181c']]));
  // dents and scratches
  ctx.save(); ctx.clip();
  ell(ctx, 0.12, 0.17, 0.05, 0.035, 0.4); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
  ell(ctx, -0.14, 0.1, 0.04, 0.03); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill();
  ctx.strokeStyle = 'rgba(230,235,240,0.35)'; ctx.lineWidth = 0.006; for (const [a, b, c, d] of [[-0.2, 0.2, -0.1, 0.24], [0.05, 0.08, 0.16, 0.12], [-0.05, 0.27, 0.04, 0.25]]) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
  ell(ctx, 0.0, 0.05, 0.3, 0.06); ctx.fillStyle = 'rgba(120,60,20,0.3)'; ctx.fill(); // rust along the rim
  ctx.restore();
  shine(ctx, -0.12, 0.22, 0.09, 0.035, 0.45, 0.5);
  // ridge down the middle + spike
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.014; ctx.beginPath(); ctx.moveTo(0.0, 0.32); ctx.quadraticCurveTo(0.04, 0.16, 0.06, 0.0); ctx.stroke();
  path(ctx, [[-0.04, 0.31], [0.0, 0.45], [0.04, 0.31]]); fillStroke(ctx, lin(ctx, -0.04, 0.4, 0.04, 0.3, [[0, '#d0d6dc'], [1, '#4a4e56']]), LW * 0.6);
  // brim band with rivets
  ctx.beginPath(); ctx.moveTo(-0.35, 0.03); ctx.quadraticCurveTo(0.0, -0.03, 0.35, 0.03); ctx.lineTo(0.34, -0.04); ctx.quadraticCurveTo(0.0, -0.1, -0.34, -0.04); ctx.closePath();
  fillStroke(ctx, lin(ctx, 0, 0.03, 0, -0.08, [[0, '#8a9098'], [1, '#2a2e34']]), LW * 0.7);
  rivets(ctx, [[-0.26, -0.01], [-0.1, -0.035], [0.08, -0.035], [0.24, -0.01]], 0.014, '#d0d6dc');
  ctx.restore();
  // chains wrapped over the head: one over the crown, one around the muzzle, joined at an iron ring
  chainLinks(ctx, [[0.52, 1.0], [0.7, 1.26, 0.92, 1.12]], 0.038);
  chainLinks(ctx, [[0.58, 1.04], [0.72, 0.9, 0.7, 0.62]], 0.038);
  chainLinks(ctx, [[0.7, 0.82], [0.88, 0.96, 1.06, 0.88]], 0.034);
  ell(ctx, 0.69, 0.8, 0.05, 0.05); ctx.strokeStyle = '#0a0a0c'; ctx.lineWidth = 0.032; ctx.stroke(); ctx.strokeStyle = '#8a8f94'; ctx.lineWidth = 0.015; ctx.stroke();
  // eye: glowing purple
  if (!hurt) glow(ctx, 0.84, 1.02, 0.18, '190,80,255', 0.95);
  ell(ctx, 0.84, 1.02, 0.042, hurt ? 0.008 : 0.032); fillStroke(ctx, rad(ctx, 0.83, 1.03, 0.045, [[0, '#f4d8ff'], [0.4, '#b44cff'], [1, '#5a10a0']]), LW * 0.5);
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
  { const r = rng(5); for (let i = 0; i < 34; i++) { const a = -1.5 + r() * 2.1, x0 = 1.02 + Math.cos(a) * 0.15, y0 = 0.72 + Math.sin(a) * 0.12, l = 0.05 + r() * 0.07;
    ctx.strokeStyle = r() < 0.3 ? '#9a9488' : '#e4dfd0'; ctx.lineWidth = 0.004 + r() * 0.004;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a) * l, y0 + Math.sin(a) * l - 0.01); ctx.stroke(); } }
  shine(ctx, 0.95, 0.83, 0.08, 0.03, 0.18, -0.3); shine(ctx, 0.68, 1.1, 0.1, 0.03, 0.2, -0.4);
  // mouth gash with slime pouring out
  ctx.strokeStyle = O; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(0.9, 0.62); ctx.quadraticCurveTo(1.0, 0.6, 1.1, 0.63); ctx.stroke();
  glow(ctx, 0.98, 0.58, 0.22, '93,255,58', 0.55);
  // near tusk
  tusk(1.0, 0.62, 1.06, -0.0, 0.05, '#d6ceb2', '#fff8e4');
  drip(ctx, 0.99, 0.6, 0.22 + (f % 4) * 0.05, 0.02);
  { const L = 0.38 + (f % 3) * 0.04; ctx.fillStyle = 'rgba(93,255,58,0.75)'; ctx.beginPath(); ctx.moveTo(0.93, 0.6); ctx.quadraticCurveTo(0.95, 0.6 - L * 0.5, 0.94 + Math.sin(f) * 0.01, 0.6 - L); ctx.lineTo(0.955 + Math.sin(f) * 0.01, 0.6 - L); ctx.quadraticCurveTo(0.965, 0.6 - L * 0.5, 0.97, 0.6); ctx.fill();
    ell(ctx, 0.95, 0.6 - L - 0.01, 0.015, 0.02); ctx.fill(); }
  drip(ctx, 1.06, 0.62, 0.1 + ((f + 2) % 4) * 0.04, 0.016);
  ctx.restore();
  ctx.restore(); // body
  // near front flipper
  if (!air) {
    const s = g * 0.14, up = Math.max(0, g) * 0.06;
    // fat, tapered flipper: wide at the shoulder, rounding into a broad paddle that splays forward
    ctx.beginPath(); ctx.moveTo(0.3, 0.6); ctx.bezierCurveTo(0.26 + s * 0.5, 0.4, 0.3 + s, 0.2, 0.32 + s, 0.09 + up); ctx.bezierCurveTo(0.3 + s, 0.0 + up, 0.62 + s, -0.03 + up, 0.76 + s, 0.03 + up); ctx.bezierCurveTo(0.84 + s, 0.08 + up, 0.72 + s, 0.16 + up, 0.62 + s, 0.2 + up * 0.5); ctx.bezierCurveTo(0.6 + s * 0.5, 0.32, 0.72, 0.48, 0.66, 0.62); ctx.bezierCurveTo(0.56, 0.7, 0.36, 0.68, 0.3, 0.6); ctx.closePath(); fillStroke(ctx, rad(ctx, 0.42, 0.5, 0.6, [[0, '#4a4632'], [0.6, '#24231a'], [1, '#14140b']]));
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.012; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0.46 + s, 0.22); ctx.quadraticCurveTo(0.48 + s + i * 0.08, 0.1 + up, 0.5 + s + i * 0.1, 0.03 + up); ctx.stroke(); }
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
// Peeper Orb: a hovering sphere bot with one big red eye (no arms: it fights with an eye laser)
E.eyeball = (ctx, p) => {
  // a purple cousin of the hero, hovering on two thruster jets with its legs dangling
  const bob = sw(p, 0.03);
  ctx.translate(0, 0.05 + bob);
  for (const jx of [-0.12, 0.14]) {
    const fl = 0.08 + Math.abs(sw(p * 3 + jx, 0.05));
    path(ctx, [[jx - 0.035, 0.42], [jx, 0.42 - fl - 0.06], [jx + 0.035, 0.42]]); ctx.fillStyle = 'rgba(190,120,255,0.75)'; ctx.fill();
    glow(ctx, jx, 0.38, 0.12, '190,110,255', 0.7);
  }
  ctx.scale(1.25, 1.25); ctx.translate(0, -0.08);
  drawOrbBot(ctx, { pose: 0, legs: 'hang', stride: sw(p, 1), pal: ORB_PAL.purple, seed: 29, arms: false });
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
  ctx.translate(-0.25, 0);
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
  // bayonet: a curved steel blade bolted under the muzzle, serrated spine, gleaming edge
  path(ctx, [[0.58, -0.07], [0.74, -0.13], [0.95, -0.12, 1.1, 0.0], [0.94, -0.05, 0.74, -0.03], [0.62, -0.01]]);
  fillStroke(ctx, lin(ctx, 0.6, -0.02, 1.0, -0.12, [[0, '#9aa2aa'], [0.5, '#eef2f6'], [1, '#7a828a']]), LW * 0.6);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(0.74, -0.115); ctx.quadraticCurveTo(0.95, -0.105, 1.08, -0.005); ctx.stroke();
  ctx.fillStyle = '#5a6068'; for (let i = 0; i < 4; i++) { path(ctx, [[0.72 + i * 0.07, -0.035], [0.755 + i * 0.07, -0.005], [0.79 + i * 0.07, -0.035]]); ctx.fill(); }
  rivets(ctx, [[0.64, -0.06], [0.7, -0.08]], 0.014, '#c8cdd2');
  glow(ctx, 1.06, -0.02, 0.1, '255,255,255', 0.5 + sw(p * 2, 0.3));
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
  leg(-0.55, step, '#4a3220', false); leg(0.55, -step, '#4a3220', true);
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
  // three legs: the near hind leg is gone, leaving a capped steel stump with a dangling bolt
  leg(0.68, step, fur(0, 0.8, 0, 0.1), true);
  ctx.save(); ctx.translate(-0.5, 0.6); ctx.rotate(0.15 + step * 0.6);
  path(ctx, [[-0.13, 0.06], [-0.1, -0.16], [0.1, -0.16], [0.13, 0.06]]); fillStroke(ctx, fur(0, 0.06, 0, -0.16), LW * 0.7);
  ell(ctx, 0, -0.17, 0.12, 0.05); fillStroke(ctx, steel(-0.1, -0.12, 0.1, -0.22), LW * 0.6);
  rivets(ctx, [[-0.06, -0.17], [0.06, -0.17]], 0.015, '#3a3e44');
  ctx.strokeStyle = '#2a2e34'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(0.02, -0.2); ctx.quadraticCurveTo(0.05, -0.28, 0.02, -0.33); ctx.stroke();
  ell(ctx, 0.02, -0.34, 0.02, 0.02); ctx.fillStyle = '#80868e'; ctx.fill();
  ctx.restore();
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
// MAJOR GLARE (stage 4 boss): a hulking gunmetal war-mech built around a domed orb like the hero's own,
// one huge red eye flanked by amber lamps, spider-claw arms on its back, a coil cannon glowing blue and a swirling purple energy shield.
E.mech = (ctx, p, f) => {
  ctx.translate(-0.1, 0);
  const b = sw(p, 0.025), step = sw(p, 0.05);
  const gun = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, [[0, '#8a909a'], [0.35, '#4a4e56'], [0.75, '#22252a'], [1, '#0c0d10']]);
  const gunD = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, [[0, '#5a5e66'], [0.5, '#2a2d32'], [1, '#0a0b0d']]);
  const soot = ['rgba(20,18,16,0.5)', 'rgba(60,40,28,0.35)', 'rgba(120,70,40,0.25)', 'rgba(0,0,0,0.4)'];
  const embers = (n, seed, x0, y0, w, h) => { const r = rng(seed); for (let i = 0; i < n; i++) { const x = x0 + r() * w, y = y0 + r() * h, s = 0.008 + r() * 0.016; glow(ctx, x, y, s * 4, '255,140,40', 0.5); ell(ctx, x, y, s, s); ctx.fillStyle = r() < 0.5 ? '#ffb050' : '#ff7020'; ctx.fill(); } };
  // armour plate with bevel highlight
  const plate = (pts, fill, hi = 0.25) => { path(ctx, pts); fillStroke(ctx, fill); ctx.strokeStyle = `rgba(200,215,235,${hi})`; ctx.lineWidth = 0.014; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.stroke(); };
  // ---- the swirling energy shield on the far arm, behind the body ----
  ctx.save(); ctx.translate(-0.95, 1.55);
  glow(ctx, 0, 0, 1.05, '170,60,255', 0.9);
  ell(ctx, 0, 0, 0.74, 0.74); fillStroke(ctx, rad(ctx, 0, 0, 0.74, [[0, '#2a1840'], [0.55, '#1c1030'], [1, '#0a0614']]));
  ctx.rotate(p * TAU);
  for (let r = 0.16; r < 0.72; r += 0.1) { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.018; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }
  // spiral energy arms
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) { const t = i / 40, a = k * TAU / 3 + t * 4.2, r = 0.08 + t * 0.66; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.strokeStyle = 'rgba(190,90,255,0.55)'; ctx.lineWidth = 0.09; ctx.stroke();
    ctx.strokeStyle = 'rgba(240,200,255,0.95)'; ctx.lineWidth = 0.03; ctx.stroke();
  }
  ell(ctx, 0, 0, 0.12, 0.12); fillStroke(ctx, gun(-0.1, 0.1, 0.1, -0.1), LW * 0.6);
  { const r = rng(61 + f); ctx.strokeStyle = 'rgba(235,190,255,0.9)'; ctx.lineWidth = 0.012;
    for (let k = 0; k < 5; k++) { let a = r() * TAU, rr = 0.6 + r() * 0.15; ctx.beginPath(); ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      for (let j = 0; j < 6; j++) { a += 0.1 + r() * 0.1; rr = Math.min(1.0, rr + (r() - 0.35) * 0.12); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke(); } }
  ctx.restore();
  // far arm holding the shield
  limb(ctx, [[-0.55, 2.0], [-0.85, 1.75], [-0.95, 1.55]], 0.26, '#1e2024');
  // ---- far leg: thick, armoured, digitigrade ----
  const leg = (x, st, dark) => {
    const c = dark ? '#1a1c20' : '#2e3238';
    limb(ctx, [[x, 1.25], [x + 0.08 + st, 0.7], [x - 0.02 + st * 1.4, 0.2]], dark ? 0.36 : 0.42, c);
    // thigh plate + knee cap
    plate([[x - 0.24, 1.3], [x + 0.26, 1.28], [x + 0.22 + st * 0.6, 0.86], [x - 0.12 + st * 0.6, 0.82]], dark ? gunD(x, 1.3, x, 0.8) : gun(x - 0.2, 1.3, x + 0.2, 0.8), dark ? 0.1 : 0.3);
    ell(ctx, x + 0.08 + st, 0.7, 0.2, 0.18); fillStroke(ctx, dark ? gunD(x, 0.88, x + 0.2, 0.5) : gun(x - 0.05 + st, 0.88, x + 0.25 + st, 0.52));
    ell(ctx, x + 0.08 + st, 0.7, 0.06, 0.06); ctx.fillStyle = dark ? '#0a0b0d' : '#16181c'; ctx.fill();
    // shin guard
    plate([[x - 0.12 + st * 1.1, 0.62], [x + 0.2 + st * 1.1, 0.6], [x + 0.18 + st * 1.4, 0.22], [x - 0.14 + st * 1.4, 0.22]], dark ? gunD(x, 0.6, x, 0.2) : gun(x, 0.62, x + 0.2, 0.2), dark ? 0.1 : 0.25);
    // big three-toed foot
    const fx = x + st * 1.4;
    path(ctx, [[fx - 0.38, 0], [fx + 0.42, 0], [fx + 0.36, 0.14], [fx + 0.12, 0.26], [fx - 0.26, 0.26], [fx - 0.38, 0.14]]); fillStroke(ctx, dark ? gunD(fx, 0.26, fx, 0) : gun(fx, 0.26, fx, 0));
    if (!dark) { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.018; ctx.beginPath(); ctx.moveTo(fx + 0.05, 0.0); ctx.lineTo(fx + 0.07, 0.2); ctx.moveTo(fx + 0.22, 0.0); ctx.lineTo(fx + 0.2, 0.17); ctx.stroke(); rivets(ctx, [[fx - 0.2, 0.15], [fx + 0.3, 0.1]], 0.022, '#9aa2ac'); }
  };
  leg(-0.38, -step, true);
  // ---- spider-claw arms rising from the back (three segments, hooked tips) ----
  const claw = (pts) => {
    limb(ctx, pts, 0.075, '#2a2d32');
    for (const [x, y] of pts.slice(1, -1)) { ell(ctx, x, y, 0.05, 0.05); fillStroke(ctx, '#3a3e46', LW * 0.6); }
    const [x2, y2] = pts[pts.length - 1];
    ctx.strokeStyle = O; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(x2, y2); ctx.quadraticCurveTo(x2 + 0.12, y2 - 0.02, x2 + 0.1, y2 - 0.18); ctx.moveTo(x2, y2); ctx.quadraticCurveTo(x2 - 0.1, y2 - 0.04, x2 - 0.08, y2 - 0.18); ctx.stroke();
    ctx.strokeStyle = '#7a808a'; ctx.lineWidth = 0.022; ctx.stroke();
  };
  claw([[-0.5, 2.55], [-0.82, 3.0 + b], [-1.2, 3.1 + b], [-1.32, 2.82 + b]]);
  claw([[0.35, 2.75], [0.55, 3.18 + b], [0.95, 3.15 + b], [1.1, 2.88 + b]]);
  ctx.translate(0, b);
  // hips: armoured skirt
  plate([[-0.62, 1.42], [0.66, 1.42], [0.58, 1.12], [-0.54, 1.12]], gun(0, 1.42, 0.1, 1.1));
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.02; for (const x of [-0.2, 0.2]) { ctx.beginPath(); ctx.moveTo(x, 1.42); ctx.lineTo(x - 0.02, 1.12); ctx.stroke(); }
  leg(0.32, step, false);
  // ---- the domed orb body: segmented gunmetal plates ----
  const cy = 2.05, R = 0.9;
  glow(ctx, 0, cy - 0.6, 1.0, '255,110,30', 0.18); // furnace heat from underneath
  ell(ctx, 0, cy, R, R); fillStroke(ctx, rad(ctx, -0.32, cy + 0.42, R * 1.35, [[0, '#9aa0aa'], [0.3, '#5a5f68'], [0.7, '#262a30'], [1, '#0a0b0e']]));
  ctx.save(); ell(ctx, 0, cy, R - 0.015, R - 0.015); ctx.clip();
  // plate seams: latitude bands and longitude gores
  ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 0.028;
  for (const ry of [0.55, 0.18, -0.3]) { ctx.beginPath(); ctx.ellipse(0, cy + ry * R * 0.2, R, R * 0.28, 0, Math.PI * 1.0, TAU); ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(0, cy + R * 0.48, R * 0.86, R * 0.2, 0, Math.PI, TAU); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, cy - R * 0.45, R * 0.9, R * 0.22, 0, 0, Math.PI); ctx.stroke();
  for (const gx of [-0.7, -0.35, 0.0, 0.62]) { ctx.beginPath(); ctx.moveTo(gx * R, cy + R); ctx.quadraticCurveTo(gx * R * 1.18, cy, gx * R, cy - R); ctx.stroke(); }
  // plate edge highlights
  ctx.strokeStyle = 'rgba(190,205,225,0.22)'; ctx.lineWidth = 0.01;
  for (const gx of [-0.7, -0.35, 0.0]) { ctx.beginPath(); ctx.moveTo(gx * R + 0.02, cy + R); ctx.quadraticCurveTo(gx * R * 1.18 + 0.02, cy, gx * R + 0.02, cy - R); ctx.stroke(); }
  grime(ctx, 0, cy, R, R, 140, 41, soot);
  scratches(ctx, 0, cy, R, R, 46, 43, 'rgba(210,220,235,0.28)');
  // heat-glow low on the hull
  ell(ctx, 0.1, cy - R * 0.95, R * 0.9, R * 0.35); ctx.fillStyle = 'rgba(255,110,30,0.14)'; ctx.fill();
  ctx.restore();
  rivets(ctx, [[-0.78, cy + 0.08], [-0.5, cy + 0.28], [-0.6, cy - 0.3], [-0.28, cy + 0.62], [0.2, cy + 0.72], [-0.32, cy - 0.58], [0.25, cy - 0.66], [0.72, cy + 0.36], [0.7, cy - 0.42]], 0.026, '#a8b0ba');
  shine(ctx, -0.38, cy + 0.52, 0.26, 0.1, 0.2, 0.5); shine(ctx, -0.5, cy + 0.6, 0.08, 0.03, 0.45, 0.5);
  // top hatch dome + antennae
  ell(ctx, -0.05, cy + R - 0.04, 0.3, 0.1); fillStroke(ctx, gun(-0.2, cy + R + 0.06, 0.1, cy + R - 0.1));
  limb(ctx, [[-0.25, cy + R - 0.02], [-0.3, cy + R + 0.24]], 0.028, '#2a2d32'); limb(ctx, [[0.18, cy + R - 0.02], [0.22, cy + R + 0.26]], 0.028, '#2a2d32');
  glow(ctx, 0.22, cy + R + 0.27, 0.07, '255,60,40', 0.6 + sw(p * 4, 0.3));
  // ---- the eye: thick ringed housing, huge red lens, amber side lamps ----
  const ex = 0.26, ey = cy + 0.14;
  ell(ctx, ex, ey, 0.4, 0.38); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
  ell(ctx, ex, ey, 0.36, 0.35); fillStroke(ctx, gun(ex - 0.3, ey + 0.3, ex + 0.3, ey - 0.3));
  ell(ctx, ex, ey, 0.29, 0.28); ctx.fillStyle = '#0c0d10'; ctx.fill();
  ctx.strokeStyle = 'rgba(150,160,175,0.5)'; ctx.lineWidth = 0.006;
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; ctx.beginPath(); ctx.moveTo(ex + Math.cos(a) * 0.24, ey + Math.sin(a) * 0.235); ctx.lineTo(ex + Math.cos(a) * 0.285, ey + Math.sin(a) * 0.275); ctx.stroke(); }
  glow(ctx, ex, ey, 1.0, '255,30,20', 0.75 + sw(p * 2, 0.15));
  ell(ctx, ex, ey, 0.21, 0.205); ctx.fillStyle = rad(ctx, ex - 0.04, ey + 0.04, 0.22, [[0, '#fff0e4'], [0.18, '#ff8060'], [0.4, '#ff2a18'], [0.8, '#b00804'], [1, '#3a0000']]); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,170,0.35)'; ctx.lineWidth = 0.008; ctx.beginPath(); ctx.arc(ex, ey, 0.13, 0, TAU); ctx.stroke();
  ell(ctx, ex - 0.07, ey + 0.08, 0.05, 0.032, -0.4); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  for (const [lx, lr] of [[ex - 0.5, 0.07], [ex + 0.48, 0.06]]) {
    ell(ctx, lx, ey, lr * 1.5, lr * 1.5); fillStroke(ctx, '#121418', LW * 0.6);
    glow(ctx, lx, ey, lr * 3.5, '255,170,60', 0.85);
    ell(ctx, lx, ey, lr, lr); ctx.fillStyle = rad(ctx, lx - lr * 0.3, ey + lr * 0.3, lr, [[0, '#fff2c8'], [0.5, '#ffb040'], [1, '#a05010']]); ctx.fill();
  }
  // ---- near shoulder: massive layered pauldron ----
  ell(ctx, 0.8, cy - 0.36, 0.32, 0.3); fillStroke(ctx, gun(0.58, cy - 0.06, 1.0, cy - 0.66));
  ctx.save(); ell(ctx, 0.8, cy - 0.36, 0.3, 0.28); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.022; for (const r of [0.24, 0.13]) { ctx.beginPath(); ctx.arc(0.8, cy - 0.36, r, 0, TAU); ctx.stroke(); }
  grime(ctx, 0.8, cy - 0.36, 0.3, 0.28, 40, 47, soot); ctx.restore();
  rivets(ctx, [[0.6, cy - 0.24], [1.0, cy - 0.3], [0.8, cy - 0.1]], 0.022, '#a8b0ba');
  shine(ctx, 0.7, cy - 0.16, 0.12, 0.05, 0.25, 0.4);
  // ---- the coil cannon on the near arm, pointing forward-down ----
  ctx.save(); ctx.translate(0.55, 1.42); ctx.rotate(-0.3);
  glow(ctx, 0.4, 0, 0.75, '80,140,255', 0.35);
  path(ctx, [[-0.32, -0.23], [1.08, -0.2], [1.08, 0.2], [-0.32, 0.23]]); fillStroke(ctx, gun(0, 0.23, 0, -0.23));
  // glowing coils between armour rings
  for (let i = 0; i < 5; i++) {
    const x = -0.18 + i * 0.24;
    ctx.fillStyle = 'rgba(70,150,255,0.95)'; ctx.fillRect(x, -0.18, 0.13, 0.36);
    ctx.fillStyle = 'rgba(200,235,255,0.9)'; ctx.fillRect(x + 0.04, -0.18, 0.04, 0.36);
    glow(ctx, x + 0.065, 0, 0.24, '90,160,255', 0.55);
    path(ctx, [[x - 0.06, -0.24], [x + 0.0, -0.24], [x + 0.0, 0.24], [x - 0.06, 0.24]]); fillStroke(ctx, gun(x, 0.24, x, -0.24), LW * 0.5);
  }
  // crackling purple arc along the barrel
  ctx.strokeStyle = 'rgba(210,140,255,0.95)'; ctx.lineWidth = 0.02;
  ctx.beginPath(); for (let i = 0; i <= 10; i++) { const x = -0.25 + i * 0.13, y = ((i * 37 + f * 13) % 7 - 3) * 0.035; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
  // muzzle
  path(ctx, [[1.06, -0.27], [1.28, -0.27], [1.28, 0.27], [1.06, 0.27]]); fillStroke(ctx, gun(1.1, 0.27, 1.25, -0.27), LW * 0.6);
  glow(ctx, 1.34, 0, 0.45, '190,80,255', 0.85 + sw(p * 2, 0.15));
  ell(ctx, 1.3, 0, 0.06, 0.15); ctx.fillStyle = '#f0d0ff'; ctx.fill();
  ctx.restore();
  // near arm: armoured upper arm and a fist gripping the cannon
  limb(ctx, [[0.8, cy - 0.45], [0.98, 1.5], [0.78, 1.38]], 0.24, '#2e3238');
  ell(ctx, 0.95, 1.52, 0.15, 0.14); fillStroke(ctx, gun(0.85, 1.65, 1.05, 1.4));
  ell(ctx, 0.78, 1.36, 0.16, 0.15); fillStroke(ctx, gun(0.68, 1.5, 0.9, 1.24));
  // drifting embers and sparks around him
  embers(18, 77 + f, -1.6, 0.1, 3.3, 3.0);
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

// ---------- DOC RODSWELL: wild-haired lab scientist in a yellow hazmat suit, blackout goggles, chest gadget and a steel hook ----------
E.prof = (ctx, p, f) => {
  const b = sw(p, 0.02), step = sw(p, 0.07);
  const suit = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, [[0, '#ffe45a'], [0.45, '#e8c020'], [1, '#9a7408']]);
  const rub = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, [[0, '#9aa0a6'], [0.5, '#5a6066'], [1, '#26292c']]);
  const steel = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, [[0, '#e8ecf0'], [0.45, '#8a9098'], [1, '#33373c']]);
  const fold = (pts, a = 0.35) => { ctx.strokeStyle = `rgba(110,80,0,${a})`; ctx.lineWidth = 0.022; path(ctx, pts, false); ctx.stroke(); };
  // boots: grey rubber with yellow toe caps
  const boot = (x, lift) => {
    path(ctx, [[x - 0.17, 0.0 + lift], [x + 0.2, 0.0 + lift], [x + 0.21, 0.1 + lift], [x + 0.12, 0.14 + lift], [x + 0.12, 0.38 + lift], [x - 0.15, 0.38 + lift]]); fillStroke(ctx, rub(x - 0.15, 0.38, x + 0.1, 0));
    path(ctx, [[x + 0.02, 0.0 + lift], [x + 0.2, 0.0 + lift], [x + 0.21, 0.1 + lift], [x + 0.08, 0.15 + lift], [x + 0.0, 0.08 + lift]]); fillStroke(ctx, suit(x, 0.15, x + 0.2, 0), LW * 0.6);
    ctx.fillStyle = '#1c1e20'; ctx.fillRect(x - 0.17, 0.0 + lift, 0.38, 0.03);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x - 0.11, 0.2 + lift, 0.03, 0.15);
  };
  // legs: baggy hazmat trousers
  const leg = (x, s, far) => {
    const lift = Math.max(0, s) * 0.5;
    path(ctx, [[x - 0.17, 1.25], [x + 0.17, 1.25], [x + 0.14 + s, 0.34 + lift], [x - 0.13 + s, 0.34 + lift]]);
    fillStroke(ctx, far ? lin(ctx, 0, 1.2, 0, 0.3, [[0, '#c8a010'], [1, '#7a5a04']]) : suit(x - 0.2, 1.2, x + 0.2, 0.3));
    fold([[x - 0.1 + s * 0.5, 0.9], [x + 0.02 + s * 0.6, 0.78], [x + 0.12 + s * 0.6, 0.86]]);
    fold([[x - 0.12 + s * 0.8, 0.55], [x + 0.06 + s * 0.8, 0.46]]);
    path(ctx, [[x - 0.15 + s, 0.42 + lift], [x + 0.16 + s, 0.42 + lift], [x + 0.15 + s, 0.34 + lift], [x - 0.14 + s, 0.34 + lift]]); fillStroke(ctx, '#3a3e42', LW * 0.5);
    boot(x + s, lift);
  };
  leg(-0.16, -step, true);
  ctx.save(); ctx.translate(0, b);
  // far arm hanging, grey glove
  limb(ctx, [[-0.42, 2.0], [-0.55, 1.55], [-0.5, 1.2]], 0.22, '#c8a010');
  path(ctx, [[-0.6, 1.26], [-0.4, 1.26], [-0.38, 1.0], [-0.46, 0.92], [-0.6, 0.98]]); fillStroke(ctx, rub(-0.6, 1.26, -0.4, 0.92));
  ctx.restore();
  leg(0.16, step, false);
  ctx.save(); ctx.translate(0, b);
  // torso
  path(ctx, [[-0.36, 1.18], [-0.44, 1.6, -0.4, 2.02], [-0.1, 2.16], [0.3, 2.16], [0.46, 2.02, 0.44, 1.6], [0.38, 1.18]]);
  fillStroke(ctx, suit(-0.3, 2.1, 0.4, 1.2));
  ctx.save(); path(ctx, [[-0.36, 1.18], [-0.44, 1.6, -0.4, 2.02], [-0.1, 2.16], [0.3, 2.16], [0.46, 2.02, 0.44, 1.6], [0.38, 1.18]]); ctx.clip();
  ell(ctx, 0.3, 1.55, 0.2, 0.5); ctx.fillStyle = 'rgba(255,255,210,0.18)'; ctx.fill();
  grime(ctx, 0, 1.6, 0.5, 0.45, 50, 83, ['rgba(120,90,10,0.35)', 'rgba(60,50,20,0.25)', 'rgba(150,120,40,0.25)']);
  ctx.restore();
  fold([[-0.36, 1.5], [-0.24, 1.42], [-0.3, 1.32]]); fold([[0.3, 1.36], [0.4, 1.28]]);
  // zipper
  ctx.strokeStyle = '#3a3e42'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(0.04, 2.12); ctx.lineTo(0.04, 1.22); ctx.lineTo(0.02, 1.0); ctx.stroke();
  ctx.strokeStyle = '#8a9098'; ctx.lineWidth = 0.008; for (let y = 1.25; y < 2.1; y += 0.05) { ctx.beginPath(); ctx.moveTo(0.025, y); ctx.lineTo(0.055, y); ctx.stroke(); }
  // pen pocket
  path(ctx, [[0.24, 1.86], [0.4, 1.86], [0.4, 1.74], [0.24, 1.74]]); fillStroke(ctx, '#d8b018', LW * 0.4);
  for (const [px, c] of [[0.27, '#4a4e52'], [0.31, '#2a2e32'], [0.35, '#6a6e72']]) { ctx.fillStyle = c; ctx.fillRect(px, 1.84, 0.03, 0.09); }
  // harness straps to the chest gadget
  ctx.strokeStyle = O; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.28, 2.08); ctx.lineTo(-0.08, 1.8); ctx.moveTo(0.3, 2.08); ctx.lineTo(0.18, 1.8); ctx.moveTo(-0.08, 1.62); ctx.lineTo(-0.46, 1.42); ctx.moveTo(0.18, 1.62); ctx.lineTo(0.48, 1.42); ctx.stroke();
  ctx.strokeStyle = '#3a3e42'; ctx.lineWidth = 0.03; ctx.stroke();
  // chest gadget: grey box, blinking red/green lamps, little screen; sparks on odd frames (it's malfunctioning)
  path(ctx, [[-0.12, 1.84], [0.22, 1.84], [0.22, 1.58], [-0.12, 1.58]]); fillStroke(ctx, steel(-0.12, 1.84, 0.22, 1.58), LW * 0.7);
  ell(ctx, -0.04, 1.77, 0.035, 0.035); ctx.fillStyle = f % 2 ? '#ff2a1a' : '#6a0a06'; ctx.fill(); if (f % 2) glow(ctx, -0.04, 1.77, 0.12, '255,40,20', 0.8);
  ell(ctx, 0.12, 1.78, 0.022, 0.022); ctx.fillStyle = f % 2 ? '#1a5a1a' : '#40ff40'; ctx.fill(); if (!(f % 2)) glow(ctx, 0.12, 1.78, 0.1, '60,255,60', 0.7);
  ell(ctx, 0.12, 1.7, 0.022, 0.022); ctx.fillStyle = '#40ff40'; ctx.fill();
  path(ctx, [[-0.09, 1.68], [0.04, 1.68], [0.04, 1.61], [-0.09, 1.61]]); fillStroke(ctx, '#2a3a2a', LW * 0.35);
  ctx.strokeStyle = '#7aff7a'; ctx.lineWidth = 0.008; ctx.beginPath(); for (let i = 0; i <= 6; i++) { const x = -0.08 + i * 0.019, y = 1.645 + Math.sin(i * 1.9 + f) * 0.02; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
  if (f === 1 || f === 3) { ctx.strokeStyle = '#bfe8ff'; ctx.lineWidth = 0.014; ctx.beginPath(); ctx.moveTo(0.22, 1.8); ctx.lineTo(0.3, 1.86); ctx.lineTo(0.27, 1.9); ctx.lineTo(0.36, 1.97); ctx.stroke(); glow(ctx, 0.3, 1.9, 0.12, '150,210,255', 0.7); }
  // hood bunched round the neck
  path(ctx, [[-0.3, 2.04], [-0.36, 2.3, -0.1, 2.3], [0.2, 2.32, 0.36, 2.24], [0.4, 2.04], [0.1, 2.1, -0.3, 2.04]]); fillStroke(ctx, suit(-0.2, 2.3, 0.3, 2.04));
  ctx.fillStyle = '#3a3e42'; ell(ctx, 0.04, 2.17, 0.12, 0.035); ctx.fill();
  // head (drawn a bit oversized so the face reads in-game)
  ctx.save(); ctx.translate(0.04, 2.26); ctx.scale(1.3, 1.3); ctx.translate(-0.04, -2.26);
  ell(ctx, 0.04, 2.42, 0.2, 0.22); fillStroke(ctx, lin(ctx, -0.1, 2.6, 0.2, 2.2, [[0, '#d8a07a'], [1, '#8a5638']]));
  // wrinkles, frown, scowl
  ctx.strokeStyle = 'rgba(90,50,30,0.7)'; ctx.lineWidth = 0.012;
  [[2.56], [2.59]].forEach(([y]) => { ctx.beginPath(); ctx.moveTo(-0.08, y); ctx.quadraticCurveTo(0.04, y + 0.015, 0.16, y); ctx.stroke(); });
  ctx.beginPath(); ctx.moveTo(-0.03, 2.3); ctx.quadraticCurveTo(0.06, 2.33, 0.14, 2.29); ctx.stroke();
  ctx.lineWidth = 0.018; ctx.strokeStyle = '#4a2a1a'; ctx.beginPath(); ctx.moveTo(0.0, 2.27); ctx.quadraticCurveTo(0.07, 2.3, 0.14, 2.26); ctx.stroke(); // down-turned mouth
  ell(ctx, 0.17, 2.38, 0.04, 0.05); fillStroke(ctx, '#c08060', LW * 0.4); // nose
  // blackout goggles
  path(ctx, [[-0.17, 2.5], [0.26, 2.5], [0.26, 2.39], [0.14, 2.37], [0.06, 2.41], [-0.02, 2.37], [-0.17, 2.39]]); fillStroke(ctx, lin(ctx, 0, 2.5, 0, 2.37, [[0, '#3a3e44'], [1, '#08090a']]), LW * 0.7);
  ctx.fillStyle = 'rgba(200,230,255,0.45)'; ctx.fillRect(-0.12, 2.465, 0.12, 0.018); ctx.fillRect(0.08, 2.465, 0.1, 0.018);
  ctx.fillStyle = '#6a6e74'; ctx.fillRect(-0.21, 2.43, 0.05, 0.04);
  // wild white hair: spiky halo, wobbling a little each frame
  { const r = rng(17); ctx.save();
    for (let i = 0; i < 26; i++) {
      const a = -0.35 + (i / 25) * (Math.PI + 0.7) + (r() - 0.5) * 0.12;
      const L = 0.16 + r() * 0.16 + Math.sin(p * TAU + i) * 0.015, cx = 0.02, cy = 2.48;
      const bx = cx + Math.cos(a) * 0.17, by = cy + Math.sin(a) * 0.15;
      const tx = bx + Math.cos(a) * L, ty = by + Math.sin(a) * L * 0.9;
      path(ctx, [[bx - Math.sin(a) * 0.05, by + Math.cos(a) * 0.05], [tx, ty], [bx + Math.sin(a) * 0.05, by - Math.cos(a) * 0.05]]);
      ctx.fillStyle = i % 3 ? '#f4f2ea' : '#c8c4b8'; ctx.fill(); ctx.strokeStyle = 'rgba(60,55,50,0.6)'; ctx.lineWidth = 0.008; ctx.stroke();
    }
    // side tufts behind the goggles strap
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const by = 2.3 + i * 0.06, bx = 0.04 + s * 0.19; path(ctx, [[bx, by + 0.04], [bx + s * (0.12 + r() * 0.06), by + (r() - 0.5) * 0.08], [bx, by - 0.03]]); ctx.fillStyle = '#e8e4da'; ctx.fill(); }
    ell(ctx, 0.03, 2.6, 0.13, 0.05); ctx.fillStyle = '#c89070'; ctx.fill(); // bald-ish crown
    ctx.restore(); }
  ctx.restore();
  // near arm raised, gripping the steel hook (frame 4: wound up overhead, frame 5: chopped down forward)
  ctx.save();
  if (f === 4 || f === 5) { ctx.translate(0.4, 2.0); ctx.rotate(f === 4 ? 0.75 : -2.15); ctx.translate(-0.4, -2.0); }
  limb(ctx, [[0.4, 2.0], [0.62, 1.7], [0.56, 2.08]], 0.24, '#e0b818');
  // hook: wrapped grip, shaft up, big curve forward
  ctx.lineCap = 'round';
  ctx.strokeStyle = O; ctx.lineWidth = 0.1; ctx.beginPath(); ctx.moveTo(0.58, 1.86); ctx.lineTo(0.56, 2.5); ctx.quadraticCurveTo(0.54, 2.86, 0.8, 2.86); ctx.quadraticCurveTo(1.0, 2.84, 0.98, 2.62); ctx.stroke();
  ctx.strokeStyle = steel(0.5, 2.9, 0.9, 2.4); ctx.lineWidth = 0.06; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.014; ctx.beginPath(); ctx.moveTo(0.545, 2.1); ctx.lineTo(0.54, 2.5); ctx.quadraticCurveTo(0.53, 2.82, 0.78, 2.83); ctx.stroke();
  path(ctx, [[0.95, 2.66], [1.02, 2.56], [0.94, 2.6]]); fillStroke(ctx, '#c8ccd2', LW * 0.5); // sharpened tip
  ctx.strokeStyle = '#7a5a2a'; ctx.lineWidth = 0.075; ctx.beginPath(); ctx.moveTo(0.585, 1.84); ctx.lineTo(0.58, 1.98); ctx.stroke();
  ctx.strokeStyle = '#3a2810'; ctx.lineWidth = 0.008; for (let y = 1.85; y < 1.98; y += 0.025) { ctx.beginPath(); ctx.moveTo(0.55, y); ctx.lineTo(0.62, y + 0.012); ctx.stroke(); }
  // glove around the grip
  ell(ctx, 0.57, 2.05, 0.1, 0.09); fillStroke(ctx, rub(0.5, 2.12, 0.65, 1.98));
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.012; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0.6 + i * 0.012, 2.12 - i * 0.04); ctx.lineTo(0.66, 2.1 - i * 0.04); ctx.stroke(); }
  path(ctx, [[0.42, 2.06], [0.5, 2.02], [0.5, 1.94], [0.42, 1.92]]); fillStroke(ctx, '#5a6066', LW * 0.5); // glove cuff
  // blood smeared along the curve and dripping off the sharpened tip
  ctx.strokeStyle = 'rgba(150,8,8,0.9)'; ctx.lineWidth = 0.045; ctx.beginPath(); ctx.moveTo(0.66, 2.86); ctx.quadraticCurveTo(0.95, 2.86, 0.98, 2.64); ctx.stroke();
  ctx.strokeStyle = 'rgba(210,30,24,0.8)'; ctx.lineWidth = 0.016; ctx.beginPath(); ctx.moveTo(0.72, 2.875); ctx.quadraticCurveTo(0.93, 2.86, 0.96, 2.7); ctx.stroke();
  ctx.fillStyle = '#8a0606';
  for (const [dx, dy, r] of [[0.99, 2.5, 0.022], [0.985, 2.42, 0.016], [0.6, 2.66, 0.018], [0.575, 2.42, 0.014]]) ell(ctx, dx, dy, r * 0.8, r * 1.3);
  path(ctx, [[0.96, 2.6], [0.995, 2.47], [1.02, 2.6]]); ctx.fill();
  ctx.fillStyle = 'rgba(160,10,10,0.85)'; path(ctx, [[0.55, 2.78], [0.585, 2.6], [0.6, 2.78]]); ctx.fill();
  ctx.restore();
  ctx.restore();
};

// ---------- DOOMSLAB: towering iron golem of angular slab armour, skull mask, blue eyes, red sigils, back spikes, a huge blade arm ----------
// frames 0-3 walk, 4 chest open (spider-bot hive), 5 blade stabbed into the ground, 6 blade raised (wind-up)
E.golem = (ctx, pp, f) => {
  const mode = f >= 4 ? f : 0, p = f < 4 ? f / 4 : 0;
  const b = sw(p, 0.03), step = sw(p, 0.06);
  ctx.translate(-0.15, 0);
  // stone-dark gunmetal, lit from the upper left
  const iron = (x0, y0, x1, y1, lite = 0) => lin(ctx, x0, y0, x1, y1, [[0, lite ? '#8a827a' : '#6a625b'], [0.4, lite ? '#4a443f' : '#3a3531'], [1, '#121010']]);
  const cen = (pts) => pts.reduce((a, q) => [a[0] + q[0] / pts.length, a[1] + q[1] / pts.length], [0, 0]);
  // chunky bevelled armour plate: dark rim, lit inner facet, facet edges joining the corners
  const plate = (pts, lite = 0, k = 0.78, seed = 0) => {
    const [cx, cy] = cen(pts);
    let x0 = 1e9, y0 = -1e9, x1 = -1e9, y1 = 1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.max(y0, y); y1 = Math.min(y1, y); }
    path(ctx, pts); fillStroke(ctx, iron(x0, y0, x1, y1, 0), LW * 0.9);
    const inn = pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k + 0.01]);
    path(ctx, inn); ctx.fillStyle = iron(x0, y0, x1 * 0.6 + x0 * 0.4, y1, 1); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.012;
    pts.forEach((q, i) => { ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(inn[i][0], inn[i][1]); ctx.stroke(); });
    // bright chipped edge along the top-left facets
    ctx.strokeStyle = 'rgba(220,210,200,0.35)'; ctx.lineWidth = 0.014; ctx.beginPath(); ctx.moveTo(inn[0][0], inn[0][1]); ctx.lineTo(inn[1][0], inn[1][1]); ctx.stroke();
    ctx.save(); path(ctx, pts); ctx.clip(); grime(ctx, cx, cy, (x1 - x0) / 2, (y0 - y1) / 2, 18, 31 + seed, ['rgba(120,60,30,0.22)', 'rgba(0,0,0,0.3)', 'rgba(170,160,150,0.12)']); scratches(ctx, cx, cy, (x1 - x0) / 2, (y0 - y1) / 2, 6, 7 + seed, 'rgba(220,215,205,0.25)'); ctx.restore();
  };
  const sigil = (x, y, s) => { // a red flame-wing crest of our own, painted and chipped
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = 'rgba(150,22,16,0.9)';
    for (const k of [-1, 1]) { path(ctx, [[0, 0.02], [k * 0.07, 0.07], [k * 0.18, 0.17], [k * 0.12, 0.06], [k * 0.22, 0.08], [k * 0.11, -0.01], [k * 0.19, -0.07], [k * 0.05, -0.05]]); ctx.fill(); }
    path(ctx, [[0, 0.16], [0.045, 0.02], [0, -0.15], [-0.045, 0.02]]); ctx.fill();
    ell(ctx, 0, -0.01, 0.04, 0.04); ctx.fillStyle = '#1a0806'; ctx.fill(); ctx.restore();
  };
  const holes = (x0, y0, x1, y1, n) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; ell(ctx, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0.03, 0.022); ctx.fillStyle = '#0a0908'; ctx.fill(); ctx.strokeStyle = 'rgba(200,190,180,0.25)'; ctx.lineWidth = 0.006; ctx.stroke(); } };
  // the blade arm: a long bevelled plate with slots, pointed tip
  const blade = (ox, oy, ang, len) => {
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(ang);
    const pts = [[0, 0.32], [len * 0.62, 0.36], [len, 0.0], [len * 0.66, -0.24], [0, -0.2]];
    plate(pts, 1, 0.72, 5);
    ctx.strokeStyle = 'rgba(235,230,225,0.6)'; ctx.lineWidth = 0.016; ctx.beginPath(); ctx.moveTo(len * 0.1, 0.25); ctx.lineTo(len * 0.62, 0.29); ctx.lineTo(len * 0.98, 0.01); ctx.stroke();
    ctx.fillStyle = '#0a0908';
    for (let i = 0; i < 4; i++) { const x = len * (0.16 + i * 0.12); path(ctx, [[x, -0.05], [x + 0.05, -0.06], [x + 0.08, 0.06], [x + 0.03, 0.08]]); ctx.fill(); } // slots
    ctx.restore();
  };
  // the whole upper body hunches forward over the hips, like the picture
  const hunch = () => { ctx.translate(0, 1.9); ctx.rotate(-0.13); ctx.translate(0, -1.9); };
  // ---- back spikes ----
  ctx.save(); ctx.translate(0, b); hunch();
  for (const [x, h, w] of [[-0.62, 4.15, 0.15], [-0.25, 4.35, 0.16], [-0.95, 3.8, 0.12]]) { path(ctx, [[x - w, 3.15], [x + 0.08, h], [x + w, 3.2]]); fillStroke(ctx, iron(x - w, h, x + w, 3.1, 1)); ctx.strokeStyle = 'rgba(220,210,200,0.3)'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(x - w * 0.5, 3.2); ctx.lineTo(x + 0.08, h); ctx.stroke(); }
  ctx.restore();
  // ---- far leg: tasset, knee, shin kicked back, blocky foot ----
  plate([[-0.55, 1.85], [0.0, 1.8], [-0.12 - step, 1.0], [-0.62 - step, 1.04]], 0, 0.78, 1);
  plate([[-0.62 - step, 1.05], [-0.15 - step, 1.0], [-0.55 - step * 1.3, 0.38], [-1.1 - step * 1.3, 0.48]], 0, 0.76, 2);
  plate([[-1.35 - step * 1.3, 0.0], [-0.45 - step * 1.3, 0.0], [-0.55 - step * 1.3, 0.3], [-1.2 - step * 1.3, 0.36]], 0, 0.75, 3);
  // ---- far arm hanging behind ----
  ctx.save(); ctx.translate(0, b); hunch();
  plate([[-1.25, 2.8], [-0.72, 2.78], [-0.78, 2.0], [-1.22, 2.04]], 0, 0.75, 4);
  plate([[-1.28, 2.05], [-0.74, 2.0], [-0.84, 1.5], [-1.2, 1.52]], 0, 0.75, 5);
  // far pauldron: a huge hexagonal block with the crest
  plate([[-1.5, 3.32], [-1.1, 3.6], [-0.45, 3.55], [-0.36, 3.05], [-0.68, 2.7], [-1.42, 2.76]], 0, 0.8, 6);
  sigil(-0.9, 3.15, 1.15);
  ctx.restore();
  // ---- near leg: the huge faceted thigh tasset, knee block, shin back, foot with a spiked toe ----
  plate([[-0.15, 1.95], [0.85, 1.92], [0.92 + step, 1.02], [0.55 + step, 0.86], [0.02 + step, 0.98]], 1, 0.8, 7);
  plate([[0.3 + step, 1.0], [0.9 + step, 1.0], [0.82 + step * 1.3, 0.4], [0.15 + step * 1.3, 0.46]], 1, 0.75, 8);
  holes(0.3 + step * 1.15, 0.78, 0.75 + step * 1.15, 0.66, 3);
  plate([[0.0 + step * 1.3, 0.0], [1.0 + step * 1.3, 0.0], [1.22 + step * 1.3, 0.12], [0.9 + step * 1.3, 0.34], [0.1 + step * 1.3, 0.38]], 1, 0.74, 9);
  holes(0.2 + step * 1.3, 0.18, 0.75 + step * 1.3, 0.18, 3);
  ctx.save(); ctx.translate(0, b); hunch();
  // ---- exposed mechanical core: glossy black ribs and cables between hips and chest ----
  path(ctx, [[-0.52, 2.62], [0.46, 2.62], [0.38, 1.82], [-0.44, 1.82]]); fillStroke(ctx, '#0e0c0c', LW * 0.7);
  for (let i = 0; i < 6; i++) {
    const y = 1.88 + i * 0.12;
    path(ctx, [[-0.4 + i * 0.01, y], [0.34 - i * 0.01, y], [0.3, y + 0.085], [-0.36, y + 0.085]]); ctx.fillStyle = lin(ctx, 0, y + 0.085, 0, y, [[0, '#4a4440'], [0.5, '#24201e'], [1, '#0a0909']]); ctx.fill();
    ctx.strokeStyle = 'rgba(210,200,190,0.3)'; ctx.lineWidth = 0.008; ctx.beginPath(); ctx.moveTo(-0.34, y + 0.075); ctx.lineTo(0.28, y + 0.075); ctx.stroke();
  }
  for (const cx of [-0.48, 0.42]) { ctx.strokeStyle = '#1e1a18'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(cx, 2.6); ctx.quadraticCurveTo(cx * 1.2, 2.2, cx * 0.9, 1.85); ctx.stroke(); ctx.strokeStyle = 'rgba(200,190,180,0.25)'; ctx.lineWidth = 0.01; ctx.stroke(); }
  // hip plate
  plate([[-0.62, 2.0], [0.6, 1.98], [0.5, 1.72], [-0.52, 1.74]], 0, 0.7, 10);
  // ---- chest ----
  const chestOpen = mode === 4;
  if (chestOpen) {
    path(ctx, [[-0.62, 3.25], [0.6, 3.25], [0.5, 2.5], [-0.55, 2.5]]); ctx.fillStyle = '#1a0604'; ctx.fill();
    glow(ctx, 0, 2.85, 0.95, '255,70,30', 0.9);
    const r = rng(23);
    for (let i = 0; i < 50; i++) { const x = -0.5 + r() * 0.95, y = 2.56 + r() * 0.62; ell(ctx, x, y, 0.035, 0.025); ctx.fillStyle = '#0c0a0a'; ctx.fill(); ctx.strokeStyle = '#0c0a0a'; ctx.lineWidth = 0.008; for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sgn * 0.05, y + 0.02); ctx.lineTo(x + sgn * 0.06, y - 0.02); ctx.stroke(); } ell(ctx, x + 0.015, y + 0.005, 0.008, 0.008); ctx.fillStyle = '#ff3a1a'; ctx.fill(); }
    plate([[-1.15, 3.3], [-0.62, 3.25], [-0.58, 2.45], [-1.1, 2.4]], 0, 0.75, 11);
    plate([[0.58, 3.25], [1.12, 3.35], [1.06, 2.4], [0.52, 2.46]], 1, 0.75, 12);
  } else {
    plate([[-0.85, 3.3], [0.75, 3.32], [0.82, 2.78], [0.5, 2.46], [-0.55, 2.46], [-0.88, 2.72]], 1, 0.82, 13);
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 0.022; ctx.beginPath(); ctx.moveTo(-0.04, 3.3); ctx.lineTo(-0.05, 2.48); ctx.stroke(); // hive door seam
    // carved block-glyph panel on the far pec
    ctx.strokeStyle = '#0a0908'; ctx.lineWidth = 0.035;
    ctx.beginPath(); ctx.moveTo(-0.78, 2.98); ctx.lineTo(-0.5, 2.98); ctx.lineTo(-0.5, 2.82); ctx.lineTo(-0.66, 2.82); ctx.lineTo(-0.66, 2.68); ctx.lineTo(-0.42, 2.68); ctx.moveTo(-0.78, 2.9); ctx.lineTo(-0.78, 2.62); ctx.lineTo(-0.56, 2.62); ctx.stroke();
    ctx.strokeStyle = 'rgba(210,200,190,0.25)'; ctx.lineWidth = 0.008; ctx.beginPath(); ctx.moveTo(-0.78, 2.995); ctx.lineTo(-0.5, 2.995); ctx.stroke();
    sigil(0.2, 2.92, 0.7);
  }
  // ---- head: pushed forward and low between the shoulders, pale skull mask, blue eyes, metal respirator ----
  plate([[-0.05, 3.2], [0.55, 3.18], [0.6, 3.45], [-0.02, 3.5]], 0, 0.7, 14); // neck collar
  const hx = 0.3, hy = 3.66;
  ctx.save(); ctx.translate(hx, hy); ctx.scale(1.3, 1.3); ctx.translate(-hx, -hy);
  // dark cowl behind the skull
  path(ctx, [[hx - 0.36, hy - 0.3], [hx - 0.38, hy + 0.12], [hx - 0.2, hy + 0.36], [hx + 0.1, hy + 0.36], [hx + 0.05, hy - 0.3]]); fillStroke(ctx, iron(hx - 0.3, hy + 0.36, hx, hy - 0.3, 0), LW * 0.8);
  path(ctx, [[hx - 0.24, hy - 0.18], [hx - 0.27, hy + 0.08], [hx - 0.16, hy + 0.27], [hx + 0.08, hy + 0.3], [hx + 0.24, hy + 0.17], [hx + 0.27, hy - 0.05], [hx + 0.2, hy - 0.24], [hx - 0.1, hy - 0.26]]);
  fillStroke(ctx, lin(ctx, hx - 0.2, hy + 0.3, hx + 0.25, hy - 0.25, [[0, '#d8d2c8'], [0.45, '#9a948a'], [1, '#3a3632']]));
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(hx - 0.2, hy + 0.15); ctx.quadraticCurveTo(hx, hy + 0.24, hx + 0.2, hy + 0.12); ctx.stroke();
  // sunken eye sockets with blue glow
  for (const [ex, er] of [[hx - 0.06, 0.05], [hx + 0.13, 0.042]]) { ell(ctx, ex, hy + 0.04, er * 1.3, er); ctx.fillStyle = '#0a0a10'; ctx.fill(); glow(ctx, ex, hy + 0.04, 0.2, '60,90,255', 0.95); ell(ctx, ex, hy + 0.04, er * 0.55, er * 0.5); ctx.fillStyle = '#7a8cff'; ctx.fill(); }
  // respirator mask over mouth and jaw
  path(ctx, [[hx - 0.2, hy - 0.06], [hx + 0.24, hy - 0.06], [hx + 0.22, hy - 0.24], [hx + 0.08, hy - 0.32], [hx - 0.12, hy - 0.3], [hx - 0.22, hy - 0.2]]);
  fillStroke(ctx, lin(ctx, hx, hy - 0.06, hx, hy - 0.32, [[0, '#b0a898'], [0.5, '#6a645a'], [1, '#2a2622']]), LW * 0.7);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.012; for (let i = 0; i < 4; i++) { const y = hy - 0.11 - i * 0.045; ctx.beginPath(); ctx.moveTo(hx - 0.16 + i * 0.01, y); ctx.lineTo(hx + 0.2 - i * 0.015, y); ctx.stroke(); }
  rivets(ctx, [[hx - 0.17, hy - 0.1], [hx + 0.21, hy - 0.1]], 0.014, '#d8d0c0');
  ctx.restore();
  ctx.restore();
  // ---- near arm, the blade and the giant near pauldron ----
  ctx.save(); ctx.translate(0, b); hunch();
  const raise = mode === 6, stab = mode === 5;
  if (raise) {
    plate([[0.6, 2.95], [0.92, 3.0], [1.02, 3.65], [0.74, 3.7]], 1, 0.75, 15);
    blade(0.85, 3.45, 1.15, 0.8);
    glow(ctx, 1.4, 4.2, 0.5, '120,180,255', 0.6);
    ctx.strokeStyle = '#cfe6ff'; ctx.lineWidth = 0.02; for (let k = 0; k < 3; k++) { ctx.beginPath(); let x = 0.95 + k * 0.1, y = 3.6; ctx.moveTo(x, y); for (let j = 0; j < 4; j++) { x += 0.1 + (j % 2 ? 0.06 : -0.06); y += (j % 2 ? 0.14 : 0.02); ctx.lineTo(x, y); } ctx.stroke(); }
  } else if (stab) {
    plate([[0.62, 2.9], [0.98, 2.85], [1.18, 2.1], [0.86, 2.02]], 1, 0.75, 15);
    blade(1.02, 2.12, -1.45, 2.05);
    glow(ctx, 1.2, 0.05, 0.7, '120,180,255', 0.8);
  } else {
    plate([[0.6, 2.95], [0.95, 2.9], [1.1, 2.15], [0.78, 2.1]], 1, 0.75, 15);
    blade(0.95, 2.22, -0.55 + sw(p, 0.05), 1.45);
  }
  ctx.save(); ctx.translate(0.98, 2.88); ctx.scale(1.15, 1.15); ctx.translate(-0.82, -3.15);
  plate([[0.32, 3.38], [0.72, 3.62], [1.25, 3.5], [1.3, 3.0], [1.0, 2.72], [0.4, 2.8]], 1, 0.8, 16);
  sigil(0.84, 3.16, 1.05);
  ctx.restore();
  ctx.restore();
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
    mobs[key] = sprite(W, H, key === 'fire-drake' || key === 'santa' || key === 'cat' || key === 'mech' || key === 'prof' || key === 'golem' ? 90 : 130, (ctx, p, f, d) => {
      ctx.translate(0, auth.h * sc * (pad - 1) / 2);
      ctx.scale(sc, sc);
      fn(ctx, key === 'prof' ? (f < 4 ? f / 4 : 0) : p, f, d);
    }, key === 'golem' ? 7 : key === 'prof' ? 6 : 4);
  }
  // rider frames: idle, idle-breathe, throw, hit
  const rider = [0, 1, 2, 3].map(pose => sprite(0.8, 1.16, 260, (ctx) => { ctx.translate(-0.03, 0); drawRider(ctx, pose); })[0]);
  // mount frames: 6 walk, air, hurt
  const mount = [];
  for (let i = 0; i < 6; i++) mount.push(sprite(2.6, 1.76, 150, (ctx) => { ctx.translate(-0.02, 0); drawMount(ctx, i / 6, i, 'walk'); })[0]);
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
  spider: { w: 1.1, h: 0.8 }, beetle: { w: 1.5, h: 1.65 }, eyeball: { w: 1.1, h: 1.25 }, bug: { w: 1.45, h: 1.22 },
  insectoid: { w: 1.2, h: 1.9 }, slime: { w: 1.3, h: 0.95 }, demon: { w: 0.95, h: 1.45 }, plant: { w: 1.45, h: 1.7 },
  serpents: { w: 1.5, h: 1.8 }, horror: { w: 2.35, h: 1.6 }, 'green-drake': { w: 2.1, h: 1.4 }, 'pink-drake': { w: 1.8, h: 1.35 },
  lizard: { w: 1.6, h: 0.5 }, crab: { w: 1.3, h: 0.9 }, 'fire-drake': { w: 4.9, h: 3.9 },
  prof: { w: 2.2, h: 3.0 }, golem: { w: 3.7, h: 4.45 }, santa: { w: 2.9, h: 2.95 }, cat: { w: 3.4, h: 2.3 }, mech: { w: 3.8, h: 3.35 }, drone: { w: 1.1, h: 1.08 },
};

// ---------- joke weapons the regular enemies use (all face RIGHT, centred) ----------
export function buildProps() {
  const P = {};
  const at = (w, h, draw) => sprite(w, h, 180, (ctx) => { ctx.translate(0, h / 2); draw(ctx); })[0];
  // a rusty adjustable wrench, thrown like a boomerang
  P.wrench = { w: 0.8, h: 0.4, tex: at(0.8, 0.4, (ctx) => {
    path(ctx, [[-0.26, -0.035], [0.18, -0.035], [0.18, 0.035], [-0.26, 0.035]]); fillStroke(ctx, lin(ctx, 0, 0.04, 0, -0.04, [[0, '#c8ccd0'], [1, '#6a6e72']]), 0.02);
    path(ctx, [[0.16, -0.06], [0.3, -0.12], [0.36, -0.04], [0.28, -0.01], [0.28, 0.01], [0.36, 0.04], [0.3, 0.12], [0.16, 0.06]]); fillStroke(ctx, '#a8acb0', 0.02);
    ell(ctx, -0.3, 0, 0.075, 0.075); fillStroke(ctx, '#a8acb0', 0.02); ell(ctx, -0.3, 0, 0.035, 0.035); ctx.fillStyle = O; ctx.fill();
    grime(ctx, -0.05, 0, 0.3, 0.03, 30, 71, ['rgba(150,70,30,0.6)', 'rgba(90,40,18,0.5)']);
  }) };
  // a toilet plunger, flies cup-first
  P.plunger = { w: 0.9, h: 0.36, tex: at(0.9, 0.36, (ctx) => {
    path(ctx, [[-0.42, -0.025], [0.2, -0.025], [0.2, 0.025], [-0.42, 0.025]]); fillStroke(ctx, lin(ctx, 0, 0.03, 0, -0.03, [[0, '#e8b070'], [1, '#8a5a2a']]), 0.018);
    path(ctx, [[0.18, -0.04], [0.28, -0.15], [0.4, -0.16, 0.42, 0], [0.4, 0.16, 0.28, 0.15], [0.18, 0.04]]); fillStroke(ctx, lin(ctx, 0.2, 0.15, 0.4, -0.15, [[0, '#ff5a4a'], [0.6, '#c81a1a'], [1, '#6a0808']]), 0.022);
    shine(ctx, 0.3, 0.07, 0.05, 0.02, 0.5, -0.6);
  }) };
  // an exploding fruitcake with a birthday-candle fuse
  P.fruitcake = { w: 0.6, h: 0.56, tex: at(0.6, 0.56, (ctx) => {
    path(ctx, [[-0.24, -0.16], [0.24, -0.16], [0.26, 0.08], [-0.26, 0.08]]); fillStroke(ctx, lin(ctx, 0, 0.08, 0, -0.16, [[0, '#9a5a2a'], [1, '#4a2410']]), 0.025);
    const r = rng(9); for (let i = 0; i < 16; i++) { ell(ctx, -0.22 + r() * 0.44, -0.13 + r() * 0.18, 0.02, 0.016); ctx.fillStyle = ['#e0202a', '#40c040', '#f0c020'][i % 3]; ctx.fill(); }
    path(ctx, [[-0.27, 0.06], [0.27, 0.06], [0.26, 0.12], [0.14, 0.11], [0.12, 0.04], [0.06, 0.11], [-0.06, 0.11], [-0.1, 0.03], [-0.14, 0.11], [-0.27, 0.12]]); fillStroke(ctx, '#f6f0e0', 0.02);
    path(ctx, [[-0.015, 0.12], [0.015, 0.12], [0.015, 0.22], [-0.015, 0.22]]); fillStroke(ctx, '#7ad0ff', 0.012);
    glow(ctx, 0, 0.25, 0.08, '255,200,60', 0.9); ell(ctx, 0, 0.25, 0.02, 0.035); ctx.fillStyle = '#ffe060'; ctx.fill();
  }) };
  // a rubber chicken, held by the feet (feet at the LEFT edge, head at the right)
  P.chicken = { w: 0.9, h: 0.4, tex: at(0.9, 0.4, (ctx) => {
    ctx.strokeStyle = '#e07a10'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(-0.44, 0.02); ctx.lineTo(-0.3, 0.02); ctx.moveTo(-0.44, -0.03); ctx.lineTo(-0.3, -0.01); ctx.stroke();
    ell(ctx, -0.12, 0, 0.2, 0.1); fillStroke(ctx, lin(ctx, 0, 0.1, 0, -0.1, [[0, '#fff27a'], [1, '#d8b020']]), 0.02);
    path(ctx, [[0.05, 0.03], [0.2, 0.04, 0.28, 0.02], [0.28, -0.03], [0.2, -0.01, 0.05, -0.04]]); fillStroke(ctx, '#f6dc4a', 0.02);
    ell(ctx, 0.32, 0, 0.065, 0.06); fillStroke(ctx, '#fff27a', 0.02);
    path(ctx, [[0.3, 0.05], [0.31, 0.1], [0.34, 0.07], [0.36, 0.11], [0.37, 0.05]]); fillStroke(ctx, '#e02020', 0.012);
    path(ctx, [[0.37, 0.0], [0.44, -0.01], [0.37, -0.03]]); fillStroke(ctx, '#ff9a20', 0.012);
    ctx.strokeStyle = O; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(0.315, 0.025); ctx.lineTo(0.335, 0.005); ctx.moveTo(0.335, 0.025); ctx.lineTo(0.315, 0.005); ctx.stroke(); // x_x eye
  }) };
  // a lab flask of bubbling green goo (cork up)
  P.flask = { w: 0.5, h: 0.6, tex: at(0.5, 0.6, (ctx) => {
    ell(ctx, 0, -0.1, 0.18, 0.17); fillStroke(ctx, 'rgba(200,230,255,0.55)', 0.02);
    ctx.save(); ell(ctx, 0, -0.1, 0.16, 0.15); ctx.clip(); ctx.fillStyle = '#5dff3a'; ctx.fillRect(-0.2, -0.3, 0.4, 0.22); ctx.restore();
    glow(ctx, 0, -0.14, 0.2, '93,255,58', 0.5);
    path(ctx, [[-0.05, 0.04], [0.05, 0.04], [0.05, 0.2], [-0.05, 0.2]]); fillStroke(ctx, 'rgba(200,230,255,0.55)', 0.02);
    path(ctx, [[-0.06, 0.19], [0.06, 0.19], [0.05, 0.26], [-0.05, 0.26]]); fillStroke(ctx, '#a0702a', 0.015);
    ell(ctx, -0.06, -0.06, 0.03, 0.05); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
    for (const [x, y, r] of [[0.03, -0.12, 0.02], [-0.04, -0.17, 0.015], [0.06, -0.2, 0.012]]) { ell(ctx, x, y, r, r); ctx.fillStyle = 'rgba(230,255,200,0.8)'; ctx.fill(); }
  }) };
  // a tiny spider bot from Doomslab's chest hive (2 frames: legs swap)
  P.bot = { w: 0.5, h: 0.32, frames: sprite(0.5, 0.32, 160, (ctx, p, f) => {
    ctx.translate(0, 0.02);
    for (let i = 0; i < 4; i++) { const x = -0.12 + i * 0.08, s = (i + f) % 2 ? 0.04 : -0.04; limb(ctx, [[x * 0.5, 0.14], [x + s, 0.22], [x * 1.6 + s, 0.0]], 0.018, '#1c1a1a'); }
    ell(ctx, -0.04, 0.14, 0.11, 0.08); fillStroke(ctx, lin(ctx, 0, 0.22, 0, 0.06, [[0, '#5a524c'], [1, '#141110']]), 0.02);
    ell(ctx, 0.08, 0.13, 0.06, 0.05); fillStroke(ctx, '#2a2624', 0.02);
    glow(ctx, 0.11, 0.14, 0.06, '255,50,20', 0.9); ell(ctx, 0.11, 0.14, 0.018, 0.018); ctx.fillStyle = '#ff4020'; ctx.fill();
    ctx.fillStyle = 'rgba(140,20,16,0.9)'; ell(ctx, -0.06, 0.17, 0.03, 0.015); ctx.fill();
  }, 2) };
  // the professor's grappling hook head (rope attaches at the LEFT)
  P.hook = { w: 0.7, h: 0.6, tex: at(0.7, 0.6, (ctx) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = O; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.moveTo(-0.32, 0); ctx.lineTo(0.05, 0); ctx.quadraticCurveTo(0.3, 0.0, 0.3, 0.16); ctx.quadraticCurveTo(0.3, 0.26, 0.16, 0.24); ctx.stroke();
    ctx.strokeStyle = '#a8aeb6'; ctx.lineWidth = 0.05; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(-0.3, 0.01); ctx.lineTo(0.05, 0.01); ctx.stroke();
    path(ctx, [[0.18, 0.2], [0.1, 0.24], [0.17, 0.27]]); fillStroke(ctx, '#d8dce2', 0.015);
    // blood on the hook
    ctx.strokeStyle = 'rgba(150,8,8,0.92)'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(0.12, 0.005); ctx.quadraticCurveTo(0.29, 0.02, 0.29, 0.17); ctx.stroke();
    ctx.fillStyle = '#8a0606'; for (const [x, y, r] of [[0.2, -0.05, 0.02], [0.29, 0.06, 0.016], [0.0, -0.04, 0.014], [0.15, 0.17, 0.015]]) ell(ctx, x, y, r * 0.8, r * 1.4);
    path(ctx, [[0.18, -0.01], [0.2, -0.12], [0.22, -0.01]]); ctx.fill();
  }) };
  return P;
}

// ---------- pinball: Rowblex curled up as the ball (orb centred in the canvas, legs dangling) ----------
// size = canvas span in sprite units around the orb centre; the orb itself has radius 0.28.
export function buildBall(ppu = 220) {
  const span = 1.3, out = [];
  for (const pose of [0, 3]) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(span * ppu);
    const ctx = c.getContext('2d');
    ctx.setTransform(ppu, 0, 0, -ppu, c.width / 2 - 0.02 * ppu, c.height / 2 + 0.74 * ppu);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    drawOrbBot(ctx, { pose, legs: 'none', arms: false, pal: ORB_PAL.green, seed: 11 }); // no limbs: he's a pinball
    c.span = span;
    out.push(c);
  }
  return out;
}
