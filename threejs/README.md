# Autumn Pursuit, Three.js build

A browser version of the Godot prototype, built on:

- **Three.js** (0.170.0) for rendering, lighting, shadows, bloom and tone mapping
- **Rapier** (`@dimforge/rapier3d-compat` 0.19.3) for physics: the car, the crew, the ragdoll joints, and the town colliders
- **three.quarks** (0.16.0) for particles: crash sparks and drift dust

The town models come from the Kenney kit in `../assets/kenney/`. The lighting presets come from `presets.js`, which mirrors the Godot `main.gd`.

## Run it

Browsers block module and model loading from `file://`, so serve the repo over HTTP. You need Node.js installed. From the repo root:

```
npx serve .
```

Then open the address it prints, with `/threejs/` on the end (usually http://localhost:3000/threejs/). The first run downloads `serve` from npm, and the page needs internet access to load the libraries from the CDN.

## Controls

| Action | Key |
| --- | --- |
| Drive | Arrow keys or W A S D |
| Handbrake (drift) | Space |
| Grab a crew member | G |
| Buckle or unbuckle a seat (driver, mechanic, lookout, gunner) | 1, 2, 3, 4 |

Seatbelt status isn't shown on screen, on purpose.

## Files

- `index.html`: the import map (pinned library versions) and the HUD
- `main.js`: scene, lights, post-processing, input, crash detection, skid marks, camera, main loop
- `physics.js`: Rapier setup
- `groups.js`: collision groups (world, car, crew)
- `map.js`: the town, ported from `world_map.gd`
- `car.js`: the car, with arcade forces ported from `car_controller.gd`
- `crew.js`: the crew ragdolls, states, belts and grabbing, ported from `ragdoll.gd`
- `effects.js`: three.quarks sparks and dust
- `presets.js`: lighting presets

## Not checked yet

This build hasn't been run in a browser yet, so these need a look:

- **Kit scale and orientation.** `KIT_SCALE` (4.0), `TILE` (6.0), and the road yaw are guesses.
- **Library paths.** The Rapier and three.quarks URLs in `index.html` were checked against the CDN and return 200. If the browser console still reports a 404, fix the path there.
- **Library APIs.** The three.quarks 0.16 and Rapier 0.19.3 calls were checked against each package's type declarations. The burst timing and particle sizes may still need tuning.
- **Car feel.** The arcade numbers match the Godot version, but Rapier's solver may need the grip and steering values retuned.
