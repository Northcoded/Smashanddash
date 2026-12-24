# Autumn Pursuit: Look and Design

This extends STYLE_GUIDE.md. The style guide covers palette, lighting presets, and materials. This file covers how the game looks and feels to play.

## 1. Art direction pillars

1. **Cosy danger.** The town is warm and familiar. The threat is the cold blue creeping in.
2. **Readable from above.** Every car, crew member, and hazard must be identifiable from the high camera at a glance.
3. **Chunky and toy-like.** Low-poly, bevelled, slightly exaggerated. Nothing realistic.
4. **Crew personality.** The four crew are the faces of the game. Their silhouettes and colours tell them apart.

## 2. Readability rules

- Every important object has a silhouette that reads without colour (test in greyscale).
- Friendly and hostile objects differ in shape, not just colour. Police are white with a lightbar; crew are warm colours with a clear outline.
- Minimum size for anything the player must react to: about 1.5 car lengths on screen.
- Hazards use the yellow chevron and red mesh language from the reference shots.
- Keep the road surface free of clutter in the racing line. Leaves and props sit on the shoulders.

## 3. Crew

Four crew members, one per station. Each has a distinct hat or hood, plus one accent colour used on their portrait, station panel, and lightbar icon.

| Crew | Station | Look | Accent |
|---|---|---|---|
| Driver | Driver | Rust-red jacket, flat cap, scarf | Orange `#E0701F` |
| Mechanic | Winch | Olive coveralls, hard hat, tool belt | Olive `#7A7A3A` |
| Lookout | Lookout | Mustard jumper, headset, binoculars | Gold `#D9A441` |
| Gunner | Gunner | Navy hoodie, hood up, fingerless gloves | Plum `#7B4F6E` |

- Portraits are flat, three-quarter, bust-style, with a thick outline.
- Crew are never wider than the car in silhouette, so they don't obscure the road.

## 4. Vehicles

**The Wagon (getaway car, the crew's car)**
- Boxy old station wagon, cream body with rust-red wood-panel trim
- Roof rack with the radio dish (lookout station)
- Winch arm on the front bumper (winch station)
- Spike launcher hatch on the rear (gunner station)
- Bigger than police cars, so it reads as the team's car in every shot
- Headlights: warm, with a soft volumetric beam in snow and fog

**Police**
- Cruisers: off-white body, black stripe, lightbar on the roof
- SUV interceptors: dark navy, bull bar, flatter lightbar
- Helicopter: dark silhouette with a bright white searchlight

**Vehicle module visuals**
- Upgrades change the car's visuals: a stronger winch gets a thicker arm, a bigger spike launcher gets extra hatches, a radio jammer adds an antenna.
- Modules are visible, so the player can see their build from the camera.

## 5. Environments

Each district has a clear look so the player knows where they are.

- **Main Street:** Shopfronts with warm windows, striped awnings, bunting in autumn colours
- **Old Quarter:** Brick buildings, iron railings, lanterns, cobbles
- **Town Square:** Fountain, stage for the harvest festival, market stalls
- **Mill Road:** Wooden mill with a slow water wheel, hay bales
- **Orchard Lane:** Rows of orange and red trees, fruit crates, a farm stand
- **Hilltop:** Jeweller and clifftop views, guard rails, telescopes
- **Lake Road:** Cliff road over a frozen lake, bridge that lowers, ice patches
- **Hilltop Square:** Bank with stone columns, flags, the final boss arena

Environment rules:
- Each district has one signature prop that appears nowhere else (the water wheel, the stage, the telescope).
- Lake Road is the only place with snow and ice, as a late-game surprise.
- Props sit on the shoulders, not the racing line.

## 6. HUD

Layout (1280x720 reference):
- **Top left:** Heat meter. Amber at low heat, shifting to red from Heat 4.
- **Top centre:** Job timer. Turns red in the last 10 seconds.
- **Top right:** Bag total with a pop animation on each pickup.
- **Bottom:** Four crew panels in a row, each with the portrait, accent colour, a status ring for the station, and cooldown icons.
- **Bottom right:** Small minimap as a ring of the town, with the car and police icons.
- **Under the car:** Car health bar, shown only when damaged.
- **Bonus objectives:** Small tracker on the left, collapsible, with a stamp when complete.

## 7. Menus

- **Title screen:** Sunset over the town, with the game title in a chunky display face. Press start to join.
- **Crew select:** Four empty slots on a bench. Players join with a button press and pick a crew member.
- **Job select:** Town map as a stylised drawing, with pins for each job. Locked jobs show a padlock.
- **Garage:** Warm barn interior with a single bulb, the Wagon on a lift. Upgrades appear on a workbench.
- **Perk pick:** Three cards, one per perk, with the icon and a short description. Combo hints show as a small chain icon.
- **Results:** Cash counts up, bonus stamps slam in, and a short crew line plays.

## 8. Typography

- **Display (titles, job names):** Fredoka (rounded, friendly, OFL licence)
- **Body and HUD numbers:** Nunito (clear at small sizes, OFL licence)
- Numbers use tabular figures so the cash total doesn't jitter.

Both fonts are free for commercial use under the SIL Open Font License. Check the current licence terms before shipping.

## 9. Iconography

- Flat icons with a single outline, 2 px at the reference size
- Rounded corners, no gradients
- Perk icons use the accent colour of the perk's tag (drift, loot, escape, and so on)

## 10. Feel and juice

- **Hit feedback:** Short screen shake, a burst of leaves on impact, a brief flash on the target.
- **Cash pickup:** The number pops and the bag icon bounces.
- **Heat up:** The meter flashes once, and the strobe colour bleeds into the HUD.
- **Boss moments:** Brief slow motion when the helicopter appears, and when the vault opens.
- **UI motion:** Ease-out for panels, short bounce for stamps and pops. Nothing lingers longer than about 0.3 seconds.

## 11. Accessibility

- Heat level is shown by number and shape as well as colour.
- Police and crew are distinguished by shape and outline, not only colour.
- Strobe intensity has a reduce-flashing option that switches to a steady light.
- Text sizes have a larger option for the HUD and menus.
- Controls can be remapped per controller slot.

## 12. Naming

Use the palette names from STYLE_GUIDE.md in code and in asset names: `road_rust`, `grass_olive`, `sky_dusk_top`, `key_amber`, `police_red`, `police_blue`, and so on. Keep one source of truth for colours so changing the palette updates everything.
