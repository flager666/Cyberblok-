extends SceneTree
## Flies the whole mode from the first level to the summary with the real scene, all cameras and
## screens included, and fails when it gets stuck. Script errors show in the output.
##   godot --headless --path godot -s tests/play_test.gd

const STEP := 1.0 / 60.0
const LONGEST := 1800.0

var _cyber: Cyber
var _time := 0.0
var _seen := {}
var _lost := false


func _initialize() -> void:
	CyberRecords.path = "user://play_test_%d.cfg" % OS.get_process_id()
	DirAccess.remove_absolute(ProjectSettings.globalize_path(CyberRecords.path))
	_cyber = load("res://scenes/cyber.tscn").instantiate()
	_cyber.pilot = _fly
	root.add_child(_cyber)
	_begin.call_deferred()


func _begin() -> void:
	# (only now: becoming ready switches it on)
	_cyber.set_process(false)
	_check(_cyber.screens.is_open(), "the start screen opens")
	_check_craft()
	_cyber.play(&"normal")


## Every craft has a hull about as big as what gets hit, and its engine flames; lights of small ones shine.
func _check_craft() -> void:
	for model: StringName in Craft.MODELS:
		var craft := Craft.new(model, model)
		root.add_child(craft)
		var hull: MeshInstance3D = craft.find_child("Hull", true, false)
		_check(hull != null and hull.mesh.get_aabb().get_longest_axis_size() > 1.0, "%s has a hull" % model)
		_check(craft.jets.is_empty() == (Craft.MODELS[model].size() == 1), "%s has its flames" % model)
		if Craft.LIGHTS.has(model):
			var skin: StandardMaterial3D = hull.get_active_material(0)
			_check(skin.emission_enabled and skin.emission_texture != null, "%s has its lights" % model)
			_check(Vector3(hull.mesh.get_aabb().size).z < 1.8, "%s stays small" % model)
		craft.free()


## Sweeps under the enemies and goes for chiefs and capsules; its shield is refilled so that it lives to see everything.
func _fly(w: CyberWorld) -> CyberInput:
	var i := CyberInput.new()
	if _lost:
		w.player.shield = w.player.max_shield
	var goal := w.width / 2 + sin(w.elapsed * 0.9) * 340.0
	# (a blind sweep of the wide field would hardly meet the chiefs and the capsules)
	if w.boss.active:
		goal = w.boss.x + sin(w.elapsed * 0.9) * 90.0
		if w.boss.cannon_state in [&"locked", &"firing"]: # out of the beam, towards the middle
			goal = w.boss.cannon_aim_x + (200.0 if w.boss.cannon_aim_x < w.width / 2 else -200.0)
	for e in w.enemies:
		if CyberWorld.is_guardian(e.kind) or e.kind == &"carrier":
			goal = e.x + sin(w.elapsed * 0.9) * 60.0
	for pu in w.power_ups:
		goal = pu.x
	for h in w.hazards:
		if h.kind == &"barrier" and h.y > 200:
			goal = h.gap_x
	i.move_x = clampf((goal - w.player.x) / 30.0, -1, 1)
	i.move_y = clampf((620.0 + sin(w.elapsed * 0.6) * 60.0 - w.player.y) / 30.0, -1, 1)
	# mostly at the height of the mech's body, now and then right up and down
	i.rise = clampf((120.0 + 110.0 * pow(sin(w.elapsed * 0.7), 5) - w.player.h) / 15.0, -1, 1) if w.tall() else 0.0
	i.fire_held = true
	i.bomb_pressed = fmod(w.elapsed, 25.0) < STEP
	return i


func _process(_delta: float) -> bool:
	for k in 120:
		_cyber.advance(STEP)
		_time += STEP
		_seen["stage %d" % _cyber.world.stage] = true
		if _cyber.world.boss.form == &"mech" and not _seen.has("mech"):
			_seen["mech"] = true
			_check(CyberCamera.lowness(_cyber.view) == 1, "the mech is met from behind the ship")
			_check(CyberRecords.read("settings", "view", &"top") == &"top", "the chosen camera stays chosen")
		if _cyber.world.tall():
			_seen["high" if _cyber.world.player.h > 180 else "low" if _cyber.world.player.h < 60 else "level"] = true
		if _cyber.world.boss.active:
			_seen["phase %d" % _cyber.world.boss.phase] = true
		if _cyber.state == Cyber.State.OVER:
			_lost = true
			_check(_cyber.screens.is_open(), "the defeat screen opens")
			_cyber.play(&"normal", _cyber.retry_from)
		elif _cyber.state == Cyber.State.RESULT:
			for s: String in ["stage 1", "stage 2", "stage 3", "phase 1", "phase 2", "phase 3", "mech", "high", "low"]:
				_check(_seen.has(s), "seen " + s)
			_check(_cyber.screens.is_open(), "the summary opens")
			_check(CyberRecords.best(&"normal")[0] > 0, "the score is recorded")
			_cyber.to_menu()
			print("play_test: done after %d s of flight, score %d" % [_time, CyberRecords.best(&"normal")[0]])
			quit(0)
			return true
	if fmod(_time, 20.0) < 2.0:
		_cyber.set_view(CyberCamera.next(_cyber.view))
	if _time > LONGEST:
		push_error("play_test: stuck at stage %d" % _cyber.world.stage)
		quit(1)
		return true
	return false


func _check(ok: bool, what: String) -> void:
	if not ok:
		push_error("play_test: failed – " + what)
		quit(1)
