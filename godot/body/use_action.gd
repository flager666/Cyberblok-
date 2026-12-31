class_name UseAction
extends RefCounted
## Fagatka uses things with her hands: she steps up to one, turns to it, and what it does happens the
## moment she touches it. Runs one such motion from the press of the button until her arm hangs again.

## How she uses each kind of thing: grip, where along its height she touches it (tiles over the
## floor), whether from above. A kind that is not here is not touched: people, ways out.
const MOTIONS := {
	"door": [&"grip", 0.88, false],
	"shed_door": [&"grip", 0.88, false],
	"coolant_valve": [&"grip", 0.9, false],
	"terminal": [&"press", 0.92, false],
	"console": [&"press", 0.92, false],
	"vending": [&"press", 1.02, false],
	"router": [&"press", 1.0, false],
	"camera": [&"press", 1.05, false],
	"crypto_miner": [&"press", 0.9, false],
	"street_junction": [&"press", 0.95, false],
	"transformer_station": [&"press", 0.95, false],
	"inpost_locker": [&"press", 1.02, false],
	"crt_stack": [&"press", 0.95, false],
	"streetlamp": [&"flat", 1.0, false],
	"apocalypse_board": [&"flat", 1.12, false],
	"cyber_goat": [&"flat", 0.7, true],
	"bed": [&"flat", 0.5, true],
	"ddr4": [&"grip", 0.4, true],
	"bigos": [&"grip", 0.4, true],
	"jacket": [&"grip", 0.95, false],
	"vent_stash": [&"grip", 0.4, true],
	"ewaste_pile": [&"grip", 0.4, true],
	"synth_grass": [&"grip", 0.3, true],
	"copper_wires": [&"grip", 0.4, true],
	"kartofel_scrap": [&"grip", 0.4, true],
	"paulina_crate": [&"grip", 0.5, true],
	"danek_jar": [&"grip", 0.6, true],
	"anomaly_cache": [&"grip", 0.4, true],
}

## Below this she bends down for a thing, tiles over the floor
const BEND_BELOW := 0.78
## What a thing does happens this long after the button at the latest; and the same on the clock,
## when frames come so slowly that the game's own time lags behind (seconds)
const TOUCH_AT_MOST := 0.6
const TOUCH_LATEST := 0.9
## An arm needs its time, and a bend its own once she stands still enough for it
const REACH_TIME := 0.4
const BEND_TIME := 0.46
const STILL := 0.7
const FACED := 0.5
## She walks this far to a thing at most (tiles). Further away it is used as it is.
const STEP_MAX := 1.35
## Where a thing is best in front of her: how far ahead, and how far to the side of the hand
const AHEAD := 0.46
const AHEAD_LOW := 0.42
const ASIDE := 0.13
## The hand stays on the thing for a moment, longer when she is still coming closer
const HOLD := 0.13
const HOLD_MAX := 0.4
const LET_GO := 0.42
const GIVE_UP := 1.6
const RISE := 0.85
## Walking off she lets go at once
const LET_GO_QUICKLY := 0.2
## A thing further round than this to the left is taken with the left hand
const LEFT_HAND_FROM := 0.5

## She is at it, from the button until the arm hangs again
var active := false
## The thing has not been touched yet: the controls are hers again once it is
var reaching: bool:
	get:
		return active and not _touched

var _grip := &"press"
var _on_top := false
var _side := -1
var _low := false
## Where she ends up, and which way she faces there
var _place := Vector2.ZERO
var _yaw := 0.0
## Still on its way back from the last thing, the hand goes on to the next one from there
var _from_weight := 0.0
var _from_point := Vector3.ZERO
var _target := Vector3.ZERO
var _point := Vector3.ZERO
var _t := 0.0
## The hand sets off (-1: she is not there yet), and how long it takes to the thing
var _sets_off := -1.0
var _takes := REACH_TIME
## When the hand got there (-1: not yet)
var _held := -1.0
var _there := false
var _touched := false
## Letting go: since when (-1: not), from how firm a hold, and how long it takes
var _back := -1.0
var _back_from := 0.0
var _back_time := 0.0
var _weight := 0.0
var _look := 0.0
var _walked_off := false
var _effect := Callable()
var _reach := BodyWish.Reach.new()
var _bend := BodyWish.Bend.new()


## Starts using a thing that is touched at `point`; `effect` runs once, when she touches it. False when
## it is too far away to show: then the effect is up to the caller.
func begin(motion: Array, point: Vector3, from: Vector3, loco: Locomotion, effect: Callable) -> bool:
	var to := Vector2(point.x - from.x, point.z - from.z)
	var far := to.length()
	var way := atan2(to.x, to.y) if far > 1e-3 else loco.yaw
	var round_by := Locomotion.wrapped(way - loco.yaw)
	var low := point.y < BEND_BELOW
	var out := active and _weight > 0.02
	var side := _side if out else 1 if round_by > LEFT_HAND_FROM and round_by < 2.6 else -1
	var yaw := Locomotion.wrapped(way - side * asin(minf(0.7, ASIDE / maxf(0.2, far))))
	var ahead := far * cos(way - yaw) - (AHEAD_LOW if low else AHEAD)
	if ahead > STEP_MAX:
		return false
	_from_weight = _weight if out else 0.0
	_from_point = _point
	active = true
	_grip = motion[0]
	_on_top = motion[2]
	_target = point
	if not out:
		_point = point
	_low = low
	_side = side
	_yaw = yaw
	var step := maxf(0, ahead)
	_place = Vector2(from.x + sin(yaw) * step, from.z + cos(yaw) * step)
	_t = 0
	_there = step == 0.0
	_touched = false
	_walked_off = false
	_back = -1
	_effect = effect
	_held = -1
	_takes = BEND_TIME if low else REACH_TIME
	# An arm reaches out while she still walks, a bend waits for her feet
	_sets_off = -1.0 if low else clampf(_time_to_get(from, loco) + 0.06, REACH_TIME, TOUCH_AT_MOST) - REACH_TIME
	return true


## Plays the way there in advance: how long until she stands in front of it.
func _time_to_get(from: Vector3, loco: Locomotion) -> float:
	var s := loco.copy()
	var there := _there
	var t := 0.0
	while t < TOUCH_AT_MOST:
		var wish := steer(from, s)
		if wish == null:
			break
		s.step(wish, 1.0 / 60.0)
		from += Vector3(s.vx, 0, s.vz) / 60.0
		t += 1.0 / 60.0
		if _there and absf(Locomotion.wrapped(_yaw - s.yaw)) < 0.4:
			break
	_there = there
	return t


## What moves her instead of the controls, or null when they have her.
func steer(from: Vector3, loco: Locomotion, blocked := false) -> Locomotion.Wish:
	if not active or _back >= 0.0:
		return null
	var to := Vector2(_place.x - from.x, _place.y - from.z)
	var left := to.x * sin(_yaw) + to.y * cos(_yaw)
	if left < 0.05 or blocked:
		_there = true
	if not _there:
		return Locomotion.Wish.new(atan2(to.x, to.y) if to.length() > 1e-4 else NAN, minf(1.9, sqrt(9.0 * left) + 0.15))
	if _sets_off < 0.0 and loco.mode == Locomotion.STAND and loco.speed < STILL and absf(Locomotion.wrapped(_yaw - loco.yaw)) < FACED:
		_sets_off = _t
	return Locomotion.Wish.new(NAN, 0, _yaw, true)


## The button again, or no time to wait: what the thing does happens now.
func skip() -> void:
	if reaching:
		_touch()
	if active and _back < 0.0:
		_let_go(LET_GO)


## What the thing does happens now; her hand goes on.
func hurry() -> void:
	if reaching:
		_touch()


## Something else came up: the hand goes back and nothing happens.
func cancel() -> void:
	if reaching:
		_effect = Callable()
		_touched = true
		_let_go(LET_GO_QUICKLY)


## Forgets everything at once: another room, another model.
func reset() -> void:
	active = false
	_effect = Callable()
	_back = -1
	_weight = 0


## `walking`: the controls ask her to go somewhere. `busy`: a gesture has her body.
func update(dt: float, walking := false, busy := false) -> void:
	if not active:
		return
	_t += dt
	if _on() >= 1.0 and _held < 0.0:
		_held = _t
	if not _touched and (_held >= 0.0 or _t >= TOUCH_AT_MOST):
		_touch()
	if not active:
		return
	if _touched and _back < 0.0:
		var held := _t - _held if _held >= 0.0 else 0.0
		# Something may be in her way: she does not stand and wait for ever
		var never := _held < 0.0 and _t > GIVE_UP
		if walking or busy or never:
			_let_go(LET_GO_QUICKLY)
		elif held >= HOLD and (_there or held >= HOLD_MAX):
			_let_go(RISE if _low else LET_GO)
	elif _back >= 0.0 and (walking or busy) and not _walked_off:
		_let_go(LET_GO_QUICKLY)
	if walking or busy:
		_walked_off = true
	if _back >= 0.0:
		_back += dt
		if _back >= _back_time:
			reset()


## How much of its way the hand has behind it, 0..1.
func _on() -> float:
	return 0.0 if _sets_off < 0.0 else clampf((_t - _sets_off) / _takes + 1e-6, 0, 1)


func _touch() -> void:
	_touched = true
	var effect := _effect
	_effect = Callable()
	if effect:
		effect.call()


func _let_go(time: float) -> void:
	_back = 0
	_back_from = _weight
	_back_time = time


## Starts and ends without a jolt.
static func swing(x: float) -> float:
	var t := clampf(x, 0, 1)
	return t * t * t * (t * (6.0 * t - 15.0) + 10.0)


## Tells her body what to do about it this frame. True when she looks at the thing.
func pose(wish: BodyWish) -> bool:
	if not active:
		return false
	var on := _on()
	if _back < 0.0:
		# Going down, the recorded arm is on its way by itself: only the end of it is aimed
		var w := swing((on - 0.2) / 0.8 if _low else on)
		_weight = _from_weight + (1.0 - _from_weight) * w
		if _from_weight > 0.0:
			_point = _from_point.lerp(_target, w)
		_look = swing(_t / 0.3 if _low else on * 1.6)
	else:
		var u := _back / _back_time
		_weight = _back_from * (1.0 - swing(u * 1.7 if _low and not _walked_off else u))
		_look = minf(_look, 1.0 - swing(u * 1.4))
	_reach.side = _side
	_reach.point = _point
	_reach.on_top = _on_top
	_reach.grip = _grip
	_reach.weight = _weight
	wish.reach = _reach
	if _low and not _walked_off and on > 0.0:
		# Bent down, her head goes with the recording
		_bend.side = _side
		_bend.down = on
		_bend.up = clampf(_back / _back_time, 1e-3, 1) if _back >= 0.0 else 0.0
		wish.bend = _bend
		return false
	wish.watch = _point
	wish.watch_weight = _look
	return true
