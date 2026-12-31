class_name HeadLook
extends RefCounted
## Turns a head (and a bit of the neck) to somebody, on top of whatever movement plays, and nods.

const YAW_MOST := deg_to_rad(55)
const PITCH_MOST := deg_to_rad(20)
## Past this the other one stands behind: straining over the shoulder looks broken
const GIVE_UP := deg_to_rad(105)
const NOD_TIME := 1.3
const NOD := [[0.05, 0.0], [0.32, 0.17], [0.58, 0.01], [0.82, 0.11], [1.2, 0.0]]
const NECK := 0.4

var _yaw := 0.0
var _pitch := 0.0
var _nod := INF
## Bones of a skeleton turned the last time: bone → [as the movement had it, as it was left]
var _left := {}


## Yaw and pitch (down is +) from a head to a point within what a neck can do; null when behind.
static func turn_to(head: Vector3, body_yaw: float, target: Vector3) -> Variant:
	var d := target - head
	var flat := Vector2(d.x, d.z).length()
	if flat < 0.05:
		return null
	var yaw := Locomotion.wrapped(atan2(d.x, d.z) - body_yaw)
	if absf(yaw) > GIVE_UP:
		return null
	return Vector2(clampf(yaw, -YAW_MOST, YAW_MOST), clampf(atan2(-d.y, flat), -PITCH_MOST, PITCH_MOST))


static func nod_at(t: float) -> float:
	if t <= NOD[0][0]:
		return NOD[0][1]
	for i: int in range(1, NOD.size()):
		if t <= NOD[i][0]:
			return lerpf(NOD[i - 1][1], NOD[i][1], smoothstep(NOD[i - 1][0], NOD[i][0], t))
	return NOD[-1][1]


func nod() -> void:
	_nod = 0


## The turn of head and neck together, in the world. `target` null: back to the movement.
func _turn(head: Vector3, body_yaw: float, target: Variant, dt: float) -> Quaternion:
	var want := Vector2.ZERO
	if target != null:
		var to: Variant = turn_to(head, body_yaw, target)
		if to != null:
			want = to
	var k := 1.0 - exp(-5.0 * dt)
	_yaw += (want.x - _yaw) * k
	_pitch += (want.y - _pitch) * k
	var down := _pitch
	if _nod < NOD_TIME:
		_nod += dt
		down += nod_at(_nod)
	if absf(_yaw) < 1e-3 and absf(down) < 1e-3:
		return Quaternion.IDENTITY
	return Quaternion(Vector3.UP, _yaw) * Quaternion(Vector3(cos(body_yaw), 0, -sin(body_yaw)), down)


## For Fagatka: her pose of this frame is ready but not shown yet.
func turn_pose(pose: BonePose, head: int, body_yaw: float, target: Variant, dt: float) -> void:
	var by := _turn(pose.at[head], body_yaw, target, dt)
	if by == Quaternion.IDENTITY:
		return
	var neck := pose.parent[head]
	pose.turn_bone(neck, Quaternion.IDENTITY.slerp(by, NECK))
	pose.refresh(neck)
	pose.turn_bone(head, Quaternion.IDENTITY.slerp(by, 1.0 - NECK))
	pose.refresh(head)


## For everybody else: straight on the skeleton, after its movement was put there.
func turn_skeleton(s: Skeleton3D, head: int, body_yaw: float, target: Variant, dt: float) -> void:
	# A movement that did not run in between has left our turn on the bones
	for bone: int in _left:
		if s.get_bone_pose_rotation(bone).is_equal_approx(_left[bone][1]):
			s.set_bone_pose_rotation(bone, _left[bone][0])
	_left.clear()
	var by := _turn(s.global_transform * s.get_bone_global_pose(head).origin, body_yaw, target, dt)
	if by == Quaternion.IDENTITY:
		return
	var neck := s.get_bone_parent(head)
	_turn_bone(s, neck, Quaternion.IDENTITY.slerp(by, NECK))
	_turn_bone(s, head, Quaternion.IDENTITY.slerp(by, 1.0 - NECK))


func _turn_bone(s: Skeleton3D, bone: int, by: Quaternion) -> void:
	var above := (s.global_basis * s.get_bone_global_pose(s.get_bone_parent(bone)).basis).get_rotation_quaternion()
	var was := s.get_bone_pose_rotation(bone)
	var now := (above.inverse() * by * above * was).normalized()
	s.set_bone_pose_rotation(bone, now)
	_left[bone] = [was, now]
