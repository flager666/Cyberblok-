class_name PauseWindow
extends GameWindow
## The pause: back to the game, saves and settings.

signal resumed
signal saves_wanted
signal restarted
signal title_wanted
## One of the settings changed
signal changed


func _init(s: Story) -> void:
	super(s)
	wide = 672 if Kit.touch else 448
	whole = false


func fill() -> void:
	wide = 672 if Kit.touch else 448
	if not Kit.touch:
		head.add_child(Kit.label(Kit.t("SYSTEM WSTRZYMANY"), 12, Kit.SKY))
	head.add_child(Kit.label(Kit.t("PAUZA"), 24 if Kit.touch else 36, Color.WHITE, Kit.display))
	var go := Kit.main_button("Wznów grę", func() -> void: resumed.emit())
	go.name = "resume"
	go.set_meta(&"first", true)
	head.add_child(go)
	var many: Container = grid(2, 8) if Kit.touch else Kit.column(9)
	many.size_flags_horizontal = SIZE_EXPAND_FILL
	body.add_child(many)
	many.add_child(_row("saves", "Zapisz / Wczytaj grę", "" if Kit.touch else "F5 / F9", func() -> void: saves_wanted.emit(), true))
	many.add_child(brightness())
	many.add_child(volume())
	many.add_child(_switch("shots", "Ujęcia w rozmowach", "WŁĄCZONE", "WYŁĄCZONE"))
	many.add_child(_switch("voice", "Głos postaci", "WŁĄCZONY", "WYŁĄCZONY", "" if Kit.touch else " [N]"))
	many.add_child(_switch("touch", "Sterowanie dotykowe (joystick + akcja)", "WŁĄCZONE", "WYŁĄCZONE"))
	many.add_child(_switch("calm", "Ogranicz ruch i błyski", "WŁĄCZONE", "WYŁĄCZONE"))
	var tongue := Kit.panel(Color("141c27"), Kit.LINE, 5)
	tongue.size_flags_horizontal = SIZE_EXPAND_FILL
	var line := Kit.row(8)
	line.add_child(Kit.gap(0, 1))
	line.add_child(Kit.line("Język / Language", 14, Kit.TEXT, Kit.sans_medium))
	line.add_child(Kit.language(tap(func() -> void: changed.emit())))
	tongue.add_child(line)
	many.add_child(tongue)
	many.add_child(_row("restart", "Zacznij od nowa", "", func() -> void: restarted.emit()))
	many.add_child(_row("title", "Wróć do ekranu tytułowego", "", func() -> void: title_wanted.emit()))


func _row(id: String, text: String, right: String, act: Callable, on := false, right_on := true) -> Button:
	var b := Kit.press("", act, {"fill": Color("0b2336") if on else Color("141c27"), "line": Kit.SKY if on else Kit.LINE, "high": 42})
	b.name = id
	b.size_flags_horizontal = SIZE_EXPAND_FILL
	var line := Kit.row(8)
	line.set_anchors_and_offsets_preset(PRESET_FULL_RECT, PRESET_MODE_MINSIZE, 12)
	line.mouse_filter = MOUSE_FILTER_IGNORE
	var l := Kit.line(text, 14, Kit.TEXT, Kit.sans_medium)
	if not right:
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	line.add_child(l)
	if right:
		line.add_child(Kit.label(Kit.t(right), 12, Kit.SKY if right_on else Kit.DIM, Kit.mono_bold))
	b.add_child(line)
	return b


func _switch(key: String, text: String, yes: String, no: String, key_hint := "") -> Button:
	var on: bool = GameSettings.value(key)
	return _row(key, Kit.t(text) + key_hint, yes if on else no, tap(func() -> void:
		GameSettings.put(key, not on)
		changed.emit()), on, on)


func brightness() -> PanelContainer:
	return slider("Jasność", GameSettings.brightness, 0.5, 1.6, func(v: float) -> void:
		GameSettings.put("brightness", v)
		changed.emit())


func volume() -> PanelContainer:
	return slider("Dźwięk", GameSettings.volume, 0.0, 1.0, func(v: float) -> void:
		GameSettings.put("volume", v)
		changed.emit())


static func slider(text: String, value: float, least: float, most: float, act: Callable) -> PanelContainer:
	var p := Kit.panel(Color("111c29"), Kit.LINE, 9)
	p.size_flags_horizontal = SIZE_EXPAND_FILL
	var col := Kit.column(4)
	p.add_child(col)
	var line := Kit.row(8)
	line.add_child(Kit.line(text, 14, Kit.TEXT, Kit.sans))
	var number := Kit.label("%d%%" % roundi(value * 100), 12, Kit.PALE)
	line.add_child(number)
	col.add_child(line)
	var s := HSlider.new()
	s.name = "slider"
	s.min_value = least
	s.max_value = most
	s.step = 0.05
	s.value = value
	s.custom_minimum_size.y = 20
	s.value_changed.connect(func(v: float) -> void:
		number.text = "%d%%" % roundi(v * 100)
		act.call(v))
	col.add_child(s)
	return p
