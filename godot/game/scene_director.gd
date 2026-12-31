class_name SceneDirector
extends RefCounted
## Has the camera while a scene plays (Cinematics) or a talk is filmed (TalkStage), sets off the
## effects of a scene and hands the camera back afterwards.

## The scene of the line on the screen: id of the line, or ""
var wanted := "":
	set(id):
		wanted = id if Cinematics.CUES.has(id) else ""

var _walk: Walk
var _stage: TalkStage
var _fx: SceneFx
var _line := ""
var _cue := {}
## The picture comes from a talk, not from a scene
var _talk := false
var _t := 0.0
var _before := -1.0
## The way she faces for the offsets, the same through the whole scene; and whom she turns to
var _frame_yaw := 0.0
var _face := NAN
var _blend := 0.0
var _from_at: Vector3
var _from_look: Vector3
var _from_fov := 40.0
var _look: Vector3


func _init(walk: Walk, stage: TalkStage, fx: SceneFx) -> void:
	_walk = walk
	_stage = stage
	_fx = fx
	fx.director = self


func films() -> bool:
	return not _cue.is_empty()


func films_talk() -> bool:
	return _talk


## Where an anchor of a scene is now.
func anchor(a: Variant) -> Vector3:
	var her := _walk.player
	if a is String:
		match a:
			"player":
				return her.position
			"player_neck":
				# The port at the back of the head, just under the hairline
				return her.head_at() - Vector3(sin(her.loco.yaw) * 0.08, 0.06, cos(her.loco.yaw) * 0.08)
		return her.head_at()
	if a.has("point"):
		return Cinematics.v3(a.point)
	var y := Vector3.UP * float(a.get("y", 1.0))
	for o: Dictionary in StoryData.MAPS[_walk.place.map_id].interactables:
		if o.id == a.interactable:
			return Walk.middle(o) + y
	return her.position + y


## Before she moves: which picture is on, and whom she turns to.
func update(dt: float) -> void:
	_t += dt
	var talk := _stage.film(dt, wanted != "")
	var cue: Dictionary = Cinematics.CUES[wanted] if wanted else talk
	if wanted != _line or not is_same(cue, _cue):
		_change(cue)
	_walk.player.face = _face if wanted else _stage.her_face()
	_fx.update(dt)


func _change(cue: Dictionary) -> void:
	var camera := _walk.camera
	var was_talk := _talk
	var was_scene := films() and not was_talk
	var her := _walk.player.loco.yaw
	_talk = not cue.is_empty() and not wanted
	if cue:
		_from_at = camera.position
		_from_look = _look if films() else camera.target
		_from_fov = camera.fov
		_blend = cue.get("blendIn", Cinematics.BLEND_IN)
		_t = 0
		_before = -1
		if cue.has("face"):
			var to := anchor(cue.face) - _walk.player.position
			_face = NAN if Vector2(to.x, to.z).length() < 0.05 else atan2(to.x, to.z)
		elif not was_scene or _talk:
			_face = NAN
		if not was_scene or cue.has("face"):
			_frame_yaw = her if is_nan(_face) else _face
	elif films():
		# The usual camera takes over from where this one is
		camera.target = _look
		camera.recentre(her)
		_face = NAN
		_fx.end()
	_line = wanted
	_cue = cue


func _place(f: Cinematics.Frame) -> Array[Vector3]:
	return [anchor(f.anchor) + (Cinematics.to_world(f.offset, _frame_yaw) if f.hers else f.offset), anchor(f.look) + f.look_offset]


## Puts the camera where the picture wants it.
func frame() -> void:
	var camera := _walk.camera
	var s := Cinematics.sample(_cue, _t)
	var p := _place(s.frame)
	var fov := s.frame.fov
	var roll := s.frame.roll
	if s.before:
		var b := _place(s.before)
		p = [p[0].lerp(b[0], s.before_weight), p[1].lerp(b[1], s.before_weight)]
		fov = lerpf(fov, s.before.fov, s.before_weight)
		roll = lerpf(roll, s.before.roll, s.before_weight)
	if _talk:
		var size := camera.get_viewport().get_visible_rect().size
		fov = TalkShots.widen(fov, size.x / size.y)
	if _t < _blend:
		var w := 1.0 - smoothstep(0, 1, _t / _blend)
		p = [p[0].lerp(_from_at, w), p[1].lerp(_from_look, w)]
		fov = lerpf(fov, _from_fov, w)
		roll *= 1.0 - w
	_look = p[1]
	camera.fov = fov
	camera.look_at_from_position(p[0], p[1])
	if roll:
		camera.rotate_object_local(Vector3.BACK, roll)
	for f: Dictionary in Cinematics.fx_due(_cue, _before, _t):
		_fx.start(f.id, f.get("anchor"))
	_before = _t


## Another place under her feet.
func moved() -> void:
	_stage.moved()
	_fx.stop()
