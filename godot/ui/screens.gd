class_name Screens
extends CanvasLayer
## Everything shown instead of the fight: start with the difficulty and settings, pause, defeat with
## a retry from the checkpoint, and the summary of a finished flight.

signal start(level: StringName)
signal resume
signal retry(level: StringName)
signal menu
## language, calm or volume changed
signal settings_changed
## a button was pressed
signal clicked

const GRADE_COLORS := {"S": Color("fcd34d"), "A": Color("6ee7b7"), "B": Color("7dd3fc"), "C": Color("cbd5e1")}
## A press of the fire key left over from the fight must not close a screen.
const DEAF_TIME := 0.7

var _shade := ColorRect.new()
var _scroll := ScrollContainer.new()
var _opened := 0


func _ready() -> void:
	layer = 10
	_shade.color = Color(0, 0, 0, 0.62)
	_shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_shade)
	_scroll.set_anchors_preset(Control.PRESET_FULL_RECT)
	_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_scroll.follow_focus = true
	add_child(_scroll)
	close()


func close() -> void:
	visible = false


func is_open() -> bool:
	return visible


func _early() -> bool:
	return Time.get_ticks_msec() - _opened < DEAF_TIME * 1000


## A fresh panel in the middle of the screen.
func _open(width: int, small: String, title: String) -> VBoxContainer:
	for c in _scroll.get_children():
		_scroll.remove_child(c)
		c.queue_free()
	visible = true
	_opened = Time.get_ticks_msec()
	var centre := CenterContainer.new()
	centre.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	centre.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_scroll.add_child(centre)
	var panel := PanelContainer.new()
	panel.custom_minimum_size.x = width
	panel.add_theme_stylebox_override(&"panel", Kit.box(Color("0a0f15f2"), Color(Kit.SKY, 0.7), 1, 22))
	centre.add_child(panel)
	var col := Kit.column(12)
	panel.add_child(col)
	var head := Kit.column(0)
	head.add_child(Kit.label(small, 13, Kit.SKY))
	head.add_child(Kit.label(title, 38, Color.WHITE, Kit.display))
	col.add_child(head)
	return col


func _press(b: Button, act: Callable, deaf := false) -> Button:
	b.pressed.connect(func() -> void:
		clicked.emit()
		if not (deaf and _early()):
			act.call())
	return b


# --- Start ---------------------------------------------------------------------------------------

func open_start(chosen: StringName) -> void:
	var col := _open(760, "CYBERBLOK", tr("Cyberprzestrzeń"))
	col.add_child(Kit.label(tr("Trzy poziomy, dwaj strażnicy i WITEK-OMEGA na końcu."), 14, Kit.DIM))
	col.add_child(Kit.label(tr("Poziom trudności"), 13, Kit.DIM))
	var levels := Kit.row(10)
	var first: Button
	for level in CyberWorld.DIFFICULTIES:
		var b := Kit.button("", 24)
		b.custom_minimum_size = Vector2(0, 112)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var inner := Kit.column(2)
		inner.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT, Control.PRESET_MODE_MINSIZE, 12)
		inner.mouse_filter = Control.MOUSE_FILTER_IGNORE
		inner.add_child(Kit.label(tr(CyberRecords.DIFFICULTY_LABELS[level][0]), 25, Kit.TEXT, Kit.display))
		var hint := Kit.label(tr(CyberRecords.DIFFICULTY_LABELS[level][1]), 12, Color("cbd5e1"))
		hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		inner.add_child(hint)
		var best := CyberRecords.best(level)
		if best[0] > 0:
			inner.add_child(Kit.label("%s (%s)" % [tr("Rekord: {0}").format([Lang.number(best[0])]), best[1]], 12, Color("fcd34d")))
		b.add_child(inner)
		_press(b, func() -> void: start.emit(level))
		levels.add_child(b)
		if level == chosen or not first:
			first = b
	col.add_child(levels)
	col.add_child(_settings(func() -> void: open_start(chosen)))
	col.add_child(_controls())
	col.add_child(_press(Kit.button(tr("Ekran tytułowy"), 19), func() -> void: get_tree().change_scene_to_file("res://scenes/game.tscn")))
	first.grab_focus()


func _settings(redraw: Callable) -> Control:
	var row := Kit.row(10)
	for code: String in ["pl", "en"]:
		var b := Kit.button("Polski" if code == "pl" else "English", 18, Lang.current() == code)
		b.custom_minimum_size.x = 92
		_press(b, func() -> void:
			Lang.use(code)
			settings_changed.emit()
			redraw.call())
		row.add_child(b)
	var calm: bool = CyberRecords.read("settings", "calm", false)
	var calm_button := Kit.button("%s: %s" % [tr("Ogranicz ruch i błyski"), tr("TAK") if calm else tr("NIE")], 18)
	calm_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_press(calm_button, func() -> void:
		CyberRecords.write("settings", "calm", not calm)
		settings_changed.emit()
		redraw.call())
	row.add_child(calm_button)
	row.add_child(Kit.label(tr("Dźwięk"), 13, Kit.DIM))
	var volume := HSlider.new()
	volume.custom_minimum_size = Vector2(130, 30)
	volume.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	volume.max_value = 1.0
	volume.step = 0.05
	volume.value = CyberRecords.read("settings", "volume", 0.8)
	volume.value_changed.connect(func(v: float) -> void:
		CyberRecords.write("settings", "volume", v)
		settings_changed.emit())
	row.add_child(volume)
	return row


func _controls() -> Control:
	var lines := [
		"Lot: WASD, strzałki albo gałka pada. Statek strzela sam, [F] to przełącza.",
		"Bomba EMP: X, Shift, prawy przycisk myszy albo B na padzie.",
		"Walka z mechem: [E] w górę, [C] w dół albo prawa gałka pada.",
		"Kamera: [V]. HUD: [H]. Pauza: [P] albo Esc.",
	]
	if DisplayServer.is_touchscreen_available():
		lines = ["Lot: lewy kciuk w dowolnym miejscu. Bomba EMP: przycisk po prawej. Statek strzela sam.",
				"Walka z mechem: wysokość zmienia suwak nad przyciskiem EMP."]
	var col := Kit.column(2)
	for text: String in lines:
		var l := Kit.label(tr(text), 12, Kit.DIM)
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		col.add_child(l)
	return col


# --- Pause, defeat and summary --------------------------------------------------------------------

func open_pause() -> void:
	var col := _open(620, tr("POŁĄCZENIE Z RDZENIEM"), tr("Pauza"))
	var go := _press(Kit.button(tr("Wznów"), 24, true), func() -> void: resume.emit())
	col.add_child(go)
	col.add_child(_settings(open_pause))
	col.add_child(_controls())
	col.add_child(_press(Kit.button(tr("Wróć do menu"), 20), func() -> void: menu.emit()))
	go.grab_focus()


func open_defeat(at: CyberWorld.Checkpoint, level: StringName, score: int) -> void:
	var col := _open(560, tr("POŁĄCZENIE ZERWANE"), tr("PORAŻKA"))
	col.add_child(Kit.label("%s: %s" % [tr("WYNIK"), Lang.number(score)], 16))
	var again := tr("Powtórz walkę z WITEK-OMEGA") if at.stage == CyberWorld.BOSS else tr("Ponów od poziomu {0}").format([at.stage])
	var pick := [level]
	var go := _press(Kit.button(again, 24, true), func() -> void: retry.emit(pick[0]), true)
	col.add_child(go)
	col.add_child(Kit.label(tr("Poziom trudności"), 13, Kit.DIM))
	var row := Kit.row(8)
	var group := ButtonGroup.new()
	for d in CyberWorld.DIFFICULTIES:
		var b := Kit.button(tr(CyberRecords.DIFFICULTY_LABELS[d][0]), 18)
		b.toggle_mode = true
		b.button_group = group
		b.button_pressed = d == level
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_press(b, func() -> void: pick[0] = d)
		row.add_child(b)
	col.add_child(row)
	col.add_child(_press(Kit.button(tr("Wróć do menu"), 20), func() -> void: menu.emit(), true))
	go.grab_focus()


func open_result(run: CyberWorld.Run, score: int, previous: int, bonus_xp := 0) -> void:
	var col := _open(560, tr("WITEK-OMEGA POKONANY"), tr("Podsumowanie lotu"))
	var grade := CyberRecords.grade(run)
	var hue: Color = GRADE_COLORS[grade]
	var top := Kit.row(18)
	var mark := Kit.label(grade, 66, hue, Kit.display)
	mark.custom_minimum_size = Vector2(88, 88)
	mark.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	mark.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	mark.add_theme_stylebox_override(&"normal", Kit.box(Color.TRANSPARENT, hue, 2))
	top.add_child(mark)
	var points := Kit.column(0)
	points.add_child(Kit.label(tr("WYNIK"), 13, Kit.DIM))
	points.add_child(Kit.label(Lang.number(score), 42, Color.WHITE, Kit.display))
	if score > previous:
		points.add_child(Kit.label(tr("Nowy rekord!"), 15, Color("fcd34d"), Kit.mono_bold))
	else:
		points.add_child(Kit.label(tr("Rekord: {0}").format([Lang.number(previous)]), 15))
	top.add_child(points)
	col.add_child(top)
	var facts := [
		["Najdłuższe combo", str(run.best_combo)],
		["Stracone statki", str(run.ships_lost)],
		["Ponowienia", str(run.retries)],
		["Czas lotu", "%d:%02d" % [int(run.time / 60), int(fmod(run.time, 60))]],
		["Poziom trudności", tr(CyberRecords.DIFFICULTY_LABELS[run.easiest][0])],
	]
	var table := Kit.column(4)
	for fact: Array in facts:
		var line := Kit.row()
		var name_label := Kit.label(tr(fact[0]), 15, Color("cbd5e1"))
		name_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		line.add_child(name_label)
		line.add_child(Kit.label(fact[1], 15, Color.WHITE))
		table.add_child(line)
	col.add_child(table)
	if bonus_xp and grade in ["S", "A"]:
		col.add_child(Kit.label(Translator.t("Premia za ocenę: +{0} XP", [bonus_xp]), 14, Color("fcd34d")))
	var go := _press(Kit.button(tr("Dalej"), 24, true), func() -> void: menu.emit(), true)
	col.add_child(go)
	go.grab_focus()
