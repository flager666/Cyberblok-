class_name StreamWindow
extends GameWindow
## The live audit of Act III: a caller and what is said on one side, the answers on the other.
## StreamDuel holds the rules.

signal done(summary: Dictionary)
signal sounded(sound: StringName)

const LIVE := Color("ef4444")
const CYAN := Color("67e8f9")
const TONES := {"good": Color("10b981"), "bad": Color("ef4444"), "alert": Color("f59e0b")}

var duel: StreamDuel

var _log: Array[Dictionary] = []
## The first line of the last exchange: the view starts there
var _fresh := 0
var _effect := {}
var _report := {}
var _help := not Kit.touch
var _head := Kit.column(8)
var _said := Kit.column(10)
var _answers := Kit.column(8)
var _card := Kit.column(5)
var _split := BoxContainer.new()
var _talk_scroll := ScrollContainer.new()


func _init(s: Story) -> void:
	super(s)
	wide = 1180
	duel = StreamDuel.new(s.state)
	sheet.set_meta(&"line", Color(LIVE, 0.7))
	_open_call()


func _open_call() -> void:
	var who := duel.caller_now()
	_log = []
	_fresh = 0
	_effect = {}
	if duel.caller == 0:
		if duel.overheats():
			_note("alert", "ALERT TERMICZNY GTX 1080 Ti", "Nieserwisowana karta GTX 1080 Ti przegrzała się i wywołała spięcie na starcie transmisji! (+10 Julkizacji widza, -10% Zaangażowania).")
		elif story.state.flags.gpuOutcome == "mounted":
			_note("good", "PERK: ZŁOTA ERA KRZEMU (GTX 1080 Ti)", "11 GB GDDR5X trzyma pełną stabilność transmisji — otrzymujesz +1 do wszystkich testów 2k6 obrony przed falą Julkizacji!")
	_ask(who.turns[0])
	var hint: Dictionary = who.passiveHint
	if story.state.stats[hint.stat] + 6 >= hint.difficulty:
		_log.append({"who": "PASSIVE", "name": StoryData.stat(hint.stat).label, "text": hint.text, "color": Color(StoryData.stat(hint.stat).colorHex)})


func _note(tone: String, name_of: String, text: String) -> void:
	_log.append({"who": "SYS", "tone": tone, "name": name_of, "text": text})


## The studio's remark (if any) and the caller's next question.
func _ask(turn: Dictionary) -> void:
	if turn.get("hostNote"):
		_log.append({"who": "KNDZ" if turn.hostNote.begins_with("KNDZ:") else "FLGR", "text": turn.hostNote})
	_log.append({"who": "CALLER", "name": duel.caller_now().handle, "text": turn.callerPrompt})


func answer(i: int) -> void:
	if duel.settled or i >= duel.options().size():
		return
	var who := duel.caller_now()
	var julk := duel.julkizacja
	var eng := duel.engagement
	var option: Dictionary = duel.options()[i]
	var res := duel.answer(option)
	sounded.emit(&"glitch" if (not res.roll.success if res.roll else res.julkizacjaDelta >= 0) else &"blik" if res.roll else &"click")
	_effect = {"roll": res.roll, "julk": res.julkizacja - julk, "eng": res.engagement - eng, "cut": res.instantFail}
	_fresh = _log.size()
	_log.append({"who": "FAGATKA", "text": res.fagatkaReply})
	_log.append({"who": "EFFECT", "effect": _effect})
	_log.append({"who": res.reactionSpeaker, "name": who.handle, "text": res.reactionText})
	if duel.settled:
		var end: Dictionary = duel.outcomes[-1]
		if end.pionized:
			_note("good", "AUDYT ZAKOŃCZONY SUKCESEM", "%s został SPIONIZOWANY! Bliczki widzów dla tego połączenia: +%d K." % [who.handle, end.payout])
		elif res.instantFail:
			_note("bad", "PORAŻKA AUDYTU WIDZA", "Widz się rozłączył — ta odpowiedź od razu kończy rozmowę. Przepadła pula %d K." % who.baseReward)
		else:
			_note("bad", "PORAŻKA AUDYTU WIDZA", "Nie udało się spionizować użytkownika %s (opór %d%%, cel to %d%% lub mniej). Przepadła pula %d K." % [who.handle, end.finalJulkizacja, StreamDuel.PIONIZE_AT, who.baseReward])
	else:
		_ask(duel.turn_now())
	redraw()


func go_on() -> void:
	clicked.emit()
	if duel.next_caller():
		_help = false
		_open_call()
	else:
		_report = duel.summary()
	redraw()


func finish() -> void:
	done.emit(_report)


func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed or event.echo:
		return
	var n: int = event.keycode - KEY_1
	if n >= 0 and n < 9 and not _report and not duel.settled:
		answer(n)
		get_viewport().set_input_as_handled()


# ── Drawing ──────────────────────────────────────────────────────────────────────────────────────

func _ready() -> void:
	super()
	# The conversation scrolls by itself, next to the answers
	_talk_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_talk_scroll.size_flags_vertical = SIZE_EXPAND_FILL
	Kit.slim(_talk_scroll)


func redraw() -> void:
	super()
	if _report:
		return
	await get_tree().process_frame
	await get_tree().process_frame
	if not is_instance_valid(_talk_scroll) or _fresh >= _said.get_child_count():
		return
	var from: Control = _said.get_child(_fresh)
	var last: Control = _said.get_child(-1)
	var top := from.position.y - 8
	var end := last.position.y + last.size.y + 8
	if end - top > _talk_scroll.size.y:
		# Not everything fits: the caller's last question matters most
		var asked := top
		for i in range(_log.size() - 1, _fresh - 1, -1):
			if _log[i].who == "CALLER":
				asked = _said.get_child(i).position.y - 8
				break
		top = maxf(top, minf(end - _talk_scroll.size.y, asked))
	create_tween().tween_property(_talk_scroll, "scroll_vertical", int(maxf(0, top)), 0.0 if _fresh == 0 else 0.25)


func _fit() -> void:
	if not is_inside_tree():
		return
	super()
	# Always as high as the screen allows
	var over := 0.0 if Kit.touch else size.y * 0.03
	_frame.add_theme_constant_override("margin_top", int(over))
	_frame.add_theme_constant_override("margin_bottom", int(over))


func fill() -> void:
	head.add_child(_top_line())
	if _help:
		head.add_child(_rules())
	head.add_child(rule())
	_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO if _report else ScrollContainer.SCROLL_MODE_DISABLED
	body.size_flags_vertical = SIZE_EXPAND_FILL
	if _report:
		_draw_report()
		return
	_split = BoxContainer.new()
	_split.size_flags_vertical = SIZE_EXPAND_FILL
	_split.add_theme_constant_override(&"separation", 18)
	body.add_child(_split)
	var left := Kit.column(10)
	left.size_flags_horizontal = SIZE_EXPAND_FILL
	left.size_flags_stretch_ratio = 1.17
	left.add_child(_caller())
	_talk_scroll = ScrollContainer.new()
	_talk_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_talk_scroll.size_flags_vertical = SIZE_EXPAND_FILL
	Kit.slim(_talk_scroll)
	_said = Kit.column(10)
	_said.size_flags_horizontal = SIZE_EXPAND_FILL
	_talk_scroll.add_child(_said)
	left.add_child(_talk_scroll)
	for e in _log:
		_said.add_child(_entry(e))
	_split.add_child(left)
	var right := ScrollContainer.new()
	right.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	right.size_flags_horizontal = SIZE_EXPAND_FILL
	right.follow_focus = true
	Kit.slim(right)
	_answers = Kit.column(8)
	_answers.size_flags_horizontal = SIZE_EXPAND_FILL
	right.add_child(_answers)
	_split.add_child(right)
	if duel.settled:
		_draw_settled()
	else:
		_draw_answers()


func _top_line() -> Control:
	var line := Kit.row(12)
	var live := Kit.panel(Color("dc2626"), Color("dc2626"), 4)
	live.add_child(Kit.label(" ● %s " % Kit.t("NA ŻYWO"), 12, Color.WHITE, Kit.mono_bold))
	live.size_flags_vertical = SIZE_SHRINK_CENTER
	line.add_child(live)
	if not Kit.touch:
		line.add_child(Kit.label(Kit.t("Pionizacja · audyt na żywo").to_upper(), 20, Kit.TEXT, Kit.display))
	for i in StoryData.STREAM_CALLERS.size():
		var hue := Kit.FAINT
		var mark := str(i + 1)
		if i < duel.outcomes.size():
			hue = Kit.GREEN if duel.outcomes[i].pionized else Kit.RED
			mark = "✓" if duel.outcomes[i].pionized else "✕"
		elif i == duel.caller:
			hue = Kit.AMBER
		var spot := Kit.panel(Color(hue, 0.18), hue, 3)
		spot.custom_minimum_size = Vector2(26, 26)
		spot.size_flags_vertical = SIZE_SHRINK_CENTER
		var l := Kit.label(mark, 12, hue, Kit.mono_bold)
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		spot.add_child(l)
		line.add_child(spot)
	var space := Kit.gap()
	space.size_flags_horizontal = SIZE_EXPAND_FILL
	line.add_child(space)
	if not Kit.touch:
		line.add_child(Kit.label(Kit.t("15 mln widzów"), 12, Color("fca5a5")))
	line.add_child(Kit.label(Kit.t("Zaangażowanie"), 12, Color("cbd5e1")))
	var bar := Kit.bar(duel.engagement / 100.0, Color("22d3ee"), 8)
	bar.custom_minimum_size.x = 70
	bar.size_flags_horizontal = SIZE_SHRINK_END
	line.add_child(bar)
	line.add_child(Kit.label("%d%%" % duel.engagement, 12, Color.WHITE, Kit.mono_bold))
	var q := Kit.press("?", tap(func() -> void:
		_help = not _help
		redraw()), {"line": CYAN if _help else Kit.LINE, "color": CYAN, "font": Kit.mono_bold})
	q.name = "help"
	q.tooltip_text = Kit.t("Zasady audytu")
	line.add_child(q)
	return line


func _rules() -> Control:
	var col := Kit.column(2)
	var goal: String = "%s %s %s %d%s" % [Kit.t("zbij"), Kit.t("opór widza"), Kit.t("do"), StreamDuel.PIONIZE_AT, Kit.t("% lub mniej, a widz zostaje spionizowany i wpłaca pulę.")]
	for r: Array in [[Kit.t("Cel:"), goal, Kit.GREEN],
			[Kit.t("Porażka:"), Kit.t("opór 100% albo kompromitująca rada — widz się rozłącza i pula przepada."), Kit.RED],
			[Kit.t("Zaangażowanie"), Kit.t("rośnie przy dobrych odpowiedziach i podbija premię. Odpowiedzi z testem 2k6 to ryzyko z podaną szansą."), CYAN]]:
		col.add_child(_rich("[b][color=#%s]%s[/color][/b] %s" % [r[2].to_html(false), r[0], r[1]], 13))
	return col


static func _rich(text: String, font_size: int, color := Kit.TEXT) -> RichTextLabel:
	var l := RichTextLabel.new()
	l.bbcode_enabled = true
	l.fit_content = true
	l.scroll_active = false
	l.mouse_filter = MOUSE_FILTER_IGNORE
	l.add_theme_font_override(&"normal_font", Kit.sans)
	l.add_theme_font_override(&"bold_font", Kit.sans_bold)
	l.add_theme_font_size_override(&"normal_font_size", font_size)
	l.add_theme_font_size_override(&"bold_font_size", font_size)
	l.add_theme_color_override(&"default_color", color)
	l.text = text
	return l


static func _signed(n: int) -> String:
	return "+%d" % n if n > 0 else str(n)


func _caller() -> Control:
	var who := duel.caller_now()
	var col := Kit.column(6)
	var line := Kit.row(10)
	var badge := Kit.panel(Color("451a0380"), Color(Kit.AMBER, 0.6), 8)
	badge.add_child(Kit.label(Kit.t(who.avatarBadge), 12, Color("fde68a"), Kit.mono_bold))
	badge.size_flags_vertical = SIZE_SHRINK_BEGIN
	line.add_child(badge)
	var about := Kit.column(1)
	about.size_flags_horizontal = SIZE_EXPAND_FILL
	about.add_child(Kit.mixed([[who.handle, Color.WHITE, Kit.mono_bold], [who.sector, Kit.DIM],
			["%s %d/%d %s %d/%d %s" % [Kit.t("Rozmowa"), duel.caller + 1, StoryData.STREAM_CALLERS.size(), Kit.t("· Etap"), duel.turn + 1, who.turns.size(), Kit.t("· Pula")], Color("cbd5e1")],
			["%d K" % who.baseReward, Kit.GREEN, Kit.mono_bold]], 12, 9))
	var topic := Kit.para(who.topic, 13, Color("fef3c7"))
	topic.max_lines_visible = 1 if Kit.touch else 2
	topic.text_overrun_behavior = TextServer.OVERRUN_TRIM_WORD_ELLIPSIS
	about.add_child(topic)
	line.add_child(about)
	col.add_child(line)
	var over := Kit.row(8)
	over.add_child(Kit.line(Kit.t("Opór widza (Julkizacja)").to_upper(), 11, Color("fde68a"), Kit.mono_bold))
	if _effect:
		over.add_child(Kit.label(_signed(_effect.julk) + Kit.t("% po odpowiedzi"), 11, Kit.GREEN if _effect.julk <= 0 else Kit.RED, Kit.mono_bold))
	over.add_child(Kit.label("%d%%" % duel.julkizacja, 14, Color.WHITE, Kit.mono_bold))
	col.add_child(over)
	var hue := Color("10b981") if duel.julkizacja <= StreamDuel.PIONIZE_AT else Color("ef4444") if duel.julkizacja >= 85 else Color("f59e0b")
	var bar := Kit.bar(duel.julkizacja / 100.0, hue, 12)
	var goal := ColorRect.new()
	goal.color = Color("6ee7b7")
	goal.anchor_left = StreamDuel.PIONIZE_AT / 100.0
	goal.anchor_right = goal.anchor_left
	goal.anchor_bottom = 1
	goal.offset_right = 2
	goal.offset_top = -3
	goal.offset_bottom = 3
	bar.add_child(goal)
	col.add_child(bar)
	var under := Kit.row()
	var aim := Kit.gap()
	aim.size_flags_horizontal = SIZE_EXPAND_FILL
	aim.custom_minimum_size.y = 14
	var aim_text := Kit.label(Kit.t("▲ cel ≤") + "%d%%" % StreamDuel.PIONIZE_AT, 10, Color("6ee7b7"))
	aim_text.anchor_left = StreamDuel.PIONIZE_AT / 100.0
	aim_text.offset_left = -4
	aim.add_child(aim_text)
	var cut := Kit.label(Kit.t("100% = rozłącza się"), 10, Kit.RED)
	cut.anchor_left = 1
	cut.anchor_right = 1
	cut.grow_horizontal = GROW_DIRECTION_BEGIN
	aim.add_child(cut)
	under.add_child(aim)
	col.add_child(under)
	return col


func _entry(e: Dictionary) -> Control:
	match e.who:
		"EFFECT":
			return _effect_line(e.effect)
		"CALLER":
			return _bubble(e.name, e.text, Kit.AMBER, 0)
		"FAGATKA":
			return _bubble("Fagatka · na żywo", e.text, Kit.GREEN, 1)
		"FLGR", "KNDZ":
			var hue := Color("fca5a5") if e.who == "FLGR" else CYAN
			var words: String = Kit.t(e.text)
			for p: String in ["FLGR:", "KNDZ:"]:
				words = words.trim_prefix(p).strip_edges()
			return _strip("Studio · " + ("FLAGER" if e.who == "FLGR" else "KONDZIO"), words, hue, Color(hue, 0.3))
		"PASSIVE":
			return _strip("%s %s" % [Kit.t("Podpowiedź ·"), Kit.t(e.name)], Kit.t(e.text), e.color, e.color)
	var tone: Color = TONES[e.tone]
	return _strip(Kit.t(e.name) + ":", Kit.t(e.text), tone.lightened(0.45), Color(tone, 0.6))


func _bubble(name_of: String, text: String, hue: Color, side: int) -> Control:
	var room := MarginContainer.new()
	room.size_flags_horizontal = SIZE_EXPAND_FILL
	room.add_theme_constant_override(&"margin_right" if side == 0 else &"margin_left", 40)
	var p := PanelContainer.new()
	var look := Kit.box(Color(hue, 0.08), hue, 0, 9)
	look.set("border_width_left" if side == 0 else "border_width_right", 4)
	look.content_margin_left = 13
	look.content_margin_right = 13
	p.add_theme_stylebox_override(&"panel", look)
	var col := Kit.column(1)
	var who := Kit.label(Kit.t(name_of).to_upper(), 11, hue, Kit.mono_bold)
	who.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT if side == 0 else HORIZONTAL_ALIGNMENT_RIGHT
	col.add_child(who)
	col.add_child(Kit.para(text, 15, Color("f8fafc")))
	p.add_child(col)
	room.add_child(p)
	return room


func _strip(name_of: String, text: String, hue: Color, edge: Color) -> Control:
	var p := Kit.panel(Color(hue, 0.06), edge, 9)
	p.add_child(_rich("[b][color=#%s]%s[/color][/b]  %s" % [hue.to_html(false), name_of, text.replace("[", "[lb]")], 13, Color("e2e8f0")))
	return p


func _effect_line(fx: Dictionary) -> Control:
	var parts := []
	if fx.roll:
		var r: Dictionary = fx.roll
		var stat := StoryData.stat(r.stat)
		var more := " " + _signed(r.modifierTotal) if r.modifierTotal else ""
		var hue := Kit.GREEN if r.success else Kit.RED
		parts = [[stat.label, Color(stat.colorHex), Kit.mono_bold],
			["%d+%d + %d%s = %d vs DC %d" % [r.d1, r.d2, r.statValue, more, r.total, r.difficulty], Color("cbd5e1")],
			["SUKCES" if r.success else "PORAŻKA", hue, Kit.mono_bold]]
	parts.append(["%s %s%%" % [Kit.t("Opór"), _signed(fx.julk)], Kit.GREEN if fx.julk <= 0 else Kit.RED])
	parts.append(["%s %s%%" % [Kit.t("Zaangażowanie"), _signed(fx.eng)], CYAN if fx.eng >= 0 else Kit.RED])
	if fx.cut:
		parts.append(["rozmowa zerwana", Kit.RED, Kit.mono_bold])
	var p := Kit.panel(Color("0f172acc"), Kit.LINE, 7)
	var flow := Kit.mixed(parts, 12, 12)
	flow.alignment = FlowContainer.ALIGNMENT_CENTER
	p.add_child(flow)
	return p


func _draw_answers() -> void:
	var line := Kit.row()
	line.add_child(Kit.line(Kit.t("Twoja odpowiedź na żywo").to_upper(), 11, Kit.TEXT, Kit.mono_bold))
	if not Kit.touch:
		line.add_child(Kit.label(Kit.t("Klawisze 1–") + str(duel.options().size()), 11, Kit.DIM))
	_answers.add_child(line)
	for i in duel.options().size():
		_answers.add_child(_option(i, duel.options()[i]))


func _option(i: int, o: Dictionary) -> Button:
	var tested: bool = o.has("skillCheck")
	var b := Kit.press("", answer.bind(i), {"fill": Color("1c1508") if tested else Color("0f172a"), "line": Color(Kit.AMBER, 0.5) if tested else Color("475569")})
	b.name = "answer_%d" % i
	var line := Kit.row(12)
	var number := Kit.label(str(i + 1), 15, CYAN, Kit.mono_bold)
	number.vertical_alignment = VERTICAL_ALIGNMENT_TOP
	number.size_flags_vertical = SIZE_SHRINK_BEGIN
	line.add_child(number)
	var col := Kit.column(3)
	col.size_flags_horizontal = SIZE_EXPAND_FILL
	if tested:
		var c: Dictionary = o.skillCheck
		var s := story.state
		var stat := StoryData.stat(c.stat)
		var silicon: bool = s.flags.gpuOutcome == "mounted"
		var chance := StoryRules.chance(s.stats[c.stat], int(silicon) + StoryRules.condition_modifiers(c.stat, s.stats, s.flags, s.act)[0], c.difficulty)
		var parts := [["%s %s" % [Kit.t("Test 2k6:"), Kit.t(stat.label)], Color(stat.colorHex), Kit.mono_bold],
			["%s · DC %d" % [Kit.t(StoryRules.difficulty_label(c.difficulty)), c.difficulty], Color("cbd5e1")],
			["%s %d%%" % [Kit.t("Szansa"), chance], Kit.GREEN if chance >= 70 else Kit.AMBER if chance >= 40 else Kit.RED, Kit.mono_bold]]
		if silicon:
			parts.append(["+1 GTX 1080 Ti", Kit.GREEN])
		col.add_child(Kit.mixed(parts, 11, 9))
	col.add_child(Kit.para(o.text, 15 if not Kit.touch else 14, Kit.TEXT))
	line.add_child(col)
	LogsWindow.hug(b, line, 11)
	return b


func _draw_settled() -> void:
	var end: Dictionary = duel.outcomes[-1]
	var hue := Kit.GREEN if end.pionized else Kit.RED
	var p := Kit.panel(Color(hue, 0.07), Color(hue, 0.6), 14)
	var col := Kit.column(10)
	col.add_child(Kit.para("%s: %s" % [Kit.t("Spionizowany" if end.pionized else "Porażka rozmowy").to_upper(), Kit.t(end.callerHandle)], 21, hue, Kit.display))
	col.add_child(Kit.para("%s %s %d%%" % [Kit.t(end.summaryNote), Kit.t("· końcowy opór"), end.finalJulkizacja], 13, Kit.TEXT))
	var many := StoryData.STREAM_CALLERS.size()
	var more := duel.caller + 1 < many
	var go := Kit.main_button(Kit.t("Następny dzwoniący ({0}/{1}) →", [duel.caller + 2, many]) if more else Kit.t("Podsumowanie i wypłata →"), go_on, 18, Color("22d3ee"))
	go.name = "next"
	go.set_meta(&"first", true)
	col.add_child(go)
	p.add_child(col)
	_answers.add_child(p)


func _draw_report() -> void:
	var r := _report
	var top := Kit.row(20)
	var left := Kit.column(0)
	left.size_flags_horizontal = SIZE_EXPAND_FILL
	left.add_child(Kit.label(Kit.t("Raport końcowy transmisji").to_upper(), 12, CYAN))
	left.add_child(Kit.label("%s %d / %d" % [Kit.t("Spionizowani widzowie:").to_upper(), r.pionizedCount, r.totalCallers], 27, Color.WHITE, Kit.display))
	top.add_child(left)
	var right := Kit.column(0)
	right.add_child(Kit.label(Kit.t("Łączna wypłata z bliczków").to_upper(), 11, Color("cbd5e1")))
	var paid := Kit.label("+%s K" % Lang.number(r.totalPayout), 32, Kit.GREEN, Kit.display)
	paid.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	right.add_child(paid)
	top.add_child(right)
	body.add_child(top)
	for i in r.callerOutcomes.size():
		var o: Dictionary = r.callerOutcomes[i]
		var hue := Kit.GREEN if o.pionized else Kit.RED
		var p := Kit.panel(Color(hue, 0.05), Color(hue, 0.4), 11)
		var line := Kit.row(12)
		line.add_child(Kit.label("✓" if o.pionized else "✕", 18, hue, Kit.mono_bold))
		var col := Kit.column(1)
		col.size_flags_horizontal = SIZE_EXPAND_FILL
		col.add_child(Kit.para("#%d %s (%s)" % [i + 1, Kit.t(o.callerHandle), Kit.t(o.callerSector)], 14, Kit.TEXT, Kit.sans_bold))
		col.add_child(Kit.para(o.summaryNote, 13, Color("cbd5e1")))
		line.add_child(col)
		line.add_child(Kit.label("+%d K" % o.payout if o.pionized else "0 K", 14, hue, Kit.mono_bold))
		p.add_child(line)
		body.add_child(p)
	var tiles := grid(4)
	var mind := "+%d AUTONOMIA" % r.autonomiaDelta if r.autonomiaDelta > 0 else "-1 ANTY-JULEK" if r.antyJulekDelta < 0 else "Stabilny"
	for t: Array in [["Zaangażowanie widowni", "%d%%" % r.finalEngagement, CYAN],
			["Kontrakt z Kondziem", "70/30 (+15% wypłaty)" if story.state.flags.negotiated7030 else "Standard 60/40", Kit.AMBER],
			["Doświadczenie", "+%d XP" % r.xpEarned, Color("d8b4fe")], ["Wpływ na psychikę", mind, Kit.GREEN]]:
		var tile := Kit.panel(Color("0a0f18"), Kit.EDGE, 10)
		tile.size_flags_horizontal = SIZE_EXPAND_FILL
		var col := Kit.column(2)
		col.add_child(Kit.line(Kit.t(t[0]).to_upper(), 10, Color("cbd5e1")))
		col.add_child(Kit.line(t[1], 14, t[2], Kit.sans_bold))
		tile.add_child(col)
		tiles.add_child(tile)
	body.add_child(tiles)
	var go := Kit.main_button("%s%s K)" % [Kit.t("Zakończ transmisję i odbierz przelew (+"), Lang.number(r.totalPayout)], finish, 19, Kit.GREEN)
	go.name = "finish"
	go.set_meta(&"first", true)
	foot.add_child(go)
