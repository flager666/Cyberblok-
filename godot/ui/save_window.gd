class_name SaveWindow
extends GameWindow
## Saves: two the game keeps itself, four by hand, and files for another device.

signal loaded(slot: String)
signal saved

const DIALOG := "Zapisy CyberBlok (*.json)"

## Whether there is a game to save
var can_save := false
var saving := true

var _name_of := ""
var _asks := ["", ""]
var _renames := ""
var _new_name := ""
var _says := ["", false]
var _import: Array = []
var _import_to := ""
var _files: FileDialog


func _init(s: Story, saves: bool, tab_save: bool) -> void:
	super(s)
	wide = 896
	can_save = saves
	saving = saves and tab_save
	if can_save:
		_name_of = Kit.t(SaveSlots.default_label(s.state))


func _tell(text: String, bad := false) -> void:
	_says = [text, bad]
	redraw()


func save_to(slot: String) -> void:
	clicked.emit()
	if slot in SaveSlots.slots and slot != "quicksave" and _asks != ["over", slot]:
		_asks = ["over", slot]
		_tell("")
		return
	_asks = ["", ""]
	var plain := SaveSlots.default_label(story.state)
	# An untouched name stays Polish in the save, so it follows a later change of the language
	var label := plain if slot == "quicksave" or _name_of.strip_edges() in ["", Kit.t(plain)] else _name_of.strip_edges()
	if SaveSlots.save(slot, story.state, label):
		saved.emit()
		_tell("Zapisano grę w slocie %s." % SaveSlots.TITLES[slot])
	else:
		_tell("Nie udało się zapisać gry.", true)


func _erase(slot: String) -> void:
	clicked.emit()
	if _asks != ["erase", slot]:
		_asks = ["erase", slot]
		_tell("")
		return
	_asks = ["", ""]
	SaveSlots.erase(slot)
	_tell("Usunięto zapis ze slotu %s." % SaveSlots.TITLES[slot])


func _rename(slot: String) -> void:
	var old: String = SaveSlots.slots[slot].label
	SaveSlots.rename(slot, old if _new_name == Kit.t(old) else _new_name)
	_renames = ""
	_tell("Zaktualizowano nazwę slotu %s." % SaveSlots.TITLES[slot])


func _pick_file(save_text := "", file := "") -> void:
	clicked.emit()
	if _files:
		_files.queue_free()
	_files = FileDialog.new()
	_files.access = FileDialog.ACCESS_FILESYSTEM
	_files.use_native_dialog = true
	_files.filters = PackedStringArray(["*.json;" + DIALOG])
	_files.file_mode = FileDialog.FILE_MODE_SAVE_FILE if save_text else FileDialog.FILE_MODE_OPEN_FILE
	_files.current_file = file
	add_child(_files)
	_files.file_selected.connect(func(path: String) -> void:
		if save_text:
			write_file(path, save_text)
		else:
			read_file(path))
	_files.popup_centered_ratio(0.8)


func write_file(path: String, text: String) -> void:
	var file := FileAccess.open(path, FileAccess.WRITE)
	if not file:
		_tell("Nie udało się zapisać gry.", true)
		return
	file.store_string(text)
	file.close()
	_tell("Wyeksportowano %s do pliku %s." % ["wszystkie zapisy (%d)" % SaveSlots.slots.size() if '"bundle"' in text else SaveSlots.TITLES[JSON.parse_string(text).slot.slotId], path.get_file()])


func read_file(path: String) -> void:
	var text := FileAccess.get_file_as_string(path)
	if FileAccess.get_open_error() != OK:
		_tell("Nie udało się odczytać wybranego pliku.", true)
		return
	var got := SaveSlots.parse_import(text)
	if got.has("error"):
		_import = []
		_tell(got.error, true)
		return
	_asks = ["", ""]
	_import = got.records
	_import_to = SaveSlots.free_slot()
	_tell("")


func _take_import() -> void:
	if _import.size() == 1:
		SaveSlots.import_record(_import[0], _import_to)
		_says = ["Zaimportowano zapis do %s." % SaveSlots.TITLES[_import_to], false]
	else:
		for r: Dictionary in _import:
			SaveSlots.import_record(r)
		_says = ["Zaimportowano paczkę zapisów (%d slotów)." % _import.size(), false]
	saved.emit()
	_import = []
	saving = false
	redraw()


func fill() -> void:
	head.add_child(Kit.label(Kit.t("Zapisy gry"), 28, Color.WHITE, Kit.display))
	if not Kit.touch:
		head.add_child(Kit.label(Kit.t("Auto-zapis · Szybki zapis (F5 / F9) · 4 ręczne sloty · Kopie JSON"), 12, Kit.DIM))
	var tools := HFlowContainer.new()
	tools.add_theme_constant_override(&"h_separation", 8)
	tools.add_theme_constant_override(&"v_separation", 6)
	if can_save:
		for t: Array in [[true, "Zapisz grę"], [false, "Wczytaj grę"]]:
			var on: bool = saving == t[0]
			var b := _small(t[1], tap(func() -> void:
				saving = t[0]
				_asks = ["", ""]
				redraw()), on)
			b.name = "tab_%s" % t[0]
			tools.add_child(b)
	var all := _small(Kit.t("Eksportuj wszystko (") + "%d)" % SaveSlots.slots.size(), func() -> void: _pick_file(SaveSlots.export_all(), "cyberblok4-zapisy.json"))
	all.disabled = not SaveSlots.slots
	tools.add_child(all)
	tools.add_child(_small("Importuj JSON", _pick_file))
	var out := _small("Zamknij [Esc]", close)
	out.name = "close"
	tools.add_child(out)
	head.add_child(tools)
	head.add_child(rule())
	if can_save and saving:
		var p := Kit.panel()
		var line := Kit.row(12)
		p.add_child(line)
		var l := Kit.label(Kit.t("Nazwa nowego zapisu:"), 12, Color("cbd5e1"))
		line.add_child(l)
		line.add_child(_field(_name_of, func(t: String) -> void: _name_of = t, func(_t: String) -> void: pass))
		body.add_child(p)
	if _says[0]:
		var p := Kit.panel(Color("1e0d12") if _says[1] else Color("0b1824"), Color("f43f5e") if _says[1] else Color(Kit.SKY, 0.6), 10)
		p.add_child(Kit.para(_says[0], 12, Color("fecdd3") if _says[1] else Color("bae6fd"), Kit.mono))
		body.add_child(p)
	if _import:
		body.add_child(_import_box())
	body.add_child(Kit.label(Kit.t("Sloty systemowe"), 12, Kit.DIM))
	var system := grid(2)
	system.add_child(_card("autosave"))
	system.add_child(_card("quicksave"))
	body.add_child(system)
	body.add_child(Kit.label(Kit.t("Sloty ręczne (1–4)"), 12, Kit.DIM))
	var mine := grid(2)
	for id: String in SaveSlots.MANUAL:
		mine.add_child(_card(id))
	body.add_child(mine)


func _small(text: String, act: Callable, on := false, fill_with := Color("121923"), edge := Kit.LINE) -> Button:
	return Kit.press(text, act, {"fill": Kit.SKY if on else fill_with, "line": Kit.SKY if on else edge, "color": Kit.INK if on else Kit.TEXT,
			"font": Kit.sans_bold if on else Kit.sans_medium, "pad": Vector2(11, 5), "high": 28})


func _field(text: String, changed: Callable, entered: Callable) -> LineEdit:
	var e := LineEdit.new()
	e.text = text
	e.max_length = 64
	e.placeholder_text = Kit.t("np. Przed negocjacjami z Ryśkiem")
	e.size_flags_horizontal = SIZE_EXPAND_FILL
	e.custom_minimum_size.y = 44 if Kit.touch else 32
	e.add_theme_font_override(&"font", Kit.sans)
	e.add_theme_font_size_override(&"font_size", 14)
	e.add_theme_color_override(&"font_color", Kit.TEXT)
	e.add_theme_stylebox_override(&"normal", Kit.box(Color("070b11"), Kit.LINE, 1, 8))
	e.add_theme_stylebox_override(&"focus", Kit.box(Color(0, 0, 0, 0), Kit.SKY, 1, 8))
	e.text_changed.connect(changed)
	e.text_submitted.connect(entered)
	return e


func _import_box() -> PanelContainer:
	var p := Kit.panel(Color("0d1924"), Color(Kit.SKY, 0.7))
	var col := Kit.column(10)
	p.add_child(col)
	var one := _import.size() == 1
	col.add_child(Kit.label(Kit.t("Gotowy do importu zapis: „{0}”", [_import[0].label]) if one
			else Kit.t("Gotowa do importu paczka zapisów ({0} slotów)", [_import.size()]), 14, Color.WHITE, Kit.sans_bold))
	if one:
		var m: Dictionary = _import[0].meta
		var line := HFlowContainer.new()
		line.add_theme_constant_override(&"h_separation", 8)
		line.add_child(Kit.label("%s · %s %s %d · %s K" % [Kit.t(SaveSlots.ACTS[m.act]), Kit.t(m.locationTitle), Kit.t("· Poz"), m.level, Lang.number(m.kredyty)], 12, Color("cbd5e1")))
		line.add_child(Kit.label(Kit.t("Zapisz w:"), 12, Color("cbd5e1"), Kit.sans))
		for id: String in SaveSlots.MANUAL:
			line.add_child(_small(Kit.t(SaveSlots.TITLES[id]) + Kit.t(" (nadpisze)" if id in SaveSlots.slots else " (pusty)"), tap(func() -> void:
				_import_to = id
				redraw()), _import_to == id))
		col.add_child(line)
	else:
		col.add_child(Kit.para("Import paczki uzupełni lub nadpisze odpowiadające sloty zapisu w pamięci przeglądarki.", 12, Color("cbd5e1")))
	var acts := Kit.row(8)
	var yes := _small("Zatwierdź import", tap(_take_import), true)
	yes.name = "import_yes"
	acts.add_child(yes)
	acts.add_child(_small("Anuluj", tap(func() -> void:
		_import = []
		redraw())))
	col.add_child(acts)
	return p


func _card(slot: String) -> PanelContainer:
	var record: Dictionary = SaveSlots.slots.get(slot, {})
	var by_hand := slot in SaveSlots.MANUAL
	var into := can_save and saving and slot != "autosave"
	var p := Kit.panel(Kit.CARD if record else Color("0a0f16"), Kit.LINE if record else Kit.EDGE)
	p.size_flags_horizontal = SIZE_EXPAND_FILL
	var col := Kit.column(5)
	p.add_child(col)
	var small := [[SaveSlots.TITLES[slot], Kit.SKY if record else Kit.DIM]]
	if slot == "quicksave":
		small.append_array([["·", Kit.DIM], ["Skrót F5 / F9", Kit.DIM]])
	elif slot == "autosave":
		small.append_array([["·", Kit.DIM], ["Aktualizowany automatycznie", Kit.DIM]])
	if record:
		small.append_array([["·", Kit.DIM], [SaveSlots.when(record.savedAt), Kit.DIM]])
	col.add_child(Kit.mixed(small, 11))
	if not record:
		col.add_child(Kit.para("Pusty slot — brak zapisanego stanu gry.", 13))
	elif _renames == slot:
		var line := Kit.row(6)
		line.add_child(_field(_new_name, func(t: String) -> void: _new_name = t, func(_t: String) -> void: _rename(slot)))
		line.add_child(_small("Zapisz", tap(_rename.bind(slot)), true))
		line.add_child(_small("Anuluj", tap(func() -> void:
			_renames = ""
			redraw())))
		col.add_child(line)
	else:
		col.add_child(Kit.line(record.label, 18, Kit.TEXT, Kit.display))
	if record:
		var m: Dictionary = record.meta
		col.add_child(Kit.mixed([[SaveSlots.ACTS[m.act], Kit.TEXT], ["·", Kit.FAINT], [m.locationTitle, Color("cbd5e1")], ["·", Kit.FAINT],
				[Kit.t("Poz") + " %d" % m.level, Kit.PALE], ["·", Kit.FAINT], [Lang.number(m.kredyty) + " K", Kit.AMBER], ["·", Kit.FAINT],
				[Kit.t("Czas") + " " + SaveSlots.play_time(m.playTimeSeconds), Color("cbd5e1")]], 11))
		col.add_child(Kit.line(m.objectivePreview, 12, Kit.DIM, Kit.sans))
	if _asks[1] == slot:
		var over: bool = _asks[0] == "over"
		var edge := Kit.AMBER if over else Color("f43f5e")
		var ask := Kit.panel(Color("1c160b") if over else Color("1e0d12"), edge, 8)
		var line := HFlowContainer.new()
		line.add_theme_constant_override(&"h_separation", 8)
		line.add_child(Kit.label("%s %s?" % [Kit.t("Nadpisać istniejący zapis w" if over else "Usunąć na stałe zapis w"), Kit.t(SaveSlots.TITLES[slot])], 12, edge.lightened(0.4), Kit.sans))
		var yes := Kit.press("Potwierdź nadpisanie" if over else "Potwierdź usunięcie", (save_to if over else _erase).bind(slot),
				{"fill": edge, "line": edge, "color": Kit.INK, "font": Kit.sans_bold, "high": 26, "pad": Vector2(10, 3)})
		yes.name = "yes_" + slot
		line.add_child(yes)
		line.add_child(_small("Anuluj", tap(func() -> void:
			_asks = ["", ""]
			redraw())))
		ask.add_child(line)
		col.add_child(ask)
	if not into and not record:
		return p
	col.add_child(rule())
	var acts := HFlowContainer.new()
	acts.add_theme_constant_override(&"h_separation", 6)
	acts.add_theme_constant_override(&"v_separation", 6)
	col.add_child(acts)
	if into:
		var b := _small("Nadpisz" if record else "Zapisz tutaj", save_to.bind(slot), true)
		b.name = "save_" + slot
		acts.add_child(b)
	if not record:
		return p
	var load_it := _small("Wczytaj", func() -> void: loaded.emit(slot), not into)
	load_it.name = "load_" + slot
	acts.add_child(load_it)
	if by_hand and _renames != slot:
		acts.add_child(_small("Nazwa", tap(func() -> void:
			_asks = ["", ""]
			_renames = slot
			_new_name = Kit.t(record.label)
			redraw())))
	acts.add_child(_small("Eksport JSON", func() -> void: _pick_file(SaveSlots.export_slot(slot), "cyberblok4-%s.json" % slot)))
	var gone := _small("Usuń", _erase.bind(slot), false, Color(0, 0, 0, 0), Kit.EDGE)
	gone.name = "erase_" + slot
	acts.add_child(gone)
	return p
