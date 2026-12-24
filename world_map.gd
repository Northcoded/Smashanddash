class_name WorldMap
extends Node3D

## The town map, built from the Kenney kit pieces in res://assets/kenney/.
## Downtown sits in the middle with a tight grid, mixed blocks surround it,
## and countryside runs out to the edge. The corner store sits on the
## outskirts, beside the north road, and that's where the first job starts.
## Any piece that fails to load becomes a grey box, so the map still builds.

const KIT := "res://assets/kenney/"
const KIT_SCALE := 4.0            # uniform scale for kit pieces. Tune after checking sizes in Godot.
const TILE := 6.0                 # world units per grid cell
const DOWNTOWN_RADIUS := 60.0
const MIXED_RADIUS := 130.0
const OUTSKIRTS_RADIUS := 220.0
const DOWNTOWN_STEP := 4          # grid cells between downtown roads
const MIXED_STEP := 6             # grid cells between mixed-block roads

const STORE_POS := Vector3(-8.0, 0.0, -190.0)
const START_POS := Vector3(0.0, 1.0, -172.0)

const DOWNTOWN_BUILDINGS := [
	"city-kit-commercial/building-skyscraper-a",
	"city-kit-commercial/building-skyscraper-b",
	"city-kit-commercial/building-skyscraper-c",
	"city-kit-commercial/building-skyscraper-d",
	"city-kit-commercial/building-skyscraper-e",
	"city-kit-commercial/building-a",
	"city-kit-commercial/building-b",
	"city-kit-commercial/building-c",
	"city-kit-commercial/building-d",
	"city-kit-commercial/building-e",
]
const MIXED_BUILDINGS := [
	"city-kit-suburban/building-type-a",
	"city-kit-suburban/building-type-b",
	"city-kit-suburban/building-type-c",
	"city-kit-suburban/building-type-d",
	"city-kit-suburban/building-type-e",
	"city-kit-suburban/building-type-f",
]
const TREES := [
	"nature-kit/tree_default",
	"nature-kit/tree_oak",
	"nature-kit/tree_pineRoundA",
	"nature-kit/tree_simple",
]

var _cache := {}
var _rng := RandomNumberGenerator.new()


func build() -> void:
	_rng.seed = 1  # same town every run; change for a new layout
	var n := int(ceil(OUTSKIRTS_RADIUS / TILE))
	for i in range(-n, n + 1):
		for j in range(-n, n + 1):
			var pos := Vector3(float(i) * TILE, 0.0, float(j) * TILE)
			var dist := pos.length()
			if dist > OUTSKIRTS_RADIUS:
				continue
			var step := _grid_step(dist)
			var on_i := (i == 0) or (step > 0 and i % step == 0)
			var on_j := (j == 0) or (step > 0 and j % step == 0)
			if on_i or on_j:
				_place_road(pos, on_i, on_j)
			elif dist <= MIXED_RADIUS:
				_place_block(pos, dist)
			else:
				_place_tree(pos)

	_place_store()


func _grid_step(dist: float) -> int:
	if dist <= DOWNTOWN_RADIUS:
		return DOWNTOWN_STEP
	if dist <= MIXED_RADIUS:
		return MIXED_STEP
	return 0  # outskirts: only the two spokes through the centre


func _place_road(pos: Vector3, on_i: bool, on_j: bool) -> void:
	var piece := "city-kit-roads/road-crossroad"
	var yaw := 0.0
	if on_i and not on_j:
		piece = "city-kit-roads/road-straight"       # along Z
	elif on_j and not on_i:
		piece = "city-kit-roads/road-straight"
		yaw = PI / 2.0                                # along X
	_spawn(piece, pos, yaw, KIT_SCALE)


func _place_block(pos: Vector3, dist: float) -> void:
	if _rng.randf() > 0.7:
		return  # some lots stay empty: parking, gaps
	var list: Array = DOWNTOWN_BUILDINGS if dist <= DOWNTOWN_RADIUS else MIXED_BUILDINGS
	var piece: String = list[_rng.randi() % list.size()]
	var yaw := float(_rng.randi() % 4) * PI / 2.0
	_spawn(piece, pos, yaw, KIT_SCALE)


func _place_tree(pos: Vector3) -> void:
	if _rng.randf() > 0.12:
		return
	var piece: String = TREES[_rng.randi() % TREES.size()]
	var jitter := Vector3(_rng.randf_range(-2.0, 2.0), 0.0, _rng.randf_range(-2.0, 2.0))
	_spawn(piece, pos + jitter, _rng.randf() * TAU, KIT_SCALE)


func _place_store() -> void:
	# The corner store: a commercial building with a car park strip beside it.
	_spawn("city-kit-commercial/building-a", STORE_POS, 0.0, KIT_SCALE)


func _spawn(piece: String, pos: Vector3, yaw: float, scale_factor: float) -> void:
	var node := _instance(piece)
	node.position = pos
	node.rotation.y = yaw
	node.scale = Vector3.ONE * scale_factor
	add_child(node)
	_add_box_collider(node)


func _instance(piece: String) -> Node3D:
	var path := KIT + piece + ".glb"
	if not _cache.has(path):
		_cache[path] = load(path) if ResourceLoader.exists(path) else null
	var scene: PackedScene = _cache[path]
	if scene == null:
		push_warning("WorldMap: missing piece %s, using a grey box" % path)
		return _grey_box()
	return scene.instantiate() as Node3D


func _grey_box() -> Node3D:
	var root := Node3D.new()
	var mi := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(1.0, 1.0, 1.0)
	mi.mesh = box
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("6B6B6B")
	mi.material_override = mat
	root.add_child(mi)
	return root


## Gives a piece a box collider that covers all of its meshes, so cars
## and crew can collide with buildings and stay on the road.
func _add_box_collider(root: Node3D) -> void:
	var combined := AABB()
	var first := true
	for m in root.find_children("*", "MeshInstance3D", true, false):
		var mi := m as MeshInstance3D
		var xf := Transform3D()
		var n: Node = mi
		while n != root:
			xf = (n as Node3D).transform * xf
			n = n.get_parent()
		var box := xf * mi.get_aabb()
		combined = box if first else combined.merge(box)
		first = false
	if first:
		return
	# The body goes beside the piece, not inside it, so the piece's scale
	# isn't applied to the collider twice.
	var body := StaticBody3D.new()
	var shape := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = combined.size * root.scale
	shape.shape = bs
	body.add_child(shape)
	add_child(body)
	body.position = root.transform * combined.get_center()
	body.rotation = root.rotation
