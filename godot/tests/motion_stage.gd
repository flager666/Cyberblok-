class_name MotionStage
extends RefCounted
## Plays Fagatka through a scene without a game around her, exactly as the old game's test kit does
## (`perform` in src/three/playerTestKit.ts), and notes for every frame where everything is.

const WIDTH := 74
const DEG := 180.0 / PI

var pose: BonePose
var body: PlayerBody
var animator: GaitAnimator
var loco := Locomotion.new()
var takes: Array = []
var spent := 0.0
var frames := 0
var probed := 0

var _rests := {}
var _toe_rest: float


func _init(slot: String, chance: float, clips_only := false) -> void:
	var person: Node3D = load("res://characters/%s.gltf" % slot).instantiate()
	pose = BonePose.new(person)
	var rig := Rig.new(pose)
	for b: int in [rig.head, rig.spine[-1], rig.left.foot, rig.right.foot]:
		_rests[b] = pose.turn[b].inverse()
	_toe_rest = minf(pose.at[rig.left.toe].y, pose.at[rig.right.toe].y)
	var player: AnimationPlayer = person.get_node("Moves")
	animator = GaitAnimator.new(pose, player.get_animation_library(&""), person.get_meta(&"gait"))
	animator.chance = func() -> float: return chance
	animator.start()
	body = PlayerBody.new(pose)
	body.recorded.muted = clips_only
	person.free()


func _facing(bone: int) -> float:
	var rest: Quaternion = _rests[bone]
	var f := pose.turn[bone] * (rest * Vector3.BACK)
	return atan2(f.x, f.z)


func perform(scene: Dictionary) -> PackedFloat64Array:
	var out := PackedFloat64Array()
	var fps: float = scene.fps
	var dt := 1.0 / fps
	var use := UseAction.new()
	var around: Variant = scene.around
	var reactions := PlayerReactions.new() if around != null else null
	var s := PlayerReactions.Surroundings.new()
	var walkable := func(_x: float, _z: float) -> bool: return true
	if around != null:
		var end: Variant = around.end
		if end != null:
			walkable = func(_x: float, z: float) -> bool: return z < end
		var wall: Variant = around.wall
		s.probe = func(from: Vector3, way: Vector3, far: float) -> Variant:
			probed += 1
			return Vector3(from.x, from.y, wall) if wall != null and way.z > 0.5 and wall - from.z < far else null
		for p: Dictionary in around.people:
			s.people.append(PlayerReactions.Person.new(p.id, Vector3(p.head[0], p.head[1], p.head[2])))
		s.rain = around.rain
		s.busy = around.busy
	s.walkable = walkable
	s.loco = loco
	s.weak = scene.tired
	var manner: StringName = scene.manner
	var at := Vector3.ZERO
	var used := [false]
	var x := 0.0
	var z := 0.0
	var smoothed := 0.0
	var t := 0.0
	var camera := PI
	for leg: Dictionary in scene.legs:
		if leg.has("use"):
			var u: Dictionary = leg.use
			var ok := use.begin([StringName(u.motion[0]), u.motion[1], u.motion[2]], Vector3(u.x + x, u.y, u.z + z), Vector3(x, 0, z), loco, func() -> void: used[0] = true)
			assert(ok, "too far to use")
		manner = leg.get("manner", manner)
		var wants: float = leg.get("speed", 0.0)
		var go: float = leg.get("go", 0.0) / DEG if wants else NAN
		var face: float = leg.face / DEG if leg.has("face") else NAN
		for i: int in roundi(leg.seconds * fps):
			var begun := Time.get_ticks_usec()
			if leg.has("steer"):
				var stick: float = leg.steer / DEG
				go = Locomotion.wrapped(camera + PI + stick)
				camera = Locomotion.camera_follows(camera, loco.yaw, Vector2(-sin(stick), -cos(stick)), smoothed, dt)
			var given := Locomotion.Wish.new(go, wants, face)
			var its := use.steer(Vector3(x, 0, z), loco)
			if its and (use.reaching or not wants):
				given = its
			loco.step(given, dt)
			use.update(dt, wants > 0.0 and not use.reaching)
			var speed := loco.pace()
			var was_x := x
			var was_z := z
			if walkable.call(x + loco.vx * dt, z):
				x += loco.vx * dt
			if walkable.call(x, was_z + loco.vz * dt):
				z += loco.vz * dt
			var moved := sqrt((x - was_x) * (x - was_x) + (z - was_z) * (z - was_z)) / dt if reactions else speed
			var goes := given.target_speed > 0.0
			var held := goes and moved < 0.25 * speed
			if held:
				loco.speed = minf(loco.speed, 0.5)
			smoothed += (moved - smoothed) * (1.0 - exp(-(12.0 if speed > 0.015 else 14.0) * dt))
			if speed < 0.015 and smoothed < 0.01:
				smoothed = 0
			at = Vector3(x, 0, z)
			pose.origin = at
			pose.facing = Quaternion(Vector3.UP, loco.yaw)
			var wish := BodyWish.new()
			wish.loco = loco
			wish.speed = smoothed
			wish.go = given.go if goes else NAN
			wish.target_speed = given.target_speed
			wish.face = given.face
			wish.quick = given.quick
			wish.tired = scene.tired
			wish.manner = manner
			wish.held = held
			wish.head_busy = scene.busy or not is_nan(face)
			if scene.look != null:
				wish.look = Vector2(scene.look / DEG, 0)
			var watches := use.pose(wish)
			if reactions:
				s.at = at
				s.speed = smoothed
				s.go = wish.go
				s.manner = manner
				if not around.busy:
					s.busy = use.active
				reactions.update(dt, s)
				wish.brace = reactions.brace
				wish.posture = reactions.posture
				wish.sway = reactions.sway
				wish.thrown = reactions.thrown
				if not watches:
					wish.watch = reactions.watch
					wish.watch_weight = reactions.watch_weight
			var stepped := body.animate(animator, dt, wish)
			spent += Time.get_ticks_usec() - begun
			frames += 1
			t += dt
			_note(out, t, x, z, smoothed, stepped, used[0], wish)
	return out


func _elbow(s: Rig.Half) -> float:
	return (pose.at[s.upper] - pose.at[s.fore]).angle_to(pose.at[s.hand] - pose.at[s.fore]) * DEG


func _note(out: PackedFloat64Array, t: float, x: float, z: float, speed: float, stepped: bool, used: bool, wish: BodyWish) -> void:
	var l := loco
	var rig := body.rig
	var at := pose.at
	out.append_array([t, x, z, l.mode, l.yaw, l.yaw_rate, l.speed, l.slide_x, l.slide_z, l.vx, l.vz, l.turn_total, l.turn_done, l.turn_time, 0, speed])
	var sides := [rig.left, rig.right]
	for s: Rig.Half in sides:
		out.append_array([at[s.toe].x, at[s.toe].y, at[s.toe].z, at[s.toe].y - _toe_rest])
	for s: Rig.Half in sides:
		out.append(Locomotion.wrapped(_facing(s.foot) - l.yaw))
	for s: Rig.Half in sides:
		var leg := (at[s.foot] - at[s.thigh]).normalized()
		var knee := at[s.calf] - at[s.thigh]
		knee -= leg * knee.dot(leg)
		out.append(Locomotion.wrapped(atan2(knee.x, knee.z) - l.yaw))
	for s: Rig.Half in sides:
		var d := at[s.toe] - pose.origin
		out.append_array([d.x * cos(l.yaw) - d.z * sin(l.yaw), d.x * sin(l.yaw) + d.z * cos(l.yaw)])
	for s: Rig.Half in sides:
		out.append((at[s.thigh] - at[s.calf]).angle_to(at[s.foot] - at[s.calf]) * DEG)
	for b: int in [rig.head, rig.hips, rig.left.hand, rig.right.hand, rig.left.foot, rig.right.foot, rig.left.calf, rig.right.calf]:
		out.append_array([at[b].x, at[b].y, at[b].z])
	out.append_array([Locomotion.wrapped(_facing(rig.head) - l.yaw), Locomotion.wrapped(_facing(rig.spine[-1]) - l.yaw), float(stepped), takes.find(body.recorded.playing()), float(used)])
	out.append_array([1, _off(wish.reach), wish.reach.weight, _elbow(rig.left if wish.reach.side == 1 else rig.right)] if wish.reach else [0, 0, 0, 0])
	out.append(wish.brace.size())
	for i: int in 2:
		out.append_array([_off(wish.brace[i]), wish.brace[i].weight, _elbow(rig.left if wish.brace[i].side == 1 else rig.right)] if i < wish.brace.size() else [0, 0, 0])


func _off(r: BodyWish.Reach) -> float:
	return body.hands.contact(r.side, r.grip).distance_to(r.point)
