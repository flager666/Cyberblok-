class_name MechRig
extends RefCounted
## Poses WITEK-OMEGA's skeleton. The bones carry arbitrary axes of their own, so every move is a turn
## about an axis of the model itself (X the mech's left, Y up, Z forward), converted to the bone's
## parent. Each frame: `reset`, layer the turns of a Pose with `apply`, place the hips, then the legs.


## Layered pose, angles in radians: positive swings move a limb forward, towards the player.
class Pose:
	const FIELDS: Array[StringName] = [&"lean", &"twist", &"crouch", &"arm_l", &"arm_r", &"arm_out", &"elbow",
			&"head_yaw", &"head_pitch", &"recoil", &"flinch"]
	## sideways bend of the spine towards the mech's left
	var lean := 0.0
	var twist := 0.0
	## 0..1 back hunched
	var crouch := 0.0
	var arm_l := 0.0
	var arm_r := 0.0
	## arms raised out to the sides
	var arm_out := 0.0
	var elbow := 0.0
	var head_yaw := 0.0
	## + chin down
	var head_pitch := 0.0
	## 0..1 the cannon's kick
	var recoil := 0.0
	## −1..1, the sign picks the side
	var flinch := 0.0

	func ease_to(target: Pose, share: float) -> void:
		for f in FIELDS:
			set(f, lerpf(get(f), target.get(f), share))


var skeleton: Skeleton3D
## each bone's parent in the resting model: model axis → parent axis
var _parent_turn: Dictionary[StringName, Quaternion] = {}


func _init(s: Skeleton3D) -> void:
	skeleton = s
	for i in s.get_bone_count():
		var parent := s.get_bone_parent(i)
		_parent_turn[s.get_bone_name(i)] = s.get_bone_global_rest(parent).basis.get_rotation_quaternion().inverse() if parent >= 0 else Quaternion.IDENTITY


func reset() -> void:
	skeleton.reset_bone_poses()


func rest(bone: StringName) -> Transform3D:
	return skeleton.get_bone_global_rest(skeleton.find_bone(bone))


func pose(bone: StringName) -> Transform3D:
	return skeleton.get_bone_global_pose(skeleton.find_bone(bone))


## Turns a bone about an axis of the model, on top of the pose it has now.
func turn(bone: StringName, axis: Vector3, angle: float) -> void:
	if absf(angle) < 1e-6:
		return
	var i := skeleton.find_bone(bone)
	var q := Quaternion((_parent_turn[bone] * axis).normalized(), angle)
	skeleton.set_bone_pose_rotation(i, (q * skeleton.get_bone_pose_rotation(i)).normalized())


## Everything above the hips; `share` 0..1 fades the whole pose in.
func apply(p: Pose, share := 1.0) -> void:
	var c := p.crouch * share
	var lean := p.lean * share
	var twist := p.twist * share
	var recoil := p.recoil * share
	var flinch := p.flinch * share
	turn(&"Waist", Vector3.RIGHT, c * 0.35 - recoil * 0.12 - absf(flinch) * 0.15)
	turn(&"Waist", Vector3.BACK, -lean * 0.5 + flinch * 0.12)
	turn(&"Spine01", Vector3.BACK, -lean * 0.5)
	turn(&"Spine01", Vector3.UP, twist * 0.6)
	turn(&"Spine02", Vector3.UP, twist * 0.4)
	turn(&"Spine02", Vector3.RIGHT, c * 0.2 - recoil * 0.25)
	turn(&"L_Upperarm", Vector3.RIGHT, -p.arm_l * share)
	turn(&"R_Upperarm", Vector3.RIGHT, -p.arm_r * share)
	turn(&"L_Upperarm", Vector3.BACK, p.arm_out * share)
	turn(&"R_Upperarm", Vector3.BACK, -p.arm_out * share)
	turn(&"L_Forearm", Vector3.RIGHT, -p.elbow * share)
	turn(&"R_Forearm", Vector3.RIGHT, -p.elbow * share)
	turn(&"R_Clavicle", Vector3.RIGHT, recoil * 0.35)
	turn(&"Head", Vector3.UP, p.head_yaw * share)
	turn(&"Head", Vector3.RIGHT, p.head_pitch * share + c * 0.15)


## Moves a bone (the hips: the whole body over the planted feet) by `offset` from its rest place.
func shift(bone: StringName, offset: Vector3) -> void:
	var i := skeleton.find_bone(bone)
	var parent := skeleton.get_bone_global_pose(skeleton.get_bone_parent(i))
	skeleton.set_bone_pose_position(i, parent.affine_inverse() * (skeleton.get_bone_global_rest(i).origin + offset))


## Turns a bone by a rotation given in the model's space, about its own pivot.
func _swing(i: int, from: Vector3, to: Vector3) -> void:
	var parent := skeleton.get_bone_global_pose(skeleton.get_bone_parent(i)).basis.get_rotation_quaternion()
	var q := parent.inverse() * Quaternion(from.normalized(), to.normalized()) * parent
	skeleton.set_bone_pose_rotation(i, (q * skeleton.get_bone_pose_rotation(i)).normalized())


## Bends one leg (`side` "L" or "R") so that the ankle reaches `target`, the knee pointing along
## `pole`, the foot flat but for `pitch` (toes down). `share` below 1 eases it out of the rest pose.
func place_leg(side: String, target: Vector3, pole: Vector3, pitch: float, share := 1.0) -> void:
	var thigh := skeleton.find_bone(side + "_Thigh")
	var calf := skeleton.find_bone(side + "_Calf")
	var foot := skeleton.find_bone(side + "_Foot")
	var hip := skeleton.get_bone_global_pose(thigh).origin
	var knee := skeleton.get_bone_global_pose(calf).origin
	var ankle := skeleton.get_bone_global_pose(foot).origin
	var a := hip.distance_to(knee)
	var b := knee.distance_to(ankle)
	var want := target - hip
	var d := clampf(want.length(), absf(a - b) + 1e-4, (a + b) * 0.9995)
	var way := want.normalized()
	# the knee: in the plane of the hip, the target and the pole, a thigh away from the hip
	var cos_a := clampf((a * a + d * d - b * b) / (2 * a * d), -1, 1)
	var out := (pole - way * pole.dot(way)).normalized()
	_swing(thigh, knee - hip, way * a * cos_a + out * a * sqrt(1.0 - cos_a * cos_a))
	knee = skeleton.get_bone_global_pose(calf).origin
	ankle = skeleton.get_bone_global_pose(foot).origin
	_swing(calf, ankle - knee, hip + way * d - knee)
	var flat := Quaternion(Vector3.RIGHT, pitch) * skeleton.get_bone_global_rest(foot).basis.get_rotation_quaternion()
	var under := skeleton.get_bone_global_pose(calf).basis.get_rotation_quaternion()
	skeleton.set_bone_pose_rotation(foot, (under.inverse() * flat).normalized())
	if share < 1:
		for i: int in [thigh, calf, foot]:
			skeleton.set_bone_pose_rotation(i, skeleton.get_bone_rest(i).basis.get_rotation_quaternion().slerp(skeleton.get_bone_pose_rotation(i), share))
