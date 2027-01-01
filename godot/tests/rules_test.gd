extends SceneTree
## The rules of the fight, case by case (from the old game's src/game/cyber*.test.ts).
##   godot --headless --path godot -s tests/rules_test.gd

const DT := 1.0 / 60.0
var _failed := 0
var _checks := 0
var _case := ""


func _initialize() -> void:
	CyberRecords.path = "user://cyber_test.cfg"
	for m in get_method_list():
		if (m.name as String).begins_with("test_"):
			_case = m.name
			call(m.name)
	DirAccess.remove_absolute(ProjectSettings.globalize_path(CyberRecords.path))
	print("rules: %d checks, %s" % [_checks, "OK" if _failed == 0 else "%d FAILED" % _failed])
	quit(1 if _failed else 0)


func ok(value: bool, what: String) -> void:
	_checks += 1
	if not value:
		_failed += 1
		print("%s: %s" % [_case, what])


func same(got: Variant, want: Variant, what: String) -> void:
	ok(is_equal_approx(got, want) if got is float or want is float else got == want, "%s is %s, not %s" % [what, got, want])


func world(level := &"normal", options := {}) -> CyberWorld:
	return CyberWorld.new(level, options)


## A fight with nothing on the screen and no waves to come.
func empty(level := &"normal", options := {}) -> CyberWorld:
	var w := world(level, options)
	w.wave_cursor = CyberWorld.NEVER
	w.hazard_cursor = CyberWorld.NEVER
	w.player.invuln_timer = 0.0
	return w


func run_for(w: CyberWorld, seconds: float, input := CyberInput.new(), dt := DT) -> void:
	for i in roundi(seconds / dt):
		w.step(dt, input)


func boss_world(phase := 1, fraction := 0.6, level := &"normal") -> CyberWorld:
	var w := world(level)
	w.boss.spawn(w)
	w.boss.entering = false
	w.boss.y = w.boss.target_y
	if phase > 1:
		w.boss.set_mech_phase(phase, fraction)
	return w


func enemy(w: CyberWorld, kind: StringName, x: float, y: float) -> CyberWorld.Enemy:
	w.spawn_enemies(kind, 1, &"center")
	var e: CyberWorld.Enemy = w.enemies.back()
	e.x = x
	e.y = y
	return e


func shot(w: CyberWorld, kind: StringName, x: float, y: float, vy := -760.0) -> CyberWorld.Bullet:
	w._push_bullet(x, y, 0.0, vy, 7.0, 13.0, true, kind, 2.0)
	return w.bullets.back()


func test_start_with_one_shot_whatever_the_skill() -> void:
	for skill in [0, 6]:
		var w := world(&"normal", {"skrypty": skill})
		same(w.player.weapon_level, 1, "level")
		ok(not w.player.has_missiles, "no missiles")
		var input := CyberInput.new()
		input.fire_held = true
		w.step(DT, input)
		same(w.bullets.size(), 1, "shots")


func test_story_bonuses() -> void:
	var w := world(&"normal", {"firewall": true, "server_cooled": true, "biological_reset": true})
	same(w.player.max_shield, 5, "shield")
	same(w.player.bombs, 4, "bombs")


func test_hit_costs_shield_then_ship_and_upgrade() -> void:
	var w := empty()
	w.player.weapon_level = 3
	w.damage_player()
	same([w.player.shield, w.player.lives, w.player.weapon_level], [1, 3, 3], "after a held hit")
	w.player.invuln_timer = 0.0
	w.player.shield = 0
	w.damage_player()
	same([w.player.shield, w.player.lives, w.player.weapon_level], [2, 2, 2], "after a lost ship")
	for i in 2:
		w.player.invuln_timer = 0.0
		w.player.shield = 0
		w.damage_player()
	ok(w.defeated, "defeat after the third ship")


func test_bomb_clears_bullets_and_hurts() -> void:
	var w := empty()
	enemy(w, &"heavy", 200, 200)
	enemy(w, &"cruiser", 400, 200)
	for i in 10:
		w.push_enemy_bullet(300, 300, i, 100, &"boss_plasma", 7)
	ok(w.smart_bomb(), "went off")
	same(w.bullets.size(), 0, "bullets left")
	same(w.enemies.size(), 1, "enemies left")
	ok(not w.smart_bomb(), "no second bomb during the wave")


func test_kills_are_reported_and_leavers_are_not() -> void:
	var w := empty()
	var e := enemy(w, &"scout", 300, 300)
	e.hp = 1.0
	shot(w, &"vulcan", 300, 325)
	run_for(w, 0.1)
	same(w.enemies.size(), 0, "enemies")
	var away := enemy(w, &"carrier", 300, CyberWorld.HEIGHT + 64)
	run_for(w, 0.1)
	same(w.enemies.size(), 0, "left")
	ok(not w.kills.has(away.id), "a leaver is no kill")


func test_capsules() -> void:
	var w := empty()
	for kind: StringName in [&"missile", &"weapon", &"weapon", &"weapon", &"weapon", &"shield_max", &"shield_max", &"shield_max", &"speed", &"bomb"]:
		var pu := CyberWorld.PowerUp.new()
		pu.kind = kind
		pu.weapon_color = &"vulcan"
		w._collect(pu)
	ok(w.player.has_missiles and w.player.speed_boost, "missiles and speed")
	same(w.player.weapon_level, 4, "top level")
	same(w.player.max_shield, 4, "two extra segments at most")
	same(w.player.bombs, 4, "bombs")
	w.player.shield = 0
	w.damage_player()
	ok(not w.player.speed_boost and not w.player.has_missiles, "lost with the ship")
	same(w.player.max_shield, 4, "segments stay")


func test_magnet() -> void:
	var w := empty()
	for dx: float in [100.0, 300.0]:
		var pu := CyberWorld.PowerUp.new()
		pu.kind = &"bomb"
		pu.x = w.player.x - dx
		pu.y = w.player.y
		w.power_ups.push_back(pu)
	run_for(w, 0.4)
	same(w.player.bombs, 4, "the near one is caught")
	same(w.power_ups.size(), 1, "the far one drifts on")


func test_stage_schedule() -> void:
	for n in [1, 2, 3]:
		var weapons := 0
		var batteries := 0
		var last := 0.0
		for ev: Dictionary in CyberData.WAVES[n]:
			ok(ev.time >= last, "waves in order")
			last = ev.time
			weapons += 1 if ev.get("dropKind", "") == "weapon" else 0
			if ev.kind == "battery":
				batteries += 1
				same(int(ev.count), 1, "batteries come alone")
		same(weapons, 2 if n == 3 else 1, "weapon capsules in stage %d" % n)
		same(batteries, 2, "batteries in stage %d" % n)
		ok(last < CyberGuardians.TIME + 15, "waves end in time")


func test_sweep_waves_cross_the_screen() -> void:
	var w := empty()
	w.spawn_enemies(&"scout", 1, &"sweep_left")
	ok(w.enemies[0].x < 0, "enters from the left")
	run_for(w, 2.0)
	ok(w.enemies[0].x > 300, "has crossed half of it")


func test_combo() -> void:
	same(CyberWorld.combo_multiplier(0), 1.0, "none")
	same(CyberWorld.combo_multiplier(4), 1.5, "four")
	same(CyberWorld.combo_multiplier(100), 4.0, "top")
	var w := empty()
	w.combo = 5
	w.combo_timer = CyberWorld.COMBO_WINDOW
	run_for(w, 2.0)
	same(w.combo, 5, "holds")
	run_for(w, 0.6)
	same(w.combo, 0, "runs out")
	w.combo = 5
	w.combo_timer = 2.0
	w.damage_player()
	same(w.combo, 0, "breaks on a hit")


func test_laser_pierces_three_and_vulcan_stops() -> void:
	for kind: StringName in [&"laser", &"vulcan"]:
		var w := empty()
		var row: Array[CyberWorld.Enemy] = []
		for i in 4:
			var e := enemy(w, &"cruiser", 300, 500 - i * 110)
			e.age = -100.0
			row.push_back(e)
		var b := shot(w, kind, 300, 620, -940)
		b.damage = 20
		var hp := row[0].hp
		for i in 40:
			for e in row:
				e.y = 500 - row.find(e) * 110
				e.x = 300
			w.step(DT, CyberInput.new())
			w.bullets = w.bullets.filter(func(q: CyberWorld.Bullet) -> bool: return q.from_player)
		var lost: Array = row.map(func(e: CyberWorld.Enemy) -> float: return hp - e.hp)
		same(lost, [20.0, 15.0, 10.0, 0.0] if kind == &"laser" else [20.0, 0.0, 0.0, 0.0], "%s damage" % kind)


func test_orange_balls_can_be_shot_down_at_any_frame_rate() -> void:
	for dt: float in [1.0 / 144, 1.0 / 60, 1.0 / 20]:
		for kind: StringName in [&"vulcan", &"laser", &"missile"]:
			for ball: StringName in [&"enemy_orb", &"boss_plasma"]:
				var w := empty()
				w.push_enemy_bullet(340, 300, PI / 2, 240, ball, 6.5)
				w.push_enemy_bullet(340, 250, PI / 2, 240, ball, 6.5)
				w.player.x = 100
				shot(w, kind, 340, 600, -940)
				run_for(w, 0.5, CyberInput.new(), dt)
				var mine := 0
				for b in w.bullets:
					mine += 1 if b.from_player else 0
				if ball == &"enemy_orb":
					same(w.bullets.size(), 1, "one ball gone with the %s shot" % kind)
					same(mine, 0, "the shot is spent")
				else:
					same(w.bullets.size(), 3, "violet balls fly on")


func test_missiles_steer() -> void:
	var w := empty()
	var e := enemy(w, &"carrier", 200, 200)
	e.vy = 0.0
	var m := shot(w, &"missile", 340, 600, -560)
	m.damage = 5
	for i in 80:
		w.step(DT, CyberInput.new())
	ok(e.hp < e.max_hp, "hits a target off its line")


func test_ground_units_ride_the_deck() -> void:
	var w := empty()
	var e := enemy(w, &"turret", 300, 100)
	run_for(w, 1.0)
	ok(absf(e.y - 100 - 145 * CyberWorld.GROUND_UNIT_SCROLL_FACTOR) < 0.01, "moved with the deck")


func test_battery_warns_and_fires_three_violet() -> void:
	var w := empty()
	enemy(w, &"battery", 300, 200)
	w.enemies[0].fire_cooldown = 0.3
	var t := w.telegraphs()
	same([t.size(), t[0].tone], [1, &"plasma"], "warning")
	run_for(w, 0.35)
	same(w.bullets.size(), 3, "balls")
	ok(w.bullets.all(func(b: CyberWorld.Bullet) -> bool: return not CyberWorld.can_shoot_down(b.kind)), "cannot be shot down")


func test_shield_shows_only_when_it_stops_a_shot() -> void:
	var w := empty()
	run_for(w, 0.2)
	same(w.player.shield_flash, 0.0, "unseen")
	w.push_enemy_bullet(w.player.x, w.player.y - 20, PI / 2, 200, &"boss_plasma", 7)
	run_for(w, 0.1)
	ok(w.player.shield_flash > 0, "lights up")
	run_for(w, 0.7)
	same(w.player.shield_flash, 0.0, "fades")


func test_difficulty() -> void:
	var hp := {}
	for level in CyberWorld.DIFFICULTIES:
		var w := empty(level)
		hp[level] = enemy(w, &"heavy", 300, 200).hp
	ok(hp[&"easy"] < hp[&"normal"] and hp[&"normal"] < hp[&"hard"], "HP")
	same(hp[&"normal"], 130.0, "normal changes nothing")
	var b := boss_world()
	b.set_difficulty(&"easy")
	same([b.boss.max_hp, b.player.max_shield], [17600.0, 3], "easier boss and a segment more")
	b.set_difficulty(&"normal")
	same([b.boss.max_hp, b.player.max_shield], [22000.0, 2], "and back")


func test_intro_holds_the_clock_and_a_bomb_press_only_skips_it() -> void:
	var w := world(&"normal", {"intros": true})
	var input := CyberInput.new()
	input.fire_held = true
	run_for(w, 1.0, input)
	same([w.stage_timer, w.bullets.size()], [0.0, 0], "waits")
	input.bomb_pressed = true
	w.step(DT, input)
	same([w.intro, w.player.bombs], [0.0, 3], "skipped for free")


func test_checkpoints() -> void:
	var w := world()
	w.player.weapon = &"laser"
	w.player.weapon_level = 3
	w.player.speed_boost = true
	w.player.bonus_shield = 1
	w.player.max_shield = 3
	w.score = 4200
	w.run.time = 50
	w.run.ships_lost = 2
	w.advance_to_stage(2)
	w.score = 9000
	var cp := w.retry_checkpoint()
	var again := world(&"hard")
	again.apply_checkpoint(cp)
	same([again.stage, again.player.weapon, again.player.weapon_level, again.player.max_shield, again.score], [2, &"laser", 3, 3, 4200], "loadout")
	same([again.run.ships_lost, again.run.retries, again.run.easiest], [2, 1, &"normal"], "losses stay")
	w.boss.spawn(w)
	again = world()
	again.apply_checkpoint(w.retry_checkpoint())
	ok(again.boss.active and again.boss.form == &"ship", "back at the boss")


func test_kartofel() -> void:
	var w := empty()
	w.player.shield = 0
	w.push_enemy_bullet(w.player.x + 100, w.player.y, 0, 0, &"enemy_orb", 6)
	w.push_enemy_bullet(w.player.x - 300, w.player.y, 0, 0, &"enemy_orb", 6)
	ok(w.kartofel_powerbank(), "works")
	same([w.player.shield, w.player.bombs, w.bullets.size()], [2, 4, 1], "shield, bomb, near shots gone")


func test_guardians_hold_the_stage() -> void:
	for n in [1, 2]:
		var w := world()
		if n == 2:
			w.advance_to_stage(2)
		CyberGuardians.skip_to(w)
		w.player.lives = 99
		run_for(w, 20.0)
		same([w.stage, w.stage_transition_timer], [n, 0.0], "still there")
		ok(CyberGuardians.health(w) > 0.5, "only scratched by its own dives")
		while not w.enemies.is_empty():
			w._destroy_enemy(0)
		run_for(w, 3.0)
		same(w.stage, n + 1, "next stage")


func test_curtain_gap_is_within_reach() -> void:
	var w := world()
	CyberGuardians.skip_to(w)
	w.player.lives = 99
	var input := CyberInput.new()
	var opened := 0
	var cycle := 0
	for i in 60 * 40:
		input.move_x = sin(i / 70.0)
		var x := w.player.x
		w.step(DT, input)
		if w.guardian and w.guardian.phase == &"fight" and w.guardian.cycle != cycle:
			cycle = w.guardian.cycle
			if cycle % 2 == 1:
				opened += 1
				ok(absf(CyberGuardians._curtain_x(w, w.guardian.gap) - x) < 250, "gap near the ship")
	ok(opened > 5, "enough curtains")


func test_hunters_mark_their_lanes() -> void:
	var w := world()
	w.advance_to_stage(2)
	CyberGuardians.skip_to(w)
	w.player.lives = 99
	var marked := 0.0
	for i in 60 * 14:
		w.step(DT, CyberInput.new())
		for t in w.telegraphs():
			if t.kind == &"dive":
				marked += DT / 2
		if w.guardian and w.guardian.move == &"dive":
			break
	ok(marked >= 1.0, "marked for %.2f s" % marked)


func test_hazards_per_stage() -> void:
	var kinds := {1: "barrier", 2: "debris", 3: "beam"}
	for n in [1, 2, 3]:
		for ev: Dictionary in CyberData.HAZARDS[n]:
			ok(ev.items.all(func(d: Dictionary) -> bool: return d.kind == kinds[n]), "kind in stage %d" % n)
			ok(ev.time < CyberGuardians.TIME - CyberGuardians.WARNING - 3, "over before the guardian")


func test_barrier_costs_one_segment_and_stops_bullets() -> void:
	var w := empty()
	CyberHazards._add(w, {"kind": "barrier", "gapX": 470.0})
	w.player.x = 200
	w.hazards[0].warn = 0.0
	w.hazards[0].y = w.player.y - 60
	shot(w, &"laser", 200, w.player.y - 20, -940)
	run_for(w, 0.05)
	same(w.bullets.size(), 0, "shot stopped")
	run_for(w, 1.0)
	same(w.player.shield, 1, "shield")


func test_debris_shelters_and_cracks() -> void:
	var w := empty()
	CyberHazards._add(w, {"kind": "debris", "x": 300.0, "dy": 0.0, "radius": 50.0, "loot": 600.0})
	var h := w.hazards[0]
	h.warn = 0.0
	h.y = 400
	w.push_enemy_bullet(300, 300, PI / 2, 300, &"boss_plasma", 7)
	run_for(w, 0.3)
	same(w.bullets.size(), 0, "stops the enemy's shot")
	h.hp = 1.0
	shot(w, &"vulcan", 300, h.y + 70)
	run_for(w, 0.1)
	same([w.hazards.size(), w.score], [0, 600], "loot")


func test_beams_warn_and_cost_one_segment() -> void:
	var w := empty()
	CyberHazards._add(w, {"kind": "beam", "across": "down", "at": "aimed"})
	run_for(w, CyberHazards.BEAM_WARN - 0.05)
	same(w.player.shield, 2, "still safe")
	run_for(w, 1.0)
	same([w.player.shield, w.hazards.size()], [1, 0], "hit once")


func test_ship_phase() -> void:
	var w := boss_world()
	w.player.lives = 99
	var plasma := 0
	var lo := 999.0
	var hi := 0.0
	for i in 60 * 8:
		w.step(DT, CyberInput.new())
		lo = minf(lo, w.boss.x)
		hi = maxf(hi, w.boss.x)
		for b in w.bullets:
			plasma += 1 if b.kind == &"boss_plasma" else 0
	ok(hi - lo > 100 and plasma > 0, "swings and shoots")


func test_transformation() -> void:
	var w := boss_world()
	w.push_enemy_bullet(100, 100, 0, 10, &"boss_plasma", 7)
	w.boss.damage_core(w, 99999)
	same([w.boss.form, w.boss.left_turret.destroyed, w.bullets.size()], [&"transforming", true, 0], "starts")
	var hp := w.boss.hp
	w.boss.damage_core(w, 5000)
	same(w.boss.hp, hp, "invulnerable")
	w.player.shield = 1
	run_for(w, CyberBoss.TRANSFORM_TIME + 0.4)
	same([w.boss.form, w.boss.phase, w.player.shield], [&"mech", 2, 1], "a mech, and the ship was safe")


func test_mech_moves() -> void:
	for phase in [2, 3]:
		var w := boss_world(phase, 0.6 if phase == 2 else 0.3)
		w.player.lives = 99
		var order: Array[String] = []
		var last := &"none"
		var last_dash := &"none"
		var rings := 0
		for i in 60 * 40:
			w.player.shield = 2
			w.step(DT, CyberInput.new())
			if w.boss.maneuver != last and w.boss.maneuver in [&"advance", &"leap_crouch"]:
				order.push_back("advance" if w.boss.maneuver == &"advance" else "leap")
			if w.boss.dash_state != last_dash and w.boss.dash_state == &"dash":
				if order.is_empty() or order.back() != "dash":
					order.push_back("dash")
				rings += 1
			last = w.boss.maneuver
			last_dash = w.boss.dash_state
			if order.size() == 5:
				break
		var want: Array[String] = ["dash", "advance", "dash", "leap", "dash"]
		if phase == 3:
			want = ["dash", "leap", "dash", "advance", "dash"]
		same(order, want, "moves in phase %d" % phase)
		if phase == 3:
			ok(rings >= 5, "dashes come in chains")


func test_cannon() -> void:
	var w := boss_world(2)
	w.boss.dash_cooldown = 99.0
	w.boss.cannon_cooldown = 0.0
	w.player.shield = 2
	w.player.invuln_timer = 0.0
	var states: Array[StringName] = []
	for i in 60 * 4:
		w.player.x = 200
		w.boss.attack_timer = 9.0
		w.step(DT, CyberInput.new())
		if states.is_empty() or states.back() != w.boss.cannon_state:
			states.push_back(w.boss.cannon_state)
	same(states.slice(0, 3), [&"tracking", &"locked", &"firing"] as Array[StringName], "order")
	same(w.player.lives, 2, "one shot, one ship, whatever the shield")
	var line := CyberBoss.CannonLine.new()
	line.dy = 1.0
	ok(CyberBoss.in_beam(line, 10, 500) and not CyberBoss.in_beam(line, 40, 500) and not CyberBoss.in_beam(line, 0, -5), "beam shape")


func test_plating() -> void:
	var w := boss_world()
	var hp := w.boss.hp
	var side := shot(w, &"vulcan", w.boss.x + 90, w.boss.y + 70)
	ok(w.boss.take_shot(w, side), "stopped")
	same(w.boss.hp, hp, "no damage off the core")
	ok(w.boss.take_shot(w, shot(w, &"vulcan", w.boss.x, w.boss.y + 130)) and w.boss.hp < hp, "in front of the core it counts")


# --- The fight with the mech in three dimensions ---

func tall_world(phase := 2, level := &"normal") -> CyberWorld:
	var w := boss_world(phase, 0.6 if phase == 2 else 0.3, level)
	w.vertical = true
	w.player.invuln_timer = 0.0
	w.boss.dash_cooldown = 99.0
	w.boss.cannon_cooldown = 99.0
	w.boss.attack_timer = 99.0
	return w


func climb(rise: float, height := -1.0) -> CyberInput:
	var i := CyberInput.new()
	i.rise = rise
	i.height = height
	return i


func test_climbing() -> void:
	var w := tall_world()
	ok(w.tall(), "heights count")
	run_for(w, 0.3, climb(1))
	ok(w.player.h > CyberWorld.CRUISE + 30, "up")
	run_for(w, 0.4, climb(0))
	var h := w.player.h
	run_for(w, 0.5, climb(0))
	same(w.player.h, h, "holds its height")
	run_for(w, 3, climb(1))
	same(w.player.h, CyberWorld.HIGHEST, "ceiling")
	run_for(w, 3, climb(-1))
	same(w.player.h, CyberWorld.LOWEST, "floor")
	run_for(w, 2, climb(0, 0.5))
	ok(absf(w.player.h - lerpf(CyberWorld.LOWEST, CyberWorld.HIGHEST, 0.5)) < 1.0, "the slider sets the height itself")
	var flat := boss_world(2)
	run_for(flat, 0.5, climb(1))
	same(flat.player.h, CyberWorld.CRUISE, "nothing to climb in the old rules")
	var ship := world(&"normal", {"vertical": true})
	ship.boss.spawn(ship)
	run_for(ship, 0.5, climb(1))
	same(ship.player.h, CyberWorld.CRUISE, "nor before the mech")


func test_head_body_and_legs() -> void:
	var lost := {}
	for h: float in [40.0, 110.0, 168.0, 205.0]:
		var w := tall_world()
		var hp := w.boss.hp
		w.player.h = h
		var s := shot(w, &"vulcan", w.boss.x + 12, w.boss.y + CyberBoss.STAND_DY)
		ok(w.boss.take_shot(w, s) == (h < 200), "stopped at %d" % h)
		lost[h] = hp - w.boss.hp
	ok(lost[40.0] > 0 and lost[40.0] < lost[110.0] * 0.5 and lost[168.0] > lost[110.0] * 1.4, "legs, body, head: %s" % lost)
	same(lost[205.0], 0.0, "over the head")
	var beside := tall_world()
	beside.player.h = 168.0
	ok(not beside.boss.take_shot(beside, shot(beside, &"vulcan", beside.boss.x + 50, beside.boss.y + CyberBoss.STAND_DY)), "past the head over the shoulder")


func test_waves_pass_under_the_ship() -> void:
	for h: float in [60.0, 150.0]:
		var w := tall_world()
		w.player.shield = 2
		w.player.h = h
		w.push_wave(w.boss.x, w.boss.y + 90)
		run_for(w, 3)
		same(w.player.shield, 1 if h < CyberWorld.WAVE_TOP else 2, "at %d" % h)
		ok(w.waves.is_empty(), "the wave is over")


func test_shots_have_a_height() -> void:
	for off: float in [0.0, 40.0]:
		var w := tall_world()
		w.player.shield = 2
		w.shot_from = 128.0
		w.shot_to = w.player.h + off
		w.push_enemy_bullet(w.player.x, w.player.y - 300, PI / 2, 250, &"enemy_needle", 5.8)
		run_for(w, 2)
		same(w.player.shield, 1 if off == 0 else 2, "%d px over" % off)
	var w := tall_world()
	w.player.h = 168.0
	w.player.fire_cooldown = 0.0
	var fire := CyberInput.new()
	fire.fire_held = true
	w.step(DT, fire)
	same(w.bullets[0].h, 168.0, "its own shots fly level")


func test_mech_faces_every_camera() -> void:
	for v in CyberCamera.VIEWS:
		var pose := CyberCamera.pose(v, 0, 9, 1.78, 20, 24.1)
		var way := (pose.look - pose.pos).normalized()
		# the lying mech's front looks straight up; `stand` turns it round x towards the bottom of the screen
		var front := Vector3(0, cos(pose.stand), sin(pose.stand))
		ok(front.dot(-way) > 0.85, "%s: seen from the front (%.2f)" % [v, front.dot(-way)])


func test_cannon_can_be_dodged_three_ways() -> void:
	for way: Array in [[0.0, 0.0, 1], [0.0, 1.0, 0], [0.0, -1.0, 0], [1.0, 0.0, 0]]:
		var w := tall_world()
		w.player.shield = 2
		w.player.lives = 2
		w.boss.cannon_cooldown = 0.0
		var i := CyberInput.new()
		for k in 60 * 4:
			if w.boss.cannon_state == &"locked":
				i.move_x = way[0]
				i.rise = way[1]
			w.boss.cannon_cooldown = maxf(w.boss.cannon_cooldown, 0.0)
			w.step(DT, i)
			if w.boss.cannon_state == &"firing" and w.boss.cannon_timer < 0.05:
				break
		same(2 - w.player.lives, way[2], "moving %s" % [way])


func test_mech_uses_heights() -> void:
	for phase in [2, 3]:
		var w := boss_world(phase, 0.6 if phase == 2 else 0.3)
		w.vertical = true
		var waves := 0
		var levels := {}
		for i in 60 * 30:
			w.player.shield = 2
			w.player.lives = 9
			w.step(DT, CyberInput.new())
			waves = maxi(waves, w.waves.size())
			for b in w.bullets:
				if not b.from_player:
					levels[roundi(b.to_h)] = true
		ok(waves >= 2, "stomps send waves")
		ok(levels.size() >= 2, "shots on more than one level: %s" % [levels.keys()])


func test_full_fight() -> void:
	var w := boss_world()
	w.boss.damage_core(w, 9999)
	run_for(w, 5.1)
	w.boss.damage_core(w, 7400)
	same(w.boss.phase, 3, "fury")
	w.boss.damage_core(w, 9999)
	ok(w.frozen_climax, "climax")
	run_for(w, 2.4)
	ok(w.climax_reported, "over")


func test_aegis() -> void:
	var w := empty(&"normal", {"flager_aegis": true})
	ok(w.destroy_player_ship(), "caught")
	same([w.player.lives, w.player.shield], [3, 2], "costs nothing")


func test_grades_and_records() -> void:
	var run := CyberWorld.Run.new()
	run.best_combo = 20
	same(CyberRecords.grade(run), "S", "clean")
	run.retries = 1
	same(CyberRecords.grade(run), "A", "a retry")
	run.ships_lost = 6
	same(CyberRecords.grade(run), "C", "many losses")
	run.easiest = &"hard"
	same(CyberRecords.submit(run, 500), 0, "first")
	same(CyberRecords.submit(run, 300), 500, "worse")
	same(CyberRecords.best(&"hard"), [500, "C"], "kept")
	same(CyberRecords.best(&"easy"), [0, ""], "per difficulty")


func test_radio() -> void:
	for flager: String in ["cold", "warm"]:
		var w := world()
		var r := CyberRadio.new(flager)
		var said := {}
		var last := -99.0
		for i in 60 * 60:
			w.player.lives = 3
			w.step(DT, CyberInput.new())
			if r.step(w, DT):
				ok(not said.has(r.current.id), "no line twice")
				ok(r.time - last >= CyberRadio.GAP - 0.01, "keeps its distance")
				last = r.time
				said[r.current.id] = true
		ok(said.has("s1c" if flager == "cold" else "s1w") and said.has("s1o"), "opening and the tip on orange balls")
	for l: Dictionary in CyberData.RADIO:
		ok((l.text as String).length() <= 80, "short enough: " + l.id)


func wide() -> CyberWorld:
	var w := CyberWorld.new(&"normal", {"width": CyberWorld.WIDE})
	w.wave_cursor = CyberWorld.NEVER
	w.hazard_cursor = CyberWorld.NEVER
	return w


func test_wide_field_is_used_to_its_edges() -> void:
	var w := wide()
	same(w.player.x, CyberWorld.WIDE / 2, "the ship starts in the middle")
	for side: float in [-1.0, 1.0]:
		var i := CyberInput.new()
		i.move_x = side
		for n in 240:
			w.step(1 / 60.0, i)
		same(w.player.x, 36.0 if side < 0 else CyberWorld.WIDE - 36.0, "flies to the edge")
	for pattern: StringName in [&"spread", &"v_formation"]:
		w.enemies.clear()
		w.spawn_enemies(&"scout", 7, pattern)
		var xs := w.enemies.map(func(e: CyberWorld.Enemy) -> float: return e.x)
		ok(xs.max() - xs.min() > CyberWorld.WIDE * 0.6 and xs.min() > 50 and xs.max() < CyberWorld.WIDE - 50, "%s fills it" % pattern)
		ok(absf(xs.max() + xs.min() - CyberWorld.WIDE) < 1, "%s in the middle" % pattern)
	for from_left: bool in [true, false]:
		w.enemies.clear()
		w.spawn_enemies(&"scout", 1, &"sweep_left" if from_left else &"sweep_right")
		var e := w.enemies[0]
		ok(e.x < 0 if from_left else e.x > CyberWorld.WIDE, "a sweep starts outside")
		w.player.y = 700
		var reached := false
		for n in 60 * 7:
			w.player.invuln_timer = 1
			w.step(1 / 60.0, CyberInput.new())
			reached = reached or (e.x > CyberWorld.WIDE - 30 if from_left else e.x < 30)
		ok(reached, "and crosses it all")
	w = wide()
	w.boss.spawn(w)
	same(w.boss.x, CyberWorld.WIDE / 2, "WITEK comes in the middle")
	same(w._extra_ships(1) + w._extra_ships(2), 0, "chiefs and capsules come as before")
	same(CyberWorld.new()._extra_ships(7), 0, "nobody joins on the old field")


func test_wide_curtains_leave_a_way_out() -> void:
	for px: float in [40, 200, 360, 510, 660, 820, 980]:
		var w := wide()
		w.boss.spawn(w)
		w.boss.entering = false
		w.boss.y = w.boss.target_y
		w.boss.pattern_index = 1
		w.boss.attack_timer = 0.001
		w.boss.left_turret.destroyed = true
		w.boss.right_turret.destroyed = true
		w.player.x = px
		w.step(1 / 60.0, CyberInput.new())
		var xs := w.bullets.map(func(b: CyberWorld.Bullet) -> float: return b.x)
		xs.sort()
		var gaps: Array[float] = []
		for i in xs.size() - 1:
			if xs[i + 1] - xs[i] > 120:
				gaps.push_back((xs[i] + xs[i + 1]) / 2)
		same(xs.size(), w.boss.curtain_cols() - 2, "two columns open")
		ok(gaps.size() == 1 and absf(gaps[0] - px) < 340 and absf(gaps[0] - px) > 90, "WITEK's gap near %d, not over it" % px)
		w = wide()
		CyberGuardians.skip_to(w)
		w.player.x = px
		for n in 60 * 20:
			w.player.invuln_timer = 1
			w.step(1 / 60.0, CyberInput.new())
			if w.guardian and w.guardian.cycle == 1:
				break
		var gap := CyberGuardians._curtain_x(w, w.guardian.gap)
		ok(absf(gap - px) < 250 and absf(gap - px) > 60, "the guardian's gap near %d" % px)


func test_wide_hazards_can_be_passed() -> void:
	for ev: Dictionary in CyberData.HAZARDS[1]:
		for side: float in [36.0, CyberWorld.WIDE - 36.0]:
			var w := wide()
			w.player.x = side
			w.player.y = 300
			w.player.invuln_timer = 0
			CyberHazards._add(w, ev.items[0])
			var h := w.hazards[0]
			for n in 60 * 9:
				var i := CyberInput.new()
				i.move_x = clampf((h.gap_x - w.player.x) / 20, -1, 1)
				w.step(1 / 60.0, i)
			same(w.player.shield, w.player.max_shield, "from %d to the gap in time" % side)
	for ev: Dictionary in CyberData.HAZARDS[2]:
		var w := wide()
		w.stage = 2
		w.stage_timer = ev.time
		w.hazard_cursor = CyberData.HAZARDS[2].find(ev)
		CyberHazards.schedule(w)
		same(w.hazards.size(), ev.items.size() + 2, "scrap joins")
		for h in w.hazards:
			ok(h.x > h.radius and h.x < CyberWorld.WIDE - h.radius, "inside the field")
			for o in w.hazards:
				ok(h == o or CyberWorld.dist(h.x - o.x, h.y - o.y) > h.radius + o.radius + 20, "scrap keeps apart at %s" % ev.time)
		for band in 3:
			ok(w.hazards.any(func(h: CyberHazards.Hazard) -> bool: return int(h.x / 340) == band), "no empty strip")
	var w := CyberWorld.new()
	w.stage = 2
	w.stage_timer = 20.5
	CyberHazards.schedule(w)
	same(w.hazards.size(), 4, "the old field keeps its scrap")


func test_cameras() -> void:
	var aw := Arena.W
	var ad := CyberWorld.HEIGHT / 34
	for view in CyberCamera.VIEWS:
		for aspect: float in [16 / 9.0, 20 / 9.0, 4 / 3.0, 9 / 19.5]:
			for sx: float in [-aw / 2 + 1.1, 0.0, aw / 2 - 1.1]:
				for sz: float in [-ad / 2 + 1.8, ad / 2 - 1.4]:
					var p := CyberCamera.pose(view, sx, sz, aspect, aw, ad)
					var t := Transform3D(Basis.looking_at(p.look - p.pos), p.pos).affine_inverse() * Vector3(sx, 0.35, sz)
					var h := tan(deg_to_rad(p.fov) / 2) * -t.z
					ok(t.z < 0 and absf(t.x) < h * aspect and absf(t.y) < h, "%s at %.2f keeps the ship in the picture" % [view, aspect])
	same(CyberCamera.next(&"cockpit"), &"top", "views go round")
	ok(CyberCamera.bullet_threat(0, -100, 0, 200, 15) > 0 and CyberCamera.bullet_threat(100, -100, 0, 200, 15) == 0, "threat")
	same([CyberCamera.hit_side(-5, 1), CyberCamera.hit_side(1, -5)], [&"left", &"front"], "sides")


func test_every_text_has_an_english_one() -> void:
	var en: Dictionary = CyberData.load_json("res://data/en.json")
	for l: Dictionary in CyberData.RADIO:
		ok(en.has(l.text), l.id)
