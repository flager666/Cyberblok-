class_name TouchControls
extends Control
## Flying with the thumbs: the stick appears wherever the left thumb lands, the EMP button sits
## under the right one, and over it, in the fight with the mech, a slider for the ship's height. Shown from the first touch until a key or a pad is used.

signal bomb
## a finger came down on one of the HUD's buttons
signal pressed(button: Button)
signal used_changed(on: bool)

const REACH := 62.0
const DEAD := 0.12
const EMP := 50.0
const HAZE := Color("070c14")

## the stick, −1..1
var move := Vector2.ZERO
## the height asked for with the slider, 0..1, or −1 while no finger is on it
var height := -1.0
## heights count: the slider is there; the ship's own height, 0..1
var heights := false:
	set(v):
		if heights != v:
			heights = v
			_lifter = -1
			height = -1.0
var flies_at := 0.0
var bombs := 0
var ready_to_fire := false
var margins := Vector4.ZERO
## HUD buttons: with a thumb on the stick the second finger is not a mouse any more
var buttons: Array[Button] = []
var used := false:
	set(v):
		if used != v:
			used = v
			visible = v and active
			release()
			used_changed.emit(v)
## only during the fight
var active := false:
	set(v):
		if active != v:
			active = v
			visible = v and used
			release()

var _finger := -1
var _lifter := -1
var _base := Vector2.ZERO
var _pushed := 0.0


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	visible = false


func release() -> void:
	_finger = -1
	_lifter = -1
	height = -1.0
	move = Vector2.ZERO


func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed:
			used = true
		if active:
			_touch(event)
	elif event is InputEventScreenDrag:
		if event.index == _finger:
			_steer(event.position)
		elif event.index == _lifter:
			_lift(event.position)
	elif event is InputEventKey or event is InputEventJoypadButton:
		used = false


func _touch(event: InputEventScreenTouch) -> void:
	if not event.pressed or event.canceled:
		if event.index == _finger:
			_finger = -1
			move = Vector2.ZERO
		elif event.index == _lifter:
			_lifter = -1
			height = -1.0
		return
	for b in buttons:
		if b.is_visible_in_tree() and b.get_global_rect().grow(5).has_point(event.position):
			pressed.emit(b)
			return
	if heights and _lifter < 0 and slider().grow_individual(34, 26, 34, 16).has_point(event.position):
		_lifter = event.index
		_lift(event.position)
		return
	if event.position.distance_to(_emp_at()) < EMP * 1.35:
		_pushed = 1.0
		bomb.emit()
	elif event.position.x < size.x * 0.5 and _finger < 0:
		_finger = event.index
		_base = event.position
		_steer(event.position)


func _steer(at: Vector2) -> void:
	var off := at - _base
	# a thumb that has slid too far pulls the stick along, so turning back answers at once
	if off.length() > REACH:
		_base = at - off.limit_length(REACH)
		off = at - _base
	var push := off.length() / REACH
	move = off.normalized() * clampf((push - DEAD) / (1.0 - DEAD), 0, 1)


func _lift(at: Vector2) -> void:
	var s := slider()
	height = clampf((s.end.y - at.y) / s.size.y, 0, 1)


## The slider's track, over the EMP button.
func slider() -> Rect2:
	var tall := clampf(size.y * 0.3, 120, 230)
	var emp := _emp_at()
	return Rect2(emp.x - 13, emp.y - EMP - 34 - tall, 26, tall)


func _emp_at() -> Vector2:
	return size - Vector2(margins.z + EMP + 26, margins.w + EMP + 26)


func _process(delta: float) -> void:
	if visible:
		_pushed = move_toward(_pushed, 0, delta * 5)
		queue_redraw()


func _draw() -> void:
	var held := _finger >= 0
	var at := _base if held else Vector2(margins.x + REACH + 44, size.y - margins.w - REACH - 44)
	var clear := 1.0 if held else 0.45
	draw_circle(at, REACH, Color(HAZE, 0.3 * clear), true, -1, true)
	draw_circle(at, REACH, Color(Kit.PALE, 0.5 * clear), false, 1.5, true)
	draw_circle(at + move * REACH * 0.62, 25, Color(Kit.SKY, 0.6 * clear), true, -1, true)
	if heights:
		_draw_slider()
	var emp := _emp_at()
	var hue := Kit.PALE if ready_to_fire else Kit.DIM
	draw_circle(emp, EMP * (1.0 - 0.06 * _pushed), Color(HAZE.lerp(Kit.SKY, 0.6 * _pushed), 0.55), true, -1, true)
	draw_circle(emp, EMP * (1.0 - 0.06 * _pushed), Color(hue, 0.9 if ready_to_fire else 0.35), false, 2, true)
	_centred(emp + Vector2(0, 1), "EMP", 20, hue)
	_centred(emp + Vector2(0, 21), "×%d" % bombs, 16, hue)


func _centred(at: Vector2, text: String, font_size: int, color: Color) -> void:
	var wide := Kit.mono_bold.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size).x
	draw_string(Kit.mono_bold, at - Vector2(wide / 2, 0), text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, color)


func _draw_slider() -> void:
	var s := slider()
	var clear := 1.0 if _lifter >= 0 else 0.6
	Hud.draw_heights(self, s, clear)
	draw_circle(Vector2(s.get_center().x, s.end.y - flies_at * s.size.y), 22, Color(Kit.SKY, 0.75 * clear), true, -1, true)
