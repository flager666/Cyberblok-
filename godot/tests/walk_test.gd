extends SceneTree
## Fagatka on foot in every place: she strays about in both views and never ends up where nobody can
## stand, and every thing she can stand next to answers when used, by hand where there is one to touch.
## godot --headless --path godot -s tests/walk_test.gd [-- place...]

const DT := 1.0 / 30

var checks := 0
var failures := 0
var _way := Vector2.ZERO
var _runs := false


func _initialize() -> void:
	_run()


func ok(good: bool, what: String) -> void:
	checks += 1
	if not good:
		failures += 1
		print("  FAIL ", what)


func _run() -> void:
	await process_frame
	seed(11)
	var only := OS.get_cmdline_user_args()
	var w: Walk = load("res://scenes/walk.tscn").instantiate()
	root.add_child(w)
	w.set_process(false)
	w.pilot = func() -> Array: return [_way, _runs]
	var used: Array[String] = []
	w.used.connect(func(id: String) -> void: used.append(id))
	var steps := [0]
	w.stepped.connect(func(_volume: float) -> void: steps[0] += 1)
	for map: String in Location.index():
		if only and not map in only:
			continue
		for act: int in [1, 3, 5]:
			var story := Story.new()
			story.state = StoryRules.initial_state(true)
			story.state.act = act
			story.state.mapId = map
			story.state.flags.tookJacket = act > 1
			var start := _some_free_tile(map, act, story.state.flags)
			story.state.playerX = start.x
			story.state.playerY = start.y
			w.play(story)
			_stray(w, map, act)
			if act == 3:
				_use_everything(w, story, used)
	_arrivals()
	_loaded_in_flight(w)
	ok(steps[0] > 50, "her steps are heard (%d)" % steps[0])
	w.free()
	print("walk: %d checks, %s" % [checks, "OK" if not failures else "%d FAILED" % failures])
	quit(1 if failures else 0)


## A save loaded while cyberspace or a film is on, and the world on foot out of the tree.
func _loaded_in_flight(w: Walk) -> void:
	var at := func(map: String, x: float, z: float) -> Story:
		var s := Story.new()
		s.state = StoryRules.initial_state(true)
		s.state.merge({"act": 2, "mapId": map, "playerX": x, "playerY": z}, true)
		return s
	w.play(at.call("basement", 8.5, 5.2))
	w.step(0.05)
	var eye := w.camera.global_position
	w.play(at.call("street", 2.5, 2.8))
	root.remove_child(w)
	w.play(at.call("basement", 8.5, 5.2))
	root.add_child(w)
	w.set_process(false)
	w.step(0.05)
	ok(w.place.map_id == "basement" and w.camera.global_position.distance_to(eye) < 0.05, "loaded in a flight the camera is at %s, not %s" % [w.camera.global_position, eye])


## Wherever the story puts her down she can walk, and get to everything there is to use.
func _arrivals() -> void:
	var spots := [["capsule", 4.5, 4.5], ["danek_den", 5.5, 5.0], ["corridor", 2.5, 2.6], ["street", 2.5, 2.8], ["shed", 2.2, 4.8]]
	var first := StoryRules.initial_state(true)
	spots[0] = [first.mapId, first.playerX, first.playerY]
	spots.append_array(Story.DOOR_TO.values())
	for d: Dictionary in StoryData.DIALOGUES.values():
		for c: Dictionary in [d] + d.get("choices", []):
			for e: Variant in [c.get("effects"), c.get("skillCheck", {}).get("failureEffects"), c.get("skillCheck", {}).get("successEffects")]:
				if e is Dictionary and e.has("setMap"):
					spots.append([e.setMap.mapId, e.setMap.x, e.setMap.y])
	for spot: Array in spots:
		for act: int in [1, 2, 3, 4, 5]:
			var flags: Dictionary = StoryRules.with(first.flags, {"tookJacket": act > 1, "routerFixed": act > 1})
			var start := Vector2i(int(spot[1]), int(spot[2]))
			ok(StoryData.is_walkable(spot[0], start.x, start.y, act, flags), "%s, act %d: she is put into something" % [spot, act])
			var seen := {start: true}
			var next: Array[Vector2i] = [start]
			while next:
				var at: Vector2i = next.pop_back()
				for way: Vector2i in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
					var to := at + way
					if not seen.has(to) and StoryData.is_walkable(spot[0], to.x, to.y, act, flags):
						seen[to] = true
						next.append(to)
			for o: Dictionary in StoryData.MAPS[spot[0]].interactables:
				if StoryData.is_visible(o, act, flags):
					var m := Walk.middle(o)
					var close := seen.keys().any(func(t: Vector2i) -> bool: return Vector2(t.x + 0.5 - m.x, t.y + 0.5 - m.z).length() < Walk.REACH)
					ok(close, "%s, act %d: no way to %s" % [spot, act, o.id])


func _some_free_tile(map: String, act: int, flags: Dictionary) -> Vector2:
	var m: Dictionary = StoryData.MAPS[map]
	var free: Array[Vector2] = []
	for y: int in m.rows:
		for x: int in m.cols:
			# (A tile shut in on all sides is nowhere she could be.)
			var ways := [Vector2i(x + 1, y), Vector2i(x - 1, y), Vector2i(x, y + 1), Vector2i(x, y - 1)].filter(
					func(n: Vector2i) -> bool: return StoryData.is_walkable(map, n.x, n.y, act, flags))
			if ways and StoryData.is_walkable(map, x, y, act, flags):
				free.append(Vector2(x + 0.5, y + 0.5))
	return free.pick_random()


func _stray(w: Walk, map: String, act: int) -> void:
	var from := w.player.position
	var far := 0.0
	var stands := true
	var sound := true
	for i: int in 12:
		_way = Vector2.from_angle(randf() * TAU) * randf_range(0.3, 1)
		_runs = randf() < 0.5
		w.camera.behind = i % 3 != 0
		for k: int in 25:
			w.step(DT)
			var at := w.player.position
			stands = stands and w._is_free(floori(at.x), floori(at.z))
			sound = sound and at.is_finite() and w.camera.position.is_finite()
			far = maxf(far, at.distance_to(from))
	ok(stands, "%s in act %d: she stays where one can stand" % [map, act])
	ok(sound, "%s in act %d: positions are sound" % [map, act])
	ok(far > 0.4, "%s in act %d: she gets somewhere (%.2f from %s)" % [map, act, far, from])


func _use_everything(w: Walk, story: Story, used: Array[String]) -> void:
	_way = Vector2.ZERO
	for o: Dictionary in w.place.objects:
		var spot: Variant = null
		var best := Walk.REACH
		for y: int in range(0, w.size().y * 2):
			for x: int in range(0, w.size().x * 2):
				var p := Vector3(x / 2.0 + 0.25, 0, y / 2.0 + 0.25)
				var d := Walk.middle(o).distance_to(p)
				if d < best and Locomotion.room_around(p.x, p.z, w._is_free) >= 0.24:
					best = d
					spot = p
		ok(spot != null, "%s: a place to stand next to it" % o.id)
		if spot == null:
			continue
		w.player.arrive(spot.x, spot.z)
		w.step(DT)
		used.clear()
		w.use(o)
		var waited := 0
		while used.is_empty() and waited < 60:
			w.step(DT)
			waited += 1
		ok(used == [o.id], "%s answers (%s after %d)" % [o.id, used, waited])
		for k: int in 45:
			w.step(DT)
		ok(not w.player.use.active and w._is_free(floori(w.player.position.x), floori(w.player.position.z)), "%s lets her go" % o.id)
	story.state.act = 3
