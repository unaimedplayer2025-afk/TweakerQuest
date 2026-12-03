# TWEAKERQUEST

**Nothing works. Fix it with violence.**

A side-scrolling action platformer in the browser (Three.js). You play the Tweaker, a goggled tinkerer riding **Sprocket**, a clockwork dragon. You fling a chained buzzsaw disc at everything that buzzes back, and tweak your way from a storm-wrecked harbor up to the Junk Wyrm's nest in orbit.

## Controls

- **WASD** or **arrow keys**: move, and aim the disc in eight directions
- **Space**: tap to jump. Hold **Space** or **Up** to fly. Flying drains the Steam bar, which refills on the ground
- **Shift**: dash
- **F** or **left click**: throw the disc. Hold to charge a piercing throw. Press F as it comes back to catch it
- **M**: mute
- Phone: left stick to move, plus FLY, DASH and DISC buttons
- Any key skips the intro, where Sprocket eats a Rust Rat.

## Stages

1. **Storm Harbor**: raiders' docks in a lightning storm, with rain, braziers and longships
2. **Launch Pad #1**: a rusted rocket graveyard at sunset. Liftoff is still tomorrow
3. **The Crystal Deep**: a glowing cavern city with waterfalls, crystals and giant mushrooms
4. **High Orbit**: floating rock above the planet, with an asteroid belt drifting past
5. **The Drifting Wreck**: a shipwreck island in deep space, home of **the Junk Wyrm** (boss)

## How the art works

- **Characters and enemies** are all original. They're painted in code at load time (`src/sprites.js`), with 4-frame walk and flap cycles. There are no sprite image files.
- **Stages** (`src/scenery.js`) are built in layers. Each one has a matte painting far back (from the project's concept images in `assets/bg/scenes/`) that slowly pans as you progress, then atmospheric haze, two or three hand-painted parallax layers that tile seamlessly, pulsing glow layers, foreground silhouettes, weather particles, and textured ground and platforms. Floating stages get jagged rock undersides.
- The frame rate is adaptive: on slow devices the game drops render resolution and uses fixed sub-steps, so it keeps running at real-time speed.

## Play offline

Double-click `TweakerQuest.html`. It is one self-contained file (about 2 MB) with all code and images inside, so it needs no internet and no server. Rebuild it with `python3 tools/build-offline.py . TweakerQuest.html` (needs `esbuild`).

## Run locally

`python3 -m http.server 8788`, then open `http://127.0.0.1:8788/`.

Tests: `npm i playwright-core && node tools/play-tests.js` (needs Chrome at `/usr/bin/google-chrome`, or set `CHROME`).

## Music

Gameplay music: "The Basement Ritual" (cropped) by groaudet. It loops during stages, starts on your first key press or click, and M or the speaker button mutes it.
