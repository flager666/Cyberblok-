class_name HullPart
extends Node3D
## One loose piece of WITEK's plating: it turns about its middle and can crack, glow and burn away.

var mesh := MeshInstance3D.new()
var plating: ShaderMaterial
## where it rests in the finished ship or mech
var rest: Vector3
## a mech part follows this bone when the mech breaks up, and flies on from `broken_at`
var bone := &""
var broken_at := Transform3D.IDENTITY


## `place` puts the mesh's own space into the parent's.
func _init(piece: Mesh, place: Transform3D) -> void:
	rest = place * piece.get_aabb().get_center()
	position = rest
	plating = material_of(piece)
	mesh.mesh = piece
	mesh.material_override = plating
	mesh.transform = place.translated(-rest)
	add_child(mesh)


## The model's textures under the shader that cracks and dissolves them.
static func material_of(piece: Mesh) -> ShaderMaterial:
	var from: BaseMaterial3D = piece.surface_get_material(0)
	var m := ShaderMaterial.new()
	m.shader = preload("res://shaders/hull.gdshader")
	m.set_shader_parameter(&"albedo_map", from.albedo_texture)
	m.set_shader_parameter(&"normal_map", from.normal_texture)
	m.set_shader_parameter(&"orm_map", from.roughness_texture)
	return m


static func light_up(m: ShaderMaterial, hue: int, amount: float) -> void:
	m.set_shader_parameter(&"glow_color", Arena.color(hue))
	m.set_shader_parameter(&"glow", amount)


static func crack_up(m: ShaderMaterial, hue: int, amount: float) -> void:
	m.set_shader_parameter(&"crack_color", Arena.color(hue))
	m.set_shader_parameter(&"crack", amount)


func glow(hue: int, amount: float) -> void:
	light_up(plating, hue, amount)


func crack(hue: int, amount: float) -> void:
	crack_up(plating, hue, amount)


## 0 whole → 1 gone, eaten away along an edge of light.
func burn_away(hue: int, amount: float) -> void:
	visible = amount < 0.999
	plating.set_shader_parameter(&"edge_color", Arena.color(hue))
	plating.set_shader_parameter(&"dissolve", amount)
