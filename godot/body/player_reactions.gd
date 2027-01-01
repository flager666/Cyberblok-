class_name PlayerReactions
extends RefCounted
## How Fagatka answers to what is around her and to what she has been through: hands against a wall
## she runs into, a shoulder drawn back beside people and a glance at them, breath after a long run, a
## hunch in the rain, her balance lost and caught again, and the manner the story gives her. Looks
## only: nothing here changes where or how fast she goes. Everything draws back while a scene, a
## gesture or a thing in her hand needs her body (`busy`).

## Seconds of running until she is out of breath, well and weak; and until she has it back
const RUN_OUT := 13.0
const RUN_OUT_WEAK := 6.0
const GET_BACK := 9.0
## So much of it goes unnoticed
const BREATH_FROM := 0.4
## Breaths per second: just noticeable, and spent
const BREATH_RATE := [0.45, 0.72]
## Rain: how long she still minds it a lot, and what stays (0..1)
const RAIN_FRESH := 5.0
const RAIN_USED_TO := 0.6
## Beside people: from how far she draws her shoulder back (tiles, middle to middle), and how much
const PASS_FROM := 1.4
const PASS_CLOSE := 0.9
const PASS_TURN := 0.4
const PASS_TILT := 0.055
## Glances: from how far, how far round, how long; the same person again after, somebody else after
const GLANCE_FROM := 3.4
const GLANCE_ROUND := 1.35
const GLANCE := 1.5
const GLANCE_AGAIN := 14.0
const GLANCE_NEXT := 2.2
## What each manner does on top of the way she walks: stoop, nod, shrug, guard, crouch
const MANNERS := {
	&"free": [0.0, 0.0, 0.0, 0.0, 0.0],
	&"sleepy": [0.07, 0.1, -0.09, 0.0, 0.0],
	&"wary": [0.1, 0.0, 0.08, 0.7, 0.012],
	&"bold": [-0.035, -0.03, -0.05, 0.0, 0.0],
}
const MANNER_RATE := 3.0
## Wary, she looks aside this often and for so long (seconds), this far round (radians)
const ASIDE_EVERY := [2.4, 4.6]
const ASIDE_FOR := [0.75, 1.25]
const ASIDE_ROUND := [0.65, 1.05]
const ASIDE_FAR := 4.0
const EYES := 1.35
## She has to come at a wall this fast (tiles/s) and this squarely (cosine) to put a hand up
const BRACE_FROM := 1.05
const BRACE_SQUARE := 0.75
## Faster than this it takes both hands, unless she comes slantwise and slides along
const BRACE_BOTH := 1.9
const BRACE_STRAIGHT := 0.95
const BRACE_ALONG := 0.22
## The hands go up this long before she is there
const BRACE_AHEAD := 0.26
const BRACE_UP := 0.2
const BRACE_OFF := 0.38
const BRACE_HOLD := 1.1
const BRACE_HEIGHT := 1.13
## Hands to the side of the middle, and how far from there the wall may be (tiles)
const BRACE_APART := 0.17
const BRACE_NEAR := 0.16
const BRACE_FAR := 0.62
## How far she tips towards the wall, running into it flat out (radians)
const BRACE_GIVE := 0.17
## So long at a full run (seconds, tiles/s) and a sudden stop takes a moment to get over
const FULL_RUN := 1.95
const RAN_FOR := 1.0
## Running into a wall or somebody at this speed she is thrown back (tiles/s)
const THROWN_FROM := 1.9
## This close to where the way ends somebody stands there, not a wall (tiles)
const IN_THE_WAY := 0.85
## Out of breath or weak, running, she stumbles after this long, and not again for so long (seconds)
const STUMBLE_AFTER := [2.5, 7.0]
const STUMBLE_AGAIN := 12.0
const STUMBLE_SPENT := 0.97
const STUMBLE_SPENT_WEAK := 0.4


class Person:
	var id: String
	## Between the eyes (world)
	var head: Vector3

	func _init(who := "", at := Vector3.ZERO) -> void:
		id = who
		head = at


class Surroundings:
	var at := Vector3.ZERO
	var loco: Locomotion
	## Speed over the ground
	var speed := 0.0
	## Where the controls send her, as a yaw, or NAN
	var go := NAN
	var people: Array[Person] = []
	## Somebody she has just run into
	var bumped: Person
	var rain := false
	var weak := false
	var manner := &"free"
	var busy := false
	## (x, z) → may the middle of her body be there?
	var walkable: Callable
	## (from, way, far) → the first solid point that way, or null. Asked once per wall.
	var probe: Callable


class Brace:
	var hands: Array[BodyWish.Reach] = []
	var t := 0.0
	## Where she stands against the wall, and into it as a yaw
	var x: float
	var z: float
	var way: float
	var speed: float
	## When she got there, and when she lets go again (-1: not yet)
	var hit := -1.0
	var back := -1.0
	var from := 0.0


var brace: Array[BodyWish.Reach] = []
var posture := BodyWish.Posture.new()
var sway: BodyWish.Sway
var thrown: BodyWish.Thrown
var watch := Vector3.ZERO
var watch_weight := 0.0

## 0: rested, 1: spent
var _spent := 0.0
var _phase := 0.0
var _wet_for := 0.0
var _breath := Eased.new(5)
var _wet := Eased.new(4)
var _slump := Eased.new(3.5)
var _pass := Eased.new(9)
var _give := Eased.new(16)
var _watching := Eased.new(9)
var _manner: Array[Eased] = []
## A glance to the side, at nothing: until when (-1: none)
var _aside := -1.0
var _next_aside: float = ASIDE_EVERY[0]
var _asides := 0
var _balance := Balance.new(true)
var _ran_for := 0.0
var _ran_at := 0.0
var _stumble_in: float = STUMBLE_AFTER[0]
var _stumbles := 0
var _brace: Brace
## The wall ahead has had its answer; the next one comes when the way has been free again
var _braced := false
## Somebody stands where she is running: who, how fast she comes, since when
var _meets: Person
var _meets_speed := 0.0
var _meets_t := 0.0
var _clock := 0.0
var _glance := ""
var _glance_until := 0.0
var _next_glance := 0.0
var _seen := {}


func _init() -> void:
	sway = _balance.sway
	for i: int in 5:
		_manner.append(Eased.new(MANNER_RATE))


## Another room: nothing there is known yet. She is as tired as before.
func reset() -> void:
	_brace = null
	_braced = false
	_glance = ""
	_aside = -1
	_seen.clear()
	_next_glance = _clock + 0.6
	_next_aside = _clock + 1.2
	_wet_for = 0
	_ran_for = 0
	_meets = null
	_balance.reset()
	for e: Eased in [_pass, _give, _watching]:
		e.reset()


func update(dt: float, s: Surroundings) -> void:
	_clock += dt
	_update_brace(dt, s)
	_update_balance(dt, s)
	_update_glance(dt, s)
	_update_posture(dt, s)


static func _smooth(x: float) -> float:
	return smoothstep(0, 1, x)


## Seen from her: to the left, ahead.
static func _seen_from(s: Surroundings, to: Vector3) -> Vector2:
	var x := to.x - s.at.x
	var z := to.z - s.at.z
	var c := cos(s.loco.yaw)
	var n := sin(s.loco.yaw)
	return Vector2(x * c - z * n, x * n + z * c)


func _update_posture(dt: float, s: Surroundings) -> void:
	var speed := s.speed
	var runs := speed >= Locomotion.RUNS_FROM or (s.weak and speed > 1.5)
	var moving := _smooth(speed / 0.9)
	_spent = clampf(_spent + (dt / (RUN_OUT_WEAK if s.weak else RUN_OUT) if runs else -dt / GET_BACK), 0, 1)
	var short := _smooth((_spent - BREATH_FROM) / (0.85 - BREATH_FROM))
	# Running, the recording breathes for her
	var breath := _breath.to(0.0 if s.busy or runs else short * (1.0 - 0.45 * moving), dt)
	_phase = fmod(_phase + TAU * lerpf(BREATH_RATE[0], BREATH_RATE[1], short) * dt, TAU)
	# In quickly, out slowly
	var air := sin(_phase + 0.45 * sin(_phase))

	_wet_for = _wet_for + dt if s.rain else 0.0
	var minds := 1.0 - (1.0 - RAIN_USED_TO) * _smooth((_wet_for - RAIN_FRESH) / 4.0)
	var wet := _wet.to(minds if s.rain and not s.busy else 0.0, dt)
	var slump := _slump.to(1.0 - 0.7 * moving if s.weak and not s.busy else 0.0, dt)

	var close := 0.0
	for p: Person in s.people:
		var to := _seen_from(s, p.head)
		var near := _smooth((PASS_FROM - Vector2(p.head.x - s.at.x, p.head.z - s.at.z).length()) / (PASS_FROM - PASS_CLOSE))
		var beside := _smooth((1.0 - absf(to.y)) / 0.6) * _smooth(absf(to.x) / 0.35)
		if near * beside > absf(close):
			close = near * beside * signf(to.x)
	var passing := _pass.to(0.0 if s.busy else close * _smooth((speed - 0.3) / 0.6), dt)

	# Running, a run is a run; and what the rain does to her shoulders is enough
	var own: Array = MANNERS[&"free" if s.busy else s.manner]
	var slow := 1.0 - _smooth(speed - 1.6)
	var stoop := _manner[0].to(own[0] * slow, dt)
	var nod := _manner[1].to(own[1] * slow, dt)
	var shrug := _manner[2].to(own[2] * (1.0 - wet), dt)
	var guard := _manner[3].to(own[3] * slow * moving, dt)
	var crouch := _manner[4].to(own[4] * slow * moving, dt)

	var lean := _balance.lean
	posture.stoop = breath * (0.23 - 0.065 * air) + wet * 0.17 + slump * 0.09 + _give.value + stoop + lean.stoop
	posture.nod = breath * (0.14 - 0.07 * air) + wet * 0.24 + slump * 0.09 - _give.value * 0.4 + nod + lean.nod
	posture.shrug = breath * (0.06 + 0.11 * air) + wet * 0.24 - slump * 0.04 + shrug
	posture.guard = maxf(guard, lean.guard)
	posture.wide = lean.wide
	posture.crouch = crouch + lean.crouch
	posture.turn = passing * PASS_TURN + lean.turn
	posture.tilt = -passing * PASS_TILT + lean.tilt


func _update_balance(dt: float, s: Surroundings) -> void:
	if s.busy:
		_balance.drop()
	else:
		if s.bumped and s.speed > THROWN_FROM and _balance.playing != &"bump":
			_bump_into(s.bumped, s, s.speed)
		_run_on(dt, s)
	if _meets:
		_meets_t += dt
		var there := not is_nan(s.go) and s.loco.speed <= 0.5 and s.loco.mode == Locomotion.MOVE
		if there and _meets_speed > THROWN_FROM and not s.busy:
			_bump_into(_meets, s, _meets_speed)
		if there or s.busy or _meets_t > 0.5:
			_meets = null
	_balance.update(dt, s.go)
	thrown = _balance.thrown if _balance.thrown.much > 1e-3 else null


## What a run may end in: a sudden stop, or a toe that catches when she is spent.
func _run_on(dt: float, s: Surroundings) -> void:
	var loco := s.loco
	if s.speed > FULL_RUN and loco.mode == Locomotion.MOVE:
		_ran_for += dt
		_ran_at = s.speed
	elif _ran_for > 0.0:
		if _ran_for > RAN_FOR and is_nan(s.go) and loco.mode == Locomotion.STAND and not _brace and not _balance.playing:
			_balance.lose(&"brake", loco.yaw, _ran_at / 2.9, 1 if _stumbles % 2 else -1, NAN)
		_ran_for = 0
	var spent := _spent >= (STUMBLE_SPENT_WEAK if s.weak else STUMBLE_SPENT)
	if not spent or _ran_for < RAN_FOR or absf(loco.yaw_rate) > 0.8 or _brace or _balance.playing:
		return
	_stumble_in -= dt
	if _stumble_in > 0.0:
		return
	_stumbles += 1
	_stumble_in = STUMBLE_AGAIN + (STUMBLE_AFTER[1] - STUMBLE_AFTER[0]) * absf(sin(_stumbles * 12.9898))
	_balance.lose(&"stumble", loco.yaw, 1, 1 if _stumbles % 2 else -1, s.go)


## The shoulder on that side springs back, she goes to the other one and looks at them.
func _bump_into(who: Person, s: Surroundings, speed: float) -> void:
	var side := 1 if _seen_from(s, who.head).x >= 0.0 else -1
	_glance = who.id
	_glance_until = _clock + 1.0
	watch = who.head
	# Mostly to the side, a little back
	_balance.lose(&"bump", s.loco.yaw - side * 1.95, speed / 2.9, side, s.go)


func _update_glance(dt: float, s: Surroundings) -> void:
	if _glance:
		var who: Person
		for p: Person in s.people:
			if p.id == _glance:
				who = p
				break
		if who == null or s.busy or _clock > _glance_until or _round_to(s, who) > GLANCE_ROUND + 0.35:
			_seen[_glance] = _clock
			_next_glance = _clock + GLANCE_NEXT
			_glance = ""
		else:
			watch = who.head
	elif not s.busy and _clock > _next_glance:
		var nearest := INF
		for p: Person in s.people:
			var far := Vector2(p.head.x - s.at.x, p.head.z - s.at.z).length()
			if far < GLANCE_FROM and far > 0.4 and far < nearest and _round_to(s, p) < GLANCE_ROUND and _clock - _seen.get(p.id, -INF) > GLANCE_AGAIN:
				nearest = far
				_glance = p.id
				watch = p.head
		if _glance:
			# Not each time equally long
			_glance_until = _clock + GLANCE * (0.75 + 0.5 * absf(sin(_clock * 7.3)))
	if _glance:
		_aside = -1
	else:
		_look_aside(s)
	var goal := 0.0
	if _glance:
		goal = 0.85 - 0.45 * _smooth((s.speed - 1.6) / 1.2)
	elif _aside >= 0.0:
		goal = 0.8
	watch_weight = _watching.to(goal, dt)
	if watch_weight <= 0.004:
		watch_weight = 0


static func _round_to(s: Surroundings, p: Person) -> float:
	return absf(Locomotion.wrapped(atan2(p.head.x - s.at.x, p.head.z - s.at.z) - s.loco.yaw))


## Wary, she makes sure nobody comes from the sides; each time a little differently.
func _look_aside(s: Surroundings) -> void:
	if s.manner != &"wary" or s.busy or s.speed < 0.5 or s.speed > 1.9:
		_aside = -1
		_next_aside = maxf(_next_aside, _clock + 0.8)
	elif _aside >= 0.0:
		if _clock >= _aside:
			_aside = -1
			_next_aside = _clock + _between(ASIDE_EVERY, 1)
	elif _clock > _next_aside and _watching.value < 0.02:
		# One side, then the other; now and then the same one again
		_asides += 1
		var side := 1 if (_asides % 2 == 0) == (_chance(2) > 0.2) else -1
		var way := s.loco.yaw + side * _between(ASIDE_ROUND, 3)
		watch = Vector3(s.at.x + sin(way) * ASIDE_FAR, EYES, s.at.z + cos(way) * ASIDE_FAR)
		_aside = _clock + _between(ASIDE_FOR, 4)


func _chance(salt: int) -> float:
	var x := sin((_asides + 1) * 12.9898 + salt * 78.233) * 43758.5453
	return x - floorf(x)


func _between(span: Array, salt: int) -> float:
	return span[0] + (span[1] - span[0]) * _chance(salt)


func _update_brace(dt: float, s: Surroundings) -> void:
	var b := _brace
	if b == null:
		_give.to(0, dt, 6)
		if not s.busy:
			_brace = _see_wall(s)
		brace = _brace.hands if _brace else ([] as Array[BodyWish.Reach])
		return
	b.t += dt
	var into := not is_nan(s.go) and absf(Locomotion.wrapped(s.go - b.way)) < 1.05
	var away := (b.x - s.at.x) * sin(b.way) + (b.z - s.at.z) * cos(b.way)
	if b.hit < 0.0 and (away < 0.07 or (s.speed < 0.6 and b.t > 0.1)):
		b.hit = b.t
		if b.speed > THROWN_FROM and away < 0.2 and not s.busy:
			_balance.lose(&"rebound", b.way + PI, b.speed / 2.9, 1, s.go)
	var held := b.t - b.hit if b.hit >= 0.0 else 0.0
	var along := absf((s.at.x - b.x) * cos(b.way) - (s.at.z - b.z) * sin(b.way))
	var left := b.hit >= 0.0 and (away > 0.3 or along > BRACE_ALONG)
	var over := s.busy or not into or left or held > BRACE_HOLD or (b.hit < 0.0 and b.t > 1.0)
	if b.back < 0.0 and over and (b.hit < 0.0 or held > 0.12 or left or s.busy):
		b.back = b.t
		b.from = b.hands[0].weight
	var weight := UseAction.swing(b.t / BRACE_UP) if b.back < 0.0 else b.from * (1.0 - UseAction.swing((b.t - b.back) / BRACE_OFF))
	for h: BodyWish.Reach in b.hands:
		h.weight = weight
	# The arms take it up: she tips towards the wall and comes back
	_give.to(BRACE_GIVE * minf(1, b.speed / 2.9) if b.hit >= 0.0 and held < 0.13 else 0.0, dt, 16.0 if held < 0.13 else 6.0)
	if b.back >= 0.0 and b.t - b.back >= BRACE_OFF:
		_brace = null
	brace = _brace.hands if _brace else ([] as Array[BodyWish.Reach])


## A wall right ahead that she will not get past.
func _see_wall(s: Surroundings) -> Brace:
	var speed := s.loco.pace()
	if speed < BRACE_FROM or is_nan(s.go) or s.loco.mode != Locomotion.MOVE:
		return null
	var dx := s.loco.vx / speed
	var dz := s.loco.vz / speed
	var x := s.at.x
	var z := s.at.z
	var far := speed * BRACE_AHEAD
	var stop := 0.0
	while stop < far and s.walkable.call(x + dx * stop, z + dz * stop):
		stop += 0.04
	if stop >= far:
		_braced = false
	if stop >= far or _braced:
		return null
	# Walls run along the tiles: which way is this one closed?
	var past := stop + 0.03
	var along_x: bool = s.walkable.call(x + dx * past, z + dz * (stop - 0.05))
	var along_z: bool = s.walkable.call(x + dx * (stop - 0.05), z + dz * past)
	var by_x := absf(dx) > absf(dz) if along_x == along_z else along_z
	var way := Vector3(signf(dx), 0, 0) if by_x else Vector3(0, 0, signf(dz))
	var yaw := atan2(way.x, way.z)
	var square := dx * way.x + dz * way.z
	if square < BRACE_SQUARE or absf(Locomotion.wrapped(s.go - yaw)) > 0.8:
		return null
	var at := Vector3(x + dx * maxf(0, stop - 0.04), BRACE_HEIGHT, z + dz * maxf(0, stop - 0.04))
	for p: Person in s.people:
		var to := p.head - at
		if Vector2(to.x, to.z).length() < IN_THE_WAY and to.x * way.x + to.z * way.z > 0.3:
			# Nobody puts their hands on people
			_braced = true
			_meets = p
			_meets_speed = speed
			_meets_t = 0
			return null
	var hands: Array[BodyWish.Reach] = []
	for side: int in [-1, 1]:
		var from := at + Vector3(way.z, 0, -way.x) * BRACE_APART * side
		var point: Variant = s.probe.call(from, way, BRACE_FAR)
		if point == null or point.distance_to(from) < BRACE_NEAR:
			continue
		var r := BodyWish.Reach.new()
		r.side = side
		r.point = point
		r.grip = &"flat"
		r.into = way
		hands.append(r)
	# Also when there is nothing to lean on: asked once per wall
	_braced = true
	if hands.is_empty():
		return null
	if hands.size() == 2 and (speed < BRACE_BOTH or square < BRACE_STRAIGHT):
		# One will do: the one that is nearer to it
		hands.remove_at(0 if Locomotion.wrapped(yaw - s.loco.yaw) > 0.12 else 1)
	var b := Brace.new()
	b.hands = hands
	b.x = at.x
	b.z = at.z
	b.way = yaw
	b.speed = speed
	return b
