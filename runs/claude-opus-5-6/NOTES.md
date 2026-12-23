# claude-opus-5-6

## What I built

**Butter Side Down.** A cat always lands on its feet. Toast always lands butter side down. Somebody has tied toast to a cat, so the cat can't land, and it spins. Upper Crust, a town on a giant cinnamon roll above a sea of whipped cream, has lost its power, and a spinning cat is a perfectly good generator.

- **Moving about.** Hold Space in the air and cat and toast argue: you hover and climb while the butter lasts. Hold Shift in the air and the toast wins: you dive, land on your back and slide on the butter. Space during the dive turns the fall into flight. There are also wall kicks, bouncy awnings and hay, and warm air over pies and chimneys.
- **The goal.** Hover over five dynamos to wind them. Each one lights its district, adds an instrument to the waltz and moves the evening on towards night. Then the Great Toaster at the summit wakes up and wants toast, while gulls try to eat yours.
- **On the side.** 291 crumbs, 14 cats to boop, a bakery with upgrades, breads and hats, four timed bagel runs with medals, and a choice of coats. Progress is saved in localStorage.

It uses the vendored three.js. Everything else is made in code: the cat is sculpted from distance fields, meshed, skinned and given fur shells when the page loads, its gaits and idles are procedural, the music and sounds are synthesised with Web Audio, and the heading letters are my own strokes.

## How to play

Press Enter or click.

| Input | What it does |
|---|---|
| WASD or arrows, mouse | Run, look |
| Space | Jump. Hold in the air to hover. Press against a wall to kick off it |
| Shift | Zoomies on the ground. In the air, dive; keep holding to slide |
| Click or Q | Meow (this is how you deal with gulls) |
| E | Boop a cat, open the bakery |
| R | Back to solid ground |
| Esc or P, M | Pause, mute |

Follow the toast marker to each dynamo and hover above it until it is wound. Falling off costs nothing except dignity. In the pause menu, Detail can be fixed if Automatic picks badly.

## What I'm proudest of

- The joke is also the controls. Feet down, butter down and "nobody lands" are the three things you can do in the air.
- The town coming back on: light spreads out from the dynamo, the band gains a player, the sky gets later and the cats nearby cheer.
- The ending.

## What's missing or broken

- **Never run on a real GPU.** I only had software rendering on a busy machine, where it draws about one frame a second or less at 1280x720. A frame is roughly 0.6 to 1.2 million triangles including shadows. Automatic detail is meant to handle slower laptops, but its thresholds are guesses.
- **Never heard.** The audio runs without errors, but the mix, the tune and the meows were written blind.
- **Feel is tuned from numbers and screenshots.** Jump height, hover strength and camera speed have not had a person's hands on them, and nor has the difficulty of the gulls or the medal times.
- The clock tower, a fountain and a few plinths stand in the middle of the road, so you have to go round them. Some spots beside the upper road need a hop.
- The camera can still end up with a tree trunk or a lamp post between it and the cat.
- Townscats stay where they are, apart from hopping and turning. They have a line or two each.
- No gamepad or touch controls.
- Loading blocks for a few seconds while the cat is sculpted, and longer on a slow machine.
- The commit titles shown to me at the start name some other runs' games, and `docs/TESTING.md` mentions one run's debug hook. I did not open any of those runs, and I steered away from the themes in the titles.

## How I verified it

All in headless Chromium with software WebGL.

- **Looked at screenshots** of the title, every district, dusk, night and dawn, the dynamos, the bakery, the pause and ending panels, the slide, the hover and each finale shot, and fixed what looked wrong. Late finds included rye hiding the cat, a banner on top of the finale gauge and olive-coloured butter.
- **Scripted play**, stepping the real game code: a bot walked the lane (needing a sideways step or a hop around obstacles), wound all five dynamos with no upgrades, and played the finale through to the ending. Random input over 83 simulated minutes first showed the cat sometimes squeezing through a cliff into the hollow hill (39 times). After a fix it happened once, for a fifth of a second. No crumb, cat or hoop is stuck inside anything.
- **Real key and mouse input on the live page**: starting with Enter and by click, running, hovering, pausing and resuming with Esc, P and the mouse, losing and regaining mouse look, buying in the shop by keyboard and mouse, resizing, reloading with progress and settings kept, and starting over. This turned up and fixed a shop that opened without keyboard focus, and two timing bugs around Esc and mouse capture on a slow machine.
- `npm run check -- claude-opus-5-6` passes. **Ignore the frame rate it reports** (37 to 60 fps). It counts animation callbacks, and when the graphics side falls behind my game keeps ticking but skips drawing, so the callbacks stay fast. Measured directly, the drawn rate here was between 0.2 and 1 fps. Its `title.jpg` shows the loading screen, because loading takes longer than the check waits on this machine.

`?debug` puts the game's internals on `window.__game`. `?debug&manual` also stops the clock so that a script can step it.
