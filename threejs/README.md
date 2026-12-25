# Smash and Dash, Three.js build

A browser version of the Godot prototype, built on:

- **Three.js** (0.170.0) for rendering, lighting, shadows, bloom and tone mapping
- **Rapier** (`@dimforge/rapier3d-compat` 0.19.3) for physics: the car, the crew, the ragdoll joints, and the town colliders
- **three.quarks** (0.16.0) for particles: crash sparks and drift dust

The town models come from the Kenney kit in `../assets/kenney/`. Each job picks its time of day in `../data/jobs.json`.

## Run it

Browsers block module and model loading from `file://`, so serve the repo over HTTP. You need Node.js installed. From the repo root:

```
npx serve .
```

Then open the address it prints, with `/threejs/` on the end (usually http://localhost:3000/threejs/). The first run downloads `serve` from npm, and the page needs internet access to load the libraries from the CDN.

## Controls

| Action | Key |
| --- | --- |
| Drive, or run when on foot | Arrow keys or W A S D |
| Handbrake (drift) | Space |
| Get out and rob, or get back in | E |
| Grab a crew member who was thrown out | G |
| Restart the job | R |
| Buckle or unbuckle a seat (driver, mechanic, lookout, gunner) | 1, 2, 3, 4 |
| Change time of day (for testing) | T |

Seatbelt status isn't shown on screen, on purpose.

If it runs slowly, add `?q=low` to the address. That turns off road reflections, contact shadows and the edge blur.

## The corner store job

1. Pull in at the Quick Stop and press E. Everyone jumps out.
2. You run one person. The other three grab cash on their own. Walk over cash to pick it up (up to three bundles), and run it to the car.
3. If nobody is near the clerk for 7 seconds, they hit the alarm and the cops come sooner.
4. Get in with E. The rest of the crew run back.
5. There's always a chase. The cops can keep up for the first 20 seconds, then you can shake them. Stay slow next to one for 5 seconds and you're busted.
6. Stars follow `star_rules` in `../data/jobs.json`: one for escaping, two with a bonus, three with every bonus.

Everyone gets back in unbuckled.

## The look

- Clean toy shapes and bright colours, with movie lighting: long shadows by day, lit windows, headlight beams and glossy roads at night.
- **Chase camera:** behind and above the car, looking well up the road.
- **Pull-back:** when anyone is out of the car, thrown out or robbing, the camera pulls back and up to fit the car and everyone outside. It returns when they're all in.
- **Weather and wear:** wind in the trees and crops, drifting cloud shadows by day, cracked asphalt, and puddles that catch the lights.
- **Slow motion:** big crashes and explosions slow down for a moment.
- **Silhouettes:** crew and cars glow through anything that hides them, each in their own colour.
- **Pop-up city:** buildings between the camera and the action squash down flat, then spring back up.

## Destruction

- Everything comes loose: trees, lamps, fences, bushes, hay bales, signs, gas pumps and wreckage are all physical.
- Buildings are drawn whole until something hits them. Then `destruct.js` slices that building into chunks. Whatever was hit flies off, and chunks left without support fall.
- Houses give way easily. Towers slow you down a lot, but keep knocking out the base and they come down.
- Gas pumps explode, and take most things nearby with them.
- Restarting the job (R) rebuilds the town.

## Next: arrests and gadgets

- When you crash and someone is thrown out, a cop gets out and cuffs them. Another player has to break them free before they're dragged to the police car.
- Anyone put in a police car is gone for the job, unless that car crashes. Then they fly out and can be picked up.
- The aim is to get rid of the cops. You earn things to throw out of the car: oil slicks first, then stranger ones.
- If everyone is caught, you're busted.

## Files

- `index.html`: pinned library versions and the on-screen help
- `main.js`: setup, controls, crash detection, skid marks, main loop
- `look.js`: sky, sun, road reflections, street lamps, post-processing
- `presets.js`: day, dusk and night settings
- `camera.js`: the chase and pull-back camera
- `xray.js`: silhouettes for hidden crew and cars
- `materials.js`: town materials, lit windows and the squashing buildings
- `destruct.js`: breakable buildings, loose props and explosions
- `map.js`: streets, gas station, farms and countryside
- `car.js`, `crew.js`, `effects.js`: the car, the ragdolls, sparks and tyre smoke
- `job.js`: the robbery, from pulling in to the stars
- `cops.js`: police driving and arrivals
- `hud.js`: everything on screen, and the saved best score
- `physics.js`, `groups.js`: Rapier setup and collision groups

## Still open

- Frame rate and handling haven't been judged on a real graphics card.
- Only the corner store job is playable.
- No sound yet.
- One player only. Couch co-op with gamepads comes later.
