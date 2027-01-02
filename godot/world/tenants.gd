class_name Tenants
extends Node3D
## The people behind the windows of CyberBlok 4, by the clock of whoever shows them: some with a
## model of their own, and small figures whose joints came with the place. The plan is the old game's:
## src/three/tenants.ts

static var PLAN: Dictionary = CyberData.load_json("res://data/tenants.json")
## How fast the lamp of a room fades towards its walls
const LAMP_FALLS := 1.1

class Body:
	var node := Node3D.new()
	var pose: BonePose
	var moves: ClipSequencer
	var round := 1.0

class Joint:
	var node: Node3D
	var rest: Vector3
	var swing: Dictionary

var people: Array[Body] = []
var joints: Array[Joint] = []

var _place := ""


func _init(place: String) -> void:
	_place = place


func _ready() -> void:
	for who: Dictionary in PLAN.people:
		if who.place == _place:
			_move_in(who)


## The small figures of `room`; again after it has been built anew.
func find_figures(room: Node3D) -> void:
	joints.clear()
	for f: Dictionary in PLAN.figures:
		if f.place != _place:
			continue
		for s: Dictionary in f.swings:
			var j := Joint.new()
			j.node = room.find_child(f.name + s.joint, true, false)
			if not j.node:
				continue
			j.rest = j.node.position
			j.swing = s
			joints.append(j)


## Everybody as they are at `t`.
func show_at(t: float, camera: Camera3D) -> void:
	for b in people:
		b.node.visible = _in_view(camera, b.node.global_position + Vector3.UP * 0.85)
		if b.node.visible:
			b.moves.update(fposmod(t, b.round))
			b.pose.show()
	for j in joints:
		var v := swing_at(j.swing, t)
		var on: String = j.swing.on
		if on.length() == 2:
			j.node.rotation[on[1]] = v
		else:
			j.node.position[on] = j.rest[on] + v


static func swing_at(s: Dictionary, t: float) -> float:
	var w := sin(TAU * (t / s.every + s.get("late", 0.0)))
	if s.get("hold"):
		w = sin(PI / 2 * clampf(w * 2.2, -1, 1))
	return s.mid + s.by * w


## The acts come round after a whole number of rounds of what goes on under them.
static func whole_round(wanted: float, base: float) -> float:
	return maxf(1, ceilf(wanted / base - 1e-6)) * base


static func _in_view(camera: Camera3D, at: Vector3) -> bool:
	for p in camera.get_frustum():
		if p.distance_to(at) > 1.1:
			return false
	return true


func _move_in(who: Dictionary) -> void:
	var b := Body.new()
	b.node.name = who.id
	var model: Node3D = load("res://characters/%s.gltf" % who.model).instantiate()
	b.node.add_child(model)
	var box := AABB()
	var parts := model.find_children("*", "MeshInstance3D", true, false)
	for m: MeshInstance3D in parts:
		var own := StreetCrowd._within(m, model) * m.get_aabb()
		box = own if m == parts[0] else box.merge(own)
	model.scale = Vector3.ONE * (who.height / box.size.y)
	var lamp := Location._v3(who.lamp.at)
	for m: MeshInstance3D in parts:
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		for i: int in m.mesh.get_surface_count():
			m.set_surface_override_material(i, _dressed(m.get_active_material(i), who))
		m.set_instance_shader_parameter(&"shaft_low", lamp)
		m.set_instance_shader_parameter(&"shaft_high", lamp + Vector3(0, 0.1, 0))
	b.node.position = Location._v3(who.at)
	b.node.rotation.y = who.yaw
	add_child(b.node)
	b.pose = BonePose.new(b.node)
	var moves: AnimationLibrary = model.get_node("Moves").get_animation_library(&"")
	b.moves = ClipSequencer.new(ClipMixer.new(b.pose, moves))
	b.moves.add(who.base, 0.0, 0.0, 0.0, true)
	for a: Dictionary in who.acts:
		b.moves.add(a.clip, a.at, 0.4, 0.5)
	b.round = whole_round(who.round, moves.get_animation(who.base).length)
	people.append(b)


static func _dressed(was: ShaderMaterial, who: Dictionary) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = preload("res://shaders/passer.gdshader")
	for key: String in ["albedo", "albedo_map", "normal_map", "normal_scale"]:
		var value: Variant = was.get_shader_parameter(key)
		if value != null:
			m.set_shader_parameter(key, value)
	var dye: Color = Location._rgb(who.dye).srgb_to_linear() * who.brighter
	var light: Color = Location._rgb(who.lamp.hex).srgb_to_linear() * who.lamp.power
	m.set_shader_parameter("dye", Vector3(dye.r, dye.g, dye.b))
	m.set_shader_parameter("fade", who.fade)
	m.set_shader_parameter("shaft_light", Vector3(light.r, light.g, light.b))
	m.set_shader_parameter("shaft_falls", LAMP_FALLS)
	return m
