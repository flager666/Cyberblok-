class_name Actor
extends Node3D
## Somebody of the story who stands or sits in a place: a movement that goes round and round, a
## gesture on top now and then, and those a talk asks for.

const FADE := 0.12
const BACK := 0.2
## Eyes above the joint of the head
const EYES := 0.07
## What each of them does all the time, and what they add on their own
const LIFE := {
	"player": {"base": "idle_live"}, "hologram": {"base": "idle"}, "npc": {"base": "wait"}, "npc_melci": {"base": "idle"},
	"jasnowidz": {"base": "sit_cross", "extras": ["sit_look_around", "sit_fold_arms", "sit_agree", "sit_frustrated_02"]},
	"flager": {"base": "sit_desk", "extras": ["sit_look_around"]},
}
const EXTRAS_EVERY := [12.0, 22.0]

var model := ""
var body: Node3D
## In a talk the gestures come from the talk
var talking := false:
	set(v):
		if talking != v:
			talking = v
			_plan_extra()

## For looking around: the bones and which of them is the head, −1 for none
var skeleton: Skeleton3D
var head := -1

var _moves: AnimationPlayer
var _base := ""
var _worn: Array[Node] = []
var _extras: Array = []
var _last_extra := ""
var _next_extra := INF
var _gesture_fade := 0.0


func _init(who := "") -> void:
	model = who


func _ready() -> void:
	body = load("res://characters/%s.gltf" % model).instantiate()
	add_child(body)
	skeleton = body.find_children("*", "Skeleton3D", true, false).pop_front()
	head = skeleton.find_bone("Head") if skeleton else -1
	if skeleton:
		_dress()
	_moves = body.get_node_or_null("Moves")
	if not _moves:
		return
	_moves.animation_finished.connect(_gesture_ended)
	live()
	_moves.seek(randf() * _moves.current_animation_length, true)


## What the place has for them to wear instead of what they have on: nodes that name a bone, made
## round its joint in metres and looking the way the actor does.
func put_on(things: Array[Node]) -> void:
	for old in _worn:
		old.free()
	_worn.assign(things.filter(func(n: Node) -> bool: return n.has_meta("wear")))
	for n in _worn:
		n.owner = null
		n.get_parent().remove_child(n)
	if skeleton:
		_dress()


func _dress() -> void:
	for n: Node3D in _worn:
		var bone := skeleton.find_bone(n.get_meta("wear"))
		var hanger := BoneAttachment3D.new()
		hanger.bone_idx = bone
		skeleton.add_child(hanger)
		hanger.bone_name = skeleton.get_bone_name(bone)
		var rest := _inside(skeleton) * skeleton.get_bone_global_rest(bone)
		n.transform = rest.affine_inverse() * Transform3D(Basis.IDENTITY, rest.origin)
		hanger.add_child(n)
		_worn[_worn.find(n)] = hanger


## Where a part of the body is in the actor.
func _inside(part: Node3D) -> Transform3D:
	var at := Transform3D.IDENTITY
	while part != self:
		at = part.transform * at
		part = part.get_parent()
	return at


func knows(clip: String) -> bool:
	return _moves != null and _moves.has_animation(clip)


## Back to what they do when nothing else is asked of them.
func live() -> void:
	var life: Dictionary = LIFE.get(model, {})
	set_base(life.get("base", "idle"), life.get("extras", []))


## The movement to go on with, from now on.
func set_base(clip: String, extras := _extras) -> void:
	_extras = extras
	if clip == _base or not knows(clip):
		return
	_base = clip
	_plan_extra()
	if not is_gesturing():
		_moves.play(clip, 0.6)


func is_gesturing() -> bool:
	return _moves != null and _moves.is_playing() and _moves.current_animation != _base


## One gesture, then back to what they were doing.
func play_once(clip: String, fade := FADE) -> bool:
	if not knows(clip):
		return false
	_gesture_fade = fade
	_moves.play(clip, fade)
	_moves.seek(0)
	return true


## In a film: what it says and no life of their own. The time comes from the film (`go_on`), and a
## movement that doesn't go round stays in its last pose.
func act(clip: String, rate := 1.0, fade := 0.45) -> void:
	_moves.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	_extras = []
	_next_extra = INF
	_moves.speed_scale = rate
	if clip == _base:
		return
	_base = clip
	_moves.play(clip, fade)
	_moves.seek(0)


func go_on(dt: float) -> void:
	_moves.advance(dt)


## The first of the movements whose name holds one of `words`.
func find_move(words: Array) -> String:
	if _moves:
		for word: String in words:
			for clip in _moves.get_animation_list():
				if word in clip:
					return clip
	return ""


func _gesture_ended(clip: StringName) -> void:
	if clip != _base:
		_moves.play(_base, maxf(BACK, _gesture_fade))
		_moves.seek(0)
		_plan_extra()


func _plan_extra() -> void:
	_next_extra = randf_range(EXTRAS_EVERY[0], EXTRAS_EVERY[1]) if _extras and not talking else INF


## Between the eyes, in the world.
func eyes() -> Vector3:
	if head < 0:
		return global_position + Vector3.UP * 1.45
	return skeleton.global_transform * skeleton.get_bone_global_pose(head).origin + Vector3.UP * EYES


func _process(delta: float) -> void:
	_next_extra -= delta
	if _next_extra > 0.0:
		return
	var others := _extras.filter(func(c: String) -> bool: return c != _last_extra)
	_last_extra = others.pick_random() if others else _extras[0]
	play_once(_last_extra)
	_next_extra = INF
