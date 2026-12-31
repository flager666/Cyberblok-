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
	ok(steps[0] > 50, "her steps are heard (%d)" % steps[0])
	w.free()
	print("walk: %d checks, %s" % [checks, "OK" if not failures else "%d FAILED" % failures])
	quit(1 if failures else 0)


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
