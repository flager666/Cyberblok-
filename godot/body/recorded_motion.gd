class_name RecordedMotion
extends RefCounted
## Fagatka moves the way a recorded actor did. Several times a second the frame is looked up whose
## pose is closest to hers and whose way ahead is closest to where the controls are about to take
## her; the recording plays on from there. It never decides where she goes (`Locomotion` does), it is
## only played as fast as she moves. Runs on top of the clips' pose.

## Seconds between two searches while nothing changes
const SEARCH_EVERY := 0.12
## A search does not leave the recording that plays for less than this gain
const STAY := 0.9
## What a walk costs while she runs
const WRONG_GAIT := 14.0
## The same take again so soon costs this much, less and less over so many seconds
const AGAIN := 1.4
const AGAIN_FOR := 3.0
## Frames this close to the one that plays are the same place in the recording
const SAME_PLACE := 8
## The last frames of a take are no place to start from
const TAIL := 8
## A stride may go round so often; from then on it costs more each time
const LAPS_BEFORE_BORED := 3
const BORED := 0.8
## She rather goes where the recording lasts
const NEAR_END := 1.6
const NEAR_END_FROM := 40.0
## How much slower or faster than recorded a take may play
const RATE_MIN := 0.72
const RATE_MAX := 1.6
const RATE_MAX_TIRED := 2.1
const RATE_MAX_MANNER := 1.05
const RATE_MAX_TURNING := 2.4
## Half-life of the difference to the old pose after a jump, seconds
const BLEND := 0.085
const BLEND_TO_CLIP := 0.16
## How far the body may trail or lead where the controls have her (tiles), and how fast it catches up
const SLACK_MAX := 0.1
const SLACK_BACK := 5.0
## After she stops, the recording settles her for this long before the standing clip takes over
const SETTLE := 0.5
const WALKS := ["walk", "turn", "tired", "sleepy", "bold"]
const MANNERS := ["sleepy", "bold"]
const UNEVEN := 3.0
const NOT_HER_MANNER := 5.0
## Within this much of the speed she wants, and going straight on, her pace is steady
const STEADY := 0.12
const STRAIGHT := 0.4
## A bend sharper than these (rad/s) is not looked for in the recordings: they have none
const BEND_WALKING := 0.7
const BEND_RUNNING := 0.0
## The way of the input keeps turning as it did, but not for ever (seconds)
const GO_ON_TURNING := 0.7
## Input that turns faster than this was not turned but pressed anew (rad/s)
const PRESSED_ANEW := 9.0
## In a bend the shoulder stays this much higher than the hand (tiles)
const SHOULDER_OVER := 0.26
const FEET_RATE := 12.0
## Thrown off balance: how much of it the hips turn with (the legs stay as they are)
const HIPS_SHARE := 0.4


## Where a foot that swings comes down, as recorded.
class Landing:
	## Seconds until it does, and until half of the time it then stands is over
	var lands: float
	var middle: float
	## How much of the swing is over; 1 while it stands
	var progress: float
	## The ball of the foot in the middle of its stance, from the root of that moment
	var ball: Vector3
	## The same from the root as the foot lands, and how much the actor turns between the two
	var place: Vector3
	var turn: float


## The recording has the body; otherwise the clips have it (and the old pose may still fade)
var active := false
## Where the head of the recording points against the body
var head_yaw := 0.0
## The recordings stay out of it, for comparing with the clips alone
var muted := false
## How often a search was made and what it looked at, for measuring
var searches := 0

var _lib := MotionLibrary.get_it()
var _pose: BonePose
var _leg: float
var _ball_height: float
var _hip: int
var _head: int
var _bones: PackedInt32Array
var _rest: Array[Quaternion] = []
var _parent_rest_undone: Array[Quaternion] = []
var _shown: Array[Quaternion] = []
## What is left of the old pose: a rotation vector for each bone, and how it changes
var _off: PackedVector3Array
var _off_speed: PackedVector3Array
var _moving: PackedVector3Array
var _shown_hips: Vector3
var _hips_off: Vector3
var _hips_off_speed: Vector3
var _hips_moving: Vector3
var _begun := false
var _jumped := false
var _blend := BLEND
var _raise := 0.0
var _hips_from: Vector3
var _hips_turn: Quaternion

## Where in the library she is (a fraction of a frame counts), and whether it is seen in a mirror
var _frame := 0.0
var _mirror := false
var _rate := 1.0
var _since_search := 0.0
var _stood_for := SETTLE
var _laps := 0
var _last_go := NAN
var _go_before := NAN
var _go_rate := 0.0
var _last_mode := Locomotion.STAND
var _last_target := 0.0
var _slack := Vector2.ZERO
var _stepped := false
var _since_step := 1.0
var _time := 0.0
var _played_at: PackedFloat64Array
var _feature_pose: PackedFloat32Array
var _turns: Array[Quaternion] = []
var _hips: Vector3
## What throws her, how it turns the bones, and how much of it each one takes
var _thrown: BodyWish.Thrown
var _thrown_turns: Array[Quaternion] = []
var _shares: PackedFloat32Array
## The bend that plays: side, rising, first frame; side 0 for none
var _act_side := 0
var _act_rising := false
var _act_first := 0
var _act_low := 0.0


## Call while the pose is at rest. `leg` and `ball_height` in tiles.
func _init(pose: BonePose, leg: float, ball_height: float) -> void:
	_pose = pose
	_leg = leg
	_ball_height = ball_height
	for n: String in _lib.bones:
		var b := pose.find(n)
		_bones.append(b)
		_rest.append(pose.turn[b])
		_parent_rest_undone.append(pose.above(b).inverse())
		_shown.append(pose.rot[b])
		_turns.append(Quaternion.IDENTITY)
		_thrown_turns.append(Quaternion.IDENTITY)
		var leg_bone := ["Thigh", "Calf", "Foot", "Toe"].any(func(part: String) -> bool: return part in n)
		_shares.append(HIPS_SHARE if _shares.is_empty() else 0.0 if leg_bone else 1.0)
	_hip = _bones[0]
	_head = _lib.bones.find("Head")
	_off.resize(_bones.size())
	_off_speed.resize(_bones.size())
	_moving.resize(_bones.size())
	_feature_pose.resize(28)
	_played_at.resize(_lib.takes.size())
	_played_at.fill(-INF)


## Name of the take that plays, `*` behind it when seen in a mirror; "" when the clips have her.
func playing() -> String:
	return _lib.takes[_lib.take_of[int(_frame)]].name + ("*" if _mirror else "") if active else ""


## True once for every foot that came down.
func consume_step() -> bool:
	var s := _stepped
	_stepped = false
	return s


## `clip_owns_body`: a gesture plays on the whole body. `stance`: the middle between her feet as seen
## from her (left, ahead), for a bend to be balanced over it.
func update(dt: float, wish: BodyWish, clip_owns_body: bool, stance := Vector2.ZERO) -> void:
	if muted:
		return
	if not _begun:
		_set_height()
	if dt <= 0.0:
		return
	var loco := wish.loco
	_watch_input(dt, wish.go)
	_thrown = null if clip_owns_body or wish.bend else wish.thrown
	var rests := loco.mode == Locomotion.STAND and loco.speed < 0.05 and is_nan(wish.go)
	_stood_for = _stood_for + dt if rests else 0.0
	var take: MotionLibrary.Take = null
	if not clip_owns_body and wish.bend:
		take = _lib.find(wish.bend.take)
	var acted := _act_side != 0
	if take:
		_stood_for = SETTLE
	else:
		_act_side = 0
	# The recording keeps her until she has her balance back
	var wants := not clip_owns_body and (take != null or _stood_for < SETTLE or (active and _thrown != null))
	if take:
		active = true
		_perform(dt, take, wish.bend, loco.yaw, stance)
	elif wants != active or (wants and acted):
		active = wants
		if wants:
			_read_pose()
			_slack = Vector2.ZERO
			_rate = 1
			_search(wish, false)
			_jump(BLEND)
		else:
			_jump(BLEND_TO_CLIP)
	elif wants:
		_play(dt, wish)
	_since_step += dt
	_time += dt
	if active:
		_played_at[_lib.take_of[int(_frame)]] = _time
	_show(dt)


## Steering with the camera behind her, the input turns on and on.
func _watch_input(dt: float, go: float) -> void:
	var by := 0.0 if is_nan(go) or is_nan(_go_before) else Locomotion.wrapped(go - _go_before) / dt
	_go_before = go
	if is_nan(go) or absf(by) > PRESSED_ANEW:
		_go_rate = 0
	else:
		_go_rate += (by - _go_rate) * (1.0 - exp(-9.0 * dt))


## How far she will have come (x, y: world directions x and z), turned (z), and the length of the way
## there (w), after each of `times` (seconds, going up), if the controls go on as they do.
func ahead(wish: BodyWish, times: Array) -> PackedVector4Array:
	var s := wish.loco.copy()
	var out := PackedVector4Array()
	var goes := not is_nan(wish.go)
	var w := Locomotion.Wish.new(NAN, wish.target_speed if goes else 0.0, wish.face, wish.quick)
	var far := 0.0
	var x := 0.0
	var z := 0.0
	var t := 0.0
	var turned := 0.0
	for until: float in times:
		while t < until - 1e-6:
			var h := minf(0.05, until - t)
			if goes:
				w.go = wish.go + _go_rate * GO_ON_TURNING * (1.0 - exp(-(t + h) / GO_ON_TURNING))
			var was := s.yaw
			s.step(w, h)
			turned += Locomotion.wrapped(s.yaw - was)
			x += s.vx * h
			z += s.vz * h
			far += s.pace() * h
			t += h
		out.append(Vector4(x, z, turned, far))
	return out


## Where the recording has the foot (0 left, 1 right) stand next, or now; null when the take ends first.
func landing(foot: int) -> Landing:
	if not active:
		return null
	var lib := _lib
	var f := mini(lib.count - 1, int(_frame))
	var k := foot if not _mirror else 1 - foot
	var from := lib.stance[f * 4 + k * 2]
	var to := lib.stance[f * 4 + k * 2 + 1]
	if from < 0:
		return null
	var touch := maxi(f, from)
	var middle := maxi(f, floori((from + to) / 2.0 + 0.5))
	var left := f
	var start := lib.takes[lib.take_of[f]].start
	while left > start and ((lib.down[left - 1] >> k) & 1) == 0:
		left -= 1
	var side := -1.0 if _mirror else 1.0
	var pace := lib.fps * maxf(0.3, _rate)
	var out := Landing.new()
	out.ball = lib.balls[middle * 2 + k] * Vector3(side, 1, 1) * _leg
	var a := lib.root[touch]
	var by := (lib.root[middle] - a) * _leg
	out.turn = (lib.root[middle].z - a.z) * side
	out.place = out.ball.rotated(Vector3.UP, out.turn)
	out.place.x += (by.x * cos(a.z) - by.y * sin(a.z)) * side
	out.place.z += by.x * sin(a.z) + by.y * cos(a.z)
	out.lands = maxf(0, touch - _frame) / pace
	out.middle = maxf(0, middle - _frame) / pace
	out.progress = 1.0 if from <= f else (_frame - left) / maxf(1, from - left)
	return out


## Her legs are not quite the actor's: raises the hips so that the feet that stand are on the floor.
func _set_height() -> void:
	var rot := _pose.rot.duplicate()
	var hips := _pose.pos[_hip]
	# Seen from her to the space the hips' own position is in
	var p := _pose.parent[_hip]
	_hips_turn = (_pose.facing.inverse() * _pose.turn[p]).inverse()
	_hips_from = _pose.from_her(_pose.at[p])
	_shown_hips = hips
	var off := 0.0
	var count := 0
	var toes := [_pose.find("L_ToeBase"), _pose.find("R_ToeBase")]
	for f: int in range(0, _lib.count, 37):
		if _lib.down[f] == 0 or _lib.takes[_lib.take_of[f]].tag == "act":
			continue
		_strike(f)
		_pose.update(_hip)
		for k: int in 2:
			if (_lib.down[f] >> k) & 1:
				off += _pose.at[toes[k]].y - _pose.origin.y - _ball_height
				count += 1
	_raise = -off / count if count > 0 else 0.0
	_pose.rot = rot
	_pose.pos[_hip] = hips


## Puts her as far into a bend as she is, over her own feet.
func _perform(dt: float, take: MotionLibrary.Take, act: BodyWish.Bend, yaw: float, stance: Vector2) -> void:
	var lib := _lib
	# The shoulder that goes down in the recording
	var arm := 0
	var low := take.start
	for f: int in range(take.start, take.end):
		for k: int in 2:
			if lib.shoulders[f * 2 + k].y < lib.shoulders[low * 2 + arm].y:
				low = f
				arm = k
	_mirror = (arm == 0) != (act.side == 1)
	var side := -1.0 if _mirror else 1.0
	# How far the middle between her feet is from the recorded one (left, ahead)
	var off := func(f: int) -> Vector2:
		var m := (lib.balls[f * 2] + lib.balls[f * 2 + 1]) / 2.0 * _leg
		return Vector2(stance.x - m.x * side, stance.y - m.z)
	var wrist := (act.wrist - _pose.origin).rotated(Vector3.UP, -yaw)
	# No deeper than the arm needs it
	var far := func(f: int) -> float:
		var o: Vector2 = off.call(f)
		var s := lib.shoulders[f * 2 + arm] * _leg
		return Vector3(s.x * side + o.x, s.y + _raise, s.z + o.y).distance_to(wrist)
	var there := take.start
	for f: int in range(take.start, low + 1):
		if far.call(there) <= act.arm or lib.shoulders[f * 2 + arm].y * _leg + _raise < wrist.y + SHOULDER_OVER:
			break
		if far.call(f) < far.call(there):
			there = f
	var rising := act.up > 0.0
	var begun := _act_side == act.side and _act_rising == rising
	var first := _act_first if begun else take.start
	if rising and not begun:
		# Up from as low as she got
		var now := lib.shoulders[(int(_frame) if _act_side != 0 else low) * 2 + arm].y
		first = low
		while first < take.end - 2 and lib.shoulders[first * 2 + arm].y < now:
			first += 1
	# While her feet are still on their way it changes with every step how deep that is
	_act_low = _act_low + (there - _act_low) * (1.0 - exp(-FEET_RATE * dt)) if begun else float(there)
	var at := first + (take.end - 1.001 - first) * smoothstep(0, 1, act.up) if rising else first + (_act_low - first) * smoothstep(0, 1, act.down)
	var was := _frame if begun else float(first)
	_rate = maxf(0, at - was) / (dt * lib.fps)
	_frame = at
	var to: Vector2 = off.call(int(at))
	if _act_side != 0:
		# Her feet may still be on their way: the hips follow them softly
		_slack += (to - _slack) * (1.0 - exp(-FEET_RATE * dt))
	else:
		_slack = to
	if not begun:
		# Shown from the frame before, so that what the recording moves is known
		_frame = was
		_jump(BLEND)
	_act_side = act.side
	_act_rising = rising
	_act_first = first


# ---- Choosing ----

func _play(dt: float, wish: BodyWish) -> void:
	var lib := _lib
	var loco := wish.loco
	_follow(dt, wish)
	var before := int(_frame)
	_frame += dt * lib.fps * _rate
	var take := lib.takes[lib.take_of[before]]
	var over := _frame >= take.end - 1
	if over:
		_frame = take.end - 1.001
	# A foot that comes down in the recording makes a sound
	for f: int in range(before + 1, int(_frame) + 1):
		if lib.down[f] & ~lib.down[f - 1] and absf(loco.speed) > 0.3 and _since_step > 0.2:
			_stepped = true
			_since_step = 0
	if take.stride and _frame >= take.start + 2 * take.stride:
		_frame -= take.stride
		_laps += 1

	_since_search += dt
	var turned := is_nan(_last_go) != is_nan(wish.go) if is_nan(_last_go) or is_nan(wish.go) else absf(Locomotion.wrapped(_last_go - wish.go)) > 0.4
	var news := turned or loco.mode != _last_mode or absf(wish.target_speed - _last_target) > 0.4
	if over or (news and _since_search > 0.05) or _since_search >= SEARCH_EVERY:
		if _search(wish, not over):
			_jump(BLEND)


## Plays the recording as fast as she moves; what is still between them the body gives way by.
func _follow(dt: float, wish: BodyWish) -> void:
	var loco := wish.loco
	var rec := _lib.speed[int(_frame)]
	var side := -1.0 if _mirror else 1.0
	var own := Vector3(rec.x, rec.y, rec.z * MotionLibrary.SPIN_IN_LEGS).length()
	var speed := loco.pace() / _leg
	var hers := Vector2(speed, loco.yaw_rate * MotionLibrary.SPIN_IN_LEGS).length()
	var most := RATE_MAX
	if loco.mode >= Locomotion.TURN or (loco.mode == Locomotion.STAND and speed < 1.0):
		most = RATE_MAX_TURNING
	elif wish.tired:
		most = RATE_MAX_TIRED
	elif _lib.takes[_lib.take_of[int(_frame)]].tag in MANNERS:
		most = RATE_MAX_MANNER
	# Next to nothing against next to nothing plays as recorded
	var want := clampf((hers + 0.25) / (own + 0.25), RATE_MIN, most)
	_rate += (want - _rate) * (1.0 - exp(-14.0 * dt))
	var s := sin(loco.yaw)
	var c := cos(loco.yaw)
	_slack.x += (rec.x * side * _rate * _leg - (loco.vx * c - loco.vz * s)) * dt
	_slack.y += (rec.y * _rate * _leg - (loco.vx * s + loco.vz * c)) * dt
	_slack = (_slack * exp(-SLACK_BACK * dt)).limit_length(SLACK_MAX)


## Looks for the frame to go on from. Returns true when that is another place than now.
func _search(wish: BodyWish, may_stay: bool) -> bool:
	searches += 1
	var lib := _lib
	var loco := wish.loco
	_since_search = 0
	_last_go = wish.go
	_last_mode = loco.mode
	_last_target = wish.target_speed
	var here := mini(lib.count - 1, int(_frame))
	var steady := loco.mode == Locomotion.MOVE and wish.target_speed > 0.5 and absf(wish.target_speed - loco.speed) < STEADY and absf(loco.yaw_rate) < STRAIGHT
	var own_walk := false
	for take: MotionLibrary.Take in lib.takes:
		own_walk = own_walk or take.tag == wish.manner
	if may_stay:
		for g: int in MotionLibrary.GROUPS:
			var v := lib.features[here * 7 + g]
			for i: int in 4:
				_feature_pose[g * 4 + i] = v[i]
		if _mirror:
			_feature_pose = MotionLibrary.mirrored(_feature_pose)
	var query := _look_ahead(wish, _feature_pose.duplicate())
	var q := query.to_byte_array().to_vector4_array()
	var m := MotionLibrary.mirrored(query).to_byte_array().to_vector4_array()

	var best := INF
	var playing_take := lib.take_of[here]
	var tedium := BORED * maxi(0, _laps - LAPS_BEFORE_BORED)
	# Suddenly well again, or in another mood: that was somebody else's walk
	if may_stay and _is_hers(lib.takes[playing_take], wish):
		var o := m if _mirror else q
		var sum := 0.0
		for g: int in 7:
			sum += lib.features[here * 7 + g].distance_squared_to(o[g])
		best = maxf(0, sum - STAY + tedium + _uneven(lib.takes[playing_take], steady, own_walk))
	var found := -1
	var found_mirror := false
	var running := maxf(wish.target_speed, loco.speed) >= Locomotion.RUNS_FROM
	var sharp := loco.mode >= Locomotion.TURN
	var q0 := q[0]
	var q1 := q[1]
	var q2 := q[2]
	var m0 := m[0]
	var m1 := m[1]
	var m2 := m[2]
	var features := lib.features
	var boxes := lib.boxes
	for k: int in lib.takes.size():
		var take := lib.takes[k]
		if not _is_hers(take, wish) or take.tag == "act" or (take.tag == "cut" and not sharp):
			continue
		# At a walk nobody throws the arms about as at a run, however well the legs would fit.
		var ran := take.tag not in WALKS
		if ran and not running:
			continue
		var stays := may_stay and k == playing_take
		var since := INF if stays else _time - _played_at[k]
		var base := (0.0 if ran or not running else WRONG_GAIT) + _uneven(take, steady, own_walk)
		base += AGAIN * maxf(0, 1.0 - since / AGAIN_FOR) + (tedium if k == playing_take else 0.0)
		if base >= best:
			continue
		var first := take.start + take.stride
		var last := first + take.stride if take.stride else take.end - TAIL
		var box := lib.box_of[k]
		for from: int in range(first, last, MotionLibrary.BLOCK):
			# No frame in here can be better than the box they are all in
			var b0 := boxes[box]
			var t0 := boxes[box + 1]
			var b1 := boxes[box + 2]
			var t1 := boxes[box + 3]
			var b2 := boxes[box + 4]
			var t2 := boxes[box + 5]
			box += 6
			var room := best - base
			var may_q := q0.distance_squared_to(q0.clamp(b0, t0)) + q1.distance_squared_to(q1.clamp(b1, t1)) + q2.distance_squared_to(q2.clamp(b2, t2)) < room
			var may_m := m0.distance_squared_to(m0.clamp(b0, t0)) + m1.distance_squared_to(m1.clamp(b1, t1)) + m2.distance_squared_to(m2.clamp(b2, t2)) < room
			if not may_q and not may_m:
				continue
			for f: int in range(from, mini(from + MotionLibrary.BLOCK, last)):
				var extra := base if take.stride else base + NEAR_END * maxf(0, 1.0 - (take.end - f) / NEAR_END_FROM)
				var o := f * 7
				if may_q:
					# Back in the recording that plays, or its other side, is the same step again
					var sum := extra + (AGAIN if stays and (_mirror or f < here) else 0.0)
					sum += features[o].distance_squared_to(q0) + features[o + 1].distance_squared_to(q1) + features[o + 2].distance_squared_to(q2)
					if sum < best:
						for g: int in range(3, 7):
							sum += features[o + g].distance_squared_to(q[g])
						if sum < best:
							best = sum
							found = f
							found_mirror = false
				if may_m:
					var sum := extra + (AGAIN if stays and (not _mirror or f < here) else 0.0)
					sum += features[o].distance_squared_to(m0) + features[o + 1].distance_squared_to(m1) + features[o + 2].distance_squared_to(m2)
					if sum < best:
						for g: int in range(3, 7):
							sum += features[o + g].distance_squared_to(m[g])
						if sum < best:
							best = sum
							found = f
							found_mirror = true
	if found < 0:
		return false
	if may_stay and found_mirror == _mirror and lib.take_of[found] == playing_take:
		var stride := lib.takes[playing_take].stride
		var off := absi(found - here)
		if (mini(off, stride - off) if stride else off) < SAME_PLACE:
			return false
	if lib.take_of[found] != playing_take:
		_laps = 0
	_frame = found
	_mirror = found_mirror
	return true


static func _is_hers(take: MotionLibrary.Take, wish: BodyWish) -> bool:
	return (take.tag == "tired") == wish.tired and (take.tag not in MANNERS or take.tag == wish.manner)


## Recordings of setting off and stopping make a steady pace uneven; and there may be a walk in her manner.
static func _uneven(take: MotionLibrary.Take, steady: bool, own_walk: bool) -> float:
	var changes := take.changes_pace
	return (UNEVEN if steady and changes else 0.0) + (NOT_HER_MANNER if own_walk and take.tag == "walk" and (steady or not changes) else 0.0)


## Where the controls will have taken her, if they stay as they are.
func _look_ahead(wish: BodyWish, query: PackedFloat32Array) -> PackedFloat32Array:
	var yaw := wish.loco.yaw
	var s := sin(yaw)
	var c := cos(yaw)
	var sharp := wish.loco.mode >= Locomotion.TURN
	var bend := BEND_RUNNING if maxf(wish.target_speed, wish.loco.speed) >= Locomotion.RUNS_FROM else BEND_WALKING
	var ways := ahead(wish, MotionLibrary.LOOK_AHEAD)
	for k: int in 3:
		var w := ways[k]
		if not sharp:
			# As if she went as far in a gentler bend
			var most: float = bend * MotionLibrary.LOOK_AHEAD[k]
			var off := 0.0 if w.w < 1e-4 else Locomotion.wrapped(atan2(w.x, w.y) - yaw)
			var half := clampf(off, -most / 2, most / 2)
			var way := w.w if absf(half) < 1e-3 else w.w * sin(half) / half
			w = Vector4(sin(yaw + half) * way, cos(yaw + half) * way, clampf(w.z, -most, most), w.w)
		query[k * 2] = (w.x * c - w.y * s) / _leg * _lib.scale[k * 2]
		query[k * 2 + 1] = (w.x * s + w.y * c) / _leg * _lib.scale[k * 2 + 1]
		query[6 + k * 2] = sin(w.z) * _lib.scale[6 + k * 2]
		query[7 + k * 2] = cos(w.z) * _lib.scale[7 + k * 2]
	return query


## The pose the clips have her in, standing still.
func _read_pose() -> void:
	_feature_pose.fill(0)
	_pose.update_all()
	for k: int in 2:
		var p := _pose.from_her(_pose.at[_pose.find(["L_ToeBase", "R_ToeBase"][k])]) / _leg * _lib.scale[15]
		for i: int in 3:
			_feature_pose[15 + k * 3 + i] = p[i]


# ---- Showing ----

## From here on another pose is shown: what was on screen fades out instead of vanishing.
func _jump(half_life: float) -> void:
	_blend = half_life
	_jumped = true


func _show(dt: float) -> void:
	var rot := _pose.rot
	var n := _bones.size()
	if active:
		_strike(_frame)
	if not _begun:
		_begun = true
		_jumped = false
		_shown_hips = _pose.pos[_hip]
		for i: int in n:
			_shown[i] = rot[_bones[i]]
	if _jumped:
		_jumped = false
		# What was shown a frame ago against where the new recording starts
		var first := _pose.pos[_hip]
		_hips_off = _shown_hips - first
		_hips_off_speed = _hips_moving
		var firsts: Array[Quaternion] = []
		for i: int in n:
			var q := rot[_bones[i]]
			firsts.append(q)
			_off[i] = _vector_of(_shown[i] * q.inverse())
			_off_speed[i] = _moving[i].limit_length(12)
		if active:
			# The recording goes on by this frame; what moves with it need not fade
			_frame = minf(_lib.takes[_lib.take_of[int(_frame)]].end - 1.001, _frame + dt * _lib.fps * _rate)
			_strike(_frame)
			_hips_off_speed -= (_pose.pos[_hip] - first) / dt
			for i: int in n:
				_off_speed[i] = (_off_speed[i] - _vector_of(rot[_bones[i]] * firsts[i].inverse()) / dt).limit_length(14)
	var y := 2.0 * log(2.0) / _blend
	var fade := exp(-y * dt)
	var push := _hips_off_speed + _hips_off * y
	_hips_off = (_hips_off + push * dt) * fade
	_hips_off_speed = (_hips_off_speed - push * y * dt) * fade
	var hips := _pose.pos[_hip] + _hips_off
	_pose.pos[_hip] = hips
	_hips_moving = (hips - _shown_hips) / dt
	_shown_hips = hips
	for i: int in n:
		var b := _bones[i]
		var off := _off[i]
		push = _off_speed[i] + off * y
		off = (off + push * dt) * fade
		_off[i] = off
		_off_speed[i] = (_off_speed[i] - push * y * dt) * fade
		var angle := off.length()
		if angle > 1e-5:
			rot[b] = Quaternion(off / angle, angle) * rot[b]
		_moving[i] = _vector_of(rot[b] * _shown[i].inverse()) / dt
		_shown[i] = rot[b]


## Puts the bones into a frame of the recording, the feet at her own height.
func _strike(at: float) -> void:
	var lib := _lib
	var i := int(at)
	var u := at - i
	var j := mini(lib.takes[lib.take_of[i]].end - 1, i + 1)
	var n := _bones.size()
	_sample(at, _mirror, _turns)
	if _thrown:
		_throw_over()
	var rot := _pose.rot
	var parent := lib.parent
	for b: int in n:
		# local = (parent's turn · parent's rest)⁻¹ · own turn · own rest
		var q := _turns[b] * _rest[b]
		if parent[b] >= 0:
			q = _turns[parent[b]].inverse() * q
		rot[_bones[b]] = (_parent_rest_undone[b] * q).normalized()
	_hips = lib.hips[i].lerp(lib.hips[j], u) * _leg
	if _mirror:
		_hips.x = -_hips.x
	_hips += Vector3(_slack.x, _raise, _slack.y)
	_pose.pos[_hip] = _hips_turn * (_hips - _hips_from) / _pose.size
	var face := _turns[_head] * Vector3.BACK
	head_yaw = atan2(face.x, face.z)


## Reads the turns of the bones out of the library.
func _sample(at: float, mirror: bool, out: Array[Quaternion]) -> void:
	var lib := _lib
	var i := int(at)
	var u := at - i
	var j := mini(lib.takes[lib.take_of[i]].end - 1, i + 1)
	var n := _bones.size()
	var turns := lib.turns
	for b: int in n:
		var k := lib.twin[b] if mirror else b
		var from := turns[i * n + k]
		var to := turns[j * n + k]
		var v := from * (1.0 - u) + to * (-u if from.dot(to) < 0.0 else u)
		out[b] = Quaternion(v.x, -v.y, -v.z, v.w).normalized() if mirror else Quaternion(v.x, v.y, v.z, v.w).normalized()


## The recorded body turns hers over as far as it goes; her legs run on under it.
func _throw_over() -> void:
	var t := _lib.find(_thrown.take)
	_sample(minf(t.end - 1.001, t.start + _thrown.at * _lib.fps), _thrown.mirror, _thrown_turns)
	for b: int in _turns.size():
		_turns[b] = _turns[b].slerp(_thrown_turns[b], _thrown.much * _shares[b])


## Axis times angle of a rotation, the short way round.
static func _vector_of(q: Quaternion) -> Vector3:
	var v := Vector3(q.x, q.y, q.z)
	var s := v.length()
	if s < 1e-7:
		return Vector3.ZERO
	return v * (2.0 * atan2(s, absf(q.w)) * (-1.0 if q.w < 0.0 else 1.0) / s)
