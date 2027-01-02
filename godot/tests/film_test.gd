extends SceneTree
## The prologue and the epilogue: movements, shots, cues, lines and ways out (the cases of the old
## game's prologueChoreography.test.ts, with its limits, and epilogue.test.ts).
##   godot --headless --path godot -s tests/film_test.gd

const TRACKED := [&"Hip", &"Head", &"L_Hand", &"R_Hand", &"L_Foot", &"R_Foot"]

var checks := 0
var failed := 0


func _initialize() -> void:
	run.call_deferred()


func expect(ok: bool, what: String) -> void:
	checks += 1
	if not ok:
		failed += 1
		print("FAILED ", what)


func run() -> void:
	GameSettings.start()
	GameSettings.voice = false
	Lang.use("pl")
	movements()
	prologue()
	script()
	await epilogue()
	await people_of_epilogue()
	print("film: ", "OK" if failed == 0 else "FAILED", " (%d checks)" % checks)
	quit(1 if failed else 0)


# ── Movements ────────────────────────────────────────────────────────────────────────────────────

func places(person: Node3D, clip: StringName, t: float) -> Dictionary:
	var pose := BonePose.new(person)
	if clip:
		var mixer := ClipMixer.new(pose, person.get_node("Moves").get_animation_library(&""))
		var a := mixer.add(clip)
		a.runs = false
		a.loops = false
		a.weight = 1
		a.time = t
		mixer.update(0)
	pose.update_all()
	var out := {}
	for name: StringName in TRACKED:
		out[name] = pose.at[pose.find(name)]
	return out


func apart(a: Dictionary, b: Dictionary) -> float:
	return TRACKED.map(func(n: StringName) -> float: return a[n].distance_to(b[n])).max()


func movements() -> void:
	var person: Node3D = load("res://characters/player_underwear.gltf").instantiate()
	var moves: AnimationLibrary = person.get_node("Moves").get_animation_library(&"")
	var sleep := moves.get_animation(&"prolog_sen")
	var start := places(person, &"prolog_sen", 0)
	expect(apart(start, places(person, &"prolog_sen", sleep.length)) < 1e-3, "the sleep must come round without a seam")
	expect(apart(start, places(person, &"prolog_zryw", 0)) < 2e-3, "the jolt must cut in without a pop")
	var propped := places(person, &"prolog_zryw", moves.get_animation(&"prolog_zryw").length - 1e-3)
	expect(propped.Head.z - start.Head.z > 0.05, "the head rises at the end of the jolt")
	var back: float = person.get_meta(&"seat_back")
	var rest := places(person, &"", 0)
	var seated := places(person, &"prolog_wstawanie", 0)
	expect(seated.Hip.y < rest.Hip.y - 0.1, "the hips are down on the seat")
	expect(absf(rest.Hip.z - seated.Hip.z - back) < 0.01, "the hips sit behind the feet")
	expect(seated.L_Foot.distance_to(rest.L_Foot) < 0.02, "the feet stay planted while seated")
	var up := places(person, &"prolog_wstawanie", moves.get_animation(&"prolog_wstawanie").length - 1e-3)
	expect(up.Hip.distance_to(rest.Hip) < 0.03, "ends standing over the feet")
	expect(up.L_Foot.distance_to(rest.L_Foot) < 0.02, "the feet never slide")

	var two := AnimationLibrary.new()
	for clip: Array in [[&"a", 2.0], [&"b", 1.0]]:
		var still := Animation.new()
		still.length = clip[1]
		two.add_animation(clip[0], still)
	var row := ClipSequencer.new(ClipMixer.new(BonePose.new(person), two)).add(&"a", 0, 0, 0, true).add(&"b", 5, 1, 0.5)
	var a := row.parts[0].action
	var b := row.parts[1].action
	row.update(3)
	expect(a.weight == 1 and b.weight == 0, "only the first plays")
	for t: float in [5.5, 5.7, 5.9]:
		row.update(t)
		expect(b.weight > 0 and b.weight < 1 and absf(a.weight + b.weight - 1) < 1e-9, "weights make one at %s" % t)
	row.update(8)
	expect(b.weight == 0 and a.weight == 1, "the weight goes back")
	person.free()


# ── The prologue ─────────────────────────────────────────────────────────────────────────────────

func prologue() -> void:
	var film := Prologue.new()
	var heard: Array[StringName] = []
	var behind: Array[StringName] = []
	var ended := [0]
	film.sounded.connect(func(s: StringName) -> void: heard.append(s))
	film.behind_wanted.connect(func(s: StringName) -> void: behind.append(s))
	film.finished.connect(func() -> void: ended[0] += 1)
	root.add_child(film)
	film.set_process(false)
	var shown := {}
	var t := 0.0
	while t < Prologue.TIMES.length:
		film.show_at(t)
		var shot: Dictionary = Prologue.PLAN.shots[film.shot]
		shown[shot.id] = film.on_show
		expect(film.fade >= 0 and film.fade <= 1, "fade %s at %s" % [film.fade, t])
		expect(film.camera.global_position.is_finite(), "no camera at %s" % t)
		# Whoever plays is in the picture, somewhere in its middle part
		if shot.has("follow") and film.fade < 1:
			var who := film.lying if t < Prologue.TIMES.wake else film.standing
			expect(who.node.visible, "nobody there at %s" % t)
			var seen := film.camera.unproject_position(who.at(who.eye)) / film.get_viewport().get_visible_rect().size
			expect(not film.camera.is_position_behind(who.at(who.eye)) and Rect2(0.1, 0.08, 0.8, 0.84).has_point(seen), "the face is at %s at %s s" % [seen, t])
		# Out of her own eye: the message, and nothing of herself
		var looks: bool = shot.id == "implant"
		expect(film._view._implant.visible == looks and (film.implant_age >= 0) == looks, "the view of the implant at %s" % t)
		if looks:
			expect(not film.lying.node.visible and not film.standing.node.visible, "she sees herself at %s" % t)
		if shot.id == "street":
			expect(film._crowd.visible and film._crowd.walkers.walkers.size() == 3, "nobody in the street at %s" % t)
		if film.on_show == "capsule":
			expect(film._clock[0].visible == (t < Prologue.TIMES.clock) and film._clock[1].visible == (t >= Prologue.TIMES.clock), "the clock at %s" % t)
		t += 0.05
	var planned := {}
	for s: Dictionary in Prologue.PLAN.shots:
		planned[s.id] = s.set
	expect(shown == planned and shown.size() == 14, "the sets %s" % shown)
	for part: Node3D in film._moving:
		expect(part != null, "something that moves is missing")
	# One mesh can be lit by eight lamps at most
	for id: String in film._sets:
		var lamps: int = film._sets[id].find_children("*", "OmniLight3D", true, false).size()
		expect(lamps <= (8 if id != "capsule" else 9), "%d lamps in %s" % [lamps, id])
	expect(heard == Array([&"eye_flash", &"glitch", &"radio_chirp"], TYPE_STRING_NAME, &"", null), "the sounds %s" % [heard])
	expect(behind == Array([&"loop_prologue_exterior", &"loop_prologue_corridor", &"loop_prologue_capsule"], TYPE_STRING_NAME, &"", null), "what is behind %s" % [behind])
	film.show_at(Prologue.TIMES.length)
	expect(film.fade == 1, "it ends in black")
	film.set_process(true)
	film.skip()
	film.skip()
	expect(ended[0] == 1, "it ends once, not %d times" % ended[0])
	film.free()


# ── The epilogue ─────────────────────────────────────────────────────────────────────────────────

func script() -> void:
	var beats := StoryData.EPILOGUE
	expect(Story.GOOD_ENDINGS.size() == 2 and "cisza_radiowa" in Story.GOOD_ENDINGS and "salata" in Story.GOOD_ENDINGS, "which endings have it")
	expect(beats.size() >= 18, "too few lines")
	var acts: Array = beats.map(func(b: Dictionary) -> String: return b.act)
	expect(acts.find("evening_cabin") > 0 and acts.find("night_horizon") > acts.find("evening_cabin"), "the order of the acts")
	var ids := {}
	var all := ""
	for b: Dictionary in beats:
		expect(not ids.has(b.id), "twice " + b.id)
		ids[b.id] = true
		all += b.text + "\n"
		expect(b.text.strip_edges() != "" and b.text.length() < 1100, "the text of " + b.id)
		var s := Epilogue.reading_time(b)
		expect(s >= 3.8 and s <= 13.5, "%s lasts %s s" % [b.id, s])
	for words: String in ["Rok 2036", "Martwa Strefa", "adresu MAC", "Głębokiego Południa", "pompa wody", "lampa naftowa", "Sektorze Alfa", "DDR4", "HyperQuantumCPU", "bliczka przeprosinowego"]:
		expect(all.contains(words), "nothing about " + words)
	expect(beats[-1].isFinaleTitle and beats[-1].text.contains("Ciąg dalszy nastąpi"), "the title at the end")
	for pair: Array in [["day_farm", "2036"], ["evening_cabin", "CHATA"], ["night_horizon", "NOWEJ WARSZAWY"]]:
		expect(Epilogue.ACTS[pair[0]][1].contains(pair[1]), "the name of " + pair[0])


func epilogue() -> void:
	for drive: bool in [false, true]:
		var film := Epilogue.new(drive)
		var heard := {}
		var behind: Array[StringName] = []
		var ended := [0]
		film.sounded.connect(func(s: StringName) -> void: heard[s] = true)
		film.behind_wanted.connect(func(s: StringName) -> void:
			if not behind or behind[-1] != s:
				behind.append(s))
		film.finished.connect(func() -> void: ended[0] += 1)
		root.add_child(film)
		film.set_process(false)
		expect(film._things.Drive.visible == drive, "the disk of Fifi")
		# A pause holds the line
		film.toggle_pause()
		for i: int in 200:
			film._process(0.1)
		expect(film.index == 0 and film.progress == 0, "a pause doesn't hold")
		film.toggle_pause()
		film.toggle_auto()
		for i: int in 200:
			film._process(0.1)
		expect(film.index == 0, "goes on without Auto")
		film.toggle_auto()
		film.go_next()
		film.go_back()
		film.go_back()
		expect(film.index == 0, "before the first line")
		var long := 0.0
		var seen := {}
		while ended[0] == 0 and long < 400:
			# Process is off, so the lines are led by hand
			film.set_process(true)
			film._process(0.1)
			film.set_process(ended[0] == 0)
			long += 0.1
			seen[film.beat().id] = true
			expect(film.camera.global_position.is_finite(), "no camera in " + film.beat().id)
			if int(long * 10) % 200 == 0:
				await process_frame
		var full: float = StoryData.EPILOGUE.map(Epilogue.reading_time).reduce(func(a: float, b: float) -> float: return a + b)
		expect(seen.size() == StoryData.EPILOGUE.size(), "%d lines seen" % seen.size())
		expect(absf(long - full) < 20, "lasts %s s instead of %s s" % [long, full])
		expect(behind == Array([&"loop_epilogue_day", &"loop_epilogue_evening", &"loop_epilogue_horizon", &""], TYPE_STRING_NAME, &"", null), "what is behind %s" % [behind])
		for s: String in ["lighter", "gravel_bike", "notebook_thud", "soldering_tap", "lamp_out"]:
			expect(heard.has(StringName("epilogue_" + s)), "never heard " + s)
		film.free()


## Who stands, sits and leans in every line: with their models, where the crates and the table are.
func people_of_epilogue() -> void:
	var film := Epilogue.new()
	root.add_child(film)
	film.set_process(false)
	for i: int in film.beats.size():
		film.index = i
		film._show_beat(i == 0)
		for k: int in 90:
			film.animate(1.0 / 30, 1.0 / 30)
		var act: String = film.beat().act
		if act == "night_horizon":
			continue
		var heroes: Dictionary = film._day if act == "day_farm" else film._evening
		for who: String in heroes:
			var hero: Epilogue.Hero = heroes[who]
			if not hero.root.visible:
				continue
			var playing: String = hero.actor._moves.assigned_animation
			var note := "%s in %s (%s)" % [who, film.beat().id, playing]
			expect(hero.actor.knows(playing), note + " has no movement")
			var at := func(bone: String) -> Vector3:
				var s := hero.actor.skeleton
				return s.global_transform * s.get_bone_global_pose(s.find_bone(bone)).origin
			var feet: float = minf(at.call("L_Foot").y, at.call("R_Foot").y)
			if not playing.begins_with("epi_ride"):
				expect(feet > 0.03 and feet < 0.17, note + ": feet at %.2f" % feet)
			if playing.begins_with("epi_sit"):
				expect(absf(at.call("Hip").y - 0.55) < 0.06, note + ": not on the crate")
			if playing == "epi_table":
				for bone: String in ["L_Hand", "R_Hand"]:
					var hand: Vector3 = at.call(bone)
					expect(hand.y > 0.83 and hand.y < 0.93 and absf(hand.x) < 0.875 and absf(hand.z) < 0.575, note + ": %s at %s, not on the table" % [bone, hand])
			if playing in ["walk", "walk_live", "idle", "idle_live"]:
				var lean: Vector3 = at.call("Head") - at.call("Hip")
				expect(Vector2(lean.x, lean.z).length() < 0.15, note + ": leans %s" % lean)
	expect(film._day.Fagatka.actor.skeleton.find_children("FagatkaEmber", "", true, false).size() == 1, "no cigarette in the hand")
	expect(film._day.Flager.actor.skeleton.find_children("FlagerPack", "", true, false).size() == 1, "no pack on the back")
	film.free()
