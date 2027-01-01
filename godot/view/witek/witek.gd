class_name Witek
extends Node3D
## WITEK-OMEGA on screen: the battleship, its transformation round an energy core into the mech, the
## mech, its laser and its end.
##
## Everything is worked out for the view from above, where the mech lies in the plane of the fight
## and faces the camera. Once the mech fights, the finished frame is set on its feet and stood up as
## far as suits the camera (CyberCamera.STAND).

## right after the cannon, the last part, locks in, the walking body takes over from the loose parts
const HANDOFF := 0.885
## how high the assembly hangs on the core's power
const HANG := 1.6
## this far behind the lying mech's feet it stands
const STAND_BACK := 1.2
const DEATH_BREAK := 0.75
const DEATH_END := 1.9
const CORE_COLORS := {1: 0xf97316, 2: 0xe879f9, 3: 0xef4444}

## sounds of this frame: clank, step, land, ignite, surge, arc, power_up, mech_stomp, burst, blast
var sounds: Array[StringName] = []
## the light it throws on the scene: where, how strong and in what colour
var glow_at := Vector3.ZERO
var glow_energy := 0.0
var glow_color := Color.WHITE
var laser := WitekLaser.new()

var _ship := WitekShip.new()
var _mech := WitekMech.new()
var _pieces: Array[WitekShow.Piece] = []
var _arcs := EnergyArcs.new()
var _core := Node3D.new()
var _rings: Array[MeshInstance3D] = []
var _show_before := 0.0
var _arc_wait := 0.0
var _burst_wait := 0.0
## what happened in this frame: [kind, place]
var _marks := []


func _init() -> void:
	for n: Node3D in [_ship, _mech, _arcs, _core]:
		add_child(n)
	laser.top_level = true # (the beam stays on the deck when the mech stands up)
	add_child(laser)
	var ship_rest := {}
	for piece in _ship.parts:
		ship_rest[piece] = _ship.parts[piece].rest
	var mech_rest := {}
	for piece in _mech.parts:
		mech_rest[piece] = _mech.parts[piece].rest
	_pieces = WitekShow.pieces(ship_rest, mech_rest)
	var torus := TorusMesh.new()
	torus.inner_radius = 0.965
	torus.outer_radius = 1.035
	torus.rings = 56
	torus.ring_segments = 6
	for i in 2:
		var ring := MeshInstance3D.new()
		ring.mesh = torus
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		m.disable_fog = true
		m.render_priority = 4
		ring.material_override = m
		ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_core.add_child(ring)
		_rings.push_back(ring)
	clear()


func clear() -> void:
	_hide()
	_ship.reset()
	_mech.reset()
	laser.clear()
	_show_before = 0.0


func _hide() -> void:
	for n: Node3D in [_ship, _mech, _arcs, _core]:
		n.visible = false
	glow_energy = 0.0


## 0..1 through the transformation, or −1.
static func show_time(w: CyberWorld) -> float:
	if w.boss.active and not w.boss.destroyed and w.boss.form == &"transforming":
		return 1.0 - w.boss.transform_timer / CyberBoss.TRANSFORM_TIME
	return -1.0


func draw(f: ViewFrame, effects: EffectsView) -> void:
	var b := f.world.boss
	transform = Transform3D.IDENTITY
	sounds.clear()
	_marks.clear()
	_hide()
	f.boss_stand = 0.0
	var dying := b.destroyed and f.world.frozen_climax
	if not (b.active and not b.destroyed or dying) or dying and b.form != &"mech":
		laser.draw(f, null, Vector3.ZERO, effects)
		return
	var core: int = CORE_COLORS[b.phase]
	var line: CyberBoss.CannonLine = null
	if dying:
		_die(f, f.world.climax_timer)
	elif b.form == &"ship":
		_show_before = 0.0
		_mech.reset()
		_ship.fly(f, core)
	elif b.form == &"transforming":
		_transform(f, show_time(f.world), effects)
	else:
		line = b.cannon_line(f.world.tall())
		_mech.walk(f, core, _marks)

	if b.form != &"ship" and _mech.visible:
		f.boss_stand = f.rise * (1 - f.cinematic)
		if f.boss_stand > 1e-3:
			_stand_up(f, line)
	f.boss_stand_point = func(p: Vector3) -> Vector3: return transform * p
	if _mech.visible and _mech.body.visible:
		_draw_lights(f, b, core, dying, effects)
	_play_marks(f, effects)
	laser.draw(f, line, transform * _mech.muzzle_at() if line else Vector3.ZERO, effects)
	_shine(f, b, line, core, dying)


func _stand_up(f: ViewFrame, line: CyberBoss.CannonLine) -> void:
	var k := f.boss_stand
	var soles := _mech.position + Vector3(0, 0, WitekMech.HEIGHT / 2)
	var angle := k * f.stand
	var down := (f.floor_y - Arena.PLAY_Y) * k
	transform = Transform3D(Basis(Vector3.RIGHT, angle), soles + Vector3(0, down, -STAND_BACK * sin(angle))) * Transform3D(Basis.IDENTITY, -soles)
	if not _mech.body.visible:
		return
	var to := Arena.at(f.world.player.x, f.world.player.y, f.up(f.world.player.h))
	if line:
		var far := minf(line.length, 500.0)
		to = Arena.at(line.x0 + line.dx * far, line.y0 + line.dy * far, f.up(line.h0 + line.slope * far))
	_mech.aim_standing(transform, to, line != null, k, f.dt)


## Eyes and the core in the chest.
func _draw_lights(f: ViewFrame, b: CyberBoss, core: int, dying: bool, effects: EffectsView) -> void:
	var time := f.world.elapsed
	var fury := b.phase == 3
	var awake := _mech.awake
	var flare := 1.0
	if b.dash_state == &"windup" or b.maneuver == &"leap_crouch" or b.cannon_state == &"locked":
		flare = 1.5 + sin(time * 60) * 0.3
	var blink := (1.0 if sin(time * 50) > 0 else 0.3) if dying else 1.0
	for eye in _mech.eyes_at():
		effects.glow(transform * eye, 0.48 * flare * (0.6 + 0.4 * awake) * (1 + 0.6 * (1 - awake) * sin(time * 40)),
				Arena.color(0xff4d4d if fury else 0xfef08a) * awake * blink)
	var beat := 0.55 + 0.25 * sin(time * (9 if fury else 5))
	effects.glow(transform * _mech.core_at(), 1.27, Arena.color(0xffffff if b.hit_flash > 0 else core) * beat * (awake if dying else maxf(0.3, awake)))


func _shine(f: ViewFrame, b: CyberBoss, line: CyberBoss.CannonLine, core: int, dying: bool) -> void:
	var state := line.state if line else &"idle"
	glow_at = Arena.at(b.x, b.y, 2.8) + Vector3(0, 0, 1.4 if b.form == &"ship" else 1.2)
	glow_color = Arena.color(0xef4444 if state in [&"locked", &"firing"] or dying else core)
	if dying:
		glow_energy = maxf(0.0, 3.0 - f.world.climax_timer * 1.6)
	elif b.form == &"transforming":
		glow_energy = 2.4 + sin(f.world.elapsed * 40) * 1.4
	else:
		glow_energy = 4.4 if state == &"firing" else 3.2 if state == &"locked" else 2.5


# --- The transformation ---------------------------------------------------------------------------

func _transform(f: ViewFrame, t: float, effects: EffectsView) -> void:
	var b := f.world.boss
	var time := f.world.elapsed
	var before := _show_before if _show_before <= t else 0.0
	_show_before = t
	var crossed := func(at: float) -> bool: return before < at and t >= at
	var lift := WitekShow.air_lift(t) * HANG
	var at := Arena.at(b.x, b.y)
	var assembled := t >= HANDOFF

	_ship.visible = not assembled
	_ship.position = at + Vector3(0, lift, CyberBoss.SHIP_MODEL_SHIFT * Arena.SCALE * (1 - smoothstep(0.04, 0.3, t)))
	_ship.level_out(f, t)
	_mech.visible = true
	_mech.position = at + Vector3(0, lift, 0)

	# the core: up out of the hull to the middle of the circle, then down into the chest
	var core := WitekShow.core(t)
	var sink := smoothstep(WitekShow.MORPH + 0.08, WitekShow.ASSEMBLE, t)
	var core_at := _mech.position + Vector3(0, lerpf(0.4, WitekShow.RING_HEIGHT, smoothstep(0.03, WitekShow.BURST, t)), 0).lerp(_mech.core_rest, sink)
	if core > 0.01 and t < HANDOFF + 0.02:
		_draw_core(core_at, core, 1 - 0.65 * sink, time, effects)

	var feet := 0.0
	if not assembled:
		_arcs.visible = true
		_arcs.start()
	for p in _pieces:
		var hull := _ship.parts[p.ship_name]
		var part := _mech.parts[p.mech_name]
		if not assembled:
			_place_piece(p, hull, part, t, time)
			var held: HullPart = hull if p.ship_dissolve < 0.5 else part
			var end := held.get_parent_node_3d().get_parent_node_3d().transform * held.position
			if p.tether > 0.01:
				var shape := floorf(time * 15) + p.index * 13
				_arcs.bolt(core_at, end, p.tether * (0.55 + 0.45 * EnergyArcs.hash_of(shape * 0.71)), 0.07 + 0.05 * p.tether,
						0.12 + 0.09 * core_at.distance_to(end), shape, f.camera.position)
				if p.tether > 0.3 and _arc_wait <= 0:
					_arc_wait = randf_range(0.28, 0.4)
					_marks.push_back([&"arc", end])
			if crossed.call(p.burst_start()) or crossed.call(p.swap_time()):
				_marks.push_back([&"spark", end])
		if t >= p.lock_time() and p.mech_name in WitekMech.SHINS and t < WitekShow.DROP:
			feet = 0.9
		if crossed.call(p.lock_time()):
			var home := _mech.position + p.mech_at
			_marks.push_back([&"clank", home])
			if p.mech_name in WitekMech.SHINS:
				_marks.push_back([&"ignite", home])
			if p.mech_name == WitekMech.CANNON:
				_marks.push_back([&"power_up", core_at])
	_arc_wait -= f.dt

	if crossed.call(0.02):
		_marks.push_back([&"arc", core_at])
	if crossed.call(WitekShow.COMPRESS):
		_marks.push_back([&"surge", core_at])
	for ankle in _mech.ankles:
		if crossed.call(WitekShow.DROP):
			_marks.push_back([&"cutoff", at + ankle])
	if crossed.call(WitekShow.LAND):
		_marks.push_back([&"stomp", at + Vector3(0, 0, _mech.ankles[0].z)])
		_mech.bob.kick(-1.0)
	if assembled:
		_mech.walk(f, 0, _marks, t, lift)
		return
	_arcs.finish()
	_mech.show_loose(true)
	_mech.rest_pose()
	_mech.burn_shins(time, feet, f.dt)


func _place_piece(p: WitekShow.Piece, hull: HullPart, part: HullPart, t: float, time: float) -> void:
	p.move_to(t)
	hull.transform = Transform3D(Basis(p.turn).scaled(Vector3.ONE * p.ship_scale), p.position)
	part.transform = Transform3D(Basis(p.turn).scaled(Vector3.ONE * p.mech_scale), p.position)
	# the hull: cracks of light, white-hot as it squeezes, eaten away along glowing edges
	var crack := WitekShow.crack(t)
	var overload := WitekShow.compress(t) if t < p.burst_start() else 0.0
	hull.crack(0xffa8f0, crack * (1 - p.ship_dissolve))
	hull.burn_away(0xffe0fb, p.ship_dissolve)
	hull.glow(0xffd6f6, overload * (0.2 + 0.1 * sin(time * 70 + p.index)) + 0.06 * crack * maxf(0.0, sin(t * 90 + p.index)))
	# the mech part: forming out of the core's light, veined with it while it is held, a white flash
	# when it locks home
	part.crack(0xf5d0fe, 0.5 * p.tether)
	part.burn_away(0xf0abfc, p.mech_dissolve)
	part.glow(0xffe0fb, p.flash * 0.45)


func _draw_core(at: Vector3, core: float, shrink: float, time: float, effects: EffectsView) -> void:
	var flicker := shrink * (0.92 + 0.08 * sin(time * 63))
	effects.glow(at, (2.2 + 3.4 * core) * flicker, Arena.color(0xe879f9) * minf(1.0, core * 1.1))
	effects.glow(at, (0.8 + 1.6 * core) * flicker, Color.WHITE * minf(1.0, core * 1.3))
	_core.visible = true
	_core.position = at
	for i in 2:
		var ring := _rings[i]
		ring.basis = Basis.from_euler(Vector3(1.1 + i * 0.7 + sin(time * 0.7 + i) * 0.3, time * (1.6 + i * 0.9) * (-1 if i else 1), 0.4 * i)) \
				.scaled(Vector3.ONE * (1.1 + 0.9 * core + 0.25 * i) * shrink)
		(ring.material_override as StandardMaterial3D).albedo_color = Arena.color(0xffe4fb if i else 0xf0abfc) * (minf(1.0, core * 0.9) * (0.7 + 0.3 * sin(time * 20 + i * 2)))


# --- The end --------------------------------------------------------------------------------------

func _die(f: ViewFrame, t: float) -> void:
	if t >= DEATH_END:
		return
	if t < DEATH_BREAK:
		_mech.kneel(f, t, smoothstep(0, DEATH_BREAK * 0.8, t))
		_burst_wait -= f.dt
		if _burst_wait <= 0:
			_burst_wait = 0.09
			var bone: StringName = WitekMech.BODY_BONES.pick_random()
			_marks.push_back([&"burst", _mech.bone_at(bone) + Vector3(randf() - 0.5, 0, randf() - 0.5) * 0.8])
		return
	_mech.visible = true
	var core := _mech.core_at()
	if _mech.fly_apart(t - DEATH_BREAK):
		_marks.push_back([&"blast", core])
		for piece in _mech.parts:
			_marks.push_back([&"burst", _mech.position + _mech.parts[piece].position])


# --- Sparks, dust and smoke -----------------------------------------------------------------------

func _play_marks(f: ViewFrame, effects: EffectsView) -> void:
	var w := f.world
	for mark: Array in _marks:
		var kind: StringName = mark[0]
		var at: Vector3 = mark[1]
		if f.boss_stand > 0.05:
			at = transform * at
		else:
			at.y = maxf(at.y, 0.8)
		if kind not in sounds:
			sounds.push_back(kind)
			w.shake({&"clank": 0.08, &"land": 0.1, &"surge": 0.3, &"stomp": 0.35}.get(kind, 0.0))
		_show_mark(kind, at, effects)


static func _show_mark(kind: StringName, at: Vector3, fx: EffectsView) -> void:
	var some := func() -> float: return randf() - 0.5
	match kind:
		&"spark":
			fx.push(&"hit", at, 0.16, 1.1, Arena.color(0xf5d0fe))
		&"clank":
			fx.push(&"hit", at, 0.2, 1.6, Arena.color(0xfde68a))
			fx.push(&"ring", at, 0.3, 1.8, Arena.color(0xfff1c1))
		&"step":
			for k in 2:
				fx.push(&"puff", at + Vector3(some.call() * 0.5, 0, 0), 0.55, 1.1, Arena.color(0x6b7280), 0, Vector3(some.call() * 1.6, 0, -0.3))
		&"dust", &"land":
			for k in 4:
				var side := -1.0 if k % 2 == 0 else 1.0
				fx.push(&"puff", at + Vector3(side * 0.3, 0, some.call() * 0.3), 0.7, 1.6, Arena.color(0x8b8f98), k * 0.02,
						Vector3(side * randf_range(1.4, 3.0), 0, some.call() - 0.4))
			fx.push(&"ring", at, 0.4, 2.4, Arena.color(0x9ca3af))
		&"smoke":
			fx.push(&"puff", at, 0.9, 0.9, Arena.color(0xcbd5e1), 0, Vector3(some.call() * 0.6, 0, randf_range(-2.4, -1.4)))
		&"ignite":
			fx.push(&"hit", at, 0.16, 1.5, Arena.color(0xffd7a0))
			fx.push(&"ring", at, 0.25, 1.4, Arena.color(0xffb070))
		&"cutoff":
			for k in 3:
				fx.push(&"puff", at + Vector3(some.call() * 0.4, 0, 0), 0.8, 1.2, Arena.color(0x6b7280), k * 0.04, Vector3(some.call() * 1.2, 0, randf_range(0.6, 1.6)))
		&"surge":
			fx.push(&"hit", at, 0.35, 6.5, Arena.color(0xffe4fb))
			fx.push(&"ring", at, 0.55, 9.0, Arena.color(0xf0abfc))
			fx.push(&"ring", at, 0.45, 5.5, Color.WHITE, 0.08)
		&"arc":
			fx.push(&"hit", at, 0.1, 0.8, Arena.color(0xe9d5ff))
		&"power_up":
			fx.push(&"ring", at, 0.5, 4.5, Arena.color(0xf0abfc))
		&"stomp":
			fx.push(&"ring", at, 0.55, 6.5, Arena.color(0x9ca3af))
			fx.push(&"ring", at, 0.45, 3.6, Arena.color(0xfcd34d), 0.05)
			fx.push(&"hit", at, 0.18, 2.4, Arena.color(0xfde68a))
			for k in 8:
				var way := Vector3(cos(k * TAU / 8), 0, sin(k * TAU / 8) * 0.45)
				fx.push(&"puff", at + way * 0.6, 0.85, 1.9, Arena.color(0x8b8f98), 0, way * 3.2)
		&"burst":
			fx.push(&"fire", at, 0.38, 1.6)
		&"blast":
			fx.push(&"fire", at, 0.7, 4.6)
			for k in 5:
				var way := Vector3(cos(k * TAU / 5 + 0.4), 0, sin(k * TAU / 5 + 0.4))
				fx.push(&"fire", at + way * 1.1, 0.5, 2.2, Color.WHITE, 0.04 + k * 0.05)
			fx.push(&"ring", at, 0.6, 7.5, Arena.color(0xffe2bf))
		&"ember":
			fx.push(&"ember", at, 0.9, 0.45, Arena.color(0xff6a2a), 0, Vector3(some.call() * 0.8, 0, randf_range(-2.6, -1.6)))
