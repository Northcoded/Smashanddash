extends Node3D

## Builds the Autumn Pursuit test scene in code so you can tweak
## the look from one place. Lighting presets live in PRESETS below.

const ROAD_RADIUS := 60.0
const ROAD_SEGMENTS := 48
const ROAD_WIDTH := 10.0

# Style guide, section 2. Change PRESET_ACTIVE to try the others.
var PRESETS := {
	"dusk_clear": {
		"sky_top": Color("1B2A4A"),
		"sky_horizon": Color("E8934A"),
		"fill": Color("4A5E8A"),
		"fog": Color("C88A5A"),
		"key": Color("F2B36B"),
		"sun_elevation": 18.0,
		"fog_density": 0.008,
	},
	"last_light": {
		"sky_top": Color("14213D"),
		"sky_horizon": Color("E0956A"),
		"fill": Color("33456B"),
		"fog": Color("6B6F86"),
		"key": Color("E0956A"),
		"sun_elevation": 8.0,
		"fog_density": 0.014,
	},
	"blue_hour": {
		"sky_top": Color("0B1426"),
		"sky_horizon": Color("3A4E74"),
		"fill": Color("1B2A4A"),
		"fog": Color("2A3550"),
		"key": Color("B8C4E0"),
		"sun_elevation": 3.0,
		"fog_density": 0.02,
	},
}
var PRESET_ACTIVE := "dusk_clear"

var car: CarController
var camera: Camera3D

# Crash comedy
const CRASH_SPEED_DROP := 9.0      # m/s lost in one physics step counts as a crash
const CRASH_COOLDOWN := 3.0
const SKID_INTERVAL := 0.08
const SKID_MAX := 240
var crew: Array[Ragdoll] = []
var _prev_speed := 0.0
var _crash_cooldown := 0.0
var _skid_timer := 0.0
var _skid_mat: StandardMaterial3D
var _skids: Array[MeshInstance3D] = []
var _grab_was_down := false

# Seatbelts: keys 1 to 4 buckle or unbuckle each seat (driver, mechanic, lookout, gunner)
const BELT_KEYS := [KEY_1, KEY_2, KEY_3, KEY_4]
var _belt_was_down: Array[bool] = [false, false, false, false]
var _belt_labels: Array[Label3D] = []


func _ready() -> void:
	_build_environment(PRESETS[PRESET_ACTIVE])
	_build_ground()
	_build_road()
	_build_street_lamps()
	_build_reflection_probe()
	_build_car()
	_build_crew()
	_build_skid_material()
	_build_camera()


func _process(delta: float) -> void:
	# Chase camera: behind and above the car, following its heading.
	var forward := -car.global_transform.basis.z
	var target := car.global_position + Vector3.UP * 18.0 - forward * 14.0
	camera.global_position = camera.global_position.lerp(target, clampf(delta * 4.0, 0.0, 1.0))
	camera.look_at(car.global_position, Vector3.UP)

	# Grab a standing crew member with G (edge-triggered)
	var grab_down := Input.is_physical_key_pressed(KEY_G)
	if grab_down and not _grab_was_down:
		_try_grab()
	_grab_was_down = grab_down

	# Buckle and unbuckle the seats with keys 1 to 4
	for i in crew.size():
		var belt_down := Input.is_physical_key_pressed(BELT_KEYS[i])
		if belt_down and not _belt_was_down[i]:
			crew[i].set_belted(not crew[i].belted)
		_belt_was_down[i] = belt_down
		_update_belt_label(i)


func _physics_process(delta: float) -> void:
	var speed := car.linear_velocity.length()
	_crash_cooldown = maxf(0.0, _crash_cooldown - delta)
	if _prev_speed - speed > CRASH_SPEED_DROP and _crash_cooldown <= 0.0:
		_crash()
		_crash_cooldown = CRASH_COOLDOWN
	_prev_speed = speed
	_update_skids(delta)


func _build_environment(p: Dictionary) -> void:
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = p["sky_top"]
	sky_mat.sky_horizon_color = p["sky_horizon"]
	sky_mat.ground_horizon_color = p["sky_horizon"]
	sky_mat.ground_bottom_color = Color("3A2A22")

	var sky := Sky.new()
	sky.sky_material = sky_mat

	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky

	# Ambient fill and tonemapping
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = p["fill"]
	env.ambient_light_energy = 0.5
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.08
	env.adjustment_saturation = 1.1

	# Bounce light: SDFGI spreads light from lamps, headlights and the sun
	env.sdfgi_enabled = true
	env.sdfgi_use_occlusion = true
	env.sdfgi_bounce_feedback = 0.5

	# Contact shadows and indirect light from what's on screen
	env.ssao_enabled = true
	env.ssao_radius = 1.5
	env.ssao_intensity = 1.5
	env.ssil_enabled = true

	# Reflections: wet road, car paint, lamp glass
	env.ssr_enabled = true
	env.ssr_max_steps = 64
	env.ssr_fade_in = 0.15
	env.ssr_fade_out = 2.0

	# Bloom on lamps, headlights and strobes
	env.glow_enabled = true
	env.glow_intensity = 0.8
	env.glow_bloom = 0.15
	env.glow_hdr_threshold = 1.0
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SCREEN

	# Fog with light shafts through it
	env.fog_enabled = true
	env.fog_light_color = p["fog"]
	env.fog_density = p["fog_density"]
	env.volumetric_fog_enabled = true
	env.volumetric_fog_density = 0.02
	env.volumetric_fog_albedo = p["fog"]
	env.volumetric_fog_emission = p["fog"] * 0.15

	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)

	var sun := DirectionalLight3D.new()
	sun.light_color = p["key"]
	sun.light_energy = 1.2
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 120.0
	sun.light_volumetric_fog_energy = 1.0
	sun.rotation_degrees = Vector3(-p["sun_elevation"], 35.0, 0.0)
	add_child(sun)


func _build_ground() -> void:
	# Olive ground with a collision box so a car that leaves the road stops here.
	var body := StaticBody3D.new()
	var mesh := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(400.0, 0.5, 400.0)
	mesh.mesh = box
	mesh.material_override = _make_material(Color("7A7A3A"), 0.95)
	var shape := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = box.size
	shape.shape = bs
	body.add_child(mesh)
	body.add_child(shape)
	body.position = Vector3(0.0, -0.45, 0.0)
	add_child(body)


func _build_road() -> void:
	# Ring of road segments. Each segment is a box aligned to the circle's tangent.
	# Slightly glossy so lamps and headlights reflect in the road.
	var mat := _make_material(Color("8C3B2A"), 0.55)
	mat.metallic_specular = 0.6
	var seg_len := TAU * ROAD_RADIUS / ROAD_SEGMENTS * 1.15
	for i in ROAD_SEGMENTS:
		var a := TAU * float(i) / ROAD_SEGMENTS
		var pos := Vector3(cos(a) * ROAD_RADIUS, -0.2, sin(a) * ROAD_RADIUS)
		var tangent := Vector3(-sin(a), 0.0, cos(a))

		var body := StaticBody3D.new()
		var mesh := MeshInstance3D.new()
		var box := BoxMesh.new()
		box.size = Vector3(ROAD_WIDTH, 0.4, seg_len)
		mesh.mesh = box
		mesh.material_override = mat
		var shape := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = box.size
		shape.shape = bs
		body.add_child(mesh)
		body.add_child(shape)
		add_child(body)
		body.position = pos
		body.look_at(pos + tangent, Vector3.UP)


func _build_car() -> void:
	car = CarController.new()
	car.mass = 1200.0
	car.position = Vector3(ROAD_RADIUS, 1.0, 0.0)
	car.rotation.y = PI  # faces +Z, which is the road's direction at angle 0

	var mesh := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(2.0, 0.6, 4.0)
	mesh.mesh = box
	mesh.material_override = _make_material(Color("E9ECEF"), 0.4)
	var shape := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = box.size
	shape.shape = bs
	car.add_child(mesh)
	car.add_child(shape)
	car.add_child(_build_leaves())
	_build_car_lights(car)
	add_child(car)


func _build_crew() -> void:
	# Four crew, one per seat, in their accent colours.
	var seats := [
		{"shirt": Color("E0701F"), "seat": Vector3(-0.5, -0.25, -0.5)},  # driver
		{"shirt": Color("7A7A3A"), "seat": Vector3(0.5, -0.25, -0.5)},   # mechanic
		{"shirt": Color("D9A441"), "seat": Vector3(-0.5, -0.25, 0.7)},   # lookout
		{"shirt": Color("7B4F6E"), "seat": Vector3(0.5, -0.25, 0.7)},    # gunner
	]
	for s in seats:
		var r := Ragdoll.new()
		add_child(r)
		r.build(car, s["shirt"], s["seat"])
		crew.append(r)
		_build_belt_label(s["seat"])


func _build_belt_label(seat: Vector3) -> void:
	# Floating status above the car roof, so you can see who's buckled.
	var label := Label3D.new()
	label.font_size = 40
	label.pixel_size = 0.01
	label.position = Vector3(seat.x, 1.2, seat.z)
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	car.add_child(label)
	_belt_labels.append(label)


func _update_belt_label(i: int) -> void:
	var r := crew[i]
	var initial: String = ["D", "M", "L", "G"][i]
	var label := _belt_labels[i]
	if r.belted:
		label.text = "%s: belt on" % initial
		label.modulate = Color("F5EBDD")
	else:
		label.text = "%s: NO BELT" % initial
		label.modulate = Color("E53935")


func _crash() -> void:
	# Everyone in the car goes out the windows.
	var carry := car.linear_velocity * 0.4
	for r in crew:
		if r.belted:
			continue  # buckled in: they stay put
		var side := signf(r.seat_offset.x)
		var impulse := carry + Vector3(side * randf_range(4.0, 8.0), randf_range(6.0, 10.0), randf_range(-3.0, 3.0))
		r.place_at(car.global_transform * Transform3D(Basis(), r.seat_offset))
		r.launch(impulse)


func _try_grab() -> void:
	for r in crew:
		if r.can_grab(car.global_position):
			r.grab()
			return


func _build_skid_material() -> void:
	_skid_mat = StandardMaterial3D.new()
	_skid_mat.albedo_color = Color(0.1, 0.07, 0.05, 0.7)
	_skid_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_skid_mat.roughness = 1.0


func _update_skids(delta: float) -> void:
	# Tyre marks from the rear wheels while the car is drifting.
	if not car.is_drifting:
		return
	_skid_timer -= delta
	if _skid_timer > 0.0:
		return
	_skid_timer = SKID_INTERVAL
	var length := maxf(0.6, car.linear_velocity.length() * 0.1)
	for local in [Vector3(-0.9, 0.0, 1.4), Vector3(0.9, 0.0, 1.4)]:
		var p := car.to_global(local)
		var mark := MeshInstance3D.new()
		var plane := PlaneMesh.new()
		plane.size = Vector2(0.28, length)
		mark.mesh = plane
		mark.material_override = _skid_mat
		mark.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mark.position = Vector3(p.x, 0.03, p.z)
		mark.rotation = Vector3(0.0, car.global_rotation.y, 0.0)
		add_child(mark)
		_skids.append(mark)
		if _skids.size() > SKID_MAX:
			_skids.pop_front().queue_free()


func _build_car_lights(parent: Node3D) -> void:
	# Headlights: two warm spotlights with a light shaft through the fog.
	for x in [-0.6, 0.6]:
		var head := SpotLight3D.new()
		head.position = Vector3(x, 0.1, -2.05)
		head.light_color = Color("F2D6A0")
		head.light_energy = 6.0
		head.spot_range = 30.0
		head.spot_angle = 28.0
		head.spot_attenuation = 0.8
		head.shadow_enabled = true
		head.light_volumetric_fog_energy = 2.0
		parent.add_child(head)

		var bulb := MeshInstance3D.new()
		var sphere := SphereMesh.new()
		sphere.radius = 0.14
		sphere.height = 0.28
		bulb.mesh = sphere
		bulb.position = head.position
		var bulb_mat := StandardMaterial3D.new()
		bulb_mat.albedo_color = Color("F2D6A0")
		bulb_mat.emission_enabled = true
		bulb_mat.emission = Color("F2D6A0")
		bulb_mat.emission_energy_multiplier = 4.0
		bulb.material_override = bulb_mat
		parent.add_child(bulb)

	# Tail lights: small red glow at the back.
	for x in [-0.6, 0.6]:
		var tail := OmniLight3D.new()
		tail.position = Vector3(x, 0.1, 2.05)
		tail.light_color = Color("E53935")
		tail.light_energy = 0.8
		tail.omni_range = 3.0
		tail.shadow_enabled = false
		parent.add_child(tail)


func _build_street_lamps() -> void:
	# Lamp posts on the outer shoulder, every fourth segment.
	var lamp_radius := ROAD_RADIUS + ROAD_WIDTH * 0.5 + 1.5
	var pole_mat := _make_material(Color("2A2A2A"), 0.7)
	var glass_mat := StandardMaterial3D.new()
	glass_mat.albedo_color = Color("F5C27A")
	glass_mat.emission_enabled = true
	glass_mat.emission = Color("F5C27A")
	glass_mat.emission_energy_multiplier = 3.0

	for i in range(0, ROAD_SEGMENTS, 4):
		var a := TAU * float(i) / ROAD_SEGMENTS
		var base := Vector3(cos(a) * lamp_radius, -0.2, sin(a) * lamp_radius)

		var pole := MeshInstance3D.new()
		var cyl := CylinderMesh.new()
		cyl.top_radius = 0.08
		cyl.bottom_radius = 0.1
		cyl.height = 4.0
		pole.mesh = cyl
		pole.material_override = pole_mat
		pole.position = base + Vector3.UP * 2.0
		add_child(pole)

		var head := MeshInstance3D.new()
		var sphere := SphereMesh.new()
		sphere.radius = 0.25
		sphere.height = 0.5
		head.mesh = sphere
		head.material_override = glass_mat
		head.position = base + Vector3.UP * 4.1
		add_child(head)

		var light := OmniLight3D.new()
		light.position = head.position
		light.light_color = Color("F2B36B")
		light.light_energy = 3.0
		light.omni_range = 16.0
		light.shadow_enabled = false
		add_child(light)


func _build_reflection_probe() -> void:
	# Captures the sky and lamps once so the wet road and car paint reflect them.
	var probe := ReflectionProbe.new()
	probe.position = Vector3(0.0, 10.0, 0.0)
	probe.size = Vector3(260.0, 40.0, 260.0)
	probe.update_mode = ReflectionProbe.UPDATE_ONCE
	add_child(probe)


func _build_leaves() -> GPUParticles3D:
	# Falling leaves around the car. Style guide, section 5.
	var particles := GPUParticles3D.new()
	particles.amount = 120
	particles.lifetime = 6.0
	particles.visibility_aabb = AABB(Vector3(-20, -6, -20), Vector3(40, 16, 40))
	particles.position = Vector3(0.0, 2.5, 0.0)

	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(12.0, 2.0, 12.0)
	pm.direction = Vector3(0.0, -1.0, 0.0)
	pm.spread = 30.0
	pm.initial_velocity_min = 0.2
	pm.initial_velocity_max = 0.8
	pm.gravity = Vector3(0.0, -0.6, 0.0)
	pm.angular_velocity_min = -90.0
	pm.angular_velocity_max = 90.0
	pm.scale_min = 0.6
	pm.scale_max = 1.2
	pm.color = Color("E0701F")
	particles.process_material = pm

	var quad := QuadMesh.new()
	quad.size = Vector2(0.3, 0.3)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("E0701F")
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	quad.material = mat
	particles.draw_pass_1 = quad

	return particles


func _build_camera() -> void:
	camera = Camera3D.new()
	camera.fov = 35.0
	camera.position = car.global_position + Vector3.UP * 18.0
	add_child(camera)
	camera.current = true


func _make_material(color: Color, roughness: float) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = roughness
	return mat
