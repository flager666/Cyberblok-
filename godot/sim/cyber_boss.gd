class_name CyberBoss
extends RefCounted
## WITEK-OMEGA: a battleship in phase 1 that takes itself apart at 2/3 HP and fights on as a mech
## (phase 2), faster below 1/3 HP (phase 3).

const MAX_HP := 22000.0
const TURRET_HP := 2600.0
const PHASE2_FRACTION := 2.0 / 3.0
const PHASE3_FRACTION := 1.0 / 3.0
const TRANSFORM_TIME := 5.0
## Mech dash lanes: how far from the arena's sides it stops.
const DASH_MARGIN := 110.0
const HOVER_OFFSET := 40.0
## The heavy cannon swings about its breech on the mech's shoulder; the muzzle is a barrel away.
const CANNON_PIVOT_X := -21.0
const CANNON_PIVOT_Y := -82.0
const CANNON_BARREL := 85.0
const BEAM_HALF_WIDTH := 22.0
const BEAM_LENGTH := 1400.0
const ADVANCE_DEPTH := 150.0
const LEAP_DROP := 60.0
const LEAP_SPLASH := 100.0
const RETREAT_TIME := 0.6
const LAND_TIME := 0.35
## body box that hurts the player on contact
const CONTACT_HALF_WIDTH := 84.0
const CONTACT_HALF_HEIGHT := 100.0
const FOOT_X := 31.0
const FOOT_Y := 93.0
const ARMOR_SPARK_COLOR := 0xcbd5e1
## The battleship is drawn this far (px) down the screen from the boss centre.
const SHIP_MODEL_SHIFT := 30.0
const SHIP_ARMOR_RX := 112.0
const SHIP_ARMOR_RY := 124.0
const SHIP_ARMOR_DY := SHIP_MODEL_SHIFT + 2.0
const MECH_ARMOR_HALF_WIDTH := 88.0
const MECH_ARMOR_HALF_HEIGHT := 102.0
const MECH_ARMOR_DY := 14.0

## The standing mech where heights count: how far down the screen of (x, y) it stands and how thick
## it is, then its parts: [top above the deck, half-width, share of the damage].
const STAND_DY := 65.0
const STAND_HALF_DEPTH := 40.0
const LEGS := [74.0, 54.0, 0.4]
const TORSO := [150.0, 70.0, 1.0]
const HEAD := [190.0, 32.0, 1.5]
const CORE_H := 128.0
const HEAD_H := 168.0
## the shoulder cannon up there only sparks
const CANNON_SIDE := [-58.0, -7.0, 212.0]
const CANNON_H := 180.0
## how high the top of a leap is
const LEAP_RISE := 115.0
## orbs of a footfall, and the share of a landing's ring, next to the wave
const STOMP_ORBS := 3
const LANDING_RING := 0.67


class Turret:
	## −1 left, 1 right on screen
	var side: float
	var offset_x: float
	var offset_y := 10.0
	var hp := TURRET_HP
	var max_hp := TURRET_HP
	var destroyed := false
	var fire_cooldown: float
	var hit_flash := 0.0

	func _init(on_side: float, cooldown: float) -> void:
		side = on_side
		offset_x = 128.0 * on_side
		fire_cooldown = cooldown


## The red aim line and the beam of the heavy cannon.
class CannonLine:
	var state: StringName
	var x0: float
	var y0: float
	var dx: float
	var dy: float
	## height where it starts, and how it changes along the way
	var h0 := 0.0
	var slope := 0.0
	var length := BEAM_LENGTH
	var half_width := BEAM_HALF_WIDTH
	var progress: float


var active := false
var entering := false
var destroyed := false
## the field's width, from the world
var field := CyberWorld.WIDTH
var x := CyberWorld.WIDTH / 2
var y := -140.0
var target_y := 165.0
var vx := 105.0
var vy := 0.0
var hp := MAX_HP
var max_hp := MAX_HP
var phase := 1
var phase_time := 0.0
var pattern_index := 0
var hit_flash := 0.0
var attack_timer := 1.1
var sub_burst_timer := 0.0
var sub_burst_count := 0
var spiral_angle := 0.0
var feint_timer := 2.0
## ship, transforming or mech
var form := &"ship"
var transform_timer := 0.0
## none, windup or dash
var dash_state := &"none"
var dash_timer := 0.0
var dash_cooldown := 1.5
var dash_from_x := CyberWorld.WIDTH / 2
var dash_to_x := CyberWorld.WIDTH / 2
var dash_chain_left := 0
var dash_count := 0
## idle, tracking, locked or firing
var cannon_state := &"idle"
var cannon_timer := 0.0
var cannon_cooldown := 3.0
var cannon_aim_x := CyberWorld.WIDTH / 2
var cannon_aim_y := 600.0
var cannon_aim_h := CyberWorld.CRUISE
## none, advance, retreat, leap_crouch, leap_air or leap_land
var maneuver := &"none"
var maneuver_timer := 0.0
var maneuver_from_x := CyberWorld.WIDTH / 2
var maneuver_from_y := 0.0
var maneuver_to_x := CyberWorld.WIDTH / 2
var maneuver_to_y := 0.0
var step_index := 0
var move_cycle := 0
var left_turret := Turret.new(-1.0, 1.1)
var right_turret := Turret.new(1.0, 1.4)
var explosion_timer := 0.0


# --- Entry and phases ---------------------------------------------------------------------------

func place(at: float) -> void:
	x = at
	dash_from_x = at
	dash_to_x = at
	cannon_aim_x = at
	maneuver_from_x = at
	maneuver_to_x = at


func spawn(w: CyberWorld) -> void:
	w.hazards.clear()
	w.intro = 0.0
	w.stage = 3
	w.boss = CyberBoss.new()
	w.boss.place(w.width / 2)
	w.boss.field = w.width
	w.boss._enter(w)


func _enter(w: CyberWorld) -> void:
	max_hp = CyberWorld.jround(max_hp * w.hp_scale())
	hp = max_hp
	for t: Turret in [left_turret, right_turret]:
		t.max_hp = CyberWorld.jround(t.max_hp * w.hp_scale())
		t.hp = t.max_hp
	active = true
	entering = true
	w.sounds.push_back(&"warning")
	w.record_checkpoint(CyberWorld.BOSS)


## Straight into the mech form at `fraction` of its HP (developer shortcut and tests).
func set_mech_phase(n: int, fraction: float) -> void:
	phase = n
	form = &"mech"
	transform_timer = 0.0
	hp = CyberWorld.jround(max_hp * fraction)
	for t: Turret in [left_turret, right_turret]:
		t.destroyed = true
		t.hp = 0.0
	phase_time = 0.0
	pattern_index = 0
	sub_burst_count = 0
	_reset_moves()
	dash_cooldown = 1.2
	cannon_state = &"idle"
	cannon_cooldown = 2.2 if n == 3 else 2.8
	attack_timer = 1.0


func _reset_moves() -> void:
	dash_state = &"none"
	dash_chain_left = 0
	maneuver = &"none"
	maneuver_timer = 0.0
	step_index = 0
	move_cycle = 0


## Phase 1 → 2: the battleship stops, sheds its wing cannons and unfolds into a mech.
func _start_transform(w: CyberWorld) -> void:
	phase = 2
	form = &"transforming"
	transform_timer = TRANSFORM_TIME
	phase_time = 0.0
	pattern_index = 0
	sub_burst_count = 0
	attack_timer = 1.2
	hp = minf(hp, CyberWorld.jround(max_hp * PHASE2_FRACTION))
	for t: Turret in [left_turret, right_turret]:
		if not t.destroyed:
			t.hp = 0.0
			_check_turret(w, t)
	w.shake(0.5)
	w.sounds.push_back(&"transform")
	w.add_sparks(x, y, 30, 0xe879f9, 80, 280, 4.2)
	# The camera closes in on the boss for the show: nothing may hit the ship off screen meanwhile
	for b in w.bullets:
		if not b.from_player:
			w.add_sparks(b.x, b.y, 2, 0xe879f9, 30, 90, 1.6)
	w.clear_enemy_bullets()
	w.player.invuln_timer = maxf(w.player.invuln_timer, TRANSFORM_TIME + 0.5)
	_reset_moves()


func _check_turret(w: CyberWorld, t: Turret) -> void:
	if t.destroyed or t.hp > 0:
		return
	t.destroyed = true
	t.hp = 0.0
	w.add_score(2500)
	w.shake(0.45)
	w.hitstop = 0.05
	w.sounds.push_back(&"big_explosion")
	var tx := x + t.offset_x
	var ty := y + t.offset_y
	w.add_fx(&"big_explosion", tx, ty)
	w.add_sparks(tx, ty, 32, 0xf97316, 80, 300, 4.6)
	w.add_sparks(tx, ty, 16, 0x38bdf8, 50, 190, 3.2)


func damage_core(w: CyberWorld, amount: float) -> void:
	if not active or destroyed or form == &"transforming":
		return
	# Slightly armoured while both turrets are still up
	var armoured := form == &"ship" and not left_turret.destroyed and not right_turret.destroyed
	hp = maxf(0.0, hp - amount * (0.8 if armoured else 1.0))
	hit_flash = 0.08
	var frac := hp / max_hp
	if phase == 1 and frac <= PHASE2_FRACTION:
		_start_transform(w)
		return
	if phase == 2 and frac <= PHASE3_FRACTION:
		phase = 3
		phase_time = 0.0
		pattern_index = 0
		sub_burst_count = 0
		attack_timer = 0.6
		dash_cooldown = minf(dash_cooldown, 0.8)
		move_cycle = 0
		w.shake(0.5)
		w.sounds.push_back(&"warning")
		w.add_sparks(x, y, 28, 0xef4444, 80, 260, 4.2)
	if hp <= 0:
		destroyed = true
		cannon_state = &"idle"
		dash_state = &"none"
		explosion_timer = 0.0
		w.add_score(15000)
		for b in w.bullets:
			if not b.from_player:
				b.life = -1.0
		w.enemies.clear()
		w.waves.clear()
		w.frozen_climax = true
		w.climax_timer = 0.0
		w.trauma = 0.85
		w.sounds.push_back(&"big_explosion")
		w.add_fx(&"big_explosion", x, y)
		w.add_sparks(x, y, 60, 0xf97316, 100, 380, 5.5)
		w.add_sparks(x, y, 35, 0x38bdf8, 80, 300, 4.2)


## The bomb hurts the turrets and the core, and cancels a charging heavy cannon.
func take_bomb(w: CyberWorld) -> void:
	if not active or destroyed or entering:
		return
	for t: Turret in [left_turret, right_turret]:
		if not t.destroyed:
			t.hp -= t.max_hp * 0.3
			t.hit_flash = 0.2
			_check_turret(w, t)
	if cannon_state == &"tracking" or cannon_state == &"locked":
		cannon_state = &"idle"
		cannon_cooldown = 2.0
	damage_core(w, max_hp * 0.025)


## True when the shot is spent on the turrets, the core or the plating.
func take_shot(w: CyberWorld, b: CyberWorld.Bullet) -> bool:
	if not active or destroyed or entering:
		return false
	if form == &"ship":
		for t: Turret in [left_turret, right_turret]:
			if t.destroyed or CyberWorld.dist(b.x - x - t.offset_x, b.y - y - t.offset_y) >= 38.0 + b.radius:
				continue
			t.hp -= b.damage
			t.hit_flash = 0.08
			w.add_fx(&"hit", b.x, b.y, CyberWorld.impact_color(b.kind))
			w.add_sparks(b.x, b.y, 5, 0xfb923c, 50, 140, 2.2)
			_check_turret(w, t)
			return true
	if w.tall():
		return _take_shot_standing(w, b)
	var core := 62.0 if form == &"ship" else 70.0
	var armor := is_armor_hit(b.x, b.y, b.radius)
	# A shot striking the plating straight below the core would reach the core next frame anyway
	var front := armor and b.y > y and absf(b.x - x) < core + b.radius
	if front or CyberWorld.dist(b.x - x, b.y - y) < core + b.radius:
		damage_core(w, b.damage)
		w.add_fx(&"hit", b.x, b.y, CyberWorld.impact_color(b.kind))
		w.add_sparks(b.x, b.y, 5, 0xe2e8f0 if form == &"transforming" else 0x38bdf8, 50, 140, 2.2)
		return true
	if armor:
		# Plating outside the core: the shot sparks off without damage
		w.add_fx(&"hit", b.x, b.y, ARMOR_SPARK_COLOR)
		w.add_sparks(b.x, b.y, 3, 0xcbd5e1, 40, 120, 1.8)
	return armor


## Height of the core in the chest, for homing missiles.
func core_height() -> float:
	return CORE_H + leap_height() * LEAP_RISE


## Where heights count a shot meets the standing mech: its head, its body, its legs or nothing.
func _take_shot_standing(w: CyberWorld, b: CyberWorld.Bullet) -> bool:
	if absf(b.y - y - STAND_DY) >= STAND_HALF_DEPTH + b.radius:
		return false
	var h := b.h - leap_height() * LEAP_RISE
	var side := b.x - x
	for part: Array in [LEGS, TORSO, HEAD]:
		if h > part[0]:
			continue
		if absf(side) >= part[1] + b.radius:
			break
		damage_core(w, b.damage * part[2])
		if part == HEAD:
			w.add_fx(&"hit", b.x, b.y, 0xfff3b0, b.h)
			w.add_sparks(b.x, b.y, 8, 0xfde047, 70, 190, 2.6, b.h)
		elif part == LEGS:
			w.add_fx(&"hit", b.x, b.y, ARMOR_SPARK_COLOR, b.h)
			w.add_sparks(b.x, b.y, 3, 0xcbd5e1, 40, 120, 1.8, b.h)
		else:
			w.add_fx(&"hit", b.x, b.y, CyberWorld.impact_color(b.kind), b.h)
			w.add_sparks(b.x, b.y, 5, 0xe2e8f0 if form == &"transforming" else 0x38bdf8, 50, 140, 2.2, b.h)
		return true
	if h > TORSO[0] and h < CANNON_SIDE[2] and side > CANNON_SIDE[0] - b.radius and side < CANNON_SIDE[1] + b.radius:
		w.add_fx(&"hit", b.x, b.y, ARMOR_SPARK_COLOR, b.h)
		w.add_sparks(b.x, b.y, 3, 0xcbd5e1, 40, 120, 1.8, b.h)
		return true
	return false


## True when a shot touches the plating: the part of the model outside the core and the cannons.
func is_armor_hit(px: float, py: float, r: float) -> bool:
	if form == &"transforming":
		return false
	if form == &"ship":
		var nx := (px - x) / (SHIP_ARMOR_RX + r)
		var ny := (py - (y + SHIP_ARMOR_DY)) / (SHIP_ARMOR_RY + r)
		return nx * nx + ny * ny <= 1.0
	return absf(px - x) < MECH_ARMOR_HALF_WIDTH + r and absf(py - (y + MECH_ARMOR_DY)) < MECH_ARMOR_HALF_HEIGHT + r


# --- The heavy cannon ---------------------------------------------------------------------------

## The aim line or beam, or null while the cannon is idle. It leaves the end of the barrel.
func cannon_line(standing := false) -> CannonLine:
	if not active or destroyed or form != &"mech" or cannon_state == &"idle":
		return null
	var px := x + CANNON_PIVOT_X
	var py := y + (STAND_DY if standing else CANNON_PIVOT_Y)
	var dx := cannon_aim_x - px
	var dy := cannon_aim_y - py
	var d := CyberWorld.dist(dx, dy)
	if d < 1e-3:
		dx = 0.0
		dy = 1.0
	else:
		dx /= d
		dy /= d
	var line := CannonLine.new()
	line.state = cannon_state
	line.x0 = px + dx * CANNON_BARREL
	line.y0 = py + dy * CANNON_BARREL
	line.dx = dx
	line.dy = dy
	if standing:
		line.h0 = CANNON_H
		line.slope = (cannon_aim_h - CANNON_H) / maxf(60.0, d - CANNON_BARREL)
		if line.slope < 0: # it ends in the deck
			line.length = minf(line.length, CANNON_H / -line.slope)
	var t := CyberData.mech(phase)
	var total: float = t.cannonFire
	if cannon_state == &"tracking":
		total = t.cannonTrack
	elif cannon_state == &"locked":
		total = t.cannonLock
	line.progress = clampf(1.0 - cannon_timer / total, 0.0, 1.0)
	return line


static func in_beam(line: CannonLine, px: float, py: float, pad := 0.0, h := -1.0) -> bool:
	var rx := px - line.x0
	var ry := py - line.y0
	var along := rx * line.dx + ry * line.dy
	if h >= 0:
		var off := (h - line.h0 - line.slope * along) / sqrt(1.0 + line.slope * line.slope)
		return along >= 0 and along <= line.length + line.half_width and CyberWorld.dist(rx * line.dy - ry * line.dx, off) <= line.half_width + pad
	return along >= 0 and along <= line.length and absf(rx * line.dy - ry * line.dx) <= line.half_width + pad


## 0 on the deck, rising to 1 at the top of a leap.
func leap_height() -> float:
	if maneuver != &"leap_air":
		return 0.0
	return sin(clampf(1.0 - maneuver_timer / CyberData.mech(phase).leapAir, 0.0, 1.0) * PI)


func telegraphs(out: Array[CyberWorld.Telegraph]) -> void:
	if not active or destroyed or entering:
		return
	if form == &"ship":
		for t: Turret in [left_turret, right_turret]:
			if not t.destroyed and t.fire_cooldown <= CyberWorld.TELEGRAPH_TIME:
				out.push_back(CyberWorld.muzzle(x + t.offset_x, y + t.offset_y + 14.0, t.fire_cooldown, 1.0, &"orb"))
		if sub_burst_count == 0 and attack_timer <= CyberWorld.TELEGRAPH_TIME:
			if pattern_index % 2 == 0:
				out.push_back(CyberWorld.muzzle(x, y + 42.0, attack_timer, 1.7, &"plasma"))
			else:
				# The whole row of emitters lights up (the gap is chosen when it fires)
				for c in curtain_cols():
					out.push_back(CyberWorld.muzzle(_curtain_x(c), y + 46.0, attack_timer, 0.75, &"plasma"))
		return
	if form != &"mech":
		return
	var tuning := CyberData.mech(phase)
	var tg := CyberWorld.Telegraph.new()
	if dash_state == &"windup":
		tg.kind = &"lane"
		tg.x = x
		tg.y = y
		tg.x2 = dash_to_x
		tg.half_width = CONTACT_HALF_WIDTH
		tg.half_height = CONTACT_HALF_HEIGHT
		tg.progress = 1.0 - maxf(0.0, dash_timer) / tuning.dashWindup
		out.push_back(tg)
	elif maneuver == &"leap_crouch" or maneuver == &"leap_air":
		# the marker shrinks onto the landing spot over the whole crouch and flight
		var left: float = maneuver_timer + (tuning.leapAir if maneuver == &"leap_crouch" else 0.0)
		tg.kind = &"landing"
		tg.x = maneuver_to_x
		tg.y = maneuver_to_y
		tg.size = LEAP_SPLASH
		tg.progress = clampf(1.0 - left / (tuning.leapCrouch + tuning.leapAir), 0.0, 1.0)
		out.push_back(tg)


## Columns of the ship's curtain: a wider field has more of them, about as far apart.
func curtain_cols() -> int:
	return roundi((field - 190.0) / (CyberWorld.WIDTH - 190.0) * 9.0) + 1


func _curtain_x(col: int) -> float:
	return 95.0 + (col / (curtain_cols() - 1.0)) * (field - 190.0)


# --- One step -----------------------------------------------------------------------------------

func step(w: CyberWorld, dt: float) -> void:
	if not active or destroyed:
		return
	if entering:
		y += 105.0 * dt
		if y >= target_y:
			y = target_y
			entering = false
		return
	phase_time += dt
	match form:
		&"ship": _step_ship(w, dt)
		&"transforming": _step_transform(w, dt)
		_: _step_mech(w, dt)


## The chain of explosions after the last hit; 2.2 s later the flight is over.
func step_climax(w: CyberWorld, dt: float) -> void:
	w.climax_timer += dt
	explosion_timer += dt
	if explosion_timer >= 0.22 and w.climax_timer < 2.0:
		explosion_timer = 0.0
		# (only the look: scattered by a fixed pattern, not by chance)
		var k := w.climax_timer * 97.0
		var ox := (fposmod(sin(k) * 43758.5453, 1.0) - 0.5) * 260.0
		var oy := (fposmod(sin(k + 1.0) * 24634.6345, 1.0) - 0.5) * 110.0
		w.add_sparks(x + ox, y + oy, 22, 0xf97316, 70, 280, 4.8)
		w.add_fx(&"explosion", x + ox, y + oy)
		w.sounds.push_back(&"explosion")
		w.shake(0.25)
	if w.climax_timer >= 2.2:
		w.climax_reported = true


func _step_ship(w: CyberWorld, dt: float) -> void:
	var pl := w.player
	# A pendulum with sudden braking feints and a vertical surge
	feint_timer -= dt
	if feint_timer <= 0:
		var toward := 1.0 if pl.x >= x else -1.0
		vx = (1.0 if pattern_index % 2 == 0 else -1.0) * toward * (115.0 + (pattern_index % 3) * 24.0)
		feint_timer = 1.5 + (pattern_index % 3) * 0.4
	var surge := 1.0 + 0.48 * sin(phase_time * 3.1)
	x += vx * surge * dt
	var desired_y := target_y + sin(phase_time * 2.3) * 24.0
	vy = (desired_y - y) * 4.5
	y += vy * dt
	if x > w.width - 175.0:
		x = w.width - 175.0
		vx = -absf(vx)
	elif x < 175.0:
		x = 175.0
		vx = absf(vx)

	# Wing cannons lead the ship a little
	for t: Turret in [left_turret, right_turret]:
		if t.destroyed:
			continue
		t.fire_cooldown = w.cool_down(t.fire_cooldown, dt)
		if t.fire_cooldown <= 0:
			var tx := x + t.offset_x
			var ty := y + t.offset_y
			var aim_x := maxf(40.0, minf(w.width - 40.0, pl.x + pl.vx * 0.3))
			var a := atan2(pl.y + pl.vy * 0.2 - ty, aim_x - tx)
			for spread: float in [-0.14, 0.0, 0.14]:
				w.push_enemy_bullet(tx, ty + 14.0, a + spread, 250.0, &"enemy_orb", 6.5, 4.5)
			t.fire_cooldown = 1.6 * CyberWorld.ORB_PACE

	if sub_burst_count > 0:
		sub_burst_timer -= dt
		if sub_burst_timer <= 0:
			sub_burst_count -= 1
			sub_burst_timer = 0.22
			var spokes := 6 if sub_burst_count % 2 == 0 else 5
			var aim := atan2(pl.y - (y + 40.0), pl.x - x)
			for s in spokes:
				w.push_enemy_bullet(x, y + 42.0, aim + (s - (spokes - 1) / 2.0) * 0.21, 230.0, &"boss_plasma", 7.0)

	attack_timer = w.cool_down(attack_timer, dt)
	if attack_timer <= 0:
		pattern_index += 1
		if (pattern_index - 1) % 2 == 0:
			sub_burst_count = 3
			sub_burst_timer = 0.01
			attack_timer = 1.75
		else:
			# A curtain with a two-column gap away from the player's column
			var col := floori((pl.x - 90.0) / (w.width - 180.0) * curtain_cols())
			var gap := (col + 4) % 8 + 1
			if field > CyberWorld.WIDTH: # as far away, on the side that has the room
				gap = col + 5 if col + 5 <= curtain_cols() - 3 else col - 5
			for c in curtain_cols():
				if c == gap or c == gap + 1:
					continue
				var bx := _curtain_x(c)
				w.push_enemy_bullet_v(bx, y + 46.0, (bx - x) * 0.18, 225.0 * w.bullet_speed_scale(), &"boss_plasma", 7.2, 4.8)
			attack_timer = 1.5

	if absf(pl.x - x) < 130.0 and absf(pl.y - y) < 58.0:
		w.damage_player()


func _step_transform(w: CyberWorld, dt: float) -> void:
	transform_timer -= dt
	vx = (w.width / 2 - x) * 3.2
	x += vx * dt
	vy = (target_y - y) * 3.2
	y += vy * dt
	explosion_timer += dt
	if explosion_timer >= 0.3:
		explosion_timer = 0.0
		w.add_sparks(x + sin(transform_timer * 91.0) * 80.0, y + cos(transform_timer * 57.0) * 30.0, 10, 0xe879f9, 60, 200, 3.4)
	if transform_timer <= 0:
		transform_timer = 0.0
		form = &"mech"
		phase_time = 0.0
		_reset_moves()
		dash_cooldown = 1.2
		cannon_state = &"idle"
		cannon_cooldown = 2.8
		attack_timer = 1.4
		w.shake(0.4)
		w.add_sparks(x, y, 34, 0xf97316, 90, 320, 4.6)


func _level(w: CyberWorld, from: float, to: float) -> void:
	w.shot_from = from
	w.shot_to = to


func _ring(w: CyberWorld, count: int, two_speeds: bool) -> void:
	spiral_angle += 0.37
	_level(w, CORE_H, w.player.h)
	for s in count:
		var fast := two_speeds and s % 2 == 1
		# where heights count every other one goes for the head's level: a way through opens in between
		w.shot_to = HEAD_H if s % 2 == 1 else w.player.h
		w.push_enemy_bullet(x, y + 30.0, spiral_angle + (float(s) / count) * PI * 2.0, 270.0 if fast else 200.0,
			&"enemy_needle" if fast else &"boss_plasma", 5.8 if fast else 7.2)
	w.add_sparks(x, y + 30.0, 16, 0xf97316, 80, 240, 3.6)


func _step_mech(w: CyberWorld, dt: float) -> void:
	var pl := w.player
	var fury := phase == 3
	var t := CyberData.mech(phase)
	var hover_y := target_y + HOVER_OFFSET

	if dash_state == &"none" and maneuver != &"none":
		_step_maneuver(w, dt, t, fury, hover_y)
	elif dash_state == &"none":
		_step_hover(w, dt, t, fury, hover_y)
	elif dash_state == &"windup":
		dash_timer -= dt
		vx = 0.0
		vy = (target_y + HOVER_OFFSET - 14.0 - y) * 8.0
		y += vy * dt
		if dash_timer <= 0:
			dash_state = &"dash"
			dash_timer = dash_time(t)
			dash_from_x = x
			w.sounds.push_back(&"dash")
			w.shake(0.18)
	else:
		dash_timer -= dt
		var next_x := dash_from_x + (dash_to_x - dash_from_x) * _ease(1.0 - maxf(0.0, dash_timer) / dash_time(t))
		vx = (next_x - x) / maxf(dt, 1e-4)
		x = next_x
		vy = (target_y + HOVER_OFFSET - y) * 6.0
		y += vy * dt
		if dash_timer <= 0:
			x = dash_to_x
			vx = 0.0
			dash_state = &"none"
			dash_count += 1
			dash_chain_left = maxi(0, dash_chain_left - 1)
			_ring(w, int(t.ringCount), fury)
			dash_cooldown = 0.0 if dash_chain_left > 0 else t.dashCooldown

	_step_cannon(w, dt, t, fury)

	# Light attacks between dashes: aimed needles (phase 2), spinning spirals (phase 3)
	if sub_burst_count > 0:
		sub_burst_timer -= dt
		if sub_burst_timer <= 0:
			sub_burst_count -= 1
			sub_burst_timer = 0.15
			spiral_angle += 0.48
			var needles := sub_burst_count % 2 == 1
			_level(w, CORE_H, w.player.h)
			for s in 8:
				w.shot_to = HEAD_H if s % 2 == 1 else pl.h
				w.push_enemy_bullet(x, y + 36.0, spiral_angle + (s / 8.0) * PI * 2.0, 275.0 if needles else 225.0,
					&"enemy_needle" if needles else &"boss_plasma", 5.8 if needles else 7.2)
	attack_timer = w.cool_down(attack_timer, dt)
	# the march and the leap are attacks of their own: no needles on top of them
	if attack_timer <= 0 and dash_state == &"none" and maneuver == &"none" and cannon_state != &"firing":
		if fury:
			sub_burst_count = 4
			sub_burst_timer = 0.01
			attack_timer = 1.6
		else:
			_level(w, CORE_H, pl.h)
			var aim := atan2(pl.y - (y + 36.0), pl.x - x)
			for spread: float in [-0.16, 0.0, 0.16]:
				w.push_enemy_bullet(x, y + 36.0, aim + spread, 285.0, &"enemy_needle", 5.8, 4.5)
			attack_timer = 1.5

	if maneuver != &"leap_air" and absf(pl.x - x) < CONTACT_HALF_WIDTH and absf(pl.y - y) < CONTACT_HALF_HEIGHT:
		w.damage_player()


static func _ease(k: float) -> float:
	k = clampf(k, 0.0, 1.0)
	return 2.0 * k * k if k < 0.5 else 1.0 - (-2.0 * k + 2.0) * (-2.0 * k + 2.0) / 2.0


## Charges at the same speed however far the other side is.
func dash_time(t: Dictionary) -> float:
	return t.dashTime * (field - 2 * DASH_MARGIN) / (CyberWorld.WIDTH - 2 * DASH_MARGIN)


func _lane(v: float) -> float:
	return maxf(DASH_MARGIN, minf(field - DASH_MARGIN, v))


func _step_hover(w: CyberWorld, dt: float, t: Dictionary, fury: bool, hover_y: float) -> void:
	vx = sin(phase_time * (1.6 if fury else 0.9)) * (85.0 if fury else 55.0)
	x = _lane(x + vx * dt)
	# walked back at a stepping pace after a march or a leap rather than slid
	vy = maxf(-110.0, minf(110.0, (hover_y + sin(phase_time * 0.8) * 10.0 - y) * 4.2))
	y += vy * dt
	dash_cooldown = w.cool_down(dash_cooldown, dt)
	var chaining := dash_chain_left > 0
	if cannon_state != &"idle" or (dash_cooldown > 0 and not chaining):
		return
	var order: Array = CyberData.MECH_MOVES[3 if fury else 2]
	var move: String = "dash" if chaining else order[move_cycle % order.size()]
	if not chaining:
		move_cycle += 1
	if move == "advance":
		maneuver = &"advance"
		maneuver_timer = t.steps * t.stepInterval
		maneuver_from_x = x
		maneuver_from_y = y
		maneuver_to_y = hover_y + ADVANCE_DEPTH
		step_index = 0
	elif move == "leap":
		maneuver = &"leap_crouch"
		maneuver_timer = t.leapCrouch
		maneuver_to_x = _lane(w.player.x)
		maneuver_to_y = hover_y + LEAP_DROP
	else:
		if not chaining:
			dash_chain_left = 2 + dash_count % 2 if fury else 1
		dash_state = &"windup"
		dash_timer = t.dashWindup
		dash_from_x = x
		dash_to_x = w.width - DASH_MARGIN if x < w.width / 2 else DASH_MARGIN


## Track → lock → one-shot beam.
func _step_cannon(w: CyberWorld, dt: float, t: Dictionary, fury: bool) -> void:
	var pl := w.player
	match cannon_state:
		&"idle":
			cannon_cooldown = w.cool_down(cannon_cooldown, dt)
			if cannon_cooldown <= 0 and dash_state == &"none" and dash_chain_left == 0 and maneuver == &"none":
				cannon_state = &"tracking"
				cannon_timer = t.cannonTrack
				cannon_aim_x = pl.x
				cannon_aim_y = pl.y
				cannon_aim_h = pl.h
				w.sounds.push_back(&"cannon_charge")
		&"tracking":
			# The line follows the player with a slight lag
			var follow := minf(1.0, dt * (7.0 if fury else 5.0))
			cannon_aim_x += (pl.x - cannon_aim_x) * follow
			cannon_aim_y += (pl.y - cannon_aim_y) * follow
			cannon_aim_h += (pl.h - cannon_aim_h) * follow
			cannon_timer -= dt
			if cannon_timer <= 0:
				cannon_state = &"locked"
				cannon_timer = t.cannonLock
				w.sounds.push_back(&"warning")
		&"locked":
			cannon_timer -= dt
			if cannon_timer <= 0:
				cannon_state = &"firing"
				cannon_timer = t.cannonFire
				w.shake(0.55)
				w.sounds.push_back(&"cannon_fire")
				var line := cannon_line(w.tall())
				w.add_sparks(line.x0, line.y0, 22, 0xef4444, 90, 300, 4.4)
		_:
			if in_beam(cannon_line(w.tall()), pl.x, pl.y, CyberWorld.PLAYER_HITBOX, pl.h if w.tall() else -1.0):
				w.destroy_player_ship()
			cannon_timer -= dt
			if cannon_timer <= 0:
				cannon_state = &"idle"
				cannon_cooldown = t.cannonCooldown


## One footfall of the march: the deck shakes and slow orbs fan out at the player.
func _stomp(w: CyberWorld, t: Dictionary) -> void:
	var fx := x + (-FOOT_X if step_index % 2 == 0 else FOOT_X)
	var fy := y + FOOT_Y
	step_index += 1
	w.shake(0.14)
	w.sounds.push_back(&"stomp")
	w.add_fx(&"stomp", fx, fy)
	w.add_sparks(fx, fy, 8, 0xfb923c, 40, 150, 2.6)
	var aim := atan2(w.player.y - fy, w.player.x - fx)
	var n := int(t.stompBullets)
	if w.tall():
		w.push_wave(fx, fy)
		_level(w, 20.0, w.player.h)
		n = STOMP_ORBS
	for s in n:
		w.push_enemy_bullet(fx, fy, aim + (s / (n - 1.0) - 0.5) * 1.1, 165.0, &"enemy_orb", 6.5, 5.5)


## The march (with its jet back up), and the crouch → leap → landing.
func _step_maneuver(w: CyberWorld, dt: float, t: Dictionary, fury: bool, hover_y: float) -> void:
	var pl := w.player
	maneuver_timer -= dt
	var done := maneuver_timer <= 0
	match maneuver:
		&"advance":
			var steps := int(t.steps)
			var k := minf(1.0, 1.0 - maxf(0.0, maneuver_timer) / (t.steps * t.stepInterval))
			# closes in on the player's column while marching down the screen
			vx = maxf(-70.0, minf(70.0, (pl.x - x) * 0.9))
			x = _lane(x + vx * dt)
			_move_y(maneuver_from_y + (maneuver_to_y - maneuver_from_y) * k, dt)
			while step_index < steps and k >= (step_index + 1.0) / steps - 1e-6:
				_stomp(w, t)
			if done:
				maneuver = &"retreat"
				maneuver_timer = RETREAT_TIME
				maneuver_from_y = y
				maneuver_to_y = hover_y
		&"retreat":
			var k := minf(1.0, 1.0 - maxf(0.0, maneuver_timer) / RETREAT_TIME)
			vx = 0.0
			_move_y(maneuver_from_y + (maneuver_to_y - maneuver_from_y) * (1.0 - (1.0 - k) * (1.0 - k)), dt)
			if done:
				maneuver = &"none"
				dash_cooldown = t.dashCooldown
		&"leap_crouch":
			vx = 0.0
			vy = (hover_y - 10.0 - y) * 8.0
			y += vy * dt
			if done:
				maneuver = &"leap_air"
				maneuver_timer = t.leapAir
				maneuver_from_x = x
				maneuver_from_y = y
				w.sounds.push_back(&"dash")
		&"leap_air":
			var k := _ease(1.0 - maxf(0.0, maneuver_timer) / t.leapAir)
			var next_x := maneuver_from_x + (maneuver_to_x - maneuver_from_x) * k
			vx = (next_x - x) / maxf(dt, 1e-4)
			x = next_x
			_move_y(maneuver_from_y + (maneuver_to_y - maneuver_from_y) * k, dt)
			if done:
				x = maneuver_to_x
				y = maneuver_to_y
				vx = 0.0
				vy = 0.0
				maneuver = &"leap_land"
				maneuver_timer = LAND_TIME
				w.shake(0.4)
				w.sounds.push_back(&"stomp")
				w.add_fx(&"stomp", x, y + FOOT_Y * 0.6)
				if w.tall():
					w.push_wave(x, y + STAND_DY)
				_ring(w, int(t.ringCount * LANDING_RING) if w.tall() else int(t.ringCount), fury)
				if CyberWorld.dist(pl.x - x, pl.y - y) < LEAP_SPLASH + CyberWorld.PLAYER_HITBOX:
					w.damage_player()
		&"leap_land":
			vx = 0.0
			vy = 0.0
			if done:
				maneuver = &"none"
				dash_cooldown = t.dashCooldown


func _move_y(next_y: float, dt: float) -> void:
	vy = (next_y - y) / maxf(dt, 1e-4)
	y = next_y
