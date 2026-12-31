extends SceneTree
## Compares what the directors of talks decide with the old game (scripts/godot/record-talks.ts):
## gestures, cuts, places of the camera, the pictures of the cutscenes and the walks of passers-by.
##   godot --headless --path godot -s tests/talk_test.gd

var _checks := 0
var _errors := 0


func _initialize() -> void:
	var golden: Dictionary = StoryData.load_json("res://tests/talks.json")
	for talk: Dictionary in golden.talks:
		_talk(talk)
	for place: Dictionary in golden.places:
		_place(place)
	for camera: Dictionary in golden.cameras:
		_camera(camera)
	for w: Array in golden.wide:
		same(TalkShots.widen(34, w[0]), w[1], "widen %s" % w[0])
	for evening: Dictionary in golden.street:
		_street(evening)
	print("talk: %d checks, %s" % [_checks, "OK" if _errors == 0 else "%d FAILED" % _errors])
	quit(1 if _errors else 0)


func same(got: Variant, want: Variant, what: String) -> void:
	_checks += 1
	if not _alike(got, want):
		_errors += 1
		if _errors <= 25:
			print("%s: %s, not %s" % [what, got, want])


func _alike(a: Variant, b: Variant) -> bool:
	if a is Vector3:
		return b is Array and Vector3(b[0], b[1], b[2]).distance_to(a) < 1e-4
	if a is Array:
		return b is Array and a.size() == b.size() and range(a.size()).all(func(i: int) -> bool: return _alike(a[i], b[i]))
	if (a is float or a is int) and (b is float or b is int):
		return absf(a - b) < 1e-4
	return a == b if typeof(a) == typeof(b) else false


func _text(v: Variant) -> String:
	return v if v != null else ""


func _talk(talk: Dictionary) -> void:
	var gestures := TalkGestures.new()
	var shots := TalkShots.new()
	var kind := _text(talk.kind)
	for s: Array in talk.steps:
		var what: String = "%s %s" % [talk.steps[0][2], str(s.slice(0, 5))]
		var now: float = s[1] / 1000.0
		var got: Dictionary
		var asked: Variant = s[-1]
		match s[0]:
			"line":
				var node: Dictionary = StoryData.DIALOGUES[s[2]]
				var note := _text(node.get("stageNote"))
				var lines := TalkGestures.spread(Subtitles.split(node.text), s[3])
				var strong := TalkGestures.is_strong(node, note, lines, s[4])
				same(strong, s[5], what + " strong")
				same(gestures.line_started(node, note, lines, s[4], now), s[6], what + " gestures")
				got = shots.line_started(node.speaker, strong, kind, node.speaker == "flager", now)
			"tick":
				got = shots.tick(now)
			"choices":
				got = shots.choices_shown(kind, s[2], now)
			"chosen":
				same(gestures.choice_made(now), s[2], what)
				continue
		same([got.shots, got.first] if got else null, asked.slice(0, 2) if asked != null else null, what + " shots")
		if asked != null:
			shots.cut_to(_text(asked[2]), now)


func _place(p: Dictionary) -> void:
	var map: Dictionary = StoryData.MAPS[p.g.mapId]
	var s := TalkShots.Scene.new()
	s.her = Cinematics.v3(p.g.player)
	s.her_yaw = p.g.playerYaw
	if p.g.partner != null:
		s.kind = p.g.partner.kind
		s.other = Cinematics.v3(p.g.partner.head)
		s.radius = p.g.partner.radius
	var wall := func(x: int, z: int) -> bool: return x < 0 or z < 0 or x >= map.cols or z >= map.rows or map.grid[z][x] == 1
	var clear := func(camera: Vector3, target: Vector3) -> bool: return TalkShots.clear_of_walls(wall, camera, target)
	var side := TalkShots.pick_side(s, clear)
	same(side, p.side, "side")
	var shot := TalkShots.plan(p.wants, side, s, clear)
	same([shot.id, shot.side, shot.from, shot.to, shot.look, shot.fov] if shot else null, p.shot, "%s at %s" % [p.wants, p.g.player])


func _camera(c: Dictionary) -> void:
	var cue: Dictionary = Cinematics.CUES[c.id]
	for a: Array in c.at:
		var s := Cinematics.sample(cue, a[0])
		var f := s.frame
		var world := Cinematics.to_world(f.offset, 0.7) if f.hers else f.offset
		same([a[0], s.index, f.offset, f.look_offset, f.fov, f.roll, s.before_weight, world,
				Cinematics.fx_due(cue, a[0] - 0.5, a[0]).map(func(x: Dictionary) -> String: return x.id)], a, "%s at %s" % [c.id, a[0]])


func _street(e: Dictionary) -> void:
	var crowd := StreetWalkers.new(3, e.seed)
	var now := StreetWalkers.Now.new()
	now.x = 2.5
	now.z = 2.5
	now.free = func(x: int, z: int) -> bool: return StoryData.is_walkable("street", x, z, 1, {})
	crowd.spread(now)
	var next := 0
	for f: int in 30 * 100:
		var goal: Array = e.goals[f / 75]
		var d := sqrt((goal[0] - now.x) ** 2 + (goal[1] - now.z) ** 2)
		var go: float = goal[2] / d if d > 0.1 and (f / 300) % 3 != 2 else 0.0
		now.vx = (goal[0] - now.x) * go
		now.vz = (goal[1] - now.z) * go
		now.x += now.vx / 30.0
		now.z += now.vz / 30.0
		now.eye_x = now.x if int(e.seed) % 2 else NAN
		now.eye_z = now.z + 3
		now.keep_x = now.x + 0.5
		now.keep_z = now.z
		now.keep_r = 0.0 if go else 2.0
		crowd.step(1 / 30.0, now)
		for w: StreetWalkers.Walker in crowd.walkers:
			if not is_nan(w.hit_way):
				same([f, "hit", w.id, w.hit_way, w.hit_hard], e.frames[next], "evening %d" % e.seed)
				next += 1
		if f % 25 == 0:
			same([f] + crowd.walkers.map(func(w: StreetWalkers.Walker) -> Variant: return [w.x, w.z, w.loco.yaw, w.speed, w.passing] if w.out else null), e.frames[next], "evening %d" % e.seed)
			next += 1
