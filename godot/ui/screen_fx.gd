class_name ScreenFx
extends Control
## A slap, an electric shock and the reset of the body: a flash over the whole screen for a moment.

const SHOWS := {
	"slap_glitch": {"time": 0.72, "keys": [[0, 0], [0.15, 0.92], [0.32, 0.35], [0.52, 0.85], [1, 0]], "fill": Color(0.86, 0.08, 0.12, 0.38),
		"edge": Color("f43f5e"), "text": "OPTIC_ERR // BIOMETRIC TRAUMA · -15% HEP"},
	"shock_glitch": {"time": 0.56, "keys": [[0, 0], [0.1, 0.92], [0.24, 0.18], [0.38, 0.84], [0.56, 0.25], [0.7, 0.7], [1, 0]], "fill": Color(0.22, 0.74, 0.97, 0.38),
		"edge": Color("38bdf8"), "text": "ESD_DISCHARGE // PORAŻENIE ELEKTROSTATYCZNE"},
	"fade_reset": {"time": 2.1, "keys": [[0, 0], [0.2, 1], [0.72, 1], [1, 0]], "fill": Color("03050a"),
		"edge": Color("34d399"), "text": "RESET BIOLOGICZNY · NANOBOTY MEDYCZNE AKTYWNE"},
}
const SHAKE_TIME := 0.42

## How far the picture is off its place now
var shake := Vector2.ZERO

var _show := {}
var _time := 0.0
var _back := ColorRect.new()
var _word := Label.new()


func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	_back.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	_back.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_back)
	var c := CenterContainer.new()
	c.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	c.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(c)
	c.add_child(_word)
	visible = false


func play(id: String) -> void:
	_show = SHOWS[id]
	_time = 0.0
	visible = true
	_back.color = _show.fill
	if GameSettings.calm and id != "fade_reset":
		_back.color.a *= 0.3
	_word.text = Kit.t(_show.text)
	_word.add_theme_font_override(&"font", Kit.mono_bold)
	_word.add_theme_font_size_override(&"font_size", 13 if Kit.touch else 15)
	_word.add_theme_color_override(&"font_color", _show.edge.lightened(0.4))
	_word.add_theme_stylebox_override(&"normal", Kit.box(Color("05080cd9"), _show.edge, 1, 12))
	modulate.a = 0


func _process(delta: float) -> void:
	if not _show:
		return
	_time += delta
	var at: float = _time / _show.time
	var keys: Array = _show.keys
	for i in range(1, keys.size()):
		if at <= keys[i][0]:
			modulate.a = lerpf(keys[i - 1][1], keys[i][1], inverse_lerp(keys[i - 1][0], keys[i][0], at))
			break
	var left := clampf(1.0 - _time / SHAKE_TIME, 0, 1) if _show.time < 1 and not GameSettings.calm else 0.0
	shake = Vector2(sin(_time * 88) * 11, cos(_time * 71) * 6) * left
	if at >= 1:
		_show = {}
		visible = false
		shake = Vector2.ZERO
