class_name WalkCamera
extends Camera3D
## Follows Fagatka: from behind her (`tpp`), close to walls it comes nearer, or from above (`iso`).

const PITCH := 0.34
const PITCH_LEAST := 0.14
const PITCH_MOST := 0.92
const ZOOM_LEAST := 0.72
const ZOOM_MOST := 1.35
## Turned by hand it stays so for this long (seconds)
const BY_HAND := 1.8
## Rooms up to this many tiles across are small
const SMALL := 7
const EYES := 1.22

var behind := true
var yaw := 0.0
var pitch := PITCH
var zoom := 1.0
## What it looks at
var target := Vector3.ZERO
var _by_hand := 0.0


func _init() -> void:
	near = 0.2
	far = 90
	fov = 46


func arrive() -> void:
	yaw = 0
	pitch = PITCH
	_by_hand = 0


## A turn by mouse, thumb or stick (radians).
func turn(by_yaw: float, by_pitch: float) -> void:
	yaw = Locomotion.wrapped(yaw + by_yaw)
	pitch = clampf(pitch + by_pitch, PITCH_LEAST, PITCH_MOST)
	_by_hand = BY_HAND


func zoom_by(amount: float) -> void:
	zoom = clampf(zoom + amount, ZOOM_LEAST, ZOOM_MOST)


## Behind her again.
func recentre(her_yaw: float) -> void:
	yaw = Locomotion.wrapped(her_yaw + PI)
	pitch = PITCH
	_by_hand = 0


## `stick`: right, down. `size`: tiles of the place. `free`: (x, z) → can one stand on that tile?
## `dt` < 0 puts it there at once.
func follow(dt: float, player: Fagatka, stick: Vector2, locked: bool, size: Vector2, free: Callable) -> void:
	var small := size.x <= SMALL
	var at := player.position
	var now := dt < 0.0
	var want := (49.2 if player.running() else 46.0) if behind else 36.0
	fov = want if now else fov + (want - fov) * (1.0 - exp(-7.0 * dt))
	if not behind:
		var share := 0.52 if small else 0.24
		var goal := Vector3(lerpf(at.x, size.x / 2.0, share), 0.72, lerpf(at.z, size.y / 2.0, share) + (0.65 if locked else 0.1))
		var damp := 1.0 if now else 1.0 - exp(-6.5 * dt)
		target += (goal - target) * damp
		var off := (Vector3(-3.6, 7.2, 6.2) if small else Vector3(-4.6, 8.2, 7.0)) * zoom
		position += (target + off - position) * damp
		look_at(target)
		return
	_by_hand = maxf(0, _by_hand - maxf(0, dt))
	if not locked and _by_hand <= 0.0 and not now:
		yaw = Locomotion.camera_follows(yaw, player.loco.yaw, stick, player.speed, dt)
	var back := Vector3(sin(yaw), 0, cos(yaw))
	var dist := (2.75 if small else 3.65) * zoom
	var goal := Vector3(at.x, EYES, at.z) - back * (0.3 if small else 0.5)
	var to := at + back * dist * cos(pitch)
	var reach := Locomotion.camera_reach(Vector2(at.x, at.z), Vector2(to.x, to.z), size, func(x: int, z: int) -> bool: return not free.call(x, z), 1.08)
	to = at.lerp(to, reach)
	# Pulled close to her it comes down a little as well
	to.y = lerpf(1.42, EYES + dist * sin(pitch), reach)
	target += (goal - target) * (1.0 if now else 1.0 - exp(-10.0 * dt))
	position += (to - position) * (1.0 if now else 1.0 - exp(-9.5 * dt))
	look_at(target)
