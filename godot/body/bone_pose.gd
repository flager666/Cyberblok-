class_name BonePose
extends RefCounted
## A skeleton's pose as plain arrays, for code that turns many bones in one frame: rotations against
## the parent (`rot`) and, worked out from them on demand, where every bone is in the world (`at`,
## `turn`). A change is seen in the world only after `refresh()` or `update()`; `show()` hands the
## finished pose to the skeleton.

var skeleton: Skeleton3D
var count := 0
var names: PackedStringArray
var parent: PackedInt32Array
## A bone and everything that hangs on it, parents first
var tree: Array[PackedInt32Array] = []
## The bones `update()` works out; see `follow_only()`
var _followed: PackedInt32Array
var rest_rot: Array[Quaternion] = []
var rest_pos: PackedVector3Array

## Against the parent
var rot: Array[Quaternion] = []
var pos: PackedVector3Array
## In the world
var turn: Array[Quaternion] = []
var at: PackedVector3Array

## Where she stands: her origin on the floor and how she is turned (and tilted)
var origin := Vector3.ZERO
var facing := Quaternion.IDENTITY
## Size of the model, and where the skeleton is from her origin
var size := 1.0
var _stand := Vector3.ZERO
var _lie := Quaternion.IDENTITY


## `person`: the scene of the model; the skeleton is somewhere in it.
func _init(person: Node3D) -> void:
	skeleton = person.find_children("*", "Skeleton3D", true, false)[0]
	var to := Transform3D.IDENTITY
	var n: Node3D = skeleton
	while n != person:
		to = n.transform * to
		n = n.get_parent()
	size = to.basis.get_scale().x
	_stand = to.origin
	_lie = to.basis.get_rotation_quaternion()
	count = skeleton.get_bone_count()
	for i: int in count:
		names.append(skeleton.get_bone_name(i))
		parent.append(skeleton.get_bone_parent(i))
		var rest := skeleton.get_bone_rest(i)
		rest_rot.append(rest.basis.get_rotation_quaternion())
		rest_pos.append(rest.origin)
		tree.append(PackedInt32Array([i]))
		var p := parent[i]
		while p >= 0:
			tree[p].append(i)
			p = parent[p]
	rot = rest_rot.duplicate()
	turn = rest_rot.duplicate()
	pos = rest_pos.duplicate()
	at = rest_pos.duplicate()
	_followed = PackedInt32Array(range(count))
	update_all()


func find(bone: String) -> int:
	return names.find(bone)


## From now on only these (and what they hang on) are worked out in the world, to save time; the
## others still follow on screen.
func follow_only(wanted: PackedInt32Array) -> void:
	var bones := PackedInt32Array()
	for i: int in count:
		if Array(tree[i]).any(func(b: int) -> bool: return wanted.has(b)):
			bones.append(i)
	_followed = bones
	for i: int in count:
		var left := PackedInt32Array()
		for b: int in tree[i]:
			if b == i or bones.has(b):
				left.append(b)
		tree[i] = left


func to_rest() -> void:
	rot = rest_rot.duplicate()
	pos = rest_pos.duplicate()


## The world turn of what a bone hangs on.
func above(bone: int) -> Quaternion:
	var p := parent[bone]
	return turn[p] if p >= 0 else facing * _lie


## Where one bone is, its parent being right.
func refresh(bone: int) -> void:
	var p := parent[bone]
	if p >= 0:
		var q := turn[p]
		turn[bone] = q * rot[bone]
		at[bone] = at[p] + q * (pos[bone] * size)
	else:
		var q := facing * _lie
		turn[bone] = q * rot[bone]
		at[bone] = origin + facing * _stand + q * (pos[bone] * size)


## The same for a bone and all that hangs on it.
func update(bone: int) -> void:
	refresh(bone)
	var bones := tree[bone]
	for k: int in range(1, bones.size()):
		var i := bones[k]
		var p := parent[i]
		var q := turn[p]
		turn[i] = q * rot[i]
		at[i] = at[p] + q * (pos[i] * size)


func update_all() -> void:
	for i: int in _followed:
		refresh(i)


## Turns a bone (and what hangs on it) by a rotation of the world.
func turn_bone(bone: int, by: Quaternion) -> void:
	var p := parent[bone]
	var q := turn[p] if p >= 0 else facing * _lie
	rot[bone] = (q.inverse() * by * q * rot[bone]).normalized()


## Moves a bone by so much in the world.
func shift(bone: int, by: Vector3) -> void:
	pos[bone] += above(bone).inverse() * by / size


## Seen from her: her origin at zero, she looks ahead (+Z).
func from_her(point: Vector3) -> Vector3:
	return facing.inverse() * (point - origin)


func show() -> void:
	for i: int in count:
		skeleton.set_bone_pose_rotation(i, rot[i])
		if pos[i] != rest_pos[i] or skeleton.get_bone_pose_position(i) != pos[i]:
			skeleton.set_bone_pose_position(i, pos[i])
