extends SceneTree
## Plays the story through its screens: from the title, with the keys and buttons a player has. In a
## talk it presses the same keys, elsewhere it tries what it has tried least.
##   godot --headless --fixed-fps 20 --path godot -s tests/game_test.gd -- [until act] [seed] [pl|en]

const FRAMES := 400000
## A mistake in a script stops only its function, so the engine's own log says whether there was one
class Watch extends Logger:
	var bad: Array[String] = []
	func _log_error(function: String, file: String, line: int, code: String, rationale: String, _editor: bool, type: int, _traces: Array[ScriptBacktrace]) -> void:
		if type == ERROR_TYPE_SCRIPT or "res://" in file:
			bad.append("%s:%d %s: %s %s" % [file, line, function, code, rationale])

var game: Game
var watch := Watch.new()
var uses := {}
var talks := {}
var saved_acts := {}
var until := 2
## The first flight has been lost
var lost := false
var checks := 0
var wrong: Array[String] = []


func _initialize() -> void:
	OS.add_logger(watch)
	var args := OS.get_cmdline_user_args()
	until = int(args[0]) if args.size() > 0 else 2
	seed(int(args[1]) if args.size() > 1 else 7)
	SaveSlots.path = "user://test_saves_%s.json" % (args[1] if args.size() > 1 else "7")
	CyberRecords.path = "user://test_game.cfg"
	DirAccess.remove_absolute(SaveSlots.path)
	Lang.use(args[2] if args.size() > 2 else "en")
	run.call_deferred()


func expect(ok: bool, what: String) -> void:
	checks += 1
	if not ok:
		wrong.append(what)


func frames(n := 1) -> void:
	for i in n:
		await process_frame


func key(action: StringName) -> void:
	for down: bool in [true, false]:
		var e := InputEventAction.new()
		e.action = action
		e.pressed = down
		Input.parse_input_event(e)
	await frames(2)


func click(name_of: String) -> bool:
	var b: Button = game._window.find_child(name_of, true, false) if game._window else null
	if not b or b.disabled:
		return false
	b.pressed.emit()
	await frames(2)
	return true


func run() -> void:
	game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await frames(3)
	GameSettings.voice = false
	expect(game._window is TitleScreen, "no title")
	await click("start")
	expect(game._window is CreationScreen, "no creation screen")
	var c: CreationScreen = game._window
	await click("profile_" + StoryData.ARCHETYPES.pick_random().id)
	var high: String = c.base.keys().filter(func(k: String) -> bool: return c.base[k] > 1)[0]
	await click("less_" + high)
	expect(c.left() == 1 and c.find_child("confirm", true, false).disabled, "points left, but the game starts")
	await click("more_" + high)
	await click("confirm")
	await frames(3)
	expect(game.film is Prologue and not game.walk.is_inside_tree(), "no prologue")
	var seen := 0
	while game.story.state.shell == "prologue" and seen < 2000:
		seen += 1
		await frames()
		# The first game sees all of it, the others skip it
		if randf() < 0.01 and OS.get_cmdline_user_args().slice(1, 2) != PackedStringArray(["7"]):
			await press(KEY_ESCAPE)
	await frames(3)
	expect(game.film == null and game.walk.is_inside_tree(), "the prologue stays")
	expect(game.story.state.shell == "playing" and game.talk.visible, "the first talk hasn't started")
	var count := 0
	while count < FRAMES and game.story.state.act < until and not _over():
		count += 1
		await turn()
		if count % 1000 == 0 and OS.has_environment("TALK"):
			print(count, " act ", game.story.state.act, " ", game.story.state.shell, " ", game.story.state.mapId, " ", game.story.state.activeDialogueId, " ", game._window_id, " ", Array(uses.keys()).slice(-3), " ", StoryGoals.current(game.story.state.act, game.story.state.mapId, game.story.state.flags))
	var reached: int = game.story.state.act
	var summary := [game.story.state.shell, game.story.state.level]
	if _over():
		await watch_epilogue()
	print("act %d, %s, %d turns, %d uses, %d nodes, level %d" % [reached, summary[0], count, uses.size(), talks.size(), summary[1]])
	for w in watch.bad.slice(0, 12):
		print("SCRIPT ", w)
	for w in wrong.slice(0, 12):
		print("WRONG ", w)
	if Lang.current() == "en":
		for m: String in Translator.missing:
			print("NOT TRANSLATED ", m)
	var ok: bool = watch.bad.is_empty() and wrong.is_empty() and reached >= mini(until, 5) and Translator.missing.is_empty()
	print("game: ", "OK" if ok else "FAILED", " (%d checks)" % checks)
	quit(0 if ok else 1)


func press(code: Key) -> void:
	for down: bool in [true, false]:
		var e := InputEventKey.new()
		e.keycode = code
		e.pressed = down
		Input.parse_input_event(e)
		await frames()


## All of it after a good ending, then again from the summary and from the title.
func watch_epilogue() -> void:
	var good: bool = game.story.state.flags.endingId in Story.GOOD_ENDINGS
	expect(good == (game.story.state.shell == "epilogue"), "the wrong ending has the epilogue")
	await frames(3)
	if good:
		expect(game.film is Epilogue, "no epilogue")
		await press(KEY_M)
		expect(GameSettings.muted, "M doesn't mute")
		await press(KEY_M)
		var left := 9000
		while game.film and left > 0:
			left -= 1
			await frames()
		expect(left > 0, "the epilogue never ends")
		await frames(3)
		expect(game._window is GameOverWindow, "no summary after the epilogue")
		expect(await click("epilogue"), "it can't be seen again")
		await frames(3)
		expect(game.film is Epilogue, "no epilogue from the summary")
		await press(KEY_ESCAPE)
		await frames(3)
	expect(game._window is GameOverWindow, "no summary")
	expect(await click("title"), "no way to the title")
	await frames(3)
	if good:
		expect(await click("epilogue"), "no epilogue on the title")
		await frames(3)
		expect(game.film is Epilogue, "no epilogue from the title")
		await press(KEY_ESCAPE)
		await frames(3)
	expect(game._window is TitleScreen and game.film == null and game.walk.is_inside_tree(), "the title doesn't come back")


## The story has ended (a lost flight goes on).
func _over() -> bool:
	var s := game.story.state
	return s.shell == "epilogue" or s.shell == "gameover" and s.snapshot.outcome == "victory"


## Sweeps under the enemies. The first flight is lost, to see the retry.
func fly(w: CyberWorld) -> CyberInput:
	var i := CyberInput.new()
	if lost:
		w.player.shield = w.player.max_shield
		w.player.lives = w.player.max_lives
		w.player.weapon_level = 4
	elif w.elapsed > 20:
		w.player.lives = 1
		w.player.shield = 0
		w.player.y = 80
	var goal := CyberWorld.WIDTH / 2.0 + sin(w.elapsed * 0.9) * 210.0
	for h in w.hazards:
		if h.kind == &"barrier" and h.y > 200:
			goal = h.gap_x
	i.rise = signf(sin(w.elapsed * 0.7)) if w.tall() else 0.0
	i.move_x = clampf((goal - w.player.x) / 30.0, -1, 1)
	i.move_y = clampf((620.0 + sin(w.elapsed * 0.6) * 60.0 - w.player.y) / 30.0, -1, 1) if lost else 0.0
	i.fire_held = true
	i.bomb_pressed = fmod(w.elapsed, 25.0) < 0.05
	return i


func turn() -> void:
	var s := game.story.state
	if game.cyber and not game.cyber.pilot.is_valid():
		game.cyber.pilot = fly
	if game.cyber and s.activeDialogueId == null and not game._window:
		if game.cyber.state == Cyber.State.RESULT and game.cyber.screens.is_open():
			game.cyber.screens.menu.emit()
		elif game.cyber.state == Cyber.State.PLAYING:
			for k in 60:
				if game.cyber.state == Cyber.State.PLAYING:
					game.cyber.advance(1 / 60.0)
		await frames()
		return
	if not saved_acts.has(s.act) and s.activeDialogueId == null and not game._window:
		saved_acts[s.act] = true
		await save_and_load()
	elif game._window:
		await in_window()
	elif s.activeDialogueId != null:
		await in_talk()
	elif not game.walk.player.use.reaching:
		await walk_on()
	else:
		await frames()


func in_talk() -> void:
	var t := game.talk
	if not t.node:
		await frames()
		return
	talks[t.node.id] = true
	if t.roll:
		if t.roll.settled:
			await key(&"use")
		else:
			await frames()
	elif t.shows_choices():
		var open := []
		for i in t.choices.size():
			if not StoryRules.choice_lock(t.choices[i], game.story.state):
				open.append(i)
		expect(not open.is_empty(), "no answer can be given at " + t.node.id)
		if not open:
			quit(1)
			return
		# What was answered least here
		open.shuffle()
		open.sort_custom(func(a: int, b: int) -> bool: return uses.get(t.choices[a].id, 0) < uses.get(t.choices[b].id, 0))
		var i: int = open[0]
		uses[t.choices[i].id] = uses.get(t.choices[i].id, 0) + 1
		t.press(i)
		await frames()
		t.press(i)
		await frames()
	else:
		await key(&"use")


func walk_on() -> void:
	var s := game.story.state
	if s.skillPoints > 0:
		await key(&"inventory")
		return
	var list := game.hud.objects.duplicate()
	list.shuffle()
	list.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return uses.get(s.mapId + a.id, 0) < uses.get(s.mapId + b.id, 0))
	var o: Dictionary = list[0]
	uses[s.mapId + o.id] = uses.get(s.mapId + o.id, 0) + 1
	game.walk.use(o)
	await frames(3)


func in_window() -> void:
	var w := game._window
	var s := game.story.state
	if w is InventoryWindow:
		if s.skillPoints > 0:
			for stat: Dictionary in StoryData.CORE_STATS:
				if await click("up_" + stat.key):
					return
		w.tab = ["items", "journal"].pick_random()
		w.redraw()
		await frames(2)
		await click("charge_organic_potato")
		await key(&"inventory")
	elif w is RouterGame:
		for pair: Array in [["A", "RED"], ["A", "1"], ["B", "2"], ["C", "3"]]:
			await click("pin_" + pair[0])
			await click("pin_" + pair[1])
		expect(await click("go"), "the router can't be finished")
	elif w is ShopWindow:
		if not await click("sell"):
			for item: Dictionary in StoryData.SHOP:
				if randf() < 0.4:
					await click("buy_" + item.id)
		if s.act == 1 and saved_acts.has(1) and uses.size() > 25 and await click("lobby"):
			return
		if not await click("gpu"):
			await click("close")
	elif w is LogsWindow:
		for e: Array in LogsWindow.ENTRIES:
			await click("log_" + e[0])
		expect(await click("go"), "the logs can't be closed")
	elif w is StreamWindow:
		if w._report:
			expect(w._report.totalCallers == 4, "not all callers were heard")
			await click("finish")
		elif not await click("next"):
			await click("answer_%d" % (randi() % w.duel.options().size()))
	elif w is CyberLevelWindow:
		await click("level_normal")
		expect(game.cyber.state == Cyber.State.PLAYING, "the flight hasn't started")
	elif w is GameOverWindow:
		expect(not lost, "a second defeat")
		lost = true
		await click("level_easy")
		await click("retry")
	elif w is PauseWindow:
		await key(&"pause")
	else:
		expect(false, "an unknown window: " + game._window_id)
		quit(1)
		await frames()


## Saves by hand, spoils the game, loads: everything has to be back.
func save_and_load() -> void:
	await key(&"pause")
	expect(game._window is PauseWindow, "no pause")
	await click("saves")
	expect(await click("save_manual_1") or await click("yes_manual_1"), "can't save")
	if game._window.find_child("yes_manual_1", true, false):
		await click("yes_manual_1")
	var before := game.story.state.duplicate(true)
	game.story.state.stats.kredyty = 99999
	expect(await click("load_manual_1"), "can't load")
	await frames(3)
	var after := game.story.state
	for k: String in before:
		if k not in ["toast", "shell", "lastXpEvent", "activeModal", "playTimeSeconds", "playerX", "playerY"]:
			expect(JSON.stringify(before[k]) == JSON.stringify(after[k]), "%s is lost in a save: %s → %s" % [k, before[k], after[k]])
	expect(after.shell == "playing" and not game._window, "a loaded game doesn't start")
	expect(Vector2(game.walk.player.position.x - before.playerX, game.walk.player.position.z - before.playerY).length() < 0.6, "she stands elsewhere after loading")
