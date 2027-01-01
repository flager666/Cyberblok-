class_name CyberWorld
extends RefCounted
## The cyberspace fight: three stages with their guardians, then WITEK-OMEGA. Pure rules, no nodes
## and no randomness: the same inputs always give the same flight, exactly as in the old web game
## (tests/golden_test.gd replays its recordings here). Positions are pixels of a 680 × 820 arena,
## y down the screen, kept in plain floats: Vector2 is only 32-bit and would drift from the original.
##
## What happened during a step is left in `sounds`, `kills`, `fx` and `sparks` for the scene to show.

const WIDTH := 680.0
## the field of this version's fights (`width` option): half as wide again
const WIDE := 1020.0
const HEIGHT := 820.0
const PLAYER_HITBOX := 9.0
## Base player speed (px/s) and its multiplier while the speed capsule's boost is on.
const PLAYER_SPEED := 340.0
const SPEED_BOOST := 1.15
const SHIELD_BONUS_MAX := 2
## Seconds after a kill within which the next one keeps the combo going.
const COMBO_WINDOW := 2.5
const COMBO_STEP := 4
const COMBO_MAX_MULT := 4.0
const STAGE_INTRO_TIME := 2.6
## Capsules this close (px) fly to the ship on their own.
const MAGNET_RADIUS := 130.0
## Seconds of warning glow before anything fires.
const TELEGRAPH_TIME := 0.4
## How long the shield stays in sight after it stops a shot.
const SHIELD_FLASH_TIME := 0.45
## Tanks and batteries ride the deck, which seems slower than the scroll because it lies deeper.
const GROUND_UNIT_SCROLL_FACTOR := 0.89
const TURRET_DESIGN_VY := 95.0
## Orange balls come more often to make up for the ones the player shoots down.
const ORB_PACE := 0.75
## Damage a laser bolt deals to the 1st, 2nd and 3rd enemy it goes through; the 3rd stops it.
const LASER_PIERCE: Array[float] = [1.0, 0.75, 0.5]
const DIFFICULTIES: Array[StringName] = [&"easy", &"normal", &"hard"]
const NEVER := 1 << 30
## The fight with the mech has a third dimension (see `tall`): px above the deck. The ship flies
## between these, starts at CRUISE and climbs or dives at up to RISE_SPEED px/s.
const LOWEST := 24.0
const HIGHEST := 215.0
const CRUISE := 100.0
const RISE_SPEED := 230.0
const RISE_PUSH := 1700.0
## A mech's stomp sends a wall of pressure over the deck this fast and this high.
const WAVE_SPEED := 340.0
const WAVE_TOP := 105.0
const WAVE_HALF_DEPTH := 12.0
const WAVE_REACH := 760.0

const ENEMY_STATS := {
	&"scout": [22.0, 18.0, 170.0, 150],
	&"interceptor": [34.0, 19.0, 220.0, 250],
	&"turret": [60.0, 22.0, TURRET_DESIGN_VY, 350],
	&"battery": [90.0, 26.0, TURRET_DESIGN_VY, 500],
	&"heavy": [130.0, 30.0, 82.0, 750],
	&"carrier": [44.0, 24.0, 112.0, 500],
	&"cruiser": [230.0, 36.0, 64.0, 1200],
}
## muzzle offset, size and tone of the warning glow before an enemy fires
const ENEMY_MUZZLE := {
	&"scout": [12.0, 0.8, &"orb"],
	&"turret": [12.0, 0.9, &"orb"],
	&"battery": [14.0, 1.1, &"plasma"],
	&"interceptor": [12.0, 0.8, &"needle"],
	&"heavy": [18.0, 1.15, &"orb"],
	&"cruiser": [24.0, 1.3, &"plasma"],
}


class Enemy:
	var id: int
	var kind: StringName
	var x: float
	var y: float
	var vx: float
	var vy: float
	var radius: float
	var hp: float
	var max_hp: float
	var age := 0.0
	var fire_cooldown: float
	var pattern_phase: float
	var score_value: int
	var hit_flash := 0.0
	## capsule left behind, empty for none
	var drop_kind := &""
	## enters from a side and crosses the screen diagonally at sweep_vx
	var sweeps := false
	var sweep_vx := 0.0


class Bullet:
	var id: int
	var x: float
	var y: float
	var vx: float
	var vy: float
	var radius: float
	var damage: float
	var from_player: bool
	## vulcan, laser, missile, enemy_orb, enemy_needle or boss_plasma
	var kind: StringName
	var life: float
	## above the deck, and the level it is on its way to at vh (only while the fight is tall)
	var h := CRUISE
	var to_h := CRUISE
	var vh := 0.0
	## enemies a laser bolt has already gone through
	var pierced: PackedInt32Array


## The ring of pressure from a mech's stomp: only a ship above WAVE_TOP is safe.
class Wave:
	var x: float
	var y: float
	var r := 0.0
	## has met the ship
	var spent := false


class PowerUp:
	var id: int
	var x: float
	var y: float
	var vy := 82.0
	## weapon, missile, bomb, shield, speed or shield_max
	var kind: StringName
	## weapon capsules switch between vulcan (red) and laser (blue)
	var weapon_color: StringName
	var cycle_timer := 2.2
	var age := 0.0


class Player:
	var x := WIDTH / 2
	var y := HEIGHT - 150
	var vx := 0.0
	var vy := 0.0
	var h := CRUISE
	var vh := 0.0
	var lives := 3
	var max_lives := 3
	var shield := 2
	var max_shield := 2
	## extra segments from capsules, already counted in max_shield
	var bonus_shield := 0
	var speed_boost := false
	var invuln_timer := 2.0
	var hit_flash := 0.0
	var shield_flash := 0.0
	var weapon := &"vulcan"
	var weapon_level := 1
	var has_missiles := false
	var fire_cooldown := 0.0
	var missile_cooldown := 0.0
	var bombs := 3
	var bomb_wave_timer := 0.0
	var bomb_wave_x := WIDTH / 2
	var bomb_wave_y := HEIGHT / 2
	## story bonuses: the skill, the mounted graphics card and Flager's one-time cover
	var skrypty := 0
	var golden_silicon := false
	var aegis_charges := 0


## An impact or explosion for the scene: hit, explosion, big_explosion or stomp.
class Fx:
	var kind: StringName
	var x: float
	var y: float
	## above the deck where heights count, −1 for anything else
	var h := -1.0
	var color: int


## A burst of sparks for the scene to scatter.
class Sparks:
	var x: float
	var y: float
	var h := -1.0
	var count: int
	var color: int
	var speed_min: float
	var speed_max: float
	var size: float


## An attack about to land. `progress` runs 0 → 1 as it nears.
class Telegraph:
	## muzzle (a charging gun), lane (a mech dash), dive (a hunter) or landing (a leaping mech)
	var kind: StringName
	var x: float
	var y: float
	var x2: float
	var y2: float
	var half_width: float
	var half_height: float
	var progress: float
	## muzzle: size of the glow and orb / needle / plasma; landing: radius that hurts
	var size: float
	var tone: StringName


## How the flight is going, for the summary at its end. Carried over a retry.
class Run:
	var best_combo := 0
	var ships_lost := 0
	var retries := 0
	var time := 0.0
	## the easiest level used on the way: the record counts there
	var easiest := &"normal"

	func copy() -> Run:
		var r := Run.new()
		r.best_combo = best_combo
		r.ships_lost = ships_lost
		r.retries = retries
		r.time = time
		r.easiest = easiest
		return r


## Where a retry restarts and the loadout held on entry.
class Checkpoint:
	## 1, 2, 3 or BOSS
	var stage := 1
	var weapon := &"vulcan"
	var weapon_level := 1
	var has_missiles := false
	var bombs := 3
	var speed_boost := false
	var bonus_shield := 0
	var score := 0
	var run: Run


const BOSS := 4

var difficulty: StringName
var elapsed := 0.0
var scroll_distance := 0.0
var stage := 1
var stage_timer := 0.0
var stage_duration: float = CyberData.STAGE_DURATIONS[1]
var stage_transition_timer := 0.0
var wave_cursor := 0
var score := 0
var player := Player.new()
var boss := CyberBoss.new()
## the fight that closes stages 1 and 2; null until its warning
var guardian: CyberGuardians.State
var hazards: Array[CyberHazards.Hazard] = []
var hazard_cursor := 0
## seconds left of the stage intro: the stage clock and all guns wait for it
var intro := 0.0
var intros_enabled := false
## seconds left of WITEK's interference at the edges of the screen
var glitch := 0.0
var enemies: Array[Enemy] = []
var bullets: Array[Bullet] = []
var power_ups: Array[PowerUp] = []
## Height counts in the fight with the mech. Off, the rules are the old web game's to the last step.
var vertical := false
## The field across. WIDTH plays by the old rules; on a wider one formations, curtains and scrap spread out.
var width := WIDTH
var waves: Array[Wave] = []
## the heights enemy shots leave from and settle at, set by the mech before it fires
var shot_from := CRUISE
var shot_to := CRUISE
var hitstop := 0.0
var trauma := 0.0
var next_id := 1
var frozen_climax := false
var climax_timer := 0.0
var climax_reported := false
var defeated := false
var combo := 0
var combo_timer := 0.0
var checkpoint := Checkpoint.new()
var run := Run.new()

## what the last step made: sounds and shot-down enemies are cleared by the next step, fx and
## sparks by whoever draws them
var sounds: Array[StringName] = []
var kills: PackedInt32Array = []
var fx: Array[Fx] = []
var sparks: Array[Sparks] = []

# the difficulty's numbers, looked up once
var _hp: float
var _fire: float
var _speed: float


## options: skrypty (int) and the story's bonuses firewall, server_cooled, biological_reset,
## golden_silicon, flager_aegis (bool); intros shows each stage's name before it starts.
func _init(level := &"normal", options := {}) -> void:
	difficulty = level
	_use_difficulty()
	var firewall := 1 if options.get("firewall", false) else 0
	player.max_shield = 2 + int(CyberData.DIFFICULTY[level].shield) + firewall
	player.max_shield += 1 if options.get("server_cooled", false) else 0
	player.max_shield += 1 if options.get("biological_reset", false) else 0
	player.shield = player.max_shield
	player.bombs = 3 + firewall
	player.skrypty = options.get("skrypty", 0)
	player.golden_silicon = options.get("golden_silicon", false)
	player.aegis_charges = 1 if options.get("flager_aegis", false) else 0
	vertical = options.get("vertical", false)
	width = options.get("width", WIDTH)
	player.x = width / 2
	player.bomb_wave_x = width / 2
	boss.place(width / 2)
	intros_enabled = options.get("intros", false)
	intro = STAGE_INTRO_TIME if intros_enabled else 0.0
	checkpoint.bombs = player.bombs
	run.easiest = level


func _use_difficulty() -> void:
	var t: Dictionary = CyberData.DIFFICULTY[difficulty]
	_hp = t.hp
	_fire = t.fire
	_speed = t.speed


# --- Checkpoints, stages and difficulty ---------------------------------------------------------

static func easier_of(a: StringName, b: StringName) -> StringName:
	return a if DIFFICULTIES.find(a) <= DIFFICULTIES.find(b) else b


## What a retry restarts with: the stage's loadout and score, but all the losses so far.
func retry_checkpoint() -> Checkpoint:
	var cp := Checkpoint.new()
	cp.stage = checkpoint.stage
	cp.weapon = checkpoint.weapon
	cp.weapon_level = checkpoint.weapon_level
	cp.has_missiles = checkpoint.has_missiles
	cp.bombs = checkpoint.bombs
	cp.speed_boost = checkpoint.speed_boost
	cp.bonus_shield = checkpoint.bonus_shield
	cp.score = checkpoint.score
	cp.run = run.copy()
	cp.run.retries += 1
	return cp


func record_checkpoint(at: int) -> void:
	checkpoint = Checkpoint.new()
	checkpoint.stage = at
	checkpoint.weapon = player.weapon
	checkpoint.weapon_level = player.weapon_level
	checkpoint.has_missiles = player.has_missiles
	checkpoint.bombs = player.bombs
	checkpoint.speed_boost = player.speed_boost
	checkpoint.bonus_shield = player.bonus_shield
	checkpoint.score = score


## Moves a fresh world to a checkpoint with the loadout held there.
func apply_checkpoint(cp: Checkpoint) -> void:
	player.weapon = cp.weapon
	player.weapon_level = clampi(cp.weapon_level, 1, 4)
	player.has_missiles = cp.has_missiles
	player.bombs = clampi(cp.bombs, 0, 6)
	player.speed_boost = cp.speed_boost
	var bonus := clampi(cp.bonus_shield, 0, SHIELD_BONUS_MAX)
	player.max_shield += bonus - player.bonus_shield
	player.bonus_shield = bonus
	player.shield = player.max_shield
	score = maxi(0, cp.score)
	if cp.run:
		run = cp.run.copy()
		run.easiest = easier_of(run.easiest, difficulty)
	if cp.stage == BOSS:
		advance_to_stage(3)
		boss.spawn(self)
	elif cp.stage != 1:
		advance_to_stage(cp.stage)
	else:
		record_checkpoint(1)


## Switches a run to another difficulty: shield segments and the boss's HP follow.
func set_difficulty(level: StringName) -> void:
	if level == difficulty:
		return
	var from: Dictionary = CyberData.DIFFICULTY[difficulty]
	var to: Dictionary = CyberData.DIFFICULTY[level]
	difficulty = level
	_use_difficulty()
	# Picking the level before take-off is free; later only an easier one counts
	run.easiest = level if run.time == 0.0 and run.retries == 0 else easier_of(run.easiest, level)
	var extra := int(to.shield) - int(from.shield)
	player.max_shield += extra
	player.shield = clampi(player.shield + extra, 0, player.max_shield)
	if boss.active:
		boss.max_hp = jround(boss.max_hp * to.hp / from.hp)
		boss.hp = jround(boss.hp * to.hp / from.hp)
		for t: CyberBoss.Turret in [boss.left_turret, boss.right_turret]:
			t.max_hp = jround(t.max_hp * to.hp / from.hp)
			t.hp = jround(t.hp * to.hp / from.hp)


func advance_to_stage(n: int) -> void:
	stage = n
	stage_timer = 0.0
	stage_duration = CyberData.STAGE_DURATIONS[n]
	wave_cursor = 0
	stage_transition_timer = 0.0
	guardian = null
	hazards.clear()
	hazard_cursor = 0
	glitch = 0.0
	intro = STAGE_INTRO_TIME if intros_enabled else 0.0
	enemies.clear()
	clear_enemy_bullets()
	player.shield = mini(player.max_shield, player.shield + 1)
	record_checkpoint(n)


# --- Small helpers ------------------------------------------------------------------------------

## Math.round of the old game (halves go up).
## True while heights count: from the start of WITEK's transformation to his end.
func tall() -> bool:
	return vertical and boss.active and boss.form != &"ship"


func push_wave(x: float, y: float) -> void:
	var wave := Wave.new()
	wave.x = x
	wave.y = y
	waves.push_back(wave)


static func jround(v: float) -> float:
	return floorf(v + 0.5)


static func dist(dx: float, dy: float) -> float:
	return sqrt(dx * dx + dy * dy)


## x1, x1.5, x2 … x4
static func combo_multiplier(chain: int) -> float:
	@warning_ignore("integer_division")
	return minf(COMBO_MAX_MULT, 1.0 + (maxi(0, chain) / COMBO_STEP) * 0.5)


static func is_ground_unit(kind: StringName) -> bool:
	return kind == &"turret" or kind == &"battery"


static func is_guardian(kind: StringName) -> bool:
	return kind == &"guardian" or kind == &"hunter"


## Only the orange balls can be shot down; the violet ones have to be dodged.
static func can_shoot_down(kind: StringName) -> bool:
	return kind == &"enemy_orb"


## Deck scroll speed (px/s): faster in stage 3, fastest during the boss.
func scroll_speed() -> float:
	return (220.0 if boss.active else 185.0) if stage == 3 else 145.0


func hp_scale() -> float:
	return _hp


func fire_scale() -> float:
	return _fire


func bullet_speed_scale() -> float:
	return _speed


## Runs an attack's cooldown at the difficulty's pace. The last TELEGRAPH_TIME always runs in real
## time, so the warning before the shot is as long on every difficulty.
func cool_down(timer: float, dt: float) -> float:
	return timer - dt / _fire if timer > TELEGRAPH_TIME else timer - dt


func add_score(points: float) -> void:
	score += int(jround(points * CyberData.DIFFICULTY[difficulty].score))


func shake(amount: float) -> void:
	trauma = minf(1.0, trauma + amount)


func add_fx(kind: StringName, x: float, y: float, color := 0, h := -1.0) -> void:
	var f := Fx.new()
	f.h = h
	f.kind = kind
	f.x = x
	f.y = y
	f.color = color
	fx.push_back(f)


func add_sparks(x: float, y: float, count: int, color: int, speed_min: float, speed_max: float, size: float, h := -1.0) -> void:
	var s := Sparks.new()
	s.h = h
	s.x = x
	s.y = y
	s.count = count
	s.color = color
	s.speed_min = speed_min
	s.speed_max = speed_max
	s.size = size
	sparks.push_back(s)


func clear_enemy_bullets() -> int:
	waves.clear()
	var kept: Array[Bullet] = []
	for b in bullets:
		if b.from_player:
			kept.push_back(b)
	var cleared := bullets.size() - kept.size()
	bullets = kept
	return cleared


func _push_bullet(x: float, y: float, vx: float, vy: float, radius: float, damage: float, mine: bool, kind: StringName, life: float) -> Bullet:
	var b := Bullet.new()
	b.id = next_id
	next_id += 1
	b.x = x
	b.y = y
	b.vx = vx
	b.vy = vy
	b.radius = radius
	b.damage = damage
	b.from_player = mine
	b.kind = kind
	b.life = life
	if tall():
		b.h = player.h if mine else shot_from
		b.to_h = player.h if mine else shot_to
		if not mine:
			# settles at its level a little before it reaches the ship
			var way := dist(player.x - x, player.y - y) / maxf(1.0, dist(vx, vy))
			b.vh = absf(b.to_h - b.h) / maxf(0.35, way * 0.8)
	bullets.push_back(b)
	return b


## An enemy shot at `angle`; the difficulty scales its speed here.
func push_enemy_bullet(x: float, y: float, angle: float, speed: float, kind: StringName, radius: float, life := 4.8) -> void:
	speed *= _speed
	_push_bullet(x, y, cos(angle) * speed, sin(angle) * speed, radius, 1.0, false, kind, life)


## An enemy shot with a velocity of its own (the battleship's curtain).
func push_enemy_bullet_v(x: float, y: float, vx: float, vy: float, kind: StringName, radius: float, life: float) -> void:
	_push_bullet(x, y, vx, vy, radius, 1.0, false, kind, life)


# --- Enemies ------------------------------------------------------------------------------------

## More company in the bigger formations of a wider field.
func _extra_ships(count: int) -> int:
	return int(CyberData.EXTRA_SHIPS[difficulty].get(str(count), 0)) if width > WIDTH else 0


func spawn_enemies(kind: StringName, count: int, pattern: StringName, drop := &"") -> void:
	var cfg: Array = ENEMY_STATS[kind]
	var stage_diff: Dictionary = CyberData.STAGE_DIFFICULTY[stage]
	var hp := jround(cfg[0] * stage_diff.hp * _hp)
	var k := width / WIDTH
	for i in count:
		var x := width / 2
		var y := -45.0 - i * 48.0
		var vy: float = cfg[2]
		var sweeps := false
		var sweep_vx := 0.0
		match pattern:
			&"left":
				x = (120.0 + (i % 3) * 65.0) * k
			&"right":
				x = width - (120.0 + (i % 3) * 65.0) * k
			&"spread":
				var frac := 0.5 if count == 1 else float(i) / (count - 1)
				x = 115.0 * k + frac * (width - 230.0 * k)
				y = -48.0 - (i % 2) * 32.0
			&"v_formation":
				var offset := i - (count - 1) / 2.0
				x = width / 2 + offset * 76.0 * k
				y = -50.0 - absf(offset) * 44.0
			&"sweep_left", &"sweep_right":
				# A stream entering from one side and crossing the screen diagonally
				sweeps = true
				var from_left := pattern == &"sweep_left"
				x = -40.0 - i * 58.0 if from_left else width + 40.0 + i * 58.0
				y = 70.0 + i * 12.0
				sweep_vx = 195.0 if from_left else -195.0
				vy = 72.0
			_:
				x = width / 2 + (i - (count - 1) / 2.0) * 84.0
		var e := Enemy.new()
		e.id = next_id
		next_id += 1
		e.kind = kind
		e.x = x if sweeps else maxf(55.0, minf(width - 55.0, x))
		e.y = y
		e.vx = sweep_vx
		e.vy = vy
		e.radius = cfg[1]
		e.hp = hp
		e.max_hp = hp
		e.fire_cooldown = (0.75 + i * 0.22) * stage_diff.fire * _fire
		e.pattern_phase = i * 1.1
		e.score_value = cfg[3]
		if kind == &"carrier":
			e.drop_kind = drop if drop != &"" else &"weapon"
		e.sweeps = sweeps
		e.sweep_vx = sweep_vx
		enemies.push_back(e)


func _destroy_enemy(index: int) -> void:
	var e := enemies[index]
	combo += 1
	run.best_combo = maxi(run.best_combo, combo)
	combo_timer = COMBO_WINDOW
	add_score(jround(e.score_value * combo_multiplier(combo)))
	var chief := is_guardian(e.kind)
	var big := chief or e.kind == &"heavy" or e.kind == &"cruiser"
	if chief:
		for k in 5:
			var a := k / 5.0 * TAU
			add_fx(&"big_explosion", e.x + cos(a) * e.radius * 0.7, e.y + sin(a) * e.radius * 0.7)
	add_fx(&"big_explosion" if big else &"explosion", e.x, e.y)
	add_sparks(e.x, e.y, 28 if big else 14, 0xf97316, 70, 280 if big else 190, 4.5 if big else 3.0)
	add_sparks(e.x, e.y, 14 if big else 6, 0xfde047, 40, 150, 2.6)
	sounds.push_back(&"big_explosion" if big else &"explosion")
	kills.push_back(e.id)
	if big:
		shake(0.28)
	if e.drop_kind != &"":
		var pu := PowerUp.new()
		pu.id = next_id
		next_id += 1
		pu.x = maxf(40.0, minf(width - 40.0, e.x))
		pu.y = e.y
		pu.kind = e.drop_kind
		pu.weapon_color = player.weapon
		power_ups.push_back(pu)
	enemies.remove_at(index)


# --- The player's guns --------------------------------------------------------------------------

const VULCAN_FAN: Array[Array] = [
	[0.0], [-0.14, 0.0, 0.14], [-0.26, -0.12, 0.0, 0.12, 0.26],
	[-0.36, -0.22, -0.09, 0.0, 0.09, 0.22, 0.36],
]
const LASER_ROW: Array[Array] = [[0.0], [-11.0, 11.0], [-16.0, 0.0, 16.0], [-22.0, -8.0, 8.0, 22.0]]


func _fire_weapons() -> void:
	var pl := player
	var boost := 1.0 + minf(0.45, pl.skrypty * 0.06)
	var level := clampi(pl.weapon_level, 1, 4)
	if pl.weapon == &"vulcan":
		var dmg := jround(13.0 * boost)
		for a: float in VULCAN_FAN[level - 1]:
			_push_bullet(pl.x + sin(a) * 14.0, pl.y - 22.0, sin(a) * 760.0, -cos(a) * 760.0, 6.0, dmg, true, &"vulcan", 1.5)
		pl.fire_cooldown = 0.125 * 0.85 if pl.golden_silicon else 0.125
		sounds.push_back(&"vulcan")
	else:
		var dmg := jround((16.0 if pl.weapon_level >= 3 else 18.0) * boost)
		for ox: float in LASER_ROW[level - 1]:
			_push_bullet(pl.x + ox, pl.y - 26.0, 0.0, -940.0, 7.0, dmg, true, &"laser", 1.25)
		pl.fire_cooldown = 0.115 * 0.85 if pl.golden_silicon else 0.115
		sounds.push_back(&"laser")

	if pl.has_missiles and pl.missile_cooldown <= 0:
		pl.missile_cooldown = 0.48
		var target := _nearest_target(pl.x, pl.y)
		for side: float in [-1.0, 1.0]:
			var vx := side * 60.0
			var vy := -540.0
			if target.size() == 2:
				var dx := target[0] - (pl.x + side * 20.0)
				var dy := target[1] - pl.y
				var d := dist(dx, dy)
				if d == 0.0:
					d = 1.0
				vx = dx / d * 560.0
				vy = dy / d * 560.0
			_push_bullet(pl.x + side * 20.0, pl.y - 10.0, vx, vy, 7.0, jround(24.0 * boost), true, &"missile", 2.0)


## [x, y] of the nearest enemy on screen (the boss when there is none), or empty.
func _nearest_target(px: float, py: float) -> PackedFloat64Array:
	var best := PackedFloat64Array()
	var best_dist := INF
	for e in enemies:
		if e.y < 0 or e.y > HEIGHT or e.x < 0 or e.x > width:
			continue
		var d := dist(e.x - px, e.y - py)
		if d < best_dist:
			best_dist = d
			best = [e.x, e.y]
	if best.is_empty() and boss.active and not boss.destroyed:
		best = [boss.x, boss.y]
	return best


## How fast a homing missile can turn (rad/s), and how far off its nose it can still see a target.
const MISSILE_TURN := 6.5
static var MISSILE_VIEW := cos(110.0 * PI / 180.0)


## Turns a missile towards the nearest target ahead of it; one that has overshot flies on.
func _steer_missile(m: Bullet, dt: float) -> void:
	var speed := dist(m.vx, m.vy)
	if speed == 0.0:
		speed = 1.0
	var best_x := 0.0
	var best_y := 0.0
	var best_dist := INF
	for e in enemies:
		if e.y < 0 or e.y > HEIGHT or e.x < 0 or e.x > width:
			continue
		var dx := e.x - m.x
		var dy := e.y - m.y
		var d := dist(dx, dy)
		if d < 1.0 or d >= best_dist or (dx * m.vx + dy * m.vy) / (d * speed) < MISSILE_VIEW:
			continue
		best_dist = d
		best_x = dx
		best_y = dy
	if best_dist == INF and boss.active and not boss.destroyed:
		var dx := boss.x - m.x
		var dy := boss.y - m.y
		var d := dist(dx, dy)
		if not (d < 1.0 or (dx * m.vx + dy * m.vy) / (d * speed) < MISSILE_VIEW):
			best_dist = d
			best_x = dx
			best_y = dy
	if best_dist == INF:
		return
	var heading := atan2(m.vy, m.vx)
	var turn := atan2(best_y, best_x) - heading
	turn = atan2(sin(turn), cos(turn))
	var next := heading + maxf(-MISSILE_TURN * dt, minf(MISSILE_TURN * dt, turn))
	m.vx = cos(next) * speed
	m.vy = sin(next) * speed


## The EMP bomb: sweeps every enemy bullet off the screen and hurts everything on it.
func smart_bomb() -> bool:
	var pl := player
	if pl.bombs <= 0 or pl.bomb_wave_timer > 0:
		return false
	pl.bombs -= 1
	pl.bomb_wave_timer = 0.95
	pl.bomb_wave_x = pl.x
	pl.bomb_wave_y = pl.y
	pl.invuln_timer = maxf(pl.invuln_timer, 1.5)
	shake(0.75)
	hitstop = 0.05
	sounds.push_back(&"bomb")
	add_score(clear_enemy_bullets() * 25)
	add_sparks(pl.x, pl.y, 44, 0x38bdf8, 140, 440, 4.5)
	add_sparks(pl.x, pl.y, 28, 0xf59e0b, 90, 320, 4.0)
	for i in range(enemies.size() - 1, -1, -1):
		var e := enemies[i]
		e.hp -= 160.0
		e.hit_flash = 0.2
		if e.hp <= 0:
			_destroy_enemy(i)
	for h in hazards:
		if h.kind == &"debris" and h.y > -h.radius:
			h.hp = 0.0
	boss.take_bomb(self)
	return true


## Kartofel-Bank: full shield, guns ready, one more bomb and a pulse that clears nearby shots.
func kartofel_powerbank() -> bool:
	if defeated or frozen_climax:
		return false
	var pl := player
	pl.shield = pl.max_shield
	pl.fire_cooldown = 0.0
	pl.missile_cooldown = 0.0
	pl.bombs = mini(5, pl.bombs + 1)
	pl.invuln_timer = maxf(pl.invuln_timer, 2.5)
	shake(0.35)
	sounds.push_back(&"powerup")
	var before := bullets.size()
	bullets = bullets.filter(func(b: Bullet) -> bool:
		return b.from_player or (b.x - pl.x) * (b.x - pl.x) + (b.y - pl.y) * (b.y - pl.y) > 260.0 * 260.0)
	add_score((before - bullets.size()) * 25)
	add_sparks(pl.x, pl.y, 34, 0x22c55e, 110, 340, 4.2)
	add_sparks(pl.x, pl.y, 20, 0xf59e0b, 80, 260, 3.6)
	return true


# --- Damage to the ship and capsules -------------------------------------------------------------

## Loses a ship together with one weapon upgrade (missiles first, then a weapon level).
func _lose_ship() -> void:
	var pl := player
	pl.lives -= 1
	run.ships_lost += 1
	add_fx(&"big_explosion", pl.x, pl.y)
	add_sparks(pl.x, pl.y, 36, 0xf97316, 90, 300, 4.4)
	sounds.push_back(&"big_explosion")
	if pl.lives <= 0:
		pl.lives = 0
		pl.shield = 0
		defeated = true
		return
	if pl.has_missiles:
		pl.has_missiles = false
	else:
		pl.weapon_level = maxi(1, pl.weapon_level - 1)
	pl.speed_boost = false # the boost goes down with the ship; extra shield segments stay
	pl.shield = pl.max_shield
	pl.invuln_timer = 2.4
	bullets = bullets.filter(func(b: Bullet) -> bool:
		return b.from_player or dist(b.x - pl.x, b.y - pl.y) > 170.0)


## Flager's uplink absorbs the first hit of any kind completely.
func _absorb_with_aegis() -> bool:
	var pl := player
	if pl.aegis_charges <= 0:
		return false
	pl.aegis_charges -= 1
	pl.invuln_timer = 1.6
	pl.hit_flash = 0.12
	hitstop = 0.04
	shake(0.22)
	sounds.push_back(&"powerup")
	add_sparks(pl.x, pl.y, 26, 0xfacc15, 85, 240, 3.8)
	add_sparks(pl.x, pl.y, 14, 0x38bdf8, 70, 200, 3.2)
	return true


func break_combo() -> void:
	combo = 0
	combo_timer = 0.0


## A regular hit: one shield segment, or a ship and an upgrade when there is no shield left.
func damage_player() -> void:
	var pl := player
	if pl.invuln_timer > 0 or _absorb_with_aegis():
		return
	break_combo()
	hitstop = 0.055
	shake(0.5)
	pl.hit_flash = 0.2
	sounds.push_back(&"hit")
	if pl.shield > 0:
		pl.shield -= 1
		pl.invuln_timer = 1.25
		add_sparks(pl.x, pl.y, 18, 0x38bdf8, 70, 220, 3.4)
		return
	_lose_ship()


## The heavy cannon's one-shot: destroys the ship whatever the shield. True if it hit.
func destroy_player_ship() -> bool:
	if player.invuln_timer > 0 or defeated:
		return false
	if _absorb_with_aegis():
		return true
	break_combo()
	hitstop = 0.08
	shake(0.8)
	player.hit_flash = 0.25
	sounds.push_back(&"hit")
	_lose_ship()
	return true


func _collect(pu: PowerUp) -> void:
	var pl := player
	add_score(500)
	sounds.push_back(&"powerup")
	add_sparks(pu.x, pu.y, 16, 0x38bdf8, 60, 180, 3.0)
	match pu.kind:
		&"weapon":
			if pl.weapon == pu.weapon_color:
				pl.weapon_level = mini(4, pl.weapon_level + 1)
			else:
				pl.weapon = pu.weapon_color
		&"missile":
			pl.has_missiles = true
		&"bomb":
			pl.bombs = mini(6, pl.bombs + 1)
		&"shield":
			pl.shield = pl.max_shield
		&"speed":
			if pl.speed_boost:
				add_score(500)
			pl.speed_boost = true
		&"shield_max":
			if pl.bonus_shield < SHIELD_BONUS_MAX:
				pl.bonus_shield += 1
				pl.max_shield += 1
			pl.shield = pl.max_shield


## Player shots meeting orange balls during this step, both followed along the whole step so a fast
## shot cannot jump over a ball. Any shot, the laser too, is spent on the first ball in its way.
func _shoot_down_orbs(dt: float) -> void:
	var orbs: Array[Bullet] = []
	for b in bullets:
		if not b.from_player and b.kind == &"enemy_orb":
			orbs.push_back(b)
	if orbs.is_empty():
		return
	var gone := {}
	for shot in bullets:
		if not shot.from_player:
			continue
		var first: Bullet = null
		var first_at := INF
		for orb in orbs:
			if tall() and absf(orb.h - shot.h) >= shot.radius + orb.radius + 8.0:
				continue
			var rx := orb.x - shot.x
			var ry := orb.y - shot.y
			var vx := (shot.vx - orb.vx) * dt
			var vy := (shot.vy - orb.vy) * dt
			var reach := shot.radius + orb.radius
			if absf(rx) - absf(vx) >= reach or absf(ry) - absf(vy) >= reach or gone.has(orb):
				continue
			var vv := vx * vx + vy * vy
			var at := maxf(0.0, minf(1.0, (rx * vx + ry * vy) / (vv if vv != 0.0 else 1.0)))
			if dist(rx - vx * at, ry - vy * at) >= reach:
				continue
			if at < first_at:
				first = orb
				first_at = at
		if first:
			gone[first] = true
			gone[shot] = true
	if gone.is_empty():
		return
	for b: Bullet in gone:
		if b.from_player:
			continue
		add_fx(&"hit", b.x, b.y, 0xfb923c, b.h if tall() else -1.0)
		add_sparks(b.x, b.y, 3, 0xff9d3c, 50, 130, 1.8, b.h if tall() else -1.0)
	sounds.push_back(&"orb_break")
	bullets = bullets.filter(func(b: Bullet) -> bool: return not gone.has(b))


# --- Warnings -----------------------------------------------------------------------------------

## Attacks about to land, for the scene to warn about.
func telegraphs() -> Array[Telegraph]:
	var out: Array[Telegraph] = []
	if defeated or frozen_climax:
		return out
	for e in enemies:
		if e.fire_cooldown > TELEGRAPH_TIME or not ENEMY_MUZZLE.has(e.kind) or not _on_screen(e):
			continue
		var m: Array = ENEMY_MUZZLE[e.kind]
		out.push_back(muzzle(e.x, e.y + m[0], e.fire_cooldown, m[1], m[2]))
	CyberGuardians.telegraphs(self, out)
	boss.telegraphs(out)
	return out


static func muzzle(x: float, y: float, cooldown: float, size: float, tone: StringName) -> Telegraph:
	var t := Telegraph.new()
	t.kind = &"muzzle"
	t.x = x
	t.y = y
	t.progress = 1.0 - maxf(0.0, cooldown) / TELEGRAPH_TIME
	t.size = size
	t.tone = tone
	return t


## Enemies fire only where the player can see them coming.
func _on_screen(e: Enemy) -> bool:
	return e.x > 10.0 and e.x < width - 10.0 and e.y > 24.0 and e.y < HEIGHT - 170.0


# --- One step -----------------------------------------------------------------------------------

func step(raw_dt: float, input: CyberInput) -> void:
	var dt := minf(raw_dt, 0.05)
	sounds.clear()
	kills.clear()
	if defeated:
		return

	trauma = maxf(0.0, trauma - dt * 1.85)
	if combo > 0 and not frozen_climax:
		combo_timer -= dt
		if combo_timer <= 0:
			break_combo()
	var pl := player
	pl.hit_flash = maxf(0.0, pl.hit_flash - dt)
	pl.shield_flash = maxf(0.0, pl.shield_flash - dt)
	pl.bomb_wave_timer = maxf(0.0, pl.bomb_wave_timer - dt)
	boss.hit_flash = maxf(0.0, boss.hit_flash - dt)
	boss.left_turret.hit_flash = maxf(0.0, boss.left_turret.hit_flash - dt)
	boss.right_turret.hit_flash = maxf(0.0, boss.right_turret.hit_flash - dt)

	if frozen_climax:
		boss.step_climax(self, dt)
		return
	if hitstop > 0:
		hitstop = maxf(0.0, hitstop - dt)
		return

	elapsed += dt
	run.time += dt
	scroll_distance += scroll_speed() * dt
	_step_player(input, dt)
	_step_stage(dt)
	_step_enemies(dt)
	boss.step(self, dt)
	_step_waves(dt)
	CyberHazards.step(self, dt)
	_shoot_down_orbs(dt)
	_step_bullets(dt)
	_step_power_ups(dt)


var _introducing := false


func _step_player(input: CyberInput, dt: float) -> void:
	var pl := player
	if intro <= 0:
		pl.invuln_timer = maxf(0.0, pl.invuln_timer - dt)
	pl.fire_cooldown = maxf(0.0, pl.fire_cooldown - dt)
	pl.missile_cooldown = maxf(0.0, pl.missile_cooldown - dt)

	var dig_x := float(input.right) - float(input.left)
	var dig_y := float(input.down) - float(input.up)
	var mx := dig_x if absf(dig_x) > absf(input.move_x) else input.move_x
	var my := dig_y if absf(dig_y) > absf(input.move_y) else input.move_y
	var mag := dist(mx, my)
	if mag > 1.0:
		mx /= mag
		my /= mag
	var speed := PLAYER_SPEED * (SPEED_BOOST if pl.speed_boost else 1.0)
	pl.vx = mx * speed
	pl.vy = my * speed
	pl.x = maxf(36.0, minf(width - 36.0, pl.x + pl.vx * dt))
	pl.y = maxf(60.0, minf(HEIGHT - 46.0, pl.y + pl.vy * dt))

	if tall():
		_climb(input, dt)
	else:
		pl.h = CRUISE
		pl.vh = 0.0

	_introducing = intro > 0
	if _introducing:
		# The press that skips the intro does nothing else, so it never costs a bomb
		intro = 0.0 if input.skip_intro or input.bomb_pressed else maxf(0.0, intro - dt)
	elif input.bomb_pressed:
		smart_bomb()
	if input.fire_held and pl.fire_cooldown <= 0 and not _introducing:
		_fire_weapons()


## Holds its height when nothing is pressed; a touch slider gives the height itself.
func _climb(input: CyberInput, dt: float) -> void:
	var pl := player
	var want := clampf(input.rise, -1.0, 1.0) * RISE_SPEED
	if input.height >= 0:
		want = clampf((lerpf(LOWEST, HIGHEST, input.height) - pl.h) * 9.0, -RISE_SPEED, RISE_SPEED)
	pl.vh = move_toward(pl.vh, want, RISE_PUSH * dt)
	var next := clampf(pl.h + pl.vh * dt, LOWEST, HIGHEST)
	if next == LOWEST or next == HIGHEST:
		pl.vh = 0.0
	pl.h = next


func _step_waves(dt: float) -> void:
	var pl := player
	for i in range(waves.size() - 1, -1, -1):
		var wave := waves[i]
		wave.r += WAVE_SPEED * dt
		if wave.r > WAVE_REACH * width / WIDTH:
			waves.remove_at(i)
		elif not wave.spent and pl.h < WAVE_TOP and absf(dist(pl.x - wave.x, pl.y - wave.y) - wave.r) < WAVE_HALF_DEPTH + PLAYER_HITBOX:
			wave.spent = true
			damage_player()


func _step_stage(dt: float) -> void:
	if _introducing:
		return # the stage starts once the camera is back
	if stage_transition_timer > 0:
		stage_transition_timer -= dt
		if stage_transition_timer <= 0:
			advance_to_stage(stage + 1)
		return
	if boss.active:
		return
	stage_timer += dt
	var waves: Array = CyberData.WAVES[stage]
	while wave_cursor < waves.size() and stage_timer >= waves[wave_cursor].time:
		var w: Dictionary = waves[wave_cursor]
		spawn_enemies(StringName(w.kind), int(w.count) + _extra_ships(int(w.count)), StringName(w.xPattern), StringName(w.get("dropKind", "")))
		wave_cursor += 1
	CyberHazards.schedule(self)
	# Stages 1 and 2 end when their guardian is down, stage 3 when its time is up
	var guarded := CyberGuardians.step(self, dt)
	if wave_cursor < waves.size() or guarded:
		return
	if guardian == null and stage_timer < stage_duration and not (enemies.is_empty() and stage_timer >= stage_duration - 3.0):
		return
	if stage < 3:
		stage_transition_timer = 2.6
		add_score(1500 * stage)
		sounds.push_back(&"stage_clear")
	else:
		boss.spawn(self)


func _step_enemies(dt: float) -> void:
	var pl := player
	var scroll := scroll_speed()
	var stage_diff: Dictionary = CyberData.STAGE_DIFFICULTY[stage]
	var spd: float = stage_diff.speed
	var fire: float = stage_diff.fire * _fire
	for i in range(enemies.size() - 1, -1, -1):
		var e := enemies[i]
		e.age += dt
		e.hit_flash = maxf(0.0, e.hit_flash - dt)
		var chief := is_guardian(e.kind)
		if chief:
			pass # flown by CyberGuardians.step
		elif e.sweeps:
			e.x += e.sweep_vx * dt
			e.y += (e.vy + sin(e.age * 3.4 + e.pattern_phase) * 40.0) * dt
			if (e.sweep_vx > 0 and e.x > width + 90.0) or (e.sweep_vx < 0 and e.x < -90.0):
				enemies.remove_at(i)
				continue
		else:
			match e.kind:
				&"scout":
					e.vx = sin(e.age * 4.2 + e.pattern_phase) * 125.0
					e.x = maxf(38.0, minf(width - 38.0, e.x + e.vx * dt))
					e.y += e.vy * dt
				&"interceptor":
					e.vx = cos(e.age * 3.6 + e.pattern_phase) * 160.0
					e.x = maxf(38.0, minf(width - 38.0, e.x + e.vx * dt))
					e.y += e.vy * dt
				&"heavy", &"cruiser":
					if e.y < (190.0 if e.kind == &"cruiser" else 230.0):
						e.y += e.vy * dt
					elif e.age > 10.5:
						e.y += e.vy * 1.4 * dt
					else:
						e.vx = sin(e.age * 1.8 + e.pattern_phase) * 90.0
						e.x = maxf(65.0, minf(width - 65.0, e.x + e.vx * dt))
				&"turret", &"battery":
					e.vy = scroll * GROUND_UNIT_SCROLL_FACTOR
					e.y += e.vy * dt
				_:
					e.y += e.vy * dt

		if e.y > HEIGHT + 65.0 and e.kind != &"hunter":
			enemies.remove_at(i)
			continue

		if not chief and e.kind != &"carrier" and _on_screen(e):
			e.fire_cooldown -= dt
			if e.fire_cooldown <= 0:
				_enemy_fires(e, spd, fire, scroll)

		if dist(pl.x - e.x, pl.y - e.y) < e.radius + 11.0:
			damage_player()
			e.hp -= 40.0
			if e.hp <= 0:
				_destroy_enemy(i)


func _enemy_fires(e: Enemy, spd: float, fire: float, scroll: float) -> void:
	var aim := atan2(player.y - e.y, player.x - e.x)
	match e.kind:
		&"scout", &"turret":
			var tank := e.kind == &"turret"
			for s: float in ([-0.12, 0.12] if stage == 3 or tank else [0.0]):
				push_enemy_bullet(e.x, e.y + 12.0, aim + s, (250.0 if tank else 235.0) * spd, &"enemy_orb", 6.0, 4.5)
			if tank:
				# tanks keep their shots per pass, tied to the scrolling deck
				e.fire_cooldown = 1.85 * (TURRET_DESIGN_VY / (scroll * GROUND_UNIT_SCROLL_FACTOR)) * fire
			else:
				e.fire_cooldown = 1.95 * fire * ORB_PACE
		&"battery":
			# A tight salvo of violet balls, which cannot be shot down: sidestep it
			for s: float in [-0.16, 0.0, 0.16]:
				push_enemy_bullet(e.x, e.y + 14.0, aim + s, 225.0 * spd, &"boss_plasma", 7.0, 4.8)
			e.fire_cooldown = 2.7 * (TURRET_DESIGN_VY / (scroll * GROUND_UNIT_SCROLL_FACTOR)) * fire
		&"interceptor":
			for s: float in [-0.14, 0.14]:
				push_enemy_bullet(e.x, e.y + 12.0, aim + s, 270.0 * spd, &"enemy_needle", 5.5, 4.2)
			e.fire_cooldown = 1.65 * fire
		&"heavy":
			for s: float in ([-0.4, -0.2, 0.0, 0.2, 0.4] if stage == 3 else [-0.28, 0.0, 0.28]):
				push_enemy_bullet(e.x, e.y + 18.0, aim + s, 240.0 * spd, &"enemy_orb", 6.5, 4.5)
			e.fire_cooldown = 1.8 * fire * ORB_PACE
		&"cruiser":
			var half := 3 if stage == 3 else 2
			for k in range(-half, half + 1):
				push_enemy_bullet(e.x, e.y + 24.0, aim + k * 0.2, 235.0 * spd, &"boss_plasma", 7.0, 4.8)
			e.fire_cooldown = 2.05 * fire


static func impact_color(kind: StringName) -> int:
	return 0x7dd3fc if kind == &"laser" else 0x86efac if kind == &"missile" else 0xfde68a


## Whether a shot is at the ship's own height, within `reach`. Always, where heights do not count.
func level_with(b: Bullet, reach: float) -> bool:
	return not tall() or absf(player.h - b.h) < reach


func _step_bullets(dt: float) -> void:
	var pl := player
	for i in range(bullets.size() - 1, -1, -1):
		# a hit can clear shots from the list on the way (the transformation, a lost ship)
		if i >= bullets.size():
			continue
		var b := bullets[i]
		if b.kind == &"missile":
			_steer_missile(b, dt)
			if tall() and enemies.is_empty():
				b.to_h = boss.core_height()
				b.vh = 260.0
		if tall():
			b.h = move_toward(b.h, b.to_h, b.vh * dt)
		b.x += b.vx * dt
		b.y += b.vy * dt
		b.life -= dt
		if b.life <= 0 or b.x < -30.0 or b.x > width + 30.0 or b.y < -30.0 or b.y > HEIGHT + 30.0 \
				or (not hazards.is_empty() and CyberHazards.stops_bullet(self, b)):
			bullets.remove_at(i)
			continue
		if b.from_player:
			if (_hit_enemies(b) or boss.take_shot(self, b)) and i < bullets.size():
				bullets.remove_at(i)
		elif dist(pl.x - b.x, pl.y - b.y) < b.radius + PLAYER_HITBOX and level_with(b, b.radius + PLAYER_HITBOX):
			bullets.remove_at(i)
			var held := pl.shield > 0 or pl.invuln_timer > 0 or pl.aegis_charges > 0
			damage_player()
			if held:
				pl.shield_flash = SHIELD_FLASH_TIME


## True when the shot is spent on an enemy.
func _hit_enemies(b: Bullet) -> bool:
	for k in range(enemies.size() - 1, -1, -1):
		var e := enemies[k]
		if dist(b.x - e.x, b.y - e.y) >= e.radius + b.radius or b.pierced.has(e.id):
			continue
		var passes := b.pierced.size()
		e.hp -= b.damage * LASER_PIERCE[passes]
		e.hit_flash = 0.08
		add_fx(&"hit", b.x, b.y, impact_color(b.kind))
		add_sparks(b.x, b.y, 4, 0x38bdf8 if b.kind == &"laser" else 0xfbbf24, 40, 120, 2.0)
		if e.hp <= 0:
			_destroy_enemy(k)
		if b.kind == &"laser" and not is_guardian(e.kind) and passes < LASER_PIERCE.size() - 1:
			b.pierced.push_back(e.id) # the beam goes on through, weaker with every hull
			return false
		return true
	return false


func _step_power_ups(dt: float) -> void:
	var pl := player
	for i in range(power_ups.size() - 1, -1, -1):
		var pu := power_ups[i]
		pu.age += dt
		var to_x := pl.x - pu.x
		var to_y := pl.y - pu.y
		var d := dist(to_x, to_y)
		if d < MAGNET_RADIUS and not defeated and d > 1e-3:
			# the closer it gets, the faster it homes in on the ship
			var pull := minf(d, (260.0 + (1.0 - d / MAGNET_RADIUS) * 420.0) * dt)
			pu.x += to_x / d * pull
			pu.y += to_y / d * pull
		else:
			pu.y += pu.vy * dt
			pu.x += sin(pu.age * 3.0) * 28.0 * dt
		if pu.kind == &"weapon":
			pu.cycle_timer -= dt
			if pu.cycle_timer <= 0:
				pu.cycle_timer = 2.2
				pu.weapon_color = &"laser" if pu.weapon_color == &"vulcan" else &"vulcan"
		if dist(pl.x - pu.x, pl.y - pu.y) < 30.0:
			_collect(pu)
			power_ups.remove_at(i)
		elif pu.y > HEIGHT + 40.0:
			power_ups.remove_at(i)
