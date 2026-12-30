class_name Jet
extends MeshInstance3D
## An engine's flame: it streams along its own +Z from the nozzle, `throttle` 0 puts it out.

static var _strip: PlaneMesh
static var _materials := {}

var radius: float
var length: float
var throttle := 1.0
var _phase: float


static func strip() -> PlaneMesh:
	if not _strip:
		_strip = PlaneMesh.new()
		_strip.size = Vector2.ONE
		_strip.center_offset = Vector3(0, 0, 0.5)
	return _strip


func _init(flame_radius: float, flame_length: float, hue: Color, hot := Color.WHITE) -> void:
	radius = flame_radius
	length = flame_length
	_phase = randf() * 10.0
	mesh = strip()
	if not _materials.has(hue):
		var m := ShaderMaterial.new()
		m.shader = preload("res://shaders/flame.gdshader")
		m.render_priority = 3
		m.set_shader_parameter(&"hot", _rgb(hue.lerp(hot, 0.85)))
		m.set_shader_parameter(&"mid", _rgb(hue))
		m.set_shader_parameter(&"cool", _rgb(hue.darkened(0.25)))
		_materials[hue] = m
	material_override = _materials[hue]
	set_instance_shader_parameter(&"seed", _phase)
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	extra_cull_margin = 2.0


static func _rgb(c: Color) -> Vector3:
	return Vector3(c.r, c.g, c.b)


func burn(time: float) -> void:
	visible = throttle > 0.02
	if not visible:
		return
	var flicker := 0.9 + 0.1 * sin(time * 57 + _phase * 7) + 0.05 * sin(time * 131 + _phase)
	scale = Vector3(radius * 2 * (0.75 + 0.25 * minf(1.0, throttle)), 1, length * (0.22 + 0.78 * minf(1.5, throttle)) * flicker)
	set_instance_shader_parameter(&"throttle", minf(1.0, throttle))
