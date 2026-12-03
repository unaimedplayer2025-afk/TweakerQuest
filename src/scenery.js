// TweakerQuest scenery: layered, parallax stage backdrops.
// Each stage = sky gradient + matte painting (from the reference image, far back, slow pan)
// + atmospheric haze + procedurally painted far / mid / foreground layers that tile seamlessly
// + pulsing glow layers + weather particles + textured ground and platforms.
import * as THREE from 'three';

// ---------- small helpers ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(c1, c2, t) {
  const a = hexToRgb(c1), b = hexToRgb(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}
function rgba(hex, a) { const c = hexToRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

// A canvas whose drawing space is in world units, y up from the layer's bottom edge.
function unitCanvas(wU, hU, ppu) {
  const c = document.createElement('canvas');
  c.width = Math.round(wU * ppu); c.height = Math.round(hU * ppu);
  const ctx = c.getContext('2d');
  ctx.setTransform(ppu, 0, 0, -ppu, 0, c.height);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  return { c, ctx, W: wU, H: hU, ppu };
}
// Draw fn at x and, when it crosses an edge, again on the other side so the tile wraps.
function each(L, x, hw, fn) {
  const xs = [x];
  if (x - hw < 0) xs.push(x + L.W);
  if (x + hw > L.W) xs.push(x - L.W);
  for (const xx of xs) { L.ctx.save(); L.ctx.translate(xx, 0); fn(L.ctx); L.ctx.restore(); }
}
function poly(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }
// Periodic ridge (sum of integer-frequency sines) so it tiles.
function ridgeY(x, W, base, amp, seed, octaves = 5) {
  let y = 0, a = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    const f = (o + 1) * (o + 2) / 2 + (seed % 3);
    y += Math.sin((x / W) * Math.PI * 2 * f + seed * 1.7 + o * 2.3) * a;
    norm += a; a *= 0.55;
  }
  return base + (y / norm) * amp;
}
function fillRidge(L, base, amp, seed, fill, oct) {
  const { ctx, W } = L;
  ctx.beginPath(); ctx.moveTo(0, -1);
  for (let x = 0; x <= W + 0.001; x += W / 400) ctx.lineTo(x, ridgeY(x, W, base, amp, seed, oct));
  ctx.lineTo(W, -1); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function rockPts(r, cx, cy, rx, ry, n = 11, jag = 0.25) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 - jag + r() * jag * 2;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return pts;
}
function glowDot(ctx, x, y, rad, color, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, rgba(color, a)); g.addColorStop(0.35, rgba(color, a * 0.45)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
}
function speckle(ctx, r, x0, y0, w, h, n, color, size) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) ctx.fillRect(x0 + r() * w, y0 + r() * h, size * (0.5 + r()), size * (0.5 + r()));
}

// ---------- reusable painted props (all drawn at local x=0, y=ground) ----------
function building(ctx, r, w, h, body, roof, win, glow) {
  ctx.fillStyle = body; ctx.fillRect(-w / 2, 0, w, h);
  ctx.fillStyle = roof;
  if (r() < 0.6) poly(ctx, [[-w / 2 - 0.15, h], [0, h + w * (0.35 + r() * 0.3)], [w / 2 + 0.15, h]]);
  else poly(ctx, [[-w / 2 - 0.1, h], [-w / 2 - 0.1, h + 0.25], [w / 2 + 0.1, h + 0.25], [w / 2 + 0.1, h]]);
  ctx.fill();
  const cols = Math.max(1, Math.floor(w / 0.55)), rows = Math.max(1, Math.floor(h / 0.7));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    if (r() < 0.55) continue;
    const x = -w / 2 + (i + 0.5) * (w / cols) - 0.09, y = 0.3 + j * (h - 0.3) / rows;
    ctx.fillStyle = win; ctx.fillRect(x, y, 0.18, 0.26);
    if (glow) glowDot(glow, x + 0.09, y + 0.13, 0.5, '#ffb050', 0.55);
  }
}
function tower(ctx, r, w, h, body, cap) {
  ctx.fillStyle = body; ctx.fillRect(-w / 2, 0, w, h);
  // battlements
  const n = Math.max(3, Math.round(w / 0.35));
  for (let i = 0; i < n; i += 2) ctx.fillRect(-w / 2 + (i / n) * w, h, w / n, 0.3);
  if (cap) { ctx.fillStyle = cap; poly(ctx, [[-w / 2 - 0.2, h + 0.3], [0, h + 0.3 + w * 1.1], [w / 2 + 0.2, h + 0.3]]); ctx.fill(); }
}
function ship(ctx, r, s, hull, sail, glow) {
  ctx.save(); ctx.scale(s, s);
  ctx.fillStyle = hull;
  poly(ctx, [[-2.4, 0.9], [-2.1, 0.1], [1.9, 0.1], [2.7, 1.1], [1.6, 0.85], [-1.8, 0.95]]); ctx.fill();
  ctx.fillRect(-2.5, 0.9, 1.0, 0.45); // stern castle
  const masts = [-1.0, 0.4, 1.5];
  ctx.strokeStyle = hull; ctx.lineWidth = 0.09;
  masts.forEach((mx, i) => {
    const mh = 3.2 - i * 0.5 + r() * 0.4;
    ctx.beginPath(); ctx.moveTo(mx, 0.8); ctx.lineTo(mx, 0.8 + mh); ctx.stroke();
    ctx.fillStyle = sail;
    for (let k = 0; k < 2; k++) {
      const y0 = 1.3 + k * mh * 0.42, sh = mh * 0.36, sw = 0.75 - k * 0.15;
      ctx.beginPath(); ctx.moveTo(mx - sw, y0 + sh); ctx.lineTo(mx + sw, y0 + sh);
      ctx.quadraticCurveTo(mx + sw * 1.15, y0 + sh * 0.4, mx + sw * 0.7, y0);
      // torn edge
      for (let t = 0; t < 5; t++) ctx.lineTo(mx + sw * 0.7 - (t + 1) * (sw * 1.4 / 5), y0 + (t % 2 ? 0.18 : 0) * (0.5 + r()));
      ctx.closePath(); ctx.fill();
    }
    ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(mx, 0.8 + mh); ctx.lineTo(mx + 0.9, 0.9); ctx.stroke(); ctx.lineWidth = 0.09;
  });
  // flag
  ctx.fillStyle = sail; poly(ctx, [[-1.0, 3.9], [-0.3, 3.75], [-0.55, 3.6], [-1.0, 3.55]]); ctx.fill();
  if (glow) { glowDot(glow, -2.0, 1.15, 0.6, '#ff8a3a', 0.8); glowDot(glow, 2.2, 1.0, 0.5, '#ff8a3a', 0.6); }
  ctx.restore();
}
function lattice(ctx, x0, w, h, color, lw, step) {
  ctx.strokeStyle = color; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0, h); ctx.moveTo(x0 + w, 0); ctx.lineTo(x0 + w, h); ctx.stroke();
  ctx.lineWidth = lw * 0.55; ctx.beginPath();
  for (let y = 0; y < h - 0.01; y += step) {
    ctx.moveTo(x0, y); ctx.lineTo(x0 + w, y + step); ctx.moveTo(x0 + w, y); ctx.lineTo(x0, y + step);
    ctx.moveTo(x0, y); ctx.lineTo(x0 + w, y);
  }
  ctx.stroke();
}
function rocket(ctx, r, s, body, dark, rust) {
  ctx.save(); ctx.scale(s, s);
  const h = 6;
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(-0.55, 0.6); ctx.lineTo(-0.55, h * 0.75);
  ctx.quadraticCurveTo(-0.5, h * 0.95, 0, h); ctx.quadraticCurveTo(0.5, h * 0.95, 0.55, h * 0.75); ctx.lineTo(0.55, 0.6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark; poly(ctx, [[-0.55, 0.6], [-1.0, 0], [-0.55, 1.6]]); ctx.fill(); poly(ctx, [[0.55, 0.6], [1.0, 0], [0.55, 1.6]]); ctx.fill();
  ctx.fillStyle = rust;
  for (let i = 0; i < 26; i++) ctx.fillRect(-0.5 + r() * 0.9, 0.7 + r() * (h * 0.8), 0.06 + r() * 0.12, 0.2 + r() * 0.6);
  ctx.fillStyle = dark; for (let i = 1; i < 5; i++) ctx.fillRect(-0.55, i * h * 0.17, 1.1, 0.05);
  ctx.restore();
}
function deadTree(ctx, r, h, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 0.14;
  const branch = (x, y, a, len, w, d) => {
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
    if (d > 0) { branch(x2, y2, a + 0.4 + r() * 0.3, len * 0.68, w * 0.65, d - 1); branch(x2, y2, a - 0.4 - r() * 0.3, len * 0.66, w * 0.65, d - 1); }
  };
  branch(0, 0, Math.PI / 2 + (r() - 0.5) * 0.2, h * 0.45, 0.16, 4);
}
function crystal(ctx, x, h, w, lean, c1, c2) {
  ctx.save(); ctx.translate(x, 0); ctx.rotate(lean);
  const g = ctx.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, c2); g.addColorStop(0.5, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g;
  poly(ctx, [[-w / 2, 0], [-w / 2, h * 0.8], [0, h], [w / 2, h * 0.8], [w / 2, 0]]); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; poly(ctx, [[-w * 0.1, 0.05], [-w * 0.1, h * 0.78], [0, h * 0.95], [w * 0.08, h * 0.78], [w * 0.08, 0.05]]); ctx.fill();
  ctx.restore();
}
function mushroom(ctx, r, h, capW, stem, cap, spot) {
  ctx.fillStyle = stem;
  ctx.beginPath(); ctx.moveTo(-0.08, 0); ctx.quadraticCurveTo(0.1, h * 0.5, -0.04, h); ctx.lineTo(0.08, h); ctx.quadraticCurveTo(0.24, h * 0.5, 0.1, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = cap;
  ctx.beginPath(); ctx.moveTo(-capW / 2, h - 0.05); ctx.quadraticCurveTo(0, h + capW * 0.65, capW / 2, h - 0.05); ctx.quadraticCurveTo(0, h + 0.08, -capW / 2, h - 0.05); ctx.fill();
  ctx.fillStyle = spot; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc((r() - 0.5) * capW * 0.6, h + 0.08 + r() * capW * 0.25, 0.03 + r() * 0.04, 0, 7); ctx.fill(); }
}
function floatIsland(ctx, r, w, depth, top, under, moss) {
  const pts = [[-w / 2, 0]];
  const n = 9;
  for (let i = 1; i < n; i++) {
    const t = i / n, x = -w / 2 + t * w;
    const d = Math.sin(t * Math.PI) * depth * (0.7 + r() * 0.5);
    pts.push([x + (r() - 0.5) * 0.3, -d]);
  }
  pts.push([w / 2, 0]);
  for (let i = 0; i < 6; i++) pts.push([w / 2 - (i / 6) * w, 0.12 + r() * 0.18]);
  const g = ctx.createLinearGradient(0, 0.2, 0, -depth);
  g.addColorStop(0, top); g.addColorStop(1, under);
  ctx.fillStyle = g; poly(ctx, pts); ctx.fill();
  ctx.fillStyle = moss; ctx.fillRect(-w / 2, 0.05, w, 0.12);
  return pts;
}
function vines(ctx, r, x0, w, len, color, glow, glowColor) {
  ctx.strokeStyle = color; ctx.lineWidth = 0.035;
  for (let i = 0; i < Math.round(w * 2.2); i++) {
    const x = x0 + r() * w, L = len * (0.3 + r());
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + (r() - 0.5) * 0.4, -L / 2, x + (r() - 0.5) * 0.3, -L); ctx.stroke();
    if (glow && r() < 0.5) glowDot(glow, x, -L, 0.18, glowColor, 0.9);
  }
}

// ---------- surface textures (ground + platforms) ----------
// Ground: a "top" band (the walkable surface, seen slightly from above) and a "front" face.
function surfaceSet(spec) {
  const r = rng(spec.seed || 7);
  const top = unitCanvas(4, 0.9, 128), front = unitCanvas(4, 5, 96);
  const ptop = unitCanvas(2, 0.36, 160), pfront = unitCanvas(2, 1.2, 128);
  spec.paintTop(top, r); spec.paintFront(front, r); spec.paintPlatTop(ptop, r); spec.paintPlatFront(pfront, r);
  return { top, front, ptop, pfront, floating: !!spec.floating };
}
function gradFill(L, y0, y1, c0, c1, x0 = 0, x1) {
  const g = L.ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); g.addColorStop(1, c1);
  L.ctx.fillStyle = g; L.ctx.fillRect(x0, Math.min(y0, y1), (x1 ?? L.W) - x0, Math.abs(y1 - y0));
}
function stoneBlocks(L, r, y0, y1, rowH, minW, maxW, base, mortar, var_) {
  const { ctx, W } = L;
  ctx.fillStyle = mortar; ctx.fillRect(0, y0, W, y1 - y0);
  for (let y = y1; y > y0; y -= rowH) {
    let x = -r() * maxW;
    while (x < W) {
      const w = minW + r() * (maxW - minW);
      const c = mix(base, var_, r());
      const yy = Math.max(y0, y - rowH);
      const draw = (xx) => { ctx.fillStyle = c; ctx.fillRect(xx + 0.03, yy + 0.03, w - 0.06, y - yy - 0.06);
        ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(xx + 0.03, y - 0.08, w - 0.06, 0.05);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(xx + 0.03, yy + 0.03, w - 0.06, 0.06); };
      draw(x); if (x + w > W) draw(x - W); if (x < 0) draw(x + W);
      x += w;
    }
  }
}
function planks(L, r, y0, y1, count, base, var_, gap) {
  const { ctx, W } = L; const h = (y1 - y0) / count;
  for (let i = 0; i < count; i++) {
    const y = y0 + i * h;
    ctx.fillStyle = mix(base, var_, r()); ctx.fillRect(0, y + gap / 2, W, h - gap);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, y, W, gap);
    let x = r() * 1.5;
    while (x < W) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x, y, 0.035, h); ctx.fillStyle = 'rgba(20,14,10,0.8)'; ctx.fillRect(x + 0.1, y + h / 2 - 0.02, 0.04, 0.04); x += 0.9 + r() * 1.3; }
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 0.01;
    for (let k = 0; k < 6; k++) { const yy = y + gap + r() * (h - gap * 2); ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy + (r() - 0.5) * 0.02); ctx.stroke(); }
  }
}
function cracks(L, r, n, y0, y1, color, lw) {
  const { ctx, W } = L; ctx.strokeStyle = color; ctx.lineWidth = lw;
  for (let i = 0; i < n; i++) {
    let x = r() * W, y = y0 + r() * (y1 - y0);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.5; y += (r() - 0.5) * 0.4; ctx.lineTo(x, Math.max(y0, Math.min(y1, y))); }
    ctx.stroke();
  }
}
// Jagged, transparent underside for floating ground.
function jaggedBottom(L, r, yCut, depth) {
  const { ctx, W } = L;
  ctx.save(); ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath(); ctx.moveTo(0, -1);
  const n = Math.round(W * 6);
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * W;
    const per = Math.sin((x / W) * Math.PI * 2 * 3) * 0.5 + Math.sin((x / W) * Math.PI * 2 * 7 + 1) * 0.3;
    ctx.lineTo(x, yCut + per * depth * 0.5 + (i % 2 ? -depth * 0.35 * r() : 0));
  }
  ctx.lineTo(W, -1); ctx.closePath(); ctx.fillStyle = '#000'; ctx.fill();
  ctx.restore();
}
function shadeTop(L, dark) { gradFill(L, L.H, L.H * 0.55, 'rgba(0,0,0,0)', 'rgba(0,0,0,0)'); gradFill(L, 0, L.H * 0.35, rgba('#000000', dark), 'rgba(0,0,0,0)'); }

const SURFACES = {
  harbor: {
    seed: 11,
    paintTop(L, r) { planks(L, r, 0, L.H, 3, '#6b5a4a', '#4a3e34', 0.04); gradFill(L, 0, L.H, 'rgba(30,40,50,0.15)', 'rgba(150,170,190,0.12)');
      speckle(L.ctx, r, 0, 0, L.W, L.H, 60, 'rgba(180,200,220,0.18)', 0.03); shadeTop(L, 0.5); },
    paintFront(L, r) { stoneBlocks(L, r, 0, L.H, 0.55, 0.6, 1.3, '#3a3f44', '#1c2024', '#2a2e33');
      gradFill(L, L.H, L.H - 0.25, 'rgba(0,0,0,0.6)', 'rgba(0,0,0,0)');
      gradFill(L, 0, 2.2, 'rgba(30,60,40,0.65)', 'rgba(30,60,40,0)'); // algae near the waterline
      speckle(L.ctx, r, 0, 0, L.W, 2, 80, 'rgba(60,110,70,0.5)', 0.05);
      // mooring rings
      const ctx = L.ctx; ctx.strokeStyle = '#5a4a30'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(1.3, L.H - 0.75, 0.13, 0, 7); ctx.stroke(); },
    paintPlatTop(L, r) { planks(L, r, 0, L.H, 2, '#7a654f', '#5a4a3a', 0.03); shadeTop(L, 0.4); },
    paintPlatFront(L, r) { const ctx = L.ctx; planks(L, r, 0, L.H, 3, '#5a4836', '#3e3226', 0.04);
      ctx.fillStyle = '#2a2018'; ctx.fillRect(0.1, 0, 0.14, L.H); ctx.fillRect(L.W - 0.24, 0, 0.14, L.H);
      ctx.fillStyle = '#6a6a6a'; [0.17, L.W - 0.17].forEach(x => { for (let y = 0.2; y < L.H; y += 0.35) { ctx.beginPath(); ctx.arc(x, y, 0.03, 0, 7); ctx.fill(); } }); },
  },
  wasteland: {
    seed: 23,
    paintTop(L, r) { gradFill(L, 0, L.H, '#8a7058', '#b8987a'); speckle(L.ctx, r, 0, 0, L.W, L.H, 400, 'rgba(60,40,25,0.25)', 0.025);
      cracks(L, r, 10, 0, L.H, 'rgba(40,25,15,0.6)', 0.015);
      const ctx = L.ctx; for (let i = 0; i < 14; i++) { const x = r() * L.W; ctx.strokeStyle = mix('#5a6a30', '#8a8040', r()); ctx.lineWidth = 0.015;
        for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(x, L.H * 0.5); ctx.lineTo(x + (r() - 0.5) * 0.15, L.H * 0.5 + 0.1 + r() * 0.15); ctx.stroke(); } }
      shadeTop(L, 0.45); },
    paintFront(L, r) { gradFill(L, 0, L.H, '#3a2c22', '#6a5442');
      stoneBlocks(L, r, L.H - 1.4, L.H, 0.7, 1.6, 2.4, '#7a6450', '#5a4636', '#6a5040');
      cracks(L, r, 14, 0, L.H, 'rgba(20,12,8,0.6)', 0.02);
      const ctx = L.ctx; ctx.strokeStyle = '#6a3a1e'; ctx.lineWidth = 0.035; // rebar
      for (let i = 0; i < 5; i++) { const x = r() * L.W, y = L.H - 1.5 - r() * 0.3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 0.6, y - 0.4 - r() * 0.4); ctx.stroke(); }
      for (let i = 0; i < 18; i++) { const x = r() * L.W; gradFill(L, L.H - 1.4, L.H - 2.4 - r(), 'rgba(120,60,20,0.35)', 'rgba(120,60,20,0)', x, x + 0.08); }
      speckle(ctx, r, 0, 0, L.W, L.H - 1.4, 300, 'rgba(0,0,0,0.25)', 0.04); gradFill(L, L.H, L.H - 0.2, 'rgba(0,0,0,0.5)', 'rgba(0,0,0,0)'); },
    paintPlatTop(L, r) { gradFill(L, 0, L.H, '#6a3a24', '#9a5a34'); speckle(L.ctx, r, 0, 0, L.W, L.H, 120, 'rgba(40,20,10,0.5)', 0.03); shadeTop(L, 0.4); },
    paintPlatFront(L, r) { const ctx = L.ctx; // rusted I-beam
      gradFill(L, 0, L.H, '#3a2216', '#7a4426'); ctx.fillStyle = '#8a5030'; ctx.fillRect(0, L.H - 0.18, L.W, 0.18); ctx.fillRect(0, 0, L.W, 0.18);
      ctx.fillStyle = 'rgba(20,10,5,0.5)'; ctx.fillRect(0, 0.18, L.W, 0.05);
      ctx.fillStyle = '#b07040'; for (let x = 0.15; x < L.W; x += 0.32) { ctx.beginPath(); ctx.arc(x, L.H - 0.09, 0.03, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x, 0.09, 0.03, 0, 7); ctx.fill(); }
      speckle(ctx, r, 0, 0, L.W, L.H, 160, 'rgba(160,80,30,0.35)', 0.04); },
  },
  cavern: {
    seed: 37,
    paintTop(L, r) { gradFill(L, 0, L.H, '#1c2630', '#2c3a44'); speckle(L.ctx, r, 0, 0, L.W, L.H, 260, 'rgba(90,200,190,0.18)', 0.025);
      const ctx = L.ctx; for (let i = 0; i < 30; i++) { ctx.fillStyle = mix('#2a6a5a', '#3a8a7a', r()); ctx.beginPath(); ctx.ellipse(r() * L.W, L.H * (0.35 + r() * 0.5), 0.12 + r() * 0.2, 0.03, 0, 0, 7); ctx.fill(); }
      shadeTop(L, 0.5); },
    paintFront(L, r) { stoneBlocks(L, r, 0, L.H, 0.8, 0.9, 1.8, '#1e262e', '#0c1014', '#141a20');
      const ctx = L.ctx; // glowing crystal veins
      for (let i = 0; i < 9; i++) { let x = r() * L.W, y = L.H - 0.4 - r() * 3.6; ctx.strokeStyle = r() < 0.5 ? 'rgba(90,240,230,0.75)' : 'rgba(190,120,255,0.7)'; ctx.lineWidth = 0.03;
        ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.3) * 0.4; y += (r() - 0.5) * 0.35; ctx.lineTo(x, y); } ctx.stroke(); }
      for (let i = 0; i < 7; i++) crystal(ctx, r() * L.W, 0.25 + r() * 0.35, 0.09, (r() - 0.5) * 0.8, '#8ff8ff', '#2a8aa0');
      gradFill(L, L.H, L.H - 0.3, 'rgba(0,0,0,0.6)', 'rgba(0,0,0,0)'); },
    paintPlatTop(L, r) { gradFill(L, 0, L.H, '#24303a', '#38505a'); speckle(L.ctx, r, 0, 0, L.W, L.H, 80, 'rgba(120,255,230,0.25)', 0.025); shadeTop(L, 0.45); },
    paintPlatFront(L, r) { const ctx = L.ctx; stoneBlocks(L, r, 0, L.H, 0.4, 0.5, 0.9, '#2a343e', '#141a20', '#1e262e');
      ctx.strokeStyle = 'rgba(120,250,240,0.8)'; ctx.lineWidth = 0.025; // carved rune line
      ctx.beginPath(); ctx.moveTo(0.1, L.H * 0.5); for (let x = 0.1; x < L.W - 0.1; x += 0.2) ctx.lineTo(x + 0.1, L.H * 0.5 + (Math.floor(x * 5) % 2 ? 0.08 : -0.08)); ctx.stroke(); },
  },
  orbit: {
    seed: 51, floating: true,
    paintTop(L, r) { gradFill(L, 0, L.H, '#4a4038', '#6e6254'); speckle(L.ctx, r, 0, 0, L.W, L.H, 500, 'rgba(20,15,10,0.35)', 0.025);
      const ctx = L.ctx; for (let i = 0; i < 10; i++) { const x = r() * L.W, y = L.H * (0.3 + r() * 0.5), rr = 0.05 + r() * 0.12;
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.35, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,220,170,0.25)'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.ellipse(x, y + 0.01, rr, rr * 0.35, 0, Math.PI, 7); ctx.stroke(); }
      shadeTop(L, 0.5); },
    paintFront(L, r) { const ctx = L.ctx; gradFill(L, 0, L.H, '#120e0c', '#4a3c30');
      for (let i = 0; i < 40; i++) { ctx.fillStyle = mix('#2a221c', '#5a4a3a', r()); poly(ctx, rockPts(r, r() * L.W, L.H - 0.3 - r() * 2.6, 0.3 + r() * 0.5, 0.2 + r() * 0.35, 8, 0.3)); ctx.fill(); }
      for (let i = 0; i < 26; i++) { const x = r() * L.W, y = L.H - 0.2 - r() * 2.5; ctx.fillStyle = 'rgba(255,160,80,0.35)'; ctx.fillRect(x, y, 0.25 + r() * 0.3, 0.025); } // sunlit edges
      gradFill(L, L.H, L.H - 0.25, 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
      jaggedBottom(L, r, 1.6, 1.4); },
    paintPlatTop(L, r) { gradFill(L, 0, L.H, '#544a40', '#7a6c5c'); speckle(L.ctx, r, 0, 0, L.W, L.H, 120, 'rgba(20,15,10,0.35)', 0.025); shadeTop(L, 0.45); },
    paintPlatFront(L, r) { const ctx = L.ctx; gradFill(L, 0, L.H, '#1a1410', '#4a3e32');
      for (let i = 0; i < 10; i++) { ctx.fillStyle = mix('#2a221c', '#5a4a3a', r()); poly(ctx, rockPts(r, r() * L.W, L.H - 0.2 - r() * 0.5, 0.2 + r() * 0.2, 0.12 + r() * 0.1, 7, 0.3)); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,170,90,0.4)'; ctx.fillRect(0, L.H - 0.06, L.W, 0.03);
      jaggedBottom(L, r, 0.45, 0.6); },
  },
  wreck: {
    seed: 67, floating: true,
    paintTop(L, r) { gradFill(L, 0, L.H, '#2a2236', '#3e3450'); speckle(L.ctx, r, 0, 0, L.W, L.H, 300, 'rgba(10,8,16,0.4)', 0.025);
      const ctx = L.ctx; for (let i = 0; i < 40; i++) { ctx.fillStyle = mix('#2a6a40', '#5adf8a', r() * 0.6); ctx.beginPath(); ctx.ellipse(r() * L.W, L.H * (0.3 + r() * 0.55), 0.08 + r() * 0.18, 0.025, 0, 0, 7); ctx.fill(); }
      speckle(ctx, r, 0, L.H * 0.3, L.W, L.H * 0.5, 40, 'rgba(140,255,190,0.6)', 0.02); shadeTop(L, 0.5); },
    paintFront(L, r) { const ctx = L.ctx; gradFill(L, 0, L.H, '#0c0a12', '#2e263a');
      for (let i = 0; i < 36; i++) { ctx.fillStyle = mix('#1a1622', '#3a3046', r()); poly(ctx, rockPts(r, r() * L.W, L.H - 0.3 - r() * 2.6, 0.3 + r() * 0.5, 0.2 + r() * 0.3, 8, 0.3)); ctx.fill(); }
      ctx.save(); ctx.translate(0, L.H - 0.1); vines(ctx, r, 0, L.W, 2.2, 'rgba(40,90,60,0.85)', ctx, '#7affb0'); ctx.restore();
      gradFill(L, L.H, L.H - 0.25, 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
      jaggedBottom(L, r, 1.4, 1.5); },
    paintPlatTop(L, r) { gradFill(L, 0, L.H, '#3a3a40', '#5a5a62'); const ctx = L.ctx; ctx.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = 0.5; x < L.W; x += 0.5) ctx.fillRect(x, 0, 0.02, L.H);
      speckle(ctx, r, 0, 0, L.W, L.H, 50, 'rgba(110,255,170,0.5)', 0.025); shadeTop(L, 0.45); },
    paintPlatFront(L, r) { const ctx = L.ctx; gradFill(L, 0, L.H, '#22222a', '#4a4a54'); // hull plating
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.02; for (let x = 0.5; x < L.W; x += 0.5) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, L.H); ctx.stroke(); }
      ctx.fillStyle = '#8a8a90'; for (let x = 0.08; x < L.W; x += 0.25) { ctx.beginPath(); ctx.arc(x, L.H - 0.1, 0.022, 0, 7); ctx.fill(); }
      ctx.save(); ctx.translate(0, L.H * 0.35); vines(ctx, r, 0, L.W, 0.6, 'rgba(50,120,70,0.9)', ctx, '#7affb0'); ctx.restore();
      speckle(ctx, r, 0, 0, L.W, L.H, 60, 'rgba(120,60,30,0.4)', 0.04); jaggedBottom(L, r, 0.3, 0.4); },
  },
  ruins: {
    seed: 83, floating: true,
    paintTop(L, r) { const ctx = L.ctx; gradFill(L, 0, L.H, '#2a2c2a', '#4a4c44');
      // worn cobbles
      for (let i = 0; i < 70; i++) { ctx.fillStyle = mix('#3a3c36', '#5c5e54', r()); ctx.beginPath(); ctx.ellipse(r() * L.W, L.H * (0.2 + r() * 0.6), 0.1 + r() * 0.12, 0.04 + r() * 0.03, 0, 0, 7); ctx.fill(); }
      for (let i = 0; i < 46; i++) { ctx.fillStyle = mix('#1e3a1c', '#3e6a2a', r()); ctx.beginPath(); ctx.ellipse(r() * L.W, L.H * (0.3 + r() * 0.6), 0.1 + r() * 0.22, 0.03, 0, 0, 7); ctx.fill(); } // moss
      speckle(ctx, r, 0, 0, L.W, L.H, 120, 'rgba(0,0,0,0.3)', 0.025); shadeTop(L, 0.5); },
    paintFront(L, r) { const ctx = L.ctx; stoneBlocks(L, r, 0, L.H, 0.55, 0.7, 1.4, '#2c2e2c', '#121412', '#1e201e');
      for (let i = 0; i < 6; i++) { const x = r() * L.W, y = L.H - 0.6 - r() * 3.4; ctx.save(); ctx.translate(x, y); ctx.strokeStyle = 'rgba(90,190,255,0.9)'; ctx.lineWidth = 0.035;
        ctx.beginPath(); ctx.moveTo(0, -0.18); ctx.lineTo(0, 0.18); ctx.moveTo(-0.1, 0.05); ctx.lineTo(0, 0.15); ctx.lineTo(0.1, 0.05); ctx.moveTo(-0.08, -0.08); ctx.lineTo(0.08, -0.02); ctx.stroke(); ctx.restore(); } // glowing runes
      ctx.save(); ctx.translate(0, L.H - 0.05); vines(ctx, r, 0, L.W, 2.4, 'rgba(30,70,30,0.9)', null); ctx.restore();
      gradFill(L, L.H, L.H - 0.3, 'rgba(0,0,0,0.6)', 'rgba(0,0,0,0)');
      jaggedBottom(L, r, 1.2, 1.4); },
    paintPlatTop(L, r) { const ctx = L.ctx; gradFill(L, 0, L.H, '#30322e', '#50524a');
      for (let i = 0; i < 26; i++) { ctx.fillStyle = mix('#203e1c', '#4a7a30', r()); ctx.beginPath(); ctx.ellipse(r() * L.W, L.H * (0.25 + r() * 0.6), 0.08 + r() * 0.18, 0.03, 0, 0, 7); ctx.fill(); }
      speckle(ctx, r, 0, 0, L.W, L.H, 60, 'rgba(0,0,0,0.3)', 0.025); shadeTop(L, 0.45); },
    paintPlatFront(L, r) { const ctx = L.ctx; stoneBlocks(L, r, 0.35, L.H, 0.28, 0.35, 0.7, '#34362f', '#141612', '#24261f');
      // a carved rune in the middle of every tile
      ctx.save(); ctx.translate(L.W * 0.5, L.H * 0.62); ctx.shadowColor = '#5ac8ff'; ctx.shadowBlur = 8; ctx.strokeStyle = 'rgba(110,200,255,0.95)'; ctx.lineWidth = 0.03;
      ctx.beginPath(); ctx.moveTo(0, -0.14); ctx.lineTo(0, 0.14); ctx.moveTo(-0.09, 0.02); ctx.lineTo(0, 0.12); ctx.lineTo(0.09, 0.02); ctx.moveTo(-0.07, -0.06); ctx.lineTo(0.07, -0.06); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.translate(0, L.H * 0.4); vines(ctx, r, 0, L.W, 0.75, 'rgba(36,80,32,0.95)', null); ctx.restore();
      // a rusty chain hanging off one end
      ctx.strokeStyle = '#3a3630'; ctx.lineWidth = 0.02; for (let y = 0.4; y > 0.0; y -= 0.07) { ctx.beginPath(); ctx.ellipse(0.25, y, 0.025, 0.04, 0, 0, 7); ctx.stroke(); }
      speckle(ctx, r, 0, 0, L.W, L.H, 50, 'rgba(0,0,0,0.35)', 0.04); jaggedBottom(L, r, 0.32, 0.38); },
  },
};

// ---------- themes ----------
// layer: p = horizontal parallax (0 = fixed to screen, 1 = moves with the world), H/tileW in world units,
// baseY = world y of the layer bottom at the reference camera height.
const THEMES = {
  ruins: {
    clear: 0x120c14,
    sky: [[0, '#1a0c10'], [0.55, '#3a1418'], [1, '#2a2440']],
    matte: { url: './assets/bg/scenes/ruins.jpg', align: 0.45, tint: 0xe8e0e8 },
    haze: { color: '#24304a', y0: -1.5, y1: 3.5, a: 0.75 },
    grade: 'rgba(160,40,40,0.08)',
    layers: [
      { name: 'mid', p: 0.4, H: 9, tileW: 40, ppu: 50, baseY: -1.4, z: -40, glow: { speed: 1.6, amt: 0.45 }, draw(L, r, G) {
        // broken colonnades and floating ruin chunks in silhouette, with blue rune lights
        for (let i = 0; i < 9; i++) { const x = r() * L.W, h = 2 + r() * 3.5, w = 0.35 + r() * 0.3; each(L, x, w, c => { c.translate(0, 0.9); c.fillStyle = '#141a24'; c.fillRect(-w / 2, 0, w, h); c.fillRect(-w * 0.8, h, w * 1.6, 0.2); c.fillRect(-w * 0.8, 0, w * 1.6, 0.25); });
          G.ctx.save(); G.ctx.translate(x, 1.5 + r() * 2); glowDot(G.ctx, 0, 0, 0.35, '#5ac8ff', 0.8); G.ctx.restore(); }
        for (let i = 0; i < 5; i++) { const x = r() * L.W, y = 3.5 + r() * 3.5, w = 1 + r() * 2; each(L, x, w, c => { c.translate(0, y); floatIsland(c, r, w, w * 0.6, '#1a202a', '#0c0e14', '#24402a'); vines(c, r, -w / 2, w, 0.9, 'rgba(30,60,36,0.85)', null); });
          G.ctx.save(); G.ctx.translate(x, y - 0.25); glowDot(G.ctx, 0, 0, w * 0.35, '#5ac8ff', 0.6); G.ctx.restore(); }
        fillRidge(L, 0.9, 0.4, 5, '#0e121a');
      } },
    ],
    fore: { p: 1.35, H: 2.6, tileW: 30, ppu: 60, draw(L, r) {
      // dark rubble, broken column stumps and hanging roots in the foreground
      for (let i = 0; i < 6; i++) { const x = r() * L.W; each(L, x, 1, c => { c.fillStyle = '#07080b'; poly(c, rockPts(r, 0, 0.15, 0.5 + r() * 0.7, 0.3 + r() * 0.4, 9, 0.3)); c.fill(); }); }
      for (let i = 0; i < 3; i++) { const x = 4 + i * 10 + r() * 3, h = 0.8 + r() * 1.2; each(L, x, 0.5, c => { c.fillStyle = '#08090c'; c.fillRect(-0.28, 0, 0.56, h); poly(c, [[-0.3, h], [-0.1, h + 0.25], [0.12, h + 0.05], [0.3, h + 0.3], [0.3, h]]); c.fill(); }); }
    } },
    particles: [{ type: 'ember', n: 45, color: 0xff7a30, opacity: 0.85, size: 3, vx: 0.3, vy: 0.9 }, { type: 'firefly', n: 30, color: 0x6ac8ff, opacity: 0.8, size: 4, vx: 0.15, vy: 0.2 }],
    ground: 'ruins', lights: { amb: 0xb0a8c8, ambI: 0.75, dir: 0xffb090, dirI: 0.95 },
  },
  harbor: {
    clear: 0x1a2228,
    sky: [[0, '#0e1418'], [0.55, '#2c3840'], [1, '#56646a']],
    matte: { url: './assets/bg/scenes/harbor.jpg', align: 0.15, tint: 0xb8c4cc },
    haze: { color: '#3a464e', y0: -1, y1: 6.5, a: 0.85 },
    grade: 'rgba(40,70,90,0.18)',
    lightning: true,
    layers: [
      { name: 'far', p: 0.16, H: 9, tileW: 52, ppu: 40, baseY: -1.5, z: -60, draw(L, r, G) {
        const ctx = L.ctx;
        fillRidge(L, 3.2, 1.6, 3, '#38444c');
        for (let i = 0; i < 7; i++) { const x = r() * L.W, h = 2 + r() * 3.5, w = 0.6 + r() * 0.8; each(L, x, 1, c => { c.translate(0, ridgeY(x, L.W, 3.2, 1.6, 3) - 0.6); tower(c, r, w, h, '#2e383f', r() < 0.5 ? '#283036' : null); }); }
        for (let i = 0; i < 12; i++) { const x = r() * L.W; each(L, x, 3, c => { c.translate(0, 1.15); ship(c, r, 0.45 + r() * 0.25, '#222a30', '#2c353c', null); }); }
        gradFill(L, 0, 1.3, '#2a353c', '#3c4a52');
        ctx.strokeStyle = 'rgba(200,220,230,0.25)'; ctx.lineWidth = 0.03;
        for (let i = 0; i < 90; i++) { const x = r() * L.W, y = 0.1 + r() * 1.1, w = 0.3 + r() * 0.9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke(); }
      } },
      { name: 'mid', p: 0.42, H: 8, tileW: 40, ppu: 56, baseY: -1.2, z: -40, glow: { speed: 7, amt: 0.35 }, draw(L, r, G) {
        const ctx = L.ctx;
        // stone quay wall + town
        for (let i = 0; i < 14; i++) { const x = (i / 14) * L.W + r() * 1.5, w = 1.2 + r() * 1.5, h = 1.6 + r() * 2.6;
          each(L, x, w, c => { c.translate(0, 1.3); building(c, r, w, h, '#1e252b', '#161b20', '#e8a050', null); }); }
        for (let i = 0; i < 14; i++) { const x = (i / 14) * L.W + 0.5; G.ctx.save(); G.ctx.translate(x, 2.2 + r() * 2); glowDot(G.ctx, 0, 0, 0.6, '#ffa040', 0.5); G.ctx.restore(); }
        ctx.fillStyle = '#171c21'; ctx.fillRect(0, 0, L.W, 1.4);
        stoneBlocks({ ctx, W: L.W }, r, 0.6, 1.4, 0.4, 0.8, 1.6, '#262d33', '#14181c', '#1c2227');
        // docked longships, cranes, braziers
        for (let i = 0; i < 4; i++) { const x = 4 + i * 10 + r() * 3; each(L, x, 3, c => { c.translate(0, 0.4); ship(c, r, 0.75, '#121619', '#1c2226', null); }); }
        for (let i = 0; i < 3; i++) { const x = 8 + i * 13; each(L, x, 2, c => { c.strokeStyle = '#141a1e'; c.lineWidth = 0.18; c.beginPath(); c.moveTo(0, 1.4); c.lineTo(0, 5); c.lineTo(2.2, 4.4); c.stroke(); c.lineWidth = 0.04; c.beginPath(); c.moveTo(2.1, 4.4); c.lineTo(2.1, 2.4); c.stroke(); c.fillStyle = '#141a1e'; c.fillRect(1.9, 2.0, 0.4, 0.4); }); }
        for (let i = 0; i < 6; i++) { const x = r() * L.W; each(L, x, 0.5, c => { c.fillStyle = '#101418'; c.fillRect(-0.06, 1.4, 0.12, 0.9); poly(c, [[-0.25, 2.3], [0.25, 2.3], [0.15, 2.05], [-0.15, 2.05]]); c.fill(); });
          G.ctx.save(); G.ctx.translate(x, 2.45); glowDot(G.ctx, 0, 0, 0.9, '#ff7a2a', 0.9); glowDot(G.ctx, 0, 0, 0.3, '#ffd080', 1); G.ctx.restore(); }
        // big chains running from the cliffs
        ctx.strokeStyle = '#0e1215'; ctx.lineWidth = 0.08;
        for (let i = 0; i < 2; i++) { const x0 = 6 + i * 20; ctx.beginPath(); ctx.moveTo(x0, 7.5); ctx.quadraticCurveTo(x0 + 3, 3, x0 + 6, 1.4); ctx.stroke(); }
      } },
      { name: 'waves', p: 0.6, H: 1.1, tileW: 18, ppu: 64, baseY: -0.9, z: -20, scroll: 0.015, draw(L, r) {
        gradFill(L, 0, L.H, '#0e1418', '#2a3a44');
        const ctx = L.ctx; for (let i = 0; i < 70; i++) { const x = r() * L.W, y = 0.2 + r() * 0.8, w = 0.2 + r() * 0.7;
          ctx.strokeStyle = `rgba(200,225,235,${0.15 + r() * 0.35})`; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w / 2, y + 0.06, x + w, y); ctx.stroke(); }
      } },
    ],
    fore: { p: 1.35, H: 2.4, tileW: 30, ppu: 64, draw(L, r) {
      const ctx = L.ctx;
      // mooring bollards with rope, a lantern post, and stacked barrels, in deep silhouette with a cold rim light
      const rim = 'rgba(150,180,200,0.35)';
      for (let i = 0; i < 3; i++) { const x = 3 + i * 10 + r() * 3; each(L, x, 0.6, c => {
        c.fillStyle = '#0a0d10'; c.beginPath(); c.moveTo(-0.22, 0); c.lineTo(-0.18, 0.55); c.quadraticCurveTo(0, 0.72, 0.18, 0.55); c.lineTo(0.22, 0); c.fill();
        c.fillRect(-0.28, 0.5, 0.56, 0.08); c.fillStyle = rim; c.fillRect(-0.16, 0.12, 0.03, 0.38);
        c.strokeStyle = '#1a1610'; c.lineWidth = 0.05; c.beginPath(); c.moveTo(0.1, 0.4); c.quadraticCurveTo(1.2, 0.05, 2.2, 0.0); c.stroke(); }); }
      for (let i = 0; i < 2; i++) { const x = 8 + i * 14; each(L, x, 0.8, c => {
        for (let k = 0; k < 3; k++) { const bx = (k - 1) * 0.42, by = k === 1 ? 0 : 0; c.fillStyle = '#0b0e10'; c.beginPath(); c.ellipse(bx, by + 0.3, 0.2, 0.3, 0, 0, 7); c.fill(); c.fillStyle = rim; c.fillRect(bx - 0.17, by + 0.12, 0.025, 0.36); }
        c.fillStyle = '#0b0e10'; c.beginPath(); c.ellipse(0, 0.85, 0.2, 0.28, 0, 0, 7); c.fill(); }); }
    } },
    particles: [{ type: 'rain', n: 260, color: 0xb8c8d4, opacity: 0.35, vx: -3, vy: -22 }],
    ground: 'harbor', lights: { amb: 0x8fa0b0, ambI: 0.7, dir: 0xc8d8e8, dirI: 0.9 },
  },
  wasteland: {
    clear: 0x2a2030,
    sky: [[0, '#2e3a5c'], [0.45, '#8a6a78'], [0.75, '#e8986a'], [1, '#ffd29a']],
    sun: { x: 0.78, y: 0.36, r: 0.06, color: '#fff0c0' },
    matte: { url: './assets/bg/scenes/wasteland.jpg', align: 0.55, tint: 0xf0dccc },
    haze: { color: '#d89a74', y0: -1, y1: 5.5, a: 0.8 },
    grade: 'rgba(255,140,60,0.10)',
    layers: [
      { name: 'far', p: 0.14, H: 7, tileW: 56, ppu: 40, baseY: -1.4, z: -60, draw(L, r) {
        fillRidge(L, 1.6, 0.4, 5, '#9a7070');
        for (let i = 0; i < 40; i++) { const x = r() * L.W, w = 0.4 + r() * 1.2, h = 0.6 + r() * 2.4; each(L, x, w, c => { c.translate(0, 1.2); c.fillStyle = '#8a6468'; c.fillRect(-w / 2, 0, w, h);
          if (r() < 0.4) { c.fillStyle = '#9a7070'; c.fillRect(-w / 2 + w * 0.3, h, w * 0.2, 0.4 + r() * 0.6); } }); }
        for (let i = 0; i < 5; i++) { const x = r() * L.W; each(L, x, 1, c => { c.translate(0, 1.2); lattice(c, -0.25, 0.5, 3.4 + r() * 1.5, '#7a5a60', 0.06, 0.4); }); }
      } },
      { name: 'mid', p: 0.4, H: 9, tileW: 44, ppu: 52, baseY: -1.0, z: -40, glow: { speed: 2, amt: 0.25 }, draw(L, r, G) {
        const ctx = L.ctx;
        fillRidge(L, 0.9, 0.25, 9, '#5a3e3c');
        // launch gantries and rusted rockets
        for (let i = 0; i < 3; i++) { const x = 6 + i * 15 + r() * 3; each(L, x, 4, c => {
          c.translate(0, 0.8);
          lattice(c, -2.2, 1.0, 7.2, '#3a2626', 0.1, 0.55);
          for (let k = 0; k < 4; k++) { c.fillStyle = '#3a2626'; c.fillRect(-2.4, 1.5 + k * 1.6, 2.0, 0.1); }
          rocket(c, r, 0.95, '#4a3434', '#2e1e1e', 'rgba(120,50,20,0.55)');
          c.strokeStyle = 'rgba(60,40,40,0.8)'; c.lineWidth = 0.02; for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(-1.2, 2 + k * 0.6); c.quadraticCurveTo(-0.7, 1.6 + k * 0.6, -0.4, 2.4 + k * 0.5); c.stroke(); } // cobwebs
          c.fillStyle = '#2e1e1e'; c.fillRect(-3, 0, 6, 0.5);
        }); G.ctx.save(); G.ctx.translate(x - 1.7, 7.9); glowDot(G.ctx, 0, 0, 0.35, '#ff3020', 1); G.ctx.restore(); }
        // power poles with sagging wires
        const poles = []; for (let x = 1; x < L.W; x += 5.5) poles.push(x);
        poles.forEach(x => each(L, x, 0.6, c => { c.fillStyle = '#3a2828'; c.fillRect(-0.06, 0, 0.12, 3.6); c.fillRect(-0.5, 3.3, 1.0, 0.08); }));
        ctx.strokeStyle = 'rgba(40,26,26,0.9)'; ctx.lineWidth = 0.025;
        for (let k = 0; k < poles.length; k++) { const a = poles[k], b = k + 1 < poles.length ? poles[k + 1] : poles[0] + L.W;
          [-0.45, 0.45].forEach(o => { ctx.beginPath(); ctx.moveTo(a + o, 3.35); ctx.quadraticCurveTo((a + b) / 2, 2.6, b + o, 3.35); ctx.stroke(); }); }
        for (let i = 0; i < 6; i++) { const x = r() * L.W; each(L, x, 1.5, c => deadTree(c, r, 3 + r() * 1.5, '#3a2a28')); }
      } },
    ],
    fore: { p: 1.3, H: 2.2, tileW: 30, ppu: 64, draw(L, r) {
      for (let i = 0; i < 26; i++) { const x = r() * L.W; each(L, x, 0.4, c => { c.strokeStyle = mix('#2a1c14', '#3a2a18', r()); c.lineWidth = 0.035;
        for (let k = 0; k < 7; k++) { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo((r() - 0.5) * 0.4, 0.4, (r() - 0.5) * 0.7, 0.5 + r() * 0.7); c.stroke(); } }); }
      for (let i = 0; i < 3; i++) { const x = r() * L.W; each(L, x, 1.5, c => { c.fillStyle = '#140c08'; c.fillRect(-1.2, 0, 0.08, 1.1); c.fillRect(1.2, 0, 0.08, 0.9);
        c.strokeStyle = '#140c08'; c.lineWidth = 0.025; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-1.2, 0.35 + k * 0.28); c.lineTo(1.2, 0.3 + k * 0.25 - (k === 1 ? 0.2 : 0)); c.stroke(); } }); }
    } },
    particles: [{ type: 'dust', n: 90, color: 0xffd8a8, opacity: 0.45, size: 3, vx: 0.8, vy: 0.1 }],
    ground: 'wasteland', lights: { amb: 0xffd0b0, ambI: 0.85, dir: 0xffb070, dirI: 1.1 },
  },
  cavern: {
    clear: 0x070c12,
    sky: [[0, '#04070c'], [0.5, '#0c1a26'], [1, '#18303c']],
    matte: { url: './assets/bg/scenes/cavern.jpg', align: 0.4, tint: 0xc8d8e8 },
    haze: { color: '#12303a', y0: -1, y1: 5, a: 0.75 },
    grade: 'rgba(40,120,160,0.12)',
    layers: [
      { name: 'far', p: 0.15, H: 9, tileW: 50, ppu: 40, baseY: -1.6, z: -60, glow: { speed: 1.3, amt: 0.3 }, draw(L, r, G) {
        // aqueduct bridges and spires across the chasm
        fillRidge(L, 1.4, 0.5, 4, '#16303a');
        for (let i = 0; i < 6; i++) { const x = r() * L.W, h = 3 + r() * 3; each(L, x, 1, c => { c.translate(0, 1.2); c.fillStyle = '#183440'; poly(c, [[-0.5, 0], [-0.3, h * 0.7], [0, h], [0.3, h * 0.7], [0.5, 0]]); c.fill(); }); }
        for (let b = 0; b < 2; b++) { const y = 2.6 + b * 1.4, col = b ? '#1c3a46' : '#163240'; const ctx = L.ctx;
          ctx.fillStyle = col; ctx.fillRect(0, y, L.W, 0.35);
          for (let x = 0; x < L.W; x += 1.25) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 1.3 - b * 0.2); ctx.lineTo(x + 0.2, y - 1.3 - b * 0.2); ctx.arc(x + 0.625, y - 1.3 - b * 0.2, 0.425, Math.PI, 0, true); ctx.lineTo(x + 1.25, y - 1.3 - b * 0.2); ctx.lineTo(x + 1.25, y); ctx.fill(); } }
        for (let i = 0; i < 30; i++) { const x = r() * L.W, y = 1.5 + r() * 4; glowDot(G.ctx, x, y, 0.35, '#ffb060', 0.6); }
        for (let i = 0; i < 40; i++) glowDot(G.ctx, r() * L.W, 1 + r() * 7, 0.2, r() < 0.5 ? '#60f0e0' : '#b080ff', 0.7);
      } },
      { name: 'mid', p: 0.42, H: 9, tileW: 38, ppu: 52, baseY: -1.1, z: -40, glow: { speed: 2.4, amt: 0.35 }, draw(L, r, G) {
        const ctx = L.ctx;
        fillRidge(L, 1.1, 0.5, 8, '#0e1c24');
        // rock pillars with waterfalls
        const falls = [5, 17, 29];
        falls.forEach(x => each(L, x, 2, c => { c.fillStyle = '#0c1820'; poly(c, [[-1.6, 0], [-1.3, 5.5], [-0.6, 6.2], [0.7, 6.0], [1.4, 5.0], [1.7, 0]]); c.fill(); }));
        // mushrooms & crystals
        for (let i = 0; i < 16; i++) { const x = r() * L.W, h = 0.8 + r() * 1.6, cw = 0.8 + r() * 1.2, col = r() < 0.6 ? '#7a4ab8' : '#3a9ab0';
          each(L, x, cw, c => { c.translate(0, ridgeY(x, L.W, 1.1, 0.5, 8) - 0.1); mushroom(c, r, h, cw, '#1a2a34', col, '#c0f0ff'); });
          G.ctx.save(); G.ctx.translate(x, ridgeY(x, L.W, 1.1, 0.5, 8) + h + 0.1); glowDot(G.ctx, 0, 0, cw * 0.9, col === '#7a4ab8' ? '#b080ff' : '#60e0f0', 0.55); G.ctx.restore(); }
        for (let i = 0; i < 10; i++) { const x = r() * L.W; each(L, x, 1, c => { c.translate(0, ridgeY(x, L.W, 1.1, 0.5, 8) - 0.1);
          for (let k = 0; k < 5; k++) crystal(c, (r() - 0.5) * 0.8, 0.5 + r() * 1.1, 0.18 + r() * 0.12, (r() - 0.5) * 0.9, '#9ff8ff', '#2a7a98'); });
          G.ctx.save(); G.ctx.translate(x, ridgeY(x, L.W, 1.1, 0.5, 8) + 0.6); glowDot(G.ctx, 0, 0, 1.3, '#60f0f0', 0.6); G.ctx.restore(); }
      } },
      { name: 'falls', p: 0.42, H: 9, tileW: 38, ppu: 52, baseY: -1.1, z: -39, scrollY: -0.25, draw(L, r) {
        const ctx = L.ctx; [5, 17, 29].forEach(x => each(L, x, 1, c => {
          for (let k = 0; k < 14; k++) { const xx = -0.45 + r() * 0.9; c.strokeStyle = `rgba(190,240,255,${0.12 + r() * 0.3})`; c.lineWidth = 0.04 + r() * 0.08;
            c.beginPath(); c.moveTo(xx, 0); c.lineTo(xx, L.H); c.stroke(); }
          for (let k = 0; k < 40; k++) { c.fillStyle = 'rgba(230,255,255,0.35)'; c.fillRect(-0.45 + r() * 0.9, r() * L.H, 0.05, 0.25); }
        }));
      } },
    ],
    top: { p: 0.75, H: 3.2, tileW: 34, ppu: 56, draw(L, r) { // stalactites hanging into view
      const ctx = L.ctx; ctx.fillStyle = '#05080c'; ctx.fillRect(0, L.H - 0.6, L.W, 0.6);
      for (let i = 0; i < 70; i++) { const x = r() * L.W, w = 0.15 + r() * 0.6, h = 0.4 + r() * 2.2; each(L, x, w, c => { c.fillStyle = mix('#05080c', '#0e1820', r() * 0.6); poly(c, [[-w, L.H - 0.5], [0, L.H - 0.5 - h], [w, L.H - 0.5]]); c.fill(); }); }
      for (let i = 0; i < 10; i++) { const x = r() * L.W; each(L, x, 0.5, c => { c.translate(0, L.H - 0.55); c.scale(1, -1); for (let k = 0; k < 3; k++) crystal(c, (r() - 0.5) * 0.4, 0.3 + r() * 0.5, 0.12, (r() - 0.5) * 0.7, '#9ff8ff', '#2a7a98'); }); }
    } },
    fore: { p: 1.3, H: 2.2, tileW: 28, ppu: 64, draw(L, r) {
      for (let i = 0; i < 8; i++) { const x = r() * L.W; each(L, x, 1, c => { c.fillStyle = '#04070a'; poly(c, rockPts(r, 0, 0, 0.6 + r() * 0.8, 0.4 + r() * 0.6, 9, 0.3)); c.fill();
        for (let k = 0; k < 3; k++) crystal(c, (r() - 0.5) * 0.8, 0.4 + r() * 0.6, 0.14, (r() - 0.5) * 0.8, '#5fd8e8', '#0a3040'); }); }
      for (let i = 0; i < 6; i++) { const x = r() * L.W; each(L, x, 0.6, c => mushroom(c, r, 0.5 + r() * 0.5, 0.5 + r() * 0.4, '#05080b', '#2a1a40', '#9070ff')); }
    } },
    particles: [{ type: 'firefly', n: 70, color: 0x80fff0, opacity: 0.9, size: 5, vx: 0.2, vy: 0.25 }, { type: 'firefly', n: 30, color: 0xc49aff, opacity: 0.8, size: 4, vx: -0.2, vy: 0.2 }],
    ground: 'cavern', lights: { amb: 0x8ac0d8, ambI: 0.7, dir: 0x9ae8ff, dirI: 0.8 },
  },
  orbit: {
    clear: 0x04050a,
    sky: [[0, '#020308'], [1, '#0a0c18']],
    stars: true,
    matte: { url: './assets/bg/scenes/orbit.jpg', align: 0.45, tint: 0xffffff },
    haze: null,
    grade: 'rgba(255,160,60,0.06)',
    layers: [
      { name: 'far', p: 0.1, H: 10, tileW: 60, ppu: 34, baseY: -2.5, z: -60, draw(L, r) {
        const ctx = L.ctx; // thin distant asteroid belt
        for (let i = 0; i < 260; i++) { const x = r() * L.W, y = 3 + Math.sin((x / L.W) * Math.PI * 4) * 0.8 + (r() - 0.5) * 1.6, s = 0.03 + r() * 0.12;
          ctx.fillStyle = mix('#3a3030', '#8a6a50', r()); ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill(); }
      } },
      { name: 'mid', p: 0.3, H: 10, tileW: 46, ppu: 44, baseY: -2.2, z: -45, draw(L, r) {
        const ctx = L.ctx;
        for (let i = 0; i < 16; i++) { const x = r() * L.W, y = 1 + r() * 8, rx = 0.3 + r() * 1.4, ry = rx * (0.6 + r() * 0.3);
          each(L, x, rx * 1.3, c => { const pts = rockPts(r, 0, y, rx, ry, 12, 0.25); c.fillStyle = mix('#14100e', '#2a221c', r()); poly(c, pts); c.fill();
            c.save(); poly(c, pts); c.clip(); const g = c.createLinearGradient(rx, y, -rx * 0.2, y); g.addColorStop(0, 'rgba(255,170,90,0.55)'); g.addColorStop(1, 'rgba(255,170,90,0)'); c.fillStyle = g; c.fillRect(-rx * 2, y - ry * 2, rx * 4, ry * 4);
            for (let k = 0; k < 4; k++) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc((r() - 0.5) * rx, y + (r() - 0.5) * ry, rx * 0.15, 0, 7); c.fill(); } c.restore(); }); }
      } },
      { name: 'near', p: 0.6, H: 9, tileW: 36, ppu: 56, baseY: -2.6, z: -25, draw(L, r) {
        for (let i = 0; i < 5; i++) { const x = r() * L.W, y = 1.5 + r() * 2; each(L, x, 3, c => { c.translate(0, y);
          floatIsland(c, r, 2.4 + r() * 2.5, 1.6 + r(), '#3a302a', '#0e0a08', '#5a4a3a'); }); }
      } },
    ],
    fore: { p: 1.4, H: 3.0, tileW: 34, ppu: 56, draw(L, r) {
      for (let i = 0; i < 4; i++) { const x = r() * L.W, y = 0.3 + r() * 0.8; each(L, x, 1, c => { c.fillStyle = '#030305'; poly(c, rockPts(r, 0, y, 0.3 + r() * 0.5, 0.25 + r() * 0.3, 9, 0.35)); c.fill(); }); }
    } },
    particles: [{ type: 'drift', n: 60, color: 0xc0a080, opacity: 0.55, size: 3, vx: -0.4, vy: 0.05 }],
    ground: 'orbit', lights: { amb: 0xa0a0b8, ambI: 0.6, dir: 0xffc080, dirI: 1.3 },
  },
  wreck: {
    clear: 0x07050c,
    sky: [[0, '#05040a'], [0.6, '#140e22'], [1, '#22183a']],
    stars: true,
    matte: { url: './assets/bg/scenes/wreck.jpg', align: 0.5, tint: 0xe0d8f0 },
    haze: { color: '#1e1630', y0: -3, y1: 2.5, a: 0.7 },
    grade: 'rgba(120,60,200,0.10)',
    layers: [
      { name: 'far', p: 0.14, H: 10, tileW: 56, ppu: 36, baseY: -2.4, z: -60, glow: { speed: 1.6, amt: 0.35 }, draw(L, r, G) {
        for (let i = 0; i < 9; i++) { const x = r() * L.W, y = 2 + r() * 5, w = 1 + r() * 2.2; each(L, x, w, c => { c.translate(0, y); floatIsland(c, r, w, w * 0.8, '#2a2238', '#120e1c', '#2a5a40'); });
          G.ctx.save(); G.ctx.translate(x, y - 0.2); glowDot(G.ctx, 0, 0, w * 0.5, '#60ffa0', 0.5); G.ctx.restore(); }
        // broken ring station
        each(L, 30, 3, c => { c.translate(0, 7); c.strokeStyle = '#1c1828'; c.lineWidth = 0.22; c.beginPath(); c.arc(0, 0, 1.6, 0.4, 5.2); c.stroke(); c.lineWidth = 0.08; for (let k = 0; k < 6; k++) { const a = k * 1.05; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 1.6, Math.sin(a) * 1.6); c.stroke(); } });
      } },
      { name: 'mid', p: 0.38, H: 10, tileW: 44, ppu: 46, baseY: -2.2, z: -42, glow: { speed: 2.2, amt: 0.4 }, draw(L, r, G) {
        // the shipwreck island and hull fragments
        each(L, 14, 6, c => { c.translate(0, 3.2); floatIsland(c, r, 9, 3.2, '#2a2236', '#0c0a12', '#2a6a44');
          c.save(); c.rotate(0.12); c.fillStyle = '#2a2026';
          c.beginPath(); c.moveTo(-3.8, 0.3); c.quadraticCurveTo(-1, -0.3, 3.4, 0.4); c.lineTo(4.4, 2.2); c.quadraticCurveTo(0, 1.7, -3.2, 2.0); c.closePath(); c.fill();
          c.fillStyle = '#1a1418'; for (let k = 0; k < 9; k++) c.fillRect(-3 + k * 0.75, 0.3, 0.12, 1.5 + (k % 3) * 0.2); // ribs
          c.strokeStyle = '#1a1418'; c.lineWidth = 0.1; c.beginPath(); c.moveTo(-0.5, 1.9); c.lineTo(-0.2, 4.3); c.stroke(); c.beginPath(); c.moveTo(1.4, 1.9); c.lineTo(2.2, 3.4); c.stroke();
          c.restore(); vines(c, r, -4, 8, 2.4, 'rgba(40,110,70,0.8)', null);
        });
        for (let i = 0; i < 26; i++) glowDot(G.ctx, 10 + r() * 8, 2.8 + r() * 2.2, 0.3, '#70ffb0', 0.85);
        for (let i = 0; i < 4; i++) { const x = 26 + i * 4.5 + r() * 2, y = 2 + r() * 5, w = 1.5 + r() * 2.5;
          each(L, x, w, c => { c.translate(0, y); floatIsland(c, r, w, w * 0.7, '#241e30', '#0c0a12', '#2a6040'); vines(c, r, -w / 2, w, 1.2, 'rgba(40,110,70,0.8)', G.ctx, '#7affb0'); }); }
        for (let i = 0; i < 6; i++) { const x = r() * L.W, y = 3 + r() * 6; each(L, x, 1, c => { c.translate(0, y); c.rotate(r() * 6); c.fillStyle = '#18141e'; c.fillRect(-0.6, -0.15, 1.2, 0.3); c.fillStyle = '#221c28'; c.fillRect(-0.5, 0.15, 0.7, 0.12); }); }
      } },
    ],
    fore: { p: 1.4, H: 3.2, tileW: 32, ppu: 56, draw(L, r) {
      // tumbling rock chunks drifting past the lens, with faint green moss light
      for (let i = 0; i < 5; i++) { const x = r() * L.W, y = 0.2 + r() * 0.9, rx = 0.3 + r() * 0.45; each(L, x, rx * 1.4, c => {
        const pts = rockPts(r, 0, y, rx, rx * 0.7, 10, 0.3); c.fillStyle = '#06050a'; poly(c, pts); c.fill();
        c.save(); poly(c, pts); c.clip(); c.fillStyle = 'rgba(90,255,150,0.18)'; c.fillRect(-rx, y + rx * 0.35, rx * 2, 0.08); c.restore(); }); }
    } },
    particles: [{ type: 'spore', n: 55, color: 0x80ffb0, opacity: 0.6, size: 3, vx: 0.1, vy: 0.5 }, { type: 'ember', n: 40, color: 0xff8a40, opacity: 0.8, size: 3, vx: 0.2, vy: 0.9 }],
    ground: 'wreck', lights: { amb: 0xb0a0d8, ambI: 0.65, dir: 0xffd0a0, dirI: 1.0 },
  },
};

export const SCENE_URLS = Object.values(THEMES).map(t => t.matte.url);

// ---------- runtime ----------
function canvasTex(c, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  return t;
}
function plane(tex, opts = {}) {
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, ...opts });
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
}
function dotTexture(soft = true) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d'); const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(soft ? 0.25 : 0.6, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createScenery(scene, camera, renderer, texCache, lights) {
  const root = new THREE.Group(); root.name = 'scenery'; scene.add(root);
  const dot = dotTexture();
  const cache = {}; // per-theme generated textures
  let cur = null, theme = null, length = 80, flash = 0, nextBolt = 3, bolt = null;
  const view = () => ({ w: camera.right - camera.left, h: camera.top - camera.bottom, cy: (camera.top + camera.bottom) / 2 });

  function build(id) {
    if (cache[id]) return cache[id];
    const T = THEMES[id]; const out = { layers: [] };
    // sky gradient
    const sc = document.createElement('canvas'); sc.width = 4; sc.height = 512;
    const sctx = sc.getContext('2d'); const sg = sctx.createLinearGradient(0, 0, 0, 512);
    T.sky.forEach(([o, c]) => sg.addColorStop(o, c)); sctx.fillStyle = sg; sctx.fillRect(0, 0, 4, 512);
    out.sky = canvasTex(sc, false);
    if (T.stars) {
      const st = document.createElement('canvas'); st.width = 1024; st.height = 512; const c = st.getContext('2d'); const r = rng(99);
      for (let i = 0; i < 700; i++) { const a = r(); c.fillStyle = `rgba(255,255,255,${0.2 + a * 0.8})`; const s = a > 0.97 ? 2 : 1; c.fillRect(r() * 1024, r() * 512, s, s); }
      out.stars = canvasTex(st);
    }
    if (T.sun) {
      const s = document.createElement('canvas'); s.width = s.height = 256; const c = s.getContext('2d'); const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.18, 'rgba(255,230,170,0.95)'); g.addColorStop(0.22, 'rgba(255,190,120,0.5)'); g.addColorStop(1, 'rgba(255,150,80,0)');
      c.fillStyle = g; c.fillRect(0, 0, 256, 256); out.sun = canvasTex(s, false);
    }
    if (T.haze) {
      const h = document.createElement('canvas'); h.width = 4; h.height = 256; const c = h.getContext('2d'); const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, rgba(T.haze.color, 0)); g.addColorStop(0.65, rgba(T.haze.color, T.haze.a * 0.6)); g.addColorStop(1, rgba(T.haze.color, T.haze.a));
      c.fillStyle = g; c.fillRect(0, 0, 4, 256); out.haze = canvasTex(h, false);
    }
    const mkLayer = (spec, i) => {
      const r = rng(1000 + i * 77 + id.length * 13);
      const L = unitCanvas(spec.tileW, spec.H, spec.ppu);
      const G = spec.glow ? unitCanvas(spec.tileW, spec.H, spec.ppu) : null;
      spec.draw(L, r, G || unitCanvas(1, 1, 1));
      return { spec, tex: canvasTex(L.c), glowTex: G ? canvasTex(G.c) : null };
    };
    T.layers.forEach((s, i) => out.layers.push(mkLayer(s, i)));
    if (T.top) out.top = mkLayer(T.top, 50);
    out.fore = mkLayer(T.fore, 60);
    const S = surfaceSet(SURFACES[T.ground]);
    out.surf = { top: canvasTex(S.top.c), front: canvasTex(S.front.c), ptop: canvasTex(S.ptop.c), pfront: canvasTex(S.pfront.c), floating: S.floating };
    cache[id] = out; return out;
  }

  function clear() {
    while (root.children.length) { const o = root.children.pop(); if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }
  }

  function setTheme(id, len) {
    clear(); theme = THEMES[id]; length = len; const B = build(id);
    cur = { id, B, layers: [], particles: [] };
    renderer.setClearColor(theme.clear, 1);
    if (scene.fog) scene.fog.color.setHex(theme.clear);
    if (lights) { lights.amb.color.setHex(theme.lights.amb); lights.amb.intensity = theme.lights.ambI; lights.dir.color.setHex(theme.lights.dir); lights.dir.intensity = theme.lights.dirI; }
    const sky = plane(B.sky, { transparent: false }); sky.position.z = -95; sky.renderOrder = -100; root.add(sky); cur.sky = sky;
    // the matte painting covers the whole screen, so sky / stars / sun only render when there is no matte
    sky.visible = !texCache[theme.matte.url];
    if (B.stars && !texCache[theme.matte.url]) { const s = plane(B.stars, { blending: THREE.AdditiveBlending }); s.position.z = -94; s.renderOrder = -99; root.add(s); cur.stars = s; }
    if (B.sun && !texCache[theme.matte.url]) { const s = plane(B.sun, { blending: THREE.AdditiveBlending }); s.position.z = -93; s.renderOrder = -98; root.add(s); cur.sun = s; }
    const mt = texCache[theme.matte.url];
    if (mt) { const m = plane(mt, { transparent: false, color: theme.matte.tint }); m.position.z = -80; m.renderOrder = -90; root.add(m); cur.matte = m; cur.matteAspect = mt.image.width / mt.image.height; }
    if (B.haze) { const h = plane(B.haze); h.position.z = -70; h.renderOrder = -80; root.add(h); cur.haze = h; }
    B.layers.forEach((Lr, i) => {
      const m = plane(Lr.tex); m.position.z = Lr.spec.z; m.renderOrder = -60 + i * 2; root.add(m);
      let g = null; if (Lr.glowTex) { g = plane(Lr.glowTex, { blending: THREE.AdditiveBlending }); g.position.z = Lr.spec.z + 0.5; g.renderOrder = -59 + i * 2; root.add(g); }
      cur.layers.push({ m, g, spec: Lr.spec, tex: Lr.tex, glowTex: Lr.glowTex });
    });
    if (B.top) { const m = plane(B.top.tex); m.position.z = 6; m.renderOrder = 40; root.add(m); cur.top = { m, spec: B.top.spec, tex: B.top.tex }; }
    { const m = plane(B.fore.tex); m.position.z = 8; m.renderOrder = 50; root.add(m); cur.fore = { m, spec: B.fore.spec, tex: B.fore.tex }; }
    // weather
    (theme.particles || []).forEach(P => cur.particles.push(makeParticles(P)));
    if (theme.lightning) { flash = 0; nextBolt = 2 + Math.random() * 3; }
    // CSS colour grade
    const gr = document.getElementById('grade'); if (gr) gr.style.background = theme.grade || 'transparent';
  }

  function makeParticles(P) {
    const n = P.n; const v = view();
    const pos = new Float32Array(n * (P.type === 'rain' ? 6 : 3));
    const seed = []; for (let i = 0; i < n; i++) seed.push({ x: Math.random() * (v.w + 4), y: Math.random() * (v.h + 2), ph: Math.random() * 6.28, s: 0.5 + Math.random() });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    let obj;
    if (P.type === 'rain') obj = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: P.color, transparent: true, opacity: P.opacity, depthWrite: false, fog: false }));
    else obj = new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, color: P.color, size: P.size * Math.min(2, devicePixelRatio), sizeAttenuation: false, transparent: true, opacity: P.opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    obj.position.z = 4; obj.renderOrder = 45; obj.frustumCulled = false; root.add(obj);
    return { P, obj, pos, seed };
  }

  function placeTile(o, spec, camX, camY, v, t, yOverride) {
    const w = v.w + 2;
    o.m.scale.set(w, spec.H, 1);
    const y = yOverride ?? (spec.baseY + spec.H / 2 + (camY - 2.5) * (1 - spec.p) * 0.85);
    o.m.position.set(camX, y, o.m.position.z);
    o.tex.repeat.set(w / spec.tileW, 1);
    o.tex.offset.x = (camX * spec.p - w / 2) / spec.tileW + (spec.scroll || 0) * t;
    if (spec.scrollY) o.tex.offset.y = (spec.scrollY * t) % 1;
    if (o.g) { o.g.scale.copy(o.m.scale); o.g.position.set(camX, y, o.g.position.z); o.glowTex.repeat.copy(o.tex.repeat); o.glowTex.offset.copy(o.tex.offset); }
  }

  function update(dt, camX, camY, t) {
    if (!cur) return;
    const v = view(); const cy = camY + v.cy; // view centre in world y
    cur.sky.scale.set(v.w * 1.2, v.h * 1.2, 1); cur.sky.position.set(camX, cy, -95);
    if (cur.stars) { cur.stars.scale.set(v.w * 1.2, v.h * 1.2, 1); cur.stars.position.set(camX, cy, -94); cur.stars.material.map.repeat.set(v.w / 18, v.h / 9);
      cur.stars.material.map.offset.x = camX * 0.004; cur.stars.material.opacity = 0.75 + Math.sin(t * 1.7) * 0.15; }
    if (cur.sun) { const s = v.h * theme.sun.r * 6; cur.sun.scale.set(s, s, 1); cur.sun.position.set(camX - v.w / 2 + v.w * theme.sun.x - camX * 0.01, cy + v.h / 2 - v.h * theme.sun.y, -93); }
    const prog = Math.max(0, Math.min(1, camX / Math.max(1, length)));
    if (cur.matte) {
      const a = cur.matteAspect; let Wd = Math.max(v.w * 1.3, v.h * 1.08 * a); const Hd = Wd / a;
      const x = camX + (0.5 - prog) * (Wd - v.w);
      const yC = cy + (v.h - Hd) / 2 + theme.matte.align * (Hd - v.h) - (camY - 2.5) * 0.12;
      cur.matte.scale.set(Wd, Hd, 1); cur.matte.position.set(x, yC, -80);
    }
    if (cur.haze) { const H = theme.haze.y1 - theme.haze.y0; cur.haze.scale.set(v.w * 1.2, H, 1); cur.haze.position.set(camX, theme.haze.y0 + H / 2 + (camY - 2.5) * 0.8, -70); }
    cur.layers.forEach(o => {
      placeTile(o, o.spec, camX, camY, v, t);
      if (o.g) { const gl = o.spec.glow; o.g.material.opacity = 1 - gl.amt + gl.amt * (0.5 + 0.5 * Math.sin(t * gl.speed)) * (0.85 + Math.random() * 0.15); }
    });
    if (cur.top) placeTile(cur.top, cur.top.spec, camX, camY, v, t, cy + v.h / 2 - cur.top.spec.H / 2 + 0.25);
    placeTile(cur.fore, cur.fore.spec, camX, camY, v, t, cy - v.h / 2 + cur.fore.spec.H / 2 - 0.35);
    // lightning
    if (theme.lightning) {
      nextBolt -= dt;
      if (nextBolt <= 0) { flash = 1; nextBolt = 3 + Math.random() * 6; spawnBolt(camX, cy, v); }
      flash = Math.max(0, flash - dt * 3.2);
      const f = flash > 0.6 ? 1 : flash * 1.2; // double-blink
      const k = 1 + f * 1.4;
      if (cur.matte) cur.matte.material.color.setHex(theme.matte.tint).multiplyScalar(k);
      cur.sky.material.color.setScalar(1 + f * 2);
      if (cur.layers[0]) cur.layers[0].m.material.color.setScalar(1 + f * 0.8);
      const fl = document.getElementById('flash'); if (fl) fl.style.opacity = (f * 0.22).toFixed(3);
      if (bolt) { bolt.life -= dt; bolt.obj.material.opacity = Math.max(0, bolt.life * 5); if (bolt.life <= 0) { root.remove(bolt.obj); bolt.obj.geometry.dispose(); bolt.obj.material.dispose(); bolt = null; } }
    }
    // particles
    cur.particles.forEach(pp => updateParticles(pp, dt, camX, cy, v, t));
  }

  function spawnBolt(camX, cy, v) {
    if (bolt) { root.remove(bolt.obj); bolt.obj.geometry.dispose(); bolt.obj.material.dispose(); }
    const pts = []; let x = camX + (Math.random() - 0.3) * v.w * 0.8, y = cy + v.h / 2 + 1;
    const end = cy - 0.5; pts.push(new THREE.Vector3(x, y, 0));
    while (y > end) { x += (Math.random() - 0.5) * 1.2; y -= 0.4 + Math.random() * 0.7; pts.push(new THREE.Vector3(x, y, 0)); }
    const obj = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xe8f0ff, transparent: true, opacity: 1, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    obj.position.z = -75; obj.renderOrder = -85; root.add(obj); bolt = { obj, life: 0.22 };
  }

  function updateParticles(pp, dt, camX, cy, v, t) {
    const { P, pos, seed } = pp; const W = v.w + 4, H = v.h + 2;
    const x0 = camX - W / 2, y0 = cy - H / 2;
    for (let i = 0; i < seed.length; i++) {
      const s = seed[i];
      let vx = P.vx * s.s, vy = P.vy * s.s;
      if (P.type === 'firefly' || P.type === 'spore') { vx += Math.sin(t * 0.8 + s.ph) * 0.4; vy += Math.cos(t * 0.6 + s.ph * 1.3) * 0.25; }
      if (P.type === 'dust' || P.type === 'drift') vy += Math.sin(t * 0.5 + s.ph) * 0.15;
      s.x += vx * dt; s.y += vy * dt;
      // keep particles in a box that follows the camera (world-space parallax 1)
      let wx = x0 + (((s.x - x0) % W) + W) % W, wy = y0 + (((s.y - y0) % H) + H) % H;
      s.x = wx; s.y = wy;
      if (P.type === 'rain') {
        const k = i * 6; pos[k] = wx; pos[k + 1] = wy; pos[k + 2] = 0; pos[k + 3] = wx + P.vx * 0.03; pos[k + 4] = wy + P.vy * 0.03 * s.s; pos[k + 5] = 0;
      } else { const k = i * 3; pos[k] = wx; pos[k + 1] = wy; pos[k + 2] = 0; }
    }
    pp.obj.geometry.attributes.position.needsUpdate = true;
    if (P.size) pp.obj.material.size = P.size * renderer.getPixelRatio();
    if (P.type === 'firefly' || P.type === 'spore') pp.obj.material.opacity = P.opacity * (0.7 + 0.3 * Math.sin(t * 3 + seed.length));
  }

  return { setTheme, update, surfaces: (id) => build(id).surf, themes: THEMES };
}
