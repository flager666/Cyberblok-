@tool
extends "res://rooms/import_room.gd"
## Finishes a person made by scripts/godot/export-characters.ts: comic shading, and every movement
## from the `.clips` file next to the model as an animation in the `AnimationPlayer`.

const GOES_ROUND := ["idle", "wait", "walk", "run", "sit_cross", "sit_trance", "idle_live", "walk_live", "walk_easy", "run_live", "run_easy", "prolog_sen",
	"sit_desk", "sit_rest", "epi_sit_smoke", "epi_sit_rest", "epi_table", "epi_ride", "epi_straddle", "epi_trace"]


func _post_import(scene: Node) -> Object:
	super(scene)
	var file := get_source_file().get_basename() + ".clips"
	var skeleton: Skeleton3D = scene.find_children("*", "Skeleton3D", true, false).pop_front()
	if skeleton == null or not FileAccess.file_exists(file):
		return scene
	var bytes := FileAccess.get_file_as_bytes(file)
	var at := 4 + bytes.decode_u32(0)
	var header: Dictionary = JSON.parse_string(bytes.slice(4, at).get_string_from_utf8())
	if header.get("gait"):
		scene.set_meta(&"gait", header.gait)
	if header.get("seat_back"):
		scene.set_meta(&"seat_back", header.seat_back)
	var path := str(scene.get_path_to(skeleton))
	var library := AnimationLibrary.new()
	for clip: Dictionary in header.clips:
		var animation := Animation.new()
		animation.length = clip.length
		animation.loop_mode = Animation.LOOP_LINEAR if clip.name in GOES_ROUND else Animation.LOOP_NONE
		for t: Array in clip.tracks:
			_add_track(animation, NodePath("%s:%s" % [path, header.bones[t[0]]]), t, bytes, at)
		library.add_animation(clip.name.replace(".", "_"), animation)
	var player := AnimationPlayer.new()
	player.name = "Moves"
	scene.add_child(player)
	player.owner = scene
	player.add_animation_library(&"", library)
	return scene


## `t`: bone, kind (0 rotation, 1 position), number of keys, where the times and the values start.
func _add_track(animation: Animation, path: NodePath, t: Array, bytes: PackedByteArray, at: int) -> void:
	var turning: bool = t[1] == 0
	var track := animation.add_track(Animation.TYPE_ROTATION_3D if turning else Animation.TYPE_POSITION_3D)
	animation.track_set_path(track, path)
	var times: int = at + int(t[3])
	var values: int = at + int(t[4])
	for k: int in int(t[2]):
		var time := bytes.decode_float(times + k * 4)
		if turning:
			var o := values + k * 8
			var q := Quaternion(bytes.decode_s16(o), bytes.decode_s16(o + 2), bytes.decode_s16(o + 4), bytes.decode_s16(o + 6)).normalized()
			animation.rotation_track_insert_key(track, time, q)
		else:
			var o := values + k * 12
			animation.position_track_insert_key(track, time, Vector3(bytes.decode_float(o), bytes.decode_float(o + 4), bytes.decode_float(o + 8)))
