class_name Film
extends Node3D
## A film with sets of its own (scripts/godot/export-rooms.mjs, `films`): one of them is on show at a
## time and brings its fog and light. While it is in the tree, the world on foot is not.

signal finished
signal sounded(sound: StringName)
## What is heard behind it from now on, "" for nothing
signal behind_wanted(loop: StringName)

var environment := WorldEnvironment.new()
var sun := DirectionalLight3D.new()
var camera := Camera3D.new()
var screen := CanvasLayer.new()
var on_show := ""

## The old game's number for the brightness of a picture, in the engine's measure
const EXPOSURE := 1.2 / 1.3

var _sets := {}
var _exposure := 1.2
## Without the glow pass the old game leaves the sky as it is and doesn't darken or lighten it
var _plain_sky := false
var _sky := Color.BLACK


func _init() -> void:
	environment.environment = load("res://scenes/room_environment.tres").duplicate()
	var sky := Sky.new()
	sky.radiance_size = Sky.RADIANCE_SIZE_128
	sky.sky_material = PanoramaSkyMaterial.new()
	sky.sky_material.panorama = load("res://rooms/films/studio.hdr")
	environment.environment.sky = sky
	screen.layer = 3
	for n: Node in [environment, sun, camera, screen]:
		add_child(n)


func _enter_tree() -> void:
	camera.make_current()


## Another set, or the same again.
func show_set(id: String) -> void:
	if id == on_show:
		return
	on_show = id
	for other: String in _sets:
		_sets[other].visible = other == id
	var room: Node3D = _sets[id]
	var look: Dictionary = room.get_meta("look")
	var e := environment.environment
	_sky = Location._rgb(look.back)
	e.ambient_light_energy = look.envIntensity
	_exposure = room.get_meta("exposure", 1.3) * EXPOSURE
	_plain_sky = room.has_meta("exposure")
	apply_brightness()
	var fog := Location._vec(Location._rgb(look.fogHex))
	var given := {
		"room_fog": fog, "room_fog_density": look.fogDensity, "room_ambient": Vector3.ZERO,
		"room_sky": Location._vec(Location._rgb(look.hemi.sky)) * look.hemi.intensity,
		"room_ground": Location._vec(Location._rgb(look.hemi.ground)) * look.hemi.intensity,
	}
	for name: String in given:
		RenderingServer.global_shader_parameter_set(name, given[name])
	var key: Array = room.get_meta("key_light")
	sun.visible = look.key.intensity > 0
	sun.light_color = Location._rgb(look.key.color)
	sun.light_energy = look.key.intensity / PI
	sun.look_at_from_position(Location._v3(key[0]), Location._v3(key[1]))


func apply_brightness() -> void:
	var e := environment.environment
	e.tonemap_exposure = _exposure * GameSettings.brightness
	Location.fit_sky(e, _before_tonemap(_sky, e.tonemap_exposure, e.tonemap_white) if _plain_sky else _sky)


## The colour that the picture's ACES curve turns into `wanted`.
static func _before_tonemap(wanted: Color, exposure: float, white: float) -> Color:
	var w := wanted.srgb_to_linear()
	var goal := Vector3(w.r, w.g, w.b)
	var c := goal
	for i: int in 40:
		c *= goal / _aces(c * exposure, white).max(Vector3.ONE * 1e-6)
	return Color(c.x, c.y, c.z).linear_to_srgb()


## The engine's own curve (tonemap_aces in its shaders).
static func _aces(c: Vector3, white: float) -> Vector3:
	var x := Vector3(c.dot(Vector3(0.59719, 0.35458, 0.04823)), c.dot(Vector3(0.076, 0.90834, 0.01566)), c.dot(Vector3(0.0284, 0.13383, 0.83777))) * 1.8
	var fit := func(v: float) -> float: return (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081)
	var full: float = fit.call(white * 1.8)
	var y: Vector3 = Vector3(fit.call(x.x), fit.call(x.y), fit.call(x.z)) / full
	return Vector3(y.dot(Vector3(1.60475, -0.53108, -0.07367)), y.dot(Vector3(-0.10208, 1.10813, -0.00605)), y.dot(Vector3(-0.00327, -0.07276, 1.07602)))


## The old game mixes see-through things in screen colours and the engine in light, where the same
## share covers far more: `k` brings it down.
static func thin(room: Node3D, k: float) -> void:
	for node: MeshInstance3D in room.find_children("*", "MeshInstance3D", true, false):
		for i: int in node.mesh.get_surface_count():
			var m := node.mesh.surface_get_material(i) as ShaderMaterial
			if m and m.shader.resource_path.contains("_clear"):
				var c: Color = m.get_shader_parameter("albedo")
				m = m.duplicate()
				m.set_shader_parameter("albedo", Color(c, pow(c.a, k)))
				node.set_surface_override_material(i, m)


func load_set(id: String) -> Node3D:
	var room := Location.load_part("films/" + id)
	room.visible = false
	_sets[id] = room
	add_child(room)
	return room


## A lamp the way the old game measures it.
static func lamp(hex: int, strength: float, reach: float, decay: float, at := Vector3.ZERO) -> OmniLight3D:
	var l := OmniLight3D.new()
	l.light_color = Location._rgb(hex)
	l.light_energy = strength / PI
	l.omni_range = reach
	l.omni_attenuation = decay
	l.light_specular = 1.0
	l.position = at
	return l


func finish() -> void:
	if is_queued_for_deletion() or not is_processing():
		return
	set_process(false)
	behind_wanted.emit(&"")
	finished.emit()
