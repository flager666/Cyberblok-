extends SceneTree
## Plays the scenes the old game's motion tests ask for; see scripts/godot/motion-test.mjs.
## Arguments: folder with the scenes, which share of them, how many shares.


func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var dir := args[0]
	var takes: Array = JSON.parse_string(FileAccess.get_file_as_string(dir + "/takes.json"))
	var scenes := Array(DirAccess.get_files_at(dir)).filter(func(f: String) -> bool: return f.ends_with(".json") and f != "takes.json")
	scenes.sort()
	var spent := 0.0
	var frames := 0
	for i: int in range(int(args[1]), scenes.size(), int(args[2])):
		var scene: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("%s/%s" % [dir, scenes[i]]))
		var stage := MotionStage.new(scene.slot, scene.looks, scene.clips)
		stage.takes = takes
		var track := stage.perform(scene)
		var out := FileAccess.open("%s/%s.new" % [dir, scenes[i].get_basename()], FileAccess.WRITE)
		out.store_buffer(track.to_byte_array())
		out.close()
		spent += stage.spent
		frames += stage.frames
	print("%.2f ms a frame" % (spent / 1000.0 / frames))
	quit()
