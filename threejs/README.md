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

## Checked, and still open

Run in headless Chrome on software rendering: it loads, drives to 32 m/s, drifts, crashes, throws out unbelted crew, keeps belted crew in, and thrown crew get back up.

Still open:

- **Frame rate and feel.** Neither has been judged on a real GPU with real hands on the keys.
- **Look.** The car is still a plain box, and the sky is a flat colour.
- **Game loop.** No robbery, bag, timer, cops or stars yet.
