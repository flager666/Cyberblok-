class_name Deck
extends Node3D
## The scrolling floor of the arena with server towers beside it, in graphite with a hint of the
## stage's hue, and dust streaming past outside the play field.

const CHUNK := 12.0
const CHUNKS := 9
## chunks ahead of the arena: from behind the ship the view goes far
const AHEAD := 5
const DUST := 120

## background, deck, ridge, line, rail, rail glow
const THEMES := {
	1: [0x0b0e13, 0x1c2128, 0x2a313a, 0x434c58, 0x8a96a3, 0x1e252d],
	2: [0x110e0c, 0x24201c, 0x37312a, 0x524a40, 0xa0968a, 0x2a241d],
	3: [0x0e0c12, 0x201d26, 0x312c3a, 0x4d4659, 0x978ea3, 0x241e2d],
	CyberWorld.BOSS: [0x120c0c, 0x261c1c, 0x3a2b2b, 0x5a4343, 0xa38e8e, 0x2d1e1e],
}

@export var environment: WorldEnvironment

var _floor_material: ShaderMaterial = preload("res://materials/deck.tres")
var _wall := StandardMaterial3D.new()
var _tower := StandardMaterial3D.new()
var _rail := StandardMaterial3D.new()
var _moving := Node3D.new()
var _chunks: Array[Node3D] = []
var _dust: SpritePool
var _dust_seeds: Array[Vector4] = []
var _scroll := 0.0
var _dust_scroll := 0.0
var _last := 0.0


func _ready() -> void:
	add_child(_moving)
	_wall.roughness = 0.6
	_wall.metallic = 0.4
	_tower.albedo_color = Arena.color(0x0b1019)
	_tower.roughness = 0.4
	_tower.metallic = 0.7
	_rail.metallic = 0.8
	_rail.roughness = 0.3
	_rail.emission_enabled = true
	_rail.emission_energy_multiplier = 0.8

	var ground := PlaneMesh.new()
	ground.size = Vector2(Arena.W + 40.0, CHUNK * CHUNKS)
	var slab := _mesh(ground, _floor_material, Vector3(0, Arena.FLOOR_Y, (CHUNKS / 2 - AHEAD) * CHUNK), self)
	slab.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	slab.reparent(_moving)
	var patterns: Array[Array] = [_chunk_parts(0), _chunk_parts(1), _chunk_parts(2)]
	for i in CHUNKS:
		var chunk := Node3D.new()
		for part: Array in patterns[i % 3]:
			var m := _mesh(part[0], part[1], Vector3.ZERO, chunk)
			m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_moving.add_child(chunk)
		_chunks.push_back(chunk)
	for side: float in [-1.0, 1.0]:
		var bar := BoxMesh.new()
		bar.size = Vector3(0.12, 0.14, Arena.D + 2.0)
		_mesh(bar, _rail, Vector3(side * (Arena.W / 2 + 0.18), 0, 0), self)

	var speck := BoxMesh.new()
	speck.size = Vector3(0.09, 0.09, 0.85)
	var grey := StandardMaterial3D.new()
	grey.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	grey.vertex_color_use_as_albedo = true
	_dust = SpritePool.new(speck, grey, DUST)
	_moving.add_child(_dust)
	for i in DUST:
		var side := 1.0 if i % 2 else -1.0
		_dust_seeds.push_back(Vector4(
				side * (Arena.W / 2 + 1.5 + ((i * 9301 + 49297) % 1000) / 100.0),
				-3.2 - ((i * 37) % 10) * 0.45,
				(((i * 4219 + 113) % 1000) / 1000.0 - 0.5) * 56.0,
				0.7 + ((i * 19) % 10) * 0.14))


func _mesh(mesh: Mesh, material: Material, at: Vector3, parent: Node) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.material_override = material
	m.position = at
	m.layers = 2 # (the orange rim light is for the craft only)
	parent.add_child(m)
	return m


## Walls and towers of one chunk, one mesh per material. The towers come in three heights.
func _chunk_parts(pattern: int) -> Array:
	var walls := SurfaceTool.new()
	var towers := SurfaceTool.new()
	var cyan := SurfaceTool.new()
	var orange := SurfaceTool.new()
	var put := func(to: SurfaceTool, size: Vector3, at: Vector3) -> void:
		var box := BoxMesh.new()
		box.size = size
		to.append_from(box, 0, Transform3D(Basis.IDENTITY, at))
	var base := Arena.FLOOR_Y - 0.2
	for side: float in [-1.0, 1.0]:
		put.call(walls, Vector3(3.2, 1.8, CHUNK - 0.4), Vector3(side * (Arena.W / 2 + 2.6), base + 0.9, 0))
		put.call(walls, Vector3(2.4, 0.25, 3.2), Vector3(side * (Arena.W / 2 + 2.5), base + 1.92, -2.6))
		put.call(walls, Vector3(1.4, 0.4, 1.6), Vector3(side * (Arena.W / 2 + 2.9), base + 1.95, 2.4))
		for t in 2:
			var h := 6.5 + ((pattern + t) % 3) * 2.2
			var at := Vector3(side * (Arena.W / 2 + 4.4 + t * 2.6), base + h / 2, -3.0 + t * 5.8)
			put.call(towers, Vector3(2.1, h, 2.2), at)
			put.call(towers, Vector3(1.5, 0.5, 1.6), at + Vector3(0, h / 2 + 0.25, 0))
			var led: SurfaceTool = orange if (side > 0) == (t == 0) else cyan
			for strip: float in [-0.55, 0.0, 0.55]:
				put.call(led, Vector3(0.1, h - 0.8, 0.08), at + Vector3(-side * 1.06, 0, strip))
	return [[walls.commit(), _wall], [towers.commit(), _tower],
			[cyan.commit(), _led(0x005459)], [orange.commit(), _led(0x591e0c)]]


func _led(hex: int) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = Arena.color(hex)
	return m


## `idle` keeps the deck sliding (px/s) while the world stands, behind the start screen.
func draw(f: ViewFrame, idle := 0.0) -> void:
	var w := f.world
	var theme: Array = THEMES[CyberWorld.BOSS if w.boss.active else w.stage]
	var env := environment.environment
	env.background_color = Arena.color(theme[0])
	env.fog_light_color = env.background_color
	env.fog_depth_begin = lerpf(20.0, 9.0, f.low)
	env.fog_depth_end = lerpf(56.0, 60.0, f.low)
	_floor_material.set_shader_parameter(&"plate_color", Arena.color(theme[1]))
	_floor_material.set_shader_parameter(&"line_color", Arena.color(theme[3]))
	_wall.albedo_color = Arena.color(theme[2])
	_rail.albedo_color = Arena.color(theme[4])
	_rail.emission = Arena.color(theme[5])

	var moved := w.scroll_distance - _last
	_last = w.scroll_distance
	if moved < 0 or moved > 400:
		moved = 0.0
	moved = moved * f.time_scale + idle * f.dt
	# raised to the play field, the deck passes under the ship at the tanks' own speed
	_scroll += moved * (1.0 - (1.0 - CyberWorld.GROUND_UNIT_SCROLL_FACTOR) * f.low) * Arena.SCALE
	_dust_scroll += moved * Arena.SCALE
	_moving.position.y = f.floor_y - Arena.FLOOR_Y
	_floor_material.set_shader_parameter(&"scroll", fposmod(_scroll, CHUNK * 1000.0))
	var turn := int(_scroll / CHUNK)
	for i in CHUNKS:
		var slot := posmod(i + turn, CHUNKS) - AHEAD
		_chunks[i].position.z = slot * CHUNK + fposmod(_scroll, CHUNK)
		_chunks[i].visible = f.low > 0.001 or absi(slot) <= 2

	var streak := 2.4 if w.stage == 3 else 1.1
	for i in DUST:
		var s := _dust_seeds[i]
		var z := fposmod(s.z + _dust_scroll * s.w * 1.4 + 28.0, 56.0) - 28.0
		_dust.put(Vector3(s.x, s.y, z), 0.0, Vector3(1, 1, streak), Color(0.065, 0.09, 0.133) if i % 5 == 0 else Color(0.147, 0.168, 0.216))
	_dust.commit()
