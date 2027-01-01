class_name WitekLaser
extends Node3D
## The heavy cannon: a sight that scans out of the muzzle while it tracks and hardens when it locks,
## a reticle on the target, the muzzle charging, then the beam, and the line it leaves burning on the
## deck.

const SIGHT_Y := 0.6
const BEAM_Y := 0.64
const SCORCH_LIFE := 1.7
const SHOCK_LIFE := 0.3
const MOTES := 10


class Scorch:
	var strip: MeshInstance3D
	var material: ShaderMaterial
	var age := SCORCH_LIFE


## 0..1 how hard the screen flashes
var flash := 0.0

var _beam := LaserBeam.new()
## from the standing mech's high muzzle down to the line across the arena
var _link := LaserBeam.new()
var _reticle: MeshInstance3D
var _streak: MeshInstance3D
var _light := OmniLight3D.new()
var _scorches: Array[Scorch] = []
var _before := &"idle"
var _time_in := 0.0
var _charge := 0.0
var _shock := SHOCK_LIFE
var _shock_at := Vector3.ZERO
var _line: CyberBoss.CannonLine
## where the burnt line lies
var _floor := 0.37


func _init() -> void:
	add_child(_beam)
	add_child(_link)
	_reticle = _shape(5, 0)
	_streak = _shape(6, 1)
	_light.light_color = Color(1, 0.18, 0.12)
	_light.omni_range = 11.0
	_light.visible = false
	add_child(_light)
	for i in 3:
		var s := Scorch.new()
		s.strip = MeshInstance3D.new()
		s.strip.mesh = Jet.strip()
		s.material = ShaderMaterial.new()
		s.material.shader = preload("res://shaders/scorch.gdshader")
		s.material.render_priority = 1
		s.strip.material_override = s.material
		s.strip.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		s.strip.visible = false
		add_child(s.strip)
		_scorches.push_back(s)


## A quad with one of the shapes of light (see glow.gdshaderinc), `facing` 0 flat or 1 to the camera.
func _shape(shape: int, facing: int) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var quad := PlaneMesh.new()
	quad.size = Vector2.ONE
	m.mesh = quad
	var material := ShaderMaterial.new()
	material.shader = preload("res://shaders/glow.gdshader")
	material.render_priority = 8
	material.set_shader_parameter(&"shape", shape)
	material.set_shader_parameter(&"facing", facing)
	material.set_shader_parameter(&"gain", 1.5)
	m.material_override = material
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	m.extra_cull_margin = 10.0
	m.visible = false
	add_child(m)
	return m


func clear() -> void:
	_quiet()
	_before = &"idle"
	_charge = 0.0
	_shock = SHOCK_LIFE
	flash = 0.0
	_light.visible = false
	for s in _scorches:
		s.age = SCORCH_LIFE
		s.strip.visible = false


func _quiet() -> void:
	for m: Node3D in [_beam, _link, _reticle, _streak]:
		m.visible = false


## `line` is null while the cannon rests: the muzzle and the burnt line go on cooling.
func draw(f: ViewFrame, line: CyberBoss.CannonLine, muzzle: Vector3, effects: EffectsView) -> void:
	var dt := f.dt
	flash *= exp(-14 * dt)
	_floor = lerpf(0.37, f.floor_y + 0.04, f.rise)
	_cool_scorches(f)
	var state := line.state if line else &"idle"
	if state != _before:
		if _before == &"firing":
			_leave_scorch()
		if state == &"firing":
			_shock = 0.0
			_shock_at = muzzle
		_before = state
		_time_in = 0.0
	_time_in += dt
	if _shock < SHOCK_LIFE:
		_shock += dt
		var k := minf(1.0, _shock / SHOCK_LIFE)
		effects.ring(_shock_at, 0.8 + 6.5 * (1 - (1 - k) * (1 - k)), Arena.color(0xffd2c8) * pow(1 - k, 1.5))
	var light := 0.0
	if line:
		_line = line
		light = _draw_line(f, line, muzzle, effects)
	else:
		_charge = maxf(0.0, _charge - dt * 3)
		_quiet()
	_light.light_energy += (light - _light.light_energy) * Arena.ease_by(25, dt)
	_light.visible = _light.light_energy > 0.02


## Returns the light it throws on the scene.
func _draw_line(f: ViewFrame, line: CyberBoss.CannonLine, muzzle: Vector3, effects: EffectsView) -> float:
	var time := f.world.elapsed
	var boss := f.world.boss
	var tall := f.rise > 0.02
	var from := Arena.at(line.x0, line.y0)
	var way := Vector3(line.dx, line.slope if tall else 0.0, line.dy)
	var length := line.length * Arena.SCALE * way.length()
	way = way.normalized()
	var wide := line.half_width * 2 * Arena.SCALE
	var firing := line.state == &"firing"
	var locked := line.state == &"locked"
	var goal := 1.0 if firing else 0.7 + 0.3 * line.progress if locked else line.progress * 0.7
	_charge += (goal - _charge) * Arena.ease_by(10, f.dt)

	# seen from behind the ship the line starts a little way out, led down to from the high muzzle
	from.y = f.up(line.h0) if tall else BEAM_Y if firing else SIGHT_Y
	var start := minf(4.5, length * 0.4) * (1.0 if tall else f.low)
	from += way * start
	var led := tall or f.low > 0.02
	# (their soft ends overlap)
	var overlap := minf(1.0, start)
	_beam.lay(from - way * overlap, atan2(way.x, way.z), length - start + overlap, maxf(f.low, f.rise))
	if tall:
		_beam.basis = Basis(Quaternion(Vector3.BACK, way))
	if led:
		var gap := from - muzzle
		_link.lay(muzzle, 0, gap.length() + 0.4, 1.0)
		_link.basis = Basis(Quaternion(Vector3.BACK, gap.normalized()))
	else:
		_link.visible = false

	var light := 0.0
	var blink := (1.0 if sin(time * 62) > 0 else 0.45) if locked else 1.0
	_reticle.visible = not firing
	if firing:
		var left := maxf(0.0, boss.cannon_timer)
		var snap := minf(1.0, _time_in / 0.045)
		var end := minf(1.0, left / 0.14)
		var surge := 1 + 0.4 * exp(-maxf(0.0, _time_in - 0.045) * 11)
		var thrum := 1 + 0.05 * sin(time * 95) + 0.03 * sin(time * 211)
		var width := wide * 3 * surge * thrum * (0.25 + 0.75 * end) * (0.4 + 0.6 * snap)
		var bright := (0.6 + 0.4 * snap) * surge * end
		var front := minf(1.0, _time_in / 0.07)
		_beam.fire(width, bright, front)
		if led:
			_link.fire(width * 0.8, bright, 1)
		flash = maxf(flash, maxf(0.0, 0.55 - _time_in * 4) + 0.06 * end)
		light = 6 * end * surge
		var reach := _on_screen(from, way, length)
		_light.position = from + way * minf(reach, 9) * 0.5 + Vector3(0, 1, 0)
		_spray(from, way, reach * front, wide, effects)
	else:
		var width := 0.34 + 0.06 * sin(time * 40) if locked else 0.16 + 0.08 * line.progress
		var bright := (1.25 if locked else 0.6 + 0.5 * line.progress) * blink
		_beam.aim(width, bright, locked)
		if led:
			_link.aim(width * 0.8, bright, locked)
		light = 1.5 + 0.9 * blink if locked else 0.7 * line.progress
		_light.position = muzzle + Vector3(0, 0.5, 0)
		# closing in while it tracks, small and blinking once locked
		var size := 1.25 + 0.1 * sin(time * 40) if locked else 2.6 - 1.1 * line.progress
		_reticle.position = Arena.at(boss.cannon_aim_x, boss.cannon_aim_y, f.up(boss.cannon_aim_h) if tall else SIGHT_Y + 0.02)
		_reticle.basis = Basis(Vector3.UP, PI / 4 if locked else time * 2.2).scaled(Vector3(size, 1, size))
		if f.low > 0.01: # it turns to the cameras behind the ship
			_reticle.basis = Basis(Vector3.RIGHT, 1.1 * f.low * f.rise) * _reticle.basis
		_tint(_reticle, 0xff3030, blink if locked else 0.45 + 0.45 * line.progress)
	_draw_muzzle(muzzle, line, boss.cannon_timer, time, effects)
	return light


static func _tint(m: MeshInstance3D, hue: int, bright: float) -> void:
	(m.material_override as ShaderMaterial).set_shader_parameter(&"tint", Arena.color(hue) * bright)


## The muzzle: a glow growing with the charge, motes spiralling in, a closing ring, a streak.
func _draw_muzzle(at: Vector3, line: CyberBoss.CannonLine, left: float, time: float, effects: EffectsView) -> void:
	var firing := line.state == &"firing"
	var locked := line.state == &"locked"
	var c := _charge
	var pulse := 1 + 0.15 * sin(time * (70 if firing else 34))
	var size := (3.6 if firing else 0.5 + 2.0 * c) * pulse
	effects.glow(at, size, Arena.color(0xff2a1a) * (1.0 if firing else 0.35 + 0.65 * c))
	effects.glow(at, size * (0.5 if firing else 0.32 + 0.12 * c), Arena.color(0xfff1ee) * (1.0 if firing else c * c))
	_streak.visible = firing or locked
	if _streak.visible:
		var width := 9 * (1 + 0.2 * sin(time * 50)) if firing else 3.4 + 1.2 * sin(time * 31)
		_streak.position = at
		_streak.scale = Vector3(width, 1, 0.75 if firing else 0.4)
		_tint(_streak, 0xff6a5a, minf(1.0, left / 0.12) if firing else 0.8)
	if locked:
		var k := fposmod(time * 3.2, 1)
		effects.ring(at, 0.5 + 3.2 * (1 - k), Arena.color(0xff4636) * (0.9 * k))
	if firing:
		return
	for i in MOTES:
		var k := fposmod(time * (1.1 + 0.9 * c) + i / float(MOTES) + EnergyArcs.hash_of(i) * 0.3, 1)
		var reach := (1 - k) * (1.7 + 0.9 * c)
		var a := i * 2.39996 + k * 2.4
		effects.glow(at + Vector3(cos(a) * reach, 0.2, sin(a) * reach), 0.16 + 0.22 * k,
				Arena.color(0xfff1ee if i % 3 == 0 else 0xff5040) * (sin(k * PI) * (0.35 + 0.65 * c)))


## How far along the line it leaves the arena.
static func _on_screen(from: Vector3, way: Vector3, length: float) -> float:
	var out := length
	if absf(way.x) > 1e-4:
		out = minf(out, (signf(way.x) * Arena.W / 2 - from.x) / way.x)
	if absf(way.z) > 1e-4:
		out = minf(out, (signf(way.z) * Arena.D / 2 - from.z) / way.z)
	return maxf(0.0, out)


func _spray(from: Vector3, way: Vector3, reach: float, wide: float, effects: EffectsView) -> void:
	if reach < 0.5:
		return
	for i in 4:
		var across := Vector3(way.z, 0, -way.x) * (randf() - 0.5) * wide * 0.8
		effects.push(&"hit", from + way * randf() * reach + across + Vector3(0, 0.2, 0), 0.12, randf_range(0.7, 1.2),
				Arena.color(0xffd2c8 if randf() < 0.5 else 0xff6a4a))


func _leave_scorch() -> void:
	if not _line:
		return
	var oldest := _scorches[0]
	for s in _scorches:
		if s.age > oldest.age:
			oldest = s
	var length := _line.length * Arena.SCALE
	oldest.age = 0.0
	oldest.strip.visible = true
	oldest.strip.position = Arena.at(_line.x0, _line.y0, _floor)
	oldest.strip.basis = Basis(Vector3.UP, atan2(_line.dx, _line.dy)).scaled_local(Vector3(_line.half_width * 2.6 * Arena.SCALE, 1, length))
	oldest.material.set_shader_parameter(&"beam_length", length)


func _cool_scorches(f: ViewFrame) -> void:
	for s in _scorches:
		if not s.strip.visible:
			continue
		s.age += f.dt
		s.strip.visible = s.age < SCORCH_LIFE
		# it rides away with the deck
		s.strip.position.z += f.world.scroll_speed() * f.time_scale * f.dt * Arena.SCALE * 0.85
		s.material.set_shader_parameter(&"heat", pow(maxf(0.0, 1 - s.age / SCORCH_LIFE), 1.4))
