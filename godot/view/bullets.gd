class_name BulletsView
extends Node3D
## Every shot on the screen. The player's are white-hot with a glowing trail; the enemies' are solid
## matt balls with a crisp rim and no glow, so that a dense volley stays readable: orange ones can be
## shot down, dark violet ones have to be dodged.

const MAX_MINE := 220
const MAX_ENEMY := 360
## px: a ball within this much of the ship's height looks dangerous
const NEAR_LEVEL := 34.0
const MAX_SPARKS := 180
## above the height of the fight
const BALL_Y := 0.17
const SHOT_Y := 0.13
## where the comet's head is, from the middle of its quad, in shares of its length
const HEAD := 0.32
## Balls are drawn this much bigger than their hit circle.
const BALL_SCALE := 1.2
const RIM := 0.05

## core width, height, length and colour; trail width, base length, seconds of flight, longest, colour
const MINE := {
	&"vulcan": [0.2, 0.18, 0.7, 0xffe2c2, 0.8, 0.55, 0.045, 2.2, 0xfb923c],
	&"laser": [0.13, 0.12, 1.5, 0xe0f7ff, 0.72, 0.9, 0.06, 2.8, 0x38bdf8],
	&"missile": [0.22, 0.22, 0.52, 0xdcffe8, 0.66, 0.6, 0.08, 2.1, 0x4ade80],
}
## body, rim, radius (px)
const BALLS := {
	&"enemy_orb": [0xff9d3c, 0x2a0f04, 6.5],
	&"enemy_needle": [0x3b1a63, 0xf4eaff, 5.8],
	&"boss_plasma": [0x3b1a63, 0xf4eaff, 7.1],
}


class Spark:
	var at: Vector2
	var speed: Vector2
	var life: float
	var full: float
	var size: float
	## height it was struck at, −1 for the ship's own
	var h := -1.0
	var color: Color


var _core: SpritePool
var _trail: SpritePool
var _ball: SpritePool
var _rim: SpritePool
var _floor: SpritePool
var _spark_pool: SpritePool
var _sparks: Array[Spark] = []
var _linear := {}


func _ready() -> void:
	var ball := SphereMesh.new()
	ball.radius = 0.5
	ball.height = 1.0
	ball.radial_segments = 16
	ball.rings = 8
	var quad := PlaneMesh.new()
	quad.size = Vector2.ONE
	var hot := StandardMaterial3D.new()
	hot.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	hot.vertex_color_use_as_albedo = true
	hot.disable_fog = true
	_core = _pool(ball, hot, MAX_MINE)
	_trail = _pool(quad, preload("res://materials/comet.tres"), MAX_MINE)
	_ball = _pool(ball, preload("res://materials/ball.tres"), MAX_ENEMY)
	_rim = _pool(ball, preload("res://materials/ball_rim.tres"), MAX_ENEMY)
	_floor = _pool(quad, preload("res://materials/floor_mark.tres"), MAX_ENEMY)
	_spark_pool = _pool(quad, preload("res://materials/spark.tres"), MAX_SPARKS)


func _pool(mesh: Mesh, material: Material, limit: int) -> SpritePool:
	var p := SpritePool.new(mesh, material, limit)
	add_child(p)
	return p


func _lin(hex: int) -> Color:
	if not _linear.has(hex):
		_linear[hex] = Arena.color(hex).srgb_to_linear()
	return _linear[hex]


func clear() -> void:
	_sparks.clear()


## Call after every step of the world: scatters the bursts it asked for.
func note_sparks(w: CyberWorld) -> void:
	for burst in w.sparks:
		for i in burst.count:
			var s := Spark.new()
			var angle := randf() * TAU
			s.at = Vector2(burst.x, burst.y)
			s.h = burst.h
			if s.h < 0 and w.tall() and absf(burst.x - w.boss.x) < 130 and absf(burst.y - w.boss.y) < 140:
				s.h = CyberBoss.CORE_H
			s.speed = Vector2.from_angle(angle) * randf_range(burst.speed_min, burst.speed_max)
			s.life = randf_range(0.25, 0.65)
			s.full = s.life
			s.size = burst.size * randf_range(0.65, 1.45)
			s.color = Arena.color(burst.color)
			_sparks.push_back(s)
	w.sparks.clear()
	if _sparks.size() > MAX_SPARKS:
		_sparks = _sparks.slice(_sparks.size() - MAX_SPARKS)


func draw(f: ViewFrame) -> void:
	var w := f.world
	var eye := f.camera.global_position
	for b in w.bullets:
		var x := Arena.x(b.x)
		var z := Arena.z(b.y)
		var y := f.up(b.h)
		var yaw := atan2(b.vx, b.vy)
		if b.from_player:
			var look: Array = MINE[b.kind]
			var flicker := 0.85 + 0.15 * sin(w.elapsed * 40 + b.id * 1.7) if b.kind == &"missile" else 1.0
			var length := minf(look[7], look[5] + CyberWorld.dist(b.vx, b.vy) * Arena.SCALE * look[6]) * flicker
			_core.put(Vector3(x, y + SHOT_Y, z), yaw, Vector3(look[0], look[1], look[2]), _lin(look[3]) * 1.7)
			_trail.put(Vector3(x - sin(yaw) * length * HEAD, y + SHOT_Y - 0.06, z - cos(yaw) * length * HEAD), yaw,
					Vector3(look[4], 1, length), Arena.color(look[8]) * flicker)
			continue
		var ball: Array = BALLS[b.kind]
		var needle := b.kind == &"enemy_needle"
		var d: float = 2.0 * ball[2] * Arena.SCALE * BALL_SCALE
		var width := d * 0.76 if needle else d
		var long := d * 1.6 if needle else d
		var size := 1.0
		var rim := _lin(ball[1])
		var level := w.level_with(b, NEAR_LEVEL)
		if f.rise > 0 and not level: # over or under the ship: it stands back
			rim = rim.lerp(rim * 0.35, f.rise)
		if f.low > 0:
			# a ball about to hit swells and its rim turns white; right in front of the lens it shrinks
			var threat := f.low * CyberCamera.bullet_threat(b.x - w.player.x, b.y - w.player.y, b.vx, b.vy, b.radius + CyberWorld.PLAYER_HITBOX) * (1.0 if level else 0.0)
			var near := smoothstep(1.2, 3.4, eye.distance_to(Vector3(x, y + BALL_Y, z)))
			size = (1.0 + 0.45 * threat) * lerpf(1.0, near, f.low)
			rim = rim.lerp(Color.WHITE, threat)
		var inside := f.rise > 0 and absf(b.x - w.boss.x) < 85 and b.y < w.boss.y + CyberBoss.STAND_DY + 15 and b.y > w.boss.y
		if (f.low > 0 or f.rise > 0) and not inside: # (not over the feet of the mech that fires it)
			_floor.put(Vector3(x, f.floor_y + 0.03, z), 0.0, Vector3.ONE * (width + 2 * RIM), _lin(ball[0] if b.kind == &"enemy_orb" else ball[1]))
		_ball.put(Vector3(x, y + BALL_Y, z), yaw, Vector3(width, width, long) * size, _lin(ball[0]))
		_rim.put(Vector3(x, y + BALL_Y, z), yaw, Vector3(width + 2 * RIM, width + 2 * RIM, long + 2 * RIM) * size, rim)
	_floor.visible = f.low > 0 or f.rise > 0
	for i in range(_sparks.size() - 1, -1, -1):
		var s := _sparks[i]
		s.life -= f.dt
		if s.life <= 0:
			_sparks.remove_at(i)
			continue
		s.at += s.speed * f.dt
		s.speed *= pow(0.94, f.dt * 60.0)
		var left := s.life / s.full
		var k := s.size / 3.2
		var speed := s.speed.length()
		var yaw := atan2(s.speed.x, s.speed.y)
		var length := (0.16 + speed * Arena.SCALE * 0.045) * k * (0.5 + 0.5 * left)
		var at := Arena.at(s.at.x, s.at.y, f.up(s.h if s.h >= 0 else w.player.h) + 0.35 + (1.0 - left) * 0.6)
		at -= Vector3(sin(yaw), 0, cos(yaw)) * length * HEAD
		_spark_pool.put(at, yaw, Vector3(0.22 * k, 1, length), s.color * (0.35 + 0.65 * left))
	for p: SpritePool in [_core, _trail, _ball, _rim, _floor, _spark_pool]:
		p.commit()
