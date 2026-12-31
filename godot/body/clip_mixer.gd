class_name ClipMixer
extends RefCounted
## Plays several movements at once and mixes them by weight, bone by bone, in the order they were
## added. What no movement covers stays as the skeleton was made.

class Action:
	var name: StringName
	var clip: Animation
	var time := 0.0
	var weight := 0.0
	## Its time runs by itself
	var runs := true
	var loops := true
	var over := false
	## Tracks and the bones they move
	var turns: PackedInt32Array
	var turn_bones: PackedInt32Array
	var moves: PackedInt32Array
	var move_bones: PackedInt32Array

var actions: Array[Action] = []
var _pose: BonePose
var _clips: AnimationLibrary
var _known := {}
var _turn_share: PackedFloat32Array
var _move_share: PackedFloat32Array


func _init(pose: BonePose, clips: AnimationLibrary) -> void:
	_pose = pose
	_clips = clips
	_turn_share.resize(pose.count)
	_move_share.resize(pose.count)


func has(clip: StringName) -> bool:
	return _clips.has_animation(clip)


func length(clip: StringName) -> float:
	return _clips.get_animation(clip).length


func names() -> Array[StringName]:
	return _clips.get_animation_list()


## Adds a movement at the end of the row; it stands still at weight 0 until told otherwise.
func add(clip: StringName) -> Action:
	var a: Action = _known.get(clip)
	if a == null:
		a = Action.new()
		a.name = clip
		a.clip = _clips.get_animation(clip)
		for t: int in a.clip.get_track_count():
			var bone := _pose.find(a.clip.track_get_path(t).get_concatenated_subnames())
			if a.clip.track_get_type(t) == Animation.TYPE_ROTATION_3D:
				a.turns.append(t)
				a.turn_bones.append(bone)
			else:
				a.moves.append(t)
				a.move_bones.append(bone)
		_known[clip] = a
	if a not in actions:
		actions.append(a)
	return a


func remove(a: Action) -> void:
	actions.erase(a)


## Runs all clocks and puts the mixed pose into the skeleton's arrays.
func update(dt: float) -> void:
	_pose.to_rest()
	_turn_share.fill(0)
	_move_share.fill(0)
	var rot := _pose.rot
	var pos := _pose.pos
	for a: Action in actions:
		if a.runs and not a.over:
			a.time += dt
			if a.time >= a.clip.length:
				if a.loops:
					a.time = fposmod(a.time, a.clip.length)
				else:
					a.time = a.clip.length
					a.over = true
		var w := a.weight
		if w <= 0.0:
			continue
		var clip := a.clip
		var time := a.time
		for k: int in a.turns.size():
			var b := a.turn_bones[k]
			var q := clip.rotation_track_interpolate(a.turns[k], time)
			var had := _turn_share[b]
			_turn_share[b] = had + w
			rot[b] = q if had == 0.0 else rot[b].slerp(q, w / (had + w))
		for k: int in a.moves.size():
			var b := a.move_bones[k]
			var p := clip.position_track_interpolate(a.moves[k], time)
			var had := _move_share[b]
			_move_share[b] = had + w
			pos[b] = p if had == 0.0 else pos[b].lerp(p, w / (had + w))
	for b: int in _pose.count:
		var w := _turn_share[b]
		if w > 0.0 and w < 1.0:
			rot[b] = rot[b].slerp(_pose.rest_rot[b], 1.0 - w)
		w = _move_share[b]
		if w > 0.0 and w < 1.0:
			pos[b] = pos[b].lerp(_pose.rest_pos[b], 1.0 - w)
	_pose.pos = pos
