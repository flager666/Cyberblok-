class_name Location
extends Node3D
## One place of the story: its room, the things in it as the story left them, lamps, fog and rain.
## `show_place()` may be called after every change of the story: only what differs is rebuilt.

## The brightest a phone's sky can be
const SKY_MOST := 1.9
const INDEX_FILE := "res://rooms/rooms.json"
## Things that throw their own coloured light; the first two in a room do
const MAX_ACCENTS := 2
## Models of people and the goat, which the actors bring themselves
const ACTORS := ["player", "hologram", "npc", "npc_melci", "jasnowidz", "flager", "cyber_goat"]

static var _index: Dictionary = {}

@export var environment: WorldEnvironment
@export var key_light: DirectionalLight3D

var map_id := ""
## Things on show: id → its node
var things := {}
## Visible things as the story data describes them
var objects: Array[Dictionary] = []
## Who is here: id of the thing → Actor
var actors := {}
## Who lives behind the windows, where there are any
var tenants: Tenants
## Whether the camera stands in the room (then there is a ceiling and a street around)
var closed := true:
	set(value):
		closed = value
		_apply_closed()

## How much of the light of the room is on: a scene turns it down
var dim := 1.0:
	set(value):
		if value != dim:
			dim = value
			_apply_dim()

var _room_file := ""
var _room: Node3D
var _files := {}
var _time := 0.0
var _lamps: Array[OmniLight3D] = []
## Lamps that do not flicker, with how bright they are
var _still_lamps: Array = []
## Light of the room itself: name of the shader parameter → value, "env" and "key" as well
var _soft := {}
var _moving: Array[Node3D] = []
var _tpp: Array[Node3D] = []
var _beams: Array[GeometryInstance3D] = []


static func index() -> Dictionary:
	if not _index:
		_index = StoryData.load_json(INDEX_FILE)
	return _index


## File of the variant that fits the story, or "" when there is nothing to show.
static func pick(entry: Dictionary, act: int, flags: Dictionary) -> String:
	for v: Array in entry.variants:
		if v[0] != act:
			continue
		var fits := true
		for i: int in entry.flags.size():
			if not StoryRules.matches(flags[entry.flags[i]], v[i + 1]):
				fits = false
				break
		if fits:
			return v[-1]
	return ""


func show_place(id: String, act: int, flags: Dictionary) -> void:
	var entry: Dictionary = index()[id]
	var changed := false
	if id != map_id:
		map_id = id
		for t: Node3D in things.values():
			t.free()
		things.clear()
		actors.clear()
		_files.clear()
	var file := pick(entry.room, act, flags)
	if file != _room_file:
		_room_file = file
		if _room:
			_room.free()
		_room = load_part(file)
		add_child(_room)
		if tenants:
			tenants.queue_free()
			tenants = null
		if id == "street":
			tenants = Tenants.new(id)
			add_child(tenants)
			tenants.find_figures(_room)
		_light_up(_room)
		_fill_air(_room)
		changed = true
	objects.clear()
	for o: Dictionary in StoryData.MAPS[id].interactables:
		if StoryData.is_visible(o, act, flags):
			objects.append(o)
	var shown := {}
	for o: Dictionary in objects:
		shown[o.id] = true
		var want := pick(entry.things[o.id], act, flags)
		if _files.get(o.id) == want:
			continue
		# Whoever is there goes on with what they do in the new version of their corner
		var who: Actor = actors.get(o.id)
		if who:
			who.get_parent().remove_child(who)
		if things.has(o.id):
			things[o.id].free()
		_files[o.id] = want
		things[o.id] = load_part(want)
		_place_actor(o.id, who)
		things[o.id].position = Vector3(o.tileX + o.get("width", 1) / 2.0, 0, o.tileY + o.get("height", 1) / 2.0)
		add_child(things[o.id])
		changed = true
	for key: String in things.keys():
		if not shown.has(key):
			things[key].free()
			things.erase(key)
			actors.erase(key)
			_files.erase(key)
			changed = true
	if changed:
		_collect()


## Puts the person or the animal of a thing on their spot, if it has one.
func _place_actor(id: String, who: Actor) -> void:
	for spot: Node in things[id].find_children("*", "Node3D", true, false):
		var model: String = spot.get_meta("model", "")
		if model in ACTORS:
			if who and who.model != model:
				who.free()
				who = null
			actors[id] = who if who else Actor.new(model)
			actors[id].put_on(spot.get_children())
			spot.add_child(actors[id])
			return
	actors.erase(id)
	if who:
		who.free()


func rains() -> bool:
	return _room != null and _room.has_meta("rain")


## A room or a thing, with the shared models put where it wants them.
static func load_part(file: String) -> Node3D:
	var part: Node3D = load("res://rooms/%s.gltf" % file).instantiate()
	for spot: Node in part.find_children("*", "Node3D", true, false):
		var model: String = spot.get_meta("model", "")
		if model and model not in ACTORS:
			spot.add_child(load("res://rooms/models/%s.gltf" % model).instantiate())
	return part


func _light_up(room: Node3D) -> void:
	var look: Dictionary = room.get_meta("look")
	_haze(look)
	var key: Array = room.get_meta("key_light")
	var share: float = key[2]
	_soft = {
		"room_ambient": _vec(_rgb(look.ambient.color)) * look.ambient.intensity * share,
		"room_sky": _vec(_rgb(look.hemi.sky)) * look.hemi.intensity * share,
		"room_ground": _vec(_rgb(look.hemi.ground)) * look.hemi.intensity * share,
		"env": look.envIntensity, "key": look.key.intensity * share / PI,
	}
	key_light.light_color = _rgb(look.key.color)
	key_light.look_at_from_position(_v3(key[0]), _v3(key[1]))
	_still_lamps.clear()
	_apply_dim()


func _haze(look: Dictionary) -> void:
	var fog := _rgb(look.fogHex)
	fit_sky(environment.environment, fog)
	RenderingServer.global_shader_parameter_set("room_fog", _vec(fog))
	RenderingServer.global_shader_parameter_set("room_fog_density", look.fogDensity)


## A film has had the fog and the soft light, which all shaders share.
## Sets the colour behind everything. A phone's renderer cuts off what is bright in a sky, and with it
## most of the light of the small lamps in ours: there the sky comes wider spread and dimmed, and the
## energy of the background, which counts once in the sky and once more in the scene, makes up for it.
static func fit_sky(environment: Environment, back: Color) -> void:
	environment.background_color = back
	if RenderingServer.get_current_rendering_method() != "mobile":
		return
	var sky: PanoramaSkyMaterial = environment.sky.sky_material
	if not sky.has_meta("bright"):
		var image := sky.panorama.get_image()
		image.clear_mipmaps()
		image.convert(Image.FORMAT_RGBF)
		for i: int in 2:
			image.shrink_x2()
		var most := SKY_MOST
		for y: int in image.get_height():
			for x: int in image.get_width():
				var c := image.get_pixel(x, y)
				most = maxf(most, maxf(c.r, maxf(c.g, c.b)))
		sky.panorama = ImageTexture.create_from_image(image)
		sky.set_meta("bright", most / SKY_MOST)
		sky.energy_multiplier = pow(SKY_MOST / most, 2)
	var energy: float = sky.get_meta("bright")
	environment.background_energy_multiplier = energy
	environment.background_color = (back.srgb_to_linear() / energy).linear_to_srgb()


func relight() -> void:
	if _room:
		_haze(_room.get_meta("look"))
		_apply_dim()


func _apply_dim() -> void:
	for name: String in ["room_ambient", "room_sky", "room_ground"]:
		RenderingServer.global_shader_parameter_set(name, _soft[name] * dim)
	environment.environment.ambient_light_energy = _soft.env * dim
	key_light.light_energy = _soft.key * dim
	for l: Array in _still_lamps:
		l[0].light_energy = l[1] * dim


## Rain outside, dust everywhere: scattered the way the old game does.
func _fill_air(room: Node3D) -> void:
	var map: Dictionary = StoryData.MAPS[map_id]
	var points: Array[Vector3] = []
	for i: int in 48:
		points.append(Vector3(0.8 + _spread(i, 9301, 49297) * maxf(1, map.cols - 1.6), 0.3 + _spread(i, 4219, 113) * 2.1, 0.8 + _spread(i, 1723, 811) * maxf(1, map.rows - 1.6)))
	room.add_child(drops(points, {"colour": Color(_rgb(room.get_meta("dust")), 0.4), "size": 0.045}))
	if not room.has_meta("rain"):
		return
	var rain: Dictionary = room.get_meta("rain")
	var low := _v3(rain.min)
	var high := _v3(rain.max)
	points = []
	for i: int in int(rain.count):
		points.append(Vector3(lerpf(low.x, high.x, _spread(i, 7919, 104729)), lerpf(low.y, high.y, _spread(i, 3571, 41)), lerpf(low.z, high.z, _spread(i, 6133, 911))))
	room.add_child(drops(points, {"colour": Color(_rgb(rain.color), rain.opacity), "size": rain.size, "fall": 11.2, "drift": 0.85}))


static func _spread(i: int, step: int, start: int) -> float:
	return ((i * step + start) % 1000) / 1000.0


static func drops(points: Array[Vector3], look: Dictionary, box := AABB(Vector3(-3, -1, -3), Vector3(40, 12, 40))) -> MultiMeshInstance3D:
	var quad := QuadMesh.new()
	quad.material = ShaderMaterial.new()
	quad.material.shader = preload("res://shaders/drops.gdshader")
	for key: String in look:
		quad.material.set_shader_parameter(key, look[key])
	var many := MultiMesh.new()
	many.transform_format = MultiMesh.TRANSFORM_3D
	many.mesh = quad
	many.instance_count = points.size()
	for i: int in points.size():
		many.set_instance_transform(i, Transform3D(Basis.IDENTITY, points[i]))
	var node := MultiMeshInstance3D.new()
	node.multimesh = many
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.custom_aabb = box
	return node


static func _rgb(hex: float) -> Color:
	return Color.hex((int(hex) << 8) | 0xff)


static func _vec(c: Color) -> Vector3:
	var l := c.srgb_to_linear()
	return Vector3(l.r, l.g, l.b)


static func _v3(a: Array) -> Vector3:
	return Vector3(a[0], a[1], a[2])


## Finds the parts that move, blink or belong to one view only.
func _collect() -> void:
	_lamps.clear()
	_still_lamps.clear()
	_moving.clear()
	_tpp.clear()
	_beams.clear()
	var accents := 0
	for o: Dictionary in objects:
		var accent: Node3D = things[o.id].find_child("Accent", true, false)
		if accent:
			accents += 1
			accent.visible = accents <= MAX_ACCENTS
	for node: Node in find_children("*", "Node3D", true, false):
		if node is OmniLight3D:
			if node.has_meta("mode"):
				_lamps.append(node)
			else:
				if not node.has_meta("energy"):
					node.set_meta("energy", node.light_energy)
				_still_lamps.append([node, node.get_meta("energy")])
				node.light_energy = node.get_meta("energy") * dim
		if node.has_meta("anim"):
			_moving.append(node)
		if node.has_meta("tpp"):
			_tpp.append(node)
		if node.has_meta("beam"):
			_beams.append(node)
	_apply_closed()


func _apply_closed() -> void:
	for n: Node3D in _tpp:
		n.visible = closed
	for b: GeometryInstance3D in _beams:
		b.set_instance_shader_parameter("strength", 0.22 if closed else 1.0)


func _process(delta: float) -> void:
	_time += delta
	animate(_time, delta)


func animate(t: float, delta: float) -> void:
	for lamp: OmniLight3D in _lamps:
		lamp.light_energy = lamp.get_meta("energy") * flicker(lamp.get_meta("mode"), t, lamp.get_meta("phase")) * dim
	for n: Node3D in _moving:
		match n.get_meta("anim"):
			"wall_rotor":
				n.rotation.z = t * 4.4
			"rotor":
				n.rotation.z = t * 9.5
			"holo":
				n.rotation.y = t * 1.15
				n.position.y = sin(t * 2.8) * 0.08
			"ring":
				var i: int = n.get_meta("index")
				n.rotation.z = t * (2.4 if i % 2 == 0 else -1.9)
				n.rotation.y = sin(t * 2.1 + i) * 0.22
			"beacon":
				(n as MeshInstance3D).set_instance_shader_parameter("blink", 1.4 + sin(t * 6.5) * 1.1)
			"torso":
				n.position.y = n.get_meta("base_y") + sin(t * 2.2) * 0.012
				n.rotation.z = sin(t * 1.1) * 0.02
			"head":
				n.rotation.y = sin(t * 1.35) * 0.22
				n.rotation.x = sin(t * 2.1) * 0.06
			"steam":
				n.position.y = fmod(t * 0.14, 0.12)
				n.rotation.y = t * 1.4
			"drone":
				_fly(n, t, delta)
	if tenants:
		tenants.show_at(t, get_viewport().get_camera_3d())


func _fly(n: Node3D, t: float, delta: float) -> void:
	if not n.has_meta("base_z"):
		n.set_meta("base_z", n.position.z)
	var speed: float = n.get_meta("speed")
	var z: float = n.get_meta("base_z")
	n.position.x += speed * delta
	n.position.z = z + sin(t * 0.7 + z) * 0.28
	if speed > 0 and n.position.x > n.get_meta("max_x"):
		n.position.x = n.get_meta("min_x")
	elif speed < 0 and n.position.x < n.get_meta("min_x"):
		n.position.x = n.get_meta("max_x")


## Brightness of a lamp of the given kind at time `t`.
static func flicker(mode: String, t: float, phase: float) -> float:
	match mode:
		"steady_red":
			return 1.0
		"alarm":
			return 0.55 + absf(sin(t * 4.5 + phase)) * 0.75
		"holo":
			return 0.82 + sin(t * 7.2 + phase) * 0.22
		"lamp_flicker":
			# A worn starter: steady light that sputters every few seconds
			var cycle := fmod(t + phase, 4.6)
			if cycle > 3.9 and cycle < 4.35:
				return 0.28 if sin(t * 52) > 0 else 0.72
			return 0.96 + sin(t * 9.5) * 0.04
		"spark":
			return 1.85 if sin(t * 14.3 + phase) > 0.91 else 0.22
	return (0.94 + sin(t * 3.1 + phase) * 0.06) * (0.58 if sin(t * 19 + phase) > 0.94 else 1.0)
