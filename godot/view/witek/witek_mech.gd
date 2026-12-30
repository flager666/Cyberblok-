class_name WitekMech
extends Node3D
## WITEK-OMEGA as the mech of phases 2 and 3. It is posed lying in the plane of the fight, facing the
## camera above, with its feet towards the bottom of the screen; Witek stands it up for the low views.
## It walks on planted feet and lights its jets only for the fast moves.

const HEIGHT := 6.2
## how high a leap carries it at its top
const LEAP_LIFT := 3.4
## a step lifts the ankle this far (model units) up the body and towards the camera
const STEP_UP := 0.11
const STEP_FORWARD := 0.055
## the knees point forward and a little outwards; foot 0 is the right one
const KNEES: Array[Vector3] = [Vector3(-0.2425, 0, 0.9701), Vector3(0.2425, 0, 0.9701)]
const SIDES: Array[String] = ["R", "L"]
const CANNON := &"tripo_part_1"
## places on the model (the mech's left +X, up +Y, forward +Z)
const BREECH := Vector3(-0.1, 0.84, -0.15)
const MUZZLE := Vector3(-0.23, 0.93, 0.22)
const CORE := Vector3(0, 0.64, 0.13)
const SOLES: Array[Vector3] = [Vector3(-0.14, 0.02, -0.05), Vector3(0.14, 0.02, -0.05)]
const BOOSTERS: Array[Vector3] = [Vector3(-0.27, 0.72, -0.09), Vector3(0.27, 0.72, -0.09)]
## the mount is raised off the shoulder, so that the barrel swings over the chest and not through it
const CANNON_LIFT := 1.48
## the bone that carries most of each part
const BONES := {
	&"tripo_part_0": &"Pelvis", &"tripo_part_1": &"R_Clavicle", &"tripo_part_2": &"R_Forearm", &"tripo_part_3": &"L_Forearm",
	&"tripo_part_4": &"R_Calf", &"tripo_part_5": &"L_Calf", &"tripo_part_6": &"L_Thigh", &"tripo_part_7": &"R_Thigh",
	&"tripo_part_8": &"R_Upperarm", &"tripo_part_9": &"L_Upperarm", &"tripo_part_10": &"Head",
}
const SHINS := [&"tripo_part_4", &"tripo_part_5"]
## bones the small blasts and the embers come off
const BODY_BONES: Array[StringName] = [&"Spine02", &"Spine01", &"Waist", &"L_Upperarm", &"R_Upperarm", &"L_Thigh", &"R_Thigh", &"Head"]
const FLAME := Color(1.0, 0.62, 0.25)


## What the body does in this frame, on top of the pose.
class Move:
	var lift := 0.0
	var airborne := false
	## the feet in the air: how far they are drawn up, how wide apart, how far they trail
	var hang := 0.0
	var spread := 1.0
	var trail := 0.0
	var lean := 0.0
	## the hips sink this far over the feet (model units)
	var drop := 0.0
	var shake := 0.0
	var stance := 1.0
	var marching := false
	var feet_jet := 0.0
	## right and left booster
	var booster: Array[float] = [0.0, 0.0]


var body := Node3D.new()
## rigid copies of the parts, for the transformation and the break-up
var loose := Node3D.new()
var parts: Dictionary[StringName, HullPart] = {}
var gait := MechGait.new()
var bob := MechGait.Spring.new(170, 15)
## the ankles and the core at rest
var ankles: Array[Vector3] = []
var core_rest: Vector3
## where the barrel points, `barrel` its muzzle
var barrel := Vector3.ZERO
## throttle of the jets in the soles, also under the loose shins
var feet_jet := 0.0
## 0..1 the mech comes to life: eyes, core
var awake := 1.0

var _rig: MechRig
## model space → the body's
var _place: Transform3D
var _size: float
var _plating: ShaderMaterial
var _cannon_plating: ShaderMaterial
var _cannon := Node3D.new()
var _cannon_rest: Vector3
var _barrel_rest: Vector3
var _muzzle_rest: Vector3
var _aim := Quaternion.IDENTITY
var _standing_aim := Quaternion.IDENTITY
var _eyes: Array[Vector3] = []
var _jets: Array[Jet] = []
var _jet_rest: Array[Transform3D] = []
var _shin_jets: Array[Jet] = []

var _calm_cfg: MechGait.Config
var _fury_cfg: MechGait.Config
var _ready_to_walk := false
var _sway := MechGait.Spring.new(55, 11)
var _drop := 0.0
var _air := 0.0
var _lean := 0.0
var _pose := MechRig.Pose.new()
var _booster_jet: Array[float] = [0.0, 0.0]
var _lit: Array[bool] = [false, false, false]
var _feet_wanted := 0.0
var _recoil := 0.0
var _flinch := 0.0
var _flinch_side := 1.0
var _heat := 0.0
var _steam := 0.0
var _steam_wait := 0.0
var _ember_wait := 0.0
var _hit_before := 0.0
var _cannon_before := &"idle"
var _dash_before := &"none"
var _maneuver_before := &"none"
var _torn := false


func _init() -> void:
	var model: Node3D = preload("res://models/witek_mech.gltf").instantiate()
	var skeleton: Skeleton3D = model.find_children("*", "Skeleton3D", true, false)[0]
	for player in model.find_children("*", "AnimationPlayer", true, false):
		player.free()
	add_child(body)
	add_child(loose)
	body.add_child(model)
	_rig = MechRig.new(skeleton)

	var box := AABB()
	var meshes: Array[MeshInstance3D] = []
	for m: MeshInstance3D in model.find_children("*", "MeshInstance3D", true, false):
		meshes.push_back(m)
		box = m.mesh.get_aabb() if box.size == Vector3.ZERO else box.merge(m.mesh.get_aabb())
	_size = HEIGHT / box.size.y
	# up → up the screen, front → the camera
	_place = Transform3D(Basis(Vector3.RIGHT, Vector3.FORWARD, Vector3.UP).scaled(Vector3.ONE * _size), Vector3.ZERO)
	var middle := box.get_center()
	_place.origin = Vector3(0, 0, HEIGHT / 2) - _place.basis * Vector3(middle.x, box.position.y, middle.z)
	model.transform = _place

	_plating = HullPart.material_of(meshes[0].mesh)
	for m in meshes:
		m.material_override = _plating
		var part := HullPart.new(m.mesh, _place)
		part.bone = BONES[m.name]
		parts[m.name] = part
		loose.add_child(part)
		if m.name == CANNON:
			_mount_cannon(m)
	for side in SIDES:
		ankles.push_back(_place * _rig.rest(StringName(side + "_Foot")).origin)
		_eyes.push_back(_place * (_rig.rest(StringName(side + "_Eye")).origin + Vector3(0, 0, 0.05)))
	core_rest = _place * CORE
	_mount_jets()

	var stance := (absf(ankles[0].x) + absf(ankles[1].x)) / 2
	_calm_cfg = MechGait.Config.new(stance, 0.5, 0.3, 0.14, 0.95)
	_fury_cfg = MechGait.Config.new(stance, 0.45, 0.24, 0.12, 0.9)


## The shoulder cannon rides the upper spine as a rigid piece of its own, so that it can turn and glow.
func _mount_cannon(m: MeshInstance3D) -> void:
	m.visible = false
	var breech := _place * BREECH
	_cannon_plating = HullPart.material_of(m.mesh)
	var piece := MeshInstance3D.new()
	piece.mesh = m.mesh
	piece.material_override = _cannon_plating
	piece.transform = _place.translated(-breech)
	_cannon.add_child(piece)
	body.add_child(_cannon)
	_cannon_rest = breech + Vector3(0, CANNON_LIFT, 0)
	_muzzle_rest = _place * MUZZLE - breech
	_barrel_rest = _muzzle_rest.normalized()


func _mount_jets() -> void:
	var out := func(at: Vector3, way: Vector3) -> Transform3D:
		return Transform3D(Basis(Quaternion(Vector3.BACK, (_place.basis * way).normalized())), _place * at)
	var down: Array[Transform3D] = []
	for sole in SOLES:
		down.push_back(out.call(sole, Vector3.DOWN))
		_jet_rest.push_back(down[-1])
		_jets.push_back(Jet.new(0.32, 2.7, FLAME))
	for b in BOOSTERS:
		_jet_rest.push_back(out.call(b, Vector3(signf(b.x), -0.45, -0.35)))
		_jets.push_back(Jet.new(0.24, 1.9, FLAME))
	for jet in _jets:
		body.add_child(jet)
	for i in 2:
		var part := parts[SHINS[i]]
		var jet := Jet.new(0.32, 2.7, FLAME)
		jet.transform = down[i].translated(-part.rest)
		part.add_child(jet)
		_shin_jets.push_back(jet)


func reset() -> void:
	_ready_to_walk = false
	_torn = false
	_heat = 0.0
	_steam = 0.0
	feet_jet = 0.0
	_booster_jet = [0.0, 0.0]
	_cannon_before = &"idle"


## How a bone has moved whatever rests on it, in the body's space.
func _moved(bone: StringName) -> Transform3D:
	var now := _place * _rig.pose(bone)
	var then := _place * _rig.rest(bone)
	return Transform3D((now.basis * then.basis.inverse()).orthonormalized(), Vector3.ZERO).translated_local(-then.origin).translated(now.origin)


func bone_at(bone: StringName) -> Vector3:
	return transform * (body.transform * (_place * _rig.pose(bone).origin))


func core_at() -> Vector3:
	return transform * (body.transform * (_moved(&"Spine02") * core_rest))


## The part as loose pieces (the transformation, the break-up) or as one walking body.
func show_loose(yes: bool) -> void:
	loose.visible = yes
	body.visible = not yes


## Back into the resting pose the loose parts are put together in.
func rest_pose() -> void:
	_rig.reset()
	body.transform = Transform3D.IDENTITY
	_aim = Quaternion.IDENTITY
	_pose = MechRig.Pose.new()
	_ready_to_walk = false
	_ride(0.0, 0.0)


func burn_shins(time: float, wanted: float, dt: float) -> void:
	feet_jet = _throttle(feet_jet, wanted, dt)
	_feet_wanted = wanted
	_lit[0] = feet_jet > 0.08
	for jet in _shin_jets:
		jet.throttle = feet_jet * (0.92 + 0.08 * sin(time * 31))
		jet.burn(time)


## Quickly up, slower down.
static func _throttle(now: float, wanted: float, dt: float) -> float:
	return now + (wanted - now) * Arena.ease_by(20 if wanted > now else 8, dt)


## Everything that hangs on the bones: the cannon, the jets.
func _ride(time: float, flicker: float) -> void:
	var spine := _moved(&"Spine02")
	# (it kicks back along the barrel when it fires)
	_cannon.transform = Transform3D(spine.basis * Basis(_aim), spine * (_cannon_rest - _aim * _barrel_rest * 0.45 * _recoil))
	for i in _jets.size():
		var moved := _moved([&"R_Foot", &"L_Foot", &"R_Clavicle", &"L_Clavicle"][i])
		_jets[i].transform = moved * _jet_rest[i]
		_jets[i].throttle = (feet_jet if i < 2 else _booster_jet[i - 2]) * flicker
		_jets[i].burn(time)


# --- In play --------------------------------------------------------------------------------------

## One frame of the mech. `show` is the transformation's time while it is still coming to life in the
## air, `lift` high, and −1 in play; `marks` collects what happened (kind, place).
func walk(f: ViewFrame, core: int, marks: Array, show := -1.0, lift := 0.0) -> void:
	var b := f.world.boss
	var dt := f.dt
	var time := f.world.elapsed
	var fury := b.phase == 3
	var tune := CyberData.mech(b.phase)
	var cfg := _fury_cfg if fury else _calm_cfg
	var at := Arena.at(b.x, b.y)
	var player := Arena.at(f.world.player.x, f.world.player.y)
	var line := b.cannon_line()
	var goal := player
	if line:
		# far along the rules' own barrel, so that the barrel lies along the line
		goal = Arena.at(line.x0 + line.dx * 900, line.y0 + line.dy * 900)
	var vx := b.vx * Arena.SCALE
	visible = true
	show_loose(false)
	awake = WitekShow.wake(show) if show >= 0 else 1.0
	# how far the freshly assembled mech has come out of its resting pose
	var life := smoothstep(Witek.HANDOFF, 0.93, show) if show >= 0 else 1.0

	if not _ready_to_walk:
		_ready_to_walk = true
		gait.reset(at.x, cfg)
		bob.reset()
		_sway.reset()
		_drop = 0.0
		_lean = 0.0
		_air = 1.0 if show >= 0 else 0.0
		_recoil = 0.0
		_flinch = 0.0
	var dash_ended := _note_changes(b, dt)

	var pose := _bearing(f, at, player, goal, fury)
	var move := Move.new()
	if show >= 0:
		_hang_in_air(pose, move, show, lift)
	else:
		_act(b, tune, pose, move, vx, time, fury)

	# --- the feet
	if move.airborne:
		gait.air(at.x, cfg, move.hang, move.spread, move.trail)
	elif move.marching:
		gait.march(at.x, maxf(0.0, (tune.steps * tune.stepInterval - b.maneuver_timer) / tune.stepInterval), cfg, 1.6)
	else:
		gait.walk(dt, at.x, vx, b.vy * Arena.SCALE, cfg, move.stance)
	if show < 0:
		for fall in gait.footfalls:
			# the march and the leap land with the rules' own stomp; other falls make their own noise
			var kind := &"dust" if move.marching or fall.heavy and b.maneuver == &"leap_land" else &"land" if fall.heavy else &"step"
			marks.push_back([kind, Vector3(fall.x, Arena.PLAY_Y, at.z + ankles[fall.foot].z)])
			bob.kick(-0.4 if move.marching else -0.5 if fall.heavy else -0.16)
	if dash_ended:
		bob.kick(-0.3)

	# --- the arms swing against the steps, the body leans into the walk
	var swing := 2.0 if move.marching else 0.0 if move.airborne else 1.0
	pose.arm_l += (0.22 * gait.feet[0].swing - 0.12 * gait.feet[1].swing) * swing
	pose.arm_r += (0.22 * gait.feet[1].swing - 0.12 * gait.feet[0].swing) * swing
	if not move.airborne:
		pose.lean += clampf(vx * 0.035, -0.12, 0.12)
	if fury:
		pose.elbow = maxf(pose.elbow, 0.5)
		pose.arm_l += 0.15
		pose.arm_r += 0.15
	_pose.ease_to(pose, Arena.ease_by(12, dt))
	_pose.recoil = maxf(_pose.recoil, _recoil)
	_pose.flinch = _flinch * _flinch_side * 0.8

	# --- the hips bob over the feet and shift onto the standing one
	var sway := _sway.step(0.0 if move.airborne else gait.weight_side() * 0.022, dt)
	var rise := 0.0 if move.airborne else sin(PI * gait.step_phase()) * (0.014 if move.marching else 0.008)
	var up := bob.step(rise, dt)
	_drop += (move.drop - _drop) * Arena.ease_by(12, dt)
	_lean += (move.lean - _lean) * Arena.ease_by(14 if absf(move.lean) > absf(_lean) else 7, dt)
	_air += ((1.0 if move.airborne else 0.0) - _air) * Arena.ease_by(16 if move.airborne else 10, dt)

	position = at + Vector3(0, move.lift, 0)
	body.transform = Transform3D(Basis(Vector3.UP, -_lean * life).scaled(Vector3.ONE * (1.0 + 0.15 * b.leap_height())),
			Vector3(sin(time * 83), 0, cos(time * 71)) * move.shake)
	_rig.reset()
	_rig.apply(_pose, life)
	_rig.shift(&"Hip", Vector3(sway, up - _drop, -0.012 * _recoil) * life)
	if life > 0.001:
		for i in 2:
			var foot := gait.feet[i]
			var high := foot.lift * foot.height * _size
			_put_foot(i, Vector3(foot.x - at.x, ankles[i].y + high * STEP_FORWARD, ankles[i].z - high * STEP_UP),
					0.45 * minf(1.0, foot.lift * foot.height), life)

	_swing_cannon(goal - at, line != null, b.cannon_state == &"locked", time, dt, life)
	_light_jets(move, show >= 0, marks, dt)
	_ride(time, 0.92 + 0.08 * sin(time * 37))
	_vent(dt, marks)
	_light_cannon(b, line, time, dt)
	_light_plating(b, time, fury, dt, marks if show < 0 else [])


## One leg: the ankle to `target` on the deck, or on the leaning body while in the air.
func _put_foot(i: int, target: Vector3, pitch: float, share: float) -> void:
	var on_deck := body.transform.affine_inverse() * target
	_rig.place_leg(SIDES[i], _place.affine_inverse() * on_deck.lerp(target, _air), KNEES[i], pitch, share)


## Shots, hits and landings since the last frame. True when a dash has just ended.
func _note_changes(b: CyberBoss, dt: float) -> bool:
	if _cannon_before != &"firing" and b.cannon_state == &"firing":
		_recoil = 1.0
		bob.kick(-0.35)
	if _cannon_before == &"firing" and b.cannon_state != &"firing":
		_heat = 1.0
		_steam = 1.2
	_cannon_before = b.cannon_state
	_recoil = maxf(0.0, _recoil - dt * 2.4)
	if b.hit_flash > 0 and _hit_before <= 0:
		_flinch = 1.0
		_flinch_side = -_flinch_side
	_hit_before = b.hit_flash
	_flinch = maxf(0.0, _flinch - dt * 7)
	if _maneuver_before == &"leap_air" and b.maneuver == &"leap_land":
		bob.kick(-0.9)
	_maneuver_before = b.maneuver
	var dash_ended := _dash_before == &"dash" and b.dash_state != &"dash"
	_dash_before = b.dash_state
	return dash_ended


## The way it holds itself whatever it does: watching the player, breathing, clawed hands in its fury.
func _bearing(f: ViewFrame, at: Vector3, player: Vector3, goal: Vector3, fury: bool) -> MechRig.Pose:
	var time := f.world.elapsed
	var p := MechRig.Pose.new()
	p.head_yaw = clampf((player.x - at.x) / 9, -0.5, 0.5) * 0.7
	p.twist = clampf((player.x - at.x) / 16, -0.22, 0.22)
	p.head_pitch = 0.2
	p.arm_out = 0.12
	p.elbow = 0.5 if fury else 0.25
	p.arm_l = sin(time * 1.3) * 0.05 + (0.2 if fury else 0.04)
	p.arm_r = -sin(time * 1.3) * 0.05 + (0.2 if fury else 0.04)
	p.crouch = (0.25 if fury else 0.08) + sin(time * (2.6 if fury else 1.6)) * 0.04
	if f.world.boss.cannon_state != &"idle":
		p.head_yaw = clampf((goal.x - at.x) / 9, -0.5, 0.5) * 0.6
	return p


## Fresh from the assembly: hanging on the jets, then dropping onto the deck.
func _hang_in_air(p: MechRig.Pose, m: Move, t: float, lift: float) -> void:
	m.lift = lift
	m.airborne = t < WitekShow.LAND
	m.hang = 0.3 * (1 - smoothstep(WitekShow.DROP, WitekShow.LAND, t))
	m.spread = 0.95
	if t < WitekShow.DROP:
		m.feet_jet = 0.9
		m.booster = [0.35, 0.35]
	p.arm_out = 0.3
	p.head_pitch = 0.35 * (1 - awake) + 0.2
	p.twist = 0.0
	p.head_yaw = 0.0


func _act(b: CyberBoss, tune: Dictionary, p: MechRig.Pose, m: Move, vx: float, time: float, fury: bool) -> void:
	# how far through a state that lasts `total` and has `left` to go
	var through := func(left: float, total: float) -> float: return clampf(1 - maxf(0.0, left) / total, 0, 1)
	var dir := signf(b.dash_to_x - b.dash_from_x) if b.dash_to_x != b.dash_from_x else 1.0
	if b.dash_state == &"windup":
		# it sinks and coils away from the dash, the trailing booster lights
		var k: float = through.call(b.dash_timer, tune.dashWindup)
		m.drop = 0.075 * (1 - (1 - k) * (1 - k))
		m.shake = 0.04 * k
		m.feet_jet = 0.3 * k
		m.booster[0 if dir > 0 else 1] = 0.8 * k
		m.stance = 1.25
		p.crouch = 1.0
		p.arm_l = -0.6
		p.arm_r = -0.6
		p.head_pitch = 0.35
		p.lean = -dir * 0.2
		p.twist = -dir * 0.2
	elif b.dash_state == &"dash":
		# a hop on the jets across the arena: legs trailing, the whole body leaning into it
		var k: float = through.call(b.dash_timer, tune.dashTime)
		m.airborne = true
		m.lift = sin(PI * k) * 0.9
		m.hang = 0.3 + 0.3 * sin(PI * k)
		m.spread = 0.8
		m.trail = -dir * 0.6 * sin(PI * minf(1.0, k * 1.3))
		m.lean = dir * 0.5
		m.feet_jet = 0.9
		m.booster.assign([1.3, 0.2] if dir > 0 else [0.2, 1.3])
		p.crouch = 0.4
		p.arm_l = -0.9
		p.arm_r = -0.9
		p.arm_out = 0.45
		p.twist = dir * 0.3
		p.head_pitch = 0.25
	elif b.maneuver == &"leap_crouch":
		var k: float = through.call(b.maneuver_timer, tune.leapCrouch)
		m.drop = 0.11 * (1 - (1 - k) * (1 - k))
		m.shake = 0.035 * k
		m.feet_jet = 0.6 if k > 0.55 else 0.0
		m.stance = 1.2
		p.crouch = 1.0
		p.arm_l = -0.7
		p.arm_r = -0.7
		p.arm_out = 0.2
		p.head_pitch = -0.15
	elif b.maneuver == &"leap_air":
		var k: float = through.call(b.maneuver_timer, tune.leapAir)
		m.airborne = true
		m.lift = b.leap_height() * LEAP_LIFT
		m.hang = 0.85 * b.leap_height()
		m.spread = 0.75
		m.lean = clampf(vx * 0.03, -0.3, 0.3)
		m.feet_jet = 1.2 if k < 0.5 else 0.7
		m.booster = [0.7 * (1 - k), 0.7 * (1 - k)]
		if k < 0.55:
			# arms flung out on the way up
			p.arm_out = 0.85
			p.arm_l = 0.25
			p.arm_r = 0.25
			p.elbow = 0.6
			p.head_pitch = 0.1
		else:
			# one fist reaching for the deck
			p.arm_out = 0.35
			p.arm_l = 0.75
			p.arm_r = -0.25
			p.elbow = 0.2
			p.head_pitch = 0.45
	elif b.maneuver == &"leap_land":
		var k := 1 - float(through.call(b.maneuver_timer, CyberBoss.LAND_TIME))
		m.drop = 0.09 * k
		m.stance = 1 + 0.3 * k
		p.crouch = k
		p.arm_out = 0.2 + 0.45 * k
		p.arm_l = 0.7 * k
		p.head_pitch = 0.2 + 0.3 * k
	elif b.maneuver == &"retreat":
		# back up the screen on the jets, legs dangling
		var k: float = through.call(b.maneuver_timer, CyberBoss.RETREAT_TIME)
		m.airborne = true
		m.lift = sin(PI * k)
		m.hang = 0.45 * sin(PI * minf(1.0, k * 1.15))
		m.spread = 0.9
		m.feet_jet = 1.1
		m.booster = [0.5, 0.5]
		p.head_pitch = -0.05
		p.arm_l = 0.3
		p.arm_r = 0.3
		p.arm_out = 0.35
		p.recoil = 0.4
	elif b.maneuver == &"advance":
		# the march: high, heavy steps down the screen
		m.marching = true
		m.drop = 0.02
		p.head_pitch = 0.3
		p.crouch = 0.3
		p.elbow = 0.45
	else:
		# standing and walking; braced wide while the cannon is out
		var braced := b.cannon_state != &"idle"
		m.stance = 1.3 if braced else 1.0
		m.drop = (0.018 if fury else 0.006) + (0.02 if braced else 0.0) + sin(time * (2.6 if fury else 1.6)) * 0.003
		if braced:
			p.arm_r = 0.15
			p.arm_out = 0.2


## Swings the barrel at `to` on the deck, tipped up at the camera so that it reads as a gun, flatter
## while the sight is out so that it lines up with it.
func _swing_cannon(to: Vector3, aiming: bool, locked: bool, time: float, dt: float, share: float) -> void:
	var spine := body.transform * _moved(&"Spine02")
	var way := to - spine * _cannon_rest
	way.y = 0
	way = way.normalized() if way.length_squared() > 1e-6 else Vector3.BACK
	way.y = tan(0.04 if aiming else 0.45)
	var goal := Quaternion(_barrel_rest, (spine.basis.orthonormalized().inverse() * way).normalized())
	_aim = _aim.slerp(goal, Arena.ease_by(14 if aiming else 4, dt) * share)
	if locked:
		_aim *= Quaternion(Vector3.UP, sin(time * 90) * 0.015)


## Standing up for the low views the barrel points out across the arena instead of down the screen.
## `upright` is the scene's transform of the standing mech, `to` the target in the scene.
func aim_standing(upright: Transform3D, to: Vector3, aiming: bool, share: float, dt: float) -> void:
	var spine := _moved(&"Spine02")
	var parent := upright * transform * body.transform * spine
	var way := to - parent * _cannon_rest
	way.y = 0
	way.z = maxf(way.z, 0.5)
	way = way.normalized()
	way.y = -0.22
	var goal := Quaternion(_barrel_rest, (parent.basis.orthonormalized().inverse() * way).normalized())
	_standing_aim = _standing_aim.slerp(goal, Arena.ease_by(14 if aiming else 4, dt))
	_cannon.basis = spine.basis * Basis(_aim.slerp(_standing_aim, share))


func muzzle_at() -> Vector3:
	return transform * (body.transform * (_cannon.transform * _muzzle_rest))


func eyes_at() -> Array[Vector3]:
	var head := transform * body.transform * _moved(&"Head")
	return [head * _eyes[0], head * _eyes[1]]


func _light_jets(move: Move, assembling: bool, marks: Array, dt: float) -> void:
	feet_jet = _throttle(feet_jet, move.feet_jet, dt)
	for i in 2:
		_booster_jet[i] = _throttle(_booster_jet[i], move.booster[i], dt)
	for i in 3:
		var level := feet_jet if i == 0 else _booster_jet[i - 1]
		if not _lit[i] and level > 0.08:
			_lit[i] = true
			for k: int in [0, 1] if i == 0 else [i + 1]:
				marks.push_back([&"ignite", transform * (body.transform * _jets[k].position)])
		elif level < 0.03:
			_lit[i] = false
	if move.feet_jet == 0 and _feet_wanted > 0.5 and not assembling:
		for k in 2:
			marks.push_back([&"cutoff", transform * (body.transform * _jets[k].position)])
	_feet_wanted = move.feet_jet


## Steam off the hot barrel after a shot.
func _vent(dt: float, marks: Array) -> void:
	if _steam <= 0:
		return
	_steam -= dt
	_steam_wait -= dt
	if _steam_wait <= 0:
		_steam_wait = 0.07
		marks.push_back([&"smoke", transform * (body.transform * _cannon.position) + Vector3(randf() - 0.5, 0, randf() - 0.5) * 0.6])


func _light_cannon(b: CyberBoss, line: CyberBoss.CannonLine, time: float, dt: float) -> void:
	match b.cannon_state:
		&"tracking":
			HullPart.light_up(_cannon_plating, 0xff2a1a, 0.06 + 0.3 * (line.progress if line else 0.0))
		&"locked":
			HullPart.light_up(_cannon_plating, 0xff3b2a, 0.5 + 0.2 * sin(time * 60))
		&"firing":
			HullPart.light_up(_cannon_plating, 0xffc9b0, 0.9)
		_:
			# cooling metal: a deep red that dims
			HullPart.light_up(_cannon_plating, 0xff3a0a, 0.5 * _heat * _heat)
	_heat = maxf(0.0, _heat - dt / 1.6)


## Hits flicker over the plating; the fury shows in red cracks and embers.
func _light_plating(b: CyberBoss, time: float, fury: bool, dt: float, marks: Array) -> void:
	var hit := maxf(0.0, sin(time * 44)) if b.hit_flash > 0 else 0.0
	if awake < 1:
		# the last of the assembly's glow drains off as it wakes
		HullPart.light_up(_plating, 0xf0abfc, 0.16 * (1 - awake) * (1 - awake))
	elif hit > 0:
		HullPart.light_up(_plating, 0xffa860, 0.08 * hit)
	elif (b.dash_state == &"windup" or b.maneuver == &"leap_crouch") and sin(time * 60) > 0:
		HullPart.light_up(_plating, 0xb45309, 0.14)
	else:
		HullPart.light_up(_plating, 0, 0)
	for m: ShaderMaterial in [_plating, _cannon_plating]:
		HullPart.crack_up(m, 0xff3b1f, (0.32 + 0.12 * sin(time * 5.5) if fury else 0.0) + 0.1 * hit)
	if fury:
		_ember_wait -= dt
		if _ember_wait <= 0:
			_ember_wait = randf_range(0.1, 0.18)
			marks.push_back([&"ember", bone_at(BODY_BONES.pick_random()) + Vector3(randf() - 0.5, 0, randf() - 0.5) * 1.2])


# --- Death ----------------------------------------------------------------------------------------

## It sinks to its knees and cracks open: `t` seconds into it, `k` 0..1.
func kneel(f: ViewFrame, t: float, k: float) -> void:
	var b := f.world.boss
	var time := f.world.elapsed
	visible = true
	show_loose(false)
	awake = 1 - k
	_torn = false
	_recoil = 0.0
	feet_jet = 0.0
	_booster_jet = [0.0, 0.0]
	var p := MechRig.Pose.new()
	p.crouch = k
	p.head_pitch = 0.75 * k
	p.arm_l = -0.3 * k
	p.arm_r = -0.3 * k
	p.arm_out = 0.15
	p.lean = sin(t * 30) * 0.08 * k
	p.twist = sin(t * 7) * 0.1 * k
	position = Arena.at(b.x, b.y)
	body.transform = Transform3D(Basis.IDENTITY, Vector3(sin(t * 97), 0, cos(t * 89)) * 0.08 * (0.3 + k))
	_rig.reset()
	_rig.apply(p)
	# the hips sink deep over the feet, which stay where they stood
	_rig.shift(&"Hip", Vector3(sin(t * 41) * 0.006, -0.17 * k, 0.02 * k))
	_air = 0.0
	for i in 2:
		_put_foot(i, Vector3(gait.feet[i].x - position.x, ankles[i].y, ankles[i].z), 0, 1)
	_ride(time, 0)
	HullPart.light_up(_plating, 0xff3b1f, 0.03 + 0.12 * maxf(0.0, sin(t * 40)))
	HullPart.light_up(_cannon_plating, 0xff3b1f, 0.12 + 0.15 * maxf(0.0, sin(t * 40)))
	for m: ShaderMaterial in [_plating, _cannon_plating]:
		HullPart.crack_up(m, 0xff4a1f, 0.25 + 0.75 * k)


## The parts take the kneeling pose, then fly apart and burn away, `t` seconds after the blast.
## True in the first frame of it.
func fly_apart(t: float) -> bool:
	var first := not _torn
	if first:
		_torn = true
		for piece in parts:
			var part := parts[piece]
			part.broken_at = body.transform * _moved(part.bone) * Transform3D(Basis.IDENTITY, part.rest)
		for jet in _shin_jets:
			jet.throttle = 0.0
			jet.burn(0)
	show_loose(true)
	var i := 0
	for piece in parts:
		var part := parts[piece]
		var from := part.broken_at
		var out := Vector3(from.origin.x, 0, from.origin.z - HEIGHT * 0.1)
		out = out.normalized() if out.length_squared() > 1e-4 else Vector3(cos(i), 0, sin(i))
		var spin := Quaternion(Vector3(sin(i * 2.1), 0.6, cos(i * 1.7)).normalized(), t * (3 + i % 4))
		part.transform = Transform3D(Basis(spin) * from.basis.orthonormalized(),
				from.origin + out * (2.2 + (i * 37 % 10) * 0.25) * t + Vector3(0, 2.4 * t - 3.2 * t * t, 0))
		part.burn_away(0xff7a2a, smoothstep(0.1 + (i % 3) * 0.06, 1.0 + (i % 4) * 0.04, t))
		part.crack(0xff4a1f, maxf(0.0, 1 - t * 1.4))
		part.glow(0xff5a1f, 0.25 * maxf(0.0, 1.4 - t * 1.2))
		i += 1
	return first
