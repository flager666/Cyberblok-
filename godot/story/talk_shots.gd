class_name TalkShots
extends RefCounted
## Camera work of ordinary talks (lines without a cutscene of their own). An instance decides when to
## cut and to what; the static part turns a shot into places in the room and picks one that fits.
## The grammar is the classic one: both of them to open, over the shoulder of whoever listens, close
## on strong lines, always from one side of the line between the two heads, never two quick cuts.
##
## Who she has in front of her: "person" (a face worth a close-up), "figure" (made of simple shapes),
## "object" or "" for nobody.

## The shortest time between two cuts, and after how long a speaker gets a new picture (seconds)
const LEAST := 3.5
const LONG := 8.0
## The slow move inside a shot, and the glide into the first one
const MOVE := 9.0
const FIRST_BLEND := 0.9
## Room the camera keeps from a wall
const WALL_ROOM := 0.28
const SOLO := ["solo_front", "solo_side", "solo_wide"]


## Where everybody is: eyes of both, the way she faces and, for an object, half its size.
class Scene:
	var her: Vector3
	var her_yaw := 0.0
	var kind := ""
	var other := Vector3.ZERO
	var radius := 0.25


class Shot:
	var id: String
	var side: int
	var from: Vector3
	var to: Vector3
	var look: Vector3
	var fov: float

	## As a scene for Cinematics.
	func cue(blend_in: float) -> Dictionary:
		return {"letterbox": false, "blendIn": blend_in, "shots": [{"anchor": {"point": Vector3.ZERO}, "from": from, "to": to,
				"look": {"anchor": {"point": look}}, "duration": MOVE, "fov": fov}]}


## What is wanted now: {shots, first}, best first; {} for "stay"
var shot := ""
var _cut_at := -INF
var _waiting: Array = []
var _opened := false
var _choosing := false


static func subject(id: String) -> String:
	if id == "two_shot":
		return "both"
	return "partner" if id in ["over_player", "beside_player", "close_partner", "object_close"] else "player"


static func for_line(speaker: String, strong: bool, kind: String, remote: bool) -> Array:
	if remote or not kind:
		return ["close_player"] + SOLO if strong else SOLO.duplicate()
	if kind == "object":
		return ["solo_side", "solo_front", "over_player"] if speaker == "fagatka" else ["over_player", "beside_player", "object_close"]
	if speaker == "system":
		return ["two_shot", "over_player", "beside_player"]
	if speaker == "fagatka":
		return ["close_player", "over_partner", "solo_side"] if strong else ["over_partner", "close_player", "solo_side"]
	if kind == "figure":
		return ["over_player", "beside_player", "two_shot"]
	return ["close_partner", "beside_player", "over_player"] if strong else ["over_player", "beside_player", "close_partner"]


func line_started(speaker: String, strong: bool, kind: String, remote: bool, now: float) -> Dictionary:
	_waiting = []
	_choosing = false
	var shots := for_line(speaker, strong, kind, remote)
	if not _opened:
		_opened = true
		if kind and not remote:
			# Set the scene first: both of them, or the thing before her thoughts about it
			var first := ["over_player", "beside_player", "object_close"] if kind == "object" else ["two_shot"]
			shots = first + (shots.filter(func(s: String) -> bool: return s not in first) if kind == "object" else shots)
		return {"shots": shots, "first": true}
	if not shot:
		return {"shots": shots, "first": false}
	var age := now - _cut_at
	if subject(shot) == subject(shots[0]) and not (strong and shots[0] != shot):
		if age < LONG:
			return {}
		# The same face still: another angle
		var at := shots.find(shot)
		shots = shots.slice(at + 1) + shots.slice(0, maxi(0, at)) + [shot]
	return _request(shots, age)


## The answers are on the screen: one calm picture of her.
func choices_shown(kind: String, remote: bool, now: float) -> Dictionary:
	if _choosing or not _opened:
		return {}
	_choosing = true
	_waiting = []
	if shot and subject(shot) != "partner":
		return {}
	return _request(SOLO.duplicate() if remote or kind in ["", "object"] else ["over_partner", "solo_side", "two_shot"], now - _cut_at)


## A cut that had to wait.
func tick(now: float) -> Dictionary:
	if not _waiting or now - _cut_at < LEAST:
		return {}
	var shots := _waiting
	_waiting = []
	return {"shots": shots, "first": false}


## What the camera shows now; "" when nothing fitted.
func cut_to(id: String, now: float) -> void:
	shot = id
	_cut_at = now


## Something else has the camera: the next line starts from a clean slate.
func interrupted() -> void:
	shot = ""
	_waiting = []
	_opened = true
	_cut_at = -INF


func reset() -> void:
	interrupted()
	_opened = false
	_choosing = false


func _request(shots: Array, age: float) -> Dictionary:
	if age >= LEAST:
		return {"shots": shots, "first": false}
	_waiting = shots
	return {}


# ── Where the camera stands ──────────────────────────────────────────────────────────────────────

## The way from her to the other one.
static func pair_yaw(s: Scene) -> float:
	var d := s.other - s.her
	return s.her_yaw if not s.kind or Vector2(d.x, d.z).length() < 0.05 else atan2(d.x, d.z)


## One shot, whether it fits or not. `side`: 1 films from her left.
static func build(id: String, side: int, s: Scene, still := false) -> Shot:
	var dist := Vector2(s.other.x - s.her.x, s.other.z - s.her.z).length() if s.kind else 0.0
	var dy := s.other.y - s.her.y if s.kind else 0.0
	# From her eyes: x to the side, z towards the other one. The look point is a little under the
	# eyes, which lifts the face over the subtitles.
	var l: Array
	match id:
		"two_shot":
			var back := maxf(1.75, dist * 0.95 + 0.85)
			var y := dy * 0.5
			l = [Vector3(back + 0.12, y + 0.08, dist * 0.5 - 0.35), Vector3(back - 0.08, y + 0.04, dist * 0.5 - 0.2), Vector3(0, y - 0.2, dist * 0.5), 40]
		"over_player":
			l = [Vector3(0.62, 0.14, -0.66), Vector3(0.57, 0.1, -0.52), Vector3(-0.14, dy - 0.09, dist), 34]
		"beside_player":
			l = [Vector3(0.95, dy * 0.4 + 0.12, -0.14), Vector3(0.84, dy * 0.4 + 0.09, 0.02), Vector3(0, dy - 0.12, dist), 36]
		"over_partner":
			l = [Vector3(0.62, dy + 0.14, dist + 0.66), Vector3(0.57, dy + 0.1, dist + 0.52), Vector3(-0.14, -0.09, 0), 34]
		"close_partner":
			l = [Vector3(0.5, dy + 0.02, dist - 1.0), Vector3(0.44, dy, dist - 0.82), Vector3(0, dy - 0.06, dist), 30]
		"close_player":
			l = [Vector3(0.5, 0.02, 1.0), Vector3(0.44, 0, 0.82), Vector3(0, -0.06, 0), 30]
		"solo_front":
			l = [Vector3(0.62, 0.04, 1.2), Vector3(0.5, 0.02, 1.02), Vector3(-0.18, -0.1, 0.09), 34]
		"solo_side":
			l = [Vector3(1.22, 0.02, 0.42), Vector3(1.08, 0, 0.52), Vector3(0, -0.1, 0.4), 34]
		"solo_wide":
			l = [Vector3(1, 0.16, 1.85), Vector3(1, 0.12, 1.65), Vector3(0, -0.22, 0), 38]
		"object_close":
			var back := (s.radius if s.kind else 0.25) + 1.0
			l = [Vector3(0.75, dy + 0.4, dist - back - 0.1), Vector3(0.6, dy + 0.3, dist - back + 0.12), Vector3(0, dy - 0.05, dist), 38]
	var yaw := pair_yaw(s)
	for i: int in 3:
		var at := s.her + Cinematics.to_world(l[i] * Vector3(side, 1, 1), yaw)
		at.y = maxf(0.35, at.y)
		l[i] = at
	var out := Shot.new()
	out.id = id
	out.side = side
	out.from = l[1] if still else l[0]
	out.to = l[1]
	out.look = l[2]
	out.fov = l[3]
	return out


## No wall tile at the camera or on the way to what it films, but for the last `short` metres.
## `wall`: (x, z) → is that tile a wall?
static func clear_of_walls(wall: Callable, camera: Vector3, target: Vector3, short := 0.3) -> bool:
	for off: Vector2 in [Vector2.ZERO, Vector2(WALL_ROOM, 0), Vector2(-WALL_ROOM, 0), Vector2(0, WALL_ROOM), Vector2(0, -WALL_ROOM)]:
		if wall.call(floori(camera.x + off.x), floori(camera.z + off.y)):
			return false
	var way := Vector2(target.x - camera.x, target.z - camera.z)
	var flat := way.length()
	var d := 0.2
	while d < flat - short:
		if wall.call(floori(camera.x + way.x * d / flat), floori(camera.z + way.y * d / flat)):
			return false
		d += 0.2
	return true


## `clear`: (camera, target) → is there room, and can it be seen?
static func _fits(shot_: Shot, s: Scene, clear: Callable) -> bool:
	var about := subject(shot_.id)
	var faces := []
	if about != "partner":
		faces.append(s.her)
	if about != "player" and s.kind:
		faces.append(s.other)
	return faces.all(func(face: Vector3) -> bool: return clear.call(shot_.from, face) and clear.call(shot_.to, face))


## The first of the wanted shots that fits, from the usual side if possible; null for none.
static func plan(wanted: Array, side: int, s: Scene, clear: Callable, still := false) -> Shot:
	for from_side: int in [side, -side]:
		for id: String in wanted:
			if not s.kind and subject(id) != "player":
				continue
			var made := build(id, from_side, s, still)
			if _fits(made, s, clear):
				return made
	return null


## The side from which more shots fit; her left (the earpiece) when both are as good.
static func pick_side(s: Scene, clear: Callable) -> int:
	if not s.kind:
		return 1
	var ids := ["over_player", "solo_side", "object_close"] if s.kind == "object" \
			else ["two_shot", "over_player", "beside_player", "over_partner", "close_partner", "close_player"]
	var score := func(side: int) -> int:
		return ids.filter(func(id: String) -> bool: return _fits(build(id, side, s), s, clear)).size()
	return -1 if score.call(-1) > score.call(1) else 1


## A picture framed for a wide screen, opened up for a narrow one.
static func widen(fov: float, aspect: float) -> float:
	var half := tan(deg_to_rad(fov) / 2)
	var needed := half * 0.95 / maxf(0.2, aspect)
	return fov if needed <= half else minf(66, rad_to_deg(atan(needed)) * 2)
