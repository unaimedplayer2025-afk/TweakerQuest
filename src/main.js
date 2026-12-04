// TWEAKERQUEST — side-scrolling action platformer. Original art, layered parallax stages.
import * as THREE from 'three';
import Snd from './audio.js';
import { createScenery, SCENE_URLS } from './scenery.js';
import { buildSprites, buildProps } from './sprites.js';
const FRAMES = {};

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x0b1218, 1);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0b1218, 44, 95);

let viewH = 10.2;
const camera = new THREE.OrthographicCamera(-8, 8, viewH / 2 + 1.6, -viewH / 2 + 1.6, 0.1, 200);
camera.position.set(0, 2.8, 30);
camera.lookAt(0, 2.8, 0);

const dirLight = new THREE.DirectionalLight(0xfff2d8, 1.2); dirLight.position.set(6, 12, 16); scene.add(dirLight);
const ambLight = new THREE.AmbientLight(0x8899aa, 0.75); scene.add(ambLight);
let scenery = null;
scene.add(new THREE.PointLight(0xffcc77, 0.4, 20, 2));

const loader = new THREE.TextureLoader();
const TEX = {};
function loadTex(url, nearest = false) {
  return new Promise((resolve, reject) => {
    loader.load(url, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
      t.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
      t.anisotropy = 4;
      resolve(t);
    }, undefined, reject);
  });
}

function billboard(tex, w, h) {
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.userData.h = h; m.userData.w = w;
  return m;
}

// The robot's weapon: a luxury "ROLEZ" watch face ringed with hooked blades, thrown out on a chain and reeled back in.
// The fluted gold bezel and the blades spin; the dial stays upright so you can read the time while it saws through things.
// the dial colour shows the hero's health: green (healthy), amber (hurt), red (critical)
const DIAL_PAL = {
  green: ['#6cff8a', '#1fae48', '#0a3a18'],
  amber: ['#fff07a', '#f0b414', '#5a3a04'],
  red: ['#ff8a7a', '#ff2a18', '#4a0404'],
};
const DIAL_HEX = { green: 0x3aff6a, amber: 0xffc21a, red: 0xff2a18 };
const DIAL_SAY = { green: ['ROLEZ: ALL GREEN', '#6cff8a'], amber: ['ROLEZ: AMBER WARNING', '#ffc21a'], red: ['ROLEZ: RED ALERT!', '#ff3a28'] };
function dialTier() { const f = hero.hp / hero.maxHp; return f > 0.6 ? 'green' : f > 0.3 ? 'amber' : 'red'; }
function watchDialTexture(pal = DIAL_PAL.green) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), m = S / 2;
  x.translate(m, m);
  // sunburst green dial
  const g = x.createRadialGradient(-40, -60, 10, 0, 0, m);
  g.addColorStop(0, pal[0]); g.addColorStop(0.55, pal[1]); g.addColorStop(1, pal[2]);
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, m, 0, Math.PI * 2); x.fill();
  for (let i = 0; i < 180; i++) { x.rotate(Math.PI / 90); x.strokeStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 20); x.lineTo(0, m); x.stroke(); }
  // minute track
  x.strokeStyle = 'rgba(240,230,200,0.85)';
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; x.lineWidth = i % 5 ? 2 : 4; x.beginPath(); x.moveTo(Math.sin(a) * (m - 10), -Math.cos(a) * (m - 10)); x.lineTo(Math.sin(a) * (m - (i % 5 ? 24 : 30)), -Math.cos(a) * (m - (i % 5 ? 24 : 30))); x.stroke(); }
  // gold hour markers: batons, a triangle at 12, the date window at 3
  const gold = x.createLinearGradient(0, -m, 0, m); gold.addColorStop(0, '#fff1b0'); gold.addColorStop(0.5, '#d4a63a'); gold.addColorStop(1, '#8a6414');
  for (let h = 0; h < 12; h++) {
    if (h === 3) continue;
    x.save(); x.rotate(h / 12 * Math.PI * 2);
    x.fillStyle = gold; x.strokeStyle = '#3a2a08'; x.lineWidth = 3;
    if (h === 0) { x.beginPath(); x.moveTo(-26, -m + 40); x.lineTo(26, -m + 40); x.lineTo(0, -m + 100); x.closePath(); x.fill(); x.stroke(); }
    else if (h % 3 === 0) { x.fillRect(-14, -m + 40, 28, 76); x.strokeRect(-14, -m + 40, 28, 76); }
    else { x.beginPath(); x.arc(0, -m + 62, 17, 0, Math.PI * 2); x.fill(); x.stroke(); }
    x.fillStyle = 'rgba(220,255,210,0.85)'; if (h % 3 === 0 && h) x.fillRect(-7, -m + 48, 14, 60); else if (h) { x.beginPath(); x.arc(0, -m + 62, 10, 0, Math.PI * 2); x.fill(); }
    x.restore();
  }
  // date window with a cyclops bulge
  x.fillStyle = '#f6f1e2'; x.strokeStyle = '#d4a63a'; x.lineWidth = 6; x.fillRect(m - 132, -30, 80, 60); x.strokeRect(m - 132, -30, 80, 60);
  x.fillStyle = '#111'; x.font = 'bold 50px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('13', m - 92, 3);
  x.fillStyle = 'rgba(255,255,255,0.18)'; x.beginPath(); x.ellipse(m - 100, -14, 30, 12, -0.3, 0, Math.PI * 2); x.fill();
  // brand: a little gear-crown and the parody name
  x.save(); x.translate(0, -m + 150); x.fillStyle = gold; x.strokeStyle = '#3a2a08'; x.lineWidth = 2;
  x.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = i % 2 ? 15 : 21; x.lineTo(Math.cos(a) * r, Math.sin(a) * r + 6); } x.closePath(); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(-26, -6); for (let i = 0; i < 5; i++) { x.lineTo(-26 + i * 13, -30 - (i % 2 ? -10 : 0)); x.lineTo(-20 + i * 13, -8); } x.lineTo(26, -6); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = pal[1]; x.beginPath(); x.arc(0, 6, 7, 0, Math.PI * 2); x.fill();
  x.restore();
  x.fillStyle = '#f2e6c0'; x.font = 'bold 44px Georgia, serif'; x.fillText('ROLEZ', 0, -m + 205);
  x.font = 'italic 20px Georgia, serif'; x.fillText('Oyster Slimepetual', 0, -m + 238);
  x.font = '17px Georgia, serif'; x.fillText('SUPERLATIVE CHRONOMETER', 0, m - 150); x.fillText('OFFICIALLY RUSTIFIED', 0, m - 126);
  x.font = 'bold 14px Georgia, serif'; x.fillText('WATERPROOF-ISH · 100M', 0, m - 98);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function buildDisc(scale = 1) {
  const g = new THREE.Group(), spin = new THREE.Group(), dial = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xd8dce2, metalness: 0.95, roughness: 0.2, emissive: 0x101810, emissiveIntensity: 0.3 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0b44a, metalness: 0.95, roughness: 0.22, emissive: 0x3a2400, emissiveIntensity: 0.45 });
  const goldD = new THREE.MeshStandardMaterial({ color: 0xa07818, metalness: 0.95, roughness: 0.3, emissive: 0x241400, emissiveIntensity: 0.35 });
  // dial face (canvas-painted), facing the camera
  const dials = { green: watchDialTexture(DIAL_PAL.green), amber: watchDialTexture(DIAL_PAL.amber), red: watchDialTexture(DIAL_PAL.red) };
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.3 * scale, 40), new THREE.MeshBasicMaterial({ map: dials.green }));
  face.position.z = 0.03 * scale;
  // crystal glint
  const glint = new THREE.Mesh(new THREE.CircleGeometry(0.3 * scale, 40, 0.3, 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false }));
  glint.position.z = 0.07 * scale;
  // hands: hour, minute (gold with lume), and a thin seconds hand that ticks
  const hand = (len, wid, mat, z) => { const geo = new THREE.PlaneGeometry(wid * scale, len * scale); geo.translate(0, len * scale * 0.42, 0); const h = new THREE.Mesh(geo, mat); h.position.z = z * scale; return h; };
  const hourH = hand(0.17, 0.035, gold, 0.045), minH = hand(0.25, 0.026, gold, 0.05);
  const secH = hand(0.29, 0.008, new THREE.MeshBasicMaterial({ color: 0xff3a20 }), 0.055);
  const pin = new THREE.Mesh(new THREE.CircleGeometry(0.022 * scale, 12), gold); pin.position.z = 0.06 * scale;
  dial.add(face, hourH, minH, secH, pin, glint);
  // fluted gold bezel: a ring of ridges
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.33 * scale, 0.04 * scale, 8, 40), gold);
  spin.add(bezel);
  const flute = new THREE.BoxGeometry(0.014 * scale, 0.06 * scale, 0.03 * scale);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2, f = new THREE.Mesh(flute, i % 2 ? gold : goldD);
    f.position.set(Math.cos(a) * 0.33 * scale, Math.sin(a) * 0.33 * scale, 0.035 * scale); f.rotation.z = a - Math.PI / 2;
    spin.add(f);
  }
  // five hooked blades sweeping the same way, so the spin reads clearly
  const blade = new THREE.Shape();
  blade.moveTo(0, 0.3);
  blade.quadraticCurveTo(0.2, 0.42, 0.16, 0.64);
  blade.quadraticCurveTo(0.08, 0.48, -0.1, 0.34);
  blade.lineTo(0, 0.3);
  const bladeGeo = new THREE.ShapeGeometry(blade, 6);
  bladeGeo.scale(scale, scale, scale);
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(bladeGeo, steel);
    m.rotation.z = (i / 5) * Math.PI * 2;
    m.position.z = -0.005;
    spin.add(m);
  }
  // the winding crown, on the blade ring
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * scale, 0.035 * scale, 0.06 * scale, 10), gold);
  crown.position.set(0.39 * scale, 0, 0); crown.rotation.z = Math.PI / 2; spin.add(crown);
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.44 * scale, 0.74 * scale, 28),
    new THREE.MeshBasicMaterial({ color: 0xff8a6a, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })
  );
  halo.visible = false; // no glow ring: the spinning blades stay in plain view, and the dial colour shows health
  g.add(halo, spin, dial);
  g.userData.halo = halo;
  g.userData.spin = spin;
  g.userData.gold = gold;
  g.userData.steel = steel;
  // the hands keep (silly) time: real clock, seconds hand ticks once a second; whirls when the throw is charging
  let whirl = 0;
  g.userData.tick = (dt, fast = 0) => {
    whirl += dt * fast * 6;
    if (typeof G !== 'undefined' && G.warpT > 0) whirl -= dt * 9; // hands spin backwards while time is warped
    const now = new Date(), s = now.getSeconds(), mi = now.getMinutes() + s / 60, h = (now.getHours() % 12) + mi / 60;
    secH.rotation.z = -(s / 60) * Math.PI * 2 - whirl * 4;
    minH.rotation.z = -(mi / 60) * Math.PI * 2 - whirl;
    hourH.rotation.z = -(h / 12) * Math.PI * 2 - whirl / 12;
    // face colour follows health; critical health makes it throb
    const tier = typeof hero !== 'undefined' ? dialTier() : 'green';
    if (face.material.map !== dials[tier]) {
      const was = face.material.map;
      face.material.map = dials[tier]; face.material.needsUpdate = true;
      if (was && typeof G !== 'undefined' && G.mode === 'play' && !hero.dead) { popText(g.position.x, g.position.y + 0.7, DIAL_SAY[tier][0], DIAL_SAY[tier][1], true); g.userData.flashT = 0.8; }
    }
    const k = tier === 'red' ? 0.7 + 0.3 * Math.abs(Math.sin(performance.now() / 160)) : 1;
    face.material.color.setScalar(k);
    if (typeof G !== 'undefined') G.dialTier = tier;
  };
  g.userData.tick(0);
  return g;
}

const KINDS = {
  rat:            { w: 1.15, hp: 18, dmg: 8,  spd: 1.6, valor: 2,  gold: 8,  name: 'Rust Rat' },
  'fat-rat':      { w: 1.4,  hp: 30, dmg: 10, spd: 1.2, valor: 3,  gold: 12, name: 'Chonk Rat' },
  mosquito:       { w: 1.3,  hp: 14, dmg: 6,  spd: 2.4, valor: 2,  gold: 6,  name: 'Buzz Swarm', fly: true },
  snake:          { w: 1.35, hp: 26, dmg: 10, spd: 2.0, valor: 3,  gold: 10, name: 'Cable Snake' },
  spider:         { w: 1.6,  hp: 36, dmg: 12, spd: 1.8, valor: 4,  gold: 16, name: 'Red-Eye Crawler' },
  beetle:         { w: 1.6,  hp: 44, dmg: 14, spd: 1.3, valor: 6,  gold: 22, name: 'Berserk Boiler' },
  eyeball:        { w: 1.15, hp: 24, dmg: 11, spd: 1.5, valor: 4,  gold: 14, name: 'Purple Peeper', fly: true },
  bug:            { w: 1.4,  hp: 34, dmg: 12, spd: 1.4, valor: 4,  gold: 15, name: 'Tin Tick' },
  insectoid:      { w: 1.25, hp: 40, dmg: 13, spd: 1.7, valor: 5,  gold: 18, name: 'Mantis Unit' },
  slime:          { w: 1.35, hp: 28, dmg: 9,  spd: 1.1, valor: 3,  gold: 11, name: 'Grease Slime' },
  demon:          { w: 1.05, hp: 52, dmg: 16, spd: 1.9, valor: 8,  gold: 28, name: 'Hot Head' },
  plant:          { w: 1.8,  hp: 48, dmg: 14, spd: 0.9, valor: 6,  gold: 20, name: 'Crystal Lurker' },
  serpents:       { w: 1.5,  hp: 46, dmg: 15, spd: 1.6, valor: 6,  gold: 20, name: 'Twin Hoses' },
  horror:         { w: 2.5,  hp: 70, dmg: 18, spd: 1.5, valor: 12, gold: 40, name: 'Void Bat', fly: true },
  'green-drake':  { w: 2.6,  hp: 80, dmg: 18, spd: 1.4, valor: 14, gold: 45, name: 'Moss Drake' },
  'pink-drake':   { w: 1.8,  hp: 42, dmg: 13, spd: 2.1, valor: 7,  gold: 24, name: 'Kite Wyrmling', fly: true },
  lizard:         { w: 1.7,  hp: 28, dmg: 11, spd: 2.2, valor: 4,  gold: 13, name: 'Spark Lizard' },
  crab:           { w: 1.4,  hp: 32, dmg: 11, spd: 1.5, valor: 4,  gold: 14, name: 'Dock Crab' },
  prof:           { w: 3.9,  hp: 320,dmg: 16, spd: 1.5, valor: 28, gold: 90, name: 'Doc Rodswell' },
  santa:          { w: 5.13,  hp: 380,dmg: 18, spd: 1.3, valor: 30, gold: 100,name: 'Santa Claws 9000' },
  cat:            { w: 5.0,  hp: 400,dmg: 18, spd: 1.6, valor: 35, gold: 110,name: 'Stevie Tripod' },
  mech:           { w: 5.6,  hp: 460,dmg: 20, spd: 1.1, valor: 40, gold: 130,name: 'Major Glare' },
  drone:          { w: 1.05, hp: 14, dmg: 9,  spd: 3.4, valor: 1,  gold: 2,  name: 'Reindeer Drone', fly: true },
  golem:          { w: 6.2,  hp: 560,dmg: 22, spd: 1.2, valor: 90, gold: 280,name: 'Doomslab', boss: true },
  'fire-drake':   { w: 5.4,  hp: 220,dmg: 22, spd: 1.35,valor: 80, gold: 250,name: 'Wyrmageddon', boss: true, fly: true },
};
for (const [key, k] of Object.entries(KINDS)) { k.file = 'spr:' + key; k.h = k.w; }

const STAGES = [
  {
    // level 1: JMS's ruined rune map. Mossy stone ledges at every height, rune pedestals that heal you.
    id: 'ruins', theme: 'ruins', name: 'RUNE RUINS', sub: 'MIND THE GAPS. AND THE VOLCANO.',
    length: 80,
    platforms: [
      { x: 8, y: 1.6, w: 4.0, h: 0.5 }, { x: 14.5, y: 3.2, w: 5.2, h: 0.55 }, { x: 12.5, y: 5.6, w: 4.2, h: 0.5 },
      { x: 21, y: 4.4, w: 3.4, h: 0.6 }, { x: 27, y: 2.0, w: 3.0, h: 0.45 }, { x: 33, y: 3.6, w: 5.6, h: 0.55 },
      { x: 40, y: 5.8, w: 3.6, h: 0.6 }, { x: 44.5, y: 2.4, w: 3.0, h: 0.45 }, { x: 50.5, y: 4.0, w: 4.6, h: 0.55 },
      { x: 56.5, y: 1.8, w: 3.2, h: 0.45 }, { x: 61.5, y: 3.4, w: 4.2, h: 0.55 }, { x: 64.5, y: 5.6, w: 3.2, h: 0.6 },
      { x: 69, y: 2.2, w: 3.6, h: 0.45 },
    ],
    runes: [{ x: 8, y: 1.6 }, { x: 21, y: 4.4 }, { x: 30, y: 0 }, { x: 40, y: 5.8 }, { x: 64.5, y: 5.6 }],
    mini: { kind: 'prof', x: 74, name: 'Doc Rodswell' },
    enemies: [
      { kind: 'rat', x: 11 }, { kind: 'rat', x: 15, y: 3.2, plat: true },
      { kind: 'mosquito', x: 19, y: 6.0 }, { kind: 'fat-rat', x: 25 },
      { kind: 'eyeball', x: 30, y: 5.0 }, { kind: 'snake', x: 34, y: 3.6, plat: true },
      { kind: 'mosquito', x: 42, y: 4.4 }, { kind: 'slime', x: 47 },
      { kind: 'fat-rat', x: 51, y: 4.0, plat: true }, { kind: 'bug', x: 58 },
      { kind: 'eyeball', x: 60, y: 6.2 }, { kind: 'slime', x: 62, y: 3.4, plat: true },
    ],
  },
  // Storm Harbor is benched for now (kept for later):
  /*
  {
    id: 'harbor', theme: 'harbor', name: 'STORM HARBOR', sub: 'THE RAIDERS ARE TWEAKING',
    length: 80,
    platforms: [
      { x: 16, y: 1.7, w: 4.8, h: 0.4 }, { x: 24, y: 3.4, w: 3.6, h: 0.4 }, { x: 32, y: 5.0, w: 3.4, h: 0.35 },
      { x: 42, y: 2.2, w: 5.2, h: 0.4 }, { x: 52, y: 4.2, w: 3.8, h: 0.35 }, { x: 62, y: 2.6, w: 4.6, h: 0.4 },
      { x: 70, y: 4.8, w: 3.2, h: 0.35 },
    ],
    // Itsy Bitsy 3000 is benched for now: { kind: 'spider', x: 74, scale: 2.0, hp: 200, name: 'Itsy Bitsy 3000' }
    mini: { kind: 'prof', x: 74, name: 'Doc Rodswell' },
    enemies: [
      { kind: 'rat', x: 12 }, { kind: 'rat', x: 17 },
      { kind: 'mosquito', x: 20, y: 3.6 }, { kind: 'fat-rat', x: 26 },
      { kind: 'eyeball', x: 31, y: 5.5 }, { kind: 'snake', x: 36 },
      { kind: 'mosquito', x: 42, y: 4.4 }, { kind: 'slime', x: 46 },
      { kind: 'pink-drake', x: 54, y: 5.2 }, { kind: 'bug', x: 62 },
      { kind: 'eyeball', x: 58, y: 3.8 },
    ],
  },
  */
  {
    id: 'launch', theme: 'wasteland', name: 'LAUNCH PAD #1', sub: 'LIFTOFF: STILL TOMORROW',
    length: 86,
    platforms: [
      { x: 14, y: 1.8, w: 4.0, h: 0.4 }, { x: 22, y: 3.6, w: 3.4, h: 0.35 }, { x: 32, y: 5.2, w: 3.2, h: 0.35 },
      { x: 42, y: 2.4, w: 5.0, h: 0.4 }, { x: 52, y: 4.4, w: 3.6, h: 0.35 }, { x: 64, y: 2.2, w: 4.8, h: 0.4 },
      { x: 74, y: 4.8, w: 3.4, h: 0.35 },
    ],
    mini: { kind: 'cat', x: 78, name: 'Stevie Tripod' },
    enemies: [
      { kind: 'snake', x: 11 }, { kind: 'lizard', x: 17 },
      { kind: 'mosquito', x: 20, y: 4.0 }, { kind: 'crab', x: 24 },
      { kind: 'eyeball', x: 32, y: 5.8 }, { kind: 'beetle', x: 36 },
      { kind: 'pink-drake', x: 44, y: 5.0 }, { kind: 'crab', x: 50 },
      { kind: 'serpents', x: 58 }, { kind: 'horror', x: 66, y: 5.4 },
      { kind: 'beetle', x: 70 },
    ],
  },
  {
    id: 'deep', theme: 'cavern', name: 'THE CRYSTAL DEEP', sub: 'A CITY THAT GLOWS BACK',
    length: 88,
    platforms: [
      { x: 12, y: 1.9, w: 4.2, h: 0.4 }, { x: 20, y: 3.8, w: 3.4, h: 0.35 }, { x: 30, y: 5.4, w: 3.2, h: 0.35 },
      { x: 40, y: 2.6, w: 4.8, h: 0.4 }, { x: 50, y: 4.6, w: 3.6, h: 0.35 }, { x: 62, y: 2.2, w: 5.0, h: 0.4 },
      { x: 74, y: 4.4, w: 3.8, h: 0.35 },
    ],
    mini: { kind: 'santa', x: 80, name: 'Santa Claws 9000' },
    enemies: [
      { kind: 'spider', x: 11 }, { kind: 'insectoid', x: 18 },
      { kind: 'mosquito', x: 22, y: 4.6 }, { kind: 'plant', x: 28 },
      { kind: 'horror', x: 34, y: 5.8 }, { kind: 'demon', x: 42 },
      { kind: 'pink-drake', x: 50, y: 5.4 }, { kind: 'bug', x: 56 },
      { kind: 'eyeball', x: 64, y: 4.8 }, { kind: 'green-drake', x: 68 },
    ],
  },
  {
    id: 'orbit', theme: 'orbit', name: 'HIGH ORBIT', sub: 'MIND THE GAP (IT IS SPACE)',
    length: 84,
    platforms: [
      { x: 13, y: 2.0, w: 3.6, h: 0.4 }, { x: 21, y: 3.9, w: 3.2, h: 0.35 }, { x: 30, y: 5.6, w: 3.0, h: 0.35 },
      { x: 39, y: 3.0, w: 4.0, h: 0.4 }, { x: 48, y: 5.0, w: 3.2, h: 0.35 }, { x: 58, y: 2.6, w: 4.4, h: 0.4 },
      { x: 68, y: 4.6, w: 3.4, h: 0.35 }, { x: 76, y: 2.4, w: 3.6, h: 0.4 },
    ],
    mini: { kind: 'mech', x: 76, name: 'Major Glare' },
    enemies: [
      { kind: 'eyeball', x: 12, y: 3.5 }, { kind: 'bug', x: 17 },
      { kind: 'mosquito', x: 22, y: 5.0 }, { kind: 'insectoid', x: 27 },
      { kind: 'pink-drake', x: 33, y: 4.6 }, { kind: 'beetle', x: 39 },
      { kind: 'horror', x: 45, y: 5.8 }, { kind: 'spider', x: 51 },
      { kind: 'eyeball', x: 57, y: 4.0 }, { kind: 'demon', x: 63 },
      { kind: 'horror', x: 66, y: 5.0 },
    ],
  },
  {
    id: 'wreck', theme: 'wreck', name: 'THE DRIFTING WRECK', sub: 'SOMETHING BIG IS WAKING UP',
    length: 54,
    platforms: [
      { x: 10, y: 2.0, w: 3.6, h: 0.4 }, { x: 18, y: 3.8, w: 3.2, h: 0.35 },
      { x: 28, y: 5.2, w: 3.0, h: 0.35 }, { x: 38, y: 2.4, w: 4.4, h: 0.4 },
    ],
    enemies: [
      { kind: 'lizard', x: 10 }, { kind: 'demon', x: 16 },
      { kind: 'pink-drake', x: 22, y: 4.8 },
    ],
    // Wyrmageddon is benched for now: boss: { kind: 'fire-drake', x: 38, y: 1.6 },
    boss: { kind: 'golem', x: 40 },
  },
];

const input = {
  left: false, right: false, up: false, down: false,
  jump: false, jumpPressed: false,
  throw: false, throwPressed: false, throwReleased: false,
  dash: false, dashPressed: false,
  attack: false, attackPressed: false, attackReleased: false,
  ride: false, ridePressed: false,
};
const hero = {
  x: 3, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, aimX: 1, aimY: 0,
  hp: 100, maxHp: 100, sta: 100, maxSta: 100,
  hurtT: 0, invT: 0, dead: false, flying: false, airJumps: 1,
  coyote: 0, jumpBuf: 0, jumpTime: 0, jumpHeld: false,
  dashT: 0, dashCool: 0, dashI: 0, jumpCut: false,
  landSquash: 0, bob: 0, lean: 0, stretch: 1, slideT: 0, slideHit: null, downWas: false, skidT: 0, idleT: 0, fartT: 4,
  w: 1.35, h: 1.6,
};
// Garf, the chained slime walrus. The orb robot rides on its back. Hurtbox is the body+rider.
const MOUNT = {
  dw: 2.6, dh: 1.76, kw: 0.8, kh: 1.16,
  knightX: 0.14, knightY: 1.0, wingX: 0.42, wingY: 0.6,
};
const intro = {
  t: 0, phase: '', ratX: 0, ratY: 0, lunge: 0, gulp: 0, ratScale: 1,
  chomped: false, gulped: false, ratVisible: false, facing: 1,
};
// Garf can be ridden, parked (you hopped off), gone (it bucked you off and ran) or returning (you earned it back).
const GRIT = 4; // hits Garf takes before bucking you off; one point regrows every 8s without a hit
const walrus = { state: 'ridden', x: 0, y: 0, facing: 1, grit: GRIT, earn: 0, need: 4, t: 0, regen: 0, root: null };
const mounted = () => walrus.state === 'ridden';
function setHeroBox() { if (mounted()) { hero.w = 1.35; hero.h = 1.6; } else { hero.w = 0.6; hero.h = 1.15; } }
// melee combo + charged slime special
const atk = { combo: 0, window: 0, cool: 0, active: 0, buffer: 0, hits: new Set(), holdT: 0, charging: false, slashT: 0, slashN: 1, best: 0 };
const slimes = [];
// the shield rides in the rear hand, so it no longer hides Garf's head
function handX() { return hero.x - hero.facing * (mounted() ? 0.42 : 0.38); }
function handY() { return hero.y + (mounted() ? 1.62 : 0.66); }
const SHIELD_S = 0.72; // visual size of the ROLEZ shield
const disc = {
  state: 'held', x: 0, y: 0, vx: 0, vy: 0, hits: new Set(), t: 0,
  charged: false, charge: 0, charging: false, pierce: false, caught: false,
};
const G = {
  mode: 'title', stage: 0, gold: 0, valor: 0, time: 0,
  enemies: [], platforms: [], runes: [], shake: 0, hitStop: 0, msgT: 0,
  camX: 3, camY: 2.8, length: 80, deadT: 0, win: false, loaded: false,
  warpT: 0, warpCd: 0, warpOn: true, warps: 0, warpTick: 0, golemStats: {}, profStats: {}, santaStats: {}, catStats: {}, mechStats: {}, score: 0, lives: 3, nextLife: 20000, slime: 0, cp: null, cpX: 0, cpHit: false, cpMesh: null, gateMsgT: 0,
  hi: (() => { try { return +localStorage.getItem('tq-hi') || 0; } catch (e) { return 0; } })(),
};

const CHAIN_N = 22;
const TRAIL_N = 12;
const SPARK_N = 80;
let heroRoot, heroMesh, dragonMesh, introRat, wingL, wingR, thrustLight, discMesh, chain, trailMesh, sparkMesh, stageRoot, shadowMesh, slashMesh;
const trailPos = [];
const sparks = [];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _col = new THREE.Color();

function makeChain() {
  chain = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.055, 0.018, 5, 8),
    new THREE.MeshStandardMaterial({ color: 0xc9b07a, metalness: 1, roughness: 0.25, emissive: 0x3a2208, emissiveIntensity: 0.35 }),
    CHAIN_N
  );
  chain.frustumCulled = false; chain.visible = false; chain.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(chain);
}

function makeTrail() {
  trailMesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.07, 10), // small spark dots, so nothing rings the watch and hides its blades
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
    TRAIL_N
  );
  trailMesh.frustumCulled = false; trailMesh.visible = false;
  trailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(trailMesh);
}

function makeSparks() {
  sparkMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.055, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    SPARK_N
  );
  sparkMesh.frustumCulled = false;
  sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(sparkMesh);
  for (let i = 0; i < SPARK_N; i++) sparks.push({ life: 0, x: 0, y: 0, vx: 0, vy: 0, r: 0.06, cr: 1, cg: 0.8, cb: 0.3 });
}

function burst(x, y, n = 14, speed = 6, color = [1, 0.75, 0.25]) {
  let used = 0;
  for (const s of sparks) {
    if (s.life > 0) continue;
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.4 + Math.random() * 0.8);
    s.life = 0.28 + Math.random() * 0.25;
    s.x = x; s.y = y; s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp + 1.5;
    s.r = 0.04 + Math.random() * 0.07;
    s.cr = color[0]; s.cg = color[1]; s.cb = color[2];
    if (++used >= n) break;
  }
}

function updateSparks(dt) {
  let any = false, i = 0;
  for (const s of sparks) {
    if (s.life > 0) {
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy -= 18 * dt;
      const k = Math.max(0, s.life * 3);
      _p.set(s.x, s.y, 0.5);
      _s.setScalar(s.r * (0.5 + k));
      _m.compose(_p, _q.identity(), _s);
      sparkMesh.setMatrixAt(i, _m);
      any = true;
    } else {
      _s.setScalar(0); _p.set(0, -20, 0); _m.compose(_p, _q.identity(), _s);
      sparkMesh.setMatrixAt(i, _m);
    }
    i++;
  }
  sparkMesh.instanceMatrix.needsUpdate = true;
  sparkMesh.visible = any;
}

function layout() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  const aspect = w / Math.max(1, h);
  viewH = Math.max(10.2, Math.min(18, 13 / aspect));
  camera.left = -viewH * aspect / 2;
  camera.right = viewH * aspect / 2;
  camera.top = viewH / 2 + 1.15;
  camera.bottom = -viewH / 2 + 1.15;
  camera.updateProjectionMatrix();
}
addEventListener('resize', layout); layout();

function showMsg(t, sub, dur = 2.2) {
  document.getElementById('msg').textContent = t;
  document.getElementById('sub').textContent = sub || '';
  G.msgT = dur;
}

function hud() {
  document.getElementById('hp').style.width = Math.max(0, 100 * hero.hp / hero.maxHp) + '%';
  const stEl = document.getElementById('st');
  stEl.style.width = Math.max(0, 100 * hero.sta / hero.maxSta) + '%';
  stEl.classList.toggle('fly', hero.flying);
  stEl.classList.toggle('low', hero.sta < 18);
  const sl = document.getElementById('sl');
  sl.style.width = Math.max(0, G.slime) + '%';
  sl.classList.toggle('ready', G.slime >= 40);
  document.getElementById('score').textContent = String(G.score);
  document.getElementById('lives').textContent = G.lives > 5 ? '\u2665 x' + G.lives : '\u2665'.repeat(Math.max(0, G.lives));
  const grit = document.getElementById('grit');
  if (mounted()) grit.textContent = '\u25CF'.repeat(Math.max(0, walrus.grit)) + '\u25CB'.repeat(Math.max(0, GRIT - walrus.grit));
  else if (walrus.state === 'gone') grit.textContent = 'CALL BACK ' + walrus.earn + '/' + walrus.need;
  else if (walrus.state === 'returning') grit.textContent = 'COMING!';
  else grit.textContent = 'PARKED (E)';
  document.body.classList.toggle('playing', G.mode === 'play' || G.mode === 'intro' || G.mode === 'dead');
  const st = STAGES[G.stage] || STAGES[0];
  document.getElementById('stageName').textContent = st.name;
  document.getElementById('stageSub').textContent = st.sub;
  const boss = G.enemies.find(e => e.boss && e.hp > 0 && (!e.mini || Math.abs(e.x - hero.x) < 15));
  const bh = document.getElementById('bossHud');
  if (boss) {
    bh.style.display = 'block';
    document.getElementById('bossName').textContent = boss.name.toUpperCase();
    document.getElementById('bossHp').style.width = Math.max(0, 100 * boss.hp / boss.maxHp) + '%';
  } else bh.style.display = 'none';
  document.querySelectorAll('.gameHud').forEach(el => {
    if (el.id !== 'bossHud') el.style.visibility = G.mode === 'title' ? 'hidden' : 'visible';
  });
}

function clearStage() {
  dotBeams.length = 0;
  G.warpT = 0; G.warpCd = 0; const wf = document.getElementById('warpFx'); if (wf) wf.classList.remove('on');
  if (stageRoot) {
    scene.remove(stageRoot);
    stageRoot.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
        else o.material.dispose();
      }
    });
  }
  stageRoot = new THREE.Group(); scene.add(stageRoot);
  G.enemies = []; G.platforms = []; G.runes = [];
  hazards.length = 0; dying.length = 0; clearBubbles();
}

function surfMesh(tex, w, h, x, y, z, texW, texH, ro) {
  const t = tex.clone(); t.needsUpdate = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / texW, h / texH);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
  m.position.set(x, y, z); m.renderOrder = ro; stageRoot.add(m); return m;
}
function addPlatform(p) {
  const S = scenery.surfaces(STAGES[G.stage].theme);
  // walkable top band (seen slightly from above), then the front face below it
  surfMesh(S.ptop, p.w, 0.36, p.x, p.y + 0.06, -0.4, 2, 0.36, -5);
  const fh = p.h + 0.8;
  surfMesh(S.pfront, p.w, fh, p.x, p.y - 0.12 - fh / 2, -0.3, 2, 1.2, -4);
  G.platforms.push(p);
}

// rune pedestals: glowing blue runes on carved stone. Touch one for +25 HP and a full steam tank (once each).
let runeTex = null;
function makeRuneTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 192; const x = c.getContext('2d');
  // pedestal
  const g = x.createLinearGradient(0, 110, 0, 192); g.addColorStop(0, '#5a5c56'); g.addColorStop(1, '#1c1e1a');
  x.fillStyle = g; x.strokeStyle = '#0a0a0a'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(24, 192); x.lineTo(30, 150); x.lineTo(22, 140); x.lineTo(106, 140); x.lineTo(98, 150); x.lineTo(104, 192); x.closePath(); x.fill(); x.stroke();
  x.fillRect(18, 128, 92, 14); x.strokeRect(18, 128, 92, 14);
  x.fillStyle = 'rgba(40,80,30,0.8)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(24 + i * 10, 130 + (i % 3) * 3, 8, 3, 0, 0, 7); x.fill(); }
  // the floating rune
  x.save(); x.translate(64, 64); x.shadowColor = '#5ac8ff'; x.shadowBlur = 18; x.strokeStyle = '#bfe8ff'; x.lineWidth = 7; x.lineCap = 'round';
  x.beginPath(); x.moveTo(0, -38); x.lineTo(0, 38); x.moveTo(-24, 6); x.lineTo(0, 28); x.lineTo(24, 6); x.moveTo(-20, -16); x.lineTo(20, -16); x.moveTo(-14, -30); x.lineTo(0, -40); x.lineTo(14, -30); x.stroke();
  x.strokeStyle = '#5ac8ff'; x.lineWidth = 3; x.stroke(); x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function addRune(r) {
  if (!runeTex) runeTex = makeRuneTex();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.5), new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, depthWrite: false }));
  m.position.set(r.x, r.y + 0.75, -0.2); stageRoot.add(m);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ color: 0x5ac8ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.set(r.x, r.y + 1.1, -0.25); stageRoot.add(glow);
  G.runes.push({ x: r.x, y: r.y, mesh: m, glow, used: false, ph: Math.random() * 6 });
}
function updateRunes(dt) {
  for (const r of G.runes) {
    r.glow.material.opacity = r.used ? 0.06 : 0.28 + Math.sin(G.time * 2.4 + r.ph) * 0.12;
    r.glow.scale.setScalar(1 + Math.sin(G.time * 2.4 + r.ph) * 0.08);
    if (!r.used && !hero.dead && Math.abs(hero.x - r.x) < 1.0 && hero.y > r.y - 0.4 && hero.y < r.y + 1.6) {
      r.used = true; r.mesh.material.color.setRGB(0.45, 0.45, 0.5);
      hero.hp = Math.min(hero.maxHp, hero.hp + 25); hero.sta = hero.maxSta; G.runesUsed = (G.runesUsed || 0) + 1;
      popText(r.x, r.y + 2.0, 'RUNE OF MENDING +25', '#8fd8ff', true); burst(r.x, r.y + 1.1, 18, 4, [0.4, 0.8, 1]);
      Snd.tone(660, 0.25, 'sine', 0.08, 990); setTimeout(() => Snd.tone(990, 0.3, 'sine', 0.07, 1320), 120);
    }
  }
}
function spawnEnemy(spec) {
  const k = KINDS[spec.kind]; if (!k) return;
  const tex = TEX[k.file]; if (!tex) return;
  const sc = spec.scale || 1;
  const mesh = billboard(tex, k.w * sc, k.h * sc);
  const fly = !!(k.fly || (spec.y && !spec.plat));
  const y = fly ? (spec.y || 2.4) : (spec.plat ? spec.y : 0);
  mesh.position.set(spec.x, y + k.h * sc / 2, 0);
  stageRoot.add(mesh);
  const mini = !!spec.mini;
  const hp = spec.hp || k.hp;
  const e = {
    kind: spec.kind, name: spec.name || k.name, mesh, w: k.w * 0.7 * sc, h: k.h * sc,
    x: spec.x, y, vx: (Math.random() < 0.5 ? -1 : 1) * k.spd, vy: 0,
    hp, maxHp: hp, dmg: Math.round(k.dmg * (mini ? 1.4 : 1)), spd: k.spd, valor: k.valor * (mini ? 8 : 1), gold: k.gold * (mini ? 6 : 1),
    hurtT: 0, dead: false, fly, boss: !!k.boss || mini, mini, home: spec.x, homeY: y, homeY0: y, dir: Math.random() < 0.5 ? -1 : 1,
    kbT: 0, kbV: 0, atkT: 2.2, phase: '', announced: false, plat: !!spec.plat,
    golem: spec.kind === 'golem', prof: spec.kind === 'prof', santa: spec.kind === 'santa', cat: spec.kind === 'cat', mech: spec.kind === 'mech',
  };
  G.enemies.push(e);
  return e;
}

function buildGround(length) {
  const S = scenery.surfaces(STAGES[G.stage].theme);
  const W = length + 40;
  surfMesh(S.top, W, 0.9, length / 2, 0.05, -0.5, 4, 0.9, -6);
  surfMesh(S.front, W, 5, length / 2, -0.4 - 2.5, 0.5, 4, 5, 20);
}

function resetHeroMotion() {
  hero.x = 3; hero.y = 0; hero.vx = 0; hero.vy = 0; hero.dead = false; hero.hurtT = 0;
  hero.flying = false; hero.coyote = 0; hero.jumpBuf = 0; hero.jumpTime = 0;
  hero.dashT = 0; hero.dashCool = 0; hero.dashI = 0; hero.jumpCut = false; hero.landSquash = 0;
  hero.hp = hero.maxHp; hero.sta = hero.maxSta; hero.facing = 1; hero.aimX = 1; hero.aimY = 0;
  hero.invT = 0; hero.airJumps = 1;
  ensureRidden(); walrus.grit = GRIT;
  atk.combo = 0; atk.window = 0; atk.cool = 0; atk.active = 0; atk.buffer = 0; atk.holdT = 0; atk.charging = false;
  clearSlimes();
  disc.state = 'held'; disc.charge = 0; disc.charging = false; disc.charged = false; disc.pierce = false; disc.hits = new Set();
}

function loadStage(i, resetHero = true) {
  const st = STAGES[i]; if (!st) return;
  // the final level opens with the boss cutscene, every time you enter it
  G.pendingCutscene = !!(st.boss && st.boss.kind === 'golem');
  G.stage = i; G.length = st.length;
  clearStage();
  scenery.setTheme(st.theme, st.length);
  buildGround(st.length);
  st.platforms.forEach(addPlatform);
  (st.runes || []).forEach(addRune);
  st.enemies.forEach(spawnEnemy);
  if (st.boss) {
    const b = spawnEnemy(st.boss);
    if (b) Snd.roar();
  }
  if (st.mini) spawnEnemy({ ...st.mini, mini: true });
  // checkpoint lantern halfway through the stage
  G.cp = null; G.cpHit = false; G.cpX = st.checkpoint || Math.round(st.length * 0.5);
  G.cpMesh = makeCheckpoint(G.cpX);
  if (resetHero) resetHeroMotion();
  G.camX = hero.x; G.camY = 2.8;
  showMsg(st.name, i === 0 ? 'ROWBLEX AND GARF RIDE OUT   \u00B7   ' + st.sub : st.sub, 2.6);
  hud();
}

function makeCheckpoint(x) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), new THREE.MeshBasicMaterial({ color: 0x2a2c30 }));
  pole.position.set(0, 1.3, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: 0x2a2c30 }));
  arm.position.set(0.24, 2.55, 0);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), new THREE.MeshBasicMaterial({ color: 0x334433 }));
  lamp.position.set(0.5, 2.25, 0.05);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), new THREE.MeshBasicMaterial({ color: 0x66ff44, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.set(0.5, 2.25, 0.02);
  g.add(pole, arm, lamp, halo);
  g.position.set(x, 0, -0.2);
  stageRoot.add(g);
  return { g, lamp, halo };
}

function popText(x, y, text, color = '#ffe08a', big = false) {
  const p = project(x, y, 0);
  if (p.behind || p.x < -50 || p.x > innerWidth + 50) return;
  const el = document.createElement('div');
  el.className = 'pop' + (big ? ' big' : '');
  el.textContent = text; el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.color = color;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 800);
}

function addScore(n, x, y) {
  G.score += n;
  if (x !== undefined) popText(x, y, '+' + n, '#fff2b0');
  if (G.score > G.hi) { G.hi = G.score; try { localStorage.setItem('tq-hi', String(G.hi)); } catch (e) { /* private mode */ } }
  while (G.score >= G.nextLife) {
    G.lives++; G.nextLife += 20000;
    Snd.oneUp(); showMsg('EXTRA LIFE!', G.lives + ' lives', 1.6);
  }
}

// Shove an enemy away from a hit. Bosses barely budge.
function knock(e, dir, force) {
  const r = e.boss ? 0.22 : 1;
  e.kbT = 0.14 + 0.1 * r; e.kbV = dir * force * r;
  if (!e.fly) e.vy = Math.max(e.vy, force * 0.32 * r);
}

function damageEnemy(e, dmg, dir, force, opts = {}) {
  dmg = Math.round(dmg);
  e.hp -= dmg; e.hurtT = 0.2;
  knock(e, dir, force);
  popText(e.x, e.y + e.h * 0.9, String(dmg), opts.color || '#ffe08a', !!opts.big);
  G.slime = Math.min(100, G.slime + (opts.slime ?? 4));
  if (e.hp <= 0) killEnemy(e);
}

function ensureRidden() {
  if (!walrus.root || !dragonMesh) { walrus.state = 'ridden'; setHeroBox(); return; }
  if (dragonMesh.parent !== heroRoot) { walrus.root.remove(dragonMesh); heroRoot.add(dragonMesh); }
  walrus.root.visible = false;
  walrus.state = 'ridden';
  setHeroBox();
}

function dismount(bucked) {
  if (!mounted()) return;
  walrus.x = hero.x; walrus.y = bucked ? 0 : hero.y; walrus.facing = hero.facing; walrus.t = 0;
  hero.flying = false;
  heroRoot.remove(dragonMesh); walrus.root.add(dragonMesh);
  walrus.root.visible = true;
  if (bucked) {
    walrus.state = 'gone'; walrus.earn = 0;
    hero.vy = 7.5; hero.vx = -hero.facing * 3;
    Snd.walrus(); G.shake = 0.4;
    showMsg('GARF BUCKED ROWBLEX OFF', 'Defeat ' + walrus.need + ' enemies to call it back', 2.6);
  } else {
    walrus.state = 'parked';
    hero.vy = 6.5; hero.vx = -hero.facing * 1.5;
    Snd.jump();
  }
  setHeroBox();
}

function remount() {
  if (dragonMesh.parent !== heroRoot) { walrus.root.remove(dragonMesh); heroRoot.add(dragonMesh); }
  walrus.root.visible = false;
  walrus.state = 'ridden';
  hero.x = walrus.x; hero.y = walrus.y; hero.vy = 0; hero.vx = 0; hero.facing = walrus.facing;
  if (walrus.grit <= 0) walrus.grit = GRIT;
  setHeroBox();
  Snd.walrus(); burst(hero.x, hero.y + 1.1, 14, 5, [0.4, 1, 0.3]);
  hero.invT = Math.max(hero.invT, 0.6);
}

function updateWalrus(dt) {
  if (mounted()) {
    if (walrus.grit < GRIT) { walrus.regen += dt; if (walrus.regen >= 8) { walrus.regen = 0; walrus.grit++; } }
    return;
  }
  walrus.t += dt;
  if (walrus.state === 'gone') {
    walrus.facing = -1; walrus.x -= 10 * dt;
    if (walrus.x < G.camX - 18) walrus.root.visible = false;
  } else if (walrus.state === 'returning') {
    walrus.root.visible = true;
    const d = hero.x - walrus.x;
    walrus.facing = Math.sign(d) || 1;
    walrus.x += Math.sign(d) * Math.min(Math.abs(d), 11 * dt);
    if (Math.abs(d) < 1.2) {
      walrus.grit = GRIT;
      if (hero.onGround && hero.y < 0.3 && !hero.dead) { remount(); showMsg('GARF IS BACK!', 'Back in the saddle', 1.6); }
      else { walrus.state = 'parked'; showMsg('GARF IS BACK!', 'Press E (or RIDE) next to it to climb on', 2); }
    }
  }
}

function tryRide() {
  if (mounted()) {
    if (hero.onGround) dismount(false);
    return;
  }
  if (walrus.state === 'parked') {
    if (Math.abs(hero.x - walrus.x) < 2.2 && Math.abs(hero.y - walrus.y) < 1.3) remount();
    else popText(hero.x, hero.y + 1.6, 'GET CLOSER TO GARF', '#9fe');
  } else if (walrus.state === 'gone') {
    popText(hero.x, hero.y + 1.6, 'GARF RAN OFF! ' + walrus.earn + '/' + walrus.need, '#9fe');
  }
}

// ---- STORM SURGE visuals: the robot's whole body crackles with lightning on every combo hit ----
let surge = null;
function makeAuraTex(seed) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  let r0 = seed * 9301 + 49297; const R = () => (r0 = (r0 * 16807) % 2147483647) / 2147483647;
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, 'rgba(140,200,255,0.35)'); g.addColorStop(0.6, 'rgba(80,140,255,0.12)'); g.addColorStop(1, 'rgba(60,100,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  x.lineJoin = 'round'; x.shadowColor = '#6ab8ff'; x.shadowBlur = 14;
  for (let k = 0; k < 9; k++) {
    let a = R() * Math.PI * 2, rr = 50 + R() * 55; const len = 0.7 + R() * 1.4;
    const pts = []; for (let t = 0; t <= 9; t++) { pts.push([128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr]); a += len / 9; rr = Math.max(34, Math.min(120, rr + (R() - 0.5) * 26)); }
    for (const [w, col] of [[7, 'rgba(110,180,255,0.7)'], [2.5, '#ffffff']]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); pts.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.stroke(); }
  }
  // a few outward spikes
  for (let k = 0; k < 5; k++) { let a = R() * Math.PI * 2, rr = 60; x.strokeStyle = '#e8f4ff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr); for (let t = 0; t < 4; t++) { rr += 12 + R() * 10; a += (R() - 0.5) * 0.5; x.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr); } x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildSurge() {
  const frames = [1, 2, 3, 4, 5, 6].map(makeAuraTex);
  const mat = new THREE.MeshBasicMaterial({ map: frames[0], transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  const mat2 = mat.clone();
  const aura2 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat2);
  const g = new THREE.Group(); g.add(aura, aura2); g.visible = false; scene.add(g);
  surge = { g, aura, aura2, frames };
}
function zapArc(x0, y0, x1, y1, big) {
  if (!boltTex) boltTex = makeBoltTex();
  const L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.2) return;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(big ? 0.9 : 0.6, L), new THREE.MeshBasicMaterial({ map: boltTex, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.5); m.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
  scene.add(m);
  const t0 = performance.now();
  const tick = () => { const k = (performance.now() - t0) / 160; if (k >= 1) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); return; } m.material.opacity = 1 - k; m.scale.x = (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.6); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}

// ---- melee: 3-hit combo (tusk jabs when mounted, claw swipes on foot)
function meleeStart() {
  if (atk.cool > 0) { atk.buffer = 0.22; return; }
  atk.buffer = 0;
  atk.combo = (atk.window > 0 && atk.combo < 3) ? atk.combo + 1 : 1;
  const third = atk.combo === 3;
  atk.active = third ? 0.16 : 0.11; atk.hits = new Set();
  atk.cool = third ? 0.4 : 0.19; atk.window = third ? 0 : 0.5;
  atk.slashT = third ? 0.5 : 0.34; atk.slashN = atk.combo;
  Snd.surge(atk.combo - 1);
  if (hero.onGround) hero.vx += hero.facing * (third ? 6 : 2.5);
}

function updateAttack(dt) {
  atk.cool = Math.max(0, atk.cool - dt);
  atk.slashT = Math.max(0, atk.slashT - dt);
  if (atk.window > 0) { atk.window -= dt; if (atk.window <= 0 && atk.active <= 0) atk.combo = 0; }
  if (atk.buffer > 0) { atk.buffer -= dt; if (atk.cool <= 0) meleeStart(); }
  if (atk.active > 0) {
    atk.active -= dt;
    const m = mounted(), f = hero.facing, third = atk.combo === 3;
    const reach = (m ? 2.1 : 1.35) + (third ? 0.35 : 0);
    const back = m ? 0.9 : 0.6; // the surge crackles all round the body
    const x0 = f > 0 ? hero.x - back : hero.x - reach, w = reach + back;
    const y0 = hero.y, h = m ? 1.7 : 1.3;
    for (const e of G.enemies) {
      if (e.dead || atk.hits.has(e)) continue;
      if (!aabbOverlap(x0, y0, w, h, e.x - e.w / 2, e.y, e.w, e.h * 0.9)) continue;
      atk.hits.add(e);
      const base = m ? [18, 20, 36] : [13, 15, 28];
      const dmg = base[atk.combo - 1] * (e.boss ? 0.85 : 1);
      damageEnemy(e, dmg, f, third ? 12 : 4.5, { slime: 8, big: third, color: third ? '#ff9a4a' : '#ffe08a' });
      Snd.smack(atk.combo - 1);
      G.hitStop = Math.max(G.hitStop, third ? 0.09 : 0.05);
      G.shake = Math.max(G.shake, third ? 0.32 : 0.16);
      burst(e.x, e.y + e.h * 0.5, third ? 16 : 8, third ? 7 : 4.5, [0.6, 0.85, 1]);
      zapArc(hero.x, hero.y + (m ? 0.9 : 0.6), e.x, e.y + Math.min(e.h * 0.5, 1.6), third);
      if (atk.combo > atk.best) atk.best = atk.combo;
      if (third) popText(hero.x + f * 1.2, hero.y + 2.1, 'OVERVOLT x3!', '#9ad8ff', true);
    }
  }
  // holding the attack button charges the slime special
  if (input.attack) {
    atk.holdT += dt;
    if (atk.holdT > 0.35) {
      atk.charging = true;
      if (Math.random() < 30 * dt) burst(hero.x + hero.facing * (mounted() ? 1.1 : 0.5), hero.y + (mounted() ? 0.7 : 0.8), 1, 1.5, [0.45, 1, 0.3]);
    }
  }
  if (input.attackReleased) {
    if (atk.charging && atk.holdT >= 0.7) {
      if (G.slime >= 40) fireSlime();
      else popText(hero.x, hero.y + 1.8, 'NEED MORE SLIME', '#7dff5a');
    }
    atk.charging = false; atk.holdT = 0;
  }
}

function fireSlime() {
  G.slime -= 40;
  const big = mounted();
  const r = big ? 0.7 : 0.45;
  const mesh = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color: 0x66ff33, transparent: true, opacity: 0.92 }));
  const glowM = new THREE.Mesh(new THREE.CircleGeometry(r * 1.8, 20), new THREE.MeshBasicMaterial({ color: 0x55ff22, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  const shineM = new THREE.Mesh(new THREE.CircleGeometry(r * 0.3, 10), new THREE.MeshBasicMaterial({ color: 0xeaffd0, transparent: true, opacity: 0.8 }));
  shineM.position.set(-r * 0.3, r * 0.35, r);
  mesh.add(glowM, core, shineM);
  const sp = { x: hero.x + hero.facing * (big ? 1.3 : 0.6), y: hero.y + (big ? 0.7 : 0.7), vx: hero.facing * (big ? 13 : 15), t: 0, r, dmg: big ? 48 : 32, hits: new Set(), mesh };
  mesh.position.set(sp.x, sp.y, 0.4);
  scene.add(mesh);
  slimes.push(sp);
  Snd.slime(); if (big) Snd.walrus();
  G.shake = Math.max(G.shake, 0.3);
  burst(sp.x, sp.y, 16, 6, [0.45, 1, 0.3]);
  popText(hero.x, hero.y + 2, 'SLIME BLAST!', '#7dff5a', true);
}

function clearSlimes() {
  for (const sp of slimes) { scene.remove(sp.mesh); sp.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
  slimes.length = 0;
}

function updateSlimes(dt) {
  for (let i = slimes.length - 1; i >= 0; i--) {
    const sp = slimes[i];
    sp.t += dt; sp.x += sp.vx * dt;
    sp.y += (Math.max(sp.r, sp.y) - sp.y) * 0.5 + Math.sin(sp.t * 18) * 0.01;
    const wob = 1 + Math.sin(sp.t * 22) * 0.08;
    sp.mesh.position.set(sp.x, sp.y, 0.4); sp.mesh.scale.set(wob, 2 - wob, 1);
    if (Math.random() < 40 * dt) {
      for (const s of sparks) { if (s.life > 0) continue; s.life = 0.35; s.x = sp.x - Math.sign(sp.vx) * sp.r; s.y = sp.y - sp.r * 0.5; s.vx = -sp.vx * 0.1; s.vy = -1; s.r = 0.06 + Math.random() * 0.06; s.cr = 0.4; s.cg = 1; s.cb = 0.3; break; }
    }
    for (const e of G.enemies) {
      if (e.dead || sp.hits.has(e)) continue;
      const dx = sp.x - e.x, dy = sp.y - (e.y + e.h * 0.45);
      const rr = sp.r + Math.max(e.w, e.h) * 0.45;
      if (dx * dx + dy * dy < rr * rr) {
        sp.hits.add(e);
        damageEnemy(e, sp.dmg * (e.boss ? 0.85 : 1), Math.sign(sp.vx), 11, { slime: 0, color: '#7dff5a', big: true });
        Snd.smack(2); Snd.slime();
        G.hitStop = Math.max(G.hitStop, 0.06); G.shake = Math.max(G.shake, 0.25);
        burst(e.x, e.y + e.h * 0.5, 14, 6, [0.45, 1, 0.3]);
      }
    }
    if (sp.t > 1.5 || sp.x < 0 || sp.x > G.length) {
      burst(sp.x, sp.y, 10, 4, [0.45, 1, 0.3]);
      scene.remove(sp.mesh); sp.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      slimes.splice(i, 1);
    }
  }
}

function updateCheckpoint() {
  if (G.cpHit || !G.cpX || hero.dead) return;
  if (hero.x >= G.cpX) {
    G.cpHit = true; G.cp = G.cpX;
    hero.hp = Math.min(hero.maxHp, hero.hp + 35);
    if (mounted()) walrus.grit = GRIT;
    Snd.checkpoint();
    showMsg('CHECKPOINT', 'If you fall, you come back here', 1.8);
    if (G.cpMesh) { G.cpMesh.lamp.material.color.set(0x7dff4a); G.cpMesh.halo.material.opacity = 0.55; }
    burst(G.cpX + 0.5, 2.25, 18, 5, [0.45, 1, 0.3]);
    addScore(500, G.cpX, 3);
  }
  if (G.cpMesh && G.cpHit) G.cpMesh.halo.material.opacity = 0.4 + Math.sin(G.time * 4) * 0.15;
}

function respawn() {
  const x = G.cp != null ? G.cp : 3;
  hero.dead = false; hero.hp = hero.maxHp; hero.sta = hero.maxSta;
  hero.x = x; hero.y = 0; hero.vx = 0; hero.vy = 0; hero.hurtT = 0; hero.invT = 2.2; hero.flying = false; hero.facing = 1;
  disc.state = 'held'; disc.charge = 0; disc.charging = false; disc.charged = false; disc.pierce = false; disc.hits = new Set();
  ensureRidden(); walrus.grit = GRIT;
  atk.combo = 0; atk.active = 0; atk.holdT = 0; atk.charging = false;
  clearSlimes(); clearHazards();
  for (const e of G.enemies) if (!e.dead && Math.abs(e.x - x) < 5) { e.x = Math.min(G.length - 1, x + 6 + Math.random() * 2); e.home = e.x; }
  G.camX = x; G.mode = 'play'; G.deadT = 0;
  clearInput();
  heroRoot.rotation.z = 0;
  showMsg('BACK IN THE SADDLE', G.lives + (G.lives === 1 ? ' life' : ' lives') + ' left', 1.6);
  Snd.walrus();
}

function gameOver() {
  G.mode = 'end'; G.win = false;
  showMsg('', '', 0.01);
  Snd.gameOver();
  document.getElementById('end').style.display = 'flex';
  document.getElementById('endTitle').textContent = 'GAME OVER';
  document.getElementById('endText').textContent = 'Rowblex needs a reboot.   Score ' + G.score + '   \u00B7   Best ' + G.hi;
}

// ---------- MECHA-CLAUS: present bombs, candy-cane laser, sack slam, reindeer drones ----------
const hazards = [];
function clearHazards() {
  for (const h of hazards) { if (h.mesh.parent) h.mesh.parent.remove(h.mesh); h.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
  hazards.length = 0;
}
let candyTex = null;
function candyStripes() {
  if (candyTex) return candyTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 16;
  const x = c.getContext('2d');
  x.fillStyle = '#fff6f0'; x.fillRect(0, 0, 64, 16);
  x.fillStyle = '#ff1a2a'; for (let i = -1; i < 5; i++) { x.beginPath(); x.moveTo(i * 16, 16); x.lineTo(i * 16 + 8, 16); x.lineTo(i * 16 + 16, 0); x.lineTo(i * 16 + 8, 0); x.fill(); }
  candyTex = new THREE.CanvasTexture(c); candyTex.colorSpace = THREE.SRGBColorSpace;
  candyTex.wrapS = THREE.RepeatWrapping; candyTex.repeat.set(12, 1);
  return candyTex;
}
// lasers fire as a stream of glowing dots that race outward along the line
const dotBeams = [];
function dotBeam(g, cols) {
  const L = g.userData, n = cols.length;
  const c = document.createElement('canvas'); c.width = 128 * n; c.height = 32; const x = c.getContext('2d');
  cols.forEach((col, i) => {
    const cx = 64 + i * 128, gr = x.createRadialGradient(cx, 16, 1, cx, 16, 16);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, col); gr.addColorStop(0.75, col + '88'); gr.addColorStop(1, col + '00');
    x.fillStyle = gr; x.beginPath(); x.arc(cx, 16, 16, 0, Math.PI * 2); x.fill();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  const h = 0.5 * L.beam.scale.y, tile = 2.6 * h * n;
  t.userData = { tile, g };
  L.beam.material.map = t; L.beam.material.color.set(0xffffff); L.beam.material.opacity = 1; L.beam.material.needsUpdate = true;
  L.glowM.material.visible = false;
  dotBeams.push(t);
}
function updateDotBeams(dt) {
  for (const t of dotBeams) {
    const sx = Math.abs(t.userData.g.scale.x) || 1;
    t.repeat.x = 24 * sx / t.userData.tile;
    t.offset.x = (t.offset.x - dt * 22 / t.userData.tile) % 1000;
  }
}
function makeLaser(e) {
  const g = new THREE.Group();
  const tell = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.06), new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.6, depthWrite: false }));
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.5), new THREE.MeshBasicMaterial({ map: candyStripes(), transparent: true, opacity: 0.95, depthWrite: false }));
  const glowM = new THREE.Mesh(new THREE.PlaneGeometry(24, 1.1), new THREE.MeshBasicMaterial({ color: 0xff4a4a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  tell.position.x = beam.position.x = glowM.position.x = 12;
  g.add(glowM, beam, tell);
  g.userData = { tell, beam, glowM };
  g.visible = false; g.renderOrder = 4;
  stageRoot.add(g);
  e.laser = g;
}
function throwPresent(e) {
  const g = new THREE.Group();
  const cols = [0x2f8a3a, 0x2a5ad8, 0xc8a020, 0x8a2ad0];
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.42), new THREE.MeshBasicMaterial({ color: cols[(Math.random() * cols.length) | 0] }));
  const rib1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.44), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.44), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  const fuse = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffdd44 }));
  fuse.position.y = 0.28;
  g.add(box, rib1, rib2, fuse);
  const x = e.x + e.dir * 0.6, y = e.y + e.h * 0.8;
  const T = 0.85 + Math.random() * 0.35;
  const tx = hero.x + hero.vx * 0.3 + (Math.random() - 0.5) * 1.6;
  const h = { type: 'present', mesh: g, x, y, vx: (tx - x) / T, vy: (0 - y) / T + 14 * T, t: 0, fuse };
  g.position.set(x, y, 0.3);
  stageRoot.add(g); hazards.push(h);
  Snd.throw();
}
function explodeAt(x, y, big = false, dmgOverride = 0) {
  burst(x, y + 0.2, 26, 9, big ? [0.7, 0.5, 0.3] : [1, 0.5, 0.2]); burst(x, y + 0.2, 14, 6, big ? [1, 0.6, 0.3] : [0.4, 1, 0.4]);
  Snd.hit(); Snd.noise(0.35, 0.2, 500, 'lowpass');
  G.shake = Math.max(G.shake, 0.35);
  const dx = hero.x - x, dy = (hero.y + 0.6) - y;
  const r = big ? 2.3 : 1.9;
  if (dx * dx + dy * dy < r * r) hurtHero(dmgOverride || (big ? 16 : 14), x);
}
function shockwave(x, dir) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.1), new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.set(x, 0.55, 0.35); stageRoot.add(m);
  hazards.push({ type: 'wave', mesh: m, x, dir, t: 0 });
}
function updateHazards(dt) {
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i]; h.t += dt;
    let done = false;
    if (h.type === 'present') {
      h.vy -= 28 * dt; h.x += h.vx * dt; h.y += h.vy * dt;
      h.mesh.position.set(h.x, h.y, 0.3); h.mesh.rotation.z += dt * (h.flask || h.cake ? 9 : 6); if (!h.flask && !h.cake) h.mesh.rotation.x += dt * 3;
      if (h.fuse) h.fuse.material.color.setHex(Math.sin(h.t * 30) > 0 ? 0xffffff : 0xff6a00);
      const dx = hero.x - h.x, dy = (hero.y + 0.6) - h.y;
      if (h.flask && (h.y <= 0.2 || dx * dx + dy * dy < 0.6)) { Snd.glass(); burst(h.x, Math.max(0.2, h.y), 14, 6, [0.4, 1, 0.3]); gooPuddle(h.x); if (dx * dx + dy * dy < 0.6) hurtHero(10, h.x); done = true; }
      else if (h.cake && h.y <= 0.2 && !h.bounced && h.vy < 0) { h.bounced = true; h.y = 0.2; h.vy = 6.5; h.vx *= 0.5; Snd.boing(); }
      else if (h.y <= 0.2 || dx * dx + dy * dy < 0.8 || h.t > 3) {
        if (h.cake) { explodeAt(h.x, Math.max(0.2, h.y), false, 10); burst(h.x, Math.max(0.3, h.y), 18, 7, [0.55, 0.3, 0.12]); popText(h.x, Math.max(0.6, h.y) + 0.8, pick(['FRUITCAKE!', 'KA-CAKE!', 'MERRY CHRISTMAS!', 'REGIFTED!']), '#ffcf6a', true); }
        else explodeAt(h.x, Math.max(0.2, h.y), h.big);
        done = true;
      }
    } else if (h.type === 'pill') {
      h.x += h.vx * dt; h.y += h.vy * dt;
      h.mesh.position.set(h.x, h.y, 0.35);
      const dx = hero.x - h.x, dy = (hero.y + hero.h * 0.45) - h.y;
      const col = h.orb ? [0.75, 0.4, 1] : [1, 0.6, 0.2];
      if (h.orb) h.mesh.scale.setScalar(1 + Math.sin(h.t * 30) * 0.15);
      if (dx * dx + dy * dy < 0.6 * 0.6 + hero.w * 0.15) { hurtHero(h.orb ? 14 : 10, h.x); burst(h.x, h.y, 8, 4, col); done = true; }
      if (h.y < 0.05 || h.t > 2.4) { burst(h.x, Math.max(0.1, h.y), 5, 3, col); done = true; }
    } else if (h.type === 'boomer') {
      // flies out low along the ground, then curves back high to the owner
      const out = Math.min(1, h.t / 0.9), back = Math.max(0, (h.t - 1.0) / 0.9);
      const reach = h.reach || 11, lowY = h.lowY ?? 0.9, hiY = h.hiY ?? 3.2;
      const ox = h.owner && !h.owner.dead ? h.owner.x - h.dir * 0.4 : h.ox;
      h.x = h.ox + h.dir * reach * Math.sin(out * Math.PI / 2) * (1 - back) + (ox - h.ox) * back;
      h.y = (h.t < 1.0 ? h.oy + (lowY - h.oy) * out : lowY + (hiY - lowY) * Math.sin(back * Math.PI));
      h.mesh.position.set(h.x, h.y, 0.35); h.mesh.rotation.z += dt * (h.spin || 18);
      if (Math.random() < 30 * dt) burst(h.x, h.y, 1, 2, h.col || [0.75, 0.4, 1]);
      const dx = hero.x - h.x, dy = (hero.y + hero.h * 0.45) - h.y;
      if (dx * dx + dy * dy < (h.r2 || 1.0) + hero.w * 0.2) { if (h.dmg && hero.hurtT <= 0 && hero.invT <= 0 && hero.dashI <= 0 && !hero.dead && G.mode === 'play') { Snd.bonk(); popText(hero.x, hero.y + hero.h + 0.5, 'BONK!', '#d8dce2', true); } hurtHero(h.dmg || 16, h.x); }
      if (h.t > 1.9) done = true;
    } else if (h.type === 'swarm' || h.type === 'ewave' || h.type === 'slab') {
      done = updateGolemHazard(h, dt);
    } else if (h.type === 'fx') {
      if (h.owner && !h.owner.dead) h.mesh.position.x = h.owner.x + h.owner.dir * h.off;
      h.mesh.material.opacity = Math.max(0, 0.85 * (1 - h.t / h.life)); h.mesh.rotation.z += dt * 6 * (h.mesh.scale.x < 0 ? 1 : -1);
      done = h.t >= h.life;
    } else if (h.type === 'goo' || h.type === 'strike') {
      done = updateLabHazard(h, dt);
    } else if (h.type === 'plunger' || h.type === 'flail') {
      done = updateJokeHazard(h, dt);
    } else if (h.type === 'wave') {
      h.x += h.dir * 10 * dt;
      h.mesh.position.x = h.x; h.mesh.scale.y = 1 + Math.sin(h.t * 30) * 0.15;
      h.mesh.material.opacity = Math.max(0, 0.85 - h.t * 0.6);
      if (Math.random() < 30 * dt) burst(h.x, 0.1, 1, 3, [1, 0.9, 0.7]);
      if (hero.onGround && hero.y < 0.4 && Math.abs(hero.x - h.x) < 0.7) hurtHero(16, h.x - h.dir);
      if (h.t > 1.3 || h.x < 0 || h.x > G.length) done = true;
    }
    if (done) { if (h.mesh.parent) h.mesh.parent.remove(h.mesh); h.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); hazards.splice(i, 1); }
  }
}
const SANTA_MOVES = ['bombs', 'laser', 'slash', 'slam', 'drones'];
function updateSanta(e, dt) {
  const toward = hero.x - e.x;
  if (!e.laser) { makeLaser(e); dotBeam(e.laser, ['#ff2a1a', '#fff4ee']); }
  // festive-horror intro the first time you get close
  if (!e.announced) {
    e.vx = 0;
    if (Math.abs(toward) < 14 && !hero.dead) {
      e.announced = true; e.introT = 3.0; e.st = { mode: 'intro', t: 3.0, i: 0, n: 0 };
      Snd.santa();
      showMsg('SANTA CLAWS 9000 IS COMING TO TOWN', "He knows if you've been naughty", 3);
      const fl = document.getElementById('flash'); fl.style.background = '#ff2a2a'; fl.style.opacity = '0.45';
      setTimeout(() => { fl.style.opacity = '0'; setTimeout(() => { fl.style.background = ''; }, 200); }, 140);
      [0, 650, 1300].forEach((ms, k) => setTimeout(() => { if (!e.dead) { popText(e.x + 0.4, e.y + e.h + 0.3 + k * 0.2, 'HO.', '#ff4a3a', true); G.shake = Math.max(G.shake, 0.25); } }, ms));
    }
  } else {
    const S = e.st;
    const rage = e.hp < e.maxHp * 0.5 ? 1.4 : 1;
    if (rage > 1 && !e.raged) { e.raged = true; Snd.roar(); popText(e.x, e.y + e.h + 0.4, 'NAUGHTY LIST: YOU', '#ff4a3a', true); }
    S.t -= dt * (S.mode === 'laser' ? 1 : rage);
    const L = e.laser.userData;
    e.laser.visible = false;
    if (S.mode === 'intro') {
      e.vx = 0; e.dir = Math.sign(toward) || e.dir;
      e.mesh.material.color.setRGB(1, 0.75 + 0.25 * Math.abs(Math.sin(G.time * 8)), 0.75 + 0.25 * Math.abs(Math.sin(G.time * 8)));
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.2; }
    } else if (S.mode === 'walk') {
      e.dir = Math.sign(toward) || e.dir;
      e.vx = Math.abs(toward) < 3.2 ? -e.dir * e.spd * 0.6 : e.dir * e.spd * rage;
      if (S.t <= 0) {
        S.mode = SANTA_MOVES[S.i++ % SANTA_MOVES.length]; S.n = 0; S.face = e.dir;
        S.t = { bombs: 1.6, laser: 1.7, slash: 1.5, slam: 1.6, drones: 1.0 }[S.mode];
        G.santaStats[S.mode] = (G.santaStats[S.mode] || 0) + 1;
      }
    } else if (S.mode === 'bombs') {
      e.vx = 0; e.dir = Math.sign(toward) || e.dir;
      if (S.n < 3 && S.t < 1.45 - S.n * 0.4) { throwPresent(e); S.n++; }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.8; }
    } else if (S.mode === 'laser') {
      e.vx = 0; e.dir = S.face;
      const by = e.y + 0.62 * (e.h / 2.95); // candy-cane muzzle height: jump it
      e.laser.position.set(e.x + e.dir * 1.75, by, 0.45); e.laser.scale.x = e.dir;
      e.laser.visible = true;
      const firing = S.t < 0.8;
      L.tell.visible = !firing; L.beam.visible = L.glowM.visible = firing;
      if (!firing) { L.tell.material.opacity = 0.3 + 0.6 * Math.abs(Math.sin(G.time * 25)); if (S.n === 0) { S.n = 1; Snd.charge(); popText(e.x, e.y + e.h, 'NAUGHTY.', '#ff4a3a'); } }
      else {
        if (S.n === 1) { S.n = 2; Snd.roar(); G.shake = Math.max(G.shake, 0.3); }
        L.glowM.material.opacity = 0.25 + Math.random() * 0.2;
        const ahead = (hero.x - e.x) * e.dir > 0;
        if (ahead && hero.y < by + 0.25 && hero.y + hero.h * 0.85 > by - 0.25) hurtHero(20, e.x);
      }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.6; }
    } else if (S.mode === 'slash') {
      // bayonet lunge: flash the blade, charge forward, big sweeping cut
      const el = 1.5 - S.t, by = e.y + 0.62 * (e.h / 2.95);
      e.dir = S.face;
      if (el < 0.45) {
        e.vx = 0;
        if (S.n === 0) { S.n = 1; say(e, pick(['SLEIGH TIME.', 'YULE BE SORRY.', 'CUT FROM THE NICE LIST.']), 1.2); Snd.charge(); }
        if (Math.random() < 0.5) burst(e.x + e.dir * 2.3, by, 1, 3, [1, 1, 1]);
      } else if (el < 0.8) {
        e.vx = (hero.x - e.x) * e.dir > 2.4 ? e.dir * 10 : 0;
        if (S.n === 1 && el > 0.6) {
          S.n = 2; Snd.dash(); Snd.throw(); G.shake = Math.max(G.shake, 0.25);
          const arc = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.9, 22, 1, -1.1, 2.2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
          arc.position.set(e.x + e.dir * 1.2, by + 0.4, 0.45); arc.scale.x = e.dir; stageRoot.add(arc);
          hazards.push({ type: 'fx', mesh: arc, t: 0, life: 0.25, owner: e, off: 1.2, oy: 0.4 });
          const ahead = (hero.x - e.x) * e.dir;
          if (ahead > -0.5 && ahead < 4.2 && hero.y < by + 1.8) { hurtHero(18, e.x); if (hero.hurtT > 0.6) popText(hero.x, hero.y + hero.h + 0.5, 'SLASHED!', '#ff4a3a', true); }
        }
      } else e.vx = 0;
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.6; }
    } else if (S.mode === 'slam') {
      if (S.n === 0) { e.vy = 12.5; e.y = Math.max(e.y, 0.01); S.n = 1; Snd.jump(); e.dir = Math.sign(toward) || e.dir; }
      e.vx = S.n === 1 ? e.dir * 3.2 : 0;
      if (S.n === 1 && e.y <= 0 && e.vy <= 0 && S.t < 1.45) {
        S.n = 2; shockwave(e.x - 1.3, -1); shockwave(e.x + 1.3, 1);
        G.shake = Math.max(G.shake, 0.7); G.hitStop = Math.max(G.hitStop, 0.06);
        Snd.roar(); Snd.noise(0.5, 0.25, 260, 'lowpass');
        burst(e.x, 0.2, 30, 8, [0.85, 0.75, 0.6]);
      }
      if (S.t <= 0 && S.n === 2) { S.mode = 'walk'; S.t = 1.8; }
    } else if (S.mode === 'drones') {
      e.vx = 0;
      if (S.n === 0) {
        S.n = 1;
        const alive = G.enemies.filter(d => d.kind === 'drone' && !d.dead).length;
        for (let k = 0; k < Math.min(3, 5 - alive); k++) {
          const d = spawnEnemy({ kind: 'drone', x: e.x - e.dir * 0.5 + (k - 1) * 1.2, y: e.y + e.h * 0.9 + k * 0.4 });
          if (d) { d.dir = Math.sign(toward) || 1; burst(d.x, d.y + 0.5, 8, 4, [1, 0.3, 0.2]); }
        }
        Snd.alarm();
        popText(e.x, e.y + e.h + 0.3, 'ON, DASHER!', '#ff4a3a', true);
      }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 2.0; }
    }
    if (S.mode !== 'intro') e.mesh.material.color.setRGB(1, e.hurtT > 0 ? 0.45 : 1, e.hurtT > 0 ? 0.45 : 1);
  }
  bossBody(e, dt);
}

// ---------- DOC RODSWELL: grappling hook, goo flasks, glitchy time-skip gadget, lab-experiment minions ----------
const PROF_MOVES = ['hook', 'chop', 'flasks', 'glitch', 'minions'];
function profU(e) { return e.h / 3.18; } // world units per authoring unit
function makeRope() {
  const g = new THREE.Group();
  const rope = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.07), new THREE.MeshBasicMaterial({ color: 0x8a9098 }));
  rope.geometry.translate(0.5, 0, 0);
  const head = propMesh('hook', 1.6);
  g.add(rope, head); g.userData = { rope, head }; g.visible = false;
  stageRoot.add(g);
  return g;
}
function throwFlask(e, tx) {
  const g = new THREE.Group(); g.add(propMesh('flask', 1.5));
  const u = profU(e), x = e.x + e.dir * 0.4 * u, y = e.y + 2.3 * u;
  const T = 0.9 + Math.random() * 0.25;
  g.position.set(x, y, 0.3); stageRoot.add(g);
  hazards.push({ type: 'present', flask: true, mesh: g, x, y, vx: (tx - x) / T, vy: (0 - y) / T + 14 * T, t: 0 });
  Snd.throw();
}
function gooPuddle(x) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.3), new THREE.MeshBasicMaterial({ color: 0x5dff3a, transparent: true, opacity: 0.75, depthWrite: false }));
  m.position.set(x, 0.1, 0.3); stageRoot.add(m);
  hazards.push({ type: 'goo', mesh: m, x, t: 0 });
}
function zapStrike(x) {
  const g = new THREE.Group();
  const tell = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.18), new THREE.MeshBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.6, depthWrite: false }));
  tell.position.y = 0.09;
  const bolt = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 9), new THREE.MeshBasicMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  bolt.position.y = 4.5; bolt.visible = false;
  g.add(tell, bolt); g.position.set(x, 0, 0.4); stageRoot.add(g);
  hazards.push({ type: 'strike', mesh: g, x, t: 0, tell, bolt });
}
function updateLabHazard(h, dt) {
  if (h.type === 'goo') {
    h.mesh.scale.y = 1 + Math.sin(h.t * 12) * 0.2; h.mesh.material.opacity = Math.max(0, 0.75 - Math.max(0, h.t - 2.2) * 1.5);
    if (Math.random() < 10 * dt) burst(h.x + (Math.random() - 0.5) * 2, 0.2, 1, 2, [0.4, 1, 0.3]);
    if (hero.onGround && hero.y < 0.3 && Math.abs(hero.x - h.x) < 1.1 && h.t < 2.4) hurtHero(8, h.x);
    return h.t > 2.7;
  }
  if (h.type === 'strike') {
    const fire = h.t > 0.7;
    h.tell.material.opacity = fire ? 0 : 0.3 + 0.6 * Math.abs(Math.sin(h.t * 25));
    h.bolt.visible = fire && h.t < 0.95; h.bolt.scale.x = 0.6 + Math.random() * 0.8;
    if (fire && !h.boom) { h.boom = true; Snd.zap(); G.shake = Math.max(G.shake, 0.25); burst(h.x, 0.2, 12, 6, [0.7, 0.9, 1]); }
    if (fire && h.t < 0.95 && Math.abs(hero.x - h.x) < 0.75 && hero.y < 6) hurtHero(14, h.x);
    return h.t > 1.0;
  }
  return true;
}
function updateProf(e, dt) {
  const toward = hero.x - e.x, u = profU(e);
  if (!e.rope) e.rope = makeRope();
  if (!e.announced) {
    e.vx = 0;
    if (Math.abs(toward) < 14 && !hero.dead) {
      e.announced = true; e.st = { mode: 'intro', t: 3.0, i: 0, n: 0 };
      Snd.prof();
      showMsg('DOC RODSWELL HAS ENTERED THE LAB', 'Safety third!', 3);
      const fl = document.getElementById('flash'); fl.style.background = '#fff27a'; fl.style.opacity = '0.4';
      setTimeout(() => { fl.style.opacity = '0'; setTimeout(() => { fl.style.background = ''; }, 200); }, 140);
      ['SCIENCE!', 'MORE SCIENCE!!', 'VIOLENT SCIENCE!!!'].forEach((t, k) => setTimeout(() => { if (!e.dead) { say(e, t, 0.9); Snd.zap(); G.shake = Math.max(G.shake, 0.2); } }, k * 900));
    }
  } else {
    const S = e.st;
    const rage = e.hp < e.maxHp * 0.5 ? 1.35 : 1;
    if (rage > 1 && !e.raged) { e.raged = true; Snd.prof(); say(e, 'MY HAIR IS ON FIRE. ALSO YOU\'RE DOOMED.', 2); }
    S.t -= dt * rage;
    e.rope.visible = false;
    if (S.mode === 'intro') {
      e.vx = 0; e.dir = Math.sign(toward) || e.dir;
      const k = 0.75 + 0.25 * Math.abs(Math.sin(G.time * 8)); e.mesh.material.color.setRGB(1, 1, k);
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.2; }
    } else if (S.mode === 'walk') {
      e.dir = Math.sign(toward) || e.dir;
      e.vx = Math.abs(toward) < 3 ? -e.dir * e.spd * 0.6 : e.dir * e.spd * rage;
      if (S.t <= 0) {
        S.mode = PROF_MOVES[S.i++ % PROF_MOVES.length]; S.n = 0; S.face = e.dir;
        S.t = { hook: 1.6, chop: 1.6, flasks: 1.7, glitch: 2.0, minions: 1.2 }[S.mode];
        G.profStats[S.mode] = (G.profStats[S.mode] || 0) + 1;
      }
    } else if (S.mode === 'hook') {
      // wind up, fling the hook along the ground-ish line, reel in whatever it caught
      e.vx = 0; e.dir = S.face;
      const ox = e.x + e.dir * 0.6 * u, oy = e.y + 2.05 * u;
      const reach = 8.5, el = 1.6 - S.t;
      let len = 0;
      if (el < 0.35) { if (S.n === 0) { S.n = 1; say(e, 'COME HERE, SPECIMEN!', 1.2); Snd.charge(); } }
      else if (el < 0.7) { len = reach * (el - 0.35) / 0.35; if (S.n === 1) { S.n = 2; Snd.throw(); } }
      else len = Math.max(0, reach * (1 - (el - 0.7) / 0.6));
      const ty = Math.max(0.7, oy - len * 0.25);
      if (len > 0) {
        const hx = ox + e.dir * len, ang = Math.atan2(ty - oy, hx - ox);
        e.rope.visible = true; e.rope.position.set(ox, oy, 0.38);
        const L = Math.hypot(hx - ox, ty - oy);
        e.rope.userData.rope.scale.x = L; e.rope.userData.rope.rotation.z = ang;
        e.rope.userData.head.position.set(Math.cos(ang) * L, Math.sin(ang) * L, 0.01); e.rope.userData.head.rotation.z = ang; e.rope.userData.head.scale.y = e.dir;
        const dx = hero.x - hx, dy = (hero.y + hero.h * 0.5) - ty;
        if (!S.caught && el < 1.0 && dx * dx + dy * dy < 1.1 && hero.hurtT <= 0 && hero.invT <= 0 && hero.dashI <= 0 && !hero.dead) {
          S.caught = true; hurtHero(12, hx + e.dir); hero.vx = -e.dir * 13; hero.vy = Math.max(hero.vy, 4);
          popText(hero.x, hero.y + hero.h + 0.6, 'YOINK!', '#d8dce2', true); Snd.catch();
        }
      }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.6; S.caught = false; }
    } else if (S.mode === 'chop') {
      // steps in with the bloody hook raised overhead, then hacks it straight down in front of him
      const el = 1.6 - S.t;
      if (el < 0.65) {
        e.dir = S.face = Math.sign(toward) || e.dir; e.pose = 4;
        e.vx = Math.abs(toward) > 2.2 ? e.dir * 4.2 : 0;
        if (S.n === 0) { S.n = 1; say(e, pick(['HOLD STILL, SPECIMEN!', 'THIS WON\'T HURT. MUCH.', 'TIME FOR A BIOPSY!']), 1.2); Snd.charge(); }
        const k = 0.6 + 0.4 * Math.abs(Math.sin(G.time * 22)); e.mesh.material.color.setRGB(1, k, k);
      } else {
        e.vx = 0; e.dir = S.face; e.pose = el < 1.25 ? 5 : -1;
        if (S.n === 1) {
          S.n = 2; Snd.land(); Snd.bonk(); G.shake = Math.max(G.shake, 0.35);
          const gx = e.x + e.dir * 1.05 * u;
          burst(gx, 0.15, 14, 6, [0.75, 0.05, 0.05]); burst(gx, 0.15, 8, 5, [0.9, 0.9, 0.95]);
          const near = (hero.x - e.x) * e.dir;
          if (near > -0.2 && near < 1.55 * u + hero.w * 0.5 && hero.y < e.y + 1.6 * u) {
            hurtHero(16, e.x); hero.vx = e.dir * 9; hero.vy = Math.max(hero.vy, 5);
            popText(hero.x, hero.y + hero.h + 0.6, 'CHOP!', '#ff3a2a', true);
          }
        }
      }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.6; e.pose = -1; }
    } else if (S.mode === 'flasks') {
      e.vx = 0; e.dir = Math.sign(toward) || e.dir;
      if (S.n < 3 && S.t < 1.5 - S.n * 0.4) { throwFlask(e, hero.x + (S.n - 1) * 1.8 + hero.vx * 0.3); S.n++; if (S.n === 1) say(e, 'TASTE-TEST TIME!', 1.2); }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.8; }
    } else if (S.mode === 'glitch') {
      // the chest gadget malfunctions: he flickers, skips through time to behind you, then calls down zaps
      e.vx = 0;
      if (S.n === 0) { S.n = 1; say(e, 'UH OH. NOT AGAIN.', 1.0); Snd.zap(); }
      if (S.t > 1.4) e.mesh.visible = Math.floor(G.time * 30) % 2 === 0;
      else if (S.n === 1) {
        S.n = 2; e.mesh.visible = true;
        burst(e.x, e.y + e.h * 0.5, 24, 8, [0.6, 0.85, 1]);
        const side = hero.facing || 1, nx = hero.x - side * 4.5;
        e.x = Math.max(3, Math.min(G.length - 3, nx)); e.dir = Math.sign(hero.x - e.x) || 1;
        burst(e.x, e.y + e.h * 0.5, 24, 8, [0.6, 0.85, 1]); Snd.zap();
        popText(e.x, e.y + e.h + 0.3, 'TIME SKIP!', '#9ad8ff', true);
      } else if (S.n === 2 && S.t < 1.1) {
        S.n = 3;
        for (let k = 0; k < 3; k++) setTimeout(() => { if (!e.dead && G.mode === 'play') zapStrike(Math.max(1, Math.min(G.length - 1, hero.x + (k - 1) * 2.2 + (Math.random() - 0.5)))); }, k * 220);
      }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 2.0; e.mesh.visible = true; }
    } else if (S.mode === 'minions') {
      e.vx = 0;
      if (S.n === 0) {
        S.n = 1;
        const alive = G.enemies.filter(d => d.labPet && !d.dead).length;
        const kinds = ['slime', 'eyeball', 'rat'];
        for (let k = 0; k < Math.min(2, 4 - alive); k++) {
          const kind = kinds[(S.i + k) % kinds.length];
          const d = spawnEnemy({ kind, x: e.x + (k ? 1 : -1) * 1.6, y: kind === 'eyeball' ? 2.6 : undefined });
          if (d) { d.labPet = true; d.dir = Math.sign(toward) || 1; burst(d.x, d.y + 0.5, 10, 5, [0.4, 1, 0.3]); }
        }
        Snd.alarm(); say(e, 'RISE, MY LAB EXPERIMENTS!', 1.3);
      }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 2.0; }
    }
    if (S.mode !== 'intro' && S.mode !== 'chop') e.mesh.material.color.setRGB(1, e.hurtT > 0 ? 0.45 : 1, e.hurtT > 0 ? 0.45 : 1);
    if (S.mode !== 'chop') e.pose = -1;
  }
  bossBody(e, dt);
  const fr = FRAMES[KINDS[e.kind].file];
  if (fr) e.mesh.material.map = fr[e.pose >= 0 ? e.pose : Math.floor(e.anim || 0) % 4];
}

// ---------- DOOMSLAB (final boss): blade-stab ground shock, spider-bot swarm, falling slabs, low blade sweep ----------
const GOLEM_MOVES = ['stab', 'swarm', 'quake', 'sweep'];
function golemU(e) { return e.h / (4.45 * 1.06); }
let boltTex = null;
function makeBoltTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 192; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 150, 4, 64, 150, 90); g.addColorStop(0, 'rgba(160,210,255,0.8)'); g.addColorStop(1, 'rgba(60,120,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 192);
  for (let k = 0; k < 4; k++) {
    x.strokeStyle = k ? 'rgba(170,220,255,0.9)' : '#ffffff'; x.lineWidth = k ? 3 : 6; x.shadowColor = '#7ab8ff'; x.shadowBlur = 12;
    x.beginPath(); let px = 64 + (k - 1.5) * 18, py = 192; x.moveTo(px, py);
    while (py > 10) { py -= 14 + Math.random() * 18; px += (Math.random() - 0.5) * 34; x.lineTo(px, py); } x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function electricWave(x, dir) {
  if (!boltTex) boltTex = makeBoltTex();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.9), new THREE.MeshBasicMaterial({ map: boltTex, color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.set(x, 0.95, 0.35); stageRoot.add(m);
  hazards.push({ type: 'ewave', mesh: m, x, dir, t: 0 });
}
function fallingSlab(x) {
  const g = new THREE.Group();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
  shadow.position.y = 0.08;
  const rock = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.75, 0.5), new THREE.MeshStandardMaterial({ color: 0x3a3430, roughness: 0.9, metalness: 0.3 }));
  rock.position.y = 11; rock.rotation.set(0.3, 0.4, Math.random());
  g.add(shadow, rock); g.position.set(x, 0, 0.3); stageRoot.add(g);
  hazards.push({ type: 'slab', mesh: g, x, t: 0, rock, shadow, vy: 0 });
}
function spawnSwarm(e, n) {
  const P = PROPS.bot, N = 150;
  const mat = new THREE.MeshBasicMaterial({ map: P.frames[0], transparent: true, alphaTest: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(P.w, P.h), mat, N);
  mesh.frustumCulled = false; stageRoot.add(mesh);
  const bots = [];
  const h = { type: 'swarm', mesh, bots, t: 0, owner: e, toSpawn: n, N, mat, dummy: new THREE.Object3D(), popped: 0 };
  hazards.push(h); G.golemStats.bots = (G.golemStats.bots || 0) + n;
  return h;
}
function updateSwarm(h, dt) {
  const e = h.owner, u = golemU(e);
  // the hive keeps spitting bots while the chest is open
  if (h.toSpawn > 0 && e && !e.dead && e.chestOpen) {
    const k = Math.min(h.toSpawn, Math.ceil(dt * 70));
    for (let i = 0; i < k && h.bots.length < h.N; i++) {
      h.bots.push({ x: e.x + e.dir * 0.2 * u + (Math.random() - 0.5) * 0.8 * u, y: e.y + 2.65 * u + (Math.random() - 0.5) * 0.4 * u, vx: e.dir * (2 + Math.random() * 7) + (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 7, t: 0, spd: 2.6 + Math.random() * 3.2, s: 0.7 + Math.random() * 0.6, alive: true, hop: Math.random() * 2 });
      h.toSpawn--;
    }
  }
  h.mat.map = PROPS.bot.frames[Math.floor(h.t * 14) % 2];
  const D = h.dummy; let alive = 0;
  const hitX = hero.x + hero.facing * (mounted() ? 1.3 : 0.8);
  for (let i = 0; i < h.N; i++) {
    const b = h.bots[i];
    if (!b || !b.alive) { D.position.set(0, -50, 0); D.scale.set(0, 0, 0); D.updateMatrix(); h.mesh.setMatrixAt(i, D.matrix); continue; }
    b.t += dt; alive++;
    b.vy -= 22 * dt; b.y += b.vy * dt; b.x += b.vx * dt;
    if (b.y <= 0) {
      b.y = 0; b.vy = 0;
      const want = Math.sign(hero.x - b.x) * b.spd * (Math.abs(hero.x - b.x) < 0.3 ? 0.2 : 1);
      b.vx += (want + Math.sin(b.t * 9 + i) * 1.4 - b.vx) * Math.min(1, 6 * dt);
      b.hop -= dt; if (b.hop <= 0) { b.hop = 0.6 + Math.random() * 1.6; b.vy = 3 + Math.random() * 5; }
    }
    b.x = Math.max(0.5, Math.min(G.length - 0.5, b.x));
    // hero contact
    const dx = hero.x - b.x, dy = (hero.y + 0.4) - b.y;
    if (Math.abs(dx) < hero.w * 0.5 + 0.15 && Math.abs(dy) < 0.6) { if (hero.hurtT <= 0 && hero.invT <= 0 && hero.dashI <= 0 && !hero.dead) { hurtHero(5, b.x); b.alive = false; burst(b.x, b.y + 0.15, 5, 3, [1, 0.4, 0.2]); } }
    // squashed by melee, slime or the shield
    if (b.alive && atk.active > 0 && Math.abs(b.x - hitX) < 1.5 && Math.abs(b.y - hero.y) < 1.6) b.alive = false;
    if (b.alive && disc.state !== 'held' && Math.hypot(b.x - disc.x, b.y + 0.15 - disc.y) < 0.85) b.alive = false;
    if (b.alive && b.t > 9) b.alive = false;
    if (!b.alive) { h.popped++; if (Math.random() < 0.5) burst(b.x, b.y + 0.15, 4, 3, [0.7, 0.9, 1]); if (h.popped % 4 === 0) { Snd.bonk(); addScore(10); } }
    const fl = b.vx < 0 ? -1 : 1;
    D.position.set(b.x, b.y + PROPS.bot.h * b.s * 0.5, 0.32 + (i % 7) * 0.002);
    D.scale.set(fl * b.s, b.s, 1); D.rotation.set(0, 0, b.y > 0.05 ? b.vy * 0.04 * fl : 0); D.updateMatrix(); h.mesh.setMatrixAt(i, D.matrix);
  }
  h.mesh.instanceMatrix.needsUpdate = true;
  h.alive = alive;
  return h.toSpawn <= 0 && alive === 0 && h.t > 1;
}
function updateGolemHazard(h, dt) {
  if (h.type === 'swarm') return updateSwarm(h, dt);
  if (h.type === 'ewave') {
    h.x += h.dir * 12 * dt;
    h.mesh.position.x = h.x; h.mesh.scale.set((Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 0.4), 0.8 + Math.random() * 0.45, 1); h.mesh.position.y = 0.95 * h.mesh.scale.y;
    h.mesh.material.opacity = Math.max(0, 0.95 - h.t * 0.5);
    if (Math.random() < 40 * dt) burst(h.x, 0.15, 1, 4, [0.6, 0.85, 1]);
    if (hero.y < 0.6 && Math.abs(hero.x - h.x) < 0.8) hurtHero(18, h.x - h.dir);
    return h.t > 1.6 || h.x < 0 || h.x > G.length;
  }
  if (h.type === 'slab') {
    const fallAt = 0.75;
    h.shadow.material.opacity = Math.min(0.55, 0.15 + h.t * 0.5); h.shadow.scale.x = 0.5 + Math.min(1, h.t / fallAt) * 0.6;
    if (h.t > fallAt && !h.landed) {
      h.vy -= 40 * dt; h.rock.position.y += h.vy * dt; h.rock.rotation.z += dt * 3;
      if (h.rock.position.y <= 0.38) {
        h.landed = true; h.rock.position.y = 0.38; h.lt = 0; Snd.land(); Snd.noise(0.25, 0.18, 300, 'lowpass'); G.shake = Math.max(G.shake, 0.3);
        burst(h.x, 0.3, 14, 6, [0.5, 0.45, 0.4]);
        if (Math.abs(hero.x - h.x) < 0.95 && hero.y < 1.4) hurtHero(16, h.x);
      }
    }
    if (h.landed) { h.lt += dt; h.rock.material.opacity = 1; if (h.lt > 1.2) { h.rock.scale.multiplyScalar(Math.pow(0.02, dt)); } }
    return h.landed && h.lt > 1.8;
  }
  return true;
}
// the pre-fight cutscene: full-screen video over the paused game. It can't be skipped: it plays to the end
// every time the final boss fight starts. If the browser blocks autoplay, a big TAP TO PLAY button appears.
let CUTSCENE_SRC = 'video/boss-cutscene2.mp4';
// the offline build inlines the video as a data: URI; phones play a Blob URL far more smoothly, so convert it once
if (CUTSCENE_SRC.startsWith('data:')) {
  try {
    const b64 = CUTSCENE_SRC.slice(CUTSCENE_SRC.indexOf(',') + 1), bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    CUTSCENE_SRC = URL.createObjectURL(new Blob([u8], { type: 'video/mp4' }));
  } catch (e) { /* keep the data: URI */ }
}
function playCutscene(done) {
  const box = document.getElementById('cutscene'), v = document.getElementById('cutVid'), tap = document.getElementById('cutTap');
  const prev = G.mode; G.mode = 'cutscene'; G.cutsceneShown = (G.cutsceneShown || 0) + 1;
  Snd.quiet = true; clearInput();
  let finished = false, lastT = -1, stuck = 0;
  const finish = () => {
    if (finished) return; finished = true;
    clearInterval(watch);
    v.pause(); box.classList.remove('on'); tap.classList.remove('on');
    removeEventListener('keydown', onKey, true); box.removeEventListener('pointerdown', onTap);
    Snd.quiet = false; clearInput();
    if (G.mode === 'cutscene') G.mode = prev;
    done();
  };
  const tryPlay = () => {
    v.muted = Snd.muted;
    const p = v.play();
    if (p && p.then) p.then(() => tap.classList.remove('on')).catch(() => tap.classList.add('on'));
  };
  // keys are swallowed (no skipping); a tap only starts playback when the browser blocked it
  const onKey = (ev) => { if (ev.code === 'KeyM') return; ev.preventDefault(); ev.stopImmediatePropagation(); if (v.paused) tryPlay(); };
  const onTap = (ev) => { ev.preventDefault(); if (v.paused) tryPlay(); };
  addEventListener('keydown', onKey, true); box.addEventListener('pointerdown', onTap);
  v.onended = finish;
  v.onerror = finish; // a missing or broken video must never trap the player
  // safety net: if playback stalls (no progress for 25 s while it should be playing), carry on
  const watch = setInterval(() => {
    if (v.paused) { stuck = 0; return; }
    if (v.currentTime === lastT) { stuck += 0.5; if (stuck >= 25) finish(); } else { stuck = 0; lastT = v.currentTime; }
  }, 500);
  if (!v.src || !v.src.includes(CUTSCENE_SRC.slice(-40))) v.src = CUTSCENE_SRC;
  try { v.currentTime = 0; } catch (e) { /* not loaded yet */ }
  box.classList.add('on');
  tryPlay();
  G.cutsceneFinish = finish; // test hook only
}
function updateGolem(e, dt) {
  const toward = hero.x - e.x, u = golemU(e);
  e.pose = -1; e.chestOpen = false;
  if (!e.announced) {
    e.vx = 0;
    if (Math.abs(toward) < 16 && !hero.dead && G.mode === 'play') {
      e.announced = true; e.st = { mode: 'intro', t: 3.6, i: 0, n: 0 };
      Snd.roar(); Snd.alarm();
      showMsg('DOOMSLAB HAS AWOKEN', 'Nothing works. Fix it with violence.', 3.6);
      const fl = document.getElementById('flash'); fl.style.background = '#2a4aff'; fl.style.opacity = '0.5';
      setTimeout(() => { fl.style.opacity = '0'; setTimeout(() => { fl.style.background = ''; }, 200); }, 160);
      [0, 800, 1600].forEach((ms, k) => setTimeout(() => { if (!e.dead) { G.shake = Math.max(G.shake, 0.45 + k * 0.15); Snd.noise(0.4, 0.22, 200, 'lowpass'); Snd.land(); burst(e.x + (k - 1) * 1.2, 0.2, 18, 7, [0.6, 0.55, 0.5]); popText(e.x, e.y + e.h + 0.2 + k * 0.3, ['BOOM.', 'BOOM.', 'B O O M .'][k], '#8ab0ff', true); } }, ms));
      setTimeout(() => { if (!e.dead) say(e, 'YOU DENTED MY MINIONS. I WILL DENT YOU.', 2.4); }, 2300);
    }
  } else {
    const S = e.st;
    const rage = e.hp < e.maxHp * 0.5 ? 1.35 : 1;
    if (rage > 1 && !e.raged) { e.raged = true; Snd.roar(); G.shake = 0.6; say(e, 'SYSTEM: EXTREMELY ANNOYED.', 2); }
    S.t -= dt * rage;
    if (S.mode === 'intro') {
      e.vx = 0; e.dir = Math.sign(toward) || e.dir; e.pose = Math.floor(G.time * 3) % 2 ? 6 : 0;
      const k = 0.7 + 0.3 * Math.abs(Math.sin(G.time * 8)); e.mesh.material.color.setRGB(k, k, 1);
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.2; }
    } else if (S.mode === 'walk') {
      e.dir = Math.sign(toward) || e.dir;
      e.vx = Math.abs(toward) < 3.5 ? -e.dir * e.spd * 0.5 : e.dir * e.spd * rage;
      if (S.t <= 0) {
        S.mode = GOLEM_MOVES[S.i++ % GOLEM_MOVES.length]; S.n = 0; S.face = e.dir;
        S.t = { stab: 1.9, swarm: 3.2, quake: 2.0, sweep: 1.6 }[S.mode];
        G.golemStats[S.mode] = (G.golemStats[S.mode] || 0) + 1;
      }
    } else if (S.mode === 'stab') {
      // raise the blade (crackling), drive it into the floor, shock waves run both ways
      e.vx = 0; e.dir = S.face;
      const el = 1.9 - S.t, tipX = e.x + e.dir * 1.25 * u;
      if (el < 0.75) {
        e.pose = 6;
        if (S.n === 0) { S.n = 1; Snd.charge(); say(e, 'GROUNDING YOU.', 1.0); }
        if (Math.random() < 0.6) burst(e.x + e.dir * 1.4 * u, e.y + 4.1 * u, 1, 4, [0.6, 0.85, 1]);
      } else {
        e.pose = 5;
        if (S.n === 1) {
          S.n = 2; Snd.zap(); Snd.roar(); G.shake = Math.max(G.shake, 0.7); G.hitStop = Math.max(G.hitStop, 0.06);
          burst(tipX, 0.2, 30, 9, [0.6, 0.85, 1]);
          electricWave(tipX - 0.5, -1); electricWave(tipX + 0.5, 1);
          if (Math.abs(hero.x - tipX) < 1.3 && hero.y < 2) hurtHero(22, tipX);
        }
        if (rage > 1 && S.n === 2 && el > 1.35) { S.n = 3; electricWave(tipX - 0.5, -1); electricWave(tipX + 0.5, 1); Snd.zap(); }
      }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.8; }
    } else if (S.mode === 'swarm') {
      // chest doors swing open and the hive pours out spider bots
      e.vx = 0; e.dir = Math.sign(toward) || e.dir;
      const el = 3.2 - S.t;
      if (el > 0.3 && el < 2.6) { e.pose = 4; e.chestOpen = true; }
      if (S.n === 0 && el > 0.3) { S.n = 1; Snd.alarm(); say(e, 'RELEASE THE MILLIONS.', 1.6); const live = hazards.filter(h => h.type === 'swarm').reduce((a, h) => a + (h.alive || 0) + h.toSpawn, 0); spawnSwarm(e, Math.max(30, Math.min(110, 140 - live))); }
      if (e.chestOpen && Math.random() < 0.5) Snd.tone ? Snd.tone(1800 + Math.random() * 900, 0.03, 'square', 0.015) : 0;
      if (S.t <= 0) { S.mode = 'walk'; S.t = 2.2; }
    } else if (S.mode === 'quake') {
      // a huge stomp shakes slabs loose from the ceiling
      e.dir = Math.sign(toward) || e.dir;
      if (S.n === 0) { S.n = 1; e.vy = 9; Snd.jump(); }
      e.vx = S.n === 1 ? e.dir * 1.5 : 0;
      if (S.n === 1 && e.y <= 0 && e.vy <= 0 && S.t < 1.8) {
        S.n = 2; G.shake = Math.max(G.shake, 0.8); Snd.roar(); Snd.noise(0.6, 0.25, 220, 'lowpass');
        burst(e.x, 0.2, 30, 8, [0.6, 0.55, 0.5]);
        const n = rage > 1 ? 6 : 5;
        for (let k = 0; k < n; k++) setTimeout(() => { if (!e.dead && G.mode === 'play') fallingSlab(Math.max(1, Math.min(G.length - 1, hero.x + (k - (n - 1) / 2) * 1.9 + (Math.random() - 0.5) * 0.8))); }, k * 160);
      }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.8; }
    } else if (S.mode === 'sweep') {
      // low blade sweep across the floor: jump it
      const el = 1.6 - S.t; e.dir = S.face;
      if (el < 0.5) { e.vx = 0; if (S.n === 0) { S.n = 1; say(e, 'MIND YOUR ANKLES.', 1.0); Snd.charge(); } if (Math.random() < 0.5) burst(e.x + e.dir * 1.5 * u, 0.4, 1, 3, [1, 1, 1]); }
      else if (el < 0.9) {
        e.vx = (hero.x - e.x) * e.dir > 3 ? e.dir * 8 : 0; e.pose = 5;
        if (S.n === 1 && el > 0.65) {
          S.n = 2; Snd.dash(); Snd.throw(); G.shake = Math.max(G.shake, 0.3);
          const arc = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.9, 24, 1, -0.6, 1.2), new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
          arc.position.set(e.x, 0.3, 0.45); arc.scale.set(e.dir, 0.45, 1); stageRoot.add(arc);
          hazards.push({ type: 'fx', mesh: arc, t: 0, life: 0.3, owner: e, off: 0, oy: 0 });
          const ahead = (hero.x - e.x) * e.dir;
          if (ahead > -0.5 && ahead < 5.2 && hero.y < 1.1) hurtHero(20, e.x);
        }
      } else e.vx = 0;
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.6; }
    }
    if (S.mode !== 'intro') e.mesh.material.color.setRGB(1, e.hurtT > 0 ? 0.45 : 1, e.hurtT > 0 ? 0.45 : 1);
  }
  bossBody(e, dt);
  const fr = FRAMES[KINDS[e.kind].file];
  if (fr) e.mesh.material.map = fr[e.pose >= 0 ? e.pose : Math.floor(e.anim || 0) % 4];
}
function golemFinale(e) {
  clearHazards();
  e.mesh.visible = true; e.finale = true;
  say({ x: e.x, y: e.y, h: e.h, dead: false }, 'SYSTEM: CRUMBLING.', 2.4);
  for (let i = 0; i < 16; i++) setTimeout(() => {
    burst(e.x + (Math.random() - 0.5) * 4, e.y + 0.5 + Math.random() * e.h * 0.9, 26, 10, i % 3 === 0 ? [0.6, 0.8, 1] : i % 3 === 1 ? [1, 0.5, 0.2] : [0.6, 0.55, 0.5]);
    G.shake = Math.max(G.shake, 0.6); Snd.hit(); if (i % 3 === 0) Snd.zap();
    e.mesh.material.color.setRGB(1, i % 2 ? 0.5 : 1, i % 2 ? 0.5 : 1);
    e.mesh.position.x = e.x + (Math.random() - 0.5) * 0.3;
  }, i * 150);
  setTimeout(() => {
    e.mesh.visible = false; e.finale = false;
    for (let k = 0; k < 4; k++) burst(e.x + (k - 1.5) * 1.2, e.y + e.h * 0.5, 50, 14, [1, 0.9, 0.7]);
    G.shake = 1; Snd.roar(); Snd.win();
    const fl = document.getElementById('flash'); fl.style.background = '#ffffff'; fl.style.opacity = '0.85';
    setTimeout(() => { fl.style.opacity = '0'; setTimeout(() => { fl.style.background = ''; }, 300); }, 220);
    showMsg('DOOMSLAB IS OFFICIALLY SCRAP', 'Walk to the exit. You earned it.', 3);
  }, 2500);
}

// shared big-boss physics: ground only (too heavy for platforms), mesh, animation, contact damage
function bossBody(e, dt) {
  e.vy -= 28 * dt; e.y += e.vy * dt;
  if (e.y <= 0) { e.y = 0; e.vy = 0; e.onGround = true; } else e.onGround = false;
  e.x = Math.max(2, Math.min(G.length - 2, e.x + e.vx * dt));
  e.mesh.position.set(e.x, e.y + e.h / 2, 0);
  e.mesh.scale.x = e.dir < 0 ? -1 : 1;
  const fr = FRAMES[KINDS[e.kind].file];
  if (fr) { e.anim = (e.anim || 0) + dt * (2 + Math.abs(e.vx) * 1.5); e.mesh.material.map = fr[Math.floor(e.anim) % fr.length]; }
  if (!hero.dead && hero.hurtT <= 0 && hero.invT <= 0 && hero.dashI <= 0) {
    if (aabbOverlap(hero.x - hero.w / 2, hero.y, hero.w, hero.h * 0.85, e.x - e.w * 0.4, e.y, e.w * 0.8, e.h * 0.85)) hurtHero(e.dmg, e.x);
  }
}

// ---------- SGT. WHISKERS-9: fish-pill spray, pounce, hairball grenade, headband laser ----------
function fishPill(x, y, ang, spd = 11) {
  const g = new THREE.Group();
  const capA = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.18, 4, 8), new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
  capA.rotation.z = Math.PI / 2;
  const half = new THREE.Mesh(new THREE.SphereGeometry(0.112, 8, 6, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xf8f4ea }));
  half.rotation.y = -Math.PI / 2; half.position.x = 0.09;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.2, 3), new THREE.MeshBasicMaterial({ color: 0xff6a1a }));
  tail.rotation.z = Math.PI / 2; tail.position.x = -0.25;
  const eyeM = new THREE.Mesh(new THREE.CircleGeometry(0.025, 6), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  eyeM.position.set(0.14, 0.03, 0.12);
  g.add(capA, half, tail, eyeM);
  g.rotation.z = ang;
  g.position.set(x, y, 0.35);
  stageRoot.add(g);
  hazards.push({ type: 'pill', mesh: g, x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, t: 0 });
}
function hairball(e) {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), new THREE.MeshBasicMaterial({ color: 0x6a5032 }));
  const fuzz = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), new THREE.MeshBasicMaterial({ color: 0x8a6a44, wireframe: true }));
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff3020 }));
  pin.position.y = 0.36;
  g.add(ball, fuzz, pin);
  const x = e.x + e.dir * e.w * 0.45, y = e.y + e.h * 0.6;
  const T = 1.0 + Math.random() * 0.3;
  const tx = hero.x + hero.vx * 0.4;
  g.position.set(x, y, 0.3); stageRoot.add(g);
  hazards.push({ type: 'present', big: true, mesh: g, x, y, vx: (tx - x) / T, vy: (0 - y) / T + 14 * T, t: 0, fuse: pin });
  Snd.noise(0.2, 0.12, 300, 'lowpass');
}
function updateCat(e, dt) {
  const toward = hero.x - e.x;
  if (!e.laser) {
    makeLaser(e);
    const L = e.laser.userData;
    L.beam.scale.y = 0.5; dotBeam(e.laser, ['#ff2a1a']);
  }
  const sc = e.h / 2.3;
  const head = () => ({ x: e.x + e.dir * 1.15 * sc, y: e.y + 1.5 * sc });
  if (!e.announced) {
    e.vx = 0; e.mesh.visible = false;
    if (Math.abs(toward) < 13 && !hero.dead) {
      // drops in from the sky
      e.announced = true; e.mesh.visible = true;
      e.y = 9; e.vy = -4; e.st = { mode: 'intro', t: 2.6, i: 0, n: 0 };
      Snd.cat();
      showMsg('STEVIE TRIPOD HAS ENTERED THE MISSION', 'Three legs. Nine lives. Zero mercy.', 3);
    }
    e.mesh.position.set(e.x, e.y + e.h / 2, 0);
    return;
  }
  const S = e.st;
  const rage = e.hp < e.maxHp * 0.5 ? 1.4 : 1;
  if (rage > 1 && !e.raged) { e.raged = true; Snd.cat(); popText(e.x, e.y + e.h + 0.4, 'NOW IT\'S PERSONAL', '#ff4a3a', true); }
  S.t -= dt * (S.mode === 'laser' ? 1 : rage);
  const L = e.laser.userData;
  e.laser.visible = false;
  e.mesh.scale.y = 1;
  if (S.mode === 'intro') {
    e.vx = 0; e.dir = Math.sign(toward) || e.dir;
    if (e.onGround && S.n === 0) {
      S.n = 1; G.shake = Math.max(G.shake, 0.6); burst(e.x, 0.2, 30, 8, [0.85, 0.75, 0.6]); Snd.roar();
      setTimeout(() => { if (!e.dead) { popText(e.x + e.dir, e.y + e.h + 0.2, 'MEOW.', '#ff4a3a', true); Snd.cat(); } }, 500);
    }
    if (S.t <= 0) { S.mode = 'walk'; S.t = 1.0; }
  } else if (S.mode === 'walk') {
    e.dir = Math.sign(toward) || e.dir;
    e.vx = Math.abs(toward) < 3.6 ? -e.dir * e.spd * 0.7 : e.dir * e.spd * rage;
    if (S.t <= 0) {
      S.mode = ['pills', 'pounce', 'hairball', 'laser'][S.i++ % 4]; S.n = 0; S.face = e.dir;
      S.t = { pills: 1.4, pounce: 1.7, hairball: 1.4, laser: 1.6 }[S.mode];
      G.catStats[S.mode] = (G.catStats[S.mode] || 0) + 1;
    }
  } else if (S.mode === 'pills') {
    e.vx = 0; e.dir = Math.sign(toward) || e.dir;
    // fan of fish pills from the back-mounted launcher, aimed at you
    if (S.n < 6 && S.t < 1.25 - S.n * 0.14) {
      const mx = e.x + e.dir * 0.4 * sc, my = e.y + 1.58 * sc;
      const base = Math.atan2(hero.y + 0.7 - my, hero.x - mx);
      fishPill(mx, my, base + (S.n - 2.5) * 0.09);
      Snd.tone(900 - S.n * 60, 0.06, 'square', 0.04, 400);
      S.n++;
    }
    if (S.t <= 0) { S.mode = 'walk'; S.t = 1.6; }
  } else if (S.mode === 'pounce') {
    if (S.n === 0) { e.vx = 0; e.mesh.scale.y = 0.86; e.dir = Math.sign(toward) || e.dir; if (S.t < 1.3) { S.n = 1; e.vy = 12; e.vx = Math.max(-11, Math.min(11, (hero.x - e.x) / 0.85)); Snd.dash(); popText(e.x, e.y + e.h, 'HSSS!', '#ff4a3a'); } }
    else if (S.n === 1 && e.onGround && e.vy <= 0) {
      S.n = 2; e.vx = 0; shockwave(e.x - 1.4, -1); shockwave(e.x + 1.4, 1);
      G.shake = Math.max(G.shake, 0.55); Snd.roar(); burst(e.x, 0.2, 24, 7, [0.85, 0.75, 0.6]);
    }
    if (S.t <= 0 && S.n === 2) { S.mode = 'walk'; S.t = 1.6; }
  } else if (S.mode === 'hairball') {
    e.vx = 0; e.dir = Math.sign(toward) || e.dir;
    if (S.n === 0 && S.t < 1.1) { S.n = 1; hairball(e); e.mesh.scale.y = 0.92; }
    if (S.n === 1 && S.t < 0.6) { S.n = 2; hairball(e); }
    if (S.t <= 0) { S.mode = 'walk'; S.t = 1.6; }
  } else if (S.mode === 'laser') {
    e.vx = 0; e.dir = S.face;
    const h = head();
    if (S.n === 0) { S.n = 1; S.tx = hero.x; S.ty = hero.y + 0.6; Snd.charge(); popText(h.x, h.y + 0.6, 'TARGET LOCKED', '#ff4a3a'); }
    const ang = Math.atan2(S.ty - h.y, S.tx - h.x);
    e.laser.position.set(h.x, h.y, 0.45); e.laser.scale.x = 1; e.laser.rotation.z = ang;
    e.laser.visible = true;
    const firing = S.t < 0.7;
    L.tell.visible = !firing; L.beam.visible = L.glowM.visible = firing;
    if (!firing) L.tell.material.opacity = 0.3 + 0.6 * Math.abs(Math.sin(G.time * 25));
    else {
      if (S.n === 1) { S.n = 2; Snd.roar(); G.shake = Math.max(G.shake, 0.3); }
      L.glowM.material.opacity = 0.25 + Math.random() * 0.2;
      // distance from the hero's middle to the beam ray
      const px = hero.x - h.x, py = hero.y + hero.h * 0.45 - h.y;
      const along = px * Math.cos(ang) + py * Math.sin(ang);
      const perp = Math.abs(-px * Math.sin(ang) + py * Math.cos(ang));
      if (along > 0 && perp < 0.3 + hero.h * 0.35) hurtHero(18, e.x);
      if (Math.random() < 0.5) { const d = Math.min(24, Math.max(0, (0 - h.y) / Math.sin(ang || 1e-3))); if (d > 0 && d < 24) burst(h.x + Math.cos(ang) * d, 0.1, 2, 3, [1, 0.4, 0.2]); }
    }
    if (S.t <= 0) { S.mode = 'walk'; S.t = 1.6; e.laser.rotation.z = 0; }
  }
  if (S.mode !== 'intro') e.mesh.material.color.setRGB(1, e.hurtT > 0 ? 0.45 : 1, e.hurtT > 0 ? 0.45 : 1);
  bossBody(e, dt);
}

// ---------- MAJOR GLARE: red eye laser, shield throw, stomp, lightning volley ----------
function plasmaOrb(x, y, ang, spd = 8) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf0d0ff }));
  const halo = new THREE.Mesh(new THREE.CircleGeometry(0.45, 14), new THREE.MeshBasicMaterial({ color: 0xa040ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(halo, core); g.position.set(x, y, 0.35); stageRoot.add(g);
  hazards.push({ type: 'pill', orb: true, mesh: g, x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, t: 0 });
}
function throwShield(e) {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), new THREE.MeshBasicMaterial({ color: 0x3a2456 }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.8, 24, 1, 0, Math.PI * 1.4), new THREE.MeshBasicMaterial({ color: 0xd8a0ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  const glowM = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), new THREE.MeshBasicMaterial({ color: 0x9a40ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(glowM, disc, ring);
  const x = e.x - e.dir * 0.4, y = e.y + 1.4;
  g.position.set(x, y, 0.35); stageRoot.add(g);
  hazards.push({ type: 'boomer', mesh: g, x, y, ox: x, oy: y, dir: e.dir, t: 0, owner: e, hit: false });
  Snd.dash(); Snd.charge();
}
function updateMech(e, dt) {
  const toward = hero.x - e.x;
  if (!e.laser) {
    makeLaser(e);
    const L = e.laser.userData;
    L.beam.scale.y = 0.8; dotBeam(e.laser, ['#ff2414']);
  }
  const sc = e.h / 3.35;
  const eye = () => ({ x: e.x + e.dir * 0.16 * sc, y: e.y + 2.3 * sc });
  const muzzle = () => ({ x: e.x + e.dir * 1.85 * sc, y: e.y + 1.02 * sc });
  if (!e.announced) {
    e.vx = 0;
    e.mesh.material.color.setRGB(0.25, 0.25, 0.3); // powered down until you get close
    if (Math.abs(toward) < 13 && !hero.dead) {
      e.announced = true; e.st = { mode: 'intro', t: 3.0, i: 0, n: 0 };
      Snd.alarm(); setTimeout(() => Snd.roar(), 600);
      showMsg('MAJOR GLARE IS ONLINE', 'One eye. Zero chill.', 3);
      [0, 500, 1000].forEach((ms, k) => setTimeout(() => { if (!e.dead) { popText(e.x, e.y + e.h + 0.2 + k * 0.25, ['BOOTING...', 'TARGET: SMALL ORB', 'EXTERMINATE.'][k], '#c88aff', true); G.shake = Math.max(G.shake, 0.2 + k * 0.1); } }, ms));
    }
  } else {
    const S = e.st;
    const rage = e.hp < e.maxHp * 0.5 ? 1.35 : 1;
    if (rage > 1 && !e.raged) { e.raged = true; Snd.roar(); popText(e.x, e.y + e.h + 0.4, 'OVERCLOCK', '#c88aff', true); }
    S.t -= dt * (S.mode === 'beam' ? 1 : rage);
    const L = e.laser.userData;
    e.laser.visible = false;
    if (S.mode === 'intro') {
      e.vx = 0; e.dir = Math.sign(toward) || e.dir;
      const k = Math.min(1, (3 - S.t) / 2.2);
      e.mesh.material.color.setRGB(0.25 + 0.75 * k, 0.25 + 0.75 * k, 0.3 + 0.7 * k);
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.0; }
    } else if (S.mode === 'walk') {
      e.dir = Math.sign(toward) || e.dir;
      e.vx = Math.abs(toward) < 3.8 ? -e.dir * e.spd * 0.6 : e.dir * e.spd * rage;
      if (Math.random() < dt * 2) G.shake = Math.max(G.shake, 0.08);
      if (S.t <= 0) {
        S.mode = ['beam', 'shield', 'stomp', 'volley'][S.i++ % 4]; S.n = 0; S.face = e.dir;
        S.t = { beam: 1.9, shield: 2.4, stomp: 1.7, volley: 1.5 }[S.mode];
        G.mechStats[S.mode] = (G.mechStats[S.mode] || 0) + 1;
      }
    } else if (S.mode === 'beam') {
      // the eye charges, then sweeps a thick red laser from the ground up toward where you were
      e.vx = 0; e.dir = S.face;
      const m = eye();
      if (S.n === 0) { S.n = 1; Snd.charge(); popText(m.x, m.y + 1.0, 'EYE LASER: CHARGING', '#ff4a3a'); S.a0 = Math.atan2(0.2 - m.y, (hero.x - m.x) * 0.5 + e.dir * 2); S.a1 = Math.atan2(hero.y + 1.2 - m.y, hero.x - m.x); }
      const firing = S.t < 1.0;
      const k = firing ? Math.min(1, (1.0 - S.t) / 0.8) : 0;
      const ang = S.a0 + (S.a1 - S.a0) * k;
      e.laser.position.set(m.x, m.y, 0.45); e.laser.scale.x = Math.sin(ang) < -0.02 ? Math.min(1, (m.y - 0.05) / -Math.sin(ang) / 24) : 1; e.laser.rotation.z = ang;
      e.laser.visible = true;
      L.tell.visible = !firing; L.beam.visible = L.glowM.visible = firing;
      if (!firing) { L.tell.material.opacity = 0.3 + 0.6 * Math.abs(Math.sin(G.time * 25)); if (Math.random() < 20 * dt) burst(m.x, m.y, 1, 2, [1, 0.3, 0.2]); }
      else {
        if (S.n === 1) { S.n = 2; Snd.roar(); G.shake = Math.max(G.shake, 0.35); }
        L.glowM.material.opacity = 0.3 + Math.random() * 0.25;
        const px = hero.x - m.x, py = hero.y + hero.h * 0.45 - m.y;
        const along = px * Math.cos(ang) + py * Math.sin(ang);
        const perp = Math.abs(-px * Math.sin(ang) + py * Math.cos(ang));
        if (along > 0 && perp < 0.4 + hero.h * 0.35) hurtHero(20, e.x);
        if (Math.sin(ang) < -0.02 && Math.random() < 0.6) { const d = (m.y - 0.05) / -Math.sin(ang); if (d < 24) burst(m.x + Math.cos(ang) * d, 0.1, 2, 3, [1, 0.35, 0.15]); }
      }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.6; e.laser.rotation.z = 0; e.laser.scale.x = 1; }
    } else if (S.mode === 'shield') {
      e.vx = 0; e.dir = Math.sign(toward) || e.dir;
      if (S.n === 0 && S.t < 2.2) { S.n = 1; throwShield(e); popText(e.x, e.y + e.h, 'CATCH.', '#c88aff'); }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.4; }
    } else if (S.mode === 'stomp') {
      e.vx = 0;
      // three heavy stomps, each sending shockwaves along the ground
      const marks = [1.3, 0.85, 0.4];
      if (S.n < 3 && S.t < marks[S.n]) {
        shockwave(e.x - 1.6, -1); shockwave(e.x + 1.6, 1);
        G.shake = Math.max(G.shake, 0.5); Snd.roar(); burst(e.x + e.dir * 0.5, 0.2, 20, 7, [0.8, 0.6, 0.45]);
        S.n++;
      }
      e.mesh.scale.y = 1 - Math.max(0, Math.sin((S.t % 0.45) / 0.45 * Math.PI)) * 0.05;
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.6; e.mesh.scale.y = 1; }
    } else if (S.mode === 'volley') {
      e.vx = 0; e.dir = Math.sign(toward) || e.dir;
      if (S.n < 5 && S.t < 1.3 - S.n * 0.18) {
        const m = muzzle();
        const base = Math.atan2(hero.y + 0.7 - m.y, hero.x - m.x);
        plasmaOrb(m.x, m.y, base + (S.n - 2) * 0.16, 8 + S.n * 0.6);
        Snd.tone(220 + S.n * 40, 0.12, 'sawtooth', 0.05, 900); burst(m.x, m.y, 4, 3, [0.75, 0.4, 1]);
        S.n++;
      }
      if (S.t <= 0) { S.mode = 'walk'; S.t = 1.6; }
    }
    if (S.mode !== 'intro') e.mesh.material.color.setRGB(1, e.hurtT > 0 ? 0.45 : 1, e.hurtT > 0 ? 0.45 : 1);
  }
  bossBody(e, dt);
}

function aabbOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function collideWorld(ent, dt) {
  ent.y += ent.vy * dt;
  let grounded = false;
  if (ent.y < 0) { ent.y = 0; if (ent.vy < 0) ent.vy = 0; grounded = true; }
  if (ent.dropT > 0) ent.dropT -= dt;
  for (const p of G.platforms) {
    if (ent.dropT > 0) break; // dropping through a ledge
    const feet = ent.y, left = ent.x - ent.w / 2, right = ent.x + ent.w / 2;
    const pL = p.x - p.w / 2, pR = p.x + p.w / 2;
    if (right > pL && left < pR) {
      if (ent.vy <= 0.15 && feet >= p.y - 0.7 && feet <= p.y + 0.16) {
        ent.y = p.y; ent.vy = 0; grounded = true;
      }
    }
  }
  if (ent.y > 7.4) { ent.y = 7.4; if (ent.vy > 0) ent.vy = 0; }
  ent.onGround = grounded;
  ent.x = Math.max(0.6, Math.min(G.length - 0.6, ent.x + ent.vx * dt));
}

function aimDir() {
  let ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let ay = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  if (ax === 0 && ay === 0) { ax = hero.facing; ay = hero.flying ? 0 : 0; }
  const len = Math.hypot(ax, ay) || 1;
  hero.aimX = ax / len; hero.aimY = ay / len;
  if (ax !== 0) hero.facing = Math.sign(ax);
  return { x: hero.aimX, y: hero.aimY };
}

// ROLEZ TIME WARP: a charged shield throw slows every enemy and hazard to a crawl for a few seconds
const WARP_TIME = 3.2, WARP_CD = 12, WARP_K = 0.25;
function startWarp() {
  if (!G.warpOn || G.warpCd > 0 || G.warpT > 0) return;
  G.warpT = WARP_TIME; G.warpCd = WARP_CD; G.warps++; G.warpTick = 0;
  Snd.warp(); popText(hero.x, hero.y + 2.3, 'TIME WARP!', '#8fd0ff', true);
  document.getElementById('warpFx').classList.add('on');
}
function updateWarp(dt) {
  if (G.warpT > 0) {
    G.warpT = Math.max(0, G.warpT - dt);
    G.warpTick -= dt; if (G.warpTick <= 0) { G.warpTick = 0.5; Snd.tick((G.warps + Math.floor(G.warpT * 2)) % 2 === 0); }
    if (G.warpT <= 0) { document.getElementById('warpFx').classList.remove('on'); popText(hero.x, hero.y + 2.3, 'TIME RESUMES', '#8fd0ff'); }
  } else G.warpCd = Math.max(0, G.warpCd - dt);
  const el = document.getElementById('warp');
  const txt = !G.warpOn ? 'OFF (T)' : G.warpT > 0 ? 'ACTIVE' : G.warpCd > 0 ? Math.ceil(G.warpCd) + 's' : 'READY';
  if (el.textContent !== txt) { el.textContent = txt; el.className = !G.warpOn ? 'off' : (G.warpCd > 0 && G.warpT <= 0) ? 'cool' : ''; }
}
function toggleWarp() {
  G.warpOn = !G.warpOn;
  if (!G.warpOn && G.warpT > 0) { G.warpT = 0; document.getElementById('warpFx').classList.remove('on'); }
  popText(hero.x, hero.y + 2.3, G.warpOn ? 'TIME WARP ON' : 'TIME WARP OFF', '#8fd0ff');
}
function throwDisc(charge) {
  if (disc.state !== 'held' || hero.dead || G.mode !== 'play') return false;
  const cost = charge >= 0.35 ? 12 : 6;
  if (hero.sta < cost * 0.5) return false;
  hero.sta = Math.max(0, hero.sta - cost);
  const dir = aimDir();
  const charged = charge >= 0.35;
  const speed = charged ? 26 : 22;
  disc.state = 'fly'; disc.t = 0; disc.hits = new Set();
  disc.charged = charged; disc.pierce = charged; disc.caught = false;
  if (charged) startWarp();
  disc.x = handX() + dir.x * 0.35; disc.y = handY() + dir.y * 0.25;
  disc.vx = dir.x * speed; disc.vy = dir.y * speed;
  trailPos.length = 0;
  Snd.throw();
  if (charged) { Snd.charge(); burst(disc.x, disc.y, 10, 5, [1, 0.85, 0.35]); }
  return true;
}

function catchDisc() {
  disc.state = 'held'; disc.charged = false; disc.pierce = false; disc.charging = false; disc.charge = 0; disc.vx = 0; disc.vy = 0;
  chain.visible = false; trailMesh.visible = false;
  hero.sta = Math.min(hero.maxSta, hero.sta + 5);
  disc.caught = true;
  Snd.catch();
  burst(handX(), handY(), 8, 4, [1, 0.95, 0.6]);
}

function updateDisc(dt) {
  const hx = handX();
  const hy = handY();
  if (disc.state === 'held') {
    if (disc.charging) {
      disc.charge = Math.min(1, disc.charge + dt * 1.35);
      if (disc.charge >= 1) throwDisc(1);
    }
    disc.x = hx; disc.y = hy;
    const pulse = (disc.charging ? 1 + disc.charge * 0.55 : 1) * SHIELD_S;
    discMesh.position.set(disc.x, disc.y, 0.08);
    discMesh.scale.setScalar(pulse);
    discMesh.userData.spin.rotateZ(dt * (disc.charging ? 14 + disc.charge * 18 : 7));
    discMesh.userData.tick(dt, disc.charging ? 1 + disc.charge * 3 : 0);
    discMesh.userData.halo.material.opacity = disc.charging ? 0.35 + disc.charge * 0.55 : 0.5;
    discMesh.userData.halo.material.color.set(disc.charging && disc.charge > 0.35 ? 0xffffff : DIAL_HEX[dialTier()]);
    if (discMesh.userData.flashT > 0) { discMesh.userData.flashT -= dt; discMesh.userData.halo.material.opacity = 0.95; discMesh.scale.setScalar((1 + discMesh.userData.flashT * 0.5) * SHIELD_S); }
    chain.visible = false; trailMesh.visible = false; discMesh.visible = true;
    return;
  }

  // slight homing while flying out
  if (disc.state === 'fly') {
    let best = null, bestD = 9;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const ex = e.x, ey = e.y + e.h * 0.45;
      const dx = ex - disc.x, dy = ey - disc.y;
      const d = Math.hypot(dx, dy);
      const spd = Math.hypot(disc.vx, disc.vy) || 1;
      const align = (dx * disc.vx + dy * disc.vy) / (d * spd);
      if (d < bestD && align > 0.15) { best = e; bestD = d; }
    }
    if (best) {
      const ex = best.x - disc.x, ey = (best.y + best.h * 0.45) - disc.y;
      const d = Math.hypot(ex, ey) || 1;
      const steer = disc.charged ? 10 : 16;
      disc.vx += (ex / d) * steer * dt;
      disc.vy += (ey / d) * steer * dt;
      const sp = Math.hypot(disc.vx, disc.vy), cap = disc.charged ? 28 : 23;
      if (sp > cap) { disc.vx *= cap / sp; disc.vy *= cap / sp; }
    }
  }

  disc.t += dt;
  disc.x += disc.vx * dt; disc.y += disc.vy * dt;
  discMesh.position.set(disc.x, disc.y, 0.35);
  discMesh.scale.setScalar((disc.charged ? 1.55 : 1.05) * SHIELD_S);
  discMesh.userData.spin.rotateZ(dt * (disc.charged ? 28 : 24));
  discMesh.userData.tick(dt, 2);
  discMesh.userData.halo.material.opacity = disc.charged ? 0.85 : 0.62;
  discMesh.userData.halo.material.color.set(DIAL_HEX[dialTier()]);
  chain.visible = true; discMesh.visible = true;

  trailPos.push({ x: disc.x, y: disc.y });
  if (trailPos.length > TRAIL_N) trailPos.shift();
  for (let i = 0; i < TRAIL_N; i++) {
    const rec = trailPos[i];
    if (!rec || i >= trailPos.length - 2) { _s.setScalar(0); _p.set(0, -30, 0); }
    else {
      const k = (i + 1) / trailPos.length;
      _p.set(rec.x, rec.y, 0.2);
      _s.setScalar(0.55 + k * 0.9);
    }
    _m.compose(_p, _q.identity(), _s);
    trailMesh.setMatrixAt(i, _m);
  }
  trailMesh.instanceMatrix.needsUpdate = true;
  trailMesh.visible = trailPos.length > 1;

  for (const e of G.enemies) {
    if (e.dead || disc.hits.has(e)) continue;
    const dx = disc.x - e.x, dy = disc.y - (e.y + e.h * 0.45);
    const r = 0.9 + Math.max(e.w, e.h) * 0.42;
    if (dx * dx + dy * dy < r * r) {
      disc.hits.add(e);
      const dmg = (disc.charged ? 36 : 26) * (e.boss ? 0.85 : 1);
      damageEnemy(e, dmg, Math.sign(disc.vx) || hero.facing, disc.charged ? 9 : 5.5, { slime: 4 });
      if (disc.charged) { const fl = document.getElementById('flash'); fl.style.opacity = '0.35'; setTimeout(() => { fl.style.opacity = '0'; }, 60); }
      Snd.hit(); Snd.spark();
      G.shake = disc.charged ? 0.32 : 0.22;
      G.hitStop = disc.charged || e.boss ? 0.07 : 0.045;
      burst(disc.x, disc.y, disc.charged ? 18 : 12, disc.charged ? 8 : 6, e.boss ? [1, 0.45, 0.15] : [1, 0.8, 0.3]);
      if (!disc.pierce) disc.state = 'return';
    }
  }

  const dist = Math.hypot(disc.x - hx, disc.y - hy);
  if (disc.state === 'fly') {
    const maxR = disc.charged ? 13 : 8.8;
    const maxT = disc.charged ? 0.7 : 0.42;
    if (dist > maxR || disc.t > maxT || disc.x < -0.5 || disc.x > G.length + 0.5 || disc.y < -1 || disc.y > 11) {
      disc.state = 'return';
    }
  }
  if (disc.state === 'return') {
    const a = Math.atan2(hy - disc.y, hx - disc.x);
    const sp = 32;
    disc.vx = Math.cos(a) * sp; disc.vy = Math.sin(a) * sp;
    const canCatch = dist < 1.85;
    if (canCatch && input.throwPressed) { catchDisc(); return; }
    if (dist < 0.5 || disc.t > 1.5) catchDisc();
  }

  // chain
  const from = new THREE.Vector3(hx, hy, 0.2), to = new THREE.Vector3(disc.x, disc.y, 0.3);
  const sag = Math.min(1.15, from.distanceTo(to) * 0.1);
  let prev = from.clone();
  for (let i = 0; i < CHAIN_N; i++) {
    const k = (i + 1) / CHAIN_N;
    const pt = new THREE.Vector3().lerpVectors(from, to, k);
    pt.y -= Math.sin(k * Math.PI) * sag;
    const mid = new THREE.Vector3().lerpVectors(prev, pt, 0.5);
    const dir = new THREE.Vector3().subVectors(pt, prev);
    if (dir.lengthSq() < 1e-8) dir.set(1, 0, 0);
    _q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    _s.set(1, 1, 1);
    _m.compose(mid, _q, _s);
    chain.setMatrixAt(i, _m);
    prev.copy(pt);
  }
  chain.instanceMatrix.needsUpdate = true;
}

function killEnemy(e) {
  if (e.dead) return;
  e.dead = true; e.hp = 0; e.mesh.visible = false;
  G.gold += e.gold; G.valor += e.valor;
  G.slime = Math.min(100, G.slime + 10);
  const pts = e.kind === 'fire-drake' || e.golem ? 10000 : e.mini ? 2500 : e.valor * 100;
  addScore(pts, e.x, e.y + e.h + 0.3);
  burst(e.x, e.y + e.h * 0.5, e.boss ? 40 : 20, e.boss ? 10 : 7, e.boss ? [1, 0.5, 0.2] : [1, 0.9, 0.5]);
  G.hitStop = Math.max(G.hitStop, e.boss ? 0.18 : 0.06);
  G.shake = Math.max(G.shake, e.boss ? 0.6 : 0.22);
  Snd.pop(); Snd.pickup();
  if (e.mech) {
    clearHazards(); if (e.laser) e.laser.visible = false;
    for (let i = 0; i < 8; i++) setTimeout(() => { burst(e.x + (Math.random() - 0.5) * 4, e.y + 0.5 + Math.random() * 4, 26, 10, i % 2 ? [0.75, 0.35, 1] : [1, 0.6, 0.25]); G.shake = Math.max(G.shake, 0.6); Snd.hit(); }, i * 130);
    popText(e.x, e.y + e.h, 'SYSTEM... FAILURE', '#c88aff', true);
  }
  if (e.cat) {
    clearHazards(); if (e.laser) e.laser.visible = false;
    for (let i = 0; i < 6; i++) setTimeout(() => { burst(e.x + (Math.random() - 0.5) * 3.5, e.y + 0.5 + Math.random() * 2.5, 24, 9, i % 2 ? [1, 0.55, 0.2] : [1, 0.9, 0.6]); G.shake = Math.max(G.shake, 0.5); Snd.hit(); }, i * 140);
    popText(e.x, e.y + e.h, 'mrrow... 8 lives left', '#ff8a5a', true);
  }
  if (e.golem) golemFinale(e);
  if (e.prof) {
    clearHazards(); if (e.rope) e.rope.visible = false;
    for (let i = 0; i < 6; i++) setTimeout(() => { burst(e.x + (Math.random() - 0.5) * 2.5, e.y + 0.5 + Math.random() * 4, 24, 9, i % 2 ? [0.4, 1, 0.3] : [1, 0.95, 0.4]); G.shake = Math.max(G.shake, 0.5); Snd.zap(); }, i * 140);
    G.enemies.filter(d => d.labPet && !d.dead).forEach(d => setTimeout(() => killEnemy(d), 300 + Math.random() * 500));
    say({ x: e.x, y: e.y, h: e.h, dead: false }, 'I SHOULD HAVE READ THE MANUAL...', 2.2);
  }
  if (e.santa) {
    clearHazards(); if (e.laser) e.laser.visible = false;
    for (let i = 0; i < 6; i++) setTimeout(() => { burst(e.x + (Math.random() - 0.5) * 3, e.y + 0.5 + Math.random() * 3, 24, 9, i % 2 ? [1, 0.3, 0.2] : [1, 0.9, 0.6]); G.shake = Math.max(G.shake, 0.5); Snd.hit(); }, i * 140);
    popText(e.x, e.y + e.h, 'HO... ho... h', '#ff6a5a', true);
  }
  if (e.mini) { Snd.win(); showMsg(e.name.toUpperCase() + ' DEFEATED', 'The way ahead is open   +' + pts, 2.2); }
  if (walrus.state === 'gone') {
    walrus.earn++;
    if (walrus.earn >= walrus.need) {
      walrus.state = 'returning';
      const halfW = (camera.right - camera.left) / 2;
      walrus.x = Math.max(1, G.camX - halfW - 1.5); walrus.y = 0; walrus.t = 0;
      Snd.walrus();
      showMsg('GARF IS COMING BACK!', 'Hold your ground', 1.8);
      return;
    }
    popText(hero.x, hero.y + 1.8, 'GARF ' + walrus.earn + '/' + walrus.need, '#9fe');
  }
  if (e.mini) return;
  if (!e.boss && e.kind !== 'drone') comedicDeath(e);
  const QUIPS = ['TWEAKED', 'DECOMMISSIONED', 'SCRAPPED', 'UNPLUGGED', 'RECALLED', 'PATCHED OUT', 'BONKED'];
  showMsg(e.name.toUpperCase() + ' ' + QUIPS[(Math.random() * QUIPS.length) | 0], '+' + pts + ' points', 1.4);
}

function hurtHero(dmg, fromX) {
  if (hero.hurtT > 0 || hero.invT > 0 || hero.dashI > 0 || hero.dead || G.mode !== 'play') return;
  const wasMounted = mounted();
  if (wasMounted) { dmg = Math.round(dmg * 0.6); walrus.grit--; walrus.regen = 0; }
  hero.hp -= dmg; hero.hurtT = 0.7;
  popText(hero.x, hero.y + hero.h + 0.2, '-' + dmg, '#ff6a6a');
  G.hitStop = Math.max(G.hitStop, 0.05);
  hero.vx += (hero.x < fromX ? -1 : 1) * 6.5;
  hero.vy = Math.max(hero.vy, 3.2);
  hero.flying = false;
  Snd.hurt(); G.shake = 0.26;
  document.getElementById('hurt').style.opacity = '1';
  setTimeout(() => { document.getElementById('hurt').style.opacity = '0'; }, 180);
  if (hero.hp <= 0) {
    hero.hp = 0; hero.dead = true; hero.flying = false; G.mode = 'dead'; G.deadT = 0;
    G.lives--;
    Snd.die();
    if (G.lives > 0) showMsg('YOU HAVE FALLEN', G.lives + (G.lives === 1 ? ' life' : ' lives') + ' left. Press any key or tap to go again', 60);
    else showMsg('YOU HAVE FALLEN', 'No lives left', 60);
  } else if (wasMounted && walrus.grit <= 0) dismount(true);
}

function updateHero(dt) {
  if (hero.dead) { hero.vy -= 28 * dt; hero.y = Math.max(0, hero.y + hero.vy * dt); return; }

  if (hero.onGround) hero.coyote = 0.1; else hero.coyote = Math.max(0, hero.coyote - dt);
  if (input.jumpPressed) hero.jumpBuf = 0.12; else hero.jumpBuf = Math.max(0, hero.jumpBuf - dt);
  hero.dashCool = Math.max(0, hero.dashCool - dt);
  hero.dashI = Math.max(0, hero.dashI - dt);
  hero.hurtT = Math.max(0, hero.hurtT - dt);
  hero.invT = Math.max(0, hero.invT - dt);
  if (input.ridePressed) tryRide();
  if (input.attackPressed) meleeStart();
  hero.landSquash = Math.max(0, hero.landSquash - dt * 3.2);
  if (hero.dashT > 0) hero.dashT = Math.max(0, hero.dashT - dt);

  const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const riding = mounted();
  if (move !== 0 && hero.dashT <= 0 && hero.slideT <= 0) hero.facing = move;

  // dash (on Garf it's a longer, faster tusk charge)
  if (input.dashPressed && hero.dashCool <= 0 && hero.sta >= 14 && (hero.onGround || hero.coyote > 0) && !hero.flying) {
    hero.vx = hero.facing * (riding ? 19 : 16.5);
    hero.dashT = riding ? 0.2 : 0.15; hero.dashCool = riding ? 0.42 : 0.48; hero.dashI = riding ? 0.22 : 0.16;
    hero.sta -= 14; hero.coyote = 0; hero.landSquash = 0.28; hero.slideT = 0;
    Snd.dash(); burst(hero.x, hero.y + 0.5, 8, 4, riding ? [0.45, 1, 0.3] : [1, 0.85, 0.5]);
  }

  // belly slide: on Garf, tap Down while running to whoosh along on his slimy belly, plowing through enemies
  const downTap = input.down && !hero.downWas; hero.downWas = input.down;
  if (riding && downTap && hero.onGround && hero.slideT <= 0 && hero.dashT <= 0 && Math.abs(hero.vx) > 3.5 && hero.sta >= 10 && !disc.charging) {
    hero.slideT = 0.62; hero.slideHit = new Set(); hero.sta -= 10; hero.dashI = Math.max(hero.dashI, 0.3);
    hero.facing = Math.sign(hero.vx) || hero.facing;
    hero.vx = hero.facing * Math.max(Math.abs(hero.vx), 13.5);
    hero.landSquash = 0.2; Snd.thwoop ? Snd.thwoop() : Snd.dash();
    popText(hero.x, hero.y + 2.0, 'BELLY SLIDE!', '#7dff4a');
    G.slides = (G.slides || 0) + 1;
  }
  if (hero.slideT > 0) {
    hero.slideT = Math.max(0, hero.slideT - dt);
    if (!hero.onGround || !riding) hero.slideT = 0;
    hero.vx = hero.facing * Math.max(6.5, Math.abs(hero.vx) * Math.pow(0.35, dt));
    if (Math.random() < 30 * dt) burst(hero.x - hero.facing * 0.9, 0.08, 1, 2.5, [0.4, 1, 0.3]);
    for (const e of G.enemies) {
      if (e.dead || hero.slideHit.has(e)) continue;
      if (aabbOverlap(hero.x - hero.w / 2 - 0.3, hero.y, hero.w + 0.6, 1.1, e.x - e.w / 2, e.y, e.w, e.h * 0.8)) {
        hero.slideHit.add(e); damageEnemy(e, e.boss ? 14 : 26, hero.facing, 9, { color: '#7dff4a' }); Snd.bonk();
      }
    }
  }

  const onG = hero.onGround;
  const max = riding ? (onG ? 9.2 : 8.3) : 7.0;
  let accel = riding ? (onG ? 82 : 46) : (onG ? 58 : 32);
  // snappy turns: reversing direction bites much harder, with a little skid of dust
  const turning = move !== 0 && hero.vx * move < -0.5;
  if (turning) {
    accel *= riding ? 2.6 : 1.6;
    if (onG && riding && hero.skidT <= 0) { hero.skidT = 0.12; burst(hero.x + move * 0.6, 0.08, 3, 3, [0.75, 0.6, 0.4]); }
  }
  hero.skidT = Math.max(0, hero.skidT - dt);
  if (hero.dashT <= 0 && hero.slideT <= 0) {
    if (move !== 0) hero.vx += move * accel * dt;
    else hero.vx *= Math.pow(onG ? (riding ? 0.0004 : 0.001) : 0.18, dt);
    hero.vx = Math.max(-max, Math.min(max, hero.vx));
  }

  // Down + Jump on a ledge drops you through it
  if (input.down && input.jumpPressed && hero.onGround && hero.y > 0.05 && !hero.flying) {
    hero.dropT = 0.28; hero.onGround = false; hero.coyote = 0; hero.jumpBuf = 0; hero.vy = -2; hero.y -= 0.05; G.drops = (G.drops || 0) + 1;
  }
  // jump (coyote + buffer)
  if (hero.onGround) hero.airJumps = 1;
  const groundJump = (hero.onGround || hero.coyote > 0) && !hero.flying;
  // on foot the robot gets a double jump instead of flight
  const airJump = !mounted() && !groundJump && hero.airJumps > 0 && input.jumpPressed;
  if (hero.jumpBuf > 0 && (groundJump || airJump) && hero.sta >= 3) {
    if (airJump) { hero.airJumps--; burst(hero.x, hero.y + 0.1, 6, 3, [1, 0.4, 0.8]); }
    hero.vy = mounted() ? 11.8 : (airJump ? 10.5 : 12); hero.onGround = false; hero.coyote = 0; hero.jumpBuf = 0;
    if (hero.slideT > 0) { hero.slideT = 0; hero.vx = hero.facing * Math.min(12, Math.abs(hero.vx)); popText(hero.x, hero.y + 2.0, 'SLIDE JUMP!', '#7dff4a'); }
    hero.jumpTime = 0; hero.jumpCut = airJump; hero.sta = Math.max(0, hero.sta - 4);
    hero.stretch = 1.18; Snd.jump();
  }
  if (!hero.onGround) hero.jumpTime += dt;

  // variable jump height: cut once on release, unless already flying
  if (!hero.flying && !hero.onGround && !input.jump && !input.up && hero.vy > 4.2 && !hero.jumpCut) {
    hero.vy *= 0.48;
    hero.jumpCut = true;
  }

  // fly: hold Space or Up after a short jump window, or anytime in mid-air with Up
  const wantFly = mounted() && (input.jump || input.up) && hero.sta > 2 && !hero.dead;
  const flyReady = !hero.onGround && (input.up || hero.jumpTime > 0.16);
  if (wantFly && flyReady && hero.dashT <= 0) {
    if (!hero.flying) { hero.flying = true; Snd.fly(); }
  }
  if (hero.flying) {
    if (!wantFly || hero.sta <= 0) hero.flying = false;
    else {
      hero.sta = Math.max(0, hero.sta - 26 * dt);
      if (input.up || input.jump) hero.vy = Math.min(6.6, hero.vy + 42 * dt);
      if (input.down) hero.vy = Math.max(-9, hero.vy - 32 * dt);
      else if (!input.up && !input.jump) hero.vy = Math.max(-2.8, hero.vy - 7 * dt);
      if (Math.random() < 28 * dt) {
        let n = 0;
        for (const s of sparks) {
          if (s.life > 0) continue;
          s.life = 0.24 + Math.random() * 0.2;
          s.x = hero.x + (Math.random() - 0.5) * 0.28;
          s.y = hero.y + 0.08;
          s.vx = (Math.random() - 0.5) * 1.6;
          s.vy = -3.1 - Math.random() * 2.6;
          s.r = 0.08 + Math.random() * 0.09;
          s.cr = 1; s.cg = 0.78; s.cb = 0.28;
          if (++n >= 5) break;
        }
      }
    }
  }

  if (!hero.flying) hero.vy -= 28 * dt;
  if (hero.vy < -17) hero.vy = -17;

  const wasGround = hero.onGround;
  collideWorld(hero, dt);
  if (!wasGround && hero.onGround) {
    hero.flying = false; hero.landSquash = 0.22; Snd.land();
    if (hero.vy < -1) burst(hero.x, hero.y + 0.05, 5, 3, [0.7, 0.55, 0.3]);
  }

  if (hero.onGround && !hero.flying) hero.sta = Math.min(hero.maxSta, hero.sta + 38 * dt);
  else if (!hero.flying) hero.sta = Math.min(hero.maxSta, hero.sta + 5 * dt);

  // charge / catch / throw
  if (input.throwPressed && disc.state === 'held' && !disc.charging) {
    disc.charging = true; disc.charge = 0;
  }
  if (input.throwPressed && disc.state === 'return') {
    if (Math.hypot(disc.x - handX(), disc.y - handY()) < 2.2) catchDisc();
  }
  if (input.throwReleased && disc.charging && disc.state === 'held') {
    const c = disc.charge; disc.charging = false;
    throwDisc(c); disc.charge = 0;
  }
  // sit still on Garf for a few seconds and he lets one rip
  const idle = riding && hero.onGround && move === 0 && Math.abs(hero.vx) < 0.3 && !input.jump && !input.throw && !input.attack && !disc.charging && atk.active <= 0;
  if (idle) {
    hero.idleT += dt; hero.fartT -= dt;
    if (hero.fartT <= 0) {
      const big = Math.random() < 0.3;
      hero.fartT = 5 + Math.random() * 4; G.farts = (G.farts || 0) + 1;
      Snd.fart(big); hero.landSquash = big ? 0.3 : 0.18;
      const bx = hero.x - hero.facing * 1.15;
      burst(bx, 0.35, big ? 18 : 10, big ? 3.2 : 2.2, [0.55, 0.85, 0.25]);
      burst(bx, 0.3, big ? 8 : 4, 1.2, [0.35, 0.6, 0.15]);
      popText(bx, 1.2, big ? '*BRRRAAAPP*' : pick(['*pfffrt*', '*toot*', '*prrrp*', 'oops.']), '#9fe25a', big);
    }
  } else { hero.idleT = 0; hero.fartT = 4; }
  updateCheckpoint();
}

// ---------- ENEMY ANTICS: idle gags, trash talk, joke weapons and dramatic deaths ----------
// "Nothing works. Fix it with violence."
let PROPS = null;
const bubbles = [], dying = [];
function say(anchor, text, dur = 1.6, color = '#1a1a1a') {
  for (const b of bubbles) if (b.a === anchor) b.t = 0; // one bubble per speaker
  const el = document.createElement('div');
  el.className = 'bubble'; el.textContent = text; el.style.color = color;
  document.body.appendChild(el);
  bubbles.push({ a: anchor, el, t: dur, max: dur });
}
function clearBubbles() { for (const b of bubbles) b.el.remove(); bubbles.length = 0; }
function updateBubbles(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i]; b.t -= dt;
    const a = b.a, gone = a.dead && !a.dying;
    if (b.t <= 0 || gone || G.mode === 'title') { b.el.remove(); bubbles.splice(i, 1); continue; }
    const p = project(a.x, a.y + (a.h || 1) + 0.25, 0);
    b.el.style.display = p.behind || p.x < -80 || p.x > innerWidth + 80 ? 'none' : '';
    b.el.style.left = Math.max(90, Math.min(innerWidth - 90, p.x)) + 'px'; b.el.style.top = p.y + 'px';
    b.el.style.opacity = Math.min(1, b.t * 4, (b.max - b.t) * 8);
  }
}
const pick = (a) => a[(Math.random() * a.length) | 0];
const WEAPON = {
  rat: 'wrench', 'fat-rat': 'wrench', crab: 'wrench',
  snake: 'plunger', slime: 'plunger', 'pink-drake': 'plunger', serpents: 'plunger',
  beetle: 'cake', bug: 'cake', demon: 'cake', plant: 'cake', 'green-drake': 'cake', horror: 'cake',
  spider: 'chicken', insectoid: 'chicken', lizard: 'chicken',
};
const TAUNTS = {
  any: ['HEY! ORB BOY!', 'nice walrus. LOSER.', 'I do my own stunts', 'you look like a gumball', 'I have a PERMIT for this', 'u mad bro?', 'is that a ROLEZ? fake.', 'my boss is watching, act tough'],
  wrench: ['RIGHTY TIGHTY!', 'catch!', 'lefty... loosey?', 'I fix things. VIOLENTLY.'],
  plunger: ['THIS IS CLEAN. MOSTLY.', 'unclog THIS', 'smell ya later', 'PLUNGER TIME'],
  cake: ['FRUITCAKE!! (armed)', 'grandma\'s recipe!', 'it\'s been regifted 40 times', 'EAT DESSERT, PUNK'],
  chicken: ['BAWK BAWK, BABY', 'meet Gerald', 'squeak squeak, punk', 'Gerald hungers'],
};
const YAWNS = ['*yaaaawn*', 'mondays...', 'is it lunch yet', 'zzz... huh?'];
const PHONE = ['new phone who dis', '0 bars. figures.', 'brb doomscrolling', 'lol omg Kevin', 'loading... loading...', 'ugh, 2% battery'];
const TRIPS = ['WHOA-', 'my shoelace!', 'oof'];
const GETUP = ['I meant to do that', 'nobody saw that', 'the floor attacked ME'];
const STARTLED = ['!!', 'WAH!', 'oh no he\'s here', 'act natural!'];
const ARGUE = [
  ['You took my parking spot.', 'I don\'t even have a CAR.', 'Then WHY ARE YOU PARKED?', '...touché'],
  ['Pineapple goes on pizza.', 'Take. That. Back.', 'NEVER.', 'This means war.'],
  ['You\'re in my spot.', 'This is MY spot.', 'Spots are a social construct.', 'Wow. Deep.'],
  ['Who ate my sandwich?', 'Define "ate".', 'KEVIN.', 'It was calling to me.'],
];
const DEATH = {
  launch: ['WORTH IT!', 'I REGRET NOTHIIIING', 'see ya next level!', 'yeet...'],
  flatten: ['...ow.', 'called it.', 'pancake mode'],
  faint: ['tell my mom I was cool', 'x_x', 'two days to retirement...', 'I see the light (it\'s a lamp)'],
  ghost: ['I\'ll be back. Ish.', 'boo?', 'still under warranty...', 'haunting you FOREVER (or 2 sec)'],
};
function startGag(e, kind, dur, line) {
  e.gag = kind; e.gagT = dur; e.gagMax = dur;
  if (line) say(e, line, Math.min(dur, 2.4));
  if (kind === 'yawn') Snd.yawn();
}
function endGag(e) {
  e.gag = ''; e.gagCd = 5 + Math.random() * 7;
  e.mesh.rotation.z = 0; e.mesh.scale.y = 1;
}
// returns the speed multiplier for this frame; 0 while a gag is playing
function enemyAntics(e, dt, toward, aggro) {
  const d = Math.abs(toward);
  if (e.gagCd === undefined) { e.gagCd = 1.5 + Math.random() * 6; e.tauntCd = 2 + Math.random() * 6; e.wpnCd = 1.5 + Math.random() * 2.5; }
  e.gagCd -= dt; e.tauntCd -= dt; e.wpnCd -= dt;
  if (G.noAntics) return 1;
  if (e.gag) {
    e.gagT -= dt;
    const k = 1 - e.gagT / e.gagMax;
    if (d < 3.4 && e.gag !== 'trip') { endGag(e); say(e, pick(STARTLED), 0.9, '#c01a10'); Snd.bonk(); if (!e.fly && e.y < 0.05) e.vy = 7; e.wpnCd = Math.min(e.wpnCd, 0.4); return 1; }
    if (e.gag === 'yawn') e.mesh.scale.y = 1 + Math.sin(Math.min(1, k * 1.4) * Math.PI) * 0.14;
    else if (e.gag === 'phone') { e.mesh.rotation.z = Math.sin(G.time * 2) * 0.06; if (e.gagT < e.gagMax - 1.6 && !e.saidPhone) { e.saidPhone = true; say(e, pick(PHONE), 1.6); } }
    else if (e.gag === 'trip') {
      const fall = k < 0.25 ? k / 0.25 : k < 0.8 ? 1 : (1 - k) / 0.2;
      e.mesh.rotation.z = -Math.sign(e.mesh.scale.x) * fall * 1.4;
      e.mesh.position.y = e.y + e.h / 2 - fall * e.h * 0.25;
      if (k >= 0.8 && !e.saidUp) { e.saidUp = true; say(e, pick(GETUP), 1.4); }
    } else if (e.gag === 'argue') {
      if (e.foe && !e.foe.dead) e.dir = Math.sign(e.foe.x - e.x) || e.dir; else e.gagT = Math.min(e.gagT, 0.3);
      e.mesh.scale.y = 1 + Math.abs(Math.sin(G.time * 9)) * 0.04;
    }
    if (e.gagT <= 0) endGag(e);
    return 0;
  }
  // idle gags: only when the hero is far enough away to watch the show
  if (e.gagCd <= 0 && d > 5.5 && d < 17 && !e.phase && e.kind !== 'drone') {
    e.saidPhone = e.saidUp = false;
    const grounded = !e.fly && e.y < 0.05;
    const buddy = G.enemies.find(o => o !== e && !o.dead && !o.boss && !o.gag && Math.abs(o.x - e.x) < 4 && Math.abs(o.y - e.y) < 2.5);
    const r = Math.random();
    if (buddy && r < 0.4) {
      const lines = pick(ARGUE), T = lines.length * 1.15 + 0.4;
      startGag(e, 'argue', T); startGag(buddy, 'argue', T); e.foe = buddy; buddy.foe = e;
      lines.forEach((ln, i) => setTimeout(() => { const s = i % 2 ? buddy : e; if (!s.dead && s.gag === 'argue') say(s, ln, 1.3); }, i * 1150));
    } else if (grounded && r < 0.62) { startGag(e, 'trip', 1.6, pick(TRIPS)); Snd.bonk(); }
    else if (r < 0.82) startGag(e, 'phone', 3.2, '*bzzt*');
    else startGag(e, 'yawn', 1.8, pick(YAWNS));
    return 0;
  }
  // trash talk
  if (aggro && d < 10 && e.tauntCd <= 0) {
    e.tauntCd = 7 + Math.random() * 8;
    const w = WEAPON[e.kind];
    say(e, pick(w && Math.random() < 0.5 ? TAUNTS[w] : TAUNTS.any), 1.6);
  }
  // joke weapons
  const w = WEAPON[e.kind];
  if (w && aggro && e.wpnCd <= 0 && !hero.dead && G.mode === 'play') {
    const inRange = w === 'chicken' ? d < 2.8 : d > 2 && d < 9.5;
    if (inRange) { e.dir = Math.sign(toward) || e.dir; e.wpnCd = 3.2 + Math.random() * 2.6; useWeapon(e, w); }
  }
  return 1;
}
function propMesh(name, s = 1) {
  const p = PROPS[name];
  const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w * s, p.h * s), new THREE.MeshBasicMaterial({ map: p.tex, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide, depthWrite: false }));
  return m;
}
function useWeapon(e, w) {
  if (!PROPS) return;
  G.antics = G.antics || { wrench: 0, plunger: 0, cake: 0, chicken: 0 };
  G.antics[w]++;
  const hx = e.x + e.dir * e.w * 0.5, hy = e.y + Math.min(e.h * 0.55, 1.1);
  if (w === 'wrench') {
    const g = new THREE.Group(); g.add(propMesh('wrench', 1.5)); g.position.set(hx, hy, 0.35); stageRoot.add(g);
    hazards.push({ type: 'boomer', mesh: g, x: hx, y: hy, ox: hx, oy: hy, dir: e.dir, t: 0, owner: e, reach: 6.5, lowY: Math.max(0.5, hy), hiY: hy + 1.6, dmg: 8, r2: 0.45, spin: 16, col: [0.8, 0.8, 0.85] });
    Snd.throw();
  } else if (w === 'plunger') {
    const g = new THREE.Group(); g.add(propMesh('plunger', 1.1)); g.scale.x = e.dir; g.position.set(hx, hy, 0.35); stageRoot.add(g);
    hazards.push({ type: 'plunger', mesh: g, x: hx, y: hy, vx: e.dir * 8.5, t: 0 });
    Snd.throw();
  } else if (w === 'cake') {
    const g = new THREE.Group(); g.add(propMesh('fruitcake', 1.2)); g.position.set(hx, hy, 0.3); stageRoot.add(g);
    const T = 0.8 + Math.random() * 0.3, tx = hero.x + hero.vx * 0.25;
    hazards.push({ type: 'present', cake: true, mesh: g, x: hx, y: hy, vx: (tx - hx) / T * 0.75, vy: (0 - hy) / T + 14 * T, t: 0 });
    Snd.throw();
  } else if (w === 'chicken') {
    const pivot = new THREE.Group(), m = propMesh('chicken', 1.3);
    m.position.x = PROPS.chicken.w * 1.3 / 2 - 0.05; pivot.add(m);
    pivot.position.set(hx, hy, 0.36); stageRoot.add(pivot);
    hazards.push({ type: 'flail', mesh: pivot, owner: e, dir: e.dir, t: 0, len: PROPS.chicken.w * 1.3, hit: false });
    Snd.squeak();
  }
}
// called from updateHazards for the new hazard types; returns true when the hazard is finished
function updateJokeHazard(h, dt) {
  if (h.type === 'plunger') {
    if (h.stuck) {
      h.stuck -= dt;
      h.mesh.position.set(hero.x + h.side * 0.25, hero.y + hero.h * 0.62, 0.45);
      h.mesh.rotation.z = Math.sin(h.t * 25) * 0.15 * h.stuck;
      return h.stuck <= 0;
    }
    h.x += h.vx * dt; h.mesh.position.set(h.x, h.y, 0.35);
    const dx = hero.x - h.x, dy = (hero.y + hero.h * 0.5) - h.y;
    if (Math.abs(dx) < 0.45 + hero.w * 0.3 && Math.abs(dy) < hero.h * 0.55 && hero.hurtT <= 0 && hero.invT <= 0 && hero.dashI <= 0 && !hero.dead) {
      hurtHero(7, h.x); Snd.thwoop(); popText(hero.x, hero.y + hero.h + 0.5, 'THWOOP!', '#ff7a6a', true);
      h.stuck = 1.4; h.side = -Math.sign(h.vx); return false;
    }
    return h.t > 1.6;
  }
  if (h.type === 'flail') {
    const e = h.owner; if (!e || e.dead) return true;
    const T = 0.55, k = Math.min(1, h.t / T);
    // wind up behind the head, then whack down in front
    const ang = k < 0.35 ? 1.2 + k / 0.35 * 1.4 : 2.6 - ((k - 0.35) / 0.65) * 3.4;
    const px = e.x + h.dir * e.w * 0.35, py = e.y + Math.min(e.h * 0.6, 1.1);
    h.mesh.position.set(px, py, 0.36);
    h.mesh.scale.x = h.dir; h.mesh.rotation.z = h.dir * ang;
    const a = ang, tx = px + h.dir * Math.cos(a) * h.len * 0.85, ty = py + Math.sin(a) * h.len * 0.85;
    if (!h.hit && k > 0.35) {
      const dx = hero.x - tx, dy = (hero.y + hero.h * 0.5) - ty;
      if (dx * dx + dy * dy < 0.55 + hero.w * 0.2 && hero.hurtT <= 0 && hero.invT <= 0 && hero.dashI <= 0 && !hero.dead) {
        h.hit = true; hurtHero(9, e.x); Snd.squeak(); popText(hero.x, hero.y + hero.h + 0.5, 'SQUEAK!', '#fff27a', true);
      }
    }
    if (k >= 1 && !h.done2) { h.done2 = true; if (!h.hit) Snd.bonk(); }
    return h.t > T + 0.15;
  }
  return true;
}
// comedic deaths for regular enemies
function comedicDeath(e) {
  const style = pick(['launch', 'flatten', 'faint', 'ghost']);
  e.dying = true; e.mesh.visible = true;
  const anchor = { x: e.x, y: e.y, h: e.h, dead: false };
  dying.push({ e, style, t: 0, x: e.x, y: e.y, vx: Math.sign(e.x - hero.x || 1) * 5, vy: 10, anchor, sx: Math.sign(e.mesh.scale.x) || 1 });
  setTimeout(() => say(anchor, pick(DEATH[style]), 1.4, style === 'ghost' ? '#3a5aa0' : '#1a1a1a'), style === 'launch' ? 0 : 200);
  if (style === 'launch') Snd.boing(); else if (style === 'flatten') Snd.bonk();
  G.antics = G.antics || { wrench: 0, plunger: 0, cake: 0, chicken: 0 };
  G.antics.deaths = (G.antics.deaths || 0) + 1;
}
function updateDying(dt) {
  for (let i = dying.length - 1; i >= 0; i--) {
    const d = dying[i], m = d.e.mesh; d.t += dt;
    let end = 1.4;
    if (d.style === 'launch') {
      d.vy -= 18 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      m.position.set(d.x, d.y + d.e.h / 2, 0.1); m.rotation.z += dt * 16 * d.sx;
      const s = Math.max(0.05, 1 - Math.max(0, d.t - 0.6) * 1.3); m.scale.set(d.sx * s, s, 1);
      d.anchor.x = d.x; d.anchor.y = d.y;
      if (d.t > 1.0 && !d.ding) { d.ding = true; burst(d.x, d.y + 0.5, 10, 5, [1, 1, 0.6]); Snd.pickup(); }
      end = 1.2;
    } else if (d.style === 'flatten') {
      const k = Math.min(1, d.t / 0.12);
      m.scale.set(d.sx * (1 + 0.5 * k), 1 - 0.85 * k, 1); m.position.y = d.y + d.e.h * (1 - 0.85 * k) / 2;
      if (d.t > 1.0) m.visible = Math.floor(d.t * 16) % 2 === 0;
    } else if (d.style === 'faint') {
      const k = Math.min(1, d.t / 0.3);
      m.rotation.z = d.sx * k * Math.PI / 2 * -1; m.position.y = d.y + d.e.h / 2 - k * (d.e.h - d.e.w / 0.7) / 2 * 0.9;
      if (d.t > 0.9) m.visible = Math.floor(d.t * 14) % 2 === 0;
    } else {
      m.position.y = d.y + d.e.h / 2 + d.t * 1.6; m.position.x = d.x + Math.sin(d.t * 6) * 0.25;
      m.material.color.setRGB(0.65, 0.85, 1); m.material.opacity = Math.max(0, 0.75 - d.t * 0.5);
      d.anchor.y = d.y + d.t * 1.6;
    }
    if (d.t >= end) {
      m.visible = false; m.rotation.z = 0; m.scale.set(d.sx, 1, 1); m.material.opacity = 1; m.material.color.setRGB(1, 1, 1);
      d.e.dying = false; dying.splice(i, 1);
    }
  }
}

// Purple Peeper: locks on with a blinking red aim line, then fires a red laser from its eye
const PEW = ['PEW PEW!', 'EYE-BEAM!', 'I SEE YOU', 'say cheese!', 'laser eyes, baby'];
function peeperLaser(e, dt, toward, aggro, spdMul) {
  if (!e.zapL) {
    makeLaser(e); e.zapL = e.laser;
    const L = e.zapL.userData;
    L.beam.scale.y = 0.75; dotBeam(e.zapL, ['#ff1a10']);
  }
  const L = e.zapL.userData;
  e.zapCd = (e.zapCd === undefined ? 0.8 + Math.random() * 1.6 : e.zapCd) - dt;
  if (!e.zap) {
    const d = Math.abs(toward);
    if (!(aggro && !e.gag && e.zapCd <= 0 && d > 1.4 && d < 9.5 && !hero.dead && G.mode === 'play')) return spdMul;
    e.zap = { t: 1.3, n: 0 }; e.dir = Math.sign(toward) || e.dir; Snd.charge();
    if (Math.random() < 0.45) say(e, pick(PEW), 1.2, '#c01a10');
  }
  const Z = e.zap; Z.t -= dt;
  const ex = e.x + e.dir * e.w * 0.17, ey = e.y + e.h * 0.56;
  if (Z.t > 0.5) { Z.tx = hero.x; Z.ty = hero.y + hero.h * 0.45; e.dir = Math.sign(Z.tx - e.x) || e.dir; } // tracks, then locks
  const ang = Math.atan2(Z.ty - ey, Z.tx - ex);
  // stop the beam where it meets the ground
  const len = Math.sin(ang) < -0.01 ? Math.min(24, (ey - 0.05) / -Math.sin(ang)) : 24;
  e.zapL.position.set(ex, ey, 0.45); e.zapL.rotation.z = ang; e.zapL.scale.x = len / 24; e.zapL.visible = true;
  const firing = Z.t < 0.42;
  L.tell.visible = !firing; L.beam.visible = L.glowM.visible = firing;
  e.mesh.material.color.setRGB(1, firing ? 0.75 : 1, firing ? 0.75 : 1);
  if (!firing) L.tell.material.opacity = 0.3 + 0.6 * Math.abs(Math.sin(G.time * 25));
  else {
    if (Z.n === 0) { Z.n = 1; Snd.zap(); G.peeperZaps = (G.peeperZaps || 0) + 1; }
    L.glowM.material.opacity = 0.3 + Math.random() * 0.25;
    const px = hero.x - ex, py = hero.y + hero.h * 0.45 - ey;
    const along = px * Math.cos(ang) + py * Math.sin(ang);
    const perp = Math.abs(-px * Math.sin(ang) + py * Math.cos(ang));
    if (along > 0 && along < len && perp < 0.2 + hero.h * 0.33) hurtHero(e.dmg, e.x);
    if (len < 24 && Math.random() < 0.5) burst(ex + Math.cos(ang) * len, 0.1, 2, 2.5, [1, 0.25, 0.15]);
  }
  if (Z.t <= 0) { e.zap = null; e.zapCd = 2.4 + Math.random() * 1.8; e.zapL.visible = false; }
  return 0;
}
function updateEnemies(dt) {
  for (const e of G.enemies) {
    if (e.zapL && (e.dead || e.kbT > 0)) { e.zapL.visible = false; e.zap = null; }
    if (e.dead) continue;
    e.hurtT = Math.max(0, e.hurtT - dt);
    e.mesh.material.color.setRGB(1, e.hurtT > 0 ? 0.45 : 1, e.hurtT > 0 ? 0.45 : 1);
    if (e.kbT > 0) {
      e.kbT -= dt; e.vx = e.kbV; e.kbV *= Math.pow(0.03, dt);
      if (e.fly) e.x += e.vx * dt; else { e.vy -= 28 * dt; collideWorld(e, dt); }
      e.x = Math.max(1, Math.min(G.length - 1, e.x));
      e.mesh.position.set(e.x, e.y + e.h / 2, 0);
      continue;
    }
    if (e.golem) { updateGolem(e, dt); continue; }
    if (e.prof) { updateProf(e, dt); continue; }
    if (e.santa) { updateSanta(e, dt); continue; }
    if (e.cat) { updateCat(e, dt); continue; }
    if (e.mech) { updateMech(e, dt); continue; }
    const toward = hero.x - e.x;
    const aggro = Math.abs(toward) < (e.boss ? 18 : 11);
    let spdMul = 1;
    if (!e.boss) spdMul = enemyAntics(e, dt, toward, aggro);
    if (e.kind === 'eyeball') spdMul = peeperLaser(e, dt, toward, aggro, spdMul);
    const gagging = !!e.gag;
    if (e.mini) {
      if (!e.announced && Math.abs(toward) < 13 && !hero.dead) {
        e.announced = true; Snd.alarm(); Snd.roar();
        showMsg('MINI-BOSS: ' + e.name.toUpperCase(), 'Take it down to open the way', 2.2);
      }
      if (aggro) {
        e.atkT -= dt;
        if (e.phase === 'tell') {
          spdMul = 0;
          e.mesh.material.color.setRGB(1, 1, 0.35 + 0.65 * Math.abs(Math.sin(G.time * 22)));
          if (e.atkT <= 0) { e.phase = 'charge'; e.atkT = 0.8; e.dir = Math.sign(toward) || e.dir; Snd.roar(); G.shake = Math.max(G.shake, 0.15); }
        } else if (e.phase === 'charge') {
          spdMul = 4.2;
          if (e.fly) e.homeY += (hero.y + 0.5 - e.homeY) * Math.min(1, 3 * dt);
          if (e.atkT <= 0) { e.phase = ''; e.atkT = 2.2 + Math.random() * 0.8; }
        } else if (e.atkT <= 0) { e.phase = 'tell'; e.atkT = 0.6; }
      }
      if (e.fly && e.phase !== 'charge') e.homeY += (e.homeY0 - e.homeY) * Math.min(1, 0.8 * dt);
    }
    if (e.fly) {
      if (e.phase !== 'charge' && !gagging) e.dir = aggro ? Math.sign(toward) || e.dir : (Math.abs(e.x - e.home) > 4.5 ? Math.sign(e.home - e.x) : e.dir);
      e.vx = e.dir * e.spd * spdMul;
      e.x += e.vx * dt;
      if (e.kind === 'drone') e.homeY += (hero.y + 0.7 - e.homeY) * Math.min(1, 1.4 * dt);
      const baseY = e.homeY || 2.4;
      e.y = baseY + Math.sin(G.time * 1.8 + e.home) * (e.boss ? 0.55 : 0.7);
      if (e.boss && aggro) e.y += (Math.max(0.4, hero.y - 0.4) - e.y) * 0.4 * dt;
      e.y = Math.max(0.4, Math.min(6.6, e.y));
    } else {
      if (e.phase === 'charge') { /* keep charging in a straight line */ }
      else if (gagging) { /* busy */ }
      else if (aggro) e.dir = Math.sign(toward) || e.dir;
      else if (Math.abs(e.x - e.home) > 5) e.dir = Math.sign(e.home - e.x);
      // ledge walkers patrol their ledge instead of strolling off it (unless they're chasing you)
      if (e.plat && !aggro && e.onGround && e.y > 0.05) { const pl = G.platforms.find(p => Math.abs(p.y - e.y) < 0.05 && Math.abs(p.x - e.x) < p.w / 2 + 0.2); if (pl && Math.abs(e.x + e.dir * 0.6 - pl.x) > pl.w / 2 - 0.3) e.dir = -Math.sign(e.x - pl.x) || -e.dir; }
      e.vx = e.dir * e.spd * spdMul;
      e.vy -= 28 * dt;
      collideWorld(e, dt);
    }
    e.x = Math.max(1, Math.min(G.length - 1, e.x));
    if (e.gag !== 'trip') e.mesh.position.set(e.x, e.y + e.h / 2, 0);
    e.mesh.scale.x = (e.dir < 0 ? -1 : 1);
    const fr = FRAMES[KINDS[e.kind].file];
    if (fr) { e.anim = (e.anim || Math.random() * 4) + dt * (e.fly ? 9 : 2.2 + Math.abs(e.vx) * 2.2); e.mesh.material.map = fr[Math.floor(e.anim) % fr.length]; }
    if (!hero.dead && hero.hurtT <= 0 && hero.invT <= 0 && hero.dashI <= 0) {
      if (aabbOverlap(hero.x - hero.w / 2, hero.y, hero.w, hero.h * 0.85, e.x - e.w / 2, e.y, e.w, e.h * 0.8)) {
        hurtHero(e.dmg, e.x);
      }
    }
  }
}

function checkAdvance() {
  if (G.mode !== 'play' || hero.dead) return;
  const st = STAGES[G.stage];
  const bossDown = G.enemies.filter(e => e.boss).every(e => e.dead);
  G.gateMsgT = Math.max(0, G.gateMsgT - 1 / 60);
  if (hero.x > G.length - 2.2 && !bossDown && G.gateMsgT <= 0) {
    const b = G.enemies.find(e => e.boss && !e.dead);
    showMsg('THE WAY IS BLOCKED', 'Defeat ' + b.name + ' first', 1.4); G.gateMsgT = 2;
  }
  if (hero.x > G.length - 2.2 && bossDown) {
    addScore(1000 + Math.round(hero.hp) * 10);
    if (G.stage + 1 < STAGES.length) loadStage(G.stage + 1, true);
    else {
      G.mode = 'end'; G.win = true; Snd.win();
      document.getElementById('end').style.display = 'flex';
      document.getElementById('endTitle').textContent = 'TWEAKER SUPREME';
      document.getElementById('endText').textContent = (st.boss ? KINDS[st.boss.kind].name : 'The last boss') + ' is officially scrap. Rowblex and Garf win.   Score ' + G.score + '   \u00B7   Best ' + G.hi;
    }
  }
}

function clearInput() {
  input.left = input.right = input.up = input.down = false;
  input.jump = input.throw = input.dash = false;
  input.jumpPressed = input.throwPressed = input.throwReleased = input.dashPressed = false;
  input.attack = input.attackPressed = input.attackReleased = input.ride = input.ridePressed = false;
}

function beginPlay() {
  intro.ratVisible = false; intro.lunge = 0; intro.gulp = 0; intro.phase = 'done'; intro.ratScale = 0;
  if (introRat) introRat.visible = false;
  setStageActorsVisible(true);
  clearInput();
  G.mode = 'play';
  Snd.setScene('game');
}

function skipIntro() {
  if (G.mode !== 'intro') return;
  beginPlay();
}

function setStageActorsVisible(v) {
  for (const e of G.enemies) if (e.mesh) e.mesh.visible = v && !e.dead;
}

function startIntro() {
  intro.t = 0; intro.phase = 'scurry'; intro.chomped = false; intro.gulped = false;
  intro.ratVisible = true; intro.lunge = 0; intro.gulp = 0; intro.facing = -1; intro.ratScale = 1;
  intro.ratX = hero.x + 3.6; intro.ratY = 0;
  hero.facing = 1; hero.x = 3; hero.y = 0; hero.vx = 0; hero.vy = 0; hero.flying = false;
  G.camX = hero.x + 1.15; G.camY = 2.45;
  setStageActorsVisible(false);
  if (introRat) introRat.visible = true;
  showMsg('', 'Any key to skip', 2.6);
}

function updateIntro(dt) {
  intro.t += dt;
  const t = intro.t;
  const mouthX = hero.x + 1.22;
  const startX = hero.x + 3.6;
  if (t < 0.7) {
    intro.phase = 'scurry';
    const k = t / 0.7;
    const ease = 1 - (1 - k) * (1 - k);
    intro.ratX = startX + (mouthX + 0.15 - startX) * ease;
    intro.ratY = Math.abs(Math.sin(t * 20)) * 0.14;
    intro.lunge = 0;
    intro.ratScale = 1;
  } else if (t < 1.05) {
    intro.phase = 'lunge';
    const k = (t - 0.7) / 0.35;
    intro.lunge = 0.15 + Math.sin(Math.min(1, k) * Math.PI) * 0.7;
    intro.ratX = mouthX + 0.12 - k * 0.28;
    intro.ratY = 0.18 + k * 0.35;
    intro.ratScale = 1 - k * 0.15;
  } else if (t < 2.1) {
    const g = t - 1.05;
    if (!intro.chomped) {
      intro.chomped = true;
      intro.phase = 'chomp';
      Snd.chomp();
      G.shake = 0.62;
      burst(hero.x + intro.lunge + 1.15, hero.y + 0.8, 28, 8, [0.75, 0.28, 0.12]);
      burst(hero.x + intro.lunge + 1.15, hero.y + 0.8, 14, 6, [1, 0.82, 0.35]);
    } else if (t >= 1.45) {
      intro.phase = 'gulp';
      if (!intro.gulped) { intro.gulped = true; Snd.gulp(); }
    } else {
      intro.phase = 'chomp';
    }
    // keep the rat in the jaws briefly, shrinking into the mouth
    if (g < 0.28) {
      intro.ratVisible = true;
      intro.ratX = mouthX - 0.15 + intro.lunge * 0.2;
      intro.ratY = 0.55 + (1 - g / 0.28) * 0.1;
      intro.ratScale = Math.max(0.05, 0.7 - g * 2.4);
    } else {
      intro.ratVisible = false;
      intro.ratScale = 0;
    }
    intro.lunge = 0.55 * Math.max(0, 1 - g * 1.5);
    intro.gulp = Math.sin(g * 9) * 0.09 * Math.max(0, 1 - g * 0.65);
  } else if (t < 2.55) {
    intro.phase = 'settle';
    intro.lunge *= 0.8;
    intro.gulp *= 0.8;
    intro.ratVisible = false;
  } else {
    beginPlay();
  }
}

function startGame(stage = 0) {
  Snd.start();
  Snd.setScene('game');
  document.getElementById('title').style.display = 'none';
  document.getElementById('end').style.display = 'none';
  G.gold = 0; G.valor = 0; G.win = false;
  G.score = 0; G.lives = 3; G.nextLife = 20000; G.slime = 0;
  loadStage(stage, true);
  if (stage > 0) { beginPlay(); showMsg(STAGES[stage].name, STAGES[stage].sub, 2); }
  else { G.mode = 'intro'; startIntro(); }
}

function retryOrAdvance() {
  if (G.mode === 'title') { startGame(); return; }
  if (G.mode === 'intro') { skipIntro(); return; }
  if (G.mode === 'end') {
    document.getElementById('end').style.display = 'none';
    document.getElementById('title').style.display = 'flex';
    G.mode = 'title';
    Snd.setScene('title');
    hud(); return;
  }
  if (G.mode === 'dead' && G.lives > 0 && G.deadT > 0.6) respawn();
}

let cutPrimed = false;
function primeCutscene() {
  if (cutPrimed) return; cutPrimed = true;
  const v = document.getElementById('cutVid'); if (!v) return;
  if (!v.src) v.src = CUTSCENE_SRC;
  v.muted = true;
  const p = v.play();
  if (p && p.then) p.then(() => { if (G.mode !== 'cutscene') { v.pause(); try { v.currentTime = 0; } catch (e) { /* ignore */ } } v.muted = false; }).catch(() => { cutPrimed = false; v.muted = false; });
}
function bindInput() {
  ['pointerdown', 'keydown', 'touchend'].forEach((ev) => addEventListener(ev, primeCutscene, { capture: true, passive: true }));
  const map = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Space: 'jump',
    KeyF: 'throw', ControlLeft: 'throw', ControlRight: 'throw',
    ShiftLeft: 'dash', ShiftRight: 'dash', KeyC: 'dash',
    KeyJ: 'attack', KeyX: 'attack', KeyK: 'attack',
    KeyE: 'ride', KeyQ: 'ride',
  };
  addEventListener('keydown', (e) => {
    Snd.start();
    if (e.code === 'KeyT' && G.mode === 'play') { toggleWarp(); e.preventDefault(); return; }
    if (e.code === 'KeyM') {
      const muted = Snd.toggleMute();
      document.getElementById('mute').textContent = muted ? '🔇' : '🔊';
      e.preventDefault(); return;
    }
    if (G.mode !== 'play') {
      if (e.code === 'Space' || e.code === 'Enter' || e.key.length === 1 || e.code === 'Escape' || e.code === 'ShiftLeft') { e.preventDefault(); retryOrAdvance(); }
      return;
    }
    const k = map[e.code];
    if (!k) return;
    e.preventDefault();
    if (k === 'jump' && !input.jump) input.jumpPressed = true;
    if (k === 'up' && !input.up) input.jumpPressed = true;
    if (k === 'throw' && !input.throw) input.throwPressed = true;
    if (k === 'dash' && !input.dash) input.dashPressed = true;
    if (k === 'attack' && !input.attack) input.attackPressed = true;
    if (k === 'ride' && !input.ride) input.ridePressed = true;
    input[k] = true;
  });
  addEventListener('keyup', (e) => {
    const k = map[e.code];
    if (!k) return;
    if (k === 'throw' && input.throw) input.throwReleased = true;
    if (k === 'attack' && input.attack) input.attackReleased = true;
    input[k] = false;
  });
  let lastTouch = 0;
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousedown', (e) => {
    if (Date.now() - lastTouch < 900) return; // ignore the mouse event a phone fires after a tap
    Snd.start();
    if (G.mode !== 'play') { if (e.button === 0 && !(e.target.closest && (e.target.closest('#levels') || e.target.closest('#cutscene')))) retryOrAdvance(); return; }
    if (e.target.closest && e.target.closest('#warpRow')) return;
    if (e.button === 0) { input.throwPressed = true; input.throw = true; }
    if (e.button === 2) { input.attackPressed = true; input.attack = true; }
  });
  addEventListener('mouseup', (e) => {
    if (e.button === 0) { if (input.throw) input.throwReleased = true; input.throw = false; }
    if (e.button === 2) { if (input.attack) input.attackReleased = true; input.attack = false; }
  });
  addEventListener('touchstart', (e) => {
    lastTouch = Date.now();
    document.body.classList.add('touchy');
    Snd.start();
    const t = e.target;
    if (G.mode !== 'play' && !(t.closest && (t.closest('#touch') || t.closest('#mute') || t.closest('#playBtn') || t.closest('#levels') || t.closest('#cutscene')))) retryOrAdvance();
  }, { passive: true });
  document.getElementById('playBtn').addEventListener('click', (e) => { e.stopPropagation(); Snd.start(); startGame(); });
  // tap or click the WARP row to turn Time Warp on/off (phones have no T key)
  document.getElementById('warpRow').addEventListener('click', (e) => { e.stopPropagation(); if (G.mode === 'play') toggleWarp(); });
  document.querySelectorAll('#levels button').forEach((b) => {
    const go = (e) => { e.preventDefault(); e.stopPropagation(); Snd.start(); startGame(+b.dataset.l); };
    b.addEventListener('click', go); b.addEventListener('touchend', go);
  });
  document.getElementById('mute').addEventListener('click', (e) => {
    e.stopPropagation();
    Snd.start();
    const muted = Snd.toggleMute();
    document.getElementById('mute').textContent = muted ? '🔇' : '🔊';
  });
  // ---- touch: a thumb stick plus buttons, each tracked by its own finger so you can move and attack together
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  let stickId = null;
  function stickAt(t) {
    const r = stick.getBoundingClientRect();
    const x = t.clientX - r.left - r.width / 2, y = t.clientY - r.top - r.height / 2;
    const rad = r.width * 0.36, m = Math.hypot(x, y), k = m > rad ? rad / m : 1;
    const kx = x * k, ky = y * k, dead = rad * 0.3;
    knob.style.transform = 'translate(' + kx + 'px,' + ky + 'px)';
    const wasUp = input.up;
    input.left = kx < -dead; input.right = kx > dead;
    input.up = ky < -dead * 1.6; input.down = ky > dead * 1.6;
    if (input.up && !wasUp) input.jumpPressed = true;
  }
  function stickEnd() {
    stickId = null; knob.style.transform = '';
    input.left = input.right = input.up = input.down = false;
  }
  const own = (e, id) => [...e.changedTouches].find(t => t.identifier === id);
  stick.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; stickId = t.identifier; stickAt(t); }, { passive: false });
  stick.addEventListener('touchmove', (e) => { e.preventDefault(); const t = own(e, stickId); if (t) stickAt(t); }, { passive: false });
  const endStick = (e) => { if (own(e, stickId)) stickEnd(); };
  stick.addEventListener('touchend', endStick); stick.addEventListener('touchcancel', endStick);
  function btn(id, down, up) {
    const el = document.getElementById(id);
    el.addEventListener('touchstart', (e) => { e.preventDefault(); el.classList.add('on'); if (G.mode === 'play') down(); else if (G.mode !== 'intro') retryOrAdvance(); else skipIntro(); }, { passive: false });
    const end = (e) => { e.preventDefault(); el.classList.remove('on'); up(); };
    el.addEventListener('touchend', end, { passive: false }); el.addEventListener('touchcancel', end, { passive: false });
  }
  btn('bJump', () => { if (!input.jump) input.jumpPressed = true; input.jump = true; }, () => { input.jump = false; });
  btn('bDash', () => { input.dashPressed = true; input.dash = true; }, () => { input.dash = false; });
  btn('bDisc', () => { input.throwPressed = true; input.throw = true; }, () => { if (input.throw) input.throwReleased = true; input.throw = false; });
  btn('bHit', () => { input.attackPressed = true; input.attack = true; }, () => { if (input.attack) input.attackReleased = true; input.attack = false; });
  btn('bRide', () => { input.ridePressed = true; }, () => {});
}

function snapshot() {
  return {
    mode: G.mode, bossMusic: Snd.boss, hp: hero.hp, sta: hero.sta, x: hero.x, y: hero.y, vx: hero.vx, vy: hero.vy,
    onGround: hero.onGround, facing: hero.facing, flying: hero.flying,
    disc: disc.state, discX: disc.x, discY: disc.y, discVX: disc.vx, discVY: disc.vy,
    charged: disc.charged, charging: disc.charging, charge: disc.charge, pierce: disc.pierce, caught: disc.caught,
    gold: G.gold, valor: G.valor, stage: G.stage, stageName: (STAGES[G.stage] || {}).name,
    enemies: G.enemies.filter(e => !e.dead).length, totalEnemies: G.enemies.length,
    dead: hero.dead, win: G.win, length: G.length, dashT: hero.dashT, dashCool: hero.dashCool, slideT: hero.slideT, slides: G.slides || 0, drops: G.drops || 0, runesUsed: G.runesUsed || 0, farts: G.farts || 0, warpT: G.warpT, warpCd: G.warpCd, warpOn: G.warpOn, warps: G.warps,
    aimX: hero.aimX, aimY: hero.aimY, camX: G.camX, camY: G.camY,
    introPhase: intro.phase, introT: intro.t, ratVisible: intro.ratVisible, ratScale: intro.ratScale,
    mounted: mounted(), walrus: walrus.state, grit: walrus.grit, earn: walrus.earn, walrusX: walrus.x,
    combo: atk.combo, bestCombo: atk.best, slimeCharging: atk.charging, slime: G.slime, slimes: slimes.length,
    score: G.score, lives: G.lives, cp: G.cp, cpX: G.cpX, invT: hero.invT, heroW: hero.w,
    minis: G.enemies.filter(e => e.mini && !e.dead).length, bosses: G.enemies.filter(e => e.boss && !e.dead).map(e => e.name),
  };
}

function makeWings() {
  const tex = TEX['spr:wing'];
  const ww = 1.3, hh = 0.8;
  function one(scaleX, scaleY, z) {
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, depthWrite: false });
    const geo = new THREE.PlaneGeometry(ww, hh);
    // Shoulder is near the right edge of the sprite; put that at the local origin so flaps pivot correctly.
    geo.translate(-ww * 0.44, 0.02, 0);
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(scaleX, scaleY, 1);
    m.position.set(MOUNT.wingX, MOUNT.wingY, z);
    m.renderOrder = 2;
    return m;
  }
  wingL = one(1, 1, 0.14);
  wingR = one(0.92, -0.88, -0.16);
  heroRoot.add(wingL, wingR);
}

function presentHero(dt) {
  const spd = Math.abs(hero.vx), ridingP = mounted();
  if (hero.onGround && spd > 0.4 && hero.slideT <= 0) hero.bob += dt * (8 + spd * (ridingP ? 1.9 : 1.4));
  // Garf gallops: a bigger, bouncier blubber bob than walking on foot
  const walkBob = (hero.onGround && !hero.dashT && hero.slideT <= 0 ? Math.abs(Math.sin(hero.bob)) * (ridingP ? 0.11 : 0.06) * Math.min(1, spd / 5) : 0);
  const flyBob = hero.flying ? Math.sin(G.time * 9) * 0.06 : 0;
  const gulp = (G.mode === 'intro' ? intro.gulp : 0);
  const wantLean = hero.dead ? 0.7 : hero.slideT > 0 ? -hero.facing * 0.1 : (hero.dashT > 0 ? hero.facing * 0.28 : hero.vx * 0.03 + (hero.flying ? -hero.facing * 0.05 : 0) + (ridingP && hero.skidT > 0 ? hero.facing * 0.12 : 0));
  hero.lean += (wantLean - hero.lean) * Math.min(1, 14 * dt);
  let sy = 1, sx = 1;
  if (hero.slideT > 0) { sy = 0.8 + Math.sin(G.time * 30) * 0.02; sx = 1.16; }
  else if (hero.landSquash > 0) { sy = 1 - hero.landSquash * 0.28; sx = 1 + hero.landSquash * 0.22; }
  else if (hero.dashT > 0) { sy = 0.92; sx = 1.12; }
  else if (!hero.onGround && hero.vy > 2 && !hero.flying) { sy = 1.08; sx = 0.92; }
  else if (hero.flying) { sy = 1.02 + Math.sin(G.time * 10) * 0.02; sx = 0.98; }
  if (G.mode === 'intro' && intro.phase === 'lunge') { sx += 0.12; sy -= 0.06; }
  if (G.mode === 'intro' && (intro.phase === 'chomp' || intro.phase === 'gulp')) { sy += gulp; sx -= gulp * 0.4; }
  hero.stretch += (1 - hero.stretch) * Math.min(1, 10 * dt);
  sy *= hero.stretch;
  const lunge = (G.mode === 'intro' ? intro.lunge * hero.facing : 0);
  heroRoot.position.set(hero.x + lunge, hero.y + walkBob + flyBob, 0);
  heroRoot.scale.set(hero.facing * sx, sy, 1);
  heroRoot.rotation.z = hero.dead ? 0.9 * Math.min(1, G.deadT) : hero.lean * hero.facing;
  const blink = (hero.hurtT > 0 || hero.invT > 0) && Math.sin(G.time * 30) > 0 ? 0.4 : 1;
  heroMesh.material.opacity = blink;
  heroMesh.material.transparent = true;
  const riding = mounted();
  if (dragonMesh) dragonMesh.material.opacity = riding ? blink : 1;
  // rider seated on the saddle; tiny rider bob independent of the mount squash
  if (riding) heroMesh.position.set(MOUNT.knightX, MOUNT.knightY + MOUNT.kh / 2 + (hero.flying ? Math.sin(G.time * 9) * 0.02 : 0), 0.12);
  else heroMesh.position.set(0, MOUNT.kh / 2, 0.12);
  if (dragonMesh && !riding) {
    walrus.root.position.set(walrus.x, walrus.y, -0.05);
    walrus.root.scale.set(walrus.facing, walrus.state === 'parked' ? 1 + Math.sin(G.time * 2.4) * 0.015 : 1, 1);
    dragonMesh.position.set(0, MOUNT.dh / 2, 0);
    const mf = FRAMES.mount;
    if (mf) dragonMesh.material.map = walrus.state === 'parked' ? mf[0] : mf[Math.floor(walrus.t * 15) % (mf.length - 2)];
  }
  if (dragonMesh && riding) {
    dragonMesh.position.set(atk.active > 0 ? 0.28 : 0, MOUNT.dh / 2, 0);
    const mf = FRAMES.mount;
    if (mf) {
      let idx = 0;
      const NW = mf.length - 2; // walk frames, then air, then hurt
      if (hero.hurtT > 0.45) idx = NW + 1;
      else if (hero.flying || (!hero.onGround && G.mode === 'play')) idx = NW;
      else if (hero.onGround && spd > 0.4) idx = Math.floor(hero.bob / (Math.PI * 2 / NW)) % NW;
      dragonMesh.material.map = mf[idx];
    }
  }
  const rf = riding ? FRAMES.rider : FRAMES.stand;
  if (rf) {
    const attacking = atk.active > 0 || atk.charging || disc.charging || (disc.state === 'fly' && disc.t < 0.25);
    let ri = Math.floor(G.time * 2.2) % 2;
    if (riding) {
      if (hero.hurtT > 0.4 || hero.dead) ri = 3;
      else if (attacking) ri = 2;
    } else {
      if (hero.hurtT > 0.4 || hero.dead) ri = 5;
      else if (attacking) ri = 4;
      else if (!hero.onGround) ri = 2;
      else if (spd > 0.4) ri = 2 + (Math.floor(hero.bob / (Math.PI / 2)) % 2);
    }
    heroMesh.material.map = rf[ri];
  }
  if (slashMesh) slashMesh.visible = false; // the old swipe arc, replaced by the storm surge
  if (surge) {
    const on = atk.slashT > 0;
    surge.g.visible = on;
    heroMesh.material.color.setRGB(1, 1, 1);
    if (on) {
      const third = atk.slashN === 3, k = Math.min(1, atk.slashT / 0.2);
      const sz = (riding ? 3.3 : 2.1) * (third ? 1.35 : 1) * (0.92 + Math.random() * 0.16);
      surge.g.position.set(hero.x + (riding ? hero.facing * 0.35 : 0), hero.y + (riding ? 0.95 : 0.62), 0.5);
      const fi = Math.floor(G.time * 40);
      surge.aura.material.map = surge.frames[fi % surge.frames.length];
      surge.aura2.material.map = surge.frames[(fi + 3) % surge.frames.length];
      surge.aura.scale.set(sz, sz, 1); surge.aura2.scale.set(-sz * 0.8, sz * 0.8, 1); surge.aura2.rotation.z = fi * 0.7;
      surge.aura.material.opacity = (0.75 + Math.random() * 0.25) * k; surge.aura2.material.opacity = 0.6 * k * Math.random();
      // the body itself flickers white-blue
      const fl = Math.random() < 0.5 ? 1 : 0.55;
      heroMesh.material.color.setRGB(0.75 + fl * 0.25, 0.9 + fl * 0.1, 1);
      if (dragonMesh && riding && Math.random() < 0.5) dragonMesh.material.color.setRGB(0.8, 0.95, 1); else if (dragonMesh) dragonMesh.material.color.setRGB(1, 1, 1);
      if (Math.random() < 0.6) burst(hero.x + (Math.random() - 0.5) * sz * 0.6, hero.y + 0.3 + Math.random() * sz * 0.5, 1, 4, [0.7, 0.9, 1]);
    } else if (dragonMesh) dragonMesh.material.color.setRGB(1, 1, 1);
  }

  const flapSpd = hero.flying ? 14 : (hero.onGround && spd > 0.5 ? 9 : 3.2);
  const flapAmt = hero.flying ? 0.48 : (hero.onGround && spd > 0.5 ? 0.12 : 0.06);
  const flap = Math.sin(G.time * flapSpd) * flapAmt;
  const swoop = hero.dashT > 0 ? -0.7 : (G.mode === 'intro' && intro.phase === 'lunge' ? -0.25 : 0);
  const rest = hero.flying ? 0.22 : 0.08;
  wingL.rotation.z = rest + flap + swoop;
  wingR.rotation.z = rest * 0.6 + flap * 0.85 + swoop;
  // the walrus only spreads its big fore-flippers like wings when airborne
  wingL.visible = wingR.visible = riding && (hero.flying || (!hero.onGround && G.mode === 'play'));
  const wscale = hero.flying ? 1 + Math.sin(G.time * flapSpd) * 0.04 : 1;
  wingL.scale.set(wscale, 1, 1);
  wingR.scale.set(0.92 * wscale, -0.88, 1);

  if (G.mode === 'intro') {
    discMesh.visible = false;
    if (chain) chain.visible = false;
  } else if (G.mode === 'title' && disc.state === 'held') {
    disc.x = handX(); disc.y = handY();
    discMesh.position.set(disc.x, disc.y, 0.35);
    discMesh.visible = true;
  }
  if (introRat) {
    introRat.visible = !!intro.ratVisible;
    if (intro.ratVisible) {
      introRat.position.set(intro.ratX, intro.ratY + 0.52 * intro.ratScale, 0.45);
      introRat.scale.set(intro.facing * intro.ratScale, intro.ratScale, 1);
      introRat.renderOrder = 6;
    }
  }
  shadowMesh.position.set(hero.x + lunge * 0.4, 0.02, 0.1);
  const sh = (hero.dead ? 0.3 : Math.max(0.45, 1.55 - hero.y * 0.08)) * (riding ? 1 : 0.5);
  shadowMesh.scale.setScalar(sh);
}

function presentCam(dt) {
  const halfW = (camera.right - camera.left) / 2;
  const halfH = (camera.top - camera.bottom) / 2;
  if (G.mode === 'intro') {
    const tx = hero.x + 1.05 + intro.lunge * 0.4;
    const ty = 2.2;
    G.camX += (tx - G.camX) * Math.min(1, 6 * dt);
    G.camY += (ty - G.camY) * Math.min(1, 6 * dt);
    const sh = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 0.55 : 0;
    const shY = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 0.35 : 0;
    G.shake = Math.max(0, G.shake - dt * 2.4);
    camera.position.x = G.camX + sh;
    camera.position.y = G.camY + shY;
    camera.lookAt(G.camX, G.camY, 0);
    return;
  }
  const lookX = hero.facing * 2.3 + hero.vx * 0.18;
  const lookY = hero.flying ? 0.7 : hero.vy * 0.06;
  let tx = hero.x + lookX;
  let ty = Math.max(2.2, hero.y * 0.55 + 2.4 + lookY);
  tx = Math.max(halfW - 1.1, Math.min(G.length - halfW + 1.1, tx));
  ty = Math.max(2.15, Math.min(5.4, ty));
  G.camX += (tx - G.camX) * Math.min(1, 4.2 * dt);
  G.camY += (ty - G.camY) * Math.min(1, 3.6 * dt);
  const sh = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 0.55 : 0;
  const shY = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 0.35 : 0;
  G.shake = Math.max(0, G.shake - dt * 2.4);
  camera.position.x = G.camX + sh;
  camera.position.y = G.camY + shY;
  camera.lookAt(G.camX, G.camY, 0);
}

async function boot() {
  const urls = new Set(SCENE_URLS);
  const art = buildSprites(KINDS);
  for (const [key, frames] of Object.entries(art.mobs)) {
    const k = KINDS[key]; k.w = art.dims[key].w; k.h = art.dims[key].h;
    TEX[k.file] = frames[0]; FRAMES[k.file] = frames;
  }
  TEX['spr:rider'] = art.rider; FRAMES.rider = art.riderFrames; FRAMES.stand = art.standFrames;
  TEX['spr:mount'] = art.mount[0]; FRAMES.mount = art.mount;
  TEX['spr:wing'] = art.wing;
  PROPS = buildProps();
  await Promise.all([...urls].map(async (u) => {
    TEX[u] = await loadTex(u, u.includes('/mobs/') || u.includes('/hero/'));
  }));

  heroRoot = new THREE.Group();
  dragonMesh = billboard(TEX['spr:mount'], MOUNT.dw, MOUNT.dh);
  dragonMesh.position.set(0, MOUNT.dh / 2, 0);
  heroMesh = billboard(TEX['spr:rider'], MOUNT.kw, MOUNT.kh);
  heroMesh.position.set(MOUNT.knightX, MOUNT.knightY + MOUNT.kh / 2, 0.12);
  heroMesh.renderOrder = 3;
  dragonMesh.renderOrder = 1;
  heroRoot.add(dragonMesh);
  makeWings();
  heroRoot.add(heroMesh);
  scene.add(heroRoot);
  walrus.root = new THREE.Group(); walrus.root.visible = false; scene.add(walrus.root);
  slashMesh = new THREE.Mesh(new THREE.RingGeometry(0.55, 1.0, 24, 1, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({ color: 0x7dff4a, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  slashMesh.visible = false; scene.add(slashMesh);
  buildSurge();
  introRat = billboard(TEX['spr:rat'], KINDS.rat.w * 0.9, KINDS.rat.h * 0.9);
  introRat.visible = false;
  scene.add(introRat);
  shadowMesh = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  shadowMesh.rotation.x = -Math.PI / 2; scene.add(shadowMesh);
  discMesh = buildDisc(1); scene.add(discMesh);
  makeChain(); makeTrail(); makeSparks();
  stageRoot = new THREE.Group(); scene.add(stageRoot);
  scenery = createScenery(scene, camera, renderer, TEX, { amb: ambLight, dir: dirLight });
  scenery.setTheme('ruins', 80);

  bindInput();
  G.loaded = true; window.__ready = true;
  window.__dbg = { scene, snapshot, loadStage: (i) => { loadStage(i, true); beginPlay(); }, G, hero, walrus,
    tp: (x) => { hero.x = x; hero.y = 0; hero.vx = 0; G.camX = x; },
    hurt: (n) => { hero.hurtT = 0; hero.invT = 0; hero.dashI = 0; hurtHero(n, hero.x + 1); },
    killOne: () => { const e = G.enemies.find(e => !e.dead && !e.boss); if (e) killEnemy(e); return !!e; },
    ride: () => { ensureRidden(); walrus.grit = GRIT; },
    nearest: () => G.enemies.filter(e => !e.dead && !e.boss).sort((a, b) => Math.abs(a.x - hero.x) - Math.abs(b.x - hero.x))[0],
    gag: (kind) => { const e = window.__dbg.nearest(); if (!e) return null; enemyAntics(e, 0, hero.x - e.x, false); e.gag = ''; startGag(e, kind, kind === 'phone' ? 3.2 : 1.8, kind === 'trip' ? 'WHOA-' : kind === 'yawn' ? '*yaaaawn*' : '*bzzt*'); return e.kind; },
    weapon: (w) => { const e = window.__dbg.nearest(); if (!e || !PROPS) return null; e.dir = Math.sign(hero.x - e.x) || 1; useWeapon(e, w); return e.kind; },
    get antics() { return { ...(G.antics || {}), bubbles: bubbles.length, dying: dying.length, hazards: hazards.map(h => h.type) }; },
    set noAntics(v) { G.noAntics = v; },
    get surgeOn() { return !!(surge && surge.g.visible); },
    atk,
    killBosses: () => { G.enemies.filter(e => e.boss && !e.dead).forEach(killEnemy); }, get mode() { return G.mode; }, get H() { return { root: heroRoot }; }, camera, project };
  window.__THREE = THREE;
  hud();
  loop(performance.now());
}

function project(x, y, z) {
  const v = new THREE.Vector3(x, y, z ?? 0);
  v.project(camera);
  return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, behind: v.z > 1 };
}

let last = performance.now();
// Dynamic resolution: if frames are slow for a while, render fewer pixels (and recover when fast again).
const basePR = Math.min(devicePixelRatio, 2);
let curPR = basePR, perfAcc = 0, perfN = 0;
function adaptResolution(realDt) {
  perfAcc += realDt; perfN++;
  if (perfAcc < 1) return;
  const avg = perfAcc / perfN; perfAcc = 0; perfN = 0;
  let next = curPR;
  if (avg > 0.026 && curPR > 0.6) next = Math.max(0.6, curPR - 0.2);
  else if (avg < 0.0145 && curPR < basePR) next = Math.min(basePR, curPR + 0.1);
  if (next !== curPR) { curPR = next; renderer.setPixelRatio(curPR); layout(); }
}
function step(dt) {
  G.time += dt;
  if (G.msgT > 0) { G.msgT -= dt; if (G.msgT <= 0) { document.getElementById('msg').textContent = ''; document.getElementById('sub').textContent = ''; } }
  Snd.update(dt);
  updateBubbles(dt);
  if (G.pendingCutscene && G.mode === 'play') { G.pendingCutscene = false; if (!G.noCutscene) playCutscene(() => {}); }
  // boss music: on while a boss (or mini-boss) is alive and the fight has started or it's close; off once it's dead
  if (G.mode === 'play' || G.mode === 'dead') Snd.setBoss(G.enemies.some(e => e.boss && !e.dead && (e.announced || Math.abs(e.x - hero.x) < 15)));
  else if (G.mode !== 'intro') Snd.setBoss(false);
  if (G.mode === 'play') {
    updateHero(dt);
    updateAttack(dt);
    updateDisc(dt);
    updateWarp(dt);
    const edt = G.warpT > 0 ? dt * WARP_K : dt; // enemy time
    updateEnemies(edt);
    updateSlimes(dt);
    updateHazards(edt); updateDotBeams(edt);
    updateDying(dt);
    updateWalrus(dt);
    updateRunes(dt);
    checkAdvance();
  } else if (G.mode === 'intro') {
    updateIntro(dt);
  } else if (G.mode === 'dead') {
    G.deadT += dt;
    if (G.lives <= 0 && G.deadT > 1.6) gameOver();
    updateDisc(dt);
    hero.vy -= 20 * dt; hero.y = Math.max(0, hero.y + hero.vy * dt);
  }
  updateSparks(dt);
}
function loop(now) {
  requestAnimationFrame(loop);
  const realDt = Math.max(0, (now - last) / 1000); last = now;
  // while the cutscene plays, the game behind it is hidden: stop rendering so the phone can spend everything on the video
  if (G.mode === 'cutscene') { Snd.update(Math.min(0.1, realDt)); return; }
  adaptResolution(Math.min(0.25, realDt));
  // Fixed-size sub-steps keep the game running at real-time speed even when frames are slow.
  const frameDt = Math.min(0.1, realDt);
  const n = Math.max(1, Math.ceil(frameDt / 0.0334));
  const dt = frameDt / n;
  if (G.hitStop > 0) {
    G.hitStop -= frameDt;
    updateSparks(frameDt);
    renderer.render(scene, camera);
    return;
  }
  if (G.mode === 'title' || G.mode === 'end') Snd.setScene('title');
  else Snd.setScene('game');
  for (let k = 0; k < n; k++) {
    step(dt);
    if (G.hitStop > 0) break;
    input.jumpPressed = false; input.throwPressed = false; input.throwReleased = false; input.dashPressed = false;
    input.attackPressed = false; input.attackReleased = false; input.ridePressed = false;
  }
  if (heroRoot) presentHero(frameDt);
  presentCam(frameDt);
  if (scenery) scenery.update(frameDt, camera.position.x, camera.position.y, G.time);
  hud();
  renderer.render(scene, camera);
  input.jumpPressed = false; input.throwPressed = false; input.throwReleased = false; input.dashPressed = false;
  input.attackPressed = false; input.attackReleased = false; input.ridePressed = false;
}

boot().catch((err) => {
  console.error(err);
  document.getElementById('msg').textContent = 'Failed to load art';
  window.__ready = true; window.__dbg = { snapshot: () => ({ mode: 'error', error: String(err) }) };
});
