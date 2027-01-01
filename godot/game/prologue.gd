class_name Prologue
extends Film
## „Nowa Warszawa 2031 · 06:30”: the block in the rain, the corridor on level −2, and Fagatka, whom a
## flash of the implant wakes in her bunk. Seven shots by the clock (the old game's prologueScene.ts).

const LENGTH := 34.0
## The flash in the eye; the cut to the edge of the bunk; looking around; the last shot
const FLASH := 19.45
const WAKE := 23.0
const LOOK_AROUND := 30.0
const FINALE := 29.6
## How far inside the edge of the bunk she sits, and where along it
const SEAT_INSET := 0.3
const SEAT_Z := -0.45
## [from, to, place, place, what is looked at, looked at]
const SHOTS := [
	[0.0, 5.0, Vector3(-4.5, 13.5, 15), Vector3(1.6, 5.2, 8.8), Vector3(0.4, 10.2, -2.5), Vector3(0.2, 5, -2.5)],
	[5.0, 9.5, Vector3(0.05, 1.45, 2.2), Vector3(-0.08, 1.28, -7.8), Vector3(0, 1.22, -11.5), Vector3(0.1, 1.25, -11.8)],
	[9.5, 14.0, Vector3(-2.05, 1.78, 1.95), Vector3(-0.9, 1.18, 0.78), Vector3(0.35, 0.9, -0.75), Vector3(0.95, 0.62, -0.55)],
	[14.0, 19.0, Vector3(-0.55, 1.05, 0.35), Vector3(0.02, 0.92, -0.3), Vector3(1.1, 0.56, -0.5), Vector3(1.12, 0.6, -0.85)],
	[19.0, WAKE, Vector3(0.12, 0.86, -0.36), Vector3(0.24, 0.98, -0.46), Vector3(1.08, 0.62, -0.98), Vector3(1.06, 0.72, -0.92)],
	[WAKE, FINALE, Vector3(-0.95, 0.95, 0.62), Vector3(-0.62, 1.18, 0.42), Vector3(0.62, 0.78, -0.45), Vector3(0.45, 1.1, -0.45)],
	[FINALE, LENGTH, Vector3(-0.62, 1.18, 0.42), Vector3(-1.55, 1.55, -0.3), Vector3(0.45, 1.1, -0.45), Vector3(0.4, 1, -0.45)],
]
## In these shots the camera follows a bone: how much, and how far below it
const FOLLOWS := {3: [0.35, -0.04], 4: [0.85, -0.03], 5: [0.6, -0.05], 6: [0.55, -0.05]}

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

var lying := Body.new()
var standing := Body.new()
var flash := 0.0

var _cues := {}
var _flicker: OmniLight3D
var _alarm: OmniLight3D
var _diode: Node3D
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
	_add_air(load_set("exterior"), 420, func(i: int) -> Vector3:
		return Vector3((_part(i, 7919) - 0.5) * 24, _part(i, 3571) * 22, _part(i, 1993) * 18 - 4),
		{"colour": Color(Color("7dd3fc"), 0.55), "size": 0.08, "fall": 13.5, "height": 22.0})
	# The flash so close to the face would drown it in its glow
	environment.environment.glow_hdr_luminance_cap = 1.5
	environment.environment.glow_intensity = 0.24
	var corridor := load_set("corridor")
	_add_air(corridor, 90, func(i: int) -> Vector3:
		return Vector3((_part(i, 2333) - 0.5) * 2.8, _part(i, 6113) * 2.2 + 0.15, -_part(i, 4211) * 11),
		{"colour": Color(Color("94a3b8"), 0.22), "size": 0.14, "rise": 0.22, "low": 0.15, "height": 2.35})
	_flicker = corridor.find_child("Flicker", true, false).get_node("Lamp")
	var capsule := load_set("capsule")
	_alarm = capsule.find_child("Alarm", true, false).get_node("Lamp")
	_diode = capsule.find_child("Diode", true, false)
	capsule.add_child(_fill)
	var bunk: Dictionary = capsule.get_meta("bunk")
	_cast(lying, "Head")
	lying.node.transform = Transform3D(Basis(Vector3.RIGHT, -PI / 2), Vector3(1.15, bunk.top + 0.08, -0.35 + 0.72))
	var sleep := lying.pose.skeleton.get_meta(&"moves") as AnimationLibrary
	# The sleep comes round to its first picture when the jolt, which starts there, cuts in
	lying.moves.add(&"prolog_sen", FLASH - 4.0 * sleep.get_animation(&"prolog_sen").length, 0.0, 0.0, true) \
			.add(&"prolog_zryw", FLASH, 0.05)
	_cast(standing, "NeckTwist01")
	standing.node.transform = Transform3D(Basis(Vector3.UP, -PI / 2),
			Vector3(bunk.front + SEAT_INSET - standing.node.get_meta(&"seat_back"), 0, SEAT_Z))
	standing.moves.add(&"prolog_wstawanie", WAKE) \
			.add(&"wait", WAKE + sleep.get_animation(&"prolog_wstawanie").length - 0.6, 0.6, 0.0, true) \
			.add(&"look_around", LOOK_AROUND, 0.45, 0.6)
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


func _add_air(room: Node3D, count: int, place: Callable, look: Dictionary) -> void:
	var points: Array[Vector3] = []
	for i: int in count:
		points.append(place.call(i))
	look.square = true
	room.add_child(Location.drops(points, look, AABB(Vector3(-13, -1, -14), Vector3(26, 25, 30))))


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
	if elapsed >= LENGTH:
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


## The picture of any second.
func show_at(t: float) -> void:
	shot = SHOTS.size() - 1
	for i: int in SHOTS.size():
		if t < SHOTS[i][1]:
			shot = i
			break
	shows_title = t >= 0.4 and t <= 4.7
	fade = 0.0
	flash = 0.0
	var eye := Vector3.ZERO
	var s: Array = SHOTS[shot]
	var p := smoothstep(0.0, 1.0, (t - s[0]) / (s[1] - s[0]))
	var from: Vector3 = s[2].lerp(s[3], p)
	var to: Vector3 = s[4].lerp(s[5], p)
	match shot:
		0:
			show_set("exterior")
			_set_behind("exterior")
			fade = 1.0 - t / 0.7 if t < 0.7 else maxf(0.0, (t - 4.55) / 0.45)
		1:
			show_set("corridor")
			_set_behind("corridor")
			fade = 1.0 - (t - 5.0) / 0.4 if t < 5.4 else maxf(0.0, (t - 9.1) / 0.4)
			_flicker.light_energy = (0.35 if sin(t * 27) > 0.65 else 1.75) / PI
		_:
			show_set("capsule")
			_set_behind("capsule")
			var pulse := 0.5 + 0.5 * sin(t * 5.2)
			_alarm.light_energy = (0.45 + pulse * 0.95) / PI
			_diode.scale = Vector3.ONE * (0.85 + pulse * 0.35)
			var sleeps := t < WAKE
			var who := lying if sleeps else standing
			lying.node.visible = sleeps
			standing.node.visible = not sleeps
			who.moves.update(t)
			who.pose.show()
			# Into the bunk while she lies there, in front of her once she is up
			_fill.position = Vector3(0.05, 1, -0.55) if sleeps else Vector3(-0.45, 1.45, -0.15)
			_fill.light_energy = (1.15 if sleeps else 0.95) / PI
			if FOLLOWS.has(shot):
				to = to.lerp(who.at(who.focus) + Vector3(0, FOLLOWS[shot][1], 0), FOLLOWS[shot][0])
			eye = who.at(who.eye)
			_play(t)
	camera.look_at_from_position(from, to)
	_place_flash(eye)
	_view.show_film(self)


func _play(t: float) -> void:
	match shot:
		2:
			fade = maxf(0.0, 1.0 - (t - 9.5) / 0.45)
		4:
			fade = maxf(0.0, (t - 22.65) / 0.35)
			if t >= FLASH:
				_cue("eye_flash", func() -> void: sounded.emit(&"eye_flash"))
				var age := t - FLASH
				flash = minf(1, exp(-age * 2.8) * 1.4 + (0.55 + 0.45 * sin(age * 18)) * 0.55)
				_alarm.light_energy = (1.2 + flash * 1.6) / PI
		5:
			_cue("wake_up", func() -> void: sounded.emit(&"glitch"))
			# The implant still flickers for a moment after the cut
			var age := t - WAKE
			if age < 1.4:
				flash = 0.55 * exp(-age * 2.2) * (1.0 if sin(age * 47) > -0.2 else 0.15)
			fade = maxf(0.0, 1.0 - age / 0.35)
		6:
			_cue("radio_chirp", func() -> void: sounded.emit(&"radio_chirp"))
			fade = clampf((t - (LENGTH - 1.6)) / 1.6, 0, 1)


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
