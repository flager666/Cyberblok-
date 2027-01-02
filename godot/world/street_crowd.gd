class_name StreetCrowd
extends Node3D
## The people of StreetWalkers to look at. One has a model of her own; the others borrow the build
## and the clothes of people from the game, dyed, and keep their faces under an umbrella. They walk
## by the same recordings as Fagatka.

## `side`: hand with the umbrella, 1 left, −1 right; `fade`: 1 is grey; `lift`, `ahead`: the
## umbrella is held this much higher and further ahead; `soft_elbow`: modelled with dead straight
## arms, the free one never locks
const LOOKS := [
	{"model": "passer_girl", "stands": "wait", "height": 1.52, "dye": Color.WHITE, "brighter": 1.0, "fade": 0.0, "cloth": Color("2a0d12"), "light": Color("fca5a5"), "side": 1, "lift": 0.01, "ahead": 0.04, "soft_elbow": true},
	{"model": "hologram", "stands": "idle", "height": 1.55, "dye": Color("9fb0d6"), "brighter": 2.4, "fade": 0.5, "cloth": Color("2a1220"), "light": Color("f472b6"), "side": -1},
	{"model": "npc", "stands": "wait", "height": 1.5, "dye": Color("9db0a4"), "brighter": 1.7, "fade": 0.6, "cloth": Color("0d2226"), "light": Color("fbbf24"), "side": -1},
]
## Height of a model as it comes, and of the one that `HOLD` was measured on
const AS_MADE := 1.54
## Where the hand holds the umbrella, seen from the hips: to its own side, up, ahead
const HOLD := Vector3(0.09, 0.19, 0.21)
## The canopy leans into the rain, and away from who passes close by
const LEAN := 0.12
const LEAN_AWAY := 0.2
const LIFT_FOR_OTHERS := 0.05
## How strongly the shaft lights up its owner
const SHINE := 2.2
const SOFT_ELBOW := deg_to_rad(155)
## Drawn while within this of the picture: shadows and umbrellas reach further than they do
const MARGIN := 1.3
## So much of whoever walks between the camera and her is left out of the picture
const VEIL := 0.8
const VEIL_RATE := 9.0
## Half as wide as an umbrella and she together, as high as an umbrella and a body under it
const COVER := Umbrella.RADIUS + 0.12
const COVER_HEIGHT := 2.0
const HER_CHEST := 0.95


class Body:
	var walker: StreetWalkers.Walker
	var look: Dictionary
	var node := Node3D.new()
	var pose: BonePose
	var body: PlayerBody
	var animator: GaitAnimator
	var parts: Array[MeshInstance3D] = []
	var umbrella: Umbrella
	var person: PlayerReactions.Person
	var balance := Balance.new()
	var wish := BodyWish.new()
	## How the umbrella hangs behind the hand's motion
	var swing := Vector2(LEAN, 0)
	var swing_speed := Vector2.ZERO
	var hips_were: Vector3
	var veil := 0.0


var walkers: StreetWalkers
## Whoever can be seen now, for her to look at and make room for
var people: Array[PlayerReactions.Person] = []
## Whom she has just run into
var bumped: PlayerReactions.Person

var _bodies: Array[Body] = []
var _count := 3
var _shadows := true
var _here := false
## A scene sent them away: they come back out of the camera's sight
var _unseen := false


func _init(count := 3, shadows := true) -> void:
	_count = count
	_shadows = shadows
	visible = false


## Nobody is on the Street: another room, or (`for_scene`) a scene that is not theirs.
func leave(for_scene := false) -> void:
	if _here:
		_unseen = for_scene
	_here = false
	visible = false
	people.clear()
	bumped = null


func update(dt: float, now: StreetWalkers.Now, camera: Camera3D) -> void:
	if not _bodies:
		if not walkers:
			walkers = StreetWalkers.new(_count, randi())
		for i: int in walkers.walkers.size():
			_bodies.append(_make(walkers.walkers[i], LOOKS[i % LOOKS.size()]))
	if not _here:
		_here = true
		visible = true
		walkers.spread(now, func(x: float, z: float) -> bool: return _in_view(camera, x, z) if _unseen else false)
	walkers.step(dt, now)
	people.clear()
	bumped = null
	for b: Body in _bodies:
		_show(b, dt, camera, now)


func _in_view(camera: Camera3D, x: float, z: float) -> bool:
	for p: Plane in camera.get_frustum():
		if p.distance_to(Vector3(x, 0.85, z)) > MARGIN:
			return false
	return true


## Does somebody at (x, z) stand before the camera at `eye` so that she cannot be seen?
static func in_the_way(eye: Vector3, her: Vector2, who: Vector2) -> bool:
	var to := her - Vector2(eye.x, eye.z)
	var far := maxf(1e-3, to.length())
	var from := who - Vector2(eye.x, eye.z)
	var along := from.dot(to) / far
	if along < -COVER or along > far - 0.15:
		return false
	# Seen from high above the line to her passes over their heads
	var height := eye.y + (HER_CHEST - eye.y) * maxf(0, along / far)
	return absf(from.cross(to)) / far < COVER and height < COVER_HEIGHT


func _show(b: Body, dt: float, camera: Camera3D, now: StreetWalkers.Now) -> void:
	var w := b.walker
	# The camera can end up under somebody's umbrella: then it looks through them
	var eye := camera.global_position
	var under := eye.y < 2.0 and Vector2(eye.x - w.x, eye.z - w.z).length() < COVER
	if not w.out or under or not _in_view(camera, w.x, w.z):
		b.node.visible = false
		return
	var veil := VEIL if in_the_way(eye, Vector2(now.x, now.z), Vector2(w.x, w.z)) else 0.0
	b.veil += (veil - b.veil) * (1.0 - exp(-VEIL_RATE * dt))
	if b.veil < 0.02 and veil == 0.0:
		b.veil = 0
	if not b.node.visible:
		b.body.reset()
		b.balance.reset()
	b.node.visible = true

	b.pose.origin = Vector3(w.x, 0, w.z)
	b.pose.facing = Quaternion(Vector3.UP, w.loco.yaw)
	b.node.position = b.pose.origin
	b.node.quaternion = b.pose.facing
	_place_hand(b)
	if not is_nan(w.hit_way):
		# The shoulder she runs into is the one on the far side of where it throws them
		b.balance.lose(&"bump", w.hit_way, w.hit_hard, -1 if Locomotion.wrapped(w.hit_way - w.loco.yaw) > 0.0 else 1, NAN)
		bumped = b.person
	b.balance.update(dt, NAN)
	var lean := b.balance.lean
	var posture := BodyWish.Posture.new()
	posture.stoop = 0.05 + lean.stoop
	posture.nod = 0.12 + lean.nod
	posture.shrug = 0.08
	posture.guard = lean.guard
	posture.wide = lean.wide
	posture.crouch = lean.crouch
	posture.turn = lean.turn
	posture.tilt = lean.tilt
	b.wish.loco = w.loco
	b.wish.go = w.go if w.wants > 0.0 else NAN
	b.wish.target_speed = w.wants
	b.wish.speed = w.speed
	b.wish.head_busy = false
	b.wish.posture = posture
	b.wish.sway = b.balance.sway
	b.body.animate(b.animator, dt, b.wish)
	if b.look.get("soft_elbow"):
		_soften_elbow(b)
	b.pose.show()
	b.hips_were = b.pose.at[b.body.rig.hips] - b.pose.origin
	_place_umbrella(b, dt)
	var low := b.umbrella.global_transform * Vector3(0, 0.06, 0)
	var high := b.umbrella.global_transform * Vector3(0, Umbrella.SHAFT, 0)
	for m: MeshInstance3D in b.parts:
		m.set_instance_shader_parameter(&"shaft_low", low)
		m.set_instance_shader_parameter(&"shaft_high", high)
		m.set_instance_shader_parameter(&"veil", b.veil)
	b.umbrella.set_instance_shader_parameter(&"veil", b.veil)
	b.person.head = b.pose.at[b.body.rig.head] + Vector3.UP * Actor.EYES
	people.append(b.person)


## Past 155 degrees the free elbow opens only half as far; the forearm swings forward for it.
func _soften_elbow(b: Body) -> void:
	var arm := b.body.rig.right if b.look.side == 1 else b.body.rig.left
	var at := b.pose.at
	var up := at[arm.upper] - at[arm.fore]
	var down := (at[arm.hand] - at[arm.fore]).normalized()
	var over := up.angle_to(down) - SOFT_ELBOW
	if over <= 0.0:
		return
	var yaw := b.walker.loco.yaw
	var axis := down.cross(Vector3(sin(yaw), 0, cos(yaw))).normalized()
	b.pose.turn_bone(arm.fore, Quaternion(axis, over / 2.0))
	b.pose.update(arm.fore)


func _place_hand(b: Body) -> void:
	var look := b.look
	var size: float = look.height / AS_MADE
	var yaw := b.walker.loco.yaw
	var side: float = HOLD.x * look.side * size
	var ahead: float = HOLD.z * size + look.get("ahead", 0.0)
	b.wish.reach.point = b.pose.origin + b.hips_were + Vector3(cos(yaw) * side + sin(yaw) * ahead,
			(HOLD.y + LIFT_FOR_OTHERS * b.walker.passing) * size + look.get("lift", 0.0), cos(yaw) * ahead - sin(yaw) * side)


func _place_umbrella(b: Body, dt: float) -> void:
	var w := b.walker
	# Seen from the walker: ahead, and to the left
	var wants := Vector2(LEAN + 0.05 * w.speed, -LEAN_AWAY * w.passing * w.passing_side - 0.05 * w.loco.yaw_rate)
	# A springy lag: it nods with the steps and swings after a turn
	var step := minf(dt, 1 / 30.0)
	var t := 0.0
	while t < dt - 1e-6:
		b.swing_speed = (b.swing_speed + (wants - b.swing) * 70 * step) * exp(-11 * step)
		b.swing += b.swing_speed * step
		t += step
	var turn := Quaternion(Vector3.UP, w.loco.yaw) * Quaternion(Vector3.RIGHT, b.swing.x) * Quaternion(Vector3.BACK, -b.swing.y)
	b.umbrella.global_transform = Transform3D(Basis(turn), b.body.hands.contact(b.look.side, &"grip"))


func _make(walker: StreetWalkers.Walker, look: Dictionary) -> Body:
	var b := Body.new()
	b.walker = walker
	b.look = look
	b.person = PlayerReactions.Person.new(walker.id)
	var model: Node3D = load("res://characters/%s.gltf" % look.model).instantiate()
	b.node.add_child(model)
	var box := AABB()
	for m: MeshInstance3D in model.find_children("*", "MeshInstance3D", true, false):
		var own := _within(m, model) * m.get_aabb()
		box = own if b.parts.is_empty() else box.merge(own)
		b.parts.append(m)
	model.scale = Vector3.ONE * (look.height / box.size.y)
	for m: MeshInstance3D in b.parts:
		if not _shadows:
			m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		for i: int in m.mesh.get_surface_count():
			m.set_surface_override_material(i, _dressed(m.get_active_material(i), look))
	b.pose = BonePose.new(b.node)
	var moves: AnimationPlayer = model.get_node("Moves")
	b.animator = GaitAnimator.new(b.pose, moves.get_animation_library(&""), {}, look.stands)
	b.body = PlayerBody.new(b.pose)
	b.hips_were = b.pose.at[b.body.rig.hips]
	b.wish.reach = BodyWish.Reach.new()
	b.wish.reach.side = look.side
	b.wish.reach.grip = &"grip"
	b.wish.reach.weight = 1
	b.wish.reach.pole = true
	b.node.visible = false
	add_child(b.node)
	b.umbrella = Umbrella.new(look.cloth, look.light)
	if not _shadows:
		b.umbrella.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	b.node.add_child(b.umbrella)
	return b


static func _within(n: Node3D, root: Node3D) -> Transform3D:
	var t := Transform3D.IDENTITY
	while n != root:
		t = n.transform * t
		n = n.get_parent()
	return t


## Dyed without touching the textures.
func _dressed(was: ShaderMaterial, look: Dictionary) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = preload("res://shaders/passer.gdshader")
	for key: String in ["albedo", "albedo_map", "normal_map", "normal_scale"]:
		var value: Variant = was.get_shader_parameter(key)
		if value != null:
			m.set_shader_parameter(key, value)
	var dye: Color = look.dye.srgb_to_linear() * look.brighter
	var light: Color = look.light.srgb_to_linear() * SHINE
	m.set_shader_parameter("dye", Vector3(dye.r, dye.g, dye.b))
	m.set_shader_parameter("fade", look.fade)
	m.set_shader_parameter("shaft_light", Vector3(light.r, light.g, light.b))
	return m
