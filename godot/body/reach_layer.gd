class_name ReachLayer
extends RefCounted
## Fagatka's hand on a thing of the world: the trunk leans and turns as far as it has to, the shoulder
## follows, the arm bends to where the hand belongs and the fingers take the shape of what they do.
## Also carries her posture (stoop, shrug, arms close or wide). Runs on top of any pose.

## Which way the upper arm and the forearm point: out from the body, up, ahead
const GUARD: Array[Vector3] = [Vector3(0.14, -1, -0.04), Vector3(-0.3, -0.5, 0.82)]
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

## What her arms must not go into: the hips and both thighs, each round a line between two joints. So
## wide to the side of it, so much narrower from half way on (for the whole length), and so far from it
## to the front and the back there is nothing any more (share of her height; taken from the mesh, clothes
## included)
const HIPS := Vector3(0.108, 0.03, 0.12)
const THIGH := Vector3(0.055, 0, 0.077)
## How thick the forearm is so far along from the elbow to the wrist, the sleeve pressed in, then the
## palm, the thumb and its ball
const FOREARM: Array[Vector2] = [Vector2(0.15, 0.024), Vector2(0.45, 0.026), Vector2(0.75, 0.023), Vector2(1, 0.024)]
const HAND_THICK := 0.017
const THUMB_THICK := 0.011
const BALL_THICK := 0.02
## How fast she gives her arms to a gesture, and takes them back (1/s)
const CLEAR_RATE := 7.0
## So much of its last bone but one a finger goes on past its last joint
const PAST_LAST := 0.8
## The arm starts to give way so far off already (share of her height)
const SOFT := 0.01
## Nothing as close below the shoulder as this can be got out of the way by turning the arm (share of her height)
const LEVER := 0.1
## So far the palm turns to her to get the thumb out of the way
const ROLL_MAX := deg_to_rad(80)
## And the fingers close round her so much on the way (1: as round a handle)
const WRAP := 0.6
## From her shoulders to her hips it is this share of her height
const TRUNK := 0.27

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

## Her hips and thighs as they are this frame, seen from one arm.
class Trunk:
	var tall: float
	var shoulder: Vector3
	## To the arm's side, and up from the hips
	var out: Vector3
	var up: Vector3
	var from: Array[Vector3]
	var lines: Array[Vector3]

	## How much further out the point belongs.
	func missing(p: Vector3, thick: float) -> float:
		var most := 0.0
		for j: int in 3:
			var size := HIPS if j == 0 else THIGH
			# Seen from the side: how far from the line, and where on it
			var line := lines[j]
			var flat := line - out * line.dot(out)
			var off := p - from[j]
			var sideways := off.dot(out)
			off -= out * sideways
			var k := clampf(off.dot(flat) / maxf(1e-6, flat.length_squared()), 0, 1)
			var near := 1.0 - (off - flat * k).length_squared() / pow((size.z + thick) * tall, 2)
			if near <= 0.0:
				continue
			var wide := size.x - size.y * maxf(0, k - 0.5) + thick
			var lacks := k * line.dot(out) + wide * tall * near * (1.5 - near / 2.0) - sideways + SOFT * tall
			if lacks <= 0.0:
				continue
			var soft := 4.0 * SOFT * tall
			# Where the body ends in front and behind this comes to nothing gradually
			most = maxf(most, (lacks * lacks / soft if lacks < soft / 2.0 else lacks - soft / 4.0) * smoothstep(0, 1, near * 4.0))
		return most

var _pose: BonePose
var _rig: Rig
var _left: Arm
var _right: Arm
## Her height (tiles)
var _size: float
## How much her arms keep clear of her body (0..1)
var _clear := 1.0
var _lean := 0.0
var _twist := 0.0


## Call while the pose is at rest and she looks along +Z.
func _init(pose: BonePose, rig: Rig) -> void:
	_pose = pose
	_rig = rig
	_left = _read_arm(1, rig.left)
	_right = _read_arm(-1, rig.right)
	_size = (pose.at[rig.left.upper].y - pose.at[rig.left.thigh].y) / TRUNK


## The finger bones that have to be right in the pose's world.
func fingers_watched() -> PackedInt32Array:
	var all := PackedInt32Array()
	for arm: Arm in [_left, _right]:
		for chain: PackedInt32Array in [arm.bones.fingers[1], arm.bones.thumb]:
			all.append_array(chain)
	return all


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


## `yaw`: where she faces. The pose's world must be right. `gesturing`: a clip has her arms, and she
## may well lay a hand on herself in it.
func apply(dt: float, yaw: float, reaches: Array[BodyWish.Reach], posture: BodyWish.Posture, gesturing := false) -> void:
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
	_clear += ((0.0 if gesturing else 1.0) - _clear) * (1.0 - exp(-CLEAR_RATE * dt))
	for arm: Arm in [_left, _right]:
		var most := 0.0
		for r: BodyWish.Reach in reaches:
			if r.side == arm.side:
				most = maxf(most, clampf(r.weight, 0, 1))
		# A hand that lets go of something comes to it gently
		_keep_clear(arm, _clear * (1.0 - most) ** 2)


## Keeps a forearm and a hand out of her hips and thighs: the arm swings out from the shoulder, and a
## hand whose fingers point into her lies down along her instead of pushing the whole arm away.
func _keep_clear(arm: Arm, share: float) -> void:
	if share <= 0.0:
		return
	var at := _pose.at
	var bones := arm.bones
	var body := Trunk.new()
	var left := at[_rig.left.thigh]
	var right := at[_rig.right.thigh]
	var middle := (left + right) * 0.5
	var waist := at[_rig.spine[mini(1, _rig.spine.size() - 1)]]
	body.tall = _size
	body.shoulder = at[bones.upper]
	var out := (left - right).normalized() * arm.side
	body.out = out
	var up := waist - middle
	body.up = (up - out * up.dot(out)).normalized()
	body.from = [middle, left, right]
	body.lines = [waist - middle, at[_rig.left.calf] - left, at[_rig.right.calf] - right]
	var elbow := at[bones.fore]
	var wrist := at[bones.hand]
	var points := PackedVector3Array()
	var thick := PackedFloat64Array()
	for k: Vector2 in FOREARM:
		points.append(elbow.lerp(wrist, k.x))
		thick.append(k.y)
	_swing_out(arm, body, points, thick, share)

	var tip := _tip(bones.fingers[1])
	var fingers := tip - _pose.at[bones.hand]
	var long := fingers.length()
	fingers /= long
	var inwards := -fingers.dot(out)
	if inwards > 0.0:
		var angle := minf(asin(minf(1, inwards)), atan2(body.missing(tip, HAND_THICK), long * sqrt(maxf(0.05, 1.0 - inwards * inwards))))
		if angle > 1e-5:
			var turn := Quaternion(fingers.cross(out).normalized(), angle * share)
			_pose.turn_bone(bones.hand, turn)
			fingers = turn * fingers
			_pose.update(bones.hand)
	# A thumb that points into her: the palm turns to her, half of it from the elbow
	var thumb := _tip(bones.thumb)
	var lacks := body.missing(thumb, THUMB_THICK)
	if lacks > 0.0:
		var inner := fingers * out.dot(fingers) - out
		var slant := inner.length()
		inner = inner.normalized()
		var over := (fingers.cross(out) * arm.side).normalized()
		var stands := thumb - _pose.at[bones.hand]
		var a := stands.dot(inner)
		var b := stands.dot(over)
		var reach := maxf(1e-6, Vector2(a, b).length())
		var wanted := acos(clampf(a / reach - lacks / (reach * maxf(0.2, slant)), -1, 1))
		var roll := clampf(wanted - atan2(b, a), 0, ROLL_MAX) * smoothstep(0, 1, lacks / (2.0 * SOFT * _size)) * smoothstep(0, 1, (slant - 0.2) / 0.5) * share
		var held := Quaternion(inner.cross(over).normalized(), roll) * _pose.turn[bones.hand]
		_pose.turn_bone(bones.fore, Quaternion((_pose.at[bones.hand] - _pose.at[bones.fore]).normalized(), -arm.side * roll * FOREARM_TWIST))
		_pose.refresh(bones.fore)
		_pose.rot[bones.hand] = (_pose.turn[bones.fore].inverse() * held).normalized()
		var turns: Array[Quaternion] = arm.shapes[&"grip"].turns
		for i: int in arm.fingers.size():
			var f := arm.fingers[i]
			_pose.rot[f] = _pose.rot[f].slerp(turns[i], WRAP * roll / ROLL_MAX)
		_pose.update(bones.fore)
	at = _pose.at
	points = [at[bones.fingers[1][0]], _tip(bones.fingers[1]), _tip(bones.thumb), at[bones.thumb[0]], at[bones.thumb[1]]]
	_swing_out(arm, body, points, [HAND_THICK, HAND_THICK, THUMB_THICK, BALL_THICK, BALL_THICK], share)


## Turns the arm out from the shoulder until none of these is inside her.
func _swing_out(arm: Arm, body: Trunk, points: PackedVector3Array, thick: PackedFloat64Array, share: float) -> void:
	var angle := 0.0
	for i: int in points.size():
		var drop := (body.shoulder - points[i]).dot(body.up)
		if drop > 0.0:
			angle = maxf(angle, atan2(body.missing(points[i], thick[i]), maxf(drop, LEVER * _size)))
	if angle < 1e-5:
		return
	_pose.turn_bone(arm.bones.upper, Quaternion(body.out.cross(body.up).normalized(), angle * share))
	_pose.update(arm.bones.upper)


## The last bone of a finger ends before its tip.
func _tip(chain: PackedInt32Array) -> Vector3:
	var end := _pose.at[chain[-1]]
	return end + (end - _pose.at[chain[-2]]) * PAST_LAST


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
