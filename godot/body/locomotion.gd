class_name Locomotion
extends RefCounted
## How Fagatka moves over the floor: she only ever moves where she faces, the input turns her body and
## the body takes the motion with it. Nothing starts, turns or stops at once.
## An angle that is not there (no input, nobody to face) is NAN.

enum { STAND, MOVE, TURN, PIVOT }

## Full stick is a natural walk (about 1.28 tiles/s); a sprint is a jog (about 2.9).
const WALK_PACE_FACTOR := 0.58
const SPRINT_SPEED_MULTIPLIER := 2.26
const SPRINT_DEBUFF_MULTIPLIER := 1.6
## From this speed on she runs (tiles/s)
const RUNS_FROM := 2.0

const GROUND_ACCELERATION := 7.5
const BRAKING_DECELERATION := 6.0
const BRAKING_FRICTION := 1.4
## Top turning speed (rad/s) and how fast it builds up and dies down (rad/s²)
const TURN_IN_PLACE := Vector2(8.6, 46)
const TURN_WALKING := Vector2(6.0, 42)
const TURN_RUNNING := Vector2(4.5, 30)
const TURN_FACING := Vector2(4.6, 24)
const TURN_PIVOT := Vector2(9.4, 54)
## From standing, a turn larger than this is stepped round before walking off
const STEP_TURN_ANGLE := 0.87
## On the move, input further behind than this stops and turns instead of walking an arc
const ABOUT_TURN_ANGLE := 2.0
const PIVOT_PLANT_SECONDS := 0.08
const PIVOT_BRAKING := 12.0
const TURN_BRAKING := 12.0
const MOVE_OFF_LEFT := 0.36
## Simulation step: small and fixed, so 30 and 120 frames per second turn and stop alike
const STEP := 1.0 / 240.0

var mode := STAND
## Facing (+sin, +cos) and how fast it changes
var yaw := 0.0
var yaw_rate := 0.0
## Speed along the facing, tiles/s
var speed := 0.0
## What is left of the old motion while she turns against it
var slide_x := 0.0
var slide_z := 0.0
## Resulting velocity
var vx := 0.0
var vz := 0.0
## The turn in progress: signed whole angle, how much of it is done, seconds in it
var turn_total := 0.0
var turn_done := 0.0
var turn_time := 0.0


## What the controls ask for.
class Wish:
	## Direction as a yaw, NAN for none
	var go := NAN
	var target_speed := 0.0
	## Without movement: somebody she turns to
	var face := NAN
	## She turns there as quickly as the controls would turn her
	var quick := false
	## A wall stopped her last frame
	var blocked := false

	func _init(go_yaw := NAN, speed_wanted := 0.0, face_yaw := NAN, quickly := false) -> void:
		go = go_yaw
		target_speed = speed_wanted
		face = face_yaw
		quick = quickly


func _init(facing := 0.0) -> void:
	yaw = facing


func copy() -> Locomotion:
	var c := Locomotion.new(yaw)
	c.mode = mode
	c.yaw_rate = yaw_rate
	c.speed = speed
	c.slide_x = slide_x
	c.slide_z = slide_z
	c.vx = vx
	c.vz = vz
	c.turn_total = turn_total
	c.turn_done = turn_done
	c.turn_time = turn_time
	return c


static func wrapped(angle: float) -> float:
	while angle > PI:
		angle -= TAU
	while angle < -PI:
		angle += TAU
	return angle


func pace() -> float:
	return sqrt(vx * vx + vz * vz)


## 0..1 through the turn in progress, by angle and not by time.
func turn_progress() -> float:
	if mode < TURN or turn_total == 0.0:
		return 1.0
	return clampf(turn_done / turn_total, 0, 1)


## The feet step round under her instead of walking.
func is_turning_on_the_spot() -> bool:
	return (mode == TURN and speed < 0.35) or (mode == PIVOT and speed < 0.9)


## How far she still travels before she stands still, if nothing changes.
func stopping_offset() -> Vector3:
	var slide := sqrt(slide_x * slide_x + slide_z * slide_z) / (2.0 * (PIVOT_BRAKING if mode == PIVOT else TURN_BRAKING))
	var own := speed / (2.0 * BRAKING_DECELERATION + BRAKING_FRICTION * speed) if mode == STAND else 0.0
	return Vector3(slide_x * slide + sin(yaw) * speed * own, 0, slide_z * slide + cos(yaw) * speed * own)


func step(wish: Wish, dt: float) -> void:
	dt = maxf(0, dt)
	var n := maxi(1, ceili(dt / STEP - 1e-6))
	var h := dt / n
	var go := wish.target_speed > 0.0 and not is_nan(wish.go)
	for i: int in n:
		_step_once(wish, go, h)
	vx = sin(yaw) * speed + slide_x
	vz = cos(yaw) * speed + slide_z


func _step_once(wish: Wish, go: bool, h: float) -> void:
	var facing := not go and speed < 0.3 and not is_nan(wish.face)
	var wants := go or facing
	var left := 0.0
	if wants:
		left = wish.go - yaw if go else wish.face - yaw
		if left > PI or left < -PI:
			left = wrapped(left)

	if mode <= MOVE:
		var off := absf(left)
		if go and off > ABOUT_TURN_ANGLE and speed > RUNS_FROM * 0.85 and not wish.blocked:
			_start_turn(PIVOT, left)
		elif go and off > (STEP_TURN_ANGLE if speed < 0.45 else ABOUT_TURN_ANGLE):
			_start_turn(TURN, left)
		elif facing and off > 0.45:
			_start_turn(TURN, left)
		else:
			mode = MOVE if go else STAND

	if mode >= TURN:
		turn_time += h
		if mode == PIVOT and wish.blocked:
			mode = TURN
		var way := signf(turn_total)
		if not wants:
			# Let go half way: she settles where the turn's momentum takes her
			left = way * ((yaw_rate * yaw_rate) / (2.0 * TURN_IN_PLACE.y))
		elif signf(left) != way and absf(left) > 2.4:
			# Nearly opposite: keep going round the way she started
			left += way * TAU
		if signf(left) != way and absf(left) > 0.3:
			_start_turn(TURN, left)
		var turned := 0.0
		if not (mode == PIVOT and turn_time < PIVOT_PLANT_SECONDS):
			turned = _turn_by(left, TURN_PIVOT if mode == PIVOT else TURN_FACING if facing and not wish.quick else TURN_IN_PLACE, h)
		turn_done += turned
		left -= turned
		turn_total = turn_done + left

		var brake := (PIVOT_BRAKING if mode == PIVOT else TURN_BRAKING) * h
		var slide := sqrt(slide_x * slide_x + slide_z * slide_z)
		var keep := (slide - brake) / slide if slide > brake else 0.0
		slide_x *= keep
		slide_z *= keep
		if go:
			if absf(left) < MOVE_OFF_LEFT * absf(turn_total):
				speed = minf(maxf(speed, wish.target_speed), speed + (9.0 if mode == PIVOT else GROUND_ACCELERATION) * h)
		else:
			speed = _braked(h)

		if absf(left) < 0.03 and (wants or absf(yaw_rate) < 0.3):
			mode = MOVE if go else STAND
			speed = maxf(0, speed + slide_x * sin(yaw) + slide_z * cos(yaw))
			slide_x = 0
			slide_z = 0
		return

	if go:
		_turn_by(left, TURN_WALKING.lerp(TURN_RUNNING, clampf((speed - 1.4) / 0.9, 0, 1)), h)
		# Sharp bends are taken slower
		var bend := maxf(0, absf(left) - 0.35) / (ABOUT_TURN_ANGLE - 0.35)
		var target := wish.target_speed * (1.0 - 0.55 * minf(1, bend))
		if speed > target:
			speed = maxf(target, _braked(h))
		else:
			speed = minf(target, speed + GROUND_ACCELERATION * h)
	else:
		# Small corrections while she stands: no steps, just a shift
		_turn_by(left, TURN_IN_PLACE if wish.quick else TURN_FACING, h)
		speed = _braked(h)


func _start_turn(kind: int, angle: float) -> void:
	mode = kind
	turn_total = angle
	turn_done = 0
	turn_time = 0
	# The motion she had carries on along its own line while the body turns
	slide_x += sin(yaw) * speed
	slide_z += cos(yaw) * speed
	speed = 0


func _braked(h: float) -> float:
	var next := speed - (BRAKING_DECELERATION + BRAKING_FRICTION * speed) * h
	return 0.0 if next < 0.02 else next


## Turns towards `left` radians away, speeding up and slowing down; returns the angle turned.
func _turn_by(left: float, tuning: Vector2, h: float) -> float:
	var far := absf(left)
	var change := tuning.y * h
	if far < 1e-4 and absf(yaw_rate) < change:
		yaw_rate = 0
		yaw = wrapped(yaw + left)
		return left
	# The fastest she may turn and still stop in time
	var want := signf(left) * minf(tuning.x, sqrt(1.8 * tuning.y * far))
	yaw_rate += clampf(want - yaw_rate, -change, change)
	var by := yaw_rate * h
	if signf(by) == signf(left) and absf(by) > far:
		by = left
	yaw = wrapped(yaw + by)
	return by


## Speed the controls ask for. `base` comes from the story (see StoryRules), `tilt` is how far the stick is held.
static func target_speed_for(base: float, tilt: float, sprints: bool, worn_out := false) -> float:
	var mag := clampf(tilt, 0, 1)
	if mag <= 0.01:
		return 0.0
	var throttle := 0.4 + mag / 0.45 * 0.25 if mag < 0.45 else 0.65 + (mag - 0.45) / 0.55 * 0.35
	var sprint := (SPRINT_DEBUFF_MULTIPLIER if worn_out else SPRINT_SPEED_MULTIPLIER) if sprints and mag >= 0.45 else 1.0
	return base * WALK_PACE_FACTOR * throttle * sprint


## Room she keeps to walls and things, and the least she makes do with to use one.
const ROOM := [0.28, 0.24, 0.2, 0.16, 0.12]


## The room she has at a spot, as far as she cares: 0 when she cannot stand there at all.
static func room_around(x: float, z: float, walkable: Callable) -> float:
	for m: float in ROOM:
		if (walkable.call(floori(x - m), floori(z - m)) and walkable.call(floori(x + m), floori(z - m))
				and walkable.call(floori(x - m), floori(z + m)) and walkable.call(floori(x + m), floori(z + m))):
			return m
	return 0.0


## The camera behind her turns after her gently when she is steered to a side. `stick`: right, down.
static func camera_follows(cam_yaw: float, her_yaw: float, stick: Vector2, going: float, dt: float) -> float:
	if going < 0.25 or (stick.y > 0.62 and absf(stick.x) < 0.35):
		return cam_yaw
	var off := wrapped(wrapped(her_yaw + PI) - cam_yaw)
	var rate := 2.15 * minf(1, absf(stick.x) * 0.9 + 0.25) * minf(1, going / 2.2)
	return wrapped(cam_yaw + off * (1.0 - exp(-rate * maxf(0, dt))))


## How much of the way from her to the camera is free of walls (0..1).
static func camera_reach(from: Vector2, to: Vector2, size: Vector2, blocked: Callable, least := 1.05) -> float:
	var far := from.distance_to(to)
	if far < 1e-4:
		return 1.0
	var steps := maxi(8, ceili(far / 0.22))
	var free := 1.0
	for i: int in range(1, steps + 1):
		var p := from.lerp(to, float(i) / steps)
		var x := floori(p.x)
		var z := floori(p.y)
		if (p.x < 0.38 or p.y < 0.38 or p.x > size.x - 0.38 or p.y > size.y - 0.38 or blocked.call(x, z)
				or blocked.call(floori(p.x - 0.16), z) or blocked.call(floori(p.x + 0.16), z)
				or blocked.call(x, floori(p.y - 0.16)) or blocked.call(x, floori(p.y + 0.16))):
			free = float(i - 1) / steps
			break
	return maxf(minf(1, least / far), free)
