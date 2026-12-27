# Quick Stop

Serve the repository root over HTTP and open `/threejs/block/`. The game uses the existing CDN import map. Use `?mode=classic` for the previous curb pickup loop or `?q=low` for lighter rendering.

## One car and four seats

The keyboard drives P1. Press A on a free standard gamepad to pair it with P1 instead. Press Start on other pads to join the next free passenger seat. Back releases a pad. An empty passenger seat runs on AI. All four players share a camera, a bag and a drop. This is local play only.

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Walk or steer | WASD or arrows | Left stick or D-pad |
| Accelerate or reverse | W or S | RT or LT |
| Handbrake | Space | X |
| Exit, board, free a nearby teammate | E | A |
| Send AI from the curb | G | Y |
| Restart | R | |

Stop in the painted loading bay at Quick Stop. Send the crew in or get out yourself. Walk over green cash bundles and carry them back to the car. Stand in the gold circle for two uninterrupted seconds to claim the extra $600. The 16-second alarm brings the cops early if you linger. When the human players are back inside with money and the runners have delivered their haul, head for the gold drop. If a passenger goes through the windscreen, slow down so they can board.

Run `node --test threejs/block/heist.test.mjs` from the repository root. For a manual check, try the two solo routes, let the alarm expire, test rescue near a cuffed player, reset mid-jump, then join and unplug pads during a job. Verify that the shop reopens on the next pickup and classic still pays a curb delivery.

## Street cues and controls

Follow the loading-bay paint to Quick Stop. The roof lifts when the crew goes inside. The crew carry cases, the safe dial fills while someone stands by it and the alarm flashes faster as time runs out. A flashing red marker warns of an arrest. When progress stalls for 20 seconds the objective and controls return. Press C or select Controls for help at any time.

Boarding accepts a press up to 120 ms early and gives you 100 ms grace after leaving reach. You must still be close, moving slowly enough and have a clear path. Hard crashes freeze play briefly. Storefront glass, the two central shelves and hero car bumpers can break. Repairs at restart or after a drop restore them.

High detail (H) adds near-field parallax on brick using an estimate from the existing scans. Normal and low detail retain the masonry trim and texture contrast. Keep the route legible through lighting, layout and animation first. Use explicit prompts for requested help, stalled progress or urgent danger.

## Crew motion

The Driver banks into corners, Red leads with a shoulder, Green flinches near traffic and Goldie lists toward the loaded case. Wet stops add a brief scramble. Crew can flinch without an automatic dive taking control away. Actual collisions can still knock them down. Airborne characters try to land feet first or brace with their hands before the first bounce.

Run `node --test threejs/block/*.test.mjs` from the root. On the block page, run `(await import('./landing-check.js')).checkLandings()` in the browser console to exercise 72 isolated falls. The slowest time measures simulated seconds until settling.
