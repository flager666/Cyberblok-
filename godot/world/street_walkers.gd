class_name StreetWalkers
extends RefCounted
## People who pass through the Street. They come from behind one house and leave behind another, keep
## to the pavements and the zebra crossing, and make way: for Fagatka first, then for each other.
## They are company, not obstacles: run into, they stagger out of the way and she goes on.
## Only where they are and what their legs are told; StreetCrowd gives them bodies.
## Whole numbers behind the point matter here (they weigh up headings), so no Vector2, which is less exact.

## The tiles of the map she can walk on at all; round them the Street goes on
const TILES := Rect2i(1, 2, 13, 7)
## Room for a body from its middle
const BODY := 0.28
## Middle to middle: so close they come to her, and to each other (umbrellas)
const TO_PLAYER := 0.95
const TO_WALKER := 1.05
## Round the camera; never worth stopping for
const TO_EYE := 0.9
## Closer than this they get out of the way at once; so much further for every tile/s of the other one
const SHOVE := 0.58
const SHOVE_SPEED := 3.2
const SHOVE_SOONER := 0.13
## Running at them this fast, and this close to straight, she runs into them; not twice in a row
const HIT_FROM := 1.9
const HIT_BESIDE := 0.42
const HIT_AGAIN := 2.5
const HIT_AT := 0.7
## Knocked out of her way, this far to the side of it, and they stand for a moment
const HIT_ASIDE := 0.6
const HIT_THROWS := 0.4
const HIT_HALTS := 0.75
const SIDESTEPS := [0.0, 0.6, -0.6, 1.1, -1.1, 1.57, -1.57]
## How far ahead they look for people, and for walls: the way bends before it gets to those further on
const FORESIGHT := 1.7
const WALL_FORESIGHT := 0.6
const LOOKS := 6
## Headings they weigh up, off the way they want to go
const HEADINGS := [0.0, 0.26, -0.26, 0.52, -0.52, 0.8, -0.8, 1.1, -1.1, 1.45, -1.45]
const THINK := 0.1
## How far ahead on the way they aim
const AIM := 0.9
## Held up for so long they go back; no two of them equally patient
const PATIENCE := 2.0
const PATIENCE_MORE := 0.8
const PACE := [1.02, 1.26]
const PAUSE := [2.0, 11.0]
## On entering the Street nobody pops up closer to her than this
const FAR_ENOUGH := 5.0


class Way:
	var x := PackedFloat64Array()
	var z := PackedFloat64Array()
	## Length up to each point
	var at := PackedFloat64Array()
	var length := 0.0

	func _init(points: Array) -> void:
		for p: Dictionary in points:
			if x:
				length += StreetWalkers._far(p.x - x[-1], p.z - z[-1])
			x.append(p.x)
			z.append(p.z)
			at.append(length)


class Walker:
	var id: String
	## On the Street; otherwise behind the houses until it is time
	var out := false
	var x := 0.0
	var z := 0.0
	## Over the ground
	var speed := 0.0
	var loco := Locomotion.new()
	## What the legs are told: a way and a speed
	var go := 0.0
	var wants := 0.0
	## 0..1: how close somebody passes, and on which side (+ to the left)
	var passing := 0.0
	var passing_side := 0.0
	## She ran into them just now: which way that throws them (NAN: she did not), and how hard
	var hit_way := NAN
	var hit_hard := 0.0

	var way := 0
	## How far along it
	var s := 0.0
	var pace := 1.1
	var wait := 0.0
	var held := 0.0
	## Seconds until she can run into them again
	var spared := 0.0
	var thrown := 0.0
	var throw_x := 0.0
	var throw_z := 0.0
	var patience := 0.0
	var think := 0.0


## The Street as they find it.
class Now:
	var x := 0.0
	var z := 0.0
	var vx := 0.0
	var vz := 0.0
	## Where the camera hangs: they would rather not walk through the picture; NAN for nowhere
	var eye_x := NAN
	var eye_z := 0.0
	## Room that has to stay free: two people talking and the camera on them; no room for 0
	var keep_x := 0.0
	var keep_z := 0.0
	var keep_r := 0.0
	## (x, z) → is that tile of the map free? Asked only for those in TILES
	var free: Callable


static var _ways: Array[Way] = []
static var _solids: Array[PackedFloat64Array] = []

var walkers: Array[Walker] = []
var _seed: int
## What `_point_on` found
var _px := 0.0
var _pz := 0.0


static func _far(x: float, z: float) -> float:
	return sqrt(x * x + z * z)


func _init(count: int, seeded := 1) -> void:
	_seed = seeded
	if not _ways:
		# Every way is walked from either end
		for route: Array in StoryData.raw.street_routes:
			_ways.append(Way.new(route))
			var back := route.duplicate()
			back.reverse()
			_ways.append(Way.new(back))
		for r: Dictionary in StoryData.raw.street_solids:
			_solids.append(PackedFloat64Array([r.x0, r.z0, r.x1, r.z1]))
	for i: int in count:
		var w := Walker.new()
		w.id = "pedestrian_%d" % i
		w.patience = PATIENCE + PATIENCE_MORE * i
		walkers.append(w)


func _point_on(way: Way, s: float) -> void:
	var d := maxf(0, minf(way.length, s))
	var i := 1
	while i < way.at.size() - 1 and way.at[i] < d:
		i += 1
	var t := (d - way.at[i - 1]) / maxf(1e-6, way.at[i] - way.at[i - 1])
	_px = way.x[i - 1] + (way.x[i] - way.x[i - 1]) * t
	_pz = way.z[i - 1] + (way.z[i] - way.z[i - 1]) * t


## Is there room for a body on the Street, the tiles of the map apart?
static func street_is_open(x: float, z: float) -> bool:
	for r: PackedFloat64Array in _solids:
		if x >= r[0] - BODY and x <= r[2] + BODY and z >= r[1] - BODY and z <= r[3] + BODY:
			return false
	return true


func _open(now: Now, x: float, z: float) -> bool:
	if not street_is_open(x, z):
		return false
	for tx: int in [floori(x - BODY), floori(x + BODY)]:
		for tz: int in [floori(z - BODY), floori(z + BODY)]:
			if TILES.has_point(Vector2i(tx, tz)) and not now.free.call(tx, tz):
				return false
	return true


## The same evening for the same seed.
func _random() -> float:
	_seed = (_seed + 0x6d2b79f5) & 0xffffffff
	var t := ((_seed ^ (_seed >> 15)) * (1 | _seed)) & 0xffffffff
	t = ((t + (((t ^ (t >> 7)) * (61 | t)) & 0xffffffff)) & 0xffffffff) ^ t
	return (t ^ (t >> 14)) / 4294967296.0


## She enters the Street (or a scene is over): they are all somewhere on their way already.
## `in_sight`: (x, z) → would she see them appear there?
func spread(now: Now, in_sight := Callable()) -> void:
	for i: int in walkers.size():
		var w := walkers[i]
		_set_out(w, (i * 2 + (0 if _random() < 0.5 else 1)) % _ways.size())
		var way := _ways[w.way]
		var found := false
		for tries: int in 24:
			var s := way.length * (0.12 + 0.76 * _random())
			_point_on(way, s)
			var x := _px
			var z := _pz
			if in_sight and in_sight.call(x, z):
				continue
			var alone := walkers.all(func(o: Walker) -> bool: return o == w or not o.out or _far(o.x - x, o.z - z) > 2.5)
			if alone and _far(x - now.x, z - now.z) > FAR_ENOUGH and _open(now, x, z):
				_place(w, s)
				found = true
				break
		if not found:
			w.out = false
			w.wait = PAUSE[0] * (1.0 + _random())


func step(dt: float, now: Now) -> void:
	for w: Walker in walkers:
		if not w.out:
			w.wait -= dt
			if w.wait > 0.0:
				continue
			var way := floori(_random() * _ways.size())
			var x := _ways[way].x[0]
			var z := _ways[way].z[0]
			if walkers.any(func(o: Walker) -> bool: return o.out and _far(o.x - x, o.z - z) < 4.0):
				w.wait = 1
			else:
				_set_out(w, way)
			continue
		_steer(w, dt, now)
		_walk(w, dt, now)
		if w.s > _ways[w.way].length - 0.25:
			w.out = false
			w.wait = PAUSE[0] + (PAUSE[1] - PAUSE[0]) * _random()


func _set_out(w: Walker, way: int) -> void:
	w.way = way
	w.pace = PACE[0] + (PACE[1] - PACE[0]) * _random()
	w.out = true
	w.hit_way = NAN
	w.held = 0
	_place(w, 0)


func _place(w: Walker, s: float) -> void:
	var way := _ways[w.way]
	_point_on(way, s)
	w.s = s
	w.x = _px
	w.z = _pz
	_point_on(way, s + AIM)
	w.loco = Locomotion.new(atan2(_px - w.x, _pz - w.z))
	w.loco.mode = Locomotion.MOVE
	w.loco.speed = w.pace
	w.loco.vx = sin(w.loco.yaw) * w.pace
	w.loco.vz = cos(w.loco.yaw) * w.pace
	w.speed = w.pace
	w.go = w.loco.yaw
	w.wants = w.pace
	w.think = 0
	w.passing = 0
	w.passing_side = 0


func _steer(w: Walker, dt: float, now: Now) -> void:
	w.think -= dt
	if w.think > 0.0:
		return
	w.think = maxf(0, w.think + THINK)

	# How far along the way they are: never back, never past a bend they have not taken
	var way := _ways[w.way]
	var best := INF
	var along := w.s
	var s := w.s
	var end := minf(way.length, w.s + 1.2)
	while s <= end:
		_point_on(way, s)
		var d := _far(_px - w.x, _pz - w.z)
		if d < best - 1e-6:
			best = d
			along = s
		s += 0.08
	w.s = along
	# Well off the way (somebody stood on it) they aim further ahead
	_point_on(way, w.s + AIM + minf(1.2, best))
	var straight := atan2(_px - w.x, _pz - w.z)

	var cost := INF
	var veer := 0.0
	var danger := 0.0
	for h: float in HEADINGS:
		var risk := _risk(w, straight + h, now)
		var c := risk * 6 + h * h * 0.55 + absf(Locomotion.wrapped(straight + h - w.loco.yaw)) * 0.3
		if c < cost:
			cost = c
			veer = h
			danger = risk
	var stops := danger > 0.62
	# (It counts whether they get anywhere, not whether they mean to.)
	w.held = w.held + THINK if stops or w.speed < 0.25 * w.pace else maxf(0, w.held - THINK / 2)
	w.go = straight + veer
	w.wants = 0.0 if stops else w.pace * (1 - 0.45 * minf(1, danger / 0.62))
	if w.held > w.patience:
		_turn_back(w)


## 0: nobody and nothing on that heading, 1: straight into something at once.
func _risk(w: Walker, yaw: float, now: Now) -> float:
	var dx := sin(yaw) * w.pace
	var dz := cos(yaw) * w.pace
	# Who has waited a while squeezes past closer
	var squeeze := 1.0 - minf(0.36, w.held * 0.22)
	var worst := 0.0
	for i: int in range(1, LOOKS + 1):
		var t := (float(i) / LOOKS) * FORESIGHT
		var soon := 1.0 - 0.62 * (float(i) / LOOKS)
		var x := w.x + dx * t
		var z := w.z + dz * t
		if t <= WALL_FORESIGHT and not _open(now, x, z):
			worst = maxf(worst, soon * (1.1 if i == 1 else 0.95))
		worst = maxf(worst, soon * _near(w, x, z, now.x + now.vx * t, now.z + now.vz * t, TO_PLAYER * squeeze))
		for o: Walker in walkers:
			if o != w and o.out:
				worst = maxf(worst, soon * _near(w, x, z, o.x + o.loco.vx * t, o.z + o.loco.vz * t, TO_WALKER * squeeze))
		if not is_nan(now.eye_x):
			worst = maxf(worst, 0.5 * soon * _near(w, x, z, now.eye_x, now.eye_z, TO_EYE))
		if now.keep_r > 0.0:
			var d := _far(x - now.keep_x, z - now.keep_z)
			if d < now.keep_r and d < _far(w.x - now.keep_x, w.z - now.keep_z):
				worst = maxf(worst, soon)
	return worst


## How bad it is to be at (x, z) with somebody at (ox, oz). Already too close, any way out will do.
func _near(w: Walker, x: float, z: float, ox: float, oz: float, room: float) -> float:
	var d := _far(x - ox, z - oz)
	return 0.35 + 0.65 * (1.0 - d / room) if d < room and d < _far(w.x - ox, w.z - oz) + 0.02 else 0.0


func _turn_back(w: Walker) -> void:
	w.s = maxf(0, _ways[w.way].length - w.s - 0.3)
	w.way ^= 1
	w.held = 0


func _walk(w: Walker, dt: float, now: Now) -> void:
	w.hit_way = NAN
	w.spared = maxf(0, w.spared - dt)
	w.thrown = maxf(0, w.thrown - dt)
	w.loco.step(Locomotion.Wish.new(w.go, w.wants), dt)
	var px := w.x + w.loco.vx * dt
	var pz := w.z + w.loco.vz * dt

	# Somebody walks right into them: they give way, whatever they were about to do
	for i: int in walkers.size() + 1:
		var o: Walker = walkers[i] if i < walkers.size() else null
		if o == w or o and not o.out:
			continue
		var ox := o.x if o else now.x
		var oz := o.z if o else now.z
		var vx := o.loco.vx if o else now.vx
		var vz := o.loco.vz if o else now.vz
		var dx := px - ox
		var dz := pz - oz
		var d := maxf(1e-3, _far(dx, dz))
		var pace := _far(vx, vz)
		var beside := (dx * vz - dz * vx) / maxf(1e-3, pace)
		if not o and w.spared == 0.0 and pace > HIT_FROM and vx * dx + vz * dz > 0.0 and absf(beside) < HIT_BESIDE:
			# She has not looked, and nor have they: they notice each other as they touch
			if d >= HIT_AT:
				continue
			w.hit_way = atan2(dx, dz)
			w.hit_hard = minf(1, pace / 2.9)
			w.spared = HIT_AGAIN
			w.thrown = HIT_THROWS
			w.throw_x = (-1.0 if beside < 0.0 else 1.0) * vz / pace
			w.throw_z = (1.0 if beside < 0.0 else -1.0) * vx / pace
			w.think = HIT_HALTS
			w.wants = 0
		var aside := not o and w.thrown > 0.0 and d > 0.5 and dx * w.throw_x + dz * w.throw_z < HIT_ASIDE
		# The faster the other one comes, the sooner
		var room := SHOVE + SHOVE_SOONER * maxf(0, (vx * dx + vz * dz) / d)
		if d >= room:
			continue
		# Nor do they walk any further into the other one while they get out of the way
		var into := maxf(0, -(w.loco.vx * dx + w.loco.vz * dz) / d)
		var by := minf(room - d, (SHOVE_SPEED + into) * dt)
		# Straight back or to the side, wherever that leaves most room in a moment
		var away := atan2(dx, dz)
		var most := d
		var found := false
		var to_x := 0.0
		var to_z := 0.0
		var soon := 0.2 * minf(1, d / SHOVE)
		for side: float in SIDESTEPS:
			var sx := sin(away + side)
			var sz := cos(away + side)
			var x := px + sx * by
			var z := pz + sz * by
			# Knocked aside, out of her way counts most; chased, they do not dance round her
			var left := _far(x + sx * 0.3 - ox - vx * soon, z + sz * 0.3 - oz - vz * soon) \
					+ (30.0 * ((x - ox) * w.throw_x + (z - oz) * w.throw_z + 1) if aside else 0.25 * cos(side))
			if found and left <= most or not _open(now, x, z):
				continue
			most = left
			found = true
			to_x = x
			to_z = z
		if found:
			px = to_x
			pz = to_z
	var from_x := w.x
	var from_z := w.z
	if _open(now, px, w.z) or not _open(now, w.x, w.z):
		w.x = px
	if _open(now, w.x, pz) or not _open(now, w.x, w.z):
		w.z = pz
	var speed := _far(w.x - from_x, w.z - from_z) / dt if dt > 0.0 else 0.0
	w.speed += (speed - w.speed) * (1.0 - exp(-12.0 * dt))

	var close := 0.0
	var side := 0.0
	for i: int in range(-1, walkers.size()):
		var o: Walker = walkers[i] if i >= 0 else null
		if o == w or o and not o.out:
			continue
		var ox := (o.x if o else now.x) - w.x
		var oz := (o.z if o else now.z) - w.z
		var c := clampf((1.7 - _far(ox, oz)) / 0.7, 0, 1)
		if c > close:
			close = c
			side = -1.0 if Locomotion.wrapped(atan2(ox, oz) - w.loco.yaw) < 0.0 else 1.0
	w.passing += (close - w.passing) * (1.0 - exp(-5.0 * dt))
	w.passing_side += (side - w.passing_side) * (1.0 - exp(-5.0 * dt))
