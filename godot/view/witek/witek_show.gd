class_name WitekShow
extends RefCounted
## WITEK-OMEGA's transformation, battleship to mech, as pure timing and motion: `t` runs 0 → 1 over
## CyberBoss.TRANSFORM_TIME.
##
## The hull overloads (cracks of light, the camera closing in), pulls in on itself and bursts; the
## pieces circle an energy core, tethered to it by arcs, and each dissolves into its mech part; the
## parts fly in on arcs and slot home one after another, legs first, the cannon last, all of it
## hanging in the air on the core's power, and the finished mech drops to the floor.

## Ship piece → mech part, matched by role and by side of the screen.
const PAIRS := [
	[&"tripo_part_0", &"tripo_part_0"], # hull → torso
	[&"tripo_part_5", &"tripo_part_10"], # nose → head
	[&"tripo_part_1", &"tripo_part_1"], # cannon → cannon
	[&"tripo_part_6", &"tripo_part_2"], # claw → right arm
	[&"tripo_part_10", &"tripo_part_3"], # claw → left arm
	[&"tripo_part_4", &"tripo_part_8"], # wing → right shoulder
	[&"tripo_part_9", &"tripo_part_9"], # wing → left shoulder
	[&"tripo_part_2", &"tripo_part_4"], # engine → right shin
	[&"tripo_part_3", &"tripo_part_5"], # engine → left shin
	[&"tripo_part_8", &"tripo_part_6"], # pod → left thigh
	[&"tripo_part_11", &"tripo_part_7"], # tail → right thigh
]
## The ship's wing cannons are shot off when it starts, so they have no mech part.
const TURRET_LEFT := &"tripo_part_12"
const TURRET_RIGHT := &"tripo_part_7"
## Order the mech parts lock in: shins, thighs, torso, arms, shoulders, head, and the cannon last.
const ASSEMBLY := {
	&"tripo_part_4": 0, &"tripo_part_5": 0, &"tripo_part_6": 1, &"tripo_part_7": 1, &"tripo_part_0": 2,
	&"tripo_part_2": 3, &"tripo_part_3": 3, &"tripo_part_8": 4, &"tripo_part_9": 4, &"tripo_part_10": 5, &"tripo_part_1": 6,
}
const LAST_RANK := 6

## cracks of light spread over the hull while the camera closes in
const APPROACH := 0.12
## the hull pulls in on itself just before it blows apart
const COMPRESS := 0.17
## pieces have burst off the hull
const BURST := 0.36
## every piece has turned into its mech part (the slowed-down middle)
const MORPH := 0.56
## the last part has locked into the mech
const ASSEMBLE := 0.88
## the jets holding the finished mech up cut out
const DROP := 0.905
## the mech hits the floor
const LAND := 0.94

const BURST_DELAY := 0.007
const BURST_TIME := 0.13
const SWAP_START := 0.36
const SWAP_SPAN := 0.15
const SWAP_TIME := 0.05
const FLIGHT_TIME := 0.11
## share of the flight spent swinging round to the part's slot (the rest is the slide home)
const FLIGHT_ARC := 0.68
const RING_RADIUS := 2.7
const RING_HEIGHT := 1.9
const RING_SPIN := PI * 2.2
const SLOT_OFFSET := 0.6


## One piece on its way: where it rests in both forms, and where it is after `move_to`.
class Piece:
	var index: int
	var ship_name: StringName
	var mech_name: StringName
	var ship_at: Vector3
	var mech_at: Vector3
	var rank: int

	var position: Vector3
	var turn: Quaternion
	var ship_scale: float
	var mech_scale: float
	## 0 solid → 1 gone
	var ship_dissolve: float
	var mech_dissolve: float
	## white-hot flash when the part locks
	var flash: float
	## how strongly the arc to the core holds the piece
	var tether: float

	func seed_of(salt: int) -> float:
		var s := sin(index * 127.1 + salt * 311.7) * 43758.5453
		return s - floorf(s)

	func burst_start() -> float:
		return COMPRESS + index * BURST_DELAY

	## Middle of the piece's dissolve from ship plating into its mech part.
	func swap_time() -> float:
		return SWAP_START + index / float(PAIRS.size() - 1) * SWAP_SPAN

	func launch_time() -> float:
		return MORPH + rank / float(LAST_RANK) * (ASSEMBLE - MORPH - FLIGHT_TIME)

	func lock_time() -> float:
		return launch_time() + FLIGHT_TIME

	func _squeezed() -> Vector3:
		return Vector3(ship_at.x * 0.93, ship_at.y, ship_at.z * 0.93)

	func _burst_at(k: float) -> Vector3:
		var a := atan2(ship_at.z, ship_at.x) if Vector2(ship_at.x, ship_at.z).length() > 0.15 else seed_of(1) * TAU
		var reach := 1.6 + seed_of(2) * 0.9
		return _squeezed() + Vector3(cos(a) * reach, 1.15 + seed_of(3) * 0.75, sin(a) * reach) * (1.0 - pow(1.0 - k, 3))

	## Flung off the hull, then drawn onto the circle round the core, on one continuous path.
	func _loose_at(t: float) -> Vector3:
		var start := burst_start()
		var end := _burst_at(1)
		var a := atan2(end.z, end.x) + maxf(0.0, t - start - BURST_TIME * 0.6) * RING_SPIN
		var ring := Vector3(cos(a) * RING_RADIUS, RING_HEIGHT + sin(t * 40 + index * 1.9) * 0.12, sin(a) * RING_RADIUS)
		return _burst_at(clampf((t - start) / BURST_TIME, 0, 1)).lerp(ring, smoothstep(start + BURST_TIME * 0.6, start + BURST_TIME + 0.1, t))

	func _loose_turn(t: float) -> Quaternion:
		var start := burst_start()
		var tumble := maxf(0.0, t - start) * (0.9 + seed_of(7) * 0.8) * smoothstep(start, start + BURST_TIME, t)
		return Quaternion(Vector3(seed_of(4) - 0.5, seed_of(5) + 0.3, seed_of(6) - 0.5).normalized(), tumble * TAU)

	## Direction a part slides home along: out from the mech's middle and up towards the camera.
	func _slot_direction() -> Vector3:
		var out := Vector3(mech_at.x, 0, mech_at.z)
		if out.length_squared() < 1e-4:
			out = Vector3(seed_of(8) - 0.5, 0, seed_of(9) - 0.5)
		out = out.normalized() * 0.8
		out.y = 0.75
		return out.normalized()

	func move_to(t: float) -> void:
		var swap := swap_time()
		var launch := launch_time()
		var lock := lock_time()
		var start := burst_start()
		# the swap: the ship plating eats away along glowing edges while the mech part forms in it
		ship_dissolve = smoothstep(swap - SWAP_TIME * 0.5, swap + SWAP_TIME * 0.5, t)
		mech_dissolve = 1.0 - smoothstep(swap - SWAP_TIME * 0.2, swap + SWAP_TIME * 0.8, t)
		ship_scale = 1.0 - 0.06 * WitekShow.compress(t) * (1.0 - smoothstep(start, start + 0.06, t))
		mech_scale = 1.0
		flash = WitekShow.bump(t, lock + 0.006, 0.022)
		tether = 0.0 if t >= lock else smoothstep(start + 0.02, BURST, t) * (1.0 - smoothstep(lock - 0.03, lock, t))
		turn = Quaternion.IDENTITY
		if t >= lock:
			position = mech_at
			mech_scale = 1.0 + 0.07 * WitekShow.bump(t, lock + 0.01, 0.02)
		elif t >= launch:
			var k := (t - launch) / FLIGHT_TIME
			var before := mech_at + _slot_direction() * SLOT_OFFSET
			if k < FLIGHT_ARC:
				# swing round to line up with the slot on a raised arc, turning to face the right way
				k /= FLIGHT_ARC
				var from := _loose_at(launch)
				var over := (from + before) / 2 + Vector3(0, 1.1, 0)
				var u := 0.5 - 0.5 * cos(PI * k)
				position = from.lerp(over, u).lerp(over.lerp(before, u), u)
				turn = _loose_turn(launch).slerp(turn, 1.0 - pow(1.0 - k, 3))
			else:
				# slide home along the slot and settle with a little overshoot
				var u := (k - FLIGHT_ARC) / (1.0 - FLIGHT_ARC) - 1.0
				position = before.lerp(mech_at, 1.0 + 2.4 * u * u * u + 1.4 * u * u)
		elif t >= start:
			position = _loose_at(t)
			turn = _loose_turn(t)
		else:
			# overload: the hull shudders harder and harder, then squeezes in before it blows
			var rattle := (0.02 + 0.08 * smoothstep(0, COMPRESS, t)) * smoothstep(0, 0.03, t) * (1.0 - smoothstep(start - 0.012, start, t))
			var ph := t * 260 + index * 1.7
			position = ship_at.lerp(_squeezed(), WitekShow.compress(t)) + Vector3(sin(ph), sin(ph * 1.3) * 0.5, cos(ph * 0.9)) * rattle


## 0..1 bump peaking at `at`, `width` wide on each side.
static func bump(t: float, at: float, width: float) -> float:
	var d := absf(t - at) / width
	return 0.0 if d >= 1 else 1.0 - d * d


## Pieces for every pair, given where each rests (the middle of its box, WITEK's own space).
static func pieces(ship: Dictionary, mech: Dictionary) -> Array[Piece]:
	var out: Array[Piece] = []
	for i in PAIRS.size():
		var p := Piece.new()
		p.index = i
		p.ship_name = PAIRS[i][0]
		p.mech_name = PAIRS[i][1]
		p.ship_at = ship[p.ship_name]
		p.mech_at = mech[p.mech_name]
		p.rank = ASSEMBLY[p.mech_name]
		out.push_back(p)
	return out


## 0..1 glowing cracks spreading over the hull before it bursts.
static func crack(t: float) -> float:
	return smoothstep(0.015, APPROACH, t)


## 0..1 how far the hull has pulled in on itself before the burst.
static func compress(t: float) -> float:
	return smoothstep(APPROACH, COMPRESS, t)


## Brightness of the energy core: it flares through the cracks, blazes at the burst and shrinks into
## the mech's chest as the parts lock.
static func core(t: float) -> float:
	var fade := 1.0 - smoothstep(MORPH + 0.08, ASSEMBLE, t)
	return smoothstep(0.04, COMPRESS, t) * (0.75 + 0.25 * fade) * (fade * 0.9 + 0.1) + 0.6 * bump(t, COMPRESS + 0.01, 0.04)


## How high (0..1 of the lift) the assembly hangs: up with the core, then down when the jets cut out.
static func air_lift(t: float) -> float:
	if t < DROP:
		return smoothstep(0.5, 0.62, t)
	return maxf(0.0, 1.0 - pow((t - DROP) / (LAND - DROP), 2))


## Eyes, core and jets of the assembled mech power up.
static func wake(t: float) -> float:
	return smoothstep(ASSEMBLE, 0.96, t)


## Speed of the backdrop and loose particles: slowed right down through the middle of the show.
static func time_scale(t: float) -> float:
	return 1.0 - 0.65 * smoothstep(0.17, 0.3, t) * (1.0 - smoothstep(0.58, 0.86, t))


## Close-up of the camera: in over the overload, held, back out once the mech has landed.
static func camera_blend(t: float) -> float:
	return smoothstep(0, APPROACH * 0.85, t) * (1.0 - smoothstep(LAND, 1, t))


## Swing of the camera round the boss (radians about the vertical).
static func camera_orbit(t: float) -> float:
	return -0.3 + 0.6 * (0.5 - 0.5 * cos(PI * clampf((t - 0.06) / 0.84, 0, 1)))


## Short kicks of the camera: the burst and the landing.
static func camera_punch(t: float) -> float:
	return maxf(bump(t, COMPRESS + 0.008, 0.03), bump(t, LAND + 0.006, 0.02))
