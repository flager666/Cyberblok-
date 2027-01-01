class_name EffectsView
extends Node3D
## Explosions, impact flashes, shockwaves and smoke, and the warnings before attacks: glows on
## charging guns in the colour of the ball about to leave, red lanes and landing rings.

const FIRE_HOT := Color(1.0, 0.957, 0.839)
const FIRE_MID := Color(1.0, 0.651, 0.239)
const FIRE_END := Color(0.831, 0.196, 0.102)
const WARNING := {&"orb": Color(1.0, 0.616, 0.235), &"needle": Color(0.616, 0.361, 1.0), &"plasma": Color(0.616, 0.361, 1.0)}
const DANGER := Color(1.0, 0.176, 0.176)
const MAX_SPRITES := 140


class Sprite:
	## hit, fire, ring, puff or ember
	var kind: StringName
	var at: Vector3
	var drift: Vector3
	## negative while it waits to start
	var age: float
	var life: float
	var size: float
	var color: Color


var _sprites: Array[Sprite] = []
var _glows: SpritePool
var _rings: SpritePool
var _floor_rings: SpritePool
var _puffs: SpritePool
var _lanes: Array[MeshInstance3D] = []
var _wave: MeshInstance3D
var _wave_material: ShaderMaterial
var _walls: Array[MeshInstance3D] = []


func _ready() -> void:
	var quad := PlaneMesh.new()
	quad.size = Vector2.ONE
	_glows = SpritePool.new(quad, preload("res://materials/halo.tres"), 180)
	_rings = SpritePool.new(quad, preload("res://materials/ring.tres"), 80)
	_floor_rings = SpritePool.new(quad, preload("res://materials/floor_ring.tres"), 8)
	_puffs = SpritePool.new(quad, preload("res://materials/puff.tres"), 96)
	for p: SpritePool in [_floor_rings, _glows, _rings, _puffs]:
		add_child(p)
	# one lane for a mech's dash, two for a pair of diving hunters
	for i in 2:
		_lanes.push_back(_flat(quad, preload("res://materials/lane.tres").duplicate()))
	_wave_material = preload("res://materials/floor_ring.tres").duplicate()
	_wave = _flat(quad, _wave_material)
	var wall := CylinderMesh.new()
	wall.top_radius = 1.0
	wall.bottom_radius = 1.0
	wall.height = 1.0
	wall.radial_segments = 72
	wall.rings = 0
	wall.cap_top = false
	wall.cap_bottom = false
	for i in 8:
		var material := ShaderMaterial.new()
		material.shader = preload("res://shaders/wave.gdshader")
		material.set_shader_parameter(&"half_width", Arena.W / 2 + 0.6)
		_walls.push_back(_flat(wall, material))


func _flat(mesh: Mesh, material: Material) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.material_override = material
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	m.visible = false
	add_child(m)
	return m


func clear() -> void:
	_sprites.clear()


func push(kind: StringName, at: Vector3, life: float, size: float, color := Color.WHITE, delay := 0.0, drift := Vector3.ZERO) -> void:
	if _sprites.size() >= MAX_SPRITES:
		_sprites.pop_front()
	var s := Sprite.new()
	s.kind = kind
	s.at = at
	s.life = life
	s.size = size
	s.color = color
	s.age = -delay
	s.drift = drift
	_sprites.push_back(s)


## Call after every step of the world: shows the hits and explosions it reported.
func note_fx(f: ViewFrame) -> void:
	var w := f.world
	for fx in w.fx:
		var at := Arena.at(fx.x, fx.y, f.up(w.player.h) + 0.45)
		if f.boss_stand > 0.05 and w.boss.active and fx.kind == &"stomp":
			at.y = f.floor_y + 0.1
		elif f.boss_stand > 0.05 and w.boss.active and fx.h >= 0 and absf(fx.y - w.boss.y - CyberBoss.STAND_DY) < 90:
			at = f.boss_stand_point.call(on_mech(w.boss, fx.x, fx.h))
		elif fx.h >= 0:
			at.y = f.up(fx.h) + 0.3
		elif f.boss_stand > 0.05 and w.boss.active:
			var boss := Arena.at(w.boss.x, w.boss.y)
			if absf(at.x - boss.x) < 3 and absf(at.z - boss.z) < 3.2:
				at = f.boss_stand_point.call(at) + Vector3(0, 0, 0.5)
		match fx.kind:
			&"stomp":
				push(&"ring", at, 0.45, 3.4, Arena.color(0x9ca3af))
				push(&"ring", at, 0.38, 2.0, Arena.color(0xfcd34d), 0.06)
				push(&"hit", at, 0.14, 1.3, Arena.color(0xfde68a))
			&"hit":
				push(&"hit", at, 0.11, 0.75, Arena.color(fx.color if fx.color else 0xfde68a))
			&"explosion":
				push(&"fire", at, 0.42, 1.7)
				push(&"ring", at, 0.34, 1.9, Arena.color(0xffd7a8))
				push(&"puff", at, 0.8, 1.7, Arena.color(0x4b4038), 0.12, Vector3(0, 0.6, 0.4))
			_:
				push(&"fire", at, 0.58, 2.9)
				for k in 3:
					var a := randf() * TAU
					push(&"fire", at + Vector3(cos(a), 0, sin(a)) * 0.55, 0.4, 1.5, Color.WHITE, 0.05 + k * 0.06)
					push(&"puff", at + Vector3(cos(a), 0, sin(a)) * 0.7, 1.1, 2.4, Arena.color(0x4b4038), 0.15 + k * 0.05, Vector3(cos(a), 0.7, sin(a)))
				push(&"ring", at, 0.5, 4.2, Arena.color(0xffe2bf))
	w.fx.clear()


## A spot on the front of the lying mech, at `h` of the rules above its soles.
static func on_mech(b: CyberBoss, x: float, h: float) -> Vector3:
	return Arena.at(x, b.y, Arena.PLAY_Y + 0.9) + Vector3(0, 0, WitekMech.HEIGHT / 2 - (h - b.leap_height() * CyberBoss.LEAP_RISE) * Arena.SCALE)


func glow(at: Vector3, size: float, color: Color) -> void:
	_glows.put(at, 0.0, Vector3(size, 1, size), color)


func ring(at: Vector3, size: float, color: Color) -> void:
	_rings.put(at, 0.0, Vector3(size, 1, size), color)


func draw(f: ViewFrame) -> void:
	_draw_sprites(f)
	_draw_warnings(f)
	_draw_bomb(f)
	_draw_waves(f)
	for p: SpritePool in [_glows, _rings, _floor_rings, _puffs]:
		p.commit()


func _draw_sprites(f: ViewFrame) -> void:
	var dt := f.dt * f.time_scale
	var drift := f.world.scroll_speed() * Arena.SCALE * 0.35 * dt
	for i in range(_sprites.size() - 1, -1, -1):
		var s := _sprites[i]
		s.age += dt
		if s.age >= s.life:
			_sprites.remove_at(i)
			continue
		if s.age < 0:
			continue
		s.at += s.drift * dt
		s.at.z += drift
		var t := s.age / s.life
		var grown := 1.0 - (1.0 - t) * (1.0 - t)
		match s.kind:
			&"puff":
				var c := s.color * (0.7 * pow(1.0 - t, 1.3))
				c.a = fposmod(s.at.x * 1.16 + s.size, 1.0) # (turns the puff)
				_puffs.put(s.at, 0.0, Vector3.ONE * s.size * (0.4 + 0.9 * grown), c)
			&"ember":
				glow(s.at, s.size * (1.0 - 0.5 * t), s.color * ((1.0 - t) * (0.7 + 0.3 * sin(s.age * 40 + s.at.x * 9))))
			&"hit":
				glow(s.at, s.size * (1.0 - 0.45 * t), s.color * (1.0 - t))
			&"fire":
				# white-hot flash, then orange, then deep red
				var c := FIRE_HOT.lerp(FIRE_MID, t / 0.35) if t < 0.35 else FIRE_MID.lerp(FIRE_END, (t - 0.35) / 0.65)
				glow(s.at, s.size * (0.45 + 0.75 * grown), c * pow(1.0 - t, 1.8))
			_:
				ring(s.at, s.size * (0.15 + 0.85 * grown), s.color * (0.9 * pow(1.0 - t, 1.5)))


func _draw_warnings(f: ViewFrame) -> void:
	var w := f.world
	var lanes := 0
	var lane_y := lerpf(0.6, f.floor_y + 0.06, f.rise)
	for lane in _lanes:
		lane.visible = false
	for t in w.telegraphs():
		var p := t.progress
		if t.kind == &"muzzle":
			var at := Arena.at(t.x, t.y, 0.7)
			if f.boss_stand > 0.05 and absf(at.z - Arena.z(w.boss.y)) < 3.2:
				at = f.boss_stand_point.call(at + Vector3(0, 0.5, 0))
			var flicker := 0.75 + 0.25 * sin(w.elapsed * 60) if p > 0.75 else 1.0
			glow(at, t.size * (0.3 + 0.6 * p), WARNING[t.tone] * ((0.35 + 0.65 * p) * flicker))
			ring(at, t.size * (2.2 - 1.5 * p), WARNING[t.tone] * (0.7 * p))
		elif t.kind == &"landing":
			# where the leaping mech comes down: a steady circle as big as the blast, another closing in
			var at := Arena.at(t.x, t.y, lerpf(0.62, f.floor_y + 0.06, f.rise))
			var d := t.size * 2 * Arena.SCALE
			var flicker := 0.7 + 0.3 * sin(w.elapsed * 55) if p > 0.7 else 1.0
			_floor_rings.put(at, 0.0, Vector3(d, 1, d), DANGER * ((0.5 + 0.5 * p) * flicker))
			var closing := d * (2.1 - 1.1 * p)
			_floor_rings.put(at, 0.0, Vector3(closing, 1, closing), Color(1.0, 0.353, 0.239) * (0.4 + 0.5 * p))
			glow(at, d * (0.25 + 0.5 * p), DANGER * (0.25 + 0.45 * p))
		elif lanes < _lanes.size():
			var lane := _lanes[lanes]
			lanes += 1
			lane.visible = true
			var a := Arena.at(t.x, t.y, lane_y)
			var b := Arena.at(t.x2, t.y2, lane_y)
			var half := t.half_width * Arena.SCALE
			if t.kind != &"dive": # a mech's dash runs straight across, as wide as the mech
				b.z = a.z
				var out := signf(b.x - a.x) if a.x != b.x else 1.0
				a.x -= out * half
				b.x += out * half
				half = t.half_height * Arena.SCALE
			lane.position = (a + b) / 2
			lane.rotation.y = -atan2(b.z - a.z, b.x - a.x)
			lane.scale = Vector3(a.distance_to(b), 1, half * 2)
			var k := (0.25 + 0.6 * p) * (0.8 + 0.2 * sin(w.elapsed * 40))
			lane.material_override.set_shader_parameter(&"tint", DANGER * k)


func _draw_bomb(f: ViewFrame) -> void:
	var pl := f.world.player
	_wave.visible = pl.bomb_wave_timer > 0
	if not _wave.visible:
		return
	var k := 1.0 - pl.bomb_wave_timer / 0.95
	_wave.position = Arena.at(pl.bomb_wave_x, pl.bomb_wave_y, f.up(pl.h) + 0.2)
	_wave.scale = Vector3.ONE * (2.6 + k * 45.0)
	_wave_material.set_shader_parameter(&"tint", Arena.color(0x38bdf8) * (1.3 * (1.0 - k)))


## The walls of pressure from the mech's stomps, as high as the ship has to fly. They pale once it does.
func _draw_waves(f: ViewFrame) -> void:
	var waves := f.world.waves
	for i in _walls.size():
		var wall := _walls[i]
		wall.visible = i < waves.size() and f.rise > 0.5
		if not wall.visible:
			continue
		var wave := waves[i]
		var wide := maxf(0.05, wave.r * Arena.SCALE)
		var tall := CyberWorld.WAVE_TOP * Arena.SCALE
		wall.position = Arena.at(wave.x, wave.y, f.floor_y + tall / 2)
		wall.scale = Vector3(wide, tall, wide)
		var material: ShaderMaterial = wall.material_override
		material.set_shader_parameter(&"strength", (0.35 if f.world.player.h > CyberWorld.WAVE_TOP else 1.0) * minf(1.0, wide)
				* (1.0 - smoothstep(0.75, 1.0, wave.r / CyberWorld.WAVE_REACH)))
