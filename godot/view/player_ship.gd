class_name PlayerShip
extends Node3D
## The player's fighter: banks on a spring, its engines answer the throttle, and the shield shows
## only when it stops a shot.

const MODEL := preload("res://models/shmup_player.gltf")

## what the controls do to the hull: roll leads, yaw and pitch follow
var roll := 0.0
var _roll_speed := 0.0
var _yaw := 0.0
var _pitch := 0.0
var _thrust := 0.0
## nose up while it climbs, down while it dives
var _climb := 0.0
var _jets: Array[Jet] = []
var _materials: Array[StandardMaterial3D] = []
var _dome := MeshInstance3D.new()
var _mark := MeshInstance3D.new()
var _mark_share := 0.0
## straight under the ship where heights count: it tells how high it flies
var _shade := MeshInstance3D.new()


func _ready() -> void:
	var body := MODEL.instantiate()
	add_child(body)
	for m: MeshInstance3D in body.find_children("*", "MeshInstance3D", true, false):
		for i in m.mesh.get_surface_count():
			var copy: StandardMaterial3D = m.get_active_material(i).duplicate()
			copy.emission_enabled = true
			m.set_surface_override_material(i, copy)
			_materials.push_back(copy)
	for nozzle in body.find_children("Nozzle*", "Node3D", true, false):
		var jet := Jet.new(0.17, 1.15, Arena.color(0x38bdf8))
		nozzle.add_child(jet)
		_jets.push_back(jet)
	var ball := SphereMesh.new()
	ball.radius = 1.0
	ball.height = 2.0
	_dome.mesh = ball
	_dome.material_override = preload("res://materials/shield.tres").duplicate()
	_dome.scale = Vector3(1.55, 1.15, 1.6)
	_dome.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_dome.visible = false
	add_child(_dome)
	var quad := PlaneMesh.new()
	quad.size = Vector2.ONE
	_mark.mesh = quad
	_mark.material_override = preload("res://materials/hit_mark.tres")
	_mark.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var disc := CylinderMesh.new()
	disc.top_radius = 1.0
	disc.bottom_radius = 1.0
	disc.height = 0.01
	var dark := StandardMaterial3D.new()
	dark.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	dark.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	dark.albedo_color = Color(0, 0, 0, 0.5)
	_shade.mesh = disc
	_shade.material_override = dark
	_shade.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_sibling.call_deferred(_shade)
	# (beside the ship, not in it: the cockpit hides the ship and keeps the mark)
	add_sibling.call_deferred(_mark)


## `intro`: how far the camera has gone down behind the ship for the stage's name.
func draw(f: ViewFrame, view: StringName, intro: float) -> void:
	var w := f.world
	var pl := w.player
	var dt := f.dt
	var vx := pl.vx / CyberWorld.PLAYER_SPEED
	var vy := pl.vy / CyberWorld.PLAYER_SPEED
	_roll_speed += (90.0 * (-vx * 0.62 - roll) - 12.0 * _roll_speed) * dt
	roll += _roll_speed * dt
	var blend := Arena.ease_by(10, dt)
	_yaw += (-vx * 0.14 - _yaw) * blend
	_pitch += (vy * 0.08 - _pitch) * blend
	_thrust += (clampf(-vy, -1, 1) - _thrust) * blend
	position = Arena.at(pl.x, pl.y, f.up(pl.h))
	_climb += (pl.vh / CyberWorld.RISE_SPEED * 0.3 - _climb) * blend
	rotation = Vector3(_pitch + _climb, _yaw, roll)
	visible = not w.defeated and not f.in_cockpit

	for jet in _jets:
		jet.throttle = (0.72 + _thrust * (0.42 if _thrust > 0 else 0.35)) * (1.2 if pl.speed_boost else 1.0)
		jet.rotation.y = clampf(-vx * 0.3, -0.3, 0.3)
		jet.burn(w.elapsed)

	var show_time := intro < 0.05 and w.intro <= 0
	var flare := pl.shield_flash / CyberWorld.SHIELD_FLASH_TIME if show_time else 0.0
	_dome.visible = flare > 0
	_dome.material_override.set_shader_parameter(&"flare", flare * (1.0 - 0.6 * f.low))

	var tint := Arena.color(0x0ea5e9 if pl.weapon == &"laser" else 0xf97316)
	var energy := 0.05
	if pl.hit_flash > 0:
		tint = Color.WHITE
		energy = 0.6
	elif pl.invuln_timer > 0 and show_time:
		tint = Arena.color(0x38bdf8)
		energy = 0.16 + 0.1 * sin(w.elapsed * 18)
	for m in _materials:
		m.emission = tint
		m.emission_energy_multiplier = energy

	# the spot that takes hits, in every view but the one from above
	_mark_share += ((0.0 if view == &"top" else 1.0) - _mark_share) * Arena.ease_by(8, dt)
	_mark.visible = _mark_share > 0.02 and not w.defeated and w.intro <= 0 and f.cinematic < 0.3
	_mark.position = Vector3(position.x, position.y + 0.35 * f.low, position.z)
	_mark.scale = Vector3.ONE * (0.8 if view == &"tilt" else 0.4 if f.in_cockpit else 0.62)
	_mark.material_override.set_shader_parameter(&"opacity", _mark_share)

	_shade.visible = f.rise > 0.05 and not w.defeated
	_shade.position = Vector3(position.x, f.floor_y + 0.05, position.z)
	_shade.scale = Vector3(0.95, 1, 1.15) * lerpf(1.1, 0.7, Hud.flies_at(pl.h))
	_shade.material_override.albedo_color.a = lerpf(0.6, 0.35, Hud.flies_at(pl.h)) * f.rise
