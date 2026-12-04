// WebAudio SFX + optional music beds (OGG with MP3 fallback via canPlayType).
// First user gesture calls Snd.start() to unlock playback. M toggles mute.
//
// Music is optional. To hook up a new track later, drop
//   audio/title-theme.{ogg,mp3}  and/or  audio/gameplay.{ogg,mp3}
// in the audio/ folder and set the matching path in MUSIC below.
// Missing paths are skipped, so the game runs with SFX only.
const MUSIC = {
  title: null, // e.g. 'audio/title-theme'
  game: '../audio/gameplay', // "The Basement Ritual" (cropped), loops during stages
  boss: '../audio/boss2', // JMS's boss-fight track (v2), crossfades in when a boss shows up
};
const Snd = {
  ctx: null, muted: false, ready: false, unlocked: false,
  titleAud: null, gameAud: null, bossAud: null, boss: false, musicMode: 'title', _tracksReady: false,
  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } else {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    this.ready = !!this.ctx;
    this.unlocked = true;
    this._makeTracks();
    this._kickMusic();
  },
  _pick(base) {
    if (base.startsWith('data:')) return base; // offline build inlines the track
    const a = document.createElement('audio');
    const ogg = a.canPlayType('audio/ogg; codecs="opus"');
    return ogg ? base + '.ogg' : base + '.mp3';
  },
  _makeTracks() {
    if (this._tracksReady) return;
    this._tracksReady = true;
    const make = (base) => {
      if (!base) return null;
      const a = new Audio(this._pick(base));
      a.loop = true;
      a.preload = 'auto';
      a.volume = 0;
      a.addEventListener('error', () => { a._dead = true; });
      return a;
    };
    this.titleAud = make(MUSIC.title);
    this.gameAud = make(MUSIC.game);
    this.bossAud = make(MUSIC.boss);
  },
  // boss fight music on/off: the update loop crossfades between the stage and boss tracks
  setBoss(on) {
    on = !!on;
    if (on === this.boss) return;
    this.boss = on;
    if (on && this.bossAud && this.bossAud.paused) { try { this.bossAud.currentTime = 0; } catch (e) { /* not loaded yet */ } }
  },
  setScene(mode) {
    this.musicMode = (mode === 'title' || mode === 'end') ? 'title' : 'game';
  },
  _kickMusic() {
    if (!this.unlocked || this.muted) return;
    const a = this.musicMode === 'title' ? this.titleAud : (this.boss && this.bossAud && !this.bossAud._dead ? this.bossAud : this.gameAud);
    if (a && !a._dead && a.paused) {
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    }
  },
  update(dt) {
    const fade = 0.6; // slow crossfade so the boss track eases in and out
    const tracks = [
      [this.titleAud, this.musicMode === 'title' ? 0.35 : 0],
      [this.gameAud, this.musicMode === 'game' && !(this.boss && this.bossAud && !this.bossAud._dead) ? 0.32 : 0],
      [this.bossAud, this.musicMode === 'game' && this.boss ? 0.27 : 0],
    ];
    for (const [a, vol] of tracks) {
      if (!a || a._dead) continue;
      const target = (!this.muted && this.unlocked && !this.quiet) ? vol * this.musicVol : 0;
      if (a.volume < target) a.volume = Math.min(target, a.volume + dt * fade * Math.max(target, 0.4));
      else if (a.volume > target) a.volume = Math.max(target, a.volume - dt * fade * 0.5);
      if (target > 0.01 && a.paused && this.unlocked && !this.muted) {
        const p = a.play();
        if (p && p.catch) p.catch(() => {});
      }
      if (target <= 0 && a.volume < 0.02 && !a.paused) a.pause();
    }
  },
  setMuted(m) {
    this.muted = m;
    if (m) {
      if (this.titleAud) this.titleAud.pause();
      if (this.gameAud) this.gameAud.pause();
      if (this.bossAud) this.bossAud.pause();
    } else {
      if (!this.unlocked) this.start();
      else this._kickMusic();
    }
  },
  toggleMute() { this.setMuted(!this.muted); return this.muted; },
  sfxVol: 1, musicVol: 1,
  _dest() { if (!this._sfxGain) { this._sfxGain = this.ctx.createGain(); this._sfxGain.connect(this.ctx.destination); } this._sfxGain.gain.value = this.sfxVol; return this._sfxGain; },
  _out() { if (!this.ctx || this.muted) return null; if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; },
  tone(freq, dur, type = 'square', vol = 0.08, slide = 0) {
    const c = this._out(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(this._dest()); o.start(); o.stop(c.currentTime + dur + 0.02);
  },
  noise(dur, vol = 0.1, freq = 800, type = 'lowpass') {
    const c = this._out(); if (!c) return;
    const n = c.createBufferSource(), buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = buf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = c.createGain(); g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    n.connect(f); f.connect(g); g.connect(this._dest()); n.start();
  },
  surge(n = 0) { // electric body surge: buzzy crackle, bigger on the third hit
    this.tone(70 + n * 20, 0.16 + n * 0.06, 'sawtooth', 0.07 + n * 0.02, 50);
    this.noise(0.12 + n * 0.08, 0.12 + n * 0.04, 3600, 'highpass');
    for (let i = 0; i < 3 + n * 2; i++) setTimeout(() => this.tone(1800 + Math.random() * 2400, 0.025, 'square', 0.03), i * 28);
  },
  zap() { this.noise(0.18, 0.14, 3200, 'highpass'); this.tone(1200, 0.15, 'sawtooth', 0.05, 200); },
  glass() { [2600, 3300, 2100].forEach((f, i) => setTimeout(() => this.tone(f, 0.08, 'triangle', 0.05, f * 0.7), i * 35)); this.noise(0.15, 0.08, 4000, 'highpass'); },
  prof() { this.tone(520, 0.12, 'square', 0.06, 900); setTimeout(() => this.tone(700, 0.12, 'square', 0.06, 1200), 120); setTimeout(() => this.tone(260, 0.4, 'sawtooth', 0.06, 80), 260); this.noise(0.3, 0.08, 3000, 'highpass'); },
  squeak() { this.tone(1400, 0.09, 'square', 0.05, 2200); setTimeout(() => this.tone(1900, 0.14, 'square', 0.05, 1100), 90); },
  boing() { this.tone(160, 0.35, 'sine', 0.12, 520); this.tone(320, 0.2, 'triangle', 0.05, 900); },
  // Garf's idle fart: a wobbling low buzz with a breathy tail
  fart(big) {
    const c = this._out(); if (!c) return;
    const t = c.currentTime, d = big ? 0.75 : 0.45;
    const o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(big ? 95 : 120, t); o.frequency.exponentialRampToValueAtTime(big ? 55 : 70, t + d);
    lfo.frequency.value = big ? 23 : 31; lg.gain.value = big ? 30 : 22; lfo.connect(lg); lg.connect(o.frequency);
    f.type = 'lowpass'; f.frequency.value = 700;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(big ? 0.22 : 0.16, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(f); f.connect(g); g.connect(this._dest());
    o.start(t); lfo.start(t); o.stop(t + d + 0.05); lfo.stop(t + d + 0.05);
    this.noise(0.12, 0.05, 500, 'lowpass');
  },
  // time warp: a falling pitch sweep, then a deep tick-tock while it lasts
  warp() { this.tone(900, 0.5, 'sine', 0.09, 120); this.tone(450, 0.6, 'triangle', 0.05, 60); },
  tick(hi) { this.tone(hi ? 1400 : 1000, 0.04, 'square', 0.035, hi ? 1300 : 900); },
  thwoop() { this.tone(500, 0.18, 'sine', 0.1, 120); this.noise(0.08, 0.08, 900, 'lowpass'); },
  yawn() { this.tone(330, 0.6, 'sine', 0.05, 200); },
  bonk() { this.tone(900, 0.06, 'square', 0.05, 300); this.noise(0.05, 0.08, 2000, 'bandpass'); },
  throw() { this.noise(0.16, 0.12, 2400, 'bandpass'); this.tone(280, 0.16, 'sawtooth', 0.05, 900); },
  hit() { this.noise(0.1, 0.16, 900, 'lowpass'); this.tone(180, 0.12, 'square', 0.07, 60); },
  jump() { this.tone(420, 0.12, 'square', 0.05, 220); },
  hurt() { this.tone(260, 0.25, 'sawtooth', 0.1, 70); this.noise(0.12, 0.12, 600); },
  die() { this.tone(300, 0.7, 'sawtooth', 0.12, 40); this.noise(0.4, 0.16, 400, 'lowpass'); },
  win() { this.tone(440, 0.2, 'square', 0.08); setTimeout(() => this.tone(660, 0.25, 'square', 0.08), 160); setTimeout(() => this.tone(880, 0.4, 'square', 0.08), 320); },
  pickup() { this.tone(880, 0.1, 'square', 0.06, 1400); },
  land() { this.noise(0.06, 0.07, 300, 'lowpass'); },
  fanfare() { this.tone(110, 0.5, 'sawtooth', 0.08, 50); this.noise(0.3, 0.1, 400); },
  roar() { this.noise(0.8, 0.22, 400, 'lowpass'); this.tone(70, 0.9, 'sawtooth', 0.14, 30); },
  dash() { this.noise(0.12, 0.14, 1200, 'bandpass'); this.tone(220, 0.12, 'sawtooth', 0.06, 80); },
  charge() { this.tone(180, 0.08, 'square', 0.03, 600); },
  catch() { this.tone(720, 0.1, 'square', 0.07, 1400); this.noise(0.06, 0.08, 2000, 'highpass'); },
  spark() { this.noise(0.08, 0.12, 1800, 'bandpass'); },
  fly() { this.noise(0.08, 0.04, 500, 'lowpass'); },
  chomp() { this.noise(0.22, 0.22, 500, 'lowpass'); this.tone(90, 0.22, 'sawtooth', 0.14, 40); this.tone(180, 0.12, 'square', 0.06, 70); },
  gulp() { this.tone(140, 0.2, 'sine', 0.08, 60); this.noise(0.12, 0.08, 300, 'lowpass'); },
  // Garf's bellow: a low, wobbling sawtooth growl with a breathy noise tail
  walrus() {
    const c = this._out(); if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth'; o2.type = 'square';
    o.frequency.setValueAtTime(90, t); o.frequency.linearRampToValueAtTime(135, t + 0.22); o.frequency.exponentialRampToValueAtTime(52, t + 0.9);
    o2.frequency.setValueAtTime(46, t); o2.frequency.exponentialRampToValueAtTime(30, t + 0.9);
    lfo.frequency.value = 19; lg.gain.value = 12; lfo.connect(lg); lg.connect(o.frequency);
    f.type = 'lowpass'; f.frequency.value = 850;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.17, t + 0.07); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(this._dest());
    [o, o2, lfo].forEach(n => { n.start(t); n.stop(t + 1); });
    this.noise(0.5, 0.07, 320, 'lowpass');
  },
  slime() { this.noise(0.28, 0.16, 650, 'lowpass'); this.tone(170, 0.32, 'sine', 0.11, 55); this.tone(90, 0.2, 'square', 0.04, 40); },
  swipe(n = 0) { this.noise(0.09, 0.1, 2400 + n * 700, 'bandpass'); this.tone(480 + n * 140, 0.07, 'triangle', 0.04, 200); },
  smack(n = 0) { this.noise(0.08, 0.18, 1100, 'lowpass'); this.tone(150 - n * 20, 0.1, 'square', 0.08, 50); },
  pop() { this.tone(620, 0.08, 'square', 0.05, 1500); this.noise(0.1, 0.1, 1500, 'bandpass'); },
  checkpoint() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 'triangle', 0.07), i * 90)); },
  oneUp() { [660, 880, 990, 1320].forEach((f, i) => setTimeout(() => this.tone(f, 0.12, 'square', 0.06), i * 70)); },
  alarm() { for (let i = 0; i < 3; i++) setTimeout(() => this.tone(220, 0.22, 'sawtooth', 0.07, 170), i * 260); },
  // a music-box jingle that sags out of tune, then a mechanical roar
  santa() {
    const N = { C: 261.6, D: 293.7, E: 329.6, G: 392 };
    const tune = ['E', 'E', 'E', '-', 'E', 'E', 'E', '-', 'E', 'G', 'C', 'D', 'E'];
    tune.forEach((n, i) => {
      if (n === '-') return;
      const sag = 1 - i * 0.022;
      setTimeout(() => { this.tone(N[n] * sag, 0.2, 'triangle', 0.08, N[n] * sag * 0.97); this.tone(N[n] * sag * 2.01, 0.12, 'sine', 0.03); }, i * 150);
    });
    setTimeout(() => { this.tone(330, 1.2, 'sawtooth', 0.1, 60); this.roar(); }, tune.length * 150 + 80);
    setTimeout(() => this.walrus && this.noise(0.6, 0.12, 200, 'lowpass'), tune.length * 150 + 500);
  },
  // a gravelly robot meow: a sliding square wave through a growl
  cat() {
    const c = this._out(); if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(720, t + 0.18); o.frequency.exponentialRampToValueAtTime(240, t + 0.7);
    f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1800, t + 0.2); f.frequency.linearRampToValueAtTime(600, t + 0.7); f.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    o.connect(f); f.connect(g); g.connect(this._dest()); o.start(t); o.stop(t + 0.8);
    this.tone(70, 0.6, 'square', 0.06, 40);
  },
  gameOver() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.38, 'triangle', 0.08), i * 230)); },
};
export default Snd;
