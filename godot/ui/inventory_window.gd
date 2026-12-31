class_name InventoryWindow
extends GameWindow
## The character sheet, the things Fagatka carries and the journal.

const TABS := [["stats", "Karta Postaci", "Postać"], ["items", "Ekwipunek", "Ekwipunek"], ["journal", "Dziennik", "Dziennik"]]

var tab := "stats"
var _note := ""


func fill() -> void:
	var s := story.state
	var who := "Własny profil"
	for a: Dictionary in StoryData.ARCHETYPES:
		if a.id == s.archetypeId:
			who = a.name
	title([["IMPLANT FAGATKI", Kit.SKY], ["·", Kit.SKY], [Kit.t("AKT") + " %d" % s.act, Kit.SKY], ["·", Kit.SKY], [Kit.t(who).to_upper(), Kit.SKY]],
			"IMPLANT · ARCHIWUM" if Kit.touch else "KARTA POSTACI I ARCHIWUM", "Zamknij [I]")
	var tabs := Kit.row(4)
	var counts := {"stats": s.skillPoints, "items": s.inventory.size(), "journal": s.journal.size()}
	for t: Array in TABS:
		var on: bool = tab == t[0]
		var count: String = ("+%d" % counts[t[0]] if counts[t[0]] > 0 else "") if t[0] == "stats" else str(counts[t[0]])
		var b := Kit.press((Kit.t(t[2] if Kit.touch else t[1]).to_upper() + ("  " + count if count else "")), tap(func() -> void:
			tab = t[0]
			redraw()), {"fill": Color("192638") if on else Color("080c11"), "line": Color("192638") if on else Color("080c11"),
			"color": Kit.SKY if on else Kit.DIM, "high": 34, "font": Kit.mono_bold if on else Kit.mono})
		b.name = "tab_" + t[0]
		b.size_flags_horizontal = SIZE_EXPAND_FILL
		if on:
			b.set_meta(&"first", true)
		tabs.add_child(b)
	head.add_child(tabs)
	match tab:
		"stats":
			_stats(s)
		"items":
			_items(s)
		"journal":
			var many := _cards()
			for entry: Dictionary in s.journal:
				var p := Kit.panel(Color("10161f"))
				p.size_flags_horizontal = SIZE_EXPAND_FILL
				var col := Kit.column(5)
				p.add_child(col)
				var top := Kit.row(8)
				top.add_child(Kit.para(entry.title, 12, Kit.SKY, Kit.mono_bold))
				top.add_child(Kit.label(Kit.t("AKT") + " %d" % entry.act, 12, Kit.DIM))
				col.add_child(top)
				col.add_child(Kit.para(entry.body, 12, Color("cbd5e1")))
				many.add_child(p)


## One under another, on a phone two in a row.
func _cards() -> Container:
	var many: Container = grid(2, 8) if Kit.touch else Kit.column(10)
	body.add_child(many)
	return many


func _stats(s: Dictionary) -> void:
	var xp := StoryRules.xp_progress(s.xp)
	var hep := StoryRules.hep_percent(s.act, s.flags)
	var sign_of := StoryData.stat(s.signatureStat)
	var p := Kit.panel()
	body.add_child(p)
	var both: Container = Kit.row(16) if Kit.touch else Kit.column(12)
	p.add_child(both)
	var col := Kit.column(8)
	col.size_flags_horizontal = SIZE_EXPAND_FILL
	both.add_child(col)
	var top := Kit.row(12)
	var names := Kit.column(1)
	names.size_flags_horizontal = SIZE_EXPAND_FILL
	names.add_child(Kit.mixed([[Kit.t("POZIOM") + " %d ·" % xp.level, Kit.TEXT, Kit.mono_bold], [StoryRules.xp_rank(s.xp, xp.level).title, Kit.SKY]]))
	names.add_child(Kit.mixed([["SYGNATURA:", Kit.DIM], [sign_of.label, Color(sign_of.colorHex)]]))
	top.add_child(names)
	var some: bool = s.skillPoints > 0
	var points := Kit.panel(Color(Kit.AMBER, 0.1) if some else Color(0, 0, 0, 0), Kit.AMBER if some else Kit.EDGE, 6)
	var inside := Kit.column(0)
	inside.add_child(Kit.label(Kit.t("PUNKTY ROZWOJU"), 10, Kit.DIM))
	var number := Kit.label(str(s.skillPoints), 18, Kit.AMBER if some else Kit.DIM, Kit.mono_bold)
	number.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	inside.add_child(number)
	points.add_child(inside)
	top.add_child(points)
	col.add_child(top)
	var line := Kit.row(8)
	line.add_child(Kit.line("XP", 11, Kit.FAINT))
	line.add_child(Kit.label("%d / %d %s %d)" % [xp.xpInLevel, xp.xpForNextLevel, Kit.t("XP (Łącznie"), s.xp], 11, Kit.DIM))
	col.add_child(line)
	col.add_child(Kit.bar(xp.progressPercent / 100.0, Kit.SKY, 8))
	var tiles := grid(4, 6)
	tiles.size_flags_horizontal = SIZE_EXPAND_FILL
	tiles.size_flags_vertical = SIZE_SHRINK_CENTER
	for t: Array in [["PING", "%d ms" % s.stats.ping, Kit.RED if s.stats.ping >= 120 else Kit.SKY], ["KREDYTY", Lang.number(s.stats.kredyty) + " K", Kit.AMBER],
			["AUTONOMIA", str(s.stats.autonomia), Kit.GREEN], ["HEP", "%d%%" % hep, Kit.RED if hep < 60 else Color("a5f3fc")]]:
		var tile := Kit.panel(Color("0a1018"), Kit.EDGE, 6)
		tile.size_flags_horizontal = SIZE_EXPAND_FILL
		var two := Kit.column(0)
		two.add_child(Kit.line(t[0], 9, Kit.FAINT))
		two.add_child(Kit.line(t[1], 14, t[2], Kit.mono_bold))
		tile.add_child(two)
		tiles.add_child(tile)
	both.add_child(tiles)
	if _note:
		var n := Kit.panel(Color("101c26"), Color(Kit.SKY, 0.6), 9)
		n.add_child(Kit.para(_note, 12, Kit.PALE, Kit.mono))
		body.add_child(n)
	var many := _cards()
	for stat: Dictionary in StoryData.CORE_STATS:
		many.add_child(_stat(s, stat))
	var events := world_events(s.flags)
	if events:
		var e := Kit.panel(Color("0d131b"))
		var lines := Kit.column(5)
		e.add_child(lines)
		lines.add_child(Kit.label(Kit.t("STAN CYBERBLOKU 4") + ("" if Kit.touch else " " + Kit.t("(LOKALNE KONSEKWENCJE 3D)")), 12, Kit.DIM))
		for ev: Array in events:
			var one := Kit.row(8)
			var what := Kit.line(ev[0], 12, Color("cbd5e1"))
			what.size_flags_stretch_ratio = 0.8
			one.add_child(what)
			var how := Kit.para(ev[1], 12, Color(ev[2]), Kit.mono)
			how.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
			one.add_child(how)
			lines.add_child(one)
		body.add_child(e)


func _stat(s: Dictionary, stat: Dictionary) -> PanelContainer:
	var key: String = stat.key
	var value: int = s.stats[key]
	var cap := StoryRules.stat_cap(key, s.signatureStat)
	var color := Color(stat.colorHex)
	var locked := 0
	for id: String in s.failedWhiteChecks:
		if id.begins_with(key + ":"):
			locked += 1
	var p := Kit.panel(Color("10161f"))
	p.size_flags_horizontal = SIZE_EXPAND_FILL
	var col := Kit.column(8)
	p.add_child(col)
	var top := Kit.row(12)
	col.add_child(top)
	var names := Kit.column(1)
	names.size_flags_horizontal = SIZE_EXPAND_FILL
	names.add_child(Kit.mixed([[stat.label, color, Kit.display], [Kit.t(stat.domain) + (Kit.t(" · SYGNATURA") if s.signatureStat == key else ""), Kit.DIM]], 13))
	names.add_child(Kit.para(stat.description, 11 if Kit.touch else 12))
	if locked:
		names.add_child(Kit.para("%s %d %s" % [Kit.t("Podniesienie tej cechy odblokuje"), locked, Kit.t("nieudany Biały Test.")], 11, Kit.AMBER, Kit.mono))
	top.add_child(names)
	var number := Kit.mixed([[str(value), color, Kit.mono_bold], ["/%d" % cap, Kit.FAINT]], 16, 0)
	number.custom_minimum_size.x = 38
	number.size_flags_vertical = SIZE_SHRINK_CENTER
	top.add_child(number)
	var can: bool = s.skillPoints > 0 and value < cap
	var up := Kit.press("+1", func() -> void:
		_note = "Zwiększono %s do %d%s" % [stat.label, value + 1, " · Odblokowano zablokowane Białe Testy!" if locked else ""]
		story.spend_point(key), {"fill": Color("3a2c0c"), "line": Kit.AMBER, "color": Kit.AMBER})
	up.name = "up_" + key
	up.disabled = not can
	up.size_flags_vertical = SIZE_SHRINK_CENTER
	top.add_child(up)
	col.add_child(Kit.slots(value, cap, color))
	return p


func _items(s: Dictionary) -> void:
	if not s.inventory:
		body.add_child(Kit.para("Brak przedmiotów w ekwipunku.", 14))
		return
	var many := _cards()
	for item: Dictionary in s.inventory:
		var p := Kit.panel(Color("10161f"))
		p.size_flags_horizontal = SIZE_EXPAND_FILL
		var line := Kit.row(12)
		p.add_child(line)
		if item.get("icon"):
			var icon := TextureRect.new()
			icon.texture = preload("res://ui/images/kartofel_bank.jpg")
			icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			icon.custom_minimum_size = Vector2(56, 56)
			line.add_child(icon)
		var col := Kit.column(2)
		col.size_flags_horizontal = SIZE_EXPAND_FILL
		col.add_child(Kit.para(item.name, 14, Kit.TEXT, Kit.sans_bold))
		col.add_child(Kit.para(item.description, 12))
		if item.id == "kartofel_bank_charged":
			col.add_child(Kit.para("ZASILANIE ORGANICZNE 100% · Ciche hakowanie 2k6 (SKRYPTY/LUTOWNICA) lub Powerbank [Q] w walce z bossem", 11, Kit.GREEN, Kit.mono))
		line.add_child(col)
		if item.id == "cyber_milk" and item.quantity > 0:
			var drink := Kit.press(Kit.t("Wypij").to_upper(), story.drink_milk, {"fill": Color("0c273b"), "line": Kit.SKY, "color": Kit.PALE, "high": 40, "font": Kit.mono_bold})
			drink.name = "drink"
			drink.size_flags_vertical = SIZE_SHRINK_CENTER
			line.add_child(drink)
		if item.id in ["kartofel_bank_empty", "organic_potato"] and StoryRules.has_item(s, "kartofel_bank_empty") and StoryRules.has_item(s, "organic_potato"):
			var charge := Kit.press(Kit.t("Naładuj ziemniakiem").to_upper(), story.charge_kartofel, {"fill": Color("052e2b"), "line": Kit.GREEN, "color": Color("a7f3d0"), "high": 40, "font": Kit.mono_bold})
			charge.name = "charge_" + item.id
			charge.size_flags_vertical = SIZE_SHRINK_CENTER
			line.add_child(charge)
		var many_of := Kit.label("×%d" % item.quantity, 12, Kit.AMBER)
		many_of.size_flags_vertical = SIZE_SHRINK_CENTER
		line.add_child(many_of)
		many.add_child(p)


## What the player has changed in the block: [[what, how it is now, colour], …].
static func world_events(f: Dictionary) -> Array:
	const GOOD := "34d399"
	const WARM := "fcd34d"
	const BLUE := "38bdf8"
	const ICE := "67e8f9"
	var out := []
	if f.ventStashLooted:
		out.append(["Kratka w Kapsule", "Skrytka otwarta i opróżniona", GOOD])
	elif f.ventStashDiscovered:
		out.append(["Kratka w Kapsule", "Zauważono ukrytą kasetkę", WARM])
	if f.terminalOverclocked:
		out.append(["Terminal Kapsuły", "Podkręcony (-15% na Neo-Vinted)", BLUE])
	if f.vendingState != "intact":
		out.append(["Automat z Nuggetsami", {"hacked_free": "Tryb FREE MODE (zielone diody)", "smashed": "Rozbity i iskrzący"}.get(f.vendingState, "Alarm bezpieczeństwa aktywny"),
				GOOD if f.vendingState == "hacked_free" else "fbbf24"])
	if f.neighborState != "meditating":
		out.append(["Sąsiad z 4B", {"awakened": "Obudzony (odłożył słuchawki, oddał hasło)", "reprogrammed": "Przeprogramowany strumień audio (cyjan)"} \
				.get(f.neighborState, "Uciekł z korytarza (zostawił notatkę)"), "fb7185" if f.neighborState == "fled" else BLUE])
	if f.minerDiscovered:
		out.append(["Lewe Koparki Flagera", {"cut": "Odłączona od prądu (-10 ms PING)", "hijacked": "Przekierowana na portfel Fagatki"} \
				.get(f.minerState, "Zlokalizowana (pracuje w kącie piwnicy)"), WARM])
	if f.kondzioExposed or f.kondzioSniffed:
		out.append(["Hologram Kondzia", "Zdemaskowane kłamstwo (dźwignia w Akcie II)" if f.kondzioExposed else "Podpięty sniffer pakietów", "c4b5fd"])
	if f.serverCooled:
		out.append(["Serwerownia Poziomu -2", "Awaryjne chłodzenie azotem aktywne", ICE])
	if f.shedQuestStarted or f.shedDoorOpen or f.cyberMilkObtained or f.cyberMilkDrunk:
		var goat := "Szopa przy ulicy zlokalizowana"
		if f.cyberMilkDrunk:
			goat = "Cyber-Mleko wypite (układ biologiczny zresetowany)"
		elif f.cyberMilkObtained:
			goat = "Cyber-Mleko w ekwipunku (gotowe do wypicia)"
		elif f.goatState == "hacked":
			goat = "DRM obejście aktywne (zielona dioda)"
		elif f.goatState == "calmed":
			goat = "Uspokojona przekąską (optyka bursztynowa)"
		elif f.shedDoorOpen:
			goat = "Szopa otwarta (Cyber-Koza: blokada DRM)"
		out.append(["Szopa i Cyber-Koza („Biały Szum”)", goat, GOOD if f.cyberMilkDrunk else ICE if f.cyberMilkObtained else WARM])
	if f.kartofelQuestStarted or f.kartofelFound or f.kartofelCharged or f.paulinaCrateOpened:
		var bank := "Trop hydroponiki aktywny"
		if f.kartofelCharged:
			bank = "Naładowany 100% (gotowy do cichego hakowania / Powerbanku [Q])"
		elif f.kartofelQuestCompleted:
			bank = "Rozładowany (0% — doładuj kolejnym Organicznym Ziemniakiem)"
		elif f.paulinaCrateOpened:
			bank = "Skrzynka Pauliny otwarta · połącz ziemniaka z Kartofel-Bankiem"
		elif f.kartofelFound:
			bank = "Prototyp znaleziony (0% — szukaj Organicznego Ziemniaka)"
		out.append(["Kartofel-Bank („Ziemniak bez adresu MAC”)", bank, GOOD if f.kartofelCharged else ICE if f.kartofelQuestCompleted else WARM])
	return out
