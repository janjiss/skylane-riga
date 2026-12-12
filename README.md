# Skylane: Neo Rīga 2149

A flying-car racer over a vertical future Rīga, inspired by Beam Breakers (2002). Built with three.js.

**Play:** https://neoriga.janis.wtf/

The game starts without an account. Story progress, cars and credits save automatically
in this browser on this device. Clearing site data removes the save. Progress does
not sync across browsers or devices.

This repository holds only the built game (static files for GitHub Pages).

Keyboard controls · W or A thrust · S or Z brake · ←/→ steer · ↑/↓ or Space/Shift climb and descend · E boost · Q drift · F throw · C camera · R reset.

On touchscreens, hold THRUST to accelerate, release to coast and hold BRAKE to slow down or reverse. Steer and change altitude with your left thumb. Gamepads are also supported.

## Credits
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence (ODbL).
- Motion capture: [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu) (funded by NSF EIA-0196217).
- People: MakeHuman / MPFB assets (CC0).
- Surface textures: [ambientCG](https://ambientcg.com) (CC0) — see `textures/README.md`.
- Engine: [three.js](https://threejs.org) (MIT).

## Presentation layer

`index.html` loads the published game and then `presentation/main.js`. The latter
extends Three.js materials, the title camera and the HUD. The campaign, driving
simulation and mission definitions remain in the original build.

The game bundle uses `browser-save.js` for the existing `skylane.save.v2` slot.
If the slot is empty, the game can reuse the last active player's locally cached
progress. It never requests a server copy. The bundle also keeps former turret
footprints reserved during city layout, then omits them from rendering and collisions.

When replacing the static build, preserve the browser save and rooftop changes,
retain the two presentation tags and update
the hashed imports and named exports in `presentation/engine.js`. Check the
shader hooks against the new build. Serve the repository root over HTTP and
open `/?missions` for the game's isolated test runs. Check a delivery, a landing,
a race and a jammed GPS on both desktop and landscape touch layouts.
