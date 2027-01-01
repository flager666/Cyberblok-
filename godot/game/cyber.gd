class_name Cyber
extends Node3D
## The cyberspace mode: runs the rules (sim/), draws them (view/) and moves between the start screen,
## the fight, pause, defeat and the summary.

## In the story: WITEK-OMEGA has fallen and the summary was read
signal flown(grade: String)
## In the story: the last ship is gone; the stage and the boss's health in percent
signal lost(stage: int, boss_hp: float)
## In the story: the Kartofel-Bank was used up
signal kartofel_used
signal pause_asked

enum State { MENU, PLAYING, PAUSED, OVER, RESULT }

const RUMBLE := {
	&"big_explosion": [0.55, 0.85, 0.19], &"powerup": [0.25, 0.35, 0.08], &"bomb": [0.85, 1.0, 0.29],
	&"hit": [0.75, 1.0, 0.22], &"warning": [0.6, 0.8, 0.25], &"transform": [0.5, 0.7, 0.4],
	&"dash": [0.3, 0.5, 0.12], &"beam_fire": [0.4, 0.5, 0.2], &"stomp": [0.5, 0.75, 0.14], &"cannon_fire": [0.9, 1.0, 0.42],
}
const CINEMATIC_FOV := 44.0

## Tests set this to fly the ship: called with the world, returns a CyberInput.
var pilot := Callable()

## Part of the story: its bonuses for a flight (see options_from); the story shows the menus itself.
## Set before this enters the tree.
var in_story := false
var bonuses := {}
## A charged Kartofel-Bank is at hand
var kartofel := false
## XP the story still has for an A or an S
var bonus_xp := 0
## Where the last flight ended, for a retry
var retry_from: CyberWorld.Checkpoint

var state := State.MENU
var world: CyberWorld
var view := &"top"
var frame := ViewFrame.new()

var _radio: CyberRadio
var _on_air := {}
var _auto_fire := true
var _bomb := false
var _skip := false
var _calm := false

# the chosen view, easing over from the previous one
var _shown := &"top"
var _pose := CyberCamera.Pose.new()
var _pose_from := CyberCamera.Pose.new()
var _low_from := 0.0
var _blend := 1.0
var _follow := Vector2.ZERO
var _intro := 0.0
## how far the low cameras have followed the ship up
var _lift := 0.0
var _came_down := false
var _fought_mech := false

@onready var camera: Camera3D = $Camera
@onready var hud: Hud = $Hud
@onready var screens: Screens = $Screens
@onready var _deck: Deck = $Deck
@onready var _ship: PlayerShip = $PlayerShip
@onready var _enemies: EnemiesView = $Enemies
@onready var _bullets: BulletsView = $Bullets
@onready var _effects: EffectsView = $Effects
@onready var _witek: Witek = $Witek
@onready var _hazards: HazardsView = $Hazards
@onready var _power_ups: PowerUpsView = $PowerUps
@onready var _ship_light: OmniLight3D = $ShipLight
@onready var _boss_light: OmniLight3D = $BossLight
@onready var _sounds: Sounds = $Sounds


func _ready() -> void:
	Lang.start()
	view = _chosen_view()
	_shown = view
	hud.hidden = CyberRecords.read("settings", "hud_hidden", false)
	hud.view = view
	hud.hide_wanted.connect(toggle_hud)
	hud.view_wanted.connect(next_view)
	hud.pause_wanted.connect(pause)
	screens.start.connect(func(level: StringName) -> void: play(level))
	screens.resume.connect(_resume)
	screens.retry.connect(func(level: StringName) -> void: play(level, retry_from))
	screens.menu.connect(func() -> void:
		if in_story:
			screens.close()
			flown.emit(CyberRecords.grade(world.run))
		else:
			to_menu())
	screens.settings_changed.connect(_read_settings)
	hud.kartofel_wanted.connect(_use_kartofel)
	screens.clicked.connect(func() -> void: _sounds.play(&"click"))
	hud.touch.bomb.connect(func() -> void: _bomb = true)
	get_viewport().size_changed.connect(_fit_screen)
	_fit_screen()
	_read_settings()
	frame.camera = camera
	_enemies.warm_up()
	to_menu()


static func _chosen_view() -> StringName:
	var v: StringName = CyberRecords.read("settings", "view", &"top")
	return v if v in CyberCamera.VIEWS else &"top"


func _read_settings() -> void:
	_calm = CyberRecords.read("settings", "calm", false)
	_sounds.set_volume(CyberRecords.read("settings", "volume", 0.8))


## Keeps the HUD clear of a phone's camera hole and rounded corners.
func _fit_screen() -> void:
	if not OS.has_feature("mobile"):
		return
	var safe := Rect2(DisplayServer.get_display_safe_area())
	var full := Vector2(DisplayServer.window_get_size())
	var scale_by := get_viewport().get_visible_rect().size.x / maxf(1, full.x)
	hud.set_margins(Vector4(
			maxf(0, safe.position.x), maxf(0, safe.position.y),
			maxf(0, full.x - safe.end.x), maxf(0, full.y - safe.end.y)) * scale_by)


# --- From screen to screen -----------------------------------------------------------------------

## What the story so far gives to a flight.
static func options_from(s: Dictionary) -> Dictionary:
	var f: Dictionary = s.flags
	return {
		"skrypty": s.stats.skrypty, "firewall": f.boughtFirewall, "server_cooled": f.serverCooled,
		"biological_reset": f.biologicalReset, "golden_silicon": f.gpuOutcome == "mounted",
		"flager_aegis": f.gpuOutcome == "gifted_flager",
		"flager": _tone("flager", s), "witek": _tone("witek", s),
	}


static func _tone(npc: String, s: Dictionary) -> String:
	return "warm" if Relationships.of(npc, s.flags, s.stats).tier in ["warm", "trusted"] else "cold"


func _new_world(level: StringName, options := {}) -> void:
	world = CyberWorld.new(level, bonuses.merged({"vertical": true, "width": Arena.WIDTH}).merged(options))
	frame.world = world
	_radio = CyberRadio.new(bonuses.get("flager", "cold"), bonuses.get("witek", "cold"))
	_on_air = {}
	hud.say({})
	_enemies.clear()
	_bullets.clear()
	_effects.clear()
	_witek.clear()
	frame.cinematic = 0.0
	frame.rise = 0.0
	_lift = 0.0
	_came_down = false
	_fought_mech = false
	var chosen := _chosen_view()
	if view != chosen: # the camera lent to the fight with the mech goes back
		view = chosen
		hud.view = chosen
	_follow = Vector2(Arena.x(world.player.x), Arena.z(world.player.y))
	_blend = 1.0
	_intro = 0.0


func to_menu() -> void:
	state = State.MENU
	var level: StringName = CyberRecords.read("settings", "difficulty", &"normal")
	_new_world(level)
	if in_story:
		screens.close()
		hud.touch.used = Kit.touch
	else:
		screens.open_start(level)


## Starts a flight, from the beginning or from the checkpoint of the one just lost.
func play(level: StringName, from: CyberWorld.Checkpoint = null) -> void:
	CyberRecords.write("settings", "difficulty", level)
	_new_world(level, {"intros": true})
	if from:
		world.apply_checkpoint(from)
	_bomb = false
	_skip = false
	screens.close()
	state = State.PLAYING


func pause() -> void:
	if in_story:
		pause_asked.emit()
	elif state == State.PLAYING:
		state = State.PAUSED
		screens.open_pause()


## The story's own pause, windows and talks stop the flight.
func hold(on: bool) -> void:
	if on and state == State.PLAYING:
		state = State.PAUSED
	elif not on and state == State.PAUSED:
		_resume()


func _use_kartofel() -> void:
	if kartofel and state == State.PLAYING and world.kartofel_powerbank():
		kartofel = false
		_sounds.play(&"bio_reset")
		rumble(0.45, 0.7, 0.18)
		kartofel_used.emit()


func _resume() -> void:
	_bomb = false
	screens.close()
	state = State.PLAYING


func _notification(what: int) -> void:
	if in_story:
		return
	if what in [NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_APPLICATION_PAUSED] and not pilot.is_valid():
		pause()
	elif what == NOTIFICATION_WM_GO_BACK_REQUEST:
		if state == State.PLAYING:
			pause()
		elif state == State.PAUSED:
			_resume()
		elif state == State.MENU:
			get_tree().quit()


func toggle_hud() -> void:
	hud.hidden = not hud.hidden
	CyberRecords.write("settings", "hud_hidden", hud.hidden)


func next_view() -> void:
	set_view(CyberCamera.next(view))
	CyberRecords.write("settings", "view", view)


func set_view(v: StringName) -> void:
	view = v
	hud.view = v
	hud.name_view(v, CyberCamera.LABEL_TIME)


# --- Controls ------------------------------------------------------------------------------------

func _unhandled_input(event: InputEvent) -> void:
	if event.is_echo():
		return
	if event.is_action_pressed(&"pause") and not in_story:
		if state == State.PLAYING:
			pause()
		elif state == State.PAUSED:
			_resume()
		return
	if state != State.PLAYING:
		return
	if event.is_action_pressed(&"bomb"):
		_bomb = true
	elif event.is_action_pressed(&"kartofel"):
		_use_kartofel()
	elif event.is_action_pressed(&"auto_fire"):
		_auto_fire = not _auto_fire
	elif event.is_action_pressed(&"hud"):
		toggle_hud()
	elif event.is_action_pressed(&"view"):
		next_view()
	if event.is_action_pressed(&"fire") or event.is_action_pressed(&"skip") or event is InputEventScreenTouch and event.pressed:
		_skip = true


func _read_input() -> CyberInput:
	if pilot.is_valid():
		return pilot.call(world)
	var i := CyberInput.new()
	var move := Input.get_vector(&"move_left", &"move_right", &"move_up", &"move_down", 0.2)
	if hud.touch.move != Vector2.ZERO:
		move = hud.touch.move
	i.move_x = move.x
	i.move_y = move.y
	i.rise = Input.get_axis(&"dive", &"climb")
	i.height = hud.touch.height
	i.fire_held = _auto_fire or Input.is_action_pressed(&"fire")
	i.bomb_pressed = _bomb
	i.skip_intro = _skip
	_bomb = false
	_skip = false
	return i


# --- Every frame ---------------------------------------------------------------------------------

func _process(delta: float) -> void:
	advance(delta)


## One frame of `delta` seconds (tests call it with a fixed step).
func advance(delta: float) -> void:
	var dt := minf(delta, 0.05)
	if state == State.PLAYING:
		world.step(delta, _read_input())
		_radio.step(world, dt)
		if _radio.current != _on_air:
			_on_air = _radio.current
			hud.say(_on_air)
			if not _on_air.is_empty():
				_sounds.play(&"radio")
		_sounds.play_all(world)
		for s in world.sounds:
			if RUMBLE.has(s):
				rumble(RUMBLE[s][0], RUMBLE[s][1], RUMBLE[s][2])
		_enemies.note_kills(world)
		if world.tall():
			_meet_mech()
		if world.climax_reported:
			_finish()
		elif world.defeated:
			retry_from = world.retry_checkpoint()
			state = State.OVER
			_sounds.play(&"defeat")
			if in_story:
				lost.emit(world.stage, roundf(world.boss.hp / world.boss.max_hp * 100) if world.boss.active else 100.0)
			else:
				screens.open_defeat(retry_from, world.difficulty, world.score)
	frame.dt = 0.0 if state == State.PAUSED else dt
	_draw()


## From behind the ship the mech's height shows best, so the camera comes down there while the
## transformation has the picture. [V] still changes it, and the player's own choice comes back with
## the next flight.
func _meet_mech() -> void:
	var stands := world.boss.form == &"mech"
	if not _came_down and (stands or frame.cinematic > 0.9):
		_came_down = true
		if CyberCamera.lowness(view) == 0:
			view = &"chase"
			hud.view = view
	if not stands or _fought_mech:
		return
	_fought_mech = true
	if not CyberRecords.read("settings", "knows_heights", false):
		CyberRecords.write("settings", "knows_heights", true)
		hud.teach_heights()


func _finish() -> void:
	state = State.RESULT
	_sounds.play(&"victory")
	var previous := CyberRecords.submit(world.run, world.score)
	screens.open_result(world.run, world.score, previous, bonus_xp)


func rumble(weak: float, strong: float, seconds: float) -> void:
	for pad in Input.get_connected_joypads():
		Input.start_joy_vibration(pad, weak, strong, seconds)
	if OS.has_feature("mobile") and strong >= 0.8:
		Input.vibrate_handheld(int(seconds * 250))


func _draw() -> void:
	var f := frame
	_update_view(f)
	_deck.draw(f, 145.0 if state == State.MENU else 0.0)
	_ship.draw(f, _shown, _intro)
	_ship_light.position = Vector3(_ship.position.x, _ship.position.y + 1.45, _ship.position.z)
	_witek.draw(f, _effects)
	for s in _witek.sounds:
		_sounds.play(s)
	_effects.note_fx(f)
	_bullets.note_sparks(world)
	_enemies.draw(f)
	_hazards.draw(f)
	_power_ups.draw(f)
	_boss_light.light_energy = _witek.glow_energy
	_boss_light.position = _witek.glow_at
	_boss_light.light_color = _witek.glow_color
	_effects.draw(f)
	_place_camera(f)
	_bullets.draw(f)
	hud.flash(0.0 if _calm else _witek.laser.flash * 0.4)
	hud.kartofel = kartofel and state == State.PLAYING
	hud.touch.active = state == State.PLAYING
	hud.update(f, state in [State.PLAYING, State.PAUSED, State.OVER, State.RESULT], _calm)


# --- Cameras -------------------------------------------------------------------------------------

func _update_view(f: ViewFrame) -> void:
	var ship := Vector2(Arena.x(world.player.x), Arena.z(world.player.y))
	if view != _shown:
		_pose_from = _pose.lerp_to(_pose, 0)
		_low_from = f.low
		_blend = 1.0 if _calm else 0.0
		_shown = view
	_blend = minf(1.0, _blend + f.dt / CyberCamera.BLEND_TIME)
	_follow = _follow.lerp(ship, Arena.ease_by(14.0 if _shown == &"cockpit" else 6.0, f.dt))
	var size := get_viewport().get_visible_rect().size
	var goal := CyberCamera.pose(_shown, _follow.x, _follow.y, size.x / size.y, Arena.W, Arena.D)
	var k := smoothstep(0, 1, _blend)
	_pose = _pose_from.lerp_to(goal, k)
	f.low = lerpf(_low_from, CyberCamera.lowness(_shown), k)
	# WITEK's transformation: the backdrop slows down, the camera comes over to him
	var show := Witek.show_time(world)
	f.time_scale = WitekShow.time_scale(show) if show >= 0 else 1.0
	f.cinematic += ((WitekShow.camera_blend(show) if show >= 0 else 0.0) - f.cinematic) * Arena.ease_by(6, f.dt)
	if f.cinematic < 1e-3:
		f.cinematic = 0.0
	f.rise += ((1.0 if world.tall() else 0.0) - f.rise) * Arena.ease_by(2.5, f.dt)
	if absf(f.rise - roundf(f.rise)) < 2e-3:
		f.rise = roundf(f.rise)
	f.stand = _pose.stand
	# seen from above, the deck comes up to where a ship at cruising height is in the old plane
	f.floor_y = lerpf(Arena.FLOOR_Y + Arena.LOW_LIFT * f.low,
			lerpf(Arena.PLAY_Y - CyberWorld.CRUISE * Arena.SCALE, Arena.FLOOR_Y + Arena.LOW_LIFT, f.low), f.rise)
	_lift += (f.up(world.player.h) - Arena.PLAY_Y - _lift) * Arena.ease_by(12.0 if _shown == &"cockpit" else 6.0, f.dt)
	f.camera_from = _pose.pos + Vector3(0, _lift * 0.9 * f.low, 0)
	f.in_cockpit = _shown == &"cockpit" and _blend > 0.55 and _intro < 0.3 and f.cinematic < 0.3


func _place_camera(f: ViewFrame) -> void:
	var at := _pose.pos + Vector3(0, _lift * 0.9 * f.low, 0)
	var look := _pose.look + Vector3(0, _lift * 0.75 * f.low, 0)
	if f.cinematic > 0:
		# round WITEK while he rebuilds himself, with a kick at the burst and at the landing
		var show := Witek.show_time(world)
		var orbit := WitekShow.camera_orbit(show) if show >= 0 and not _calm else 0.3
		var reach := 1.0 - 0.1 * WitekShow.camera_punch(show) if show >= 0 and not _calm else 1.0
		var boss := Arena.at(world.boss.x, world.boss.y) + Vector3(0, 0, 0.4)
		at = at.lerp(boss + Vector3(sin(orbit) * 4.8, 13.15, cos(orbit) * 4.8) * reach, f.cinematic)
		look = look.lerp(boss, f.cinematic)
	# the stage's name: down behind the ship and back up
	var t := 1.0 - world.intro / CyberWorld.STAGE_INTRO_TIME
	var goal := smoothstep(0, 0.3, t) * (1.0 - smoothstep(0.55, 1, t)) if world.intro > 0 and not _calm else 0.0
	_intro += (goal - _intro) * Arena.ease_by(12, f.dt)
	if _intro > 1e-3:
		var ship := Vector2(Arena.x(world.player.x), Arena.z(world.player.y))
		at = at.lerp(Vector3(ship.x * 0.8, 5.2, ship.y + 8.5), _intro)
		look = look.lerp(Vector3(ship.x * 0.9, 0.4, ship.y - 7), _intro)
	var shake := 0.0 if _calm or state == State.PAUSED else world.trauma * world.trauma * 0.75
	at += Vector3(randf() - 0.5, (randf() - 0.5) * 0.4, randf() - 0.5) * shake
	camera.fov = lerpf(_pose.fov, CINEMATIC_FOV, f.cinematic)
	camera.look_at_from_position(at, look)
	# from behind the ship the horizon leans a little into the turn
	if f.low > 0 and not _calm:
		camera.rotate_object_local(Vector3.BACK, _ship.roll * (0.2 if _shown == &"cockpit" else 0.1) * f.low * (1.0 - f.cinematic) * (1.0 - _intro))
