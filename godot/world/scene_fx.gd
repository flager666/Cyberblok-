class_name SceneFx
extends Node3D
## Effects of the cutscenes: sparks, blinking and dying lights, a screen gone rusty, a hologram that
## builds up, the last cigarette. Lights, particles and what already stands in the room, no more.

signal sounded(sound: StringName)

const RUST := Color("c2410c")
const RUST_SCREEN := Color(1.6, 0.42, 0.18)
const SPARKS := 48
const SPARK_LIFE := 1.1
const FLOOD_TIME := 2.2
const HOLO_TIME := 2.2
const EMBER_TIME := 1.25

class Fx:
	var id: String
	var t := 0.0
	## Fading out since the scene ended, 0..1
	var ending := 0.0
	var anchor: Variant
	var thing: Node3D
	var from: Vector3
	var to: Vector3
	var strength := 1.0

var director: SceneDirector
@export var place: Location
@export var player: Fagatka
@export var look: ColorRect

var _active: Array[Fx] = []
var _speeds := PackedVector3Array()
var _spots := PackedVector3Array()
var _sparks := MultiMeshInstance3D.new()
var _spark_look: StandardMaterial3D
var _spark_light := _light(Color("ffb347"), 2.6)
var _ember_light := _light(Color("ff3b12"), 2.2)
var _alarm := _light(Color("ff6a00"), 9)
var _mood := _light(Color("8b5cf6"), 7)
var _embers: Array[MeshInstance3D] = []
var _ember_look: StandardMaterial3D
var _halo_look: StandardMaterial3D
var _halo: MeshInstance3D
var _ring := MeshInstance3D.new()
var _ring_look: StandardMaterial3D
## Surfaces that glow rusty now: [mesh, surface, material, unlit, colour, energy]
var _flood: Array = []


static func _light(color: Color, reach: float) -> OmniLight3D:
	var l := OmniLight3D.new()
	l.light_color = color
	l.omni_range = reach
	l.omni_attenuation = 2
	l.light_specular = 0.5
	l.visible = false
	return l


static func _set_light(l: OmniLight3D, strength: float) -> void:
	l.light_energy = strength / PI
	l.visible = strength > 0.001


static func _glow(color: Color, faces: bool) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = color
	m.disable_fog = true
	if faces:
		m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		m.billboard_keep_scale = true
	else:
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


func _ready() -> void:
	_spark_look = _glow(Color("ffc46b"), true)
	var quad := QuadMesh.new()
	quad.size = Vector2(0.018, 0.018)
	quad.material = _spark_look
	var many := MultiMesh.new()
	many.transform_format = MultiMesh.TRANSFORM_3D
	many.mesh = quad
	many.instance_count = SPARKS
	_sparks.multimesh = many
	_sparks.custom_aabb = AABB(Vector3(-40, -2, -40), Vector3(80, 10, 80))
	_speeds.resize(SPARKS)
	_spots.resize(SPARKS)

	_ember_look = StandardMaterial3D.new()
	_ember_look.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_ember_look.disable_fog = true
	_halo_look = _glow(Color("ff5a1f"), true)
	var fade := Gradient.new()
	fade.colors = PackedColorArray([Color.WHITE, Color(1, 1, 1, 0.55), Color(1, 1, 1, 0)])
	fade.offsets = PackedFloat32Array([0, 0.25, 1])
	var spot := GradientTexture2D.new()
	spot.gradient = fade
	spot.width = 128
	spot.height = 128
	spot.fill = GradientTexture2D.FILL_RADIAL
	spot.fill_from = Vector2(0.5, 0.5)
	spot.fill_to = Vector2(1, 0.5)
	_halo_look.albedo_texture = spot
	var ball := SphereMesh.new()
	ball.radius = 0.026
	ball.height = 0.052
	ball.radial_segments = 8
	ball.rings = 4
	ball.material = _ember_look
	# The one that flies, then the one that lies where it fell
	for i: int in 2:
		var ember := MeshInstance3D.new()
		ember.mesh = ball
		ember.add_child(_halo_of(0.3))
		_embers.append(ember)
	# Her own cigarette, the second of the pair
	_halo = _halo_of(0.26)
	_ring_look = _glow(Color("c4b5fd"), false)
	var ring := TorusMesh.new()
	ring.inner_radius = 0.34
	ring.outer_radius = 0.4
	ring.rings = 32
	ring.ring_segments = 3
	ring.material = _ring_look
	_ring.mesh = ring
	_ring.scale.y = 0.02
	for n: GeometryInstance3D in [_sparks, _embers[0], _embers[1], _halo, _ring]:
		n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		n.visible = false
		add_child(n)
	for l: OmniLight3D in [_spark_light, _ember_light, _alarm, _mood]:
		add_child(l)


func _halo_of(size: float) -> MeshInstance3D:
	var h := MeshInstance3D.new()
	var q := QuadMesh.new()
	q.size = Vector2(size, size)
	q.material = _halo_look
	h.mesh = q
	h.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return h


func _thing(anchor: Variant) -> Node3D:
	return place.things.get(anchor.interactable) if anchor is Dictionary and anchor.has("interactable") else null


func start(id: String, anchor: Variant = null) -> void:
	for a: Fx in _active.duplicate():
		if a.id == id and a.ending == 0.0:
			# What lasts goes on into the next line
			if id in Cinematics.LASTING or id == "ember_arc":
				return
			_finish(a)
	var fx := Fx.new()
	fx.id = id
	fx.anchor = anchor
	_active.append(fx)
	var at := director.anchor(anchor if anchor != null else "player_head")
	match id:
		"sparks":
			for i: int in SPARKS:
				var a := randf() * TAU
				var out := randf_range(0.6, 2.2)
				_spots[i] = at
				_speeds[i] = Vector3(cos(a) * out, randf_range(0.6, 2.4), sin(a) * out)
			_sparks.visible = true
			_spark_light.position = at
			# At her skin a flash of full strength would burn her out
			fx.strength = 0.22 if anchor is String else 1.0
			sounded.emit(&"spark")
		"monitor_flood":
			_dry()
			_wet(_thing(anchor))
			sounded.emit(&"glitch")
		"hologram_materialize":
			fx.thing = _thing(anchor)
			if fx.thing:
				fx.thing.scale.y = 0.001
			_ring.position = Vector3(at.x, 0.02, at.z)
			_ring.visible = true
			sounded.emit(&"holo")
		"ember_arc":
			fx.from = director.anchor("player_head")
			fx.to = at
			_embers[0].position = fx.from
			_embers[0].visible = true
			_embers[1].visible = false
		"blackout":
			sounded.emit(&"monitor_off")


## The scene is over: what lasts fades out.
func end() -> void:
	for fx: Fx in _active:
		if fx.id in Cinematics.LASTING or fx.id == "ember_arc":
			fx.ending = maxf(fx.ending, 0.0001)


## Everything stops at once.
func stop() -> void:
	for fx: Fx in _active.duplicate():
		_finish(fx)
	_apply(1, Vector3.ONE, 0)


func _finish(fx: Fx) -> void:
	_active.erase(fx)
	match fx.id:
		"sparks":
			_sparks.visible = false
			_set_light(_spark_light, 0)
		"monitor_flood":
			_dry()
		"hologram_materialize":
			if is_instance_valid(fx.thing):
				fx.thing.scale.y = 1
			_ring.visible = false
		"ember_arc":
			_embers[0].visible = false
			_embers[1].visible = false
			_halo.visible = false
			_set_light(_ember_light, 0)
		"alarm_sweep":
			_set_light(_alarm, 0)


func update(dt: float) -> void:
	if not _active:
		return
	var dim := 1.0
	var tint := Vector3.ONE
	var mood := 0.0
	for fx: Fx in _active.duplicate():
		fx.t += dt
		if fx.ending > 0.0:
			fx.ending = minf(1, fx.ending + dt / 1.5)
		var t := fx.t
		var fade := 1.0 - fx.ending
		var over := fx.ending >= 1.0
		match fx.id:
			"sparks":
				over = t >= SPARK_LIFE
				_fly_sparks(fx, dt)
			"lights_flicker":
				over = t >= 1.4
				var k := 0.12 if sin(t * 47) * sin(t * 19.3) > 0.15 else 0.85
				if not over:
					dim *= lerpf(k, 1, smoothstep(0, 1, (t - 1.0) / 0.4))
			"purple_pulse":
				var pulse := maxf(0, sin(t * 3.4)) * exp(-t * 0.35) + 0.25
				var w := minf(1, t * 4) * fade * pulse
				mood = maxf(mood, w)
				_mood.light_color = Color("8b5cf6")
				tint *= Vector3(1 + 0.06 * w, 1 - 0.1 * w, 1 + 0.14 * w)
			"red_steady":
				var w := minf(1, t / 1.2) * fade
				mood = maxf(mood, 0.8 * w)
				_mood.light_color = Color("b91c1c")
				tint *= Vector3(1 + 0.12 * w, 1 - 0.2 * w, 1 - 0.24 * w)
			"alarm_sweep":
				var map: Dictionary = StoryData.MAPS[place.map_id]
				var beat := 0.55 + 0.45 * maxf(0, sin(t * 6.4))
				var w := minf(1, t / 0.5) * fade * beat
				_alarm.position = Vector3(map.cols / 2.0 + cos(t * 3.2) * 3.2, 2.4, map.rows / 2.0 + sin(t * 3.2) * 2.2)
				_set_light(_alarm, 14 * w)
				tint *= Vector3(1 + 0.08 * w, 1, 1 - 0.1 * w)
			"monitor_flood":
				over = t >= FLOOD_TIME
				_flood_with((1.0 - smoothstep(0, 1, (t - 1.6) / 0.6)) * (1.0 if sin(t * 22) > 0 else 0.45))
			"hologram_materialize":
				var p := minf(1, t / HOLO_TIME)
				over = p >= 1.0
				if is_instance_valid(fx.thing):
					fx.thing.scale.y = maxf(0.001, smoothstep(0, 1, p) * (0.6 if p < 0.9 and randf() < 0.08 else 1.0))
				_ring.position.y = 0.02 + smoothstep(0, 1, p) * 1.9
				_ring_look.albedo_color.a = 0.9 * (1.0 - smoothstep(0, 1, (p - 0.8) / 0.2))
				mood = maxf(mood, 0.7 * (1.0 - p))
				_mood.light_color = Color("a78bfa")
			"ember_arc":
				_smoulder(fx, fade)
			"blackout":
				var w := smoothstep(0, 1, t / 2.4) * fade
				dim *= lerpf(1, 0.16, w)
				tint *= Vector3(1 - 0.05 * w, 1 - 0.16 * w, 1 - 0.12 * w)
		if over:
			_finish(fx)
	_apply(dim, tint, mood)


func _apply(dim: float, tint: Vector3, mood: float) -> void:
	place.dim = dim
	player.dim(dim)
	(look.material as ShaderMaterial).set_shader_parameter(&"fx_tint", tint)
	# The mood hangs over her, wherever the camera is
	var head := director.anchor("player_head")
	_mood.position = Vector3(head.x, 2.3, head.z + 0.4)
	_set_light(_mood, 6 * mood * dim)


func _fly_sparks(fx: Fx, dt: float) -> void:
	var life := minf(1, fx.t / SPARK_LIFE)
	for i: int in SPARKS:
		_speeds[i].y -= 6.5 * dt
		_spots[i] += _speeds[i] * dt
		_spots[i].y = maxf(0.02, _spots[i].y)
		_sparks.multimesh.set_instance_transform(i, Transform3D(Basis.IDENTITY, _spots[i]))
	_spark_look.albedo_color.a = 1.0 - life * life
	_set_light(_spark_light, 4.5 * fx.strength * (1.0 - life) * randf_range(0.6, 1.0))


func _smoulder(fx: Fx, fade: float) -> void:
	var p := minf(1, fx.t / EMBER_TIME)
	var lies := p >= 1.0
	_embers[0].position = fx.from.lerp(fx.to, p) + Vector3.UP * sin(p * PI) * 0.55
	_embers[0].visible = not lies
	_embers[1].position = fx.to
	_embers[1].visible = lies
	_halo.visible = lies
	_halo.position = director.anchor("player_head")
	var glow := 0.75 + 0.25 * sin(fx.t * 2.3) * sin(fx.t * 5.1)
	_ember_light.position = fx.to if lies else _embers[0].position
	_set_light(_ember_light, 1.4 * glow * fade)
	_ember_look.albedo_color = Color(2.4, 0.7 * glow, 0.18 * glow)
	_halo_look.albedo_color.a = 0.55 + 0.35 * glow


# ── A screen gone rusty ──────────────────────────────────────────────────────────────────────────

func _wet(thing: Node3D) -> void:
	if not thing:
		return
	for m: MeshInstance3D in thing.find_children("*", "MeshInstance3D", true, false):
		for i: int in m.mesh.get_surface_count() if m.mesh else 0:
			var was := m.get_active_material(i) as ShaderMaterial
			if not was:
				continue
			var unlit := "flat" in was.shader.resource_path
			var energy: Variant = was.get_shader_parameter("emission_energy")
			if unlit and not was.get_shader_parameter("albedo_map") or not unlit and not energy:
				continue
			var now: ShaderMaterial = was.duplicate()
			m.set_surface_override_material(i, now)
			var color: Variant = was.get_shader_parameter("albedo" if unlit else "emission")
			_flood.append([m, i, now, unlit, color if color != null else Color.WHITE, 1.0 if unlit else energy])


func _flood_with(w: float) -> void:
	for f: Array in _flood:
		if not is_instance_valid(f[0]):
			continue
		var m: ShaderMaterial = f[2]
		var was: Color = f[4]
		if f[3]:
			m.set_shader_parameter("albedo", Color(was.lerp(RUST_SCREEN, w * 0.85), was.a))
		else:
			m.set_shader_parameter("emission", was.lerp(RUST, w))
			m.set_shader_parameter("emission_energy", lerpf(f[5], maxf(1.6, f[5] * 2), w))


func _dry() -> void:
	for f: Array in _flood:
		if is_instance_valid(f[0]):
			f[0].set_surface_override_material(f[1], null)
	_flood.clear()
