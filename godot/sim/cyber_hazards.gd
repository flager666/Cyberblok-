class_name CyberHazards
extends RefCounted
## What sets the stages apart besides their waves. Stage 1: firewalls with one gap to fly through.
## Stage 2: orbital scrap that hurts to touch but stops everyone's bullets. Stage 3: WITEK's beams.
## Every hazard is announced for over a second, leaves a way through and takes one shield segment.

const PLAYER_RADIUS := 9.0
const BARRIER_WARN := 1.6
const BARRIER_SPEED := 150.0
const BARRIER_HALF_HEIGHT := 9.0
const BARRIER_HALF_GAP := 85.0
## A moving gap slides at this speed and turns back after this much to either side.
const BARRIER_GAP_SPEED := 45.0
const BARRIER_GAP_TRAVEL := 90.0
const DEBRIS_WARN := 1.2
const DEBRIS_SPEED := 92.0
const BEAM_WARN := 1.35
const BEAM_FIRE := 0.65
const BEAM_HALF_WIDTH := 24.0


class Hazard:
	var id: int
	## barrier, debris or beam
	var kind: StringName
	## seconds of warning left; the hazard does nothing until it runs out
	var warn: float
	## already hurt the ship once: harmless from now on
	var spent := false
	## debris: centre; beam: entry point on the arena's edge; barrier: only y
	var x := 0.0
	var y := 0.0
	# barrier
	var gap_x := 0.0
	var gap_v := 0.0
	var gap_min := 0.0
	var gap_max := 0.0
	# debris
	var vx := 0.0
	var vy := 0.0
	var radius := 0.0
	var hp := 0.0
	var max_hp := 0.0
	var hit_flash := 0.0
	## points inside, 0 for plain scrap
	var loot := 0
	var age := 0.0
	# beam: unit direction and seconds of fire left
	var dx := 0.0
	var dy := 0.0
	var fire := 0.0


static func _add(w: CyberWorld, def: Dictionary) -> void:
	var h := Hazard.new()
	h.id = w.next_id
	w.next_id += 1
	h.kind = StringName(def.kind)
	match h.kind:
		&"barrier":
			var lo := BARRIER_HALF_GAP + 30.0
			h.warn = BARRIER_WARN
			h.y = -BARRIER_HALF_HEIGHT
			h.gap_x = def.gapX * w.width / CyberWorld.WIDTH
			h.gap_v = def.get("moving", 0) * BARRIER_GAP_SPEED
			h.gap_min = maxf(lo, h.gap_x - BARRIER_GAP_TRAVEL)
			h.gap_max = minf(w.width - lo, h.gap_x + BARRIER_GAP_TRAVEL)
		&"debris":
			h.warn = DEBRIS_WARN
			h.x = def.x
			if not def.has("wide"):
				h.x *= w.width / CyberWorld.WIDTH
			h.radius = def.radius
			h.y = -h.radius - 10.0 + def.dy
			h.vx = def.get("vx", 0.0)
			h.vy = DEBRIS_SPEED
			h.hp = CyberWorld.jround(h.radius * 5.5)
			h.max_hp = h.hp
			h.loot = int(def.get("loot", 0))
		_:
			var pl := w.player
			var down: bool = def.across == "down"
			var size := w.width if down else CyberWorld.HEIGHT
			# Numbers are offsets from the ship; one that would fall outside goes to its other side
			var own := pl.x if down else pl.y
			var at := own
			if def.at is not String:
				var off: float = def.at if down else -def.at
				at = own + off
				if at < 30.0 or at > size - 30.0:
					at = own - off
				if at < 30.0 or at > size - 30.0:
					return
			var tilt: float = def.get("tilt", 0.0)
			h.warn = BEAM_WARN
			h.fire = BEAM_FIRE
			h.dx = sin(tilt) if down else cos(tilt)
			h.dy = cos(tilt) if down else sin(tilt)
			# A tilted beam still runs through the point it was aimed at
			h.x = at - h.dx / h.dy * pl.y if down else 0.0
			h.y = 0.0 if down else at - h.dy / h.dx * pl.x
	w.hazards.push_back(h)


static func beam_distance(h: Hazard, x: float, y: float) -> float:
	return absf((x - h.x) * h.dy - (y - h.y) * h.dx)


## Launches the stage's hazards on time. Called while the stage clock runs.
static func schedule(w: CyberWorld) -> void:
	var events: Array = CyberData.HAZARDS[w.stage]
	while w.hazard_cursor < events.size() and w.stage_timer >= events[w.hazard_cursor].time:
		var ev: Dictionary = events[w.hazard_cursor]
		w.hazard_cursor += 1
		if w.stage_timer - ev.time > 1.0:
			continue # the clock was moved past it
		for def: Dictionary in ev.items:
			_add(w, def)
		if w.width > CyberWorld.WIDTH:
			for def: Dictionary in CyberData.wide_debris(w.stage, ev.time):
				_add(w, def.merged({"wide": true}))
		w.sounds.push_back(&"beam_charge" if ev.items[0].kind == "beam" else &"hazard")
		if w.stage == 3:
			w.glitch = 0.55


## Moves the hazards and hurts the ship; each one at most once.
static func step(w: CyberWorld, dt: float) -> void:
	w.glitch = maxf(0.0, w.glitch - dt)
	var pl := w.player
	for i in range(w.hazards.size() - 1, -1, -1):
		var h := w.hazards[i]
		if h.warn > 0:
			h.warn -= dt
			if h.warn <= 0 and h.kind == &"beam":
				w.sounds.push_back(&"beam_fire")
				w.shake(0.12)
			continue
		var touches := false
		match h.kind:
			&"barrier":
				h.y += BARRIER_SPEED * dt
				h.gap_x += h.gap_v * dt
				if h.gap_x <= h.gap_min:
					h.gap_v = absf(h.gap_v)
				elif h.gap_x >= h.gap_max:
					h.gap_v = -absf(h.gap_v)
				if h.y > CyberWorld.HEIGHT + 30.0:
					w.hazards.remove_at(i)
					continue
				touches = absf(pl.y - h.y) < BARRIER_HALF_HEIGHT + PLAYER_RADIUS \
					and absf(pl.x - h.gap_x) > BARRIER_HALF_GAP - PLAYER_RADIUS
			&"debris":
				h.age += dt
				h.hit_flash = maxf(0.0, h.hit_flash - dt)
				h.x += h.vx * dt
				h.y += h.vy * dt
				if h.hp <= 0:
					_crack(w, h)
					w.hazards.remove_at(i)
					continue
				if h.y > CyberWorld.HEIGHT + h.radius + 20.0:
					w.hazards.remove_at(i)
					continue
				touches = CyberWorld.dist(pl.x - h.x, pl.y - h.y) < h.radius + PLAYER_RADIUS
			_:
				h.fire -= dt
				if h.fire <= 0:
					w.hazards.remove_at(i)
					continue
				touches = beam_distance(h, pl.x, pl.y) < BEAM_HALF_WIDTH + PLAYER_RADIUS
		if touches and not h.spent and pl.invuln_timer <= 0:
			h.spent = true
			w.damage_player()
			if h.kind == &"debris":
				h.hp = 0.0


static func _crack(w: CyberWorld, h: Hazard) -> void:
	w.add_fx(&"explosion", h.x, h.y)
	w.sounds.push_back(&"explosion")
	w.add_sparks(h.x, h.y, 16, 0xfde68a if h.loot > 0 else 0x94a3b8, 60, 220, 3.6)
	if h.loot > 0:
		w.add_score(h.loot)


## Walls and scrap stop shots from both sides. True if the bullet is gone.
static func stops_bullet(w: CyberWorld, b: CyberWorld.Bullet) -> bool:
	for h in w.hazards:
		if h.warn > 0:
			continue
		if h.kind == &"barrier":
			# bullets cover up to ~47 px a step: check the whole way, not just where it ended up
			if absf(b.y - h.y) < BARRIER_HALF_HEIGHT + absf(b.vy) / 120.0 and absf(b.x - h.gap_x) > BARRIER_HALF_GAP:
				if b.from_player:
					w.add_fx(&"hit", b.x, h.y, 0xff4d6d)
				return true
		elif h.kind == &"debris":
			if h.hp <= 0 or h.y < -h.radius:
				continue
			if CyberWorld.dist(b.x - h.x, b.y - h.y) < h.radius + b.radius * 0.5:
				if b.from_player:
					h.hp -= b.damage
					h.hit_flash = 0.08
				w.add_fx(&"hit", b.x, b.y, 0xcbd5e1)
				return true
	return false
