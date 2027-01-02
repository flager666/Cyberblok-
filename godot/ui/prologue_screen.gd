class_name PrologueScreen
extends Control
## Over the prologue: cinema bars with a way out and the time gone by, the black between two shots,
## the title of the first one and what the implant shows.

signal skipped

var _veil := ColorRect.new()
var _implant := ImplantView.new()
var _title := Kit.column(2)
var _done := ColorRect.new()
var _bars: Array[ColorRect] = []


func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_implant)
	_veil.color = Color.BLACK
	_veil.mouse_filter = MOUSE_FILTER_IGNORE
	_veil.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	add_child(_veil)
	var high := 40.0 if Kit.touch else 48.0
	for side: int in 2:
		var bar := ColorRect.new()
		bar.color = Color(0, 0, 0, 0.95)
		bar.mouse_filter = MOUSE_FILTER_IGNORE
		bar.set_anchors_and_offsets_preset(PRESET_TOP_WIDE if side == 0 else PRESET_BOTTOM_WIDE)
		bar.offset_top = 0.0 if side == 0 else -high
		bar.offset_bottom = high if side == 0 else 0.0
		add_child(bar)
		_bars.append(bar)
	var top := Kit.row(12)
	top.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	top.offset_left = 24
	top.offset_right = -24
	_bars[0].add_child(top)
	var name_line := Kit.line("PROLOG · 06:30", 12, Kit.DIM)
	name_line.size_flags_vertical = SIZE_SHRINK_CENTER
	top.add_child(name_line)
	var out := Kit.press(Kit.t("Pomiń").to_upper(), func() -> void: skipped.emit(), {"size": 11, "high": 28, "fill": Color("0b1118"), "pad": Vector2(12, 4)})
	out.name = "skip"
	out.focus_mode = FOCUS_NONE
	out.size_flags_vertical = SIZE_SHRINK_CENTER
	top.add_child(out)
	var track := ColorRect.new()
	track.color = Color(Kit.EDGE, 0.9)
	track.set_anchors_and_offsets_preset(PRESET_HCENTER_WIDE)
	track.offset_left = 24
	track.offset_right = -24
	track.offset_top = -2
	track.offset_bottom = 2
	_bars[1].add_child(track)
	_done.color = Kit.SKY
	_done.set_anchors_and_offsets_preset(PRESET_LEFT_WIDE)
	track.add_child(_done)
	for l: Label in [Kit.label(Kit.t("NOWA WARSZAWA 2031 · POZIOM -2"), 12, Kit.PALE), Kit.label("CYBERBLOK 4 · 06:30", 26 if Kit.touch else 38, Color.WHITE, Kit.display)]:
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		l.add_theme_color_override(&"font_shadow_color", Color(0, 0, 0, 0.8))
		_title.add_child(l)
	_title.mouse_filter = MOUSE_FILTER_IGNORE
	_title.modulate.a = 0
	_title.set_anchors_and_offsets_preset(PRESET_BOTTOM_WIDE)
	_title.grow_vertical = GROW_DIRECTION_BEGIN
	_title.offset_bottom = -high - 32
	add_child(_title)


func show_film(film: Prologue) -> void:
	_veil.color.a = film.fade
	_implant.visible = film.implant_age >= 0
	if _implant.visible:
		_implant.show_at(film.implant_age)
	_done.anchor_right = clampf(film.elapsed / Prologue.TIMES.length, 0, 1)
	_title.modulate.a = move_toward(_title.modulate.a, 1.0 if film.shows_title else 0.0, get_process_delta_time() / 0.7)
