class_name MechGait
extends RefCounted
## WITEK-OMEGA's footwork. The feet stay planted where they touched down while the body moves, and a
## foot steps when it is left too far behind (sideways) or after a stride up or down the screen. In
## the air (dash, leap, jet retreat) the feet hang off the body; on landing they drop to the floor.
## The march is stepped to the rules' own footfalls. World units across the screen for `x`.


class Config:
	## body centre → each foot's resting spot
	var stance: float
	## a foot this far from its resting spot steps
	var trigger: float
	var step_time: float
	## a step lands this many seconds of velocity ahead of the resting spot
	var lead: float
	## distance walked up or down the screen per step
	var stride: float

	func _init(s: float, trigger_share: float, time: float, ahead: float, stride_share: float) -> void:
		stance = s
		trigger = s * trigger_share
		step_time = time
		lead = ahead
		stride = s * stride_share


## Foot 0 is the right foot (left on screen), foot 1 the left one.
class Foot:
	var side: float
	var x := 0.0
	## 0 on the floor → 1 at the top of the step (× `height`)
	var lift := 0.0
	var height := 1.0
	## forward swing of the knee during the step
	var swing := 0.0
	var stepping := false
	var k := 0.0
	var from_x := 0.0
	var to_x := 0.0
	var time := 0.3
	var heavy := false

	func plant(at: float) -> void:
		x = at
		lift = 0.0
		height = 1.0
		swing = 0.0
		stepping = false
		k = 0.0
		heavy = false


## A foot touching down; `heavy` for a stomp rather than an ordinary step.
class Footfall:
	var foot: int
	var x: float
	var heavy: bool

	func _init(i: int, at: float, stomp: bool) -> void:
		foot = i
		x = at
		heavy = stomp


var feet: Array[Foot] = [Foot.new(), Foot.new()]
## the feet that touched down in the last frame
var footfalls: Array[Footfall] = []

var _depth := 0.0
var _last := 1
var _idle := 0.0
var _airborne := false
var _march_step := -1


func _init() -> void:
	feet[0].side = -1.0
	feet[1].side = 1.0


func reset(x: float, cfg: Config) -> void:
	for f in feet:
		f.plant(x + f.side * cfg.stance)
	_depth = 0.0
	_idle = 0.0
	_airborne = false
	_march_step = -1


## How far through a step the body is (0 when both feet are down).
func step_phase() -> float:
	return feet[0].k if feet[0].stepping else feet[1].k if feet[1].stepping else 0.0


## −1 or 1 for the side of the foot carrying the weight, 0 when both are down.
func weight_side() -> float:
	return 1.0 if feet[0].stepping else -1.0 if feet[1].stepping else 0.0


## Height curve of a step: quick lift, short hang, then accelerating into the floor.
static func step_lift(k: float) -> float:
	if k <= 0 or k >= 1:
		return 0.0
	var u := 1.0 - k / 0.45 if k < 0.45 else (k - 0.45) / 0.55
	return 1.0 - u * u


func _start_step(i: int, to_x: float, time: float, height: float, from_k := 0.0, heavy := false) -> void:
	var f := feet[i]
	f.stepping = true
	f.k = from_k
	f.from_x = f.x
	f.to_x = to_x
	f.time = maxf(0.05, time)
	f.height = height
	f.heavy = heavy
	_last = i
	_idle = 0.0


func _advance(i: int, dt: float) -> void:
	var f := feet[i]
	f.lift = 0.0
	f.swing = 0.0
	if not f.stepping:
		return
	f.k = minf(1.0, f.k + dt / f.time)
	if f.k >= 1:
		f.stepping = false
		f.x = f.to_x
		footfalls.push_back(Footfall.new(i, f.x, f.heavy))
		return
	f.x = lerpf(f.from_x, f.to_x, smoothstep(0, 0.9, f.k))
	f.lift = step_lift(f.k)
	f.swing = sin(PI * f.k)


## One frame of walking: the body is at `x` moving `vx` across and `vz` up or down the screen.
func walk(dt: float, x: float, vx: float, vz: float, cfg: Config, wide := 1.0) -> void:
	footfalls.clear()
	_march_step = -1
	for i in 2:
		var f := feet[i]
		var rest := x + f.side * cfg.stance * wide
		if _airborne:
			# coming down: a foot still in the air drops to the floor from where it hangs
			if f.lift > 0.02:
				_start_step(i, rest, 0.2, f.lift * f.height, 0.45, true)
			else:
				f.x = rest
		_advance(i, dt)
		if absf(f.x - rest) > cfg.stance * 6: # the boss was moved: plant the feet without stepping
			f.plant(rest)
	_airborne = false
	_depth += absf(vz) * dt
	_idle += dt
	if feet[0].stepping or feet[1].stepping:
		return
	var ahead := x + vx * cfg.lead
	var d0 := absf(feet[0].x - (ahead - cfg.stance * wide))
	var d1 := absf(feet[1].x - (ahead + cfg.stance * wide))
	var far := maxf(d0, d1)
	var foot := -1
	if far > cfg.trigger:
		# the foot left furthest behind goes first; a tie alternates
		foot = 1 - _last if absf(d0 - d1) < cfg.trigger * 0.25 else 0 if d0 > d1 else 1
	elif _depth > cfg.stride:
		foot = 1 - _last
	elif _idle > 0.9 and far > cfg.trigger * 0.3:
		foot = 0 if d0 > d1 else 1 # settle into a neat stance after moving
	if foot >= 0:
		_depth = maxf(0.0, _depth - cfg.stride)
		_start_step(foot, ahead + feet[foot].side * cfg.stance * wide + vx * cfg.lead * 0.5, cfg.step_time, 1.0)


## The march: `steps` counts footfalls, the right foot first, each landing on a whole number.
func march(x: float, steps: float, cfg: Config, height: float) -> void:
	footfalls.clear()
	_airborne = false
	var n := int(steps)
	for i in 2:
		feet[i].x = x + feet[i].side * cfg.stance
	if _march_step >= 0 and n > _march_step:
		footfalls.push_back(Footfall.new(_march_step % 2, feet[_march_step % 2].x, true))
	_march_step = n
	_last = n % 2
	var up := feet[_last]
	up.stepping = true
	up.k = steps - n
	up.height = height
	up.lift = step_lift(up.k)
	up.swing = sin(PI * up.k)
	feet[1 - _last].plant(feet[1 - _last].x)


## In the air: the feet hang off the body, lifted `lift` and shifted `trail` across the screen.
func air(x: float, cfg: Config, lift: float, spread: float, trail: float) -> void:
	footfalls.clear()
	_airborne = true
	_march_step = -1
	for f in feet:
		f.plant(x + f.side * cfg.stance * spread + trail)
		f.lift = lift


## A damped spring for the body's bob, sway and landing squash.
class Spring:
	var x := 0.0
	var v := 0.0
	var stiffness: float
	var damping: float

	func _init(k: float, c: float) -> void:
		stiffness = k
		damping = c

	func step(target: float, dt: float) -> float:
		var n := maxi(1, ceili(dt / 0.02))
		for i in n:
			v += (-stiffness * (x - target) - damping * v) * dt / n
			x += v * dt / n
		return x

	func kick(speed: float) -> void:
		v += speed

	func reset() -> void:
		x = 0.0
		v = 0.0
