class_name Umbrella
extends MeshInstance3D
## An umbrella with a lit shaft. Its origin is where the hand holds it; +Y runs up the shaft.

const RADIUS := 0.54
## From the hand up to the middle of the canopy
const SHAFT := 0.612
const RIBS := 8
const DOME := 0.2
const RINGS := 6
const ACROSS := 6

static var _shape: ArrayMesh


## `cloth`: colour of the canopy, `light`: colour of the shaft.
func _init(cloth: Color, light: Color) -> void:
	if not _shape:
		_shape = _build()
	mesh = _shape
	var lit := light.srgb_to_linear().lerp(cloth.srgb_to_linear(), 0.35) * 0.34
	set_surface_override_material(0, _look({"colour": cloth, "lining": lit.linear_to_srgb(), "is_cloth": true}))
	set_surface_override_material(1, _look({"colour": Color("14171d"), "roughness": 0.4, "metallic": 0.6}))
	set_surface_override_material(2, _look({"colour": Color("0b0d12"), "glow": light, "glow_energy": 2.1, "roughness": 0.5}))


func _look(values: Dictionary) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = preload("res://shaders/umbrella.gdshader")
	for key: String in values:
		m.set_shader_parameter(key, values[key])
	return m


## How far the canopy hangs below its middle at a share of its radius.
static func _sag(r: float) -> float:
	return DOME * (1.0 - cos(r * PI / 2.15)) * 1.12


static func _build() -> ArrayMesh:
	var out := ArrayMesh.new()
	_canopy().commit(out)
	_frame().commit(out)
	var shaft := SurfaceTool.new()
	shaft.begin(Mesh.PRIMITIVE_TRIANGLES)
	_tube(shaft, [Vector3(0, 0.05, 0), Vector3(0, SHAFT, 0)], [0.0085, 0.0085], 8)
	shaft.generate_normals()
	shaft.commit(out)
	return out


## Panel by panel, so that the seams along the ribs stay sharp. The colour is for the lining.
static func _canopy() -> SurfaceTool:
	var t := SurfaceTool.new()
	t.begin(Mesh.PRIMITIVE_TRIANGLES)
	var row := ACROSS + 1
	for p: int in RIBS:
		var base := p * (RINGS + 1) * row
		for i: int in RINGS + 1:
			var out := float(i) / RINGS
			for k: int in row:
				var u := float(k) / ACROSS
				var angle := (p + u) / RIBS * TAU
				var slack := 4.0 * u * (1.0 - u)
				# Between the ribs the cloth is flat, and its edge is cut in an arc
				var chord := cos(PI / RIBS) / cos((u - 0.5) * TAU / RIBS)
				var r := out * (chord - 0.05 * slack * pow(out, 4)) * RADIUS
				var off := r / RADIUS
				var bright := 0.04 + 0.96 / (1.0 + 14.0 * off * off)
				t.set_color(Color(bright, bright, bright))
				t.set_smooth_group(p)
				t.add_vertex(Vector3(sin(angle) * r, SHAFT - _sag(out) + 0.012 * slack * out, cos(angle) * r))
		for i: int in RINGS:
			for k: int in ACROSS:
				var a := base + i * row + k
				# Godot's front faces run clockwise
				for v: int in [a, a + 1, a + row, a + 1, a + row + 1, a + row]:
					t.add_index(v)
	t.generate_normals()
	return t


## Ribs, tip and handle.
static func _frame() -> SurfaceTool:
	var t := SurfaceTool.new()
	t.begin(Mesh.PRIMITIVE_TRIANGLES)
	for p: int in RIBS:
		var angle := float(p) / RIBS * TAU
		var way := Vector3(sin(angle), 0, cos(angle))
		var side := Vector3(way.z, 0, -way.x) * 0.004
		var last := Vector3.ZERO
		for i: int in 6:
			var at := way * (i / 5.0 * (RADIUS + 0.012)) + Vector3.UP * (SHAFT - _sag(i / 5.0) - 0.006)
			if i > 0:
				for v: Vector3 in [last + side, last - side, at + side, last - side, at - side, at + side]:
					t.add_vertex(v)
			last = at
	_tube(t, [Vector3(0, SHAFT - 0.005, 0), Vector3(0, SHAFT + 0.065, 0)], [0.006, 0.003], 6)
	var bow := Curve3D.new()
	bow.bake_interval = 0.012
	bow.add_point(Vector3(0, 0.05, 0))
	bow.add_point(Vector3(0, -0.1, 0), Vector3(0, 0.04, 0), Vector3(0, -0.02, 0))
	bow.add_point(Vector3(0, -0.14, 0.032), Vector3(0, 0, -0.018), Vector3(0, 0, 0.016))
	bow.add_point(Vector3(0, -0.112, 0.06), Vector3(0, -0.016, 0))
	var path := Array(bow.get_baked_points())
	_tube(t, path, path.map(func(_p: Vector3) -> float: return 0.013), 8)
	t.generate_normals()
	return t


static func _tube(t: SurfaceTool, path: Array, wide: Array, sides: int) -> void:
	var rings: Array[PackedVector3Array] = []
	for i: int in path.size():
		var way: Vector3 = (path[mini(i + 1, path.size() - 1)] - path[maxi(i - 1, 0)]).normalized()
		var a := Vector3.RIGHT
		var b := way.cross(a)
		var ring := PackedVector3Array()
		for k: int in sides:
			var turn := TAU * k / sides
			ring.append(path[i] + (a * cos(turn) + b * sin(turn)) * wide[i])
		rings.append(ring)
	for i: int in range(1, rings.size()):
		for k: int in sides:
			var n := (k + 1) % sides
			for v: Vector3 in [rings[i - 1][k], rings[i - 1][n], rings[i][k], rings[i - 1][n], rings[i][n], rings[i][k]]:
				t.add_vertex(v)
