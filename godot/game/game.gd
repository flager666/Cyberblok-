class_name Game
extends Node
## The whole game around the story: title, character, walking, talks, windows and saves. It shows
## what the story says and passes on what the player does.

const AUTOSAVE_AFTER := 0.3
const AUTOSAVE_EVERY := 10.0
const EXPOSURE := 1.2
const CYBER := "res://scenes/cyber.tscn"

var story := Story.new()

## The flight through cyberspace, while the story is there
var cyber: Cyber
## The level of the flight has been picked
var _flies := false

## The prologue or the epilogue, while it runs
var film: Film
var _film_id := ""

var _window: Control
var _window_id := ""
var _saves := ""
var _dirty := false
var _save_in := -1.0
var _since_save := 0.0
var _second := 0.0

@onready var walk: Walk = $Walk
@onready var hud: StoryHud = $Hud/StoryHud
@onready var touch: StoryTouch = $Hud/Touch
@onready var talk: DialogueBox = $Talk/DialogueBox
@onready var windows: CanvasLayer = $Windows
@onready var fx: ScreenFx = $Fx/ScreenFx
@onready var overlay: CinematicOverlay = $Hud/Overlay
@onready var transition: CinematicTransition = $Cover/Transition
@onready var sounds: Sounds = $Sounds


func _ready() -> void:
	Lang.start()
	GameSettings.start()
	SaveSlots.load_all()
	get_tree().auto_accept_quit = false
	get_viewport().size_changed.connect(_fit_screen)
	story.changed.connect(func() -> void:
		_dirty = true
		_save_in = AUTOSAVE_AFTER)
	story.sound.connect(sounds.play)
	story.visual_fx.connect(_show_fx)
	walk.used.connect(_used)
	walk.near_changed.connect(_near_changed)
	walk.stepped.connect(func(volume: float) -> void: sounds.play(&"foot", volume))
	hud.used.connect(walk.use)
	hud.inventory_wanted.connect(open_inventory)
	hud.saves_wanted.connect(open_saves.bind("save"))
	hud.pause_wanted.connect(pause)
	hud.restart_wanted.connect(new_game)
	hud.camera_wanted.connect(_next_camera)
	hud.settings_changed.connect(_apply_settings)
	touch.used.connect(_use_near)
	touch.tapped.connect(walk.use_at)
	touch.turned.connect(walk.drag)
	touch.camera_wanted.connect(_next_camera)
	touch.taken = hud.buttons
	talk.advanced.connect(_advance)
	talk.chosen.connect(func(c: Dictionary) -> void:
		sounds.play(&"click")
		story.choose(c))
	talk.rolled.connect(story.finish_roll)
	talk.bypassed.connect(story.bypass)
	talk.sounded.connect(sounds.play)
	talk.shaken.connect(rumble)
	talk.voice_wanted.connect(func(_on: bool) -> void: toggle_voice())
	talk.line_started.connect(walk.stage.line_started)
	talk.choices_shown.connect(walk.stage.choices_shown)
	talk.choice_made.connect(walk.stage.choice_made)
	walk.fx.sounded.connect(sounds.play)
	transition.sounded.connect(sounds.play)
	transition.covered.connect(story.advance)
	_apply_settings()
	to_title()


# ── From screen to screen ────────────────────────────────────────────────────────────────────────

func _shell() -> String:
	return story.state.shell


## Everything on the screen follows the story, once a frame at most.
func _sync() -> void:
	_dirty = false
	var s := story.state
	var shell := _shell()
	var in_net: bool = s.mode == "cyberspace" and shell in ["playing", "paused", "gameover"]
	var walks: bool = shell in ["playing", "paused"] and not in_net
	_enter_net(in_net)
	_show_film(shell if shell in ["prologue", "epilogue"] else "")
	walk.visible = walks
	walk.process_mode = PROCESS_MODE_INHERIT if walks else PROCESS_MODE_DISABLED
	walk.get_node(^"Grading").visible = walks
	hud.visible = walks
	hud.busy = s.activeDialogueId != null or _wanted() != ""
	hud.behind = walk.camera.behind
	hud.objects = StoryData.MAPS[s.mapId].interactables.filter(func(o: Dictionary) -> bool: return StoryData.is_visible(o, s.act, s.flags))
	if shell in ["playing", "paused"]:
		hud.show_state(s)
	_open(_wanted())
	if shell == "playing" and s.activeDialogueId != null and not _window:
		talk.show_story(story)
	elif s.activeDialogueId == null or shell not in ["playing", "paused"]:
		talk.end()
		walk.stage.end()
	var line: String = s.activeDialogueId if walks and s.activeDialogueId != null else ""
	walk.director.wanted = line
	overlay.line = walk.director.wanted
	talk.process_mode = PROCESS_MODE_DISABLED if _window else PROCESS_MODE_INHERIT
	walk.locked = shell != "playing" or s.activeDialogueId != null or _window != null
	touch.visible = Kit.touch and walks and not walk.locked
	if cyber:
		cyber.kartofel = s.flags.kartofelCharged
		cyber.hold(shell != "playing" or s.activeDialogueId != null or _window != null)
	elif s.act >= 4 and shell == "playing":
		ResourceLoader.load_threaded_request(CYBER)


## A film lights the world its own way, so the world on foot steps out meanwhile.
func _show_film(id: String) -> void:
	if id == _film_id:
		return
	_film_id = id
	if film:
		film.queue_free()
		film = null
		sounds.set_behind(&"")
		sounds.ducks = false
	if not id:
		if not cyber and not walk.is_inside_tree():
			_bring_walk_back()
		return
	if walk.is_inside_tree():
		remove_child(walk)
	if id == "prologue":
		film = Prologue.new()
		film.finished.connect(func() -> void: story.change({"shell": "playing"}))
	else:
		var e := Epilogue.new(story.state.flags.fifiQuestCompleted or story.state.snapshot != null and story.state.snapshot.flags.fifiQuestCompleted)
		e.voice_wanted.connect(func() -> void:
			_flip("voice")
			e.settings_changed())
		e.mute_wanted.connect(func() -> void:
			_flip("muted")
			e.settings_changed())
		e.finished.connect(_epilogue_seen)
		film = e
	film.sounded.connect(sounds.play)
	film.behind_wanted.connect(sounds.set_behind)
	add_child(film)
	move_child(film, 0)


func _bring_walk_back() -> void:
	add_child(walk)
	move_child(walk, 0)
	walk.camera.make_current()
	walk.place.relight()


func _watch_epilogue() -> void:
	sounds.play(&"click")
	story.change({"shell": "epilogue", "activeDialogueId": null, "activeModal": null})


func _epilogue_seen() -> void:
	CyberRecords.write("story", "epilogue_unlocked", true)
	if story.state.snapshot != null:
		story.change({"shell": "gameover"})
	else:
		to_title()


## Cyberspace takes the place of the world on foot, which would light it otherwise.
func _enter_net(on: bool) -> void:
	if on == (cyber != null):
		return
	if not on:
		cyber.queue_free()
		cyber = null
		_bring_walk_back()
		return
	if walk.is_inside_tree():
		remove_child(walk)
	_flies = false
	cyber = load(CYBER).instantiate()
	cyber.in_story = true
	cyber.pause_asked.connect(pause)
	cyber.kartofel_used.connect(story.use_kartofel_powerbank)
	cyber.flown.connect(story.cyber_won)
	cyber.lost.connect(story.cyber_lost)
	add_child(cyber)
	move_child(cyber, 0)


func _fly(level: StringName, from: CyberWorld.Checkpoint = null) -> void:
	_flies = true
	cyber.bonuses = Cyber.options_from(story.state)
	cyber.bonus_xp = 0 if story.state.claimedXpSources.get(Story.GRADE_SOURCE) else Story.GRADE_XP
	cyber.play(level, from)
	_dirty = true

## The window that should be open now.
func _wanted() -> String:
	if _saves:
		return "saves"
	match _shell():
		"title", "character_creation", "gameover":
			return _shell()
		"paused":
			return "pause"
	if story.state.mode == "cyberspace" and not _flies and story.state.activeDialogueId == null:
		return "cyber_level"
	var modal: Variant = story.state.activeModal
	return modal if modal != null and story.state.activeDialogueId == null else ""


func _open(id: String) -> void:
	if id == _window_id:
		return
	_window_id = id
	if _window:
		_window.queue_free()
		_window = null
	match id:
		"title":
			_window = _title()
		"character_creation":
			_window = _creation()
		"gameover":
			var w := GameOverWindow.new(story)
			w.restarted.connect(new_game)
			w.title_wanted.connect(to_title)
			w.epilogue_wanted.connect(_watch_epilogue)
			if cyber and story.state.snapshot.outcome == "defeat":
				w.retry_label = "Powtórz walkę z WITEK-OMEGA" if cyber.retry_from.stage == CyberWorld.BOSS else "Ponów od poziomu %d" % cyber.retry_from.stage
				w.level = CyberRecords.read("settings", "difficulty", &"normal")
			w.retried.connect(func(level: StringName) -> void:
				story.retry_cyber()
				_fly(level, cyber.retry_from))
			_window = w
		"pause":
			var w := PauseWindow.new(story)
			w.resumed.connect(resume)
			w.saves_wanted.connect(open_saves.bind("save"))
			w.restarted.connect(new_game)
			w.title_wanted.connect(to_title)
			w.changed.connect(func() -> void:
				_apply_settings()
				w.redraw.call_deferred())
			_window = w
		"saves":
			var w := SaveWindow.new(story, _shell() in ["playing", "paused"], _saves == "save")
			w.loaded.connect(load_slot)
			w.saved.connect(func() -> void: sounds.play(&"blik"))
			w.closed.connect(func() -> void:
				_saves = ""
				_dirty = true)
			_window = w
		"inventory":
			_window = InventoryWindow.new(story)
		"neo_vinted":
			_window = ShopWindow.new(story)
		"router_minigame":
			var w := RouterGame.new(story)
			w.done.connect(story.router_done)
			w.shocked.connect(story.router_shock)
			w.sounded.connect(sounds.play)
			_window = w
		"predictive_logs":
			var w := LogsWindow.new(story)
			w.done.connect(story.logs_done)
			_window = w
		"stream_duel":
			var w := StreamWindow.new(story)
			w.done.connect(story.stream_done)
			w.sounded.connect(sounds.play)
			_window = w
		"cyber_level":
			var w := CyberLevelWindow.new(story)
			w.picked.connect(_fly)
			_window = w
	if not _window:
		return
	if _window is GameWindow:
		_window.clicked.connect(func() -> void: sounds.play(&"click"))
		if id in ["inventory", "neo_vinted", "router_minigame"]:
			_window.closed.connect(story.close_modal)
	windows.add_child(_window)


func _title() -> TitleScreen:
	var t := TitleScreen.new()
	t.clicked.connect(func() -> void: sounds.play(&"click"))
	t.started.connect(new_game)
	t.went_on.connect(func() -> void: load_slot(SaveSlots.latest()))
	t.saves_wanted.connect(open_saves.bind("load"))
	t.cyber_wanted.connect(func() -> void:
		get_window().content_scale_factor = 1.0
		get_tree().auto_accept_quit = true
		get_tree().change_scene_to_file(CYBER))
	t.epilogue_wanted.connect(_watch_epilogue)
	t.quit_wanted.connect(func() -> void: get_tree().quit())
	t.language_changed.connect(func() -> void: t.redraw.call_deferred())
	return t


func _creation() -> CreationScreen:
	var c := CreationScreen.new()
	c.closed.connect(to_title)
	c.confirmed.connect(func(build: Dictionary) -> void:
		sounds.play(&"level_up")
		begin(build))
	return c


func to_title() -> void:
	transition.stop()
	_autosave()
	_saves = ""
	story.set_state(StoryRules.initial_state(false))


func new_game() -> void:
	transition.stop()
	_autosave()
	_saves = ""
	story.set_state(StoryRules.with(StoryRules.initial_state(false), {"shell": "character_creation"}))


func begin(build: Dictionary) -> void:
	transition.stop()
	_saves = ""
	hud.forget()
	talk.end()
	story.start(build)
	walk.play(story)


func load_slot(id: String) -> void:
	var state := SaveSlots.load_state(id)
	if not state:
		return
	var record: Dictionary = SaveSlots.slots[id]
	_enter(state, "Wczytano %s · %s" % [SaveSlots.TITLES[id], record.label])


func _enter(state: Dictionary, news: String) -> void:
	transition.stop()
	_saves = ""
	hud.forget()
	talk.end()
	sounds.play(&"radio_chirp")
	_leave_net()
	story.set_state(StoryRules.with(state, {"shell": "playing", "activeModal": null, "toast": StoryRules.toast(news)}))
	walk.play(story)


## A loaded save starts its flight anew.
func _leave_net() -> void:
	_enter_net(false)
	_flies = false


func quick_save() -> void:
	var label := SaveSlots.default_label(story.state)
	if SaveSlots.save("quicksave", story.state, label):
		sounds.play(&"blik")
		story.say("Szybki zapis [F5] · %s" % label, "credit")
	else:
		story.say("Nie udało się wykonać szybkiego zapisu.", "warn")


func quick_load() -> void:
	if "quicksave" not in SaveSlots.slots:
		sounds.play(&"click")
		story.say("Brak szybkiego zapisu [F9] — najpierw zapisz grę klawiszem F5.", "warn")
		return
	_enter(SaveSlots.load_state("quicksave"), "Wczytano Szybki zapis [F9] · %s" % SaveSlots.slots.quicksave.label)


func open_saves(tab: String) -> void:
	sounds.play(&"click")
	_saves = tab
	_dirty = true


func pause() -> void:
	if _shell() == "playing" and story.state.activeModal == null and not (cyber and cyber.state == Cyber.State.RESULT and story.state.activeDialogueId == null):
		story.change({"shell": "paused"})
		_autosave()


func resume() -> void:
	sounds.play(&"click")
	if _shell() == "paused":
		story.change({"shell": "playing"})


func open_inventory() -> void:
	if _shell() == "playing" and not cyber and story.state.activeDialogueId == null and story.state.activeModal == null:
		story.change({"activeModal": "inventory"})


# ── Playing ──────────────────────────────────────────────────────────────────────────────────────

func _used(id: String) -> void:
	story.interact(id)


func _advance() -> void:
	if transition.runs():
		return
	sounds.play(StringName("blip_" + (talk.node.speaker if sounds.knows(StringName("blip_" + talk.node.speaker)) else "other")))
	var covers := story.pending_transition()
	if covers:
		transition.start(covers)
	else:
		story.advance()


func _near_changed(thing: Dictionary) -> void:
	hud.show_near(thing)
	touch.ready_to_use = not thing.is_empty()
	touch.accent = Color(thing.get("accent", "#38bdf8"))


func _use_near() -> void:
	if walk.near:
		rumble(0.2, 0.3, 0.05)
		walk.use(walk.near)


func _next_camera() -> void:
	walk.camera.behind = not walk.camera.behind
	touch.behind = walk.camera.behind
	_dirty = true


func _show_fx(id: String) -> void:
	fx.play(id)
	if id == "slap_glitch":
		rumble(0.9, 1.0, 0.26)
		var melci: Actor = walk.place.actors.get("street_melci")
		if melci:
			melci.play_once("front_kick_02")
	elif id == "shock_glitch":
		rumble(0.8, 1.0, 0.3)


func rumble(weak: float, strong: float, time: float) -> void:
	if Kit.by_pad:
		Input.start_joy_vibration(0, weak, strong, time)
	elif Kit.touch and OS.has_feature("mobile"):
		Input.vibrate_handheld(int(time * 600))


## Voice or sound, on or off.
func _flip(setting: String) -> void:
	GameSettings.put(setting, not GameSettings.value(setting))
	_apply_settings()


func toggle_voice() -> void:
	sounds.play(&"click")
	_flip("voice")
	if _shell() == "playing":
		story.say("Głos postaci włączony" if GameSettings.voice else "Głos postaci wyłączony")


func _apply_settings() -> void:
	sounds.set_volume(0.0 if GameSettings.muted else GameSettings.volume)
	walk.place.environment.environment.tonemap_exposure = EXPOSURE * GameSettings.brightness
	_fit_screen()
	if talk.visible:
		talk.show_story(story)
		talk.voice_changed()
	if not Kit.touch:
		touch.release()
	_dirty = true


## A phone shows everything bigger, by how large its screen is.
func _fit_screen() -> void:
	var wants := 1.0
	if Kit.touch and OS.has_feature("mobile"):
		var high := DisplayServer.window_get_size().y / 720.0
		wants = clampf(DisplayServer.screen_get_dpi() / 160.0 / maxf(0.1, high), 1.0, 2.0)
	if not is_equal_approx(get_window().content_scale_factor, wants) and OS.has_feature("mobile"):
		get_window().content_scale_factor = wants
	var m := Vector4.ZERO
	if OS.has_feature("mobile"):
		var safe := Rect2(DisplayServer.get_display_safe_area())
		var full := Vector2(DisplayServer.window_get_size())
		m = Vector4(maxf(0, safe.position.x), maxf(0, safe.position.y), maxf(0, full.x - safe.end.x), maxf(0, full.y - safe.end.y)) \
				* get_viewport().get_visible_rect().size.x / maxf(1, full.x)
	for c: Control in [hud, touch, talk]:
		c.offset_left = m.x
		c.offset_top = m.y
		c.offset_right = -m.z
		c.offset_bottom = -m.w
	_dirty = true


func _process(delta: float) -> void:
	if _dirty:
		_sync()
	if film is Epilogue:
		sounds.ducks = film.speaks()
	fx_shake()
	# A scene leaves only a trace of the screen's own things
	hud.modulate.a = move_toward(hud.modulate.a, 0.18 if overlay.line else 1.0, delta / 0.6)
	touch.behind = walk.camera.behind
	walk.thumb = touch.move if touch.visible else Vector2.ZERO
	walk.thumb_runs = touch.runs and touch.visible
	if _shell() != "playing" or _saves:
		return
	_second += delta
	if _second >= 1.0:
		_second -= 1.0
		story.state.playTimeSeconds += 1
	_since_save += delta
	if _save_in >= 0:
		_save_in -= delta
	if _save_in >= 0 and _save_in < delta or _since_save > AUTOSAVE_EVERY:
		_autosave()


func fx_shake() -> void:
	for layer: CanvasLayer in [$Hud, $Talk]:
		layer.offset = fx.shake


func _autosave() -> void:
	_save_in = -1.0
	_since_save = 0.0
	if _shell() in ["playing", "paused"]:
		SaveSlots.save("autosave", story.state)


## Out of the tree the world on foot isn't freed with the rest.
func _exit_tree() -> void:
	if not walk.is_inside_tree() and not walk.is_queued_for_deletion():
		walk.queue_free()


func _notification(what: int) -> void:
	match what:
		NOTIFICATION_WM_CLOSE_REQUEST:
			_autosave()
			get_tree().quit()
		NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_APPLICATION_PAUSED:
			if is_node_ready():
				_autosave()
		NOTIFICATION_WM_GO_BACK_REQUEST:
			_back()


# ── Keys ─────────────────────────────────────────────────────────────────────────────────────────

func _input(event: InputEvent) -> void:
	if event is InputEventMouseButton or event is InputEventScreenTouch:
		Kit.by_keys = false
	elif event is InputEventKey or event is InputEventJoypadButton:
		Kit.by_keys = true
		if Kit.by_pad != event is InputEventJoypadButton:
			Kit.by_pad = event is InputEventJoypadButton
			_dirty = true
	# B on a pad leaves a window
	if _window and event is InputEventJoypadButton and event.pressed and event.button_index == JOY_BUTTON_B:
		_back()
		get_viewport().set_input_as_handled()


func _back() -> void:
	if _saves:
		_saves = ""
		_dirty = true
	elif _shell() == "paused":
		resume()
	elif _shell() == "character_creation":
		to_title()
	elif story.state.activeModal in ["inventory", "neo_vinted", "router_minigame"]:
		story.close_modal()
	elif _shell() == "playing":
		pause()


func _unhandled_input(event: InputEvent) -> void:
	if event.is_echo() or not event.is_pressed():
		return
	var shell := _shell()
	var plays := shell in ["playing", "paused"]
	var took := true
	if event.is_action(&"pause"):
		if _saves or plays and story.state.activeModal in [null, "inventory"] or shell == "character_creation":
			_back()
		else:
			took = false
	elif _saves:
		took = false
	elif event.is_action(&"quicksave") and plays:
		quick_save()
	elif event.is_action(&"quickload") and (plays or shell == "gameover"):
		quick_load()
	elif not plays:
		took = false
	elif event.is_action(&"inventory") and shell == "playing":
		if story.state.activeModal == "inventory":
			story.close_modal()
		else:
			open_inventory()
	elif event.is_action(&"mute"):
		_flip("muted")
	elif event.is_action(&"voice"):
		toggle_voice()
	elif event.is_action(&"restart") and shell == "paused":
		new_game()
	else:
		took = false
	if took:
		get_viewport().set_input_as_handled()
