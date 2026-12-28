# Destruction on the block

A hit should tell you **what gave way, what it cost and where you can go now**.
Keep the first impact sharp. Let heavier objects land a beat later. The car
should still be fun to drive back out.

## First route · Quick Stop to Bell Auto Body

Use Quick Stop mode. Aim west through either large shop window, a little
outside the cash bundles. Aim for the brickwork beside the safe. Punch
through the rear shutter into the alley. Across the alley are two steel doors
into Bell Auto Body. Break through the garage to the west avenue. The reverse
route works too. A straight line at z = −2.85 or 6.35 clears the permanent
store fixtures for a square-on coupe. Cross traffic, street furniture and
crates can still get in the way.

The centre post on the garage's street side is a different target. Hit it hard
to bring down the projecting sign. A glancing hit can leave a scar for the
next cruiser to finish. Loose panels can knock into nearby props and bowl
people over. An officer can create the escape route for the getaway driver.

## What gives way

| Part | Full hit, m/s | Speed kept across face | Result |
| --- | ---: | ---: | --- |
| Shelf | 4 | 91% | Goods and loose stock |
| Packing crate | 4 | 94% | Broken boards |
| Shop glass | 5 | 93% | Glazing and frame clear together |
| Rolling shutter | 7 | 84% | Steel slats tumble into the bay |
| Garage post | 9 | 78% | Front support releases the sign |
| Brick infill | 10 | 74% | Loose masonry opens a stockroom lane |

Only a solver contact counts. Below 48% of the threshold, the panel holds.
Otherwise each hit adds the square of the fraction reached. Two hits at 75%
break a fresh panel. Only the normal component loses speed. Permanent walls,
the safe core and neighbouring buildings stay solid. The roof cutaway is a
camera aid. It does not indicate roof failure.

Every break disables the collider and removes the same pedestrian and
sight-line bounds. Each opening stays open on the next delivery. A bust or
restart restores every panel, support and collider. The street shares a
48-body budget across fruit, litter and structural debris. The oldest loose
piece retires first. Construction fragments expire after 14 seconds. Broken
openings persist independently of the debris.

## Car consequences

Dents and detachable parts still follow the existing body damage model.
At a velocity change of 6 m/s or more, the getaway car accumulates front,
rear or wheel damage. A front impact can produce steam and engine sputter.
A rear impact makes the exhaust louder under load. Side hits bend a wheel
and can produce sparks and a rhythmic knock. Steering remains available.
At 10 m/s of velocity change the struck pane can break independently on the
getaway car or either cruiser. Vehicle damage resets at a successful drop.

## Verification

Run node --test threejs/block/*.test.mjs from the repository root.
On a fresh Quick Stop page, run (await import('./chaos-check.js')).checkBreach()
in the console. It resets the job, drives through the garage, checks both
doors and verifies restoration. Also test a partial hit from each side, a
police-created breach, a drop before restart and replay scrubbing back
through a collapse. Confirm that no additional debris spawns on replay.

## Next tests before expanding to another street

- Measure frame time during three simultaneous breaches on the normal and low presets.
- Check how often the camera loses the driver under the shop canopy.
- Tune the amount of masonry that can deflect a moving car. Keep a clear
  opening wider than the car when debris settles.
- Keep full floor collapse, loss of steering and persistent engine failure
  out of this pass. They need a recovery path for trapped crews.

## Bearing failures

At Bell Auto Body, each outer post supports one bay. The centre post
supports both bays on its side. The masonry drops after 0.16 and 0.36
seconds of simulation time. The street sign follows at 0.56 seconds
on the west side. A falling lintel tears out any remaining shutter.
Driving through a shutter alone leaves its supports intact. At Quick Stop,
the brickwork beside the safe drops a second course after 0.26 seconds.

Run `(await import('./chaos-check.js')).checkCollapse()` on an idle Quick
Stop page to check the centre impact, event order, debris cap and reset.
Scrub back across the hit to inspect both bays and the sign separately.
