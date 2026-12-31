class_name ReachLayer
extends RefCounted
## Fagatka's hand on a thing of the world: the trunk leans and turns as far as it has to, the shoulder
## follows, the arm bends to where the hand belongs and the fingers take the shape of what they do.
## Also carries her posture (stoop, shrug, arms close or wide). Runs on top of any pose.

## Which way the upper arm and the forearm point: out from the body, up, ahead
const GUARD: Array[Vector3] = [Vector3(0.14, -1, -0.1), Vector3(-0.16, -0.62, 0.77)]
const WIDE: Array[Vector3] = [Vector3(0.72, -0.68, 0.06), Vector3(0.5, -0.55, 0.6)]
## The arm bends to reach; closer to straight than this the trunk helps instead
const COMFORT := 0.9
const STRAIGHT := 0.985
const LEAN_MAX := PI / 6
const TWIST := deg_to_rad(13)
const TRUNK_RATE := 13.0
## How much of the way to the thing the shoulder turns, and how far at most
const SHOULDER_SHARE := 0.16
const SHOULDER_MAX := deg_to_rad(13)
## The hand swings out a little on its way (tiles)
const BULGE := 0.035
## Share of a turn of the hand that the forearm takes
const FOREARM_TWIST := 0.5
## Bend of the finger joints in degrees, knuckle first: index, the others, thumb
const SHAPES := {
	&"press": [Vector3(4, 6, 4), Vector3(48, 62, 40), Vector3(18, 16, 10)],
	&"grip": [Vector3(38, 50, 28), Vector3(44, 54, 30), Vector3(22, 14, 8)],
	&"flat": [Vector3(2, 5, 4), Vector3(4, 6, 5), Vector3(0, 0, 0)],
}

class Shape:
	## Rotations of the finger bones against their parents
	var turns: Array[Quaternion] = []
	## From the wrist to what touches the thing, as the hand is at rest
	var contact: Vector3

class Arm:
	## 1 left, -1 right
	var side: int
	var bones: Rig.Half
	var fingers: PackedInt32Array
	## The hand's turn at rest (she looks along +Z), and its axes there
	var rest: Quaternion
	var axes: Basis
	var shapes := {}

var _pose: BonePose
var _rig: Rig
var _left: Arm
var _right: Arm
var _lean := 0.0
var _twist := 0.0


## Call while the pose is at rest and she looks along +Z.
func _init(pose: BonePose, rig: Rig) -> void:
	_pose = pose
	_rig = rig
	_left = _read_arm(1, rig.left)
	_right = _read_arm(-1, rig.right)


func _read_arm(side: int, s: Rig.Half) -> Arm:
	var arm := Arm.new()
	arm.side = side
	arm.bones = s
	var at := _pose.at
	var index := s.fingers[0]
	var finger := (at[index[0]] - at[s.hand]).normalized()
	var across := at[index[0]] - at[s.fingers[3][0]]
	across = (across - finger * across.dot(finger)).normalized()
	var cross := finger.cross(across)
	var palm := cross * side
	var unit := at[s.hand].distance_to(at[index[0]])
	arm.rest = _pose.turn[s.hand]
	arm.axes = Basis(finger, across, cross).inverse()

	# The shapes, tried on the hand at rest
	var chains: Array[PackedInt32Array] = s.fingers.duplicate()
	chains.append(s.thumb)
	var own: Array[Quaternion] = _pose.rot.duplicate()
	for chain: PackedInt32Array in chains:
		arm.fingers.append_array(chain)
	for grip: StringName in SHAPES:
		var shape := Shape.new()
		for c: int in chains.size():
			var bend: Vector3 = SHAPES[grip][0 if c == 0 else 2 if c == 4 else 1]
			var axis := finger * side if c == 4 else across * -side
			for i: int in chains[c].size():
				var b := chains[c][i]
				var above := _pose.above(b)
				shape.turns.append((above.inverse() * Quaternion(axis, deg_to_rad(bend[i])) * above * own[b]).normalized())
		for i: int in arm.fingers.size():
			_pose.rot[arm.fingers[i]] = shape.turns[i]
		_pose.update(s.hand)
		at = _pose.at
		var from := at[s.hand]
		if grip == &"press":
			shape.contact = at[index[2]] - from + (at[index[2]] - at[index[1]]) * 0.85
		else:
			var knuckles := Vector3.ZERO
			for c: int in 4:
				knuckles += (at[s.fingers[c][0]] - from) / 4.0
			shape.contact = knuckles + (finger * 0.12 + palm * 0.32 if grip == &"grip" else palm * 0.2) * unit
		for b: int in arm.fingers:
			_pose.rot[b] = own[b]
		_pose.update(s.hand)
		at = _pose.at
		arm.shapes[grip] = shape
	return arm


func _arm(side: int) -> Arm:
	return _left if side == 1 else _right


## Tells the bend where the wrist belongs, and how far from the shoulder it may be without a stretch.
func aim(bend: BodyWish.Bend, reach: BodyWish.Reach, yaw: float) -> void:
	var arm := _arm(reach.side)
	bend.wrist = _hand_goal(arm, reach, yaw).origin
	bend.arm = COMFORT * _length(arm)


## Where the part of the hand is that touches things (world).
func contact(side: int, grip: StringName) -> Vector3:
	var arm := _arm(side)
	var hand := arm.bones.hand
	return _pose.at[hand] + _pose.turn[hand] * (arm.rest.inverse() * arm.shapes[grip].contact)


## `yaw`: where she faces. The pose's world must be right.
func apply(dt: float, yaw: float, reaches: Array[BodyWish.Reach], posture: BodyWish.Posture) -> void:
	var lean := 0.0
	var twist := 0.0
	var goals: Array[Transform3D] = []
	for r: BodyWish.Reach in reaches:
		if r.weight <= 0.0:
			goals.append(Transform3D())
			continue
		var w := minf(1, r.weight)
		var arm := _arm(r.side)
		var goal := _hand_goal(arm, r, yaw)
		goals.append(goal)
		if not r.pole:
			lean = maxf(lean, _needed_lean(arm, goal.origin, yaw) * w)
			twist -= r.side * TWIST * w
	var follow := 1.0 - exp(-TRUNK_RATE * dt)
	_lean += (lean - _lean) * follow
	_twist += (twist - _twist) * follow
	if posture:
		_lean_trunk(yaw, _lean + posture.stoop, _twist + posture.turn, posture.tilt, posture.nod)
		if absf(posture.shrug) > 1e-3:
			_raise_shoulders(yaw, posture.shrug)
		if posture.guard:
			_hold_arms(yaw + posture.turn, GUARD, posture.guard)
		if posture.wide:
			_hold_arms(yaw + posture.turn, WIDE, posture.wide)
	else:
		_lean_trunk(yaw, _lean, _twist, 0, 0)
	for i: int in reaches.size():
		if reaches[i].weight > 0.0:
			_move_arm(_arm(reaches[i].side), reaches[i].grip, goals[i], minf(1, reaches[i].weight), yaw)


## Both shoulders up; the arms hang from them as before.
func _raise_shoulders(yaw: float, by: float) -> void:
	var forward := Vector3(sin(yaw), 0, cos(yaw))
	for arm: Arm in [_left, _right]:
		_pose.turn_bone(arm.bones.clavicle, Quaternion(forward, by * arm.side))
		_pose.refresh(arm.bones.clavicle)
		_pose.turn_bone(arm.bones.upper, Quaternion(forward, -by * arm.side))
		_pose.update(arm.bones.clavicle)


## Takes both arms part of the way to a pose of their own; so far their swing gets smaller.
func _hold_arms(yaw: float, ways: Array[Vector3], by: float) -> void:
	var ahead := Vector3(sin(yaw), 0, cos(yaw))
	var w := minf(1, by)
	for arm: Arm in [_left, _right]:
		var out := Vector3(cos(yaw), 0, -sin(yaw)) * arm.side
		var chain := [arm.bones.upper, arm.bones.fore, arm.bones.hand]
		for i: int in 2:
			var now := (_pose.at[chain[i + 1]] - _pose.at[chain[i]]).normalized()
			var to := (Vector3(0, ways[i].y, 0) + out * ways[i].x + ahead * ways[i].z).normalized()
			_pose.turn_bone(chain[i], Quaternion(now, (to * w + now * (1.0 - w)).normalized()))
			_pose.update(chain[i])


## Wrist (origin) and hand (basis) as they are when the hand touches the thing.
func _hand_goal(arm: Arm, r: BodyWish.Reach, yaw: float) -> Transform3D:
	var side := arm.side
	var shoulder := _pose.at[arm.bones.upper]
	# Right below her shoulder there is no way to the thing: then where she faces counts
	var ahead := (Vector3(r.point.x - shoulder.x, 0, r.point.z - shoulder.z) + Vector3(sin(yaw), 0, cos(yaw)) * 0.3).normalized()
	var fingers: Vector3
	var palm := Vector3.DOWN
	var flat := r.grip == &"flat"
	if r.pole:
		fingers = Vector3(sin(yaw), 0.3, cos(yaw))
		palm = Vector3(-cos(yaw), 0, sin(yaw)) * side
	elif r.on_top:
		# From above: the fingers slant down past the thing's edge
		fingers = ahead * (0.95 if flat else 0.62) + Vector3.UP * (-0.3 if flat else -0.78)
	elif flat:
		var known := r.into != Vector3.ZERO
		fingers = Vector3.UP * 0.86 + ahead * (0.0 if known else 0.4)
		palm = r.into if known else ahead
	else:
		fingers = ahead * 0.94 + Vector3.UP * (0.12 if r.grip == &"press" else -0.3)
	fingers = fingers.normalized()
	palm = (palm - fingers * palm.dot(fingers)).normalized()
	var across := palm.cross(fingers) * side
	var by := (Basis(fingers, across, fingers.cross(across)) * arm.axes).orthonormalized().get_rotation_quaternion()
	return Transform3D(Basis(by * arm.rest), r.point - by * arm.shapes[r.grip].contact)


## How far the trunk has to come forward for the arm to get there without stretching.
func _needed_lean(arm: Arm, wrist: Vector3, yaw: float) -> float:
	var base := _pose.at[_rig.spine[0]]
	var shoulder := _pose.at[arm.bones.upper] - base
	var goal := wrist - base
	var reach := COMFORT * _length(arm)
	var axis := Vector3(cos(yaw), 0, -sin(yaw))
	# The spine bends along its length: the shoulder comes as far as with a stiff trunk bent by less
	if shoulder.distance_to(goal) <= reach:
		return 0.0
	var low := 0.0
	var high := LEAN_MAX
	if shoulder.rotated(axis, high * 0.72).distance_to(goal) > reach:
		return high
	for i: int in 10:
		var mid := (low + high) / 2.0
		if shoulder.rotated(axis, mid * 0.72).distance_to(goal) > reach:
			low = mid
		else:
			high = mid
	return high


func _length(arm: Arm) -> float:
	var at := _pose.at
	return at[arm.bones.upper].distance_to(at[arm.bones.fore]) + at[arm.bones.fore].distance_to(at[arm.bones.hand])


## Spine bone by spine bone; the head keeps looking where it did, but for a nod.
func _lean_trunk(yaw: float, lean: float, twist: float, tilt: float, nod: float) -> void:
	if absf(lean) + absf(twist) + absf(tilt) + absf(nod) < 1e-3:
		return
	var spine := _rig.spine
	var looked := _pose.turn[_rig.head]
	var share := 1.0 / spine.size()
	var aside := Vector3(cos(yaw), 0, -sin(yaw))
	var by := Quaternion(Vector3.UP, twist * share) * Quaternion(Vector3(sin(yaw), 0, cos(yaw)), -tilt * share) * Quaternion(aside, lean * share)
	for b: int in spine:
		_pose.turn_bone(b, by)
		_pose.refresh(b)
	# Everything on the last spine bone: neck, both shoulders
	_pose.update(spine[-1])
	var back := (looked * _pose.turn[_rig.head].inverse()).normalized()
	var parts := _rig.neck.size() + 1
	var part := Quaternion(aside, nod / parts) * Quaternion.IDENTITY.slerp(back, 0.85 / parts)
	for b: int in _rig.neck:
		_pose.turn_bone(b, part)
		_pose.update(b)
	_pose.turn_bone(_rig.head, part)
	_pose.update(_rig.head)


func _move_arm(arm: Arm, grip: StringName, to: Transform3D, w: float, yaw: float) -> void:
	var at := _pose.at
	var bones := arm.bones
	var goal := to.origin
	var joint := at[bones.clavicle]
	var turn := Quaternion((at[bones.upper] - joint).normalized(), (goal - joint).normalized())
	var angle := 2.0 * acos(minf(1, absf(turn.w)))
	var share := 0.0 if angle < 1e-4 else minf(SHOULDER_SHARE, SHOULDER_MAX / angle) * w
	_pose.turn_bone(bones.clavicle, Quaternion.IDENTITY.slerp(turn, share))
	_pose.update(bones.clavicle)

	at = _pose.at
	var shoulder := at[bones.upper]
	var elbow := at[bones.fore]
	var hand := at[bones.hand]
	var a := shoulder.distance_to(elbow)
	var b := elbow.distance_to(hand)
	var out := Vector3(cos(yaw), 0, -sin(yaw)) * arm.side
	var line := hand.lerp(goal, w) + out * BULGE * sin(PI * w) - shoulder
	var far := line.length()
	line = line.normalized()
	# Out of reach the arm stretches towards it softly instead of snapping straight
	var most := STRAIGHT * (a + b)
	var free := COMFORT * (a + b) * 1.02
	var d := clampf(far if far <= free else free + (most - free) * (1.0 - exp(-(far - free) / (most - free))), absf(a - b) + 0.02, most)
	# The elbow hangs: down, a bit out and back
	var was := elbow - shoulder
	was -= line * was.dot(line)
	var pole := Vector3.DOWN + out * 0.42 - Vector3(sin(yaw), 0, cos(yaw)) * 0.25
	pole = (pole - line * pole.dot(line)).normalized()
	var hangs := smoothstep(0, 1, w * 1.6)
	if was.length_squared() > 1e-8:
		pole = pole * hangs + was.normalized() * (1.0 - hangs)
	pole = (pole - line * pole.dot(line)).normalized()
	var along := (a * a + d * d - b * b) / (2.0 * d)
	var bent := line * along + pole * sqrt(maxf(0, a * a - along * along))
	_pose.turn_bone(bones.upper, Quaternion((elbow - shoulder).normalized(), bent.normalized()))
	_pose.update(bones.upper)
	at = _pose.at
	elbow = at[bones.fore]
	var bone := (shoulder + line * d - elbow).normalized()
	_pose.turn_bone(bones.fore, Quaternion((at[bones.hand] - elbow).normalized(), bone))
	_pose.update(bones.fore)

	# The hand turns to its place, the forearm takes part of the twist
	var now := _pose.turn[bones.hand].normalized()
	var want := now.slerp(to.basis.get_rotation_quaternion(), smoothstep(0, 1, w * 1.15))
	var by := want * now.inverse()
	if by.w < 0.0:
		by = -by
	var spin := 2.0 * atan2(Vector3(by.x, by.y, by.z).dot(bone), by.w)
	_pose.turn_bone(bones.fore, Quaternion(bone, atan2(sin(spin), cos(spin)) * FOREARM_TWIST))
	_pose.update(bones.fore)
	_pose.rot[bones.hand] = (_pose.turn[bones.fore].inverse() * want).normalized()
	var closed := smoothstep(0, 1, (w - 0.15) / 0.7)
	var turns: Array[Quaternion] = arm.shapes[grip].turns
	for i: int in arm.fingers.size():
		var f := arm.fingers[i]
		_pose.rot[f] = _pose.rot[f].slerp(turns[i], closed)
	_pose.update(bones.hand)
