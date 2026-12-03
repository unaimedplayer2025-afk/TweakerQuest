# TWEAKERQUEST

**Nothing works. Fix it with violence.**

A side-scrolling action platformer in the browser (Three.js). You play **Rowblex**, a one-eyed orb robot riding **Garf**, a round, chained-up walrus wearing a spiked iron helmet, with chains over its head, glowing purple eyes and a drip of toxic slime. You hurl a bladed shield on a chain, gore enemies with tusk combos, blast slime, and fight your way from a storm-wrecked harbor up to Doomslab, the iron giant waiting in orbit.

## Controls

- **WASD** or **arrow keys**: move, and aim the shield in eight directions
- **Space**: jump. On Garf, hold **Space** or **Up** to fly (drains the Steam bar). On foot you get a double jump instead
- **Shift**: dash
- **Down + Space**: drop down through a ledge
- **F** or **left click**: throw the bladed shield on its chain. Hold to charge a piercing throw. Press F as it comes back to catch it
- **J**, **X** or **right click**: 3-hit combo (tusk jabs on Garf, claw swipes on foot). Hold it to charge a slime blast, which costs 40 slime
- **E**: hop off Garf, or climb back on when you're next to it
- **M**: mute
- **Phone**: left thumb stick to move, plus HIT, JUMP, DISC, DASH and RIDE buttons. Play sideways

## How it plays

- **Garf** soaks up part of every hit, but after 4 hits in a row it bucks you off and runs. Defeat 4 enemies to call it back. Its grit regrows one point every 8 seconds
- The **slime meter** fills as you land hits and defeat enemies
- Each stage has a **checkpoint lantern** halfway, and a **boss** guarding the exit:
  1. Rune Ruins: **Doc Rodswell**, a wild-haired lab scientist in a yellow hazmat suit
  2. Launch Pad: **Stevie Tripod**, a commando cyborg cat
  3. The Crystal Deep: **Santa Claws 9000**, a towering cyborg Santa
  4. High Orbit: **Major Glare**, a hulking gunmetal orb mech
  5. The Drifting Wreck: **Doomslab**, the final boss
- You start with **3 lives** and get an extra one every 20,000 points. Your best score is saved in the browser

## Stages

1. **Rune Ruins**: crumbling floating ruins under a red sky and a volcano, built from JMS's map. Jump up onto mossy stone ledges, drop back down with Down + Space, and touch the glowing **rune pedestals** for +25 HP and a full Steam bar (once each). Rats, slimes and snakes patrol the ledges and turn around at the edges. (Storm Harbor is benched for now and can come back later.)
2. **Launch Pad #1**: a rusted rocket graveyard at sunset. Liftoff is still tomorrow
3. **The Crystal Deep**: a glowing cavern city with waterfalls, crystals and giant mushrooms
4. **High Orbit**: floating rock above the planet, with an asteroid belt drifting past
5. **The Drifting Wreck**: a shipwreck island in deep space, home of **Doomslab** (final boss)

## How the art works

- **Characters and enemies** are all original. They're painted in code at load time (`src/sprites.js`), with walk, attack and hurt frames. There are no sprite image files.
- **Stages** (`src/scenery.js`) are built in layers. Each one has a matte painting far back (from the project's concept images in `assets/bg/scenes/`) that slowly pans as you progress, then atmospheric haze, two or three hand-painted parallax layers that tile seamlessly, pulsing glow layers, foreground silhouettes, weather particles, and textured ground and platforms. Floating stages get jagged rock undersides.
- The frame rate is adaptive: on slow devices the game drops render resolution and uses fixed sub-steps, so it keeps running at real-time speed.

## Play offline

Double-click `TweakerQuest.html`. It is one self-contained file (about 6 MB, including the music) with all code and images inside, so it needs no internet and no server. Rebuild it with `python3 tools/build-offline.py . TweakerQuest.html` (needs `esbuild`).

## Run locally

`python3 -m http.server 8788`, then open `http://127.0.0.1:8788/`.

Tests: `npm i playwright-core && node tools/play-tests.js` (needs Chrome at `/usr/bin/google-chrome`, or set `CHROME`).

## Music

Gameplay music: "The Basement Ritual" (cropped) by groaudet. It loops during stages, starts on your first key press or click, and M or the speaker button mutes it.

## Doc Rodswell
The first boss: a wild-haired scientist in a yellow hazmat suit, blackout goggles, a malfunctioning chest gadget and a big steel hook. Safety third.
- **Grappling hook:** flings the hook at you and yanks you in ("COME HERE, SPECIMEN!").
- **Overhead chop:** steps in with the bloody hook raised over his head (he flashes red), then hacks it straight down in front of him. Back off or dash through.
- **Goo flasks:** lobs three flasks that shatter into puddles of toxic goo. Don't stand in them.
- **Time skip:** his chest gadget glitches, he flickers, reappears behind you, and calls down three lightning zaps. Watch for the blue marks on the ground.
- **Lab experiments:** summons slimes, rats and Purple Peepers to help. They fizzle out when he goes down.

(Itsy Bitsy 3000 is benched for now and stays in the code.)

## Santa Claws 9000

The Crystal Deep boss. A towering cyborg Santa with half his face torn down to a steel skull. He cycles through four attacks, faster once he's below half health:

- **Present bombs**: lobs three gift-wrapped bombs that burst on landing
- **Candy-cane laser**: a red line warns you, then a striped beam sweeps along the ground. Jump or fly over it
- **Sack slam**: leaps and lands with shockwaves running both ways along the ground. Be in the air when they reach you
- **Reindeer drones**: launches robot reindeer that dive at you
- **Bayonet slash:** his candy-cane cannon now has a blade bolted on the end. He flashes it, lunges and takes a big sweeping cut. Jump or back off.

## Stevie Tripod

The Launch Pad boss. A three-legged cyborg alley cat (the fourth leg is a capped steel stump) with a red headband pulled down over its eyes and a fish-pill launcher bolted to its back. It drops in from the sky, then cycles through:

- **Fish-pill spray**: a fan of fish-shaped pills fired at you
- **Pounce**: crouches, leaps at you, and lands with ground shockwaves
- **Hairball grenades**: two lobbed hairballs with a big blast
- **Headband laser**: locks on to where you're standing, then fires a beam through the headband. Move after the red line appears

## Major Glare

The High Orbit boss (formerly Sir Shields-a-Lot). A hulking gunmetal war-mech built around a domed orb like yours, with segmented armour plates, one huge red eye between amber lamps, spider-claw arms on its back, a coil cannon glowing blue and a swirling purple energy shield. It powers up when you arrive, then cycles through:

- **Eye laser**: the eye charges, then sweeps a thick red laser from the ground up toward you
- **Shield throw**: hurls its spinning shield low along the ground. It arcs back high, so jump it on the way out and duck under on the way back
- **Triple stomp**: three stomps, each sending shockwaves along the ground
- **Lightning volley**: a fan of purple plasma orbs

## Short legs
Rowblex, the orb robot hero, has short, stubby legs, both on foot and when riding Garf.

## ROLEZ Time Warp
Throw the shield fully charged and the watch bends time: every enemy, boss and projectile slows to a quarter speed for about 3 seconds while you keep moving at full speed. The screen tints blue, a deep tick-tock plays and the watch hands spin backwards. It recharges in 12 seconds (the WARP line in the HUD shows READY or the countdown). Press T, or tap the WARP line on a phone, to turn it on or off.

## Riding Garf
Garf got more agile:
- **Faster and snappier:** higher top speed, quicker acceleration, and turning around bites hard with a little skid of dust instead of a slow drift.
- **Belly slide:** while running, tap Down to whoosh along on his slimy belly. It plows through enemies (26 damage, bosses take 14), you're briefly untouchable, and it costs a bit of steam. Jump out of a slide to keep the speed (SLIDE JUMP!).
- **Tusk charge:** dashing on Garf is longer and faster than on foot.
- **Gallop:** a bouncier blubber bob and a faster walk cycle when he runs.
- **Knife:** a serrated combat knife is tucked into the chains on his flank.
- **Idle fart:** stand still on Garf for about 4 seconds and he lets one rip, with a green puff (sometimes a big one). It repeats every 5 to 9 seconds while you stay idle.

## Laser dots
Every laser in the game (the Peeper's eye, Stevie Tripod's headband, Santa's candy cane and Major Glare's eye) now fires as a rapid stream of glowing dots racing along the line instead of a solid beam. Santa's dots alternate red and white.

## Purple Peeper
The hovering purple orb no longer carries anything. Instead it locks on with a blinking red aim line, then fires a stream of red laser dots from its eye ("PEW PEW!"). Move off the line before it fires.

## The ROLEZ shield
The shield is now a bit smaller and rides in the robot's rear hand, so Garf's head stays in view.
The orb robot's spinning bladed shield is now a luxury watch face from the totally real brand ROLEZ ("Oyster Slimepetual, Officially Rustified"). It has a fluted gold bezel, a sunburst green dial, gold hour markers, a date window, and a little gear crown. The hands keep real time: the seconds hand ticks, and all the hands whirl when you charge a throw. The bezel and blades spin while the dial stays upright, so you can check the time while it saws through things. The dial and the glowing ring around the shield double as your health gauge: green when healthy, amber below 60%, and a throbbing red below 30%. Each change pops up a warning ("ROLEZ: AMBER WARNING", "ROLEZ: RED ALERT!") and the shield pulses.

## Enemy antics
Nothing works. Fix it with violence.
- **Idle gags:** when you're a few steps away, regular enemies yawn, check their phones, trip over nothing ("I meant to do that"), or start arguments with each other about parking spots and pizza. Get close and they panic.
- **Trash talk:** speech bubbles with taunts while they fight you.
- **Joke weapons:** rats and crabs throw wrench boomerangs, snakes and slimes fire plungers that stick to your face (THWOOP), beetles and bugs lob exploding fruitcakes that bounce once, and spiders, mantises and lizards swing Gerald the rubber chicken.
- **Dramatic deaths:** enemies get launched into the sky ("WORTH IT!"), flattened like pancakes, faint, or float away as ghosts.

## Doomslab (final boss)
A towering, hunched iron golem redrawn to match the reference picture: bevelled stone-dark armour plates, a hooded pale skull face with a metal respirator and glowing blue eyes, two huge hexagonal shoulder blocks with red crests, an exposed ribbed mechanical core, back spikes, massive thigh plates and a long slotted blade for an arm.
- **Ground shock:** raises the crackling blade, drives it into the floor, and sends electric shock waves racing both ways. Jump them.
- **The swarm:** his chest doors swing open and a hive of spider bots pours out and chases you. Smash them with combos, the ROLEZ shield or by dashing.
- **Slab quake:** a huge stomp shakes iron slabs loose from above. Watch the shadows.
- **Ankle sweep:** a low blade sweep across the floor. Jump it.
- **Finale:** he falls apart in a chain of explosions and a white flash.
- **Cutscene:** every time level 5 starts, a full-screen video plays (`video/boss-cutscene2.mp4`). It can't be skipped. If the browser blocks autoplay, a big TAP TO PLAY button appears.

To get there fast, use the **level buttons (2 to 5)** under PLAY on the title screen.

(Wyrmageddon the dragon is benched for now and stays in the code.)

## Storm Surge (combo attack)
Every hit of the 3-hit combo (J, X or right-click, or HIT on a phone) makes the orb robot's whole body crackle with lightning. It flickers white-blue, zaps nearby enemies with arcs, and reaches a little behind you as well as in front. The third hit is a bigger OVERVOLT burst.
