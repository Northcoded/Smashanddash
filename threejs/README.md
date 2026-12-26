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

If it runs slowly, add `?q=low` to the address. That turns off road reflections, contact shadows, soft shadows, sun shafts, grass blades and the edge blur.

## The corner store job

1. Pull in at the Quick Stop and press E. Everyone jumps out.
2. You run one person. The other three grab cash on their own. Walk over cash to pick it up (up to three bundles), and run it to the car.
3. If nobody is near the clerk for 7 seconds, they hit the alarm and the cops come sooner.
4. Get in with E. The rest of the crew run back.
5. There's always a chase. The cops can keep up for the first 13 seconds or so, then you can shake them.
6. Stars follow `star_rules` in `../data/jobs.json`: one for escaping, two with a bonus, three with every bonus.

Everyone gets back in unbuckled.

## The look

- Clean toy shapes and bright colours, with movie lighting: long shadows by day, lit windows, headlight beams and glossy roads at night.
- **Chase camera:** behind and above the car, looking well up the road.
- **Pull-back:** when anyone is out of the car, thrown out or robbing, the camera pulls back and up to fit the car and everyone outside. It returns when they're all in.
- **Weather and wear:** wind in the trees and crops, drifting cloud shadows by day, cracked asphalt, and puddles that catch the lights.
- **Grounded:** `ground.js` bakes two maps of the whole town from above. One holds shade, worn earth and paths, so everything sits in the ground. The other holds the light that lamps, signs and shop windows throw on the street and walls.
- **Light:** low sun from ahead, shadows that soften with distance, sun shafts through the haze, and reflections of the actual sky.
- **Windows:** each one shows a room with depth, worked out in the shader with no extra models.
- **Colour rule:** red is you, blue is cops, green is cash, yellow is where to go. Scenery stays off those reds and blues.
- **Life:** a river with arched bridges, signs, string lights, parked cars, people who leap out of the way, and rain with lightning on night jobs.
- **Slow motion:** big crashes and explosions slow down for a moment.
- **Silhouettes:** crew and cars glow through anything that hides them, each in their own colour.
- **Pop-up city:** buildings between the camera and the action squash down flat, then spring back up.

## Destruction

- Everything comes loose: trees, lamps, fences, bushes, hay bales, signs, gas pumps and wreckage are all physical.
- Buildings are drawn whole until something hits them. Then `destruct.js` slices that building into chunks. Whatever was hit flies off, and chunks left without support fall.
- Houses give way easily. Towers slow you down a lot, but keep knocking out the base and they come down.
- Gas pumps explode, and take most things nearby with them.
- Restarting the job (R) rebuilds the town.

## Cops, arrests and gadgets

- Two cruisers chase you, with two more in reserve. Lose them, or wreck them all. Each wreck pays $100.
- A hard hit throws people out, more of them the harder you hit. They run for the car and jump in if you slow down nearby. G pulls them in from a little further away.
- A cop will get out and cuff anyone left in the road, then drag them to the cruiser. Crew nearby run to help. On foot, mash E next to them. In the car, press G close by, or run the officer over.
- Anyone put in a cruiser is gone for the job, and a quarter of the pay with them, unless that cruiser crashes. Then they fly out.
- If you're the one taken, you carry on as another crew member. If everyone is taken, or a cop pins your car for too long, you're busted.
- Gadgets are unlocked in the garage after a job, with what you've earned. Prices and uses are in `../data/gadgets.json`. F drops one behind the car, Q switches. Wrecking a cop gives you an extra use.
- To try them all, add `?cash=20000` to the address, finish or fail a job, and buy them.

## Files

- `index.html`: pinned library versions and the on-screen help
- `main.js`: setup, controls, crash detection, skid marks, main loop
- `look.js`: sky, sun, road reflections, street lamps, post-processing
- `presets.js`: day, dusk and night settings
- `camera.js`: the chase and pull-back camera
- `xray.js`: silhouettes for hidden crew and cars
- `materials.js`: town materials, lit windows and the squashing buildings
- `destruct.js`: breakable buildings, loose props and explosions
- `ground.js`: the baked shade and light maps, and the hills
- `grass.js`: blades of grass around the action
- `soft-shadows.js`, `finish.js`: shadow softening, sun shafts and edge finishing
- `life.js`: river, bridges, signs, string lights, people, rain
- `map.js`: streets, gas station, farms and countryside
- `car.js`, `crew.js`, `effects.js`: the car, the ragdolls, sparks and tyre smoke
- `job.js`: the robbery, from pulling in to the stars
- `cops.js`: police driving and arrivals
- `guide.js`: the signs, trail and rings that show what to do
- `gadgets.js`: things you throw out of the car
- `save.js`: money, unlocked gadgets and best scores
- `hud.js`: everything on screen, and the garage
- `physics.js`, `groups.js`: Rapier setup and collision groups

## Still open

- Frame rate and handling haven't been judged on a real graphics card.
- Only the corner store job is playable.
- No sound yet.
- One player only. Couch co-op with gamepads comes later.

## City block (new look)

`threejs/block/` is a playable slice of the new, real-scale look. It sits beside the original town and shares its engine.
Open `/threejs/block/`. Add `?q=low` for a lighter version, or `?look=0` to `?look=3` to start in a given light.

- The loop: stop at the green light, load the bag, lose the cops, make the drop at the gold light. Every drop changes the time of day and weather.
- `block.js` streets, traffic, cops, the job loop and the four looks (`LOOKS`). `kit.js` buildings and materials. `signs.js` shop signs. `cars80.js` cars. `people.js` people.
- High detail is on by default. Press H to switch it, or open with `?q=normal`. It adds bounced light (`../bounce.js`), live reflections, and shadows from headlights, sirens and street lamps.
- The picture is deliberately crisp: no film grain, no motion blur, no lens blur. Please keep it that way.
- `rain.js` rain, splashes and puddle rings, lit by whatever lights are nearby.
- `birds.js` a few small groups of birds on the wires and roof edges. A fast car or a crash sends them up; they land somewhere else.
- `mist.js` tyre smoke, road spray and steam. Cars dent where they're hit and stay dented until the next job.
- The picture shrinks slightly by itself if frames run late, and sharpens again when there's room (`pace` in `block.js`). The corner shows fps and sharpness. Full sharpness is always the target; never lower the top end to suit slower machines. Press P for how long the graphics card spends on each part. Sharpness only drops when that's shown to help; if the computer is the slow part it stays full.
- `../faster.js` draws the same picture for less: lamps that add nothing are skipped, building shadows are kept, plain-coloured pieces are drawn together. Nothing in it may change how things look.
- Sizes are real metres. Brick courses are 7.5 cm, cracks a centimetre or two. Oversized surface detail makes it look like a model.
- Buildings keep their size. When one hides your car, a clean round window opens in it (`cutaway` in `kit.js`).
- Not carried over yet: robbing on foot, gadgets, garage, arrests, breakable buildings.
- Textures and building parts in `block/assets/` are from Poly Haven (CC0).
- Two render targets must never share a cloned depth texture: three gives both the same one on the card, and the later passes then read a wiped depth. That silently switched off bounced light until this was fixed.
- Sliding (`_slide` in `car.js`): `loose` is how far the back has let go. Handbrake breaks it loose, throttle and steering keep it loose, and grip returns gradually. In a doughnut the camera holds still; in a slide it looks where the car is going.
- `block/tyres.js` lays rubber, `block/mist.js` does smoke, `block/wetroad.js` decides where water lies (the ground and its reflections both ask `water()`).
- The block takes one driving step per frame, as long as the frame was. Fixed steps stuttered whenever the screen wasn't at exactly 60.
- Never share a material between plain and instanced meshes, or render inside a render: three re-picks every shader each time it switches.
- `block/windows.js`: rooms behind the glass, found by following the line of sight in. Per-shop choices must be keyed to a rounded wall position, or they flicker.
- Road wear follows the street (`rd` in `ground()`: x across, y along). Cracks are lines across and along it, never contour lines of noise.
- People: `block/figure.js` is the shared body (fifteen points, a waist included, bones worked out from them, skin stretched on the card), `block/doll.js` the ragdoll, `block/people.js` who they are and what they do, `block/loose.js` what they drop. Walking, flying and getting up all just move the points, so any one can follow any other.
- After a fall, most people perform (`ACTS` in `people.js`), then keel over. Some grab the roof and hang on (`grip` in `doll.js`). Anyone in flight knocks over whoever they hit.
- Voices: `block/voices.js` plays recorded lines from `block/assets/voices/`. They're made by `tools/voices.py` (Kokoro speech, Apache 2.0, then stretched into screams). To change what people say, edit the lists there and run it again. M cycles voices on, polite, off.
- The big slow-motion crash is `megaCrash()` in `block.js`: hits over 13.5 m/s, 65% of the time, then not again for 45 to 90 seconds. `tempo()` is the only place that slows time.
- The navigator is `nag()` and `navigate()` in `block.js`: at most one line every 45 to 80 seconds.
- Faces: `block/faces.js`. Photos are cropped in the browser and kept in its local storage, up to eight. They never go in this folder or over the network. The eyes and mouth are moved about in the shader, so they have to be lined up with the guide.
- Being pushed out of something isn't speed: `_touch` in `doll.js` moves the old position too. Without that, a car bumper throws people sixteen metres up.
- Crew only go through the windscreen when a crash takes off more than 10.9 m/s, which means nearly flat out into something solid. They run back by themselves and dive in once you slow down.
