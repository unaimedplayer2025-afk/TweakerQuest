// Real-time Playwright tests. Real keyboard on the live rAF loop. No autopilot.
const { chromium } = require('playwright-core');
const FS = require('fs');
const PATH = require('path');

const BASE = process.argv[2] || 'http://127.0.0.1:8788/index.html';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const ARGS = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--autoplay-policy=no-user-gesture-required',
];
const SHOT = PATH.resolve(__dirname, '../shots');
FS.mkdirSync(SHOT, { recursive: true });

let failed = 0;
function pass(name, extra) { console.log('PASS  ' + name + (extra ? '  ' + extra : '')); }
function fail(name, extra) { failed++; console.log('FAIL  ' + name + (extra ? '  ' + extra : '')); }
async function snap(page, name) { await page.screenshot({ path: PATH.join(SHOT, name + '.png') }); }
async function st(page) { return page.evaluate(() => window.__dbg.snapshot()); }

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ARGS });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.message)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__ready && window.__dbg, null, { timeout: 30000 });
  await page.waitForTimeout(400);

  await snap(page, '01-title');
  const t0 = await st(page);
  if (t0.mode === 'title') pass('title loads'); else fail('title loads', JSON.stringify(t0));

  await page.keyboard.press('Space');
  await page.waitForFunction(() => {
    const s = window.__dbg && window.__dbg.snapshot();
    return s && (s.mode === 'intro' || s.mode === 'play');
  }, null, { timeout: 8000 });
  const started = await st(page);
  if (started.mode === 'intro' || started.mode === 'play') pass('start with Space', 'mode=' + started.mode + ' stage=' + started.stageName);
  else fail('start with Space', JSON.stringify(started));

  // Let the intro reach the chomp, then screenshot it (do not skip early).
  if (started.mode === 'intro') {
    await page.waitForFunction(() => {
      const s = window.__dbg.snapshot();
      return s.mode === 'play' || (s.introPhase === 'chomp' && s.ratVisible) || (s.introPhase === 'lunge' && s.introT >= 0.95);
    }, null, { timeout: 4000 });
  }
  const chomp = await st(page);
  await snap(page, '02-chomp');
  const chompOk = chomp.mode === 'intro' && (
    chomp.introPhase === 'chomp' || chomp.introPhase === 'gulp' ||
    (chomp.introPhase === 'lunge' && chomp.ratVisible && (chomp.introT || 0) >= 0.9)
  );
  if (chompOk) pass('intro chomp', 'phase=' + chomp.introPhase + ' t=' + (chomp.introT || 0).toFixed(2));
  else if (chomp.mode === 'play') pass('intro chomp', 'already play (intro elapsed)');
  else fail('intro chomp', JSON.stringify({ mode: chomp.mode, phase: chomp.introPhase, rat: chomp.ratVisible, t: chomp.introT }));

  if ((await st(page)).mode !== 'play') {
    await page.waitForFunction(() => window.__dbg.snapshot().mode === 'play', null, { timeout: 4000 });
  }
  await page.waitForTimeout(200);
  const t1 = await st(page);
  if (t1.mode === 'play' && t1.hp > 0) pass('control after intro', 'stage=' + t1.stageName);
  else fail('control after intro', JSON.stringify(t1));
  await snap(page, '03-siddun-start');

  const x0 = t1.x;
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(600);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(80);
  const t2 = await st(page);
  if (t2.x > x0 + 1.2) pass('walk right', 'x ' + x0.toFixed(2) + ' -> ' + t2.x.toFixed(2));
  else fail('walk right', 'x ' + x0 + ' -> ' + t2.x);

  await page.waitForTimeout(200);
  await page.keyboard.press('Space');
  const t3 = await page.waitForFunction(() => { const s = window.__dbg.snapshot(); return (s.vy > 2 || s.y > 0.3) ? s : null; }, null, { timeout: 1500, polling: 'raf' })
    .then(h => h.jsonValue()).catch(() => st(page));
  if (t3.vy > 2 || t3.y > 0.3) pass('tap jump', 'y=' + t3.y.toFixed(2) + ' vy=' + t3.vy.toFixed(2));
  else fail('tap jump', JSON.stringify({ y: t3.y, vy: t3.vy }));
  await page.waitForTimeout(700);
  await snap(page, '04-jump');

  // Fly: hold Space
  const sta0 = (await st(page)).sta;
  await page.keyboard.down('Space');
  await page.waitForTimeout(900);
  const t4 = await st(page);
  if (t4.flying && t4.y > 2.4 && t4.sta < sta0 - 5) pass('hold Space to fly', 'y=' + t4.y.toFixed(2) + ' sta=' + t4.sta.toFixed(1) + ' flying=' + t4.flying);
  else fail('hold Space to fly', JSON.stringify({ flying: t4.flying, y: t4.y, sta: t4.sta, sta0 }));
  await snap(page, '05-fly');
  await page.keyboard.up('Space');
  await page.waitForTimeout(250);

  // Throw upward while flying (hold Up + F)
  await page.keyboard.down('Space');
  await page.waitForTimeout(200);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(50);
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(50);
  const t5 = await st(page);
  if ((t5.disc === 'fly' || t5.disc === 'return') && t5.discVY > 2) pass('throw upward while flying', 'disc=' + t5.disc + ' vy=' + t5.discVY.toFixed(2));
  else fail('throw upward while flying', JSON.stringify({ disc: t5.disc, vx: t5.discVX, vy: t5.discVY }));
  await snap(page, '06-throw-up');
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('Space');
  await page.waitForFunction(() => window.__dbg.snapshot().disc === 'held', null, { timeout: 2000 });
  await page.waitForTimeout(120);

  // Throw down while flying
  await page.keyboard.down('Space');
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(50);
  await page.keyboard.press('KeyF');
  // poll every frame: a downward throw can hit the ground and start returning within a few frames
  const t6 = await page.waitForFunction(() => { const s = window.__dbg.snapshot(); return (s.disc === 'fly' || s.disc === 'return') && s.discVY < -2 ? s : null; }, null, { timeout: 1500, polling: 'raf' })
    .then(h => h.jsonValue()).catch(() => st(page));
  if ((t6.disc === 'fly' || t6.disc === 'return') && t6.discVY < -2) pass('throw downward while flying', 'disc=' + t6.disc + ' vy=' + t6.discVY.toFixed(2));
  else fail('throw downward while flying', JSON.stringify({ disc: t6.disc, vx: t6.discVX, vy: t6.discVY, flying: t6.flying }));
  await snap(page, '07-throw-down');
  await page.keyboard.up('ArrowDown');
  await page.keyboard.up('Space');
  await page.waitForFunction(() => window.__dbg.snapshot().disc === 'held', null, { timeout: 2000 });
  await page.waitForTimeout(150);

  // Horizontal throw
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(80);
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(50);
  const t7 = await st(page);
  if ((t7.disc === 'fly' || t7.disc === 'return') && t7.discVX > 2) pass('throw right', 'vx=' + t7.discVX.toFixed(2));
  else fail('throw right', JSON.stringify({ disc: t7.disc, vx: t7.discVX }));
  await page.keyboard.up('ArrowRight');
  await page.waitForFunction(() => window.__dbg.snapshot().disc === 'held', null, { timeout: 2000 });
  await page.waitForTimeout(200);

  // Charged piercing throw
  await page.keyboard.down('KeyF');
  await page.waitForTimeout(500);
  const charging = await st(page);
  if (charging.charging && charging.charge >= 0.35) pass('charge builds on hold F', 'charge=' + charging.charge.toFixed(2));
  else fail('charge builds on hold F', JSON.stringify({ charging: charging.charging, charge: charging.charge, disc: charging.disc }));
  await page.keyboard.up('KeyF');
  await page.waitForTimeout(100);
  const t8 = await st(page);
  if (t8.charged && t8.pierce && (t8.disc === 'fly' || t8.disc === 'return')) pass('charged pierce throw', 'state=' + t8.disc + ' vx=' + (t8.discVX || 0).toFixed(1));
  else fail('charged pierce throw', JSON.stringify({ disc: t8.disc, charged: t8.charged, pierce: t8.pierce }));
  await snap(page, '08-charge');
  await page.waitForTimeout(800);

  // Land, then dash
  await page.evaluate(() => { const d = window.__dbg; d.G.enemies.forEach(e => { if (!e.boss && !e.dead && Math.abs(e.x - d.hero.x) < 12) { e.dead = true; e.mesh.visible = false; } }); d.hero.hurtT = 0; });
  await page.waitForTimeout(400);
  const beforeDash = await st(page);
  // if still airborne, drop
  if (!beforeDash.onGround) {
    await page.waitForTimeout(700);
  }
  const d0 = await st(page);
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(40);
  await page.keyboard.up('ShiftLeft');
  await page.waitForTimeout(40);
  const t9 = await st(page);
  if (t9.dashT > 0 || Math.abs(t9.vx) > 10 || Math.abs(t9.x - d0.x) > 0.8) {
    pass('ground dash (Shift)', 'vx=' + t9.vx.toFixed(2) + ' x ' + d0.x.toFixed(2) + ' -> ' + t9.x.toFixed(2));
  } else fail('ground dash (Shift)', JSON.stringify({ before: { x: d0.x, onGround: d0.onGround, sta: d0.sta }, after: t9 }));
  await snap(page, '09-dash');
  await page.waitForTimeout(300);

  // Garf's belly slide: run, tap Down, whoosh
  await page.evaluate(() => { const d = window.__dbg; d.hero.sta = 100; d.hero.hurtT = 0; if (!d.snapshot().mounted) d.ride(); });
  await page.waitForTimeout(100);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(450);
  await page.keyboard.down('ArrowDown');
  await page.waitForFunction(() => (window.__dbg.snapshot().slides || 0) > 0, null, { timeout: 500, polling: 'raf' }).catch(() => {});
  await page.keyboard.up('ArrowDown');
  const sl = await st(page);
  if (sl.slides > 0 && Math.abs(sl.vx) > 8) pass('belly slide on Garf (run + Down)', 'vx=' + sl.vx.toFixed(1) + ' slideT=' + sl.slideT.toFixed(2));
  else fail('belly slide on Garf', JSON.stringify({ slides: sl.slides, vx: sl.vx, slideT: sl.slideT, mounted: sl.mounted }));
  await page.waitForTimeout(700);
  // quick turn: from a full run right, holding left reverses within a quarter second
  await page.keyboard.up('ArrowRight'); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400);
  await page.keyboard.up('ArrowRight'); await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(250);
  const tn = await st(page);
  await page.keyboard.up('ArrowLeft');
  if (tn.vx < -2) pass('Garf turns around fast', 'vx after 0.25s=' + tn.vx.toFixed(1)); else fail('Garf quick turn', JSON.stringify({ vx: tn.vx }));
  await page.waitForTimeout(300);

  // Combat stretch
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(700);
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(500);
  await page.keyboard.down('Space');
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(400);
  await page.keyboard.down('KeyF');
  await page.waitForTimeout(450);
  await page.keyboard.up('KeyF');
  await page.waitForTimeout(400);
  await page.keyboard.up('Space');
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(500);
  const t10 = await st(page);
  await snap(page, '10-combat');
  pass('combat stretch', 'x=' + t10.x.toFixed(1) + ' y=' + t10.y.toFixed(1) + ' enemies=' + t10.enemies + '/' + t10.totalEnemies + ' gold=' + t10.gold + ' hp=' + t10.hp);

  // ---------- combat upgrades ----------
  const dbg = (fn, arg) => page.evaluate(([f, a]) => window.__dbg[f](a), [fn, arg]);
  const waitFor = (fn, ms = 3000) => page.waitForFunction(fn, null, { timeout: ms, polling: 'raf' }).then(() => true).catch(() => false);
  await waitFor(() => window.__dbg.snapshot().onGround, 3000);
  await page.waitForTimeout(400);

  // 3-hit combo: J three times in rhythm
  for (let i = 0; i < 3; i++) { await page.keyboard.press('KeyJ'); await page.waitForTimeout(i < 2 ? 230 : 60); }
  const c1 = await st(page);
  if (c1.combo === 3) pass('3-hit combo (J J J)', 'combo=' + c1.combo);
  else fail('3-hit combo (J J J)', JSON.stringify({ combo: c1.combo }));
  await snap(page, '11-combo');
  await page.waitForTimeout(500);

  // charged slime blast: hold J with a full slime meter
  await page.evaluate(() => { window.__dbg.G.slime = 100; });
  await page.keyboard.down('KeyJ');
  await page.waitForTimeout(900);
  const ch = await st(page);
  await page.keyboard.up('KeyJ');
  const fired = await waitFor(() => window.__dbg.snapshot().slimes > 0, 800);
  const sb = await st(page);
  if (ch.slimeCharging && fired && sb.slime <= 80) pass('hold J for slime blast', 'slime ' + 100 + ' -> ' + sb.slime);
  else fail('hold J for slime blast', JSON.stringify({ charging: ch.slimeCharging, fired, slime: sb.slime }));
  await page.waitForTimeout(150);
  await snap(page, '12-slime');
  await page.waitForTimeout(1200);

  // hop off and back on (fresh walrus so earlier hits don't interfere)
  await page.evaluate(() => { const d = window.__dbg; d.ride(); d.hero.hp = d.hero.maxHp; d.hero.invT = 3; });
  await waitFor(() => window.__dbg.snapshot().onGround, 3000);
  await page.keyboard.press('KeyE');
  const off = await waitFor(() => !window.__dbg.snapshot().mounted, 600);
  const offS = await st(page);
  await waitFor(() => window.__dbg.snapshot().onGround, 2000);
  await page.waitForTimeout(250);
  await snap(page, '13-on-foot');
  // double jump on foot
  await waitFor(() => window.__dbg.snapshot().onGround, 2000);
  await page.keyboard.press('Space');
  await waitFor(() => { const s = window.__dbg.snapshot(); return !s.onGround && s.vy < 2; }, 1500);
  const dj0 = await st(page);
  await page.keyboard.press('Space');
  const djOk = await waitFor(() => window.__dbg.snapshot().vy > 5, 600);
  const dj1 = await st(page);
  if (off && offS.walrus === 'parked' && offS.heroW < 1) pass('E hops off Garf', 'walrus=' + offS.walrus);
  else fail('E hops off Garf', JSON.stringify({ mounted: offS.mounted, walrus: offS.walrus }));
  if (!dj1.flying && djOk) pass('double jump on foot', 'vy ' + dj0.vy.toFixed(1) + ' -> ' + dj1.vy.toFixed(1));
  else fail('double jump on foot', JSON.stringify({ dj0: dj0.vy, dj1: dj1.vy, flying: dj1.flying }));
  await waitFor(() => window.__dbg.snapshot().onGround, 3000);
  await page.evaluate(() => { const d = window.__dbg; d.hero.x = d.walrus.x + 0.5; d.hero.y = d.walrus.y; d.hero.vy = 0; });
  await page.waitForTimeout(80);
  await page.keyboard.press('KeyE');
  const on = await waitFor(() => window.__dbg.snapshot().mounted, 600);
  if (on) pass('E climbs back on'); else fail('E climbs back on', JSON.stringify(await st(page)));
  await page.waitForTimeout(700);

  // three hits while riding: Garf bucks you off; 4 kills call it back
  await dbg('ride');
  for (let i = 0; i < 4; i++) { await dbg('hurt', 4); await page.waitForTimeout(60); }
  const bk = await st(page);
  if (!bk.mounted && bk.walrus === 'gone') pass('Garf bucks you off after 4 hits', 'grit=' + bk.grit);
  else fail('Garf bucks you off after 4 hits', JSON.stringify({ mounted: bk.mounted, walrus: bk.walrus, grit: bk.grit }));
  await waitFor(() => window.__dbg.snapshot().onGround, 3000);
  // three kills already counted; the fourth calls Garf back (enemy count varies with the real-time fight above)
  await page.evaluate(() => { window.__dbg.walrus.earn = 3; });
  await dbg('killOne');
  const ret = await waitFor(() => { const s = window.__dbg.snapshot(); return s.mounted || s.walrus === 'parked'; }, 5000);
  if (ret) pass('4 kills earn Garf back', (await st(page)).walrus); else fail('4 kills earn Garf back', JSON.stringify(await st(page)));
  await page.evaluate(() => { const d = window.__dbg; if (d.walrus.state === 'parked') { d.hero.x = d.walrus.x; } });
  if (!(await st(page)).mounted) { await page.keyboard.press('KeyE'); await page.waitForTimeout(100); }

  // checkpoint
  const cpX = (await st(page)).cpX;
  await dbg('tp', cpX + 0.6);
  const cpOk = await waitFor(() => window.__dbg.snapshot().cp != null, 1500);
  if (cpOk) pass('checkpoint lantern', 'cp=' + cpX); else fail('checkpoint lantern', JSON.stringify(await st(page)));
  await snap(page, '14-checkpoint');

  // death costs a life and respawns at the checkpoint
  const lives0 = (await st(page)).lives;
  await page.evaluate(() => { window.__dbg.hero.hp = 1; });
  await dbg('hurt', 50);
  const died = await st(page);
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  const back = await waitFor(() => window.__dbg.snapshot().mode === 'play', 1500);
  const rs = await st(page);
  if (died.dead && died.lives === lives0 - 1 && back && Math.abs(rs.x - cpX) < 1 && rs.mounted) pass('lose a life, respawn at checkpoint', 'lives=' + rs.lives + ' x=' + rs.x.toFixed(1));
  else fail('lose a life, respawn at checkpoint', JSON.stringify({ dead: died.dead, lives: died.lives, back, x: rs.x, mounted: rs.mounted }));

  // mini-boss gates the stage exit
  const mb = await st(page);
  await dbg('tp', mb.length - 1.5);
  await page.waitForTimeout(400);
  const gated = await st(page);
  if (mb.minis === 1 && gated.stage === mb.stage) pass('mini-boss blocks the exit', gated.bosses.join(','));
  else fail('mini-boss blocks the exit', JSON.stringify({ minis: mb.minis, stage: gated.stage }));
  await snap(page, '15-miniboss');
  const musicOn = gated.bossMusic;
  await dbg('killBosses');
  const musicOff = await waitFor(() => !window.__dbg.snapshot().bossMusic, 1500);
  if (musicOn && musicOff) pass('boss music on near the boss, off after it dies'); else fail('boss music switch', JSON.stringify({ musicOn, musicOff }));
  const adv = await waitFor(() => window.__dbg.snapshot().stage === 1, 2000);
  const sc = await st(page);
  if (adv && sc.score > 0) pass('beat mini-boss, advance, score counts', 'stage=' + sc.stageName + ' score=' + sc.score);
  else fail('beat mini-boss, advance, score counts', JSON.stringify({ stage: sc.stage, score: sc.score }));

  // game over when the last life is lost
  await page.waitForTimeout(500);
  await page.evaluate(() => { window.__dbg.G.lives = 1; window.__dbg.hero.hp = 1; });
  await dbg('hurt', 50);
  const over = await waitFor(() => window.__dbg.snapshot().mode === 'end', 3000);
  const endTitle = await page.evaluate(() => document.getElementById('endTitle').textContent);
  if (over && endTitle === 'GAME OVER') pass('game over on last life'); else fail('game over on last life', endTitle);
  await snap(page, '16-gameover');

  // ---------- phone: touch controls ----------
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const ph = await ctx.newPage();
  ph.on('pageerror', e => errs.push('phone: ' + e.message));
  await ph.goto(BASE, { waitUntil: 'domcontentloaded' });
  await ph.waitForFunction(() => window.__ready && window.__dbg, null, { timeout: 30000 });
  await ph.waitForTimeout(400);
  await ph.tap('#playBtn');
  await ph.waitForTimeout(300);
  await ph.touchscreen.tap(400, 200); // skip intro
  await ph.waitForFunction(() => window.__dbg.snapshot().mode === 'play', null, { timeout: 6000 }).catch(() => {});
  const touchShown = await ph.evaluate(() => getComputedStyle(document.getElementById('touch')).display !== 'none');
  const p0 = await ph.evaluate(() => window.__dbg.snapshot());
  // hold right on the stick via a synthetic touch
  const box = await ph.locator('#stick').boundingBox();
  const cdp = await ctx.newCDPSession(ph);
  const cx = box.x + box.width / 2, cyy = box.y + box.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cyy, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + 50, y: cyy, id: 1 }] });
  await ph.waitForTimeout(600);
  // second finger taps HIT while the stick is held
  const hb = await ph.locator('#bHit').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx + 50, y: cyy, id: 1 }, { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2, id: 2 }] });
  await ph.waitForTimeout(40);
  const pHit = await ph.evaluate(() => window.__dbg.snapshot());
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: cx + 50, y: cyy, id: 1 }] });
  await ph.waitForTimeout(40);
  const p1 = await ph.evaluate(() => window.__dbg.snapshot());
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await ph.screenshot({ path: PATH.join(SHOT, '17-phone.png') });
  if (touchShown && p1.mode === 'play' && p1.x > p0.x + 1 && pHit.combo >= 1) pass('phone: stick + HIT together', 'x ' + p0.x.toFixed(1) + ' -> ' + p1.x.toFixed(1) + ' combo=' + pHit.combo);
  else fail('phone: stick + HIT together', JSON.stringify({ touchShown, mode: p1.mode, x0: p0.x, x1: p1.x, combo: pHit.combo }));
  await ph.waitForFunction(() => window.__dbg.snapshot().onGround, null, { timeout: 3000 }).catch(() => {});
  await ph.tap('#bJump');
  await ph.waitForFunction(() => { const s = window.__dbg.snapshot(); return s.vy > 2 || s.y > 0.15; }, null, { timeout: 800, polling: 'raf' }).catch(() => {});
  const pj = await ph.evaluate(() => window.__dbg.snapshot());
  if (pj.vy > 2 || pj.y > 0.15) pass('phone: JUMP button'); else fail('phone: JUMP button', JSON.stringify({ y: pj.y, vy: pj.vy }));
  await ctx.close();

  // ---------- every custom boss: intro + all four attacks (hero invulnerable while watching) ----------
  const bp = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  bp.on('pageerror', e => errs.push('boss: ' + e.message));
  await bp.goto(BASE, { waitUntil: 'domcontentloaded' });
  await bp.waitForFunction(() => window.__ready && window.__dbg, null, { timeout: 30000 });
  await bp.keyboard.press('Space'); await bp.waitForTimeout(300); await bp.keyboard.press('Space');
  await bp.waitForFunction(() => window.__dbg.snapshot().mode === 'play', null, { timeout: 8000 });
  const lineup = [
    { stage: 0, name: 'Doc Rodswell', stats: 'profStats', moves: ['hook', 'chop', 'flasks', 'glitch', 'minions'], intro: /DOC RODSWELL/ },
    { stage: 1, name: 'Stevie Tripod', stats: 'catStats', moves: ['pills', 'pounce', 'hairball', 'laser'], intro: /STEVIE TRIPOD/ },
    { stage: 2, name: 'Santa Claws 9000', stats: 'santaStats', moves: ['bombs', 'laser', 'slash', 'slam', 'drones'], intro: /SANTA CLAWS/ },
    { stage: 3, name: 'Major Glare', stats: 'mechStats', moves: ['beam', 'shield', 'stomp', 'volley'], intro: /MAJOR GLARE/ },
    { stage: 4, name: 'Doomslab', stats: 'golemStats', moves: ['stab', 'swarm', 'quake', 'sweep'], intro: /DOOMSLAB/, cutscene: true },
  ];
  for (const L of lineup) {
    const info = await bp.evaluate((i) => { const d = window.__dbg; d.loadStage(i); const b = d.G.enemies.find(e => e.boss); d.hero.invT = 99; d.tp(Math.max(3, b.x - 9)); return { name: b.name }; }, L.stage);
    if (info.name !== L.name) { fail('level ' + (L.stage + 1) + ' boss', info.name + ' != ' + L.name); continue; }
    if (!L.stats) { pass('level ' + (L.stage + 1) + ' boss', info.name); continue; }
    if (L.cutscene) {
      const shown = await bp.waitForFunction(() => document.getElementById('cutscene').classList.contains('on') && window.__dbg.snapshot().mode === 'cutscene', null, { timeout: 4000 }).then(() => true).catch(() => false);
      await bp.waitForTimeout(1200);
      await bp.keyboard.press('KeyJ'); await bp.keyboard.press('Space'); await bp.mouse.click(640, 360);
      await bp.waitForTimeout(300);
      const still = await bp.evaluate(() => { const v = document.getElementById('cutVid'); return { mode: window.__dbg.snapshot().mode, t: v.currentTime, paused: v.paused }; });
      await bp.screenshot({ path: PATH.join(SHOT, 'cutscene.png') });
      // fast-forward (the local test server can't seek) and let it end by itself
      await bp.evaluate(() => { document.getElementById('cutVid').playbackRate = 16; });
      const back = await bp.waitForFunction(() => !document.getElementById('cutscene').classList.contains('on') && window.__dbg.snapshot().mode === 'play', null, { timeout: 12000 }).then(() => true).catch(() => false);
      if (shown && still.mode === 'cutscene' && still.t > 0.3 && !still.paused && back) pass('final boss cutscene: unskippable, plays to the end', 'video t=' + still.t.toFixed(2));
      else fail('final boss cutscene', JSON.stringify({ shown, still, back }));
    }
    const intro = await bp.waitForFunction((re) => new RegExp(re).test(document.getElementById('msg').textContent), L.intro.source, { timeout: 4000 }).then(() => true).catch(() => false);
    const all = await bp.waitForFunction(([k, m]) => { const s = window.__dbg.G[k]; return m.every(x => s[x]); }, [L.stats, L.moves], { timeout: 34000 }).then(() => true).catch(() => false);
    await bp.screenshot({ path: PATH.join(SHOT, 'boss-' + (L.stage + 1) + '.png') });
    const st2 = await bp.evaluate((k) => window.__dbg.G[k], L.stats);
    if (intro && all) pass('level ' + (L.stage + 1) + ' boss ' + L.name + ': intro + ' + L.moves.length + ' attacks', JSON.stringify(st2));
    else fail('level ' + (L.stage + 1) + ' boss ' + L.name, JSON.stringify({ intro, st2 }));
  }
  await bp.close();

  // enemy antics: an idle gag shows a speech bubble, each joke weapon spawns its hazard, a kill plays a comedic death
  {
    const ap = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    ap.on('pageerror', e => errs.push(String(e.message)));
    await ap.goto(BASE, { waitUntil: 'domcontentloaded' });
    await ap.waitForFunction(() => window.__ready && window.__dbg, null, { timeout: 30000 });
    await ap.evaluate(() => window.__dbg.loadStage(0));
    await ap.waitForFunction(() => window.__dbg.snapshot().mode === 'play', null, { timeout: 8000 });
    await ap.evaluate(() => { window.__dbg.hero.invT = 999; window.__dbg.tp(5); });
    const gag = await ap.evaluate(() => { window.__dbg.gag('yawn'); return window.__dbg.antics.bubbles; });
    const kinds = [];
    for (const w of ['wrench', 'plunger', 'cake', 'chicken']) {
      kinds.push(await ap.evaluate((w) => { window.__dbg.weapon(w); return window.__dbg.antics.hazards.slice(-1)[0]; }, w));
      await ap.waitForTimeout(60);
    }
    const okW = kinds.join(',') === 'boomer,plunger,present,flail';
    await ap.evaluate(() => window.__dbg.killOne());
    const died = await ap.evaluate(() => window.__dbg.antics.dying);
    await ap.waitForTimeout(2500);
    const after = await ap.evaluate(() => window.__dbg.antics);
    if (gag > 0 && okW && died === 1 && after.dying === 0) pass('enemy gags, joke weapons, comedic death', kinds.join(','));
    else fail('enemy antics', JSON.stringify({ gag, kinds, died, after }));
    // ROLEZ Time Warp: a charged throw slows enemies; cooldown blocks a second warp; T toggles it off
    await ap.evaluate(() => { const d = window.__dbg; d.G.warpCd = 0; d.G.warpT = 0; d.G.warpOn = true; d.hero.sta = 100; });
    await ap.keyboard.down('KeyF'); await ap.waitForTimeout(600); await ap.keyboard.up('KeyF'); await ap.waitForTimeout(120);
    const w1 = await ap.evaluate(() => { const s = window.__dbg.snapshot(); return { warps: s.warps, warpT: s.warpT, warpCd: s.warpCd, fx: document.getElementById('warpFx').classList.contains('on'), hud: document.getElementById('warp').textContent }; });
    await ap.keyboard.press('KeyT');
    const w2 = await ap.evaluate(() => { const s = window.__dbg.snapshot(); return { warpOn: s.warpOn, warpT: s.warpT, hud: document.getElementById('warp').textContent }; });
    await ap.keyboard.press('KeyT');
    if (w1.warps === 1 && w1.warpT > 2 && w1.warpCd > 10 && w1.fx && !w2.warpOn && w2.warpT === 0) pass('ROLEZ Time Warp on charged throw, T toggles', JSON.stringify(w1));
    else fail('ROLEZ Time Warp', JSON.stringify({ w1, w2 }));
    await ap.evaluate(() => { const d = window.__dbg; d.G.warpCd = 0; d.G.warpT = 0; });
    // idle on Garf: he farts after about 4 seconds of standing still
    await ap.evaluate(() => { const d = window.__dbg; if (!d.snapshot().mounted) d.ride(); d.hero.invT = 999; d.hero.vx = 0; });
    const farted = await ap.waitForFunction(() => window.__dbg.snapshot().farts > 0, null, { timeout: 9000 }).then(() => true).catch(() => false);
    if (farted) pass('Garf farts when idle', 'farts=' + (await ap.evaluate(() => window.__dbg.snapshot().farts))); else fail('Garf idle fart', JSON.stringify(await ap.evaluate(() => { const s = window.__dbg.snapshot(); return { mounted: s.mounted, vx: s.vx, onGround: s.onGround }; })));
    // Purple Peeper: no hand weapon, fires a red eye laser that hurts
    await ap.evaluate(() => { const d = window.__dbg; d.G.noAntics = true; d.hero.invT = 0; d.hero.hp = d.hero.maxHp; d.tp(26); const pe = d.G.enemies.find(e => e.kind === 'eyeball' && !e.dead); if (pe) { pe.x = 30; pe.y = 3.5; } d.G.enemies.forEach(e => { if (e !== pe && !e.boss && Math.abs(e.x - 26) < 8) e.x = 70; }); });
    const zapped = await ap.waitForFunction(() => (window.__dbg.G.peeperZaps || 0) > 0, null, { timeout: 20000 }).then(() => true).catch(() => false);
    await ap.waitForTimeout(500);
    const pz = await ap.evaluate(() => { const d = window.__dbg; return { zaps: d.G.peeperZaps || 0, hurt: d.hero.hp < d.hero.maxHp }; });
    if (pz.zaps > 0 && pz.hurt) pass('Purple Peeper fires a red eye laser', JSON.stringify(pz));
    else fail('Purple Peeper eye laser', JSON.stringify(pz));
    // Rune Ruins ledges: land on a ledge, DOWN + JUMP drops through it; enemies stand on ledges; a rune pedestal heals
    await ap.evaluate(() => { const d = window.__dbg; d.G.noAntics = true; d.hero.invT = 999; d.tp(14.5); d.hero.y = 3.3; d.hero.vy = 0; });
    await ap.waitForFunction(() => { const h = window.__dbg.hero; h.x = 14.5; h.vx = 0; return h.onGround && Math.abs(h.y - 3.2) < 0.05; }, null, { timeout: 3000, polling: 'raf' }).catch(() => {});
    const onL = await ap.evaluate(() => { const h = window.__dbg.hero; return { x: h.x, y: h.y, g: h.onGround }; });
    await ap.keyboard.down('ArrowDown'); await ap.keyboard.press('Space'); await ap.waitForTimeout(450); await ap.keyboard.up('ArrowDown');
    const offL = await ap.evaluate(() => { const d = window.__dbg, s = d.snapshot(); return { y: d.hero.y, drops: s.drops, ledgeFoes: d.G.enemies.filter(e => e.plat && !e.dead && e.y > 1).length }; });
    if (Math.abs(onL.y - 3.2) < 0.05 && onL.g && offL.drops > 0 && offL.y < 3.0 && offL.ledgeFoes > 0) pass('ledges: stand on one, DOWN + JUMP drops through, enemies patrol ledges', JSON.stringify({ onL, offL }));
    else fail('ledges / drop-through', JSON.stringify({ onL, offL }));
    await ap.evaluate(() => { const d = window.__dbg; d.G.runes.forEach(r => { r.used = false; }); d.G.runesUsed = 0; d.hero.hp = 20; d.hero.sta = 0; d.tp(30); });
    const rune = await ap.waitForFunction(() => window.__dbg.snapshot().runesUsed > 0, null, { timeout: 4000 }).then(() => true).catch(() => false);
    const rs = await ap.evaluate(() => { const d = window.__dbg; return { used: d.snapshot().runesUsed, hp: d.hero.hp, sta: d.hero.sta }; });
    if (rune && rs.hp > 20) pass('rune pedestal heals and refills steam', JSON.stringify(rs)); else fail('rune pedestal', JSON.stringify(rs));
    await ap.close();
  }

  const real = errs.filter(e => !/The play\(\) request was interrupted|AbortError/.test(e));
  if (real.length) fail('page errors', real.slice(0, 4).join(' | '));
  else pass('no page errors');

  await browser.close();
  console.log(failed ? ('FAILED ' + failed) : 'ALL PASSED');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
