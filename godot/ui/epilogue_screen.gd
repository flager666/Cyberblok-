class_name EpilogueScreen
extends Control
## Over the epilogue: act and number of the line at the top; the line, how far it is and the buttons
## at the bottom; the title at the very end.

const SPEAKERS := {"fagatka": Kit.SKY, "flager": Color("fbbf24"), "kondzio": Kit.GREEN, "system": Color("cbd5e1")}
const DARK := Color("06080c")

var film: Epilogue
var _shown := []
var _veil := ColorRect.new()
var _top := PanelContainer.new()
var _bottom := PanelContainer.new()
var _done := ColorRect.new()
var _finale := CenterContainer.new()
var _speaks: Label


func _init(of: Epilogue) -> void:
	film = of


func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	_veil.color = Color("05070a")
	_veil.mouse_filter = MOUSE_FILTER_IGNORE
	_finale.mouse_filter = MOUSE_FILTER_IGNORE
	for c: Control in [_veil, _finale, _top, _bottom]:
		add_child(c)
		c.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	_top.set_anchors_and_offsets_preset(PRESET_TOP_WIDE)
	_bottom.set_anchors_and_offsets_preset(PRESET_BOTTOM_WIDE)
	_bottom.grow_vertical = GROW_DIRECTION_BEGIN
	_top.add_theme_stylebox_override(&"panel", Kit.box(Color(DARK, 0.92), Color(DARK, 0), 0, 8))
	_bottom.add_theme_stylebox_override(&"panel", Kit.box(Color(DARK, 0.94), Color(DARK, 0), 0, 12))
	_done.color = Color("fbbf24d9")
	_done.anchor_top = 1
	_done.anchor_bottom = 1
	_done.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_done)
	show_film()


func show_film() -> void:
	_veil.color.a = film.veil
	var now := [film.index, film.paused, film.auto, film.speaks(), GameSettings.voice, GameSettings.muted, Kit.touch, Lang.current()]
	if now != _shown:
		_shown = now
		_draw_all()
	_done.anchor_right = clampf((film.index + film.progress) / film.beats.size(), 0.02, 1)
	_done.offset_top = -_bottom.size.y - 2
	_done.offset_bottom = -_bottom.size.y


func _draw_all() -> void:
	for c: Control in [_top, _bottom, _finale]:
		Kit.empty(c)
	var b := film.beat()
	var side := 16 if Kit.touch else 32
	var head := Kit.row(16)
	head.add_child(Kit.line(Epilogue.ACTS[b.act][1], 12, Color("fde68ae6")))
	head.add_child(Kit.label("%02d / %02d" % [film.index + 1, film.beats.size()], 12, Kit.DIM))
	head.add_child(_button("skip", Kit.t("Pomiń epilog [Esc]").to_upper(), film.finish))
	_top.add_child(_inset(head, side))
	var col := Kit.column(8)
	col.custom_minimum_size.x = minf(832, size.x - side * 2)
	col.size_flags_horizontal = SIZE_SHRINK_CENTER
	_bottom.add_child(col)
	if b.get("isFinaleTitle"):
		_draw_finale(b)
	else:
		var who := Kit.row(12)
		var name_line := Kit.line(b.speakerLabel, 20, SPEAKERS.get(b.speaker, Kit.TEXT), Kit.display)
		name_line.uppercase = true
		who.add_child(name_line)
		if film.speaks():
			who.add_child(Kit.label(Kit.t("Głos postaci").to_upper(), 11, Kit.DIM))
		col.add_child(who)
		var text := Kit.para(b.text, 15 if Kit.touch else 17, Color("f1f5f9"))
		text.name = "text"
		col.add_child(text)
	col.add_child(GameWindow.rule())
	var tools := HFlowContainer.new()
	tools.add_theme_constant_override(&"h_separation", 8)
	tools.add_theme_constant_override(&"v_separation", 8)
	col.add_child(tools)
	var back := _button("back", "← Poprzednia", film.go_back)
	back.disabled = film.index == 0
	tools.add_child(back)
	tools.add_child(_button("pause", Kit.t("Wznów" if film.paused else "Pauza").to_upper(), film.toggle_pause, "main"))
	tools.add_child(_button("next", "Zakończ →" if film.is_last() else "Następna →", film.go_next))
	tools.add_child(Kit.gap(8))
	tools.add_child(_button("auto", "Auto: %s" % _on(film.auto), film.toggle_auto, "amber" if film.auto else "off"))
	tools.add_child(_button("voice", "%s %s" % [Kit.t("Głos postaci:"), _on(GameSettings.voice)], film.voice_wanted.emit, "sky" if GameSettings.voice else "off"))
	tools.add_child(_button("mute", "Wyciszono" if GameSettings.muted else "Dźwięk: WŁ", film.mute_wanted.emit, "red" if GameSettings.muted else ""))


func _on(on: bool) -> String:
	return Kit.t("WŁ") if on else Kit.t("WYŁ")


func _draw_finale(b: Dictionary) -> void:
	var card := PanelContainer.new()
	card.add_theme_stylebox_override(&"panel", Kit.box(Color(DARK, 0.8), Color(Kit.LINE, 0.8), 1, 28))
	_finale.add_child(card)
	var col := Kit.column(12)
	card.add_child(col)
	for l: Label in [Kit.label(Kit.t("CYBERBLOK 4 · MARTWA STREFA 2036"), 12, Color("fbbf24e6")), Kit.label(Kit.t(b.text), 40 if Kit.touch else 60, Color("f1f5f9"), Kit.display)]:
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		col.add_child(l)
	var acts := Kit.row(12)
	acts.alignment = BoxContainer.ALIGNMENT_CENTER
	acts.add_child(_button("finish", Kit.t("Przejdź do podsumowania").to_upper(), film.finish, "big"))
	acts.add_child(_button("again", Kit.t("Obejrzyj od początku").to_upper(), film.start_again))
	col.add_child(acts)


func _button(id: String, text: String, act: Callable, look := "") -> Button:
	var l := {"size": 12, "high": 32, "fill": Color("121720"), "line": Kit.LINE}
	match look:
		"main", "big":
			l.merge({"fill": Kit.AMBER, "line": Kit.AMBER, "color": Color("090b0f"), "font": Kit.display if look == "big" else Kit.mono_bold}, true)
			if look == "big":
				l.merge({"size": 20, "high": 44, "pad": Vector2(24, 8)}, true)
		"amber":
			l.merge({"fill": Color("1a1810"), "line": Color("f59e0bb3"), "color": Color("fde68a")}, true)
		"sky":
			l.merge({"fill": Color("0b2336"), "line": Color(Kit.SKY, 0.75), "color": Color("e0f2fe")}, true)
		"red":
			l.merge({"fill": Color("261414"), "line": Color("ef444499"), "color": Color("fecaca")}, true)
		"off":
			l.color = Kit.DIM
	var b := Kit.press(text, act, l)
	b.name = id
	# The keys have their own meaning here
	b.focus_mode = FOCUS_NONE
	return b


func _inset(c: Control, side: int) -> MarginContainer:
	var m := MarginContainer.new()
	m.add_theme_constant_override(&"margin_left", side)
	m.add_theme_constant_override(&"margin_right", side)
	m.add_child(c)
	return m
