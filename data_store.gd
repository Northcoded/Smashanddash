class_name DataStore
extends RefCounted

## Loads static game data (res://data) and the player's local save file (user://).
## Local play needs no database: static data is JSON, progress is one JSON save file.
## Multiplayer progress and accounts belong on a server (see notes in README).

const PERKS_PATH := "res://data/perks.json"
const SAVE_PATH := "user://save.json"

const DEFAULT_SAVE := {
	"banked_cash": 0,
	"unlocked_routes": [],
	"unlocked_vehicles": ["sedan"],
	"perk_levels": {},
}


static func load_perks() -> Dictionary:
	var text := FileAccess.get_file_as_string(PERKS_PATH)
	var parsed = JSON.parse_string(text)
	if parsed == null:
		push_error("Could not parse %s" % PERKS_PATH)
		return {"perks": [], "combos": []}
	return parsed


static func load_save() -> Dictionary:
	if not FileAccess.file_exists(SAVE_PATH):
		return DEFAULT_SAVE.duplicate(true)
	var text := FileAccess.get_file_as_string(SAVE_PATH)
	var parsed = JSON.parse_string(text)
	if parsed == null:
		push_warning("Save file unreadable; starting fresh.")
		return DEFAULT_SAVE.duplicate(true)
	# Fill in any keys added in later versions.
	for key in DEFAULT_SAVE:
		if not parsed.has(key):
			parsed[key] = DEFAULT_SAVE[key]
	return parsed


static func save_game(data: Dictionary) -> void:
	var file := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file == null:
		push_error("Could not write save file: %s" % FileAccess.get_open_error())
		return
	file.store_string(JSON.stringify(data, "\t"))
	file.close()


## Returns the combos whose required perks are all at level 1 or higher.
static func active_combos(perk_levels: Dictionary, combos: Array) -> Array:
	var active := []
	for combo in combos:
		var ok := true
		for perk_id in combo["requires"]:
			if int(perk_levels.get(perk_id, 0)) < 1:
				ok = false
				break
		if ok:
			active.append(combo)
	return active
