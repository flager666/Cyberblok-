class_name Fagatka
extends Node3D
## Fagatka in the world: where she goes, what stops her, what her hands do, and her body to match.
## `drive()` runs once a frame and gets the wishes of the controls.

signal stepped(volume: float)

class Drive:
	## Way the controls ask for in the world (length 0..1), and whether at a run
	var way := Vector2.ZERO
	var sprints := false
	## A dialogue, a menu or a scene has the controls; `scene`: it even owns her walk to things
	var locked := false
	var scene := false
	## Where the camera behind her looks (yaw, pitch), x NAN for none
	var look := Vector2(NAN, 0)

const OUTFITS := {true: "player", false: "player_underwear"}

var loco := Locomotion.new()
## Speed over the ground
var speed := 0.0
var use := UseAction.new()
var reactions := PlayerReactions.new()
var body: PlayerBody
var animator: GaitAnimator
var pose: BonePose
## Somebody a scene wants her to face, as a yaw; NAN for nobody
var face := NAN
## Her hand is at her head for so long: her head stays where the hand expects it
var head_busy_for := 0.0
## Eyes of whoever she talks to, or null; and her nods
var looks_at: Variant = null
var look := HeadLook.new()
## Around her: set by whoever builds the place
var people: Array[PlayerReactions.Person] = []
var bumped: PlayerReactions.Person
var rain := false
## (from, way, far) → solid point or null
var probe := Callable()
## Tests put their own chance here
var chance := randf

var _model: Node3D
var _head := 0
var _outfit := ""
var _blocked := false
var _bank := 0.0
var _state := {}
var _late := 0
var _around := PlayerReactions.Surroundings.new()


## Her eyes, over her feet: neither a sway nor a gesture moves them.
func eyes() -> Vector3:
	return Vector3(position.x, clampf(pose.at[_head].y + Actor.EYES, 1.1, 1.95), position.z)


## Where they really are now.
func head_at() -> Vector3:
	var at := pose.at[_head]
	return Vector3(at.x, clampf(at.y + Actor.EYES, 1.1, 1.95), at.z)


## The light round her goes down with that of the room.
func dim(share: float) -> void:
	var glow: OmniLight3D = $Glow
	if not glow.has_meta(&"energy"):
		glow.set_meta(&"energy", glow.light_energy)
	glow.light_energy = glow.get_meta(&"energy") * share


func running() -> bool:
	return speed >= Locomotion.RUNS_FROM


## Another place: she stands there and has forgotten the last one.
func arrive(x: float, z: float) -> void:
	position = Vector3(x, 0, z)
	loco = Locomotion.new()
	loco.yaw = PI
	speed = 0
	face = NAN
	_blocked = false
	_bank = 0
	use.reset()
	reactions.reset()
	if body:
		body.reset()


## The story as it is now: what she wears, how she feels, what is in her way.
func set_story(state: Dictionary) -> void:
	_state = state
	var outfit: String = OUTFITS[state.flags.tookJacket == true]
	if outfit == _outfit:
		return
	_outfit = outfit
	if _model:
		_model.queue_free()
	_model = load("res://characters/%s.gltf" % outfit).instantiate()
	add_child(_model)
	pose = BonePose.new(_model)
	var moves: AnimationPlayer = _model.get_node("Moves")
	animator = GaitAnimator.new(pose, moves.get_animation_library(&""), _model.get_meta(&"gait"))
	animator.chance = chance
	animator.start()
	body = PlayerBody.new(pose)
	_head = pose.find("Head")


func _free(x: int, z: int) -> bool:
	return StoryData.is_walkable(_state.mapId, x, z, _state.act, _state.flags)


## Closer to walls and things than usual she only goes to use one, and from there only out.
func can_walk(x: float, z: float) -> bool:
	var room := Locomotion.room_around(x, z, _free)
	return room > 0.0 and (use.active or room >= Locomotion.room_around(position.x, position.z, _free))


## Uses a thing: she reaches for it, and `effect` runs when she touches it; at once when there is
## nothing to reach for.
func use_thing(kind: String, thing: Node3D, effect: Callable) -> void:
	if use.reaching:
		# The button again: no need to watch it
		use.skip()
		return
	var motion: Array = UseAction.MOTIONS.get(kind, [])
	var point: Variant = Solid.touch(thing, position, motion) if motion and thing else null
	if point == null or not use.begin(motion, point, position, loco, effect):
		effect.call()
		return
	_late = Time.get_ticks_msec() + int(UseAction.TOUCH_LATEST * 1000)


func drive(dt: float, d: Drive) -> void:
	var weak: bool = _state.flags.nuggetsyDebuff == true
	if use.reaching and Time.get_ticks_msec() > _late:
		use.hurry()
	var wish: Locomotion.Wish
	var walks_off := false
	if d.locked:
		# Something else took the controls before her hand was there
		use.cancel()
		wish = null if d.scene else use.steer(position, loco, _blocked)
		if wish == null:
			# She only comes to a stop and turns to whoever she talks to
			wish = Locomotion.Wish.new(NAN, 0, face)
			loco.step(wish, dt)
			loco.speed = 0
			_slow_down(dt)
		else:
			_move(wish, dt)
	else:
		var goes := d.way.length() > 0.01
		var its := use.steer(position, loco, _blocked)
		if its and (use.reaching or not goes):
			wish = its
		else:
			var target := Locomotion.target_speed_for(StoryRules.move_speed(_state.flags, _state.stats, _state.act), d.way.length(), d.sprints, weak)
			wish = Locomotion.Wish.new(atan2(d.way.x, d.way.y) if goes else NAN, target if goes else 0.0)
		walks_off = goes and not use.reaching
		_move(wish, dt)
	_animate(dt, d, wish, walks_off, weak)


func _slow_down(dt: float) -> void:
	speed *= exp(-14.0 * dt)
	if speed < 0.01:
		speed = 0


func _move(wish: Locomotion.Wish, dt: float) -> void:
	wish.blocked = _blocked
	loco.step(wish, dt)
	var pace := loco.pace()
	if pace <= 0.015:
		_blocked = false
		_slow_down(dt)
		return
	var from := position
	if can_walk(position.x + loco.vx * dt, position.z):
		position.x += loco.vx * dt
	if can_walk(position.x, position.z + loco.vz * dt):
		position.z += loco.vz * dt
	var moved := from.distance_to(position) / dt
	# Along a wall she keeps her pace; straight into one she stops instead of pushing on
	_blocked = moved < 0.25 * pace
	if _blocked:
		loco.speed = minf(loco.speed, 0.5)
		loco.slide_x = 0
		loco.slide_z = 0
	speed += (moved - speed) * (1.0 - exp(-12.0 * dt))


func _animate(dt: float, d: Drive, went: Locomotion.Wish, walks_off: bool, weak: bool) -> void:
	# Into the bend with the body: the faster and the tighter, the more
	var most := 0.11 if running() else 0.05
	_bank += (clampf(-loco.yaw_rate * loco.speed * 0.011, -most, most) - _bank) * (1.0 - exp(-10.0 * dt))
	head_busy_for = maxf(0, head_busy_for - dt)
	var gestures := animator.is_gesturing()
	animator.talks = d.locked or use.active
	use.update(dt, walks_off, gestures or d.scene)

	pose.origin = position
	pose.facing = Quaternion(Vector3.UP, loco.yaw) * Quaternion(Vector3.BACK, _bank)
	var wish := BodyWish.new()
	wish.loco = loco
	wish.speed = speed
	var goes := went.target_speed > 0.0
	wish.go = went.go if goes else NAN
	wish.target_speed = went.target_speed
	wish.face = went.face
	wish.quick = went.quick or not is_nan(went.face)
	wish.tired = weak
	wish.manner = Manner.of(_state)
	wish.held = _blocked and goes
	wish.head_busy = d.locked or head_busy_for > 0.0
	if not d.locked:
		wish.look = d.look
	var watches := use.pose(wish)

	var s := _around
	s.at = position
	s.loco = loco
	s.speed = speed
	s.go = wish.go
	s.people = people
	s.bumped = bumped
	s.rain = rain
	s.weak = weak
	s.manner = wish.manner
	s.busy = d.locked or use.active or gestures
	s.walkable = can_walk
	s.probe = probe
	reactions.update(dt, s)
	wish.brace = reactions.brace
	wish.posture = reactions.posture
	wish.sway = reactions.sway
	wish.thrown = reactions.thrown
	if not watches:
		wish.watch = reactions.watch
		wish.watch_weight = reactions.watch_weight

	var foot := body.animate(animator, dt, wish)
	look.turn_pose(pose, _head, loco.yaw, looks_at if head_busy_for <= 0.0 else null, dt)
	pose.show()
	_model.quaternion = pose.facing
	if foot and not d.locked:
		stepped.emit(0.45 if wish.manner == &"wary" and not running() else 1.0)
