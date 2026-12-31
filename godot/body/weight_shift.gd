class_name WeightShift
extends RefCounted
## Nobody stands on the same leg for long: every now and then she moves her weight over to the other
## one and back. The other side is the standing clip seen in a mirror that stands between her feet.

## Seconds on one leg: the first time after she has come to a stand, and then
const FIRST := [4.0, 6.5]
const NEXT := [7.0, 13.0]
## In a conversation she keeps still for longer
const CALM := 1.7
const HIPS_RATE := 4.6
const TRUNK_RATE := 3.9
## What is left of it runs out this fast once something else moves her
const LET_GO := 11.0
## Both knees give a little half way (leg lengths)
const DIP := 0.013
## How much of the way from one foot to the other the hips also go forwards or back
const FORE := 0.7

var _pose: BonePose
var _root: int
var _leg: float
var _bones: PackedInt32Array
## For each bone of the pose: the one on her other side, whether it is above the legs, how it is at rest
var _twin: PackedInt32Array
var _is_trunk: PackedByteArray
var _rest: Array[Quaternion]
var _left: Array[Quaternion]
var _hips := Eased.new(HIPS_RATE)
var _trunk := Eased.new(TRUNK_RATE)
var _side := 0
var _wait := 0.0
var _count := 0
var _stood := false
var _ending := Eased.new(LET_GO)
var _off := Vector3.ZERO


## Call while the pose is at rest.
func _init(pose: BonePose, root: int, legs: Array[int], leg: float) -> void:
	_pose = pose
	_root = root
	_leg = leg
	_bones = pose.tree[root].duplicate()
	_rest = pose.turn.duplicate()
	_left = pose.turn.duplicate()
	for i: int in pose.count:
		var n := pose.names[i]
		var twin := pose.find("R_" + n.substr(2) if n.begins_with("L_") else "L_" + n.substr(2) if n.begins_with("R_") else n)
		_twin.append(twin if twin >= 0 else i)
		_is_trunk.append(int(i != root and not pose.tree[legs[0]].has(i) and not pose.tree[legs[1]].has(i)))


## How far her weight is over from where the clip has it (0..1).
func over() -> float:
	return _hips.value


func reset() -> void:
	_side = 0
	_stood = false
	_hips.reset()
	_trunk.reset()
	_ending.reset()


## `stands`: nothing but the standing clip moves her; `left`, `right`: the balls of her feet (world);
## `calm`: somebody talks to her. Returns whether it moved her.
func apply(dt: float, stands: bool, left: Vector3, right: Vector3, calm: bool) -> bool:
	if stands:
		if not _stood:
			_wait = _between(FIRST)
		_wait -= dt / CALM if calm else dt
		if _wait <= 0.0:
			_side = 1 - _side
			_wait = _between(NEXT)
		_hips.to(_side, dt)
		_trunk.to(_side, dt)
	elif _stood and _hips.value > 1e-3:
		# What she still has of the other side runs out on top of the pose that takes over
		reset()
		_ending.reset(1)
	_stood = stands
	if _hips.value > 1e-3:
		_mirror(left, right)
	elif _ending.to(0, dt) > 1e-3:
		for b: int in _bones:
			_pose.rot[b] = (Quaternion.IDENTITY.slerp(_left[b], _ending.value) * _pose.rot[b]).normalized()
		_move_hips(_ending.value)
	else:
		return false
	return true


## Never quite the same time, and always the same row of times.
func _between(span: Array) -> float:
	_count += 1
	var x := sin(_count * 12.9898) * 43758.5453
	return span[0] + (span[1] - span[0]) * (x - floorf(x))


func _mirror(left: Vector3, right: Vector3) -> void:
	# Where everything points, seen from her
	var rot := _pose.rot
	var parent := _pose.parent
	var base := _pose.facing.inverse() * _pose.above(_root)
	var world: Array[Quaternion] = []
	world.resize(_pose.count)
	for b: int in _bones:
		world[b] = (base if b == _root else world[parent[b]]) * rot[b]
	var mirrored: Array[Quaternion] = []
	mirrored.resize(_pose.count)
	var by := _hips.value
	var trunk := _trunk.value
	for b: int in _bones:
		var twin := _twin[b]
		var q := world[twin] * _rest[twin].inverse()
		mirrored[b] = (Quaternion(q.x, -q.y, -q.z, q.w) * _rest[b]).normalized()
	for b: int in _bones:
		var was := rot[b]
		var other := ((base if b == _root else mirrored[parent[b]]).inverse() * mirrored[b]).normalized()
		rot[b] = was.slerp(other, trunk if _is_trunk[b] else by)
		_left[b] = (rot[b] * was.inverse()).normalized()
	# The mirror stands between her feet, wherever they are
	var l := _pose.from_her(left)
	var r := _pose.from_her(right)
	var at := _pose.from_her(_pose.at[_root])
	var fore := l.z - r.z if absf(at.x - r.x) < absf(at.x - l.x) else r.z - l.z
	_off = Vector3((l.x + r.x - 2.0 * at.x) * by, -DIP * _leg * 4.0 * by * (1.0 - by), fore * FORE * by)
	_move_hips(1)


func _move_hips(by: float) -> void:
	_pose.shift(_root, _pose.facing * (_off * by))
	_pose.update(_root)
