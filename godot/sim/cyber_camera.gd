class_name CyberCamera
extends RefCounted
## Cameras of the fight: from above, tilted three-quarter, chase and cockpit. Pure geometry in the
## scene's units (the arena centred on the origin, x right, z towards the bottom of the screen).

const VIEWS: Array[StringName] = [&"top", &"tilt", &"chase", &"cockpit"]
const LABELS := {&"top": "Z GÓRY", &"tilt": "3/4", &"chase": "TPP", &"cockpit": "KOKPIT"}
## The mech turns its front to each camera: a little from above, upright from behind the ship.
const STAND := {&"top": 0.26, &"tilt": 0.7, &"chase": 1.5, &"cockpit": 1.5}
## Seconds a change of view takes, and how long the name of the view stays.
const BLEND_TIME := 0.5
const LABEL_TIME := 1.5


class Pose:
	var pos := Vector3.ZERO
	var look := Vector3.ZERO
	## vertical, degrees
	var fov := 44.0
	## how far WITEK's mech stands up for this camera (radians): 0 lies in the arena, facing up
	var stand := 0.0

	func lerp_to(b: Pose, k: float) -> Pose:
		var out := Pose.new()
		out.pos = pos.lerp(b.pos, k)
		out.look = look.lerp(b.look, k)
		out.fov = lerpf(fov, b.fov, k)
		out.stand = lerpf(stand, b.stand, k)
		return out


static func next(view: StringName) -> StringName:
	return VIEWS[(VIEWS.find(view) + 1) % VIEWS.size()]


## 1 in the views from behind the ship, where the floor comes up.
static func lowness(view: StringName) -> float:
	return 1.0 if view == &"chase" or view == &"cockpit" else 0.0


## Where the camera stands for `view`, following the ship at a smoothed (ship_x, ship_z).
static func pose(view: StringName, ship_x: float, ship_z: float, aspect: float, arena_w: float, arena_d: float) -> Pose:
	var out := Pose.new()
	out.stand = STAND[view]
	# 0 on a landscape screen, 1 on an upright phone: the low views step back to show enough sideways
	var upright := clampf((1.15 - aspect) / 0.6, 0.0, 1.0)
	if view == &"chase":
		out.fov = 50.0 + 14.0 * upright
		out.pos = Vector3(ship_x * 0.94, 6.4 + 2.4 * upright, ship_z + 8.6 + 1.8 * upright)
		out.look = Vector3(ship_x * 0.97, 0.3, ship_z - 6.0)
		return out
	if view == &"cockpit":
		out.fov = 60.0 + 14.0 * upright
		out.pos = Vector3(ship_x, 2.7 + 0.5 * upright, ship_z + 2.7)
		out.look = Vector3(ship_x, 0.0, ship_z - 9.0)
		return out
	var tilt := view == &"tilt"
	out.pos = Vector3(0, 23.6, 20.0) if tilt else Vector3(0, 27.5, 7.6)
	out.look = Vector3(0, 0, 0.4) if tilt else Vector3(0, 0, 0.6)
	# A narrow screen shows only the middle of the arena: slide sideways with the ship
	var d := out.pos.distance_to(out.look)
	# tilted, the row nearest to the camera shows the least of the arena's width
	var depth := d - arena_d / 2 * (out.pos.z - out.look.z) / d if tilt else d
	var seen_half := tan(deg_to_rad(out.fov) / 2) * depth * aspect
	var reach := maxf(0.0, arena_w / 2 + 0.4 - seen_half * 0.92)
	var pan := ship_x / (arena_w / 2) * reach
	out.pos.x += pan
	out.look.x += pan
	return out


## 0..1: how close a bullet at (dx, dy) from the ship is to hitting it if both hold their course.
static func bullet_threat(dx: float, dy: float, vx: float, vy: float, reach: float, horizon := 0.8) -> float:
	var v2 := vx * vx + vy * vy
	if v2 < 1.0:
		return 0.0
	var t := -(dx * vx + dy * vy) / v2
	if t <= 0 or t > horizon or CyberWorld.dist(dx + vx * t, dy + vy * t) > reach * 1.4:
		return 0.0
	return 1.0 - t / horizon


## Which side of the ship something at (dx, dy) from it is on.
static func hit_side(dx: float, dy: float) -> StringName:
	if absf(dx) > absf(dy):
		return &"left" if dx < 0 else &"right"
	return &"front" if dy < 0 else &"back"
