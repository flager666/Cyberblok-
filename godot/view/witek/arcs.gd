class_name EnergyArcs
extends MeshInstance3D
## Jagged bolts of light that turn to the camera, built anew every frame: `start`, `bolt` for each,
## then `finish`.

const SEGMENTS := 10

var _mesh := ImmediateMesh.new()
var _drawn := false


func _init() -> void:
	mesh = _mesh
	var m := ShaderMaterial.new()
	m.shader = preload("res://shaders/arc.gdshader")
	m.render_priority = 5
	material_override = m
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	extra_cull_margin = 5.0


static func hash_of(x: float) -> float:
	var s := sin(x * 127.1 + 311.7) * 43758.5453
	return s - floorf(s)


func start() -> void:
	_mesh.clear_surfaces()
	_drawn = false


## `shape` picks the zigzag: change it a few times a second for the crackle.
func bolt(a: Vector3, b: Vector3, bright: float, width: float, jag: float, shape: float, camera: Vector3) -> void:
	var way := (b - a).normalized()
	if bright < 0.01 or way == Vector3.ZERO:
		return
	if not _drawn:
		_mesh.surface_begin(Mesh.PRIMITIVE_TRIANGLES)
		_drawn = true
	var across := way.cross(Vector3.UP if absf(way.y) < 0.9 else Vector3.RIGHT).normalized()
	var up := way.cross(across)
	var points: PackedVector3Array = []
	for j in SEGMENTS + 1:
		var k := j / float(SEGMENTS)
		var amp := jag * sin(PI * k)
		points.push_back(a.lerp(b, k) + across * amp * (hash_of(shape * 13.1 + j * 7.7) * 2 - 1)
				+ up * amp * 0.6 * (hash_of(shape * 5.9 + j * 11.3) * 2 - 1))
	var left: PackedVector3Array = []
	var right: PackedVector3Array = []
	for j in SEGMENTS + 1:
		var along := points[mini(SEGMENTS, j + 1)] - points[maxi(0, j - 1)]
		var side := along.cross(camera - points[j]).normalized() * width * (0.55 + 0.45 * sin(PI * j / SEGMENTS + 0.4))
		left.push_back(points[j] - side)
		right.push_back(points[j] + side)
	for j in SEGMENTS:
		_mesh.surface_set_color(Color(bright * (0.8 + 0.2 * hash_of(shape + j * 0.37)), 0, 0))
		for corner: int in [0, 1, 2, 1, 3, 2]:
			var i := j + corner / 2
			_mesh.surface_set_uv(Vector2(corner % 2, 0))
			_mesh.surface_add_vertex(right[i] if corner % 2 else left[i])


func finish() -> void:
	if _drawn:
		_mesh.surface_end()
