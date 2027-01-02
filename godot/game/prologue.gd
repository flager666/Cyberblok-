class_name Prologue
extends Film
## „Nowa Warszawa 2031 · 06:30”: the block in the rain, the corridor on level −2, and Fagatka, whom a
## flash of the implant wakes in her bunk. Shot by shot by the clock (the old game's prologueScene.ts).

## The plan, shared with the old game: src/three/prologueShots.ts
static var PLAN: Dictionary = CyberData.load_json("res://data/prologue.json")
static var TIMES: Dictionary = PLAN.times
## How far inside the edge of the bunk she sits, and where along it
const SEAT_INSET := 0.3
const SEAT_Z := -0.45
const AIR := AABB(Vector3(-13, -1, -14), Vector3(26, 25, 30))
## Rain over the block and steam from grates, pipes and the vent: [x, z, how far round it]
const RAIN := 1500
const STREET_STEAM := [Vector3(-3.4, 4.15, 0.25), Vector3(3.1, 4.15, 0.25), Vector3(6.4, 1.2, 0.4)]
const CORRIDOR_STEAM := [Vector3(-0.15, -5, 0.28), Vector3(-1.1, -8.2, 0.35), Vector3(1.05, -10.1, 0.35)]

class Body:
	var node: Node3D
	var pose: BonePose
	var moves: ClipSequencer
	var eye: int
	var focus: int

	func at(bone: int) -> Vector3:
		return pose.skeleton.global_transform * pose.skeleton.get_bone_global_pose(bone).origin

var elapsed := 0.0
var shot := 0
var fade := 1.0
var shows_title := false
## Seconds into the view out of her eye, less than 0 in every other shot
var implant_age := -1.0

var lying := Body.new()
var standing := Body.new()
var flash := 0.0

var _cues := {}
var _flicker: OmniLight3D
var _alarm: OmniLight3D
var _diode: Node3D
var _tube: Node3D
var _lock: OmniLight3D
var _neon: OmniLight3D
var _neon_face: ShaderMaterial
var _clock: Array[Node3D] = []
## What goes from one place to another: [set, from, to, place, place]
var _moving := {}
var _crowd := StreetCrowd.new(0, false)
var _tenants := Tenants.new("exterior")
var _strolled := -1.0
var _fill := Film.lamp(0x9db8e8, 0.0, 2.8, 1.6)
var _spark := Node3D.new()
var _core: MeshInstance3D
var _streak: MeshInstance3D
var _halo: MeshInstance3D
var _glare := Film.lamp(0xff1a2b, 0.0, 4.5, 1.7)
var _view := PrologueScreen.new()


func _ready() -> void:
	camera.fov = 42
	camera.near = 0.08
	camera.far = 120
	var exterior := load_set("exterior")
	var rain: Array[Vector3] = []
	for i: int in RAIN:
		rain.append(Vector3(-13 + _part(i, 7919) * 26, _part(i, 3571) * 22, -5 + _part(i, 1993) * 19))
	exterior.add_child(Location.drops(rain, {"colour": Color(1, 1, 1, 0.45), "size": 0.5, "fall": 13.5, "height": 22.0, "drift": 0.5, "near_most": 0.14}, AIR))
	_add_steam(exterior, STREET_STEAM, 42, 2.6, {"size": 1.5, "colour": Color(Color("b9cbd6"), 0.03)})
	_neon = exterior.find_child("NeonLight", true, false).get_node("Lamp")
	_neon_face = _own_material(exterior.find_child("Neon", true, false))
	_crowd.walkers = Strollers.new(PLAN.strolls)
	exterior.add_child(_crowd)
	exterior.add_child(_tenants)
	_tenants.find_figures(exterior)
	# The flash so close to the face would drown it in its glow
	environment.environment.glow_hdr_luminance_cap = 1.5
	environment.environment.glow_intensity = 0.24
	var corridor := load_set("corridor")
	_add_steam(corridor, CORRIDOR_STEAM, 48, 2.1, {"size": 1.1, "colour": Color(Color("b9cbd6"), 0.028)})
	_flicker = corridor.find_child("Flicker", true, false).get_node("Lamp")
	_lock = corridor.find_child("Lock", true, false).get_node("Lamp")
	_tube = corridor.find_child("Tube", true, false)
	var capsule := load_set("capsule")
	_alarm = capsule.find_child("Alarm", true, false).get_node("Lamp")
	_diode = capsule.find_child("Diode", true, false)
	for name: String in ["ClockWas", "ClockIs"]:
		_clock.append(capsule.find_child(name, true, false))
	for m: Dictionary in PLAN.moves:
		_moving[_sets[m.set].find_child(m.part, true, false)] = [m.set, m.from, m.to, _v3(m.way[0]), _v3(m.way[1])]
	capsule.add_child(_fill)
	var bunk: Dictionary = capsule.get_meta("bunk")
	_cast(lying, "Head")
	lying.node.transform = Transform3D(Basis(Vector3.RIGHT, -PI / 2), Vector3(1.15, bunk.top + 0.08, -0.35 + 0.72))
	var sleep := lying.pose.skeleton.get_meta(&"moves") as AnimationLibrary
	# The sleep comes round to its first picture when the jolt, which starts there, cuts in
	lying.moves.add(&"prolog_sen", TIMES.flash - 4.0 * sleep.get_animation(&"prolog_sen").length, 0.0, 0.0, true) \
			.add(&"prolog_zryw", TIMES.flash, 0.05)
	_cast(standing, "NeckTwist01")
	standing.node.transform = Transform3D(Basis(Vector3.UP, -PI / 2),
			Vector3(bunk.front + SEAT_INSET - standing.node.get_meta(&"seat_back"), 0, SEAT_Z))
	standing.moves.add(&"prolog_wstawanie", TIMES.wake) \
			.add(&"wait", TIMES.wake + sleep.get_animation(&"prolog_wstawanie").length - 0.6, 0.6, 0.0, true) \
			.add(&"look_around", TIMES.lookAround, 0.45, 0.6)
	_add_flash(capsule)
	var look := CanvasLayer.new()
	look.layer = 1
	var grading := ColorRect.new()
	grading.material = ShaderMaterial.new()
	grading.material.shader = load("res://shaders/grading.gdshader")
	grading.set_anchors_preset(Control.PRESET_FULL_RECT)
	grading.mouse_filter = Control.MOUSE_FILTER_IGNORE
	look.add_child(grading)
	add_child(look)
	screen.add_child(_view)
	_view.skipped.connect(skip)
	show_at(0.0)


func _cast(who: Body, focus: String) -> void:
	who.node = load("res://characters/player_underwear.gltf").instantiate()
	_sets.capsule.add_child(who.node)
	who.pose = BonePose.new(who.node)
	var moves: AnimationLibrary = who.node.get_node("Moves").get_animation_library(&"")
	who.pose.skeleton.set_meta(&"moves", moves)
	who.moves = ClipSequencer.new(ClipMixer.new(who.pose, moves))
	who.eye = who.pose.find("R_Eye")
	who.focus = who.pose.find(focus)


static func _part(i: int, step: int) -> float:
	return ((i * step) % 1000) / 1000.0


static func _v3(a: Array) -> Vector3:
	return Location._v3(a)


func _add_steam(room: Node3D, from: Array, count: int, height: float, look: Dictionary) -> void:
	var points: Array[Vector3] = []
	for i: int in count:
		var at: Vector3 = from[i % from.size()]
		points.append(Vector3(at.x + (_part(i, 2333) - 0.5) * 2 * at.z, _part(i, 6113) * height, at.y + (_part(i, 4211) - 0.5) * 2 * at.z))
	look.merge({"rise": 0.35, "height": height})
	room.add_child(Location.drops(points, look, AIR))


## The first material of a part, for this part alone.
static func _own_material(part: Node3D) -> ShaderMaterial:
	var mesh := part as MeshInstance3D
	if not mesh:
		mesh = part.find_children("*", "MeshInstance3D", true, false)[0]
	var m: ShaderMaterial = mesh.get_active_material(0).duplicate()
	mesh.set_surface_override_material(0, m)
	return m


## The straight lines between `keys` ([second, value], …) at `t`.
static func keyed(keys: Array, t: float) -> float:
	for i: int in range(1, keys.size()):
		if t < keys[i][0]:
			return lerpf(keys[i - 1][1], keys[i][1], clampf(inverse_lerp(keys[i - 1][0], keys[i][0], t), 0, 1))
	return keys[-1][1]


## The red light of the implant: a core, a streak across the picture, a halo and what it lights up.
func _add_flash(room: Node3D) -> void:
	var ball := SphereMesh.new()
	ball.radius = 0.024
	ball.height = 0.048
	ball.radial_segments = 14
	ball.rings = 14
	_core = _glowing(ball, "flat", Color("ff2238"))
	var strip := QuadMesh.new()
	strip.size = Vector2(0.36, 0.022)
	_streak = _glowing(strip, "glow", Color(Color("ff2a40"), 0.92))
	var g := Gradient.new()
	g.offsets = PackedFloat32Array([0, 0.18, 0.45, 1])
	g.colors = PackedColorArray([Color.WHITE, Color8(255, 55, 70, 242), Color8(220, 20, 45, 107), Color8(180, 0, 20, 0)])
	var t := GradientTexture2D.new()
	t.gradient = g
	t.fill = GradientTexture2D.FILL_RADIAL
	t.fill_from = Vector2(0.5, 0.5)
	t.fill_to = Vector2(0.992, 0.5)
	t.width = 256
	t.height = 256
	_halo = _glowing(QuadMesh.new(), "glow", Color(Color("ff2233"), 0.95))
	_halo.mesh.material.set_shader_parameter("albedo_map", t)
	_spark.add_child(_glare)
	_spark.visible = false
	room.add_child(_spark)


func _glowing(mesh: PrimitiveMesh, kind: String, color: Color) -> MeshInstance3D:
	mesh.material = ShaderMaterial.new()
	mesh.material.shader = load("res://shaders/room_%s.gdshader" % kind)
	mesh.material.set_shader_parameter("albedo", color)
	var n := MeshInstance3D.new()
	n.mesh = mesh
	n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_spark.add_child(n)
	return n


func _process(delta: float) -> void:
	elapsed += minf(delta, 0.05)
	show_at(elapsed)
	if elapsed >= TIMES.length:
		finish()


func skip() -> void:
	sounded.emit(&"click")
	finish()


func _input(event: InputEvent) -> void:
	if event.is_echo() or not event.is_pressed() or not is_processing():
		return
	var skips: bool = event is InputEventKey and event.keycode in [KEY_ESCAPE, KEY_SPACE, KEY_ENTER, KEY_KP_ENTER] \
			or event is InputEventJoypadButton and event.button_index in [JOY_BUTTON_B, JOY_BUTTON_START]
	if skips:
		get_viewport().set_input_as_handled()
		skip()


func _cue(id: String, act: Callable) -> void:
	if not _cues.has(id):
		_cues[id] = true
		act.call()


func _set_behind(phase: String) -> void:
	_cue(phase, func() -> void: behind_wanted.emit(StringName("loop_prologue_" + phase)))


## The life in the sets: drones, people, lamps that flicker, the clock and the alarm.
func _move_sets(room: String, t: float) -> void:
	for part: Node3D in _moving:
		var m: Array = _moving[part]
		if m[0] == room:
			part.position = m[3].lerp(m[4], clampf((t - m[1]) / (m[2] - m[1]), 0, 1))
	match room:
		"exterior":
			# The letter that has given up takes some of the light with it now and then
			var on := 0.35 if sin(t * 31) * sin(t * 2.3 + 1) > 0.72 else 1.0
			_neon.light_energy = 3.4 * on / PI
			_neon_face.set_shader_parameter(&"emission_energy", 1.25 * (0.4 + 0.6 * on))
			_tenants.show_at(t, camera)
			_stroll(t)
		"corridor":
			var off := sin(t * 27) > 0.65
			_flicker.light_energy = (0.35 if off else 1.75) / PI
			_tube.visible = not off
			_lock.light_energy = (1.5 if sin(t * 6) > -0.3 else 0.5) / PI
		"capsule":
			var pulse := 0.5 + 0.5 * sin(t * 5.2)
			_alarm.light_energy = (0.45 + pulse * 0.95) / PI
			_diode.scale = Vector3.ONE * (0.85 + pulse * 0.35)
			_clock[0].visible = t < TIMES.clock
			_clock[1].visible = t >= TIMES.clock


## The people walk from the second they come into the picture.
func _stroll(t: float) -> void:
	if t < PLAN.strolls[0].at:
		_crowd.leave()
		_strolled = -1.0
		return
	var dt := 0.016 if _strolled < 0 else clampf(t - _strolled, 0, 0.05)
	_strolled = t
	var now := StreetWalkers.Now.new()
	now.x = 99
	now.z = 99
	now.free = func(_x: int, _z: int) -> bool: return true
	_crowd.update(dt, now, camera)


## The picture of any second.
func show_at(t: float) -> void:
	shot = PLAN.shots.size() - 1
	for i: int in PLAN.shots.size():
		if t < PLAN.shots[i].to:
			shot = i
			break
	var s: Dictionary = PLAN.shots[shot]
	shows_title = t >= TIMES.title[0] and t <= TIMES.title[1]
	fade = 0.0
	if s.has("fadeIn"):
		fade = 1.0 - (t - s.from) / s.fadeIn
	if s.has("fadeOut"):
		fade = maxf(fade, 1.0 - (s.to - t) / s.fadeOut)
	fade = clampf(fade, 0, 1)
	implant_age = t - s.from if s.id == "implant" else -1.0
	flash = 0.0
	var p := smoothstep(0.0, 1.0, (t - s.from) / (s.to - s.from))
	var from := _v3(s.cam[0]).lerp(_v3(s.cam[1]), p)
	var to := _v3(s.look[0]).lerp(_v3(s.look[1]), p)
	var eye := Vector3.ZERO
	show_set(s.set)
	_set_behind(s.set)
	if s.set == "capsule":
		var sleeps: bool = t < TIMES.wake
		var who := lying if sleeps else standing
		# Out of her own eye there is nothing to see of her
		lying.node.visible = sleeps and implant_age < 0
		standing.node.visible = not sleeps
		who.moves.update(t)
		who.pose.show()
		# Into the bunk while she lies there, in front of her once she is up
		_fill.position = Vector3(0.05, 1, -0.55) if sleeps else Vector3(-0.45, 1.45, -0.15)
		_fill.light_energy = (1.15 if sleeps else 0.95) / PI
		if s.has("follow"):
			to = to.lerp(who.at(who.focus) + Vector3(0, s.follow[1], 0), s.follow[0])
		eye = who.at(who.eye)
	camera.look_at_from_position(from, to)
	_move_sets(s.set, t)
	match s.id:
		"face":
			if t >= TIMES.flash:
				_cue("eye_flash", func() -> void: sounded.emit(&"eye_flash"))
				var age: float = t - TIMES.flash
				flash = minf(1, exp(-age * 2.8) * 1.4 + (0.55 + 0.45 * sin(age * 18)) * 0.55)
				_alarm.light_energy = (1.2 + flash * 1.6) / PI
		"wake":
			_cue("wake_up", func() -> void: sounded.emit(&"glitch"))
			# The implant still flickers for a moment after the cut
			var age: float = t - TIMES.wake
			if age < 1.4:
				flash = 0.55 * exp(-age * 2.2) * (1.0 if sin(age * 47) > -0.2 else 0.15)
		"finale":
			_cue("radio_chirp", func() -> void: sounded.emit(&"radio_chirp"))
	_place_flash(eye)
	_view.show_film(self)


func _place_flash(eye: Vector3) -> void:
	_spark.visible = flash > 0.002
	if not _spark.visible:
		_glare.light_energy = 0
		return
	var seen := (camera.global_position - eye).normalized()
	_spark.global_transform = Transform3D(Basis.IDENTITY, eye + seen * 0.025)
	_glare.position = seen * 0.14
	_glare.light_energy = (1.2 * minf(1, flash * 2) + flash * 3.4) / PI
	_core.scale = Vector3.ONE * (0.35 + flash * 0.5)
	var towards := camera.global_basis
	_streak.basis = towards * Basis.from_scale(Vector3(0.5 + flash * 1.2, 0.6 + flash, 1))
	_halo.basis = towards * Basis.from_scale(Vector3(0.28 + flash * 0.44, 0.28 + flash * 0.44, 1))
