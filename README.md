# Skylane: Neo Rīga 2149

A flying-car racer over a vertical future Rīga, inspired by Beam Breakers (2002). Built with three.js.

**Play:** https://neoriga.janis.wtf/

The game starts without an account. Story progress, cars and credits save automatically
in this browser on this device. Clearing site data removes the save. Progress does
not sync across browsers or devices. Use **Save Files → Export Save** in the
main menu to download a JSON backup. To move it to another browser, choose
**Import Save** there and check the story, credits and cars before confirming.
Import replaces the current slot. The file stays local.

This repository holds only the built game (static files for GitHub Pages).

Keyboard controls · W or A thrust · S or Z brake · ←/→ steer · ↑/↓ or Space/Shift climb and descend · E boost · Q drift · F throw · C camera · R reset.

On touchscreens, hold THRUST to accelerate, release to coast and hold BRAKE to slow down or reverse. Steer and change altitude with your left thumb. Gamepads are also supported.

On the first shift the GPS follows the delivery schedule and prioritizes orders
that are still hot. You can deliver in any order. After a failed mission, choose
**Retry Mission** to restart at the launch point or **Keep Flying** to stay in
the city. Retrying the first shift resets its delivery pay and restores the
same addresses and deadlines. Fines still apply.

## Credits
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence (ODbL).
- Motion capture: [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu) (funded by NSF EIA-0196217).
- People: MakeHuman / MPFB assets (CC0).
- Surface textures: [ambientCG](https://ambientcg.com) (CC0) — see `textures/README.md`.
- Engine: [three.js](https://threejs.org) (MIT).

## Presentation layer

`index.html` loads the published game and then `presentation/main.js`. The latter
extends Three.js materials, crowds, delivery windows, the river, the title
camera and the HUD. It also installs the retry and save file menus.
The bundle imports the spatial lookup in `city-index.js` and furniture helpers
in `presentation/market.js`. It owns the mission definitions, the first-shift
route and timer selection, replay hooks and the driving simulation.

The game bundle uses `browser-save.js` for the existing `skylane.save.v2` slot.
If the slot is empty, the game can reuse the last active player's locally cached
progress. It never requests a server copy. The bundle also keeps former turret
footprints reserved during city layout, then omits them from rendering and collisions.

When replacing the static build, preserve those hooks, manual touch throttle,
browser saves, market layout, loading progress and rooftop changes,
retain the two presentation tags and update
the hashed imports and named exports in `presentation/engine.js`. Check the
shader hooks against the new build. Serve the repository root over HTTP and
open `/?missions` for the game's isolated test runs. Check a delivery, a landing,
a race and a jammed GPS on both desktop and landscape touch layouts.
