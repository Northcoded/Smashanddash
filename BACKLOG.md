# Backlog

Agreed ideas, parked while the look is being refined. Nothing here is built yet.

## Open town, played in runs
- One run is one crime spree, about 20 minutes. Start with a basic car and an empty bag.
- 3 or 4 jobs light up around town at once. You choose which to hit: easy and cheap, or hard and rich.
- Every drop changes the light (built), raises the heat and brings tougher cops.
- After each drop, pick 1 of 3 upgrades.
- Then choose: cash out, or do one more job.
- **Busted: lose all money that isn't banked. Keep upgrades.** (Decided)
- Jobs, cops, weather and upgrades are shuffled every run.
- Banked cash buys lasting things between runs: cars, gadgets, new areas, from the country store up to the city.
- Co-op shares one car, one bag and one run. The crew votes on upgrades.
- A few dense districts, not one huge map.
- First test: three jobs, the upgrade pick, and cash out or keep going, all on the current block.

## Comedy: amateurs, not gangsters
Tone: Fun with Dick and Jane. Ordinary broke people who are terrible at crime and slowly get good at it.
Rule: the joke comes from the physics and the players, never from a cutscene. It must stay readable and quick to recover from.

Picked, in this order:
1. (Done, at Quick Stop) **ATM on a rope.** Tow it behind the car and it swings out on corners. The ATM does the smashing: buildings, cars, cops, street furniture. The rope only pulls. Everything passes through it, so it never snags on a lamp post or wraps round a building.
2. (Done on the block) **A little cash flies out when you crash.** Only sometimes, and only a small amount. It's a gag, not a penalty.
3. **Running dive** into the moving car. Miss and you slide along the road.
4. (Started: thrown out of wrecked cars, chase on foot, trip over) **Clumsy cops.** They slip, tackle each other and end up on your bonnet.
5. **Blooper replay.** The run's best tumble in slow motion on the results screen.
6. (Done: crates, a crystal swan and a vault door, see block/haul.js) **Big loot, at some shops only.** A safe, a sofa, a giant fish. Takes two people and swings about.

Maybe later: awful disguises, hanging out of the window, slapstick shops, silly awards.

## Move into the new block from the original town
Crew, robbing on foot, gadgets, garage, arrests and rescues, breakable buildings.

## Later
Engine, tyre, siren and crash sounds (voices are in), couch co-op with gamepads, LAN play.
Record your own screams, to go with the faces.

## Physical comedy sequence for the Three.js block

Keep controls responsive while bodies overreact. Seats keep their personality when a controller joins or leaves. The next passes follow this order after crew movement and active landing reactions.

3. Vehicle occupants and attachment physics. React to braking and turns, grab onto moving vehicles and release safely.
4. Environmental comedy and chain reactions. Connect street props, hydrants and loose objects through impacts.
5. Police incompetence and civilian reactions. Let officers and bystanders react to the same pile-up in different ways.
6. Comedy camera and instant replays. Keep the driver in control and the shared screen readable.
7. Ridiculous robbery mechanics. Start with the towable ATM, then oversized loot and awkward cooperative carries.
