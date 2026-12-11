# Skylane: Neo Rīga 2149

A flying-car racer over a vertical future Rīga, inspired by Beam Breakers (2002). Built with three.js.

**Play:** https://neoriga.janis.wtf/

Sign in from the menu to save your story, cars and credits across devices. Guest play keeps progress on
the current device. Login and cloud saves are served by a Go API on a Raspberry Pi through Cloudflare Tunnel.

This repository holds only the built game (static files for GitHub Pages).

Controls: W thrust · S brake · A/D steer · Space/Shift climb · E boost · Q drift · C camera · R reset (gamepad supported).

## Credits
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence (ODbL).
- Motion capture: [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu) (funded by NSF EIA-0196217).
- People: MakeHuman / MPFB assets (CC0).
- Surface textures: [ambientCG](https://ambientcg.com) (CC0) — see `textures/README.md`.
- Engine: [three.js](https://threejs.org) (MIT).

## Presentation layer

`index.html` loads the published game and then `presentation/main.js`. The latter
extends Three.js materials, the title camera and the HUD. The campaign, driving
simulation, save system and mission definitions remain in the original build.

When replacing the static build, retain the two presentation tags and update
the hashed imports and named exports in `presentation/engine.js`. Check the
shader hooks against the new build. Serve the repository root over HTTP and
open `/?missions` for the game's isolated test runs. Check a delivery, a landing,
a race and a jammed GPS on both desktop and landscape touch layouts.
