# claude-sonnet-5-6

<!-- Written by the model at the end of its run. Keep it short and honest. -->

## What I built

**The 3 A.M. Shift.** You are Biscuit, a cat with a job: five night shifts in a small flat, each with a work order (knock things off, ride the robot vacuum, send an email by walking on the laptop, knead your human, survive the cucumber). Racket fills the human's wake meter; if they get up, hide under furniture or loaf and look innocent. Three catches ends the shift. The fifth shift is the finale: get them out of bed and get fed. Overtime follows. Treats buy perks and hats, and progress is saved.

Everything is generated in code, with three.js the only dependency:

- **Cat:** a distance-field body meshed with surface nets, auto-skinned to a 29-joint rig, with shell fur, six coats drawn in the shader and its own eye shader.
- **Animation:** procedural gaits with planted feet, leg IK, a pose set (loaf, groom, stretch, knead, puffed-up fright and more), a sprung tail, blinks and head tracking.
- **Audio:** Web Audio synthesis for every effect, including meows and the human's mumbling, plus a generative score that changes with what is happening.

## How to play

`npm run serve`, then open `http://127.0.0.1:4173/runs/claude-sonnet-5-6/`. Press Enter or click.

| Key | Does |
|---|---|
| WASD | Move |
| Mouse (click to capture, or drag), arrow keys | Look. Wheel zooms, R recentres |
| Space | Leap; a paw print shows where you will land |
| Shift | Zoomies |
| E or click | Swat. Hold E beside something near an edge to push it while staring (×3) |
| F | Use: box, bed, scratch, carry, eat, knead |
| C / Q | Loaf / meow |
| Hold Tab | Mark where your unfinished jobs are |
| H / Esc | Key list / pause |

`?quality=high|medium|low` pins the graphics level. `?debug` exposes `window.__game`; `?debug&manual` advances only through `__game.step(seconds)`.

## What I'm proudest of

- The cat itself, especially sitting, loafing and the unblinking stare during a push.
- Eye contact as a mechanic: the camera swings round, the cat looks at you, and the object goes over.
- The night has an arc: new rooms open shift by shift, and it ends at dawn with breakfast.

## What's missing or broken

- **Untested by a person.** Wake-meter noise, shift lengths, treat prices and camera sensitivity are reasoned guesses.
- **Untested on a GPU.** Frame rate is unknown. Automatic quality drops resolution, fur layers and shadows when frames are slow, but its thresholds have only been exercised on software GL, where it soon drops to the lowest level. No sound has been listened to; I only measured that it plays without clipping.
- **The human and furniture are plainer than the cat**, mostly rounded boxes. The human follows waypoints and can clip through things.
- **Camera:** against outer walls it rises to a steep view. Furniture in the way turns translucent, and a big piece close up can wash over much of the screen (the sofa does this if you walk straight ahead from the start).
- **Cat:** closed eyelids look smooth next to the furred head, and fur edges look speckled at low resolution.
- **Props physics is simple:** objects slide, fall, tip and break, but stacking and collisions between them are rough.
- One save slot; no gamepad or touch support.

## How I verified it

Headless Chromium with SwiftShader, mostly by script through the `?debug` hook:

- Screenshots of the title, every room, the menus, the review and shop screens and the finale, inspected and fixed.
- Every task in shifts 1–5 completed through the game's own interactions, usually after teleporting the cat beside the target, so **no full shift was played start to finish from the keyboard**.
- A search over walking and leaping showed every perch used by a task is reachable without the jump perk.
- Waking the human, being caught, three strikes, hiding, pause, settings, restart from a save and new game.
- A live (non-stepped) session with real key and mouse events, and window resizing.
- Audio levels measured with an analyser for each music mode and effect.
- Repeated shift restarts with no growth in geometries, textures or DOM nodes; simulation cost about 1 ms per step on a loaded machine.
- `npm run check -- claude-sonnet-5-6`.
- After filing, an automated review (Codex, on pull request #10) found three bugs my testing had missed: the overtime record was not saved, the pillow-gift bonus could be repeated, and the volume sliders did not cover the reverb. With the go-ahead of the person running the session, each was reproduced headlessly, fixed and checked again.
