class_name CinematicTransition
extends Control
## Covers the whole screen between two parts of a scene: the service lift down to −2, the plug into
## the net and the plug out of it. While it covers everything the story moves on beneath it.

## The screen is covered: now
signal covered
signal sounded(sound: StringName)

const FADE := 0.45
## Pictures the new place may draw before it is shown
const DRAWN_FIRST := 8
const SHAKE := [[0.44, Vector2.ZERO], [0.46, Vector2(3, -4)], [0.48, Vector2(-3, 3)], [0.5, Vector2(2, -2)], [0.52, Vector2.ZERO]]

var id := ""
var _t := 0.0
var _switched := false
var _frames := 0
var _fade := -1.0
var _hummed := false
var _grid := ColorRect.new()


func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	visible = false
	_grid.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	_grid.mouse_filter = MOUSE_FILTER_IGNORE
	_grid.show_behind_parent = false
	_grid.material = ShaderMaterial.new()
	_grid.material.shader = preload("res://shaders/jack_grid.gdshader")
	add_child(_grid)


func runs() -> bool:
	return id != ""


func start(which: String) -> void:
	id = which
	_t = 0
	_switched = false
	_frames = 0
	_fade = -1
	_hummed = false
	modulate.a = 1
	visible = true
	_grid.visible = id == "jack_in"
	match id:
		"elevator":
			sounded.emit(&"elevator")
		"jack_in":
			sounded.emit(&"cable_click")
		"jack_out":
			sounded.emit(&"glitch")
			sounded.emit(&"spark")
	queue_redraw()


func stop() -> void:
	id = ""
	visible = false


func _process(delta: float) -> void:
	if not id:
		return
	# A place that takes long to load must not eat the time of the picture
	_t += minf(delta, 0.05)
	if _switched:
		_frames += 1
	elif _t >= Cinematics.COVER_DELAY:
		_switched = true
		covered.emit()
	if id == "jack_in" and not _hummed and _t >= 0.35:
		_hummed = true
		sounded.emit(&"holo")
	var time: float = Cinematics.TRANSITION_TIME[id]
	if _fade < 0.0 and _t >= time - FADE and _frames >= DRAWN_FIRST:
		_fade = 0
	elif _fade >= 0.0:
		_fade += delta / FADE
	modulate.a = 1.0 - clampf(_fade, 0, 1)
	if _fade >= 1.0:
		stop()
		return
	(_grid.material as ShaderMaterial).set_shader_parameter(&"at", 0.6 if GameSettings.calm else clampf(_t / time, 0, 1))
	(_grid.material as ShaderMaterial).set_shader_parameter(&"size", size)
	queue_redraw()


func _word(text: String, y: float, points: int, color: Color) -> void:
	draw_string(Kit.mono_bold, Vector2(0, y), text, HORIZONTAL_ALIGNMENT_CENTER, size.x, points, color)


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color("020611") if id == "jack_in" else Color.BLACK)
	var at := _t / (Cinematics.TRANSITION_TIME[id] as float) if id else 0.0
	match id:
		"elevator":
			_lift(at)
		"jack_in":
			var flash := at / 0.08 if at < 0.08 else 1.0 - (at - 0.08) / 0.22
			draw_rect(Rect2(Vector2.ZERO, size), Color(1, 1, 1, clampf(flash, 0, 1) * (0.25 if GameSettings.calm else 1.0)))
			_word(Kit.t("SYNCHRONIZACJA SYNAPS · PORT RDZENIA OTWARTY"), size.y * 0.82, 14, Color("67e8f9"))
		"jack_out":
			_collapse(at)
			_word(Kit.t("ODŁĄCZONO · KABEL WYRWANY Z PORTU"), size.y * 0.82, 14, Color(0.97, 0.44, 0.44, 0.9))


func _lift(at: float) -> void:
	var off := Vector2.ZERO
	if not GameSettings.calm:
		for i in range(1, SHAKE.size()):
			if at >= SHAKE[i - 1][0] and at < SHAKE[i][0]:
				off = SHAKE[i - 1][1].lerp(SHAKE[i][1], inverse_lerp(SHAKE[i - 1][0], SHAKE[i][0], at))
	draw_set_transform(off)
	var y := -fposmod(0.0 if GameSettings.calm else _t / 0.9 * 900, 300.0)
	while y < size.y:
		draw_rect(Rect2(0, y + 120, size.x, 20), Color(0.98, 0.75, 0.14, 0.045))
		draw_rect(Rect2(0, y + 128, size.x, 4), Color(1, 0.93, 0.71, 0.24))
		y += 300
	var floor_ := -1 if at < 0.55 else -2
	var middle := size / 2
	_word(Kit.t("WINDA SERWISOWA"), middle.y - 62, 14, Color(0.98, 0.75, 0.14, 0.8))
	var plate := Rect2(middle - Vector2(62, 40), Vector2(124, 80))
	for i: int in 4:
		draw_rect(plate.grow(i * 4), Color(0.96, 0.62, 0.04, 0.05), true)
	draw_rect(plate, Color(0, 0, 0, 0.7))
	draw_rect(plate, Color(0.96, 0.62, 0.04, 0.5), false, 1)
	_word(str(floor_), middle.y + 20, 58, Color("fcd34d"))
	_word(Kit.t("POZIOM MIESZKALNY" if floor_ == -1 else "SERWEROWNIA · BRAK W SPISIE PIĘTER"), middle.y + 68, 13, Kit.DIM)
	draw_set_transform(Vector2.ZERO)


## An old screen switched off: rusty noise falls into a line, the line into a dot.
func _collapse(at: float) -> void:
	var high := 1.0
	var wide := 1.0
	var alpha := 1.0
	if at > 0.55:
		high = lerpf(1, 0.008, minf(1, (at - 0.55) / 0.15))
	if at > 0.7:
		var k := minf(1, (at - 0.7) / 0.1)
		wide = lerpf(1, 0.2, k)
		alpha = lerpf(1, 0.8, k)
	if at > 0.8:
		var k := minf(1, (at - 0.8) / 0.2)
		wide = lerpf(0.2, 0, k)
		alpha = lerpf(0.8, 0, k)
	draw_set_transform(size / 2 * (Vector2.ONE - Vector2(wide, high)), 0, Vector2(wide, high))
	var step := 0 if GameSettings.calm else int(_t / 0.06) % 3
	var y := -float(step) * 80
	while y < size.y:
		draw_rect(Rect2(0, y, size.x, 3), Color(0.76, 0.25, 0.05, 0.55 * alpha))
		draw_rect(Rect2(0, y + 7, size.x, 2), Color(0.5, 0.11, 0.11, 0.7 * alpha))
		y += 17
	var x := float(step) * 12 - 38
	while x < size.x:
		draw_rect(Rect2(x, 0, 11, size.y), Color(0, 0, 0, 0.5 * alpha))
		x += 19
	draw_set_transform(Vector2.ZERO)
