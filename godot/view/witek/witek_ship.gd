class_name WitekShip
extends Node3D
## WITEK-OMEGA as the battleship of phase 1: thirteen loose pieces, wing cannons that follow the
## player and are shot off, and engine flames.

const TURRETS := [WitekShow.TURRET_LEFT, WitekShow.TURRET_RIGHT]
const CLAWS := [&"tripo_part_6", &"tripo_part_10"]
const CANNON := &"tripo_part_1"
## where the back cannon turns, in the model's own space (nose +Y, top +Z)
const BREECH := Vector3(0.144, 0.33, 0.15)
## piece, nozzle in the model's space, radius and length of the flame
const NOZZLES := [
	[&"tripo_part_2", Vector3(0.14, 0.0, 0.05), 0.058, 0.44],
	[&"tripo_part_3", Vector3(-0.14, 0.0, 0.05), 0.058, 0.44],
	[&"tripo_part_4", Vector3(0.33, 0.19, -0.06), 0.029, 0.26],
	[&"tripo_part_9", Vector3(-0.33, 0.19, -0.06), 0.029, 0.26],
]

var parts: Dictionary[StringName, HullPart] = {}
var body := Node3D.new()
var _aim := Node3D.new()
var _aim_yaw := 0.0
var _jets: Array[Jet] = []
## seconds since each wing cannon was shot off
var _wrecks: Dictionary[StringName, float] = {}


func _init() -> void:
	add_child(body)
	var model: Node3D = preload("res://models/witek_ship.gltf").instantiate()
	var meshes: Dictionary[StringName, MeshInstance3D] = {}
	var box := AABB()
	for m: MeshInstance3D in model.find_children("*", "MeshInstance3D", true, false):
		meshes[m.name] = m
		var own := m.transform * m.mesh.get_aabb()
		box = own if box.size == Vector3.ZERO else box.merge(own)
	# nose down the screen, as big as it takes for the wing cannons to sit where the rules have them
	var middle := func(piece: StringName) -> float: return (meshes[piece].transform * meshes[piece].mesh.get_aabb()).get_center().x
	var span: float = middle.call(TURRETS[0]) - middle.call(TURRETS[1])
	var size := 2 * CyberBoss.Turret.new(1, 0).offset_x * Arena.SCALE / span
	var stand := Transform3D(Basis(Vector3.LEFT, Vector3.BACK, Vector3.UP).scaled(Vector3.ONE * size), Vector3.ZERO)
	stand.origin = -(stand.basis * box.get_center())
	for piece in meshes:
		var part := HullPart.new(meshes[piece].mesh, stand * meshes[piece].transform)
		parts[piece] = part
		body.add_child(part)
	model.free()

	var cannon := parts[CANNON]
	_aim.position = stand * BREECH - cannon.rest
	cannon.add_child(_aim)
	cannon.remove_child(cannon.mesh)
	_aim.add_child(cannon.mesh)
	cannon.mesh.position -= _aim.position

	for n: Array in NOZZLES:
		var jet := Jet.new(n[2] * size, n[3] * size, Color(1.0, 0.62, 0.25))
		var part := parts[n[0]]
		jet.position = stand * n[1] - part.rest
		jet.rotation.y = PI
		part.add_child(jet)
		_jets.push_back(jet)


func reset() -> void:
	_wrecks.clear()
	for t: StringName in TURRETS:
		parts[t].burn_away(0, 0)


func _roar(time: float, throttle: float) -> void:
	for jet in _jets:
		jet.throttle = throttle
		jet.burn(time)


func fly(f: ViewFrame, core: int) -> void:
	var b := f.world.boss
	var time := f.world.elapsed
	visible = true
	position = Arena.at(b.x, b.y + CyberBoss.SHIP_MODEL_SHIFT)
	var k := Arena.ease_by(10, f.dt)
	body.rotation.z += (clampf(-b.vx * 0.0014, -0.3, 0.3) - body.rotation.z) * k
	body.rotation.x += (0.16 + clampf(b.vy * 0.0012, -0.15, 0.22) - body.rotation.x) * k

	# plating: cracks open, glowing, as the damage nears the change of form
	var damage := clampf((b.max_hp - b.hp) / (b.max_hp * (1 - CyberBoss.PHASE2_FRACTION)), 0, 1)
	var cracks := 0.5 * smoothstep(0.55, 1, damage)
	var hit := maxf(0.0, sin(time * 44)) if b.hit_flash > 0 else 0.0
	for piece in parts:
		if piece in TURRETS:
			continue
		var part := parts[piece]
		part.position = part.rest
		part.quaternion = Quaternion.IDENTITY
		part.scale = Vector3.ONE
		part.burn_away(0, 0)
		part.crack(0xff5a1f, cracks)
		if hit > 0:
			part.glow(0xffa860, 0.1 * hit)
		else:
			part.glow(core, 0.03)
	# claws breathe open and shut
	for claw: StringName in CLAWS:
		parts[claw].rotation.y = (0.06 + sin(time * 2.2) * 0.05) * signf(parts[claw].rest.x)

	var player := Arena.at(f.world.player.x, f.world.player.y)
	_turret(f.dt, TURRETS[0], b.left_turret, player)
	_turret(f.dt, TURRETS[1], b.right_turret, player)
	# the back cannon only follows the player for now: it fires once the mech carries it
	_aim_yaw += (_yaw_to(parts[CANNON], player, 0.9) - _aim_yaw) * Arena.ease_by(5, f.dt)
	_aim.rotation.y = _aim_yaw
	_roar(time, 0.8 + 0.3 * minf(1.0, absf(b.vx) / 160) + 0.05 * sin(time * 9))


func _yaw_to(part: HullPart, goal: Vector3, limit: float) -> float:
	var from := position + part.rest
	return clampf(atan2(goal.x - from.x, goal.z - from.z), -limit, limit)


func _turret(dt: float, piece: StringName, t: CyberBoss.Turret, player: Vector3) -> void:
	if t.destroyed:
		tumble(dt, piece)
		return
	_wrecks.erase(piece)
	var part := parts[piece]
	part.position = part.rest
	part.quaternion = Quaternion(Vector3.UP, _yaw_to(part, player, 0.65))
	part.burn_away(0, 0)
	part.crack(0, 0)
	part.glow(0xffffff, 0.25 if t.hit_flash > 0 else 0.0)


## A shot-off cannon: flung outward and down the screen, turning, burning away.
func tumble(dt: float, piece: StringName) -> void:
	var t: float = _wrecks.get(piece, 0.0) + dt
	_wrecks[piece] = t
	var part := parts[piece]
	var side := signf(part.rest.x)
	part.position = part.rest + Vector3(side * 2.6, 2.2 - 4.5 * t, 1.6) * t
	part.quaternion = Quaternion(Vector3(0.4, 0.3 * side, 1).normalized(), t * 7)
	part.burn_away(0xff7a2a, smoothstep(0.35, 1.3, t))
	part.crack(0xff5a1f, maxf(0.0, 0.9 - t))
	part.glow(0xff5a1f, 0.3 * maxf(0.0, 1.2 - t))


## Levels out for the transformation, so that the pieces start from the hull as it was built, while
## the engines choke.
func level_out(f: ViewFrame, t: float) -> void:
	var keep := exp(-8 * f.dt)
	body.rotation.x *= keep
	body.rotation.z *= keep
	_aim.rotation.y = 0.0
	_roar(f.world.elapsed, (1 - t / 0.1) * (0.7 + 0.3 * sin(f.world.elapsed * 47)) if t < 0.1 else 0.0)
	for piece: StringName in TURRETS:
		tumble(f.dt, piece)
