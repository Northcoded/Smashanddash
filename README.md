# Autumn Pursuit

Working title. A stylized, high-angle arcade chase game set at dusk in autumn hills.
Police pursuit, handbrake drifts, and a heat system that shifts the light toward blue.

## Status

Prototype scaffold (Godot 4.8+):

- Dusk lighting preset (Preset A from the style guide), with two more presets ready to try
- Ring road with a rust-red surface on an olive ground
- Arcade car: throttle, brake, steering, and handbrake drift with lateral grip
- Chase camera that follows the car's heading
- Falling orange leaves around the car

Not built yet: police AI, heat system, roadblocks, spike strips, helicopter, audio, UI, and the bank-or-bust loop.

## Run it

1. Install Godot 4.8 or newer (Forward+ renderer).
2. Open the `autumn-pursuit` folder in Godot (Import, then select `project.godot`).
3. Press F5.

## Controls

| Action | Key |
|---|---|
| Throttle | Up arrow |
| Brake / reverse | Down arrow |
| Steer | Left / Right arrows |
| Handbrake (drift) | Enter or Space |
| Grab a standing crew member | G |
| Buckle or unbuckle a seat (driver, mechanic, lookout, gunner) | 1, 2, 3, 4 |

## Tuning

- Car feel: the `@export` values in `car_controller.gd` (`grip`, `drift_grip`, `steer_rate`, `engine_accel`).
- Look: change `PRESET_ACTIVE` in `main.gd` to `"last_light"` or `"blue_hour"` to see the heat presets.
- Colours and materials: see `STYLE_GUIDE.md`.

## Files

- `project.godot`: project config
- `main.tscn`: root scene (just the script attached to a Node3D)
- `main.gd`: builds the environment, road, car, and camera
- `car_controller.gd`: arcade car physics
- `STYLE_GUIDE.md`: palette, lighting presets, materials, and effects

## Data files

- `data/perks.json`: perks and combos (combos fire when all required perks are owned)
- `data/jobs.json`: the nine jobs, from Corner Store to Hilltop Bank, with timers, police, bonus objectives, and unlock links
- `data_store.gd`: loads the data files and reads and writes the local save (`user://save.json`)
- `data/stations.json`: the four car stations (driver, winch, lookout, gunner) and shared car rules

No database is needed for local or LAN co-op. Online play with shared accounts would need a server.
