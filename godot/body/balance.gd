class_name Balance
extends RefCounted
## Losing her balance and catching it: the trunk goes on when the legs have stopped, a shoulder is
## knocked back, a toe catches the ground. Each is a short score of leans that plays on top of
## whatever moves her, and it is dropped the moment the player wants something else.

## Points: seconds and how much, from one extreme to the next; everything starts from nothing.
## turn and tilt go towards the side it came from; hips along the way she is thrown (tiles), across
## to the side of it; foot: from, to (seconds), how far (tiles) one foot goes that way as well.
const SCORES := {
	# From a run to a stand: the legs hold, the trunk tips over them, one more step catches it
	&"brake": {
		lasts = 1.45,
		stoop = [Vector2(0.14, -0.03), Vector2(0.52, 0.52), Vector2(1, -0.08), Vector2(1.42, 0)],
		nod = [Vector2(0.14, 0), Vector2(0.52, -0.24), Vector2(1, 0.05), Vector2(1.42, 0)],
		turn = [Vector2(0.5, 0.1), Vector2(1.2, 0)],
		wide = [Vector2(0.14, 0), Vector2(0.44, 0.6), Vector2(0.62, 0.45), Vector2(1.05, 0)],
		crouch = [Vector2(0.2, 0), Vector2(0.55, 0.05), Vector2(1.15, 0)],
		hips = [Vector2(0.22, 0), Vector2(0.58, 0.095), Vector2(1.12, -0.012), Vector2(1.45, 0)],
		foot = Vector3(0.24, 0.86, 0.2),
	},
	# The arms push her off a wall: a step back
	&"rebound": {
		lasts = 1.6,
		stoop = [Vector2(0.16, 0), Vector2(0.42, -0.09), Vector2(0.85, 0.02), Vector2(1.3, 0)],
		nod = [Vector2(0.16, 0.05), Vector2(0.42, 0.08), Vector2(1, 0)],
		crouch = [Vector2(0.14, 0.03), Vector2(0.44, 0.045), Vector2(1.1, 0)],
		hips = [Vector2(0.12, 0), Vector2(0.42, 0.09), Vector2(1.1, 0.05), Vector2(1.5, 0)],
		foot = Vector3(0.1, 1.18, 0.2),
	},
	# Into somebody: the shoulder springs back, a step to the side
	&"bump": {
		lasts = 1.15,
		stoop = [Vector2(0.12, 0.08), Vector2(0.5, -0.02), Vector2(0.9, 0)],
		turn = [Vector2(0.13, 0.62), Vector2(0.52, -0.1), Vector2(0.95, 0)],
		tilt = [Vector2(0.15, -0.13), Vector2(0.55, 0.03), Vector2(0.95, 0)],
		guard = [Vector2(0.18, 0.6), Vector2(0.45, 0.45), Vector2(0.95, 0)],
		crouch = [Vector2(0.2, 0.03), Vector2(0.8, 0)],
		hips = [Vector2(0.2, 0.1), Vector2(0.5, 0.11), Vector2(1.1, 0)],
		foot = Vector3(0.03, 0.74, 0.19),
	},
	# A toe catches: over she goes, the arms fly out, and a few steps later she has it back
	&"stumble": {
		lasts = 1.25,
		stoop = [Vector2(0.2, 0.36), Vector2(0.5, 0.24), Vector2(0.95, -0.03), Vector2(1.25, 0)],
		nod = [Vector2(0.2, -0.05), Vector2(0.55, 0.1), Vector2(1.1, 0)],
		turn = [Vector2(0.18, 0.2), Vector2(0.5, -0.14), Vector2(0.95, 0)],
		tilt = [Vector2(0.22, 0.12), Vector2(0.55, -0.06), Vector2(1, 0)],
		wide = [Vector2(0.18, 0.8), Vector2(0.5, 0.65), Vector2(1.05, 0)],
		crouch = [Vector2(0.08, 0), Vector2(0.28, 0.075), Vector2(0.6, 0.02), Vector2(0.95, 0)],
		hips = [Vector2(0.22, 0.05), Vector2(0.8, 0)],
		across = [Vector2(0.3, 0.09), Vector2(0.75, -0.04), Vector2(1.2, 0)],
	},
}
## With the recordings at hand these two are played instead: trunk, head and arms do what an actor
## did. taken: the take, from: where it starts (seconds), pace: how fast it plays, much: how much of
## it she takes over. The actor goes over to his left in both.
const TAKEN := {
	&"bump": {
		lasts = 1.15,
		taken = "bump", from = 0.2, pace = 1.1,
		much = [Vector2(0.16, 0.6), Vector2(0.5, 0.52), Vector2(1.12, 0)],
		turn = [Vector2(0.13, 0.5), Vector2(0.52, -0.05), Vector2(0.95, 0)],
		crouch = SCORES[&"bump"].crouch,
		hips = SCORES[&"bump"].hips,
		foot = SCORES[&"bump"].foot,
	},
	&"stumble": {
		lasts = 1.25,
		taken = "stumble", from = 0.15, pace = 1.2,
		much = [Vector2(0.22, 0.72), Vector2(0.55, 0.62), Vector2(1.22, 0)],
		crouch = SCORES[&"stumble"].crouch,
		hips = SCORES[&"stumble"].hips,
		across = SCORES[&"stumble"].across,
	},
}
## She follows the score this closely, and lets go of it this fast when it is dropped (1/s)
const FOLLOW := 24.0
const LET_GO := 9.0
## Another way than the one she went when it happened: the player has other plans
const OTHER_WAY := 0.7
const LEANS: Array[StringName] = [&"stoop", &"nod", &"turn", &"tilt", &"guard", &"wide", &"crouch"]

var lean := BodyWish.Posture.new()
var sway := BodyWish.Sway.new()
## What she does of a recording at the moment
var thrown := BodyWish.Thrown.new()
## What goes on, &"" for nothing
var playing := &""
var _t := 0.0
var _way := 0.0
var _hard := 0.0
var _side := 1.0
var _go := NAN
var _leans: Array[Eased] = []
var _hips: Array[Eased] = [Eased.new(FOLLOW), Eased.new(FOLLOW)]
var _share := Eased.new(FOLLOW)
var _score := {}
## Her arms are free to do what the actor's did
var _records := false


func _init(records := false) -> void:
	_records = records
	for i: int in LEANS.size():
		_leans.append(Eased.new(FOLLOW))


## `way`: where it throws her (yaw), `hard` 0..1, `side`: where it came from (1: her left),
## `go`: where she is being sent at that moment.
func lose(kind: StringName, way: float, hard: float, side: float, go: float) -> void:
	playing = kind
	_score = SCORES[kind]
	if _records and kind in TAKEN and MotionLibrary.get_it().find(TAKEN[kind].taken):
		_score = TAKEN[kind]
	_t = 0
	_way = way
	_hard = minf(1, hard)
	_side = side
	_go = go


func drop() -> void:
	playing = &""


func reset() -> void:
	playing = &""
	thrown.much = 0
	_share.reset()
	for e: Eased in _leans + _hips:
		e.reset()


func update(dt: float, go: float) -> void:
	if playing:
		_t += dt
		if _t > _score.lasts or _is_over(go):
			playing = &""
	var score: Dictionary = _score if playing else {}
	var rate := FOLLOW if playing else LET_GO
	for i: int in LEANS.size():
		var key := LEANS[i]
		var side := _side if key == &"turn" or key == &"tilt" else 1.0
		lean.set(key, _leans[i].to(_at(score, key) * _hard * side, dt, rate))
	if score.has(&"taken"):
		# Another one while the last still fades: she goes on with that
		thrown.take = score.taken
		thrown.mirror = _side == (1.0 if playing == &"bump" else -1.0)
		thrown.at = score.from + _t * score.pace
	thrown.much = _share.to(_at(score, &"much") * _hard, dt, rate)
	var along := _at(score, &"hips") * _hard
	# To her left of the way she goes
	var across := _at(score, &"across") * _hard * _side
	var s := sin(_way)
	var c := cos(_way)
	sway.x = _hips[0].to(s * along + c * across, dt, rate)
	sway.z = _hips[1].to(c * along - s * across, dt, rate)
	var foot: Vector3 = score.get(&"foot", Vector3.ZERO)
	sway.catches = foot.z > 0.0 and _t >= foot.x and _t < foot.y
	sway.foot = Vector2(s, c) * foot.z * _hard if sway.catches else Vector2.ZERO


func _at(score: Dictionary, key: StringName) -> float:
	var from := Vector2.ZERO
	for to: Vector2 in score.get(key, []):
		if _t < to.x:
			return lerpf(from.y, to.y, smoothstep(from.x, to.x, _t))
		from = to
	return from.y


## Has the player made another move since?
func _is_over(go: float) -> bool:
	if is_nan(go):
		return playing == &"stumble"
	return is_nan(_go) or absf(Locomotion.wrapped(go - _go)) > OTHER_WAY
