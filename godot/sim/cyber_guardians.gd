class_name CyberGuardians
extends RefCounted
## The guardians that close stages 1 and 2. They live in `world.enemies` as kinds of their own;
## only their flight and attacks are here.
##
## Stage 1: one slow gunship that alternates an aimed fan with a curtain that has a gap, and calls
## two fighters in below half HP. Stage 2: a pair of hunters that shoot from both sides and then dive
## along lanes marked beforehand; the survivor of the pair is faster.

const TIME := 105.0
## The waves stop this long before it, so the arena is nearly clear when it arrives.
const WARNING := 3.0
const GATE_Y := 165.0
const ESCORT_EVERY := 13.0
const CURTAIN_COLS := 11
## columns left open in the curtain: about 170 px
const CURTAIN_GAP := 3
const HUNTER_Y := 150.0
const HUNTER_SIDE := 165.0
## How long the lanes stay marked before the dive.
const HUNTER_WINDUP := 1.1
const HUNTER_DIVE_SPEED := 860.0
const HUNTER_LANE := 44.0


class State:
	var stage: int
	## warning, fight or down
	var phase := &"warning"
	var timer := WARNING
	var max_hp := 1.0
	## gunship: attack number; hunters: which of the pair dives at the ship next
	var cycle := 0
	## column where the next curtain opens
	var gap := 0
	var escort := 2.0
	## volley, windup or dive
	var move := &"volley"


## Starts, runs and ends the fight. True while the stage has to wait for it.
static func step(w: CyberWorld, dt: float) -> bool:
	if w.stage == 3:
		return false
	var g := w.guardian
	if g == null:
		if w.stage_timer < TIME - WARNING:
			return true
		w.guardian = State.new()
		w.guardian.stage = w.stage
		w.sounds.push_back(&"warning")
		return true
	if g.phase == &"warning":
		g.timer -= dt
		if g.timer <= 0:
			_enter(w, g)
		return true
	if g.phase == &"down":
		return false
	var alive: Array[CyberWorld.Enemy] = []
	for e in w.enemies:
		if CyberWorld.is_guardian(e.kind):
			alive.push_back(e)
	if not alive.is_empty():
		if g.stage == 1:
			_run_gate(w, g, alive[0], dt)
		else:
			_run_hunters(w, g, alive, dt)
		return true
	# Down: whatever it left in the air goes with it
	g.phase = &"down"
	w.clear_enemy_bullets()
	w.shake(0.4)
	w.hitstop = 0.06
	return false


static func _enter(w: CyberWorld, g: State) -> void:
	g.phase = &"fight"
	g.timer = 2.4
	var kind := &"guardian" if g.stage == 1 else &"hunter"
	var cfg: Dictionary = CyberData.GUARDIAN_STATS[kind]
	# HP by the weapon level the player arrives with, so the fight takes about as long for everyone
	var hp := CyberWorld.jround(cfg.hp * w.hp_scale() * CyberData.GUARDIAN_HP_BY_LEVEL[clampi(w.player.weapon_level, 1, 4) - 1])
	var xs: Array[float] = [w.width / 2]
	if g.stage == 2:
		xs = [HUNTER_SIDE * w.width / CyberWorld.WIDTH, w.width - HUNTER_SIDE * w.width / CyberWorld.WIDTH]
	g.max_hp = hp * xs.size()
	g.cycle = 0 if g.stage == 1 else 2
	for i in xs.size():
		var e := CyberWorld.Enemy.new()
		e.id = w.next_id
		w.next_id += 1
		e.kind = kind
		e.x = xs[i]
		e.y = -90.0
		e.vy = 130.0
		e.radius = cfg.radius
		e.hp = hp
		e.max_hp = hp
		e.fire_cooldown = 2.4 + i * 0.7
		e.pattern_phase = i
		e.score_value = int(cfg.score)
		w.enemies.push_back(e)


## HP left of the guardian on the field, 0..1, or −1 when there is none.
static func health(w: CyberWorld) -> float:
	if w.guardian == null or w.guardian.phase != &"fight":
		return -1.0
	var hp := 0.0
	for e in w.enemies:
		if CyberWorld.is_guardian(e.kind):
			hp += maxf(0.0, e.hp)
	return hp / w.guardian.max_hp


## A wider field has more columns, about as far apart.
static func curtain_cols(w: CyberWorld) -> int:
	return roundi((w.width - 80.0) / (CyberWorld.WIDTH - 80.0) * (CURTAIN_COLS - 1)) + 1


static func _curtain_x(w: CyberWorld, col: int) -> float:
	return 40.0 + (float(col) / (curtain_cols(w) - 1)) * (w.width - 80.0)


static func _in_gap(col: int, gap: int) -> bool:
	return absi(col - gap) <= (CURTAIN_GAP - 1) / 2.0


static func _run_gate(w: CyberWorld, g: State, e: CyberWorld.Enemy, dt: float) -> void:
	var pl := w.player
	var fire: float = CyberData.STAGE_DIFFICULTY[1].fire * w.fire_scale()
	if e.y < GATE_Y:
		e.y = minf(GATE_Y, e.y + e.vy * dt)
		g.timer = 0.0
		return
	g.timer += dt
	e.vx = cos(g.timer * 0.55) * 82.0
	e.x = maxf(150.0, minf(w.width - 150.0, e.x + e.vx * dt))
	var wounded := e.hp <= e.max_hp / 2
	if wounded:
		g.escort -= dt
		if g.escort <= 0:
			g.escort = ESCORT_EVERY
			w.spawn_enemies(&"interceptor", 2, &"spread")
	e.fire_cooldown -= dt
	if e.fire_cooldown > 0:
		return
	if g.cycle % 2 == 0:
		var aim := atan2(pl.y - e.y, pl.x - e.x)
		var n := 11 if wounded else 9
		for i in n:
			w.push_enemy_bullet(e.x, e.y + 40.0, aim + (i - (n - 1) / 2.0) * 0.14, 230.0, &"enemy_orb", 6.5, 5.0)
		# The next curtain opens to one side of the ship, never straight over it, never far
		var at := int(CyberWorld.jround((pl.x - 40.0) / (w.width - 80.0) * (curtain_cols(w) - 1)))
		g.gap = clampi(at + (-3 if at > (curtain_cols(w) - 1) / 2.0 else 3), 1, curtain_cols(w) - 2)
	else:
		for c in curtain_cols(w):
			if not _in_gap(c, g.gap):
				w.push_enemy_bullet(_curtain_x(w, c), e.y + 40.0, PI / 2, 190.0, &"boss_plasma", 7.0, 6.0)
	g.cycle += 1
	e.fire_cooldown = (1.9 if wounded else 2.3) * fire


static func _home(w: CyberWorld, e: CyberWorld.Enemy) -> float:
	var side := HUNTER_SIDE * w.width / CyberWorld.WIDTH
	return side if e.pattern_phase == 0 else w.width - side


static func _run_hunters(w: CyberWorld, g: State, pair: Array[CyberWorld.Enemy], dt: float) -> void:
	var pl := w.player
	var alone := pair.size() == 1
	var pace := 1.35 if alone else 1.0
	var fire: float = CyberData.STAGE_DIFFICULTY[2].fire * w.fire_scale()
	if g.move == &"windup":
		g.timer -= dt # the pair holds still while its lanes are marked
		if g.timer <= 0:
			g.move = &"dive"
		return
	if g.move == &"volley":
		g.timer = w.cool_down(g.timer, dt * pace)
		var settled := true
		for e in pair:
			var want_x := _home(w, e) + sin(w.elapsed * 1.3 + e.pattern_phase * PI) * 60.0
			var want_y := HUNTER_Y + sin(w.elapsed * 1.9 + e.pattern_phase) * 18.0
			var k := 1.0 - exp(-dt * 3.2 * pace)
			var nx := e.x + (want_x - e.x) * k
			var ny := e.y + (want_y - e.y) * k
			e.vx = (nx - e.x) / maxf(dt, 1e-4)
			e.vy = (ny - e.y) / maxf(dt, 1e-4)
			e.x = nx
			e.y = ny
			if e.y < HUNTER_Y - 40.0:
				settled = false
				continue
			e.fire_cooldown -= dt * pace
			if e.fire_cooldown > 0:
				continue
			var aim := atan2(pl.y - e.y, pl.x - e.x)
			for s: float in ([-0.26, -0.09, 0.09, 0.26] if alone else [-0.15, 0.0, 0.15]):
				w.push_enemy_bullet(e.x, e.y + 24.0, aim + s, 265.0, &"enemy_needle", 5.8, 4.6)
			e.fire_cooldown = 1.5 * fire
		if g.timer > 0 or not settled:
			return
		# Mark the lanes: one hunter dives through the ship's place, the other across its own side
		g.move = &"windup"
		g.timer = HUNTER_WINDUP
		for i in pair.size():
			var e := pair[i]
			var dx := (pl.x if i == g.cycle % pair.size() else w.width - _home(w, e)) - e.x
			var dy := pl.y - e.y
			var d := CyberWorld.dist(dx, dy)
			# a dive always runs down the screen, never flatter than about 40 degrees
			var uy := maxf(0.64, dy / (d if d != 0.0 else 1.0))
			var ux := signf(dx) * sqrt(1.0 - uy * uy) * minf(1.0, absf(dx) / 30.0)
			var n := CyberWorld.dist(ux, uy)
			e.vx = ux / n * HUNTER_DIVE_SPEED
			e.vy = uy / n * HUNTER_DIVE_SPEED
		w.sounds.push_back(&"dash")
		return
	var done := true
	for e in pair:
		e.x += e.vx * dt
		e.y += e.vy * dt
		if e.y < CyberWorld.HEIGHT + 90.0:
			done = false
	if not done:
		return
	# Off the bottom: they come back in from the top on their own sides
	for e in pair:
		e.x = _home(w, e)
		e.y = -80.0
		e.vx = 0.0
		e.vy = 0.0
		e.fire_cooldown = 1.2 + e.pattern_phase * 0.6
	g.cycle += 1
	g.move = &"volley"
	g.timer = 4.6


static func telegraphs(w: CyberWorld, out: Array[CyberWorld.Telegraph]) -> void:
	var g := w.guardian
	if g == null or g.phase != &"fight":
		return
	for e in w.enemies:
		if e.kind == &"guardian":
			if e.y < GATE_Y or e.fire_cooldown > CyberWorld.TELEGRAPH_TIME:
				continue
			if g.cycle % 2 == 0:
				out.push_back(CyberWorld.muzzle(e.x, e.y + 40.0, e.fire_cooldown, 1.7, &"orb"))
			else:
				for c in curtain_cols(w):
					if not _in_gap(c, g.gap):
						out.push_back(CyberWorld.muzzle(_curtain_x(w, c), e.y + 40.0, e.fire_cooldown, 0.75, &"plasma"))
		elif e.kind == &"hunter":
			if g.move == &"windup":
				var reach := (CyberWorld.HEIGHT + 60.0 - e.y) / maxf(1.0, e.vy)
				var t := CyberWorld.Telegraph.new()
				t.kind = &"dive"
				t.x = e.x
				t.y = e.y
				t.x2 = e.x + e.vx * reach
				t.y2 = e.y + e.vy * reach
				t.half_width = HUNTER_LANE
				t.progress = 1.0 - maxf(0.0, g.timer) / HUNTER_WINDUP
				out.push_back(t)
			elif g.move == &"volley" and e.y > HUNTER_Y - 40.0 and e.fire_cooldown <= CyberWorld.TELEGRAPH_TIME:
				out.push_back(CyberWorld.muzzle(e.x, e.y + 24.0, e.fire_cooldown, 1.1, &"needle"))


## Puts a fresh stage right before its guardian (developer shortcut and tests).
static func skip_to(w: CyberWorld) -> void:
	w.stage_timer = TIME - WARNING
	w.wave_cursor = CyberWorld.NEVER
	w.hazard_cursor = CyberWorld.NEVER
	w.intro = 0.0
