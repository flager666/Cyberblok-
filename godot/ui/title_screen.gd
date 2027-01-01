class_name TitleScreen
extends Control
## The first screen: start, go on, saves and the controls.

signal started
signal went_on
signal saves_wanted
signal epilogue_wanted
signal cyber_wanted
signal quit_wanted
signal clicked
signal language_changed

const KEYS := [["Ruch 3D / Lot myśliwcem Raiden", "WASD / Lewy Analog / D-Pad"], ["Interakcja / Potwierdź / Strzał", "E / Spacja / Pad A (Krzyżyk) · RT"],
	["Bomba EMP (Raiden) / Wstecz", "X / Shift / Pad B (Kółko) · LT"], ["Kamera 3D / Zoom / Auto-Ogień", "V / Pad X · Prawy Analog · Pad Y"],
	["Kamera w cyberprzestrzeni", "V / Pad R3"], ["Wysokość w walce z mechem", "E · C / Prawy Analog"], ["Ekwipunek i Karta / Pauza", "I (Select) · Esc / P (Start)"], ["Szybki zapis / Szybkie wczytanie", "F5 · F9"]]
const THUMBS := [["Ruch", "Joystick po lewej"], ["Rozmowa / użycie", "AKCJA (lub dotknij podpowiedzi)"], ["Bieg / kamera", "Przytrzymaj BIEG · TPP"],
	["Ekwipunek / menu", "Ikony w prawym górnym rogu"]]

var _controls := false
var _room := Control.new()


func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	var back := TextureRect.new()
	back.texture = preload("res://ui/images/title.jpg")
	back.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	back.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	back.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	add_child(back)
	var dark := Color("07090c")
	_wash([Color(dark, 0.95), Color(dark, 0.75), Color(dark, 0.2)], Vector2(0, 0), Vector2(1, 0))
	_wash([Color(dark, 0.4), Color(dark, 0.0), Color(dark, 0.9)], Vector2(0, 0), Vector2(0, 1))
	_room.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	add_child(_room)
	redraw()


func _wash(colors: Array, from: Vector2, to: Vector2) -> void:
	var g := Gradient.new()
	g.colors = PackedColorArray(colors)
	g.offsets = PackedFloat32Array([0, 0.5, 1])
	var tex := GradientTexture2D.new()
	tex.gradient = g
	tex.fill_from = from
	tex.fill_to = to
	var r := TextureRect.new()
	r.texture = tex
	r.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	r.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(r)


func _tap(act: Callable) -> Callable:
	return func() -> void:
		clicked.emit()
		act.call()


func redraw() -> void:
	Kit.empty(_room)
	var side := 24 if Kit.touch else 56
	var frame := MarginContainer.new()
	frame.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	for s: Array in [["left", side], ["right", side], ["top", 16 if Kit.touch else 30], ["bottom", 14 if Kit.touch else 28]]:
		frame.add_theme_constant_override("margin_" + s[0], s[1])
	_room.add_child(frame)
	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.follow_focus = true
	Kit.slim(scroll)
	frame.add_child(scroll)
	var col := Kit.column(12)
	col.size_flags_horizontal = SIZE_EXPAND_FILL
	col.size_flags_vertical = SIZE_EXPAND_FILL
	scroll.add_child(col)
	var top := Kit.row(8)
	top.add_child(Kit.line("CYBERBLOK 4 · %s · 2031" % Kit.t("POZIOM -2"), 12, Kit.DIM))
	top.add_child(Kit.language(_tap(func() -> void: language_changed.emit()), true))
	col.add_child(top)
	col.add_child(_stretch())
	var main := Kit.column(0)
	main.custom_minimum_size.x = 600
	main.size_flags_horizontal = SIZE_SHRINK_BEGIN
	col.add_child(main)
	main.add_child(_emblem())
	main.add_child(Kit.gap(10 if Kit.touch else 20))
	var about := Kit.para("Top-down narrative RPG z Poziomu -2. Pięć aktów od spalonego routera w piwnicy, przez transmisję na piętnaście milionów widzów, po starcie z WITEK-OMEGA w rdzeniu sieci.",
			14 if Kit.touch else 17, Color("cbd5e1"))
	about.size_flags_horizontal = SIZE_SHRINK_BEGIN
	about.custom_minimum_size.x = 512
	about.add_theme_constant_override(&"line_spacing", 6)
	if Kit.touch:
		about.max_lines_visible = 3
	main.add_child(about)
	main.add_child(Kit.gap(12 if Kit.touch else 28))
	var acts := HFlowContainer.new()
	acts.add_theme_constant_override(&"h_separation", 12)
	acts.add_theme_constant_override(&"v_separation", 10)
	main.add_child(acts)
	var last := SaveSlots.latest()
	var start := Kit.main_button("Rozpocznij grę", _tap(func() -> void: started.emit()))
	start.custom_minimum_size.y = 44 if Kit.touch else 52
	acts.add_child(start)
	start.name = "start"
	if last:
		var on := Kit.press(Kit.t("Kontynuuj").to_upper(), _tap(func() -> void: went_on.emit()), {"font": Kit.display, "size": 20, "high": start.custom_minimum_size.y,
				"pad": Vector2(22, 8), "line": Color("475569"), "fill": Color("121821")})
		on.name = "continue"
		acts.add_child(on)
	acts.add_child(_plain("saves", "Wczytaj slot" if last else "Wczytaj / Importuj", func() -> void: saves_wanted.emit()))
	acts.add_child(_plain("controls", "Ukryj sterowanie" if _controls else "Sterowanie", func() -> void:
		_controls = not _controls
		redraw()))
	acts.add_child(_plain("cyber", "Cyberprzestrzeń", func() -> void: cyber_wanted.emit(), Kit.PALE))
	if not OS.has_feature("web"):
		acts.add_child(_plain("quit", "Zakończ", func() -> void: quit_wanted.emit()))
	if last:
		var record: Dictionary = SaveSlots.slots[last]
		main.add_child(Kit.gap(10))
		main.add_child(Kit.mixed([["Ostatni zapis:", Kit.DIM], [record.label, Color("cbd5e1")], ["·", Kit.DIM], [SaveSlots.when(record.savedAt), Kit.DIM]]))
	if CyberRecords.read("story", "epilogue_unlocked", false):
		main.add_child(Kit.gap(12))
		var film := Kit.press(Kit.t("Epilog: Martwa Strefa 2036 (Powtórka 3D)").to_upper(), _tap(func() -> void: epilogue_wanted.emit()),
				{"fill": Color("16130d"), "line": Color(Kit.AMBER, 0.6), "color": Color("fde68a"), "high": 34})
		film.name = "epilogue"
		film.size_flags_horizontal = SIZE_SHRINK_BEGIN
		main.add_child(film)
	if _controls:
		main.add_child(Kit.gap(14))
		main.add_child(_controls_box())
	col.add_child(_stretch())
	if not Kit.touch:
		var hints := Kit.row(16)
		hints.add_child(Kit.line(" · ".join(["WASD / Pad Analog Ruch", "E / Pad A Interakcja", "I / Select Ekwipunek", "Esc / Start Pauza"].map(func(s: String) -> String: return Kit.t(s))), 12, Kit.DIM))
		hints.add_child(Kit.label(Kit.t("Naciśnij Enter, Spację lub Pad [A], aby rozpocząć"), 12, Kit.DIM))
		col.add_child(hints)
	var first: Control = acts.get_node("continue") if last else start
	Kit.focus.call_deferred(first)


func _stretch() -> Control:
	var c := Kit.gap()
	c.size_flags_vertical = SIZE_EXPAND_FILL
	return c


func _plain(id: String, text: String, act: Callable, color := Color("cbd5e1")) -> Button:
	var b := Kit.press(text, _tap(act), {"font": Kit.sans_medium, "size": 14, "high": 44 if Kit.touch else 52, "pad": Vector2(18, 8), "color": color, "fill": Color("0e131ae6")})
	b.name = id
	return b


func _emblem() -> Control:
	var e := Control.new()
	var k := 0.62 if Kit.touch else 0.93
	e.custom_minimum_size = Vector2(540, 160) * k
	e.draw.connect(func() -> void:
		e.draw_set_transform(Vector2.ZERO, 0, Vector2(k, k))
		e.draw_rect(Rect2(0, 0, 540, 2), Color(Kit.SKY, 0.65))
		e.draw_rect(Rect2(0, 10, 38, 4), Color("f59e0b"))
		e.draw_rect(Rect2(44, 10, 12, 4), Kit.SKY)
		_spaced(e, Vector2(0, 76), "CYBERBLOK 4", 66, Color("f1f5f9"), 2)
		_spaced(e, Vector2(2, 126), Kit.t("PROTOKÓŁ PIONIZACJA"), 40, Kit.SKY, 4)
		e.draw_rect(Rect2(0, 144, 210, 2), Color(Color("ea580c"), 0.85))
		e.draw_rect(Rect2(218, 144, 84, 2), Color("475569")))
	return e


func _spaced(on: Control, at: Vector2, text: String, size_of: int, color: Color, spread: int) -> void:
	var f := FontVariation.new()
	f.base_font = Kit.display
	f.spacing_glyph = spread
	on.draw_string(f, at, text, HORIZONTAL_ALIGNMENT_LEFT, -1, size_of, color)


func _controls_box() -> PanelContainer:
	var p := Kit.panel(Color("0d1218f2"), Kit.LINE)
	p.size_flags_horizontal = SIZE_SHRINK_BEGIN
	p.custom_minimum_size.x = 560
	var col := Kit.column(5)
	p.add_child(col)
	col.add_child(Kit.para("STEROWANIE DOTYKOWE" if Kit.touch else "KLAWISZOLOGIA & PEŁNA OBSŁUGA GAMEPADA (XBOX / DUALSENSE / SWITCH)", 12, Kit.SKY, Kit.mono))
	for k: Array in THUMBS if Kit.touch else KEYS:
		var line := Kit.row(16)
		line.add_child(Kit.line(k[0], 14, Kit.DIM, Kit.sans))
		line.add_child(Kit.label(Kit.t(k[1]), 13, Kit.TEXT, Kit.mono))
		col.add_child(line)
	return p
