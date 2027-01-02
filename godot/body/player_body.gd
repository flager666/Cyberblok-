class_name PlayerBody
extends RefCounted
## Fagatka's whole movement, frame by frame: the clips and the recordings, and on top of them what
## neither can know: where the ground is under her feet and where she is about to go.
## - a foot that carries weight stays where it stands in the world, the leg bends to it;
## - on the spot (turning, about-turn, coming to rest) the feet take real steps to their new places;
## - head first, then shoulders: they turn towards the input before the hips do, and towards where
##   the camera looks while she stands or strolls.

## Speed below which she counts as standing (tiles/s)
const MOVING_SPEED := 0.08

## How far head and shoulders turn from the hips
const HEAD_MAX := deg_to_rad(62)
const CHEST_MAX := deg_to_rad(17)
const CHEST_SHARE := 0.27
## Looking further back than this strains the neck: she looks ahead instead (and comes back in)
const LOOK_GIVE_UP := deg_to_rad(118)
const LOOK_COME_BACK := deg_to_rad(100)
const PITCH_MAX := deg_to_rad(16)
## Looking at a thing she bends her neck further
const WATCH_DOWN := deg_to_rad(34)
const WATCH_UP := deg_to_rad(22)
## A foot this close to its place stays put (leg lengths, radians)
const STAND_SLACK := 0.07
const TURN_SLACK := 0.09
const HEADING_SLACK := deg_to_rad(16)
## How far a foot may be turned out ahead of the hips as it lands
const OPEN_MAX := deg_to_rad(72)
## Below this speed a stop is stepped out instead of faded out (tiles/s)
const SETTLE_SPEED := 1.5
## Lean against the motion she is braking and how far ahead she plants for it
const BRAKE_LEAN := 0.075
const BRAKE_LEAN_MAX := 0.2
const PLANT_AHEAD := 0.11
## How far past its place a foot may come down when she stops (leg lengths)
const PAST_MAX := 0.3
## Setting off she leans into it
const SET_OFF_LEAN := 1.9
## How far a heel may rise so the leg reaches; a foot never stands steeper on its toes than STEEPEST
const HEEL_RISE_MAX := 0.8
const STEEPEST := 1.25
## How straight the trailing leg gets before that (share of its length)
const TRAILING_REACH := 0.988
## Further away than this a foot does not wait for the other one to land (leg lengths)
const LEFT_BEHIND := 0.66
## How much wider she stands while a foot is dug in (leg lengths)
const PIVOT_WIDER := 0.05
## How fast a freed foot closes in on the clip, and its heel (1/s)
const EASE_RATE := 17.0
const HEEL_RATE := 16.0
## A swinging foot clears the floor by this much at full speed (leg lengths)
const CLEARANCE := 0.034
## A foot this low is on the ground, whatever the clip's own rounding (leg lengths)
const GROUND_SLACK := 0.018
## On its heel first, the ball of a foot may still be this high (leg lengths)
const HEEL_FIRST := 0.075
## A planted foot is let go when the clip has moved this far away from it
const LOCK_MAX := 0.24
const LOCK_MAX_ALONE := 0.3
const LOCK_MAX_RECORDED := 0.26
const LOCK_TURN_MAX := deg_to_rad(55)
## A standing foot turned further than this from the body turns on its ball, and how fast (1/s)
const SWIVEL_FROM := deg_to_rad(26)
const SWIVEL_RATE := 11.0
## How fast a swinging foot takes to another landing place
const LEAD_RATE := 30.0
## So much of its swing over, a foot that touches the floor stays there
const SWUNG := 0.92
## While the recording stands on it, a foot counts as down up to so many times the slack above
const STANDS_BELOW := 1.6
## Slower than this over the floor, a foot that is low stands (tiles/s)
const SLOW := 1.8
## How far across the middle a foot may land (leg lengths)
const CROSS_MAX := 0.02
## How fast a step under way follows when its place changes
const PLACE_RATE := 24.0
## Left behind while the clip still stands on it, a foot steps after: how long and how high
const CATCH_UP := 0.17
const CATCH_UP_LIFT := 0.06
## Her weight on braking legs: the hips give by this much of the braking (tiles for each tile/s²)
const GIVE := 0.0085
const GIVE_MOST := 0.09
## Hips that are this low already (of their height at rest) do not give, and up from here in full
const GIVE_NOT_BELOW := 0.87
const GIVE_IN_FULL := 0.95
const GIVE_RATE := 10.0
const GIVE_DAMPING := 0.8
const BRAKES_MOST := 13.0
## From here on a leg gets straight ever more slowly, so that the knee neither locks nor snaps
const SOFT_FROM := 0.99
const SOFT_MOST := 0.998
## Off the ground the knee does not set off any faster than this (tiles/s²)
const KNEE_STARTS := 190.0
## How far the clip's knee must stand out of the line of the leg to be trusted, and how far in front
## of that line it is at least (leg lengths)
const KNEE_CLEAR := 0.12
const KNEE_FORWARD := 0.04
## From the ball of the foot to the tip of the toes, and how gently a wall stops them (tiles)
const TOE_ROOM := 0.07
const WALL_SOFT := 0.05

const UP := Vector3.UP


class Step:
	var t := 0.0
	var dur: float
	var from: Vector3
	## Motion the foot already had, tiles/s
	var speed: Vector3
	var from_heading: float
	## How the foot was rolled when it left, against the body, and how it was rolling then
	var turn: Quaternion
	var roll: Vector3
	var lift: float
	## How far the foot opens ahead of the hips as it lands
	var open: float
	## Where it is going to land and how it will point; follows a change of mind softly
	var has_place := false
	var place: Vector3
	var heading := 0.0
	## How far past its place it is set down, against the motion she brakes
	var past := Vector3.ZERO


class Foot:
	## 1 left, -1 right
	var side: int
	var bones: Rig.Half
	## At rest: the foot's turn, ball to ankle, and where the ball is, seen from her
	var rest_turn: Quaternion
	var rest_ankle: Vector3
	var rest_ball: Vector3
	## Where the ball of the foot stands, and the foot's yaw against the clip's
	var at: Vector3
	var heading := 0.0
	var planted := false
	## It stands on its heel, the ball of the foot is still coming down
	var on_heel := false
	## Seconds since it last took weight
	var stood := 0.0
	## 1: held flat by the step logic, 0: as the clip rolls it
	var flat := 0.0
	var step: Step
	## How the foot moves over the ground
	var moving := Vector3.ZERO
	var last: Vector3
	## The foot as it was shown, against the body, and how it rolls (rad/s)
	var shown := Quaternion.IDENTITY
	var rolling := Vector3.ZERO
	## How far the knee is out of the line from hip to ankle (tiles, -1: not known), and how fast that grows
	var bend_out := -1.0
	var bend_speed := 0.0
	## Taken over in mid-step just now, and what is left of the roll it had
	var handed := false
	var has_roll := false
	var rolled := Quaternion.IDENTITY
	## Heel raised to reach, radians
	var heel := 0.0
	## Where it stands when she has stood a while, seen from her
	var has_stance := false
	var stance: Vector3
	## Stepping after the clip's standing foot: seconds since it left (-1: not), and from how far
	var catching := -1.0
	var catch_gap: Vector3
	var catch_heading := 0.0
	## Closing in on the clip, and how fast the gap changes
	var eased := false
	var gap_speed := Vector3.ZERO
	## Where a swinging foot is taken: along the clip, to where the body will be. And its yaw
	var aim: Vector3
	var last_aim: Vector3
	var aim_heading := 0.0
	## How much of its swing is over by the recording; 1 while it stands, NAN when that is not known
	var swung := NAN
	## How far the aim is from the clip's foot (x, yaw, z), and how fast it changes
	var lead := Vector3.ZERO
	var lead_speed := Vector3.ZERO
	## The clip's foot this frame, she being upright
	var ball: Vector3
	var turn: Quaternion
	## Where the leg is to go this frame: ankle, turn, ball to ankle, length
	var goal: Vector3
	var goal_turn: Quaternion
	var arm: Vector3
	var longest: float


var pose: BonePose
var rig: Rig
var recorded: RecordedMotion
var hands: ReachLayer
var shift: WeightShift
var feet: Array[Foot] = []
var leg_length: float

var _rest_hips: float
var _ready := false
var _drop := 0.0
var _down := 0.0
var _down_speed := 0.0
var _last_pace := 0.0
var _lean := Vector2.ZERO
var _head_yaw := 0.0
var _head_pitch := 0.0
var _chest_yaw := 0.0
var _gave_up := false
var _caught: Foot
var _caught_by := Vector2.ZERO
var _still := 0.0
var _step_sound := false
var _last_pos: Vector3
var _last_yaw := 0.0
var _yaw_turn := Quaternion.IDENTITY


## The pose must be at rest, she at zero looking along +Z.
func _init(her: BonePose) -> void:
	pose = her
	rig = Rig.new(pose)
	for side: int in [1, -1]:
		var f := Foot.new()
		f.side = side
		f.bones = rig.left if side == 1 else rig.right
		f.rest_ball = pose.at[f.bones.toe]
		f.rest_ankle = pose.at[f.bones.foot] - f.rest_ball
		f.rest_turn = pose.turn[f.bones.foot]
		feet.append(f)
	_rest_hips = pose.at[rig.hips].y
	var l := rig.left
	leg_length = pose.at[l.thigh].distance_to(pose.at[l.calf]) + pose.at[l.calf].distance_to(pose.at[l.foot])
	hands = ReachLayer.new(pose, rig)
	shift = WeightShift.new(pose, rig.hips, [rig.left.thigh, rig.right.thigh], leg_length)
	recorded = RecordedMotion.new(pose, leg_length, (feet[0].rest_ball.y + feet[1].rest_ball.y) / 2.0)
	var bones := rig.main_bones()
	bones.append_array(hands.fingers_watched())
	pose.follow_only(bones)


## Forget where the feet stand (another room, another model).
func reset() -> void:
	_ready = false


## Whether the left foot should leave the ground first when she walks off now.
func left_is_next() -> bool:
	if feet[0].step:
		return true
	if feet[1].step:
		return false
	return feet[0].stood >= feet[1].stood


## A whole frame. The pose's `origin` and `facing` say where she is. True when a foot came down.
func animate(animator: GaitAnimator, dt: float, wish: BodyWish) -> bool:
	if wish.held:
		wish.loco = wish.loco.copy()
		wish.loco.mode = Locomotion.STAND
		wish.loco.speed = minf(wish.speed, wish.loco.speed)
		wish.go = NAN
		wish.target_speed = 0
	var loco := wish.loco
	animator.turn = [loco.mode == Locomotion.PIVOT, loco.turn_total >= 0.0, loco.turn_progress()] if loco.is_turning_on_the_spot() else null
	animator.left_leads = left_is_next()
	animator.update(dt, wish.speed > MOVING_SPEED, wish.speed)
	pose.update_all()
	var gesturing := animator.is_gesturing()
	if wish.reach == null:
		wish.bend = null
	if wish.bend:
		hands.aim(wish.bend, wish.reach, loco.yaw)
	recorded.update(dt, wish, gesturing, _stance_now(loco.yaw) if wish.bend else Vector2.ZERO)
	wish.head_busy = wish.head_busy or gesturing
	_after(dt, wish, gesturing)
	var heard := animator.consume_step()
	var walked := recorded.consume_step() if recorded.active else heard
	var stepped := _step_sound
	_step_sound = false
	return stepped or walked


## The middle between her feet, as seen from her.
func _stance_now(yaw: float) -> Vector2:
	if not _ready:
		return Vector2.ZERO
	var m := -pose.origin
	for f: Foot in feet:
		m += (f.step.place if f.step and f.step.has_place else f.at) / 2.0
	return Vector2(m.x * cos(yaw) - m.z * sin(yaw), m.x * sin(yaw) + m.z * cos(yaw))


func _after(dt: float, wish: BodyWish, feet_busy: bool) -> void:
	var loco := wish.loco
	pose.update_all()
	# Everything about the feet is worked out for an upright body: the tilt into a bend or against
	# the brakes belongs to the hips and up.
	var pos := pose.origin
	var yaw := loco.yaw
	_yaw_turn = Quaternion(UP, yaw)
	var flatten := (_yaw_turn * pose.facing.inverse()).normalized()
	if _last_pos.distance_squared_to(pos) > 0.6:
		_ready = false
	_last_pos = pos
	for f: Foot in feet:
		f.ball = pos + flatten * (pose.at[f.bones.toe] - pos)
		f.turn = (flatten * pose.turn[f.bones.foot]).normalized()
	if not _ready:
		_begin(loco)
	_remember_stance(dt, wish, feet_busy)
	var stands := _still > 0.0 and wish.reach == null and not recorded.active and feet[0].planted and feet[1].planted
	shift.apply(dt, stands, feet[0].at, feet[1].at, wish.head_busy)
	# Headings are kept against the clip, which turns with the body
	var turned := Locomotion.wrapped(yaw - _last_yaw)
	_last_yaw = yaw

	_aim_feet(dt, wish)
	_lean_against(dt, wish)
	_bear_weight(dt, wish)
	if wish.sway:
		_move_hips(Vector3(wish.sway.x, 0, wish.sway.z))
	_catch_with(wish, feet_busy)
	_turn_trunk(dt, wish)
	if feet_busy:
		# The clip owns the feet: whatever was left of a correction fades out
		for f: Foot in feet:
			f.step = null
			f.catching = -1
			f.planted = false
			_ease_to_clip(f, dt)
	elif loco.is_turning_on_the_spot() or (loco.mode == Locomotion.STAND and wish.speed < SETTLE_SPEED):
		_step_on_the_spot(dt, turned, wish)
	else:
		_walk(dt, turned, wish.speed)
	for f: Foot in feet:
		f.last_aim = f.aim
		if dt > 0.0:
			f.moving = (f.at - f.last) / dt
		f.last = f.at
	_place_legs(dt, wish)
	var reaches: Array[BodyWish.Reach] = []
	if wish.reach:
		reaches.append(wish.reach)
	reaches.append_array(wish.brace)
	hands.apply(dt, yaw, reaches, wish.posture, feet_busy)


## Nothing is left of the place she was in.
func _begin(loco: Locomotion) -> void:
	for f: Foot in feet:
		f.at = f.ball
		f.heading = 0
		f.planted = f.ball.y < f.rest_ball.y + 0.02 * leg_length
		f.on_heel = false
		f.step = null
		f.catching = -1
		f.flat = 0
		f.stood = 0
		f.moving = Vector3.ZERO
		f.rolling = Vector3.ZERO
		f.bend_out = -1
		f.heel = 0
		f.last = f.ball
		f.eased = false
		f.gap_speed = Vector3.ZERO
		f.lead = Vector3.ZERO
		f.lead_speed = Vector3.ZERO
		f.aim = f.ball
		f.last_aim = f.ball
	_lean = Vector2.ZERO
	_down = 0
	_down_speed = 0
	shift.reset()
	_last_pace = loco.pace()
	_last_yaw = loco.yaw
	_ready = true


## The stance of the standing clip on its own. Coming to a stop the clips still mix it with the
## stride, and a foot aimed at that would be dragged along as the stride fades.
func _remember_stance(dt: float, wish: BodyWish, feet_busy: bool) -> void:
	var still := wish.loco.mode == Locomotion.STAND and wish.speed == 0.0 and not feet_busy and wish.bend == null
	_still = _still + dt if still else 0.0
	for f: Foot in feet:
		if _still < 1.0 and (f.has_stance or _still == 0.0):
			continue
		f.has_stance = true
		f.stance = _yaw_turn.inverse() * (f.ball - pose.origin)


## On the move the clip steps; a foot that takes weight is held to the ground until it lifts.
func _walk(dt: float, turned: float, speed: float) -> void:
	var slack := GROUND_SLACK * leg_length
	for i: int in 2:
		var f := feet[i]
		if f.step:
			# The clip's own swing takes over a step half way
			f.step = null
			f.handed = true
			f.planted = false
		var floor_y := f.rest_ball.y
		var rec := recorded.active
		# A swinging foot may brush the floor, it does not stand there
		var swings := rec and f.swung > 0.08 and f.swung < SWUNG
		var down := f.ball.y < floor_y + slack and not swings
		# Between two recordings a foot that stands in both may seem to lift a little
		var stands := rec and f.swung == 1.0 and f.ball.y < floor_y + STANDS_BELOW * slack
		# On the heel first: the ball of the foot comes down while the foot already stands
		var on_heel := rec and f.swung == 1.0 and f.ball.y < floor_y + HEEL_FIRST * leg_length and _roll_of(f, f.turn) < 0.0
		if not on_heel:
			f.on_heel = false
		if f.catching >= 0.0:
			_catch_up(f, dt)
			continue
		# Walking there is always a foot on the ground; only a run leaves it
		var alone := speed < SETTLE_SPEED and not feet[1 - i].planted
		if f.planted:
			var away := Vector2(f.at.x - f.ball.x, f.at.z - f.ball.z).length()
			var most := LOCK_MAX_RECORDED if rec else LOCK_MAX_ALONE if alone else LOCK_MAX
			var lost := away > most * leg_length or absf(f.heading) > LOCK_TURN_MAX
			var lifted := not down and not stands and not f.on_heel
			if (lifted and not alone) or lost:
				f.planted = false
			if lost and down and rec:
				f.catching = 0
				f.catch_gap = f.at - f.ball
				f.catch_heading = f.heading
				_catch_up(f, dt)
				continue
		if not f.planted:
			_ease_to_clip(f, dt)
			f.stood = 0
			# Taken to the ground by the clip and by what is left of the correction
			if (stands or (down and (is_nan(f.swung) or f.swung >= SWUNG))) and f.at.y < floor_y + 0.03 * leg_length:
				f.planted = true
			elif on_heel and f.at.y < f.ball.y + 0.02 * leg_length:
				f.planted = true
				f.on_heel = true
			continue
		f.eased = false
		f.heading -= turned
		if rec:
			# She has turned far over a standing foot: it turns after her on its ball
			var out := Locomotion.wrapped(_heading_of(f, f.turn) - _last_yaw + f.heading)
			var over := absf(out) - SWIVEL_FROM
			if over > 0.0:
				f.heading -= signf(out) * over * (1.0 - exp(-SWIVEL_RATE * dt))
		f.stood += dt
		f.flat *= exp(-16.0 * dt)
		var height := clampf(f.ball.y, floor_y, f.ball.y if f.on_heel else floor_y + slack)
		f.at.y = height + (f.at.y - height) * exp((-40.0 if f.on_heel else -20.0) * dt)


## Where a foot points (yaw). Read across it: on tiptoe the toes point down, and past that back.
func _heading_of(f: Foot, turn: Quaternion) -> float:
	var across := turn * (f.rest_turn.inverse() * Vector3.RIGHT)
	return atan2(-across.z, across.x)


## How far a foot is rolled forwards onto its toes.
func _roll_of(f: Foot, turn: Quaternion) -> float:
	var flat := turn * f.rest_turn.inverse()
	return atan2(-(flat * Vector3.BACK).y, (flat * Vector3.UP).y)


## Lifts a foot that was left behind and sets it down where the clip stands.
func _catch_up(f: Foot, dt: float) -> void:
	f.catching += dt
	var u := minf(1, f.catching / CATCH_UP)
	var left := 1.0 - smoothstep(0, 1, u)
	f.at = f.aim + f.catch_gap * left
	f.at.y = maxf(f.at.y, f.rest_ball.y) + sin(PI * u) * CATCH_UP_LIFT * leg_length
	f.heading = f.catch_heading * left
	f.stood = 0
	f.eased = false
	if u < 1.0:
		return
	f.catching = -1
	# Unless the recording has lifted it meanwhile
	f.planted = is_nan(f.swung) or f.swung >= SWUNG


## Brings the foot to where the clip has it without a jerk: the gap between them closes like a
## critically damped spring that starts with the speed the foot had.
func _ease_to_clip(f: Foot, dt: float) -> void:
	var gap := f.at - f.last_aim
	if not f.eased:
		f.eased = true
		f.gap_speed = f.moving
		if dt > 0.0:
			f.gap_speed = (f.gap_speed - (f.aim - f.last_aim) / dt).limit_length(6)
	var decay := exp(-EASE_RATE * dt)
	var push := f.gap_speed + gap * EASE_RATE
	f.gap_speed = (f.gap_speed - push * EASE_RATE * dt) * decay
	gap = (gap + push * dt) * decay
	f.at = f.aim + gap
	# Blended in from standing, the clip hardly lifts a foot that already swings
	var over := Vector2(f.moving.x, f.moving.z).length()
	var swift := smoothstep(0, 1, (over - 0.1) / 0.8 if recorded.active else (over - 0.4) / 1.6)
	# The recorded foot also brushes the floor half way: only the end of its swing takes it down.
	# And only over its place: further away it still has a step to finish.
	var astray := smoothstep(0, 1, (Vector2(gap.x, gap.z).length() / leg_length - 0.05) / 0.1)
	var landing := 0.0 if is_nan(f.swung) else smoothstep(0, 1, (f.swung - 0.8) / 0.2) * (1.0 - astray)
	f.at.y = maxf(f.at.y, f.rest_ball.y + swift * (1.0 - landing) * CLEARANCE * leg_length)
	f.heading = f.aim_heading + (f.heading - f.aim_heading) * decay
	f.flat *= exp(-HEEL_RATE * dt)


## A recorded foot lands where the actor's body went. Hers turns sharper than his: the foot is taken
## to where it belongs in the middle of its stance, so that she turns over it.
func _aim_feet(dt: float, wish: BodyWish) -> void:
	var loco := wish.loco
	var next: Array[RecordedMotion.Landing] = [recorded.landing(0), recorded.landing(1)]
	var times: Array[float] = []
	for n: RecordedMotion.Landing in next:
		if n:
			for t: float in [n.lands, n.middle]:
				if t not in times:
					times.append(t)
	times.sort()
	var ways := recorded.ahead(wish, times) if times else PackedVector4Array()
	var decay := exp(-LEAD_RATE * dt)
	for i: int in 2:
		var f := feet[i]
		var n := next[i]
		f.swung = n.progress if n else NAN
		if n == null and recorded.active and dt > 0.0:
			# The recording ends before it stands again: it stands once it is low and slow
			f.swung = float(Vector2(f.ball.x + f.lead.x - f.last_aim.x, f.ball.z + f.lead.z - f.last_aim.z).length() < SLOW * dt)
		var want := Vector3.ZERO
		if n:
			# Seen from her body as the foot lands, so that until then it swings with her
			var lands := ways[times.find(n.lands)]
			var middle := ways[times.find(n.middle)]
			var turn := middle.z - lands.z
			var across := minf(0, f.side * n.ball.x + CROSS_MAX * leg_length)
			var way := Vector3(middle.x - lands.x, 0, middle.y - lands.y).rotated(UP, -loco.yaw - lands.z)
			want = Vector3(n.ball.x - f.side * across, 0, n.ball.z).rotated(UP, turn) + way
			want = (want - Vector3(n.place.x, 0, n.place.z)).rotated(UP, loco.yaw)
			want.y = clampf(turn - n.turn, -OPEN_MAX, OPEN_MAX)
			# Thrown to a side she steps there
			if wish.sway:
				want += Vector3(wish.sway.x, 0, wish.sway.z)
			want *= smoothstep(0, 1, n.progress)
		if f.planted:
			# It has landed: from here on it is measured from the clip's foot again
			f.last_aim.x -= f.lead.x
			f.last_aim.z -= f.lead.z
			f.lead = Vector3.ZERO
			f.lead_speed = Vector3.ZERO
		else:
			# Follows a change of mind (another recording) without a jerk
			var gap := f.lead - want
			var push := f.lead_speed + gap * LEAD_RATE
			f.lead_speed = (f.lead_speed - push * LEAD_RATE * dt) * decay
			f.lead = want + (gap + push * dt) * decay
		f.aim = Vector3(f.ball.x + f.lead.x, f.ball.y, f.ball.z + f.lead.z)
		f.aim_heading = f.lead.y


## Turning, digging in or settling: the feet step to where the body will need them.
func _step_on_the_spot(dt: float, turned: float, wish: BodyWish) -> void:
	var loco := wish.loco
	var size := leg_length
	var active := loco.mode >= Locomotion.TURN
	var left := loco.turn_total - loco.turn_done if active else 0.0
	var way := -1 if loco.turn_total < 0.0 else 1
	var dur := 0.27
	if active:
		dur = 0.2 if loco.mode == Locomotion.PIVOT else 0.27 if is_nan(wish.go) else 0.21
	for f: Foot in feet:
		f.catching = -1
		f.eased = false
		f.heading -= turned
		if not f.step:
			f.flat += (1.0 - f.flat) * (1.0 - exp(-16.0 * dt))
		f.stood += dt
	# About to land as it is: it stands
	for f: Foot in feet:
		if not f.planted and not f.step and recorded.active and f.at.y <= f.rest_ball.y + GROUND_SLACK * size:
			f.planted = true
			f.stood = 0
	# Caught in the air: a foot comes down from where it is, the lower one first
	var flying: Array[Foot] = []
	for f: Foot in feet:
		if not f.planted and not f.step:
			flying.append(f)
	if flying.size() == 2 and flying[1].at.y < flying[0].at.y:
		flying.reverse()
	var braking := Vector2(loco.slide_x, loco.slide_z).length() > 1.2
	var ahead := Vector3(sin(loco.yaw), 0, cos(loco.yaw))
	for i: int in flying.size():
		var f := flying[i]
		var time := dur * (1.0 if i == 0 else 1.6)
		# High enough to be set down, not dragged there
		var s := _begin_step(f, time, maxf(0, 0.07 * size - (f.at.y - f.rest_ball.y)), _opening(time, left, loco))
		if i > 0:
			continue
		if braking:
			_dig_in(s, loco)
		elif not active:
			# Already ahead of its place: it is set down there and takes the last of the motion
			var place := _landing(f, time, left, 0, loco)
			s.past = ahead * clampf((f.at.x - place.x) * ahead.x + (f.at.z - place.z) * ahead.z, 0, PAST_MAX * size)
	# Sliding on, she may leave a foot too far behind to wait for its turn
	for f: Foot in feet:
		if recorded.active and f.planted and not f.step and Vector2(f.at.x - pose.origin.x, f.at.z - pose.origin.z).length() >= LEFT_BEHIND * size:
			_begin_step(f, dur * 1.3, 0.07 * size, _opening(dur * 1.3, left, loco))

	# The next foot: on a turn the one on the inside opens first, otherwise the worse placed one
	var busy := feet[0].step if feet[0].step else feet[1].step
	if busy == null or busy.t / busy.dur > (0.62 if active else 1.01):
		var pick: Foot
		var pick_need := -1.0
		var pick_lift := 0.0
		var open := _opening(dur, left, loco)
		var fresh := feet[0].step == null and feet[1].step == null and absf(loco.turn_done) < 0.35 * absf(loco.turn_total)
		for f: Foot in feet:
			if f.step:
				continue
			var place := _landing(f, dur, left, open, loco)
			var off := Vector2(place.x - f.at.x, place.z - f.at.z).length() / size
			var twist := absf(Locomotion.wrapped(_turn_ahead(dur, left, loco) + open - f.heading))
			if off <= (TURN_SLACK if active else STAND_SLACK) and twist <= HEADING_SLACK:
				continue
			if f.stood <= (0.05 if active else 0.12):
				continue
			var need := INF if active and fresh and f.side == way else off + twist * 0.4
			if need > pick_need:
				pick = f
				pick_need = need
				pick_lift = minf(0.13, 0.05 + off * 0.12 + twist * 0.03) * size
		if pick:
			var s := _begin_step(pick, dur, pick_lift, open)
			if braking and loco.turn_time < 0.12:
				_dig_in(s, loco)

	for f: Foot in feet:
		var s := f.step
		var floor_y := f.rest_ball.y
		if s == null:
			f.at.y += (floor_y - f.at.y) * (1.0 - exp(-20.0 * dt))
			continue
		s.t += dt
		var u := minf(1, s.t / s.dur)
		f.flat = smoothstep(0, 1, u * 1.15)
		var rest := maxf(0, s.dur - s.t)
		s.open += (_opening(rest, left, loco) - s.open) * (1.0 - exp(-14.0 * dt))
		var place := _landing(f, rest, left, s.open, loco) + s.past
		var from := Locomotion.wrapped(s.from_heading - loco.yaw)
		var to := _turn_ahead(rest, left, loco) + s.open
		if s.has_place:
			var follow := 1.0 - exp(-PLACE_RATE * dt)
			s.place = s.place.lerp(place, follow)
			s.heading = Locomotion.wrapped(s.heading - turned)
			s.heading += Locomotion.wrapped(to - s.heading) * follow
		else:
			s.has_place = true
			s.place = place
			s.heading = to
		var k := smoothstep(0, 1, u)
		# The motion it had runs out along the way instead of stopping dead
		var run := u * (1.0 - u) * (1.0 - u) * s.dur
		var up := sin(PI * u)
		f.at = Vector3(
			s.from.x + (s.place.x - s.from.x) * k + s.speed.x * run,
			maxf(floor_y + up * CLEARANCE * size, s.from.y + (floor_y - s.from.y) * k + s.speed.y * run + up * s.lift),
			s.from.z + (s.place.z - s.from.z) * k + s.speed.z * run)
		# `from_heading` is kept against the world, `heading` against the turning body
		f.heading = from + (s.heading - from) * k
		if u >= 1.0:
			f.step = null
			f.planted = true
			f.stood = 0
			f.at.y = floor_y
			if active:
				_step_sound = true


## Which foot goes after her hips: the one on that side or further back; ahead the one that is off
## the ground or has stood longer.
func _catch_with(wish: BodyWish, feet_busy: bool) -> void:
	if wish.sway == null or not wish.sway.catches or feet_busy:
		_caught = null
		return
	_caught_by = wish.sway.foot
	if _caught:
		return
	var yaw := wish.loco.yaw
	var far := maxf(1e-6, _caught_by.length())
	var left := (_caught_by.x * cos(yaw) - _caught_by.y * sin(yaw)) / far
	var ahead := (_caught_by.x * sin(yaw) + _caught_by.y * cos(yaw)) / far
	var l := feet[0]
	var r := feet[1]
	if absf(left) > 0.5:
		_caught = l if left > 0.0 else r
	elif ahead < 0.0:
		_caught = l if (l.stance if l.has_stance else l.rest_ball).z < (r.stance if r.has_stance else r.rest_ball).z else r
	else:
		_caught = l if left_is_next() else r


func _dig_in(s: Step, loco: Locomotion) -> void:
	s.past = Vector3(loco.slide_x, 0, loco.slide_z).normalized() * PLANT_AHEAD


func _begin_step(f: Foot, dur: float, lift: float, open: float) -> Step:
	var s := Step.new()
	s.dur = dur
	s.from = f.at
	s.speed = Vector3.ZERO if f.planted else f.moving.limit_length(6)
	# Coming down in full swing it does not brush the floor on its way: the motion it had takes it at
	# most half of the way down (see `run` in _step_on_the_spot, 4/27 at its peak).
	s.speed.y = maxf(s.speed.y, -0.5 * maxf(0, f.at.y - f.rest_ball.y) / (4.0 / 27.0 * dur))
	s.from_heading = f.heading + _last_yaw
	s.turn = f.shown
	s.roll = Vector3.ZERO if f.planted else f.rolling.limit_length(20)
	s.lift = lift
	s.open = open
	f.flat = 0
	f.step = s
	f.planted = false
	return s


## How far the body will still turn in `t` seconds.
static func _turn_ahead(t: float, left: float, loco: Locomotion) -> float:
	var by := maxf(absf(loco.yaw_rate), 5) * t
	return left if by > absf(left) else by * signf(left)


## How far a foot landing in `t` seconds turns out ahead of the hips: towards the end, no split.
static func _opening(t: float, left: float, loco: Locomotion) -> float:
	return clampf(left - _turn_ahead(t, left, loco), -OPEN_MAX, OPEN_MAX)


## Where the ball of the foot lands: the clip's stance, turned the way the body will be.
func _landing(f: Foot, t: float, left: float, open: float, loco: Locomotion) -> Vector3:
	# The recording's own feet are on their way somewhere; the clips have hers where they belong
	var known := f.has_stance or recorded.active
	var out := f.ball - pose.origin
	if (loco.mode == Locomotion.STAND or recorded.active) and known:
		out = _yaw_turn * (f.stance if f.has_stance else f.rest_ball)
	out.y = 0
	if loco.mode == Locomotion.PIVOT:
		out += Vector3(cos(loco.yaw), 0, -sin(loco.yaw)) * f.side * PIVOT_WIDER * leg_length
	out = out.rotated(UP, _turn_ahead(t, left, loco) + open) + loco.stopping_offset()
	out.x += pose.origin.x
	out.z += pose.origin.z
	if _caught == f:
		out.x += _caught_by.x
		out.z += _caught_by.y
	return out


## Bends both legs to their feet; the hips sink when a leg would not reach.
func _place_legs(dt: float, wish: BodyWish) -> void:
	for f: Foot in feet:
		var turn := f.turn
		if f.step:
			var u := minf(1, f.step.t / f.step.dur)
			var by := f.step.roll.length() * u * (1.0 - u) * (1.0 - u) * f.step.dur
			turn = f.step.turn
			if by > 1e-5:
				turn = Quaternion(f.step.roll.normalized(), by) * turn
			turn = _yaw_turn * turn
		turn = turn.normalized().slerp((_yaw_turn * f.rest_turn).normalized(), f.flat)
		turn = _remember_roll(f, _hand_over(f, turn, dt), dt)
		f.goal_turn = (Quaternion(UP, f.heading) * turn).normalized()
		# Ball to ankle goes with the foot, however it is rolled
		f.arm = f.goal_turn * (f.rest_turn.inverse() * f.rest_ankle)
		f.goal = _before_wall(f.at, wish.brace) + f.arm

	var need := 0.0
	for f: Foot in feet:
		var hip := pose.at[f.bones.thigh]
		# Short of straight: a knee that locks snaps open again
		_lift_heel(f, hip, leg_length * TRAILING_REACH, dt)
		var flat := Vector2(f.goal.x - hip.x, f.goal.z - hip.z).length()
		var rise := hip.y - f.goal.y
		# How long the leg gets for a foot this far from the hip
		var far := sqrt(flat * flat + rise * rise) / leg_length
		if far > SOFT_FROM:
			far = SOFT_MOST - (SOFT_MOST - SOFT_FROM) * exp((SOFT_FROM - far) / (SOFT_MOST - SOFT_FROM))
		f.longest = leg_length * far
		need = maxf(need, rise - sqrt(maxf(0, f.longest * f.longest - flat * flat)))
	need = minf(need, 0.2 * leg_length)
	_drop += (need - _drop) * (1.0 - exp((-40.0 if need > _drop else -12.0) * dt))
	_move_hips(Vector3(0, -_drop, 0))
	for f: Foot in feet:
		_place_leg(f, dt)


## The wall under her hands stops her toes as well, however long the stride was.
func _before_wall(ball: Vector3, brace: Array[BodyWish.Reach]) -> Vector3:
	if brace.is_empty() or brace[0].into == Vector3.ZERO:
		return ball
	var hand := brace[0]
	var over := (ball - hand.point).dot(hand.into) + TOE_ROOM
	var back := over
	if over <= -WALL_SOFT:
		back = 0
	elif over < WALL_SOFT:
		back = (over + WALL_SOFT) * (over + WALL_SOFT) / (4.0 * WALL_SOFT)
	# (She lets go with her hands: by then the feet stand clear of it.)
	return ball - hand.into * back * minf(1, 2.0 * hand.weight)


## A foot taken over in mid-step keeps its roll and lets go of it bit by bit.
func _hand_over(f: Foot, turn: Quaternion, dt: float) -> Quaternion:
	var hers := _yaw_turn.inverse()
	if f.step:
		f.has_roll = false
	elif f.handed:
		f.has_roll = true
		f.rolled = (f.shown * (hers * turn).inverse()).normalized()
	f.handed = false
	if not f.has_roll:
		return turn
	f.rolled = f.rolled.slerp(Quaternion.IDENTITY, 1.0 - exp(-HEEL_RATE * dt))
	if f.rolled.angle_to(Quaternion.IDENTITY) < 0.01:
		f.has_roll = false
		return turn
	return (_yaw_turn * f.rolled * hers * turn).normalized()


func _remember_roll(f: Foot, turn: Quaternion, dt: float) -> Quaternion:
	var now := (_yaw_turn.inverse() * turn).normalized()
	f.rolling = RecordedMotion._vector_of(now * f.shown.inverse()) / dt if dt > 0.0 else Vector3.ZERO
	f.shown = now
	return turn


## A leg left behind rolls over the ball of its foot before the hips have to come down for it.
func _lift_heel(f: Foot, hip: Vector3, longest: float, dt: float) -> void:
	var toes := _last_yaw + f.heading
	var axis := Vector3(cos(toes), 0, -sin(toes))
	# Only forwards over the toes
	var to_hip := Vector2(hip.x - f.at.x, hip.z - f.at.z)
	var along := (to_hip.x * sin(toes) + to_hip.y * cos(toes)) / maxf(1e-6, to_hip.length())
	var want := 0.0
	if along > 0.2 and f.goal.distance_to(hip) > longest:
		var low := 0.0
		want = HEEL_RISE_MAX
		if (f.arm.rotated(axis, HEEL_RISE_MAX) + f.at).distance_to(hip) < longest:
			for i: int in 8:
				var mid := (low + want) / 2.0
				if (f.arm.rotated(axis, mid) + f.at).distance_to(hip) > longest:
					low = mid
				else:
					want = mid
		want *= smoothstep(0, 1, (along - 0.2) / 0.5)
	var room := maxf(0, STEEPEST - _roll_of(f, f.goal_turn))
	f.heel = minf(room, f.heel + (minf(want, room) - f.heel) * (1.0 - exp(-28.0 * dt)))
	if f.heel < 1e-3:
		return
	f.arm = f.arm.rotated(axis, f.heel)
	f.goal_turn = (Quaternion(axis, f.heel) * f.goal_turn).normalized()
	f.goal = f.at + f.arm


## Where the knee points: as the clip has it; a leg that is almost straight there goes by the foot.
func _knee_way(f: Foot) -> Vector3:
	var hip := pose.at[f.bones.thigh]
	var way := pose.at[f.bones.calf] - hip
	var leg := (pose.at[f.bones.foot] - hip).normalized()
	way -= leg * way.dot(leg)
	var out := Locomotion.wrapped(_heading_of(f, f.turn) - _last_yaw) * 0.5 + _last_yaw
	var forward := KNEE_FORWARD * leg_length
	var weak := 1.0 - smoothstep(0, 1, way.length() / (KNEE_CLEAR * leg_length))
	var ahead := Vector3(sin(out), 0, cos(out))
	way += ahead * weak * forward
	way += ahead * maxf(0, forward - way.dot(ahead))
	return way.rotated(UP, f.heading * 0.5)


func _place_leg(f: Foot, dt: float) -> void:
	var thigh := f.bones.thigh
	var calf := f.bones.calf
	var foot := f.bones.foot
	var way := _knee_way(f)
	# The knee points between the hips and the foot
	pose.turn_bone(thigh, Quaternion(UP, f.heading * 0.5))
	_refresh_leg(thigh, calf, foot)
	var hip := pose.at[thigh]
	var u := hip - pose.at[calf]
	var w := pose.at[foot] - pose.at[calf]
	var a := u.length()
	var b := w.length()
	var wanted := clampf(f.goal.distance_to(hip), absf(a - b) + 1e-4, maxf(f.longest, SOFT_FROM * (a + b)))
	var d := _ease_knee(f, a, b, wanted, dt)
	var want := acos(clampf((a * a + b * b - d * d) / (2.0 * a * b), -1, 1))
	var hinge := u.cross(w)
	if hinge.length_squared() > 1e-12:
		pose.turn_bone(calf, Quaternion(hinge.normalized(), want - u.angle_to(w)))
		pose.refresh(calf)
		pose.refresh(foot)
	var to := (f.goal - hip).normalized()
	pose.turn_bone(thigh, Quaternion((pose.at[foot] - hip).normalized(), to))
	_refresh_leg(thigh, calf, foot)
	# Round the line from hip to ankle until the knee points its way
	way -= to * way.dot(to)
	var bent := pose.at[calf] - hip
	bent -= to * bent.dot(to)
	if way.length_squared() > 1e-8 and bent.length_squared() > 1e-8:
		pose.turn_bone(thigh, Quaternion(to, atan2(bent.cross(way).dot(to), bent.dot(way))))
		_refresh_leg(thigh, calf, foot)
	pose.rot[foot] = (pose.turn[calf].inverse() * f.goal_turn).normalized()
	pose.update(foot)


func _refresh_leg(thigh: int, calf: int, foot: int) -> void:
	pose.refresh(thigh)
	pose.refresh(calf)
	pose.refresh(foot)


## The length of a leg (thigh `a`, calf `b`) that is to be `d` long, its knee not jerked out of straight.
func _ease_knee(f: Foot, a: float, b: float, d: float, dt: float) -> float:
	if dt <= 0.0:
		return d
	var out := _bent(a, b, d)
	var was := f.bend_out
	var speed := (out - was) / dt if was >= 0.0 else 0.0
	f.bend_out = out
	if was < 0.0 or f.planted or speed <= f.bend_speed + KNEE_STARTS * dt:
		f.bend_speed = speed
		return d
	f.bend_speed += KNEE_STARTS * dt
	out = maxf(_bent(a, b, SOFT_MOST * (a + b)), was + f.bend_speed * dt)
	f.bend_out = out
	return sqrt(a * a - out * out) + sqrt(b * b - out * out)


static func _bent(a: float, b: float, long: float) -> float:
	var c := (a * a + long * long - b * b) / (2.0 * a * long)
	return a * sqrt(maxf(0, 1.0 - c * c))


func _move_hips(by: Vector3) -> void:
	if absf(by.x) + absf(by.y) + absf(by.z) < 1e-4:
		return
	pose.shift(rig.hips, by)
	pose.update(rig.hips)


## What stops her is her legs: they bend under the weight that wants to go on, and push it up again.
func _bear_weight(dt: float, wish: BodyWish) -> void:
	var pace := wish.loco.pace()
	# Turning round she ducks as it is
	var brakes := clampf((_last_pace - pace) / dt, 0, BRAKES_MOST) if dt > 0.0 and wish.loco.mode == Locomotion.STAND else 0.0
	_last_pace = pace
	var goal := brakes * GIVE
	var left := dt
	while left > 1e-6:
		var step := minf(left, 1.0 / 240.0)
		_down_speed += (GIVE_RATE * GIVE_RATE * (goal - _down) - 2.0 * GIVE_DAMPING * GIVE_RATE * _down_speed) * step
		_down += _down_speed * step
		left -= 1.0 / 240.0
	var height := (pose.at[rig.hips].y - pose.origin.y) / _rest_hips
	var room := clampf((height - GIVE_NOT_BELOW) / (GIVE_IN_FULL - GIVE_NOT_BELOW), 0, 1)
	var crouch := wish.posture.crouch if wish.posture else 0.0
	_move_hips(Vector3(0, -(clampf(_down, 0, GIVE_MOST) + crouch * leg_length) * room, 0))


## Hips and up tip back against the motion she brakes and into the one she starts.
func _lean_against(dt: float, wish: BodyWish) -> void:
	var loco := wish.loco
	var own := loco.speed * 0.6 if loco.mode == Locomotion.STAND else -SET_OFF_LEAN * clampf(loco.speed - wish.speed, 0, 0.8)
	var by := Vector2(loco.slide_x + sin(loco.yaw) * own, loco.slide_z + cos(loco.yaw) * own)
	by *= minf(BRAKE_LEAN, BRAKE_LEAN_MAX / maxf(1e-6, by.length()))
	_lean += (by - _lean) * (1.0 - exp(-13.0 * dt))
	var angle := _lean.length()
	if angle < 1e-3:
		return
	pose.turn_bone(rig.hips, Quaternion(Vector3(-_lean.y, 0, _lean.x) / angle, angle))
	pose.update(rig.hips)


func _turn_trunk(dt: float, wish: BodyWish) -> void:
	var loco := wish.loco
	var turns := loco.mode >= Locomotion.TURN
	var head := 0.0
	var pitch := 0.0
	if not wish.head_busy:
		var ahead := 0.0
		if turns:
			ahead = loco.turn_total - loco.turn_done
		elif not is_nan(wish.go):
			ahead = Locomotion.wrapped(wish.go - loco.yaw)
		var view := 0.0
		if not is_nan(wish.look.x):
			var rel := Locomotion.wrapped(wish.look.x - loco.yaw)
			_gave_up = absf(rel) > (LOOK_COME_BACK if _gave_up else LOOK_GIVE_UP)
			if not _gave_up:
				view = rel
				pitch = clampf(wish.look.y, -PITCH_MAX, PITCH_MAX)
		# Where she is going counts more the harder she turns; running, she watches the way
		var going := smoothstep(0, 1, (absf(ahead) - 0.08) / 0.4)
		var stroll := 1.0 - 0.6 * smoothstep(0, 1, (wish.speed - 1.5) / 0.8)
		head = ahead * going + view * stroll * (1.0 - going)
		pitch *= (1.0 - going) * stroll
	if wish.watch_weight > 0.0:
		var to := wish.watch - pose.at[rig.head]
		var far := Vector2(to.x, to.z).length()
		var yaw := Locomotion.wrapped(atan2(to.x, to.z) - loco.yaw) if far > 0.05 else 0.0
		var down := clampf(atan2(-to.y, maxf(0.2, far)), -WATCH_UP, WATCH_DOWN)
		if absf(yaw) < LOOK_GIVE_UP:
			head += (yaw - head) * wish.watch_weight
			pitch += (down - pitch) * wish.watch_weight
	# The actor may look aside as well: together no further than a neck goes
	var own := recorded.head_yaw if recorded.active else 0.0
	head = clampf(head, -HEAD_MAX - minf(0, own), HEAD_MAX - maxf(0, own))
	var chest := clampf(head * CHEST_SHARE, -CHEST_MAX, CHEST_MAX)
	var quick := 17.0 if turns else 6.5
	_head_yaw += (head - _head_yaw) * (1.0 - exp(-quick * dt))
	_head_pitch += (pitch - _head_pitch) * (1.0 - exp(-(11.0 if wish.watch_weight > 0.0 else 6.0) * dt))
	_chest_yaw += (chest - _chest_yaw) * (1.0 - exp(-quick * 0.7 * dt))
	if absf(_head_yaw) + absf(_chest_yaw) + absf(_head_pitch) < 1e-3:
		return
	var by := Quaternion(UP, _chest_yaw / rig.spine.size())
	for b: int in rig.spine:
		pose.turn_bone(b, by)
		pose.refresh(b)
	# The head's share of the turn comes on top of the chest's
	var rest := _head_yaw - _chest_yaw
	var parts := rig.neck.size() * 0.8 + 1.2
	by = Quaternion(UP, rest * 0.8 / parts)
	for b: int in rig.neck:
		pose.turn_bone(b, by)
		pose.refresh(b)
	var aside := Vector3(cos(loco.yaw + _head_yaw), 0, -sin(loco.yaw + _head_yaw))
	pose.turn_bone(rig.head, Quaternion(aside, _head_pitch) * Quaternion(UP, rest * 1.2 / parts))
	pose.update(rig.hips)
