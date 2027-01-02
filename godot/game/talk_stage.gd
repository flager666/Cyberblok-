class_name TalkStage
extends RefCounted
## The talk in the room: works out whom (or what) Fagatka talks to, turns the two to face each
## other, lets heads follow, plays the gestures and says how the lines should be filmed. The
## dialogue box only reports what is on the screen.

## Who speaks, and the thing they are found at
const ACTORS := {"sasiad": "npc", "melci": "npc_melci", "kondzio": "hologram", "danek": "jasnowidz", "flager": "flager_desk"}
## Those without a skeleton, by the thing they stand at
const FIGURES := {"rysiek": "rysiek_stall"}
const SEATED := ["jasnowidz", "flager_desk"]
## Flager's chair in metres from the middle of his desk, and how far it rolls back as he turns round
const SEAT := Vector3(-0.02, 0, 0.6)
const SEAT_ROLL := 0.17
const SEAT_TURN_RATE := 2.4
const CLIPS := {"angry": "angry_01", "frustrated": "frustrated_02", "greet": "greet_03"}
const FADE := 0.3
## Farther than this a voice is only a voice. Flager sits at his desk or is on the link
const TALKS_FROM := 5.0
const DESK_FROM := 2.6
## A thing she used starts a talk at once or not at all (seconds)
const USED_FOR := 1.5
const TURN_RATE := 3.2
const HAND_AT_HEAD := 1.8

var _walk: Walk
var _director := TalkShots.new()
var _gestures := TalkGestures.new()
var _now := 0.0
## The thing she used last, and when
var _used := ""
var _used_at := -INF
var _active := false
## What came up since the last frame: a line {speaker, strong}, the answers
var _line := {}
var _choices := false
var _interact := ""
var _partner := ""
var _remote := false
var _side := 1
var _side_key := ""
var _cue := {}
var _filmed: TalkShots.Shot
var _waiting: Array = []
var _cast := {}
var _turned := {}
var _looks := {}
var _figure := FigureTalk.new()
var _people := {}
var _solid: Array[MeshInstance3D] = []
var _solid_own: Array[MeshInstance3D] = []


func _init(walk: Walk) -> void:
	_walk = walk


func note_use(id: String) -> void:
	_used = id
	_used_at = _now


# ── What the dialogue box reports ────────────────────────────────────────────────────────────────

func line_started(node: Dictionary, note: String, lines: PackedStringArray, index: int) -> void:
	_line = {"speaker": node.speaker, "strong": TalkGestures.is_strong(node, note, lines, index)}
	_choices = false
	_cast[ACTORS.get(node.speaker, "")] = true
	_gestures.face_to_face = _walk.place.objects.any(func(o: Dictionary) -> bool: return o.kind == "flager_desk" and _kind(o) == "person" and _distance_to(o) <= DESK_FROM)
	_waiting += _gestures.line_started(node, note, lines, index, _now)


func choices_shown() -> void:
	_choices = true


func choice_made() -> void:
	_waiting += _gestures.choice_made(_now)


func end() -> void:
	if not _active and not _line and not _cast:
		return
	_active = false
	_line = {}
	_choices = false
	_partner = ""
	_interact = ""
	_remote = false
	_cue = {}
	_side_key = ""
	_cast.clear()
	_director.reset()
	_gestures = TalkGestures.new()


# ── Who is there ─────────────────────────────────────────────────────────────────────────────────

func _object(id: String) -> Dictionary:
	for o: Dictionary in _walk.place.objects:
		if o.id == id:
			return o
	return {}


func partner_thing() -> Node3D:
	return _walk.place.things.get(_partner) if _active and _partner else null


## Where two people talk, camera and all: x, z and how much room they need, 0 for none.
func talk_room() -> Vector3:
	var o := _object(_partner) if _active and not _remote else {}
	if not o:
		return Vector3.ZERO
	var middle := (_flat(Walk.middle(o)) + _flat(_walk.player.position)) / 2
	return Vector3(middle.x, middle.y, 2)


## "person", "figure" or "object".
func _kind(o: Dictionary) -> String:
	var flags := _walk.flags()
	if o.kind == "npc" and flags.neighborState == "fled" or o.kind == "rysiek_stall" and flags.rysiekClosed:
		return "object"
	if o.kind in ACTORS.values():
		return "person" if _walk.place.actors.has(o.id) else "figure"
	return "figure" if o.kind in FIGURES.values() else "object"


func _distance_to(o: Dictionary) -> float:
	return _flat(Walk.middle(o)).distance_to(_flat(_walk.player.position))


func _find_partner(speaker: String) -> void:
	var kind: String = ACTORS.get(speaker, FIGURES.get(speaker, ""))
	var from := DESK_FROM if speaker == "flager" else TALKS_FROM
	var who := {}
	for o: Dictionary in _walk.place.objects:
		if kind and o.kind == kind and _kind(o) != "object" and _distance_to(o) <= from:
			who = o
			break
	_remote = speaker == "flager" and not who
	if who:
		_partner = who.id
	elif not _object(_partner):
		_partner = _object(_interact).get("id", "")


static func _flat(v: Vector3) -> Vector2:
	return Vector2(v.x, v.z)


## Eyes of somebody, or null.
func _eyes(o: Dictionary) -> Variant:
	var who: Actor = _walk.place.actors.get(o.id)
	if who:
		if o.kind == "flager_desk" and who.head >= 0:
			# He is still turning round when the first picture is chosen
			var at := Walk.middle(o) + SEAT + Vector3(0, 0, SEAT_ROLL)
			return Vector3(at.x, who.eyes().y, at.z)
		return who.eyes() if who.head >= 0 else null
	var head := _figure.head_in(_walk.place.things[o.id]) if o.kind == "rysiek_stall" else null
	return head.global_position + Vector3.UP * Actor.EYES if head else null


func _scene() -> TalkShots.Scene:
	var s := TalkShots.Scene.new()
	s.her = _walk.player.eyes()
	s.her_yaw = _walk.player.loco.yaw
	var o := {} if _remote else _object(_partner)
	if not o:
		return s
	s.kind = _kind(o)
	var middle := Walk.middle(o)
	if s.kind != "object":
		var eyes: Variant = _eyes(o)
		s.other = eyes if eyes != null else middle + Vector3.UP * 1.45
		return s
	var box := Solid.bounds(Walk.drawn(_walk.place.things[o.id]))
	if not box.has_volume():
		s.other = middle + Vector3.UP * 0.9
		s.radius = 0.4
		return s
	# Tall things are looked at below their middle, small ones where they lie
	s.other = box.get_center()
	s.other.y = clampf(s.other.y, 0.3, 1.3)
	s.radius = clampf(maxf(box.size.x, box.size.z) / 2, 0.2, 1.1)
	return s


## Everybody here who has a face, for her to look at.
func people() -> Array[PlayerReactions.Person]:
	var out: Array[PlayerReactions.Person] = []
	for o: Dictionary in _walk.place.objects:
		var eyes: Variant = null if _kind(o) == "object" else _eyes(o)
		if eyes == null:
			continue
		if not _people.has(o.id):
			_people[o.id] = PlayerReactions.Person.new(o.id)
		_people[o.id].head = eyes
		out.append(_people[o.id])
	return out


# ── Filming ──────────────────────────────────────────────────────────────────────────────────────

func _film(request: Dictionary) -> void:
	var s := _scene()
	var key := "%s|%s" % [_walk.place.map_id, _partner if s.kind else ""]
	_gather(s)
	var clear := _is_clear.bind(s)
	if key != _side_key:
		_side_key = key
		_side = TalkShots.pick_side(s, clear)
	var still := GameSettings.calm
	var shot := TalkShots.plan(request.shots, _side, s, clear, still)
	# Nothing else fits: the same picture goes on instead of jumping back to its start
	if shot and _cue and _filmed and _filmed.id == shot.id and _filmed.side == shot.side:
		return
	_filmed = shot
	_cue = shot.cue(TalkShots.FIRST_BLEND if request.first and not still else 0.0) if shot else {}
	_director.cut_to(shot.id if shot else "", _now)


## The solid scenery round the two of them: what else there is cannot be in the way.
func _gather(s: TalkShots.Scene) -> void:
	_walk.show_all()
	var room := AABB(s.her, Vector3.ZERO)
	if s.kind:
		room = room.expand(s.other)
	# As far back as a two-shot goes
	room = room.grow(maxf(1.95, room.size.length() * 0.95 + 1.1))
	var own: Node3D = partner_thing() if s.kind == "figure" or _object(_partner).get("kind") == "flager_desk" else null
	_solid.clear()
	_solid_own.clear()
	for m: MeshInstance3D in _walk.solid():
		if (m.global_transform * m.get_aabb()).intersects(room):
			(_solid_own if own and own.is_ancestor_of(m) else _solid).append(m)


func _is_clear(camera: Vector3, target: Vector3, s: TalkShots.Scene) -> bool:
	# A thing is seen up to its near side; a face has to be in plain view
	var short := s.radius if s.kind == "object" and target == s.other else 0.0
	if not TalkShots.clear_of_walls(_walk.is_wall, camera, target, short + 0.5 if short else 0.3):
		return false
	var way := _flat(target - camera)
	var flat := way.length()
	for o: Dictionary in _walk.place.objects:
		if _kind(o) == "object":
			continue
		var to := _flat(Walk.middle(o) - camera)
		if to.length() < 0.42:
			return false
		if o.id == _partner or flat < 1e-3:
			continue
		var along := to.dot(way) / flat
		if along > 0 and along < flat - 0.3 and absf(to.cross(way)) / flat < 0.32:
			return false
	if _flat(_walk.player.position - camera).length() < 0.4:
		return false
	var dist := camera.distance_to(target)
	if dist < 0.3:
		return false
	# Both ways: from inside a thing its sides only stop a ray that comes from outside
	var far := maxf(0.1, dist - (short + 0.25 if short else 0.3))
	var ahead := camera.direction_to(target)
	return not _blocked(camera, ahead, far) and not _blocked(camera + ahead * far, -ahead, far)


func _blocked(from: Vector3, way: Vector3, far: float) -> bool:
	if Solid.ray(_solid, from, way, far):
		return true
	# Rysiek's stall is part of him: its table belongs in the picture, but not on the lens
	var near := Solid.ray(_solid_own, from, way, far)
	return near and near.far < 0.45 and far - near.far > 0.45


## Once a frame, before the camera. `cutscene`: one made by hand has it now. Returns the picture to
## show, {} for the usual camera.
func film(dt: float, cutscene: bool) -> Dictionary:
	_now += dt
	var line := _line
	if line:
		_line = {}
		if not _active:
			_active = true
			_interact = _used if _now - _used_at <= USED_FOR else ""
		_find_partner(line.speaker)
	if not _active:
		return {}
	if cutscene or not GameSettings.shots:
		_cue = {}
		_choices = false
		_director.interrupted()
		return {}
	var o := {} if _remote else _object(_partner)
	var kind := _kind(o) if o else ""
	var request := {}
	if line:
		request = _director.line_started(line.speaker, line.strong, kind, _remote, _now)
	elif _choices:
		_choices = false
		request = _director.choices_shown(kind, _remote, _now)
	if not request:
		request = _director.tick(_now)
	if request:
		_film(request)
	return _cue


## Another place: who was there is not here.
func moved() -> void:
	_partner = ""
	_cue = {}
	_turned.clear()
	_looks.clear()
	_director.interrupted()
	if not _active:
		_director.reset()


## The way she turns while she talks, NAN to leave her be.
func her_face() -> float:
	var o := {} if not _active or _remote else _object(_partner)
	if not o:
		return NAN
	var to := _flat(Walk.middle(o) - _walk.player.position)
	return NAN if to.length() < 0.2 else atan2(to.x, to.y)


# ── Bodies ───────────────────────────────────────────────────────────────────────────────────────

func _in_trance() -> bool:
	return _walk.flags().danekStage.ends_with("_vision")


## Before she moves: the gestures that have come up, and whom she looks at.
func act() -> void:
	var later := []
	for g: Array in _waiting:
		# Her own wait until her hands are free
		if g[0] == "fagatka" and g[1] != "nod" and _walk.player.use.active:
			later.append(g)
		else:
			_play(g[0], g[1])
	_waiting = later
	_walk.player.looks_at = null
	var o := {} if not _active or _remote else _object(_partner)
	if o and _kind(o) != "object":
		_walk.player.looks_at = _eyes(o)


func _play(who: String, gesture: String) -> void:
	var clip: String = CLIPS.get(gesture, gesture)
	if who == "fagatka":
		if gesture == "look_around":
			clip = "look_calm"
		if gesture == "nod":
			_walk.player.look.nod()
		elif _walk.player.animator.play(clip) and (clip.begins_with("radio_") or clip.begins_with("implant_") or clip == "think"):
			_walk.player.head_busy_for = HAND_AT_HEAD
		return
	if who == "rysiek":
		_figure.play(gesture)
		return
	for o: Dictionary in _walk.place.objects:
		if not ACTORS.has(who) or o.kind != ACTORS[who] or not _walk.place.actors.has(o.id):
			continue
		if gesture == "nod":
			_look_of(o.id).nod()
		elif o.kind not in SEATED:
			_walk.place.actors[o.id].play_once(clip, FADE)
		elif o.kind != "jasnowidz" or not _in_trance():
			_walk.place.actors[o.id].play_once("sit_" + clip, FADE)
		return


func _look_of(id: String) -> HeadLook:
	if not _looks.has(id):
		_looks[id] = HeadLook.new()
	return _looks[id]


## After everybody has moved: bodies turn to each other, heads follow.
func pose(dt: float) -> void:
	var with := {} if not _active or _remote else _object(_partner)
	if with and _kind(with) == "object":
		with = {}
	var her := _walk.player.eyes()
	for o: Dictionary in _walk.place.objects:
		var thing: Node3D = _walk.place.things[o.id]
		var mine: bool = with.get("id") == o.id
		if o.kind == "rysiek_stall":
			_figure.update(thing, her if mine else null, dt)
			continue
		var who: Actor = _walk.place.actors.get(o.id)
		if not who or o.kind not in ACTORS.values():
			continue
		who.talking = _cast.has(o.kind)
		var trance := false
		var facing := thing.rotation.y
		if o.kind == "flager_desk":
			facing = _turn_seat(thing, _walk.player.position if mine else null, dt)
			# He takes his hands off the keys when he turns round, and for good once the screens are off
			var idle: bool = mine or _walk.flags().sharedLastCig
			who.set_base("sit_rest" if idle else "sit_desk", ["sit_look_around"])
		elif o.kind == "jasnowidz":
			trance = _in_trance()
			if trance:
				who.set_base("sit_trance", [])
			else:
				who.live()
		else:
			var is_turned: float = _turned.get(o.id, 0.0)
			var to := her - thing.position
			var by := Locomotion.wrapped((atan2(to.x, to.z) if mine else 0.0) - is_turned)
			var most := TURN_RATE * dt * minf(1, 0.15 + absf(by))
			_turned[o.id] = Locomotion.wrapped(is_turned + clampf(by, -most, most))
			thing.rotation.y = _turned[o.id]
			facing = _turned[o.id]
		if who.head >= 0:
			_look_of(o.id).turn_skeleton(who.skeleton, who.head, facing, her if mine and not trance else null, dt)


## Flager turns round in his chair to whoever talks to him, and rolls back so as to clear the desk.
## Returns the way he faces.
func _turn_seat(desk: Node3D, to: Variant, dt: float) -> float:
	var seat: Node3D = desk.find_child("FlagerSeat", true, false)
	var away := Locomotion.wrapped(seat.rotation.y - PI)
	var want := 0.0
	if to != null:
		var way: Vector3 = to - desk.position - SEAT
		want = Locomotion.wrapped(atan2(way.x, way.z) - PI)
	var by := want - away
	var most := SEAT_TURN_RATE * dt * minf(1, 0.12 + absf(by))
	away += clampf(by, -most, most)
	seat.rotation.y = PI + away
	seat.position.z = SEAT.z + SEAT_ROLL * minf(1, absf(away) / 0.5)
	return PI + away
