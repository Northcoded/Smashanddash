# Smash and Dash

See [Destruction on the block](DESTRUCTION.md) for the new drive-through route, damage thresholds and reset tests.

Serve the repository root over HTTP and open `/threejs/block/`. The game uses the existing CDN import map. Use `?mode=classic` for the previous curb pickup loop or `?q=low` for lighter rendering.

## Four jobs in one spree

Follow the green marker, stop at the curb and press G to send the crew or E to join them. Each gold drop banks the haul and unlocks the next address. The green circles mark ordinary loot. The gold circle is an optional bonus for a human player.

| Stop | Regular haul | Bonus | Alarm | Response |
| --- | ---: | ---: | ---: | --- |
| Quick Stop | $900 | $600 | 16 s | Two cruisers |
| Last Call | $1,350 | $850 | 13 s | Spike strip |
| Lustre Jewels | $2,100 | $1,400 | 10 s | SWAT van and spikes |
| Union Bank | $3,300 | $2,500 | 8 s | Helicopter, SWAT and spikes |

Watch for pumps by Quick Stop. Crates slow returning runners at Last Call. Stay by a jewellery case or bank deposit box while its ring drains. The bank vault takes four uninterrupted seconds. Drive around the checkpoint in the open half of the road. A helicopter helps the second cruiser aim ahead of the getaway car.

After Union Bank the route repeats at maximum heat. A bust keeps completed drops and banked cash. R starts over. In Sound Studio, try a cruiser wreck during a pursuit and then trigger another shop alarm to hear dispatch follow up. Rebuild the extra offline takes with `python3 threejs/tools/radio.py --spree` from the repository root.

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

Run `node --test threejs/block/heist.test.mjs` from the repository root. For a manual check, try the two solo routes, let the alarm expire, test rescue near a cuffed player, reset mid-jump, then join and unplug pads during a job. Verify that the next address activates after a drop and classic still pays a curb delivery.

## Who's talking

`voices.js` gives the floor to one person on the street and one in the car. Anyone else who gets hit gets a short yelp. A passenger's direction pad (IJKL on the keyboard, for Vern) shouts directions while they're in the car. Shouts wait in a queue of three, a repeat only changes what's waiting, and the third time of asking gets an angry version. The street drops back while someone in the car is talking.

`banter.js` directs the crew: what they notice, who says it, when they stop and when they pick it up again. See [the director](AUDIO_INTEGRATION.md#the-crews-director).

`../tools/movie_voices.py` replaces everybody with an acted cast from ElevenLabs, matched to [CAST.md](CAST.md). On GitHub: Actions, Movie voices, Run workflow. `price` is free, `try` records three characters to listen to, `everyone` puts the lot on a branch called `movie-voices`.

People on foot find their way round stopped cars with `roundCar` in `contact.js`. If a crew member still makes no headway for two seconds they squeeze through, so a job can't hang on someone wedged in a corner. Traffic holds back from the shop during a robbery.

## Street cues and controls

Follow the loading-bay paint to Quick Stop. The roof lifts when the crew goes inside. The crew carry cases, the safe dial fills while someone stands by it and the alarm flashes faster as time runs out. A flashing red marker warns of an arrest. When progress stalls for 20 seconds the objective and controls return. Press C or select Controls for help at any time.

Boarding accepts a press up to 120 ms early and gives you 100 ms grace after leaving reach. You must still be close, moving slowly enough and have a clear path. Hard crashes freeze play briefly. The getaway and cruisers get repaired after a drop. In Quick Stop, broken shop glass, damaged shelves, toppled lamps and street wreckage carry into the next job. A bust or restart restores the block. Classic resets its street after each delivery.

The default view targets 60 FPS with a 1080p pixel budget. Wet pavement keeps its reflections, refreshed up to 30 times per second. Resolution drops in steps when the browser repeatedly misses frames, then recovers slowly. Press P to see timing and resolution. The overlay also shows the 95th percentile and worst gameplay frame intervals over the last 180 samples. At 60 FPS the target interval is 16.7 ms. Toggle P off and back on to start a fresh capture. The low preset caps the image at a 720p pixel budget.

High detail (H) enables live car reflections, extra shadows, bounced light and near-field parallax on brick using an estimate from the existing scans. Open with `?q=high` for the larger shadow maps and 1440p pixel budget as well. Normal and low detail retain the masonry trim and texture contrast. Keep the route legible through lighting, layout and animation first. Use explicit prompts for requested help, stalled progress or urgent danger.

## Crew motion

The Driver banks into corners, Red leads with a shoulder, Green flinches near traffic and Goldie lists toward the loaded case. Wet stops add a brief scramble. Crew can flinch without an automatic dive taking control away. Actual collisions can still knock them down. Airborne characters try to land feet first or brace with their hands before the first bounce.

Run `node --test threejs/block/*.test.mjs` from the root. On the block page, run `(await import('./landing-check.js')).checkLandings()` in the browser console to exercise 72 isolated falls. The slowest time measures simulated seconds until settling.

## Street pileups

From the starting position, drive along the shop sidewalk past the loading bay. Aim for the shopping cart in front of the striped fruit stand. Try hitting it off-centre, then come back on foot. Fruit can trip runners, bins spill rubbish, torn hydrants throw bodies and loose objects, and one scaffold can bring down the next. Up to four water jets and 48 rolling pieces can be active at once. Jets last six seconds and loose pieces expire after twelve.

The driver braces harder than the passengers. A side hit can bend a wheel, loosen a door or tear its outer panel off. These movements leave the driving controls intact. Passengers boarding at a jog grab the side before climbing in. A sharp turn can shake them off with their cash still in hand.

One cruiser follows while the other aims ahead when the route is clear. Officers sprinting into each other can both go down. Nearby witnesses scatter, look closer or raise their phones. The phone pose is an animation and never records video.

To replay the test in the browser console, run `(await import('./chaos-check.js')).checkChaos()` on a fresh Quick Stop page. It resets the run, drives through the market, checks the impact events and verifies that restarting removes temporary physics bodies.

Run `(await import("./contact-check.js")).checkContacts()` in the browser console to test a thin wall, a side strike and two wagon landings in isolation. Each case checks for finite poses and a settled landing after five simulated seconds.

## Walls that break where they're hit

Drive at a shop window, shutter, brick wall, counter or shelf in any of the four shops or the garage. It breaks around the point you hit, leaves a gap the car fits through, and the rest stays standing until something hits that too. Overhangs hang on for a moment, then drop.

`shatter.js` works out the pieces with no drawing or physics, so `shatter.test.mjs` can run it. `walls.js` draws them in one batch each for rubble and glass, gives the rubble bodies, and swaps the panel's collider for one on each side of the gap. To make something new breakable, add it to a building's `fragile` list and call `broken.panel(item, boxes)` with the boxes it's drawn from. Replays record every piece.

Ordinary buildings, shop side walls and roofs don't break yet.

### Gameplay events

Subscribe through `events.js`. The following notifications include a world-space position.

| Event | Other fields |
| --- | --- |
| `street.impact` | `kind`, `material`, `reaction`, `speed` in metres per second |
| `vehicle.partLost` | `part` is either `door` or `bumper` |
| `crew.slipped` | `crewId` identifying the passenger who lost their grip |
| `police.collision` | No additional fields |

## Finding the way

`route.js` measures everything along the loop of streets, so the next turn is known from the far end of the road. The sign at the top shows that turn and how far off it is, grows about three seconds before it, and arrows run round the corner on the road. It sticks to its choice when both ways are about the same, and only says to turn round when that's really quicker. `route.test.mjs` drives every job to every other.

## Steering

A key is all or nothing, so `Car._slide` winds the wheel on the way a thumb would when `car.eased` is set: a tap nudges, holding builds, slower at speed, and the other way catches at once. With both held, the last one pressed wins. Gamepads send `steer`, from -1 to 1. Police cars still use the old switches.

## Light

Each look in `LOOKS` can set `cool`, `warm` and `vivid` for the final grade. Walls keep their full colour, and `OLD` in `kit.js` is the paint. `T` steps through the looks.

## Falling apart

`assembly.js` is the list of what's bolted to a car and how much each part takes. Doors and bumpers were already loose; now the hood, trunk lid, roof and wheels are too. A panel works loose and flaps first, then the next knock or the wind takes it. A car never loses its last two wheels, and never more than two parts in one knock. Missing wheels drag it to that side and slow it down; missing panels make it a touch quicker. `car80` cuts the panels out of the painted shell, `damage.js` throws them, `snapshots.js` records them, and a visit to the garage puts everything back. Upgrades are meant to go in the same list.

## Explosions

`blast.js` works every flame, spark and puff out from how long ago it started, on the graphics card. Nothing is stepped, so a replay only sets `blast.now`. Smoke waits its turn, so the whole column is laid down at the moment of the bang.

## The cars

`assets/getaway.glb` is one detailed model already cut into what can come off it: hood, trunk lid, roof, doors, rear quarter windows, bumpers and wheels. `getaway.js` bolts those into the same sockets the built cars have, so damage, replays and the crew treat it the same. Lamps, rain and blood are painted on by where a point sits on the car.

The police car (`patrol.glb`) goes together the same way; `SPECS` in `getaway.js` says where each one's doors, glass, bumpers and lamps are. Traffic is one mesh per model, painted red, and whatever's red takes that car's own colour. Nobody else is given red: it's how you find yourself.

## The people

The crew, the police and the people on the street are textured models, 9,000 to 15,000 triangles each, standing in the same pose and tied to the same fourteen bones as everybody else (`figure.js`, `loadPeople`). Walks, tumbles, replays, blood, outlines through walls and uploaded photo faces all work on them as they did on the simple bodies, which are still there for anyone without a model.

- Hair and police caps are separate, so they still fly off. There's a skull underneath.
- Broad people carry their shoulders and hips out (`sh`, `hp`), and `splay` keeps arms off a belly.
- Screaming swells the head, drops the jaw and pops the eyes. Pause, Screaming eyes: normal, popping or ridiculous. It's remembered. The eye and mouth positions are per person.
- Everyone also has a version of about 4,000 triangles, used when they're small on the screen. `Figures.show` picks.
- Three street models make the whole crowd. The shader gives each person their own clothes, skin and hair colour. The hot dog is still a simple body.
- The same models sit in the cars (`seated` in `figure.js`, `aboard` in `getaway.js`).
- `tools/people/person.mjs` turns a rigged A-pose model into one of these. `people.json` says where each face is and where the hair starts.

## On a phone

Open the same page on a phone, upright or sideways. `phone.js` spots it (`?phone=1` or `?phone=0` to decide by hand), `touch.js` is the thumb stick and pedals.

- Phones load `assets/phone`: the same models with smaller pictures, because the full set needs about 900 MB of graphics memory. After changing anything in `assets`, run `tools/phone/shrink.mjs`.
- Computers never load any of that, and their settings haven't changed.
- `zoomFor` steps the camera back on an upright screen so the whole street fits.

## The heavy police

`units.js` builds the helicopter and the SWAT truck in code. `response.js` decides when they turn up. The helicopter stays ahead of the car, off to one side, so it never hangs between the camera and you.

## The chase

`hustle.js` has the rules and numbers, with no drawing in it. Near misses, slides, cops on your tail and wrecks start a cash chain. Each one adds to it and resets the clock; the multiplier goes up every three. Let the clock run out and it's banked in the bag. Hit something hard and it's gone. Hold a slide and you get a shove out of it.

`keen()` sets how fast a cop will go: quicker than you when he's far behind, about your speed when he's close. Every 20 seconds on the run with loot aboard the heat goes up one, more cops come, and the drop pays 25% more.

## Robberies

`heist.js` runs them, `twists.js` deals what's different each time: extra cash, a slow alarm, one that's already ringing, a power cut, a jackpot, payday. Piles grabbed within three seconds of each other pay a quarter more each time. Or drive in through the front: a ram raid skips the big prize and brings the cops at once, but whatever you drive over is yours.

`launch()` in `block.js` slows time and goes in close on anyone thrown from a car, crew or cop. Otherwise the camera never looks away while you're driving.

## Blood

Most people who get hit don't bleed at all. `Luck` in `wounds.js` decides, and gets likelier each time it doesn't happen; then `burst()` is everything at once: fountains, a splash in every direction, teeth, sometimes an arm off at the elbow, and anyone nearby gets covered. It's drawn as a stain that darkens the road, with a wet layer over the deep parts.

## The film at the end

Every drop ends with the whole run, cut down. `film.js` records all of it, storing only what changed between frames. `replay.js` marks each thing that happens, `cutter.js` turns the marks into a list of shots (fast from the helicopter between moments, slow for the hits, the best one twice, every ejection in), and `premiere()` in `replay.js` films them. Dents are logged and put back in order, so the car starts clean. `film.hit` and `film.skip` are for sound.

## Signs

`signs.js` builds them as solid shapes from real letter outlines: letters on a rail, lit boxes, painted boards with lamps, and neon tube. `headline()` makes the big ones over the shops you rob. The outlines are in `lettering.js`, baked by `tools/lettering.py`; a new word in a font needs its letters listed there first.

## Smooth edges

The street is drawn with four samples a pixel, at up to one and a half times the size it's shown, and FXAA goes over the finished colours. Don't add a pass that darkens or brightens along edges from the depth picture: it has one value a pixel, and that's what made everything jagged before.

## Upgrades

After every drop you pick one of three parts. `upgrades.js` has the nine of them and every number they change (tested without drawing), `parts.js` builds the models on their sockets, and `pick.js` is the screen. Nitro (Shift, B, or a button on a phone) and oil (Q, RB) get three goes a job. Parts stay on through a bust; Restart the run takes them off. What's bolted to the bonnet, roof or boot leaves with it in a crash and comes back with the repair.

To add one: an entry in `upgrades`, a model with the same name in `make`, a socket in `makeParts`, and whatever it does in `Mods`. New gameplay events for sound: `gadget.used` (`kind`: nitro or oil) and `police.slipped`.

## The show

The night is filmed like a ride-along police show. `show.js` only watches and films; it never decides anything in the game. `episode.js` has every word it says (clean enough for telly) and the clock.

- **Cards**: black, before each job, with the time, the place and a witness.
- **Captions**: bottom left. A bigger moment can replace a smaller one; small ones keep their distance.
- **The kerb**: after the bust replay, `busted()` poses the crew and officers at one clear spot on the nearer avenue, films it for 6.4 s and puts every car back where it was. Any key or tap skips it.
- **AIR 3**: the first stretch of a highlight, and the Overhead replay angle, are the helicopter's heat camera. At heat 4 it also gets a small screen in the corner for nine seconds (not on phones). `shared.uHeat` is 1 while it's looking.

`ON PATROL` is the first look. The old rainy night is now the fifth.

## Inside the shops

`fitout.js` is the kit: shelving, coolers, bottles, tills, busts, neon, the loot itself, and `Room`, which lights each shop from up to six lamps in the shader. `fitted.js` holds each shop's floor, walls, jokes and lamp colours. `store.js` (Quick Stop) and `premises.js` (the other three) still decide what's solid and what breaks, and `layout.js` is unchanged. Labels and posters are invented brands.

Bottles and boxes in a shop more than 48 m away aren't drawn. Phones get the painted art at half size.

## Towns

`town.js` makes the buildings. Sunset Strip is the town; `highrise` is its skyline and `dress` is what the shops you can rob wear. Two others are kept for later: `?town=hard`, `?town=neon`. B swaps between them. Lit things use `lit()`, which pales them by day.

## Blood

`wounds.js` decides how bad it is from how hard they were hit: a trip is a few drops, a car at speed is a burst, a pool and, some of the time, a fountain. `blood.js` does the rest.

- **On the ground** it's all one picture of the town seen from above that says how deep it is at each spot. Drops, pools, smears, tyres and shoes are stamped into it, so puddles merge. A stamp can also push blood aside, which is how tyres cut through a pool. `stamp()` adds to it, `depth(x, z)` reads it roughly.
- **Things react to it.** Call `roll(id, x, z, halfWidth, stain)` for anything that rolls or drags and `walk(person)` for anyone on foot. Tyres throw it up and leave tracks, shoes leave prints, bins, fruit, the cash machine and the vault door drag it about, the surface ripples, and running through a deep patch can put someone on their back.
- **Rain** thins it out, and pools on the road find their way to the gutter.
- **On walls** it runs down. Breaking the wall takes it away. Cars wear it on the front and sills until the rain gets it off, and people wear it until the run restarts.
- **Loose bits:** teeth, dentures, a glass eye or a wig, from `People.lose()`.
- **Replays** rewind the ground by drawing the stamps up to that moment into a second picture.
- **Off switch:** Pause, Blood. It's remembered. Hats and shopping still fly.

## Instant replay

`director.js` films it: one camera waits at the scene while the car comes at it, time slows for the hit, then a single move round whoever came off worst. Highlights after a drop or a bust show nothing but a line of text, and any key moves on (V brings up the controls).

Press V to replay the last ten seconds of game time. This pauses the shared game for everyone. The director moves from overhead to street level, slows down the impact and follows the person who went flying. A reaction angle closes the shot. You can switch views or drag the timeline to pause and scrub.

| Action | Keyboard | Joined gamepad |
| --- | --- | --- |
| Open or close replay | V | Right stick click |
| Pause or play | Space | A |
| Seek half a second and pause | Left or right arrow | D-pad left or right |
| Change angle | X | X |
| Cycle director speed, ½×, ¼× and 2× | Z | Y |
| Skip | Esc | B |
| Toggle automatic highlights during live play | B | |

The highest-scoring incident plays once at delivery. Hits less than 700 ms apart build a combo. A lone minor collision won't trigger an automatic replay. Skipping continues the payout screen. Restarting clears the recording.

The recorder samples at up to 24 Hz and keeps two banks of 240 visual snapshots plus one live restore slot. It interpolates the main cars and character poses. Scrubbing never steps Rapier, replays dialogue or awards money. Transient particles are hidden, and lighting, vehicle dents and recycled decal slots can reflect the end of the clip. Replays stay in memory only.

## County Dispatch

Open [Sound Studio](sound-studio.html) on the same HTTP server. Try **Run
meltdown** for a scripted thirty-second pursuit or trigger incidents yourself.
Use the take selector for individual lines. Sliders apply to the next take.
Reset shift clears memory. Cut channel keeps the incident history.

In Quick Stop, alarm dispatch starts when heat rises. Collision events now
carry officerId, target (shopper or partner) and, for partner tackles, partnerId.
These are on-foot incidents. Dispatch remembers the four badges and repeat
store visits across drops. Restart clears memory. Replay, mute and hiding
the tab cut transmissions. The bank is clean in both audible M modes.

See [County lines](CAST.md) for cast direction. The 106 local temporary clips
use Flite through FFmpeg (slt, rms, awb and kal16). Dale and Walt share rms
at different rates. Captions remain available if decoding fails. Edit
radio/lines.json and run python3 threejs/tools/radio.py from the repository
root with FFmpeg built with libflite and libopus. Commit bank.js and scratch.ogg
together. Run node --test threejs/block/radio/director.test.mjs.

## Patrol shifts

Car 84 starts with Dale driving and Kit riding along. Car 17 starts with Walt
driving and Len riding along. After a drop the partners swap. Watch the radio
caption for the driver's car number. Dale closes on the rear quarter, Kit
cuts across the route, Len brakes late and Walt tries to block from ahead.
On foot Dale and Len commit to a straight rush. Sidestep them to force a miss.

In Quick Stop, after losing a cruiser, its driver can run to a visible sleeping
car within 17 metres while all suspects are in the getaway car. The loan uses
the actual parked rigid body. The driver leaves the foot chase until reset.
A drop or restart restores the fleet. This first version has no interior
occupant rendering for borrowed cars.

**Run pursuit** in Sound Studio stages a roadblock, an escape, contact between
cruisers, a wreck and a borrowed car. The other buttons inject individual events.
Gameplay uses police.incident with kind and officerId, plus partnerId for
joint incidents. Mistakes and wreck count persist through drops. Inspect
window.game.dispatch and window.game.cops for current totals and tactics.

## Cargo and handling

Each shop has one big prize, and it goes on the car instead of in the bag. `haul.js` holds the rules and `cargo.js` draws it and moves it. Vern fetches it unless a player gets there first.

- **Quick Stop: an ATM on a rope.** It swings out on corners and breaks whatever it hits, spilling cash each time. It never gets stuck: if a wall's in the way, it comes through.
- **Last Call: five crates on the roof.** `Stack` leans them with the car's sideways pull. Corner too hard and they go one at a time.
- **Lustre Jewels: a crystal swan.** Every crash takes some of its value.
- **Union Bank: the vault door.** Heavy: slow to pull away and slow to stop. A flat-out crash knocks it off and it rolls away.

What a load does to the driving is `load` in `HAULS`. The getaway car's handling is `_slide` in `../car.js`. `springs.js` moves the body on its suspension: roll, dive, two wheels, hops over kerbs. It's only for show. The physics body only turns, so the car can't end up on its roof.

Shopfronts, shelves and counters in all four shops break. The side and back walls don't.
