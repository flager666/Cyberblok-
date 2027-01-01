extends SceneTree
## Every place of the story in every act and with every flag its variants depend on: each file must
## load, be dressed in the room materials and hold the things the story data shows there.
## godot --headless --path godot -s tests/rooms_test.gd

var checks := 0
var failures := 0


func _initialize() -> void:
	_run()


func ok(good: bool, what: String) -> void:
	checks += 1
	if not good:
		failures += 1
		print("  FAIL ", what)


func _run() -> void:
	await process_frame
	var seen := {}
	for map: String in Location.index():
		var entry: Dictionary = Location.index()[map]
		ok(StoryData.MAPS.has(map), "map %s" % map)
		_files(entry.room, map, seen)
		for id: String in entry.things:
			_files(entry.things[id], id, seen)
		for o: Dictionary in StoryData.MAPS[map].interactables:
			ok(entry.things.has(o.id), "%s has a model" % o.id)
	for file: String in seen:
		var part := Location.load_part(file)
		ok(part != null, file)
		if file.contains("/room"):
			ok(part.has_meta("look") and part.has_meta("key_light"), "%s has its light" % file)
		for mesh: MeshInstance3D in part.find_children("*", "MeshInstance3D", true, false):
			if mesh.mesh and mesh.mesh.get_surface_count():
				ok(mesh.mesh.surface_get_material(0) is ShaderMaterial, "%s/%s material" % [file, mesh.name])
		part.free()

	# Walk through the places as the story changes
	var place: Location = load("res://scenes/location.tscn").instantiate()
	root.add_child(place)
	place.set_process(false)
	var flags: Dictionary = StoryRules.initial_state().flags
	for act: int in [1, 2, 3, 4, 5]:
		for crisis: bool in [false, true]:
			flags.thermalCrisisActive = crisis
			flags.kondzioArrived = act > 1
			for map: String in Location.index():
				place.show_place(map, act, flags)
				place.animate(1.0, 0.1)
				var want: Array = StoryData.MAPS[map].interactables.filter(func(o: Dictionary) -> bool: return StoryData.is_visible(o, act, flags))
				ok(place.things.size() == want.size(), "%s in act %d: %d things, not %d" % [map, act, place.things.size(), want.size()])
	_flager(place)
	place.free()
	print("rooms: %d files, %d checks, %s" % [seen.size(), checks, "OK" if not failures else "%d FAILED" % failures])
	quit(1 if failures else 0)


func _files(entry: Dictionary, what: String, seen: Dictionary) -> void:
	ok(entry.variants.size() > 0, "%s has variants" % what)
	for v: Array in entry.variants:
		seen[v[-1]] = true


## Flager sits at the desk: hands over the keyboard, feet on the floor, and the visor on the head it
## moves with, until the last cigarette is out.
func _flager(place: Location) -> void:
	var flags: Dictionary = StoryRules.initial_state().flags
	place.show_place("server_room", 3, flags)
	var flager: Actor = place.actors.get("server_flager_desk")
	ok(flager != null, "Flager sits at the desk")
	if not flager:
		return
	var desk: Vector3 = place.things.server_flager_desk.position
	var moves: AnimationPlayer = flager.find_children("*", "AnimationPlayer", true, false)[0]
	moves.play("sit_desk")
	for k: int in 8:
		moves.seek(k * 0.5, true)
		flager.skeleton.force_update_all_bone_transforms()
		for side: String in ["L", "R"]:
			var hand := _bone(flager, side + "_Hand") - desk
			ok(hand.y > 0.77 and hand.y < 0.9 and absf(hand.x) < 0.3 and absf(hand.z - 0.1) < 0.14, "%s hand at the keyboard: %s" % [side, hand])
			var foot := _bone(flager, side + "_Foot") - desk
			ok(foot.y > 0.03 and foot.y < 0.2, "%s foot on the floor: %s" % [side, foot])
	var worn := flager.skeleton.find_children("*", "BoneAttachment3D", true, false)
	ok(worn.size() == 1, "one thing hangs on Flager's head")
	var band: MeshInstance3D = worn[0].find_children("*", "MeshInstance3D", true, false)[0]
	var at := (band.global_transform * band.get_aabb()).get_center()
	ok(at.distance_to(_bone(flager, "Head")) < 0.2, "the visor is at the head")


func _bone(who: Actor, bone: String) -> Vector3:
	return who.skeleton.global_transform * who.skeleton.get_bone_global_pose(who.skeleton.find_bone(bone)).origin
