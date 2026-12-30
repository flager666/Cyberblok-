class_name HazardsView
extends Node3D
## What the stages throw in the way: data firewalls with bright posts at the gap, orbital scrap that
## heats up as it is shot, and WITEK's beams with the lines that announce them.

const Y := 0.55
const BEAM_LENGTH := 1500.0


class Wall:
	var sides: Array[MeshInstance3D] = []
	var fences: Array[MeshInstance3D] = []
	var posts: Array[MeshInstance3D] = []


class Plate:
	var body: Node3D
	var hull: StandardMaterial3D
	var loot: MeshInstance3D
	var mark: MeshInstance3D


var _walls: Array[Wall] = []
var _plates: Array[Plate] = []
var _beams: Array[LaserBeam] = []
var _time := 0.0


func _ready() -> void:
	for i in 3:
		_walls.push_back(_build_wall())
	for i in 7:
		_plates.push_back(_build_plate(i))
	for i in 4:
		var b := LaserBeam.new()
		add_child(b)
		_beams.push_back(b)


func _mesh(mesh: Mesh, material: Material, parent: Node = self, at := Vector3.ZERO, turn := Vector3.ZERO) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.material_override = material
	m.position = at
	m.rotation = turn
	parent.add_child(m)
	return m


func _light(hex: int, energy := 1.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = Arena.color(hex) * energy
	m.disable_fog = true
	return m


func _build_wall() -> Wall:
	var wall := Wall.new()
	var flat := PlaneMesh.new()
	flat.size = Vector2.ONE
	var upright := PlaneMesh.new()
	upright.orientation = PlaneMesh.FACE_Z
	upright.size = Vector2.ONE
	upright.center_offset = Vector3(0, 0.5, 0)
	var post := BoxMesh.new()
	post.size = Vector3(0.16, 0.5, 0.95)
	for i in 2:
		var m: ShaderMaterial = preload("res://materials/firewall.tres").duplicate()
		m.set_shader_parameter(&"gap_side", 1.0 if i == 0 else -1.0)
		for part: MeshInstance3D in [_mesh(flat, m), _mesh(upright, m)]:
			part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			part.visible = false
			(wall.sides if part.mesh == flat else wall.fences).push_back(part)
		wall.posts.push_back(_mesh(post, _light(0x86efac, 1.5)))
		wall.posts[i].visible = false
	return wall


## An irregular slab of hull plating about 1 unit in radius, with a rib, a box and maybe loot.
func _build_plate(n: int) -> Plate:
	var plate := Plate.new()
	plate.hull = StandardMaterial3D.new()
	plate.hull.albedo_color = Arena.color(0x59636f)
	plate.hull.metallic = 0.5
	plate.hull.roughness = 0.55
	plate.hull.emission_enabled = true
	plate.body = Node3D.new()
	plate.body.visible = false
	add_child(plate.body)
	_mesh(_slab(n), plate.hull, plate.body)
	var edge := _light(0xd99a4e)
	_mesh(_rim(n), edge, plate.body).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_mesh(Craft._box(1.3, 0.1, 0.1), plate.hull, plate.body, Vector3(0.05, 0.34, -0.25), Vector3(0, 0.35, 0))
	_mesh(Craft._box(0.46, 0.2, 0.34), plate.hull, plate.body, Vector3(-0.25, 0.36, 0.3), Vector3(0, 0.6, 0))
	plate.loot = _mesh(Craft.gem(0.34), _light(0xfde047, 1.4), plate.body, Vector3(0.15, 0.55, 0.1))
	var arrow := Craft._cone(0.28, 0.5, 3)
	plate.mark = _mesh(arrow, _light(0xfbbf24, 1.2), self, Vector3.ZERO, Vector3(PI / 2, 0, 0))
	plate.mark.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	plate.mark.visible = false
	return plate


static func _outline(n: int, grow: float) -> PackedVector2Array:
	var points: PackedVector2Array = []
	for i in 9:
		var s := sin(((n % 3 + 1) * 13 + i) * 127.1 + 311.7) * 43758.5453
		points.push_back(Vector2.from_angle(i / 9.0 * TAU) * (0.84 + 0.2 * (s - floorf(s)) + grow))
	return points


static func _band(st: SurfaceTool, low: PackedVector2Array, low_y: float, high: PackedVector2Array, high_y: float) -> void:
	for i in low.size():
		var j := (i + 1) % low.size()
		var a := Vector3(low[i].x, low_y, low[i].y)
		var b := Vector3(low[j].x, low_y, low[j].y)
		var c := Vector3(high[j].x, high_y, high[j].y)
		var d := Vector3(high[i].x, high_y, high[i].y)
		for v: Vector3 in [a, b, c, a, c, d]:
			st.add_vertex(v)


static func _slab(n: int) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_smooth_group(-1)
	var top := _outline(n, 0.0)
	var wide := _outline(n, 0.07)
	_band(st, top, -0.08, wide, 0.0)
	_band(st, wide, 0.0, wide, 0.22)
	_band(st, wide, 0.22, top, 0.3)
	for i in top.size():
		var j := (i + 1) % top.size()
		for v: Vector3 in [Vector3(0, 0.3, 0), Vector3(top[i].x, 0.3, top[i].y), Vector3(top[j].x, 0.3, top[j].y)]:
			st.add_vertex(v)
	st.generate_normals()
	return st.commit()


## A warm line round the edge keeps the dark plate readable against the deck.
static func _rim(n: int) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_band(st, _outline(n, -0.012), 0.302, _outline(n, 0.03), 0.285)
	return st.commit()


func draw(f: ViewFrame) -> void:
	_time = fmod(_time + f.dt, 1000.0)
	var walls := 0
	var plates := 0
	var beams := 0
	for h in f.world.hazards:
		if h.kind == &"barrier" and walls < _walls.size():
			_draw_wall(_walls[walls], h, f)
			walls += 1
		elif h.kind == &"debris" and plates < _plates.size():
			_draw_plate(_plates[plates], h)
			plates += 1
		elif h.kind == &"beam" and beams < _beams.size():
			_draw_beam(_beams[beams], h, f)
			beams += 1
	for i in range(walls, _walls.size()):
		for part: MeshInstance3D in _walls[i].sides + _walls[i].fences + _walls[i].posts:
			part.visible = false
	for i in range(plates, _plates.size()):
		_plates[i].body.visible = false
		_plates[i].mark.visible = false
	for i in range(beams, _beams.size()):
		_beams[i].visible = false


func _draw_wall(wall: Wall, h: CyberHazards.Hazard, f: ViewFrame) -> void:
	# while it is only announced it blinks at the top edge, already showing where the gap is
	var waiting := h.warn > 0
	var warned := 1.0 - maxf(0.0, h.warn) / CyberHazards.BARRIER_WARN
	var z := Arena.z(34.0 if waiting else h.y)
	var opacity := (0.25 + 0.45 * warned) * (0.6 + 0.4 * sin(_time * 18)) if waiting else 1.0
	var gap: Array[float] = [Arena.x(h.gap_x - CyberHazards.BARRIER_HALF_GAP), Arena.x(h.gap_x + CyberHazards.BARRIER_HALF_GAP)]
	for i in 2:
		var from := -Arena.W / 2 if i == 0 else gap[1]
		var to := gap[0] if i == 0 else Arena.W / 2
		var width := maxf(0.01, to - from)
		var side := wall.sides[i]
		side.visible = true
		side.position = Vector3((from + to) / 2, Y, z)
		side.scale = Vector3(width, 1, 0.4 if waiting else 0.95)
		side.material_override.set_shader_parameter(&"opacity", opacity)
		side.material_override.set_shader_parameter(&"width", width)
		var post := wall.posts[i]
		post.visible = true
		post.position = Vector3(gap[i], Y, z)
		post.scale = Vector3.ONE * (0.6 if waiting else 1.0)
		# from behind the ship the wall also stands up
		var fence := wall.fences[i]
		fence.visible = f.low > 0.02
		if fence.visible:
			fence.position = Vector3((from + to) / 2, Y - 0.75, z)
			fence.scale = Vector3(width, 1.5 * f.low, 1)
			post.scale.y *= 1.0 + 2.4 * f.low


func _draw_plate(plate: Plate, h: CyberHazards.Hazard) -> void:
	plate.body.visible = h.warn <= 0
	# a marker at the top edge until the plate itself comes into view
	plate.mark.visible = h.y < -h.radius * 0.4
	if plate.mark.visible:
		plate.mark.position = Vector3(Arena.x(h.x), Y, -Arena.D / 2 + 0.9)
		plate.mark.scale = Vector3.ONE * (0.7 + 0.3 * sin(_time * 12 + h.id)) * (0.6 + 0.4 * (1.0 - maxf(0.0, h.warn) / CyberHazards.DEBRIS_WARN))
	var way := 1.0 if h.id % 2 == 0 else -1.0
	plate.body.position = Arena.at(h.x, h.y, 0.1)
	plate.body.rotation = Vector3(sin(h.age * 0.7 + h.id) * 0.16, h.age * 0.32 * way + h.id, cos(h.age * 0.6) * 0.14)
	plate.body.scale = Vector3.ONE * h.radius * Arena.SCALE
	var worn := 1.0 - h.hp / h.max_hp
	plate.hull.emission = Arena.color(0xffe0c0 if h.hit_flash > 0 else 0xff5a1f)
	plate.hull.emission_energy_multiplier = 0.3 if h.hit_flash > 0 else worn * worn * 0.5
	plate.loot.visible = h.loot > 0
	plate.loot.rotation.y = _time * 2.4


func _draw_beam(beam: LaserBeam, h: CyberHazards.Hazard, f: ViewFrame) -> void:
	var back := 200.0 # starts off the arena, so its soft end is never seen
	beam.lay(Arena.at(h.x - h.dx * back, h.y - h.dy * back, Y + 0.08), atan2(h.dx, h.dy), BEAM_LENGTH * Arena.SCALE, f.low)
	if h.warn > 0:
		var k := 1.0 - h.warn / CyberHazards.BEAM_WARN
		var hot := k > 0.7
		var blink := 0.5 if hot and sin(_time * 50) < 0 else 1.0
		beam.aim(0.36 if hot else 0.2, (0.6 + 0.6 * k) * blink, hot, CyberHazards.BEAM_HALF_WIDTH * 2 * Arena.SCALE)
	else:
		var age := CyberHazards.BEAM_FIRE - h.fire
		var end := minf(1.0, h.fire / 0.14)
		var surge := 1.0 + 0.35 * exp(-age * 11)
		beam.fire(CyberHazards.BEAM_HALF_WIDTH * 2 * 2.8 * Arena.SCALE * surge * (0.25 + 0.75 * end), 0.75 * surge * end, minf(1.0, age / 0.07))
