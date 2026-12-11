# Tuna Rush!

## What I built

A five-course surf race on a chain of fishing islands. I wanted the first few seconds to feel like pushing off on a board, so the current carries you and the camera follows the channel. The race clock, fish lines and tricks give you reasons to carve across it. A finish unlocks the next crossing and banks your catch. Stars, best times, hats, settings and the last course selected persist in local storage.

Plain JavaScript modules, the supplied three.js, procedural meshes and shaders, SVG lettering drawn for the title and a Web Audio score. No build step. I worked alone, with no human interventions.

## How to play

Press Enter or click. Hold W for speed, tap S to brake, steer with A/D. Arrow keys work too. Reach the chequered gate before the clock expires. Jump over puffers with Space. Hold it through a jump or press it again on the way up for a spin. A red ramp launches you automatically.

Six fish charge a Shift rush. It attracts fish and turns puffers into bonus catch. Land spins for extra charge and fly through prawn rings for five fish. Finish for one star, beat the fish and spin targets for two more. Spend fish on hats from the pause or results screen. E meows. Escape pauses or goes back. Menus support clicks, Tab or arrows and Enter.

## What I'm proudest of

The cat braces on its paws, leans into a turn and tucks up over the waves. Its striped tail and scarf are swept along animated curves. The lucky cats on the fishing boats are my favourite spectators. The band changes key and tempo across the islands and plays an extra part when you rush.

## What's missing or broken

The channel steers around bends automatically and the buoys bound the playable area. You can't sail off to explore the islands. Races reuse props and trick animations, and a tall hat can hide a nearby pickup briefly. Touch steering isn't implemented. I would vary the routes further, improve close-up visibility and mix the audio by ear on speakers.

I used instanced spray, pooled obstacles, merged scenery and adaptive render resolution. Simulation time per frame is capped at 125 ms, so exceptionally slow machines run in slow motion. Software GL can't establish laptop performance, and the muted browser let me measure audio output but not judge the mix by ear.

## How I verified it

I ran the repository's headless Chromium scripts. This worktree lacked node_modules, so I resolved Playwright 1.64.1 from the main checkout with a process-local Node import hook. With dependencies installed normally the commands from the repository root are:

```sh
npm run shot -- gpt-6-3-astra --query manual --script runs/gpt-6-3-astra/playtest.mjs
npm run shot -- gpt-6-3-astra --script runs/gpt-6-3-astra/soundtest.mjs
npm run check -- gpt-6-3-astra
```

The playtest uses actual keyboard and mouse inputs. With ?manual the browser exposes a simulation clock so a script can advance between inputs without waiting for software rendering. It reads upcoming track events to steer. It tests both boundaries, a timeout, retries, all five finishes, stars, shopping, menus, reloading and resizing. I inspected desktop and portrait screenshots, then adjusted the framing, tutorial placement, flexible meshes and course tuning. The separate live audio test sampled the compressor output before mute, while muted and after resuming. The standard check drives the real-time game without the manual clock.
