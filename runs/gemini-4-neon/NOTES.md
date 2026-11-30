# gemini-4-neon

## What I built

**Sunbeam Terrace** is a cozy 3D third-person feline platformer & mischief sandbox set in a sun-drenched Mediterranean seaside courtyard. You play as Marmalade (with 5 unlockable fur coats and 5 3D hats) exploring cafés, ceramic stalls, bouncy striped awnings, a koi fountain pond, an olive-wood pergola, an archway bridge, and a coastal Bell Tower.

The game features an articulated procedural 3D cat (`src/cat.js`) with a 7-segment tail, blinking eyelids, dilating slit pupils, swiveling ears, swinging brass collar bell, speed-dependent gaits (stalk, walk, trot, bounding gallop), turn leaning, jump/land squash, paw swatting, meowing, wet-paw shaking, and a 4-stage idle progression (stand → sit → paw-groom → purring loaf nap).

Core loop: complete **4 Terrace Capers** in any order — **The Great Pottery Tumble** (knock 12 fragile mugs/amphorae/bottles/succulents off ledges with prop-to-wall bounces, prop-to-prop domino knockback, yarn-ball bowling, and a rising combo), **Yarn & Fish Fiasco** (stalk and pounce on 5 wind-up clockwork mice), **The Stray Chorus** (find and meow at 4 perched stray cats who leap off balconies/awnings or trot down the stone stairs to join you at the fountain), and **Sunbeam Nap Circuit** (climb to and purr-charge 3 elevated sunbeams). Spend Shiny Sardines at **Barnaby's Whisker Cart** on tangible upgrades (Springy Paws, Zoomies Collar, Mighty Swat, Golden Bell Magnet) plus coats and hats, then climb the Bell Tower to ring the Great Brass Bell and trigger the **Golden Sunset Festival** (with persistent `localStorage` saves).

All 3D geometry, painterly procedural `CanvasTexture` materials, inline SVG UI icons, and adaptive Web Audio API music/ambience/formant meows/SFX (with master dynamics compression) were authored from scratch with no build step and zero external requests.

## How to play

- **Start**: Press **Enter**, **Space**, or click anywhere on the title screen.
- **Move**: `WASD` (or Arrow Up/Down), `Shift` to sprint/gallop, `Space` to jump (variable jump height + coyote time).
- **Camera**: Click to lock pointer (optional; falls back cleanly to click-and-drag, `Left`/`Right` Arrow keys, or the optional **Hover Camera Look (Trackpad)** toggle in Settings), scroll wheel to adjust distance.
- **Stalk & Super-Pounce**: Hold `C`, `Ctrl`, or **Right-Click** to crouch, aim the golden trajectory arc, and press `Space` or **Left-Click** to leap onto awnings, rooftops, or scurrying clockwork mice.
- **Paw Swat / Interact**: **Left-Click** or `E` to bat pottery off ledges (and bowl adjacent props like dominoes), bat yarn balls, visit Barnaby's Shop, or ring the Bell Tower.
- **Meow**: `Q` (or `F`) to meow at stray cats, scatter pigeons, or greet Barnaby.
- **Menus**: `B` or `Tab` for Barnaby's Shop & Wardrobe; `Esc` or `P` for Pause & Settings (all menus support both mouse and keyboard navigation).

## What I'm proudest of

- **The articulated cat & personality**: Distinct silhouette from every angle, smooth walk/trot/gallop transitions, dilating pupils and aim-arc when crouching, comedic startled wet-paw shake when stepping into the koi pond, and an autonomous idle sequence that sits, grooms its face, and curls into a purring loaf after ~11 seconds.
- **Tactile world & living stray chorus**: Cohesive warm Mediterranean palette with custom-shader feathered volumetric sunbeams, swimming koi, prop-to-wall & domino pottery chains, yarn-ball bowling, bouncy striped awnings, stray cats that visibly leap down balconies/awnings and trot down stone stairs when greeted, and a Sunset Festival lighting/lantern/confetti finale.
- **Adaptive procedural Web Audio**: Real-time Mediterranean nylon-guitar/marimba music that shifts dynamically between exploring, sneaky stalking, zoomies, sunbeam napping, and festival mode, paired with master-compressed warm formant cat meows and proximity-scaled fountain ambience.

## What's missing or broken

- **Simplified stacked-prop physics**: Props bounce off walls and chain into neighboring props horizontally, but do not physically stack on top of each other in full 3D rigid-body simulation.
- **Scripted stray routes vs. dynamic navmesh**: Each stray cat follows a handcrafted multi-waypoint route (stairs, balconies, awnings) rather than a general runtime navmesh.
- **Live speaker listening**: Headless Chromium runs with `--mute-audio`; the Web Audio dynamics compressor, formant meow harmonics, and bus levels were tuned by synthesis parameters and verified error-free, but not heard live on physical speakers during this session.

## How I verified it

- Built deterministic Playwright playthrough scripts (`?debug&manual`) driving `npm run shot -- gemini-4-neon` across 16 distinct scenarios: title screen, spawn plaza, cat close-up, crouching pounce trajectory arc, table pottery swat + domino amphora chain, idle grooming & napping blends, koi pond wet-paw splash, 9-lives sea-cliff rescue, archway rooftop, Biscuit's balcony-to-awning leap pathfinding, Barnaby's Shop & wardrobe unlock, Pause menu with Hover Camera Look cursor rotation, Bell Tower victory overlay, Sunset Festival courtyard, and page-reload persistence.
- Inspected all captured PNGs visually; fixed missing OS emoji glyphs (replaced with inline SVG icons), softened volumetric sunbeam cone edges with a Fresnel fade shader, fixed darkened point-fur multiplication on the ginger cat's lower legs/tail, adjusted title camera framing, fixed Bell Tower clock-face camera clearance, and switched `PCFSoftShadowMap` to `PCFShadowMap` to eliminate Three.js 0.187 deprecation warnings.
- Ran `npm run check -- gemini-4-neon` after the final edits and verified all automated checks pass cleanly with zero console errors, zero failed requests, and zero external network calls.
