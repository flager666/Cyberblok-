class_name CreationScreen
extends GameWindow
## Who Fagatka is this time: a ready profile or twelve points put by hand, and one signature trait.

signal confirmed(build: Dictionary)

var archetype := ""
var signature := ""
var base := {}


func _init() -> void:
	super()
	wide = 1024
	_take(StoryData.ARCHETYPES[0])


func _ready() -> void:
	super()
	_shade.color = Color("070a0e")


func _take(a: Dictionary) -> void:
	archetype = a.id
	signature = a.signatureStat
	base = a.coreStats.duplicate()


func left() -> int:
	return StoryRules.STARTING_STAT_POOL - base.values().reduce(func(sum: int, v: int) -> int: return sum + v, 0)


func adjust(key: String, by: int) -> void:
	var v: int = base[key] + by
	if v < StoryRules.MIN_START_STAT or v > StoryRules.MAX_START_STAT or by > 0 and left() <= 0:
		return
	base[key] = v
	archetype = "custom"
	redraw()


func fill() -> void:
	var line := Kit.row(12)
	var names := Kit.column(0)
	names.size_flags_horizontal = SIZE_EXPAND_FILL
	if not Kit.touch:
		names.add_child(Kit.label(Kit.t("CYBERBLOK 4 · POZIOM -2 · KALIBRACJA IMPLANTU"), 11, Kit.SKY))
	names.add_child(Kit.label(Kit.t("PROFIL PSYCHOTECHNICZNY FAGATKI"), 24 if Kit.touch else 34, Color.WHITE, Kit.display))
	line.add_child(names)
	var pool := Kit.column(0)
	pool.add_child(Kit.label(Kit.t("PULA DO ROZDANIA"), 11, Kit.DIM))
	var number := Kit.label("%d / %d" % [left(), StoryRules.STARTING_STAT_POOL], 22, Kit.GREEN if left() == 0 else Kit.AMBER, Kit.mono_bold)
	number.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	pool.add_child(number)
	line.add_child(pool)
	head.add_child(line)
	head.add_child(rule())
	var both := Kit.row(22)
	body.add_child(both)
	var one := Kit.column(12)
	one.size_flags_horizontal = SIZE_EXPAND_FILL
	one.size_flags_stretch_ratio = 5
	both.add_child(one)
	var two := Kit.column(9)
	two.size_flags_horizontal = SIZE_EXPAND_FILL
	two.size_flags_stretch_ratio = 7
	both.add_child(two)
	one.add_child(_portrait())
	one.add_child(Kit.para("GOTOWE ARCHETYPY (KLIKNIJ, BY WGRYWAĆ PROFIL)", 12, Kit.DIM, Kit.mono))
	for a: Dictionary in StoryData.ARCHETYPES:
		one.add_child(_archetype(a))
	var how := Kit.panel(Color("0d1218"), Kit.EDGE, 11)
	how.add_child(Kit.para(Kit.t("MECHANIKA 2k6:") + " " + Kit.t("Testy w dialogach rzucają dwiema kośćmi (") + Kit.t("2k6 + Cecha + Modyfikatory")
			+ Kit.t("). Wysokie cechy automatycznie odzywają się w rozmowach jako pasywne głosy i ujawniają ukryte obiekty 3D w pokojach."), 12))
	one.add_child(how)
	var stat := StoryData.stat(signature)
	var top := Kit.row(8)
	top.add_child(Kit.para("5 GŁÓWNYCH STATYSTYK (ZAKRES 1–5 + SYGNATURA +1)", 12, Kit.DIM, Kit.mono))
	top.add_child(Kit.label("%s %s %s %d)" % [Kit.t("Sygnatura:"), Kit.t(stat.label), Kit.t("(+1, limit"), StoryRules.SIGNATURE_STAT_CAP], 11, Color(stat.colorHex)))
	two.add_child(top)
	for s: Dictionary in StoryData.CORE_STATS:
		two.add_child(_stat(s))
	foot.add_child(rule())
	foot.add_child(Kit.gap(12))
	var acts := Kit.row(12)
	var back := Kit.press(Kit.t("Wróć do menu").to_upper(), close, {"high": 40})
	back.name = "back"
	acts.add_child(back)
	var hint := Kit.line("%s %d %s" % [Kit.t("Rozdaj jeszcze"), left(), Kit.t("pkt")] if left() > 0 else "", 12, Kit.AMBER)
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	hint.size_flags_vertical = SIZE_SHRINK_CENTER
	acts.add_child(hint)
	var go := Kit.main_button("Zatwierdź profil i wejdź do Kapsuły", tap(func() -> void:
		confirmed.emit({"archetypeId": archetype, "signatureStat": signature, "coreStats": base.duplicate()})), 18 if Kit.touch else 20)
	go.name = "confirm"
	go.set_meta(&"first", true)
	go.disabled = left() != 0
	acts.add_child(go)
	foot.add_child(acts)


func _portrait() -> PanelContainer:
	var known: Dictionary = {}
	for a: Dictionary in StoryData.ARCHETYPES:
		if a.id == archetype:
			known = a
	var p := Kit.panel(Color("0e141c"))
	var line := Kit.row(14)
	p.add_child(line)
	var face := TextureRect.new()
	face.texture = preload("res://ui/images/fagatka.jpg")
	face.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	face.custom_minimum_size = Vector2(80, 80)
	face.size_flags_vertical = SIZE_SHRINK_BEGIN
	line.add_child(face)
	var col := Kit.column(2)
	col.size_flags_horizontal = SIZE_EXPAND_FILL
	col.add_child(Kit.mixed([["OBIEKT:", Kit.DIM], ["FAGATKA (POZ. 1)", Kit.TEXT]]))
	col.add_child(Kit.para(known.get("name", "Własna konfiguracja"), 14, Kit.SKY, Kit.sans_bold))
	col.add_child(Kit.para(known.get("flavor", "Ręcznie skalibrowany układ nerwowy. Każda z 5 cech otwiera unikalne głosy w dialogach, testy 2k6 i fizyczne akcje w lokacjach 3D."), 12))
	line.add_child(col)
	return p


func _archetype(a: Dictionary) -> PanelContainer:
	var on: bool = archetype == a.id
	var stat := StoryData.stat(a.signatureStat)
	# The button lies under the texts, so the card is as high as they are
	var p := PanelContainer.new()
	p.add_theme_stylebox_override(&"panel", StyleBoxEmpty.new())
	var b := Kit.press("", tap(func() -> void:
		_take(a)
		redraw()), {"fill": Color("132030") if on else Color("0e141c"), "line": Kit.SKY if on else Kit.EDGE})
	b.name = "profile_" + a.id
	p.add_child(b)
	var room := MarginContainer.new()
	room.mouse_filter = MOUSE_FILTER_IGNORE
	for side: String in ["left", "right", "top", "bottom"]:
		room.add_theme_constant_override("margin_" + side, 12)
	p.add_child(room)
	var col := Kit.column(4)
	col.mouse_filter = MOUSE_FILTER_IGNORE
	room.add_child(col)
	var top := Kit.row(8)
	top.mouse_filter = MOUSE_FILTER_IGNORE
	top.add_child(Kit.line(a.name, 17, Kit.TEXT, Kit.display))
	top.add_child(Kit.label("%s %s" % [Kit.t("SYGNATURA:"), Kit.t(stat.short)], 11, Color(stat.colorHex)))
	col.add_child(top)
	col.add_child(Kit.line(a.subtitle, 11, Kit.DIM))
	var parts := []
	for s: Dictionary in StoryData.CORE_STATS:
		parts.append([s.short, Color("cbd5e1")])
		parts.append([str(a.coreStats[s.key] + int(s.key == a.signatureStat)), Color(s.colorHex), Kit.mono_bold])
	var flow := Kit.mixed(parts, 11)
	flow.mouse_filter = MOUSE_FILTER_IGNORE
	col.add_child(flow)
	return p


func _stat(s: Dictionary) -> PanelContainer:
	var key: String = s.key
	var mine := signature == key
	var value: int = mini(StoryRules.SIGNATURE_STAT_CAP, base[key] + int(mine))
	var color := Color(s.colorHex)
	var p := Kit.panel(Color("121a25") if mine else Color("0e141c"), Color("475569") if mine else Kit.EDGE, 12)
	var col := Kit.column(9)
	p.add_child(col)
	var line := Kit.row(8)
	col.add_child(line)
	var names := Kit.column(1)
	names.size_flags_horizontal = SIZE_EXPAND_FILL
	names.add_child(Kit.mixed([[s.label, color, Kit.display], [s.domain, Kit.DIM]], 14))
	names.add_child(Kit.para(s.description, 12))
	line.add_child(names)
	var sign_it := Kit.press("SYGNATURA (+1)" if mine else "Ustaw Sygnaturę", tap(func() -> void:
		signature = key
		redraw()), {"size": 11, "fill": Color("1b2939") if mine else Color("0b1016"), "line": Kit.SKY if mine else Kit.LINE, "color": Kit.PALE if mine else Kit.DIM, "pad": Vector2(9, 5)})
	sign_it.name = "sign_" + key
	sign_it.size_flags_vertical = SIZE_SHRINK_CENTER
	line.add_child(sign_it)
	for by: int in [-1, 1]:
		var b := Kit.press("−" if by < 0 else "+", tap(adjust.bind(key, by)), {"size": 15, "fill": Color("080c11"), "high": 32})
		b.name = "%s_%s" % ["less" if by < 0 else "more", key]
		b.custom_minimum_size.x = b.custom_minimum_size.y
		b.size_flags_vertical = SIZE_SHRINK_CENTER
		b.disabled = base[key] <= StoryRules.MIN_START_STAT if by < 0 else base[key] >= StoryRules.MAX_START_STAT or left() <= 0
		if by > 0:
			var n := Kit.label(str(value), 16, color, Kit.mono_bold)
			n.custom_minimum_size.x = 30
			n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			line.add_child(n)
		line.add_child(b)
	col.add_child(Kit.slots(value, 6 if mine else 5, color, mine))
	return p
