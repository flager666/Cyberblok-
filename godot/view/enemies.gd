class_name EnemiesView
extends Node3D
## Enemy craft, tanks on the deck with guns that follow the ship, and the tumbling wrecks of the
## ones just shot down.

const WRECK_TIME := 0.5
const MAX_WRECKS := 12


class Wreck:
	var craft: Craft
	var age := 0.0
	var roll_spin: float
	var yaw_spin: float
	var size: float
	var height: float


var _alive := {}
var _killed := {}
var _wrecks: Array[Wreck] = []
## craft out of use, by looks: they are reused rather than rebuilt in the middle of a fight
var _spare := {}


## Call after every step of the world: remembers who was shot down rather than flew away.
func note_kills(w: CyberWorld) -> void:
	for id in w.kills:
		_killed[id] = true


func clear() -> void:
	for id: int in _alive:
		_put_away(_alive[id])
	_alive.clear()
	for wreck in _wrecks:
		_put_away(wreck.craft)
	_wrecks.clear()
	_killed.clear()


## Which model a kind wears and how its lights are painted.
static func look_of(kind: StringName, id: int, stage: int) -> Array[StringName]:
	if kind == &"turret":
		if id % 2 == 0:
			return [&"bunker", &"bunker_purple" if stage == 1 else &""]
		return [&"turret", &"turret_green" if stage == 1 else &""]
	if kind == &"battery":
		return [&"battery", &"battery_purple"]
	return [kind, &""]


func _take(kind: StringName, look: Array[StringName]) -> Craft:
	var spare: Array = _spare.get(look, [])
	var craft: Craft = spare.pop_back() if not spare.is_empty() else null
	if craft == null:
		craft = Craft.new(kind, look[0], look[1])
		craft.set_meta(&"look", look)
		add_child(craft)
	craft.kind = kind
	craft.reset()
	return craft


func _put_away(craft: Craft) -> void:
	craft.visible = false
	var look: Array = craft.get_meta(&"look")
	if not _spare.has(look):
		_spare[look] = []
	_spare[look].push_back(craft)


## Builds one of each look ahead of the fight, so that nothing loads in the middle of it.
func warm_up() -> void:
	for look: Array in [[&"scout", &"scout", &""], [&"interceptor", &"interceptor", &""], [&"heavy", &"heavy", &""],
			[&"carrier", &"carrier", &""], [&"cruiser", &"cruiser", &""], [&"guardian", &"guardian", &""],
			[&"hunter", &"hunter", &""], [&"turret", &"turret", &""], [&"turret", &"turret", &"turret_green"],
			[&"turret", &"bunker", &""], [&"turret", &"bunker", &"bunker_purple"], [&"battery", &"battery", &"battery_purple"]]:
		var wear: Array[StringName] = [look[1], look[2]]
		_put_away(_take(look[0], wear))


func draw(f: ViewFrame) -> void:
	var w := f.world
	var seen := {}
	for e in w.enemies:
		seen[e.id] = true
		if not _alive.has(e.id):
			_alive[e.id] = _take(e.kind, look_of(e.kind, e.id, w.stage))
		var craft: Craft = _alive[e.id]
		if CyberWorld.is_ground_unit(e.kind):
			_draw_tank(craft, e, f)
		else:
			_draw_flyer(craft, e, f)
		if craft.rotor:
			craft.rotor.rotation.y = w.elapsed * 3.6 + e.id
		craft.flash(e.hit_flash > 0)
	for id: int in _alive.keys():
		if seen.has(id):
			continue
		var craft: Craft = _alive[id]
		_alive.erase(id)
		if _killed.has(id):
			_wreck(craft, id)
		else:
			_put_away(craft)
	_killed.clear()
	_draw_wrecks(f)


## A tank stands on the deck, down the line from the camera through where it can be hit: on the
## screen it is exactly there. From behind the ship the deck is up and it stands right there.
func _draw_tank(craft: Craft, e: CyberWorld.Enemy, f: ViewFrame) -> void:
	var there := Arena.at(e.x, e.y)
	var eye := f.camera_from
	var t := (eye.y - f.floor_y) / (eye.y - Arena.PLAY_Y + 0.37)
	var down := eye + (there - eye) * t
	var size := lerpf(t, 1.0, f.low)
	craft.position = Vector3(lerpf(down.x, there.x, f.low), f.floor_y + 0.37 * size, lerpf(down.z, there.z, f.low))
	craft.scale = Vector3.ONE * size
	var aim := atan2(f.world.player.x - e.x, f.world.player.y - e.y)
	craft.heading = lerp_angle(craft.heading, aim, Arena.ease_by(9, f.dt)) if craft.primed else aim
	craft.primed = true
	craft.gun.rotation.y = craft.heading


func _draw_flyer(craft: Craft, e: CyberWorld.Enemy, f: ViewFrame) -> void:
	var here := Vector2(e.x, e.y)
	var sideways := 0.0
	if not craft.primed:
		craft.primed = true
		craft.velocity = Vector2(e.vx, e.vy)
	elif f.dt > 0:
		var before := craft.velocity.x
		craft.velocity = craft.velocity.lerp((here - craft.last) / f.dt, Arena.ease_by(8, f.dt))
		sideways = (craft.velocity.x - before) / f.dt
	craft.last = here
	var v := craft.velocity
	var turn := 0.0
	var to_ship := atan2(f.world.player.x - e.x, f.world.player.y - e.y)
	if e.kind == &"hunter":
		# faces the ship, or its lane once it dives
		var volley := f.world.guardian != null and f.world.guardian.move == &"volley"
		turn = to_ship * 0.6 if volley else atan2(e.vx, e.vy)
	elif e.kind != &"guardian" and v.length() > 30.0:
		turn = clampf(atan2(v.x, v.y), -1.25, 1.25)
	var steer := Arena.ease_by(6, f.dt)
	craft.heading += (turn - craft.heading) * steer
	craft.roll += (clampf(-sideways * 0.0009, -0.6, 0.6) - craft.roll) * steer
	craft.position = Arena.at(e.x, e.y)
	craft.rotation = Vector3(0, craft.heading, craft.roll)
	if craft.gun:
		craft.gun.rotation.y = lerp_angle(craft.gun.rotation.y, to_ship - craft.heading, Arena.ease_by(5, f.dt))
	for jet in craft.jets:
		jet.throttle = 0.6 + minf(v.length() / 260.0, 1.0) * 0.5
		jet.burn(f.world.elapsed)


func _wreck(craft: Craft, id: int) -> void:
	if _wrecks.size() >= MAX_WRECKS:
		_put_away(_wrecks.pop_front().craft)
	var wreck := Wreck.new()
	wreck.craft = craft
	wreck.roll_spin = (1.0 if id % 2 else -1.0) * (6 + id % 5)
	wreck.yaw_spin = ((id * 7) % 3 - 1) * 2.4
	wreck.size = craft.scale.x
	wreck.height = craft.position.y
	_wrecks.push_back(wreck)


## A white flash, then a tumbling, sinking hull whose embers die as it chars, left behind by the
## deck. Tanks keel over instead of spinning.
func _draw_wrecks(f: ViewFrame) -> void:
	var drift := f.world.scroll_speed() * Arena.SCALE * f.dt
	for i in range(_wrecks.size() - 1, -1, -1):
		var wreck := _wrecks[i]
		var craft := wreck.craft
		wreck.age += f.dt
		var t := wreck.age / WRECK_TIME
		if t >= 1.0:
			_put_away(craft)
			_wrecks.remove_at(i)
			continue
		if wreck.age < 0.07:
			craft.flash(true)
		else:
			craft.burn(pow(1.0 - t, 1.5) * 1.6, minf(1.0, t * 1.8))
		for jet in craft.jets:
			jet.throttle = maxf(0.0, 1.0 - t * 2.2)
			jet.burn(f.world.elapsed)
		craft.scale = Vector3.ONE * wreck.size * (1.0 - 0.45 * t)
		if CyberWorld.is_ground_unit(craft.kind):
			craft.rotation.x = minf(0.4, t * 0.9)
			craft.position.y = wreck.height - 0.3 * t * craft.scale.x
			craft.position.z += drift
		else:
			craft.rotation.z += wreck.roll_spin * f.dt
			craft.rotation.y += wreck.yaw_spin * f.dt
			craft.position.y = wreck.height - 1.6 * t * t
			craft.position.z += drift * 0.6
