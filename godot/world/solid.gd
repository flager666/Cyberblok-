class_name Solid
extends RefCounted
## What of the scenery is solid to a hand or to the eye, asked with rays against the models themselves.

const SEE_THROUGH := 0.75

static var _seen_through := {}


## Meshes under `node` that can be touched: no light beams, glows, holograms or glass.
static func meshes(node: Node3D) -> Array[MeshInstance3D]:
	var out: Array[MeshInstance3D] = []
	for m: MeshInstance3D in node.find_children("*", "MeshInstance3D", true, false):
		if m.mesh and m.skin == null and m.is_visible_in_tree() and _is_solid(m.mesh):
			out.append(m)
	return out


static func _is_solid(mesh: Mesh) -> bool:
	if not _seen_through.has(mesh):
		var solid := false
		for i: int in mesh.get_surface_count():
			var m := mesh.surface_get_material(i) as ShaderMaterial
			if m == null:
				solid = true
				continue
			var file := m.shader.resource_path
			var albedo: Variant = m.get_shader_parameter("albedo")
			if "glow" in file or ("clear" in file and albedo is Color and albedo.a < SEE_THROUGH):
				continue
			solid = true
		_seen_through[mesh] = solid
	return _seen_through[mesh]


## The first solid point from `from` along `way`, as {position, normal}, or {}.
static func ray(list: Array[MeshInstance3D], from: Vector3, way: Vector3, far: float) -> Dictionary:
	var best := {}
	var to := from + way * far
	for m: MeshInstance3D in list:
		if not m.is_visible_in_tree():
			continue
		var back := m.global_transform.affine_inverse()
		var a := back * from
		var b := back * to
		if not m.mesh.get_aabb().grow(0.001).intersects_segment(a, b):
			continue
		var hit := m.mesh.generate_triangle_mesh().intersect_segment(a, b)
		if hit:
			var at := m.global_transform * (hit.position as Vector3)
			var d := from.distance_to(at)
			if not best or d < best.far:
				best = {"position": at, "normal": (m.global_basis.inverse().transposed() * (hit.normal as Vector3)).normalized(), "far": d}
				to = at + way * 0.001
	return best


static func bounds(list: Array[MeshInstance3D]) -> AABB:
	var box := AABB()
	for i: int in list.size():
		var b := list[i].global_transform * list[i].get_aabb()
		box = b if i == 0 else box.merge(b)
	return box


## The spot on a thing she would touch from where she stands, the way its motion wants it (see
## UseAction.MOTIONS): straight ahead at a height, or on top of a low thing. Null: nothing solid.
static func touch(thing: Node3D, from: Vector3, motion: Array) -> Variant:
	var list := meshes(thing)
	if list.is_empty():
		return null
	return _top(list, from, motion[1] + 0.5) if motion[2] else _side(list, from, motion[1])


static func _side(list: Array[MeshInstance3D], from: Vector3, height: float) -> Variant:
	var box := bounds(list)
	var y := clampf(height, box.position.y + 0.02, box.end.y - 0.02)
	var centre := box.get_center()
	var away := Vector3(centre.x - from.x, 0, centre.z - from.z)
	if away.length_squared() < 1e-6:
		return null
	var reach := away.length() + box.size.length()
	away = away.normalized()
	for off: float in [0.0, -0.06, 0.06, -0.14, 0.14, -0.26, 0.26]:
		var at := y + off
		if at < box.position.y or at > box.end.y:
			continue
		var hit := ray(list, Vector3(from.x, at, from.z), away, reach)
		if hit:
			return hit.position
	return Vector3(centre.x, y, centre.z) - away * 0.05


static func _top(list: Array[MeshInstance3D], from: Vector3, under: float) -> Variant:
	var side: Variant = _side(list, from, 0.12)
	if side == null:
		return null
	var away := Vector3(side.x - from.x, 0, side.z - from.z).normalized()
	for deep: float in [0.12, 0.05, 0.2, 0.3, 0.02]:
		var above: Vector3 = side + away * deep
		above.y = under
		var hit := ray(list, above, Vector3.DOWN, under)
		if hit and hit.position.y > 0.03:
			return hit.position
	# Too thin to be met from above: its upper edge
	return _side(list, from, under)
