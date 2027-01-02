@tool
extends EditorScenePostImport
## Finishes a room made by scripts/godot/export-rooms.mjs when Godot imports it: materials that use
## the room shaders, lamps, and notes (metadata) on the parts that move or blink.

const SHADERS := "res://shaders/room_%s.gdshader"
## Notes the game reads, kept on the nodes
const KEEP := ["model", "anim", "index", "speed", "min_x", "max_x", "base_y", "tpp", "beam", "light", "look", "dust", "key_light", "rain", "thing", "bunk", "exposure", "wear"]

var _materials := {}


func _post_import(scene: Node) -> Object:
	_finish(scene, scene)
	# The notes about the whole place go to the top, where the game looks for them
	if scene.get_child_count() == 1:
		var only := scene.get_child(0)
		for key: StringName in only.get_meta_list():
			if key in [&"look", &"dust", &"key_light", &"rain", &"thing", &"bunk", &"exposure"]:
				scene.set_meta(key, only.get_meta(key))
				only.remove_meta(key)
	return scene


func _finish(node: Node, scene: Node) -> void:
	var notes: Dictionary = node.get_meta("extras", {})
	node.remove_meta("extras")
	for key: String in KEEP:
		if notes.has(key) and not (key == "look" and notes.look is String):
			node.set_meta(key, notes[key])
	if notes.get("hidden"):
		node.visible = false
	if node is MeshInstance3D:
		_dress(node, notes)
	if notes.has("light"):
		var lamp := OmniLight3D.new()
		lamp.name = "Lamp"
		lamp.light_color = Color.hex((int(notes.light.color) << 8) | 0xff)
		# The old engine measures lamps in candela
		lamp.light_energy = notes.light.intensity / PI
		lamp.omni_range = notes.light.distance if notes.light.distance > 0 else 30.0
		lamp.omni_attenuation = notes.light.decay
		lamp.light_specular = 1.0
		if notes.light.has("mode"):
			lamp.set_meta("mode", notes.light.mode)
			lamp.set_meta("phase", notes.light.phase)
			lamp.set_meta("energy", lamp.light_energy)
		node.add_child(lamp)
		lamp.owner = scene
	for child: Node in node.get_children():
		if child != node.get_node_or_null("Lamp"):
			_finish(child, scene)


func _dress(node: MeshInstance3D, notes: Dictionary) -> void:
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if notes.get("shadow") else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if node.mesh == null:
		return
	for i: int in node.mesh.get_surface_count():
		var from := node.mesh.surface_get_material(i) as BaseMaterial3D
		if from:
			node.mesh.surface_set_material(i, _material(from, notes))


func _material(from: BaseMaterial3D, notes: Dictionary) -> Material:
	var key := [from, notes.get("look"), notes.get("add"), notes.get("normal_uv"), notes.get("order"), notes.get("env"), notes.get("no_fog")]
	if key in _materials:
		return _materials[key]
	var clear := from.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED
	var look: String = notes.get("look", "cel")
	var kind := look
	if look in ["unlit", "line"]:
		kind = "glow" if notes.get("add") else "flat"
	var m := ShaderMaterial.new()
	var see := "_clear" if clear and kind != "glow" else ""
	# Shop signs: cut out of their picture, both sides, and in front of each other as they stand
	if kind == "pbr" and from.transparency == BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR and from.cull_mode == BaseMaterial3D.CULL_DISABLED:
		see = "_cutout"
	m.shader = _shader(kind + see, from.cull_mode)
	m.set_shader_parameter("albedo", from.albedo_color)
	if notes.get("no_fog") and kind == "flat":
		m.set_shader_parameter("fogged", 0.0)
	if from.albedo_texture:
		m.set_shader_parameter("albedo_map", from.albedo_texture)
	if kind in ["cel", "pbr"]:
		if from.emission_enabled:
			m.set_shader_parameter("emission", from.emission)
			m.set_shader_parameter("emission_energy", from.emission_energy_multiplier)
			if from.emission_texture:
				m.set_shader_parameter("emission_map", from.emission_texture)
		if from.normal_enabled and from.normal_texture:
			m.set_shader_parameter("normal_map", from.normal_texture)
			m.set_shader_parameter("normal_scale", from.normal_scale)
			if notes.has("normal_uv"):
				m.set_shader_parameter("normal_uv", Vector2(notes.normal_uv[0], notes.normal_uv[1]))
	if kind == "pbr":
		m.set_shader_parameter("env", minf(notes.get("env", 1.0), 1.0))
		m.set_shader_parameter("roughness", from.roughness)
		m.set_shader_parameter("metallic", from.metallic)
		if from.roughness_texture:
			m.set_shader_parameter("rough_map", from.roughness_texture)
	m.render_priority = clampi(notes.get("order", 0), -100, 100)
	_materials[key] = m
	return m


## The shader for one side, the other or both: Godot keeps that in the shader itself.
func _shader(kind: String, cull: BaseMaterial3D.CullMode) -> Shader:
	return load(SHADERS % (kind + ("_two_sided" if cull == BaseMaterial3D.CULL_DISABLED and kind != "glow" else "")))
