class_name CarController
extends RigidBody3D

## Arcade car: force-based drive, lateral grip, and handbrake drift.
## Controls (built-in ui actions): Up = throttle, Down = brake/reverse,
## Left/Right = steer, Enter or Space = handbrake.

@export var engine_accel := 22.0      # m/s^2 at full throttle
@export var brake_decel := 30.0       # m/s^2 when braking while moving forward
@export var max_speed := 32.0         # m/s forward cap
@export var steer_rate := 2.2         # rad/s at full steer and cruising speed
@export var grip := 14.0              # lateral grip when not drifting (1/s)
@export var drift_grip := 2.2         # lateral grip with handbrake held (1/s)
@export var surface_grip := 1.0       # 1.0 dry asphalt; lower on wet or leafy road
@export var ground_ray_length := 1.0

signal drift_state_changed(is_drifting: bool)
signal skidding(intensity: float)

var throttle := 0.0
var steer := 0.0
var handbrake := false
var is_drifting := false
var forward_speed := 0.0
var lateral_speed := 0.0


func _ready() -> void:
	axis_lock_angular_x = true
	axis_lock_angular_z = true
	linear_damp = 0.05
	angular_damp = 1.0


func _physics_process(_delta: float) -> void:
	_read_input()

	var basis_now := global_transform.basis
	var forward := -basis_now.z
	var right := basis_now.x
	var v := linear_velocity
	forward_speed = v.dot(forward)
	lateral_speed = v.dot(right)

	if not _is_grounded():
		return

	# Drive and brake
	if throttle > 0.0 and forward_speed < max_speed:
		apply_central_force(forward * engine_accel * throttle * mass)
	elif throttle < 0.0 and forward_speed > 0.5:
		apply_central_force(-forward * brake_decel * mass)

	# Lateral grip: pulls sideways velocity back toward zero.
	# Handbrake lowers grip so the rear slides out.
	var g := (drift_grip if handbrake else grip) * surface_grip
	apply_central_force(-right * lateral_speed * g * mass)

	# Steering: turn rate scales with speed and flips when reversing.
	var speed_factor := clampf(absf(forward_speed) / 8.0, 0.0, 1.0)
	var direction := signf(forward_speed) if absf(forward_speed) > 0.5 else 0.0
	var target_yaw := -steer * steer_rate * speed_factor * direction
	angular_velocity.y = lerpf(angular_velocity.y, target_yaw, 0.25)

	_update_drift_state()


func _read_input() -> void:
	throttle = Input.get_action_strength("ui_up") - Input.get_action_strength("ui_down")
	steer = Input.get_action_strength("ui_right") - Input.get_action_strength("ui_left")
	handbrake = Input.is_action_pressed("ui_accept")


func _is_grounded() -> bool:
	var from := global_position
	var to := from + Vector3.DOWN * ground_ray_length
	var query := PhysicsRayQueryParameters3D.create(from, to, collision_mask, [get_rid()])
	return not get_world_3d().direct_space_state.intersect_ray(query).is_empty()


func _update_drift_state() -> void:
	var drifting := absf(lateral_speed) > 4.0 and absf(forward_speed) > 6.0
	if drifting != is_drifting:
		is_drifting = drifting
		drift_state_changed.emit(is_drifting)
	if is_drifting:
		skidding.emit(clampf(absf(lateral_speed) / 15.0, 0.0, 1.0))
