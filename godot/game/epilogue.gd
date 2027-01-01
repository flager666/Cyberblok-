class_name Epilogue
extends Film
## „Martwa Strefa 2036”: the farm by day, the cabin in the evening and the horizon at night, line by
## line (the old game's epilogueScene.ts and EpilogueCutscene.tsx).

signal voice_wanted
signal mute_wanted

const ACTS := {
	"day_farm": ["farm", "AKT I · MARTWA STREFA 2036 · FARMA SAŁATY PAULINY"],
	"evening_cabin": ["cabin", "AKT II · WIECZÓR · DREWNIANA CHATA PAULINY"],
	"night_horizon": ["horizon", "FINAŁ · NOC · HORYZONT NOWEJ WARSZAWY"],
}
const LOOPS := {"day": &"loop_epilogue_day", "evening": &"loop_epilogue_evening", "horizon": &"loop_epilogue_horizon"}
## After a line that was spoken, before the next one
const BREATH := 0.9
const BREATH_FINALE := 3.2
## Another act: black after so long, clear again after so long
const SWAP := 0.22
const CLEAR := 0.52
## A pause lets the picture go on at this speed
const SLOW := 0.18
const SEATED := ["flager_seated", "kondzio_arriving", "kondzio_parked", "fagatka_to_tunnel"]
const KONDZIO := ["kondzio_arriving", "kondzio_parked", "fagatka_to_tunnel"]
const NOTEBOOK := ["flager_notebook_slam", "fagatka_pcb_reveal", "cabin_council", "fagatka_iron_tap"]
const AT_WALL := ["cabin_establishing", "kondzio_map_trace", "flager_notebook_slam"]

## The movements, places and times are those of epilogueCast.ts
const MODELS := {"Fagatka": "player", "Flager": "flager", "Kondzio": "hologram"}
const SPEAKERS := {"Fagatka": "fagatka", "Flager": "flager", "Kondzio": "kondzio"}
const GESTURES := {"Fagatka": ["explain", "deny"], "Flager": ["explain", "question"], "Kondzio": ["explain", "question"]}
## They talk with their hands from here on, and again after so long
const FIRST_GESTURE := 0.9
const NEXT_GESTURE := 4.6
const GESTURE_TAKES := 2.2
const FADE := 0.45
## Speed of the walks at their own pace (metres a second)
const HER_WALK := 0.91
const HIS_WALK := 1.05
## Her way to the tunnel once she is up, round the crate
const WAY: Array[Vector3] = [Vector3(-0.76, 0, 0.67), Vector3(-1.3, 0, 1.25), Vector3(-2.35, 0, -1.2), Vector3(-3.4, 0, -2.5)]
const WAY_LENGTH := 4.35
const UP := 0.8
const THERE := 5.2
## The bicycle: from where, to where, how long, which way; the saddle behind its middle
const RIDE_FROM := Vector3(8.2, 0, 2.8)
const RIDE_TO := Vector3(2.55, 0, 0.45)
const RIDE_TAKES := 4.2
const RIDE_YAW := PI * 0.875
const SADDLE_BACK := 0.24 * 0.9

## Somebody of the epilogue
class Hero:
	var who: String
	var root: Node3D
	var actor: Actor

	func _init(room: Node3D, name: String) -> void:
		who = name
		root = room.find_child(who, true, false)
		var spot: Node3D = root.get_child(0)
		actor = Actor.new(MODELS[who])
		actor.put_on(spot.get_children())
		spot.add_child(actor)
		for mesh: MeshInstance3D in actor.body.find_children("*", "MeshInstance3D", true, false):
			for i: int in mesh.mesh.get_surface_count():
				mesh.set_surface_override_material(i, _soft(mesh.mesh.surface_get_material(i)))

	## The sets of the epilogue have no comic shading, so its people go without it as well.
	static func _soft(cel: ShaderMaterial) -> ShaderMaterial:
		var m: ShaderMaterial = cel.duplicate()
		m.shader = load(cel.shader.resource_path.replace("room_cel", "room_pbr"))
		m.set_shader_parameter("albedo", Color.WHITE)
		m.set_shader_parameter("env", 1.0)
		m.set_shader_parameter("roughness", 0.9)
		m.set_shader_parameter("metallic", 0.0)
		return m

	func stand(at: Vector3, yaw: float, clip: String, rate := 1.0, fade := FADE) -> void:
		root.position = at
		root.rotation = Vector3(0, yaw, 0)
		actor.act(clip, rate, fade)

	## The same, with a gesture now and then while they speak.
	func talk(at: Vector3, yaw: float, clip: String, prefix: String, speaks: bool, t: float, fade := FADE) -> void:
		var since := fposmod(t - FIRST_GESTURE, NEXT_GESTURE)
		if not speaks or t < FIRST_GESTURE or since > GESTURE_TAKES:
			stand(at, yaw, clip, 1.0, fade)
			return
		var which: String = GESTURES[who][int((t - FIRST_GESTURE) / NEXT_GESTURE) % 2]
		if prefix == "epi_sit_" and who == "Fagatka":
			which = "explain"
		stand(at, yaw, prefix + which, 1.0, 0.2)

class Puff:
	var node: MeshInstance3D
	var age := 0.0
	var life := 1.0
	var from := Vector3(-0.68, 1.05, 0.62)

	## How far it is through its life, 0..1
	func grow(dt: float) -> float:
		age += dt
		if age > life:
			age -= life
		return age / life

	func put(at: Vector3, wide: float, high: float, seen: float) -> void:
		node.position = at
		node.scale = Vector3(wide, high, 1)
		node.set_instance_shader_parameter(&"seen", seen)

var beats: Array = StoryData.EPILOGUE
var index := 0
var paused := false
var auto := true
## How much of the line is over, 0..1
var progress := 0.0
## Black over the picture, 0..1
var veil := 0.0
## The line is spoken by a recording
var voiced := false
## The old disk of „Echa z 2020” lies on the table
var has_drive := false

var elapsed := 0.0
var staged := 0.0
var cue := ""

var _spent := 0.0
var _waited := 0.0
var _swap := -1.0
var _covers := false
var _act := ""
var _look := Vector3.ZERO
var _day := {}
var _evening := {}
var _bike: Node3D
var _wheels: Array[Node3D] = []
var _things := {}
var _smoke: Array[Puff] = []
var _dust: Array[Puff] = []
var _steam: Array[Puff] = []
var _next_crackle := 0.68
var _lamp := Film.lamp(0xffa442, 0.0, 10, 1.45, Vector3(-0.34, 1.05, -0.22))
var _window_fill := Film.lamp(0x304970, 0.0, 8, 1.6, Vector3(0, 1.7, -2.1))
var _beacon := Film.lamp(0xd9541e, 0.0, 48, 1.4, Vector3(0, 12, -38))
var _voice := AudioStreamPlayer.new()
var _view: EpilogueScreen


func _init(drive := false) -> void:
	super()
	has_drive = drive


func _ready() -> void:
	camera.near = 0.1
	camera.far = 160
	environment.environment.glow_enabled = false
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_max_distance = 40
	for l: OmniLight3D in [_lamp, _window_fill, _beacon]:
		add_child(l)
	add_child(_voice)
	var farm := load_set("farm")
	var cabin := load_set("cabin")
	var horizon := load_set("horizon")
	Film.thin(farm, 1.9)
	Film.thin(cabin, 4.0)
	Film.thin(horizon, 2.2)
	for name: String in ["Generator", "Bag", "Bike", "FrontWheel", "RearWheel", "FagatkaEmber", "FlagerPack"]:
		_things[name] = farm.find_child(name, true, false)
	for name: String in ["Flame", "Iron", "Notebook", "Board", "Drive", "KondzioPencil"]:
		_things[name] = cabin.find_child(name, true, false)
	for name: String in ["Window", "Drone", "Beam", "Shadows"]:
		_things[name] = horizon.find_child(name, true, false)
	for who: String in MODELS:
		_day[who] = Hero.new(farm, who)
		_evening[who] = Hero.new(cabin, who)
	_things.Drive.visible = has_drive
	_bike = _things.Bike
	_wheels = [_things.FrontWheel, _things.RearWheel]
	_smoke = _puffs(farm, 6, Color("e6e0d4"), 2.4, 2.4 / 6)
	_dust = _puffs(farm, 8, Color("c8b28e"), 2.0, 0.25)
	_steam = _puffs(cabin, 3, Color("efe3d2"), 2.1, 0.7)
	_view = EpilogueScreen.new(self)
	screen.add_child(_view)
	_show_beat(true)
	_begin_line()


func _puffs(room: Node3D, count: int, color: Color, life: float, apart: float) -> Array[Puff]:
	var list: Array[Puff] = []
	var quad := QuadMesh.new()
	quad.material = ShaderMaterial.new()
	quad.material.shader = load("res://shaders/puff.gdshader")
	quad.material.set_shader_parameter("colour", color)
	for i: int in count:
		var p := Puff.new()
		p.node = MeshInstance3D.new()
		p.node.mesh = quad
		p.node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		p.life = life
		p.age = i * apart
		room.add_child(p.node)
		list.append(p)
	return list


# ── Line after line ──────────────────────────────────────────────────────────────────────────────

func beat() -> Dictionary:
	return beats[index]


func is_last() -> bool:
	return index >= beats.size() - 1


## Seconds a line stays when nobody speaks it.
static func reading_time(b: Dictionary) -> float:
	if b.get("isFinaleTitle"):
		return 7.0
	return maxf(b.get("minDurationMs", 3800), minf(13500, 2100 + b.text.length() * 46)) / 1000.0


func go_next() -> void:
	sounded.emit(&"click")
	_step_on()


func go_back() -> void:
	sounded.emit(&"click")
	if index > 0:
		_go(index - 1)


func start_again() -> void:
	sounded.emit(&"click")
	_set_paused(false)
	if index > 0:
		_go(0)


func toggle_pause() -> void:
	sounded.emit(&"click")
	_set_paused(not paused)


func _set_paused(on: bool) -> void:
	paused = on
	_voice.stream_paused = on
	_spent = 0.0


func toggle_auto() -> void:
	sounded.emit(&"click")
	auto = not auto
	_spent = 0.0


## Voice or sound was switched on or off.
func settings_changed() -> void:
	apply_brightness()
	_begin_line()


func finish() -> void:
	_voice.stop()
	super()


func _step_on() -> void:
	if is_last():
		finish()
	else:
		_go(index + 1)


func _go(to: int) -> void:
	index = to
	_begin_line()
	if beat().act == _act:
		_swap = -1.0
		_covers = false
		_show_beat(false)
	else:
		_swap = 0.0
		_covers = true
		behind_wanted.emit(LOOPS[beat().ambience])
		_sound()


func _sound() -> void:
	if beat().has("sfx"):
		sounded.emit(StringName("epilogue_" + beat().sfx))


func _begin_line() -> void:
	progress = 0.0
	_spent = 0.0
	_waited = 0.0
	_voice.stop()
	voiced = false
	if not GameSettings.voice or GameSettings.muted:
		return
	var found := VoiceLines.find(beat().id, Kit.t(beat().text))
	if found and ResourceLoader.exists(found.file):
		voiced = true
		_voice.stream = load(found.file)
		_voice.play()
		_voice.stream_paused = paused


func speaks() -> bool:
	return voiced and _voice.playing


func _follow_line(dt: float) -> void:
	if paused:
		return
	if voiced:
		if _voice.playing:
			progress = minf(0.96, _voice.get_playback_position() / _voice.stream.get_length())
			return
		progress = 1.0
		if auto:
			_waited += dt
			if _waited >= (BREATH_FINALE if beat().get("isFinaleTitle") else BREATH):
				_step_on()
	elif auto:
		_spent += dt
		progress = minf(1, _spent / reading_time(beat()))
		if progress >= 1.0:
			_step_on()


func _process(delta: float) -> void:
	var dt := minf(delta, 0.05)
	_follow_line(delta)
	if not is_processing():
		return
	if _swap >= 0:
		var was := _swap
		_swap += delta
		if was < SWAP and _swap >= SWAP:
			_show_beat(true)
		if _swap >= CLEAR:
			_covers = false
			_swap = -1.0
	veil = move_toward(veil, 1.0 if _covers else 0.0, delta / 0.5)
	animate(dt * (SLOW if paused else 1.0), dt)
	_view.show_film()


func _input(event: InputEvent) -> void:
	if event.is_echo() or not event.is_pressed() or not is_processing():
		return
	var act := Callable()
	if event is InputEventKey:
		match event.keycode:
			KEY_ESCAPE:
				act = finish
			KEY_SPACE:
				act = toggle_pause
			KEY_RIGHT, KEY_ENTER, KEY_KP_ENTER:
				act = go_next
			KEY_LEFT:
				act = go_back
			KEY_M:
				act = mute_wanted.emit
			KEY_N:
				act = voice_wanted.emit
	elif event is InputEventJoypadButton:
		match event.button_index:
			JOY_BUTTON_A, JOY_BUTTON_DPAD_RIGHT:
				act = go_next
			JOY_BUTTON_DPAD_LEFT:
				act = go_back
			JOY_BUTTON_START, JOY_BUTTON_X:
				act = toggle_pause
			JOY_BUTTON_B:
				act = finish
	if act:
		get_viewport().set_input_as_handled()
		act.call()


# ── The stage ────────────────────────────────────────────────────────────────────────────────────

func _show_beat(cut: bool) -> void:
	var b := beat()
	cue = b.stageCue
	staged = 0.0
	if b.act != _act:
		_act = b.act
		show_set(ACTS[_act][0])
		cut = true
		_lamp.visible = _act == "evening_cabin"
		_window_fill.visible = _lamp.visible
		_window_fill.light_energy = 0.65 / PI
		_beacon.visible = _act == "night_horizon"
	if cut:
		camera.position = Location._v3(b.camera.pos)
		_look = Location._v3(b.camera.lookAt)
		camera.fov = b.camera.get("fov", 42)
	if _swap < 0:
		behind_wanted.emit(LOOPS[b.ambience])
		_sound()
	_set_stage()


## Who and what is where when a line begins.
func _set_stage() -> void:
	var came := cue == "flager_arrived" or cue in SEATED
	_things.FlagerPack.visible = not came
	_things.Bag.visible = came
	_day.Flager.root.visible = cue not in ["farm_establishing", "fagatka_crate"]
	_day.Kondzio.root.visible = cue in KONDZIO
	_bike.visible = cue in KONDZIO
	var big := Basis.from_scale(Vector3.ONE * 0.9)
	if cue == "kondzio_arriving":
		_bike.transform = Transform3D(Basis(Vector3.UP, RIDE_YAW) * big, RIDE_FROM)
	elif cue in KONDZIO:
		_bike.transform = Transform3D(Basis(Vector3.RIGHT, 0.18) * Basis(Vector3.UP, 0.25) * big, Vector3(2.45, 0, -0.95))
	_things.Notebook.visible = cue in NOTEBOOK
	_things.Board.visible = cue in NOTEBOOK and cue != "flager_notebook_slam"
	_things.KondzioPencil.visible = cue == "kondzio_map_trace"


## `dt` for what moves, `real` for the camera, which a pause doesn't slow down.
func animate(dt: float, real: float) -> void:
	elapsed += dt
	staged += dt
	var c: Dictionary = beats[index].camera if _swap < 0 or _swap >= SWAP else {}
	if c:
		var k := 1.0 - exp(-float(c.get("damp", 2.2)) * real)
		camera.position = camera.position.lerp(Location._v3(c.pos), k)
		_look = _look.lerp(Location._v3(c.lookAt), k)
		camera.fov = lerpf(camera.fov, c.get("fov", 42), k)
	camera.look_at(_look + Vector3(sin(elapsed * 0.55) * 0.035, cos(elapsed * 0.42) * 0.025, 0))
	match _act:
		"day_farm":
			_animate_day(dt, elapsed)
		"evening_cabin":
			_animate_evening(dt, elapsed)
		"night_horizon":
			_animate_night(elapsed)


func _speaks(who: String) -> bool:
	return beat().speaker == SPEAKERS[who]


func _stage_day(dt: float) -> void:
	var fagatka: Hero = _day.Fagatka
	var flager: Hero = _day.Flager
	var kondzio: Hero = _day.Kondzio
	if cue != "fagatka_to_tunnel":
		fagatka.talk(Vector3(-0.92, 0, 0.36), 0.48, "epi_sit_smoke", "epi_sit_", _speaks("Fagatka"), staged)
	elif staged < UP:
		fagatka.stand(Vector3(-0.92, 0, 0.36).lerp(WAY[0], smoothstep(0, UP, staged)), 0.48, "idle_live", 1.0, UP)
	else:
		var u := minf(1, (staged - UP) / (THERE - UP))
		var ahead := WAY[0].bezier_derivative(WAY[1], WAY[2], WAY[3], u)
		var yaw := lerp_angle(0.48, atan2(ahead.x, ahead.z), smoothstep(0, 0.7, staged - UP))
		fagatka.stand(WAY[0].bezier_interpolate(WAY[1], WAY[2], WAY[3], u), yaw, "walk_live" if u < 1 else "idle_live",
				WAY_LENGTH / (THERE - UP) / HER_WALK if u < 1 else 1.0)
	var before_crate := Vector3(1.15, 0, 0.85)
	if cue == "flager_approaching":
		var u := minf(1, staged / 5.4)
		flager.stand(Vector3(6.8, 0, 2.5).lerp(before_crate, u), lerp_angle(-1.855, -0.82, smoothstep(4.7, 5.6, staged)),
				"walk" if u < 1 else "idle", 1.09 / HIS_WALK if u < 1 else 1.0)
	elif cue == "flager_arrived":
		flager.talk(before_crate, -0.82, "idle", "epi_stand_", _speaks("Flager"), staged)
	elif cue in SEATED:
		var u := smoothstep(0, 0.9, staged) if cue == "flager_seated" and beats[index - 1].stageCue == "flager_arrived" else 1.0
		flager.talk(before_crate.lerp(Vector3(0.92, 0, 0.48), u), lerpf(-0.82, -0.55, u), "epi_sit_rest", "epi_sit_", _speaks("Flager"), staged, 0.9 if u < 1 else FADE)
	if cue == "kondzio_arriving":
		var u := minf(1, staged / RIDE_TAKES)
		_bike.position = RIDE_FROM.lerp(RIDE_TO, u)
		if u < 1:
			for w in _wheels:
				w.rotation.z -= dt * 5.1
		kondzio.stand(_bike.position - Vector3(cos(RIDE_YAW), 0, -sin(RIDE_YAW)) * SADDLE_BACK, RIDE_YAW + PI / 2, "epi_ride" if u < 1 else "epi_straddle")
	else:
		kondzio.talk(Vector3(2.15, 0, 0.12), -0.95, "idle", "epi_stand_", _speaks("Kondzio"), staged)
	for hero: Hero in _day.values():
		hero.actor.go_on(dt)


func _stage_evening(dt: float) -> void:
	var fagatka: Hero = _evening.Fagatka
	var flager: Hero = _evening.Flager
	var kondzio: Hero = _evening.Kondzio
	var wall := cue in AT_WALL
	var at := Vector3(0, 0, lerpf(fagatka.root.position.z, -1.48 if wall else -0.88, 1.0 - exp(-2.5 * dt)))
	if cue == "fagatka_pcb_reveal" and staged < 3.4:
		fagatka.stand(at, 0, "epi_slide", 1.0, 0.7)
	elif cue == "fagatka_iron_tap":
		fagatka.stand(at, 0, "epi_tap", 1.0, 0.12)
	else:
		fagatka.talk(at, 0, "idle_live" if wall else "epi_table", "epi_table_", _speaks("Fagatka"), staged, 0.7)
	var his := Vector3(1.12, 0, 0.05)
	if cue == "flager_notebook_slam" and staged < 2.2:
		flager.stand(his, -PI / 2, "epi_slam", 1.0, 0.1)
	else:
		flager.talk(his, -PI / 2, "epi_table", "epi_table_", _speaks("Flager"), staged)
	if cue == "kondzio_map_trace":
		kondzio.stand(Vector3(-1.1, 0, 0.12), PI / 2, "epi_trace")
	else:
		kondzio.talk(Vector3(-1.1, 0, 0.12), PI / 2, "epi_table", "epi_table_", _speaks("Kondzio"), staged)
	for hero: Hero in _evening.values():
		hero.actor.go_on(dt)


func _animate_day(dt: float, t: float) -> void:
	_things.Generator.position.y = sin(t * 42) * 0.008
	_stage_day(dt)
	_things.FagatkaEmber.scale = Vector3.ONE * (0.88 + sin(t * 4.2) * 0.22)
	for puff in _smoke:
		var was := puff.age
		var u := puff.grow(dt)
		# Each puff leaves the cigarette where it is just then
		if puff.age < was:
			puff.from = _things.FagatkaEmber.global_position
		var s := 0.08 + u * 0.22
		puff.put(puff.from + Vector3(u * 0.35 + sin(t * 1.8 + u * 4) * 0.05, u * 0.95, u * 0.12), s, s, sin(u * PI) * 0.34)
	var dusty := cue in ["flager_approaching", "kondzio_arriving"]
	var from: Vector3 = _bike.position if cue == "kondzio_arriving" else _day.Flager.root.position
	for puff in _dust:
		var u := puff.grow(dt)
		var s := 0.45 + u * 0.95
		puff.put(Vector3(from.x + 0.6 + u * 1.4, 0.22 + u * 0.72, from.z + 0.35 + u * 0.45), s, s * 0.75, sin(u * PI) * 0.32 if dusty else 0.0)


func _animate_evening(dt: float, t: float) -> void:
	_stage_evening(dt)
	_lamp.light_energy = 4.35 * (1 + sin(t * 11.3) * 0.07 + sin(t * 23.7) * 0.045 + cos(t * 5.9) * 0.05) / PI
	_things.Flame.scale = Vector3(0.92 + sin(t * 15) * 0.09, 0.95 + cos(t * 19) * 0.14, 0.92 + sin(t * 13) * 0.09)
	for puff in _steam:
		var u := puff.grow(dt)
		var s := 0.07 + u * 0.11
		puff.put(Vector3(-0.58 + sin(t * 2 + u * 3) * 0.025, 0.93 + u * 0.32, 0.24), s, s, sin(u * PI) * 0.22)
	var drop := maxf(0, 1 - staged * 3.4) if cue == "flager_notebook_slam" else 0.0
	_things.Notebook.position.y = 0.84 + drop * drop * 0.28
	var left := pow(1 - clampf((staged - 0.7) / 1.3, 0, 1), 3) if cue == "fagatka_pcb_reveal" else 0.0
	_things.Board.position = Vector3(0.02, 0.838 + left * 0.12, lerpf(0.04, -0.34, left))
	var tap := maxf(0, sin(minf(1, staged / 0.55) * PI)) if cue == "fagatka_iron_tap" else 0.0
	_things.Iron.position.y = 0.836 + tap * 0.075
	_things.Iron.rotation.z = tap * 0.24
	# The wick crackles now and then
	_next_crackle -= dt
	if _next_crackle <= 0:
		_next_crackle = 0.68
		if randf() < 0.42:
			sounded.emit(&"crackle")


func _animate_night(t: float) -> void:
	var lit := maxf(0, 1 - staged / 1.8) if cue == "night_lamp_extinguish" else 0.0
	var glass: MeshInstance3D = _things.Window
	glass.mesh.surface_get_material(0).set_shader_parameter("albedo", Color(lit + 0.06, 0.65 * lit + 0.08, 0.26 * lit + 0.12).linear_to_srgb())
	var gone := minf(1, 0.45 + staged * 0.045) if cue == "horizon_finale" else minf(0.45, staged * 0.065)
	_things.Shadows.position.z = lerpf(3.2, -5.8, gone)
	var x := sin(t * 0.34) * 16.5
	_things.Drone.position.x = x
	_things.Drone.position.y = 15.2 + sin(t * 0.9) * 0.7
	_things.Beam.rotation.z = sin(t * 0.52) * 0.24
	_beacon.position = Vector3(x, 13.5, -40)
	_beacon.light_energy = (5.5 + sin(t * 3.1) * 2.2) / PI
