class_name Ragdoll
extends Node3D

## A floppy crew member. Rides in the car, flies out on a crash, lands dazed,
## gets back up after a few seconds, and can be grabbed and stuffed back in.

enum State { HELD, FLYING, DAZED, STANDING }

const DAZE_AFTER := 1.2        # seconds in the air before they count as landed
const GET_UP_AFTER := 3.0      # seconds dazed before they try to stand
const STAND_TIME := 0.6        # seconds to pull themselves upright
const GRAB_RANGE := 4.0        # metres from the car to grab a standing crew member

var state: State = State.HELD
var car: CarController
var seat_offset := Vector3.ZERO
var parts: Dictionary = {}       # name -> RigidBody3D
var stand_pose: Dictionary = {}  # name -> local position when standing
var timer := 0.0
var dazed_label: Label3D
var belted := false
var strap: MeshInstance3D


func build(car_ref: CarController, shirt: Color, seat: Vector3) -> void:
	car = car_ref
	seat_offset = seat

	_add_part("torso", Vector3(0.5, 0.7, 0.3), Vector3(0.0, 1.0, 0.0), 4.0, shirt)
	_add_seatbelt_strap()
	_add_part("head", Vector3(0.3, 0.3, 0.3), Vector3(0.0, 1.55, 0.0), 2.0, Color("E8B98F"))
	_add_part("arm_l", Vector3(0.16, 0.6, 0.16), Vector3(-0.34, 1.0, 0.0), 1.0, shirt)
	_add_part("arm_r", Vector3(0.16, 0.6, 0.16), Vector3(0.34, 1.0, 0.0), 1.0, shirt)
	_add_part("leg_l", Vector3(0.2, 0.7, 0.2), Vector3(-0.14, 0.35, 0.0), 1.5, Color("3A3A4A"))
	_add_part("leg_r", Vector3(0.2, 0.7, 0.2), Vector3(0.14, 0.35, 0.0), 1.5, Color("3A3A4A"))

	# Floppy ball joints: nothing stops them flailing
	_join("torso", "head", Vector3(0.0, 1.3, 0.0))
	_join("torso", "arm_l", Vector3(-0.3, 1.25, 0.0))
	_join("torso", "arm_r", Vector3(0.3, 1.25, 0.0))
	_join("torso", "leg_l", Vector3(-0.14, 0.7, 0.0))
	_join("torso", "leg_r", Vector3(0.14, 0.7, 0.0))

	# Parts never collide with the car or with each other
	var bodies := parts.values()
	for a in bodies:
		a.add_collision_exception_with(car)
		for b in bodies:
			if a != b:
				a.add_collision_exception_with(b)

	dazed_label = Label3D.new()
	dazed_label.text = "x_x"
	dazed_label.font_size = 64
	dazed_label.pixel_size = 0.01
	dazed_label.position = Vector3(0.0, 2.2, 0.0)
	dazed_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	dazed_label.visible = false
	add_child(dazed_label)

	# Start frozen inside the car
	_set_frozen(true)
	place_at(car.global_transform * Transform3D(Basis(), seat_offset))
	state = State.HELD


func _physics_process(delta: float) -> void:
	timer += delta
	match state:
		State.HELD:
			global_transform = car.global_transform * Transform3D(Basis(), seat_offset)
		State.FLYING:
			if timer > DAZE_AFTER and parts["torso"].linear_velocity.length() < 1.0:
				_set_state(State.DAZED)
		State.DAZED:
			if timer > GET_UP_AFTER:
				_get_up()
		State.STANDING:
			pass


## Puts the crew member at a transform with a standing pose, frozen.
func place_at(xf: Transform3D) -> void:
	_set_frozen(true)
	global_transform = xf
	for part_name in parts:
		parts[part_name].transform = Transform3D(Basis(), stand_pose[part_name])


## Flings the crew member out of the car.
func launch(impulse: Vector3) -> void:
	_set_frozen(false)
	_set_state(State.FLYING)
	for p in parts.values():
		p.apply_central_impulse(impulse + Vector3(randf_range(-1.0, 1.0), randf_range(0.0, 2.0), randf_range(-1.0, 1.0)))
		p.apply_torque_impulse(Vector3(randf_range(-3.0, 3.0), randf_range(-3.0, 3.0), randf_range(-3.0, 3.0)))


## Buckles or unbuckles. A buckled crew member stays in the car in a crash.
func set_belted(on: bool) -> void:
	belted = on
	strap.visible = on


func _add_seatbelt_strap() -> void:
	# A dark diagonal strap across the chest, shown only when buckled.
	strap = MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(0.56, 0.07, 0.34)
	strap.mesh = box
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("2A2A2A")
	mat.roughness = 0.9
	strap.material_override = mat
	strap.rotation = Vector3(0.0, 0.0, deg_to_rad(35.0))
	strap.position = Vector3(0.0, 0.05, 0.0)
	strap.visible = false  # starts unbuckled
	parts["torso"].add_child(strap)


func can_grab(from: Vector3) -> bool:
	return state == State.STANDING and global_position.distance_to(from) < GRAB_RANGE


func grab() -> void:
	_set_state(State.HELD)


func _get_up() -> void:
	# Stand where they landed, facing the way the torso faces.
	var torso: RigidBody3D = parts["torso"]
	var yaw := torso.global_rotation.y
	var ground := Vector3(torso.global_position.x, 0.0, torso.global_position.z)
	_set_frozen(true)
	global_transform = Transform3D(Basis(Vector3.UP, yaw), ground)
	_set_state(State.STANDING)

	var tw := create_tween().set_parallel(true)
	for part_name in parts:
		tw.tween_property(parts[part_name], "position", stand_pose[part_name], STAND_TIME)
		tw.tween_property(parts[part_name], "rotation", Vector3.ZERO, STAND_TIME)


func _set_state(new_state: State) -> void:
	state = new_state
	timer = 0.0
	dazed_label.visible = (new_state == State.DAZED)


func _set_frozen(frozen: bool) -> void:
	for p in parts.values():
		p.freeze_mode = RigidBody3D.FREEZE_MODE_KINEMATIC
		p.freeze = frozen


func _add_part(part_name: String, size: Vector3, pos: Vector3, mass: float, color: Color) -> void:
	var body := RigidBody3D.new()
	body.name = part_name
	body.mass = mass
	body.position = pos
	body.angular_damp = 1.5
	body.linear_damp = 0.2

	var mesh := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = size
	mesh.mesh = box
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.7
	mesh.material_override = mat

	var shape := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = size
	shape.shape = bs

	body.add_child(mesh)
	body.add_child(shape)
	add_child(body)
	parts[part_name] = body
	stand_pose[part_name] = pos


func _join(a: String, b: String, joint_pos: Vector3) -> void:
	var joint := PinJoint3D.new()
	joint.position = joint_pos
	add_child(joint)
	joint.node_a = joint.get_path_to(parts[a])
	joint.node_b = joint.get_path_to(parts[b])
