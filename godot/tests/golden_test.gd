extends SceneTree
## Replays flights recorded in the old game (scripts/godot/record-golden.ts) and compares the world
## every 60 steps. Only rounding may differ. Run:
##   godot --headless --path godot -s tests/golden_test.gd [-- name]

const DIR := "res://tests/golden/"
const TOLERANCE := 1e-6
const FIELDS: Array[String] = [
	"stage", "stage_timer", "score", "combo", "next_id", "sounds", "trauma",
	"x", "y", "lives", "shield", "max_shield", "weapon", "level", "bombs", "invuln",
	"bullets", "bullets x", "bullets y", "bullets v", "enemies", "enemies x", "enemies y", "enemies hp",
	"power ups", "hazards", "hazards sum", "telegraphs", "telegraphs sum",
	"form", "phase", "boss hp", "boss x", "boss y", "left hp", "right hp", "dash", "maneuver",
	"cannon", "cannon timer", "spiral",
]


func _initialize() -> void:
	var only := OS.get_cmdline_user_args()
	var failed := 0
	for file in DirAccess.get_files_at(DIR):
		if file.ends_with(".json") and (only.is_empty() or file.get_basename() in only):
			failed += 0 if _replay(file) else 1
	print("golden: ", "OK" if failed == 0 else "%d FAILED" % failed)
	quit(1 if failed else 0)


func _summary(w: CyberWorld, sounds: int) -> Array:
	var b := w.boss
	var p := w.player
	var x := 0.0; var y := 0.0; var v := 0.0
	for q in w.bullets:
		x += q.x
		y += q.y
		v += absf(q.vx) + absf(q.vy)
	var ex := 0.0; var ey := 0.0; var hp := 0.0
	for e in w.enemies:
		ex += e.x
		ey += e.y
		hp += e.hp + maxf(0.0, e.fire_cooldown)
	var h := 0.0
	for z in w.hazards:
		h += z.warn + z.y + (z.gap_x if z.kind == &"barrier" else z.x)
	var tg := w.telegraphs()
	var tsum := 0.0
	for t in tg:
		tsum += t.progress + t.x
	return [
		w.stage, w.stage_timer, w.score, w.combo, w.next_id, sounds, w.trauma,
		p.x, p.y, p.lives, p.shield, p.max_shield, p.weapon, p.weapon_level, p.bombs, p.invuln_timer,
		w.bullets.size(), x, y, v, w.enemies.size(), ex, ey, hp,
		w.power_ups.size(), w.hazards.size(), h, tg.size(), tsum,
		b.form, b.phase, b.hp, b.x, b.y, b.left_turret.hp, b.right_turret.hp, b.dash_state, b.maneuver,
		b.cannon_state, b.cannon_timer, b.spiral_angle,
	]


func _same(got: Array, want: Array) -> String:
	for i in want.size():
		if want[i] is String:
			if String(got[i]) != want[i]:
				return "%s: %s, was %s" % [FIELDS[i], got[i], want[i]]
		elif absf(got[i] - want[i]) > TOLERANCE * maxf(1.0, absf(want[i])):
			return "%s: %.12f, was %.12f" % [FIELDS[i], got[i], want[i]]
	return ""


func _replay(file: String) -> bool:
	var f: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(DIR + file))
	var w := CyberWorld.new(StringName(f.difficulty), f.options)
	w.player.lives = int(f.lives)
	var start: String = f.get("start", "")
	if start == "guardian2":
		w.advance_to_stage(2)
	if start.begins_with("guardian"):
		CyberGuardians.skip_to(w)
	if start.begins_with("mech"):
		w.boss.spawn(w)
		w.boss.entering = false
		w.boss.y = w.boss.target_y
		w.boss.set_mech_phase(3 if start == "mech3" else 2, 0.33 if start == "mech3" else 0.6)
	if f.has("level"):
		w.player.weapon_level = int(f.level)
	var radio := CyberRadio.new("warm", "cold")
	var lines: Array[String] = []
	var input := CyberInput.new()
	input.fire_held = true
	var steps := 0
	var sounds := 0
	var worst := 0
	var state := 0
	var began := Time.get_ticks_usec()
	for entry: Array in f.inputs:
		if f.get("rearm", false) and w.boss.active:
			w.player.weapon_level = maxi(3, w.player.weapon_level)
		input.move_x = entry[1]
		input.move_y = entry[2]
		for i in int(entry[0]):
			input.bomb_pressed = i == 0 and entry[3] == 1
			var frame: Array = f.dt[steps % f.dt.size()]
			var dt: float = frame[0] / frame[1]
			var t := Time.get_ticks_usec()
			w.step(dt, input)
			worst = maxi(worst, Time.get_ticks_usec() - t)
			if radio.step(w, minf(dt, 0.05)):
				lines.push_back("%d:%s" % [steps, radio.current.id])
			for s in w.sounds:
				sounds += s.length()
			w.fx.clear()
			w.sparks.clear()
			steps += 1
			if steps % 60 == 0:
				var diff := _same(_summary(w, sounds), f.states[state])
				state += 1
				if diff != "":
					print("%s: step %d, %s" % [file, steps, diff])
					return false
	var ms := (Time.get_ticks_usec() - began) / 1000.0
	var problem := _same(_summary(w, sounds), f.states[state])
	var run := [w.run.best_combo, w.run.ships_lost, w.run.retries, w.run.time]
	for i in run.size():
		if absf(run[i] - f.run[i]) > 1e-6:
			problem = "run: %s, was %s" % [run, f.run]
	if String(w.run.easiest) != f.run[4] or Array(lines) != f.radio:
		problem = "radio: %s, was %s" % [lines, f.radio]
	if problem != "":
		print("%s: at the end, %s" % [file, problem])
		return false
	print("%s: %d steps the same, boss %s%d %d hp, %.3f ms a step, worst %.1f" % [file, steps, w.boss.form, w.boss.phase, w.boss.hp, ms / steps, worst / 1000.0])
	return true
