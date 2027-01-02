class_name GaitAnimator
extends RefCounted
## Fagatka's ready-made movements: standing, four gaits that give way to each other with her speed,
## turns on the spot held by how far she has turned, and one gesture at a time over all of it.
## A stride advances by the way she covers, so that a planted foot moves with the ground.

## Phase (0: left foot furthest forward) at which the left foot has just left the ground
const LEAD_PHASE := 0.7
const LIVING_WALK_STEP := 1.16
## When she has stood for this long (seconds) she looks around or puts her hands on her hips, never the same twice running
const WHILES_AWAY := ["look_calm", "hands_on_hips"]
const LOOKS_AFTER := [14.0, 24.0]

class Gear:
	var action: ClipMixer.Action
	var stride: float
	var cycles: float
	var offset: float
	var contact: float

class Turn:
	var action: ClipMixer.Action
	var pivot: bool
	var left: bool
	var weight := 0.0
	var lead := 0.0

var mixer: ClipMixer
## A turn on the spot, set every frame: null, or [pivot, to the left, how much of it is over]
var turn: Variant = null
## The foot that should leave the ground first when she walks off now
var left_leads := true
## In a conversation she does not look around by herself
var talks := false
## Chance, 0..1; tests put their own here
var chance := randf

var _idle: ClipMixer.Action
var _gears: Array[Gear] = []
var _turns: Array[Turn] = []
var _shifts: Array[Vector2] = []
var _least_cadence: float
var _cycle := 0
var _phase := 0.0
var _move := 0.0
var _gear := 0.0
var _was_moving := false
var _stepped := false

var _one: ClipMixer.Action
var _one_weight := 0.0
var _one_goal := 0.0
var _bored := 0.0
var _bored_at := 0.0
var _looks := false
var _last := -1


## Without a `gait` they only ever stand: the recordings do the walking.
func _init(pose: BonePose, clips: AnimationLibrary, gait: Dictionary, stands := "idle_live") -> void:
	mixer = ClipMixer.new(pose, clips)
	if not gait:
		_idle = mixer.add(stands)
		_idle.weight = 1
		return
	for clip: String in ["walk_easy", "walk_live", "run_easy", "run_live"]:
		var g := Gear.new()
		g.action = _held(clip)
		g.stride = gait[clip].stride * pose.size
		g.cycles = gait[clip].cycles
		g.offset = gait[clip].offset
		g.contact = gait[clip].contact
		_gears.append(g)
	_idle = mixer.add(stands)
	_idle.weight = 1
	for clip: String in ["turn_l", "turn_r", "pivot_l", "pivot_r"]:
		var t := Turn.new()
		t.action = _held(clip)
		t.pivot = clip.begins_with("pivot")
		t.left = clip.ends_with("l")
		_turns.append(t)
	var walk := _gears[1]
	var walks_at := walk.stride * walk.cycles / walk.action.clip.length / LIVING_WALK_STEP
	var run := _gears[3]
	var low := walks_at * 1.45
	var high := maxf(low + 0.1, minf(run.stride * run.cycles / run.action.clip.length * 0.9, walks_at * 2.3))
	var easy := low + (high - low) * 0.22
	_shifts = [Vector2(walks_at * 0.55, walks_at * 1.15), Vector2(low, easy), Vector2(easy, high)]
	_least_cadence = 0.62 * walk.cycles / walk.action.clip.length


func start() -> void:
	_bored_at = _next_look()


func _held(clip: StringName) -> ClipMixer.Action:
	var a := mixer.add(clip)
	a.runs = false
	return a


## Plays a gesture once. False when she does not know it.
func play(clip: StringName) -> bool:
	if not mixer.has(clip):
		return false
	_looks = false
	_wait_again()
	_start(clip)
	return true


func is_gesturing() -> bool:
	return _one != null and (_one_goal > 0.0 or _one_weight > 0.25)


## True once for every foot that came down.
func consume_step() -> bool:
	var s := _stepped
	_stepped = false
	return s


func _start(clip: StringName) -> void:
	if _one:
		mixer.remove(_one)
	_one = mixer.add(clip)
	_one.time = 0
	_one.over = false
	_one.loops = false
	_one_goal = 1


func _next_look() -> float:
	return lerpf(LOOKS_AFTER[0], LOOKS_AFTER[1], chance.call())


func _wait_again() -> void:
	_bored = 0
	_bored_at = _next_look()


func update(dt: float, moves: bool, speed: float) -> void:
	if not _gears:
		mixer.update(dt)
		return
	speed = maxf(0, speed)
	var turning := 0.0
	for t: Turn in _turns:
		var on: bool = turn != null and turn[0] == t.pivot and turn[1] == t.left
		# Eased twice, so the arms set off softly
		var ease_by := 1.0 - exp(-(30.0 if on else 20.0) * dt)
		t.lead += (float(on) - t.lead) * ease_by
		t.weight += (t.lead - t.weight) * ease_by
		if not on and t.weight < 0.002:
			t.weight = 0
		if on:
			t.action.time = clampf(turn[2], 0, 1) * t.action.clip.length * 0.999
		turning += t.weight
	turning = minf(1, turning)

	_move += (float(moves) - _move) * (1.0 - exp(-(10.0 if moves else 7.5) * dt))
	if not moves and _move < 0.002:
		_move = 0
	_look_around(dt, not moves and _move == 0.0 and turning == 0.0)

	var wants := 0.0
	for s: Vector2 in _shifts:
		wants += smoothstep(s.x, s.y, speed)
	_gear += (wants - _gear) * (1.0 - exp(-7.0 * dt))
	var stride := 0.0
	var contact := 0.0
	for i: int in _gears.size():
		stride += _gears[i].stride * _share(i)
		contact += _gears[i].contact * _share(i)

	# Unseen strides wait with the lead foot just off the ground, the other one under her
	var unseen := _move == 0.0 or turning > 0.97 or (moves and not _was_moving and _move < 0.25)
	_was_moving = moves
	if unseen:
		_phase = LEAD_PHASE if left_leads else LEAD_PHASE - 0.5
		_cycle = 0
	else:
		var cadence := speed / stride
		if moves:
			cadence = maxf(cadence, _least_cadence)
		var landed := floori((_phase - contact) * 2.0) != floori((_phase + cadence * dt - contact) * 2.0)
		_phase += cadence * dt
		while _phase >= 1.0:
			_phase -= 1.0
			_cycle = (_cycle + 1) % 1024
		if landed and _move > 0.4 and speed > 0.2:
			_stepped = true

	_one_weight += (_one_goal - _one_weight) * (1.0 - exp(-10.0 * dt))
	if _one:
		if _one_goal == 0.0 and _one_weight < 0.01:
			mixer.remove(_one)
			_one = null
			_one_weight = 0
		else:
			_one.weight = _one_weight
	var base := (1.0 - _one_weight) * (1.0 - turning)
	for t: Turn in _turns:
		t.action.weight = t.weight * (1.0 - _one_weight)
	_idle.weight = (1.0 - _move) * base
	for i: int in _gears.size():
		var g := _gears[i]
		g.action.time = fposmod(fmod(_cycle + _phase, g.cycles) / g.cycles + g.offset, 1.0) * g.action.clip.length
		g.action.weight = _move * _share(i) * base
	mixer.update(dt)
	if _one and _one.over:
		_one_goal = 0


func _share(i: int) -> float:
	return maxf(0, 1.0 - absf(_gear - i))


## Having stood for a while she does one of these; it fades out as soon as she moves or talks.
func _look_around(dt: float, stands: bool) -> void:
	var gestures := _one != null and _one_goal > 0.0
	var stops := false
	if _looks:
		if not stands or talks:
			stops = true
			_looks = false
		elif not gestures:
			_looks = false
	if stops:
		_one_goal = 0
	if not stands or talks or gestures or stops:
		_wait_again()
		return
	_bored += dt
	if _bored >= _bored_at:
		_wait_again()
		_looks = true
		var next := mini(WHILES_AWAY.size() - 1, int(chance.call() * WHILES_AWAY.size()))
		_last = (next + 1) % WHILES_AWAY.size() if next == _last else next
		_start(WHILES_AWAY[_last])
