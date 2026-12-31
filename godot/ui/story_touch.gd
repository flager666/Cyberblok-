class_name StoryTouch
extends Control
## Walking with the thumbs: the stick where the left thumb lands, run, use and camera on the right,
## and the rest of the screen turns the camera. A short tap uses the thing under the finger.

signal used
signal tapped(at: Vector2)
signal turned(by: Vector2)
signal camera_wanted

const REACH := 58.0
const DEAD := 0.12
const TAP := 9.0
const TAP_TIME := 0.3

var move := Vector2.ZERO
var runs := false
var ready_to_use := false
var accent := Kit.SKY
var behind := true
## Gives the controls that take a finger themselves
var taken := Callable()

var _stick := -1
var _base := Vector2.ZERO
var _look := -1
var _looked := 0.0
var _since := 0
var _run := -1
var _use := -1


func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	visibility_changed.connect(release)


func release() -> void:
	_stick = -1
	_look = -1
	_run = -1
	_use = -1
	move = Vector2.ZERO
	runs = false


func _spots() -> Dictionary:
	return {"use": [size - Vector2(62, 62), 40.0], "run": [size - Vector2(150, 48), 30.0], "camera": [size - Vector2(48, 150), 24.0]}


func _input(event: InputEvent) -> void:
	if not is_visible_in_tree():
		return
	if event is InputEventScreenTouch:
		if event.pressed:
			_down(event)
		else:
			_up(event)
	elif event is InputEventScreenDrag:
		if event.index == _stick:
			_steer(event.position)
		elif event.index == _look:
			_looked += event.relative.length()
			turned.emit(event.relative)


func _down(e: InputEventScreenTouch) -> void:
	var spots := _spots()
	for id: String in spots:
		if e.position.distance_to(spots[id][0]) < spots[id][1] * 1.25:
			match id:
				"use":
					_use = e.index
				"run":
					_run = e.index
					runs = true
				"camera":
					camera_wanted.emit()
			queue_redraw()
			return
	if taken:
		for c: Control in taken.call():
			if c.get_global_rect().has_point(e.position):
				# The first finger works as a mouse, the next ones don't
				if e.index > 0 and c is Button:
					c.pressed.emit()
				return
	if e.position.x < size.x * 0.45 and _stick < 0:
		_stick = e.index
		_base = e.position
		_steer(e.position)
	elif _look < 0:
		_look = e.index
		_looked = 0
		_since = Time.get_ticks_msec()


func _up(e: InputEventScreenTouch) -> void:
	if e.index == _stick:
		_stick = -1
		move = Vector2.ZERO
	elif e.index == _look:
		_look = -1
		if _looked < TAP and Time.get_ticks_msec() - _since < TAP_TIME * 1000 and not e.canceled:
			tapped.emit(e.position)
	elif e.index == _run:
		_run = -1
		runs = false
	elif e.index == _use:
		_use = -1
		if not e.canceled:
			used.emit()


func _steer(at: Vector2) -> void:
	var off := at - _base
	if off.length() > REACH:
		_base = at - off.limit_length(REACH)
		off = at - _base
	var push := off.length() / REACH
	move = off.normalized() * clampf((push - DEAD) / (1.0 - DEAD), 0, 1)


func _process(_delta: float) -> void:
	if visible:
		queue_redraw()


func _draw() -> void:
	var held := _stick >= 0
	var at := _base if held else Vector2(REACH + 30, size.y - REACH - 26)
	var clear := 1.0 if held else 0.55
	draw_circle(at, REACH, Color(Color("070c14"), 0.35 * clear), true, -1, true)
	draw_circle(at, REACH, Color(Kit.PALE, 0.5 * clear), false, 1.5, true)
	draw_circle(at + move * REACH * 0.62, 24, Color(Kit.SKY, 0.6 * clear), true, -1, true)
	if not held:
		_word(at + Vector2(0, 4), Kit.t("RUCH"), 11, Color.WHITE)
	var spots := _spots()
	_disc(spots.use, Kit.t("AKCJA"), accent if ready_to_use else Kit.DIM, _use >= 0, ready_to_use)
	_disc(spots.run, Kit.t("BIEG"), Kit.PALE, runs, true)
	_disc(spots.camera, "TPP" if behind else "ISO", Kit.PALE, false, true)


func _disc(spot: Array, text: String, color: Color, down: bool, on: bool) -> void:
	draw_circle(spot[0], spot[1], Color(Color("070c14").lerp(color, 0.55 if down else 0.0), 0.6), true, -1, true)
	draw_circle(spot[0], spot[1], Color(color, 0.9 if on else 0.35), false, 2, true)
	_word(spot[0] + Vector2(0, 4), text, 12 if spot[1] > 35 else 10, color)


func _word(at: Vector2, text: String, font_size: int, color: Color) -> void:
	var wide := Kit.mono_bold.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size).x
	draw_string(Kit.mono_bold, at - Vector2(wide / 2, 0), text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, color)
