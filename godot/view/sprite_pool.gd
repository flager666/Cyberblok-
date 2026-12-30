class_name SpritePool
extends MultiMeshInstance3D
## Hundreds of the same small mesh in one draw call: call `put` for each, then `commit`.

const FLOATS := 16

var _data: PackedFloat32Array
var _count := 0
var _max := 0


func _init(mesh: Mesh, material: Material, limit: int) -> void:
	_max = limit
	_data.resize(limit * FLOATS)
	multimesh = MultiMesh.new()
	multimesh.transform_format = MultiMesh.TRANSFORM_3D
	multimesh.use_colors = true
	multimesh.mesh = mesh
	multimesh.instance_count = limit
	multimesh.visible_instance_count = 0
	material_override = material
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	custom_aabb = AABB(Vector3(-80, -20, -120), Vector3(160, 60, 200))


## A mesh turned by `yaw` and stretched by `size`.
func put(at: Vector3, yaw: float, size: Vector3, color: Color) -> void:
	if _count >= _max:
		return
	var s := sin(yaw)
	var c := cos(yaw)
	var i := _count * FLOATS
	_count += 1
	_data[i] = c * size.x
	_data[i + 1] = 0.0
	_data[i + 2] = s * size.z
	_data[i + 3] = at.x
	_data[i + 4] = 0.0
	_data[i + 5] = size.y
	_data[i + 6] = 0.0
	_data[i + 7] = at.y
	_data[i + 8] = -s * size.x
	_data[i + 9] = 0.0
	_data[i + 10] = c * size.z
	_data[i + 11] = at.z
	_data[i + 12] = color.r
	_data[i + 13] = color.g
	_data[i + 14] = color.b
	_data[i + 15] = color.a


func commit() -> void:
	multimesh.visible_instance_count = _count
	if _count > 0:
		multimesh.buffer = _data
	_count = 0
