class_name LaserBeam
extends Node3D
## A line of light along its own +Z: first the sight that warns, then the beam. From behind the ship
## it gets a second face turned on edge.

var length := 1.0

var _lane: MeshInstance3D
var _sight: Array[MeshInstance3D] = []
var _beam: Array[MeshInstance3D] = []
var _sight_material: ShaderMaterial = preload("res://materials/sight.tres").duplicate()
var _beam_material: ShaderMaterial = preload("res://materials/beam.tres").duplicate()
var _low := 0.0


func _init() -> void:
	visible = false
	var fill := StandardMaterial3D.new()
	fill.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	fill.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	fill.albedo_color = Color(0.09, 0.004, 0.004)
	fill.no_depth_test = true
	fill.disable_fog = true
	fill.cull_mode = BaseMaterial3D.CULL_DISABLED
	fill.render_priority = 5
	_lane = _strip(fill, 0.0)
	for turn: float in [0.0, PI / 2]:
		_sight.push_back(_strip(_sight_material, turn))
		_beam.push_back(_strip(_beam_material, turn))


func _strip(material: Material, turn: float) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = Jet.strip()
	m.material_override = material
	m.rotation.z = turn
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(m)
	return m


func lay(at: Vector3, yaw: float, long: float, low: float) -> void:
	visible = true
	position = at
	rotation = Vector3(0, yaw, 0)
	length = long
	_low = low
	_sight_material.set_shader_parameter(&"beam_length", long)
	_beam_material.set_shader_parameter(&"beam_length", long)


## Stretches the flat face and the one on edge to `width`.
func _size(faces: Array[MeshInstance3D], width: float, edge: float) -> void:
	faces[0].visible = width > 0
	faces[0].scale = Vector3(width, 1, length)
	faces[1].visible = width > 0 and _low > 0.02
	faces[1].scale = Vector3(maxf(0.001, width * edge * _low), 1, length)


## The warning. `lane_width` also fills the strip that will burn (0 for none).
func aim(width: float, intensity: float, locked: bool, lane_width := 0.0) -> void:
	_size(_beam, 0, 1)
	_size(_sight, width, 1.0)
	_lane.visible = lane_width > 0
	_lane.scale = Vector3(maxf(0.001, lane_width), 1, length)
	_sight_material.set_shader_parameter(&"intensity", intensity)
	_sight_material.set_shader_parameter(&"locked", 1.0 if locked else 0.0)


## The shot, out to `front` (0..1) of its length.
func fire(width: float, intensity: float, front: float) -> void:
	_size(_sight, 0, 1)
	_size(_beam, width, 0.6)
	_lane.visible = false
	_beam_material.set_shader_parameter(&"intensity", intensity)
	_beam_material.set_shader_parameter(&"front", front)
