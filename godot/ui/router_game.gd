class_name RouterGame
extends GameWindow
## The router in the basement: three pairs of fibres by colour, and one lead nobody should touch.

signal done(flawless: bool)
signal shocked
signal sounded(sound: StringName)

const LEFT := [["A", "TX-01 (Błękitny)", "38bdf8"], ["B", "RX-02 (Bursztynowy)", "f59e0b"], ["C", "GND-03 (Zielony)", "10b981"]]
const RIGHT := [["2", "STYK B-02 (Bursztynowy)", "f59e0b"], ["RED", "PRZEWÓD 230V (NIE DOTYKAJ)", "ef4444"],
	["1", "STYK A-01 (Błękitny)", "38bdf8"], ["3", "STYK C-03 (Zielony)", "10b981"]]

var _held := ""
var _links := {}
var _shorts := 0
var _says := "Połącz 3 pary światłowodów kolorami. Nie zewrzyj czerwonego przewodu 230V."


func _init(s: Story) -> void:
	super(s)
	wide = 672
	whole = false


func pick_left(id: String) -> void:
	clicked.emit()
	_held = id
	redraw()


func pick_right(id: String) -> void:
	if not _held:
		_says = "Najpierw wybierz złącze po lewej stronie skrzynki."
	elif id == "RED":
		sounded.emit(&"glitch")
		_shorts += 1
		_links = {}
		_held = ""
		_says = "ZWARCIE! Kopnęło cię 230 V (-5% HEP) — połączenia zresetowane!"
		_flash()
		shocked.emit()
	else:
		_links[_held] = id
		_held = ""
		clicked.emit()
		var pairs := StoryRules.router_pairs(_links)
		if pairs == 3:
			sounded.emit(&"node_capture")
			_says = "Wszystkie 3 pary spięte czysto bez zwarcia (+25 XP premii)! Kliknij „Przełącz obejście”." if _shorts == 0 \
					else "Wszystkie 3 pary spięte czysto! Kliknij „Przełącz obejście”."
		else:
			_says = "Poprawne pary: %d / 3." % pairs
	redraw()


func _flash() -> void:
	sheet.set_meta(&"line", Color("ef4444"))
	_fit()
	await get_tree().create_timer(0.38).timeout
	sheet.set_meta(&"line", Kit.LINE)
	_fit()


func fill() -> void:
	title([["PIWNICA CYBERBLOKU 4", Kit.AMBER], ["·", Kit.AMBER], ["LUTOWNICA", Kit.AMBER], [str(story.state.stats.lutownica), Kit.AMBER]],
			"PRZEPIĘCIE ŚWIATŁOWODU", "Anuluj")
	body.add_child(Kit.para(_says, 14, Color("cbd5e1")))
	var sides := grid(2, 20)
	sides.add_child(_pins("WEJŚCIE Z DRONA / WĘZŁA", LEFT, true))
	sides.add_child(_pins("STARY ROUTER — STYKI OBEJŚCIA", RIGHT, false))
	body.add_child(sides)
	var pairs := StoryRules.router_pairs(_links)
	foot.add_child(rule())
	foot.add_child(Kit.gap(12))
	var line := Kit.row(12)
	var count := Kit.mixed([["ZESTAWIONE PARY:", Kit.DIM], ["%d / 3" % pairs, Kit.DIM], ["·", Kit.FAINT],
			[Kit.t("BEZ ZWARĆ (+25 XP)") if _shorts == 0 else Kit.t("ZWARCIA: {0}", [_shorts]), Kit.GREEN if _shorts == 0 else Kit.AMBER]])
	count.size_flags_horizontal = SIZE_EXPAND_FILL
	count.size_flags_vertical = SIZE_SHRINK_CENTER
	line.add_child(count)
	var go := Kit.main_button("Przełącz obejście", func() -> void: done.emit(_shorts == 0), 18)
	go.name = "go"
	go.disabled = pairs < 3
	line.add_child(go)
	foot.add_child(line)


func _pins(name_of: String, pins: Array, left: bool) -> VBoxContainer:
	var col := Kit.column(8)
	col.size_flags_horizontal = SIZE_EXPAND_FILL
	col.add_child(Kit.label(Kit.t(name_of), 12, Kit.DIM))
	for pin: Array in pins:
		var linked: bool = _links.has(pin[0]) if left else pin[0] in _links.values()
		var red: bool = pin[0] == "RED"
		var word := "ZWORNE!" if red else "PODPIĘTO" if linked else "POŁĄCZ"
		if left:
			word = "→ " + _links[pin[0]] if linked else "WYBRANO" if _held == pin[0] else "WYBIERZ"
		var held: bool = left and _held == pin[0]
		var b := Kit.press("", (pick_left if left else pick_right).bind(pin[0]), {
			"fill": Color("211011") if red else Color("172536") if held else Color("101c19") if linked else Color("121821"),
			"line": Color("991b1b") if red else Kit.SKY if held else Color("047857") if linked else Kit.LINE, "high": 46})
		b.name = "pin_" + pin[0]
		var inside := Kit.row(10)
		inside.set_anchors_and_offsets_preset(PRESET_FULL_RECT, PRESET_MODE_MINSIZE, 12)
		inside.mouse_filter = MOUSE_FILTER_IGNORE
		var spot := ColorRect.new()
		spot.color = Color(pin[2])
		spot.custom_minimum_size = Vector2(12, 12)
		spot.size_flags_vertical = SIZE_SHRINK_CENTER
		spot.mouse_filter = MOUSE_FILTER_IGNORE
		inside.add_child(spot)
		inside.add_child(Kit.line(pin[1], 13, Color("fca5a5") if red else Kit.TEXT))
		inside.add_child(Kit.label(Kit.t(word), 11, Color("fca5a5") if red else Kit.DIM))
		b.add_child(inside)
		col.add_child(b)
	return col
